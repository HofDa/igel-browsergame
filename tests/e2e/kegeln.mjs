/** Play Waldkegeln on a phone and verify the reward. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8258}});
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
  await shot('kegel-field');
  const before=await scene(s=>s.save.bankedGlitzer);
  await page.locator('.bz-pause-btn').tap();
  await button(/Waldkegeln/).tap();
  const lane=page.locator('.moss-surface canvas');
  await page.waitForTimeout(300);
  await shot('kegel-start');
  assert.deepEqual(errors,[]);
  await lane.waitFor({timeout:4000});
  for (const [width,height,x] of [[390,844,155],[844,390,163],[390,844,185]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(300);
    await shot('kegel-'+x);
    const box=await lane.boundingBox();
    assert.equal(box.width>box.height,width>height);
    const u=width>height?1-145/640:x/348;
    const v=width>height?x/348:145/640;
    await page.touchscreen.tap(box.x+u*box.width,box.y+v*box.height);
    await button('Rollen').tap();
    await page.waitForTimeout(490);
    await shot('kegel-roll-'+x);
    await page.waitForFunction(()=>!document.querySelector('.moss-tools button').disabled ||
      !document.querySelector('.moss-surface section').hidden);
  }
  await shot('kegel-end');
  assert.equal(await page.locator('.moss-score span').last().textContent(),'27 Holz');
  await button('Noch eine Runde').tap();
  await resume();
  assert.deepEqual(await scene(s=>[s.save.kegelBest,s.save.kegelWins,s.save.bankedGlitzer]),[27,1,before+20]);
  await scene(s=>s.hedgehog.setFootPosition(16164,555));
  await page.locator('.igel-btn-interact[aria-label="Kegeln"]').tap();
  await lane.waitFor();
  await lane.focus();
  await page.keyboard.press('Space');
  await page.getByText('Wurf 2/2').waitFor();
  const touch=await page.context().newCDPSession(page);
  for(const end of ['touchCancel','touchEnd']) {
    for(const [type,y] of [['touchStart',580],['touchMove',370],[end,0]]) {
      await touch.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:190,y}]:[]});
    }
    if(end==='touchCancel') assert.equal(await button('Rollen').isEnabled(),true);
  }
  await page.getByText('Runde 2/3').waitFor();
  await button('Zurück',{exact:true}).tap();
  assert.deepEqual(errors,[]);
  console.log('Waldkegeln clearance, rotation, reward, world entry and second throw passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
