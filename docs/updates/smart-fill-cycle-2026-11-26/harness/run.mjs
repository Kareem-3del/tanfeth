// One smart-fill cycle per test tender, through the same calls the «تعبئة ذكية» dialog makes (useSimilar off).
// usage: node run.mjs <outDir> <ref> [<ref> ...]
import fs from "node:fs";
import path from "node:path";

const API = "https://demo.tanfeeth.io/api";
const PACK = "/Users/kareem.adel.zayed/Downloads/tanfeeth-smartfill-test";
const [outDir, ...refs] = process.argv.slice(2);
const DEFAULTS = JSON.parse(fs.readFileSync(new URL("./defaults.json", import.meta.url), "utf8")).wizard;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let session = null;
async function token() {
  if (session && session.until > Date.now()) return session.token;
  const r = await fetch(API + "/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin@example.com", password: "secret" }) });
  if (!r.ok) throw new Error("login " + r.status);
  const j = await r.json();
  session = { token: j.tokens.accessToken, until: Date.now() + 10 * 60_000 };
  return session.token;
}
async function call(method, p, body, { raw = false, timeout = 300_000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const headers = { authorization: "Bearer " + (await token()) };
    let payload = body;
    if (body && !(body instanceof FormData)) { headers["content-type"] = "application/json"; payload = JSON.stringify(body); }
    let r;
    try { r = await fetch(API + p, { method, headers, body: payload, signal: AbortSignal.timeout(timeout) }); }
    catch (e) { if (attempt < 12) { console.log("retry after", String(e.cause?.code ?? e.message).slice(0, 60), p.slice(0, 50)); await sleep(30_000); continue; } throw e; }
    if ((r.status === 502 || r.status === 503 || r.status === 429) && attempt < 4) { await sleep(15_000); continue; }
    if (!r.ok) throw new Error(`${method} ${p} -> ${r.status} ${(await r.text()).slice(0, 400)}`);
    if (raw) return Buffer.from(await r.arrayBuffer());
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  }
}
const fileForm = (file, name, extra = {}) => {
  const form = new FormData();
  const type = name.endsWith(".pdf") ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  form.append("file", new Blob([fs.readFileSync(file)], { type }), name);
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  return form;
};

/* the wizard's own helpers (frontend-v3 lib/smart-fill-boq.ts, lib/merge-smart-fill.ts) */
const tablesFromFile = (result) => result.tables.map((t) => ({ type: t.type, name: t.name, mode: "table", rows: t.rows, rowMeta: t.rowMeta ?? t.rows.map(() => ({ source: "file" })), customColumns: t.customColumns, rawSource: t.rawSource, ignoredColumns: t.ignoredColumns, sourceFileName: result.sourceFileName, verification: result.verification }));
const boqContext = (tables) => tables.slice(0, 20).map((t) => { const columns = [...new Set(t.rows.flatMap((r) => Object.keys(r)))]; return { name: t.name || t.type, columns, rows: t.rows.map((r) => Object.fromEntries(columns.map((k) => [k, String(r[k] ?? "")]))) }; });
const isDate = (k) => /Date$/.test(k) || k === "bookletIssueDay";
const SKIP = new Set(["contractModelKey", "previousContractId", "previousContractLabel"]);
/* What the wizard holds when it opens a new project: its defaults, the creator as the entity's representative, the entity's address. */
async function baseline(title) {
  const me = await call("GET", "/auth/me");
  const entity = await call("GET", "/settings/entity-profile");
  const p = entity.profile ?? {};
  const data = { ...DEFAULTS, title, agentName: me.fullName || me.email, agentEmail: me.email, agentPhone: me.phone || p.phone || "", agentFax: me.fax ?? "", agentJob: me.title ?? "" };
  if (p.address) data.deliveryAddress = p.city ? `${p.address} — ${p.city}` : p.address;
  if (p.building) data.deliveryBuilding = p.building;
  if (p.floor) data.deliveryFloor = p.floor;
  return data;
}
/* The wizard's merge since the ledger: a draft is written only where it is asked about afterwards (lib/assumed-values.ts). */
const DRAFT_QUESTIONS = new Set(["purpose", "activities", "divisionClassification", "classificationConstruction", "classificationMaintenance", "bookletDescription", "agencyDefinition", "projectScope", "workProgram", "workLocationDetails", "executionMethod", "qualitySpecs", "safetySpecs", "teamConditions", "specialConditions", "penalties", "latePenaltiesFormula", "insuranceRequirements", "attachmentsList", "evaluationCriteria"]);
const KEEPS_WIZARD_TEXT = new Set(["executionMethod", "qualitySpecs", "safetySpecs", "specialConditions"]);
const draftIsApplied = (k) => DRAFT_QUESTIONS.has(k) && !KEEPS_WIZARD_TEXT.has(k);
function merge(result) {
  const grounded = new Set(result.groundedKeys ?? []);
  const template = new Set(result.templateKeys ?? []);
  const fromLibrary = new Set((result.entityKeys ?? []).filter((k) => !grounded.has(k)));
  const g = {}, d = {}, e = {};
  for (const [k, v] of Object.entries(result.payload ?? {})) if (!SKIP.has(k)) (fromLibrary.has(k) ? e : grounded.has(k) && k !== "activities" ? g : d)[k] = v;
  const drafts = Object.fromEntries(Object.entries(d).filter(([k]) => !isDate(k) && draftIsApplied(k)));
  const valueSources = {};
  for (const k of Object.keys(drafts)) valueSources[k] = template.has(k) ? "template" : "draft";
  for (const k of Object.keys(e)) valueSources[k] = "entity";
  for (const k of Object.keys(g)) valueSources[k] = "brief";
  return { ...drafts, ...e, ...g, contractModelKey: "", valueSources };
}

async function cycle(ref) {
  const dir = path.join(outDir, ref);
  fs.mkdirSync(dir, { recursive: true });
  const src = path.join(PACK, ref);
  const title = fs.readFileSync(path.join(src, "اسم-المنافسة.txt"), "utf8").split("\n")[0].trim();
  const log = { ref, title, startedAt: new Date().toISOString() };
  const comp = await call("POST", "/competitions", { title: `[تجربة] ${title}`.slice(0, 250) });
  log.competitionId = comp.id;
  console.log(ref, "project", comp.id);

  const files = {};
  for (const [section, name] of [["scope", "1-نطاق-العمل.pdf"], ["specs", "2-المواصفات-والشروط.pdf"]]) {
    const saved = await call("POST", `/competitions/${comp.id}/brief-files`, fileForm(path.join(src, name), name, { section }));
    files[section] = saved;
    console.log(ref, section, "chars", saved.text.length, "truncated", saved.truncated, "transcribed", saved.transcribed);
  }
  const sheet = "3-جدول-الكميات.xlsx";
  const parsed = await call("POST", `/competitions/${comp.id}/boq/parse-file`, fileForm(path.join(src, sheet), sheet));
  const tables = tablesFromFile(parsed);
  files.boq = await call("POST", `/competitions/${comp.id}/brief-files`, fileForm(path.join(src, sheet), sheet, { section: "boq" }));
  console.log(ref, "boq tables", tables.length, "rows", tables.reduce((s, t) => s + t.rows.length, 0), parsed.verification);
  fs.writeFileSync(path.join(dir, "boq-parsed.json"), JSON.stringify(parsed, null, 1));
  fs.writeFileSync(path.join(dir, "brief-text.json"), JSON.stringify({ scope: files.scope.text, specs: files.specs.text, boq: files.boq.text, flags: Object.fromEntries(Object.entries(files).map(([k, f]) => [k, { truncated: f.truncated, transcribed: f.transcribed, chars: f.text.length }])) }, null, 1));

  const t0 = Date.now();
  const result = await call("POST", `/competitions/${comp.id}/generate-from-brief`, { scope: files.scope.text || undefined, specs: files.specs.text || undefined, boq: files.boq.text || undefined, useSimilar: false, includeSourceIds: [], excludeSourceIds: [], boqTables: boqContext(tables) }, { timeout: 130_000 });
  log.seconds = Math.round((Date.now() - t0) / 100) / 10;
  log.generatedBy = result.generatedBy;
  log.model = result.model;
  log.keys = Object.keys(result.payload ?? {}).length;
  log.grounded = (result.groundedKeys ?? []).length;
  log.template = (result.templateKeys ?? []).length;
  log.similarKeys = Object.keys(result.similarPayload ?? {}).length;
  console.log(ref, "smart fill", log.seconds + "s", result.generatedBy, "keys", log.keys, "grounded", log.grounded, "template", log.template);
  fs.writeFileSync(path.join(dir, "smartfill.json"), JSON.stringify(result, null, 1));

  const merged = merge(result);
  fs.writeFileSync(path.join(dir, "applied.json"), JSON.stringify({ keys: Object.keys(merged), grounded: result.groundedKeys, template: result.templateKeys }, null, 1));
  const data = { ...(await baseline(`[تجربة] ${title}`)), ...merged, boqTables: tables };
  await call("PATCH", `/competitions/${comp.id}/tender-data`, { data });
  const stored = await call("GET", `/competitions/${comp.id}/tender-data`);
  fs.writeFileSync(path.join(dir, "tender-data.json"), JSON.stringify(stored, null, 1));
  log.model_ = await call("POST", "/contracts/models/from-activities", { activities: stored.data.activities ? [].concat(stored.data.activities) : [], work: title }).catch((e) => ({ error: String(e) }));

  const state = await call("GET", `/competitions/${comp.id}/booklet-document`);
  fs.writeFileSync(path.join(dir, "booklet-state.json"), JSON.stringify(state, null, 1));
  log.assumed = (state.assumed ?? []).length;
  /* the approval gate, as the wizard's «ارفع للاعتماد» would meet it */
  log.submit = await call("POST", `/competitions/${comp.id}/submit`, {}).then(() => "accepted").catch((e) => String(e.message).slice(0, 260));
  console.log(ref, "questions", log.assumed, "| submit:", log.submit.slice(0, 150));
  for (const format of ["docx", "pdf"]) {
    try {
      const bytes = await call("GET", `/competitions/${comp.id}/booklet-document/file?format=${format}`, undefined, { raw: true });
      fs.writeFileSync(path.join(dir, `booklet.${format}`), bytes);
      console.log(ref, format, bytes.length);
    } catch (e) { log[`${format}Error`] = String(e); console.log(ref, format, "FAILED", String(e).slice(0, 300)); }
  }
  log.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(dir, "run.json"), JSON.stringify(log, null, 1));
}

for (const ref of refs) {
  try { await cycle(ref); } catch (e) { console.error(ref, "ERR", e.message); fs.mkdirSync(path.join(outDir, ref), { recursive: true }); fs.writeFileSync(path.join(outDir, ref, "error.txt"), String(e.stack)); }
}
