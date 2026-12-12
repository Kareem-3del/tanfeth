/**
 * تقرير مقارنة مزوّد الذكاء (IFM K2 مقابل OpenAI) داخل منصّة تنفيذ — HTML ثمّ PDF.
 *
 * الأرقام تُقرأ من data/results-*.json (مخرجات data/harness.ts كما شُغّلت في
 * 2026-11-04)؛ الأحكام وحقائق المرجع مكتوبة هنا يدويًّا بعد التحقق منها.
 * التشغيل: node docs/ai-provider-eval/build.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import puppeteer from "/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const FONTS = join(HERE, "..", "commercial", "fonts");
const load = (f) => JSON.parse(readFileSync(join(HERE, "data", f), "utf8"));
const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
const OAI = byId(load("results-openai.json"));
const IFM = byId(load("results-ifm.json"));
const IFM_U = byId(load("results-ifm-untimed.json"));

const font = (file, family, weight) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/ttf;base64,${readFileSync(join(FONTS, file)).toString("base64")}) format('truetype');}`;

const GREEN = "#00665E", INK = "#111A1B", MUTED = "#5B6664", LINE = "#E1E5E3", MIST = "#F4F5F4", RED = "#A3302A", AMBER = "#8A5A00";

const sec = (ms) => `${(ms / 1000).toFixed(1)} ث`;
const tok = (r) => r?.calls?.reduce((s, c) => s + (c.usage?.completion_tokens ?? 0), 0) || null;
const models = (r) => [...new Set(r.calls.map((c) => c.model))].join("، ");

/* ── الحالات: الأحكام بعد المراجعة اليدوية ─────────────────────────────── */
const CASES = [
  { id: "boq", name: "توليد جدول الكميات", verdict: "ifm", big: true,
    note: "IFM: كل الأعداد السبعة صحيحة. OpenAI: صحّ منها اثنان فقط، واخترع قيمًا لحقول لا تُستنتج (المنشأ، الرمز الإنشائي)." },
  { id: "compliance-audit", name: "تدقيق ضوابط كفاءة الإنفاق", verdict: "ifm", big: true,
    note: "IFM: التقط المخالفات الثلاث المزروعة بنصّ البند من الوثيقة. OpenAI: فاتته مخالفة الترخيص، ومتطلباته عامّة، وفيها «مخالفة» بلا سند." },
  { id: "plan-analysis", name: "تحليل الخطة السنوية", verdict: "ifm", big: true,
    note: "IFM: المجاميع صحيحة تقريبًا. OpenAI: أخطأ مجموع الربع الأول وميزانية تقنية المعلومات، واقترح تقسيم عقد الحراسة." },
  { id: "refactor", name: "إعادة صياغة حقل «الشروط الخاصة»", verdict: "ifm",
    note: "IFM حافظ على المعنى (الخصم من مستحقات الشركة)؛ OpenAI جعل الخصم «عليه» أي على الحارس." },
  { id: "inquiry-advisor", name: "مستشار الاستفسارات", verdict: "openai",
    note: "كلاهما التقط التعارض مع الإجابة السابقة؛ تصنيف OpenAI «مالي» أدقّ من «تعاقدي» لسؤالٍ عن الضمان." },
  { id: "smart-fill", name: "التعبئة الذكية (نطاق العمل)", verdict: "tie",
    note: "نصّان سليمان متقاربان." },
  { id: "contractor-search", name: "البحث عن المتعاقدين بلغة طبيعية", verdict: "tie",
    note: "المرشّحات نفسها حرفيًّا، وكلاهما أعلن أن «الفروع في الشرقية» غير مدعوم." },
  { id: "questionnaire", name: "توليد استبيان العرض", verdict: "tie",
    note: "جودة متقاربة؛ كلاهما كرّر سؤال ترخيص الأمن العام لأنه ورد في المدخلات مرتين. IFM أسرع هنا." },
];

const VERDICT = {
  ifm: { label: "IFM أفضل", cls: "v-ifm" },
  openai: { label: "OpenAI أفضل", cls: "v-oai" },
  tie: { label: "تعادل", cls: "v-tie" },
};

const ifmCell = (id) => {
  const timed = IFM[id];
  if (timed.error) {
    const u = IFM_U[id];
    return `<span class="fail">تجاوز المهلة</span><span class="sub">نجح بمهلة مفتوحة في ${sec(u.ms)}</span>`;
  }
  return sec(timed.ms);
};

const summaryRows = CASES.map((c) => `
  <tr>
    <td class="name">${c.name}</td>
    <td class="num">${sec(OAI[c.id].ms)}<span class="sub">${models(OAI[c.id])}</span></td>
    <td class="num">${ifmCell(c.id)}</td>
    <td><span class="badge ${VERDICT[c.verdict].cls}">${VERDICT[c.verdict].label}</span></td>
    <td class="note">${c.note}</td>
  </tr>`).join("");

const count = (v) => CASES.filter((c) => c.verdict === v).length;

/* ── الأدلة التفصيلية ───────────────────────────────────────────────────── */
const BOQ_TRUTH = [
  ["حارس أمن", "6 بوابات × 2 حارس × نوبتان", 24, 12, 24],
  ["مشرف أمن", "6 مواقع × نوبتان", 12, 6, 12],
  ["مدير أمن", "واحد للمشروع", 1, 1, 1],
  ["جهاز لاسلكي", "لكل حارس", 24, 12, 24],
  ["بوابة كشف معادن", "للمبنى الرئيسي (3 بوابات)", 3, 3, 3],
  ["جهاز تفتيش يدوي", "لكل بوابة", 6, 5, 6],
  ["نظام تتبع الجولات", "لكل موقع", 6, 1, 6],
];
const mark = (v, truth) => `<td class="num ${v === truth ? "ok" : "bad"}">${v}${v === truth ? "" : " <span class=\"sub-i\">خطأ</span>"}</td>`;
const boqRows = BOQ_TRUTH.map(([item, rule, t, o, i]) =>
  `<tr><td class="name">${item}</td><td class="note">${rule}</td><td class="num"><b>${t}</b></td>${mark(o, t)}${mark(i, t)}</tr>`).join("");

const PLAN_TRUTH = [
  ["مجموع الربع الأول", "15,050,000", "14,650,000", "15,050,000"],
  ["نسبة الربع الأول من الخطة", "87.8%", "—", "87.8%"],
  ["ميزانية الخدمات العامة", "13,550,000", "13,650,000 / 13,450,000", "13,500,000"],
  ["ميزانية تقنية المعلومات", "3,600,000 (3 بنود)", "2,600,000 (بندان)", "3,600,000 (3 بنود)"],
];
const planRows = PLAN_TRUTH.map(([k, t, o, i]) =>
  `<tr><td class="name">${k}</td><td class="num"><b>${t}</b></td><td class="num ${o === t ? "ok" : "bad"}">${o}</td><td class="num ${i === t ? "ok" : i.startsWith("13,500") ? "warn" : "bad"}">${i}</td></tr>`).join("");

const AUDIT = [
  ["تشغيل حراس غير سعوديين بنسبة 40%", "مخالفة، مستشهدًا بـ«أن يكون سعودي الجنسية»", "مخالفة، بمتطلّب عام «الالتزام بنسبة السعودة المحددة» (غير موجود في الوثيقة)"],
  ["لا يُشترط ترخيص من الأمن العام", "مخالفة، مستشهدًا بتلبية «تراخيص مزاولة المهنة»", "<span class=\"bad\">لم يلتقطها</span>"],
  ["تغيير الحارس دون إشعار الجهة", "مخالفة، مستشهدًا بـ«بعد التشاور مع الجهة الحكومية وأخذ موافقتها… قبل مغادرة الموظف»", "مخالفة، بمتطلّب عام"],
  ["مبلغ مقطوع بلا جدول كميات", "تحذير مستند إلى تقدير التكلفة ودراسة السوق", "مخالفة"],
  ["لاسلكي فقط دون كاميرات وأجهزة تفتيش", "تحذير مستشهدًا بـ«جهاز لاسلكي مشفر عالي الجودة»", "مخالفة، بمتطلّب عام"],
  ["إضافات لم تُزرع", "48 ساعة أسبوعيًّا و36 في رمضان، وشروط التعيين (صحيفة البصمات، طاقات)، ونموذج البيانات التشغيلية: كلها موجودة في الوثيقة", "«مخالفة» مدة العقد 5 سنوات بلا سند في الجزء المدقَّق، وبند «ممتثل» لعدد الحراس"],
];
const auditRows = AUDIT.map(([p, i, o]) => `<tr><td class="name">${p}</td><td class="note">${i}</td><td class="note">${o}</td></tr>`).join("");

const LAT = ["smart-fill", "refactor", "contractor-search", "inquiry-advisor", "compliance-audit", "boq", "plan-analysis", "questionnaire"];
const TIMEOUT = { "compliance-audit": "60 ث", boq: "45 ث", "plan-analysis": "90 ث" };
const latRows = LAT.map((id) => {
  const c = CASES.find((x) => x.id === id);
  const i = IFM[id].error ? IFM_U[id] : IFM[id];
  const ratio = i.ms / OAI[id].ms;
  return `<tr><td class="name">${c.name}</td><td class="num">${sec(OAI[id].ms)}</td><td class="num">${sec(i.ms)}${IFM[id].error ? " *" : ""}</td><td class="num">${ratio < 1 ? `أسرع <bdi dir="ltr">${(1 / ratio).toFixed(1)}×</bdi>` : `أبطأ <bdi dir="ltr">${ratio.toFixed(1)}×</bdi>`}</td><td class="num">${TIMEOUT[id] ?? "—"}</td><td class="num">${tok(OAI[id])?.toLocaleString("en-US") ?? "—"}</td><td class="num">${IFM[id].error ? tok(i).toLocaleString("en-US") : "—"}</td></tr>`;
}).join("");

const auditU = IFM_U["compliance-audit"].calls[0].usage;

const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مقارنة مزوّد الذكاء: IFM مقابل OpenAI</title>
<style>
${font("IBMPlexSansArabic-Regular.ttf", "Plex", 400)}
${font("IBMPlexSansArabic-SemiBold.ttf", "Plex", 600)}
${font("IBMPlexSansArabic-Bold.ttf", "Plex", 700)}
${font("Alexandria-Bold.ttf", "Alexandria", 700)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Plex',sans-serif;color:${INK};font-size:9.6pt;line-height:1.7;background:#fff}
h1{font-family:'Alexandria';font-size:21pt;line-height:1.35;color:${INK}}
h2{page-break-after:avoid;break-after:avoid;font-family:'Alexandria';font-size:13pt;color:${GREEN};margin:18px 0 8px;padding-bottom:5px;border-bottom:1px solid ${LINE}}
h3{font-size:10.5pt;font-weight:700;margin:12px 0 6px}
p{margin:0 0 7px}
.lead{font-size:10.5pt;color:${MUTED};margin-top:6px}
.meta{display:flex;gap:18px;color:${MUTED};font-size:8.6pt;margin-top:10px}
.hero{border-top:4px solid ${GREEN};padding-top:14px;margin-bottom:6px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0 4px}
.kpi{border:1px solid ${LINE};border-radius:4px;padding:9px 11px}
.kpi b{display:block;font-family:'Alexandria';font-size:17pt;line-height:1.2;color:${INK}}
.kpi span{color:${MUTED};font-size:8.4pt}
.kpi.warn b{color:${RED}}
.callout{background:${MIST};border-inline-start:3px solid ${GREEN};padding:9px 12px;border-radius:3px;margin:10px 0}
.callout.red{border-color:${RED}}
ul{padding-inline-start:16px;margin:0 0 7px} li{margin-bottom:3px}
table{width:100%;border-collapse:collapse;margin:6px 0 10px;font-size:8.6pt;page-break-inside:auto}
tr{page-break-inside:avoid}
th{background:${MIST};text-align:start;font-weight:600;padding:6px 7px;border-bottom:1px solid ${LINE};color:${MUTED}}
td{padding:6px 7px;border-bottom:1px solid ${LINE};vertical-align:top}
td.name{font-weight:600;white-space:nowrap}
td.num{white-space:nowrap;font-variant-numeric:tabular-nums}
td.note{color:#2C3634}
.sub{display:block;color:${MUTED};font-size:7.6pt;font-weight:400}
.fail{color:${RED};font-weight:700}
.sub-i{font-size:7pt;font-weight:600}
.ok{color:${GREEN};font-weight:600} .bad{color:${RED};font-weight:600} .warn{color:${AMBER};font-weight:600}
.badge{display:inline-block;padding:1px 8px;border-radius:3px;font-size:7.8pt;font-weight:600;white-space:nowrap;border:1px solid}
.v-ifm{color:${GREEN};border-color:${GREEN};background:#E8F2F0}
.v-oai{color:#1F4E79;border-color:#1F4E79;background:#EAF0F6}
.v-tie{color:${MUTED};border-color:#B9C1BF;background:#fff}
.break{page-break-before:always}
code{unicode-bidi:isolate;direction:ltr;font-size:8.6pt}
.small{font-size:8.2pt;color:${MUTED}}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}
</style></head><body>

<section class="hero">
  <h1>مقارنة جودة مزوّد الذكاء داخل منصّة تنفيذ<br>IFM K2 مقابل OpenAI</h1>
  <p class="lead">ثمانية استخدامات حقيقية للذكاء في المنصّة، يعمل في كلٍّ منها المحوِّل الإنتاجي نفسه بمدخلاتٍ متطابقة على المزوّدين.</p>
  <div class="meta"><span>التاريخ: 4 نوفمبر 2026</span><span>البيئة: الواجهة الخلفية محليًّا (tanfeeth-api)</span><span>IFM/K2-Horizon-375B-A23B مقابل موديلات OpenAI المضبوطة في المنصّة</span></div>
</section>

<div class="kpis">
  <div class="kpi"><b>${count("ifm")} من 8</b><span>تفوّق فيها IFM، منها الثلاث الأثقل</span></div>
  <div class="kpi"><b>${count("tie")} + ${count("openai")}</b><span>تعادل، وواحدة تفوّق فيها OpenAI</span></div>
  <div class="kpi warn"><b>3 من 8</b><span>تعطّلت على IFM بمهلات الكود الحالية</span></div>
  <div class="kpi"><b>2× إلى 13×</b><span>IFM أبطأ في 7 من 8 حالات</span></div>
</div>

<h2>الخلاصة</h2>
<ul>
  <li><b>الجودة:</b> IFM K2 أفضل بوضوح في المهام التي تحتاج إلى حسابٍ أو التزامٍ بنصّ المصدر: جدول الكميات وتدقيق الضوابط وتحليل الخطة. والسبب الأكبر أنّ أغلب استخدامات المنصّة مضبوطة اليوم على <b>gpt-4o-mini</b>، وهو موديل صغير وسريع، بينما K2 موديل تفكير كبير.</li>
  <li><b>السرعة:</b> K2 أبطأ من 2 إلى 13 مرّة في 7 ميزات من 8، وبمهلات الكود الحالية <b>فشلت ثلاث ميزات</b>: التدقيق (60 ث)، وجدول الكميات (45 ث)، وتحليل الخطة (90 ث). فإذا رُفعت المهلة نجحت الثلاث بجودةٍ عالية.</li>
  <li><b>القرار:</b> لا يُستبدل OpenAI بـ IFM في الإنتاج كما هو الآن؛ يلزم أولًا ضبط مهلات الميزات الثقيلة، وتجربة تقليل التفكير في K2، وبقاء OpenAI للصور والبحث في الويب والصوت.</li>
</ul>

<h2>النتائج حسب الميزة</h2>
<table>
  <thead><tr><th>الميزة</th><th>OpenAI (المنصّة)</th><th>IFM K2</th><th>الحكم</th><th>السبب</th></tr></thead>
  <tbody>${summaryRows}</tbody>
</table>
<p class="small">الأزمنة لكامل استدعاء الميزة (قد يشمل عدّة طلبات). «تجاوز المهلة» = فشلت الميزة بمهلتها المكتوبة في الكود بعد إعادة المحاولة، ثمّ أُعيد تشغيلها بمهلة مفتوحة لقياس جودتها فقط.</p>

<h2>الأدلّة: جدول الكميات</h2>
<p>المدخل وصفٌ نصّيّ لمشروع حراسة: 6 بوابات (3 في الرياض، 2 في جدة، 1 في الدمام)، و6 مواقع، ونوبتان كلّ 12 ساعة، وحارسان لكل بوابة في كل نوبة، ومشرف لكل موقع في كل نوبة. الأعداد الصحيحة محسوبة من الوصف مباشرة:</p>
<table>
  <thead><tr><th>البند</th><th>قاعدة الحساب من الوصف</th><th>الصحيح</th><th>OpenAI</th><th>IFM</th></tr></thead>
  <tbody>${boqRows}</tbody>
</table>
<p><b>IFM: 7 من 7 صحيحة. OpenAI: 2 من 7.</b> وفوق ذلك ملأ OpenAI حقولًا لا تُستنتج من الوصف بقيمٍ مخترعة: «منشأ المنتج: محلي» (والحقل معلَّم في الكود بأنّه لا يُستنتج)، و«الرمز الإنشائي: A1 / B1 / C1 / D1»، و«من القائمة الإلزامية: نعم». أمّا IFM فكتب فيها «غير محدد».</p>

<h2>الأدلّة: تدقيق ضوابط كفاءة الإنفاق</h2>
<p>المدخل منافسة حراسة زُرعت فيها مخالفات متعمَّدة، ويُدقَّق عليها جزءٌ من وثيقة «ضوابط الحراسات الأمنية» (11 ألف حرف، كحجم الجزء في المنصّة). وقد تحقّقنا يدويًّا من أنّ كلّ نصٍّ استشهد به IFM موجودٌ في ذلك الجزء.</p>
<table>
  <thead><tr><th>المخالفة المزروعة</th><th>IFM</th><th>OpenAI</th></tr></thead>
  <tbody>${auditRows}</tbody>
</table>
<p>IFM أنتج 8 ملاحظات، كلّ واحدة ببند حقيقي من الوثيقة؛ وOpenAI أنتج 7 ملاحظات بصياغاتٍ عامّة لا تُطابق نصّ الوثيقة، وفاتته مخالفة الترخيص وهي من أخطرها.</p>

<h2>الأدلّة: تحليل الخطة السنوية</h2>
<p>المدخل خطة من 6 بنود بإجمالي 17,150,000 ريال، فيها مشكلاتٌ مقصودة: تكدّس في الربع الأول، وتجديد ترخيص مجدول بعد انتهاء العقد، وطلبان متطابقان لأجهزة الحاسب.</p>
<table>
  <thead><tr><th>الرقم</th><th>الصحيح</th><th>OpenAI</th><th>IFM</th></tr></thead>
  <tbody>${planRows}</tbody>
</table>
<ul>
  <li>كلاهما التقط تجديد ترخيص مايكروسوفت المتأخر والتكدّس في الربع الأول.</li>
  <li>IFM أبرز طلبَي أجهزة الحاسب المتطابقين بندًا مستقلًّا للمراجعة؛ واقترح OpenAI دمجهما.</li>
  <li>OpenAI اقترح <b>تقسيم عقد الحراسة</b> إلى عقدين لتخفيف الربع الأول، وهذا يصطدم بمنع تجزئة المشتريات.</li>
  <li>انحراف IFM الوحيد: 13,500,000 بدل 13,550,000 في توزيع الإدارات، بينما ذكر الرقم الصحيح في نصّ الملاحظة.</li>
</ul>

<h2>السرعة ومهلات المنصّة</h2>
<table>
  <thead><tr><th>الميزة</th><th>OpenAI</th><th>IFM</th><th>IFM مقارنةً بـ OpenAI</th><th>مهلة الكود</th><th>توكنات OpenAI</th><th>توكنات IFM</th></tr></thead>
  <tbody>${latRows}</tbody>
</table>
<p class="small">* زمن التشغيل بمهلة مفتوحة؛ بالمهلة الإنتاجية فشلت الميزة. توكنات IFM مسجّلة لتشغيل المهلة المفتوحة فقط، ومنها توكنات التفكير الداخلي.</p>
<div class="callout red">
  <p><b>لماذا يتعطّل IFM؟</b> K2 موديل تفكير: في التدقيق ولّد ${auditU.completion_tokens.toLocaleString("en-US")} توكن منها ${auditU.completion_tokens_details.reasoning_tokens.toLocaleString("en-US")} تفكيرٌ داخلي لا يظهر في الإجابة. والزمن متذبذب: الطلب نفسه تجاوز 60 ثانية في تشغيلٍ وانتهى في 28 ثانية في آخر.</p>
</div>

<h2>الجاهزية للتشغيل على IFM</h2>
<div class="cols">
<div>
<h3>يعمل</h3>
<ul>
  <li>المحادثة النصّية (chat completions)، بما فيها JSON والأدوات (tools) والبثّ (streaming) و<code>reasoning_effort</code>.</li>
  <li>تفريغ الصوت العربي عبر <b>Jais-ASR</b>: فُرِّغت جملة اختبار بلا خطأ.</li>
  <li>الربط محليًّا يتمّ من ملف <code>.env</code> وحده، دون تعديل أيٍّ من المحوِّلات الـ35.</li>
</ul>
</div>
<div>
<h3>لا يعمل</h3>
<ul>
  <li><b>الصور</b>: K2 يقبل النصّ فقط، فتتعطّل قراءة المستندات الممسوحة (5 محوِّلات، منها صلاحية العروض والظرف المالي).</li>
  <li><b>Responses API والبحث في الويب</b>: أسعار السوق، والإجازات الرسمية، وحزمة المنافسة، وذكاء العروض.</li>
  <li><b>تحويل النصّ إلى صوت</b> (البديل عند تعذّر ElevenLabs).</li>
  <li>حدّ المعدّل طلبان في الثانية؛ تُنظِّمه طبقة الربط تلقائيًّا.</li>
</ul>
</div>
</div>

<h2>التوصيات</h2>
<ol style="padding-inline-start:16px">
  <li><b>تجربة <code>reasoning_effort: low</code> على K2</b> للميزات الثلاث الثقيلة، وقياس أثره على الزمن والجودة. هذه الخطوة الأولى لأنها قد تحلّ مشكلة المهلات وحدها.</li>
  <li><b>جعل مهلات المحوِّلات قابلةً للضبط من البيئة</b> بدل كتابتها في الكود، ورفعها لمزوّد IFM (مثلًا 180 ث للتدقيق وتحليل الخطة).</li>
  <li><b>نموذج هجين:</b> IFM للمهام النصّية الثقيلة التي ظهر تفوّقه فيها، وOpenAI للصور والبحث في الويب والصوت والمهام اللحظية القصيرة.</li>
  <li><b>بمعزلٍ عن IFM:</b> نتائج gpt-4o-mini في جدول الكميات وتحليل الخطة فيها أخطاءٌ حسابية تصل إلى المستخدم اليوم؛ ويستحقّ رفع موديل هاتين الميزتين على OpenAI أيضًا.</li>
</ol>

<h2>المنهجية وحدود الاختبار</h2>
<ul>
  <li>استُدعيت المحوِّلات الإنتاجية من <code>backend/src</code> مباشرة، بالـprompts والتحقّق والبدائل كما هي، وسُجّل كلّ طلب HTTP للتأكّد من أنّ النتيجة من الموديل لا من بديلٍ حسابيٍّ صامت.</li>
  <li>OpenAI بمفتاح بيئة staging وبالموديلات الافتراضية في الكود (gpt-4o-mini لأغلبها، gpt-5-mini للاستفسارات، gpt-5 للاستبيان). وIFM عبر طبقة الربط التي تستبدل اسم الموديل بـ K2.</li>
  <li><b>كل حالة شُغّلت مرّة واحدة على كل مزوّد.</b> النتيجة مؤشّرٌ قويّ لا قياسٌ إحصائي؛ والأزمنة تتأثّر بحِمل المزوّد وقت الاختبار.</li>
  <li>المقارنة مع إعداد المنصّة الحالي، لا مع أقوى موديلات OpenAI.</li>
  <li>البيانات الخام وأداة الاختبار في <code>docs/ai-provider-eval/data/</code>.</li>
</ul>
</body></html>`;

writeFileSync(join(HERE, "ai-provider-eval-ar.html"), html, "utf8");
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new" });
const tab = await browser.newPage();
await tab.setContent(html, { waitUntil: "networkidle0" });
await tab.evaluateHandle("document.fonts.ready");
await tab.pdf({
  path: join(HERE, "ai-provider-eval-ar.pdf"),
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<div></div>",
  footerTemplate: `<div style="width:100%;font-size:7pt;color:#8A9391;padding:0 12mm;font-family:sans-serif;display:flex;justify-content:space-between;direction:rtl;"><span>تنفيذ · مقارنة مزوّد الذكاء</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  margin: { top: "14mm", bottom: "16mm", left: "13mm", right: "13mm" },
});
await browser.close();
console.log("built", join(HERE, "ai-provider-eval-ar.pdf"));
