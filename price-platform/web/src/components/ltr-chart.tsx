'use client';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import Box from '@mui/material/Box';
import { createTheme, ThemeProvider, useTheme, type SxProps, type Theme } from '@mui/material/styles';
import { useMemo, type ReactNode } from 'react';

// Charts read left-to-right (time runs left → right, numbers sit left of the axis), so they get
// their own LTR theme and an Emotion cache without the RTL stylis plugin. Wrapping in dir="ltr"
// alone is not enough: the chart still asks the theme for its direction and flips its labels.
const ltrCache = typeof document !== 'undefined' ? createCache({ key: 'muiltr', prepend: true }) : createCache({ key: 'muiltr' });

export function LtrChart({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  const outer = useTheme();
  const theme = useMemo(() => createTheme({ ...outer, direction: 'ltr' }), [outer]);
  return (
    <CacheProvider value={ltrCache}>
      <ThemeProvider theme={theme}>
        <Box dir="ltr" sx={sx}>{children}</Box>
      </ThemeProvider>
    </CacheProvider>
  );
}
