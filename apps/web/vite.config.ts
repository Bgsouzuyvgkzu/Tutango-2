import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
const voiceAssets = {
  name: 'tutango-local-runtime-assets',
  configureServer(server: import('vite').ViteDevServer) {
    server.middlewares.use(async (request,response,next) => {
      // ONNX dynamically imports its generated runtime. Serve that asset intact:
      // Vite must not analyze/rewrite the generated Emscripten module as app source.
      const path=(request.url??'').split('?')[0];
      if(!/^\/voice-assets\/(?:(?:transformers|vad)\/ort-[a-z0-9.-]+\.mjs|espeak-ng\/espeak-ng\.js)$/.test(path))return next();
      try{const bytes=await readFile(fileURLToPath(new URL('./public'+path,import.meta.url)));response.setHeader('Content-Type','text/javascript');response.end(bytes);}catch{next();}
    });
  },
};
export default defineConfig(({mode}) => {
const env = loadEnv(mode, '../..', '');
return {
  plugins: [voiceAssets, react()], envDir: '../..',
  resolve: { alias: { '@tutango/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)), phonemizer:fileURLToPath(new URL('./src/whiteboard/phonemizer-runtime.ts',import.meta.url)) } },
  worker: { format: 'es' },
  server: {
    // Browser QA writes captures and reports while another worker may hold an
    // unlocked in-memory vault. Generated evidence must never trigger an HMR
    // document reload that discards that deliberately non-persistent key.
    watch: { ignored: ['**/.local/**', '**/test-results/**', '**/outputs/**'] },
    // Vite's dependency optimizer may request a full reload as parallel journeys
    // discover modules. Playwright owns this server and never needs hot updates.
    hmr: process.env.TUTANGO_E2E === 'true' ? false : undefined,
    proxy: { '/api': { target: `http://127.0.0.1:${process.env.PORT || env.PORT || 8787}`, changeOrigin: false } },
  },
  build: { sourcemap: false, chunkSizeWarningLimit: 650 },
}; });
