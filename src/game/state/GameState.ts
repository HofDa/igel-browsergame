import { WORLD_LAYOUT_VERSION } from '../config/worldLayout';
import { GAME_CONFIG, type FoodType, type NoteId, type ShelterId, type ZoneId } from '../config/gameConfig';
import type { ConversationLogEntry } from '../story/ComicBubble';
import type { GameStats, MissionProgress, SaveData } from '../systems/SaveSystem';
import type { MicroEventPersistenceData } from '../systems/WildlifeMicroEvents';
import type { StoryEventPersistenceRecord } from '../systems/WildlifeStoryEvents';

export class GameState {
  public night: number;
  public lastShelterId: ShelterId;
  public energy: number;
  public weightGrams: number;
  public collectedFoodIds: string[];
  public collectedHideoutIds: string[];
  public discoveredShelters: ShelterId[];
  public discoveredNotes: NoteId[];
  public missions: MissionProgress;
  public stats: GameStats;
  public storyEvents: Record<string, StoryEventPersistenceRecord>;
  public microEvents: MicroEventPersistenceData;
  public conversations: ConversationLogEntry[];

  constructor(initial?: Partial<SaveData>) {
    this.night = initial?.night ?? 1;
    this.lastShelterId = initial?.lastShelterId ?? 'shelter_birth_nest';
    this.energy = initial?.energy ?? GAME_CONFIG.energy.initialEnergy;
    this.weightGrams = initial?.weightGrams ?? GAME_CONFIG.energy.initialWeightGrams;
    this.collectedFoodIds = initial?.collectedFoodIds ? [...initial.collectedFoodIds] : [];
    this.collectedHideoutIds = initial?.collectedHideoutIds ? [...initial.collectedHideoutIds] : [];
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
          enteredTerraceGarden: false,
          usedHedgehogPassage: false,
          reachedTerraceShelter: false,
          enteredSuburbGarden: false,
          reachedSuburbShelter: false,
          nightsCompleted: 0
        };
    this.stats = initial?.stats
      ? { ...initial.stats }
      : {
          totalFoodCollected: 0,
          earthwormsEaten: 0,
          beetlesEaten: 0,
          larvaeEaten: 0,
          woodliceEaten: 0,
          snailsEaten: 0,
          eggsEaten: 0,
          climbsCompleted: 0,
          foxEncounters: 0,
          foxDeterred: 0
        };
    this.storyEvents = initial?.storyEvents ? { ...initial.storyEvents } : {};
    this.microEvents = initial?.microEvents
      ? {
          fallenApples: initial.microEvents.fallenApples.map((a) => ({ ...a })),
          consumedBonusPreyIds: [...initial.microEvents.consumedBonusPreyIds],
          cooldownsRemaining: { ...initial.microEvents.cooldownsRemaining }
        }
      : {
          fallenApples: [],
          consumedBonusPreyIds: [],
          cooldownsRemaining: {}
        };
    this.conversations = initial?.conversations
      ? initial.conversations.map((c) => ({ title: c.title, beats: c.beats.map((b) => ({ ...b })) }))
      : [];
  }

  public static createFresh(): GameState {
    return new GameState();
  }

  public static fromSaveData(data: SaveData): GameState {
    return new GameState(data);
  }

  public recordFoodCollected(
    foodId: string,
    foodType: FoodType,
    energy: number,
    weightGrams: number,
    isHideout = false
  ): NoteId | null {
    const bucket = isHideout ? this.collectedHideoutIds : this.collectedFoodIds;
    if (!bucket.includes(foodId)) {
      bucket.push(foodId);
    }
    this.energy = energy;
    this.weightGrams = weightGrams;
    this.missions.foundFirstFood = true;
    this.stats.totalFoodCollected += 1;

    switch (foodType) {
      case 'earthworm':
        this.stats.earthwormsEaten += 1;
        break;
      case 'ground_beetle':
        this.stats.beetlesEaten += 1;
        break;
      case 'beetle_larva':
        this.stats.larvaeEaten += 1;
        break;
      case 'woodlouse':
        this.stats.woodliceEaten += 1;
        break;
      case 'garden_snail':
        this.stats.snailsEaten += 1;
        return this.unlockNote('note_snail_fallback') ?? this.unlockNote('note_foraging');
      case 'brokenChickenEgg':
        this.stats.eggsEaten += 1;
        return this.unlockNote('note_marten_egg') ?? this.unlockNote('note_foraging');
    }

    return this.unlockNote('note_foraging');
  }

  public recordZoneEntered(zone: ZoneId): NoteId | null {
    if (zone === 'area_b_wild_garden') {
      this.missions.enteredWildGarden = true;
      return null;
    }
    if (zone === 'area_c_hedge_corridor' || zone === 'area_d_shelter') {
      this.missions.crossedHedgeCorridor = true;
      return this.unlockNote('note_hedge_corridor');
    }
    if (zone === 'area_e_terrace_garden') {
      this.missions.enteredTerraceGarden = true;
      return null;
    }
    if (zone === 'area_f_terrace_shelter') {
      this.missions.enteredTerraceGarden = true;
      return null;
    }
    if (
      zone === 'area_g_suburb_front' ||
      zone === 'area_h_suburb_yard' ||
      zone === 'area_i_suburb_shelter'
    ) {
      this.missions.enteredSuburbGarden = true;
      return null;
    }
    return null;
  }

  public recordClimbCompleted(): NoteId | null {
    this.stats.climbsCompleted += 1;
    return this.unlockNote('note_climb_limits');
  }

  public recordHedgehogPassageUsed(): NoteId | null {
    this.missions.usedHedgehogPassage = true;
    return this.unlockNote('note_hedge_corridor');
  }

  public recordShelterDiscovered(shelterId: ShelterId): NoteId | null {
    if (!this.discoveredShelters.includes(shelterId)) {
      this.discoveredShelters.push(shelterId);
    }
    if (shelterId === 'shelter_deadwood_pile') {
      this.missions.reachedNewShelter = true;
      return this.unlockNote('note_day_shelter');
    }
    if (shelterId === 'shelter_shed_hollow') {
      this.missions.reachedTerraceShelter = true;
      return this.unlockNote('note_day_shelter');
    }
    if (shelterId === 'shelter_hedgehog_house') {
      this.missions.reachedSuburbShelter = true;
      return this.unlockNote('note_day_shelter');
    }
    return null;
  }

  public recordFoxEncounter(): NoteId | null {
    this.stats.foxEncounters += 1;
    return this.unlockNote('note_fox_danger');
  }

  public recordFoxDeterred(): NoteId | null {
    this.stats.foxDeterred += 1;
    return this.unlockNote('note_fox_danger');
  }

  public unlockNote(noteId: NoteId): NoteId | null {
    if (this.discoveredNotes.includes(noteId)) {
      return null;
    }
    this.discoveredNotes.push(noteId);
    return noteId;
  }

  public completeNightAtShelter(shelterId: ShelterId, restedEnergy: number, weightGrams: number): void {
    this.recordShelterDiscovered(shelterId);
    this.lastShelterId = shelterId;
    this.night += 1;
    this.missions.nightsCompleted += 1;
    this.energy = restedEnergy;
    this.weightGrams = weightGrams;
    // Fresh nocturnal foraging spots appear on each new night
    this.collectedFoodIds = [];
    this.collectedHideoutIds = [];
  }

  public syncResources(energy: number, weightGrams: number): void {
    this.energy = Math.round(energy * 10) / 10;
    this.weightGrams = Math.round(weightGrams);
  }

  public syncStoryEvents(records: Record<string, StoryEventPersistenceRecord>): void {
    this.storyEvents = { ...records };
  }

  public syncMicroEvents(data: MicroEventPersistenceData): void {
    this.microEvents = {
      fallenApples: data.fallenApples.map((a) => ({ ...a })),
      consumedBonusPreyIds: [...data.consumedBonusPreyIds],
      cooldownsRemaining: { ...data.cooldownsRemaining }
    };
  }

  public toSaveData(): SaveData {
    return {
      version: GAME_CONFIG.save.version,
      layout: WORLD_LAYOUT_VERSION,
      savedAt: new Date().toISOString(),
      night: this.night,
      lastShelterId: this.lastShelterId,
      energy: Math.round(this.energy * 10) / 10,
      weightGrams: Math.round(this.weightGrams),
      collectedFoodIds: [...this.collectedFoodIds],
      collectedHideoutIds: [...this.collectedHideoutIds],
      discoveredShelters: [...this.discoveredShelters],
      discoveredNotes: [...this.discoveredNotes],
      missions: { ...this.missions },
      stats: { ...this.stats },
      storyEvents: { ...this.storyEvents },
      microEvents: {
        fallenApples: this.microEvents.fallenApples.map((a) => ({ ...a })),
        consumedBonusPreyIds: [...this.microEvents.consumedBonusPreyIds],
        cooldownsRemaining: { ...this.microEvents.cooldownsRemaining }
      },
      ...(this.conversations.length
        ? { conversations: this.conversations.map((c) => ({ title: c.title, beats: c.beats.map((b) => ({ ...b })) })) }
        : {})
    };
  }
}
