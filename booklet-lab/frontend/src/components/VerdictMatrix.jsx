import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Chip, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import { Empty, Flex } from './bits.jsx';
import { VERDICT, VERDICTS, short } from '../lib.js';
import { MONO } from '../theme.js';

const CELL_W = 46, CELL_H = 24, LABEL_W = 210;
const BANDS = [
  { key: 'bad', title: 'Contradicts the booklet in most tenders', test: m => m < 20 },
  { key: 'generic', title: 'Mostly generic template text', test: m => m < 45 },
  { key: 'partial', title: 'Mostly right, but incomplete or badly formed', test: m => m < 80 },
  { key: 'good', title: 'Mostly faithful', test: () => true },
];
/* evaluationCriteria -> Evaluation criteria */
const human = key => key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase()).replace(/ ([A-Z])/g, (m, c) => ` ${c.toLowerCase()}`);
const tenderLabel = r => { const s = short(r); return /^\d{8,}$/.test(s) ? `…${s.slice(-4)}` : s.length > 6 ? `${s.slice(0, 5)}…` : s; };

/* Field × tender heatmap. Rows are grouped by how the field usually fares, each row ends with its distribution
   and average; columns end with the tender's score. Click a cell to open that field in that tender. */
export default function VerdictMatrix({ runs }) {
  const navigate = useNavigate();
  const [focus, setFocus] = useState(null);      // a verdict picked in the legend: the others dim
  const [order, setOrder] = useState('worst');
  const [hover, setHover] = useState({ row: null, col: null });

  const rows = useMemo(() => {
    const fields = [...new Set(runs.flatMap(r => Object.keys(r.verdicts)))];
    return fields.map(field => {
      const seen = runs.map(r => r.verdicts[field]).filter(Boolean);
      const judged = seen.map(v => VERDICT[v].points).filter(p => p != null);
      const mean = judged.length ? judged.reduce((a, b) => a + b, 0) / judged.length : null;
      return { field, mean, counts: Object.fromEntries(VERDICTS.map(v => [v.key, seen.filter(x => x === v.key).length])), recorded: seen.length };
    });
  }, [runs]);

  const enough = r => r.recorded * 2 >= runs.length;
  if (!runs.length) return <Empty>No reviews yet. A review runs when a tender is sent to Tanfeeth smart fill.</Empty>;

  const sorted = [...rows].sort(order === 'worst' ? (a, b) => (a.mean ?? 101) - (b.mean ?? 101) || a.field.localeCompare(b.field) : (a, b) => a.field.localeCompare(b.field));
  const groups = order === 'worst'
    ? [...BANDS.map((band, i) => ({ ...band, rows: sorted.filter(r => enough(r) && r.mean != null && band.test(r.mean) && !BANDS.slice(0, i).some(b => b.test(r.mean))) })),
        { key: 'none', title: 'Not covered by the booklets', rows: sorted.filter(r => enough(r) && r.mean == null) },
        { key: 'few', title: 'Verdict recorded in fewer than half of the tenders', rows: sorted.filter(r => !enough(r)) }].filter(g => g.rows.length)
    : [{ key: 'all', title: null, rows: sorted }];
  const worstBand = groups.find(g => g.key === 'bad');
  const grid = `${LABEL_W}px repeat(${runs.length}, ${CELL_W}px) minmax(140px, 1fr) 52px`;
  const dim = v => focus && v !== focus;

  return (
    <Box>
      <Flex align="center" justify="space-between" gap={2} wrap sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: '70ch' }}>
          {worstBand
            ? <><Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{worstBand.rows.length} field{worstBand.rows.length === 1 ? '' : 's'}</Box> contradict the booklet in most tenders: {worstBand.rows.slice(0, 4).map(r => human(r.field)).join(', ')}{worstBand.rows.length > 4 ? '…' : ''}.</>
            : 'No field contradicts the booklet in most tenders.'}
        </Typography>
        <ToggleButtonGroup size="small" exclusive value={order} onChange={(e, v) => v && setOrder(v)}>
          <ToggleButton value="worst" sx={{ py: 0.25 }}>Worst first</ToggleButton>
          <ToggleButton value="name" sx={{ py: 0.25 }}>A–Z</ToggleButton>
        </ToggleButtonGroup>
      </Flex>

      {/* legend doubles as a filter */}
      <Flex wrap gap={1} sx={{ mb: 2 }}>
        {VERDICTS.map(v => (
          <Chip key={v.key} size="small" clickable variant={focus === v.key ? 'filled' : 'outlined'} onClick={() => setFocus(f => (f === v.key ? null : v.key))}
            icon={<Box sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: v.color, ml: '8px !important' }} />}
            label={`${v.letter}  ${v.label}${v.points != null ? ` · ${v.points}` : ' · left out'}`} sx={{ opacity: dim(v.key) ? 0.45 : 1 }} />))}
        {focus && <Chip size="small" variant="outlined" label="Show all" onClick={() => setFocus(null)} />}
      </Flex>

      <Box sx={{ overflowX: 'auto' }} onMouseLeave={() => setHover({ row: null, col: null })}>
        <Box id="verdict-matrix" sx={{ minWidth: LABEL_W + runs.length * CELL_W + 220 }}>
          {/* column headers */}
          <Box sx={{ display: 'grid', gridTemplateColumns: grid, alignItems: 'end', columnGap: '3px', pb: 0.75, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="overline" color="text.secondary">Field</Typography>
            {runs.map((r, c) => (
              <Tooltip key={r.job} arrow title={`${r.title}\nFidelity ${r.first_score ?? '–'}%`}>
                <Typography variant="caption" sx={{ fontFamily: MONO, textAlign: 'center', color: hover.col === c ? 'primary.main' : 'text.secondary', cursor: 'pointer' }}
                  onClick={() => navigate(`/compare/${r.job}`)} noWrap>{tenderLabel(r)}</Typography>
              </Tooltip>))}
            <Typography variant="overline" color="text.secondary" sx={{ pl: 2 }}>Across tenders</Typography>
            <Typography variant="overline" color="text.secondary" sx={{ textAlign: 'right' }}>Avg</Typography>
          </Box>

          {groups.map(group => (
            <Box key={group.key}>
              {group.title && (
                <Typography variant="caption" sx={{ display: 'block', mt: 2, mb: 0.5, fontWeight: 600, color: group.key === 'bad' ? 'error.main' : 'text.secondary' }}>
                  {group.title} <Box component="span" sx={{ fontWeight: 400, color: 'text.disabled' }}>· {group.rows.length}</Box>
                </Typography>)}
              {group.rows.map(row => {
                const total = VERDICTS.reduce((a, v) => a + row.counts[v.key], 0);
                return (
                  <Box key={row.field} className="vm-row" onMouseEnter={() => setHover(h => ({ ...h, row: row.field }))}
                    sx={{ display: 'grid', gridTemplateColumns: grid, alignItems: 'center', columnGap: '3px', py: '2px', borderRadius: 0.5, bgcolor: hover.row === row.field ? 'surface.track' : 'transparent' }}>
                    <Tooltip title={row.field} placement="left" arrow>
                      <Typography variant="body2" noWrap sx={{ pr: 1.5, color: hover.row === row.field ? 'text.primary' : 'text.secondary' }}>{human(row.field)}</Typography>
                    </Tooltip>
                    {runs.map((r, c) => {
                      const key = r.verdicts[row.field], v = VERDICT[key];
                      return (
                        <Tooltip key={r.job} arrow title={`${human(row.field)}\n${short(r)}: ${v ? v.label : 'not recorded for this run'}${v ? '\nClick to open this field' : ''}`}>
                          <Box className="vm-cell" data-verdict={key || 'none'} onMouseEnter={() => setHover({ row: row.field, col: c })}
                            onClick={v ? () => navigate(`/compare/${r.job}`, { state: { field: row.field } }) : undefined}
                            sx={{ height: CELL_H, borderRadius: '4px', display: 'grid', placeItems: 'center', fontFamily: MONO, fontSize: 11, fontWeight: 700,
                              cursor: v ? 'pointer' : 'default', bgcolor: v ? v.color : 'transparent', color: v ? (v.dark ? '#141414' : '#fff') : 'text.disabled',
                              border: v ? 0 : '1px dotted', borderColor: 'divider', opacity: dim(key) ? 0.14 : 1, transition: 'opacity .15s ease-out, transform .15s ease-out',
                              outline: hover.col === c && hover.row === row.field && v ? '2px solid' : 'none', outlineColor: 'text.primary', outlineOffset: 1 }}>
                            {v ? v.letter : '·'}
                          </Box>
                        </Tooltip>);
                    })}
                    {/* how this field fares across the tenders */}
                    <Box sx={{ display: 'flex', gap: '2px', height: 8, ml: 2, bgcolor: 'surface.track', borderRadius: '2px' }}>
                      {VERDICTS.filter(v => row.counts[v.key]).map(v => (
                        <Tooltip key={v.key} arrow title={`${human(row.field)}\n${v.label}: ${row.counts[v.key]} of ${runs.length} tenders${total < runs.length ? ` (${runs.length - total} not recorded)` : ''}`}>
                          <Box sx={{ width: `${(row.counts[v.key] / runs.length) * 100}%`, bgcolor: v.color, borderRadius: '2px', opacity: dim(v.key) ? 0.14 : 1 }} />
                        </Tooltip>))}
                    </Box>
                    <Typography variant="body2" sx={{ fontFamily: MONO, textAlign: 'right', color: row.mean == null || !enough(row) ? 'text.disabled' : row.mean < 20 ? 'error.main' : 'text.primary' }}>
                      {row.mean == null ? '–' : Math.round(row.mean)}
                    </Typography>
                  </Box>);
              })}
            </Box>))}

          {/* column footers: the tender's own score */}
          <Box sx={{ display: 'grid', gridTemplateColumns: grid, alignItems: 'center', columnGap: '3px', mt: 1.5, pt: 1, borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="overline" color="text.secondary">Tender fidelity</Typography>
            {runs.map((r, c) => (
              <Typography key={r.job} variant="caption" sx={{ fontFamily: MONO, textAlign: 'center', fontWeight: 600, color: hover.col === c ? 'primary.main' : 'text.primary' }}>
                {r.first_score != null ? `${r.first_score}%` : '–'}</Typography>))}
            <span /><span />
          </Box>
        </Box>
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2, maxWidth: '85ch' }}>
        Avg is the field’s mean rubric points across the tenders where it was judged; the bar beside it is out of all {runs.length} tenders, so an unrecorded verdict leaves a gap. A dotted cell means the verdict was not recorded:
        runs reviewed by an earlier version only kept the fields that got a recommendation. Click a cell to open that field in that tender.
      </Typography>
    </Box>
  );
}
