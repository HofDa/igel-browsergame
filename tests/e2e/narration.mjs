/** Check actual decoded narration and the silent fallback without relying on OS voices. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { wx } from './worldLayout.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await createServer({configFile:'vite/config.dev.mjs', cacheDir:'node_modules/.vite-narration', logLevel:'error',
  server:{host:'127.0.0.1', port:8284, hmr:false, watch:null}});
await server.listen();
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox','--disable-webgl','--autoplay-policy=user-gesture-required']});
  const page = await browser.newPage({viewport:{width:844,height:390}, isMobile:true, hasTouch:true});
  page.setDefaultTimeout(75000);
  const errors = [], clips = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {if (r.url().includes('/voice/de/')) clips.push(r.url())});
  const tap = name => page.getByRole('button',{name,exact:true}).tap();
  const select = page.locator('.narration-picker select');
  const narrator = page.getByRole('combobox', {name:'Stimme'});
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.samples = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer) window.samples.push(this.buffer.duration);
      return start.apply(this, args);
    };
  });
  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  assert.equal(await select.inputValue(),'both');
  await select.selectOption('text');
  assert.ok(await narrator.isHidden());
  await page.reload();
  assert.equal(await select.inputValue(),'text', 'A saved text choice is kept');
  await select.selectOption('both');
  assert.equal(await narrator.inputValue(),'thorsten');
  await narrator.selectOption('kerstin');
  await tap('Hörprobe');
  await page.waitForFunction(() => window.samples.some(seconds => seconds > 2));
  assert.match(clips[0], /\/voice\/de\/kerstin\//);
  await tap('Stopp');
  await page.reload();
  assert.equal(await narrator.inputValue(),'kerstin');
  clips.length = 0;
  await tap('Neues Spiel');
  await page.locator('.journey-bar').waitFor();
  const played = () => page.waitForFunction(() => {
    const g = window.__igelGame.scene.getScene('GameScene');
    return g.storyAudio.narration.source?.buffer?.duration > 1 && g.storyAudio.context.state === 'running';
  }, null, {timeout:14000});
  await played();
  assert.ok(await page.locator('.trail-memory').isVisible());
  assert.equal(clips.length,1);
  assert.match(clips[0], /\/voice\/de\/kerstin\//);
  assert.equal(await page.locator('.weight').getAttribute('aria-valuetext'),'250 g');
  await tap('Pause');
  assert.equal(await select.inputValue(),'both');
  assert.equal(await narrator.inputValue(),'kerstin');
  assert.equal(await page.evaluate(() => !!window.__igelGame.scene.getScene('GameScene').storyAudio.narration.source), false);
  await tap('Hörprobe');
  await played();
  await narrator.selectOption('thorsten');
  assert.equal(await page.evaluate(()=>localStorage.getItem('igel.narrator')), 'thorsten');
  assert.equal(await page.evaluate(() => !!window.__igelGame.scene.getScene('GameScene').storyAudio.narration.source), false);
  await select.selectOption('voice');
  await tap('Weiterspielen');
  await tap('Notizen');
  await page.getByText('Meine Reise · Kapitel 1').tap();
  await tap('Kapitel 1 anhören');
  await played();
  assert.ok(await page.locator('.chapter-journal p').first().isVisible());
  await tap('Anhalten');
  await tap('Zurück ins Spiel');
  const visit = async () => {
    await page.evaluate(() => {
      const g = window.__igelGame.scene.getScene('GameScene');
      g.hedgehog.setFootPosition(725,660); // Rosi at the big apple tree
    });
    await page.waitForFunction(() => {
      const g = window.__igelGame.scene.getScene('GameScene');
      return g.modalLockRemaining <= 0 && g.getInteractionAction()==='inspect';
    });
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.story-card').waitFor();
  };
  await visit();
  await played();
  assert.match(clips.at(-1), /\/voice\/de\/[a-f0-9]+\.mp3$/);
  await page.locator('.story-card .story-beats.voiced').waitFor({state:'attached'});
  assert.ok(await page.locator('.story-card .story-beats').isHidden());
  await tap('Puls runter');
  assert.ok(await page.locator('.story-board').isVisible());
  await tap('Zurück in den Garten');
  await page.evaluate(() => {
    const g=window.__igelGame.scene.getScene('GameScene');
    g.hedgehog.setFootPosition(430,742);
    g.energySystem.setValues(15,472);
    g.gameState.missions.stories=2;
    g.gameState.missions.moss=2;
  });
  await page.locator('.weight.safe').waitFor();
  await page.locator('.energy.low').waitFor();
  await page.route('**/voice/de/**', r=>r.abort());
  await visit();
  await page.waitForFunction(() => !window.__igelGame.scene.getScene('GameScene').storyAudio.narration.request);
  assert.ok(await page.locator('.story-card .story-beats').isVisible());
  await tap('Später');
  await tap('Pause');
  await select.selectOption('text');
  assert.ok(await narrator.isHidden());
  assert.equal(await page.evaluate(()=>localStorage.getItem('igel.narration')), 'text');
  const before = clips.length;
  await tap('Weiterspielen');
  await page.evaluate(() => window.__igelGame.scene.getScene('GameScene').journey.openChapter());
  await page.locator('.chapter-opening').waitFor();
  assert.equal(clips.length,before);
  // The player just sniffed at the hazelnut. A fresh press can still answer the second call.
  await page.evaluate((x) => {
    const g = window.__igelGame.scene.getScene('GameScene');
    g.gameState.missions.stage = 1;
    g.hedgehog.setFootPosition(x,571);
  }, wx(2309));
  await page.waitForFunction(() => !!window.__igelGame.scene.getScene('GameScene').journey.call);
  await page.evaluate(() => {
    const g = window.__igelGame.scene.getScene('GameScene');
    g.hedgehog.sniffCooldown = 5;
    g.inputController.queueVirtualSniff();
  });
  await page.waitForFunction(() => window.__igelGame.scene.getScene('GameScene').gameState.missions.answeredCalls === 2, null, {timeout:5000});
  assert.deepEqual(errors,[]);
  console.log('Both German narrators, sample, saved preferences, dialogue, journal, missing audio, silent mode and call response passed.');
} finally {
  await browser?.close();
  await server.close();
}
