'use client';
import Box from '@mui/material/Box';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { fmtMoney } from '@/lib/format';
import { gsap, prefersReducedMotion, ScrollTrigger, useGSAP } from '@/lib/gsap';
import { useT } from '@/lib/i18n';
import { EvidenceStrip } from './evidence-strip';
import { book, DoubleRule, focusRing, mono, naskh, SectionTitle, Spread } from './book';

/**
 * Illustrative item (labelled on screen). The running value after each gloss is the
 * same arithmetic the platform's forecast does: median paid × each factor.
 */
const BASE = 2700;
const FACTORS = [null, 0.97, 1.06, 1.02, 0.98] as const;
const RUNNING = FACTORS.reduce<number[]>((acc, f, i) => [...acc, i === 0 ? BASE : acc[i - 1] * (f ?? 1)], []);
const EXPECTED = Math.round(RUNNING[RUNNING.length - 1]); // 2,775
const RANGE = { low: 2540, high: 3050 };
const QTY = 120;
const VAT = 0.15;
const RESERVE = 0.1;

const money = (v: number) => fmtMoney(v, 0);

export function WorkedExample() {
  const t = useT('showcase.example');
  const rich = useTranslations('showcase.example');
  const ref = useRef<HTMLElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState<number | null>(null); // gloss reached by scrolling
  const [hover, setHover] = useState<number | null>(null); // gloss or mark under pointer/focus
  const lit = hover ?? active;

  // Scroll decides which gloss is being read; the figure always shows the running value of the lit gloss
  // (scroll or pointer/focus), so caption and number never disagree.
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', () => {
      gsap.utils.toArray<HTMLElement>('[data-gloss]').forEach((el) => {
        const n = Number(el.dataset.gloss);
        if (n > RUNNING.length) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 62%',
          onEnter: () => setActive(n),
          onLeaveBack: () => setActive(n - 1 || null),
        });
      });
      return () => { setActive(null); };
    });
  }, { scope: ref });

  const shown = useRef({ v: EXPECTED });
  useEffect(() => {
    const target = lit && lit <= RUNNING.length ? RUNNING[lit - 1] : EXPECTED;
    const paint = () => { if (figure.current) figure.current.textContent = money(shown.current.v); };
    if (prefersReducedMotion()) { shown.current.v = target; paint(); return; }
    const tw = gsap.to(shown.current, { v: target, duration: 0.6, ease: 'power3.out', overwrite: true, onUpdate: paint });
    return () => { tw.kill(); };
  }, [lit]);

  const Mark = ({ n }: { n: number }) => (
    <Box
      component="a"
      href={`#gloss-${n}`}
      aria-label={t('markLabel', { n })}
      onMouseEnter={() => setHover(n)}
      onMouseLeave={() => setHover(null)}
      onFocus={() => setHover(n)}
      onBlur={() => setHover(null)}
      sx={{
        display: 'inline-block', marginInlineStart: '6px', marginInlineEnd: '1px', px: 0.6, minWidth: 26, textAlign: 'center', fontFamily: mono, fontSize: 13, lineHeight: '22px', borderRadius: '2px', textDecoration: 'none',
        color: lit === n ? book.paper : book.gloss, bgcolor: lit === n ? book.gloss : 'transparent', border: `1px solid ${book.gloss}`,
        transition: 'background-color .3s ease, color .3s ease', verticalAlign: 'middle', ...focusRing,
      }}
    >
      {n}
    </Box>
  );
  const marks = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`m${n}`, () => <Mark key={n} n={n} />])) as Record<string, () => ReactNode>;

  // which adjustment step the plot shows: gloss n ⇒ step n−1; nothing lit ⇒ the final forecast
  const step = lit && lit <= RUNNING.length ? lit - 1 : RUNNING.length - 1;
  const stepMedian = RUNNING[step];
  const stepRange = { low: RANGE.low * (stepMedian / EXPECTED), high: RANGE.high * (stepMedian / EXPECTED) };
  const subtotal = QTY * EXPECTED;
  const vat = subtotal * VAT;
  const afterVat = subtotal + vat;
  const reserve = afterVat * RESERVE;
  const caption = lit && lit <= RUNNING.length ? (lit === RUNNING.length ? t('expected') : t('after', { n: lit })) : t('expected');

  return (
    <Box ref={ref} component="section" aria-labelledby="example-title">
      <SectionTitle id="example" n={1} title={t('title')} lead={t('label')} />

      <Spread
        align="stretch"
        matn={(
          <Box sx={{ position: { md: 'sticky' }, top: { md: 104 } }}>
            <Box component="p" sx={{ m: 0, fontSize: { xs: 17, md: 19 }, lineHeight: 1.9, color: book.ink2, maxWidth: '58ch' }}>{t('question')}</Box>

            <Box sx={{ mt: { xs: 3, md: 4 } }}>
              <Box sx={{ fontSize: 13, color: book.muted }} aria-live="polite">{caption}</Box>
              <Box sx={{ mt: 1, display: 'flex', alignItems: 'baseline', gap: 1.5, flexWrap: 'wrap' }}>
                <Box component="span" ref={figure} sx={{ fontFamily: mono, fontWeight: 500, fontSize: { xs: 52, md: 96 }, lineHeight: 1.05, letterSpacing: '-0.03em', color: book.ink }}>{money(EXPECTED)}</Box>
                <Box component="span" sx={{ fontSize: { xs: 16, md: 20 }, color: book.faint }}>{t('unit')}</Box>
              </Box>
            </Box>

            {/* the evidence: each deal as a mark; it moves with every gloss the reader reaches */}
            <Box sx={{ mt: 3 }}>
              <EvidenceStrip step={step} median={stepMedian} range={stepRange} />
              <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'space-between', maxWidth: 560, fontSize: 13, color: book.muted }}>
                <span>{t('low')} <Box component="b" sx={{ fontFamily: mono, fontWeight: 500, color: book.ink2 }}>{money(stepRange.low)}</Box></span>
                <span>{t('confidence')}</span>
                <span>{t('high')} <Box component="b" sx={{ fontFamily: mono, fontWeight: 500, color: book.ink2 }}>{money(stepRange.high)}</Box></span>
              </Box>
            </Box>

            <Box component="p" sx={{ m: 0, mt: { xs: 3, md: 4 }, fontSize: { xs: 16.5, md: 18 }, lineHeight: 2.1, color: book.ink, maxWidth: '60ch' }}>
              {rich.rich('steps', marks)}
            </Box>
          </Box>
        )}
        hashiya={(
          <Box component="ol" aria-label={t('glossTitle')} sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Gloss key={n} n={n} lit={lit === n} lead={t(`g${n}lead`)} body={t(`g${n}`)} result={money(RUNNING[n - 1])} resultLabel={t('running')} onHover={setHover} tall={n < 5} />
            ))}
          </Box>
        )}
      />

      {/* the line as the estimated-value file computes it */}
      <Spread
        sx={{ mt: { xs: 6, md: 10 } }}
        matn={(
          <Box>
            <Box component="p" sx={{ m: 0, mb: 2, fontFamily: naskh, fontSize: { xs: 21, md: 24 }, lineHeight: 1.7 }}>{rich.rich('ledgerTitle', marks)}</Box>
            <Box component="table" sx={{ width: '100%', maxWidth: 620, borderCollapse: 'collapse', fontSize: 15, '& td': { py: 1.25, borderBottom: `1px solid ${book.rule}` }, '& td:last-of-type': { textAlign: 'end', fontFamily: mono, whiteSpace: 'nowrap' } }}>
              <tbody>
                <tr><td>{t('l1')}</td><td>{money(subtotal)}</td></tr>
                <tr><td>{t('l2')}</td><td>{money(vat)}</td></tr>
                <tr><td>{t('l3')}</td><td>{money(afterVat)}</td></tr>
                <tr><td>{t('l4')}</td><td>{money(reserve)}</td></tr>
              </tbody>
            </Box>
            <Box sx={{ maxWidth: 620 }}>
              <DoubleRule sx={{ mt: 0.5 }} />
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, pt: 1.5, fontSize: 16, fontWeight: 600 }}>
                <span>{t('l5')}</span>
                <Box component="span" sx={{ fontFamily: mono, fontSize: { xs: 20, md: 24 }, fontWeight: 500 }}>{money(afterVat + reserve)}</Box>
              </Box>
            </Box>
          </Box>
        )}
        hashiya={<Box component="ol" start={6} sx={{ listStyle: 'none', m: 0, p: 0 }}><Gloss n={6} lit={lit === 6} lead={t('g6lead')} body={t('g6')} onHover={setHover} /></Box>}
      />
    </Box>
  );
}

function Gloss({ n, lit, lead, body, result, resultLabel, onHover, tall = false }: {
  n: number; lit: boolean; lead: string; body: string; result?: string; resultLabel?: string; onHover: (n: number | null) => void; tall?: boolean;
}) {
  return (
    <Box
      component="li"
      id={`gloss-${n}`}
      data-gloss={n}
      tabIndex={-1}
      onMouseEnter={() => onHover(n)}
      onMouseLeave={() => onHover(null)}
      sx={{
        position: 'relative', scrollMarginTop: 120, minHeight: { md: tall ? '26vh' : 'auto' }, pb: { xs: 2.5, md: 3 },
        paddingInlineStart: 2, borderInlineStart: `2px solid ${lit ? book.gloss : 'transparent'}`,
        color: lit ? book.gloss : book.muted, transition: 'color .35s ease, border-color .35s ease',
        '&:focus': { outline: 'none' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Box component="span" sx={{ fontFamily: mono, fontSize: 13 }}>({n})</Box>
        <Box component="span" sx={{ fontWeight: 600, fontSize: 15 }}>{lead}</Box>
      </Box>
      <Box component="p" sx={{ m: 0, mt: 0.5, fontSize: 14.5, lineHeight: 1.85 }}>{body}</Box>
      {result && (
        <Box sx={{ mt: 0.75, fontSize: 13 }}>
          {resultLabel} <Box component="span" sx={{ fontFamily: mono }}>{result}</Box>
        </Box>
      )}
    </Box>
  );
}
