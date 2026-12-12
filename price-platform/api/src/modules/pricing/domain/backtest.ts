import { median, quantile, wilcoxonSignedRank } from '../../../shared/domain/stats';
import { forecast, type Calibration, type TimeAdjuster } from './forecast';
import { sectorOf, type MarketModel, type PricePoint } from './market-model';
import { quarterOf } from './sector-index';

/**
 * Honest accuracy: a rolling-origin backtest.
 *
 * For every quarter, the model is fitted ONLY on what was known before the
 * quarter began, then asked to price each awarded contract line signed in it —
 * as if an estimator had used the platform on the tender date. The same lines
 * are compared with the entity's own sealed estimate (when the feed carried
 * it) and with a naive baseline (median of the product's earlier award prices,
 * unadjusted). Template: Alabama DOT IR 17-02 (moving-window validation, paired
 * comparison with the agency's estimates); FHWA's bar is ≥ 50% of estimates
 * within ±10% of the award.
 */

export interface BacktestCase {
  id: string;
  productId: string;
  segment: string | null;
  dealId: string;
  date: Date;
  actual: number;
  basis: 'product' | 'similar' | 'none';
  p10: number | null;
  p50: number | null;
  p90: number | null;
  entity: number | null;
  naive: number | null;
}

export interface BacktestDeps {
  fit: (train: PricePoint[]) => MarketModel;
  time: (model: MarketModel, train: PricePoint[], segment: string | null) => TimeAdjuster;
}

const quarterStart = (q: string): Date => {
  const [y, n] = q.split('-Q').map(Number);
  return new Date(Date.UTC(y, (n - 1) * 3, 1));
};

export function runBacktest(points: PricePoint[], deps: BacktestDeps, opts: { minTrain?: number; maxQuarters?: number } = {}): BacktestCase[] {
  const minTrain = opts.minTrain ?? 60;
  const targets = points.filter((p) => p.kind === 'contract' && p.unitPrice > 0);
  const quarters = [...new Set(targets.map((p) => quarterOf(p.date)))].sort((a, b) => quarterStart(a).getTime() - quarterStart(b).getTime());
  const estimates = new Map<string, number>();
  for (const p of points) if (p.kind === 'estimate' && p.unitPrice > 0) estimates.set(`${p.dealId}|${p.productId}`, p.unitPrice);

  const out: BacktestCase[] = [];
  const qs = opts.maxQuarters ? quarters.slice(-opts.maxQuarters) : quarters;
  for (const q of qs) {
    const start = quarterStart(q);
    const train = points.filter((p) => p.date < start);
    if (train.length < minTrain) continue;
    const model = deps.fit(train);
    const trainByProduct = new Map<string, PricePoint[]>();
    for (const p of train) (trainByProduct.get(p.productId) ?? trainByProduct.set(p.productId, []).get(p.productId)!).push(p);
    const timeCache = new Map<string, TimeAdjuster>();
    for (const c of targets.filter((p) => quarterOf(p.date) === q)) {
      const hist = (trainByProduct.get(c.productId) ?? []).filter((p) => p.dealId !== c.dealId);
      const seg = c.segment ?? '';
      const time = timeCache.get(seg) ?? timeCache.set(seg, deps.time(model, train, c.segment)).get(seg)!;
      const f = forecast(
        { quantity: c.quantity, region: c.region, date: c.date, bidders: null },
        hist.map((p) => ({ ...p, similarity: 1 })),
        sectorOf(model, c.segment),
        time,
        { reserveRate: 0 },
      );
      const awards = hist.filter((p) => p.kind === 'contract' || p.awarded).map((p) => p.unitPrice);
      out.push({
        id: c.id, productId: c.productId, segment: c.segment, dealId: c.dealId, date: c.date, actual: c.unitPrice,
        basis: f.basis, p10: f.unitPrice?.p10 ?? null, p50: f.unitPrice?.p50 ?? null, p90: f.unitPrice?.p90 ?? null,
        entity: estimates.get(`${c.dealId}|${c.productId}`) ?? null,
        naive: median(awards),
      });
    }
  }
  return out;
}

/** Accuracy of one method on the cases where it gave a number. Ratios are forecast ÷ actual. */
export interface Metrics {
  n: number;
  /** Median |ln(forecast/actual)| — symmetric; MAPE favours under-forecasting. */
  medianAbsLog: number | null;
  /** Median absolute % error. */
  mdape: number | null;
  /** Share within ±10% (FHWA bar: ≥ 50%) and ±20%. */
  within10: number | null;
  within20: number | null;
  /** Median ln ratio: > 0 over-estimates, < 0 under-estimates. */
  bias: number | null;
}

function metrics(pairs: Array<{ f: number; y: number }>): Metrics {
  const ok = pairs.filter((p) => p.f > 0 && p.y > 0);
  if (!ok.length) return { n: 0, medianAbsLog: null, mdape: null, within10: null, within20: null, bias: null };
  const lr = ok.map((p) => Math.log(p.f / p.y));
  const ape = ok.map((p) => Math.abs(p.f / p.y - 1));
  return {
    n: ok.length,
    medianAbsLog: median(lr.map(Math.abs)),
    mdape: median(ape),
    within10: ape.filter((x) => x <= 0.1).length / ok.length,
    within20: ape.filter((x) => x <= 0.2).length / ok.length,
    bias: median(lr),
  };
}

/** Pinball (quantile) loss in log space, averaged over P10/P50/P90. Lower is better. */
function pinball(cases: BacktestCase[]): number | null {
  const ok = cases.filter((c) => c.p10 && c.p50 && c.p90);
  if (!ok.length) return null;
  const loss = (q: number, pred: number, y: number) => {
    const d = Math.log(y) - Math.log(pred);
    return Math.max(q * d, (q - 1) * d);
  };
  return ok.reduce((s, c) => s + (loss(0.1, c.p10!, c.actual) + loss(0.5, c.p50!, c.actual) + loss(0.9, c.p90!, c.actual)) / 3, 0) / ok.length;
}

/** Conformity score: how far outside [P10, P90] the actual fell (≤ 0 = inside), log space. */
const score = (c: BacktestCase) => Math.max(Math.log(c.p10!) - Math.log(c.actual), Math.log(c.actual) - Math.log(c.p90!));

/** Split-conformal δ: the ⌈(n+1)·level⌉/n quantile of the scores. */
function conformalDelta(scores: number[], level: number): number | null {
  const n = scores.length;
  if (n < 10) return null;
  return quantile(scores, Math.min(1, Math.ceil((n + 1) * level) / n));
}

/**
 * Calibration of P10/P90 to ~80% real coverage, per sector (Mondrian) with a
 * fallback to the whole market below `minN` cases (Romano et al. CQR; finite
 * sample coverage guarantee under exchangeability).
 */
export function conformalCalibration(cases: BacktestCase[], level = 0.8, minN = 20): { global: Calibration | null; bySegment: Record<string, Calibration> } {
  const ok = cases.filter((c) => c.p10 && c.p90);
  const make = (cs: BacktestCase[], scope: Calibration['scope']): Calibration | null => {
    const s = cs.map(score);
    const delta = conformalDelta(s, level);
    return delta === null ? null : { delta, n: cs.length, scope, coverageBefore: s.filter((x) => x <= 0).length / cs.length };
  };
  const global = make(ok, 'global');
  const bySegment: Record<string, Calibration> = {};
  const bySeg = new Map<string, BacktestCase[]>();
  for (const c of ok) if (c.segment) (bySeg.get(c.segment) ?? bySeg.set(c.segment, []).get(c.segment)!).push(c);
  for (const [seg, cs] of bySeg) if (cs.length >= minN) { const m = make(cs, 'segment'); if (m) bySegment[seg] = m; }
  return { global, bySegment };
}

export interface BacktestReport {
  cases: number;
  forecasted: number;
  noForecastShare: number | null;
  fromDate: Date | null;
  toDate: Date | null;
  model: Metrics;
  naive: Metrics;
  entity: Metrics;
  /** Same lines, model vs entity estimate — the claim that matters. */
  paired: {
    n: number;
    model: Metrics;
    entity: Metrics;
    /** Share of lines where the platform was closer than the entity. */
    modelCloser: number | null;
    /** Wilcoxon signed-rank on |ln r_model| − |ln r_entity| (p < 0.05 = a real difference). */
    test: { n: number; z: number; p: number } | null;
  };
  /** Share of awards inside P10–P90 (target ≈ 80%): raw model, and after rolling calibration using only earlier cases. */
  coverage: { raw: number | null; calibrated: number | null; n: number };
  pinball: number | null;
  bySegment: Array<{ segment: string; n: number; model: Metrics; entity: Metrics; coverage: number | null }>;
}

export function scoreBacktest(cases: BacktestCase[]): BacktestReport {
  const fc = cases.filter((c) => c.p50);
  const model = metrics(fc.map((c) => ({ f: c.p50!, y: c.actual })));
  const naive = metrics(cases.filter((c) => c.naive).map((c) => ({ f: c.naive!, y: c.actual })));
  const entity = metrics(cases.filter((c) => c.entity).map((c) => ({ f: c.entity!, y: c.actual })));
  const both = fc.filter((c) => c.entity);
  const absM = both.map((c) => Math.abs(Math.log(c.p50! / c.actual)));
  const absE = both.map((c) => Math.abs(Math.log(c.entity! / c.actual)));

  // Rolling calibration: each case is judged with a δ learnt only from cases before it.
  const sorted = [...fc].filter((c) => c.p10 && c.p90).sort((a, b) => a.date.getTime() - b.date.getTime());
  let inRaw = 0;
  let inCal = 0;
  let nCal = 0;
  const past: number[] = [];
  for (const c of sorted) {
    const s = score(c);
    if (s <= 0) inRaw++;
    const d = conformalDelta(past, 0.8);
    if (d !== null) { nCal++; if (s <= d) inCal++; }
    past.push(s);
  }

  const segs = new Map<string, BacktestCase[]>();
  for (const c of fc) if (c.segment) (segs.get(c.segment) ?? segs.set(c.segment, []).get(c.segment)!).push(c);

  const dates = cases.map((c) => c.date.getTime());
  return {
    cases: cases.length,
    forecasted: fc.length,
    noForecastShare: cases.length ? 1 - fc.length / cases.length : null,
    fromDate: dates.length ? new Date(Math.min(...dates)) : null,
    toDate: dates.length ? new Date(Math.max(...dates)) : null,
    model,
    naive,
    entity,
    paired: {
      n: both.length,
      model: metrics(both.map((c) => ({ f: c.p50!, y: c.actual }))),
      entity: metrics(both.map((c) => ({ f: c.entity!, y: c.actual }))),
      modelCloser: both.length ? absM.filter((m, i) => m < absE[i]).length / both.length : null,
      test: wilcoxonSignedRank(absM.map((m, i) => m - absE[i])),
    },
    coverage: { raw: sorted.length ? inRaw / sorted.length : null, calibrated: nCal ? inCal / nCal : null, n: sorted.length },
    pinball: pinball(fc),
    bySegment: [...segs.entries()].map(([segment, cs]) => ({
      segment,
      n: cs.length,
      model: metrics(cs.map((c) => ({ f: c.p50!, y: c.actual }))),
      entity: metrics(cs.filter((c) => c.entity).map((c) => ({ f: c.entity!, y: c.actual }))),
      coverage: cs.filter((c) => c.p10 && c.p90).length ? cs.filter((c) => c.p10 && c.p90 && score(c) <= 0).length / cs.filter((c) => c.p10 && c.p90).length : null,
    })).sort((a, b) => b.n - a.n),
  };
}
