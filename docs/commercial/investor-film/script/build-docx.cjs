// Word version of the diacritised narration script of the final film.
const fs = require("fs");
const { Document, Packer, Paragraph, TextRun, ImageRun, AlignmentType, BorderStyle, Footer, PageNumber } = require("docx");

const VO = Object.fromEntries(JSON.parse(fs.readFileSync("/Users/kareem.adel.zayed/vedio-editor/motion-studio/src/tanfeeth/govfeat.script.json", "utf8")).map((x) => [x.id, x.text]));
const logo = fs.readFileSync("/Users/kareem.adel.zayed/tanfeth/docs/commercial/email-signature/tanfeeth-logo.png");
const FONT = "Arial";
const GREEN = "00665E", LEAF = "337349", MUTED = "586564", INK = "111A1B";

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

const run = (text, o = {}) => new TextRun({ text, rightToLeft: true, font: { ascii: FONT, hAnsi: FONT, cs: FONT }, size: o.size || 22, sizeComplexScript: o.size || 22, bold: o.bold, boldComplexScript: o.bold, color: o.color || INK });
const para = (children, o = {}) => new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, children, spacing: { before: o.before || 0, after: o.after || 0, line: o.line || 276 }, keepNext: o.keepNext, keepLines: true, border: o.border, shading: o.shading });

const out = [];
out.push(new Paragraph({ alignment: AlignmentType.LEFT, children: [new ImageRun({ type: "png", data: logo, transformation: { width: 150, height: 45 } })], spacing: { after: 120 } }));
out.push(para([run("سكربت الفيلم التعريفي", { size: 44, bold: true, color: GREEN })], { after: 80 }));
out.push(para([run("تنفيذ · منصة المنافسات والعقود الحكومية · المدة ٣:١٥ · ٢١ جملة", { size: 21, color: MUTED })], { after: 200, border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: GREEN, space: 8 } } }));
out.push(para([run("التعليق باللهجة السعودية المهنية، مكتوب بالتشكيل كما سُجِّل بصوت المعلّق، والمكتوب على الشاشة تحت كل جملة.", { size: 20, color: "004F49" })], { before: 160, after: 240, shading: { type: "clear", color: "auto", fill: "E6F0EB" } }));

let k = 0;
for (const p of PARTS) {
  out.push(para([run(`${p.n}  ${p.title}`, { size: 32, bold: true, color: INK })], { before: 360, after: 160, keepNext: true }));
  for (const r of p.rows) {
    k++;
    out.push(para([run(`${k}   `, { size: 18, bold: true, color: MUTED }), run(r.shot, { size: 20, bold: true, color: LEAF })], { before: 120, after: 60, keepNext: true }));
    out.push(para([run(VO[r.id], { size: 30 })], { after: r.screen ? 60 : 140, line: 420, keepNext: !!r.screen, border: r.screen ? undefined : { bottom: { style: BorderStyle.SINGLE, size: 4, color: "E1E5E3", space: 8 } } }));
    if (r.screen) out.push(para([run("على الشاشة:  ", { size: 19, bold: true, color: INK }), run(r.screen, { size: 19, color: MUTED })], { after: 140, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "E1E5E3", space: 8 } } }));
  }
}
out.push(para([run("تنفيذ® علامة تجارية مسجّلة.", { size: 18, color: MUTED })], { before: 240 }));

const doc = new Document({
  creator: "Tanfeeth",
  title: "سكربت الفيلم التعريفي — تنفيذ",
  styles: { default: { document: { run: { font: FONT, size: 22 } } } },
  sections: [{
    properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } }, bidi: true },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES], size: 16, color: "888888" })] })] }) },
    children: out,
  }],
});
Packer.toBuffer(doc).then((b) => fs.writeFileSync("/Users/kareem.adel.zayed/tanfeth/docs/commercial/investor-film/out/tanfeeth-final-script-ar.docx", b));
