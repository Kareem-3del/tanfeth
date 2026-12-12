'use client';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import rtlPlugin from '@mui/stylis-plugin-rtl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { prefixer } from 'stylis';

import messages from '@/messages/ar.json';
import { theme } from '@/theme/theme';

/** MUI + Emotion for an RTL-first app (same wiring as Tanfeeth v3): write styles as if LTR, the plugin mirrors them. */
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } }));
  return (
    <AppRouterCacheProvider options={{ key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin] }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <NextIntlClientProvider locale="ar" messages={messages} timeZone="Asia/Riyadh">
          <QueryClientProvider client={client}>
            <MotionConfig reducedMotion="user">{children}</MotionConfig>
          </QueryClientProvider>
        </NextIntlClientProvider>
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
