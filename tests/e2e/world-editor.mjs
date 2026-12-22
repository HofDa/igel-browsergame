import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, readdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const root = await mkdtemp(join(tmpdir(), 'igel-editor-'));
const path = join(root, 'created/world.json');
await mkdir(join(root, 'created'));
await writeFile(path, '[]');
await writeFile(join(root,'style.css'), await readFile('public/style.css'));
// Reuse voices that are already rendered, so the test does not wait minutes for Qwen.
for (const name of (await readdir('public/created')).filter(n => n.endsWith('.wav'))) {
  await copyFile(join('public/created', name), join(root, 'created', name));
}
const server = await createServer({configFile:'vite/config.dev.mjs', publicDir:root, cacheDir:join(root, '.vite-cache'), logLevel:'error',
  server:{host:'127.0.0.1', port:8288, hmr:false, watch:null}});
await server.listen();
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox','--disable-webgl']});
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => { console.log(e.stack); errors.push(e.message); });
  await page.addInitScript(() => {
    window.played = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      return play.apply(this, arguments).then(() => window.played.push(this.src));
    };
  });
  const url = server.resolvedUrls.local[0];
  await page.goto(url+'?scene=editor');
  const click = key => page.click('#we-'+key);
  await page.click('[data-key="wood_mouse"]');
  const canvas = await page.locator('canvas').boundingBox();
  const panel = await page.locator('.world-editor').boundingBox();
  console.log('canvas',canvas,panel);
  assert.ok(canvas.x >= -1 && canvas.x + canvas.width <= panel.x+1);
  console.log('Library', await page.locator('#we-grid button').count());
  await page.locator('canvas').click({position:{x:330,y:260}});
  await click('add');
  await page.locator('textarea').fill('Pippa, hast du meinen Apfel gesehen?');
  await click('add');
  await page.locator('textarea').last().fill('Den roten? Mit dem kleinen Wurm drin?');
  await page.selectOption('#we-event', {index:1});
  console.log('Events',await page.locator('#we-event option').count());
  await click('voice');
  await page.waitForSelector('#we-lines .ready');
  await click('play');
  console.log('Preview',await page.textContent('#we-status'));
  assert.match(await page.textContent('#we-status'), /Gestartet/);
  await page.waitForFunction(()=>window.played.filter(url=>url.includes('/created/')).length===2);
  await click('save');
  await page.waitForFunction(()=>document.querySelector('#we-status').textContent.includes('Gespeichert'));
  const [item] = JSON.parse(await readFile(path));
  console.log(item);
  assert.equal(item.asset,'wood_mouse');
  assert.ok(item.event && item.lines.every(line => line.audio));
  await page.reload();
  await page.waitForSelector('#we-list option:nth-child(2)',{state:'attached'});
  await page.selectOption('#we-list',{index:1});
  assert.equal(await page.locator('#we-lines .ready').count(),2);
  await click('delete');
  await click('undo');
  assert.equal(await page.locator('#we-list option').count(),2);
  await page.selectOption('#we-list',{index:1});
  await page.locator('textarea').first().fill('Neuer Text');
  assert.equal(await page.locator('#we-lines .ready').count(),1);
  await click('undo');
  // Load a fixture directly over the player's start and verify actual gameplay.
  await writeFile(path, JSON.stringify([{...item,x:240,y:784,radius:150}]));
  await page.goto(url + '?mode=classic');
  await page.getByRole('button',{name:'Neues Spiel'}).click();
  await page.waitForFunction(()=>window.played.filter(url=>url.includes('/created/')).length===2);
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await server.close();
  await rm(root,{recursive:true});
}
