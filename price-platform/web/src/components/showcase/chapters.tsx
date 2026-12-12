'use client';
import Box from '@mui/material/Box';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';

import { gsap, prefersReducedMotion, useGSAP } from '@/lib/gsap';

import { useT } from '@/lib/i18n';
import { book, focusRing, mono, naskh, SectionTitle, Spread, wrap } from './book';

/** 2 — Where the numbers come from: four stations in the matn, the exclusion rules in the hashiya. */
export function Method() {
  const t = useT('showcase.method');
  const steps = ['s1', 's2', 's3', 's4'] as const;
  const outs = ['o1', 'o2', 'o3', 'o4', 'o5'] as const;
  return (
    <Box component="section" aria-labelledby="method-title">
      <SectionTitle id="method" n={3} title={t('title')} lead={t('lead')} />
      <Spread
        matn={(
          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {steps.map((k, i) => (
              <Box component="li" key={k} sx={{ display: 'grid', gridTemplateColumns: { xs: '40px 1fr', md: '64px 1fr' }, columnGap: 2, py: { xs: 2.5, md: 3 }, borderTop: i ? `1px solid ${book.rule}` : 'none' }}>
                <Box sx={{ fontFamily: mono, fontSize: { xs: 24, md: 34 }, lineHeight: 1.2, color: book.faint }} aria-hidden>{i + 1}</Box>
                <Box>
                  <Box component="h3" sx={{ m: 0, fontFamily: naskh, fontWeight: 700, fontSize: { xs: 21, md: 25 }, lineHeight: 1.6 }}>{t(k)}</Box>
                  <Box component="p" sx={{ m: 0, mt: 0.5, fontSize: 16, lineHeight: 1.9, color: book.ink2, maxWidth: '60ch' }}>{t(`${k}d`)}</Box>
                </Box>
              </Box>
            ))}
          </Box>
        )}
        hashiya={(
          <Box>
            <Waffle />
            <Box component="h3" sx={{ m: 0, mt: 4, fontFamily: naskh, fontWeight: 700, fontSize: 20, lineHeight: 1.6 }}>{t('outTitle')}</Box>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1.5, p: 0 }}>
              {outs.map((k) => (
                <Box component="li" key={k} sx={{ position: 'relative', py: 1, paddingInlineStart: 2, fontSize: 14.5, lineHeight: 1.8, color: book.ink2, borderBottom: `1px solid ${book.rule}`, '&::before': { content: '""', position: 'absolute', insetInlineStart: 0, top: '1.35em', width: 8, height: '1px', bgcolor: book.gloss } }}>
                  {t(k)}
                </Box>
              ))}
            </Box>
            <Box component="p" sx={{ m: 0, mt: 2, fontSize: 13.5, lineHeight: 1.8, color: book.muted }}>{t('outNote')}</Box>
          </Box>
        )}
      />
    </Box>
  );
}

/**
 * Illustrative: what becomes of every 1,000 incoming lines (each square = 10 lines).
 * Three classes, told apart by shape as well as tone: filled ink, blue outline, grey hatch.
 */
const WAFFLE = [
  { key: 'w1', n: 930, fill: book.ink, outline: false },
  { key: 'w2', n: 30, fill: 'transparent', outline: true },
  { key: 'w3', n: 40, fill: book.faint, outline: false },
] as const;

function Waffle() {
  const t = useT('showcase.method');
  const ref = useRef<HTMLDivElement>(null);
  const cells = WAFFLE.flatMap((w) => Array.from({ length: w.n / 10 }, () => w));
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.from('[data-cell]', { scale: 0, duration: 0.3, ease: 'back.out(2)', stagger: { each: 0.008, from: 'start' }, scrollTrigger: { trigger: ref.current, start: 'top 80%', once: true } });
  }, { scope: ref });
  return (
    <Box ref={ref} component="figure" sx={{ m: 0 }} aria-label={WAFFLE.map((w) => t(w.key, { n: w.n.toLocaleString('en-US') })).join('، ')}>
      <Box component="h3" sx={{ m: 0, mb: 1.5, fontFamily: naskh, fontWeight: 700, fontSize: 20, lineHeight: 1.6 }}>{t('waffleTitle')}</Box>
      <Box role="img" aria-hidden sx={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: '3px', maxWidth: 220 }}>
        {cells.map((w, i) => (
          <Box key={i} data-cell sx={{ aspectRatio: '1', bgcolor: w.fill, border: w.outline ? `1.5px solid ${book.gloss}` : 'none', borderRadius: '1px' }} />
        ))}
      </Box>
      <Box component="figcaption" sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: 13.5 }}>
        {WAFFLE.map((w) => (
          <Box key={w.key} sx={{ display: 'flex', alignItems: 'center', gap: 1, color: w.outline ? book.gloss : book.ink2 }}>
            <Box sx={{ width: 10, height: 10, bgcolor: w.fill, border: w.outline ? `1.5px solid ${book.gloss}` : 'none', borderRadius: '1px', flexShrink: 0 }} />
            <span>{t(w.key, { n: w.n.toLocaleString('en-US') })}</span>
          </Box>
        ))}
        <Box sx={{ mt: 0.5, fontSize: 12.5, color: book.muted }}>{t('waffleNote')}</Box>
      </Box>
    </Box>
  );
}

const TOOLS = [
  { k: 't1', href: '/estimate' }, { k: 't2', href: '/products' }, { k: 't3', href: '/sectors' },
  { k: 't4', href: '/ask' }, { k: 't5', href: '/review' }, { k: 't6', href: '/pipeline' },
] as const;

/** 3 — What you find inside: a book index. Each row says who the tool is for and leads to sign-in. */
export function ToolsIndex() {
  const t = useT('showcase.tools');
  return (
    <Box component="section" aria-labelledby="tools-title">
      <SectionTitle id="tools" n={4} title={t('title')} lead={t('lead')} />
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, borderBottom: `1px solid ${book.rule}` }}>
        {TOOLS.map(({ k, href }, i) => (
          <Box component="li" key={k}>
            <Box
              component={Link}
              href={`/login?next=${encodeURIComponent(href)}`}
              sx={{
                display: 'grid', alignItems: 'baseline', columnGap: 3, rowGap: 0.5, py: { xs: 2.25, md: 2.75 }, color: 'inherit', textDecoration: 'none',
                gridTemplateColumns: { xs: '32px 1fr 20px', md: '48px minmax(180px, 1.1fr) 2.4fr minmax(140px, 1fr) 24px' },
                borderTop: `1px solid ${book.rule}`, transition: 'border-color .2s ease',
                '&:hover': { borderTopColor: book.ink }, '&:hover svg': { transform: 'translateX(-4px)', color: book.ink },
                ...focusRing,
              }}
            >
              <Box sx={{ fontFamily: mono, fontSize: 14, color: book.muted }}>{String(i + 1).padStart(2, '0')}</Box>
              <Box sx={{ fontFamily: naskh, fontWeight: 700, fontSize: { xs: 21, md: 25 }, lineHeight: 1.5 }}>{t(k)}</Box>
              <Box sx={{ gridColumn: { xs: '2 / 3', md: 'auto' }, gridRow: { xs: 2, md: 'auto' }, fontSize: 15, lineHeight: 1.8, color: book.ink2 }}>{t(`${k}d`)}</Box>
              <Box sx={{ gridColumn: { xs: '2 / 3', md: 'auto' }, gridRow: { xs: 3, md: 'auto' }, fontSize: 13, color: book.muted }}>
                <Box component="span" sx={{ display: { md: 'none' } }}>{t('who')}: </Box>{t(`${k}w`)}
              </Box>
              <Box sx={{ gridColumn: { xs: 3, md: 'auto' }, gridRow: { xs: 1, md: 'auto' }, color: book.faint, '& svg': { transition: 'transform .2s ease, color .2s ease' } }}>
                <ArrowLeft size={18} aria-hidden />
              </Box>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** 4 — The quiet dark moment: four promises in one centred measure. */
export function Commitments() {
  const t = useT('showcase.commitments');
  const items = ['c1', 'c2', 'c3', 'c4'] as const;
  return (
    <Box component="section" aria-labelledby="commitments-title" sx={{ bgcolor: book.ink, color: book.onDark, py: { xs: 9, md: 14 } }}>
      <Box sx={{ ...wrap }}>
        <Box sx={{ maxWidth: 760, mx: 'auto' }}>
          <Box component="h2" id="commitments-title" sx={{ m: 0, mb: { xs: 4, md: 6 }, fontFamily: naskh, fontWeight: 700, fontSize: { xs: 30, md: 44 }, lineHeight: 1.5 }}>
            <Box component="span" sx={{ fontFamily: mono, fontWeight: 400, fontSize: { xs: 15, md: 17 }, color: book.onDarkMuted, marginInlineEnd: 2, verticalAlign: 'middle' }}>5</Box>
            {t('title')}
          </Box>
          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {items.map((k, i) => (
              <Box component="li" key={k} sx={{ display: 'grid', gridTemplateColumns: { xs: '32px 1fr', md: '48px 1fr' }, columnGap: 2, py: { xs: 2.5, md: 3.5 }, borderTop: '1px solid rgba(244,241,234,.16)' }}>
                <Box sx={{ fontFamily: mono, fontSize: 15, color: book.onDarkMuted, pt: { md: 1.5 } }} aria-hidden>{i + 1}</Box>
                <Box>
                  <Box component="p" sx={{ m: 0, fontFamily: naskh, fontSize: { xs: 24, md: 34 }, lineHeight: 1.6 }}>{t(k)}</Box>
                  <Box component="p" sx={{ m: 0, mt: 0.5, fontSize: 15.5, lineHeight: 1.8, color: book.onDarkMuted }}>{t(`${k}d`)}</Box>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
