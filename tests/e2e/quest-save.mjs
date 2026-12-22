/** A reload in the middle of a side quest: everything stands where it stood, on a phone and in a browser that has thrown the page away. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8274}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const until = test => page.waitForFunction(`(${test})(window.__igelGame.scene.getScene('BeutezugScene'))`, null, {timeout:20000});
  const next = page.locator('.bz-dialogue-box button').last();
  const act = page.locator('.igel-btn-interact');
  const talk = async () => {
    await next.waitFor({timeout:20000});
    const lines = [];
    while (await next.isVisible()) {
      lines.push(await page.locator('.bz-dialogue-box').innerText());
      await next.tap();
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(250);
    return lines.join('\n');
  };
  const go = async (x, y, wait = 400) => {
    await scene((s, [x, y]) => {
      s.hedgehog.setFootPosition(x, y);
      s.stoney.teleportNear(x, y);
      s.cameras.main.centerOn(x, y);
    }, [x, y]);
    await page.waitForTimeout(wait);
  };
  /** Nobody asks the game to save: it has to have done so by itself. */
  const reload = async () => {
    await page.waitForTimeout(900);
    await page.reload();
    await page.getByRole('button', {name:/Weiter|Fortsetzen/}).first().tap();
    await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
    await page.waitForTimeout(500);
  };
  const text = () => scene(s => s.hud.objectiveEl.textContent);
  const saved = id => page.evaluate(id => JSON.parse(localStorage.getItem('igel_beutezug_save_v1')).jobs?.[id] ?? null, id);

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  await scene(s => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten', 'hq_eisacktal', 'hq_kaltern', 'hq_meran', 'hq_vinschgau']) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal', 'kaltern', 'meran', 'vinschgau']) s.unlockRegionWest(r);
    s.activeHeist = null;
  });

  // The stone men: three of twelve counted.
  await go(6786, 486, 1200);
  await act.tap();
  await talk();
  const stones = await scene(s => s.mandln.stones.map(m => [m.home.x, m.home.y]));
  for (const [x, y] of stones.filter((_, i) => i % 5 === 1)) await go(x + 20, y + 16, 150);
  const counted = await scene(s => s.mandln.count);
  assert.ok(counted >= 3 && counted < 12);
  await reload();
  assert.match(await text(), new RegExp('^Mandln zählen: ' + counted + ' von 12'));

  // All of them, and gone in the fog: the light is there again. Then in the middle of them.
  await scene(s => { for (const m of s.mandln.stones) m.counted = true; s.mandln.startFog(s.hedgehog.getFootPosition()); });
  await reload();
  assert.equal(await scene(s => s.mandln.stage), 'fog');
  await go(6900, 560, 300);
  await until(s => s.mandln.wisp);
  await scene(s => { s.mandln.dropWisp(); s.mandln.standAround(); });
  await reload();
  assert.equal(await scene(s => s.mandln.stage), 'heart');
  await go(6912, 470, 700);
  assert.match(await act.innerText(), /Stein/);

  // Kept while the others go on: Villnöss, the ranger and his drones, the light.
  await scene(s => { s.villnoess.begin(); s.karer.begin(); s.karer.stage = 'drones'; s.karer.drones[0].caught = true; s.karer.caught = 1; });
  await go(10100, 560, 900);
  await reload();
  assert.deepEqual(await scene(s => [s.mandln.stage, s.villnoess.stage, s.karer.stage, s.karer.caught]), ['heart', 'hold', 'drones', 1]);
  await scene(s => { for (const d of s.karer.drones) { d.caught = true; d.gone = 9; } s.karer.setUpShards(); s.karer.turn(1); s.karer.turn(3); });
  const turns = await scene(s => [...s.karer.turns]);
  await reload();
  assert.deepEqual(await scene(s => [s.karer.stage, ...s.karer.turns]), ['light', ...turns]);
  assert.equal(await scene(s => s.karer.shards.every(p => p.visible)), true);

  // In the middle of the lake: back on dry land, and the boat hangs on its rope.
  await scene(s => { s.prags.begin(); s.save.trackedQuestId = 'sq_pragser_boot'; s.prags.sendSwan(); });
  await go(13680, 474, 700);
  await act.tap();
  await until(s => s.prags.rowing);
  await scene(s => s.prags.boat.place(13900, 330));
  await reload();
  assert.deepEqual(await scene(s => [s.prags.stage, s.prags.rowing, s.hedgehog.getFootPosition().y > 460]), ['steal', false, true]);
  assert.match(await text(), /Boot sechs hängt/);
  assert.equal(await act.innerText(), 'Ablegen');
  // Terence is home already: only the swan has to hear about it.
  await scene(s => { s.prags.stage = 'home'; });
  await reload();
  assert.match(await text(), /Melde Boot sechs/);
  await go(13680, 482);
  await act.tap();
  assert.match(await talk(), /ICH HAB ES GEWUSST/);
  assert.equal(await scene(s => s.save.completedSideQuests.includes('sq_pragser_boot')), true);
  await reload();
  assert.equal(await saved('sq_pragser_boot'), null, 'done is done');
  assert.equal(await scene(s => s.prags.stage), 'done');

  // One of three things for Bill Murmel, and the camera for Chiara Pfauragni.
  await scene(s => { s.spawnWorldSideSubTargets('sq_bill_murmel'); s.secedaStage = 'camera'; });
  await go(14950, 392, 500);
  assert.equal(await scene(s => s.sideSubTargets.filter(t => !t.done).length), 2);
  await reload();
  assert.equal(await scene(s => s.sideSubTargets.length), 2);
  assert.equal(await scene(s => s.secedaStage), 'camera');
  await go(15095, 397, 400);
  await go(15040, 497, 400);
  await talk();
  assert.equal(await scene(s => s.save.completedSideQuests.includes('sq_bill_murmel')), true);

  // A new game knows nothing of all this.
  await page.reload();
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.getByRole('button', {name:'Neuen Beutezug starten'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await page.waitForTimeout(500);
  assert.deepEqual(await scene(s => [s.mandln.stage, s.villnoess.stage, s.karer.stage, Object.keys(s.save.jobs ?? {}).length]), ['open', 'open', 'open', 0]);
  assert.deepEqual(errors, []);
  console.log('Quest save: seven side quests go on after a reload where they stopped');
} finally { await browser?.close(); await new Promise(resolve => server.httpServer.close(resolve)); }
process.exit(0);
