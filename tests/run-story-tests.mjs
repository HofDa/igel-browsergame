import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent'
});

try {
  await server.ssrLoadModule(process.argv[2] ?? '/tests/wildlifeStoryEvents.test.ts');
} finally {
  await server.close();
}
