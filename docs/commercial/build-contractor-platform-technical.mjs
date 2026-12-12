// منصة المقاولين — الخصائص والتكامل مع تنفيذ → contractor-platform-ar.pdf
// Source of truth: the Sheet https://claude.ai/artifact/RftjVEAe4VGg7K9SG3CeXA (revision 5).
// Run: node docs/commercial/build-contractor-platform-technical.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const font = (f) => "file://" + path.join(here, "fonts", f);

// ---------- data ----------
// [id, area, feature, what, integration, direction, phase, existing, reuse, days, note]
const F = [
  ["CP-01","الحساب والربط","تسجيل المنشأة والتحقق منها","تسجّل شركة المقاولات بالسجل التجاري والرقم الموحد (700)، ويُتحقق من بياناتها تلقائيًا، ويدخل المالك بالنفاذ الوطني.","تُطابَق المنشأة مع سجل المقاولين عند كل جهة بالرقم الموحد فقط، فيظهر عند الجهة أن هذا المقاول «مرتبط بمنصة المقاولين».","في الاتجاهين",1,"جديد","auth، contractor-registry",6,"الربط بالرقم الموحد أو السجل فقط، لا بالاسم. يحتاج تكامل واثق والنفاذ الوطني."],
  ["CP-02","الحساب والربط","فريق المنشأة والصلاحيات","يضيف المالك موظفيه (مدير عقود، مسعّر، محاسب، مهندس موقع) ويحدد صلاحيات كل واحد والمشاريع التي يراها.","الصلاحيات لا تنتقل لتنفيذ؛ لكن كل رد يصل للجهة يحمل اسم من أرسله من فريق المقاول وصفته.","مستقلة",1,"موجود داخل تنفيذ","rbac، users",5,""],
  ["CP-03","الحساب والربط","الجهات المرتبطة","صفحة تعرض الجهات الحكومية التي يتعامل معها المقاول، وحالة الربط مع كل جهة.","الربط تفتحه الجهة: دعوة المقاول من صفحة العقد في تنفيذ تصل للمنصة، فيقبلها المقاول ويرتبط حسابه بتلك الجهة. ويمكن للمقاول أن يطلب الربط فتوافق الجهة.","في الاتجاهين",1,"موجود برابط مؤقت","contractors (الدعوات، التسجيل، قائمة عقودي)",8,"لا يرى المقاول أي شيء من جهة قبل موافقتها."],
  ["CP-04","الحساب والربط","ملف المنشأة ووثائقها","خزنة للسجل التجاري وشهادات الزكاة والتأمينات والسعودة والضريبة والغرفة وشهادة التصنيف، مع تنبيه قبل انتهاء كل وثيقة.","عندما تطلب الجهة وثائق التأهيل أو التعاقد، يشاركها المقاول بضغطة من الخزنة، فتصل للجهة النسخة السارية مع تاريخ انتهائها.","من المنصة إلى تنفيذ",1,"جديد","storage، notifications",7,"المشاركة بموافقة المقاول في كل طلب. تكامل التأمينات الاجتماعية لاحقًا."],
  ["CP-05","قبل الترسية","رادار المنافسات","يجمع منافسات اعتماد المناسبة لنشاط المقاول وتصنيفه ومنطقته في قائمة واحدة مع مواعيدها.","الجهات التي تفعّل ذلك تنشر بنود خطتها السنوية المعلنة كـ«فرص قادمة» قبل طرحها، فيستعد المقاول مبكرًا.","من اعتماد",2,"موجود في أداة منفصلة","الإضافة (قراءة صفحات اعتماد)، planning",10,"تُنشر بنود الخطة المعلنة فقط، بلا قيمة تقديرية."],
  ["CP-06","قبل الترسية","قرار الدخول في المنافسة","يقيّم الذكاء الاصطناعي ملاءمة المنافسة للمقاول: التصنيف، والطاقة الحالية، والضمانات، والمحتوى المحلي، وسجل الفوز، ثم يقترح «ادخل» أو «لا تدخل» مع الأسباب.","لا ربط؛ يعتمد على بيانات المقاول نفسه وعلى الكراسة.","مستقلة",2,"جديد","assistant، kpis",5,"توصية فقط، والقرار للمقاول."],
  ["CP-07","قبل الترسية","تحليل الكراسة","يرفع المقاول كراسة الشروط PDF، فيستخرج النظام النطاق والمتطلبات والمواعيد والغرامات والضمانات ومتطلبات المحتوى المحلي، ويعلّم البنود الغامضة أو الخطرة مع اقتباس موضعها.","لا يحتاج ربطًا لأن الكراسة تأتي من اعتماد. وإن كانت صادرة من تنفيذ، تصل بنودها منظّمة مباشرة بدل قراءة PDF.","من اعتماد",1,"موجود في أداة منفصلة","booklet-lab، قارئ PDF العربي، المراجع الآلي",6,"كل معلومة مستخرجة معها اقتباس من الكراسة كدليل."],
  ["CP-08","قبل الترسية","الاستفسارات","يصوغ الذكاء الاصطناعي أسئلة الاستفسار من البنود الغامضة، ويرسلها المقاول عبر اعتماد.","تصل إجابات الجهة وملاحق الكراسة التي أصدرتها في تنفيذ إلى ملف المنافسة عند المقاول، مع إبراز ما تغيّر في الكراسة.","من تنفيذ إلى المنصة",2,"موجود داخل تنفيذ","communications",4,"الإجابات والملاحق معلنة لكل المتنافسين. التقديم الرسمي يبقى على اعتماد."],
  ["CP-09","قبل الترسية","تسعير جدول الكميات","يستورد جدول الكميات من الكراسة أو من Excel، ويسعّر المقاول كل بند من مكتبة أسعاره، مع المصاريف العامة والربح والضريبة وفحص الحسابات قبل التقديم.","لا ربط مطلقًا مع أسعار الجهات أو القيمة التقديرية؛ جدار فصل كامل.","مستقلة",1,"موجود في أداة منفصلة","booklet-lab، catalog",9,"أخطر نقطة: أي تسرّب من منصة الأسعار الحكومية يُسقط ثقة الجهات في تنفيذ."],
  ["CP-10","قبل الترسية","حاسبة المحتوى المحلي","يحسب نسبة المحتوى المحلي المتوقعة للعرض من توزيع التكاليف، ويقارنها بالحد المطلوب في الكراسة.","يستخدم نفس المعادلة الموزونة التي تستخدمها الجهة في تنفيذ، فيعرف المقاول رقمه كما ستراه الجهة.","مستقلة",2,"موجود داخل تنفيذ","contracts (المحتوى المحلي)",5,""],
  ["CP-11","قبل الترسية","الضمان الابتدائي","يتابع ضمان العرض: البنك، والقيمة، وتاريخ الانتهاء، وموعد الاسترداد.","عند إعلان النتيجة في تنفيذ يصل للمقاول تنبيه «يمكنك استرداد الضمان» أو «مطلوب الضمان النهائي».","من تنفيذ إلى المنصة",2,"جديد","notifications",3,"تصل للمقاول نتيجته هو فقط."],
  ["CP-12","قبل الترسية","فحص اكتمال العرض قبل التقديم","يطابق ملفات العرض مع متطلبات الكراسة (الوثائق، فصل الفني عن المالي، التوقيعات، المدد) ويعطي قائمة نواقص قبل الرفع على اعتماد.","لا ربط؛ التقديم يبقى على اعتماد.","مستقلة",2,"موجود داخل تنفيذ","مستندات العروض، قاعدة BR-01",6,"قاعدة فصل الفني عن المالي (BR-01) هي نفسها المستخدمة عند الجهة."],
  ["CP-13","قبل الترسية","طلبات التوضيح وتصحيح العروض","يستقبل طلب لجنة الفحص لتوضيح أو تصحيح حسابي في العرض مع المهلة، ويرد عليه من المنصة.","الطلب الذي تنشئه اللجنة في تنفيذ يصل لصندوق المقاول، ورده يعود لسجل العرض عند اللجنة مع وقت الرد.","في الاتجاهين",1,"موجود برابط مؤقت","competitions (تصحيح العروض)",4,""],
  ["CP-14","قبل الترسية","النتائج وتحليل الخسارة","يسجل نتيجة كل منافسة، ويحلل أسباب الخسارة بمقارنة سعره بسعر الترسية المعلن.","تصل نتيجة المقاول (ترسية أو عدمها) من تنفيذ فور اعتمادها.","من تنفيذ إلى المنصة",2,"جديد","reports، kpis",4,"لا تصل عروض المنافسين ولا محاضر اللجنة؛ فقط ما يُعلن رسميًا."],
  ["CP-15","الترسية والتعاقد","إشعار الترسية والضمان النهائي","يستقبل إشعار الترسية، ويرفع الضمان النهائي قبل انتهاء المهلة النظامية مع عداد للوقت المتبقي.","الضمان المرفوع يدخل مباشرة في خطوة «الترسية ← الضمان ← التوقيع» عند الجهة للتحقق منه.","في الاتجاهين",2,"موجود داخل تنفيذ","الإجراءات النظامية",5,"التحقق من الضمان مع البنك يبقى عند الجهة."],
  ["CP-16","الترسية والتعاقد","مراجعة العقد وتوقيعه","يستقبل مسودة العقد، ويعلّم الذكاء الاصطناعي البنود المختلفة عن الكراسة، ثم يوقّع المقاول.","المسودة المولّدة في تنفيذ تصل للمقاول، وملاحظاته أو توقيعه يعود لملف العقد. تسجيل العقد في اعتماد يبقى على الجهة.","في الاتجاهين",2,"موجود داخل تنفيذ","contracts (القوالب والمسودة)",6,"ملاحظات الذكاء الاصطناعي توصيات يراجعها إنسان."],
  ["CP-17","الترسية والتعاقد","خطاب البدء وتسليم الموقع","يستقبل خطاب المباشرة ومحضر تسليم الموقع، فيبدأ عنده عداد مدة العقد.","تاريخ البدء المعتمد في تنفيذ (توريد أو صيانة حسب القاعدة BR-02) يصل للمقاول، وتُحسب منه كل المواعيد اللاحقة.","من تنفيذ إلى المنصة",2,"موجود داخل تنفيذ","contracts، قاعدة BR-02",3,""],
  ["CP-18","تنفيذ العقد","صندوق العقود الموحد","كل عقود المقاول مع كل الجهات في مكان واحد: الحالة، والقيمة، والمصروف، والمتبقي، والمواعيد القادمة، والمطلوب منه الآن.","كل جهة مرتبطة ترسل عقودها مع هذا المقاول فقط، وتتحدث حالتها تلقائيًا مع كل خطوة في سير العمل.","من تنفيذ إلى المنصة",1,"موجود داخل تنفيذ","contractors، contracts",6,"الميزة التي لا يقدمها غيرنا: جهات متعددة في صندوق واحد."],
  ["CP-19","تنفيذ العقد","المستخلصات","يجهّز المقاول المستخلص من نسب الإنجاز على جدول الكميات، ويرفق المستندات ويرسله، ويتابع مراحل اعتماده وصرفه.","المستخلص يُنشأ في تنفيذ بحالة «مُقدَّم» ويدخل سلسلة الاعتماد؛ الإرجاع يعود للمقاول مع السبب، والصرف يظهر له فور تسجيله.","في الاتجاهين",1,"موجود داخل تنفيذ","contracts (المستخلصات)",12,"اليوم يُدخل موظف الجهة المستخلص نيابة عن المقاول."],
  ["CP-20","تنفيذ العقد","شهادة الإنجاز","يستقبل طلب شهادة الإنجاز ويعبّئ النموذج (النسبة الكلية، ونسبة كل بند، والملف المطلوب).","طلب الجهة يصل للصندوق بدل الرابط المؤقت، والرد يدخل مراجعة الموظف (قبول، أو إرجاع مع السبب).","في الاتجاهين",1,"موجود برابط مؤقت","contracts (رابط شهادة الإنجاز)",3,""],
  ["CP-21","تنفيذ العقد","تقارير المحتوى المحلي","يعبّئ تقرير المحتوى المحلي الدوري (نموذج ن.3.2) من بيانات مصروفاته.","الطلب يصل من الجهة، والتقرير يعود لتحقق المدير والتصدير الرسمي بصيغة Excel عندها.","في الاتجاهين",1,"موجود برابط مؤقت","contracts (المحتوى المحلي)",4,""],
  ["CP-22","تنفيذ العقد","الخطابات والمراسلات الرسمية","صندوق خطابات رسمي لكل عقد، يستقبل الخطابات ويرد عليها بخطاب مرقّم.","خطابات التوضيح من وحدة المراسلات في تنفيذ تصل برقمها المرجعي، والرد يعود مربوطًا بنفس الخطاب بدل البريد الإلكتروني.","في الاتجاهين",1,"موجود داخل تنفيذ","communications",6,"كل خطاب رسمي يحمل رقمًا مرجعيًا (R-09)."],
  ["CP-23","تنفيذ العقد","الملاحظات والعيوب","يرى ملاحظات الجهة على التنفيذ، ويرد على كل ملاحظة بإثبات المعالجة (صور ومستندات) حتى تغلقها الجهة.","الملاحظة تُفتح في تنفيذ وتصل للمقاول، وإثبات المعالجة يعود لنفس الملاحظة، والإغلاق قرار الجهة.","في الاتجاهين",1,"موجود داخل تنفيذ","contracts (الملاحظات)",5,""],
  ["CP-24","تنفيذ العقد","أوامر التغيير والتمديد والإيقاف","يطلب المقاول تمديدًا أو تعديلًا مع المبررات، أو يستقبل أمر تغيير من الجهة ليقبله.","الطلب يدخل وحدة أوامر التغيير في تنفيذ بسلسلة اعتمادها، والقرار وسببه يعودان للمقاول.","في الاتجاهين",2,"موجود داخل تنفيذ","contracts (أوامر التغيير)",6,""],
  ["CP-25","تنفيذ العقد","التعاقد من الباطن","يطلب الموافقة على مقاول باطن مع بياناته ونطاقه وقيمته، وينبهه النظام بالسقف النظامي.","الطلب يذهب لاعتماد مدير الإدارة المشرفة في تنفيذ، مع فحص سقفي 30% و50%.","في الاتجاهين",2,"موجود داخل تنفيذ","contracts (التعاقد من الباطن)",4,""],
  ["CP-26","تنفيذ العقد","تقارير التقدم والجدول الزمني","يرفع تقارير إنجاز دورية مع صور الموقع ويحدّث الجدول الزمني.","إن فعّلت الجهة ذلك، يظهر التقدم في صفحة العقد عندها ويدخل في تقييم المقاول.","من المنصة إلى تنفيذ",3,"جديد","contracts، storage",6,""],
  ["CP-27","تنفيذ العقد","الضمانات والتأمينات","يتابع الضمان النهائي وضمان الدفعة المقدمة والتأمينات وتواريخ انتهائها، وينبّه قبل الانتهاء بوقت كافٍ.","التجديد المرفوع يصل للجهة، وتنبيه قرب الانتهاء يظهر عند الطرفين.","في الاتجاهين",2,"جديد","notifications، work-calendar",4,""],
  ["CP-28","تنفيذ العقد","الغرامات والحسميات","يرى كل غرامة أو حسم على مستخلصاته مع سببه وسنده، ويقدّم اعتراضًا مسببًا.","الحسم المسجل في تنفيذ يظهر للمقاول، والاعتراض يعود للجهة كطلب يحتاج قرارًا.","في الاتجاهين",2,"جديد","contracts (المستخلصات)",3,""],
  ["CP-29","تنفيذ العقد","الاستلام وإقفال العقد","يطلب الاستلام الابتدائي ثم النهائي، ويتابع الإفراج عن الضمان وإقفال العقد.","الطلب يدخل مسار إقفال العقد في تنفيذ (من الانتهاء حتى الاستلام النهائي)، وكل خطوة تظهر للمقاول.","في الاتجاهين",2,"موجود داخل تنفيذ","محرك سير عمل العقود",5,""],
  ["CP-30","تنفيذ العقد","تقييم الأداء","يرى تقييم الجهة لأدائه في كل عقد، ويرد عليه، ويبني سجلًا يستخدمه في منافساته القادمة.","التقييم المعتمد في تنفيذ يصل للمقاول عن عقوده هو فقط.","من تنفيذ إلى المنصة",3,"موجود داخل تنفيذ","contracts (تقييم المتعاقد)",3,"الجهة تقرر متى يصبح التقييم مرئيًا للمقاول."],
  ["CP-31","أوامر الشراء","أوامر الشراء ضمن الاتفاقيات الإطارية","يستقبل أوامر الشراء الصادرة على الاتفاقية الإطارية، ويؤكدها، ويسجّل التسليم والفوترة.","أمر الشراء الصادر في تنفيذ يصل للمورد، وتأكيده والتسليم يعودان للجهة.","في الاتجاهين",3,"موجود داخل تنفيذ","framework-agreements",8,""],
  ["CP-32","إدارة المنشأة","مكتبة الأسعار والتكاليف","سجل بنود المقاول وأسعاره، يتعلّم من جداول كمياته وعقوده السابقة، ومصنّف بدليل التصنيف الموحد.","لا ربط؛ بيانات المقاول وحده.","مستقلة",1,"موجود داخل تنفيذ","catalog، دليل التصنيف الموحد",6,"أساس التسعير في CP-09."],
  ["CP-33","إدارة المنشأة","التدفق النقدي","يتوقع التحصيلات من المستخلصات المعلقة، وتكلفة الضمانات، والالتزامات، شهرًا بشهر.","يُبنى على حالات المستخلصات والصرف القادمة من تنفيذ، فيكون التوقع واقعيًا.","من تنفيذ إلى المنصة",3,"جديد","reports",5,""],
  ["CP-34","إدارة المنشأة","لوحة الإدارة","نسبة الفوز، والأعمال القائمة، والمستحقات، والوثائق القريبة من الانتهاء، وأداء كل مشروع.","تتغذى من بيانات العقود والمستخلصات المتزامنة.","مستقلة",3,"موجود داخل تنفيذ","kpis، reports",6,""],
  ["CP-35","إدارة المنشأة","المساعد الذكي (ويب وواتساب)","يسأل المقاول عن أي منافسة أو عقد أو موعد، ويسأل عن حقوقه في النظام ولائحته (مثل تأخر الصرف).","يقرأ فقط ما وصل من الجهات المرتبطة، ولا يصل لأي بيانات داخلية عند الجهة.","مستقلة",2,"موجود داخل تنفيذ","assistant، whatsapp، فهرس النظام ولائحة 1448",8,"كل إجابة نظامية معها رقم المادة."],
  ["CP-36","إدارة المنشأة","التقويم والتنبيهات","كل المواعيد في تقويم واحد: آخر موعد للاستفسار والتقديم، وانتهاء الضمانات والوثائق، ومواعيد التقارير والمستخلصات.","مواعيد الجهات المرتبطة تُضاف تلقائيًا وتتحدث إن غيّرتها الجهة.","من تنفيذ إلى المنصة",1,"موجود داخل تنفيذ","work-calendar، notifications، tasks",3,""],
  ["CP-37","البنية والتكامل","بوابة الربط مع نسخ تنفيذ","خدمة مركزية تسجّل كل نسخة من تنفيذ (كل جهة) وتنقل الأحداث بينها وبين المنصة موقّعة ومشفّرة، مع إعادة المحاولة عند الفشل.","في تنفيذ: وحدة جديدة «بوابة المقاولين» ترسل الأحداث وتستقبل الردود، وشاشة عند الجهة لتفعيل الربط وتحديد ما يُشارك.","في الاتجاهين",1,"جديد","auth، audit، notifications",25,"تشمل العمل داخل تنفيذ نفسه. لا وصول مباشر لقاعدة بيانات أي جهة."],
  ["CP-38","البنية والتكامل","الإشعارات متعددة القنوات","تنبيهات داخل المنصة وبالبريد والرسائل وواتساب، ويختار كل مستخدم ما يناسبه.","كل حدث يصل من تنفيذ يولّد تنبيهًا للشخص المسؤول في فريق المقاول.","من تنفيذ إلى المنصة",1,"موجود داخل تنفيذ","notifications، whatsapp",4,""],
  ["CP-39","البنية والتكامل","سجل تدقيق مشترك","كل ما أرسله المقاول واستلمه مسجّل بالوقت واسم الشخص.","نفس الحدث مسجّل في سجل تدقيق الجهة في تنفيذ، فلا خلاف لاحقًا على «متى وصل».","في الاتجاهين",1,"موجود داخل تنفيذ","audit",4,"R-01 / R-02"],
  ["CP-40","البنية والتكامل","الاشتراكات والفوترة","باقات حسب حجم المنشأة وعدد المستخدمين، مع فوترة إلكترونية.","لا ربط.","مستقلة",2,"جديد","—",6,"الفوترة متوافقة مع متطلبات الفاتورة الإلكترونية."],
];

const P = [
  ["منتج منفصل لعدة منشآت","منصة المقاولين خدمة مركزية تخدم شركات مقاولات كثيرة، وكل شركة معزولة عن غيرها. أما تنفيذ فيبقى نسخة مستقلة لكل جهة حكومية، بلا أي تعدد مستأجرين داخله.","R-10 / R-11"],
  ["الربط عبر بوابة، لا عبر قاعدة البيانات","كل نسخة من تنفيذ تسجّل نفسها في بوابة الربط وتتبادل معها أحداثًا موقّعة ومشفّرة. لا أحد يقرأ قاعدة بيانات الجهة مباشرة.",""],
  ["الجهة هي من تفتح الربط","لا يرى المقاول شيئًا من جهة إلا بعد دعوتها أو موافقتها، ولا يرى إلا العقود والمنافسات الخاصة به هو.","R-04"],
  ["المطابقة بالرقم الموحد فقط","يُربط المقاول بسجل الجهة بالرقم الموحد أو السجل التجاري، ولا يُربط بالاسم أبدًا.",""],
  ["جدار فصل للبيانات المختومة","القيمة التقديرية، وأسعار الجهة، ومحاضر اللجان الداخلية، وعروض المنافسين، لا تخرج من تنفيذ إلى منصة المقاولين في أي حال.","ختم القيمة التقديرية"],
  ["اعتماد يبقى مصدر الحقيقة","شراء الكراسة وتقديم العروض وتسجيل العقود تبقى على اعتماد. المنصة تساعد حولها ولا تحل محلها.","R-08"],
  ["كل تبادل خطوة مدققة في سير العمل","أي شيء يرسله المقاول يدخل كانتقال محكوم في سير عمل الجهة، ويُسجَّل في سجل التدقيق عند الطرفين.","R-01 / R-02"],
  ["المراسلات الرسمية برقم مرجعي","كل خطاب يصل للمقاول أو يخرج منه يحمل رقمًا مرجعيًا ويُحفظ مع العقد.","R-09"],
  ["الإنسان يراجع مخرجات الذكاء الاصطناعي","تحليل الكراسة والتسعير ومراجعة العقد توصيات يراجعها شخص من فريق المقاول قبل أي إرسال.","R-03"],
  ["البيانات داخل المملكة","الاستضافة داخل المملكة، والتعامل مع البيانات وفق نظام حماية البيانات الشخصية.","R-10"],
  ["تعمل بدون ربط أيضًا","المنصة مفيدة للمقاول حتى مع جهات لا تستخدم تنفيذ: تحليل الكراسات والتسعير والوثائق والتقويم تعمل وحدها.",""],
  ["الروابط المؤقتة لا تختفي","المقاول غير المشترك يستمر في استلام الروابط المؤقتة الحالية من تنفيذ، فلا تُجبر الجهة مقاوليها على الاشتراك.",""],
];

const PHASES = [
  [1,"الإطلاق الأول","التسجيل والربط، وتحليل الكراسة وتسعيرها، وصندوق العقود، والمستخلصات، والمراسلات."],
  [2,"الدورة الكاملة","ما قبل الترسية كاملًا، والتعاقد، والضمانات، وأوامر التغيير، والمساعد الذكي، والاشتراكات."],
  [3,"الإدارة والتحليلات","الإدارة المالية والتحليلات، وأوامر الشراء الإطارية، وتقارير التقدم، وتقييم الأداء."],
];
const INPUT = { usdDay: 100, sarDay: 2000, devs: 4, overhead: 0.25 };

// ---------- numbers (same formulas as the Sheet) ----------
const phaseRows = PHASES.map(([n, name, what]) => {
  const rows = F.filter((r) => r[6] === n);
  const dev = rows.reduce((s, r) => s + r[9], 0);
  const days = dev * (1 + INPUT.overhead);
  return { n, name, what, count: rows.length, dev, days, weeks: days / (INPUT.devs * 5), usd: days * INPUT.usdDay, sar: days * INPUT.sarDay };
});
const tot = phaseRows.reduce((a, p) => ({ count: a.count + p.count, dev: a.dev + p.dev, days: a.days + p.days, weeks: a.weeks + p.weeks, usd: a.usd + p.usd, sar: a.sar + p.sar }), { count: 0, dev: 0, days: 0, weeks: 0, usd: 0, sar: 0 });
const fmt = (x, d = 0) => x.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const dirCount = (d) => F.filter((r) => r[5] === d).length;
const linked = F.filter((r) => r[5] !== "مستقلة").length;
const existing = F.filter((r) => r[7] !== "جديد").length;

// ---------- html ----------
const DIR = {
  "في الاتجاهين": ["dir-both", "⇄"],
  "من تنفيذ إلى المنصة": ["dir-in", "←"],
  "من المنصة إلى تنفيذ": ["dir-out", "→"],
  "من اعتماد": ["dir-etimad", "←"],
  "مستقلة": ["dir-none", "•"],
};
const EX = { "موجود برابط مؤقت": "ex-link", "موجود داخل تنفيذ": "ex-in", "موجود في أداة منفصلة": "ex-tool", "جديد": "ex-new" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const areas = [...new Set(F.map((r) => r[1]))];

const featureRow = (r) => {
  const [cls] = DIR[r[5]];
  return `<tr>
    <td class="id">${r[0]}</td>
    <td class="feat"><b>${esc(r[2])}</b><span class="reuse">${esc(r[8])}</span></td>
    <td>${esc(r[3])}</td>
    <td>${esc(r[4])}${r[10] ? `<span class="note">${esc(r[10])}</span>` : ""}</td>
    <td><span class="pill ${cls}">${esc(r[5])}</span></td>
    <td><span class="pill ph${r[6]}">المرحلة ${r[6]}</span></td>
    <td><span class="pill ${EX[r[7]]}">${esc(r[7])}</span></td>
    <td class="num">${r[9]}</td>
  </tr>`;
};

const featureTable = areas.map((a) => {
  const rows = F.filter((r) => r[1] === a);
  const days = rows.reduce((s, r) => s + r[9], 0);
  return `<tbody class="group"><tr class="area"><td colspan="8">${esc(a)}<span>${rows.length} خصائص · ${days} يوم عمل</span></td></tr>${rows.map(featureRow).join("")}</tbody>`;
}).join("");

const today = new Date("2026-12-08").toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { year: "numeric", month: "long", day: "numeric" });

const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-Regular.ttf")});font-weight:400}
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-Medium.ttf")});font-weight:500}
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-SemiBold.ttf")});font-weight:600}
@font-face{font-family:Plex;src:url(${font("IBMPlexSansArabic-Bold.ttf")});font-weight:700}
@page{size:A4 landscape;margin:12mm 11mm 13mm}
:root{--g:#02594d;--g2:#0a7a69;--ink:#1d2a2a;--mut:#5f6f6d;--line:#dfe6e4;--bg:#f4f7f6}
*{box-sizing:border-box}
body{font-family:Plex,sans-serif;color:var(--ink);margin:0;font-size:9pt;line-height:1.55}
h1,h2,h3{margin:0;font-weight:700}
.page{page-break-after:always}
.page:last-child{page-break-after:auto}
/* cover */
.cover{display:grid;grid-template-columns:1.25fr 1fr;gap:10mm;min-height:180mm}
.brand{color:var(--g);font-weight:600;font-size:10pt;letter-spacing:.2px}
.cover h1{font-size:30pt;color:var(--g);line-height:1.2;margin-top:8mm}
.cover .sub{font-size:14pt;color:var(--ink);font-weight:500;margin-top:2mm}
.cover .date{color:var(--mut);margin-top:3mm}
.lead{font-size:10.5pt;margin-top:8mm;max-width:150mm}
.lead p{margin:0 0 3mm}
.kpis{display:grid;grid-template-columns:1fr 1fr;gap:4mm;align-content:start;margin-top:12mm}
.kpi{background:var(--bg);border:1px solid var(--line);border-radius:4px;padding:5mm}
.kpi b{display:block;font-size:22pt;color:var(--g);line-height:1.1}
.kpi span{color:var(--mut);font-size:9pt}
.legend{margin-top:6mm;display:flex;flex-wrap:wrap;gap:2mm 4mm;font-size:8.5pt}
.legend h3{width:100%;font-size:9.5pt;color:var(--g)}
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-top:8mm}
.card{border-top:3px solid var(--g);background:#fff;padding:3mm 0}
.card h3{font-size:10.5pt;color:var(--g);margin-bottom:1mm}
.card p{margin:0;font-size:9pt}
/* section headers */
.sec{display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid var(--g);padding-bottom:2mm;margin-bottom:3mm}
.sec h2{font-size:15pt;color:var(--g)}
.sec span{color:var(--mut);font-size:9pt}
/* features table */
table{width:100%;border-collapse:collapse}
thead{display:table-header-group}
th{background:var(--g);color:#fff;font-weight:600;font-size:8.5pt;text-align:right;padding:2mm 2mm;vertical-align:bottom}
td{padding:2mm;border-bottom:1px solid var(--line);vertical-align:top;font-size:8.4pt}
tbody.group tr{page-break-inside:avoid;break-inside:avoid}
tr.area td{background:var(--bg);color:var(--g);font-weight:700;font-size:10pt;border-bottom:1px solid #c9d6d3;padding:2.2mm 2mm;page-break-after:avoid;break-after:avoid}
tr.area span{font-weight:500;color:var(--mut);font-size:8.5pt;margin-inline-start:3mm}
td.id{font-weight:600;color:var(--mut);white-space:nowrap;font-size:8pt}
td.feat b{display:block;font-size:9pt;font-weight:600}
.reuse{display:block;color:#7a8a87;font-size:7.3pt;margin-top:1mm;direction:rtl}
.note{display:block;margin-top:1.2mm;color:#8a4b00;font-size:7.8pt}
td.num{text-align:center;font-weight:700;color:var(--g);font-size:10pt}
.pill{display:inline-block;border-radius:3px;padding:.3mm 1.8mm;font-size:7.6pt;font-weight:500;white-space:nowrap}
.dir-both{background:#d7efea;color:#05544a}.dir-in{background:#dbe7fb;color:#1d4a8f}.dir-out{background:#ece0f7;color:#5b2d86}
.dir-etimad{background:#fde6cf;color:#8a4500}.dir-none{background:#eceeee;color:#4f5958}
.ph1{background:#d8f0dc;color:#1f6b2e}.ph2{background:#fbf0c4;color:#7a5a00}.ph3{background:#eceeee;color:#4f5958}
.ex-link{background:#d7efea;color:#05544a}.ex-in{background:#dbe7fb;color:#1d4a8f}.ex-tool{background:#ece0f7;color:#5b2d86}.ex-new{background:#fbdcdc;color:#9a2323}
/* principles */
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}
.pr{border:1px solid var(--line);border-radius:4px;padding:3.5mm 4mm;page-break-inside:avoid}
.pr .n{display:inline-block;width:6mm;height:6mm;line-height:6mm;text-align:center;border-radius:50%;background:var(--g);color:#fff;font-size:8pt;font-weight:700;margin-inline-end:2mm}
.pr h3{display:inline;font-size:10pt}
.pr p{margin:2mm 0 0;font-size:8.8pt}
.pr .ref{display:block;margin-top:1.5mm;color:var(--mut);font-size:7.8pt}
.pr.key{border-color:#e9b8b8;background:#fff8f8}
/* cost */
.cost td,.cost th{font-size:9.2pt;padding:2.5mm}
.cost td.n{text-align:left;font-variant-numeric:tabular-nums;white-space:nowrap}
.cost tr.total td{font-weight:700;border-top:2px solid var(--g);background:var(--bg)}
.assume{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin:4mm 0 6mm}
.assume div{background:var(--bg);border-radius:4px;padding:3mm}
.assume b{display:block;font-size:13pt;color:var(--g)}
.assume span{color:var(--mut);font-size:8.3pt}
.notes{margin-top:6mm;display:grid;grid-template-columns:1fr 1fr;gap:5mm}
.notes div{border-inline-start:3px solid var(--g);padding:1mm 3mm}
.notes h3{font-size:10pt;color:var(--g);margin-bottom:1mm}
.notes p{margin:0;font-size:9pt}
</style></head><body>

<section class="page">
  <div class="cover">
    <div>
      <div class="brand">تنفيذ · وثيقة منتج</div>
      <h1>منصة المقاولين</h1>
      <div class="sub">الخصائص، وما يحدث عند الربط بتنفيذ، والتكلفة</div>
      <div class="date">${today}</div>
      <div class="lead">
        <p>تنفيذ منصة تستخدمها الجهة الحكومية لإدارة دورة المنافسات والعقود كاملة. منصة المقاولين هي الطرف المقابل: مكان واحد يدير فيه المقاول منافساته وعقوده مع كل الجهات، ويتسلّم فيه كل ما تطلبه منه الجهات التي تستخدم تنفيذ، ويرد عليه.</p>
        <p>القيمة في جزأين: <b>قبل الترسية</b> أدوات تساعد المقاول على الفوز (تحليل الكراسة، التسعير، فحص اكتمال العرض) والتقديم يبقى على اعتماد؛ و<b>بعد الترسية</b> صندوق واحد لكل ما تطلبه الجهات (المستخلصات، الخطابات، الملاحظات، الشهادات، التقارير)، وهذا ما لا يقدمه غيرنا.</p>
      </div>
      <div class="three">
        <div class="card"><h3>منتج منفصل</h3><p>خدمة مركزية لعدة شركات، وتنفيذ يبقى نسخة مستقلة لكل جهة.</p></div>
        <div class="card"><h3>الجهة تفتح الربط</h3><p>المقاول لا يرى إلا ما يخصه، وبعد موافقة الجهة.</p></div>
        <div class="card"><h3>جدار فصل</h3><p>القيمة التقديرية وأسعار الجهة وعروض المنافسين لا تخرج أبدًا.</p></div>
      </div>
    </div>
    <div>
      <div class="kpis">
        <div class="kpi"><b>${F.length}</b><span>خاصية في 7 محاور</span></div>
        <div class="kpi"><b>${linked}</b><span>خاصية تتكامل مع تنفيذ أو اعتماد</span></div>
        <div class="kpi"><b>${existing}</b><span>خاصية لها أساس موجود اليوم</span></div>
        <div class="kpi"><b>${fmt(tot.weeks, 0)}</b><span>أسبوعًا تقريبًا بفريق ${INPUT.devs} مطورين</span></div>
        <div class="kpi"><b>~${fmt(tot.days, 0)}</b><span>يوم عمل شاملة الاختبار والتصميم</span></div>
        <div class="kpi"><b>~${fmt(tot.sar / 1000, 0)} ألف</b><span>ريال بأسعار السوق السعودي (أو ~${fmt(tot.usd / 1000, 0)} ألف دولار بفريق داخلي)</span></div>
      </div>
      <div class="legend">
        <h3>اتجاه البيانات</h3>
        <span class="pill dir-both">في الاتجاهين · ${dirCount("في الاتجاهين")}</span>
        <span class="pill dir-in">من تنفيذ إلى المنصة · ${dirCount("من تنفيذ إلى المنصة")}</span>
        <span class="pill dir-out">من المنصة إلى تنفيذ · ${dirCount("من المنصة إلى تنفيذ")}</span>
        <span class="pill dir-etimad">من اعتماد · ${dirCount("من اعتماد")}</span>
        <span class="pill dir-none">مستقلة · ${dirCount("مستقلة")}</span>
      </div>
      <div class="legend">
        <h3>الموجود اليوم في تنفيذ</h3>
        <span class="pill ex-link">موجود برابط مؤقت</span>
        <span class="pill ex-in">موجود داخل تنفيذ</span>
        <span class="pill ex-tool">موجود في أداة منفصلة</span>
        <span class="pill ex-new">جديد</span>
      </div>
    </div>
  </div>
</section>

<section class="page">
  <div class="sec"><h2>الخصائص</h2><span>${F.length} خاصية · السطر الرمادي تحت اسم الخاصية = ما نعيد استخدامه من كود تنفيذ</span></div>
  <table>
    <colgroup><col style="width:5%"><col style="width:13%"><col style="width:24%"><col style="width:27%"><col style="width:10%"><col style="width:7%"><col style="width:10%"><col style="width:4%"></colgroup>
    <thead><tr><th>الرقم</th><th>الخاصية</th><th>ماذا تقدّم للمقاول</th><th>عند الربط بتنفيذ: ماذا يحدث</th><th>اتجاه البيانات</th><th>المرحلة</th><th>الموجود اليوم</th><th>أيام</th></tr></thead>
    ${featureTable}
  </table>
</section>

<section class="page">
  <div class="sec"><h2>مبادئ الربط مع تنفيذ</h2><span>قواعد ملزمة لأي خاصية تتكامل مع الجهة</span></div>
  <div class="grid">
    ${P.map((p, i) => `<div class="pr${i === 4 ? " key" : ""}"><span class="n">${i + 1}</span><h3>${esc(p[0])}</h3><p>${esc(p[1])}</p>${p[2] ? `<span class="ref">المرجع: ${esc(p[2])}</span>` : ""}</div>`).join("")}
  </div>
</section>

<section class="page">
  <div class="sec"><h2>الملخص والتكلفة</h2><span>تقدير مبني على ما هو موجود في تنفيذ اليوم</span></div>
  <div class="assume">
    <div><b>$${INPUT.usdDay}</b><span>سعر يوم العمل: فريق داخلي</span></div>
    <div><b>${fmt(INPUT.sarDay)} ريال</b><span>سعر يوم العمل: السوق السعودي</span></div>
    <div><b>${INPUT.devs}</b><span>عدد المطورين</span></div>
    <div><b>${INPUT.overhead * 100}%</b><span>إضافة للاختبار والتصميم وإدارة المشروع</span></div>
  </div>
  <table class="cost">
    <thead><tr><th>المرحلة</th><th>ما تحققه</th><th>الخصائص</th><th>أيام التطوير</th><th>الأيام مع الإضافة</th><th>المدة (أسابيع)</th><th>فريق داخلي (دولار)</th><th>السوق السعودي (ريال)</th></tr></thead>
    <tbody>
      ${phaseRows.map((p) => `<tr><td><b>المرحلة ${p.n}</b><br><span style="color:var(--mut)">${p.name}</span></td><td>${p.what}</td><td class="n">${p.count}</td><td class="n">${p.dev}</td><td class="n">${fmt(p.days, 1)}</td><td class="n">${fmt(p.weeks, 1)}</td><td class="n">${fmt(p.usd)}</td><td class="n">${fmt(p.sar)}</td></tr>`).join("")}
      <tr class="total"><td>الإجمالي</td><td></td><td class="n">${tot.count}</td><td class="n">${tot.dev}</td><td class="n">${fmt(tot.days, 1)}</td><td class="n">${fmt(tot.weeks, 1)}</td><td class="n">${fmt(tot.usd)}</td><td class="n">${fmt(tot.sar)}</td></tr>
    </tbody>
  </table>
  <div class="notes">
    <div><h3>التشغيل الشهري (تقدير)</h3><p>استضافة داخل المملكة من 300 إلى 800 دولار شهريًا، وتكلفة الذكاء الاصطناعي من 0.5 إلى 2 دولار لكل كراسة تُحلَّل.</p></div>
    <div><h3>أكبر بند وأخطره</h3><p>بوابة الربط مع نسخ تنفيذ: ‏25 يومًا (الخاصية CP-37). وتشمل عملًا داخل تنفيذ نفسه: وحدة «بوابة المقاولين» وشاشة تفعيل الربط عند الجهة.</p></div>
    <div><h3>التوصية</h3><p>البدء بالمرحلة الأولى: تحليل الكراسة وتسعيرها (يجذب المقاول لأنه يكسب به) وصندوق العقود المربوط بتنفيذ (يميّزنا ويقوّي بيع تنفيذ للجهات)، ثم تجربتها مع 3 أو 4 مقاولين حقيقيين.</p></div>
    <div><h3>ملاحظة</h3><p>الأيام والأسعار تقدير وليست قياسًا. تُراجع بعد ورشة مع المقاولين وبعد تصميم بوابة الربط.</p></div>
  </div>
</section>
</body></html>`;

const out = path.join(here, "contractor-platform-technical-ar.pdf");
const htmlPath = path.join(here, "contractor-platform-technical-ar.html");
fs.writeFileSync(htmlPath, html);
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new", args: ["--allow-file-access-from-files"] });
const page = await browser.newPage();
await page.goto("file://" + htmlPath, { waitUntil: "networkidle0" });
await page.evaluateHandle("document.fonts.ready");
await page.pdf({
  path: out, format: "A4", landscape: true, printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: `<div style="width:100%;font-size:7pt;color:#8a9896;padding:0 11mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>منصة المقاولين · الخصائص والتكامل مع تنفيذ</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
});
await browser.close();
console.log(out);
