'use client';
import { createTheme } from '@mui/material/styles';

/**
 * Identity "Ledger Mono": a quiet grey page, flat white cards with hairline borders, black
 * as the only accent, and big figures set in a monospace face. Colour is reserved for
 * meaning: up = cost (red), down = saving (green), and one fixed hue per series/segment.
 *
 * Key names are stable (pages read `tokens.brass` etc.); `brass*` is now the neutral accent.
 */
export const tokens = {
  paper: '#f2f2f0',
  surface: '#ffffff',
  sunken: '#f4f4f2',
  line: '#e7e7e4',
  lineStrong: '#d6d6d2',
  ink: '#111111',
  ink2: '#2f2f2d',
  muted: '#76766f',
  faint: '#a4a49e',
  brass: '#111111',
  brassStrong: '#000000',
  brassSoft: '#efefec',
  cyan: '#14b8a6',
  amber: '#eab308',
  up: '#e5484d',
  upSoft: '#fde9e9',
  down: '#16a34a',
  downSoft: '#e3f5e8',
  warn: '#d97706',
  warnSoft: '#fdf1de',
  night: '#0f0f0f',
  night2: '#1a1a1a',
  nightLine: 'rgba(255,255,255,.08)',
};

/** Fixed hues for segments, in order — the multi-colour bar and per-row dots share them. */
// Validated with the data-viz palette checker (CVD + normal-vision separation pass in both modes).
// Light-mode contrast is below 3:1 for some slots, so every chart that uses them also carries labels.
export const SEG = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
/** The same slots stepped for the dark surface (#141414–#191919). */
export const SEG_DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'];

export const gradient = {
  brand: 'linear-gradient(160deg, #2b2b2b 0%, #111111 100%)',
  night: 'radial-gradient(900px 420px at 80% -10%, rgba(255,255,255,.07), transparent 60%), #0f0f0f',
};

export const shadow = {
  card: 'none',
  lift: '0 12px 28px -16px rgb(0 0 0 / .22), 0 1px 3px rgb(0 0 0 / .05)',
  glow: '0 8px 22px -10px rgb(0 0 0 / .45)',
};

export const KIND_COLOR = { contract: '#111111', offer: '#257de0', estimate: '#f2a600' } as const;

const font = '"Saudi Riyal", var(--font-plex), "IBM Plex Sans Arabic", system-ui, sans-serif';

export const theme = createTheme({
  direction: 'rtl',
  palette: {
    primary: { main: tokens.ink, contrastText: '#fff' },
    secondary: { main: tokens.brass, contrastText: '#fff' },
    background: { default: tokens.paper, paper: tokens.surface },
    text: { primary: tokens.ink, secondary: tokens.muted, disabled: tokens.faint },
    divider: tokens.line,
    error: { main: tokens.up },
    success: { main: tokens.down },
    warning: { main: tokens.warn },
    info: { main: '#3b82f6' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: font,
    fontSize: 14,
    h1: { fontSize: 28, fontWeight: 500, lineHeight: 1.25, letterSpacing: '-0.02em' },
    h2: { fontSize: 14, fontWeight: 500, color: '#76766f' },
    h3: { fontSize: 14, fontWeight: 600 },
    body1: { fontSize: 14, lineHeight: 1.65 },
    body2: { fontSize: 13, lineHeight: 1.6 },
    caption: { fontSize: 12, lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 500 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          fontFeatureSettings: '"tnum" 1',
          WebkitFontSmoothing: 'antialiased',
        },
        '::selection': { background: tokens.brassSoft },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, transition: 'transform .15s ease, box-shadow .2s ease, background-color .2s ease', '&:active': { transform: 'scale(.98)' } },
        contained: { '&.MuiButton-colorPrimary:hover': { background: tokens.ink2, boxShadow: shadow.lift } },
        outlined: { borderColor: tokens.line, background: tokens.surface, borderRadius: 99, '&:hover': { borderColor: tokens.lineStrong, background: tokens.sunken } },
        sizeLarge: { paddingBlock: 10 },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { outlined: { borderColor: tokens.line, boxShadow: shadow.card } },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: tokens.line, fontSize: 12.5, padding: '11px 16px' },
        head: { color: tokens.muted, fontWeight: 400, fontSize: 12, background: 'transparent' },
      },
    },
    MuiTableRow: { styleOverrides: { hover: { transition: 'background-color .15s ease', '&:hover': { backgroundColor: `${tokens.sunken} !important` } } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500, borderRadius: 99 } } },
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiSelect: { defaultProps: { size: 'small' } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          background: tokens.surface,
          borderRadius: 10,
          transition: 'box-shadow .2s ease',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: tokens.lineStrong },
          '&.Mui-focused': { boxShadow: '0 0 0 3px rgba(17,17,17,.08)' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: tokens.brass, borderWidth: 1 },
        },
      },
    },
    MuiToggleButton: { styleOverrides: { root: { '&.Mui-selected': { background: tokens.ink, color: '#fff', '&:hover': { background: tokens.ink2 } } } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', minHeight: 40 } } },
    MuiTabs: { styleOverrides: { root: { minHeight: 40 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 12 } } },
  },
});
