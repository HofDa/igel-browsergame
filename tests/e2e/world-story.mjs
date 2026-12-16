// Story flags, answer choices and gates: build the owl riddle in the editor, then play it for real.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const root = await mkdtemp(join(tmpdir(), 'igel-story-'));
const path = join(root, 'created/world.json');
await mkdir(join(root, 'created'));
await writeFile(path, '[]');
await writeFile(join(root, 'style.css'), await readFile('public/style.css'));
const server = await createServer({configFile:'vite/config.dev.mjs', publicDir:root, cacheDir:join(root, '.vite-cache'),
  logLevel:'error', server:{host:'127.0.0.1', port:8291, hmr:false, watch:null}});
await server.listen();
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox','--disable-webgl']});
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => { console.log(e.stack); errors.push(e.message); });
  const url = server.resolvedUrls.local[0];
  const status = () => page.textContent('#we-status');
  const caption = page.locator('.encounter-caption');
  // Skip spoken lines until the answers appear (or the conversation ends).
  const skipTo = async target => {
    for (let i = 0; i < 12; i++) {
      if (await target()) return;
      if (await caption.isVisible() && !(await caption.locator('button').count())) await caption.click({position:{x:8, y:8}});
      await page.waitForTimeout(150);
    }
    assert.fail('conversation did not reach the expected point · caption: ' +
      (await caption.isVisible() ? await caption.textContent() : 'hidden'));
  };

  // --- Editor: owl riddle, gate and hedge ---
  await page.goto(url + '?scene=editor');
  await page.waitForSelector('#we-grid button');
  const box = await page.locator('canvas').boundingBox();
  const at = (fx, fy) => ({x: box.x + box.width * fx, y: box.y + box.height * fy});
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(a.x + (b.x-a.x)*i/8, a.y + (b.y-a.y)*i/8);
    await page.mouse.up();
  };
  await page.click('[data-key="owl"]');
  await page.mouse.click(at(.4, .5).x, at(.4, .5).y);
  await page.click('#we-riddle');
  assert.equal(await page.locator('.we-choice').count(), 3);
  assert.equal(await page.inputValue('#we-trigger'), 'interact');
  assert.equal(await page.inputValue('.we-choice:first-child .we-tools input'), 'eulentor');
  assert.equal(await page.isVisible('#we-examples'), false);
  // Flags are cleaned up as they are typed.
  await page.fill('#we-sets', 'Eule getroffen!');
  await page.press('#we-sets', 'Tab');
  assert.equal(await page.inputValue('#we-sets'), 'eule-getroffen');
  // Add and remove a fourth answer with its own line.
  await page.click('#we-add-choice');
  await page.fill('.we-choice:last-child .we-answer', 'Weiß ich nicht.');
  await page.click('.we-choice:last-child > button');
  assert.equal(await page.locator('.we-choice:last-child .we-lines textarea').count(), 1);
  await page.click('.we-choice:last-child .we-tools button');
  assert.equal(await page.locator('.we-choice').count(), 3);

  // Preview: wrong answer keeps the flag unset, the right one sets it.
  await page.click('#we-play');
  await skipTo(() => caption.locator('button').count());
  assert.equal(await caption.locator('button').count(), 3);
  await caption.getByRole('button', {name:/Schnecke/}).click();
  await page.waitForFunction(() => document.querySelector('#we-status').textContent.includes('Merker gesetzt: eulentor'), null, {timeout:15000})
    .catch(async e => { console.log('STATUS', await status(), 'CAPTION', await caption.isVisible(), await caption.textContent()); throw e; });

  await page.click('#we-barriers');
  await page.click('[data-material="gate"]');
  assert.equal(await page.isVisible('#we-gate'), true);
  assert.equal(await page.inputValue('#we-gate-flag'), 'eule-getroffen');
  await page.fill('#we-gate-flag', 'eulentor');
  await page.press('#we-gate-flag', 'Tab');
  await drag(at(.6, .35), at(.6, .65));
  assert.match(await status(), /Tor gesetzt · 1 Barrieren · öffnet bei Merker eulentor/);
  await page.click('[data-material="hedge"]');
  assert.equal(await page.isVisible('#we-gate'), false);
  await drag(at(.6, .2), at(.6, .34));
  assert.match(await status(), /Hecke gesetzt · 2/);
  await page.click('#we-save');
  await page.waitForFunction(() => document.querySelector('#we-status').textContent.includes('Gespeichert'));
  const saved = JSON.parse(await readFile(path));
  const owl = saved.find(item => item.asset === 'owl');
  const land = saved.at(-1);
  assert.ok(owl.id && owl.trigger === 'interact' && owl.sets === 'eule-getroffen' && owl.choices.length === 3);
  assert.deepEqual(land.walls.map(w => [w.type, w.opens]), [['gate', 'eulentor'], ['hedge', undefined]]);

  // --- Gameplay with a fixed layout next to an open stretch of the garden ---
  const riddle = {...owl, id:'eule', x:540, y:800, radius:70, sets:''};
  const mouse = {id:'maus', asset:'wood_mouse', x:700, y:800, scale:1, flip:false, radius:60, event:'', after:false,
    requires:'eulentor', lines:[{speaker:'wood_mouse', text:'Du hast das Rätsel gelöst!'}]};
  await writeFile(path, JSON.stringify([riddle, mouse, {kind:'landscape', chunks:{},
    walls:[{type:'gate', x:600, y:700, dx:0, dy:200, opens:'eulentor'}]}]));
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', {name:'Neues Spiel'}).click();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog);
  const walk = (x, frames, interact = false) => page.evaluate(([x, frames, interact]) => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    const game = scene.game;
    let time = game.loop.now;
    const step = (dx, n) => {
      scene.inputController.setVirtualAxis(dx, 0);
      for (let i = 0; i < n; i++) { time += 1000/60; game.headlessStep(time, 1000/60); }
      scene.inputController.setVirtualAxis(0, 0);
    };
    if (x !== null) { scene.hedgehog.setFootPosition(x, 800); step(0, 2); }
    if (interact) { scene.inputController.queueVirtualInteract(); step(0, 2); }
    step(frames ? 1 : 0, frames || 1);
    return Math.round(scene.hedgehog.getFootPosition().x);
  }, [x, frames, interact]);
  const hint = () => page.evaluate(() => [...document.querySelectorAll('body > div')].find(d => d.textContent.startsWith('[F]') && !d.hidden)?.textContent);

  assert.ok(await walk(560, 100) < 600, 'the shut gate blocks the hedgehog');
  assert.match(await hint() ?? '', /\[F\] Sprechen · Uhu|\[F\] Sprechen/);
  await walk(null, 0, true);
  await skipTo(() => caption.locator('button').count());
  await caption.getByRole('button', {name:/Maulwurf/}).click();
  await skipTo(async () => !(await caption.isVisible()));
  assert.ok(await walk(560, 100) < 600, 'a wrong answer keeps the gate shut');
  // Retry with the number key for the right answer.
  await walk(null, 0, true);
  await skipTo(() => caption.locator('button').count());
  await page.keyboard.press('1');
  await skipTo(async () => !(await caption.isVisible()));
  const flags = await page.evaluate(() => window.__igelGame.scene.getScene('GameScene').gameState.missions);
  assert.deepEqual(flags.flags, ['eulentor']);
  assert.deepEqual(flags.encounters, ['eule']);
  await page.waitForTimeout(1000);
  const past = await walk(560, 100);
  console.log('Through the gate', past);
  assert.ok(past > 640, 'the open gate lets the hedgehog through');
  // The mouse only speaks once the riddle is solved.
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.textContent.includes('Du hast das Rätsel gelöst'));
  assert.equal(await hint(), undefined, 'a finished encounter offers no more talk');

  // The open gate and finished riddle survive a reload of the save.
  await page.evaluate(() => window.__igelGame.scene.getScene('GameScene').persistState());
  const stored = await page.evaluate(() => Object.values(localStorage).find(v => v.includes('eulentor')));
  assert.ok(stored, 'flags are saved');
  await page.reload();
  await page.getByRole('button', {name:/^Weiter/}).click();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog);
  assert.ok(await walk(560, 100) > 640, 'the gate stays open after loading');
  await walk(540, 0);
  assert.equal(await hint(), undefined);
  assert.deepEqual(errors, []);
  console.log('World story test passed');
} finally {
  await browser?.close();
  await server.close();
  await rm(root, {recursive:true});
}
