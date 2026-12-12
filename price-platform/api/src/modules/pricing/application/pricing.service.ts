import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { ENV, type Env } from '../../../config/env';

import { coverage, headIn, normalizeArabic, similarity } from '../../../shared/domain/arabic';
import { DomainError } from '../../../shared/domain/errors';
import { REGIONS, regionName } from '../../../shared/domain/regions';
import { median, yearsBetween } from '../../../shared/domain/stats';
import { canonicalUnit, UNIT_LABELS, type CanonicalUnit } from '../../../shared/domain/units';
import { ClassificationRow, ContractRow, ProductRow, UserRow } from '../../../shared/infrastructure/orm-entities';
import { canSeeNames, type Principal } from '../../auth/principal';
import { scoreBacktest } from '../domain/backtest';
import { forecast, type ForecastEvidence } from '../domain/forecast';
import { bidScreens } from '../domain/integrity';
import {
  checkOffers, ESTIMATE_CLASSES, inferEstimateClass, regimeOn, reservePolicy, type EstimateClass, type LegalConfig, type OfferInput,
} from '../domain/legal';
import { sectorOf } from '../domain/market-model';
import { sectorIndices } from '../domain/sector-index';
import { scopeOf } from '../../catalog/domain/cleaning';
import { BLOCKING_FLAGS, MarketCache, type LoadedPoint } from './market-cache';

export interface EstimateLineInput {
  productId?: string | null;
  description?: string | null;
  unit?: string | null;
  quantity?: number | null;
  /** The entity's own proposed unit price for this line — checked against the forecast distribution. */
  proposedUnitPrice?: number | null;
}

export interface EstimateInput {
  lines: EstimateLineInput[];
  region?: string | null;
  date?: string | null;
  reserveRate?: number;
  /** Expected number of offers (null = each sector's typical number). */
  expectedBidders?: number | null;
  /** Contract duration in months: prices escalate to its mid-point. */
  deliveryMonths?: number | null;
  /** EXPRO/AACE estimate class 1–5 (null = inferred from the BoQ). */
  estimateClass?: number | null;
}

/** IR Art 27 basis of a piece of evidence (the six bases of the estimated value). */
const ART27_BASIS = {
  previous_contracts: 'أسعار العقود السابقة (م27 من اللائحة)',
  market_prices: 'أسعار السوق — عروض المتنافسين (م27 من اللائحة)',
  entity_estimate: 'تقدير الجهة — لا يُستخدم دليلًا على السعر',
} as const;

/** Similarity of a line to a product name: the better of whole-text similarity and two-way token coverage. */
const matchScore = (a: string, b: string): number =>
  Math.max(similarity(a, b), 0.92 * Math.min(coverage(a, b), coverage(b, a))) * (headIn(a, b) ? 1 : 0.6);

/** Supply-only, install-only, supply+install and maintenance prices are never compared with each other. */
const sameScope = (a: string, b: string): boolean => {
  const x = scopeOf(a);
  const y = scopeOf(b);
  return !x || !y || x === y;
};

/** Read side of the platform: product pages, the estimator, sectors, overview. */
@Injectable()
export class PricingService {
  constructor(
    @Inject(DataSource) private readonly db: DataSource,
    @Inject(MarketCache) private readonly cache: MarketCache,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private get legal(): LegalConfig {
    return { law1448EffectiveFrom: this.env.law1448EffectiveFrom, law1448ReserveRate: this.env.law1448ReserveRate, policyReserveRate: this.env.policyReserveRate };
  }

  private async titles(codes: string[]): Promise<Record<string, string>> {
    if (!codes.length) return {};
    const rows = await this.db.getRepository(ClassificationRow).createQueryBuilder('c').where('c.code IN (:...codes)', { codes }).getMany();
    return Object.fromEntries(rows.map((r) => [r.code, r.titleAr]));
  }

  async overview() {
    const { model, points } = await this.cache.get();
    const [counts] = await this.db.query(`
      SELECT (SELECT count(*) FROM sources WHERE active) AS sources,
             (SELECT count(*) FROM sources WHERE active AND demo) AS demo_sources,
             (SELECT count(*) FROM contracts) AS contracts,
             (SELECT count(*) FROM products) AS products,
             (SELECT count(*) FROM observations) AS observations,
             (SELECT count(*) FROM suggestions WHERE status = 'open') AS open_reviews,
             (SELECT coalesce(sum(value),0) FROM contracts) AS contract_value`);
    const sectors = await this.sectors();
    const recent = await this.db.getRepository(ContractRow).find({ order: { receivedAt: 'DESC' }, take: 8 });
    const byKind = { contract: 0, offer: 0, estimate: 0 } as Record<string, number>;
    points.forEach((p) => (byKind[p.kind] += 1));
    return {
      counts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v)])),
      usable: { total: points.length, byKind },
      market: {
        annualTrend: model.global.annualTrend,
        trendEvidence: model.global.trendEvidence,
        offerPremium: Math.exp(-model.global.offerLogGap) - 1,
        estimateGap: Math.exp(model.global.estimateLogGap) - 1,
        quantityElasticity: model.global.quantityElasticity,
        biddersElasticity: model.global.biddersElasticity,
        singleBidPremium: model.global.singleBidPremium,
        typicalBidders: model.global.typicalBidders,
        regions: Object.entries(model.global.regionFactors).map(([code, f]) => ({ code, name: regionName(code), ...f })),
      },
      movers: sectors.slice(0, 6),
      recentContracts: recent.map((c) => ({ id: c.id, title: c.title, region: regionName(c.region), value: c.value, receivedAt: c.receivedAt, biddersCount: c.biddersCount })),
    };
  }

  async sectors() {
    const { model, points } = await this.cache.get();
    const idx = sectorIndices(points, model);
    const names = await this.titles(idx.map((s) => s.segment));
    const productCounts = new Map<string, Set<string>>();
    points.forEach((p) => p.segment && (productCounts.get(p.segment) ?? productCounts.set(p.segment, new Set()).get(p.segment)!).add(p.productId));
    return idx.map((s) => ({ ...s, name: names[s.segment] ?? s.segment, products: productCounts.get(s.segment)?.size ?? 0 }));
  }

  async searchProducts(q: string, limit = 30, offset = 0) {
    const n = normalizeArabic(q);
    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT p.id, p.name, p.unit, p.classification_code, p.segment,
             count(o.id) FILTER (WHERE o.unit_price > 0) AS observations,
             count(DISTINCT o.contract_id) AS contracts,
             max(o.observed_on) AS last_seen,
             percentile_cont(0.5) WITHIN GROUP (ORDER BY o.unit_price) FILTER (WHERE o.kind = 'contract' AND o.unit_price > 0) AS median_contract
        FROM products p LEFT JOIN observations o ON o.product_id = p.id AND o.excluded = false
       ${n ? 'WHERE p.name_norm % $3 OR p.name_norm LIKE $4' : ''}
       GROUP BY p.id
       ORDER BY ${n ? 'similarity(p.name_norm, $3) DESC,' : ''} count(o.id) DESC
       LIMIT $1 OFFSET $2`, n ? [limit, offset, n, `%${n}%`] : [limit, offset]);
    const names = await this.titles([...new Set(rows.map((r) => r.segment as string).filter(Boolean))]);
    return rows.map((r) => ({
      id: r.id, name: r.name, unit: r.unit, unitLabel: UNIT_LABELS[r.unit as CanonicalUnit] ?? null,
      classificationCode: r.classification_code, segment: r.segment, segmentName: names[r.segment as string] ?? null,
      observations: Number(r.observations), contracts: Number(r.contracts), lastSeen: r.last_seen,
      medianContract: r.median_contract === null ? null : Number(r.median_contract),
    }));
  }

  /** One page of the product list plus how many products match in total (for pagination). */
  async searchProductsPage(q: string, limit: number, offset: number) {
    const n = normalizeArabic(q);
    const [rows, [c]] = await Promise.all([
      this.searchProducts(q, limit, offset),
      this.db.query(`SELECT count(*) AS total FROM products p ${n ? 'WHERE p.name_norm % $1 OR p.name_norm LIKE $2' : ''}`, n ? [n, `%${n}%`] : []),
    ]);
    return { rows, total: Number(c.total) };
  }

  async product(id: string, viewer: Principal) {
    const product = await this.db.getRepository(ProductRow).findOneBy({ id });
    if (!product) throw new DomainError('not_found', 'Product not found');
    const { model } = await this.cache.get();
    const sector = sectorOf(model, product.segment);
    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT o.*, c.title AS contract_title, c.number AS contract_number, c.region AS contract_region, c.city AS contract_city
        FROM observations o JOIN contracts c ON c.id = o.contract_id
       WHERE o.product_id = $1 ORDER BY o.observed_on DESC`, [id]);

    const { integrity } = await this.cache.get();
    const observations = rows.map((r) => {
      const visible = canSeeNames(viewer, r.source_id as string);
      return {
        id: r.id, kind: r.kind, awarded: r.awarded, unitPrice: r.unit_price === null ? null : Number(r.unit_price),
        quantity: r.quantity === null ? null : Number(r.quantity), unitRaw: r.unit_raw, observedOn: r.observed_on,
        region: r.region, regionName: regionName(r.region as string), flags: r.flags, excluded: r.excluded, reviewed: r.reviewed,
        descriptionRaw: r.description_raw, contractId: r.contract_id, ownEntity: viewer.sourceId === r.source_id,
        contractTitle: visible ? r.contract_title : null, partyName: visible ? r.party_name : null,
        dealFlags: { screened: integrity.get(r.contract_id as string)?.suspicious ?? false, leak: integrity.get(r.contract_id as string)?.leak ?? false },
      };
    });

    const usable = (await this.cache.get()).points.filter((p) => p.productId === id);
    const byYear = new Map<number, Record<string, number[]>>();
    for (const p of usable) {
      const y = p.date.getUTCFullYear();
      const row = byYear.get(y) ?? byYear.set(y, { contract: [], offer: [], estimate: [] }).get(y)!;
      row[p.kind].push(p.unitPrice);
    }
    const years = [...byYear.entries()].sort((a, b) => a[0] - b[0]).map(([year, k]) => ({
      year, contract: median(k.contract), offer: median(k.offer), estimate: median(k.estimate), n: k.contract.length + k.offer.length + k.estimate.length,
    }));
    const byRegion = new Map<string, number[]>();
    usable.filter((p) => p.region && (p.kind === 'contract' || p.awarded)).forEach((p) => (byRegion.get(p.region!) ?? byRegion.set(p.region!, []).get(p.region!)!).push(p.unitPrice));

    // the same awarded prices grouped by the city of the contract (a city name is a place, not a party)
    const cityOf = new Map(rows.map((r) => [r.id as string, (r.contract_city as string | null) ?? null]));
    const byCity = new Map<string, { region: string | null; xs: number[] }>();
    usable.filter((p) => p.kind === 'contract' || p.awarded).forEach((p) => {
      const city = cityOf.get(p.id);
      if (!city) return;
      (byCity.get(city) ?? byCity.set(city, { region: p.region, xs: [] }).get(city)!).xs.push(p.unitPrice);
    });

    const qtys = usable.map((p) => p.quantity).filter((q): q is number => !!q && q > 0);
    const f = await this.forecastFor(product, { quantity: median(qtys), region: null, date: new Date() });
    const names = await this.titles([product.segment, product.family, product.classificationCode].filter(Boolean) as string[]);

    // Margins measured on this product: losing offers vs award, estimate vs award, per deal.
    const deals = new Map<string, LoadedPoint[]>();
    usable.forEach((p) => (deals.get(p.dealId) ?? deals.set(p.dealId, []).get(p.dealId)!).push(p));
    const offerPremiums: number[] = [];
    const estimateGaps: number[] = [];
    const spreads: number[] = [];
    for (const g of deals.values()) {
      const award = g.find((p) => p.kind === 'contract') ?? g.find((p) => p.kind === 'offer' && p.awarded);
      const offers = g.filter((p) => p.kind === 'offer').map((p) => p.unitPrice);
      const est = g.find((p) => p.kind === 'estimate');
      if (award && offers.length > 1) offerPremiums.push(median(offers.filter((o) => o !== award.unitPrice).length ? offers.filter((o) => o !== award.unitPrice) : offers)! / award.unitPrice - 1);
      if (award && est) estimateGaps.push(award.unitPrice / est.unitPrice - 1);
      if (offers.length > 1) spreads.push((Math.max(...offers) - Math.min(...offers)) / median(offers)!);
    }

    return {
      product: {
        ...product, unitLabel: UNIT_LABELS[product.unit as CanonicalUnit] ?? null,
        segmentName: product.segment ? names[product.segment] ?? null : null,
        familyName: product.family ? names[product.family] ?? null : null,
        classificationName: product.classificationCode ? names[product.classificationCode] ?? null : null,
      },
      observations,
      years,
      regions: [...byRegion.entries()].map(([code, xs]) => ({ code, name: regionName(code), median: median(xs), n: xs.length, factor: sector.regionFactors[code]?.factor ?? null })),
      cities: [...byCity.entries()].map(([city, v]) => ({ city, region: v.region, median: median(v.xs), n: v.xs.length })).sort((a, b) => b.n - a.n),
      margins: {
        offerPremium: median(offerPremiums), estimateGap: median(estimateGaps), offerSpread: median(spreads), deals: deals.size,
        sector: { offerPremium: Math.exp(-sector.offerLogGap) - 1, estimateGap: Math.exp(sector.estimateLogGap) - 1 },
      },
      sector: {
        segment: product.segment, annualTrend: sector.annualTrend, trendEvidence: sector.trendEvidence,
        quantityElasticity: sector.quantityElasticity, quantityEvidence: sector.quantityEvidence,
        biddersElasticity: sector.biddersElasticity, singleBidPremium: sector.singleBidPremium, typicalBidders: sector.typicalBidders,
        ownWeight: sector.ownWeight,
      },
      forecast: f,
    };
  }

  /** Evidence for a product: its own points; failing that, similar products in the same unit, weighted by similarity. */
  /**
   * The same estimate, run once nationally (no region) and once per region, so a basket's cost can be
   * compared across the map. Uses the forecast model's region adjustment (shrunk toward the national
   * level where a region has few deals), so a thinly-evidenced region is not exaggerated.
   */
  async estimateByRegion(input: EstimateInput) {
    if ((input.lines?.length ?? 0) > 100) throw new DomainError('validation', 'At most 100 lines for the regional comparison');
    const national = await this.estimate({ ...input, region: null });
    // reuse the national run's product matches so each region does not search the catalogue again
    const lines = national.lines.map((l) => (l.product ? { productId: l.product.id, quantity: l.input.quantity ?? null } : l.input));
    const { model } = await this.cache.get();
    const regions = [];
    for (const r of REGIONS) {
      const evidence = model.global.regionFactors[r.code]?.evidence ?? 0;
      // a region with no deals at all has no price of its own — say so rather than show the model's default
      if (!evidence) { regions.push({ code: r.code, name: r.name, subtotal: null, total: null, evidence, diff: null }); continue; }
      const e = await this.estimate({ ...input, lines, region: r.code });
      regions.push({
        code: r.code, name: r.name, subtotal: e.totals.subtotal, total: e.totals.total, evidence,
        diff: national.totals.subtotal ? e.totals.subtotal / national.totals.subtotal - 1 : null,
      });
    }
    return { national: { subtotal: national.totals.subtotal, total: national.totals.total, priced: national.totals.priced, lines: national.totals.lines }, regions };
  }

  async forecastFor(
    product: Pick<ProductRow, 'id' | 'segment' | 'unit' | 'nameNorm'>,
    target: { quantity: number | null; region: string | null; date: Date; bidders?: number | null; deliveryMonths?: number | null },
    reserveRate?: number,
    extra: { proposedUnitPrice?: number | null; allComparables?: boolean } = {},
  ) {
    const { model, points, integrity } = await this.cache.get();
    let evidence: ForecastEvidence[] = points.filter((p) => p.productId === product.id).map((p) => ({ ...p, similarity: 1 }));
    let similar: Array<{ id: string; name: string; similarity: number }> = [];
    if (!evidence.some((e) => e.kind !== 'estimate')) {
      const { products } = await this.cache.get();
      similar = products
        .filter((p) => p.id !== product.id && (!product.unit || !p.unit || p.unit === product.unit) && sameScope(product.nameNorm, p.name))
        .map((p) => ({ id: p.id, name: p.name, similarity: matchScore(product.nameNorm, p.name) }))
        .filter((s) => s.similarity >= 0.45)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 6);
      const sim = new Map(similar.map((s) => [s.id, s.similarity]));
      evidence = points.filter((p) => sim.has(p.productId)).map((p) => ({ ...p, similarity: sim.get(p.productId)! }));
    }
    const sector = sectorOf(model, product.segment);
    const time = this.cache.timeAdjuster(product.segment);
    const f = forecast(target, evidence, sector, time.adjuster, {
      reserveRate, calibration: this.cache.calibrationFor(product.segment), proposedUnitPrice: extra.proposedUnitPrice,
    });
    const pointById = new Map(points.map((p) => [p.id, p]));
    return {
      ...f,
      indexSeries: time.series,
      similarProducts: similar,
      comparables: (extra.allComparables ? f.comparables : f.comparables.slice(0, 12)).map((c) => {
        const p = pointById.get(c.id)!;
        return {
          ...c, date: p.date, region: p.region, regionName: regionName(p.region), productId: p.productId,
          ageYears: yearsBetween(p.date, target.date), bidders: p.bidders ?? null, leak: integrity.get(p.dealId)?.leak ?? false,
        };
      }),
    };
  }

  async allProducts() {
    return (await this.cache.get()).products;
  }

  /** Best product for free text, synonyms included; never across units. */
  async bestMatch(text: string, unit: string | null) {
    const { products } = await this.cache.get();
    const n = normalizeArabic(text);
    let best: { p: (typeof products)[number]; score: number } | null = null;
    for (const p of products) {
      if (unit && p.unit && p.unit !== unit) continue;
      if (!sameScope(n, p.name)) continue;
      const score = matchScore(n, p.name);
      if (!best || score > best.score) best = { p, score };
    }
    return best;
  }

  /** The estimator: many lines at once (a whole BoQ), one region and date. */
  async estimate(input: EstimateInput) {
    if (!input.lines?.length) throw new DomainError('validation', 'At least one line is required');
    if (input.lines.length > 300) throw new DomainError('validation', 'At most 300 lines per request');
    const date = input.date ? new Date(input.date) : new Date();
    if (Number.isNaN(date.getTime())) throw new DomainError('validation', 'Invalid date');
    const region = input.region || null;
    const policy = reservePolicy(date, this.legal, input.reserveRate);
    const bidders = input.expectedBidders && input.expectedBidders >= 1 ? Math.round(input.expectedBidders) : null;
    const deliveryMonths = input.deliveryMonths && input.deliveryMonths > 0 ? Math.min(120, input.deliveryMonths) : null;
    const target = (quantity: number | null) => ({ quantity, region, date, bidders, deliveryMonths });

    type Line = {
      input: EstimateLineInput;
      product: { id: string; name: string; unit: string | null; unitLabel: string | null } | null;
      matchScore: number | null;
      forecast: Awaited<ReturnType<PricingService['forecastFor']>> | null;
    };
    const out: Line[] = [];
    for (const line of input.lines) {
      let product: ProductRow | null = null;
      let matchScore: number | null = null;
      const unit = canonicalUnit(line.unit) as CanonicalUnit | null;
      const extra = { proposedUnitPrice: line.proposedUnitPrice ?? null };
      if (line.productId) product = await this.db.getRepository(ProductRow).findOneBy({ id: line.productId });
      else if (line.description?.trim()) {
        const best = await this.bestMatch(line.description, unit);
        if (best && best.score >= 0.7) {
          product = await this.db.getRepository(ProductRow).findOneBy({ id: best.p.id });
          matchScore = best.score;
        } else {
          // Not a known product: forecast from similar ones, honestly labelled as such.
          const pseudo = { id: '00000000-0000-0000-0000-000000000000', segment: best?.p.segment ?? null, unit, nameNorm: normalizeArabic(line.description) };
          const f = await this.forecastFor(pseudo, target(line.quantity ?? null), policy.rate, extra);
          out.push({ input: line, product: null, matchScore: best?.score ?? null, forecast: f });
          continue;
        }
      }
      if (!product) { out.push({ input: line, product: null, matchScore: null, forecast: null }); continue; }
      const f = await this.forecastFor(product, target(line.quantity ?? null), policy.rate, extra);
      out.push({ input: line, product: { id: product.id, name: product.name, unit: product.unit, unitLabel: UNIT_LABELS[product.unit as CanonicalUnit] ?? null }, matchScore, forecast: f });
    }
    const sum = (k: 'subtotal' | 'vat' | 'reserve' | 'total') => out.reduce((s, l) => s + (l.forecast?.estimate?.[k] ?? 0), 0);
    const totals = { subtotal: sum('subtotal'), vat: sum('vat'), reserve: sum('reserve'), total: sum('total'), priced: out.filter((l) => l.forecast?.unitPrice).length, lines: out.length };

    // Range of the whole BoQ: sum of line P10/P90 (assumes lines move together — a cautious, wide band).
    const qtyOf = (l: Line) => (l.input.quantity && l.input.quantity > 0 ? l.input.quantity : 1);
    const band = (k: 'p10' | 'p90') => out.reduce((s, l) => s + (l.forecast?.unitPrice?.[k] ?? 0) * qtyOf(l), 0);
    const proposedLines = out.filter((l) => l.input.proposedUnitPrice && l.forecast?.unitPrice);
    const proposedSubtotal = proposedLines.reduce((s, l) => s + l.input.proposedUnitPrice! * qtyOf(l), 0);
    const forecastOfProposed = proposedLines.reduce((s, l) => s + l.forecast!.unitPrice!.p50 * qtyOf(l), 0);

    const klass = (input.estimateClass && input.estimateClass >= 1 && input.estimateClass <= 5
      ? Math.round(input.estimateClass) : inferEstimateClass(out.map((l) => ({ hasQuantity: !!(l.input.quantity && l.input.quantity > 0), basis: l.forecast?.basis ?? 'none' })))) as EstimateClass;
    const cls = ESTIMATE_CLASSES[klass];
    const afterVat = totals.subtotal + totals.vat;

    return {
      date, region, regionName: regionName(region),
      regime: regimeOn(date, this.legal),
      reserve: policy,
      assumptions: { expectedBidders: bidders, deliveryMonths },
      lines: out,
      totals,
      range: { subtotalP10: band('p10'), subtotalP90: band('p90') },
      proposed: proposedLines.length ? {
        lines: proposedLines.length, subtotal: proposedSubtotal, forecastSubtotal: forecastOfProposed,
        ratio: forecastOfProposed ? proposedSubtotal / forecastOfProposed : null,
        belowP10: proposedLines.filter((l) => l.forecast!.position?.zone === 'below_p10').length,
        aboveP90: proposedLines.filter((l) => l.forecast!.position?.zone === 'above_p90').length,
      } : null,
      estimateClass: {
        class: klass, inferred: !input.estimateClass, label: cls.label, accuracy: cls.accuracy,
        // EXPRO contingency: a project-cost buffer shown beside the estimate — not the statutory reserve, not added to the total.
        contingency: { rates: cls.contingency, low: afterVat * cls.contingency[0], high: cls.contingency[1] === null ? null : afterVat * cls.contingency[1] },
      },
    };
  }

  /**
   * Price-study report (تقرير دراسة الأسعار) for one item: everything an
   * auditor needs to replicate the number — the full series including the
   * excluded rows and why, the IR Art 27 basis of each, the statistic and why,
   * the index used and its dates, P10/P50/P90, sample rules, and who prepared it.
   */
  async priceStudy(productId: string, q: { quantity?: number | null; region?: string | null; date?: string | null; bidders?: number | null; deliveryMonths?: number | null; reserveRate?: number | null }, viewer: Principal) {
    const product = await this.db.getRepository(ProductRow).findOneBy({ id: productId });
    if (!product) throw new DomainError('not_found', 'Product not found');
    const date = q.date ? new Date(q.date) : new Date();
    if (Number.isNaN(date.getTime())) throw new DomainError('validation', 'Invalid date');
    const policy = reservePolicy(date, this.legal, q.reserveRate);
    const target = { quantity: q.quantity ?? null, region: q.region || null, date, bidders: q.bidders ?? null, deliveryMonths: q.deliveryMonths ?? null };
    const f = await this.forecastFor(product, target, policy.rate, { allComparables: true });
    const { model, integrity } = await this.cache.get();
    const sector = sectorOf(model, product.segment);
    const used = new Map(f.comparables.map((c) => [c.id, c]));

    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT o.id, o.kind, o.awarded, o.unit_price, o.quantity, o.unit_raw, o.observed_on, o.region, o.flags, o.excluded, o.reviewed,
             o.contract_id, o.source_id, o.party_name, c.number AS contract_number, c.title AS contract_title, nullif(c.bidders_count, 0) AS bidders
        FROM observations o JOIN contracts c ON c.id = o.contract_id
       WHERE o.product_id = $1 ORDER BY o.observed_on DESC`, [productId]);
    const blocking = new Set(BLOCKING_FLAGS);
    const series = rows.map((r) => {
      const kind = r.kind as 'contract' | 'offer' | 'estimate';
      const awarded = r.awarded as boolean;
      const c = used.get(r.id as string);
      const flags = (r.flags as string[]) ?? [];
      let reason: string | null = null;
      if (r.excluded) reason = 'excluded_by_reviewer';
      else if (kind === 'estimate') reason = 'entity_estimate_not_evidence';
      else if (!r.unit_price || Number(r.unit_price) <= 0) reason = 'no_price';
      else if (!r.reviewed && flags.some((x) => blocking.has(x))) reason = `flag:${flags.find((x) => blocking.has(x))}`;
      else if (!c) reason = 'not_used';
      const visible = canSeeNames(viewer, r.source_id as string);
      return {
        id: r.id, date: r.observed_on, kind, awarded,
        basis: kind === 'estimate' ? 'entity_estimate' : kind === 'contract' || awarded ? 'previous_contracts' : 'market_prices',
        region: regionName(r.region as string), quantity: r.quantity === null ? null : Number(r.quantity), unitRaw: r.unit_raw,
        bidders: r.bidders === null ? null : Number(r.bidders),
        unitPrice: r.unit_price === null ? null : Number(r.unit_price),
        adjustedPrice: c?.adjustedPrice ?? null, weight: c?.weight ?? null, factors: c?.factors ?? null,
        included: !!c, reason,
        screened: integrity.get(r.contract_id as string)?.suspicious ?? false,
        reference: visible ? (r.contract_number as string | null) ?? (r.contract_title as string) : null,
        party: visible ? r.party_name : null,
      };
    });
    const user = await this.db.getRepository(UserRow).findOneBy({ id: viewer.userId });
    const names = await this.titles([product.segment, product.classificationCode].filter(Boolean) as string[]);
    return {
      generatedAt: new Date(),
      preparedBy: user ? { name: user.name, email: user.email } : null,
      item: {
        id: product.id, name: product.name, unit: product.unit, unitLabel: UNIT_LABELS[product.unit as CanonicalUnit] ?? null,
        classificationCode: product.classificationCode, classificationName: product.classificationCode ? names[product.classificationCode] ?? null : null,
        segment: product.segment, segmentName: product.segment ? names[product.segment] ?? null : null,
      },
      request: { ...target, regionName: regionName(target.region), pricingDate: f.pricingDate },
      regime: regimeOn(date, this.legal),
      reserve: policy,
      bases: ART27_BASIS,
      method: {
        statistic: 'weighted_median',
        why: 'الوسيط الموزون لا يتأثر بسعر شاذ واحد؛ الوزن للعقود المرساة أعلى من العروض، وللأحدث أعلى من الأقدم (نصف العمر 18 شهرًا)، ولنفس المنطقة أعلى.',
        weights: { contract: 1, awardedOffer: 0.9, losingOffer: 0.45, entityEstimate: 0, halfLifeMonths: 18, sameRegion: 1.25, screenedDeal: 0.5 },
        adjustments: f.components,
        timeSource: f.timeSource, indexSeries: f.indexSeries,
        sector: {
          annualTrend: sector.annualTrend, quantityElasticity: sector.quantityElasticity, biddersElasticity: sector.biddersElasticity,
          singleBidPremium: sector.singleBidPremium, offerPremium: Math.exp(-sector.offerLogGap) - 1, logSpread: sector.logSpread,
        },
      },
      result: {
        basis: f.basis, confidence: f.confidence, unitPrice: f.unitPrice, uncalibrated: f.uncalibrated, calibration: f.calibration,
        competition: f.competition, rules: f.rules, evidence: f.evidence, estimate: f.estimate, similarProducts: f.similarProducts,
      },
      series,
      approval: { approvedBy: null, approvedAt: null },
    };
  }

  /** Financial-opening checks for one tender: legal thresholds, integrity screens, unbalanced lines. */
  async checkTenderOffers(input: { date?: string | null; estimateTotal?: number | null; allocation?: number | null; reserveRate?: number | null; marketP50?: number | null; marketP90?: number | null; offers: OfferInput[] }) {
    if (!input.offers?.length) throw new DomainError('validation', 'At least one offer is required');
    const date = input.date ? new Date(input.date) : new Date();
    if (Number.isNaN(date.getTime())) throw new DomainError('validation', 'Invalid date');
    const policy = reservePolicy(date, this.legal, input.reserveRate);
    const market = input.marketP50 && input.marketP90 ? { p50: input.marketP50, p90: input.marketP90 } : null;
    const result = checkOffers({
      regime: policy.regime, estimateTotal: input.estimateTotal ?? null, reserveRate: policy.rate,
      allocation: input.allocation ?? null, market, offers: input.offers,
    });
    return { regime: policy.regime, reserve: policy, ...result, screens: bidScreens(input.offers.map((o) => o.total)) };
  }

  /** Backtest report + how the model pools sectors — the evidence that the numbers can be trusted. */
  async accuracy() {
    const bt = await this.cache.accuracy();
    const { model } = await this.cache.get();
    const names = await this.titles((bt?.report.bySegment ?? []).map((s) => s.segment));
    // Per source: a demo source's "estimates" are generated from the award, so its comparison proves nothing — say so.
    const srcRows: Array<{ contract_id: string; source_id: string; name: string; demo: boolean }> = await this.db.query(
      'SELECT c.id AS contract_id, s.id AS source_id, s.name, s.demo FROM contracts c JOIN sources s ON s.id = c.source_id');
    const srcOf = new Map(srcRows.map((r) => [r.contract_id, r]));
    const bySourceCases = new Map<string, NonNullable<typeof bt>['cases']>();
    for (const c of bt?.cases ?? []) {
      const s = srcOf.get(c.dealId);
      if (s) (bySourceCases.get(s.source_id) ?? bySourceCases.set(s.source_id, []).get(s.source_id)!).push(c);
    }
    const bySource = [...bySourceCases].map(([id, cases]) => {
      const s = srcRows.find((r) => r.source_id === id)!;
      const r = scoreBacktest(cases);
      return { sourceId: id, name: s.name, demo: s.demo, cases: r.cases, forecasted: r.forecasted, model: r.model, naive: r.naive, entity: r.entity, paired: r.paired, coverage: r.coverage };
    });
    const realCases = (bt?.cases ?? []).filter((c) => srcOf.get(c.dealId) && !srcOf.get(c.dealId)!.demo);
    return {
      ranAt: bt?.at ?? null, durationMs: bt?.ms ?? null,
      real: realCases.length ? scoreBacktest(realCases) : null,
      bySource,
      report: bt ? { ...bt.report, bySegment: bt.report.bySegment.map((s) => ({ ...s, name: names[s.segment] ?? s.segment })) } : null,
      calibration: this.cache.calibrationFor(null),
      timeChoice: this.cache.timeChoices(),
      pooling: model.pooling,
      market: {
        quantityElasticity: model.global.quantityElasticity, biddersElasticity: model.global.biddersElasticity,
        singleBidPremium: model.global.singleBidPremium, typicalBidders: model.global.typicalBidders,
        biddersEvidence: model.global.biddersEvidence, estimateGap: Math.exp(model.global.estimateLogGap) - 1, estimateEvidence: model.global.estimateEvidence,
      },
    };
  }
}
