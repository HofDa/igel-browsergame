/** Run against the production build with the same Playwright setup as mobile-controls.mjs. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { wx, wxy } from './worldLayout.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8257 }
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(server.resolvedUrls.local[0] + '?touch=qa');
  await page.getByText('Neues Spiel').click();
  await page.locator('.journey-bar').waitFor();
  const result = await page.evaluate((spots) => {
    const game = window.__igelGame;
    game.loop.stop();
    const scene = game.scene.getScene('GameScene');
    const cameras = scene.cameras;
    const optimized = cameras.getVisibleChildren;
    // Trees, hedges and flowers are not in the display list. This is what Phaser would draw if they were.
    const { scenery } = scene, age = object => scenery.things.get(object)?.age ?? 0;
    const everything = () => [...scene.children.list, ...scenery.everything()]
      .sort((a, b) => a.depth - b.depth || age(a) - age(b));
    const original = (_, camera) =>
      Object.getPrototypeOf(cameras).getVisibleChildren.call(cameras, everything(), camera);
    const camera = cameras.main;
    const ctx = game.canvas.getContext('2d');
    const render = filter => {
      cameras.getVisibleChildren = filter;
      game.renderer.preRender();
      game.scene.render(game.renderer);
      game.renderer.postRender();
    };
    const pixels = filter => {
      render(filter);
      return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
    };
    camera.stopFollow();
    // Count Canvas paint calls separately from the timing run.
    function paints(filter) {
      let count = 0;
      const methods = ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage'];
      for (const key of methods) {
        const paint = ctx[key].bind(ctx);
        ctx[key] = (...args) => { count++; return paint(...args); };
      }
      try {
        render(filter);
        return count;
      } finally {
        for (const key of methods) delete ctx[key];
      }
    }
    camera.centerOn(320, 750);
    const originalPaints = paints(original);
    const optimizedPaints = paints(optimized);
    const views = [];
    for (const [x, y] of spots) {
      camera.centerOn(x, y);
      const before = pixels(original);
      const after = pixels(optimized);
      const all = original(scene.children.list, camera);
      const kept = optimized(scene.children.list, camera);
      views.push({ x, y, all: all.length, kept: kept.length, identical: before.every((v,i) => v === after[i]) });
    }
    camera.centerOn(320, 750);
    const coop = scene.worldDef.martenCoopEvent.coopPosition;
    const second = cameras.add(180, 90, 320, 160).setZoom(320 / 245).centerOn(coop.x, coop.y - 20);
    const before = pixels(original);
    const split = pixels(optimized).every((v,i) => v === before[i]);
    cameras.remove(second);
    // Compare full frames at the same location. Timings are diagnostic only.
    let time = game.loop.now;
    function frames(filter, count) {
      cameras.getVisibleChildren = filter;
      const start = performance.now();
      for (let i = 0; i < count; i++) game.step(time += 1000 / 60, 1000 / 60);
      return (performance.now() - start) / count;
    }
    frames(original, 10);
    frames(optimized, 10);
    const a = frames(original, 30);
    const b = frames(optimized, 60);
    const c = frames(original, 30);
    return { views, split, originalPaints, optimizedPaints, originalMs: (a+c)/2, optimizedMs: b };
  }, [[320,750], [820,450], [2080,550], [3072,725], [3600,450], [4350,560], [5000,540], [6208,512], [0,0]].map(wxy));
  console.table(result.views);
  console.log('Canvas paint calls before and after', result.originalPaints, result.optimizedPaints);
  console.log('Mean ms/frame before and after', result.originalMs, result.optimizedMs);
  assert.ok(result.split && result.views.every(view => view.identical));
  assert.ok(result.views[0].kept < result.views[0].all / 2);
} finally {
  await browser?.close();
  server.httpServer.close();
}
