/** Run against the production build with the same Playwright setup as mobile-controls.mjs. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { wx, wxy } from './worldLayout.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8235 }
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
  const progress = () => page.evaluate(() => {
    const { stories, moss } = window.__igelGame.scene.getScene('GameScene').gameState.missions;
    return [stories, moss];
  });
  // Unlock the route and isolate the five touch puzzles from the traversal test.
  await page.evaluate(() => window.__igelGame.scene.getScene('GameScene').gameState.missions.stage = 4);
  const positions = [[323,742], [1712,746], [2900,703], [4595,541], [5360,625]].map(wxy);
  for (const [i, [x, y]] of positions.entries()) {
    await page.evaluate(([x, y]) => {
      window.__igelGame.scene.getScene('GameScene').hedgehog.setFootPosition(x, y);
    }, [x, y]);
    await page.waitForFunction(() => {
      const scene = window.__igelGame.scene.getScene('GameScene');
      return scene.modalLockRemaining <= 0 && scene.getInteractionAction() === 'inspect';
    });
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.story-card').waitFor();

    // Fix the knock pattern and shuffle only for the duration of puzzle setup.
    await page.evaluate(() => { window.originalRandom = Math.random; Math.random = () => 0.999; });
    await tap('Helfen');
    await page.evaluate(() => { Math.random = window.originalRandom; });
    const cell = j => page.locator('.story-board button').nth(j).tap();
    if (i === 0) {
      await page.waitForFunction(() => !document.querySelector('.story-board button').disabled);
      for (let n = 0; n < 4; n++) await cell(2);
    }
    if (i === 1) {
      await cell(8);
      await page.getByText('Nur zum Nachbarstein springen.').waitFor();
      for (const j of [1,2,5,4,3,6,7,8]) await cell(j);
    }
    if (i === 2) {
      while (!(await page.getByRole('button', {name:'Moos sammeln'}).count())) {
        await page.locator('.story-board .lit').tap();
      }
    }
    if (i === 3) for (const j of [0,4,7]) await cell(j);
    if (i === 4) for (const j of [0,4,1,5,2,6,3,7]) await cell(j);
    await tap(i % 2 ? 'Käfer fressen' : 'Moos sammeln');
    assert.equal((await progress())[0], (1 << (i + 1)) - 1);
  }
  await page.reload();
  await tap('Weiter');
  await page.locator('.journey-bar').waitFor();
  assert.deepEqual(await progress(), [31, 21]);
  await tap('Notizen');
  await page.getByText('Begegnungen · 5/5').waitFor();
  assert.deepEqual(errors, []);
  console.log('All five garden stories passed, including rewards and saved progress.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
