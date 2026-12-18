import { WORLD_TILES_X } from './worldLayout';
export type Direction4 = 'down' | 'up' | 'left' | 'right';

export type Direction8 = 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne' | 'e' | 'se';

export type FoodType =
  | 'earthworm'
  | 'ground_beetle'
  | 'beetle_larva'
  | 'woodlouse'
  | 'garden_snail'
  | 'brokenChickenEgg';

export type ShelterId =
  | 'shelter_birth_nest'
  | 'shelter_deadwood_pile'
  | 'shelter_shed_hollow'
  | 'shelter_hedgehog_house'
  | 'shelter_roots'
  | 'shelter_windthrow'
  | 'shelter_tappeiner_wall';

export type ZoneId =
  | 'area_a_nest'
  | 'area_b_wild_garden'
  | 'area_c_hedge_corridor'
  | 'area_d_shelter'
  | 'area_e_terrace_garden'
  | 'area_f_terrace_shelter'
  | 'area_g_suburb_front'
  | 'area_h_suburb_yard'
  | 'area_i_suburb_shelter'
  | 'village_road'
  | 'woodland'
  | 'winter_garden'
  | 'journey_field_margin'
  | 'journey_linden_meadow'
  | 'journey_wet_meadow'
  | 'journey_vegetable_field'
  | 'journey_dry_slope'
  | 'journey_waal_path'
  | 'journey_tappeiner_path'
  | 'journey_kaltern_lake'
  | 'journey_alm_meadow'
  | 'journey_saeben_path'
  | 'journey_apple_rows'
  | 'journey_gravel_bed'
  | 'journey_farm_orchard'
  | 'journey_village_edge'
  | 'journey_larch_hollow'
  | 'journey_windthrow'
  | 'journey_cow_pasture'
  | 'journey_vineyard_terrace'
  | 'journey_chestnut_path';

export type NoteId =
  | 'note_birth_nest'
  | 'note_foraging'
  | 'note_wind_scent'
  | 'note_apple_myth'
  | 'note_snail_fallback'
  | 'note_climb_limits'
  | 'note_hedge_corridor'
  | 'note_window_well'
  | 'note_fox_danger'
  | 'note_day_shelter'
  | 'note_gravel_desert'
  | 'note_light_pollution'
  | 'note_garden_net'
  | 'note_robot_mower'
  | 'note_water_ramp'
  | 'note_milk_and_poison'
  | 'note_marten_egg'
  | 'note_fox_coop'
  | 'note_young_dispersal'
  | 'note_grass_snake'
  | 'note_slow_worm'
  | 'note_solitary'
  | 'note_badger'
  | 'note_owl'
  | 'note_road'
  | 'note_decomposers'
  | 'note_seed_cache'
  | 'note_small_defenders'
  | 'note_hibernation'
  | 'note_endangered';

export const ALL_NOTE_IDS: readonly NoteId[] = [
  'note_birth_nest',
  'note_foraging',
  'note_wind_scent',
  'note_apple_myth',
  'note_snail_fallback',
  'note_climb_limits',
  'note_hedge_corridor',
  'note_window_well',
  'note_fox_danger',
  'note_day_shelter',
  'note_gravel_desert',
  'note_light_pollution',
  'note_garden_net',
  'note_robot_mower',
  'note_water_ramp',
  'note_milk_and_poison',
  'note_marten_egg',
  'note_fox_coop',
  'note_young_dispersal',
  'note_solitary',
  'note_grass_snake',
  'note_slow_worm',
  'note_badger',
  'note_owl',
  'note_road',
  'note_decomposers',
  'note_seed_cache',
  'note_small_defenders',
  'note_hibernation',
  'note_endangered'
];

export const GAME_CONFIG = {
  display: {
    baseWidth: 640,
    baseHeight: 360,
    tileSize: 32,
    backgroundColor: '#0e1612',
    hudSafeMargin: 10
  },

  world: {
    // Gardens plus the journey stretches between them (see worldLayout.ts).
    tilesX: WORLD_TILES_X,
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
    swimSpeed: 56,
    exhaustedSpeedMultiplier: 0.65,
    coverSpeedMultiplier: 0.84,
    sluggishSpeedMultiplier: 0.72,
    snailSlowSeconds: 5.0,
    interactionRadius: 52
  },

  sniff: {
    durationSeconds: 3.6,
    cooldownSeconds: 1.4,
    radius: 260,
    shelterRadius: 310,
    energyCost: 2.0
  },

  energy: {
    maxEnergy: 100,
    initialEnergy: 84,
    minEnergy: 0,
    initialWeightGrams: 250,
    targetWinterWeightGrams: 600,
    maxWeightGrams: 750,
    maxFatReserves: 100,
    initialFatReserves: 0,
    idleDrainPerSecond: 0.05,
    moveDrainPerSecond: 0.21,
    swimDrainPerSecond: 1.4,
    climbEnergyCost: 3.5,
    netEscapeEnergyCost: 6,
    milkBowlPenalty: 18,
    poisonPreyPenalty: 20,
    waterBowlRestore: 25,
    lowEnergyThreshold: 25,
    sleepEnergyRestore: 45,
    topShelterEnergyRestore: 100,
    minRestedEnergy: 70,
    overflowEnergyToGramsRatio: 0.15,
    sunriseEnergyPenalty: 25,
    foxAttackEnergyPenalty: 20,
    foxAttackWeightPenaltyGrams: 12,
    mowerHitEnergyPenalty: 24,
    mowerHitWeightPenaltyGrams: 15,
    dogCatchEnergyPenalty: 18,
    dogCatchWeightPenaltyGrams: 8
  },

  food: {
    ground_beetle: {
      energyGain: 24,
      weightGrams: 24
    },
    beetle_larva: {
      energyGain: 22,
      weightGrams: 22
    },
    earthworm: {
      energyGain: 18,
      weightGrams: 18
    },
    woodlouse: {
      energyGain: 12,
      weightGrams: 11
    },
    garden_snail: {
      energyGain: 6,
      weightGrams: 6
    },
    brokenChickenEgg: {
      energyGain: 38,
      weightGrams: 42
    }
  },

  storyEvents: {
    triggerDelaySeconds: 2.0,
    martenChickenCoop: {
      martenSneakSpeed: 42,
      martenEscapeSpeed: 132,
      dogApproachSpeed: 112,
      dogChaseSpeed: 120,
      dogReturnSpeed: 74,
      enterCoopSeconds: 3.5,
      chickenAlarmSeconds: 4.0,
      dogWakeDurationSeconds: 1.4,
      eggDropAnimationSeconds: 0.65,
      martenClimbSeconds: 1.4,
      dogBarkAtRefugeSeconds: 6.5,
      phaseTimeouts: {
        MARTEN_APPROACH: 18,
        MARTEN_ENTER_COOP: 6,
        CHICKEN_ALARM: 6,
        DOG_WAKE_UP: 8,
        MARTEN_ESCAPE: 6,
        DOG_CHASE: 10,
        EGG_DROP: 4,
        MARTEN_REACH_REFUGE: 9,
        DOG_BARK: 10,
        DOG_RETURN: 20
      },
      eggScentRadius: 295,
      eggInteractRadius: 50,
      eggDecaySeconds: 360
    }
  },

  time: {
    startHour: 20,
    endHour: 6,
    totalSimulatedMinutes: 600,
    // Five minutes: the journey between the gardens takes a minute or more each night.
    nightDurationRealSeconds: 300,
    // The last night climbs over the Alm before the long way down to the winter nest.
    lastNightDurationRealSeconds: 420,
    duskEndMinutes: 75,
    dawnStartMinutes: 480,
    sunriseWarningMinutes: 555,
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
    version: 2 as const
  }
} as const;
