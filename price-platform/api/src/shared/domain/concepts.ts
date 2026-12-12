/**
 * Procurement synonyms: different words, same thing («لابتوب» = «حاسب محمول»,
 * «مكيف» = «تكييف»). Matching compares concepts, so a line written one way
 * finds prices recorded the other way. Keys are in normalised form (ة→ه, ى→ي, no ال).
 * Adapted from Tanfeeth's catalog synonyms, extended for works and services.
 */
export const PHRASES: ReadonlyArray<readonly [readonly string[], string]> = [
  [['لاب', 'توب'], 'laptop'], [['نوت', 'بوك'], 'laptop'], [['حاسب', 'محمول'], 'laptop'],
  [['حاسوب', 'محمول'], 'laptop'], [['كمبيوتر', 'محمول'], 'laptop'], [['جهاز', 'محمول'], 'laptop'],
  [['حاسب', 'مكتبي'], 'desktop'], [['كمبيوتر', 'مكتبي'], 'desktop'], [['حاسب', 'الي'], 'computer'],
  [['داتا', 'شو'], 'projector'], [['جهاز', 'عرض'], 'projector'], [['لوحه', 'مفاتيح'], 'keyboard'],
  [['حديد', 'تسليح'], 'rebar'], [['خرسانه', 'جاهزه'], 'readymix'], [['خرسانه', 'مسلحه'], 'rc_concrete'],
  [['مكيف', 'سبليت'], 'split_ac'], [['تكييف', 'سبليت'], 'split_ac'], [['split', 'ac'], 'split_ac'],
  [['حراسه', 'امنيه'], 'security_guard'], [['خدمات', 'امن'], 'security_guard'], [['حارس', 'امن'], 'security_guard'],
];

export const WORDS: Readonly<Record<string, string>> = {
  لابتوب: 'laptop', laptop: 'laptop', notebook: 'laptop',
  كمبيوتر: 'computer', كومبيوتر: 'computer', حاسب: 'computer', حاسوب: 'computer', computer: 'computer', pc: 'computer',
  طابعه: 'printer', طابعات: 'printer', printer: 'printer',
  شاشه: 'screen', شاشات: 'screen', monitor: 'screen', screen: 'screen',
  بروجكتر: 'projector', بروجيكتر: 'projector', projector: 'projector',
  سيرفر: 'server', خادم: 'server', خوادم: 'server', server: 'server',
  كاميرا: 'camera', كاميرات: 'camera', camera: 'camera',
  كرسي: 'chair', كراسي: 'chair', مقعد: 'chair', مقاعد: 'chair', chair: 'chair',
  طاوله: 'table', طاولات: 'table', table: 'table',
  خزانه: 'cabinet', دولاب: 'cabinet', دواليب: 'cabinet', cabinet: 'cabinet',
  مكيف: 'ac', مكيفات: 'ac', تكييف: 'ac', ac: 'ac',
  اسفلت: 'asphalt', اسفلتيه: 'asphalt', asphalt: 'asphalt',
  اسمنت: 'cement', اسمنتي: 'cement', cement: 'cement',
  سيراميك: 'ceramic', بورسلان: 'porcelain', بلاط: 'tile', tiles: 'tile',
  دهان: 'paint', دهانات: 'paint', بويه: 'paint', paint: 'paint',
  ماسوره: 'pipe', مواسير: 'pipe', انبوب: 'pipe', انابيب: 'pipe', pipe: 'pipe', pipes: 'pipe',
  كابل: 'cable', كابلات: 'cable', كيبل: 'cable', cable: 'cable',
  نظافه: 'cleaning', تنظيف: 'cleaning', cleaning: 'cleaning',
  حراسه: 'guarding', حارس: 'guarding', حراس: 'guarding',
  صيانه: 'maintenance', maintenance: 'maintenance',
  توريد: 'supply', supply: 'supply', تركيب: 'install', installation: 'install',
};

/** How a folded concept reads in the interface. */
export const CONCEPT_LABELS: Readonly<Record<string, string>> = {
  laptop: 'حاسب محمول', desktop: 'حاسب مكتبي', computer: 'حاسب', printer: 'طابعة', screen: 'شاشة', projector: 'جهاز عرض',
  keyboard: 'لوحة مفاتيح', server: 'خادم', camera: 'كاميرا', chair: 'كرسي', table: 'طاولة', cabinet: 'خزانة', ac: 'تكييف',
  split_ac: 'مكيف سبليت', asphalt: 'أسفلت', cement: 'إسمنت', ceramic: 'سيراميك', porcelain: 'بورسلان', tile: 'بلاط', paint: 'دهان',
  pipe: 'أنابيب', cable: 'كابل', cleaning: 'نظافة', guarding: 'حراسة', security_guard: 'حراسة أمنية', maintenance: 'صيانة',
  supply: 'توريد', install: 'تركيب', rebar: 'حديد تسليح', readymix: 'خرسانة جاهزة', rc_concrete: 'خرسانة مسلحة',
};
