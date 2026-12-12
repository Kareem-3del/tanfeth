import { theme } from './theme.js';

/* Shared helpers: API calls, formatting, data colours, and what can be derived from a run record. */

export async function api(path, opts) {
  const r = await fetch(path, opts);
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}

export const fmt = n => Number(n || 0).toLocaleString('en-US');
export const kfmt = n => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(Math.round(n || 0)));
export const dur = s => (s >= 90 ? `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s` : `${Math.round(s || 0)}s`);
export const num = s => Number(String(s ?? '').replace(/,/g, '')) || 0;
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const short = r => r.tender || r.title || r.job;

/* Categorical data colours in a fixed order (checked for colour-vision deficiency on the dark surface). */
export const DATA = theme.palette.data;
export const PHASES = [['measure', 'Measure'], ['extract', 'Extract'], ['render', 'Render + validate'], ['handoff', 'Audit + smart fill'], ['review', 'Review']];
export const TOKEN_KINDS = ['Input, not cached', 'Input, from cache', 'Output'];
export const TASKS = ['boq', 'specs', 'scope'];
export const TASK_NAMES = { boq: 'Bill of quantities', specs: 'Specifications', scope: 'Scope of work' };

/* Verdicts are states, so they use status colours and always carry a letter as well. */
export const VERDICTS = [
  { key: 'faithful', letter: 'F', label: 'Faithful', color: theme.palette.state.done, points: 100 },
  { key: 'partial', letter: 'P', label: 'Partial', color: theme.palette.data[0], points: 60 },
  { key: 'generic', letter: 'G', label: 'Generic', color: theme.palette.state.running, points: 25, dark: true },
  { key: 'contradicts', letter: 'C', label: 'Contradicts', color: theme.palette.state.error, points: 0 },
  { key: 'not_in_booklet', letter: '–', label: 'Not in booklet', color: theme.palette.state.off, points: null },
];
export const VERDICT = Object.fromEntries(VERDICTS.map(v => [v.key, v]));

export const runState = r => (r.queued ? 'queued' : r.busy ? 'running' : r.state === 'error' ? 'failed' : 'done');
export const STATE_COLOR = { done: 'success', running: 'warning', queued: 'default', failed: 'error' };
export const scoreColor = s => (s >= 80 ? 'success' : s >= 50 ? 'warning' : 'error');

const cleanLog = d => d.log.filter(l => !/finished run was kept|by the reviewer/.test(l.msg));
export const runEnd = d => (d.busy ? d.now : Math.max(...cleanLog(d).map(l => l.t)));

/* Time spans of a run, read off its audit log — works for runs saved by any version of the lab. */
export function spans(d) {
  const log = cleanLog(d), end = runEnd(d);
  const find = re => log.find(l => re.test(l.msg));
  const out = [];
  const add = (name, phase, a, b, running) => { if (a) out.push({ name, phase, t0: a.t, t1: b ? b.t : end, open: !b && running }); };
  const dispatch = find(/^Dispatching/);
  out.push({ name: 'Measure sources', phase: 0, t0: d.started, t1: dispatch ? dispatch.t : end, open: !dispatch && d.state === 'running' });
  for (const k of TASKS) add(TASK_NAMES[k], 1, find(new RegExp(`^\\[${k}\\] request opened`)), find(new RegExp(`^\\[${k}\\] (completed|FAILED)`)), d.state === 'running');
  add('Render + validate', 2, find(/^All extractions returned/), find(/deliverables released$/), d.state === 'running');
  add('BoQ audit', 3, find(/^Independent BoQ audit/), find(/^BoQ audit(:| FAILED)/), d.busy);
  add('Smart fill', 3, find(/^Sending result to Tanfeeth/), find(/^Smart fill (returned|FAILED)/), d.busy);
  for (let n = 1; n < 9; n += 1) {
    const a = find(new RegExp(`^Round ${n}: judging`));
    if (!a) break;
    add(`Review round ${n}`, 4, a, find(new RegExp(`^Round ${n}: score`)) || find(/^Review FAILED/), d.busy);
  }
  return { spans: out, t0: d.started, t1: Math.max(end, d.started + 1), waits: log.filter(l => /^Rate limit/.test(l.msg)).length };
}

/* Every model request of a run with its token counts, in the order they ran. */
export function requests(d) {
  const out = TASKS.filter(k => d.tasks[k] && d.tasks[k].in != null).map(k => ({ name: TASK_NAMES[k], key: k, ...d.tasks[k] }));
  if (d.audit && d.audit.in != null) out.push({ name: 'BoQ audit', key: 'audit', in: d.audit.in, cached: d.audit.cached || 0, out: d.audit.out, secs: d.audit.secs });
  const hist = (d.review || {}).history || [];
  hist.forEach(h => { if (h.in != null) out.push({ name: `Review round ${h.round}`, key: `review${h.round}`, in: h.in, cached: h.cached || 0, out: h.out, secs: h.secs }); });
  if (d.review && d.review.in != null && !hist.some(h => h.in != null)) out.push({ name: 'Review', key: 'review', in: d.review.in, cached: d.review.cached || 0, out: d.review.out, secs: d.review.secs });
  return out;
}

export const fieldVerdicts = review => (review && review.verdicts && Object.keys(review.verdicts).length
  ? review.verdicts : Object.fromEntries(((review && review.recs) || []).filter(r => r.verdict).map(r => [r.field, r.verdict])));

/* Word-level overlap of two texts, 0–1 (Jaccard on word sets). */
export function similarity(a, b) {
  const words = t => new Set(String(t).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 1));
  const A = words(a), B = words(b);
  if (!A.size && !B.size) return 1;
  let both = 0;
  for (const w of A) if (B.has(w)) both += 1;
  return both / (A.size + B.size - both);
}

/* Plain-language reading of a fidelity score. */
export const fidelityWord = s => (s >= 80 ? 'closely matches' : s >= 50 ? 'partly matches' : 'poorly matches');
