import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Autocomplete, Box, Button, Chip, TextField, LinearProgress, Link as MuiLink, Paper, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Tooltip, Typography } from '@mui/material';
import { LineChart } from '@mui/x-charts/LineChart';
import { ExternalLink, RotateCcw, Trash2 } from 'lucide-react';
import { useLab } from '../App.jsx';
import Flow from '../components/Flow.jsx';
import { Bars, Col, Empty, Facts, Flex, Grid12, KeyFigure, Legend, Panel, Safe, Section, StateChip } from '../components/bits.jsx';
import { DATA, PHASES, TASKS, TASK_NAMES, TOKEN_KINDS, api, dur, fidelityWord, fmt, kfmt, pct, requests, runEnd, runState, scoreColor, spans } from '../lib.js';
import { MONO, theme } from '../theme.js';

const CHECK = { PASS: ['success', 'PASS'], WARN: ['warning', 'WARN'], FAIL: ['error', 'FAIL'], 'N/A': ['default', 'N/A'] };
const TONE = { success: 'success.main', warning: 'warning.main', error: 'error.main' };

/* Title, state and the two views of a run. The one destructive action sits apart and stays quiet. */
export function RunHeader({ run: d, refresh, tab }) {
  const navigate = useNavigate();
  const { refreshStats } = useLab();
  const act = async path => { try { await api(path, { method: 'POST' }); } catch (e) { alert(e.message); } };
  return (
    <Box sx={{ mb: 3 }}>
      <Flex align="flex-start" justify="space-between" gap={3} wrap>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Flex align="center" gap={1.25} sx={{ mb: 0.5 }}>
            <span id="run-state"><StateChip state={runState(d)} /></span>
            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: MONO }}>RUN {d.id.toUpperCase()}{d.source.Archive ? ` · ${d.source.Archive}` : ''}</Typography>
          </Flex>
          <Typography variant="h5" component="h1" dir="auto" id="run-title" sx={{ maxWidth: '60ch' }}>{d.title || d.source.File}</Typography>
          <CategoryField run={d} onSaved={refresh} />
          <Typography variant="caption" color="text.secondary">
            {(d.opts || {}).engines ? `${d.opts.engines.extract.model} extracts · ${d.opts.engines.review.model} reviews · ` : ''}effort {(d.opts || {}).effort || '–'} · {(d.opts || {}).fast === false ? 'standard speed' : 'fast mode'} · started {new Date(d.started * 1000).toLocaleString('en-GB')}
          </Typography>
        </Box>
        <Flex gap={1} align="center">
          {d.retry_from && !d.busy && <Tooltip title="Continues at the step that failed; everything that already succeeded is kept"><Button id="run-retry" size="small" variant="contained" startIcon={<RotateCcw size={15} />} onClick={async () => { await act(`/api/retry/${d.id}`); refresh(); }}>Retry from {d.retry_from}</Button></Tooltip>}
          {d.tanfeeth && d.tanfeeth.url && <Button size="small" variant="outlined" component="a" href={d.tanfeeth.url} target="_blank" rel="noopener">{d.tanfeeth.saved ? 'Review in Tanfeeth' : 'Open the draft in Tanfeeth'}</Button>}
          {!d.busy && <Tooltip title="Delete this run and its files"><Button size="small" color="inherit" sx={{ color: 'text.secondary' }} startIcon={<Trash2 size={15} />} onClick={async () => {
            if (!window.confirm('Delete this run and its files from the lab? This cannot be undone.')) return;
            await act(`/api/delete/${d.id}`); await refreshStats(); navigate('/');
          }}>Delete</Button></Tooltip>}
        </Flex>
      </Flex>
      {d.state === 'error' && <Typography color="error" variant="body2" sx={{ mt: 1.5, maxWidth: '80ch' }}>{d.error}</Typography>}
      <Tabs value={tab} onChange={(e, v) => navigate(`/${v === 'process' ? 'run' : 'compare'}/${d.id}`)} sx={{ mt: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="process" label="Process" />
        <Tab value="compare" label="Compare with source" />
      </Tabs>
    </Box>
  );
}

function Gantt({ run }) {
  const { spans: list, t0, t1, waits } = spans(run), total = t1 - t0, pos = t => ((t - t0) / total) * 100;
  return (
    <Box>
      <Legend items={PHASES.map(([, name], i) => [DATA[i], name])} />
      {list.map(s => (
        <Box key={s.name} sx={{ display: 'grid', gridTemplateColumns: '150px 1fr 72px', gap: 1.5, alignItems: 'center', py: 0.5 }}>
          <Typography variant="body2" color="text.secondary" noWrap>{s.name}</Typography>
          <Box sx={{ position: 'relative', height: 10, bgcolor: 'surface.track', borderRadius: '3px' }}>
            <Tooltip arrow title={`${s.name}\nStarted +${dur(s.t0 - t0)} · ${s.open ? 'running' : `took ${dur(s.t1 - s.t0)}`}`}>
              <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${pos(s.t0)}%`, width: `${Math.max(0.5, pos(s.t1) - pos(s.t0))}%`, bgcolor: DATA[s.phase], borderRadius: '3px', opacity: s.open ? 0.6 : 1 }} />
            </Tooltip>
          </Box>
          <Typography variant="body2" sx={{ fontFamily: MONO, textAlign: 'right' }}>{dur(s.t1 - s.t0)}{s.open ? '…' : ''}</Typography>
        </Box>
      ))}
      <Box sx={{ display: 'grid', gridTemplateColumns: '150px 1fr 72px', gap: 1.5, mt: 0.5 }}>
        <span />
        <Flex justify="space-between">{[0, 0.25, 0.5, 0.75, 1].map(t => <Typography key={t} variant="caption" color="text.secondary" sx={{ fontFamily: MONO }}>{dur(total * t)}</Typography>)}</Flex>
      </Box>
      {waits > 0 && <Typography variant="caption" color="warning.main" sx={{ display: 'block', mt: 1 }}>{waits} rate-limit wait(s) during this run — see the audit log.</Typography>}
    </Box>
  );
}

/* What the run established, in a sentence. */
function outcome(d, passed, judged) {
  if (d.state === 'error') return 'This run failed before it could finish.';
  if (d.state === 'running') return 'Extraction is in progress.';
  const parts = [];
  const a = d.audit;
  if (a && a.accuracy != null) parts.push(a.accuracy === 100 && !a.missing.length ? `All ${a.lines} bill-of-quantities lines were confirmed against the source` : `${a.correct} of ${a.lines} bill-of-quantities lines were confirmed, ${a.missing.length} missed`);
  else if (d.result) parts.push(`${d.result.items} bill-of-quantities lines were extracted`);
  if (judged) parts.push(passed === judged ? 'every integrity check passed' : `${judged - passed} integrity check${judged - passed === 1 ? '' : 's'} need a look`);
  return `${parts.join(' and ')}.`;
}

/* What the tender is about. Set by the sender or by the extraction; a person can correct it here. */
function CategoryField({ run, onSaved }) {
  const [options, setOptions] = useState([]);
  useEffect(() => { api('/api/categories').then(d => setOptions(d.items)).catch(() => {}); }, []);
  const save = async value => {
    const next = (value || '').trim();
    if (next === (run.category || '')) return;
    await api(`/api/category/${run.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ category: next }) });
    onSaved && onSaved();
  };
  return (
    <Autocomplete id="run-category" freeSolo size="small" options={options} value={run.category || ''} sx={{ maxWidth: 340, my: 1 }}
      onChange={(e, v) => save(v)} onBlur={e => save(e.target.value)}
      renderInput={params => <TextField {...params} label="Category" placeholder="e.g. نظافة المدن" dir="auto"
        helperText={run.category_by === 'user' ? 'Set by you' : run.category_by === 'sender' ? 'Chosen in the extension when it was pulled' : run.category ? 'Classified from the booklet' : 'Not classified yet'} />} />
  );
}

export default function Run({ run: d, samples, refresh }) {
  const logRef = useRef(null);
  const tasks = d.tasks, keys = TASKS.filter(k => tasks[k]), u = d.usage || {}, r = d.result || {}, rv = d.review;
  const secs = k => tasks[k].secs ?? (tasks[k].start ? d.now - tasks[k].start : 0);
  const nUsed = (d.used || d.sources || [1]).length, nAll = (d.sources || [1]).length;
  const judged = (d.checks || []).filter(c => c.status !== 'N/A'), passed = judged.filter(c => c.status === 'PASS').length;
  const reqs = requests(d), used = new Set(d.used || d.sources || []), ft = d.file_tokens || {}, files = d.sources || [d.source.File];
  const maxT = Math.max(1, ...keys.map(secs));
  useEffect(() => { const el = logRef.current; if (el && d.busy) el.scrollTop = el.scrollHeight; }, [d.log.length, d.busy]);

  return (
    <Box>
      <RunHeader run={d} refresh={refresh} tab="process" />

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h6" component="p" sx={{ maxWidth: '70ch', mb: 0.5, fontWeight: 600 }}>{outcome(d, passed, judged.length)}</Typography>
        <Typography color="text.secondary" sx={{ maxWidth: '70ch', mb: 3 }}>
          {rv && rv.score != null ? <>Tanfeeth’s smart fill <Box component="span" sx={{ color: TONE[scoreColor(rv.score)] }}>{fidelityWord(rv.score)}</Box> this booklet — see “Compare with source”.</>
            : d.busy ? 'The page updates on its own; the run continues if you leave.' : 'This run was not sent to Tanfeeth smart fill.'}
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 4, mb: 3 }}>
          <KeyFigure label="BoQ lines confirmed" value={d.audit && d.audit.accuracy != null ? d.audit.accuracy : '–'} unit={d.audit && d.audit.accuracy != null ? '%' : ''}
            progress={d.audit && d.audit.accuracy} color="success" note={r.items != null ? `${r.items} lines extracted` : 'After extraction'} />
          <KeyFigure label="Checks passed" value={d.checks ? passed : '–'} unit={d.checks ? `/ ${judged.length}` : ''} progress={d.checks ? pct(passed, judged.length) : undefined}
            color={passed < judged.length ? 'warning' : 'success'} note="Structural and word-for-word checks" />
          <KeyFigure label="Smart fill fidelity" value={rv && rv.score != null ? rv.score : '–'} unit={rv && rv.score != null ? '%' : ''} tone={rv && rv.score != null ? TONE[scoreColor(rv.score)] : 'text.primary'}
            progress={rv && rv.score} color={scoreColor((rv || {}).score || 0)} note={rv && rv.recs ? `${rv.recs.length} changes recommended` : 'After the review'} />
          <KeyFigure label="Processing time" value={dur(d.busy ? runEnd(d) - d.started : d.worked)} note={d.busy ? 'Running' : 'Finished · waiting on a person is not counted'} />
        </Box>
        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Facts items={[['Sources read', `${nUsed} of ${nAll}`, nUsed < nAll ? 'Some files were left out to stay within the tender budget' : ''], d.source.Tokens ? ['Source tokens', d.source.Tokens] : null,
            ['Requests', u.requests ?? '–'], ['Input tokens', u.input ? kfmt(u.input) : '–'], ['Read from cache', u.input ? `${pct(u.cached, u.input)}%` : '–'],
            ['Output tokens', u.output ? kfmt(u.output) : '–'], ['Estimated cost', u.cost != null ? `$${u.cost.toFixed(2)}${u.unpriced ? ' +' : ''}` : '–', u.unpriced ? `${u.unpriced} OpenAI request(s) are not included in the estimate` : '']]} />
        </Box>
      </Paper>

      <Section index={1} title="Pipeline" hint="What feeds what, and when">
        <Grid12>
          <Col><Panel title="Stages of this run" hint="An arrow means “is read by”"><Flow run={d} onRetry={async () => { try { await api(`/api/retry/${d.id}`, { method: 'POST' }); } catch (e) { alert(e.message); } refresh(); }} /></Panel></Col>
          <Col><Panel title="Timeline"><Gantt run={d} /></Panel></Col>
        </Grid12>
      </Section>

      <Section index={2} title="Model requests" hint="Three extractions, then the audit and the review">
        <Grid12>
          <Col span={6}>
            <Panel title="Extraction" hint={d.state === 'running' ? 'Live' : 'Time and output rate per request'}>
              {keys.map(k => { const t = tasks[k]; return (
                <Box key={k} sx={{ display: 'grid', gridTemplateColumns: '150px 1fr 136px', gap: 1.5, alignItems: 'center', py: 0.75 }}>
                  <Typography variant="body2" color="text.secondary">{TASK_NAMES[k]}</Typography>
                  <LinearProgress variant={t.state === 'running' ? 'indeterminate' : 'determinate'} value={t.state === 'queued' ? 0 : (secs(k) / maxT) * 100}
                    color={t.state === 'error' ? 'error' : t.state === 'running' ? 'warning' : 'primary'} sx={{ height: 6, borderRadius: 3 }} />
                  <Typography variant="caption" sx={{ fontFamily: MONO, textAlign: 'right' }}>
                    {dur(secs(k))}{t.state === 'running' && t.chars ? ` · ${kfmt(t.chars)} chars` : t.out ? ` · ${Math.round(t.out / Math.max(1, t.secs))} tok/s` : ''}
                  </Typography>
                </Box>); })}
              {samples.length > 2 && (
                <Safe><LineChart height={200} skipAnimation
                  xAxis={[{ data: samples.map(s => s.t - samples[0].t), valueFormatter: v => dur(v), label: 'Seconds since the first sample' }]}
                  yAxis={[{ valueFormatter: kfmt, label: 'Characters written', width: 62 }]}
                  series={keys.map(k => ({ data: samples.map(s => s[k]), label: TASK_NAMES[k], color: DATA[TASKS.indexOf(k)], showMark: false, curve: 'linear' }))} /></Safe>)}
              {samples.length <= 2 && d.state === 'running' && <Typography variant="caption" color="text.secondary">The live curve starts once the first request streams.</Typography>}
            </Panel>
          </Col>
          <Col span={6}>
            <Panel title="Tokens per request" hint="Every request of the run on one scale">
              {reqs.length ? (<>
                <Legend items={TOKEN_KINDS.map((name, i) => [DATA[i], name])} />
                <Bars rows={reqs.map(q => ({ key: q.key, label: q.name, text: kfmt(q.in + q.out), parts: [
                  { value: q.in - (q.cached || 0), color: DATA[0], name: TOKEN_KINDS[0], text: fmt(q.in - (q.cached || 0)) },
                  { value: q.cached || 0, color: DATA[1], name: TOKEN_KINDS[1], text: fmt(q.cached || 0) },
                  { value: q.out, color: DATA[2], name: TOKEN_KINDS[2], text: fmt(q.out) }] }))} />
              </>) : <Empty>No request has finished yet.</Empty>}
            </Panel>
          </Col>
        </Grid12>
      </Section>

      <Section index={3} title="Evidence" hint="What was read, what was checked, what happened">
        <Grid12>
          <Col span={6}>
            <Panel title="Source files" hint={Object.keys(ft).length ? 'Size in tokens; files left out of the run are greyed' : `${files.length} file${files.length === 1 ? '' : 's'}`}>
              {Object.keys(ft).length > 0 && <Box sx={{ mb: 2 }}><Bars labelWidth={220} rows={files.map(f => { const read = !d.used || used.has(f); return { key: f, label: f.split('/').pop(),
                text: ft[f] != null ? kfmt(ft[f]) : read ? 'read' : 'left out',
                parts: [{ value: ft[f] != null ? ft[f] : 0, color: read ? DATA[0] : theme.palette.state.off, name: read ? 'Tokens, read' : 'Tokens, left out of the run', text: fmt(ft[f]) }] }; })} /></Box>}
              <Flex gap={1} wrap>
                {files.map(f => <Chip key={f} size="small" variant="outlined" component="a" clickable target="_blank" href={`/files/${d.id}/${f.split('/').map(encodeURIComponent).join('/')}`}
                  label={f.split('/').pop()} color={!d.used || used.has(f) ? 'default' : 'warning'} sx={{ maxWidth: 260 }} />)}
              </Flex>
            </Panel>
          </Col>
          <Col span={6}>
            <Panel title="Integrity checks" hint={d.checks ? `${passed} of ${judged.length} passed` : undefined}>
              {d.checks ? d.checks.map(c => (
                <Box key={c.name} className="check" sx={{ display: 'grid', gridTemplateColumns: '56px 1fr auto', gap: 1.5, alignItems: 'center', py: 0.75, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
                  <Chip size="small" variant="outlined" color={CHECK[c.status][0]} label={CHECK[c.status][1]} />
                  <Typography variant="body2">{c.name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontFamily: MONO }}>{c.detail}</Typography>
                </Box>)) : <Empty>Checks run after extraction.</Empty>}
            </Panel>
          </Col>
          <Col>
            <Panel title="Audit log" hint="Every step, timestamped">
              <Box ref={logRef} component="pre" sx={{ m: 0, p: 1.5, maxHeight: 280, overflow: 'auto', fontFamily: MONO, fontSize: 12, lineHeight: 1.7, whiteSpace: 'pre-wrap', bgcolor: 'surface.sunken', borderRadius: 1 }}>
                {d.log.map((l, i) => (
                  <div key={i}><Box component="span" sx={{ color: 'text.disabled' }}>{new Date(l.t * 1000).toISOString().slice(11, 19)}</Box>{'  '}
                    <Box component="span" sx={{ color: 'primary.main' }}>{l.stage.toUpperCase().padEnd(11)}</Box>
                    <Box component="span" sx={{ color: /FAILED/.test(l.msg) ? 'error.main' : /^(Rate limit|Skipped|WARN)/.test(l.msg) ? 'warning.main' : 'text.primary' }}>{l.msg}</Box></div>))}
              </Box>
            </Panel>
          </Col>
        </Grid12>
      </Section>

      <Section index={4} title="Bill of quantities" hint={d.result ? `${r.items} line${r.items === 1 ? '' : 's'}` : undefined}>
        <Grid12>
          <Col span={8}>
            <Panel title="Lines" hint={d.result && r.items > r.preview.length ? `First ${r.preview.length} of ${r.items}` : undefined}>
              {d.result && r.preview.length ? (
                <TableContainer sx={{ maxHeight: 380 }}><Table size="small" stickyHeader id="boq-table">
                  <TableHead><TableRow><TableCell>#</TableCell><TableCell>Section</TableCell><TableCell>Description</TableCell><TableCell>Unit</TableCell><TableCell align="right">Qty</TableCell></TableRow></TableHead>
                  <TableBody>{r.preview.map((x, i) => (
                    <TableRow key={i}><TableCell sx={{ fontFamily: MONO }}>{x.item_no}</TableCell><TableCell dir="auto">{x.section}</TableCell><TableCell dir="auto">{x.description}</TableCell>
                      <TableCell dir="auto">{x.unit}</TableCell><TableCell align="right" sx={{ fontFamily: MONO }}>{x.quantity}</TableCell></TableRow>))}</TableBody>
                </Table></TableContainer>
              ) : <Empty>{d.result ? 'The booklet has no bill of quantities.' : 'Available after extraction.'}</Empty>}
            </Panel>
          </Col>
          <Col span={4}>
            <Flex column gap={2} sx={{ height: '100%' }}>
              <Panel title="Deliverables" sx={{ height: 'auto' }}>
                {d.result ? <Flex column gap={1} id="deliverables">{r.files.map(f => (
                  <Button key={f.url} component={MuiLink} href={f.url} target="_blank" variant="outlined" color="inherit" endIcon={<ExternalLink size={15} />} sx={{ justifyContent: 'space-between' }}>{f.name}</Button>))}</Flex>
                  : <Empty>Not ready.</Empty>}
              </Panel>
              {d.result && r.units.length > 0 && <Panel title="Lines by unit" sx={{ height: 'auto' }}><Bars labelWidth={90} rows={r.units.map(x => ({ label: x.name, text: String(x.count), parts: [{ value: x.count, color: DATA[0], name: 'Lines' }] }))} /></Panel>}
              {d.result && r.sections.length > 1 && <Panel title="Lines by section" sx={{ height: 'auto' }}><Bars labelWidth={120} rows={r.sections.map(x => ({ label: x.name, text: String(x.count), parts: [{ value: x.count, color: DATA[0], name: 'Lines' }] }))} /></Panel>}
            </Flex>
          </Col>
        </Grid12>
      </Section>
    </Box>
  );
}
