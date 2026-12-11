export type Direction4 = 'down' | 'up' | 'left' | 'right';

export type Direction8 = 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne' | 'e' | 'se';

export type FoodType = 'earthworm' | 'ground_beetle';

export type ShelterId = 'shelter_birth_nest' | 'shelter_deadwood_pile';

export type ZoneId =
  | 'area_a_nest'
  | 'area_b_wild_garden'
  | 'area_c_hedge_corridor'
  | 'area_d_shelter';

export type NoteId =
  | 'note_birth_nest'
  | 'note_foraging'
  | 'note_hedge_corridor'
  | 'note_fox_danger'
  | 'note_day_shelter';

export const GAME_CONFIG = {
  display: {
    baseWidth: 640,
    baseHeight: 360,
    tileSize: 32,
    backgroundColor: '#0e1612',
    hudSafeMargin: 10
  },

  world: {
    tilesX: 48,
    tilesY: 32,
    get width(): number {
      return this.tilesX * GAME_CONFIG.display.tileSize;
    },
    get height(): number {
      return this.tilesY * GAME_CONFIG.display.tileSize;
    }
  },

  camera: {
    followLerpX: 0.11,
    followLerpY: 0.11,
    deadzoneWidth: 48,
    deadzoneHeight: 32
  },

  player: {
    spriteWidth: 48,
    spriteHeight: 48,
    colliderWidth: 18,
    colliderHeight: 12,
    colliderOffsetX: 15,
    colliderOffsetY: 31,
    moveSpeed: 98,
    exhaustedSpeedMultiplier: 0.65,
    coverSpeedMultiplier: 0.84,
    interactionRadius: 52
  },

  sniff: {
    durationSeconds: 3.6,
    cooldownSeconds: 1.4,
    radius: 260,
    shelterRadius: 310,
    energyCost: 2.5
  },

  energy: {
    maxEnergy: 100,
    initialEnergy: 78,
    minEnergy: 0,
    maxFatReserves: 100,
    initialFatReserves: 16,
    idleDrainPerSecond: 0.055,
    moveDrainPerSecond: 0.22,
    lowEnergyThreshold: 25,
    sleepEnergyRestore: 42,
    minRestedEnergy: 65,
    overflowEnergyToFatRatio: 0.35,
    sunriseEnergyPenalty: 25,
    foxAttackEnergyPenalty: 20
  },

  food: {
    earthworm: {
      energyGain: 18,
      fatGain: 6
    },
    ground_beetle: {
      energyGain: 26,
      fatGain: 10
    }
  },

  time: {
    startHour: 20,
    endHour: 6,
    totalSimulatedMinutes: 600,
    nightDurationRealSeconds: 300,
    duskEndMinutes: 75, // 21:15
    dawnStartMinutes: 480, // 04:00
    sunriseWarningMinutes: 555, // 05:15
    debugTimeScales: [1, 5, 15, 30] as const
  },

  fox: {
    spriteWidth: 64,
    spriteHeight: 48,
    colliderWidth: 26,
    colliderHeight: 16,
    patrolSpeed: 54,
    chaseSpeed: 106,
    searchSpeed: 64,
    detectionRadiusOpen: 175,
    detectionRadiusInCover: 46,
    loseSightRadius: 235,
    catchDistance: 24,
    alertDurationSeconds: 0.85,
    searchDurationSeconds: 3.2,
    waypointArrivalDistance: 12,
    attackCooldownSeconds: 2.5,
    leashBounds: {
      minX: 11 * 32,
      maxX: 32 * 32,
      minY: 3 * 32,
      maxY: 28 * 32
    }
  },

  save: {
    storageKey: 'igel_mein_erstes_jahr_save',
    version: 1 as const
  }
} as const;
