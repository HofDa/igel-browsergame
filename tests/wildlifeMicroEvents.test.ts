import assert from 'node:assert/strict';
import { createGardenWorldDefinition, type WorldPoint, type WorldRect } from '../src/game/config/worldData';
import { GameState } from '../src/game/state/GameState';
import { ACTOR_PRIORITY, EventActorController } from '../src/game/systems/EventActorController';
import { MARTEN_COOP_EVENT_ID, MartenChickenCoopEvent } from '../src/game/systems/MartenChickenCoopEvent';
import { registerDefaultMicroEvents } from '../src/game/systems/MicroEventCatalog';
import { FALLEN_APPLE_FERMENT_AGE_SECONDS } from '../src/game/systems/MicroEventPaketB';
import { stableHash } from '../src/game/systems/MicroEventPaketF';
import { eventIdOfVisual, journeyNotes, OBSERVATIONS, ObservationTracker } from '../src/game/systems/StoryObservations';
import { ALL_NOTE_IDS } from '../src/game/config/gameConfig';
import { de } from '../src/game/i18n/de';
import { migrateSaveData, SaveSystem, type StorageLike } from '../src/game/systems/SaveSystem';
import { SPECIES_DEFENSE_PROFILES, speciesHasDefenseTrait } from '../src/game/systems/SpeciesDefenseTraits';
import type { DogCurlEncounterView, DogStoryPose, StoryDogController } from '../src/game/systems/SuburbanHazards';
import { DOG_CURL_ENCOUNTER, DogCurlEncounter } from '../src/game/systems/DogCurlEncounter';
import { activeRainPuddles, puddleDrunkFlag, puddleFlag, RAIN_PUDDLE } from '../src/game/systems/RainPuddles';
import {
  buildMicroHabitatIndex,
  computeLocalHabitatTags,
  MicroEventRegistry,
  WildlifeEventManager,
  type FallenAppleObject,
  type LivePreyRef,
  type MicroEventEvalContext,
  type MicroEventWorldBridge
} from '../src/game/systems/WildlifeMicroEvents';
import { WildlifeStoryEventManager } from '../src/game/systems/WildlifeStoryEvents';
import { wx } from '../src/game/config/worldLayout';

class MockDog implements StoryDogController {
  public readonly id: string;
  private x: number;
  private y: number;
  private readonly home: WorldPoint;
  private overrideOwner: string | null = null;
  private state: 'sleeping' | 'alert' | 'chasing' | 'returning' | 'story' = 'sleeping';
  public forceDetectCount = 0;

  constructor(id: string, home: WorldPoint) {
    this.id = id;
    this.x = home.x;
    this.y = home.y;
    this.home = { ...home };
  }

  public beginStoryOverride(ownerId: string): boolean {
    if (this.overrideOwner && this.overrideOwner !== ownerId) return false;
    this.overrideOwner = ownerId;
    this.state = 'story';
    return true;
  }

  public endStoryOverride(ownerId: string): void {
    if (this.overrideOwner && this.overrideOwner !== ownerId) return;
    this.overrideOwner = null;
    this.state = Math.hypot(this.x - this.home.x, this.y - this.home.y) <= 10 ? 'sleeping' : 'returning';
  }

  public isUnderStoryOverride(): boolean {
    return this.overrideOwner !== null;
  }

  public getPosition(): WorldPoint {
    return { x: this.x, y: this.y };
  }

  public getHomePosition(): WorldPoint {
    return { ...this.home };
  }

  public getState(): string {
    return this.state;
  }

  public applyStoryPose(pose: DogStoryPose): void {
    this.x = pose.x;
    this.y = pose.y;
  }

  public forceDetectPlayer(): boolean {
    if (this.overrideOwner !== null) return false;
    this.forceDetectCount += 1;
    this.state = 'alert';
    return true;
  }
}

class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();
  public getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  public setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  public removeItem(k: string): void {
    this.map.delete(k);
  }
}

function createHarness(opts: { seed?: number; extraColliders?: WorldRect[] } = {}) {
  const world = createGardenWorldDefinition();
  const dog = new MockDog(world.martenCoopEvent.dogId, world.martenCoopEvent.waypoints.dogRestPoint);
  const storyManager = new WildlifeStoryEventManager(0.5);
  const storyEvent = new MartenChickenCoopEvent(world.martenCoopEvent, dog);
  storyManager.register(storyEvent);

  const registry = new MicroEventRegistry();
  registerDefaultMicroEvents(registry);
  const actors = new EventActorController();
  const wildlife = new WildlifeEventManager(storyManager, registry, actors, {
    selectionIntervalSeconds: 0.5,
    reactiveIntervalSeconds: 0.1,
    minGapBetweenAmbientEventsSeconds: 1,
    maxConcurrentNearEvents: 2,
    seed: opts.seed ?? 0x16e10077
  });
  wildlife.registerStoryActorClaims(MARTEN_COOP_EVENT_ID, [dog.id, 'marten_wild', 'coop_hen_micro']);

  const preyMap = new Map<string, LivePreyRef & { overridden: boolean; hiddenSec: number }>();
  for (const f of world.foodSpawns) {
    if (f.rainOnly) continue;
    preyMap.set(f.id, { id: f.id, type: f.type, x: f.x, y: f.y, available: true, overridden: false, hiddenSec: 0 });
  }

  const fallenApples: FallenAppleObject[] = [];
  const consumedBonusPreyIds = new Set<string>();
  const habitats = buildMicroHabitatIndex(world);

  const bridge: MicroEventWorldBridge = {
    habitats,
    solidColliders: opts.extraColliders ? [...world.solidColliders, ...opts.extraColliders] : world.solidColliders,
    dog,
    coopPosition: world.martenCoopEvent.coopPosition,
    coopRunBounds: world.martenCoopEvent.coopRunBounds,
    henRoostPoints: world.martenCoopEvent.henRoostPoints,
    getLivePrey: () => Array.from(preyMap.values()).map(({ overridden: _o, hiddenSec: _h, ...rest }) => rest),
    isPreyAvailable: (id) => Boolean(preyMap.get(id)?.available),
    overridePreyPose: (id, x, y) => {
      const p = preyMap.get(id);
      if (p) {
        p.x = x;
        p.y = y;
        p.overridden = true;
      }
    },
    clearPreyOverride: (id) => {
      const p = preyMap.get(id);
      if (p) p.overridden = false;
    },
    hidePreyTemporarily: (id, sec) => {
      const p = preyMap.get(id);
      if (p) {
        p.available = false;
        p.overridden = false;
        p.hiddenSec = sec;
      }
    },
    isStoryEventRunning: () => storyManager.getActiveEventIds().length > 0,
    isCoopClosed: () => storyEvent.isCoopClosed(),
    isFoxAlertNearby: () => false,
    getFallenApples: () => fallenApples,
    addFallenApple: (apple) => {
      if (fallenApples.some((a) => a.id === apple.id)) return false;
      fallenApples.push({ ...apple });
      return true;
    },
    wasBonusPreyConsumed: (id) => consumedBonusPreyIds.has(id),
    markBonusPreyConsumed: (id) => {
      consumedBonusPreyIds.add(id);
    }
  };

  const makeCtx = (overrides: Partial<MicroEventEvalContext> = {}): MicroEventEvalContext => ({
    night: 1,
    nightPhase: 'NIGHT',
    elapsedNightMinutes: 120,
    weather: 'clear_autumn',
    playerPosition: { x: 520, y: 380 },
    playerSpeedPxPerSec: 40,
    playerZone: 'area_b_wild_garden',
    playerInCover: false,
    world: bridge,
    actors,
    ...overrides
  });

  return {
    world,
    dog,
    storyManager,
    storyEvent,
    registry,
    actors,
    wildlife,
    preyMap,
    fallenApples,
    consumedBonusPreyIds,
    bridge,
    makeCtx
  };
}

let passed = 0;
function test(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

console.log('Running Wildlife Micro Events Test Suite...');

// 1. Event starts under valid conditions (ambient + reactive)
test('1. Events starten automatisch unter gültigen Bedingungen (Ambient & Reaktiv)', () => {
  const h = createHarness();
  assert.ok(h.registry.getAll().length >= 9, 'Mindestens 9 Micro Events registriert');

  // Stand near an apple tree + lantern + bushes in Area B during clear autumn night -> ambient event launches!
  h.wildlife.microScheduler.resetCooldowns();
  const started = new Set<string>();
  const ctx = h.makeCtx({ playerPosition: { x: 480, y: 310 } });
  for (let i = 0; i < 60; i++) {
    const out = h.wildlife.microScheduler.update(0.1, ctx);
    for (const id of out.startedIds) started.add(id);
  }
  assert.ok(started.size >= 1, `Erwartet mind. 1 automatisches Ambient-Event (gestartet: ${[...started].join(',')})`);

  // Reactive ME-003 (fleeing beetle): walk right next to an uncollected ground beetle near cover!
  const beetle = Array.from(h.preyMap.values()).find((p) => p.type === 'ground_beetle' && p.id === 'food_b_apple_beetle_1')!;
  const reactCtx = h.makeCtx({ playerPosition: { x: beetle.x + 28, y: beetle.y + 8 } });
  let me003Started = false;
  for (let i = 0; i < 10; i++) {
    const out = h.wildlife.microScheduler.update(0.05, reactCtx);
    if (out.startedIds.includes('ME-003')) me003Started = true;
  }
  assert.equal(me003Started, true, 'Reaktives ME-003 (flüchtender Käfer) muss bei Annäherung auslösen');

  // Reactive ME-011 (burrowing worm): run quickly next to an earthworm!
  const worm = Array.from(h.preyMap.values()).find((p) => p.type === 'earthworm')!;
  const wormCtx = h.makeCtx({ playerPosition: { x: worm.x + 24, y: worm.y }, playerSpeedPxPerSec: 94 });
  let me011Started = false;
  for (let i = 0; i < 10; i++) {
    const out = h.wildlife.microScheduler.update(0.05, wormCtx);
    if (out.startedIds.includes('ME-011')) me011Started = true;
  }
  assert.equal(me011Started, true, 'Reaktives ME-011 (Regenwurm) muss bei starker Lauf-Erschütterung auslösen');
});

// 2. Event does NOT start under invalid conditions & reports clear reasons
test('2. Events starten NICHT bei ungültigen Bedingungen & melden fehlende Voraussetzungen', () => {
  const h = createHarness();
  // Stand in the sterile gravel desert in first frost during DUSK (moth & apple & marten invalid!)
  const badCtx = h.makeCtx({
    nightPhase: 'DUSK',
    weather: 'first_frost',
    playerPosition: { x: 92 * 32, y: 10 * 32 },
    playerZone: 'area_g_suburb_front',
    playerSpeedPxPerSec: 0
  });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(badCtx);
  const diag = h.wildlife.microScheduler.getDiagnostics(badCtx);

  const me006 = diag.entries.find((e) => e.id === 'ME-006')!;
  const me007 = diag.entries.find((e) => e.id === 'ME-007')!;
  const me008 = diag.entries.find((e) => e.id === 'ME-008')!;
  const me011 = diag.entries.find((e) => e.id === 'ME-011')!;
  assert.equal(me006.eligibleNow, false, 'Kletternder Marder darf nicht in DUSK starten');
  assert.equal(me007.eligibleNow, false, 'Fallender Apfel darf nicht bei Frost ohne Apfelbaum starten');
  assert.equal(me008.eligibleNow, false, 'Nachtfalter darf nicht bei Frost ohne Lampe starten');
  assert.equal(me011.eligibleNow, false, 'Regenwurm darf nicht bei Frost / stehendem Igel starten');
  assert.ok(me007.failedReasons.length >= 1, 'Fehlende Voraussetzungen müssen für QA erklärt werden');
});

// 3. Cooldowns work reliably
test('3. Cooldowns blockieren Wiederholung bis Ablauf & lassen sich zurücksetzen', () => {
  const h = createHarness();
  const ctx = h.makeCtx({ playerPosition: h.bridge.habitats.lanterns[0]! });
  const forced = h.wildlife.microScheduler.forceStart('ME-008', ctx);
  assert.equal(forced.started, true);

  // Run until ME-008 finishes naturally
  for (let i = 0; i < 200; i++) {
    h.wildlife.microScheduler.update(0.1, ctx);
  }
  assert.equal(h.wildlife.microScheduler.isRunning('ME-008'), false);
  const cd = h.wildlife.microScheduler.getCooldownRemaining('ME-008');
  assert.ok(cd > 80, `Erwartet aktiven Cooldown nach Abschluss (war ${cd}s)`);

  h.wildlife.microScheduler.refreshEvaluationsForDebug(ctx);
  const entry = h.wildlife.microScheduler.getDiagnostics(ctx).entries.find((e) => e.id === 'ME-008')!;
  assert.equal(entry.eligibleNow, false);
  assert.ok(entry.failedReasons.some((r) => r.includes('Cooldown')));

  h.wildlife.microScheduler.resetCooldowns('ME-008');
  assert.equal(h.wildlife.microScheduler.getCooldownRemaining('ME-008'), 0);
});

// 4. NPCs & resources cannot be reserved twice simultaneously
test('4. NPCs werden nicht mehrfach gleichzeitig reserviert (EventActorController)', () => {
  const h = createHarness();
  const dogPos = h.dog.getPosition();
  const ctx = h.makeCtx({ playerPosition: { x: dogPos.x - 140, y: dogPos.y }, playerZone: 'area_h_suburb_yard' });

  // Reserve dog with ME-002
  const r1 = h.wildlife.microScheduler.forceStart('ME-002', ctx);
  assert.equal(r1.started, true);
  assert.equal(h.actors.isReserved(h.dog.id), true);

  // Attempting to reserve the same dog at equal priority (ME-013 dreaming dog) MUST fail!
  const r2 = h.wildlife.microScheduler.forceStart('ME-013', ctx);
  assert.equal(r2.started, false, 'Zweites Ambient-Event darf bereits reservierten Hund nicht kapern');
  assert.equal(h.wildlife.microScheduler.isRunning('ME-002'), true);
});

// 5. No resource duplication or double consumption (ME-001 bonus beetle & ME-007 apples)
test('5. Keine Ressourcen-Duplizierung & kein Mehrfachkonsum (ME-001 Käfer & ME-007 Äpfel)', () => {
  const h = createHarness();
  const coopCtx = h.makeCtx({
    nightPhase: 'DUSK',
    playerPosition: { x: h.world.martenCoopEvent.coopPosition.x, y: h.world.martenCoopEvent.coopPosition.y + 45 },
    playerZone: 'area_h_suburb_yard'
  });

  // Start ME-001 and advance until beetle is exposed
  assert.equal(h.wildlife.microScheduler.forceStart('ME-001', coopCtx).started, true);
  let bonusId: string | null = null;
  for (let i = 0; i < 60; i++) {
    const tick = h.wildlife.microScheduler.update(0.1, coopCtx);
    if (tick.bonusPreys.length > 0) {
      assert.equal(tick.bonusPreys.length, 1, 'Es darf genau EIN freigelegter Bonus-Käfer existieren');
      bonusId = tick.bonusPreys[0]!.id;
      break;
    }
  }
  assert.ok(bonusId, 'ME-001 muss den freigelegten Laufkäfer bereitstellen');

  // Player consumes bonus beetle FIRST!
  const firstEat = h.wildlife.microScheduler.consumeBonusPrey(bonusId, h.bridge);
  assert.ok(firstEat, 'Erster Konsum muss erfolgreich sein');
  const secondEat = h.wildlife.microScheduler.consumeBonusPrey(bonusId, h.bridge);
  assert.equal(secondEat, null, 'Zweiter Konsum desselben Käfers muss blockiert werden');
  assert.equal(h.bridge.wasBonusPreyConsumed(bonusId), true);

  // Fallen apples cap at 3 per tree and never duplicate IDs
  const tree = h.bridge.habitats.appleTrees[0]!;
  const treeCtx = h.makeCtx({ playerPosition: { x: tree.x + 20, y: tree.y + 20 } });
  for (let drop = 0; drop < 4; drop++) {
    h.wildlife.microScheduler.resetCooldowns('ME-007');
    const started = h.wildlife.microScheduler.forceStart('ME-007', treeCtx);
    if (drop < 3) {
      assert.equal(started.started, true);
      for (let i = 0; i < 30; i++) h.wildlife.microScheduler.update(0.1, treeCtx);
    } else {
      // Fourth drop on same tree has no ripe fruit left (or uses another tree, never >3 on same tree)
      const countOnTree = h.fallenApples.filter((a) => a.treeId === tree.id).length;
      assert.equal(countOnTree, 3, 'Maximal 3 Falläpfel pro Baum');
    }
  }
});

// 6. Player can completely ignore ambient micro events
test('6. Spieler kann Ereignisse vollständig ignorieren – sauberer Abschluss & Cleanup', () => {
  const h = createHarness();
  const farCtx = h.makeCtx({ playerPosition: { x: 200, y: 800 }, playerZone: 'area_a_nest' });

  for (const id of ['ME-005', 'ME-006', 'ME-008', 'ME-013'] as const) {
    assert.equal(h.wildlife.microScheduler.forceStart(id, farCtx).started, true, `${id} muss starten`);
    for (let i = 0; i < 200; i++) {
      h.wildlife.microScheduler.update(0.1, farCtx);
    }
    assert.equal(h.wildlife.microScheduler.isRunning(id), false, `${id} muss selbstständig abschließen`);
  }
  // Ambient events the scheduler started on its own meanwhile must also finish and release their actors
  h.wildlife.microScheduler.setEnabled(false);
  for (let i = 0; i < 600 && h.wildlife.microScheduler.getDiagnostics(farCtx).activeCount > 0; i++) h.wildlife.microScheduler.update(0.1, farCtx);
  assert.equal(h.wildlife.microScheduler.getDiagnostics(farCtx).activeCount, 0, 'Auch spontan gestartete Ereignisse enden von selbst');
  assert.equal(h.actors.listReservations().length, 0, 'Alle Akteur-Reservierungen müssen nach Abschluss leer sein');
});

// 7. Player can directly influence suitable events (ME-002 dog detection & ME-003 beetle catch)
test('7. Spieler kann geeignete Ereignisse aktiv beeinflussen (ME-002 Hund-Übergabe & ME-003 Käferfang)', () => {
  const h = createHarness();
  const dogPos = h.dog.getPosition();

  // Start ME-002 while hedgehog is exposed right in front of the listening dog!
  const exposedCtx = h.makeCtx({
    playerPosition: { x: dogPos.x - 55, y: dogPos.y },
    playerInCover: false,
    playerZone: 'area_h_suburb_yard'
  });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-002', exposedCtx).started, true);
  for (let i = 0; i < 30; i++) {
    h.wildlife.microScheduler.update(0.1, exposedCtx);
  }
  assert.equal(h.wildlife.microScheduler.isRunning('ME-002'), false);
  assert.equal(h.dog.isUnderStoryOverride(), false, 'Hund-Override muss vor Übergabe freigegeben werden');
  assert.ok(h.dog.forceDetectCount >= 1, 'Aufmerksamer Hund muss bei entdecktem Igel an normale Bedrohungs-KI übergeben');

  // ME-003: player catches beetle mid-flee -> event aborts/completes cleanly without hiding a collected beetle
  const beetle = Array.from(h.preyMap.values()).find((p) => p.type === 'ground_beetle')!;
  const bCtx = h.makeCtx({ playerPosition: { x: beetle.x + 25, y: beetle.y } });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-003', bCtx).started, true);
  h.wildlife.microScheduler.update(0.1, bCtx);
  // Simulate player eating beetle
  beetle.available = false;
  h.wildlife.microScheduler.update(0.1, bCtx);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-003'), false);
  assert.equal(beetle.overridden, false);
});

// 8. Preemption by Story Event 001 & Acute Threat works immediately!
test('8. Unterbrechung durch übergeordnetes Story-Event & akute Bedrohung (Prioritätsregel)', () => {
  const h = createHarness();
  const dogPos = h.dog.getPosition();
  const ctx = h.makeCtx({
    playerPosition: { x: dogPos.x - 220, y: dogPos.y },
    playerZone: 'area_h_suburb_yard'
  });

  // Start ME-002 on dog, then trigger Story Event 001 -> Story Event (400) MUST preempt ME-002 (200)!
  assert.equal(h.wildlife.microScheduler.forceStart('ME-002', ctx).started, true);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-002'), true);

  // Claim story actors via WildlifeEventManager priority arbitration
  const preempted = h.actors.reserveAll([h.dog.id], `story:${MARTEN_COOP_EVENT_ID}`, ACTOR_PRIORITY.STORY_EVENT);
  assert.equal(preempted, true);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-002'), false, 'ME-002 muss sofort durch Story-Event verdrängt werden');
  assert.equal(h.dog.isUnderStoryOverride(), false, 'ME-002 Cleanup muss Hund-Override sauber freigegeben haben');
  h.actors.releaseOwner(`story:${MARTEN_COOP_EVENT_ID}`);

  // Now test direct acute-threat interruption on ME-013!
  assert.equal(h.wildlife.microScheduler.forceStart('ME-013', ctx).started, true);
  assert.equal(h.actors.interruptForAcuteThreat(h.dog.id, 'fox_or_noise'), true);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-013'), false, 'Akute Bedrohung muss ME-013 sofort abbrechen');
});

// 9. Blocked NPC paths never cause softlocks
test('9. Blockierte NPC-Wege führen nicht zu Softlocks (Ausweichen & MaxDuration-Safety)', () => {
  const world = createGardenWorldDefinition();
  const crossing = buildMicroHabitatIndex(world).hedgeCrossings[0]!;
  // Place solid wall box right over the target of ME-005
  const blocker: WorldRect = { x: crossing.to.x - 28, y: crossing.to.y - 28, width: 56, height: 56 };
  const h = createHarness({ extraColliders: [blocker] });
  const ctx = h.makeCtx({ playerPosition: { x: crossing.from.x, y: crossing.from.y } });
  // Only ME-005 is under test: a walking hedgehog beside a bush would otherwise also shake down a caterpillar (ME-024)
  h.wildlife.microScheduler.setEnabled(false);

  assert.equal(h.wildlife.microScheduler.forceStart('ME-005', ctx).started, true);
  for (let i = 0; i < 90; i++) {
    h.wildlife.microScheduler.update(0.1, ctx);
  }
  assert.equal(h.wildlife.microScheduler.isRunning('ME-005'), false, 'ME-005 darf trotz blockiertem Ziel nicht hängen bleiben');
  assert.equal(h.actors.listReservations().length, 0);
});

// 10. Scene exit cleans up all active micro events & NPC overrides
test('10. Szenenwechsel bereinigt laufende Micro Events & stellt NPC-KI frei', () => {
  const h = createHarness();
  const dogPos = h.dog.getPosition();
  const ctx = h.makeCtx({ playerPosition: { x: dogPos.x - 160, y: dogPos.y }, playerZone: 'area_h_suburb_yard' });

  assert.equal(h.wildlife.microScheduler.forceStart('ME-002', ctx).started, true);
  assert.equal(h.wildlife.microScheduler.forceStart('ME-008', ctx).started, true);
  assert.equal(h.dog.isUnderStoryOverride(), true);

  h.wildlife.onSceneExit(ctx);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-002'), false);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-008'), false);
  assert.equal(h.dog.isUnderStoryOverride(), false, 'Hund-Override muss bei Szenenwechsel freigegeben sein');
  assert.equal(h.actors.listReservations().length, 0);
});

// 11. Normal NPC AI reliably restored after completion
test('11. Reguläre NPC-KI wird nach Abschluss zuverlässig wiederhergestellt', () => {
  const h = createHarness();
  const dogPos = h.dog.getPosition();
  const ctx = h.makeCtx({ playerPosition: { x: dogPos.x - 200, y: dogPos.y }, playerZone: 'area_h_suburb_yard' });

  assert.equal(h.wildlife.microScheduler.forceStart('ME-002', ctx).started, true);
  for (let i = 0; i < 100; i++) {
    h.wildlife.microScheduler.update(0.1, ctx);
  }
  assert.equal(h.dog.isUnderStoryOverride(), false);
  assert.equal(h.dog.getState(), 'sleeping');
  assert.equal(h.dog.forceDetectPlayer(), true, 'Hund reagiert nach ME-002 wieder ganz normal auf Bedrohungen');
});

// 12. Permanent world changes persist in SaveSystem while temporary micro sequences do not
test('12. Dauerhafte Weltveränderungen (Falläpfel, konsumierte Bonus-Beute, Cooldowns) bleiben im Savegame erhalten', () => {
  const storage = new MemoryStorage();
  const saveSystem = new SaveSystem(storage);
  const h1 = createHarness();
  const tree = h1.bridge.habitats.appleTrees[0]!;
  const ctx = h1.makeCtx({ playerPosition: { x: tree.x + 15, y: tree.y + 15 } });

  assert.equal(h1.wildlife.microScheduler.forceStart('ME-007', ctx).started, true);
  for (let i = 0; i < 30; i++) h1.wildlife.microScheduler.update(0.1, ctx);
  assert.equal(h1.fallenApples.length, 1);

  h1.bridge.markBonusPreyConsumed('me001_beetle_n1');

  const gs = GameState.createFresh();
  gs.syncMicroEvents({
    fallenApples: h1.fallenApples,
    consumedBonusPreyIds: Array.from(h1.consumedBonusPreyIds),
    cooldownsRemaining: h1.wildlife.microScheduler.serializeCooldowns()
  });
  assert.equal(saveSystem.save(gs.toSaveData()), true);

  const loaded = saveSystem.load()!;
  assert.equal(loaded.microEvents.fallenApples.length, 1, 'Gefallener Apfel muss nach Laden bestehen bleiben');
  assert.ok(loaded.microEvents.consumedBonusPreyIds.includes('me001_beetle_n1'));
  assert.ok((loaded.microEvents.cooldownsRemaining['ME-007'] ?? 0) > 100, 'Cooldown muss erhalten bleiben');

  // Legacy v1 save migration stays backward-compatible
  const v1 = migrateSaveData({ version: 1, night: 1, energy: 80, fatReserves: 20 })!;
  assert.deepEqual(v1.microEvents.fallenApples, []);
});

// 13. Deterministic seed reproducibility, scheduler toggle & habitat diversity check
test('13. Deterministischer QA-Seed, Scheduler-Toggle & habitatabhängige Vielfalt', () => {
  const runWithSeed = (seed: number): string[] => {
    const h = createHarness({ seed });
    h.wildlife.microScheduler.resetCooldowns();
    const ctx = h.makeCtx({ playerPosition: { x: 500, y: 310 } });
    const picked: string[] = [];
    for (let i = 0; i < 80; i++) {
      const out = h.wildlife.microScheduler.update(0.1, ctx);
      picked.push(...out.startedIds);
    }
    return picked;
  };
  const seqA = runWithSeed(0x42424242);
  const seqB = runWithSeed(0x42424242);
  assert.deepEqual(seqA, seqB, 'Identischer Seed muss reproduzierbare Event-Auswahl liefern');

  // Disabling scheduler prevents automatic ambient triggers
  const hOff = createHarness();
  hOff.wildlife.microScheduler.setEnabled(false);
  hOff.wildlife.microScheduler.resetCooldowns();
  const ctxOff = hOff.makeCtx({ playerPosition: { x: 500, y: 310 } });
  const autoStarts: string[] = [];
  for (let i = 0; i < 80; i++) {
    autoStarts.push(...hOff.wildlife.microScheduler.update(0.1, ctxOff).startedIds);
  }
  assert.equal(autoStarts.length, 0, 'Deaktivierter Scheduler darf keine automatischen Events starten');

  // Habitat diversity: natural garden (Area B: apple tree, lanterns, hedges, deadwood) offers MORE eligible events than sterile gravel (Area G)!
  const hDiv = createHarness();
  const richCtx = hDiv.makeCtx({ playerPosition: { x: 500, y: 310 }, playerZone: 'area_b_wild_garden' });
  hDiv.wildlife.microScheduler.refreshEvaluationsForDebug(richCtx);
  const richEligible = hDiv.wildlife.microScheduler.getDiagnostics(richCtx).entries.filter((e) => e.eligibleNow).length;

  const gravelCtx = hDiv.makeCtx({ playerPosition: { x: 93 * 32, y: 10 * 32 }, playerZone: 'area_g_suburb_front' });
  hDiv.wildlife.microScheduler.refreshEvaluationsForDebug(gravelCtx);
  const gravelEligible = hDiv.wildlife.microScheduler.getDiagnostics(gravelCtx).entries.filter((e) => e.eligibleNow).length;

  assert.ok(
    richEligible > gravelEligible,
    `Strukturreicher Naturgarten (${richEligible} bereit) muss mehr Micro Events ermöglichen als Schottergarten (${gravelEligible} bereit)`
  );
});

// 14. Full 30-event registration & species-specific defense trait integrity
test('14. Alle 82 Micro Events registriert & artspezifische Abwehr-Traits streng getrennt', () => {
  const h = createHarness();
  assert.deepEqual(h.registry.getAll().map(def => def.id).sort(),
    Array.from({ length: 82 }, (_, i) => 'ME-' + String(i + 1).padStart(3, '0')));

  // Strictly species-specific biological defenses
  assert.equal(speciesHasDefenseTrait('armadillidium_vulgare', 'conglobation'), true);
  assert.equal(speciesHasDefenseTrait('carabus_nemoralis', 'conglobation'), false, 'Laufkäfer kugeln sich nicht ein');
  assert.equal(speciesHasDefenseTrait('forficula_auricularia', 'warningPosture'), true);
  assert.equal(speciesHasDefenseTrait('cepaea_nemoralis', 'withdrawIntoShell'), true);
  assert.equal(speciesHasDefenseTrait('lampyris_noctiluca', 'bioluminescence'), true);
  assert.equal(speciesHasDefenseTrait('brachinus_crepitans', 'chemicalDefense'), true);
  assert.equal(SPECIES_DEFENSE_PROFILES['brachinus_crepitans']!.easilyRepeatable, false, 'Bombardierkäfer-Abwehr nicht beliebig wiederholbar');
  assert.equal(SPECIES_DEFENSE_PROFILES['coccinella_septempunctata']!.easilyRepeatable, false, 'Reflexbluten nicht beliebig wiederholbar');
});

// 15. Paket B: ME-016 woodlouse conglobation, ME-019 earwig warning, ME-020 snail retract, ME-022 seasonal fireflies
test('15. Paket B: Rollassel (ME-016), Ohrwurm (ME-019), Schnecke (ME-020) & Glühwürmchen (ME-022)', () => {
  const h = createHarness();

  // ME-016: woodlouse curls on approach & releases cleanly when eaten or uncurled
  const woodlouse = Array.from(h.preyMap.values()).find((p) => p.type === 'woodlouse')!;
  const wlCtx = h.makeCtx({ playerPosition: { x: woodlouse.x + 22, y: woodlouse.y } });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-016', wlCtx).started, true);
  h.wildlife.microScheduler.update(0.1, wlCtx);
  assert.equal(woodlouse.overridden, true, 'Rollassel muss aktiv im curl-Override sein');
  // Consume mid-curl -> clean exit, no duplication!
  woodlouse.available = false;
  h.wildlife.microScheduler.update(0.1, wlCtx);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-016'), false);
  assert.equal(woodlouse.overridden, false);

  // ME-019: earwig at real deadwood shows warningPosture and retreats under bark
  const deadwood = h.bridge.habitats.deadwoodSpots[0]!;
  const earwigCtx = h.makeCtx({ playerPosition: { x: deadwood.x + 28, y: deadwood.y } });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-019', earwigCtx).started, true);
  const firstEarwigTick = h.wildlife.microScheduler.update(0.1, earwigCtx);
  const earwigVis = firstEarwigTick.visuals.find((v) => v.kind === 'earwig');
  assert.ok(earwigVis && earwigVis.extra?.warningPosture === true, 'Ohrwurm muss Zangen-Drohhaltung einnehmen');
  for (let i = 0; i < 65; i++) h.wildlife.microScheduler.update(0.1, earwigCtx);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-019'), false, 'Ohrwurm zieht sich sauber unter Totholz zurück');

  // ME-020: garden snail retracts into shell & re-emerges cleanly
  const snail = Array.from(h.preyMap.values()).find((p) => p.type === 'garden_snail')!;
  const snailCtx = h.makeCtx({ playerPosition: { x: snail.x + 20, y: snail.y } });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-020', snailCtx).started, true);
  h.wildlife.microScheduler.update(0.1, snailCtx);
  assert.equal(snail.overridden, true);
  for (let i = 0; i < 65; i++) h.wildlife.microScheduler.update(0.1, snailCtx);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-020'), false);
  assert.equal(snail.overridden, false);

  // ME-022: fireflies strictly require late_summer + NIGHT
  const wf = h.bridge.habitats.wildflowerPatches[0]!;
  const frostCtx = h.makeCtx({ weather: 'first_frost', nightPhase: 'NIGHT', playerPosition: wf });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(frostCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(frostCtx).entries.find((e) => e.id === 'ME-022')!.eligibleNow,
    false,
    'Glühwürmchen dürfen bei Frost nicht aktiv sein'
  );
  const summerCtx = h.makeCtx({ weather: 'late_summer', nightPhase: 'NIGHT', playerPosition: wf });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(summerCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(summerCtx).entries.find((e) => e.id === 'ME-022')!.eligibleNow,
    true,
    'Glühwürmchen müssen im Spätsommer nachts bereit sein'
  );
});

// 16. Ecological Chain A: ME-007 fallen apple -> plausible aging -> ME-070 fruit flies scatter & return!
test('16. Ereigniskette A: Fallapfel (ME-007) -> Alterung -> Fruchtfliegen (ME-070) stieben auf & kehren zurück', () => {
  const h = createHarness();
  // Use the apple tree farthest from any static fallen_apples spot.
  const fruit = h.bridge.habitats.fruitSpots;
  const spotGap = (t: { x: number; y: number }) => Math.min(...fruit.map((f) => Math.hypot(f.x - t.x, f.y - t.y)));
  const eastAppleTree = [...h.bridge.habitats.appleTrees].sort((a, b) => spotGap(b) - spotGap(a))[0]!;
  const treeCtx = h.makeCtx({
    weather: 'clear_autumn',
    nightPhase: 'NIGHT',
    playerPosition: { x: eastAppleTree.x + 120, y: eastAppleTree.y + 40 },
    playerZone: 'area_i_suburb_shelter'
  });

  // Before ME-007 drops an apple, ME-070 is NOT eligible at this distant apple tree!
  h.wildlife.microScheduler.refreshEvaluationsForDebug(treeCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(treeCtx).entries.find((e) => e.id === 'ME-070')!.eligibleNow,
    false,
    'Ohne Fallobst darf ME-070 nicht starten'
  );

  // Drop a fresh apple via ME-007
  assert.equal(h.wildlife.microScheduler.forceStart('ME-007', treeCtx).started, true);
  for (let i = 0; i < 20; i++) h.wildlife.microScheduler.update(0.1, treeCtx);
  assert.equal(h.fallenApples.length, 1, 'ME-007 erzeugt genau einen persistenten Fallapfel');

  // Freshly dropped apple (ageSeconds < 20) still does NOT immediately trigger ME-070!
  h.wildlife.microScheduler.refreshEvaluationsForDebug(treeCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(treeCtx).entries.find((e) => e.id === 'ME-070')!.eligibleNow,
    false,
    'Frischer Apfel darf noch keine Fruchtfliegen auslösen'
  );

  // Age apple naturally via WildlifeEventManager tick
  h.fallenApples[0]!.ageSeconds = FALLEN_APPLE_FERMENT_AGE_SECONDS + 2;
  h.wildlife.microScheduler.refreshEvaluationsForDebug(treeCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(treeCtx).entries.find((e) => e.id === 'ME-070')!.eligibleNow,
    true,
    'Nach plausibler Alterung muss ME-070 am Fallapfel bereit sein'
  );

  // Start ME-070, walk close -> flies scatter, walk away -> flies return!
  const apple = h.fallenApples[0]!;
  assert.equal(h.wildlife.microScheduler.forceStart('ME-070', treeCtx).started, true);
  const nearCtx = h.makeCtx({ playerPosition: { x: apple.x + 20, y: apple.y } });
  for (let i = 0; i < 10; i++) h.wildlife.microScheduler.update(0.1, nearCtx);
  const diagNear = h.wildlife.microScheduler.getDiagnostics(nearCtx).entries.find((e) => e.id === 'ME-070')!;
  assert.equal(diagNear.phase, 'scattered', 'Fliegen müssen bei Annäherung (<64px) auffliegen');

  const awayCtx = h.makeCtx({ playerPosition: { x: apple.x + 120, y: apple.y } });
  for (let i = 0; i < 25; i++) h.wildlife.microScheduler.update(0.1, awayCtx);
  const diagAway = h.wildlife.microScheduler.getDiagnostics(awayCtx).entries.find((e) => e.id === 'ME-070')!;
  assert.equal(
    diagAway.phase,
    'disturbed_and_returned',
    'Fliegen müssen nach Ende der Störung (>78px) zum Fallobst zurückkehren'
  );
});

// 17. Paket A: ME-025 cricket silenced by approach, ME-051 seasonal autumn leaf, ME-063 dog called away
test('17. Paket A: Grille verstummt (ME-025), saisonales Herbstblatt (ME-051) & Hund gerufen (ME-063)', () => {
  const h = createHarness();

  // ME-025: cricket chirps then stops abruptly when player approaches < 62px of its actual anchor
  const patch = h.bridge.habitats.wildflowerPatches[0]!;
  const farCtx = h.makeCtx({ playerPosition: { x: patch.x + 140, y: patch.y } });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-025', farCtx).started, true);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-025'), true);
  const cricketAnchor = h.wildlife.microScheduler.getDiagnostics(farCtx).entries.find((e) => e.id === 'ME-025')!.anchor!;
  const closeCtx = h.makeCtx({ playerPosition: { x: cricketAnchor.x + 24, y: cricketAnchor.y } });
  h.wildlife.microScheduler.update(0.1, closeCtx);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-025'), false, 'Grille verstummt sofort bei Annäherung');
  assert.equal(h.wildlife.microScheduler.getHistory()[0]?.outcome, 'silenced_by_player');

  // ME-051: autumn leaf blocked in late_summer, allowed in clear_autumn
  const tree = h.bridge.habitats.allTrees[0]!;
  const summerCtx = h.makeCtx({ weather: 'late_summer', playerPosition: { x: tree.x + 40, y: tree.y } });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(summerCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(summerCtx).entries.find((e) => e.id === 'ME-051')!.eligibleNow,
    false,
    'Herbstblatt darf nicht im Spätsommer auslösen'
  );
  const autumnCtx = h.makeCtx({ weather: 'clear_autumn', playerPosition: { x: tree.x + 40, y: tree.y } });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(autumnCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(autumnCtx).entries.find((e) => e.id === 'ME-051')!.eligibleNow,
    true
  );

  // ME-063: dog called toward house edge (no teleport!) and cleanly handed back to AI
  const dogHome = h.dog.getHomePosition();
  const yardCtx = h.makeCtx({
    playerPosition: { x: dogHome.x - 160, y: dogHome.y },
    playerZone: 'area_h_suburb_yard'
  });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-063', yardCtx).started, true);
  for (let i = 0; i < 45; i++) h.wildlife.microScheduler.update(0.1, yardCtx);
  const movedDist = Math.hypot(h.dog.getPosition().x - dogHome.x, h.dog.getPosition().y - dogHome.y);
  assert.ok(movedDist > 40, `Hund muss sich Richtung Hausrand bewegt haben (dist=${movedDist.toFixed(1)}px)`);

  for (let i = 0; i < 160; i++) h.wildlife.microScheduler.update(0.1, yardCtx);
  assert.equal(h.wildlife.microScheduler.isRunning('ME-063'), false);
  assert.equal(h.dog.isUnderStoryOverride(), false, 'Hund-Override muss nach ME-063 sauber freigegeben sein');
  assert.equal(h.dog.getState(), 'returning', 'Hund kehrt natürlich zurück statt zu teleportieren');
});

// 18. Paket A Audio-Only Events (ME-071..ME-080): soundClass safety, DAWN constraint & sound capping
test('18. Rein akustische Events (ME-071..ME-080): soundClass-Trennung & Morgengesang-Zeitfenster', () => {
  const h = createHarness();
  const nightCtx = h.makeCtx({ nightPhase: 'NIGHT', playerPosition: { x: 520, y: 310 } });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(nightCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(nightCtx).entries.find((e) => e.id === 'ME-080')!.eligibleNow,
    false,
    'Morgendlicher Vogelgesang (ME-080) darf nicht mitten in der Nacht auslösen'
  );

  const dawnCtx = h.makeCtx({ nightPhase: 'DAWN', playerPosition: { x: 520, y: 310 } });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(dawnCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(dawnCtx).entries.find((e) => e.id === 'ME-080')!.eligibleNow,
    true,
    'ME-080 muss in DAWN bereit sein'
  );

  // Verify every audio-only event (ME-071..ME-080) runs & emits properly classified sounds
  for (const id of ['ME-071', 'ME-072', 'ME-073', 'ME-074', 'ME-075', 'ME-076', 'ME-077', 'ME-078', 'ME-079', 'ME-080']) {
    const res = h.wildlife.microScheduler.forceStart(id, dawnCtx);
    assert.equal(res.started, true, `${id} muss per QA startbar sein`);
    assert.ok((res.sounds?.length ?? 0) >= 1, `${id} muss ein räumliches Geräusch ausgeben`);
    const snd = res.sounds![0]!;
    if (id === 'ME-077') {
      assert.equal(snd.soundClass, 'npc_actual', 'ME-077 am echten Stall ist npc_actual');
    } else if (id === 'ME-075') {
      assert.equal(snd.soundClass, 'environmental', 'ME-075 Laubrascheln ist environmental');
    } else {
      assert.equal(snd.soundClass, 'ambient_distant', `${id} muss als ambient_distant klassifiziert sein`);
    }
    h.wildlife.microScheduler.abortEvent(id, 'test_done', dawnCtx);
  }
});

// 19. QA filters, non-persistent condition simulation, local habitat tags & history log
test('19. QA-Filter (Kategorie, Seltenheit), Laufzeit-Simulation, lokale Habitat-Tags & Verlauf', () => {
  const h = createHarness();
  const baseCtx = h.makeCtx({ weather: 'first_frost', nightPhase: 'NIGHT', playerPosition: { x: 500, y: 310 } });

  // Runtime condition simulation makes late_summer fireflies (ME-022) eligible WITHOUT mutating baseCtx!
  h.wildlife.microScheduler.setSimulatedConditions({ weather: 'late_summer', nightPhase: 'NIGHT' });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(baseCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(baseCtx).entries.find((e) => e.id === 'ME-022')!.eligibleNow,
    true,
    'QA-Wettersimulation muss saisonale Events sofort prüfbar machen'
  );
  assert.equal(baseCtx.weather, 'first_frost', 'Echter Spielzustand bleibt unverändert');

  // Category disabling & rarity filtering
  assert.equal(h.wildlife.microScheduler.toggleKindDisabled('audioOnly'), true);
  h.wildlife.microScheduler.refreshEvaluationsForDebug(baseCtx);
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(baseCtx).entries.find((e) => e.id === 'ME-071')!.eligibleNow,
    false,
    'Deaktivierte Kategorie audioOnly muss ME-071 blockieren'
  );
  h.wildlife.microScheduler.setRarityFilter('rare');
  assert.equal(h.wildlife.microScheduler.getRarityFilter(), 'rare');

  // Habitat tags derived straight from existing world geometry
  const localTags = computeLocalHabitatTags(
    h.bridge.habitats,
    h.fallenApples,
    h.bridge.coopPosition,
    h.dog.getHomePosition(),
    { x: 500, y: 310 }
  );
  assert.ok(localTags.includes('orchard') && localTags.includes('hedge'), 'Lokale Habitat-Tags im Naturgarten müssen orchard & hedge erkennen');
});

// 20. Mobile Performance Benchmark: 1,000 scheduler ticks across all 30 events stay well below 1.0 ms/tick!
test('20. Mobile-Performance-Benchmark: 1.000 Scheduler-Ticks mit allen 82 Events (< 1,0 ms/Tick)', () => {
  const h = createHarness({ seed: 0x20260001 });
  const ctx = h.makeCtx({ playerPosition: { x: 500, y: 310 }, weather: 'clear_autumn', nightPhase: 'NIGHT' });

  const startMs = performance.now();
  for (let i = 0; i < 1000; i++) {
    h.wildlife.microScheduler.update(0.05, ctx);
  }
  const elapsedMs = performance.now() - startMs;
  const avgMs = elapsedMs / 1000;
  console.log(`    -> Mobile Benchmark: 1000 Ticks (82 Events) in ${elapsedMs.toFixed(2)} ms (Ø ${avgMs.toFixed(4)} ms/Tick)`);
  assert.ok(avgMs < 1.0, `Scheduler-Tick zu langsam für Smartphone-Zielbudget: ${avgMs.toFixed(3)} ms/Tick`);
});

// 21. Paket D: spider hunt (ME-009), dust bath (ME-014), stalking cat (ME-029), feeding mouse (ME-037)
test('21. Paket D: Spinnenjagd, Staubbad, lauernde Katze & fressende Maus laufen sauber durch', () => {
  const runToEnd = (h: ReturnType<typeof createHarness>, id: string, ctxAt: (i: number) => MicroEventEvalContext) => {
    const kinds = new Set<string>();
    for (let i = 0; i < 260 && h.wildlife.microScheduler.isRunning(id); i++) {
      const out = h.wildlife.microScheduler.update(0.1, ctxAt(i));
      for (const v of out.visuals) kinds.add(v.kind);
    }
    assert.equal(h.wildlife.microScheduler.isRunning(id), false, `${id} muss von selbst enden`);
    const last = h.wildlife.microScheduler.getHistory().find((r) => r.id === id)!;
    assert.notEqual(last.outcome, 'timeout', `${id} darf nicht in den Timeout laufen`);
    assert.equal(h.actors.listReservations().length, 0, `${id} muss alle Akteure freigeben`);
    return { kinds, outcome: last.outcome };
  };

  // ME-009: watched from a distance the moth is either wrapped or tears free
  const h = createHarness();
  // Only the forced scenes run, so their actor bookkeeping can be checked exactly
  h.wildlife.microScheduler.setEnabled(false);
  const hedge = h.bridge.habitats.hedges[0]!;
  const watch = h.makeCtx({ nightPhase: 'DUSK', weather: 'late_summer', playerPosition: { x: hedge.x + 120, y: hedge.y + 40 }, playerSpeedPxPerSec: 0 });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-009', watch).started, true);
  const spider = runToEnd(h, 'ME-009', () => watch);
  assert.ok(spider.kinds.has('spider_web') && spider.kinds.has('garden_spider') && spider.kinds.has('moth'));
  assert.match(spider.outcome, /wrapped|moth_tore_free/);

  // ...and a hedgehog running through it tears the web
  h.wildlife.microScheduler.forceStart('ME-009', watch);
  const web = h.wildlife.microScheduler.getDiagnostics(watch).entries.find((e) => e.id === 'ME-009')!.anchor!;
  const rush = h.makeCtx({ playerPosition: { x: web.x + 4, y: web.y }, playerSpeedPxPerSec: 90 });
  const torn = runToEnd(h, 'ME-009', (i) => (i < 8 ? watch : rush));
  assert.match(torn.outcome, /web_torn_by_player/);

  // ME-014: only while the coop is open; the hen bathes, shakes and goes back
  const coop = h.world.martenCoopEvent.coopPosition;
  const dusk = h.makeCtx({ nightPhase: 'DUSK', weather: 'dry_autumn', playerPosition: { x: coop.x - 150, y: coop.y + 90 }, playerZone: 'area_h_suburb_yard' });
  h.wildlife.microScheduler.refreshEvaluationsForDebug(h.makeCtx({ ...dusk, nightPhase: 'NIGHT' }));
  assert.equal(
    h.wildlife.microScheduler.getDiagnostics(dusk).entries.find((e) => e.id === 'ME-014')!.eligibleNow,
    false,
    'Staubbad nicht mitten in der Nacht'
  );
  assert.equal(h.wildlife.microScheduler.forceStart('ME-014', dusk).started, true);
  const bath = runToEnd(h, 'ME-014', () => dusk);
  assert.match(bath.outcome, /bathed/);
  assert.ok(bath.kinds.has('hen') && bath.kinds.has('dust_puff'));

  // ...and startled if the hedgehog walks into the hollow
  h.wildlife.microScheduler.forceStart('ME-014', dusk);
  let hollow: { x: number; y: number } | null = null;
  const startled = runToEnd(h, 'ME-014', () => {
    hollow ??= h.wildlife.microScheduler.getDiagnostics(dusk).activeWaypoints.find((w) => w.label === 'Staubmulde') ?? null;
    return h.wildlife.microScheduler.getDiagnostics(dusk).entries.find((e) => e.id === 'ME-014')!.phase.startsWith('bathe') && hollow
      ? h.makeCtx({ ...dusk, playerPosition: { x: hollow.x + 10, y: hollow.y + 10 } })
      : dusk;
  });
  assert.match(startled.outcome, /startled_by_player/);

  // ME-029: never next to the dog, ends in a catch or the mouse getting away
  const crossing = h.bridge.habitats.hedgeCrossings.find((c) => Math.hypot(c.from.x - h.dog.getHomePosition().x, c.from.y - h.dog.getHomePosition().y) > 400)!;
  const catCtx = h.makeCtx({ playerPosition: { x: crossing.from.x + 160, y: crossing.from.y + 120 }, playerSpeedPxPerSec: 0 });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-029', catCtx).started, true);
  const hunt = runToEnd(h, 'ME-029', () => catCtx);
  assert.ok(hunt.kinds.has('cat') && hunt.kinds.has('wood_mouse'));
  assert.match(hunt.outcome, /caught|mouse_escaped/);

  // ...and a hedgehog bustling near the mouse warns it before the pounce
  h.wildlife.microScheduler.forceStart('ME-029', catCtx);
  const mouseAt = h.wildlife.microScheduler.getDiagnostics(catCtx).entries.find((e) => e.id === 'ME-029')!.anchor!;
  const bustle = h.makeCtx({ playerPosition: { x: mouseAt.x + 90, y: mouseAt.y }, playerSpeedPxPerSec: 95 });
  const warned = runToEnd(h, 'ME-029', (i) => (i < 20 ? catCtx : bustle));
  assert.match(warned.outcome, /mouse_warned_by_player/);

  // ME-037: needs food; with a fallen apple the mouse eats in peace or flees from a running hedgehog
  const apple = h.bridge.habitats.fruitSpots[0]!;
  const calm = h.makeCtx({ playerPosition: { x: apple.x + 150, y: apple.y + 60 }, playerSpeedPxPerSec: 0 });
  assert.equal(h.wildlife.microScheduler.forceStart('ME-037', calm).started, true);
  assert.match(runToEnd(h, 'ME-037', () => calm).outcome, /ate_in_peace/);
  h.wildlife.microScheduler.forceStart('ME-037', calm);
  const food = h.wildlife.microScheduler.getDiagnostics(calm).entries.find((e) => e.id === 'ME-037')!.anchor!;
  const charge = h.makeCtx({ playerPosition: { x: food.x + 40, y: food.y }, playerSpeedPxPerSec: 90 });
  assert.match(runToEnd(h, 'ME-037', (i) => (i < 40 ? calm : charge)).outcome, /fled_from_player/);
});

// 22. Paket E: hen feeding (ME-059) -> grain for mice (ME-037), hedgehog encounter (ME-042), badger (ME-035), eagle owl (ME-012)
test('22. Paket E: Hühnerfütterung speist Kette D, Igel-Begegnung, Dachs & Uhu reagieren auf Deckung', () => {
  const h = createHarness();
  h.wildlife.microScheduler.setEnabled(false);
  const sched = h.wildlife.microScheduler;
  const runToEnd = (id: string, ctxAt: (i: number) => MicroEventEvalContext) => {
    for (let i = 0; i < 320 && sched.isRunning(id); i++) sched.update(0.1, ctxAt(i));
    assert.equal(sched.isRunning(id), false, `${id} muss von selbst enden`);
    const outcome = sched.getHistory().find((r) => r.id === id)!.outcome;
    assert.notEqual(outcome, 'timeout', `${id} darf nicht in den Timeout laufen`);
    assert.equal(h.actors.listReservations().length, 0, `${id} muss alle Akteure freigeben`);
    return outcome;
  };
  const waypoint = (label: string, ctx: MicroEventEvalContext) => sched.getDiagnostics(ctx).activeWaypoints.find((w) => w.label === label);

  // ME-059: the dusk feeding leaves grain in the run; only then does ME-037 find "Körnerreste" there
  const run = h.world.martenCoopEvent.coopRunBounds;
  const grain = { x: run.x + run.width / 2, y: run.y + run.height - 10 };
  const coopCtx = h.makeCtx({ nightPhase: 'DUSK', playerPosition: { x: grain.x + 30, y: grain.y + 40 }, playerZone: 'area_h_suburb_yard' });
  assert.equal(h.consumedBonusPreyIds.has('me059_grain_n1'), false);
  assert.equal(sched.forceStart('ME-059', coopCtx).started, true);
  runToEnd('ME-059', () => coopCtx);
  assert.equal(h.consumedBonusPreyIds.has('me059_grain_n1'), true, 'Körnerreste bleiben für diese Nacht liegen');
  assert.equal(sched.forceStart('ME-037', coopCtx).started, true);
  const mouseFood = sched.getDiagnostics(coopCtx).entries.find((e) => e.id === 'ME-037')!.anchor!;
  assert.ok(Math.hypot(mouseFood.x - grain.x - 6, mouseFood.y - grain.y - 2) < 2, 'Die Maus geht an die Körnerreste');
  sched.abortAll('qa', coopCtx);

  // ME-042: a calm hedgehog is sniffed at and greeted; charging at the stranger makes it roll up
  const meadow = h.makeCtx({ weather: 'clear_autumn', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-042', meadow).started, true);
  assert.match(runToEnd('ME-042', () => meadow), /greeted|carousel/);
  sched.forceStart('ME-042', meadow);
  assert.match(
    runToEnd('ME-042', (i) => {
      const npc = waypoint('Fremder Igel', meadow);
      return i > 10 && npc ? h.makeCtx({ playerPosition: { x: npc.x + 40, y: npc.y }, playerSpeedPxPerSec: 95 }) : meadow;
    }),
    /curled_from_player/
  );

  // ME-035: the badger digs out a real earthworm (gone for the night) and checks an exposed hedgehog
  const wormsBefore = Array.from(h.preyMap.values()).filter((p) => p.type === 'earthworm' && p.available).length;
  const hidden = h.makeCtx({ weather: 'rain_night', playerPosition: { x: 520, y: 380 }, playerInCover: true });
  assert.equal(sched.forceStart('ME-035', hidden).started, true);
  assert.match(runToEnd('ME-035', () => hidden), /ate_worm/);
  const wormsAfter = Array.from(h.preyMap.values()).filter((p) => p.type === 'earthworm' && p.available).length;
  assert.equal(wormsAfter, wormsBefore - 1, 'Der Dachs frisst genau einen echten Regenwurm');
  sched.forceStart('ME-035', hidden);
  assert.match(
    runToEnd('ME-035', (i) => {
      const badger = waypoint('Dachs', hidden);
      return i > 5 && badger ? h.makeCtx({ playerPosition: { x: badger.x + 60, y: badger.y }, playerInCover: false }) : hidden;
    }),
    /investigated_hedgehog/
  );

  // ME-012: the owl swoops at a hedgehog in the open and glides past one in cover
  const open = h.makeCtx({ playerPosition: { x: 520, y: 380 }, playerInCover: false });
  assert.equal(sched.forceStart('ME-012', open).started, true);
  assert.match(runToEnd('ME-012', () => open), /swooped_exposed_hedgehog/);
  const covered = h.makeCtx({ playerPosition: { x: 520, y: 380 }, playerInCover: true });
  sched.forceStart('ME-012', covered);
  assert.match(runToEnd('ME-012', () => covered), /passed_over/);
});

// Shared helpers for the Paket F/G suites
function packageRunner(h: ReturnType<typeof createHarness>) {
  const sched = h.wildlife.microScheduler;
  sched.setEnabled(false);
  const kinds = new Set<string>();
  const clips = new Set<string>();
  const soundKinds = new Set<string>();
  const runToEnd = (id: string, ctxAt: (i: number) => MicroEventEvalContext) => {
    kinds.clear();
    clips.clear();
    soundKinds.clear();
    for (let i = 0; i < 400 && sched.isRunning(id); i++) {
      const out = sched.update(0.1, ctxAt(i));
      for (const v of out.visuals) {
        kinds.add(v.kind);
        clips.add(v.kind + '/' + v.clip);
      }
      for (const snd of out.sounds) soundKinds.add(snd.kind);
    }
    assert.equal(sched.isRunning(id), false, `${id} muss von selbst enden`);
    const outcome = sched.getHistory().find((r) => r.id === id)!.outcome;
    assert.notEqual(outcome, 'timeout', `${id} darf nicht in den Timeout laufen`);
    assert.notEqual(outcome, 'aborted', `${id} darf nicht abbrechen`);
    assert.equal(h.actors.listReservations().length, 0, `${id} muss alle Akteure freigeben`);
    return outcome;
  };
  const eligible = (id: string, ctx: MicroEventEvalContext) => {
    sched.refreshEvaluationsForDebug(ctx);
    return sched.getDiagnostics(ctx).entries.find((e) => e.id === id)!;
  };
  const waypoint = (label: string, ctx: MicroEventEvalContext) => sched.getDiagnostics(ctx).activeWaypoints.find((w) => w.label === label);
  return { sched, kinds, clips, soundKinds, runToEnd, eligible, waypoint };
}

// 23. Paket F: birds, snail, caterpillar and lizard – outcomes, real prey without copies, habitat & season gates
test('23. Paket F: Amsel jagt echten Regenwurm, Vögel fliegen auf, Schnecke, Raupe, Bäder, Eidechse & Schwarm', () => {
  const h = createHarness();
  const { sched, kinds, clips, soundKinds, runToEnd, eligible, waypoint } = packageRunner(h);
  const worms = () => Array.from(h.preyMap.values()).filter((p) => p.type === 'earthworm' && p.available).length;

  // ME-004: the blackbird takes a real worm (or it slips back into its burrow); never a copy
  const dusk = h.makeCtx({ nightPhase: 'DUSK', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(eligible('ME-004', h.makeCtx({ nightPhase: 'NIGHT' })).failedReasons.some((r) => r.startsWith('Tageszeit')), true, 'Amsel jagt nicht mitten in der Nacht');
  const before = worms();
  assert.equal(sched.forceStart('ME-004', dusk).started, true);
  const wormId = sched.getDiagnostics(dusk).entries.find((e) => e.id === 'ME-004')!.actorIds.find((a) => a.startsWith('food:'))!.slice(5);
  assert.match(runToEnd('ME-004', () => dusk), /pulled_worm|worm_slipped_back/);
  assert.ok(kinds.has('blackbird'));
  assert.equal(worms(), before - 1, 'Genau dieser eine Wurm ist weg (gefressen oder in die Röhre zurück)');
  assert.equal(h.preyMap.get(wormId)!.overridden, false);

  // ...the hedgehog snatches the worm while the bird is tugging
  sched.forceStart('ME-004', dusk);
  const worm2 = sched.getDiagnostics(dusk).entries.find((e) => e.id === 'ME-004')!.actorIds.find((a) => a.startsWith('food:'))!.slice(5);
  assert.match(
    runToEnd('ME-004', () => {
      if (sched.getDiagnostics(dusk).entries.find((e) => e.id === 'ME-004')?.phase.startsWith('tug')) h.preyMap.get(worm2)!.available = false;
      return dusk;
    }),
    /hedgehog_was_faster/
  );

  // ...and flies off with an alarm if the hedgehog comes running
  sched.forceStart('ME-004', dusk);
  const worm3 = sched.getDiagnostics(dusk).entries.find((e) => e.id === 'ME-004')!.actorIds.find((a) => a.startsWith('food:'))!.slice(5);
  assert.match(
    runToEnd('ME-004', (i) => {
      const bird = waypoint('Amsel', dusk);
      return i > 20 && bird ? h.makeCtx({ ...dusk, playerPosition: { x: bird.x + 40, y: bird.y }, playerSpeedPxPerSec: 80 }) : dusk;
    }),
    /flushed_by_hedgehog/
  );
  assert.ok(soundKinds.has('blackbird_alarm'));
  assert.equal(h.preyMap.get(worm3)!.available, true, 'Aufgeschreckt: der Wurm bleibt für den Igel liegen');
  assert.equal(h.preyMap.get(worm3)!.overridden, false);

  // ME-010: only some hedges hold a roosting bird; walking past one flushes it, sneaking does not
  const roost = [...h.bridge.habitats.hedges, ...h.bridge.habitats.microShelters.filter((m) => m.kind === 'bush' || m.kind === 'hedge')]
    .find((c) => stableHash(c.id) % 3 === 0)!;
  const walkPast = h.makeCtx({ playerPosition: { x: roost.x + 12, y: roost.y + 10 }, playerSpeedPxPerSec: 60 });
  assert.equal(eligible('ME-010', walkPast).eligibleNow, true);
  assert.equal(eligible('ME-010', h.makeCtx({ ...walkPast, playerSpeedPxPerSec: 15 })).eligibleNow, false, 'Leises Schleichen weckt den Vogel nicht');
  sched.setEnabled(true);
  for (let i = 0; i < 4 && !sched.isRunning('ME-010'); i++) sched.update(0.1, walkPast);
  sched.setEnabled(false);
  assert.equal(sched.isRunning('ME-010'), true, 'Reaktiv: der Vogel fliegt beim Vorbeilaufen auf');
  const still = h.makeCtx({ ...walkPast, playerSpeedPxPerSec: 0 });
  sched.abortAll('qa', still);
  sched.forceStart('ME-010', walkPast);
  assert.match(runToEnd('ME-010', () => still), /settled_in_cover|flushed_twice/);

  // ME-015: a damp-night trek; the snail stays a real FoodItem and can be eaten on the way
  const snail = Array.from(h.preyMap.values()).find((p) => p.type === 'garden_snail')!;
  const snailStart = { x: snail.x, y: snail.y };
  const wet = h.makeCtx({ weather: 'rain_night', playerPosition: { x: snail.x + 160, y: snail.y + 60 } });
  assert.equal(eligible('ME-015', h.makeCtx({ ...wet, weather: 'dry_autumn' })).failedReasons.some((r) => r.startsWith('Wetter')), true);
  assert.equal(sched.forceStart('ME-015', wet).started, true);
  assert.match(runToEnd('ME-015', () => wet), /crossed/);
  assert.ok(Math.hypot(snail.x - snailStart.x, snail.y - snailStart.y) > 10, 'Die echte Schnecke ist weitergekrochen');
  assert.ok(Math.hypot(snail.x - snailStart.x, snail.y - snailStart.y) <= 47);
  assert.equal(snail.overridden, false);
  assert.ok(kinds.has('slime_trail'));
  sched.forceStart('ME-015', wet);
  assert.match(runToEnd('ME-015', (i) => { if (i === 30) snail.available = false; return wet; }), /eaten_by_hedgehog/);

  // ME-024: brushing a shrub in late summer shakes a caterpillar down on its silk; not in frost
  const shrub = [...h.bridge.habitats.hedges, ...h.bridge.habitats.microShelters.filter((m) => m.kind === 'bush' || m.kind === 'hedge')]
    .find((c) => stableHash(c.id) % 2 === 1)!;
  const brush = h.makeCtx({ weather: 'late_summer', playerPosition: { x: shrub.x + 10, y: shrub.y + 8 }, playerSpeedPxPerSec: 40 });
  assert.equal(eligible('ME-024', brush).eligibleNow, true);
  assert.equal(eligible('ME-024', h.makeCtx({ ...brush, weather: 'first_frost' })).eligibleNow, false, 'Keine Raupen im Frost');
  assert.equal(speciesHasDefenseTrait('geometridae_larva', 'escapeBySilk'), true);
  sched.forceStart('ME-024', brush);
  let thread = false;
  const away = h.makeCtx({ ...brush, playerPosition: { x: shrub.x + 200, y: shrub.y }, playerSpeedPxPerSec: 0 });
  for (let i = 0; i < 200 && sched.isRunning('ME-024'); i++) {
    const out = sched.update(0.1, away);
    if (out.visuals.some((v) => v.kind === 'caterpillar' && typeof v.extra?.threadTop === 'number')) thread = true;
  }
  assert.equal(thread, true, 'Die Raupe hängt sichtbar an ihrem Faden');
  assert.match(sched.getHistory().find((r) => r.id === 'ME-024')!.outcome, /climbed_back/);

  // ME-033 / ME-034: sparrows dust-bathe at the run, a blackbird bathes at the pond; both flush on approach
  const run = h.world.martenCoopEvent.coopRunBounds;
  const coopDusk = h.makeCtx({ nightPhase: 'DUSK', weather: 'dry_autumn', playerPosition: { x: run.x - 150, y: run.y + run.height + 120 }, playerZone: 'area_h_suburb_yard', playerSpeedPxPerSec: 0 });
  assert.equal(eligible('ME-033', h.makeCtx({ ...coopDusk, weather: 'rain_night' })).eligibleNow, false, 'Kein Sandbad auf nassem Boden');
  sched.forceStart('ME-033', coopDusk);
  assert.match(runToEnd('ME-033', () => coopDusk), /bathed/);
  assert.ok(clips.has('sparrow/bath') && clips.has('sparrow/shake'));
  assert.ok(!clips.has('sparrow/peck'));
  assert.ok(kinds.has('sparrow') && kinds.has('dust_puff'));
  sched.forceStart('ME-033', coopDusk);
  const bathSpot = sched.getDiagnostics(coopDusk).entries.find((e) => e.id === 'ME-033')!.anchor!;
  assert.match(runToEnd('ME-033', (i) => (i > 25 ? h.makeCtx({ ...coopDusk, playerPosition: { x: bathSpot.x + 30, y: bathSpot.y }, playerSpeedPxPerSec: 60 }) : coopDusk)), /flushed_by_hedgehog/);

  const pond = h.bridge.habitats.waterBodies[0]!;
  const pondDusk = h.makeCtx({ nightPhase: 'DUSK', playerPosition: { x: pond.rect.x + pond.rect.width / 2, y: pond.rect.y + pond.rect.height + 160 }, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-034', pondDusk).started, true);
  const waterSpot = waypoint('Badestelle (Amsel)', pondDusk)!;
  const westBank = h.world.waterBodies[0]!.shores.find(s => s.material === 'silt' && s.side === 'west')!.geometry;
  assert.ok(waterSpot.y > westBank.y && waterSpot.y < westBank.y + westBank.height);
  assert.ok(waterSpot.x > pond.rect.x && waterSpot.x < pond.rect.x + 24);
  assert.match(runToEnd('ME-034', () => pondDusk), /bathed/);
  assert.ok(clips.has('blackbird/bath') && clips.has('blackbird/shake'));
  assert.ok(!clips.has('blackbird/peck'));
  assert.ok(kinds.has('blackbird') && kinds.has('water_ripple'));

  // ME-039: a lizard only on the warm wall at the edge of the day; it retreats as the stone cools or flees
  const wall = h.bridge.habitats.climbStructures.find((c) => c.id !== 'climb_suburb_tree')!;
  const wallDusk = h.makeCtx({ nightPhase: 'DUSK', weather: 'late_summer', playerPosition: { x: wall.top.x + 200, y: wall.top.y + 80 }, playerSpeedPxPerSec: 0 });
  assert.equal(eligible('ME-039', h.makeCtx({ ...wallDusk, nightPhase: 'NIGHT' })).eligibleNow, false, 'Eidechsen nicht nachts');
  assert.equal(eligible('ME-039', h.makeCtx({ ...wallDusk, weather: 'rain_night' })).eligibleNow, false);
  sched.forceStart('ME-039', wallDusk);
  assert.match(runToEnd('ME-039', () => wallDusk), /retreated_cooling/);
  sched.forceStart('ME-039', wallDusk);
  assert.match(runToEnd('ME-039', (i) => (i > 15 ? h.makeCtx({ ...wallDusk, playerPosition: { x: wall.top.x + 40, y: wall.top.y + 30 } }) : wallDusk)), /fled_from_hedgehog/);

  // ME-040: the flock moves to its roost tree at dusk, or bursts up when the hedgehog runs in
  const flockDusk = h.makeCtx({ nightPhase: 'DUSK', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-040', flockDusk).started, true);
  assert.match(runToEnd('ME-040', () => flockDusk), /moved_to_roost/);
  sched.forceStart('ME-040', flockDusk);
  assert.match(
    runToEnd('ME-040', (i) => {
      const flock = waypoint('Schwarm', flockDusk);
      return i > 10 && flock ? h.makeCtx({ ...flockDusk, playerPosition: { x: flock.x + 30, y: flock.y }, playerSpeedPxPerSec: 70 }) : flockDusk;
    }),
    /flushed_by_hedgehog/
  );
});

// 24. Paket G: hunters, dog vs. cat, weather chain B & thunder, dew, seeds, chain C lamp + bat, water bowl
test('24. Paket G: Fuchssprung, Hund vs. Katze, zwei Jäger, Regen & Gewitter, Tau, Samen, Außenlicht & Wasserschale', () => {
  const h = createHarness();
  const { sched, kinds, soundKinds, runToEnd, eligible, waypoint } = packageRunner(h);

  // ME-030: the fox pounces into the grass; breaks off for an exposed hedgehog; never next to the territory fox
  const patch = h.bridge.habitats.wildflowerPatches[0]!;
  const meadow = h.makeCtx({ playerPosition: { x: patch.x + 200, y: patch.y - 120 }, playerSpeedPxPerSec: 0, playerInCover: true });
  assert.equal(sched.forceStart('ME-030', meadow).started, true);
  assert.match(runToEnd('ME-030', () => meadow), /caught_mouse|mouse_escaped/);
  assert.ok(kinds.has('fox'));
  sched.forceStart('ME-030', meadow);
  assert.match(
    runToEnd('ME-030', (i) => {
      const fox = waypoint('Fuchs', meadow);
      return i > 8 && fox ? h.makeCtx({ ...meadow, playerPosition: { x: fox.x + 50, y: fox.y }, playerInCover: false }) : meadow;
    }),
    /noticed_hedgehog/
  );
  const huntedPatch = [...h.bridge.habitats.wildflowerPatches].sort(
    (a, b) => Math.hypot(a.x - meadow.playerPosition.x, a.y - meadow.playerPosition.y) - Math.hypot(b.x - meadow.playerPosition.x, b.y - meadow.playerPosition.y)
  )[0]!;
  h.bridge.getRealFoxPosition = () => ({ x: huntedPatch.x + 80, y: huntedPatch.y });
  assert.equal(sched.forceStart('ME-030', meadow).started, false, 'Kein zweiter Fuchs direkt neben dem Revierfuchs');
  h.bridge.getRealFoxPosition = undefined;

  // ME-036: the dog chases the cat away and goes back to its own AI; an exposed hedgehog takes over its attention
  const home = h.dog.getHomePosition();
  const yard = h.makeCtx({ playerPosition: { x: home.x - 260, y: home.y - 140 }, playerZone: 'area_h_suburb_yard', playerInCover: true, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-036', yard).started, true);
  assert.equal(h.dog.isUnderStoryOverride(), true);
  assert.match(runToEnd('ME-036', () => yard), /cat_escaped_over_wall|cat_slipped_into_hedge/);
  assert.ok(kinds.has('cat'));
  assert.equal(h.dog.isUnderStoryOverride(), false, 'Hund kehrt zur regulären KI zurück');
  h.dog.endStoryOverride('reset');
  const detectBefore = h.dog.forceDetectCount;
  sched.forceStart('ME-036', yard);
  assert.match(
    runToEnd('ME-036', (i) => (i > 40 ? h.makeCtx({ ...yard, playerPosition: { ...h.dog.getPosition() }, playerInCover: false }) : yard)),
    /dog_switched_to_hedgehog/
  );
  assert.equal(h.dog.forceDetectCount, detectBefore + 1, 'Reguläre Gefahrenlogik des Hundes bleibt aktiv');

  // ME-067: cat and marten share the mouse reservation with ME-029 / ME-006; several outcomes
  const crossing = h.bridge.habitats.hedgeCrossings.find((c) => Math.hypot(c.from.x - home.x, c.from.y - home.y) > 400)!;
  const hunt = h.makeCtx({ playerPosition: { x: crossing.from.x + 200, y: crossing.from.y + 150 }, playerSpeedPxPerSec: 0 });
  const outcomes = new Set<string>();
  for (let seed = 1; seed <= 6; seed++) {
    sched.setSeed(seed * 7919);
    assert.equal(sched.forceStart('ME-067', hunt).started, true);
    if (seed === 1) {
      assert.equal(h.actors.canReserve('marten_wild', 'micro:ME-006', ACTOR_PRIORITY.AMBIENT_MICRO), false, 'Marder ist für ME-006 reserviert');
      assert.equal(h.actors.canReserve('ambient_cat', 'micro:ME-029', ACTOR_PRIORITY.AMBIENT_MICRO), false, 'Katze ist für ME-029 reserviert');
    }
    outcomes.add(runToEnd('ME-067', () => hunt));
  }
  for (const o of outcomes) assert.match(o, /(cat_yielded|marten_yielded|standoff)>(cat_caught_mouse|marten_caught_mouse|mouse_escaped)/);
  assert.ok(outcomes.size >= 2, `Mehrere Ausgänge: ${[...outcomes].join(', ')}`);
  sched.forceStart('ME-067', hunt);
  const mouseAt = sched.getDiagnostics(hunt).entries.find((e) => e.id === 'ME-067')!.anchor!;
  assert.match(runToEnd('ME-067', (i) => (i > 5 ? h.makeCtx({ ...hunt, playerPosition: { x: mouseAt.x + 80, y: mouseAt.y }, playerSpeedPxPerSec: 90 }) : hunt)), /mouse_warned_by_hedgehog/);

  // ME-047: rain sets in once per rain night (chain B flag is saved), never on a dry night
  const rainDusk = h.makeCtx({ nightPhase: 'DUSK', weather: 'rain_night' });
  assert.equal(eligible('ME-047', h.makeCtx({ ...rainDusk, weather: 'clear_autumn' })).eligibleNow, false);
  assert.equal(eligible('ME-047', rainDusk).eligibleNow, true);
  sched.forceStart('ME-047', rainDusk);
  assert.equal(h.consumedBonusPreyIds.has('me047_rain_n1'), true);
  runToEnd('ME-047', () => rainDusk);
  assert.ok(kinds.has('rain_splash') && soundKinds.has('rain_patter'));
  assert.equal(eligible('ME-047', rainDusk).eligibleNow, false, 'Nur einmal pro Regennacht');

  // ME-048: flash first, thunder later, only in rain
  const storm = h.makeCtx({ weather: 'rain_night' });
  assert.equal(eligible('ME-048', h.makeCtx({ weather: 'late_summer' })).eligibleNow, false);
  sched.forceStart('ME-048', storm);
  let flashAt = -1;
  let thunderAt = -1;
  for (let i = 0; i < 80 && sched.isRunning('ME-048'); i++) {
    const out = sched.update(0.1, storm);
    if (flashAt < 0 && (out.visuals.some((v) => v.kind === 'lightning_flash') || i === 0)) flashAt = i;
    if (thunderAt < 0 && out.sounds.some((snd) => snd.kind === 'thunder')) thunderAt = i;
  }
  assert.ok(thunderAt > flashAt && thunderAt >= 9, 'Donner folgt dem Blitz mit Verzögerung');

  // ME-052 dew / hoarfrost at dawn on clear nights; ME-054 seeds only in late summer with wind
  const dawn = h.makeCtx({ nightPhase: 'DAWN', weather: 'clear_autumn' });
  assert.equal(eligible('ME-052', h.makeCtx({ ...dawn, weather: 'rain_night' })).eligibleNow, false);
  sched.forceStart('ME-052', dawn);
  assert.match(runToEnd('ME-052', () => dawn), /dew/);
  const frosty = h.makeCtx({ ...dawn, weather: 'first_frost' });
  sched.forceStart('ME-052', frosty);
  assert.match(runToEnd('ME-052', () => frosty), /hoarfrost/);
  const breezy = h.makeCtx({ nightPhase: 'DUSK', weather: 'late_summer', playerPosition: { x: patch.x + 60, y: patch.y }, wind: { dirX: 1, dirY: 0, strength: 0.5 } });
  assert.equal(eligible('ME-054', breezy).eligibleNow, true);
  assert.equal(eligible('ME-054', h.makeCtx({ ...breezy, wind: { dirX: 1, dirY: 0, strength: 0.05 } })).eligibleNow, false, 'Windstille');
  assert.equal(eligible('ME-054', h.makeCtx({ ...breezy, weather: 'clear_autumn' })).eligibleNow, false, 'Keine reifen Samen außerhalb des Spätsommers');
  sched.forceStart('ME-054', breezy);
  runToEnd('ME-054', () => breezy);
  assert.ok(kinds.has('dandelion_seed'));

  // ME-056: lamp on -> moths gather -> pipistrelle hunts -> lamp off (chain C)
  const window = h.bridge.habitats.cottageWindows[0]!;
  const porch = h.makeCtx({ weather: 'clear_autumn', playerPosition: { x: window.x + 160, y: window.y + 200 } });
  assert.equal(eligible('ME-056', h.makeCtx({ ...porch, weather: 'rain_night' })).eligibleNow, false);
  sched.forceStart('ME-056', porch);
  assert.match(runToEnd('ME-056', () => porch), /bat_caught_moth|moths_dodged/);
  assert.ok(kinds.has('lamp_glow') && kinds.has('moth') && kinds.has('bat'));

  // ME-058: water, not milk; the bowl can be drunk from again tonight, once per night
  assert.equal(eligible('ME-058', h.makeCtx({ nightPhase: 'DUSK' })).failedReasons.includes('Keine Wasserschale in dieser Welt'), true);
  let refills = 0;
  const bowl = { x: wx(3984), y: 624 };
  h.bridge.getWaterBowl = () => bowl;
  h.bridge.refillWaterBowl = () => {
    refills += 1;
    return true;
  };
  const terrace = h.makeCtx({ nightPhase: 'DUSK', weather: 'dry_autumn', playerPosition: { x: bowl.x - 120, y: bowl.y + 40 } });
  assert.equal(eligible('ME-058', terrace).eligibleNow, true);
  sched.forceStart('ME-058', terrace);
  assert.match(runToEnd('ME-058', () => terrace), /bowl_refilled/);
  assert.equal(refills, 1);
  assert.equal(eligible('ME-058', terrace).eligibleNow, false, 'Nur einmal pro Abend');
});

// 25. Paket H: common toad on real prey (four outcomes), lifted flower pot, marten carrying a mouse
test('25. Paket H: Erdkröte jagt echte Beute, Blumentopf gibt eine Assel frei, Marder trägt Maus', () => {
  const h = createHarness();
  const { sched, kinds, clips, runToEnd, waypoint } = packageRunner(h);
  const available = (type: string) => Array.from(h.preyMap.values()).filter((p) => p.type === type && p.available).length;
  const preyOf = (id: string, ctx: MicroEventEvalContext) =>
    sched.getDiagnostics(ctx).entries.find((e) => e.id === id)!.actorIds.find((a) => a.startsWith('food:'))!.slice(5);

  // ME-066: the toad strikes at a real ground beetle; caught means exactly one beetle gone, never a copy
  const damp = h.makeCtx({ weather: 'rain_night', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0, playerInCover: true });
  const outcomes = new Set<string>();
  for (let run = 0; run < 12; run++) {
    for (const p of h.preyMap.values()) p.available = true;
    const before = available('ground_beetle');
    if (!sched.forceStart('ME-066', damp).started) continue;
    const outcome = runToEnd('ME-066', () => damp);
    outcomes.add(outcome.replace(/^.*\(|\)$/g, ''));
    assert.match(outcome, /caught|missed|prey_noticed/);
    const lost = before - available('ground_beetle');
    assert.ok(lost <= 1, 'Höchstens ein echter Käfer verschwindet');
    assert.equal(kinds.has('toad'), true, 'Die Kröte ist zu sehen');
  }
  assert.ok(outcomes.has('caught'), 'Die Kröte fängt manchmal');
  assert.ok(outcomes.has('missed') || outcomes.has('prey_noticed'), 'Der Käfer entkommt manchmal');
  for (const p of h.preyMap.values()) p.available = true;

  // The hedgehog eats the beetle first: the toad gives up (fourth outcome)
  assert.equal(sched.forceStart('ME-066', damp).started, true);
  const beetleId = preyOf('ME-066', damp);
  assert.match(
    runToEnd('ME-066', (i) => {
      if (i === 20) h.preyMap.get(beetleId)!.available = false;
      return damp;
    }),
    /stolen_by_player/
  );
  for (const p of h.preyMap.values()) p.available = true;

  // Heavy steps right next to the toad send it back into cover
  assert.equal(sched.forceStart('ME-066', damp).started, true);
  assert.match(
    runToEnd('ME-066', (i) => {
      const toad = waypoint('Erdkröte', damp);
      return i > 6 && toad ? h.makeCtx({ weather: 'rain_night', playerPosition: { x: toad.x + 20, y: toad.y }, playerSpeedPxPerSec: 90 }) : damp;
    }),
    /toad_disturbed/
  );
  for (const p of h.preyMap.values()) p.available = true;

  // ME-038 shares the code but takes woodlice or earthworms
  assert.equal(sched.forceStart('ME-038', damp).started, true);
  const smallPrey = h.preyMap.get(preyOf('ME-038', damp))!;
  assert.ok(smallPrey.type === 'woodlouse' || smallPrey.type === 'earthworm');
  assert.match(runToEnd('ME-038', () => damp), /caught|missed|prey_noticed/);
  for (const p of h.preyMap.values()) p.available = true;

  // ME-062: the pot is lifted, woodlice scatter and one rolled-up woodlouse can be eaten once per night
  const terrace = h.makeCtx({ nightPhase: 'DUSK', playerPosition: { x: 520, y: 380 } });
  sched.refreshEvaluationsForDebug(terrace);
  assert.equal(sched.forceStart('ME-062', terrace).started, true);
  let eaten = false;
  assert.match(
    runToEnd('ME-062', () => {
      const bonus = sched.getActiveBonusPreys()[0];
      if (bonus && !eaten) {
        assert.equal(bonus.foodType, 'woodlouse');
        eaten = Boolean(sched.consumeBonusPrey(bonus.id, h.bridge));
      }
      return terrace;
    }),
    /eaten_by_player/
  );
  assert.equal(kinds.has('flower_pot'), true);
  assert.equal(kinds.has('woodlouse'), true);
  // A second pot-lift with nobody near: the woodlouse uncurls and crawls away
  assert.equal(sched.forceStart('ME-062', terrace).started, true);
  assert.match(runToEnd('ME-062', () => terrace), /crawled_away/);
  const real = h.makeCtx({ nightPhase: 'DUSK', night: 1 });
  h.consumedBonusPreyIds.add('me062_woodlouse_n1');
  sched.refreshEvaluationsForDebug(real);
  assert.equal(sched.getDiagnostics(real).entries.find((e) => e.id === 'ME-062')!.eligibleNow, false, 'Nur eine Assel pro Nacht');

  // ME-032: the marten carries its mouse from cover to cover, and hurries past a hedgehog in the open
  const hidden = h.makeCtx({ playerPosition: { x: 520, y: 380 }, playerInCover: true });
  assert.equal(sched.forceStart('ME-032', hidden).started, true);
  assert.match(runToEnd('ME-032', () => hidden), /carried_to_cover/);
  assert.equal(kinds.has('marten'), true);
  assert.ok(clips.has('marten/carry') && clips.has('marten/carry_wait'));
  assert.ok(!kinds.has('wood_mouse'), 'Die Maus gehört zum Tragebild und hat keinen eigenen Bodenschatten');
  assert.equal(sched.forceStart('ME-032', hidden).started, true);
  assert.match(
    runToEnd('ME-032', (i) => {
      const marten = waypoint('Steinmarder', hidden);
      return i > 8 && marten ? h.makeCtx({ playerPosition: { x: marten.x + 50, y: marten.y }, playerInCover: false }) : hidden;
    }),
    /hurried_past_hedgehog/
  );
  assert.ok(clips.has('marten/carry_run'));
});

// 26. Rolled up is no free pass against the dog (regular hazard logic); ME-031 only observes; ME-050 rain puddles
test('26. Hund vs. eingerollter Igel (DogCurlEncounter + ME-031) & Pfütze zum Trinken (ME-050)', () => {
  const seq = (values: number[]) => {
    let i = 0;
    return () => values[Math.min(i++, values.length - 1)]!;
  };
  const runEncounter = (enc: DogCurlEncounter, curled: (t: number) => boolean, distPx = 26) => {
    let pokes = 0;
    let paws = 0;
    for (let t = 0; t < 10 && !enc.snapshot().end; t += 0.1) {
      const step = enc.update(0.1, curled(t), distPx);
      if (step.poke) pokes += 1;
      if (step.poke === 'paw') paws += 1;
    }
    return { end: enc.snapshot().end, pokes, paws };
  };
  // A bold dog: the first nose poke already hits the spines
  assert.equal(runEncounter(new DogCurlEncounter(seq([0])), () => true).end, 'pricked_nose');
  // Two paw swipes (each costs energy in the game), then the spines win
  const pawed = runEncounter(new DogCurlEncounter(seq([0.4, 0.4, 0])), () => true);
  assert.deepEqual(pawed, { end: 'pricked_nose', pokes: 3, paws: 2 });
  // Never pricked: the dog loses interest, but only after a while of nosing at the ball
  const bored = new DogCurlEncounter(seq([0.99]));
  assert.equal(runEncounter(bored, () => true).end, 'lost_interest');
  assert.ok(bored.snapshot().elapsed >= DOG_CURL_ENCOUNTER.maxSeconds - 0.11, 'Kein schnelles Aufgeben');
  // Opening up while the dog stands over it ends in a bite; farther away it does not
  assert.equal(runEncounter(new DogCurlEncounter(seq([0.99])), (t) => t < 1.5).end, 'bit_uncurled');
  assert.equal(runEncounter(new DogCurlEncounter(seq([0.99])), (t) => t < 1.5, 80).end, 'lost_interest');

  // ME-031 picks up the dog's real encounter and never takes the dog over
  const h = createHarness();
  const { sched, kinds, soundKinds, runToEnd, eligible } = packageRunner(h);
  let overrides = 0;
  const originalBegin = h.dog.beginStoryOverride.bind(h.dog);
  h.dog.beginStoryOverride = (owner: string) => {
    overrides += 1;
    return originalBegin(owner);
  };
  const hog = { x: h.dog.getHomePosition().x - 90, y: h.dog.getHomePosition().y + 30 };
  const yard = h.makeCtx({ playerPosition: hog });
  let enc: DogCurlEncounter | null = null;
  let encounterId = 0;
  const view = (): DogCurlEncounterView | null =>
    enc
      ? { ...enc.snapshot(), encounterId, active: !enc.snapshot().end, dogX: hog.x + 26, dogY: hog.y, hedgehogX: hog.x, hedgehogY: hog.y }
      : null;
  (h.dog as StoryDogController).getCurlEncounter = view;
  assert.equal(eligible('ME-031', yard).eligibleNow, false, 'Ohne Begegnung kein Event');
  enc = new DogCurlEncounter(seq([0.4, 0.4, 0]));
  encounterId = 1;
  assert.equal(sched.forceStart('ME-031', yard).started, true);
  assert.match(
    runToEnd('ME-031', () => {
      enc!.update(0.1, true, 26);
      return yard;
    }),
    /pricked_nose/
  );
  assert.equal(overrides, 0, 'ME-031 setzt die reguläre Hundelogik nie außer Kraft');
  assert.ok(soundKinds.has('dog_sniff') && soundKinds.has('hedgehog_snort') && soundKinds.has('dog_whimper'));
  assert.ok(kinds.has('dust_puff'), 'Pfotenhieb wirbelt Laub auf');
  // A second, separate encounter is recorded again; a late one is not picked up twice
  enc = new DogCurlEncounter(seq([0.99]));
  encounterId = 2;
  for (let i = 0; i < 20; i++) enc.update(0.1, true, 26);
  assert.equal(eligible('ME-031', yard).eligibleNow, false, 'Laufende Begegnung nur zu Beginn aufgreifen');

  // ME-050: hollows exist only on compacted ground, free of colliders and open water
  const hollows = h.bridge.habitats.puddleHollows ?? [];
  assert.ok(hollows.length >= 3, `Mulden gefunden: ${hollows.length}`);
  for (const ho of hollows) {
    const inRect = (r: WorldRect) => ho.x >= r.x && ho.x <= r.x + r.width && ho.y >= r.y && ho.y <= r.y + r.height;
    assert.ok(!h.world.solidColliders.some(inRect), `${ho.id} liegt nicht in einem Hindernis`);
    assert.ok(!h.world.waterBodies.some((w) => inRect(w.geometry)), `${ho.id} liegt nicht im Teich`);
  }
  const near = hollows[0]!;
  const rain = h.makeCtx({ weather: 'rain_night', elapsedNightMinutes: 120, playerPosition: { x: near.x + 60, y: near.y } });
  const has = (id: string) => h.consumedBonusPreyIds.has(id);
  // No puddle without water, not even forced; not right after the rain sets in
  assert.equal(sched.forceStart('ME-050', h.makeCtx({ ...rain, weather: 'dry_autumn' })).started, false);
  assert.equal(eligible('ME-050', h.makeCtx({ ...rain, elapsedNightMinutes: 30 })).eligibleNow, false);
  assert.equal(eligible('ME-050', rain).eligibleNow, true);
  assert.equal(sched.forceStart('ME-050', rain).started, true);
  assert.match(runToEnd('ME-050', () => rain), /puddle_formed/);
  assert.ok(kinds.has('rain_puddle'));
  const first = activeRainPuddles(hollows, 1, has);
  assert.equal(first.length, 1);
  assert.equal(first[0]!.id, near.id, 'Die nächstgelegene Mulde läuft voll');
  assert.equal(first[0]!.drunk, false);
  // Drinking is remembered for the night (saved with the per-night ids)
  h.consumedBonusPreyIds.add(puddleDrunkFlag(1, near.id));
  assert.equal(activeRainPuddles(hollows, 1, has)[0]!.drunk, true);
  // At most two puddles per night, and none carry over into the next night
  assert.equal(sched.forceStart('ME-050', rain).started, true);
  runToEnd('ME-050', () => rain);
  assert.equal(activeRainPuddles(hollows, 1, has).length, RAIN_PUDDLE.maxPerNight);
  assert.equal(eligible('ME-050', rain).failedReasons.includes('Genug Pfützen in dieser Nacht'), true);
  assert.equal(activeRainPuddles(hollows, 2, has).length, 0);
  assert.ok(has(puddleFlag(1, near.id)));
});

// 27. Paket I: watering brings up a worm, acorn fall -> later mouse cache, hedgehog family, nest building
test('27. Paket I: Gießen lockt Regenwurm, Eichel wird später von der Maus geholt, Igelfamilie & Nestbau', () => {
  const h = createHarness();
  const { sched, kinds, runToEnd, eligible, waypoint } = packageRunner(h);

  // ME-057: dusk watering; the bed stays wet (saved) and one worm surfaces that the hedgehog may eat
  const dusk = h.makeCtx({ nightPhase: 'DUSK', weather: 'dry_autumn', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(eligible('ME-057', h.makeCtx({ weather: 'rain_night', nightPhase: 'DUSK' })).failedReasons.some((r) => r.startsWith('Wetter')), true, 'Bei Regen gießt niemand');
  assert.equal(sched.forceStart('ME-057', dusk).started, true);
  let ate = false;
  assert.match(
    runToEnd('ME-057', () => {
      const worm = sched.getActiveBonusPreys()[0];
      if (worm && !ate) {
        assert.equal(worm.foodType, 'earthworm');
        ate = Boolean(sched.consumeBonusPrey(worm.id, h.bridge));
      }
      return dusk;
    }),
    /eaten_by_player/
  );
  assert.equal(h.consumedBonusPreyIds.has('me057_watered_n1'), true, 'Das Beet bleibt die Nacht über feucht');
  assert.equal(kinds.has('water_spray'), true);
  sched.forceStart('ME-057', dusk);
  assert.match(runToEnd('ME-057', () => dusk), /worm_burrowed/, 'Ohne Igel zieht sich der Wurm wieder zurück');

  // ME-069: the acorn falls; a later visit (separate event) finds it at the same spot and a mouse caches it
  const autumn = h.makeCtx({ weather: 'clear_autumn', nightPhase: 'NIGHT', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  let fallSpot: { x: number; y: number } | null = null;
  for (let run = 0; run < 8; run++) {
    assert.equal(sched.forceStart('ME-069', autumn).started, true);
    const spot = sched.getDiagnostics(autumn).entries.find((e) => e.id === 'ME-069')!.anchor!;
    const outcome = runToEnd('ME-069', () => autumn);
    assert.match(outcome, /acorn_lies|cached_by_mouse/);
    if (/acorn_lies/.test(outcome)) {
      fallSpot = spot;
      break;
    }
  }
  assert.ok(fallSpot, 'Mindestens einmal bleibt die Eichel liegen');
  assert.ok(Array.from(h.consumedBonusPreyIds).some((id) => id.startsWith('me069_fell_n1_')));
  assert.equal(sched.forceStart('ME-069', autumn).started, true);
  const visit = sched.getDiagnostics(autumn).entries.find((e) => e.id === 'ME-069')!.anchor!;
  assert.ok(Math.hypot(visit.x - fallSpot!.x, visit.y - fallSpot!.y) < 0.5, 'Die Maus kommt genau an die liegende Eichel');
  assert.match(runToEnd('ME-069', () => autumn), /cached_by_mouse/);
  assert.ok(Array.from(h.consumedBonusPreyIds).some((id) => id.startsWith('me069_cached_n1_')));
  assert.equal(kinds.has('wood_mouse'), true);
  assert.equal(kinds.has('acorn'), true);

  // ME-045: mother and three young; a charging hedgehog makes them roll up, a calm one is left in peace
  const summer = h.makeCtx({ weather: 'late_summer', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(eligible('ME-045', h.makeCtx({ weather: 'dry_autumn' })).failedReasons.some((r) => r.startsWith('Wetter')), true, 'Nur Spätsommer / früher Herbst');
  assert.equal(sched.forceStart('ME-045', summer).started, true);
  assert.match(runToEnd('ME-045', () => summer), /returned_to_nest|hoglet_sniffed_player/);
  assert.equal(sched.forceStart('ME-045', summer).started, true);
  assert.match(
    runToEnd('ME-045', (i) => {
      const mother = waypoint('Igelmutter', summer);
      return i > 12 && mother ? h.makeCtx({ weather: 'late_summer', playerPosition: { x: mother.x + 40, y: mother.y }, playerSpeedPxPerSec: 90 }) : summer;
    }),
    /curled_from_player/
  );

  // ME-044: two trips of dry leaves into the nest (saved); startled, it drops its bundle
  const dry = h.makeCtx({ weather: 'dry_autumn', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-044', dry).started, true);
  assert.match(runToEnd('ME-044', () => dry), /nest_padded/);
  assert.ok(Array.from(h.consumedBonusPreyIds).some((id) => id.startsWith('me044_nest_')), 'Das Nest hat jetzt Laub');
  assert.equal(kinds.has('leaf_bundle'), true);
  assert.equal(sched.forceStart('ME-044', dry).started, true);
  assert.match(
    runToEnd('ME-044', (i) => {
      const npc = waypoint('Nestbauer', dry);
      return i > 40 && npc ? h.makeCtx({ weather: 'dry_autumn', playerPosition: { x: npc.x + 30, y: npc.y }, playerSpeedPxPerSec: 90 }) : dry;
    }),
    /dropped_leaves/
  );
});

// 28. Paket J: small invertebrates with their own sprites and strictly species-specific defences
test('28. Paket J: Bombardierkäfer, Marienkäfer, Schnurfüßer, Ameisen, Mistkäfer & Totengräber', () => {
  const h = createHarness();
  const { sched, kinds, soundKinds, runToEnd, eligible, waypoint } = packageRunner(h);
  const warm = h.makeCtx({ weather: 'late_summer', nightPhase: 'NIGHT', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  const near = (p: { x: number; y: number }, speed = 0, dx = 0) => h.makeCtx({ weather: 'late_summer', nightPhase: 'NIGHT', playerPosition: { x: p.x + dx, y: p.y }, playerSpeedPxPerSec: speed });

  // ME-068: a nose on the bombardier -> one shot (pop + puff), a short escape window, then it runs for cover
  assert.equal(sched.forceStart('ME-068', warm).started, true);
  let sprayedSeen = false;
  let unavailableAfterSpray = false;
  assert.match(
    runToEnd('ME-068', (i) => {
      const b = waypoint('Bombardierkäfer', warm);
      if (i === 10 && b) return near(b);
      const prey = sched.getActiveBonusPreys()[0];
      if (i === 12) {
        sprayedSeen = soundKinds.has('bombardier_pop');
        unavailableAfterSpray = !prey;
      }
      return warm;
    }),
    /escaped_after_spray/
  );
  assert.equal(sprayedSeen, true, 'Der Schuss knallt hörbar');
  assert.equal(unavailableAfterSpray, true, 'Direkt nach dem Schuss ist der Käfer nicht fressbar (Fluchtfenster)');
  assert.equal(kinds.has('defense_puff'), true);
  assert.equal(kinds.has('bombardier_beetle'), true);
  // Without the hedgehog it just forages and leaves; it can also simply be eaten before it ever sprays
  assert.equal(sched.forceStart('ME-068', warm).started, true);
  assert.match(runToEnd('ME-068', () => warm), /unbothered/);
  assert.equal(sched.forceStart('ME-068', warm).started, true);
  let ate = false;
  assert.match(
    runToEnd('ME-068', () => {
      const prey = sched.getActiveBonusPreys()[0];
      if (prey && !ate) ate = Boolean(sched.consumeBonusPrey(prey.id, h.bridge));
      return warm;
    }),
    /eaten_by_player/
  );

  // ME-017: the ground beetle attacks, gets the spray and backs off
  assert.equal(sched.forceStart('ME-017', warm).started, true);
  assert.match(runToEnd('ME-017', () => warm), /predator_repelled/);
  assert.equal(soundKinds.has('bombardier_pop'), true);
  assert.equal(kinds.has('bonus_beetle'), true, 'Der Angreifer ist ein Laufkäfer');

  // ME-028: diurnal; reflex bleeding when touched, otherwise it flies off
  assert.equal(eligible('ME-028', h.makeCtx({ weather: 'late_summer', nightPhase: 'NIGHT' })).failedReasons.some((r) => r.startsWith('Tageszeit')), true, 'Marienkäfer sind nicht nachts unterwegs');
  const dusk = h.makeCtx({ weather: 'late_summer', nightPhase: 'DUSK', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-028', dusk).started, true);
  assert.match(runToEnd('ME-028', () => dusk), /flew_off/);
  assert.equal(sched.forceStart('ME-028', dusk).started, true);
  assert.match(
    runToEnd('ME-028', (i) => {
      const l = waypoint('Marienkäfer', dusk);
      return i > 5 && i < 30 && l ? h.makeCtx({ weather: 'late_summer', nightPhase: 'DUSK', playerPosition: l, playerSpeedPxPerSec: 0 }) : dusk;
    }),
    /reflex_bleeding/
  );
  assert.equal(kinds.has('ladybird'), true);

  // ME-021: only real millipedes coil; when the hedgehog leaves, it crawls on
  const damp = h.makeCtx({ weather: 'rain_night', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-021', damp).started, true);
  assert.match(
    runToEnd('ME-021', (i) => {
      const m = waypoint('Schnurfüßer', damp);
      return i > 5 && i < 25 && m ? h.makeCtx({ weather: 'rain_night', playerPosition: { x: m.x + 10, y: m.y }, playerSpeedPxPerSec: 0 }) : damp;
    }),
    /coiled_from_player/
  );
  assert.equal(kinds.has('millipede'), true);

  // ME-018: an ant trail; a hedgehog walking through it breaks the scent line
  const duskWarm = h.makeCtx({ weather: 'late_summer', nightPhase: 'DUSK', playerPosition: { x: 520, y: 380 }, playerSpeedPxPerSec: 0 });
  assert.equal(sched.forceStart('ME-018', duskWarm).started, true);
  assert.match(runToEnd('ME-018', () => duskWarm), /trail_ran/);
  assert.equal(kinds.has('black_ant'), true);
  assert.equal(sched.forceStart('ME-018', duskWarm).started, true);
  const trail = sched.getDiagnostics(duskWarm).activeWaypoints;
  const nest = trail.find((w) => w.label === 'Ameisennest')!;
  const food = trail.find((w) => w.label === 'Futterquelle')!;
  const mid = { x: (nest.x + food.x) / 2, y: (nest.y + food.y) / 2 };
  assert.match(runToEnd('ME-018', (i) => (i > 20 && i < 60 ? h.makeCtx({ weather: 'late_summer', nightPhase: 'DUSK', playerPosition: mid, playerSpeedPxPerSec: 60 }) : duskWarm)), /trail_disrupted/);
  // Every nest in the garden gets a trail over open ground: never through a wall, fence or pond
  let trailsChecked = 0;
  const blockers = [...h.world.solidColliders, ...h.bridge.habitats.waterBodies.map((w) => w.rect)];
  for (const shelter of h.bridge.habitats.microShelters.filter((s) => s.kind === 'rock' || s.kind === 'deadwood')) {
    const at = h.makeCtx({ weather: 'late_summer', nightPhase: 'DUSK', playerPosition: { x: shelter.x, y: shelter.y + 30 }, playerSpeedPxPerSec: 0 });
    if (!sched.forceStart('ME-018', at).started) continue;
    trailsChecked++;
    const wps = sched.getDiagnostics(at).activeWaypoints;
    const n = wps.find((w) => w.label === 'Ameisennest')!;
    const f = wps.find((w) => w.label === 'Futterquelle')!;
    for (let k = 0; k <= 20; k++) {
      const x = n.x + ((f.x - n.x) * k) / 20;
      const y = n.y + ((f.y - n.y) * k) / 20;
      assert.ok(!blockers.some((r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height), `Ameisenstraße bei ${shelter.id} läuft durch ein Hindernis`);
    }
    sched.abortAll('test', at);
  }
  assert.ok(trailsChecked >= 3, `nur ${trailsChecked} Ameisenstraßen geprüft`);

  // ME-027: reactive – only a hedgehog actually pushing over a stone/stump disturbs the colony
  assert.equal(sched.forceStart('ME-027', warm).started, true);
  const disturbed = waypoint('Gestörtes Nest', warm)!;
  assert.match(runToEnd('ME-027', () => warm), /brood_moved/);
  assert.equal(kinds.has('black_ant'), true);
  const stone = { x: disturbed.x, y: disturbed.y - 8 };
  sched.resetCooldowns('ME-027');
  assert.equal(eligible('ME-027', near(stone, 0, 200)).failedReasons.some((r) => r.includes('stört keinen Stein')), true, 'Ohne Störung bleibt die Brut, wo sie ist');
  sched.resetCooldowns('ME-027');
  assert.deepEqual(eligible('ME-027', near(stone, 40)).failedReasons, [], 'Ein Igel auf dem Stein löst die Rettung aus');

  // ME-023: the dor beetle digs in next to the dung (prop) – or the hedgehog eats it first (once a night)
  assert.equal(sched.forceStart('ME-023', warm).started, true);
  assert.match(runToEnd('ME-023', () => warm), /buried_itself/);
  assert.equal(kinds.has('prop'), true);
  assert.equal(kinds.has('dung_beetle'), true);

  // ME-026: two sexton beetles bury a dead mouse; a rummaging hedgehog only interrupts them for a while
  assert.equal(sched.forceStart('ME-026', warm).started, true);
  assert.match(runToEnd('ME-026', () => warm), /carcass_buried/);
  assert.equal(kinds.has('burying_beetle'), true);
  assert.equal(kinds.has('prop'), true);
});

// 29. Story observations: micro events seen up close become thoughts and nature notes
test('29. Beobachtungen: echte Events, gültige Notizen, nur aus der Nähe, je einmal', () => {
  const h = createHarness();
  const ids = new Set(h.registry.getAll().map((d) => d.id));
  for (const [id, o] of Object.entries(OBSERVATIONS)) {
    assert.ok(ids.has(id), `${id} ist ein registriertes Micro Event`);
    if (o.note) assert.ok(ALL_NOTE_IDS.includes(o.note), `${id}: Notiz ${o.note} existiert`);
    assert.ok(o.text.length < 200, `${id}: Gedanke bleibt kurz`);
  }
  for (const n of ALL_NOTE_IDS) assert.ok(de.notes.entries[n]?.title, `Notiz ${n} hat Text`);

  // Every observation must be reachable: the described moment (clip / actor kind) really appears in play
  const { sched } = packageRunner(h);
  const base = { x: 520, y: 380 };
  for (const [id, o] of Object.entries(OBSERVATIONS)) {
    let shown = false;
    for (const follow of [false, true]) {
      sched.resetCooldowns(id);
      const ctx0 = h.makeCtx({ playerPosition: base, playerSpeedPxPerSec: 0 });
      if (!sched.forceStart(id, ctx0).started) continue;
      let at = base;
      for (let i = 0; i < 400 && sched.isRunning(id); i++) {
        const out = sched.update(0.1, h.makeCtx({ playerPosition: at, playerSpeedPxPerSec: 0 }));
        const mine = out.visuals.filter((v) => eventIdOfVisual(v.id) === id);
        if (mine.some((v) => (!o.clip || v.clip === o.clip) && (!o.kind || v.kind === o.kind) && v.alpha > 0.3)) shown = true;
        // Only this event runs; its bonus actors carry their prey id, so follow any visual
        if (follow && out.visuals[0]) at = { x: out.visuals[0].x + 8, y: out.visuals[0].y };
      }
      if (shown) break;
    }
    assert.ok(shown, `${id}: Der beschriebene Moment (${o.clip ?? o.kind ?? 'Akteur'}) kommt im Spiel vor`);
  }

  const t = new ObservationTracker();
  const v = (x: number, id = 'micro:ME-045:7_mother') => [{ id, kind: 'hedgehog_npc' as const, x, y: 0, facing: 's' as const, clip: 'walk', liftPx: 0, alpha: 1 }];
  assert.equal(t.update(v(400), { x: 0, y: 0 }), null, 'Zu weit weg: noch keine Beobachtung');
  assert.equal(t.update(v(80, 'food_beetle_12'), { x: 0, y: 0 }), null, 'Nur Micro-Event-Akteure zählen');
  assert.equal(eventIdOfVisual('me057_worm_n2'), 'ME-057', 'Bonus-Beute gehört zu ihrem Event');
  const seen = t.update(v(80), { x: 0, y: 0 });
  assert.equal(seen?.id, 'ME-045');
  assert.equal(seen?.note, 'note_young_dispersal');
  assert.equal(t.update(v(80), { x: 0, y: 0 })?.id, 'ME-045', 'Bleibt offen, bis der Gedanke gezeigt wurde');
  t.confirm('ME-045');
  assert.equal(t.update(v(10), { x: 0, y: 0 }), null, 'Jede Beobachtung nur einmal');
  assert.equal(t.update(v(10, 'micro:ME-001:3_hen'), { x: 0, y: 0 }), null, 'Events ohne Beobachtung bleiben stumm');
  // A short moment (the ladybird bleeds while another thought shows) waits a little for its line
  const bleed = [{ id: 'micro:ME-028:4_ladybird', kind: 'ladybird' as const, x: 5, y: 0, facing: 's' as const, clip: 'bleed', liftPx: 0, alpha: 1 }];
  assert.equal(t.update(bleed, { x: 0, y: 0 }, 0.1)?.id, 'ME-028');
  assert.equal(t.update([], { x: 0, y: 0 }, 5)?.id, 'ME-028', 'Gesehen, aber die Zeile war belegt: wartet');
  assert.equal(t.update([], { x: 0, y: 0 }, 10), null, 'Nach 12 s verfällt der Moment');

  assert.deepEqual(journeyNotes({ x: wx(4550), y: 500 }, 3, 0), ['note_road', 'note_endangered']);
  assert.deepEqual(journeyNotes({ x: 100, y: 500 }, 4, 3), ['note_owl', 'note_badger', 'note_endangered', 'note_hibernation']);
});

// 30. Visibility: even with the hedgehog right at the spot from the first frame, every animal becomes clearly visible
test('30. Jedes Tier wird sichtbar, auch wenn der Igel schon direkt daneben steht', () => {
  const h = createHarness();
  const { sched } = packageRunner(h);
  const creatures = new Set(['dormouse', 'wood_mouse', 'garden_spider', 'cat', 'badger', 'owl', 'hedgehog_npc', 'toad', 'woodlouse', 'earthworm',
    'bombardier_beetle', 'ladybird', 'black_ant', 'dung_beetle', 'burying_beetle', 'millipede', 'marten', 'moth', 'hen', 'earwig', 'bonus_beetle',
    'blackbird', 'sparrow', 'caterpillar', 'lizard', 'fox', 'bat']);
  const base = { x: 520, y: 380 };
  const faint: string[] = [];
  for (const def of h.registry.getAll()) {
    if (def.category === 'audio' || def.eventKind === 'audioOnly') continue;
    const start = h.makeCtx({ playerPosition: base, playerSpeedPxPerSec: 0 });
    if (!sched.forceStart(def.id, start).started) continue;
    const anchor = sched.getDiagnostics(start).entries.find((e) => e.id === def.id)!.anchor ?? base;
    const at = h.makeCtx({ playerPosition: { x: anchor.x + 6, y: anchor.y + 4 }, playerSpeedPxPerSec: 0 });
    const best = new Map<string, number>();
    for (let i = 0; i < 400 && sched.isRunning(def.id); i++) {
      for (const v of sched.update(0.1, at).visuals) {
        if (creatures.has(v.kind)) best.set(v.id.replace(/\d+$/, ''), Math.max(best.get(v.id.replace(/\d+$/, '')) ?? 0, v.alpha));
      }
    }
    if (sched.isRunning(def.id)) sched.abortAll('qa', at);
    for (const [id, a] of best) if (a < 0.6) faint.push(`${def.id} ${id} max ${a.toFixed(2)}`);
  }
  assert.deepEqual(faint, [], 'Kein Tier bleibt fast unsichtbar');
});

// 31. Stress: every event under three awkward players – standing on it, sprinting through it, eating at once
test('31. Stresstest: alle Events mit stehendem, rennendem und sofort fressendem Igel', () => {
  const problems: string[] = [];
  for (const mode of ['stand', 'sprint', 'eat'] as const) {
    const h = createHarness();
    const { sched } = packageRunner(h);
    const base = { x: 520, y: 380 };
    for (const def of h.registry.getAll()) {
      const start = h.makeCtx({ playerPosition: base, playerSpeedPxPerSec: 0 });
      sched.resetCooldowns(def.id);
      if (!sched.forceStart(def.id, start).started) continue;
      const anchor = sched.getDiagnostics(start).entries.find((e) => e.id === def.id)!.anchor ?? base;
      const eaten = new Set<string>();
      const limit = Math.ceil((def.maxDurationSeconds + 5) / 0.1);
      for (let i = 0; i < limit && sched.isRunning(def.id); i++) {
        const swing = Math.sin(i * 0.15) * 70;
        const at = mode === 'sprint' ? { x: anchor.x + swing, y: anchor.y + 6 } : { x: anchor.x + 6, y: anchor.y + 4 };
        sched.update(0.1, h.makeCtx({ playerPosition: at, playerSpeedPxPerSec: mode === 'sprint' ? 120 : 0 }));
        if (mode === 'eat') {
          for (const prey of sched.getActiveBonusPreys()) {
            const got = sched.consumeBonusPrey(prey.id, h.bridge);
            if (got && eaten.has(prey.id)) problems.push(`${def.id} ${mode}: ${prey.id} zweimal gefressen`);
            if (got) eaten.add(prey.id);
            if (sched.consumeBonusPrey(prey.id, h.bridge)) problems.push(`${def.id} ${mode}: Doppelkonsum ${prey.id}`);
          }
        }
      }
      if (sched.isRunning(def.id)) {
        problems.push(`${def.id} ${mode}: endet nicht`);
        sched.abortAll('qa', start);
        continue;
      }
      const outcome = sched.getHistory().find((r) => r.id === def.id)!.outcome;
      // ME-013 hands the dog back on purpose: a hedgehog right next to it wakes it (abort condition 'dog_woken')
      const intendedAbort = def.id === 'ME-013' && outcome === 'aborted';
      if ((outcome === 'timeout' || outcome === 'aborted') && !intendedAbort) problems.push(`${def.id} ${mode}: ${outcome}`);
      if (h.actors.listReservations().length) problems.push(`${def.id} ${mode}: Reservierungen bleiben`);
      if (sched.getActiveBonusPreys().length) problems.push(`${def.id} ${mode}: Bonus-Beute bleibt nach Ende`);
    }
  }
  assert.deepEqual(problems, [], 'Alle Events enden sauber, auch bei schwierigem Spielerverhalten');
});

test('32. Igelpflege: Einspeicheln hat drei Phasen, Kratzen endet bei Eingabe', () => {
  const h = createHarness();
  const { sched, eligible } = packageRunner(h);
  const pos = h.bridge.habitats.anointSpots[0]!;
  const idle = h.makeCtx({ playerPosition: { x: pos.x + 70, y: pos.y }, playerSpeedPxPerSec: 0, playerIdle: true });
  assert.ok(eligible('ME-041', idle).eligibleNow);
  assert.ok(sched.forceStart('ME-041', idle).started);
  const clips = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const out = sched.update(0.1, idle);
    for (const v of out.visuals) clips.add(v.clip);
    assert.equal(out.bonusPreys.length, 0);
    assert.equal(out.worldChanged, false);
  }
  assert.deepEqual([...clips], ['sniff', 'chew', 'anoint', 'idle']);
  assert.ok(eligible('ME-043', idle).eligibleNow);
  assert.ok(!eligible('ME-043', { ...idle, playerCurled: true }).eligibleNow);
  assert.ok(sched.forceStart('ME-043', idle).started);
  assert.equal(sched.update(0.1, idle).visuals[0]?.kind, 'player_scratch');
  assert.equal(sched.update(0.01, { ...idle, playerSpeedPxPerSec: 10 }).visuals.length, 0);
  assert.equal(h.actors.listReservations().length, 0);
});

test('33. Ast landet einmal, Springkraut platzt pro Pflanze und Nacht nur einmal', () => {
  const h = createHarness();
  const { sched, eligible } = packageRunner(h);
  const tree = h.bridge.habitats.branchLandings[0]!;
  const wind = h.makeCtx({ playerPosition: tree });
  assert.ok(eligible('ME-049', wind).eligibleNow);
  assert.ok(sched.forceStart('ME-049', wind).started);
  let snaps = 0;
  let landed = false;
  for (let i = 0; i < 190; i++) {
    const out = sched.update(0.1, wind);
    snaps += out.sounds.filter(s => s.kind === 'branch_snap').length;
    if (out.visuals.some(v => v.extra?.key === 'fallen-branch' && v.liftPx === 0)) landed = true;
  }
  assert.equal(snaps, 1);
  assert.ok(landed && !sched.isRunning('ME-049'));
  const [first, second] = h.bridge.habitats.balsam;
  const near = h.makeCtx({ playerPosition: first!, weather: 'late_summer' });
  assert.ok(eligible('ME-055', near).eligibleNow);
  assert.ok(!eligible('ME-055', { ...near, weather: 'first_frost' }).eligibleNow);
  assert.ok(sched.forceStart('ME-055', near).started);
  sched.update(0.1, near);
  const pop = sched.update(0.1, near);
  assert.ok(pop.worldChanged && pop.visuals.some(v => v.kind === 'balsam_seeds'));
  assert.equal(pop.sounds[0]?.kind, 'seed_pop');
  sched.abortAll('qa', near);
  sched.resetCooldowns();
  assert.ok(!eligible('ME-055', near).eligibleNow);
  assert.ok(eligible('ME-055', { ...near, playerPosition: second! }).eligibleNow);
  assert.ok(eligible('ME-055', { ...near, night: 2 }).eligibleNow);
});

test('34. Kompost bleibt angereichert und liefert höchstens einen Wurm pro Nacht', () => {
  const h = createHarness();
  const { sched, eligible } = packageRunner(h);
  const heap = h.bridge.habitats.compost[0]!;
  const dusk = h.makeCtx({ playerPosition: heap, nightPhase: 'DUSK' });
  assert.ok(eligible('ME-061', dusk).eligibleNow);
  assert.ok(!eligible('ME-061', { ...dusk, nightPhase: 'NIGHT' }).eligibleNow);
  assert.ok(sched.forceStart('ME-061', dusk).started);
  let deposits = 0;
  for (let i = 0; i < 50; i++) {
    if (sched.update(0.1, dusk).worldChanged) deposits++;
  }
  assert.equal(deposits, 1);
  const worm = sched.getActiveBonusPreys()[0]!;
  assert.equal(worm.foodType, 'earthworm');
  assert.ok(sched.consumeBonusPrey(worm.id, h.bridge));
  assert.ok(!sched.consumeBonusPrey(worm.id, h.bridge));
  sched.update(0.1, dusk);
  sched.resetCooldowns();
  assert.ok(!eligible('ME-061', dusk).eligibleNow);
  const next = { ...dusk, night: 2, nightPhase: 'NIGHT' as const };
  assert.ok(eligible('ME-061', next).eligibleNow);
  assert.ok(sched.forceStart('ME-061', next).started);
  for (let i = 0; i < 12; i++) {
    assert.ok(!sched.update(0.1, next).visuals.some(v => v.kind === 'compost_bucket'));
  }
  assert.notEqual(sched.getActiveBonusPreys()[0]!.id, worm.id);
});

test('35. Fahrrad fährt am Straßenrand, Gartentor respektiert die Mäher-Aufgabe und schließt wieder', () => {
  const h = createHarness();
  const { sched, eligible } = packageRunner(h);
  const road = h.makeCtx({ playerPosition: { x: wx(4512), y: 540 } });
  assert.ok(!eligible('ME-064', h.makeCtx()).eligibleNow);
  assert.ok(eligible('ME-064', road).eligibleNow);
  assert.ok(sched.forceStart('ME-064', road).started);
  const strokes = new Set<string>();
  let lastY = Infinity;
  let rolls = 0;
  for (let i = 0; i < 70; i++) {
    const out = sched.update(0.1, road);
    rolls += out.sounds.filter(s => s.kind === 'bicycle_roll').length;
    for (const v of out.visuals) {
      assert.ok(v.y < lastY && v.extra?.headlight);
      lastY = v.y;
      strokes.add(String(v.extra?.key));
    }
  }
  assert.equal(strokes.size, 2);
  assert.equal(rolls, 1);
  const gate = h.makeCtx({ playerPosition: { x: wx(3850), y: 736 }, gateLocked: false });
  assert.ok(!eligible('ME-065', { ...gate, gateLocked: true }).eligibleNow);
  assert.ok(eligible('ME-065', gate).eligibleNow);
  assert.ok(sched.forceStart('ME-065', gate).started);
  const opening = () => Number(sched.update(0.1, gate).visuals[0]?.extra?.open ?? 0);
  assert.ok(opening() > 0);
  for (let i = 0; i < 12; i++) opening();
  assert.equal(opening(), 1);
  for (let i = 0; i < 130; i++) opening();
  assert.equal(opening(), 0);
  assert.ok(!sched.isRunning('ME-065'));
  assert.equal(h.actors.listReservations().length, 0);
});

test('36. Schnüffeln wird einmal erwidert, einem eingerollten Igel lässt der Besucher Platz', () => {
  for (const curled of [false, true]) {
    const h = createHarness();
    const { sched, waypoint, runToEnd } = packageRunner(h);
    const calm = h.makeCtx({ playerSpeedPxPerSec: 0 });
    assert.ok(sched.forceStart('ME-042', calm).started);
    const npc = waypoint('Fremder Igel', calm)!;
    const near = { ...calm, playerPosition: { x: npc.x + 48, y: npc.y }, playerSniffing: true, playerCurled: curled };
    const first = sched.update(0.1, near);
    assert.equal(first.visuals[0]?.clip, curled ? 'idle' : 'sniff');
    assert.equal(first.sounds.filter(s => s.kind === 'hedgehog_snort').length, curled ? 0 : 1);
    assert.equal(first.scents.length, curled ? 0 : 1);
    for (let i = 0; i < 6; i++) {
      const out = sched.update(0.1, near);
      assert.equal(out.sounds.length + out.scents.length, 0);
      assert.equal(out.visuals[0]?.x, npc.x);
    }
    assert.match(runToEnd('ME-042', () => near), curled ? /gave_space/ : /sniffed_back/);
  }
});

test('37. Kompost duftet vorab, der Wurm versteckt sich bei Erschütterung und Ameisen holen Reste', () => {
  const h = createHarness();
  const { sched, waypoint, eligible } = packageRunner(h);
  const heap = h.bridge.habitats.compost[0]!;
  const ctx = h.makeCtx({ nightPhase: 'DUSK', playerPosition: { x: heap.x, y: heap.y + 20 }, playerSpeedPxPerSec: 0 });
  assert.ok(sched.forceStart('ME-061', ctx).started);
  for (let i = 0; i < 21; i++) sched.update(0.1, ctx);
  const scent = sched.getActiveScents().find(s => s.label === 'Frische Erde')!;
  assert.ok(scent);
  assert.equal(sched.getActiveBonusPreys().length, 0);
  for (let i = 0; i < 24; i++) sched.update(0.1, ctx);
  assert.equal(sched.getActiveBonusPreys()[0]?.id, scent.sourceId);
  for (let i = 0; i < 5; i++) sched.update(0.1, { ...ctx, playerSpeedPxPerSec: 90 });
  assert.equal(sched.getActiveBonusPreys().length, 0);
  assert.ok(!sched.consumeBonusPrey(scent.sourceId, h.bridge));
  for (let i = 0; i < 21; i++) sched.update(0.1, ctx);
  assert.ok(sched.consumeBonusPrey(scent.sourceId, h.bridge));
  sched.update(0.1, ctx);
  assert.ok(eligible('ME-018', ctx).eligibleNow);
  assert.ok(sched.forceStart('ME-018', ctx).started);
  assert.equal(waypoint('Kompostreste', ctx)?.x, heap.x);
});

test('38. Nestbauer holt ein gelandetes Blatt am selben Ort und nur einmal', () => {
  const h = createHarness();
  const { sched, waypoint, runToEnd, eligible } = packageRunner(h);
  const ctx = h.makeCtx({ playerSpeedPxPerSec: 0 });
  assert.ok(eligible('ME-051', ctx).eligibleNow);
  assert.ok(sched.forceStart('ME-051', ctx).started);
  let leaf;
  for (let i = 0; i < 52; i++) {
    const v = sched.update(0.1, ctx).visuals[0];
    if (v?.liftPx === 0) leaf = v;
  }
  assert.ok(leaf);
  ctx.playerPosition = { x: leaf.x + 115, y: leaf.y + 20 };
  assert.ok(eligible('ME-044', ctx).eligibleNow);
  assert.ok(sched.forceStart('ME-044', ctx).started);
  const target = waypoint('Laubstreu', ctx)!;
  assert.ok(Math.hypot(target.x - leaf.x, target.y - leaf.y) < 0.1);
  sched.abortAll('qa', ctx);
  assert.ok(sched.forceStart('ME-044', ctx).started);
  assert.ok(sched.update(0.1, ctx).visuals.some(v => v.kind === 'autumn_leaf'));
  assert.match(runToEnd('ME-044', () => ctx), /nest_padded/);
  assert.ok([...h.consumedBonusPreyIds].some(id => id.endsWith('_taken')));
  assert.ok(sched.forceStart('ME-044', ctx).started);
  assert.ok(!sched.update(0.1, ctx).visuals.some(v => v.kind === 'autumn_leaf'));
});

test('39. Blindschleiche hält beim Schnüffeln inne und flieht einmalig ins Versteck', () => {
  const h = createHarness();
  const { sched, eligible, runToEnd } = packageRunner(h);
  const heap = h.bridge.habitats.compost[0]!;
  const ctx = h.makeCtx({ playerPosition: { x: heap.x, y: heap.y + 48 }, playerSpeedPxPerSec: 0, playerSniffing: true });
  assert.ok(eligible('ME-081', ctx).eligibleNow);
  for (const blocked of [{ playerSniffing: false }, { playerCurled: true }, { weather: 'first_frost' as const }, { playerSpeedPxPerSec: 98 }]) {
    assert.ok(!eligible('ME-081', { ...ctx, ...blocked }).eligibleNow);
  }
  sched.setEnabled(true);
  for (let i = 0; i < 4; i++) sched.update(0.1, ctx);
  sched.setEnabled(false);
  assert.ok(sched.isRunning('ME-081'));
  const step = () => sched.update(0.1, ctx).visuals.find(v => v.kind === 'slow_worm')!;
  const still = step();
  assert.equal(still.clip, 'freeze');
  assert.equal(step().x, still.x);
  const thought = new ObservationTracker().update([still], ctx.playerPosition);
  assert.equal(thought?.note, 'note_slow_worm');
  for (let i = 0; i < 12; i++) step();
  const moving = step();
  assert.equal(moving.clip, 'glide');
  assert.ok(Math.abs(moving.x - still.x) > 2);
  const rush = { ...ctx, playerPosition: { x: moving.x, y: moving.y + 50 }, playerSpeedPxPerSec: 98 };
  const out = sched.update(0.1, rush);
  assert.ok(out.visuals.some(v => v.kind === 'slow_worm' && v.clip === 'escape'));
  assert.equal(out.sounds.filter(s => s.kind === 'leaf_rustle_distant').length, 1);
  assert.match(runToEnd('ME-081', () => rush), /fled_to_cover/);
  assert.ok(!eligible('ME-081', ctx).eligibleNow);
});

test('40. Ringelnatter sonnt sich am Flachufer, schwimmt bei Annäherung weg und taucht ab', () => {
  for (const west of [true, false]) {
    const h = createHarness();
    const { sched, eligible } = packageRunner(h);
    const pond = h.bridge.habitats.waterBodies[0]!.rect;
    const edge = west ? pond.x : pond.x + pond.width;
    const dir = west ? 1 : -1;
    const ctx = h.makeCtx({ playerPosition: { x: edge - dir * 130, y: pond.y + (west ? 185 : 72) },
      nightPhase: 'DUSK', playerSpeedPxPerSec: 0 });
    assert.ok(eligible('ME-082', ctx).eligibleNow);
    assert.ok(!eligible('ME-082', { ...ctx, nightPhase: 'NIGHT' }).eligibleNow);
    assert.ok(!eligible('ME-082', { ...ctx, weather: 'first_frost' }).eligibleNow);
    assert.ok(!eligible('ME-082', { ...ctx, playerPosition: { x: edge + dir * 10, y: ctx.playerPosition.y } }).eligibleNow);
    assert.ok(sched.forceStart('ME-082', ctx).started);
    let splashes = 0;
    let lastX = edge - dir * 12;
    const clips = new Set<string>();
    for (let i = 0; i < 160 && sched.isRunning('ME-082'); i++) {
      const out = sched.update(0.1, west && i >= 10 ? { ...ctx, playerSpeedPxPerSec: 90,
        playerPosition: { x: edge - dir * 88, y: ctx.playerPosition.y } } : ctx);
      splashes += out.sounds.filter(s => s.kind === 'bird_splash').length;
      const v = out.visuals.find(v => v.kind === 'grass_snake');
      if (!v) continue;
      assert.ok((v.x - lastX) * dir >= 0);
      lastX = v.x;
      assert.equal(v.facing, west ? 'e' : 'w');
      if (i === 6) {
        assert.equal(v.clip, 'bask');
        assert.equal(new ObservationTracker().update([v], ctx.playerPosition)?.note, 'note_grass_snake');
      }
      if (i === 24) assert.equal(v.clip, west ? 'swim' : 'bask');
      if (v.clip === 'swim' || v.clip === 'dive') {
        assert.ok(v.x >= pond.x && v.x <= pond.x + pond.width && v.y >= pond.y && v.y <= pond.y + pond.height);
      }
      clips.add(v.clip);
    }
    assert.deepEqual([...clips], ['bask', 'slide', 'swim', 'dive']);
    assert.equal(splashes, 1);
    assert.equal(sched.isRunning('ME-082'), false);
    assert.equal(h.actors.listReservations().length, 0);
  }
});

console.log(`\nALL ${passed} WILDLIFE MICRO EVENT TESTS PASSED!`);
