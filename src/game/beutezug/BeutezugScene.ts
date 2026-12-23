import { caseForQuest, KUNO, duelConfrontation, duelVictory, recordDuelClue } from './DuelStory';
import { ALL_LESSONS, FIRST_COUP, FirstCoupGuide, openLessons, type LessonCard } from './FirstCoupLessons';
import { laneSign } from './KegelArt';
import { HEDGEHOG_CURL_SHEET } from '../art/artManifest';
import * as Phaser from 'phaser';
import {
  BADGER_SHEET,
  BOAR_SHEET,
  BRILLENSCHAF_SHEET,
  COMMON_TOAD_SHEET,
  DOG_SHEET,
  DORMOUSE_SHEET,
  EARTHWORM_SHEET,
  FOX_SHEET,
  GROUND_BEETLE_SOFT_SHEET,
  HAFLINGER_SHEET,
  HEDGEHOG_OPT_SHEET,
  HEN_SHEET,
  MARMOT_SHEET,
  MARTEN_SHEET,
  GARDEN_SNAIL_SHEET,
  MOLE_SHEET,
  MOTH_SHEET,
  PEACOCK_SHEET,
  RAVEN_SHEET,
  ROBOT_MOWER_SHEET,
  SPARROW_SHEET,
  WOLF_SHEET,
  WOOD_MOUSE_SHEET,
  type SpriteSheetSpec
} from '../art/artManifest';
import { framePicture } from '../art/framePicture';
import { isPainted } from '../art/lateSheets';
import { drawSceneryRun, SCENERY_SPRITES } from '../art/scenerySprites';
import { atlasResolution } from '../art/assetValidation';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from '../art/spriteFrameHelper';
import { renderResolution } from '../config/renderResolution';
import {
  drawPlacement,
  label as editorAssetLabel,
  sheets as editorSheets,
  type Placement
} from '../editor/Encounters';
import {
  BEUTEZUG_WORLD_KEY,
  GroundPaint,
  loadWorldData,
  readWorld,
  type Wall as EditorWall
} from '../editor/GroundPaint';
import { footprint as editorFootprint } from '../editor/Portraits';
import type { WorldEditor } from '../editor/WorldEditor';
import { Hedgehog } from '../entities/Hedgehog';
import { InputController } from '../input/InputController';
import { MobileTouchOverlay } from '../input/MobileTouchOverlay';
import { isTouchGameplayEnvironment } from '../input/touchDevice';
import {
  computePlayerMovement,
  easeVelocity,
  resolveFacing8,
  stepAroundWalls,
  type MovementResult
} from '../systems/MovementSystem';
import { GAME_EVENTS, SCENE_KEYS, type TouchAction } from '../scenes/SceneEvents';
import { mossTable, shell } from './MossTable';
import { MossFrame } from './MossSnooker';
import { BeutezugAudio } from './BeutezugAudio';
import {
  BeutezugHud,
  type MinimapEntityDot,
  type MinimapExtras,
  type MinimapGuardCone,
  type WaypointInfo
} from './BeutezugHud';
import {
  HIDDEN_SNIFF_STASHES,
  REGIONAL_BANTER,
  WORLD_SIDE_SUBTARGETS,
  type WorldSubTargetDef
} from './BeutezugSideActivities';
import {
  spawnRandomEncounter,
  tickEncounter,
  type ActiveEncounter
} from './BeutezugEncounters';
import {
  comboBonusMultiplier,
  evaluateNewTrophies,
  HEIST_VAULTS,
  POSTCARD_SPOTS
} from './BeutezugChronicle';
import {
  renderOrganicSuedtirolTerrain,
  type AmbientMote,
  type BeutezugTerrainController,
  type WaterGlint
} from './BeutezugTerrain';
import { BeutezugWildlife } from './BeutezugWildlife';
import {
  activeCableSpec,
  addPocketGlitzer,
  applyCableKick,
  bankPocketGlitzer,
  BeutezugSaveStore,
  canUnlockReschensee,
  computeHeistGrade,
  createInitialBeutezugState,
  noiseMultiplier,
  purchaseShopItem,
  recordHeistGrade,
  sniffRadiusMultiplier,
  type ActiveHeistProgress,
  type BeutezugSaveData,
  type JobState,
  type DuoPerkId,
  type RegionId,
  type VillaUpgradeId
} from './BeutezugState';
import {
  buildBeutezugWorld,
  BZ_START_POS,
  BZ_WORLD_HEIGHT,
  BZ_WORLD_WIDTH,
  regionAtX,
  regionById,
  type BeutezugWorldData,
  type GuardDef,
  type WorldWall
} from './BeutezugWorld';
import { HofAlarmSystem, isHeard, type AlarmStars } from './HofAlarmSystem';
import {
  CYBER_BOSS_DEFEAT_BEATS,
  CYBER_BOSS_PHASE_LINES,
  ALL_HEISTS,
  EXTRA_HEISTS,
  heistById,
  heistForRegion,
  heistOnOffer,
  leadingSideJob,
  MAIN_HEISTS,
  nextMainHeist,
  RENTAL_ADS,
  SIDE_QUESTS,
  sideQuestById
} from './QuestSystem';
import { KarerLake } from './KarerLake';
import { atKarersee, KARER_QUEST, karerShore, RAILING } from './KarerStory';
import { SonnenuhrMeadow } from './SonnenuhrMeadow';
import { SpatzenSquare } from './SpatzenSquare';
import { aroundVillage, SPATZEN_QUEST } from './SpatzenStory';
import { aroundTents, SOLO_FED, SOLO_WAITS, UHR_QUEST } from './SonnenuhrStory';
import { MandlnMeadow } from './MandlnMeadow';
import { ALL_COUNTED, AT_THE_HEART, COUNT_REMARKS, HEART, MANDLN_QUEST, STONE_CHOICES } from './MandlnStory';
import { PragserLake } from './PragserLake';
import { dryFeet, PRAGS_QUEST } from './PragserStory';
import { SecedaMeadow } from './SecedaMeadow';
import { VillnoessMeadow } from './VillnoessMeadow';
import { WEST_PORTRAITS, WestPass } from './WestPass';
import { aroundSights, station, STATIONS, WEST_QUEST } from './WestStory';
import { BUS_GONE, BUS_REAR, BUS_STUCK, CABLE_ORDER, CABLE_OUT, EVERYBODY_LOOKED, FLAG, FLAG_SEEN, FLAG_TAKEN, outsideChurch, RANUI, SHEEP_SENT, VILLNOESS_CABLE, VILLNOESS_QUEST } from './VillnoessStory';
import type { PhotoArt } from './SecedaPhotoGame';
import { CHIARA_ASKS, CHIARA_SPOT, chiaraLeaves, SECEDA_QUEST, TURNSTILE } from './SecedaStory';
import { StoneyController, type StoneyTarget } from './StoneyLogic';

interface GuardRuntime {
  def: GuardDef;
  x: number;
  y: number;
  heading: number;
  forward: boolean;
  disabled: boolean;
  stunSec: number;
  distractedBy: { x: number; y: number } | null;
  sprite: Phaser.GameObjects.Container;
  artSprite?: Phaser.GameObjects.Sprite;
  artSheet?: SpriteSheetSpec;
  artClip?: string;
  frameClock: number;
  cone: Phaser.GameObjects.Graphics;
  tagAttached: boolean;
  tagOffsetY: number;
  alertMark?: Phaser.GameObjects.Text;
  alertText: string;
}

interface LootDropRuntime {
  id: string;
  x: number;
  y: number;
  glitzer: number;
  proviant: number;
  questId?: string;
  collected: boolean;
  sprite: Phaser.GameObjects.Image;
}

/** A little dust kicked up from the ground. */
interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  life: number;
  maxLife: number;
}

interface SubTargetRuntime {
  def: WorldSubTargetDef;
  done: boolean;
  sprite: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Text;
}

interface SearchlightRuntime {
  questId: string;
  cx: number;
  cy: number;
  sweepX: number;
  sweepY: number;
  radius: number;
  phase: number;
  speed: number;
  disabled: boolean;
  spot: Phaser.GameObjects.Arc;
  beam: Phaser.GameObjects.Graphics;
}

interface TrafficCarRuntime {
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  curSpeed: number;
  minX: number;
  maxX: number;
  honkCooldown: number;
  sprite: Phaser.GameObjects.Image;
  headlight: Phaser.GameObjects.Graphics;
  /** Pictures to alternate between so that the wheels turn. */
  wheelFrames: readonly [string, string];
}

interface CyberBossRuntime {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  dir: 1 | -1;
  hp: number;
  maxHp: number;
  shielded: boolean;
  vulnerableSec: number;
  hitCooldownSec: number;
  defeated: boolean;
  sprite: Phaser.GameObjects.Image;
  shieldRing: Phaser.GameObjects.Arc;
  tag: Phaser.GameObjects.Text;
}

export type WeatherMode = 'dusk' | 'fireflies' | 'rain' | 'bergfeuer';

const KEGEL_LANE = {x: 16164, y: 534};
/**
 * Ground Stoney's gait clips cover per cycle, in world pixels (STRIDES in tools/animation/marten.py):
 * a planted paw sweeps twice its reach while it bears weight.
 */
const STONEY_STRIDE_PX = { walk: 30, trot: 50, run: 76.5 } as const;
/** How fast a guard turns round, in radians per second. */
const GUARD_TURN = 5.5;
/** How long a puff of dust hangs in the air. */
const DUST_SEC = 0.42;
const MOSS_TABLE = { x: 16018, y: 596 };

/** A side quest that plays out in its own place and knows what comes next. */
interface SideJob {
  readonly objective: string | null;
  /** What a reload must not take away; null before and after. */
  readonly progress: JobState | null;
  resume(state: JobState): void;
  target(x: number, y: number): { x: number; y: number; label: string } | null;
}

interface ContextInteraction {
  label: string;
  shortLabel?: string;
  actionKind: 'eat' | 'inspect' | 'talk' | 'nest' | 'dig' | 'read';
  run: () => void;
}

export class BeutezugScene extends Phaser.Scene {
  private readonly saveStore = new BeutezugSaveStore();
  public save!: BeutezugSaveData;
  private world!: BeutezugWorldData;
  private audio!: BeutezugAudio;
  public hedgehog!: Hedgehog;
  private inputController!: InputController;
  private touchOverlay!: MobileTouchOverlay;
  private hud!: BeutezugHud;
  public stoney!: StoneyController;
  public alarm = new HofAlarmSystem();
  public activeHeist: ActiveHeistProgress | null = null;

  private stoneySprite!: Phaser.GameObjects.Sprite | Phaser.GameObjects.Rectangle;
  private stoneyShadow!: Phaser.GameObjects.Ellipse;
  private stoneyAura!: Phaser.GameObjects.Arc;
  private stoneyFrameClock = 0;
  /** Where Stoney is within the current gait cycle (0–1), advanced by distance walked. */
  private stoneyStride = 0;
  private stoneyLastX = Number.NaN;
  private stoneyLastY = Number.NaN;

  private guards: GuardRuntime[] = [];
  private wallVisuals = new Map<string, { rect: WorldWall; gfx: Phaser.GameObjects.GameObject & { destroy(): void }; lockedBorder?: RegionId }>();
  private vehicleVisuals = new Map<string, { baseX: number; baseY: number; img: Phaser.GameObjects.Image }>();
  private crateVisuals = new Map<string, Phaser.GameObjects.Image>();
  private cableVisuals = new Map<string, Phaser.GameObjects.Image>();
  private dropVisuals = new Map<string, Phaser.GameObjects.Image>();
  private hiddenStashVisuals = new Map<string, { id: string; x: number; y: number; glitzer: number; label: string; glow: Phaser.GameObjects.Arc; collected: boolean }>();
  private activeWorldSideQuests = new Set<string>();
  private sideSubTargets: SubTargetRuntime[] = [];
  private lootDrops: LootDropRuntime[] = [];
  private proviantVisuals = new Map<string, { x: number; y: number; kind: string; grams: number; energy: number; sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc; baseY: number; phase: number; collected: boolean }>();
  private sideQuestMarkers = new Map<string, { badge: Phaser.GameObjects.Text; rootPile?: Phaser.GameObjects.Image; lampGlow?: Phaser.GameObjects.Arc }>();
  private villaPropVisuals = new Map<VillaUpgradeId, Phaser.GameObjects.Image>();
  private animatedNpcs: { obj: Phaser.GameObjects.GameObject & { x: number; setY(y: number): unknown }; baseY: number; phase: number; sheet?: SpriteSheetSpec; tag?: string }[] = [];
  private lanternHalos: { x: number; y: number; radius: number; color: number; baseAlpha: number; phase: number }[] = [];
  private searchlights: SearchlightRuntime[] = [];
  private trafficCars: TrafficCarRuntime[] = [];
  private postcardMarkers = new Map<string, { badge: Phaser.GameObjects.Text }>();
  private vaultMarkers = new Map<string, { img: Phaser.GameObjects.Image; badge: Phaser.GameObjects.Text }>();
  public weatherMode: WeatherMode = 'dusk';
  private weatherTimerSec = 62;
  private krampusCooldownSec = 0;
  private keschtnCooldownSec = 0;
  private zeltfestTimerSec = 0;
  private waalKlackTimerSec = 0;
  private reschenBellTimerSec = 3;
  private vinschgerTrain: { sprite: Phaser.GameObjects.Image; x: number; dir: 1 | -1; chimeCooldown: number } | null = null;
  private wolfLaserFence: Phaser.GameObjects.Rectangle | null = null;
  private rainDrops: { ox: number; oy: number; spd: number; len: number }[] = [];
  public cyberBoss: CyberBossRuntime | null = null;
  private stoneyReticleRing!: Phaser.GameObjects.Arc;
  private stoneyReticleTag!: Phaser.GameObjects.Text;
  private comboCount = 0;
  private comboTimerSec = 0;
  public activeEncounter: ActiveEncounter | null = null;
  private encounterVisual: { sprite: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Arc; tag: Phaser.GameObjects.Text } | null = null;
  private encounterCooldownSec = 42;
  private encounterSeed = 1;
  private ambientMotes: AmbientMote[] = [];
  private waterGlints: WaterGlint[] = [];
  private terrainController?: BeutezugTerrainController;
  private wildlife!: BeutezugWildlife;
  private seceda!: SecedaMeadow;
  private mandln!: MandlnMeadow;
  private villnoess!: VillnoessMeadow;
  private prags!: PragserLake;
  private karer!: KarerLake;
  private sonnenuhr!: SonnenuhrMeadow;
  private spatzen!: SpatzenSquare;
  private west!: WestPass;
  /** Those that can be under way side by side, in the order in which they step in for one another. */
  private sideJobs: ReadonlyMap<string, SideJob> = new Map();
  private slippedUnder = false;
  /** How far „Nur ich und die Berge“ has come since the game was loaded. */
  private jobSaveSec = 0;
  private secedaStage: 'open' | 'camera' | 'leaving' | 'done' = 'open';
  private beaconRing!: Phaser.GameObjects.Arc;
  private beaconClock = 0;

  private fxGraphics!: Phaser.GameObjects.Graphics;
  private waterFxGraphics!: Phaser.GameObjects.Graphics;
  private scentGraphics!: Phaser.GameObjects.Graphics;
  private staticBuckets: (Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown })[][] = [];
  private deferredLabels: {
    x: number;
    y: number;
    text: string;
    style: Phaser.Types.GameObjects.Text.TextStyle;
    depth: number;
  }[][] = [];
  private lastCullChunk = -999;
  private lastReticleLabel = '';
  private dust: DustPuff[] = [];
  private burstParticles: BurstParticle[] = [];
  private stinkWisps: { x: number; y: number; vy: number; vx: number; r: number; alpha: number }[] = [];
  private stinkEmitTimer = 0;
  private sparkEmitTimer = 0;
  private banterTimer = 14;
  private spokenBanterIndex = new Map<RegionId, number>();
  private lastStealthMode: 'none' | 'cover' | 'musk' = 'none';
  private reducedMotion = false;
  private scentPulseSec = 0;
  private rollRamSec = 0;
  /** A curl press during a Kugel-Schub is kept this long and starts the next one. */
  private rollQueuedSec = 0;
  /** The hedgehog's velocity, eased towards what stick or keys ask for. */
  private velocity = { x: 0, y: 0 };
  private lastFoot = { x: Number.NaN, y: Number.NaN };
  /** An [F] pressed a moment too early still counts once something comes into reach. */
  private interactWantedSec = 0;
  private dialogueOpenSec = 0;
  private unrollSec = 0;
  private lastTalk = { label: '', agoSec: Infinity };
  private rollRamDir = { x: -1, y: 0 };
  private stepNoiseTimer = 0;
  /** The guard who hears the hedgehog running right now. */
  private listener: GuardRuntime | null = null;
  private lastRegionId: RegionId = 'sexten';
  private heistIntroShown = new Set<string>();
  private heistMidpointShown = new Set<string>();
  private portraitCache = new Map<string, string>();
  private textMetricsCache = new Map<string, Phaser.Types.GameObjects.Text.TextMetrics>();
  private textMeasureCtx: CanvasRenderingContext2D | null = null;
  private minimapTickSec = 0;
  private vehiclesWiggled = false;
  private phoneViewport?: ResizeObserver;
  private modalPaused = false;
  private currentContext: ContextInteraction | null = null;
  private currentStoneyTarget: StoneyTarget | null = null;
  private worldEditor?: WorldEditor;
  private customPaint?: GroundPaint;
  private customPlacements: { item: Placement; img: Phaser.GameObjects.Image; collected?: boolean }[] = [];
  private initData: { loadSaved?: boolean; audioContext?: AudioContext | null; editor?: typeof WorldEditor } = {};

  constructor() {
    super(SCENE_KEYS.BEUTEZUG);
  }

  public init(data?: { loadSaved?: boolean; audioContext?: AudioContext | null; editor?: typeof WorldEditor }): void {
    this.initData = data ?? {};
  }

  private checkpoint(): void {
    if (this.initData.editor) return;
    const h = this.activeHeist;
    this.save.attempt = h ? {
      infiltrated: h.phase === 'infiltrate', questId: h.questId, lootSecured: h.lootSecured, stars: this.alarm.stars,
      peakAlarmStars: h.peakAlarmStars ?? 0, usedCableKick: !!h.usedCableKick,
      bustedInAttempt: !!h.bustedInAttempt
    } : undefined;
    this.save.looseLoot = this.lootDrops.filter(d => !d.collected).map(({ id, x, y, glitzer, proviant, questId }) =>
      ({ id, x, y, glitzer, proviant, questId }));
    this.save.jobs = this.jobStates();
    this.saveStore.save(this.save);
  }

  /** Every side quest under way. One that has nothing more to say, but is not paid yet, keeps its last word. */
  private jobStates(): Record<string, JobState> {
    const jobs: Record<string, JobState> = { ...this.save.jobs };
    for (const [id, job] of this.sideJobs) if (job.progress) jobs[id] = job.progress;
    if (this.secedaStage === 'camera' || this.secedaStage === 'leaving') jobs[SECEDA_QUEST] = { stage: 'camera', marks: [] };
    for (const id of this.activeWorldSideQuests) {
      const all = WORLD_SIDE_SUBTARGETS.filter(d => d.questId === id);
      jobs[id] = { stage: 'live', marks: all.flatMap((d, i) => this.sideSubTargets.some(s => s.def === d && !s.done) ? [] : [i]) };
    }
    for (const id of this.save.completedSideQuests) delete jobs[id];
    return jobs;
  }

  /** Where the last visit ended. */
  private resumeJobs(): void {
    const jobs = Object.entries(this.save.jobs ?? {}).filter(([id]) => !this.save.completedSideQuests.includes(id));
    for (const [id, state] of jobs) {
      this.sideJobs.get(id)?.resume(state);
      if (id === 'sq_bill_murmel' || id === 'sq_saul_kaltern' || id === 'sq_waalschelle_vinschgau') this.spawnWorldSideSubTargets(id, state.marks);
    }
  }

  private interrupt = (): void => {
    if (this.worldEditor) return;
    if (this.hud.isModalOpen || this.hud.isDialogueOpen) this.checkpoint();
    else this.hud.openPause(this.save);
  };

  private visibilityChanged = (): void => {
    if (document.hidden) this.interrupt();
  };

  public create(): void {
    this.world = buildBeutezugWorld();
    this.audio = new BeutezugAudio(this.initData.audioContext ?? null);
    this.alarm = new HofAlarmSystem();
    this.activeHeist = null;
    this.scoutSeconds = this.scentPulseSec = this.rollRamSec = 0;
    this.firstTrailShown = false;
    this.guide = this.lesson = null;
    this.heistMidpointShown.clear();
    this.guards = [];
    this.wallVisuals.clear();
    this.vehicleVisuals.clear();
    this.crateVisuals.clear();
    this.cableVisuals.clear();
    this.dropVisuals.clear();
    this.hiddenStashVisuals.clear();
    this.activeWorldSideQuests.clear();
    this.sideJobs = new Map();
    this.secedaStage = 'open';
    this.jobSaveSec = 0;
    this.sideSubTargets = [];
    this.lootDrops = [];
    this.proviantVisuals.clear();
    this.sideQuestMarkers.clear();
    this.villaPropVisuals.clear();
    this.animatedNpcs = [];
    this.lanternHalos = [];
    this.searchlights = [];
    this.trafficCars = [];
    this.postcardMarkers.clear();
    this.vaultMarkers.clear();
    this.weatherMode = 'dusk';
    this.weatherTimerSec = 62;
    this.krampusCooldownSec = 0;
    this.keschtnCooldownSec = 0;
    this.zeltfestTimerSec = 0;
    this.waalKlackTimerSec = 0;
    this.reschenBellTimerSec = 3;
    this.vinschgerTrain = null;
    this.wolfLaserFence = null;
    this.rainDrops = Array.from({ length: 42 }, (_, i) => ({
      ox: ((i * 97) % 720) - 360,
      oy: ((i * 61) % 440) - 220,
      spd: 220 + (i % 5) * 35,
      len: 10 + (i % 3) * 4
    }));
    this.cyberBoss = null;
    this.comboCount = 0;
    this.comboTimerSec = 0;
    this.activeEncounter = null;
    this.encounterVisual = null;
    this.encounterCooldownSec = 42;
    this.encounterSeed = 1;
    this.ambientMotes = [];
    this.waterGlints = [];
    this.staticBuckets = Array.from({ length: Math.ceil(BZ_WORLD_WIDTH / 512) }, () => []);
    this.deferredLabels = Array.from({ length: Math.ceil(BZ_WORLD_WIDTH / 512) }, () => []);
    this.lastCullChunk = -999;
    this.lastReticleLabel = '';
    this.terrainController?.destroy();
    this.terrainController = undefined;
    this.dust = [];
    this.burstParticles = [];
    this.stinkWisps = [];
    this.stinkEmitTimer = 0;
    this.sparkEmitTimer = 0;
    this.banterTimer = 14;
    this.spokenBanterIndex.clear();
    this.lastStealthMode = 'none';
    this.reducedMotion =
      typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    this.heistIntroShown.clear();
    this.modalPaused = false;
    this.worldEditor = undefined;
    this.customPaint = undefined;
    this.customPlacements = [];

    const loaded = this.initData.loadSaved ? this.saveStore.load() : null;
    this.save = loaded ?? createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
    if (!loaded && !this.initData.editor) this.checkpoint();
    // Older saves recorded opened containers even when the attempt was lost.
    if (loaded && !loaded.looseLoot && !loaded.attempt) {
      const unfinished = (id?: string) => id && !loaded.completedMainQuests.includes(id);
      const crates = new Set(this.world.crates.filter(c => unfinished(c.questId)).map(c => c.id));
      const bundles = new Set(this.world.highDrops.filter(d => unfinished(d.questId)).map(d => d.id));
      loaded.brokenCrates = loaded.brokenCrates.filter(id => !crates.has(id));
      loaded.collectedStashes = loaded.collectedStashes.filter(id => !bundles.has(id));
    }
    this.lastRegionId = this.save.currentRegion;

    this.physics.world.setBounds(0, 0, BZ_WORLD_WIDTH, BZ_WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, BZ_WORLD_WIDTH, BZ_WORLD_HEIGHT);

    const staticStartIndex = this.children.list.length;
    this.drawTerrainAndWorld();
    this.indexStaticWorldBuckets(staticStartIndex);

    // Load custom Year-2 South Tyrol editor creations (paint, walls, lakes, and placed objects/NPCs!)
    const { items: customItems, land: customLand } = readWorld(
      loadWorldData(this.cache.json.get('created-beutezug-world'), BEUTEZUG_WORLD_KEY)
    );
    this.customPaint = new GroundPaint(this, customLand, {
      tilesX: BZ_WORLD_WIDTH / 16,
      tilesY: BZ_WORLD_HEIGHT / 16,
      tileSize: 16
    });
    if (!this.initData.editor) {
      this.applyCustomEditorWorld(customItems, customLand.walls, customLand.lakes ?? []);
    }
    this.secedaStage = this.save.completedSideQuests.includes(SECEDA_QUEST) ? 'done' : this.save.jobs?.[SECEDA_QUEST] ? 'camera' : 'open';
    this.slippedUnder = false;
    this.seceda = new SecedaMeadow(this, this.secedaStage !== 'done');
    this.prags = new PragserLake(this, this.save.completedSideQuests.includes(PRAGS_QUEST), {
      reducedMotion: this.reducedMotion,
      text: (x, y, words, style) => this.addWorldText(x, y, words, style),
      float: (x, y, words, color) => this.spawnFloatingText(x, y, words, color),
      say: (line, sec) => this.stoney.say(line, sec),
      dialogue: (beats, then) => this.hud.startDialogue(beats, then),
      sound: kind => kind === 'shutter' ? this.audio.playShutter() : this.audio.playLake(kind),
      ashore: (x, y) => {
        this.hedgehog.setFootPosition(x, y);
        // Behind him on the planks: beside him there is only water. Synced now, a dialogue follows at once.
        this.stoney.teleportNear(x - 36, y + 48);
        this.syncStoneyVisuals(0);
        this.lastFoot = { x, y };
        this.haltPlayer();
      },
      complete: () => this.finalizeSideQuest(sideQuestById(PRAGS_QUEST)!)
    });
    this.karer = new KarerLake(this, this.save.completedSideQuests.includes(KARER_QUEST), {
      reducedMotion: this.reducedMotion,
      text: (x, y, words, style) => this.addWorldText(x, y, words, style),
      float: (x, y, words, color) => this.spawnFloatingText(x, y, words, color),
      say: (line, sec) => this.stoney.say(line, sec),
      dialogue: (beats, then) => this.hud.startDialogue(beats, then),
      sound: kind => this.audio.playKarer(kind),
      look: (x, y, ms) => {
        this.cameras.main.stopFollow();
        this.cameras.main.pan(x, y, this.reducedMotion ? 1 : ms, 'Sine.easeInOut', true);
      },
      complete: () => {
        this.cameras.main.startFollow(this.hedgehog.sprite, true, 0.14, 0.14);
        this.finalizeSideQuest(sideQuestById(KARER_QUEST)!);
      }
    });
    this.sonnenuhr = new SonnenuhrMeadow(this, this.save.completedSideQuests.includes(UHR_QUEST), {
      reducedMotion: this.reducedMotion,
      text: (x, y, words, style) => this.addWorldText(x, y, words, style),
      float: (x, y, words, color) => this.spawnFloatingText(x, y, words, color),
      say: (line, sec) => this.stoney.say(line, sec),
      dialogue: (beats, then) => this.hud.startDialogue(beats, then),
      sound: kind => this.audio.playSonnenuhr(kind),
      look: to => this.lookAt(to),
      complete: () => this.finalizeSideQuest(sideQuestById(UHR_QUEST)!)
    });
    this.spatzen = new SpatzenSquare(this, this.save.completedSideQuests.includes(SPATZEN_QUEST), {
      reducedMotion: this.reducedMotion,
      text: (x, y, words, style) => this.addWorldText(x, y, words, style),
      float: (x, y, words, color) => this.spawnFloatingText(x, y, words, color),
      say: (line, sec) => this.stoney.say(line, sec),
      dialogue: (beats, then) => this.hud.startDialogue(beats, then),
      sound: (kind, line) => (kind === 'sway' ? this.audio.playBrassOompah() : this.audio.playSpatzen(kind, line)),
      look: to => this.lookAt(to),
      tall: () => this.cameras.main.height / this.cameras.main.zoom > 385,
      complete: () => this.finalizeSideQuest(sideQuestById(SPATZEN_QUEST)!)
    });
    this.west = new WestPass(this, this.save.stamps ?? [], {
      reducedMotion: this.reducedMotion,
      text: (x, y, words, style) => this.addWorldText(x, y, words, style),
      float: (x, y, words, color) => this.spawnFloatingText(x, y, words, color),
      say: (line, sec) => this.stoney.say(line, sec),
      dialogue: (beats, then) => this.hud.startDialogue(beats, then),
      sound: kind => this.audio.playWest(kind),
      guess: (guesses, onPick) => this.hud.openPick('Wie alt ist Kauz Richards?', guesses, onPick),
      chips: (x, y) => {
        this.spawnBurst(x, y, 14, 0xf0f2f2);
        this.triggerCameraPunch(90, 0.003);
      },
      stamped: (id, count) => {
        this.save.stamps = [...(this.save.stamps ?? []), id];
        this.save.bankedGlitzer += 5;
        this.save.proviantGrams = Math.min(999, this.save.proviantGrams + 5);
        if (count < STATIONS.length) this.save.trackedQuestId = WEST_QUEST;
        this.checkpoint();
        this.hud.showBanner(`STEMPEL ${count} VON ${STATIONS.length}`, `${station(id).place} · +5 ★`, 'region', 2400);
      },
      complete: () => this.finalizeSideQuest(sideQuestById(WEST_QUEST)!)
    });
    this.villnoess = new VillnoessMeadow(this, this.save.completedSideQuests.includes(VILLNOESS_QUEST), {
      reducedMotion: this.reducedMotion,
      text: (x, y, words, style) => this.addWorldText(x, y, words, style),
      honk: (x, y) => {
        this.audio.playHonk();
        this.spawnFloatingText(x, y, 'Mööp!', '#ffe896');
      },
      shutter: () => this.audio.playShutter(),
      bell: () => this.audio.playChapelBell(),
      missed: () => this.stoney.say(BUS_GONE, 3.6),
      stuck: () => this.hud.startDialogue(BUS_STUCK, () => {
        this.villnoess.everybodyLooks();
        // Up there is what they came for: the picture moves to it, nobody else does.
        this.cameras.main.stopFollow();
        this.cameras.main.pan(RANUI.x, 215, this.reducedMotion ? 1 : 2200, 'Sine.easeInOut');
      }),
      looked: () => this.hud.startDialogue(EVERYBODY_LOOKED, () => this.hud.startDialogue(sideQuestById(VILLNOESS_QUEST)!.completeBeats, () => {
        this.villnoess.release();
        this.cameras.main.startFollow(this.hedgehog.sprite, true, 0.14, 0.14);
        this.finalizeSideQuest(sideQuestById(VILLNOESS_QUEST)!);
      }))
    });
    this.mandln = new MandlnMeadow(this, this.save.completedSideQuests.includes(MANDLN_QUEST), {
      reducedMotion: this.reducedMotion,
      counted: (n) => COUNT_REMARKS[n] && this.stoney.say(COUNT_REMARKS[n]!, 3.6),
      allCounted: () => this.hud.startDialogue(ALL_COUNTED, () => {
        this.mandln.startFog(this.hedgehog.getFootPosition());
        this.hud.showBanner('NEBEL', 'Geh dem Licht nach. Nicht stehen bleiben.', 'region', 2800);
      }),
      arrived: () => this.hud.startDialogue(AT_THE_HEART, () => this.pickStone()),
      gather: (x, y) => {
        this.hedgehog.setFootPosition(x, y);
        this.stoney.teleportNear(x + 26, y + 20); // he lands a little to the right of that
        this.velocity = { x: 0, y: 0 };
      },
      tone: (kind, step) => this.audio.playMandl(kind, step),
      text: (x, y, words, style) => this.addWorldText(x, y, words, style)
    });
    this.sideJobs = new Map<string, SideJob>([[MANDLN_QUEST, this.mandln], [VILLNOESS_QUEST, this.villnoess], [PRAGS_QUEST, this.prags], [KARER_QUEST, this.karer], [UHR_QUEST, this.sonnenuhr], [SPATZEN_QUEST, this.spatzen]]);
    this.resumeJobs();
    this.wildlife = new BeutezugWildlife(
      this,
      this.world.regions,
      this.addWorldText(0, 0, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#a3ffe0',
        backgroundColor: '#102924e0',
        padding: { x: 5, y: 2 }
      }).setOrigin(0.5)
    );
    this.beaconRing = this.add
      .circle(0, 0, 26, 0xffd470, 0.12)
      .setStrokeStyle(2, 0xffdf84, 0.85)
      .setDepth(2135)
      .setVisible(false);

    // Live in-world Stoney target reticle (shows players at a glance what [Q] / Stoney pill will hit!)
    this.stoneyReticleRing = this.add
      .circle(0, 0, 22, 0x79ffe0, 0.04)
      .setStrokeStyle(1.6, 0x79ffe0, 0.6)
      .setDepth(2138)
      .setVisible(false);
    this.stoneyReticleTag = this.add
      .text(0, 0, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#dcfff4',
        backgroundColor: '#0c2b22e8',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(2185)
      .setVisible(false);

    // Player Hedgehog
    this.hedgehog = new Hedgehog(this, this.save.playerX, this.save.playerY);
    this.hedgehog.sprite.setDepth(this.save.playerY);

    // Partner Stoney (Stone Marten)
    this.stoney = new StoneyController(this.save.playerX + 38, this.save.playerY - 14);
    this.createStoneyVisuals();

    this.waterFxGraphics = this.add.graphics().setDepth(24);
    this.fxGraphics = this.add.graphics().setDepth(2150);
    this.scentGraphics = this.add.graphics().setDepth(2140);

    // Input & Touch Controls
    this.inputController = new InputController(this);
    this.touchOverlay = new MobileTouchOverlay(this.game);
    this.game.events.on(GAME_EVENTS.TOUCH_AXIS, this.handleTouchAxis, this);
    this.game.events.on(GAME_EVENTS.TOUCH_ACTION, this.handleTouchAction, this);

    // Year-2 HUD + Minimap + Valley Map + Hehler Shop
    this.hud = new BeutezugHud(
      {
        onFastTravel: (regionId) => this.fastTravelTo(regionId),
        onTrackQuest: (questId) => {
          this.save.trackedQuestId = questId;
          this.checkpoint();
        },
        onReplayHeist: (questId) => this.replayMainHeist(questId),
        onBuyUpgrade: (id) => this.buyShopUpgrade(id),
        onCycleRadio: () => this.audio.cycleStation(),
        onSelectRadio: (id) => this.audio.setStation(id),
        getRadioStation: () => this.audio.getStation(),
        onCalmBreath: (stepIdx) => this.audio.playCalmBreath(stepIdx),
        onDialClick: (pinIdx) => this.audio.playDialClick(pinIdx),
        onBiathlonHit: (hit) => this.audio.playBiathlonHit(hit),
        onWattenSound: (kind) => {
          if (kind === 'slap') this.audio.playCardSlap();
          else if (kind === 'knock') this.audio.playBarrelKnock();
          else this.audio.playTrickWin(kind === 'win');
        },
        onStartWattenReplay: () => this.openWattenBarrelMatch(),
        onMossSound: kind => {
          if (kind === 'strike') this.audio.playCardSlap();
          if (kind === 'hit') this.audio.playDialClick(0);
          if (kind === 'pot') this.audio.playLoot();
          if (kind === 'foul') this.audio.playTrickWin(false);
        },
        curlFrames: () => {
          const key = HEDGEHOG_CURL_SHEET.key;
          const tags = this.cache.json.get(key).meta.frameTags as {name:string;from:number;to:number}[];
          const tag = tags.find(t => t.name === 'curl_in_se')!;
          return Array.from({length:tag.to-tag.from+1},(_,i) => {
            const f = this.textures.getFrame(key,String(tag.from+i))!;
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = Math.max(f.cutWidth,f.cutHeight)+8;
            canvas.getContext('2d')!.drawImage(f.source.image as CanvasImageSource,
              f.cutX,f.cutY,f.cutWidth,f.cutHeight,(canvas.width-f.cutWidth)/2,
              (canvas.height-f.cutHeight)/2,f.cutWidth,f.cutHeight);
            return canvas;
          });
        },
        onLaneWin: (game,score,opponent) => {
          if (opponent !== undefined) {
            const clue=recordDuelClue(this.save,game);
            if (score <= opponent) {
              if (clue) this.checkpoint();
              return 0;
            }
            this.save.bankedGlitzer += 10;
            this.audio.playHeistVictory();
            this.checkpoint();
            return 10;
          }
          const wins = game === 'moss' ? 'mossWins' : 'kegelWins';
          const best = game === 'moss' ? 'mossBest' : 'kegelBest';
          this.save[best] = Math.max(score, this.save[best]);
          if (game === 'kegel' && score < 9) {
            this.checkpoint();
            return 0;
          }
          const reward = this.save[wins] ? 5 : 20;
          this.save[wins]++;
          this.save.bankedGlitzer += reward;
          this.audio.playHeistVictory();
          this.checkpoint();
          return reward;
        },
        onResetSave: () => {
          this.saveStore.clear();
          this.scene.restart({ loadSaved: false, audioContext: this.initData.audioContext });
        },
        onSkipLessons: () => {
          this.save.lessons = ALL_LESSONS;
          this.showLesson(null);
          this.checkpoint();
        },
        onReturnToMenu: () => {
          this.checkpoint();
          this.scene.start(SCENE_KEYS.MENU);
        },
        onSwitchToClassic: () => {
          this.checkpoint();
          window.location.search = '?mode=classic';
        },
        onModalToggle: (open) => {
          if (open) this.checkpoint();
          this.modalPaused = open;
          this.touchOverlay.setModalOpen(open || this.hud.isDialogueOpen);
          this.inputController.resetHeldInputs();
        },
        resolvePortrait: (who) => this.resolveSpeakerPortrait(who)
      },
      this.touchOverlay
    );

    // Camera follow & phone viewport fit (or free WorldEditor camera in ?scene=editor&mode=beutezug!)
    const scale = renderResolution();
    const EditorCtor = this.initData.editor;
    if (EditorCtor) {
      this.touchOverlay.setModalOpen(true);
      const hudRoot = document.querySelector<HTMLElement>('.bz-ui');
      if (hudRoot) hudRoot.style.visibility = 'hidden';
      this.cameras.main.setZoom(Math.max(1, scale)).centerOn(15620, 460);
      this.cameras.main.preRender();
      this.customPaint?.sync(this.cameras.main.worldView);
      const quickJumps = [...this.world.regions].reverse().map((r) => ({
        label: r.name.split('·')[0]!.trim(),
        x: Math.round((r.xMin + r.xMax) / 2),
        y: r.id === 'reschensee' ? 460 : 480
      }));
      this.worldEditor = new EditorCtor(
        this,
        customItems,
        this.customPaint!,
        BZ_WORLD_WIDTH,
        BZ_WORLD_HEIGHT,
        [],
        (item) => {
          if (hudRoot) hudRoot.style.visibility = 'visible';
          this.previewCustomPlacement(item, () => {
            if (hudRoot) hudRoot.style.visibility = 'hidden';
          });
        },
        {
          worldTarget: 'beutezug',
          title: 'Südtirol gestalten',
          cacheKey: 'created-beutezug-world',
          storageKey: BEUTEZUG_WORLD_KEY,
          quickJumps
        }
      );
      (window as unknown as { __igelGame?: Phaser.Game }).__igelGame = this.game;
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
      this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup, this);
      return;
    }

    this.cameras.main.setZoom(scale).startFollow(this.hedgehog.sprite, true, 0.14, 0.14);
    this.cameras.main.centerOn(this.save.playerX, this.save.playerY);
    this.cameras.main.preRender();
    this.updateSpatialCulling(this.save.playerX);
    if (isTouchGameplayEnvironment()) {
      const container = document.getElementById('game-container');
      if (container) {
        this.phoneViewport = new ResizeObserver(this.fitPhone);
        this.phoneViewport.observe(container);
        this.fitPhone();
      }
    }

    // Expose handle for E2E & QA verification
    (window as unknown as { __igelGame?: Phaser.Game }).__igelGame = this.game;

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup, this);

    this.touchOverlay.enablePartnerMenu(this.openTactics);
    this.input.keyboard?.on('keydown-T', this.openTactics);
    this.game.events.on(GAME_EVENTS.MODAL_ACTION, this.interrupt);
    document.addEventListener('visibilitychange', this.visibilityChanged);
    window.addEventListener('pagehide', this.interrupt);
    for (const d of this.save.looseLoot ?? []) {
      if (d.x >= 0 && d.x <= BZ_WORLD_WIDTH && d.y >= 0 && d.y <= BZ_WORLD_HEIGHT)
        this.spawnLootDrop(d.id, d.x, d.y, d.glitzer, d.proviant, d.questId);
    }
    for (const id of this.save.cutCircuits) this.disableCircuit(id, false);
    const resume = this.save.attempt;
    const quest = resume && heistById(resume.questId);
    if (resume && quest && this.save.unlockedRegions.includes(quest.regionId)) {
      this.heistIntroShown.add(quest.id);
      const tracked = this.save.trackedQuestId;
      const h = this.startMainHeist(quest.id);
      this.save.trackedQuestId = tracked;
      if (h) {
        h.lootSecured = Math.min(h.lootGoal, resume.lootSecured);
        h.phase = h.lootSecured >= h.lootGoal ? 'getaway' : h.lootSecured || resume.infiltrated ? 'infiltrate' : 'scout';
        h.peakAlarmStars = resume.peakAlarmStars;
        h.usedCableKick = resume.usedCableKick;
        h.bustedInAttempt = resume.bustedInAttempt;
        this.alarm.ensureMinimumStars(Math.max(resume.stars, h.phase === 'getaway' && !this.canSilenceTill(h.questId) ? 1 : 0) as AlarmStars);
      }
    }

    // Cold-Open GTA Intro in Sexten if brand new!
    if (!this.save.coldOpenDone && !this.save.completedMainQuests.includes('hq_sexten')) {
      this.save.coldOpenDone = true;
      this.audio.playRegionCard();
      this.hud.showBanner('AKT I · SEXTEN', 'Projekt Alpen-Gold · Die Räumung', 'region', 3200);
      this.startMainHeist('hq_sexten');
      this.checkpoint();
    } else {
      const r = regionById(this.save.currentRegion);
      this.hud.showBanner(r.name, r.subtitle, 'region', 2200);
    }

    // Paint initial HUD stats & live Minimap immediately on Frame 1 (even while cold-open dialogue is up)
    this.hud.update(
      this.save,
      this.alarm.getSnapshot(),
      this.stoney.getSnapshot(this.save),
      this.activeHeist,
      null,
      'Herrufen',
      this.buildMinimapDots(),
      this.computeWaypoint(this.save.playerX, this.save.playerY),
      'none',
      this.buildMinimapExtras(this.save.playerX, this.save.playerY)
    );
  }

  private fitPhone = (): void => {
    const container = document.getElementById('game-container');
    if (!container || !container.clientWidth || !container.clientHeight) return;
    const aspect = container.clientWidth / container.clientHeight;
    const height = aspect < 1 ? Math.min(780, Math.round(320 / aspect)) : 360;
    const width = Math.round(height * aspect);
    const scale = renderResolution();
    const cam = this.cameras.main;
    if (this.scale.width === width * scale && this.scale.height === height * scale) return;
    this.scale.setGameSize(width * scale, height * scale);
    cam.setSize(width * scale, height * scale).setZoom(scale);
    cam.centerOn(this.hedgehog.sprite.x, this.hedgehog.sprite.y);
  };

  private handleTouchAxis = (axis: { x: number; y: number }): void => {
    this.inputController.setVirtualAxis(axis.x, axis.y);
  };

  private handleTouchAction = (action: TouchAction): void => {
    if (action === 'sniff') this.inputController.queueVirtualSniff();
    else if (action === 'interact') this.inputController.queueVirtualInteract();
    else if (action === 'curl') this.inputController.queueVirtualCurl();
    else if (action === 'stoney') this.inputController.queueVirtualStoney();
    else this.inputController.setVirtualSense(action === 'sense_start');
  };

  /** Creates a Phaser Text with cached font metrics so creating ~100 world signs skips repeated MeasureText canvas allocations. */
  private addWorldText(
    x: number,
    y: number,
    text: string,
    given: Phaser.Types.GameObjects.Text.TextStyle
  ): Phaser.GameObjects.Text {
    const style = readableSign(given);
    const font = `${style.fontStyle ?? ''} ${style.fontSize ?? '16px'} ${style.fontFamily ?? 'Courier'}`.trim();
    let metrics = this.textMetricsCache.get(font);
    if (!metrics && typeof document !== 'undefined') {
      if (!this.textMeasureCtx) {
        const c = document.createElement('canvas');
        c.width = 4;
        c.height = 4;
        this.textMeasureCtx = c.getContext('2d');
      }
      if (this.textMeasureCtx) {
        this.textMeasureCtx.font = font;
        const m = this.textMeasureCtx.measureText('|MÉq');
        if ('actualBoundingBoxAscent' in m && m.actualBoundingBoxAscent > 0) {
          metrics = {
            ascent: m.actualBoundingBoxAscent,
            descent: m.actualBoundingBoxDescent,
            fontSize: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
          };
          this.textMetricsCache.set(font, metrics);
        }
      }
    }
    return this.add.text(x, y, text, metrics ? { ...style, metrics } : style);
  }

  /** Creates a static world sign immediately if near the starting camera, or defers its canvas allocation until approached. */
  private addLazyWorldText(
    x: number,
    y: number,
    text: string,
    style: Phaser.Types.GameObjects.Text.TextStyle,
    depth: number
  ): void {
    const startX = this.initData.editor ? 15620 : this.save.playerX;
    if (Math.abs(x - startX) <= 1400) {
      this.addWorldText(x, y, text, style).setOrigin(0.5).setDepth(depth);
      return;
    }
    const c = Math.max(0, Math.min(this.deferredLabels.length - 1, Math.floor(x / 512)));
    this.deferredLabels[c]!.push({ x, y, text, style, depth });
  }

  /** Buckets static world scenery/props into 512 px spatial columns so offscreen objects are skipped by Phaser render! */
  private indexStaticWorldBuckets(startIndex: number): void {
    const dynamicObjs = new Set<Phaser.GameObjects.GameObject>();
    for (const g of this.guards) {
      dynamicObjs.add(g.sprite);
      dynamicObjs.add(g.cone);
      if (g.alertMark) dynamicObjs.add(g.alertMark);
    }
    for (const sl of this.searchlights) {
      dynamicObjs.add(sl.spot);
      dynamicObjs.add(sl.beam);
    }
    for (const car of this.trafficCars) {
      dynamicObjs.add(car.sprite);
      dynamicObjs.add(car.headlight);
    }
    if (this.vinschgerTrain) dynamicObjs.add(this.vinschgerTrain.sprite);
    if (this.cyberBoss) {
      dynamicObjs.add(this.cyberBoss.sprite);
      dynamicObjs.add(this.cyberBoss.shieldRing);
      dynamicObjs.add(this.cyberBoss.tag);
    }
    const wallXByObj = new Map<Phaser.GameObjects.GameObject, { x0: number; x1: number }>();
    for (const wv of this.wallVisuals.values()) {
      wallXByObj.set(wv.gfx, { x0: wv.rect.x, x1: wv.rect.x + wv.rect.w });
    }
    const maxBucket = this.staticBuckets.length - 1;
    const list = this.children.list;
    for (let i = startIndex; i < list.length; i++) {
      const obj = list[i]!;
      if (dynamicObjs.has(obj)) continue;
      if (obj instanceof Phaser.GameObjects.Image && obj.texture.key.startsWith('bz_terrain_c')) continue;
      if (typeof (obj as { setVisible?: unknown }).setVisible !== 'function') continue;
      const wallSpan = wallXByObj.get(obj);
      if (wallSpan) {
        const b0 = Math.max(0, Math.min(maxBucket, Math.floor(wallSpan.x0 / 512)));
        const b1 = Math.max(0, Math.min(maxBucket, Math.floor(wallSpan.x1 / 512)));
        for (let b = b0; b <= b1; b++) this.staticBuckets[b]!.push(obj as Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown });
        continue;
      }
      const posObj = obj as { x?: number; displayWidth?: number };
      const ox = posObj.x ?? 0;
      if (ox <= 0 && !(posObj.displayWidth && posObj.displayWidth > 0)) continue;
      const halfW = (posObj.displayWidth ?? 0) * 0.5;
      const b0 = Math.max(0, Math.min(maxBucket, Math.floor((ox - halfW) / 512)));
      const b1 = Math.max(0, Math.min(maxBucket, Math.floor((ox + halfW) / 512)));
      for (let b = b0; b <= b1; b++) {
        this.staticBuckets[b]!.push(obj as Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown });
      }
    }
  }

  /** Toggles visibility of 512 px static object buckets and materializes nearby deferred world signs only when crossing a chunk. */
  private updateSpatialCulling(centerX: number): void {
    const chunk = Math.max(0, Math.min(this.staticBuckets.length - 1, Math.floor(centerX / 512)));
    if (chunk === this.lastCullChunk) return;
    this.lastCullChunk = chunk;
    const minVisible = Math.max(0, chunk - 2);
    const maxVisible = Math.min(this.staticBuckets.length - 1, chunk + 2);

    // Materialize any deferred static world labels entering the ±2 chunk (~2560 px) window
    for (let b = minVisible; b <= maxVisible; b++) {
      const pending = this.deferredLabels[b]!;
      if (pending.length === 0) continue;
      for (const spec of pending) {
        const lbl = this.addWorldText(spec.x, spec.y, spec.text, spec.style).setOrigin(0.5).setDepth(spec.depth);
        this.staticBuckets[b]!.push(lbl);
      }
      pending.length = 0;
    }

    // First hide buckets outside window, then show buckets inside window (handles objects spanning 2 buckets cleanly!)
    for (let b = 0; b < this.staticBuckets.length; b++) {
      if (b >= minVisible && b <= maxVisible) continue;
      const bucket = this.staticBuckets[b]!;
      for (let i = 0; i < bucket.length; i++) {
        const obj = bucket[i]!;
        if (obj.scene && (obj as { visible?: boolean }).visible) obj.setVisible(false);
      }
    }
    for (let b = minVisible; b <= maxVisible; b++) {
      const bucket = this.staticBuckets[b]!;
      for (let i = 0; i < bucket.length; i++) {
        const obj = bucket[i]!;
        if (obj.scene && !(obj as { visible?: boolean }).visible) obj.setVisible(true);
      }
    }
  }

  private drawTerrainAndWorld(): void {
    const initialX = this.initData.editor
      ? 15620 - 640
      : Math.max(0, Math.min(BZ_WORLD_WIDTH - 1280, this.save.playerX - 640));
    const terrain = renderOrganicSuedtirolTerrain(this, this.world, initialX);
    this.terrainController = terrain;
    this.ambientMotes = terrain.motes;
    this.waterGlints = terrain.waterGlints;

    for (const r of this.world.regions) {
      // Authentic Bilingual South Tyrol Ortsschild at every valley entry!
      this.add.image(r.xMax - 120, 616, SCENERY_SPRITES.ortsschild).setScale(1).setDepth(604);
      this.addLazyWorldText(
        r.xMax - 120,
        586,
        `◄ ${r.bilingualSign}`,
        {
          fontFamily: 'ui-monospace, system-ui, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#1b2b4a',
          backgroundColor: '#f6f2e4f0',
          padding: { x: 6, y: 2 }
        },
        608
      );

      // Safehouse hollow + cozy warm twilight lantern halo
      this.add.image(r.safehouse.x, r.safehouse.y, SCENERY_SPRITES.leafPile).setScale(1.12).setDepth(r.safehouse.y);
      this.addLanternHalo(r.safehouse.x, r.safehouse.y - 6, 46, 0xffcc6b, 0.14);
      this.addLazyWorldText(
        r.safehouse.x,
        r.safehouse.y - 34,
        `⌂ ${r.safehouse.name}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9px',
          color: '#ffdf92',
          backgroundColor: '#0e221cd8',
          padding: { x: 4, y: 2 }
        },
        r.safehouse.y + 10
      );

      // Buddel-Tunnel station mound
      this.add.image(r.tunnel.x, r.tunnel.y, SCENERY_SPRITES.molehill).setScale(1.65).setDepth(r.tunnel.y);

      // GTA-style West border barrier (unlocked when region's Main Heist clears)
      if (r.westBorderX !== undefined) {
        const nextRegion = MAIN_HEISTS.find((h) => h.regionId === r.id)?.nextRegionId;
        const unlocked =
          nextRegion === 'reschensee'
            ? this.save.reschenseeUnlocked
            : nextRegion
              ? this.save.unlockedRegions.includes(nextRegion)
              : true;
        if (!unlocked && nextRegion) {
          const borderRect: WorldWall = {
            id: `border_${r.id}`,
            regionId: r.id,
            x: r.westBorderX - 10,
            y: 155,
            w: 20,
            h: BZ_WORLD_HEIGHT - 165,
            kind: 'fence'
          };
          const borderContainer = this.add.container(0, 0).setDepth(680);
          for (let py = borderRect.y + 22; py < borderRect.y + borderRect.h - 14; py += 42) {
            borderContainer.add(
              this.add.image(borderRect.x + 10, py, SCENERY_SPRITES.larchPostV).setScale(1)
            );
          }
          borderContainer.add([
            this.add.image(borderRect.x + 10, 660, SCENERY_SPRITES.stoneyGate).setScale(1),
            this.addWorldText(borderRect.x + 10, 622, '⛔ Hauptcoup', {
                fontFamily: 'system-ui, sans-serif',
                fontSize: '8.5px',
                fontStyle: 'bold',
                color: '#ffe3a8',
                backgroundColor: '#36161be6',
                padding: { x: 4, y: 1 }
              })
              .setOrigin(0.5)
          ]);
          this.wallVisuals.set(borderRect.id, { rect: borderRect, gfx: borderContainer, lockedBorder: nextRegion });
        }
      }
    }

    // Lush regional Südtirol pixel-art scenery from the packed scenery atlases
    this.placeRegionalScenery();

    // Signature pixel-art landmarks
    for (const lm of this.world.landmarks) {
      this.add
        .image(lm.x, lm.y, lm.textureKey)
        .setScale(lm.scale ?? 1)
        .setDepth(lm.depth ?? lm.y);
    }

    // Warm Vice-Südtirol dusk lantern halos at iconic compounds & Villa Sonnenschein
    for (const [lx, ly, lr, col] of [
      [15520, 355, 62, 0xffc96b], // Sexten Almhütte
      [13080, 445, 58, 0xffd27a], // Pustertal Coop
      [10680, 455, 66, 0xffa852], // Eisacktal Buschenschank
      [8280, 460, 64, 0x7ce0ff], // Kalterer Bootshaus
      [6050, 425, 68, 0xffb37a], // Meran Promenade lamp
      [3180, 295, 76, 0xffe07d], // Vinschgau Villa Sonnenschein
      [860, 240, 74, 0x8edbff], // Reschensee Moonlit Tower
      [9640, 355, 66, 0x8ce8ff], // Bozen Ötzi-Museum cryo glow
      [12120, 845, 86, 0xffc864] // Pustertal Musikkapelle Zeltfest marquee glow!
    ] as const) {
      this.addLanternHalo(lx, ly, lr, col, 0.15);
    }

    // Dedicated Bilingual BOZEN · BOLZANO Ortsschild + Pustertal Carved Krampus Mask prop!
    this.add.image(9755, 452, SCENERY_SPRITES.ortsschildBozen).setScale(1).setDepth(452);
    this.addLazyWorldText(
      9755,
      424,
      'BOZEN · BOLZANO',
      {
        fontFamily: 'ui-monospace, system-ui, sans-serif',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#1b2b4a',
        backgroundColor: '#f6f2e4f0',
        padding: { x: 5, y: 2 }
      },
      460
    );

    // Carved Krampus / Tuifl Mask behind the Pustertal barn (scares Kläff Bezos & guards!)
    this.add.image(13440, 415, SCENERY_SPRITES.krampusMask).setScale(1).setDepth(415);
    this.addLazyWorldText(
      13440,
      384,
      '👹 Krampus-Maske [F]',
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '8.5px',
        fontStyle: 'bold',
        color: '#ffce9e',
        backgroundColor: '#361318e0',
        padding: { x: 4, y: 1 }
      },
      425
    );

    // Musikkapelle Zeltfest label in Pustertal
    this.addLazyWorldText(
      12120,
      782,
      '🎺 Musikkapelle Zeltfest · -50 % Lärm',
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#ffe69e',
        backgroundColor: '#36181fe6',
        padding: { x: 5, y: 2 }
      },
      850
    );

    // Visible Villa Sonnenschein luxury upgrades (reflecting owned upgrades in real time!)
    this.syncVillaProps();

    // Cover patches: baked dappled terrain shadows + dense pixel-art bushes/reeds (no artificial flat green ovals!)
    // Neighbours in a row differ, as in a real field hedge.
    const bushKeys = [SCENERY_SPRITES.wildHedgeA, SCENERY_SPRITES.brambleBush, SCENERY_SPRITES.wildHedgeC, SCENERY_SPRITES.hazelBush,
      SCENERY_SPRITES.wildHedgeD, SCENERY_SPRITES.elderBush, SCENERY_SPRITES.wildHedgeB, SCENERY_SPRITES.dogRose];
    for (const [idx, c] of this.world.covers.entries()) {
      if (c.kind === 'pole_beans' || c.kind === 'pumpkins') {
        const [key, step, scale] = c.kind === 'pole_beans' ? [SCENERY_SPRITES.poleBeans, 34, 0.7] as const : [SCENERY_SPRITES.zucchini, 32, 0.95] as const;
        const count = Math.floor(c.w / step);
        for (let i = 0; i < count; i++) {
          const y = c.y + c.h * (i % 2 ? 0.72 : 0.94);
          this.add.image(c.x + (i + 0.5) * c.w / count, y, c.kind === 'pumpkins' && i % 2 ? SCENERY_SPRITES.pumpkinPair : key)
            .setOrigin(0.5, 0.94).setScale(scale).setDepth(y);
        }
        continue;
      }
      if (this.textures.exists(bushKeys[0]!)) {
        const count =
          c.kind === 'reeds'
            ? Math.max(6, Math.min(18, Math.round(c.w / 105)))
            : Math.max(2, Math.min(7, Math.round(c.w / 46)));
        for (let b = 0; b < count; b++) {
          const jitterX = ((b * 37 + idx * 19) % 21) - 10;
          const bx = c.x + ((b + 0.5) / count) * c.w + jitterX;
          if (c.kind === 'reeds' && Math.abs(bx - 8280) < 42) continue; // Keep Kalterer See boathouse jetty clear
          const by = c.y + c.h * (0.58 + ((b * 3 + idx) % 3) * 0.16);
          const scale = c.kind === 'reeds' ? 0.72 + (b % 2) * 0.1 : 0.78 + (b % 2) * 0.06;
          const bushKey = c.kind === 'cactus_shade' ? SCENERY_SPRITES.pricklyPear : bushKeys[(idx * 3 + b) % bushKeys.length]!;
          this.add.image(bx, by, bushKey).setOrigin(0.5, 0.92).setScale(scale).setFlipX((idx + b) % 3 === 1).setDepth(by);
        }
      }
    }

    // Crafted pixel-art Compound Walls, Dry-Stone Masonry, Weathered Larch Fences & Brass-Padlocked Gates
    for (const w of this.world.walls) {
      if (w.gateId && this.save.openedGates.includes(w.gateId)) continue;
      const container = this.add.container(0, 0).setDepth(w.kind === 'water' ? 20 : w.y + w.h);

      if (w.kind === 'water') {
        // Organic Alpine lakeshores are painted directly onto the baked terrain canvas; keep collision container invisible.
        this.wallVisuals.set(w.id, { rect: w, gfx: container });
        continue;
      }

      if (w.gateId) {
        const vertical = w.h > w.w;
        if (vertical) {
          container.add([
            this.add.image(w.x + w.w / 2, w.y + 16, SCENERY_SPRITES.larchPostV).setScale(0.88),
            this.add.image(w.x + w.w / 2, w.y + w.h - 16, SCENERY_SPRITES.larchPostV).setScale(0.88),
            this.add.image(w.x + w.w / 2, w.y + w.h / 2, SCENERY_SPRITES.stoneyGate).setScale(1)
          ]);
        } else {
          const side = w.gateId === 'gate_hq_gemuesegarten' ? SCENERY_SPRITES.speltenFence : SCENERY_SPRITES.dryStoneWall;
          container.add([
            this.add.image(w.x + 22, w.y + w.h / 2, side).setScale(side === SCENERY_SPRITES.speltenFence ? 0.72 : 0.54, side === SCENERY_SPRITES.speltenFence ? 0.75 : 0.96),
            this.add.image(w.x + w.w - 22, w.y + w.h / 2, side).setScale(side === SCENERY_SPRITES.speltenFence ? 0.72 : 0.54, side === SCENERY_SPRITES.speltenFence ? 0.75 : 0.96),
            this.add.image(w.x + w.w / 2, w.y + w.h / 2 - 4, SCENERY_SPRITES.stoneyGate).setScale(1)
          ]);
        }
      } else if (w.kind === 'stone') {
        container.add(drawSceneryRun(this, SCENERY_SPRITES.dryStoneWall, w.x, w.x + w.w, w.y + w.h / 2 + 13, 26));
      } else {
        const vertical = w.h > w.w;
        if (vertical) {
          const tileStep = 40;
          const count = Math.max(1, Math.ceil(w.h / tileStep));
          const actualStep = w.h / count;
          for (let i = 0; i < count; i++) {
            const sy = w.y + (i + 0.5) * actualStep;
            const tileScaleY = Math.min(1.08, Math.max(0.72, (actualStep + 4) / 44));
            container.add(
              this.add.image(w.x + w.w / 2, sy, SCENERY_SPRITES.larchPostV).setScale(1, tileScaleY)
            );
          }
        } else {
          container.add(drawSceneryRun(this, w.wattle ? SCENERY_SPRITES.speltenFence : SCENERY_SPRITES.larchFence, w.x, w.x + w.w, w.y + w.h / 2 + 13, 27));
        }
      }
      this.wallVisuals.set(w.id, { rect: w, gfx: container });
    }

    // Mossy dry-stone arched 13-cm hedgehog escape culverts
    for (const g of this.world.gaps) {
      this.add.image(g.x, g.y - 2, SCENERY_SPRITES.hedgehogGap).setScale(1).setDepth(g.y + 18);
    }

    // 4 Parked vehicle types (including South Tyrol Piaggio Ape 50, tractor, 1970s Oldtimer & last Schienenersatz-Bus!) for Stoney's Kabel-Menü
    const strainVehicleTextures: Record<string, string> = {
      suv: SCENERY_SPRITES.munichSuv,
      ebike: SCENERY_SPRITES.alpineEbike,
      vespa: SCENERY_SPRITES.vespaScooter,
      tractor: SCENERY_SPRITES.tractor
    };
    const vehicleScales: Record<string, number> = {
      [SCENERY_SPRITES.tractor]: 0.78,
      [SCENERY_SPRITES.ersatzbus]: 0.92,
      [SCENERY_SPRITES.piaggioApe]: 0.95,
      [SCENERY_SPRITES.munichSuv]: 0.94,
      [SCENERY_SPRITES.alpineEbike]: 1,
      [SCENERY_SPRITES.vespaScooter]: 1,
      [SCENERY_SPRITES.vintageOldtimer]: 0.96
    };
    for (const v of this.world.vehicles) {
      const texKey = v.textureKey ?? strainVehicleTextures[v.strain] ?? SCENERY_SPRITES.munichSuv;
      const badgeLabel =
        texKey === SCENERY_SPRITES.piaggioApe
          ? '⚡ APE 50'
          : texKey === SCENERY_SPRITES.ersatzbus
            ? '⚡ ERSATZBUS'
            : texKey === SCENERY_SPRITES.vintageOldtimer
              ? '⚡ OLDTIMER'
              : `⚡ ${v.strain.toUpperCase()}`;
      const vehScale = vehicleScales[texKey] ?? 0.95;
      const img = this.add.image(v.x, v.y, texKey).setScale(vehScale).setDepth(v.y);
      this.vehicleVisuals.set(v.id, { baseX: v.x, baseY: v.y, img });
      this.addLazyWorldText(
        v.x,
        v.y - 34,
        badgeLabel,
        {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '8.5px',
          color: '#a8ffdf',
          backgroundColor: '#0c221cd8',
          padding: { x: 4, y: 1 }
        },
        v.y + 8
      );
    }

    // Secret „Trüffelnase“ hidden buried Glitzerkram stashes (1 per region, illuminated on Schnüffeln!)
    for (const hs of HIDDEN_SNIFF_STASHES) {
      if (this.save.collectedStashes.includes(hs.id)) continue;
      const glow = this.add
        .circle(hs.x, hs.y, 7, 0xffe484, 0.16)
        .setStrokeStyle(1.2, 0xffdf78, 0.35)
        .setDepth(hs.y + 3);
      this.hiddenStashVisuals.set(hs.id, { ...hs, glow, collected: false });
    }

    // Use the same board and shells as the playable table in the clearing.
    if (!this.textures.exists('moss-snooker')) {
      const table = mossTable();
      const brush = table.getContext('2d')!;
      for (const ball of new MossFrame().balls) shell(brush, ball);
      this.textures.addCanvas('moss-snooker', table);
    }
    if (!this.textures.exists('kegel-lane')) this.textures.addCanvas('kegel-lane',laneSign());
    const {x:kx,y:ky} = KEGEL_LANE;
    this.add.image(kx,ky,'kegel-lane').setScale(.15,.115).setDepth(ky);
    this.addLazyWorldText(kx,ky-51,'Waldkegeln', {
      fontFamily:'system-ui', fontSize:'10px', color:'#ffe599', backgroundColor:'#11251ccc', padding:{x:4,y:2}
    },ky+1);
    const {x: mx, y: my} = MOSS_TABLE;
    this.add.image(mx,my,'moss-snooker').setScale(0.135,0.11).setDepth(my);
    this.addLazyWorldText(mx,my-32,'Moos-Snooker', {
      fontFamily:'system-ui', fontSize:'10px', color:'#ffe599', backgroundColor:'#11251ccc', padding:{x:4,y:2}
    },my+1);

    // Wooden stash crates (breakable by Hedgehog Kugel-Schub!)
    for (const c of this.world.crates) {
      if (this.save.brokenCrates.includes(c.id)) continue;
      const img = this.add.image(c.x, c.y, SCENERY_SPRITES.crate).setScale(1.12).setDepth(c.y);
      this.crateVisuals.set(c.id, img);
    }

    // High-ground loot drop bundles for Stoney
    for (const d of this.world.highDrops) {
      if (this.save.collectedStashes.includes(d.id)) continue;
      const marker = this.add.image(d.x, d.y, SCENERY_SPRITES.lootBundle).setScale(1).setDepth(d.y + 15);
      this.dropVisuals.set(d.id, marker);
    }

    // Riveted outdoor electrical cable boxes for Stoney sabotage
    for (const cb of this.world.cableBoxes) {
      const box = this.add.image(cb.x, cb.y, SCENERY_SPRITES.cableBox).setScale(1).setDepth(cb.y + 10);
      this.cableVisuals.set(cb.id, box);
    }

    // Hehler booths (Stefan Rabe & Sau'l Goodman) with real pixel-art characters
    for (const h of this.world.hehlers) {
      this.placeCharacterVisual(h.x, h.y, h.seller === 'stefan_rabe' ? 'Stefan Rabe' : 'Sau’l Goodman');
      this.addLazyWorldText(
        h.x,
        h.y - (h.seller === 'stefan_rabe' ? 40 : 72), // above the raven's head, above the boar's back
        `♦ ${h.name}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#ffe596',
          backgroundColor: '#12221dd9',
          padding: { x: 5, y: 2 }
        },
        h.y + 12
      );
    }

    // Side Quest givers (?) with real pixel-art characters + interactive root piles / glaring streetlamp
    for (const q of SIDE_QUESTS) {
      if (this.save.completedSideQuests.includes(q.id) || q.id === WEST_QUEST) continue;
      // Some already stand on their own meadow.
      if (q.id !== SECEDA_QUEST && q.id !== MANDLN_QUEST && q.id !== VILLNOESS_QUEST && q.id !== PRAGS_QUEST && q.id !== KARER_QUEST && q.id !== UHR_QUEST && q.id !== SPATZEN_QUEST) this.placeCharacterVisual(q.x, q.y, q.giver);
      const badgeOffsetY =
        q.id === 'sq_pfauragni_kaltern' || q.id === 'sq_wolf_meran' || q.id === 'sq_saul_kaltern' || q.id === 'sq_watten_eisacktal'
          ? -62
          : q.id === 'sq_kim_alm'
            ? -76 // clear of the cow's horns
            : q.id === SECEDA_QUEST || q.id === VILLNOESS_QUEST
              ? -58 // above the price board, and above the wool
              : q.id === KARER_QUEST || q.id === UHR_QUEST
              ? -80 // above the stump and the hat, and above the comb
              : q.id === SPATZEN_QUEST
              ? -54 // above a sparrow on a drum
              : -34;
      const badge = this.addWorldText(q.x, q.y + badgeOffsetY, `? ${q.giver}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9.5px',
          fontStyle: 'bold',
          color: '#a3ffe0',
          backgroundColor: '#102924e0',
          padding: { x: 5, y: 2 }
        })
        .setOrigin(0.5)
        .setDepth(q.y + 10);
      let rootPile: Phaser.GameObjects.Image | undefined;
      let lampGlow: Phaser.GameObjects.Arc | undefined;
      if (q.kind === 'tunnel') {
        rootPile = this.add.image(q.x + 34, q.y + 12, SCENERY_SPRITES.brushPile).setScale(0.76).setDepth(q.y + 12);
      } else if (q.id === 'sq_falter_white') {
        lampGlow = this.add.circle(q.x - 42, q.y - 8, 28, 0xfff3ad, 0.24).setStrokeStyle(1.5, 0xffdf78, 0.7).setDepth(q.y + 6);
        const box = this.add.image(q.x - 42, q.y + 14, SCENERY_SPRITES.cableBox).setScale(1).setDepth(q.y + 14);
        this.cableVisuals.set('cb_side_falter', box);
      } else if (q.id === 'sq_pfauragni_kaltern') {
        lampGlow = this.add.circle(q.x + 44, q.y - 24, 24, 0xffe6b0, 0.2).setDepth(q.y + 6);
        this.cableVisuals.set('cb_side_pfauragni',
          this.add.image(q.x + 44, q.y + 14, SCENERY_SPRITES.ringLight).setOrigin(0.5, 0.94).setDepth(q.y + 14));
      }
      this.sideQuestMarkers.set(q.id, { badge, rootPile, lampGlow });
    }

    // Inspectable satirical „BESETZT!“ rental ads
    for (const ad of RENTAL_ADS) {
      this.add.image(ad.x, ad.y, SCENERY_SPRITES.noticeBoard).setScale(0.95).setDepth(ad.y);
    }

    // 7 Scenic Südtirol Postcard camera viewpoints
    for (const pc of POSTCARD_SPOTS) {
      this.add.image(pc.x, pc.y, SCENERY_SPRITES.photoSpot).setScale(1).setDepth(pc.y);
      const got = this.save.collectedPostcards.includes(pc.id);
      const badge = this.addWorldText(pc.x, pc.y - 26, got ? '📸 ✓' : '📸 Aussicht', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '8.5px',
          fontStyle: 'bold',
          color: got ? '#a8f288' : '#ffe8a3',
          backgroundColor: '#0e221de0',
          padding: { x: 4, y: 1 }
        })
        .setOrigin(0.5)
        .setDepth(pc.y + 10);
      this.postcardMarkers.set(pc.id, { badge });
    }

    // Elon Maus's „ImmoMaus Cyber-Mäher MK-VI“ Vinschgau Finale Boss!
    if (!this.save.bossDefeated) {
      this.spawnCyberBoss();
    }

    // 3 Armored ImmoMaus Vaults (interactive Safe-Dial Cracking mini-game!)
    for (const v of HEIST_VAULTS) {
      if (this.save.crackedVaults.includes(v.id)) continue;
      const img = this.add.image(v.x, v.y, SCENERY_SPRITES.immoVault).setScale(1).setDepth(v.y);
      const badge = this.addWorldText(v.x, v.y - 28, `🔐 ${v.label}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '8.5px',
          fontStyle: 'bold',
          color: '#ffe594',
          backgroundColor: '#1a252be0',
          padding: { x: 4, y: 1 }
        })
        .setOrigin(0.5)
        .setDepth(v.y + 12);
      this.vaultMarkers.set(v.id, { img, badge });
    }

    // Ambient Proviant with real insect/grape/pear pixel sprites
    for (const [idx, p] of this.world.proviant.entries()) {
      let sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc;
      if (p.kind === 'beetle' && this.textures.exists(GROUND_BEETLE_SOFT_SHEET.key)) {
        const s = this.add.sprite(p.x, p.y, GROUND_BEETLE_SOFT_SHEET.key);
        setSpriteWorldScale(s);
        s.anims.createFromAseprite(GROUND_BEETLE_SOFT_SHEET.key);
        applyDirectionalSpriteFrame(s, GROUND_BEETLE_SOFT_SHEET, 'idle_e', false, idx % 4);
        s.setDepth(p.y);
        sprite = s;
      } else if (p.kind === 'worm' && this.textures.exists(EARTHWORM_SHEET.key)) {
        const s = this.add.sprite(p.x, p.y, EARTHWORM_SHEET.key);
        setSpriteWorldScale(s);
        s.anims.createFromAseprite(EARTHWORM_SHEET.key);
        applyDirectionalSpriteFrame(s, EARTHWORM_SHEET, 'idle_e', false, idx % 4);
        s.setDepth(p.y);
        sprite = s;
      } else if (p.kind === 'grasshopper') {
        sprite = this.add.image(p.x, p.y, SCENERY_SPRITES.grasshopper).setScale(1).setDepth(p.y);
      } else if (p.kind === 'grape') {
        sprite = this.add.image(p.x, p.y, idx % 2 ? SCENERY_SPRITES.weissburgunderGrape : SCENERY_SPRITES.vernatschGrape).setScale(1).setDepth(p.y);
      } else if (p.kind === 'palabirne') {
        sprite = this.add.image(p.x, p.y, SCENERY_SPRITES.palabirne).setScale(0.92).setDepth(p.y);
      } else {
        sprite = this.add.circle(p.x, p.y, 5, 0xffcc5c, 0.92).setStrokeStyle(1, 0x162018).setDepth(p.y);
      }
      this.proviantVisuals.set(p.id, {
        x: p.x,
        y: p.y,
        kind: p.kind,
        grams: p.grams,
        energy: p.energy,
        sprite,
        baseY: p.y,
        phase: idx * 0.7,
        collected: false
      });
    }

    // Guards & Vision Cones with real animated pixel-art sprites (DOG_SHEET, ROBOT_MOWER_SHEET, FOX_SHEET, guard-lantern)
    for (const g of this.world.guards) {
      const container = this.add.container(g.x, g.y).setDepth(g.y);
      const shadow = this.add.ellipse(0, 4, 30, 9, 0x0c1317, 0.36);
      container.add(shadow);

      let artSprite: Phaser.GameObjects.Sprite | undefined;
      let artSheet: SpriteSheetSpec | undefined;
      let artClip: string | undefined;

      if (g.kind === 'dog' && this.textures.exists(DOG_SHEET.key)) {
        artSheet = DOG_SHEET;
        artClip = 'trot';
      } else if (g.kind === 'mower' && this.textures.exists(ROBOT_MOWER_SHEET.key)) {
        artSheet = ROBOT_MOWER_SHEET;
        artClip = 'drive';
      } else if (g.kind === 'fox' && this.textures.exists(FOX_SHEET.key)) {
        artSheet = FOX_SHEET;
        artClip = 'fox_walk';
      }

      if (artSheet && artClip) {
        artSprite = this.add.sprite(0, 0, artSheet.key);
        artSprite.setOrigin(artSheet.anchor.x / artSheet.frame.width, artSheet.anchor.y / artSheet.frame.height);
        setSpriteWorldScale(artSprite);
        artSprite.anims.createFromAseprite(artSheet.key);
        applyDirectionalSpriteFrame(artSprite, artSheet, `${artClip}_e`, false, 0);
        container.add(artSprite);
      } else if (g.kind === 'lantern') {
        container.add(this.add.image(0, -14, SCENERY_SPRITES.guardLantern).setScale(1));
      } else {
        const bodyColor =
          g.kind === 'dog' ? 0x9e6f44 : g.kind === 'mower' ? 0x496170 : g.kind === 'fox' ? 0xd96b34 : 0xffe27a;
        container.add(this.add.ellipse(0, 0, 30, 18, bodyColor, 1).setStrokeStyle(1.5, 0x141a18));
      }

      const tagOffsetY = g.kind === 'dog' ? -58 : g.kind === 'fox' ? -48 : g.kind === 'lantern' ? -40 : -36;
      const startX = this.initData.editor ? 15620 : this.save.playerX;
      let tagAttached = false;
      if (Math.abs(g.x - startX) <= 1400) {
        const tag = this.addWorldText(0, tagOffsetY, g.name, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '8px',
          color: '#ffdfbf',
          backgroundColor: '#1f1215d4',
          padding: { x: 4, y: 1 }
        }).setOrigin(0.5);
        container.add(tag);
        tagAttached = true;
      }

      const cone = this.add.graphics().setDepth(g.y - 2);
      this.guards.push({
        def: g,
        x: g.x,
        y: g.y,
        heading: Math.atan2(g.patrolToY - g.y, g.patrolToX - g.x),
        forward: true,
        disabled: false,
        stunSec: 0,
        distractedBy: null,
        sprite: container,
        artSprite,
        artSheet,
        artClip,
        frameClock: 0,
        cone,
        tagAttached,
        tagOffsetY,
        alertText: ''
      });
    }

    // Sweeping Compound Hof-Flutlichter (Security Searchlights, short-circuited when Stoney chews the compound cable!)
    for (const [idx, h] of ALL_HEISTS.entries()) {
      const spot = this.add
        .circle(h.targetX, h.targetY + 80, 34, 0xffe07d, 0.2)
        .setStrokeStyle(1.8, 0xfff0b3, 0.55)
        .setDepth(2108);
      const beam = this.add.graphics().setDepth(2107);
      this.searchlights.push({
        questId: h.id,
        cx: h.targetX,
        cy: h.targetY + 92,
        sweepX: 95,
        sweepY: 32,
        radius: 34,
        phase: idx * 1.1,
        speed: 1.05 + idx * 0.08,
        disabled: false,
        spot,
        beam
      });
    }

    // Gentle living Südtirol valley twilight road traffic (brakes politely + horn for the Hedgehog)
    const trafficSpecs: readonly { tex: string; x: number; y: number; dir: 1 | -1; speed: number; minX: number; maxX: number }[] = [
      { tex: SCENERY_SPRITES.piaggioApeRoad, x: 15920, y: 654, dir: -1, speed: 52, minX: 12200, maxX: 16500 },
      { tex: SCENERY_SPRITES.piaggioApeRoad, x: 10900, y: 674, dir: 1, speed: 50, minX: 7300, maxX: 13900 },
      { tex: SCENERY_SPRITES.vintageOldtimerRoad, x: 5800, y: 652, dir: -1, speed: 58, minX: 2300, maxX: 8900 }
    ];
    for (const ts of trafficSpecs) {
      const sprite = this.add
        .image(ts.x, ts.y, ts.tex)
        .setScale(0.92)
        .setFlipX(ts.dir > 0)
        .setAlpha(0.92)
        .setDepth(ts.y);
      const headlight = this.add.graphics().setDepth(ts.y - 1);
      this.trafficCars.push({
        x: ts.x,
        y: ts.y,
        dir: ts.dir,
        speed: ts.speed,
        curSpeed: ts.speed,
        minX: ts.minX,
        maxX: ts.maxX,
        honkCooldown: 0,
        sprite,
        headlight,
        wheelFrames:
          ts.tex === SCENERY_SPRITES.piaggioApeRoad
            ? [SCENERY_SPRITES.piaggioApeRoad, SCENERY_SPRITES.piaggioApeRoad2]
            : [SCENERY_SPRITES.vintageOldtimerRoad, SCENERY_SPRITES.vintageOldtimerRoad2]
      });
    }

    // Electrified Vinschger Bahn (December 2026 direct Meran <-> Glurns/Mals rail line!)
    const railGfx = this.add.graphics().setDepth(182);
    railGfx.lineStyle(2, 0x5c6b73, 0.72).lineBetween(2150, 214, 6950, 214);
    railGfx.lineStyle(1.4, 0x7b8c94, 0.55).lineBetween(2150, 220, 6950, 220);
    // Overhead electric catenary wire + slender masts
    railGfx.lineStyle(1, 0xa8d4e6, 0.45).lineBetween(2150, 174, 6950, 174);
    for (let mx = 2280; mx <= 6900; mx += 380) {
      railGfx.lineStyle(2, 0x55646c, 0.65).lineBetween(mx, 172, mx, 218);
    }
    const trainSprite = this.add.image(4280, 196, SCENERY_SPRITES.vinschgerBahn).setScale(0.98).setDepth(215);
    this.vinschgerTrain = { sprite: trainSprite, x: 4280, dir: -1, chimeCooldown: 0 };

    // Cozy Eisacktal Törggelen Keschtn-Röster & „Siaßer“ barrel stand (energy boost + Stoney banter!)
    if (this.textures.exists(SCENERY_SPRITES.chestnutRoaster)) {
      this.add.image(11200, 760, SCENERY_SPRITES.chestnutRoaster).setOrigin(0.5, 0.9).setScale(0.95).setDepth(760);
    }
    this.addLazyWorldText(
      11200,
      717,
      '🌰 Keschtn & Sußer',
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#ffe8b8',
        backgroundColor: '#361c10d6',
        padding: { x: 4, y: 1 }
      },
      2175
    );

    // Subtle „Walther-Maus-Park“ glossy mall caption next to Bozen Laubengasse
    this.addLazyWorldText(
      9835,
      290,
      '🏢 Walther-Maus-Park · Bozen',
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#dff6ff',
        backgroundColor: '#132736d6',
        padding: { x: 4, y: 1 }
      },
      2175
    );

    // Antholz 2026 Biathlon Stand caption
    this.addLazyWorldText(
      12580,
      785,
      '🎯 Antholz Biathlon 2026',
      {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fff2cc',
        backgroundColor: '#1c2f44de',
        padding: { x: 5, y: 2 }
      },
      2175
    );
  }

  /** Stamps handcrafted Südtirol scenery sprites across every valley region. */
  private placeRegionalScenery(): void {
    const stamp = (key: string, x: number, y: number, scale = 0.85, depth?: number) => {
      if (!this.textures.exists(key)) return;
      this.add.image(x, y, key).setOrigin(0.5, 0.92).setScale(scale).setDepth(depth ?? y);
    };

    // 1. Sexten · Drei Zinnen: larches, spruces, stone pines, marmot burrow, AVS trail marker, Almhütte
    for (const [x, y] of [[14620, 270], [14890, 290], [16090, 285], [16240, 285], [16560, 860], [14580, 960]] as const) {
      stamp(x % 40 === 0 ? SCENERY_SPRITES.larchTree : SCENERY_SPRITES.spruceTree, x, y, 0.82);
    }
    stamp(SCENERY_SPRITES.stonePine, 16320, 260, 0.85);
    stamp(SCENERY_SPRITES.marmotBurrow, 14970, 445, 0.9);
    stamp(SCENERY_SPRITES.avsMarker, 15810, 625, 0.9);

    // 2. Pustertal: giant linden, chicken coop, doghouse, hay barn, modern house, cows
    stamp(SCENERY_SPRITES.giantLinden, 12360, 285, 0.78);
    stamp(SCENERY_SPRITES.chickenCoop, 13080, 445, 0.85);
    stamp(SCENERY_SPRITES.doghouse, 12860, 585, 0.9);
    stamp(SCENERY_SPRITES.dogWarningSign, 13350, 620, 0.95);
    stamp(SCENERY_SPRITES.hayBarn, 14150, 872, 0.78);
    for (const [key, x, y] of [[SCENERY_SPRITES.stonePine, 13474, 330], [SCENERY_SPRITES.larchTree, 13522, 492], [SCENERY_SPRITES.larchTree, 14262, 452], [SCENERY_SPRITES.spruceTree, 14210, 536], [SCENERY_SPRITES.spruceTree, 13458, 250]] as const) stamp(key, x, y, 0.8);
    stamp(SCENERY_SPRITES.driftwood, 14094, 540, 0.8);
    stamp(SCENERY_SPRITES.modernHouse, 13740, 880, 0.72);
    stamp(SCENERY_SPRITES.sleepingCow, 12610, 372, 0.85);

    // The Bauerngarten: beds in rows, with the paths between them clear for paws and robots.
    for (const [key, x, y, scale] of [
      [SCENERY_SPRITES.tomato, 12262, 416, 0.66], [SCENERY_SPRITES.tomato, 12300, 412, 0.7],
      [SCENERY_SPRITES.poleBeans, 12196, 418, 0.74],
      [SCENERY_SPRITES.cabbageRow, 12128, 500, 0.72], [SCENERY_SPRITES.leekRow, 12252, 500, 0.72],
      [SCENERY_SPRITES.scarecrow, 12192, 512, 0.86],
      [SCENERY_SPRITES.redCabbage, 12032, 588, 0.72], [SCENERY_SPRITES.butterhead, 12064, 588, 0.8],
      [SCENERY_SPRITES.redCabbage, 12096, 588, 0.72], [SCENERY_SPRITES.butterhead, 12128, 588, 0.8],
      [SCENERY_SPRITES.rainbowChard, 12034, 452, 0.72],
      [SCENERY_SPRITES.rainBarrel, 12012, 480, 0.9],
      [SCENERY_SPRITES.sunflower, 12362, 372, 0.72], [SCENERY_SPRITES.sunflower, 12326, 366, 0.62],
      [SCENERY_SPRITES.compostHeap, 12440, 520, 0.9], [SCENERY_SPRITES.wheelbarrow, 12446, 590, 0.86],
      [SCENERY_SPRITES.noticeBoard, 12334, 640, 0.86]
    ] as const) stamp(key, x, y, scale);
    this.addLazyWorldText(12340, 602, 'DIETENHEIM · TEODONE\n🥬 ImmoMaus Gemüse-Abo · 89 Käfer/Monat', {
      align: 'center',
      fontFamily: 'system-ui, sans-serif',
      fontSize: '8px',
      fontStyle: 'bold',
      color: '#efffd6',
      backgroundColor: '#1d3216de',
      padding: { x: 4, y: 1 }
    }, 2175);

    // 3. Eisacktal: golden chestnut trees, Torggl hut, chestnut roaster, wine barrels, wayside cross, lanterns
    for (const [x, y, key] of [
      [9820, 285, SCENERY_SPRITES.chestnutAncient],
      [10796, 292, SCENERY_SPRITES.chestnutAmber],
      [11846, 300, SCENERY_SPRITES.chestnutGold],
      [9920, 955, SCENERY_SPRITES.chestnutRusset]
    ] as const) {
      stamp(key, x, y, 0.8);
    }
    stamp(SCENERY_SPRITES.grapeTub, 10530, 445, 0.9);

    // The larch meadow of the Stoanerne Mandln, above Meran
    for (const [key, x, y, scale] of [
      [SCENERY_SPRITES.larchTree, 6742, 432, 0.8], [SCENERY_SPRITES.larchTree, 6846, 358, 0.7],
      [SCENERY_SPRITES.stonePine, 6904, 352, 0.8], [SCENERY_SPRITES.larchTree, 6996, 360, 0.86],
      [SCENERY_SPRITES.larchTree, 7078, 432, 0.76],
      [SCENERY_SPRITES.juniper, 6752, 596, 0.8], [SCENERY_SPRITES.juniper, 7066, 600, 0.7]
    ] as const) stamp(key, x, y, scale);
    for (const [x, y] of [[6872, 508], [6980, 478], [6926, 606], [6790, 566]] as const) stamp(SCENERY_SPRITES.autumnCrocus, x, y, 0.8, 18);
    stamp(SCENERY_SPRITES.grapeTubWhite, 10578, 449, 0.9);
    stamp(SCENERY_SPRITES.chestnutRoaster, 10570, 560, 0.95);
    stamp(SCENERY_SPRITES.barrelStack, 10860, 555, 0.9);
    stamp(SCENERY_SPRITES.waysideCross, 11420, 610, 0.9);
    stamp(SCENERY_SPRITES.lantern, 10314, 614, 0.95);
    // The Karersee: a railing, and what storm and beetles have left of the wood beside it.
    drawSceneryRun(this, SCENERY_SPRITES.karerGelaender, RAILING.left, RAILING.right, RAILING.y, 26);
    for (const [key, x, y, scale] of [
      [SCENERY_SPRITES.kaeferfichte, 9954, 482, 0.9], [SCENERY_SPRITES.kaeferfichte, 9978, 520, 1], [SCENERY_SPRITES.kaeferfichte, 9984, 606, 0.8],
      [SCENERY_SPRITES.spruceTree, 9946, 244, 0.8], [SCENERY_SPRITES.spruceTree, 9948, 398, 0.7], [SCENERY_SPRITES.spruceTree, 10388, 252, 0.8],
      [SCENERY_SPRITES.mossyStump, 9956, 566, 0.9], [SCENERY_SPRITES.spruceTree, 10356, 480, 0.7]
    ] as const) stamp(key, x, y, scale);

    // 4. Kalterer See & Überetsch: red and white vines, rowing boat, sleeping swan, winery, lily pads
    for (const [key, left, right, y, height] of [
      [SCENERY_SPRITES.pergolaRow, 7360, 7660, 300, 68],
      [SCENERY_SPRITES.pergolaWeissburgunder, 7760, 7990, 300, 68],
      [SCENERY_SPRITES.vineRowTraminer, 8570, 8820, 250, 50],
      [SCENERY_SPRITES.vineRowLagrein, 8590, 8840, 308, 50],
      [SCENERY_SPRITES.pergolaRow, 8900, 9076, 300, 68],
      // The slopes above Klausen grow white: Kerner on wires, one row of red below it.
      [SCENERY_SPRITES.vineRowKerner, 10420, 10580, 245, 50],
      [SCENERY_SPRITES.vineRowKerner, 10850, 11010, 245, 50],
      [SCENERY_SPRITES.vineRowLagrein, 10840, 11000, 303, 50]
    ] as const) {
      drawSceneryRun(this, key, left, right, y, height);
    }
    stamp(SCENERY_SPRITES.modernWinery, 9160, 310, 0.72);
    stamp(SCENERY_SPRITES.rowingBoat, 8150, 1150, 0.9, 1150);
    stamp(SCENERY_SPRITES.sleepingSwan, 8640, 1170, 0.9, 1170);
    stamp(SCENERY_SPRITES.lilyPads, 7740, 1165, 0.9, 1165);

    // 5. Meran · Tappeinerweg: Mediterranean palms, cypresses, olive trees, agave, Pulverturm, benches, hail nets, E-bike charger
    for (const [x, y, key] of [
      [4972, 285, SCENERY_SPRITES.hempPalm],
      [5240, 270, SCENERY_SPRITES.cypress],
      [5540, 285, SCENERY_SPRITES.hempPalm],
      [6140, 285, SCENERY_SPRITES.hempPalm],
      [6606, 285, SCENERY_SPRITES.oliveTree],
      [6780, 290, SCENERY_SPRITES.cypress]
    ] as const) {
      stamp(key, x, y, 0.85);
    }
    stamp(SCENERY_SPRITES.agave, 5420, 345, 0.9);
    stamp(SCENERY_SPRITES.promenadeBench, 6280, 345, 0.9);
    stamp(SCENERY_SPRITES.promenadeLamp, 6050, 425, 0.9);
    stamp(SCENERY_SPRITES.hailNetRow, 5020, 920, 0.85);
    stamp(SCENERY_SPRITES.appleTreeGrand, 6680, 955, 0.8);
    stamp(SCENERY_SPRITES.ebikeCharger, 5580, 935, 0.9);

    // 6. Vinschgau · Glurns Palabirnen-Streuobstwiese & Sonnenberg: heritage orchard pear trees, prickly-pear cacti, Waal & Waalschelle!
    for (const [x, y] of [[2420, 360], [2780, 345], [3440, 345], [4104, 412], [2540, 780], [3460, 780]] as const) {
      stamp(SCENERY_SPRITES.appleTreeGrand, x, y, 0.78);
      this.add.image(x - 16, y - 54, SCENERY_SPRITES.palabirne).setScale(0.82).setDepth(y + 2);
      this.add.image(x + 14, y - 48, SCENERY_SPRITES.palabirne).setScale(0.82).setDepth(y + 2);
      this.add.image(x - 2, y - 72, SCENERY_SPRITES.palabirne).setScale(0.78).setDepth(y + 2);
    }
    for (const [x, y] of [[2084, 300], [2680, 295], [3620, 305], [4080, 295], [2280, 880]] as const) {
      stamp(SCENERY_SPRITES.pricklyPear, x, y, 0.95);
    }
    for (const [x, y] of [[2480, 275], [4020, 285], [4470, 320]] as const) {
      stamp(SCENERY_SPRITES.juniper, x, y, 0.9);
    }
    stamp(SCENERY_SPRITES.waalFlume, 2840, 628, 0.88);
    stamp(SCENERY_SPRITES.waalschelle, 2760, 626, 0.95);
    stamp(SCENERY_SPRITES.waalschelle, 3540, 626, 0.9);
    stamp(SCENERY_SPRITES.waalerHut, 4260, 340, 0.82);
    stamp(SCENERY_SPRITES.insectHotel, 3015, 290, 0.95);
    stamp(SCENERY_SPRITES.leafPile, 3345, 290, 0.95);

    // 7. Hidden Reschensee: stone pines, driftwood, stepping stones, wayside shrine
    stamp(SCENERY_SPRITES.stonePine, 420, 480, 0.85);
    stamp(SCENERY_SPRITES.stonePine, 1420, 470, 0.85);
    stamp(SCENERY_SPRITES.driftwood, 640, 425, 0.9);
    stamp(SCENERY_SPRITES.waysideShrine, 1340, 620, 0.9);
  }

  private addLanternHalo(x: number, y: number, radius: number, color: number, alpha: number): void {
    this.lanternHalos.push({ x, y, radius, color, baseAlpha: alpha, phase: (x + y) * 0.01 });
  }

  private placeCharacterVisual(x: number, y: number, name: string): void {
    this.add.ellipse(x, y + 4, 24, 7, 0x0b1214, 0.36).setDepth(y - 1);
    const makeSheetSprite = (sheet: SpriteSheetSpec, tag: string) => {
      if (!this.textures.exists(sheet.key)) return false;
      const s = this.add.sprite(x, y, sheet.key);
      s.setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
      setSpriteWorldScale(s);
      // The clips live on the sprite: without them every NPC stays on its first frame, facing us.
      s.anims.createFromAseprite(sheet.key);
      applyDirectionalSpriteFrame(s, sheet, tag, false, 0);
      s.setDepth(y);
      this.animatedNpcs.push({ obj: s, baseY: y, phase: (x + y) * 0.013, sheet, tag });
      return true;
    };
    if (name === 'Stefan Rabe' && makeSheetSprite(RAVEN_SHEET, 'idle_e')) return;
    if (name === 'Bill Murmel' && makeSheetSprite(MARMOT_SHEET, 'whistle_e')) return;
    if (name === 'Chiara Pfauragni' && makeSheetSprite(PEACOCK_SHEET, 'idle_sw')) return;
    if (name === 'Watten-Runde') {
      this.add.image(x, y - 4, SCENERY_SPRITES.wattenBarrel).setScale(1).setDepth(y + 2);
      if (this.textures.exists(BADGER_SHEET.key)) {
        const b = this.add.sprite(x - 82, y + 4, BADGER_SHEET.key);
        b.setOrigin(BADGER_SHEET.anchor.x / BADGER_SHEET.frame.width, BADGER_SHEET.anchor.y / BADGER_SHEET.frame.height);
        setSpriteWorldScale(b);
        b.anims.createFromAseprite(BADGER_SHEET.key);
        applyDirectionalSpriteFrame(b, BADGER_SHEET, 'badger_idle_e', false, 0);
        b.setDepth(y + 1);
        this.animatedNpcs.push({ obj: b, baseY: y + 4, phase: 0.4, sheet: BADGER_SHEET, tag: 'badger_idle_e' });
      }
      if (this.textures.exists(FOX_SHEET.key)) {
        const f = this.add.sprite(x + 72, y + 4, FOX_SHEET.key);
        f.setOrigin(FOX_SHEET.anchor.x / FOX_SHEET.frame.width, FOX_SHEET.anchor.y / FOX_SHEET.frame.height);
        setSpriteWorldScale(f);
        f.anims.createFromAseprite(FOX_SHEET.key);
        applyDirectionalSpriteFrame(f, FOX_SHEET, 'fox_idle_w', false, 0);
        f.setDepth(y + 1);
        this.animatedNpcs.push({ obj: f, baseY: y + 4, phase: 1.9, sheet: FOX_SHEET, tag: 'fox_idle_w' });
      }
      return;
    }
    if (name === 'Antholz Biathlon 2026') {
      this.add.circle(x, y, 10, 0xffe07d, 0.25).setStrokeStyle(1.8, 0xfff0b8, 0.9).setDepth(y);
      return;
    }
    if (name === 'Wolf mit Klemmbrett') {
      if (!makeSheetSprite(WOLF_SHEET, 'sit_e')) {
        this.add.circle(x, y, 12, 0x4c5a66, 0.92).setStrokeStyle(1.5, 0xffd479).setDepth(y);
      }
      if (!this.save.completedSideQuests.includes('sq_wolf_meran')) {
        this.wolfLaserFence = this.add
          .rectangle(x - 38, y - 4, 8, 52, 0xff4c4c, 0.55)
          .setStrokeStyle(1.5, 0xffd166, 0.9)
          .setDepth(y + 1);
      }
      return;
    }
    if (name === 'Bozen · Ötzi-Museum' || name === 'Waalschelle' || name === 'Alt-Graun Ufer') {
      this.add.circle(x, y, 10, 0xffe07d, 0.25).setStrokeStyle(1.8, 0xfff0b8, 0.9).setDepth(y);
      return;
    }
    if (name === 'Elon Maus' && makeSheetSprite(WOOD_MOUSE_SHEET, 'idle_s')) return;
    if (name === 'Rosi' || name === 'Rosi Haselhoff') {
      this.add.image(x + 36, y + 4, SCENERY_SPRITES.rosiLifeguard).setScale(1).setDepth(y + 1);
      if (makeSheetSprite(DORMOUSE_SHEET, 'idle_s')) return;
    }
    if (name === 'Falter White' && makeSheetSprite(MOTH_SHEET, 'fly_s')) return;
    if (name === 'Igel Pop' && makeSheetSprite(HEDGEHOG_OPT_SHEET, 'idle_s')) return;
    if (name === 'Buddel Spencer' && makeSheetSprite(MOLE_SHEET, 'idle_s')) return;
    if (name === 'Sau’l Goodman' && makeSheetSprite(BOAR_SHEET, 'idle_e')) return;
    if (name === 'Kim Kuhdashian' && this.textures.exists(SCENERY_SPRITES.standingCow)) {
      const cow = this.add.image(x, y, SCENERY_SPRITES.standingCow).setOrigin(0.5, 0.9).setScale(0.75).setDepth(y);
      this.animatedNpcs.push({ obj: cow, baseY: y, phase: 1.4 });
      return;
    }
    this.add.circle(x, y, 12, 0x2d6856, 0.92).setStrokeStyle(1.5, 0xffd479).setDepth(y);
  }

  /** Renders purchased/unlocked Vinschgau Villa Sonnenschein luxury props live around the sanctuary! */
  private syncVillaProps(): void {
    const placements: Record<VillaUpgradeId, { key: string; x: number; y: number; scale?: number; depth?: number }> = {
      moos_teppich: { key: SCENERY_SPRITES.villaMoos, x: 3180, y: 348, scale: 1 },
      sonnenstein_lounge: { key: SCENERY_SPRITES.villaLounge, x: 3090, y: 336, scale: 1 },
      insekten_bar: { key: SCENERY_SPRITES.villaBar, x: 3270, y: 336, scale: 1 },
      glitzer_leuchter: { key: SCENERY_SPRITES.villaLeuchter, x: 3180, y: 218, scale: 1, depth: 322 },
      reschen_trophaee: { key: SCENERY_SPRITES.villaReschen, x: 3252, y: 272, scale: 1, depth: 322 },
      marende_tafel: { key: SCENERY_SPRITES.marendeBoard, x: 3145, y: 378, scale: 1 }
    };
    for (const id of this.save.villaUpgrades) {
      if (this.villaPropVisuals.has(id)) continue;
      const spec = placements[id];
      const img = this.add.image(spec.x, spec.y, spec.key).setScale(spec.scale ?? 1).setDepth(spec.depth ?? spec.y + 8);
      this.villaPropVisuals.set(id, img);
    }
  }

  /** Crops directly to the sprite's drawn pixel bounds using real Aseprite frameTags and caches PNG data URLs. */
  private resolveSpeakerPortrait(who: string): string | null {
    const cached = this.portraitCache.get(who);
    if (cached) return cached;
    const resolveTagFrame = (key: string, tagName?: string, offset = 0): string | undefined => {
      if (!tagName) return undefined;
      const json = this.cache.json.get(key) as { meta?: { frameTags?: Array<{ name: string; from: number; to: number }> } } | undefined;
      const tag = json?.meta?.frameTags?.find((t) => t.name === tagName);
      if (tag) return String(Math.min(tag.to, tag.from + offset));
      const tex = this.textures.get(key);
      return tex.has('0') ? '0' : undefined;
    };
    const croppedPic = (key: string, tagName?: string, offset = 0): string | null => {
      if (!this.textures.exists(key)) return null;
      const frameName = resolveTagFrame(key, tagName, offset);
      const frame = this.textures.getFrame(key, frameName);
      if (!frame || frame.source.isGLTexture) return null;
      const img = frame.source.image as CanvasImageSource | null;
      if (!img) return null;
      const size = Math.max(frame.cutWidth, frame.cutHeight) + 6;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return framePicture(this.textures, key, frameName) || null;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        img,
        frame.cutX,
        frame.cutY,
        frame.cutWidth,
        frame.cutHeight,
        Math.round((size - frame.cutWidth) / 2),
        Math.round((size - frame.cutHeight) / 2),
        frame.cutWidth,
        frame.cutHeight
      );
      const url = canvas.toDataURL();
      if (url) this.portraitCache.set(who, url);
      return url;
    };
    if (who === 'Ich' || who === 'Igel Pop' || who === KUNO) return croppedPic(HEDGEHOG_OPT_SHEET.key, 'idle_e', 0);
    if (who === 'Stoney') return croppedPic(MARTEN_SHEET.key, 'idle_e', 0);
    if (who === 'Elon Maus') return croppedPic(WOOD_MOUSE_SHEET.key, 'idle_s', 0);
    if (who === 'Dalai Lahm') return croppedPic(GARDEN_SNAIL_SHEET.key, 'idle_e', 0);
    if (who === 'Hennifer Lopez') return croppedPic(HEN_SHEET.key, 'idle_e', 0);
    if (who === 'Rosi' || who === 'Rosi Haselhoff') return croppedPic(DORMOUSE_SHEET.key, 'idle_s', 0);
    if (who === 'Falter White') return croppedPic(MOTH_SHEET.key, 'fly_s', 0);
    if (who === 'Sepp der Schlaudachs') return croppedPic(BADGER_SHEET.key, 'badger_idle_e', 0);
    if (who === 'Buddel Spencer') return croppedPic(MOLE_SHEET.key, 'idle_s', 0);
    if (who === 'Sau’l Goodman') return croppedPic(BOAR_SHEET.key, 'idle_e', 0);
    if (who === 'Gitti die Fuchs-Wirtin') return croppedPic(FOX_SHEET.key, 'fox_idle_w', 0);
    if (who === 'Stefan Rabe') return croppedPic(RAVEN_SHEET.key, 'idle_e', 0);
    if (who === 'Murmel Monroe') return croppedPic(MARMOT_SHEET.key, 'idle_s', 0);
    if (who === 'Platz 37') return croppedPic(DORMOUSE_SHEET.key, 'idle_e', 0);
    if (who === 'Platz 38') return croppedPic(HEN_SHEET.key, 'idle_s', 0);
    if (who === 'Platz 39') return croppedPic(COMMON_TOAD_SHEET.key, 'idle_e', 0);
    if (WEST_PORTRAITS[who]) return croppedPic(WEST_PORTRAITS[who]!);
    if (who === 'Tschilp Collins') return croppedPic(SPARROW_SHEET.key, 'sing_e', 2);
    if (who === 'Spatz Domino') return croppedPic(SPARROW_SHEET.key, 'idle_s', 0);
    if (who === 'Fan mit Fahne') return croppedPic(HEN_SHEET.key, 'idle_e', 0);
    if (who === 'Fan mit Hut') return croppedPic(MARMOT_SHEET.key, 'idle_e', 0);
    if (who === 'Liedtafel') return croppedPic(SCENERY_SPRITES.liedtafel);
    if (who === 'Hahn Solo') return croppedPic(SCENERY_SPRITES.hahn);
    if (who === 'Hausordnung') return croppedPic(SCENERY_SPRITES.hausordnung);
    if (who === 'Zelt eins') return croppedPic(DORMOUSE_SHEET.key, 'idle_e', 0);
    if (who === 'Zelt zwei') return croppedPic(SPARROW_SHEET.key, 'idle_e', 0);
    if (who === 'Zelt drei') return croppedPic(COMMON_TOAD_SHEET.key, 'idle_e', 0);
    if (who === 'Harry Rindini') return croppedPic(SCENERY_SPRITES.kupferstecher);
    if (who === 'Sting') return croppedPic(SCENERY_SPRITES.rangerHornisse);
    if (who === 'Drohne Johnson' || who === 'Zweite Drohne') return croppedPic(SCENERY_SPRITES.drohne);
    if (who === 'Nixole Kidman') return croppedPic(SCENERY_SPRITES.nixe);
    if (who === 'Einhorn') return croppedPic(SCENERY_SPRITES.gastEinhorn);
    if (who === 'Eiskönigin') return croppedPic(SCENERY_SPRITES.gastPrinzessin);
    if (who === 'Terence Murmel') return croppedPic(MARMOT_SHEET.key, 'idle_sw', 0);
    if (who === 'Die Alte vom Tor') return croppedPic(MARMOT_SHEET.key, 'idle_s', 0);
    if (who === 'Schwan-Claude Van Damme') return croppedPic(SCENERY_SPRITES.schwan);
    if (who === 'Gast' || who === 'Dritter Gast') return croppedPic(HEN_SHEET.key, 'idle_w', 0);
    if (who === 'Zweiter Gast') return croppedPic(SPARROW_SHEET.key, 'idle_w', 0);
    if (who === 'Käpt’n Jack Spatz') return croppedPic(SPARROW_SHEET.key, 'idle_e', 0);
    if (who === 'Fahrgast 23' || who === 'Gackie Kennedy') return croppedPic(HEN_SHEET.key, 'idle_w', 0);
    if (who === 'Fahrgast 14') return croppedPic(HEN_SHEET.key, 'idle_se', 0);
    if (who === 'Der Bus') return croppedPic(SCENERY_SPRITES.blitzBus);
    if (who === 'Krötney Spears') return croppedPic(COMMON_TOAD_SHEET.key, 'idle_e', 0);
    if (who === 'Bill Murmel') return croppedPic(MARMOT_SHEET.key, 'whistle_e', 3);
    if (who === 'Chiara Pfauragni') return croppedPic(PEACOCK_SHEET.key, 'idle_sw', 0);
    if (who === 'Wolf mit Klemmbrett') return croppedPic(WOLF_SHEET.key, 'sit_e', 0);
    if (who === 'Gwen Stutefani') return croppedPic(HAFLINGER_SHEET.key, 'idle_sw', 0);
    if (who === 'Schafkira' || who === 'Mähdonna' || who === 'Elton Schur') return croppedPic(BRILLENSCHAF_SHEET.key, 'idle_sw', 0);
    if (who === 'Kim Kuhdashian') return croppedPic(SCENERY_SPRITES.standingCow);
    return null;
  }

  private createStoneyVisuals(): void {
    this.stoneyShadow = this.add.ellipse(this.stoney.x, this.stoney.y + 4, 26, 8, 0x0c1317, 0.38).setDepth(this.stoney.y - 2);
    this.stoneyAura = this.add
      .circle(this.stoney.x, this.stoney.y - 6, 18, 0xffc857, 0.16)
      .setStrokeStyle(1.5, 0xffdf88, 0.7)
      .setVisible(false)
      .setDepth(this.stoney.y - 1);

    if (this.textures.exists(MARTEN_SHEET.key)) {
      const sprite = this.add.sprite(this.stoney.x, this.stoney.y, MARTEN_SHEET.key);
      sprite.setOrigin(
        MARTEN_SHEET.anchor.x / MARTEN_SHEET.frame.width,
        MARTEN_SHEET.anchor.y / MARTEN_SHEET.frame.height
      );
      setSpriteWorldScale(sprite);
      // The clips live on the sprite: without them every frame lookup falls through and Stoney glides.
      sprite.anims.createFromAseprite(MARTEN_SHEET.key);
      this.stoneySprite = sprite;
    } else {
      this.stoneySprite = this.add
        .rectangle(this.stoney.x, this.stoney.y, 26, 12, 0x8b6b52)
        .setStrokeStyle(1.5, 0xf7ebd2);
    }
    this.stoneySprite.setDepth(this.stoney.y);
  }

  public update(_time: number, deltaMs: number): void {
    const cam = this.cameras.main;
    const camView = cam.worldView;
    if (camView.width > 0) {
      this.terrainController?.stream(camView.x, camView.width);
      this.customPaint?.sync(camView);
      this.updateSpatialCulling(camView.centerX);
    }
    if (this.worldEditor) {
      if (this.hud.isDialogueOpen) {
        const input = this.inputController.sample();
        if (input.interactPressed || input.sniffPressed) this.hud.advanceDialogue();
      }
      return;
    }
    const dt = Math.min(0.05, deltaMs / 1000);
    // Keep the same follow time at 30, 60 and 120 Hz.
    cam.setLerp(1 - Math.pow(0.86, deltaMs / (1000 / 60)));
    const input = this.inputController.sample();

    // Adaptive Südtirol FM & automatic Hof-Alarm tension bass pulse
    this.audio.tickMusic(dt, this.alarm.stars, this.modalPaused || this.hud.isDialogueOpen || ((this.mandln.hush || this.villnoess.hush || this.prags.hush || this.karer.watching || this.west.silent) && !this.alarm.stars));

    if (this.hud.isDialogueOpen) {
      // The second half of a nervous double press must not skip the first line.
      if ((input.interactPressed || input.sniffPressed) && this.dialogueOpenSec > 0.15) this.hud.advanceDialogue();
      this.dialogueOpenSec += dt;
      this.lastTalk.agoSec = 0;
      this.haltPlayer();
      return;
    }
    this.dialogueOpenSec = 0;
    this.lastTalk.agoSec += dt;
    if (input.pausePressed) {
      if (this.hud.isModalOpen) this.hud.closeModal();
      else this.hud.openPause(this.save);
      return;
    }
    if (input.mapPressed || input.notesPressed) {
      if (this.hud.isModalOpen) this.hud.closeModal();
      else this.hud.openMap(this.save);
      return;
    }
    if (input.radioPressed && !this.modalPaused) {
      const station = this.audio.cycleStation();
      this.hud.showRadioToast(station);
    }
    if (this.modalPaused) {
      this.haltPlayer();
      return;
    }

    this.showFirstTrail();
    this.scoutSeconds = Math.max(0, this.scoutSeconds - dt);
    const foot = this.hedgehog.getFootPosition();
    const inCover = this.isInCover(foot.x, foot.y);

    // Handle Curl & Hedgehog Kugel-Schub (roll-ram bump!)
    const rowing = this.prags.rowing;
    const moving = !rowing && Math.hypot(input.moveX, input.moveY) > 0.25;
    this.rollQueuedSec = Math.max(0, this.rollQueuedSec - dt);
    const curlPressed = input.curlPressed || (this.rollQueuedSec > 0 && this.rollRamSec <= 0 && moving);
    if (curlPressed && this.rollRamSec > 0) {
      this.rollQueuedSec = 0.18;
    } else if (curlPressed) {
      this.rollQueuedSec = 0;
      if (moving) {
        const len = Math.hypot(input.moveX, input.moveY);
        this.rollRamDir = { x: input.moveX / len, y: input.moveY / len };
        this.rollRamSec = 0.26;
        this.audio.playRollRam();
      } else {
        this.hedgehog.toggleManualCurl();
      }
    }

    if (input.sniffPressed) {
      this.hedgehog.triggerSniff();
      this.scentPulseSec = 2.6;
    }

    // Player Movement (with Kabel-Kick turbo during alarm + Kugel-Schub burst!)
    const cable = activeCableSpec(this.save);
    const turbo = this.alarm.stars > 0 && cable ? cable.escapeSpeedBoost : 1;
    let moveX = input.moveX;
    let moveY = input.moveY;
    let baseSpeed = 122 * turbo;
    // Setting off unrolls the ball again; it opens up before the paws can run.
    if (moving) this.hedgehog.clearManualCurl();
    this.unrollSec = moving && this.hedgehog.isDefending ? this.unrollSec + dt : 0;
    if (this.unrollSec > 0.26) this.hedgehog.openUp();
    const rolling = this.rollRamSec > 0;
    if (rowing || (!rolling && this.hedgehog.isDefending)) moveX = moveY = 0;
    this.touchOverlay.setWatching(this.onlyLooking && !this.alarm.stars);
    if (this.onlyLooking) {
      // Standing still and looking, unless somebody is after them.
      if (this.alarm.stars) this.cameras.main.startFollow(this.hedgehog.sprite, true, 0.14, 0.14);
      else moveX = moveY = 0;
    }

    if (this.rollRamSec > 0) {
      this.rollRamSec = Math.max(0, this.rollRamSec - dt);
      moveX = this.rollRamDir.x;
      moveY = this.rollRamDir.y;
      baseSpeed = 235;
      // Visually tilt/pop the hedgehog and trail dust puffs during Kugel-Schub!
      this.hedgehog.sprite.setRotation(Math.sin(this.rollRamSec * 40) * 0.24);
      this.kickDust(foot.x, foot.y, this.rollRamDir.x, this.rollRamDir.y);
      this.tryCrackNearbyCrates(foot.x, foot.y, 44);
      this.trySmashSpeculatorSigns(foot.x, foot.y, 48);
      this.tryTipNearbyMowers(foot.x, foot.y, 48);
      this.tryRamCyberBoss(foot.x, foot.y, 64);
    } else {
      this.hedgehog.sprite.setRotation(0);
      if (input.senseHeld) baseSpeed *= 0.45;
    }

    const wanted: MovementResult = computePlayerMovement(moveX, moveY, {
      baseSpeed,
      isExhausted: this.save.energy <= 4,
      isInCover: inCover,
      currentFacing: this.hedgehog.getFacing(),
      currentFacing8: this.hedgehog.getFacing8()
    });

    // Set down somewhere else since the last frame (tunnel, shelter, caught): no momentum comes along.
    if (Math.hypot(foot.x - this.lastFoot.x, foot.y - this.lastFoot.y) > 1) this.velocity = { x: 0, y: 0 };
    this.velocity = easeVelocity(this.velocity, wanted.vx, wanted.vy, dt, rolling ? 45 : 24);
    const movement: MovementResult = {
      ...wanted,
      vx: this.velocity.x,
      vy: this.velocity.y,
      isMoving: wanted.isMoving || Math.hypot(this.velocity.x, this.velocity.y) > 12
    };

    const nextX = Phaser.Math.Clamp(foot.x + movement.vx * dt, 24, BZ_WORLD_WIDTH - 24);
    const nextY = Phaser.Math.Clamp(foot.y + movement.vy * dt, 165, BZ_WORLD_HEIGHT - 24);
    const stones = this.mandln.keepOut(nextX, nextY);
    const chapel = outsideChurch(stones.x, stones.y);
    const sights = aroundSights(chapel.x, chapel.y);
    const free = this.onShore(sights.x, sights.y);
    const resolved = rowing ? this.prags.row(dt, input.moveX, input.moveY) : this.resolveWallCollision(foot.x, foot.y, free.x, free.y);
    if (this.phoneViewport && !this.reducedMotion && dt > 0) {
      // Look ahead only when the feet actually move, including against a wall.
      const k = 1 - Math.exp(-7 * dt);
      const leadX = Phaser.Math.Clamp((foot.x - resolved.x) * 0.24 / dt, -30, 30);
      const leadY = Phaser.Math.Clamp((foot.y - resolved.y) * 0.18 / dt, -18, 18);
      cam.setFollowOffset(cam.followOffset.x + k * (leadX - cam.followOffset.x),
        cam.followOffset.y + k * (leadY - cam.followOffset.y));
    }
    this.hedgehog.walkFootTo(resolved.x, resolved.y);
    // A wall takes the speed that runs into it.
    if (resolved.x === foot.x) this.velocity.x = 0;
    if (resolved.y === foot.y) this.velocity.y = 0;
    this.lastFoot = resolved;
    this.hedgehog.applyMovement(movement, dt);
    this.hedgehog.sprite.setVelocity(0, 0);

    const moveSpeed = Math.hypot(movement.vx, movement.vy);
    const newFoot = this.hedgehog.getFootPosition();
    if (!rowing) {
      this.save.playerX = Math.round(newFoot.x);
      this.save.playerY = Math.round(newFoot.y);
    }

    // Gentle open-world energy consumption (never punishes exploration harshly)
    if (moveSpeed > 40) {
      this.save.energy = Math.max(8, this.save.energy - dt * 0.45);
    } else if (inCover) {
      this.save.energy = Math.min(100, this.save.energy + dt * 1.4);
    }

    // Step noise ripples (Musikkapelle Zeltfest masks -50% noise; Sommerregen masks -30%!)
    const nearZeltfest = Math.hypot(newFoot.x - 12120, newFoot.y - 845) < 420;
    let noiseLevel = 0;
    this.listener = null;
    const ambientNoiseMult = nearZeltfest ? 0.5 : this.weatherMode === 'rain' ? 0.7 : 1;
    if (moveSpeed > 92 && !inCover) {
      const level = 0.78 * noiseMultiplier(this.save) * ambientNoiseMult;
      if (this.alarm.getSnapshot().eligible) this.listener = this.guardInEarshot(newFoot.x, newFoot.y, level);
      if (this.listener) noiseLevel = level;
      this.stepNoiseTimer -= dt;
      if (this.listener && this.stepNoiseTimer <= 0) {
        // Dust at the paws means: somebody hears this.
        this.stepNoiseTimer = 0.2;
        this.kickDust(newFoot.x, newFoot.y, movement.vx / moveSpeed, movement.vy / moveSpeed);
      }
      if (this.listener && !this.save.noiseHint && !this.stoney.getSnapshot(this.save).sayLine) {
        this.save.noiseHint = true;
        if (this.lesson && this.guide) this.guide.heardSec = 5;
        else this.stoney.say('„Du trampelst, Bruder. Langsam, oder ab in die Büsche.“', 5);
        this.checkpoint();
      }
    }

    // Live South Tyrol ambient audio & visual landmarks (Zeltfest Brass, Waalschelle Klack, Reschensee Phantom Bells, E-Vinschger Bahn!)
    this.krampusCooldownSec = Math.max(0, this.krampusCooldownSec - dt);
    this.keschtnCooldownSec = Math.max(0, this.keschtnCooldownSec - dt);
    if (this.vinschgerTrain) {
      const tr = this.vinschgerTrain;
      tr.x += tr.dir * 135 * dt;
      if (tr.x <= 2240) tr.dir = 1;
      else if (tr.x >= 6880) tr.dir = -1;
      tr.sprite.setPosition(tr.x, 196).setFlipX(tr.dir > 0);
      tr.chimeCooldown = Math.max(0, tr.chimeCooldown - dt);
      if (tr.chimeCooldown <= 0 && Math.abs(tr.x - newFoot.x) < 280 && newFoot.y < 540) {
        tr.chimeCooldown = 14;
        this.audio.playTrainChime();
        this.spawnFloatingText(tr.x, 168, '🚆 Vinschger Bahn · direkt bis Mals', '#aef2ff');
      }
    }
    if (this.wolfLaserFence) {
      this.wolfLaserFence.setAlpha(0.28 + 0.5 * Math.abs(Math.sin(this.beaconClock * 7.5)));
    }
    if (nearZeltfest) {
      this.zeltfestTimerSec -= dt;
      if (this.zeltfestTimerSec <= 0) {
        this.zeltfestTimerSec = 3.2;
        this.audio.playBrassOompah();
        this.spawnFloatingText(12120 + (Math.random() - 0.5) * 64, 808, Math.random() > 0.5 ? '🎺 ♪ ♫' : '♫ ♪', '#ffe588');
      }
    }
    if (
      this.save.completedSideQuests.includes('sq_waalschelle_vinschgau') &&
      Math.hypot(newFoot.x - 2760, newFoot.y - 622) < 420
    ) {
      this.waalKlackTimerSec -= dt;
      if (this.waalKlackTimerSec <= 0) {
        this.waalKlackTimerSec = 2.1;
        this.audio.playWaalKlack();
        this.spawnFloatingText(2760, 594, '🔨 Klack!', '#a8f2ff');
      }
    }
    if (regionAtX(newFoot.x).id === 'reschensee') {
      this.reschenBellTimerSec -= dt;
      if (this.reschenBellTimerSec <= 0) {
        this.reschenBellTimerSec = 11.5;
        this.audio.playSunkenBell();
        this.spawnFloatingText(860, 215, '🔔 … Alt-Graun …', '#bdeeff');
      }
    }

    // Dynamic alpine weather progression (dusk -> fireflies -> rain -> Herz-Jesu-Bergfeuer -> dusk)
    this.weatherTimerSec -= dt;
    if (this.weatherTimerSec <= 0) {
      this.weatherTimerSec = 65;
      const order: readonly WeatherMode[] = ['dusk', 'fireflies', 'rain', 'bergfeuer'];
      const nextMode = order[(order.indexOf(this.weatherMode) + 1) % order.length]!;
      this.setWeather(nextMode);
    }

    // Region arrival tracking
    const currentRegion = regionAtX(newFoot.x);
    this.save.currentRegion = currentRegion.id;
    if (currentRegion.id !== this.lastRegionId) {
      this.lastRegionId = currentRegion.id;
      this.audio.playRegionCard();
      this.hud.showBanner(currentRegion.name, currentRegion.subtitle, 'region', 2300);
      this.checkpoint();
    }

    // Auto-start regional Main Heist when entering its uncompleted compound
    const regHeist = heistForRegion(currentRegion.id);
    if (
      regHeist &&
      this.activeHeist?.phase !== 'getaway' &&
      !this.save.completedMainQuests.includes(regHeist.id) &&
      (!this.activeHeist || this.activeHeist.questId !== regHeist.id) &&
      !atKarersee(newFoot.x) &&
      !this.west.holds(newFoot.x, newFoot.y) &&
      !this.villnoess.holds(newFoot.x) &&
      Math.hypot(newFoot.x - regHeist.targetX, newFoot.y - regHeist.targetY) < 420
    ) {
      this.startMainHeist(regHeist.id);
      this.checkpoint();
    }

    // Extra heists start at their fence, and only while no other job is under way.
    if (!this.activeHeist || this.activeHeist.phase === 'scout') {
      const extra = EXTRA_HEISTS.find((h) =>
        h.id !== this.activeHeist?.questId &&
        !this.save.completedMainQuests.includes(h.id) &&
        heistOnOffer(h, this.save) &&
        Math.hypot(newFoot.x - h.targetX, newFoot.y - h.targetY - 80) < 250
      );
      if (extra) {
        this.startMainHeist(extra.id);
        this.checkpoint();
      }
    }

    // Update Stoney AI + handle Stoney command button (`Q` / mobile pill)
    const stoneyCandidates = rowing ? [] : this.collectStoneyCandidates();
    this.currentStoneyTarget = this.stoney.findBestTarget(
      newFoot.x, newFoot.y, stoneyCandidates, undefined, this.currentStoneyTarget?.id, activeCableSpec(this.save)?.sabotageReach
    );
    if (input.stoneyPressed) {
      if (this.stoney.command(this.currentStoneyTarget, this.save)) {
        this.audio.playWhistle();
      }
    }
    const stoneyTick = this.stoney.update(dt, newFoot.x, newFoot.y, this.save);
    if (stoneyTick.completed) {
      this.onStoneyCompleted(stoneyTick.completed);
    }
    if (!rowing) Object.assign(this.stoney, this.onShore(this.stoney.x, this.stoney.y));
    else Object.assign(this.stoney, this.prags.stoneySeat, { liftPx: 0, speed: 0, facing8: 'e', aiState: 'follow' });
    this.syncStoneyVisuals(dt);

    // Auto-collect loose proviant & dropped Glitzerkram
    this.collectNearbyPickups(newFoot.x, newFoot.y);

    // Update Guards, Sight Cones & Heist-Only Hof-Alarm
    this.updateGuardsAndAlarm(dt, newFoot.x, newFoot.y, inCover, noiseLevel, stoneyTick.distractionPos);

    // Context interaction ([F] / gold touch action button)
    this.currentContext = this.resolveContextInteraction(newFoot.x, newFoot.y);
    this.interactWantedSec = input.interactPressed ? 0.2 : Math.max(0, this.interactWantedSec - dt);
    if (this.interactWantedSec > 0 && this.currentContext) {
      const { label, actionKind, run } = this.currentContext;
      this.interactWantedSec = 0;
      // Tapping through someone's last line must not start the same chat over again.
      const again = actionKind === 'talk' && label === this.lastTalk.label && this.lastTalk.agoSec < 0.4;
      if (!again) {
        this.lastTalk.label = label;
        run();
      }
    }

    // Ambient road-trip banter from Stoney during peaceful exploration
    this.banterTimer -= dt;
    if (this.banterTimer <= 0 && !this.lesson && this.alarm.stars === 0 && !this.hud.isDialogueOpen && !this.mandln.hush && !this.onlyLooking && !this.west.silent && !rowing) {
      this.banterTimer = 26;
      const lines = REGIONAL_BANTER[currentRegion.id];
      const idx = this.spokenBanterIndex.get(currentRegion.id) ?? 0;
      if (lines && idx < lines.length && !this.stoney.getSnapshot(this.save).sayLine) {
        this.stoney.say(lines[idx]!, 5.0);
        this.spokenBanterIndex.set(currentRegion.id, idx + 1);
      }
    }

    // Tick heist loot combo window
    if (this.comboTimerSec > 0) {
      this.comboTimerSec = Math.max(0, this.comboTimerSec - dt);
      if (this.comboTimerSec === 0) this.comboCount = 0;
    }

    // Update Dynamic Street Encounters (◆ GTA random open-world events), Valley Traffic & Vinschgau Cyber-Boss
    this.updateDynamicEncounter(dt, newFoot.x, newFoot.y);
    this.updateValleyTraffic(dt, newFoot.x, newFoot.y);
    this.updateCyberBoss(dt, newFoot.x, newFoot.y);

    // Update living Südtirol ambient wildlife
    this.wildlife.update(dt, newFoot.x, newFoot.y, moveSpeed);
    this.seceda.update(dt, newFoot.x);
    this.mandln.update(dt, newFoot, this.alarm.stars === 0);
    this.villnoess.update(dt, newFoot);
    this.prags.update(dt, newFoot);
    this.karer.update(dt, newFoot);
    this.sonnenuhr.update(dt, newFoot);
    this.spatzen.update(dt, newFoot);
    this.west.update(dt, { ...newFoot, curled: this.hedgehog.isCurled, rolling, alarm: this.alarm.stars > 0 });
    this.sideQuestMarkers.get(VILLNOESS_QUEST)?.badge.setVisible(!this.villnoess.watching);
    this.sideQuestMarkers.get(PRAGS_QUEST)?.badge.setVisible(this.prags.waiting);
    this.sideQuestMarkers.get(KARER_QUEST)?.badge.setVisible(!this.karer.watching);
    this.sideQuestMarkers.get(UHR_QUEST)?.badge.setVisible(!this.sonnenuhr.watching && !this.sonnenuhr.tellsTime);
    this.sideQuestMarkers.get(SPATZEN_QUEST)?.badge.setVisible(!this.spatzen.watching);
    this.hud.objectiveNote = this.leadingJob()?.objective ?? this.passNote(newFoot);
    this.teach(dt, newFoot, inCover, rowing ? 0 : moveSpeed * dt);
    this.jobSaveSec += dt;
    if (this.jobSaveSec > 0.5) {
      this.jobSaveSec = 0;
      if (JSON.stringify(this.jobStates()) !== JSON.stringify(this.save.jobs ?? {})) this.checkpoint();
    }
    if (this.secedaStage === 'camera' && !this.slippedUnder && Math.abs(newFoot.x - TURNSTILE.x) < 9 && Math.abs(newFoot.y - TURNSTILE.y) < 24) {
      this.slippedUnder = true;
      this.spawnFloatingText(TURNSTILE.x, TURNSTILE.y - 44, 'Unten durch: 5 € gespart', '#ffe278');
      this.audio.playLoot();
    }

    // Draw FX (noise ripples, scent waves, sparks/splinters, weather motes, objective beacon)
    this.drawFx(dt, newFoot.x, newFoot.y);

    // Sync Touch Overlay & Year-2 HUD
    const stoneySnap = this.stoney.getSnapshot(this.save);
    const alarmSnap = this.alarm.getSnapshot();
    const stoneyBtnLabel = this.currentStoneyTarget
      ? this.currentStoneyTarget.kind === 'taste_vehicle' ? this.currentStoneyTarget.label :
        ({ distract: 'Ablenken', drop_loot: 'Abwerfen', crack_gate: 'Öffnen', chew_cable: 'Kappen' })[this.currentStoneyTarget.kind]
      : stoneySnap.cooldownSec > 0
        ? `🐾 ${Math.ceil(stoneySnap.cooldownSec)}s`
        : 'Stoney';
    this.touchOverlay.setPartnerPrompt(stoneyBtnLabel, {
      kick: stoneySnap.cableKickActive,
      disabled: stoneySnap.cooldownSec > 0 && this.currentStoneyTarget?.kind !== 'taste_vehicle'
    });
    this.touchOverlay.syncHud({
      actionLabel: this.currentContext?.shortLabel ?? (this.currentContext?.actionKind === 'dig' ? 'Rammen' : undefined),
      interaction: this.currentContext?.actionKind ?? null,
      isCurled: this.hedgehog.isCurled,
      isSwimming: false,
      isEntangled: false,
      isClimbing: false,
      isDigging: false,
      isSniffing: this.scentPulseSec > 0,
      debug: {
        speed: Math.round(moveSpeed),
        facing: this.hedgehog.getFacing8(),
        interactionTarget: this.currentContext?.label ?? null
      }
    });

    const bossStatus =
      this.cyberBoss &&
      !this.cyberBoss.defeated &&
      Math.hypot(this.cyberBoss.x - newFoot.x, this.cyberBoss.y - newFoot.y) < (this.west.task ? 200 : 520)
        ? { hp: this.cyberBoss.hp, maxHp: this.cyberBoss.maxHp, shielded: this.cyberBoss.shielded }
        : null;

    const ambientMask: 'none' | 'rain' | 'zeltfest' | 'bergfeuer' = nearZeltfest
      ? 'zeltfest'
      : this.weatherMode === 'rain'
        ? 'rain'
        : this.weatherMode === 'bergfeuer'
          ? 'bergfeuer'
          : 'none';

    this.minimapTickSec -= dt;
    const paintMinimap = this.minimapTickSec <= 0;
    if (paintMinimap) this.minimapTickSec = 0.065;

    this.hud.update(
      this.save,
      alarmSnap,
      stoneySnap,
      this.activeHeist,
      this.currentContext?.label ?? null,
      this.currentStoneyTarget?.label ?? 'Herrufen',
      paintMinimap ? this.buildMinimapDots() : null,
      this.computeWaypoint(newFoot.x, newFoot.y),
      this.lastStealthMode,
      paintMinimap ? this.buildMinimapExtras(newFoot.x, newFoot.y) : undefined,
      this.comboCount,
      bossStatus,
      ambientMask
    );
  }

  private scoutSeconds = 0;
  private firstTrailShown = false;
  private guide: FirstCoupGuide | null = null;
  /** The card of the first coup that is up just now. */
  private lesson: LessonCard | null = null;

  /** Stoney's cards during the first coup. Everything else that wants to be looked at goes first. */
  private teach(dt: number, foot: { x: number; y: number }, inCover: boolean, walked: number): void {
    const open = openLessons(this.save);
    const heist = this.activeHeist;
    const won = this.save.completedMainQuests.includes(FIRST_COUP);
    const getaway = heist?.phase === 'getaway';
    const here = heist ? heist.questId === FIRST_COUP && !won && (getaway || this.save.trackedQuestId === FIRST_COUP) : won;
    if (open === null || !here || this.onlyLooking || this.prags.rowing || this.leadingJob()) return this.showLesson(null);
    this.guide ??= new FirstCoupGuide(open);
    this.guide.walked += walked;
    if (this.lesson?.id === 'NOSE' && this.scentPulseSec > 0) this.guide.sniffed = true;
    const before = this.guide.mask;
    const card = this.guide.update(dt, {
      touch: this.touchOverlay.isEnabled(),
      gateOpen: !this.firstGate(),
      inside: this.insideFirstCoup(foot),
      offer: this.currentStoneyTarget?.kind ?? null,
      lightOut: this.world.cableBoxes.some(c => c.questId === FIRST_COUP && this.save.cutCircuits.includes(c.id)),
      crateNear: this.world.crates.some(c => c.questId === FIRST_COUP && !this.save.brokenCrates.includes(c.id) && Math.hypot(c.x - foot.x, c.y - foot.y) < 90),
      crateBroken: this.world.crates.some(c => c.questId === FIRST_COUP && this.save.brokenCrates.includes(c.id)),
      getaway,
      atHideout: getaway && this.currentContext?.actionKind === 'nest',
      stars: this.alarm.stars,
      inCover,
      won,
      mapOpened: this.hud.mapOpened
    });
    if (this.guide.mask !== before || this.save.lessons === undefined) {
      this.save.lessons = this.guide.mask;
      this.checkpoint();
    }
    // The trail runs again for every part of the way.
    if (card && card.id !== this.lesson?.id && ['CRATE', 'HOME'].includes(card.id) && !this.alarm.stars) this.scoutSeconds = Math.max(this.scoutSeconds, 8);
    this.showLesson(card);
  }

  private showLesson(card: LessonCard | null): void {
    this.lesson = card;
    this.hud.showLesson(card);
    this.touchOverlay.frame(card && !card.done ? card.part : null);
  }

  private firstGate(): { x: number; y: number } | null {
    for (const { rect } of this.wallVisuals.values()) {
      if (rect.gateId === `gate_${FIRST_COUP}`) return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    }
    return null;
  }

  /** Between the walls of the alpine hut in Sexten. */
  private insideFirstCoup(foot: { x: number; y: number }): boolean {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const w of this.world.walls) {
      if (!w.id.startsWith(`${FIRST_COUP}_`)) continue;
      left = Math.min(left, w.x);
      right = Math.max(right, w.x);
      top = Math.min(top, w.y);
      bottom = Math.max(bottom, w.y + w.h);
    }
    return foot.x > left && foot.x < right && foot.y > top && foot.y < bottom;
  }

  /**
   * The very first step in Sexten shows itself: the trail to the first crate runs once, as soon as the player can move,
   * as if it had been asked for in Stoney's menu. Until a Sexten crate is cracked, every start of the scene shows it again.
   */
  private showFirstTrail(): void {
    if (this.firstTrailShown) return;
    const heist = this.activeHeist;
    if (heist?.questId !== 'hq_sexten' || (heist.phase !== 'scout' && heist.phase !== 'infiltrate')) return;
    this.firstTrailShown = true;
    const cracked = this.world.crates.some(c => c.questId === 'hq_sexten' && this.save.brokenCrates.includes(c.id));
    if (cracked || heist.lootSecured > 0) return;
    this.scoutSeconds = Math.max(this.scoutSeconds, 12);
  }

  // Prefer loose loot over opening more containers. Keep a single destination
  // for the world marker, compass, minimap and scent trail.
  private nextPickup(questId: string) {
    const {x, y} = this.hedgehog.getFootPosition();
    let best: {x: number; y: number; label: string; urgent: boolean} | undefined;
    let score = Infinity;
    const consider = (p: {x: number; y: number}, label: string, penalty = 0) => {
      const cost = Math.hypot(p.x - x, p.y - y) + penalty;
      if (cost >= score) return;
      score = cost;
      best = { x: p.x, y: p.y, label, urgent: false };
    };
    for (const d of this.lootDrops) {
      if (!d.collected && d.questId === questId) consider(d, 'Beute einsammeln');
    }
    if (best) return best;
    for (const c of this.world.crates) {
      if (c.questId === questId && this.crateVisuals.has(c.id)) consider(c, 'Kiste knacken');
    }
    for (const d of this.world.highDrops) {
      if (d.questId === questId && this.dropVisuals.has(d.id)) consider(d, 'Stoney · Beute holen', 35);
    }
    return best;
  }

  private resolveActiveObjectiveCoords(): { x: number; y: number; label: string; urgent: boolean } | null {
    // 1. Live open-world side-quest sub-targets (Bill Murmel selfie items / Sau'l Goodman signs)
    const liveSub = this.sideSubTargets.find((s) => !s.done && s.def.questId === this.save.trackedQuestId);
    if (liveSub) {
      return { x: liveSub.def.x, y: liveSub.def.y, label: liveSub.def.label, urgent: false };
    }
    // 1b. Counting stone men, or lost in the fog among them
    if (!this.alarm.stars && (this.karer.watching || this.sonnenuhr.watching || this.spatzen.watching)) return null; // there is only one place to look
    if (!this.alarm.stars) {
      const foot = this.hedgehog.getFootPosition();
      const next = this.leadingJob()?.target(foot.x, foot.y);
      if (next) return { ...next, urgent: false };
    }
    // 2. Active heist target / getaway safehouse
    if (this.activeHeist) {
      const def = heistById(this.activeHeist.questId);
      if (def) {
        if (this.activeHeist.phase === 'getaway') {
          const urgent = this.alarm.stars > 0;
          return { x: def.safehouseX, y: def.safehouseY, label: urgent ? 'Flucht ins Versteck' : 'Leise ins Versteck', urgent };
        }
        if (def.id === FIRST_COUP) {
          // The way to the first loot leads through the gate, not into the fence next to it.
          const gate = this.firstGate();
          if (gate && !this.insideFirstCoup(this.hedgehog.getFootPosition())) return { ...gate, label: 'Zum Tor', urgent: false };
        }
        if (this.scoutSeconds > 0 || def.id === FIRST_COUP || this.scentPulseSec > 0) {
          const pickup = this.nextPickup(def.id);
          if (pickup) return pickup;
        }
        return { x: def.targetX, y: def.targetY, label: def.title, urgent: false };
      }
    }
    // 3. Tracked side quest
    if (this.secedaStage === 'camera' && this.save.trackedQuestId === SECEDA_QUEST && !this.activeHeist) {
      return { ...CHIARA_SPOT, label: 'Chiara Pfauragni', urgent: false };
    }
    const trackedSide = sideQuestById(this.save.trackedQuestId);
    if (trackedSide?.id === WEST_QUEST) {
      const next = this.nextStamp(this.hedgehog.getFootPosition());
      if (next) return { ...next.at, label: next.place, urgent: false };
    }
    if (trackedSide && !this.save.completedSideQuests.includes(trackedSide.id)) {
      return { x: trackedSide.x, y: trackedSide.y, label: trackedSide.title, urgent: false };
    }
    // 4. Tracked or next main heist
    const tracked = heistById(this.save.trackedQuestId) ?? nextMainHeist(this.save);
    if (tracked && !this.save.completedMainQuests.includes(tracked.id)) {
      return { x: tracked.targetX, y: tracked.targetY, label: tracked.title, urgent: false };
    }
    return null;
  }

  /** The side job that text, signpost, ring and small map follow just now. On the run there is none. */
  private leadingJob(): Pick<SideJob, 'objective' | 'target'> | null {
    if (this.activeHeist?.phase === 'getaway') return null;
    // A stamp is earned on the spot, and whoever walks off has given it up.
    if (this.west.task) return this.west;
    const id = leadingSideJob([...this.sideJobs].filter(([, job]) => job.objective !== null).map(([key]) => key), this.save);
    return (id && this.sideJobs.get(id)) || null;
  }

  private nextStamp(foot: { x: number; y: number }): ReturnType<WestPass['next']> {
    return this.west.next(foot.x, foot.y, s => this.save.unlockedRegions.includes(s.region));
  }

  /** What the pass in the pocket says while nothing else is going on. */
  private passNote(foot: { x: number; y: number }): string | null {
    if (this.save.trackedQuestId !== WEST_QUEST || !this.west.stamps.size || (this.activeHeist && this.activeHeist.phase !== 'scout')) return null;
    const next = this.nextStamp(foot);
    return next && `Stempelpass: ${this.west.stamps.size} von ${STATIONS.length}. Der nächste Stempel: ${next.place}.`;
  }

  private computeWaypoint(px: number, py: number): WaypointInfo | null {
    const obj = this.resolveActiveObjectiveCoords();
    if (!obj) return null;
    const dx = obj.x - px;
    const dy = obj.y - py;
    const dist = Math.hypot(dx, dy);
    if (dist < 75) return null;
    const angle = Math.atan2(dy, dx);
    const arrows = ['►', '↘', '▼', '↙', '◄', '↖', '▲', '↗'] as const;
    const idx = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
    return {
      label: obj.label,
      arrow: arrows[idx]!,
      meters: Math.max(1, Math.round(dist / 24)),
      urgent: obj.urgent
    };
  }

  private resolveWallCollision(oldX: number, oldY: number, newX: number, newY: number): { x: number; y: number } {
    const r = 11;
    const blocked = (cx: number, cy: number): boolean => {
      for (const { rect } of this.wallVisuals.values()) {
        if (cx + r > rect.x && cx - r < rect.x + rect.w && cy + r > rect.y && cy - r < rect.y + rect.h) {
          return true;
        }
      }
      return false;
    };
    return stepAroundWalls({ x: oldX, y: oldY }, { x: newX, y: newY }, blocked);
  }

  private haltPlayer(): void {
    this.velocity = { x: 0, y: 0 };
    this.interactWantedSec = 0;
    this.rollQueuedSec = 0;
  }

  /** What was picked up hops into the hedgehog's arms instead of vanishing. It already counts. */
  private flyToHedgehog(sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc): void {
    if (this.reducedMotion) {
      sprite.destroy();
      return;
    }
    const { x, y, scaleX, scaleY } = sprite;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 170,
      ease: 'Quad.easeIn',
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1, foot = this.hedgehog.getFootPosition();
        sprite
          .setPosition(x + (foot.x - x) * t, y + (foot.y - 10 - y) * t - Math.sin(t * Math.PI) * 14)
          .setScale(scaleX * (1 - t * 0.55), scaleY * (1 - t * 0.55))
          .setDepth(foot.y + 6);
      },
      onComplete: () => sprite.destroy()
    });
  }

  private isInCover(x: number, y: number): boolean {
    for (const c of this.world.covers) {
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return true;
    }
    return false;
  }

  private startMainHeist(questId: string): ActiveHeistProgress | undefined {
    const def = heistById(questId);
    if (!def) return;
    // Changing jobs (including replay) must not strand an unfinished compound
    // with an empty counter and permanently opened containers.
    const previous = this.activeHeist;
    if (previous && previous.questId !== questId && !this.save.completedMainQuests.includes(previous.questId)) {
      this.restockLoot(previous.questId);
    }
    this.activeHeist = {
      questId: def.id,
      regionId: def.regionId,
      phase: 'scout',
      lootSecured: 0,
      lootGoal: def.lootGoal,
      objectivesDone: [],
      checkpointX: def.safehouseX,
      checkpointY: def.safehouseY,
      peakAlarmStars: 0,
      usedCableKick: Boolean(activeCableSpec(this.save)),
      bustedInAttempt: false
    };
    this.save.trackedQuestId = def.id;
    this.alarm.setHeistContext(true, def.maxStars);
    if (!this.heistIntroShown.has(def.id)) {
      this.heistIntroShown.add(def.id);
      const clue = caseForQuest(def.id);
      if (clue && !this.save[clue.flag]) {
        this.hud.startDialogue([...def.introBeats, {who:clue.who,text:clue.invitation}], undefined, {
          label:clue.title, run:()=>this.hud.openLaneGame(this.save,clue.game,true)
        });
      } else if (clue) {
        this.hud.startDialogue([...def.introBeats, {who:'Stoney',text:clue.name+'s Code hab ich dabei. Solang dich keiner sieht, bleibt die Kasse still.'}]);
      } else this.hud.startDialogue([...def.introBeats,...duelConfrontation(this.save,def.id)]);
    }
    return this.activeHeist;
  }

  private recordHeistLoot(amount: number, questId?: string): void {
    if (!this.activeHeist) return;
    if (questId && questId !== this.activeHeist.questId) return;
    if (this.activeHeist.phase === 'scout') this.activeHeist.phase = 'infiltrate';
    this.activeHeist.lootSecured += amount;
    const def = heistById(this.activeHeist.questId);
    if (
      def &&
      this.activeHeist.phase === 'infiltrate' &&
      this.activeHeist.lootSecured < this.activeHeist.lootGoal &&
      this.activeHeist.lootSecured >= Math.ceil(this.activeHeist.lootGoal * 0.4) &&
      !this.heistMidpointShown.has(def.id)
    ) {
      this.heistMidpointShown.add(def.id);
      this.stoney.say(def.midpointLine, 5.4);
    }
    if (this.activeHeist.phase === 'infiltrate' && this.activeHeist.lootSecured >= this.activeHeist.lootGoal) {
      this.activeHeist.phase = 'getaway';
      const heistDef = def!;
      if (this.canSilenceTill(heistDef.id) && !this.alarm.stars && !this.activeHeist.peakAlarmStars) {
        this.hud.showBanner('LEISE RAUS', 'Kein Alarm. Bring die Beute ungesehen ins Versteck.', 'kick', 3200);
        const clue = caseForQuest(heistDef.id);
        this.stoney.say(clue && this.save[clue.flag] ? '„'+clue.name+'s Code stimmt. Die Kasse schweigt. Jetzt leise ins Versteck.“' :
          '„Die Anlage schläft. Die Wachen leider nicht. Ab ins Versteck.“', 5);
        return;
      }
      const stars = this.alarm.ensureMinimumStars(Math.min(heistDef.maxStars, 2) as AlarmStars);
      this.activeHeist.peakAlarmStars = Math.max(this.activeHeist.peakAlarmStars ?? 0, stars);
      this.audio.playAlarmStar(stars);
      this.hud.showBanner('HOF-ALARM!', 'Beute komplett. Ab ins Versteck.', 'busted', 2400);
      this.hud.startDialogue(heistDef.getawayBeats);
    }
  }

  private completeActiveHeist(): void {
    if (!this.activeHeist) return;
    const def = heistById(this.activeHeist.questId);
    if (!def) return;
    if (!this.save.completedMainQuests.includes(def.id)) {
      this.save.completedMainQuests.push(def.id);
    }
    this.save.totalHeistsCleared += 1;
    const gradeReport = computeHeistGrade({
      peakAlarmStars: this.activeHeist.peakAlarmStars ?? this.alarm.stars,
      usedCableKick: Boolean(this.activeHeist.usedCableKick || activeCableSpec(this.save)),
      silentExit: this.canSilenceTill(def.id),
      bustedInAttempt: Boolean(this.activeHeist.bustedInAttempt)
    });
    recordHeistGrade(this.save, def.id, gradeReport.grade);
    const banked = bankPocketGlitzer(this.save);
    const totalBonus = def.rewardGlitzer + banked + gradeReport.bonusGlitzer;
    this.save.bankedGlitzer += def.rewardGlitzer + gradeReport.bonusGlitzer;
    this.save.proviantGrams = Math.min(999, this.save.proviantGrams + def.rewardProviant);
    this.save.energy = 100;
    if (def.id === 'hq_reschensee' && !this.save.villaUpgrades.includes('reschen_trophaee')) {
      this.save.villaUpgrades.push('reschen_trophaee');
      this.syncVillaProps();
    }

    // GTA-style Westward region unlock!
    if (def.nextRegionId) {
      if (def.nextRegionId === 'reschensee') {
        this.unlockReschensee();
      } else {
        this.unlockRegionWest(def.nextRegionId);
      }
    }

    const next = nextMainHeist(this.save);
    if (next) this.save.trackedQuestId = next.id;
    this.activeHeist = null;
    this.alarm.setHeistContext(false);
    this.checkAndCelebrateTrophies();
    this.checkpoint();

    this.audio.playHeistVictory();
    const badgeText = gradeReport.badges.length ? ` · ${gradeReport.badges.join(' · ')}` : '';
    this.hud.showBanner(
      `COUP GELUNGEN · RANG ${gradeReport.grade}`,
      `${def.title} · +${totalBonus} ★${badgeText}`,
      'victory',
      3800
    );
    const victory = [...def.victoryBeats];
    // Leave Stoney's invitation to the Reschensee epilogue as the final beat.
    const insertAt = def.id === 'hq_vinschgau' ? victory.length-1 : victory.length;
    victory.splice(insertAt,0,...duelVictory(this.save,def.id));
    this.hud.startDialogue(victory, () => {
      if (def.id === 'hq_vinschgau') {
        this.hud.openFinaleSummary(this.save);
      }
    });
  }

  private unlockRegionWest(regionId: RegionId): void {
    if (!this.save.unlockedRegions.includes(regionId)) {
      this.save.unlockedRegions.push(regionId);
    }
    for (const [id, wall] of this.wallVisuals.entries()) {
      if (wall.lockedBorder === regionId) {
        wall.gfx.destroy();
        this.wallVisuals.delete(id);
      }
    }
  }

  private unlockReschensee(): void {
    this.save.reschenseeUnlocked = true;
    this.unlockRegionWest('reschensee');
    if (!this.save.unlockedTunnels.includes('reschensee')) {
      this.save.unlockedTunnels.push('reschensee');
    }
  }

  private openTactics = (): void => {
    if (this.modalPaused || this.hud.isDialogueOpen) return;
    const foot = this.hedgehog.getFootPosition();
    const options = this.collectStoneyCandidates()
      .map(target => ({ target, distance: Math.hypot(target.x - foot.x, target.y - foot.y) }))
      .filter(o => o.distance <= 270)
      .sort((a, b) => a.distance - b.distance);
    this.hud.openTactics(options, this.stoney.cooldownSec, target => {
      if (this.stoney.command(target, this.save)) this.audio.playWhistle();
    }, () => {
      this.scoutSeconds = 12;
      this.scentPulseSec = 2.8;
      this.audio.playWhistle();
      const escape = this.activeHeist?.phase === 'getaway' && this.alarm.stars > 0;
      this.stoney.say(!this.resolveActiveObjectiveCoords() ? '„Gerade kein Ziel. Such dir auf der Karte eins aus!“' :
        escape ? '„Folge der roten Spur ins Versteck!“' :
        !this.activeHeist || this.activeHeist.phase === 'getaway' ? '„Folge der goldenen Spur!“' :
        '„Immer dem Gold nach! Du knackst die Kisten, ich hol die Beute von oben.“', 3.8);
    });
  };

  private collectStoneyCandidates(): StoneyTarget[] {
    const list: StoneyTarget[] = [];
    // 1. Cable boxes (heists + Falter White's glaring streetlamp side quest!)
    for (const cb of this.world.cableBoxes) {
      const guard = this.guards.find((g) => g.def.id === cb.disablesGuardId);
      if (guard && guard.disabled) continue;
      if (this.save.cutCircuits.includes(cb.id) || !this.cableVisuals.has(cb.id)) continue;
      list.push({ id: cb.id, kind: 'chew_cable', x: cb.x, y: cb.y, label: cb.label });
    }
    if (this.cableVisuals.has('cb_side_falter') && !this.save.completedSideQuests.includes('sq_falter_white')) {
      const falter = SIDE_QUESTS.find((q) => q.id === 'sq_falter_white')!;
      list.push({ id: 'cb_side_falter', kind: 'chew_cable', x: falter.x - 42, y: falter.y + 14, label: 'LED-Laterne abschalten' });
    }
    if (this.cableVisuals.has('cb_side_pfauragni') && !this.save.completedSideQuests.includes('sq_pfauragni_kaltern')) {
      const chiara = SIDE_QUESTS.find((q) => q.id === 'sq_pfauragni_kaltern')!;
      list.push({ id: 'cb_side_pfauragni', kind: 'chew_cable', x: chiara.x + 44, y: chiara.y + 12, label: 'Ringlicht-Kabel kappen!' });
    }
    if (this.cyberBoss && !this.cyberBoss.defeated && this.cyberBoss.shielded) {
      list.push({
        id: 'boss_cyber_cable',
        kind: 'chew_cable',
        x: this.cyberBoss.x - this.cyberBoss.dir * 34,
        y: this.cyberBoss.y + 4,
        label: 'Kabel vom Cyber-Mäher kappen'
      });
    }
    // 2. Locked Stoney gates
    for (const { rect } of this.wallVisuals.values()) {
      if (!rect.gateId) continue;
      list.push({
        id: rect.gateId,
        kind: 'crack_gate',
        x: rect.x + rect.w / 2,
        y: rect.y + rect.h / 2,
        label: 'Riegel öffnen'
      });
    }
    // 3. High-ground loot drops
    for (const d of this.world.highDrops) {
      if (this.save.collectedStashes.includes(d.id)) continue;
      list.push({ id: d.id, kind: 'drop_loot', x: d.x, y: d.y, label: d.label });
    }
    // 4. Guards to distract
    for (const g of this.guards) {
      if (g.disabled) continue;
      if (g.def.minAlarmStars && this.alarm.stars < g.def.minAlarmStars) continue;
      list.push({ id: g.def.id, kind: 'distract', x: g.x, y: g.y, label: `${g.def.name} ablenken` });
    }
    if (this.villnoess.open('kabel')) list.push(this.busCable());
    // 5. Parked vehicles + hot random-encounter Oldtimer for Stoney's Kabel-Menü
    if (this.activeEncounter?.kind === 'hot_oldtimer' && this.activeEncounter.strain) {
      list.push({
        id: this.activeEncounter.id,
        kind: 'taste_vehicle',
        x: this.activeEncounter.x,
        y: this.activeEncounter.y + 12,
        label: 'Oldtimer-Kabel-Kick!',
        strain: this.activeEncounter.strain
      });
    }
    for (const v of this.world.vehicles) {
      const kickName = v.textureKey === SCENERY_SPRITES.piaggioApe ? 'APE 50' : v.strain.toUpperCase();
      list.push({
        id: v.id,
        kind: 'taste_vehicle',
        x: v.x,
        y: v.y + 12,
        label: `Kabel-Kick (${kickName})`,
        strain: v.strain
      });
    }
    return list;
  }

  private canSilenceTill(questId: string): boolean {
    const clue = caseForQuest(questId);
    if (clue && this.save[clue.flag]) return true;
    return this.world.cableBoxes.some(cb => cb.questId === questId && this.save.cutCircuits.includes(cb.id));
  }

  private disableCircuit(id: string, effects: boolean): boolean {
    const box = this.world.cableBoxes.find(cb => cb.id === id);
    if (!box) return false;
    this.cableVisuals.get(id)?.setTint(0x4b585e).setAlpha(0.62).setAngle(-12);
    const guard = this.guards.find(g => g.def.id === box.disablesGuardId);
    if (guard) {
      guard.disabled = true;
      guard.cone.clear();
      guard.sprite.setAlpha(0.42);
      this.setGuardAlert(guard, '⚡ AUS');
    }
    for (const light of this.searchlights) {
      if (light.questId !== box.questId || light.disabled) continue;
      light.disabled = true;
      light.spot.setVisible(false);
      light.beam.clear();
      if (effects) {
        this.spawnBurst(light.cx, light.cy, 10, 0x7be8ff);
        this.spawnFloatingText(light.cx, light.cy - 18, '💡 FLUTLICHT AUS!', '#7be8ff');
      }
    }
    return true;
  }

  private onStoneyCompleted(target: StoneyTarget): void {
    if (target.kind === 'taste_vehicle' && target.strain) {
      if (this.activeHeist) this.activeHeist.usedCableKick = true;
      const { spec, masteredNow } = applyCableKick(this.save, target.id, target.strain);
      if (this.activeEncounter && target.id === this.activeEncounter.id) {
        this.completeActiveEncounter();
        return;
      }
      this.audio.playCableKick();
      this.spawnFloatingText(target.x, target.y - 24, '⚡ *KNABBER!*', '#79ffe0');
      if (masteredNow) {
        this.audio.playHeistVictory();
        this.hud.showBanner(
          'KABEL-SOMMELIER',
          'Alle vier Kabel gekostet · +40 ★ · Kabel-Kick hält 20 % länger',
          'victory',
          3600
        );
      } else {
        this.hud.showBanner(`KABEL-KICK · ${spec.perkTitle}`, spec.perkSummary, 'kick', 2600);
      }
      this.stoney.say(spec.tastingNote, 5.4);
      if (this.activeHeist?.phase === 'scout') this.activeHeist.phase = 'infiltrate';
      if (canUnlockReschensee(this.save) && !this.save.reschenseeUnlocked) {
        this.unlockReschensee();
      }
      this.checkAndCelebrateTrophies();
      this.checkpoint();
      return;
    }

    if (target.kind === 'crack_gate') {
      if (!this.save.openedGates.includes(target.id)) this.save.openedGates.push(target.id);
      for (const [wallId, entry] of this.wallVisuals.entries()) {
        if (entry.rect.gateId === target.id) {
          entry.gfx.destroy();
          this.wallVisuals.delete(wallId);
        }
      }
      this.spawnBurst(target.x, target.y, 12, 0xd8a35c);
      this.triggerCameraPunch(75, 0.0022);
      this.spawnFloatingText(target.x, target.y - 16, '🔓 RIEGEL OFFEN!', '#99f7d4');
      this.audio.playLoot();
      if (this.activeHeist?.phase === 'scout') this.activeHeist.phase = 'infiltrate';
      this.checkpoint();
      return;
    }

    if (target.id === VILLNOESS_CABLE) {
      // The coach may have left while he was on his way.
      if (!this.villnoess.open('kabel')) return;
      this.villnoess.unplug();
      this.audio.playSpark();
      this.spawnFloatingText(target.x, target.y - 16, '🔌 AUSGESTECKT!', '#7be8ff');
      this.stoney.say(CABLE_OUT, 3);
      return;
    }

    if (target.kind === 'chew_cable') {
      if (target.id.startsWith('cb_side_')) {
        this.cableVisuals.get(target.id)?.setTint(0x4b585e).setAlpha(0.62).setAngle(-12);
        this.cableVisuals.delete(target.id);
      }
      this.spawnBurst(target.x, target.y - 6, 14, 0x79ffe0);
      this.audio.playSpark();
      this.spawnFloatingText(target.x, target.y - 16, '⚡ KABEL DURCH!', '#7be8ff');
      if (target.id === 'cb_side_falter') {
        const falter = SIDE_QUESTS.find((q) => q.id === 'sq_falter_white');
        if (falter) this.completeSideQuest(falter);
        return;
      }
      if (target.id === 'cb_side_pfauragni') {
        const chiara = SIDE_QUESTS.find((q) => q.id === 'sq_pfauragni_kaltern');
        if (chiara) this.completeSideQuest(chiara);
        return;
      }
      if (target.id === 'boss_cyber_cable' && this.cyberBoss && !this.cyberBoss.defeated) {
        this.cyberBoss.shielded = false;
        this.cyberBoss.vulnerableSec = 9.5;
        this.spawnBurst(this.cyberBoss.x, this.cyberBoss.y - 6, 14, 0x79ffe0);
        this.spawnFloatingText(this.cyberBoss.x, this.cyberBoss.y - 34, '⚡ SCHILD GEKAPPT! RAMM IHN!', '#79ffe0');
        this.audio.playCableKick();
        this.stoney.say('„Kabel ist durch. Jetzt du, Bruder!“', 4.0);
        return;
      }
      if (!this.save.cutCircuits.includes(target.id) && this.disableCircuit(target.id, true)) {
        this.save.cutCircuits.push(target.id);
        if (!this.activeHeist?.peakAlarmStars && !this.alarm.stars)
          this.stoney.say('„Strom ist weg. Solang dich keiner sieht, geht auch beim Abhauen nichts los.“', 5);
      }
      this.audio.playCableKick();
      if (this.activeHeist?.phase === 'scout') this.activeHeist.phase = 'infiltrate';
      this.checkpoint();
      return;
    }

    if (target.kind === 'drop_loot') {
      const drop = this.world.highDrops.find((d) => d.id === target.id);
      if (!drop) return;
      if (!this.save.collectedStashes.includes(drop.id)) this.save.collectedStashes.push(drop.id);
      this.dropVisuals.get(drop.id)?.destroy();
      this.dropVisuals.delete(drop.id);
      const cable = activeCableSpec(this.save);
      const bonus = cable?.bonusDropLoot ?? 0;
      this.spawnLootDrop(
        `drop_${drop.id}`,
        drop.dropX,
        drop.dropY,
        drop.glitzer + bonus,
        drop.proviant,
        drop.questId
      );
      this.audio.playLoot();
      this.checkpoint();
    }
  }

  private spawnLootDrop(
    id: string,
    x: number,
    y: number,
    glitzer: number,
    proviant: number,
    questId?: string
  ): void {
    const sprite = this.add.image(x, y, SCENERY_SPRITES.glitzerGem).setScale(1).setDepth(y + 4);
    this.lootDrops.push({ id, x, y, glitzer, proviant, questId, collected: false, sprite });
  }

  private tryCrackNearbyCrates(x: number, y: number, radius: number): void {
    for (const c of this.world.crates) {
      if (this.save.brokenCrates.includes(c.id)) continue;
      if (Math.hypot(c.x - x, c.y - y) > radius) continue;
      this.save.brokenCrates.push(c.id);
      this.crateVisuals.get(c.id)?.destroy();
      this.crateVisuals.delete(c.id);
      this.spawnLootDrop(`crate_${c.id}`, c.x, c.y, c.glitzer, c.proviant, c.questId);
      this.spawnBurst(c.x, c.y - 6, 10, 0xd8a35c);
      this.triggerCameraPunch(95, 0.0032);
      this.spawnFloatingText(c.x, c.y - 18, '💥 KNACK!', '#ffdf84');
      this.audio.playRollRam();
      this.checkpoint();
    }
  }

  private trySmashSpeculatorSigns(x: number, y: number, radius: number): void {
    for (const sub of this.sideSubTargets) {
      if (sub.done || (sub.def.kind !== 'smash_sign' && sub.def.kind !== 'waal_dam')) continue;
      if (Math.hypot(sub.def.x - x, sub.def.y - y) > radius) continue;
      sub.done = true;
      sub.sprite.destroy();
      sub.tag.destroy();
      const isWaal = sub.def.kind === 'waal_dam';
      this.spawnBurst(sub.def.x, sub.def.y - 8, 12, isWaal ? 0x7ce6ff : 0xf2e4c9);
      this.triggerCameraPunch(100, 0.0035);
      this.spawnFloatingText(sub.def.x, sub.def.y - 18, isWaal ? '🌊 WAAL FREI!' : '⚖️ SCHILD WEG!', isWaal ? '#a8f2ff' : '#ffdf84');
      this.audio.playRollRam();
      if (isWaal) this.audio.playWaalKlack();
      this.checkWorldSideQuestProgress(sub.def.questId);
    }
  }

  private tryTipNearbyMowers(x: number, y: number, radius: number): void {
    for (const g of this.guards) {
      if (g.disabled || g.stunSec > 0 || g.def.kind !== 'mower') continue;
      if (Math.hypot(g.x - x, g.y - y) > radius) continue;
      g.stunSec = 4.5;
      g.cone.clear();
      g.sprite.setAngle(24);
      this.setGuardAlert(g, '💥 GEKIPPT!');
      this.save.mowersTipped += 1;
      this.spawnBurst(g.x, g.y - 8, 12, 0x79ffe0);
      this.triggerCameraPunch(115, 0.004);
      this.spawnFloatingText(g.x, g.y - 26, '💥 MÄHER GEKIPPT!', '#79ffe0');
      this.audio.playRollRam();
      this.audio.playSpark();
      this.checkAndCelebrateTrophies();
      this.checkpoint();
    }
  }

  private checkAndCelebrateTrophies(): void {
    const unlocked = evaluateNewTrophies(this.save);
    if (!unlocked.length) return;
    this.audio.playTrophy();
    this.hud.showTrophyToast(unlocked[0]!);
  }

  private spawnBurst(x: number, y: number, count: number, color: number): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 38 + Math.random() * 72;
      this.burstParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 22,
        size: 2.2 + Math.random() * 2,
        color,
        life: 0.42 + Math.random() * 0.2,
        maxLife: 0.62
      });
    }
  }

  private triggerCameraPunch(durationMs: number, intensity: number): void {
    if (this.reducedMotion) return;
    this.cameras.main.shake(durationMs, intensity);
  }

  private collectNearbyPickups(x: number, y: number): void {
    // 1. Live Bill Murmel selfie-loot world pickups
    for (const sub of this.sideSubTargets) {
      if (sub.done || sub.def.kind !== 'pickup') continue;
      if (Math.hypot(sub.def.x - x, sub.def.y - y) > 34) continue;
      sub.done = true;
      sub.sprite.destroy();
      sub.tag.destroy();
      this.spawnBurst(sub.def.x, sub.def.y - 6, 8, 0xffe484);
      this.spawnFloatingText(sub.def.x, sub.def.y - 14, `✓ ${sub.def.label}`, '#ffe278');
      this.audio.playLoot();
      this.checkWorldSideQuestProgress(sub.def.questId);
    }
    // 2. Hidden Trüffelnase buried stashes (collectible on walk-over when sniffed or close!)
    for (const hs of this.hiddenStashVisuals.values()) {
      if (hs.collected) continue;
      const reach = this.scentPulseSec > 0 ? 34 : 20;
      if (Math.hypot(hs.x - x, hs.y - y) > reach) continue;
      hs.collected = true;
      hs.glow.destroy();
      if (!this.save.collectedStashes.includes(hs.id)) this.save.collectedStashes.push(hs.id);
      this.save.bankedGlitzer += hs.glitzer;
      this.spawnBurst(hs.x, hs.y, 10, 0xffe484);
      this.spawnFloatingText(hs.x, hs.y - 16, `✨ ${hs.label} +${hs.glitzer} ★`, '#ffe588');
      this.audio.playLoot();
      this.checkpoint();
    }
    for (const drop of this.lootDrops) {
      if (drop.collected) continue;
      if (Math.hypot(drop.x - x, drop.y - y) > 34) continue;
      drop.collected = true;
      this.flyToHedgehog(drop.sprite);
      // Chain heist loot pickups for rising ×2 / ×3 / ×4 combo bonuses!
      this.comboCount = this.comboTimerSec > 0 ? Math.min(4, this.comboCount + 1) : 1;
      this.comboTimerSec = 6.5;
      if (this.comboCount > this.save.maxCombo) this.save.maxCombo = this.comboCount;
      const mult = comboBonusMultiplier(this.comboCount);
      const boostedGlitzer = Math.round(drop.glitzer * mult);
      const gained = addPocketGlitzer(this.save, boostedGlitzer);
      this.save.proviantGrams = Math.min(999, this.save.proviantGrams + drop.proviant);
      this.save.energy = Math.min(100, this.save.energy + 18);
      const comboSuffix = this.comboCount >= 2 ? ` 🔥×${this.comboCount}` : '';
      this.spawnFloatingText(drop.x, drop.y - 14, `+${gained || boostedGlitzer} ★${comboSuffix}`, '#ffe278');
      this.audio.playLoot(this.comboCount);
      this.recordHeistLoot(Math.max(gained, boostedGlitzer), drop.questId);
      this.checkAndCelebrateTrophies();
      this.checkpoint();
    }
    for (const p of this.proviantVisuals.values()) {
      if (p.collected) continue;
      if (Math.hypot(p.x - x, p.y - y) > 26) continue;
      p.collected = true;
      this.flyToHedgehog(p.sprite);
      this.save.proviantGrams = Math.min(999, this.save.proviantGrams + p.grams);
      this.save.energy = Math.min(100, this.save.energy + p.energy);
      this.spawnFloatingText(
        p.x,
        p.y - 12,
        p.kind === 'palabirne' ? `+${p.grams} g 🍐 Palabirne!` : `+${p.grams} g`,
        p.kind === 'palabirne' ? '#ffe278' : '#a8f288'
      );
      this.audio.playLoot();
    }
  }

  /** Lazily allocates & dirty-checks a guard's alert badge (avoids 20 empty Text canvases at boot + 60 FPS redraws). */
  private setGuardAlert(g: GuardRuntime, text: string): void {
    if (g.alertText === text) return;
    g.alertText = text;
    if (!text) {
      g.alertMark?.setVisible(false);
      return;
    }
    if (!g.alertMark) {
      g.alertMark = this.addWorldText(g.x, g.y + g.tagOffsetY - 14, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffcf5c'
      })
        .setOrigin(0.5)
        .setDepth(2180);
    } else {
      g.alertMark.setText(text).setVisible(true);
    }
  }

  /** The nearest guard who is awake, on duty and close enough to hear a noise this loud. */
  private guardInEarshot(x: number, y: number, level: number): GuardRuntime | null {
    let best: GuardRuntime | null = null, bestD = Infinity;
    for (const g of this.guards) {
      if (g.disabled || g.stunSec > 0 || (g.def.minAlarmStars && this.alarm.stars < g.def.minAlarmStars)) continue;
      const d = Math.hypot(g.x - x, g.y - y);
      if (d < bestD && isHeard(level, d)) {
        best = g;
        bestD = d;
      }
    }
    return best;
  }

  private updateGuardsAndAlarm(
    dt: number,
    px: number,
    py: number,
    inCover: boolean,
    noiseLevel: number,
    distractionPos: { x: number; y: number } | null
  ): void {
    const alarmSnap = this.alarm.getSnapshot();
    const heistActive = Boolean(this.activeHeist);
    this.alarm.setHeistContext(
      heistActive || this.save.pocketGlitzer > 0,
      this.activeHeist ? heistById(this.activeHeist.questId)?.maxStars ?? 4 : 3
    );

    let playerInCone = false;
    let guardContact = false;

    // Guards smell Stoney's notorious musk cloud from further away (`430 px`),
    // and being close to Stoney's stink cloud masks the Hedgehog's own scent!
    const stoneySnap = this.stoney.getSnapshot(this.save);
    const muskMasking =
      distractionPos !== null && Math.hypot(px - stoneySnap.x, py - stoneySnap.y) < 170;
    const effectiveCover = inCover || muskMasking;
    this.lastStealthMode = muskMasking ? 'musk' : inCover ? 'cover' : 'none';
    this.hedgehog.sprite.setAlpha(effectiveCover ? 0.68 : 1);

    for (const g of this.guards) {
      const visible = !g.def.minAlarmStars || this.alarm.stars >= g.def.minAlarmStars;
      const nearViewport = Math.abs(g.x - px) < 1050;
      if (nearViewport && !g.tagAttached) {
        g.tagAttached = true;
        const tag = this.addWorldText(0, g.tagOffsetY, g.def.name, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '8px',
          color: '#ffdfbf',
          backgroundColor: '#1f1215d4',
          padding: { x: 4, y: 1 }
        }).setOrigin(0.5);
        g.sprite.add(tag);
      }
      g.sprite.setVisible(visible && nearViewport);
      g.cone.setVisible(visible && !g.disabled && nearViewport);
      if (g.alertMark) g.alertMark.setVisible(visible && nearViewport && g.alertText.length > 0);
      if (!visible || g.disabled) continue;

      // Skip expensive path tessellation & sprite animation for far-offscreen guards unless lured
      if (!nearViewport && !distractionPos) {
        continue;
      }

      // Tipped mower stun recovery
      if (g.stunSec > 0) {
        g.stunSec = Math.max(0, g.stunSec - dt);
        g.cone.clear();
        if (g.stunSec === 0) {
          g.sprite.setAngle(0);
          this.setGuardAlert(g, '');
        }
        continue;
      }

      const pullRange = 340 + Math.round(stoneySnap.stinkIntensity * 95);
      const lured = Boolean(distractionPos && Math.hypot(distractionPos.x - g.x, distractionPos.y - g.y) < pullRange);
      const inMuskCloud = Boolean(distractionPos && Math.hypot(stoneySnap.x - g.x, stoneySnap.y - g.y) < 115);
      const targetX = lured && distractionPos ? distractionPos.x : g.forward ? g.def.patrolToX : g.def.x;
      const targetY = lured && distractionPos ? distractionPos.y : g.forward ? g.def.patrolToY : g.def.y;

      const dx = targetX - g.x;
      const dy = targetY - g.y;
      const dist = Math.hypot(dx, dy);
      const spd = g.def.speed * alarmSnap.stage.patrolSpeedMultiplier * (inMuskCloud ? 0.55 : 1);
      if (dist < 10) {
        if (!distractionPos) g.forward = !g.forward;
      } else {
        // Turn first, then walk: neither the guard nor its cone of sight flips round in a single frame.
        const turn = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - g.heading);
        g.heading = Phaser.Math.Angle.Wrap(g.heading + Phaser.Math.Clamp(turn, -GUARD_TURN * dt, GUARD_TURN * dt));
        const step = Math.min(dist, spd * dt * Math.max(0, Math.cos(turn)));
        g.x += (dx / dist) * step;
        g.y += (dy / dist) * step;
      }

      g.sprite.setPosition(g.x, g.y).setDepth(g.y);
      if (g.alertMark && g.alertText.length > 0) {
        g.alertMark.setPosition(g.x, g.y + g.tagOffsetY - 14);
      }
      if (g.artSprite && g.artSheet && g.artClip) {
        g.frameClock += dt;
        const dir = resolveFacing8(Math.cos(g.heading), Math.sin(g.heading), 'e');
        const frameIndex = Math.floor(g.frameClock * 11);
        applyDirectionalSpriteFrame(g.artSprite, g.artSheet, `${g.artClip}_${dir}`, false, frameIndex);
      }

      // Sight cone geometry & detection test
      const range = g.def.coneRange * alarmSnap.stage.coneRangeMultiplier;
      const distP = Math.hypot(px - g.x, py - g.y);
      let sees = false;
      if (alarmSnap.eligible && distP < range) {
        const angleToPlayer = Math.atan2(py - g.y, px - g.x);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToPlayer - g.heading));
        if (diff <= g.def.coneHalfAngleRad) sees = true;
      }
      if (sees) playerInCone = true;
      if (alarmSnap.eligible && distP < 24) guardContact = true;

      // Render readable translucent sight cone
      g.cone.clear();
      const coneColor = sees ? 0xff5a4f : distractionPos ? 0x6ce8c2 : 0xffdf78;
      g.cone.fillStyle(coneColor, sees ? 0.28 : 0.14);
      g.cone.beginPath();
      g.cone.moveTo(g.x, g.y);
      g.cone.arc(g.x, g.y, range, g.heading - g.def.coneHalfAngleRad, g.heading + g.def.coneHalfAngleRad);
      g.cone.closePath();
      g.cone.fillPath();

      if (inMuskCloud) {
        this.setGuardAlert(g, '☁️ Hust. Marder!');
      } else if (lured) {
        this.setGuardAlert(g, '☁️ Wer war das?');
      } else if (sees) {
        this.setGuardAlert(g, alarmSnap.spottedMeter > 0.65 ? '!' : `? ${Math.round(alarmSnap.spottedMeter * 100)}%`);
      } else if (g === this.listener) {
        this.setGuardAlert(g, `👂 ${Math.round(alarmSnap.spottedMeter * 100)}%`);
      } else {
        this.setGuardAlert(g, '');
      }
    }

    // Sweeping Compound Hof-Flutlichter (Security Searchlights)
    for (const sl of this.searchlights) {
      if (sl.disabled || Math.abs(sl.cx - px) > 760) {
        sl.spot.setVisible(false);
        sl.beam.clear();
        continue;
      }
      sl.phase += dt * sl.speed;
      const sx = sl.cx + Math.sin(sl.phase) * sl.sweepX;
      const sy = sl.cy + Math.cos(sl.phase * 1.4) * sl.sweepY;
      const hitPlayer = alarmSnap.eligible && !effectiveCover && Math.hypot(px - sx, py - sy) < sl.radius;
      if (hitPlayer) playerInCone = true;
      sl.spot
        .setVisible(true)
        .setPosition(sx, sy)
        .setFillStyle(hitPlayer ? 0xff5a4f : 0xffe07d, hitPlayer ? 0.34 : 0.16)
        .setStrokeStyle(1.8, hitPlayer ? 0xff8e7a : 0xfff0b3, hitPlayer ? 0.9 : 0.45);
      sl.beam.clear();
      sl.beam.fillStyle(hitPlayer ? 0xff5a4f : 0xffe07d, hitPlayer ? 0.14 : 0.06);
      sl.beam.fillTriangle(sl.cx, sl.cy - 135, sx - sl.radius * 0.8, sy, sx + sl.radius * 0.8, sy);
    }

    const result = this.alarm.update(dt, {
      inVisionCone: playerInCone,
      inCover: effectiveCover,
      noiseLevel,
      curled: this.hedgehog.isCurled,
      guardContact
    });

    if (result.escalatedTo) {
      if (this.activeHeist) {
        this.activeHeist.peakAlarmStars = Math.max(this.activeHeist.peakAlarmStars ?? 0, result.escalatedTo);
      }
      this.audio.playAlarmStar(result.escalatedTo);
      this.triggerCameraPunch(130, 0.0045);
    }
    if (this.activeHeist && this.alarm.stars > (this.activeHeist.peakAlarmStars ?? 0)) {
      this.activeHeist.peakAlarmStars = this.alarm.stars;
    }

    if (result.escaped && this.activeHeist?.phase === 'getaway') {
      this.completeActiveHeist();
    } else if (result.busted) {
      this.handleBusted();
    }
  }

  private handleBusted(): void {
    const lost = this.save.pocketGlitzer;
    this.save.pocketGlitzer = 0;
    this.save.totalBusted += 1;
    this.alarm.clear();
    // An extra heist may have its hideout in the next valley.
    const extra = EXTRA_HEISTS.find((h) => h.id === this.activeHeist?.questId);
    const r = extra ? regionAtX(extra.safehouseX) : regionById(this.save.currentRegion);
    this.save.playerX = r.safehouse.x;
    this.save.playerY = r.safehouse.y + 30;
    this.hedgehog.setFootPosition(this.save.playerX, this.save.playerY);
    this.cameras.main.centerOn(this.save.playerX, this.save.playerY);
    this.comboCount = this.comboTimerSec = 0;
    this.stoney.teleportNear(r.safehouse.x, r.safehouse.y + 30);
    if (this.activeHeist) {
      this.restockLoot(this.activeHeist.questId);
      this.activeHeist.phase = 'scout';
      this.activeHeist.lootSecured = 0;
      this.activeHeist.bustedInAttempt = true;
    }
    this.audio.playBusted();
    this.hud.showBanner(
      'EINKASSIERT!',
      lost > 0 ? `${lost} ★ aus der Tasche sind weg · Neustart am Versteck` : 'Zurück im Versteck. Noch einmal.',
      'busted',
      3200
    );
    this.stoney.say('„Das war nichts, Bruder. Einmal schnaufen, dann noch einmal.“', 4.5);
    this.checkpoint();
  }

  /** Two lakes nobody swims in, and three tents and a church nobody walks through. */
  private onShore(x: number, y: number): { x: number; y: number } {
    const p = dryFeet(x, y), q = karerShore(p.x, p.y);
    const r = aroundTents(q.x, q.y);
    return aroundVillage(r.x, r.y);
  }

  /** One of the places is telling the end of its story: everybody stands still and looks. */
  private get onlyLooking(): boolean {
    return this.villnoess.watching || this.karer.watching || this.sonnenuhr.watching || this.spatzen.watching;
  }

  /** The picture leaves the hedgehog for a while; without a place it comes back. */
  private lookAt(to?: { x: number; y: number }): void {
    const cam = this.cameras.main;
    if (!to) return void cam.startFollow(this.hedgehog.sprite, true, 0.14, 0.14);
    cam.stopFollow();
    cam.pan(to.x, to.y, this.reducedMotion ? 1 : 600, 'Sine.easeInOut', true);
  }

  private resolveContextInteraction(x: number, y: number): ContextInteraction | null {
    if (this.onlyLooking) return null; // nothing to do but look
    const lake = this.prags.context(x, y, this.alarm.stars === 0) ?? this.karer.context(x, y) ?? (this.alarm.stars ? null : this.sonnenuhr.context(x, y) ?? this.spatzen.context(x, y));
    if (lake) return { label: lake.label, shortLabel: lake.shortLabel, actionKind: lake.kind, run: lake.run };
    if (this.prags.rowing) return null;
    const pass = this.alarm.stars ? null : this.west.context(x, y);
    if (pass) return { label: pass.label, shortLabel: pass.shortLabel, actionKind: pass.kind, run: pass.run };
    if (this.west.task) return null; // one thing at a time
    if (Math.hypot(x-KEGEL_LANE.x,y-KEGEL_LANE.y) < 64) {
      return { label: 'Waldkegeln', shortLabel: 'Kegeln', actionKind: 'inspect',
        run: () => this.hud.openLaneGame(this.save,'kegel') };
    }
    if (Math.hypot(x-MOSS_TABLE.x,y-MOSS_TABLE.y) < 64) {
      return { label: 'Moos-Snooker spielen', shortLabel: 'Spielen', actionKind: 'inspect',
        run: () => this.hud.openLaneGame(this.save,'moss') };
    }
    // 0. Nearby Dynamic Street Encounter (`◆` Drone / Hiker Pack / Hot Oldtimer)
    if (this.activeEncounter && Math.hypot(this.activeEncounter.x - x, this.activeEncounter.y - y) < 58) {
      const enc = this.activeEncounter;
      return {
        label:
          enc.kind === 'hot_oldtimer'
            ? 'Stoney ans Oldtimer-Kabel pfeifen'
            : `${enc.title} schnappen`,
        actionKind: enc.kind === 'hot_oldtimer' ? 'inspect' : 'eat',
        run: () => {
          if (enc.kind === 'hot_oldtimer' && enc.strain) {
            this.stoney.command(
              {
                id: enc.id,
                kind: 'taste_vehicle',
                x: enc.x,
                y: enc.y + 12,
                label: 'Oldtimer-Kabel-Kick!',
                strain: enc.strain
              },
              this.save
            );
            this.audio.playWhistle();
          } else {
            this.completeActiveEncounter();
          }
        }
      };
    }

    // 0.5 Exposed Vinschgau Finale Boss Cyber-Mäher MK-VI ([F] triggers immediate Kugel-Schub slam!)
    if (
      this.cyberBoss &&
      !this.cyberBoss.defeated &&
      !this.cyberBoss.shielded &&
      Math.hypot(this.cyberBoss.x - x, this.cyberBoss.y - y) < 76
    ) {
      return {
        label: '💥 Kugel-Schub · Cyber-Mäher rammen!',
        actionKind: 'dig',
        run: () => this.tryRamCyberBoss(x, y, 86)
      };
    }

    // 1. Nearby Safehouse (banks loot, completes getaway heist, heals & saves)
    for (const r of this.world.regions) {
      if (Math.hypot(r.safehouse.x - x, r.safehouse.y - y) < 62) {
        const isGetaway = this.activeHeist?.phase === 'getaway';
        return {
          label: isGetaway ? 'Beute im Versteck sichern!' : `Versteck · ${r.name}`,
          shortLabel: isGetaway ? 'Sichern' : 'Versteck',
          actionKind: 'nest',
          run: () => {
            if (isGetaway) {
              this.completeActiveHeist();
              return;
            }
            const banked = bankPocketGlitzer(this.save);
            this.save.energy = 100;
            this.save.day += 1;
            this.alarm.clear();
            this.checkpoint();
            this.audio.playLoot();
            this.hud.showBanner(
              'VERSTECK GESICHERT',
              banked > 0 ? `+${banked} ★ Glitzerkram gebunkert · Volle Energie` : 'Ausgeruht & Spielstand gespeichert',
              'region',
              2100
            );
          }
        };
      }
    }

    // 2. Breakable crate (Kugel-Schub on [F] too for effortless mobile play!)
    for (const c of this.world.crates) {
      if (this.save.brokenCrates.includes(c.id)) continue;
      if (Math.hypot(c.x - x, c.y - y) < 46) {
        return {
          label: 'Kugel-Schub · Kiste knacken',
          shortLabel: 'Knacken',
          actionKind: 'dig',
          run: () => {
            this.tryCrackNearbyCrates(x, y, 52);
          }
        };
      }
    }

    // 2.5 Smashable Sau'l Goodman speculator signs & clogged Vinschgau Waal branch dams ([F] or Kugel-Schub!)
    for (const sub of this.sideSubTargets) {
      if (sub.done || (sub.def.kind !== 'smash_sign' && sub.def.kind !== 'waal_dam')) continue;
      if (Math.hypot(sub.def.x - x, sub.def.y - y) < 56) {
        return {
          label:
            sub.def.kind === 'waal_dam'
              ? `🌊 Kugel-Schub · ${sub.def.label} räumen`
              : `Kugel-Schub · ${sub.def.label} umstoßen`,
          shortLabel: 'Rammen',
          actionKind: 'dig',
          run: () => this.trySmashSpeculatorSigns(x, y, 62)
        };
      }
    }

    // 2.55 Carved Pustertal Krampus / Tuifl Mask (scares Kläff Bezos & all nearby guards!)
    if (this.krampusCooldownSec <= 0 && Math.hypot(13440 - x, 415 - y) < 58) {
      return {
        label: '👹 Krampus-Maske schütteln',
        actionKind: 'inspect',
        run: () => this.triggerKrampusScare()
      };
    }

    // 2.56 Bozen „Walther-Maus-Park“ gleaming shopping mall satire!
    if (Math.hypot(9835 - x, 410 - y) < 56) {
      return {
        label: '🏢 Walther-Maus-Park (Bozen) anschauen',
        actionKind: 'inspect',
        run: () => {
          this.hud.startDialogue([
            {
              who: 'Ich',
              text: 'Der Walther-Maus-Park. Glas, Marmor, eine Schiebetür. Daneben stehen seit achthundert Jahren die Lauben und kommen ohne aus.',
              mood: 'dry'
            },
            {
              who: 'Stoney',
              text: 'Da drin kostet eine einzige Keschtn vierzehn Euro, mit Haferschaum. Ich hab die Tür zehnmal auf- und zugehen lassen. Das war gratis.',
              mood: 'chill'
            }
          ]);
        }
      };
    }

    // 2.57 Eisacktal Törggelen Keschtn-Röster & „Siaßer“ (warm chestnut energy boost + Stoney wine-must banter!)
    if (this.keschtnCooldownSec <= 0 && Math.hypot(11200 - x, 760 - y) < 56) {
      return {
        label: '🌰 Heiße Keschtn & Sußer kosten (+35 ⚡)',
        actionKind: 'eat',
        run: () => {
          this.keschtnCooldownSec = 25;
          this.save.energy = Math.min(100, this.save.energy + 35);
          this.save.proviantGrams += 20;
          this.audio.playLoot(2);
          this.spawnBurst(11200, 740, 10, 0xffc864);
          this.spawnFloatingText(x, y - 34, '+35 ⚡ 🌰 Heiße Keschtn!', '#ffe278');
          this.stoney.say(
            '„Der Sußer ist noch gar kein Wein, sagen sie. Ich merk überhaupt nichts. … Warum bist du zwei?“',
            4.8
          );
          this.checkpoint();
        }
      };
    }

    // 2.6 Armored ImmoMaus Vaults (interactive Brass-Dial Safe-Cracking Mini-Game!)
    for (const v of HEIST_VAULTS) {
      if (this.save.crackedVaults.includes(v.id)) continue;
      if (Math.hypot(v.x - x, v.y - y) < 58) {
        return {
          shortLabel: 'Tresor',
          label: `🔐 Tresor knacken · ${v.label}`,
          actionKind: 'inspect',
          run: () => {
            this.hud.openSafeCrackGame(v.label, v.rewardGlitzer, () => {
              if (!this.save.crackedVaults.includes(v.id)) this.save.crackedVaults.push(v.id);
              const gained = addPocketGlitzer(this.save, v.rewardGlitzer);
              this.save.bankedGlitzer += v.rewardGlitzer;
              this.vaultMarkers.get(v.id)?.badge.setText('🔓 GEKNACKT').setColor('#a8f288');
              this.audio.playVaultOpen();
              this.spawnBurst(v.x, v.y - 6, 16, 0xffe278);
              this.recordHeistLoot(Math.max(gained, v.rewardGlitzer), v.questId);
              this.hud.showBanner('🔐 TRESOR OFFEN', `${v.label} · +${v.rewardGlitzer} ★ Glitzerkram`, 'victory', 2800);
              this.checkAndCelebrateTrophies();
              this.checkpoint();
            });
          }
        };
      }
    }

    // 2.9 Chiara with her camera, and everybody waiting on the Seceda meadow
    if (this.secedaStage === 'camera' && Math.hypot(CHIARA_SPOT.x - x, CHIARA_SPOT.y - y) < 62) {
      return { label: 'Chiara Pfauragni · „Raus aus dem Bild!“', shortLabel: 'Kamera', actionKind: 'talk', run: () => this.talkToChiara() };
    }
    const waiting = this.seceda.chatPartner(x, y);
    if (waiting) {
      return { label: `${waiting.name} · Ratschen`, shortLabel: 'Ratschen', actionKind: 'talk', run: () => this.hud.startDialogue(waiting.lines()) };
    }

    // 2.92 Keeping the coach in Villnöss: a sheep, a cable, a flag
    if (this.villnoess.stage === 'hold') {
      const sheep = this.villnoess.sheep();
      if (this.villnoess.open('schaf') && Math.hypot(sheep.x - x, sheep.y - y) < 60) {
        return { label: 'Mähdonna vor den Bus schicken', shortLabel: 'Schicken', actionKind: 'talk', run: () => {
          this.villnoess.sendSheep();
          this.stoney.say(SHEEP_SENT, 3);
        } };
      }
      if (this.villnoess.open('kabel') && Math.hypot(BUS_REAR.x - x, BUS_REAR.y - y) < 58) {
        return { label: 'Stoney ans Zündkabel schicken', shortLabel: 'Kabel', actionKind: 'inspect', run: () => {
          this.audio.playWhistle();
          this.stoney.command(this.busCable(), this.save);
          this.stoney.say(CABLE_ORDER, 2.6);
        } };
      }
      if (this.villnoess.open('faehnchen') && Math.hypot(FLAG.x - x, FLAG.y - y) < 46) {
        return { label: 'Fähnchen mitnehmen', shortLabel: 'Fähnchen', actionKind: 'eat', run: () => {
          if (this.villnoess.flagWatched) return void this.stoney.say(FLAG_SEEN, 1.8);
          this.villnoess.takeFlag();
          this.audio.playLoot();
          this.stoney.say(FLAG_TAKEN, 2.6);
        } };
      }
    }
    const atRanui = this.villnoess.chatPartner(x, y);
    if (atRanui) {
      return { label: `${atRanui.name} · Ratschen`, shortLabel: 'Ratschen', actionKind: 'talk', run: () => this.hud.startDialogue(atRanui.lines()) };
    }

    // 2.95 The small cairn among the Mandln, and the toad who counts them
    if (this.mandln.stage === 'heart' && Math.hypot(HEART.x - x, HEART.y - y) < 110) {
      return { label: 'Einen Stein dazulegen', shortLabel: 'Stein', actionKind: 'inspect', run: () => this.pickStone() };
    }
    const toadTalk = this.mandln.chatPartner(x, y);
    if (toadTalk) {
      return { label: 'Krötney Spears · Ratschen', shortLabel: 'Ratschen', actionKind: 'talk', run: () => this.hud.startDialogue(toadTalk, () => this.mandln.chatted()) };
    }

    // 3. Side Quest givers (?) & Buddel Spencer breakable tunnel root-piles
    for (const q of SIDE_QUESTS) {
      if (q.id === WEST_QUEST) continue;
      if (this.save.completedSideQuests.includes(q.id)) {
        // The Eisacktal Weinfass stays playable anytime for Watten rematches!
        if (q.id === 'sq_watten_eisacktal' && Math.hypot(q.x - x, q.y - y) < 62) {
          return {
            label: '🃏 Watten-Revanche · Sepp & Gitti (+12 ★)',
            actionKind: 'talk',
            run: () => this.openWattenBarrelMatch()
          };
        }
        continue;
      }
      if (Math.hypot(q.x - x, q.y - y) < 62) {
        const activeSub = this.activeWorldSideQuests.has(q.id);
        return {
          label: activeSub
            ? `${q.giver} · Auftrag läuft`
            : q.kind === 'tunnel'
              ? `Wurzeln freistoßen · ${q.giver}`
              : `${q.giver} · ${q.title}`,
          shortLabel: q.kind === 'tunnel' ? 'Freilegen' : undefined,
          actionKind: q.kind === 'tunnel' ? 'dig' : 'talk',
          run: () => this.triggerSideQuest(q)
        };
      }
    }

    // 4. Hehler booths (Stefan Rabe / Elon Maus)
    for (const h of this.world.hehlers) {
      if (Math.hypot(h.x - x, h.y - y) < 62) {
        return {
          label: `${h.name} öffnen`,
          actionKind: 'talk',
          run: () => this.hud.openHehlerShop(this.save, h.seller)
        };
      }
    }

    // 5. Buddel-Tunnel fast travel mound
    for (const r of this.world.regions) {
      if (Math.hypot(r.tunnel.x - x, r.tunnel.y - y) < 52) {
        return {
          label: 'Buddel-Tunnel · Karte öffnen',
          actionKind: 'inspect',
          run: () => {
            if (!this.save.unlockedTunnels.includes(r.id)) {
              this.save.unlockedTunnels.push(r.id);
              this.checkpoint();
            }
            this.hud.openMap(this.save);
          }
        };
      }
    }

    // 6. Satirical „BESETZT!“ rental flyer signs
    for (const ad of RENTAL_ADS) {
      if (Math.hypot(ad.x - x, ad.y - y) < 48) {
        return {
          label: 'Inserat lesen',
          actionKind: 'read',
          run: () => {
            if (!this.save.inspectedAds.includes(ad.id)) {
              this.save.inspectedAds.push(ad.id);
              this.save.bankedGlitzer += 5;
              this.checkAndCelebrateTrophies();
              this.checkpoint();
            }
            this.hud.startDialogue([
              { who: ad.headline, text: ad.body },
              { who: 'Stoney', text: ad.stoneyComment.replace(/^Stoney:\s*/, '') }
            ]);
          }
        };
      }
    }

    // 7. Scenic Südtirol Postcard camera viewpoints
    for (const pc of POSTCARD_SPOTS) {
      if (Math.hypot(pc.x - x, pc.y - y) < 52) {
        const already = this.save.collectedPostcards.includes(pc.id);
        return {
          label: already ? `Postkarte ansehen · ${pc.title}` : `📸 Postkarte knipsen · ${pc.title}`,
          actionKind: 'inspect',
          run: () => {
            this.audio.playShutter();
            this.hud.triggerCameraFlash();
            if (!already) {
              this.save.collectedPostcards.push(pc.id);
              this.save.bankedGlitzer += 12;
              this.postcardMarkers.get(pc.id)?.badge.setText('📸 ✓').setColor('#a8f288');
              this.spawnBurst(pc.x, pc.y - 10, 10, 0xffe896);
              this.hud.showBanner('📸 POSTKARTE', `${pc.title} · +12 ★ Glitzerkram`, 'victory', 2600);
              this.checkAndCelebrateTrophies();
              this.checkpoint();
            }
            this.hud.startDialogue([
              { who: `📸 ${pc.title}`, text: pc.caption },
              { who: 'Stoney', text: pc.stoneyNote.replace(/^Stoney:\s*/, '') }
            ]);
          }
        };
      }
    }

    // 7.5 The named animals on their meadows (Gwen Stutefani and the Villnösser flock)
    const partner = this.wildlife.chatPartner(x, y);
    if (partner) {
      return {
        label: `${partner.name} · Ratschen`,
        shortLabel: 'Ratschen',
        actionKind: 'talk',
        run: () => this.hud.startDialogue(partner.start())
      };
    }

    // 8. Custom World-Editor placed collectibles, notes & encounters in Year 2 South Tyrol!
    for (const cp of this.customPlacements) {
      if (cp.collected) continue;
      const dist = Math.hypot(cp.item.x - x, cp.item.y - y);
      if (cp.item.collect && dist < Math.max(36, cp.item.radius)) {
        cp.collected = true;
        cp.img.destroy();
        this.save.bankedGlitzer += 8;
        this.spawnBurst(cp.item.x, cp.item.y - 8, 8, 0xffe896);
        this.spawnFloatingText(cp.item.x, cp.item.y - 18, `+8 ★ ${editorAssetLabel(cp.item.asset)}`, '#ffe896');
        this.audio.playLoot();
        this.checkpoint();
        continue;
      }
      if ((cp.item.note || cp.item.lines.length > 0) && dist < Math.max(46, cp.item.radius)) {
        return {
          label: cp.item.note ? `Lesen · ${editorAssetLabel(cp.item.asset)}` : `Sprechen · ${editorAssetLabel(cp.item.asset)}`,
          actionKind: cp.item.note ? 'read' : 'talk',
          run: () => this.previewCustomPlacement(cp.item)
        };
      }
    }

    return null;
  }

  private applyCustomEditorWorld(
    items: Placement[],
    walls: EditorWall[],
    lakes: { x: number; y: number; w: number; h: number }[]
  ): void {
    for (const item of items) {
      const texKey = editorSheets.get(item.asset)?.key ?? item.asset;
      if (!this.textures.exists(texKey)) continue;
      const img = drawPlacement(this, item);
      this.customPlacements.push({ item, img });
      if (item.solid) {
        const fp = editorFootprint(item, img.displayWidth, img.displayHeight);
        const rect: WorldWall = {
          id: `custom_solid_${item.id ?? `${item.x}_${item.y}`}`,
          regionId: regionAtX(item.x).id,
          x: fp.x,
          y: fp.y,
          w: fp.width,
          h: fp.height,
          kind: 'stone'
        };
        this.wallVisuals.set(rect.id, { rect, gfx: this.add.container(0, 0) });
      }
    }
    for (const [idx, ew] of walls.entries()) {
      const vertical = ew.dy > 0;
      const rect: WorldWall = {
        id: `custom_wall_${idx}`,
        regionId: regionAtX(ew.x).id,
        x: ew.x - (vertical ? 6 : 0),
        y: ew.y - (vertical ? 0 : 6),
        w: ew.dx || 14,
        h: ew.dy || 14,
        kind: ew.type === 'dry-stone' || ew.type === 'concrete' ? 'stone' : 'fence'
      };
      const container = this.add.container(0, 0).setDepth(rect.y + rect.h);
      if (ew.type === 'hedge') {
        const count = Math.max(1, Math.ceil(Math.max(rect.w, rect.h) / 36));
        for (let i = 0; i < count; i++) {
          const px = vertical ? rect.x + rect.w / 2 : rect.x + ((i + 0.5) / count) * rect.w;
          const py = vertical ? rect.y + ((i + 0.5) / count) * rect.h : rect.y + rect.h / 2;
          container.add(this.add.image(px, py, SCENERY_SPRITES.wildHedgeA).setScale(0.74));
        }
      } else if (vertical) {
        for (let py = rect.y + 20; py < rect.y + rect.h; py += 40) {
          container.add(this.add.image(rect.x + rect.w / 2, py, SCENERY_SPRITES.larchPostV).setScale(1));
        }
      } else {
        const isStone = ew.type === 'dry-stone' || ew.type === 'concrete';
        container.add(drawSceneryRun(this, isStone ? SCENERY_SPRITES.dryStoneWall : SCENERY_SPRITES.larchFence,
          rect.x, rect.x + rect.w, rect.y + rect.h / 2 + 13, isStone ? 26 : 28));
      }
      this.wallVisuals.set(rect.id, { rect, gfx: container });
    }
    for (const [idx, lk] of lakes.entries()) {
      const rect: WorldWall = {
        id: `custom_lake_${idx}`,
        regionId: regionAtX(lk.x).id,
        x: lk.x,
        y: lk.y,
        w: lk.w,
        h: lk.h,
        kind: 'water'
      };
      const gfx = this.add
        .rectangle(lk.x + lk.w / 2, lk.y + lk.h / 2, lk.w, lk.h, 0x1e536b, 0.88)
        .setStrokeStyle(3, 0x76b8c4, 0.7)
        .setDepth(16);
      this.wallVisuals.set(rect.id, { rect, gfx });
    }
  }

  private previewCustomPlacement(item: Placement, onDone?: () => void): void {
    const speakerName = (speaker: string, who?: string): string => {
      if (who) return who;
      const map: Record<string, string> = {
        hedgehog: 'Ich',
        marten: 'Stoney',
        wood_mouse: 'Elon Maus',
        dormouse: 'Rosi Haselhoff',
        hen: 'Hennifer Lopez',
        moth: 'Falter White',
        badger: 'Sepp der Schlaudachs',
        mole: 'Buddel Spencer',
        fox: 'Gitti die Fuchs-Wirtin'
      };
      return map[speaker] ?? editorAssetLabel(item.asset);
    };
    const beats: { who: string; text: string }[] = [];
    if (item.note) {
      beats.push({ who: editorAssetLabel(item.asset), text: item.note });
    }
    for (const line of item.lines) {
      beats.push({ who: speakerName(line.speaker, line.who), text: line.text });
    }
    if (!beats.length) {
      beats.push({ who: editorAssetLabel(item.asset), text: 'Platziertes Objekt in Südtirol.' });
    }
    this.hud.startDialogue(beats, onDone);
  }

  private fastTravelTo(regionId: RegionId): void {
    if (this.activeHeist?.phase === 'getaway' && !this.alarm.stars) {
      this.stoney.say('„Bring die Beute erst zu Fuß ins Versteck.“', 3.4);
      return;
    }
    if (this.alarm.stars > 0) {
      this.stoney.say('„Bei Alarm gräbt Buddel nicht. Erst die Sterne abschütteln.“', 3.4);
      return;
    }
    const r = regionById(regionId);
    this.save.playerX = r.safehouse.x;
    this.save.playerY = r.safehouse.y + 34;
    this.hedgehog.setFootPosition(this.save.playerX, this.save.playerY);
    this.stoney.teleportNear(r.safehouse.x, r.safehouse.y + 34);
    this.cameras.main.centerOn(r.safehouse.x, r.safehouse.y + 34);
    this.save.currentRegion = regionId;
    this.lastRegionId = regionId;
    this.checkpoint();
    this.audio.playRegionCard();
    this.hud.showBanner(`BUDDEL-EXPRESS · ${r.name}`, r.subtitle, 'region', 2200);
  }

  /** Chiara gives the camera away, and three pictures later she would rather be somewhere else. */
  private talkToChiara(): void {
    const q = sideQuestById(SECEDA_QUEST)!;
    this.hud.startDialogue(CHIARA_ASKS, () => this.hud.openSecedaPhoto(this.photoArt(), () => {
      this.secedaStage = 'leaving';
      this.hud.startDialogue(chiaraLeaves(this.save.completedSideQuests.includes('sq_pfauragni_kaltern')), () =>
        this.seceda.chiaraToTurnstile(() => {
          this.audio.playBarrelKnock();
          this.hud.startDialogue(q.completeBeats, () => {
            this.secedaStage = 'done';
            this.seceda.everybodyLeaves();
            this.finalizeSideQuest(q);
          });
        }));
    }));
  }

  /** What Stoney can reach at the back of the coach. */
  private busCable(): StoneyTarget {
    return { id: VILLNOESS_CABLE, kind: 'chew_cable', ...BUS_REAR, label: 'Zündkabel ausstecken' };
  }

  /** At the small cairn: one stone, one line, and then the fog lifts. */
  private pickStone(): void {
    const q = sideQuestById(MANDLN_QUEST)!;
    this.hud.openPick('Was legst du dazu?', STONE_CHOICES, (choice) => this.hud.startDialogue(choice.says, () => {
      this.audio.playBarrelKnock();
      this.mandln.layStone(() => this.hud.startDialogue(q.completeBeats, () => this.finalizeSideQuest(q)));
    }));
  }

  /** Lets the viewfinder draw the same animals and props that stand on the meadow. */
  private photoArt(): PhotoArt {
    const draw = (ctx: CanvasRenderingContext2D, frame: Phaser.Textures.Frame | null, x: number, y: number, scale: number, ax: number, ay: number) => {
      if (!frame || !isPainted(frame)) return;
      const left = Math.round(x - frame.realWidth * ax * scale), top = Math.round(y - frame.realHeight * ay * scale);
      ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
        left + frame.x * scale, top + frame.y * scale, frame.cutWidth * scale, frame.cutHeight * scale);
    };
    return {
      animal: (ctx, sheet, tag, n, x, y, size) => {
        const json = this.cache.json.get(sheet.key) as Parameters<typeof atlasResolution>[0] & { meta?: { frameTags?: { name: string; from: number; to: number }[] } };
        const clip = json?.meta?.frameTags?.find((t) => t.name === tag);
        if (!clip) return;
        draw(ctx, this.textures.getFrame(sheet.key, String(clip.from + (n % (clip.to - clip.from + 1)))), x, y, size / atlasResolution(json),
          sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
      },
      prop: (ctx, key, x, y, size) => {
        draw(ctx, this.textures.getFrame(key), x, y, size, 0.5, 1);
      },
      portrait: this.resolveSpeakerPortrait('Chiara Pfauragni'),
      shutter: () => this.audio.playShutter(),
      reducedMotion: this.reducedMotion
    };
  }

  private triggerSideQuest(q: (typeof SIDE_QUESTS)[number]): void {
    // Whoever asks again about a job that is under way is on that job again.
    if (this.sideJobs.get(q.id)?.objective || this.activeWorldSideQuests.has(q.id) || (q.id === SECEDA_QUEST && this.secedaStage === 'camera')) {
      this.save.trackedQuestId = q.id;
    }
    // Interactive modal mini-games for Rosi, Kim Kuhdashian & Igel Pop!
    if (q.id === 'sq_rosi_meran') {
      this.hud.openRosiBreathingGame(() => this.finalizeSideQuest(q));
      return;
    }
    if (q.id === 'sq_kim_alm') {
      this.hud.openKimJuryGame(() => this.finalizeSideQuest(q));
      return;
    }
    if (q.id === 'sq_pfauragni_kaltern') {
      this.hud.openPfauragniGame(() => {
        this.cableVisuals.get('cb_side_pfauragni')?.destroy();
        this.cableVisuals.delete('cb_side_pfauragni');
        this.finalizeSideQuest(q);
      });
      return;
    }
    if (q.id === 'sq_igel_pop_vinschgau') {
      this.hud.openIgelPopTrivia(() => this.finalizeSideQuest(q));
      return;
    }
    if (q.id === 'sq_watten_eisacktal') {
      this.openWattenBarrelMatch();
      return;
    }
    if (q.id === 'sq_biathlon_antholz') {
      this.hud.openBiathlonGame(() => this.finalizeSideQuest(q));
      return;
    }
    if (q.id === SECEDA_QUEST) {
      if (this.secedaStage === 'camera') {
        this.stoney.say('„Drüben beim Ringlicht. Die mit dem anderen Rad.“', 3.5);
      } else if (this.secedaStage === 'open') {
        this.hud.startDialogue(q.introBeats, () => {
          this.secedaStage = 'camera';
          this.save.trackedQuestId = q.id;
          this.hud.showBanner('NUR ICH UND DIE BERGE', 'Unten durchs Drehkreuz und rüber zu Chiara Pfauragni.', 'region', 2600);
        });
      }
      return;
    }
    if (q.id === KARER_QUEST) {
      if (this.karer.stage === 'open') {
        this.hud.startDialogue(q.introBeats, () => {
          this.karer.begin();
          this.save.trackedQuestId = q.id;
          this.hud.showBanner('ABGETAUCHT', 'Erst der Ranger, dann die Drohnen, dann das Licht.', 'region', 2800);
        });
      } else {
        this.stoney.say({
          ranger: '„Vorne am Geländer schwebt der Ranger.“', drones: '„Lass dich filmen. Und dann schön langsam zum Ranger.“'
        }[this.karer.stage as string] ?? '„Scherbe für Scherbe, bis der Mond in der Mitte landet.“', 3.4);
      }
      return;
    }
    if (q.id === SPATZEN_QUEST) {
      if (this.spatzen.stage === 'open') {
        this.hud.startDialogue(q.introBeats, () => {
          this.spatzen.begin();
          this.save.trackedQuestId = q.id;
          this.hud.showBanner('ES GEHT HURTIG DURCH FLEISS', 'Pfeif die Spatzen auf ihre Drähte. Wie, steht auf der Liedtafel.', 'region', 2800);
        });
      }
      return;
    }
    if (q.id === UHR_QUEST) {
      if (this.sonnenuhr.stage === 'open') {
        this.hud.startDialogue(q.introBeats, () => {
          this.sonnenuhr.begin();
          this.save.trackedQuestId = q.id;
          this.hud.showBanner('ZEHN UHR IST CHECK-OUT', 'Lies die Tafel. Dann stell dich unter die richtige Stunde.', 'region', 2800);
        });
      } else {
        this.stoney.say(this.sonnenuhr.hasEaten ? SOLO_FED : SOLO_WAITS, 4);
      }
      return;
    }
    if (q.id === PRAGS_QUEST) {
      if (this.prags.stage === 'open') {
        this.hud.startDialogue(q.introBeats, () => {
          this.prags.begin();
          this.save.trackedQuestId = q.id;
          this.hud.showBanner('BOOT NEUN, BITTE ZURÜCK', 'Erst der Schwan, dann das Boot.', 'region', 2600);
        });
      } else {
        this.stoney.say(this.prags.stage === 'swan' ? '„Erst der Schwan. Frag ihn nach Boot neun.“' : '„Boot sechs, vorne am Steg.“', 3);
      }
      return;
    }
    if (q.id === VILLNOESS_QUEST) {
      if (this.villnoess.stage === 'open') {
        this.hud.startDialogue(q.introBeats, () => {
          this.villnoess.begin();
          this.save.trackedQuestId = q.id;
          this.hud.showBanner('VIER MINUTEN', 'Beim nächsten Bus: Schaf, Kabel, Fähnchen.', 'region', 2600);
        });
      } else {
        this.stoney.say('„Schaf vor den Bus, ich ans Kabel, du ans Fähnchen. Das Schaf zuerst.“', 3.5);
      }
      return;
    }
    if (q.id === MANDLN_QUEST) {
      if (this.mandln.stage === 'count') {
        this.stoney.say('„Zu jedem hin, hat sie gesagt. Den ganz oben am Weg auch.“', 3.5);
      } else if (this.mandln.stage === 'open') {
        this.hud.startDialogue(q.introBeats, () => {
          this.mandln.begin();
          this.save.trackedQuestId = q.id;
          this.hud.showBanner('STOANERNE MANDLN', 'Geh zu jedem hin. Lass keinen aus.', 'region', 2600);
        });
      } else {
        this.stoney.say('„Frag nicht die Kröte. Geh dem Licht nach.“', 3);
      }
      return;
    }
    if (q.id === 'sq_wolf_meran') {
      this.audio.playSpark();
      if (this.wolfLaserFence) {
        this.spawnBurst(q.x - 34, q.y - 8, 12, 0xff9f5c);
        this.wolfLaserFence.destroy();
        this.wolfLaserFence = null;
      }
      this.completeSideQuest(q);
      return;
    }
    if (q.id === 'sq_glocken_reschen') {
      this.audio.playSunkenBell();
      this.completeSideQuest(q);
      return;
    }
    // Live open-world sub-target jobs for Bill Murmel (3 selfie drops), Sau'l Goodman (2 signs) & Waalschelle (2 Waal dams)
    if (q.id === 'sq_bill_murmel' || q.id === 'sq_saul_kaltern' || q.id === 'sq_waalschelle_vinschgau') {
      if (this.activeWorldSideQuests.has(q.id)) {
        const left = this.sideSubTargets.filter((s) => s.def.questId === q.id && !s.done).length;
        this.stoney.say(
          q.id === 'sq_bill_murmel'
            ? `„Beim Aussichtspunkt liegen noch ${left} Fundstücke. Die Leute lassen alles fallen.“`
            : q.id === 'sq_waalschelle_vinschgau'
              ? `„Dämme im Waal: noch ${left}. Dann klopft es wieder.“`
              : `„PRIVAT-Schilder: noch ${left}. Roll dagegen oder drück [F].“`,
          3.5
        );
        return;
      }
      this.hud.startDialogue(q.introBeats, () => {
        this.spawnWorldSideSubTargets(q.id as 'sq_bill_murmel' | 'sq_saul_kaltern' | 'sq_waalschelle_vinschgau');
      });
      return;
    }
    if (q.kind === 'tunnel') {
      this.audio.playRollRam();
      this.spawnBurst(q.x + 34, q.y + 12, 10, 0x9c7246);
      this.triggerCameraPunch(90, 0.003);
    }
    this.completeSideQuest(q);
  }

  /** Launches a full 2v2 South Tyrolean Watten match against Sepp der Schlaudachs & Gitti die Fuchs-Wirtin! */
  private openWattenBarrelMatch(): void {
    const q = SIDE_QUESTS.find((item) => item.id === 'sq_watten_eisacktal');
    const alreadyDone = this.save.completedSideQuests.includes('sq_watten_eisacktal');
    this.hud.openWattenGame(
      () => {
        if (q && !this.save.completedSideQuests.includes(q.id)) {
          this.finalizeSideQuest(q);
          return;
        }
        this.save.bankedGlitzer += 12;
        this.audio.playHeistVictory();
        this.hud.showBanner('🃏 REVANCHE GEWONNEN', 'Sepp verlangt eine Revanche für die Revanche · +12 ★', 'victory', 2800);
        this.checkpoint();
      },
      { rewardGlitzer: alreadyDone ? 12 : q?.rewardGlitzer ?? 32, isReplay: alreadyDone }
    );
  }

  private triggerKrampusScare(): void {
    this.krampusCooldownSec = 14;
    this.audio.playKrampusRattle();
    this.triggerCameraPunch(140, 0.005);
    this.spawnBurst(13440, 405, 16, 0xff5c4d);
    let scared = 0;
    for (const g of this.guards) {
      if (g.disabled) continue;
      if (Math.hypot(g.x - 13440, g.y - 415) < 520) {
        g.stunSec = 9.0;
        g.cone.clear();
        this.setGuardAlert(g, '😱 Der Tuifl!');
        scared += 1;
      }
    }
    this.save.krampusScares += 1;
    this.hud.showBanner(
      '👹 NUR BRAUCHTUM',
      scared > 0
        ? `Kläff Bezos und ${scared} Wachen sind kurz weg.`
        : 'Stoney läutet dazu. Es ist keiner da, aber er läutet schön.',
      'busted',
      2800
    );
    this.stoney.say('„Keine Angst, Kläffi. Ist nur Brauchtum.“', 4.5);
    this.checkAndCelebrateTrophies();
    this.checkpoint();
  }

  /** `found`: what was already seen to before a reload. The last one is always there to be done. */
  private spawnWorldSideSubTargets(questId: 'sq_bill_murmel' | 'sq_saul_kaltern' | 'sq_waalschelle_vinschgau', found?: readonly number[]): void {
    this.activeWorldSideQuests.add(questId);
    if (!found) this.save.trackedQuestId = questId;
    const all = WORLD_SIDE_SUBTARGETS.filter(d => d.questId === questId);
    for (const [i, def] of all.entries()) {
      if (found?.slice(0, all.length - 1).includes(i)) continue;
      const tex =
        def.kind === 'pickup'
          ? SCENERY_SPRITES.glitzerGem
          : def.kind === 'waal_dam'
            ? SCENERY_SPRITES.waalDam
            : SCENERY_SPRITES.noticeBoard;
      const scale = def.kind === 'pickup' ? 1 : def.kind === 'waal_dam' ? 1 : 0.95;
      const sprite = this.add.image(def.x, def.y, tex).setScale(scale).setDepth(def.y + 6);
      const tag = this.add
        .text(
          def.x,
          def.y - 24,
          def.kind === 'pickup' ? `✨ ${def.label}` : def.kind === 'waal_dam' ? `🌊 ${def.label}` : `💥 ${def.label}`,
          {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#ffe89c',
            backgroundColor: '#10241ee0',
            padding: { x: 4, y: 1 }
          }
        )
        .setOrigin(0.5)
        .setDepth(def.y + 14);
      this.sideSubTargets.push({ def, done: false, sprite, tag });
    }
    if (found) return;
    const title =
      questId === 'sq_bill_murmel'
        ? 'SELFIE-STEUER AKTIV!'
        : questId === 'sq_waalschelle_vinschgau'
          ? 'WAALSCHELLE-RETTUNG!'
          : 'SCHILDER-SABOTAGE AKTIV!';
    const sub =
      questId === 'sq_bill_murmel'
        ? 'Sammle alle 3 Fundstücke am Aussichtspunkt.'
        : questId === 'sq_waalschelle_vinschgau'
          ? 'Räum beide Dämme im Waal weg, mit Kugel-Schub oder [F].'
          : 'Stoß beide PRIVAT-Schilder um, mit Kugel-Schub oder [F].';
    this.hud.showBanner(title, sub, 'region', 2400);
  }

  private checkWorldSideQuestProgress(questId: 'sq_bill_murmel' | 'sq_saul_kaltern' | 'sq_waalschelle_vinschgau'): void {
    const remaining = this.sideSubTargets.filter((s) => s.def.questId === questId && !s.done).length;
    if (remaining > 0) return;
    this.activeWorldSideQuests.delete(questId);
    const q = sideQuestById(questId);
    if (!q) return;
    if (questId === 'sq_waalschelle_vinschgau') this.audio.playWaalKlack();
    this.hud.startDialogue(q.completeBeats, () => this.finalizeSideQuest(q));
  }

  private completeSideQuest(q: (typeof SIDE_QUESTS)[number]): void {
    this.hud.startDialogue([...q.introBeats, ...q.completeBeats], () => this.finalizeSideQuest(q));
  }

  private finalizeSideQuest(q: (typeof SIDE_QUESTS)[number]): void {
    if (!this.save.completedSideQuests.includes(q.id)) {
      this.save.completedSideQuests.push(q.id);
    }
    this.save.bankedGlitzer += q.rewardGlitzer;
    this.save.proviantGrams = Math.min(999, this.save.proviantGrams + q.rewardProviant);
    if (q.unlocksTunnel && !this.save.unlockedTunnels.includes(q.unlocksTunnel)) {
      this.save.unlockedTunnels.push(q.unlocksTunnel);
    }
    if (q.unlocksReschenseeHint || canUnlockReschensee(this.save)) {
      this.unlockReschensee();
    }
    const marker = this.sideQuestMarkers.get(q.id);
    marker?.badge.destroy();
    marker?.rootPile?.destroy();
    marker?.lampGlow?.destroy();
    this.sideQuestMarkers.delete(q.id);
    this.checkAndCelebrateTrophies();
    this.checkpoint();
    this.audio.playHeistVictory();
    this.hud.showBanner('NEBENMISSION ERLEDIGT', `${q.title} · +${q.rewardGlitzer} ★`, 'victory', 2600);
  }

  private buyShopUpgrade(id: DuoPerkId | VillaUpgradeId): void {
    const res = purchaseShopItem(this.save, id);
    if (res.ok && res.item) {
      this.syncVillaProps();
      this.checkAndCelebrateTrophies();
      this.checkpoint();
      this.audio.playHeistVictory();
      this.stoney.say(res.item.quote, 4.2);
    }
  }

  private syncStoneyVisuals(dt: number): void {
    const snap = this.stoney.getSnapshot(this.save);
    this.stoneyShadow.setPosition(snap.x, snap.y + 4).setDepth(snap.y - 2);
    this.stoneyAura
      .setPosition(snap.x, snap.y - 8 - snap.liftPx)
      .setFillStyle(snap.cableAccentColor, 0.18)
      .setStrokeStyle(1.5, snap.cableAccentColor, 0.85)
      .setVisible(snap.cableKickActive)
      .setDepth(snap.y - 1);

    this.stoneySprite.setPosition(snap.x, snap.y - snap.liftPx).setDepth(snap.y);
    const moved = Number.isFinite(this.stoneyLastX) ? Math.hypot(snap.x - this.stoneyLastX, snap.y - this.stoneyLastY) : 0;
    this.stoneyLastX = snap.x;
    this.stoneyLastY = snap.y;
    if (this.stoneySprite instanceof Phaser.GameObjects.Sprite && this.textures.exists(MARTEN_SHEET.key)) {
      this.stoneyFrameClock += dt;
      const clip =
        snap.liftPx > 4
          ? 'jump'
          : snap.speed > 150
            ? 'run'
            : snap.speed > 60
              ? 'trot'
              : snap.speed > 10
                ? 'walk'
                : snap.aiState === 'chilling'
                  ? 'lie'
                  : 'idle';
      const tag = `${clip}_${snap.facing8}`;
      let frameIndex: number;
      const stride = clip === 'walk' || clip === 'trot' || clip === 'run' ? STONEY_STRIDE_PX[clip] : 0;
      if (stride) {
        // The paws keep pace with the ground: one cycle per stride of distance, never per second.
        this.stoneyStride = (this.stoneyStride + Math.min(moved, stride) / stride) % 1;
        const frames = this.stoneySprite.anims.get(tag)?.frames.length ?? 16;
        frameIndex = Math.floor(this.stoneyStride * frames);
      } else {
        const fps = clip === 'jump' ? 14 : 6;
        frameIndex = Math.floor(this.stoneyFrameClock * fps);
      }
      applyDirectionalSpriteFrame(this.stoneySprite, MARTEN_SHEET, tag, false, frameIndex);
    }
  }

  /** Kicks up dust at the paws, drifting back against the way the hedgehog runs. */
  private kickDust(x: number, y: number, dirX: number, dirY: number): void {
    for (const side of [-1, 1]) {
      this.dust.push({
        x: x - dirX * 9 + side * dirY * 5,
        y: y + 3 - dirY * 4 + side * dirX * 2,
        vx: -dirX * 16 + (Math.random() - 0.5) * 8,
        vy: -7 - Math.random() * 5,
        life: DUST_SEC
      });
    }
  }

  private restockLoot(questId: string): void {
    this.lootDrops = this.lootDrops.filter(drop => {
      if (drop.questId !== questId) return true;
      if (!drop.collected) drop.sprite.destroy();
      return false;
    });
    for (const c of this.world.crates) {
      if (c.questId !== questId) continue;
      this.save.brokenCrates = this.save.brokenCrates.filter((id) => id !== c.id);
      if (!this.crateVisuals.has(c.id)) {
        this.crateVisuals.set(c.id, this.add.image(c.x, c.y, SCENERY_SPRITES.crate).setScale(1.12).setDepth(c.y));
      }
    }
    for (const d of this.world.highDrops) {
      if (d.questId !== questId) continue;
      this.save.collectedStashes = this.save.collectedStashes.filter((id) => id !== d.id);
      if (!this.dropVisuals.has(d.id)) {
        this.dropVisuals.set(
          d.id,
          this.add.image(d.x, d.y, SCENERY_SPRITES.lootBundle).setScale(1).setDepth(d.y + 15)
        );
      }
    }
  }

  private replayMainHeist(questId: string): void {
    if (this.alarm.stars > 0 || this.activeHeist?.phase === 'getaway') {
      this.stoney.say('„Eins nach dem anderen. Erst die Beute heim, dann der nächste Coup.“', 3.4);
      return;
    }
    const def = heistById(questId);
    if (!def) return;
    this.restockLoot(questId);
    for (const cb of this.world.cableBoxes) {
      if (cb.questId !== questId) continue;
      this.save.cutCircuits = this.save.cutCircuits.filter(id => id !== cb.id);
      this.cableVisuals.get(cb.id)?.clearTint().setAngle(0).setAlpha(1);
    }
    for (const g of this.guards) {
      if (g.def.questId !== questId) continue;
      g.disabled = false;
      g.stunSec = 0;
      g.sprite.setAlpha(1).setAngle(0);
      this.setGuardAlert(g, '');
    }
    for (const sl of this.searchlights) {
      if (sl.questId === questId) {
        sl.disabled = false;
        sl.spot.setVisible(true);
      }
    }
    if (questId === 'hq_vinschgau') {
      this.spawnCyberBoss();
    }
    this.hedgehog.setFootPosition(def.safehouseX, def.safehouseY + 34);
    this.stoney.teleportNear(def.safehouseX, def.safehouseY + 34);
    this.cameras.main.centerOn(def.safehouseX, def.safehouseY + 34);
    this.save.currentRegion = this.lastRegionId = regionAtX(def.safehouseX).id;
    this.heistIntroShown.add(def.id);
    this.startMainHeist(def.id);
    this.save.playerX = def.safehouseX;
    this.save.playerY = def.safehouseY + 34;
    this.checkpoint();
    this.audio.playRegionCard();
    this.hud.showBanner(`COUP-WIEDERHOLUNG · ${def.title}`, 'Kisten und Wachen sind wieder da.', 'region', 2600);
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color,
        stroke: '#0b1512',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(2220);
    this.tweens.add({
      targets: label,
      y: y - 28,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.Out',
      onComplete: () => label.destroy()
    });
  }

  /** Spawns a dynamic GTA-style Südtirol Street Encounter in the player's current region. */
  public triggerEncounterNow(customSeed?: number): ActiveEncounter {
    this.clearActiveEncounter();
    const foot = this.hedgehog.getFootPosition();
    const seed = customSeed ?? this.encounterSeed++;
    const enc = spawnRandomEncounter(this.save.currentRegion, foot.x, foot.y, seed);
    this.activeEncounter = enc;
    const tex =
      enc.kind === 'immo_drone'
        ? SCENERY_SPRITES.immoDrone
        : enc.kind === 'hiker_pack'
          ? SCENERY_SPRITES.hikerPack
          : SCENERY_SPRITES.vintageOldtimer;
    const encScale = enc.kind === 'immo_drone' || enc.kind === 'hiker_pack' ? 1 : 0.96;
    const halo = this.add
      .circle(enc.x, enc.y, 26, 0x63e6ff, 0.16)
      .setStrokeStyle(2, 0x7ce6ff, 0.85)
      .setDepth(enc.y - 2);
    const sprite = this.add.image(enc.x, enc.y, tex).setScale(encScale).setDepth(enc.y + 6);
    const tag = this.add
      .text(enc.x, enc.y - 34, `◆ ${enc.title}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#b8f6ff',
        backgroundColor: '#0e2834e6',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(enc.y + 16);
    this.encounterVisual = { sprite, halo, tag };
    this.audio.playRegionCard();
    this.hud.showBanner(`◆ ${enc.title}`, enc.subtitle, 'event', 2800);
    this.stoney.say(enc.stoneyCallout, 4.8);
    return enc;
  }

  private clearActiveEncounter(): void {
    if (this.encounterVisual) {
      this.encounterVisual.sprite.destroy();
      this.encounterVisual.halo.destroy();
      this.encounterVisual.tag.destroy();
      this.encounterVisual = null;
    }
    this.activeEncounter = null;
  }

  private completeActiveEncounter(): void {
    const enc = this.activeEncounter;
    if (!enc) return;
    this.save.bankedGlitzer += enc.rewardGlitzer;
    this.save.proviantGrams = Math.min(999, this.save.proviantGrams + enc.rewardProviant);
    this.save.energy = Math.min(100, this.save.energy + 30);
    this.save.encountersCompleted += 1;
    this.spawnBurst(enc.x, enc.y - 8, 12, 0x7ce6ff);
    this.spawnFloatingText(enc.x, enc.y - 20, `◆ +${enc.rewardGlitzer} ★`, '#7ce6ff');
    this.audio.playHeistVictory();
    this.hud.showBanner(
      'LAG DA SO HERUM',
      `${enc.title} · +${enc.rewardGlitzer} ★ · +${enc.rewardProviant} g`,
      'event',
      2600
    );
    this.clearActiveEncounter();
    this.encounterCooldownSec = 55;
    this.checkAndCelebrateTrophies();
    this.checkpoint();
  }

  private updateValleyTraffic(dt: number, px: number, py: number): void {
    for (const car of this.trafficCars) {
      car.honkCooldown = Math.max(0, car.honkCooldown - dt);
      const ahead = (px - car.x) * car.dir;
      const inPath = ahead > -14 && ahead < 95 && Math.abs(py - car.y) < 34;
      if (inPath) {
        car.curSpeed = Math.max(0, car.curSpeed - dt * 210);
        if (car.honkCooldown <= 0) {
          car.honkCooldown = 3.2;
          this.audio.playHonk();
          this.spawnFloatingText(car.x, car.y - 24, '📯 Meep-Meep!', '#ffe896');
        }
      } else {
        car.curSpeed = Math.min(car.speed, car.curSpeed + dt * 95);
      }

      car.x += car.dir * car.curSpeed * dt;
      if (car.x < car.minX) {
        car.x = car.minX;
        car.dir = 1;
        car.sprite.setFlipX(true);
      } else if (car.x > car.maxX) {
        car.x = car.maxX;
        car.dir = -1;
        car.sprite.setFlipX(false);
      }

      const visible = Math.abs(car.x - px) < 760;
      car.sprite.setVisible(visible).setPosition(car.x, car.y).setDepth(car.y);
      car.headlight.setVisible(visible);
      if (visible) {
        // The rims look the same after a part turn: two pictures, swapped by distance, roll them.
        car.sprite.setTexture(car.wheelFrames[Math.floor(Math.abs(car.x) / 7) % 2 ? 1 : 0]);
        car.headlight.clear();
        const hx = car.x + car.dir * 24;
        car.headlight.fillStyle(0xffe69c, 0.14);
        car.headlight.fillTriangle(hx, car.y, hx + car.dir * 86, car.y - 22, hx + car.dir * 86, car.y + 22);
      }
    }
  }

  private updateDynamicEncounter(dt: number, px: number, py: number): void {
    if (this.activeEncounter && this.encounterVisual) {
      const { expired } = tickEncounter(this.activeEncounter, dt);
      if (expired) {
        this.clearActiveEncounter();
        this.encounterCooldownSec = 48;
        return;
      }
      const enc = this.activeEncounter;
      const bob = enc.kind === 'immo_drone' ? Math.sin(this.beaconClock * 6) * 5 : 0;
      this.encounterVisual.sprite.setPosition(enc.x, enc.y + bob).setDepth(enc.y + 6);
      this.encounterVisual.halo
        .setPosition(enc.x, enc.y)
        .setScale(0.86 + Math.sin(this.beaconClock * 5) * 0.16);
      this.encounterVisual.tag
        .setPosition(enc.x, enc.y - 34 + bob)
        .setText(`◆ ${enc.title} (${Math.ceil(enc.remainingSec)}s)`);

      // Instant walk-over grab for Drone briefcase & Hiker backpack!
      if (enc.kind !== 'hot_oldtimer' && Math.hypot(enc.x - px, enc.y - py) < 38) {
        this.completeActiveEncounter();
      }
      return;
    }

    // Only spawn new random encounters during peaceful free roam (never interrupting an active alarm!)
    if (this.alarm.stars > 0 || this.activeHeist) return;
    this.encounterCooldownSec -= dt;
    if (this.encounterCooldownSec <= 0) {
      this.triggerEncounterNow();
    }
  }

  private spawnCyberBoss(): void {
    if (this.cyberBoss) {
      this.cyberBoss.sprite.destroy();
      this.cyberBoss.shieldRing.destroy();
      this.cyberBoss.tag.destroy();
    }
    const x = 3180;
    const y = 472;
    const shieldRing = this.add
      .circle(x, y, 42, 0x63e6ff, 0.14)
      .setStrokeStyle(2.5, 0x7ce6ff, 0.9)
      .setDepth(y - 1);
    const sprite = this.add.image(x, y, SCENERY_SPRITES.cyberMower).setScale(0.98).setDepth(y);
    const tag = this.add
      .text(x, y - 42, '🤖 ELON MAUS · CYBER-MÄHER MK-VI (3/3)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffe2ec',
        backgroundColor: '#3a1120e6',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(y + 18);
    this.cyberBoss = {
      x,
      y,
      minX: 2980,
      maxX: 3380,
      dir: -1,
      hp: 3,
      maxHp: 3,
      shielded: true,
      vulnerableSec: 0,
      hitCooldownSec: 0,
      defeated: false,
      sprite,
      shieldRing,
      tag
    };
  }

  private updateCyberBoss(dt: number, px: number, py: number): void {
    const boss = this.cyberBoss;
    if (!boss || boss.defeated) return;
    boss.hitCooldownSec = Math.max(0, boss.hitCooldownSec - dt);

    if (!boss.shielded) {
      boss.vulnerableSec = Math.max(0, boss.vulnerableSec - dt);
      if (boss.vulnerableSec <= 0) {
        boss.shielded = true;
        this.spawnFloatingText(boss.x, boss.y - 30, '🛡️ SCHILD AKTIV!', '#7ce6ff');
      }
    }

    const spd = boss.shielded ? 66 : 22;
    boss.x += boss.dir * spd * dt;
    if (boss.x < boss.minX) {
      boss.x = boss.minX;
      boss.dir = 1;
    } else if (boss.x > boss.maxX) {
      boss.x = boss.maxX;
      boss.dir = -1;
    }

    boss.sprite
      .setPosition(boss.x, boss.y + Math.sin(this.beaconClock * 8) * 1.5)
      .setFlipX(boss.dir > 0)
      .setTint(boss.shielded ? 0xffffff : 0xffd2b8)
      .setDepth(boss.y);
    boss.shieldRing
      .setVisible(boss.shielded)
      .setPosition(boss.x, boss.y)
      .setScale(0.92 + Math.sin(this.beaconClock * 6) * 0.08);
    boss.tag
      .setPosition(boss.x, boss.y - 42)
      .setText(
        boss.shielded
          ? `🤖 CYBER-MÄHER (${boss.hp}/${boss.maxHp}) · 🛡️ Stoney!`
          : `🤖 CYBER-MÄHER (${boss.hp}/${boss.maxHp}) · 💥 RAMMEN!`
      );
    void px;
    void py;
  }

  private tryRamCyberBoss(x: number, y: number, radius: number): void {
    const boss = this.cyberBoss;
    if (!boss || boss.defeated || boss.hitCooldownSec > 0) return;
    if (Math.hypot(boss.x - x, boss.y - y) > radius) return;
    if (boss.shielded) {
      boss.hitCooldownSec = 0.6;
      this.spawnFloatingText(boss.x, boss.y - 32, '🛡️ Erst Stoney ans Kabel pfeifen!', '#7ce6ff');
      this.audio.playSpark();
      return;
    }
    boss.hp -= 1;
    boss.hitCooldownSec = 0.9;
    this.triggerCameraPunch(160, 0.006);
    this.spawnBurst(boss.x, boss.y - 8, 16, 0xff6b8b);
    this.spawnLootDrop(`boss_loot_${boss.hp}_${Date.now()}`, boss.x + (boss.dir * -32), boss.y + 24, 20, 20, 'hq_vinschgau');

    if (boss.hp <= 0) {
      boss.defeated = true;
      boss.sprite.destroy();
      boss.shieldRing.destroy();
      boss.tag.destroy();
      this.save.bossDefeated = true;
      this.audio.playBossHit(true);
      this.spawnBurst(boss.x, boss.y, 26, 0xffe07d);
      this.hud.showBanner(
        'CYBER-MÄHER ZERLEGT',
        'Elon Maus geht zu Fuß · +20 ★ Beute',
        'victory',
        3200
      );
      this.checkAndCelebrateTrophies();
      this.checkpoint();
      this.hud.startDialogue(CYBER_BOSS_DEFEAT_BEATS);
      return;
    }

    boss.shielded = true;
    this.audio.playBossHit(false);
    this.spawnFloatingText(boss.x, boss.y - 36, `💥 Treffer (${boss.hp}/${boss.maxHp})`, '#ffe278');
    this.stoney.say(CYBER_BOSS_PHASE_LINES[boss.maxHp - boss.hp - 1] ?? CYBER_BOSS_PHASE_LINES[0]!, 5.0);
  }

  public setWeather(mode: WeatherMode): void {
    this.weatherMode = mode;
    if (mode === 'rain') {
      this.stoney.say('„Regen, Bruder. Da hört uns keiner.“', 4.5);
    } else if (mode === 'fireflies') {
      this.stoney.say('„Glühwürmchen. Sag nichts.“', 3.8);
    } else if (mode === 'bergfeuer') {
      this.stoney.say('„Da oben brennen die Herz-Jesu-Feuer. Einmal im Jahr machen sie Licht, das mir gefällt.“', 4.8);
    }
  }

  private drawFx(dt: number, px: number, py: number): void {
    // Regional weather motes, animated NPC idle breathing, warm dusk lantern glows & shimmering water (viewport-culled!)
    this.beaconClock += dt;
    for (const npc of this.animatedNpcs) {
      if (Math.abs(npc.obj.x - px) > 900) continue;
      // Whoever has its own breathing frames stands still on the ground; the moth hovers.
      const bob = npc.sheet && npc.sheet.key !== MOTH_SHEET.key ? 0 : Math.sin(this.beaconClock * 2.4 + npc.phase) * 1.4;
      npc.obj.setY(npc.baseY + bob);
      if (npc.sheet && npc.tag && npc.obj instanceof Phaser.GameObjects.Sprite) {
        const fps = npc.sheet.key === MOTH_SHEET.key ? 9 : 3;
        applyDirectionalSpriteFrame(npc.obj, npc.sheet, npc.tag, false, Math.floor(this.beaconClock * fps));
      }
    }
    this.waterFxGraphics.clear();
    for (let i = 0; i < this.waterGlints.length; i++) {
      const g = this.waterGlints[i]!;
      if (Math.abs(g.x - px) > 900) continue;
      const a = 0.25 + 0.45 * Math.abs(Math.sin(this.beaconClock * 2.1 + i * 0.7));
      this.waterFxGraphics.fillStyle(g.color, a).fillRect(g.x - g.width * 0.5, g.y, g.width, 1);
    }
    for (const p of this.proviantVisuals.values()) {
      if (p.collected || Math.abs(p.x - px) > 850) continue;
      p.phase += dt * 3.4;
      p.sprite.setY(p.baseY - Math.abs(Math.sin(p.phase)) * 3);
    }

    // Live In-World Stoney Target Reticle (`🐾` locked onto Stoney's exact next target!)
    if (this.currentStoneyTarget) {
      const t = this.currentStoneyTarget;
      const pulse = 0.8 + Math.sin(this.beaconClock * 1.8) * 0.03;
      this.stoneyReticleRing.setVisible(true).setPosition(t.x, t.y).setScale(pulse);
      const nextLabel = `🐾 ${t.label}`;
      // Under the wheels of a car: above them it would lie on the roof, and on the name of the car.
      this.stoneyReticleTag.setVisible(true).setPosition(t.x, t.kind === 'taste_vehicle' ? t.y + 20 : t.y - 28);
      if (nextLabel !== this.lastReticleLabel) {
        this.lastReticleLabel = nextLabel;
        this.stoneyReticleTag.setText(nextLabel);
      }
    } else {
      this.stoneyReticleRing.setVisible(false);
      this.stoneyReticleTag.setVisible(false);
    }

    // Pulsing golden/red in-world objective beacon ring
    const activeTarget = this.resolveActiveObjectiveCoords();
    if (activeTarget && !this.mandln.foggy) {
      this.beaconRing
        .setVisible(true)
        .setPosition(activeTarget.x, activeTarget.y)
        .setScale(activeTarget.urgent ? 0.82 + Math.sin(this.beaconClock * 4) * 0.18 : 0.86 + Math.sin(this.beaconClock * 1.8) * 0.04)
        .setStrokeStyle(activeTarget.urgent ? 2.2 : 1.6, activeTarget.urgent ? 0xff7c66 : 0xffdf78, activeTarget.urgent ? 0.9 : 0.6)
        .setFillStyle(activeTarget.urgent ? 0xff6b57 : 0xffd470, activeTarget.urgent ? 0.14 : 0.06);
    } else {
      this.beaconRing.setVisible(false);
    }

    // Electric sizzling sparks & parked-car wiggle while Stoney chews cables!
    const stoneySnap = this.stoney.getSnapshot(this.save);
    const chewingElectric =
      stoneySnap.aiState === 'performing' &&
      (stoneySnap.activeTarget?.kind === 'taste_vehicle' || stoneySnap.activeTarget?.kind === 'chew_cable');
    if (chewingElectric) {
      this.sparkEmitTimer -= dt;
      if (this.sparkEmitTimer <= 0) {
        this.sparkEmitTimer = 0.11;
        this.spawnBurst(stoneySnap.x, stoneySnap.y - 8, 5, Math.random() > 0.4 ? 0x79ffe0 : 0xffe278);
        this.audio.playSpark();
      }
      for (const v of this.vehicleVisuals.values()) {
        const near = Math.hypot(v.baseX - stoneySnap.x, v.baseY - stoneySnap.y) < 42;
        if (near) {
          v.img.setPosition(v.baseX + Math.sin(this.beaconClock * 52) * 1.8, v.baseY);
          this.vehiclesWiggled = true;
        }
      }
    } else if (this.vehiclesWiggled) {
      this.vehiclesWiggled = false;
      for (const v of this.vehicleVisuals.values()) {
        if (v.img.x !== v.baseX) v.img.setPosition(v.baseX, v.baseY);
      }
    }

    // Subtle shimmer on nearby uncollected buried Trüffelnase stashes
    for (const hs of this.hiddenStashVisuals.values()) {
      if (hs.collected || Math.abs(hs.x - px) > 850) continue;
      const boosted = this.scentPulseSec > 0 && Math.hypot(hs.x - px, hs.y - py) <= 280 * sniffRadiusMultiplier(this.save);
      hs.glow
        .setScale(boosted ? 1.5 + Math.sin(this.beaconClock * 8) * 0.35 : 0.85 + Math.sin(this.beaconClock * 3) * 0.18)
        .setAlpha(boosted ? 0.95 : 0.28);
    }

    // Noise ripples, spark/splinter bursts & Stoney's drifting olive-green musk stink wisps
    this.stinkEmitTimer -= dt;
    if (this.stinkEmitTimer <= 0) {
      this.stinkEmitTimer = Math.max(0.11, 0.7 - stoneySnap.stinkIntensity * 0.58);
      this.stinkWisps.push({
        x: stoneySnap.x + (Math.random() - 0.5) * 14,
        y: stoneySnap.y - 10 - stoneySnap.liftPx,
        vx: (Math.random() - 0.5) * 14,
        vy: -16 - Math.random() * 14,
        r: 3.5 + stoneySnap.stinkIntensity * 4.5,
        alpha: 0.08 + stoneySnap.stinkIntensity * 0.54
      });
    }

    this.fxGraphics.clear();
    // Batched dusk lantern halos & regional ambient weather motes (replaces 114 separate Arc GameObjects!)
    for (const h of this.lanternHalos) {
      if (Math.abs(h.x - px) > 900) continue;
      const a = h.baseAlpha * (0.82 + Math.sin(this.beaconClock * 2.8 + h.phase) * 0.22);
      this.fxGraphics.fillStyle(h.color, a).fillCircle(h.x, h.y, h.radius);
    }
    for (const m of this.ambientMotes) {
      if (Math.abs(m.x - px) > 760) continue;
      m.phase += dt * 1.9;
      m.x += (m.vx + Math.sin(m.phase) * 7) * dt;
      m.y += (m.vy + Math.cos(m.phase * 1.2) * 5) * dt;
      if (m.x < m.minX) m.x = m.maxX;
      if (m.x > m.maxX) m.x = m.minX;
      if (m.y < 175) m.y = BZ_WORLD_HEIGHT - 60;
      if (m.y > BZ_WORLD_HEIGHT - 50) m.y = 180;
      this.fxGraphics.fillStyle(m.color, m.alpha).fillCircle(m.x, m.y, m.size);
    }
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const bp = this.burstParticles[i]!;
      bp.life -= dt;
      if (bp.life <= 0) {
        this.burstParticles.splice(i, 1);
        continue;
      }
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;
      bp.vy += 120 * dt;
      const a = Math.max(0, bp.life / bp.maxLife);
      this.fxGraphics.fillStyle(bp.color, a).fillRect(bp.x - bp.size / 2, bp.y - bp.size / 2, bp.size, bp.size);
    }

    for (let i = this.stinkWisps.length - 1; i >= 0; i--) {
      const w = this.stinkWisps[i]!;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.r += dt * 7;
      w.alpha -= dt * 0.34;
      if (w.alpha <= 0) {
        this.stinkWisps.splice(i, 1);
        continue;
      }
      this.fxGraphics.fillStyle(0x9cb84c, w.alpha * 0.55).fillCircle(w.x, w.y, w.r);
    }

    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i]!;
      d.life -= dt;
      if (d.life <= 0) {
        this.dust.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const age = 1 - d.life / DUST_SEC, size = 3 + age * 3;
      this.fxGraphics.fillStyle(0xe6d7b4, 0.62 * (1 - age)).fillRect(d.x - size / 2, d.y - size / 2, size, size);
    }

    // Dynamic Südtirol Weather FX (diagonal silver alpine rain + ground splash rings / firefly shimmer)
    if (this.weatherMode === 'rain') {
      this.fxGraphics.lineStyle(1.3, 0xa8dfff, 0.42);
      for (const d of this.rainDrops) {
        d.ox -= d.spd * 0.28 * dt;
        d.oy += d.spd * dt;
        if (d.oy > 230) {
          d.oy = -220;
          d.ox = ((d.ox + 720) % 720) - 360;
        }
        const rx = px + d.ox;
        const ry = py + d.oy;
        this.fxGraphics.beginPath();
        this.fxGraphics.moveTo(rx, ry);
        this.fxGraphics.lineTo(rx - d.len * 0.28, ry + d.len);
        this.fxGraphics.strokePath();
      }
    } else if (this.weatherMode === 'fireflies') {
      for (let f = 0; f < 14; f++) {
        const fx = px + Math.sin(this.beaconClock * 0.6 + f * 1.9) * 260;
        const fy = py + Math.cos(this.beaconClock * 0.8 + f * 1.3) * 145;
        const glow = 0.25 + 0.65 * Math.abs(Math.sin(this.beaconClock * 3.1 + f));
        this.fxGraphics.fillStyle(0xe8ff7a, glow).fillCircle(fx, fy, 2.5);
      }
    } else if (this.weatherMode === 'bergfeuer') {
      // Iconic South Tyrolean „Herz-Jesu-Bergfeuer“ glowing hearts & flames flickering high on the alpine ridge!
      const baseRidgeX = Math.floor(px / 320) * 320;
      for (let k = -2; k <= 2; k++) {
        const hx = baseRidgeX + k * 320;
        const hy = 72 + (Math.abs(k) % 2) * 18;
        const flicker = 0.72 + 0.28 * Math.sin(this.beaconClock * 6.5 + k * 2.1);
        // Warm glow halo
        this.fxGraphics.fillStyle(0xff7722, 0.22 * flicker).fillCircle(hx, hy, 26);
        // Pixel heart bonfire dots on the mountain flank!
        const heartPts: readonly [number, number][] = [
          [-8, -6], [-4, -9], [4, -9], [8, -6],
          [-10, -1], [10, -1],
          [-7, 4], [7, 4],
          [-3, 9], [3, 9], [0, 12]
        ];
        for (const [dx, dy] of heartPts) {
          this.fxGraphics.fillStyle(0xffb84d, 0.9 * flicker).fillCircle(hx + dx, hy + dy, 2.2);
          this.fxGraphics.fillStyle(0xfff1a8, 0.85 * flicker).fillCircle(hx + dx, hy + dy - 1, 1.1);
        }
      }
      // Rising golden embers drifting gently across the night sky
      for (let e = 0; e < 12; e++) {
        const ex = px + ((e * 73 + Math.sin(this.beaconClock + e) * 40) % 520) - 260;
        const ey = py - ((this.beaconClock * 24 + e * 37) % 240) + 80;
        this.fxGraphics.fillStyle(0xff9a3c, 0.55).fillCircle(ex, ey, 1.8);
      }
    }

    // Golden Duft-GPS-Spur & Loot/Escape Reveal (`Schnüffeln` / Trüffelnase synergy!)
    this.scentGraphics.clear();
    if (this.scentPulseSec > 0 || this.scoutSeconds > 0) {
      this.scentPulseSec = Math.max(0, this.scentPulseSec - dt);
      const radius = 280 * sniffRadiusMultiplier(this.save);
      const alpha = Math.min(0.85, Math.max(this.scentPulseSec, this.scoutSeconds) * 0.45);
      if (this.scentPulseSec > 0) this.scentGraphics
        .lineStyle(1.6, 0xffe494, alpha * 0.5)
        .strokeCircle(px, py, radius * (1 - this.scentPulseSec / 2.8));

      // Animated flowing golden breadcrumb trail toward active quest target!
      if (activeTarget) {
        const dx = activeTarget.x - px;
        const dy = activeTarget.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist > 36) {
          const steps = 7;
          const maxLen = Math.min(dist - 16, 170);
          const flow = (this.beaconClock * 2.2) % 1;
          const color = activeTarget.urgent ? 0xff8266 : 0xffdc78;
          for (let s = 0; s < steps; s++) {
            const frac = ((s + flow) / steps) * (maxLen / dist);
            const bx = px + dx * frac;
            const by = py + dy * frac + Math.sin(this.beaconClock * 5 + s) * 3;
            const sz = 4.2 - (s / steps) * 1.8;
            this.scentGraphics.fillStyle(color, alpha * (1 - s / (steps + 2))).fillCircle(bx, by, sz);
          }
        }
      }

      if (this.scentPulseSec <= 0) return;
      // Highlight nearby interactive heist loot, vehicles, cable boxes, 13-cm escape holes & buried stashes!
      const ping = (tx: number, ty: number, color: number, r = 13) => {
        if (Math.hypot(tx - px, ty - py) > radius) return;
        this.scentGraphics.lineStyle(2, color, alpha).strokeCircle(tx, ty, r + Math.sin(this.beaconClock * 3) * 1);
      };
      for (const c of this.world.crates) {
        if (!this.save.brokenCrates.includes(c.id)) ping(c.x, c.y, 0xffd470, 14);
      }
      for (const d of this.world.highDrops) {
        if (!this.save.collectedStashes.includes(d.id)) ping(d.x, d.y, 0xffdf78, 13);
      }
      for (const v of this.world.vehicles) ping(v.x, v.y, 0x79ffe0, 20);
      for (const g of this.world.gaps) ping(g.x, g.y, 0x9cf08a, 14);
      for (const hs of this.hiddenStashVisuals.values()) {
        if (!hs.collected) ping(hs.x, hs.y, 0xfff099, 15);
      }
      for (const sub of this.sideSubTargets) {
        if (!sub.done) ping(sub.def.x, sub.def.y, 0xffe07d, 15);
      }
    }
  }

  private buildMinimapDots(): MinimapEntityDot[] {
    const dots: MinimapEntityDot[] = [];
    for (const r of this.world.regions) {
      if (r.isHiddenBonus && !this.save.reschenseeUnlocked) continue;
      dots.push({ x: r.safehouse.x, y: r.safehouse.y, color: '#a3e4ff', size: 4 });
    }
    for (const h of ALL_HEISTS) {
      if (this.save.completedMainQuests.includes(h.id) || (h.requires && !heistOnOffer(h, this.save))) continue;
      if (h.regionId === 'reschensee' && !this.save.reschenseeUnlocked) continue;
      dots.push({ x: h.targetX, y: h.targetY, color: '#ffcf5c', size: 5 });
    }
    for (const q of SIDE_QUESTS) {
      if (this.save.completedSideQuests.includes(q.id)) continue;
      dots.push({ x: q.x, y: q.y, color: '#8af0cd', size: 4 });
    }
    if (this.cyberBoss && !this.cyberBoss.defeated) {
      dots.push({ x: this.cyberBoss.x, y: this.cyberBoss.y, color: '#ff4d6d', size: 6 });
    }
    if (this.activeEncounter) {
      dots.push({ x: this.activeEncounter.x, y: this.activeEncounter.y, color: '#63e6ff', size: 5 });
    }
    for (const v of this.world.vehicles) {
      dots.push({ x: v.x, y: v.y, color: '#78d5ff', size: 3 });
    }
    if (this.alarm.getSnapshot().eligible) {
      for (const g of this.guards) {
        if (g.disabled) continue;
        dots.push({ x: g.x, y: g.y, color: '#ff5f52', size: 4 });
      }
    }
    return dots;
  }

  private buildMinimapExtras(px: number, py: number): MinimapExtras {
    const guardCones: MinimapGuardCone[] = [];
    if (this.alarm.getSnapshot().eligible) {
      const mult = this.alarm.getSnapshot().stage.coneRangeMultiplier;
      for (const g of this.guards) {
        if (g.disabled) continue;
        if (g.def.minAlarmStars && this.alarm.stars < g.def.minAlarmStars) continue;
        guardCones.push({
          x: g.x,
          y: g.y,
          heading: g.heading,
          range: g.def.coneRange * mult,
          halfAngle: g.def.coneHalfAngleRad,
          alert: this.alarm.stars > 0
        });
      }
    }
    const obj = this.resolveActiveObjectiveCoords();
    const dirAngles: Record<string, number> = {
      e: 0,
      se: Math.PI / 4,
      s: Math.PI / 2,
      sw: (3 * Math.PI) / 4,
      w: Math.PI,
      nw: (-3 * Math.PI) / 4,
      n: -Math.PI / 2,
      ne: -Math.PI / 4
    };
    void px;
    void py;
    return {
      guardCones,
      gpsTarget: obj ? { x: obj.x, y: obj.y, urgent: obj.urgent } : null,
      facingAngle: dirAngles[this.hedgehog.getFacing8()] ?? Math.PI
    };
  }

  private cleanup(): void {
    this.portraitCache.clear();
    this.terrainController?.destroy();
    this.terrainController = undefined;
    this.worldEditor?.destroy();
    this.worldEditor = undefined;
    this.customPaint?.reset();
    this.customPaint = undefined;
    this.phoneViewport?.disconnect();
    this.phoneViewport = undefined;
    this.input.keyboard?.off('keydown-T', this.openTactics);
    this.game.events.off(GAME_EVENTS.MODAL_ACTION, this.interrupt);
    document.removeEventListener('visibilitychange', this.visibilityChanged);
    window.removeEventListener('pagehide', this.interrupt);
    this.game.events.off(GAME_EVENTS.TOUCH_AXIS, this.handleTouchAxis, this);
    this.game.events.off(GAME_EVENTS.TOUCH_ACTION, this.handleTouchAction, this);
    this.touchOverlay?.destroy();
    this.hud?.destroy();
  }
}

/** One clear face for every sign in the world, a little larger than the sizes the signs were laid out with. */
const SIGN_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/**
 * Signs are drawn at the camera's zoom, so that a letter covers whole screen pixels instead of being blown up from a
 * tiny texture. Bold and at least 10 px; without a plate of their own they get a dark outline against grass and snow.
 */
function readableSign(style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.Types.GameObjects.Text.TextStyle {
  const size = Number.parseFloat(String(style.fontSize ?? '16'));
  const plain = !style.backgroundColor && !style.strokeThickness;
  return {
    ...style,
    fontFamily: SIGN_FONT,
    fontSize: `${Math.max(10, Math.round(size * 1.15 * 2) / 2)}px`,
    fontStyle: 'bold',
    resolution: renderResolution(),
    ...(plain ? { stroke: '#0b1712', strokeThickness: 3 } : {})
  };
}
