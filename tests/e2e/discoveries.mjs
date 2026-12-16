/** Run against the production build with the same Playwright setup as mobile-controls.mjs. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { wx, wxy } from './worldLayout.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8251 }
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

  page.setDefaultTimeout(75000);
  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  await tap('Neues Spiel');
  await page.locator('.journey-bar').waitFor();
  await tap('Notizen');
  await page.locator('.name-picker select').selectOption({label:'Lotti'});
  await tap('Zurück ins Spiel');

  // Travel between scenes instantly, but discover each trail with the actual touch control.
  for (const [i, position] of [[660,643],[2050,670],[2800,840],[3950,642],[5860,580]].map(wxy).entries()) {
    await page.evaluate(([stage, [x, y]]) => {
      const g = window.__igelGame.scene.getScene('GameScene');
      g.gameState.missions.stage = stage;
      g.hedgehog.setFootPosition(x,y);
    }, [i, position]);
    await page.waitForFunction(() => window.__igelGame.scene.getScene("GameScene").hedgehog.canSniff());
    await page.locator('.igel-btn-sense').tap();
    await page.waitForFunction(bit => {
      const g = window.__igelGame.scene.getScene('GameScene');
      return Boolean(g.gameState.missions.trails & bit);
    }, 1 << i, {timeout:10000});
    console.log("Found trail", i + 1);
  }
  await page.reload();
  await tap('Weiter');
  await page.locator('.journey-bar').waitFor();
  assert.deepEqual(await page.evaluate(() => {
    const g = window.__igelGame.scene.getScene('GameScene');
    return [g.journey.name, g.gameState.missions.trails];
  }), ['Lotti',31]);

  await page.evaluate((x) => {
    const g = window.__igelGame.scene.getScene('GameScene');
    g.hedgehog.setFootPosition(x,685);
    g.journey.line = undefined;
    g.storyManager.forceStart('marten_chicken_coop');
  }, wx(2780));
  await page.locator('.igel-btn-sense').tap();
  const inset = page.locator('.coop-shot');
  await inset.waitFor({timeout:15000});
  assert.match(await inset.textContent(), /Steinmarder|Klappe|Hühner/);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/coop.png'});
  await page.evaluate(() => {
    const g = window.__igelGame.scene.getScene('GameScene');
    g.watchSeconds = 0;
  });
  await inset.waitFor({state:'hidden'});
  await page.evaluate(() => {
    const g = window.__igelGame.scene.getScene('GameScene');
    g.gameState.missions.stories = 31;
    g.energySystem.setValues(100,612);
    g.handleModalAction({type:'hibernate'});
  });
  await tap('Zur Bilanz');
  await page.locator('.epilogue').waitFor();
  assert.match(await page.locator('.epilogue').textContent(), /Toni/);
  assert.match(await page.locator('.epilogue').textContent(), /Teich/);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/reunion.png'});
  assert.deepEqual(errors, []);
  console.log('Five discoveries, name persistence, coop camera and spring reunion passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
