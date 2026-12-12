import { normalizeArabic, similarity } from '../../../shared/domain/arabic';
import { canonicalUnit, type CanonicalUnit } from '../../../shared/domain/units';
import { mad, median } from '../../../shared/domain/stats';

/**
 * Cleaning rules that run on every incoming line before it can count.
 *
 * Nothing is deleted. A line is linked, or flagged, or proposed for review —
 * and a flagged line stays out of the averages until a person clears it.
 */

export type LineFlag =
  | 'no_price'        // zero / missing unit price
  | 'no_unit'         // unit text we could not read
  | 'lump_sum'        // priced as a lump sum: not comparable per unit
  | 'outlier'         // far from its product's other prices
  | 'unit_suspect'    // ~x1000 or ~x100 off: probably a unit or decimal slip
  | 'tender_outlier'  // far from the other bidders' prices for the same line in the same tender
  | 'unmatched';      // not linked to a product yet

/**
 * What the line buys: supply only, install only, supply + install, or
 * maintenance/operation. Two lines with different known scopes are never the
 * same product — a supply-only price is not comparable with a supplied-and-
 * installed one (the comparison key is classification + scope + attributes + unit).
 */
export type LineScope = 'supply_install' | 'maintenance' | 'install' | 'supply';
export function scopeOf(text: string): LineScope | null {
  const n = normalizeArabic(text);
  if (/توريد\s*(و|و\s+)\s*تركيب|supply\s*(and|&)\s*install/i.test(n)) return 'supply_install';
  if (/صيان|تشغيل|maintenance|o\s*&\s*m/i.test(n)) return 'maintenance';
  if (/تركيب|install/i.test(n)) return 'install';
  if (/توريد|supply/i.test(n)) return 'supply';
  return null;
}
const sameScope = (a: string, b: string) => {
  const x = scopeOf(a);
  const y = scopeOf(b);
  return !x || !y || x === y;
};

export interface CleanLine {
  descriptionNorm: string;
  unit: CanonicalUnit | null;
  flags: LineFlag[];
}

export function cleanLine(input: { description: string; unit: string | null; unitPrice: number | null }): CleanLine {
  const flags: LineFlag[] = [];
  const unit = canonicalUnit(input.unit);
  if (!input.unitPrice || !(input.unitPrice > 0)) flags.push('no_price');
  if (!unit) flags.push('no_unit');
  if (unit === 'lump') flags.push('lump_sum');
  return { descriptionNorm: normalizeArabic(input.description), unit, flags };
}

export interface ProductCandidate {
  id: string;
  name: string;
  unit: CanonicalUnit | null;
  classificationCode: string | null;
  tanfeethItemIds: string[];
  aliases?: string[];
}

export type MatchDecision =
  | { action: 'link'; productId: string; score: number; method: 'catalog' | 'memory' | 'exact' | 'fuzzy' }
  | { action: 'suggest'; productId: string; score: number }
  | { action: 'new' };

/** Above this a line links on its own; between the two a person confirms. */
export const AUTO_LINK = 0.86;
export const SUGGEST = 0.55;

/**
 * Pick the product a line belongs to. A Tanfeeth catalog id is the strongest
 * evidence (the entity already said what it is); then a text a reviewer
 * already confirmed; then exact normalised name; then fuzzy similarity —
 * always within the same unit and the same scope, never across.
 */
export function decideMatch(
  line: { descriptionNorm: string; unit: CanonicalUnit | null; tanfeethItemId: string | null },
  candidates: ProductCandidate[],
): MatchDecision {
  const sameUnit = candidates.filter((c) => !line.unit || !c.unit || c.unit === line.unit);
  if (line.tanfeethItemId) {
    const hit = sameUnit.find((c) => c.tanfeethItemIds.includes(line.tanfeethItemId!));
    if (hit) return { action: 'link', productId: hit.id, score: 1, method: 'catalog' };
  }
  const memory = sameUnit.find((c) => c.aliases?.includes(line.descriptionNorm));
  if (memory) return { action: 'link', productId: memory.id, score: 1, method: 'memory' };
  const comparable = sameUnit.filter((c) => sameScope(line.descriptionNorm, c.name));
  const exact = comparable.find((c) => normalizeArabic(c.name) === line.descriptionNorm);
  if (exact) return { action: 'link', productId: exact.id, score: 1, method: 'exact' };
  let best: { c: ProductCandidate; s: number } | null = null;
  for (const c of comparable) {
    if (line.unit && !c.unit) continue;
    const s = similarity(line.descriptionNorm, c.name);
    if (!best || s > best.s) best = { c, s };
  }
  if (best && best.s >= AUTO_LINK) return { action: 'link', productId: best.c.id, score: best.s, method: 'fuzzy' };
  if (best && best.s >= SUGGEST) return { action: 'suggest', productId: best.c.id, score: best.s };
  return { action: 'new' };
}

/**
 * Outliers within one product: robust z-score on log price. A point ~100x or
 * ~1000x from the median is a unit/decimal slip rather than a real price.
 */
export function outlierFlags(prices: Array<{ id: string; unitPrice: number }>, zLimit = 3.5): Map<string, LineFlag> {
  const out = new Map<string, LineFlag>();
  if (prices.length < 4) return out;
  const logs = prices.map((p) => Math.log(p.unitPrice));
  const m = median(logs)!;
  const s = Math.max(mad(logs) ?? 0, 0.08);
  prices.forEach((p, i) => {
    const d = logs[i] - m;
    const ratio = Math.exp(Math.abs(d));
    if (Math.abs(Math.abs(d) - Math.log(1000)) < 0.35 || Math.abs(Math.abs(d) - Math.log(100)) < 0.3)
      if (ratio > 50) { out.set(p.id, 'unit_suspect'); return; }
    if (Math.abs(d) / s > zLimit) out.set(p.id, 'outlier');
  });
  return out;
}

/** UNSPSC levels from an 8-digit commodity code. */
export function unspscLevels(code: string | null | undefined) {
  const c = (code ?? '').replace(/\D/g, '');
  if (c.length !== 8) return { segment: null, family: null, klass: null, commodity: null };
  return {
    segment: `${c.slice(0, 2)}000000`,
    family: `${c.slice(0, 4)}0000`,
    klass: `${c.slice(0, 6)}00`,
    commodity: c,
  };
}
