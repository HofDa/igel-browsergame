/** Run against the production build with the same Playwright setup as mobile-controls.mjs. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { wx, wxy } from './worldLayout.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8225 }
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
  const state = () => page.evaluate(() => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    return [scene.gameState.night, scene.gameState.weightGrams, scene.journey.insulation];
  });
  // Isolate touch interactions and save transitions from travel time and moving hazards.
  const approach = async (x, y) => {
    await page.evaluate(([x, y]) => {
      window.__igelGame.scene.getScene('GameScene').hedgehog.setFootPosition(x, y);
    }, [x, y]);
    await page.waitForFunction(() => {
      const scene = window.__igelGame.scene.getScene('GameScene');
      return scene.modalLockRemaining <= 0 && scene.getInteractionAction() === 'nest';
    });
    await page.locator('.igel-btn-interact').tap();
  };

  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  await tap('Neues Spiel');
  await page.locator('.journey-bar').waitFor();
  await tap('Pause');
  await tap('Weiterspielen');
  for (const [x, y] of [[1328, 610], [2480, 520], [4032, 485], [5456, 548]].map(wxy)) {
    await approach(x, y);
    await tap('Bis zum Abend');
    await tap(/Nacht .* beginnen/);
  }
  assert.equal((await state())[0], 5);
  for (const [x, y] of [[6020, 460], [6110, 612], [6300, 415]].map(wxy)) {
    await approach(x, y);
    await page.waitForFunction(() => window.__igelGame.scene.getScene('GameScene').journey.carrying >= 0);
    await approach(wx(6208), 512);
    await page.waitForFunction(() => window.__igelGame.scene.getScene('GameScene').journey.carrying < 0);
  }
  assert.equal((await state())[2], 3);
  const hibernate = async () => {
    await approach(wx(6208), 512);
    await tap('Winterschlaf beginnen');
    await tap('Zur Bilanz');
  };
  await hibernate();
  await tap('Ab der Wurzelhöhle');
  assert.equal((await state())[0], 6);
  await page.evaluate(() => window.__igelGame.scene.getScene('GameScene').energySystem.setValues(100, 612));
  await hibernate();
  await page.getByText('Willkommen im Frühling!').waitFor();
  await tap('Hauptmenü');
  await page.reload();
  await tap('Frühlingsbilanz');
  await tap('Zur Bilanz');
  await tap('Neue Reise');
  await page.locator('.journey-bar').waitFor();
  assert.deepEqual(await state(), [1, 250, 0]);
  assert.deepEqual(errors, []);
  console.log('Touch journey passed, including winter retry, spring, reload and replay.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
