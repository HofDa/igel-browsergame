import { GAME_CONFIG, type FoodType, type NoteId, type ShelterId, type ZoneId } from '../config/gameConfig';
import type { GameStats, MissionProgress, SaveData } from '../systems/SaveSystem';

export class GameState {
  public night: number;
  public lastShelterId: ShelterId;
  public energy: number;
  public fatReserves: number;
  public collectedFoodIds: string[];
  public discoveredShelters: ShelterId[];
  public discoveredNotes: NoteId[];
  public missions: MissionProgress;
  public stats: GameStats;

  constructor(initial?: Partial<SaveData>) {
    this.night = initial?.night ?? 1;
    this.lastShelterId = initial?.lastShelterId ?? 'shelter_birth_nest';
    this.energy = initial?.energy ?? GAME_CONFIG.energy.initialEnergy;
    this.fatReserves = initial?.fatReserves ?? GAME_CONFIG.energy.initialFatReserves;
    this.collectedFoodIds = initial?.collectedFoodIds ? [...initial.collectedFoodIds] : [];
    this.discoveredShelters = initial?.discoveredShelters
      ? [...initial.discoveredShelters]
      : ['shelter_birth_nest'];
    this.discoveredNotes = initial?.discoveredNotes
      ? [...initial.discoveredNotes]
      : ['note_birth_nest'];
    this.missions = initial?.missions
      ? { ...initial.missions }
      : {
          foundFirstFood: false,
          enteredWildGarden: false,
          crossedHedgeCorridor: false,
          reachedNewShelter: false,
          nightsCompleted: 0
        };
    this.stats = initial?.stats
      ? { ...initial.stats }
      : {
          totalFoodCollected: 0,
          earthwormsEaten: 0,
          beetlesEaten: 0,
          foxEncounters: 0
        };
  }

  public static createFresh(): GameState {
    return new GameState();
  }

  public static fromSaveData(data: SaveData): GameState {
    return new GameState(data);
  }

  public recordFoodCollected(foodId: string, foodType: FoodType, energy: number, fatReserves: number): NoteId | null {
    if (!this.collectedFoodIds.includes(foodId)) {
      this.collectedFoodIds.push(foodId);
    }
    this.energy = energy;
    this.fatReserves = fatReserves;
    this.missions.foundFirstFood = true;
    this.stats.totalFoodCollected += 1;
    if (foodType === 'earthworm') {
      this.stats.earthwormsEaten += 1;
    } else {
      this.stats.beetlesEaten += 1;
    }
    return this.unlockNote('note_foraging');
  }

  public recordZoneEntered(zone: ZoneId): NoteId | null {
    if (zone === 'area_b_wild_garden') {
      this.missions.enteredWildGarden = true;
      return null;
    }
    if (zone === 'area_c_hedge_corridor') {
      this.missions.crossedHedgeCorridor = true;
      return this.unlockNote('note_hedge_corridor');
    }
    if (zone === 'area_d_shelter') {
      this.missions.crossedHedgeCorridor = true;
      return this.unlockNote('note_hedge_corridor');
    }
    return null;
  }

  public recordShelterDiscovered(shelterId: ShelterId): NoteId | null {
    if (!this.discoveredShelters.includes(shelterId)) {
      this.discoveredShelters.push(shelterId);
    }
    if (shelterId === 'shelter_deadwood_pile') {
      this.missions.reachedNewShelter = true;
      return this.unlockNote('note_day_shelter');
    }
    return null;
  }

  public recordFoxEncounter(): NoteId | null {
    this.stats.foxEncounters += 1;
    return this.unlockNote('note_fox_danger');
  }

  public unlockNote(noteId: NoteId): NoteId | null {
    if (this.discoveredNotes.includes(noteId)) {
      return null;
    }
    this.discoveredNotes.push(noteId);
    return noteId;
  }

  public completeNightAtShelter(shelterId: ShelterId, restedEnergy: number, fatReserves: number): void {
    this.recordShelterDiscovered(shelterId);
    this.lastShelterId = shelterId;
    this.night += 1;
    this.missions.nightsCompleted += 1;
    this.energy = restedEnergy;
    this.fatReserves = fatReserves;
    // Fresh nocturnal foraging spots appear on each new night
    this.collectedFoodIds = [];
  }

  public syncResources(energy: number, fatReserves: number): void {
    this.energy = Math.round(energy * 10) / 10;
    this.fatReserves = Math.round(fatReserves * 10) / 10;
  }

  public toSaveData(): SaveData {
    return {
      version: GAME_CONFIG.save.version,
      savedAt: new Date().toISOString(),
      night: this.night,
      lastShelterId: this.lastShelterId,
      energy: Math.round(this.energy * 10) / 10,
      fatReserves: Math.round(this.fatReserves * 10) / 10,
      collectedFoodIds: [...this.collectedFoodIds],
      discoveredShelters: [...this.discoveredShelters],
      discoveredNotes: [...this.discoveredNotes],
      missions: { ...this.missions },
      stats: { ...this.stats }
    };
  }
}
