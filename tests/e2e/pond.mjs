/** Run against the production build with the same Playwright setup as mobile-controls.mjs. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { wx, wxy } from './worldLayout.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8242 }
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

  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  await tap('Neues Spiel');
  await page.locator('.journey-bar').waitFor();
  // Start on dry ground. All entries, collisions, exits and retries use normal physics.
  const result = await page.evaluate((startX) => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    scene.gameState.missions.stage = 2;
    scene.hedgehog.setFootPosition(startX, 730);
    const game = scene.game;
    let time = game.loop.now;
    function move(dx, dy, frames) {
      scene.inputController.setVirtualAxis(dx, dy);
      for (let i = 0; i < frames; i++) {
        time += 1000 / 60;
        game.headlessStep(time, 1000 / 60);
      }
    }
    function state() {
      const p = scene.hedgehog.getFootPosition();
      return {x:Math.round(p.x), y:Math.round(p.y), wet:scene.waterSystem.isWet,
        clip:scene.waterSystem.lastTransition?.clip, seconds:scene.pondSeconds};
    }
    move(1,0,180);
    const entry = state();
    move(0,0,1510);
    const timeout = state();
    move(1,0,125);
    move(-1,0,150);
    const retreat = state();
    move(1,0,400);
    const steepBank = document.querySelector('.igel-btn-interact').getAttribute('aria-label');
    scene.inputController.queueVirtualInteract();
    move(1,0,75);
    const wall = state();
    move(0,-1,122);
    move(1,0,85);
    const exit = state();
    move(0,1,69);
    move(1,0,84);
    move(0,0,2);
    return {entry, timeout, retreat, steepBank, wall, exit, reachedMower:scene.robotMowers[0].boss.phase !== 'idle',
      note: scene.gameState.discoveredNotes.includes('note_water_ramp')};
  }, wx(2850));
  assert.equal(result.entry.wet, true);
  assert.equal(result.timeout.wet, false);
  assert.equal(result.timeout.x, wx(2948));
  assert.equal(result.retreat.wet, false);
  assert.ok(result.retreat.x < wx(2976));
  assert.equal(result.steepBank, 'Ansehen', 'a steep bank invites inspection without promising an exit');
  assert.equal(result.wall.wet, true);
  assert.equal(result.wall.clip, 'swim_blocked');
  assert.equal(result.exit.wet, false);
  assert.equal(result.exit.clip, 'water_exit');
  assert.ok(result.exit.x > wx(3168));
  assert.equal(result.exit.seconds, 0);
  assert.ok(result.note && result.reachedMower);
  assert.deepEqual(errors, []);
  console.log('Pond entry, timeout, retreat, blocked shore, low exit and onward route passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
