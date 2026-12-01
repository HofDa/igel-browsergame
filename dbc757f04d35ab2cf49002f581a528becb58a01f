import { GAME_CONFIG, type NoteId, type ShelterId } from '../config/gameConfig';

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
  nightsCompleted: number;
}

export interface GameStats {
  totalFoodCollected: number;
  earthwormsEaten: number;
  beetlesEaten: number;
  foxEncounters: number;
}

export interface SaveDataV1 {
  version: 1;
  savedAt: string;
  night: number;
  lastShelterId: ShelterId;
  energy: number;
  fatReserves: number;
  collectedFoodIds: string[];
  discoveredShelters: ShelterId[];
  discoveredNotes: NoteId[];
  missions: MissionProgress;
  stats: GameStats;
}

export type SaveData = SaveDataV1;

const VALID_SHELTER_IDS: readonly ShelterId[] = ['shelter_birth_nest', 'shelter_deadwood_pile'];
const VALID_NOTE_IDS: readonly NoteId[] = [
  'note_birth_nest',
  'note_foraging',
  'note_hedge_corridor',
  'note_fox_danger',
  'note_day_shelter'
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
  return typeof value === 'string' && (VALID_NOTE_IDS as readonly string[]).includes(value);
}

export function migrateSaveData(raw: unknown): SaveData | null {
  if (!isObjectRecord(raw)) {
    return null;
  }

  const version = raw.version;
  if (version !== 1) {
    // Future schema migrations (v1 -> v2, etc.) plug in here cleanly.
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

  const fatReserves =
    typeof raw.fatReserves === 'number' && Number.isFinite(raw.fatReserves)
      ? clamp(raw.fatReserves, 0, GAME_CONFIG.energy.maxFatReserves)
      : GAME_CONFIG.energy.initialFatReserves;

  const collectedFoodIds = Array.isArray(raw.collectedFoodIds)
    ? raw.collectedFoodIds.filter((id): id is string => typeof id === 'string')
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

  const rawMissions = isObjectRecord(raw.missions) ? raw.missions : {};
  const missions: MissionProgress = {
    foundFirstFood: Boolean(rawMissions.foundFirstFood),
    enteredWildGarden: Boolean(rawMissions.enteredWildGarden),
    crossedHedgeCorridor: Boolean(rawMissions.crossedHedgeCorridor),
    reachedNewShelter: Boolean(rawMissions.reachedNewShelter),
    nightsCompleted:
      typeof rawMissions.nightsCompleted === 'number' && Number.isFinite(rawMissions.nightsCompleted)
        ? Math.max(0, Math.floor(rawMissions.nightsCompleted))
        : 0
  };

  const rawStats = isObjectRecord(raw.stats) ? raw.stats : {};
  const stats: GameStats = {
    totalFoodCollected:
      typeof rawStats.totalFoodCollected === 'number' && Number.isFinite(rawStats.totalFoodCollected)
        ? Math.max(0, Math.floor(rawStats.totalFoodCollected))
        : 0,
    earthwormsEaten:
      typeof rawStats.earthwormsEaten === 'number' && Number.isFinite(rawStats.earthwormsEaten)
        ? Math.max(0, Math.floor(rawStats.earthwormsEaten))
        : 0,
    beetlesEaten:
      typeof rawStats.beetlesEaten === 'number' && Number.isFinite(rawStats.beetlesEaten)
        ? Math.max(0, Math.floor(rawStats.beetlesEaten))
        : 0,
    foxEncounters:
      typeof rawStats.foxEncounters === 'number' && Number.isFinite(rawStats.foxEncounters)
        ? Math.max(0, Math.floor(rawStats.foxEncounters))
        : 0
  };

  return {
    version: 1,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    night,
    lastShelterId,
    energy,
    fatReserves,
    collectedFoodIds,
    discoveredShelters,
    discoveredNotes,
    missions,
    stats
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
