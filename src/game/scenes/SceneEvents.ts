import type { NoteId, ShelterId, ZoneId } from '../config/gameConfig';
import type { ConversationLogEntry } from '../editor/Encounters';
import type { InteractionAction } from '../systems/InteractionTargets';
import type { NightPhase } from '../systems/TimeSystem';

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  MENU: 'MenuScene',
  GAME: 'GameScene',
  BEUTEZUG: 'BeutezugScene',
  UI: 'UIScene',
  REFERENCE: 'ReferenceGardenScene',
  SHOWCASE: 'ShowcaseScene'
} as const;

/** Share of the pictures loaded so far (0 to 1) in the registry of the game. At 1 a scene with scenery may start. */
export const LOADED = 'loaded';

export const GAME_EVENTS = {
  HUD_UPDATE: 'hud:update',
  TOAST: 'ui:toast',
  OPEN_MODAL: 'ui:open_modal',
  CLOSE_MODAL: 'ui:close_modal',
  MODAL_ACTION: 'game:modal_action',
  DEBUG_ACTION: 'game:debug_action',
  TOUCH_AXIS: 'input:touch_axis',
  TOUCH_ACTION: 'input:touch_action',
  /** The animals of later chapters have arrived (BootScene loads them behind the running game). */
  LATE_ART: 'boot:late_art'
} as const;

export interface MicroDebugSummary {
  schedulerEnabled: boolean;
  seed: number;
  showOverlay: boolean;
  showHabitatOverlay: boolean;
  activeCount: number;
  activeAudioCount: number;
  eligibleCount: number;
  registeredCount: number;
  ambientGapSeconds: number;
  selectedId: string;
  selectedTitle: string;
  selectedKind: string;
  selectedRarity: string;
  selectedLifecycle: string;
  selectedPhase: string;
  selectedCooldown: number;
  selectedEligible: boolean;
  selectedFailedReasons: string;
  selectedActors: string;
  selectedHabitats: string;
  selectedLastOutcome: string;
  selectedKindDisabled: boolean;
  rarityFilter: string;
  simWeather: string;
  simPhase: string;
  localHabitats: string;
  historyLine: string;
  compactRosterLine: string;
}

export interface DebugTelemetry {
  enabled: boolean;
  fps: number;
  gameObjectCount: number;
  playerX: number;
  playerY: number;
  tileX: number;
  tileY: number;
  phase: NightPhase;
  timeScale: number;
  energy: number;
  weightGrams: number;
  foxState: string;
  foxDistance: number;
  inCover: boolean;
  windLabel: string;
  showFoodMarkers: boolean;
  showColliders: boolean;
  showStoryDebug: boolean;
  storyEventState: string;
  microDebug: MicroDebugSummary;
  speed: number;
  facing: string;
  interactionTarget: string | null;
}

export type TouchAction = 'sniff' | 'interact' | 'curl' | 'stoney' | 'sense_start' | 'sense_end';

export interface HudSnapshot {
  energy: number;
  maxEnergy: number;
  weightGrams: number;
  hero: string;
  moss: number;
  nestLeaves: number;
  carryingLeaf: boolean;
  buildingNest: boolean;
  targetWinterWeightGrams: number;
  isWinterReady: boolean;
  isLowEnergy: boolean;
  isExhausted: boolean;
  isCurled: boolean;
  isSluggish: boolean;
  night: number;
  clockFormatted: string;
  remainingSimulatedMinutes: number;
  phase: NightPhase;
  nightProgress: number;
  zoneId: ZoneId;
  landscape: string;
  /** Title card shown on arriving in a new stretch of the journey; the key changes per arrival. */
  placeCard?: { key: number; title: string; subtitle: string } | null;
  /** 0..1 overall West->East journey progress across the connected neighborhood! */
  journeyProgress: number;
  coopShot: { caption: string; left: number; top: number; width: number; height: number } | null;
  discovery: import('../systems/AutumnChapters').StoryLine | null;
  encounter: import('../systems/NightCrossing').EncounterHud | null;
  tutorial: import('../systems/FirstGardenTutorial').TutorialGuide | null;
  discoveredShelters: ShelterId[];
  weatherIcon: string;
  weatherLabel: string;
  windArrow: string;
  windLabel: string;
  goalText: string;
  isInCover: boolean;
  isSniffing: boolean;
  isSwimming: boolean;
  isClimbing: boolean;
  isDigging: boolean;
  isEntangled: boolean;
  isIlluminated: boolean;
  interactionPrompt: string | null;
  /** What the interaction button would do now, null if nothing is in reach. */
  interaction: InteractionAction | null;
  discoveredNotes: NoteId[];
  debug: DebugTelemetry;
}

export type ModalPayload =
  | { type: 'story'; answered: number; trails: number; index: number; portrait: string }
  | {
      type: 'winter' | 'spring';
      answered: number;
      trails: number;
      name: string;
      hero: string;
      portraits: string[];
      stories: number;
      moss: number;
      grams: number;
      insulation: number;
      night: number;
      meals: number;
      notes: number;
      lived?: number;
      metToni?: boolean;
      observedCount?: number;
      eggsEaten?: number;
      foxDeterred?: number;
      usedPassage?: boolean;
    }
  | { type: 'pause'; discoveredNotes: NoteId[]; goalText: string }
  | { type: 'notes'; lived: number; landscapes: number; flora: number; stage: number; answered: number; trails: number; name: string; hero: string; stories: number; moss: number; discoveredNotes: NoteId[]; observed?: readonly string[]; winter?: number; winter2?: number; conversations?: readonly ConversationLogEntry[] }
  | {
      type: 'shelter';
      shelterId: ShelterId;
      isNight1BirthNest: boolean;
      isTopShelter: boolean;
      isNewStageShelter: boolean;
    }
  | {
      type: 'night_transition';
      nextChapter?: string;
      name: string;
      hero: string;
      completedNight: number;
      nextNight: number;
      foodCollectedThisNight: number;
      gramsGainedThisNight: number;
      moss: number;
      energy: number;
      weightGrams: number;
      targetWinterWeightGrams: number;
      shelterId: ShelterId;
      tip: string;
    }
  | {
      type: 'daybreak_penalty';
      energyPenalty: number;
    }
  | {
      type: 'fox_caught';
      energyPenalty: number;
      weightPenaltyGrams: number;
    }
  | {
      type: 'hazard_hit';
      source: 'mower' | 'dog';
      energyPenalty: number;
      weightPenaltyGrams: number;
    };

export type ModalAction =
  | { type: 'name'; index: number }
  | { type: 'story_later'; index: number }
  | { type: 'story_reward'; index: number; moss: boolean }
  | { type: 'hibernate' | 'retry_winter' }
  | { type: 'resume' }
  | { type: 'open_pause' }
  | { type: 'open_notes' }
  | { type: 'sleep_at_shelter'; shelterId: ShelterId }
  | { type: 'confirm_night_transition' }
  | { type: 'confirm_daybreak_restart' }
  | { type: 'confirm_fox_recover' }
  | { type: 'reset_save' }
  | { type: 'return_to_menu' };

export type DebugAction =
  | { type: 'cycle_speed' }
  | { type: 'reset_night' }
  | { type: 'toggle_food_markers' }
  | { type: 'toggle_colliders' }
  | { type: 'story_force_start' }
  | { type: 'story_reset' }
  | { type: 'story_skip_phase' }
  | { type: 'story_toggle_debug' }
  | { type: 'story_spawn_egg' }
  | { type: 'story_dog_detect_player' }
  | { type: 'story_teleport_coop' }
  | { type: 'micro_select_prev' }
  | { type: 'micro_select_next' }
  | { type: 'micro_force_start' }
  | { type: 'micro_abort' }
  | { type: 'micro_reset_cooldowns' }
  | { type: 'micro_toggle_scheduler' }
  | { type: 'micro_cycle_seed' }
  | { type: 'micro_toggle_overlay' }
  | { type: 'micro_toggle_kind' }
  | { type: 'micro_cycle_rarity_filter' }
  | { type: 'micro_cycle_sim_weather' }
  | { type: 'micro_cycle_sim_phase' }
  | { type: 'micro_toggle_habitats' }
  | { type: 'micro_reset_sim' };

export interface ToastPayload {
  message: string;
  tone?: 'info' | 'good' | 'warn';
  durationMs?: number;
}

export interface GameSceneInitData {
  audioContext?: AudioContext | null;
  loadSaved?: boolean;
  /** Set when the world is to be edited instead of played. */
  editor?: typeof import('../editor/WorldEditor').WorldEditor;
  /** Called with an empty scene. Whoever sets this plants the garden and begins the game when it suits the player. */
  takeOver?: (garden: import('./GameScene').GameScene) => void;
}
