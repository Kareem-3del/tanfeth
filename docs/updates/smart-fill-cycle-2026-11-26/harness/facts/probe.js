// Runs inside the staging API container: the facts prompt against saved brief texts, with the container's own key.
const fs = require("fs");
const OpenAI = require("/app/node_modules/openai").default ?? require("/app/node_modules/openai");
const { factGuide, sanitizeFacts } = require("./smart-fill-facts.js");
const model = process.argv[2] || "gpt-5";
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const system = [
  "أنت قارئُ وثائق منافسات حكومية سعودية. مهمتك استخراجُ حقائق محدَّدة من نصّ الموجز فقط.",
  "لكل خانةٍ في fields: إن ذكر النصُّ قيمتَها صراحةً لهذه المنافسة فأعدها مع اقتباسٍ قصير (سطر واحد، حتى 200 حرف) منسوخٍ من النص كما هو يتضمن القيمة. وإن لم يذكرها فلا تُدرج الخانة إطلاقًا.",
  "لا تستنتج ولا تخمّن ولا تأخذ من المعرفة العامة أو من العرف. النصُّ مقروءٌ من PDF وقد يختلّ ترتيبُ كلماته وأرقامه: اقرأه بعناية، وإن لم تتيقّن من القيمة فاتركها.",
  "خاناتٌ فارغة في قالب الكراسة («بنسبة (…) من قيمة العقد»، «[   ]») ليست قيمًا.",
  'أعِد كائن JSON واحدًا بالشكل { "facts": { "<key>": { "value": ..., "quote": "..." } } } بلا أي نص خارجه.',
].join("\n");
(async () => {
  const briefs = JSON.parse(fs.readFileSync(__dirname + "/briefs.json", "utf8"));
  await Promise.all(Object.entries(briefs).map(async ([ref, b]) => {
    const text = [b.scope.slice(0, 40000), b.specs.slice(0, 90000), b.boq.slice(0, 4000)].filter(Boolean).join("\n\n");
    const t0 = Date.now();
    const reasoning = /^(gpt-5|o\d)/.test(model);
    const res = await client.chat.completions.create({ model, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify({ task: "read_brief_facts", fields: factGuide(), brief: text }) }], ...(reasoning ? { reasoning_effort: "low" } : { temperature: 0.1 }) });
    const raw = JSON.parse(res.choices[0].message.content).facts;
    const out = sanitizeFacts(raw, text);
    console.log(JSON.stringify({ ref, seconds: (Date.now() - t0) / 1000, tokens: res.usage.prompt_tokens, facts: out.facts, dropped: out.dropped, raw }, null, 1));
  }));
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
