/** Verify NPC turns, score separation, rewards and replay. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8259}});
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
  const invitation = page.locator('.bz-dialogue-offer');
  while (!(await invitation.isVisible())) await next.tap();
  await shot('kuno-invitation');
  const challenge=async name=>{
    await page.locator('.bz-pause-btn').tap();
    await button(name).tap();
    await shot('duel-'+name.source);
    await button('Gegen Gitti').tap();
    await button('Solo spielen').waitFor();
  };
  const table=page.locator('.moss-surface canvas');
  const before=await scene(s=>s.save.bankedGlitzer);
  await button('Waldkegeln').tap();
  await button('Solo spielen').waitFor();
  await table.waitFor();
  const roll=button('Rollen');
  for(const x of [155,163,185]) {
    const box=await table.boundingBox();
    await page.touchscreen.tap(box.x+x/348*box.width,box.y+145/640*box.height);
    await roll.tap();
    await page.locator('.duel-turn').filter({hasText:'Kuno'}).waitFor();
    assert.ok(await roll.isDisabled());
    await shot('kuno-'+x);
    await page.waitForFunction(()=>!document.querySelector('.moss-tools button').disabled ||
      !document.querySelector('.moss-surface section').hidden);
  }
  await shot('kuno-result');
  await page.getByText(/Auf der Rückseite steht/).waitFor();
  const result=await page.locator('.moss-surface section p').first().textContent();
  assert.match(result,/Du 27 : \d+ Kuno/);
  const gain=result.includes('27 : 27')?0:10;
  await button('Noch eine Runde').tap();
  await button('Solo spielen').tap();
  await button('Gegen Kuno').waitFor();
  await button('Zurück',{exact:true}).tap();
  await resume();
  assert.deepEqual(await scene(s=>[s.save.kegelBest,s.save.kegelWins,s.save.bankedGlitzer]),[0,0,before+gain]);
  assert.ok(await scene(s=>s.save.kunoSexten && !s.save.kunoPustertal));
  await scene(s=>s.recordHeistLoot(24,'hq_sexten'));
  assert.deepEqual(await scene(s=>[s.activeHeist.phase,s.alarm.stars,s.save.cutCircuits.length]),['getaway',0,0]);
  await scene(s=>s.completeActiveHeist());
  while(await next.isVisible()) await next.tap();
  await scene(s=>{s.startMainHeist('hq_pustertal');});
  while(!(await invitation.isVisible())) await next.tap();
  assert.equal(await page.locator('.bz-dialogue-who').textContent(),'Gitti die Fuchs-Wirtin');
  assert.ok(await page.locator('.bz-dialogue-face').isVisible());
  await shot('kuno-pustertal');
  await button('Moos-Snooker').tap();
  await button('Solo spielen').waitFor();
  const strike=button('Stoßen');
  await strike.tap();
  await page.getByText(/Dein Bonusstoß/).waitFor();
  await shot('kuno-bonus');
  const box=await table.boundingBox();
  await page.touchscreen.tap(box.x+84/348*box.width,box.y+(1-159/640)*box.height);
  await strike.tap();
  await page.locator('.duel-turn img').waitFor();
  assert.match(await page.locator('.duel-turn').textContent(),/Gitti/);
  await page.getByText(/Gitti zielt/).waitFor();
  assert.ok(await strike.isDisabled());
  await shot('kuno-table');
  await page.getByText(/Gitti stößt/).waitFor();
  await page.waitForFunction(()=>!document.querySelector('.moss-tools button').disabled);
  assert.match(await page.locator('.duel-turn').textContent(),/Du 3/);
  await button('Zurück',{exact:true}).tap();
  assert.equal(await scene(s=>s.save.kunoPustertal),false);
  await challenge(/Moos-Snooker/);
  await button('Zurück',{exact:true}).tap();
  // Exercise the same finish callback for a lost match, without replaying a long random frame.
  assert.equal(await scene(s=>s.hud.callbacks.onLaneWin('moss',1,12)),0);
  await resume();
  assert.ok(await scene(s=>s.save.kunoPustertal && s.save.kunoSexten));

  await scene(s=>{
    s.activeHeist.peakAlarmStars=1;
    s.recordHeistLoot(32,'hq_pustertal');
  });
  assert.ok(await scene(s=>s.alarm.stars>0));
  assert.deepEqual(errors,[]);
  console.log('Kuno and Gitti story invitations, turns, rewards, clues, reload and alarm branches passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
