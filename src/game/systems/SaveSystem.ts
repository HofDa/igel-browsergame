import { WORLD_LAYOUT_VERSION, fromLayout } from '../config/worldLayout';
import { landscapeMask } from '../config/valleyHabitats';
import { floraMask } from '../config/valleyFlora';
import { MOMENT_MASK } from '../config/journeyStretches';
import { chapterTitles } from './AutumnChapters';
import { LIVED_MASK, names } from './TrailMemories';
import { WINTER2_MASK, WINTER_MASK } from './WinterQuestion';
import { ALL_NOTE_IDS, GAME_CONFIG, type NoteId, type ShelterId } from '../config/gameConfig';
import type { ConversationLogEntry } from '../story/ComicBubble';
import type { BeatKind } from '../story/Script';
import type { FallenAppleObject, MicroEventPersistenceData } from './WildlifeMicroEvents';
import type {
  StoryEventLifecycle,
  StoryEventPersistenceRecord
} from './WildlifeStoryEvents';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface MissionProgress {
  foundFirstFood: boolean;
  enteredWildGarden: boolean;
  crossedHedgeCorridor: boolean;
  reachedNewShelter: boolean;
  enteredTerraceGarden: boolean;
  usedHedgehogPassage: boolean;
  reachedTerraceShelter: boolean;
  enteredSuburbGarden: boolean;
  reachedSuburbShelter: boolean;
  stage?: number;
  bosses?: number;
  nestMask?: number;
  spring?: boolean;
  stories?: number;
  trails?: number;
  answeredCalls?: number;
  metToni?: boolean;
  flora?: number;
  landscapes?: number;
  nameIndex?: number;
  moss?: number;
  /** Micro events the hedgehog has watched up close (story observations), e.g. 'ME-045'. */
  observed?: string[];
  /** Bitmask of memorable lived moments (milk bowl, net escape, dog curl, road quill, poison). */
  lived?: number;
  /** Bitmask of First-Garden tutorial skills practiced in Stage 0. */
  tutorial?: number;
  /** Bitmask of landmark moments along the journey stretches (journeyStretches.ts). */
  moments?: number;
  /** Story flags set by encounters made in the world editor, e.g. 'eulentor'. */
  flags?: string[];
  /** Bitmask of „Wer ist der Winter?“ answers and thoughts already told (WinterQuestion.ts). */
  winter?: number;
  /** Second bitmask for WinterQuestion beats beyond 31 bits. */
  winter2?: number;
  /** World-editor encounters that are finished for good. */
  encounters?: string[];
  nightsCompleted: number;
}

export interface GameStats {
  totalFoodCollected: number;
  earthwormsEaten: number;
  beetlesEaten: number;
  larvaeEaten: number;
  woodliceEaten: number;
  snailsEaten: number;
  eggsEaten: number;
  climbsCompleted: number;
  foxEncounters: number;
  foxDeterred: number;
}

export interface SaveDataV2 {
  version: 2;
  /** World layout the saved positions refer to; missing in saves from the compact strip. */
  layout?: number;
  savedAt: string;
  night: number;
  lastShelterId: ShelterId;
  energy: number;
  weightGrams: number;
  collectedFoodIds: string[];
  collectedHideoutIds: string[];
  discoveredShelters: ShelterId[];
  discoveredNotes: NoteId[];
  missions: MissionProgress;
  stats: GameStats;
  storyEvents: Record<string, StoryEventPersistenceRecord>;
  microEvents: MicroEventPersistenceData;
  /** Recent comic-strip conversations shown in the Journal's „Gespräche unterwegs“. */
  conversations?: ConversationLogEntry[];
}

export type SaveData = SaveDataV2;

const VALID_SHELTER_IDS: readonly ShelterId[] = [
  'shelter_birth_nest',
  'shelter_deadwood_pile',
  'shelter_shed_hollow',
  'shelter_hedgehog_house',
  'shelter_roots',
  'shelter_windthrow',
  'shelter_tappeiner_wall'
];

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function isValidShelterId(value: unknown): value is ShelterId {
  return typeof value === 'string' && (VALID_SHELTER_IDS as readonly string[]).includes(value);
}

function isValidNoteId(value: unknown): value is NoteId {
  return typeof value === 'string' && (ALL_NOTE_IDS as readonly string[]).includes(value);
}

function readInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : fallback;
}

export function migrateSaveData(raw: unknown): SaveData | null {
  if (!isObjectRecord(raw)) {
    return null;
  }

  const version = raw.version;
  if (version !== 1 && version !== 2) {
    return null;
  }

  const night =
    typeof raw.night === 'number' && Number.isFinite(raw.night)
      ? Math.max(1, Math.floor(raw.night))
      : 1;

  const lastShelterId: ShelterId = isValidShelterId(raw.lastShelterId)
    ? raw.lastShelterId
    : 'shelter_birth_nest';

  const energy =
    typeof raw.energy === 'number' && Number.isFinite(raw.energy)
      ? clamp(raw.energy, GAME_CONFIG.energy.minEnergy, GAME_CONFIG.energy.maxEnergy)
      : GAME_CONFIG.energy.initialEnergy;

  let weightGrams: number = GAME_CONFIG.energy.initialWeightGrams;
  if (version === 2 && typeof raw.weightGrams === 'number' && Number.isFinite(raw.weightGrams)) {
    weightGrams = clamp(
      Math.round(raw.weightGrams),
      GAME_CONFIG.energy.initialWeightGrams - 30,
      GAME_CONFIG.energy.maxWeightGrams
    );
  } else if (version === 1 && typeof raw.fatReserves === 'number' && Number.isFinite(raw.fatReserves)) {
    // Convert legacy v1 0..100 fat reserves into 250g..600g winter weight scale
    const ratio = clamp(raw.fatReserves / 100, 0, 1);
    weightGrams = Math.round(
      GAME_CONFIG.energy.initialWeightGrams +
        ratio * (GAME_CONFIG.energy.targetWinterWeightGrams - GAME_CONFIG.energy.initialWeightGrams)
    );
  }

  const collectedFoodIds = Array.isArray(raw.collectedFoodIds)
    ? raw.collectedFoodIds.filter((id): id is string => typeof id === 'string')
    : [];

  const collectedHideoutIds = Array.isArray(raw.collectedHideoutIds)
    ? raw.collectedHideoutIds.filter((id): id is string => typeof id === 'string')
    : [];

  const discoveredShelters = Array.isArray(raw.discoveredShelters)
    ? raw.discoveredShelters.filter(isValidShelterId)
    : ['shelter_birth_nest' as ShelterId];

  if (!discoveredShelters.includes('shelter_birth_nest')) {
    discoveredShelters.unshift('shelter_birth_nest');
  }

  const discoveredNotes = Array.isArray(raw.discoveredNotes)
    ? raw.discoveredNotes.filter(isValidNoteId)
    : ['note_birth_nest' as NoteId];

  if (!discoveredNotes.includes('note_birth_nest')) {
    discoveredNotes.unshift('note_birth_nest');
  }

  const readIds = (value: unknown): string[] => Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === 'string' && /^[\w@,.-]{1,60}$/.test(id)))].slice(0, 500)
    : [];
  const rawMissions = isObjectRecord(raw.missions) ? raw.missions : {};
  const missions: MissionProgress = {
    foundFirstFood: Boolean(rawMissions.foundFirstFood),
    enteredWildGarden: Boolean(rawMissions.enteredWildGarden),
    crossedHedgeCorridor: Boolean(rawMissions.crossedHedgeCorridor),
    reachedNewShelter: Boolean(rawMissions.reachedNewShelter),
    enteredTerraceGarden: Boolean(rawMissions.enteredTerraceGarden),
    usedHedgehogPassage: Boolean(rawMissions.usedHedgehogPassage),
    reachedTerraceShelter: Boolean(rawMissions.reachedTerraceShelter),
    enteredSuburbGarden: Boolean(rawMissions.enteredSuburbGarden),
    reachedSuburbShelter: Boolean(rawMissions.reachedSuburbShelter),
    bosses: readInt(rawMissions.bosses) & 7,
    stage: Math.min(chapterTitles.length - 1, readInt(rawMissions.stage)),
    nestMask: readInt(rawMissions.nestMask) & 15,
    spring: rawMissions.spring === true,
    landscapes: readInt(rawMissions.landscapes) & landscapeMask,
    flora: readInt(rawMissions.flora) & floraMask,
    answeredCalls: readInt(rawMissions.answeredCalls) & 3,
    metToni: rawMissions.metToni === true || !!(readInt(rawMissions.stories) & 16),
    trails: readInt(rawMissions.trails) & 31,
    nameIndex: Math.min(names.length - 1, readInt(rawMissions.nameIndex)),
    stories: readInt(rawMissions.stories) & 31,
    moss: readInt(rawMissions.moss) & readInt(rawMissions.stories) & 31,
    observed: Array.isArray(rawMissions.observed)
      ? [...new Set(rawMissions.observed.filter((id): id is string => typeof id === 'string' && /^ME-\d{3}$/.test(id)))].slice(0, 120)
      : [],
    lived: readInt(rawMissions.lived) & LIVED_MASK,
    tutorial: readInt(rawMissions.tutorial) & 31,
    moments: readInt(rawMissions.moments) & MOMENT_MASK,
    flags: readIds(rawMissions.flags),
    // Undefined in saves from before the Winter question: GameScene then skips the answers already due.
    winter: rawMissions.winter === undefined ? undefined : readInt(rawMissions.winter) & WINTER_MASK,
    winter2: readInt(rawMissions.winter2) & WINTER2_MASK,
    encounters: readIds(rawMissions.encounters),
    nightsCompleted: readInt(rawMissions.nightsCompleted)
  };

  const rawStats = isObjectRecord(raw.stats) ? raw.stats : {};
  const stats: GameStats = {
    totalFoodCollected: readInt(rawStats.totalFoodCollected),
    earthwormsEaten: readInt(rawStats.earthwormsEaten),
    beetlesEaten: readInt(rawStats.beetlesEaten),
    larvaeEaten: readInt(rawStats.larvaeEaten),
    woodliceEaten: readInt(rawStats.woodliceEaten),
    snailsEaten: readInt(rawStats.snailsEaten),
    eggsEaten: readInt(rawStats.eggsEaten),
    climbsCompleted: readInt(rawStats.climbsCompleted),
    foxEncounters: readInt(rawStats.foxEncounters),
    foxDeterred: readInt(rawStats.foxDeterred)
  };

  const validLifecycles: readonly StoryEventLifecycle[] = [
    'INACTIVE',
    'ELIGIBLE',
    'STARTING',
    'RUNNING',
    'COMPLETED',
    'CLEANUP'
  ];
  const storyEvents: Record<string, StoryEventPersistenceRecord> = {};
  if (isObjectRecord(raw.storyEvents)) {
    for (const [eventId, rawRec] of Object.entries(raw.storyEvents)) {
      if (!isObjectRecord(rawRec)) continue;
      const lifecycle =
        typeof rawRec.lifecycle === 'string' &&
        (validLifecycles as readonly string[]).includes(rawRec.lifecycle)
          ? (rawRec.lifecycle as StoryEventLifecycle)
          : 'INACTIVE';
      storyEvents[eventId] = {
        id: typeof rawRec.id === 'string' ? rawRec.id : eventId,
        lifecycle,
        completed: Boolean(rawRec.completed),
        phase: typeof rawRec.phase === 'string' ? rawRec.phase : 'INACTIVE',
        phaseElapsedSeconds:
          typeof rawRec.phaseElapsedSeconds === 'number' && Number.isFinite(rawRec.phaseElapsedSeconds)
            ? Math.max(0, rawRec.phaseElapsedSeconds)
            : 0,
        totalElapsedSeconds:
          typeof rawRec.totalElapsedSeconds === 'number' && Number.isFinite(rawRec.totalElapsedSeconds)
            ? Math.max(0, rawRec.totalElapsedSeconds)
            : 0,
        data: isObjectRecord(rawRec.data) ? { ...rawRec.data } : {}
      };
    }
  }

  const rawMicro = isObjectRecord(raw.microEvents) ? raw.microEvents : {};
  const fallenApples: FallenAppleObject[] = Array.isArray(rawMicro.fallenApples)
    ? rawMicro.fallenApples
        .filter(isObjectRecord)
        .filter(
          (a) =>
            typeof a.id === 'string' &&
            typeof a.treeId === 'string' &&
            typeof a.x === 'number' &&
            Number.isFinite(a.x) &&
            typeof a.y === 'number' &&
            Number.isFinite(a.y)
        )
        .map((a) => ({
          id: a.id as string,
          treeId: a.treeId as string,
          // Older saves stored positions in their own layout (or the compact legacy strip).
          x: fromLayout(typeof raw.layout === 'number' ? raw.layout : undefined, a.x as number),
          y: a.y as number,
          droppedAtNight: readInt(a.droppedAtNight, 1),
          ageSeconds:
            typeof a.ageSeconds === 'number' && Number.isFinite(a.ageSeconds)
              ? Math.max(0, a.ageSeconds)
              : 0
        }))
    : [];
  const consumedBonusPreyIds = Array.isArray(rawMicro.consumedBonusPreyIds)
    ? rawMicro.consumedBonusPreyIds.filter((id): id is string => typeof id === 'string')
    : [];
  const cooldownsRemaining: Record<string, number> = {};
  if (isObjectRecord(rawMicro.cooldownsRemaining)) {
    for (const [k, v] of Object.entries(rawMicro.cooldownsRemaining)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        cooldownsRemaining[k] = v;
      }
    }
  }
  const microEvents: MicroEventPersistenceData = {
    fallenApples,
    consumedBonusPreyIds,
    cooldownsRemaining
  };

  const validKinds: readonly BeatKind[] = ['say', 'think', 'memory', 'caption', 'sound'];
  const conversations: ConversationLogEntry[] = Array.isArray(raw.conversations)
    ? raw.conversations
        .filter(isObjectRecord)
        .map((entry): ConversationLogEntry | null => {
          const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, 60) : '';
          const beats = Array.isArray(entry.beats)
            ? entry.beats
                .filter(isObjectRecord)
                .map((b) => {
                  const kind = typeof b.kind === 'string' && (validKinds as readonly string[]).includes(b.kind)
                    ? (b.kind as BeatKind)
                    : 'say';
                  const text = typeof b.text === 'string' ? b.text.trim().slice(0, 360) : '';
                  const who = typeof b.who === 'string' ? b.who.trim().slice(0, 48) : '';
                  return text ? { kind, who, text, self: Boolean(b.self) } : null;
                })
                .filter((b): b is ConversationLogEntry['beats'][number] => b !== null)
                .slice(0, 28)
            : [];
          return title && beats.length ? { title, beats } : null;
        })
        .filter((e): e is ConversationLogEntry => e !== null)
        .slice(0, 16)
    : [];

  return {
    version: 2,
    layout: WORLD_LAYOUT_VERSION,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    night,
    lastShelterId,
    energy,
    weightGrams,
    collectedFoodIds,
    collectedHideoutIds,
    discoveredShelters,
    discoveredNotes,
    missions,
    stats,
    storyEvents,
    microEvents,
    ...(conversations.length ? { conversations } : {})
  };
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class SaveSystem {
  private readonly storage: StorageLike | null;
  private readonly storageKey: string;

  constructor(storage?: StorageLike | null, storageKey?: string) {
    this.storage = storage === undefined ? getBrowserStorage() : storage;
    this.storageKey = storageKey ?? GAME_CONFIG.save.storageKey;
  }

  public save(data: SaveData): boolean {
    if (!this.storage) {
      return false;
    }
    try {
      const payload: SaveData = {
        ...data,
        version: GAME_CONFIG.save.version,
        savedAt: data.savedAt || new Date().toISOString()
      };
      this.storage.setItem(this.storageKey, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  public load(): SaveData | null {
    if (!this.storage) {
      return null;
    }
    try {
      const rawText = this.storage.getItem(this.storageKey);
      if (!rawText) {
        return null;
      }
      const parsed: unknown = JSON.parse(rawText);
      return migrateSaveData(parsed);
    } catch {
      return null;
    }
  }

  public hasSave(): boolean {
    return this.load() !== null;
  }

  public reset(): boolean {
    if (!this.storage) {
      return false;
    }
    try {
      this.storage.removeItem(this.storageKey);
      return true;
    } catch {
      return false;
    }
  }
}
