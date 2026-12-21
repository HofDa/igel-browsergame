import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const phaserSlim = fileURLToPath(new URL('../src/game/phaserSlim.cjs', import.meta.url));
const phaserSrc = fileURLToPath(new URL('../node_modules/phaser/src/', import.meta.url));

export default defineConfig({
  base: './',
  logLevel: 'warning',
  define: {
    'typeof CANVAS_RENDERER': 'true',
    'typeof WEBGL_RENDERER': 'true',
    'typeof WEBGL_DEBUG': 'false',
    'typeof FEATURE_SOUND': 'false',
    'typeof EXPERIMENTAL': 'false',
    'typeof PLUGIN_CAMERA3D': 'false',
    'typeof PLUGIN_FBINSTANT': 'false'
  },
  resolve: {
    alias: [
      { find: /^phaser$/, replacement: phaserSlim },
      { find: /^phaser\/src\//, replacement: phaserSrc }
    ]
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser') || id.includes('phaserSlim.cjs')) {
            return 'phaser';
          }
          if (id.includes('/world/PixelPen.ts')) {
            return 'pixel-pen';
          }
          if (id.includes('/config/worldLayout.ts')) {
            return 'world-layout';
          }
          return undefined;
        }
      }
    }
  }
});
