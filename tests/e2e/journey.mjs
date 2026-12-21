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
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const tap = name => page.getByRole('button', { name }).first().tap();
  const state = () => page.evaluate(() => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    return [scene.gameState.night, scene.gameState.weightGrams, scene.journey.insulation];
  });
  // Check real hit targets before Playwright has a chance to scroll them into view for us.
  const checkCard = async (type, expectedButtons = type === 'night_transition' ? 1 : 2) => {
    const card = page.locator(`article[data-modal="${type}"]`);
    await card.locator('footer').waitFor();
    for (const [width, height] of [[320, 568], [568, 320], [740, 300], [390, 844]]) {
      await page.setViewportSize({ width, height });
      const { count, blocked } = await card.evaluate(article => {
        const bounds = article.getBoundingClientRect();
        const blocked = [...article.querySelectorAll('footer button, select, h3')].filter(el => {
          const r = el.getBoundingClientRect();
          return r.top < bounds.top || r.bottom > bounds.bottom || r.left < bounds.left || r.right > bounds.right ||
            (!el.matches('h3') && r.height < 44) ||
            !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }).map(el => el.textContent);
        return { count: article.querySelectorAll('footer button').length, blocked };
      });
      assert.equal(count, expectedButtons);
      assert.deepEqual(blocked, [], `${type} at ${width}×${height}`);
    }
  };
  // Isolate touch interactions and save transitions from travel time and moving hazards.
  const approach = async (x, y, label) => {
    await page.evaluate(([x, y]) => {
      window.__igelGame.scene.getScene('GameScene').hedgehog.setFootPosition(x, y);
    }, [x, y]);
    await page.waitForFunction(() => {
      const scene = window.__igelGame.scene.getScene('GameScene');
      return scene.modalLockRemaining <= 0;
    });
    await page.locator('.igel-btn-interact.is-ready').getByText(label, { exact: true }).waitFor();
    await page.getByRole('button', { name: label, exact: true }).tap();
  };

  await page.goto(server.resolvedUrls.local[0] + '?mode=classic&touch=qa');
  await tap('Neues Spiel');
  await page.locator('.journey-bar').waitFor();
  await tap('Pause');
  await tap('Weiterspielen');
  await page.evaluate(() => {
    window.__igelGame.scene.getScene('GameScene').openModal({
      type: 'fox_caught', energyPenalty: 25, weightPenaltyGrams: 15
    });
  });
  await checkCard('fox_caught', 1);
  await tap('Weiter');
  const stops = ['shelter_deadwood_pile', 'shelter_shed_hollow', 'shelter_hedgehog_house',
    'shelter_roots', 'shelter_windthrow', 'shelter_tappeiner_wall'];
  for (const [index, id] of stops.entries()) {
    const shelter = await page.evaluate(id =>
      window.__igelGame.scene.getScene('GameScene').shelterSystem.getShelterById(id), id);
    assert.equal(shelter.id, id);
    await approach(shelter.x, shelter.y + 36, 'Schlafplatz');
    if (index === 0) await checkCard('shelter');
    await tap('Bis zum Abend');
    if (index === 0) await checkCard('night_transition');
    await tap(/Nacht .* beginnen/);
  }
  assert.equal((await state())[0], stops.length + 1);
  for (const [x, y] of [[6020, 460], [6110, 612], [6300, 415]].map(wxy)) {
    await approach(x, y, 'Aufheben');
    await page.waitForFunction(() => window.__igelGame.scene.getScene('GameScene').journey.carrying >= 0);
    await approach(wx(6208), 512, 'Ablegen');
    await page.waitForFunction(() => window.__igelGame.scene.getScene('GameScene').journey.carrying < 0);
  }
  assert.equal((await state())[2], 3);
  const hibernate = async firstSnow => {
    await approach(wx(6208), 512, 'Schlafen');
    if (firstSnow) {
      const idle = page.locator('.igel-btn-interact[aria-disabled=true]');
      await idle.waitFor({ timeout: 4000 });
      const box = await idle.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await tap('Pause');
      assert.ok(await page.evaluate(() => {
        const scene = window.__igelGame.scene.getScene('GameScene');
        return scene.snowfall && scene.tweens.paused;
      }), 'the second tap must not skip the first snow and the animation pauses with the game');
      await tap('Weiterspielen');
    }
    await checkCard('winter');
    await tap('Winterschlaf beginnen');
    if (firstSnow) await checkCard('spring', 1);
    await tap('Zur Bilanz');
    await checkCard('spring');
  };
  await hibernate(true);
  await tap('Noch eine Nacht Futter suchen');
  assert.equal((await state())[0], stops.length + 2);
  await page.evaluate(() => window.__igelGame.scene.getScene('GameScene').energySystem.setValues(100, 612));
  await hibernate(false);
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
