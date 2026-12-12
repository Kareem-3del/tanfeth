// منصة المقاولين: نظرة عامة (نسخة غير تقنية) → contractor-platform-ar.pdf
// The detailed technical version (with effort and cost) is build-contractor-platform-technical.mjs.
// Run: node docs/commercial/build-contractor-platform.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const font = (f) => "file://" + path.join(here, "fonts", f);
const shot = (f) => "file://" + path.join(here, "features-shots", f);

// ---------- icons (Lucide, read from the v3 app's lucide-react) ----------
const ICONS = "/Users/kareem.adel.zayed/tanfeth/frontend-v3/node_modules/lucide-react/dist/esm/icons";
const icon = (name, size = 20, sw = 1.8) => {
  const src = fs.readFileSync(path.join(ICONS, name + ".mjs"), "utf8");
  const alias = src.match(/export \{ default \} from '\.\/([\w-]+)\.mjs'/);
  if (alias) return icon(alias[1], size, sw);
  const start = src.indexOf("const __iconData = ") + "const __iconData = ".length;
  const end = src.lastIndexOf("};", src.indexOf("__iconData.node;"));
  const data = Function("return " + src.slice(start, end + 1))();
  const inner = data.node
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`)
    .join("");
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
};

// ---------- content ----------
const PAINS = [
  ["landmark", "جهات كثيرة وطرق مختلفة", "كل جهة ترسل طلباتها بطريقتها: بريد، خطاب ورقي، رابط، اتصال. ولا يوجد مكان واحد يجمع ما هو مطلوب من المقاول الآن."],
  ["receipt", "مستخلصات تتأخر", "مستخلص ينقصه مستند أو يرجع بملاحظة، والمقاول لا يعرف متى رجع ولماذا. والنتيجة سيولة متأخرة."],
  ["triangle-alert", "مواعيد تفوت وغرامات", "ضمان ينتهي، أو شهادة زكاة، أو موعد تقرير يمر دون تنبيه، فتأتي غرامة أو تعطّل في الصرف."],
  ["file-search", "كراسات طويلة ووقت قصير", "كراسة من عشرات الصفحات تُقرأ يدويًا في أيام قليلة، وبند واحد فائت قد يذهب بربح المشروع كله."],
  ["calculator", "تسعير يبدأ من الصفر", "جداول الكميات تُسعَّر في ملفات متفرقة، والأسعار التي سُعّرت من قبل لا يُستفاد منها في العرض التالي."],
  ["layout-dashboard", "صورة غير واضحة للإدارة", "كم عقدًا قائمًا؟ كم المستحقات؟ أي مشروع متأخر؟ أسئلة بسيطة تحتاج أيامًا من التجميع."],
];

const PILLARS = [
  ["trending-up", "يفوز بمنافسات أكثر", "قبل الترسية", ["قراءة الكراسة واستخراج المتطلبات والمخاطر في دقائق", "تسعير جدول الكميات من أسعاره السابقة", "فحص اكتمال العرض قبل تقديمه على اعتماد", "توصية واضحة: ادخل المنافسة أو اتركها"]],
  ["inbox", "ينفّذ عقوده دون ضياع", "بعد الترسية", ["صندوق واحد لكل عقوده مع كل الجهات", "المستخلصات من الإعداد حتى الصرف", "الخطابات والملاحظات والشهادات في مكانها", "أوامر التغيير والتمديد بمبرراتها"]],
  ["building-2", "يدير منشأته بوضوح", "كل يوم", ["وثائق المنشأة وضماناتها مع تنبيه قبل الانتهاء", "تقويم واحد لكل المواعيد", "التدفق النقدي المتوقع شهرًا بشهر", "مساعد ذكي يجيب على الويب وواتساب"]],
];

// [stage, icon, items: [text, fromEntity]]
const JOURNEY = [
  ["البحث والقرار", "radar", [["منافسات مناسبة لنشاطه وتصنيفه ومنطقته", 0], ["توصية بالدخول أو الترك", 0], ["كل المواعيد في تقويم واحد", 0]]],
  ["إعداد العرض", "file-search", [["تحليل الكراسة", 0], ["تسعير جدول الكميات", 0], ["حساب نسبة المحتوى المحلي", 0], ["فحص الاكتمال قبل التقديم على اعتماد", 0]]],
  ["الفحص والترسية والتعاقد", "handshake", [["طلبات التوضيح من لجنة الفحص", 1], ["إشعار الترسية ومهلة الضمان النهائي", 1], ["مراجعة العقد قبل توقيعه", 1], ["خطاب البدء وتسليم الموقع", 1]]],
  ["التنفيذ", "hard-hat", [["المستخلصات ومتابعة صرفها", 1], ["الخطابات الرسمية", 1], ["ملاحظات الجهة ومعالجتها", 1], ["تقارير المحتوى المحلي", 1], ["أوامر التغيير والتمديد", 1]]],
  ["الاستلام والإقفال", "badge-check", [["شهادة الإنجاز", 1], ["الاستلام الابتدائي والنهائي", 1], ["الإفراج عن الضمان", 1], ["تقييم الأداء", 1]]],
];

// [group, icon, [[feature, phase]]]
const GROUPS = [
  ["قبل الترسية", "trending-up", [
    ["رادار المنافسات المناسبة", 2], ["توصية بالدخول في المنافسة أو تركها", 2], ["تحليل الكراسة واستخراج المتطلبات والمخاطر", 1],
    ["تسعير جدول الكميات من مكتبة الأسعار", 1], ["صياغة الاستفسارات", 2], ["حاسبة المحتوى المحلي", 2],
    ["فحص اكتمال العرض قبل التقديم", 2], ["متابعة الضمان الابتدائي", 2], ["الرد على طلبات التوضيح من لجنة الفحص", 1],
    ["النتائج وتحليل أسباب الخسارة", 2],
  ]],
  ["الترسية والتعاقد", "handshake", [["إشعار الترسية وعداد الضمان النهائي", 2], ["مراجعة العقد قبل التوقيع", 2], ["خطاب البدء وتسليم الموقع", 2]]],
  ["تنفيذ العقد", "hard-hat", [
    ["صندوق موحد لكل العقود مع كل الجهات", 1], ["المستخلصات من الإعداد حتى الصرف", 1], ["شهادة الإنجاز", 1],
    ["تقارير المحتوى المحلي", 1], ["الخطابات الرسمية", 1], ["ملاحظات الجهة ومعالجتها", 1],
    ["أوامر التغيير والتمديد", 2], ["التعاقد من الباطن", 2], ["الضمانات والتأمينات", 2],
    ["الغرامات والاعتراض عليها", 2], ["الاستلام وإقفال العقد", 2], ["تقارير التقدم وصور الموقع", 3],
    ["تقييم الأداء", 3], ["أوامر الشراء ضمن الاتفاقيات الإطارية", 3],
  ]],
  ["إدارة المنشأة", "building-2", [
    ["ملف المنشأة ووثائقها مع تنبيه قبل الانتهاء", 1], ["فريق العمل وصلاحياته", 1], ["مكتبة الأسعار والتكاليف", 1],
    ["التقويم والتنبيهات", 1], ["التنبيهات بالبريد والرسائل وواتساب", 1], ["المساعد الذكي على الويب وواتساب", 2],
    ["التدفق النقدي المتوقع", 3], ["لوحة الإدارة", 3],
  ]],
  ["الحساب والربط", "link", [["تسجيل المنشأة والتحقق منها بالنفاذ الوطني", 1], ["الربط مع الجهات الحكومية", 1], ["سجل كامل لكل ما أُرسل واستُلم", 1]]],
];

const EXISTING = [
  ["روابط تصل المقاول اليوم", "تصحيح العروض، وتقارير المحتوى المحلي، وطلب شهادة الإنجاز: يرسلها تنفيذ للمقاول ويرد عليها من صفحة بسيطة."],
  ["دورة المستخلصات عند الجهة", "إنشاء المستخلص ومراجعته وإرجاعه بسبب واعتماده وصرفه، كلها تعمل عند الجهات."],
  ["قراءة الكراسات بالذكاء الاصطناعي", "استخراج البيانات وجداول الكميات من الكراسات ومراجعة جودتها، مستخدمة في تنفيذ."],
  ["سجل بنود وأسعار", "دليل التصنيف الموحد بأكثر من 24 ألف بند، وسجل بنود يتعلّم من العقود."],
  ["الخطابات والاستفسارات", "خطابات رسمية مرقّمة، واستفسارات المنافسات وردودها."],
  ["إجراءات العقد", "أوامر التغيير، والتعاقد من الباطن، والملاحظات، والاتفاقيات الإطارية وأوامر الشراء."],
  ["المساعد الذكي", "مساعد يجيب على الويب وواتساب ويعرف النظام ولائحته."],
];

const TRUST = [
  ["link", "الجهة هي من تفتح الربط", "لا يرى المقاول شيئًا من جهة إلا بعد دعوتها أو موافقتها."],
  ["users", "كل مقاول يرى ما يخصه فقط", "عقوده هو وطلباته هو، ولا شيء عن غيره."],
  ["lock", "معلومات الجهة السرية لا تخرج", "القيمة التقديرية، وعروض المنافسين، ومحاضر اللجان تبقى داخل الجهة دائمًا."],
  ["landmark", "اعتماد تبقى المنصة الرسمية", "التقديم على المنافسات وتسجيل العقود يبقيان على اعتماد، والمنصة تساعد حوله."],
  ["shield-check", "البيانات داخل المملكة", "استضافة داخل المملكة، والتزام بنظام حماية البيانات الشخصية."],
];

const PH = { 1: ["ph1", "الإطلاق الأول"], 2: ["ph2", "المرحلة الثانية"], 3: ["ph3", "المرحلة الثالثة"] };
const allFeatures = GROUPS.flatMap((g) => g[2]);
const phaseCount = (n) => allFeatures.filter((f) => f[1] === n).length;

const today = new Date("2026-12-09").toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { year: "numeric", month: "long" });

// running section and page numbers
let secNo = 0, pageNo = 1;
const sec = (title, sub) => `<header class="sec"><span class="no">${String(++secNo).padStart(2, "0")}</span><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div></header>`;
const foot = () => `<div class="foot"><span>منصة المقاولين</span><span>${++pageNo}</span></div>`;
const page = (zoom, body) => `<section class="page"><div class="in" style="zoom:${zoom}">${body}</div>${foot()}</section>`;

// ---------- visual pieces ----------
const win = (title, ic, body, cls = "") => `<div class="win ${cls}"><div class="wbar"><b>${icon(ic, 13, 2)}${title}</b><span class="brandmini">منصة المقاولين</span></div><div class="wbody">${body}</div></div>`;
const chip = (t, c = "g") => `<span class="chip c-${c}">${t}</span>`;

const inboxRows = [
  ["receipt", "مستخلص رقم 4 جاهز للإرسال", "عقد صيانة المباني · الجهة أ", chip("باقي 3 أيام", "a")],
  ["mail", "خطاب رسمي بخصوص الجدول الزمني", "عقد الطرق الداخلية · الجهة ب", chip("جديد", "g")],
  ["triangle-alert", "ملاحظة على أعمال العزل في الموقع", "عقد صيانة المباني · الجهة أ", chip("تحتاج ردًا", "r")],
  ["badge-check", "طلب شهادة إنجاز", "عقد تشغيل المرافق · الجهة ج", chip("باقي 5 أيام", "a")],
  ["shield-check", "الضمان النهائي ينتهي قريبًا", "عقد الطرق الداخلية · الجهة ب", chip("بعد 12 يومًا", "n")],
];
const inboxMock = win("صندوق المقاول", "inbox", `
  <div class="hello">صباح الخير، فريق المنشأة<small>عندك 6 أشياء مطلوبة منك اليوم من 3 جهات</small></div>
  <div class="stats3"><div><b>6</b><span>مطلوب منك الآن</span></div><div><b>3</b><span>مستخلصات قيد الصرف</span></div><div><b>2</b><span>وثائق تنتهي قريبًا</span></div></div>
  <div class="rows">${inboxRows.map(([ic, t, s, c]) => `<div class="row"><span class="ri">${icon(ic, 14)}</span><div class="rt"><b>${t}</b><small>${s}</small></div>${c}</div>`).join("")}</div>`);

const bookletMock = win("تحليل الكراسة", "file-search", `
  <div class="file">${icon("file-text", 18)}<div><b>كراسة صيانة وتشغيل المباني</b><small>86 صفحة · حُلّلت في 3 دقائق</small></div></div>
  <div class="facts"><div><span>مدة العقد</span><b>24 شهرًا</b></div><div><span>الضمان الابتدائي</span><b>2%</b></div><div><span>حد غرامة التأخير</span><b>10%</b></div><div><span>المحتوى المحلي المطلوب</span><b>40%</b></div></div>
  <div class="lbl">يحتاج انتباهك</div>
  <div class="flag"><i class="d r"></i>البند 4.2 لا يحدد كميات أعمال الصيانة الطارئة</div>
  <div class="flag"><i class="d a"></i>آخر موعد للاستفسارات بعد 5 أيام</div>
  <div class="flag"><i class="d a"></i>يُشترط تصنيف في نشاط المباني</div>
  <div class="lbl">اكتمال العرض</div>
  <div class="meter"><i style="width:80%"></i></div><div class="mcap"><span>80%</span><span>ينقص: شهادة السعودة، ونموذج المحتوى المحلي</span></div>`);

const steps = [["إعداد المستخلص", "2 ديسمبر", 2], ["الإرسال للجهة", "3 ديسمبر", 2], ["مراجعة المهندس المشرف", "منذ يومين", 1], ["اعتماد الجهة", "", 0], ["الصرف", "", 0]];
const claimMock = win("المستخلص رقم 4", "receipt", `
  <div class="amount"><small>عقد صيانة المباني · الجهة أ</small><b>1,240,000 <em>ريال</em></b><span>إنجاز هذه الفترة 18% · الإجمالي 60%</span></div>
  <div class="vsteps">${steps.map(([t, d, s]) => `<div class="vs s${s}"><i>${s === 2 ? icon("check", 10, 3) : ""}</i><div><b>${t}</b>${d ? `<small>${d}</small>` : ""}</div></div>`).join("")}</div>
  <div class="ret">${icon("corner-down-left", 13)}<span>رجع مرة بملاحظة «إرفاق محضر القياس»، وأُرفق في اليوم نفسه</span></div>`);

const cal = [["12", "ديسمبر", "آخر موعد للاستفسار", "منافسة صيانة المباني", "a"], ["15", "ديسمبر", "تقرير المحتوى المحلي", "الجهة أ", "g"], ["20", "ديسمبر", "شهادة الزكاة تنتهي", "وثائق المنشأة", "r"], ["28", "ديسمبر", "الضمان النهائي ينتهي", "الجهة ب", "a"]];
const calMock = win("المواعيد القادمة", "calendar-clock", `
  ${cal.map(([d, m, t, s, c]) => `<div class="cal"><div class="date c-${c}"><b>${d}</b><small>${m}</small></div><div><b>${t}</b><small>${s}</small></div></div>`).join("")}
  <div class="lbl">يصلك التنبيه على</div>
  <div class="channels"><span>${icon("bell", 13)}المنصة</span><span>${icon("mail", 13)}البريد</span><span>${icon("message-square", 13)}الرسائل</span><span>${icon("message-circle", 13)}واتساب</span></div>
  <div class="chat"><div class="q">متى يُصرف المستخلص رقم 3؟</div><div class="a">اعتمدته الجهة أ يوم 3 ديسمبر وأحالته للصرف. سأنبهك فور صرفه.</div></div>`);

const contractorSide = win("عقد التطوير والتأهيل · المرحلة الثانية", "hard-hat", `
  <div class="amount"><small>الجهة أ · قيد التنفيذ</small><span>نسبة الإنجاز</span><div class="meter"><i style="width:60%"></i></div><div class="mcap"><span>60%</span><span>المتبقي من المدة 143 يومًا</span></div></div>
  <div class="lbl">آخر ما وصل من الجهة</div>
  <div class="row"><span class="ri">${icon("file-check", 14)}</span><div class="rt"><b>أمر تغيير 1: تمديد المدة 90 يومًا</b><small>اعتمدته الجهة</small></div>${chip("معتمد", "g")}</div>
  <div class="row"><span class="ri">${icon("receipt", 14)}</span><div class="rt"><b>المستخلص التالي</b><small>جاهز للإعداد من نسب الإنجاز</small></div>${chip("مطلوب منك", "a")}</div>
  <div class="row"><span class="ri">${icon("package", 14)}</span><div class="rt"><b>استلام المشروع</b><small>يبدأ بعد اكتمال الأعمال</small></div>${chip("لم يبدأ", "n")}</div>
  <div class="btns"><span class="btn">إعداد مستخلص</span><span class="btn o">طلب أمر تغيير</span></div>`);

// Real Tanfeeth screenshot (entity side), cropped to the stepper and change orders, below the project title. Source is 2000×1250 px.
const crop = { x: 440, y: 300, w: 1185, h: 690 };
const shotBox = (file, widthMm) => {
  const s = widthMm / crop.w; // mm per px
  return `<div class="shot" style="width:${widthMm}mm;height:${(crop.h * s).toFixed(2)}mm"><img src="${shot(file)}" style="width:${(2000 * s).toFixed(2)}mm;margin-left:${(-crop.x * s).toFixed(2)}mm;margin-top:${(-crop.y * s).toFixed(2)}mm"></div>`;
};

// before / after diagram (SVG)
const ENT = [["الجهة أ", 70], ["الجهة ب", 180], ["الجهة ج", 290], ["الجهة د", 400]];
const svgBox = (x, y, w, h, label, fill, stroke, color, size = 13, weight = 600) =>
  `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}"/><text x="${x}" y="${y + size / 3}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${color}" direction="rtl">${label}</text>`;
const CH = [["بريد", 55, 165], ["خطاب ورقي", 150, 205], ["اتصال", 235, 160], ["رابط", 320, 210], ["واتساب", 405, 165], ["زيارة", 110, 250], ["ملف Excel", 360, 255]];
const LINKS = [[0, 0], [0, 1], [0, 5], [1, 2], [1, 1], [1, 3], [2, 3], [2, 4], [2, 6], [3, 4], [3, 2], [3, 6], [0, 2], [2, 0]];
const before = `<svg viewBox="0 0 460 380" width="100%">
  ${LINKS.map(([e, c]) => `<line x1="${ENT[e][1]}" y1="58" x2="${CH[c][1]}" y2="${CH[c][2]}" stroke="#c9b48a" stroke-width="1.3" stroke-dasharray="4 4"/>`).join("")}
  ${CH.map(([, x, y]) => `<line x1="${x}" y1="${y}" x2="230" y2="318" stroke="#c9b48a" stroke-width="1.3" stroke-dasharray="4 4"/>`).join("")}
  ${ENT.map(([l, x]) => svgBox(x, 40, 92, 36, l, "#fff", "#cfd9d7", "#17262a")).join("")}
  ${CH.map(([l, x, y]) => svgBox(x, y, l.length > 5 ? 84 : 66, 28, l, "#fdf3e1", "#ecd3a3", "#7a5200", 11.5, 500)).join("")}
  ${svgBox(230, 336, 150, 40, "المقاول", "#fff", "#a86a00", "#7a5200", 14, 700)}
</svg>`;
const after = `<svg viewBox="0 0 460 380" width="100%">
  ${ENT.map(([, x]) => `<path d="M${x} 58 C ${x} 130, 230 120, 230 172" fill="none" stroke="#0a7a69" stroke-width="2"/>`).join("")}
  <line x1="230" y1="214" x2="230" y2="316" stroke="#02594d" stroke-width="4"/>
  ${ENT.map(([l, x]) => svgBox(x, 40, 92, 36, l, "#fff", "#cfd9d7", "#17262a")).join("")}
  ${svgBox(230, 193, 190, 44, "منصة المقاولين", "#02594d", "#02594d", "#fff", 15, 700)}
  <rect x="128" y="254" width="204" height="20" rx="4" fill="#f5f8f7"/><text x="230" y="268" text-anchor="middle" font-size="11" fill="#5d6d6b">صندوق واحد · سجل واحد · تنبيه واحد</text>
  ${svgBox(230, 336, 150, 40, "المقاول", "#fff", "#02594d", "#02594d", 14, 700)}
</svg>`;

// donut for "3 of 4"
const donut = (pct) => {
  const r = 52, c = 2 * Math.PI * r;
  return `<svg width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="${r}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="18"/><circle cx="75" cy="75" r="${r}" fill="none" stroke="#fff" stroke-width="18" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 75 75)"/><text x="75" y="84" text-anchor="middle" font-size="27" font-weight="700" fill="#fff">${Math.round(pct * 100)}%</text></svg>`;
};

// ---------- html ----------
const css = `
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-Regular.ttf")});font-weight:400}
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-Medium.ttf")});font-weight:500}
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-SemiBold.ttf")});font-weight:600}
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-Bold.ttf")});font-weight:700}
@page{size:A4 landscape;margin:0}
:root{--g:#02594d;--g2:#0a7a69;--g3:#e3f1ee;--ink:#17262a;--mut:#5d6d6b;--line:#dde5e3;--bg:#f5f8f7}
*{box-sizing:border-box}
body{font-family:Plex,sans-serif;color:var(--ink);margin:0;font-size:10pt;line-height:1.6}
svg text{font-family:Plex,sans-serif}
h1,h2,h3,p{margin:0}
.ic{flex:none;display:block}
.page{width:297mm;height:210mm;padding:15mm 17mm 14mm;position:relative;page-break-after:always;overflow:hidden}
.page:last-child{page-break-after:auto}
.foot{position:absolute;bottom:7mm;left:17mm;right:17mm;display:flex;justify-content:space-between;font-size:7.5pt;color:#8c9a98}
/* cover */
.cover{padding:0;display:grid;grid-template-columns:1.12fr 1fr}
.cover .main{padding:20mm 18mm 14mm;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:2.5mm;color:var(--g);font-weight:700;font-size:11pt}
.brand i{width:7mm;height:7mm;border-radius:2mm;background:var(--g);display:inline-block}
.cover h1{font-size:38pt;line-height:1.15;color:var(--g);margin-top:18mm}
.cover .tag{font-size:15pt;font-weight:500;margin-top:4mm;line-height:1.5}
.cover .lead{font-size:10.5pt;color:var(--mut);margin-top:6mm;line-height:1.75}
.cstats{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-top:9mm}
.cstats div{border-top:3px solid var(--g);padding-top:2.5mm}
.cstats b{display:block;font-size:19pt;color:var(--g);line-height:1.2}
.cstats span{font-size:8.8pt;color:var(--mut);line-height:1.45;display:block}
.cover .date{margin-top:auto;color:var(--mut);font-size:9.5pt}
.cover .side{background:var(--g);padding:16mm 12mm 12mm;display:flex;flex-direction:column;justify-content:center;gap:4mm;position:relative;overflow:hidden}
.cover .side::before{content:"";position:absolute;width:150mm;height:150mm;border-radius:50%;background:rgba(255,255,255,.05);top:-60mm;left:-50mm}
.cover .side .win{border:0}
.cover .side .cap{color:#bfe0d9;font-size:9pt;font-weight:500;position:relative}
/* window mockups */
.win{background:#fff;border:1px solid #cfd9d7;border-bottom-width:2px;border-bottom-color:#bccac7;border-radius:3mm;overflow:hidden;font-size:8pt;line-height:1.5;position:relative}
.wbar{display:flex;align-items:center;justify-content:space-between;padding:2.2mm 3.5mm;border-bottom:1px solid var(--line);background:#fafcfb}
.wbar b{display:flex;align-items:center;gap:1.5mm;color:var(--g);font-size:8.8pt}
.brandmini{font-size:7pt;color:#9aa7a5;font-weight:600}
.wbody{padding:3.5mm}
.hello{font-weight:700;font-size:10.5pt}
.hello small{display:block;font-weight:400;font-size:8pt;color:var(--mut)}
.stats3{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm;margin:3mm 0}
.stats3 div{background:var(--bg);border-radius:2mm;padding:2mm 2.5mm}
.stats3 b{display:block;font-size:14pt;color:var(--g);line-height:1.2}
.stats3 span{font-size:7.2pt;color:var(--mut)}
.row{display:flex;align-items:center;gap:2.5mm;padding:1.9mm 0;border-top:1px solid #edf1f0}
.ri{flex:none;width:7mm;height:7mm;border-radius:2mm;background:var(--g3);color:var(--g);display:flex;align-items:center;justify-content:center}
.rt{flex:1;min-width:0}
.rt b{display:block;font-size:8.3pt;font-weight:600}
.rt small{display:block;font-size:7.2pt;color:var(--mut)}
.chip{flex:none;font-size:6.8pt;font-weight:600;border-radius:1.5mm;padding:.2mm 1.8mm;white-space:nowrap}
.c-g{background:var(--g3);color:var(--g)}.c-a{background:#fbeec4;color:#7a5a00}.c-r{background:#fbdede;color:#9a2323}.c-n{background:#eceeee;color:#56605f}
.file{display:flex;gap:2.5mm;align-items:center;background:var(--bg);border-radius:2mm;padding:2.5mm;color:var(--g)}
.file b{display:block;color:var(--ink);font-size:8.6pt}
.file small{color:var(--mut);font-size:7.2pt}
.facts{display:grid;grid-template-columns:1fr 1fr;gap:2mm;margin:3mm 0}
.facts div{border:1px solid var(--line);border-radius:2mm;padding:1.5mm 2.5mm}
.facts span{display:block;font-size:7pt;color:var(--mut)}
.facts b{font-size:10pt;color:var(--g)}
.lbl{font-size:7.5pt;font-weight:700;color:var(--mut);margin:3mm 0 1.5mm}
.flag{display:flex;gap:2mm;align-items:flex-start;font-size:8pt;padding:1mm 0}
.d{flex:none;width:2.2mm;height:2.2mm;border-radius:50%;margin-top:1.6mm}
.d.r{background:#c83b3b}.d.a{background:#d9a000}
.meter{height:2.4mm;border-radius:2mm;background:#e5ecea;overflow:hidden;margin-top:1mm}
.meter i{display:block;height:100%;background:var(--g);border-radius:2mm}
.mcap{display:flex;justify-content:space-between;font-size:7.2pt;color:var(--mut);margin-top:1mm}
.mcap span:first-child{font-weight:700;color:var(--g)}
.amount{background:var(--bg);border-radius:2mm;padding:2.5mm 3mm}
.amount small{display:block;font-size:7.2pt;color:var(--mut)}
.amount b{display:block;font-size:15pt;color:var(--g);line-height:1.3}
.amount b em{font-style:normal;font-size:9pt}
.amount > span{font-size:7.3pt;color:var(--mut)}
.vsteps{margin:3.5mm 0 2mm;position:relative}
.vs{display:flex;gap:2.5mm;align-items:flex-start;padding-bottom:2.6mm;position:relative}
.vs::before{content:"";position:absolute;right:2.1mm;top:4.5mm;bottom:0;width:1.4px;background:#d5dfdd}
.vs:last-child::before{display:none}
.vs i{flex:none;width:4.4mm;height:4.4mm;border-radius:50%;border:1.6px solid #c4d0ce;background:#fff;display:flex;align-items:center;justify-content:center;color:#fff;position:relative;z-index:1}
.vs.s2 i{background:var(--g);border-color:var(--g)}
.vs.s1 i{border-color:var(--g);outline:1.1mm solid var(--g3)}
.vs b{display:block;font-size:8.3pt;font-weight:600}
.vs.s0 b{color:#8c9a98;font-weight:500}
.vs small{font-size:7pt;color:var(--mut)}
.vs.s1 small{color:var(--g);font-weight:600}
.ret{display:flex;gap:2mm;align-items:flex-start;font-size:7.4pt;color:#7a5a00;background:#fdf6df;border-radius:2mm;padding:2mm 2.5mm}
.ret .ic{margin-top:.6mm}
.cal{display:flex;gap:3mm;align-items:center;padding:1.7mm 0;border-bottom:1px solid #edf1f0}
.cal .date{flex:none;width:11mm;text-align:center;border-radius:2mm;padding:.8mm 0;line-height:1.15}
.cal .date b{display:block;font-size:11pt}
.cal .date small{font-size:6.3pt}
.cal > div:last-child b{display:block;font-size:8.3pt}
.cal > div:last-child small{font-size:7.2pt;color:var(--mut)}
.channels{display:flex;gap:1.5mm;flex-wrap:wrap}
.channels span{display:flex;align-items:center;gap:1mm;font-size:7.2pt;border:1px solid var(--line);border-radius:5mm;padding:.5mm 2mm;color:var(--g)}
.chat{margin-top:3mm;display:flex;flex-direction:column;gap:1.5mm}
.chat div{max-width:85%;font-size:7.6pt;border-radius:2.5mm;padding:1.6mm 2.5mm}
.chat .q{align-self:flex-start;background:var(--g);color:#fff}
.chat .a{align-self:flex-end;background:var(--bg)}
.btns{display:flex;gap:2mm;margin-top:3mm}
.btn{font-size:7.6pt;font-weight:600;background:var(--g);color:#fff;border-radius:5mm;padding:1mm 3.5mm}
.btn.o{background:#fff;color:var(--g);border:1px solid var(--g)}
/* section header */
.sec{display:flex;align-items:flex-start;gap:5mm;margin-bottom:8mm}
.sec .no{font-size:11pt;font-weight:700;color:#fff;background:var(--g);border-radius:2mm;padding:1mm 2.6mm;margin-top:1.5mm}
.sec h2{font-size:21pt;color:var(--g);line-height:1.3}
.sec p{color:var(--mut);font-size:11pt;margin-top:1mm;max-width:225mm}
/* pains */
.pains{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}
.pain{background:var(--bg);border-radius:3mm;padding:6mm 6mm 5mm}
.pain .ib{width:10mm;height:10mm;border-radius:2.5mm;background:#fff;color:var(--g);display:flex;align-items:center;justify-content:center;margin-bottom:3.5mm;border:1px solid var(--line)}
.pain h3{font-size:12pt;margin-bottom:1.5mm}
.pain p{font-size:9.8pt;color:#3d4c4b}
.band{margin-top:8mm;border-inline-start:3px solid var(--g);padding:1mm 5mm;font-size:11pt}
.band b{color:var(--g)}
/* before/after */
.ba{display:grid;grid-template-columns:1fr 14mm 1fr;align-items:stretch}
.bap{border-radius:3mm;padding:5mm 6mm 3mm;display:flex;flex-direction:column}
.bap.b{background:#fdfaf3;border:1px solid #f0e2c4}
.bap.a{background:var(--bg);border:1px solid var(--line)}
.bap h3{font-size:13pt;display:flex;align-items:center;gap:2mm}
.bap.b h3{color:#8a5a00}.bap.a h3{color:var(--g)}
.bap p{font-size:9.3pt;color:var(--mut);margin-top:1mm}
.bamid{display:flex;align-items:center;justify-content:center;color:var(--g)}
/* pillars */
.pillars{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm}
.pillar{border:1px solid var(--line);border-radius:3mm;padding:7mm 7mm 6mm;border-top:4px solid var(--g)}
.pillar .top{display:flex;align-items:center;justify-content:space-between;color:var(--g)}
.pillar .when{font-size:8.5pt;font-weight:600;background:var(--g3);color:var(--g);border-radius:1.5mm;padding:.5mm 2.5mm}
.pillar h3{font-size:15pt;margin:4mm 0 3mm}
.pillar ul{list-style:none;padding:0;margin:0}
.pillar li{display:flex;gap:2.5mm;padding:2mm 0;border-top:1px solid var(--line);font-size:10.3pt}
.pillar li .ic{color:var(--g2);margin-top:1mm}
.oneline{font-size:13pt;font-weight:500;background:var(--bg);border-radius:3mm;padding:5mm 7mm;margin-bottom:8mm;line-height:1.7}
.oneline b{color:var(--g)}
/* screens page */
.screens{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm;align-items:start}
.scr h3{font-size:11.5pt;color:var(--g);margin-top:4mm}
.scr p{font-size:9pt;color:#3d4c4b}
.concept{display:inline-block;font-size:8pt;font-weight:600;color:var(--g);background:var(--g3);border-radius:1.5mm;padding:.3mm 2.5mm;margin-inline-start:2mm;vertical-align:middle}
/* two sides */
.sides{display:grid;grid-template-columns:auto 16mm 1fr;align-items:center}
.side-l h3,.side-r h3{font-size:11pt;margin-bottom:2.5mm;display:flex;align-items:center;gap:2mm}
.side-l h3{color:var(--ink)}.side-r h3{color:var(--g)}
.tagreal{font-size:7.5pt;font-weight:600;color:#fff;background:var(--ink);border-radius:1.5mm;padding:.2mm 2mm}
.shot{overflow:hidden;border-radius:3mm;border:1px solid #cfd9d7;border-bottom-width:2px;border-bottom-color:#bccac7;direction:ltr}
.shot img{display:block}
.sync{display:flex;flex-direction:column;align-items:center;gap:2mm;color:var(--g)}
.sync .ic{background:var(--g3);border-radius:50%;padding:2mm;box-sizing:content-box}
.flow3{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm;margin-top:8mm}
.flow3 div{display:flex;gap:2.5mm;font-size:9.6pt}
.flow3 .ic{color:var(--g2);margin-top:.8mm}
/* edge */
.cols2{display:grid;grid-template-columns:1.1fr 1fr;gap:9mm}
.cycle{background:var(--bg);border-radius:3mm;padding:6mm 7mm}
.cycle h3,.alone h3{font-size:12.5pt;color:var(--g);margin-bottom:3mm}
.cycle ol{margin:0;padding:0;list-style:none;counter-reset:c}
.cycle li{counter-increment:c;display:flex;gap:3mm;padding:1.6mm 0;font-size:10.2pt}
.cycle li::before{content:counter(c);flex:none;width:6mm;height:6mm;border-radius:50%;background:var(--g);color:#fff;font-size:8.5pt;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:.6mm}
.alone{border:1px solid var(--line);border-radius:3mm;padding:6mm 7mm}
.alone p{font-size:10.2pt;color:#3d4c4b;margin-bottom:2.5mm}
/* journey */
.journey{display:grid;grid-template-columns:repeat(5,1fr);gap:0}
.stage{padding:0 3.5mm;border-inline-start:1px solid var(--line)}
.stage:first-child{border-inline-start:0;padding-inline-start:0}
.stage .head{display:flex;align-items:center;gap:2.5mm;color:var(--g);margin-bottom:2mm}
.stage .n{font-size:8.5pt;font-weight:700;color:var(--mut)}
.stage h3{font-size:12pt;min-height:12mm;line-height:1.4}
.bar{height:2.2mm;border-radius:2mm;background:#cfdcd9;margin:2mm 0 4mm}
.bar.on{background:var(--g)}
.stage ul{list-style:none;margin:0;padding:0}
.stage li{font-size:9.6pt;padding:1.6mm 0;border-bottom:1px dotted var(--line);display:flex;gap:2mm;align-items:flex-start}
.dot{flex:none;width:2.2mm;height:2.2mm;border-radius:50%;margin-top:2mm;background:#c3cecc}
.dot.on{background:var(--g)}
.key{display:flex;gap:7mm;margin-top:9mm;font-size:9.3pt;color:var(--mut);align-items:center}
.key span{display:flex;align-items:center;gap:2mm}
.callout{margin-top:6mm;background:var(--g3);border-radius:3mm;padding:4.5mm 6mm;font-size:10.5pt}
.callout b{color:var(--g)}
/* features */
.phasebar{display:flex;align-items:center;gap:4mm;margin:-3mm 0 6mm}
.pbar{flex:1;display:flex;height:7mm;border-radius:1.5mm;overflow:hidden;font-size:8.5pt;font-weight:600}
.pbar div{display:flex;align-items:center;justify-content:center;white-space:nowrap}
.pbar .ph2{background:#f3d98a;color:#5c4300}.pbar .ph3{background:#d9dedd;color:#3f4847}
.fgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm;align-items:start}
.fcol{display:flex;flex-direction:column;gap:6mm}
.fg{border:1px solid var(--line);border-radius:3mm;padding:4mm 5mm 3mm}
.fg .h{display:flex;align-items:center;gap:2.5mm;color:var(--g);border-bottom:1px solid var(--line);padding-bottom:2.5mm;margin-bottom:1mm}
.fg .h h3{font-size:11.5pt;flex:1}
.fg .h em{font-style:normal;font-size:8.5pt;color:var(--mut)}
.fi{display:flex;justify-content:space-between;align-items:center;gap:2mm;font-size:9.2pt;padding:1.15mm 0}
.badge{flex:none;font-size:7.3pt;font-weight:600;border-radius:1.5mm;padding:0 1.8mm;white-space:nowrap}
.ph1{background:var(--g);color:#fff}.ph2{background:#fbeec4;color:#7a5a00}.ph3{background:#eceeee;color:#56605f}
/* trust */
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:5mm;margin-bottom:9mm}
.step{background:var(--bg);border-radius:3mm;padding:5mm}
.step b{display:block;color:var(--g);font-size:20pt;line-height:1;margin-bottom:2mm}
.step h3{font-size:11pt;margin-bottom:1mm}
.step p{font-size:9.5pt;color:#3d4c4b}
.trust{display:grid;grid-template-columns:repeat(5,1fr);gap:5mm}
.tr{border-top:3px solid var(--g);padding-top:3.5mm}
.tr .ic{color:var(--g);margin-bottom:2mm}
.tr h3{font-size:10.8pt;margin-bottom:1mm}
.tr p{font-size:9.3pt;color:#3d4c4b}
.subh{font-size:12.5pt;color:var(--g);margin:0 0 4mm}
/* existing */
.ex{display:grid;grid-template-columns:1fr 2.1fr;gap:10mm}
.big{background:var(--g);color:#fff;border-radius:3mm;padding:8mm 8mm;display:flex;flex-direction:column;align-items:center;text-align:center;gap:3mm}
.big h3{font-size:14pt}
.big p{font-size:10.5pt;color:#dcefeb;line-height:1.7}
.exl{display:grid;grid-template-columns:1fr 1fr;gap:4mm 7mm;align-content:start}
.exi{display:flex;gap:3mm}
.exi .ic{color:var(--g2);margin-top:1mm}
.exi h3{font-size:11pt}
.exi p{font-size:9.5pt;color:#3d4c4b}
/* revenue */
.rev{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}
.tier{border:1px solid var(--line);border-radius:3mm;padding:6mm}
.tier.mid{border:2px solid var(--g)}
.tier .ti{width:11mm;height:11mm;border-radius:2.5mm;background:var(--g3);color:var(--g);display:flex;align-items:center;justify-content:center;margin-bottom:3mm}
.tier .sc{display:flex;gap:1mm;margin-bottom:3mm}
.tier .sc i{width:5mm;height:1.6mm;border-radius:1mm;background:#dfe6e4}
.tier .sc i.on{background:var(--g)}
.tier small{font-size:8.5pt;color:var(--mut);font-weight:600}
.tier h3{font-size:15pt;color:var(--g);margin:1mm 0 2mm}
.tier p{font-size:9.8pt;color:#3d4c4b}
.streams{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm;margin-top:8mm}
.stream{display:flex;gap:3mm}
.stream .ib{flex:none;width:10mm;height:10mm;border-radius:2.5mm;background:var(--g3);color:var(--g);display:flex;align-items:center;justify-content:center}
.stream h3{font-size:11pt}
.stream p{font-size:9.5pt;color:#3d4c4b}
.note{font-size:8.8pt;color:var(--mut);margin-top:7mm}
`;

const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${css}</style></head><body>

<section class="page cover">
  <div class="main">
    <div class="brand"><i></i>تنفيذ</div>
    <h1>منصة المقاولين</h1>
    <p class="tag">مكان واحد يدير فيه المقاول منافساته وعقوده مع كل الجهات الحكومية، من قراءة الكراسة حتى إقفال العقد.</p>
    <p class="lead">تستخدم الجهات الحكومية تنفيذ لإدارة منافساتها وعقودها. منصة المقاولين هي الطرف المقابل: كل ما تطلبه الجهة من المقاول يصل إليه في صندوق واحد، ويرد عليه من المكان نفسه، ومعه أدوات تساعده على الفوز بالمنافسات وإدارة منشأته.</p>
    <div class="cstats">
      <div><b>5</b><span>مراحل من رحلة المقاول، من المنافسة حتى الإقفال</span></div>
      <div><b>${allFeatures.length}</b><span>خاصية في ${GROUPS.length} مجموعات</span></div>
      <div><b>75%</b><span>من الخصائص لها أساس يعمل اليوم في تنفيذ</span></div>
    </div>
    <p class="date">${today}</p>
  </div>
  <div class="side">
    <span class="cap">تصور أولي للواجهة</span>
    ${inboxMock}
  </div>
</section>

${page(1.2, `
  ${sec("التحدي اليومي للمقاول", "شركة المقاولات تعمل مع جهات حكومية كثيرة في الوقت نفسه، ولكل جهة طريقتها.")}
  <div class="pains">
    ${PAINS.map(([ic, h, p]) => `<div class="pain"><div class="ib">${icon(ic, 21)}</div><h3>${h}</h3><p>${p}</p></div>`).join("")}
  </div>
  <p class="band">والجهة الحكومية تعاني من الجهة الأخرى للمشكلة نفسها: <b>ردود متأخرة، ومستندات ناقصة، ومتابعة بالهاتف.</b></p>`)}

${page(1.12, `
  ${sec("قبل وبعد", "كل خط في الرسم طريق قد يضيع فيه طلب أو مستند أو موعد.")}
  <div class="ba">
    <div class="bap b"><h3>${icon("shuffle", 20)}اليوم</h3><p>كل جهة بقناة مختلفة، والمقاول يجمع بنفسه.</p>${before}</div>
    <div class="bamid">${icon("arrow-left", 30, 2)}</div>
    <div class="bap a"><h3>${icon("inbox", 20)}مع منصة المقاولين</h3><p>كل الجهات تصل إلى مكان واحد، والمقاول يرد من مكان واحد.</p>${after}</div>
  </div>`)}

${page(1.07, `
  ${sec("الحل", "منصة واحدة تخدم المقاول في الأوقات الثلاثة التي تهمه.")}
  <p class="oneline">كل جهة تستخدم تنفيذ تصل طلباتها إلى المقاول مباشرة في منصته، <b>وكل رد منه يصل إلى الجهة في مكانه الصحيح</b>، بدل البريد والورق والاتصالات.</p>
  <div class="pillars">
    ${PILLARS.map(([ic, h, when, items]) => `<div class="pillar"><div class="top">${icon(ic, 26)}<span class="when">${when}</span></div><h3>${h}</h3><ul>${items.map((t) => `<li>${icon("circle-check", 15, 2)}<span>${t}</span></li>`).join("")}</ul></div>`).join("")}
  </div>`)}

${page(1.08, `
  ${sec(`شكل المنصة<span class="concept">تصور أولي</span>`, "ثلاث شاشات من يوم المقاول: قبل التقديم، وأثناء التنفيذ، وكل يوم.")}
  <div class="screens">
    <div class="scr">${bookletMock}<h3>تحليل الكراسة</h3><p>يرفع المقاول الكراسة فيرى أهم أرقامها والبنود التي تحتاج انتباهه، وما ينقص عرضه قبل التقديم.</p></div>
    <div class="scr">${claimMock}<h3>المستخلص من الإعداد حتى الصرف</h3><p>يعرف في أي مرحلة مستخلصه الآن، ولماذا رجع إن رجع، فيعالج الملاحظة في اليوم نفسه.</p></div>
    <div class="scr">${calMock}<h3>المواعيد والمساعد الذكي</h3><p>كل موعد يصله تنبيه قبله بوقت كافٍ، ويسأل المساعد عن أي عقد أو مستخلص فيجيبه.</p></div>
  </div>`)}

${page(1.1, `
  ${sec("الطرفان على العقد نفسه", "ما تسجّله الجهة في تنفيذ يظهر للمقاول في منصته، وما يرسله المقاول يصل للجهة في مكانه.")}
  <div class="sides">
    <div class="side-l"><h3>${icon("landmark", 17)}ما تراه الجهة في تنفيذ<span class="tagreal">من النظام الفعلي</span></h3>${shotBox("promo-contract-orders.jpg", 138)}</div>
    <div class="sync">${icon("arrow-left-right", 22, 2)}</div>
    <div class="side-r"><h3>${icon("hard-hat", 17)}ما يراه المقاول في منصته<span class="concept">تصور أولي</span></h3>${contractorSide}</div>
  </div>
  <div class="flow3">
    <div>${icon("circle-check", 16, 2)}<span>تعتمد الجهة أمر التغيير، فيظهر للمقاول فورًا بمدته الجديدة.</span></div>
    <div>${icon("circle-check", 16, 2)}<span>يرسل المقاول المستخلص، فيدخل مراجعة الجهة مع مستنداته.</span></div>
    <div>${icon("circle-check", 16, 2)}<span>كل خطوة مسجلة عند الطرفين باسم صاحبها ووقتها.</span></div>
  </div>`)}

${page(1.12, `
  ${sec("ما يميز المنصة: الطرف الآخر يستخدم تنفيذ", "المنصات الأخرى تعطي المقاول أدوات. منصة المقاولين تعطيه أدوات، ومعها خط مباشر مع الجهات التي يعمل لها.")}
  <div class="cols2">
    <div class="cycle">
      <h3>كل طرف يكبّر الآخر</h3>
      <ol>
        <li>كل جهة تبدأ استخدام تنفيذ ترسل لمقاوليها طلبات تصل عبر المنصة.</li>
        <li>المقاول يرى الفائدة من أول طلب، فيجمع عقوده مع كل الجهات في مكان واحد.</li>
        <li>ردود المقاولين تصبح أسرع وأكمل، فتزيد قيمة تنفيذ عند الجهات.</li>
        <li>ويصبح وجود المقاولين على المنصة سببًا إضافيًا لجهات جديدة لاختيار تنفيذ.</li>
      </ol>
    </div>
    <div class="alone">
      <h3>ومفيدة وحدها أيضًا</h3>
      <p>تحليل الكراسات، والتسعير، ووثائق المنشأة، والتقويم، والمساعد الذكي تعمل للمقاول مع أي جهة، حتى لو لم تكن تستخدم تنفيذ.</p>
      <p>والمقاول الذي لم يشترك بعد لا يُحرم: يستمر في استلام طلبات الجهات عبر روابط بسيطة، وهذا أول باب يدخل منه إلى المنصة.</p>
    </div>
  </div>`)}

${page(1.18, `
  ${sec("رحلة المقاول من المنافسة إلى إقفال العقد", "ما تقدمه المنصة في كل مرحلة.")}
  <div class="journey">
    ${JOURNEY.map(([h, ic, items], i) => `<div class="stage"><div class="head">${icon(ic, 22)}<span class="n">${i + 1}</span></div><h3>${h}</h3><div class="bar${i >= 2 ? " on" : ""}"></div><ul>${items.map(([t, on]) => `<li><i class="dot${on ? " on" : ""}"></i><span>${t}</span></li>`).join("")}</ul></div>`).join("")}
  </div>
  <div class="key"><span><i class="dot on" style="margin:0"></i>يصل من الجهة مباشرة عند ربطها بتنفيذ</span><span><i class="dot" style="margin:0"></i>أداة للمقاول تعمل مع أي جهة</span></div>
  <p class="callout">من لحظة الترسية فصاعدًا، <b>كل ما يحدث بين المقاول والجهة يمر عبر المنصة</b>، وهذه هي المرحلة الأطول في عمر العقد، والأكثر تكرارًا كل شهر.</p>`)}

${page(0.97, `
  ${sec("الخصائص", `${allFeatures.length} خاصية في ${GROUPS.length} مجموعات، مقسمة على ثلاث مراحل إطلاق.`)}
  <div class="phasebar">
    <div class="pbar">${[1, 2, 3].map((n) => `<div class="${PH[n][0]}" style="flex:${phaseCount(n)}">${PH[n][1]} · ${phaseCount(n)}</div>`).join("")}</div>
  </div>
  <div class="fgrid">
    ${[[0, 1], [2], [3, 4]].map((col) => `<div class="fcol">${col.map((gi) => {
      const [h, ic, items] = GROUPS[gi];
      return `<div class="fg"><div class="h">${icon(ic, 18)}<h3>${h}</h3><em>${items.length}</em></div>${items.map(([t, p]) => `<div class="fi"><span>${t}</span><span class="badge ${PH[p][0]}">${PH[p][1]}</span></div>`).join("")}</div>`;
    }).join("")}</div>`).join("")}
  </div>`)}

${page(1.25, `
  ${sec("كيف يعمل الربط مع الجهة، ولماذا تثق به", "")}
  <h3 class="subh">أربع خطوات</h3>
  <div class="steps">
    <div class="step"><b>1</b><h3>الجهة تدعو المقاول</h3><p>من صفحة العقد في تنفيذ، بالرقم الموحد للمنشأة.</p></div>
    <div class="step"><b>2</b><h3>المقاول يقبل</h3><p>فيظهر العقد في صندوقه مع كل عقوده الأخرى.</p></div>
    <div class="step"><b>3</b><h3>الطلبات تصل تلقائيًا</h3><p>مستخلص، خطاب، ملاحظة، شهادة، تقرير، كل واحد في مكانه.</p></div>
    <div class="step"><b>4</b><h3>كل رد مسجّل</h3><p>يصل للجهة باسم مرسله ووقته، ويُحفظ عند الطرفين.</p></div>
  </div>
  <h3 class="subh">ضمانات للجهة وللمقاول</h3>
  <div class="trust">
    ${TRUST.map(([ic, h, p]) => `<div class="tr">${icon(ic, 22)}<h3>${h}</h3><p>${p}</p></div>`).join("")}
  </div>`)}

${page(1.22, `
  ${sec("نموذج الإيراد المقترح", "اشتراك سنوي تدفعه منشأة المقاولات حسب حجمها.")}
  <div class="rev">
    <div class="tier"><div class="ti">${icon("user", 22)}</div><div class="sc"><i class="on"></i><i></i><i></i></div><small>الباقة الأولى</small><h3>منشأة صغيرة</h3><p>المالك ومستخدمان، وعدد محدود من العقود القائمة وتحليلات الكراسات شهريًا. مناسبة لمقاول يعمل مع جهة أو جهتين.</p></div>
    <div class="tier mid"><div class="ti">${icon("users", 22)}</div><div class="sc"><i class="on"></i><i class="on"></i><i></i></div><small>الباقة الثانية</small><h3>منشأة متوسطة</h3><p>فريق كامل بصلاحيات (عقود، تسعير، محاسبة، موقع)، وعقود أكثر، والمساعد الذكي على واتساب، والتدفق النقدي.</p></div>
    <div class="tier"><div class="ti">${icon("building-2", 22)}</div><div class="sc"><i class="on"></i><i class="on"></i><i class="on"></i></div><small>الباقة الثالثة</small><h3>منشأة كبيرة</h3><p>مستخدمون بلا حد، وأكثر من فرع، ولوحة إدارة لكل المشاريع، ودعم مخصص.</p></div>
  </div>
  <div class="streams">
    <div class="stream"><div class="ib">${icon("file-search", 20)}</div><div><h3>استخدام إضافي</h3><p>تحليل كراسات وتسعير فوق حد الباقة، بسعر لكل كراسة.</p></div></div>
    <div class="stream"><div class="ib">${icon("repeat", 20)}</div><div><h3>إيراد متكرر</h3><p>العقد الحكومي يمتد شهورًا أو سنوات، والمقاول يستخدم المنصة كل شهر طوال مدته.</p></div></div>
    <div class="stream"><div class="ib">${icon("landmark", 20)}</div><div><h3>قيمة لتنفيذ</h3><p>كل جهة ترى مقاوليها يردون أسرع، فيصبح بيع تنفيذ وتجديده أسهل.</p></div></div>
  </div>
  <p class="note">الأسعار تُحدَّد بعد تجربة الإطلاق الأول مع مجموعة من المقاولين.</p>`)}
</body></html>`;

const out = path.join(here, "contractor-platform-ar.pdf");
const htmlPath = path.join(here, "contractor-platform-ar.html");
fs.writeFileSync(htmlPath, html);
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new", args: ["--allow-file-access-from-files"] });
const pg = await browser.newPage();
await pg.goto("file://" + htmlPath, { waitUntil: "networkidle0" });
await pg.evaluateHandle("document.fonts.ready");
// warn if any page's content runs into its footer
const overflow = await pg.$$eval("section.page", (secs) => secs.map((s, i) => {
  const inner = s.querySelector(".in");
  const foot = s.querySelector(".foot");
  if (!inner || !foot) return null;
  const last = [...inner.querySelectorAll("*")].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
  return last > foot.getBoundingClientRect().top - 4 ? i + 1 : null;
}).filter(Boolean));
if (overflow.length) console.warn("content reaches the footer on page(s):", overflow.join(", "));
await pg.pdf({ path: out, format: "A4", landscape: true, printBackground: true, preferCSSPageSize: true });
await browser.close();
fs.unlinkSync(htmlPath);
console.log(out);
