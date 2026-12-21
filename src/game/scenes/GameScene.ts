import { barrier, GroundPaint, loadWorldData, readWorld } from '../editor/Landscape';
import { drawPlacement, Encounters, label as encounterLabel, memoryStory, moods, sheets, type ConversationLogEntry, type Line, type Placement, type Story } from '../editor/Encounters';
import { isSelfSound, worldToViewport, type BubbleAnchor, type BubbleBounds } from '../story/ComicBubble';
import { Pickups } from '../editor/Pickups';
import { footprint, portrait } from '../editor/Portraits';
import { framePicture } from '../art/framePicture';
import { Gates } from '../editor/Gates';
import { Lakes, TREAT_BREATH_S, TREAT_GRAMS } from '../editor/Lakes';
import { decorateWalls, lakeBody } from '../editor/Landscape';
import type { WorldEditor } from '../editor/WorldEditor';
import { Scenery } from '../world/GardenCulling';
import { landscapeAt, wading } from '../config/valleyHabitats';
import { wx } from '../config/worldLayout';
import { chapterScene, chapterTitles } from '../systems/AutumnChapters';
import { getNarrationMode, lineRecording } from '../systems/Narration';
import { owlPerch } from '../config/owlOak';
import { activeRainPuddles, puddleDrunkFlag, RAIN_PUDDLE, type RainPuddle } from '../systems/RainPuddles';
import { DOG_CURL_ENCOUNTER } from '../systems/DogCurlEncounter';
import { isTouchGameplayEnvironment, thumbSpace } from '../input/touchDevice';
import { renderResolution } from '../config/renderResolution';
import {
  advanceTutorialMask,
  evaluateFirstGardenTutorial,
  TUTORIAL_FLAGS
} from '../systems/FirstGardenTutorial';
import { LIVED_FLAGS, nameComments, names, nightThought } from '../systems/TrailMemories';
import { HEDGEHOG_OPT_SHEET } from '../art/artManifest';
import { stories, winterMinimum } from '../systems/GardenStories';
import { GARDEN_POND, TERRACE_POND } from '../config/waterGarden';
import {
  PondSwimChallenge,
  TERRACE_POND_TREATS
} from '../systems/PondSwimChallenge';
import type { EncounterHud } from '../systems/NightCrossing';
import { MOWER_CLEAR } from '../systems/MowerBoss';
import { AutumnJourney, NEST_STAGE, plantJourney } from '../systems/AutumnJourney';
import { journeyNotes, ObservationTracker } from '../systems/StoryObservations';
import * as Phaser from 'phaser';
import { ForagingHabitatRenderer } from '../art/ForagingHabitatRenderer';
import { drawHearingDiagnostics, HearingFeedback } from '../art/HearingFeedback';
import { MartenChickenCoopRenderer } from '../art/MartenChickenCoopRenderer';
import { GardenGate } from '../art/GardenGate';
import { burstFlag } from '../systems/MicroEventPaketK';
import { MicroEventRenderer } from '../art/MicroEventRenderer';
import { ScentFeedbackRenderer } from '../art/ScentFeedbackRenderer';
import { GAME_CONFIG, type FoodType, type NoteId, type ShelterId, type ZoneId } from '../config/gameConfig';
import { configureLogicalCamera } from '../config/renderResolution';
import {
  getZoneAtPoint,
  type InspectableSpotDef,
  type UnsuitableShelterSpotDef,
  type WorldBarrierDef,
  type WorldDefinition,
  type WorldPoint,
  type WorldRect
} from '../config/worldData';
import { FoodItem } from '../entities/FoodItem';
import { Hedgehog } from '../entities/Hedgehog';
import { Shelter } from '../entities/Shelter';
import { formatText, getDictionary } from '../i18n';
import { InteractionMarker } from '../art/InteractionMarker';
import { MOBILE_CONTROLS } from '../config/mobileControls';
import { InputController } from '../input/InputController';
import { GameState } from '../state/GameState';
import { atOnce, bitByBit } from '../steps';
import { BarrierSystem, type BarrierContact } from '../systems/BarrierSystem';
import { ClimbController } from '../systems/ClimbController';
import { EnergySystem } from '../systems/EnergySystem';
import { FoodSystem } from '../systems/FoodSystem';
import { ForagingSequenceController } from '../systems/ForagingSequenceController';
import { isPointInsideRect } from '../systems/FoxAI';
import {
  HearingDetectionSystem,
  type HearingReading,
  type SoundSource
} from '../systems/HearingDetectionSystem';
import { MartenChickenCoopEvent } from '../systems/MartenChickenCoopEvent';
import { FOX_COOP_SCENES } from '../systems/FoxCoopStory';
import { scene as scriptScene, toLines, withoutCaptions, type Beat } from '../story/Script';
import { LINDEN_MEADOW } from '../config/journeyStretches';
import { WINTER_BEATS, actorsOf, dueWinterBeat, isWinter2, winterBeat, winterBit, type WinterActor, type WinterContext } from '../systems/WinterQuestion';
import { registerDefaultMicroEvents } from '../systems/MicroEventCatalog';
import { computePlayerMovement, DIRECTION8_UNIT_VECTORS } from '../systems/MovementSystem';
import { InteractionSelector, type InteractionAction } from '../systems/InteractionTargets';
import { SaveSystem } from '../systems/SaveSystem';
import {
  getSnoutWorldPoint,
  ScentDetectionSystem,
  type ActiveScentCue,
  type ForageInteractionTarget
} from '../systems/ScentDetectionSystem';
import { ShelterSystem } from '../systems/ShelterSystem';
import { StoryEventAudio } from '../systems/StoryEventAudio';
import {
  GardenDogHazard,
  GardenNetHazard,
  MotionLightHazard,
  RobotMowerHazard
} from '../systems/SuburbanHazards';
import { TimeSystem, type NightPhase } from '../systems/TimeSystem';
import { WaterTraversalSystem } from '../systems/WaterTraversalSystem';
import { WeatherSeasonSystem, WeatherVisualOverlay } from '../systems/WeatherSeasonSystem';
import {
  indexMicroHabitats,
  MicroEventRegistry,
  WildlifeEventManager,
  type FallenAppleObject,
  type MicroActorVisual,
  type MicroEventEvalContext,
  type MicroEventWorldBridge,
  type MicroHabitatIndex
} from '../systems/WildlifeMicroEvents';
import { WildlifeStoryEventManager } from '../systems/WildlifeStoryEvents';
import { WindSystem, WindVisualOverlay } from '../systems/WindSystem';
import { AtmosphereRenderer } from '../world/AtmosphereRenderer';
import { freshGarden } from '../world/GardenPreparation';
import { buildGardenWorld, type BuiltGardenWorld } from '../world/GardenWorldBuilder';
import { JourneyMoments } from '../systems/JourneyMoments';
import {
  GAME_EVENTS,
  SCENE_KEYS,
  type DebugAction,
  type GameSceneInitData,
  type HudSnapshot,
  type ModalAction,
  type ModalPayload,
  type ToastPayload,
  type TouchAction
} from './SceneEvents';

/** Prey further away than this from the hedgehog, in world pixels, is out of every picture and sleeps. */
const PREY_AWAKE = 1000;

/** Foliage over the hedgehog turns see-through. */
function fade(foliage: { alpha: number }, above: boolean): void {
  const alpha = above ? 0.72 : 1;
  if (foliage.alpha !== alpha) foliage.alpha = alpha;
}

export class GameScene extends Phaser.Scene {
  private worldDef!: WorldDefinition;
  private builtWorld!: BuiltGardenWorld;
  private scenery!: Scenery;
  private readonly journeyMoments = new JourneyMoments();
  private atmosphere!: AtmosphereRenderer;
  private inputController!: InputController;

  private saveSystem!: SaveSystem;
  private gameState!: GameState;
  private timeSystem!: TimeSystem;
  private energySystem!: EnergySystem;
  private foodSystem!: FoodSystem;
  private shelterSystem!: ShelterSystem;
  private windSystem!: WindSystem;
  private windOverlay!: WindVisualOverlay;
  private weatherSystem!: WeatherSeasonSystem;
  private weatherOverlay!: WeatherVisualOverlay;

  // Unified barrier/climbing, swimming & hidden-hideout foraging systems
  private barrierSystem!: BarrierSystem;
  private climbController = new ClimbController();
  private waterSystem!: WaterTraversalSystem;
  private scentSystem!: ScentDetectionSystem;
  private foragingController = new ForagingSequenceController();
  private foragingHabitat!: ForagingHabitatRenderer;
  private scentFeedback!: ScentFeedbackRenderer;

  private prevFootPos: WorldPoint = { x: 0, y: 0 };

  // Zone 3 Suburban hazards & Wildlife Story Events
  private robotMowers: RobotMowerHazard[] = [];
  private gardenDogs: GardenDogHazard[] = [];
  private motionLights: MotionLightHazard[] = [];
  private gardenNets: GardenNetHazard[] = [];
  private storyManager!: WildlifeStoryEventManager;
  private wildlifeManager!: WildlifeEventManager;
  private microHabitats!: MicroHabitatIndex;
  private microWorldBridge!: MicroEventWorldBridge;
  private coopEvent!: MartenChickenCoopEvent;
  private coopRenderer!: MartenChickenCoopRenderer;
  private microEventRenderer!: MicroEventRenderer;
  private gardenGate!: GardenGate;
  private balsamPlants: Phaser.GameObjects.Image[] = [];
  private fallenApples: FallenAppleObject[] = [];
  private consumedBonusPreyIds = new Set<string>();
  /** Tonight's rain puddles (ME-050), rebuilt when the saved per-night ids change. */
  private rainPuddleCache: { key: string; puddles: RainPuddle[] } = { key: '', puddles: [] };
  public storyAudio!: StoryEventAudio;
  private hearingSystem = new HearingDetectionSystem();
  private hearingFeedback!: HearingFeedback;
  private lastHearingReadings: HearingReading[] = [];
  private storyEggScentCues: ActiveScentCue[] = [];
  private storySoundSources = new Map<string, { source: SoundSource; ttl: number }>();
  private storyEggCueId = 9000;
  private waterBowlUsedThisNight = false;
  private gravelHintShown = false;
  private waterBlockedHintCooldown = 0;
  private pondSeconds = 0;
  private pondFromWest = true;
  private terracePondChallenge = new PondSwimChallenge();
  private terracePondFx!: Phaser.GameObjects.Graphics;
  private terracePondRipples: Array<{ x: number; y: number; age: number; color: number }> = [];
  private terracePondTime = 0;
  private netStrugglesLeft = 0;
  private isPlayerIlluminated = false;

  private journey!: AutumnJourney;
  private editor?: WorldEditor;
  private paint!: GroundPaint;
  private encounters?: Encounters;
  private pickups?: Pickups;
  private placedImages = new Map<Placement, Phaser.GameObjects.Image>();
  private winterActorSprites = new Map<WinterActor, Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>();
  private cowLandmarks: { x: number; y: number }[] = [];
  private talkBadges = new Map<Placement, Phaser.GameObjects.Graphics>();
  private conversationLog: ConversationLogEntry[] = [];
  private convCamX = 0;
  private convCamY = 0;
  private phoneViewport?: ResizeObserver;
  private reducedMotion?: MediaQueryList;
  private gates?: Gates;
  private lakes = new Lakes([]);
  private placedWalls: import('../editor/Landscape').Wall[] = [];
  private observations = new ObservationTracker();
  private heroPortrait = '';
  private coopView?: Phaser.Cameras.Scene2D.Camera;
  private watchSeconds = 0;
  private coopShot: HudSnapshot['coopShot'] = null;
  private hedgehog!: Hedgehog;
  private foodItems = new Map<string, FoodItem>();
  private shelterEntities = new Map<ShelterId, Shelter>();
  private shownPassages = new Set<string>();
  private nearBarrierContact: BarrierContact | null = null;
  private nearWaterContact: BarrierContact | null = null;
  private nearHiddenFood: ForageInteractionTarget | null = null;
  private nearbyStory?: { action: InteractionAction; prompt: string };
  private readonly interactionSelector = new InteractionSelector();
  private interactionMarker!: InteractionMarker;
  private senseVeil!: Phaser.GameObjects.Rectangle;
  private playerSpeed = 0;

  private debugGraphics!: Phaser.GameObjects.Graphics;

  private activeModalOpen = false;
  private currentZone: ZoneId = 'area_a_nest';
  private foodCollectedThisNight = 0;
  private weightAtNightStart: number = GAME_CONFIG.energy.initialWeightGrams;
  private modalLockRemaining = 0;
  private windHintShown = false;
  private announcedMilestones = new Set<number>();

  // Debug state
  private debugEnabled = false;
  private debugShowFoodMarkers = false;
  private debugShowColliders = true;
  private debugShowStoryOverlay = true;
  private debugShowMicroOverlay = true;
  private debugShowHabitatOverlay = false;
  private debugSelectedMicroIndex = 0;
  /** Comic scenes of the master script waiting for the caption: chapter openings, answers, the fox raid. */
  private sceneQueue: Beat[][] = [];
  /** Mama's lessons already remembered this session (tutorial steps). */
  private rememberedLessons = new Set<string>();
  private foxArrivalNoted = false;
  /** The first snowflake is falling at the winter nest; the winter card opens after it melts. */
  private snowfall = false;
  /** Whether a game is on. Until then there is only a garden, and nobody sees it. */
  private begun = false;
  private landscape!: { items: Placement[]; width: number; height: number };

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  public create(data?: GameSceneInitData): void {
    this.begun = false;
    if (data?.takeOver) {
      this.sys.setVisible(false);
      data.takeOver(this);
      return;
    }
    atOnce(this.plant(data?.editor !== undefined));
    this.begin(data);
  }

  /**
   * Everything that is the same for every game: the land with its houses, trees and animals. Whoever calls this may
   * pause after each step. So the garden grows behind the title screen, which goes on listening to the player.
   */
  public *plant(editing = false): Generator<void, void> {
    configureLogicalCamera(this.cameras.main);
    this.activeModalOpen = false;
    this.foodCollectedThisNight = 0;
    this.modalLockRemaining = 0;
    this.debugEnabled = false;
    this.debugShowFoodMarkers = false;
    this.debugShowColliders = true;
    this.debugShowStoryOverlay = true;
    this.debugShowMicroOverlay = true;
    this.debugShowHabitatOverlay = false;
    this.debugSelectedMicroIndex = 0;
    this.fallenApples = [];
    this.consumedBonusPreyIds.clear();
    this.hearingSystem.reset();
    this.lastHearingReadings = [];
    this.storyEggScentCues = [];
    this.storySoundSources.clear();
    this.sceneQueue = [];
    this.rememberedLessons.clear();
    this.foxArrivalNoted = false;
    this.snowfall = false;
    this.windHintShown = false;
    this.waterBowlUsedThisNight = false;
    this.gravelHintShown = false;
    this.waterBlockedHintCooldown = 0;
    this.pondSeconds = 0;
    this.terracePondChallenge.resetForNewNight();
    this.terracePondRipples = [];
    this.terracePondTime = 0;
    this.netStrugglesLeft = 0;
    this.isPlayerIlluminated = false;
    this.robotMowers = [];
    this.gardenDogs = [];
    this.motionLights = [];
    this.gardenNets = [];
    this.shownPassages.clear();
    this.nearBarrierContact = null;
    this.nearWaterContact = null;
    this.nearHiddenFood = null;
    this.foodItems.clear();
    this.shelterEntities.clear();
    this.climbController.reset();
    this.foragingController.reset();

    this.scenery = new Scenery(this);
    this.worldDef = freshGarden();
    const { items, land } = readWorld(loadWorldData(this.cache.json.get('created-world')));
    this.paint = new GroundPaint(this, land, this.worldDef);
    if (!editing) this.worldDef.barriers.push(...land.walls.map(barrier).filter((_, i) => land.walls[i]!.type !== 'gate'));
    this.placedWalls = editing ? [] : land.walls;
    // Editor lakes join the garden's water bodies, so shores, swimming and drawing all work as usual.
    const placedLakes = editing ? [] : land.lakes ?? [];
    this.worldDef.waterBodies.push(...placedLakes.map(lakeBody));
    const worldWidth = this.worldDef.tilesX * this.worldDef.tileSize;
    const worldHeight = this.worldDef.tilesY * this.worldDef.tileSize;
    const worldBounds: WorldRect = { x: 0, y: 0, width: worldWidth, height: worldHeight };

    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

    // Physical barrier & water traversal systems
    const playerFootprint: WorldRect = { x: -9, y: -6, width: 18, height: 12 };
    this.barrierSystem = new BarrierSystem(
      this.worldDef.barriers,
      playerFootprint,
      worldBounds,
      this.worldDef.solidColliders
    );
    this.waterSystem = new WaterTraversalSystem(
      playerFootprint,
      this.worldDef.waterBodies,
      worldBounds
    );

    // Build chunked terrain, props, barriers, water basins & physics colliders
    this.builtWorld = yield* this.scenery.adoptInSteps(buildGardenWorld(
      this,
      this.worldDef,
      this.barrierSystem,
      this.waterSystem.barriers.getCollisionRects()
    ));

    this.foragingHabitat = this.scenery.adopt(() =>
      new ForagingHabitatRenderer(this, this.worldDef.hiddenFoodSources, 6));
    yield;

    // Instantiate suitable shelters
    for (const def of this.worldDef.shelters) {
      const entity = new Shelter(this, def);
      this.shelterEntities.set(def.id, entity);
      yield;
    }

    // Instantiate animated v9 prey creatures
    for (const spawn of this.worldDef.foodSpawns) {
      const item = new FoodItem(this, spawn);
      this.foodItems.set(spawn.id, item);
      yield;
    }

    // Instantiate Zone 3 suburban hazards
    for (const m of this.worldDef.robotMowers) {
      this.robotMowers.push(new RobotMowerHazard(this, m));
    }
    for (const d of this.worldDef.gardenDogs) {
      this.gardenDogs.push(new GardenDogHazard(this, d));
    }
    for (const l of this.worldDef.motionLights) {
      this.motionLights.push(new MotionLightHazard(this, l));
    }
    for (const n of this.worldDef.gardenNets) {
      this.gardenNets.push(new GardenNetHazard(this, n));
    }
    yield;

    this.microHabitats = yield* indexMicroHabitats(this.worldDef);
    this.coopRenderer = new MartenChickenCoopRenderer(this, this.worldDef.martenCoopEvent, 'fox');
    this.gardenGate = new GardenGate(this, this.builtWorld.solidGroup);
    this.lakes = new Lakes(placedLakes, this);
    decorateWalls(this, this.placedWalls);
    this.balsamPlants = this.scenery.adopt(() => this.microHabitats.balsam.map(plant =>
      this.add.image(plant.x, plant.y, 'balsam').setName(plant.id).setOrigin(0.5, 1).setDepth(plant.y)));
    yield;
    this.journey = new AutumnJourney(this, yield* plantJourney(this, this.scenery));
    yield;
    const { spawnX, spawnY } = this.worldDef.shelters[0]!;
    this.hedgehog = new Hedgehog(this, spawnX, spawnY);
    this.heroPortrait = framePicture(this.textures, HEDGEHOG_OPT_SHEET.key, 24);
    yield;
    this.winterActorSprites.clear();
    this.encounters = undefined;
    this.landscape = { items, width: worldWidth, height: worldHeight };
    if (editing) return;
    this.drawWinterActors();
    this.game.events.on(GAME_EVENTS.LATE_ART, this.drawWinterActors, this);
    // Multi-layer atmosphere, wind ribbons & weather particles
    this.atmosphere = new AtmosphereRenderer(this, spawnX, spawnY, this.worldDef.lightSources);
    this.windOverlay = new WindVisualOverlay(this, worldWidth, worldHeight);
    this.weatherOverlay = new WeatherVisualOverlay(this, worldWidth, worldHeight);
    // Above the garden, below the scent and sound cues.
    this.senseVeil = this.add.rectangle(0, 0, 720, 420, 0x0a1418).setDepth(2090).setAlpha(0).setVisible(false);
  }

  /**
   * While the player is still choosing: lays the ground where the game will begin and draws the garden there once,
   * hidden by the start screen. The graphics chip of a phone takes longest over what it sees for the first time.
   */
  public async rehearse(home: ShelterId, waiting: Promise<unknown>): Promise<void> {
    const { shelters } = this.worldDef, { width, height } = this.landscape, camera = this.cameras.main;
    const { spawnX, spawnY } = shelters.find(({ id }) => id === home) ?? shelters[0]!;
    if (isTouchGameplayEnvironment()) this.fitPhone();
    camera.setBounds(0, 0, width, height).centerOn(spawnX, spawnY);
    const left = Phaser.Math.Clamp(spawnX - camera.displayWidth / 2, 0, width - camera.displayWidth);
    await bitByBit(this.builtWorld.layGround(left, camera.displayWidth), waiting);
    // The scene stays paused: it is drawn all the same, but nothing in it moves and nobody takes it for a running game.
    this.sys.setVisible(true);
    await new Promise<void>(drawn => this.game.events.once(Phaser.Core.Events.POST_RENDER, () => drawn()));
    this.sys.setVisible(false);
  }

  /** Puts the game that the player has chosen into the garden. */
  public begin(data?: GameSceneInitData): void {
    const { items, width: worldWidth, height: worldHeight } = this.landscape;
    const Editor = data?.editor, editing = Editor !== undefined;
    const touch = !editing && isTouchGameplayEnvironment();
    this.saveSystem = new SaveSystem(editing ? null : undefined);
    const loadedSave = data?.loadSaved ? this.saveSystem.load() : null;
    this.gameState = loadedSave ? GameState.fromSaveData(loadedSave) : GameState.createFresh();
    this.foodCollectedThisNight =
      this.gameState.collectedFoodIds.length + this.gameState.collectedHideoutIds.length;
    this.weightAtNightStart = this.gameState.weightGrams;

    this.announcedMilestones.clear();
    if (this.gameState.weightGrams >= 400) this.announcedMilestones.add(400);
    if (this.gameState.weightGrams >= 500) this.announcedMilestones.add(500);
    if (this.gameState.weightGrams >= 600) this.announcedMilestones.add(600);

    // Core simulation systems
    this.timeSystem = new TimeSystem();
    this.energySystem = new EnergySystem(this.gameState.energy, this.gameState.weightGrams);
    this.foodSystem = new FoodSystem(this.worldDef.foodSpawns, this.gameState.collectedFoodIds);
    this.shelterSystem = new ShelterSystem(
      this.worldDef.shelters,
      this.gameState.discoveredShelters
    );
    this.windSystem = new WindSystem(this.gameState.night);
    this.weatherSystem = new WeatherSeasonSystem(this.gameState.night);

    // Hidden foraging hideouts + subtle scent feedback
    this.scentSystem = new ScentDetectionSystem(this.worldDef.hiddenFoodSources);
    for (const collectedId of this.gameState.collectedHideoutIds) {
      this.scentSystem.markCollected(collectedId);
      this.foragingHabitat.markCollected(collectedId);
    }
    this.storyAudio = new StoryEventAudio(data?.audioContext);
    this.scentFeedback = new ScentFeedbackRenderer(this, 2100, this.storyAudio);
    // Prey respects rainOnly & saved collected IDs
    this.syncWeatherFoodAvailability();

    // Wildlife Story + Micro Events unified framework (Story Event 001 + Micro Events Catalog!)
    const storyDog =
      this.gardenDogs.find((d) => d.id === this.worldDef.martenCoopEvent.dogId) ??
      this.gardenDogs[0] ??
      null;
    this.storyManager = new WildlifeStoryEventManager(GAME_CONFIG.storyEvents.triggerDelaySeconds);
    // The fox raids the coop: its one and only appearance on the journey (the marten variant stays for QA).
    this.coopEvent = new MartenChickenCoopEvent(this.worldDef.martenCoopEvent, storyDog, undefined, 'fox');
    this.storyManager.register(this.coopEvent);
    this.storyManager.restoreAll(this.gameState.storyEvents);
    this.foxArrivalNoted = this.coopEvent.isRunning() || this.coopEvent.isCompleted();

    this.fallenApples = this.gameState.microEvents.fallenApples.map((a) => ({ ...a }));
    this.consumedBonusPreyIds = new Set(this.gameState.microEvents.consumedBonusPreyIds);
    const microRegistry = new MicroEventRegistry();
    // ME-030 shows a hunting fox; the fox appears only once, in the coop raid.
    registerDefaultMicroEvents(microRegistry, ['ME-030']);
    this.wildlifeManager = new WildlifeEventManager(this.storyManager, microRegistry);
    this.wildlifeManager.registerStoryActorClaims(this.coopEvent.id, [
      ...(storyDog ? [storyDog.id] : []),
      'marten_wild',
      'coop_hen_micro'
    ]);
    this.wildlifeManager.microScheduler.restoreCooldowns(
      this.gameState.microEvents.cooldownsRemaining
    );
    this.microWorldBridge = this.createMicroWorldBridge(storyDog);

    this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
    this.gates = new Gates(this, this.placedWalls, this.builtWorld.solidGroup, flag => !!this.gameState.missions.flags?.includes(flag));
    this.microEventRenderer = new MicroEventRenderer(this);
    this.microEventRenderer.sync([], this.fallenApples, this.getRainPuddles());

    this.hearingFeedback = new HearingFeedback(this, 2120);
    // StoryEventAudio synthesizes all spatial story + micro SFX; HearingFeedback provides directional visual soundwaves!
    this.hearingFeedback.setMuted(true);

    // Spawn hedgehog at last safe shelter
    const spawnShelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
    this.journey.begin(this.gameState, this.storyAudio);
    this.weatherSystem.setStage(this.journey.stage);
    this.syncWeatherFoodAvailability();
    this.observations = new ObservationTracker((this.gameState.missions.observed ??= []));
    this.coopView = undefined;
    this.coopShot = null;
    this.watchSeconds = 0;
    this.hedgehog.setFootPosition(spawnShelter.spawnX, spawnShelter.spawnY);
    if (this.gameState.missions.winter === undefined) {
      // A save from before the Winter question: answers for encounters long past are not told now.
      let heard = 0, heard2 = 0;
      for (let beat; (beat = dueWinterBeat(heard, this.winterContext(), heard2));) {
        if (isWinter2(beat.id)) heard2 |= winterBit(beat.id);
        else heard |= winterBit(beat.id);
      }
      this.gameState.missions.winter = heard;
      this.gameState.missions.winter2 = heard2;
    }
    this.waterSystem.place({ x: spawnShelter.spawnX, y: spawnShelter.spawnY }, 'e');
    this.prevFootPos = { x: spawnShelter.spawnX, y: spawnShelter.spawnY };
    this.currentZone = getZoneAtPoint(
      this.worldDef.zones,
      spawnShelter.spawnX,
      spawnShelter.spawnY
    );


    this.placedImages = new Map();
    this.talkBadges = new Map();
    this.conversationLog = [...this.gameState.conversations];
    this.convCamX = 0;
    this.convCamY = 0;
    this.cowLandmarks = this.worldDef.props
      .filter(p => p.kind === 'landmark' && p.sprite === 'standing-cow')
      .map(p => ({ x: p.x, y: p.y }));
    const scheduler = this.wildlifeManager.microScheduler;
    const previewStory = memoryStory(() => this.editor?.message('Vorschau · Merker gesetzt: ' +
      [...previewStory.flags].join(', ') + '. Im Spiel öffnen sich passende Tore.'));
    this.encounters = new Encounters(items, item => {
      const foot = this.hedgehog.getFootPosition();
      const ctx = this.buildMicroEvalContext(foot, this.hedgehog.isInCover());
      const result = scheduler.isRunning(item.event)
        ? { started: false, reason: 'Ereignis läuft bereits' } : scheduler.forceStart(item.event, ctx);
      if (result.sounds?.length) this.storyAudio.playEvents(result.sounds, foot);
      this.editor?.message(item.event + ' · ' + (result.started ? 'Gestartet' : result.reason));
    }, () => this.storyAudio.dialogueVolume, editing ? previewStory : this.savedStory(), {
      portrait: id => portrait(this, id),
      speak: (line, item) => this.speakCue(line, item),
      recording: lineRecording,
      speakAnimal: line => {
        if (getNarrationMode() !== 'animal' || !this.storyAudio.narration.enabled) return null;
        const done = this.storyAudio.narration.playAnimal(line.speaker || 'hedgehog', line.text, line.mood ?? 'neutral');
        return { stop: () => this.storyAudio.narration.stop(), done };
      },
      anchor: (line, item, sceneSpeaker) => this.resolveSpeakerAnchor(line, item, sceneSpeaker),
      touch,
      bounds: () => this.comicBubbleBounds(),
      onLog: entry => this.recordConversation(entry)
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.encounters?.destroy();
      for (const badge of this.talkBadges.values()) badge.destroy();
      this.talkBadges.clear();
      this.paint.reset();
      this.editor?.destroy();
      this.editor = undefined;
    });
    this.begun = true;
    this.sys.setVisible(true);
    this.sys.resume();
    if (Editor) {
      this.cameras.main.setBounds(0, 0, worldWidth, worldHeight).centerOn(spawnShelter.spawnX, spawnShelter.spawnY);
      scheduler.setEnabled(false);
      this.editor = new Editor(this, items, this.paint, worldWidth, worldHeight, microRegistry.getAll(), item => {
        const previous = this.hedgehog.getFootPosition();
        scheduler.abortAll('editor', this.buildMicroEvalContext(previous, false));
        this.hedgehog.setFootPosition(item.x, item.y);
        this.waterSystem.place(item, 'n');
        this.currentZone = getZoneAtPoint(this.worldDef.zones, item.x, item.y);
        void this.encounters?.play(structuredClone(item));
      });
      return;
    }
    this.placedImages = new Map(items.map(item => [item, drawPlacement(this, item)]));
    // Under the linden: the empty, inside-out skin of a hedgehog. Uhu Lindenberg's old address.
    const { x: lindenX, y: lindenY } = LINDEN_MEADOW.linden;
    if (this.textures.exists('hedgehog-skin')) {
      this.add.image(lindenX - 58, lindenY + 64, 'hedgehog-skin').setOrigin(.5, .7).setDepth(lindenY + 64);
    }
    for (const [item, image] of this.placedImages) {
      if (!item.solid || sheets.has(item.asset)) continue;
      const r = footprint(item, image.displayWidth, image.displayHeight);
      const zone = this.add.rectangle(r.x + r.width / 2, r.y + r.height / 2, r.width, r.height).setVisible(false);
      this.physics.add.existing(zone, true);
      this.builtWorld.solidGroup.add(zone);
    }
    this.pickups = new Pickups(this, items, this.placedImages, this.savedStory(), (message, done) => {
      if (done) this.storyAudio.encounter('clear');
      else this.storyAudio.forage('collect');
      this.emitToast({message, tone: 'good', durationMs: 2200});
    });

    // Arcade Physics collisions
    this.physics.add.collider(this.hedgehog.sprite, this.builtWorld.solidGroup);

    // Smooth camera following within world bounds
    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.startFollow(
      this.hedgehog.sprite,
      true,
      GAME_CONFIG.camera.followLerpX,
      GAME_CONFIG.camera.followLerpY
    );
    this.cameras.main.setDeadzone(
      touch ? 10 : GAME_CONFIG.camera.deadzoneWidth,
      touch ? 8 : GAME_CONFIG.camera.deadzoneHeight
    );
    this.cameras.main.setRoundPixels(true);

    this.debugGraphics = this.add.graphics().setDepth(2950);
    this.terracePondFx = this.add.graphics().setDepth(12);
    this.inputController = new InputController(this);
    this.interactionSelector.clear();
    this.nearbyStory = undefined;
    this.interactionMarker = new InteractionMarker(this, 2130);

    if (this.scene.isActive(SCENE_KEYS.UI)) {
      this.scene.stop(SCENE_KEYS.UI);
    }
    this.scene.launch(SCENE_KEYS.UI);
    if (!loadedSave) {
      this.journey.openChapter();
      this.storyAudio.chapter();
    }
    if (this.gameState.missions.spring) this.time.delayedCall(100, () => this.showWinter('spring'));

    this.registerEventListeners();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupListeners, this);

    if (touch) {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      // Measure the usable area once after layout, including the notch and collapsing browser bars.
      this.phoneViewport = new ResizeObserver(this.fitPhone);
      this.phoneViewport.observe(document.getElementById('game-container')!);
      this.fitPhone();
    }
    this.persistState();
    this.updateAtmosphere(0);
    this.emitHudSnapshot();
  }

  public setDangerActive(active: boolean, source = 'danger'): void {
    this.hedgehog.setDangerActive(active, source);
  }

  public update(_time: number, deltaMs: number): void {
    if (!this.begun) return;
    const deltaSeconds = Math.min(0.05, Math.max(0, deltaMs / 1000));
    const view = this.cameras.main.worldView;
    this.builtWorld.streamGround(view.x, view.width);
    this.paint.sync(view);
    if (this.editor) {
      const foot = this.hedgehog.getFootPosition();
      const tick = this.wildlifeManager.microScheduler.update(deltaSeconds, this.buildMicroEvalContext(foot, false));
      if (tick.sounds.length) this.storyAudio.playEvents(tick.sounds, foot);
      this.syncGardenProps(tick.visuals, foot);
      this.microEventRenderer.sync(tick.visuals, this.fallenApples, this.getRainPuddles());
      this.encounters?.reposition();
      return;
    }
    if (this.modalLockRemaining > 0) {
      this.modalLockRemaining = Math.max(0, this.modalLockRemaining - deltaSeconds);
    }
    if (this.waterBlockedHintCooldown > 0) {
      this.waterBlockedHintCooldown = Math.max(0, this.waterBlockedHintCooldown - deltaSeconds);
    }

    const input = this.inputController.sample();

    if (input.debugTogglePressed) {
      this.debugEnabled = !this.debugEnabled;
      if (!this.debugEnabled) {
        this.debugGraphics.clear();
      }
    }

    if (this.debugEnabled) {
      if (input.debugSpeedPressed) this.handleDebugAction({ type: 'cycle_speed' });
      if (input.debugResetNightPressed) this.handleDebugAction({ type: 'reset_night' });
      if (input.debugFoodMarkersPressed) this.handleDebugAction({ type: 'toggle_food_markers' });
      if (input.debugCollidersPressed) this.handleDebugAction({ type: 'toggle_colliders' });
    }

    if (this.activeModalOpen) {
      this.storyAudio.update(this.hedgehog.getFootPosition(), 0, false);
      this.hedgehog.stopMotion();
      this.renderDebugOverlay();
      this.emitHudSnapshot();
      return;
    }

    if (this.modalLockRemaining <= 0) {
      if (input.pausePressed) {
        this.openModal({
          type: 'pause',
          discoveredNotes: [...this.gameState.discoveredNotes],
          goalText: this.getCurrentGoalText()
        });
        return;
      }
      if (input.notesPressed) {
        this.openModal({
          type: 'notes', lived: this.gameState.missions.lived ?? 0, landscapes: this.gameState.missions.landscapes ?? 0, flora: this.gameState.missions.flora ?? 0, stage: this.journey.stage, answered: this.gameState.missions.answeredCalls ?? 0, name: this.journey.name, hero: this.heroPortrait, trails: this.gameState.missions.trails ?? 0, stories: this.gameState.missions.stories ?? 0, moss: this.gameState.missions.moss ?? 0, observed: [...(this.gameState.missions.observed ?? [])], winter: this.gameState.missions.winter ?? 0, winter2: this.gameState.missions.winter2 ?? 0,
          discoveredNotes: [...this.gameState.discoveredNotes],
          conversations: this.conversationLog
        });
        return;
      }
    }

    this.playerSpeed = 0;
    const activeClimb = this.climbController.getSnapshot();
    const inWater = this.waterSystem.isWet || this.waterSystem.isTransitioning;
    const sensing = input.senseHeld && !inWater && !activeClimb &&
      !this.hedgehog.isDefending && !this.foragingController.isActive() && !this.netStrugglesLeft;
    this.updateSenseVeil(deltaSeconds, sensing);

    // 1. Update wind, weather & cover detection
    this.windSystem.update(deltaSeconds);
    const wind = this.windSystem.getState();
    const weather = this.weatherSystem.getProfile();

    const footBefore = this.hedgehog.getFootPosition();
    const inCover = this.checkCoverAndCanopies(footBefore.x, footBefore.y);
    this.hedgehog.setInCover(inCover);

    // 2. If entangled in a low-hanging garden net, require [F] shakes to break free!
    if (this.netStrugglesLeft > 0) {
      this.hedgehog.stopMotion();
      if (input.interactPressed || input.sniffPressed) {
        this.netStrugglesLeft -= 1;
        this.cameras.main.shake(90, 0.004);
        this.alertDogsAt(footBefore.x, footBefore.y, 260);
        if (this.netStrugglesLeft <= 0) {
          this.energySystem.applyPenalty(GAME_CONFIG.energy.netEscapeEnergyCost);
          this.emitToast({
            message: getDictionary().events.netEscapedToast,
            tone: 'warn',
            durationMs: 2800
          });
        }
      }
      this.updateHazardsAndWorld(deltaSeconds, footBefore, inCover, wind, weather, 0.2);
      return;
    }

    // 3. Manual curl toggle [C] (blocked while climbing or swimming)
    if (!activeClimb && !inWater && input.curlPressed) {
      if (this.foragingController.isActive()) {
        this.cancelActiveForaging();
      }
      this.hedgehog.toggleManualCurl();
    }

    // 4. Movement, Water Traversal, Climbing & Foraging State Machine
    let movementRatio = 0;
    const lockedByDefense = this.hedgehog.isDefending;

    if (activeClimb) {
      const nextFrame = this.climbController.update(deltaSeconds);
      if (nextFrame) {
        const barrier = this.worldDef.barriers.find((b) => b.id === nextFrame.plan.barrierId);
        const barrierBottomY = barrier ? barrier.geometry.y + barrier.geometry.height : undefined;
        this.hedgehog.applyClimbSnapshot(nextFrame, barrierBottomY);
        if (nextFrame.complete && nextFrame.plan.outcome === 'crossed') {
          this.onBarrierCrossed(barrier);
        }
      }
      movementRatio = 0.7;
    } else {
      const baseSpeed = this.waterSystem.isWet
        ? GAME_CONFIG.player.swimSpeed
        : GAME_CONFIG.player.moveSpeed * ((wading(footBefore) || this.paint.sample(footBefore.x,footBefore.y) === 'w') ? .68 : 1);
      // Smelling and listening needs a slow walk.
      const cap = footBefore.x > wx(4530) && footBefore.x < wx(4920) ? 0.25 : MOBILE_CONTROLS.senseSpeedCap;
      const pace = sensing
        ? Math.min(1, cap / Math.max(1e-3, Math.hypot(input.moveX, input.moveY)))
        : 1;
      const movement = computePlayerMovement(
        lockedByDefense ? 0 : input.moveX * pace,
        lockedByDefense ? 0 : input.moveY * pace,
        {
          baseSpeed,
          isInCover: inCover && !this.waterSystem.isWet,
          isExhausted: this.energySystem.isExhausted(),
          isSluggish: this.hedgehog.isSluggish(),
          currentFacing: this.hedgehog.getFacing(),
          currentFacing8: this.hedgehog.getFacing8()
        }
      );
      this.playerSpeed = Math.hypot(movement.vx, movement.vy);

      if (movement.isMoving && this.foragingController.isActive()) {
        this.cancelActiveForaging();
      }

      // Check water shoreline contact first!
      this.nearWaterContact =
        !lockedByDefense && !this.foragingController.isActive()
          ? this.waterSystem.contact(footBefore, movement)
          : null;

      const waterTransition = this.waterSystem.step(
        deltaSeconds,
        footBefore,
        movement,
        this.nearWaterContact,
        input.interactPressed
      );

      if (waterTransition || this.waterSystem.isWet) {
        const wSnap = this.waterSystem.getSnapshot();
        const activeBodyId = waterTransition?.bodyId ?? wSnap.bodyId;
        let swimMovement = movement;
        if (!waterTransition && activeBodyId === TERRACE_POND.id) {
          const drift = this.terracePondChallenge.currentVelocity(footBefore);
          swimMovement = { ...movement, vx: movement.vx + drift.vx, vy: movement.vy + drift.vy };
        } else if (!waterTransition && activeBodyId && this.lakes.owns(activeBodyId)) {
          const drift = this.lakes.drift(activeBodyId, footBefore);
          swimMovement = { ...movement, vx: movement.vx + drift.vx, vy: movement.vy + drift.vy };
        }
        this.hedgehog.applyWaterSnapshot(wSnap, waterTransition ? undefined : swimMovement);
        movementRatio = movement.isMoving ? 1 : 0.45;

        if (activeBodyId === TERRACE_POND.id) {
          if (waterTransition?.clip === 'water_enter') {
            this.terracePondChallenge.onEnter(waterTransition.plan.barrierId);
          } else if (waterTransition?.clip === 'water_exit') {
            if (waterTransition.complete) {
              const crossed = this.terracePondChallenge.onExit(waterTransition.plan.barrierId);
              if (crossed) {
                this.storyAudio.encounter('clear');
                this.gameState.unlockNote('note_water_ramp');
                this.persistState();
              }
              this.emitToast({
                message: crossed
                  ? '„Geschafft! Über die frisch gesägte Holzrampe komme ich trocken aus dem Weinbergteich.“'
                  : 'Zurück am flachen Sandufer.',
                tone: crossed ? 'good' : 'info',
                durationMs: 3600
              });
            }
          } else {
            const step = this.terracePondChallenge.step(deltaSeconds, this.hedgehog.getFootPosition());
            if (step.frogLeaped) {
              this.terracePondRipples.push({ x: wx(2110), y: 524, age: 0, color: 0xb9f0d4 });
              this.storyAudio.splash();
            }
            if (step.collected) {
              this.energySystem.setValues(
                this.energySystem.getEnergy() + step.collected.energyBonus,
                this.energySystem.getWeightGrams() + step.collected.gramsBonus
              );
              this.gameState.syncResources(
                this.energySystem.getEnergy(),
                this.energySystem.getWeightGrams()
              );
              this.terracePondRipples.push({
                x: step.collected.x,
                y: step.collected.y,
                age: 0,
                color: 0xffe08a
              });
              this.storyAudio.forage('collect');
              this.emitToast({
                message: `${step.collected.label} erschnappt! +${step.collected.gramsBonus} g · neuer Atem`,
                tone: 'good',
                durationMs: 2400
              });
            }
            if (step.timedOut && step.retryPoint) {
              const facing = this.terracePondChallenge.entrySide === 'east' ? 'w' : 'e';
              this.waterSystem.place(step.retryPoint, facing);
              this.hedgehog.setFootPosition(step.retryPoint.x, step.retryPoint.y);
              this.nearWaterContact = null;
              this.prevFootPos = step.retryPoint;
              this.emitToast({
                message: 'Zu müde zum Schwimmen – kurz verschnaufen und noch einmal vom Ufer!',
                tone: 'warn',
                durationMs: 2800
              });
              return;
            }
          }
        } else if (activeBodyId && this.lakes.owns(activeBodyId)) {
          if (waterTransition?.clip === 'water_enter') {
            this.lakes.enter(activeBodyId, waterTransition.plan.start);
          } else if (waterTransition?.clip === 'water_exit') {
            if (waterTransition.complete) {
              const exit = this.lakes.exit(activeBodyId, waterTransition.plan.barrierId);
              if (exit?.goal) {
                this.storyAudio.encounter('clear');
                if (exit.lake.sets) this.savedStory().set(exit.lake.sets);
              }
              this.emitToast({
                message: exit?.goal ? '„Geschafft! Das war der richtige Ausstieg.“' : 'Wieder an Land.',
                tone: exit?.goal ? 'good' : 'info', durationMs: 3000
              });
            }
          } else if (!waterTransition) {
            const step = this.lakes.step(activeBodyId, deltaSeconds, this.hedgehog.getFootPosition());
            if (step.collected) {
              this.energySystem.setValues(this.energySystem.getEnergy(), this.energySystem.getWeightGrams() + TREAT_GRAMS);
              this.gameState.syncResources(this.energySystem.getEnergy(), this.energySystem.getWeightGrams());
              this.terracePondRipples.push({ ...step.collected, age: 0, color: 0xffe08a });
              this.storyAudio.forage('collect');
              this.emitToast({ message: `Käfer erschnappt! +${TREAT_GRAMS} g · ${TREAT_BREATH_S} s mehr Atem`, tone: 'good', durationMs: 2200 });
            }
            if (step.timedOut && step.retry) {
              this.waterSystem.place(step.retry, this.hedgehog.getFacing8());
              this.hedgehog.setFootPosition(step.retry.x, step.retry.y);
              this.nearWaterContact = null;
              this.prevFootPos = step.retry;
              this.emitToast({ message: 'Zu müde zum Schwimmen. Kurz verschnaufen und noch einmal vom Ufer!', tone: 'warn', durationMs: 2800 });
              return;
            }
          }
        } else if (activeBodyId === GARDEN_POND.id) {
          if (waterTransition?.clip === 'water_enter') {
            this.pondFromWest = waterTransition.plan.barrierId === 'pond-entry';
            this.pondSeconds = 0;
          } else if (waterTransition?.clip === 'water_exit') {
            if (waterTransition.complete) {
              this.pondSeconds = 0;
              const crossed = this.pondFromWest === (waterTransition.plan.barrierId === 'pond-exit');
              if (crossed) {
                this.storyAudio.encounter('clear');
                this.gameState.unlockNote('note_water_ramp');
                this.persistState();
              }
              this.emitToast({message: crossed ? '„Ich kann schwimmen! Jetzt spüre ich wieder Sand unter den Pfoten.“' : 'Zurück am Ausgangsufer.',
                tone: crossed ? 'good' : 'info', durationMs:3600});
            }
          } else {
            this.pondSeconds += deltaSeconds;
            if (this.pondSeconds >= 25) {
              const bank = this.pondFromWest ? {x:wx(2948),y:730} : {x:wx(3196),y:616};
              this.waterSystem.place(bank, this.pondFromWest ? 'e' : 'w');
              this.hedgehog.setFootPosition(bank.x, bank.y);
              this.nearWaterContact = null;
              this.prevFootPos = bank;
              this.pondSeconds = 0;
              this.emitToast({message:'Zu müde zum Schwimmen. Noch einmal vom Ufer!', tone:'warn', durationMs:2500});
              return;
            }
          }
        }
        if (waterTransition) {
          if (waterTransition.clip === 'swim_blocked' && this.waterBlockedHintCooldown <= 0) {
            this.waterBlockedHintCooldown = 2.6;
            this.emitToast({
              message: this.lakes.owns(wSnap.bodyId)
                ? 'Hier komme ich nicht hinaus. Ein anderes Ufer suchen!'
                : wSnap.bodyId === TERRACE_POND.id
                ? 'Zu steil! Schwimm zur frisch gesägten Holzrampe am rechten Ufer.'
                : wSnap.bodyId === GARDEN_POND.id
                  ? 'Zu hoch! Suche den flachen Sand zwischen den Schilfbüscheln.'
                  : getDictionary().barriers.waterSmoothEdgeToast,
              tone: 'warn',
              durationMs: 3200
            });
            if (wSnap.bodyId !== GARDEN_POND.id && wSnap.bodyId !== TERRACE_POND.id && !this.lakes.owns(wSnap.bodyId)) {
              const unlocked = this.gameState.unlockNote('note_water_ramp');
              if (unlocked) this.notifyUnlockedNote(unlocked);
              this.persistState();
            }
          } else if (
            waterTransition.complete &&
            waterTransition.clip === 'water_exit' &&
            waterTransition.aidUsed &&
            activeBodyId !== TERRACE_POND.id
          ) {
            this.emitToast({
              message: getDictionary().barriers.waterRampToast,
              tone: 'good',
              durationMs: 3200
            });
            const unlocked = this.gameState.unlockNote('note_water_ramp');
            if (unlocked) this.notifyUnlockedNote(unlocked);
            this.persistState();
          }
        }
      } else {
        // Normal grounded movement + BarrierSystem climbing!
        const [fx, fy] = DIRECTION8_UNIT_VECTORS[this.hedgehog.getFacing8()];
        this.nearBarrierContact =
          !lockedByDefense && !this.foragingController.isActive()
            ? this.barrierSystem.contact(
                footBefore,
                movement.isMoving ? { x: movement.vx, y: movement.vy } : { x: fx, y: fy }
              )
            : null;

        let startedAutoClimb = false;
        if (
          this.nearBarrierContact &&
          movement.isMoving &&
          this.nearBarrierContact.assessment.interaction === 'automatic' &&
          this.nearBarrierContact.assessment.passability === 'climb'
        ) {
          const started = this.climbController.start(this.nearBarrierContact, false);
          if (started) {
            startedAutoClimb = true;
            const barrier = this.worldDef.barriers.find((b) => b.id === started.plan.barrierId);
            this.hedgehog.applyClimbSnapshot(
              started,
              barrier ? barrier.geometry.y + barrier.geometry.height : undefined
            );
          }
        }

        if (!startedAutoClimb) {
          if (this.foragingController.isActive()) {
            this.advanceForagingSequence(deltaSeconds, footBefore.x, footBefore.y);
            movementRatio = 0.25;
          } else {
            this.hedgehog.applyMovement(movement, deltaSeconds);
            movementRatio = movement.movementRatio;
          }
        }
      }
    }

    const foot = this.hedgehog.getFootPosition();
    // Ease framing upward near the owl oak and into a two-shot midpoint during animal conversations.
    const camera = this.cameras.main;
    const nearOak = Phaser.Math.Clamp((320 - Math.abs(foot.x - owlPerch.x)) / 140, 0, 1);
    const lift = Phaser.Math.Clamp(foot.y - owlPerch.y - 15, 0, Math.min(130, camera.displayHeight * .36));
    this.updateCameraFraming(foot, deltaSeconds, nearOak);
    camera.setFollowOffset(this.convCamX, nearOak * lift + this.convCamY);
    this.storyAudio.update(foot, this.playerSpeed, weather.kind === 'rain_night', this.timeSystem.getPhase());
    const crossing = this.journey.crossing;
    const previousPhase = crossing.phase;
    const cleared = crossing.cleared;
    const maxSpeed = GAME_CONFIG.player.moveSpeed
      * (this.energySystem.isExhausted() ? GAME_CONFIG.player.exhaustedSpeedMultiplier : 1)
      * (this.hedgehog.isSluggish() ? GAME_CONFIG.player.sluggishSpeedMultiplier : 1);
    const knownFlora = this.gameState.missions.flora;
    const knownLived = this.gameState.missions.lived;
    const correction = this.journey.update(
      deltaSeconds,
      foot,
      inCover,
      this.timeSystem.getProgress() > 0.4,
      this.playerSpeed,
      maxSpeed,
      this.hedgehog.isSniffing() || input.senseHeld,
      this.timeSystem.getPhase() === 'SUNRISE_WARNING',
      this.timeSystem.getLightingState().lightSourceIntensity
    );
    const visited = this.gameState.missions.landscapes ?? 0;
    this.gameState.missions.landscapes = visited | landscapeAt(foot).bit;
    const lived = this.journeyMoments.update(deltaSeconds, foot, this.gameState.missions.moments ?? 0,
      line => this.journey.think(line, Math.max(8, line.text.length / 16)));
    if (lived) {
      this.gameState.missions.moments = (this.gameState.missions.moments ?? 0) | lived.bit;
      const rest = lived.moment.rest;
      if (rest) {
        const gained = this.energySystem.restoreEnergy(rest.energy);
        if (gained > 0) this.emitToast({ message: `${rest.label} · +${Math.round(gained)} Energie`, tone: 'good', durationMs: 2600 });
      }
      this.persistState();
    }
    const knownTutorial = this.gameState.missions.tutorial ?? 0;
    if (this.journey.stage === 0) {
      this.gameState.missions.tutorial = advanceTutorialMask({
        mask: knownTutorial,
        sniffed: input.sniffPressed || input.senseHeld || this.hedgehog.isSniffing(),
        foundFirstFood: this.gameState.missions.foundFirstFood,
        playerX: foot.x,
        climbsCompleted: this.gameState.stats.climbsCompleted,
        inCover,
        isCurled: this.hedgehog.isCurled,
        foxDeterred: this.gameState.stats.foxDeterred
      });
    }
    if (
      visited !== this.gameState.missions.landscapes ||
      knownFlora !== this.gameState.missions.flora ||
      knownLived !== this.gameState.missions.lived ||
      knownTutorial !== (this.gameState.missions.tutorial ?? 0)
    ) {
      this.persistState();
    }
    if (crossing.passingCar) {
      this.storyAudio.car(crossing.passingCar.pan, 0.24 * crossing.passingCar.intensity);
      const onOpenAsphalt = foot.x > wx(4215) && foot.x < wx(4475) && !(foot.x >= wx(4310) && foot.x <= wx(4378));
      if (onOpenAsphalt && crossing.passingCar.intensity > 0.72) {
        this.hedgehog.triggerStartled();
      }
    }
    if (cleared !== crossing.cleared) {
      if ((cleared ^ crossing.cleared) === 1) this.storyAudio.branch();
      this.gameState.missions.bosses = crossing.cleared;
      this.persistState();
      this.storyAudio.encounter('clear');
      this.emitToast({message: (cleared ^ crossing.cleared) === 1 ? '„Hinter mir knarrt der Ast. Ich traue mich wieder zu atmen.“' : '„Der Dachs trottet davon. Unter den Kastanien raschelt noch etwas.“', tone:'good', durationMs:3600});
    } else if (previousPhase !== crossing.phase) {
      if (crossing.phase === 'intro') {
        if (crossing.isOwl) this.storyAudio.owl(foot);
        else this.storyAudio.encounter('intro');
      }
      if (crossing.phase === 'warn' || crossing.phase === 'dive') this.storyAudio.encounter('alert');
    }
    if (correction) {
      this.hedgehog.setFootPosition(correction.x, correction.y);
      if (correction.hit) this.energySystem.applyPenalty(12, 5);
      if (correction.message) this.emitToast({message: correction.message, tone: 'warn', durationMs: 1500});
      this.updateHazardsAndWorld(deltaSeconds, correction, false, wind, weather, 0);
      return;
    }
    if (this.journey.stage === 2 && !(crossing.cleared & MOWER_CLEAR)) {
      for (const mower of this.robotMowers) {
        const event = mower.update(deltaSeconds, foot);
        const boss = mower.boss;
        if (event === 'clear') {
          crossing.cleared |= MOWER_CLEAR;
          if ((cleared ^ crossing.cleared) === 1) this.storyAudio.branch();
      this.gameState.missions.bosses = crossing.cleared;
          this.gameState.unlockNote('note_robot_mower');
          this.persistState();
          this.storyAudio.encounter('clear');
          this.emitToast({message:'„Endlich ist das Brummen weg. Da vorn ist ein Igelhaus!“', tone:'good', durationMs:2800});
        } else if (event === 'hit' || event === 'timeout') {
          const safe = boss.safe;
          this.hedgehog.setFootPosition(safe.x, safe.y);
          this.prevFootPos = {...safe};
          this.storyAudio.encounter('alert');
          if (event === 'hit') {
            this.cameras.main.shake(180, 0.006);
            this.energySystem.applyPenalty(10, 3);
            this.gameState.unlockNote('note_robot_mower');
            this.persistState();
          }
          this.emitToast({message: event === 'hit' ? 'Zu nah! −10 Energie · −3 g' : 'Zu spät! Versuch die letzte Spur noch einmal.',
            tone:'warn', durationMs:1800});
          this.updateHazardsAndWorld(deltaSeconds, safe, false, wind, weather, 0);
          return;
        } else if (event === 'intro') this.storyAudio.encounter('intro');
        else if (event === 'sweep') this.storyAudio.encounter('alert');
        else if (event === 'refuge' || event === 'escape') this.storyAudio.encounter('clear');

        if (boss.hud && boss.phase !== 'escape' && foot.x > wx(3860)) {
          foot.x = wx(3860);
          this.hedgehog.setFootPosition(foot.x, foot.y);
        }
      }
    } else {
      for (const mower of this.robotMowers) {
        if (mower.boss.hud) mower.reset();
      }
    }
    this.detectPassageCrossing(this.prevFootPos, foot);

    // 5. Sniff action (E / Space) — wind + humidity + gravel desert & chemical poison warnings!
    if (
      !lockedByDefense &&
      !this.climbController.getSnapshot() &&
      !this.waterSystem.isWet &&
      !this.waterSystem.isTransitioning &&
      !this.foragingController.isActive() &&
      (input.sniffPressed || input.senseHeld)
    ) {
      const sniff = this.hedgehog.triggerSniff();
      if (sniff) this.performSniff(foot, weather.scentHumidityFactor);
      // Answering a call is still possible while the previous scent pulse is cooling down.
      if ((sniff || input.sniffPressed) && this.journey.answerCall(foot)) {
        this.persistState();
      } else if (sniff && this.journey.sniffTrail(foot)) {
        if (this.journey.stage < 2) this.storyAudio.encounter('clear');
        this.persistState();
      }
      if ((sniff || input.sniffPressed) && this.coopEvent.isRunning()) this.watchSeconds = 7;
    }

    // 6. Interact action [F] (when on dry ground and not climbing/swimming/foraging)
    if (
      !lockedByDefense &&
      !this.climbController.getSnapshot() &&
      !this.waterSystem.isWet &&
      !this.waterSystem.isTransitioning &&
      !this.foragingController.isActive() &&
      input.interactPressed &&
      this.modalLockRemaining <= 0
    ) {
      this.handleInteraction(foot.x, foot.y);
      if (this.activeModalOpen) return;
    }

    // 7. Update all hazards, weather, clock, fox, HUD
    this.updateHazardsAndWorld(deltaSeconds, foot, inCover, wind, weather, movementRatio);
  }

  /**
   * The fox raid in the hedgehog's own words: one thought when the fox shows up at the coop and one
   * when it is gone. Both wait for the thought box, so a chapter or call never swallows them.
   */
  private narrateFoxRaid(dt: number): void {
    if (!this.foxArrivalNoted && this.coopEvent.isRunning()) {
      this.foxArrivalNoted = true;
      // The raid itself (3.8) runs as captions in the coop view (watchCoop).
      this.queueScene(scriptScene(FOX_COOP_SCENES.arrival));
      const unlocked = this.gameState.recordFoxEncounter();
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
    }
    const missions = this.gameState.missions;
    if (this.coopEvent.isCompleted() && !((missions.lived ?? 0) & LIVED_FLAGS.FOX_COOP)) {
      missions.lived = (missions.lived ?? 0) | LIVED_FLAGS.FOX_COOP;
      this.queueScene(scriptScene(this.coopEvent.getEggQuery().available ? FOX_COOP_SCENES.aftermathWithEgg : FOX_COOP_SCENES.aftermath));
      const unlocked = this.gameState.unlockNote('note_fox_coop');
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
    }
    void dt;
  }

  /** Queues a comic scene; it plays as soon as no other scene, dialogue or card is showing. */
  private queueScene(beats: Beat[]): void {
    if (beats.length) this.sceneQueue.push(beats);
  }

  /** Plays the next queued scene: chapter openings first, then Mama's lessons, then anything else. */
  private playScenes(): void {
    const chapter = this.journey.takeChapter();
    if (chapter !== null) {
      // The card starts reading its caption this frame; the scene waits for it.
      this.sceneQueue.unshift(chapterScene(chapter));
      return;
    }
    // On phones speech shares its reading area with discoveries. A silent
    // chapter card needs its reading time even when there is no voice clip.
    if (this.storyAudio.narration.reading || (this.phoneViewport && (this.journey.discovery || this.coopShot))) return;
    if (!this.sceneQueue.length || !this.encounters || this.encounters.talking || this.activeModalOpen || this.snowfall) return;
    const beats = this.sceneQueue.shift()!;
    if (beats.length) void this.encounters.scene(toLines(beats), this.hedgehog.getFootPosition());
  }

  /** A tutorial step's lesson from Mama, remembered once (the HUD keeps the controls). */
  private rememberLesson(id: string | undefined): void {
    if (!id || this.rememberedLessons.has(id) || this.journey.chapterPending) return;
    this.rememberedLessons.add(id);
    this.queueScene(withoutCaptions(scriptScene(id as Parameters<typeof scriptScene>[0])));
  }

  private winterContext(): WinterContext {
    const m = this.gameState.missions;
    return {
      stage: this.journey.stage, stories: m.stories ?? 0, lived: m.lived ?? 0, flags: m.flags ?? [],
      crossed: this.journey.crossing.cleared, foot: this.hedgehog.getFootPosition(), eggs: this.gameState.stats.eggsEaten ?? 0
    };
  }

  /**
   * „Wer ist der Winter?“ Each animal's answer follows its encounter as a comic scene, once the
   * scenes before it and any editor dialogue are done.
   */
  private narrateWinter(): void {
    this.playScenes();
    if (this.sceneQueue.length || this.encounters?.talking || this.snowfall) return;
    const missions = this.gameState.missions;
    const context = this.winterContext();
    const beat = dueWinterBeat(missions.winter ?? 0, context, missions.winter2 ?? 0);
    if (!beat) return;
    const id = beat.scene(context);
    if (id) this.queueScene(scriptScene(id));
    if (isWinter2(beat.id)) missions.winter2 = (missions.winter2 ?? 0) | winterBit(beat.id);
    else missions.winter = (missions.winter ?? 0) | winterBit(beat.id);
    this.persistState();
  }

  /**
   * Everyone the hedgehog asks along the way, standing where they wait (WinterQuestion actors). Their
   * sheets are the last ones to load, so each of them appears as soon as its own sheet is there.
   */
  private drawWinterActors(): void {
    for (const actor of WINTER_BEATS.flatMap(actorsOf)) {
      const sheet = sheets.get(actor.asset);
      if (!sheet || !this.textures.exists(sheet.key) || this.winterActorSprites.has(actor)) continue;
      const ground = actor.ground;
      if (ground && this.textures.exists(ground.asset)) {
        this.add.image(actor.at.x, actor.at.y, ground.asset).setOrigin(ground.origin.x, ground.origin.y).setDepth(actor.at.y - 1);
      }
      const still = drawPlacement(this, {asset: actor.asset, x: actor.at.x, y: actor.at.y, scale: actor.scale ?? 1,
        flip: actor.flip ?? false, radius: 0, event: '', after: false, lines: []});
      const shown = actor.clip ? (this.animateActor(still, sheet.key, actor.clip) ?? still) : still;
      this.winterActorSprites.set(actor, shown);
    }
  }

  /** Swaps a still winter actor for a sprite looping `clip` (the hares box while they wait). */
  private animateActor(still: Phaser.GameObjects.Image, key: string, clip: string): Phaser.GameObjects.Sprite | null {
    const sprite = this.add.sprite(still.x, still.y, key).setOrigin(still.originX, still.originY)
      .setScale(still.scaleX, still.scaleY).setFlipX(still.flipX).setDepth(still.depth);
    sprite.anims.createFromAseprite(key);
    if (!sprite.anims.exists(clip)) {
      sprite.destroy();
      return null;
    }
    sprite.play({ key: clip, repeat: -1 });
    still.destroy();
    return sprite;
  }

  /** The first time at the finished nest a single snowflake lands on the nose: that is Winter. */
  private beginWinter(): void {
    if (this.snowfall) return;
    const missions = this.gameState.missions;
    const bit = winterBit('snow');
    if ((missions.winter ?? 0) & bit) {
      this.showWinter('winter');
      return;
    }
    this.snowfall = true;
    missions.winter = (missions.winter ?? 0) | bit;
    this.persistState();
    const foot = this.hedgehog.getFootPosition();
    const nose = getSnoutWorldPoint(foot.x, foot.y, this.hedgehog.getFacing8());
    const flake = this.add.graphics().setDepth(9000).setPosition(nose.x - 18, nose.y - 150);
    flake.lineStyle(1.5, 0xffffff, 0.95);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      flake.lineBetween(-5 * Math.cos(a), -5 * Math.sin(a), 5 * Math.cos(a), 5 * Math.sin(a));
    }
    flake.fillStyle(0xffffff, 1).fillCircle(0, 0, 1.6);
    this.tweens.add({targets: flake, x: nose.x + 14, duration: 900, yoyo: true, repeat: 1, ease: 'Sine.easeInOut'});
    this.tweens.add({targets: flake, angle: 120, duration: 3600});
    this.tweens.add({
      targets: flake, y: nose.y - 4, duration: 3600, ease: 'Sine.easeOut',
      onComplete: () => this.tweens.add({
        targets: flake, alpha: 0, scale: 0.3, duration: 700,
        onComplete: () => {
          flake.destroy();
          const context = this.winterContext();
          const lines = toLines(scriptScene(winterBeat('snow').scene(context)!));
          void this.encounters!.scene(lines, this.hedgehog.getFootPosition()).then(completed => {
            this.snowfall = false;
            if (completed && !this.activeModalOpen) this.showWinter('winter');
          });
        }
      })
    });
  }

  /** Position the inset below the meters, inside the same safe edges as the menu and thumbs. */
  private phoneCoopFrame() {
    const canvas = this.scale.canvasBounds;
    const menu = document.querySelector('.journey-bar .pause-button')?.getBoundingClientRect();
    if (!menu || !canvas.width || !canvas.height) return;
    const portrait = canvas.height > canvas.width;
    const w = Math.min(canvas.width * (portrait ? .72 : .29), 340);
    const y = menu.bottom + 10;
    const h = Math.min(w * .52, canvas.height * .19, (thumbSpace()?.top ?? canvas.bottom) - y);
    const x = portrait ? (canvas.width - w) / 2 : menu.right - canvas.left - w;
    const sx = this.cameras.main.width / canvas.width, sy = this.cameras.main.height / canvas.height;
    return { x: Math.round(x * sx), y: Math.round((y - canvas.top) * sy),
      width: Math.round(w * sx), height: Math.max(1, Math.round(h * sy)) };
  }

  /** Keep the player camera live while a second view follows the commotion. */
  private watchCoop(dt: number) {
    this.watchSeconds = Math.max(0, this.watchSeconds - dt);
    if (!this.coopEvent.isRunning() || this.watchSeconds <= 0 || this.waterSystem.isWet ||
        this.robotMowers[0]?.boss.hud || this.journey.crossing.hud || this.journey.discovery ||
        (this.phoneViewport && this.encounters?.talking && !this.encounters.scripted)) {
      if (this.coopShot && !this.activeModalOpen) this.encounters?.resume();
      this.coopShot = null;
      this.coopView?.setVisible(false);
      return;
    }
    // A requested close-up takes the place of automatic thoughts, never of an NPC's question.
    if (this.phoneViewport) this.encounters?.pause();
    const {width, height} = this.cameras.main;
    const frame = this.phoneViewport ? this.phoneCoopFrame() : undefined;
    const portrait = height > width;
    const w = frame?.width ?? Math.round(width * (portrait ? .72 : .29));
    const h = frame?.height ?? Math.round(Math.min(w * .52, height * .19));
    const view = this.coopView ??= this.cameras.add();
    const phase = this.coopEvent.getPhase();
    const state = this.coopEvent.getRenderState();
    const focus = phase === 'DOG_WAKE_UP' || phase === 'DOG_RETURN' ? this.gardenDogs[0]!.getPosition()
      : phase === 'CHICKEN_ALARM' || phase === 'MARTEN_ENTER_COOP' ? state.coopPosition
      : phase === 'EGG_DROP' ? state.egg : state.marten;
    const zoom = frame ? Math.min(w / 245, h / 108) : w / 245;
    view.setViewport(frame?.x ?? (portrait ? (width - w) / 2 : width - w - 12), frame?.y ?? Math.round(height * .225), w, h)
      .setZoom(zoom).centerOn(focus.x, focus.y - 20).setVisible(true);
    const fox = this.coopEvent.raider === 'fox';
    // Master script 3.8: what the hedgehog cannot see, as captions and sound words.
    const caption = fox ? {
      MARTEN_APPROACH: 'Ein roter Schatten am Zaun',
      MARTEN_ENTER_COOP: 'Am Hühnerstall. Die Klappe steht offen.',
      CHICKEN_ALARM: 'GACK GACK GACK!',
      DOG_WAKE_UP: 'Der Hund wacht auf. In seinem eigenen Tempo.',
      MARTEN_ESCAPE: 'Der Fuchs flieht. Mit einem Ei.',
      DOG_CHASE: 'Der Hund jagt ihn, begeistert und völlig planlos.',
      EGG_DROP: 'KNACK.',
      MARTEN_REACH_REFUGE: 'Der Schatten verschwindet in der Hecke',
      DOG_BARK: 'WUFF! WUFF!',
      DOG_RETURN: 'Der Hund trabt zurück. Sehr zufrieden mit sich.',
      RESTORE_NPC_BEHAVIOR: 'Wieder Ruhe im Hof. Alle Beteiligten halten sich für Sieger.',
      COMPLETE: 'Wieder Ruhe im Hof. Alle Beteiligten halten sich für Sieger.',
      INACTIVE: 'Am Hühnerstall'
    }[phase] : {
      MARTEN_APPROACH: 'Ein Steinmarder schleicht zum Stall',
      MARTEN_ENTER_COOP: 'Die Klappe steht offen …',
      CHICKEN_ALARM: 'Die Hühner schlagen Alarm!',
      DOG_WAKE_UP: 'Der Hofhund wacht auf',
      MARTEN_ESCAPE: 'Ein Ei im Maul!',
      DOG_CHASE: 'Der Hund nimmt die Verfolgung auf',
      EGG_DROP: 'Das Ei fällt ins Gras!',
      MARTEN_REACH_REFUGE: 'Der Marder klettert auf den Baum',
      DOG_BARK: 'Der Hund bellt unter dem Baum',
      DOG_RETURN: 'Zurück zur Hundehütte',
      RESTORE_NPC_BEHAVIOR: 'Wieder Ruhe im Hof',
      COMPLETE: 'Wieder Ruhe im Hof',
      INACTIVE: 'Am Hühnerstall'
    }[phase];
    // Map the inset to the displayed canvas, including letterboxing and phone safe areas.
    const rect = this.phoneViewport ? this.scale.canvasBounds : this.game.canvas.getBoundingClientRect();
    this.coopShot = {caption, left: rect.left + rect.width * view.x / width,
      top: rect.top + rect.height * view.y / height, width: rect.width * w / width, height: rect.height * h / height};
  }

  private performSniff(foot: WorldPoint, humidityFactor: number): void {
    this.energySystem.consumeSniffCost();
    const snout = getSnoutWorldPoint(foot.x, foot.y, this.hedgehog.getFacing8());
    const sniffOutcome = this.scentSystem.performActiveSniff(
      foot.x,
      foot.y,
      this.hedgehog.getFacing8(),
      snout.x,
      snout.y,
      (sx, sy, rx, ry) => this.windSystem.getScentMultiplier(sx, sy, rx, ry) * humidityFactor
    );

    const visibleMatches = this.findVisibleFoodInSniffRadius(foot.x, foot.y, humidityFactor);
    let totalDetected = sniffOutcome.hits.length + visibleMatches.length;

    // Check if the opportunistic `brokenChickenEgg` or active Micro-Event scents/bonus prey are within wind-adjusted scent range!
    const egg = this.coopEvent.getEggQuery();
    let eggScentStrength = 0;
    const extraCues: ActiveScentCue[] = [];
    if (egg.available) {
      const windMul = this.windSystem.getScentMultiplier(egg.x, egg.y, foot.x, foot.y);
      const effRadius = egg.scentRadius * windMul * humidityFactor;
      const dist = Math.hypot(egg.x - foot.x, egg.y - foot.y);
      if (dist <= effRadius) {
        totalDetected += 1;
        const dirX = dist > 1e-4 ? (egg.x - foot.x) / dist : 1;
        const dirY = dist > 1e-4 ? (egg.y - foot.y) / dist : 0;
        eggScentStrength = Math.max(0.28, Math.min(1, 1 - dist / Math.max(1, effRadius)));
        const band = dist < 56 ? 'precise' : dist < 145 ? 'clear' : 'weak';
        extraCues.push({
          id: this.storyEggCueId++,
          sourceId: 'story_broken_chicken_egg',
          originX: snout.x,
          originY: snout.y,
          targetX: egg.x,
          targetY: egg.y,
          dirX,
          dirY,
          strength: eggScentStrength,
          band,
          distance: dist,
          angleDeg: 0,
          remainingSeconds: 2.8,
          totalLifetimeSeconds: 2.8
        });
      }
    }

    for (const sc of this.wildlifeManager.microScheduler.getActiveScents()) {
      const windMul = this.windSystem.getScentMultiplier(sc.x, sc.y, foot.x, foot.y);
      const effRadius = sc.radius * windMul * humidityFactor;
      const dist = Math.hypot(sc.x - foot.x, sc.y - foot.y);
      if (dist <= effRadius) {
        totalDetected += 1;
        const dirX = dist > 1e-4 ? (sc.x - foot.x) / dist : 1;
        const dirY = dist > 1e-4 ? (sc.y - foot.y) / dist : 0;
        const strength = Math.max(0.22, Math.min(1, sc.strength * (1 - dist / Math.max(1, effRadius))));
        eggScentStrength = Math.max(eggScentStrength, strength);
        const band = dist < 52 ? 'precise' : dist < 125 ? 'clear' : 'weak';
        extraCues.push({
          id: this.storyEggCueId++,
          sourceId: sc.sourceId,
          originX: snout.x,
          originY: snout.y,
          targetX: sc.x,
          targetY: sc.y,
          dirX,
          dirY,
          strength,
          band,
          distance: dist,
          angleDeg: 0,
          remainingSeconds: 2.4,
          totalLifetimeSeconds: 2.4
        });
      }
    }
    if (extraCues.length > 0) {
      this.storyEggScentCues = extraCues.slice(0, 3);
    }

    // Check if near the chemical blue slug-pellet beet!
    const poisonSpot = this.worldDef.inspectableSpots.find((s) =>
      s.kind === 'poison_beet' && Math.hypot(s.x - foot.x, s.y - foot.y) <= 150);
    if (poisonSpot) {
      this.emitToast({
        message: getDictionary().food.poisonSniffWarn,
        tone: 'warn',
        durationMs: 3200
      });
      const unlocked = this.gameState.unlockNote('note_milk_and_poison');
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
      return;
    }

    // Check if sniffing on the lifeless gravel desert (Zone 3)!
    const onGravel = this.worldDef.gravelZones.some((z) => isPointInsideRect(foot.x, foot.y, z));
    if (onGravel && totalDetected === 0) {
      const [dirX, dirY] = DIRECTION8_UNIT_VECTORS[this.hedgehog.getFacing8()];
      this.scentFeedback.emitEmptySniff(snout.x, snout.y, dirX, dirY);
      this.emitToast({
        message: getDictionary().events.gravelDesertToast,
        tone: 'warn',
        durationMs: 3400
      });
      const unlocked = this.gameState.unlockNote('note_gravel_desert');
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
      return;
    }

    if (sniffOutcome.detected && sniffOutcome.strongest) {
      this.scentFeedback.playScentHitSound(sniffOutcome.strongest.signalStrength);
    } else if (eggScentStrength > 0) {
      this.scentFeedback.playScentHitSound(eggScentStrength);
    } else if (visibleMatches.length === 0) {
      const [dirX, dirY] = DIRECTION8_UNIT_VECTORS[this.hedgehog.getFacing8()];
      this.scentFeedback.emitEmptySniff(snout.x, snout.y, dirX, dirY);
    }

    const dict = getDictionary();
    if (totalDetected > 0) {
      this.emitToast({
        message: formatText(dict.events.sniffFoundCount, { count: totalDetected }),
        tone: 'info',
        durationMs: 2200
      });
      if (!this.windHintShown) {
        this.windHintShown = true;
        const unlockedWind = this.gameState.unlockNote('note_wind_scent');
        if (unlockedWind) this.notifyUnlockedNote(unlockedWind);
        this.persistState();
      }
    } else {
      this.emitToast({
        message: dict.events.sniffNoneFound,
        tone: 'info',
        durationMs: 1800
      });
    }
  }

  private updateHazardsAndWorld(
    deltaSeconds: number,
    foot: WorldPoint,
    inCover: boolean,
    wind: ReturnType<WindSystem['getState']>,
    weather: ReturnType<WeatherSeasonSystem['getProfile']>,
    movementRatio: number
  ): void {
    // Scent cues & foraging habitats (including brokenChickenEgg scent plume!)
    this.scentSystem.update(deltaSeconds);
    for (let i = this.storyEggScentCues.length - 1; i >= 0; i--) {
      this.storyEggScentCues[i]!.remainingSeconds -= deltaSeconds;
      if (this.storyEggScentCues[i]!.remainingSeconds <= 0) {
        this.storyEggScentCues.splice(i, 1);
      }
    }
    this.foragingHabitat.update(deltaSeconds, false);
    this.scentFeedback.render(
      [...this.scentSystem.getActiveCues(), ...this.storyEggScentCues],
      deltaSeconds
    );
    this.nearHiddenFood =
      !this.hedgehog.isDefending &&
      !this.climbController.getSnapshot() &&
      !this.waterSystem.isWet &&
      !this.foragingController.isActive()
        ? this.scentSystem.findNearestInteractable(foot.x, foot.y)
        : null;
    this.selectInteraction(foot);
    this.interactionMarker.update(deltaSeconds, this.interactionSelector.target);

    // Energy & Night clock
    this.energySystem.update(
      deltaSeconds,
      movementRatio,
      weather.energyDrainMultiplier,
      this.waterSystem.isWet
    );
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getWeightGrams()
    );

    const tutorialGrace =
      this.journey.stage === 0 &&
      ((this.gameState.missions.tutorial ?? 0) & (TUTORIAL_FLAGS.SNIFF | TUTORIAL_FLAGS.EAT)) !==
        (TUTORIAL_FLAGS.SNIFF | TUTORIAL_FLAGS.EAT);
    this.timeSystem.setNightDurationRealSeconds(this.journey.stage >= NEST_STAGE
      ? GAME_CONFIG.time.lastNightDurationRealSeconds : GAME_CONFIG.time.nightDurationRealSeconds);
    const timeEvents = this.timeSystem.update(tutorialGrace ? deltaSeconds * 0.35 : deltaSeconds);
    if (timeEvents.enteredSunriseWarning) {
      this.emitToast({
        message: getDictionary().events.sunriseWarningToast,
        tone: 'warn',
        durationMs: 4200
      });
    }
    if (timeEvents.reachedDaybreak) {
      this.handleDaybreakExpired();
      return;
    }

    // Zone discovery
    const newZone = getZoneAtPoint(this.worldDef.zones, foot.x, foot.y);
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      const unlocked = this.gameState.recordZoneEntered(newZone);
      if (unlocked) {
        this.notifyUnlockedNote(unlocked);
        this.persistState();
      }
    }

    // Gravel loud crunch check (alerts dog + shows ecological contrast once!)
    const speed =
      deltaSeconds > 0
        ? Math.hypot(foot.x - this.prevFootPos.x, foot.y - this.prevFootPos.y) / deltaSeconds
        : 0;
    const onGravel = this.worldDef.gravelZones.some((z) => isPointInsideRect(foot.x, foot.y, z));
    if (onGravel && speed > 28) {
      this.alertDogsAt(foot.x, foot.y, 260);
      if (!this.gravelHintShown) {
        this.gravelHintShown = true;
        this.emitToast({
          message: getDictionary().events.gravelDesertToast,
          tone: 'warn',
          durationMs: 3400
        });
        const unlocked = this.gameState.unlockNote('note_gravel_desert');
        if (unlocked) this.notifyUnlockedNote(unlocked);
        this.persistState();
      }
    }

    // Visible food & shelters
    this.updateFoodAndShelterVisuals(deltaSeconds, foot.x, foot.y);


    // Zone 3 Motion Lights (Lichtverschmutzung!)
    let illuminated = false;
    for (const light of this.motionLights) {
      const res = light.update(deltaSeconds, foot.x, foot.y);
      if (res.illuminatingPlayer) illuminated = true;
      if (res.justTriggered) {
        this.hedgehog.triggerStartled();
        this.alertDogsAt(foot.x, foot.y, 320);
        this.emitToast({
          message: getDictionary().events.motionLightToast,
          tone: 'warn',
          durationMs: 3400
        });
        const unlocked = this.gameState.unlockNote('note_light_pollution');
        if (unlocked) this.notifyUnlockedNote(unlocked);
        this.persistState();
      }
    }
    this.isPlayerIlluminated = illuminated;

    // Zone 3 Garden Nets (low entanglement vs. raised 20-cm hedgehog-safe net!)
    if (this.netStrugglesLeft <= 0) {
      for (const net of this.gardenNets) {
        const res = net.update(deltaSeconds, foot.x, foot.y);
        if (res === 'entangled') {
          this.netStrugglesLeft = 3;
          this.gameState.missions.lived = (this.gameState.missions.lived ?? 0) | LIVED_FLAGS.NET_ENTANGLED;
          this.hedgehog.clearManualCurl();
          this.hedgehog.stopMotion();
          this.alertDogsAt(foot.x, foot.y, 260);
          this.emitToast({
            message: getDictionary().events.netEntangledToast,
            tone: 'warn',
            durationMs: 3600
          });
          const unlocked = this.gameState.unlockNote('note_garden_net');
          if (unlocked) this.notifyUnlockedNote(unlocked);
          this.persistState();
        } else if (res === 'passed_raised') {
          this.emitToast({
            message: getDictionary().events.raisedNetToast,
            tone: 'good',
            durationMs: 3200
          });
          const unlocked = this.gameState.unlockNote('note_garden_net');
          if (unlocked) this.notifyUnlockedNote(unlocked);
          this.persistState();
        }
      }
    }

    // Unified Wildlife Events (Story Event 001 + Repeatable Ambient & Reactive Micro Events!)
    // Player keeps full control & camera, zero modal interruption!
    this.encounters?.update(foot.x, foot.y);
    this.syncTalkBadges(foot, this.time.now);
    this.pickups?.update(foot.x, foot.y, this.time.now);
    const microCtx = this.buildMicroEvalContext(foot, inCover);
    const unifiedTick = this.wildlifeManager.update(
      deltaSeconds,
      {
        night: this.gameState.night,
        nightPhase: this.timeSystem.getPhase(),
        elapsedNightMinutes: this.timeSystem.getElapsedSimulatedMinutes(),
        playerPosition: foot,
        playerZone: this.currentZone,
        coopAccessible: !this.coopEvent.isCoopClosed(),
        npcsAvailable: this.gardenDogs.length > 0
      },
      {
        night: this.gameState.night,
        nightPhase: this.timeSystem.getPhase(),
        playerPosition: foot,
        playerInCover: inCover,
        playerCurled: this.hedgehog.isCurled,
        playerZone: this.currentZone,
        solidColliders: this.builtWorld.solidColliders
      },
      microCtx
    );

    if (unifiedTick.allSounds.length > 0) {
      this.storyAudio.playEvents(unifiedTick.allSounds, foot);
      for (const s of unifiedTick.allSounds) {
        const isAtmospheric = s.soundClass === 'ambient_distant' || s.soundClass === 'environmental';
        const src: SoundSource = {
          id: isAtmospheric ? `wildlife_ambient:${s.kind}` : `wildlife:${s.kind}`,
          x: s.x,
          y: s.y,
          kind: s.hearingKind,
          // Purely distant ambient cues never spoof a reachable threat or food object!
          category: s.soundClass === 'ambient_distant' ? 'neutral' : s.category,
          intensity: s.intensity,
          range: s.range,
          active: true,
          continuous: true,
          cueInterval: 0.45
        };
        this.storySoundSources.set(src.id, { source: src, ttl: 0.65 });
      }
    }

    // Decay transient wildlife sound emitters & evaluate hedgehog spatial hearing cues
    const activeHearingSources: SoundSource[] = [];
    for (const [id, entry] of this.storySoundSources.entries()) {
      entry.ttl -= deltaSeconds;
      if (entry.ttl <= 0) {
        this.storySoundSources.delete(id);
      } else {
        activeHearingSources.push(entry.source);
      }
    }
    const hearingUpdate = this.hearingSystem.update(
      deltaSeconds,
      { x: foot.x, y: foot.y, facing: this.hedgehog.getFacing8() },
      activeHearingSources
    );
    this.lastHearingReadings = hearingUpdate.readings;
    this.hearingFeedback.update(deltaSeconds, foot.x, foot.y, hearingUpdate.cues);
    for (const cue of hearingUpdate.cues) {
      if (cue.category !== 'neutral' && (cue.level === 'danger' || (cue.drewAttention && cue.strength >= 0.48))) {
        this.hedgehog.triggerStartled(cue.bearing);
        break;
      }
    }

    // Sync Story Event & Micro Event visuals
    const eggQuery = this.coopEvent.getEggQuery();
    const eggSniffHighlighted =
      eggQuery.available &&
      this.hedgehog.isSniffing() &&
      Math.hypot(eggQuery.x - foot.x, eggQuery.y - foot.y) <=
        eggQuery.scentRadius *
          this.windSystem.getScentMultiplier(eggQuery.x, eggQuery.y, foot.x, foot.y) *
          weather.scentHumidityFactor;
    this.coopRenderer.sync(
      this.coopEvent.getRenderState(),
      deltaSeconds,
      eggSniffHighlighted
    );
    this.watchCoop(deltaSeconds);
    this.narrateFoxRaid(deltaSeconds);
    this.narrateWinter();
    this.syncGardenProps(unifiedTick.micro.visuals, foot);
    this.microEventRenderer.sync(unifiedTick.micro.visuals, this.fallenApples, this.getRainPuddles());
    this.observeGarden(unifiedTick.micro.visuals, foot, deltaSeconds);
    if (unifiedTick.persistRequested) {
      this.persistState();
    }

    // Zone 3 Garden Dogs (yields automatically while under story override; normal AI + curl defense resumes after!)
    for (const dog of this.gardenDogs) {
      const step = dog.update(
        deltaSeconds,
        foot.x,
        foot.y,
        inCover,
        illuminated,
        this.hedgehog.isCurled
      );
      if (step.barked) {
        const dp = dog.getPosition();
        this.storyAudio.playEvents(
          [
            {
              id: `dog_normal_bark_${Math.round(this.time.now)}`,
              kind: 'dog_single_bark',
              x: dp.x,
              y: dp.y,
              intensity: 0.9,
              range: 520,
              category: 'potential_threat',
              hearingKind: 'dog_bark'
            }
          ],
          foot
        );
      }
      if (step.wokeUp) {
        this.hedgehog.triggerStartled();
        this.emitToast({
          message: getDictionary().events.dogWokeToast,
          tone: 'warn',
          durationMs: 3000
        });
      }
      // Rolled up is no free pass: the dog noses and paws at the ball until it is pricked or bored.
      if (step.investigationStarted) {
        this.emitToast({ message: getDictionary().events.dogSniffsCurledToast, tone: 'warn', durationMs: 2800 });
      }
      if (step.pawedPlayer) {
        const pawPenalty = DOG_CURL_ENCOUNTER.pawEnergyPenalty;
        this.energySystem.applyPenalty(pawPenalty);
        this.gameState.syncResources(this.energySystem.getEnergy(), this.energySystem.getWeightGrams());
        this.cameras.main.shake(120, 0.004);
        this.emitToast({
          message: getDictionary().events.dogPawedCurledToast.replace('{penalty}', String(pawPenalty)),
          tone: 'warn',
          durationMs: 1800
        });
      }
      if (step.deterredByCurl) {
        const before = this.gameState.missions.lived ?? 0;
        this.gameState.missions.lived = before | LIVED_FLAGS.DOG_CURL_SURVIVED;
        if (this.gameState.missions.lived !== before) this.persistState();
        this.emitToast({ message: getDictionary().events.dogPrickedNoseToast, tone: 'good', durationMs: 3000 });
      }
      if (step.lostInterest) {
        const before = this.gameState.missions.lived ?? 0;
        this.gameState.missions.lived = before | LIVED_FLAGS.DOG_CURL_SURVIVED;
        if (this.gameState.missions.lived !== before) this.persistState();
        this.emitToast({ message: getDictionary().events.dogLostInterestToast, tone: 'good', durationMs: 2600 });
      }
      if (step.caughtPlayer) {
        this.prevFootPos = { x: foot.x, y: foot.y };
        this.handleHazardHit('dog');
        return;
      }
    }

    this.prevFootPos = { x: foot.x, y: foot.y };

    // Atmosphere, wind, weather, debug & HUD
    this.windOverlay.update(deltaSeconds, wind, this.cameras.main);
    // Rain sets in over dusk (ME-047 marks the first drops) instead of starting at full strength
    this.weatherOverlay.setRainIntensity(
      weather.kind === 'rain_night' ? Math.min(1, 0.12 + this.timeSystem.getElapsedSimulatedMinutes() / 75) : 1
    );
    this.weatherOverlay.update(deltaSeconds, weather, wind, this.cameras.main);
    this.updateAtmosphere(deltaSeconds);
    this.updateTerracePondVisuals(deltaSeconds, foot);
    this.renderDebugOverlay();
    this.emitHudSnapshot();
  }

  private alertDogsAt(x: number, y: number, radius: number): void {
    for (const dog of this.gardenDogs) {
      // Acute noise/threat preempts ambient dog micro events (ME-002/ME-013), never Story Event 001!
      if (!this.coopEvent.isRunning()) {
        this.wildlifeManager.actors.interruptForAcuteThreat(dog.id, 'dog_noise_alert');
      }
      if (dog.alertToNoise(x, y, radius)) {
        this.emitToast({
          message: getDictionary().events.dogWokeToast,
          tone: 'warn',
          durationMs: 3000
        });
      }
    }
  }

  private syncWeatherFoodAvailability(): void {
    const profile = this.weatherSystem.getProfile();
    const wormBoom = profile.wormBoom;
    const frost = profile.kind === 'first_frost';
    for (const [id, item] of this.foodItems) {
      if (this.foodSystem.isCollected(id)) {
        item.collect();
      } else if ((item.def.rainOnly && !wormBoom) || (frost && !item.def.frostSafe)) {
        item.stayAway();
      } else {
        item.restore();
      }
    }
  }

  private isFoodAvailable(item: FoodItem): boolean {
    if (!item.isAvailableForForaging()) return false;
    const profile = this.weatherSystem.getProfile();
    if (item.def.rainOnly && !profile.wormBoom) return false;
    if (profile.kind === 'first_frost' && !item.def.frostSafe) return false;
    return true;
  }

  private advanceForagingSequence(deltaSeconds: number, footX: number, footY: number): void {
    const tick = this.foragingController.update(deltaSeconds);
    const snap = tick.snapshot;
    this.hedgehog.applyForagingFrame(snap, deltaSeconds);

    if (snap.sourceId) {
      this.foragingHabitat.applySequenceVisual(snap.sourceId, snap, footX, footY);
    }

    const src = snap.sourceId
      ? this.worldDef.hiddenFoodSources.find((s) => s.id === snap.sourceId) ?? null
      : null;

    for (const fx of tick.triggeredFx) {
      if (!src) continue;
      const [dx, dy] = DIRECTION8_UNIT_VECTORS[snap.facing8];
      this.scentFeedback.emitForageMicroEffect(
        src.x,
        src.y,
        src.hideoutType,
        fx.kind,
        dx,
        dy,
        fx.intensity ?? 1
      );
    }

    if (tick.justRevealed && src) {
      this.scentSystem.revealInvestigation(src.id);
      const sounded = tick.triggeredFx.some(fx => fx.kind === 'reveal_pop');
      this.scentFeedback.emitInspectBurst(src.x, src.y, src.hideoutType, !sounded);
      this.emitToast({
        message: isTouchGameplayEnvironment() ? `${src.foodLabel} freigelegt! Tippe auf „Fressen“.`
          : `${src.foodLabel} freigelegt! Drücke [F] zum Fressen.`,
        tone: 'good',
        durationMs: 2400
      });
    }

    if (tick.justCompleted) {
      this.hedgehog.clearForagingFrame();
    }
  }

  private cancelActiveForaging(): void {
    const res = this.foragingController.interrupt();
    this.hedgehog.clearForagingFrame();
    if (res.wasActive && res.sourceId && !res.wasRevealed) {
      this.scentSystem.cancelInvestigation(res.sourceId);
      this.foragingHabitat.resetSource(res.sourceId);
    }
  }

  private onBarrierCrossed(barrier?: WorldBarrierDef): void {
    if (!barrier) return;
    if (barrier.interactionType === 'interact' || barrier.heightCm >= 11) {
      this.energySystem.consumeClimbCost();
      const unlocked = this.gameState.recordClimbCompleted();
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.emitToast({
        message:
          barrier.successHint ??
          formatText(getDictionary().barriers.climbSuccessToast, {
            label: barrier.label,
            cost: GAME_CONFIG.energy.climbEnergyCost
          }),
        tone: 'good',
        durationMs: 2800
      });
      this.persistState();
    }
  }

  private detectPassageCrossing(prev: WorldPoint, curr: WorldPoint): void {
    for (const barrier of this.worldDef.barriers) {
      if (!barrier.hasPassage || !barrier.passageGeometry) continue;
      if (this.shownPassages.has(barrier.id)) continue;
      const g = barrier.passageGeometry.geometry;
      const insideY = curr.y >= g.y - 6 && curr.y <= g.y + g.height + 6;
      const midX = g.x + g.width / 2;
      const crossedX =
        (prev.x < midX && curr.x >= midX) || (prev.x > midX && curr.x <= midX);
      if (insideY && crossedX) {
        this.shownPassages.add(barrier.id);
        const unlocked = this.gameState.recordHedgehogPassageUsed();
        this.emitToast({
          message: barrier.passageHint ?? getDictionary().barriers.passageToast,
          tone: 'good',
          durationMs: 3200
        });
        if (unlocked) this.notifyUnlockedNote(unlocked);
        this.persistState();
      }
    }
  }

  private checkCoverAndCanopies(footX: number, footY: number): boolean {
    let hidden = false;
    for (const bush of this.builtWorld.coverBushes) {
      const inside = isPointInsideRect(footX, footY, bush.zone);
      fade(bush.sprite, inside);
      if (inside) {
        hidden = true;
      }
    }

    for (const tree of this.builtWorld.overhangingCanopies) {
      fade(tree.sprite, isPointInsideRect(footX, footY, tree.canopyZone));
    }

    return hidden;
  }

  private findVisibleFoodInSniffRadius(
    footX: number,
    footY: number,
    humidityFactor = 1
  ): FoodItem[] {
    const out: FoodItem[] = [];
    for (const item of this.foodItems.values()) {
      if (!this.isFoodAvailable(item)) continue;
      const pos = item.getPosition();
      const windMul = this.windSystem.getScentMultiplier(pos.x, pos.y, footX, footY);
      const effectiveRadius = GAME_CONFIG.sniff.radius * windMul * humidityFactor;
      if (Math.hypot(pos.x - footX, pos.y - footY) <= effectiveRadius) {
        out.push(item);
      }
    }
    return out;
  }

  private findNearestUnsuitableShelter(
    footX: number,
    footY: number
  ): UnsuitableShelterSpotDef | null {
    for (const spot of this.worldDef.unsuitableShelters) {
      if (Math.hypot(spot.x - footX, spot.y - footY) <= spot.radius) {
        return spot;
      }
    }
    return null;
  }

  /** Tonight's rain puddles; the list only changes when a puddle forms or is drunk from. */
  private getRainPuddles(): readonly RainPuddle[] {
    const hollows = this.microHabitats?.puddleHollows ?? [];
    const key = `${this.gameState.night}:${this.consumedBonusPreyIds.size}`;
    if (this.rainPuddleCache.key !== key) {
      this.rainPuddleCache = {
        key,
        puddles: activeRainPuddles(hollows, this.gameState.night, (id) => this.consumedBonusPreyIds.has(id))
      };
    }
    return this.rainPuddleCache.puddles;
  }

  private findNearestRainPuddle(footX: number, footY: number): RainPuddle | null {
    let best: RainPuddle | null = null;
    let bestD: number = RAIN_PUDDLE.interactRadius;
    for (const p of this.getRainPuddles()) {
      const d = Math.hypot(p.x - footX, p.y - footY);
      if (d <= bestD) {
        best = p;
        bestD = d;
      }
    }
    return best;
  }

  private findNearestInspectableSpot(footX: number, footY: number): InspectableSpotDef | null {
    for (const spot of this.worldDef.inspectableSpots) {
      if (Math.hypot(spot.x - footX, spot.y - footY) <= spot.radius) {
        return spot;
      }
    }
    return null;
  }

  private updateFoodAndShelterVisuals(deltaSeconds: number, footX: number, footY: number): void {
    const sniffing = this.hedgehog.isSniffing();
    const sniffedIds = new Set<string>();

    if (sniffing) {
      const hum = this.weatherSystem.getProfile().scentHumidityFactor;
      for (const item of this.findVisibleFoodInSniffRadius(footX, footY, hum)) {
        sniffedIds.add(item.def.id);
      }
    }

    for (const [id, item] of this.foodItems) {
      const near = Math.abs(item.getPosition().x - footX) < PREY_AWAKE;
      if (near !== item.awake) {
        item.awake = near;
        if (near) this.scenery.wake(item.parts);
        else this.scenery.rest(item.parts);
      }
      if (item.isTemporarilyHidden()) item.waitInHiding(deltaSeconds, footX, footY);
      if (!near || !this.isFoodAvailable(item)) continue;
      item.setSniffHighlight(sniffing && sniffedIds.has(id));
      item.update(deltaSeconds, footX, footY);
    }

    const nearestShelter = this.shelterSystem.findNearestInteractable(footX, footY);
    const sniffedShelters = sniffing
      ? new Set(
          this.shelterSystem
            .findInRadius(footX, footY, GAME_CONFIG.sniff.shelterRadius)
            .map((m) => m.shelter.id)
        )
      : new Set<ShelterId>();

    for (const [id, shelter] of this.shelterEntities) {
      const isNear = nearestShelter?.shelter.id === id;
      if (isNear) {
        const wasNew = this.shelterSystem.markDiscovered(id);
        if (wasNew) {
          const unlocked = this.gameState.recordShelterDiscovered(id);
          if (unlocked) {
            this.notifyUnlockedNote(unlocked);
          }
          this.persistState();
        }
      }
      shelter.setHighlight(isNear || sniffedShelters.has(id));
      shelter.update(deltaSeconds);
    }
  }

  private consumeFoodAndNotify(id: string, foodType: FoodType, isHideout: boolean): void {
    const gain = this.energySystem.consumeFood(foodType);
    this.foodCollectedThisNight += 1;

    const unlocked = this.gameState.recordFoodCollected(
      id,
      foodType,
      gain.energy,
      gain.weightGrams,
      isHideout
    );

    const dict = getDictionary();
    if (gain.causedSluggishness) {
      this.hedgehog.triggerSluggish(GAME_CONFIG.player.snailSlowSeconds);
      this.emitToast({
        message: formatText(dict.food.snailSluggishToast, {
          grams: gain.weightGainedGrams
        }),
        tone: 'warn',
        durationMs: 3200
      });
    } else {
      this.emitToast({
        message: formatText(dict.food.collectedToast, {
          name: dict.food[foodType],
          energy: Math.round(gain.energyGained),
          grams: gain.weightGainedGrams
        }),
        tone: 'good',
        durationMs: 2600
      });
    }

    this.checkWeightMilestones(gain.weightGrams);
    if (unlocked) {
      this.notifyUnlockedNote(unlocked);
    }
    this.persistState();
  }

  private checkWeightMilestones(weightGrams: number): void {
    const dict = getDictionary();
    const milestones: Array<[number, string]> = [
      [400, dict.events.weightMilestone400],
      [500, dict.events.weightMilestone500],
      [600, dict.events.weightMilestone600]
    ];
    for (const [threshold, message] of milestones) {
      if (weightGrams >= threshold && !this.announcedMilestones.has(threshold)) {
        this.announcedMilestones.add(threshold);
        this.time.delayedCall(900, () => {
          this.emitToast({ message, tone: 'good', durationMs: 3400 });
        });
      }
    }
  }

  private handleInteraction(footX: number, footY: number): void {
    if (this.encounters?.interact(footX, footY)) return;
    const index = this.journey.storyAt({x: footX, y: footY});
    if (index >= 0) {
      // Meeting Toni is separate from solving his puzzle and earning a reward.
      if (index === 4 && !this.gameState.missions.metToni) {
        this.gameState.missions.metToni = true;
        this.persistState();
      }
      this.openModal({type: 'story', answered: this.gameState.missions.answeredCalls ?? 0, trails: this.gameState.missions.trails ?? 0, index, portrait: this.journey.portrait(index)});
      return;
    }
    const nestAction = this.journey.interact({x: footX, y: footY});
    if (nestAction) {
      this.persistState();
      if (nestAction === 'winter') this.beginWinter();
      return;
    }
    const target = this.interactionSelector.target;
    if (!target) return;
    const { kind } = target;

    // 1. Collect already-revealed hidden prey
    if (kind === 'hidden_food' && this.nearHiddenFood && this.nearHiddenFood.kind === 'collect') {
      const collected = this.scentSystem.collectDiscoveredFood(
        this.nearHiddenFood.source.id,
        footX,
        footY
      );
      if (collected) {
        this.foragingHabitat.markCollected(collected.id);
        this.scentFeedback.emitCollectBurst(collected.x, collected.y);
        this.consumeFoodAndNotify(collected.id, collected.foodType, true);
      }
      return;
    }

    // 1b. Consume opportunistic `brokenChickenEgg` from Wildlife Story Event 001!
    const egg = this.coopEvent.getEggQuery();
    if (kind === 'egg' && egg.available) {
      if (this.coopEvent.consumeEgg()) {
        this.storyEggScentCues = [];
        this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
        this.consumeFoodAndNotify('story_broken_chicken_egg', 'brokenChickenEgg', false);
        this.queueScene(scriptScene(FOX_COOP_SCENES.egg));
      }
      return;
    }

    // 2. Catch visible v9 prey creature (or ME-001 uncovered bonus beetle!)
    if (kind === 'food' && target.id.startsWith('micro_bonus:')) {
      const bonusId = target.id.slice('micro_bonus:'.length);
      const consumed = this.wildlifeManager.microScheduler.consumeBonusPrey(
        bonusId,
        this.microWorldBridge
      );
      if (consumed) {
        this.consumeFoodAndNotify(consumed.id, consumed.foodType, false);
      }
      return;
    }

    const visibleFood = kind === 'food' ? this.foodItems.get(target.id) : undefined;
    if (visibleFood && this.isFoodAvailable(visibleFood)) {
      const collected = this.foodSystem.collect(visibleFood.def.id);
      if (collected) {
        visibleFood.collect();
        this.consumeFoodAndNotify(collected.id, collected.type, false);
      }
      return;
    }

    // 3. Dig / rummage / probe a hidden hideout
    if (kind === 'hideout' && this.nearHiddenFood && this.nearHiddenFood.kind === 'inspect') {
      const src = this.scentSystem.beginInvestigation(
        this.nearHiddenFood.source.id,
        footX,
        footY
      );
      if (src) {
        const started = this.foragingController.start(
          src,
          footX,
          footY,
          this.hedgehog.getFacing8()
        );
        if (started) {
          this.hedgehog.applyForagingFrame(started, 0);
        }
      }
      return;
    }

    // 4. Climb or inspect physical barrier
    if (
      (kind === 'climb' || kind === 'barrier') &&
      this.nearBarrierContact &&
      (this.nearBarrierContact.assessment.interaction === 'interact' ||
        this.nearBarrierContact.assessment.interaction === 'inspect')
    ) {
      const barrierDef = this.worldDef.barriers.find(
        (b) => b.id === this.nearBarrierContact?.barrier.id
      );

      if (this.nearBarrierContact.plan) {
        const started = this.climbController.start(this.nearBarrierContact, true);
        if (started) {
          this.hedgehog.applyClimbSnapshot(
            started,
            barrierDef ? barrierDef.geometry.y + barrierDef.geometry.height : undefined
          );
          if (started.plan.outcome === 'failed' && barrierDef) {
            this.handleBarrierInspectFeedback(barrierDef);
          }
          return;
        }
      }

      if (barrierDef) {
        this.handleBarrierInspectFeedback(barrierDef);
        return;
      }
    }

    // 5. Suitable Day Shelter (Semi-Level Goal!)
    const shelterMatch =
      kind === 'shelter' ? this.shelterSystem.findNearestInteractable(footX, footY) : null;
    if (shelterMatch) {
      const shelter = shelterMatch.shelter;
      const unlocked = this.gameState.recordShelterDiscovered(shelter.id);
      if (unlocked) {
        this.notifyUnlockedNote(unlocked);
      }
      this.persistState();

      this.openModal({
        type: 'shelter',
        shelterId: shelter.id,
        isNight1BirthNest: this.gameState.night === 1 && shelter.id === 'shelter_birth_nest',
        isTopShelter: Boolean(shelter.isTopShelter),
        isNewStageShelter: shelter.id !== this.gameState.lastShelterId
      });
      return;
    }

    // 6. Unsuitable Day Shelter spot
    const unsuitable =
      kind === 'unsuitable_shelter' ? this.findNearestUnsuitableShelter(footX, footY) : null;
    if (unsuitable) {
      this.emitToast({
        message: unsuitable.rejectionMessage,
        tone: 'warn',
        durationMs: 3800
      });
      const unlocked = this.gameState.unlockNote('note_day_shelter');
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
      return;
    }

    // 6b. Rain puddle (ME-050): one drink per puddle and night
    const puddle = kind === 'puddle' ? this.findNearestRainPuddle(footX, footY) : null;
    if (puddle) {
      const dict = getDictionary();
      if (puddle.drunk) {
        this.emitToast({ message: dict.food.puddleAlreadyDrunkToast, tone: 'info', durationMs: 2600 });
      } else {
        const gained = this.energySystem.restoreEnergy(RAIN_PUDDLE.drinkRestore);
        this.consumedBonusPreyIds.add(puddleDrunkFlag(this.gameState.night, puddle.id));
        this.gameState.syncResources(this.energySystem.getEnergy(), this.energySystem.getWeightGrams());
        this.emitToast({
          message: formatText(dict.food.puddleDrinkToast, { energy: Math.round(gained) }),
          tone: 'good',
          durationMs: 3200
        });
      }
      this.persistState();
      return;
    }

    // 7. Ecology inspectable spots (apples, milk bowl, water bowl, poison beet, road curb)
    const spot = kind === 'spot' ? this.findNearestInspectableSpot(footX, footY) : null;
    if (spot) {
      const dict = getDictionary();
      if (spot.kind === 'fallen_apples') {
        this.emitToast({ message: dict.food.fallenAppleToast, tone: 'info', durationMs: 3800 });
        const unlocked = this.gameState.unlockNote('note_apple_myth');
        if (unlocked) this.notifyUnlockedNote(unlocked);
      } else if (spot.kind === 'milk_bowl') {
        this.gameState.missions.lived = (this.gameState.missions.lived ?? 0) | LIVED_FLAGS.MILK_BOWL;
        this.energySystem.applyPenalty(GAME_CONFIG.energy.milkBowlPenalty);
        this.hedgehog.triggerSluggish(4.0);
        this.emitToast({ message: dict.food.milkBowlToast, tone: 'warn', durationMs: 3800 });
        const unlocked = this.gameState.unlockNote('note_milk_and_poison');
        if (unlocked) this.notifyUnlockedNote(unlocked);
      } else if (spot.kind === 'water_bowl') {
        const gained = this.waterBowlUsedThisNight
          ? 0
          : this.energySystem.restoreEnergy(GAME_CONFIG.energy.waterBowlRestore);
        this.waterBowlUsedThisNight = true;
        this.emitToast({
          message:
            gained > 0
              ? formatText(dict.food.waterBowlToast, { energy: Math.round(gained) })
              : 'Dein Durst ist schon gelöscht – frisches Wasser tut gut!',
          tone: 'good',
          durationMs: 3200
        });
        const unlocked = this.gameState.unlockNote('note_milk_and_poison');
        if (unlocked) this.notifyUnlockedNote(unlocked);
      } else if (spot.kind === 'poison_beet') {
        this.gameState.missions.lived = (this.gameState.missions.lived ?? 0) | LIVED_FLAGS.POISON_PREY;
        this.energySystem.applyPenalty(GAME_CONFIG.energy.poisonPreyPenalty);
        this.hedgehog.triggerSluggish(5.0);
        this.emitToast({ message: dict.food.poisonPreyToast, tone: 'warn', durationMs: 3800 });
        const unlocked = this.gameState.unlockNote('note_milk_and_poison');
        if (unlocked) this.notifyUnlockedNote(unlocked);
      } else if (spot.kind === 'road_curb') {
        this.emitToast({ message: dict.barriers.roadCurbToast, tone: 'info', durationMs: 3600 });
      }
      this.persistState();
    }
  }

  private handleBarrierInspectFeedback(barrierDef: WorldBarrierDef): void {
    const dict = getDictionary();
    if (barrierDef.type === 'window-well') {
      this.emitToast({
        message: barrierDef.blockedHint ?? dict.barriers.windowWellToast,
        tone: 'warn',
        durationMs: 3800
      });
      const unlocked = this.gameState.unlockNote('note_window_well');
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
      return;
    }

    if (barrierDef.blockedHint) {
      this.emitToast({
        message: barrierDef.blockedHint,
        tone: 'warn',
        durationMs: 3600
      });
    }
    const noteId: NoteId =
      barrierDef.type === 'fence' ? 'note_hedge_corridor' : 'note_climb_limits';
    const unlocked = this.gameState.unlockNote(noteId);
    if (unlocked) this.notifyUnlockedNote(unlocked);
    this.persistState();
  }

  private handleHazardHit(source: 'mower' | 'dog'): void {
    const penalty =
      source === 'mower'
        ? GAME_CONFIG.energy.mowerHitEnergyPenalty
        : GAME_CONFIG.energy.dogCatchEnergyPenalty;
    const weightPenalty =
      source === 'mower'
        ? GAME_CONFIG.energy.mowerHitWeightPenaltyGrams
        : GAME_CONFIG.energy.dogCatchWeightPenaltyGrams;
    this.energySystem.applyPenalty(penalty, weightPenalty);
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getWeightGrams()
    );
    this.hedgehog.clearManualCurl();
    this.netStrugglesLeft = 0;
    this.cameras.main.shake(240, 0.009);
    if (source === 'mower') {
      this.gameState.unlockNote('note_robot_mower');
    }
    this.persistState();

    this.openModal({
      type: 'hazard_hit',
      source,
      energyPenalty: penalty,
      weightPenaltyGrams: weightPenalty
    });
  }

  private handleDaybreakExpired(): void {
    const penalty = GAME_CONFIG.energy.sunriseEnergyPenalty;
    this.energySystem.applyPenalty(penalty);
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getWeightGrams()
    );
    this.hedgehog.clearManualCurl();
    this.netStrugglesLeft = 0;
    const foot = this.hedgehog.getFootPosition();
    this.wildlifeManager.onDaybreak(this.buildMicroEvalContext(foot, this.hedgehog.isInCover()));
    this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
    this.microEventRenderer.sync([], this.fallenApples, this.getRainPuddles());
    this.persistState();

    this.openModal({
      type: 'daybreak_penalty',
      energyPenalty: penalty
    });
  }

  private openModal(payload: ModalPayload): void {
    if (this.phoneViewport && (payload.type === 'pause' || payload.type === 'notes')) {
      // The snowflake starts a conversation when it lands. Freeze it with the dialogue.
      this.tweens.pauseAll();
      this.encounters?.pause();
    } else this.encounters?.stop();
    this.storyAudio.modal(payload.type);
    this.activeModalOpen = true;
    this.modalLockRemaining = 0.2;
    this.timeSystem.setPaused(true);
    this.hedgehog.stopMotion();
    this.game.events.emit(GAME_EVENTS.OPEN_MODAL, payload);
  }

  private closeModal(): void {
    this.storyAudio.resume();
    if (this.phoneViewport) this.tweens.resumeAll();
    this.activeModalOpen = false;
    this.modalLockRemaining = 0.2;
    this.timeSystem.setPaused(false);
    this.game.events.emit(GAME_EVENTS.CLOSE_MODAL);
    if (!this.coopShot) this.encounters?.resume();
  }

  private recoverAtLastShelter(resetClock = false): void {
    const safeShelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
    this.hedgehog.setFootPosition(safeShelter.spawnX, safeShelter.spawnY);
    this.waterSystem.place({ x: safeShelter.spawnX, y: safeShelter.spawnY }, 'e');
    this.prevFootPos = { x: safeShelter.spawnX, y: safeShelter.spawnY };
    this.netStrugglesLeft = 0;
    for (const dog of this.gardenDogs) {
      if (!dog.isUnderStoryOverride()) dog.reset();
    }
    for (const mower of this.robotMowers) mower.reset();
    if (resetClock) this.timeSystem.resetNight();
    this.persistState();
    this.closeModal();
  }

  private handleModalAction = (action: ModalAction): void => {
    switch (action.type) {
      case 'name':
        if (names[action.index]) {
          this.gameState.missions.nameIndex = action.index;
          this.persistState();
          this.queueScene([{kind: 'think', text: nameComments[action.index]!}]);
        }
        break;
      case 'story_later':
        this.journey.deferStory(action.index);
        this.closeModal();
        break;
      case 'story_reward': {
        if (action.index !== this.journey.storyAt(this.hedgehog.getFootPosition()) || action.index < 0) return;
        const bit = 1 << action.index;
        const missions = this.gameState.missions;
        missions.stories = (missions.stories ?? 0) | bit;
        this.closeModal();
        if (action.moss) {
          missions.moss = (missions.moss ?? 0) | bit;
          this.persistState();
          this.emitToast({message: 'Weiches Moos · 10 g weniger Gewichtsverlust im Winter', tone: 'good', durationMs: 3000});
        } else {
          this.consumeFoodAndNotify('story_beetle_' + action.index, 'ground_beetle', false);
        }
        break;
      }
      case 'hibernate':
        this.gameState.missions.spring = this.energySystem.getWeightGrams() >= winterMinimum(this.gameState.missions.moss ?? 0);
        this.persistState();
        this.showWinter('spring');
        break;
      case 'retry_winter':
        this.gameState.missions.spring = false;
        this.energySystem.applyRestRecovery(true);
        this.gameState.completeNightAtShelter(
          this.gameState.lastShelterId, this.energySystem.getEnergy(), this.energySystem.getWeightGrams()
        );
        this.startNewNightAtLastShelter();
        this.closeModal();
        this.persistState();
        break;
      case 'resume':
        this.closeModal();
        break;

      case 'open_pause':
        this.openModal({
          type: 'pause',
          discoveredNotes: [...this.gameState.discoveredNotes],
          goalText: this.getCurrentGoalText()
        });
        break;

      case 'open_notes':
        this.openModal({
          type: 'notes', lived: this.gameState.missions.lived ?? 0, landscapes: this.gameState.missions.landscapes ?? 0, flora: this.gameState.missions.flora ?? 0, stage: this.journey.stage, answered: this.gameState.missions.answeredCalls ?? 0, name: this.journey.name, hero: this.heroPortrait, trails: this.gameState.missions.trails ?? 0, stories: this.gameState.missions.stories ?? 0, moss: this.gameState.missions.moss ?? 0, observed: [...(this.gameState.missions.observed ?? [])], winter: this.gameState.missions.winter ?? 0, winter2: this.gameState.missions.winter2 ?? 0,
          discoveredNotes: [...this.gameState.discoveredNotes],
          conversations: this.conversationLog
        });
        break;

      case 'sleep_at_shelter': {
        const completedNight = this.gameState.night;
        const foodThisNight = this.foodCollectedThisNight;
        const gramsGained = this.energySystem.getWeightGrams() - this.weightAtNightStart;
        const shelter = this.shelterSystem.getShelterById(action.shelterId);

        this.energySystem.applyRestRecovery(Boolean(shelter.isTopShelter));
        const footNow = this.hedgehog.getFootPosition();
        this.wildlifeManager.onDaybreak(this.buildMicroEvalContext(footNow, this.hedgehog.isInCover()));
        this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
        this.microEventRenderer.sync([], this.fallenApples, this.getRainPuddles());
        const previousStage = this.journey.stage;
        this.journey.restAt(action.shelterId);
        this.gameState.completeNightAtShelter(
          action.shelterId,
          this.energySystem.getEnergy(),
          this.energySystem.getWeightGrams()
        );
        this.persistState();

        const tip = nightThought(action.shelterId, this.gameState.missions, foodThisNight, this.gameState.stats);

        this.openModal({
          nextChapter: this.journey.stage > previousStage ? chapterTitles[this.journey.stage] : undefined,
          type: 'night_transition', name: this.journey.name, hero: this.heroPortrait,
          completedNight,
          nextNight: this.gameState.night,
          foodCollectedThisNight: foodThisNight,
          gramsGainedThisNight: gramsGained,
          moss: this.gameState.missions.moss ?? 0,
          energy: Math.round(this.energySystem.getEnergy()),
          weightGrams: this.energySystem.getWeightGrams(),
          targetWinterWeightGrams: GAME_CONFIG.energy.targetWinterWeightGrams,
          shelterId: action.shelterId,
          tip
        });
        break;
      }

      case 'confirm_night_transition': {
        this.startNewNightAtLastShelter();
        this.closeModal();
        break;
      }

      case 'confirm_daybreak_restart': {
        this.recoverAtLastShelter(true);
        break;
      }

      case 'confirm_fox_recover': {
        this.recoverAtLastShelter(false);
        break;
      }

      case 'reset_save': {
        this.saveSystem.reset();
        this.closeModal();
        this.scene.stop(SCENE_KEYS.UI);
        this.scene.restart({ loadSaved: false, audioContext: StoryEventAudio.startContext() });
        break;
      }

      case 'return_to_menu': {
        this.persistState();
        this.activeModalOpen = false;
        this.scene.stop(SCENE_KEYS.UI);
        this.scene.start(SCENE_KEYS.MENU);
        break;
      }
    }
  };

  private handleDebugAction = (action: DebugAction): void => {
    switch (action.type) {
      case 'cycle_speed': {
        const scale = this.timeSystem.cycleDebugTimeScale();
        this.emitToast({
          message: `Debug: Spieluhr ${scale}x`,
          tone: 'info',
          durationMs: 1400
        });
        break;
      }
      case 'reset_night': {
        this.timeSystem.resetNight();
        this.emitToast({
          message: 'Debug: Nacht auf 20:00 Uhr zurückgesetzt',
          tone: 'info',
          durationMs: 1500
        });
        break;
      }
      case 'toggle_food_markers':
        this.debugShowFoodMarkers = !this.debugShowFoodMarkers;
        break;
      case 'toggle_colliders':
        this.debugShowColliders = !this.debugShowColliders;
        break;
      case 'story_force_start': {
        this.storyManager.forceStart(this.coopEvent.id);
        this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
        this.persistState();
        break;
      }
      case 'story_reset': {
        this.storyManager.resetEvent(this.coopEvent.id);
        for (const dog of this.gardenDogs) {
      if (!dog.isUnderStoryOverride()) dog.reset();
    }
        this.storyEggScentCues = [];
        this.storySoundSources.clear();
        this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
        this.persistState();
        break;
      }
      case 'story_skip_phase': {
        this.storyManager.skipToPhase(this.coopEvent.id);
        this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
        this.persistState();
        break;
      }
      case 'story_toggle_debug':
        this.debugShowStoryOverlay = !this.debugShowStoryOverlay;
        break;
      case 'story_spawn_egg': {
        this.coopEvent.spawnBrokenEggForQa();
        this.coopRenderer.sync(this.coopEvent.getRenderState(), 0, false);
        this.persistState();
        break;
      }
      case 'story_dog_detect_player': {
        const dog = this.gardenDogs[0];
        if (!dog) break;
        const foot = this.hedgehog.getFootPosition();
        if (!dog.forceDetectPlayer(foot.x, foot.y)) {
          this.emitToast({
            message: 'QA: Hund verfolgt gerade priorisiert den Steinmarder (Override aktiv).',
            tone: 'info',
            durationMs: 2200
          });
        }
        break;
      }
      case 'story_teleport_coop': {
        const spot = {
          x: this.worldDef.martenCoopEvent.waypoints.eggDropPoint.x,
          y: this.worldDef.martenCoopEvent.waypoints.eggDropPoint.y + 62
        };
        this.hedgehog.setFootPosition(spot.x, spot.y);
        this.waterSystem.place(spot, 'n');
        this.prevFootPos = { ...spot };
        this.currentZone = getZoneAtPoint(this.worldDef.zones, spot.x, spot.y);
        break;
      }
      case 'micro_select_prev': {
        const total = Math.max(1, this.wildlifeManager.microRegistry.getAll().length);
        this.debugSelectedMicroIndex = (this.debugSelectedMicroIndex - 1 + total) % total;
        break;
      }
      case 'micro_select_next': {
        const total = Math.max(1, this.wildlifeManager.microRegistry.getAll().length);
        this.debugSelectedMicroIndex = (this.debugSelectedMicroIndex + 1) % total;
        break;
      }
      case 'micro_force_start': {
        const defs = this.wildlifeManager.microRegistry.getAll();
        const def = defs[this.debugSelectedMicroIndex % Math.max(1, defs.length)];
        if (!def) break;
        const foot = this.hedgehog.getFootPosition();
        const ctx = this.buildMicroEvalContext(foot, this.hedgehog.isInCover());
        const res = this.wildlifeManager.microScheduler.forceStart(def.id, ctx);
        if (res.started && res.sounds?.length) {
          this.storyAudio.playEvents(res.sounds, foot);
        } else if (!res.started) {
          this.emitToast({
            message: `QA ${def.id}: ${res.reason ?? 'Start fehlgeschlagen'}`,
            tone: 'warn',
            durationMs: 2400
          });
        }
        break;
      }
      case 'micro_abort': {
        const defs = this.wildlifeManager.microRegistry.getAll();
        const def = defs[this.debugSelectedMicroIndex % Math.max(1, defs.length)];
        if (!def) break;
        const foot = this.hedgehog.getFootPosition();
        this.wildlifeManager.microScheduler.abortEvent(
          def.id,
          'qa_abort',
          this.buildMicroEvalContext(foot, this.hedgehog.isInCover())
        );
        break;
      }
      case 'micro_reset_cooldowns': {
        this.wildlifeManager.microScheduler.resetCooldowns();
        break;
      }
      case 'micro_toggle_scheduler': {
        const next = !this.wildlifeManager.microScheduler.isEnabled();
        this.wildlifeManager.microScheduler.setEnabled(next);
        break;
      }
      case 'micro_cycle_seed': {
        const seeds = [0x16e10077, 0x20260001, 0x42424242, 0x99887766];
        const curr = this.wildlifeManager.microScheduler.getSeed();
        const idx = seeds.indexOf(curr);
        this.wildlifeManager.microScheduler.setSeed(seeds[(idx + 1) % seeds.length]!);
        break;
      }
      case 'micro_toggle_overlay':
        this.debugShowMicroOverlay = !this.debugShowMicroOverlay;
        break;
      case 'micro_toggle_kind': {
        const defs = this.wildlifeManager.microRegistry.getAll();
        const def = defs[this.debugSelectedMicroIndex % Math.max(1, defs.length)];
        if (!def) break;
        const kind = def.eventKind ?? (def.triggerMode === 'audioOnly' ? 'audioOnly' : def.triggerMode);
        this.wildlifeManager.microScheduler.toggleKindDisabled(kind);
        break;
      }
      case 'micro_cycle_rarity_filter': {
        const order = ['all', 'common', 'uncommon', 'rare', 'very_rare', 'seasonal'] as const;
        const curr = this.wildlifeManager.microScheduler.getRarityFilter();
        const idx = order.indexOf(curr);
        this.wildlifeManager.microScheduler.setRarityFilter(order[(idx + 1) % order.length]!);
        break;
      }
      case 'micro_cycle_sim_weather': {
        const order = [null, 'late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'] as const;
        const curr = this.wildlifeManager.microScheduler.getSimulatedConditions().weather;
        const idx = order.indexOf(curr);
        this.wildlifeManager.microScheduler.setSimulatedConditions({
          weather: order[(idx + 1) % order.length]!
        });
        break;
      }
      case 'micro_cycle_sim_phase': {
        const order: ReadonlyArray<NightPhase | null> = [null, 'DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'];
        const curr = this.wildlifeManager.microScheduler.getSimulatedConditions().nightPhase;
        const idx = order.indexOf(curr);
        this.wildlifeManager.microScheduler.setSimulatedConditions({
          nightPhase: order[(idx + 1) % order.length]!
        });
        break;
      }
      case 'micro_toggle_habitats':
        this.debugShowHabitatOverlay = !this.debugShowHabitatOverlay;
        break;
      case 'micro_reset_sim':
        this.wildlifeManager.microScheduler.setSimulatedConditions({ weather: null, nightPhase: null });
        this.wildlifeManager.microScheduler.setRarityFilter('all');
        break;
    }
  };

  private handleTouchAxis = (payload: { x: number; y: number }): void => {
    this.inputController.setVirtualAxis(payload.x, payload.y);
  };

  private handleTouchAction = (action: TouchAction): void => {
    if (action === 'sniff') this.inputController.queueVirtualSniff();
    else if (action === 'interact') this.inputController.queueVirtualInteract();
    else if (action === 'curl') this.inputController.queueVirtualCurl();
    else this.inputController.setVirtualSense(action === 'sense_start');
  };

  private startNewNightAtLastShelter(): void {
    this.foodCollectedThisNight = 0;
    this.waterBowlUsedThisNight = false;
    this.weightAtNightStart = this.energySystem.getWeightGrams();
    this.timeSystem.resetNight();
    this.windSystem.setNight(this.gameState.night);
    const nextWeather = this.weatherSystem.setStage(this.journey.stage);
    this.foodSystem.resetForNewNight();
    this.syncWeatherFoodAvailability();
    this.scentSystem.reset();
    this.foragingHabitat.resetAll();
    this.foragingController.reset();
    this.climbController.reset();
    this.terracePondChallenge.resetForNewNight();
    this.terracePondRipples = [];

    const shelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
    this.hedgehog.setFootPosition(shelter.spawnX, shelter.spawnY);
    this.waterSystem.place({ x: shelter.spawnX, y: shelter.spawnY }, 'e');
    this.prevFootPos = { x: shelter.spawnX, y: shelter.spawnY };
    for (const dog of this.gardenDogs) {
      if (!dog.isUnderStoryOverride()) dog.reset();
    }
    for (const mower of this.robotMowers) mower.reset();
    this.cameras.main.fadeIn(450, 12, 18, 16);

    this.time.delayedCall(650, () => {
      this.emitToast({
        message: `${nextWeather.icon} ${nextWeather.label}`,
        tone: 'info',
        durationMs: 3200
      });
    });
  }

  private updateAtmosphere(deltaSeconds: number): void {
    const lighting = this.timeSystem.getLightingState();
    const foot = this.hedgehog.getFootPosition();
    this.atmosphere.update(deltaSeconds, lighting, foot.x, foot.y);
    const showFireflies = this.weatherSystem.getProfile().kind === 'late_summer';
    this.builtWorld.fireflyEmitter.setAlpha(showFireflies ? lighting.fireflyVisibility : 0);
  }

  private renderDebugOverlay(): void {
    this.debugGraphics.clear();
    if (!this.debugEnabled) {
      return;
    }

    if (this.debugShowColliders) {
      this.debugGraphics.lineStyle(1, 0xff6b6b, 0.85);
      for (const rect of this.builtWorld.solidColliders) {
        this.debugGraphics.strokeRect(rect.x, rect.y, rect.width, rect.height);
      }

      this.debugGraphics.lineStyle(1.5, 0xf2c94c, 0.9);
      for (const rect of this.barrierSystem.getCollisionRects()) {
        this.debugGraphics.strokeRect(rect.x, rect.y, rect.width, rect.height);
      }

      this.debugGraphics.lineStyle(1.5, 0x5cc8ff, 0.9);
      for (const rect of this.waterSystem.barriers.getCollisionRects()) {
        this.debugGraphics.strokeRect(rect.x, rect.y, rect.width, rect.height);
      }

      this.debugGraphics.lineStyle(1, 0x62e884, 0.85);
      for (const zone of this.worldDef.coverZones) {
        this.debugGraphics.strokeRect(zone.x, zone.y, zone.width, zone.height);
      }

      const pBody = this.hedgehog.sprite.body as Phaser.Physics.Arcade.Body;
      this.debugGraphics.lineStyle(1.5, 0x5ce1ff, 1);
      this.debugGraphics.strokeRect(pBody.x, pBody.y, pBody.width, pBody.height);
    }

    if (this.debugShowFoodMarkers) {
      for (const item of this.foodItems.values()) {
        if (!this.isFoodAvailable(item)) continue;
        const pos = item.getPosition();
        const color = item.def.type === 'garden_snail' ? 0xd8a852 : 0x48dbfb;
        this.debugGraphics.lineStyle(2, color, 0.95);
        this.debugGraphics.strokeCircle(pos.x, pos.y, 11);
      }
      for (const src of this.worldDef.hiddenFoodSources) {
        if (this.scentSystem.getStatus(src.id) === 'collected') continue;
        this.debugGraphics.lineStyle(2, 0xff9ff3, 0.95);
        this.debugGraphics.strokeRect(src.x - 8, src.y - 8, 16, 16);
      }
      const egg = this.coopEvent.getEggQuery();
      if (egg.available) {
        this.debugGraphics.lineStyle(2, 0xffe066, 1);
        this.debugGraphics.strokeCircle(egg.x, egg.y, 14);
        this.debugGraphics.lineStyle(1, 0xffe066, 0.35);
        this.debugGraphics.strokeCircle(egg.x, egg.y, egg.scentRadius);
      }
    }

    if (this.debugShowStoryOverlay) {
      const snap = this.coopEvent.getSnapshot();
      // 1. All 8 configurable event waypoints
      for (const wp of snap.waypoints) {
        const col = wp.active ? 0xffe066 : 0x5ce1ff;
        this.debugGraphics.lineStyle(wp.active ? 2 : 1.2, col, 0.95);
        this.debugGraphics.strokeCircle(wp.x, wp.y, wp.active ? 9 : 6);
        this.debugGraphics.lineBetween(wp.x - 4, wp.y, wp.x + 4, wp.y);
        this.debugGraphics.lineBetween(wp.x, wp.y - 4, wp.x, wp.y + 4);
      }
      // 2. Active NPC steering vectors
      for (const target of snap.npcTargets) {
        const col = target.npcId === 'marten' ? 0xff75d8 : 0xff9f43;
        this.debugGraphics.lineStyle(2, col, 0.92);
        this.debugGraphics.lineBetween(target.from.x, target.from.y, target.to.x, target.to.y);
        this.debugGraphics.fillStyle(col, 0.95);
        this.debugGraphics.fillCircle(target.to.x, target.to.y, 3.5);
      }
      // 3. Spatial sound emitter rings + hearing diagnostics
      for (const em of snap.soundEmitters) {
        this.debugGraphics.lineStyle(1, 0xaeeafb, 0.55);
        this.debugGraphics.strokeCircle(em.x, em.y, em.range);
        this.debugGraphics.fillStyle(0xaeeafb, 0.85);
        this.debugGraphics.fillCircle(em.x, em.y, 3);
      }
      drawHearingDiagnostics(this.debugGraphics, this.lastHearingReadings, true);
    }

    if (this.debugShowMicroOverlay) {
      const foot = this.hedgehog.getFootPosition();
      const diag = this.wildlifeManager.microScheduler.getDiagnostics(
        this.buildMicroEvalContext(foot, this.hedgehog.isInCover())
      );

      // 1. Active Micro-Event waypoints & shelters
      for (const wp of diag.activeWaypoints) {
        const col = wp.kind === 'shelter' ? 0x62e884 : 0xc084fc;
        this.debugGraphics.lineStyle(1.6, col, 0.95);
        this.debugGraphics.strokeCircle(wp.x, wp.y, 7);
        this.debugGraphics.lineBetween(wp.x - 4, wp.y, wp.x + 4, wp.y);
      }

      // 2. Highlight active Micro-Event anchors / reserved NPCs
      for (const entry of diag.entries) {
        if (entry.lifecycle === 'RUNNING' && entry.anchor) {
          this.debugGraphics.lineStyle(2, 0xfbbf24, 0.95);
          this.debugGraphics.strokeCircle(entry.anchor.x, entry.anchor.y, 16);
        }
      }

      // 3. Active Micro-Event scent & sound emission radii
      for (const sc of diag.activeScents) {
        this.debugGraphics.lineStyle(1.2, 0xfde047, 0.55);
        this.debugGraphics.strokeCircle(sc.x, sc.y, sc.radius);
        this.debugGraphics.fillStyle(0xfde047, 0.9);
        this.debugGraphics.fillCircle(sc.x, sc.y, 3);
      }
      for (const snd of diag.recentSounds) {
        this.debugGraphics.lineStyle(1, 0x7dd3fc, 0.45);
        this.debugGraphics.strokeCircle(snd.x, snd.y, snd.range);
      }
    }

    if (this.debugShowHabitatOverlay) {
      const h = this.microHabitats;
      const foot = this.hedgehog.getFootPosition();
      const inView = (pt: { x: number; y: number }): boolean =>
        Math.hypot(pt.x - foot.x, pt.y - foot.y) <= 380;

      // Deadwood (brown-orange), Apple trees / orchard (red-gold), Lanterns (amber), Wildflowers (lime), Hedges (emerald)
      this.debugGraphics.lineStyle(1.4, 0xd97706, 0.85);
      for (const d of h.deadwoodSpots) {
        if (inView(d)) this.debugGraphics.strokeRect(d.x - 9, d.y - 9, 18, 18);
      }
      this.debugGraphics.lineStyle(1.4, 0xef4444, 0.85);
      for (const t of h.appleTrees) {
        if (inView(t)) this.debugGraphics.strokeCircle(t.x, t.y, 16);
      }
      this.debugGraphics.lineStyle(1.4, 0xfacc15, 0.85);
      for (const l of h.lanterns) {
        if (inView(l)) this.debugGraphics.strokeCircle(l.x, l.y, 13);
      }
      this.debugGraphics.lineStyle(1.2, 0x84cc16, 0.72);
      for (const w of h.wildflowerPatches) {
        if (inView(w)) this.debugGraphics.strokeCircle(w.x, w.y, 8);
      }
      this.debugGraphics.lineStyle(1.2, 0x38bdf8, 0.8);
      for (const wb of h.waterBodies) {
        if (inView(wb)) this.debugGraphics.strokeRect(wb.rect.x, wb.rect.y, wb.rect.width, wb.rect.height);
      }
      this.debugGraphics.lineStyle(1.1, 0xa855f7, 0.65);
      for (const lz of h.leafZones) {
        this.debugGraphics.strokeRect(lz.x, lz.y, lz.width, lz.height);
      }
    }
  }

  /** Chooses what the interaction key or button acts on. */
  private selectInteraction(foot: WorldPoint): void {
    const choice = this.interactionSelector;
    this.nearbyStory = undefined;
    if (
      this.hedgehog.isDefending ||
      this.netStrugglesLeft > 0 ||
      this.waterSystem.isWet ||
      this.waterSystem.isTransitioning ||
      this.climbController.getSnapshot() ||
      this.foragingController.isActive()
    ) {
      choice.clear();
      return;
    }
    // Same priority as handleInteraction. Don't mark prey under an animal or
    // nest when the gold button would actually start that interaction.
    const talk = this.encounters?.nearbyInteractable(foot.x, foot.y);
    if (talk) {
      const read = talk.note?.trim() && !talk.lines.length;
      this.nearbyStory = {
        action: read ? 'read' : 'talk',
        prompt: (read ? '[F] Lesen · ' : '[F] Sprechen · ') + encounterLabel(talk.asset)
      };
    } else {
      const story = stories[this.journey.storyAt(foot)];
      const nest = !story && this.journey.nestAction(foot);
      if (nest && nest.action === 'hibernate' && this.snowfall) {
        choice.clear();
        return;
      }
      if (story) this.nearbyStory = { action: 'inspect', prompt: '[F] ' + story.title };
      if (nest) this.nearbyStory = { action: nest.action, prompt: '[F] ' + nest.prompt };
    }
    if (this.nearbyStory) {
      choice.clear();
      return;
    }
    choice.begin(foot.x, foot.y, this.hedgehog.getFacing8());

    const hidden = this.nearHiddenFood;
    if (hidden) {
      choice.consider(
        hidden.kind === 'collect' ? 'hidden_food' : 'hideout',
        hidden.source.id,
        hidden.source.x,
        hidden.source.y
      );
    }
    const egg = this.coopEvent.getEggQuery();
    if (egg.available && Math.hypot(egg.x - foot.x, egg.y - foot.y) <= egg.interactRadius) {
      choice.consider('egg', 'egg', egg.x, egg.y);
    }
    for (const [id, item] of this.foodItems) {
      if (!this.isFoodAvailable(item)) continue;
      const pos = item.getPosition();
      if (Math.hypot(pos.x - foot.x, pos.y - foot.y) <= GAME_CONFIG.player.interactionRadius) {
        choice.consider('food', id, pos.x, pos.y);
      }
    }
    for (const bonus of this.wildlifeManager.microScheduler.getActiveBonusPreys()) {
      if (Math.hypot(bonus.x - foot.x, bonus.y - foot.y) <= GAME_CONFIG.player.interactionRadius) {
        choice.consider('food', `micro_bonus:${bonus.id}`, bonus.x, bonus.y);
      }
    }
    const contact = this.nearBarrierContact;
    if (contact) {
      const { interaction } = contact.assessment;
      if (interaction === 'interact' || interaction === 'inspect') {
        const g = contact.barrier.geometry;
        choice.consider(
          interaction === 'interact' ? 'climb' : 'barrier',
          contact.barrier.id,
          Phaser.Math.Clamp(foot.x, g.x, g.x + g.width),
          Phaser.Math.Clamp(foot.y, g.y, g.y + g.height)
        );
      }
    }
    const shelter = this.shelterSystem.findNearestInteractable(foot.x, foot.y)?.shelter;
    if (shelter) choice.consider('shelter', shelter.id, shelter.x, shelter.y);
    const unsuitable = this.findNearestUnsuitableShelter(foot.x, foot.y);
    if (unsuitable) choice.consider('unsuitable_shelter', unsuitable.id, unsuitable.x, unsuitable.y);
    const spot = this.findNearestInspectableSpot(foot.x, foot.y);
    if (spot) choice.consider('spot', spot.id, spot.x, spot.y);
    const puddle = this.findNearestRainPuddle(foot.x, foot.y);
    if (puddle) choice.consider('puddle', puddle.id, puddle.x, puddle.y);
  }

  private getInteractionAction(): InteractionAction | null {
    if (this.netStrugglesLeft > 0) return 'struggle';
    if (this.hedgehog.isDefending || this.climbController.getSnapshot() ||
      this.foragingController.isActive() || this.waterSystem.isTransitioning) return null;
    if (this.waterSystem.isWet) {
      const plan = this.nearWaterContact?.plan;
      if (!plan) return null;
      return plan.outcome === 'failed' ? 'inspect' : 'swim_exit';
    }
    if (this.nearbyStory) return this.nearbyStory.action;
    const target = this.interactionSelector.target;
    switch (target?.kind) {
      case undefined:
        return null;
      case 'hidden_food':
      case 'egg':
      case 'food':
        return 'eat';
      case 'hideout':
        return 'dig';
      case 'climb':
        return 'climb';
      case 'shelter':
        return 'nest';
      case 'puddle':
        return 'drink';
      case 'spot':
        return this.worldDef.inspectableSpots.find((s) => s.id === target?.id)?.kind === 'water_bowl'
          ? 'drink'
          : 'inspect';
      default:
        return 'inspect';
    }
  }

  /** The garden darkens a little while the senses button is held, so scent and sound cues stand out. */
  private updateSenseVeil(deltaSeconds: number, sensing: boolean): void {
    const veil = this.senseVeil;
    const goal = sensing ? MOBILE_CONTROLS.senseDim : 0;
    if (!sensing && !veil.visible) return;
    const alpha = veil.alpha + (goal - veil.alpha) * Math.min(1, deltaSeconds * 9);
    const { midPoint } = this.cameras.main;
    veil.setPosition(midPoint.x, midPoint.y).setAlpha(alpha).setVisible(sensing || alpha > 0.01);
  }

  private computeInteractionPrompt(): string | null {
    if (this.netStrugglesLeft > 0) {
      return `[F] Freirütteln aus Gartennetz (noch ${this.netStrugglesLeft}×)`;
    }
    if (this.hedgehog.isDefending) {
      return '[C] Aus der Stachelkugel ausrollen';
    }
    if (this.waterSystem.isWet) {
      const bodyId = this.waterSystem.getSnapshot().bodyId;
      if (bodyId === GARDEN_POND.id || bodyId === TERRACE_POND.id) {
        if (!this.nearWaterContact || this.waterSystem.isTransitioning) return null;
        return this.nearWaterContact.assessment.passability === 'blocked'
          ? '[F] Steiles Ufer prüfen'
          : bodyId === TERRACE_POND.id
            ? 'Holzrampe / Sandufer · Weiter ans Land'
            : 'Flaches Ufer · Weiter ans Land';
      }
      if (this.lakes.owns(this.waterSystem.getSnapshot().bodyId)) {
        return this.nearWaterContact ? '[F] Ufer prüfen' : 'Schwimmt …';
      }
      return this.nearWaterContact ? '[F] Über Ufer / Holzrampe aussteigen' : 'Schwimmt … (Holzrampe im Osten!)';
    }
    if (this.climbController.getSnapshot()) {
      return 'Klettert …';
    }
    if (this.foragingController.isActive()) {
      return 'Wühlt nach Beute …';
    }

    if (this.waterSystem.isTransitioning) return null;
    if (this.nearbyStory) return this.nearbyStory.prompt;
    const target = this.interactionSelector.target;
    if (!target) return null;
    const foot = this.hedgehog.getFootPosition();
    const { kind } = target;
    const dict = getDictionary();
    if ((kind === 'hidden_food' || kind === 'hideout') && this.nearHiddenFood) {
      return this.nearHiddenFood.kind === 'collect'
        ? formatText(dict.food.eatPrompt, { name: this.nearHiddenFood.source.foodLabel })
        : formatText(dict.food.investigatePrompt, {
            place: this.nearHiddenFood.source.hideoutLabel
          });
    }

    if (kind === 'egg') {
      return formatText(dict.food.eatPrompt, { name: dict.food.brokenChickenEgg });
    }

    if (kind === 'food' && target.id.startsWith('micro_bonus:')) {
      return formatText(dict.food.eatPrompt, { name: dict.food.ground_beetle });
    }

    const visibleFood = kind === 'food' ? this.foodItems.get(target.id) : undefined;
    if (visibleFood) {
      return formatText(dict.food.eatPrompt, { name: dict.food[visibleFood.def.type] });
    }

    if ((kind === 'climb' || kind === 'barrier') && this.nearBarrierContact) {
      const def = this.worldDef.barriers.find(
        (b) => b.id === this.nearBarrierContact?.barrier.id
      );
      if (def) {
        if (this.nearBarrierContact.assessment.interaction === 'interact') {
          return formatText(dict.barriers.climbPrompt, {
            label: def.label,
            height: Math.round(this.nearBarrierContact.assessment.heightCm)
          });
        }
        if (this.nearBarrierContact.assessment.interaction === 'inspect') {
          return formatText(dict.barriers.inspectPrompt, { label: def.label });
        }
      }
    }

    const shelter =
      kind === 'shelter' ? this.shelterSystem.findNearestInteractable(foot.x, foot.y) : null;
    if (shelter) {
      return formatText(dict.shelters.inspectPrompt, {
        name: dict.shelters[shelter.shelter.id]
      });
    }

    const unsuitable =
      kind === 'unsuitable_shelter' ? this.findNearestUnsuitableShelter(foot.x, foot.y) : null;
    if (unsuitable) {
      return formatText(dict.shelters.unsuitableInspectPrompt, { label: unsuitable.label });
    }

    if (kind === 'puddle') {
      return dict.food.puddlePrompt;
    }

    const spot = kind === 'spot' ? this.findNearestInspectableSpot(foot.x, foot.y) : null;
    if (spot) {
      switch (spot.kind) {
        case 'fallen_apples':
          return dict.food.fallenApplePrompt;
        case 'milk_bowl':
          return dict.food.milkBowlPrompt;
        case 'water_bowl':
          return dict.food.waterBowlPrompt;
        case 'poison_beet':
          return dict.food.poisonPreyPrompt;
        case 'road_curb':
          return dict.barriers.roadCurbPrompt;
      }
    }

    return null;
  }

  private getCurrentGoalText(): string {
    const boss = this.robotMowers[0]?.boss;
    const p = this.hedgehog.getFootPosition();
    const goal = this.journey.guide(p, boss?.hud ? boss.target : undefined);
    if (p.x < 350 && !this.gameState.missions.foundFirstFood) return isTouchGameplayEnvironment()
      ? 'Schnüffle nach Futter und folge der Duftspur.' : 'WASD zum Laufen · [E] Schnüffeln · [F] Fressen';
    if (this.journey.trailAt(p) >= 0) return 'Kleine Spuren! Schnüffle hier.';
    if (this.coopEvent.isRunning() && !this.coopView?.visible && !this.waterSystem.isWet && !boss?.hud)
      return 'Aufruhr am Hühnerstall · Schnüffeln zum Zuschauen';
    return goal;
  }

  private showWinter(type: 'winter' | 'spring'): void {
    this.openModal({
      stories: this.gameState.missions.stories ?? 0, moss: this.gameState.missions.moss ?? 0,
      name: this.journey.name, hero: this.heroPortrait, portraits: stories.map((_, i) => this.journey.portrait(i)),
      trails: this.gameState.missions.trails ?? 0,
      lived: this.gameState.missions.lived ?? 0,
      metToni: this.gameState.missions.metToni,
      observedCount: this.gameState.missions.observed?.length ?? 0,
      eggsEaten: this.gameState.stats.eggsEaten,
      foxDeterred: this.gameState.stats.foxDeterred,
      usedPassage: this.gameState.missions.usedHedgehogPassage,
      type, answered: this.gameState.missions.answeredCalls ?? 0, grams: this.energySystem.getWeightGrams(), insulation: this.journey.insulation,
      night: this.gameState.night, meals: this.gameState.stats.totalFoodCollected,
      notes: this.gameState.discoveredNotes.length
    });
  }

  private updateTerracePondVisuals(dt: number, foot: WorldPoint): void {
    this.terracePondTime += dt;
    const g = this.terracePondFx.clear();
    const r = TERRACE_POND.geometry;
    if (foot.x < r.x - 480 || foot.x > r.x + r.width + 480) return;

    const t = this.terracePondTime;
    // 1. Animated Waal-fed current streaks flowing west-southwest across the pond
    for (let i = 0; i < 9; i++) {
      const u = ((r.width - 36 - ((t * 15 + i * 37) % (r.width - 36))) + (r.width - 36)) % (r.width - 36);
      const v = ((t * 9 + i * 19) % (r.height - 28));
      const x = r.x + 18 + u;
      const y = r.y + 14 + v;
      const alpha = 0.22 + 0.16 * Math.sin(t * 2.5 + i);
      g.lineStyle(1.5, 0xa8e8dc, alpha).lineBetween(x + 8, y - 3, x - 4, y + 2);
    }

    // 2. Floating lily-pad breath & beetle pockets
    TERRACE_POND_TREATS.forEach((treat, idx) => {
      const bob = Math.sin(t * 2.6 + idx * 1.9) * 1.5;
      const px = treat.x;
      const py = treat.y + bob;
      const available = this.terracePondChallenge.isTreatAvailable(treat.id);
      if (available) {
        const pulse = (t * 0.85 + idx * 0.33) % 1;
        g.lineStyle(1.5, 0xffe494, (1 - pulse) * 0.65)
          .strokeEllipse(px, py + 1, 16 + pulse * 18, 10 + pulse * 11);
      }
      // Crisp floating lily pad
      g.fillStyle(0x164144, 0.55).fillEllipse(px, py + 3, 18, 10);
      g.fillStyle(0x3a6f3a).fillEllipse(px, py, 17, 10);
      g.fillStyle(0x6fa246).fillEllipse(px - 1, py - 1, 13, 7);
      g.fillStyle(0x205967).fillTriangle(px, py, px + 8, py - 2, px + 8, py + 2);
      if (available) {
        // Glossy golden-bronze water beetle treat perched on the pad
        g.fillStyle(0x2d241b).fillEllipse(px - 2, py - 2, 7, 5);
        g.fillStyle(0xd8a346).fillEllipse(px - 2, py - 3, 5, 3);
        g.fillStyle(0xfff1b8).fillRect(Math.round(px - 4), Math.round(py - 4), 2, 1);
      }
    });

    // 3. Startled emerald pond frog resting on its lily pad or leaping to the reeds
    const frog = this.terracePondChallenge.frogSnapshot();
    if (frog.visible) {
      g.fillStyle(0x143c41, 0.5).fillEllipse(frog.x, frog.y + 3, 11, 5);
      const fy = frog.y - frog.jumpHeight;
      g.fillStyle(0x2f6a34).fillEllipse(frog.x, fy, 9, 6);
      g.fillStyle(0x6db34a).fillEllipse(frog.x, fy - 1, 7, 4);
      g.fillStyle(0xffe17d).fillRect(Math.round(frog.x - 3), Math.round(fy - 3), 2, 2);
      g.fillRect(Math.round(frog.x + 1), Math.round(fy - 3), 2, 2);
    }

    // 4. Two tiny iridescent blue dragonflies skimming above the pond
    for (let d = 0; d < 2; d++) {
      const dx = r.x + r.width * (0.34 + d * 0.34) + Math.sin(t * (1.3 + d * 0.4) + d * 2.1) * 44;
      const dy = r.y + r.height * 0.48 + Math.cos(t * (2.1 - d * 0.3) + d) * 26;
      const wing = 3 + Math.sin(t * 28 + d) * 1.5;
      g.fillStyle(0xc8f4ff, 0.65).fillEllipse(dx, dy - 1, wing * 2.4, 2);
      g.fillStyle(0x49b7e8).fillRect(Math.round(dx - 3), Math.round(dy - 1), 6, 2);
    }

    // 5. Expanding splash ripples
    this.terracePondRipples = this.terracePondRipples.filter((rip) => {
      rip.age += dt;
      if (rip.age >= 0.85) return false;
      const k = rip.age / 0.85;
      g.lineStyle(2, rip.color, 1 - k).strokeEllipse(rip.x, rip.y, 10 + k * 42, 6 + k * 24);
      return true;
    });
  }

  private pondHud(foot: WorldPoint): EncounterHud | null {
    const bodyId = this.waterSystem.getSnapshot().bodyId;
    if (bodyId && this.lakes.owns(bodyId)) return this.lakes.hud(bodyId);
    if (bodyId === TERRACE_POND.id) {
      return this.terracePondChallenge.hud(foot);
    }
    if (bodyId !== GARDEN_POND.id) return null;
    const nearFarBank = this.pondFromWest ? foot.x > wx(3130) : foot.x < wx(3014);
    const seconds = Math.ceil(25 - this.pondSeconds);
    const atSand = nearFarBank && (this.pondFromWest ? Math.abs(foot.y - 616) < 24 : Math.abs(foot.y - 730) < 30);
    const cue = atSand ? (this.pondFromWest ? 'Flaches Ufer · Nach rechts schwimmen' : 'Flaches Ufer · Nach links schwimmen')
      : this.pondSeconds > 12
      ? (this.pondFromWest ? 'Suche das Schilf rechts oben' : 'Suche das Schilf links unten')
      : nearFarBank ? 'Hohe Steine? Folge dem Ufer zum Sand.'
      : 'Finde das flache Ufer ' + (this.pondFromWest ? 'rechts' : 'links');
    return {name:'Seerosenteich · ' + seconds + ' s', cue,
      progress: 1 - this.pondSeconds / 25, danger: seconds <= 7};
  }

  private emitHudSnapshot(): void {
    const foot = this.hedgehog.getFootPosition();
    const tileSize = this.worldDef.tileSize;
    const clock = this.timeSystem.getClockDisplay();
    const wind = this.windSystem.getState();
    const weather = this.weatherSystem.getProfile();
    const journeyProgress = this.journey.progress(foot.x, this.shelterSystem.getShelterById('shelter_birth_nest').spawnX);

    const tutorial = evaluateFirstGardenTutorial({
      stage: this.journey.stage,
      mask: this.gameState.missions.tutorial ?? 0,
      touch: isTouchGameplayEnvironment(),
      playerX: foot.x,
      callActive: this.journey.hasNearbyCall,
      foxAlert: false,
      foxDistance: Infinity
    });
    this.rememberLesson(tutorial?.memory);

    const snapshot: HudSnapshot = {
      energy: this.energySystem.getEnergy(),
      maxEnergy: GAME_CONFIG.energy.maxEnergy,
      weightGrams: this.energySystem.getWeightGrams(),
      hero: this.heroPortrait,
      moss: this.gameState.missions.moss ?? 0,
      nestLeaves: this.journey.insulation,
      carryingLeaf: this.journey.carryingLeaf,
      buildingNest: this.journey.stage === NEST_STAGE,
      targetWinterWeightGrams: GAME_CONFIG.energy.targetWinterWeightGrams,
      isWinterReady: this.energySystem.isWinterReady(),
      isLowEnergy: this.energySystem.isLowEnergy(),
      isExhausted: this.energySystem.isExhausted(),
      isCurled: this.hedgehog.isCurled,
      isSluggish: this.hedgehog.isSluggish(),
      night: this.gameState.night,
      clockFormatted: clock.formatted,
      remainingSimulatedMinutes: this.timeSystem.getRemainingSimulatedMinutes(),
      phase: this.timeSystem.getPhase(),
      nightProgress: this.timeSystem.getProgress(),
      zoneId: this.currentZone,
      landscape: landscapeAt(foot).title,
      placeCard: this.journeyMoments.card,
      coopShot: this.coopShot,
      discovery: this.journey.discovery,
      encounter: this.pondHud(foot) ?? this.robotMowers[0]?.boss.hud ?? this.journey.crossing.hud,
      tutorial,
      journeyProgress,
      discoveredShelters: [...this.gameState.discoveredShelters],
      weatherIcon: weather.icon,
      weatherLabel: weather.shortLabel,
      windArrow: wind.arrow,
      windLabel: wind.label,
      goalText: this.getCurrentGoalText(),
      isInCover: this.hedgehog.isInCover(),
      isSniffing: this.hedgehog.isSniffing(),
      isSwimming: this.waterSystem.isWet || this.waterSystem.isTransitioning,
      isClimbing: Boolean(this.climbController.getSnapshot()),
      isDigging: this.foragingController.isActive(),
      isEntangled: this.netStrugglesLeft > 0,
      isIlluminated: this.isPlayerIlluminated,
      interactionPrompt: this.activeModalOpen ? null : this.computeInteractionPrompt(),
      interaction: this.activeModalOpen ? null : this.getInteractionAction(),
      discoveredNotes: [...this.gameState.discoveredNotes],
      debug: {
        enabled: this.debugEnabled,
        fps: Math.round(this.game.loop.actualFps),
        gameObjectCount: this.children.length + this.scenery.size,
        playerX: Math.round(foot.x),
        playerY: Math.round(foot.y),
        tileX: Math.floor(foot.x / tileSize),
        tileY: Math.floor(foot.y / tileSize),
        phase: this.timeSystem.getPhase(),
        timeScale: this.timeSystem.getTimeScale(),
        energy: Math.round(this.energySystem.getEnergy()),
        weightGrams: this.energySystem.getWeightGrams(),
        foxState: this.coopEvent.isCompleted() ? 'fort' : `Stall ${this.coopEvent.getPhase()}`,
        foxDistance: Math.round(Math.hypot(this.coopEvent.getRenderState().marten.x - foot.x,
          this.coopEvent.getRenderState().marten.y - foot.y)),
        inCover: this.hedgehog.isInCover(),
        windLabel: `${weather.shortLabel} / ${wind.label}`,
        showFoodMarkers: this.debugShowFoodMarkers,
        showColliders: this.debugShowColliders,
        showStoryDebug: this.debugShowStoryOverlay,
        storyEventState: this.coopEvent.getSnapshot().summary,
        microDebug: this.buildMicroDebugSummary(foot),
        speed: Math.round(this.playerSpeed),
        facing: this.hedgehog.getFacing8(),
        interactionTarget: this.interactionSelector.target?.id ?? null
      }
    };

    this.game.events.emit(GAME_EVENTS.HUD_UPDATE, snapshot);
  }

  /**
   * Story beats from the living garden: the first close sighting of a micro event becomes a thought,
   * and the road, owl, badger and late journey stages unlock their nature notes.
   */
  private observeGarden(visuals: Parameters<ObservationTracker['update']>[0], foot: { x: number; y: number }, dt: number): void {
    const seen = this.observations.update(visuals, foot, dt);
    if (seen && this.journey.think(seen.line)) {
      this.observations.confirm(seen.id);
      const unlocked = seen.note ? this.gameState.unlockNote(seen.note) : null;
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
    }
    for (const note of journeyNotes(foot, this.journey.stage, this.journey.crossing.cleared)) {
      const unlocked = this.gameState.unlockNote(note);
      if (unlocked) this.notifyUnlockedNote(unlocked);
    }
  }

  private notifyUnlockedNote(noteId: NoteId): void {
    const dict = getDictionary();
    const entry = dict.notes.entries[noteId];
    this.emitToast({
      message: formatText(dict.events.newNoteUnlocked, { title: entry.title }),
      tone: 'good',
      durationMs: 3600
    });
  }

  /** Safe viewport bounds for comic bubbles: stays inside the displayed canvas, below the HUD bar and clear of mobile thumbs. */
  private comicBubbleBounds(): BubbleBounds {
    // The full-screen touch UI already has its new bounds on a turn of the phone.
    // During that frame Phaser can still be fitting the previous canvas into it.
    const rect = this.phoneViewport
      ? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
      : this.game.canvas.getBoundingClientRect();
    const left = Math.max(10, rect.left + 10);
    const right = Math.min(window.innerWidth - 10, rect.right - 10);
    const readouts = document.querySelector('.journey-status') ?? document.querySelector('.journey-bar');
    const top = Math.max(rect.top + 10, (readouts?.getBoundingClientRect().bottom ?? 4) + 8);
    let bottom = Math.min(window.innerHeight - 10, rect.bottom - 10);
    // Short landscapes use a fixed reading area. On taller screens the controls' resting
    // positions leave the same safe space for speech whichever hand steers.
    const room = thumbSpace();
    if (room) bottom = Math.min(bottom, room.top);
    return { left, top, right, bottom };
  }

  /** Projects a world actor's head and feet into CSS viewport pixels for anchoring a comic bubble. */
  private projectSpeaker(x: number, y: number, headHeight: number): BubbleAnchor {
    const rect = this.phoneViewport ? this.scale.canvasBounds : this.game.canvas.getBoundingClientRect();
    const head = worldToViewport(x, y - headHeight, this.cameras.main, rect);
    const foot = worldToViewport(x, y + 4, this.cameras.main, rect);
    return { x: head.x, y: head.y, footY: foot.y };
  }

  /** Finds the world position and head height of the speaking character for bubbles and two-shot framing. */
  private resolveSpeakerWorld(line: Line, item: Placement, sceneSpeaker?: Line): { x: number; y: number; headHeight: number } | null {
    const kind = line.kind ?? 'say';
    if (kind === 'caption') return null;

    const foot = this.hedgehog.getFootPosition();
    const hedgehogWorld = () => ({ x: foot.x, y: foot.y, headHeight: 26 });

    if (kind === 'think' || kind === 'memory') return hedgehogWorld();

    if (kind === 'sound') {
      if (isSelfSound(line.text)) return hedgehogWorld();
      if (item.asset && item.asset !== 'hedgehog') return this.placementWorld(item);
      if (sceneSpeaker) return this.resolveSpeakerWorld(sceneSpeaker, item) ?? hedgehogWorld();
      return hedgehogWorld();
    }

    const who = line.who ?? '';
    const assetId = line.face || line.speaker || item.asset;

    if (who === 'Ich' || who === 'Die Nase' || (assetId === 'hedgehog' && who !== 'Igel Pop')) {
      return hedgehogWorld();
    }

    // The Kuhdashians stand on the cow pasture as landmark sprites.
    if (who === 'Kim Kuhdashian' && this.cowLandmarks[0]) {
      const cow = this.cowLandmarks[0];
      if (Math.hypot(cow.x - foot.x, cow.y - foot.y) < 560) return { x: cow.x, y: cow.y, headHeight: 58 };
    }
    if (who === 'Milka Kunis' && this.cowLandmarks[1]) {
      const cow = this.cowLandmarks[1];
      if (Math.hypot(cow.x - foot.x, cow.y - foot.y) < 560) return { x: cow.x, y: cow.y, headHeight: 58 };
    }

    // Active placed encounter (editor preview or placed NPC / notice board).
    if (item.asset && (!line.speaker || line.speaker === item.asset || assetId === item.asset)) {
      return this.placementWorld(item);
    }

    const NEAR_LIMIT = 560;
    // WinterQuestion actors drawn in the world (Buddel Spencer, Fledi, Hasi & Bad Bunny, Rehhanna, Sau'l Goodman, ...).
    let bestActor: { sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; dist: number } | null = null;
    for (const [actor, sprite] of this.winterActorSprites) {
      if (actor.asset !== assetId && actor.asset !== line.speaker) continue;
      if (!sprite.visible) continue;
      const dist = Math.hypot(sprite.x - foot.x, sprite.y - foot.y);
      if (dist < NEAR_LIMIT && (!bestActor || dist < bestActor.dist)) {
        bestActor = { sprite, dist };
      }
    }
    if (bestActor) {
      return { x: bestActor.sprite.x, y: bestActor.sprite.y, headHeight: Math.max(24, bestActor.sprite.displayHeight * 0.78) };
    }

    // Placed world encounters matching this speaker (e.g. Katzy Perry, Käpt'n Jack Spatz, Dalai Lahm follow-up scenes).
    let bestPlaced: { p: Placement; img: Phaser.GameObjects.Image; dist: number } | null = null;
    for (const [p, img] of this.placedImages) {
      if (p.asset !== assetId && p.asset !== line.speaker) continue;
      if (!img.visible) continue;
      const dist = Math.hypot(p.x - foot.x, p.y - foot.y);
      if (dist < NEAR_LIMIT && (!bestPlaced || dist < bestPlaced.dist)) {
        bestPlaced = { p, img, dist };
      }
    }
    if (bestPlaced) {
      return { x: bestPlaced.p.x, y: bestPlaced.p.y, headHeight: Math.max(24, bestPlaced.img.displayHeight * 0.78) };
    }

    // Farmyard dog (Kläff Bezos after the fox raid at the chicken coop).
    if (assetId === 'dog') {
      let bestDog: { x: number; y: number; dist: number } | null = null;
      for (const dog of this.gardenDogs) {
        const pos = dog.getPosition();
        const dist = Math.hypot(pos.x - foot.x, pos.y - foot.y);
        if (dist < NEAR_LIMIT && (!bestDog || dist < bestDog.dist)) bestDog = { x: pos.x, y: pos.y, dist };
      }
      if (bestDog) return { x: bestDog.x, y: bestDog.y, headHeight: 44 };
    }

    // Story animals (Rosi, Elon Maus, Kläff Bezos, Falter White, Igel Pop), the oak owl and the glade badger.
    const journeyAnchor = this.journey?.actorAnchor(assetId, who);
    if (journeyAnchor && Math.hypot(journeyAnchor.x - foot.x, journeyAnchor.y - foot.y) < NEAR_LIMIT) {
      return { x: journeyAnchor.x, y: journeyAnchor.y, headHeight: Math.max(24, journeyAnchor.height * 0.78) };
    }

    // Fallback to the active placement itself (e.g. silent critter or scenery speaking for another voice).
    if (item.asset) return this.placementWorld(item);
    return null;
  }

  /** Finds the speaking character in the world and returns its screen anchor for the comic bubble. */
  private resolveSpeakerAnchor(line: Line, item: Placement, sceneSpeaker?: Line): BubbleAnchor | null {
    const pos = this.resolveSpeakerWorld(line, item, sceneSpeaker);
    return pos ? this.projectSpeaker(pos.x, pos.y, pos.headHeight) : null;
  }

  private placementWorld(item: Placement): { x: number; y: number; headHeight: number } {
    const img = this.placedImages.get(item);
    const sheet = sheets.get(item.asset);
    const fallbackH = sheet ? (sheet.frame.height * item.scale) / 2 : 44 * item.scale;
    const headHeight = Math.max(24, (img?.displayHeight ?? fallbackH) * 0.78);
    return { x: item.x, y: item.y, headHeight };
  }

  /** Look into the path of travel, then ease towards the speaker during a conversation. */
  private updateCameraFraming(foot: WorldPoint, dt: number, nearOak: number): void {
    let targetX = 0;
    let targetY = 0;
    const target = this.encounters?.conversationTarget;
    if (this.phoneViewport) this.cameras.main.setLerp(1 - Math.exp(-10 * dt));
    if (target) {
      const partnerLine = target.sceneSpeaker ?? target.line;
      const partner = this.resolveSpeakerWorld(partnerLine, target.item, target.sceneSpeaker);
      if (partner) {
        const dx = partner.x - foot.x;
        const dy = partner.y - foot.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14 && dist < 300) {
          targetX = Phaser.Math.Clamp(-dx * 0.44, -108, 108);
          targetY = Phaser.Math.Clamp(-dy * 0.44 + 20, -60, 62);
        } else {
          targetY = 14;
        }
      }
    } else if (this.phoneViewport && !this.reducedMotion?.matches && dt > 0) {
      // Use actual movement so leaning against a fence doesn't pull the camera.
      // Ignore respawns, and reserve the owl's framing for its high perch.
      const dx = foot.x - this.prevFootPos.x, dy = foot.y - this.prevFootPos.y;
      const distance = Math.hypot(dx, dy), step = GAME_CONFIG.player.moveSpeed * dt;
      if (distance < step * 2.5) {
        const gain = (1 - nearOak) / Math.max(distance, step);
        targetX = -28 * dx * gain;
        targetY = -20 * dy * gain;
      }
    }
    const ease = this.phoneViewport ? 1 - Math.exp(-4.5 * dt) : Math.min(1, dt * 4.5);
    this.convCamX += (targetX - this.convCamX) * ease;
    this.convCamY += (targetY - this.convCamY) * ease;
    if (Math.abs(this.convCamX) < 0.15 && targetX === 0) this.convCamX = 0;
    if (Math.abs(this.convCamY) < 0.15 && targetY === 0) this.convCamY = 0;
  }

  /** Draws bobbing mini comic speech-bubble badges over nearby interactable NPCs and signs. */
  private syncTalkBadges(foot: { x: number; y: number }, nowMs: number): void {
    const talking = Boolean(this.encounters?.talking || this.activeModalOpen);
    const available = talking || !this.encounters ? [] : this.encounters.availableInteractables();
    const visibleSet = new Set<Placement>();
    for (const p of available) {
      const range = Math.max(p.radius * 2.6, 175);
      if (Math.hypot(foot.x - p.x, foot.y - p.y) > range) continue;
      visibleSet.add(p);
      let badge = this.talkBadges.get(p);
      if (!badge) {
        badge = this.add.graphics().setDepth(1520);
        // Crisp pixel-art mini parchment speech balloon with tail and three conversation dots.
        badge.fillStyle(0x201912, 0.96);
        badge.fillRoundedRect(-11, -15, 22, 14, 5);
        badge.fillTriangle(-3, -2, 3, -2, -1, 3);
        badge.fillStyle(0xfff9e6, 1);
        badge.fillRoundedRect(-9.5, -13.5, 19, 11, 4);
        badge.fillTriangle(-2, -3, 2, -3, -1, 1);
        const dotColor = p.note?.trim() && !p.lines.length ? 0x5c4218 : 0x7c3f16;
        badge.fillStyle(dotColor, 1);
        if (p.note?.trim() && !p.lines.length) {
          // Tiny reading-lines glyph for readable signs / boards.
          badge.fillRect(-6, -10.5, 12, 1.5);
          badge.fillRect(-6, -7.5, 9, 1.5);
        } else {
          badge.fillCircle(-4.5, -8, 1.4);
          badge.fillCircle(0, -8, 1.4);
          badge.fillCircle(4.5, -8, 1.4);
        }
        this.talkBadges.set(p, badge);
      }
      const world = this.placementWorld(p);
      const bob = Math.sin(nowMs / 280 + p.x * 0.03) * 2.5;
      badge.setPosition(p.x, p.y - world.headHeight - 10 + bob).setVisible(true);
    }
    for (const [p, badge] of this.talkBadges) {
      if (!visibleSet.has(p)) badge.setVisible(false);
    }
  }

  /** Keeps the most recent conversations for the Journal's comic-strip transcript and saves them. */
  private recordConversation(entry: ConversationLogEntry): void {
    const first = entry.beats[0]?.text ?? '';
    if (!first) return;
    this.conversationLog = [
      entry,
      ...this.conversationLog.filter(e => !(e.title === entry.title && e.beats[0]?.text === first))
    ].slice(0, 16);
    this.gameState.conversations = this.conversationLog;
    this.persistState();
  }

  /** While a dialog line plays: the speaker hops and shows its mood above its head. */
  private speakCue(line: Line, item: Placement): void {
    const image = line.speaker === item.asset ? this.placedImages.get(item) : undefined;
    const foot = this.hedgehog.getFootPosition();
    const [x, y] = line.speaker === 'hedgehog' ? [foot.x, foot.y - 30]
      : [item.x, item.y - (image?.displayHeight ?? 40) * .7];
    if (image && !this.tweens.isTweening(image)) {
      this.tweens.add({targets: image, y: item.y - 4, duration: 110, yoyo: true, ease: 'Sine.easeOut'});
    }
    const glyph = line.mood ? moods[line.mood][1] : '';
    if (!glyph) return;
    const bubble = this.add.text(x, y, glyph, {
      fontFamily: 'system-ui, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#7a2e1c',
      backgroundColor: '#fff4d9', padding: {x: 5, y: 1}
    }).setOrigin(.5, 1).setDepth(9000).setResolution(2);
    this.tweens.add({targets: bubble, y: y - 10, alpha: {from: 1, to: 0}, delay: 900, duration: 700,
      onComplete: () => bubble.destroy()});
  }

  /** Story flags and finished editor encounters, kept in the save game. */
  private savedStory(): Story {
    const m = () => this.gameState.missions;
    return {
      has: flag => !!m().flags?.includes(flag),
      set: flag => {
        if (m().flags?.includes(flag)) return;
        m().flags = [...(m().flags ?? []), flag];
        if (this.gates?.sync()) this.emitToast({message: 'Ein Tor öffnet sich.', tone: 'good', durationMs: 2600});
        this.persistState();
      },
      finished: id => !!m().encounters?.includes(id),
      finish: id => {
        if (m().encounters?.includes(id)) return;
        m().encounters = [...(m().encounters ?? []), id];
        this.persistState();
      }
    };
  }

  private emitToast(payload: ToastPayload): void {
    this.game.events.emit(GAME_EVENTS.TOAST, payload);
  }

  private persistState(): void {
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getWeightGrams()
    );
    if (this.storyManager) {
      this.gameState.syncStoryEvents(this.storyManager.serializeAll());
    }
    if (this.wildlifeManager) {
      this.gameState.syncMicroEvents({
        fallenApples: this.fallenApples,
        consumedBonusPreyIds: Array.from(this.consumedBonusPreyIds),
        cooldownsRemaining: this.wildlifeManager.microScheduler.serializeCooldowns()
      });
    }
    this.saveSystem.save(this.gameState.toSaveData());
  }

  private createMicroWorldBridge(storyDog: GardenDogHazard | null): MicroEventWorldBridge {
    return {
      habitats: this.microHabitats,
      solidColliders: this.builtWorld.solidColliders,
      dog: storyDog,
      coopPosition: this.worldDef.martenCoopEvent.coopPosition,
      coopRunBounds: this.worldDef.martenCoopEvent.coopRunBounds,
      henRoostPoints: this.worldDef.martenCoopEvent.henRoostPoints,
      getLivePrey: () => {
        const list: Array<{ id: string; type: FoodType; x: number; y: number; available: boolean }> = [];
        for (const [id, item] of this.foodItems) {
          const avail = this.isFoodAvailable(item);
          const pos = item.getPosition();
          list.push({ id, type: item.def.type, x: pos.x, y: pos.y, available: avail });
        }
        return list;
      },
      isPreyAvailable: (foodId) => {
        const item = this.foodItems.get(foodId);
        return Boolean(item && this.isFoodAvailable(item));
      },
      overridePreyPose: (foodId, x, y, facing, clip) => {
        this.foodItems.get(foodId)?.setMicroEventPose(x, y, facing, clip);
      },
      clearPreyOverride: (foodId) => {
        this.foodItems.get(foodId)?.clearMicroEventOverride();
      },
      hidePreyTemporarily: (foodId, seconds) => {
        this.foodItems.get(foodId)?.hideTemporarily(seconds);
      },
      isStoryEventRunning: () => this.storyManager.getActiveEventIds().length > 0,
      isCoopClosed: () => this.coopEvent.isCoopClosed(),
      // The only fox is the one raiding the coop; it never turns on the hedgehog.
      isFoxAlertNearby: () => false,
      getFallenApples: () => this.fallenApples,
      addFallenApple: (apple) => {
        if (this.fallenApples.some((a) => a.id === apple.id)) return false;
        this.fallenApples.push({ ...apple });
        return true;
      },
      wasBonusPreyConsumed: (preyId) => this.consumedBonusPreyIds.has(preyId),
      markBonusPreyConsumed: (preyId) => {
        this.consumedBonusPreyIds.add(preyId);
      },
      getRealFoxPosition: () => {
        const f = this.coopEvent?.getRenderState().marten;
        return f?.visible ? { x: f.x, y: f.y } : null;
      },
      getWaterBowl: () => {
        const bowl = this.worldDef.inspectableSpots.find((sp) => sp.kind === 'water_bowl');
        return bowl ? { x: bowl.x, y: bowl.y } : null;
      },
      refillWaterBowl: () => {
        const wasUsed = this.waterBowlUsedThisNight;
        this.waterBowlUsedThisNight = false;
        return wasUsed;
      }
    };
  }

  private syncGardenProps(visuals: readonly MicroActorVisual[], foot: WorldPoint): void {
    let opening = 0;
    for (const visual of visuals) {
      if (visual.kind === 'player_scratch') this.hedgehog.showScratchFrame(Number(visual.extra?.frame));
      if (visual.kind === 'garden_gate') opening = Number(visual.extra?.open);
    }
    this.gardenGate.sync(opening, foot);
    for (const plant of this.balsamPlants) {
      const burst = this.consumedBonusPreyIds.has(burstFlag(this.gameState.night, plant.name));
      const key = burst ? 'balsam-burst' : 'balsam';
      if (plant.texture.key !== key) plant.setTexture(key);
    }
  }

  private buildMicroEvalContext(foot: WorldPoint, inCover: boolean): MicroEventEvalContext {
    return {
      night: this.gameState.night,
      nightPhase: this.timeSystem.getPhase(),
      elapsedNightMinutes: this.timeSystem.getElapsedSimulatedMinutes(),
      weather: this.weatherSystem.getProfile().kind,
      playerPosition: foot,
      playerSpeedPxPerSec: this.playerSpeed,
      playerZone: this.currentZone,
      playerInCover: inCover,
      playerCurled: this.hedgehog.isCurled,
      playerSniffing: this.hedgehog.isSniffing(),
      playerIdle: this.hedgehog.getBehaviorSnapshot().state === 'idle' &&
        !this.waterSystem.isWet && !this.waterSystem.isTransitioning && !this.climbController.getSnapshot() &&
        !this.foragingController.isActive() && this.netStrugglesLeft === 0 && !this.hedgehog.isSniffing(),
      gateLocked: !(this.journey.crossing.cleared & MOWER_CLEAR),
      world: this.microWorldBridge,
      actors: this.wildlifeManager.actors,
      wind: this.windSystem.getState()
    };
  }

  private buildMicroDebugSummary(foot: WorldPoint): HudSnapshot['debug']['microDebug'] {
    if (!this.debugEnabled || !this.wildlifeManager) {
      return {
        schedulerEnabled: this.wildlifeManager?.microScheduler.isEnabled() ?? true,
        seed: this.wildlifeManager?.microScheduler.getSeed() ?? 0,
        showOverlay: this.debugShowMicroOverlay,
        showHabitatOverlay: this.debugShowHabitatOverlay,
        activeCount: 0,
        activeAudioCount: 0,
        eligibleCount: 0,
        registeredCount: 0,
        ambientGapSeconds: 0,
        selectedId: 'ME-001',
        selectedTitle: '',
        selectedKind: 'ambient',
        selectedRarity: 'uncommon',
        selectedLifecycle: 'IDLE',
        selectedPhase: 'IDLE',
        selectedCooldown: 0,
        selectedEligible: false,
        selectedFailedReasons: '',
        selectedActors: '',
        selectedHabitats: '',
        selectedLastOutcome: '-',
        selectedKindDisabled: false,
        rarityFilter: 'all',
        simWeather: 'REAL',
        simPhase: 'REAL',
        localHabitats: '',
        historyLine: '-',
        compactRosterLine: ''
      };
    }

    const ctx = this.buildMicroEvalContext(foot, this.hedgehog.isInCover());
    this.wildlifeManager.microScheduler.refreshEvaluationsForDebug(ctx);
    const diag = this.wildlifeManager.microScheduler.getDiagnostics(ctx);
    const selIdx = this.debugSelectedMicroIndex % Math.max(1, diag.entries.length);
    const selected = diag.entries[selIdx] ?? diag.entries[0];
    const eligibleCount = diag.entries.filter((e) => e.eligibleNow).length;

    // Compact sliding window of 9 events around the selected index so 30+ events fit cleanly!
    const winStart = Math.max(0, Math.min(diag.entries.length - 9, selIdx - 4));
    const compactRosterLine = diag.entries
      .slice(winStart, winStart + 9)
      .map((e, offset) => {
        const idx = winStart + offset;
        const badge =
          e.lifecycle === 'RUNNING'
            ? '▶'
            : e.eligibleNow
              ? '✓'
              : e.cooldownRemaining > 0
                ? '⏳'
                : '·';
        const shortId = e.id.replace('ME-0', 'M');
        return idx === selIdx ? `[${shortId}${badge}]` : `${shortId}${badge}`;
      })
      .join(' ');

    const historyLine =
      diag.history
        .slice(0, 3)
        .map((h) => `${h.id}(${h.outcome})`)
        .join(' · ') || 'noch keine';

    return {
      schedulerEnabled: diag.schedulerEnabled,
      seed: diag.seed,
      showOverlay: this.debugShowMicroOverlay,
      showHabitatOverlay: this.debugShowHabitatOverlay,
      activeCount: diag.activeCount,
      activeAudioCount: diag.activeAudioCount,
      eligibleCount,
      registeredCount: diag.registeredCount,
      ambientGapSeconds: diag.ambientGapRemainingSeconds,
      selectedId: selected?.id ?? '-',
      selectedTitle: selected?.title ?? '-',
      selectedKind: selected?.kind ?? 'ambient',
      selectedRarity: selected?.rarity ?? 'uncommon',
      selectedLifecycle: selected?.lifecycle ?? 'IDLE',
      selectedPhase: selected?.phase ?? 'IDLE',
      selectedCooldown: selected?.cooldownRemaining ?? 0,
      selectedEligible: Boolean(selected?.eligibleNow),
      selectedFailedReasons: selected?.failedReasons.slice(0, 2).join(' | ') || 'Alle Bedingungen erfüllt',
      selectedActors: selected?.actorIds.join(', ') || 'keine',
      selectedHabitats: selected?.requiredHabitats.join(', ') || '-',
      selectedLastOutcome: selected?.lastOutcome ?? '-',
      selectedKindDisabled: selected ? diag.disabledKinds.includes(selected.kind) : false,
      rarityFilter: diag.rarityFilter,
      simWeather: diag.simulatedWeather ?? 'REAL',
      simPhase: diag.simulatedPhase ?? 'REAL',
      localHabitats: diag.localHabitatTags.slice(0, 5).join(', ') || 'keine',
      historyLine,
      compactRosterLine
    };
  }

  private onVisibilityChange = (): void => {
    this.inputController.resetHeldInputs();
    this.hedgehog.handleVisibilityResume();
    if (document.hidden && !this.activeModalOpen) {
      this.persistState();
      this.handleModalAction({type: 'open_pause'});
    }
  };

  private registerEventListeners(): void {
    this.game.events.on(GAME_EVENTS.MODAL_ACTION, this.handleModalAction);
    this.game.events.on(GAME_EVENTS.DEBUG_ACTION, this.handleDebugAction);
    this.game.events.on(GAME_EVENTS.TOUCH_AXIS, this.handleTouchAxis);
    this.game.events.on(GAME_EVENTS.TOUCH_ACTION, this.handleTouchAction);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  private fitPhone = (): void => {
    const {clientWidth, clientHeight} = document.getElementById('game-container')!;
    if (!clientHeight || !clientWidth) return;
    const aspect = clientWidth / clientHeight;
    const height = aspect < 1 ? Math.min(780, Math.round(320 / aspect)) : 360;
    const width = Math.round(height * aspect);
    const scale = renderResolution();
    const camera = this.cameras.main;
    if (this.scale.width === width * scale && this.scale.height === height * scale &&
        camera.width === width * scale && camera.height === height * scale && camera.zoom === scale) return;
    this.scale.setGameSize(width * scale, height * scale);
    camera.setSize(width * scale, height * scale).setZoom(scale);
    // Resizing preserves scroll (the corner), which would leave the player off-screen
    // until the camera caught up. Rehearsal has no player yet.
    if (this.begun) {
      const { x, y } = this.hedgehog.sprite;
      camera.centerOn(x - camera.followOffset.x, y - camera.followOffset.y);
    }
    this.atmosphere.resizeViewport(camera);
    this.senseVeil.setSize(width + 16, height + 16);
    this.encounters?.reposition();
  };

  private cleanupListeners(): void {
    this.phoneViewport?.disconnect();
    this.phoneViewport = undefined;
    this.scale.setGameSize(640 * renderResolution(), 360 * renderResolution());
    this.game.events.off(GAME_EVENTS.MODAL_ACTION, this.handleModalAction);
    this.game.events.off(GAME_EVENTS.DEBUG_ACTION, this.handleDebugAction);
    this.game.events.off(GAME_EVENTS.TOUCH_AXIS, this.handleTouchAxis);
    this.game.events.off(GAME_EVENTS.TOUCH_ACTION, this.handleTouchAction);
    this.game.events.off(GAME_EVENTS.LATE_ART, this.drawWinterActors, this);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.wildlifeManager?.onSceneExit(
      this.hedgehog
        ? this.buildMicroEvalContext(this.hedgehog.getFootPosition(), this.hedgehog.isInCover())
        : undefined
    );
    this.coopRenderer?.destroy();
    this.microEventRenderer?.destroy();
    this.storyAudio?.destroy();
    this.hearingFeedback?.destroy();
    this.atmosphere?.destroy();
    this.windOverlay?.destroy();
    this.weatherOverlay?.destroy();
    this.foragingHabitat?.destroy();
    this.scentFeedback?.destroy();
    for (const m of this.robotMowers) m.destroy();
    for (const d of this.gardenDogs) d.destroy();
    for (const l of this.motionLights) l.destroy();
  }
}

export type { WorldRect };
