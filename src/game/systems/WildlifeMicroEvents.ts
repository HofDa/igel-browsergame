import { atOnce } from '../steps';
import { leafFlag, leafTint } from './MicroEventChains';
import type { Direction8, FoodType, ZoneId } from '../config/gameConfig';
import type { WorldDefinition, WorldPoint, WorldRect } from '../config/worldData';
import {
  ACTOR_PRIORITY,
  EventActorController,
  type ActorPriority
} from './EventActorController';
import type { SoundKind } from './HearingDetectionSystem';
import { createSeededRng } from './MicroEventActions';
import { findPuddleHollows, type PuddleHollow } from './RainPuddles';
import type { StoryDogController } from './SuburbanHazards';
import type { NightPhase } from './TimeSystem';
import type { WeatherKind } from './WeatherSeasonSystem';
import {
  WildlifeStoryEventManager,
  type ManagerTickOutput,
  type StoryEventPersistenceRecord,
  type StoryEventTriggerContext,
  type StoryEventUpdateContext,
  type StorySoundKind
} from './WildlifeStoryEvents';

export type EventCategory = 'micro' | 'story' | 'world_change';

export type MicroEventKind =
  | 'ambient'
  | 'reactive'
  | 'predatorPrey'
  | 'defensiveBehavior'
  | 'comfortBehavior'
  | 'socialBehavior'
  | 'resourceCreation'
  | 'resourceTransport'
  | 'environmental'
  | 'humanActivity'
  | 'audioOnly';

export type EventRarity = 'common' | 'uncommon' | 'rare' | 'very_rare' | 'seasonal';

export const RARITY_WEIGHT_MULTIPLIER: Readonly<Record<EventRarity, number>> = {
  common: 1.35,
  uncommon: 1.0,
  rare: 0.45,
  very_rare: 0.2,
  seasonal: 1.15
};

export type SoundClass =
  | 'npc_actual'
  | 'ambient_distant'
  | 'environmental'
  | 'gameplay_warning';

export type MicroEventLifecycle =
  | 'IDLE'
  | 'ELIGIBLE'
  | 'RUNNING'
  | 'COMPLETED'
  | 'COOLDOWN'
  | 'ABORTED'
  | 'CLEANUP';

export type MicroEventTriggerMode = 'ambient' | 'reactive' | 'audioOnly';

export type HabitatTag =
  | 'hedge'
  | 'deadwood'
  | 'leaf_litter'
  | 'leafLitter'
  | 'denseVegetation'
  | 'bareSoil'
  | 'apple_tree'
  | 'orchard'
  | 'moist_soil'
  | 'moistSoil'
  | 'open_soil'
  | 'shortGrass'
  | 'tallGrass'
  | 'lantern'
  | 'artificialLight'
  | 'stone_wall'
  | 'stoneWall'
  | 'compost'
  | 'waterBody'
  | 'animalShelter'
  | 'fruitResource'
  | 'nestSite'
  | 'chicken_coop'
  | 'dog_yard';

export type MicroSoundKind =
  | StorySoundKind
  | 'mouse_squeak'
  | 'apple_thud'
  | 'hen_scratch'
  | 'beetle_scurry'
  | 'worm_burrow'
  | 'dog_whimper'
  | 'dog_sniff'
  | 'moth_flutter'
  | 'marten_climb'
  | 'cricket_chirp'
  | 'wind_gust'
  | 'garden_door_shut'
  | 'human_call_dog'
  | 'tawny_owl_call'
  | 'fox_distant_bark'
  | 'hedgehog_snort'
  | 'mouse_gnaw'
  | 'leaf_rustle_distant'
  | 'toad_call'
  | 'coop_muffled_cluck'
  | 'distant_dog_bark'
  | 'cat_hiss_distant'
  | 'dawn_birdsong'
  | 'snail_retract'
  | 'fly_buzz'
  | 'earwig_rustle'
  | 'woodlouse_curl'
  | 'blackbird_alarm'
  | 'bird_flush'
  | 'sparrow_chirp'
  | 'bird_splash'
  | 'rain_patter'
  | 'thunder'
  | 'water_pour'
  | 'lamp_click'
  | 'fox_pounce'
  | 'branch_snap'
  | 'seed_pop'
  | 'bicycle_roll'
  | 'bombardier_pop';

export interface MicroSoundEvent {
  id: string;
  kind: MicroSoundKind;
  x: number;
  y: number;
  intensity: number;
  range: number;
  category: 'neutral' | 'interesting' | 'potential_threat';
  hearingKind: SoundKind;
  /** Distinguishes real NPC sounds from distant ambience / environmental cues (never fakes reachable targets!). */
  soundClass?: SoundClass;
  /** Optional acoustic variant index so repeated sounds do not play identical samples. */
  variant?: number;
}

export interface MicroScentEmission {
  id: string;
  sourceId: string;
  label: string;
  species: string;
  x: number;
  y: number;
  radius: number;
  strength: number;
  ttlSeconds: number;
}

export interface FallenAppleObject {
  id: string;
  treeId: string;
  x: number;
  y: number;
  droppedAtNight: number;
  /** Plausible ecological aging in seconds; bruised/fermenting apples attract flies (Chain A!). */
  ageSeconds?: number;
}

export interface MicroBonusPrey {
  id: string;
  ownerEventId: string;
  foodType: FoodType;
  x: number;
  y: number;
  facing: Direction8;
  clip: 'idle' | 'walk' | 'run';
  available: boolean;
  consumed: boolean;
}

export interface MicroActorVisual {
  id: string;
  kind:
    | 'dormouse'
    | 'wood_mouse'
    | 'garden_spider'
    | 'spider_web'
    | 'silk_parcel'
    | 'cat'
    | 'badger'
    | 'owl'
    | 'hedgehog_npc'
    | 'grain_scatter'
    | 'toad'
    | 'toad_tongue'
    | 'woodlouse'
    | 'flower_pot'
    | 'earthworm'
    | 'grass_snake'
    | 'slow_worm'
    | 'acorn'
    | 'water_spray'
    | 'wet_patch'
    | 'leaf_bundle'
    | 'bombardier_beetle'
    | 'ladybird'
    | 'black_ant'
    | 'dung_beetle'
    | 'burying_beetle'
    | 'millipede'
    | 'player_scratch'
    | 'garden_gate'
    | 'compost_bucket'
    | 'balsam_seeds'
    | 'prop'
    | 'defense_puff'
    | 'marten'
    | 'moth'
    | 'hen'
    | 'earwig'
    | 'falling_apple'
    | 'bonus_beetle'
    | 'dog_twitch'
    | 'dust_puff'
    | 'autumn_leaf'
    | 'firefly_signal'
    | 'fruit_flies'
    | 'wind_gust'
    | 'hedge_rustle_fx'
    | 'blackbird'
    | 'sparrow'
    | 'caterpillar'
    | 'lizard'
    | 'fox'
    | 'bat'
    | 'rain_splash'
    | 'lightning_flash'
    | 'dew_sparkle'
    | 'dandelion_seed'
    | 'lamp_glow'
    | 'water_ripple'
    | 'slime_trail'
    | 'rain_puddle';
  x: number;
  y: number;
  facing: Direction8;
  clip: string;
  liftPx: number;
  alpha: number;
  scale?: number;
  grassSnake?: { cursor: number; elapsed: number; anchor: WorldPoint };
  slowWorm?: { along: number; exit: WorldPoint };
  extra?: Record<string, number | string | boolean>;
}

export interface MicroWaypointDebug {
  label: string;
  x: number;
  y: number;
  kind: 'waypoint' | 'shelter' | 'actor';
}

export interface LivePreyRef {
  id: string;
  type: FoodType;
  x: number;
  y: number;
  available: boolean;
}

export interface MicroHabitatIndex {
  slowWormTrails: ReadonlyArray<WorldPoint & { direction: number }>;
  anointSpots: readonly WorldPoint[];
  branchLandings: ReadonlyArray<WorldPoint & { treeX: number }>;
  balsam: ReadonlyArray<WorldPoint & { id: string }>;
  compost: ReadonlyArray<WorldPoint & { id: string }>;
  cycleLane: { x: number; top: number; bottom: number } | null;
  appleTrees: ReadonlyArray<{ id: string; x: number; y: number }>;
  allTrees: ReadonlyArray<{ id: string; x: number; y: number; isApple: boolean }>;
  lanterns: ReadonlyArray<{ id: string; x: number; y: number }>;
  hedges: ReadonlyArray<{ id: string; x: number; y: number }>;
  deadwoodSpots: ReadonlyArray<{ id: string; x: number; y: number }>;
  cottageWindows: ReadonlyArray<{ id: string; x: number; y: number }>;
  shallowBaths: readonly WorldPoint[];
  waterBodies: ReadonlyArray<{ id: string; x: number; y: number; rect: WorldRect }>;
  leafZones: readonly WorldRect[];
  wildflowerPatches: ReadonlyArray<{ id: string; x: number; y: number }>;
  fruitSpots: ReadonlyArray<{ id: string; x: number; y: number }>;
  nestSites: ReadonlyArray<{ id: string; x: number; y: number }>;
  climbStructures: ReadonlyArray<{
    id: string;
    label: string;
    start: WorldPoint;
    top: WorldPoint;
    exit: WorldPoint;
    heightPx: number;
  }>;
  hedgeCrossings: ReadonlyArray<{
    id: string;
    from: WorldPoint;
    to: WorldPoint;
  }>;
  microShelters: ReadonlyArray<{
    id: string;
    kind: 'rock' | 'deadwood' | 'bush' | 'hedge';
    x: number;
    y: number;
  }>;
  /** Hollows in compacted ground (paths, patio) where rain can collect (ME-050). */
  puddleHollows?: readonly PuddleHollow[];
}

/**
 * World bridge passed to micro events so they reuse real existing NPCs, food items,
 * colliders and habitat structures without duplicating entities or coupling to Phaser.
 */
export interface MicroEventWorldBridge {
  readonly habitats: MicroHabitatIndex;
  readonly solidColliders: readonly WorldRect[];
  readonly dog: StoryDogController | null;
  readonly coopPosition: WorldPoint;
  readonly coopRunBounds: WorldRect;
  readonly henRoostPoints: readonly WorldPoint[];

  getLivePrey(): readonly LivePreyRef[];
  isPreyAvailable(foodId: string): boolean;
  overridePreyPose(foodId: string, x: number, y: number, facing: Direction8, clip: string): void;
  clearPreyOverride(foodId: string): void;
  hidePreyTemporarily(foodId: string, seconds: number): void;

  isStoryEventRunning(): boolean;
  isCoopClosed(): boolean;
  isFoxAlertNearby(pos: WorldPoint, radius: number): boolean;

  getFallenApples(): readonly FallenAppleObject[];
  addFallenApple(apple: FallenAppleObject): boolean;
  wasBonusPreyConsumed(preyId: string): boolean;
  markBonusPreyConsumed(preyId: string): void;

  /** Where the zone's real fox predator is (null: none in this world). Ambient foxes keep their distance. */
  getRealFoxPosition?(): WorldPoint | null;
  /** The friendly water bowl on the terrace, if the world has one. */
  getWaterBowl?(): WorldPoint | null;
  /** Fresh water poured into the bowl: the hedgehog can drink from it again tonight (ME-058). */
  refillWaterBowl?(): boolean;
}

export interface MicroEventEvalContext {
  night: number;
  nightPhase: NightPhase;
  elapsedNightMinutes: number;
  weather: WeatherKind;
  playerPosition: WorldPoint;
  playerSpeedPxPerSec: number;
  playerZone: ZoneId;
  playerInCover: boolean;
  /** The hedgehog is rolled up (ME-031); absent in old callers. */
  playerCurled?: boolean;
  playerSniffing?: boolean;
  playerIdle?: boolean;
  gateLocked?: boolean;
  world: MicroEventWorldBridge;
  actors: EventActorController;
  /** Current wind (direction it blows to, strength 0..1); absent in old callers. */
  wind?: { dirX: number; dirY: number; strength: number };
}

export interface MicroEventBinding {
  anchor: WorldPoint;
  actorIds: string[];
  worldObjectId?: string;
  targetPoint?: WorldPoint;
  meta?: Record<string, unknown>;
}

export interface ConditionEvalResult {
  eligible: boolean;
  failedReasons: string[];
  binding?: MicroEventBinding;
}

export interface MicroEventTickOutput {
  sounds: MicroSoundEvent[];
  scents: MicroScentEmission[];
  visuals: MicroActorVisual[];
  waypoints: MicroWaypointDebug[];
  bonusPrey: MicroBonusPrey | null;
  done: boolean;
  aborted: boolean;
  worldChanged: boolean;
}

export interface MicroEventInstance {
  readonly definitionId: string;
  readonly ownerId: string;
  readonly actorIds: readonly string[];
  readonly anchor: WorldPoint;
  getPhase(): string;
  getElapsedSeconds(): number;
  start(ctx: MicroEventEvalContext): MicroEventTickOutput;
  update(dtSeconds: number, ctx: MicroEventEvalContext): MicroEventTickOutput;
  abort(reason: string, ctx: MicroEventEvalContext): void;
  cleanup(ctx: MicroEventEvalContext): void;
  onBonusPreyConsumed?(preyId: string): void;
}

export interface MicroEventDefinition {
  readonly id: string;
  readonly title: string;
  readonly category: EventCategory;
  /** Optional fine-grained technical classification (defaults from triggerMode). */
  readonly eventKind?: MicroEventKind;
  /** Optional rarity tier separate from biological eligibility (defaults to 'uncommon'). */
  readonly rarity?: EventRarity;
  readonly triggerMode: MicroEventTriggerMode;
  readonly species: readonly string[];
  readonly requiredWorldObjects: readonly string[];
  readonly seasons: readonly WeatherKind[];
  readonly timePhases: readonly NightPhase[];
  readonly weatherKinds: readonly WeatherKind[];
  readonly requiredHabitats: readonly HabitatTag[];
  readonly weight: number;
  readonly cooldownSeconds: number;
  readonly maxDurationSeconds: number;
  readonly repeatable: boolean;
  readonly maxPlayerDistancePx: number;
  readonly abortConditions: readonly string[];
  /** Optional behavior flags for QA & filtering (no deep inheritance needed). */
  readonly flags?: {
    interruptible?: boolean;
    playerReactive?: boolean;
    persistentEffect?: boolean;
    createsResource?: boolean;
    consumesResource?: boolean;
  };

  evaluateSpecific(ctx: MicroEventEvalContext, force?: boolean): ConditionEvalResult;
  createInstance(binding: MicroEventBinding, rng: () => number, ownerId: string): MicroEventInstance;
}

export interface MicroEventHistoryRecord {
  id: string;
  title: string;
  kind: MicroEventKind;
  rarity: EventRarity;
  outcome: string;
  completedAtSeconds: number;
  resourcesAffected: string[];
}

export interface MicroEventPersistenceData {
  fallenApples: FallenAppleObject[];
  consumedBonusPreyIds: string[];
  cooldownsRemaining: Record<string, number>;
}

export interface MicroEventDebugEntry {
  id: string;
  title: string;
  kind: MicroEventKind;
  rarity: EventRarity;
  triggerMode: MicroEventTriggerMode;
  lifecycle: MicroEventLifecycle;
  phase: string;
  cooldownRemaining: number;
  eligibleNow: boolean;
  failedReasons: string[];
  requiredHabitats: readonly HabitatTag[];
  actorIds: string[];
  anchor: WorldPoint | null;
  runCount: number;
  lastOutcome: string | null;
}

export interface MicroSchedulerConfig {
  selectionIntervalSeconds: number;
  reactiveIntervalSeconds: number;
  audioIntervalSeconds: number;
  minGapBetweenAmbientEventsSeconds: number;
  minGapBetweenAudioEventsSeconds: number;
  maxConcurrentNearEvents: number;
  maxConcurrentAudioEvents: number;
  seed: number;
}

export interface MicroEventDiagnosticsSnapshot {
  schedulerEnabled: boolean;
  seed: number;
  nextSelectionInSeconds: number;
  ambientGapRemainingSeconds: number;
  activeCount: number;
  activeAudioCount: number;
  registeredCount: number;
  disabledKinds: MicroEventKind[];
  rarityFilter: EventRarity | 'all';
  simulatedWeather: WeatherKind | null;
  simulatedPhase: NightPhase | null;
  localHabitatTags: HabitatTag[];
  entries: MicroEventDebugEntry[];
  history: MicroEventHistoryRecord[];
  activeWaypoints: MicroWaypointDebug[];
  activeActorIds: string[];
  activeScents: MicroScentEmission[];
  recentSounds: Array<MicroSoundEvent & { ttl: number }>;
}

/**
 * Pre-indexes all static garden habitat structures ONCE at world creation so micro-event
 * evaluation stays lightweight and smartphone-friendly (O(local items), never full-map scans).
 */
export const buildMicroHabitatIndex = (world: WorldDefinition): MicroHabitatIndex => atOnce(indexMicroHabitats(world));

/** The same with room for a pause after each step. */
export function* indexMicroHabitats(world: WorldDefinition): Generator<void, MicroHabitatIndex> {
  const appleTrees: Array<{ id: string; x: number; y: number }> = [];
  const allTrees: Array<{ id: string; x: number; y: number; isApple: boolean }> = [];
  const hedges: Array<{ id: string; x: number; y: number }> = [];
  const deadwoodSpots: Array<{ id: string; x: number; y: number }> = [];
  const cottageWindows: Array<{ id: string; x: number; y: number }> = [];
  const wildflowerPatches: Array<{ id: string; x: number; y: number }> = [];
  const microShelters: Array<{ id: string; kind: 'rock' | 'deadwood' | 'bush' | 'hedge'; x: number; y: number }> = [];
  const bushes: Array<{ id: string; x: number; y: number }> = [];

  for (const p of world.props) {
    if (p.kind === 'garden_tree') {
      const isApple = p.treeSpecies
        ? p.treeSpecies === 'apple' || p.treeSpecies === 'apple_grand'
        : (p.variant ?? 0) % 2 === 1;
      allTrees.push({ id: p.id, x: p.x, y: p.y, isApple });
      if (isApple) {
        appleTrees.push({ id: p.id, x: p.x, y: p.y });
      }
    } else if (p.kind === 'moss_rock') {
      microShelters.push({ id: p.id, kind: 'rock', x: p.x, y: p.y - 4 });
    } else if (p.kind === 'fallen_log_h' || p.kind === 'fallen_log_v' || p.kind === 'tree_stump') {
      microShelters.push({ id: p.id, kind: 'deadwood', x: p.x, y: p.y - 4 });
      deadwoodSpots.push({ id: p.id, x: p.x, y: p.y - 4 });
    } else if (p.kind === 'cover_bush') {
      microShelters.push({ id: p.id, kind: 'bush', x: p.x, y: p.y - 8 });
      bushes.push({ id: p.id, x: p.x, y: p.y - 8 });
    } else if (p.kind === 'hedge_block') {
      // Sample every 3rd living hedge block (interior + garden perimeter) so mobile queries stay compact!
      if (((p.tx ?? 0) + (p.ty ?? 0)) % 3 === 0) {
        hedges.push({ id: p.id, x: p.x, y: p.y - 8 });
      }
    } else if (p.kind === 'cottage_window') {
      cottageWindows.push({ id: p.id, x: p.x, y: p.y });
    } else if (p.kind === 'wildflower_patch' || p.kind === 'grass_tuft') {
      wildflowerPatches.push({ id: p.id, x: p.x, y: p.y });
    }
  }

  const lanterns = world.lightSources
    .filter((l) => l.kind === 'lantern')
    .map((l) => ({ id: l.id, x: l.x, y: l.y }));

  // Keep the entire splash inside the shallows, clear of stone walls and foreground hedges.
  const shallowBaths = world.waterBodies.flatMap(({ geometry: r, shores }) =>
    shores.filter(s => s.material === 'silt').map(({ side, geometry: bank }) => ({
      x: side === 'west' ? r.x + 14 : side === 'east' ? r.x + r.width - 14 : bank.x + bank.width / 2,
      y: side === 'north' ? r.y + 14 : side === 'south' ? r.y + r.height - 14 : bank.y + bank.height / 2
    }))
  );
  const waterBodies = world.waterBodies.map((wb) => ({
    id: wb.id,
    x: wb.geometry.x + wb.geometry.width / 2,
    y: wb.geometry.y + wb.geometry.height / 2,
    rect: wb.geometry
  }));

  const fruitSpots = world.inspectableSpots
    .filter((s) => s.kind === 'fallen_apples')
    .map((s) => ({ id: s.id, x: s.x, y: s.y }));

  const nestSites = world.shelters.map((s) => ({ id: s.id, x: s.x, y: s.y }));

  // Build real hedge/cover crossings between nearby dense cover bushes across an open strip (65..195 px)
  const hedgeCrossings: Array<{ id: string; from: WorldPoint; to: WorldPoint }> = [];
  const usedPairs = new Set<string>();
  for (let i = 0; i < bushes.length; i++) {
    yield;
    const a = bushes[i]!;
    let best: { b: (typeof bushes)[number]; d: number } | null = null;
    for (let j = i + 1; j < bushes.length; j++) {
      const b = bushes[j]!;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d >= 72 && d <= 200 && (!best || d < best.d)) {
        best = { b, d };
      }
    }
    if (best) {
      const key = `${a.id}:${best.b.id}`;
      if (!usedPairs.has(key)) {
        usedPairs.add(key);
        hedgeCrossings.push({
          id: `cross_${a.id}_${best.b.id}`,
          from: { x: a.x, y: a.y },
          to: { x: best.b.x, y: best.b.y }
        });
      }
    }
  }

  // Build climbable vertical structures from real world stone walls / terrace masonry / escape tree
  const climbStructures: Array<{
    id: string;
    label: string;
    start: WorldPoint;
    top: WorldPoint;
    exit: WorldPoint;
    heightPx: number;
  }> = [];

  for (const barrier of world.barriers) {
    if (barrier.type === 'concrete' || barrier.type === 'dry-stone') {
      const g = barrier.geometry;
      const midX = g.x + g.width / 2;
      const midY = g.y + g.height / 2;
      if (barrier.axis === 'x') {
        climbStructures.push({
          id: `climb_${barrier.id}`,
          label: barrier.label,
          start: { x: g.x - 28, y: midY },
          top: { x: midX, y: Math.max(g.y + 12, midY - 22) },
          exit: { x: g.x + g.width + 44, y: Math.max(g.y + 12, midY - 28) },
          heightPx: 26
        });
      } else {
        climbStructures.push({
          id: `climb_${barrier.id}`,
          label: barrier.label,
          start: { x: midX - 24, y: g.y + g.height + 24 },
          top: { x: midX, y: g.y + 4 },
          exit: { x: midX + 54, y: g.y - 24 },
          heightPx: 24
        });
      }
    }
  }

  // Also include the backyard escape tree in Zone 3 for nocturnal marten climbing!
  const esc = world.martenCoopEvent.waypoints.martenEscapePoint;
  climbStructures.push({
    id: 'climb_suburb_tree',
    label: 'Hofbaum (Obstanger)',
    start: { x: esc.x + 48, y: esc.y + 12 },
    top: { x: esc.x, y: esc.y },
    exit: { x: esc.x - 10, y: esc.y - 16 },
    heightPx: 54
  });

  // Check room for the whole sprite once, away from water, structures and the outer hedge.
  // The journey is full of obstacles, so each place only looks at those in its own strip of the world.
  const strip = 256, widestMargin = 23;
  const obstacles: WorldRect[][] = [];
  for (const r of [...world.solidColliders, ...world.barriers.map(b => b.geometry), ...waterBodies.map(w => w.rect)]) {
    const last = Math.floor((r.x + r.width + widestMargin) / strip);
    for (let i = Math.max(0, Math.floor((r.x - widestMargin) / strip)); i <= last; i++) (obstacles[i] ??= []).push(r);
  }
  const clear = (p: WorldPoint, margin: number) =>
    p.x > 2 * world.tileSize && p.x < (world.tilesX - 2) * world.tileSize &&
    p.y > 2 * world.tileSize && p.y < (world.tilesY - 2) * world.tileSize &&
    !obstacles[Math.floor(p.x / strip)]?.some(r => p.x > r.x - margin && p.x < r.x + r.width + margin &&
      p.y > r.y - 14 && p.y < r.y + r.height + 14);
  yield;
  // Check a corridor wide enough for all bends, including the tail, once per world.
  const slowWormTrails = [
    ...world.leafZones.map(r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })),
    ...deadwoodSpots.map(p => ({ x: p.x, y: p.y + 24 })),
    ...world.props.filter(p => p.kind === 'compost_heap').map(p => ({ x: p.x, y: p.y + 18 }))
  ].flatMap(exit => [-1, 1].map(direction => ({ ...exit, direction }))).filter(p => {
    for (let i = 0; i <= 100; i += 5) {
      if (!clear({ x: p.x - i * p.direction, y: p.y }, 6)) return false;
    }
    return true;
  });
  yield;
  const anointSpots = [
    ...world.leafZones.map(r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })),
    ...hedges.flatMap(h => [{ x: h.x - 32, y: h.y }, { x: h.x + 32, y: h.y }])
  ].filter(p => clear(p, 14));
  const branchLandings = allTrees.flatMap(tree => [24, -24, 0].map(dx =>
    ({ x: tree.x + dx, y: tree.y + 32, treeX: tree.x }))).filter(p => clear(p, widestMargin));
  yield;
  const road = world.zones.find(zone => zone.id === 'village_road')?.bounds;
  return {
    anointSpots, branchLandings, slowWormTrails,
    balsam: world.props.filter(p => p.kind === 'balsam'),
    compost: world.props.filter(p => p.kind === 'compost_heap'),
    cycleLane: road ? { x: road.x + road.width - 64, top: road.y - 50, bottom: road.y + road.height + 70 } : null,
    appleTrees,
    allTrees,
    lanterns,
    hedges,
    deadwoodSpots,
    cottageWindows,
    waterBodies,
    shallowBaths,
    leafZones: world.leafZones,
    wildflowerPatches,
    fruitSpots,
    nestSites,
    climbStructures,
    hedgeCrossings,
    microShelters,
    puddleHollows: findPuddleHollows(world)
  };
}

/**
 * Derives active ecological habitat tags around a world point directly from existing world data
 * (no second independent habitat database!). Used for habitat-driven diversity & QA visualization.
 */
export function computeLocalHabitatTags(
  habitats: MicroHabitatIndex,
  fallenApples: readonly FallenAppleObject[],
  coopPos: WorldPoint,
  dogHome: WorldPoint | null,
  pos: WorldPoint,
  radius = 260
): HabitatTag[] {
  const tags = new Set<HabitatTag>();
  const near = (pt: WorldPoint): boolean => Math.hypot(pt.x - pos.x, pt.y - pos.y) <= radius;

  if (habitats.compost.some(near)) tags.add('compost');
  if (habitats.deadwoodSpots.some(near)) tags.add('deadwood');
  if (habitats.hedges.some(near) || habitats.hedgeCrossings.some((c) => near(c.from) || near(c.to))) {
    tags.add('hedge');
    tags.add('denseVegetation');
  }
  if (habitats.microShelters.some((s) => s.kind === 'bush' && near(s))) {
    tags.add('denseVegetation');
  }
  if (habitats.wildflowerPatches.some(near)) tags.add('tallGrass');
  if (habitats.appleTrees.some(near)) {
    tags.add('orchard');
    tags.add('apple_tree');
  }
  if (habitats.fruitSpots.some(near) || fallenApples.some(near)) tags.add('fruitResource');
  if (habitats.lanterns.some(near)) {
    tags.add('artificialLight');
    tags.add('lantern');
  }
  if (habitats.climbStructures.some((s) => near(s.top))) {
    tags.add('stoneWall');
    tags.add('stone_wall');
  }
  if (habitats.waterBodies.some(near)) tags.add('waterBody');
  if (habitats.nestSites.some(near)) {
    tags.add('nestSite');
    tags.add('animalShelter');
  }
  if (
    habitats.leafZones.some(
      (r) =>
        pos.x >= r.x - radius * 0.5 &&
        pos.x <= r.x + r.width + radius * 0.5 &&
        pos.y >= r.y - radius * 0.5 &&
        pos.y <= r.y + r.height + radius * 0.5
    )
  ) {
    tags.add('leafLitter');
    tags.add('leaf_litter');
    tags.add('moistSoil');
  }
  if (near(coopPos)) {
    tags.add('chicken_coop');
    tags.add('bareSoil');
  }
  if (dogHome && near(dogHome)) tags.add('dog_yard');

  return Array.from(tags);
}

export function resolveEventKind(def: MicroEventDefinition): MicroEventKind {
  if (def.eventKind) return def.eventKind;
  if (def.triggerMode === 'audioOnly') return 'audioOnly';
  if (def.triggerMode === 'reactive') return 'reactive';
  return 'ambient';
}

export function resolveEventRarity(def: MicroEventDefinition): EventRarity {
  return def.rarity ?? 'uncommon';
}

/** Half-width of the habitat window the scheduler evaluates around the hedgehog. */
const LOCAL_WINDOW_PX = 1400;
/** How far the hedgehog may wander from the window centre before it is rebuilt. */
const LOCAL_WINDOW_DRIFT_PX = 350;
/** How long before choosing an ambient scene the look around for places begins, and how many are looked at per tick. */
const LOOK_AHEAD_SECONDS = 1;
const LOOKS_PER_TICK = 2;

/**
 * The world is a long journey; no micro event reaches further than ~600 px from the hedgehog.
 * Evaluating against a window keeps every per-event scan proportional to local density, not
 * to the length of the world. Small or world-wide lists (water, puddle hollows, nests) stay whole.
 */
export function windowHabitats(h: MicroHabitatIndex, x0: number, x1: number): MicroHabitatIndex {
  const inX = <T extends { x: number }>(list: readonly T[]): T[] => list.filter(p => p.x >= x0 && p.x <= x1);
  return {
    ...h,
    slowWormTrails: inX(h.slowWormTrails),
    anointSpots: inX(h.anointSpots),
    branchLandings: inX(h.branchLandings),
    appleTrees: inX(h.appleTrees),
    allTrees: inX(h.allTrees),
    hedges: inX(h.hedges),
    deadwoodSpots: inX(h.deadwoodSpots),
    cottageWindows: inX(h.cottageWindows),
    leafZones: h.leafZones.filter(r => r.x <= x1 && r.x + r.width >= x0),
    wildflowerPatches: inX(h.wildflowerPatches),
    fruitSpots: inX(h.fruitSpots),
    climbStructures: h.climbStructures.filter(c => c.start.x >= x0 && c.start.x <= x1),
    hedgeCrossings: h.hedgeCrossings.filter(c => c.from.x >= x0 && c.from.x <= x1),
    microShelters: inX(h.microShelters)
  };
}

/**
 * Evaluates shared trigger prerequisites (time phase, weather/season, distance, cooldown)
 * plus event-specific habitat & NPC availability, returning clear German QA failure reasons.
 */
export class EventConditionEvaluator {
  public evaluate(
    def: MicroEventDefinition,
    ctx: MicroEventEvalContext,
    cooldownRemaining: number,
    isRunning: boolean,
    force = false
  ): ConditionEvalResult {
    const failedReasons: string[] = [];

    if (isRunning) {
      failedReasons.push('Läuft bereits');
    }
    if (!force && cooldownRemaining > 0) {
      failedReasons.push(`Cooldown (${Math.ceil(cooldownRemaining)}s)`);
    }
    if (!force && def.timePhases.length > 0 && !def.timePhases.includes(ctx.nightPhase)) {
      failedReasons.push(`Tageszeit (${ctx.nightPhase} unpassend)`);
    }
    if (!force && def.weatherKinds.length > 0 && !def.weatherKinds.includes(ctx.weather)) {
      failedReasons.push(`Wetter (${ctx.weather} unpassend)`);
    }

    const specific = def.evaluateSpecific(ctx, force);
    if (!specific.eligible) {
      failedReasons.push(...specific.failedReasons);
    }

    if (specific.binding && !force) {
      const dist = Math.hypot(
        specific.binding.anchor.x - ctx.playerPosition.x,
        specific.binding.anchor.y - ctx.playerPosition.y
      );
      if (dist > def.maxPlayerDistancePx) {
        failedReasons.push(`Zu weit (${Math.round(dist)}>${def.maxPlayerDistancePx}px)`);
      }

      const priority: ActorPriority =
        def.triggerMode === 'reactive'
          ? ACTOR_PRIORITY.REACTIVE_MICRO
          : ACTOR_PRIORITY.AMBIENT_MICRO;
      for (const actorId of specific.binding.actorIds) {
        if (!ctx.actors.canReserve(actorId, `micro:${def.id}`, priority)) {
          failedReasons.push(`Akteur belegt (${actorId})`);
        }
      }
    }

    return {
      eligible: failedReasons.length === 0 && Boolean(specific.binding),
      failedReasons,
      binding: specific.binding
    };
  }
}

export class MicroEventRegistry {
  private readonly definitions = new Map<string, MicroEventDefinition>();

  public register(def: MicroEventDefinition): void {
    this.definitions.set(def.id, def);
  }

  public get(id: string): MicroEventDefinition | undefined {
    return this.definitions.get(id);
  }

  public getAll(): MicroEventDefinition[] {
    return Array.from(this.definitions.values());
  }
}

interface ActiveSlot {
  def: MicroEventDefinition;
  instance: MicroEventInstance;
  lifecycle: MicroEventLifecycle;
  visuals: MicroActorVisual[];
  waypoints: MicroWaypointDebug[];
  bonusPrey: MicroBonusPrey | null;
}

export interface MicroSchedulerTickResult {
  sounds: MicroSoundEvent[];
  scents: MicroScentEmission[];
  visuals: MicroActorVisual[];
  bonusPreys: MicroBonusPrey[];
  worldChanged: boolean;
  startedIds: string[];
  completedIds: string[];
}

/**
 * Resource-friendly scheduler for repeatable ambient & reactive Micro Events:
 * - Polls ambient candidates on a 5–10s cadence (never full scans every frame!)
 * - Spaces noticeable ambient events naturally (45–120s default target)
 * - Evaluates reactive micro events on a crisp 0.25s proximity tick independently
 * - Applies anti-repetition weighting & deterministic seeded PRNG for QA
 */
export class MicroEventScheduler {
  private readonly registry: MicroEventRegistry;
  private readonly evaluator = new EventConditionEvaluator();
  private readonly actors: EventActorController;
  private readonly cfg: MicroSchedulerConfig;

  private rng: () => number;
  private seed: number;
  private enabled = true;
  private clockSeconds = 0;
  private selectionTimer = 2.0; // First ambient check soon after entering a rich habitat
  private reactiveTimer = 0;
  private audioTimer = 4.0;
  private ambientGapRemaining = 12; // Gentle initial warm-up before first ambient event
  private audioGapRemaining = 6;

  private readonly active = new Map<string, ActiveSlot>();
  private readonly cooldowns = new Map<string, number>();
  private readonly runCounts = new Map<string, number>();
  private readonly lastOutcomes = new Map<string, string>();
  private readonly lastRunHistory: string[] = [];
  private readonly historyLog: MicroEventHistoryRecord[] = [];
  private readonly disabledKinds = new Set<MicroEventKind>();
  private rarityFilter: EventRarity | 'all' = 'all';
  private simulatedWeather: WeatherKind | null = null;
  private simulatedPhase: NightPhase | null = null;
  private readonly activeScents: MicroScentEmission[] = [];
  private readonly recentSounds: Array<MicroSoundEvent & { ttl: number }> = [];
  private readonly lastEvalCache = new Map<string, ConditionEvalResult>();
  private nextInstanceSerial = 1;

  constructor(
    registry: MicroEventRegistry,
    actors: EventActorController,
    config: Partial<MicroSchedulerConfig> = {}
  ) {
    this.registry = registry;
    this.actors = actors;
    this.cfg = {
      selectionIntervalSeconds: config.selectionIntervalSeconds ?? 4.5,
      reactiveIntervalSeconds: config.reactiveIntervalSeconds ?? 0.25,
      audioIntervalSeconds: config.audioIntervalSeconds ?? 9.0,
      minGapBetweenAmbientEventsSeconds: config.minGapBetweenAmbientEventsSeconds ?? 20,
      minGapBetweenAudioEventsSeconds: config.minGapBetweenAudioEventsSeconds ?? 16,
      maxConcurrentNearEvents: config.maxConcurrentNearEvents ?? 2,
      maxConcurrentAudioEvents: config.maxConcurrentAudioEvents ?? 1,
      seed: config.seed ?? 0x16e10077
    };
    this.seed = this.cfg.seed;
    this.rng = createSeededRng(this.seed);
  }

  public toggleKindDisabled(kind: MicroEventKind): boolean {
    if (this.disabledKinds.has(kind)) {
      this.disabledKinds.delete(kind);
      return false;
    }
    this.disabledKinds.add(kind);
    return true;
  }

  public isKindDisabled(kind: MicroEventKind): boolean {
    return this.disabledKinds.has(kind);
  }

  public setRarityFilter(rarity: EventRarity | 'all'): void {
    this.rarityFilter = rarity;
  }

  public getRarityFilter(): EventRarity | 'all' {
    return this.rarityFilter;
  }

  /** Runtime QA condition simulation — never written to player save data! */
  public setSimulatedConditions(opts: { weather?: WeatherKind | null; nightPhase?: NightPhase | null }): void {
    if (opts.weather !== undefined) this.simulatedWeather = opts.weather;
    if (opts.nightPhase !== undefined) this.simulatedPhase = opts.nightPhase;
  }

  public getSimulatedConditions(): { weather: WeatherKind | null; nightPhase: NightPhase | null } {
    return { weather: this.simulatedWeather, nightPhase: this.simulatedPhase };
  }

  public getHistory(): readonly MicroEventHistoryRecord[] {
    return this.historyLog;
  }

  /** Ambient scenes that found no place when last looked at, and how far that look has come. */
  private readonly hopeless = new Set<string>();
  private lookedAt = 0;
  private nearWindow: { source: MicroEventWorldBridge; habitats: MicroHabitatIndex; colliders: readonly WorldRect[]; centre: number; world: MicroEventWorldBridge } | null = null;

  /** Narrows the world bridge to the stretch of journey around the hedgehog (see windowHabitats). */
  private nearContext(ctx: MicroEventEvalContext): MicroEventEvalContext {
    const px = ctx.playerPosition.x;
    let w = this.nearWindow;
    if (!w || w.source !== ctx.world || w.habitats !== ctx.world.habitats || w.colliders !== ctx.world.solidColliders || Math.abs(px - w.centre) > LOCAL_WINDOW_DRIFT_PX) {
      const x0 = px - LOCAL_WINDOW_PX;
      const x1 = px + LOCAL_WINDOW_PX;
      // The window inherits every bridge method; only the two spatial lists are narrowed.
      const world: MicroEventWorldBridge = Object.create(ctx.world, {
        habitats: { value: windowHabitats(ctx.world.habitats, x0, x1) },
        solidColliders: { value: ctx.world.solidColliders.filter(r => r.x <= x1 && r.x + r.width >= x0) }
      });
      w = this.nearWindow = { source: ctx.world, habitats: ctx.world.habitats, colliders: ctx.world.solidColliders, centre: px, world };
    }
    return { ...ctx, world: w.world };
  }

  /**
   * Looking for a place for every scene at once takes a phone longer than a picture lasts. So a few at a time
   * are looked at shortly before one is chosen, and only those with a chance are looked at again then.
   */
  private lookAhead(ctx: MicroEventEvalContext): void {
    const all = this.registry.getAll();
    for (let looks = 0; looks < LOOKS_PER_TICK && this.lookedAt < all.length; this.lookedAt++) {
      const def = all[this.lookedAt]!;
      if (def.triggerMode !== 'ambient') continue;
      looks++;
      if (!this.check(def, ctx)) this.hopeless.add(def.id);
    }
  }

  /** Where a scene could start right now, if at all. Whatever rules it out at a glance saves the look around the garden. */
  private check(def: MicroEventDefinition, ctx: MicroEventEvalContext): MicroEventBinding | null {
    const { timePhases, weatherKinds } = def;
    if (this.active.has(def.id) || (this.cooldowns.get(def.id) ?? 0) > 0 ||
      (timePhases.length > 0 && !timePhases.includes(ctx.nightPhase)) ||
      (weatherKinds.length > 0 && !weatherKinds.includes(ctx.weather))) {
      this.lastEvalCache.delete(def.id);
      return null;
    }
    const ev = this.evaluator.evaluate(def, ctx, 0, false, false);
    this.lastEvalCache.set(def.id, ev);
    return ev.eligible ? ev.binding ?? null : null;
  }

  private applySimulatedContext(ctx: MicroEventEvalContext): MicroEventEvalContext {
    if (!this.simulatedWeather && !this.simulatedPhase) return ctx;
    return {
      ...ctx,
      weather: this.simulatedWeather ?? ctx.weather,
      nightPhase: this.simulatedPhase ?? ctx.nightPhase
    };
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setSeed(seed: number): void {
    this.seed = seed >>> 0;
    this.rng = createSeededRng(this.seed);
  }

  public getSeed(): number {
    return this.seed;
  }

  public getActiveBonusPreys(): MicroBonusPrey[] {
    const out: MicroBonusPrey[] = [];
    for (const slot of this.active.values()) {
      if (slot.bonusPrey && slot.bonusPrey.available && !slot.bonusPrey.consumed) {
        out.push(slot.bonusPrey);
      }
    }
    return out;
  }

  public consumeBonusPrey(preyId: string, world: MicroEventWorldBridge): MicroBonusPrey | null {
    if (world.wasBonusPreyConsumed(preyId)) return null;
    for (const slot of this.active.values()) {
      if (slot.bonusPrey && slot.bonusPrey.id === preyId && slot.bonusPrey.available && !slot.bonusPrey.consumed) {
        slot.bonusPrey.consumed = true;
        slot.bonusPrey.available = false;
        world.markBonusPreyConsumed(preyId);
        slot.instance.onBonusPreyConsumed?.(preyId);
        return { ...slot.bonusPrey };
      }
    }
    return null;
  }

  public getActiveScents(): readonly MicroScentEmission[] {
    return this.activeScents;
  }

  public update(deltaSeconds: number, rawCtx: MicroEventEvalContext): MicroSchedulerTickResult {
    const dt = Math.min(0.1, Math.max(0, deltaSeconds));
    this.clockSeconds += dt;
    const fullCtx = this.applySimulatedContext(rawCtx);
    const ctx = this.nearContext(fullCtx);
    const sounds: MicroSoundEvent[] = [];
    const newScents: MicroScentEmission[] = [];
    const startedIds: string[] = [];
    const completedIds: string[] = [];
    let worldChanged = false;

    // 1. Decay cooldowns, ambient/audio gaps, scent trails & debug sound markers
    for (const [id, rem] of this.cooldowns.entries()) {
      const next = rem - dt;
      if (next <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, next);
    }
    if (this.ambientGapRemaining > 0) {
      this.ambientGapRemaining = Math.max(0, this.ambientGapRemaining - dt);
    }
    if (this.audioGapRemaining > 0) {
      this.audioGapRemaining = Math.max(0, this.audioGapRemaining - dt);
    }
    for (let i = this.activeScents.length - 1; i >= 0; i--) {
      this.activeScents[i]!.ttlSeconds -= dt;
      if (this.activeScents[i]!.ttlSeconds <= 0) {
        this.activeScents.splice(i, 1);
      }
    }
    for (let i = this.recentSounds.length - 1; i >= 0; i--) {
      this.recentSounds[i]!.ttl -= dt;
      if (this.recentSounds[i]!.ttl <= 0) {
        this.recentSounds.splice(i, 1);
      }
    }

    // 2. Tick currently running micro events & enforce maxDuration safety net
    for (const [id, slot] of Array.from(this.active.entries())) {
      const tick = slot.instance.update(dt, fullCtx);
      slot.visuals = tick.visuals;
      slot.waypoints = tick.waypoints;
      slot.bonusPrey = tick.bonusPrey;
      if (tick.sounds.length > 0) {
        sounds.push(...tick.sounds);
        for (const s of tick.sounds) {
          this.recentSounds.push({ ...s, ttl: 1.5 });
        }
      }
      if (tick.scents.length > 0) {
        for (const sc of tick.scents) {
          this.upsertScent(sc);
          newScents.push(sc);
        }
      }
      if (tick.worldChanged) {
        worldChanged = true;
      }

      const timedOut = slot.instance.getElapsedSeconds() >= slot.def.maxDurationSeconds;
      if (tick.done || tick.aborted || timedOut) {
        const outcome = timedOut && !tick.done && !tick.aborted
          ? 'timeout'
          : tick.aborted
            ? 'aborted'
            : slot.instance.getPhase() || 'completed';
        if (timedOut && !tick.done && !tick.aborted) {
          slot.instance.abort('timeout', fullCtx);
        }
        slot.lifecycle = 'CLEANUP';
        slot.instance.cleanup(fullCtx);
        this.actors.releaseOwner(slot.instance.ownerId);
        this.active.delete(id);
        this.cooldowns.set(id, slot.def.cooldownSeconds);
        this.recordHistory(slot.def, outcome, tick.worldChanged ? ['world_resource'] : []);
        completedIds.push(id);
      }
    }

    // 3. Evaluate reactive micro events (0.25s cadence, independent of ambient spacing!)
    if (this.enabled) {
      this.reactiveTimer -= dt;
      if (this.reactiveTimer <= 0) {
        this.reactiveTimer = this.cfg.reactiveIntervalSeconds;
        for (const def of this.registry.getAll()) {
          if (def.triggerMode !== 'reactive') continue;
          if (!this.passesQaFilters(def)) continue;
          if (this.active.size >= this.cfg.maxConcurrentNearEvents + 2) break;
          const binding = this.check(def, ctx);
          if (binding) {
            const started = this.launchSlot(def, binding, ctx, sounds, newScents);
            if (started) {
              startedIds.push(def.id);
              if (started.worldChanged) worldChanged = true;
            }
          }
        }
      }

      // 4. Evaluate ambient micro events on lightweight 5–10s interval!
      this.selectionTimer -= dt;
      if (this.selectionTimer <= LOOK_AHEAD_SECONDS && this.ambientGapRemaining <= this.selectionTimer) this.lookAhead(ctx);
      if (this.selectionTimer <= 0) {
        this.selectionTimer = this.cfg.selectionIntervalSeconds;
        const activeAmbientCount = Array.from(this.active.values()).filter(
          (s) => s.def.triggerMode === 'ambient'
        ).length;

        const mayStart = this.ambientGapRemaining <= 0 && activeAmbientCount < this.cfg.maxConcurrentNearEvents;
        const candidates: Array<{ def: MicroEventDefinition; binding: MicroEventBinding; weight: number }> = [];
        for (const def of mayStart ? this.registry.getAll() : []) {
          if (def.triggerMode !== 'ambient' || this.hopeless.has(def.id)) continue;
          if (!this.passesQaFilters(def)) continue;
          const binding = this.check(def, ctx);
          if (binding) {
            const rarityMul = RARITY_WEIGHT_MULTIPLIER[resolveEventRarity(def)];
            const recentIdx = this.lastRunHistory.lastIndexOf(def.id);
            const recencyPenalty =
              recentIdx === -1
                ? 1
                : recentIdx >= this.lastRunHistory.length - 1
                  ? 0.25
                  : recentIdx >= this.lastRunHistory.length - 3
                    ? 0.55
                    : 0.85;
            candidates.push({
              def,
              binding,
              weight: Math.max(0.04, def.weight * rarityMul * recencyPenalty)
            });
          }
        }
        this.hopeless.clear();
        this.lookedAt = 0;

        if (candidates.length > 0) {
          const picked = this.weightedPick(candidates);
          if (picked) {
            const started = this.launchSlot(picked.def, picked.binding, ctx, sounds, newScents);
            if (started) {
              startedIds.push(picked.def.id);
              if (started.worldChanged) worldChanged = true;
              const jitter = 0.85 + this.rng() * 0.55;
              this.ambientGapRemaining = this.cfg.minGapBetweenAmbientEventsSeconds * jitter;
            }
          }
        }
      }

      // 5. Evaluate audio-only atmospheric micro events independently on a sparse 11s cadence!
      this.audioTimer -= dt;
      if (this.audioTimer <= 0) {
        this.audioTimer = this.cfg.audioIntervalSeconds;
        const activeAudioCount = Array.from(this.active.values()).filter(
          (s) => s.def.triggerMode === 'audioOnly'
        ).length;

        if (this.audioGapRemaining <= 0 && activeAudioCount < this.cfg.maxConcurrentAudioEvents) {
          const audioCandidates: Array<{ def: MicroEventDefinition; binding: MicroEventBinding; weight: number }> = [];
          for (const def of this.registry.getAll()) {
            if (def.triggerMode !== 'audioOnly') continue;
            if (!this.passesQaFilters(def)) continue;
            const binding = this.check(def, ctx);
            if (binding) {
              const rarityMul = RARITY_WEIGHT_MULTIPLIER[resolveEventRarity(def)];
              const recentIdx = this.lastRunHistory.lastIndexOf(def.id);
              const recencyPenalty = recentIdx === -1 ? 1 : recentIdx >= this.lastRunHistory.length - 2 ? 0.2 : 0.7;
              audioCandidates.push({
                def,
                binding,
                weight: Math.max(0.05, def.weight * rarityMul * recencyPenalty)
              });
            }
          }
          if (audioCandidates.length > 0) {
            const picked = this.weightedPick(audioCandidates);
            if (picked) {
              const started = this.launchSlot(picked.def, picked.binding, ctx, sounds, newScents);
              if (started) {
                startedIds.push(picked.def.id);
                this.audioGapRemaining = this.cfg.minGapBetweenAudioEventsSeconds * (0.8 + this.rng() * 0.6);
              }
            }
          }
        }
      }
    }

    // Limit simultaneous emitted sounds per tick to keep smartphone audio crisp & non-spammy
    const cappedSounds = sounds.length > 3 ? sounds.slice(0, 3) : sounds;

    const visuals: MicroActorVisual[] = [];
    const bonusPreys: MicroBonusPrey[] = [];
    for (const slot of this.active.values()) {
      visuals.push(...slot.visuals);
      if (slot.bonusPrey && slot.bonusPrey.available && !slot.bonusPrey.consumed) {
        bonusPreys.push(slot.bonusPrey);
      }
    }

    // A settled leaf outlives the falling animation, including across saves and interrupted trips.
    for (const p of ctx.world.habitats.branchLandings) {
      if (Math.abs(p.x - ctx.playerPosition.x) > 540 || Math.abs(p.y - ctx.playerPosition.y) > 420) continue;
      const flag = leafFlag(ctx.night, p);
      if (!ctx.world.wasBonusPreyConsumed(flag) || ctx.world.wasBonusPreyConsumed(flag + '_taken')) continue;
      visuals.push({ id: flag, kind: 'autumn_leaf', x: p.x, y: p.y, facing: 's', clip: 'leaf',
        alpha: 1, liftPx: 0, extra: { tintVariant: leafTint(p) } });
    }

    return {
      sounds: cappedSounds,
      scents: newScents,
      visuals,
      bonusPreys,
      worldChanged,
      startedIds,
      completedIds
    };
  }

  /** QA / Test hook: manually start a registered Micro Event cleanly. */
  public forceStart(
    eventId: string,
    ctx: MicroEventEvalContext
  ): { started: boolean; reason?: string; sounds?: MicroSoundEvent[] } {
    const def = this.registry.get(eventId);
    if (!def) return { started: false, reason: 'Unbekannte Event-ID' };
    if (this.active.has(eventId)) {
      this.abortEvent(eventId, 'qa_restart', ctx);
    }

    const ev = this.evaluator.evaluate(def, ctx, 0, false, true);
    this.lastEvalCache.set(def.id, ev);
    if (!ev.binding) {
      return {
        started: false,
        reason: ev.failedReasons.join(', ') || 'Kein geeignetes Weltobjekt gefunden'
      };
    }

    const sounds: MicroSoundEvent[] = [];
    const scents: MicroScentEmission[] = [];
    const launched = this.launchSlot(def, ev.binding, ctx, sounds, scents, true);
    if (!launched) {
      return { started: false, reason: 'Akteur durch höher priorisiertes Event belegt' };
    }
    return { started: true, sounds };
  }

  public abortEvent(eventId: string, reason: string, ctx: MicroEventEvalContext): boolean {
    const slot = this.active.get(eventId);
    if (!slot) return false;
    slot.lifecycle = 'ABORTED';
    slot.instance.abort(reason, ctx);
    slot.instance.cleanup(ctx);
    this.actors.releaseOwner(slot.instance.ownerId);
    this.active.delete(eventId);
    return true;
  }

  public abortAll(reason: string, ctx: MicroEventEvalContext): void {
    for (const id of Array.from(this.active.keys())) {
      this.abortEvent(id, reason, ctx);
    }
    this.activeScents.length = 0;
  }

  public resetCooldowns(eventId?: string): void {
    if (eventId) {
      this.cooldowns.delete(eventId);
    } else {
      this.cooldowns.clear();
      this.ambientGapRemaining = 0;
      this.audioGapRemaining = 0;
      this.selectionTimer = 0.2;
      this.audioTimer = 0.2;
    }
  }

  public getCooldownRemaining(eventId: string): number {
    return this.cooldowns.get(eventId) ?? 0;
  }

  public isRunning(eventId: string): boolean {
    return this.active.has(eventId);
  }

  public getDiagnostics(rawCtx: MicroEventEvalContext): MicroEventDiagnosticsSnapshot {
    const ctx = this.applySimulatedContext(rawCtx);
    const entries: MicroEventDebugEntry[] = [];
    const activeWaypoints: MicroWaypointDebug[] = [];
    const activeActorIds: string[] = [];

    for (const def of this.registry.getAll()) {
      const kind = resolveEventKind(def);
      const rarity = resolveEventRarity(def);
      const slot = this.active.get(def.id);
      const cd = this.cooldowns.get(def.id) ?? 0;
      const evalRes =
        this.lastEvalCache.get(def.id) ?? this.evaluator.evaluate(def, ctx, cd, Boolean(slot), false);

      let lifecycle: MicroEventLifecycle = 'IDLE';
      if (slot) lifecycle = slot.lifecycle;
      else if (cd > 0) lifecycle = 'COOLDOWN';
      else if (evalRes.eligible) lifecycle = 'ELIGIBLE';

      entries.push({
        id: def.id,
        title: def.title,
        kind,
        rarity,
        triggerMode: def.triggerMode,
        lifecycle,
        phase: slot ? slot.instance.getPhase() : lifecycle,
        cooldownRemaining: Math.ceil(cd),
        eligibleNow: evalRes.eligible && this.passesQaFilters(def),
        failedReasons: this.disabledKinds.has(kind)
          ? [`Kategorie deaktiviert (${kind})`, ...evalRes.failedReasons]
          : evalRes.failedReasons,
        requiredHabitats: def.requiredHabitats,
        actorIds: slot ? [...slot.instance.actorIds] : evalRes.binding?.actorIds ?? [],
        anchor: slot ? slot.instance.anchor : evalRes.binding?.anchor ?? null,
        runCount: this.runCounts.get(def.id) ?? 0,
        lastOutcome: this.lastOutcomes.get(def.id) ?? null
      });

      if (slot) {
        activeWaypoints.push(...slot.waypoints);
        activeActorIds.push(...slot.instance.actorIds);
      }
    }

    const activeAudioCount = Array.from(this.active.values()).filter(
      (s) => s.def.triggerMode === 'audioOnly'
    ).length;

    const localHabitatTags = computeLocalHabitatTags(
      ctx.world.habitats,
      ctx.world.getFallenApples(),
      ctx.world.coopPosition,
      ctx.world.dog ? ctx.world.dog.getHomePosition() : null,
      ctx.playerPosition
    );

    return {
      schedulerEnabled: this.enabled,
      seed: this.seed,
      nextSelectionInSeconds: Math.max(0, Math.round(this.selectionTimer * 10) / 10),
      ambientGapRemainingSeconds: Math.max(0, Math.round(this.ambientGapRemaining)),
      activeCount: this.active.size,
      activeAudioCount,
      registeredCount: entries.length,
      disabledKinds: Array.from(this.disabledKinds),
      rarityFilter: this.rarityFilter,
      simulatedWeather: this.simulatedWeather,
      simulatedPhase: this.simulatedPhase,
      localHabitatTags,
      entries,
      history: [...this.historyLog],
      activeWaypoints,
      activeActorIds,
      activeScents: [...this.activeScents],
      recentSounds: [...this.recentSounds]
    };
  }

  public refreshEvaluationsForDebug(rawCtx: MicroEventEvalContext): void {
    const ctx = this.applySimulatedContext(rawCtx);
    for (const def of this.registry.getAll()) {
      const ev = this.evaluator.evaluate(
        def,
        ctx,
        this.cooldowns.get(def.id) ?? 0,
        this.active.has(def.id),
        false
      );
      this.lastEvalCache.set(def.id, ev);
    }
  }

  private passesQaFilters(def: MicroEventDefinition): boolean {
    if (this.disabledKinds.has(resolveEventKind(def))) return false;
    if (this.rarityFilter !== 'all' && resolveEventRarity(def) !== this.rarityFilter) return false;
    return true;
  }

  private recordHistory(
    def: MicroEventDefinition,
    outcome: string,
    resourcesAffected: string[]
  ): void {
    this.lastOutcomes.set(def.id, outcome);
    this.historyLog.unshift({
      id: def.id,
      title: def.title,
      kind: resolveEventKind(def),
      rarity: resolveEventRarity(def),
      outcome,
      completedAtSeconds: Math.round(this.clockSeconds * 10) / 10,
      resourcesAffected
    });
    if (this.historyLog.length > 16) {
      this.historyLog.length = 16;
    }
  }

  public serializeCooldowns(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [id, rem] of this.cooldowns.entries()) {
      if (rem > 1) out[id] = Math.round(rem);
    }
    return out;
  }

  public restoreCooldowns(saved: Readonly<Record<string, number>> | undefined): void {
    this.cooldowns.clear();
    if (!saved) return;
    for (const [id, rem] of Object.entries(saved)) {
      if (typeof rem === 'number' && Number.isFinite(rem) && rem > 0) {
        this.cooldowns.set(id, rem);
      }
    }
  }

  private launchSlot(
    def: MicroEventDefinition,
    binding: MicroEventBinding,
    ctx: MicroEventEvalContext,
    soundsOut: MicroSoundEvent[],
    scentsOut: MicroScentEmission[],
    force = false
  ): { worldChanged: boolean } | null {
    const ownerId = `micro:${def.id}:${this.nextInstanceSerial++}`;
    const priority: ActorPriority =
      def.triggerMode === 'reactive'
        ? ACTOR_PRIORITY.REACTIVE_MICRO
        : ACTOR_PRIORITY.AMBIENT_MICRO;

    // Force-start still respects Story Events & Acute Threats (never hijacks a running Story Event!)
    const reserved = this.actors.reserveAll(binding.actorIds, ownerId, priority, (byOwner) => {
      const running = this.active.get(def.id);
      if (running && running.instance.ownerId === ownerId) {
        running.lifecycle = 'ABORTED';
        running.instance.abort(`preempted_by_${byOwner}`, ctx);
        running.instance.cleanup(ctx);
        this.active.delete(def.id);
      }
    });
    if (!reserved && !force) return null;
    if (!reserved) return null;

    const instance = def.createInstance(binding, this.rng, ownerId);
    const startTick = instance.start(ctx);
    if (startTick.sounds.length > 0) {
      soundsOut.push(...startTick.sounds);
      for (const s of startTick.sounds) {
        this.recentSounds.push({ ...s, ttl: 1.5 });
      }
    }
    if (startTick.scents.length > 0) {
      for (const sc of startTick.scents) {
        this.upsertScent(sc);
        scentsOut.push(sc);
      }
    }

    this.active.set(def.id, {
      def,
      instance,
      lifecycle: 'RUNNING',
      visuals: startTick.visuals,
      waypoints: startTick.waypoints,
      bonusPrey: startTick.bonusPrey
    });
    this.runCounts.set(def.id, (this.runCounts.get(def.id) ?? 0) + 1);
    this.lastRunHistory.push(def.id);
    if (this.lastRunHistory.length > 12) this.lastRunHistory.shift();

    return { worldChanged: startTick.worldChanged };
  }

  private upsertScent(scent: MicroScentEmission): void {
    const idx = this.activeScents.findIndex((s) => s.sourceId === scent.sourceId);
    if (idx >= 0) this.activeScents[idx] = scent;
    else this.activeScents.push(scent);
  }

  private weightedPick<T extends { weight: number }>(items: readonly T[]): T | null {
    const total = items.reduce((sum, i) => sum + i.weight, 0);
    if (total <= 0) return items[0] ?? null;
    let r = this.rng() * total;
    for (const item of items) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return items[items.length - 1] ?? null;
  }
}

export interface UnifiedWildlifeTickOutput {
  story: ManagerTickOutput;
  micro: MicroSchedulerTickResult;
  allSounds: MicroSoundEvent[];
  persistRequested: boolean;
}

/**
 * Unified top-level wildlife event manager coordinating:
 * - Story Events (30–120s one-shot sequences, Priority 400)
 * - Micro Events (3–20s repeatable ambient & reactive sequences, Priority 200–300)
 * - Shared EventActorController priority & preemption arbiter
 * - Permanent world consequences (fallen apples, consumed bonus resources, cooldowns)
 */
export class WildlifeEventManager {
  public readonly actors: EventActorController;
  public readonly storyManager: WildlifeStoryEventManager;
  public readonly microRegistry: MicroEventRegistry;
  public readonly microScheduler: MicroEventScheduler;

  private readonly storyActorLocks = new Map<string, string[]>();

  constructor(
    storyManager: WildlifeStoryEventManager,
    microRegistry: MicroEventRegistry,
    actors = new EventActorController(),
    schedulerConfig?: Partial<MicroSchedulerConfig>
  ) {
    this.actors = actors;
    this.storyManager = storyManager;
    this.microRegistry = microRegistry;
    this.microScheduler = new MicroEventScheduler(microRegistry, actors, schedulerConfig);
  }

  /** Declare which shared NPC actor IDs a Story Event claims while running (preempting lower micro events!). */
  public registerStoryActorClaims(storyEventId: string, actorIds: readonly string[]): void {
    this.storyActorLocks.set(storyEventId, [...actorIds]);
  }

  public update(
    deltaSeconds: number,
    storyTriggerCtx: Omit<StoryEventTriggerContext, 'activeEventIds' | 'completedEventIds'>,
    storyUpdateCtx: StoryEventUpdateContext,
    microCtx: MicroEventEvalContext
  ): UnifiedWildlifeTickOutput {
    // 1. Update Story Events first (Priority 400 > Micro Events!)
    const story = this.storyManager.update(deltaSeconds, storyTriggerCtx, storyUpdateCtx);

    // Sync Story Event actor reservations in EventActorController so micro events are preempted cleanly!
    const activeStoryIds = new Set(this.storyManager.getActiveEventIds());
    for (const [storyId, actorIds] of this.storyActorLocks.entries()) {
      const ownerId = `story:${storyId}`;
      if (activeStoryIds.has(storyId)) {
        this.actors.reserveAll(actorIds, ownerId, ACTOR_PRIORITY.STORY_EVENT);
      } else {
        this.actors.releaseOwner(ownerId);
      }
    }

    // Age persistent fallen apples gently so ecological Chain A (Fallobst -> Fliegen ME-070) progresses plausibly!
    for (const apple of microCtx.world.getFallenApples()) {
      apple.ageSeconds = (apple.ageSeconds ?? 0) + Math.min(0.1, Math.max(0, deltaSeconds));
    }

    // 2. Update Micro Events (Priority 200–300)
    const micro = this.microScheduler.update(deltaSeconds, microCtx);

    // Combine spatial sound streams cleanly
    const allSounds: MicroSoundEvent[] = [
      ...story.sounds.map((s) => ({
        id: s.id,
        kind: s.kind as MicroSoundKind,
        x: s.x,
        y: s.y,
        intensity: s.intensity,
        range: s.range,
        category: s.category,
        hearingKind: s.hearingKind
      })),
      ...micro.sounds
    ];

    return {
      story,
      micro,
      allSounds,
      persistRequested: story.persistRequested || micro.worldChanged
    };
  }

  public onDaybreak(ctx?: MicroEventEvalContext): boolean {
    if (ctx) {
      this.microScheduler.abortAll('daybreak', ctx);
    }
    return this.storyManager.onDaybreak();
  }

  public onSceneExit(ctx?: MicroEventEvalContext): void {
    if (ctx) {
      this.microScheduler.abortAll('scene_exit', ctx);
    }
    this.storyManager.onSceneExit();
    this.actors.clear();
  }

  public serializeStoryEvents(): Record<string, StoryEventPersistenceRecord> {
    return this.storyManager.serializeAll();
  }
}
