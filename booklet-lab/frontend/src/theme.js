import { createTheme } from '@mui/material/styles';

/* Design tokens.
   Concept: an instrument panel. Calm neutral surfaces separated by hairlines (no shadows), one green accent
   for the interface, colour reserved for data and state, monospaced tabular figures for every number. */
export const MONO = "ui-monospace, 'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace";

const ink = { primary: '#e6ebe9', secondary: '#93a19c', disabled: '#5b6763' };
const line = 'rgba(255,255,255,0.08)';

export const theme = createTheme({
  spacing: 8,
  palette: {
    mode: 'dark',
    primary: { main: '#3ecf8e', contrastText: '#04130c' },
    secondary: { main: '#6aa9f4' },
    success: { main: '#35b56b' },
    warning: { main: '#f0a92b' },
    error: { main: '#e5534b' },
    background: { default: '#0b0f0e', paper: '#111615' },
    divider: line,
    text: ink,
    // surfaces beyond default/paper
    surface: { sunken: '#0d1211', raised: '#161c1a', track: 'rgba(255,255,255,0.05)' },
    // categorical data colours, fixed order (checked for colour-vision deficiency on the dark surface)
    data: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181'],
    // state colours for verdicts and pipeline nodes
    state: { done: '#35b56b', running: '#f0a92b', error: '#e5534b', idle: '#5b6763', off: '#39423f' },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: 13,
    h4: { fontSize: '1.75rem', fontWeight: 650, letterSpacing: '-0.02em', lineHeight: 1.2 },
    h5: { fontSize: '1.25rem', fontWeight: 650, letterSpacing: '-0.015em', lineHeight: 1.3 },
    h6: { fontSize: '1rem', fontWeight: 650, letterSpacing: '-0.01em', lineHeight: 1.35 },
    subtitle1: { fontSize: '0.9rem', fontWeight: 600, lineHeight: 1.4 },
    subtitle2: { fontSize: '0.82rem', fontWeight: 600, lineHeight: 1.4 },
    body1: { fontSize: '0.9rem', lineHeight: 1.55 },
    body2: { fontSize: '0.82rem', lineHeight: 1.55 },
    caption: { fontSize: '0.74rem', lineHeight: 1.5 },
    overline: { fontSize: '0.66rem', letterSpacing: '0.08em', lineHeight: 1.6, fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { body: { fontVariantNumeric: 'tabular-nums' }, '::selection': { background: 'rgba(62,207,142,0.3)' } } },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' }, outlined: { borderColor: line } } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 6 }, sizeSmall: { paddingInline: 12 } } },
    MuiButtonBase: { styleOverrides: { root: { '&.Mui-focusVisible': { outline: '2px solid #3ecf8e', outlineOffset: 2 } } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, borderRadius: 6 }, sizeSmall: { height: 22, fontSize: '0.7rem' } } },
    MuiTableCell: { styleOverrides: { root: { borderColor: line, paddingBlock: 8 }, head: { color: ink.secondary, fontWeight: 600, fontSize: '0.74rem', background: '#111615' } } },
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: 12, whiteSpace: 'pre-line', background: '#1d2523', border: `1px solid ${line}` }, arrow: { color: '#1d2523' } } },
    MuiLinearProgress: { styleOverrides: { root: { backgroundColor: 'rgba(255,255,255,0.06)' } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 40, paddingInline: 16 } } },
    MuiTabs: { styleOverrides: { root: { minHeight: 40 } } },
    MuiListItemButton: { styleOverrides: { root: { '&.Mui-selected': { backgroundColor: 'rgba(62,207,142,0.10)' }, '&.Mui-selected:hover': { backgroundColor: 'rgba(62,207,142,0.14)' } } } },
  },
});
