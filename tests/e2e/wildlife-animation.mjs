/** Run against the production build with the same Playwright setup as mobile-controls.mjs. */
import assert from 'node:assert/strict';
import { preview } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8271 }
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const tap = name => page.getByRole('button', { name }).first().tap();

  await page.goto(server.resolvedUrls.local[0] + '?mode=classic&touch=qa');
  await tap('Neues Spiel');
  await page.locator('.journey-bar').waitFor();
  const results = await page.evaluate(() => {
    const game = window.__igelGame;
    const scene = game.scene.getScene('GameScene');
    const scheduler = scene.wildlifeManager.microScheduler;
    const renderer = scene.microEventRenderer;
    const ctx = scene.buildMicroEvalContext({ x: 520, y: 380 }, true);
    const run = ctx.world.coopRunBounds;
    const pond = ctx.world.habitats.waterBodies[0].rect;
    scheduler.setEnabled(false);
    scheduler.abortAll('qa', ctx);
    scheduler.setSeed(120);
    const update = scheduler.update.bind(scheduler);
    let time = game.loop.now;
    const results = [];
    // Control the observer and time of day, but run the production scene, sprite manager and render loop.
    for (const [id, x, y, scare] of [
      ['ME-033', run.x - 150, run.y + run.height + 120, false],
      ['ME-034', pond.x + pond.width / 2, pond.y + pond.height + 160, false],
      ['ME-032', 520, 380, false], ['ME-032', 520, 380, true]
    ]) {
      scene.hedgehog.setFootPosition(x, y);
      const observer = { ...ctx, playerPosition: { x, y }, playerSpeedPxPerSec: 0,
        nightPhase: id === 'ME-032' ? 'NIGHT' : 'DUSK', weather: 'dry_autumn' };
      scheduler.resetCooldowns();
      const start = scheduler.forceStart(id, observer);
      if (!start.started) throw Error(id + ' ' + start.reason);
      const frames = {};
      let visuals = [];
      let strokes = 0;
      scheduler.update = dt => {
        const tick = update(dt, observer);
        visuals = tick.visuals;
        return tick;
      };
      for (let i = 0; i < 1600 && scheduler.isRunning(id); i++) {
        time += 1000 / 60;
        if (i % 12 === 0) game.step(time, 1000 / 60);
        else game.headlessStep(time, 1000 / 60);
        for (const v of visuals) {
          if (v.kind === 'water_ripple' && v.extra.stroke < 1 / 60) {
            const bird = visuals.find(actor => actor.kind === 'blackbird');
            const frame = renderer.liveSprites.get(bird.id).sprite.anims.currentFrame.index;
            if (bird.clip !== 'bath' || ![3, 4, 7, 8].includes(frame)) throw Error('Splash out of sync at frame ' + frame);
            strokes++;
          }
          if (!['marten', 'blackbird', 'sparrow'].includes(v.kind)) continue;
          const sprite = renderer.liveSprites.get(v.id)?.sprite;
          const anim = sprite?.anims.currentAnim;
          if (anim?.key !== v.clip + '_' + v.facing) throw Error(id + ' missing ' + v.clip + ' got ' + anim?.key);
          (frames[v.clip] ??= new Set()).add(sprite.anims.currentFrame.index);
          if (scare && i > 50) {
            observer.playerPosition = { x: v.x + 45, y: v.y };
            observer.playerInCover = false;
          }
        }
      }
      if (id === 'ME-034' && strokes !== 8) throw Error('Expected eight downstrokes, got ' + strokes);
      if (scheduler.isRunning(id) || renderer.liveSprites.size) throw Error(id + ' did not finish cleanly');
      results.push(Object.fromEntries(Object.entries(frames).map(([key, set]) => [key, set.size])));
    }
    scheduler.update = update;
    return results;
  });
  console.log(results);
  for (const bath of results.slice(0, 2)) {
    assert.equal(bath.bath, 12);
    assert.equal(bath.shake, 10);
    assert.equal(bath.fly, 8);
  }
  assert.equal(results[2].carry, 12);
  assert.equal(results[2].carry_wait, 8);
  assert.equal(results[3].carry_run, 10);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
