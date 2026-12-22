/** „Abgetaucht“ on a phone: the ranger and two drones (PART=1), the light, the rainbow and a no (PART=2). */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const landscape = process.env.LANDSCAPE, part = process.env.PART;
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8264 + (landscape ? 1 : 0) + (part === '2' ? 2 : 0)}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:landscape ? {width:844,height:390} : {width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/karer-' + name + '.png'});
  };
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const until = (test, timeout = 40000) => page.waitForFunction(`(${test})(window.__igelGame.scene.getScene('BeutezugScene'))`, null, {timeout});
  const next = page.locator('.bz-dialogue-box button').last();
  const act = page.locator('.igel-btn-interact');
  const talk = async (name) => {
    await next.waitFor({timeout:30000});
    if (name) await shot(name);
    const lines = [];
    while (await next.isVisible()) {
      lines.push(await page.locator('.bz-dialogue-box').innerText());
      await next.tap();
      await page.waitForTimeout(80);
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
  const letGo = async () => {
    for (const key of ['KeyD', 'KeyA', 'KeyS', 'KeyW']) await page.keyboard.up(key);
  };
  /** Walks there on its own paws. */
  const walk = async (x, y, reach = 14) => {
    for (let i = 0; i < 160; i++) {
      const [dx, dy, open] = await scene((s, [x, y]) => { const f = s.hedgehog.getFootPosition(); return [x - f.x, y - f.y, s.hud.isDialogueOpen]; }, [x, y]);
      if (Math.hypot(dx, dy) < reach || open) break;
      for (const [key, on] of [['KeyD', dx > 7], ['KeyA', dx < -7], ['KeyS', dy > 7], ['KeyW', dy < -7]]) await (on ? page.keyboard.down(key) : page.keyboard.up(key));
      await page.waitForTimeout(60);
    }
    await letGo();
  };

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  // Part 1 leaves the Buschenschank next door undone: its job must not cut in at the lake.
  await scene((s, part) => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten', ...part === '1' ? [] : ['hq_eisacktal']]) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal']) s.unlockRegionWest(r);
    s.activeHeist = null;
  }, part);

  await go(10162, 540, 1800);
  await shot('shore');
  if (part !== '2') {
    await go(10160, 516);
    await act.tap();
    assert.match(await talk('guests'), /drei Einhörner/);
    await go(10272, 552);
    await act.tap();
    assert.match(await talk(), /Bei der Polizei/);
    // Nobody swims here either.
    await go(10110, 462);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await letGo();
    const y = await scene(s => s.hedgehog.getFootPosition().y);
    assert.ok(y > 420, 'the paws stay on the shore: ' + y);
  }
  await go(10016, 572);
  await act.tap();
  assert.match(await talk('intro'), /keinen Wald[\s\S]*Juwelenhändler/);
  assert.equal(await scene(s => s.karer.stage), 'ranger');
  assert.match(await scene(s => s.hud.objectiveEl.textContent), /Ranger/);

  if (part !== '2') {
    await go(10272, 552);
    assert.match(await act.innerText(), /Fragen/);
    await act.tap();
    assert.match(await talk('ranger'), /Das sagt hier jeder/);
    for (const [n, x] of [[0, 10092], [1, 10236]]) {
      assert.match(await scene(s => s.hud.objectiveEl.textContent), new RegExp(`Drohnen zum Ranger: ${n} von 2`));
      await go(x, 452);
      await until(`s => s.karer.drones[${n}].following`);
      await page.waitForTimeout(500);
      if (!n) await shot('drone');
      await walk(10240, 520);
      assert.match(await talk(n ? undefined : 'caught'), n ? /Fünf Scherben, einmal rund ums Ufer/ : /Also Drohne/);
    }
    assert.equal(await scene(s => s.karer.stage), 'light');
  } else {
    await scene(s => { s.karer.caught = 2; for (const d of s.karer.drones) { d.caught = true; d.gone = 1; } s.karer.setUpShards(); });
  }
  await page.waitForTimeout(1500);
  assert.match(await scene(s => s.hud.objectiveEl.textContent), /1 von 7 Farben/);
  await go(10346, 318);
  assert.match(await act.innerText(), /Drehen/);
  await act.tap();
  await page.waitForTimeout(500);
  assert.equal(await scene(s => s.activeHeist), null);
  assert.ok(await scene(s => s.karer.light.path.length >= 2), 'the first turn sends the light on');
  await shot('light');

  if (part !== '1') {
    // Straight over the front and back: 0 > 3 > 1 > 2 > 4 and into the middle.
    const spots = [[10346, 318], [10162, 466], [9975, 318], [10312, 434], [10012, 434]];
    for (const [i, aim] of [[3, 1], [1, 2], [2, 4]]) {
      await go(...spots[i]);
      for (let k = 0; k < 5 && await scene((s, [i, aim]) => s.karer.light.path.at(-1) === i || s.karer.light.path[s.karer.light.path.indexOf(i) + 1] !== aim, [i, aim]); k++) {
        await act.tap();
        await page.waitForTimeout(320);
      }
    }
    await go(...spots[4]);
    assert.match(await scene(s => s.hud.objectiveEl.textContent), /7 von 7 Farben/);
    await shot('almost');
    for (let k = 0; k < 5 && await scene(s => s.karer.stage === 'light'); k++) {
      await act.tap();
      await page.waitForTimeout(320);
    }
    assert.equal(await scene(s => s.karer.stage), 'rainbow');
    await page.keyboard.down('KeyD');
    await until(s => s.karer.shown > 0.55);
    await shot('growing');
    await letGo();
    assert.ok(await scene(s => Math.abs(s.hedgehog.getFootPosition().x - 10012) < 12), 'everybody stands and looks');
    await until(s => s.karer.shown === 1);
    await shot('rainbow');
    assert.match(await talk('nymph'), /vergessen, dich zu verkleiden[\s\S]*Was genau war daran unklar/);
    assert.match(await talk('done'), /Hat der eine Genehmigung[\s\S]*Auf die wartet sie noch/);
    await page.waitForTimeout(900);
    assert.deepEqual(await scene(s => [s.save.completedSideQuests.includes('sq_karersee_regenbogen'), s.save.unlockedTrophies.includes('tr_ganzer_satz'), s.karer.stage]), [true, true, 'done']);
    // She looks out again, for whoever only wants to look.
    await scene(s => { s.karer.upSec = 0; });
    await go(10162, 462);
    await until(s => s.karer.risen === 1 && s.currentContext?.shortLabel === 'Ratschen');
    await shot('later');
    await act.tap();
    assert.match(await talk(), /Schauen ist in Ordnung/);
    // Loaded again, the rainbow is still up and nobody asks for it twice.
    await scene(s => { s.checkpoint(); s.scene.restart({...s.initData, loadSaved:true}); });
    await page.waitForTimeout(600);
    await until(s => s.scene.isActive() && s.karer?.stage === 'done');
    if (await next.isVisible()) await talk();
    await go(10162, 300, 1500);
    assert.deepEqual(await scene(s => [s.karer.shown, s.karer.light.whole, s.karer.objective, s.sideQuestMarkers.has('sq_karersee_regenbogen')]), [1, true, null, false]);
    await shot('again');
  }
  assert.deepEqual(errors, []);
  console.log('Karersee' + (part ? ' part ' + part : '') + ': ranger, drones, light, rainbow and the nymph work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
