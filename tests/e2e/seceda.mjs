/** „Nur ich und die Berge“ from the queue to the turnstile, on a phone: talk, take the camera, three true pictures. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8249}});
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
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const next = page.locator('.bz-dialogue-box button').last();
  const act = page.locator('.igel-btn-interact');
  const talk = async (name) => {
    await next.waitFor();
    if (name) await shot(name);
    const lines = [];
    while (await next.isVisible()) {
      lines.push(await page.locator('.bz-dialogue-box').innerText());
      await next.tap();
      await page.waitForTimeout(80);
    }
    return lines.join('\n');
  };
  const go = async (x, y) => {
    await scene((s, [x, y]) => {
      s.hedgehog.setFootPosition(x, y);
      s.cameras.main.centerOn(x, y);
    }, [x, y]);
    await page.waitForTimeout(400);
  };

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  await scene(s => {
    s.save.completedMainQuests.push('hq_sexten', 'hq_pustertal');
    s.save.completedMainQuests.push('hq_gemuesegarten'); // or its dialogue would start next door
    s.unlockRegionWest('pustertal');
    s.unlockRegionWest('eisacktal');
    s.activeHeist = null;
  });

  await go(11360, 290);
  await page.waitForTimeout(1200);
  await shot('seceda-queue');
  await act.tap();
  assert.match(await talk(), /Platz 37/i);

  await go(11492, 300);
  await shot('seceda-turnstile');
  await act.tap();
  assert.match(await talk('seceda-intro'), /Das andere Rad/);

  await go(11600, 300);
  await page.waitForTimeout(600);
  await shot('seceda-chiara');
  await act.tap();
  assert.match(await talk(), /Ich bin die Natur/);
  const canvas = page.locator('.sp-view canvas');
  await canvas.waitFor();
  const label = page.locator('.sp-label'), says = page.locator('.seceda-photo .bz-activity-hero');
  const shoot = page.getByRole('button', {name:/Abdrücken/});
  await page.waitForTimeout(500);
  await shot('seceda-camera');
  await shoot.tap();
  assert.match(await says.innerText(), /Nochmal/);

  // Left to the turnstile and the queue by the button, back by dragging.
  const pan = async (name, wanted) => {
    const box = await page.getByRole('button', {name}).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForFunction(t => document.querySelector('.sp-label').textContent === t, wanted);
    await page.waitForTimeout(150);
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.equal(await label.innerText(), wanted);
  };
  await pan('Kamera nach links', 'Nur Berg');
  await shoot.tap();
  assert.match(await says.innerText(), /gar nicht drauf/);
  await pan('Kamera nach links', 'Das Drehkreuz ohne Zaun');
  await shoot.tap();
  await page.waitForTimeout(500);
  await shot('seceda-shot');
  await pan('Kamera nach links', 'Die Warteschlange');
  await shoot.tap();
  assert.equal(await page.locator('.sp-strip .is-true').count(), 2);
  const box = await canvas.boundingBox();
  for (let i = 0; i < 3 && await label.innerText() !== 'Die offene Handtasche'; i++) {
    await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2);
    await page.mouse.down();
    for (let k = 1; k <= 12 && await label.innerText() !== 'Die offene Handtasche'; k++) {
      await page.mouse.move(box.x + box.width - 20 - k * 27, box.y + box.height / 2);
      await page.waitForTimeout(140);
    }
    await page.mouse.up();
  }
  assert.equal(await label.innerText(), 'Die offene Handtasche');
  await shoot.tap();
  await page.waitForTimeout(600);
  await shot('seceda-done');
  assert.match(await page.locator('.sp-view .bz-live-pill').innerText(), /11 Zuschauer/);
  await page.getByRole('button', {name:'Kamera zurückgeben'}).tap();
  assert.match(await talk(), /Kalterer See/);

  // She walks to the turnstile and rattles at it; then everybody goes home.
  assert.match(await talk('seceda-klack'), /Raus kostet auch fünf/);
  await page.waitForTimeout(1500);
  await shot('seceda-away');
  assert.deepEqual(await scene(s => [s.save.completedSideQuests.includes('sq_seceda_foto'), s.save.unlockedTrophies.includes('tr_no_timeslot')]), [true, true]);
  await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').seceda.gone.length === 0, null, {timeout:20000});
  await go(11512, 310);
  await act.tap();
  assert.match(await talk(), /kein Umsatz/);
  assert.deepEqual(errors, []);
  console.log('Seceda: queue, turnstile, camera on touch, three true pictures and the way out work');
} finally {
  await browser?.close();
  await new Promise(done => server.httpServer.close(done));
}
