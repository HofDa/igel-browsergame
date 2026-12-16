// Terrain painting and barrier mode of the world editor, then the same data in real gameplay.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const root = await mkdtemp(join(tmpdir(), 'igel-landscape-'));
const path = join(root, 'created/world.json');
await mkdir(join(root, 'created'));
await writeFile(path, '[]');
await writeFile(join(root, 'style.css'), await readFile('public/style.css'));
const server = await createServer({configFile:'vite/config.dev.mjs', publicDir:root, cacheDir:join(root, '.vite-cache'), logLevel:'error',
  server:{host:'127.0.0.1', port:8289, hmr:false, watch:null}});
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
  const box = await page.locator('canvas').boundingBox();
  const at = (fx, fy) => ({x: box.x + box.width * fx, y: box.y + box.height * fy});
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(a.x + (b.x-a.x)*i/8, a.y + (b.y-a.y)*i/8);
    await page.mouse.up();
  };

  await page.click('#we-terrain');
  assert.equal(await page.isVisible('#we-paint'), true);
  assert.equal(await page.isVisible('#we-assets'), false);
  assert.equal(await page.locator('#we-paint [data-material]').count(), 13);
  await page.click('[data-material="w"]');
  await drag(at(.3, .5), at(.6, .5));
  assert.match(await page.textContent('#we-save'), /\*/);
  const painted = await page.evaluate(() =>
    Object.values(window.__igelGame.scene.getScene('GameScene').paint.land.chunks).join('').split('w').length - 1);
  console.log('Water cells painted', painted);
  assert.ok(painted > 50);

  // The pipette picks up painted water.
  await page.click('[data-material="k"]');
  await page.click('[data-material="pick"]');
  await page.mouse.click(at(.45, .5).x, at(.45, .5).y);
  assert.equal(await page.getAttribute('#we-paint .active', 'data-material'), 'w');
  assert.match(await status(), /Flachwasser/);

  // Erasing part of the stroke reveals the original ground again.
  await page.click('[data-material="0"]');
  await drag(at(.55, .5), at(.6, .5));
  const afterErase = await page.evaluate(() =>
    Object.values(window.__igelGame.scene.getScene('GameScene').paint.land.chunks).join('').split('w').length - 1);
  assert.ok(afterErase < painted && afterErase > 0);

  // Barrier mode: drag a fence, erase it, undo the erase.
  await page.click('#we-barriers');
  assert.equal(await page.locator('#we-paint [data-material]').count(), 7);
  await page.click('[data-material="fence"]');
  await drag(at(.7, .3), at(.7, .7));
  assert.match(await status(), /Holzzaun gesetzt · 1/);
  const walls = () => page.evaluate(() => window.__igelGame.scene.getScene('GameScene').paint.land.walls);
  const [fence] = await walls();
  assert.equal(fence.dx, 0);
  assert.ok(fence.dy > 100);
  await page.click('[data-material="erase"]');
  await page.mouse.click(at(.7, .5).x, at(.7, .5).y);
  assert.equal((await walls()).length, 0);
  await page.click('#we-undo');
  assert.equal((await walls()).length, 1);
  // Too short a barrier is rejected.
  await page.click('[data-material="step"]');
  await drag(at(.2, .2), at(.205, .2));
  assert.match(await status(), /Länge zwischen/);

  await page.click('#we-save');
  await page.waitForFunction(() => document.querySelector('#we-status').textContent.includes('Gespeichert'));
  const saved = JSON.parse(await readFile(path));
  const land = saved.at(-1);
  assert.equal(land.kind, 'landscape');
  assert.equal(land.walls.length, 1);
  assert.ok(Object.values(land.chunks).join('').includes('w'));

  // Reloading the editor restores the paint and the barrier.
  await page.reload();
  await page.waitForSelector('#we-grid button');
  assert.equal((await walls()).length, 1);

  // --- Gameplay: compare the same moves against an empty world. ---
  const run = async () => {
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole('button', {name:'Neues Spiel'}).click();
    await page.waitForFunction(() => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog);
    return page.evaluate(() => {
      const scene = window.__igelGame.scene.getScene('GameScene');
      const game = scene.game;
      let time = game.loop.now;
      const step = (dx, frames) => {
        scene.inputController.setVirtualAxis(dx, 0);
        for (let i = 0; i < frames; i++) { time += 1000/60; game.headlessStep(time, 1000/60); }
        scene.inputController.setVirtualAxis(0, 0);
      };
      const from = (x, y, frames) => {
        scene.hedgehog.setFootPosition(x, y);
        step(0, 2);
        step(1, frames);
        return Math.round(scene.hedgehog.getFootPosition().x);
      };
      const water = from(270, 800, 30) - 270;
      const fence = from(560, 800, 100);
      // Climbable barriers start on interact while pushing against them; food nearby is eaten first.
      for (let i = 0; i < 4 && !scene.climbController.getSnapshot(); i++) {
        scene.inputController.queueVirtualInteract();
        step(1, 3);
      }
      step(1, 160);
      return {water, fence, climbed: Math.round(scene.hedgehog.getFootPosition().x)};
    });
  };
  await writeFile(path, '[]');
  const open = await run();
  await writeFile(path, JSON.stringify([{kind:'landscape', chunks:{'1,3':'w'.repeat(1024)},
    walls:[{type:'fence', x:600, y:700, dx:0, dy:200}]}]));
  const built = await run();
  console.log('Open ground', open, 'Painted world', built);
  assert.ok(open.fence > 610, 'path must be open without the fence');
  assert.ok(built.fence < 600, 'placed fence must block the hedgehog');
  assert.ok(built.water < open.water * .8, 'shallow water must slow the hedgehog');
  assert.ok(built.climbed < 600, 'a fence cannot be climbed');
  await writeFile(path, JSON.stringify([{kind:'landscape', chunks:{}, walls:[{type:'step', x:600, y:700, dx:0, dy:200}]}]));
  const stepped = await run();
  console.log('Step', stepped);
  assert.ok(stepped.climbed > 610, 'the low step must be climbable');
  assert.deepEqual(errors, []);
  console.log('World landscape test passed');
} finally {
  await browser?.close();
  await server.close();
  await rm(root, {recursive:true});
}
