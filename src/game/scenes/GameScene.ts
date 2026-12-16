import { barrier, GroundPaint, readWorld } from '../editor/Landscape';
import { drawPlacement, Encounters, memoryStory, moods, sheets, type Line, type Placement, type Story } from '../editor/Encounters';
import { Pickups } from '../editor/Pickups';
import { footprint, portrait } from '../editor/Portraits';
import { Gates } from '../editor/Gates';
import { Lakes, TREAT_BREATH_S, TREAT_GRAMS } from '../editor/Lakes';
import { decorateWalls, lakeBody } from '../editor/Landscape';
import { WorldEditor } from '../editor/WorldEditor';
import { gardenVisibleChildren } from '../world/GardenCulling';
import { landscapeAt, wading } from '../config/valleyHabitats';
import { wx } from '../config/worldLayout';
import { chapterTitles } from '../systems/AutumnChapters';
import { owlPerch } from '../config/owlOak';
import { activeRainPuddles, puddleDrunkFlag, RAIN_PUDDLE, type RainPuddle } from '../systems/RainPuddles';
import { DOG_CURL_ENCOUNTER } from '../systems/DogCurlEncounter';
import { isTouchGameplayEnvironment } from '../input/MobileTouchOverlay';
import { renderResolution } from '../config/renderResolution';
import {
  advanceTutorialMask,
  evaluateFirstGardenTutorial,
  TUTORIAL_FLAGS
} from '../systems/FirstGardenTutorial';
import { LIVED_FLAGS, names, nightThought } from '../systems/TrailMemories';
import { HEDGEHOG_OPT_SHEET } from '../art/artManifest';
import { stories, winterMinimum } from '../systems/GardenStories';
import { GARDEN_POND, TERRACE_POND } from '../config/waterGarden';
import {
  PondSwimChallenge,
  TERRACE_POND_TREATS
} from '../systems/PondSwimChallenge';
import type { EncounterHud } from '../systems/NightCrossing';
import { MOWER_CLEAR } from '../systems/MowerBoss';
import { AutumnJourney } from '../systems/AutumnJourney';
import { journeyNotes, ObservationTracker } from '../systems/StoryObservations';
import * as Phaser from 'phaser';
import { ForagingHabitatRenderer } from '../art/ForagingHabitatRenderer';
import { FOX_SPECIES } from '../art/groundPredatorAnimation';
import { GroundPredatorSprite } from '../art/GroundPredatorSprite';
import { drawHearingDiagnostics, HearingFeedback } from '../art/HearingFeedback';
import { MartenChickenCoopRenderer } from '../art/MartenChickenCoopRenderer';
import { GardenGate } from '../art/GardenGate';
import { burstFlag } from '../systems/MicroEventPaketK';
import { MicroEventRenderer } from '../art/MicroEventRenderer';
import { ScentFeedbackRenderer } from '../art/ScentFeedbackRenderer';
import { FOX_BARRIER_SETTINGS, FOX_FOOTPRINT, FOX_JUMP_HEIGHT_CM, FOX_PROFILE } from '../config/foxGarden';
import { GAME_CONFIG, type FoodType, type NoteId, type ShelterId, type ZoneId } from '../config/gameConfig';
import { configureLogicalCamera } from '../config/renderResolution';
import {
  createGardenWorldDefinition,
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
import { BarrierSystem, type BarrierContact } from '../systems/BarrierSystem';
import { ClimbController } from '../systems/ClimbController';
import { EnergySystem } from '../systems/EnergySystem';
import { FoodSystem } from '../systems/FoodSystem';
import { ForagingSequenceController } from '../systems/ForagingSequenceController';
import { isPointInsideRect } from '../systems/FoxAI';
import {
  GroundPredatorController,
  type GroundPredatorProfile
} from '../systems/GroundPredatorController';
import { HabitatCoverSystem, pointInHabitatRect } from '../systems/HabitatCoverSystem';
import {
  HearingDetectionSystem,
  type HearingReading,
  type SoundSource
} from '../systems/HearingDetectionSystem';
import { MARTEN_COOP_EVENT_ID, MartenChickenCoopEvent } from '../systems/MartenChickenCoopEvent';
import { registerDefaultMicroEvents } from '../systems/MicroEventCatalog';
import { computePlayerMovement, DIRECTION8_UNIT_VECTORS, resolveFacing8 } from '../systems/MovementSystem';
import { InteractionSelector, type InteractionAction } from '../systems/InteractionTargets';
import { PredatorNavigator } from '../systems/PredatorNavigator';
import type { AnimalNoise } from '../systems/PredatorPerceptionSystem';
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
  buildMicroHabitatIndex,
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

interface PendingNoise extends AnimalNoise {
  remaining: number;
}

const WORLD_FOX_PROFILE: Readonly<GroundPredatorProfile> = {
  ...FOX_PROFILE,
  sightRange: 155,
  smellRange: 84,
  chaseSpeed: 136,
  attackSpeed: 158,
  curlProtects: true
};

export class GameScene extends Phaser.Scene {
  private worldDef!: WorldDefinition;
  private builtWorld!: BuiltGardenWorld;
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

  // Zone 1 v9 Rotfuchs AI + Sprite + Habitat cover
  private habitatCovers!: HabitatCoverSystem;
  private foxNavigator!: PredatorNavigator;
  private foxController!: GroundPredatorController;
  private foxSprite!: GroundPredatorSprite;
  private foxSounds: PendingNoise[] = [];
  private foxStepNoiseCooldown = 0;
  private foxAlertedThisChase = false;
  private foxUnreachableHinted = false;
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
  private martenCoopEvent!: MartenChickenCoopEvent;
  private martenCoopRenderer!: MartenChickenCoopRenderer;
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
  private lastFoxDistance = 0;

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  public create(data?: GameSceneInitData): void {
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
    this.foxSounds = [];
    this.foxStepNoiseCooldown = 0;
    this.foxAlertedThisChase = false;
    this.foxUnreachableHinted = false;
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

    const editing = import.meta.env.DEV && new URLSearchParams(location.search).get('scene') === 'editor';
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

    this.cameras.getVisibleChildren = gardenVisibleChildren;
    this.worldDef = createGardenWorldDefinition();
    const { items, land } = readWorld(structuredClone(this.cache.json.get('created-world') ?? []));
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
    this.builtWorld = buildGardenWorld(
      this,
      this.worldDef,
      this.barrierSystem,
      this.waterSystem.barriers.getCollisionRects()
    );

    // Hidden foraging hideouts + subtle scent feedback
    this.scentSystem = new ScentDetectionSystem(this.worldDef.hiddenFoodSources);
    for (const collectedId of this.gameState.collectedHideoutIds) {
      this.scentSystem.markCollected(collectedId);
    }
    this.foragingHabitat = new ForagingHabitatRenderer(this, this.worldDef.hiddenFoodSources, 6);
    for (const collectedId of this.gameState.collectedHideoutIds) {
      this.foragingHabitat.markCollected(collectedId);
    }
    this.storyAudio = new StoryEventAudio(data?.audioContext);
    this.scentFeedback = new ScentFeedbackRenderer(this, 2100, this.storyAudio);

    // Instantiate suitable shelters
    for (const def of this.worldDef.shelters) {
      const entity = new Shelter(this, def);
      this.shelterEntities.set(def.id, entity);
    }

    // Instantiate animated v9 prey creatures (respecting rainOnly & saved collected IDs)
    for (const spawn of this.worldDef.foodSpawns) {
      const item = new FoodItem(this, spawn);
      this.foodItems.set(spawn.id, item);
    }
    this.syncWeatherFoodAvailability();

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

    // Wildlife Story + Micro Events unified framework (Story Event 001 + Micro Events Catalog!)
    const storyDog =
      this.gardenDogs.find((d) => d.id === this.worldDef.martenCoopEvent.dogId) ??
      this.gardenDogs[0] ??
      null;
    this.storyManager = new WildlifeStoryEventManager(GAME_CONFIG.storyEvents.triggerDelaySeconds);
    this.martenCoopEvent = new MartenChickenCoopEvent(this.worldDef.martenCoopEvent, storyDog);
    this.storyManager.register(this.martenCoopEvent);
    this.storyManager.restoreAll(this.gameState.storyEvents);

    this.fallenApples = this.gameState.microEvents.fallenApples.map((a) => ({ ...a }));
    this.consumedBonusPreyIds = new Set(this.gameState.microEvents.consumedBonusPreyIds);
    this.microHabitats = buildMicroHabitatIndex(this.worldDef);
    const microRegistry = new MicroEventRegistry();
    registerDefaultMicroEvents(microRegistry);
    this.wildlifeManager = new WildlifeEventManager(this.storyManager, microRegistry);
    this.wildlifeManager.registerStoryActorClaims(MARTEN_COOP_EVENT_ID, [
      ...(storyDog ? [storyDog.id] : []),
      'marten_wild',
      'coop_hen_micro'
    ]);
    this.wildlifeManager.microScheduler.restoreCooldowns(
      this.gameState.microEvents.cooldownsRemaining
    );
    this.microWorldBridge = this.createMicroWorldBridge(storyDog);

    this.martenCoopRenderer = new MartenChickenCoopRenderer(this, this.worldDef.martenCoopEvent);
    this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
    this.gardenGate = new GardenGate(this, this.builtWorld.solidGroup);
    this.lakes = new Lakes(placedLakes, this);
    decorateWalls(this, this.placedWalls);
    this.gates = new Gates(this, this.placedWalls, this.builtWorld.solidGroup, flag => !!this.gameState.missions.flags?.includes(flag));
    this.balsamPlants = this.microHabitats.balsam.map(plant =>
      this.add.image(plant.x, plant.y, 'balsam').setName(plant.id).setOrigin(0.5, 1).setDepth(plant.y));
    this.microEventRenderer = new MicroEventRenderer(this);
    this.microEventRenderer.sync([], this.fallenApples, this.getRainPuddles());

    this.hearingFeedback = new HearingFeedback(this, 2120);
    // StoryEventAudio synthesizes all spatial story + micro SFX; HearingFeedback provides directional visual soundwaves!
    this.hearingFeedback.setMuted(true);

    // Spawn hedgehog at last safe shelter
    const spawnShelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
    this.journey = new AutumnJourney(this, this.gameState, this.storyAudio);
    this.weatherSystem.setStage(this.journey.stage);
    this.syncWeatherFoodAvailability();
    this.observations = new ObservationTracker((this.gameState.missions.observed ??= []));
    this.heroPortrait = this.textures.getBase64(HEDGEHOG_OPT_SHEET.key, 24);
    this.coopView = undefined;
    this.coopShot = null;
    this.watchSeconds = 0;
    this.hedgehog = new Hedgehog(this, spawnShelter.spawnX, spawnShelter.spawnY);
    this.waterSystem.place({ x: spawnShelter.spawnX, y: spawnShelter.spawnY }, 'e');
    this.prevFootPos = { x: spawnShelter.spawnX, y: spawnShelter.spawnY };
    this.currentZone = getZoneAtPoint(
      this.worldDef.zones,
      spawnShelter.spawnX,
      spawnShelter.spawnY
    );

    // Zone 1 v9 Rotfuchs AI
    this.habitatCovers = new HabitatCoverSystem(this.worldDef.habitatCovers);
    const foxBarriers = new BarrierSystem(
      this.worldDef.barriers.filter((b) => b.heightCm > FOX_JUMP_HEIGHT_CM || b.hasPassage),
      FOX_FOOTPRINT,
      this.worldDef.foxTerritoryBounds,
      [...this.builtWorld.solidColliders, ...this.habitatCovers.predatorSolids()],
      FOX_BARRIER_SETTINGS
    );
    this.foxNavigator = new PredatorNavigator(foxBarriers, this.worldDef.foxTerritoryBounds, 12);
    this.foxController = new GroundPredatorController(
      this.habitatCovers,
      this.foxNavigator,
      this.worldDef.foxRoute,
      WORLD_FOX_PROFILE
    );
    const jumpWalls = this.worldDef.barriers
      .filter((b) => b.heightCm <= FOX_JUMP_HEIGHT_CM && !b.hasPassage)
      .map((b) => b.geometry);
    this.foxSprite = new GroundPredatorSprite(this, FOX_SPECIES, jumpWalls, 46, 12);
    this.foxSprite.draw(this.foxController.snapshot(), WORLD_FOX_PROFILE.attackSeconds);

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
      speak: (line, item) => this.speakCue(line, item)
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.encounters?.destroy();
      this.paint.reset();
      this.editor?.destroy();
      this.editor = undefined;
    });
    if (editing) {
      this.cameras.main.setBounds(0, 0, worldWidth, worldHeight).centerOn(spawnShelter.spawnX, spawnShelter.spawnY);
      scheduler.setEnabled(false);
      this.editor = new WorldEditor(this, items, this.paint, worldWidth, worldHeight, microRegistry.getAll(), item => {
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
      GAME_CONFIG.camera.deadzoneWidth,
      GAME_CONFIG.camera.deadzoneHeight
    );
    this.cameras.main.setRoundPixels(true);

    // Multi-layer atmosphere, wind ribbons & weather particles
    this.atmosphere = new AtmosphereRenderer(
      this,
      spawnShelter.spawnX,
      spawnShelter.spawnY,
      this.worldDef.lightSources
    );
    this.windOverlay = new WindVisualOverlay(this, worldWidth, worldHeight);
    this.weatherOverlay = new WeatherVisualOverlay(this, worldWidth, worldHeight);

    this.debugGraphics = this.add.graphics().setDepth(2950);
    this.terracePondFx = this.add.graphics().setDepth(12);
    this.inputController = new InputController(this);
    this.interactionSelector.clear();
    this.interactionMarker = new InteractionMarker(this, 2130);
    // Above the garden, below the scent and sound cues.
    this.senseVeil = this.add.rectangle(0, 0, 720, 420, 0x0a1418).setDepth(2090).setAlpha(0).setVisible(false);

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

    if (isTouchGameplayEnvironment()) {
      window.addEventListener('resize', this.fitPhone);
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
          type: 'notes', lived: this.gameState.missions.lived ?? 0, landscapes: this.gameState.missions.landscapes ?? 0, flora: this.gameState.missions.flora ?? 0, stage: this.journey.stage, answered: this.gameState.missions.answeredCalls ?? 0, name: this.journey.name, hero: this.heroPortrait, trails: this.gameState.missions.trails ?? 0, stories: this.gameState.missions.stories ?? 0, moss: this.gameState.missions.moss ?? 0, observed: [...(this.gameState.missions.observed ?? [])],
          discoveredNotes: [...this.gameState.discoveredNotes]
        });
        return;
      }
    }

    this.playerSpeed = 0;
    this.updateSenseVeil(deltaSeconds, input.senseHeld && !this.hedgehog.isDefending);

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
    const activeClimb = this.climbController.getSnapshot();
    const inWater = this.waterSystem.isWet || this.waterSystem.isTransitioning;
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
      const pace = input.senseHeld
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
    // Ease the framing upward on the approach, keeping room for the player below.
    const camera = this.cameras.main;
    const nearOak = Phaser.Math.Clamp((320 - Math.abs(foot.x - owlPerch.x)) / 140, 0, 1);
    const lift = Phaser.Math.Clamp(foot.y - owlPerch.y - 15, 0, Math.min(130, camera.displayHeight * .36));
    camera.setFollowOffset(0, nearOak * lift);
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
      line => this.journey.think(line, 8));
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
      if ((sniff || input.sniffPressed) && this.martenCoopEvent.isRunning()) this.watchSeconds = 7;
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

  /** Keep the player camera live while a second view follows the commotion. */
  private watchCoop(dt: number) {
    this.watchSeconds = Math.max(0, this.watchSeconds - dt);
    if (!this.martenCoopEvent.isRunning() || this.watchSeconds <= 0 || this.waterSystem.isWet ||
        this.robotMowers[0]?.boss.hud || this.journey.crossing.hud || this.journey.discovery) {
      this.coopShot = null;
      this.coopView?.setVisible(false);
      return;
    }
    const {width, height} = this.cameras.main;
    const portrait = height > width;
    const w = Math.round(width * (portrait ? 0.72 : 0.29));
    const h = Math.round(Math.min(w * 0.52, height * 0.19));
    const view = this.coopView ??= this.cameras.add();
    const phase = this.martenCoopEvent.getPhase();
    const state = this.martenCoopEvent.getRenderState();
    const focus = phase === 'DOG_WAKE_UP' || phase === 'DOG_RETURN' ? this.gardenDogs[0]!.getPosition()
      : phase === 'CHICKEN_ALARM' || phase === 'MARTEN_ENTER_COOP' ? state.coopPosition
      : phase === 'EGG_DROP' ? state.egg : state.marten;
    view.setViewport(portrait ? (width - w) / 2 : width - w - 12, Math.round(height * 0.225), w, h)
      .setZoom(w / 245).centerOn(focus.x, focus.y - 20).setVisible(true);
    const caption = {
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
    const rect = this.game.canvas.getBoundingClientRect();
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
    const egg = this.martenCoopEvent.getEggQuery();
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

    // Zone 1 Fox AI
    const foxHit = this.updateFoxPredator(deltaSeconds, foot, weather.leafNoiseMultiplier);
    if (foxHit) {
      this.prevFootPos = { x: foot.x, y: foot.y };
      this.handleFoxCatch();
      return;
    }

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
        coopAccessible: !this.martenCoopEvent.isCoopClosed(),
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
    const eggQuery = this.martenCoopEvent.getEggQuery();
    const eggSniffHighlighted =
      eggQuery.available &&
      this.hedgehog.isSniffing() &&
      Math.hypot(eggQuery.x - foot.x, eggQuery.y - foot.y) <=
        eggQuery.scentRadius *
          this.windSystem.getScentMultiplier(eggQuery.x, eggQuery.y, foot.x, foot.y) *
          weather.scentHumidityFactor;
    this.martenCoopRenderer.sync(
      this.martenCoopEvent.getRenderState(),
      deltaSeconds,
      eggSniffHighlighted
    );
    this.watchCoop(deltaSeconds);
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
      if (!this.martenCoopEvent.isRunning()) {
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
        item.sprite.setVisible(false);
        item.setSniffHighlight(false);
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

  private updateFoxPredator(
    deltaSeconds: number,
    foot: WorldPoint,
    leafNoiseMultiplier: number
  ): boolean {
    if (deltaSeconds <= 0) return false;
    const vx = (foot.x - this.prevFootPos.x) / deltaSeconds;
    const vy = (foot.y - this.prevFootPos.y) / deltaSeconds;
    const speed = Math.hypot(vx, vy);

    this.foxStepNoiseCooldown = Math.max(0, this.foxStepNoiseCooldown - deltaSeconds);
    if (speed > 26 && this.foxStepNoiseCooldown <= 0) {
      if (this.worldDef.leafZones.some((z) => pointInHabitatRect(foot, z))) {
        this.pushFoxNoise(foot, 'leaves', Math.min(1.2, 0.92 * leafNoiseMultiplier));
      } else if (speed >= 82) {
        this.pushFoxNoise(foot, 'running', Math.min(0.8, speed / 145));
      }
      this.foxStepNoiseCooldown = 0.25;
    }

    const foxSnapBefore = this.foxController.snapshot();
    const windScent = this.windSystem.getScentMultiplier(
      foot.x,
      foot.y,
      foxSnapBefore.position.x,
      foxSnapBefore.position.y
    );

    const outcome = this.foxController.update(deltaSeconds, {
      position: foot,
      velocity: { x: vx, y: vy },
      noises: this.foxSounds,
      scent: windScent,
      curled: this.hedgehog.isCurled
    });

    this.foxSounds = this.foxSounds.filter((n) => {
      n.remaining -= deltaSeconds;
      return n.remaining > 0;
    });

    const snap = this.foxController.snapshot();
    this.foxSprite.draw(snap, WORLD_FOX_PROFILE.attackSeconds);
    this.lastFoxDistance = Math.round(
      Math.hypot(snap.position.x - foot.x, snap.position.y - foot.y)
    );

    if (snap.state === 'alert' || snap.state === 'chasing' || snap.state === 'approaching') {
      if (!this.foxAlertedThisChase && this.lastFoxDistance < 280) {
        this.foxAlertedThisChase = true;
        const threatDir = resolveFacing8(
          snap.position.x - foot.x,
          snap.position.y - foot.y,
          this.hedgehog.getFacing8()
        );
        this.hedgehog.triggerStartled(threatDir);
        const unlocked = this.gameState.recordFoxEncounter();
        this.emitToast({
          message: getDictionary().events.foxAlertToast,
          tone: 'warn',
          durationMs: 3200
        });
        if (unlocked) this.notifyUnlockedNote(unlocked);
        this.persistState();
      }
    } else if (snap.state === 'patrol' || snap.state === 'idle' || snap.state === 'resting') {
      this.foxAlertedThisChase = false;
    }

    if (outcome === 'deterred') {
      const unlocked = this.gameState.recordFoxDeterred();
      this.emitToast({
        message: getDictionary().events.foxDeterredToast,
        tone: 'good',
        durationMs: 3200
      });
      if (unlocked) this.notifyUnlockedNote(unlocked);
      this.persistState();
    } else if (outcome === 'unreachable' && !this.foxUnreachableHinted) {
      this.foxUnreachableHinted = true;
      this.emitToast({
        message: getDictionary().events.foxUnreachableToast,
        tone: 'good',
        durationMs: 3200
      });
    }

    return outcome === 'hit';
  }

  private pushFoxNoise(point: WorldPoint, kind: AnimalNoise['kind'], intensity: number): void {
    this.foxSounds.push({ point: { ...point }, kind, intensity, remaining: 0.24 });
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

    const leafNoise = this.weatherSystem.getProfile().leafNoiseMultiplier;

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
      if (fx.kind === 'leaf_part' || fx.kind === 'leaf_flutter') {
        this.pushFoxNoise({ x: src.x, y: src.y }, 'leaves', Math.min(1.2, 0.96 * leafNoise));
      } else if (fx.kind === 'wood_rustle') {
        this.pushFoxNoise({ x: src.x, y: src.y }, 'forage', 0.72);
      }
    }

    if (tick.justRevealed && src) {
      this.scentSystem.revealInvestigation(src.id);
      const sounded = tick.triggeredFx.some(fx => fx.kind === 'reveal_pop');
      this.scentFeedback.emitInspectBurst(src.x, src.y, src.hideoutType, !sounded);
      this.emitToast({
        message: `${src.foodLabel} freigelegt! Drücke [F] zum Fressen.`,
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
      bush.sprite.setAlpha(inside ? 0.72 : 1);
      if (inside) {
        hidden = true;
      }
    }

    for (const tree of this.builtWorld.overhangingCanopies) {
      const behindCanopy = isPointInsideRect(footX, footY, tree.canopyZone);
      tree.sprite.setAlpha(behindCanopy ? 0.72 : 1);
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
      if (!this.isFoodAvailable(item)) continue;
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
      if (nestAction === 'winter') this.showWinter('winter');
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
    const egg = this.martenCoopEvent.getEggQuery();
    if (kind === 'egg' && egg.available) {
      if (this.martenCoopEvent.consumeEgg()) {
        this.storyEggScentCues = [];
        this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
        this.consumeFoodAndNotify('story_broken_chicken_egg', 'brokenChickenEgg', false);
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

  private handleFoxCatch(): void {
    const penalty = GAME_CONFIG.energy.foxAttackEnergyPenalty;
    const weightPenalty = GAME_CONFIG.energy.foxAttackWeightPenaltyGrams;
    this.energySystem.applyPenalty(penalty, weightPenalty);
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getWeightGrams()
    );
    this.hedgehog.clearManualCurl();
    this.cameras.main.shake(220, 0.008);
    this.persistState();

    this.openModal({
      type: 'fox_caught',
      energyPenalty: penalty,
      weightPenaltyGrams: weightPenalty
    });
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
    this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
    this.microEventRenderer.sync([], this.fallenApples, this.getRainPuddles());
    this.persistState();

    this.openModal({
      type: 'daybreak_penalty',
      energyPenalty: penalty
    });
  }

  private openModal(payload: ModalPayload): void {
    this.storyAudio.modal(payload.type);
    this.activeModalOpen = true;
    this.modalLockRemaining = 0.2;
    this.timeSystem.setPaused(true);
    this.hedgehog.stopMotion();
    this.game.events.emit(GAME_EVENTS.OPEN_MODAL, payload);
  }

  private closeModal(): void {
    this.storyAudio.resume();
    this.activeModalOpen = false;
    this.modalLockRemaining = 0.2;
    this.timeSystem.setPaused(false);
    this.game.events.emit(GAME_EVENTS.CLOSE_MODAL);
  }

  private recoverAtLastShelter(resetClock = false): void {
    const safeShelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
    this.hedgehog.setFootPosition(safeShelter.spawnX, safeShelter.spawnY);
    this.waterSystem.place({ x: safeShelter.spawnX, y: safeShelter.spawnY }, 'e');
    this.prevFootPos = { x: safeShelter.spawnX, y: safeShelter.spawnY };
    this.netStrugglesLeft = 0;
    this.foxController.reset();
    this.foxSprite.draw(this.foxController.snapshot(), WORLD_FOX_PROFILE.attackSeconds);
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
          type: 'notes', lived: this.gameState.missions.lived ?? 0, landscapes: this.gameState.missions.landscapes ?? 0, flora: this.gameState.missions.flora ?? 0, stage: this.journey.stage, answered: this.gameState.missions.answeredCalls ?? 0, name: this.journey.name, hero: this.heroPortrait, trails: this.gameState.missions.trails ?? 0, stories: this.gameState.missions.stories ?? 0, moss: this.gameState.missions.moss ?? 0, observed: [...(this.gameState.missions.observed ?? [])],
          discoveredNotes: [...this.gameState.discoveredNotes]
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
        this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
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
        this.storyManager.forceStart(MARTEN_COOP_EVENT_ID);
        this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
        this.persistState();
        break;
      }
      case 'story_reset': {
        this.storyManager.resetEvent(MARTEN_COOP_EVENT_ID);
        for (const dog of this.gardenDogs) {
      if (!dog.isUnderStoryOverride()) dog.reset();
    }
        this.storyEggScentCues = [];
        this.storySoundSources.clear();
        this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
        this.persistState();
        break;
      }
      case 'story_skip_phase': {
        this.storyManager.skipToPhase(MARTEN_COOP_EVENT_ID);
        this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
        this.persistState();
        break;
      }
      case 'story_toggle_debug':
        this.debugShowStoryOverlay = !this.debugShowStoryOverlay;
        break;
      case 'story_spawn_egg': {
        this.martenCoopEvent.spawnBrokenEggForQa();
        this.martenCoopRenderer.sync(this.martenCoopEvent.getRenderState(), 0, false);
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
    else if (action === 'pause') this.inputController.queueVirtualPause();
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
    this.foxController.reset();
    this.foxSprite.draw(this.foxController.snapshot(), WORLD_FOX_PROFILE.attackSeconds);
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

      const foxSnap = this.foxController.snapshot();
      this.debugGraphics.lineStyle(1.5, 0xff9f43, 1);
      this.debugGraphics.strokeCircle(foxSnap.position.x, foxSnap.position.y, 14);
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
      const egg = this.martenCoopEvent.getEggQuery();
      if (egg.available) {
        this.debugGraphics.lineStyle(2, 0xffe066, 1);
        this.debugGraphics.strokeCircle(egg.x, egg.y, 14);
        this.debugGraphics.lineStyle(1, 0xffe066, 0.35);
        this.debugGraphics.strokeCircle(egg.x, egg.y, egg.scentRadius);
      }
    }

    if (this.debugShowStoryOverlay) {
      const snap = this.martenCoopEvent.getSnapshot();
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
    const egg = this.martenCoopEvent.getEggQuery();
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
    if (!this.hedgehog.isDefending && this.journey.prompt(this.hedgehog.getFootPosition())) return 'nest';
    if (this.netStrugglesLeft > 0) return 'struggle';
    if (this.waterSystem.isWet) return this.nearWaterContact ? 'swim_exit' : null;
    if (!this.hedgehog.isDefending && this.journey.storyAt(this.hedgehog.getFootPosition()) >= 0) return 'inspect';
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
    const nestPrompt = this.journey.prompt(this.hedgehog.getFootPosition());
    if (!this.hedgehog.isDefending && nestPrompt) return '[F] ' + nestPrompt;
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

    const story = stories[this.journey.storyAt(this.hedgehog.getFootPosition())];
    if (story) return '[F] ' + story.title;
    const target = this.interactionSelector.target;
    if (!target) return null;
    const { kind } = target;
    const dict = getDictionary();
    const foot = this.hedgehog.getFootPosition();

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
      ? 'Links ziehen · Nase halten · Aktion zum Fressen' : 'WASD zum Laufen · [E] Schnüffeln · [F] Fressen';
    if (this.journey.trailAt(p) >= 0) return 'Kleine Spuren! Schnüffle hier.';
    if (this.martenCoopEvent.isRunning() && !this.coopView?.visible && !this.waterSystem.isWet && !boss?.hud)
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

    const foxSnap = this.foxController.snapshot();
    const foxAlert = foxSnap.state === 'alert' || foxSnap.state === 'chasing' || foxSnap.state === 'approaching';
    const tutorial = evaluateFirstGardenTutorial({
      stage: this.journey.stage,
      mask: this.gameState.missions.tutorial ?? 0,
      touch: isTouchGameplayEnvironment(),
      playerX: foot.x,
      callActive: this.journey.hasNearbyCall,
      foxAlert,
      foxDistance: this.lastFoxDistance
    });

    const snapshot: HudSnapshot = {
      energy: this.energySystem.getEnergy(),
      maxEnergy: GAME_CONFIG.energy.maxEnergy,
      weightGrams: this.energySystem.getWeightGrams(),
      hero: this.heroPortrait,
      moss: this.gameState.missions.moss ?? 0,
      nestLeaves: this.journey.insulation,
      carryingLeaf: this.journey.carryingLeaf,
      buildingNest: this.journey.stage === 4,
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
      isSwimming: this.waterSystem.isWet,
      isEntangled: this.netStrugglesLeft > 0,
      isIlluminated: this.isPlayerIlluminated,
      interactionPrompt: this.activeModalOpen ? null : this.computeInteractionPrompt(),
      interaction: this.activeModalOpen ? null : this.getInteractionAction(),
      discoveredNotes: [...this.gameState.discoveredNotes],
      debug: {
        enabled: this.debugEnabled,
        fps: Math.round(this.game.loop.actualFps),
        gameObjectCount: this.children.length,
        playerX: Math.round(foot.x),
        playerY: Math.round(foot.y),
        tileX: Math.floor(foot.x / tileSize),
        tileY: Math.floor(foot.y / tileSize),
        phase: this.timeSystem.getPhase(),
        timeScale: this.timeSystem.getTimeScale(),
        energy: Math.round(this.energySystem.getEnergy()),
        weightGrams: this.energySystem.getWeightGrams(),
        foxState: this.foxController.snapshot().state,
        foxDistance: this.lastFoxDistance,
        inCover: this.hedgehog.isInCover(),
        windLabel: `${weather.shortLabel} / ${wind.label}`,
        showFoodMarkers: this.debugShowFoodMarkers,
        showColliders: this.debugShowColliders,
        showStoryDebug: this.debugShowStoryOverlay,
        storyEventState: this.martenCoopEvent.getSnapshot().summary,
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
      isCoopClosed: () => this.martenCoopEvent.isCoopClosed(),
      isFoxAlertNearby: (pos, radius) => {
        const f = this.foxController.snapshot();
        return (
          (f.state === 'alert' || f.state === 'chasing' || f.state === 'approaching') &&
          Math.hypot(f.position.x - pos.x, f.position.y - pos.y) <= radius
        );
      },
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
        const f = this.foxController?.snapshot();
        return f ? { x: f.position.x, y: f.position.y } : null;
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
    this.scale.setGameSize(width * scale, height * scale);
    this.cameras.main.setSize(width * scale, height * scale).setZoom(scale);
    this.atmosphere.resizeViewport(this.cameras.main);
    this.senseVeil.setSize(width + 16, height + 16);
  };

  private cleanupListeners(): void {
    window.removeEventListener('resize', this.fitPhone);
    this.scale.setGameSize(640 * renderResolution(), 360 * renderResolution());
    this.game.events.off(GAME_EVENTS.MODAL_ACTION, this.handleModalAction);
    this.game.events.off(GAME_EVENTS.DEBUG_ACTION, this.handleDebugAction);
    this.game.events.off(GAME_EVENTS.TOUCH_AXIS, this.handleTouchAxis);
    this.game.events.off(GAME_EVENTS.TOUCH_ACTION, this.handleTouchAction);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.wildlifeManager?.onSceneExit(
      this.hedgehog
        ? this.buildMicroEvalContext(this.hedgehog.getFootPosition(), this.hedgehog.isInCover())
        : undefined
    );
    this.martenCoopRenderer?.destroy();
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
