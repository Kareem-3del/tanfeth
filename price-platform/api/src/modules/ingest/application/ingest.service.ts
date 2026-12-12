import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';

import { normalizeArabic } from '../../../shared/domain/arabic';
import { DomainError } from '../../../shared/domain/errors';
import { regionOf } from '../../../shared/domain/regions';
import {
  ContractRow, ObservationRow, ProductRow, RawPayloadRow, SourceRow, SuggestionRow,
} from '../../../shared/infrastructure/orm-entities';
import { cleanLine, decideMatch, outlierFlags, unspscLevels, type ProductCandidate } from '../../catalog/domain/cleaning';
import { MarketCache } from '../../pricing/application/market-cache';
import { AiCleaningService } from '../../catalog/application/ai-cleaning.service';
import { parseFeedPayload, payloadHash, PayloadError, type FeedLine, type FeedPayload } from '../domain/feed-payload';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Receives one approved contract from a Tanfeeth deployment and turns it into
 * clean, product-linked price observations — contract lines, every bidder's
 * lines, and the entity's own estimate.
 */
@Injectable()
export class IngestService {
  private readonly log = new Logger('Ingest');

  constructor(
    @Inject(DataSource) private readonly db: DataSource,
    @Inject(MarketCache) private readonly cache: MarketCache,
    @Inject(AiCleaningService) private readonly ai: AiCleaningService,
  ) {}

  async authenticate(bearer: string | undefined): Promise<SourceRow> {
    const key = (bearer ?? '').replace(/^Bearer /, '').trim();
    if (!key) throw new DomainError('auth.invalid_credentials', 'Missing source key');
    const source = await this.db.getRepository(SourceRow).findOneBy({ keyHash: sha256(key), active: true });
    if (!source) throw new DomainError('auth.invalid_credentials', 'Unknown or disabled source key');
    return source;
  }

  async ingest(source: SourceRow, body: unknown) {
    let payload: FeedPayload;
    try {
      payload = parseFeedPayload(body);
    } catch (e) {
      if (e instanceof PayloadError) throw new DomainError('ingest.invalid_payload', 'Payload rejected', e.problems);
      throw e;
    }
    const hash = payloadHash(payload);

    const result = await this.db.transaction(async (tx) => {
      await tx.getRepository(RawPayloadRow).save(tx.getRepository(RawPayloadRow).create({ sourceId: source.id, contractExternalId: payload.contract.externalId, payload: body, payloadHash: hash }));
      const contracts = tx.getRepository(ContractRow);
      const existing = await contracts.findOneBy({ sourceId: source.id, externalId: payload.contract.externalId });
      if (existing?.payloadHash === hash) return { contractId: existing.id, observations: null as number | null, unchanged: true, products: [] as string[] };

      const c = payload.contract;
      const city = c.city ?? payload.source.city ?? source.city;
      const row = contracts.merge(existing ?? contracts.create(), {
        sourceId: source.id, externalId: c.externalId, number: c.number, title: c.title, status: c.status,
        contractDate: c.contractDate, startDate: c.startDate, endDate: c.endDate, value: c.value,
        estimateValue: payload.estimate.totalValue, department: c.department, city,
        region: regionOf(city) ?? source.region, activity: c.activity, competitionExternalId: c.competitionExternalId,
        contractorName: c.contractor.name, contractorUnified: c.contractor.unifiedNumber ?? c.contractor.crNumber,
        biddersCount: payload.offers.length, payloadHash: hash,
      });
      const saved = await contracts.save(row);

      // Replace this contract's observations (and the open review items about them).
      const old = await tx.getRepository(ObservationRow).find({ where: { contractId: saved.id }, select: { id: true } });
      if (old.length) {
        await tx.createQueryBuilder().delete().from(SuggestionRow).where('observation_id IN (:...ids) AND status = :s', { ids: old.map((o) => o.id), s: 'open' }).execute();
        await tx.getRepository(ObservationRow).delete({ contractId: saved.id });
      }

      const fallbackDate = c.contractDate ?? c.startDate ?? new Date().toISOString().slice(0, 10);
      const base = { contractId: saved.id, sourceId: source.id, region: saved.region };
      const touched = new Set<string>();
      let count = 0;
      const add = async (l: FeedLine, extra: Partial<ObservationRow>) => {
        const productId = await this.placeLine(tx, l, { ...base, ...extra } as Partial<ObservationRow>);
        if (productId) touched.add(productId);
        count++;
      };

      for (const l of payload.lines)
        await add(l, { kind: 'contract', awarded: true, observedOn: fallbackDate, partyName: c.contractor.name, partyUnified: c.contractor.unifiedNumber ?? c.contractor.crNumber });
      for (const o of payload.offers)
        for (const l of o.lines)
          await add(l, {
            kind: 'offer', awarded: o.awarded, offerExternalId: o.externalId, observedOn: o.submittedAt ?? fallbackDate,
            partyName: o.bidder.name, partyUnified: o.bidder.unifiedNumber ?? o.bidder.crNumber,
          });
      for (const l of payload.estimate.lines)
        await add(l, { kind: 'estimate', awarded: false, observedOn: payload.estimate.date ?? fallbackDate, partyName: null, partyUnified: null });

      await this.reflagOutliers(tx, [...touched]);
      await this.reflagWithinTender(tx, saved.id);
      await tx.getRepository(SourceRow).update(source.id, { lastIngestAt: new Date() });
      return { contractId: saved.id, observations: count, unchanged: false, products: [...touched] };
    });

    if (!result.unchanged) {
      this.cache.invalidate();
      this.ai.enqueueProducts(result.products);
      this.log.log(`${source.name}: contract ${payload.contract.externalId} → ${result.observations} observations`);
    }
    return { accepted: true, contractId: result.contractId, observations: result.observations, unchanged: result.unchanged };
  }

  /** Clean one line, link it to a product (or propose one), store it. Returns the product it landed on. */
  private async placeLine(tx: EntityManager, l: FeedLine, base: Partial<ObservationRow>): Promise<string | null> {
    const clean = cleanLine({ description: l.description, unit: l.unit, unitPrice: l.unitPrice });
    const tanfeethItemId = l.catalogItem?.externalId ? `${base.sourceId}:${l.catalogItem.externalId}` : null;
    const code = l.catalogItem?.classificationCode ?? null;
    const products = tx.getRepository(ProductRow);

    const candidates = await this.candidates(tx, clean.descriptionNorm, clean.unit, tanfeethItemId);
    const decision = decideMatch({ descriptionNorm: clean.descriptionNorm, unit: clean.unit, tanfeethItemId }, candidates);

    let productId: string | null = null;
    let suggestion: Partial<SuggestionRow> | null = null;
    const flags = [...clean.flags];
    if (decision.action === 'link') {
      productId = decision.productId;
      const p = await products.findOneByOrFail({ id: productId });
      const patch: Partial<ProductRow> = {};
      if (tanfeethItemId && !p.tanfeethItemIds.includes(tanfeethItemId)) patch.tanfeethItemIds = [...p.tanfeethItemIds, tanfeethItemId];
      if (code && !p.classificationCode) Object.assign(patch, { classificationCode: code, segment: unspscLevels(code).segment, family: unspscLevels(code).family });
      if (Object.keys(patch).length) await products.update(p.id, patch);
    } else if (decision.action === 'suggest') {
      flags.push('unmatched');
      suggestion = { type: 'link', productId: decision.productId, confidence: decision.score, createdBy: 'rule', data: { reason: 'similar_name' } };
    } else if (!clean.flags.includes('no_price')) {
      // A line nobody has seen before becomes its own product; its name is the line's own wording.
      const lv = unspscLevels(code);
      const created = await products.save(products.create({
        name: (l.catalogItem?.name ?? l.description).trim().slice(0, 400),
        nameNorm: normalizeArabic(l.catalogItem?.name ?? l.description),
        unit: clean.unit,
        classificationCode: lv.commodity,
        segment: lv.segment,
        family: lv.family,
        category: l.catalogItem?.category ?? null,
        tanfeethItemIds: tanfeethItemId ? [tanfeethItemId] : [],
        createdBy: 'rule',
      }));
      productId = created.id;
    }

    const obs = await tx.getRepository(ObservationRow).save(tx.getRepository(ObservationRow).create({
      ...base,
      descriptionRaw: l.description,
      descriptionNorm: clean.descriptionNorm,
      unitRaw: l.unit,
      unit: clean.unit,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      classificationCode: code,
      tanfeethItemId,
      productId,
      matchMethod: decision.action === 'link' ? decision.method : decision.action === 'new' && productId ? 'new' : null,
      matchScore: decision.action === 'new' ? null : decision.score,
      flags,
    }));
    if (suggestion) await tx.getRepository(SuggestionRow).save(tx.getRepository(SuggestionRow).create({ ...suggestion, observationId: obs.id }));
    return productId;
  }

  private async candidates(tx: EntityManager, norm: string, unit: string | null, tanfeethItemId: string | null): Promise<ProductCandidate[]> {
    const rows: ProductRow[] = await tx.getRepository(ProductRow).createQueryBuilder('p')
      .where('(similarity(p.name_norm, :n) > 0.25 OR :tid = ANY(p.tanfeeth_item_ids) OR :n = ANY(p.aliases))', { n: norm, tid: tanfeethItemId ?? '' })
      .andWhere(unit ? '(p.unit = :u OR p.unit IS NULL)' : '1=1', { u: unit })
      .orderBy('similarity(p.name_norm, :n)', 'DESC')
      .limit(12)
      .getMany();
    return rows.map((r) => ({ id: r.id, name: r.name, unit: r.unit as ProductCandidate['unit'], classificationCode: r.classificationCode, tanfeethItemIds: r.tanfeethItemIds, aliases: r.aliases }));
  }

  /**
   * Within one tender: the bidders' prices for the same line, robust z-score on
   * log price (modified z = 0.6745·|x − median| / MAD > 3.5, at least 4
   * bidders). Catches a bidder's slip that would hide inside a product's wide
   * history. Kept as its own flag so a product-level re-check does not clear it.
   */
  private async reflagWithinTender(tx: EntityManager, contractId: string) {
    const repo = tx.getRepository(ObservationRow);
    const rows = (await repo.find({ where: { contractId, kind: 'offer' } })).filter((r) => r.productId && (r.unitPrice ?? 0) > 0 && !r.reviewed);
    const byProduct = new Map<string, ObservationRow[]>();
    for (const r of rows) (byProduct.get(r.productId!) ?? byProduct.set(r.productId!, []).get(r.productId!)!).push(r);
    for (const [pid, group] of byProduct) {
      const flags = outlierFlags(group.map((r) => ({ id: r.id, unitPrice: r.unitPrice! })));
      for (const r of group) {
        if (!flags.has(r.id) || r.flags.includes('tender_outlier') || r.flags.includes('outlier') || r.flags.includes('unit_suspect')) continue;
        await repo.update(r.id, { flags: [...r.flags, 'tender_outlier'] });
        await tx.getRepository(SuggestionRow).insert({ type: 'outlier', observationId: r.id, productId: pid, createdBy: 'rule', data: { flag: 'tender_outlier', bidders: group.length } });
      }
    }
  }

  /** Re-run outlier rules on whole products: a new price can make an old one stand out (or stop standing out). */
  async reflagOutliers(tx: EntityManager, productIds: string[]) {
    const repo = tx.getRepository(ObservationRow);
    for (const pid of productIds) {
      const rows = await repo.find({ where: { productId: pid } });
      const priced = rows.filter((r) => (r.unitPrice ?? 0) > 0 && !r.reviewed);
      const flags = outlierFlags(priced.map((r) => ({ id: r.id, unitPrice: r.unitPrice! })));
      for (const r of priced) {
        const keep = r.flags.filter((f) => f !== 'outlier' && f !== 'unit_suspect');
        const f = flags.get(r.id);
        const next = f ? [...keep, f] : keep;
        if (next.join() !== r.flags.join()) {
          await repo.update(r.id, { flags: next });
          if (f) await tx.getRepository(SuggestionRow).insert({ type: 'outlier', observationId: r.id, productId: pid, createdBy: 'rule', data: { flag: f } });
        }
      }
    }
  }
}
