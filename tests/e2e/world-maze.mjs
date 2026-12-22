// Barrier shapes (rectangle, labyrinth), grid snapping and climbing settings, in the editor and in play.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const root = await mkdtemp(join(tmpdir(), 'igel-maze-'));
const path = join(root, 'created/world.json');
await mkdir(join(root, 'created'));
await writeFile(path, '[]');
await writeFile(join(root, 'style.css'), await readFile('public/style.css'));
const server = await createServer({configFile:'vite/config.dev.mjs', publicDir:root, cacheDir:join(root, '.vite-cache'),
  logLevel:'error', server:{host:'127.0.0.1', port:8294, hmr:false, watch:null}});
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
  const walls = () => page.evaluate(() => window.__igelGame.scene.getScene('GameScene').paint.land.walls);
  const X = Math.round((view.x + view.w * .1) / 16) * 16, Y = Math.round((view.y + view.h * .15) / 16) * 16;

  await page.click('#we-barriers');
  await page.click('[data-material="hedge"]');
  assert.equal(await page.locator('[data-shape]').count(), 3);
  assert.equal(await page.inputValue('#we-snap'), '16');
  // Labyrinth: 5 × 4 passages of 48 px.
  await page.click('[data-shape="maze"]');
  await drag([X + 3, Y + 5], [X + 5 * 48 + 2, Y + 4 * 48 - 3]);
  let all = await walls();
  console.log('Maze', all.length, 'walls');
  assert.match(await status(), /Labyrinth gesetzt · \d+ Teile/);
  assert.ok(all.length >= 8 && all.every(w => w.type === 'hedge' && w.x % 16 === 0 && w.y % 16 === 0), 'snapped hedge runs');
  // Too small is refused.
  await drag([X, Y + 300], [X + 60, Y + 340]);
  assert.match(await status(), /mindestens 3 × 3/);
  await page.click('#we-undo');
  assert.equal((await walls()).length, 0);
  await page.click('#we-undo').catch(() => {});

  // Rectangle frame of concrete.
  await page.click('[data-material="concrete"]');
  await page.click('[data-shape="rect"]');
  await drag([X, Y], [X + 160, Y + 96]);
  assert.equal((await walls()).length, 4);

  // A smooth 13 cm step cannot be climbed, a rough one can.
  await page.click('[data-material="step"]');
  await page.click('[data-shape="line"]');
  await page.fill('#we-height', '13');
  await page.selectOption('#we-grip', 'smooth');
  assert.match(await page.textContent('#we-verdict'), /zu glatt/);
  await drag([X + 300, Y], [X + 300, Y + 96]);
  all = await walls();
  assert.deepEqual([all.at(-1).heightCm, all.at(-1).grip], [13, .25]);
  assert.match(await status(), /zu glatt/);
  await page.selectOption('#we-grip', 'rough');
  assert.match(await page.textContent('#we-verdict'), /kletterbar/);
  // A short click copies the settings onto the existing step.
  const p = await screen(X + 300, Y + 48);
  await page.mouse.click(p.x, p.y);
  assert.match(await status(), /übernimmt die Einstellungen · ✓ kletterbar/);
  assert.equal((await walls()).at(-1).grip, .88);
  // Gates are line-only.
  await page.click('[data-material="gate"]');
  await page.click('[data-shape="rect"]');
  await drag([X + 400, Y], [X + 480, Y + 80]);
  assert.match(await status(), /nur als Linie/);

  await page.click('#we-save');
  await page.waitForFunction(() => document.querySelector('#we-status').textContent.includes('Gespeichert'));
  const saved = JSON.parse(await readFile(path)).at(-1);
  assert.equal(saved.walls.length, 5);

  // --- Gameplay ---
  await writeFile(path, JSON.stringify([{kind:'landscape', chunks:{}, walls:[
    // A closed hedge box around the start point.
    {type:'hedge', x:320, y:768, dx:96, dy:0}, {type:'hedge', x:320, y:864, dx:96, dy:0},
    {type:'hedge', x:320, y:768, dx:0, dy:96}, {type:'hedge', x:416, y:768, dx:0, dy:96},
    // Climbing route: smooth and rough 13 cm steps.
    {type:'step', x:600, y:700, dx:0, dy:80, heightCm:13, grip:.25},
    {type:'step', x:600, y:820, dx:0, dy:80, heightCm:13, grip:.88}
  ]}]));
  await page.goto(url + '?mode=classic');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', {name:'Neues Spiel'}).click();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog);
  const result = await page.evaluate(() => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    const game = scene.game;
    let time = game.loop.now;
    const go = (dx, dy, n) => {
      scene.inputController.setVirtualAxis(dx, dy);
      for (let i = 0; i < n; i++) { time += 1000/60; game.headlessStep(time, 1000/60); }
      scene.inputController.setVirtualAxis(0, 0);
    };
    const at = (x, y) => { scene.hedgehog.setFootPosition(x, y); go(0, 0, 2); };
    const pos = () => { const p = scene.hedgehog.getFootPosition(); return {x: Math.round(p.x), y: Math.round(p.y)}; };
    const climb = (x, y) => {
      at(x, y);
      go(1, 0, 40);
      for (let i = 0; i < 4 && !scene.climbController.getSnapshot(); i++) { scene.inputController.queueVirtualInteract(); go(1, 0, 3); }
      go(1, 0, 120);
      return pos().x;
    };
    at(368, 816);
    const box = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { at(368, 816); go(dx, dy, 90); box.push(pos()); }
    return {box, smooth: climb(560, 740), rough: climb(560, 860)};
  });
  console.log('Gameplay', JSON.stringify(result));
  assert.ok(result.box.every(p => p.x > 320 && p.x < 416 && p.y > 768 && p.y < 864), 'the hedge box holds the hedgehog');
  assert.ok(result.smooth < 600, 'a smooth 13 cm step cannot be climbed');
  assert.ok(result.rough > 610, 'a rough 13 cm step can be climbed');
  assert.deepEqual(errors, []);
  console.log('World maze test passed');
} finally {
  await browser?.close();
  await server.close();
  await rm(root, {recursive:true});
}
