'use client';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { SxProps, Theme } from '@mui/material/styles';
import { ArrowDown, ArrowUp, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';

import { useT } from '@/lib/i18n';
import type { Confidence, Kind } from '@/lib/types';
import { KIND_COLOR, shadow, tokens } from '@/theme/theme';
import { CountUp, EASE, MotionBox, Stagger, StaggerItem } from './motion';

/**
 * Shared building blocks. MUI 9 ignores layout shorthands passed as props
 * (gap, alignItems, …) on Box/Stack — layout always goes in `sx`.
 */

export function Panel({ children, sx, pad = true, interactive = false }: { children: ReactNode; sx?: SxProps<Theme>; pad?: boolean; interactive?: boolean }) {
  return (
    <Paper
      variant="outlined"
      sx={[
        { borderRadius: '14px', p: pad ? 2.5 : 0, overflow: 'hidden', transition: 'box-shadow .25s ease, transform .25s ease, border-color .25s ease' },
        interactive && { '&:hover': { boxShadow: shadow.lift, transform: 'translateY(-2px)', borderColor: tokens.lineStrong } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Paper>
  );
}

export function PanelTitle({ title, hint, action }: { title: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <Box sx={{ mb: 2, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
      <Box>
        <Typography variant="h2">{title}</Typography>
        {hint && <Typography variant="body2" sx={{ mt: 0.25, color: 'text.secondary' }}>{hint}</Typography>}
      </Box>
      {action}
    </Box>
  );
}

export function PageHeader({ title, lead, action, eyebrow }: { title: ReactNode; lead?: ReactNode; action?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <Stagger gap={0.07} sx={{ mb: 3, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
      <Box sx={{ maxWidth: 780 }}>
        {eyebrow && (
          <StaggerItem>
            <Typography sx={{ mb: 0.5, fontSize: 12.5, color: tokens.faint }}>{eyebrow}</Typography>
          </StaggerItem>
        )}
        <StaggerItem><Typography variant="h1">{title}</Typography></StaggerItem>
        {lead && <StaggerItem><Typography sx={{ mt: 0.75, color: 'text.secondary', fontSize: 13.5 }}>{lead}</Typography></StaggerItem>}
      </Box>
      {action && <StaggerItem>{action}</StaggerItem>}
    </Stagger>
  );
}

const CONF: Record<Confidence, { bg: string; fg: string }> = {
  high: { bg: tokens.downSoft, fg: tokens.down },
  medium: { bg: tokens.warnSoft, fg: tokens.warn },
  low: { bg: tokens.sunken, fg: tokens.muted },
};

export function ConfidenceChip({ value }: { value: Confidence }) {
  const t = useT('common');
  return <Chip size="small" label={t(`confidence.${value}`)} icon={<Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: CONF[value].fg, mx: '6px !important' }} />} sx={{ bgcolor: CONF[value].bg, color: CONF[value].fg, height: 22 }} />;
}

export function KindTag({ kind, awarded }: { kind: Kind; awarded?: boolean }) {
  const t = useT('common');
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, fontSize: 12.5, color: tokens.ink2, whiteSpace: 'nowrap' }}>
      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: KIND_COLOR[kind] }} />
      {t(`kind.${kind}`)}
      {kind === 'offer' && awarded && <Box component="span" sx={{ fontSize: 11, color: tokens.faint }}>({t('awarded')})</Box>}
    </Box>
  );
}

/** R-03: anything a model produced is labelled as a suggestion. */
export function AiBadge({ label }: { label?: string }) {
  const t = useT('common');
  return (
    <Chip
      size="small"
      icon={<Sparkles size={12} />}
      label={label ?? t('aiSuggestion')}
      sx={{ height: 22, bgcolor: tokens.sunken, color: tokens.ink2, border: `1px solid ${tokens.line}`, '& .MuiChip-icon': { color: tokens.ink2, animation: 'twinkle 2.6s ease-in-out infinite' } }}
    />
  );
}

const pctFmt = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });

function tone(value: number, inverse: boolean) {
  const up = value > 0.0005;
  const down = value < -0.0005;
  return { up, down, bad: inverse ? down : up, good: inverse ? up : down };
}

/** A change in %, coloured by meaning (rise = cost = red), with a small arrow like the reference tables. */
export function Delta({ value, inverse = false, size, arrow = true }: { value: number | null | undefined; inverse?: boolean; size?: number; arrow?: boolean }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return <Box component="span" sx={{ color: tokens.faint }}>—</Box>;
  const { up, down, bad, good } = tone(value, inverse);
  const color = bad ? tokens.up : good ? tokens.down : tokens.muted;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <Box component="span" className="num" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.4, fontWeight: 500, fontSize: size, color, whiteSpace: 'nowrap' }}>
      {pctFmt.format(value * 100)}٪
      {arrow && (up || down) && <Icon size={size ? Math.round(size * 0.75) : 11} strokeWidth={2.5} aria-hidden />}
    </Box>
  );
}

/** The soft pill version (top-right of stat cards). */
export function DeltaChip({ value, inverse = false, dark = false }: { value: number | null | undefined; inverse?: boolean; dark?: boolean }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const { bad, good } = tone(value, inverse);
  const fg = bad ? tokens.up : good ? tokens.down : tokens.muted;
  const bg = dark ? (bad ? 'rgba(229,72,77,.18)' : good ? 'rgba(34,197,94,.16)' : 'rgba(255,255,255,.08)') : bad ? tokens.upSoft : good ? tokens.downSoft : tokens.sunken;
  return (
    <Box component="span" className="num" sx={{ display: 'inline-block', px: 0.75, py: 0.15, borderRadius: '6px', fontSize: 11.5, fontWeight: 500, color: dark && good ? '#4ade80' : dark && bad ? '#f87171' : fg, bgcolor: bg, whiteSpace: 'nowrap' }}>
      {pctFmt.format(value * 100)}٪
    </Box>
  );
}

/** Reference stat card: label + chip on top, a big monospace figure, a quiet caption. */
export function StatCard({ label, value, format, delta, inverseDelta, caption, sx }: {
  label: ReactNode; value: number; format: (v: number) => string; delta?: number | null; inverseDelta?: boolean; caption?: ReactNode; sx?: SxProps<Theme>;
}) {
  return (
    <Panel sx={[{ display: 'flex', flexDirection: 'column', minHeight: 132 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontSize: 13, color: tokens.muted }}>{label}</Typography>
        <DeltaChip value={delta} inverse={inverseDelta} />
      </Box>
      <Typography component="div" className="mono" sx={{ mt: 2, fontSize: 26, fontWeight: 500, lineHeight: 1.1, color: tokens.ink }}>
        <CountUp value={value} format={format} mono />
      </Typography>
      {caption && <Typography sx={{ mt: 'auto', pt: 1.25, fontSize: 12, color: tokens.muted }}>{caption}</Typography>}
    </Panel>
  );
}

/** Multi-colour share bar with gaps between segments; each segment grows in turn. */
export function SegmentBar({ parts, height = 6, dark = false }: { parts: Array<{ value: number; color: string }>; height?: number; dark?: boolean }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <Box sx={{ display: 'flex', gap: '4px', height }}>
      {parts.filter((p) => p.value > 0).map((p, i) => (
        <MotionBox
          key={i}
          initial={{ flexGrow: 0, opacity: 0 }}
          animate={{ flexGrow: p.value / total, opacity: 1 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.15 + i * 0.1 }}
          sx={{ flexBasis: 0, minWidth: 4, height: '100%', borderRadius: 99, bgcolor: p.color, boxShadow: dark ? 'none' : undefined }}
        />
      ))}
    </Box>
  );
}

export function Empty({ title, hint, icon }: { title: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', border: `1px dashed ${tokens.lineStrong}`, borderRadius: '14px', bgcolor: tokens.surface, px: 3, py: 6 }}>
      {icon && <Box sx={{ mb: 1.5, width: 44, height: 44, borderRadius: '12px', display: 'grid', placeItems: 'center', bgcolor: tokens.sunken, color: tokens.muted }}>{icon}</Box>}
      <Typography sx={{ fontWeight: 500, color: tokens.ink2 }}>{title}</Typography>
      {hint && <Typography variant="body2" sx={{ mt: 0.5, maxWidth: 440, color: 'text.secondary' }}>{hint}</Typography>}
    </Box>
  );
}

export function Loading({ height = 320 }: { height?: number }) {
  return <Skeleton variant="rounded" animation="wave" height={height} sx={{ bgcolor: '#e9e9e6', borderRadius: '14px' }} />;
}

export function ErrorNote({ error }: { error: unknown }) {
  const t = useT('common');
  if (!error) return null;
  return <Alert severity="error" sx={{ mb: 2 }}>{(error as Error).message || t('error')}</Alert>;
}

/** Two-column label/value row used in small summaries. */
export function Row({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 2, py: 1.25 }}>
      <Typography sx={{ fontWeight: 500, fontSize: 13.5 }}>{label}</Typography>
      <Box sx={{ fontSize: 15 }}>{value}</Box>
      {note && <Typography variant="caption" sx={{ gridColumn: '1 / -1', color: 'text.secondary', mt: 0.25 }}>{note}</Typography>}
    </Box>
  );
}

/** A row of stat cards that wraps responsively — the header strip for any list or table page. */
export function StatRow({ items, cols = 4 }: {
  items: Array<{ label: ReactNode; value: number; format: (v: number) => string; caption?: ReactNode; delta?: number | null; inverseDelta?: boolean }>; cols?: number;
}) {
  return (
    <Stagger gap={0.05} sx={{ mb: 2.5, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: `repeat(${cols}, minmax(0, 1fr))` } }}>
      {items.map((it, i) => (
        <StaggerItem key={i}>
          <StatCard label={it.label} value={it.value} format={it.format} caption={it.caption} delta={it.delta} inverseDelta={it.inverseDelta} sx={{ minHeight: { xs: 118, lg: 128 } }} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}
