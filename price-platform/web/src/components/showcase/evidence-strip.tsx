'use client';
import Box from '@mui/material/Box';
import { useMemo } from 'react';

import { fmtMoney } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { book, mono } from './book';

/**
 * The worked example's evidence as a strip plot: each deal is a mark on a price line
 * (low at the start = right, high at the end = left, like the ruler it replaces).
 * As the reader reaches each gloss, the marks move by that adjustment and the weighted
 * median and the range follow. Illustrative data, deterministic so it renders the same
 * on server and client. Identity is carried by shape as well as tone (filled / hollow / square).
 */
type Kind = 'contract' | 'offer' | 'estimate';
interface Deal { id: number; kind: Kind; raw: number; row: number }

// small deterministic generator — no Math.random so SSR and hydration agree
function lcg(seed: number) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); }

function makeDeals(): Deal[] {
  const r = lcg(16);
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / 1.2; };
  const kinds: Kind[] = [...Array(20).fill('contract'), ...Array(16).fill('offer'), ...Array(6).fill('estimate')];
  return kinds.map((kind, i) => {
    // offers sit above award prices, estimates slightly below — the gaps the model learns
    const bias = kind === 'offer' ? 0.06 : kind === 'estimate' ? -0.02 : 0;
    return { id: i, kind, raw: Math.round(2700 * Math.exp(bias + gauss() * 0.075)), row: i % 4 };
  });
}

/** Per-step factor for each kind. Step 0 = as paid; steps 1–4 = the glosses' adjustments. */
const KIND_STEP: Record<Kind, number> = { contract: 1, offer: 0.945, estimate: 1.02 };
const STEP_ALL = [1, 1, 1.06, 1.02, 0.98];

const DOMAIN = { lo: 2150, hi: 3500 };
const TICKS = [2400, 2700, 3000, 3300];
const pct = (v: number) => ((v - DOMAIN.lo) / (DOMAIN.hi - DOMAIN.lo)) * 100;

export function EvidenceStrip({ step, median, range }: { step: number; median: number; range: { low: number; high: number } }) {
  const t = useT('showcase.example.strip');
  const deals = useMemo(makeDeals, []);
  const value = (d: Deal) => {
    let v = d.raw;
    for (let s = 1; s <= step; s++) v *= s === 1 ? KIND_STEP[d.kind] : STEP_ALL[s];
    return v;
  };

  return (
    <Box component="figure" sx={{ m: 0 }} aria-label={t('aria', { n: deals.length, median: fmtMoney(median, 0), low: fmtMoney(range.low, 0), high: fmtMoney(range.high, 0) })}>
      <Box sx={{ position: 'relative', height: 92, maxWidth: 560 }} role="img" aria-hidden>
        {/* range band */}
        <Box sx={{ position: 'absolute', top: 6, bottom: 22, insetInlineStart: `${pct(range.low)}%`, width: `${pct(range.high) - pct(range.low)}%`, bgcolor: 'rgba(23,22,18,.06)', transition: 'inset-inline-start .6s cubic-bezier(.22,1,.36,1), width .6s cubic-bezier(.22,1,.36,1)' }} />
        {/* deals */}
        {deals.map((d) => {
          const v = value(d);
          const size = d.kind === 'estimate' ? 8 : 9;
          return (
            <Box
              key={d.id}
              title={`${t(d.kind)} · ${fmtMoney(v, 0)}`}
              sx={{
                position: 'absolute', top: 12 + d.row * 14, width: 16, height: 16, marginInlineStart: '-8px', display: 'grid', placeItems: 'center',
                insetInlineStart: `${pct(v)}%`, transition: 'inset-inline-start .6s cubic-bezier(.22,1,.36,1)',
              }}
            >
              <Box sx={{
                width: size, height: size, borderRadius: d.kind === 'estimate' ? '1px' : '50%',
                bgcolor: d.kind === 'contract' ? book.ink : d.kind === 'estimate' ? book.faint : 'transparent',
                border: d.kind === 'offer' ? `1.5px solid ${book.ink}` : 'none',
              }} />
            </Box>
          );
        })}
        {/* weighted median */}
        <Box sx={{ position: 'absolute', top: 0, bottom: 18, width: 2, marginInlineStart: '-1px', bgcolor: book.gloss, insetInlineStart: `${pct(median)}%`, transition: 'inset-inline-start .6s cubic-bezier(.22,1,.36,1)' }} />
        {/* axis */}
        <Box sx={{ position: 'absolute', insetInline: 0, bottom: 18, borderTop: `1px solid ${book.ink}` }} />
        {TICKS.map((v) => (
          <Box key={v} sx={{ position: 'absolute', bottom: 0, insetInlineStart: `${pct(v)}%`, transform: 'translateX(50%)', fontFamily: mono, fontSize: 11, color: book.muted, '&::before': { content: '""', position: 'absolute', top: -6, insetInlineStart: '50%', height: 5, borderInlineStart: `1px solid ${book.ink}` } }}>
            {v.toLocaleString('en-US')}
          </Box>
        ))}
      </Box>
      <Box component="figcaption" sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, fontSize: 12.5, color: book.muted }}>
        <Legend shape={<Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: book.ink }} />} label={t('contract')} />
        <Legend shape={<Box sx={{ width: 9, height: 9, borderRadius: '50%', border: `1.5px solid ${book.ink}` }} />} label={t('offer')} />
        <Legend shape={<Box sx={{ width: 8, height: 8, borderRadius: '1px', bgcolor: book.faint }} />} label={t('estimate')} />
        <Legend shape={<Box sx={{ width: 2, height: 12, bgcolor: book.gloss }} />} label={t('median')} />
        <Legend shape={<Box sx={{ width: 14, height: 9, bgcolor: 'rgba(23,22,18,.1)' }} />} label={t('range')} />
      </Box>
    </Box>
  );
}

function Legend({ shape, label }: { shape: React.ReactNode; label: string }) {
  return <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>{shape}{label}</Box>;
}
