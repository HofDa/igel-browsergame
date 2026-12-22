// Asset pack: library categories, new speakers, line moods with portraits, collectibles, signs and solid scenery.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const root = await mkdtemp(join(tmpdir(), 'igel-pack-'));
const path = join(root, 'created/world.json');
await mkdir(join(root, 'created'));
await writeFile(path, '[]');
await writeFile(join(root, 'style.css'), await readFile('public/style.css'));
const server = await createServer({configFile:'vite/config.dev.mjs', publicDir:root, cacheDir:join(root, '.vite-cache'),
  logLevel:'error', server:{host:'127.0.0.1', port:8295, hmr:false, watch:null}});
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

  // --- Editor ---
  await page.goto(url + '?scene=editor');
  await page.waitForSelector('#we-grid button');
  const box = await page.locator('canvas').boundingBox();
  const at = (fx, fy) => ({x: box.x + box.width * fx, y: box.y + box.height * fy});
  const visible = () => page.$$eval('#we-grid button', bs => bs.filter(b => !b.hidden).map(b => b.dataset.key));
  const place = async (key, fx, fy) => {
    await page.click('#we-library');
    await page.click(`[data-key="${key}"]`);
    await page.mouse.click(at(fx, fy).x, at(fx, fy).y);
    await page.waitForSelector('#we-detail h3');
  };
  const items = () => page.evaluate(() => window.__igelGame.scene.getScene('GameScene').editor.items);

  // Categories filter the library, and the search still applies within one.
  assert.equal(await page.locator('#we-categories button').count(), 5);
  await page.click('[data-category="game"]');
  const game = await visible();
  console.log('Spiel', game.join(' '));
  for (const key of ['acorn', 'hazelnut', 'feather', 'snail-shell', 'rosehip', 'marble', 'riddle-stone', 'notice-board', 'chestnut', 'walnut', 'beetle-shell']) {
    assert.ok(game.includes(key), key);
  }
  assert.ok(!game.includes('fox') && !game.includes('apple-tree'));
  await page.click('[data-category="animals"]');
  const beasts = await visible();
  for (const key of ['cat', 'marten', 'hen', 'sparrow', 'snail', 'bat', 'mole', 'ladybird', 'squirrel', 'bird_robin', 'hen_white']) assert.ok(beasts.includes(key), key);
  await page.fill('#we-search', 'katze');
  assert.deepEqual(await visible(), ['cat']);
  await page.fill('#we-search', '');
  await page.click('[data-category="all"]');

  // Collectibles: picked up by walking over them, the same flag makes a group.
  await place('acorn', .3, .4);
  assert.equal(await page.isChecked('#we-collect'), true);
  assert.equal(await page.isVisible('#we-lines'), false);
  assert.match(await page.textContent('#we-requires-label'), /Erscheint nur wenn/);
  await page.fill('#we-sets', 'eicheln');
  await page.press('#we-sets', 'Tab');
  await page.click('#we-copy');
  assert.match(await page.textContent('#we-collect-help'), /Alle 2 Sammelstücke/);

  // A sign with a note switches to the action key.
  await place('notice-board', .5, .4);
  assert.equal(await page.inputValue('#we-trigger'), 'interact');
  await page.fill('#we-note', 'Drei Eicheln für die Katze.');
  // Solid scenery shows its footprint.
  await place('riddle-stone', .6, .6);
  await page.check('#we-solid');

  // A new speaker with a mood per line.
  await place('cat', .7, .4);
  assert.equal(await page.locator('#we-game').count(), 0);
  await page.click('#we-add');
  await page.click('#we-add');
  const speakers = await page.$$eval('#we-lines > div select:first-child', s => s.map(x => x.value));
  assert.deepEqual(speakers, ['hedgehog', 'cat']);
  await page.locator('#we-lines > div').nth(1).locator('textarea').fill('Miau! Bring mir drei Eicheln.');
  await page.locator('#we-lines > div').nth(1).locator('.we-mood').selectOption('excited');
  await page.locator('#we-lines > div').nth(0).locator('textarea').fill('Hallo Katze.');

  const placed = await items();
  const [acorn, copy, board, stone, cat] = placed;
  assert.deepEqual([acorn.collect, copy.collect, acorn.sets, copy.sets], [true, true, 'eicheln', 'eicheln']);
  assert.notEqual(acorn.id, copy.id);
  assert.equal(board.note, 'Drei Eicheln für die Katze.');
  assert.equal(stone.solid, true);
  assert.deepEqual(cat.lines.map(l => l.mood), [undefined, 'excited']);

  // Preview the cat: portrait and mood in the caption.
  await page.click('#we-play');
  await page.waitForFunction(() => document.querySelector('.encounter-name')?.textContent.includes('Katze'));
  assert.match(await page.textContent('.encounter-name'), /Katzy Perry · Katze !/);
  assert.equal(await page.getAttribute('.encounter-face', 'data-speaker'), 'cat');
  assert.match(await page.getAttribute('.encounter-face', 'src'), /^data:image\/png/);

  await page.click('#we-save');
  await page.waitForFunction(() => document.querySelector('#we-status').textContent.includes('Gespeichert'));
  const saved = JSON.parse(await readFile(path));
  assert.equal(saved.length, 5);
  assert.equal(saved[4].lines[1].mood, 'excited');
  assert.equal(saved[2].note, 'Drei Eicheln für die Katze.');

  // --- Gameplay ---
  const base = {scale:1, flip:false, radius:30, event:'', after:false, lines:[]};
  await writeFile(path, JSON.stringify([
    {...base, id:'e1', asset:'acorn', x:520, y:800, collect:true, sets:'eicheln'},
    {...base, id:'e2', asset:'acorn', x:600, y:800, collect:true, sets:'eicheln'},
    {...base, id:'f1', asset:'feather', x:640, y:900, collect:true, requires:'eicheln'},
    {...base, id:'s1', asset:'notice-board', x:760, y:800, radius:60, trigger:'interact', note:'Drei Eicheln für die Katze.'},
    {...base, id:'r1', asset:'riddle-stone', x:900, y:800, scale:2, solid:true},
    {...base, id:'c1', asset:'cat', x:1100, y:800, radius:60, lines:[{speaker:'cat', text:'Miau!', mood:'warm'}]}
  ]));
  await page.goto(url + '?mode=classic');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', {name:'Neues Spiel'}).click();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog);
  const step = (code) => page.evaluate(code => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    const game = scene.game;
    let time = game.loop.now;
    const go = (dx, dy, n) => {
      scene.inputController.setVirtualAxis(dx, dy);
      for (let i = 0; i < n; i++) { time += 1000/60; game.headlessStep(time, 1000/60); }
      scene.inputController.setVirtualAxis(0, 0);
    };
    const at = (x, y) => { scene.hedgehog.setFootPosition(x, y); go(0, 0, 3); };
    const pos = () => { const p = scene.hedgehog.getFootPosition(); return {x: Math.round(p.x), y: Math.round(p.y)}; };
    const flags = () => scene.gameState.missions.flags ?? [];
    return new Function('scene', 'go', 'at', 'pos', 'flags', code)(scene, go, at, pos, flags);
  }, code);

  const pickups = await step(`
    const hidden = scene.placedImages.get(scene.encounters.items[2]).visible;
    at(520, 800); const first = [scene.pickups.left, flags().includes('eicheln')];
    at(600, 800); const second = [scene.pickups.left, flags().includes('eicheln')];
    go(0, 0, 2);
    const shown = scene.placedImages.get(scene.encounters.items[2]).visible;
    at(640, 900);
    return {hidden, first, second, shown, left: scene.pickups.left, done: scene.gameState.missions.encounters};`);
  console.log('Pickups', JSON.stringify(pickups));
  assert.equal(pickups.hidden, false, 'the feather waits for the acorns');
  assert.deepEqual(pickups.first, [2, false]);
  assert.deepEqual(pickups.second, [1, true]);
  assert.equal(pickups.shown, true);
  assert.equal(pickups.left, 0);
  assert.deepEqual(pickups.done, ['e1', 'e2', 'f1']);

  await step(`at(760, 800); scene.inputController.queueVirtualInteract(); go(0, 0, 4);`);
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.textContent.includes('Drei Eicheln'));
  assert.match(await page.textContent('.encounter-name'), /Anschlagbrett/);
  await page.click('.encounter-caption');

  const solid = await step(`at(900, 860); go(0, -1, 80); const blocked = pos(); at(960, 860); go(0, -1, 80); return {blocked, free: pos()};`);
  console.log('Solid', JSON.stringify(solid));
  assert.ok(solid.blocked.y > 795, 'the solid stone stops the hedgehog');
  assert.ok(solid.free.y < 780, 'next to it the way is free');

  await step(`at(1100, 800); go(0, 0, 4);`);
  await page.waitForFunction(() => document.querySelector('.encounter-name')?.textContent.includes('Katze'));
  assert.match(await page.textContent('.encounter-name'), /♥/);
  assert.equal(await step(`return scene.children.list.some(o => o.type === 'Text' && o.text === '♥');`), true);

  // Collected pieces stay collected after a reload.
  await page.reload();
  await page.getByRole('button', {name:/^Weiter/}).click();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').pickups);
  assert.equal(await step(`return scene.pickups.left;`), 0);
  assert.deepEqual(errors, []);
  console.log('World pack test passed');
} finally {
  await browser?.close();
  await server.close();
  await rm(root, {recursive:true});
}
