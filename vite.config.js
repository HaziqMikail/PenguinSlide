import { defineConfig } from 'vite';

// Relative paths so the build works from any folder (GamePix serves it from its own path).
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 800 } });
