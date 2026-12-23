// Smartphone UX verification: start screen fit across phone sizes, touch NPC talk/read, safe comic bubbles & mobile editor.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await createServer({
  configFile: 'vite/config.dev.mjs',
  cacheDir: 'node_modules/.vite-mobile-ux',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 8298, hmr: false, watch: null }
});
await server.listen();

const url = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });

  // 1. Start screen fits cleanly on both small/standard portrait & landscape phones.
  for (const [label, width, height] of [
    ['Android small portrait', 360, 740],
    ['iPhone 14 portrait', 390, 844],
    ['iPhone SE landscape', 667, 375],
    ['iPhone 14 landscape', 844, 390]
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    for (const name of ['Neues Spiel', 'Welt gestalten', 'Testgärten']) {
      const btn = page.getByRole('button', { name });
      await btn.waitFor({ state: 'visible' });
      const box = await btn.boundingBox();
      assert.ok(box, `${label}: ${name} has box`);
      assert.ok(
        box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1,
        `${label}: ${name} inside viewport (${JSON.stringify(box)})`
      );
    }
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowX <= 1, `${label}: no horizontal overflow (${overflowX})`);
    assert.deepEqual(errors, [], `${label}: no page errors`);
    await context.close();
  }
  console.log('  ok    start screen fits all 4 phone viewports');

  // 2. Portrait smartphone gameplay: talk to Katzy Perry & read notice board via mobile Interact medallion, safe comic bubbles.
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url + '?mode=classic&touch=qa');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole('button', { name: 'Neues Spiel' }).tap();
    await page.waitForFunction(
      () => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog
    );

    const step = (code) => page.evaluate(src => {
      const scene = window.__igelGame.scene.getScene('GameScene');
      const game = scene.game;
      let time = game.loop.now;
      const tick = (n = 6) => {
        for (let i = 0; i < n; i++) { time += 1000 / 60; game.headlessStep(time, 1000 / 60); }
      };
      return new Function('scene', 'tick', src)(scene, tick);
    }, code);

    // Move next to Katzy Perry (stage 1) and verify the mobile Interact medallion lights up as "Sprechen".
    await step(`
      scene.encounters.stop();
      scene.sceneQueue.length = 0;
      scene.gameState.missions.stage = 1;
      const cat = scene.encounters.availableInteractables().find(p => p.asset === 'cat');
      scene.hedgehog.setFootPosition(cat.x - 36, cat.y + 8);
      scene.cameras.main.centerOn(cat.x - 18, cat.y);
      tick(8);
    `);

    await page.waitForFunction(() => document.querySelector('.igel-btn-interact.is-ready .igel-touch-btn-label')?.textContent === 'Sprechen');
    // Desktop [F] hint pill must stay hidden on touch screens.
    assert.equal(await page.locator('.encounter-hint').isVisible(), false, 'desktop [F] hint hidden on touch');

    await page.locator('.igel-btn-interact').tap();
    await page.waitForFunction(() => {
      const el = document.querySelector('.encounter-caption');
      return el && !el.hidden;
    });

    const bubbleCheck = await page.evaluate(() => {
      const bubble = document.querySelector('.encounter-caption').getBoundingClientRect();
      const cluster = document.querySelector('.igel-action-cluster').getBoundingClientRect();
      const next = document.querySelector('.encounter-caption .comic-next').getBoundingClientRect();
      return { bubble, cluster, nextHeight: next.height, nextWidth: next.width, vw: window.innerWidth, vh: window.innerHeight };
    });
    assert.ok(bubbleCheck.bubble.left >= 0 && bubbleCheck.bubble.right <= bubbleCheck.vw + 1, 'bubble fits horizontally on 390px phone');
    assert.ok(bubbleCheck.bubble.bottom <= bubbleCheck.cluster.top + 2, 'portrait bubble clears bottom touch buttons');
    assert.ok(bubbleCheck.nextHeight >= 30 && bubbleCheck.nextWidth >= 30, `touch comic control is thumb-sized (${bubbleCheck.nextWidth}x${bubbleCheck.nextHeight})`);

    // Move to the Lindenwiese notice board and verify the Interact medallion switches to "Lesen".
    await step(`
      scene.encounters.stop();
      scene.sceneQueue.length = 0;
      const sign = scene.encounters.availableInteractables().find(p => p.asset === 'notice-board');
      scene.hedgehog.setFootPosition(sign.x, sign.y + 24);
      tick(8);
    `);
    await page.waitForFunction(() => document.querySelector('.igel-btn-interact.is-ready .igel-touch-btn-label')?.textContent === 'Lesen');
    await page.locator('.igel-btn-interact').tap();
    await page.waitForFunction(() => document.querySelector('.encounter-caption')?.textContent.includes('Lindenwiese'));

    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('  ok    mobile talk ("Sprechen"), read ("Lesen"), thumb controls & portrait safe bubble bounds');

  // 3. Smartphone World Editor opens cleanly from Start screen in both portrait & landscape.
  for (const [label, width, height] of [
    ['Editor portrait', 390, 844],
    ['Editor landscape', 844, 390]
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    await page.getByRole('button', { name: 'Welt gestalten' }).tap();
    await page.waitForSelector('#we-grid button');
    const editorBox = await page.locator('.world-editor').boundingBox();
    const canvasBox = await page.locator('#game-container canvas').boundingBox();
    assert.ok(editorBox && canvasBox, `${label}: editor and canvas visible`);
    assert.ok(canvasBox.width >= 200 && canvasBox.height >= 140, `${label}: canvas has usable area`);
    assert.ok(editorBox.x + editorBox.width <= width + 1 && editorBox.y + editorBox.height <= height + 1, `${label}: editor fits inside viewport`);
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('  ok    mobile World Editor fits cleanly in portrait & landscape');

  console.log('All smartphone UX e2e tests passed.');
} finally {
  await browser?.close();
  await server.close();
}
