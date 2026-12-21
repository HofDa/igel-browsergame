/** Exercise the production save across actual reloads, including uncollected loot. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8244}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/' + name + '.png'});
  };
  const scene = fn => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'))`);
  const button = name => page.getByRole('button', {name});
  const resume = async () => {
    await page.reload();
    await button(/^Weiter ·/).tap();
    await page.locator('.bz-ui').waitFor();
  };
  await page.goto(server.resolvedUrls.local[0]);
  await button('Neues Spiel').tap();
  const next = page.locator('.bz-dialogue-box button');
  await next.waitFor();
  while (await next.isVisible()) await next.tap();
  await shot('opening');
  await page.locator('.igel-partner-menu').tap();
  await button('Spur zeigen').tap();
  assert.ok(await scene(s => s.scoutSeconds > 0));
  await scene(s => s.hedgehog.setFootPosition(15520, 415));
  await page.locator('.igel-partner-menu').tap();
  await shot('orders');
  await button(/Almhütten-Balken/).tap();
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').activeHeist.lootSecured > 0);
  const first = await scene(s => s.activeHeist.lootSecured);
  assert.equal(first, 14);
  await scene(s => s.tryCrackNearbyCrates(15460, 455, 44));
  await resume();
  assert.deepEqual(await scene(s => [s.activeHeist.lootSecured, s.lootDrops.filter(d => !d.collected).length,
    s.crateVisuals.has('cr_sexten_1'), s.dropVisuals.has('hd_sexten_rafters')]), [first, 1, false, false]);
  await scene(s => s.hedgehog.setFootPosition(15460, 455));
  await next.waitFor();
  await resume();
  assert.ok(await scene(s => s.activeHeist.phase === 'getaway' && s.alarm.stars > 0));
  await scene(s => s.handleBusted());
  await resume();
  assert.deepEqual(await scene(s => [s.activeHeist.lootSecured, s.activeHeist.bustedInAttempt, s.alarm.stars,
    s.save.pocketGlitzer, s.lootDrops.length, s.crateVisuals.has('cr_sexten_1'), s.dropVisuals.has('hd_sexten_rafters')]),
    [0, true, 0, 0, 0, true, true]);
  await scene(s => window.dispatchEvent(new Event('pagehide')));
  await button(/Stick: Beweglich/).tap();
  await button(/Stick-Seite: Links/).tap();
  await button(/Größe: Normal/).tap();
  await button('Weiterspielen').tap();
  for (const [width, height] of [[320,568],[568,320],[844,390]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(300);
    await shot('controls-' + width);
    assert.ok(await page.evaluate(() => {
      const quick = document.querySelector('.igel-btn-stoney').getBoundingClientRect();
      const menu = document.querySelector('.igel-partner-menu').getBoundingClientRect();
      return menu.right <= quick.left || menu.left >= quick.right;
    }), 'Stoney and order picker must not overlap');
    for (const selector of ['.igel-partner-menu','.igel-btn-stoney','.igel-btn-interact','.bz-pause-btn']) {
      assert.ok(await page.locator(selector).evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
          el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
      }), selector + ' at ' + width);
    }
  }
  // The right-hand stick is still held when the phone turns.
  const cdp = await page.context().newCDPSession(page);
  const stick = await page.locator('.igel-joy-rest').boundingBox();
  const finger = {id: 1, x: stick.x + stick.width / 2 - 35, y: stick.y + stick.height / 2};
  await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[finger]});
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').inputController.virtualMoveX < 0);
  await page.setViewportSize({width:390,height:844});
  await button('Weiterspielen').waitFor();
  await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  assert.equal(await scene(s => s.inputController.virtualMoveX), 0);
  await cdp.detach();
  await button('Weiterspielen').tap();

  // A legacy save without an active attempt must not lose both crates forever.
  await page.reload();
  await page.evaluate(() => {
    const key = 'igel_beutezug_save_v1';
    const old = JSON.parse(localStorage.getItem(key));
    delete old.attempt;
    delete old.looseLoot;
    delete old.cutCircuits;
    old.brokenCrates = ['cr_sexten_1', 'cr_sexten_2'];
    old.collectedStashes = ['hd_sexten_rafters', 'hid_sexten'];
    localStorage.setItem(key, JSON.stringify(old));
  });
  await resume();
  assert.ok(await scene(s => s.crateVisuals.has('cr_sexten_1') && s.crateVisuals.has('cr_sexten_2') &&
    s.dropVisuals.has('hd_sexten_rafters') && s.save.collectedStashes.includes('hid_sexten')));

  // Cut the detector before entering its cone. A clean getaway must survive reload
  // with the lantern still disabled and no forced stars.
  await page.setViewportSize({width:390,height:844});
  await page.reload();
  await button('Neues Spiel').tap();
  await button('Neuen Beutezug starten').tap();
  await next.waitFor();
  while (await next.isVisible()) await next.tap();
  await scene(s => {
    s.hedgehog.setFootPosition(15755, 390);
    s.stoney.teleportNear(15755, 390);
  });
  await page.locator('.igel-partner-menu').tap();
  await button(/Bewegungsmelder-Kabel/).tap();
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').save.cutCircuits.length);
  for (const [x, y] of [[15640, 525], [15460, 455]]) {
    await page.evaluate(([x, y]) => window.__igelGame.scene.getScene('BeutezugScene').hedgehog.setFootPosition(x,y), [x,y]);
    await page.locator('.igel-btn-interact[aria-label="Knacken"]').tap();
    await page.locator('.igel-btn-interact[aria-label="Knacken"]').waitFor({state:'hidden'});
  }
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').activeHeist.phase === 'getaway');
  await resume();
  assert.ok(await scene(s => s.activeHeist.phase === 'getaway' && !s.alarm.stars &&
    s.guards.find(g => g.def.id === 'gd_sexten_lantern').disabled));
  await scene(s => s.hedgehog.setFootPosition(16220,660));
  await page.locator('.igel-btn-interact[aria-label="Sichern"]').tap();
  await next.waitFor();
  assert.ok(await scene(s => s.save.completedMainQuests.includes('hq_sexten')));
  assert.match(await page.locator('.bz-banner-card').textContent(), /Lautlos/);
  assert.deepEqual(errors, []);
  console.log('Orders, recovery, rotation, old saves and silent getaway passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
