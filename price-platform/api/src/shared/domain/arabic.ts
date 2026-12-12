/**
 * Arabic text normalisation for matching item descriptions.
 *
 * Two lines from two contracts describe the same thing in different spellings
 * (أسفلت / اسفلت, الخرسانة / خرسانه, ٢٠ / 20). Matching compares the normalised
 * form; the original text is always kept for display.
 *
 * Scope words (توريد, تركيب, صيانة) are NOT stripped: "supply only" and
 * "supply and install" are different prices.
 */

import { PHRASES, WORDS } from './concepts';

const DIACRITICS = /[ً-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;
const ARABIC_INDIC = /[٠-٩]/g;
const PERSIAN_INDIC = /[۰-۹]/g;

const STOPWORDS = new Set([
  'و', 'من', 'في', 'على', 'علي', 'الى', 'الي', 'مع', 'حسب', 'او', 'ذلك', 'كل', 'به', 'بها',
  'the', 'of', 'and', 'for', 'with', 'to', 'a', 'an', 'in',
]);

export function normalizeArabic(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(DIACRITICS, '')
    .replace(TATWEEL, '')
    .replace(ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(PERSIAN_INDIC, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٫]/g, '.')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Light stem: drop the definite article and common attached prefixes. */
function stem(token: string): string {
  let t = token;
  // attached conjunction: وتركيب → تركيب (only on longer words: وزن stays)
  if (t.length >= 5 && t.startsWith('و') && !t.startsWith('وال')) t = t.slice(1);
  if (t.length > 4 && (t.startsWith('وال') || t.startsWith('بال') || t.startsWith('كال') || t.startsWith('فال')))
    t = t.slice(3);
  else if (t.length > 3 && t.startsWith('ال')) t = t.slice(2);
  else if (t.length > 3 && t.startsWith('لل')) t = t.slice(2);
  if (t.length > 4 && (t.endsWith('ات') || t.endsWith('ين') || t.endsWith('ون'))) t = t.slice(0, -2);
  return t;
}

/** Stemmed tokens with synonyms folded into one concept («لابتوب», «حاسب محمول» → laptop). */
export function tokens(input: string): string[] {
  const raw = normalizeArabic(input)
    .split(' ')
    .filter((t) => t && !STOPWORDS.has(t))
    .map(stem)
    .filter((t) => t.length > 1 || /\d/.test(t));
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const phrase = PHRASES.find(([words]) => words.every((w, k) => raw[i + k] === w));
    if (phrase) { out.push(phrase[1]); i += phrase[0].length - 1; continue; }
    out.push(WORDS[raw[i]] ?? raw[i]);
  }
  // Generic heads («جهاز», «اعمال», «خدمات») say nothing about which item it is — unless they are all there is.
  const specific = out.filter((t) => !GENERIC.has(t));
  return specific.length ? specific : out;
}

const GENERIC = new Set(['جهاز', 'اجهزه', 'جهزه', 'اعمال', 'عمال', 'خدمات', 'خدمه', 'مواد', 'نوع', 'بند', 'لزوم', 'مستلزمات', 'كامل', 'كامله', 'جديد', 'جديده']);

const SPEC = /^(\d[\d.x×]*|مم|سم|م|قطر|سماكه|طول|عرض|مقاس|حجم|نوع|موديل|model|mm|cm)$/;
const sameToken = (x: string, t: string) => x === t || (x.length > 3 && t.length > 3 && jaccard(trigrams(x), trigrams(t)) >= 0.5);

/**
 * Weighted share of the item's tokens found in the text. The first token is the
 * head noun («حقيبة» in «حقيبة حاسب محمول») and weighs double; sizes and spec
 * words weigh half — a question rarely repeats «قطر 16 مم».
 */
export function coverage(text: string, item: string): number {
  const tt = tokens(text);
  const it = tokens(item).filter((t) => !['supply', 'install'].includes(t));
  if (!it.length || !tt.length) return 0;
  let hit = 0;
  let total = 0;
  it.forEach((t, i) => {
    const w = i === 0 ? 2 : SPEC.test(t) ? 0.5 : 1;
    total += w;
    if (tt.some((x) => sameToken(x, t))) hit += w;
  });
  return hit / total;
}

/** Does the text mention the item's head noun? A bag for a laptop is not a laptop. */
export function headIn(text: string, item: string): boolean {
  const head = tokens(item).filter((t) => !['supply', 'install'].includes(t))[0];
  return !!head && tokens(text).some((x) => sameToken(x, head));
}

function trigrams(s: string): Set<string> {
  const padded = `  ${s} `;
  const out = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) out.add(padded.slice(i, i + 3));
  return out;
}

function jaccard<T>(a: Set<T>, b: Set<T>): number {
  if (!a.size && !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/**
 * 0..1 similarity of two descriptions: trigram overlap of the stemmed text
 * blended with whole-token overlap. Numbers must agree (20 مم ≠ 25 مم), so a
 * number present in one and different in the other costs a lot.
 */
export function similarity(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length) return 0;
  const tri = jaccard(trigrams(ta.join(' ')), trigrams(tb.join(' ')));
  const tok = jaccard(new Set(ta), new Set(tb));
  let score = 0.55 * tri + 0.45 * tok;
  const na = new Set(ta.filter((t) => /\d/.test(t)));
  const nb = new Set(tb.filter((t) => /\d/.test(t)));
  if (na.size && nb.size && jaccard(na, nb) === 0) score *= 0.6;
  return Math.max(0, Math.min(1, score));
}
