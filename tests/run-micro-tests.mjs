import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent'
});

try {
  await server.ssrLoadModule('/tests/wildlifeMicroEvents.test.ts');
} finally {
  await server.close();
}
