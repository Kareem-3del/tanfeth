/**
 * What Saudi procurement law says about the estimated value (القيمة التقديرية),
 * as rules the platform can compute. Sources are in
 * reports/Price platform estimation methods.md (Tier 0).
 *
 * - Law 1440 (M/128) Art 23 + IR Art 27: estimate per BoQ line from market
 *   prices, previous contracts, approved references, specialised bodies, EXPRO
 *   estimates and the actual value; sealed to the committee before announcement.
 *   There is NO reserve on the estimate in 1440 — any buffer is the entity's own
 *   policy and must be labelled so.
 * - Law 1448: the estimate is the sum of item prices including all taxes, and a
 *   reserve percentage (نسبة الاحتياط) whose value the new Implementing Regulation
 *   sets. Until that regulation is published the rate is "pending regulation".
 * - EXPRO contingency (15–25% at Class 3) is a project-cost buffer, never the
 *   statutory reserve and never folded into item prices.
 */

export type LegalRegime = '1440' | '1448';

export interface LegalConfig {
  /** First day Law 1448 governs a tender (publication + 120 days). Null = not yet configured → 1440. */
  law1448EffectiveFrom: Date | null;
  /** The reserve rate once the 1448 Implementing Regulation is published. Null = pending. */
  law1448ReserveRate: number | null;
  /** The entity's internal buffer while no statutory rate applies (Tanfeeth's estimate file uses 10%). */
  policyReserveRate: number;
}

export function regimeOn(date: Date, cfg: Pick<LegalConfig, 'law1448EffectiveFrom'>): LegalRegime {
  return cfg.law1448EffectiveFrom && date >= cfg.law1448EffectiveFrom ? '1448' : '1440';
}

export interface ReservePolicy {
  regime: LegalRegime;
  rate: number;
  /** statutory: set by the 1448 regulation · policy: the entity's own buffer (1440 has none in law) · pending_regulation: 1448 applies but its rate is not yet published. */
  kind: 'statutory' | 'policy' | 'pending_regulation';
  /** Where the number comes from, for the price-study report. */
  basis: string;
}

export function reservePolicy(date: Date, cfg: LegalConfig, requested?: number | null): ReservePolicy {
  const regime = regimeOn(date, cfg);
  const pick = (x: number | null | undefined) => Math.min(0.5, Math.max(0, x ?? cfg.policyReserveRate));
  if (regime === '1448' && cfg.law1448ReserveRate !== null)
    return { regime, rate: cfg.law1448ReserveRate, kind: 'statutory', basis: 'نظام 1448 ولائحته التنفيذية — نسبة الاحتياط' };
  if (regime === '1448')
    return { regime, rate: pick(requested), kind: 'pending_regulation', basis: 'نظام 1448: نسبة الاحتياط تحددها اللائحة (لم تصدر بعد) — النسبة المستخدمة سياسة الجهة مؤقتًا' };
  return { regime, rate: pick(requested), kind: 'policy', basis: 'نظام 1440 لا ينص على احتياطي للقيمة التقديرية — هذه نسبة احتياطي داخلية تحددها الجهة' };
}

/**
 * EXPRO / AACE estimate classes: maturity of the scope → expected accuracy and
 * the typical project contingency. Shown beside the data's own P10–P90 so the
 * user sees whether the spread is consistent with how defined the scope is.
 */
export type EstimateClass = 1 | 2 | 3 | 4 | 5;
export const ESTIMATE_CLASSES: Record<EstimateClass, {
  label: string; accuracy: { low: [number, number]; high: [number, number] }; contingency: [number, number | null];
}> = {
  5: { label: 'تقدير مبدئي (مفاهيمي)', accuracy: { low: [-0.5, -0.2], high: [0.3, 1.0] }, contingency: [0.3, null] },
  4: { label: 'دراسة جدوى / قيمة تقديرية أولية', accuracy: { low: [-0.3, -0.15], high: [0.2, 0.5] }, contingency: [0.25, null] },
  3: { label: 'تقدير الميزانية (تصميم أولي)', accuracy: { low: [-0.2, -0.1], high: [0.1, 0.3] }, contingency: [0.15, 0.25] },
  2: { label: 'تقدير هندسي (جدول كميات مكتمل)', accuracy: { low: [-0.15, -0.05], high: [0.05, 0.2] }, contingency: [0.05, 0.15] },
  1: { label: 'تقدير نهائي / تدقيقي', accuracy: { low: [-0.1, -0.03], high: [0.03, 0.15] }, contingency: [0.05, 0.1] },
};

/**
 * A default class from how complete the BoQ is: every line priced from the
 * product itself with quantities → Class 2; most → 3; otherwise 4.
 * The estimator can always override it.
 */
export function inferEstimateClass(lines: Array<{ hasQuantity: boolean; basis: 'product' | 'similar' | 'none' }>): EstimateClass {
  if (!lines.length) return 4;
  const own = lines.filter((l) => l.basis === 'product').length / lines.length;
  const qty = lines.filter((l) => l.hasQuantity).length / lines.length;
  if (own >= 0.95 && qty === 1) return 2;
  if (own >= 0.7 && qty >= 0.9) return 3;
  return 4;
}

/**
 * Checks at financial opening (فتح العروض المالية). Hints for the committee —
 * never an automatic exclusion: the law requires a written explanation first.
 *
 * - Abnormally low: ≥ 25% below the estimate (1440 Art 48 / 1448 Art 46;
 *   1440 also against market prices → the platform P50).
 * - Negotiation trigger: 1448 Art 45 — best price above estimate + reserve.
 *   1440: above the approved allocation, or "manifestly" above market (no %
 *   in law; the platform shows best vs P90 as a hint).
 * - Arithmetic: corrected total differs from the stated one by more than 10%
 *   (IR Art 81(4)).
 */
export interface OfferInput { id: string; total: number; statedTotal?: number | null }
export interface OfferCheck {
  id: string;
  total: number;
  ratioToEstimate: number | null;
  flags: Array<'abnormally_low' | 'below_market' | 'above_ceiling' | 'above_market' | 'above_allocation' | 'arithmetic_gap'>;
}

export function checkOffers(input: {
  regime: LegalRegime;
  estimateTotal: number | null;
  reserveRate: number;
  allocation?: number | null;
  market?: { p50: number; p90: number } | null;
  offers: OfferInput[];
}): { offers: OfferCheck[]; best: string | null; negotiate: boolean; ceiling: number | null } {
  const E = input.estimateTotal && input.estimateTotal > 0 ? input.estimateTotal : null;
  const ceiling = E && input.regime === '1448' ? E * (1 + input.reserveRate) : null;
  const offers = input.offers.filter((o) => o.total > 0).map((o): OfferCheck => {
    const flags: OfferCheck['flags'] = [];
    if (E && o.total <= 0.75 * E) flags.push('abnormally_low');
    if (input.regime === '1440' && input.market && o.total <= 0.75 * input.market.p50) flags.push('below_market');
    if (ceiling && o.total > ceiling) flags.push('above_ceiling');
    if (input.market && o.total > input.market.p90) flags.push('above_market');
    if (input.allocation && o.total > input.allocation) flags.push('above_allocation');
    if (o.statedTotal && o.statedTotal > 0 && Math.abs(o.total - o.statedTotal) / o.statedTotal > 0.1) flags.push('arithmetic_gap');
    return { id: o.id, total: o.total, ratioToEstimate: E ? o.total / E : null, flags };
  });
  const best = offers.length ? offers.reduce((a, b) => (b.total < a.total ? b : a)) : null;
  const negotiate = !!best && (
    (ceiling !== null && best.total > ceiling)
    || (input.regime === '1440' && (best.flags.includes('above_allocation') || best.flags.includes('above_market')))
  );
  return { offers, best: best?.id ?? null, negotiate, ceiling };
}
