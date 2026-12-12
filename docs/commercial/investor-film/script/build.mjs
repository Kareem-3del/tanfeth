// Builds the diacritised narration script of the final film as an A4 PDF.
// Source of truth for the narration: motion-studio/src/tanfeeth/govfeat.script.json (the exact recorded text).
import puppeteer from "/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js";
import { readFileSync } from "node:fs";

const F = "/Users/kareem.adel.zayed/tanfeth/docs/commercial/fonts";
const b64 = (p) => readFileSync(p).toString("base64");
const VO = Object.fromEntries(JSON.parse(readFileSync("/Users/kareem.adel.zayed/vedio-editor/motion-studio/src/tanfeeth/govfeat.script.json", "utf8")).map((x) => [x.id, x.text]));
const logo = b64("/Users/kareem.adel.zayed/tanfeth/docs/commercial/email-signature/tanfeeth-logo.png");

const PARTS = [
  { n: "١", title: "البداية — لماذا نحتاج «تنفيذ»", rows: [
    { id: "m00", shot: "متحف ← مركز ثقافي ← حي تراثي ← المسار الرياضي", screen: "الدولة تصرف على مشاريع… · تأدية الجهات لاختصاصها · التنمية · جودة حياة المواطن" },
    { id: "m01", shot: "بريد ← مكاتب", screen: "وقبل لا تبدأ… تضيع بين · البريد · الإدارات · الموظفين وتغيّرهم" },
    { id: "m02", shot: "خلفية داكنة", screen: "صرف بهالأهمية… · لازم يندار بطريقة حديثة · في منصة وحدة" },
    { id: "m03", shot: "خلفية داكنة", screen: "التحول الرقمي… توجّه دولة · والمطلوب من كل جهة ثلاثة أمور · الالتزام · الحوكمة · التحول الرقمي" },
  ]},
  { n: "٢", title: "رحلة المشروع في «تنفيذ»", rows: [
    { id: "t02", shot: "الخطة السنوية" }, { id: "t03", shot: "المشروع والكرّاسة" }, { id: "t04", shot: "الموافقات والطرح" },
    { id: "t05", shot: "العروض والتقييم" }, { id: "t06", shot: "الترسية" }, { id: "t07", shot: "تنفيذ العقود" },
    { id: "t09", shot: "أدوات العمل اليومي" }, { id: "t11", shot: "الحوكمة" }, { id: "t12", shot: "النظام الجديد" },
  ]},
  { n: "٣", title: "وش تكسب جهتكم", rows: [
    { id: "b03", shot: "١ · المتابعة", screen: "القيادة تتابع أول بأول" },
    { id: "b01", shot: "٢ · الوقت", screen: "مسار واحد من الطلب لين العقد" },
    { id: "b02", shot: "٣ · الالتزام", screen: "الأوقات محسوبة، والمخالفة تُرصد" },
    { id: "b04", shot: "٤ · كفاءة الإنفاق", screen: "أسعار الصفقات والعقود محفوظة" },
    { id: "b05", shot: "٥ · ذاكرة ما تروح", screen: "كل مشروع في ملف واحد" },
    { id: "b06", shot: "٦ · المنصة لجهتكم", screen: "نسخة خاصة، بهويتكم، داخل المملكة" },
  ]},
  { n: "٤", title: "الذكاء الاصطناعي", rows: [
    { id: "mai", shot: "الذكاء الاصطناعي في المنصة", screen: "تعبئة الكرّاسة · قراءة العروض · اقتراح الدرجات · مساعد تنفيذ · القرار دايم للإنسان" },
  ]},
  { n: "٥", title: "الختام", rows: [
    { id: "mend", shot: "الشعار", screen: "تنفيذ · صمام أمان لجهتكم · حوكمة أفضل · رقابة ذاتية · تميّز مؤسسي" },
  ]},
];

let k = 0;
const body = PARTS.map((p) => `
  <section>
    <div style="break-inside:avoid"><h2><span class="num">${p.n}</span>${p.title}</h2>
    ${p.rows.map((r, ri) => { k++; return `
      <div class="row">
        <div class="meta"><span class="k">${k}</span><span class="shot">${r.shot}</span></div>
        <p class="vo">${VO[r.id]}</p>
        ${r.screen ? `<p class="screen"><span>على الشاشة</span>${r.screen}</p>` : ""}
      </div>${ri === 0 ? "</div>" : ""}`; }).join("")}
  </section>`).join("");

const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:Plex;font-weight:400;src:url(data:font/ttf;base64,${b64(F + "/IBMPlexSansArabic-Regular.ttf")})}
@font-face{font-family:Plex;font-weight:500;src:url(data:font/ttf;base64,${b64(F + "/IBMPlexSansArabic-Medium.ttf")})}
@font-face{font-family:Plex;font-weight:700;src:url(data:font/ttf;base64,${b64(F + "/IBMPlexSansArabic-Bold.ttf")})}
@font-face{font-family:Alex;font-weight:800;src:url(data:font/ttf;base64,${b64(F + "/Alexandria-ExtraBold.ttf")})}
@page{size:A4;margin:18mm 16mm 18mm 16mm}
*{box-sizing:border-box;margin:0}
body{font-family:Plex;color:#111A1B;font-size:11pt}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #00665E;padding-bottom:10mm;margin-bottom:8mm}
header img{height:15mm}
h1{font-family:Alex;font-weight:800;font-size:24pt;color:#00665E}
.sub{color:#586564;font-size:10.5pt;margin-top:2mm}
.note{background:#E6F0EB;border-radius:3mm;padding:4mm 5mm;color:#004F49;font-size:10pt;margin-bottom:8mm;line-height:1.8}
section{break-inside:auto}h2{font-family:Alex;font-weight:800;font-size:15pt;color:#111A1B;margin:9mm 0 4mm;display:block;break-inside:avoid;break-after:avoid;page-break-after:avoid}
.num{display:inline-block;width:9mm;height:9mm;line-height:9mm;text-align:center;border-radius:50%;background:#00665E;color:#fff;font-size:12pt;margin-left:3mm;vertical-align:middle}
.row{border:1px solid #E1E5E3;border-radius:3mm;padding:4mm 5mm;margin-bottom:3.5mm;break-inside:avoid}
.meta{display:flex;align-items:center;gap:3mm;margin-bottom:2mm}
.k{color:#586564;font-weight:700;font-size:9pt}
.shot{font-weight:700;color:#337349;font-size:10pt}
.vo{font-size:15pt;line-height:2.15;font-weight:500}
.screen{margin-top:2.5mm;color:#586564;font-size:9.5pt;line-height:1.7}
.screen span{display:inline-block;background:#EEF0EE;border-radius:2mm;padding:0 2mm;margin-left:2mm;font-weight:700;color:#111A1B}
footer{margin-top:8mm;color:#586564;font-size:9pt}
</style></head><body>
<header><div><h1>سكربت الفيلم التعريفي</h1><div class="sub">تنفيذ · منصة المنافسات والعقود الحكومية · المدة ٣:١٥ · ٢١ جملة</div></div><img src="data:image/png;base64,${logo}"></header>
<div class="note">التعليق باللهجة السعودية المهنية، مكتوب بالتشكيل كما سُجِّل بصوت المعلّق، والمكتوب على الشاشة تحت كل جملة.</div>
${body}
<footer>تنفيذ® علامة تجارية مسجّلة.</footer>
</body></html>`;

const browser = await puppeteer.launch({ headless: true, executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: "/Users/kareem.adel.zayed/tanfeth/docs/commercial/investor-film/out/tanfeeth-final-script-ar.pdf", format: "A4", printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: '<div style="width:100%;text-align:center;font-size:8pt;color:#888"><span class="pageNumber"></span> / <span class="totalPages"></span></div>', margin: { top: "16mm", bottom: "18mm", left: "16mm", right: "16mm" } });
await browser.close();
