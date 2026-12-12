import { normalizeArabic } from './arabic';

/**
 * The 13 administrative regions of the Kingdom. Location moves price (transport,
 * labour availability), so every observation carries a region; a city that is
 * not in this table leaves the region unknown rather than guessed.
 */
export const REGIONS = [
  { code: 'riyadh', name: 'الرياض', cities: ['الرياض', 'الخرج', 'الدوادمي', 'المجمعة', 'الزلفي', 'وادي الدواسر', 'الافلاج', 'شقراء', 'عفيف', 'القويعية', 'الدرعية', 'حوطة بني تميم', 'السليل', 'riyadh'] },
  { code: 'makkah', name: 'مكة المكرمة', cities: ['مكة', 'مكة المكرمة', 'جدة', 'الطائف', 'رابغ', 'القنفذة', 'الليث', 'الجموم', 'خليص', 'رنية', 'تربة', 'الخرمة', 'jeddah', 'makkah', 'mecca', 'taif'] },
  { code: 'madinah', name: 'المدينة المنورة', cities: ['المدينة', 'المدينة المنورة', 'ينبع', 'العلا', 'بدر', 'خيبر', 'المهد', 'الحناكية', 'madinah', 'medina', 'yanbu'] },
  { code: 'eastern', name: 'الشرقية', cities: ['الدمام', 'الخبر', 'الظهران', 'الاحساء', 'الهفوف', 'المبرز', 'الجبيل', 'القطيف', 'حفر الباطن', 'الخفجي', 'راس تنورة', 'بقيق', 'النعيرية', 'dammam', 'khobar', 'dhahran', 'jubail', 'alahsa', 'hofuf'] },
  { code: 'qassim', name: 'القصيم', cities: ['بريدة', 'عنيزة', 'الرس', 'المذنب', 'البكيرية', 'البدائع', 'القصيم', 'buraydah', 'unaizah'] },
  { code: 'asir', name: 'عسير', cities: ['ابها', 'خميس مشيط', 'بيشة', 'النماص', 'محايل عسير', 'محايل', 'سراة عبيدة', 'احد رفيدة', 'عسير', 'abha', 'khamis mushait'] },
  { code: 'tabuk', name: 'تبوك', cities: ['تبوك', 'الوجه', 'ضباء', 'تيماء', 'املج', 'حقل', 'نيوم', 'tabuk', 'neom'] },
  { code: 'hail', name: 'حائل', cities: ['حائل', 'بقعاء', 'الغزالة', 'الشنان', 'hail'] },
  { code: 'northern', name: 'الحدود الشمالية', cities: ['عرعر', 'رفحاء', 'طريف', 'العويقيلة', 'الحدود الشمالية', 'arar'] },
  { code: 'jazan', name: 'جازان', cities: ['جازان', 'جيزان', 'صبيا', 'ابو عريش', 'صامطة', 'الدرب', 'فرسان', 'jazan', 'jizan'] },
  { code: 'najran', name: 'نجران', cities: ['نجران', 'شرورة', 'حبونا', 'najran'] },
  { code: 'baha', name: 'الباحة', cities: ['الباحة', 'بلجرشي', 'المندق', 'المخواة', 'baha'] },
  { code: 'jouf', name: 'الجوف', cities: ['سكاكا', 'الجوف', 'القريات', 'دومة الجندل', 'طبرجل', 'sakaka', 'jouf'] },
] as const;

export type RegionCode = (typeof REGIONS)[number]['code'];

const CITY_LOOKUP = new Map<string, RegionCode>();
for (const r of REGIONS) {
  CITY_LOOKUP.set(normalizeArabic(r.name), r.code);
  for (const c of r.cities) CITY_LOOKUP.set(normalizeArabic(c), r.code);
}

export function regionOf(city: string | null | undefined): RegionCode | null {
  const n = normalizeArabic(city ?? '').replace(/^منطقه /, '').replace(/^محافظه /, '');
  if (!n) return null;
  const direct = CITY_LOOKUP.get(n);
  if (direct) return direct;
  for (const [name, code] of CITY_LOOKUP) if (name.length > 3 && n.includes(name)) return code;
  return null;
}

export const regionName = (code: string | null): string | null =>
  REGIONS.find((r) => r.code === code)?.name ?? null;

/** VAT rate in force on a date: 5% from 2018-01-01, 15% from 2020-07-01. */
export function vatRateOn(date: Date): number {
  if (date >= new Date('2020-07-01')) return 0.15;
  if (date >= new Date('2018-01-01')) return 0.05;
  return 0;
}
