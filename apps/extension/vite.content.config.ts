import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Builds content.js as a single self-contained IIFE next to the main build output.
export default defineConfig({
  publicDir: false,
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
