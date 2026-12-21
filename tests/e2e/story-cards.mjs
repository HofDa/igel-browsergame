// The five garden puzzles on phones: the whole board in view without scrolling, buttons big enough, and nothing that moves away from under the thumb.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await createServer({
  configFile: 'vite/config.dev.mjs',
  cacheDir: 'node_modules/.vite-story-cards',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 8299, hmr: false, watch: null }
});
await server.listen();

let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  await page.getByRole('button', { name: 'Neues Spiel' }).tap({ timeout: 60_000 });
  await page.locator('.journey-bar').waitFor({ timeout: 60_000 });
  await page.evaluate(() => {
    const g = window.__igelGame.scene.getScene('GameScene');
    g.encounters.stop();
    g.sceneQueue.length = 0;
  });

  for (let puzzle = 0; puzzle < 5; puzzle++) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(index => {
      const g = window.__igelGame.scene.getScene('GameScene');
      g.openModal({ type: 'story', answered: 0, trails: 0, index, portrait: g.journey.portrait(index) });
    }, puzzle);
    for (const [width, height] of [[320, 568], [568, 320]]) {
      await page.setViewportSize({ width, height });
      const intro = await page.locator('.story-card').evaluate(card => {
        const bounds = card.getBoundingClientRect();
        const actions = card.querySelector('.story-actions');
        const buttons = [...actions.querySelectorAll('button')];
        const positions = () => buttons.map(button => {
          const r = button.getBoundingClientRect();
          return r.width >= 44 && r.height >= 44 && r.left >= bounds.left && r.right <= bounds.right &&
            r.top >= bounds.top && r.bottom <= bounds.bottom && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button
              ? Math.round(r.top) : null;
        });
        card.scrollTop = 0;
        const start = positions();
        card.scrollTop = card.scrollHeight;
        const end = positions();
        const readable = card.querySelector('.story-beat:last-child').getBoundingClientRect().bottom <= actions.getBoundingClientRect().top + 1;
        card.scrollTop = 0;
        return { start, end, readable };
      });
      const where = `intro ${puzzle + 1} at ${width}×${height}`;
      assert.ok(intro.start.length === 2 && !intro.start.includes(null), `${where}: both actions must be tappable immediately`);
      assert.deepEqual(intro.end, intro.start, `${where}: actions must stay put during reading`);
      assert.ok(intro.readable, `${where}: the last line must scroll clear of the buttons`);
    }
    await page.getByRole('button', { name: puzzle ? 'Helfen' : 'Puls runter' }).tap();

    for (const [width, height] of [[360, 560], [360, 740], [390, 844], [568, 320], [667, 331], [740, 300], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(100);
      const seen = await page.evaluate(() => {
        const card = document.querySelector('.story-card');
        const buttons = [...card.querySelectorAll('button')].filter(b => !b.hidden);
        const timed = document.querySelector('.story-rosi + button');
        const top = () => timed?.getBoundingClientRect().top;
        const distraction = document.querySelector('.story-rosi + button + button');
        const hidden = distraction?.hidden;
        if (distraction) distraction.hidden = true;
        const still = top();
        if (distraction) distraction.hidden = false;
        const distracted = top();
        if (distraction) distraction.hidden = hidden;
        return {
          scrolls: [card.scrollWidth - card.clientWidth, card.scrollHeight - card.clientHeight],
          outside: buttons.filter(b => {
            const r = b.getBoundingClientRect();
            return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight;
          }).map(b => b.textContent),
          small: buttons.filter(b => b.offsetWidth < 44 || b.offsetHeight < 44).map(b => b.textContent),
          still, distracted
        };
      });
      const where = `puzzle ${puzzle + 1} at ${width}×${height}`;
      assert.ok(Math.max(...seen.scrolls) <= 1, `${where} must not scroll: ${seen.scrolls}`);
      assert.deepEqual(seen.outside, [], `${where}: buttons outside the screen`);
      assert.deepEqual(seen.small, [], `${where}: buttons too small for a thumb`);
      assert.equal(seen.distracted, seen.still, `${where}: the distraction moves the timed button`);
    }
    await page.evaluate(() => window.__igelGame.scene.getScene('GameScene').closeModal());
  }
  assert.deepEqual(errors, []);
  console.log('All five garden puzzles fit seven phone sizes without scrolling, and the timed button stays where it is');
} finally {
  await browser?.close();
  await server.close();
}
