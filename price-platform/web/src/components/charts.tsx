'use client';
import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

import { tokens } from '@/theme/theme';
import { LtrChart } from './ltr-chart';
import { GrowBar, Stagger, StaggerItem } from './motion';

/**
 * Small HTML chart parts that read right-to-left natively (labels at the start, bars growing
 * toward the end). SVG charts from x-charts live inside <LtrChart>; these don't need it.
 * Every bar carries a text value or a tooltip, so colour is never the only channel.
 */

/** Horizontal bars with the label at the start and the value at the end of each row. */
export function BarList({ rows, format, color = tokens.ink, max, note }: {
  rows: Array<{ key: string; label: ReactNode; value: number; display?: string; sub?: ReactNode; color?: string; tip?: string }>;
  format: (v: number) => string; color?: string; max?: number; note?: ReactNode;
}) {
  const top = max ?? (Math.max(0, ...rows.map((r) => r.value)) || 1);
  return (
    <Box>
      <Stagger inView gap={0.04} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {rows.map((r, i) => (
          <StaggerItem key={r.key}>
            <Tooltip title={r.tip ?? ''} placement="top" disableHoverListener={!r.tip}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 2fr) auto', alignItems: 'center', columnGap: 1.5 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 12.5, color: tokens.ink2 }}>{r.label}</Typography>
                  {r.sub && <Typography noWrap sx={{ fontSize: 11, color: tokens.faint }}>{r.sub}</Typography>}
                </Box>
                <Box sx={{ height: 8, borderRadius: 99, bgcolor: tokens.sunken, overflow: 'hidden' }}>
                  <GrowBar pct={(r.value / top) * 100} color={r.color ?? color} height={8} delay={i * 0.03} />
                </Box>
                <Typography className="num" dir="ltr" sx={{ fontSize: 12.5, fontWeight: 500, textAlign: 'left', minWidth: 52 }}>{r.display ?? format(r.value)}</Typography>
              </Box>
            </Tooltip>
          </StaggerItem>
        ))}
      </Stagger>
      {note && <Typography sx={{ mt: 1.5, fontSize: 11.5, color: tokens.faint }}>{note}</Typography>}
    </Box>
  );
}

/** A labelled meter: share of a whole, with the count beside it. */
export function Meter({ label, value, total, color = tokens.ink, hint }: { label: ReactNode; value: number; total: number; color?: string; hint?: ReactNode }) {
  const pct = total ? value / total : 0;
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontSize: 12.5, color: tokens.ink2 }}>{label}</Typography>
        <Typography className="mono" sx={{ fontSize: 15, fontWeight: 500 }}>{Math.round(pct * 100)}٪</Typography>
      </Box>
      <Box sx={{ mt: 0.75, height: 6, borderRadius: 99, bgcolor: tokens.sunken, overflow: 'hidden' }}>
        <GrowBar pct={pct * 100} color={color} height={6} />
      </Box>
      {hint && <Typography sx={{ mt: 0.5, fontSize: 11.5, color: tokens.faint }}>{hint}</Typography>}
    </Box>
  );
}

/** Legend row: swatch + label (+ optional value). Always shown for two or more series. */
export function Legend({ items }: { items: Array<{ color: string; label: ReactNode; value?: ReactNode; shape?: 'dot' | 'bar' }> }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, fontSize: 12, color: tokens.muted }}>
      {items.map((it, i) => (
        <Box key={i} component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <Box component="span" sx={{ width: it.shape === 'bar' ? 12 : 8, height: 8, borderRadius: it.shape === 'bar' ? '2px' : '50%', bgcolor: it.color }} />
          {it.label}
          {it.value !== undefined && <Box component="span" className="num" sx={{ color: tokens.ink2, fontWeight: 500 }}>{it.value}</Box>}
        </Box>
      ))}
    </Box>
  );
}

/** A histogram drawn in HTML: columns grow from the baseline; bins left of zero and right of it take the two poles. */
export function Histogram({ bins, tails, colorOf, labelOf, height = 150, tip }: {
  bins: Array<{ from: number; to: number; n: number }>; tails?: ReactNode;
  colorOf: (bin: { from: number; to: number }) => string; labelOf: (x: number) => string; height?: number;
  tip: (bin: { from: number; to: number; n: number }) => string;
}) {
  const max = Math.max(1, ...bins.map((b) => b.n));
  const every = Math.max(1, Math.round(bins.length / 5));
  const edges = [...bins.map((b) => b.from), bins[bins.length - 1]?.to ?? 0];
  return (
    <LtrChart>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height, borderBottom: `1px solid ${tokens.lineStrong}` }}>
        {bins.map((b, i) => (
          <Tooltip key={i} title={tip(b)} placement="top">
            <Box sx={{ flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end', cursor: 'default', '&:hover > div': { opacity: 0.75 } }}>
              <Box sx={{ width: '100%', height: `${(b.n / max) * 100}%`, minHeight: b.n ? 2 : 0, bgcolor: colorOf(b), borderRadius: '3px 3px 0 0', transformOrigin: 'bottom', animation: 'bar-up .7s cubic-bezier(.22,1,.36,1) both', animationDelay: `${i * 18}ms`, transition: 'opacity .15s ease' }} />
            </Box>
          </Tooltip>
        ))}
      </Box>
      <Box sx={{ position: 'relative', height: 18, mt: 0.5 }}>
        {edges.map((x, j) => j % every === 0 && (
          <Typography key={j} className="num" sx={{ position: 'absolute', left: `${(j / bins.length) * 100}%`, transform: j === 0 ? 'none' : j >= edges.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)', fontSize: 11, color: tokens.muted, whiteSpace: 'nowrap' }}>
            {labelOf(x)}
          </Typography>
        ))}
      </Box>
      {tails && <Typography dir="rtl" sx={{ mt: 0.5, fontSize: 11.5, color: tokens.faint }}>{tails}</Typography>}
    </LtrChart>
  );
}
