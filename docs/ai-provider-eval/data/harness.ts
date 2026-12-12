/**
 * Same production adapters, same inputs, two providers.
 * Usage: node ... harness.ts ifm|openai   (OPENAI_REAL_KEY needed for openai)
 */
import { readFileSync, writeFileSync } from 'fs';
const B = '/Users/kareem.adel.zayed/tanfeth/backend/src';
const provider = process.argv[2] as 'ifm' | 'openai';
const UNTIMED = process.env.UNTIMED === '1';
const OUT = __dirname + `/results-${provider}${UNTIMED ? '-untimed' : ''}.json`;
if (UNTIMED) {
  // diagnostic only: lift the adapters' hard-coded timeouts to 10 min
  const mod = require(process.env.NODE_PATH + '/openai');
  const proto = (mod.OpenAI ?? mod.default).prototype;
  // accessor on the prototype swallows the constructor's own assignment
  Object.defineProperty(proto, 'timeout', { get: () => 600_000, set: () => undefined, configurable: true });
  Object.defineProperty(proto, 'maxRetries', { get: () => 0, set: () => undefined, configurable: true });
}

const env: Record<string, string | undefined> = { ...process.env };
if (provider === 'openai') {
  delete process.env.OPENAI_BASE_URL;
  env.OPENAI_BASE_URL = undefined;
  env.OPENAI_API_KEY = process.env.OPENAI_REAL_KEY;
  process.env.OPENAI_API_KEY = process.env.OPENAI_REAL_KEY;
  if (!env.OPENAI_API_KEY) throw new Error('OPENAI_REAL_KEY missing');
}
const config = { get: (k: string) => env[k] } as any;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { installOpenAiCompatibleProvider } = require(`${B}/shared/infrastructure/openai/compatible-provider`);
if (provider === 'ifm') console.log('provider:', installOpenAiCompatibleProvider());

// request log per case
let calls: Array<{ path: string; status: number; model?: string; usage?: any; ms?: number }> = [];
const inner = globalThis.fetch;
globalThis.fetch = async (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input.url ?? String(input);
  let model: string | undefined;
  try { model = JSON.parse(init?.body).model; } catch { /* multipart */ }
  const t = Date.now();
  const res = await inner(input, init);
  if (/openai\.com|ifm\.ai/.test(url)) {
    const entry: any = { path: new URL(url).pathname, status: res.status, model, ms: Date.now() - t };
    calls.push(entry);
    res.clone().json().then((j: any) => { entry.usage = j.usage; entry.ms = Date.now() - t; }).catch(() => undefined);
  }
  return res;
};

const A = (p: string) => require(`${B}/modules/${p}`);
const { OpenAiFieldAssistant } = A('competitions/infrastructure/adapters/openai-field-assistant.adapter');
const { OpenAiComplianceAuditor } = A('competitions/infrastructure/adapters/openai-compliance-auditor.adapter');
const { OpenAiBoqGenerator } = A('competitions/infrastructure/adapters/openai-boq-generator.adapter');
const { OpenAiInquiryAdvisor } = A('competitions/infrastructure/adapters/openai-inquiry-advisor');
const { OpenAiOfferQuestionnaireGenerator } = A('competitions/infrastructure/adapters/openai-offer-questionnaire-generator');
const { OpenAiContractorSearchInterpreter } = A('contractor-registry/infrastructure/adapters/openai-contractor-search.adapter');
const { OpenAiPlanAnalyzer } = A('planning/infrastructure/adapters/openai-plan-analyzer.adapter');
const { CONTROL_DOCUMENTS } = A('competitions/domain/control-documents');

const ctx = {
  title: 'تأمين خدمات الحراسات الأمنية لمباني الجهة الرئيسية وفروعها لمدة ثلاث سنوات',
  purpose: 'توفير حراسة أمنية على مدار الساعة لعدد 6 مبانٍ في الرياض وجدة والدمام',
  competitionType: 'منافسة عامة',
  procurementType: 'خدمات',
};
const controls = readFileSync(`${B}/modules/competitions/infrastructure/controls-docs/security-guarding.txt`, 'utf8');
const securityMeta = CONTROL_DOCUMENTS.find((d: any) => d.slug === 'security-guarding');

const field = new OpenAiFieldAssistant(config);
const cases: Array<{ id: string; title: string; run: () => Promise<unknown> }> = [
  {
    id: 'smart-fill',
    title: 'التعبئة الذكية — حقل «نطاق العمل»',
    run: () => field.autofillField({ fieldKey: 'projectScope', label: 'نطاق العمل', currentText: '', context: ctx }),
  },
  {
    id: 'refactor',
    title: 'إعادة صياغة حقل «الشروط الخاصة»',
    run: () => field.refactorField({
      fieldKey: 'specialConditions', label: 'الشروط الخاصة', context: ctx,
      currentText: 'لازم الشركه يكون عندها ترخيص من الامن العام والحراس سعوديين كلهم ومافي غياب واذا غاب الحارس يتخصم عليهم ويكون فيه مشرف بكل موقع وكاميرات',
    }),
  },
  {
    id: 'compliance-audit',
    title: 'تدقيق ضوابط كفاءة الإنفاق (جزء من وثيقة الحراسات)',
    run: () => new OpenAiComplianceAuditor(config).auditChunk({
      profile: {
        title: ctx.title,
        text: [
          `العنوان: ${ctx.title}`,
          'نطاق العمل: حراسة 6 مبانٍ على مدار الساعة بعدد 48 حارسًا و6 مشرفين، نوبات 12 ساعة.',
          'مدة العقد: 5 سنوات.',
          'الشروط الخاصة: يُسمح بتشغيل حراس غير سعوديين بنسبة 40%. لا يُشترط ترخيص من الأمن العام. يجوز للمتعاقد تغيير الحارس دون إشعار الجهة.',
          'التسعير: مبلغ مقطوع شامل بلا جدول كميات، ولا تحدد ساعات العمل الإضافي.',
          'المعدات: يوفّر المتعاقد أجهزة اتصال لاسلكي فقط، دون كاميرات أو أجهزة تفتيش.',
        ].join('\n'),
      },
      category: securityMeta,
      controlsChunk: controls.slice(8_000, 19_000),
      chunkIndex: 1, totalChunks: 11,
    }),
  },
  {
    id: 'boq',
    title: 'توليد جدول الكميات من وصف المشروع',
    run: () => new OpenAiBoqGenerator(config).generate({
      competitionTitle: ctx.title,
      types: ['القوى العاملة', 'المعدات والأجهزة'],
      attachmentsText: 'المواقع: المبنى الرئيسي بالرياض (3 بوابات)، فرع جدة (بوابتان)، فرع الدمام (بوابة واحدة)، ومستودعان وموقف سيارات. الحراسة 24 ساعة بنوبتين كل 12 ساعة. لكل بوابة حارسان في كل نوبة، ولكل موقع مشرف أمن في كل نوبة، ومدير أمن واحد للمشروع بدوام نهاري. يوفّر المتعاقد أجهزة لاسلكي لكل حارس، وبوابات كشف معادن للمبنى الرئيسي، وأجهزة تفتيش يدوية لكل بوابة، ونظام تتبع جولات الحراسة لكل موقع. يشترط أن يحمل المشرف شهادة الثانوية وخبرة 3 سنوات.',
    }),
  },
  {
    id: 'inquiry-advisor',
    title: 'مستشار الاستفسارات (تصنيف + تعارض مع إجابة سابقة)',
    run: () => new OpenAiInquiryAdvisor(config).advise({
      competitionTitle: ctx.title,
      question: 'هل يجوز تقديم الضمان الابتدائي بنسبة 1% بدلًا من 2% للمنشآت الصغيرة؟',
      documentReference: 'البند 4-7 من الكراسة',
      draftAnswer: 'نعم، يُقبل الضمان الابتدائي بنسبة 1% لجميع المتنافسين.',
      previous: [
        { inquiryId: 'inq-101', question: 'ما نسبة الضمان الابتدائي؟', answer: 'نسبة الضمان الابتدائي 2% من قيمة العرض ولا يُقبل أقل منها.' },
        { inquiryId: 'inq-102', question: 'هل يلزم زي موحد للحراس؟', answer: 'نعم وفق المواصفات في الملحق 3.' },
      ],
    }),
  },
  {
    id: 'questionnaire',
    title: 'توليد استبيان العرض من الشروط والمعايير',
    run: () => new OpenAiOfferQuestionnaireGenerator(config).generate({
      competitionTitle: ctx.title,
      scope: 'حراسة 6 مبانٍ على مدار الساعة بعدد 48 حارسًا و6 مشرفين ومدير أمن.',
      specialConditions: 'ترخيص ساري من الأمن العام لمزاولة نشاط الحراسة. نسبة سعودة 100% للحراس. خبرة لا تقل عن 5 سنوات في مشاريع حكومية مماثلة.',
      requiredCertificates: 'السجل التجاري، شهادة الزكاة، شهادة التأمينات (GOSI)، ترخيص الأمن العام، شهادة السعودة.',
      criteria: [
        { title: 'الخبرة في مشاريع مماثلة', weight: 30, measurementRule: 'عدد المشاريع الحكومية المماثلة خلال آخر 5 سنوات: 5 فأكثر = كامل الدرجة', measurementScale: null },
        { title: 'خطة التشغيل والإحلال', weight: 25, measurementRule: null, measurementScale: null },
        { title: 'مؤهلات الفريق الإشرافي', weight: 20, measurementRule: 'سنوات خبرة مدير الأمن: 10 فأكثر = كامل الدرجة', measurementScale: null },
      ],
    }),
  },
  {
    id: 'contractor-search',
    title: 'البحث عن المتعاقدين بلغة طبيعية',
    run: () => new OpenAiContractorSearchInterpreter(config).interpret(
      'وريني شركات الحراسة النشطة اللي تقييمها فوق 80 ورتبهم بعدد العقود، واللي عندها فروع في الشرقية',
    ),
  },
  {
    id: 'plan-analysis',
    title: 'تحليل الخطة السنوية',
    run: () => new OpenAiPlanAnalyzer(config).analyze({
      planYear: 2027, planTitle: 'الخطة السنوية للمشتريات 1448', planStatus: 'draft',
      itemIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
      text: [
        'p1 | الحراسات الأمنية لجميع المباني | إدارة الخدمات العامة | 9,000,000 ريال | الربع 1 | منافسة عامة | مدة 36 شهرًا',
        'p2 | نظافة المباني | إدارة الخدمات العامة | 4,200,000 ريال | الربع 1 | منافسة عامة | مدة 36 شهرًا',
        'p3 | تجديد تراخيص برمجيات مايكروسوفت | تقنية المعلومات | 1,100,000 ريال | الربع 4 | شراء مباشر | العقد الحالي ينتهي في الربع 1',
        'p4 | توريد أجهزة حاسب محمولة 300 جهاز | تقنية المعلومات | 1,500,000 ريال | الربع 1 | منافسة عامة',
        'p5 | توريد أجهزة حاسب محمولة 200 جهاز | تقنية المعلومات | 1,000,000 ريال | الربع 3 | منافسة عامة',
        'p6 | صيانة المصاعد | إدارة الخدمات العامة | 350,000 ريال | الربع 1 | منافسة محدودة | مدة 12 شهرًا',
        'الإدارات: الخدمات العامة 3 موظفي مشتريات، تقنية المعلومات موظف واحد.',
      ].join('\n'),
    }),
  },
];

(async () => {
  const only = process.argv[3]?.split(',');
  const results: any[] = [];
  for (const c of cases.filter((x) => !only || only.includes(x.id))) {
    calls = [];
    const t0 = Date.now();
    let output: unknown, error: string | null = null;
    try { output = await c.run(); } catch (e: any) { error = `${e?.constructor?.name}: ${e?.message}`; }
    const ms = Date.now() - t0;
    results.push({ id: c.id, title: c.title, ms, calls, error, output });
    console.log(`${provider} ${c.id}: ${ms}ms calls=${JSON.stringify(calls.map((x) => `${x.status}${x.model ? ' ' + x.model : ''}`))} ${error ?? ''}`);
    writeFileSync(OUT, JSON.stringify(results, null, 2));
  }
})();
