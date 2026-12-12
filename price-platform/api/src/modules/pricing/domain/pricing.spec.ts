import { normalizeArabic, similarity } from '../../../shared/domain/arabic';
import { canonicalUnit } from '../../../shared/domain/units';
import { regionOf, vatRateOn } from '../../../shared/domain/regions';
import { weightedQuantile } from '../../../shared/domain/stats';
import { decideMatch, outlierFlags, unspscLevels } from '../../catalog/domain/cleaning';
import { fitMarketModel, type PricePoint } from './market-model';
import { forecast, indexAdjuster, trendAdjuster } from './forecast';
import { sectorIndices } from './sector-index';

describe('text, units, regions', () => {
  it('normalises Arabic spelling variants and digits', () => {
    expect(normalizeArabic('الخَرسانةُ المُسلّحة ٢٠ مم')).toBe('الخرسانه المسلحه 20 مم');
    expect(normalizeArabic('أسفلت')).toBe(normalizeArabic('اسفلت'));
  });
  it('scores the same item high and a different size low', () => {
    expect(similarity('توريد وتركيب انترلوك 8 سم', 'توريد و تركيب الانترلوك ٨ سم')).toBeGreaterThan(0.86);
    expect(similarity('ماسورة 20 مم', 'ماسورة 25 مم')).toBeLessThan(0.55);
  });
  it('reads units', () => {
    expect(canonicalUnit('م2')).toBe('m2');
    expect(canonicalUnit('متر مكعب')).toBe('m3');
    expect(canonicalUnit('م.ط')).toBe('m');
    expect(canonicalUnit('حبة')).toBe('each');
    expect(canonicalUnit('LS')).toBe('lump');
    expect(canonicalUnit('جهاز')).toBe('each');
    expect(canonicalUnit('يوم عمل')).toBe('day');
    expect(canonicalUnit('20x30')).toBeNull();
  });
  it('maps cities to regions and knows VAT history', () => {
    expect(regionOf('جدة')).toBe('makkah');
    expect(regionOf('محافظة الخبر')).toBe('eastern');
    expect(regionOf('مدينة لا توجد')).toBeNull();
    expect(vatRateOn(new Date('2020-06-30'))).toBe(0.05);
    expect(vatRateOn(new Date('2024-01-01'))).toBe(0.15);
  });
  it('splits UNSPSC levels', () => {
    expect(unspscLevels('30111601')).toEqual({ segment: '30000000', family: '30110000', klass: '30111600', commodity: '30111601' });
  });
  it('weighted median', () => {
    expect(weightedQuantile([1, 2, 3], [1, 1, 1], 0.5)).toBe(2);
    expect(weightedQuantile([10], [1], 0.9)).toBe(10);
  });
});

describe('cleaning', () => {
  const products = [
    { id: 'p1', name: 'توريد وتركيب انترلوك 8 سم', unit: 'm2' as const, classificationCode: null, tanfeethItemIds: ['t1'] },
    { id: 'p2', name: 'خرسانة مسلحة للقواعد', unit: 'm3' as const, classificationCode: null, tanfeethItemIds: [] },
  ];
  it('trusts the Tanfeeth catalog id first, then exact, then fuzzy', () => {
    expect(decideMatch({ descriptionNorm: 'اي شي', unit: 'm2', tanfeethItemId: 't1' }, products)).toMatchObject({ action: 'link', productId: 'p1', method: 'catalog' });
    expect(decideMatch({ descriptionNorm: normalizeArabic('خرسانة مسلحة للقواعد'), unit: 'm3', tanfeethItemId: null }, products)).toMatchObject({ action: 'link', method: 'exact' });
  });
  it('never links across units', () => {
    expect(decideMatch({ descriptionNorm: normalizeArabic('خرسانة مسلحة للقواعد'), unit: 'm2', tanfeethItemId: null }, products)).toEqual({ action: 'new' });
  });
  it('flags a x1000 slip and a wild price', () => {
    const base = [100, 105, 98, 110, 102, 97].map((p, i) => ({ id: `a${i}`, unitPrice: p }));
    const flags = outlierFlags([...base, { id: 'slip', unitPrice: 101000 }, { id: 'wild', unitPrice: 900 }]);
    expect(flags.get('slip')).toBe('unit_suspect');
    expect(flags.get('wild')).toBe('outlier');
    expect(flags.get('a0')).toBeUndefined();
  });
});

/** Synthetic market with known truth: +8%/yr, Eastern region +15%, losing offers 12% above award. */
function synthetic(): PricePoint[] {
  const pts: PricePoint[] = [];
  const products = [{ id: 'A', level: 100 }, { id: 'B', level: 40 }, { id: 'C', level: 900 }, { id: 'D', level: 12 }];
  let deal = 0;
  let noise = 0.37;
  const jitter = () => { noise = (noise * 9301 + 0.49297) % 1; return 1 + (noise - 0.5) * 0.04; };
  for (let y = 2021; y <= 2025; y++)
    for (const q of [1, 4, 7, 10])
      for (const prod of products)
        for (const region of ['riyadh', 'eastern']) {
          const date = new Date(Date.UTC(y, q, 15));
          const years = (date.getTime() - Date.UTC(2021, 0, 1)) / (365.25 * 864e5);
          const price = prod.level * Math.pow(1.08, years) * (region === 'eastern' ? 1.15 : 1) * jitter();
          const dealId = `d${deal++}`;
          const common = { productId: prod.id, quantity: 100, date, region, segment: '30000000', dealId };
          pts.push({ id: `${dealId}c`, kind: 'contract', awarded: false, unitPrice: price, ...common });
          pts.push({ id: `${dealId}o`, kind: 'offer', awarded: false, unitPrice: price * 1.12, ...common });
          pts.push({ id: `${dealId}e`, kind: 'estimate', awarded: false, unitPrice: price / 1.05, ...common });
        }
  return pts;
}

describe('market model + forecast', () => {
  const pts = synthetic();
  const model = fitMarketModel(pts);
  const s = model.sectors['30000000'];

  it('recovers trend, region premium and offer/estimate gaps', () => {
    expect(s.annualTrend).toBeGreaterThan(0.06);
    expect(s.annualTrend).toBeLessThan(0.1);
    const ratio = s.regionFactors.eastern.factor / s.regionFactors.riyadh.factor;
    expect(ratio).toBeGreaterThan(1.1);
    expect(ratio).toBeLessThan(1.2);
    expect(Math.exp(s.offerLogGap)).toBeCloseTo(1 / 1.12, 1);
    expect(Math.exp(s.estimateLogGap)).toBeCloseTo(1.05, 1);
  });

  it('forecasts product A in Eastern for mid-2026 near the truth', () => {
    const evidence = pts.filter((p) => p.productId === 'A').map((p) => ({ ...p, similarity: 1 }));
    const date = new Date(Date.UTC(2026, 6, 1));
    const f = forecast({ quantity: 100, region: 'eastern', date }, evidence, s, trendAdjuster(s.annualTrend));
    const truth = 100 * Math.pow(1.08, 5.5) * 1.15;
    expect(f.basis).toBe('product');
    expect(f.confidence).toBe('high');
    expect(Math.abs(f.unitPrice!.p50 / truth - 1)).toBeLessThan(0.06);
    expect(f.unitPrice!.p10).toBeLessThan(f.unitPrice!.p50);
    expect(f.estimate!.vatRate).toBe(0.15);
    // reserve is 10% of the total after VAT (Tanfeeth's estimated-value file): subtotal × 1.15 × 1.10
    expect(f.estimate!.reserve).toBeCloseTo((f.estimate!.subtotal + f.estimate!.vat) * 0.1, 6);
    expect(f.estimate!.total).toBeCloseTo(f.estimate!.subtotal * 1.15 * 1.1, 6);
  });

  it('uses a published index between its points', () => {
    const adj = indexAdjuster([{ period: new Date('2024-01-01'), value: 100 }, { period: new Date('2025-01-01'), value: 110 }], 0.02);
    expect(adj.factor(new Date('2024-01-01'), new Date('2025-01-01'))).toEqual({ factor: 1.1, source: 'index' });
  });

  it('returns nothing rather than a guess without evidence', () => {
    expect(forecast({ quantity: 1, region: null, date: new Date() }, [], s, trendAdjuster(0)).unitPrice).toBeNull();
  });

  it('builds a rising sector index', () => {
    const [idx] = sectorIndices(pts, model);
    expect(idx.points[idx.points.length - 1].index).toBeGreaterThan(130);
    expect(idx.yoy).toBeGreaterThan(0.05);
  });
});

describe('synonyms', () => {
  it('matches a laptop written two ways', () => {
    const { similarity: sim, coverage } = jest.requireActual('../../../shared/domain/arabic');
    expect(sim('جهاز لابتوب', 'حاسب محمول')).toBeGreaterThan(0.5);
    expect(coverage('حديد تسليح قطر 16 مم', 'حديد التسليح')).toBe(1);
  });
});
