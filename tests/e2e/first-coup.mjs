/** The first coup in Sexten as a new player meets it: every lesson shows up, names the right control and goes away by doing it. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const mode = process.env.MODE ?? 'portrait';
const touch = mode !== 'desktop';
const size = { portrait: { width: 390, height: 844 }, small: { width: 320, height: 568 }, landscape: { width: 740, height: 360 }, desktop: { width: 1280, height: 720 } }[mode];
const server = await preview({ configFile: 'vite/config.prod.mjs', preview: { host: '127.0.0.1', port: 0 } });
let browser, scene;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--no-sandbox', '--disable-webgl'] });
  const errors = [];
  const page = await browser.newPage({ viewport: size, ...touch ? { hasTouch: true, isMobile: true } : {} });
  page.on('pageerror', e => errors.push(e.message));
  scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg ?? null)})`);
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${mode}-${name}.png` });
  };
  const press = async (selector, key) => touch ? page.locator(selector).tap() : page.keyboard.press(key);
  const card = () => page.locator('.bz-lesson');
  const talk = async () => {
    const next = page.locator('.bz-dialogue-box button').last();
    await next.waitFor();
    while (await next.isVisible()) { touch ? await next.tap() : await next.click(); await page.waitForTimeout(40); }
  };
  /** Which lesson is up, with its words, and that it stays clear of everything one has to touch. */
  const lesson = async (n, words, part) => {
    await page.waitForFunction(n => document.querySelector('.bz-lesson:not([hidden]):not(.done) b')?.textContent.includes(n + '/7'), n, { timeout: 15000 });
    if (words) await page.waitForFunction(w => document.querySelector('.bz-lesson p').textContent.includes(w), words, { timeout: 15000 });
    await card().waitFor(); // a banner may still be in its place
    const look = await page.evaluate(() => {
      const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
      const card = document.querySelector('.bz-lesson'), mine = box(card);
      const others = [...document.querySelectorAll('.bz-minimap-btn, .bz-icon-btn, .bz-stats, .bz-hint-pill:not([hidden]), .bz-heist-pill:not([hidden]), .bz-waypoint:not([hidden]), .igel-touch-layer.is-active :is(.igel-touch-btn, .igel-btn-stoney, .igel-partner-menu, .igel-joy-base)')]
        .filter(e => e.offsetParent || e.getClientRects().length);
      return {
        mine, screen: [innerWidth, innerHeight], fits: card.scrollWidth <= card.clientWidth + 1,
        covered: others.filter(e => { const o = box(e); return o[0] < mine[2] && o[2] > mine[0] && o[1] < mine[3] && o[3] > mine[1]; }).map(e => e.className),
        frame: document.querySelector('.igel-touch-layer').dataset.frame ?? document.querySelector('.bz-ui').dataset.lesson ?? ''
      };
    });
    assert.deepEqual(look.covered, [], `lesson ${n} covers nothing`);
    assert.ok(look.fits && look.mine[0] >= 0 && look.mine[1] >= 0 && look.mine[2] <= look.screen[0] && look.mine[3] <= look.screen[1], `lesson ${n} is on the screen: ${look.mine}`);
    if (touch && part !== undefined) assert.equal(look.frame, part, `lesson ${n} frames its control`);
    await shot(`lesson-${n}${words ? '-' + words.slice(0, 6).replace(/\W/g, '') : ''}`);
  };
  /** Walk there with the stick, as a thumb would. */
  const walk = async (x, y, near = 14) => {
    await scene((s, to) => {
      clearInterval(window.__walk);
      window.__walk = setInterval(() => {
        const f = s.hedgehog.getFootPosition(), dx = to[0] - f.x, dy = to[1] - f.y, d = Math.hypot(dx, dy);
        const there = d < to[2] || s.hud.isDialogueOpen;
        s.inputController.setVirtualAxis(there ? 0 : dx / d, there ? 0 : dy / d);
        if (there) { clearInterval(window.__walk); window.__walk = 0; }
      }, 16);
    }, [x, y, near]);
    await page.waitForFunction(() => !window.__walk, null, { timeout: 30000 });
  };

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  await talk();
  await lesson(1, touch ? 'Zieh am Stick' : 'WASD', 'stick');
  assert.equal(await page.locator('.bz-lesson kbd').count(), touch ? 0 : 1, 'keys only where there are keys');
  assert.equal(await scene(s => s.resolveActiveObjectiveCoords().label), 'Zum Tor');
  await walk(15980, 520);
  await lesson(2);
  await walk(15835, 458);
  await lesson(2, touch ? '„Öffnen“' : 'Drück Q', 'stoney');
  await press('.igel-btn-stoney', 'q');
  await lesson(3);
  assert.equal(await scene(s => s.resolveActiveObjectiveCoords().label), 'Kiste knacken', 'behind the gate the trail leads to a crate');

  // Everything learned so far survives a reload.
  await page.reload();
  await page.getByRole('button', { name: /^Weiter ·/ }).click();
  await page.locator('.bz-ui').waitFor();
  await lesson(3);

  await walk(15745, 440);
  await lesson(3, touch ? '„Kappen“' : 'Drück Q', 'stoney');
  // Seen: the card says what to do about it, and takes it back once the stars are gone.
  await scene(s => s.alarm.ensureMinimumStars(1));
  await page.waitForFunction(() => document.querySelector('.bz-lesson.urgent b')?.textContent === 'Gesehen');
  await shot('seen');
  await scene(s => { s.alarm.clear(); s.activeHeist.peakAlarmStars = 0; });
  await page.waitForFunction(() => !document.querySelector('.bz-lesson.urgent'));
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').stoney.cooldownSec === 0);
  await press('.igel-btn-stoney', 'q');
  await lesson(4, touch ? '„Einrollen“' : 'drück C', 'curl');
  await walk(15720, 515);
  const crate = page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').save.brokenCrates.length > 0, null, { timeout: 15000 });
  const run = walk(15645, 525, 4);
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').velocity.x < -50);
  await press('.igel-btn-curl', 'c');
  await run;
  await crate;
  await lesson(5, touch ? '„Schnüffeln“' : 'Drück E', 'sense');
  await press('.igel-btn-sense', 'e');
  await lesson(5, touch ? '„Abwerfen“' : 'Drück Q', 'stoney');
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').stoney.cooldownSec === 0, null, { timeout: 15000 });
  await press('.igel-btn-stoney', 'q');
  await walk(15520, 420);
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').activeHeist.phase === 'getaway', null, { timeout: 15000 });
  await lesson(6, 'Leise der Spur nach');
  await walk(15740, 458);
  await walk(15850, 458);
  await walk(16220, 650, 30);
  await lesson(6, touch ? '„Sichern“' : 'Drück F', 'interact');
  await press('.igel-btn-interact', 'f');
  await talk();
  await lesson(7, touch ? 'kleine Karte' : 'Drück M', 'map');
  await press('.bz-minimap-btn', 'm');
  await page.getByText(/Südtirol-Karte/i).first().waitFor();
  await page.getByRole('button', { name: 'Weiterspielen' }).click();
  await card().waitFor({ state: 'hidden' });
  assert.deepEqual(await scene(s => [s.save.lessons, s.save.completedMainQuests.includes('hq_sexten')]), [127, true]);

  // The controls stay readable in the pause menu, for the hand that is playing.
  await page.locator('.bz-pause-btn').click();
  const list = await page.locator('.bz-controls').innerText();
  assert.match(list, touch ? /Stick[\s\S]*Goldene Taste/ : /WASD[\s\S]*Shift/);
  if (touch) assert.doesNotMatch(list, /WASD|Shift/);
  await page.locator('.bz-controls').scrollIntoViewIfNeeded();
  await shot('controls');

  // Starting over without a reload starts the lessons over as well. Skipping lasts.
  await scene(s => { s.hud.closeModal(); s.hud.callbacks.onResetSave(); });
  await talk();
  await lesson(1);
  await page.locator('.bz-lesson button').click();
  await card().waitFor({ state: 'hidden' });
  await page.reload();
  await page.getByRole('button', { name: /^Weiter ·/ }).click();
  await page.locator('.bz-ui').waitFor();
  await page.waitForTimeout(600);
  assert.equal(await card().isVisible(), false, 'skipped is skipped');
  assert.equal(await page.locator('[data-frame]').count(), 0);
  assert.deepEqual(errors, []);
  console.log(`First coup lessons (${mode}): all seven, reload, alarm, skip`);
} catch (e) {
  console.log(await scene(s => [s.stoney.aiState, s.stoney.activeTarget?.id, s.stoney.x, s.stoney.y, s.stoney.cooldownSec, s.game.loop.actualFps, s.save.lessons]).catch(() => ''));
  await browser?.contexts()[0]?.pages()[0]?.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/first-coup-${mode}-failed.png` }).catch(() => {});
  throw e;
} finally {
  await browser?.close();
  await server.close();
}
