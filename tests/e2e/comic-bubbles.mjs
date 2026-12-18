// Comic speech bubbles, echo ping-pong, Tierisch voice mode, two-tap pacing, Back/Replay, two-shot framing, talk badges & journal log.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');

const server = await createServer({
  configFile: 'vite/config.dev.mjs',
  cacheDir: 'node_modules/.vite-comic-e2e',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 8297, hmr: false, watch: null }
});
await server.listen();

let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => { console.log(e.stack); errors.push(e.message); });

  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.animalSamples = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer) window.animalSamples.push(this.buffer.duration);
      return start.apply(this, args);
    };
  });

  const url = server.resolvedUrls.local[0];
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // 0. Voice Dial: test Tierisch ("animal") mode + live procedural Hörprobe on title screen.
  const modeSelect = page.locator('.narration-picker select');
  const voiceSelect = page.getByRole('combobox', { name: 'Stimme' });
  await modeSelect.selectOption('animal');
  assert.ok(await voiceSelect.isHidden(), 'human narrator select hides in Tierisch mode');
  await page.getByRole('button', { name: 'Hörprobe' }).click();
  await page.waitForFunction(() => window.animalSamples.some(sec => sec > 0.3), null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => localStorage.getItem('igel.narration')), 'animal');
  // Switch back to 'both' for standard comic scene checks.
  await modeSelect.selectOption('both');
  assert.ok(await voiceSelect.isVisible());

  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  await page.waitForFunction(
    () => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog
  );

  const step = (fn) => page.evaluate(code => {
    const scene = window.__igelGame.scene.getScene('GameScene');
    const game = scene.game;
    let time = game.loop.now;
    const tick = (n = 4) => {
      for (let i = 0; i < n; i++) {
        time += 1000 / 60;
        game.headlessStep(time, 1000 / 60);
      }
    };
    return new Function('scene', 'tick', code)(scene, tick);
  }, fn);

  const bubbleState = () => page.evaluate(() => {
    const el = document.querySelector('.encounter-caption');
    if (!el || el.hidden) return null;
    const rect = el.getBoundingClientRect();
    const tail = el.querySelector('.comic-tail');
    const burst = el.querySelector('.comic-burst');
    const speechPath = el.querySelector('.tail-speech-fill');
    const thoughtDots = el.querySelector('.tail-thought');
    const bar = document.querySelector('.journey-bar');
    const echo = document.querySelector('.encounter-echo');
    const echoRect = echo && !echo.hidden ? echo.getBoundingClientRect() : null;
    return {
      kind: el.dataset.kind,
      mode: el.dataset.mode,
      placement: el.dataset.placement,
      self: el.dataset.self,
      revealing: el.dataset.revealing,
      name: el.querySelector('.encounter-name')?.textContent ?? '',
      text: el.querySelector('.encounter-text')?.textContent ?? '',
      counter: el.querySelector('.comic-counter')?.textContent ?? '',
      backHidden: el.querySelector('.comic-back')?.hidden ?? true,
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height },
      tailVisible: tail ? getComputedStyle(tail).display !== 'none' : false,
      speechVisible: speechPath ? getComputedStyle(speechPath).display !== 'none' : false,
      thoughtVisible: thoughtDots ? getComputedStyle(thoughtDots).display !== 'none' : false,
      burstVisible: burst ? getComputedStyle(burst).display !== 'none' : false,
      barBottom: bar ? bar.getBoundingClientRect().bottom : 0,
      echo: echoRect ? {
        kind: echo.dataset.kind,
        name: echo.querySelector('.echo-name')?.textContent ?? '',
        text: echo.querySelector('.echo-text')?.textContent ?? '',
        rect: { left: echoRect.left, top: echoRect.top, right: echoRect.right, bottom: echoRect.bottom }
      } : null
    };
  });

  /** Advances past the current beat cleanly via the explicit Next control. */
  const advanceBeat = async () => {
    const before = await bubbleState();
    if (!before) return;
    if (before.kind === 'sound') {
      await page.locator('.encounter-caption').click({ position: { x: 10, y: 10 } });
    } else {
      await page.locator('.encounter-caption .comic-next').click();
    }
  };

  // 1. Opening chapter scene (1.1 via chapterScene): test two-tap reveal, Back, Space, memory, sound & caption.
  await step('tick(10);');
  await page.waitForFunction(() => {
    const el = document.querySelector('.encounter-caption');
    return el && !el.hidden;
  });

  const think = await bubbleState();
  assert.equal(think.kind, 'think', 'first beat of chapterScene is the hedgehog thought cloud');
  assert.equal(think.mode, 'anchored', 'thought cloud anchors to the hedgehog');
  assert.ok(think.placement === 'above' || think.placement === 'below', 'thought cloud shows directional trail');
  assert.equal(think.tailVisible, true);
  assert.equal(think.thoughtVisible, true);
  assert.equal(think.speechVisible, false);
  assert.equal(think.backHidden, true, 'back control hidden on beat 1');
  assert.match(think.counter, /^1\//);

  // Two-tap rule via keyboard Space: first press completes reveal on the SAME beat, second press advances to Mama's memory.
  if (think.revealing === 'true') {
    await page.keyboard.press('Space');
    const afterFirstPress = await bubbleState();
    assert.equal(afterFirstPress.kind, 'think', 'first Space finishes reveal without skipping the beat');
    assert.equal(afterFirstPress.revealing, 'false');
  }
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.dataset.kind === 'memory');
  const mem = await bubbleState();
  assert.equal(mem.mode, 'anchored');
  assert.equal(mem.thoughtVisible, true);
  assert.match(mem.name, /Mama/);
  assert.equal(mem.backHidden, false, 'back control appears from beat 2 onward');

  // Step BACK to beat 1 using the Back button, then forward again via Space!
  await page.locator('.encounter-caption .comic-back').click();
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.dataset.kind === 'think');
  await advanceBeat();
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.dataset.kind === 'memory');

  // Advance through thought to sound burst (💥 Schnauf. Schnauf.).
  await advanceBeat();
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.dataset.kind === 'think');
  await advanceBeat();
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.dataset.kind === 'sound');
  const sfx = await bubbleState();
  assert.equal(sfx.burstVisible, true, 'sound word displays the comic starburst');
  assert.equal(sfx.tailVisible, false);
  assert.match(sfx.text, /Schnauf/);

  // Verify yellow narrator caption box (🟨) sits cleanly below the top HUD bar.
  await step(`
    scene.encounters.stop();
    scene.sceneQueue.length = 0;
    void scene.encounters.scene(
      [{ speaker: 'hedgehog', text: 'Erste Nacht. Das Nest unter der Hecke.', who: '', kind: 'caption', face: '' }],
      scene.hedgehog.getFootPosition()
    );
    tick(4);
  `);
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.dataset.kind === 'caption');
  const cap = await bubbleState();
  assert.equal(cap.kind, 'caption');
  assert.equal(cap.mode, 'caption');
  assert.equal(cap.placement, 'none');
  assert.equal(cap.tailVisible, false);
  assert.ok(cap.rect.top >= cap.barBottom - 2, 'caption sits cleanly below the top HUD bar');

  await step('scene.encounters.stop(); scene.sceneQueue.length = 0; tick(4);');

  // 2. Walk beside Buddel Spencer (mole at 930, 690): test anchored speech, two-bubble ping-pong echo, two-shot framing & journal log!
  await step(`
    scene.hedgehog.setFootPosition(840, 695);
    scene.cameras.main.centerOn(885, 692);
    tick(10);
  `);
  await page.waitForFunction(() => {
    const el = document.querySelector('.encounter-caption');
    return el && !el.hidden;
  });

  // Advance until Buddel Spencer speaks.
  for (let i = 0; i < 8; i++) {
    const s = await bubbleState();
    if (s?.kind === 'say' && s.name.includes('Buddel Spencer')) break;
    await advanceBeat();
    await page.waitForTimeout(80);
  }
  // Tick several frames so two-shot camera framing eases toward Buddel Spencer.
  const camOffset = await step('tick(24); return { x: scene.convCamX, y: scene.convCamY };');
  assert.ok(camOffset.x < -5, `two-shot camera shifts toward Buddel Spencer (convCamX=${camOffset.x})`);

  const buddel = await bubbleState();
  assert.equal(buddel.kind, 'say');
  assert.equal(buddel.mode, 'anchored', 'Buddel Spencer speech bubble anchors above the mole');
  assert.equal(buddel.self, 'false');
  assert.equal(buddel.tailVisible, true);
  assert.equal(buddel.speechVisible, true);
  assert.equal(buddel.thoughtVisible, false);

  // Advance to Ich speaking: bubble shifts left over the hedgehog AND Buddel Spencer lingers as the dimmed echo bubble!
  await advanceBeat();
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.dataset.self === 'true');
  const ich = await bubbleState();
  assert.equal(ich.kind, 'say');
  assert.equal(ich.mode, 'anchored');
  assert.equal(ich.self, 'true');
  assert.equal(ich.speechVisible, true);
  assert.ok(ich.echo, 'previous speaker lingers in two-bubble comic ping-pong echo');
  assert.match(ich.echo.name, /Buddel Spencer/);
  const overlaps =
    ich.echo.rect.left < ich.rect.right &&
    ich.echo.rect.right > ich.rect.left &&
    ich.echo.rect.top < ich.rect.bottom &&
    ich.echo.rect.bottom > ich.rect.top;
  assert.equal(overlaps, false, 'echo bubble never overlaps the active bubble');

  const buddelCenterX = (buddel.rect.left + buddel.rect.right) / 2;
  const ichCenterX = (ich.rect.left + ich.rect.right) / 2;
  assert.ok(ichCenterX < buddelCenterX - 30, `hedgehog bubble (${ichCenterX}) sits left of Buddel Spencer (${buddelCenterX})`);

  // Finish Buddel Spencer's scene so it gets recorded into the Journal's Conversation Log.
  for (let i = 0; i < 16; i++) {
    const s = await bubbleState();
    if (!s) break;
    await advanceBeat();
    await page.waitForTimeout(50);
  }
  await page.waitForFunction(() => document.querySelector('.encounter-caption')?.hidden === true);

  // Open Journal (Notizen) and verify Gespräche unterwegs comic-strip log.
  await page.locator('.journal-button').click();
  await page.waitForSelector('.comic-log');
  await page.locator('.comic-log summary').click();
  const logText = await page.locator('.comic-log').textContent();
  assert.match(logText ?? '', /Buddel Spencer/);
  assert.ok(await page.locator('.comic-log .story-beat-say').count() >= 2, 'journal renders past dialogue as comic bubbles');
  await page.getByRole('button', { name: 'Zurück ins Spiel' }).click();

  // Verify the saved conversation log survives a full reload.
  await page.reload();
  await page.getByRole('button', { name: /^Weiter/ }).click();
  await page.waitForFunction(
    () => window.__igelGame?.scene.isActive('GameScene') && window.__igelGame.scene.getScene('GameScene').hedgehog
  );
  await step('scene.encounters.stop(); scene.sceneQueue.length = 0; tick(4);');
  await page.locator('.journal-button').click();
  await page.waitForSelector('.comic-log');
  await page.locator('.comic-log summary').click();
  assert.match((await page.locator('.comic-log').textContent()) ?? '', /Buddel Spencer/, 'saved conversation log survives reload');
  await page.getByRole('button', { name: 'Zurück ins Spiel' }).click();

  // 3. Floating NPC talk-bubble badge appears when approaching Katzy Perry (interactable NPC in world.json, stage 1).
  const badgeVisible = await step(`
    scene.encounters.stop();
    scene.sceneQueue.length = 0;
    scene.gameState.missions.stage = 1;
    const npc = scene.encounters.availableInteractables().find(p => p.asset === 'cat')
      ?? scene.encounters.availableInteractables()[0];
    scene.hedgehog.setFootPosition(npc.x - 80, npc.y + 8);
    tick(6);
    let shown = 0;
    for (const g of scene.talkBadges.values()) if (g.visible) shown++;
    return shown;
  `);
  assert.ok(badgeVisible >= 1, 'floating comic talk-bubble icon appears above nearby interactable NPC');

  // 4. Story challenge modal card (Rosi at 725, 630) displays inline comic speech bubbles.
  await step(`
    scene.gameState.missions.stage = 0;
    scene.hedgehog.setFootPosition(725, 630);
    tick(6);
    scene.inputController.queueVirtualInteract();
    tick(6);
  `);
  await page.waitForSelector('.story-card .story-beats');
  const cardBubbles = await page.evaluate(() => ({
    sayOther: document.querySelectorAll('.story-card .story-beat-say:not([data-self="true"])').length,
    saySelf: document.querySelectorAll('.story-card .story-beat-say[data-self="true"]').length,
    think: document.querySelectorAll('.story-card .story-beat-think').length
  }));
  assert.ok(cardBubbles.sayOther > 0, 'animal speech bubbles rendered on story card');
  assert.ok(cardBubbles.saySelf > 0, 'hedgehog speech bubbles rendered on story card');
  assert.ok(cardBubbles.think > 0, 'thought bubbles rendered on story card');

  assert.deepEqual(errors, []);
  console.log('Comic bubbles e2e test passed:', JSON.stringify({
    capTop: Math.round(cap.rect.top),
    buddelCenterX: Math.round(buddelCenterX),
    ichCenterX: Math.round(ichCenterX),
    convCamX: Math.round(camOffset.x),
    echoSpeaker: ich.echo.name,
    badgeVisible,
    cardBubbles
  }));
} finally {
  await browser?.close();
  await server.close();
}
