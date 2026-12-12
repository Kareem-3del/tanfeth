import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The built UI is served by the Python server from booklet_lab/web. In dev, API calls go to that server.
export default defineConfig({
  plugins: [react()],
  build: { outDir: '../booklet_lab/web', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: { proxy: { '/api': 'http://localhost:8765', '/files': 'http://localhost:8765', '/preview': 'http://localhost:8765' } },
});
