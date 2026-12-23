import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { firefoxBuild } from './tooling/firefox';

// Builds content.js as a single self-contained IIFE next to the main build output. This is the
// last build step, so it then copies dist to dist-firefox with a Firefox manifest.
export default defineConfig({
  publicDir: false,
  plugins: [firefoxBuild(import.meta.dirname)],
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/content/index.ts'),
      formats: ['iife'],
      name: 'visaPlannerContent',
      fileName: () => 'content.js',
    },
  },
});
