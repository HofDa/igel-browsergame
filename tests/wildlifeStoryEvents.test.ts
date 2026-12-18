import assert from 'node:assert/strict';
import { GAME_CONFIG } from '../src/game/config/gameConfig';
import { createGardenWorldDefinition, type WorldPoint, type WorldRect } from '../src/game/config/worldData';
import { GameState } from '../src/game/state/GameState';
import { EnergySystem } from '../src/game/systems/EnergySystem';
import { HearingDetectionSystem, type SoundSource } from '../src/game/systems/HearingDetectionSystem';
import {
  FOX_COOP_EVENT_ID,
  MARTEN_COOP_EVENT_ID,
  MartenChickenCoopEvent,
  type CoopRaider,
  type MartenCoopPhase
} from '../src/game/systems/MartenChickenCoopEvent';
import { MicroEventRegistry } from '../src/game/systems/WildlifeMicroEvents';
import { registerDefaultMicroEvents } from '../src/game/systems/MicroEventCatalog';
import { migrateSaveData, SaveSystem, type StorageLike } from '../src/game/systems/SaveSystem';
import type { DogStoryPose, StoryDogController } from '../src/game/systems/SuburbanHazards';
import { WildlifeStoryEventManager, type StorySoundKind } from '../src/game/systems/WildlifeStoryEvents';

/** Lightweight headless mock of GardenDogHazard implementing StoryDogController. */
class MockDogController implements StoryDogController {
  public readonly id: string;
  private x: number;
  private y: number;
  private readonly homeX: number;
  private readonly homeY: number;
  private overrideOwner: string | null = null;
  private state: 'sleeping' | 'alert' | 'chasing' | 'returning' | 'story' = 'sleeping';
  public lastPose: DogStoryPose | null = null;
  public detectPlayerCalls = 0;

  constructor(id: string, home: WorldPoint) {
    this.id = id;
    this.x = home.x;
    this.y = home.y;
    this.homeX = home.x;
    this.homeY = home.y;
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
    const d = Math.hypot(this.x - this.homeX, this.y - this.homeY);
    this.state = d <= 10 ? 'sleeping' : 'returning';
  }

  public isUnderStoryOverride(): boolean {
    return this.overrideOwner !== null;
  }

  public getPosition(): WorldPoint {
    return { x: this.x, y: this.y };
  }

  public getHomePosition(): WorldPoint {
    return { x: this.homeX, y: this.homeY };
  }

  public getState(): string {
    return this.state;
  }

  public applyStoryPose(pose: DogStoryPose, _dt: number): void {
    this.x = pose.x;
    this.y = pose.y;
    this.lastPose = { ...pose };
  }

  public forceDetectPlayer(_px: number, _py: number): boolean {
    if (this.overrideOwner !== null) return false;
    this.detectPlayerCalls += 1;
    this.state = 'alert';
    return true;
  }
}

class MemoryStorage implements StorageLike {
  private readonly store = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  public removeItem(key: string): void {
    this.store.delete(key);
  }
}

function makeHarness(overrides?: ConstructorParameters<typeof MartenChickenCoopEvent>[2], raider: CoopRaider = 'marten') {
  const world = createGardenWorldDefinition();
  const dog = new MockDogController(world.martenCoopEvent.dogId, world.martenCoopEvent.waypoints.dogRestPoint);
  const event = new MartenChickenCoopEvent(world.martenCoopEvent, dog, overrides, raider);
  const manager = new WildlifeStoryEventManager(0.5);
  manager.register(event);
  return { world, dog, event, manager };
}

function stepSim(
  manager: WildlifeStoryEventManager,
  world: ReturnType<typeof createGardenWorldDefinition>,
  seconds: number,
  opts: {
    playerPos?: WorldPoint;
    playerZone?: ReturnType<typeof createGardenWorldDefinition>['zones'][number]['id'];
    nightPhase?: 'DUSK' | 'NIGHT' | 'DAWN';
    elapsedNightMinutes?: number;
    extraColliders?: readonly WorldRect[];
    dt?: number;
    onTick?: (phase: MartenCoopPhase, t: number) => void;
  } = {}
): { phasesVisited: MartenCoopPhase[]; soundsEmitted: Set<StorySoundKind> } {
  const dt = opts.dt ?? 0.05;
  const phasesVisited: MartenCoopPhase[] = [];
  const soundsEmitted = new Set<StorySoundKind>();
  const ev = (manager.getEvent<MartenChickenCoopEvent>(MARTEN_COOP_EVENT_ID) ??
    manager.getEvent<MartenChickenCoopEvent>(FOX_COOP_EVENT_ID))!;
  const colliders = opts.extraColliders
    ? [...world.solidColliders, ...opts.extraColliders]
    : world.solidColliders;
  const playerPos = opts.playerPos ?? {
    x: world.martenCoopEvent.waypoints.eggDropPoint.x,
    y: world.martenCoopEvent.waypoints.eggDropPoint.y + 80
  };
  const playerZone = opts.playerZone ?? 'area_h_suburb_yard';

  let lastPhase = ev.getPhase();
  phasesVisited.push(lastPhase);

  const steps = Math.ceil(seconds / dt);
  for (let i = 0; i < steps; i++) {
    const out = manager.update(
      dt,
      {
        night: 1,
        nightPhase: opts.nightPhase ?? 'NIGHT',
        elapsedNightMinutes: opts.elapsedNightMinutes ?? 120,
        playerPosition: playerPos,
        playerZone,
        coopAccessible: !ev.isCoopClosed(),
        npcsAvailable: true
      },
      {
        night: 1,
        nightPhase: opts.nightPhase ?? 'NIGHT',
        playerPosition: playerPos,
        playerInCover: false,
        playerCurled: false,
        playerZone,
        solidColliders: colliders
      }
    );
    for (const s of out.sounds) {
      soundsEmitted.add(s.kind);
    }
    const curr = ev.getPhase();
    if (curr !== lastPhase) {
      phasesVisited.push(curr);
      lastPhase = curr;
    }
    opts.onTick?.(curr, (i + 1) * dt);
  }

  return { phasesVisited, soundsEmitted };
}

let passed = 0;
function test(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

console.log('Running Wildlife Story Event 001 (Der nächtliche Eierdieb) Test Suite...');

// TEST 1: Regular complete playthrough (all 12 phases, all 11 sounds, egg spawned, AI restored)
test('1. Regulärer vollständiger Ablauf inkl. aller Phasen & 11 Soundereignisse', () => {
  const { world, dog, event, manager } = makeHarness();
  const { phasesVisited, soundsEmitted } = stepSim(manager, world, 90);

  assert.equal(event.getLifecycle(), 'COMPLETED', 'Event muss COMPLETED erreichen');
  assert.equal(event.isCompleted(), true);
  assert.equal(event.getPhase(), 'COMPLETE');

  const expectedOrderedPhases: MartenCoopPhase[] = [
    'MARTEN_APPROACH',
    'MARTEN_ENTER_COOP',
    'CHICKEN_ALARM',
    'DOG_WAKE_UP',
    'MARTEN_ESCAPE',
    'DOG_CHASE',
    'EGG_DROP',
    'MARTEN_REACH_REFUGE',
    'DOG_BARK',
    'DOG_RETURN',
    'COMPLETE'
  ];
  for (const ph of expectedOrderedPhases) {
    assert.ok(phasesVisited.includes(ph), `Phase ${ph} muss durchlaufen worden sein (besucht: ${phasesVisited.join(' -> ')})`);
  }

  const requiredSounds: StorySoundKind[] = [
    'hedge_rustle',
    'marten_steps',
    'hen_soft_cluck',
    'hen_alarm_cackle',
    'hen_wing_flap',
    'dog_wake',
    'dog_single_bark',
    'dog_chase_bark',
    'egg_crack',
    'marten_escape_rustle',
    'ambience_fade'
  ];
  for (const snd of requiredSounds) {
    assert.ok(soundsEmitted.has(snd), `Sound "${snd}" muss ausgelöst werden`);
  }

  const egg = event.getEggQuery();
  assert.equal(egg.available, true, 'Zerbrochenes Hühnerei muss verfügbar zurückbleiben');
  assert.equal(dog.isUnderStoryOverride(), false, 'Hund-Override muss sauber beendet sein');
  assert.equal(dog.getState(), 'sleeping', 'Hund muss zurück an der Hütte ruhen');

  // Morning consequence: chicken coop closes at daybreak
  assert.equal(event.isCoopClosed(), false);
  const changedAtDawn = manager.onDaybreak();
  assert.equal(changedAtDawn, true);
  assert.equal(event.isCoopClosed(), true, 'Hühnerstall muss am nächsten Morgen geschlossen werden');
});

// TEST 2: Player leaves the scene/region mid-event -> event does NOT cancel!
test('2. Spieler verlässt den Schauplatz – Ereignis läuft autonom bis zum Abschluss', () => {
  const { world, event, manager } = makeHarness();
  assert.equal(manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  // Player walks all the way back to Zone 1 birth nest
  stepSim(manager, world, 90, {
    playerPos: { x: 200, y: 780 },
    playerZone: 'area_a_nest'
  });
  assert.equal(event.isCompleted(), true, 'Ereignis darf nicht abbrechen, wenn Spieler den Bereich verlässt');
  assert.equal(event.getEggQuery().available, true, 'Zerbrochenes Ei kann später entdeckt werden');
});

// TEST 3: Player stands directly in front of the chicken coop entrance
test('3. Spieler steht unmittelbar vor dem Hühnerstall – kein Feststecken', () => {
  const { world, event, manager } = makeHarness();
  const entrance = world.martenCoopEvent.waypoints.coopEntrance;
  assert.equal(manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  stepSim(manager, world, 90, { playerPos: { x: entrance.x, y: entrance.y + 4 } });
  assert.equal(event.isCompleted(), true);
  assert.equal(event.getEggQuery().available, true);
});

// TEST 4: Player actively blocks an NPC path (stands directly on eggDropPoint / chase line)
test('4. Spieler blockiert NPC-Weg – Ausweichlenkung & Fallback verhindern Softlock', () => {
  const { world, dog, event, manager } = makeHarness();
  const blockPoint = world.martenCoopEvent.waypoints.martenExitPoint;
  assert.equal(manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  stepSim(manager, world, 90, { playerPos: blockPoint });
  assert.equal(event.isCompleted(), true);
  assert.equal(dog.isUnderStoryOverride(), false);
});

// TEST 5: Player encounters dog during chase -> Marten has priority; after chase dog detects player normally
test('5. Spieler trifft während Verfolgung auf Hund (Marder-Priorität) & danach normale Hund-KI', () => {
  const { world, dog, event, manager } = makeHarness();
  assert.equal(manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  assert.equal(manager.skipToPhase(MARTEN_COOP_EVENT_ID, 'DOG_CHASE'), true);
  assert.equal(dog.isUnderStoryOverride(), true);

  // Attempting to divert dog to player during active chase MUST yield to Marten priority!
  assert.equal(
    dog.forceDetectPlayer(world.martenCoopEvent.waypoints.eggDropPoint.x, world.martenCoopEvent.waypoints.eggDropPoint.y),
    false,
    'Während der Verfolgung hat der Marder Priorität als Ziel'
  );

  // Finish the event
  stepSim(manager, world, 60);
  assert.equal(event.isCompleted(), true);
  assert.equal(dog.isUnderStoryOverride(), false);

  // After completion, normal dog AI detects player normally!
  assert.equal(dog.forceDetectPlayer(3600, 760), true, 'Nach der Verfolgung greift die normale Hund-KI');
  assert.equal(dog.getState(), 'alert');
});

// TEST 6: Marten cannot reach its escape point (artificial walled box around escape tree)
test('6. Marder erreicht Fluchtpunkt nicht – Timeout-Fallback schließt Phase sauber ab', () => {
  const { world, dog, event, manager } = makeHarness();
  const esc = world.martenCoopEvent.waypoints.martenEscapePoint;
  const wallBox: WorldRect = { x: esc.x - 40, y: esc.y - 40, width: 80, height: 80 };
  assert.equal(manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  stepSim(manager, world, 100, { extraColliders: [wallBox] });
  assert.equal(event.isCompleted(), true, 'Timeout-Fallback muss Abschluss trotz blockiertem Fluchtpunkt garantieren');
  assert.equal(dog.isUnderStoryOverride(), false);
  assert.equal(event.getRenderState().marten.visible, false);
});

// TEST 7: Dog cannot reach its chase stop or return point (artificial box around doghouse)
test('7. Hund erreicht Zielpunkt nicht – Timeout-Fallback & KI-Wiederherstellung greifen', () => {
  const { world, dog, event, manager } = makeHarness();
  const stop = world.martenCoopEvent.waypoints.dogChaseStopPoint;
  const rest = world.martenCoopEvent.waypoints.dogRestPoint;
  const blockers: WorldRect[] = [
    { x: stop.x - 36, y: stop.y - 36, width: 72, height: 72 },
    { x: rest.x - 36, y: rest.y - 36, width: 72, height: 72 }
  ];
  assert.equal(manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  stepSim(manager, world, 110, { extraColliders: blockers });
  assert.equal(event.isCompleted(), true);
  assert.equal(dog.isUnderStoryOverride(), false, 'Hund-KI muss trotz blockiertem Rückweg sauber wiederhergestellt werden');
});

// TEST 8: Scene change mid-event -> clean override release without stuck NPCs
test('8. Szenenwechsel während des Ereignisses – NPC-Overrides werden sauber freigegeben', () => {
  const { dog, manager } = makeHarness();
  assert.equal(manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  assert.equal(manager.skipToPhase(MARTEN_COOP_EVENT_ID, 'DOG_CHASE'), true);
  assert.equal(dog.isUnderStoryOverride(), true);

  manager.onSceneExit();
  assert.equal(dog.isUnderStoryOverride(), false, 'onSceneExit muss Hund-Override sofort freigeben');
});

// TEST 9: Save and Load mid-event & post-event via real SaveSystem + GameState
test('9. Speichern und Laden während und nach dem Ereignis (SaveSystem-Persistenz)', () => {
  const storage = new MemoryStorage();
  const saveSystem = new SaveSystem(storage);

  // Start event, advance to DOG_CHASE, save mid-event
  const h1 = makeHarness();
  assert.equal(h1.manager.forceStart(MARTEN_COOP_EVENT_ID), true);
  assert.equal(h1.manager.skipToPhase(MARTEN_COOP_EVENT_ID, 'DOG_CHASE'), true);
  const gs1 = GameState.createFresh();
  gs1.syncStoryEvents(h1.manager.serializeAll());
  assert.equal(saveSystem.save(gs1.toSaveData()), true);

  // Load into fresh harness & resume smoothly to completion
  const loaded = saveSystem.load();
  assert.ok(loaded, 'Spielstand muss geladen werden');
  const h2 = makeHarness();
  h2.manager.restoreAll(loaded.storyEvents);
  assert.equal(h2.event.getLifecycle(), 'RUNNING');
  assert.equal(h2.event.getPhase(), 'DOG_CHASE');
  assert.equal(h2.dog.isUnderStoryOverride(), true);

  stepSim(h2.manager, h2.world, 70);
  assert.equal(h2.event.isCompleted(), true);
  assert.equal(h2.event.getEggQuery().available, true);

  // Save completed state & verify legacy migration compatibility
  gs1.syncStoryEvents(h2.manager.serializeAll());
  saveSystem.save(gs1.toSaveData());
  const loadedAfter = saveSystem.load()!;
  const h3 = makeHarness();
  h3.manager.restoreAll(loadedAfter.storyEvents);
  assert.equal(h3.event.isCompleted(), true);
  assert.equal(h3.event.getEggQuery().available, true);

  // Verify legacy v1 save still migrates cleanly with empty storyEvents
  const migratedV1 = migrateSaveData({ version: 1, night: 2, energy: 70, fatReserves: 40 });
  assert.ok(migratedV1 && typeof migratedV1.storyEvents === 'object');
});

// TEST 10: brokenChickenEgg consumed once -> high nutrition + empty shells remain
test('10. Zerbrochenes Ei wird einmalig konsumiert (hoher Nährwert, leere Schalen bleiben)', () => {
  const { event } = makeHarness();
  event.spawnBrokenEggForQa();
  assert.equal(event.getEggQuery().available, true);

  const energy = new EnergySystem(50, 250);
  const gs = GameState.createFresh();

  assert.equal(event.consumeEgg(), true, 'Erster Verzehr muss erfolgreich sein');
  assert.equal(event.consumeEgg(), false, 'Zweiter Verzehr darf nicht möglich sein (einmalig)');
  assert.equal(event.getEggQuery().available, false);
  assert.equal(event.getRenderState().egg.state, 'consumed', 'Leere Eierschalen bleiben sichtbar zurück');

  const res = energy.consumeFood('brokenChickenEgg');
  assert.equal(res.energyGained, GAME_CONFIG.food.brokenChickenEgg.energyGain);
  assert.equal(res.weightGainedGrams, GAME_CONFIG.food.brokenChickenEgg.weightGrams);
  assert.ok(
    GAME_CONFIG.food.brokenChickenEgg.energyGain > GAME_CONFIG.food.ground_beetle.energyGain &&
      GAME_CONFIG.food.brokenChickenEgg.weightGrams > GAME_CONFIG.food.ground_beetle.weightGrams,
    'Ei muss nährstoffreicher sein als gewöhnliche Wirbellose'
  );
  const unlockedNote = gs.recordFoodCollected('story_egg', 'brokenChickenEgg', res.energy, res.weightGrams);
  assert.equal(unlockedNote, 'note_marten_egg');
  assert.equal(gs.stats.eggsEaten, 1);
});

// TEST 11: brokenChickenEgg decays if unconsumed
test('11. Ei verfällt nach konfigurierbarer Verfallsdauer ohne Verzehr', () => {
  const { world, event, manager } = makeHarness({ eggDecaySeconds: 12 });
  event.spawnBrokenEggForQa();
  assert.equal(event.getEggQuery().available, true);

  stepSim(manager, world, 13, { playerPos: { x: 200, y: 200 }, playerZone: 'area_a_nest' });
  assert.equal(event.getEggQuery().available, false);
  assert.equal(event.getRenderState().egg.state, 'decayed');
  assert.equal(event.consumeEgg(), false);
});

// TEST 12: Event does NOT re-trigger after completion (even back in Area H on Night 2!)
test('12. Ereignis wird nach Abschluss nie erneut ausgelöst', () => {
  const { world, event, manager } = makeHarness();
  stepSim(manager, world, 90);
  assert.equal(event.isCompleted(), true);

  const canAgain = event.canTrigger({
    night: 2,
    nightPhase: 'NIGHT',
    elapsedNightMinutes: 120,
    playerPosition: world.martenCoopEvent.waypoints.eggDropPoint,
    playerZone: 'area_h_suburb_yard',
    activeEventIds: [],
    completedEventIds: [MARTEN_COOP_EVENT_ID],
    coopAccessible: true,
    npcsAvailable: true
  });
  assert.equal(canAgain, false, 'Abgeschlossenes Story-Event darf nicht erneut starten');
  assert.equal(event.start(false), false);
});

// TEST 13: All NPCs reliably return to normal behavior + spatial hearing works out-of-sight
test('13. Normales Tierverhalten (inkl. späterer Ambient-Marder) & räumliche Hörbarkeit', () => {
  const { world, dog, event, manager } = makeHarness();
  stepSim(manager, world, 90);

  // Hens calm & resting, dog back to normal AI at rest
  const rs = event.getRenderState();
  assert.equal(dog.isUnderStoryOverride(), false);
  assert.equal(dog.getState(), 'sleeping');
  for (const hen of rs.hens) {
    assert.equal(hen.alarmed, false, 'Hühner müssen sich nach Flucht wieder beruhigt haben');
    assert.equal(hen.anim, 'rest');
  }

  // Later in the night, stone marten can reappear naturally in ambient mode!
  stepSim(manager, world, 26);
  const ambientSeen = event.getRenderState().marten.mode === 'ambient' || event.getRenderState().marten.visible;
  assert.equal(ambientSeen, true, 'Marder erscheint später wieder im Rahmen seines normalen Verhaltens');

  // Verify HearingDetectionSystem picks up coop alarm cackling from outside immediate sight range (~400 px away)
  const hearing = new HearingDetectionSystem();
  const coop = world.martenCoopEvent.coopPosition;
  const source: SoundSource = {
    id: 'story:hen_alarm_cackle',
    x: coop.x,
    y: coop.y,
    kind: 'prey_rustle',
    category: 'interesting',
    intensity: 0.92,
    range: 560,
    active: true,
    continuous: true
  };
  const reading = hearing.update(0.2, { x: coop.x - 360, y: coop.y + 40, facing: 'e' }, [source]);
  assert.ok(reading.readings[0] && reading.readings[0].level !== 'silent', 'Hühneralarm muss auch außerhalb des Sichtfelds hörbar sein');
  assert.equal(reading.readings[0]!.bearing, 'e', 'Hörrichtung muss nach Osten zum Stall zeigen');
});

// TEST 14: The fox raids the coop once: same choreography, no climbing, gone into the hedge
test('14. Fuchs am Hühnerstall – vollständiger Ablauf, Flucht in die Hecke statt auf den Baum', () => {
  const { world, dog, event, manager } = makeHarness(undefined, 'fox');
  assert.equal(event.id, FOX_COOP_EVENT_ID);
  assert.equal(event.title, 'Der Fuchs am Hühnerstall');
  let maxLift = 0;
  let sawFox = false;
  const { phasesVisited } = stepSim(manager, world, 90, {
    onTick: () => {
      const fox = event.getRenderState().marten;
      maxLift = Math.max(maxLift, fox.climbLiftPx);
      if (fox.visible) {
        sawFox = true;
        assert.equal(fox.raider, 'fox');
        assert.notEqual(fox.anim, 'jump', 'Ein Fuchs klettert nicht');
      }
    }
  });
  for (const ph of ['MARTEN_APPROACH', 'CHICKEN_ALARM', 'DOG_CHASE', 'EGG_DROP', 'MARTEN_REACH_REFUGE', 'DOG_BARK', 'COMPLETE'] as const) {
    assert.ok(phasesVisited.includes(ph), `Phase ${ph} fehlt (${phasesVisited.join(' -> ')})`);
  }
  assert.ok(sawFox, 'Der Fuchs muss zu sehen sein');
  assert.equal(maxLift, 0, 'Der Fuchs hebt nie vom Boden ab');
  assert.equal(event.isCompleted(), true);
  assert.equal(event.getEggQuery().available, true, 'Der Fuchs verliert sein Ei auf der Flucht');
  assert.equal(dog.isUnderStoryOverride(), false);
  assert.equal(event.getRenderState().marten.visible, false);
});

// TEST 15: The fox appears exactly once: never again that night, the next nights or after a reload
test('15. Der Fuchs erscheint nur ein einziges Mal', () => {
  const { world, dog, event, manager } = makeHarness(undefined, 'fox');
  stepSim(manager, world, 90);
  assert.equal(event.isCompleted(), true);
  for (const nightPhase of ['NIGHT', 'DUSK', 'NIGHT'] as const) {
    stepSim(manager, world, 120, {
      nightPhase,
      onTick: () => assert.equal(event.getRenderState().marten.visible, false, 'Kein zweiter Auftritt des Fuchses')
    });
  }
  assert.equal(event.isCompleted(), true);
  assert.equal(event.start(false), false);
  manager.onDaybreak();
  assert.equal(event.isCoopClosed(), true);

  const saved = event.serialize();
  assert.equal(saved.id, FOX_COOP_EVENT_ID);
  const reloaded = new MartenChickenCoopEvent(world.martenCoopEvent, dog, undefined, 'fox');
  reloaded.restore(saved);
  assert.equal(reloaded.isCompleted(), true);
  assert.equal(reloaded.isCoopClosed(), true);
  const again = new WildlifeStoryEventManager(0.5);
  again.register(reloaded);
  stepSim(again, world, 60, {
    onTick: () => assert.equal(reloaded.getRenderState().marten.visible, false)
  });
});

// TEST 16: The fox micro event can be left out of the game's registry
test('16. Mikro-Ereignis ME-030 (Fuchssprung) lässt sich ausschließen', () => {
  const all = new MicroEventRegistry();
  registerDefaultMicroEvents(all);
  const game = new MicroEventRegistry();
  registerDefaultMicroEvents(game, ['ME-030']);
  assert.ok(all.get('ME-030'));
  assert.equal(game.get('ME-030'), undefined);
  assert.equal(game.getAll().length, all.getAll().length - 1);
});

console.log(`\nALL ${passed} WILDLIFE STORY EVENT TESTS PASSED!`);
