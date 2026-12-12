import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Chip, LinearProgress, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import { PieChart } from '@mui/x-charts/PieChart';
import { ScatterChart } from '@mui/x-charts/ScatterChart';
import { RadarChart } from '@mui/x-charts/RadarChart';
import { Download, FilePlus2 } from 'lucide-react';
import { useLab } from '../App.jsx';
import VerdictMatrix from '../components/VerdictMatrix.jsx';
import { Bars, Col, Empty, Facts, Flex, Grid12, KeyFigure, Legend, Panel, Safe, Section, StateChip, VerdictCell, VerdictLegend } from '../components/bits.jsx';
import { DATA, PHASES, TOKEN_KINDS, VERDICTS, dur, fidelityWord, fmt, kfmt, num, pct, runState, scoreColor, short } from '../lib.js';
import { MONO } from '../theme.js';

const WEIGHT = { contradicts: 3, generic: 2, partial: 1 };
const TONE = { success: 'success.main', warning: 'warning.main', error: 'error.main' };

export default function Overview() {
  const { stats } = useLab();
  const navigate = useNavigate();
  const [cat, setCat] = useState('');
  if (!stats) return <LinearProgress />;
  const t = stats.totals, rows = stats.runs;
  const cats = Object.entries(rows.reduce((m, r) => { const k = r.category || 'Unclassified'; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  if (!rows.length) {
    return (
      <Paper variant="outlined" sx={{ p: 6, maxWidth: 560 }}>
        <Typography variant="h5" sx={{ mb: 1 }}>No tenders yet</Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>Upload a booklet, or an archive with one folder per tender, and the lab will split it, audit the result and score Tanfeeth’s smart fill against it.</Typography>
        <Button variant="contained" startIcon={<FilePlus2 size={18} />} onClick={() => navigate('/new')}>Start a run</Button>
      </Paper>
    );
  }
  const done = rows.filter(r => r.state === 'done'), withUsage = rows.filter(r => r.usage && r.usage.input);
  const reviewed = rows.filter(r => r.verdicts && Object.keys(r.verdicts).length);
  const fields = [...new Set(reviewed.flatMap(r => Object.keys(r.verdicts)))]
    .sort((a, b) => reviewed.reduce((s, r) => s + (WEIGHT[r.verdicts[b]] || 0) - (WEIGHT[r.verdicts[a]] || 0), 0));
  const verdictTotal = VERDICTS.reduce((a, v) => a + (t.verdicts[v.key] || 0), 0);
  const profiled = done.filter(r => r.first_score != null).slice(0, 5);
  const worst = fields.slice(0, 3);

  return (
    <Box>
      {/* What the lab has found so far, in one sentence and four numbers */}
      <Paper variant="outlined" sx={{ p: 3, mb: 1 }}>
        <Typography variant="h5" component="p" sx={{ maxWidth: '62ch', mb: 3, fontWeight: 600 }}>
          {t.avg_score != null
            ? <>Across {reviewed.length} reviewed tender{reviewed.length === 1 ? '' : 's'}, Tanfeeth’s smart fill <Box component="span" sx={{ color: TONE[scoreColor(t.avg_score)] }}>{fidelityWord(t.avg_score)}</Box> the source booklets.</>
            : <>{t.done} of {t.runs} tender{t.runs === 1 ? '' : 's'} processed. No smart-fill review yet.</>}
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 4, mb: 3 }}>
          <KeyFigure label="Smart fill fidelity" value={t.avg_score != null ? t.avg_score : '–'} unit={t.avg_score != null ? '%' : ''} tone={TONE[scoreColor(t.avg_score || 0)]}
            progress={t.avg_score} color={scoreColor(t.avg_score || 0)} note="Average, as received from Tanfeeth" />
          <KeyFigure label="BoQ lines confirmed" value={t.avg_boq != null ? t.avg_boq : '–'} unit={t.avg_boq != null ? '%' : ''} progress={t.avg_boq} color="success" note={`${fmt(t.items)} lines extracted, audited against the source`} />
          <KeyFigure label="Tenders completed" value={t.done} unit={`/ ${t.runs}`} progress={pct(t.done, t.runs)} note={t.failed ? `${t.failed} failed · ${t.busy} running` : `${t.busy} running`} />
          <KeyFigure label="Estimated cost" value={`$${t.cost.toFixed(2)}`} note="List prices, runs with recorded usage" />
        </Box>
        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Facts items={[['Input tokens', kfmt(t.input)], ['Read from cache', t.input ? `${pct(t.cached, t.input)}%` : '–'], ['Output tokens', kfmt(t.output)],
            ['Field verdicts', fmt(verdictTotal)], worst.length ? ['Weakest fields', worst.join(', ')] : null]} />
        </Box>
      </Paper>

      <Section index={1} title="Quality" hint="How well smart fill reflects each booklet">
        <Grid12>
          <Col span={7}>
            <Panel title="Fidelity per tender" hint="Smart fill as received, scored 0–100 against the source booklet">
              <Bars max={100} rows={rows.filter(r => r.first_score != null).map(r => ({ key: r.job, label: short(r), text: `${r.first_score}%`,
                parts: [{ value: r.first_score, color: DATA[0], name: 'Fidelity', text: `${r.first_score}%` }] }))} />
            </Panel>
          </Col>
          <Col span={5}>
            <Panel title="Field verdicts" hint="All reviewed tenders together">
              {verdictTotal ? (
                <Safe>
                  <PieChart skipAnimation height={200} hideLegend series={[{ innerRadius: 56, outerRadius: 88, paddingAngle: 2, cornerRadius: 3,
                    data: VERDICTS.filter(v => t.verdicts[v.key]).map(v => ({ id: v.key, value: t.verdicts[v.key], label: v.label, color: v.color })),
                    valueFormatter: v => `${v.value} fields (${pct(v.value, verdictTotal)}%)` }]} />
                  <VerdictLegend />
                </Safe>
              ) : <Empty>No reviews yet. A review runs when a tender is sent to Tanfeeth smart fill.</Empty>}
            </Panel>
          </Col>
          <Col>
            <Panel title="Verdict matrix" hint="Every smart-fill field against every reviewed tender">
              <VerdictMatrix runs={reviewed} />
            </Panel>
          </Col>
        </Grid12>
      </Section>

      <Section index={2} title="Processing" hint="Where the time and the tokens go">
        <Grid12>
          <Col span={6}>
            <Panel title="Time per tender" hint="Split by phase">
              <Legend items={PHASES.map(([, name], i) => [DATA[i], name])} />
              <Bars rows={done.map(r => ({ key: r.job, label: short(r), text: dur(r.secs),
                parts: PHASES.map(([k, name], i) => ({ value: (r.phases || {})[k] || 0, color: DATA[i], name, text: dur((r.phases || {})[k] || 0) })) }))} />
            </Panel>
          </Col>
          <Col span={6}>
            <Panel title="Tokens per tender" hint="Input split by whether it was read from cache">
              {withUsage.length ? (<>
                <Legend items={TOKEN_KINDS.map((name, i) => [DATA[i], name])} />
                <Bars rows={withUsage.map(r => ({ key: r.job, label: short(r), text: kfmt(r.usage.input + r.usage.output), parts: [
                  { value: r.usage.input - r.usage.cached, color: DATA[0], name: TOKEN_KINDS[0], text: fmt(r.usage.input - r.usage.cached) },
                  { value: r.usage.cached, color: DATA[1], name: TOKEN_KINDS[1], text: fmt(r.usage.cached) },
                  { value: r.usage.output, color: DATA[2], name: TOKEN_KINDS[2], text: fmt(r.usage.output) }] }))} />
              </>) : <Empty>Token use is recorded for runs made in this version of the lab.</Empty>}
            </Panel>
          </Col>
          <Col span={6}>
            <Panel title="Source size and processing time" hint="One dot per completed tender">
              {done.filter(r => num(r.tokens)).length > 1 ? (
                <Safe><ScatterChart skipAnimation height={260} hideLegend
                  series={[{ color: DATA[0], markerSize: 5, data: done.filter(r => num(r.tokens)).map(r => ({ id: r.job, x: num(r.tokens), y: r.secs })),
                    valueFormatter: p => `${fmt(p.x)} source tokens · ${dur(p.y)}` }]}
                  xAxis={[{ label: 'Source tokens', valueFormatter: kfmt, min: 0 }]} yAxis={[{ label: 'Seconds', min: 0 }]} grid={{ horizontal: true }} /></Safe>
              ) : <Empty>Needs at least two measured runs.</Empty>}
            </Panel>
          </Col>
          <Col span={6}>
            <Panel title="Tender profiles" hint="Five measures, each on a 0–100 scale">
              {profiled.length ? (
                <Safe><RadarChart skipAnimation height={260}
                  radar={{ max: 100, metrics: ['Fidelity', 'BoQ audit', 'Checks passed', 'Files read', 'From cache'] }}
                  series={profiled.map((r, i) => ({ label: short(r), color: DATA[i], data: [r.first_score ?? 0, r.boq_accuracy ?? 0,
                    pct(r.checks.PASS || 0, Object.entries(r.checks).filter(([k]) => k !== 'N/A').reduce((a, [, n]) => a + n, 0)),
                    pct(r.used, r.files), pct((r.usage || {}).cached || 0, (r.usage || {}).input || 0)] }))} /></Safe>
              ) : <Empty>No completed reviews yet.</Empty>}
            </Panel>
          </Col>
        </Grid12>
      </Section>

      <Section index={3} title="Runs" hint={`${rows.length} saved`} action={<Button size="small" color="inherit" variant="outlined" startIcon={<Download size={15} />} href="/api/export.csv">Export CSV</Button>}>
        {cats.length > 1 && (
          <Flex gap={1} wrap sx={{ mb: 1.5 }}>
            <Chip size="small" label={`All ${rows.length}`} color={!cat ? 'primary' : 'default'} variant={!cat ? 'filled' : 'outlined'} onClick={() => setCat('')} />
            {cats.map(([name, n]) => <Chip key={name} size="small" label={`${name} ${n}`} color={cat === name ? 'primary' : 'default'} variant={cat === name ? 'filled' : 'outlined'} onClick={() => setCat(cat === name ? '' : name)} />)}
          </Flex>)}
        <Paper variant="outlined">
          <TableContainer sx={{ maxHeight: 520 }}>
            <Table size="small" stickyHeader>
              <TableHead><TableRow>
                <TableCell>Tender</TableCell><TableCell>Category</TableCell><TableCell>State</TableCell><TableCell align="right">Files read</TableCell><TableCell align="right">Source tokens</TableCell>
                <TableCell align="right">BoQ lines</TableCell><TableCell align="right">BoQ audit</TableCell><TableCell align="right">Fidelity</TableCell>
                <TableCell align="right">Pending</TableCell><TableCell align="right">Time</TableCell><TableCell align="right">Est. cost</TableCell><TableCell>Started</TableCell>
              </TableRow></TableHead>
              <TableBody>{rows.filter(r => !cat || (r.category || 'Unclassified') === cat).map(r => (
                <TableRow key={r.job} hover sx={{ cursor: 'pointer', '& td': { fontFamily: MONO, fontSize: 12, whiteSpace: 'nowrap' }, '&:last-child td': { borderBottom: 0 } }} onClick={() => navigate(`/run/${r.job}`)}>
                  <TableCell sx={{ maxWidth: 340 }}><Tooltip title={r.title}><Typography variant="body2" noWrap dir="auto">{r.title}</Typography></Tooltip></TableCell>
                  <TableCell dir="auto" sx={{ fontFamily: 'inherit !important' }}>{r.category || '–'}</TableCell>
                  <TableCell><StateChip state={runState(r)} /></TableCell>
                  <TableCell align="right">{r.used}/{r.files}</TableCell><TableCell align="right">{r.tokens ?? '–'}</TableCell>
                  <TableCell align="right">{r.items ?? '–'}</TableCell><TableCell align="right">{r.boq_accuracy != null ? `${r.boq_accuracy}%` : '–'}</TableCell>
                  <TableCell align="right">{r.first_score != null ? `${r.first_score}%${r.score !== r.first_score ? ` → ${r.score}%` : ''}` : '–'}</TableCell>
                  <TableCell align="right">{r.pending || '–'}</TableCell><TableCell align="right">{dur(r.secs)}</TableCell>
                  <TableCell align="right">{r.usage && r.usage.cost != null ? `$${r.usage.cost.toFixed(2)}` : '–'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{new Date(r.started * 1000).toLocaleString('en-GB')}</TableCell>
                </TableRow>))}</TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Section>
    </Box>
  );
}
