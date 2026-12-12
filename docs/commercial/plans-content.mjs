/**
 * محتوى عروض تنفيذ الثلاثة — مصدرٌ واحدٌ للعربية والإنجليزية.
 *
 * الخصائص مأخوذة من `docs/product/PRODUCT.ar.md` وما هو مبنيّ فعلًا في المنصّة،
 * لا من وعودٍ عامة: كلُّ سطرٍ هنا يقابله شيءٌ يُعرض في شاشة أو يُصدَّر ملفًّا.
 * ما لم يُبنَ بعدُ يُوسم «خيار» أو «قيد الإتاحة» صراحةً.
 */

export const PLANS = [
  { key: "min", price: 2_950_000, ar: { name: "تنفيذ الأساسية", tag: "الأساس التشغيلي" }, en: { name: "Tanfeeth Minimum", tag: "Operational foundation" } },
  { key: "pro", price: 4_575_000, ar: { name: "تنفيذ برو", tag: "الذكاء والتكاملات" }, en: { name: "Tanfeeth Pro", tag: "AI and integrations" } },
  { key: "auto", price: 4_950_000, ar: { name: "تنفيذ أوتو", tag: "الأتمتة الكاملة" }, en: { name: "Tanfeeth Auto", tag: "Full automation" } },
];

/** لمن كل شريحة، في سطرٍ واحد. */
export const POSITIONING = {
  min: {
    ar: "لجهةٍ تريد أن تنقل دورة المنافسات والعقود كاملةً إلى نظامٍ واحدٍ محكوم: سير عمل، صلاحيات، كراسة، جداول كميات، عقود، ومحاضر رسمية.",
    en: "For an entity moving its whole competition-to-contract cycle onto one governed system: workflow, permissions, booklet, BoQ, contracts and official minutes.",
  },
  pro: {
    ar: "لجهةٍ تريد دورةً محكومة يعمل فوقها ذكاءٌ تحت إشراف بشري إلزامي، مع تكامل اعتماد ونفاذ والمالية، وإدارةٍ كاملة لمسارات التنفيذ الاستثنائية.",
    en: "For an entity that wants a governed cycle with an AI layer under mandatory human oversight, Etimad/Nafath/MoF integration, and full handling of exceptional execution paths.",
  },
  auto: {
    ar: "لجهةٍ تريد أن يعمل النظام قبل أن تُسأل: توليدٌ من موجزٍ واحد، توصيةٌ بالخطوة التالية، مهلٌ محسوبة، تحليلاتٌ تنبؤية، وتكاملاتٌ مخصّصة.",
    en: "For an entity that wants the system to act first: generate from one brief, recommend the next step, compute deadlines, predict risk, and integrate with your own systems.",
  },
};

/** ✓ = مشمول، ◐ = محدود، — = غير مشمول. */
export const GROUPS = [
  {
    ar: "دورة المنافسة والتعاقد",
    en: "Competition & contracting lifecycle",
    rows: [
      { ar: "الدورة كاملة: إنشاء المشروع ← الاعتمادات ← الطرح ← استلام العروض ← التقييم ← الترسية ← العقد", en: "Full cycle: creation → approvals → publishing → offers → evaluation → award → contract", min: 1, pro: 1, auto: 1 },
      { ar: "محرّك سير العمل وقواعد العمل القابل للضبط (كل انتقال محكوم ومُقيَّد)", en: "Configurable workflow & business-rules engine (every transition gated and audited)", min: 1, pro: 1, auto: 1 },
      { ar: "سلاسل اعتماد ديناميكية حسب نوع المشروع وقيمته، مع فصل المهام", en: "Dynamic approval chains by project type and value, with separation of duties", min: 1, pro: 1, auto: 1 },
      { ar: "مصفوفة صلاحيات اعتماد (١١٥ صلاحية و١١٥ دورًا مزروعة)", en: "Etimad-aligned permission matrix (115 permissions, 115 seeded roles)", min: 1, pro: 1, auto: 1 },
      { ar: "قاعدة الفصل الفني/المالي عند ٥ ملايين (قابلة للضبط)", en: "Technical/financial split rule at SAR 5M (configurable)", min: 1, pro: 1, auto: 1 },
      { ar: "الإرجاع للتعديل والرفض بأسبابٍ مُلزمة، والعودة إلى الخطوة التي فشلت", en: "Return-for-edit and rejection with mandatory reasons, returning to the failed step", min: 1, pro: 1, auto: 1 },
    ],
  },
  {
    ar: "الخطة السنوية",
    en: "Annual plan",
    rows: [
      { ar: "إعلان الخطة بنافذة زمنية، تقديم الإدارات، اعتماد المدير، المراجعة، الاعتماد النهائي", en: "Announcement window, department submissions, manager approval, review, final approval", min: 1, pro: 1, auto: 1 },
      { ar: "خطط متعدّدة السنوات (١–٥ سنوات) وتوزيع القيمة على السنوات", en: "Multi-year plans (1–5 years) with value spread per year", min: 1, pro: 1, auto: 1 },
      { ar: "طلبات خارج الخطة باعتمادٍ مستقل، وربطها بالمشروع", en: "Out-of-plan requests with their own approval, linked to the project", min: 1, pro: 1, auto: 1 },
      { ar: "تتبّع التأخّر عن الخطة ونِسَب التعاقد", en: "Behind-plan tracking and contracted ratios", min: 0.5, pro: 1, auto: 1 },
      { ar: "تحليل الخطة بالذكاء وتوصيات الضبط قبل الاعتماد", en: "AI plan analysis and corrective recommendations before approval", min: 0, pro: 1, auto: 1 },
    ],
  },
  {
    ar: "كراسة الشروط وجداول الكميات",
    en: "Booklet & bill of quantities",
    rows: [
      { ar: "كراسة بحقول اعتماد كاملة (٤٥ حقلًا مطلوبًا) ومعالج من سبع خطوات", en: "Booklet with the full Etimad field set (45 required fields), seven-step wizard", min: 1, pro: 1, auto: 1 },
      { ar: "جداول الكميات بالأنواع الأربعة وأعمدة قوالب اعتماد", en: "BoQ in the four Etimad types with their template columns", min: 1, pro: 1, auto: 1 },
      { ar: "استيراد جداول الكميات من Excel/CSV قراءةً حتمية صفًّا صفًّا", en: "Deterministic BoQ import from Excel/CSV, row by row", min: 1, pro: 1, auto: 1 },
      { ar: "استيراد جداول الكميات من PDF نسخًا بالذكاء مع وسم «يحتاج مراجعة»", en: "BoQ from PDF transcribed by AI and flagged for human verification", min: 0, pro: 1, auto: 1 },
      { ar: "توليد جداول الكميات بالذكاء من وصف الأعمال", en: "AI generation of BoQ tables from a description of the works", min: 0, pro: 1, auto: 1 },
      { ar: "اقتراح البنود الناقصة بتعليل، وإكمال الخلايا الفارغة دون المساس بالمُدخَل", en: "Proposed missing items with rationale; empty-cell completion that never overwrites entered values", min: 0, pro: 1, auto: 1 },
      { ar: "عرض الكراسة وثيقةً للطباعة والتنزيل", en: "Booklet rendered as one printable, downloadable document", min: 1, pro: 1, auto: 1 },
      { ar: "التعبئة الذكية للكراسة من موجزٍ ومن المنافسات المشابهة", en: "Smart fill of the booklet from a brief and from similar past competitions", min: 0, pro: 1, auto: 1 },
    ],
  },
  {
    ar: "العقود والتنفيذ",
    en: "Contracts & execution",
    rows: [
      { ar: "إنشاء العقد من المشروع الفائز، التوقيعات، بدء الأعمال واستلام الموقع", en: "Contract created from the awarded project, signatures, commencement and site handover", min: 1, pro: 1, auto: 1 },
      { ar: "المستخلصات من جداول الكميات: بنودها وحسمياتها وغراماتها ومستنداتها", en: "Payment claims built from the BoQ: items, deductions, penalties and documents", min: 1, pro: 1, auto: 1 },
      { ar: "الضمانات والغرامات ومهل التنفيذ محسوبةً على تقويم العمل الرسمي", en: "Guarantees, penalties and deadlines computed on the official work calendar", min: 1, pro: 1, auto: 1 },
      { ar: "أوامر التغيير، الإيقاف والاستئناف، التعاقد من الباطن بسقوفه النظامية", en: "Change orders, suspension/resumption, subcontracting within its statutory caps", min: 0, pro: 1, auto: 1 },
      { ar: "شهادات الإنجاز برابطٍ للمتعاقد، وتقييم المتعاقدين بدرجاتٍ موزونة", en: "Completion certificates via a contractor link, and weighted contractor evaluations", min: 0, pro: 1, auto: 1 },
      { ar: "المحتوى المحلي: نموذج ن.٣.٢، رابط المتعاقد، التحقّق، والتصدير الرسمي", en: "Local content: form N.3.2, contractor link, verification and official export", min: 0, pro: 1, auto: 1 },
      { ar: "الاتفاقيات الإطارية وأوامر الشراء", en: "Framework agreements and purchase orders", min: 0, pro: 1, auto: 1 },
    ],
  },
  {
    ar: "الموردون والمتعاقدون",
    en: "Suppliers & contractors",
    rows: [
      { ar: "سجل الموردين بالرقم الموحّد، وقوائم موردين تُعاد في المنافسات", en: "Supplier register keyed by the unified number, with reusable supplier lists", min: 1, pro: 1, auto: 1 },
      { ar: "استيراد الموردين من Excel/CSV وتصديرهم Excel وPDF", en: "Supplier import from Excel/CSV, export to Excel and PDF", min: 1, pro: 1, auto: 1 },
      { ar: "سجل المتعاقدين وأداؤهم التاريخي وربطهم بالعقود", en: "Contractor registry with historical performance linked to contracts", min: 1, pro: 1, auto: 1 },
      { ar: "التأهيل المسبق باختيار لجنة التأهيل لقائمة الموردين", en: "Pre-qualification: the committee selects the supplier list", min: 1, pro: 1, auto: 1 },
      { ar: "مطابقة الموردين للمنافسات الجديدة ومراقبة أدائهم بالذكاء", en: "AI supplier matching for new competitions and performance monitoring", min: 0, pro: 0.5, auto: 1 },
    ],
  },
  {
    ar: "المحاضر والتقارير",
    en: "Minutes & reports",
    rows: [
      { ar: "محاضر فتح العروض الفنية والمالية وفحص العروض والترسية بصيغتها الرسمية", en: "Technical/financial opening, examination and award minutes in their official form", min: 1, pro: 1, auto: 1 },
      { ar: "الخطابات الرسمية بأرقام مرجعية، وتوقيعات الأعضاء وحضورهم", en: "Official letters with reference numbers, member signatures and attendance", min: 1, pro: 1, auto: 1 },
      { ar: "تقارير PDF وExcel وأرشيف الإجراء المختوم", en: "PDF and Excel reports, plus the sealed procedure archive", min: 1, pro: 1, auto: 1 },
      { ar: "لوحات الإدارة العليا ومؤشرات الأداء", en: "Executive dashboards and KPIs", min: 0.5, pro: 1, auto: 1 },
      { ar: "تقارير تنفيذية مولّدة ومُلخَّصة بالذكاء", en: "AI-generated and summarised executive reporting", min: 0, pro: 0.5, auto: 1 },
    ],
  },
  {
    ar: "طبقة الذكاء — تحت إشراف بشري إلزامي (HITL)",
    en: "AI layer — under mandatory human oversight (HITL)",
    rows: [
      { ar: "لا يُعتمد أي مخرج ذي أثر مالي أو تعاقدي إلا بمراجعة بشرية صريحة، مع تفسير لكل توصية", en: "No financially or contractually consequential output is applied without explicit human review, with explainability", min: "—", pro: 1, auto: 1 },
      { ar: "مساعد تنفيذ: أسئلة المنصّة والنظام واللائحة بسندها النظامي", en: "Tanfeeth assistant: platform, law and bylaw questions with statutory citations", min: 0, pro: 1, auto: 1 },
      { ar: "قراءة ملفات العروض واستخراج بياناتها واقتراح الدرجات الفنية", en: "Reading offer files, extracting their data and suggesting technical scores", min: 0, pro: 1, auto: 1 },
      { ar: "تدقيق ضوابط كفاءة الإنفاق أثناء إنشاء المنافسة", en: "Spending-efficiency controls audit during competition creation", min: 0, pro: 1, auto: 1 },
      { ar: "مركز التدريب: طيّار آلي يشرح المنصّة على المنصّة بصوت مدرّب", en: "Training centre: an autopilot that teaches the platform inside the platform, narrated", min: 0, pro: 1, auto: 1 },
      { ar: "توليد المنافسة كاملةً من موجزٍ واحد", en: "Generating a whole competition from a single brief", min: 0, pro: 0.5, auto: 1 },
      { ar: "توصية الخطوة التالية لكل ملف، وكشف التأخّر والمخاطر", en: "Next-best-action per file, with delay and risk detection", min: 0, pro: 0.5, auto: 1 },
      { ar: "مقارنة الأسعار السوقية لبنود جداول الكميات", en: "Market price comparison for BoQ items", min: 0, pro: 0, auto: 1 },
      { ar: "كشف الشذوذ المالي وتواطؤ العروض وتضارب المصالح", en: "Financial anomaly, bid-collusion and conflict-of-interest detection", min: 0, pro: 0, auto: 1 },
      { ar: "نموذج ذكاء داخل المملكة (خيار) بحوكمة بيانات كاملة", en: "In-Kingdom AI model (option) with full data governance", min: 0, pro: 0, auto: 1 },
    ],
  },
  {
    ar: "التكاملات",
    en: "Integrations",
    rows: [
      { ar: "اعتماد: التعبئة التلقائية لبيانات الطرح عبر إضافة المتصفّح", en: "Etimad: automatic tender-data fill through the browser extension", min: 0, pro: 1, auto: 1 },
      { ar: "نفاذ: الهوية الرقمية الوطنية للدخول", en: "Nafath: national digital identity sign-in", min: 0, pro: 1, auto: 1 },
      { ar: "وزارة المالية: الميزانية وخطط الدفع", en: "Ministry of Finance: budget and payment plans", min: 0, pro: 1, auto: 1 },
      { ar: "التأمينات الاجتماعية (GOSI): التحقّق من امتثال الموردين", en: "GOSI: supplier compliance verification", min: 0, pro: 1, auto: 1 },
      { ar: "التوقيع الإلكتروني للعقود", en: "Electronic contract signing", min: 0, pro: 0.5, auto: 1 },
      { ar: "تكامل ERP/المالية وواجهات برمجية (API) ودخول موحّد (SSO)", en: "ERP/finance integration, public APIs and single sign-on (SSO)", min: 0, pro: 0, auto: 1 },
      { ar: "إشعارات واتساب للأعمال بقوالب معتمدة", en: "WhatsApp Business notifications with approved templates", min: 0, pro: 0, auto: 1 },
    ],
  },
  {
    ar: "الحوكمة والأمن",
    en: "Governance & security",
    rows: [
      { ar: "سجل تدقيق شامل: الفاعل والوقت وما قبل وما بعد", en: "Full audit trail: actor, time, before and after", min: 1, pro: 1, auto: 1 },
      { ar: "استضافة داخل المملكة وعزل بيانات الجهة", en: "In-Kingdom hosting with tenant data isolation", min: 1, pro: 1, auto: 1 },
      { ar: "تشفير عند التخزين والنقل، وصلاحيات صارمة", en: "Encryption at rest and in transit, strict permissions", min: 1, pro: 1, auto: 1 },
      { ar: "القيمة التقديرية مختومة: يدخلها ويراها المكلَّف وحده حتى فتح العروض المالية", en: "Sealed estimated value: only its assigned entrant sees it until financial opening", min: 1, pro: 1, auto: 1 },
      { ar: "عربي/إنجليزي، هجري وميلادي، وهوية الجهة (شعار وألوان)", en: "Arabic/English, Hijri and Gregorian, and entity branding (logo and colours)", min: 1, pro: 1, auto: 1 },
    ],
  },
  {
    ar: "التشغيل والدعم",
    en: "Operations & support",
    rows: [
      { ar: "بيئة إنتاج + نسخ احتياطي + تعافٍ من الكوارث", en: "Production environment, backups and disaster recovery", min: 1, pro: 1, auto: 1 },
      { ar: "بيئة تجريب (staging) مستقلّة", en: "Separate staging environment", min: 0, pro: 1, auto: 1 },
      { ar: "تطبيق الجوال وإشعارات داخل المنصّة وبالبريد", en: "Mobile app with in-app and email notifications", min: 0, pro: 1, auto: 1 },
      { ar: "تدريب الفريق والتمكين", en: "Team training and enablement", min: 0.5, pro: 1, auto: 1 },
      { ar: "دعم فنّي باتفاقية مستوى خدمة", en: "Technical support under an SLA", min: 0.5, pro: 1, auto: 1 },
      { ar: "مدير نجاح مخصّص وتطوير حسب الطلب", en: "Dedicated success manager and bespoke development", min: 0, pro: 0, auto: 1 },
    ],
  },
];
