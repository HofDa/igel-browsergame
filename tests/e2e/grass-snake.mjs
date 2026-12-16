/** Run against the production build with the same Playwright setup as mobile-controls.mjs. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { wx, wxy } from './worldLayout.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8273 }
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const tap = name => page.getByRole('button', { name }).first().tap();

  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  await tap('Neues Spiel');
  await page.locator('.journey-bar').waitFor();
  const sighting = await page.evaluate(([westX, bankX]) => {
    const game = window.__igelGame;
    const g = game.scene.getScene('GameScene');
    let time = game.loop.now;
    const advance = n => {
      for (let i = 0; i < n; i++) game.headlessStep(time += 1000 / 60, 1000 / 60);
    };
    // Unlock the route to the pond before placing the hedgehog on its west bank.
    g.gameState.missions.stage = 2;
    g.hedgehog.setFootPosition(westX, 730);
    advance(40);
    const art = g.microEventRenderer.grassSnake;
    if (!art?.image.visible) throw Error('Ringelnatter fehlt am Teich');
    const start = art.lastFrame;
    g.hedgehog.setFootPosition(bankX, 730);
    advance(120);
    const moved = start < 0 && art.lastFrame > 0 && art.image.visible;
    advance(610);
    return { moved, hidden: !art.image.visible, noted: g.gameState.discoveredNotes.includes('note_grass_snake') };
  }, [wx(2850), wx(2915)]);
  assert.deepEqual(sighting, { moved: true, hidden: true, noted: true });
  await page.reload();
  await tap('Weiter');
  await page.locator('.journey-bar').waitFor();
  assert.ok(await page.evaluate(() =>
    window.__igelGame.scene.getScene('GameScene').gameState.discoveredNotes.includes('note_grass_snake')));
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
