import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  devIndicators: false,
  // The API lives on its own origin in production; locally /api is proxied to it.
  async rewrites() {
    const api = process.env.API_ORIGIN ?? 'http://localhost:3300';
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }];
  },
};

export default config;
