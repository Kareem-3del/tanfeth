import React from 'react';
import { Box, Chip, LinearProgress, Paper, Tooltip, Typography } from '@mui/material';
import { MONO } from '../theme.js';
import { STATE_COLOR, VERDICT, VERDICTS } from '../lib.js';

/* Flex container. Layout shorthands are not props in Material UI 9, so they live here. */
export function Flex({ column, gap, align, justify, wrap, sx, children, ...rest }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: column ? 'column' : 'row', gap, alignItems: align, justifyContent: justify, flexWrap: wrap ? 'wrap' : undefined, ...sx }} {...rest}>
      {children}
    </Box>
  );
}

/* A page is a few numbered sections; panels inside a section sit close together, sections sit apart. */
export function Section({ index, title, hint, action, children }) {
  return (
    <Box component="section" sx={{ mt: 5, '&:first-of-type': { mt: 0 } }}>
      <Flex align="flex-end" justify="space-between" gap={2} sx={{ mb: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Flex align="baseline" gap={1.5} sx={{ minWidth: 0 }}>
          <Typography sx={{ fontFamily: MONO, fontSize: 12, color: 'primary.main' }}>{String(index).padStart(2, '0')}</Typography>
          <Typography variant="h6" component="h2">{title}</Typography>
          {hint && <Typography variant="body2" color="text.secondary" noWrap>{hint}</Typography>}
        </Flex>
        {action}
      </Flex>
      {children}
    </Box>
  );
}

/* A titled surface inside a section. */
export function Panel({ title, hint, action, children, sx }) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5, minWidth: 0, height: '100%', ...sx }}>
      {(title || action) && (
        <Flex align="flex-start" justify="space-between" gap={2} sx={{ mb: 2 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" component="h3">{title}</Typography>
            {hint && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{hint}</Typography>}
          </Box>
          {action}
        </Flex>
      )}
      {children}
    </Paper>
  );
}

/* The few numbers a page is really about: large, with one line of meaning underneath. */
export function KeyFigure({ label, value, unit, note, tone = 'text.primary', progress, color = 'primary' }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="overline" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
      <Flex align="baseline" gap={0.5}>
        <Typography sx={{ fontFamily: MONO, fontSize: 34, fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.03em', color: tone }}>{value}</Typography>
        {unit && <Typography sx={{ fontFamily: MONO, fontSize: 16, color: 'text.secondary' }}>{unit}</Typography>}
      </Flex>
      {progress != null && <LinearProgress variant="determinate" value={Math.max(0, Math.min(100, progress))} color={color} sx={{ mt: 1, height: 3, borderRadius: 2, maxWidth: 180 }} />}
      {note && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{note}</Typography>}
    </Box>
  );
}

/* Supporting numbers: a quiet label/value row, several to a line. */
export function Facts({ items }) {
  return (
    <Flex wrap gap={0} sx={{ columnGap: 4, rowGap: 1.5 }}>
      {items.filter(Boolean).map(([label, value, tip]) => (
        <Tooltip key={label} title={tip || ''} arrow>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
            <Typography sx={{ fontFamily: MONO, fontSize: 14, fontWeight: 600 }}>{value}</Typography>
          </Box>
        </Tooltip>
      ))}
    </Flex>
  );
}

/* Kept for small inline use (score breakdown). */
export function Stat({ label, value, sub, progress, color = 'primary' }) {
  return (
    <Box sx={{ p: 1.5, minWidth: 0, bgcolor: 'surface.sunken', border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <Typography variant="overline" color="text.secondary" noWrap sx={{ display: 'block' }}>{label}</Typography>
      <Typography sx={{ fontFamily: MONO, fontSize: 20, fontWeight: 700, lineHeight: 1.25 }} noWrap>{value}</Typography>
      {progress != null && <LinearProgress variant="determinate" value={Math.max(0, Math.min(100, progress))} color={color} sx={{ mt: 0.75, height: 3, borderRadius: 2 }} />}
      {sub && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mt: 0.5 }}>{sub}</Typography>}
    </Box>
  );
}

export const Grid12 = ({ children, sx }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 2, ...sx }}>{children}</Box>
);
export const Col = ({ span = 12, children }) => <Box sx={{ gridColumn: { xs: 'span 12', lg: `span ${span}` }, minWidth: 0 }}>{children}</Box>;

export const StateChip = ({ state }) => <Chip size="small" variant="outlined" color={STATE_COLOR[state]} label={state.toUpperCase()} />;

export function VerdictCell({ verdict, size = 20, tip, onClick }) {
  const v = VERDICT[verdict];
  const cell = (
    <Box onClick={onClick} sx={{ width: size, height: size, display: 'grid', placeItems: 'center', borderRadius: '3px', fontFamily: MONO, fontSize: Math.max(9, size * 0.48), fontWeight: 700,
      cursor: onClick ? 'pointer' : 'default', bgcolor: v ? v.color : 'transparent', color: v ? (v.dark ? '#141414' : '#fff') : 'text.disabled',
      border: v ? 0 : '1px dotted', borderColor: 'divider', transition: 'transform .15s ease-out', '&:hover': onClick ? { transform: 'scale(1.12)' } : undefined }}>{v ? v.letter : '·'}</Box>
  );
  return tip ? <Tooltip title={tip} arrow>{cell}</Tooltip> : cell;
}

export const VerdictLegend = ({ sx }) => (
  <Flex wrap gap={2} sx={{ mt: 1.5, ...sx }}>
    {VERDICTS.map(v => (
      <Flex key={v.key} align="center" gap={0.75}>
        <VerdictCell verdict={v.key} size={16} />
        <Typography variant="caption" color="text.secondary">{v.label}{v.points != null ? ` · ${v.points}` : ' · left out'}</Typography>
      </Flex>
    ))}
  </Flex>
);

export const Legend = ({ items }) => (
  <Flex wrap gap={2} sx={{ mb: 1.5 }}>
    {items.map(([color, label]) => (
      <Flex key={label} align="center" gap={0.75}>
        <Box sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: color }} />
        <Typography variant="caption" color="text.secondary">{label}</Typography>
      </Flex>
    ))}
  </Flex>
);

/* Horizontal bars on one shared scale. rows: [{label, text, parts: [{value, color, name, text}]}] */
export function Bars({ rows, labelWidth = 150, max }) {
  if (!rows.length) return <Empty>No data</Empty>;
  const top = max ?? Math.max(1e-9, ...rows.map(r => r.parts.reduce((a, p) => a + p.value, 0)));
  return (
    <Box>
      {rows.map(r => (
        <Box key={r.key ?? r.label} sx={{ display: 'grid', gridTemplateColumns: `${labelWidth}px 1fr 72px`, gap: 1.5, alignItems: 'center', py: 0.5 }}>
          <Tooltip title={r.label} placement="left"><Typography variant="body2" color="text.secondary" noWrap dir="auto">{r.label}</Typography></Tooltip>
          <Box sx={{ display: 'flex', gap: '2px', height: 10, bgcolor: 'surface.track', borderRadius: '3px' }}>
            {r.parts.filter(p => p.value > 0).map(p => (
              <Tooltip key={p.name} title={`${r.label}\n${p.name}: ${p.text ?? p.value}`} arrow>
                <Box sx={{ width: `${(p.value / top) * 100}%`, minWidth: 2, bgcolor: p.color, borderRadius: '0 3px 3px 0', '&:first-of-type': { borderRadius: '3px 0 0 3px' }, '&:only-of-type': { borderRadius: '3px' } }} />
              </Tooltip>
            ))}
          </Box>
          <Typography variant="body2" sx={{ fontFamily: MONO, textAlign: 'right' }} noWrap>{r.text}</Typography>
        </Box>
      ))}
    </Box>
  );
}

export const Empty = ({ children }) => (
  <Box sx={{ py: 3, px: 2, textAlign: 'left', border: '1px dashed', borderColor: 'divider', borderRadius: 1 }}>
    <Typography variant="body2" color="text.secondary">{children}</Typography>
  </Box>
);

/* A chart that fails to render must not take the page down with it. */
export class Safe extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    return this.state.error ? <Empty>This chart could not be drawn: {String(this.state.error.message)}</Empty> : this.props.children;
  }
}
