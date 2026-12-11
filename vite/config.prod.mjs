import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  logLevel: 'warning',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) {
            return 'phaser';
          }
          return undefined;
        }
      }
    }
  }
});
