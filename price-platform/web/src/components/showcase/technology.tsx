'use client';
import Box from '@mui/material/Box';
import { ArrowLeft, ArrowDown } from 'lucide-react';
import { useRef } from 'react';

import { gsap, prefersReducedMotion, useGSAP } from '@/lib/gsap';
import { useT } from '@/lib/i18n';
import { book, mono, naskh, SectionTitle } from './book';

/**
 * «كيف تعمل التقنية»: a technical drawing, not an illustration. Reading order follows Arabic:
 * sources (start, right) → the platform → outputs (end, left). Black states the system,
 * blue marks the one human step. On phones the columns stack and the arrows turn downward.
 */
export function Technology() {
  const t = useT('showcase.tech');
  const ref = useRef<HTMLElement>(null);

  // The drawing assembles once, in reading order: sources, feed, stages one by one, outputs.
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    const tl = gsap.timeline({ scrollTrigger: { trigger: '[data-diagram]', start: 'top 75%', once: true }, defaults: { duration: 0.5, ease: 'power2.out' } });
    tl.from('[data-src]', { x: 16, autoAlpha: 0, stagger: 0.08 })
      .from('[data-arrow="in"]', { scaleX: 0, autoAlpha: 0 }, '-=0.1')
      .from('[data-stage]', { autoAlpha: 0, y: 8, stagger: 0.12 })
      .from('[data-human]', { autoAlpha: 0, x: -10 }, '-=0.2')
      .from('[data-arrow="out"]', { scaleX: 0, autoAlpha: 0 })
      .from('[data-out]', { x: -16, autoAlpha: 0, stagger: 0.08 });
    gsap.from('[data-step]', { autoAlpha: 0.15, stagger: 0.18, duration: 0.5, scrollTrigger: { trigger: '[data-journey]', start: 'top 75%', once: true } });
  }, { scope: ref });

  const col = { display: 'flex', flexDirection: 'column', gap: 1 } as const;
  const label = { fontSize: 12.5, color: book.muted, mb: 0.5 } as const;

  return (
    <Box ref={ref} component="section" aria-labelledby="tech-title">
      <SectionTitle id="tech" n={2} title={t('title')} lead={t('lead')} />

      <Box
        data-diagram
        role="group"
        aria-label={t('title')}
        sx={{
          display: 'grid', alignItems: 'center', gap: { xs: 2, md: 0 },
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 72px minmax(0, 1.5fr) 72px minmax(0, 1fr)' },
        }}
      >
        {/* sources */}
        <Box sx={col}>
          <Box sx={label}>{t('sources')}</Box>
          {['أ', 'ب', 'ج'].map((x) => (
            <Box key={x} data-src sx={{ px: 1.5, py: 1.1, border: `1px solid ${book.ink}`, borderRadius: '2px', fontSize: 14.5, bgcolor: book.paper }}>{t('src', { x })}</Box>
          ))}
          <Box sx={{ fontSize: 13, lineHeight: 1.8, color: book.ink2, mt: 0.5 }}>{t('srcNote')}</Box>
        </Box>

        <Arrow dir="in" label={t('feed')} />

        {/* the platform */}
        <Box sx={{ border: `1.5px solid ${book.ink}`, borderRadius: '2px', p: { xs: 2, md: 2.5 }, position: 'relative', bgcolor: '#fbfaf6' }}>
          <Box sx={{ fontFamily: naskh, fontWeight: 700, fontSize: 22, lineHeight: 1.5, mb: 1 }}>{t('platform')}</Box>
          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {['st1', 'st2', 'st3', 'st4'].map((k, i) => (
              <Box component="li" key={k} data-stage sx={{ display: 'grid', gridTemplateColumns: '28px 1fr', alignItems: 'baseline', py: 1, borderTop: i ? `1px solid ${book.rule}` : 'none', fontSize: 14.5 }}>
                <Box sx={{ fontFamily: mono, fontSize: 12.5, color: book.muted }}>{i + 1}</Box>
                {t(k)}
              </Box>
            ))}
          </Box>
          {/* the human step, in the commentary ink */}
          <Box data-human sx={{ mt: 1.5, p: 1.5, borderInlineStart: `2px solid ${book.gloss}`, bgcolor: 'rgba(36,67,154,.05)', color: book.gloss }}>
            <Box sx={{ fontWeight: 600, fontSize: 14 }}>{t('human')}</Box>
            <Box sx={{ fontSize: 13, lineHeight: 1.8 }}>{t('humanNote')}</Box>
          </Box>
          <Box sx={{ mt: 1.5, fontSize: 12.5, lineHeight: 1.8, color: book.muted }}>{t('ai')}</Box>
        </Box>

        <Arrow dir="out" />

        {/* outputs */}
        <Box sx={col}>
          <Box sx={label}>{t('out')}</Box>
          {['o1', 'o2', 'o3', 'o4'].map((k) => (
            <Box key={k} data-out sx={{ px: 1.5, py: 1.1, borderBottom: `1px solid ${book.ink}`, fontSize: 14.5 }}>{t(k)}</Box>
          ))}
          <Box sx={{ fontSize: 13, lineHeight: 1.8, color: book.ink2, mt: 0.5 }}>{t('outNote')}</Box>
        </Box>
      </Box>

      {/* one line on its way */}
      <Box data-journey sx={{ mt: { xs: 7, md: 10 } }}>
        <Box component="h3" sx={{ m: 0, fontFamily: naskh, fontWeight: 700, fontSize: { xs: 21, md: 25 }, lineHeight: 1.6 }}>{t('journeyTitle')}</Box>
        <Box component="p" sx={{ m: 0, mt: 0.5, mb: 3, fontSize: 14.5, color: book.muted }}>{t('journeyLead')}</Box>
        <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(5, minmax(0, 1fr))' }, borderTop: `1px solid ${book.ink}` }}>
          {[
            { k: 'j1', v: t('j1v'), sub: t('j1p') },
            { k: 'j2', v: t('j2v'), concept: true },
            { k: 'j3', v: t('j3v') },
            { k: 'j4', v: t('j4v'), sub: t('j4c') },
            { k: 'j5', v: t('j5v'), done: true },
          ].map((s, i) => (
            <Box
              component="li"
              key={s.k}
              data-step
              sx={{
                position: 'relative', py: 2, paddingInlineEnd: { md: 2.5 }, paddingInlineStart: { md: i ? 2.5 : 0 },
                borderInlineStart: { md: i ? `1px solid ${book.rule}` : 'none' }, borderTop: { xs: i ? `1px solid ${book.rule}` : 'none', md: 'none' },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, fontSize: 12.5, color: book.muted }}>
                <Box component="span" sx={{ fontFamily: mono }}>{i + 1}</Box>{t(s.k)}
              </Box>
              <Box sx={{ mt: 1, fontSize: 15, lineHeight: 1.8, color: s.done ? book.fall : book.ink, fontWeight: s.done ? 600 : 400 }}>
                {s.concept ? <><Box component="span" sx={{ bgcolor: 'rgba(36,67,154,.08)', color: book.gloss, px: 0.5 }}>{s.v.split(' · ')[0]}</Box>{' · '}{s.v.split(' · ').slice(1).join(' · ')}</> : s.v}
              </Box>
              {s.sub && <Box sx={{ mt: 0.25, fontFamily: s.k === 'j1' ? mono : undefined, fontSize: 12.5, color: book.muted }}>{s.sub}</Box>}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

/** Connector between columns: a horizontal arrow on desktop (pointing to the end, i.e. left), downward on phones. */
function Arrow({ dir, label }: { dir: 'in' | 'out'; label?: string }) {
  return (
    <Box data-arrow={dir} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5, color: book.ink, transformOrigin: 'right' }}>
      {label && <Box sx={{ fontSize: 11.5, color: book.muted, textAlign: 'center', lineHeight: 1.4 }}>{label}</Box>}
      <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', width: '100%' }}>
        <Box sx={{ flex: 1, borderTop: `1px solid ${book.ink}` }} />
        <ArrowLeft size={16} strokeWidth={1.5} style={{ marginInlineStart: -6 }} aria-hidden />
      </Box>
      <Box sx={{ display: { xs: 'block', md: 'none' } }}><ArrowDown size={18} strokeWidth={1.5} aria-hidden /></Box>
    </Box>
  );
}
