/** Play the extra heist in Dietenheim from the fence to the hideout, with one arrest on the way. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8246}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:{width:1000,height:640}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/' + name + '.png'});
  };
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const next = page.locator('.bz-dialogue-box button');
  const talk = async () => {
    await next.waitFor();
    const lines = [];
    while (await next.isVisible()) {
      lines.push(await page.locator('.bz-dialogue-box').innerText());
      await next.click();
      await page.waitForTimeout(80);
    }
    return lines.join('\n');
  };
  const go = (x, y) => scene((s, [x, y]) => {
    s.hedgehog.setFootPosition(x, y);
    s.cameras.main.centerOn(x, y);
  }, [x, y]);
  const heist = () => scene(s => s.activeHeist && {id:s.activeHeist.questId, phase:s.activeHeist.phase, loot:s.activeHeist.lootSecured});

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).click();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();

  // The garden keeps quiet until the Pustertal job is done.
  await scene(s => {
    s.save.completedMainQuests.push('hq_sexten');
    s.unlockRegionWest('pustertal');
    s.unlockRegionWest('eisacktal');
    s.activeHeist = null;
  });
  await go(12230, 655);
  await page.waitForTimeout(500);
  assert.notEqual((await heist())?.id, 'hq_gemuesegarten');
  await scene(s => s.save.completedMainQuests.push('hq_pustertal'));
  await next.waitFor();
  await page.waitForTimeout(400);
  await shot('kohl-intro');
  assert.match(await talk(), /Dalai Lahm/);
  assert.deepEqual(await heist(), {id:'hq_gemuesegarten', phase:'scout', loot:0});
  await page.waitForTimeout(1500);
  await shot('kohl-gate');

  // Caught inside: back in the hideout next door, and the garden is full again.
  await go(12340, 490);
  await scene(s => s.tryCrackNearbyCrates(12340, 470, 44));
  await page.waitForTimeout(300);
  await shot('kohl-inside');
  await scene(s => s.handleBusted());
  await page.waitForFunction(() => Math.abs(window.__igelGame.scene.getScene('BeutezugScene').hedgehog.getFootPosition().x - 11520) < 60);
  assert.equal(await scene(s => s.crateVisuals.has('cr_gemuese_2')), true);
  assert.equal((await heist()).loot, 0);

  // Second try: two containers and Stoney's drop fill the bag.
  for (const [id, x, y] of [['cr_gemuese_1', 12058, 498], ['cr_gemuese_2', 12340, 470]]) {
    await go(x, y + 20);
    await scene((s, [x, y]) => s.tryCrackNearbyCrates(x, y, 44), [x, y]);
    await page.waitForFunction(id => !window.__igelGame.scene.getScene('BeutezugScene').crateVisuals.has(id), id);
    await go(x, y);
    await page.waitForTimeout(500);
  }
  await go(12196, 470);
  await page.waitForTimeout(400);
  if ((await heist()).phase !== 'getaway') {
    await scene(s => s.stoney.command(s.collectStoneyCandidates().find(c => c.id === 'hd_gemuese_beans'), s.save));
    await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').activeHeist.phase === 'getaway');
  }
  if (await next.isVisible()) await talk();
  await go(11520, 660);
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  assert.match(await talk(), /Schneckenkorn kann auch Igel vergiften/);
  assert.deepEqual(await scene(s => [s.activeHeist, s.save.completedMainQuests.includes('hq_gemuesegarten')]), [null, true]);
  await go(12230, 655);
  await page.waitForTimeout(600);
  assert.equal(await heist(), null, 'it does not start twice');
  assert.deepEqual(errors, []);
  console.log('Kohl-Coup: offered after the Pustertal job, arrest, restock, loot and hideout work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
