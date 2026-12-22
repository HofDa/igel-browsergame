/** „Es geht hurtig durch Fleiß“ on a phone (or DESKTOP=1): five sparrows, a wrong song, a reload, the right one, and eight pretzels. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const landscape = process.env.LANDSCAPE;
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8284 + (landscape ? 1 : 0) + (process.env.DESKTOP ? 4 : 0)}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage(process.env.DESKTOP ? {viewport:{width:1280,height:720}, hasTouch:true}
    : {viewport:landscape ? {width:844,height:390} : {width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/spatzen-' + name + '.png'});
  };
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const until = (test, timeout = 30000) => page.waitForFunction(`(${test})(window.__igelGame.scene.getScene('BeutezugScene'))`, null, {timeout});
  const next = page.locator('.bz-dialogue-box button').last();
  const act = async (label) => {
    if (label) await until(`s => s.currentContext?.shortLabel === '${label}'`);
    await (process.env.DESKTOP ? page.keyboard.press('KeyF', {delay:60}) : page.locator('.igel-btn-interact').tap());
  };
  const talk = async (name) => {
    await next.waitFor({timeout:30000});
    if (name) await shot(name);
    const lines = [];
    while (await next.isVisible()) {
      lines.push(await page.locator('.bz-dialogue-box').innerText());
      await next.tap();
      await page.waitForTimeout(60);
    }
    return lines.join('\n');
  };
  const go = async (x, y, wait = 250) => {
    await scene((s, [x, y]) => {
      s.hedgehog.setFootPosition(x, y);
      s.stoney.teleportNear(x, y);
      s.cameras.main.centerOn(x, y);
    }, [x, y]);
    await page.waitForTimeout(wait);
  };
  const goal = () => scene(s => s.hud.objectiveEl.textContent);
  const watched = () => until(s => !s.spatzen.watching);

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  await scene(s => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten', 'hq_eisacktal']) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal']) s.unlockRegionWest(r);
    s.activeHeist = null;
  });

  await go(10660, 1150, 1900);
  await shot('square');
  // The fans wait for somebody else.
  await go(10618, 1246);
  await act('Ratschen');
  assert.match(await talk('fans'), /das sind Spatzen. Ich meine die Spatzen/);
  // Nobody walks through the church, the tower or a beer table.
  await go(10402, 1130);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  assert.ok(await scene(s => s.hedgehog.getFootPosition().y >= 1107), 'the church is solid');

  await go(10556, 1156);
  await act();
  assert.match(await talk('intro'), /Die habe ich mir größer vorgestellt[\s\S]*hurtig durch Fleiß[\s\S]*immer wegwollen/);
  assert.equal(await scene(s => s.spatzen.stage), 'seats');
  assert.match(await goal(), /Liedtafel: 0 von 5/);
  await go(10679, landscape || process.env.DESKTOP ? 1196 : 1006);
  await act('Lesen');
  assert.match(await talk(), /Bitte nicht mitsingen/);
  await go(10504, 1108);
  await act('Läuten');
  await page.waitForTimeout(700);
  await shot('bells');

  // As they sit now nobody likes it.
  await go(10556, 1152);
  await act('Einsatz');
  assert.match(await talk('wrong'), /Neu mag ich nicht/);
  await watched();

  const col = [10615, 10647, 10679, 10711, 10743];
  const whistle = async (i, n) => {
    await go(col[i], 1106, 350);
    for (let k = 0; k < n; k++) {
      await act('Pfeifen');
      await page.waitForTimeout(260);
    }
  };
  // From left to right, as one reads. The neighbour goes along.
  await whistle(0, 1);
  assert.deepEqual(await scene(s => s.spatzen.seats), [0, 0, 0, 4, 2]);
  await shot('whistle');
  await whistle(0, 1);
  await whistle(1, 1);
  assert.match(await goal(), /2 von 5/);
  // Whoever sits right still sits right after a reload.
  await scene(s => { s.checkpoint(); s.scene.restart({...s.initData, loadSaved:true}); });
  await page.waitForTimeout(600);
  await until(s => s.scene.isActive() && s.spatzen?.stage === 'seats');
  if (await next.isVisible()) await talk();
  assert.deepEqual(await scene(s => s.spatzen.seats), [1, 2, 1, 4, 2]);
  await go(10679, 1106, 900);
  assert.ok(await scene(s => s.spatzen.birds.every((b, i) => Math.abs(b.y - (1045 - s.spatzen.seats[i] * 10)) < 5)), 'and on its wire');
  await whistle(2, 2);
  await whistle(3, 1);
  await whistle(4, 2);
  assert.match(await goal(), /Einsatz/);
  await page.waitForTimeout(400);
  await shot('in-tune');
  await go(10556, 1152);
  await act('Einsatz');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1300);
  await page.keyboard.up('KeyD');
  assert.ok(await scene(s => Math.abs(s.hedgehog.getFootPosition().x - 10556) < 12), 'everybody listens');
  await shot('singing');
  assert.match(await talk('schunkeln'), /Das ist von gerade eben[\s\S]*Unterhaken/);
  await page.waitForTimeout(1900);
  await shot('sway');
  await until(s => s.spatzen.birds[0].stand === 'peck_s' && !s.spatzen.birds[0].steps.length);
  await shot('feast');
  assert.match(await talk('gone'), /Wo ist meine Breze[\s\S]*Mit Salz[\s\S]*Echt: Die Menschen, die so heißen wie wir[\s\S]*Erfunden/);
  await page.waitForTimeout(300);
  assert.deepEqual(await scene(s => [s.save.completedSideQuests.includes('sq_spatzen_kastelruth'), s.save.unlockedTrophies.includes('tr_mit_salz'), s.spatzen.stage, s.spatzen.watching, s.save.jobs?.sq_spatzen_kastelruth ?? null]),
    [true, true, 'done', false, null]);
  await until(s => s.spatzen.birds.every(b => b.y < 1060)); // back on the wires
  await go(10556, 1152, 400);
  await act('Ratschen');
  assert.match(await talk('later'), /In beiden Sprachen/);
  await scene(s => { s.checkpoint(); s.scene.restart({...s.initData, loadSaved:true}); });
  await page.waitForTimeout(600);
  await until(s => s.scene.isActive() && s.spatzen?.stage === 'done');
  if (await next.isVisible()) await talk();
  await go(10679, 1120, 900);
  assert.deepEqual(await scene(s => [s.spatzen.objective, s.spatzen.inTune, s.spatzen.pretzels.length, s.sideQuestMarkers.has('sq_spatzen_kastelruth')]), [null, true, 0, false]);
  await shot('after');
  assert.deepEqual(errors, []);
  console.log('Spatzen: the wires, a wrong song, the right one and the pretzels work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
process.exit(0);
