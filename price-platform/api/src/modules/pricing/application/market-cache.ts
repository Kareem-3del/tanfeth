import { Inject, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { median } from '../../../shared/domain/stats';
import { IndexPointRow, IndexSeriesRow } from '../../../shared/infrastructure/orm-entities';
import {
  conformalCalibration, runBacktest, scoreBacktest, type BacktestCase, type BacktestReport,
} from '../domain/backtest';
import { indexAdjuster, trendAdjuster, type Calibration, type TimeAdjuster } from '../domain/forecast';
import { bidScreens, flagSuspiciousDeals, leakFlags, type Screens } from '../domain/integrity';
import { fitMarketModel, sectorOf, type MarketModel, type PricePoint } from '../domain/market-model';
import { bidIndexSeries, sectorIndices } from '../domain/sector-index';

/** Flags that keep a line out of every number until a person clears it. */
export const BLOCKING_FLAGS = ['no_price', 'lump_sum', 'outlier', 'unit_suspect', 'tender_outlier', 'unmatched'];

export interface ProductBrief { id: string; name: string; nameNorm: string; unit: string | null; segment: string | null }

export interface LoadedPoint extends PricePoint {
  sourceId: string;
  unit: string | null;
}

type Series = Array<{ code: string; segments: string[]; points: Array<{ period: Date; value: number }> }>;

export interface DealIntegrity { screens: Screens; suspicious: boolean; leak: boolean }

/**
 * Time adjustment for a sector, best evidence first:
 *  1. the sector's own bid-price index — ONLY where the backtest showed it beats
 *     the alternative for that sector (champion–challenger, not assumed);
 *  2. a published index mapped to the sector (e.g. GASTAT construction cost);
 *  3. a general published index (CPI) — right for services, weak for works;
 *  4. the fitted sector trend.
 * `before` cuts published series at a date so a backtest never sees the future.
 */
export function chooseTimeAdjuster(
  model: MarketModel, points: PricePoint[], series: Series, segment: string | null,
  opts: { before?: Date; useBidIndex?: boolean; bidCache?: Map<string, ReturnType<typeof bidIndexSeries>> } = {},
): { adjuster: TimeAdjuster; series: string | null } {
  const trend = sectorOf(model, segment).annualTrend;
  if (segment && opts.useBidIndex) {
    let bid = opts.bidCache?.get(segment);
    if (bid === undefined) {
      const all = sectorIndices(points, model);
      for (const idx of all) opts.bidCache?.set(idx.segment, bidIndexSeries(idx));
      bid = opts.bidCache?.get(segment) ?? bidIndexSeries(all.find((s) => s.segment === segment));
    }
    if (bid) return { adjuster: indexAdjuster(bid, trend, 'bid_index'), series: `bid:${segment}` };
  }
  const cut = (s: Series[number]) => (opts.before ? s.points.filter((p) => p.period < opts.before!) : s.points);
  const own = series.find((s) => segment && s.segments.includes(segment) && cut(s).length >= 2);
  const general = series.find((s) => s.segments.length === 0 && cut(s).length >= 2);
  const pick = own ?? general;
  return pick ? { adjuster: indexAdjuster(cut(pick), trend), series: pick.code } : { adjuster: trendAdjuster(trend), series: null };
}

/**
 * The fitted market model, rebuilt at most once a minute or right after an
 * ingest. Fitting is cheap at this scale; a single cached copy keeps every page
 * reading the same numbers. The backtest (which refits the model once per past
 * quarter) runs in the background only when the data changed, and feeds the
 * conformal calibration of P10/P90.
 */
@Injectable()
export class MarketCache {
  private readonly log = new Logger('MarketCache');
  private model: MarketModel | null = null;
  private points: LoadedPoint[] = [];
  private products: ProductBrief[] = [];
  private series: Series = [];
  private integrity = new Map<string, DealIntegrity>();
  private bidCache = new Map<string, ReturnType<typeof bidIndexSeries>>();
  private builtAt = 0;
  private building: Promise<void> | null = null;

  private dataVersion = 1;
  private evaluatedVersion = 0;
  private evaluating: Promise<void> | null = null;
  private backtest: { report: BacktestReport; cases: BacktestCase[]; at: Date; ms: number } | null = null;
  private calibration: { global: Calibration | null; bySegment: Record<string, Calibration> } | null = null;
  /** Sectors where the bid index beat the standard time adjustment in the backtest. */
  private bidIndexWinners = new Set<string>();
  private timeChoice: Array<{ segment: string; n: number; standard: number | null; bidIndex: number | null; chosen: 'bid_index' | 'standard' }> = [];

  constructor(@Inject(DataSource) private readonly db: DataSource) {}

  invalidate() {
    this.builtAt = 0;
    this.dataVersion++;
  }

  async get(): Promise<{ model: MarketModel; points: LoadedPoint[]; products: ProductBrief[]; integrity: Map<string, DealIntegrity> }> {
    if (!this.model || Date.now() - this.builtAt > 60_000) {
      this.building ??= this.build().finally(() => (this.building = null));
      await this.building;
    }
    return { model: this.model!, points: this.points, products: this.products, integrity: this.integrity };
  }

  private async build() {
    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT o.id, o.product_id, o.kind, o.awarded, o.unit_price, o.quantity, o.observed_on, o.region,
             o.contract_id, o.source_id, o.unit, p.segment, nullif(c.bidders_count, 0) AS bidders
        FROM observations o JOIN products p ON p.id = o.product_id JOIN contracts c ON c.id = o.contract_id
       WHERE o.excluded = false AND o.unit_price > 0
         AND (o.reviewed = true OR NOT (o.flags && $1::text[]))`, [BLOCKING_FLAGS]);

    this.integrity = await this.screenDeals();
    this.points = rows.map((r) => ({
      id: r.id as string,
      productId: r.product_id as string,
      kind: r.kind as PricePoint['kind'],
      awarded: r.awarded as boolean,
      unitPrice: Number(r.unit_price),
      quantity: r.quantity === null ? null : Number(r.quantity),
      date: new Date(r.observed_on as string),
      region: (r.region as string) ?? null,
      segment: (r.segment as string) ?? null,
      dealId: r.contract_id as string,
      bidders: r.bidders === null ? null : Number(r.bidders),
      screened: this.integrity.get(r.contract_id as string)?.suspicious ?? false,
      sourceId: r.source_id as string,
      unit: (r.unit as string) ?? null,
    }));
    this.model = fitMarketModel(this.points);
    this.bidCache = new Map();
    this.products = (await this.db.query('SELECT id, name, name_norm, unit, segment FROM products')).map(
      (r: Record<string, string | null>) => ({ id: r.id!, name: r.name!, nameNorm: r.name_norm!, unit: r.unit, segment: r.segment }));

    const series = await this.db.getRepository(IndexSeriesRow).find();
    const pts = await this.db.getRepository(IndexPointRow).find({ order: { period: 'ASC' } });
    this.series = series.map((s) => ({
      code: s.code,
      segments: s.segments,
      points: pts.filter((p) => p.seriesCode === s.code).map((p) => ({ period: new Date(p.period), value: p.value })),
    }));
    this.builtAt = Date.now();
    if (this.evaluatedVersion !== this.dataVersion) void this.evaluate();
  }

  /** Bid-rigging screens and the estimate-leak check, per deal, from each offer's total. */
  private async screenDeals(): Promise<Map<string, DealIntegrity>> {
    const offers: Array<{ contract_id: string; offer: string; total: string }> = await this.db.query(`
      SELECT contract_id, coalesce(offer_external_id, party_name, id::text) AS offer, sum(unit_price * coalesce(quantity, 1)) AS total
        FROM observations WHERE kind = 'offer' AND unit_price > 0 AND excluded = false
       GROUP BY contract_id, 2`);
    const byDeal = new Map<string, number[]>();
    for (const o of offers) (byDeal.get(o.contract_id) ?? byDeal.set(o.contract_id, []).get(o.contract_id)!).push(Number(o.total));
    const screened = [...byDeal].map(([dealId, totals]) => ({ dealId, screens: bidScreens(totals) }));
    const suspicious = flagSuspiciousDeals(screened);
    const vals: Array<{ id: string; value: string | null; estimate_value: string | null }> = await this.db.query(
      'SELECT id, value, estimate_value FROM contracts WHERE value > 0 AND estimate_value > 0');
    const leaks = leakFlags(vals.map((v) => ({ dealId: v.id, award: Number(v.value), estimate: Number(v.estimate_value) })));
    const out = new Map<string, DealIntegrity>();
    for (const s of screened) out.set(s.dealId, { screens: s.screens, suspicious: suspicious.has(s.dealId), leak: leaks.has(s.dealId) });
    for (const id of leaks) if (!out.has(id)) out.set(id, { screens: bidScreens([]), suspicious: false, leak: true });
    return out;
  }

  /** Rolling-origin backtest + conformal calibration, off the request path. */
  private evaluate(): Promise<void> {
    if (this.evaluating) return this.evaluating;
    const version = this.dataVersion;
    const points = this.points;
    const series = this.series;
    this.evaluating = (async () => {
      await new Promise((r) => setImmediate(r));
      const t0 = Date.now();
      try {
        // Two runs: standard time adjustment, and the bid index first. Each sector keeps the winner.
        const run = (useBidIndex: boolean) => {
          const caches = new WeakMap<MarketModel, Map<string, ReturnType<typeof bidIndexSeries>>>();
          return runBacktest(points, {
            fit: (train) => fitMarketModel(train),
            time: (model, train, segment) => {
              const before = new Date(Math.max(...train.map((p) => p.date.getTime())) + 1);
              const bidCache = caches.get(model) ?? caches.set(model, new Map()).get(model)!;
              return chooseTimeAdjuster(model, train, series, segment, { before, useBidIndex, bidCache }).adjuster;
            },
          });
        };
        const standard = run(false);
        const withBid = run(true);
        const err = (cs: BacktestCase[]) => median(cs.filter((c) => c.p50).map((c) => Math.abs(Math.log(c.p50! / c.actual))));
        const segs = new Set(standard.map((c) => c.segment ?? ''));
        const winners = new Set<string>();
        const choice: MarketCache['timeChoice'] = [];
        for (const seg of segs) {
          const a = standard.filter((c) => (c.segment ?? '') === seg);
          const b = withBid.filter((c) => (c.segment ?? '') === seg);
          const ea = err(a);
          const eb = err(b);
          // needs enough cases and a real margin (≥ 5% lower median error) to switch
          const win = !!seg && a.filter((c) => c.p50).length >= 30 && ea !== null && eb !== null && eb < ea * 0.95;
          if (win) winners.add(seg);
          if (seg) choice.push({ segment: seg, n: a.filter((c) => c.p50).length, standard: ea, bidIndex: eb, chosen: win ? 'bid_index' : 'standard' });
        }
        const byId = new Map(withBid.map((c) => [c.id, c]));
        const cases = standard.map((c) => (winners.has(c.segment ?? '') ? byId.get(c.id) ?? c : c));
        const report = scoreBacktest(cases);
        this.bidIndexWinners = winners;
        this.timeChoice = choice.sort((x, y) => y.n - x.n);
        this.calibration = conformalCalibration(cases);
        this.backtest = { report, cases, at: new Date(), ms: Date.now() - t0 };
        this.evaluatedVersion = version;
        this.log.log(`backtest: ${report.forecasted}/${report.cases} lines in ${Date.now() - t0} ms; bid index won in ${winners.size} sectors`);
      } catch (e) {
        this.log.error(`backtest failed: ${(e as Error).message}`);
      } finally {
        this.evaluating = null;
      }
    })();
    return this.evaluating;
  }

  /** The latest backtest; waits for one if none has run yet. */
  async accuracy() {
    await this.get();
    if (!this.backtest) await this.evaluate();
    return this.backtest;
  }

  calibrationFor(segment: string | null): Calibration | null {
    if (!this.calibration) return null;
    return (segment && this.calibration.bySegment[segment]) || this.calibration.global;
  }

  timeAdjuster(segment: string | null): { adjuster: TimeAdjuster; series: string | null } {
    return chooseTimeAdjuster(this.model!, this.points, this.series, segment, {
      useBidIndex: !!segment && this.bidIndexWinners.has(segment), bidCache: this.bidCache,
    });
  }

  timeChoices() {
    return this.timeChoice;
  }
}
