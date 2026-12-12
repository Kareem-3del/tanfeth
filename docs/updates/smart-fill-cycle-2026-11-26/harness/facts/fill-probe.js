// Runs the freshly built smart fill inside the staging container (its key, its network), without deploying.
const fs = require("fs");
const { OpenAiFieldAssistant } = require("/app/_new/modules/competitions/infrastructure/adapters/openai-field-assistant.adapter.js");
const only = process.argv.slice(2);
(async () => {
  const inputs = JSON.parse(fs.readFileSync(__dirname + "/fill-inputs.json", "utf8"));
  const adapter = new OpenAiFieldAssistant({ get: (k) => process.env[k] });
  const out = {};
  await Promise.all(Object.entries(inputs).filter(([ref]) => !only.length || only.includes(ref)).map(async ([ref, b]) => {
    const t0 = Date.now();
    try {
      const r = await adapter.generateFromBrief({ scope: b.scope, specs: b.specs, boq: b.boq, context: { title: b.title }, rules: [], deadlineAt: Date.now() + 105000,
        fullContext: { brief: { scope: b.scope, specs: b.specs, boq: b.boq }, competition: { title: b.title, description: null, procurementType: null, tenderType: null, year: null, estimatedValue: null, planClassification: null, requestingDepartment: null, supervisingDepartment: null }, organization: null, planItem: null, currentTenderData: {}, boqTables: b.boqTables, similarReferences: [] } });
      out[ref] = { seconds: (Date.now() - t0) / 1000, generatedBy: r.generatedBy, payload: r.payload, groundedKeys: r.groundedKeys, templateKeys: r.templateKeys };
    } catch (e) { out[ref] = { error: String(e), seconds: (Date.now() - t0) / 1000 }; }
  }));
  fs.writeFileSync(__dirname + "/fill-out.json", JSON.stringify(out));
  console.log("DONE", Object.entries(out).map(([k, v]) => `${k}:${v.seconds}s:${v.generatedBy || v.error}`).join(" | "));
})();
