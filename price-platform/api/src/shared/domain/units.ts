import { normalizeArabic } from './arabic';

/**
 * Canonical units. A price per م² and a price per م³ are never compared, so the
 * unit is part of a product's identity. Unknown spellings stay `null` and the
 * line is flagged for review instead of being guessed.
 */
export type CanonicalUnit =
  | 'm' | 'm2' | 'm3' | 'km' | 'kg' | 'ton' | 'l'
  | 'each' | 'set' | 'lump' | 'hour' | 'day' | 'month' | 'year'
  | 'trip' | 'person' | 'visit';

const TABLE: Array<[CanonicalUnit, string[]]> = [
  ['m2', ['م2', 'م 2', 'متر مربع', 'مترمربع', 'م مربع', 'm2', 'sqm', 'sq m', 'square meter', 'م²']],
  ['m3', ['م3', 'م 3', 'متر مكعب', 'مترمكعب', 'م مكعب', 'm3', 'cum', 'cu m', 'cubic meter', 'م³']],
  ['m', ['م', 'متر', 'متر طولي', 'م ط', 'م.ط', 'مط', 'م طولي', 'm', 'lm', 'meter', 'metre', 'linear meter']],
  ['km', ['كم', 'كيلو متر', 'كيلومتر', 'km']],
  ['kg', ['كجم', 'كغ', 'كيلو', 'كيلوجرام', 'كيلو جرام', 'kg']],
  ['ton', ['طن', 'ton', 'tons', 't']],
  ['l', ['لتر', 'ل', 'litre', 'liter', 'l']],
  ['each', ['عدد', 'حبه', 'حبة', 'قطعه', 'قطعة', 'وحده', 'وحدة', 'نقطه', 'نقطة', 'رقم', 'each', 'no', 'nos', 'pcs', 'pc', 'unit', 'ea', 'item']],
  ['set', ['طقم', 'مجموعه', 'مجموعة', 'set', 'kit']],
  ['lump', ['مقطوعيه', 'مقطوعية', 'مقطوع', 'اجمالي', 'إجمالي', 'ls', 'lump sum', 'lumpsum', 'lot', 'job']],
  ['hour', ['ساعه', 'ساعة', 'hour', 'hr', 'hrs']],
  ['day', ['يوم', 'day', 'days']],
  ['month', ['شهر', 'شهري', 'month', 'monthly', 'mo']],
  ['year', ['سنه', 'سنة', 'سنوي', 'year', 'yr', 'annual']],
  ['trip', ['رحله', 'رحلة', 'نقله', 'نقلة', 'trip', 'load']],
  ['person', ['فرد', 'شخص', 'عامل', 'person', 'man', 'worker', 'head']],
  ['visit', ['زياره', 'زيارة', 'visit']],
];

const LOOKUP = new Map<string, CanonicalUnit>();
for (const [unit, spellings] of TABLE)
  for (const s of spellings) LOOKUP.set(normalizeArabic(s), unit);

/**
 * Time words inside a longer unit («يوم عمل», «شهر تشغيل») are the time unit.
 * A short word that is not a measure («جهاز», «مقعد», «وجبة», «ترخيص») is a
 * counting noun: the price is per piece, so it reads as `each`. Anything with
 * digits or longer than three words stays unknown and is flagged.
 */
const TIME_WORDS: Array<[RegExp, CanonicalUnit]> = [
  [/(^| )(ساعه|ساعات)( |$)/, 'hour'], [/(^| )(يوم|ايام)( |$)/, 'day'],
  [/(^| )(شهر|اشهر|شهري)( |$)/, 'month'], [/(^| )(سنه|سنوات|سنوي)( |$)/, 'year'],
];

export function canonicalUnit(raw: string | null | undefined): CanonicalUnit | null {
  const n = normalizeArabic(raw ?? '').replace(/\.$/, '');
  if (!n) return null;
  const direct = LOOKUP.get(n) ?? LOOKUP.get(n.replace(/\s+/g, ''));
  if (direct) return direct;
  for (const [re, unit] of TIME_WORDS) if (re.test(n)) return unit;
  if (!/\d/.test(n) && /^\p{Script=Arabic}/u.test(n) && n.split(' ').length <= 3) return 'each';
  return null;
}

export const UNIT_LABELS: Record<CanonicalUnit, string> = {
  m: 'م.ط', m2: 'م²', m3: 'م³', km: 'كم', kg: 'كجم', ton: 'طن', l: 'لتر',
  each: 'عدد', set: 'طقم', lump: 'مقطوعية', hour: 'ساعة', day: 'يوم',
  month: 'شهر', year: 'سنة', trip: 'رحلة', person: 'فرد', visit: 'زيارة',
};
