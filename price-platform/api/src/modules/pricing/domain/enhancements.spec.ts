import { decideMatch, scopeOf } from '../../catalog/domain/cleaning';
import { normalizeArabic } from '../../../shared/domain/arabic';
import { ebTau2, normalCdf, wilcoxonSignedRank } from '../../../shared/domain/stats';
import { conformalCalibration, runBacktest, scoreBacktest } from './backtest';
import { forecast, trendAdjuster } from './forecast';
import { bidScreens, flagSuspiciousDeals, unbalancedLines } from './integrity';
import { checkOffers, inferEstimateClass, regimeOn, reservePolicy } from './legal';
import { fitMarketModel, sectorOf, type PricePoint } from './market-model';

const LEGAL = { law1448EffectiveFrom: new Date('2027-01-03'), law1448ReserveRate: null, policyReserveRate: 0.1 };

describe('legal regime and reserve', () => {
  it('1440 has no statutory reserve: the 10% is labelled as the entity policy', () => {
    const p = reservePolicy(new Date('2026-12-01'), LEGAL);
    expect(p).toMatchObject({ regime: '1440', kind: 'policy', rate: 0.1 });
  });
  it('1448 without its regulation is pending, with the published rate it is statutory', () => {
    expect(reservePolicy(new Date('2027-02-01'), LEGAL).kind).toBe('pending_regulation');
    expect(reservePolicy(new Date('2027-02-01'), { ...LEGAL, law1448ReserveRate: 0.07 }, 0.2)).toMatchObject({ kind: 'statutory', rate: 0.07 });
    expect(regimeOn(new Date('2027-02-01'), { law1448EffectiveFrom: null })).toBe('1440');
  });
  it('flags offers at financial opening without excluding them', () => {
    const r = checkOffers({
      regime: '1448', estimateTotal: 1000, reserveRate: 0.1, offers: [
        { id: 'low', total: 740 }, { id: 'ok', total: 1050 }, { id: 'high', total: 1200, statedTotal: 1000 },
      ],
    });
    expect(r.ceiling).toBeCloseTo(1100);
    expect(r.offers.find((o) => o.id === 'low')!.flags).toContain('abnormally_low');
    expect(r.offers.find((o) => o.id === 'high')!.flags).toEqual(expect.arrayContaining(['above_ceiling', 'arithmetic_gap']));
    expect(r.best).toBe('low');
    expect(r.negotiate).toBe(false);
  });
  it('infers the estimate class from how complete the BoQ is', () => {
    expect(inferEstimateClass([{ hasQuantity: true, basis: 'product' }])).toBe(2);
    expect(inferEstimateClass([{ hasQuantity: false, basis: 'similar' }])).toBe(4);
  });
});

describe('scope and gold memory', () => {
  const products = [
    { id: 'supply', name: 'توريد انترلوك 8 سم', unit: 'm2' as const, classificationCode: null, tanfeethItemIds: [] },
    { id: 'both', name: 'توريد وتركيب انترلوك 8 سم', unit: 'm2' as const, classificationCode: null, tanfeethItemIds: [], aliases: [normalizeArabic('بلاط متداخل ثمانية سم')] },
  ];
  it('reads the scope of a line', () => {
    expect(scopeOf('توريد وتركيب حديد تسليح')).toBe('supply_install');
    expect(scopeOf('توريد حديد تسليح')).toBe('supply');
    expect(scopeOf('صيانة مكيفات')).toBe('maintenance');
    expect(scopeOf('حديد تسليح')).toBeNull();
  });
  it('never links a supply-only line to a supply+install product', () => {
    const d = decideMatch({ descriptionNorm: normalizeArabic('توريد انترلوك ٨ سم'), unit: 'm2', tanfeethItemId: null }, products);
    expect(d).toMatchObject({ productId: 'supply' });
  });
  it('a reviewer-confirmed wording links on its own', () => {
    expect(decideMatch({ descriptionNorm: normalizeArabic('بلاط متداخل ثمانية سم'), unit: 'm2', tanfeethItemId: null }, products))
      .toMatchObject({ action: 'link', productId: 'both', method: 'memory' });
  });
});

describe('statistics', () => {
  it('empirical Bayes finds no between-group spread when groups differ only by noise', () => {
    const groups = [0.01, -0.01, 0.005, -0.004].map((est) => ({ est, se2: 0.01, parent: 0 }));
    expect(ebTau2(groups)).toBeLessThan(0.001);
    const spread = [0.5, -0.5, 0.4, -0.45].map((est) => ({ est, se2: 0.001, parent: 0 }));
    expect(ebTau2(spread)!).toBeGreaterThan(0.1);
  });
  it('Wilcoxon sees a consistent difference and not a coin flip', () => {
    expect(wilcoxonSignedRank([0.1, 0.2, 0.15, 0.3, 0.12, 0.22, 0.05, 0.18])!.p).toBeLessThan(0.05);
    expect(wilcoxonSignedRank([0.1, -0.1, 0.2, -0.2, 0.15, -0.15, 0.05, -0.05])!.p).toBeGreaterThan(0.5);
    expect(normalCdf(1.2815515655446004)).toBeCloseTo(0.9, 4);
  });
});

describe('integrity screens', () => {
  it('measures CV, the gap of the two lowest and the relative distance', () => {
    const s = bidScreens([100, 130, 131, 132, 133]);
    expect(s.diffp).toBeCloseTo(0.3, 5);
    expect(s.rd!).toBeGreaterThan(10);
    expect(s.kurt).not.toBeNull();
  });
  it('flags the extreme tail (a winner set apart from bunched cover bids)', () => {
    const deals = Array.from({ length: 30 }, (_, i) => ({ dealId: `d${i}`, screens: bidScreens([100, 110 + (i % 7) * 4, 125 + (i % 5) * 6, 140 + i]) }));
    deals.push({ dealId: 'rig', screens: bidScreens([100, 140, 140.5, 141]) });
    expect(flagSuspiciousDeals(deals).has('rig')).toBe(true);
    expect(flagSuspiciousDeals(deals.slice(0, 10)).size).toBe(0);
  });
  it('finds a significant unbalanced line', () => {
    const r = unbalancedLines([{ id: 'a', quantity: 100, bidUnit: 160, estimateUnit: 100 }, { id: 'b', quantity: 1, bidUnit: 300, estimateUnit: 100 }], 100_000);
    expect(r.find((x) => x.id === 'a')).toMatchObject({ unbalanced: true, kind: 'high' });
    expect(r.find((x) => x.id === 'b')!.unbalanced).toBe(false);
  });
});

/** Known truth: bulk discount −0.10, −8% per log-bidder, single bid +10%, +5%/yr. */
function competitive(): PricePoint[] {
  const pts: PricePoint[] = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let deal = 0;
  for (let m = 0; m < 60; m++)
    for (const prod of [{ id: 'A', level: 100 }, { id: 'B', level: 50 }, { id: 'C', level: 300 }]) {
      const date = new Date(Date.UTC(2021, m, 10));
      const years = m / 12;
      const qty = [10, 100, 1000][m % 3];
      const n = 1 + (m % 5);
      const truth = prod.level * Math.pow(1.05, years) * Math.pow(qty / 100, -0.1) * Math.exp(-0.08 * Math.log(n) + (n === 1 ? 0.1 : 0));
      const price = truth * (1 + (rnd() - 0.5) * 0.04);
      const dealId = `d${deal++}`;
      pts.push({ id: `${dealId}c`, productId: prod.id, kind: 'contract', awarded: true, unitPrice: price, quantity: qty, date, region: 'riyadh', segment: '30000000', dealId, bidders: n });
      pts.push({ id: `${dealId}e`, productId: prod.id, kind: 'estimate', awarded: false, unitPrice: price * 0.8, quantity: qty, date, region: 'riyadh', segment: '30000000', dealId, bidders: n });
    }
  return pts;
}

describe('competition, quantity and calibration', () => {
  const pts = competitive();
  const model = fitMarketModel(pts);
  const s = sectorOf(model, '30000000');

  it('recovers the bulk discount and the competition effect', () => {
    expect(s.quantityElasticity).toBeLessThan(-0.07);
    expect(s.quantityElasticity).toBeGreaterThan(-0.13);
    expect(model.global.biddersElasticity).toBeLessThan(-0.04);
    expect(model.global.singleBidPremium).toBeGreaterThan(0.03);
  });

  it('does not use the entity estimate as price evidence', () => {
    const ev = pts.filter((p) => p.productId === 'A');
    const f = forecast({ quantity: 100, region: 'riyadh', date: new Date(Date.UTC(2026, 0, 10)), bidders: 3 }, ev.map((p) => ({ ...p, similarity: 1 })), s, trendAdjuster(s.annualTrend));
    expect(f.comparables.every((c) => c.kind !== 'estimate')).toBe(true);
    // estimates sit 20% low: had they been used, the median would be dragged down
    const truth = 100 * Math.pow(1.05, 5) * Math.exp(-0.08 * Math.log(3));
    expect(Math.abs(f.unitPrice!.p50 / truth - 1)).toBeLessThan(0.07);
    expect(f.competition!.singleBidUnitPrice!).toBeGreaterThan(f.unitPrice!.p50);
    expect(f.rules!.minimumMet).toBe(true);
  });

  it('escalates to the delivery mid-point and places a proposed price', () => {
    const ev = pts.filter((p) => p.productId === 'A').map((p) => ({ ...p, similarity: 1 }));
    const base = { quantity: 100, region: 'riyadh', date: new Date(Date.UTC(2026, 0, 10)) };
    const now = forecast(base, ev, s, trendAdjuster(s.annualTrend));
    const later = forecast({ ...base, deliveryMonths: 24 }, ev, s, trendAdjuster(s.annualTrend), { proposedUnitPrice: now.unitPrice!.p10 * 0.8 });
    expect(later.unitPrice!.p50).toBeGreaterThan(now.unitPrice!.p50);
    expect(later.pricingDate.getTime()).toBeGreaterThan(base.date.getTime());
    expect(later.position).toMatchObject({ zone: 'below_p10' });
    expect(later.position!.percentile).toBeLessThan(0.1);
  });

  it('backtests without looking ahead and calibrates P10–P90 toward 80%', () => {
    const cases = runBacktest(pts, { fit: (t) => fitMarketModel(t), time: (m, _t, seg) => trendAdjuster(sectorOf(m, seg).annualTrend) }, { minTrain: 30 });
    expect(cases.length).toBeGreaterThan(50);
    const report = scoreBacktest(cases);
    // bidders are unknown at tender time (the sector's typical number is assumed), so ±20% is the fair bar here
    expect(report.model.within20!).toBeGreaterThan(0.9);
    // the entity estimates are 20% low: the model must beat them, and significantly
    expect(report.paired.modelCloser!).toBeGreaterThan(0.9);
    expect(report.paired.test!.p).toBeLessThan(0.01);
    const cal = conformalCalibration(cases);
    expect(cal.global).not.toBeNull();
    expect(Math.abs(report.coverage.calibrated! - 0.8)).toBeLessThan(Math.abs(report.coverage.raw! - 0.8) + 0.05);
  });
});
