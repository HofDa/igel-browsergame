import { worldEditor } from './worldEditor.mjs';
import { voiceTakes } from './voiceTakes.mjs';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [voiceTakes, worldEditor],
  base: './',
  build: {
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
  },
  server: {
    // Keep Vite's default exclusions and keep private recordings off the LAN.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/voice-takes/**'] },
    watch: { ignored: ['**/public/created/**'] },
    host: true,
    port: 8080
  }
});
