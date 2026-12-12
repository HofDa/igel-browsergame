import * as Phaser from 'phaser';
import mapUrl from '../../../assets/maps/reference_garden.tmj?url';
import { AnchoredVisual, GREYBOX_FONT, mirrorRelativeRect, type VisualSpec } from '../art/AnchoredVisual';
import { AnimationQaViewer } from '../art/AnimationQaViewer';
import { BeetleQaViewer } from '../art/BeetleQaViewer';
import { ArtLibrary } from '../art/ArtLibrary';
import { drawBarrierGarden } from '../art/BarrierGardenArt';
import { drawBarrierDiagnostics, drawReachability, formatBarrierAssessment } from '../art/BarrierDiagnostics';
import { resolveAsepriteFiles } from '../art/artFiles';
import { beetleDisplayScale, ReferenceBeetle } from '../art/ReferenceBeetle';
import { SHADOW_OFFSET } from '../art/artDirection';
import {
  EARTHWORM_SHEET,
  GROUND_BEETLE_SOFT_SHEET,
  GROUND_DETAIL_TILESET,
  GROUND_TILESET,
  HEDGEHOG_CLIMB_SHEET,
  HEDGEHOG_CURL_SHEET,
  HEDGEHOG_FORAGE_SHEET,
  HEDGEHOG_GROUND_LINE_Y,
  HEDGEHOG_OPT_SHEET,
  HEDGEHOG_REACTION_SHEET,
  HEDGEHOG_SHEET,
  HEDGEHOG_WATER_SHEET,
  OWL_SHEET,
  FOX_SHEET,
  BADGER_SHEET,
  PROPS_ATLAS,
  TERRAIN_IDS,
  getPropSpec,
  loopingAsepriteTags,
  resolveDirectionalTag,
  type RelativeRect,
  type SpriteSheetSpec,
  type TerrainId
} from '../art/artManifest';
import {
  GAMEPLAY_SPEED_PX,
  GameplayQaPanel,
  type ForagingQaComparisonMode,
  type GameplaySlowMoPreset,
  type GameplaySpeedPreset,
  type HearingQaCommand,
  type GameplayTriggerKind
} from '../art/GameplayQaPanel';
import { ForagingHabitatRenderer } from '../art/ForagingHabitatRenderer';
import { HearingFeedback, drawHearingDiagnostics } from '../art/HearingFeedback';
import { ForagingHud, type ForagingInteractUiState } from '../art/ForagingHud';
import { ScentFeedbackRenderer } from '../art/ScentFeedbackRenderer';
import { applyBehaviorFrameToSprite, applyDirectionalSpriteFrame, readSheetClipDurations } from '../art/spriteFrameHelper';
import { autotileGround } from '../art/TerrainAutotiler';
import { parseTiledScene, type ParsedScene, type TiledMapJson } from '../art/TiledSceneParser';
import { ATLAS_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import { GAME_CONFIG, type Direction4, type Direction8 } from '../config/gameConfig';
import { configureLogicalCamera, fixedScreenOffset } from '../config/renderResolution';
import { BARRIER_GARDEN_BOUNDS, BARRIER_GARDEN_SPAWN, GARDEN_BARRIERS } from '../config/barrierGarden';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { WATER_GARDEN_BOUNDS, WATER_GARDEN_SPAWN, WATER_SPEED } from '../config/waterGarden';
import { OWL_FOOD, OWL_GARDEN_BOUNDS } from '../config/owlGarden';
import { FOX_FOOD, FOX_GARDEN_BOUNDS } from '../config/foxGarden';
import { BADGER_FOOD, BADGER_GARDEN_BOUNDS } from '../config/badgerGarden';
import { InputController } from '../input/InputController';
import { BarrierGarden } from '../systems/BarrierGarden';
import type { BarrierContact } from '../systems/BarrierSystem';
import type { ClimbSnapshot } from '../systems/ClimbController';
import { selectContextInteraction } from '../systems/ContextInteraction';
import {
  ForagingSequenceController,
  type ForageFxCueDef,
  type ForagingSequenceSnapshot,
  type ForagingTransitionEntry
} from '../systems/ForagingSequenceController';
import {
  HedgehogBehaviorController,
  shortestOctantDelta,
  type HedgehogBehaviorSnapshot
} from '../systems/HedgehogBehavior';
import { HearingDetectionSystem, type HearingReading } from '../systems/HearingDetectionSystem';
import { HEARING_GARDEN, HearingGarden } from '../systems/HearingGarden';
import { computePlayerMovement, direction8To4, type MovementResult } from '../systems/MovementSystem';
import {
  DIRECTION8_UNIT_VECTORS,
  FORAGING_GARDEN_BOUNDS,
  FORAGING_PLAYER_SPAWN,
  ScentDetectionSystem,
  getSnoutWorldPoint,
  type ForageDiscoveryStatus,
  type ForageInteractionTarget,
  type HiddenFoodSourceDef,
  type HideoutType
} from '../systems/ScentDetectionSystem';
import { TimeSystem, type LightingState } from '../systems/TimeSystem';
import { AtmosphereRenderer } from '../world/AtmosphereRenderer';
import { SCENE_KEYS } from './SceneEvents';
import { WaterGardenMode } from './WaterGardenMode';
import { OwlGardenMode } from './OwlGardenMode';
import { FoxGardenMode } from './FoxGardenMode';
import { BadgerGardenMode } from './BadgerGardenMode';
import { GroundPredatorGardenMode } from './GroundPredatorGardenMode';
import type { PredatorGardenMode } from './PredatorGardenMode';

/** Danger source used only by the explicit QA curl sequences of the ground predators. */
const FOX_QA_CURL = 'predator-qa';

const MAP_CACHE_KEY = 'map_reference_garden';

const DEPTH = {
  groundBase: -1000,
  groundOverlay: -990,
  groundDetail: -980,
  shadows: -900,
  silhouette: 2500,
  debug: 2900,
  overlay: 5000
} as const;

/** Greybox-Farben der semantischen Terrains (identisch zum Tiled-Editor-Tileset) */
const TERRAIN_GREYBOX: Record<TerrainId, number> = {
  [TERRAIN_IDS.grass]: 0x4e6e46,
  [TERRAIN_IDS.soil]: 0x7a5c42,
  [TERRAIN_IDS.path]: 0xa88c68,
  [TERRAIN_IDS.moss]: 0x608c54,
  [TERRAIN_IDS.leaf_litter]: 0xaa6234
};

const DIR8_VECTORS: Record<Direction8, [number, number]> = {
  s: [0, 1],
  sw: [-0.707, 0.707],
  w: [-1, 0],
  nw: [-0.707, -0.707],
  n: [0, -1],
  ne: [0.707, -0.707],
  e: [1, 0],
  se: [0.707, 0.707]
};

interface LightingPreset {
  label: string;
  minutes: number | null;
}

const LIGHTING_PRESETS: readonly LightingPreset[] = [
  { label: 'Neutral', minutes: null },
  { label: 'Dämmerung 20:30', minutes: 30 },
  { label: 'Nacht 00:00', minutes: 240 },
  { label: 'Morgengrauen 04:45', minutes: 525 }
];

const NEUTRAL_LIGHTING: LightingState = {
  color: 0xffffff,
  alpha: 0,
  multiplyColor: 0xffffff,
  warmWashColor: 0xffa652,
  warmWashAlpha: 0,
  lightSourceIntensity: 0,
  fireflyVisibility: 0
};

interface Occluder {
  visual: AnchoredVisual;
  canopyZone: WorldRect | null;
}

export interface ReferenceSceneInitData {
  mode?: 'forage' | 'reference' | 'gameplay-qa' | 'barriers' | 'water' | 'predator-owl' | 'predator-fox' | 'predator-badger';
}

const FORAGE_INTRO_TEXT =
  'Lausch auf Rascheln und schnüffle in der Nähe (E / Leertaste). Am südöstlichen Gartenrand sind Schritte zu hören.';

function investigatingLabelFor(hideoutType: HideoutType | null): string | null {
  switch (hideoutType) {
    case 'moist_soil':
      return 'Scharrt im Boden ...';
    case 'leaf_litter':
      return 'Wühlt im Laub ...';
    case 'deadwood':
      return 'Untersucht Totholz ...';
    default:
      return null;
  }
}

function toWorldRect(x: number, y: number, rel: RelativeRect, flip: boolean): WorldRect {
  const r = flip ? mirrorRelativeRect(rel) : rel;
  return { x: x + r.x, y: y + r.y, width: r.width, height: r.height };
}

function sheetSpec(sheet: SpriteSheetSpec, label: string, tone: VisualSpec['tone']): VisualSpec {
  return { label, frame: sheet.frame, anchor: sheet.anchor, footprint: sheet.footprint, tone };
}

/**
 * Visuelle Referenzszene der neuen Art-Pipeline (aufrufbar über `?scene=reference`).
 *
 * Lädt ausschließlich Manifest-Assets und eine Tiled-Karte. Fehlende Assets erscheinen als
 * beschriftete Greybox mit korrekten Maßen, Bodenflächen und Ankerpunkten – es werden
 * keine Ersatzgrafiken erzeugt. Spielmechaniken werden nur wiederverwendet (Bewegung,
 * Kollision an Bodenflächen, Lichtstimmungen), nicht verändert.
 */
/** Time constant for the hedgehog speeding up and slowing down. */
const PLAYER_EASE_SECONDS = 0.055;

export class ReferenceGardenScene extends Phaser.Scene {
  private playerVelocity = { x: 0, y: 0 };
  private art!: ArtLibrary;
  private parsed!: ParsedScene;
  private inputController!: InputController;
  private lightingKey: Phaser.Input.Keyboard.Key | null = null;
  private slowMoKey: Phaser.Input.Keyboard.Key | null = null;
  private anchorKey: Phaser.Input.Keyboard.Key | null = null;
  private speedSlowKey: Phaser.Input.Keyboard.Key | null = null;
  private speedNormalKey: Phaser.Input.Keyboard.Key | null = null;
  private speedFastKey: Phaser.Input.Keyboard.Key | null = null;
  private qaToggleQueued = false;
  private gameplayQaQueued = false;
  private resetQueued = false;
  private pauseQaQueued = false;
  private hearingQaQueued = false;

  private qaViewer!: AnimationQaViewer;
  private beetleQa: BeetleQaViewer | null = null;
  private gameplayQaPanel!: GameplayQaPanel;
  private foragingHud: ForagingHud | null = null;
  private foragingHabitat: ForagingHabitatRenderer | null = null;
  private scentFeedback!: ScentFeedbackRenderer;
  private readonly hearing = new HearingDetectionSystem();
  private hearingGarden: HearingGarden | null = null;
  private hearingFeedback: HearingFeedback | null = null;
  private hearingReadings: HearingReading[] = [];
  private showHearingDebug = false;
  private showHearingRanges = true;
  private audioMuted = false;
  private scentSystem = new ScentDetectionSystem();
  private readonly foragingController = new ForagingSequenceController();

  private sceneDataMode?: ReferenceSceneInitData['mode'];
  private forageMode = false;
  private barrierGarden: BarrierGarden | null = null;
  private waterGarden: WaterGardenMode | null = null;
  private predatorGarden: PredatorGardenMode | null = null;
  private barrierQaStation = 'bed-edge';
  private barrierQaDirection: Direction8 = 'n';
  private barrierQaReach: ReturnType<BarrierGarden['reachability']> | null = null;
  private barrierQaMessage = '';
  private barrierReachGraphics: Phaser.GameObjects.Graphics | null = null;
  private barrierFixtures: Phaser.Physics.Arcade.StaticGroup | null = null;
  private redrawBarrierFence: ((opening: WorldRect | null) => void) | null = null;
  private forageTransitions: ForagingTransitionEntry[] = [];
  private selectedQaHideout: HideoutType = 'moist_soil';
  private foragingMode: ForagingQaComparisonMode = 'v7_1';
  private qaPaused = false;
  private qaFrameSubject: 'defense' | 'forage' | 'reaction' = 'forage';
  private forageClockSec = 0;
  private forageProximityGraphics: Phaser.GameObjects.Graphics | null = null;
  private hadProximityTarget = false;
  private bannerText: string | null = null;
  private bannerTone: 'hint' | 'bio' | 'done' = 'hint';
  private bannerRemainingSeconds = 0;
  private showedIntroBanner = false;

  private activePlayerSheet: SpriteSheetSpec = HEDGEHOG_SHEET;
  private playerSpriteVersion: 'opt' | 'orig' = 'opt';
  private lastPlayerFootX = 0;
  private lastPlayerFootY = 0;

  private beetles: ReferenceBeetle[] = [];
  private readonly behavior = new HedgehogBehaviorController({ initialFacing8: 's' });
  private gameplayQaMode = false;
  private gameplaySpeedPreset: GameplaySpeedPreset = 'normal';
  private gameplaySlowMo: GameplaySlowMoPreset = 1;
  private showAnchorOverlay = true;
  private showSurfacePatch = true;
  private showStepMarkers = true;
  private showScentDebug = false;
  private stepMarkers: Array<{ x: number; y: number }> = [];
  private padMoveX = 0;
  private padMoveY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private qaSurfaceContainer: Phaser.GameObjects.Container | null = null;
  private gameplayQaBtn: Phaser.GameObjects.Text | null = null;

  private playerBody!: Phaser.GameObjects.Zone;
  private playerVisual!: AnchoredVisual;
  private playerShadow: AnchoredVisual | null = null;
  private playerSilhouette: Phaser.GameObjects.Sprite | null = null;
  private facing: Direction4 = 'down';
  private facing8: Direction8 = 's';

  private occluders: Occluder[] = [];
  private colliders: WorldRect[] = [];
  private debugGraphics!: Phaser.GameObjects.Graphics;
  private debugEnabled = false;

  private atmosphere!: AtmosphereRenderer;
  private timeSystem!: TimeSystem;
  private lightingIndex = 0;

  private statusText: Phaser.GameObjects.Text | null = null;
  private hintText: Phaser.GameObjects.Text | null = null;

  private readonly onVisibilityChange = (): void => {
    this.inputController?.resetHeldInputs();
    this.padMoveX = 0;
    this.padMoveY = 0;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.qaToggleQueued = false;
    this.gameplayQaQueued = false;
    this.resetQueued = false;
    this.pauseQaQueued = false;
    this.hearingQaQueued = false;
    const foot = this.playerBody ? this.getPlayerAnchor() : null;
    if (foot) {
      this.lastPlayerFootX = foot.x;
      this.lastPlayerFootY = foot.y;
      this.predatorGarden?.syncFoot(foot);
    }
  };

  constructor() {
    super(SCENE_KEYS.REFERENCE);
  }

  public init(data?: ReferenceSceneInitData): void {
    this.sceneDataMode = data?.mode;
  }

  public preload(): void {
    this.art = new ArtLibrary(this);
    this.art.queueAll();
    this.queueExternalSheet(HEDGEHOG_OPT_SHEET);
    this.queueExternalSheet(HEDGEHOG_FORAGE_SHEET);
    this.queueExternalSheet(HEDGEHOG_CURL_SHEET);
    this.queueExternalSheet(HEDGEHOG_REACTION_SHEET);
    if (this.sceneDataMode === 'barriers' || this.sceneDataMode === 'predator-owl' || this.sceneDataMode === 'predator-fox' ||
        this.sceneDataMode === 'predator-badger') {
      this.queueExternalSheet(HEDGEHOG_CLIMB_SHEET);
    }
    if (this.sceneDataMode === 'water') this.queueExternalSheet(HEDGEHOG_WATER_SHEET);
    if (this.sceneDataMode === 'predator-owl') this.queueExternalSheet(OWL_SHEET);
    if (this.sceneDataMode === 'predator-fox') this.queueExternalSheet(FOX_SHEET);
    if (this.sceneDataMode === 'predator-badger') this.queueExternalSheet(BADGER_SHEET);
    this.load.json(MAP_CACHE_KEY, mapUrl);
  }

  public create(): void {
    configureLogicalCamera(this.cameras.main);
    const barriersMode = this.sceneDataMode === 'barriers';
    const waterMode = this.sceneDataMode === 'water';
    const owlMode = this.sceneDataMode === 'predator-owl';
    const foxMode = this.sceneDataMode === 'predator-fox';
    const badgerMode = this.sceneDataMode === 'predator-badger';
    const predatorMode = owlMode || foxMode || badgerMode;
    const traversalMode = barriersMode || waterMode || predatorMode;
    this.art.finalize();
    const extras = [HEDGEHOG_OPT_SHEET, HEDGEHOG_FORAGE_SHEET, HEDGEHOG_CURL_SHEET, HEDGEHOG_REACTION_SHEET];
    if (barriersMode || predatorMode) extras.push(HEDGEHOG_CLIMB_SHEET);
    if (owlMode) extras.push(OWL_SHEET);
    if (foxMode) extras.push(FOX_SHEET);
    if (badgerMode) extras.push(BADGER_SHEET);
    if (waterMode) extras.push(HEDGEHOG_WATER_SHEET);
    for (const extraSheet of extras) {
      const issues = this.art.validateExternalSheet(extraSheet);
      if (issues.length > 0) {
        console.warn(`[ART] Hinweise zu ${extraSheet.key}:`, issues);
      }
    }
    this.activePlayerSheet = this.textures.exists(HEDGEHOG_OPT_SHEET.key)
      ? HEDGEHOG_OPT_SHEET
      : HEDGEHOG_SHEET;
    this.playerSpriteVersion = this.activePlayerSheet === HEDGEHOG_OPT_SHEET ? 'opt' : 'orig';

    const params = new URLSearchParams(window.location.search);
    const urlScene = params.get('scene');
    const urlMode = params.get('mode');
    this.forageMode = predatorMode || (!traversalMode &&
      (this.sceneDataMode === 'forage' || urlScene === 'forage' || urlMode === 'forage'));
    this.barrierGarden = barriersMode ? new BarrierGarden(this.activePlayerSheet.footprint) : null;
    this.barrierQaStation = GARDEN_BARRIERS[0]!.id;
    this.barrierQaDirection = 'e';
    this.barrierQaReach = null;
    this.barrierQaMessage = '';

    this.occluders = [];
    this.beetles = [];
    this.colliders = [];
    this.forageTransitions = [];
    this.selectedQaHideout = 'moist_soil';
    this.foragingMode = 'v7_1';
    this.qaFrameSubject = 'forage';
    this.qaPaused = false;
    this.qaToggleQueued = false;
    this.gameplayQaQueued = false;
    this.resetQueued = false;
    this.pauseQaQueued = false;
    this.hearingQaQueued = false;
    this.forageClockSec = 0;
    this.bannerText = null;
    this.bannerRemainingSeconds = 0;
    this.showedIntroBanner = false;
    this.foragingHabitat = null;
    this.foragingController.reset();
    this.hadProximityTarget = false;
    this.debugEnabled = false;
    this.lightingIndex = 0;
    this.gameplayQaMode = false;
    this.gameplaySpeedPreset = 'normal';
    this.gameplaySlowMo = 1;
    this.showAnchorOverlay = true;
    this.showSurfacePatch = true;
    this.showStepMarkers = true;
    this.showScentDebug = false;
    this.showHearingDebug = false;
    this.showHearingRanges = true;
    this.audioMuted = params.get('audio') === '0';
    this.stepMarkers = [];
    this.padMoveX = 0;
    this.padMoveY = 0;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.statusText = null;
    this.hintText = null;
    this.gameplayQaBtn = null;
    this.qaSurfaceContainer = null;
    this.foragingHud = null;
    this.forageProximityGraphics = null;

    this.parsed = parseTiledScene(this.cache.json.get(MAP_CACHE_KEY) as TiledMapJson);
    if (this.parsed.issues.length > 0 && !this.forageMode) {
      console.warn('[ART] Kartenprobleme:', this.parsed.issues);
    }

    const startFacing8: Direction8 = traversalMode ? 'e' : this.forageMode ? 'n' : 's';
    this.facing = direction8To4(startFacing8);
    this.facing8 = startFacing8;
    this.behavior.reset(startFacing8);
    this.scentSystem = new ScentDetectionSystem(owlMode ? OWL_FOOD : foxMode ? FOX_FOOD : badgerMode ? BADGER_FOOD
      : traversalMode ? [] : undefined);

    const worldW = traversalMode ? GAME_CONFIG.display.baseWidth : this.parsed.widthCells * this.parsed.cellSize;
    const worldH = traversalMode ? GAME_CONFIG.display.baseHeight : this.parsed.heightCells * this.parsed.cellSize;
    const bounds = owlMode ? OWL_GARDEN_BOUNDS : foxMode ? FOX_GARDEN_BOUNDS : badgerMode ? BADGER_GARDEN_BOUNDS
      : waterMode ? WATER_GARDEN_BOUNDS
      : barriersMode ? BARRIER_GARDEN_BOUNDS : { x: 0, y: 0, width: worldW, height: worldH };
    this.physics.world.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);

    this.waterGarden = waterMode ? new WaterGardenMode(this, this.activePlayerSheet.footprint) : null;
    this.predatorGarden = owlMode ? new OwlGardenMode(this, this.activePlayerSheet.footprint)
      : foxMode ? new FoxGardenMode(this, this.activePlayerSheet.footprint)
        : badgerMode ? new BadgerGardenMode(this, this.activePlayerSheet.footprint) : null;
    if (this.predatorGarden) {
      this.colliders.push(...this.predatorGarden.solids, ...this.predatorGarden.barriers.getCollisionRects());
      this.foragingHabitat = new ForagingHabitatRenderer(this, this.scentSystem.getSources(), DEPTH.groundDetail);
      this.forageProximityGraphics = this.add.graphics().setDepth(DEPTH.debug - 10);
    } else if (this.waterGarden) {
      this.colliders.push(...this.waterGarden.traversal.barriers.getCollisionRects());
    } else if (this.barrierGarden) {
      this.redrawBarrierFence = drawBarrierGarden(this, this.barrierGarden.barriers);
    } else if (this.forageMode) {
      this.buildForagingTestGarden();
    } else {
      this.createGround();
      this.createGameplayTestSurface();
      this.createProps();
      this.createFood();
    }

    const spawnPoint = this.predatorGarden ? this.predatorGarden.start : waterMode ? WATER_GARDEN_SPAWN : barriersMode ? BARRIER_GARDEN_SPAWN
      : this.forageMode ? FORAGING_PLAYER_SPAWN : this.parsed.playerSpawn;
    this.createPlayer(spawnPoint.x, spawnPoint.y);

    const solidGroup = this.physics.add.staticGroup();
    if (this.barrierGarden) {
      this.barrierFixtures = solidGroup;
      this.refreshBarrierFixtures();
      this.barrierReachGraphics = this.add.graphics().setDepth(DEPTH.groundOverlay);
    } else {
      this.addSolidFixtures(solidGroup, this.colliders);
    }
    this.physics.add.collider(this.playerBody, solidGroup);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, worldH);
    cam.setRoundPixels(true);
    cam.setBackgroundColor('#0e1612');
    cam.startFollow(this.playerVisual.object, true, 0.12, 0.12);

    this.timeSystem = new TimeSystem();
    this.atmosphere = new AtmosphereRenderer(this, spawnPoint.x, spawnPoint.y, []);
    this.scentFeedback = new ScentFeedbackRenderer(this, DEPTH.silhouette - 100);
    if (this.audioMuted) this.scentFeedback.setMuted(true);
    if (this.forageMode && !predatorMode) {
      this.resetHearingGarden();
      this.hearingFeedback = new HearingFeedback(this, DEPTH.debug - 5);
      if (this.audioMuted) this.hearingFeedback.setMuted(true);
    }
    this.debugGraphics = this.add.graphics().setDepth(DEPTH.debug);

    this.inputController = new InputController(this);
    const kb = this.input.keyboard;
    this.lightingKey = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.L, true) ?? null;
    kb?.addKey(Phaser.Input.Keyboard.KeyCodes.Q, true)?.on('down', () => {
      this.qaToggleQueued = true;
    });
    kb?.addKey(Phaser.Input.Keyboard.KeyCodes.G, true)?.on('down', () => {
      this.gameplayQaQueued = true;
    });
    kb?.addKey(Phaser.Input.Keyboard.KeyCodes.R, false)?.on('down', () => {
      this.resetQueued = true;
    });
    kb?.addKey(Phaser.Input.Keyboard.KeyCodes.P, false)?.on('down', () => {
      this.pauseQaQueued = true;
    });
    kb?.addKey(Phaser.Input.Keyboard.KeyCodes.H, false)?.on('down', () => {
      this.hearingQaQueued = true;
    });
    this.slowMoKey = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.T, false) ?? null;
    this.anchorKey = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.A, false) ?? null;
    this.speedSlowKey = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.ONE, false) ?? null;
    this.speedNormalKey = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.TWO, false) ?? null;
    this.speedFastKey = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.THREE, false) ?? null;

    this.qaViewer = new AnimationQaViewer(this, {
      onVisibilityChange: (open) => {
        if (this.input.keyboard) this.input.keyboard.enabled = !open;
        if (open) {
          this.padMoveX = 0;
          this.padMoveY = 0;
          this.touchMoveX = 0;
          this.touchMoveY = 0;
        }
      },
      onGardenVersionToggle: () => this.togglePlayerSpriteVersion(),
      getGardenVersion: () => this.playerSpriteVersion
    });

    this.gameplayQaPanel = new GameplayQaPanel({
      onToggleHearingDebug: () => this.toggleHearingDebug(),
      onHearingCommand: command => this.handleHearingCommand(command),
      onDogSpeed: speed => {
        if (this.hearingGarden && Number.isFinite(speed)) {
          this.hearingGarden.dogSpeed = Phaser.Math.Clamp(speed, HEARING_GARDEN.minDogSpeed, HEARING_GARDEN.maxDogSpeed);
        }
      },
      onDanger: active => this.setDangerActive(active, 'qa'),
      onFacing: dir => {
        if (this.behavior.isDefending || this.foragingController.isActive()) return;
        this.facing8 = dir;
        this.facing = direction8To4(dir);
        this.behavior.setFacing8(dir);
        this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
      },
      onDrawCurlComparison: (canvases, dir) => this.drawCurlComparison(canvases, dir),
      onClose: () => this.setGameplayQaMode(false),
      onSpeedPreset: (preset) => this.setGameplaySpeed(preset),
      onSlowMo: (scale) => this.setGameplaySlowMo(scale),
      onTriggerBehavior: (kind) => this.triggerGameplayBehavior(kind),
      onToggleAnchorOverlay: () => this.setAnchorOverlay(!this.showAnchorOverlay),
      onToggleSurfacePatch: () => {
        this.showSurfacePatch = !this.showSurfacePatch;
        this.qaSurfaceContainer?.setVisible(this.gameplayQaMode && this.showSurfacePatch);
      },
      onToggleStepMarkers: () => {
        this.showStepMarkers = !this.showStepMarkers;
        if (!this.showStepMarkers) this.stepMarkers = [];
      },
      onToggleAutonomous: () => {
        this.behavior.setAutonomousBehaviorsEnabled(!this.behavior.isAutonomousBehaviorsEnabled());
      },
      onToggleSpriteVersion: () => this.togglePlayerSpriteVersion(),
      onToggleScentDebug: () => this.setScentDebug(!this.showScentDebug),
      onResetForagingGarden: () => this.resetForagingGarden(),
      onSelectQaHideout: (hideout) => this.selectQaHideout(hideout),
      onTriggerQaInvestigation: () => this.triggerQaInvestigation(false),
      onReplayQaInvestigation: () => this.triggerQaInvestigation(true),
      onToggleQaPause: () => this.toggleQaPause(),
      onStepQaFrame: (delta) => this.stepQaFrame(delta),
      onToggleForagingMode: () => this.toggleForagingQaMode(),
      onPadDirection: (dx, dy) => {
        this.padMoveX = dx;
        this.padMoveY = dy;
      }
    }, barriersMode ? {
      stations: GARDEN_BARRIERS.map(({ id, station, label }) => ({ id, label: `${station} · ${label}` })),
      onSelect: id => { this.barrierQaStation = id; this.barrierQaMessage = ''; },
      onSelectDirection: dir => { this.barrierQaDirection = dir; this.barrierQaMessage = ''; },
      onStart: () => this.startQaClimb(),
      onOverride: () => this.toggleBarrierOverride(),
      onReach: () => this.toggleBarrierReachability()
    } : this.waterGarden?.options(
      (point, direction) => this.placeWaterPlayer(point, direction),
      () => this.getPlayerAnchor()
    ) ?? this.predatorGarden?.options({
      foot: () => this.getPlayerAnchor(),
      setQaCurl: curled => this.setDangerActive(curled, FOX_QA_CURL),
      loadSheet: sheet => {
        this.queueExternalSheet(sheet);
        if (!this.load.isLoading()) this.load.start();
      }
    }));

    if (this.forageMode || traversalMode) {
      this.foragingHud = new ForagingHud(
        {
          onSniff: () => this.triggerActiveSniff(),
          onInteract: () => traversalMode ? this.inputController.queueVirtualInteract() : this.triggerForageInteract(),
          onReset: () => this.resetForagingGarden(),
          onToggleQa: () => this.setGameplayQaMode(!this.gameplayQaMode),
          onToggleAudio: () => this.toggleAudio(),
          onReturnMenu: () => this.scene.start(SCENE_KEYS.MENU),
          onTouchDirection: (dx, dy) => {
            if (traversalMode) this.inputController.setVirtualAxis(dx, dy);
            else {
              this.touchMoveX = dx;
              this.touchMoveY = dy;
            }
          }
        },
        { forceTouchUi: params.get('touch') === '1',
          garden: owlMode ? 'owl' : foxMode ? 'fox' : badgerMode ? 'badger' : waterMode ? 'water' : barriersMode ? 'barriers' : 'forage' }
      );
      this.foragingHud.open();
      if (barriersMode && this.foragingHud.hasTouchControls) this.configureBarrierTouchViewport();
      if (this.forageMode && !predatorMode) this.showForagingIntroBanner();
    } else if (params.get('beetleQa') === '1') {
      const viewX = Phaser.Math.Clamp(spawnPoint.x, cam.width / 2, worldW - cam.width / 2);
      const viewY = Phaser.Math.Clamp(spawnPoint.y, cam.height / 2, worldH - cam.height / 2);
      cam.stopFollow().centerOn(viewX, viewY);
      this.atmosphere.update(0, NEUTRAL_LIGHTING, spawnPoint.x, spawnPoint.y);
      this.beetleQa = new BeetleQaViewer(this, this.activePlayerSheet, viewX, viewY,
        beetleDisplayScale(params.get('beetleScale')));
    } else {
      this.createOverlay();
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
      }
      for (const { id } of this.hearing.reset()) this.behavior.setDangerActive(false, id);
      this.hearingFeedback?.destroy();
      this.hearingFeedback = null;
      this.hearingGarden = null;
      this.playerSilhouette = null;
      this.behavior.reset();
      this.qaViewer.destroy();
      this.beetleQa?.destroy();
      this.beetleQa = null;
      this.gameplayQaPanel.destroy();
      this.foragingHud?.destroy();
      this.foragingController.reset();
      this.barrierGarden?.reset();
      this.barrierGarden = null;
      this.waterGarden = null;
      this.predatorGarden = null;
      this.barrierQaReach = null;
      this.barrierReachGraphics = null;
      this.barrierFixtures = null;
      this.redrawBarrierFence = null;
      if (import.meta.env.DEV) {
        delete (window as Window & { __igelReferenceScene?: ReferenceGardenScene }).__igelReferenceScene;
      }
      this.foragingHabitat?.destroy();
      this.foragingHabitat = null;
      this.scentFeedback.destroy();
      this.atmosphere.destroy();
    });

    if (!this.beetleQa && !traversalMode && params.get('qa') === '1') {
      this.qaViewer.open();
    } else if (!this.beetleQa && (urlMode === 'gameplay-qa' || params.get('gqa') === '1')) {
      this.setGameplayQaMode(true);
      this.showHearingDebug = this.forageMode && params.get('hearing') === '1';
    }

    // Nur im Dev-Server: Hook für reproduzierbare Vergleichsscreenshots (Playwright)
    if (import.meta.env.DEV) {
      (window as unknown as { __igelReferenceScene?: ReferenceGardenScene }).__igelReferenceScene = this;
    }
  }

  private configureBarrierTouchViewport(): void {
    const parent = this.scale.canvas.parentElement;
    if (!parent) return;

    const camera = this.cameras.main;
    const { baseWidth, baseHeight } = GAME_CONFIG.display;
    const backingScale = camera.zoom;
    const fullWidth = baseWidth * backingScale;
    const fullHeight = baseHeight * backingScale;
    const portrait = window.matchMedia('(orientation: portrait)');
    parent.classList.add('barrier-touch-game');

    const resize = (): void => {
      if (!parent.clientWidth || !parent.clientHeight) return;
      this.scale.getParentBounds();
      const width = portrait.matches
        ? Math.min(fullWidth, Math.round(fullHeight * parent.clientWidth / parent.clientHeight))
        : fullWidth;
      if (this.scale.gameSize.width === width) {
        this.scale.refresh();
        return;
      }

      this.scale.setGameSize(width, fullHeight);
      this.atmosphere.resizeViewport(camera);
      const foot = this.getPlayerAnchor();
      camera.centerOn(foot.x, foot.y);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(parent);
    portrait.addEventListener('change', resize);
    resize();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      observer.disconnect();
      portrait.removeEventListener('change', resize);
      parent.classList.remove('barrier-touch-game');
      this.scale.getParentBounds();
      if (this.scale.gameSize.width !== fullWidth) this.scale.setGameSize(fullWidth, fullHeight);
      else this.scale.refresh();
    });
  }

  /** Aktiviert/deaktiviert den Gameplay-QA-Testmodus (Phase v6). */
  public setGameplayQaMode(open: boolean): void {
    if (open && this.qaViewer.isOpened()) {
      this.qaViewer.close();
    }
    this.gameplayQaMode = open;
    this.qaSurfaceContainer?.setVisible(open && this.showSurfacePatch);
    if (open) {
      this.gameplayQaPanel.open();
    } else {
      this.setDangerActive(false, 'qa');
      this.showHearingDebug = false;
      this.gameplayQaPanel.close();
      this.waterGarden?.closeQa();
      this.predatorGarden?.closeQa();
      this.setReachability(null);
      this.barrierQaMessage = '';
      this.qaPaused = false;
      this.foragingController.setPaused(false);
      this.padMoveX = 0;
      this.padMoveY = 0;
      this.stepMarkers = [];
    }
    this.refreshOverlay();
  }

  public setScentDebug(enabled: boolean): void {
    this.showScentDebug = enabled;
  }

  private toggleHearingDebug(): void {
    if (!this.hearingGarden) return;
    if (!this.gameplayQaMode) this.setGameplayQaMode(true);
    this.showHearingDebug = !this.showHearingDebug;
  }

  private toggleAudio(): void {
    this.audioMuted = !this.audioMuted;
    this.hearingFeedback?.setMuted(this.audioMuted);
    this.scentFeedback.setMuted(this.audioMuted);
  }

  private resetHearingGarden(): void {
    for (const { id } of this.hearing.reset()) this.behavior.setDangerActive(false, id);
    this.hearingReadings = [];
    this.hearingFeedback?.clear();
    const leaf = this.scentSystem.getSources().find(source => source.hideoutType === 'leaf_litter');
    this.hearingGarden = this.forageMode && !this.predatorGarden && leaf ? new HearingGarden(leaf) : null;
  }

  private handleHearingCommand(command: HearingQaCommand): void {
    const garden = this.hearingGarden;
    if (!garden || !this.gameplayQaMode) return;
    switch (command) {
      case 'rustle_toggle': garden.rustleEnabled = !garden.rustleEnabled; break;
      case 'rustle_now': this.hearing.pulseNow(garden.rustle.id); break;
      case 'dog_toggle': garden.setDogEnabled(!garden.dogEnabled); break;
      case 'dog_approach': garden.approach(this.getPlayerAnchor()); break;
      case 'dog_stop': garden.stop(); break;
      case 'dog_retreat': garden.retreat(); break;
      case 'ranges': this.showHearingRanges = !this.showHearingRanges; break;
      case 'mute': this.toggleAudio(); break;
    }
  }

  private updateHearing(seconds: number, foot: { x: number; y: number }, busy: boolean): void {
    const garden = this.hearingGarden;
    if (!garden || !this.hearingFeedback) return;
    const snapshot = this.behavior.getSnapshot();
    const status = this.scentSystem.getStatus(garden.rustle.foodId);
    const sources = garden.update(seconds, foot, status === 'hidden' || status === 'localized');
    const hearing = this.hearing.update(seconds, { ...foot, facing: snapshot.visualFacing8 }, sources);
    if (hearing.readings.length > 0) this.hearingReadings = hearing.readings;
    for (const change of hearing.dangerChanges) this.setDangerActive(change.active, change.id);
    this.hearingFeedback.update(seconds, foot.x, foot.y, hearing.cues);

    if (busy || snapshot.state !== 'idle' || this.behavior.isDefending) return;
    const attention = hearing.cues
      .filter(cue => cue.drewAttention)
      .sort((a, b) => b.strength - a.strength)[0];
    if (!attention) return;
    if (attention.category === 'potential_threat') {
      this.behavior.triggerStartled();
    } else if (attention.category === 'interesting') {
      const turn = shortestOctantDelta(snapshot.baseFacing8, attention.bearing);
      if (turn === 0) this.behavior.triggerIdleTwitch();
      else this.behavior.triggerLookAround(turn < 0 ? -1 : 1);
    }
  }

  /** Setzt den Nahrungssuche-Testgarten ohne Anwendungs-Neustart zurück (Phase v7 / v7.1). */
  public resetForagingGarden(): void {
    if (this.waterGarden) {
      this.waterGarden.reset();
      this.inputController.resetHeldInputs();
      this.qaPaused = false;
      this.placeWaterPlayer(WATER_GARDEN_SPAWN, 'e');
      return;
    }
    if (this.barrierGarden) {
      this.barrierGarden.reset();
      this.refreshBarrierFixtures();
      this.inputController.resetHeldInputs();
      this.qaPaused = false;
      this.barrierQaMessage = '';
      this.facing8 = 'e';
      this.facing = 'right';
      this.behavior.landAfterClimb(this.facing8);
      this.debugPlace(BARRIER_GARDEN_SPAWN.x, BARRIER_GARDEN_SPAWN.y);
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
      if (this.barrierQaReach) this.setReachability(this.barrierGarden.reachability(BARRIER_GARDEN_SPAWN));
      return;
    }
    this.foragingController.reset();
    this.qaFrameSubject = 'forage';
    this.qaPaused = false;
    this.forageTransitions = [];
    this.scentSystem.reset();
    this.foragingHabitat?.resetAll();
    this.scentFeedback.clear();
    this.resetHearingGarden();
    this.stepMarkers = [];
    this.hadProximityTarget = false;
    this.forageProximityGraphics?.clear();

    this.predatorGarden?.reset();
    const targetSpawn = this.predatorGarden ? this.predatorGarden.start
      : this.forageMode ? FORAGING_PLAYER_SPAWN : this.parsed.playerSpawn;
    const resetFacing: Direction8 = this.predatorGarden ? this.predatorGarden.startFacing : this.forageMode ? 'n' : 's';
    this.facing = direction8To4(resetFacing);
    this.facing8 = resetFacing;
    this.behavior.reset(resetFacing);
    this.debugPlace(targetSpawn.x, targetSpawn.y, this.lightingIndex);
    this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
    this.inputController.resetHeldInputs();
    if (this.forageMode && !this.predatorGarden) {
      this.showForagingIntroBanner();
    }
  }

  /** Löst aktives Spieler-Schnüffeln (mit Geruchserkennung) aus. Bricht aktive Untersuchung sauber ab. */
  public triggerActiveSniff(): void {
    if (this.behavior.isDefending || this.barrierGarden || this.waterGarden || this.predatorGarden?.climb.getSnapshot()) return;
    if (this.foragingController.isActive()) {
      this.abortActiveForaging('Abbruch durch Schnüffeln');
    }
    this.behavior.triggerManualSniff(1.5);
    const foot = this.playerBody ? this.getPlayerAnchor() : { x: 0, y: 0 };
    const visDir = this.behavior.getSnapshot().visualFacing8;
    const snout = getSnoutWorldPoint(foot.x, foot.y, visDir);
    const outcome = this.scentSystem.performActiveSniff(
      foot.x,
      foot.y,
      visDir,
      snout.x,
      snout.y
    );
    for (const id of outcome.newlyLocalizedIds) {
      const src = this.scentSystem.getSources().find((s) => s.id === id);
      if (src) {
        this.recordForageTransition(src.id, src.hideoutType, 'hidden', 'localized', 'Schnüffeln');
      }
    }
    if (outcome.detected && outcome.strongest) {
      this.scentFeedback.playScentHitSound(outcome.strongest.signalStrength);
    } else {
      const [fx, fy] = DIRECTION8_UNIT_VECTORS[visDir];
      this.scentFeedback.emitEmptySniff(snout.x, snout.y, fx, fy);
    }
    if (this.showedIntroBanner && this.bannerTone === 'hint') {
      this.bannerRemainingSeconds = Math.min(this.bannerRemainingSeconds, 1.5);
    }
    this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
  }

  /** Untersucht ein nahes Versteck über v7.1-Sequenz (oder sammelt entdeckte Beute ein). */
  public triggerForageInteract(): boolean {
    if (!this.playerBody || this.behavior.isDefending || this.waterGarden || this.barrierGarden?.climb.getSnapshot() || this.predatorGarden?.climb.getSnapshot()) return false;
    const foot = this.getPlayerAnchor();

    if (this.foragingMode === 'v7_legacy') {
      const res = this.scentSystem.interactNearest(foot.x, foot.y);
      if (!res) return false;
      if (res.kind === 'inspect') {
        this.foragingHabitat?.markInstantDiscovered(res.source.id);
        this.scentFeedback.emitInspectBurst(res.source.x, res.source.y, res.source.hideoutType);
        this.recordForageTransition(
          res.source.id,
          res.source.hideoutType,
          'localized',
          'discovered',
          'v7 Sofort-Reveal'
        );
        this.showDiscoveredBanner(res.source);
        return true;
      }
      return this.finishCollectSource(res.source);
    }

    // v7.1: Doppelte Untersuchung blockieren; nach Reveal sofort Einsammeln erlauben
    if (this.foragingController.isActive()) {
      const activeSnap = this.foragingController.getSnapshot();
      if (!activeSnap.revealed) {
        return false;
      }
      this.foragingController.interrupt();
      this.behavior.endForageToIdle(this.facing8);
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
    }

    const target = this.scentSystem.findNearestInteractable(foot.x, foot.y);
    if (!target) return false;

    if (target.kind === 'collect') {
      const collected = this.scentSystem.collectDiscoveredFood(target.source.id, foot.x, foot.y);
      if (!collected) return false;
      return this.finishCollectSource(collected);
    }

    return this.beginForagingSequence(target.source, foot.x, foot.y, false);
  }

  public selectQaHideout(hideout: HideoutType): void {
    if (this.behavior.isDefending) return;
    this.qaFrameSubject = 'forage';
    this.selectedQaHideout = hideout;
    const src = this.scentSystem.getSources().find((s) => s.hideoutType === hideout);
    if (!src || !this.forageMode || !this.playerBody) return;

    if (this.foragingController.isActive()) {
      this.abortActiveForaging('QA-Versteckwechsel');
    }
    this.qaPaused = false;

    const spot =
      hideout === 'leaf_litter'
        ? { x: src.x + 20, y: src.y + 8 }
        : hideout === 'moist_soil'
          ? { x: src.x - 20, y: src.y + 8 }
          : { x: src.x - 16, y: src.y + 20 };

    this.debugPlace(spot.x, spot.y, this.lightingIndex);
    const snapFacing = this.foragingController.start(src, spot.x, spot.y, 'n')?.facing8 ?? 'n';
    this.foragingController.reset();
    this.facing8 = snapFacing;
    this.facing = direction8To4(snapFacing);
    this.behavior.reset(snapFacing);
    this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
  }

  public triggerQaInvestigation(replay: boolean): boolean {
    if (this.behavior.isDefending) return false;
    const src = this.scentSystem.getSources().find((s) => s.hideoutType === this.selectedQaHideout);
    if (!src || !this.playerBody) return false;
    this.qaFrameSubject = 'forage';

    if (this.foragingController.isActive()) {
      this.foragingController.interrupt();
      this.behavior.endForageToIdle(this.facing8);
    }
    this.qaPaused = false;

    if (this.forageMode) {
      const st = this.scentSystem.getStatus(src.id);
      if (replay || st === 'discovered' || st === 'collected' || st === 'investigating') {
        this.scentSystem.resetSource(src.id, 'localized');
        this.foragingHabitat?.resetSource(src.id);
        this.recordForageTransition(
          src.id,
          src.hideoutType,
          st,
          'localized',
          replay ? 'QA Replay' : 'QA Reset'
        );
      }
      const foot = this.getPlayerAnchor();
      if (Math.hypot(src.x - foot.x, src.y - foot.y) > src.inspectRadius) {
        this.selectQaHideout(src.hideoutType);
      }
      const placed = this.getPlayerAnchor();
      if (this.foragingMode === 'v7_legacy') {
        const legacyRes = this.scentSystem.inspectHideout(src.id, placed.x, placed.y);
        if (!legacyRes) return false;
        this.foragingHabitat?.markInstantDiscovered(src.id);
        this.scentFeedback.emitInspectBurst(src.x, src.y, src.hideoutType);
        this.recordForageTransition(
          src.id,
          src.hideoutType,
          'localized',
          'discovered',
          'v7 Sofort-Reveal'
        );
        this.showDiscoveredBanner(src);
        return true;
      }
      return this.beginForagingSequence(src, placed.x, placed.y, true);
    }

    // Im regulären Referenzgarten ohne Forage-Verstecke Sequenz direkt vor Ort abspielen
    const foot = this.getPlayerAnchor();
    const seqSnap = this.foragingController.start(src, src.x - 18, src.y + 8, this.facing8);
    if (!seqSnap) return false;
    this.facing8 = seqSnap.facing8;
    this.facing = direction8To4(seqSnap.facing8);
    this.applySequenceTick(seqSnap, false, false, [], foot.x, foot.y);
    return true;
  }

  public toggleQaPause(): void {
    this.qaPaused = !this.qaPaused;
    this.foragingController.setPaused(this.qaPaused);
  }

  public stepQaFrame(delta: -1 | 1): void {
    if (this.predatorGarden?.stepFrame) {
      this.qaPaused = true;
      this.predatorGarden.stepFrame(delta);
      this.predatorGarden.render(this.getPlayerAnchor(), this.gameplayQaMode);
      return;
    }
    if (this.waterGarden) {
      this.qaPaused = true;
      const frame = this.waterGarden.traversal.stepFrame(delta);
      if (frame) this.placePlayerBody(frame.position);
      this.renderWaterPlayer();
      return;
    }
    if (this.barrierGarden) {
      const frame = this.barrierGarden.climb.stepFrame(delta);
      if (frame) {
        this.qaPaused = true;
        this.placePlayerBody(frame.position);
        this.renderBarrierPlayer(frame);
      }
      return;
    }
    if (this.qaFrameSubject === 'defense') {
      if (!this.behavior.isDefending) return;
      this.qaPaused = true;
      this.behavior.stepDefenseFrame(delta);
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
      return;
    }
    if (this.qaFrameSubject === 'reaction') {
      if (this.behavior.stepReactionFrame(delta)) {
        this.qaPaused = true;
        this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
      }
      return;
    }
    if (!this.foragingController.isActive()) {
      this.triggerQaInvestigation(true);
    }
    this.qaPaused = true;
    const res = this.foragingController.stepFrame(delta);
    const foot = this.playerBody ? this.getPlayerAnchor() : { x: 0, y: 0 };
    this.applySequenceTick(
      res.snapshot,
      res.justRevealed,
      res.justCompleted,
      res.triggeredFx,
      foot.x,
      foot.y
    );
  }

  public toggleForagingQaMode(): void {
    this.foragingMode = this.foragingMode === 'v7_1' ? 'v7_legacy' : 'v7_1';
  }

  public getForageState() {
    const foot = this.playerBody ? this.getPlayerAnchor() : { x: 0, y: 0 };
    const facing8 = this.behavior.getSnapshot().visualFacing8;
    const seq = this.foragingController.getSnapshot();
    return {
      progress: this.scentSystem.getProgress(),
      activeCues: this.scentSystem.getActiveCues().map((c) => ({ ...c })),
      evaluations: this.scentSystem.evaluateAll(foot.x, foot.y, facing8),
      nearestInteractable: this.scentSystem.findNearestInteractable(foot.x, foot.y),
      sequence: { ...seq },
      foragingMode: this.foragingMode,
      qaPaused: this.qaPaused,
      selectedQaHideout: this.selectedQaHideout,
      transitions: this.forageTransitions.map((t) => ({ ...t })),
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
      showScentDebug: this.showScentDebug
    };
  }

  public setGameplaySpeed(preset: GameplaySpeedPreset): void {
    this.gameplaySpeedPreset = preset;
  }

  public setGameplaySlowMo(scale: GameplaySlowMoPreset): void {
    this.gameplaySlowMo = scale;
  }

  public setAnchorOverlay(enabled: boolean): void {
    this.showAnchorOverlay = enabled;
  }

  public setDangerActive(active: boolean, source = 'danger'): void {
    // Predator gardens never curl the hedgehog automatically; only the explicit fox QA sequence may.
    if (active && this.predatorGarden && source !== FOX_QA_CURL) return;
    if (active && (this.barrierGarden?.climb.getSnapshot() || this.waterGarden?.traversal.isWet || this.waterGarden?.traversal.isTransitioning)) return;
    if (active && this.foragingController.isActive()) {
      this.abortActiveForaging('Abbruch durch Gefahr');
    }
    if (active) this.qaFrameSubject = 'defense';
    this.behavior.setDangerActive(active, source);
    if (this.behavior.isDefending) {
      (this.playerBody.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      this.facing8 = this.behavior.getSnapshot().baseFacing8;
      this.facing = direction8To4(this.facing8);
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
    }
  }

  public triggerGameplayBehavior(kind: GameplayTriggerKind): void {
    if (this.behavior.isDefending) return;
    const reaction = kind === 'look_around' || kind === 'startled' || kind === 'twitch';
    if (reaction) {
      if (this.foragingController.isActive()) return;
      this.qaFrameSubject = 'reaction';
    }
    switch (kind) {
      case 'idle':
        this.behavior.reset(this.facing8);
        break;
      case 'sniff':
        this.triggerActiveSniff();
        return;
      case 'ambient_sniff':
        this.behavior.triggerAmbientSniff();
        break;
      case 'look_around':
        this.behavior.triggerLookAround(undefined, true);
        break;
      case 'startled':
        this.behavior.triggerStartled(undefined, true);
        break;
      case 'twitch':
        this.behavior.triggerIdleTwitch();
        break;
    }
    this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
  }

  public getBehaviorSnapshot(): HedgehogBehaviorSnapshot {
    return this.behavior.getSnapshot();
  }

  private togglePlayerSpriteVersion(): void {
    this.setPlayerSpriteVersion(this.playerSpriteVersion === 'opt' ? 'orig' : 'opt');
  }

  public setPlayerSpriteVersion(version: 'opt' | 'orig'): void {
    const prevKey = this.activePlayerSheet.key;
    const requested = { opt: HEDGEHOG_OPT_SHEET, orig: HEDGEHOG_SHEET }[version];
    const target = this.textures.exists(requested.key) ? requested : HEDGEHOG_SHEET;
    this.playerSpriteVersion = target === requested ? version : 'orig';
    this.activePlayerSheet = target;
    const sprite = this.playerVisual.getSprite();
    if (sprite && this.textures.exists(target.key)) {
      sprite.anims.stop();
      for (const sheetKey of new Set([prevKey, target.key])) {
        const json = this.cache.json.get(sheetKey) as
          | { meta?: { frameTags?: { name: string }[] } }
          | undefined;
        for (const tag of json?.meta?.frameTags ?? []) {
          if (sprite.anims.exists(tag.name)) sprite.anims.remove(tag.name);
        }
      }
      sprite.setTexture(target.key);
      sprite.anims.createFromAseprite(target.key);
      if (
        this.textures.exists(HEDGEHOG_FORAGE_SHEET.key) &&
        !sprite.anims.exists('forage_scratch_s')
      ) {
        sprite.anims.createFromAseprite(HEDGEHOG_FORAGE_SHEET.key);
      }
      this.behavior.setAnimationDurations(readSheetClipDurations(sprite, target));
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
      if (this.playerSilhouette) {
        this.playerSilhouette.setTexture(sprite.texture.key, sprite.frame.name);
      }
    }
  }

  /** Setzt den Igel auf einen Bodenpunkt und wählt eine Lichtvoreinstellung (Dev/Screenshots). */
  public debugPlace(footX: number, footY: number, lightingIndex = this.lightingIndex): void {
    this.barrierGarden?.clearPassageProgress();
    this.waterGarden?.traversal.place({ x: footX, y: footY }, this.facing8);
    this.predatorGarden?.syncFoot({ x: footX, y: footY });
    this.placePlayerBody({ x: footX, y: footY });
    this.lastPlayerFootX = footX;
    this.lastPlayerFootY = footY;
    this.stepMarkers = [];
    this.lightingIndex = lightingIndex % LIGHTING_PRESETS.length;
    this.refreshOverlay();
  }

  public update(_time: number, deltaMs: number): void {
    if (this.beetleQa) {
      this.beetleQa.advance(deltaMs);
      return;
    }
    const clampedDt = Math.min(0.05, Math.max(0, deltaMs / 1000));
    if (this.qaViewer.isOpened()) {
      (this.playerBody.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      return;
    }

    const input = this.inputController.sample();

    const qaPressed = this.qaToggleQueued;
    const gqaPressed = this.gameplayQaQueued;
    const resetPressed = this.resetQueued;
    const pauseQaPressed = this.pauseQaQueued;
    const hearingQaPressed = this.hearingQaQueued;
    this.hearingQaQueued = false;
    this.qaToggleQueued = false;
    this.gameplayQaQueued = false;
    this.resetQueued = false;
    this.pauseQaQueued = false;

    if (qaPressed && !this.barrierGarden && !this.waterGarden) {
      this.qaViewer.toggle();
      return;
    }
    if (gqaPressed) {
      this.setGameplayQaMode(!this.gameplayQaMode);
      return;
    }
    if ((this.forageMode || this.barrierGarden || this.waterGarden || this.gameplayQaMode) && resetPressed) {
      this.resetForagingGarden();
      return;
    }
    if (hearingQaPressed) this.toggleHearingDebug();
    if (this.gameplayQaMode) {
      if (this.speedSlowKey && Phaser.Input.Keyboard.JustDown(this.speedSlowKey)) {
        this.setGameplaySpeed('slow');
      } else if (this.speedNormalKey && Phaser.Input.Keyboard.JustDown(this.speedNormalKey)) {
        this.setGameplaySpeed('normal');
      } else if (this.speedFastKey && Phaser.Input.Keyboard.JustDown(this.speedFastKey)) {
        this.setGameplaySpeed('fast');
      }
      if (this.slowMoKey && Phaser.Input.Keyboard.JustDown(this.slowMoKey)) {
        const next: GameplaySlowMoPreset =
          this.gameplaySlowMo === 1 ? 0.5 : this.gameplaySlowMo === 0.5 ? 0.25 : 1;
        this.setGameplaySlowMo(next);
      }
      if (pauseQaPressed) {
        this.toggleQaPause();
      }
      if (!this.barrierGarden && !this.waterGarden && this.anchorKey && Phaser.Input.Keyboard.JustDown(this.anchorKey)) {
        this.setAnchorOverlay(!this.showAnchorOverlay);
      }
    }

    if (input.debugTogglePressed && !this.barrierGarden && !this.waterGarden) {
      this.debugEnabled = !this.debugEnabled;
      this.refreshOverlay();
    }
    if (this.lightingKey && Phaser.Input.Keyboard.JustDown(this.lightingKey)) {
      this.lightingIndex = (this.lightingIndex + 1) % LIGHTING_PRESETS.length;
      this.refreshOverlay();
    }

    const moveX =
      input.moveX !== 0
        ? input.moveX
        : this.touchMoveX !== 0
          ? this.touchMoveX
          : this.gameplayQaMode
            ? this.padMoveX
            : 0;
    const moveY =
      input.moveY !== 0
        ? input.moveY
        : this.touchMoveY !== 0
          ? this.touchMoveY
          : this.gameplayQaMode
            ? this.padMoveY
            : 0;

    const baseSpeed = this.gameplayQaMode
      ? GAMEPLAY_SPEED_PX[this.gameplaySpeedPreset]
      : GAME_CONFIG.player.moveSpeed;
    const slowMo = this.gameplayQaMode ? this.gameplaySlowMo : 1;
    const simDt = this.qaPaused ? 0 : clampedDt * slowMo;
    this.forageClockSec += simDt;
    for (const beetle of this.beetles) beetle.advance(simDt * 1000);

    if (this.waterGarden) {
      this.updateWaterGarden(moveX, moveY, baseSpeed, slowMo, simDt, clampedDt, input.interactPressed);
      return;
    }

    if (this.barrierGarden) {
      this.updateBarrierGarden(moveX, moveY, baseSpeed, slowMo, simDt, clampedDt, input.interactPressed);
      return;
    }

    const owl = this.predatorGarden;
    let foot = this.getPlayerAnchor();
    let owlClimb: ClimbSnapshot | null = null;
    let owlEdge: BarrierContact | null = null;
    if (!owl) {
      this.updateHearing(simDt, foot, Boolean(moveX || moveY || input.sniffPressed || input.interactPressed));
      if (input.sniffPressed) this.triggerActiveSniff();
      if (input.interactPressed) this.triggerForageInteract();
    }
    const locked = this.behavior.isDefending;
    const movement = this.getMovement(moveX, moveY, baseSpeed);
    let snap: HedgehogBehaviorSnapshot;

    if (owl) {
      owlClimb = owl.climb.update(simDt);
      if (!owlClimb && !this.qaPaused) {
        if (input.sniffPressed) this.triggerActiveSniff();
        const prey = this.scentSystem.findNearestInteractable(foot.x, foot.y);
        const investigating = this.foragingController.isActive();
        const [fx, fy] = DIRECTION8_UNIT_VECTORS[movement.facing8];
        owlEdge = owl.barriers.contact(foot, movement.isMoving ? { x: movement.vx, y: movement.vy } : { x: fx, y: fy });
        const action = selectContextInteraction(false, prey?.kind ?? null, owlEdge !== null, investigating);
        if (input.interactPressed && action === 'food') {
          if (this.triggerForageInteract()) owl.rustle(foot, 'forage', .78);
        } else if (!investigating && (movement.isMoving || (input.interactPressed && action === 'barrier'))) {
          owlClimb = owl.climb.start(owlEdge, input.interactPressed && action === 'barrier');
          if (owlClimb) owl.rustle(foot, 'crossing', .86);
        }
      }
      if (owlClimb) {
        this.applyBarrierFrame(owlClimb);
        foot = this.getPlayerAnchor();
      }
      if (owl.advance(foot, this.scentSystem.getProgress().collected, simDt, clampedDt,
        { curled: this.behavior.isDefending })) {
        this.abortActiveForaging('Rückkehr zum Startversteck');
        this.inputController.resetHeldInputs();
        this.facing8 = owl.startFacing;
        this.facing = direction8To4(owl.startFacing);
        this.behavior.landAfterClimb(owl.startFacing);
        this.debugPlace(owl.start.x, owl.start.y);
        owlClimb = null;
        owlEdge = null;
        foot = this.getPlayerAnchor();
        snap = this.behavior.getSnapshot();
      } else if (!owlClimb) {
        snap = this.updateGroundedPlayer(foot, movement, simDt, slowMo);
      } else {
        snap = this.behavior.getSnapshot();
      }
    } else {
      snap = this.updateGroundedPlayer(foot, movement, simDt, slowMo);
    }

    if (snap.strideStepWrapped && this.gameplayQaMode && this.showStepMarkers) {
      this.stepMarkers.push({ x: foot.x, y: foot.y });
      if (this.stepMarkers.length > 14) {
        this.stepMarkers.shift();
      }
    }

    this.scentSystem.update(simDt);
    this.scentFeedback.render(this.scentSystem.getActiveCues(), simDt);
    this.foragingHabitat?.update(simDt, this.qaPaused);

    if (owlClimb && !owlClimb.complete) {
      this.renderBarrierPlayer(owlClimb);
    } else {
      this.playerVisual.setAnchorPosition(foot.x, foot.y);
      this.playerShadow?.setAnchorPosition(foot.x + SHADOW_OFFSET.x, foot.y + SHADOW_OFFSET.y);
      this.playerShadow?.object.setDepth(DEPTH.shadows);
      this.syncPlayerSpriteFromSnapshot(snap);
    }
    this.updateOcclusion(foot.x, foot.y);
    owl?.render(foot, this.gameplayQaMode);

    const nearTarget = this.forageMode && !locked && !owlClimb
      ? this.scentSystem.findNearestInteractable(foot.x, foot.y)
      : null;
    const seqSnapNow = this.foragingController.getSnapshot();
    if (this.forageMode) {
      this.updateForageProximityHighlight(seqSnapNow.active && !seqSnapNow.revealed ? null : nearTarget);
      if (this.bannerRemainingSeconds > 0) {
        this.bannerRemainingSeconds -= clampedDt;
        if (this.bannerRemainingSeconds <= 0) {
          this.bannerText = null;
          this.showedIntroBanner = false;
        }
      }
      if (this.foragingHud) {
        const prog = this.scentSystem.getProgress();
        this.foragingHud.update({
          collected: prog.collected,
          discovered: prog.discovered,
          total: prog.total,
          interactionTarget: nearTarget,
          investigatingLabel:
            seqSnapNow.active && !seqSnapNow.revealed
              ? investigatingLabelFor(seqSnapNow.hideoutType)
              : null,
          barrierInteraction: owl && (owlClimb || owlEdge)
            ? this.getBarrierInteraction(owlEdge, owlClimb, nearTarget, seqSnapNow.active) : undefined,
          bannerText: owl?.message ?? this.bannerText,
          bannerTone: owl?.completed ? 'done' : this.bannerTone,
          gardenTitle: owl?.hudTitle(prog.collected),
          qaOpen: this.gameplayQaMode,
          audioMuted: this.audioMuted
        });
      }
    }

    const lighting = this.resolveLighting();
    this.atmosphere.update(simDt, lighting, foot.x, foot.y);
    this.renderDebug();

    if (this.gameplayQaMode) {
      if (owl) {
        this.gameplayQaPanel.updateBarrier(owl.telemetry(this.qaPaused, slowMo));
        return;
      }
      const cues = this.scentSystem.getActiveCues();
      let maxTtl = 0;
      for (const c of cues) {
        if (c.remainingSeconds > maxTtl) maxTtl = c.remainingSeconds;
      }
      this.gameplayQaPanel.update({
        snapshot: snap,
        speedPreset: this.gameplaySpeedPreset,
        targetSpeedPxPerSec: baseSpeed,
        slowMo,
        fps: Math.round(this.game.loop.actualFps),
        dtMs: deltaMs,
        spriteVersion: this.playerSpriteVersion,
        stridePxPerCycle: this.behavior.getStridePxPerCycle(),
        showAnchorOverlay: this.showAnchorOverlay,
        showSurfacePatch: this.showSurfacePatch,
        showStepMarkers: this.showStepMarkers,
        autonomousEnabled: this.behavior.isAutonomousBehaviorsEnabled(),
        showScentDebug: this.showScentDebug,
        showHearingDebug: this.showHearingDebug,
        hearing: this.hearingGarden && this.hearingFeedback ? {
          readings: this.hearingReadings,
          rustleEnabled: this.hearingGarden.rustleEnabled,
          dogEnabled: this.hearingGarden.dogEnabled,
          dogSpeed: this.hearingGarden.dogSpeed,
          muted: this.audioMuted,
          showRanges: this.showHearingRanges,
          audioState: this.hearingFeedback.audioState
        } : null,
        scentDiagnostics: this.showScentDebug
          ? this.scentSystem.evaluateAll(foot.x, foot.y, snap.visualFacing8)
          : [],
        activeCueCount: cues.length,
        activeCueMaxTtl: maxTtl,
        forageProgress: this.scentSystem.getProgress(),
        selectedQaHideout: this.selectedQaHideout,
        foragingMode: this.foragingMode,
        qaPaused: this.qaPaused,
        forageSequence: seqSnapNow,
        forageTransitions: this.forageTransitions
      });
    }
  }

  /** Reproduzierbare Zustände für den bestehenden Dev- und Browser-QA-Hook. */
  public getBarrierState() {
    const garden = this.barrierGarden;
    if (!garden) return null;
    return {
      foot: this.getPlayerAnchor(),
      facing: this.facing8,
      climb: garden.climb.getSnapshot(),
      lastCrossing: garden.lastCrossing,
      hint: garden.hint,
      behavior: this.behavior.getSnapshot().state,
      paused: this.qaPaused
    };
  }

  private placePlayerBody(foot: WorldPoint): void {
    const fp = this.activePlayerSheet.footprint;
    const body = this.playerBody.body as Phaser.Physics.Arcade.Body;
    this.playerVelocity = { x: 0, y: 0 };
    body.reset(foot.x + fp.x + fp.width / 2, foot.y + fp.y + fp.height / 2);
  }

  private getMovement(x: number, y: number, baseSpeed: number): MovementResult {
    const locked = this.behavior.isDefending;
    return computePlayerMovement(locked ? 0 : x, locked ? 0 : y, {
      baseSpeed,
      currentFacing: this.facing,
      currentFacing8: this.facing8
    });
  }

  /** Starts and stops softly. Returns whether the hedgehog is still walking, including the last steps to a halt. */
  private setPlayerMovement(movement: MovementResult, slowMo: number, seconds: number): boolean {
    const held = this.qaPaused || this.behavior.isDefending || (!movement.isMoving && this.foragingController.isActive());
    const blend = 1 - Math.exp(-seconds / PLAYER_EASE_SECONDS);
    const velocity = this.playerVelocity;
    velocity.x = held ? 0 : velocity.x + (movement.vx - velocity.x) * blend;
    velocity.y = held ? 0 : velocity.y + (movement.vy - velocity.y) * blend;
    const walking = movement.isMoving || Math.hypot(velocity.x, velocity.y) > 12;
    if (!walking) velocity.x = velocity.y = 0;
    (this.playerBody.body as Phaser.Physics.Arcade.Body).setVelocity(velocity.x * slowMo, velocity.y * slowMo);
    this.facing = movement.facing;
    this.facing8 = movement.facing8;
    return walking;
  }

  private updateGroundedPlayer(
    foot: WorldPoint, movement: MovementResult, seconds: number, slowMo: number
  ): HedgehogBehaviorSnapshot {
    if (movement.isMoving && this.foragingController.isActive()) {
      const revealed = this.foragingController.getSnapshot().revealed;
      this.abortActiveForaging(revealed ? 'Weiterlaufen nach Entdeckung' : 'Abbruch durch Bewegung');
    }
    const distanceMovedPx = Math.hypot(foot.x - this.lastPlayerFootX, foot.y - this.lastPlayerFootY);
    this.lastPlayerFootX = foot.x;
    this.lastPlayerFootY = foot.y;
    const walking = this.setPlayerMovement(movement, slowMo, seconds);

    if (!movement.isMoving && this.foragingController.isActive()) {
      const tick = this.foragingController.update(seconds);
      this.applySequenceTick(tick.snapshot, tick.justRevealed, tick.justCompleted, tick.triggeredFx, foot.x, foot.y);
      return this.behavior.getSnapshot();
    }
    return this.behavior.update({
      dtSeconds: seconds,
      isMovingInput: walking,
      inputFacing8: movement.facing8,
      distanceMovedPx,
      targetSpeedPxPerSec: Math.hypot(movement.vx, movement.vy)
    });
  }

  private applyBarrierFrame(frame: ClimbSnapshot): void {
    this.facing8 = frame.plan.facing;
    this.facing = direction8To4(this.facing8);
    this.placePlayerBody(frame.position);
    this.lastPlayerFootX = frame.position.x;
    this.lastPlayerFootY = frame.position.y;
    if (frame.complete) {
      this.behavior.landAfterClimb(this.facing8);
      this.barrierGarden?.finish(frame);
    }
  }

  private updateBarrierGarden(
    moveX: number, moveY: number, baseSpeed: number, slowMo: number,
    simDt: number, realDt: number, interact: boolean
  ): void {
    const garden = this.barrierGarden!;
    const foot = this.getPlayerAnchor();
    const previous = { x: this.lastPlayerFootX, y: this.lastPlayerFootY };
    const movement = this.getMovement(moveX, moveY, baseSpeed);
    let frame = garden.climb.getSnapshot();
    let near: BarrierContact | null = null;
    let food: ForageInteractionTarget | null = null;
    const investigating = this.foragingController.isActive();
    if (frame) {
      frame = garden.climb.update(simDt);
    } else {
      garden.trackWalk(previous, foot);
      const [fx, fy] = DIRECTION8_UNIT_VECTORS[this.facing8];
      if (!this.behavior.isDefending && !this.qaPaused) {
        near = garden.barriers.contact(foot, movement.isMoving ? { x: movement.vx, y: movement.vy } : { x: fx, y: fy });
        food = this.scentSystem.findNearestInteractable(foot.x, foot.y);
        const action = selectContextInteraction(false, food?.kind ?? null, near !== null, investigating);
        if (interact && action === 'food') {
          this.triggerForageInteract();
        } else if (!investigating && (interact && action === 'barrier' || movement.isMoving)) {
          frame = garden.start(near, interact && action === 'barrier');
        }
      }

      if (!frame) this.updateGroundedPlayer(foot, movement, simDt, slowMo);
    }

    if (frame) this.applyBarrierFrame(frame);
    garden.updateHint(realDt, near);
    this.renderBarrierPlayer(frame?.complete ? null : frame);
    const search = this.foragingController.getSnapshot();
    const interaction = this.getBarrierInteraction(near, frame, food, search.active);
    this.foragingHud?.update({
      collected: 0, discovered: 0, total: 0, interactionTarget: food, barrierInteraction: interaction,
      investigatingLabel: search.active && !search.revealed ? investigatingLabelFor(search.hideoutType) : null,
      bannerText: garden.hint, bannerTone: 'bio', qaOpen: this.gameplayQaMode, audioMuted: true
    });
    this.atmosphere.update(simDt, this.resolveLighting(), this.lastPlayerFootX, this.lastPlayerFootY);
    this.debugGraphics.clear();
    if (this.gameplayQaMode) this.renderBarrierQa();
  }

  private getBarrierInteraction(
    near: BarrierContact | null, frame: ClimbSnapshot | null,
    food: ForageInteractionTarget | null, investigating: boolean
  ): ForagingInteractUiState | undefined {
    if (selectContextInteraction(Boolean(frame) || this.qaPaused, food?.kind ?? null, near !== null, investigating) === 'food') {
      return undefined;
    }
    const climb = near?.assessment.interaction === 'interact';
    const inspect = near?.assessment.interaction === 'inspect';
    const ready = !frame && !this.qaPaused && (climb || inspect);
    const label = climb ? 'Klettern' : 'Untersuchen';
    return {
      promptText: frame && !frame.complete ? (frame.plan.outcome === 'failed' ? 'Setzt an …' : 'Übersteigt …')
        : ready ? `F · ${label}` : null,
      promptClickable: ready, touchLabel: ready ? label : 'Interagieren', touchEnabled: ready, isReady: ready
    };
  }

  private renderBarrierPlayer(frame: ClimbSnapshot | null): void {
    const foot = this.getPlayerAnchor();
    this.playerVisual.setAnchorPosition(foot.x, foot.y - (frame?.liftPx ?? 0));
    if (frame) {
      const r = (this.predatorGarden?.barriers.barriers ?? GARDEN_BARRIERS)
        .find(barrier => barrier.id === frame.plan.barrierId)?.geometry;
      if (r && frame.plan.outcome === 'crossed') {
        const t = frame.frameIndex / (frame.frameCount - 1);
        if (t >= 0.25 && t < 1) this.playerVisual.object.setDepth(Math.max(foot.y, r.y + r.height + 0.1));
      }
    }
    this.playerShadow?.setAnchorPosition(foot.x + SHADOW_OFFSET.x, foot.y + SHADOW_OFFSET.y);
    this.playerShadow?.object.setDepth(DEPTH.shadows);
    const sprite = this.playerVisual.getSprite();
    const tag = frame && `${frame.clip}_${frame.plan.facing}`;
    if (sprite && frame && tag && sprite.anims.exists(tag)) {
      applyDirectionalSpriteFrame(sprite, HEDGEHOG_CLIMB_SHEET, tag, false, frame.frameIndex);
    } else {
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
    }
  }

  public getOwlState() {
    const owl = this.predatorGarden;
    if (!(owl instanceof OwlGardenMode)) return null;
    return {
      ...owl.predator.snapshot(), foot: this.getPlayerAnchor(), completed: owl.completed, checkpointReturns: owl.checkpointReturns,
      cover: owl.habitat.protectionAt(this.getPlayerAnchor()), food: this.scentSystem.getProgress(),
      climb: owl.climb.getSnapshot(), hedgehog: this.behavior.getSnapshot().state,
      config: { ...owl.predator.profile }, paused: this.qaPaused
    };
  }

  public getFoxState() {
    const garden = this.predatorGarden;
    if (!(garden instanceof FoxGardenMode)) return null;
    const foot = this.getPlayerAnchor();
    return {
      ...garden.state(), foot, completed: garden.completed, checkpointReturns: garden.checkpointReturns,
      food: this.scentSystem.getProgress(), climb: garden.climb.getSnapshot(), hedgehog: this.behavior.getSnapshot().state,
      curled: this.behavior.isDefending, paused: this.qaPaused, message: garden.message
    };
  }

  /** Dev/QA access to the fox garden for scripted browser checks. */
  public getFoxGarden(): FoxGardenMode | null {
    return this.predatorGarden instanceof FoxGardenMode ? this.predatorGarden : null;
  }

  public getBadgerState() {
    const garden = this.predatorGarden;
    if (!(garden instanceof BadgerGardenMode)) return null;
    return {
      ...garden.state(), foot: this.getPlayerAnchor(), completed: garden.completed, checkpointReturns: garden.checkpointReturns,
      food: this.scentSystem.getProgress(), climb: garden.climb.getSnapshot(), hedgehog: this.behavior.getSnapshot().state,
      curled: this.behavior.isDefending, paused: this.qaPaused, message: garden.message
    };
  }

  /** Dev/QA access to the badger garden for scripted browser checks. */
  public getBadgerGarden(): BadgerGardenMode | null {
    return this.predatorGarden instanceof BadgerGardenMode ? this.predatorGarden : null;
  }

  /** Any ground predator garden (fox or badger). */
  public getGroundGarden(): GroundPredatorGardenMode | null {
    return this.predatorGarden instanceof GroundPredatorGardenMode ? this.predatorGarden : null;
  }

  public getWaterState() {
    const garden = this.waterGarden;
    if (!garden) return null;
    const water = garden.traversal.getSnapshot();
    return {
      ...water, foot: this.getPlayerAnchor(), lastTransition: garden.traversal.lastTransition,
      hasAid: garden.traversal.hasAid, hint: garden.hint, paused: this.qaPaused,
      movement: this.behavior.getSnapshot().state,
      texture: this.playerVisual.getSprite()?.texture.key
    };
  }

  private updateWaterGarden(moveX: number, moveY: number, baseSpeed: number, slowMo: number,
    simDt: number, realDt: number, interact: boolean): void {
    const garden = this.waterGarden!;
    const foot = this.getPlayerAnchor();
    const movement = this.getMovement(moveX, moveY, garden.traversal.isWet ? WATER_SPEED : baseSpeed);
    if (movement.isMoving) garden.traversal.clearStagedLoop();
    const { frame, water, context } = garden.advance(foot, movement, realDt, simDt, interact, this.qaPaused);
    if (frame) {
      this.placePlayerBody(frame.position);
      this.lastPlayerFootX = frame.position.x;
      this.lastPlayerFootY = frame.position.y;
      this.facing8 = frame.plan.facing;
      this.facing = direction8To4(this.facing8);
      if (frame.complete && frame.clip === 'water_exit') this.behavior.landAfterClimb(this.facing8);
    } else if (water.state === 'land') {
      this.updateGroundedPlayer(foot, movement, simDt, slowMo);
    } else {
      this.setPlayerMovement(movement, slowMo, simDt);
      this.lastPlayerFootX = foot.x;
      this.lastPlayerFootY = foot.y;
    }
    this.renderWaterPlayer(simDt);
    this.foragingHud?.update({
      collected: 0, discovered: 0, total: 0, interactionTarget: null, barrierInteraction: context,
      bannerText: garden.hint, bannerTone: 'bio', qaOpen: this.gameplayQaMode, audioMuted: true
    });
    this.atmosphere.update(simDt, this.resolveLighting(), this.lastPlayerFootX, this.lastPlayerFootY);
    if (this.gameplayQaMode) {
      this.gameplayQaPanel.updateBarrier(garden.telemetry(this.getPlayerAnchor(), this.qaPaused, this.gameplaySlowMo));
    }
  }

  private placeWaterPlayer(point: WorldPoint, direction: Direction8): void {
    this.inputController.resetHeldInputs();
    this.facing8 = direction;
    this.facing = direction8To4(direction);
    this.behavior.landAfterClimb(direction);
    this.placePlayerBody(point);
    this.lastPlayerFootX = point.x;
    this.lastPlayerFootY = point.y;
    this.renderWaterPlayer();
  }

  private renderWaterPlayer(seconds = 0): void {
    const garden = this.waterGarden!;
    const state = garden.traversal.getSnapshot();
    const foot = this.getPlayerAnchor();
    this.playerVisual.setAnchorPosition(foot.x, foot.y - (state.transition?.liftPx ?? 0));
    const depth = state.transition && garden.transitionDepth(state.transition);
    if (depth) this.playerVisual.object.setDepth(Math.max(foot.y, depth));
    this.playerShadow?.setAnchorPosition(foot.x + SHADOW_OFFSET.x, foot.y + SHADOW_OFFSET.y);
    this.playerShadow?.object.setDepth(DEPTH.shadows);
    this.playerShadow?.setAlpha(1 - state.immersion);
    const sprite = this.playerVisual.getSprite();
    const tag = state.clip && `${state.clip}_${state.facing}`;
    if (sprite && tag && sprite.anims.exists(tag)) {
      applyDirectionalSpriteFrame(sprite, HEDGEHOG_WATER_SHEET, tag, false, state.frameIndex);
    } else {
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
    }
    garden.render(foot, seconds, this.gameplayQaMode);
  }

  private getSelectedBarrier() {
    return GARDEN_BARRIERS.find(barrier => barrier.id === this.barrierQaStation)!;
  }

  private startQaClimb(): void {
    const garden = this.barrierGarden;
    if (!garden || !this.gameplayQaMode || garden.climb.getSnapshot() ||
        this.behavior.isDefending || this.foragingController.isActive()) return;
    const barrier = this.getSelectedBarrier();
    const [x, y] = DIRECTION8_UNIT_VECTORS[this.barrierQaDirection];
    const from = garden.barriers.approachPoint(barrier.id, { x, y });
    const contact = from && garden.barriers.contact(from, { x, y });
    const frame = garden.start(contact || null, true);
    if (!frame) {
      this.barrierQaMessage = 'Kein Kletterversuch an dieser Seite möglich.';
      return;
    }
    this.barrierQaMessage = '';
    garden.clearPassageProgress();
    this.inputController.resetHeldInputs();
    this.applyBarrierFrame(frame);
    this.renderBarrierPlayer(frame);
  }

  private addSolidFixtures(group: Phaser.Physics.Arcade.StaticGroup, rects: readonly WorldRect[]): void {
    for (const rect of rects) {
      const zone = this.add.zone(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width, rect.height);
      this.physics.add.existing(zone, true);
      group.add(zone);
    }
  }

  private refreshBarrierFixtures(): void {
    if (!this.barrierGarden || !this.barrierFixtures) return;
    const system = this.barrierGarden.barriers;
    this.barrierFixtures.clear(true, true);
    this.addSolidFixtures(this.barrierFixtures, system.getCollisionRects());
    this.redrawBarrierFence?.(system.getPassage('garden-fence'));
    this.barrierGarden.clearPassageProgress();
  }

  private toggleBarrierOverride(): void {
    const garden = this.barrierGarden;
    if (!garden || garden.climb.getSnapshot()) return;
    const barrier = this.getSelectedBarrier();
    if (barrier.riskType !== 'none') {
      this.barrierQaMessage = 'Der Lichtschacht ist durch ein Gitter gesichert.';
      return;
    }
    const system = garden.barriers;
    const previous = system.getOverride(barrier.id);
    const direction = barrier.axis === 'x' ? 'right' : 'up';
    const next = barrier.hasPassage ? (previous ? null : 'blocked')
      : (system.assess(barrier, direction).passability === 'blocked' ? 'climb' : 'blocked');
    system.setOverride(barrier.id, next);
    const foot = this.getPlayerAnchor();
    if (!system.canWalk(foot, foot)) {
      system.setOverride(barrier.id, previous);
      this.barrierQaMessage = 'Der Igel steht in der Öffnung.';
      return;
    }
    if (barrier.hasPassage) this.refreshBarrierFixtures();
    this.barrierQaMessage = '';
    if (this.barrierQaReach) this.setReachability(garden.reachability(foot));
  }

  private setReachability(reach: ReferenceGardenScene['barrierQaReach']): void {
    this.barrierQaReach = reach;
    if (this.barrierReachGraphics) drawReachability(this.barrierReachGraphics, reach);
  }

  private toggleBarrierReachability(): void {
    if (!this.barrierGarden || this.barrierGarden.climb.getSnapshot()) return;
    this.setReachability(this.barrierQaReach ? null : this.barrierGarden.reachability(this.getPlayerAnchor()));
  }

  private renderBarrierQa(): void {
    const garden = this.barrierGarden!;
    const system = garden.barriers;
    const frame = garden.climb.getSnapshot();
    const foot = this.getPlayerAnchor();
    drawBarrierDiagnostics(this.debugGraphics, system, foot, this.activePlayerSheet.footprint, frame, garden.lastCrossing);
    const barrier = this.getSelectedBarrier();
    const [a, b] = barrier.axis === 'x'
      ? [system.assess(barrier, 'right'), system.assess(barrier, 'left')]
      : [system.assess(barrier, 'up'), system.assess(barrier, 'down')];
    const passage = system.getPassage(barrier.id);
    const fmt = ({ x, y }: WorldPoint) => `${x.toFixed(1)}, ${y.toFixed(1)}`;
    const path = frame ?? garden.lastCrossing;
    const details = [
      barrier.axis === 'x' ? `O  ${formatBarrierAssessment(a)}\nW  ${formatBarrierAssessment(b)}`
        : `N  ${formatBarrierAssessment(a)}\nS  ${formatBarrierAssessment(b)}`,
      passage && barrier.passageGeometry ? `Öffnung ${barrier.passageGeometry.widthCm} × ${barrier.passageGeometry.clearanceCm} cm · frei` : '',
      system.getOverride(barrier.id) ? 'QA-Vorgabe aktiv' : '',
      path ? `${path.clip}_${path.plan.facing} · Frame ${path.frameIndex + 1}/${path.frameCount}` : '',
      path ? `Start ${fmt(path.plan.start)} · Ziel ${fmt(path.plan.end)}` : '',
      `Anker ${fmt(foot)} · Offset −${frame?.liftPx ?? 0} px`,
      this.barrierQaReach ? 'Ab Igel beim Einschalten · Grün frei · Ocker mit Klettern' : '',
      this.barrierQaReach && this.barrierQaReach.withClimb.blockedBy.length
        ? `Erreichte Sperren: ${this.barrierQaReach.withClimb.blockedBy.map(id =>
          GARDEN_BARRIERS.find(item => item.id === id)?.label ?? id).join(', ')}` : '',
      this.barrierQaMessage
    ].filter(Boolean).join('\n');
    this.gameplayQaPanel.updateBarrier({ details, paused: this.qaPaused,
      reachable: this.barrierQaReach !== null, slowMo: this.gameplaySlowMo });
  }

  // -------------------------------------------------------------------------------------------

  private createGround(): void {
    const cell = this.parsed.cellSize;

    if (this.art.isLoaded(GROUND_TILESET.key)) {
      const auto = autotileGround(this.parsed.terrain, GROUND_TILESET);
      const map = this.make.tilemap({
        tileWidth: GROUND_TILESET.tileSize,
        tileHeight: GROUND_TILESET.tileSize,
        width: auto.width,
        height: auto.height
      });
      const tileset = map.addTilesetImage('ground', GROUND_TILESET.key);
      if (tileset) {
        const base = map.createBlankLayer('base', tileset, auto.offsetX, auto.offsetY);
        base?.putTilesAt(auto.base, 0, 0).setDepth(DEPTH.groundBase);
        auto.overlays.forEach((overlay, i) => {
          const layer = map.createBlankLayer(overlay.terrain, tileset, auto.offsetX, auto.offsetY);
          layer?.putTilesAt(overlay.tiles, 0, 0).setDepth(DEPTH.groundOverlay + i);
        });
      }
    } else {
      const g = this.add.graphics().setDepth(DEPTH.groundBase);
      this.parsed.terrain.forEach((row, y) =>
        row.forEach((terrain, x) => {
          g.fillStyle(TERRAIN_GREYBOX[terrain], 1);
          g.fillRect(x * cell, y * cell, cell, cell);
        })
      );
      g.lineStyle(1, 0x000000, 0.12);
      for (let x = 0; x <= this.parsed.widthCells; x++) {
        g.lineBetween(x * cell + 0.5, 0, x * cell + 0.5, this.parsed.heightCells * cell);
      }
      for (let y = 0; y <= this.parsed.heightCells; y++) {
        g.lineBetween(0, y * cell + 0.5, this.parsed.widthCells * cell, y * cell + 0.5);
      }
    }

    if (this.parsed.groundDetail && this.art.isLoaded(GROUND_DETAIL_TILESET.key)) {
      const map = this.make.tilemap({
        tileWidth: cell,
        tileHeight: cell,
        width: this.parsed.widthCells,
        height: this.parsed.heightCells
      });
      const tileset = map.addTilesetImage('ground_detail', GROUND_DETAIL_TILESET.key);
      if (tileset) {
        map
          .createBlankLayer(GROUND_DETAIL_TILESET.tiledLayer, tileset, 0, 0)
          ?.putTilesAt(this.parsed.groundDetail, 0, 0)
          .setDepth(DEPTH.groundDetail);
      }
    }
  }

  /**
   * Statisches Gras/Erde/Stein-Prüffeld rund um den Spawn für den Gameplay-QA-Modus (v6).
   * Wird einmalig gezeichnet und bei Bedarf sichtbar geschaltet (keine pro-Frame-Redraws).
   */
  private createGameplayTestSurface(): void {
    const startX = 240;
    const startY = 352;
    const patchW = 96;
    const patchH = 96;

    const g = this.add.graphics();

    const patches: ReadonlyArray<{
      label: string;
      base: number;
      dark: number;
      mid: number;
      light: number;
      mode: 'grass' | 'soil' | 'stone';
    }> = [
      { label: 'GRAS', base: 0x366137, dark: 0x264a32, mid: 0x4f7a3b, light: 0x719447, mode: 'grass' },
      { label: 'ERDE', base: 0x56392a, dark: 0x3b2820, mid: 0x755235, light: 0x987046, mode: 'soil' },
      { label: 'STEIN', base: 0x575e62, dark: 0x34393f, mid: 0x828882, light: 0xb0b2a4, mode: 'stone' }
    ];

    const labels: Phaser.GameObjects.Text[] = [];
    patches.forEach((p, idx) => {
      const px = startX + idx * patchW;
      g.fillStyle(p.base, 1);
      g.fillRect(px, startY, patchW, patchH);

      if (p.mode === 'stone') {
        // Flache Garten-Steinplatten mit 16-px-Fugen
        g.lineStyle(1, p.dark, 0.75);
        for (let row = 0; row < patchH; row += 16) {
          const offset = (row / 16) % 2 === 0 ? 0 : 8;
          g.lineBetween(px, startY + row + 0.5, px + patchW, startY + row + 0.5);
          for (let col = offset; col < patchW; col += 16) {
            g.lineBetween(px + col + 0.5, startY + row, px + col + 0.5, startY + Math.min(patchH, row + 16));
          }
          for (let col = offset; col < patchW - 2; col += 16) {
            const hlW = Math.min(10, patchW - col - 3);
            if (hlW > 0) {
              g.fillStyle(p.light, 0.55);
              g.fillRect(px + col + 2, startY + row + 2, hlW, 1);
            }
            const innerW = Math.min(6, patchW - col - 4);
            if (innerW > 0) {
              g.fillStyle(p.mid, 0.5);
              g.fillRect(px + col + 3, startY + row + 5, innerW, 4);
            }
          }
        }
      } else {
        for (let ry = 4; ry < patchH - 4; ry += 8) {
          for (let rx = 4; rx < patchW - 4; rx += 8) {
            const hash = (rx * 17 + ry * 31 + idx * 13) % 7;
            if (hash < 2) {
              g.fillStyle(p.dark, 0.8);
              g.fillRect(px + rx, startY + ry, p.mode === 'grass' ? 1 : 2, p.mode === 'grass' ? 3 : 2);
            } else if (hash < 5) {
              g.fillStyle(p.mid, 0.85);
              g.fillRect(px + rx + 1, startY + ry, p.mode === 'grass' ? 1 : 2, p.mode === 'grass' ? 2 : 1);
            } else {
              g.fillStyle(p.light, 0.75);
              g.fillRect(px + rx, startY + ry + 1, 1, 2);
            }
          }
        }
      }

      // 16-px-Referenzmarkierung zur Schrittweitenprüfung
      g.lineStyle(1, 0x0c1317, 0.22);
      for (let gx = 16; gx < patchW; gx += 16) {
        g.lineBetween(px + gx + 0.5, startY, px + gx + 0.5, startY + patchH);
      }
      g.lineStyle(1, p.light, 0.8);
      g.strokeRect(px + 0.5, startY + 0.5, patchW - 1, patchH - 1);

      const badge = this.add
        .text(px + 4, startY + 3, p.label, {
          ...GREYBOX_FONT,
          fontSize: '8px',
          backgroundColor: '#11171ad9'
        })
        .setOrigin(0, 0);
      labels.push(badge);
    });

    this.qaSurfaceContainer = this.add.container(0, 0, [g, ...labels]);
    this.qaSurfaceContainer.setDepth(DEPTH.groundOverlay + 5);
    this.qaSurfaceContainer.setVisible(false);
  }

  private createProps(): void {
    const labelled = new Set<string>();

    for (const placed of this.parsed.props) {
      const spec = getPropSpec(placed.assetId);
      if (!spec || spec.role === 'shadow') continue;

      const tone: VisualSpec['tone'] =
        spec.role === 'shelter' ? 'shelter' : spec.role === 'decor' ? 'decor' : 'obstacle';
      const visual = new AnchoredVisual(
        this,
        {
          label: spec.id,
          frame: spec.frame,
          anchor: spec.anchor,
          footprint: spec.footprint,
          occlusionZone: spec.occlusionZone,
          tone,
          showLabel: !labelled.has(spec.id)
        },
        this.art.hasPropFrame(spec.id) ? { texture: PROPS_ATLAS.key, frame: spec.id } : null,
        placed.x,
        placed.y
      ).setFlipX(placed.flipX);
      labelled.add(spec.id);

      if (spec.shadowFrame) this.addShadow(spec.shadowFrame, placed.x, placed.y, placed.flipX);
      if (spec.footprint) {
        this.colliders.push(toWorldRect(placed.x, placed.y, spec.footprint, placed.flipX));
      }
      if (spec.role !== 'decor') {
        this.occluders.push({
          visual,
          canopyZone: spec.occlusionZone
            ? toWorldRect(placed.x, placed.y, spec.occlusionZone, placed.flipX)
            : null
        });
      }
    }
  }

  private createFood(): void {
    const params = new URLSearchParams(window.location.search);
    const beetleSheet = GROUND_BEETLE_SOFT_SHEET;
    const displayScale = beetleDisplayScale(params.get('beetleScale'));
    const gait = params.get('beetleGait') === 'run' ? 'run' : 'walk';
    for (const food of this.parsed.food) {
      const worm = food.type === 'earthworm';
      const sheet = worm ? EARTHWORM_SHEET : beetleSheet;
      const visual = this.createSheetVisual(sheet, worm ? 'Regenwurm' : 'Laufkäfer', 'creature', food.x, food.y);
      const shadow = this.addShadow(sheet.shadowFrame, food.x, food.y, false);
      if (!worm) visual.setWorldScale(displayScale);
      if (!worm && visual.getSprite()) {
        const beetle = new ReferenceBeetle(visual, shadow, sheet, food.x, food.y, gait);
        beetle.advance(0);
        this.beetles.push(beetle);
      } else if (worm) {
        visual.getSprite()?.play('idle_e');
      }
    }
  }

  private buildForagingTestGarden(): void {
    const b = FORAGING_GARDEN_BOUNDS;
    const bg = this.add.graphics().setDepth(DEPTH.groundBase);

    // Dichtes Gebüschgrün außerhalb des Testbereichs
    bg.fillStyle(0x1b362c, 1);
    bg.fillRect(0, 0, this.parsed.widthCells * this.parsed.cellSize, this.parsed.heightCells * this.parsed.cellSize);

    // Grasfläche des Testgartens (feste Garten-Palette)
    bg.fillStyle(0x366137, 1);
    bg.fillRect(b.x, b.y, b.width, b.height);
    for (let y = b.y + 6; y < b.y + b.height - 6; y += 10) {
      for (let x = b.x + 6; x < b.x + b.width - 6; x += 12) {
        const h = (x * 13 + y * 29) % 11;
        if (h < 3) {
          bg.fillStyle(0x264a32, 0.85);
          bg.fillRect(x, y, 1, 3);
        } else if (h < 7) {
          bg.fillStyle(0x4f7a3b, 0.85);
          bg.fillRect(x + 1, y, 1, 2);
        } else if (h === 7) {
          bg.fillStyle(0x719447, 0.7);
          bg.fillRect(x, y + 1, 1, 2);
        }
      }
    }

    // Kleiner Trittstein-/Kiespfad am Startpunkt (für Kontrastprüfung auf Stein)
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const sx = 358 + col * 18 + (row % 2) * 4;
        const sy = 312 + row * 16;
        bg.fillStyle(0x34393f, 0.85);
        bg.fillRect(sx, sy, 14, 12);
        bg.fillStyle(0x575e62, 1);
        bg.fillRect(sx + 1, sy + 1, 12, 10);
        bg.fillStyle(0x828882, 0.85);
        bg.fillRect(sx + 2, sy + 2, 8, 2);
      }
    }

    // Begrenzte Gartenhecke mit festen Kollidern auf allen vier Seiten
    const hedgeFrames = [
      PROP_FRAMES.HEDGE_FRONT_0,
      PROP_FRAMES.HEDGE_FRONT_1,
      PROP_FRAMES.HEDGE_FRONT_2
    ];
    for (let hx = b.x + 16; hx < b.x + b.width; hx += 32) {
      const f = hedgeFrames[Math.floor(hx / 32) % 3] ?? PROP_FRAMES.HEDGE_FRONT_0;
      this.add.image(hx, b.y + 18, ATLAS_KEYS.PROPS, f).setOrigin(0.5, 0.9).setDepth(b.y + 18);
      this.add
        .image(hx, b.y + b.height + 12, ATLAS_KEYS.PROPS, f)
        .setOrigin(0.5, 0.9)
        .setDepth(b.y + b.height + 12);
    }
    for (let hy = b.y + 32; hy < b.y + b.height - 8; hy += 28) {
      const f = hedgeFrames[Math.floor(hy / 28) % 3] ?? PROP_FRAMES.HEDGE_FRONT_1;
      this.add.image(b.x + 4, hy, ATLAS_KEYS.PROPS, f).setOrigin(0.5, 0.9).setDepth(hy);
      this.add.image(b.x + b.width - 4, hy, ATLAS_KEYS.PROPS, f).setOrigin(0.5, 0.9).setDepth(hy);
    }
    this.colliders.push(
      { x: b.x, y: b.y, width: b.width, height: 18 },
      { x: b.x, y: b.y + b.height - 6, width: b.width, height: 16 },
      { x: b.x - 6, y: b.y, width: 18, height: b.height },
      { x: b.x + b.width - 12, y: b.y, width: 18, height: b.height }
    );

    // 3 reproduzierbare Nahrungsverstecke, Mikrohabitate & Beutetier-Visuals (v7.1)
    for (const src of this.scentSystem.getSources()) {
      if (src.hideoutType === 'deadwood') {
        this.colliders.push({ x: src.x - 16, y: src.y - 16, width: 32, height: 10 });
      }
    }
    this.foragingHabitat = new ForagingHabitatRenderer(
      this,
      this.scentSystem.getSources(),
      DEPTH.groundDetail
    );

    this.forageProximityGraphics = this.add.graphics().setDepth(DEPTH.debug - 10);
  }

  private queueExternalSheet(sheet: SpriteSheetSpec): void {
    const [pngUrl, jsonUrl] = resolveAsepriteFiles(sheet.files);
    if (pngUrl && jsonUrl && !this.textures.exists(sheet.key)) {
      this.load.aseprite(sheet.key, pngUrl, jsonUrl);
    }
  }

  private recordForageTransition(
    sourceId: string,
    hideoutType: HideoutType,
    from: ForageDiscoveryStatus,
    to: ForageDiscoveryStatus,
    reason: string
  ): void {
    this.forageTransitions.push({
      sourceId,
      hideoutType,
      from,
      to,
      timeSec: Number(this.forageClockSec.toFixed(2)),
      reason
    });
    if (this.forageTransitions.length > 8) {
      this.forageTransitions.shift();
    }
  }

  private showDiscoveredBanner(src: HiddenFoodSourceDef): void {
    this.bannerText = `${src.foodLabel} entdeckt! ${src.bioNote}`;
    this.bannerTone = 'bio';
    this.bannerRemainingSeconds = 7.0;
    this.showedIntroBanner = false;
  }

  private finishCollectSource(src: HiddenFoodSourceDef): boolean {
    this.foragingHabitat?.markCollected(src.id);
    this.scentFeedback.emitCollectBurst(src.x, src.y);
    this.recordForageTransition(src.id, src.hideoutType, 'discovered', 'collected', 'Aufnahme');
    const prog = this.scentSystem.getProgress();
    if (prog.collected >= prog.total) {
      this.bannerText =
        'Alle 3 Nahrungsquellen im Testgarten entdeckt! Drücke R für einen neuen Durchgang.';
      this.bannerTone = 'done';
      this.bannerRemainingSeconds = 12.0;
    }
    return true;
  }

  private beginForagingSequence(
    source: HiddenFoodSourceDef,
    footX: number,
    footY: number,
    ignoreDistance: boolean
  ): boolean {
    const prevStatus = this.scentSystem.getStatus(source.id);
    const started = this.scentSystem.beginInvestigation(source.id, footX, footY, {
      ignoreDistance
    });
    if (!started) return false;

    this.qaFrameSubject = 'forage';
    const seqSnap = this.foragingController.start(started, footX, footY, this.facing8);
    if (!seqSnap) {
      this.scentSystem.cancelInvestigation(started.id);
      return false;
    }

    this.facing8 = seqSnap.facing8;
    this.facing = direction8To4(seqSnap.facing8);
    (this.playerBody.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.recordForageTransition(
      started.id,
      started.hideoutType,
      prevStatus,
      'investigating',
      'Untersuchung gestartet'
    );
    this.applySequenceTick(seqSnap, false, false, [], footX, footY);
    return true;
  }

  private abortActiveForaging(reason: string): void {
    const interrupted = this.foragingController.interrupt();
    if (interrupted.wasActive && interrupted.sourceId && !interrupted.wasRevealed) {
      const canceled = this.scentSystem.cancelInvestigation(interrupted.sourceId);
      const src = this.scentSystem.getSources().find((s) => s.id === interrupted.sourceId);
      if (canceled && src) {
        this.recordForageTransition(
          src.id,
          src.hideoutType,
          'investigating',
          this.scentSystem.getStatus(src.id),
          reason
        );
      }
      this.foragingHabitat?.resetSource(interrupted.sourceId);
    }
    this.behavior.endForageToIdle(this.facing8);
    this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
  }

  private applySequenceTick(
    seqSnap: ForagingSequenceSnapshot,
    justRevealed: boolean,
    justCompleted: boolean,
    triggeredFx: readonly ForageFxCueDef[],
    footX: number,
    footY: number
  ): void {
    const [dx, dy] = DIRECTION8_UNIT_VECTORS[seqSnap.facing8];
    const snout = getSnoutWorldPoint(footX, footY, seqSnap.facing8);
    const src = this.scentSystem.getSources().find((s) => s.id === seqSnap.sourceId);

    if (src) {
      for (const fx of triggeredFx) {
        this.scentFeedback.emitForageMicroEffect(
          fx.kind === 'reveal_pop' ? src.x : snout.x,
          fx.kind === 'reveal_pop' ? src.y : snout.y,
          src.hideoutType,
          fx.kind,
          dx,
          dy,
          fx.intensity ?? 1
        );
      }
      if (justRevealed) {
        const discovered = this.scentSystem.revealInvestigation(src.id);
        if (discovered) {
          this.recordForageTransition(
            discovered.id,
            discovered.hideoutType,
            'investigating',
            'discovered',
            'Reveal'
          );
          this.showDiscoveredBanner(discovered);
        }
      }
      this.foragingHabitat?.applySequenceVisual(src.id, seqSnap, footX, footY);
    }

    if (justCompleted) {
      this.behavior.endForageToIdle(seqSnap.facing8);
    } else {
      this.behavior.applyForagePose({
        clip: seqSnap.clip,
        frameIndex: seqSnap.frameIndex,
        frameCount: seqSnap.frameCount,
        clipPhase: seqSnap.progress,
        facing8: seqSnap.facing8
      });
    }
    this.facing8 = seqSnap.facing8;
    this.facing = direction8To4(seqSnap.facing8);
    this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
  }

  private showForagingIntroBanner(): void {
    this.bannerText = FORAGE_INTRO_TEXT;
    this.bannerTone = 'hint';
    this.bannerRemainingSeconds = 8.5;
    this.showedIntroBanner = true;
  }

  private updateForageProximityHighlight(target: ForageInteractionTarget | null): void {
    const g = this.forageProximityGraphics;
    if (!g) return;
    if (!target) {
      if (this.hadProximityTarget) {
        g.clear();
        this.hadProximityTarget = false;
      }
      return;
    }

    this.hadProximityTarget = true;
    g.clear();
    const x = target.source.x;
    const y = target.source.y;
    const rx = 18;
    const ry = 12;
    const color = target.kind === 'collect' ? 0xf1cc6b : 0xa9d09c;
    g.lineStyle(1, color, 0.88);
    // Kleine pixel-saubere Ecken um das nahe Versteck
    g.lineBetween(x - rx, y - ry, x - rx + 5, y - ry);
    g.lineBetween(x - rx, y - ry, x - rx, y - ry + 4);
    g.lineBetween(x + rx - 5, y - ry, x + rx, y - ry);
    g.lineBetween(x + rx, y - ry, x + rx, y - ry + 4);
    g.lineBetween(x - rx, y + ry, x - rx + 5, y + ry);
    g.lineBetween(x - rx, y + ry - 4, x - rx, y + ry);
    g.lineBetween(x + rx - 5, y + ry, x + rx, y + ry);
    g.lineBetween(x + rx, y + ry - 4, x + rx, y + ry);
  }

  private createPlayer(x: number, y: number): void {
    const sheet = this.activePlayerSheet;
    const fp = sheet.footprint;
    this.lastPlayerFootX = x;
    this.lastPlayerFootY = y;

    this.playerBody = this.add.zone(x + fp.x + fp.width / 2, y + fp.y + fp.height / 2, fp.width, fp.height);
    this.physics.add.existing(this.playerBody);
    (this.playerBody.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

    this.playerVisual = this.createSheetVisual(sheet, 'Igel', 'player', x, y);
    this.playerShadow = this.addShadow(sheet.shadowFrame, x, y, false);

    const sprite = this.playerVisual.getSprite();
    if (sprite) {
      this.behavior.setAnimationDurations(readSheetClipDurations(sprite, sheet));
      this.syncPlayerSpriteFromSnapshot(this.behavior.getSnapshot());
      // Silhouette: zeigt den Igel gedämpft, wenn Hecke/Baum/Haufen ihn verdecken
      this.playerSilhouette = this.add
        .sprite(x, y, sheet.key)
        .setTint(0xcfe0f2)
        .setTintMode(Phaser.TintModes.FILL)
        .setAlpha(0.38)
        .setDepth(DEPTH.silhouette)
        .setVisible(false);
      this.syncSilhouette(sprite, sprite.flipX);
    }
  }

  private createSheetVisual(
    sheet: SpriteSheetSpec,
    label: string,
    tone: VisualSpec['tone'],
    x: number,
    y: number
  ): AnchoredVisual {
    const loaded = this.art.isLoaded(sheet.key) || this.textures.exists(sheet.key);
    const visual = new AnchoredVisual(
      this,
      sheetSpec(sheet, label, tone),
      loaded ? { texture: sheet.key, animated: true } : null,
      x,
      y
    );
    const sprite = visual.getSprite();
    if (sprite) {
      sprite.anims.createFromAseprite(sheet.key);
      if (label === 'Igel') {
        for (const extra of [HEDGEHOG_FORAGE_SHEET, HEDGEHOG_CURL_SHEET, HEDGEHOG_REACTION_SHEET, HEDGEHOG_CLIMB_SHEET, HEDGEHOG_WATER_SHEET]) {
          if (this.textures.exists(extra.key)) sprite.anims.createFromAseprite(extra.key);
        }
      }
      for (const tag of loopingAsepriteTags(sheet)) {
        const anim = sprite.anims.get(tag);
        if (anim) anim.repeat = -1;
      }
    }
    return visual;
  }

  private addShadow(frame: string, x: number, y: number, flip: boolean): AnchoredVisual | null {
    const spec = getPropSpec(frame);
    if (!spec || !this.art.hasPropFrame(frame)) return null;
    const shadow = new AnchoredVisual(
      this,
      { label: frame, frame: spec.frame, anchor: spec.anchor, footprint: null, tone: 'decor' },
      { texture: PROPS_ATLAS.key, frame },
      x + SHADOW_OFFSET.x,
      y + SHADOW_OFFSET.y
    ).setFlipX(flip);
    shadow.object.setDepth(DEPTH.shadows);
    return shadow;
  }

  private getPlayerAnchor(): { x: number; y: number } {
    const fp = this.activePlayerSheet.footprint;
    const position = this.barrierGarden || this.waterGarden || this.predatorGarden
      ? (this.playerBody.body as Phaser.Physics.Arcade.Body).center
      : this.playerBody;
    return { x: position.x - fp.x - fp.width / 2, y: position.y - fp.y - fp.height / 2 };
  }

  private syncPlayerSpriteFromSnapshot(snap: HedgehogBehaviorSnapshot): void {
    const sprite = this.playerVisual.getSprite();
    if (!sprite) {
      const [dx, dy] = DIR8_VECTORS[snap.visualFacing8];
      this.playerVisual.setFacingVector(dx, dy);
      return;
    }

    const forageSheet = this.textures.exists(HEDGEHOG_FORAGE_SHEET.key)
      ? HEDGEHOG_FORAGE_SHEET
      : null;
    const { flipX } = applyBehaviorFrameToSprite(
      sprite,
      this.activePlayerSheet,
      snap,
      forageSheet
    );
    this.playerVisual.setFlipX(flipX);
    this.syncSilhouette(sprite, flipX);
  }

  private drawCurlComparison(canvases: HTMLCanvasElement[], facing: Direction8): void {
    const sprite = this.playerVisual.getSprite();
    if (!sprite) return;
    const poses = [['idle', 0], ['curl_in', 3], ['curled_idle', 0]] as const;
    poses.forEach(([clip, index], i) => {
      const sheet = i === 0 ? this.activePlayerSheet : HEDGEHOG_CURL_SHEET;
      const { tag, flipX } = resolveDirectionalTag(clip, facing, sheet.mirrorWestFromEast);
      const frame = sprite.anims.get(tag)?.frames[index]?.frame;
      const ctx = canvases[i]?.getContext('2d');
      if (!ctx || !frame) return;
      ctx.save();
      ctx.clearRect(0, 0, 48, 48);
      if (flipX) { ctx.translate(48, 0); ctx.scale(-1, 1); }
      ctx.drawImage(frame.source.image as CanvasImageSource,
        frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, 48, 48);
      ctx.restore();
    });
  }

  private syncSilhouette(sprite: Phaser.GameObjects.Sprite, flipX: boolean): void {
    if (this.playerSilhouette) {
      this.playerSilhouette
        .setTexture(sprite.texture.key, sprite.frame.name)
        .setFlipX(flipX)
        .setOrigin(sprite.originX, sprite.originY)
        .setScale(sprite.scaleX, sprite.scaleY)
        .setPosition(sprite.x, sprite.y);
    }
  }

  private updateOcclusion(footX: number, footY: number): void {
    const playerRect = this.playerVisual.getWorldFrameRect();
    Phaser.Geom.Rectangle.Inflate(playerRect, -8, -8);
    let occluded = false;

    for (const occ of this.occluders) {
      if (occ.canopyZone) {
        const inside =
          footX >= occ.canopyZone.x &&
          footX <= occ.canopyZone.x + occ.canopyZone.width &&
          footY >= occ.canopyZone.y &&
          footY <= occ.canopyZone.y + occ.canopyZone.height;
        const target = inside ? 0.55 : 1;
        const current = occ.visual.object.alpha;
        occ.visual.setAlpha(current + (target - current) * 0.2);
      }
      if (
        occ.visual.object.depth > this.playerVisual.object.depth &&
        Phaser.Geom.Rectangle.Overlaps(occ.visual.getWorldFrameRect(), playerRect)
      ) {
        occluded = true;
      }
    }
    this.playerSilhouette?.setVisible(occluded);
  }

  private resolveLighting(): LightingState {
    const preset = LIGHTING_PRESETS[this.lightingIndex] ?? LIGHTING_PRESETS[0]!;
    if (preset.minutes === null) return NEUTRAL_LIGHTING;
    this.timeSystem.setElapsedSimulatedMinutes(preset.minutes);
    return this.timeSystem.getLightingState();
  }

  // -------------------------------------------------------------------------------------------

  private createOverlay(): void {
    const margin = 8;
    const { baseWidth, baseHeight } = GAME_CONFIG.display;
    const { x, y } = fixedScreenOffset(this.cameras.main);
    this.statusText = this.add
      .text(x + margin, y + margin, '', { ...GREYBOX_FONT, backgroundColor: '#11171ae6', padding: { x: 4, y: 3 } })
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay);
    this.hintText = this.add
      .text(x + margin, y + baseHeight - margin, '', {
        ...GREYBOX_FONT,
        backgroundColor: '#11171ae6',
        padding: { x: 4, y: 3 }
      })
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay);

    const qaBtn = this.add
      .text(x + baseWidth - margin, y + margin, 'QA-Viewer (Q)', {
        ...GREYBOX_FONT,
        backgroundColor: '#253d30e6',
        color: '#f4ecd2',
        padding: { x: 6, y: 4 }
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true });
    qaBtn.on('pointerdown', () => this.qaViewer.toggle());

    this.gameplayQaBtn = this.add
      .text(x + baseWidth - margin - 88, y + margin, 'Gameplay-QA (G)', {
        ...GREYBOX_FONT,
        backgroundColor: '#253d30e6',
        color: '#f4ecd2',
        padding: { x: 6, y: 4 }
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true });
    this.gameplayQaBtn.on('pointerdown', () => this.setGameplayQaMode(!this.gameplayQaMode));

    this.refreshOverlay();
  }

  private refreshOverlay(): void {
    if (!this.statusText || !this.hintText) return;
    const statuses = this.art.getStatuses();
    const loaded = statuses.filter((s) => s.state === 'loaded').length;
    const requiredMissing = statuses.filter(
      (s) => s.state !== 'loaded' && s.pkg.priority === 'required'
    ).length;

    const lines = [
      this.gameplayQaMode
        ? 'REFERENZSZENE · Gameplay-QA v7.2 aktiv'
        : 'REFERENZSZENE · Art-Pipeline v1',
      requiredMissing > 0
        ? `Assets ${loaded}/${statuses.length} · GREYBOX – keine finale Grafik`
        : `Assets ${loaded}/${statuses.length} · alle Pflicht-Assets geladen`
    ];
    const issues = this.art.getIssues();
    if (issues.length > 0) {
      lines.push(`! ${issues.length} Asset-Hinweise (siehe Konsole)`);
    }
    if (this.debugEnabled) {
      for (const issue of issues.slice(0, 6)) lines.push(`  ${issue}`);
      for (const s of statuses) {
        const mark = s.state === 'loaded' ? '[x]' : '[ ]';
        lines.push(`${mark} ${s.pkg.label}${s.pkg.priority === 'optional' ? ' (optional)' : ''}`);
      }
    }
    this.statusText.setText(lines.join('\n'));
    this.gameplayQaBtn?.setStyle({
      backgroundColor: this.gameplayQaMode ? '#467355e6' : '#253d30e6'
    });

    const preset = LIGHTING_PRESETS[this.lightingIndex] ?? LIGHTING_PRESETS[0]!;
    this.hintText.setText(
      `WASD bewegen · E schnüffeln · G Gameplay-QA · Q QA-Viewer · L Licht: ${preset.label} · F3 Details`
    );
  }

  private renderDebug(): void {
    this.debugGraphics.clear();
    const showAnchor = this.gameplayQaMode && this.showAnchorOverlay;
    const showScent = this.showScentDebug;
    const showHearing = this.gameplayQaMode && this.showHearingDebug;
    if (!this.debugEnabled && !showAnchor && !showScent && !showHearing) return;
    if (showHearing) drawHearingDiagnostics(this.debugGraphics, this.hearingReadings, this.showHearingRanges);
    if (!this.debugEnabled && !showAnchor && !showScent) return;

    if (this.debugEnabled) {
      this.debugGraphics.lineStyle(1, 0xff6b6b, 0.9);
      for (const r of this.colliders) this.debugGraphics.strokeRect(r.x, r.y, r.width, r.height);

      this.debugGraphics.lineStyle(1, 0x8fd3ff, 0.7);
      for (const occ of this.occluders) {
        const z = occ.canopyZone;
        if (z) this.debugGraphics.strokeRect(z.x, z.y, z.width, z.height);
      }
    }

    const body = this.playerBody.body as Phaser.Physics.Arcade.Body;
    const foot = this.getPlayerAnchor();

    if (showScent) {
      this.renderScentDiagnostics(foot.x, foot.y);
    }

    if (showAnchor) {
      const sheet = this.activePlayerSheet;
      // 48x48 Sprite-Rahmen
      this.debugGraphics.lineStyle(1, 0xf6e7c1, 0.55);
      this.debugGraphics.strokeRect(
        foot.x - sheet.anchor.x + 0.5,
        foot.y - sheet.anchor.y + 0.5,
        sheet.frame.width - 1,
        sheet.frame.height - 1
      );
      // Bodenkontakt-Linie y=40 innerhalb des Sprites (footY + 6)
      const groundWorldY = Math.round(foot.y + (HEDGEHOG_GROUND_LINE_Y - sheet.anchor.y)) + 0.5;
      this.debugGraphics.lineStyle(1, 0x5ce1ff, 0.9);
      this.debugGraphics.lineBetween(foot.x - 16, groundWorldY, foot.x + 16, groundWorldY);
      // Schrittmarken (Halbschritte aus streckenbasiertem Walk)
      if (this.showStepMarkers) {
        this.debugGraphics.fillStyle(0xf2d272, 0.92);
        for (const m of this.stepMarkers) {
          const markY = Math.round(m.y + (HEDGEHOG_GROUND_LINE_Y - sheet.anchor.y));
          this.debugGraphics.fillRect(Math.round(m.x) - 1, markY - 1, 2, 2);
        }
      }
      const seqSnap = this.foragingController.getSnapshot();
      if (seqSnap.active) {
        const snout = getSnoutWorldPoint(foot.x, foot.y, seqSnap.facing8);
        this.debugGraphics.lineStyle(1, seqSnap.revealed ? 0xf0ca6d : 0x73bd60, 0.95);
        this.debugGraphics.strokeCircle(snout.x, snout.y, seqSnap.revealed ? 5 : 4);
      }
    }

    this.debugGraphics.lineStyle(1, 0x5ce1ff, 1);
    this.debugGraphics.strokeRect(body.x, body.y, body.width, body.height);
    this.debugGraphics.fillStyle(0xffffff, 1);
    this.debugGraphics.fillRect(Math.round(foot.x) - 2, Math.round(foot.y), 5, 1);
    this.debugGraphics.fillRect(Math.round(foot.x), Math.round(foot.y) - 2, 1, 5);
  }

  private renderScentDiagnostics(footX: number, footY: number): void {
    const facing8 = this.behavior.getSnapshot().visualFacing8;
    const evals = this.scentSystem.evaluateAll(footX, footY, facing8);

    // Blickrichtungsvektor am Igel
    const [fx, fy] = DIRECTION8_UNIT_VECTORS[facing8];
    this.debugGraphics.lineStyle(1.5, 0xffe7a3, 0.95);
    this.debugGraphics.lineBetween(footX, footY, footX + fx * 26, footY + fy * 26);

    for (const ev of evals) {
      const col =
        ev.status === 'hidden'
          ? 0x9aa89f
          : ev.status === 'localized'
            ? 0xf2d272
            : ev.status === 'discovered'
              ? 0x73bd60
              : 0x55645b;

      // äußerer Erkennungsradius (120px), deutlicher Bereich (70px), präzise (30px), Versteck-Nahbereich
      this.debugGraphics.lineStyle(1, col, ev.status === 'collected' ? 0.25 : 0.45);
      this.debugGraphics.strokeCircle(ev.x, ev.y, ev.detectionRadius);
      this.debugGraphics.lineStyle(1, col, 0.28);
      this.debugGraphics.strokeCircle(ev.x, ev.y, ev.detectionRadius * (70 / 120));
      this.debugGraphics.strokeCircle(ev.x, ev.y, ev.detectionRadius * (30 / 120));
      this.debugGraphics.lineStyle(1, 0x8fd3ff, 0.7);
      this.debugGraphics.strokeCircle(ev.x, ev.y, ev.inspectRadius);

      this.debugGraphics.fillStyle(col, 0.95);
      this.debugGraphics.fillRect(ev.x - 2, ev.y - 2, 4, 4);

      if (ev.band !== 'none' && ev.status !== 'collected') {
        this.debugGraphics.lineStyle(1, 0xffcf7a, 0.45 + ev.signalStrength * 0.45);
        this.debugGraphics.lineBetween(footX, footY, ev.x, ev.y);
      }
    }

    for (const cue of this.scentSystem.getActiveCues()) {
      this.debugGraphics.lineStyle(1, 0xff9ff3, 0.9);
      this.debugGraphics.strokeCircle(cue.originX, cue.originY, 4);
      this.debugGraphics.lineBetween(cue.originX, cue.originY, cue.originX + cue.dirX * 18, cue.originY + cue.dirY * 18);
    }
  }
}
