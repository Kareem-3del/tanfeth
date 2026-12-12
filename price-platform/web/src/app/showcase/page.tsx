'use client';
import Box from '@mui/material/Box';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';

import { book, DoubleRule, focusRing, GlossLink, InkButton, mono, naskh, Spread, wrap } from '@/components/showcase/book';
import { Commitments, Method, ToolsIndex } from '@/components/showcase/chapters';
import { Technology } from '@/components/showcase/technology';
import { WorkedExample } from '@/components/showcase/worked-example';
import { brand, brandMark } from '@/config/brand';
import { gsap, prefersReducedMotion, useGSAP } from '@/lib/gsap';
import { useT } from '@/lib/i18n';

const SECTIONS = ['example', 'tech', 'method', 'tools', 'commitments'] as const;

/**
 * Public page, art direction «المتن والشرح» (docs/ART-DIRECTION.md): the claim in the matn,
 * its evidence in the hashiya. Every number here is an illustrative example and says so.
 */
export default function ShowcasePage() {
  const t = useT('showcase');
  return (
    <Box sx={{ bgcolor: book.paper, color: book.ink, minHeight: '100dvh', fontSize: 16 }}>
      <TopBar />
      <Box component="main">
        {/* ---------- opening ---------- */}
        <Box component="section" aria-labelledby="opening-title" sx={{ ...wrap, pt: { xs: 7, md: 12 }, pb: { xs: 6, md: 9 } }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(12, minmax(0, 1fr))' }, columnGap: 3, rowGap: 4 }}>
            {/* the headline runs over the channel on purpose: the book's first page */}
            <Box component="h1" id="opening-title" sx={{ gridColumn: { sm: '1 / 11' }, m: 0, fontFamily: naskh, fontWeight: 700, fontSize: { xs: 40, sm: 56, md: 76 }, lineHeight: 1.45, letterSpacing: 0 }}>
              {t('opening.title1')}
              <Box component="br" sx={{ display: { xs: 'none', sm: 'block' } }} />{' '}
              {t('opening.title2')}
            </Box>
            <Box sx={{ gridColumn: { sm: '1 / 8' } }}>
              <Box component="p" sx={{ m: 0, fontSize: { xs: 17, md: 19 }, lineHeight: 1.95, color: book.ink2, maxWidth: '58ch' }}>{t('opening.body')}</Box>
              <Box sx={{ mt: { xs: 4, md: 5 }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 4, rowGap: 2 }}>
                <InkButton href="/login">{t('opening.cta')} <ArrowLeft size={17} aria-hidden /></InkButton>
                <GlossLink href="#example">{t('opening.read')}</GlossLink>
              </Box>
            </Box>
            <Box component="aside" sx={{ gridColumn: { sm: '9 / 13' }, display: { xs: 'none', sm: 'block' }, borderInlineStart: `1px solid ${book.rule}`, paddingInlineStart: 3, alignSelf: 'end' }}>
              <Box component="h2" sx={{ m: 0, fontSize: 13, fontWeight: 500, color: book.muted }}>{t('opening.indexTitle')}</Box>
              <Box component="ol" sx={{ listStyle: 'none', m: 0, mt: 1, p: 0 }}>
                {SECTIONS.map((k, i) => (
                  <Box component="li" key={k}>
                    <Box component="a" href={`#${k}`} sx={{ display: 'flex', gap: 1.5, py: 0.6, color: book.ink, textDecoration: 'none', fontSize: 15, '&:hover': { color: book.gloss }, ...focusRing }}>
                      <Box component="span" sx={{ fontFamily: mono, fontSize: 13, color: book.muted, minWidth: 14 }}>{i + 1}</Box>
                      {t(`nav.${k}`)}
                    </Box>
                  </Box>
                ))}
              </Box>
              <Box component="h2" sx={{ m: 0, mt: 3, fontSize: 13, fontWeight: 500, color: book.muted }}>{t('opening.forTitle')}</Box>
              <Box component="p" sx={{ m: 0, mt: 0.75, fontSize: 14.5, lineHeight: 1.85, color: book.ink2 }}>{t('opening.forBody')}</Box>
            </Box>
          </Box>
        </Box>

        <Box sx={wrap}><DoubleRule /></Box>

        <Box id="example" sx={{ ...wrap, py: { xs: 8, md: 12 }, scrollMarginTop: 72 }}><WorkedExample /></Box>
        <Box id="tech" sx={{ bgcolor: '#ece8de', py: { xs: 8, md: 12 }, scrollMarginTop: 72 }}><Box sx={wrap}><Technology /></Box></Box>
        <Box id="method" sx={{ ...wrap, py: { xs: 8, md: 12 }, scrollMarginTop: 72 }}><Method /></Box>
        <Box id="tools" sx={{ ...wrap, pt: { xs: 4, md: 6 }, pb: { xs: 9, md: 14 }, scrollMarginTop: 72 }}><ToolsIndex /></Box>
        <Box id="commitments" sx={{ scrollMarginTop: 64 }}><Commitments /></Box>

        {/* ---------- close ---------- */}
        <Box component="section" aria-labelledby="close-title" sx={{ ...wrap, py: { xs: 9, md: 14 } }}>
          <Spread
            matn={(
              <Box>
                <Box component="h2" id="close-title" sx={{ m: 0, fontFamily: naskh, fontWeight: 700, fontSize: { xs: 30, md: 44 }, lineHeight: 1.5 }}>{t('close.title')}</Box>
                <Box component="p" sx={{ m: 0, mt: 1, fontSize: { xs: 17, md: 19 }, color: book.ink2 }}>{t('close.body')}</Box>
                <Box sx={{ mt: 4 }}><InkButton href="/login">{t('close.button')} <ArrowLeft size={17} aria-hidden /></InkButton></Box>
              </Box>
            )}
            hashiya={<Box component="p" sx={{ m: 0, fontSize: 14, lineHeight: 1.85, color: book.muted }}>{t('close.note')}</Box>}
          />
        </Box>
      </Box>

      <Box component="footer" sx={{ ...wrap, pb: 5 }}>
        <DoubleRule />
        <Box sx={{ pt: 2.5, display: 'flex', alignItems: 'center', gap: 1.25, fontSize: 13, color: book.muted }}>
          <Mark size={20} />
          {t('close.colophon', { tagline: brand.tagline })}
        </Box>
      </Box>
    </Box>
  );
}

function Mark({ size = 28 }: { size?: number }) {
  return (
    <Box component="span" aria-hidden sx={{ width: size, height: size, display: 'inline-grid', placeItems: 'center', border: `1.5px solid ${book.ink}`, borderRadius: '2px', fontSize: size * 0.5, fontWeight: 600, color: book.ink, flexShrink: 0 }}>
      {brandMark()}
    </Box>
  );
}

/** One quiet row: brand, the four chapters, sign-in; a blue hairline shows how far you have read. */
function TopBar() {
  const t = useT('showcase.nav');
  const progress = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.fromTo(progress.current, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.2 } });
  });
  return (
    <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 20, bgcolor: book.paper, borderBottom: `1px solid ${book.rule}` }}>
      <Box sx={{ ...wrap, display: 'flex', alignItems: 'center', gap: 3, height: 64 }}>
        <Box component={Link} href="/showcase" sx={{ display: 'flex', alignItems: 'center', gap: 1.25, color: book.ink, textDecoration: 'none', ...focusRing }}>
          <Mark />
          <Box component="span" sx={{ fontSize: 15.5, fontWeight: 600 }}>{brand.name}</Box>
        </Box>
        <Box component="nav" aria-label={brand.name} sx={{ display: { xs: 'none', md: 'flex' }, gap: 3, mx: 'auto' }}>
          {SECTIONS.map((k) => (
            <Box key={k} component="a" href={`#${k}`} sx={{ fontSize: 14, color: book.ink2, textDecoration: 'none', py: 1, '&:hover': { color: book.gloss }, ...focusRing }}>{t(k)}</Box>
          ))}
        </Box>
        <Box
          component={Link}
          href="/login"
          sx={{ marginInlineStart: { xs: 'auto', md: 0 }, fontSize: 14.5, fontWeight: 500, color: book.ink, textDecoration: 'underline', textUnderlineOffset: '5px', textDecorationThickness: '1px', py: 1, '&:hover': { textDecorationThickness: '2px' }, ...focusRing }}
        >
          {t('login')}
        </Box>
      </Box>
      <Box ref={progress} role="presentation" aria-label={t('progress')} sx={{ position: 'absolute', insetInline: 0, bottom: -1, height: 2, bgcolor: book.gloss, transformOrigin: 'right', transform: 'scaleX(0)' }} />
    </Box>
  );
}
