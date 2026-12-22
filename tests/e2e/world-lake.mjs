// Lakes from the world editor: shores, goal exit, breath, current and beetles, in the editor and in play.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const root = await mkdtemp(join(tmpdir(), 'igel-lake-'));
const path = join(root, 'created/world.json');
await mkdir(join(root, 'created'));
await writeFile(path, '[]');
await writeFile(join(root, 'style.css'), await readFile('public/style.css'));
const server = await createServer({configFile:'vite/config.dev.mjs', publicDir:root, cacheDir:join(root, '.vite-cache'),
  logLevel:'error', server:{host:'127.0.0.1', port:8292, hmr:false, watch:null}});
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

  // --- Editor ---
  await page.goto(url + '?scene=editor');
  await page.waitForSelector('#we-grid button');
  // World point -> screen point, the inverse of the editor's pointer mapping.
  const screen = (x, y) => page.evaluate(([x, y]) => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    const cam = scene.cameras.main, canvas = scene.game.canvas, r = canvas.getBoundingClientRect();
    return {x: r.left + (x - cam.worldView.x) * cam.zoom * r.width / canvas.width,
      y: r.top + (y - cam.worldView.y) * cam.zoom * r.height / canvas.height};
  }, [x, y]);
  const view = await page.evaluate(() => {
    const v = window.__igelGame.scene.getScene('GameScene').cameras.main.worldView;
    return {x: v.x, y: v.y, w: v.width, h: v.height};
  });
  const drag = async (a, b) => {
    const p = await screen(a[0], a[1]), q = await screen(b[0], b[1]);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(p.x + (q.x-p.x)*i/8, p.y + (q.y-p.y)*i/8);
    await page.mouse.up();
  };
  const click = async (x, y) => { const p = await screen(x, y); await page.mouse.click(p.x, p.y); };
  const lakes = () => page.evaluate(() => window.__igelGame.scene.getScene('GameScene').paint.land.lakes);

  await page.click('#we-lakes');
  assert.equal(await page.locator('[data-lake]').count(), 8);
  const L = {x: Math.round(view.x + view.w * .25), y: Math.round(view.y + view.h * .3), w: 260, h: 150};
  // Too small is rejected, then a proper lake.
  await drag([L.x, L.y], [L.x + 40, L.y + 30]);
  assert.match(await status(), /96–1600/);
  await drag([L.x, L.y], [L.x + L.w, L.y + L.h]);
  let [lake] = await lakes();
  assert.ok(lake && Math.abs(lake.w - L.w) <= 2 && Math.abs(lake.h - L.h) <= 2, JSON.stringify(lake));
  assert.equal(await page.isVisible('#we-lake'), true);
  await page.fill('#we-lake-name', 'Mühlteich');
  await page.press('#we-lake-name', 'Tab');
  await page.fill('#we-lake-sets', 'Teich geschafft');
  await page.press('#we-lake-sets', 'Tab');
  assert.equal(await page.inputValue('#we-lake-sets'), 'teich-geschafft');

  const {x, y, w, h} = lake;
  await page.click('[data-lake="bank"]');
  await drag([x, y + 40], [x, y + 100]);
  await page.click('[data-lake="mud"]');
  await drag([x + w, y + 15], [x + w, y + 55]);
  await page.click('[data-lake="ramp"]');
  await click(x + w, y + 110);
  await page.click('[data-lake="drop"]');
  await drag([x + 60, y + h], [x + 130, y + h]);
  // A new exit replaces an overlapping one on the same shore.
  await page.click('[data-lake="bank"]');
  await drag([x + 100, y + h], [x + 160, y + h]);
  await page.click('[data-lake="goal"]');
  await click(x + w / 2, y + 2);
  assert.match(await status(), /Einen Ausstieg/);
  await click(x + w, y + 30);
  assert.match(await status(), /Nur Flachufer oder Holzrampe/);
  await click(x + w, y + 110);
  assert.match(await status(), /Ziel-Ausstieg gesetzt/);
  await page.click('[data-lake="treat"]');
  await click(x + w / 2, y + h / 2);
  await click(x + 60, y + 60);
  await page.click('[data-lake="erase"]');
  await click(x + 60, y + 60);
  [lake] = await lakes();
  console.log('Editor lake', JSON.stringify(lake.ports), lake.treats.length);
  assert.deepEqual(lake.ports.map(p => [p.side, p.kind, !!p.goal]).sort(), [
    ['east', 'mud', false], ['east', 'ramp', true], ['south', 'bank', false], ['west', 'bank', false]
  ].sort());
  assert.equal(lake.treats.length, 1);
  assert.equal(lake.name, 'Mühlteich');
  // Undo brings the erased beetle back, redo by erasing again.
  await page.click('#we-undo');
  assert.equal((await lakes())[0].treats.length, 2);
  await page.click('#we-save');
  await page.waitForFunction(() => document.querySelector('#we-status').textContent.includes('Gespeichert'));
  const saved = JSON.parse(await readFile(path)).at(-1);
  assert.equal(saved.lakes.length, 1);
  assert.equal(saved.lakes[0].sets, 'teich-geschafft');
  await page.reload();
  await page.waitForSelector('#we-grid button');
  assert.equal((await lakes()).length, 1);

  // --- Gameplay on a fixed lake in an open stretch of the garden ---
  const fixture = {id:'lake-test', name:'Mühlteich', x:300, y:740, w:240, h:140, stamina:6, current:'n', strength:10,
    sets:'teich-geschafft', treats:[{x:430, y:810}], ports:[
      {side:'west', from:40, to:100, kind:'bank'},
      {side:'east', from:20, to:60, kind:'mud'},
      {side:'east', from:80, to:130, kind:'ramp', goal:true}
    ]};
  await writeFile(path, JSON.stringify([{kind:'landscape', chunks:{}, walls:[
    {type:'gate', x:700, y:700, dx:0, dy:200, opens:'teich-geschafft'}], lakes:[fixture]}]));
  await page.goto(url + '?mode=classic');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', {name:'Neues Spiel'}).click();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog);
  const play = (steps) => page.evaluate((steps) => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    const game = scene.game;
    let time = game.loop.now;
    const out = [];
    for (const [cmd, a, b, c] of steps) {
      if (cmd === 'at') { scene.waterSystem.place({x:a, y:b}, 'e'); scene.hedgehog.setFootPosition(a, b); }
      if (cmd === 'f') scene.inputController.queueVirtualInteract();
      if (cmd === 'go') {
        scene.inputController.setVirtualAxis(a, b);
        for (let i = 0; i < c; i++) { time += 1000/60; game.headlessStep(time, 1000/60); }
        scene.inputController.setVirtualAxis(0, 0);
      }
      if (cmd === 'see') {
        const p = scene.hedgehog.getFootPosition();
        out.push({x:Math.round(p.x), y:Math.round(p.y), wet:scene.waterSystem.isWet, grams:Math.round(scene.energySystem.getWeightGrams()),
          hud:scene.pondHud(p)?.name, cue:scene.pondHud(p)?.cue, flags:[...(scene.gameState.missions.flags ?? [])]});
      }
    }
    return out;
  }, steps);

  // Walk from land over the bank into the lake.
  const [entered] = await play([['at', 270, 810], ['go', 1, 0, 70], ['see']]);
  console.log('Entered', entered);
  assert.ok(entered.wet && entered.x > 300, 'the flat bank lets the hedgehog in');
  assert.match(entered.hud, /Mühlteich · \d s/);
  // Current pushes north, the beetle gives grams and breath.
  const [drift, ate] = await play([['at', 400, 830], ['go', 0, 0, 2], ['see'], ['go', 0, 0, 60], ['go', 1, 0, 45], ['see']]);
  console.log('Current', drift, ate);
  assert.ok(ate.y < drift.y - 3, 'the current moves the hedgehog');
  assert.equal(ate.grams, drift.grams + 3);
  // Out of breath: back on land at the bank.
  const [tired] = await play([['go', 0, 0, 60 * 12], ['see']]);
  console.log('Out of breath', tired);
  assert.ok(!tired.wet && tired.x < 300, 'running out of breath puts the hedgehog back on land');
  // The mud bank cannot be climbed, the goal ramp can.
  const [mud] = await play([['at', 515, 780], ['go', 1, 0, 40], ['f'], ['go', 1, 0, 60], ['see']]);
  console.log('Mud', mud);
  assert.ok(mud.wet && mud.x < 540, 'the mud bank is too slippery');
  const [goal] = await play([['at', 515, 845], ['go', 1, 0, 90], ['see']]);
  console.log('Goal', goal);
  assert.ok(!goal.wet && goal.x > 540, 'the ramp leads out');
  assert.deepEqual(goal.flags, ['teich-geschafft']);
  // The flag opens the gate further on.
  await page.waitForTimeout(1000);
  const [gate] = await play([['at', 660, 800], ['go', 1, 0, 100], ['see']]);
  assert.ok(gate.x > 720, 'the gate opened after the lake');
  assert.deepEqual(errors, []);
  console.log('World lake test passed');
} finally {
  await browser?.close();
  await server.close();
  await rm(root, {recursive:true});
}
