import React from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import { TASKS, TASK_NAMES, dur, kfmt } from '../lib.js';
import { theme } from '../theme.js';

const BW = 158, BH = 50, W = 1200, H = 300, TOP = 26;
const S = theme.palette.state;
const COLOR = { done: S.done, running: S.running, error: S.error, queued: S.idle, skip: S.off };
const INK = theme.palette.text, SURFACE = theme.palette.background.paper;
const COLUMNS = [[16, 'Read'], [234, 'Extract'], [452, 'Produce + check'], [668, 'Propose'], [850, 'Judge'], [1030, 'Decide']];
const MARK = { done: '●', running: '◐', error: '✕', queued: '○', skip: '○' };

/* Relationship diagram of one run: an arrow means “is read by”. Colours show the state of the node an arrow feeds. */
export default function Flow({ run: d, onRetry }) {
  const { tasks, review: rv, smartfill: sf, audit: au, result } = d;
  const finished = !d.busy, st = (x, fallback) => (x ? x.state : fallback);
  const beyond = ['extraction', 'rendering', 'validation', 'complete'].includes(d.stage);
  const nUsed = (d.used || d.sources || [1]).length, nAll = (d.sources || [1]).length;
  const N = {
    src: { x: 16, y: 126, t: 'Sources', s: beyond ? 'done' : d.state === 'error' ? 'error' : 'running', a: `${nUsed} of ${nAll} files`, b: d.source.Tokens ? `${d.source.Tokens} tokens` : '' },
    out: { x: 452, y: 126, t: 'Deliverables', s: result ? 'done' : 'queued', a: result ? `${result.files.length} files` : 'Excel + 2 PDF', b: result ? `${result.items} BoQ lines` : '' },
    audit: { x: 452, y: 236, t: 'BoQ audit', s: st(au, finished ? 'skip' : 'queued'), a: au && au.accuracy != null ? `${au.accuracy}% confirmed` : 'Second read', b: au && au.missing ? `${au.missing.length} missed lines` : '' },
    sf: { x: 668, y: 16, t: 'Tanfeeth smart fill', s: st(sf, finished ? 'skip' : 'queued'), a: sf && sf.fields ? `${sf.fields.length} fields proposed` : 'Proposal only', b: sf && sf.generatedBy ? `Source: ${sf.generatedBy}` : '' },
    rv: { x: 850, y: 126, t: 'Fidelity review', s: st(rv, finished ? 'skip' : 'queued'), a: rv && rv.score != null ? `Score ${rv.score}%` : 'Verdict per field', b: rv && rv.recs ? `${rv.recs.length} changes proposed` : '' },
    fin: { x: 1030, y: 16, t: 'Final fields', s: rv && rv.recs ? 'done' : finished ? 'skip' : 'queued', a: rv && rv.recs ? `${rv.recs.filter(r => r.status === 'accepted').length} accepted` : 'After review', b: rv && rv.recs ? `${rv.recs.filter(r => r.status === 'pending').length} pending` : '' },
  };
  TASKS.forEach((k, i) => {
    const t = tasks[k];
    if (t) N[k] = { x: 234, y: 16 + i * 110, t: TASK_NAMES[k], s: t.state, a: t.secs != null ? dur(t.secs) : t.state, b: t.out != null ? `${kfmt(t.out)} tokens out` : t.chars ? `${kfmt(t.chars)} chars so far` : '' };
  });
  const E = [...TASKS.filter(k => N[k]).flatMap(k => [['src', k], [k, 'out'], [k, 'sf']]), ['boq', 'audit'], ['src', 'audit'], ['sf', 'rv'], ['audit', 'rv'], ['src', 'rv'], ['rv', 'fin'], ['sf', 'fin']]
    .filter(([a, b]) => N[a] && N[b]);
  const path = (a, b) => {
    const A = N[a], B = N[b], x1 = A.x + BW, y1 = A.y + BH / 2, x2 = B.x, y2 = B.y + BH / 2;
    if (a === 'src' && (b === 'audit' || b === 'rv')) return `M${A.x + BW / 2},${A.y + BH} C${A.x + BW / 2},${H + 26} ${x2 - 130},${H + 26} ${x2},${y2 + 12}`;
    return `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
  };
  return (
    <Box>
      <Box sx={{ overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${W} ${H + 30 + TOP}`} style={{ minWidth: 920, width: '100%', display: 'block' }} role="img" aria-label="What each stage of the run reads and produces">
          {COLUMNS.map(([x, label]) => <text key={label} x={x} y={12} fontSize="10" letterSpacing="0.08em" fill={INK.secondary}>{label.toUpperCase()}</text>)}
          <g transform={`translate(0 ${TOP})`}>
          {E.map(([a, b]) => {
            const s = N[b].s, live = s === 'running';
            return (
              <path key={`${a}-${b}`} d={path(a, b)} fill="none" stroke={COLOR[s === 'done' || live || s === 'error' ? s : 'skip']} strokeWidth={live ? 2 : 1.3} strokeDasharray={live ? '6 5' : undefined} opacity={s === 'skip' ? 0.5 : 0.9}>
                {live && <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />}
              </path>
            );
          })}
          {Object.entries(N).map(([k, n]) => (
            <Tooltip key={k} arrow title={`${n.t}\n${n.s === 'skip' ? 'Not part of this run' : n.s}${n.a ? `\n${n.a}` : ''}${n.b ? `\n${n.b}` : ''}`}>
              <g opacity={n.s === 'skip' ? 0.4 : 1}>
                <rect x={n.x} y={n.y} width={BW} height={BH} rx="6" fill={SURFACE} stroke={COLOR[n.s]} strokeWidth="1.3" strokeDasharray={n.s === 'done' ? undefined : '4 3'} />
                <text x={n.x + 10} y={n.y + 17} fontSize="12" fontWeight="600" fill={INK.primary}><tspan fill={COLOR[n.s]}>{MARK[n.s]}</tspan> {n.t}</text>
                <text x={n.x + 10} y={n.y + 31} fontSize="11" fill={INK.primary} opacity="0.8">{n.a}</text>
                <text x={n.x + 10} y={n.y + 44} fontSize="11" fill={INK.secondary}>{n.b}</text>
              </g>
            </Tooltip>
          ))}
          {onRetry && d.retry_from && !d.busy && Object.entries(N).filter(([, n]) => n.s === 'error').map(([k, n]) => (
            <g key={`retry-${k}`} className="flow-retry" role="button" tabIndex={0} aria-label={`Retry from ${n.t}`} style={{ cursor: 'pointer' }}
              onClick={onRetry} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRetry(); } }}>
              <title>Run again from this step; everything before it is kept</title>
              <rect x={n.x} y={n.y + BH + 5} width={BW} height={22} rx="5" fill={COLOR.error} />
              <text x={n.x + BW / 2} y={n.y + BH + 20} fontSize="11.5" fontWeight="600" textAnchor="middle" fill="#1a0605">Retry from here</text>
            </g>
          ))}
          </g>
        </svg>
      </Box>
      <Typography variant="caption" color="text.secondary">
        An arrow means “is read by”. The review reads the original sources, the audit result and the smart-fill proposal — not the lab’s own extraction.
      </Typography>
    </Box>
  );
}
