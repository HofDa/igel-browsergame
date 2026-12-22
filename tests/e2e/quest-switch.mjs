/** Two side quests open at once on a phone: the signpost, the text and the map follow the one that is tracked. */
import assert from 'node:assert/strict';
import { preview } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const landscape = process.env.LANDSCAPE;
const server = await preview({configFile:'vite/config.prod.mjs', preview:{host:'127.0.0.1', port:8272 + (landscape ? 1 : 0)}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM ?? '/usr/bin/chromium',
    args:['--no-sandbox', '--disable-webgl']});
  const page = await browser.newPage({viewport:landscape ? {width:844,height:390} : {width:390,height:844}, hasTouch:true, isMobile:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/' + name + '.png'});
  };
  const scene = (fn, arg) => page.evaluate(`(${fn})(window.__igelGame.scene.getScene('BeutezugScene'), ${JSON.stringify(arg) ?? 'undefined'})`);
  const next = page.locator('.bz-dialogue-box button').last();
  const act = page.locator('.igel-btn-interact');
  const talk = async () => {
    await next.waitFor({timeout:20000});
    const lines = [];
    while (await next.isVisible()) {
      lines.push(await page.locator('.bz-dialogue-box').innerText());
      await next.tap();
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(250);
    return lines.join('\n');
  };
  const go = async (x, y, wait = 400) => {
    await scene((s, [x, y]) => {
      s.hedgehog.setFootPosition(x, y);
      s.stoney.teleportNear(x, y);
      s.cameras.main.centerOn(x, y);
    }, [x, y]);
    await page.waitForTimeout(wait);
  };
  /** What the player reads on top, and where the ring on the ground and the point on the small map are. */
  const guide = () => scene(s => ({
    sign: s.hud.waypointPill.hidden ? '' : s.hud.waypointPill.textContent,
    text: s.hud.objectiveEl.textContent,
    ring: [Math.round(s.beaconRing.x), Math.round(s.beaconRing.y)]
  }));
  const leads = async (sign, text, why) => {
    const now = await guide();
    assert.match(now.sign, sign, why);
    assert.match(now.text, text, why);
    return now;
  };
  /** Through the quest list, as a player would. */
  const track = async title => {
    await scene(s => s.hud.openMap(s.save, 'paper'));
    const card = page.locator('.bz-item-card', {hasText:title});
    if (!await card.count()) await scene(s => s.hud.openMap(s.save, 'map'));
    await card.getByRole('button', {name:'Duft-GPS setzen'}).tap();
    await card.getByRole('button', {name:/Aktiv verfolgt/}).waitFor();
    await scene(s => s.hud.closeModal());
    await page.waitForTimeout(300);
  };

  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', {name:'Neues Spiel'}).tap();
  await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'));
  await talk();
  // Everything open up to Meran; only the Eisacktal still has its heist to come.
  await scene(s => {
    for (const id of ['hq_sexten', 'hq_pustertal', 'hq_gemuesegarten', 'hq_kaltern', 'hq_meran']) s.save.completedMainQuests.push(id);
    for (const r of ['pustertal', 'eisacktal', 'kaltern', 'meran']) s.unlockRegionWest(r);
    s.activeHeist = null;
  });

  // „Das Dreizehnte“ begins, and is left standing.
  await go(6786, 486, 1200);
  await act.tap();
  assert.match(await talk(), /Zwölf müssen es sein/);
  await go(6400, 600);
  await leads(/Mandl/, /^Mandln zählen/, 'one quest open');

  // „Boot neun, bitte zurück“ begins: from here on it leads, step by step.
  await go(13862, 604, 1500);
  await act.tap();
  assert.match(await talk(), /Seit 2011/);
  await leads(/Schwan/, /Lenk den Schwan/, 'the newer quest leads');
  await shot('switch-swan');
  await go(13684, 520);
  await act.tap();
  assert.match(await talk(), /Wir haben nur acht Boote/);
  await go(13862, 604);
  const boat = await leads(/Boot sechs/, /Boot sechs hängt/, 'and after the talk with the swan it points to the boat');
  assert.ok(boat.ring[0] > 13600, 'the ring lies at the jetty: ' + boat.ring);
  await shot('switch-boat');

  // Back and forth on the map: neither has lost its place.
  await track('Das Dreizehnte');
  await leads(/Mandl/, /^Mandln zählen: 1 von 12/, 'picked on the map');
  await track('Boot neun');
  await leads(/Boot sechs/, /Boot sechs hängt/, 'and back');
  // Something that is not under way yet can lead as well.
  await track('Vier Minuten');
  await leads(/Vier Minuten/, /Vier Minuten/, 'a quest that has not begun');
  // Whoever goes back and asks the toad again is on her job again.
  await go(6786, 486, 900);
  await act.tap();
  await page.waitForTimeout(300);
  await go(6400, 600);
  await leads(/Mandl/, /^Mandln zählen/, 'asked again');

  // The bus and the Eisacktal heist are close neighbours: no heist begins while the coach is being kept.
  await go(11146, 452, 1200);
  await act.tap();
  assert.match(await talk(), /Macht, dass einmal einer fünf bleibt/);
  await go(11040, 424, 500);
  assert.equal(await scene(s => s.activeHeist), null);
  assert.match((await guide()).text, /nächsten Bus|^Abfahrt/);

  // Fleeing and alarm come first, whatever is tracked.
  await go(10680, 640, 700);
  await talk();
  assert.equal(await scene(s => s.activeHeist?.questId), 'hq_eisacktal');
  await track('Boot neun');
  await leads(/Boot sechs/, /Boot sechs hängt/, 'a tracked quest leads while one only looks around');
  await scene(s => { s.activeHeist.phase = 'getaway'; });
  await page.waitForTimeout(200);
  await leads(/Leise ins Versteck/, /Leise ins Versteck/, 'the way out leads');
  await scene(s => { for (const g of s.guards) g.disabled = true; s.alarm.ensureMinimumStars(2); });
  await page.waitForTimeout(200);
  const flight = await guide();
  assert.ok(await scene(s => s.alarm.stars) > 0);
  assert.match(flight.sign, /Flucht ins Versteck/);
  assert.doesNotMatch(flight.text, /Boot sechs/, 'nobody reads about boats on the run');
  await shot('switch-flight');
  assert.deepEqual(errors, []);
  console.log('Quest switch: signpost, text and ring follow the tracked quest, alarm and flight go first');
} finally { await browser?.close(); await new Promise(resolve => server.httpServer.close(resolve)); }
process.exit(0);
