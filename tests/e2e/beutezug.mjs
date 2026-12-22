/**
 * End-to-end verification for IGEL & STONEY (Year 2 Open-World Beutezug) + Year 1 Classic coexistence.
 *   PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node tests/e2e/beutezug.mjs
 */
import assert from 'node:assert/strict';
import { preview } from 'vite';

const playwright = await import(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const { chromium } = playwright.default ?? playwright;
const server = await preview({
  configFile: 'vite/config.prod.mjs',
  preview: { host: '127.0.0.1', port: 8234 }
});
const url = server.resolvedUrls.local[0];
let browser;

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-webgl']
  });

  // 1. Mobile Start Screen & Year-2 Cold Open + Stoney Kabel-Kick + Valley Map + Kugel-Schub
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2
    });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen.beutezug-cover').waitFor();
    await page.getByText(/STONEY/i).waitFor();
    await page.getByRole('button', { name: 'Neues Spiel' }).waitFor();
    await page.getByRole('button', { name: 'Jahr 1: Klassisch' }).waitFor();

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowX <= 1, `no mobile horizontal overflow on Year-2 start screen (${overflowX})`);

    await page.getByRole('button', { name: 'Neues Spiel' }).tap();
    await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'), null, { timeout: 30000 });
    await page.locator('.bz-ui').waitFor();

    // Advance the Sexten Cold-Open dialogue beats (and verify pixel-art speaker portrait renders!)
    const nextBtn = page.locator('.bz-dialogue-box button');
    await nextBtn.waitFor();
    assert.equal(await page.locator('.bz-dialogue-face').isVisible(), true, 'pixel-art speaker portrait renders in dialogue');
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(80);
    }

    // Verify we start in Sexten (East / far right) with Stoney nearby & compact mobile Stoney button visible
    const initial = await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return {
        region: s.save.currentRegion,
        x: s.hedgehog.getFootPosition().x,
        stoneyX: s.stoney.x,
        activeHeist: s.activeHeist?.questId
      };
    });
    assert.equal(initial.region, 'sexten');
    assert.ok(initial.x > 15500, `starts in East (Sexten), x=${initial.x}`);
    assert.equal(initial.activeHeist, 'hq_sexten');
    const firstTrail = await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return { seconds: s.scoutSeconds, label: s.resolveActiveObjectiveCoords()?.label };
    });
    assert.ok(firstTrail.seconds > 6, `the trail to the first crate shows by itself (${firstTrail.seconds} s)`);
    assert.equal(firstTrail.label, 'Kiste knacken', 'and leads to a crate');
    await page.waitForTimeout(400);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/sexten-first-trail.png' });
    assert.equal(await page.locator('.igel-btn-stoney').isVisible(), true, 'compact Stoney whistle pill visible on touch');
    assert.equal(await page.locator('.bz-heist-pill').isVisible(), true, 'compact mobile heist loot progress pill visible during active heist');

    // Test Südtirol FM radio switcher & stealth cover badge on mobile
    await page.locator('.bz-radio-btn').tap();
    await page.locator('.bz-radio-toast').waitFor();
    const toastTxt = await page.locator('.bz-radio-toast').textContent();
    assert.match(toastTxt ?? '', /Zündkabel/i, 'tapping radio button switches Südtirol FM station');

    // Step into Sexten hedge cover -> verify VERSTECKT stealth badge appears
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      const cov = s.world.covers.find((c) => c.regionId === 'sexten');
      s.hedgehog.setFootPosition(cov.x + cov.w / 2, cov.y + cov.h / 2);
    });
    await page.locator('.bz-stealth').waitFor();
    assert.match((await page.locator('.bz-stealth').textContent()) ?? '', /VERSTECKT/i);

    // Verify dynamic Sommerregen & Herz-Jesu-Bergfeuer chips render cleanly (strictly on-foot, no drivable getaway vehicle)
    await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').setWeather('rain'));
    await page.locator('.bz-ride-chip.rain').waitFor();
    await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').setWeather('bergfeuer'));
    await page.locator('.bz-ride-chip.bergfeuer').waitFor();
    await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').setWeather('dusk'));

    // Verify parked Piaggio Ape 50 at Kalterer See is strictly a Kabel-Menü spot (never drivable!)
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(8560, 930);
      s.stoney.teleportNear(8560, 930);
    });
    await page.waitForFunction(() => document.querySelector('.igel-btn-stoney')?.textContent?.includes('APE 50'));
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(16220, 660);
      s.stoney.teleportNear(16220, 660);
    });

    // Snap the Sexten Drei Zinnen scenic Postcard!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(16360, 410);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.collectedPostcards.includes('pc_sexten')),
      'Sexten scenic Postcard snapped & saved'
    );

    // Move next to the Munich SUV at Sexten parking lot and trigger Stoney's Kabel-Kick!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(15960, 920);
      s.stoney.teleportNear(15960, 920);
    });
    await page.waitForFunction(() => document.querySelector('.igel-btn-stoney')?.textContent?.includes('SUV'));
    await page.locator('.igel-btn-stoney').tap();
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.activeCableStrain === 'suv';
    }, null, { timeout: 10000 });
    assert.equal(await page.locator('.bz-cable-pill').isVisible(), true, 'Kabel-Kick HUD pill activates');

    // Open tappable Minimap -> Interactive Topographic Südtirol-Karte (West <- Ost)
    await page.locator('.bz-minimap-btn').tap();
    await page.getByText(/Südtirol-Karte/i).waitFor();
    await page.locator('.bz-st-svg').waitFor();
    await page.locator('.bz-st-pin').filter({ hasText: 'Sexten' }).tap();
    await page.locator('.bz-st-inspector').getByText(/SEXTEN/i).first().waitFor();
    await page.getByText(/Hüttenzauber unter den Drei Zinnen/i).first().waitFor();
    await page.getByRole('button', { name: 'Weiterspielen' }).tap();
    await page.locator('.bz-modal-backdrop').waitFor({ state: 'hidden' });

    // Two quick crates yield 12 + 13 with the combo, enough to trigger the getaway.
    // The alternate rafters route is exercised in heist-recovery.mjs.
    for (const [id, x, y] of [['cr_sexten_1', 15460, 455], ['cr_sexten_2', 15640, 525]]) {
      await page.evaluate(([x, y]) => {
        window.__igelGame.scene.getScene('BeutezugScene').hedgehog.setFootPosition(x, y);
      }, [x, y]);
      await page.locator('.igel-btn-interact[aria-label="Knacken"]').tap();
      await page.waitForFunction(id => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.brokenCrates.includes(id) && s.lootDrops.some(d => d.id === 'crate_' + id && d.collected);
      }, id);
    }
    assert.equal(await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').activeHeist?.phase), 'getaway');
    // Dismiss getaway dialogue beat & rush into Sexten Safehouse to clear HQ1!
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.equal(await page.locator('.bz-alarm').isVisible(), true, 'Hof-Alarm stars visible during getaway');
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(16220, 660);
    });
    await page.waitForTimeout(150);
    await page.locator('.igel-btn-interact').tap();
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return (
        s.save.completedMainQuests.includes('hq_sexten') &&
        s.save.unlockedRegions.includes('pustertal') &&
        s.save.bestHeistGrades.hq_sexten === 'S'
      );
    }, null, { timeout: 10000 });
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }

    // Trigger & collect a Dynamic Street Encounter (◆ ImmoMaus Drone / Hiker Pack)
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      const enc = s.triggerEncounterNow(1);
      s.hedgehog.setFootPosition(enc.x, enc.y);
    });
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.encountersCompleted >= 1 && s.activeEncounter === null;
    }, null, { timeout: 8000 });

    // Unlock Buddel-Tunnel in Pustertal and fast-travel back East to Sexten!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(13580, 910);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.unlockedTunnels.includes('pustertal');
    }, null, { timeout: 8000 });
    await page.locator('.bz-minimap-btn').tap();
    await page.getByRole('button', { name: /Buddel-Tunnel/ }).first().tap();
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.currentRegion === 'sexten';
    }, null, { timeout: 8000 });

    // Buy a Duo Perk + Villa Sonnenschein upgrade at Stefan Rabe's Hehler booth
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.save.bankedGlitzer += 120;
      s.hedgehog.setFootPosition(11380, 740);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-modal').getByText(/Stefan Rabe/i).first().waitFor();
    await page.getByRole('button', { name: /Tauschen/ }).first().tap();
    await page.locator('.bz-item-card', { hasText: 'Moos-Samtteppich' }).getByRole('button', { name: /Tauschen/ }).tap();
    await page.getByRole('button', { name: 'Weiterspielen' }).tap();
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.perks.includes('samtpfoten') && s.save.villaUpgrades.includes('moos_teppich');
      }),
      'purchased Samtpfoten perk and visible Villa Sonnenschein moss carpet'
    );

    // Interactive Falter White side quest: Stoney chews the glaring streetlamp cable!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(10080, 365);
      s.stoney.teleportNear(10080, 365);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-stoney').tap();
    await page.waitForFunction(() => document.querySelector('.bz-dialogue-box button')?.offsetParent !== null, null, { timeout: 10000 });
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_falter_white')),
      'Stoney completed Falter White lamp sabotage side quest'
    );

    // Test Bill Murmel live world selfie-loot pickups in Sexten!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(15020, 430);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    for (const [bx, by] of [[14950, 390], [15095, 395], [15040, 495]]) {
      await page.evaluate(([x, y]) => {
        window.__igelGame.scene.getScene('BeutezugScene').hedgehog.setFootPosition(x, y);
      }, [bx, by]);
      await page.waitForTimeout(100);
    }
    await nextBtn.waitFor();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_bill_murmel')),
      'Bill Murmel 3-item live selfie-loot side quest completed'
    );

    // Test Kim Kuhdashian interactive Alm-Drama Jury modal in Pustertal!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(12440, 340);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-modal').getByText(/Alm-Drama Jury/i).waitFor();
    await page.locator('.bz-choice-btn').nth(2).tap();
    await page.getByRole('button', { name: /Jury-Honorar/i }).tap();
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_kim_alm')),
      'Kim Kuhdashian interactive jury side quest completed'
    );

    // Test Seceda-Style 5 € Foto-Drehkreuz & Timeslot sabotage in Sexten!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(15120, 760);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.completedSideQuests.includes('sq_seceda_drehkreuz') && s.save.unlockedTrophies.includes('tr_no_timeslot');
      }),
      'Seceda 5-Euro Foto-Drehkreuz bypassed & Ohne Timeslot trophy unlocked'
    );

    // Test Pustertal Olympia 2026 Antholz Biathlon Target Range (hit 5/5 targets -> Antholz-Gold!)
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(12580, 880);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-biathlon-board').waitFor();
    for (let target = 1; target <= 5; target++) {
      for (let attempt = 0; attempt < 4; attempt++) {
        await page.waitForFunction(() => Boolean(document.querySelector('.bz-modal-body .bz-btn.primary.in-zone')), null, { timeout: 10000 });
        await page.locator('.bz-modal-body .bz-btn.primary').first().tap();
        const hitCount = await page.locator('.bz-biathlon-disc.is-hit').count();
        if (hitCount >= target) break;
        await page.waitForTimeout(80);
      }
      await page.waitForFunction(
        (n) => document.querySelectorAll('.bz-biathlon-disc.is-hit').length >= n,
        target,
        { timeout: 6000 }
      );
      await page.waitForTimeout(100);
    }
    await page.getByRole('button', { name: /Antholz-Gold abholen/i }).tap();
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.completedSideQuests.includes('sq_biathlon_antholz') && s.save.unlockedTrophies.includes('tr_antholz_gold');
      }),
      'Olympia 2026 Antholz Biathlon 5/5 completed & Antholz-Gold trophy unlocked'
    );

    // Test Pustertal Musikkapelle Zeltfest (-50% noise chip) & Krampus / Tuifl Mask scare!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(12120, 880);
    });
    await page.locator('.bz-ride-chip.fest').waitFor();
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(13440, 415);
    });
    await page.waitForTimeout(140);
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    await page.locator('.igel-btn-interact').tap();
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.krampusScares >= 1 && s.save.unlockedTrophies.includes('tr_krampus_scare');
    }, null, { timeout: 8000 });

    // Test Eisacktal Full 2v2 South Tyrolean Watten Match against Sepp der Schlaudachs & Gitti die Fuchs-Wirtin!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(10180, 780);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-modal').getByText(/Südtiroler Watten/i).first().waitFor();
    await page.locator('.bz-wt-rank-grid button').first().tap();
    await page.locator('.bz-wt-hand .bz-wt-card').first().waitFor();

    // Give Team Igel & Stoney a guaranteed Kritische finisher hand on match point (5:2 Gspannt!) before tapping Deuten to render & play 3 live tricks!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      const m = s.hud.activeWattenMatch;
      m.scoreUs = 5;
      m.stakes = 3;
      m.gspannt = true;
      m.hands[0] = [
        { id: 'herz_13', suit: 'herz', rank: 13 },
        { id: 'schell_6', suit: 'schell', rank: 6 },
        { id: 'eichel_7', suit: 'eichel', rank: 7 },
        { id: 'laub_14', suit: 'laub', rank: 14 },
        { id: 'schell_14', suit: 'schell', rank: 14 }
      ];
      for (const seat of [1, 2, 3]) {
        m.hands[seat] = m.hands[seat].map((c, idx) =>
          c.id === 'herz_13' || c.id === 'schell_6' || c.id === 'eichel_7'
            ? { id: `laub_${7 + seat + idx}`, suit: 'laub', rank: Math.min(11, 7 + idx) }
            : c
        );
      }
    });
    await page.getByRole('button', { name: /Stoney deuten/i }).tap();
    await page.getByRole('button', { name: /Regeln/i }).tap();
    await page.locator('.bz-wt-rules').waitFor();
    await page.getByRole('button', { name: /Regeln aus/i }).tap();
    // Tap our 3 Kritische cards live across 3 tricks (skipping trick pauses cleanly via the Weiter button!)
    for (let step = 0; step < 30; step++) {
      const claimBtn = page.getByRole('button', { name: /Watten-Pott abräumen/i });
      if (await claimBtn.isVisible()) {
        await claimBtn.tap();
        break;
      }
      const acceptBid = page.getByRole('button', { name: /Mitgehen/i });
      if (await acceptBid.isVisible()) {
        await acceptBid.tap();
        await page.waitForTimeout(80);
        continue;
      }
      const skipTrick = page.locator('.bz-wt-trick-skip');
      if (await skipTrick.isVisible()) {
        await skipTrick.tap();
        await page.waitForTimeout(80);
        continue;
      }
      const playableCard = page.locator('.bz-wt-hand .bz-wt-card.is-playable').first();
      if (await playableCard.isVisible()) {
        await playableCard.tap();
        await page.waitForTimeout(120);
        continue;
      }
      await page.waitForTimeout(200);
    }
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.completedSideQuests.includes('sq_watten_eisacktal') && s.save.unlockedTrophies.includes('tr_watten_king');
      }),
      'Full 2v2 South Tyrolean Watten match won & Watten-König trophy unlocked'
    );
    // Verify the Eisacktal Weinfass stays replayable for rematches (tap interact -> Revanche modal opens)!
    await page.waitForTimeout(160);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-modal').getByText(/Revanche am Weinfass/i).waitFor();
    await page.getByRole('button', { name: 'Weiterspielen' }).tap();
    await page.locator('.bz-modal-backdrop').waitFor({ state: 'hidden' });

    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(9640, 420);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_oetzi_bozen')),
      'Bozen Ötzi-Museum side quest completed'
    );

    // The named animals on the meadows chat: Gwen Stutefani in Meran, the Villnösser flock in the Eisacktal.
    for (const name of ['Gwen Stutefani', 'Mähdonna']) {
      await page.evaluate((who) => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        const h = s.wildlife.grazers.find((g) => g.name === who);
        s.hedgehog.setFootPosition(h.x + 16, h.y - 8);
      }, name);
      await page.waitForTimeout(120);
      await page.locator('.igel-btn-interact').tap();
      await page.locator('.bz-dialogue-box').waitFor();
      const heard = [];
      while (await nextBtn.isVisible()) {
        heard.push(await page.locator('.bz-dialogue-box').textContent());
        await nextBtn.tap();
        await page.waitForTimeout(60);
      }
      assert.ok(heard.some((t) => t.includes(name)), `${name} chats on the meadow`);
    }

    // Standing still, the curl button rolls the hedgehog up and keeps it rolled up until it is pressed again.
    const curled = () => page.waitForFunction(() =>
      window.__igelGame.scene.getScene('BeutezugScene').hedgehog.isCurled, null, { timeout: 5000 });
    await page.locator('.igel-btn-curl').tap();
    await curled();
    await page.waitForTimeout(900);
    await curled();
    await page.locator('.igel-btn-curl').tap();
    await page.waitForFunction(() => !window.__igelGame.scene.getScene('BeutezugScene').hedgehog.isDefending, null, { timeout: 5000 });

    // Inspect Bozen Walther-Maus-Park & grab warm Eisacktal Törggelen Keschtn!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(9835, 410);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.save.energy = 60;
      s.hedgehog.setFootPosition(11200, 760);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').save.energy >= 95, null, { timeout: 6000 });

    // Test Sau'l Goodman live speculator-sign smashing at Kalterer See!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(8820, 900);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    for (const [sx, sy] of [[8735, 890], [8915, 885]]) {
      await page.evaluate(([x, y]) => {
        window.__igelGame.scene.getScene('BeutezugScene').hedgehog.setFootPosition(x, y);
      }, [sx, sy]);
      await page.waitForTimeout(120);
      await page.locator('.igel-btn-interact').tap();
      await page.waitForTimeout(100);
    }
    await nextBtn.waitFor();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_saul_kaltern')),
      'Sau’l Goodman live PRIVAT-sign smashing side quest completed'
    );

    // Test Chiara Pfauragni #HiddenGem influencer parody livestream sabotage at Kalterer See!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(7660, 415);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-live-pill').waitFor();
    await page.locator('.bz-choice-btn').nth(1).tap();
    await page.getByRole('button', { name: /Goldenes Ringlicht/i }).tap();
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.completedSideQuests.includes('sq_pfauragni_kaltern') && s.save.unlockedTrophies.includes('tr_no_hidden_gem');
      }),
      'Chiara Pfauragni #HiddenGem livestream sabotaged & #KeinGeheimtipp trophy unlocked'
    );

    // Test Rosi's interactive Ruhepuls breathing rhythm mini-game in Meran!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(6320, 340);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-breath-track').waitFor();
    for (let breath = 1; breath <= 3; breath++) {
      await page.waitForFunction(() => {
        const cur = document.querySelector('.bz-breath-cursor');
        if (!cur) return false;
        const pct = parseFloat(cur.style.left || '0');
        return pct >= 68 && pct <= 88;
      }, null, { timeout: 10000 });
      await page.getByRole('button', { name: /Langsam ausatmen/i }).tap();
      await page.waitForFunction(
        (n) => (document.querySelector('.bz-bpm-badge')?.textContent ?? '').includes(`(${n}/3`),
        breath,
        { timeout: 6000 }
      );
      await page.waitForTimeout(160);
    }
    await page.getByRole('button', { name: /Belohnung abholen/i }).tap();
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_rosi_meran')),
      'Rosi interactive Ruhepuls breathing mini-game completed'
    );

    // Test Meran Wolf mit Klemmbrett (EU-Herdenschutz-Laserzaun / Formular 47B)!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(5160, 760);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.completedSideQuests.includes('sq_wolf_meran') && s.save.unlockedTrophies.includes('tr_wolf_diplomat');
      }),
      'Meran Wolf mit Klemmbrett freed from EU Laserzaun & Formular-47B trophy unlocked'
    );

    // Crack the armored Meran ImmoMaus Vault via the interactive Brass-Dial Safe-Cracking Mini-Game!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(5840, 475);
    });
    await page.waitForTimeout(150);
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-dial-track').waitFor();
    for (let pinIdx = 1; pinIdx <= 3; pinIdx++) {
      await page.waitForFunction(() => {
        const btn = document.querySelector('.bz-modal .bz-btn.primary.in-zone');
        return Boolean(btn);
      }, null, { timeout: 10000 });
      await page.getByRole('button', { name: /einrasten/i }).tap();
      await page.waitForFunction(
        (n) => document.querySelectorAll('.bz-vault-pin.unlocked').length >= n,
        pinIdx,
        { timeout: 6000 }
      );
      await page.waitForTimeout(160);
    }
    await page.getByRole('button', { name: /Tresor plündern/i }).tap();
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.crackedVaults.includes('vlt_meran') && s.save.unlockedTrophies.includes('tr_vault_cracker');
      }),
      'Meran ImmoMaus Vault cracked via Safe-Dial mini-game & Meister-Knacker trophy unlocked'
    );

    // Test Igel Pop's „Echt oder erfunden?“ Vinschgau trivia modal!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(2480, 340);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    await page.locator('.bz-modal').getByText(/Echt oder erfunden/i).first().waitFor();
    await page.getByRole('button', { name: /✓ Echt/i }).tap();
    await page.getByRole('button', { name: /Nächste Frage/i }).tap();
    await page.getByRole('button', { name: /✕ Erfunden/i }).tap();
    await page.getByRole('button', { name: /Willkommens-Vorrat/i }).tap();
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_igel_pop_vinschgau')),
      'Igel Pop Echt-oder-erfunden Vinschgau trivia completed'
    );

    // Test Glurns Waalschelle water-hammer puzzle (clear 2 Waal dams -> Ehren-Waaler trophy!)
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(2760, 622);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    for (const [wx, wy] of [[2595, 622], [2450, 622]]) {
      await page.evaluate(([x, y]) => {
        window.__igelGame.scene.getScene('BeutezugScene').hedgehog.setFootPosition(x, y);
      }, [wx, wy]);
      await page.waitForTimeout(120);
      await page.locator('.igel-btn-interact').tap();
      await page.waitForTimeout(100);
    }
    await nextBtn.waitFor();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.completedSideQuests.includes('sq_waalschelle_vinschgau') && s.save.unlockedTrophies.includes('tr_waaler_honor');
      }),
      'Glurns Waalschelle water-hammer puzzle completed & Ehren-Waaler trophy unlocked'
    );

    // Battle Elon Maus's Cyber-Mäher MK-VI Vinschgau Finale Boss (Stoney cuts shield + Hedgehog slams 3x!)
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.save.unlockedRegions.push('vinschgau');
      s.hedgehog.setFootPosition(3180, 472);
      s.stoney.teleportNear(3180, 472);
    });
    await page.waitForTimeout(160);
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    await page.locator('.bz-boss-pill').waitFor();
    for (let hit = 1; hit <= 3; hit++) {
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        if (s.cyberBoss && !s.cyberBoss.defeated) {
          s.stoney.cooldownSec = 0;
          s.hedgehog.setFootPosition(s.cyberBoss.x - 18, s.cyberBoss.y + 8);
          s.stoney.teleportNear(s.cyberBoss.x - 24, s.cyberBoss.y + 4);
        }
      });
      await page.waitForTimeout(120);
      await page.locator('.igel-btn-stoney').tap();
      await page.waitForFunction(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return !s.cyberBoss || s.cyberBoss.defeated || !s.cyberBoss.shielded;
      }, null, { timeout: 10000 });
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        if (s.cyberBoss && !s.cyberBoss.defeated) {
          s.cyberBoss.hitCooldownSec = 0;
          s.hedgehog.setFootPosition(s.cyberBoss.x, s.cyberBoss.y + 18);
        }
      });
      await page.waitForTimeout(120);
      await page.locator('.igel-btn-interact').tap();
      await page.waitForTimeout(150);
    }
    assert.ok(
      await page.evaluate(() => {
        const s = window.__igelGame.scene.getScene('BeutezugScene');
        return s.save.bossDefeated && s.save.unlockedTrophies.includes('tr_cyber_boss');
      }),
      'Elon Maus Cyber-Mäher MK-VI defeated & Cyber-Boss trophy unlocked'
    );
    // Dismiss any getaway dialogue triggered by collecting the Cyber-Boss Glitzer drops, then duck into Villa Sonnenschein safehouse to cool alarm!
    await page.waitForTimeout(150);
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.alarm.clear();
      s.activeHeist = null;
    });

    // Unlock hidden Reschensee via Stefan Rabe's Vinschgau tip & verify Heist Replay button in Map!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.save.unlockedRegions.push('vinschgau');
      s.hedgehog.setFootPosition(3860, 900);
    });
    await page.waitForTimeout(120);
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.equal(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.reschenseeUnlocked),
      true,
      'hidden Reschensee bonus region unlocked via Vinschgau clue'
    );

    // Test Reschensee Die Glocken von Alt-Graun lore encounter!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(680, 470);
    });
    await page.waitForTimeout(150);
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    await page.locator('.igel-btn-interact').tap();
    while (await nextBtn.isVisible()) {
      await nextBtn.tap();
      await page.waitForTimeout(60);
    }
    assert.ok(
      await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').save.completedSideQuests.includes('sq_glocken_reschen')),
      'Reschensee Die Glocken von Alt-Graun shore lore completed'
    );
    await page.locator('.bz-minimap-btn').tap();
    await page.locator('.bz-modal').getByText(/Reschensee/i).first().waitFor();
    await page.locator('.bz-grade-badge.grade-S').first().waitFor();
    // Inspect Dolomiten-Klatsche newspaper, Postkarten Album, Steckbrief Dossier & Trophies tabs!
    await page.getByRole('button', { name: /Tageblatt/i }).tap();
    await page.locator('.bz-article-card').first().waitFor();
    await page.getByRole('button', { name: /Postkarten/i }).tap();
    await page.locator('.bz-postcard').first().waitFor();
    await page.getByRole('button', { name: /Steckbrief/i }).tap();
    await page.locator('.bz-wanted-card').waitFor();
    await page.locator('.bz-dossier-card').first().waitFor();
    await page.getByRole('button', { name: /Trophäen/i }).tap();
    await page.locator('.bz-modal').getByText(/Kautions-Verweigerer/i).waitFor();
    await page.getByRole('button', { name: /🗺️ Karte/i }).tap();
    await page.getByRole('button', { name: /Coup wiederholen/ }).first().tap();
    await page.waitForFunction(() => window.__igelGame.scene.getScene('BeutezugScene').activeHeist?.questId === 'hq_sexten', null, { timeout: 8000 });

    assert.deepEqual(errors, [], `Year 2 mobile errors: ${errors.join('; ')}`);
    await context.close();
  }
  console.log('  ok    Year 2 full loop: Sexten heist -> Hof-Alarm -> Pustertal -> Buddel-Tunnel -> Hehler/Villa -> Falter sabotage -> Reschensee & replay');

  // 2. Desktop Year-2 Kugel-Schub crate break + Year 1 Classic coexistence (`?mode=classic`)
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Neues Spiel' }).click();
    await page.waitForFunction(() => window.__igelGame?.scene.isActive('BeutezugScene'), null, { timeout: 30000 });

    const nextBtn = page.locator('.bz-dialogue-box button');
    await nextBtn.waitFor();
    while (await nextBtn.isVisible()) {
      await nextBtn.click();
      await page.waitForTimeout(60);
    }

    await page.keyboard.press('KeyT');
    await page.getByRole('button', { name: /Spur zeigen/ }).click();
    assert.ok(await page.evaluate(() => window.__igelGame.scene.getScene('BeutezugScene').scoutSeconds > 0));

    // Move next to Sexten Almhütte crate and crack it with [F] / Kugel-Schub
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(15460, 470);
    });
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyF');
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.brokenCrates.includes('cr_sexten_1') && s.save.pocketGlitzer > 0;
    }, null, { timeout: 8000 });

    // Press [R] to cycle Südtirol FM radio and [E] to sniff & collect hidden Trüffelnase stash!
    await page.keyboard.press('KeyR');
    await page.locator('.bz-radio-toast').waitFor();
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      s.hedgehog.setFootPosition(16460, 520);
    });
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.collectedStashes.includes('hid_sexten');
    }, null, { timeout: 8000 });

    // Verify Kugel-Schub tips a patrolling Mähroboter and unlocks the Mäher-Kipper trophy!
    await page.evaluate(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      const mower = s.guards.find((g) => g.def.kind === 'mower');
      s.hedgehog.setFootPosition(mower.x - 16, mower.y);
      s.inputController.setVirtualAxis(1, 0);
      s.inputController.queueVirtualCurl();
    });
    await page.waitForFunction(() => {
      const s = window.__igelGame.scene.getScene('BeutezugScene');
      return s.save.mowersTipped >= 1 && s.save.unlockedTrophies.includes('tr_mower_tipper');
    }, null, { timeout: 8000 });
    await page.evaluate(() => {
      window.__igelGame.scene.getScene('BeutezugScene').inputController.setVirtualAxis(0, 0);
    });
    // Dismiss Pustertal intro dialogue triggered by entering the farm compound
    await page.waitForTimeout(120);
    while (await nextBtn.isVisible()) {
      await nextBtn.click();
      await page.waitForTimeout(60);
    }

    // Open Map with [M] and close with [Escape]
    await page.keyboard.press('KeyM');
    await page.getByText(/Südtirol-Karte/i).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.bz-modal-backdrop').waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);

    // Verify Year 1 Classic mode stays reachable via ?mode=classic
    await page.goto(url + '?mode=classic', { waitUntil: 'domcontentloaded' });
    await page.getByText('Reise in den Winterschlaf').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('  ok    Desktop Kugel-Schub crate loot, [M] map toggle & Year 1 Classic coexistence');
  console.log('All IGEL & STONEY (Year 2) E2E tests passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
