/**
 * Plays the garden in a headless Chromium with real multi-touch events.
 *   npm i --no-save playwright-core && npm run test:mobile:e2e
 * PLAYWRIGHT_CORE: path of the package if it is installed elsewhere. CHROMIUM: browser binary. SHOTS: folder for screenshots.
 */
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const playwright = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const { chromium } = playwright.default ?? playwright;
const server = await createServer({ configFile: 'vite/config.dev.mjs', cacheDir: 'node_modules/.vite-mobile-controls', logLevel: 'silent', server: { host: '127.0.0.1', port: 8199, hmr: false, watch: null } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--no-sandbox', ...(process.env.WEBGL ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--disable-webgl'])]
});

let failed = 0;
async function test(name, run) {
  try {
    await run();
    console.log(`  ok    ${name}`);
  } catch (error) {
    failed++;
    console.log(`  FAIL  ${name}\n        ${String(error.message).split('\n').slice(0, 10).join('\n        ')}`);
  }
}

const ready = page => page.waitForFunction(() =>
  window.__igelGame?.scene.isActive('GameScene') && document.querySelector('.journey-bar'),
  null, { timeout: 90000 });

async function open({ width, height, touch, forceTouch = false }) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(url + (forceTouch ? '?mode=classic&touch=qa' : '?mode=classic'), { waitUntil: 'domcontentloaded' });
  const start = page.getByRole('button', { name: 'Neues Spiel' });
  if (touch) await start.tap();
  else {
    await start.waitFor();
    await page.keyboard.press('Enter');
  }
  await ready(page);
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
{
  const page = await open({ width: 390, height: 844, touch: true });
  for (const [label, width, height] of [
    ['small portrait', 320, 568], ['portrait', 360, 740], ['tall portrait', 390, 844], ['portrait tablet', 768, 1024],
    ['16:9 small', 568, 320], ['16:9', 640, 360], ['16:9 large', 844, 475], ['18:9', 720, 360],
    ['19.5:9', 844, 390], ['20:9', 915, 412], ['tablet 4:3', 1024, 768], ['address bar showing', 740, 300]
  ]) {
    await test(`${label} (${width}×${height})`, async () => {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const rect = document.querySelector('canvas').getBoundingClientRect();
        return Math.abs(rect.width - innerWidth) < 3 && Math.abs(rect.height - innerHeight) < 3;
      }, null, { timeout: 5000 });
      const [curl, act, sense, stick, pause, notes] = await Promise.all(
        ['.igel-btn-curl', '.igel-btn-interact', '.igel-btn-sense', '.igel-joy-rest', '.pause-button', '.journal-button']
          .map(selector => centre(page, selector))
      );
      for (const b of [curl, act, sense, stick, pause, notes]) {
        assert.ok(b.left >= 0 && b.top >= 0 && b.right <= width && b.bottom <= height, 'inside the screen');
        assert.ok(b.w >= 44 && b.bottom - b.top >= 44, 'comfortable target');
      }
      const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.w / 2 - b.w / 2;
      for (const [a, b] of [[curl, act], [curl, sense], [act, sense]]) assert.ok(gap(a, b) >= 12, `gap ${gap(a, b)}`);
      assert.ok(stick.right + 6 < sense.left && notes.right < pause.left, 'controls have separate touch areas');
      assert.ok(act.w > curl.w && act.w > sense.w, 'the context action is largest');
      assert.ok(stick.w >= 120 && stick.w <= 140, `joystick ${stick.w}`);
      const canvas = await page.locator('canvas').boundingBox();
      assert.ok(Math.abs(canvas.width / canvas.height - width / height) < 0.02, 'picture fits the phone');
      const visible = await inGame(page, g => {
        const c = g.cameras.main, { x, y } = g.hedgehog.sprite;
        return Math.abs(x - c.midPoint.x) < c.displayWidth / 2 && Math.abs(y - c.midPoint.y) < c.displayHeight / 2;
      });
      assert.ok(visible, 'hedgehog remains on-screen across orientation changes');
      assert.equal((await state(page)).modal, false, 'rotating without a gesture continues play');
      assert.deepEqual(page.errors, []);
    });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}x${height}.png` });
  }

  await test('safe areas keep both thumbs and the meters clear of cutouts', async () => {
    const cdp = await page.context().newCDPSession(page);
    for (const [width, height, left, top, right, bottom] of [
      [390, 844, 0, 47, 0, 34], [844, 390, 47, 0, 47, 21], [667, 320, 24, 0, 24, 16]
    ]) {
      const insets = { left, top, right, bottom };
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const r = document.querySelector('canvas').getBoundingClientRect();
        return Math.abs(r.width - innerWidth) < 3 && Math.abs(r.height - innerHeight) < 3;
      }, null, { timeout: 5000 });
      const outside = await page.evaluate(({ left, top, right, bottom }) =>
        [...document.querySelectorAll('.igel-joy-rest,.igel-touch-btn,.igel-touch-btn-label,.journey-bar button,.vitals,.sky')]
          .filter(e => {
            const r = e.getBoundingClientRect();
            return r.width && (r.left < left || r.top < top || r.right > innerWidth - right || r.bottom > innerHeight - bottom);
          }).map(e => e.className), insets);
      assert.deepEqual(outside, [], `safe area at ${width}×${height}`);
    }
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
    await cdp.detach();
  });

  await test('pause and notes resume the current sentence once, even after its timer would have elapsed', async () => {
    const lines = ['Im Garten ist es still.', 'Wo ist die Maus?', 'Unter dem Baum.'];
    await inGame(page, (g, text) => {
      g.sceneQueue.length = 0;
      void g.encounters.scene(text.map(text => ({ text })), g.hedgehog.getFootPosition());
    }, lines);
    const caption = page.locator('.encounter-caption');
    await caption.locator('.comic-next').tap();
    await caption.getByText(lines[1], { exact: true }).waitFor();
    await page.locator('.pause-button').tap();
    await page.getByRole('button', { name: /Natur-Notizen/ }).tap();
    await settle(page, 2700);
    assert.ok(await caption.isHidden(), 'paused speech should stay hidden');
    await page.getByRole('button', { name: 'Zurück ins Spiel' }).tap();
    await caption.getByText(lines[1], { exact: true }).waitFor({ timeout: 4000 });
    assert.equal(await caption.locator('.comic-counter').textContent(), '2/3');
    await caption.locator('.comic-next').tap();
    await caption.getByText(lines[2], { exact: true }).waitFor();
    await caption.locator('.comic-next').tap();
    await caption.waitFor({ state: 'hidden' });
    assert.deepEqual(await inGame(page, g => g.conversationLog[0]?.beats.map(b => b.text)), lines);
  });

  await test('camera lead stays consistent across frame rates and respects reduced motion', async () => {
    const pan = () => inGame(page, g => {
      g.encounters.stop();
      const { x, y } = g.prevFootPos;
      return [30, 60, 90, 120].map(hz => {
        g.convCamX = g.convCamY = 0;
        const run = (speed, frames) => {
          for (let i = 0; i < frames; i++) g.updateCameraFraming({ x: x + speed / hz, y }, 1 / hz, 0);
          return g.convCamX;
        };
        return [run(98, hz), run(-98, hz), run(0, hz * 2)];
      });
    });
    const normal = await pan();
    for (const [ahead, reversed, stopped] of normal) {
      assert.ok(ahead < -20 && reversed > 20, 'look in the actual direction of travel');
      assert.ok(Math.abs(ahead - normal[0][0]) < .01 && Math.abs(reversed - normal[0][1]) < .01, 'same response in real time');
      assert.equal(stopped, 0);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const offsets of await pan()) assert.deepEqual(offsets, [0, 0, 0]);
    assert.deepEqual(page.errors, []);
  });

  await test('watching the coop clears the HUD and thumbs, then returns to the interrupted thought', async () => {
    const text = 'Wer schleicht dort am Zaun entlang?';
    await inGame(page, (g, text) => {
      g.sceneQueue.length = 0;
      g.journey.line = undefined;
      g.foxArrivalNoted = true;
      g.coopEvent.start(true);
      void g.encounters.scene([{ kind: 'think', text }], g.hedgehog.getFootPosition());
    }, text);
    await page.locator('.igel-btn-sense').tap();
    await page.locator('.coop-shot').waitFor({ timeout: 5000 });
    await page.locator('.pause-button').tap();
    await page.getByRole('button', { name: 'Steuerung' }).tap();
    for (const name of ['Groß', 'Rechts']) await page.getByText(name, { exact: true }).tap();
    await page.getByRole('button', { name: 'Weiterspielen' }).tap();
    for (const [width, height] of [[568, 320], [320, 568], [740, 300]]) {
      await page.setViewportSize({ width, height });
      await settle(page);
      const clear = await page.evaluate(() => {
        const parts = [...document.querySelectorAll('.coop-shot, .coop-shot span')];
        const obstacles = [...document.querySelectorAll('.journey-bar,.igel-joy-rest,.igel-touch-btn,.journey-status > *,.encounter-caption')];
        return parts.length === 2 && parts.every(e => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
            !obstacles.some(el => {
              const b = el.getBoundingClientRect();
              return b.width && b.height && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
            });
        });
      });
      assert.ok(clear, `live view and caption at ${width}×${height}`);
    }
    await inGame(page, g => { g.watchSeconds = 0; });
    await page.locator('.encounter-caption').getByText(text, { exact: true }).waitFor({ timeout: 4000 });
    assert.deepEqual(page.errors, []);
  });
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

  await test('the floating stick starts under a thumb and follows drags beyond its rim', async () => {
    await f.down(1, JX, JY);
    const start = await centre(page, '.igel-joy-base');
    await f.move(1, JX + 100, JY);
    await settle(page);
    const base = await centre(page, '.igel-joy-base');
    await f.move(1, JX + 15, JY);
    const { axis } = await state(page);
    await f.up(1);
    assert.ok(Math.hypot(start.x - JX, start.y - JY) < 2, `${start.x}/${start.y}`);
    assert.ok(Math.hypot(base.x - (JX + 44), base.y - JY) < 2, `${base.x}/${base.y}`);
    assert.ok(axis[0] < -0.3 && axis[1] === 0, 'a reversal responds before the original touch point');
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
    const frame = await inGame(page, (g) => {
      window.__taps = 0;
      const interact = g.inputController.queueVirtualInteract.bind(g.inputController);
      g.inputController.queueVirtualInteract = () => { window.__taps++; interact(); };
      return g.game.loop.frame;
    });
    // The target follows the simulation, not the teleport or the browser clock.
    await page.waitForFunction(last => window.__igelGame.loop.frame > last, frame);
    const s = await state(page);
    assert.equal(s.target, null, JSON.stringify(s));
    assert.equal(await page.locator('.igel-btn-interact').getAttribute('aria-disabled'), 'true');
    await f.tap(2, act);
    await settle(page);
    assert.equal(await page.evaluate(() => window.__taps), 0);
  });

  await test('move and interact: eats the target the marker shows', async () => {
    const id = await inGame(page, (g) => {
      // The first item in the world data lives beyond the first garden's story gate.
      const item = g.foodItems.get('food_a_worm_1');
      const p = item.getPosition();
      g.hedgehog.setFootPosition(p.x - 6, p.y);
      return item.def.id;
    });
    await settle(page);
    const s = await until(page, x => x.target?.id === id);
    assert.equal(s.target?.id, id);
    assert.ok(await page.locator('.igel-btn-interact.is-ready').count(), 'button lit');
    if (process.env.SHOTS) {
      await page.screenshot({ path: `${process.env.SHOTS}/target.png` });
    }
    await f.down(1, JX, JY);
    await f.tap(2, act);
    await settle(page, 500);
    await f.up(1);
    assert.equal(await inGame(page, (g, i) => g.isFoodAvailable(g.foodItems.get(i)), id), false);
  });

  await test('digging stops a held thumb without cancelling the search', async () => {
    const id = await inGame(page, g => {
      const soil = g.worldDef.hiddenFoodSources.find(source => source.id === 'hideout_a_soil');
      g.hedgehog.setFootPosition(soil.x - 12, soil.y);
      return soil.id;
    });
    await page.getByRole('button', { name: 'Wühlen' }).waitFor();
    await f.down(1, JX, JY);
    try {
      await f.move(1, JX + 16, JY);
      await f.tap(2, act);
      await page.waitForFunction(() => window.__igelGame.scene.getScene('GameScene').foragingController.isActive());
      await f.move(1, JX + 18, JY + 2);
      assert.deepEqual((await state(page)).axis, [0, 0]);
      await page.getByRole('button', { name: 'Fressen' }).waitFor();
      assert.equal(await inGame(page, (g, key) => g.scentSystem.getStatus(key), id), 'discovered');
      await f.move(1, JX + 60, JY);
      assert.ok((await state(page)).axis[0] > 0.6, 'a new deliberate motion resumes walking');
    } finally {
      await f.up(1);
    }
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
  await interrupted('rotation to portrait', async () => {
    // A slow frame can leave the post-menu lock in place when the screen turns.
    await inGame(page, g => { g.modalLockRemaining = .2; });
    await page.setViewportSize({ width: 390, height: 844 });
  });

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
    const started = await inGame(page, (g) => g.coopEvent.start(true));
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    const s = await until(page, x => x.speed > 50);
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
    await page.getByRole('button', { name: /^Weiter · Nacht/ }).tap();
    await ready(page);
    assert.equal(await page.locator('.igel-touch-layer').count(), 1);
    assert.deepEqual((await state(page)).axis, [0, 0]);
    await home(page);
    await f.down(1, JX, JY);
    await f.move(1, JX + 66, JY);
    assert.ok((await until(page, x => x.speed > 60)).speed > 60);
    await f.up(1);
  });

  await test('touch settings apply immediately and survive a reload', async () => {
    await page.locator('.pause-button').tap();
    const volume = await centre(page, '.pause-volume input');
    await f.down(1, volume.x, volume.y);
    await f.move(1, volume.left + volume.w * .15, volume.y);
    await f.up(1);
    assert.ok(Number(await page.getByRole('slider').inputValue()) <= 20, 'volume responds to a horizontal swipe');
    await page.getByRole('button', { name: 'Steuerung' }).tap();
    for (const name of ['Rechts', 'Fest', 'Groß']) {
      await page.getByText(name, { exact: true }).tap();
      assert.ok(await page.getByRole('radio', { name }).isChecked());
    }
    await page.getByRole('button', { name: 'Weiterspielen' }).tap();
    const stick = await centre(page, '.igel-joy-rest');
    const action = await centre(page, '.igel-btn-interact');
    assert.ok(stick.x > 600 && action.x < 200 && action.w > act.w, 'larger and mirrored');
    await f.down(1, stick.x - 56, stick.y);
    try {
      assert.ok((await state(page)).axis[0] < -.95, 'fixed stick responds on initial touch');
      await f.move(1, stick.x - 120, stick.y);
      assert.equal((await centre(page, '.igel-joy-base')).x, stick.x, 'base stays fixed');
    } finally {
      await f.up(1);
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^Weiter · Nacht/ }).tap();
    await ready(page);
    assert.ok(await page.locator('.igel-touch-layer.is-large[data-stick="right"][data-mode="fixed"]').isVisible());
  });

  await test('mirrored large controls leave room for conversations and choices', async () => {
    await inGame(page, g => {
      g.encounters.stop();
      g.sceneQueue.length = 0;
      const { x, y } = g.hedgehog.getFootPosition();
      const choices = Array.from({ length: 5 }, (_, i) => ({ text: 'Den Weg durch den Garten wählen ' + i, lines: [] }));
      void g.encounters.play({ asset: 'cat', radius: 300, repeat: true, x, y, lines: [], choices });
    });
    const choices = page.locator('.encounter-answers button');
    await choices.last().waitFor();
    for (const [width, height] of [[568, 320], [320, 568], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const caption = document.querySelector('.encounter-caption');
        const canvas = document.querySelector('canvas').getBoundingClientRect();
        return caption.hasAttribute('data-docked') === (innerWidth > innerHeight) &&
          Math.abs(canvas.width - innerWidth) < 3 && Math.abs(canvas.height - innerHeight) < 3;
      }, null, { timeout: 5000 });
      const conflicts = await page.evaluate(() => {
        const box = document.querySelector('.encounter-caption').getBoundingClientRect();
        const overlap = ({ left, top, right, bottom }) =>
          left < box.right && right > box.left && top < box.bottom && bottom > box.top;
        const blocked = [...document.querySelectorAll('.igel-joy-rest, .igel-touch-btn, .journey-bar button, .vitals, .sky')]
          .filter(e => overlap(e.getBoundingClientRect())).map(e => e.className);
        if (box.left < 0 || box.top < 0 || box.bottom > innerHeight || box.right > innerWidth) blocked.push('viewport');
        if (box.height < 160) blocked.push('reading area too short');
        return blocked;
      });
      assert.deepEqual(conflicts, [], `choices must clear the controls at ${width}×${height}`);
    }
    await page.locator('.journal-button').tap();
    await page.getByRole('button', { name: 'Zurück ins Spiel' }).waitFor();
    assert.ok(await choices.first().isHidden(), 'the journal hides the question');
    await page.keyboard.press('1');
    await page.getByRole('button', { name: 'Zurück ins Spiel' }).tap();
    await choices.last().waitFor({ timeout: 4000 });
    assert.equal(await choices.count(), 5, 'a paused question ignores answer keys');
    await choices.last().tap();
    await page.locator('.encounter-answers').waitFor({ state: 'hidden' });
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

  // Force the overlay in a desktop window to exercise both input schemes side by side.
  const mixed = await open({ width: 1280, height: 720, touch: false, forceTouch: true });
  await test('keyboard: full speed, curl, uncurl and senses as before', async () => {
    await home(mixed);
    await mixed.keyboard.down('KeyD');
    const s = await until(mixed, x => x.speed > 84 && x.facing === 'e');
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
    assert.ok((await until(mixed, x => x.modal)).modal);
  });
  await test('mouse works as a finger', async () => {
    await inGame(mixed, (g) => g.closeModal());
    await settle(mixed, 800);
    await home(mixed);
    await mixed.mouse.move(200, 560);
    await mixed.mouse.down();
    await mixed.mouse.move(270, 560);
    const s = await until(mixed, x => x.speed > 60);
    await mixed.mouse.up();
    assert.ok(s.speed > 60, JSON.stringify(s));
  });
}

await browser.close();
await server.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
