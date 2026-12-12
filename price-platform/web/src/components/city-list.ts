/**
 * Major cities as map landmarks (approximate WGS84 centres). `side` puts the label east (right)
 * or west (left) of the dot so neighbouring names don't collide.
 */
export const CITIES: Array<{ name: string; lon: number; lat: number; region: string; side: 'e' | 'w' }> = [
  { name: 'الرياض', lon: 46.72, lat: 24.69, region: 'riyadh', side: 'e' },
  { name: 'جدة', lon: 39.17, lat: 21.49, region: 'makkah', side: 'w' },
  { name: 'مكة المكرمة', lon: 39.83, lat: 21.42, region: 'makkah', side: 'e' },
  { name: 'المدينة المنورة', lon: 39.61, lat: 24.47, region: 'madinah', side: 'w' },
  { name: 'الدمام', lon: 50.1, lat: 26.43, region: 'eastern', side: 'w' },
  { name: 'الأحساء', lon: 49.59, lat: 25.38, region: 'eastern', side: 'w' },
  { name: 'حفر الباطن', lon: 45.97, lat: 28.43, region: 'eastern', side: 'e' },
  { name: 'تبوك', lon: 36.57, lat: 28.38, region: 'tabuk', side: 'e' },
  { name: 'بريدة', lon: 43.97, lat: 26.33, region: 'qassim', side: 'e' },
  { name: 'حائل', lon: 41.69, lat: 27.52, region: 'hail', side: 'e' },
  { name: 'أبها', lon: 42.5, lat: 18.22, region: 'asir', side: 'w' },
  { name: 'جازان', lon: 42.55, lat: 16.89, region: 'jazan', side: 'w' },
  { name: 'نجران', lon: 44.13, lat: 17.49, region: 'najran', side: 'w' },
  { name: 'عرعر', lon: 41.04, lat: 30.98, region: 'northern', side: 'e' },
  { name: 'سكاكا', lon: 40.21, lat: 29.97, region: 'jouf', side: 'w' },
  { name: 'الباحة', lon: 41.47, lat: 20.01, region: 'baha', side: 'e' },
];
