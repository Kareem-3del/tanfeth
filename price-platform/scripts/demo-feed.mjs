// Generates CLEARLY LABELLED demonstration feed payloads (feed v1) so the screens
// have enough history to show trends. Register the receiving source with demo=true;
// the platform shows a banner while any demo source is active. Never use for real estimates.
// usage: node demo-feed.mjs > demo.jsonl
let seed = 20261130;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const jitter = (s) => 1 + (rnd() - 0.5) * 2 * s;
const pick = (xs) => xs[Math.floor(rnd() * xs.length)];

// Yearly drift by sector (fractions), with a 2022 shock for steel/concrete.
const SECTORS = {
  build: (y) => (y === 2022 ? 0.14 : y === 2023 ? 0.07 : 0.04),
  it: () => -0.03,
  furniture: () => 0.02,
  services: () => 0.06,
  mep: () => 0.05,
};
const PRODUCTS = [
  { name: 'توريد وفرش طبقة أسفلت سماكة 5 سم', unit: 'م2', code: '30121601', level: 38, sector: 'build', qty: [2000, 30000] },
  { name: 'خرسانة جاهزة مقاومة 30 نيوتن', unit: 'م3', code: '30111505', level: 260, sector: 'build', qty: [100, 3000] },
  { name: 'حديد تسليح قطر 16 مم', unit: 'طن', code: '30102404', level: 2650, sector: 'build', qty: [20, 600] },
  { name: 'إسمنت بورتلاندي عادي', unit: 'طن', code: '30111601', level: 290, sector: 'build', qty: [50, 1500] },
  { name: 'توريد وتركيب بلاط سيراميك للأرضيات 60×60', unit: 'م2', code: '30131704', level: 85, sector: 'build', qty: [300, 8000] },
  { name: 'دهانات أكريليك للجدران الداخلية', unit: 'م2', code: '31211508', level: 24, sector: 'build', qty: [1000, 20000] },
  { name: 'أنابيب PVC قطر 110 مم', unit: 'م.ط', code: '40183002', level: 46, sector: 'mep', qty: [200, 5000] },
  { name: 'توريد وتركيب مكيف سبليت 24000 وحدة', unit: 'عدد', code: '40101701', level: 3900, sector: 'mep', qty: [5, 200] },
  { name: 'قاطع تيار 63 أمبير', unit: 'عدد', code: '39121601', level: 420, sector: 'mep', qty: [10, 400] },
  { name: 'كابل شبكات CAT6', unit: 'م.ط', code: '26121609', level: 4.5, sector: 'mep', qty: [1000, 40000] },
  { name: 'جهاز حاسب محمول للأعمال المكتبية', unit: 'عدد', code: '43211503', level: 4200, sector: 'it', qty: [10, 500] },
  { name: 'جهاز حاسب مكتبي', unit: 'عدد', code: '43211507', level: 3600, sector: 'it', qty: [10, 400] },
  { name: 'طابعة ليزر متعددة الوظائف A4', unit: 'عدد', code: '44101503', level: 2300, sector: 'it', qty: [5, 120] },
  { name: 'ورق طباعة A4 80 جرام', unit: 'كرتون', code: '14111507', level: 95, sector: 'it', qty: [50, 3000] },
  { name: 'طاولة اجتماعات لعشرة أشخاص', unit: 'عدد', code: '56101706', level: 5200, sector: 'furniture', qty: [2, 30] },
  { name: 'كرسي مكتب تنفيذي', unit: 'عدد', code: '56112104', level: 1250, sector: 'furniture', qty: [10, 300] },
  { name: 'خدمات تنظيف المباني', unit: 'شهر', code: '76111501', level: 48000, sector: 'services', qty: [12, 36] },
  { name: 'خدمات الحراسة الأمنية', unit: 'فرد', code: '92121504', level: 6200, sector: 'services', qty: [10, 120] },
  { name: 'صيانة وقائية للمباني والمرافق', unit: 'شهر', code: '72102900', level: 65000, sector: 'services', qty: [12, 36] },
];
const REGIONS = [
  { city: 'الرياض', f: 1.0 }, { city: 'جدة', f: 1.02 }, { city: 'الدمام', f: 1.04 }, { city: 'أبها', f: 1.08 },
  { city: 'تبوك', f: 1.12 }, { city: 'نجران', f: 1.14 }, { city: 'بريدة', f: 1.03 }, { city: 'عرعر', f: 1.16 },
];
const DEPTS = ['الإدارة العامة للمشاريع', 'إدارة المرافق', 'إدارة تقنية المعلومات', 'إدارة الخدمات المشتركة'];
const BIDDERS = 'أ ب ج د هـ و ز ح ط ي ك ل'.split(' ').map((l) => `مورد تجريبي (${l})`);

const level = (p, date) => {
  let v = p.level;
  for (let y = 2021; y < date.getUTCFullYear(); y++) v *= 1 + SECTORS[p.sector](y);
  return v * (1 + SECTORS[p.sector](date.getUTCFullYear()) * (date.getUTCMonth() / 12));
};

// Real feeds are messy: other spellings, other unit words, the odd decimal slip.
// The demo carries the same mess so the cleaning steps have something to do.
const VARIANTS = {
  'توريد وفرش طبقة أسفلت سماكة 5 سم': ['توريد و فرش طبقه اسفلت سماكه ٥ سم', 'فرش أسفلت 5سم'],
  'حديد تسليح قطر 16 مم': ['حديد التسليح ١٦ مم', 'توريد حديد تسليح مقاس 16مم'],
  'جهاز حاسب محمول للأعمال المكتبية': ['لابتوب للأعمال المكتبية', 'جهاز كمبيوتر محمول'],
  'خرسانة جاهزة مقاومة 30 نيوتن': ['خرسانه جاهزه 30 نيوتن'],
  'كرسي مكتب تنفيذي': ['كراسي مكتب تنفيذية'],
};
const UNIT_VARIANTS = { 'م2': ['متر مربع', 'م٢', 'm2'], 'م3': ['متر مكعب', 'م٣'], 'عدد': ['حبة', 'قطعة'], 'طن': ['Ton'] };
const messy = (name) => (VARIANTS[name] && rnd() < 0.25 ? pick(VARIANTS[name]) : name);
const messyUnit = (u) => (UNIT_VARIANTS[u] && rnd() < 0.3 ? pick(UNIT_VARIANTS[u]) : u);
const slip = (price) => (rnd() < 0.006 ? price * 1000 : rnd() < 0.006 ? price / 100 : price);

const out = [];
let n = 0;
for (let y = 2021; y <= 2026; y++) {
  const months = y === 2026 ? 10 : 12;
  for (let m = 0; m < months; m++) {
    for (let k = 0; k < 3; k++) {
      const date = new Date(Date.UTC(y, m, 1 + Math.floor(rnd() * 27)));
      const region = pick(REGIONS);
      const items = [...PRODUCTS].sort(() => rnd() - 0.5).slice(0, 2 + Math.floor(rnd() * 4));
      const lines = items.map((p, i) => {
        const qty = Math.round(p.qty[0] + rnd() * (p.qty[1] - p.qty[0]));
        const bulk = Math.pow(qty / p.qty[0], -0.035);
        return { p, qty, price: level(p, date) * region.f * bulk * jitter(0.07), i };
      });
      const bidders = [...BIDDERS].sort(() => rnd() - 0.5).slice(0, 2 + Math.floor(rnd() * 4));
      const offers = bidders.map((b, bi) => ({
        externalId: `demo-offer-${n}-${bi}`,
        bidder: { name: b, unifiedNumber: null, crNumber: null },
        awarded: bi === 0,
        totalValue: null,
        submittedAt: new Date(date.getTime() - 40 * 864e5).toISOString(),
        lines: lines.map((l) => ({ description: messy(l.p.name), unit: messyUnit(l.p.unit), quantity: l.qty, unitPrice: +slip(l.price * (bi === 0 ? 1 : 1.06 + rnd() * 0.2)).toFixed(2), catalogItem: null })),
      }));
      const estimateBias = 0.93 + rnd() * 0.08; // entities tend to under-estimate a little
      const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
      const id = `demo-${n++}`;
      out.push({
        feedVersion: 1,
        sentAt: new Date().toISOString(),
        source: { entityName: 'جهة تجريبية — بيانات مولّدة', city: 'الرياض' },
        contract: {
          externalId: id, number: `DEMO-${y}-${String(n).padStart(4, '0')}`, title: `عقد تجريبي — ${items[0].name}`, status: pick(['ongoing', 'completed', 'closed']),
          contractDate: date.toISOString().slice(0, 10), startDate: date.toISOString().slice(0, 10), endDate: null,
          value: +total.toFixed(2), department: pick(DEPTS), city: region.city, activity: null, competitionExternalId: `${id}-comp`,
          contractor: { name: bidders[0], unifiedNumber: null, crNumber: null }, updatedAt: date.toISOString(),
        },
        lines: lines.map((l) => ({ externalId: `${id}-l${l.i}`, itemNumber: String(l.i + 1), description: messy(l.p.name), unit: messyUnit(l.p.unit), quantity: l.qty, unitPrice: +slip(l.price).toFixed(2),
          // a third of lines arrive without a catalog link, as when the entity never linked them
          catalogItem: rnd() < 0.66 ? { externalId: `demo-item-${PRODUCTS.indexOf(l.p)}`, name: l.p.name, unit: l.p.unit, classificationCode: l.p.code, category: null } : null })),
        offers,
        estimate: { totalValue: +(total * estimateBias).toFixed(2), date: new Date(date.getTime() - 90 * 864e5).toISOString().slice(0, 10),
          lines: lines.map((l) => ({ description: l.p.name, unit: l.p.unit, quantity: l.qty, unitPrice: +(l.price * estimateBias).toFixed(2), catalogItem: null })) },
      });
    }
  }
}
for (const o of out) console.log(JSON.stringify(o));
