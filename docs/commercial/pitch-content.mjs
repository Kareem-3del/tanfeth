/**
 * محتوى العرض التقديمي (Pitch deck) لمنصة تنفيذ — عربي وإنجليزي.
 *
 * موجَّه لصاحب القرار في جهةٍ حكومية: المشكلة، ثم الحل، ثم الدليل، ثم الخطوة
 * التالية. كل ادعاءٍ هنا مبنيٌّ في المنصّة ومعروضٌ في `features-content.mjs`؛
 * والأرقام والتكاملات والأمان تُستورد منه لا تُكرَّر. ما لم يُبنَ بعدُ يُوسم
 * «ضمن خطة التكامل». الأسعار في عرض الباقات (`plans-content.mjs`) لا هنا.
 */

import { CLOSING, LIFECYCLE, PLATFORM, STATS, WHY } from "./features-content.mjs";
import { PLANS, POSITIONING } from "./plans-content.mjs";

export { CLOSING, PLATFORM, STATS };

export const COVER = {
  shot: "p:promo-dashboard",
  ar: {
    eyebrow: "منصة المنافسات والعقود الحكومية",
    title: "تنفيذ",
    headline: "من الخطة السنوية إلى إغلاق العقد… في مسارٍ واحد يحكمه النظام.",
    notes: "تنفيذ منصة واحدة تدير دورة المنافسات والعقود كاملة لجهة حكومية: من بند الخطة السنوية حتى استلام المشروع وإغلاق عقده، وكل خطوة فيها محكومة بالنظام وموثّقة.",
  },
  en: {
    eyebrow: "Government competitions & contracts platform",
    title: "Tanfeeth",
    headline: "From the annual plan to contract closeout — one path, governed by the law.",
    notes: "Tanfeeth runs a government entity's whole competition and contract lifecycle in one platform: from the annual plan item to project receipt and contract closeout, every step governed by the law and recorded.",
  },
};

export const PROBLEM = {
  ar: {
    kicker: "التحدي",
    title: "أعمال المنافسات موزّعة بين أدوات لا تتحدث معًا",
    pains: [
      ["إعادة إدخال لا تنتهي", "البيانات نفسها تُكتب في اعتماد والبريد وExcel والخطابات."],
      ["مهلٌ تُتابَع يدويًا", "مدد الاستفسارات والتوقف والتظلم على التقويم… وقد تفوت."],
      ["قرارٌ بلا أثر", "من اعتمد؟ ومتى؟ وعلى أي سند؟ الإجابة متفرقة أو غائبة."],
      ["نظامٌ جديد", "نظام 1448 يغيّر الإجراءات، والمنافسات الجارية باقية على 1440."],
    ],
    tools: ["اعتماد", "البريد", "Excel", "الورق", "واتساب", "مجلدات مشتركة"],
    notes: "اليوم تعيش أعمال المنافسات بين اعتماد والبريد وجداول Excel والورق. النتيجة: إعادة إدخال، ومهل تفوت، وقرارات لا يُعرف سندها — والنظام الجديد 1448 يزيد التعقيد.",
  },
  en: {
    kicker: "The problem",
    title: "Procurement lives in the gaps between tools",
    pains: [
      ["Endless re-entry", "The same data typed into Etimad, email, Excel and letters."],
      ["Deadlines kept by hand", "Inquiry, standstill and grievance periods on a calendar — and missed."],
      ["Decisions without a trail", "Who approved, when, on what basis? Scattered or missing."],
      ["A new law", "Law 1448 changes the procedures; running tenders stay on 1440."],
    ],
    tools: ["Etimad", "Email", "Excel", "Paper", "WhatsApp", "Shared folders"],
    notes: "Today procurement work lives between Etimad, email, spreadsheets and paper. The result: re-entry, missed deadlines and decisions nobody can trace — and the new 1448 law adds to it.",
  },
};

export const SOLUTION = {
  ar: {
    kicker: "الحل",
    title: "مسارٌ واحد من الخطة إلى إغلاق العقد",
    lead: "لكل مرحلة مسؤولها وشروطها، والمشروع لا ينتقل إلا بموافقة صاحب الصلاحية — وكل خطوة موثّقة.",
    stages: [LIFECYCLE.ar.before, ...LIFECYCLE.ar.stages, "التنفيذ والإغلاق"],
    notes: "تنفيذ يجمع الدورة في مسار واحد: الخطة السنوية، ثم عشر مراحل للمنافسة، ثم تنفيذ العقد وإغلاقه. لا ينتقل المشروع إلا بالصلاحية والشرط، وكل انتقال مسجّل.",
  },
  en: {
    kicker: "The solution",
    title: "One path from plan to contract closeout",
    lead: "Every stage has its owner and conditions; a project moves only with the right approval — and every step is recorded.",
    stages: [LIFECYCLE.en.before, ...LIFECYCLE.en.stages, "Execution & closeout"],
    notes: "Tanfeeth puts the cycle on one path: the annual plan, ten competition stages, then contract execution and closeout. A project only moves with the right permission and condition, and every transition is logged.",
  },
};

export const PRODUCT = {
  shot: "p:promo-approvals",
  ar: {
    kicker: "تجربة العمل",
    title: "كل مشروع يعرف خطوته التالية… ومن المسؤول عنها",
    points: [
      "شريط مراحل يوضّح أين يقف المشروع",
      "سلسلة اعتماد تعرف دائمًا من التالي",
      "سبب الإعادة أعلى المشروع مع طريق العودة",
    ],
    notes: "ملف واحد لكل مشروع: شريط مراحله، وبطاقة «المطلوب الآن»، وسلسلة الاعتماد، وسجلّه الكامل. لا يضيع قرار ولا يتأخر دور.",
  },
  en: {
    kicker: "The experience",
    title: "Every project knows its next step — and its owner",
    points: [
      "A stage bar that shows where the project stands",
      "An approval chain that always knows who's next",
      "Return reasons on top, with the way back",
    ],
    notes: "One file per project: its stage bar, a 'what's needed now' card, the approval chain and its full history. No decision is lost and no turn is delayed.",
  },
};

export const PILLARS = {
  icons: ["LuRoute", "LuShieldCheck", "LuScale", "LuSparkles"],
  ar: { kicker: "لماذا تنفيذ", title: "أربعة مبادئ تحكم كل شاشة", cards: WHY.ar.pillars, notes: WHY.ar.lead },
  en: { kicker: "Why Tanfeeth", title: "Four principles behind every screen", cards: WHY.en.pillars, notes: WHY.en.lead },
};

export const AI = {
  shot: "p:promo-smartfill",
  ar: {
    kicker: "الذكاء الاصطناعي",
    title: "الذكاء يقترح… وأنت تقرّر",
    steps: [
      ["يقترح", "يعبّئ الكراسة، ويقرأ العروض، ويقترح الدرجات."],
      ["يبيّن السند", "المادة النظامية أو المصدر بجانب كل اقتراح."],
      ["تقرّر أنت", "قبولٌ أو تعديل أو رفض — مسجّلٌ باسمك."],
    ],
    chips: ["تعبئة الكراسة", "قراءة ملفات العروض", "درجات مقترحة", "تدقيق كفاءة الإنفاق", "مساعد بالصوت وواتساب"],
    notes: "كل مخرج من الذكاء الاصطناعي اقتراح يظهر بسنده، ولا يُعتمد شيء إلا بقرار بشري مسجّل. هذا إشراف بشري إلزامي، لا خيار.",
  },
  en: {
    kicker: "AI",
    title: "AI proposes. People decide.",
    steps: [
      ["Proposes", "Fills the booklet, reads offers, suggests scores."],
      ["Shows its basis", "The article or source next to every suggestion."],
      ["You decide", "Accept, edit or reject — recorded in your name."],
    ],
    chips: ["Booklet smart fill", "Offer file reading", "Suggested scores", "Spending-efficiency audit", "Voice & WhatsApp assistant"],
    notes: "Every AI output is a proposal shown with its basis, and nothing is adopted without a recorded human decision. Human oversight is mandatory, not optional.",
  },
};

export const INTEGRATION = {
  shot: "p:promo-etimad",
  ar: {
    kicker: "التكامل",
    title: "يعمل مع اعتماد… لا بدلًا منه",
    notes: "تُجهَّز بيانات الطرح في تنفيذ وتنتقل إلى اعتماد عبر إضافة المتصفح دون إعادة كتابة. نفاذ والمالية والتأمينات ضمن خطة التكامل لكل جهة.",
  },
  en: {
    kicker: "Integration",
    title: "Works with Etimad — not around it",
    notes: "Tender data is prepared in Tanfeeth and carried into Etimad by the browser extension, with no retyping. Nafath, MoF and GOSI are on each entity's integration roadmap.",
  },
};

export const LAW = {
  shot: "f:law-alignment",
  ar: {
    kicker: "نظام 1448",
    title: "نظامان معًا… وكل منافسة تعرف نظامها",
    stats: [
      ["65", "بندًا من نظام 1448 مطبّقة ومتابَعة"],
      ["2", "نظامان: 1440 و1448 جنبًا إلى جنب"],
    ],
    points: [
      "تاريخ الطرح يحدّد النظام الحاكم لكل سجل",
      "المهل والحدود تُحسب، والمادة تظهر عند كل منع",
      "مواءمة أدلّة الجهة وسياساتها مع النظام الجديد",
    ],
    notes: "المنصة تحدد النظام الحاكم لكل منافسة بتاريخ طرحها، وتطبّق مهله وحدوده، وتُظهر المادة النظامية عند كل منع. خمسة وستون بندًا من نظام 1448 متابَعة بسندها.",
  },
  en: {
    kicker: "Law 1448",
    title: "Two laws at once — each tender knows its own",
    stats: [
      ["65", "items of Law 1448 implemented and tracked"],
      ["2", "laws, 1440 and 1448, side by side"],
    ],
    points: [
      "The tender date sets the governing law per record",
      "Deadlines and caps computed; every block cites its article",
      "Entity manuals and policies aligned to the new law",
    ],
    notes: "The platform sets the governing law for each tender by its date, applies that law's deadlines and caps, and cites the article on every block. Sixty-five items of Law 1448 are tracked with their basis.",
  },
};

export const EXECUTION = {
  shot: "p:promo-contract-exec",
  icons: ["LuReceipt", "LuFilePen", "LuStar", "LuFactory", "LuBanknote", "LuPackageCheck"],
  ar: {
    kicker: "تنفيذ العقود",
    title: "العمل لا ينتهي عند الترسية",
    items: ["مستخلصات من جداول الكميات", "أوامر تغيير بسقوفها", "تقييم أداء المتعاقد", "تقارير المحتوى المحلي", "الضمانات البنكية", "الاستلام وإغلاق العقد"],
    notes: "من المباشرة حتى الاستلام: المستخلصات مبنية على جداول الكميات، وأوامر التغيير بسقوفها النظامية، وتقييم المتعاقد، والمحتوى المحلي، والضمانات، ثم إغلاق العقد.",
  },
  en: {
    kicker: "Contract execution",
    title: "The work doesn't end at award",
    items: ["Payment certificates from the BoQ", "Change orders within caps", "Contractor evaluation", "Local content (N.3.2)", "Bank guarantees", "Receipt & closeout"],
    notes: "From commencement to receipt: payment certificates built on the bill of quantities, change orders within their statutory caps, contractor evaluation, local content, guarantees, then closeout.",
  },
};

export const NUMBERS = {
  ar: { ...STATS.ar, notes: "أرقام من المنصة كما هي مبنية اليوم." },
  en: { ...STATS.en, notes: "Figures from the platform as built today." },
};

export const SECURITY = {
  icons: ["LuServer", "LuMapPin", "LuKeyRound", "LuUserCheck", "LuHistory", "LuFlaskConical"],
  ar: { kicker: PLATFORM.security.ar.title, title: "منصةٌ لجهتك وحدها", cards: PLATFORM.security.ar.cards, notes: PLATFORM.security.ar.body },
  en: { kicker: PLATFORM.security.en.title, title: "Your entity's own platform", cards: PLATFORM.security.en.cards, notes: PLATFORM.security.en.body },
};

export const PACKAGES = {
  plans: PLANS.map((p) => ({ key: p.key, ar: { ...p.ar, body: POSITIONING[p.key].ar }, en: { ...p.en, body: POSITIONING[p.key].en } })),
  featured: "pro",
  ar: {
    kicker: "الباقات",
    title: "ثلاث باقات… بحسب طموح جهتك",
    badge: "موصى بها",
    foot: "التفاصيل والأسعار في وثيقة الباقات.",
    notes: "الأساسية لنقل الدورة إلى نظام محكوم، وبرو تضيف الذكاء والتكاملات، وأوتو للأتمتة الكاملة. الأسعار والمقارنة التفصيلية في وثيقة الباقات.",
  },
  en: {
    kicker: "Packages",
    title: "Three packages, by ambition",
    badge: "Recommended",
    foot: "Details and pricing in the packages document.",
    notes: "Minimum moves the cycle onto a governed system, Pro adds AI and integrations, Auto is full automation. Pricing and the detailed comparison are in the packages document.",
  },
};

export const ROLLOUT = {
  ar: {
    kicker: "الإطلاق",
    title: "من التوقيع إلى التشغيل في أربع خطوات",
    steps: [
      ["ورشة اكتشاف", "نرسم إجراءات الجهة وسلسلة اعتمادها وقوالب عقودها."],
      ["بيئة مستقلة", "نشر منصة الجهة وبيئة تجريبها داخل المملكة."],
      ["التهيئة", "الإدارات والأدوار، واستيراد المتعاقدين والبنود."],
      ["التدريب والتشغيل", "مركز تدريب بمدرّب صوتي، ودعم بعد الإطلاق."],
    ],
    notes: "نبدأ بورشة لفهم إجراءات الجهة، ثم ننشر بيئتها المستقلة داخل المملكة، ونهيّئ الإدارات والأدوار ونستورد بياناتها، ثم ندرّب الفريق ونطلق.",
  },
  en: {
    kicker: "Rollout",
    title: "From signature to go-live in four steps",
    steps: [
      ["Discovery", "We map the entity's procedures, approval chain and contract templates."],
      ["Isolated deployment", "The entity's platform and staging, hosted in the Kingdom."],
      ["Configuration", "Departments and roles; contractors and catalog imported."],
      ["Training & go-live", "A training centre with a voice coach, and support after launch."],
    ],
    notes: "We start with a workshop on the entity's procedures, deploy its isolated environment in the Kingdom, configure departments and roles and import its data, then train the team and go live.",
  },
};
