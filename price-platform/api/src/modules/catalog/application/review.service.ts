import { Inject, Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';

import { normalizeArabic } from '../../../shared/domain/arabic';
import { DomainError } from '../../../shared/domain/errors';
import { ObservationRow, ProductRow, SuggestionRow } from '../../../shared/infrastructure/orm-entities';
import { MarketCache } from '../../pricing/application/market-cache';
import { unspscLevels } from '../domain/cleaning';

/**
 * The human side of cleaning: every rule or AI proposal waits here until a
 * person accepts or rejects it, and the decision is recorded with its author.
 */
@Injectable()
export class ReviewService {
  constructor(@Inject(DataSource) private readonly db: DataSource, @Inject(MarketCache) private readonly cache: MarketCache) {}

  async list(type?: string, limit = 50) {
    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT s.id, s.type, s.confidence, s.created_by, s.data, s.created_at,
             o.id AS obs_id, o.description_raw, o.unit_raw, o.unit_price, o.quantity, o.kind, o.observed_on, o.flags,
             p.id AS product_id, p.name AS product_name, p.unit AS product_unit,
             (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY x.unit_price) FROM observations x
               WHERE x.product_id = p.id AND x.unit_price > 0 AND x.excluded = false) AS product_median
        FROM suggestions s
        LEFT JOIN observations o ON o.id = s.observation_id
        LEFT JOIN products p ON p.id = s.product_id
       WHERE s.status = 'open' ${type ? 'AND s.type = $2' : ''}
       ORDER BY s.created_at DESC LIMIT $1`, type ? [limit, type] : [limit]);
    const [counts] = await this.db.query(`SELECT
        count(*) FILTER (WHERE type='link') AS link, count(*) FILTER (WHERE type='new_product') AS new_product,
        count(*) FILTER (WHERE type='outlier') AS outlier FROM suggestions WHERE status='open'`);
    return {
      counts: { link: Number(counts.link), new_product: Number(counts.new_product), outlier: Number(counts.outlier) },
      items: rows.map((r) => ({
        id: r.id, type: r.type, confidence: r.confidence, createdBy: r.created_by, data: r.data, createdAt: r.created_at,
        observation: r.obs_id ? { id: r.obs_id, description: r.description_raw, unitRaw: r.unit_raw, unitPrice: r.unit_price === null ? null : Number(r.unit_price), quantity: r.quantity === null ? null : Number(r.quantity), kind: r.kind, observedOn: r.observed_on, flags: r.flags } : null,
        product: r.product_id ? { id: r.product_id, name: r.product_name, unit: r.product_unit, median: r.product_median === null ? null : Number(r.product_median) } : null,
      })),
    };
  }

  async decide(id: string, decision: 'accept' | 'reject', userId: string) {
    await this.db.transaction(async (tx) => {
      const s = await tx.getRepository(SuggestionRow).findOneBy({ id });
      if (!s) throw new DomainError('not_found', 'Suggestion not found');
      if (s.status !== 'open') throw new DomainError('validation', 'Already decided');
      const obsRepo = tx.getRepository(ObservationRow);
      const obs = s.observationId ? await obsRepo.findOneBy({ id: s.observationId }) : null;

      if (s.type === 'link' && obs) {
        if (decision === 'accept') {
          await obsRepo.update(obs.id, { productId: s.productId, matchMethod: 'human', flags: obs.flags.filter((f) => f !== 'unmatched') });
          // gold memory: the same wording links to this product on its own from now on
          if (s.productId) await tx.query(
            `UPDATE products SET aliases = array_append(aliases, $2) WHERE id = $1 AND NOT ($2 = ANY(aliases))`, [s.productId, obs.descriptionNorm]);
        } else {
          const p = await tx.getRepository(ProductRow).save(tx.getRepository(ProductRow).create({
            name: obs.descriptionRaw.slice(0, 400), nameNorm: obs.descriptionNorm, unit: obs.unit,
            classificationCode: unspscLevels(obs.classificationCode).commodity, segment: unspscLevels(obs.classificationCode).segment,
            family: unspscLevels(obs.classificationCode).family, createdBy: 'human',
          }));
          await obsRepo.update(obs.id, { productId: p.id, matchMethod: 'human', flags: obs.flags.filter((f) => f !== 'unmatched') });
        }
      } else if (s.type === 'new_product' && s.productId && decision === 'accept') {
        const d = s.data as { name?: string; classificationCode?: string | null };
        const lv = unspscLevels(d.classificationCode ?? null);
        await tx.getRepository(ProductRow).update(s.productId, {
          ...(d.name ? { name: d.name, nameNorm: normalizeArabic(d.name) } : {}),
          ...(lv.commodity ? { classificationCode: lv.commodity, segment: lv.segment, family: lv.family } : {}),
          createdBy: 'human',
        });
      } else if (s.type === 'outlier' && obs) {
        // accept = "yes, this price is wrong": it leaves the numbers. reject = "the price is real": it counts.
        await obsRepo.update(obs.id, decision === 'accept'
          ? { excluded: true, reviewed: true }
          : { reviewed: true, flags: obs.flags.filter((f) => f !== 'outlier' && f !== 'unit_suspect' && f !== 'tender_outlier') });
      }
      await tx.getRepository(SuggestionRow).update(id, { status: decision === 'accept' ? 'accepted' : 'rejected', decidedBy: userId, decidedAt: new Date() });
    });
    this.cache.invalidate();
  }

  async setExcluded(observationId: string, excluded: boolean) {
    const r = await this.db.getRepository(ObservationRow).update(observationId, { excluded, reviewed: true });
    if (!r.affected) throw new DomainError('not_found', 'Observation not found');
    this.cache.invalidate();
  }

  /** Two products that are one: move the observations, keep the target, drop the source. */
  async merge(sourceId: string, targetId: string) {
    if (sourceId === targetId) throw new DomainError('validation', 'Cannot merge a product into itself');
    await this.db.transaction(async (tx) => {
      const repo = tx.getRepository(ProductRow);
      const [a, b] = await Promise.all([repo.findOneBy({ id: sourceId }), repo.findOneBy({ id: targetId })]);
      if (!a || !b) throw new DomainError('not_found', 'Product not found');
      if (a.unit && b.unit && a.unit !== b.unit) throw new DomainError('validation', 'Products have different units');
      await tx.getRepository(ObservationRow).update({ productId: sourceId }, { productId: targetId, matchMethod: 'human' });
      await repo.update(targetId, {
        tanfeethItemIds: [...new Set([...b.tanfeethItemIds, ...a.tanfeethItemIds])],
        aliases: [...new Set([...b.aliases, ...a.aliases, a.nameNorm])],
      });
      await tx.getRepository(SuggestionRow).delete({ productId: sourceId, status: In(['open']) });
      await tx.getRepository(SuggestionRow).update({ productId: sourceId }, { productId: targetId });
      await repo.delete(sourceId);
    });
    this.cache.invalidate();
  }
}
