import {
  clamp, ebShrink, ebTau2, mad, mean, median, shrink, theilSen, YEAR_MS,
} from '../../../shared/domain/stats';

/**
 * The market model: what moves a price besides the product itself.
 *
 * Work is in log-price space. Every market observation is turned into a
 * "contract-equivalent" price (a losing offer is usually above the awarded
 * price), then measured against its own product's typical level (`rel`). What
 * is left in `rel` is time, place, quantity and competition — what we learn.
 *
 * Pooling. A sector with three contracts must not claim a 40% yearly rise, so
 * every sector parameter is pulled toward its parent. How hard is no longer a
 * hand-picked constant: an empirical-Bayes step measures how much sectors
 * really differ (τ²) against how noisy each one's own estimate is (se²) and
 * keeps w = τ²/(τ²+se²) of the sector's own value (Efron & Morris; Brown 2008).
 * With fewer than three sectors to compare, the old fixed prior is used.
 *
 * The entity's own estimate (القيمة التقديرية) is NOT price evidence: feeding
 * it back would make the platform anchor on the number it is meant to check
 * (the Korean standard-price rules exclude it for the same reason). Its gap to
 * the award is still measured, as a diagnostic and as the backtest baseline.
 */

export type ObservationKind = 'contract' | 'offer' | 'estimate';

export interface PricePoint {
  id: string;
  productId: string;
  kind: ObservationKind;
  awarded: boolean;
  unitPrice: number;
  quantity: number | null;
  date: Date;
  region: string | null;
  segment: string | null;
  /** Groups the offers/estimate/contract of one deal (the contract id). */
  dealId: string;
  /** Number of offers in the deal; null when the feed did not carry offers. */
  bidders?: number | null;
  /** The deal tripped the bid-rigging screens (informational; down-weighted). */
  screened?: boolean;
}

export interface SectorModel {
  segment: string | null;
  /** Yearly price change, as a fraction (0.06 = +6%/yr). */
  annualTrend: number;
  trendEvidence: number;
  /** log(contract-equivalent / losing-offer price): typically negative. */
  offerLogGap: number;
  /** log(contract / estimate): positive when the entity under-estimates. Diagnostic only. */
  estimateLogGap: number;
  estimateEvidence: number;
  /** d log(price) / d log(quantity). Negative = bulk discount. */
  quantityElasticity: number;
  quantityEvidence: number;
  /** d log(price) / d log(bidders): more competitors, lower price. */
  biddersElasticity: number;
  /** Extra log price when only one offer came in (no competition at all). */
  singleBidPremium: number;
  biddersEvidence: number;
  /** Median number of offers in this sector's deals (what to assume for a new tender). */
  typicalBidders: number;
  /** Multiplicative price factor per region (1 = national typical). */
  regionFactors: Record<string, { factor: number; evidence: number }>;
  /** Typical log dispersion of a single price around its product level. */
  logSpread: number;
  /** Share of each parameter that comes from this sector's own data (0 = all parent, 1 = all own). */
  ownWeight: { trend: number; quantity: number; offerGap: number };
}

export interface MarketModel {
  global: SectorModel;
  sectors: Record<string, SectorModel>;
  /** Per product: median contract-equivalent log price and its date centre. */
  productLevels: Record<string, { logLevel: number; centre: number; logQty: number | null; n: number }>;
  /** Between-sector variances learnt by the empirical-Bayes step (null = too few sectors, fixed prior used). */
  pooling: { trend: number | null; quantity: number | null; offerGap: number | null; region: number | null };
}

/**
 * Priors. Quantity: about −0.10 for construction work items (log-log slopes of
 * −0.12…−0.13 reported for paving, Alabama DOT IR 17-02 shows scale is the
 * single largest accuracy gain); no sourced figure exists for goods, so a mild
 * −0.05 and the data decide. Bidders: −2…−4% per extra bidder in the public
 * works literature → θ ≈ −0.08 on ln N (1→2 bidders ≈ −5.5%).
 */
export const PRIOR = {
  trend: 0.03, // ~ Saudi CPI order of magnitude; overwritten by index data when present
  offerLogGap: Math.log(0.9),
  estimateLogGap: 0,
  elasticityWorks: -0.1,
  elasticityGoods: -0.05,
  elasticityGlobal: -0.07,
  biddersElasticity: -0.08,
  singleBidPremium: 0.05,
  typicalBidders: 3,
  logSpread: 0.25,
  kTrend: 8,
  kGap: 5,
  kRegion: 6,
  kElasticity: 10,
  kBidders: 12,
  kSingle: 20,
};

/** UNSPSC segments that are construction work rather than goods/services. */
const WORKS_SEGMENTS = new Set(['22000000', '30000000', '72000000', '95000000']);
export const isWorksSegment = (segment: string | null): boolean => !!segment && WORKS_SEGMENTS.has(segment);

const t = (d: Date) => d.getTime() / YEAR_MS;
const isAward = (p: PricePoint) => p.kind === 'contract' || (p.kind === 'offer' && p.awarded);
/** Median-based estimators are ~π/2 noisier than a mean. */
const MEDIAN_EFF = Math.PI / 2;

/** Gaps between kinds measured inside the same deal and product. */
function kindGaps(points: PricePoint[]) {
  const byDealProduct = new Map<string, PricePoint[]>();
  for (const p of points) {
    const k = `${p.dealId}|${p.productId}`;
    (byDealProduct.get(k) ?? byDealProduct.set(k, []).get(k)!).push(p);
  }
  const offerGaps: number[] = [];
  const estimateGaps: number[] = [];
  for (const group of byDealProduct.values()) {
    const contract = group.find((p) => p.kind === 'contract') ?? group.find((p) => p.kind === 'offer' && p.awarded);
    if (!contract) continue;
    const losing = group.filter((p) => p.kind === 'offer' && !p.awarded).map((p) => Math.log(p.unitPrice));
    const m = median(losing);
    if (m !== null) offerGaps.push(Math.log(contract.unitPrice) - m);
    const est = group.find((p) => p.kind === 'estimate');
    if (est) estimateGaps.push(Math.log(contract.unitPrice) - Math.log(est.unitPrice));
  }
  return { offerGaps, estimateGaps };
}

export function contractEquivalentLog(p: PricePoint, s: Pick<SectorModel, 'offerLogGap' | 'estimateLogGap'>): number {
  const lp = Math.log(p.unitPrice);
  if (p.kind === 'contract' || (p.kind === 'offer' && p.awarded)) return lp;
  if (p.kind === 'offer') return lp + s.offerLogGap;
  return lp + s.estimateLogGap;
}

/** Raw (un-pooled) sector estimates with their sampling variance — the input of the EB step. */
interface Raw {
  trend: { est: number; se2: number } | null;
  quantity: { est: number; se2: number } | null;
  offerGap: { est: number; se2: number } | null;
  regions: Record<string, { est: number; se2: number }>;
}

interface Tau { trend: number | null; quantity: number | null; offerGap: number | null; region: number | null }

/** Robust slope with an approximate sampling variance. */
function slopeWithSe(pairs: Array<[number, number]>): { est: number; se2: number } | null {
  if (pairs.length < 3) return null;
  const b = theilSen(pairs);
  if (b === null) return null;
  const xm = mean(pairs.map((p) => p[0]))!;
  const sxx = pairs.reduce((s, [x]) => s + (x - xm) ** 2, 0);
  if (sxx <= 1e-9) return null;
  const res = mad(pairs.map(([x, y]) => y - b * x)) ?? 0;
  return { est: b, se2: (MEDIAN_EFF * Math.max(res, 0.02) ** 2) / sxx };
}

function fitSector(
  segment: string | null,
  all: PricePoint[],
  parent: SectorModel | null,
  tau: Tau | null,
): { model: SectorModel; raw: Raw } {
  const elasticityPrior = parent ? (isWorksSegment(segment) ? PRIOR.elasticityWorks : PRIOR.elasticityGoods) : PRIOR.elasticityGlobal;
  const prior: SectorModel = parent ?? {
    segment: null,
    annualTrend: PRIOR.trend,
    trendEvidence: 0,
    offerLogGap: PRIOR.offerLogGap,
    estimateLogGap: PRIOR.estimateLogGap,
    estimateEvidence: 0,
    quantityElasticity: elasticityPrior,
    quantityEvidence: 0,
    biddersElasticity: PRIOR.biddersElasticity,
    singleBidPremium: PRIOR.singleBidPremium,
    biddersEvidence: 0,
    typicalBidders: PRIOR.typicalBidders,
    regionFactors: {},
    logSpread: PRIOR.logSpread,
    ownWeight: { trend: 0, quantity: 0, offerGap: 0 },
  };
  /** Pool a raw estimate toward its parent: EB when τ² is known, else the fixed prior worth k observations. */
  const pool = (raw: { est: number; se2: number } | null, n: number, parentVal: number, tau2: number | null, k: number) => {
    if (!raw) return { value: parentVal, own: 0 };
    if (tau2 !== null) {
      const w = tau2 / (tau2 + raw.se2);
      return { value: ebShrink(raw.est, raw.se2, parentVal, tau2), own: w };
    }
    return { value: shrink(raw.est, n, parentVal, k), own: n / (n + k) };
  };

  const { offerGaps, estimateGaps } = kindGaps(all);
  const rawOffer = offerGaps.length
    ? { est: median(offerGaps)!, se2: (MEDIAN_EFF * Math.max(mad(offerGaps) ?? 0, 0.03) ** 2) / offerGaps.length }
    : null;
  const offer = pool(rawOffer, offerGaps.length, prior.offerLogGap, tau?.offerGap ?? null, PRIOR.kGap);
  const offerLogGap = offer.value;
  const estimateLogGap = shrink(median(estimateGaps) ?? prior.estimateLogGap, estimateGaps.length, prior.estimateLogGap, PRIOR.kGap);
  const gaps = { offerLogGap, estimateLogGap };

  // Market evidence only: the entity's estimate is not a market price.
  const points = all.filter((p) => p.kind !== 'estimate');
  const byProduct = new Map<string, PricePoint[]>();
  for (const p of points) (byProduct.get(p.productId) ?? byProduct.set(p.productId, []).get(p.productId)!).push(p);

  const trendPairs: Array<[number, number]> = [];
  const residuals: Array<{ p: PricePoint; rel: number; dt: number; lq: number | null }> = [];
  for (const group of byProduct.values()) {
    const ce = group.map((p) => contractEquivalentLog(p, gaps));
    const level = median(ce)!;
    const centre = mean(group.map((p) => t(p.date)))!;
    const lqs = group.filter((p) => p.quantity && p.quantity > 0).map((p) => Math.log(p.quantity!));
    const lqMed = median(lqs);
    group.forEach((p, i) => {
      const dt = t(p.date) - centre;
      residuals.push({ p, rel: ce[i] - level, dt, lq: p.quantity && lqMed !== null ? Math.log(p.quantity) - lqMed : null });
    });
    const spanYears = Math.max(...group.map((p) => t(p.date))) - Math.min(...group.map((p) => t(p.date)));
    if (group.length >= 2 && spanYears > 0.15) group.forEach((p, i) => trendPairs.push([t(p.date) - centre, ce[i] - level]));
  }

  // Time: robust slope of residual vs time, within products only.
  const priorSlope = Math.log(1 + prior.annualTrend);
  const rawTrendRaw = slopeWithSe(trendPairs);
  const rawTrend = rawTrendRaw ? { est: clamp(rawTrendRaw.est, -0.4, 0.6), se2: rawTrendRaw.se2 } : null;
  const trend = pool(rawTrend, trendPairs.length, priorSlope, tau?.trend ?? null, PRIOR.kTrend);
  const slope = trend.value;

  // Quantity: slope of detrended residual vs log-quantity deviation.
  const qPairs = residuals.filter((r) => r.lq !== null && Math.abs(r.lq) > 0.05).map((r) => [r.lq!, r.rel - slope * r.dt] as [number, number]);
  const rawQRaw = qPairs.length >= 4 ? slopeWithSe(qPairs) : null;
  const rawQ = rawQRaw ? { est: clamp(rawQRaw.est, -0.5, 0.1), se2: rawQRaw.se2 } : null;
  const qty = pool(rawQ, qPairs.length, elasticityPrior, tau?.quantity ?? null, PRIOR.kElasticity);
  const quantityElasticity = clamp(qty.value, -0.4, 0.05);

  // Region: mean detrended residual per region, pooled toward the parent factor.
  const byRegion = new Map<string, number[]>();
  for (const r of residuals) {
    if (!r.p.region) continue;
    const adj = r.rel - slope * r.dt - (r.lq ?? 0) * quantityElasticity;
    (byRegion.get(r.p.region) ?? byRegion.set(r.p.region, []).get(r.p.region)!).push(adj);
  }
  const spreadRaw = mad(residuals.map((r) => r.rel - slope * r.dt));
  const logSpread = clamp(shrink(spreadRaw ?? prior.logSpread, residuals.length, prior.logSpread, 6), 0.05, 1.2);

  const regionFactors: SectorModel['regionFactors'] = {};
  const rawRegions: Raw['regions'] = {};
  for (const [region, xs] of byRegion) {
    const parentLog = Math.log(prior.regionFactors[region]?.factor ?? 1);
    const s = xs.length >= 3 ? (mad(xs) ?? logSpread) : logSpread;
    const raw = { est: mean(xs)!, se2: Math.max(s, 0.03) ** 2 / xs.length };
    rawRegions[region] = raw;
    const est = pool(raw, xs.length, parentLog, tau?.region ?? null, PRIOR.kRegion).value;
    regionFactors[region] = { factor: Math.exp(clamp(est, -0.5, 0.5)), evidence: xs.length };
  }
  for (const [region, f] of Object.entries(prior.regionFactors)) regionFactors[region] ??= { factor: f.factor, evidence: 0 };

  // Competition. Learnt once for the whole market (too sparse per sector), inherited by sectors.
  let biddersElasticity = prior.biddersElasticity;
  let singleBidPremium = prior.singleBidPremium;
  let biddersEvidence = prior.biddersEvidence;
  if (!parent) {
    const comp = residuals
      .filter((r) => isAward(r.p) && r.p.bidders && r.p.bidders >= 1)
      .map((r) => ({
        n: r.p.bidders!,
        y: r.rel - slope * r.dt - (r.lq ?? 0) * quantityElasticity - Math.log(regionFactors[r.p.region ?? '']?.factor ?? 1),
      }));
    const multi = comp.filter((c) => c.n >= 2);
    const lnMean = mean(multi.map((c) => Math.log(c.n))) ?? 0;
    const thetaPairs = multi.map((c) => [Math.log(c.n) - lnMean, c.y] as [number, number]);
    const distinctN = new Set(multi.map((c) => c.n)).size;
    const rawTheta = thetaPairs.length >= 8 && distinctN >= 2 ? theilSen(thetaPairs) : null;
    biddersElasticity = clamp(shrink(rawTheta ?? PRIOR.biddersElasticity, thetaPairs.length, PRIOR.biddersElasticity, PRIOR.kBidders), -0.25, 0.05);
    const single = comp.filter((c) => c.n === 1).map((c) => c.y);
    const base = median(multi.map((c) => c.y - biddersElasticity * Math.log(c.n)));
    const rawGamma = single.length >= 3 && base !== null ? median(single)! - base : null;
    const n1 = Math.min(single.length, multi.length);
    singleBidPremium = clamp(shrink(rawGamma ?? PRIOR.singleBidPremium, n1, PRIOR.singleBidPremium, PRIOR.kSingle), -0.1, 0.3);
    biddersEvidence = comp.length;
  }
  const dealBidders = new Map<string, number>();
  for (const p of points) if (p.bidders && p.bidders >= 1) dealBidders.set(p.dealId, p.bidders);
  const typicalBidders = Math.max(1, Math.round(median([...dealBidders.values()]) ?? prior.typicalBidders));

  return {
    model: {
      segment,
      annualTrend: Math.exp(slope) - 1,
      trendEvidence: trendPairs.length,
      offerLogGap,
      estimateLogGap,
      estimateEvidence: estimateGaps.length,
      quantityElasticity,
      quantityEvidence: qPairs.length,
      biddersElasticity,
      singleBidPremium,
      biddersEvidence,
      typicalBidders,
      regionFactors,
      logSpread,
      ownWeight: { trend: trend.own, quantity: qty.own, offerGap: offer.own },
    },
    raw: { trend: rawTrend, quantity: rawQ, offerGap: rawOffer, regions: rawRegions },
  };
}

export function fitMarketModel(points: PricePoint[], opts: { pooling?: 'eb' | 'fixed' } = {}): MarketModel {
  const valid = points.filter((p) => p.unitPrice > 0 && Number.isFinite(p.unitPrice));
  const global = fitSector(null, valid, null, null).model;
  const bySegment = new Map<string, PricePoint[]>();
  for (const p of valid) if (p.segment) (bySegment.get(p.segment) ?? bySegment.set(p.segment, []).get(p.segment)!).push(p);

  // Pass 1: raw sector estimates → how much do sectors really differ (τ²)?
  const first = [...bySegment].map(([seg, pts]) => ({ seg, raw: fitSector(seg, pts, global, null).raw }));
  const tau: Tau = opts.pooling === 'fixed' ? { trend: null, quantity: null, offerGap: null, region: null } : {
    trend: ebTau2(first.filter((f) => f.raw.trend).map((f) => ({ ...f.raw.trend!, parent: Math.log(1 + global.annualTrend) }))),
    quantity: ebTau2(first.filter((f) => f.raw.quantity).map((f) => ({
      ...f.raw.quantity!, parent: isWorksSegment(f.seg) ? PRIOR.elasticityWorks : PRIOR.elasticityGoods,
    }))),
    offerGap: ebTau2(first.filter((f) => f.raw.offerGap).map((f) => ({ ...f.raw.offerGap!, parent: global.offerLogGap }))),
    region: ebTau2(first.flatMap((f) => Object.entries(f.raw.regions).map(([r, x]) => ({
      ...x, parent: Math.log(global.regionFactors[r]?.factor ?? 1),
    })))),
  };

  // Pass 2: each sector pooled with the measured τ².
  const sectors: Record<string, SectorModel> = {};
  for (const [seg, pts] of bySegment) sectors[seg] = fitSector(seg, pts, global, tau).model;

  const productLevels: MarketModel['productLevels'] = {};
  const byProduct = new Map<string, PricePoint[]>();
  for (const p of valid) if (p.kind !== 'estimate') (byProduct.get(p.productId) ?? byProduct.set(p.productId, []).get(p.productId)!).push(p);
  for (const [id, pts] of byProduct) {
    const s = (pts[0].segment && sectors[pts[0].segment]) || global;
    const lqs = pts.filter((p) => p.quantity && p.quantity > 0).map((p) => Math.log(p.quantity!));
    productLevels[id] = {
      logLevel: median(pts.map((p) => contractEquivalentLog(p, s)))!,
      centre: mean(pts.map((p) => t(p.date)))!,
      logQty: median(lqs),
      n: pts.length,
    };
  }
  return { global, sectors, productLevels, pooling: tau };
}

export const sectorOf = (m: MarketModel, segment: string | null): SectorModel =>
  (segment && m.sectors[segment]) || m.global;
