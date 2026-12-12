// Test seed for «مكتبة بنود الجهة» on staging: `seed` approves a small set, `clear` retires everything it finds.
// The texts are the wording Etimad's own booklets of the five test tenders carry. usage: node library.mjs seed|clear|show
const API = "https://demo.tanfeeth.io/api";
const j = await (await fetch(API + "/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin@example.com", password: "secret" }) })).json();
const h = { authorization: "Bearer " + j.tokens.accessToken, "content-type": "application/json" };
const call = async (method, path, body) => { const r = await fetch(API + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${t.slice(0, 200)}`); return JSON.parse(t); };
const mode = process.argv[2];
const view = await call("GET", "/settings/clause-library");
const live = view.entries.filter((e) => !e.retired);
if (mode === "show") { for (const e of live) console.log(e.key, JSON.stringify(e.modelKeys), String(e.value).slice(0, 60)); console.log(live.length, "live of", view.entries.length, "| slots", view.slots.length); }
if (mode === "clear") { for (const e of live) await call("DELETE", `/settings/clause-library/entries/${e.id}`); console.log("retired", live.length); }
if (mode === "seed") {
  const profile = (await call("GET", "/settings/entity-profile")).profile ?? {};
  const note = "بذرة قياس مؤقتة";
  const entries = [
    { key: "latePenaltiesFormula", value: "تفرض 2% عن كل خمسة أيام تأخير من قيمة البند المقصر به", modelKeys: [] },
    { key: "latePenaltiesFormula", value: "يرجى الرجوع لنموذج العقد", modelKeys: ["operation_maintenance"] },
    { key: "penalties", value: "يحق للجهة الحكومية فرض غرامات على المتعاقد بحيث تغطي الغرامة جوانب التقصير كافة، أو التأخير في التنفيذ، وفقاً لما تنص عليه كراسة الشروط والمواصفات وهذا البند.", modelKeys: [] },
    { key: "standstillDays", value: 5, modelKeys: [] },
    { key: "projectInsurance", value: false, modelKeys: [] },
    { key: "projectInsurance", value: true, modelKeys: ["operation_maintenance"] },
    { key: "includesTraining", value: false, modelKeys: [] },
    { key: "attachmentsList", value: "جدول الكميات والأسعار\nنطاق العمل المفصل\nنموذج العقد", modelKeys: [] },
    ...(profile.about ? [{ key: "agencyDefinition", value: String(profile.about).trim(), modelKeys: [] }] : []),
  ];
  for (const e of entries) await call("POST", "/settings/clause-library/entries", { ...e, note });
  console.log("approved", entries.length, "| agencyDefinition from profile:", Boolean(profile.about));
}
