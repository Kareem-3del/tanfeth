import type { Metadata } from 'next';
import { Amiri, IBM_Plex_Sans_Arabic, IBM_Plex_Mono } from 'next/font/google';

import { brand } from '@/config/brand';
import { Providers } from '@/components/providers';
import './globals.css';

const plex = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['300', '400', '500', '600', '700'], variable: '--font-plex' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono' });
// Naskh display for the public page: a revival of the Bulaq press face (see docs/ART-DIRECTION.md).
const naskh = Amiri({ subsets: ['arabic'], weight: ['400', '700'], variable: '--font-naskh', display: 'swap' });

export const metadata: Metadata = {
  title: brand.name,
  description: brand.tagline,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${plex.variable} ${plexMono.variable} ${naskh.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
