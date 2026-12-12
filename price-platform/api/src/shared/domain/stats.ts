/** Small robust-statistics toolkit. Everything returns `null` on empty input. */

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Weighted quantile (q in 0..1), linear between cumulative-weight midpoints. */
export function weightedQuantile(values: number[], weights: number[], q: number): number | null {
  const pairs = values
    .map((v, i) => [v, Math.max(0, weights[i] ?? 0)] as const)
    .filter(([, w]) => w > 0)
    .sort((a, b) => a[0] - b[0]);
  if (!pairs.length) return null;
  if (pairs.length === 1) return pairs[0][0];
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let cum = 0;
  const pos = pairs.map(([v, w]) => {
    const mid = (cum + w / 2) / total;
    cum += w;
    return [mid, v] as const;
  });
  if (q <= pos[0][0]) return pos[0][1];
  if (q >= pos[pos.length - 1][0]) return pos[pos.length - 1][1];
  for (let i = 1; i < pos.length; i++) {
    const [p1, v1] = pos[i];
    const [p0, v0] = pos[i - 1];
    if (q <= p1) return v0 + ((q - p0) / (p1 - p0)) * (v1 - v0);
  }
  return pos[pos.length - 1][1];
}

/** Median absolute deviation, scaled to be comparable with a standard deviation. */
export function mad(xs: number[]): number | null {
  const m = median(xs);
  if (m === null) return null;
  return 1.4826 * (median(xs.map((x) => Math.abs(x - m))) ?? 0);
}

/** Theil–Sen slope: median of pairwise slopes. Robust to a few wild points. */
export function theilSen(points: Array<[number, number]>, maxPoints = 900): number | null {
  // O(n²) pairs: above `maxPoints` take an even, deterministic sample (the slope is a median — it barely moves).
  if (points.length > maxPoints) {
    const step = points.length / maxPoints;
    points = Array.from({ length: maxPoints }, (_, i) => points[Math.floor(i * step)]);
  }
  const slopes: number[] = [];
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) {
      const dx = points[j][0] - points[i][0];
      if (Math.abs(dx) > 1e-9) slopes.push((points[j][1] - points[i][1]) / dx);
    }
  return median(slopes);
}

export const mean = (xs: number[]): number | null =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Shrink an estimate from `n` observations toward a prior worth `k` observations. */
export const shrink = (estimate: number, n: number, prior: number, k: number): number =>
  (estimate * n + prior * k) / (n + k);

export const YEAR_MS = 365.25 * 24 * 3600 * 1000;
export const yearsBetween = (a: Date, b: Date): number => (b.getTime() - a.getTime()) / YEAR_MS;

/** Plain (unweighted) quantile, linear interpolation. */
export function quantile(xs: number[], q: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const pos = clamp(q, 0, 1) * (s.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (pos - lo) * (s[hi] - s[lo]);
}

export function variance(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = mean(xs)!;
  return xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1);
}

/** Coefficient of variation s / x̄ (null below two values or a zero mean). */
export function cv(xs: number[]): number | null {
  const v = variance(xs);
  const m = mean(xs);
  return v === null || !m ? null : Math.sqrt(v) / Math.abs(m);
}

/** Standard normal CDF (Abramowitz–Stegun 7.1.26, |error| < 1.5e-7). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/**
 * Empirical-Bayes partial pooling (heteroscedastic, method of moments).
 *
 * Each group has a raw estimate and its sampling variance; the spread *between*
 * groups that is not explained by sampling noise is τ². A group is then pulled
 * toward its parent by w = τ² / (τ² + se²): a noisy, small group moves a lot, a
 * well-measured one keeps its own value. Replaces a hand-picked "worth k
 * observations" prior: here the data decide how much sectors really differ.
 * Returns null with fewer than three groups — then the caller keeps its prior k.
 */
export function ebTau2(groups: Array<{ est: number; se2: number; parent: number }>, floor = 1e-6): number | null {
  const g = groups.filter((x) => Number.isFinite(x.est) && Number.isFinite(x.se2) && x.se2 > 0);
  if (g.length < 3) return null;
  const devs = g.map((x) => x.est - x.parent);
  const between = devs.reduce((s, d) => s + d * d, 0) / g.length;
  const noise = mean(g.map((x) => x.se2))!;
  return Math.max(floor, between - noise);
}

export const ebShrink = (est: number, se2: number, parent: number, tau2: number): number => {
  const w = tau2 / (tau2 + Math.max(se2, 1e-12));
  return w * est + (1 - w) * parent;
};

/**
 * Wilcoxon signed-rank test on paired differences (normal approximation with
 * tie correction). Used to say whether the platform beats the entity's own
 * estimate on the same tenders, not just on average.
 */
export function wilcoxonSignedRank(diffs: number[]): { n: number; z: number; p: number } | null {
  const d = diffs.filter((x) => Number.isFinite(x) && x !== 0);
  const n = d.length;
  if (n < 6) return null;
  const order = d.map((x, i) => ({ a: Math.abs(x), s: Math.sign(x), i })).sort((x, y) => x.a - y.a);
  const ranks = new Array<number>(n);
  let tie = 0;
  for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < n && order[j + 1].a === order[i].a) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[k] = r;
    const t = j - i + 1;
    tie += t * t * t - t;
    i = j + 1;
  }
  const wPlus = order.reduce((s, o, k) => s + (o.s > 0 ? ranks[k] : 0), 0);
  const mu = (n * (n + 1)) / 4;
  const sd = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - tie / 48);
  const z = sd > 0 ? (wPlus - mu) / sd : 0;
  return { n, z, p: 2 * (1 - normalCdf(Math.abs(z))) };
}

export const Z90 = 1.2815515655446004;
