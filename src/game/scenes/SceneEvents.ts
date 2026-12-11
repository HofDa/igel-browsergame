import type { NoteId, ShelterId, ZoneId } from '../config/gameConfig';
import type { FoxState } from '../systems/FoxAI';
import type { NightPhase } from '../systems/TimeSystem';

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  MENU: 'MenuScene',
  GAME: 'GameScene',
  UI: 'UIScene',
  REFERENCE: 'ReferenceGardenScene',
  SHOWCASE: 'ShowcaseScene'
} as const;

export const GAME_EVENTS = {
  HUD_UPDATE: 'hud:update',
  TOAST: 'ui:toast',
  OPEN_MODAL: 'ui:open_modal',
  CLOSE_MODAL: 'ui:close_modal',
  MODAL_ACTION: 'game:modal_action',
  DEBUG_ACTION: 'game:debug_action',
  TOUCH_AXIS: 'input:touch_axis',
  TOUCH_ACTION: 'input:touch_action'
} as const;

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
  fatReserves: number;
  foxState: FoxState;
  foxDistance: number;
  inCover: boolean;
  showFoodMarkers: boolean;
  showColliders: boolean;
}

export interface HudSnapshot {
  energy: number;
  maxEnergy: number;
  fatReserves: number;
  maxFatReserves: number;
  isLowEnergy: boolean;
  isExhausted: boolean;
  night: number;
  clockFormatted: string;
  remainingSimulatedMinutes: number;
  phase: NightPhase;
  nightProgress: number;
  zoneId: ZoneId;
  goalText: string;
  isInCover: boolean;
  isSniffing: boolean;
  interactionPrompt: string | null;
  discoveredNotes: NoteId[];
  debug: DebugTelemetry;
}

export type ModalPayload =
  | { type: 'pause'; discoveredNotes: NoteId[]; goalText: string }
  | { type: 'notes'; discoveredNotes: NoteId[] }
  | {
      type: 'shelter';
      shelterId: ShelterId;
      isNight1BirthNest: boolean;
    }
  | {
      type: 'night_transition';
      completedNight: number;
      nextNight: number;
      foodCollectedThisNight: number;
      energy: number;
      fatReserves: number;
      tip: string;
    }
  | {
      type: 'daybreak_penalty';
      energyPenalty: number;
    }
  | {
      type: 'fox_caught';
      energyPenalty: number;
    };

export type ModalAction =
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
  | { type: 'toggle_colliders' };

export interface ToastPayload {
  message: string;
  tone?: 'info' | 'good' | 'warn';
  durationMs?: number;
}

export interface GameSceneInitData {
  loadSaved?: boolean;
}
