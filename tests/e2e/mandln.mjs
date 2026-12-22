/** „Das Dreizehnte“ on a phone: count twelve stone men, follow the light through the fog, leave a stone. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8251}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const landscape = process.env.LANDSCAPE;
  const page = await browser.newPage({viewport:landscape ? {width:844,height:390} : {width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/' + name + '.png'});
  };
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const next = page.locator('.bz-dialogue-box button').last();
  const act = page.locator('.igel-btn-interact');
  const talk = async (name) => {
    await next.waitFor({timeout:20000});
    if (name) await shot(name);
    const lines = [];
    while (await next.isVisible()) {
      lines.push(await page.locator('.bz-dialogue-box').innerText());
      await next.tap();
      await page.waitForTimeout(80);
    }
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
  /** Walks there with the paws, as a player would, around the stones if need be. */
  const walk = async (x, y, reach) => {
    for (let i = 0; i < 90; i++) {
      const [d, dx, dy] = await scene((s, [x, y]) => {
        const f = s.hedgehog.getFootPosition();
        return [Math.hypot(x - f.x, y - f.y), x - f.x, y - f.y];
      }, [x, y]);
      if (d < reach || await next.isVisible()) return;
      for (const [key, on] of [['KeyD', dx > 6], ['KeyA', dx < -6], ['KeyS', dy > 6], ['KeyW', dy < -6]]) await (on ? page.keyboard.down(key) : page.keyboard.up(key));
      await page.waitForTimeout(90);
    }
  };
  const letGo = async () => {
    for (const key of ['KeyD', 'KeyA', 'KeyS', 'KeyW']) await page.keyboard.up(key);
  };

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  await scene(s => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten', 'hq_eisacktal', 'hq_kaltern', 'hq_meran']) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal', 'kaltern', 'meran']) s.unlockRegionWest(r);
    s.activeHeist = null;
  });

  await go(6920, 470, 1600);
  await shot('mandln-meadow');
  assert.equal(await scene(s => s.mandln.small.length), 0, 'bare grass in the middle');
  await go(6786, 486);
  await shot('mandln-toad');
  await act.tap();
  assert.match(await talk('mandln-intro'), /Zwölf müssen es sein/);
  await page.waitForTimeout(200);
  assert.match(await scene(s => s.hud.objectiveEl.textContent), /^Mandln zählen: 1 von 12/, 'the one beside her counts at once');

  const stones = await scene(s => s.mandln.stones.map(m => [m.home.x, m.home.y]));
  assert.equal(stones.length, 12);
  for (const [i, [x, y]] of stones.entries()) {
    await go(x + 20, y + 16, 110);
    if (i === 4) await shot('mandln-count');
    assert.equal(await scene((s, i) => s.mandln.stones[i].counted, i), true);
  }
  assert.match(await talk('mandln-twelve'), /wer steht in der Mitte/);
  // A stone is solid: walking straight at it leads around it.
  const [sx, sy] = await scene(s => { const f = s.mandln.keepOut(6890, 401); return [f.x, f.y]; });
  assert.ok(Math.hypot(sx - 6890, sy - 400) > 9);

  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').mandln.fog > 0.95, null, {timeout:15000});
  await shot('mandln-fog');
  assert.equal(await scene(s => s.mandln.hush), true);
  for (let i = 0; i < 160 && !(await next.isVisible()); i++) {
    const [x, y, at] = await scene(s => s.mandln.wisp ? [s.mandln.wisp.x, s.mandln.wisp.y, s.mandln.wisp.at] : [6930, 486, 7]);
    await walk(x, y, 30);
    if (at === 3 && !walk.seen) {
      walk.seen = true;
      await letGo();
      await shot('mandln-light');
    }
    await page.waitForTimeout(60);
  }
  await letGo();
  const heart = await talk('mandln-heart');
  assert.match(heart, /Die stehen jetzt näher/);
  const pick = page.getByRole('button', {name:/Den letzten Winter/});
  await pick.waitFor();
  await shot('mandln-pick');
  // Not yet is allowed, and she waits.
  await page.getByRole('button', {name:'Noch nicht'}).tap();
  await page.waitForTimeout(500);
  await shot('mandln-ring');
  await act.tap();
  await pick.tap();
  assert.match(await talk(), /Der ist für die/);
  assert.match(await talk('mandln-after'), /einer mit Schwanz[\s\S]*Barbara Pachler/);
  await page.waitForTimeout(700);
  assert.deepEqual(await scene(s => [s.save.completedSideQuests.includes('sq_stoanerne_mandln'), s.save.unlockedTrophies.includes('tr_dreizehn'), s.mandln.stage, s.mandln.fog < 0.06]),
    [true, true, 'done', true]);
  assert.ok(await scene(s => s.mandln.stones.every(m => m.sprite.x === m.home.x && m.sprite.y === m.home.y)), 'everybody is back in place');
  await page.waitForTimeout(3000);
  await shot('mandln-done');
  await go(6786, 486);
  await act.tap();
  assert.match(await talk(), /Denen glaube ich/);
  assert.deepEqual(errors, []);
  console.log('Mandln: twelve counted, the fog, the light, the stone and the thirteenth work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
