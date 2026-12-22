/** „Zehn Uhr ist Check-out“ on a phone (or DESKTOP=1): the board, wrong hours, breakfast, a reload, ten o'clock, and four small wheels. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const landscape = process.env.LANDSCAPE, part = process.env.PART;
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8276 + (landscape ? 1 : 0) + (process.env.DESKTOP ? 4 : 0) + (part === '2' ? 2 : 0)}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage(process.env.DESKTOP ? {viewport:{width:1280,height:720}, hasTouch:true}
    : {viewport:landscape ? {width:844,height:390} : {width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/uhr-' + name + '.png'});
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
  const watched = () => until(s => !s.sonnenuhr.watching);

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  await scene(s => { s.save.completedMainQuests.push('hq_sexten'); s.activeHeist = null; });

  // Before anybody asks, the moon goes along but nobody shouts.
  await go(16536, 205, 1600);
  await shot('meadow');
  assert.notEqual(await scene(s => s.currentContext?.shortLabel), 'Rufen');
  await go(16600, 330);
  await act();
  assert.match(await talk('intro'), /Zwei Sterne[\s\S]*bis April ist[\s\S]*Ich bin ein Huhn/);
  assert.equal(await scene(s => s.sonnenuhr.stage), 'hours');
  assert.match(await goal(), /Hausordnung/);
  assert.equal(await scene(s => s.resolveActiveObjectiveCoords().label), 'Hausordnung');
  await go(16494, 330);
  await act('Lesen');
  assert.match(await talk('board'), /9 Uhr: Frühstück[\s\S]*45 Euro/);
  assert.match(await goal(), /unter einen Berg/);

  // Walking to the right makes it later.
  await go(16472, 200);
  const times = [];
  await page.keyboard.down('KeyD');
  for (let i = 0; i < 90; i++) {
    const [words, x] = await scene(s => [s.sonnenuhr.clockText.text, s.hedgehog.getFootPosition().x]);
    if (times.at(-1) !== words) times.push(words);
    if (x > 16765) break;
    await page.waitForTimeout(50);
  }
  await page.keyboard.up('KeyD');
  assert.deepEqual(times, ['Neun Uhr', 'halb zehn', 'Zehn Uhr', 'halb elf', 'Elf Uhr', 'halb zwölf', 'Zwölf Uhr', 'halb eins', 'Ein Uhr', 'fast April']);
  await shot('april');
  await go(16664, 258, 700);
  await shot('low');

  const call = async (x, name) => {
    await go(x, 206, 500);
    if (name) await shot(name);
    await act('Rufen');
    await until(s => s.sonnenuhr.watching);
  };
  if (part !== '2') {
    // Ten o'clock without breakfast, noon, and one o'clock: nobody leaves.
    for (const [x, name, line] of [[16536, 'zehn', /noch nicht zehn/], [16664, 'zwoelf', /Das war privat/], [16728, 'eins', /Dann zahlen wir und bleiben/]]) {
      await call(x, name);
      assert.match(await talk(name + '-guests'), line);
      await watched();
      assert.equal(await scene(s => s.sonnenuhr.hasEaten), false);
    }
    // The second time it is only a grumble, and a hint.
    await call(16536);
    await watched();
    assert.equal(await next.isVisible(), false);
    // Nobody walks through a tent, and nobody walks while the others look.
    await go(16600, 470);
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyW');
    assert.ok(await scene(s => s.hedgehog.getFootPosition().y > 440), 'the tent is solid');
  }
  if (part !== '1') {
    await call(16472, 'neun');
    await until(s => s.sonnenuhr.guests.every(g => g.out && !g.who.steps.length));
    assert.match(await talk('breakfast'), /Es ist inklusive/);
    await watched();
    assert.match(await goal(), /nächste Stunde/);
    // A glass too many, and they are hungry again.
    await call(16600);
    assert.match(await talk('schoppen'), /Heißt ja so/);
    await watched();
    assert.equal(await scene(s => s.sonnenuhr.hasEaten), false);
    await call(16472);
    await watched();
    assert.equal(await scene(s => s.sonnenuhr.hasEaten), true);
    // Whoever has eaten has still eaten after a reload.
    await scene(s => { s.checkpoint(); s.scene.restart({...s.initData, loadSaved:true}); });
    await page.waitForTimeout(600);
    await until(s => s.scene.isActive() && s.sonnenuhr?.stage === 'hours');
    if (await next.isVisible()) await talk();
    assert.equal(await scene(s => s.sonnenuhr.hasEaten), true);
    await call(16536);
    assert.match(await talk('checkout'), /Tag hat gefehlt/);
    await page.waitForTimeout(1900);
    await shot('cases');
    assert.match(await talk('complete'), /Halb drei[\s\S]*Echt: Die Sextner Sonnenuhr[\s\S]*Erfunden/);
    await page.waitForTimeout(700);
    assert.deepEqual(await scene(s => [s.save.completedSideQuests.includes('sq_sonnenuhr_sexten'), s.save.unlockedTrophies.includes('tr_checkout'), s.sonnenuhr.stage, s.sonnenuhr.watching, s.save.jobs?.sq_sonnenuhr_sexten ?? null]),
      [true, true, 'done', false, null]);
    await go(16600, 330, 500);
    await act('Ratschen');
    assert.match(await talk('later'), /Es hat mich keiner gebeten/);
    // Loaded again, the tents stay dark.
    await scene(s => { s.checkpoint(); s.scene.restart({...s.initData, loadSaved:true}); });
    await page.waitForTimeout(600);
    await until(s => s.scene.isActive() && s.sonnenuhr?.stage === 'done');
    if (await next.isVisible()) await talk();
    await go(16664, 206, 1200);
    assert.deepEqual(await scene(s => [s.sonnenuhr.objective, s.sonnenuhr.guests.length, s.sideQuestMarkers.has('sq_sonnenuhr_sexten')]), [null, 0, false]);
    await shot('after');
  }
  assert.deepEqual(errors, []);
  console.log('Sonnenuhr' + (part ? ' part ' + part : '') + ': the board, the hours, breakfast and the check-out work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
process.exit(0);
