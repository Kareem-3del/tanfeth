import { vatRateOn } from '../../../shared/domain/regions';
import { clamp, cv, mean, normalCdf, weightedQuantile, yearsBetween, Z90 } from '../../../shared/domain/stats';
import { contractEquivalentLog, type PricePoint, type SectorModel } from './market-model';

/**
 * Expected price of a product for a given place, quantity, competition and
 * date — with the evidence it stands on and each adjustment shown separately.
 *
 * This is a suggestion for a human estimator (R-03), never a value written into
 * a competition: it returns its basis, its confidence and the deals it used.
 *
 * Method (practitioner order — FAR 15.404, FHWA, RICS NRM 1): every comparable
 * price is normalised for kind (offer → award), time (index or trend, to the
 * delivery mid-point), region, quantity and number of bidders; the headline is
 * the weighted median; P10/P90 come from the model spread, then widened or
 * narrowed by split-conformal calibration on past forecasts so that about 80%
 * of real awards actually land inside them.
 */

/** Price-level change between two dates: a bid index, a published index, or the sector trend. */
export type TimeSource = 'bid_index' | 'index' | 'trend' | 'mixed';
export interface TimeAdjuster {
  factor(from: Date, to: Date): { factor: number; source: TimeSource };
}

export function trendAdjuster(annualTrend: number): TimeAdjuster {
  return { factor: (from, to) => ({ factor: Math.pow(1 + annualTrend, yearsBetween(from, to)), source: 'trend' }) };
}

/**
 * Index-based adjuster: index values by date; outside the covered range the
 * sector trend continues from the nearest index point.
 */
export function indexAdjuster(points: Array<{ period: Date; value: number }>, annualTrend: number, label: 'index' | 'bid_index' = 'index'): TimeAdjuster {
  const sorted = [...points].filter((p) => p.value > 0).sort((a, b) => a.period.getTime() - b.period.getTime());
  if (sorted.length < 2) return trendAdjuster(annualTrend);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const level = (d: Date): { v: number; inside: boolean } => {
    if (d.getTime() === first.period.getTime()) return { v: first.value, inside: true };
    if (d < first.period) return { v: first.value / Math.pow(1 + annualTrend, yearsBetween(d, first.period)), inside: false };
    if (d >= last.period) return { v: last.value * Math.pow(1 + annualTrend, yearsBetween(last.period, d)), inside: d.getTime() === last.period.getTime() };
    for (let i = 1; i < sorted.length; i++) {
      const b = sorted[i];
      if (d <= b.period) {
        const a = sorted[i - 1];
        const f = (d.getTime() - a.period.getTime()) / (b.period.getTime() - a.period.getTime());
        return { v: a.value + f * (b.value - a.value), inside: true };
      }
    }
    return { v: last.value, inside: true };
  };
  return {
    factor(from, to) {
      const a = level(from);
      const b = level(to);
      return { factor: b.v / a.v, source: a.inside && b.inside ? label : a.inside || b.inside ? 'mixed' : 'trend' };
    },
  };
}

export interface ForecastTarget {
  quantity: number | null;
  region: string | null;
  /** Tender date (VAT rate, age of evidence). */
  date: Date;
  /** Expected number of offers; null = the sector's typical number. */
  bidders?: number | null;
  /** Contract duration: prices escalate to its mid-point (RICS/GAO practice). */
  deliveryMonths?: number | null;
}

export interface ForecastEvidence extends PricePoint {
  /** 1 for the product itself; <1 for a similar product used as a proxy. */
  similarity: number;
}

export interface Comparable {
  id: string;
  kind: PricePoint['kind'];
  awarded: boolean;
  dealId: string;
  originalPrice: number;
  adjustedPrice: number;
  weight: number;
  screened: boolean;
  factors: { kind: number; time: number; region: number; quantity: number; bidders: number };
}

/** Conformal widening learnt from the backtest (log space, added on each side). */
export interface Calibration { delta: number; n: number; scope: 'segment' | 'global'; coverageBefore: number | null }

export interface Forecast {
  basis: 'product' | 'similar' | 'none';
  confidence: 'high' | 'medium' | 'low';
  unitPrice: { p10: number; p50: number; p90: number } | null;
  /** The same P10/P90 before calibration (what the model alone would say). */
  uncalibrated: { p10: number; p90: number } | null;
  calibration: Calibration | null;
  offers: { typical: number; high: number } | null;
  /** Weighted-geometric mean of each adjustment across the evidence. */
  components: { base: number; kind: number; time: number; region: number; quantity: number; bidders: number } | null;
  timeSource: TimeSource;
  pricingDate: Date;
  competition: { assumedBidders: number; typical: number; singleBidUnitPrice: number | null } | null;
  evidence: { observations: number; contracts: number; deals: number; effective: number; newest: Date | null; screened: number };
  /** Sample rules a price study must meet (IN 65/2021-style, adapted). */
  rules: {
    minimumDeals: 3; minimumMet: boolean;
    cv: number | null; mean: number | null; meanShown: boolean;
    /** Share of evidence older than its age window (12 months for awards, 6 for offers) — updated by index, but older. */
    agedShare: number;
  } | null;
  /** Where a proposed unit price sits on the forecast distribution. */
  position: { proposed: number; percentile: number; zone: 'below_p10' | 'inside' | 'above_p90' } | null;
  comparables: Comparable[];
  estimate: {
    unitPrice: number; quantity: number; subtotal: number; vatRate: number; vat: number;
    reserveRate: number; reserve: number; total: number;
  } | null;
}

/** The entity's estimate weighs 0: it is the number being checked, not evidence. */
export const KIND_WEIGHT = { contract: 1, awardedOffer: 0.9, offer: 0.45, estimate: 0 };
const HALF_LIFE_YEARS = 1.5;
const SCREENED_WEIGHT = 0.5;
const MONTH_MS = 30.4375 * 24 * 3600 * 1000;

export function forecast(
  target: ForecastTarget,
  evidence: ForecastEvidence[],
  sector: SectorModel,
  time: TimeAdjuster,
  opts: { reserveRate?: number; calibration?: Calibration | null; proposedUnitPrice?: number | null } = {},
): Forecast {
  const pricingDate = target.deliveryMonths && target.deliveryMonths > 0
    ? new Date(target.date.getTime() + (target.deliveryMonths / 2) * MONTH_MS)
    : target.date;
  const usable = evidence.filter((e) => e.unitPrice > 0 && e.similarity > 0 && e.kind !== 'estimate');
  const empty: Forecast = {
    basis: 'none', confidence: 'low', unitPrice: null, uncalibrated: null, calibration: null, offers: null, components: null,
    timeSource: 'trend', pricingDate, competition: null,
    evidence: { observations: 0, contracts: 0, deals: 0, effective: 0, newest: null, screened: 0 }, rules: null, position: null,
    comparables: [], estimate: null,
  };
  if (!usable.length) return empty;

  const basis: Forecast['basis'] = usable.some((e) => e.similarity >= 0.999) ? 'product' : 'similar';
  const pool = basis === 'product' ? usable.filter((e) => e.similarity >= 0.999) : usable;
  const targetRegionF = target.region ? sector.regionFactors[target.region]?.factor ?? 1 : 1;
  const assumedBidders = Math.max(1, Math.round(target.bidders ?? sector.typicalBidders));
  const competitionLog = (n: number) => sector.biddersElasticity * Math.log(n) + (n === 1 ? sector.singleBidPremium : 0);
  const sources = new Set<TimeSource>();

  const comps: Comparable[] = pool.map((e) => {
    const kindF = Math.exp(contractEquivalentLog(e, sector) - Math.log(e.unitPrice));
    const tf = time.factor(e.date, pricingDate);
    sources.add(tf.source);
    const regionF = target.region && e.region ? targetRegionF / (sector.regionFactors[e.region]?.factor ?? 1) : 1;
    const qtyF = target.quantity && e.quantity && target.quantity > 0 && e.quantity > 0
      ? Math.pow(target.quantity / e.quantity, sector.quantityElasticity) : 1;
    const bidF = e.bidders && e.bidders >= 1 ? Math.exp(competitionLog(assumedBidders) - competitionLog(e.bidders)) : 1;
    const adjusted = e.unitPrice * kindF * tf.factor * regionF * qtyF * bidF;
    const age = Math.max(0, yearsBetween(e.date, target.date));
    const kw = e.kind === 'contract' ? KIND_WEIGHT.contract : e.awarded ? KIND_WEIGHT.awardedOffer : KIND_WEIGHT.offer;
    const sameRegion = target.region && e.region === target.region ? 1.25 : 1;
    const weight = kw * Math.pow(0.5, age / HALF_LIFE_YEARS) * Math.pow(e.similarity, 2) * sameRegion * (e.screened ? SCREENED_WEIGHT : 1);
    return {
      id: e.id, kind: e.kind, awarded: e.awarded, dealId: e.dealId, originalPrice: e.unitPrice, adjustedPrice: adjusted, weight,
      screened: !!e.screened, factors: { kind: kindF, time: tf.factor, region: regionF, quantity: qtyF, bidders: bidF },
    };
  });

  const w = comps.map((c) => c.weight);
  const sumW = w.reduce((a, b) => a + b, 0);
  const effective = sumW > 0 ? (sumW * sumW) / w.reduce((a, b) => a + b * b, 0) : 0;
  const p50 = weightedQuantile(comps.map((c) => c.adjustedPrice), w, 0.5)!;
  const gmean = (f: (c: Comparable) => number) => Math.exp(comps.reduce((s, c) => s + c.weight * Math.log(f(c)), 0) / sumW);

  const sigma = sector.logSpread * Math.sqrt(1 + 1 / Math.max(effective, 0.5)) * (basis === 'similar' ? 1.5 : 1);
  const half = Z90 * sigma;
  const cal = opts.calibration ?? null;
  // Conformal δ may narrow (δ<0) as well as widen, but never collapse the band.
  const delta = cal ? Math.max(cal.delta, -0.8 * half) : 0;
  const unitPrice = { p10: p50 * Math.exp(-half - delta), p50, p90: p50 * Math.exp(half + delta) };
  const typicalOffer = p50 / Math.exp(sector.offerLogGap);

  const contracts = pool.filter((e) => e.kind === 'contract' || (e.kind === 'offer' && e.awarded)).length;
  const deals = new Set(pool.map((e) => e.dealId)).size;
  const newest = new Date(Math.max(...pool.map((e) => e.date.getTime())));
  const ageNewest = yearsBetween(newest, target.date);
  const confidence: Forecast['confidence'] =
    basis === 'product' && contracts >= 4 && deals >= 3 && ageNewest < 2 && sigma < 0.35 ? 'high'
      : basis === 'product' && contracts >= 1 && ageNewest < 4 ? 'medium' : 'low';

  const adjusted = comps.map((c) => c.adjustedPrice);
  const cvAdj = cv(adjusted);
  const aged = pool.filter((e) => yearsBetween(e.date, target.date) > ((e.kind === 'contract' || e.awarded) ? 1 : 0.5)).length;

  let position: Forecast['position'] = null;
  if (opts.proposedUnitPrice && opts.proposedUnitPrice > 0) {
    const sLow = Math.log(p50 / unitPrice.p10) / Z90;
    const sHigh = Math.log(unitPrice.p90 / p50) / Z90;
    const d = Math.log(opts.proposedUnitPrice / p50);
    const z = d / Math.max(d < 0 ? sLow : sHigh, 1e-6);
    const percentile = normalCdf(z);
    position = {
      proposed: opts.proposedUnitPrice, percentile,
      zone: opts.proposedUnitPrice < unitPrice.p10 ? 'below_p10' : opts.proposedUnitPrice > unitPrice.p90 ? 'above_p90' : 'inside',
    };
  }

  const reserveRate = clamp(opts.reserveRate ?? 0.1, 0, 0.5);
  const qty = target.quantity && target.quantity > 0 ? target.quantity : 1;
  const subtotal = p50 * qty;
  const vatRate = vatRateOn(target.date);
  const vat = subtotal * vatRate;
  // Same rule as Tanfeeth's estimated-value file (tender-wizard/lib/estimate.ts) and Law 1448's
  // definition: the reserve is a percentage of the total INCLUDING taxes.
  const reserve = (subtotal + vat) * reserveRate;

  return {
    basis,
    confidence,
    unitPrice,
    uncalibrated: { p10: p50 * Math.exp(-half), p90: p50 * Math.exp(half) },
    calibration: cal,
    offers: { typical: typicalOffer, high: typicalOffer * Math.exp(half + delta) },
    components: {
      base: Math.exp(comps.reduce((s, c) => s + c.weight * Math.log(c.originalPrice), 0) / sumW),
      kind: gmean((c) => c.factors.kind),
      time: gmean((c) => c.factors.time),
      region: gmean((c) => c.factors.region),
      quantity: gmean((c) => c.factors.quantity),
      bidders: gmean((c) => c.factors.bidders),
    },
    timeSource: sources.size === 1 ? [...sources][0] : 'mixed',
    pricingDate,
    competition: {
      assumedBidders,
      typical: sector.typicalBidders,
      singleBidUnitPrice: assumedBidders === 1 ? p50 : p50 * Math.exp(competitionLog(1) - competitionLog(assumedBidders)),
    },
    evidence: { observations: pool.length, contracts, deals, effective, newest, screened: comps.filter((c) => c.screened).length },
    rules: {
      minimumDeals: 3, minimumMet: deals >= 3,
      cv: cvAdj, mean: mean(adjusted), meanShown: cvAdj !== null && cvAdj <= 0.25,
      agedShare: aged / pool.length,
    },
    position,
    comparables: comps.sort((a, b) => b.weight - a.weight),
    estimate: { unitPrice: p50, quantity: qty, subtotal, vatRate, vat, reserveRate, reserve, total: subtotal + vat + reserve },
  };
}
