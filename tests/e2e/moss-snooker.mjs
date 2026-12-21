/** Play a full frame via touch, then verify the checkpoint and world table. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8256}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/' + name + '.png'});
  };
  const scene = fn => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'))`);
  const button = name => page.getByRole('button', {name});
  const resume = async () => {
    await page.reload();
    await button(/^Weiter ·/).tap();
    await page.locator('.bz-ui').waitFor();
  };
  await page.goto(server.resolvedUrls.local[0]);
  await button('Neues Spiel').tap();
  const next = page.locator('.bz-dialogue-box button');
  await next.waitFor();
  while (await next.isVisible()) await next.tap();
  await shot('moss-field');
  await page.locator('.bz-pause-btn').tap();
  await button(/Moos-Snooker/).tap();
  const table = page.locator('.moss-surface canvas');
  await table.waitFor();
  for (const [width,height] of [[390,844],[320,568],[568,320],[844,390],[1100,760]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(300);
    await shot('moss-'+width);
    const box = await table.boundingBox();
    assert.ok(box.width > 180 && box.height > 200);
    assert.equal(box.width > box.height, width > height);
    assert.ok(box.x >= 0 && box.y >= 0 && box.x+box.width <= width && box.y+box.height <= height);
  }
  await page.setViewportSize({width:390,height:844});
  await button('Spielregeln').tap();
  await button('Zum Tisch').tap();
  await button('Spielregeln').tap();
  await page.keyboard.press('Escape');
  await page.locator('.moss-game dialog').waitFor({state:'hidden'});
  const before = await scene(s => s.save.bankedGlitzer);
  const stroke = button('Stoßen');
  const power = page.locator('.moss-tools input');
  const box = await table.boundingBox();
  for (const [x,y,strength,points] of [
    [420,98,65,1],[159,84,95,3],[368,216,80,4],[159,84,55,6],[548,231,65,7],
    [287,185,65,10],[159,84,65,12],[95,174,65,15],[524,163,80,19]
  ]) {
    await page.touchscreen.tap(box.x+box.width*y/348,box.y+box.height*(1-x/640));
    await power.fill(String(strength));
    await stroke.tap();
    await page.waitForFunction(() => !document.querySelector('.moss-tools button').disabled ||
      !document.querySelector('.moss-surface section').hidden);
    assert.equal(await page.locator('.moss-score span').first().textContent(),points+' P.');
  }
  await shot('moss-result');
  await button('Noch eine Runde').tap();
  assert.equal(await page.locator('.moss-score span').first().textContent(),'0 P.');
  await resume();
  assert.deepEqual(await scene(s => [s.save.mossWins,s.save.mossBest,s.save.bankedGlitzer]),[1,19,before+20]);
  await scene(s => s.hedgehog.setFootPosition(16018,614));
  await page.locator('.igel-btn-interact[aria-label="Spielen"]').tap();
  await table.waitFor();
  const touch = await page.context().newCDPSession(page);
  const pull = async end => {
    for (const [type,y] of [['touchStart',400],['touchMove',475],[end,0]]) {
      await touch.send('Input.dispatchTouchEvent',{type,touchPoints:y ? [{x:180,y}] : []});
    }
  };
  await pull('touchCancel');
  assert.match(await page.locator('.moss-score').textContent(),/0 Stöße/);
  await pull('touchEnd');
  await page.getByText('1 Stoß',{exact:true}).waitFor();
  await button('Zurück',{exact:true}).tap();
  await table.waitFor({state:'detached'});
  await page.locator(".bz-pause-btn").tap();
  await button(/Moos-Snooker/).tap();
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await page.getByText("1 Stoß",{exact:true}).waitFor();
  await page.keyboard.press("Escape");
  await table.waitFor({state:"detached"});
  assert.deepEqual(errors, []);
  console.log('Snooker layout, clearance, replay, reward, world entry, drag and cancel passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
