import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: 'public',
  // 127.0.0.1 + fixed port so the URL is predictable; strictPort fails loudly
  // instead of silently hopping to another port.
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  build: {
    outDir: 'dist',
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    // Two pages: the game, and the solo character viewer.
    rollupOptions: { input: { main: 'index.html', viewer: 'viewer.html' } },
  },
});
