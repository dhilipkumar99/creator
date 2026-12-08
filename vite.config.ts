import { defineConfig } from 'vite';
// GitHub Pages serves this at /creator/
export default defineConfig({ base: '/creator/', build: { target: 'es2022', chunkSizeWarningLimit: 1600 } });
