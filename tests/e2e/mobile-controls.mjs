/**
 * Plays the garden in a headless Chromium with real multi-touch events.
 *   npm i --no-save playwright-core && npm run test:mobile:e2e
 * PLAYWRIGHT_CORE: path of the package if it is installed elsewhere. CHROMIUM: browser binary. SHOTS: folder for screenshots.
 */
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const playwright = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const { chromium } = playwright.default ?? playwright;
const server = await createServer({ configFile: 'vite/config.dev.mjs', logLevel: 'silent', server: { port: 8199, hmr: false, watch: null } });
await server.listen();
const url = `http://localhost:${server.config.server.port}/`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
});

let failed = 0;
async function test(name, run) {
  try {
    await run();
    console.log(`  ok    ${name}`);
  } catch (error) {
    failed++;
    console.log(`  FAIL  ${name}\n        ${String(error.message).split('\n').slice(0, 4).join('\n        ')}`);
  }
}

async function open({ width, height, touch }) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  // `touch=qa` without touch hardware would switch the touch controls on, so the desktop run goes without it.
  await page.goto(`${url}${touch ? '?touch=qa' : ''}`, { waitUntil: 'domcontentloaded' });
  await page.locator('canvas').waitFor();
  if (!touch) {
    await page.waitForTimeout(8000);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(2500);
    return page;
  }
  // The menu takes Enter only once it is fully built; the game handle appears with the touch layer.
  for (let i = 0; i < 80 && !(await page.evaluate(() => window.__igelGame?.scene.isActive('GameScene'))); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(2500);
  return page;
}

const inGame = (page, fn, arg) =>
  page.evaluate(`(${fn})(window.__igelGame.scene.getScene('GameScene'), ${JSON.stringify(arg ?? null)})`);
const state = (page) =>
  inGame(page, (g) => ({
    x: g.hedgehog.getFootPosition().x,
    y: g.hedgehog.getFootPosition().y,
    facing: g.hedgehog.getFacing8(),
    speed: g.playerSpeed,
    curled: g.hedgehog.isCurled,
    closed: g.hedgehog.behavior.getSnapshot().state === 'curled_idle',
    defending: g.hedgehog.isDefending,
    modal: g.activeModalOpen,
    sense: g.inputController.senseHeld,
    veil: g.senseVeil.visible ? g.senseVeil.alpha : 0,
    axis: [g.inputController.virtualMoveX, g.inputController.virtualMoveY],
    target: g.interactionSelector.target && { ...g.interactionSelector.target }
  }));

/** Fingers on the glass. */
async function hand(page) {
  const cdp = await page.context().newCDPSession(page);
  const down = new Map();
  const all = () => [...down].map(([id, p]) => ({ id, ...p }));
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  // touchStart and touchMove list every finger on the glass, touchEnd only the ones lifted.
  return {
    async down(id, x, y) { down.set(id, { x, y }); await send('touchStart', all()); },
    async move(id, x, y) { down.set(id, { x, y }); await send('touchMove', all()); },
    async up(id) { const p = down.get(id); down.delete(id); await send('touchEnd', [{ id, ...p }]); },
    async cancel() { down.clear(); await send('touchCancel', []); },
    async tap(id, at) { await this.down(id, at.x, at.y); await page.waitForTimeout(50); await this.up(id); }
  };
}
const centre = async (page, selector) => {
  const b = await page.locator(selector).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, ...{ w: b.width, left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height } };
};
const settle = (page, ms = 350) => page.waitForTimeout(ms);
/** Waits for a state; animations play at the game's own pace, which is slow in a software-rendered browser. */
async function until(page, check, ms = 8000) {
  const end = Date.now() + ms;
  let s;
  while (Date.now() < end) {
    s = await state(page);
    if (check(s)) return s;
    await page.waitForTimeout(100);
  }
  return s;
}
/** Back to open lawn; threats and the clock must not interrupt. */
const home = (page) =>
  inGame(page, (g) => {
    const s = g.shelterSystem.getShelterById(g.gameState.lastShelterId);
    g.hedgehog.setFootPosition(s.spawnX + 60, s.spawnY);
    g.gameState.energy = 100;
  });

console.log('Layout');
for (const [label, width, height] of [
  ['16:9 small', 568, 320], ['16:9', 640, 360], ['16:9 large', 844, 475], ['18:9', 720, 360],
  ['19.5:9', 844, 390], ['20:9', 915, 412], ['tablet 4:3', 1024, 768], ['address bar showing', 740, 300]
]) {
  const page = await open({ width, height, touch: true });
  await test(`${label} (${width}×${height})`, async () => {
    const [curl, act, sense, stick] = await Promise.all(
      ['.igel-btn-curl', '.igel-btn-interact', '.igel-btn-sense', '.igel-joy-base'].map((s) => centre(page, s))
    );
    for (const b of [curl, act, sense, stick]) {
      assert.ok(b.left >= 0 && b.top >= 0 && b.right <= width && b.bottom <= height, 'inside the screen');
    }
    const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.w / 2 - b.w / 2;
    for (const [a, b] of [[curl, act], [curl, sense], [act, sense]]) assert.ok(gap(a, b) >= 12, `gap ${gap(a, b)}`);
    assert.ok(stick.right < width * 0.38 && act.left > width * 0.62, 'the middle stays free');
    assert.ok(curl.w > act.w && curl.w > sense.w, 'curl is the largest');
    assert.ok(stick.w >= 120 && stick.w <= 140, `joystick ${stick.w}`);
    const canvas = await page.locator('canvas').boundingBox();
    assert.ok(Math.abs(canvas.width / canvas.height - 16 / 9) < 0.02, 'picture not distorted');
    assert.deepEqual(page.errors, []);
  });
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}x${height}.png` });
  await page.context().close();
}

console.log('Touch');
{
  const page = await open({ width: 844, height: 390, touch: true });
  const f = await hand(page);
  const curl = await centre(page, '.igel-btn-curl');
  const act = await centre(page, '.igel-btn-interact');
  const sense = await centre(page, '.igel-btn-sense');
  const JX = 150;
  const JY = 270;

  await test('the joystick appears under the thumb and stays there', async () => {
    await f.down(1, JX, JY);
    await f.move(1, JX + 100, JY);
    await settle(page);
    const base = await centre(page, '.igel-joy-base');
    assert.ok(Math.hypot(base.x - JX, base.y - JY) < 2, `${base.x}/${base.y}`);
    await f.up(1);
  });

  await test('all eight directions, at the same top speed', async () => {
    for (const [dir, a] of Object.entries({ e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315 })) {
      await home(page);
      await f.down(1, JX, JY);
      await f.move(1, JX + 70 * Math.cos((a * Math.PI) / 180), JY + 70 * Math.sin((a * Math.PI) / 180));
      await settle(page, 250);
      const s = await state(page);
      await f.up(1);
      await settle(page, 100);
      assert.equal(s.facing, dir);
      assert.ok(Math.abs(Math.hypot(...s.axis) - 1) < 1e-6, `axis ${s.axis}`);
      assert.ok(s.speed < 100, `speed ${s.speed}`);
    }
  });

  await test('sneaking, walking and running', async () => {
    const speeds = [];
    for (const px of [5, 18, 42, 66]) {
      await home(page);
      await f.down(1, JX, JY);
      await f.move(1, JX + px, JY);
      await settle(page, 400);
      speeds.push((await state(page)).speed);
      await f.up(1);
      await settle(page, 150);
    }
    const [still, sneak, walk, run] = speeds;
    assert.ok(still < 1 && sneak > 15 && sneak < 26 && walk > 45 && walk < 82 && run > 84 && run < 100, speeds.join(' / '));
  });

  await test('release stops at once, also far outside the zone', async () => {
    await home(page);
    await f.down(1, JX, JY);
    await f.move(1, 700, 100);
    await settle(page);
    assert.ok((await state(page)).speed > 60, 'keeps running while the finger is outside');
    await f.up(1);
    await settle(page);
    assert.deepEqual((await state(page)).axis, [0, 0]);
    assert.ok((await state(page)).speed < 1);
  });

  await test('touching the middle of the screen does not move the hedgehog', async () => {
    await f.down(1, 422, 190);
    await f.move(1, 500, 190);
    await settle(page);
    assert.deepEqual((await state(page)).axis, [0, 0]);
    await f.up(1);
  });

  await test('the joystick finger sliding over a button does not press it', async () => {
    await f.down(1, JX, JY);
    await f.move(1, curl.x, curl.y);
    await settle(page);
    const s = await state(page);
    await f.up(1);
    await settle(page);
    assert.equal(s.defending, false);
    assert.equal((await state(page)).defending, false);
  });

  await test('curl while running; movement does not open it; a double tap does not either', async () => {
    await home(page);
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    await settle(page);
    await f.tap(2, curl);
    await settle(page, 80);
    await f.tap(2, curl);
    const s = await until(page, (x) => x.closed, 15000);
    await settle(page, 600);
    assert.ok((await state(page)).curled, 'the second tap must not open it');
    assert.ok(s.curled && s.speed < 1, JSON.stringify(s));
    assert.ok(Math.hypot(...s.axis) > 0.9, 'the stick is still held');
  });

  await test('uncurl with the stick held: it walks on', async () => {
    await f.tap(2, curl);
    const s = await until(page, (x) => !x.defending && x.speed > 60, 15000);
    assert.ok(!s.defending && s.speed > 60, JSON.stringify(s));
    await f.up(1);
    await settle(page);
  });

  await test('move and hold senses: slower, darker, and back', async () => {
    await home(page);
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    await f.down(2, sense.x, sense.y);
    const s = await until(page, (x) => x.veil > 0.25);
    await f.up(2);
    const after = await until(page, (x) => x.veil === 0 && x.speed > 60);
    await f.up(1);
    assert.ok(s.sense && s.veil > 0.25 && s.speed > 5 && s.speed < 46, JSON.stringify(s));
    assert.ok(!after.sense && after.veil === 0 && after.speed > 60, JSON.stringify(after));
  });

  await test('without a target the interact button does nothing', async () => {
    await home(page);
    await inGame(page, (g) => { window.__taps = 0; const q = g.inputController.queueVirtualInteract.bind(g.inputController); g.inputController.queueVirtualInteract = () => { window.__taps++; q(); }; });
    await settle(page);
    assert.equal((await state(page)).target, null);
    await f.tap(2, act);
    await settle(page);
    assert.equal(await page.evaluate(() => window.__taps), 0);
  });

  await test('move and interact: eats the target the marker shows', async () => {
    const id = await inGame(page, (g) => {
      const item = [...g.foodItems.values()].find((i) => g.isFoodAvailable(i));
      const p = item.getPosition();
      g.hedgehog.setFootPosition(p.x - 6, p.y);
      return item.def.id;
    });
    await settle(page);
    const s = await state(page);
    assert.equal(s.target?.id, id);
    assert.ok(await page.locator('.igel-btn-interact.is-ready').count(), 'button lit');
    if (process.env.SHOTS) {
      await page.evaluate(() => document.querySelector('.igel-touch-qa').style.visibility = 'hidden');
      await page.screenshot({ path: `${process.env.SHOTS}/target.png` });
      await page.evaluate(() => document.querySelector('.igel-touch-qa').style.visibility = '');
    }
    await f.down(1, JX, JY);
    await f.tap(2, act);
    await settle(page, 500);
    await f.up(1);
    assert.equal(await inGame(page, (g, i) => g.isFoodAvailable(g.foodItems.get(i)), id), false);
  });

  await test('three fingers: stick, senses and curl', async () => {
    await home(page);
    await f.down(1, JX, JY);
    await f.move(1, JX, JY - 66);
    await f.down(2, sense.x, sense.y);
    await f.down(3, curl.x, curl.y);
    await settle(page, 600);
    const s = await state(page);
    await f.up(3);
    await f.up(2);
    await f.up(1);
    assert.ok(s.defending && s.sense && Math.hypot(...s.axis) > 0.9, JSON.stringify(s));
    await until(page, (x) => x.closed, 15000);
    await f.tap(2, curl);
    await until(page, (x) => !x.defending, 15000);
  });

  const interrupted = async (what, how) =>
    test(`interrupted by ${what}: nothing keeps running`, async () => {
      await home(page);
      await f.down(1, JX, JY);
      await f.move(1, JX + 66, JY);
      await f.down(2, sense.x, sense.y);
      await settle(page);
      assert.ok(Math.hypot(...(await state(page)).axis) > 0.9, 'was moving');
      await how();
      await settle(page);
      const s = await state(page);
      assert.deepEqual([s.axis, s.sense], [[0, 0], false]);
      await f.move(1, JX + 60, JY + 20).catch(() => undefined);
      await settle(page, 100);
      assert.deepEqual((await state(page)).axis, [0, 0], 'the old finger must not steer again');
      await f.cancel().catch(() => undefined);
    });
  await interrupted('touchcancel', async () => f.cancel());
  await interrupted('focus loss', async () => page.evaluate(() => window.dispatchEvent(new Event('blur'))));
  await interrupted('app switch', async () =>
    page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    })
  );
  await page.getByRole('button', { name: 'Weiterspielen' }).tap();
  await interrupted('rotation to portrait', async () => page.setViewportSize({ width: 390, height: 844 }));

  await test('rotation releases movement and keeps pause usable in both orientations', async () => {
    assert.equal((await state(page)).modal, true);
    assert.ok(await page.getByRole('button', { name: 'Weiterspielen' }).isVisible());
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/portrait.png` });
    await page.setViewportSize({ width: 844, height: 390 });
    await settle(page, 600);
    assert.ok(await page.getByRole('button', { name: 'Weiterspielen' }).isVisible());
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pause.png` });
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    await settle(page);
    assert.deepEqual((await state(page)).axis, [0, 0], 'no steering behind the pause menu');
    await f.up(1);
    await inGame(page, (g) => g.closeModal());
    await settle(page, 600);
    assert.ok(await page.locator('.igel-btn-curl').isVisible());
  });

  await test('a story event keeps the controls', async () => {
    await home(page);
    const started = await inGame(page, (g) => g.martenCoopEvent.start(true));
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    await settle(page);
    const s = await state(page);
    await f.up(1);
    assert.equal(started, true, 'story event started');
    assert.ok(s.speed > 50 && !s.modal, JSON.stringify(s));
  });

  await test('leaving and re-entering the garden: one set of controls, no finger left over', async () => {
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    await inGame(page, (g) => { g.scene.stop('UIScene'); g.scene.start('MenuScene'); });
    await settle(page, 900);
    assert.equal(await page.locator('.igel-touch-layer').count(), 0);
    await f.cancel();
    await page.keyboard.press('Enter');
    await settle(page, 2500);
    assert.equal(await page.locator('.igel-touch-layer').count(), 1);
    assert.deepEqual((await state(page)).axis, [0, 0]);
    await home(page);
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    await settle(page);
    assert.ok((await state(page)).speed > 60);
    await f.up(1);
  });

  await test('no page errors', async () => assert.deepEqual(page.errors, []));
  await page.context().close();
}

console.log('Desktop');
{
  const page = await open({ width: 1280, height: 720, touch: false });
  await test('no touch controls; keyboard plays without errors', async () => {
    assert.equal(await page.locator('.igel-touch-layer.is-active').count(), 0);
    assert.equal(await page.locator('.igel-touch-btn').first().isVisible(), false);
    for (const k of ['KeyD', 'ArrowUp', 'KeyC', 'KeyC', 'KeyE', 'KeyF']) {
      await page.keyboard.down(k);
      await settle(page, 200);
      await page.keyboard.up(k);
    }
    assert.deepEqual(page.errors, []);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/desktop.png` });
  });
  await page.context().close();

  // The touch view in a desktop window: gives access to the game, and both inputs must work side by side.
  const mixed = await (async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await context.newPage();
    await p.goto(`${url}?touch=qa`, { waitUntil: 'domcontentloaded' });
    for (let i = 0; i < 80 && !(await p.evaluate(() => window.__igelGame?.scene.isActive('GameScene'))); i++) {
      await p.keyboard.press('Enter');
      await p.waitForTimeout(500);
    }
    await p.waitForTimeout(2500);
    return p;
  })();
  await test('keyboard: full speed, curl, uncurl and senses as before', async () => {
    await home(mixed);
    await mixed.keyboard.down('KeyD');
    await settle(mixed);
    const s = await state(mixed);
    await mixed.keyboard.up('KeyD');
    assert.ok(s.speed > 84 && s.facing === 'e', JSON.stringify(s));
    await mixed.keyboard.press('KeyC', { delay: 60 });
    assert.ok((await until(mixed, (x) => x.closed, 15000)).closed);
    await mixed.keyboard.press('KeyC', { delay: 60 });
    assert.equal((await until(mixed, (x) => !x.defending, 15000)).defending, false);
    await mixed.keyboard.press('KeyE', { delay: 60 });
    await settle(mixed, 300);
    assert.equal((await state(mixed)).veil, 0, 'the key does not darken the garden');
    await mixed.keyboard.press('Escape', { delay: 60 });
    await settle(mixed, 300);
    assert.ok((await state(mixed)).modal);
  });
  await test('mouse works as a finger', async () => {
    await inGame(mixed, (g) => g.closeModal());
    await settle(mixed, 800);
    await home(mixed);
    await mixed.mouse.move(200, 560);
    await mixed.mouse.down();
    await mixed.mouse.move(270, 560);
    await settle(mixed);
    const s = await state(mixed);
    await mixed.mouse.up();
    assert.ok(s.speed > 60, JSON.stringify(s));
  });
}

await browser.close();
await server.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
