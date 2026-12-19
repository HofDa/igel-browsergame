// Prey that slips into a burrow or under a log comes back the same night: not in front of the hedgehog's nose, not in the wrong weather.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await createServer({
  configFile: 'vite/config.dev.mjs',
  cacheDir: 'node_modules/.vite-prey-hiding',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 8300, hmr: false, watch: null }
});
await server.listen();

let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  await page.getByRole('button', { name: 'Neues Spiel' }).tap({ timeout: 60_000 });
  await page.locator('.journey-bar').waitFor({ timeout: 60_000 });

  const home = await page.evaluate(() => {
    const g = window.__igelGame.scene.getScene('GameScene');
    g.encounters.stop();
    g.sceneQueue.length = 0;
    const micro = g.wildlifeManager.microScheduler;
    micro.setEnabled(false);
    micro.abortAll('qa', g.buildMicroEvalContext({ x: 520, y: 380 }, true));
    const beetle = [...g.foodItems.values()].find(i => i.def.type === 'ground_beetle' && i.def.x > 300 && g.isFoodAvailable(i));
    // Where the hedgehog stands, kept there against walls and hazards, and the seconds that pass in the game.
    const test = window.__prey = { g, beetle, at: undefined, seconds: 0 };
    const update = g.updateFoodAndShelterVisuals.bind(g);
    g.updateFoodAndShelterVisuals = (dt, ...foot) => { test.seconds += dt; update(dt, ...(test.at ?? foot)); };
    return { x: beetle.def.x, y: beetle.def.y };
  });
  const state = () => page.evaluate(() => {
    const { g, beetle } = window.__prey, { x, y } = beetle.getPosition();
    return {
      hidden: beetle.isTemporarilyHidden(), edible: g.isFoodAvailable(beetle), shown: beetle.sprite.visible,
      shadow: !!beetle.shade?.visible, awake: beetle.awake, x, y
    };
  });
  const hide = (seconds, at) => page.evaluate(([seconds, at]) => {
    const test = window.__prey;
    test.at = at;
    test.beetle.hideTemporarily(seconds);
    test.seconds = 0;
  }, [seconds, at]);
  const pass = seconds => page.waitForFunction(seconds => window.__prey.seconds >= seconds, seconds, { timeout: 60_000 });
  const stand = at => page.evaluate(at => { window.__prey.at = at; window.__prey.seconds = 0; }, at);
  const beside = [home.x + 20, home.y], nearby = [home.x + 150, home.y], farAway = [home.x + 4000, home.y];

  await stand(nearby);
  await pass(0.2);
  assert.ok((await state()).edible, 'the beetle is there at first');

  // It stays in hiding for its time, and for as long as the hedgehog sits in front of it.
  await hide(1, beside);
  await pass(0.5);
  let s = await state();
  assert.ok(s.hidden && !s.edible && !s.shown && !s.shadow, 'hidden prey can be neither seen nor eaten');
  await pass(3);
  s = await state();
  assert.ok(s.hidden && !s.shown, 'it does not come out right in front of the hedgehog');
  await stand(nearby);
  await pass(1.5);
  s = await state();
  assert.ok(!s.hidden && s.edible && s.shown && s.shadow, 'it comes back once the hedgehog has left');
  assert.ok(Math.hypot(s.x - home.x, s.y - home.y) < 45, 'it comes back where it lives');
  assert.equal(await page.evaluate(() => window.__prey.beetle.sprite.alpha), 1, 'it has faded in completely');

  // Time passes as well while the hedgehog is far away and the beetle sleeps.
  await hide(1, farAway);
  await pass(0.5);
  s = await state();
  assert.ok(s.hidden && !s.awake, 'prey far away sleeps');
  await pass(1.5);
  assert.ok((await state()).edible, 'its time in hiding passes far away, too');
  await stand(nearby);
  await pass(0.3);
  s = await state();
  assert.ok(s.awake && s.shown && s.shadow, 'it is there when the hedgehog returns');

  // Hidden at the end of one night, and the next one brings the first frost.
  await hide(1, nearby);
  await page.evaluate(() => {
    const { g, beetle } = window.__prey, profile = g.weatherSystem.getProfile();
    beetle.def.frostSafe = false;
    g.weatherSystem.getProfile = () => ({ ...profile, kind: 'first_frost' });
    g.syncWeatherFoodAvailability();
  });
  await pass(2);
  s = await state();
  assert.ok(!s.edible && !s.shown && !s.shadow, 'no beetle turns up in the frost');

  assert.deepEqual(errors, []);
  console.log('Prey comes out of hiding the same night, away from the hedgehog and only in its weather');
} finally {
  await browser?.close();
  await server.close();
}
