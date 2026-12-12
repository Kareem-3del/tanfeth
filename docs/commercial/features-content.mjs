/**
 * محتوى عرض خصائص تنفيذ — مصدرٌ واحدٌ للعربية والإنجليزية.
 *
 * كل شريحةٍ هنا يقابلها شيءٌ مبنيٌّ في المنصّة وصورتُه من البيئة التجريبية
 * (دليل المستخدم، ولقطات الفيلم الترويجي، وتقرير نظام 1448). ما لم يُبنَ بعدُ
 * لا يُعرض خاصيةً قائمة: التكاملات غير المبنية في شريحة «خارطة التكامل» بوسمها.
 *
 * الصور: `u:` دليل المستخدم، `p:` لقطات الترويج عالية الدقة، `l:` تقرير 1448،
 * `f:` مجلد هذا العرض. والأسماء في الصور أسماء تجريبية، واسم الجهة «Tanfeeth»
 * أو «الجهة الحكومية» — لا اسم جهةٍ حقيقية.
 */

export const COVER = {
  shot: "p:promo-dashboard",
  ar: {
    eyebrow: "تعرّف على تنفيذ",
    title: "تنفيذ",
    subtitle: "منصة المنافسات والعقود الحكومية",
    tagline:
      "من فكرة المشروع في الخطة السنوية إلى استلامه وإغلاق عقده — كل شيء في مكان واحد، وكل خطوة واضحة وموثّقة.",
  },
  en: {
    eyebrow: "Feature overview",
    title: "Tanfeeth",
    subtitle: "Government competitions & contracts platform",
    tagline:
      "From the need in the annual plan to contract closeout — one path, governed by the law, documented at every step.",
  },
};

export const WHY = {
  ar: {
    title: "لماذا تنفيذ؟",
    lead: "اليوم تتوزع أعمال المنافسات بين منصة اعتماد والبريد والملفات وجداول Excel. تنفيذ يجمعها لك في مكان واحد، ويخبرك دائمًا: ما المطلوب الآن، ومن المسؤول عنه، وعلى أي مادة يستند.",
    pillars: [
      [
        "من الخطة إلى إغلاق العقد في مكان واحد",
        "الخطة السنوية، والكراسة، والطرح، والعروض، والتقييم، والترسية، والعقد، والتنفيذ… كلها في ملف واحد لكل مشروع.",
      ],
      [
        "لا خطوة بدون صلاحية، ولا قرار بدون أثر",
        "المشروع لا ينتقل إلا بموافقة صاحب الصلاحية، وكل إجراء يُسجَّل باسم من قام به ووقته وسببه.",
      ],
      [
        "النظام واللائحة يعملان معك",
        "المهل والحدود والنصاب تُحسب تلقائيًا، وعند أي منع تظهر لك المادة النظامية. ونظاما 1440 و1448 يعملان جنبًا إلى جنب.",
      ],
      [
        "الذكاء الاصطناعي يقترح… وأنت تقرر",
        "يعبّئ الكراسة، ويقرأ العروض، ويقترح الدرجات، ويجيب عن أسئلتك — ولا يُعتمد شيء إلا بقرار بشري.",
      ],
    ],
  },
  en: {
    title: "Why Tanfeeth",
    lead: "Today an entity's procurement work is spread across Etimad, email, files and spreadsheets. Tanfeeth brings it into one place and knows, at every moment, what is due, from whom, and on what legal basis.",
    pillars: [
      [
        "One path from plan to closeout",
        "Annual plan, booklet, publishing, offers, evaluation, award, contract, execution and receipt — one file per project.",
      ],
      [
        "Every step governed and recorded",
        "A project moves only with the right permission and condition, and every action keeps its actor, time and reason in a permanent log.",
      ],
      [
        "The law inside the screen",
        "Deadlines, caps and quorums are computed from the law, and every block names its article. Laws 1440 and 1448 side by side, each record on its own version.",
      ],
      [
        "AI proposes, people decide",
        "Booklet filling, offer reading, suggested scores and the assistant are proposals with their basis — nothing is adopted without a human decision.",
      ],
    ],
  },
};

export const LIFECYCLE = {
  ar: {
    title: "دورة المنافسة كاملة، خطوة بخطوة",
    lead: "عشر مراحل واضحة، لكل مرحلة مسؤولها وشروطها — تبدأ من الخطة السنوية وتنتهي بالتنفيذ والاستلام.",
    before: "الخطة السنوية",
    after: "التنفيذ والاستلام وإغلاق العقد",
    stages: [
      "إنشاء الطلب واعتماده",
      "تجهيز كراسة الشروط",
      "التأهيل",
      "إعلان المنافسة",
      "فتح العروض الفنية",
      "التقييم الفني",
      "فتح العروض المالية",
      "التقييم المالي والترسية",
      "إعداد العقد وتوقيعه",
      "مباشرة المشروع",
    ],
  },
  en: {
    title: "The full competition lifecycle",
    lead: "Ten stages, each a state in the workflow engine with transitions governed by roles and rules — preceded by planning and followed by execution and closeout.",
    before: "Annual plan",
    after: "Execution, receipt & closeout",
    stages: [
      "Request & approval",
      "Booklet preparation",
      "Qualification",
      "Announcement",
      "Technical opening",
      "Technical evaluation",
      "Financial opening",
      "Financial evaluation & award",
      "Contract drafting & signing",
      "Project commencement",
    ],
  },
};

export const STATS = {
  ar: {
    title: "تنفيذ في أرقام",
    items: [
      ["10", "مراحل واضحة للمنافسة، لكل منها مسؤول وشروط"],
      ["115", "صلاحية جاهزة متوافقة مع اعتماد، مع فصل المهام"],
      ["24,148", "رمزًا من الدليل الموحد لتصنيف المنتجات والخدمات"],
      ["65", "بندًا من نظام 1448 مطبّقة ومتابَعة في المنصة"],
      ["1–5", "سنوات لخطة المشتريات، موزّعة على سنواتها"],
      ["100%", "واجهة عربية بالكامل، مصممة من اليمين إلى اليسار"],
    ],
  },
  en: {
    title: "Tanfeeth in numbers",
    items: [
      ["10", "competition stages, each with its owner and conditions"],
      [
        "115",
        "permissions in a seeded Etimad matrix, with separation of duties",
      ],
      ["24,148", "codes in the unified products & services classification"],
      ["65", "items of the 1448 law tracked in the platform with their basis"],
      ["1–5", "years per procurement plan, items spread across its years"],
      ["100%", "of the interface in Arabic, right-to-left"],
    ],
  },
};

/**
 * الأبواب. لكل باب شريحةُ افتتاح ثم شرائحه. أنواع الشرائح:
 * hero (صورة كبيرة ونص)، duo (صورتان)، phones (صور الجوال)، cards (بطاقات نصية).
 */
export const SECTIONS = [
  {
    key: "workspace",
    ar: {
      title: "مساحة العمل",
      lead: "تفتح المنصة فتعرف فورًا: ما الذي ينتظرك، وأين وصلت مشاريعك، وما خطوتك التالية.",
      chips: [
        "لوحة المعلومات",
        "مراحل المشروع",
        "البحث السريع",
        "الإشعارات",
        "سبب الإعادة",
        "هوية الجهة",
        "الجوال",
      ],
    },
    en: {
      title: "Workspace",
      lead: "What is waiting for you, where you are, and what is next — from the first screen.",
      chips: [
        "Dashboard",
        "Project stages",
        "Go to…",
        "Notifications",
        "Decision notice",
        "Appearance",
        "Mobile",
      ],
    },
    slides: [
      {
        layout: "hero",
        shot: "p:promo-dashboard",
        ar: {
          title: "يومك يبدأ من هنا",
          body: "أول ما تراه بعد الدخول: القرارات التي تنتظرك، والمشاريع في كل مرحلة، والعقود القريبة من الانتهاء، ومهامك المتأخرة — بالتاريخين الهجري والميلادي.",
          points: [
            "كل ما ينتظر قرارك في مكان واحد",
            "المشاريع المطروحة والوقت المتبقي لكل منها",
            "تنبيه بالعقود التي تنتهي خلال 30 يومًا",
            "إنشاء مشروع ومهامك بضغطة واحدة",
          ],
        },
        en: {
          title: "A dashboard that starts with your decisions",
          body: "The first thing an employee sees: what awaits their decision, projects at every stage, contracts nearing their end and overdue tasks — in Hijri and Gregorian dates.",
          points: [
            "Actions awaiting a decision, counted and linked",
            "Annual plan and published projects with time left",
            "Contract health: ending within 30 days, overdue",
            "Create project and My tasks one click away",
          ],
        },
      },
      {
        layout: "hero",
        shot: "u:ch-00-1",
        ar: {
          title: "كل مشروع في ملف واحد",
          body: "شريط واضح يوضح أين وصل المشروع، وما الذي اكتمل وما الذي بقي — وبطاقة «المطلوب الآن» تخبرك من عليه الخطوة التالية.",
          points: [
            "كل المراحل من الإنشاء حتى العقد أمامك",
            "الخطوة التالية ومسؤولها وموعدها",
            "كل وثيقة ومحضر وقرار في مكانه",
          ],
        },
        en: {
          title: "One file per project",
          body: "The project stage bar shows where the project is, what is done and what has not started — and the “Now required” card names who owns the next step.",
          points: [
            "All stages from creation to contract in one bar",
            "Now required: the step, its owner, its deadline",
            "Every document, minute and decision in its stage",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-01-3", "u:ch-01-11"],
        ar: {
          title: "وصول أسرع، ولا قرار يضيع",
          body: "ابحث عن أي صفحة أو مشروع وانتقل إليه فورًا. وإذا أُعيد مشروعك، يظهر لك السبب وما المطلوب لإكماله في أعلى الصفحة.",
          caps: [
            [
              "البحث السريع (⌘K)",
              "اكتب اسم الصفحة أو المشروع وانتقل إليه مباشرة",
            ],
            ["سبب الإعادة", "من أعاد المشروع، ولماذا، وماذا تفعل لإكماله"],
          ],
        },
        en: {
          title: "Faster navigation, decisions that never get lost",
          body: "One search reaches any page, and a returned project shows the decision, its reason and the way back at the top.",
          caps: [
            [
              "Go to… (⌘K)",
              "Type a page or project name and jump straight to it",
            ],
            [
              "Decision notice",
              "A returned project carries the reason, who returned it and what completes it",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-01-10", "u:ch-01-4"],
        ar: {
          title: "المنصة بهوية جهتك",
          body: "اختر الخطوط والألوان وشكل الزوايا وحجم النص لكل مستخدمي الجهة، من صفحة «المظهر».",
          caps: [
            [
              "المظهر",
              "الخطوط، ولون الهوية، والزوايا، وحجم النص، وتقليل الحركة",
            ],
            ["قائمة الحساب", "ملفك الشخصي وإشعاراتك وتسجيل الخروج"],
          ],
        },
        en: {
          title: "A platform in the entity's identity",
          body: "Fonts, colors, corners and text size from the Appearance page for every user of the entity, plus an account menu with notifications and session.",
          caps: [
            [
              "Appearance",
              "Heading and body fonts, brand color, corners, text size, reduced motion",
            ],
            ["Account menu", "Profile, notifications and secure sign-out"],
          ],
        },
      },
      {
        layout: "phones",
        shots: ["u:ch-11-5", "u:ch-01-8"],
        ar: {
          title: "معك أينما كنت",
          body: "واجهة كاملة على الجوال، وتطبيق «تنفيذ» يفتح لك المنصة بإشعاراتها.",
          points: [
            "لوحة المعلومات والقرارات على جوالك",
            "كل أقسام المنصة من قائمة «المزيد»",
            "تطبيق جوال خاص ببيئة جهتك",
          ],
        },
        en: {
          title: "In your pocket too",
          body: "A fully responsive mobile interface with a bottom tab bar, and a Tanfeeth mobile app that opens the same platform with its notifications.",
          points: [
            "Dashboard and decisions on the phone",
            "A “More” panel for every section",
            "A mobile app that opens the entity's environment",
          ],
        },
      },
    ],
  },
  {
    key: "plan",
    ar: {
      title: "الخطة السنوية",
      lead: "كل مشروع يبدأ من خطة معتمدة: تعلنها الجهة، وتشارك فيها الإدارات، وتتابعها حتى التعاقد.",
      chips: [
        "إعلان بموعد محدد",
        "مشاركة الإدارات",
        "اعتماد المدير",
        "المراجعة والاعتماد",
        "خطط لعدة سنوات",
        "طلبات التعديل",
        "مشاريع خارج الخطة",
        "متابعة التأخير",
        "تحليل ذكي",
      ],
    },
    en: {
      title: "Annual plan",
      lead: "Every project starts from an approved plan — announced by the entity, filled by departments and tracked until contracting.",
      chips: [
        "Timed announcement",
        "Department submissions",
        "Manager approval",
        "Review & approval",
        "Multi-year plans",
        "Amendment requests",
        "Out-of-plan",
        "Deviation",
        "AI analysis",
      ],
    },
    slides: [
      {
        layout: "hero",
        shot: "p:promo-plan",
        ar: {
          title: "خطة مشترياتك… لسنة أو لخمس سنوات",
          body: "الخطة الحالية أمامك بأهم أرقامها: عدد المشاريع، والقيمة المخططة، ونسبة ما تحوّل إلى مشاريع وعقود، وما تأخر عن موعده.",
          points: [
            "خطط من سنة إلى خمس سنوات",
            "كل مشروع في سنته وربعه المتوقع",
            "نسبة ما تحوّل إلى مشروع أو عقد",
            "تنبيه بالمشاريع المتأخرة عن موعدها",
          ],
        },
        en: {
          title: "A procurement plan for one year or five",
          body: "The current plan on top with its indicators: projects, planned value, linkage rate and items behind plan — and its stage bar from announcement to execution.",
          points: [
            "Plans of one to five years, never overlapping",
            "Each item in its year and expected quarter",
            "Share linked to a project or contract",
            "Items past their quarter without a contract",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-02-1", "u:ch-02-3"],
        ar: {
          title: "أعلن الخطة… والإدارات تشارك",
          body: "حدّد فترة التقديم، فتصل الإدارات رسالة وتضيف مشاريعها خلالها.",
          caps: [
            ["إعلان الخطة", "سنة البداية والمدة وفترة التقديم"],
            ["مشاركة الإدارات", "مشاريع كل إدارة، ومن قدّم ومن لم يقدّم بعد"],
          ],
        },
        en: {
          title: "A timed announcement, submissions from departments",
          body: "The entity announces the plan with a submission window computed from server time; departments are notified and submit within it.",
          caps: [
            [
              "Announce the plan",
              "Start year, duration, years covered and the submission window",
            ],
            [
              "Department submissions",
              "Each department's items, and a board of who has and hasn't submitted",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-02-5", "u:ch-02-7"],
        ar: {
          title: "اعتماد على مراحل واضحة",
          body: "يعتمد مدير كل إدارة مشاريعها، ثم تراجعها إدارة التخطيط، ثم تُعتمد الخطة بشكلها النهائي.",
          caps: [
            ["اعتماد الإدارات", "المشاريع التي تنتظر قرار مدير الإدارة"],
            ["الاعتماد النهائي", "ملخص الخطة ومشاريعها كما ستُعتمد"],
          ],
        },
        en: {
          title: "Approval in steps",
          body: "Each department manager approves their items, planning reviews, then the plan is approved as it will run.",
          caps: [
            [
              "Department approval",
              "Items awaiting the department manager's decision",
            ],
            [
              "Final approval",
              "Summary and the plan's items as they will be approved",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-02-8", "u:ch-02-11"],
        ar: {
          title: "تابع التنفيذ… وتعامل مع المستجدات",
          body: "تابع مشاريع الخطة وطلبات تعديلها وما تأخر منها، ولأي مشروع خارج الخطة مسار اعتماد خاص به.",
          caps: [
            ["متابعة التنفيذ", "الملخص وطلبات التعديل والمشاريع المتأخرة"],
            ["طلبات خارج الخطة", "مسار الطلب وسجله وسبب الحاجة إليه"],
          ],
        },
        en: {
          title: "Execution tracking, and a path for out-of-plan",
          body: "The execution stage gathers the plan's items, amendment requests and deviations; out-of-plan requests have their own approval.",
          caps: [
            [
              "Execution & deviation",
              "Summary, amendments, out-of-plan and late items",
            ],
            [
              "Out-of-plan requests",
              "The request's path, history and justification",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "u:ch-02-10",
        ar: {
          kicker: "ذكاء اصطناعي",
          title: "راجع خطتك قبل اعتمادها",
          body: "يقرأ الذكاء الاصطناعي الخطة ويعطيك مؤشرًا لجودتها وملاحظاته عليها واقتراحات لتحسينها — والقرار لك.",
          points: [
            "مؤشر لجودة الخطة",
            "ملاحظات على التكرار والقيم والتوزيع",
            "اقتراحات عملية، والقرار بيدك",
          ],
        },
        en: {
          kicker: "AI",
          title: "Analyse the plan before approving it",
          body: "An AI reading of the plan: its health, observations and tuning suggestions before approval — the approver reads and decides.",
          points: [
            "Plan health indicator",
            "Notes on duplication, values and distribution",
            "Actionable suggestions, not decisions",
          ],
        },
      },
    ],
  },
  {
    key: "create",
    ar: {
      title: "إنشاء المشروع والكراسة",
      lead: "من فكرة في الخطة إلى كراسة شروط كاملة بكل حقول اعتماد — بخطوات واضحة وذكاء يساعدك في التعبئة.",
      chips: [
        "مرتبط بالخطة",
        "بيانات الطرح بالخطوات",
        "مراجعة كفاءة الإنفاق",
        "جداول الكميات",
        "الكراسة",
        "بيانات التأهيل",
        "التعبئة الذكية",
        "المراجعة قبل الإرسال",
        "سرية القيمة التقديرية",
      ],
    },
    en: {
      title: "Project creation & booklet",
      lead: "From an idea in the plan to a complete terms booklet with every Etimad field — with a guided wizard and AI that fills in alongside you.",
      chips: [
        "Linked to the plan",
        "Step-by-step tender data",
        "Spending efficiency review",
        "Bills of quantities",
        "Booklet",
        "Qualification data",
        "Smart fill",
        "Validation checklist",
        "Sealed estimate",
      ],
    },
    slides: [
      {
        layout: "hero",
        shot: "u:ch-03-0",
        ar: {
          title: "كل مشروع يبدأ من الخطة",
          body: "اختر المشروع من الخطة السنوية، فتنتقل بياناته تلقائيًا: العنوان والإدارة والقيمة. وأي مشروع خارج الخطة يمر بطلب خاص.",
          points: [
            "اختر من الخطة أو اطلب مشروعًا خارجها",
            "الإدارة والنوع والقيمة جاهزة",
            "زر الذكاء الاصطناعي بجانب كل حقل",
          ],
        },
        en: {
          title: "A project starts from a plan item",
          body: "Creating a project links it to an annual plan item, inheriting its title, department and value — anything outside the plan goes through an out-of-plan request.",
          points: [
            "Pick the plan item, or request out-of-plan",
            "Requesting department, type and value",
            "An AI button next to every field",
          ],
        },
      },
      {
        layout: "hero",
        shot: "p:promo-tender",
        ar: {
          title: "بيانات الطرح… كما يطلبها اعتماد تمامًا",
          body: "خطوات مرتبة بنفس ترتيب نموذج اعتماد: البيانات الأساسية، والتصنيف والموقع، والعناوين والمواعيد، والمراجعة، وجداول الكميات، والكراسة، والتأهيل.",
          points: [
            "ترى في كل خطوة ما ينقصها",
            "العناوين تُؤخذ من ملف الجهة تلقائيًا",
            "التصنيف والنشاط بمساعدة الذكاء الاصطناعي",
            "حفظ تلقائي، وتعود من حيث توقفت",
          ],
        },
        en: {
          title: "Tender data exactly as Etimad asks for it",
          body: "A wizard whose steps match Etimad's form: basics, classification, location and submission, addresses and dates, review, BoQ, booklet and qualification.",
          points: [
            "A step bar with what's missing in each step",
            "Addresses locked from the entity profile",
            "Classification and activity with AI help",
            "Autosave and return to the same step",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-03-2", "u:ch-03-4"],
        ar: {
          title: "كل حقل في مكانه الصحيح",
          body: "التصنيف والضمان البنكي والنشاط في خطوة، ومراجعة كفاءة الإنفاق والاستثناءات في خطوة أخرى.",
          caps: [
            [
              "التنفيذ والتصنيف",
              "موقع التنفيذ والضمان البنكي والتصنيف والنشاط",
            ],
            [
              "مراجعة كفاءة الإنفاق",
              "الشراء الموحد، والتعاقد من الباطن، والبنود المتماثلة، والعلامات التجارية",
            ],
          ],
        },
        en: {
          title: "Every field with its rule",
          body: "Classification, bank guarantee and activity in one step; spending-efficiency review and exceptions in another.",
          caps: [
            [
              "Execution & classification",
              "Location, bank guarantee, classification field and activity",
            ],
            [
              "Spending efficiency review",
              "Unified purchasing, subcontracting, similar items and brand names",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "u:ch-03-5",
        ar: {
          title: "جداول كميات جاهزة لاعتماد",
          body: "جداول الكميات بأنواعها الأربعة وبأعمدة اعتماد. استوردها من Excel أو PDF، أو دع الذكاء الاصطناعي ينشئها من وصف الأعمال ويكمل ما ينقصها.",
          points: [
            "استيراد دقيق من Excel صفًا بصف",
            "تحويل جداول PDF مع تمييز ما يحتاج مراجعة",
            "إنشاء البنود من وصف الأعمال",
            "ربط البنود بسجل المنتجات وأسعارها",
          ],
        },
        en: {
          title: "Bills of quantities in Etimad's columns",
          body: "BoQs in all four types with Etimad template columns — imported from Excel or PDF, generated by AI from the scope, or completed where items are missing.",
          points: [
            "Excel/CSV import row by row, no guessing",
            "AI transcription of PDF tables, flagged for review",
            "Items generated from the scope of work",
            "Items linked to the catalog and its prices",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["p:promo-smartfill", "u:ch-03-9"],
        ar: {
          kicker: "ذكاء اصطناعي",
          title: "اكتب فكرتك… والمنصة تكمل الباقي",
          body: "اكتب وصفًا مختصرًا وأرفق ملفاتك، فتعبّئ المنصة الحقول من الوصف ومن مشاريع مشابهة. وقبل الإرسال تجمع لك كل الملاحظات في قائمة واحدة.",
          caps: [
            [
              "التعبئة الذكية",
              "الوصف والمرفقات والمشاريع المشابهة مصدرًا لكل حقل",
            ],
            ["المراجعة قبل الإرسال", "كل الأخطاء والتنبيهات مرتبة حسب الخطوة"],
          ],
        },
        en: {
          kicker: "AI",
          title: "Smart fill, then validate",
          body: "Write a brief and attach what you have; the platform fills fields from the brief and similar projects — then a checklist gathers every error and warning before completion.",
          caps: [
            [
              "Smart fill",
              "Description, attachments and similar projects as the source of each field",
            ],
            ["Validation checklist", "Errors and warnings grouped by step"],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-03-10", "u:ch-03-7"],
        ar: {
          title: "كراسة جاهزة للطباعة، وتأهيل منظم",
          body: "الكراسة جاهزة بكل أبوابها للطباعة أو الحفظ PDF أو HTML، وبيانات التأهيل بمعاييرها ومرفقاتها.",
          caps: [
            ["الكراسة", "الغلاف والمحتويات والأبواب الأحد عشر"],
            ["بيانات التأهيل", "حالة التأهيل والمرفقات والملفان الفني والمالي"],
          ],
        },
        en: {
          title: "A print-ready booklet, a controlled qualification",
          body: "The booklet is a document with all its chapters, printable or saved as PDF/HTML; qualification data has its round, criteria and two envelopes.",
          caps: [
            ["Booklet", "Cover, contents and the eleven chapters"],
            [
              "Qualification data",
              "Round status, attachments and the two envelopes",
            ],
          ],
        },
      },
      {
        layout: "cards",
        ar: {
          title: "ضوابط تحميك من الأخطاء",
          body: "قواعد تطبقها المنصة تلقائيًا عند إنشاء المشروع، وليست مجرد تنبيهات.",
          cards: [
            [
              "القيمة التقديرية سرية",
              "يدخلها شخص محدد فقط، ولا يراها أحد غيره حتى فتح العروض المالية.",
            ],
            [
              "الفصل بين الفني والمالي",
              "المشاريع من 5 ملايين فأكثر تُقدَّم في ملفين، والحد قابل للتعديل.",
            ],
            [
              "تدقيق كفاءة الإنفاق",
              "مراجعة ذكية للوثائق أثناء الإنشاء، مع توجيهك إلى القسم المطلوب تعديله.",
            ],
            [
              "لا إرسال قبل الاكتمال",
              "لا يُرسَل المشروع للاعتماد قبل اكتمال جداول الكميات والحقول الإلزامية.",
            ],
          ],
        },
        en: {
          title: "Controls that can't be skipped",
          body: "Rules the platform enforces while creating a project — not warnings to ignore.",
          cards: [
            [
              "Sealed estimated value",
              "A named person enters it, and nobody else sees it — not even a range — until financial opening.",
            ],
            [
              "Technical/financial split",
              "Projects of 5M SAR or more are submitted in two envelopes; the threshold is configurable.",
            ],
            [
              "Spending-efficiency audit",
              "AI review of the documents during creation, with findings that lead to the right section.",
            ],
            [
              "No incomplete booklet",
              "BoQs are required and mandatory fields block submission for approval until complete.",
            ],
          ],
        },
      },
    ],
  },
  {
    key: "publish",
    ar: {
      title: "الاعتماد والطرح",
      lead: "من الاعتماد الداخلي إلى منافسة منشورة في اعتماد — مع الاستفسارات والملاحق والإلغاء وفق النظام.",
      chips: [
        "سلسلة الاعتماد",
        "اعتماد أو إعادة أو رفض",
        "التعبئة في اعتماد",
        "تسجيل النشر",
        "الاستفسارات",
        "الملاحق والتمديد",
        "الإلغاء النظامي",
        "مركز المراسلات",
      ],
    },
    en: {
      title: "Approval & publishing",
      lead: "From an internal approval chain to a competition published on Etimad, with its inquiries, addenda and statutory cancellation.",
      chips: [
        "Approval chain",
        "Approve / return / reject",
        "Etimad fill",
        "Publishing record",
        "Inquiries",
        "Addenda & extension",
        "Statutory cancellation",
        "Communications center",
      ],
    },
    slides: [
      {
        layout: "hero",
        shot: "p:promo-approvals",
        ar: {
          title: "اعتماد يعرف دائمًا من التالي",
          body: "يمر المشروع على المعتمدين بالترتيب الذي تحدده الجهة. كل معتمد يقرر: يعتمد، أو يعيد مع السبب، أو يرفض مع السبب — ولا أحد يعتمد عمله بنفسه.",
          points: [
            "ترتيب المعتمدين تحدده الجهة",
            "سبب مكتوب لكل إعادة أو رفض",
            "يعود المشروع لصاحبه مع ما يلزم لإكماله",
            "فصل المهام مطبّق تلقائيًا",
          ],
        },
        en: {
          title: "An approval chain that knows who's next",
          body: "The project passes its approvers in the order the entity set, and each approver decides: approve, return with a reason, or reject with a reason — nobody approves their own work.",
          points: [
            "Approver order from entity settings",
            "A written reason for every return and rejection",
            "Back to the step owner, with the way to finish",
            "Separation of duties enforced on the server",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["p:promo-etimad", "p:promo-publishing"],
        ar: {
          kicker: "اعتماد",
          title: "من تنفيذ إلى اعتماد… بدون إعادة كتابة",
          body: "إضافة المتصفح تنقل بيانات الطرح إلى منصة اعتماد مباشرة، ثم يُسجَّل النشر برقمه المرجعي ومواعيده.",
          caps: [
            [
              "التعبئة في اعتماد",
              "بيانات المشروع تنتقل إلى نموذج اعتماد تلقائيًا",
            ],
            ["تسجيل النشر", "الرقم المرجعي ومواعيد الاستفسارات والعروض"],
          ],
        },
        en: {
          kicker: "Etimad",
          title: "From Tanfeeth to Etimad without retyping",
          body: "The browser extension fills Etimad's tender form from the project itself; publishing is then recorded with its reference number and actual dates.",
          caps: [
            [
              "Etimad fill",
              "Tender data moves into Etimad's form from the project file",
            ],
            [
              "Publishing record",
              "Reference number and the inquiry and offer dates as published",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-04-6", "u:ch-04-10"],
        ar: {
          title: "استفسارات منظمة… ومواعيد لا تفوت",
          body: "كل استفسار بموعده وحالته ورده، والردود والملاحق تُكتب وتُعتمد داخل المنصة. ومركز المراسلات يجمع مراسلات كل المشاريع في مكان واحد.",
          caps: [
            ["لوحة الاستفسارات", "المواعيد وحالة كل استفسار ورده"],
            [
              "مركز المراسلات",
              "الاستفسارات من اعتماد وإليه، وطلبات الجهة وخطاباتها",
            ],
          ],
        },
        en: {
          title: "Inquiries on their statutory clock",
          body: "The inquiries board with its basis, dates and counters; replies and addenda are written and approved in the platform, and the communications center gathers inquiries and clarification requests across projects.",
          caps: [
            [
              "Inquiries board",
              "Dates, counters, and each inquiry's status and reply",
            ],
            [
              "Communications center",
              "The inquiry round-trip with Etimad, and the entity's requests with their letters",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "u:ch-04-11",
        ar: {
          title: "طلبات استيضاح بخطابات رسمية",
          body: "اطلب توضيحًا على عرض أو أكثر، وبعد موافقة لجنة الفحص يُرسَل لكل متنافس خطاب رسمي برقم صادر. والردود تصل من بريد الجهة وتُربط بطلبها تلقائيًا.",
          points: [
            "خطاب رسمي برقم صادر لكل متنافس",
            "موافقة اللجنة قبل الإرسال",
            "ربط الردود تلقائيًا من البريد",
            "القيمة التقديرية لا تظهر في أي خطاب",
          ],
        },
        en: {
          title: "Clarification requests with official letters",
          body: "The entity's request on one or more offers — type, points and deadline — is approved by the examination committee, sent as a numbered letter to each bidder, and replies are picked up from the entity's mailbox and matched automatically.",
          points: [
            "An official numbered letter per bidder",
            "Committee approval before sending",
            "Replies matched from the mailbox",
            "The estimate never appears in any letter",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-04-0", "u:ch-04-1"],
        ar: {
          title: "كل مشاريعك… ومراحلها… وإلغاؤها وفق النظام",
          body: "ابحث في المشاريع وصنّفها حسب المرحلة، وافتح أي مشروع لترى أين وصل. وإن احتجت للإلغاء، تختار السبب من الأسباب النظامية بموادها.",
          caps: [
            ["قائمة المشاريع", "البحث والتصفية حسب المرحلة"],
            ["صفحة المشروع", "المراحل وبطاقة «المطلوب الآن»"],
          ],
        },
        en: {
          title: "Every project, its stages, its statutory cancellation",
          body: "The projects list with search and stage filters, and each project with its stage bar — a cancellation request picks its ground from the statutory list with articles and goes to the authority.",
          caps: [
            ["Projects list", "Search and filter by stage"],
            ["Project page", "Title, stage bar and the “Now required” card"],
          ],
        },
      },
    ],
  },
  {
    key: "offers",
    ar: {
      title: "العروض والتقييم",
      lead: "من استلام العروض إلى محضر موقّع: الملفات بجانب ورقة التقييم، والذكاء الاصطناعي يقترح، واللجنة تقرر.",
      chips: [
        "استلام العروض",
        "سحب العروض من اعتماد",
        "ترتيب الملفات وتسميتها",
        "فحص البيانات",
        "النواقص",
        "محضر الفتح",
        "ورقة التقييم",
        "الدرجة المقترحة",
        "مقارنة الأسعار",
        "التوقيعات",
      ],
    },
    en: {
      title: "Offers & evaluation",
      lead: "From receiving offers to a signed minute — the files next to the score sheet, AI proposes, the committee decides.",
      chips: [
        "Offer intake",
        "Pull offers from Etimad",
        "File splitting & naming",
        "Data health",
        "Deficiencies",
        "Opening minute",
        "Score sheet",
        "Suggested score",
        "Price comparison",
        "Signatures",
      ],
    },
    slides: [
      {
        layout: "duo",
        shots: ["u:ch-05-0", "u:ch-05-1"],
        ar: {
          title: "العروض تصلك منظمة",
          body: "تابع الوقت المتبقي لاستلام العروض، واسحب العروض وملفاتها من اعتماد بضغطة واحدة عبر إضافة المتصفح.",
          caps: [
            ["استلام العروض", "الوقت المتبقي على إغلاق التقديم وأعمال المرحلة"],
            [
              "سجل العروض",
              "كل متنافس وملفاته — والسحب مرة ثانية يكمل ولا يكرر",
            ],
          ],
        },
        en: {
          title: "Offers land where they belong",
          body: "The intake stage with time left and its tasks, and the offers register — the browser extension pulls offers and their files from Etimad into Tanfeeth in one click.",
          caps: [
            [
              "Offer intake",
              "Time left until submission closes, and the stage's tasks",
            ],
            [
              "Offers register",
              "Each bidder, files and envelope — a second pull completes, never duplicates",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "p:promo-offer",
        ar: {
          kicker: "ذكاء اصطناعي",
          title: "ملفات العرض مرتبة وجاهزة للقراءة",
          body: "يُقسَّم ملف العرض إلى مستنداته، ويقترح الذكاء الاصطناعي اسمًا لكل مستند، وتظهر الصفحات بجانب ورقة التقييم بدون تحميل.",
          points: [
            "تقسيم الملف الواحد إلى مستنداته",
            "اسم مقترح لكل مستند تؤكده أنت",
            "الصفحات بجانب ورقة التقييم",
            "قراءة مدة سريان العرض بمراجعة بشرية",
          ],
        },
        en: {
          kicker: "AI",
          title: "Offer files read and named",
          body: "An offer attachment is split into its documents by rules, AI proposes each document's name, and pages show as images next to the score sheet instead of downloads.",
          points: [
            "One attachment split into its documents",
            "A “suggested name” per document, confirmed by a user",
            "Offer pages beside the score sheet",
            "Offer validity read under human review",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-05-5", "u:ch-05-6"],
        ar: {
          title: "النواقص والمحاضر… وفق النظام",
          body: "تكشف المنصة ما لا يتطابق في بيانات العرض، وترسل للمتنافس خطاب النواقص بمهلته، وتجهّز محضر فتح العروض بالحضور وفحص المستندات.",
          caps: [
            [
              "فحص البيانات والنواقص",
              "ما لا يتطابق في العرض، واستكمال النواقص في موعدها",
            ],
            ["محضر فتح العروض الفنية", "الحضور وفحص المستندات والتوقيع"],
          ],
        },
        en: {
          title: "Deficiencies and minutes by the book",
          body: "A data-health card flags mismatches, a deficiency notice sends the bidder a letter with its deadline, and the technical opening minute records attendance and document checks.",
          caps: [
            [
              "Data health & deficiencies",
              "What doesn't match, and completing deficiencies on deadline",
            ],
            [
              "Technical opening minute",
              "Attendance, document checks and signing",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "p:promo-evaluation",
        ar: {
          kicker: "ذكاء اصطناعي",
          title: "تقييم أسرع… بدرجة مقترحة ومبرَّرة",
          body: "كل عضو يقيّم كل معيار، وبجانبه درجة مقترحة مع سببها من صفحات العرض ومن تقييمات سابقة مشابهة — جاهزة قبل أن يفتح العضو العرض.",
          points: [
            "درجة كل معيار ضمن حدّه",
            "الاقتراح يفتح لك الصفحة التي استند إليها",
            "تقدّم اللجنة عضوًا بعد عضو",
            "لا تُحتسب إلا الدرجة التي يعتمدها العضو",
          ],
        },
        en: {
          kicker: "AI",
          title: "A score sheet with a suggested score and its basis",
          body: "Each member scores each criterion with a suggested score beside it, grounded in the offer's pages and similar past evaluations — prepared in the background from upload, ready when the member opens it.",
          points: [
            "Each criterion's score within its limits",
            "A suggestion that opens on its source page",
            "Committee progress member by member",
            "Only what the member confirms counts",
          ],
        },
      },
      {
        layout: "hero",
        shot: "p:promo-prices",
        ar: {
          title: "مقارنة أسعار… للجنة فقط",
          body: "بعد فتح العروض المالية، ترى اللجنة كل سعر مقارنةً بالقيمة التقديرية وبما دفعته الجهة سابقًا للبند نفسه، مع تنبيه عند الأسعار المنخفضة بشكل غير طبيعي.",
          points: [
            "كل عرض مقارنةً بالقيمة التقديرية",
            "سعر البند في العقود السابقة",
            "تنبيه عند انخفاض السعر 25% أو أكثر",
            "أي تصحيح للسعر يُسجَّل مع سببه وصاحبه",
          ],
        },
        en: {
          title: "Confidential price comparison",
          body: "After financial opening: prices against the estimate and what the entity paid before for the same item, with an abnormally-low warning — for the committee only.",
          points: [
            "Every offer against the estimate",
            "The item's previous price from contracts and BoQs",
            "A warning at 25% or more below",
            "Post-minute price corrections with reason and author",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-05-11", "p:promo-project-eval"],
        ar: {
          title: "محاضر موقّعة… ومسار واضح",
          body: "المحاضر بصيغتها الرسمية، بتوقيع كل عضو وحضوره، مع إمكانية تفويض التوقيع عند الغياب — ومسار التقييم واضح خطوة بخطوة.",
          caps: [
            ["محضر التقييم الفني", "التوقيعات والحضور والآراء المخالفة"],
            ["مسار التقييم", "المطلوب الآن وقائمة العمل والعرض المختار"],
          ],
        },
        en: {
          title: "Signed minutes, a clear path",
          body: "Minutes in their official format, signed by each member with attendance and delegated signing when absent — and the evaluation path in the project step by step.",
          caps: [
            [
              "Technical evaluation minute",
              "Signatures, attendance and dissenting opinions",
            ],
            [
              "Evaluation path",
              "Now required, the work list and the selected offer",
            ],
          ],
        },
      },
    ],
  },
  {
    key: "award",
    ar: {
      title: "الترسية وإعداد العقد",
      lead: "من قرار الترسية إلى عقد موقّع ومسجّل في اعتماد — بمواعيده النظامية وتظلماته وضماناته.",
      chips: [
        "التأهيل اللاحق",
        "قرار الترسية",
        "إشعارات الترسية",
        "فترة التوقف",
        "التظلمات",
        "الضمان النهائي",
        "إنذار التوقيع",
        "مسودة العقد",
        "تسجيل العقد",
        "ترتيب التوقيع",
      ],
    },
    en: {
      title: "Award & contract preparation",
      lead: "From the award decision to a signed contract registered in Etimad — with its statutory deadlines, grievances and guarantees.",
      chips: [
        "Post-qualification",
        "Award decision",
        "Award notices",
        "Standstill",
        "Grievances",
        "Final guarantee",
        "Signing warning",
        "Draft from template",
        "Contract registration",
        "Signing order",
      ],
    },
    slides: [
      {
        layout: "duo",
        shots: ["u:ch-06-0", "u:ch-06-1"],
        ar: {
          title: "الترسية خطوة بخطوة",
          body: "لوحة واحدة لقرار الترسية وما بعده، وتأهيل لاحق للعرض الأول: يراجع السكرتير أرقام المتنافس، فتُحسب النقاط تلقائيًا (80/20) ويصدر القرار مع سببه.",
          caps: [
            ["لوحة الترسية", "القرار المبدئي وفترة التوقف والخطوات التالية"],
            [
              "التأهيل اللاحق",
              "أرقام المتنافس ونقاطه والقرار، مع نموذج Excel لاعتماد",
            ],
          ],
        },
        en: {
          title: "Award, step by step",
          body: "The award decision board and what follows, and post-qualification of the top offer: the secretary checks the bidder's figures, points follow by threshold, 80/20 with a reasoned decision.",
          caps: [
            ["Award board", "Initial decision, standstill and next steps"],
            [
              "Post-qualification",
              "The bidder's figures, points and decision, with the Etimad Excel",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-06-4", "u:ch-06-5"],
        ar: {
          title: "فترة التوقف والتظلمات… محسوبة بدقة",
          body: "فترة التوقف تُحسب بأيام العمل حسب تقويم الجهة، وكل تظلم يُسجَّل ويُتابَع حتى البت فيه، ولا يُستكمل التعاقد قبل انتهاء المدة.",
          caps: [
            ["فترة التوقف", "العدّاد والتظلمات القائمة وما يمنع الاستكمال"],
            ["تسجيل تظلم", "صاحب التظلم والقرار المتظلَّم منه والمبلغ المدفوع"],
          ],
        },
        en: {
          title: "Standstill and grievances",
          body: "The standstill is counted in working days from the entity's calendar, grievances are recorded and decided on deadline, and contracting can't proceed before the cycle ends.",
          caps: [
            [
              "Standstill",
              "Countdown, open grievances and what blocks completion",
            ],
            [
              "Record a grievance",
              "The complainant, the decision contested and the amount paid",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-06-7", "u:ch-06-8"],
        ar: {
          title: "الضمان… ثم التوقيع… ثم العقد",
          body: "الضمان النهائي بقيمته المطلوبة، وموعد التوقيع وإنذار التأخر في وقته النظامي، ثم مراجعات العقد.",
          caps: [
            [
              "موعد التوقيع والإنذار",
              "الضمان المقدَّم وموعد التوقيع وإنذار التأخر",
            ],
            [
              "مرحلة العقد",
              "المراجعة القانونية والمالية وتسجيل العقد في اعتماد",
            ],
          ],
        },
        en: {
          title: "Guarantee, signing, contract",
          body: "The final guarantee with its required amount, the signing date and its warning on statutory deadlines, then contract preparation with its reviews.",
          caps: [
            [
              "Signing date & warning",
              "Guarantee submitted, signing date and default warning",
            ],
            [
              "Contract stage",
              "Legal and financial review, and Etimad registration",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "u:ch-06-11",
        ar: {
          title: "من المسودة إلى التوقيع",
          body: "تُنشأ مسودة العقد من نموذج Word المعتمد لدى الجهة، وتُعبّأ تلقائيًا ببيانات المشروع والمتعاقد والقيمة، ثم يُسجَّل العقد في اعتماد ويُرتَّب توقيع الأطراف.",
          points: [
            "نماذج عقود معتمدة بحقول تُعبّأ تلقائيًا",
            "مسودة تقرؤها داخل المنصة وتحمّلها",
            "تسجيل العقد في اعتماد",
            "ترتيب التوقيعات وتسجيل كل توقيع",
          ],
        },
        en: {
          title: "From draft to signature",
          body: "The draft is generated from the entity's approved Word template, merged with project, contractor and value data; Etimad registration is then recorded and the parties' signing order arranged.",
          points: [
            "Approved contract templates with merge fields",
            "A draft readable in the platform and downloadable",
            "Etimad registration recorded",
            "Signing order and each signature logged",
          ],
        },
      },
    ],
  },
  {
    key: "contracts",
    ar: {
      title: "تنفيذ العقود",
      lead: "بعد التوقيع يبدأ العمل الحقيقي: المباشرة، والمستخلصات، وأوامر التغيير، والمحتوى المحلي، والضمانات، والتقييم — حتى الاستلام وإغلاق العقد.",
      chips: [
        "بدء الأعمال",
        "المستخلصات",
        "شهادات الإنجاز",
        "تقييم المتعاقد",
        "أوامر التغيير",
        "الإيقاف والاستئناف",
        "التعاقد من الباطن",
        "المحتوى المحلي",
        "الضمانات البنكية",
        "الاستلام والإغلاق",
        "الاتفاقيات الإطارية",
      ],
    },
    en: {
      title: "Contract execution",
      lead: "The contract after signing: commencement, payment certificates, change orders, local content, guarantees and evaluation — through receipt and closeout.",
      chips: [
        "Commencement",
        "Payment certificates",
        "Completion certificates",
        "Contractor evaluation",
        "Change orders",
        "Suspend & resume",
        "Subcontracting",
        "Local content",
        "Bank guarantees",
        "Receipt & closeout",
        "Framework agreements",
      ],
    },
    slides: [
      {
        layout: "hero",
        shot: "p:promo-contract",
        ar: {
          title: "كل عقد… في مساره الصحيح",
          body: "تابع كل العقود وحالاتها، وافتح أي عقد لترى مراحله: بدء الأعمال، والتنفيذ، والمستخلصات، وأوامر التغيير، والاستلام. والمسار يختلف تلقائيًا بين عقود التوريد وعقود الصيانة.",
          points: [
            "كل العقود وحالاتها في جدول واحد",
            "مسار للتوريد ومسار للصيانة والتشغيل",
            "خطاب المباشرة واستلام الموقع",
            "المهل محسوبة حسب أيام العمل",
          ],
        },
        en: {
          title: "The contract on its path",
          body: "The contracts list with its status strip, and each contract by stage: commencement, execution, payment certificates, change orders and receipt — commencement branches by contract type (supply or maintenance).",
          points: [
            "Contract status strip and table",
            "Supply path and maintenance & operation path",
            "Commencement letter and site handover",
            "Deadlines computed on the work calendar",
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-07-2", "u:ch-07-3"],
        ar: {
          title: "مستخلصات مبنية على جداول الكميات",
          body: "يُبنى المستخلص من بنود جداول الكميات بكمياتها وخصوماتها وغراماتها. وشهادة الإنجاز يعبّئها المتعاقد بنفسه عبر رابط خاص.",
          caps: [
            ["مستخلص جديد", "البنود والكميات والخصومات والإجماليات"],
            [
              "طلب شهادة إنجاز",
              "القالب والمعاينة ورابط المتعاقد، ثم مراجعة الموظف",
            ],
          ],
        },
        en: {
          title: "Payment certificates from the BoQ",
          body: "A certificate is built from BoQ items with quantities, deductions, penalties and totals; completion certificates are requested from the contractor through a link they fill themselves.",
          caps: [
            [
              "New payment certificate",
              "Items, quantities, deductions and totals",
            ],
            [
              "Completion certificate request",
              "Template, preview and contractor link, then staff review",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["p:promo-contract-orders", "u:ch-07-5"],
        ar: {
          title: "أوامر التغيير وتقييم الأداء",
          body: "أوامر التغيير بأنواعها وحدودها النظامية حسب نظام العقد، والإيقاف والاستئناف، وتقييم أداء المتعاقد بدرجات موزونة يصبح نهائيًا بعد انتهاء مدة التظلم.",
          caps: [
            ["أوامر التغيير", "النوع والقيمة والمدة والمتبقي من الحد"],
            ["تقييم المتعاقد", "الدرجة الكلية والمعايير الموزونة"],
          ],
        },
        en: {
          title: "Change orders and performance evaluation",
          body: "Change orders by type with statutory caps per the contract's law, suspension and resumption, and contractor evaluation with weighted scores that becomes final after the grievance period.",
          caps: [
            ["Change orders", "Type, value, duration and remaining cap"],
            ["Contractor evaluation", "Overall score and weighted criteria"],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-07-7", "u:ch-07-9"],
        ar: {
          title: "المحتوى المحلي والضمانات",
          body: "تقارير المحتوى المحلي بنموذجها الرسمي يعبّئها المتعاقد عبر رابط، ويتحقق منها المدير وتُصدَّر بصيغة Excel الرسمية. وسجل كامل للضمانات البنكية ومواعيدها.",
          caps: [
            ["المحتوى المحلي", "المستهدف والمحقق والفرق والتقارير"],
            ["ضمان العقد", "التمديد والمصادرة والإفراج وسجل كل إجراء"],
          ],
        },
        en: {
          title: "Local content and guarantees",
          body: "Local content reports in the official form via a contractor link, verified by the manager and exported as the official Excel — and a register of bank guarantees with dates and actions.",
          caps: [
            ["Local content", "Target, achieved, gap and reports"],
            [
              "Contract guarantee",
              "Card, extension, forfeiture, release and history",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-07-10", "p:promo-contract-receipt"],
        ar: {
          title: "حتى آخر يوم في العقد",
          body: "كل الضمانات البنكية في جدول واحد مع تنبيه بما يقترب من الانتهاء، واستلام المشروع بخطوات إغلاقه ومحضره.",
          caps: [
            ["الضمانات البنكية", "الإجماليات والأعداد وقائمة الضمانات"],
            ["استلام المشروع", "خطوات الإغلاق ومحضر الاستلام"],
          ],
        },
        en: {
          title: "To the contract's last day",
          body: "All bank guarantees in one table with what's expiring soon, and project receipt with its closeout steps and minute.",
          caps: [
            ["Bank guarantees", "Totals, counts and the guarantees list"],
            ["Project receipt", "Closeout steps and the receipt minute"],
          ],
        },
      },
      {
        layout: "cards",
        ar: {
          title: "وأكثر من ذلك في التنفيذ",
          body: "حالات خاصة تديرها المنصة بحدودها وموافقاتها، بدل متابعتها خارج النظام.",
          cards: [
            [
              "التعاقد من الباطن",
              "يُسجَّل تحت العقد بحدوده النظامية وموافقة مدير الإدارة المشرفة، مع تقريره.",
            ],
            [
              "الإيقاف والاستئناف",
              "بمدته وسببه، ويُحسب أثره على مدة العقد تلقائيًا.",
            ],
            [
              "الاتفاقيات الإطارية",
              "الاتفاقية وأوامر الشراء منها وفق نموذج وزارة المالية.",
            ],
            [
              "شهادات الإنجاز",
              "رابط للمتعاقد، ومراجعة من الموظف، وسجل بكل الشهادات.",
            ],
          ],
        },
        en: {
          title: "What else the platform runs in execution",
          body: "Exceptional paths with their caps and approvals — never handled outside the system.",
          cards: [
            [
              "Subcontracting",
              "An entity under the contract with its two statutory caps, the supervising manager's approval, and its report.",
            ],
            [
              "Suspend & resume",
              "A change order with duration and reason, its effect computed on the contract term.",
            ],
            [
              "Framework agreements",
              "The agreement and its purchase orders per the Ministry of Finance template.",
            ],
            [
              "Completion certificates",
              "A contractor link, staff review and a register of certificates.",
            ],
          ],
        },
      },
    ],
  },
  {
    key: "parties",
    ar: {
      title: "المتعاقدون والموردون والأسعار",
      lead: "ذاكرة جهتك: مع من تعاملت، وكيف كان أداؤه، وبكم اشتريت — وتتعلم من كل عقد جديد.",
      chips: [
        "سجل المتعاقدين",
        "ملف المتعاقد",
        "الموردون بالرقم الموحد",
        "قوائم الموردين",
        "المنتجات والأسعار",
        "ذاكرة الأسعار",
        "الاستيراد من ملف",
        "الدليل الموحد للتصنيف",
      ],
    },
    en: {
      title: "Contractors, suppliers & prices",
      lead: "The entity's memory: who it worked with, how they performed, and what it paid — learning from every contract.",
      chips: [
        "Contractor register",
        "Contractor profile",
        "Supplier register by unified number",
        "Supplier lists",
        "Products & prices",
        "Price memory",
        "File import",
        "Unified classification",
      ],
    },
    slides: [
      {
        layout: "duo",
        shots: ["u:ch-08-0", "u:ch-08-1"],
        ar: {
          title: "اعرف مع من تتعامل… وكيف كان أداؤه",
          body: "قائمة بأكثر المتعاقدين تعاملًا مع الجهة، وملف لكل متعاقد: عقوده، والزيادات بعد التوقيع، وتقييماته.",
          caps: [
            ["المتعاقدون", "الترتيب والسجل والبحث"],
            ["ملف المتعاقد", "المؤشرات والزيادات بعد التوقيع والتقييم"],
          ],
        },
        en: {
          title: "Who the entity worked with, and how they did",
          body: "A ranking of the most-engaged contractors, and each contractor's profile: contracts, growth after signing, and evaluations.",
          caps: [
            ["Contractors", "Ranking, register and search"],
            [
              "Contractor profile",
              "Indicators, post-signing growth and evaluation",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-08-2", "u:ch-08-5"],
        ar: {
          title: "موردون بالرقم الموحد… وقوائم جاهزة",
          body: "سجل الموردين يعتمد على الرقم الموحد وليس الاسم، وقوائم الموردين تختارها لجنة التأهيل وتستخدمها في أكثر من منافسة.",
          caps: [
            ["سجل الموردين", "البحث والتصنيف والمنافسات والمتعاقد المرتبط"],
            ["قوائم الموردين", "أعضاء كل قائمة ومن يستخدمها"],
          ],
        },
        en: {
          title: "Suppliers by unified number, reusable lists",
          body: "The supplier register links by unified number, never by name, and supplier lists chosen by the qualification committee are reused across competitions.",
          caps: [
            [
              "Supplier register",
              "Segments, search, linked competitions and contractor",
            ],
            ["Supplier lists", "Each list's members and who uses it"],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-08-7", "u:ch-08-8"],
        ar: {
          title: "أسعار تتذكرها المنصة عنك",
          body: "كل بند في جداول الكميات والعقود يُحفظ بسعره ومصدره وتاريخه، فيكون لكل تقدير جديد مرجع حقيقي مما دفعته الجهة فعلًا.",
          caps: [
            ["المنتجات والأسعار", "البحث والتصفية وقائمة البنود"],
            ["ملف البند", "آخر سعر وتاريخه والأسعار السابقة ومصادرها"],
          ],
        },
        en: {
          title: "A catalog that remembers prices",
          body: "Every BoQ and contract item feeds the catalog with its price, source and age, so every new estimate has a reference in what the entity actually paid.",
          caps: [
            ["Products & prices", "Search, filters and item rows"],
            [
              "Item file",
              "Last price and its age, and earlier prices with sources",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-08-10", "u:ch-08-9"],
        ar: {
          title: "الدليل الموحد للتصنيف… كاملًا",
          body: "24,148 رمزًا من الدليل الموحد لتصنيف المنتجات والخدمات، تضيفها إلى سجل البنود بضغطة، مع استيراد البنود من ملف ومعاينتها قبل الحفظ.",
          caps: [
            ["الدليل الموحد للتصنيف", "أقسام الدليل والبحث وبطاقة كل صنف"],
            ["الاستيراد من ملف", "أعمدة الملف ومعناها والمعاينة"],
          ],
        },
        en: {
          title: "The full unified classification",
          body: "24,148 codes from the unified products & services classification, added to the catalog in one click, and file import with a preview before saving.",
          caps: [
            ["Unified classification", "Sections, search and each class card"],
            [
              "Import from file",
              "File columns, their meaning, and the preview",
            ],
          ],
        },
      },
    ],
  },
  {
    key: "tools",
    ar: {
      title: "أدوات العمل اليومي",
      lead: "المهام واللجان والتقارير والدليل النظامي — كل ما يحتاجه الموظف حول المشروع.",
      chips: [
        "المهام والمتابعة",
        "مهام تلقائية",
        "التذكيرات",
        "اللجان وأعضاؤها",
        "إقرار تعارض المصالح",
        "تفويض التوقيع",
        "مركز التقارير",
        "الخريطة النظامية",
        "المصطلحات",
        "مركز التدريب",
      ],
    },
    en: {
      title: "Everyday tools",
      lead: "Tasks, committees, reports and the guide — everything an employee needs around the project.",
      chips: [
        "Tasks & follow-up",
        "Automatic workflow tasks",
        "Reminders",
        "Committees & seats",
        "Conflict declarations",
        "Signature delegation",
        "Reports center",
        "Regulation map",
        "Glossary",
        "Training center",
      ],
    },
    slides: [
      {
        layout: "duo",
        shots: ["u:ch-09-0", "u:ch-09-2"],
        ar: {
          title: "مهام تُنشأ تلقائيًا",
          body: "كل خطوة تنتظر شخصًا تصبح مهمة له بموعدها وسندها النظامي، مع تذكير قبل الموعد — ويمكنك أيضًا إضافة مهامك.",
          caps: [
            ["المهام والمتابعة", "الأعداد وقائمة المهام والمتأخر منها"],
            ["مهمة جديدة", "المسؤول والموعد والمشروع المرتبط"],
          ],
        },
        en: {
          title: "Tasks created by the workflow",
          body: "Every step waiting on someone becomes their task with its legal basis and deadline, with a reminder before it's due — and staff can add their own.",
          caps: [
            ["Tasks & follow-up", "Counters, the task list and overdue items"],
            ["New task", "Assignee, deadline and linked project"],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-09-3", "u:ch-09-4"],
        ar: {
          title: "لجان منظمة… من التشكيل إلى المحضر",
          body: "لكل لجنة قرار تشكيلها وأعضاؤها وأدوارهم ونصابها، مع منع الجمع بين الأدوار المتعارضة، وإقرار تعارض المصالح، وتفويض التوقيع عند الغياب.",
          caps: [
            ["لجان المشاريع", "قرار التشكيل والأعضاء والأدوار والنصاب"],
            ["إضافة عضو", "المرشحون وأدوارهم والتعارضات والصلاحيات الناقصة"],
          ],
        },
        en: {
          title: "Committees with seats and decisions",
          body: "Each committee with its formation decision, members, named seats and quorum; conflicting offices blocked, conflict-of-interest declarations, and delegated signing when absent.",
          caps: [
            [
              "Project committees",
              "Formation decision, members, seats and quorum",
            ],
            [
              "Seat a member",
              "Candidates, their seats, conflicts and missing permissions",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-09-5", "u:ch-09-6"],
        ar: {
          title: "تقارير جاهزة بضغطة",
          body: "مركز للتقارير بمجموعاتها وآخر ما صدر منها، وكل تقرير بفلاتره وصيغته (PDF أو Excel) مع معاينة قبل التحميل.",
          caps: [
            ["مركز التقارير", "مجموعات التقارير وآخر الإصدارات"],
            ["التقرير", "الفلاتر والصيغة والمعاينة والتحميل"],
          ],
        },
        en: {
          title: "Ready-made reports in their format",
          body: "The reports center with its groups and latest outputs, and each report with filters, format (PDF or Excel) and a preview before download.",
          caps: [
            ["Reports center", "Report groups and latest outputs"],
            ["A report", "Filters, format, preview and download"],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-09-10", "u:ch-09-11"],
        ar: {
          title: "النظام واللائحة… بين يديك",
          body: "خريطة لدورة الشراء بمراحلها وموادها النظامية، وقاموس للمصطلحات — ومركز تدريب بدروس يشرحها مدرّب صوتي داخل المنصة.",
          caps: [
            ["الخريطة النظامية", "مراحل الشراء وفصولها وموادها"],
            ["المصطلحات", "البحث والتصنيف وفهرس الحروف"],
          ],
        },
        en: {
          title: "The law and regulation at hand",
          body: "A regulation map of the procurement cycle by stage and article, a glossary with its index — and a training center with lessons explained by a voice coach on the platform itself.",
          caps: [
            ["Regulation map", "Procurement stages, chapters and articles"],
            ["Glossary", "Search, categories and an A–Z index"],
          ],
        },
      },
    ],
  },
  {
    key: "ai",
    ar: {
      title: "مساعد تنفيذ والذكاء الاصطناعي",
      lead: "ذكاء اصطناعي في كل حقل وكل مرحلة — يقترح ويوضح السبب، والقرار دائمًا لك.",
      chips: [
        "مساعد تنفيذ",
        "المحادثة الصوتية",
        "واتساب",
        "زر الذكاء في كل حقل",
        "التعبئة الذكية",
        "جداول الكميات بالذكاء",
        "قراءة العروض",
        "الدرجات المقترحة",
        "تحليل الخطة",
        "تدقيق الضوابط",
      ],
    },
    en: {
      title: "Tanfeeth assistant & AI",
      lead: "AI in every field and every stage — it proposes with its basis, explains, and never decides for anyone.",
      chips: [
        "Tanfeeth assistant",
        "Voice conversation",
        "WhatsApp",
        "AI on every field",
        "Smart fill",
        "AI bills of quantities",
        "Offer reading",
        "Suggested scores",
        "Plan analysis",
        "Controls audit",
      ],
    },
    slides: [
      {
        layout: "cards",
        ar: {
          title: "مساعد تنفيذ: يعرف المنصة والنظام… ويعرفك",
          body: "داخل المنصة، وعلى واتساب، وبالصوت — يجيبك من نصوص النظام واللائحة الموثّقة، لا من الذاكرة.",
          cards: [
            ["يعرف من يسأله", "يعرف دورك وإدارتك ومشاريعك، فيجيبك بما يخصك."],
            [
              "يجيبك بالمادة والصفحة",
              "أسئلة النظام واللائحة من نصوصها الموثّقة.",
            ],
            [
              "ينفّذ بعد تأكيدك",
              "يضيف بندًا للخطة أو يصدر تقريرًا بعد موافقتك.",
            ],
            [
              "بالصوت وعلى واتساب",
              "محادثة صوتية داخل المنصة، ومساعد على واتساب بلهجة سعودية مهنية.",
            ],
          ],
        },
        en: {
          title: "Tanfeeth assistant: knows the platform, the law and you",
          body: "In the platform, on WhatsApp and by voice — it answers from the verified texts of the law and regulation, not from memory.",
          cards: [
            [
              "Knows who's asking",
              "Their role, department and projects, so answers are specific.",
            ],
            [
              "Answers with article and page",
              "Law and regulation questions from verified texts.",
            ],
            [
              "Acts on your confirmation",
              "Adds a plan item or issues a report through a server-written confirmation card.",
            ],
            [
              "By voice and on WhatsApp",
              "Voice conversation in the platform, and a WhatsApp assistant in a professional Saudi register.",
            ],
          ],
        },
      },
      {
        layout: "cards",
        ar: {
          title: "ذكاء في كل مرحلة… تحت إشراف بشري دائمًا",
          body: "لا يُعتمد أي مخرج له أثر مالي أو تعاقدي إلا بعد مراجعة بشرية، وكل اقتراح يأتي مع سببه.",
          cards: [
            ["التخطيط", "تحليل الخطة السنوية وملاحظات واقتراحات قبل الاعتماد."],
            [
              "الإنشاء",
              "تعبئة ذكية، وزر ذكاء في كل حقل، وجداول كميات من وصف الأعمال أو من PDF.",
            ],
            [
              "الضوابط",
              "تدقيق ضوابط كفاءة الإنفاق على وثائق المنافسة أثناء الإنشاء.",
            ],
            [
              "العروض",
              "ترتيب ملفات العرض وتسميتها، وقراءة مدة سريانه، ودرجة مقترحة لكل معيار.",
            ],
            ["العقود", "استخراج بيانات العقد وجدول كمياته بمجرد رفع ملف PDF."],
            ["التدريب", "مدرّب صوتي يشرح المنصة من داخلها، ويجيب عن أسئلتك."],
          ],
        },
        en: {
          title: "AI at every stage — under mandatory human oversight",
          body: "No output with a financial or contractual effect is adopted without explicit human review, and every suggestion carries its explanation and basis.",
          cards: [
            [
              "Planning",
              "Annual plan analysis with notes and suggestions before approval.",
            ],
            [
              "Creation",
              "Smart fill, an AI button on every field, and BoQs from a scope or a PDF.",
            ],
            [
              "Controls",
              "Spending-efficiency controls audit on the competition documents during creation.",
            ],
            [
              "Offers",
              "Splitting and naming offer files, reading validity, and a suggested score per criterion with its basis.",
            ],
            [
              "Contracts",
              "Extracting a PDF contract's data and BoQ on upload.",
            ],
            [
              "Training",
              "A coach that explains the platform on the platform, by voice, and answers “Ask the coach”.",
            ],
          ],
        },
      },
    ],
  },
  {
    key: "governance",
    ar: {
      title: "إعدادات الجهة والحوكمة",
      lead: "جهتك تتحكم في منصتها بالكامل: الهوية، والموظفون، والإدارات، والأدوار، وقواعد العمل — وكل تغيير مسجّل.",
      chips: [
        "ملف الجهة وشعارها",
        "المستخدمون",
        "الإدارات",
        "الأدوار والصلاحيات",
        "سلسلة الاعتماد",
        "نماذج العقود",
        "تقويم العمل",
        "سجل الجهة",
      ],
    },
    en: {
      title: "Entity settings & governance",
      lead: "The entity runs its own platform: identity, staff, departments, roles and business rules — every change logged.",
      chips: [
        "Entity profile & logo",
        "Users",
        "Departments",
        "Roles & permissions",
        "Approval chain",
        "Contract templates",
        "Work calendar",
        "Entity log",
      ],
    },
    slides: [
      {
        layout: "duo",
        shots: ["u:ch-10-0", "u:ch-10-4"],
        ar: {
          title: "كل إعدادات الجهة في مكان واحد",
          body: "أربعة أقسام واضحة: الهوية، والأشخاص والهيكل، وقواعد العمل، والرقابة — والإدارات في شجرة واحدة بمديريها ونوابهم وأعضائها.",
          caps: [
            ["إعدادات الجهة", "الأقسام الأربعة وبطاقة لكل صفحة"],
            ["الإدارات", "شجرة الإدارات ومدير كل إدارة ونائبه وأعضاؤها"],
          ],
        },
        en: {
          title: "One hub for entity settings",
          body: "Four sections — identity, people & structure, business rules, oversight — and departments as a tree with managers, deputies and members.",
          caps: [
            ["Entity settings", "The four sections and a card per page"],
            [
              "Departments",
              "The department tree, each manager, deputy and members",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-10-6", "u:ch-10-7"],
        ar: {
          title: "صلاحيات دقيقة… ومهام مفصولة",
          body: "أنشئ الأدوار التي تحتاجها من صلاحيات مفصلة، مع 115 صلاحية جاهزة متوافقة مع اعتماد، ومنع تلقائي للجمع بين الصلاحيات المتعارضة.",
          caps: [
            ["الأدوار والصلاحيات", "الأدوار وعدد من يحملها"],
            ["صفحة الدور", "الصلاحيات الممنوحة ومن يحمل الدور"],
          ],
        },
        en: {
          title: "Precise permissions with separation of duties",
          body: "Roles the entity builds from granular permissions, a seeded Etimad matrix of 115 permissions, and conflicting permissions blocked on the server.",
          caps: [
            ["Roles & permissions", "Roles and how many hold them"],
            [
              "Role page",
              "Granted permissions, grouped, and who holds the role",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["u:ch-10-8", "u:ch-10-9"],
        ar: {
          title: "قواعد العمل… بيد جهتك",
          body: "حدّد سلسلة اعتماد المشاريع وشاهد مسارها قبل الحفظ، وارفع نماذج العقود المعتمدة بصيغة Word مع دليل الحقول التي تُعبّأ تلقائيًا.",
          caps: [
            ["سلسلة الاعتماد", "خطوات الاعتماد ومعاينة المسار"],
            ["نماذج العقود", "النماذج السارية ودليل الحقول"],
          ],
        },
        en: {
          title: "The entity's business rules in its hands",
          body: "The project approval chain with its steps and a path preview, and approved Word contract templates with a merge-field reference.",
          caps: [
            ["Approval chain", "Approval steps and path preview"],
            [
              "Contract templates",
              "Active templates and the merge-field reference",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "p:promo-logs",
        ar: {
          title: "سجل لا يُمحى",
          body: "كل تغيير في الجهة مسجّل: من قام به، ومتى، وعلى أي سجل — بجملة مفهومة وليست رموزًا تقنية، مع نشاط كل موظف وأوقات حضوره.",
          points: [
            "من فعل ماذا ومتى، لكل تغيير",
            "وصف مفهوم مثل: «وقّع محضر التقييم»",
            "تصفية حسب الموظف والنوع والفترة",
            "نشاط كل موظف وأوقات حضوره",
          ],
        },
        en: {
          title: "A log that can't be erased",
          body: "An audit trail of every change in the entity: who did what, when and on which record — in a sentence a person can read, not a technical path — plus each employee's activity and presence.",
          points: [
            "Actor, time and action for every change",
            "Readable actions: “signed the evaluation minute”",
            "Filter by employee, type and period",
            "Employee activity and presence periods",
          ],
        },
      },
    ],
  },
  {
    key: "law",
    ar: {
      title: "نظام المنافسات الجديد 1448",
      lead: "النظام الجديد جاهز في المنصة قبل نفاذه: كل مشروع يُطبَّق عليه نظامه الصحيح، ولا تخمين فيما ينتظر اللائحة، ومقترحات تجهّز جهتك للانتقال.",
      chips: [
        "نظام كل مشروع",
        "تاريخ النفاذ",
        "سجل القواعد",
        "قيم اللائحة باعتماد ثانٍ",
        "رئيس الجهة والتفويض",
        "أوامر التغيير (المادة 67)",
        "المواءمة مع نظام 1448",
      ],
    },
    en: {
      title: "The 1448 procurement law",
      lead: "The new law in the platform before it takes effect: every record on its version, nothing guessed where the regulation is pending, and the entity prepared with proposals.",
      chips: [
        "Law version per record",
        "Effective from publication",
        "Rule registry",
        "Regulation values, second-person verified",
        "Entity head & delegation",
        "Change orders under Art. 67",
        "Alignment with 1448",
      ],
    },
    slides: [
      {
        layout: "duo",
        shots: ["l:ch-01-0", "l:ch-02-1"],
        ar: {
          title: "نظامان في وقت واحد… ولكل مشروع نظامه",
          body: "كل منافسة تخضع للنظام الذي طُرحت في ظله، وعقدها يتبعها — وليس تاريخ إنشائها. وتاريخ نفاذ نظام 1448 يُسجَّل من نشره في الجريدة الرسمية ويعتمده مستخدم آخر.",
          caps: [
            ["شارة النظام", "«نظام 1440» أو «نظام 1448» بجانب رقم المشروع"],
            ["النظام الحاكم", "حالة النفاذ والقواعد المنتظرة والتفويضات"],
          ],
        },
        en: {
          title: "Two laws at once, each record on its version",
          body: "A competition follows the law it was tendered under, and its contract inherits it — never its creation date. 1448's effective date is recorded from gazette publication and verified by a second user.",
          caps: [
            [
              "Version badge",
              "“Law 1440” or “Law 1448” beside the project number",
            ],
            [
              "Governing law",
              "Activation status, pending rules, classifications, delegations",
            ],
          ],
        },
      },
      {
        layout: "duo",
        shots: ["l:ch-02-4", "l:ch-05-1"],
        ar: {
          title: "ما تحدده اللائحة… لا نخمّنه",
          body: "أي قاعدة تنتظر اللائحة الجديدة تُوقف الإجراء الذي يحتاجها، ولا تُستخدم قيمة النظام القديم بدلًا منها. وأوامر التغيير في عقود 1448 تتبع أنواع المادة 67 وحدودها.",
          caps: [
            ["سجل القواعد", "القواعد المنتظرة ونص الإحالة وسندها"],
            [
              "أوامر التغيير في نظام 1448",
              "خمسة أنواع وحدود المادة 67 (عرض توضيحي)",
            ],
          ],
        },
        en: {
          title: "Regulation values are never guessed",
          body: "A rule pending the new regulation blocks the action that needs it and 1440's value is never used — and change orders on 1448 contracts follow Art. 67's types and caps.",
          caps: [
            [
              "Rule registry",
              "Rules awaiting the regulation, with their delegation text and basis",
            ],
            [
              "Change orders under 1448",
              "Five types and Art. 67 caps (illustrative)",
            ],
          ],
        },
      },
      {
        layout: "hero",
        shot: "f:law-alignment",
        badge: true,
        ar: {
          kicker: "جديد",
          title: "المواءمة مع نظام 1448",
          body: "تراجع المنصة إعدادات جهتك الحالية وتقترح ما يلزم لتتوافق مع النظام الجديد، مع المادة النظامية لكل اقتراح: أين يذهب أعضاء لجنة التأهيل ولجنة فتح العروض، ومن يجمع بين عضوية اللجنة وصلاحية الترسية، وما الذي ينقص قبل النفاذ.",
          points: [
            "وجهة كل عضو ودوره الجديد وسبب التغيير",
            "النقل يتم دفعة واحدة برقم قرار التشكيل",
            "لا دمج للجنة لديها منافسة جارية",
            "قبول الاقتراح أو استبعاده مع ذكر السبب",
          ],
        },
        en: {
          kicker: "New",
          title: "Alignment with the 1448 law",
          body: "Proposals built from the entity's current setup to align it with the new law, each with its basis and strength: where the qualification and separate opening committees' members go, who combines a committee seat with award authority, and what's missing before activation.",
          points: [
            "Each member's destination, role and why it changed",
            "The move is one transaction with the formation decision",
            "No merge of a committee working on a running tender",
            "Apply or dismiss with a reason, and a decision log",
          ],
        },
      },
    ],
  },
];

export const PLATFORM = {
  integrations: {
    ar: {
      title: "التكامل",
      body: "ما يعمل اليوم، وما هو مخطط حسب احتياج كل جهة.",
      live: [
        [
          "اعتماد عبر إضافة المتصفح",
          "تعبئة بيانات الطرح، والاستفسارات، وسحب العروض وملفاتها.",
        ],
        ["واتساب", "مساعد تنفيذ على واتساب، ينفّذ بعد تأكيدك."],
        [
          "البريد الإلكتروني",
          "إشعارات المنصة، والخطابات الرسمية، واستقبال الردود من بريد الجهة.",
        ],
        ["التصدير الرسمي", "ملفات PDF وExcel بنماذج اعتماد والمحتوى المحلي."],
      ],
      next: [
        "نفاذ لتسجيل الدخول",
        "وزارة المالية",
        "التأمينات الاجتماعية",
        "التوقيع الإلكتروني",
        "أنظمة ERP والدخول الموحد",
      ],
      liveLabel: "يعمل الآن",
      nextLabel: "ضمن خطة التكامل",
    },
    en: {
      title: "Integration",
      body: "What works today, and what's on each entity's integration roadmap per its agreement.",
      live: [
        [
          "Etimad via browser extension",
          "Tender data fill, the inquiry round-trip, and pulling offers with their files.",
        ],
        [
          "WhatsApp",
          "The Tanfeeth assistant on WhatsApp, acting on user confirmation.",
        ],
        [
          "Email",
          "Platform notifications, official letters, and replies picked up from the entity's mailbox.",
        ],
        [
          "Official exports",
          "PDF and Excel in Etimad and local-content formats.",
        ],
      ],
      next: [
        "Nafath sign-in",
        "Ministry of Finance",
        "GOSI",
        "E-signature",
        "ERP & SSO",
      ],
      liveLabel: "Live today",
      nextLabel: "On the integration roadmap",
    },
  },
  security: {
    ar: {
      title: "الأمان والاستضافة",
      body: "منصة خاصة بجهتك، وليست منصة مشتركة.",
      cards: [
        [
          "بيئة مستقلة لكل جهة",
          "لكل جهة منصتها وبياناتها، معزولة تمامًا عن غيرها.",
        ],
        [
          "جاهزة للاستضافة داخل المملكة",
          "بما يتوافق مع متطلبات إقامة البيانات الحكومية.",
        ],
        [
          "دخول آمن",
          "كلمات مرور مشفّرة بأحدث المعايير، وجلسات تتجدد بأمان مع كل استخدام.",
        ],
        [
          "صلاحيات وفصل مهام",
          "صلاحيات دقيقة، ومنع تلقائي للتعارض، ولا أحد يعتمد عمله بنفسه.",
        ],
        ["سجل تدقيق كامل", "كل إجراء مسجّل بمن قام به ووقته وما تغيّر."],
        [
          "بيئة تجريبية منفصلة",
          "كل تحديث يُختبر أولًا قبل وصوله إلى بيئة التشغيل.",
        ],
      ],
    },
    en: {
      title: "Security & hosting",
      body: "A platform per entity, not a shared one.",
      cards: [
        [
          "An isolated deployment per entity",
          "Each government entity gets its own isolated stack and data — no multi-tenancy.",
        ],
        [
          "Designed for in-Kingdom hosting",
          "Data residency aligned with government requirements.",
        ],
        [
          "Protected sign-in",
          "Argon2id passwords, and refresh tokens rotated on every use and stored only hashed.",
        ],
        [
          "Permissions and separation of duties",
          "Granular permissions, conflicts blocked on the server, nobody approves their own work.",
        ],
        [
          "Full audit trail",
          "Every action with its actor, time and what changed.",
        ],
        [
          "Separate staging environment",
          "Every change passes a staging environment before production.",
        ],
      ],
    },
  },
};

/** فهرس الخصائص — كل خاصية في سطر، بأبوابها. */
export const INDEX = {
  ar: {
    title: "كل الخصائص في صفحة",
    groups: [
      [
        "مساحة العمل",
        [
          "لوحة معلومات بالقرارات والمراحل وحالة العقود",
          "شريط مراحل المشروع وبطاقة «المطلوب الآن»",
          "بحث سريع يوصلك لأي صفحة",
          "إشعارات داخل المنصة وعلى البريد",
          "سبب الإعادة أعلى المشروع",
          "هوية الجهة: الخطوط والألوان وحجم النص",
          "التاريخ الهجري والميلادي",
          "واجهة الجوال وتطبيق «تنفيذ»",
        ],
      ],
      [
        "الخطة السنوية",
        [
          "إعلان الخطة بفترة تقديم محددة",
          "مشاركة الإدارات واعتماد مديريها",
          "المراجعة والاعتماد النهائي",
          "خطط من سنة إلى خمس سنوات",
          "طلبات تعديل الخطة",
          "مشاريع خارج الخطة باعتماد خاص",
          "متابعة المتأخر ونسبة الإنجاز",
          "تحليل الخطة بالذكاء الاصطناعي",
        ],
      ],
      [
        "إنشاء المشروع والكراسة",
        [
          "ربط المشروع بالخطة",
          "بيانات الطرح بخطوات اعتماد",
          "العناوين من ملف الجهة تلقائيًا",
          "مراجعة كفاءة الإنفاق والاستثناءات",
          "جداول الكميات: استيراد وإنشاء وإكمال",
          "الكراسة للطباعة وPDF وHTML",
          "بيانات التأهيل",
          "التعبئة الذكية والمراجعة قبل الإرسال",
          "سرية القيمة التقديرية",
          "الفصل بين الفني والمالي من 5 ملايين",
          "تدقيق ضوابط كفاءة الإنفاق",
        ],
      ],
      [
        "الاعتماد والطرح",
        [
          "سلسلة اعتماد بقرار وسبب",
          "فصل المهام تلقائيًا",
          "التعبئة في اعتماد عبر الإضافة",
          "تسجيل النشر ومواعيده",
          "الاستفسارات والردود في مواعيدها",
          "الملاحق وتمديد المواعيد",
          "الإلغاء وفق الأسباب النظامية",
          "مركز المراسلات وطلبات الاستيضاح",
          "خطابات رسمية بأرقام صادرة",
        ],
      ],
      [
        "العروض والتقييم",
        [
          "استلام العروض والوقت المتبقي",
          "سحب العروض وملفاتها من اعتماد",
          "ترتيب الملفات وتسميتها بالذكاء",
          "فحص البيانات وإشعار النواقص",
          "محاضر فتح العروض الفنية والمالية",
          "ورقة التقييم والدرجة المقترحة",
          "تقدّم اللجنة عضوًا بعد عضو",
          "مقارنة الأسعار للجنة فقط",
          "تنبيه الأسعار المنخفضة",
          "محاضر موقّعة وتفويض التوقيع",
        ],
      ],
      [
        "الترسية والعقد",
        [
          "التأهيل اللاحق ونموذج اعتماد",
          "قرار الترسية وإشعاراته",
          "فترة التوقف بأيام العمل",
          "التظلمات في مواعيدها",
          "الضمان النهائي وإنذار التوقيع",
          "مسودة العقد من نموذج Word",
          "تسجيل العقد في اعتماد",
          "ترتيب التوقيعات",
        ],
      ],
      [
        "تنفيذ العقود",
        [
          "مسار للتوريد ومسار للصيانة",
          "المستخلصات من جداول الكميات",
          "شهادات الإنجاز برابط للمتعاقد",
          "تقييم المتعاقد بدرجات موزونة",
          "أوامر التغيير بحدودها",
          "الإيقاف والاستئناف",
          "التعاقد من الباطن",
          "المحتوى المحلي (نموذج ن.3.2)",
          "الضمانات البنكية",
          "الاستلام وإغلاق العقد",
          "الاتفاقيات الإطارية وأوامر الشراء",
        ],
      ],
      [
        "المتعاقدون والأسعار",
        [
          "سجل المتعاقدين وملفاتهم",
          "الموردون بالرقم الموحد",
          "قوائم الموردين",
          "سجل المنتجات وذاكرة الأسعار",
          "الاستيراد من ملف",
          "الدليل الموحد للتصنيف (24,148 رمزًا)",
        ],
      ],
      [
        "أدوات العمل",
        [
          "المهام والتذكيرات",
          "مهام تُنشأ تلقائيًا من سير العمل",
          "اللجان وأعضاؤها ونصابها",
          "إقرار تعارض المصالح",
          "مركز التقارير PDF وExcel",
          "الخريطة النظامية والمصطلحات",
          "مركز التدريب بمدرّب صوتي",
        ],
      ],
      [
        "الذكاء الاصطناعي",
        [
          "مساعد تنفيذ بالسند النظامي",
          "المحادثة الصوتية",
          "المساعد على واتساب",
          "زر الذكاء في كل حقل",
          "استخراج بيانات العقد من PDF",
          "إشراف بشري على كل مخرج",
        ],
      ],
      [
        "الحوكمة",
        [
          "ملف الجهة وشعارها",
          "المستخدمون والإدارات",
          "أدوار من صلاحيات مفصلة",
          "115 صلاحية متوافقة مع اعتماد",
          "سلسلة الاعتماد ونماذج العقود",
          "تقويم العمل والإجازات",
          "سجل تدقيق مفهوم",
        ],
      ],
      [
        "نظام 1448",
        [
          "نظام كل مشروع حسب تاريخ طرحه",
          "تاريخ النفاذ باعتماد ثانٍ",
          "سجل القواعد وقيم اللائحة",
          "رئيس الجهة والتفويض",
          "أوامر التغيير وفق المادة 67",
          "المواءمة مع نظام 1448",
        ],
      ],
    ],
  },
  en: {
    title: "Every feature on one page",
    groups: [
      [
        "Workspace",
        [
          "Dashboard of decisions, stages and contract health",
          "Project stage bar and “Now required” card",
          "Go to… one search for every page",
          "In-app and email notifications",
          "Decision notice on returned projects",
          "Appearance: fonts, colors, corners, text size",
          "Hijri and Gregorian dates",
          "Mobile interface and Tanfeeth app",
        ],
      ],
      [
        "Annual plan",
        [
          "Announcement with a computed window",
          "Department submissions and manager approval",
          "Review and final approval",
          "Plans of one to five years",
          "Plan amendment requests",
          "Out-of-plan requests with their own approval",
          "Behind-plan tracking and linkage rate",
          "AI plan analysis",
        ],
      ],
      [
        "Creation & booklet",
        [
          "Project linked to a plan item",
          "Tender data wizard in Etimad's steps",
          "Addresses locked from the entity profile",
          "Spending efficiency review and exceptions",
          "BoQs: import, generate, complete",
          "Booklet to print, PDF and HTML",
          "Qualification data with its round",
          "Smart fill and validation checklist",
          "Sealed estimated value",
          "Technical/financial split at 5M SAR",
          "Spending-efficiency controls audit",
        ],
      ],
      [
        "Approval & publishing",
        [
          "Approval chain with decision and reason",
          "Separation of duties on the server",
          "Etimad fill via the extension",
          "Publishing record and dates",
          "Inquiries and replies on deadline",
          "Addenda and deadline extensions",
          "Cancellation on statutory grounds",
          "Communications center & clarifications",
          "Official letters with outgoing numbers",
        ],
      ],
      [
        "Offers & evaluation",
        [
          "Offer intake and countdown",
          "Pull offers and files from Etimad",
          "AI file splitting and naming",
          "Data health and deficiency notices",
          "Technical and financial opening minutes",
          "Score sheet and suggested score",
          "Committee progress member by member",
          "Confidential price comparison",
          "Abnormally-low offer warning",
          "Signed minutes and delegation",
        ],
      ],
      [
        "Award & contract",
        [
          "Post-qualification and Etimad form",
          "Award decision and notices",
          "Standstill in working days",
          "Grievances on deadline",
          "Final guarantee and signing warning",
          "Contract draft from a Word template",
          "Contract registration in Etimad",
          "Signing order",
        ],
      ],
      [
        "Contract execution",
        [
          "Supply and maintenance paths",
          "Payment certificates from the BoQ",
          "Completion certificates via contractor link",
          "Weighted contractor evaluation",
          "Change orders with caps",
          "Suspend and resume",
          "Subcontracting",
          "Local content form N.3.2",
          "Bank guarantees",
          "Receipt and closeout",
          "Framework agreements and POs",
        ],
      ],
      [
        "Parties & prices",
        [
          "Contractor register and profiles",
          "Suppliers by unified number",
          "Supplier lists",
          "Catalog and price memory",
          "Import from file",
          "Unified classification (24,148 codes)",
        ],
      ],
      [
        "Work tools",
        [
          "Tasks and reminders",
          "Automatic workflow tasks",
          "Committees, seats and quorum",
          "Conflict-of-interest declarations",
          "Reports center, PDF and Excel",
          "Regulation map and glossary",
          "Training center with a voice coach",
        ],
      ],
      [
        "AI",
        [
          "Tanfeeth assistant with legal basis",
          "Voice conversation",
          "Assistant on WhatsApp",
          "AI button on every field",
          "PDF contract data extraction",
          "Mandatory human oversight on every output",
        ],
      ],
      [
        "Governance",
        [
          "Entity profile and logo",
          "Users and departments",
          "Roles from granular permissions",
          "Etimad permission matrix (115)",
          "Approval chain and contract templates",
          "Work calendar and holidays",
          "Readable audit trail",
        ],
      ],
      [
        "1448 law",
        [
          "Law version per record",
          "Activation from publication, second-person verified",
          "Rule registry and regulation values",
          "Entity head and delegation",
          "Change orders under Art. 67",
          "Alignment with the 1448 law",
        ],
      ],
    ],
  },
};

export const CLOSING = {
  ar: {
    title: "تنفيذ",
    line: "وضوح في الإجراء… وثقة في القرار.",
    body: "من الخطة السنوية حتى إغلاق العقد، في منصة واحدة بهوية جهتك ووفق أنظمتها.",
    cta: "دعنا نعرض لك تنفيذ على أحد مشاريعك.",
  },
  en: {
    title: "Tanfeeth",
    line: "Clarity in procedure. Confidence in decisions.",
    body: "From the annual plan to contract closeout, in one platform with your entity's identity and on its law.",
    cta: "Let us show you Tanfeeth on one of your own projects.",
  },
};
