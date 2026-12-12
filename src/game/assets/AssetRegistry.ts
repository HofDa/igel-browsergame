/**
 * Central Asset Registry decoupling visual asset keys, atlas frames, and spritesheet layouts
 * from gameplay logic. Replacing procedural textures with external pixel-art atlases or PNG
 * spritesheets only requires loading the same keys/frames in BootScene.
 */

export const ATLAS_KEYS = {
  PROPS: 'atlas_props',
  UI: 'atlas_ui'
} as const;

export const PROP_FRAMES = {
  // Connected 3/4 Hedge Autotile Frames (front-exposed vs interior canopy crown)
  HEDGE_FRONT_0: 'hedge_front_0',
  HEDGE_FRONT_1: 'hedge_front_1',
  HEDGE_FRONT_2: 'hedge_front_2',
  HEDGE_CROWN_0: 'hedge_crown_0',
  HEDGE_CROWN_1: 'hedge_crown_1',
  HEDGE_CROWN_2: 'hedge_crown_2',

  // 3/4 Mossy Stone Wall Variants
  STONE_WALL_0: 'stone_wall_0',
  STONE_WALL_1: 'stone_wall_1',
  STONE_WALL_2: 'stone_wall_2',

  // Tall Overhanging 3/4 Garden Trees
  TREE_OAK: 'tree_old_oak',
  TREE_ELDER: 'tree_elder',
  TREE_APPLE: 'tree_apple',

  // Deadwood, Stumps & Rocks
  FALLEN_LOG_H: 'fallen_log_h',
  FALLEN_LOG_V: 'fallen_log_v',
  TREE_STUMP: 'tree_stump',
  MOSS_ROCK_0: 'moss_rock_0',
  MOSS_ROCK_1: 'moss_rock_1',

  // Walkable Stealth Cover Shrubs (3 distinct species)
  COVER_FERN: 'cover_fern',
  COVER_BRAMBLE: 'cover_bramble',
  COVER_HAZEL: 'cover_hazel',

  // Tall Grass Tufts & Passage Markers
  GRASS_TUFT_0: 'grass_tuft_0',
  GRASS_TUFT_1: 'grass_tuft_1',
  HEDGE_ARCH_0: 'hedge_arch_0',
  HEDGE_ARCH_1: 'hedge_arch_1',

  // Warm Garden Lighting Fixtures
  LANTERN_POST: 'lantern_post',
  COTTAGE_WINDOW: 'cottage_window',

  // Daytime Shelters
  SHELTER_BIRTH_NEST: 'shelter_birth_nest',
  SHELTER_DEADWOOD_PILE: 'shelter_deadwood_pile'
} as const;

export type PropFrameKey = (typeof PROP_FRAMES)[keyof typeof PROP_FRAMES];

export const UI_FRAMES = {
  ENERGY: 'icon_energy',
  FAT: 'icon_fat',
  DUSK: 'icon_dusk',
  MOON: 'icon_moon',
  DAWN: 'icon_dawn',
  SUN_WARN: 'icon_sun_warn',
  COVER: 'icon_cover',
  SNIFF: 'icon_sniff',
  EXHAUSTED: 'icon_exhausted',
  NOTES: 'icon_notes',
  PAUSE: 'icon_pause'
} as const;

export type UiFrameKey = (typeof UI_FRAMES)[keyof typeof UI_FRAMES];

export const SPRITESHEET_KEYS = {
  HEDGEHOG: 'sprite_hedgehog',
  FOX: 'sprite_fox',
  EARTHWORM: 'sprite_food_earthworm',
  GROUND_BEETLE: 'sprite_food_ground_beetle'
} as const;

export const FX_KEYS = {
  PARTICLE_SOFT: 'particle_soft',
  PARTICLE_SPARK: 'particle_spark',
  PARTICLE_LEAF: 'particle_leaf',
  LIGHT_HALO_MOON: 'fx_light_halo_moon',
  LIGHT_HALO_WARM: 'fx_light_halo_warm'
} as const;

export const BAKED_KEYS = {
  GROUND: 'baked_garden_ground'
} as const;

export interface SpriteSheetMeta {
  key: string;
  frameWidth: number;
  frameHeight: number;
  cols: number;
  rows: number;
}

export const SPRITESHEET_REGISTRY: Record<keyof typeof SPRITESHEET_KEYS, SpriteSheetMeta> = {
  HEDGEHOG: {
    key: SPRITESHEET_KEYS.HEDGEHOG,
    frameWidth: 48,
    frameHeight: 48,
    cols: 4,
    rows: 8 // 8-directional layout: s, sw, w, nw, n, ne, e, se
  },
  FOX: {
    key: SPRITESHEET_KEYS.FOX,
    frameWidth: 64,
    frameHeight: 48,
    cols: 4,
    rows: 4 // down, up, right, left
  },
  EARTHWORM: {
    key: SPRITESHEET_KEYS.EARTHWORM,
    frameWidth: 24,
    frameHeight: 24,
    cols: 2,
    rows: 1
  },
  GROUND_BEETLE: {
    key: SPRITESHEET_KEYS.GROUND_BEETLE,
    frameWidth: 24,
    frameHeight: 24,
    cols: 2,
    rows: 1
  }
};
