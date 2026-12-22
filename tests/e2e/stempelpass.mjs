/** The stamp pass on a phone: Meran and Laas (PART=1), the Stilfser Joch, Marienberg, Plamort and the full pass (PART=2). */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const landscape = process.env.LANDSCAPE, part = process.env.PART;
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8268 + (landscape ? 1 : 0) + (part === '2' ? 2 : 0)}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:landscape ? {width:844,height:390} : {width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/west-' + name + '.png'});
  };
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const until = (test, timeout = 40000) => page.waitForFunction(`(${test})(window.__igelGame.scene.getScene('BeutezugScene'))`, null, {timeout});
  const next = page.locator('.bz-dialogue-box button').last();
  const act = page.locator('.igel-btn-interact');
  const talk = async () => {
    await next.waitFor({timeout:30000});
    const lines = [];
    // One talk opens the next: the last words, then the guest book.
    for (let quiet = 0; quiet < 3;) {
      if (await next.isVisible()) {
        quiet = 0;
        lines.push(await page.locator('.bz-dialogue-box').innerText());
        await next.tap();
      } else quiet++;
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
  const foot = () => scene(s => { const f = s.hedgehog.getFootPosition(); return [f.x, f.y]; });
  const letGo = async () => {
    for (const key of ['KeyD', 'KeyA', 'KeyS', 'KeyW']) await page.keyboard.up(key);
  };
  const steer = async (dx, dy) => {
    for (const [key, on] of [['KeyD', dx > 7], ['KeyA', dx < -7], ['KeyS', dy > 7], ['KeyW', dy < -7]]) await (on ? page.keyboard.down(key) : page.keyboard.up(key));
  };
  const objective = () => scene(s => s.hud.objectiveEl.textContent);
  const stamps = () => scene(s => s.save.stamps ?? []);
  /** Goes there, looks, and has the first talk. */
  const meet = async (name, x, y, words) => {
    await go(x, y, 1500);
    await shot(name);
    assert.match(await act.innerText(), /Reden/);
    await act.tap();
    assert.match(await talk(), words);
  };

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  // The heists of Meran and the Vinschgau stay undone: none of them may cut in on somebody with a stamp.
  await scene((s, part) => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten', 'hq_eisacktal', 'hq_kaltern']) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal', 'kaltern', 'meran', 'vinschgau', 'reschensee']) if (!s.save.unlockedRegions.includes(r)) s.save.unlockedRegions.push(r);
    for (const r of ['pustertal', 'eisacktal', 'kaltern', 'meran', 'vinschgau']) s.unlockRegionWest(r);
    if (part === '2') {
      s.save.stamps = ['schloss', 'laerche', 'partschins', 'laas'];
      for (const id of s.save.stamps) { s.west.stamps.add(id); s.west.names.get(id)?.destroy(); s.west.names.delete(id); }
    }
    s.activeHeist = null;
  }, part);

  if (part !== '2') {
    // --- Trauttmansdorff: first too slow, then beside her ---
    await meet('schloss', 6440, 420, /Dann sind Sie die Ersten seit 1870[\s\S]*Kommen Sie mit/);
    assert.match(await objective(), /Bleib an Sisi dran/);
    await until(s => s.west.task === null, 9000);
    assert.deepEqual(await stamps(), []);
    await act.tap();
    await talk();
    for (let i = 0; i < 260 && await scene(s => s.west.task === 'schloss' && !s.west.finishing); i++) {
      await steer(...await scene(s => { const f = s.hedgehog.getFootPosition(); return [s.west.sisi.x - f.x, s.west.sisi.y + 6 - f.y]; }));
      if (i === 40) await shot('stroll');
      await page.waitForTimeout(50);
    }
    await letGo();
    assert.match(await talk(), /Hofdamen gekündigt[\s\S]*Sieben Felder, alle leer[\s\S]*nach Gefühl/);
    assert.deepEqual(await stamps(), ['schloss']);
    await page.waitForTimeout(500);
    assert.match(await objective(), /Stempelpass: 1 von 7/);
    await go(6440, 420);
    assert.match(await act.innerText(), /Ratschen/);

    // --- The larch: one wrong number, then manners ---
    await meet('laerche', 5400, 632, /der Baum nicht mehr mit dem Labor/);
    const answer = name => page.locator('.bz-choice-btn', {hasText:name}).tap();
    await page.waitForTimeout(200);
    await shot('raten');
    await answer('Achthundertfünfzig');
    assert.match(await talk(), /Du bist vom Labor/);
    assert.match(await act.innerText(), /Schätzen/);
    await act.tap();
    await answer('So was fragt man nicht');
    assert.match(await talk(), /War immer die Vernünftige[\s\S]*Günther sagt, doch/);

    // --- Partschins: five lines ---
    await meet('partschins', 4896, 430, /aus Holz[\s\S]*Bruder[\s\S]*Haut rein/i);
    await go(4928, 434);
    for (let k = 1; k <= 5; k++) {
      assert.match(await act.innerText(), /Tippen/);
      await act.tap();
      await until(`s => s.west.step === ${k}`);
      await page.waitForTimeout(560);
      if (k === 4) await shot('brief');
    }
    assert.match(await talk(), /abgebrochenen Nadeln[\s\S]*Von wem[\s\S]*sell woll/);

    // --- Laas: three rolls into the block ---
    await meet('laas', 4304, 580, /Ich habe Hufe/);
    for (let k = 1; k <= 3; k++) {
      await go(4330, 556);
      await page.keyboard.down('KeyD');
      await page.waitForTimeout(180);
      await scene(s => s.inputController.queueVirtualCurl());
      // Where it stands at the very moment of the bump; with the key still down it slides round the block afterwards.
      const x = await (await page.waitForFunction(k => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.west.step === k && s.hedgehog.getFootPosition().x;
      }, k, {timeout:6000})).jsonValue();
      await letGo();
      assert.ok(x < 4384 - 15, 'the block stands: ' + x);
      await page.waitForTimeout(250);
      await shot('marmor-' + k);
    }
    assert.match(await talk(), /Es war ein Igel[\s\S]*Ruhig hier/);
    assert.deepEqual(await stamps(), ['schloss', 'laerche', 'partschins', 'laas']);
    await go(4330, 580, 500);
    await shot('igel');
  } else {
    // --- The Stilfser Joch: straight from stone to stone ---
    await meet('stelvio', 3690, 604, /Sie sind innen/);
    for (let i = 0; i < 460 && await scene(s => s.west.task === 'stelvio' && !s.west.finishing); i++) {
      await steer(...await scene(s => { const f = s.hedgehog.getFootPosition(), t = s.west.target() ?? {x:f.x, y:f.y}; return [t.x - f.x, t.y + 12 - f.y]; }));
      if (i === 60) await shot('kehren');
      await page.waitForTimeout(40);
    }
    await letGo();
    assert.match(await talk(), /(innen gefahren|Keine Schande)[\s\S]*Bratwurst[\s\S]*HERRLICH/);

    // --- Marienberg: fidgeting starts it over ---
    await meet('kloster', 2236, 444, /Eine davon sind Sie/);
    await until(s => s.west.still > 2.4, 20000);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(160);
    await letGo();
    assert.ok(await scene(s => s.west.still < 1), 'from the beginning');
    await until(s => s.west.still > 4.6, 30000);
    await shot('stille');
    assert.match(await talk(), /Einer von Ihnen hat es geschafft[\s\S]*Suche meine Frau/);

    // --- Plamort: concrete holds, and then there is no gap ---
    await go(1602, 590);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(700);
    await letGo();
    const [, y] = await foot();
    assert.ok(y > 556, 'nobody walks through concrete: ' + y);
    await meet('plamort', 1738, 524, /Die Ferienwohnungen[\s\S]*Können Sie so aussehen/);
    await go(1680, 552);
    await scene(s => s.inputController.queueVirtualCurl());
    await until(s => s.west.still > 0.5, 8000);
    await shot('luecke');
    assert.match(await talk(), /Die Sperre ist geschlossen[\s\S]*Die Jacke ist weg[\s\S]*Nadeln hab ich/);
    await page.waitForTimeout(700);
    assert.deepEqual(await scene(s => [s.save.stamps.length, s.save.completedSideQuests.includes('sq_stempelpass_west'), s.save.unlockedTrophies.includes('tr_wandernadel')]), [7, true, true]);
    await shot('fertig');
    // Loaded again: all stamps in, everybody still there for a word.
    await scene(s => { s.checkpoint(); s.scene.restart({...s.initData, loadSaved:true}); });
    await page.waitForTimeout(600);
    await until(s => s.scene.isActive() && s.west?.stamps.size === 7);
    if (await next.isVisible()) await talk();
    await go(4330, 580, 900);
    assert.deepEqual(await scene(s => [s.west.block.texture.key, s.west.names.size, s.west.objective]).then(([key, ...rest]) => [/marmorblock-3/.test(key) || key, ...rest]), [true, 0, null]);
    await go(2236, 444);
    await act.tap();
    assert.match(await talk(), /Voll gutes Gespräch/);
  }
  assert.deepEqual(errors, []);
  console.log('Stempelpass' + (part ? ' part ' + part : '') + ': the places, their jobs and the stamps work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
