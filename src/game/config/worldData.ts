import { GAME_CONFIG, type FoodType, type ShelterId, type ZoneId } from './gameConfig';

export interface WorldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WorldPoint {
  x: number;
  y: number;
}

export type GroundTileKind = 'grass' | 'grass_lush' | 'path' | 'leaf_bed' | 'meadow_flower' | 'moss';

export type PropKind =
  | 'hedge_block'
  | 'stone_wall'
  | 'garden_tree'
  | 'fallen_log_h'
  | 'fallen_log_v'
  | 'tree_stump'
  | 'moss_rock'
  | 'cover_bush'
  | 'grass_tuft'
  | 'wildflower_patch'
  | 'leaf_pile_decor'
  | 'hedge_arch_marker'
  | 'lantern_post'
  | 'cottage_window';

export interface WorldPropDef {
  id: string;
  kind: PropKind;
  /** World X center of the base footprint */
  x: number;
  /** World Y bottom/base line for depth sorting */
  y: number;
  /** Grid tile X (set for tile-aligned structures like hedges/walls for autotiling) */
  tx?: number;
  /** Grid tile Y (set for tile-aligned structures like hedges/walls for autotiling) */
  ty?: number;
  /** Whether this prop blocks movement and fox line-of-sight */
  solid: boolean;
  /** Whether this prop provides stealth cover against the fox */
  isCover?: boolean;
  /** Optional explicit collider footprint (world coordinates) */
  collider?: WorldRect;
  /** Visual variant index */
  variant?: number;
}

export interface WorldLightSourceDef {
  id: string;
  x: number;
  y: number;
  radius: number;
  color: number;
  baseAlpha: number;
  flickerAmplitude: number;
  flickerSpeed: number;
  kind: 'lantern' | 'window' | 'shelter';
}

export interface FoodSpawnDef {
  id: string;
  type: FoodType;
  x: number;
  y: number;
  zone: ZoneId;
}

export interface ShelterDef {
  id: ShelterId;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  interactionRadius: number;
  zone: ZoneId;
  isPrimaryNight1Goal: boolean;
}

export interface ZoneRegionDef {
  id: ZoneId;
  bounds: WorldRect;
}

export interface WorldDefinition {
  tilesX: number;
  tilesY: number;
  tileSize: number;
  groundGrid: GroundTileKind[][];
  props: WorldPropDef[];
  solidColliders: WorldRect[];
  coverZones: WorldRect[];
  lightSources: WorldLightSourceDef[];
  foodSpawns: FoodSpawnDef[];
  shelters: ShelterDef[];
  foxStart: WorldPoint;
  foxWaypoints: WorldPoint[];
  zones: ZoneRegionDef[];
}

const T = GAME_CONFIG.display.tileSize;
const tileCenter = (tx: number): number => tx * T + T / 2;

function createGroundGrid(tilesX: number, tilesY: number): GroundTileKind[][] {
  const grid: GroundTileKind[][] = [];
  for (let ty = 0; ty < tilesY; ty++) {
    const row: GroundTileKind[] = [];
    for (let tx = 0; tx < tilesX; tx++) {
      // Deterministic organic grass variation
      const hash = (tx * 37 + ty * 73 + tx * ty * 13) % 19;
      if (hash < 4) {
        row.push('grass_lush');
      } else if (hash === 17) {
        row.push('meadow_flower');
      } else {
        row.push('grass');
      }
    }
    grid.push(row);
  }

  const paintRect = (x0: number, y0: number, x1: number, y1: number, kind: GroundTileKind): void => {
    for (let ty = Math.max(0, y0); ty <= Math.min(tilesY - 1, y1); ty++) {
      const row = grid[ty];
      if (!row) continue;
      for (let tx = Math.max(0, x0); tx <= Math.min(tilesX - 1, x1); tx++) {
        row[tx] = kind;
      }
    }
  };

  // Area A: cozy leaf bed around birth nest
  paintRect(3, 19, 10, 28, 'leaf_bed');
  paintRect(5, 22, 9, 26, 'moss');

  // Dirt/mulch winding trails connecting A -> B -> C1 (narrow gap) & C2 (northern detour) -> D
  paintRect(9, 21, 18, 22, 'path');
  paintRect(17, 9, 18, 22, 'path');
  paintRect(18, 15, 28, 16, 'path');
  paintRect(27, 9, 28, 22, 'path');
  paintRect(18, 9, 28, 10, 'path');

  // Passage C1 (Narrow hedge corridor gap at ty = 21..22)
  paintRect(28, 21, 39, 22, 'path');
  paintRect(31, 21, 35, 22, 'leaf_bed');

  // Passage C2 (Northern alternative route at ty = 5..7)
  paintRect(23, 6, 24, 9, 'path');
  paintRect(24, 6, 39, 6, 'path');
  paintRect(38, 6, 39, 19, 'path');

  // Area D: tranquil mossy leaf sanctuary around new daytime shelter
  paintRect(37, 13, 44, 24, 'leaf_bed');
  paintRect(39, 15, 43, 21, 'moss');
  paintRect(38, 19, 41, 20, 'path');

  // Wildflower clusters in Area B and Area D
  paintRect(13, 10, 15, 12, 'meadow_flower');
  paintRect(21, 12, 23, 13, 'meadow_flower');
  paintRect(20, 24, 24, 26, 'meadow_flower');
  paintRect(39, 9, 42, 11, 'meadow_flower');
  paintRect(38, 25, 42, 27, 'meadow_flower');

  return grid;
}

function addHedgeStrip(
  props: WorldPropDef[],
  idPrefix: string,
  tx0: number,
  ty0: number,
  tx1: number,
  ty1: number
): void {
  let idx = 0;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const cx = tileCenter(tx);
      const bottomY = (ty + 1) * T;
      props.push({
        id: `${idPrefix}_${idx++}`,
        kind: 'hedge_block',
        x: cx,
        y: bottomY,
        tx,
        ty,
        solid: true,
        variant: (tx * 7 + ty * 11) % 3,
        collider: {
          x: tx * T + 2,
          y: ty * T + 5,
          width: T - 4,
          height: T - 7
        }
      });
    }
  }
}

function addStoneWallStrip(
  props: WorldPropDef[],
  idPrefix: string,
  tx: number,
  ty0: number,
  ty1: number
): void {
  let idx = 0;
  for (let ty = ty0; ty <= ty1; ty++) {
    props.push({
      id: `${idPrefix}_${idx++}`,
      kind: 'stone_wall',
      x: tileCenter(tx),
      y: (ty + 1) * T,
      tx,
      ty,
      solid: true,
      variant: (ty + idx) % 3,
      collider: {
        x: tx * T + 2,
        y: ty * T + 5,
        width: T - 4,
        height: T - 5
      }
    });
  }
}

export function createGardenWorldDefinition(): WorldDefinition {
  const tilesX = GAME_CONFIG.world.tilesX;
  const tilesY = GAME_CONFIG.world.tilesY;
  const groundGrid = createGroundGrid(tilesX, tilesY);
  const props: WorldPropDef[] = [];

  // --- OUTER PERIMETER HEDGES ---
  addHedgeStrip(props, 'border_n', 0, 0, tilesX - 1, 1);
  addHedgeStrip(props, 'border_s', 0, tilesY - 2, tilesX - 1, tilesY - 1);
  addHedgeStrip(props, 'border_w', 0, 2, 1, tilesY - 3);
  addHedgeStrip(props, 'border_e', tilesX - 2, 2, tilesX - 1, tilesY - 3);

  // --- AREA A: GEBURTSNEST ENCLOSURE ---
  addHedgeStrip(props, 'nest_hedge_n', 2, 16, 8, 17);
  addHedgeStrip(props, 'nest_hedge_e_low', 11, 25, 11, 29);

  // --- AREA C: HECKENKORRIDOR ---
  // Passage 1 (Narrow Hedge Gap): ty = 21..22
  // Passage 2 (Northern Alternative Route): ty = 5..7
  addHedgeStrip(props, 'corridor_top', 32, 2, 34, 4);
  addHedgeStrip(props, 'corridor_upper_mid', 32, 8, 34, 9);
  addStoneWallStrip(props, 'corridor_wall', 33, 10, 16);
  addHedgeStrip(props, 'corridor_lower_mid', 32, 17, 34, 20);
  addHedgeStrip(props, 'corridor_bottom', 32, 23, 34, 29);

  // Decorative wooden/twig tunnel markers framing Narrow Hedge Gap at ty = 21..22
  props.push({
    id: 'corridor_gap_marker_w',
    kind: 'hedge_arch_marker',
    x: tileCenter(31.4),
    y: 21 * T + 6,
    solid: false,
    variant: 0
  });
  props.push({
    id: 'corridor_gap_marker_e',
    kind: 'hedge_arch_marker',
    x: tileCenter(35.1),
    y: 21 * T + 6,
    solid: false,
    variant: 1
  });

  // --- TALL OVERHANGING 3/4 GARDEN TREES (Small trunk footprint, big overhanging leafy canopy!) ---
  const addTree = (id: string, tx: number, ty: number, variant: number): void => {
    props.push({
      id,
      kind: 'garden_tree',
      x: tileCenter(tx),
      y: (ty + 1) * T,
      solid: true,
      variant,
      // Only the lower tree trunk collides; canopy above naturally occludes the hedgehog!
      collider: {
        x: tx * T + 7,
        y: ty * T + 14,
        width: 18,
        height: 16
      }
    });
  };

  addTree('tree_area_a_sw', 3, 28, 0);
  addTree('tree_area_b_nw', 12, 4, 1);
  addTree('tree_area_b_s', 17, 27, 0);
  addTree('tree_area_d_ne', 44, 5, 1);
  addTree('tree_area_d_se', 44, 26, 0);

  // --- WARM ATMOSPHERIC GARDEN LIGHT FIXTURES (Non-blocking or slim post collider) ---
  // Cozy cottage window glowing behind the northern garden hedge border
  props.push({
    id: 'cottage_window_n',
    kind: 'cottage_window',
    x: tileCenter(20),
    y: 2 * T - 2,
    solid: false,
    variant: 0
  });

  // Weathered wooden garden lanterns near path edges (completely clear of patrol & paths)
  props.push({
    id: 'lantern_b_north',
    kind: 'lantern_post',
    x: tileCenter(16),
    y: 9 * T - 2,
    solid: true,
    collider: {
      x: 16 * T + 11,
      y: 8 * T + 18,
      width: 10,
      height: 10
    }
  });
  props.push({
    id: 'lantern_c_gap',
    kind: 'lantern_post',
    x: tileCenter(30),
    y: 20 * T + 4,
    solid: true,
    collider: {
      x: 30 * T + 11,
      y: 19 * T + 22,
      width: 10,
      height: 10
    }
  });

  // --- SOLID OBSTACLES IN AREA A, B & D (Totholz, Stumps, Mossy Rocks) ---
  const addLogH = (id: string, tx: number, ty: number): void => {
    const cx = tx * T + T;
    props.push({
      id,
      kind: 'fallen_log_h',
      x: cx,
      y: (ty + 1) * T,
      solid: true,
      collider: {
        x: tx * T + 5,
        y: ty * T + 13,
        width: T * 2 - 10,
        height: 17
      }
    });
  };

  const addLogV = (id: string, tx: number, ty: number): void => {
    props.push({
      id,
      kind: 'fallen_log_v',
      x: tileCenter(tx),
      y: (ty + 2) * T,
      solid: true,
      collider: {
        x: tx * T + 7,
        y: ty * T + 10,
        width: 18,
        height: T * 2 - 14
      }
    });
  };

  const addStump = (id: string, tx: number, ty: number): void => {
    props.push({
      id,
      kind: 'tree_stump',
      x: tileCenter(tx),
      y: (ty + 1) * T,
      solid: true,
      collider: {
        x: tx * T + 5,
        y: ty * T + 12,
        width: T - 10,
        height: 18
      }
    });
  };

  const addRock = (id: string, tx: number, ty: number, variant = 0): void => {
    props.push({
      id,
      kind: 'moss_rock',
      x: tileCenter(tx),
      y: (ty + 1) * T,
      solid: true,
      variant,
      collider: {
        x: tx * T + 4,
        y: ty * T + 11,
        width: T - 8,
        height: 17
      }
    });
  };

  // Area B natural landmarks & line-of-sight blockers
  addLogH('log_b_nw', 14, 7);
  addLogH('log_b_center', 23, 14);
  addLogV('log_b_west', 13, 14);
  addStump('stump_b_south', 23, 23);
  addStump('stump_b_north', 25, 4);
  addRock('rock_b_mid', 19, 18, 0);
  addRock('rock_b_east', 29, 17, 1);

  // Area A small stump near northern hedge
  addStump('stump_a_west', 4, 19);

  // Area D natural framing
  addLogH('log_d_north', 40, 12);
  addLogH('log_d_south', 40, 24);
  addStump('stump_d_corner', 43, 8);
  addRock('rock_d_edge', 38, 12, 1);

  // --- WALKABLE COVER BUSHES (3 botanical shrub varieties for stealth!) ---
  const coverPositions: Array<[string, number, number]> = [
    ['cover_a_1', 9, 26],
    ['cover_b_1', 14, 19],
    ['cover_b_2', 16, 11],
    ['cover_b_3', 19, 25],
    ['cover_b_4', 24, 17],
    ['cover_b_5', 25, 8],
    ['cover_b_6', 25, 25],
    ['cover_b_7', 29, 12],
    ['cover_b_8', 29, 23],
    ['cover_c_north_1', 31, 6],
    ['cover_c_north_2', 35, 6],
    ['cover_d_1', 38, 17],
    ['cover_d_2', 43, 21]
  ];

  coverPositions.forEach(([id, tx, ty], idx) => {
    props.push({
      id,
      kind: 'cover_bush',
      x: tileCenter(tx),
      y: (ty + 1) * T + 2,
      solid: false,
      isCover: true,
      variant: idx % 3,
      collider: {
        x: tx * T - 4,
        y: ty * T - 2,
        width: T + 8,
        height: T + 4
      }
    });
  });

  // --- SPARSE DEPTH-SORTED TALL GRASS TUFTS (Only key tall clusters; small flora is baked into ground!) ---
  const grassTuftCoords: Array<[number, number]> = [
    [7, 20],
    [13, 23],
    [20, 11],
    [26, 19],
    [30, 8],
    [37, 23],
    [42, 14]
  ];
  grassTuftCoords.forEach(([tx, ty], i) => {
    props.push({
      id: `grass_tuft_${i}`,
      kind: 'grass_tuft',
      x: tileCenter(tx),
      y: (ty + 1) * T - 2,
      solid: false,
      variant: i % 2
    });
  });

  // Decorative wildflowers & leaf clusters (metadata baked cleanly into ground canvas -> 0 extra sprites!)
  const flowerCoords: Array<[number, number]> = [
    [6, 20],
    [13, 11],
    [15, 24],
    [22, 12],
    [21, 25],
    [28, 7],
    [30, 19],
    [39, 10],
    [41, 10],
    [39, 26],
    [43, 14]
  ];
  flowerCoords.forEach(([tx, ty], i) => {
    props.push({
      id: `flower_${i}`,
      kind: 'wildflower_patch',
      x: tileCenter(tx),
      y: (ty + 1) * T - 6,
      solid: false,
      variant: i % 3
    });
  });

  const leafCoords: Array<[number, number]> = [
    [4, 26],
    [8, 22],
    [12, 18],
    [16, 15],
    [24, 21],
    [32, 21],
    [34, 22],
    [38, 20],
    [42, 19],
    [44, 16]
  ];
  leafCoords.forEach(([tx, ty], i) => {
    props.push({
      id: `leaf_decor_${i}`,
      kind: 'leaf_pile_decor',
      x: tileCenter(tx),
      y: (ty + 1) * T - 4,
      solid: false,
      variant: i % 2
    });
  });

  // Collect flat lists for deterministic physics & AI LOS checks
  const solidColliders: WorldRect[] = props
    .filter((p) => p.solid && p.collider)
    .map((p) => p.collider as WorldRect);

  const coverZones: WorldRect[] = props
    .filter((p) => p.isCover && p.collider)
    .map((p) => p.collider as WorldRect);

  // --- SHELTERS ---
  const shelters: ShelterDef[] = [
    {
      id: 'shelter_birth_nest',
      x: tileCenter(5),
      y: 25 * T,
      spawnX: tileCenter(7),
      spawnY: 24 * T + 16,
      interactionRadius: 56,
      zone: 'area_a_nest',
      isPrimaryNight1Goal: false
    },
    {
      id: 'shelter_deadwood_pile',
      x: 41 * T + 16,
      y: 18 * T,
      spawnX: 41 * T + 16,
      spawnY: 20 * T,
      interactionRadius: 64,
      zone: 'area_d_shelter',
      isPrimaryNight1Goal: true
    }
  ];

  // --- AMBIENT LOCAL LIGHT SOURCES (Window, Garden Lanterns, Soft Shelter Glow) ---
  const lightSources: WorldLightSourceDef[] = [
    {
      id: 'light_cottage_window',
      x: tileCenter(20),
      y: 2 * T + 10,
      radius: 155,
      color: 0xffc970,
      baseAlpha: 0.42,
      flickerAmplitude: 0.03,
      flickerSpeed: 1.4,
      kind: 'window'
    },
    {
      id: 'light_lantern_b',
      x: tileCenter(16),
      y: 9 * T - 22,
      radius: 118,
      color: 0xffba5c,
      baseAlpha: 0.36,
      flickerAmplitude: 0.05,
      flickerSpeed: 3.1,
      kind: 'lantern'
    },
    {
      id: 'light_lantern_c',
      x: tileCenter(30),
      y: 20 * T - 16,
      radius: 112,
      color: 0xffbd63,
      baseAlpha: 0.34,
      flickerAmplitude: 0.045,
      flickerSpeed: 2.7,
      kind: 'lantern'
    },
    {
      id: 'light_shelter_d',
      x: 41 * T + 16,
      y: 18 * T - 8,
      radius: 96,
      color: 0xd9f09c,
      baseAlpha: 0.2,
      flickerAmplitude: 0.025,
      flickerSpeed: 1.8,
      kind: 'shelter'
    }
  ];

  // --- FOOD SPAWNS (Regenwürmer & Laufkäfer) ---
  const foodSpawns: FoodSpawnDef[] = [
    { id: 'food_a_worm_1', type: 'earthworm', x: tileCenter(9), y: tileCenter(21), zone: 'area_a_nest' },
    { id: 'food_b_worm_1', type: 'earthworm', x: tileCenter(14), y: tileCenter(16), zone: 'area_b_wild_garden' },
    { id: 'food_b_beetle_1', type: 'ground_beetle', x: tileCenter(15), y: tileCenter(24), zone: 'area_b_wild_garden' },
    { id: 'food_b_worm_2', type: 'earthworm', x: tileCenter(17), y: tileCenter(10), zone: 'area_b_wild_garden' },
    { id: 'food_b_beetle_2', type: 'ground_beetle', x: tileCenter(22), y: tileCenter(8), zone: 'area_b_wild_garden' },
    { id: 'food_b_worm_3', type: 'earthworm', x: tileCenter(22), y: tileCenter(25), zone: 'area_b_wild_garden' },
    { id: 'food_b_beetle_3', type: 'ground_beetle', x: tileCenter(25), y: tileCenter(14), zone: 'area_b_wild_garden' },
    { id: 'food_b_worm_4', type: 'earthworm', x: tileCenter(28), y: tileCenter(21), zone: 'area_b_wild_garden' },
    { id: 'food_c_beetle_1', type: 'ground_beetle', x: tileCenter(33), y: tileCenter(6), zone: 'area_c_hedge_corridor' },
    { id: 'food_d_beetle_1', type: 'ground_beetle', x: tileCenter(39), y: tileCenter(14), zone: 'area_d_shelter' },
    { id: 'food_d_worm_1', type: 'earthworm', x: tileCenter(42), y: tileCenter(22), zone: 'area_d_shelter' }
  ];

  // --- FOX PATROL ---
  const foxWaypoints: WorldPoint[] = [
    { x: tileCenter(21), y: tileCenter(10) },
    { x: tileCenter(28), y: tileCenter(10) },
    { x: tileCenter(28), y: tileCenter(20) },
    { x: tileCenter(21), y: tileCenter(20) }
  ];

  const foxStart: WorldPoint = { x: tileCenter(27), y: tileCenter(10) };

  // --- NAMED ZONES ---
  const zones: ZoneRegionDef[] = [
    {
      id: 'area_a_nest',
      bounds: { x: 2 * T, y: 17 * T, width: 10 * T, height: 13 * T }
    },
    {
      id: 'area_b_wild_garden',
      bounds: { x: 11 * T, y: 2 * T, width: 20 * T, height: 28 * T }
    },
    {
      id: 'area_c_hedge_corridor',
      bounds: { x: 31 * T, y: 2 * T, width: 6 * T, height: 28 * T }
    },
    {
      id: 'area_d_shelter',
      bounds: { x: 37 * T, y: 2 * T, width: 9 * T, height: 28 * T }
    }
  ];

  return {
    tilesX,
    tilesY,
    tileSize: T,
    groundGrid,
    props,
    solidColliders,
    coverZones,
    lightSources,
    foodSpawns,
    shelters,
    foxStart,
    foxWaypoints,
    zones
  };
}

export function getZoneAtPoint(zones: readonly ZoneRegionDef[], x: number, y: number): ZoneId {
  for (const zone of zones) {
    const b = zone.bounds;
    if (x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height) {
      return zone.id;
    }
  }
  return 'area_b_wild_garden';
}
