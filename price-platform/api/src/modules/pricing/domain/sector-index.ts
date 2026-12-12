import { mean } from '../../../shared/domain/stats';
import { contractEquivalentLog, sectorOf, type MarketModel, type PricePoint } from './market-model';

/**
 * Price index per sector and quarter — "which sector got more expensive".
 *
 * Each observation is measured against its own product's level (so a sector
 * that simply bought pricier things in Q3 does not look inflated), and the
 * quarter's index is the geometric mean of those relatives, scaled so the
 * first quarter with data is 100. A quarter with fewer than `minPerCell`
 * observations is left out instead of drawn from one or two deals.
 */

export interface IndexPoint { quarter: string; index: number; n: number }
export interface SectorIndex {
  segment: string;
  points: IndexPoint[];
  /** Change of the last four quarters' mean vs the four before, fraction. Null without both windows. */
  yoy: number | null;
  /** Fitted yearly trend from the market model, fraction. */
  annualTrend: number;
  observations: number;
}

export const quarterOf = (d: Date): string => `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;

const quarterOrdinal = (q: string): number => {
  const [y, qq] = q.split('-Q');
  return Number(y) * 4 + Number(qq) - 1;
};

export function sectorIndices(points: PricePoint[], model: MarketModel, minPerCell = 2): SectorIndex[] {
  const cells = new Map<string, Map<string, number[]>>();
  const counts = new Map<string, number>();
  for (const p of points) {
    if (!p.segment || p.unitPrice <= 0 || p.kind === 'estimate') continue;
    const level = model.productLevels[p.productId];
    if (!level || level.n < 2) continue; // a product seen once carries no price movement
    const rel = contractEquivalentLog(p, sectorOf(model, p.segment)) - level.logLevel;
    const seg = cells.get(p.segment) ?? cells.set(p.segment, new Map()).get(p.segment)!;
    const q = quarterOf(p.date);
    (seg.get(q) ?? seg.set(q, []).get(q)!).push(rel);
    counts.set(p.segment, (counts.get(p.segment) ?? 0) + 1);
  }

  const out: SectorIndex[] = [];
  for (const [segment, byQuarter] of cells) {
    const raw = [...byQuarter.entries()]
      .filter(([, xs]) => xs.length >= minPerCell)
      .map(([quarter, xs]) => ({ quarter, logIdx: mean(xs)!, n: xs.length }))
      .sort((a, b) => quarterOrdinal(a.quarter) - quarterOrdinal(b.quarter));
    if (!raw.length) continue;
    const base = raw[0].logIdx;
    const pts = raw.map((r) => ({ quarter: r.quarter, index: 100 * Math.exp(r.logIdx - base), n: r.n }));

    let yoy: number | null = null;
    const lastQ = quarterOrdinal(pts[pts.length - 1].quarter);
    const recent = pts.filter((p) => quarterOrdinal(p.quarter) > lastQ - 4);
    const prior = pts.filter((p) => quarterOrdinal(p.quarter) <= lastQ - 4 && quarterOrdinal(p.quarter) > lastQ - 8);
    if (recent.length && prior.length) {
      const g = (xs: IndexPoint[]) => Math.exp(mean(xs.map((x) => Math.log(x.index)))!);
      yoy = g(recent) / g(prior) - 1;
    }
    out.push({
      segment,
      points: pts,
      yoy,
      annualTrend: sectorOf(model, segment).annualTrend,
      observations: counts.get(segment) ?? 0,
    });
  }
  return out.sort((a, b) => (b.yoy ?? b.annualTrend) - (a.yoy ?? a.annualTrend));
}

/**
 * The sector's own bid-price index as a time adjuster — the strongest time
 * factor in the evidence (an agency's own quarterly bid index: MAPE 12.5% vs
 * 15–22% for national construction indices, Alabama DOT IR 17-02). Only used
 * when it is well fed: at least `minQuarters` quarters with `minN`
 * observations each. Quarter values are smoothed (n-weighted, 3 quarters,
 * log space) so a single odd deal does not swing the index; each quarter is
 * placed at its middle day.
 */
export function bidIndexSeries(idx: SectorIndex | undefined, minQuarters = 6, minN = 3): Array<{ period: Date; value: number }> | null {
  if (!idx) return null;
  const good = idx.points.filter((p) => p.n >= minN);
  if (good.length < minQuarters) return null;
  const logs = good.map((p) => Math.log(p.index));
  return good.map((p, i) => {
    let sw = 0;
    let s = 0;
    for (let j = Math.max(0, i - 1); j <= Math.min(good.length - 1, i + 1); j++) {
      const w = good[j].n * (j === i ? 2 : 1);
      sw += w;
      s += w * logs[j];
    }
    const [y, q] = p.quarter.split('-Q').map(Number);
    return { period: new Date(Date.UTC(y, (q - 1) * 3 + 1, 15)), value: 100 * Math.exp(s / sw) };
  });
}
