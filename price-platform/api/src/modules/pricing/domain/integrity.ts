import { mean, quantile, variance } from '../../../shared/domain/stats';

/**
 * Integrity screens on one tender's offers. Informational only: a flag never
 * changes a price, it lowers how much that deal counts as "competitive"
 * evidence and is shown to the reviewer.
 *
 * Bid-rigging screens (Huber & Imhof 2019; Wallimann, Imhof & Huber 2023,
 * 77–86% correct classification with ML on Swiss data): rigged tenders show a
 * low coefficient of variation, a wide gap between the two lowest bids
 * relative to the spread of the losers, negative skew and high kurtosis.
 */
export interface Screens {
  bids: number;
  cv: number | null;
  /** (b2 − b1) / b1 */
  diffp: number | null;
  /** (b2 − b1) / sd(losing bids) */
  rd: number | null;
  skew: number | null;
  kurt: number | null;
}

export function bidScreens(totals: number[]): Screens {
  const b = totals.filter((x) => x > 0).sort((x, y) => x - y);
  const n = b.length;
  const out: Screens = { bids: n, cv: null, diffp: null, rd: null, skew: null, kurt: null };
  if (n < 3) return out;
  const m = mean(b)!;
  const v = variance(b)!;
  const s = Math.sqrt(v);
  out.cv = s / m;
  out.diffp = (b[1] - b[0]) / b[0];
  const losing = b.slice(1);
  const sl = losing.length >= 2 ? Math.sqrt(variance(losing)!) : 0;
  out.rd = sl > 0 ? (b[1] - b[0]) / sl : null;
  if (s > 0) {
    const m3 = b.reduce((a, x) => a + ((x - m) / s) ** 3, 0);
    out.skew = (n / ((n - 1) * (n - 2))) * m3;
    if (n >= 4) {
      const m4 = b.reduce((a, x) => a + ((x - m) / s) ** 4, 0);
      out.kurt = ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * m4 - (3 * (n - 1) ** 2) / ((n - 2) * (n - 3));
    }
  }
  return out;
}

/**
 * Flag deals in the extreme tail of the market's own distribution: the
 * relative distance in the top 5% (a "winner" set far apart from bunched cover
 * bids) or the coefficient of variation in the bottom 5% (all bids suspiciously
 * close). Relative, not absolute, thresholds: no fixed cut-off is published for
 * Saudi data. Needs at least 20 screenable tenders, otherwise nothing is flagged.
 */
export function flagSuspiciousDeals(deals: Array<{ dealId: string; screens: Screens }>): Set<string> {
  const ok = deals.filter((d) => d.screens.cv !== null && d.screens.rd !== null);
  if (ok.length < 20) return new Set();
  const cvLo = quantile(ok.map((d) => d.screens.cv!), 0.05)!;
  const rdHi = quantile(ok.map((d) => d.screens.rd!), 0.95)!;
  return new Set(ok.filter((d) => d.screens.cv! <= cvLo || d.screens.rd! >= rdHi).map((d) => d.dealId));
}

/**
 * Unbalanced items (FHWA / Wisconsin test): a line is significant when its
 * money difference exceeds 0.5% of the contract estimate, and unbalanced when
 * its unit price is more than 50% above or 75% below the estimate's unit
 * price. Supports IR Art 82(2) re-pricing of disproportionate items.
 */
export function unbalancedLines(
  lines: Array<{ id: string; quantity: number; bidUnit: number; estimateUnit: number }>,
  estimateTotal: number,
  significantShare = 0.005,
) {
  return lines
    .filter((l) => l.estimateUnit > 0 && l.quantity > 0)
    .map((l) => {
      const diff = (l.bidUnit - l.estimateUnit) * l.quantity;
      const ratio = l.bidUnit / l.estimateUnit;
      const significant = Math.abs(diff) > significantShare * estimateTotal;
      const kind = ratio > 1.5 ? 'high' as const : ratio < 0.25 ? 'low' as const : null;
      return { id: l.id, ratio, diff, significant, unbalanced: significant && kind !== null, kind };
    });
}

/**
 * Estimate-leak check (OCP red flag R031): winning bid ÷ estimate above
 * Q3 + 1.5·IQR of that ratio across deals — the estimate is sealed, so a
 * winner that lands unusually high against it is worth a look.
 */
export function leakFlags(deals: Array<{ dealId: string; award: number; estimate: number }>): Set<string> {
  const r = deals.filter((d) => d.award > 0 && d.estimate > 0).map((d) => ({ id: d.dealId, x: d.award / d.estimate }));
  if (r.length < 12) return new Set();
  const q1 = quantile(r.map((d) => d.x), 0.25)!;
  const q3 = quantile(r.map((d) => d.x), 0.75)!;
  const hi = q3 + 1.5 * (q3 - q1);
  return new Set(r.filter((d) => d.x >= hi).map((d) => d.id));
}
