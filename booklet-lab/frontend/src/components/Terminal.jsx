import { Flex } from './bits.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Box, IconButton } from '@mui/material';
import { X } from 'lucide-react';
import { useLab } from '../App.jsx';
import { TASKS, VERDICT, VERDICTS, api, dur, fieldVerdicts, fmt, kfmt, pct, requests, runState, short, similarity, spans } from '../lib.js';
import { MONO } from '../theme.js';

/* The terminal is where the machinery is laid bare: request anatomy, what reads what, how alike things are.
   Everything in it is drawn with characters. */
const INK = { g: '#7dff9a', d: '#4c8a61', w: '#d9f7e0', a: '#ffc857', r: '#ff7b7b', b: '#6ec3ff', m: '#d79bff' };
const T = ({ c = 'w', children }) => <span style={{ color: INK[c] }}>{children}</span>;
const bar = (value, max, width = 30) => { const n = max ? Math.round((value / max) * width) : 0; return '█'.repeat(Math.max(0, Math.min(width, n))) + '░'.repeat(Math.max(0, width - n)); };
const pad = (s, n) => String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
const shade = p => ' ░▒▓█'[Math.min(4, Math.floor(p * 5))];
const rule = (title, width = 92) => `── ${title} ${'─'.repeat(Math.max(0, width - title.length - 4))}`;
const H = ({ children }) => <div><T c="g">{rule(children)}</T></div>;
const Row = ({ children }) => <div>{children}</div>;

/* ---- anatomy: how one request is put together, and the five requests of a run ---- */
function Anatomy({ a, run }) {
  if (!a) return <Row><T c="d"># loading…</T></Row>;
  const o = (run && run.opts) || {}, lim = a.limits;
  return (<>
    <H>anatomy of a request</H>
    <Row><T c="g">POST /v1/messages</T> <T c="d">(streamed)</T></Row>
    {[['model', a.model], ['max_tokens', fmt(a.max_tokens)], ['thinking', a.thinking], ['output_config.effort', run ? o.effort : 'low | medium | high  (one value for the whole run)'],
      ['speed', run ? (o.fast === false ? 'standard' : 'fast') : 'fast | standard  (one value for the whole run)'], ['betas', a.betas.join(', ')], ['fallbacks', `"${a.fallbacks}"  (a refusal is re-run on a fallback model)`]]
      .map(([k, v], i, all) => <Row key={k}><T c="d">{i === all.length - 1 ? '└─' : '├─'} </T><T c="b">{pad(k, 22)}</T><T>{v}</T></Row>)}
    <Row> </Row>
    <Row><T c="g">system</T> <T c="d">({fmt(a.system_chars)} chars, identical in every request)</T></Row>
    <Row><T c="d">│ </T><T>{a.system_prompt}</T></Row>
    <Row> </Row>
    <Row><T c="g">messages[0].content</T></Row>
    <Row><T c="d">├─ </T><T c="b">source blocks        </T><T>one per file: PDF by Files API id, HTML as text, JSON/text as is</T></Row>
    <Row><T c="d">│    └─ </T><T c="a">cache_control       </T><T>ephemeral, on the last source block</T></Row>
    <Row><T c="d">└─ </T><T c="b">task prompt          </T><T>the only part that differs between the five requests</T></Row>
    <Row> </Row>
    <Row><T c="d"># </T><T c="d">{a.cache}</T></Row>
    <Row> </Row>
    <H>the five requests of a run</H>
    <Row><T c="d">{pad('request', 9)}{pad('answer', 42)}{lpad('prompt', 8)}{lpad('schema', 8)}  reads → makes</T></Row>
    {a.requests.map(q => (
      <Row key={q.name}><T c="g">{pad(q.name, 9)}</T><T>{pad(q.kind, 42)}</T><T c="b">{lpad(fmt(q.prompt_chars), 8)}</T><T c="b">{lpad(q.schema_fields || '–', 8)}</T>
        <T c="d">  {q.reads.join(' + ')} → </T><T>{q.makes.join(', ')}</T></Row>))}
    <Row><T c="d"># prompt = characters of the task prompt; schema = leaf fields of the JSON answer, checked in code</T></Row>
    <Row> </Row>
    <H>scoring rubric</H>
    {Object.entries(a.rubric.points).map(([k, v]) => <Row key={k}><T c="b">{pad(k, 16)}</T><T>{lpad(v, 4)} </T><T c="g">{bar(v, 100, 40)}</T></Row>)}
    <Row><T c="b">{pad('not_in_booklet', 16)}</T><T c="d">   – left out of the average</T></Row>
    <Row><T c="d"># {a.rubric.formula}</T></Row>
    <Row> </Row>
    <H>limits and source priority</H>
    {[['input tokens / minute', fmt(lim.input_tokens_per_minute)], ['source tokens / tender', fmt(lim.max_source_tokens_per_tender)], ['tenders at once', lim.tenders_at_once],
      ['largest PDF', `${(lim.max_pdf_bytes / 1e6).toFixed(0)} MB`], ['rate-limit retries', lim.rate_limit_retries]].map(([k, v]) => <Row key={k}><T c="b">{pad(k, 26)}</T><T>{v}</T></Row>)}
    <Row><T c="b">{pad('kept first → last', 26)}</T><T>{a.source_priority.join('  >  ')}</T></Row>
    <Row><T c="b">{pad('price / million tokens', 26)}</T><T>input ${a.price_per_mtok.input} · cache read ${a.price_per_mtok.cache_read} · output ${a.price_per_mtok.output} · fast ×{a.price_per_mtok.fast_multiplier}</T></Row>
  </>);
}

/* ---- relations: the dependency graph as a matrix and as a tree ---- */
const NODES = ['sources', 'scope', 'specs', 'boq', 'deliverables', 'audit', 'smart fill', 'review', 'final fields'];
const READS = { scope: ['sources'], specs: ['sources'], boq: ['sources'], deliverables: ['scope', 'specs', 'boq'], audit: ['sources', 'boq'], 'smart fill': ['scope', 'specs', 'boq'],
  review: ['sources', 'audit', 'smart fill'], 'final fields': ['smart fill', 'review'] };
function Relations({ run }) {
  const state = n => {
    if (!run) return '';
    const t = run.tasks[n];
    if (t) return t.state;
    if (n === 'sources') return 'done';
    if (n === 'deliverables') return run.result ? 'done' : 'queued';
    if (n === 'audit') return (run.audit || {}).state || (run.busy ? 'queued' : 'skipped');
    if (n === 'smart fill') return (run.smartfill || {}).state || (run.busy ? 'queued' : 'skipped');
    if (n === 'review') return (run.review || {}).state || (run.busy ? 'queued' : 'skipped');
    return (run.review || {}).recs ? 'done' : run.busy ? 'queued' : 'skipped';
  };
  const col = s => ({ done: 'g', running: 'a', error: 'r', queued: 'd', skipped: 'd' }[s] || 'w');
  const fanIn = n => (READS[n] || []).length, fanOut = n => NODES.filter(m => (READS[m] || []).includes(n)).length;
  return (<>
    <H>who reads whom — rows read columns</H>
    <Row><T c="d">{' '.repeat(15)}{NODES.map((n, i) => lpad(i + 1, 3)).join('')}   in  out</T></Row>
    {NODES.map((n, i) => (
      <Row key={n}><T c="d">{lpad(i + 1, 2)} </T><T c={col(state(n))}>{pad(n, 12)}</T>
        {NODES.map(m => <T key={m} c={(READS[n] || []).includes(m) ? 'g' : 'd'}>{(READS[n] || []).includes(m) ? '  ■' : n === m ? '  ╲' : '  ·'}</T>)}
        <T c="b">{lpad(fanIn(n), 5)}{lpad(fanOut(n), 5)}</T>{run && <T c={col(state(n))}>   {state(n)}</T>}</Row>))}
    <Row><T c="d"># in = how many things it reads · out = how many things read it · {NODES.length} nodes, {Object.values(READS).reduce((a, r) => a + r.length, 0)} edges, longest chain 5</T></Row>
    <Row> </Row>
    <H>the same graph, drawn</H>
    <Row><T c="g">sources</T><T c="d"> ──┬──▶ </T><T>scope </T><T c="d">──┐</T></Row>
    <Row><T c="d">   │     ├──▶ </T><T>specs </T><T c="d">──┼──▶ </T><T>deliverables</T><T c="d"> (xlsx, pdf, pdf)</T></Row>
    <Row><T c="d">   │     └──▶ </T><T>boq   </T><T c="d">──┼──▶ </T><T c="b">smart fill</T><T c="d"> ───────────┬──▶ </T><T c="m">review</T><T c="d"> ──▶ </T><T>final fields</T></Row>
    <Row><T c="d">   │            │    │                         │        ▲</T></Row>
    <Row><T c="d">   │            └────┴──▶ </T><T>audit</T><T c="d"> ─────────────────┘        │</T></Row>
    <Row><T c="d">   └────────────────────────────────────────────────────┘</T></Row>
    <Row><T c="d"># the review reads the original sources directly, so an extraction mistake cannot hide a smart-fill mistake</T></Row>
    {run && (<><Row> </Row><H>this run, in order</H>
      {spans(run).spans.map(s => <Row key={s.name}><T c="b">{pad(s.name.toLowerCase(), 20)}</T><T c="d">+{lpad(dur(s.t0 - run.started), 7)}  </T>
        <T c="g">{' '.repeat(Math.round(((s.t0 - run.started) / (spans(run).t1 - run.started)) * 50))}{'█'.repeat(Math.max(1, Math.round(((s.t1 - s.t0) / (spans(run).t1 - run.started)) * 50)))}</T>
        <T>  {dur(s.t1 - s.t0)}{s.open ? ' …' : ''}</T></Row>)}</>)}
  </>);
}

/* ---- similarity: how alike tenders are, and how far each field was from what the booklet supports ---- */
function Similarity({ stats, run }) {
  const reviewed = ((stats && stats.runs) || []).filter(r => r.verdicts && Object.keys(r.verdicts).length);
  const agree = (a, b) => { const keys = Object.keys(a.verdicts).filter(k => b.verdicts[k]); return keys.length ? keys.filter(k => a.verdicts[k] === b.verdicts[k]).length / keys.length : null; };
  const recs = run && run.review && run.review.recs ? run.review.recs : [];
  const text = (run && run.checks || []).filter(c => /word for word/.test(c.name) && /\d+\/\d+/.test(c.detail));
  return (<>
    {run && (<>
      <H>{`field similarity · run ${run.id}`}</H>
      {recs.length ? (<>
        <Row><T c="d">{pad('field', 26)}{pad('smart fill vs. recommended (shared words)', 44)}verdict</T></Row>
        {recs.map(r => { const s = similarity(r.current_text, r.proposed_text); return (
          <Row key={r.field}><T c="b">{pad(r.field, 26)}</T><T c={s > 0.6 ? 'g' : s > 0.3 ? 'a' : 'r'}>{bar(s, 1, 30)}</T><T>{lpad(Math.round(s * 100), 5)}%      </T>
            <T c={r.verdict === 'contradicts' ? 'r' : r.verdict === 'generic' ? 'a' : 'b'}>{(r.verdict || r.severity).replace(/_/g, ' ')}</T></Row>); })}
        <Row><T c="d"># a short bar means the field had to be largely rewritten to match the booklet</T></Row>
      </>) : <Row><T c="d"># no review for this run</T></Row>}
      <Row> </Row>
      <H>extraction vs. source, word for word</H>
      {text.length ? text.map(c => { const [a, b] = c.detail.split('/').map(Number); return (
        <Row key={c.name}><T c="b">{pad(c.name.replace(/ (lines|descriptions) found word for word in the source.*/, ''), 26)}</T><T c="g">{bar(a, b, 30)}</T><T>{lpad(`${a}/${b}`, 10)}  {pct(a, b)}%</T></Row>); })
        : <Row><T c="d"># string check not available for this run (the sources are PDF, or checks have not run)</T></Row>}
      <Row> </Row>
    </>)}
    <H>verdict agreement between tenders</H>
    {reviewed.length > 1 ? (<>
      <Row><T c="d">{' '.repeat(16)}{reviewed.map((r, i) => lpad(i + 1, 5)).join('')}</T></Row>
      {reviewed.map((a, i) => (
        <Row key={a.job}><T c="d">{lpad(i + 1, 2)} </T><T c="b">{pad(short(a), 13)}</T>
          {reviewed.map(b => { const v = a.job === b.job ? 1 : agree(a, b); return <T key={b.job} c={v == null ? 'd' : v > 0.66 ? 'g' : v > 0.33 ? 'a' : 'r'}>{v == null ? '    ·' : ` ${shade(v)}${lpad(Math.round(v * 100), 3)}`}</T>; })}</Row>))}
      <Row><T c="d"># share of fields that got the same verdict in both tenders (only fields recorded in both)</T></Row>
      <Row><T c="d"># high agreement across unrelated tenders points at smart fill itself, not at any one booklet</T></Row>
    </>) : <Row><T c="d"># needs at least two reviewed tenders</T></Row>}
    <Row> </Row>
    <H>verdicts by field, all tenders</H>
    {(() => {
      const fields = [...new Set(reviewed.flatMap(r => Object.keys(r.verdicts)))];
      const rows = fields.map(f => ({ f, counts: VERDICTS.map(v => reviewed.filter(r => r.verdicts[f] === v.key).length) }))
        .sort((x, y) => (y.counts[3] * 3 + y.counts[2] * 2 + y.counts[1]) - (x.counts[3] * 3 + x.counts[2] * 2 + x.counts[1]));
      return rows.length ? rows.map(({ f, counts }) => (
        <Row key={f}><T c="b">{pad(f, 26)}</T>{VERDICTS.map((v, i) => <span key={v.key} style={{ color: v.color === '#4a5752' ? INK.d : v.color }}>{v.letter.repeat(counts[i])}</span>)}
          <T c="d">{' '.repeat(Math.max(1, 14 - counts.reduce((a, n) => a + n, 0)))}{VERDICTS.map((v, i) => counts[i] ? `${v.letter}:${counts[i]}` : '').filter(Boolean).join(' ')}</T></Row>)) : <Row><T c="d"># no reviews yet</T></Row>;
    })()}
  </>);
}

/* ---- tokens: where the input and output went ---- */
function Tokens({ stats, run }) {
  const row = (name, q, max) => { const fresh = q.in - (q.cached || 0), w = 46, total = q.in + q.out, n = x => Math.round((x / max) * w);
    return (<Row key={name}><T c="b">{pad(name, 20)}</T><T c="b">{'█'.repeat(n(fresh))}</T><T c="a">{'▓'.repeat(n(q.cached || 0))}</T><T c="g">{'▒'.repeat(n(q.out))}</T>
      <T c="d">{' '.repeat(Math.max(1, w + 2 - n(fresh) - n(q.cached || 0) - n(q.out)))}</T><T>{lpad(kfmt(total), 7)}</T><T c="d">  cache {pct(q.cached || 0, q.in)}%{q.secs ? `  ${Math.round(q.out / Math.max(1, q.secs))} tok/s` : ''}</T></Row>); };
  const legend = <Row><T c="b">█ input, not cached  </T><T c="a">▓ input, from cache  </T><T c="g">▒ output</T></Row>;
  if (run) {
    const reqs = requests(run), max = Math.max(1, ...reqs.map(q => q.in + q.out)), u = run.usage;
    return (<>
      <H>{`tokens per request · run ${run.id}`}</H>{legend}
      {reqs.length ? reqs.map(q => row(q.name.toLowerCase(), q, max)) : <Row><T c="d"># no request has finished yet</T></Row>}
      {u && (<><Row> </Row><H>cost arithmetic</H>
        <Row><T c="b">{pad('input, not cached', 22)}</T><T>{lpad(fmt(u.input - u.cached), 12)}</T></Row>
        <Row><T c="b">{pad('input, from cache', 22)}</T><T>{lpad(fmt(u.cached), 12)}</T><T c="d">   ({pct(u.cached, u.input)}% of input — billed at a fraction of the price)</T></Row>
        <Row><T c="b">{pad('output', 22)}</T><T>{lpad(fmt(u.output), 12)}</T></Row>
        <Row><T c="b">{pad('requests', 22)}</T><T>{lpad(u.requests, 12)}</T></Row>
        <Row><T c="g">{pad('estimated cost', 22)}</T><T c="g">{lpad(`$${u.cost.toFixed(2)}`, 12)}</T><T c="d">   {(run.opts || {}).fast === false ? 'standard speed' : 'fast mode, twice the list price'}</T></Row></>)}
      {Object.keys(run.file_tokens || {}).length > 0 && (<><Row> </Row><H>source files by size</H>
        {Object.entries(run.file_tokens).sort((a, b) => b[1] - a[1]).map(([f, n]) => { const read = (run.used || []).includes(f); return (
          <Row key={f}><T c={read ? 'w' : 'd'}>{pad(f.split('/').pop(), 44)}</T><T c={read ? 'b' : 'd'}>{bar(n, Math.max(...Object.values(run.file_tokens)), 26)}</T><T>{lpad(kfmt(n), 7)}</T><T c={read ? 'g' : 'a'}>  {read ? 'read' : 'left out'}</T></Row>); })}</>)}
    </>);
  }
  const rows = ((stats && stats.runs) || []).filter(r => r.usage && r.usage.input), max = Math.max(1, ...rows.map(r => r.usage.input + r.usage.output));
  return (<><H>tokens per tender</H>{legend}{rows.length ? rows.map(r => row(short(r), { in: r.usage.input, cached: r.usage.cached, out: r.usage.output }, max)) : <Row><T c="d"># recorded for runs made in this version of the lab</T></Row>}</>);
}

function Ps({ stats }) {
  const rows = (stats && stats.runs) || [], lim = stats && stats.limits;
  return (<>
    <H>runs</H>
    <Row><T c="d">{pad('id', 10)}{pad('tender', 16)}{pad('state', 9)}{lpad('files', 7)}{lpad('tokens', 10)}{lpad('boq', 5)}{lpad('audit', 7)}{lpad('fidel', 7)}{lpad('time', 9)}{lpad('cost', 9)}</T></Row>
    {rows.map(r => { const s = runState(r); return (
      <Row key={r.job}><T c="d">{pad(r.job, 10)}</T><T c="b">{pad(short(r), 16)}</T><T c={{ done: 'g', running: 'a', queued: 'd', failed: 'r' }[s]}>{pad(s, 9)}</T>
        <T>{lpad(`${r.used}/${r.files}`, 7)}{lpad(r.tokens ?? '–', 10)}{lpad(r.items ?? '–', 5)}{lpad(r.boq_accuracy != null ? `${r.boq_accuracy}%` : '–', 7)}
          {lpad(r.first_score != null ? `${r.first_score}%` : '–', 7)}{lpad(dur(r.secs), 9)}{lpad(r.usage && r.usage.cost != null ? `$${r.usage.cost.toFixed(2)}` : '–', 9)}</T></Row>); })}
    {lim && (<><Row> </Row><H>rate limiter</H>
      <Row><T c="b">{pad('input tokens / minute', 24)}</T><T c={lim.available < lim.itpm * 0.15 ? 'r' : 'g'}>{bar(lim.itpm - lim.available, lim.itpm, 40)}</T><T>  {kfmt(lim.itpm - lim.available)} of {kfmt(lim.itpm)} in use</T></Row>
      <Row><T c="b">{pad('slots', 24)}</T><T c="g">{bar(stats.totals.busy, lim.slots, 40)}</T><T>  {Math.min(stats.totals.busy, lim.slots)} of {lim.slots} tenders running</T></Row></>)}
  </>);
}

function Tail({ run }) {
  if (!run) return <Row><T c="d"># open a run to follow its log</T></Row>;
  return (<>{run.log.map((l, i) => (
    <Row key={i}><T c="d">{new Date(l.t * 1000).toISOString().slice(11, 23)} </T><T c="g">{pad(l.stage, 11)}</T>
      <T c={/FAILED/.test(l.msg) ? 'r' : /^(Rate limit|Skipped)/.test(l.msg) ? 'a' : 'w'}>{l.msg}</T></Row>))}
    {run.busy && <Row><T c="g">▌</T></Row>}</>);
}

/* ---- live: what is happening right now, redrawn several times a second ---- */
const SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const clock = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const sweep = (tick, width = 26, block = 7) => { const pos = tick % (width + block); return Array.from({ length: width }, (_, i) => (i >= pos - block && i < pos ? '█' : '░')).join(''); };
const spark = values => { const max = Math.max(1, ...values); return values.map(v => '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor((v / max) * 8))]).join(''); };
const STAGES = [['intake', 'intake'], ['encoding', 'measure'], ['extraction', 'extract'], ['rendering', 'render'], ['validation', 'validate']];

/* A failed step offers to pick the run up right there. */
const Again = ({ run }) => (run.retry_from && !run.busy
  ? <span role="button" tabIndex={0} className="term-retry" style={{ color: INK.g, cursor: 'pointer', marginInlineStart: 12, textDecoration: 'underline' }}
      onClick={() => api(`/api/retry/${run.id}`, { method: 'POST' }).catch(e => alert(e.message))}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.click(); }}>[ retry from here ]</span> : null);

function Live({ stats, run, samples, upload, tick }) {
  const lim = stats && stats.limits, spin = SPIN[tick % SPIN.length];
  const meter = lim ? <><T c="b">{pad('tok/min', 10)}</T><T c={lim.available < lim.itpm * 0.15 ? 'r' : 'g'}>{bar(lim.itpm - lim.available, lim.itpm, 26)}</T><T>  {kfmt(lim.itpm - lim.available)} / {kfmt(lim.itpm)}</T></> : null;
  const uploading = upload && (<>
    <H>upload</H>
    <Row><T c="b">{pad('file', 10)}</T><T>{upload.name}</T></Row>
    <Row><T c="b">{pad('sent', 10)}</T><T c={upload.error ? 'r' : 'g'}>{bar(upload.pct, 100, 26)}</T><T>  {upload.error ? `failed — ${upload.error}` : upload.pct >= 100 ? `received by the lab ${spin}` : `${upload.pct}%  ${spin}`}</T></Row>
    <Row> </Row></>);

  if (!run) {
    const rows = (stats && stats.runs) || [], busy = rows.filter(r => r.busy);
    return (<>
      {uploading}
      <H>{`live · ${busy.length} running`}</H>
      {busy.length ? busy.map(r => (
        <Row key={r.job}><T c="a">{r.queued ? '○' : spin} </T><T c="b">{pad(short(r), 16)}</T><T c="g">{pad(r.queued ? 'queued' : (r.stage || ''), 12)}</T><T>{lpad(clock(r.secs), 7)}  </T><T c="d">{(r.last || '').slice(0, 110)}</T></Row>))
        : <Row><T c="d"># nothing is running. start one under “New run” — this view follows it as soon as it begins.</T></Row>}
      <Row> </Row>
      {meter && <Row>{meter}</Row>}
      {rows.filter(r => !r.busy).slice(0, 6).length > 0 && (<><Row> </Row><H>latest finished</H>
        {rows.filter(r => !r.busy).slice(0, 6).map(r => { const s = runState(r); return (
          <Row key={r.job}><T c={s === 'done' ? 'g' : 'r'}>{s === 'done' ? '✓' : '✕'} </T><T c="b">{pad(short(r), 16)}</T><T>{lpad(dur(r.secs), 8)}  </T>
            <T c="d">{r.items != null ? `${r.items} boq lines` : ''}{r.boq_accuracy != null ? ` · audit ${r.boq_accuracy}%` : ''}{r.first_score != null ? ` · fidelity ${r.first_score}%` : ''}{s !== 'done' ? String(r.error || '').slice(0, 90) : ''}</T></Row>); })}</>)}
      <Row><T c="d"># open a run to follow its requests, characters written and log line by line</T></Row>
    </>);
  }

  const d = run, at = STAGES.findIndex(s => s[0] === d.stage), over = d.stage === 'complete' || d.state === 'done';
  const mark = (state) => ({ done: <T c="g">✓</T>, running: <T c="a">{spin}</T>, error: <T c="r">✕</T>, queued: <T c="d">·</T>, skipped: <T c="d">–</T> }[state] || <T c="d">·</T>);
  const stageState = i => (d.state === 'error' && i === at ? 'error' : over || i < at ? 'done' : i === at ? 'running' : 'queued');
  const later = x => (x ? (x.state === 'queued' ? 'queued' : x.state) : d.busy ? 'queued' : 'skipped');
  const elapsed = d.busy ? d.now - d.started : d.worked;
  const rate = k => { const xs = samples.slice(-24).map(s => s[k] || 0); return xs.slice(1).map((v, i) => Math.max(0, v - xs[i])); };
  const line = (name, state, body) => <Row key={name}><T c="d">  </T>{mark(state)} <T c={state === 'running' ? 'w' : 'b'}>{pad(name, 12)}</T>{body}</Row>;
  const rv = d.review, au = d.audit, sf = d.smartfill;
  return (<>
    {uploading}
    <H>{`live · run ${d.id}`}</H>
    <Row><T c="b">{pad('tender', 10)}</T><T>{(d.title || d.source.File || '').slice(0, 96)}</T></Row>
    <Row><T c="b">{pad('state', 10)}</T><T c={d.state === 'error' ? 'r' : d.busy ? 'a' : 'g'}>{d.state === 'error' ? 'FAILED' : d.busy ? `RUNNING ${spin}` : 'DONE'}</T>
      <T c="d">   elapsed </T><T>{clock(elapsed)}</T><T c="d">   effort </T><T>{(d.opts || {}).effort || '–'}</T><T c="d">   speed </T><T>{(d.opts || {}).fast === false ? 'standard' : 'fast'}</T>
      {d.source.Tokens && <><T c="d">   sources </T><T>{d.source.Tokens} tokens</T></>}</Row>
    {meter && <Row>{meter}</Row>}
    <Row> </Row>
    <Row><T c="b">{pad('stages', 10)}</T>{STAGES.map(([key, name], i) => <span key={key}>{mark(stageState(i))} <T c={stageState(i) === 'running' ? 'w' : 'd'}>{name}</T><T c="d">{'  ─  '}</T></span>)}
      {mark(later(au))} <T c="d">audit{'  ─  '}</T>{mark(later(sf))} <T c="d">smart fill{'  ─  '}</T>{mark(later(rv))} <T c="d">review</T></Row>
    <Row> </Row>
    <Row><T c="g">requests</T></Row>
    {TASKS.filter(k => d.tasks[k]).map(k => { const t = d.tasks[k], secs = t.secs ?? (t.start ? d.now - t.start : 0), r = rate(k);
      return line(k, t.state, t.state === 'running'
        ? <><T c="a">{sweep(tick)}</T><T>  {clock(secs)}  </T><T>{lpad(fmt(t.chars || 0), 8)} chars  </T><T c="g">{spark(r.length ? r : [0])}</T></>
        : t.state === 'done' ? <><T c="g">{'█'.repeat(26)}</T><T>  {clock(secs)}  </T><T>{lpad(fmt(t.out), 8)} tokens out  </T><T c="d">{Math.round(t.out / Math.max(1, t.secs))} tok/s · cache {pct(t.cached || 0, t.in)}%</T></>
        : t.state === 'error' ? <T c="r">failed after {clock(secs)}</T> : <T c="d">{'░'.repeat(26)}  waiting for the first request to cache the sources</T>); })}
    {line('audit', later(au), !au ? <T c="d">{d.busy ? 'after extraction' : 'not part of this run'}</T> : au.state === 'running' ? <><T c="a">{sweep(tick)}</T><T>  {clock(d.now - au.start)}  </T><T c="d">second read of the sources</T></>
      : au.state === 'error' ? <><T c="r">{String(au.error).slice(0, 100)}</T><Again run={d} /></> : <><T c="g">{bar(au.accuracy || 0, 100, 26)}</T><T>  {au.correct}/{au.lines} lines confirmed · {au.missing.length} missed</T></>)}
    {line('smart fill', later(sf), !sf ? <T c="d">{d.busy ? 'after extraction' : 'not sent'}</T> : sf.state === 'running' ? <><T c="a">{sweep(tick)}</T><T>  {clock(d.now - sf.start)}  </T><T c="d">tanfeeth is filling the form</T></>
      : sf.state === 'error' ? <><T c="r">{String(sf.error).slice(0, 100)}</T><Again run={d} /></> : <T>{sf.fields.length} fields proposed · source: {sf.generatedBy}</T>)}
    {line('review', later(rv), !rv ? <T c="d">{d.busy ? 'after smart fill' : 'not part of this run'}</T> : rv.state === 'queued' ? <T c="d">waiting for smart fill and the audit</T>
      : rv.state === 'running' ? <><T c="a">{sweep(tick)}</T><T>  {clock(d.now - rv.start)}  </T><T c="d">round {(rv.history || []).length + 1}: a verdict for every field</T></>
      : rv.state === 'error' ? <><T c="r">{String(rv.error).slice(0, 100)}</T><Again run={d} /></> : <><T c={rv.score >= 80 ? 'g' : rv.score >= 50 ? 'a' : 'r'}>{bar(rv.score, 100, 26)}</T><T>  fidelity {rv.score}% · {rv.recs.length} changes recommended</T></>)}
    <Row> </Row>
    <Row><T c="g">log</T><T c="d"> (latest {Math.min(14, d.log.length)} of {d.log.length})</T></Row>
    {d.log.slice(-14).map((l, i) => (
      <Row key={i}><T c="d">  {new Date(l.t * 1000).toISOString().slice(11, 19)} </T><T c="g">{pad(l.stage, 11)}</T><T c={/FAILED/.test(l.msg) ? 'r' : /^(Rate limit|Skipped)/.test(l.msg) ? 'a' : 'w'}>{l.msg}</T></Row>))}
    {d.state === 'error' && <Row><T c="r">  [FAIL] {d.error}</T><Again run={d} /></Row>}
    {d.busy ? <Row><T c="g">  ▌</T></Row> : d.state === 'done' && <Row><T c="g">  [ OK ] run finished in {dur(d.worked)}{d.usage && d.usage.cost != null ? ` · estimated cost $${d.usage.cost.toFixed(2)}` : ''}</T></Row>}
  </>);
}

const COMMANDS = [['live', 'what is happening now'], ['anatomy', 'how a request is built'], ['relations', 'what reads what'], ['similarity', 'how alike things are'], ['tokens', 'where the tokens went'], ['ps', 'runs and limits'], ['tail', 'follow the log']];

export default function Terminal({ open, onClose, left, cmd, setCmd }) {
  const { stats, runData, upload } = useLab();
  const run = runData && runData.run, samples = (runData && runData.samples) || [];
  const [anatomy, setAnatomy] = useState(null);
  const [tick, setTick] = useState(0);
  const body = useRef(null);
  const moving = open && cmd === 'live' && ((run && run.busy) || (stats && stats.totals.busy > 0) || (upload && !upload.error));
  useEffect(() => { if (open && !anatomy) api('/api/anatomy').then(setAnatomy).catch(() => {}); }, [open, anatomy]);
  useEffect(() => { if (!moving) return undefined; const timer = setInterval(() => setTick(t => t + 1), 110); return () => clearInterval(timer); }, [moving]);
  useEffect(() => { if ((cmd === 'tail' || cmd === 'live') && body.current && run && run.busy) body.current.scrollTop = body.current.scrollHeight; }, [cmd, run && run.log.length]); // eslint-disable-line
  if (!open) return null;
  return (
    <Box id="terminal" sx={{ position: 'fixed', left, right: 0, bottom: 0, height: '46vh', zIndex: 1200, bgcolor: '#050a07', borderTop: '1px solid #1f5c36', display: 'flex', flexDirection: 'column',
      fontFamily: MONO, fontSize: 12.5, lineHeight: 1.55, boxShadow: '0 -12px 40px rgba(0,0,0,0.55)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 1.5, borderBottom: '1px dashed #1f5c36', minHeight: 36 }}>
        <Box sx={{ color: INK.g, mr: 1 }}>lab@booklet:~{run ? `/runs/${run.id}` : ''}$</Box>
        {COMMANDS.map(([name, what]) => (
          <Box key={name} component="button" title={what} onClick={() => setCmd(name)} data-cmd={name}
            sx={{ font: 'inherit', cursor: 'pointer', px: 1, py: 0.25, border: '1px dashed', borderColor: cmd === name ? INK.g : '#1f5c36', bgcolor: cmd === name ? INK.g : 'transparent', color: cmd === name ? '#04110a' : '#6fc98a' }}>{name}</Box>))}
        <Box sx={{ flex: 1 }} />
        <Box sx={{ color: INK.d }}>{run ? `scope: run ${run.id}` : 'scope: all tenders'}</Box>
        <IconButton size="small" onClick={onClose} aria-label="Close terminal" sx={{ color: INK.g }}><X size={16} /></IconButton>
      </Box>
      <Box ref={body} id="terminal-body" sx={{ flex: 1, overflow: 'auto', p: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: INK.w }}>
        <Row><T c="g">lab@booklet</T><T c="d">:</T><T c="b">~{run ? `/runs/${run.id}` : ''}</T><T c="d">$ </T><T>{cmd}{run ? ` --run ${run.id}` : ' --all'}{cmd === 'live' ? ' --follow' : ''}</T></Row>
        <Row> </Row>
        {cmd === 'live' && <Live stats={stats} run={run} samples={samples} upload={upload} tick={tick} />}
        {cmd === 'anatomy' && <Anatomy a={anatomy} run={run} />}
        {cmd === 'relations' && <Relations run={run} />}
        {cmd === 'similarity' && <Similarity stats={stats} run={run} />}
        {cmd === 'tokens' && <Tokens stats={stats} run={run} />}
        {cmd === 'ps' && <Ps stats={stats} />}
        {cmd === 'tail' && <Tail run={run} />}
      </Box>
    </Box>
  );
}
