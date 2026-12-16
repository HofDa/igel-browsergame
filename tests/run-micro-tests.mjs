import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  // Own cache: sharing node_modules/.vite with the running dev server breaks its Phaser bundle.
  cacheDir: 'node_modules/.vite-tests',
  appType: 'custom',
  logLevel: 'silent'
});

try {
  await server.ssrLoadModule('/tests/wildlifeMicroEvents.test.ts');
} finally {
  await server.close();
}
