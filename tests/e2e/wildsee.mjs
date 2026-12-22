/** „Boot neun, bitte zurück“ on a phone: the swan and three pictures too many (PART=1), across the lake and home again (PART=2). */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const landscape = process.env.LANDSCAPE, part = process.env.PART;
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8258 + (landscape ? 1 : 0) + (part === '2' ? 2 : 0)}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:landscape ? {width:844,height:390} : {width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/' + name + '.png'});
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
  /** Rows there with the oars, as a player would. */
  const row = async (x, y, reach, during) => {
    for (let i = 0; i < 400; i++) {
      const [dx, dy, open] = await scene((s, [x, y]) => [x - s.prags.boat.x, y - s.prags.boat.y, s.hud.isDialogueOpen], [x, y]);
      if (Math.hypot(dx, dy) < reach || open) break;
      for (const [key, on] of [['KeyD', dx > 14], ['KeyA', dx < -14], ['KeyS', dy > 9], ['KeyW', dy < -9]]) await (on ? page.keyboard.down(key) : page.keyboard.up(key));
      await during?.(i);
      await page.waitForTimeout(90);
    }
    await letGo();
  };

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  await scene(s => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten']) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal']) s.unlockRegionWest(r);
    s.activeHeist = null;
  });

  await go(13800, 602, 1800);
  await shot('wildsee-shore');
  if (part !== '2') {
    await go(13738, 590);
    await act.tap();
    assert.match(await talk(), /Schlange/);
    await go(13684, 520);
    await act.tap();
    assert.match(await talk(), /vierzehn Grad/);
    // Swimming is not allowed.
    await go(13768, 556);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await letGo();
    const wet = await scene(s => { const f = s.hedgehog.getFootPosition(); return [f.x, f.y]; });
    assert.ok(wet[1] > 520, 'the paws stay on the shore: ' + wet);
  }
  await go(13862, 604);
  await act.tap();
  assert.match(await talk('wildsee-intro'), /Seit 2011/);
  await go(13684, 520);
  assert.match(await scene(s => s.hud.objectiveEl.textContent), /Schwan/);
  await act.tap();
  assert.match(await talk('wildsee-swan'), /Wir haben nur acht Boote/);
  assert.equal(await scene(s => s.prags.stage), 'steal');
  await go(13680, 474);
  assert.match(await act.innerText(), /Ablegen/);
  await act.tap();
  await until(s => s.prags.rowing);

  if (part !== '2') {
    // Into the picture of the first boat, three times.
    await row(13790, 420, 40);
    await scene(s => { for (const o of s.prags.others) { o.shots = 0; o.clock = o.idle - 0.2; } });
    await until(s => s.prags.others[0].clock > s.prags.others[0].idle + 1.2);
    await shot('wildsee-picture');
    await until(s => s.prags.pictures > 0);
    assert.match(await scene(s => s.hud.objectiveEl.textContent), /Auf Fotos: \d von 3/);
    for (let i = 0; i < 60 && !(await next.isVisible()); i++) {
      await scene(s => {
        const o = s.prags.others[0];
        if (o.clock < o.idle) { o.shots = 0; o.clock = o.idle - 0.05; o.bumped = 0; s.prags.boat.place(o.boat.x + 20, o.boat.y + 60); }
      });
      await page.waitForTimeout(500);
    }
    assert.match(await talk('wildsee-caught'), /auf drei Fotos und auf keiner Liste/);
    assert.deepEqual(await scene(s => [s.prags.stage, s.prags.rowing]), ['steal', false]);
    assert.ok(await scene(s => Math.abs(s.hedgehog.getFootPosition().x - 13680) < 14), 'back on the jetty');
  }
  if (part !== '1') {
    if (part !== '2') {
      // Caught and put ashore: boat nine is still there to be taken.
      await go(13680, 474);
      await act.tap();
      await until(s => s.prags.rowing);
    }
    // Across, with the phones down: whether anybody aims is a matter of timing, and of the rules in the unit test.
    await scene(s => { for (const o of s.prags.others) o.clock = -500; });
    await row(13850, 420, 40);
    await shot('wildsee-rowing');
    const [vx] = await scene(s => [Math.hypot(s.prags.velocity.x, s.prags.velocity.y)]);
    assert.ok(vx > 15, 'it glides on: ' + vx);
    await row(13960, 330, 50);
    await row(14058, 224, 30);
    await until(s => s.currentContext?.shortLabel === 'Klopfen');
    await shot('wildsee-door');
    await act.tap();
    assert.match(await talk('wildsee-knock'), /Du wolltest nur kurz weg/);
    await until(s => s.prags.tor.alpha > 0.95);
    assert.match(await talk('wildsee-open'), /Jetzt kommen alle|jetzt kommen alle/);
    await until(s => !s.prags.terence);
    assert.equal(await scene(s => s.prags.stage), 'home');
    await row(13920, 330, 40);
    await until(s => s.prags.trumpeted && s.prags.crowd === 0);
    await page.waitForTimeout(3200);
    await shot('wildsee-home');
    await row(13800, 420, 50);
    await row(13756, 460, 40);
    await until(s => s.currentContext?.shortLabel === 'Anlegen');
    await act.tap();
    await page.waitForTimeout(150);
    const [stoneyX, stoneyY] = await scene(s => [s.stoneySprite.x, s.stoneySprite.y]);
    assert(Math.abs(stoneyX - 13680) <= 13 && stoneyY > 462 && stoneyY < 540, `Stoney stands on the jetty, not on the water: ${stoneyX}, ${stoneyY}`);
    assert.match(await talk('wildsee-done'), /ICH HAB ES GEWUSST[\s\S]*Reich der Fanes/);
    await page.waitForTimeout(700);
    assert.deepEqual(await scene(s => [s.save.completedSideQuests.includes('sq_pragser_boot'), s.save.unlockedTrophies.includes('tr_nur_kurz_weg'), s.prags.stage, s.prags.rowing]),
      [true, true, 'done', false]);
    // The boat stays: a round without a reason.
    await go(13680, 474, 600);
    await act.tap();
    await until(s => s.prags.rowing && s.prags.stage === 'done');
  }
  assert.deepEqual(errors, []);
  console.log('Wildsee' + (part ? ' part ' + part : '') + ': swan, pictures, crossing, door and the way home work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
