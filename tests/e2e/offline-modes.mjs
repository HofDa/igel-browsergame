/** Both modes, played online one after the other, open without a connection and without the browser's own cache. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({ configFile: 'vite/config.prod.mjs', preview: { host: '127.0.0.1', port: 8261 } });
const url = server.resolvedUrls.local[0];
/** Classic chosen on Year 2's start screen, Classic on its own page, and Year 2. */
const CLASSIC = 'Jahr 1: Klassisch', ALONE = 'Jahr 1 allein', YEAR2 = 'Jahr 2';
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--disable-webgl'] });
  const errors = [];
  for (const [first, second] of [[ALONE, YEAR2], [YEAR2, ALONE], [CLASSIC, YEAR2]]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));

    /** Starts a mode and waits until it plays. Saved games go on, so that no question about replacing them comes up. */
    const play = async mode => {
      await page.goto(mode === ALONE ? url + '?mode=classic' : url);
      const button = mode === CLASSIC
        ? page.getByRole('button', { name: CLASSIC, exact: true })
        : page.getByRole('button', { name: /^Weiter ·|^Neues Spiel$/ }).first();
      await button.tap();
      await page.locator('.title-screen').waitFor({ state: 'detached', timeout: 60000 });
    };
    /** Files this start has loaded that the service worker does not keep yet. */
    const missing = () => page.evaluate(async () => {
      const scope = new URL('./', location.href).href, store = await caches.open('igel');
      const loaded = [location.href, ...performance.getEntriesByType('resource').map(({ name }) => name)]
        .filter(name => name.startsWith(scope) && !name.startsWith(scope + 'voice/') && !name.endsWith('/sw.js'))
        .map(name => name.replace(/[?#].*/, ''));
      const absent = [];
      for (const name of new Set(loaded)) if (!await store.match(name)) absent.push(name.slice(scope.length));
      return absent;
    });
    /** Waits until the service worker keeps every file this start has loaded, and says how many it keeps in all. */
    const settle = async () => {
      for (let tries = 0; tries < 60 && (await missing()).length; tries++) await page.waitForTimeout(1000);
      assert.deepEqual(await missing(), [], 'everything this start loaded is kept');
      return page.evaluate(async () => (await (await caches.open('igel')).keys()).length);
    };
    /** Without a connection, and without the browser's own cache to fall back on. */
    const offline = async mode => {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.clearBrowserCache');
      await context.setOffline(true);
      try {
        await play(mode);
      } finally {
        await context.setOffline(false);
      }
    };

    await play(first);
    const one = await settle();
    await play(second);
    const both = await settle();
    assert.ok(both >= one, 'playing the other mode takes nothing away');
    console.log(`${first} → ${second}: ${one} → ${both} files kept`);
    await offline(first);
    console.log(`  ${first} opens offline`);
    await offline(second);
    console.log(`  ${second} opens offline`);
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('Offline modes passed.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
