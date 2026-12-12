import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, Button, Chip, FormControl, MenuItem, Paper, Select, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { Gauge, gaugeClasses } from '@mui/x-charts/Gauge';
import { LineChart } from '@mui/x-charts/LineChart';
import { Check, ExternalLink, RefreshCw, X } from 'lucide-react';
import { RunHeader } from './Run.jsx';
import { Empty, Facts, Flex, KeyFigure, Panel, Safe, Section, VerdictCell, VerdictLegend } from '../components/bits.jsx';
import { DATA, VERDICTS, api, dur, fidelityWord, fieldVerdicts, scoreColor } from '../lib.js';
import { MONO, theme } from '../theme.js';

const SCORE = { success: theme.palette.success.main, warning: theme.palette.warning.main, error: theme.palette.error.main };
const TONE = { success: 'success.main', warning: 'warning.main', error: 'error.main' };
const REC_COLOR = { high: 'error.main', medium: 'warning.main', low: 'secondary.main' };
const FRAME = { width: '100%', height: 620, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: '#fff', display: 'block' };
const enc = path => path.split('/').map(encodeURIComponent).join('/');

/* Tanfeeth's own printed booklet (Ministry model, filled) when the run kept a test project there; else the fields. */
function Booklets({ run: d, refresh }) {
  const srcs = d.sources || [d.source.File], sf = d.smartfill, recs = (d.review || {}).recs || [];
  const [src, setSrc] = useState(srcs[0]);
  const kept = (d.tanfeeth || {}).id, printed = (d.tanfeeth || {}).booklet || {};
  const [view, setView] = useState(printed.url ? 'tanfeeth' : 'fields');
  const [fetching, setFetching] = useState(false);
  const fetchBooklet = async () => {
    setFetching(true);
    try { await api(`/api/booklet/${d.id}`, { method: 'POST' }); setView('tanfeeth'); } catch (e) { alert(e.message); }
    setFetching(false);
    refresh();
  };
  const version = recs.map(r => r.status[0]).join('');   // the generated page reloads only when a change is accepted or rejected
  const url = `/files/${d.id}/${enc(src)}`;
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
      <Box>
        <Flex align="center" justify="space-between" sx={{ mb: 1, minHeight: 40 }}>
          <Typography variant="subtitle2">Source booklet</Typography>
          <FormControl size="small" sx={{ maxWidth: '62%' }}>
            <Select value={src} onChange={e => setSrc(e.target.value)} sx={{ fontSize: 12 }}>
              {srcs.map(s => <MenuItem key={s} value={s} dir="auto" sx={{ fontSize: 12 }}>{s.split('/').pop()}</MenuItem>)}
            </Select>
          </FormControl>
        </Flex>
        {/* PDFs need the browser's viewer, which a sandboxed frame blocks; HTML sources stay sandboxed (no script) */}
        {/\.pdf$/i.test(src)
          ? <Box component="iframe" key={url} src={url} title="Source booklet" sx={FRAME} />
          : <Box component="iframe" key={url} src={url} sandbox="" title="Source booklet" sx={FRAME} />}
      </Box>
      <Box>
        <Flex align="center" justify="space-between" wrap gap={1} sx={{ mb: 1, minHeight: 40 }}>
          <Flex align="center" gap={1}>
            <Typography variant="subtitle2">Generated booklet</Typography>
            {kept && (
              <Flex gap={0.5}>
                <Chip size="small" label="Tanfeeth booklet" color={view === 'tanfeeth' ? 'primary' : 'default'} variant={view === 'tanfeeth' ? 'filled' : 'outlined'} onClick={() => (printed.url ? setView('tanfeeth') : fetchBooklet())} />
                <Chip size="small" label={`Fields${recs.some(r => r.status === 'accepted') ? ' · accepted changes' : ''}`} color={view === 'fields' ? 'primary' : 'default'} variant={view === 'fields' ? 'filled' : 'outlined'} onClick={() => setView('fields')} />
              </Flex>
            )}
          </Flex>
          <Flex gap={0.5}>
            {kept && <Button id="booklet-refresh" size="small" color="inherit" disabled={fetching} startIcon={<RefreshCw size={14} />} onClick={fetchBooklet}>{fetching ? 'Printing…' : printed.url ? 'Print again' : 'Print in Tanfeeth'}</Button>}
            {view === 'tanfeeth' && printed.url
              ? <Button size="small" color="inherit" href={printed.url} target="_blank" endIcon={<ExternalLink size={14} />}>Open</Button>
              : sf && sf.state === 'done' && <Button size="small" color="inherit" href={`/preview/${d.id}/generated`} target="_blank" endIcon={<ExternalLink size={14} />}>Open</Button>}
          </Flex>
        </Flex>
        {view === 'tanfeeth' && printed.url
          ? <Box component="iframe" id="tanfeeth-booklet-frame" key={printed.at} src={`${printed.url}?v=${Math.round(printed.at || 0)}`} title="Tanfeeth booklet" sx={FRAME} />
          : sf && sf.state === 'done'
            ? <Box component="iframe" id="generated-frame" key={version} src={`/preview/${d.id}/generated?v=${version}`} sandbox="" title="Generated booklet" sx={FRAME} />
            : <Box sx={{ height: 620, display: 'grid', placeItems: 'center', border: '1px dashed', borderColor: 'divider', borderRadius: 1 }}><Typography color="text.secondary">Available after the smart-fill handoff</Typography></Box>}
        {printed.error && <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }} dir="auto">Tanfeeth could not print the booklet: {printed.error}</Typography>}
        {!kept && sf && sf.state === 'done' && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>These are the smart-fill fields only. Keep the run as a test project in Tanfeeth to see the booklet Tanfeeth prints from them.</Typography>}
      </Box>
    </Box>
  );
}

export default function Compare({ run: d, refresh }) {
  const rv = d.review, sf = d.smartfill;
  const act = async path => { try { await api(path, { method: 'POST' }); } catch (e) { alert(e.message); } refresh(); };
  const ready = rv && rv.state === 'done';
  const waiting = !rv ? (d.busy ? 'Waiting for the earlier stages…' : 'This run was not sent to Tanfeeth smart fill, so there is nothing to compare.')
    : rv.state === 'queued' ? 'Waiting for smart fill and the BoQ audit…'
    : rv.state === 'running' ? `Judging each field against the source… ${Math.round(d.now - rv.start)}s${(rv.history || []).length ? ` · previous rounds: ${rv.history.map(h => `${h.score}%`).join(' → ')}` : ''}`
    : rv.state === 'error' ? rv.error : '';
  const recs = ready ? rv.recs : [], pending = recs.filter(r => r.status === 'pending').length, accepted = recs.filter(r => r.status === 'accepted').length;
  const hist = (rv && rv.history) || [], counts = (rv && rv.counts) || {}, verdicts = fieldVerdicts(rv);
  const fields = sf && sf.fields ? sf.fields.map(f => f.key) : Object.keys(verdicts);
  const jump = field => { const el = document.getElementById(`rec-${field}`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const first = hist.length ? hist[0].score : ready ? rv.score : null;
  const wanted = (useLocation().state || {}).field;   // set when the page is opened from a verdict-matrix cell
  useEffect(() => { if (wanted && ready) setTimeout(() => jump(wanted), 150); }, [wanted, ready, d.id]); // eslint-disable-line

  return (
    <Box>
      <RunHeader run={d} refresh={refresh} tab="compare" />

      <Paper variant="outlined" sx={{ p: 3 }}>
        {!ready ? <Typography color={rv && rv.state === 'error' ? 'error' : 'text.secondary'}>{waiting}</Typography> : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '210px 1fr' }, gap: 4, alignItems: 'center' }}>
            <Safe><Gauge skipAnimation id="score-gauge" height={180} value={rv.score} startAngle={-120} endAngle={120} innerRadius="78%" text={({ value }) => `${value}%`}
              sx={{ [`& .${gaugeClasses.valueText}`]: { fontSize: 32, fontWeight: 700, fontFamily: MONO }, [`& .${gaugeClasses.valueArc}`]: { fill: SCORE[scoreColor(rv.score)] } }} /></Safe>
            <Box>
              <Typography variant="h6" component="p" sx={{ maxWidth: '70ch', fontWeight: 600, mb: 0.5 }}>
                Tanfeeth’s smart fill <Box component="span" sx={{ color: TONE[scoreColor(first)] }}>{fidelityWord(first)}</Box> this booklet{first !== rv.score ? `: ${first}% as received, ${rv.score}% with the accepted changes.` : '.'}
              </Typography>
              <Typography variant="body2" color="text.secondary" dir="auto" sx={{ maxWidth: '85ch', mb: 2.5 }}>{rv.summary}</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 3, mb: 2.5 }}>
                <KeyFigure label="Fields · weight 75%" value={rv.fields_score ?? '–'} unit={rv.fields_score != null ? '%' : ''} progress={rv.fields_score} color={scoreColor(rv.fields_score || 0)} />
                <KeyFigure label="BoQ audit · weight 25%" value={rv.boq_score ?? 'n/a'} unit={rv.boq_score != null ? '%' : ''} progress={rv.boq_score} color="success" />
                <KeyFigure label="Changes recommended" value={recs.length} note={`${accepted} accepted · ${pending} pending`} />
                <KeyFigure label="Reviewed in" value={dur(rv.secs)} note={rv.auto ? 'Auto-accept was on' : `${hist.length || 1} round${hist.length > 1 ? 's' : ''}`} />
              </Box>
              <Flex gap={1} wrap align="center">
                {pending > 0 && <Button id="accept-all" variant="contained" startIcon={<Check size={16} />} onClick={() => act(`/api/review/${d.id}/all/accept`)}>Accept all {pending}</Button>}
                {pending > 0 && <Button color="inherit" sx={{ color: 'text.secondary' }} startIcon={<X size={16} />} onClick={() => act(`/api/review/${d.id}/all/reject`)}>Reject all</Button>}
                {accepted > 0 && !pending && <Button variant="contained" startIcon={<RefreshCw size={16} />} onClick={() => act(`/api/review/${d.id}/rerun/run`)}>Re-evaluate with accepted changes</Button>}
                <Button color="inherit" sx={{ color: 'text.secondary' }} href={rv.url} target="_blank" endIcon={<ExternalLink size={14} />}>Final fields (JSON)</Button>
              </Flex>
            </Box>
          </Box>)}
        {ready && (
          <Box sx={{ mt: 3, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', maxWidth: '95ch' }}>
              How the score is made: every field is judged against the source files — faithful 100, partial 60, generic 25, contradicts 0; a field the booklet does not cover is left out. The fields average counts for 75% and the BoQ audit for 25%.
              {(rv.unrated || []).length ? ` ${rv.unrated.length} fields were not rated.` : ''}{rv.guide_found ? '' : ' The filling instructions file was not found.'}
            </Typography>
          </Box>)}
      </Paper>

      {ready && (
        <Section index={1} title="Fields" hint="One cell per smart-fill field, in form order">
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: hist.length > 1 ? '1.4fr 1fr' : '1fr' }, gap: 2 }}>
            <Panel title="Verdict per field" hint="Click a cell to jump to its recommended change">
              <Flex wrap gap={0.5}>
                {fields.map(f => { const rec = recs.find(r => r.field === f); return (
                  <VerdictCell key={f} size={30} verdict={verdicts[f]} onClick={rec ? () => jump(f) : undefined}
                    tip={`${f}\n${verdicts[f] ? verdicts[f].replace(/_/g, ' ') : 'not recorded for this run'}${rec ? `\nchange ${rec.status}` : ''}`} />); })}
              </Flex>
              <VerdictLegend />
              <Box sx={{ mt: 2 }}><Facts items={VERDICTS.map(v => [v.label, counts[v.key] || 0])} /></Box>
            </Panel>
            {hist.length > 1 && (
              <Panel title="Score per round" hint="Round 1 is smart fill as received">
                <Safe><LineChart skipAnimation height={170} hideLegend xAxis={[{ data: hist.map(h => h.round), scaleType: 'point', valueFormatter: v => `Round ${v}` }]}
                  yAxis={[{ min: 0, max: 100, valueFormatter: v => `${v}%`, width: 46 }]} series={[{ data: hist.map(h => h.score), color: DATA[0], label: 'Score', valueFormatter: v => `${v}%` }]} /></Safe>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  Later rounds judge corrections the reviewer itself proposed — read them as a consistency check, not an independent grade.
                </Typography>
              </Panel>)}
          </Box>
        </Section>)}

      <Section index={ready ? 2 : 1} title="Booklets" hint="The source on the left, what Tanfeeth would hold on the right">
        <Panel><Booklets run={d} refresh={refresh} /></Panel>
      </Section>

      {ready && (
        <Section index={3} title="Recommended changes" hint={recs.length ? `${recs.length} · most serious first` : undefined}>
          {recs.length ? recs.map((r, i) => (
            <Paper variant="outlined" key={r.field} id={`rec-${r.field}`} className={`rec ${r.status}`}
              sx={{ borderLeft: 3, borderLeftColor: r.status === 'accepted' ? 'success.main' : r.status === 'rejected' ? 'divider' : REC_COLOR[r.severity], p: 2.5, mb: 1.5, opacity: r.status === 'rejected' ? 0.55 : 1 }}>
              <Flex align="center" justify="space-between" gap={2} wrap sx={{ mb: 1 }}>
                <Flex align="center" gap={1} wrap>
                  <Typography sx={{ fontFamily: MONO, fontWeight: 600, fontSize: 14 }}>{r.field}</Typography>
                  <Chip size="small" variant="outlined" label={(r.verdict || r.severity).replace(/_/g, ' ')} />
                  {r.status !== 'pending' && <Chip size="small" color={r.status === 'accepted' ? 'success' : 'default'} variant="outlined" label={r.status.toUpperCase()} />}
                </Flex>
                {r.status === 'pending' && (
                  <Flex gap={1}>
                    <Button className="accept" size="small" variant="contained" startIcon={<Check size={15} />} onClick={() => act(`/api/review/${d.id}/${i}/accept`)}>Accept</Button>
                    <Button size="small" color="inherit" sx={{ color: 'text.secondary' }} startIcon={<X size={15} />} onClick={() => act(`/api/review/${d.id}/${i}/reject`)}>Reject</Button>
                  </Flex>)}
              </Flex>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: '95ch' }}>{r.issue}</Typography>
              {r.rule && (
                <Box className="rule" sx={{ mt: 1.5, p: 1.5, borderRadius: 1, border: 1, borderColor: r.rule_id ? 'success.main' : 'divider', bgcolor: r.rule_id ? 'rgba(46,160,67,0.06)' : 'transparent' }}>
                  <Flex align="center" justify="space-between" gap={2} wrap sx={{ mb: 0.5 }}>
                    <Typography variant="caption" sx={{ fontFamily: MONO, color: r.rule_id ? 'success.main' : 'text.secondary' }}>
                      {r.rule_id ? 'RULE ACTIVE IN TANFEETH SMART FILL · applies to every new fill' : r.status === 'pending' ? 'RULE FOR SMART FILL · becomes active when you accept' : r.status === 'rejected' ? 'RULE NOT SENT' : 'RULE FOR SMART FILL · not active yet'}
                    </Typography>
                    {r.rule_id ? <Button size="small" color="inherit" sx={{ color: 'text.secondary' }} onClick={() => act(`/api/review/${d.id}/${i}/unrule`)}>Remove rule</Button>
                      : r.status === 'accepted' && <Button className="send-rule" size="small" variant="outlined" onClick={() => act(`/api/review/${d.id}/${i}/rule`)}>Activate rule</Button>}
                  </Flex>
                  <Typography dir="auto" variant="body2" sx={{ lineHeight: 1.8 }}>{r.rule}</Typography>
                  {r.rule_error && <Typography variant="caption" color="error.main">{r.rule_error}</Typography>}
                </Box>)}
              <Box sx={{ my: 1.5, borderRadius: 1, overflow: 'hidden', border: 1, borderColor: 'divider', fontSize: 13, lineHeight: 1.8 }}>
                <Box dir="auto" sx={{ p: 1.5, bgcolor: 'rgba(229,83,75,0.08)', whiteSpace: 'pre-wrap', maxHeight: 200, overflow: 'auto' }}>
                  <Typography variant="caption" sx={{ display: 'block', fontFamily: MONO, color: 'error.main', mb: 0.25 }}>− current (smart fill)</Typography>{r.current_text}</Box>
                <Box dir="auto" sx={{ p: 1.5, bgcolor: 'rgba(53,181,107,0.08)', borderTop: 1, borderColor: 'divider', whiteSpace: 'pre-wrap', maxHeight: 200, overflow: 'auto' }}>
                  <Typography variant="caption" sx={{ display: 'block', fontFamily: MONO, color: 'success.main', mb: 0.25 }}>+ recommended</Typography>{r.proposed_text}</Box>
              </Box>
              <Typography variant="caption" color="text.secondary" dir="auto" sx={{ display: 'block', maxWidth: '110ch' }}>Basis: {r.basis}</Typography>
            </Paper>)) : <Empty>No changes recommended.</Empty>}
        </Section>)}

      <Section index={ready ? 4 : 2} title="Smart fill proposal" hint="As Tanfeeth returned it — stored in the lab, not applied to the competition">
        <Panel>
          {!sf ? <Empty>Not sent.</Empty> : sf.state === 'running' ? <Empty>Smart fill running… {Math.round(d.now - sf.start)}s</Empty>
            : sf.state === 'error' ? <Typography color="error" variant="body2">{sf.error}</Typography> : (<>
              <Box sx={{ mb: 2 }}><Facts items={[['Fields', sf.fields.length], ['Returned in', dur(sf.secs)], ['Written by', sf.generatedBy, 'heuristic = Tanfeeth’s template fallback, not its AI'], ['Grounded in the booklet', sf.grounded]]} /></Box>
              <TableContainer sx={{ maxHeight: 360 }}><Table size="small" stickyHeader>
                <TableHead><TableRow><TableCell>Field</TableCell><TableCell>Proposed value</TableCell><TableCell>Basis</TableCell></TableRow></TableHead>
                <TableBody>{sf.fields.map(f => (
                  <TableRow key={f.key}><TableCell sx={{ fontFamily: MONO, whiteSpace: 'nowrap' }}>{f.key}</TableCell><TableCell dir="auto">{f.value}</TableCell><TableCell>{f.grounded ? 'Booklet' : 'Derived'}</TableCell></TableRow>))}</TableBody>
              </Table></TableContainer>
              <Button size="small" color="inherit" sx={{ color: 'text.secondary', mt: 1 }} href={sf.url} target="_blank" endIcon={<ExternalLink size={14} />}>Full JSON</Button>
            </>)}
        </Panel>
      </Section>
    </Box>
  );
}
