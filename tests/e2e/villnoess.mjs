/** „Vier Minuten“ on a phone: one coach leaves on time (PART=1), the next one does not (PART=2). Without PART both, one after the other. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const landscape = process.env.LANDSCAPE, part = process.env.PART;
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8253 + (landscape ? 1 : 0) + (part === '2' ? 2 : 0)}});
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
  const go = async (x, y, wait = 200) => {
    await scene((s, [x, y]) => {
      s.hedgehog.setFootPosition(x, y);
      s.stoney.teleportNear(x, y);
      s.cameras.main.centerOn(x, y);
    }, [x, y]);
    await page.waitForTimeout(wait);
  };
  const label = () => page.locator('.igel-btn-interact').innerText();

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  await scene(s => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten', 'hq_eisacktal']) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal', 'kaltern']) s.unlockRegionWest(r);
    s.activeHeist = null;
  });

  /** The clock was seen running; the rest of the wait teaches nothing. */
  const hurry = () => scene(s => { s.villnoess.left = Math.min(s.villnoess.left, 0.4); });

  // An ordinary coach: out, eight pictures, in, gone.
  if (part !== '2') {
  await go(11170, 400);
  await until(s => s.villnoess.phase === 'stopped');
  await until(s => s.villnoess.guests.length === 8 && s.villnoess.guests.every(g => g.phone));
  await shot('villnoess-group');
  await act.tap();
  assert.match(await talk(), /Zwei Minuten/);
  await hurry();
  await until(s => s.villnoess.phase === 'away');
  assert.equal(await scene(s => s.villnoess.guests.length), 0, 'nobody is left behind');
  await shot('villnoess-empty');
  }

  await go(11146, 452);
  await act.tap();
  assert.match(await talk('villnoess-intro'), /Macht, dass einmal einer fünf bleibt/);
  assert.equal(await scene(s => s.villnoess.stage), 'hold');
  await page.waitForTimeout(300);
  assert.match(await scene(s => s.hud.objectiveEl.textContent), /auf den nächsten Bus/);

  // Doing only one thing is not enough: it drives off and everything starts over.
  if (part !== '2') {
  await until(s => s.villnoess.phase === 'stopped');
  await go(11092, 356);
  assert.match(await scene(s => s.hud.objectiveEl.textContent), /^Abfahrt in \d:\d\d: Mähdonna/);
  assert.match(await label(), /Kabel/);
  await act.tap();
  await until(s => !s.villnoess.open('kabel') && s.villnoess.phase === 'stopped');
  await shot('villnoess-clock');
  await hurry();
  await until(s => s.villnoess.phase === 'away', 60000);
  assert.equal(await scene(s => s.villnoess.done.size), 0);
  // The next coach waits, honking, for whoever still stands on the road.
  await until(s => s.villnoess.phase === 'arriving' && s.villnoess.busSpeed === 0);
  await go(11146, 452);
  }

  // The next one: the sheep first.
  if (part !== '1') {
  await until(s => s.villnoess.phase === 'stopped');
  await go(11040, 424);
  assert.match(await label(), /Schicken/);
  await act.tap();
  await go(11092, 356);
  await act.tap();
  await until(s => !s.villnoess.open('kabel'));
  await go(11300, 398);
  // From the moment he looks up again, so that the paw is quicker than his next look away.
  await until(s => !s.villnoess.flagWatched);
  await until(s => s.villnoess.flagWatched);
  await act.tap();
  assert.equal(await scene(s => s.villnoess.open('faehnchen')), true, 'not while he is looking');
  await until(s => !s.villnoess.flagWatched);
  await act.tap();
  assert.equal(await scene(s => s.villnoess.done.size), 3);
  await go(11120, 400);
  assert.match(await talk('villnoess-stuck'), /Ihr habt geknipst/);
  assert.ok(await scene(s => Math.hypot(s.villnoess.sheep().x - 10912, s.villnoess.sheep().y - 350) < 130), 'Mähdonna is at the bus');
  await until(s => s.villnoess.glow.alpha > 0.95);
  assert.equal(await scene(s => s.villnoess.guests.filter(g => g.phone).length), 0, 'and nobody takes a picture');
  await shot('villnoess-glow');
  assert.match(await talk('villnoess-looked'), /Das ist ja echt[\s\S]*Brillenschafe/);
  await page.waitForTimeout(600);
  assert.deepEqual(await scene(s => [s.save.completedSideQuests.includes('sq_villnoess_bus'), s.save.unlockedTrophies.includes('tr_fuenf_minuten'), s.villnoess.stage]),
    [true, true, 'done']);
  await until(s => s.villnoess.phase === 'away', 60000);
  await go(11212, 440, 900);
  await shot('villnoess-after');
  await act.tap();
  assert.match(await talk(), /Früher Fahrgast 23/);
  }
  assert.deepEqual(errors, []);
  console.log('Villnöss' + (part ? ' part ' + part : '') + ': the coach, the cable, the sheep, the flag and the fifth minute work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
