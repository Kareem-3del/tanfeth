// Dev helper: POST feed payloads (JSONL) to the platform's ingest endpoint.
// usage: node post-feed.mjs <file.jsonl> <apiBase> <sourceKey>
import { readFileSync } from 'node:fs';
const [file, base, key] = process.argv.slice(2);
let ok = 0, unchanged = 0, failed = 0, obs = 0;
for (const line of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
  const res = await fetch(`${base}/api/ingest/contracts`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, 'x-feed-version': '1' }, body: line,
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) { body.unchanged ? unchanged++ : ok++; obs += body.observations ?? 0; }
  else { failed++; if (failed <= 3) console.error(res.status, JSON.stringify(body).slice(0, 300)); }
}
console.log({ ok, unchanged, failed, observations: obs });
