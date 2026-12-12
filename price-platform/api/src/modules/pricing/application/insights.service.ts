import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { REGIONS, regionName } from '../../../shared/domain/regions';
import { median } from '../../../shared/domain/stats';
import { UNIT_LABELS, type CanonicalUnit } from '../../../shared/domain/units';
import { MarketCache, type LoadedPoint } from './market-cache';

/**
 * Aggregates for the analytics dashboard. Everything here is a count, a sum or a
 * distribution — never the name of another entity, a contractor or a source, so any
 * signed-in role may read it (R-10/11: other entities stay anonymous).
 */
const USABLE = `unit_price > 0 AND NOT excluded AND product_id IS NOT NULL`;
const USABLE_O = `o.unit_price > 0 AND NOT o.excluded AND o.product_id IS NOT NULL`;
const n = (v: unknown) => Number(v ?? 0);

/** Fixed-width histogram over [lo, hi] with open tails, so the chart's x-axis never shifts. */
function histogram(values: number[], lo: number, hi: number, step: number) {
  const bins: Array<{ from: number; to: number; n: number }> = [];
  for (let x = lo; x < hi - 1e-9; x += step) bins.push({ from: +x.toFixed(4), to: +(x + step).toFixed(4), n: 0 });
  let below = 0;
  let above = 0;
  values.forEach((v) => {
    if (v < lo) below += 1;
    else if (v >= hi) above += 1;
    else bins[Math.min(bins.length - 1, Math.floor((v - lo) / step))].n += 1;
  });
  return { bins, below, above, total: values.length, median: values.length ? median(values) : null };
}

@Injectable()
export class InsightsService {
  constructor(@Inject(DataSource) private readonly db: DataSource, @Inject(MarketCache) private readonly cache: MarketCache) {}

  /**
   * Annual price change per region: the median yearly log-slope between contract prices of the
   * SAME product in the SAME region at least three months apart (so mix and region effects
   * cancel). Fewer than 12 such pairs ⇒ null rather than a noisy number.
   */
  private regionTrends(points: LoadedPoint[]) {
    const byKey = new Map<string, LoadedPoint[]>();
    points.filter((p) => p.kind === 'contract' && p.region).forEach((p) => {
      const k = `${p.region}|${p.productId}`;
      (byKey.get(k) ?? byKey.set(k, []).get(k)!).push(p);
    });
    const slopes = new Map<string, number[]>();
    for (const [k, ps] of byKey) {
      const region = k.split('|')[0];
      const list = slopes.get(region) ?? slopes.set(region, []).get(region)!;
      const sorted = [...ps].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(-40);
      for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
          const dt = (sorted[j].date.getTime() - sorted[i].date.getTime()) / 31557600000;
          if (dt >= 0.25) list.push(Math.log(sorted[j].unitPrice / sorted[i].unitPrice) / dt);
        }
      }
    }
    return Object.fromEntries([...slopes].map(([r, xs]) => [r, xs.length >= 12 ? { trend: Math.exp(median(xs) ?? 0) - 1, pairs: xs.length } : { trend: null, pairs: xs.length }]));
  }

  /** Everything the region map shows, one row per region (all 13, even those without data). */
  private async regionDetail(points: LoadedPoint[], factors: Record<string, { factor: number; evidence: number }>) {
    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT region, count(*) AS contracts, coalesce(sum(value), 0) AS value, avg(nullif(bidders_count, 0)) AS bidders
        FROM contracts WHERE region IS NOT NULL GROUP BY 1`);
    const byRegion = new Map(rows.map((r) => [r.region as string, r]));
    const obs = new Map<string, number>();
    points.forEach((p) => p.region && obs.set(p.region, (obs.get(p.region) ?? 0) + 1));
    const trends = this.regionTrends(points);
    return REGIONS.map(({ code, name }) => {
      const r = byRegion.get(code);
      const f = factors[code];
      return {
        code, name,
        contracts: n(r?.contracts), value: n(r?.value), bidders: r?.bidders == null ? null : n(r.bidders),
        observations: obs.get(code) ?? 0,
        factor: f && f.evidence > 0 ? f.factor : null, factorEvidence: f?.evidence ?? 0,
        trend: trends[code]?.trend ?? null, trendPairs: trends[code]?.pairs ?? 0,
      };
    });
  }

  async summary() {
    const { model, points } = await this.cache.get();
    const regionMap = await this.regionDetail(points, model.global.regionFactors);
    // contracts and price lines per city (places only — no party names)
    const cityRows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT c.city, c.region, count(DISTINCT c.id) AS contracts, coalesce(sum(DISTINCT c.value), 0) AS value,
             count(o.id) FILTER (WHERE o.unit_price > 0 AND NOT o.excluded) AS observations
        FROM contracts c LEFT JOIN observations o ON o.contract_id = c.id
       WHERE c.city IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC`);
    const cityMap = cityRows.map((r) => ({ city: r.city as string, region: r.region as string | null, contracts: n(r.contracts), observations: n(r.observations) }));
    const [monthly, kindMonthly, regions, bidders, gaps, premiums, segments, topProducts, freshness, coverage, review, weekly] = await Promise.all([
      // contracts per month by contract date (received date when the contract has none)
      this.db.query(`
        SELECT to_char(date_trunc('month', coalesce(contract_date, received_at::date)), 'YYYY-MM') AS month,
               count(*) AS contracts, coalesce(sum(value), 0) AS value, coalesce(sum(estimate_value), 0) AS estimate,
               avg(nullif(bidders_count, 0)) AS bidders
          FROM contracts GROUP BY 1 ORDER BY 1`),
      // usable price observations per quarter and kind
      this.db.query(`
        SELECT to_char(date_trunc('quarter', observed_on), 'YYYY') || '-Q' || extract(quarter FROM observed_on) AS quarter, kind, count(*) AS n
          FROM observations WHERE ${USABLE} GROUP BY 1, 2 ORDER BY 1`),
      this.db.query(`
        SELECT region, count(*) AS contracts, coalesce(sum(value), 0) AS value, avg(nullif(bidders_count, 0)) AS bidders
          FROM contracts WHERE region IS NOT NULL GROUP BY 1 ORDER BY 3 DESC`),
      this.db.query(`SELECT least(bidders_count, 8) AS bidders, count(*) AS n FROM contracts GROUP BY 1 ORDER BY 1`),
      // award value against the entity's own estimate, per contract
      this.db.query(`SELECT value / estimate_value - 1 AS gap FROM contracts WHERE value > 0 AND estimate_value > 0`),
      // each losing offer against the awarded price for the same product in the same contract
      this.db.query(`
        WITH c AS (
          SELECT contract_id, product_id, percentile_cont(0.5) WITHIN GROUP (ORDER BY unit_price) AS p
            FROM observations WHERE kind = 'contract' AND ${USABLE} GROUP BY 1, 2)
        SELECT o.unit_price / c.p - 1 AS premium
          FROM observations o JOIN c USING (contract_id, product_id)
         WHERE o.kind = 'offer' AND NOT o.awarded AND o.unit_price > 0 AND NOT o.excluded`),
      // contract spend by sector (unit price × quantity on awarded lines)
      this.db.query(`
        SELECT p.segment, coalesce(cl.title_ar, p.segment) AS name, sum(o.unit_price * coalesce(o.quantity, 1)) AS value, count(*) AS lines
          FROM observations o JOIN products p ON p.id = o.product_id
          LEFT JOIN classifications cl ON cl.code = p.segment
         WHERE o.kind = 'contract' AND ${USABLE_O} AND p.segment IS NOT NULL
         GROUP BY 1, 2 ORDER BY 3 DESC`),
      this.db.query(`
        SELECT p.id, p.name, p.unit, count(*) AS observations, count(DISTINCT o.contract_id) AS contracts,
               percentile_cont(0.5) WITHIN GROUP (ORDER BY o.unit_price) FILTER (WHERE o.kind = 'contract') AS median,
               max(o.observed_on) AS last_seen
          FROM observations o JOIN products p ON p.id = o.product_id
         WHERE ${USABLE_O}
         GROUP BY 1, 2, 3 ORDER BY 4 DESC LIMIT 10`),
      this.db.query(`
        SELECT CASE WHEN age < 0.5 THEN 'h0' WHEN age < 1 THEN 'h1' WHEN age < 2 THEN 'h2' WHEN age < 3 THEN 'h3' ELSE 'h4' END AS bucket, count(*) AS n
          FROM (SELECT extract(epoch FROM (now() - observed_on::timestamptz)) / 31557600 AS age FROM observations WHERE ${USABLE}) t
         GROUP BY 1 ORDER BY 1`),
      this.db.query(`
        SELECT (SELECT count(*) FROM products) AS products,
               (SELECT count(*) FROM products WHERE segment IS NOT NULL) AS classified,
               (SELECT count(*) FROM (SELECT product_id FROM observations WHERE ${USABLE} GROUP BY 1 HAVING count(*) >= 5) t) AS well_evidenced,
               (SELECT count(*) FROM observations) AS lines,
               (SELECT count(*) FROM observations WHERE ${USABLE}) AS usable,
               (SELECT count(*) FROM observations WHERE product_id IS NOT NULL) AS linked`),
      this.db.query(`
        SELECT status, created_by, count(*) AS n FROM suggestions GROUP BY 1, 2`),
      this.db.query(`
        SELECT to_char(date_trunc('week', decided_at), 'YYYY-MM-DD') AS week, status, count(*) AS n
          FROM suggestions WHERE decided_at > now() - interval '12 weeks' AND status <> 'open' GROUP BY 1, 2 ORDER BY 1`),
    ]);

    // quarters × kinds as a dense table so stacked charts line up
    const quarters = [...new Set<string>(kindMonthly.map((r: { quarter: string }) => r.quarter))].sort();
    const byQuarter = quarters.map((q) => {
      const row = { quarter: q, contract: 0, offer: 0, estimate: 0 };
      kindMonthly.filter((r: { quarter: string }) => r.quarter === q).forEach((r: { kind: 'contract' | 'offer' | 'estimate'; n: string }) => { row[r.kind] = n(r.n); });
      return row;
    });

    const segTotal = segments.reduce((s: number, r: { value: string }) => s + n(r.value), 0);
    const topSeg = segments.slice(0, 6).map((r: { segment: string; name: string; value: string; lines: string }) => ({ segment: r.segment, name: r.name, value: n(r.value), lines: n(r.lines) }));
    const otherValue = segTotal - topSeg.reduce((s: number, r: { value: number }) => s + r.value, 0);

    const reviewTotals = { open: 0, accepted: 0, rejected: 0, ai: 0, rule: 0 };
    review.forEach((r: { status: 'open' | 'accepted' | 'rejected'; created_by: 'ai' | 'rule'; n: string }) => {
      reviewTotals[r.status] += n(r.n);
      reviewTotals[r.created_by] += n(r.n);
    });

    return {
      regionMap,
      cityMap,
      monthly: monthly.map((r: Record<string, unknown>) => ({ month: r.month as string, contracts: n(r.contracts), value: n(r.value), estimate: n(r.estimate), bidders: r.bidders === null ? null : n(r.bidders) })),
      observationsByQuarter: byQuarter,
      regions: regions.map((r: Record<string, unknown>) => ({ code: r.region as string, name: regionName(r.region as string) ?? (r.region as string), contracts: n(r.contracts), value: n(r.value), bidders: r.bidders === null ? null : n(r.bidders) })),
      bidders: bidders.map((r: Record<string, unknown>) => ({ bidders: n(r.bidders), contracts: n(r.n) })),
      awardVsEstimate: histogram(gaps.map((r: { gap: string }) => n(r.gap)), -0.25, 0.25, 0.025),
      offerPremium: histogram(premiums.map((r: { premium: string }) => n(r.premium)), -0.2, 0.6, 0.05),
      sectorSpend: { total: segTotal, top: topSeg, other: Math.max(0, otherValue) },
      topProducts: topProducts.map((r: Record<string, unknown>) => ({
        id: r.id as string, name: r.name as string, unitLabel: r.unit ? UNIT_LABELS[r.unit as CanonicalUnit] ?? null : null,
        observations: n(r.observations), contracts: n(r.contracts), median: r.median === null ? null : n(r.median), lastSeen: r.last_seen as string,
      })),
      freshness: Object.fromEntries(freshness.map((r: { bucket: string; n: string }) => [r.bucket, n(r.n)])),
      coverage: Object.fromEntries(Object.entries(coverage[0]).map(([k, v]) => [k, n(v)])),
      review: { totals: reviewTotals, weekly: weekly.map((r: Record<string, unknown>) => ({ week: r.week as string, status: r.status as string, n: n(r.n) })) },
    };
  }
}
