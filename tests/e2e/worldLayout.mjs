/** Loads the game's own legacy→world x mapping, so e2e positions follow the journey layout. */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  // Own cache: with another config this would wipe the Phaser bundle of the running dev server.
  cacheDir: 'node_modules/.vite-tests',
  appType: 'custom',
  logLevel: 'silent'
});
const layout = await server.ssrLoadModule('/src/game/config/worldLayout.ts');
await server.close();

/** Legacy garden x → world x. */
export const wx = layout.wx;
/** [x, y] in legacy coordinates → world coordinates. */
export const wxy = ([x, y]) => [wx(x), y];
