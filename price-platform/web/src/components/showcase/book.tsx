'use client';
import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';
import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * «المتن والشرح» — the public page is set like an annotated book (docs/ART-DIRECTION.md).
 * Two inks: black states, blue explains. Red/green only for price movement in data.
 */
export const book = {
  paper: '#f4f1ea',
  ink: '#171612',
  ink2: '#3b3831',
  muted: '#6b675e',
  faint: '#8d887c',
  rule: '#cfc8b8',
  gloss: '#24439a',
  rise: '#a8321f',
  fall: '#1f6b45',
  onDark: '#f4f1ea',
  onDarkMuted: '#a39d90',
} as const;

export const naskh = 'var(--font-naskh), "Amiri", serif';
export const mono = '"Saudi Riyal", var(--font-plex-mono), var(--font-plex), ui-monospace, monospace';

export const focusRing = { '&:focus-visible': { outline: `2px solid ${book.gloss}`, outlineOffset: 3 } } as const;

/** Page measure: 1200px max, fluid outer margin. */
export const wrap = { mx: 'auto', maxWidth: 1200, px: 'clamp(20px, 5vw, 72px)', boxSizing: 'content-box' } as const;

/**
 * The manuscript grid. Desktop: 12 columns; matn = columns 1–8 (from the right),
 * hashiya = 9–12 with the ruled channel as its start border. Tablet keeps the two
 * columns; phones stack the hashiya under the matn.
 */
export function Spread({ matn, hashiya, sx, align = 'start' }: { matn: ReactNode; hashiya?: ReactNode; sx?: SxProps<Theme>; align?: 'start' | 'stretch' }) {
  return (
    <Box sx={[{ display: 'grid', gridTemplateColumns: { sm: 'repeat(12, minmax(0, 1fr))' }, columnGap: 3, rowGap: 5, alignItems: align }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Box sx={{ gridColumn: { sm: '1 / 8', md: '1 / 9' }, minWidth: 0, alignSelf: 'stretch' }}>{matn}</Box>
      {hashiya && (
        <Box
          component="aside"
          sx={{
            gridColumn: { sm: '8 / 13', md: '9 / 13' }, minWidth: 0,
            borderInlineStart: { sm: `1px solid ${book.rule}` }, paddingInlineStart: { sm: 3 },
            borderTop: { xs: `1px solid ${book.rule}`, sm: 'none' }, pt: { xs: 3, sm: 0 },
          }}
        >
          {hashiya}
        </Box>
      )}
    </Box>
  );
}

/** «الجدول»: the ruled double line of manuscripts — the page's only ornament. */
export function DoubleRule({ sx }: { sx?: SxProps<Theme> }) {
  return <Box role="presentation" sx={[{ height: '5px', borderTop: `1px solid ${book.ink}`, borderBottom: `1px solid ${book.ink}` }, ...(Array.isArray(sx) ? sx : [sx])]} />;
}

export function SectionTitle({ id, n, title, lead, dark = false }: { id: string; n: number; title: string; lead?: string; dark?: boolean }) {
  return (
    <Box sx={{ mb: { xs: 4, md: 6 }, display: 'grid', gridTemplateColumns: { sm: 'repeat(12, minmax(0, 1fr))' }, columnGap: 3 }}>
      <Box sx={{ gridColumn: { sm: '1 / 9' } }}>
        <Box component="h2" id={`${id}-title`} sx={{ m: 0, fontFamily: naskh, fontWeight: 700, fontSize: { xs: 30, md: 44 }, lineHeight: 1.5, color: dark ? book.onDark : book.ink }}>
          <Box component="span" sx={{ fontFamily: mono, fontWeight: 400, fontSize: { xs: 15, md: 17 }, color: dark ? book.onDarkMuted : book.muted, marginInlineEnd: 2, verticalAlign: 'middle' }}>{n}</Box>
          {title}
        </Box>
        {lead && <Box component="p" sx={{ m: 0, mt: 1, fontSize: 16, lineHeight: 1.8, color: dark ? book.onDarkMuted : book.muted }}>{lead}</Box>}
      </Box>
    </Box>
  );
}

/** Primary action: a square ink block. Secondary actions are blue underlined links. */
export function InkButton({ href, children, dark = false }: { href: string; children: ReactNode; dark?: boolean }) {
  return (
    <Box
      component={Link}
      href={href}
      sx={{
        display: 'inline-flex', alignItems: 'center', gap: 1.25, minHeight: 48, px: 3, borderRadius: '2px', textDecoration: 'none', fontSize: 15.5, fontWeight: 500,
        bgcolor: dark ? book.onDark : book.ink, color: dark ? book.ink : book.onDark, transition: 'background-color .2s ease',
        '&:hover': { bgcolor: dark ? '#ffffff' : book.ink2 },
        '& svg': { transition: 'transform .2s ease' }, '&:hover svg': { transform: 'translateX(-4px)' },
        ...focusRing,
      }}
    >
      {children}
    </Box>
  );
}

export function GlossLink({ href, children, sx }: { href: string; children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box
      component="a"
      href={href}
      sx={[{
        color: book.gloss, fontSize: 15.5, textDecoration: 'underline', textDecorationThickness: '1px', textUnderlineOffset: '5px',
        '&:hover': { textDecorationThickness: '2px' }, ...focusRing,
      }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {children}
    </Box>
  );
}
