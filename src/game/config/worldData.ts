import { LEGACY_OWL_OAK as owlOak } from './owlOak';
import { LEGACY_TILES_X, wr } from './worldLayout';
import { stretchWorld } from './worldStretch';
import { GAME_CONFIG, type FoodType, type ShelterId, type ZoneId } from './gameConfig';
import type { BarrierDefinition } from '../systems/BarrierSystem';
import type { HabitatCover } from '../systems/HabitatCoverSystem';
import type { GroundPredatorRoute } from '../systems/GroundPredatorController';
import type { HiddenFoodSourceDef } from '../systems/ScentDetectionSystem';
import type {
  GardenDogDef,
  GardenNetDef,
  MotionLightDef,
  RobotMowerDef
} from '../systems/SuburbanHazards';
import { LEGACY_GARDEN_POND as GARDEN_POND, LEGACY_TERRACE_POND as TERRACE_POND, type ShoreSection, type WaterBody } from './waterGarden';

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

// A second, full-height gate south of the permanent hedgehog passage (legacy coordinates).
const LEGACY_GARDEN_GATE = { x: 3872, y: 704, width: 10, height: 64 };
export const GARDEN_GATE = wr(LEGACY_GARDEN_GATE);

export type GroundTileKind =
  | 'grass'
  | 'grass_lush'
  | 'path'
  | 'leaf_bed'
  | 'meadow_flower'
  | 'moss'
  | 'gravel'
  | 'patio'
  | 'soil';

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
  | 'compost_heap'
  | 'balsam'
  | 'cottage_window'
  /** A scenery sprite (journey landmarks); with runWidth a repeated horizontal run. */
  | 'landmark';

export type TreeSpecies =
  | 'chestnut'
  | 'apple'
  | 'apple_grand'
  | 'pear'
  | 'plum'
  | 'quince'
  | 'cherry'
  | 'larch'
  | 'spruce'
  | 'scots_pine'
  | 'beech'
  | 'birch'
  | 'valley_oak'
  | 'willow'
  | 'alder'
  | 'poplar'
  | 'ash'
  | 'silver_poplar'
  | 'bird_cherry'
  | 'chestnut';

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
  treeSpecies?: TreeSpecies;
  /** Optional visual scale multiplier for mature/young orchard trees */
  treeScale?: number;
  /** Optional horizontal mirroring for natural silhouette variety */
  flipX?: boolean;
  /** Visual variant index */
  variant?: number;
  /** Scenery sprite key for 'landmark' props. */
  sprite?: string;
  /** Horizontal run length and visible height for repeated 'landmark' sprites. */
  runWidth?: number;
  runHeight?: number;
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
  /** If true, this earthworm surfaces only on damp rain nights (Wurm-Boom!). */
  rainOnly?: boolean;
  /** If true, stays active near deadwood/bark even during first frost. */
  frostSafe?: boolean;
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
  /** Top-tier shelters restore 100% energy on rest. */
  isTopShelter?: boolean;
}

export interface UnsuitableShelterSpotDef {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  zone: ZoneId;
  kind: 'open_grass' | 'damp_hollow' | 'noisy_yard';
  rejectionMessage: string;
}

export interface InspectableSpotDef {
  id: string;
  kind: 'fallen_apples' | 'milk_bowl' | 'water_bowl' | 'poison_beet' | 'road_curb';
  x: number;
  y: number;
  radius: number;
  zone: ZoneId;
}

export interface WorldBarrierDef extends BarrierDefinition {
  label: string;
  successHint?: string;
  blockedHint?: string;
  passageHint?: string;
}

export interface ZoneRegionDef {
  id: ZoneId;
  bounds: WorldRect;
}

export interface MartenCoopWaypoints {
  martenEntryPoint: WorldPoint;
  coopApproachPoint: WorldPoint;
  coopEntrance: WorldPoint;
  martenExitPoint: WorldPoint;
  eggDropPoint: WorldPoint;
  martenEscapePoint: WorldPoint;
  dogRestPoint: WorldPoint;
  dogChaseStopPoint: WorldPoint;
}

export interface MartenCoopMapConfig {
  dogId: string;
  coopPosition: WorldPoint;
  coopCollider: WorldRect;
  coopRunBounds: WorldRect;
  henRoostPoints: readonly WorldPoint[];
  triggerZones: readonly ZoneId[];
  waypoints: MartenCoopWaypoints;
}

export interface WorldDefinition {
  tilesX: number;
  tilesY: number;
  tileSize: number;
  groundGrid: GroundTileKind[][];
  props: WorldPropDef[];
  solidColliders: WorldRect[];
  coverZones: WorldRect[];
  habitatCovers: HabitatCover[];
  leafZones: WorldRect[];
  gravelZones: WorldRect[];
  barriers: WorldBarrierDef[];
  waterBodies: WaterBody[];
  robotMowers: RobotMowerDef[];
  gardenDogs: GardenDogDef[];
  motionLights: MotionLightDef[];
  gardenNets: GardenNetDef[];
  lightSources: WorldLightSourceDef[];
  foodSpawns: FoodSpawnDef[];
  hiddenFoodSources: HiddenFoodSourceDef[];
  shelters: ShelterDef[];
  unsuitableShelters: UnsuitableShelterSpotDef[];
  inspectableSpots: InspectableSpotDef[];
  foxTerritoryBounds: WorldRect;
  foxStart: WorldPoint;
  foxWaypoints: WorldPoint[];
  foxRoute: GroundPredatorRoute;
  martenCoopEvent: MartenCoopMapConfig;
  zones: ZoneRegionDef[];
}

const T = GAME_CONFIG.display.tileSize;
const tileCenter = (tx: number): number => tx * T + T / 2;

function createGroundGrid(tilesX: number, tilesY: number): GroundTileKind[][] {
  const grid: GroundTileKind[][] = [];
  for (let ty = 0; ty < tilesY; ty++) {
    const row: GroundTileKind[] = [];
    for (let tx = 0; tx < tilesX; tx++) {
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

  // Rounded patches overlap along the valley. Only constructed surfaces have square edges.
  const patch = (cx: number, cy: number, rx: number, ry: number, kind: GroundTileKind): void => {
    for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(tilesY, cy + ry); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(tilesX, cx + rx); x++) {
        if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) grid[y]![x] = kind;
      }
    }
  };

  // Leaf banks at the nest and the old orchard, merging into a damp hollow.
  patch(6, 24, 5.5, 6, 'leaf_bed');
  patch(7, 24.5, 3.8, 2.8, 'moss');
  patch(15, 11, 3, 2, 'meadow_flower');
  patch(22, 13, 3, 1.7, 'meadow_flower');
  patch(22, 25, 4, 2, 'meadow_flower');
  patch(34, 22, 5, 2, 'leaf_bed');
  patch(41, 19, 5.5, 7, 'leaf_bed');
  patch(41, 19, 3.5, 4, 'moss');
  patch(41, 10, 4, 2, 'meadow_flower');
  patch(43, 26, 5, 2, 'meadow_flower');

  // Terrace and shed. Continue the same damp swale through the low gate to the pond.
  paintRect(61, 4, 69, 10, 'leaf_bed');
  patch(65, 7, 4, 3, 'meadow_flower');
  patch(62, 26, 4, 3, 'leaf_bed');
  patch(64, 22, 4, 2.5, 'moss');
  patch(77, 16, 5, 5.5, 'leaf_bed');
  patch(77, 16, 3, 3, 'moss');
  patch(77, 7, 4, 3, 'meadow_flower');
  patch(83, 24, 6, 3, 'moss');
  patch(92, 26, 9, 3, 'moss');
  paintRect(85, 5, 99, 18, 'gravel');
  paintRect(105, 22, 118, 27, 'patio');
  patch(118, 6, 3.5, 3, 'leaf_bed');
  patch(126, 16, 4, 6, 'leaf_bed');
  patch(126, 15, 2.5, 3, 'moss');
  patch(126, 24, 5, 3, 'meadow_flower');

  // On the far side of the road, fallen leaves gradually take over the meadow.
  patch(153, 9, 12, 5, 'leaf_bed');
  patch(160, 24, 16, 5, 'moss');
  patch(171, 10, 12, 7, 'leaf_bed');
  patch(188, 16, 17, 15, 'leaf_bed');
  patch(181, 16, 6, 3, 'moss');
  patch(191, 17, 9, 4, 'moss');

  // Worn paths are painted after the world has been stretched (worldStretch.ts).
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

export function makeBarrier(
  id: string,
  geometry: WorldRect,
  spec: Omit<
    WorldBarrierDef,
    | 'id'
    | 'geometry'
    | 'position'
    | 'hasPassage'
    | 'passageGeometry'
    | 'hasIntermediateSteps'
    | 'riskType'
    | 'passability'
  > &
    Partial<
      Pick<
        WorldBarrierDef,
        'hasPassage' | 'passageGeometry' | 'hasIntermediateSteps' | 'riskType' | 'passability'
      >
    >
): WorldBarrierDef {
  return {
    id,
    geometry,
    position: { x: geometry.x + geometry.width / 2, y: geometry.y + geometry.height / 2 },
    hasPassage: false,
    passageGeometry: null,
    hasIntermediateSteps: false,
    riskType: 'none',
    passability: 'by-properties',
    ...spec
  };
}

export function createGardenWorldDefinition(): WorldDefinition {
  return stretchWorld(createLegacyWorldDefinition());
}

/** The compact original garden strip, in legacy coordinates (see worldLayout.ts). */
function createLegacyWorldDefinition(): WorldDefinition {
  const tilesX = LEGACY_TILES_X;
  const tilesY = GAME_CONFIG.world.tilesY;
  const groundGrid = createGroundGrid(tilesX, tilesY);
  const props: WorldPropDef[] = [
    { id: 'compost_cottage', kind: 'compost_heap', x: 720, y: 148, solid: true,
      collider: { x: 692, y: 128, width: 56, height: 20 } },
    { id: 'balsam_garden', kind: 'balsam', x: 592, y: 244, solid: false },
    { id: 'balsam_pond', kind: 'balsam', x: 2928, y: 676, solid: false }
  ];

  // --- OUTER PERIMETER HEDGES ---
  addHedgeStrip(props, 'border_n', 0, 0, tilesX - 1, 1);
  addHedgeStrip(props, 'border_s', 0, tilesY - 2, tilesX - 1, tilesY - 1);
  addHedgeStrip(props, 'border_w', 0, 2, 1, tilesY - 3);
  addHedgeStrip(props, 'border_e', tilesX - 2, 2, tilesX - 1, tilesY - 3);

  // --- ZONE 1: GEBURTSNEST ENCLOSURE ---
  addHedgeStrip(props, 'nest_hedge_n', 2, 16, 8, 17);
  addHedgeStrip(props, 'nest_hedge_e_low', 11, 25, 11, 29);

  // --- ZONE 1 -> AREA D: HECKENKORRIDOR ---
  // Passage 1 (Narrow Hedge Gap with 13-cm clearance): ty = 21..22
  // Passage 2 (Northern Alternative Route with garden step): ty = 5..7
  addHedgeStrip(props, 'corridor_top', 32, 2, 34, 4);
  addHedgeStrip(props, 'corridor_upper_mid', 32, 8, 34, 9);
  addStoneWallStrip(props, 'corridor_wall', 33, 10, 16);
  addHedgeStrip(props, 'corridor_lower_mid', 32, 17, 34, 20);
  addHedgeStrip(props, 'corridor_bottom', 32, 23, 34, 29);

  // --- ZONE 1 -> ZONE 2 DIVIDER HEDGE (Opening at ty = 14..18) ---
  addHedgeStrip(props, 'z1_z2_hedge_n', 46, 2, 47, 13);
  addHedgeStrip(props, 'z1_z2_hedge_s', 46, 19, 47, 29);

  // --- ZONE 2: NORTHERN CAP SEALING ABOVE TERRACE STEPS (ty = 2..3 at tx = 58..60 & tx = 70) ---
  addHedgeStrip(props, 'terrace_cap_w', 58, 2, 60, 3);
  addHedgeStrip(props, 'terrace_cap_e', 70, 2, 70, 3);
  // Vineyard hedges framing the east end of TERRACE_POND so the southern garden route crosses by swimming!
  addHedgeStrip(props, 'terrace_pond_north', 69, 12, 69, 14);
  addHedgeStrip(props, 'terrace_pond_south', 69, 19, 69, 29);

  // --- ZONE 2 -> ZONE 3 DIVIDER HEDGE (Opening at ty = 20..23 closed by wooden fence with 13-cm Igeltor!) ---
  addHedgeStrip(props, 'z2_z3_hedge_n', 82, 2, 82, 19);
  addHedgeStrip(props, 'z2_z3_hedge_s', 82, 24, 82, 29);

  // The hedges meet the north and south shore, leaving the water as the route through.
  addHedgeStrip(props, 'pond_north', 95, 2, 96, 16);
  addHedgeStrip(props, 'pond_south', 95, 27, 96, 29);

  // --- ZONE 3 BENJESHECKE ACCENTS IN FRIENDLY EASTERN CORNER ---
  addHedgeStrip(props, 'z3_benjes_n', 124, 10, 127, 11);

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

  // --- TALL OVERHANGING 3/4 GARDEN TREES ---
  const addTree = (id: string, tx: number, ty: number, variant: number): void => {
    props.push({
      id,
      kind: 'garden_tree',
      treeSpecies: tx >= 165 ? 'chestnut' : undefined,
      x: tileCenter(tx),
      y: (ty + 1) * T,
      solid: true,
      variant,
      collider: {
        x: tx * T + 7,
        y: ty * T + 14,
        width: 18,
        height: 16
      }
    });
  };

  // Chestnuts in the eastern Keschtnhain (kept on exact coordinates for trail/forage spacing).
  for (const tx of [167, 171, 179, 184, 190, 197]) {
    addTree('grove_n_' + tx, tx, 8 + tx % 4, 0);
    addTree('grove_s_' + tx, tx + 1, 23 + tx % 5, 0);
  }
  props.push({
    id: owlOak.id, kind: 'garden_tree', x: owlOak.x, y: owlOak.y, solid: true,
    collider: { x: owlOak.x - 19, y: owlOak.y - 20, width: 38, height: 18 }
  });
  addTree('roots_tree', 170, 14, 0);
  // --- FIRST GARDEN FRUIT TREE ORCHARD (Streuobstwiese) & SOUTH TYROL WOODLANDS ---
  // Varied South Tyrolean fruit trees (grand apple, tall pear, damson plum, golden quince,
  // old sweet cherry, young apple) and valley-to-montane woodland species (valley oak, silver birch,
  // Scots pine, copper beech, golden European larch, Alpine Norway spruce).
  const addSpeciesTree = (
    id: string,
    treeSpecies: TreeSpecies,
    x: number,
    y: number,
    opts?: { solid?: boolean; treeScale?: number; flipX?: boolean; colliderHalfW?: number }
  ): void => {
    const solid = opts?.solid ?? true;
    const isBroad =
      treeSpecies === 'apple_grand' ||
      treeSpecies === 'cherry' ||
      treeSpecies === 'beech' ||
      treeSpecies === 'valley_oak';
    const hw = opts?.colliderHalfW ?? (isBroad ? 13 : 9);
    props.push({
      id,
      kind: 'garden_tree',
      treeSpecies,
      treeScale: opts?.treeScale,
      flipX: opts?.flipX,
      variant: treeSpecies === 'apple' || treeSpecies === 'apple_grand' ? 1 : 0,
      x,
      y,
      solid,
      ...(solid
        ? {
            collider: {
              x: Math.round(x - hw),
              y: Math.round(y - 16),
              width: hw * 2,
              height: 15
            }
          }
        : {})
    });
  };
  const addOrchardTree = addSpeciesTree;

  // --- WALDRAND & MONTANE BACKDROP (Valley Foothills -> Montane Altitude, x = 4560..6400) ---
  // West Waldrand (sunny valley edge east of Dorfstraße, keeping Leni's lantern & Owl Oak clearing wide open)
  addSpeciesTree('wood_w_n_birch', 'birch', 4576, 276, { treeScale: 1.02 });
  addSpeciesTree('wood_w_n_pine', 'scots_pine', 4852, 248, { treeScale: 1.02 });
  addSpeciesTree('wood_w_n_beech', 'beech', 4948, 344, { treeScale: 0.96 });
  addSpeciesTree('wood_w_s_oak', 'valley_oak', 4588, 782, { treeScale: 0.96 });
  addSpeciesTree('wood_w_s_pine', 'scots_pine', 4694, 892, { treeScale: 1.0, flipX: true });
  addSpeciesTree('wood_w_s_birch', 'birch', 4796, 796, { treeScale: 1.02, flipX: true });
  addSpeciesTree('wood_w_s_beech', 'beech', 4908, 886, { treeScale: 0.98 });

  // Central-East Waldrand (Montane mixed conifer-broadleaf forest around Badger glade & Wurzelhöhle)
  addSpeciesTree('wood_m_n_spruce1', 'spruce', 5042, 232, { treeScale: 1.04 });
  addSpeciesTree('wood_m_n_larch1', 'larch', 5138, 326, { treeScale: 1.04 });
  addSpeciesTree('wood_m_n_beech', 'beech', 5232, 348, { treeScale: 0.98, flipX: true });
  addSpeciesTree('wood_m_n_spruce2', 'spruce', 5292, 214, { treeScale: 1.02, flipX: true });
  addSpeciesTree('wood_m_n_larch2', 'larch', 5412, 218, { treeScale: 1.02, flipX: true });
  addSpeciesTree('wood_m_n_spruce3', 'spruce', 5534, 224, { treeScale: 1.0 });
  addSpeciesTree('wood_m_s_larch', 'larch', 5034, 764, { treeScale: 1.0 });
  addSpeciesTree('wood_m_s_spruce', 'spruce', 5126, 888, { treeScale: 1.06 });
  addSpeciesTree('wood_m_s_pine', 'scots_pine', 5246, 788, { treeScale: 1.02 });
  addSpeciesTree('wood_m_s_birch', 'birch', 5302, 898, { treeScale: 1.0 });
  addSpeciesTree('wood_m_s_beech', 'beech', 5488, 902, { treeScale: 0.96, flipX: true });

  // Montane perimeter behind the Ritten Keschtnhain (golden larches, Norway spruces, birch & Scots pine)
  addSpeciesTree('montane_n_larch1', 'larch', 5704, 214, { treeScale: 1.04 });
  addSpeciesTree('montane_n_spruce1', 'spruce', 5832, 200, { treeScale: 1.06 });
  addSpeciesTree('montane_n_birch', 'birch', 6008, 216, { treeScale: 1.02, flipX: true });
  addSpeciesTree('montane_n_spruce2', 'spruce', 6178, 208, { treeScale: 1.04, flipX: true });
  addSpeciesTree('montane_n_larch2', 'larch', 6362, 204, { treeScale: 1.02, flipX: true });
  addSpeciesTree('montane_s_spruce', 'spruce', 5678, 898, { treeScale: 1.04 });
  addSpeciesTree('montane_s_larch', 'larch', 6058, 888, { treeScale: 1.0 });
  addSpeciesTree('montane_s_pine', 'scots_pine', 6232, 898, { treeScale: 1.0, flipX: true });

  // Northwest orchard slope (above birth nest enclosure)
  addOrchardTree('orchard_nw_cherry', 'cherry', 208, 248, { treeScale: 1.04 });
  addOrchardTree('orchard_nw_pear', 'pear', 356, 226, { treeScale: 1.02, flipX: true });
  addOrchardTree('orchard_nw_plum', 'plum', 176, 442, { treeScale: 1.0 });
  addOrchardTree('orchard_nw_quince', 'quince', 348, 448, { treeScale: 1.02 });

  // Main Streuobstwiese meadow & high-stem orchard trees
  addOrchardTree('anger_307', 'apple', 307, 687, { solid: false, treeScale: 1.06 });
  addOrchardTree('anger_706', 'apple_grand', 706, 604, { solid: false, flipX: true });
  addOrchardTree('anger_852', 'plum', 852, 819, { solid: false, flipX: true });
  addOrchardTree('orchard_b_north_pear', 'pear', 876, 136, { treeScale: 1.04 });
  addOrchardTree('orchard_b_mid_pear', 'pear', 782, 418, { treeScale: 0.98, flipX: true });
  addOrchardTree('orchard_b_east_cherry', 'cherry', 982, 396, { treeScale: 1.04 });
  addOrchardTree('orchard_b_south_cherry', 'cherry', 736, 892, { treeScale: 0.95, flipX: true });
  addOrchardTree('orchard_b_se_quince', 'quince', 958, 878, { treeScale: 1.04, flipX: true });

  // Eastern orchard clearing (Area D around deadwood shelter)
  addOrchardTree('orchard_d_nw_plum', 'plum', 1176, 344, { treeScale: 1.02 });
  addOrchardTree('orchard_d_ne_cherry', 'cherry', 1308, 218, { treeScale: 1.0, flipX: true });
  addOrchardTree('orchard_d_sw_apple', 'apple_grand', 1236, 858, { treeScale: 0.98 });

  // --- RIPARIAN / RIVER-EDGE TREES (Auwald, Waal, Weinbergteich & Seerosenteich) ---
  // Am Waal (Vinschgau irrigation channel, x = 1528..1862, y ≈ 732..757)
  addSpeciesTree('waal_n_alder', 'alder', 1676, 662, { treeScale: 0.96 });
  addSpeciesTree('waal_n_ash', 'ash', 1838, 646, { treeScale: 0.96, flipX: true });
  addSpeciesTree('waal_s_bird_cherry', 'bird_cherry', 1748, 896, { treeScale: 0.96 });

  // Weinbergteich (TERRACE_POND, x = 1952..2256, y = 476..616) — clear of grape pergola & window well
  addSpeciesTree('terrace_pond_ne_alder', 'alder', 2194, 440, { treeScale: 0.94, flipX: true });
  addSpeciesTree('terrace_pond_se_bird_cherry', 'bird_cherry', 2168, 680, { treeScale: 0.92, flipX: true });
  addSpeciesTree('terrace_pond_e_willow', 'willow', 2336, 456, { treeScale: 0.94, flipX: true });
  addSpeciesTree('terrace_pond_se_poplar', 'poplar', 2348, 658, { treeScale: 0.98 });

  // Seerosenteich & Teichsaum (GARDEN_POND, x = 2976..3168, y = 544..864) — all on lush green banks, never on gravel!
  addSpeciesTree('pond_w_silver_poplar', 'silver_poplar', 2682, 622, { treeScale: 0.96 });
  addSpeciesTree('pond_w_bird_cherry', 'bird_cherry', 2746, 688, { treeScale: 0.96 });
  addSpeciesTree('pond_nw_willow', 'willow', 2926, 654, { treeScale: 0.98 });
  addSpeciesTree('pond_sw_ash', 'ash', 2806, 898, { treeScale: 0.98, flipX: true });
  addSpeciesTree('pond_sw_alder', 'alder', 2948, 902, { treeScale: 0.98 });
  addSpeciesTree('pond_se_poplar', 'poplar', 3128, 904, { treeScale: 0.98, flipX: true });
  addSpeciesTree('pond_se_silver_poplar', 'silver_poplar', 3226, 916, { treeScale: 0.94, flipX: true });

  // Farm orchard (Obstanger in Zone 3)
  for (const [x, y] of [[3634, 501], [3954, 718]] as const) {
    props.push({ id: 'anger_' + x, kind: 'garden_tree', treeSpecies: 'apple', variant: 1, x, y, solid: false });
  }
  for (const [tx,ty] of [[174,19],[178,13],[184,20],[189,13],[194,20],[200,14]] as const) {
    addTree('hain_' + tx, tx, ty, 0);
  }
  addHedgeStrip(props, 'winter_n', 175, 2, 175, 14);
  addHedgeStrip(props, 'winter_s', 175, 18, 175, 29);

  // Corner landmark trees in Garden 1 upgraded to varied fruit trees
  addOrchardTree('tree_area_a_sw', 'quince', tileCenter(3), 29 * T, { flipX: true });
  addOrchardTree('tree_area_b_apple', 'apple_grand', tileCenter(14), 10 * T, { treeScale: 1.02 }); // Grand heirloom apple tree above fallen_apples_b!
  addOrchardTree('tree_area_b_s', 'pear', tileCenter(17), 28 * T, { treeScale: 1.04 });
  addOrchardTree('tree_area_d_ne', 'apple', tileCenter(44), 6 * T, { treeScale: 1.08 });
  addOrchardTree('tree_area_d_se', 'quince', tileCenter(44), 27 * T, { flipX: true });
  addTree('tree_area_e_nw', 51, 5, 1);
  addSpeciesTree('tree_area_e_sw', 'willow', tileCenter(51), 28 * T, { treeScale: 0.96 });
  addTree('tree_area_f_ne', 79, 5, 1);
  addSpeciesTree('tree_area_f_se', 'scots_pine', tileCenter(79), 28 * T, { treeScale: 0.98 });
  addSpeciesTree('tree_area_g_sw', 'valley_oak', tileCenter(85), 28 * T, { treeScale: 0.94, flipX: true });
  addSpeciesTree('tree_h_marten_escape', 'valley_oak', tileCenter(104), 10 * T, { treeScale: 0.92, colliderHalfW: 9 }); // Climbing refuge tree for the stone marten in Area H!
  addTree('tree_area_i_ne', 127, 5, 1);
  addSpeciesTree('tree_area_i_se', 'beech', tileCenter(127), 27 * T, { treeScale: 0.96 });

  // --- WARM ATMOSPHERIC GARDEN LIGHT FIXTURES ---
  props.push({
    id: 'cottage_window_n',
    kind: 'cottage_window',
    x: tileCenter(20),
    y: 2 * T - 2,
    solid: false,
    variant: 0
  });
  props.push({
    id: 'cottage_window_terrace',
    kind: 'cottage_window',
    x: tileCenter(66),
    y: 2 * T - 2,
    solid: false,
    variant: 0
  });

  const addLantern = (id: string, tx: number, ty: number): void => {
    props.push({
      id,
      kind: 'lantern_post',
      x: tileCenter(tx),
      y: ty * T - 2,
      solid: true,
      collider: {
        x: tx * T + 11,
        y: (ty - 1) * T + 18,
        width: 10,
        height: 10
      }
    });
  };

  addLantern('lantern_b_north', 16, 9);
  addLantern('lantern_c_gap', 30, 20);
  addLantern('lantern_e_entry', 50, 14);
  addLantern('lantern_f_shed', 75, 16);
  addLantern('lantern_g_south', 88, 22);
  addLantern('lantern_i_house', 124, 15);

  // --- SOLID OBSTACLES (Totholz, Stumps, Mossy Rocks) ---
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

  // Zone 1 landmarks
  addLogH('log_b_nw', 14, 6);
  addLogH('log_b_center', 23, 14);
  addLogV('log_b_west', 13, 14);
  addStump('stump_b_south', 23, 23);
  addStump('stump_b_north', 25, 4);
  addRock('rock_b_mid', 19, 18, 0);
  addRock('rock_b_east', 29, 17, 1);
  addStump('stump_a_west', 4, 19);
  addLogH('log_d_north', 40, 12);
  addLogH('log_d_south', 40, 24);
  addStump('stump_d_corner', 43, 8);
  addRock('rock_d_edge', 38, 12, 1);

  // Zone 2 landmarks
  addLogH('log_e_north', 52, 8);
  addRock('rock_e_courtyard', 51, 21, 0);
  addStump('stump_e_bed', 67, 5);
  addLogH('log_e_mid', 59, 13);
  addRock('rock_e_south', 68, 25, 1);
  addLogH('log_f_south', 76, 25);
  addStump('stump_f_north', 75, 8);

  // Zone 3 landmarks (stark rocks in gravel front yard; natural deadwood in eastern friendly corner)
  addRock('rock_g_gravel_1', 90, 9, 0);
  addRock('rock_g_gravel_2', 94, 13, 1);
  addLogH('log_i_benjes', 124, 24);
  addStump('stump_i_north', 124, 7);

  // --- WALKABLE COVER BUSHES (Stealth cover & predator-blocking cores) ---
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
    ['orchard_margin', 21, 24], ['hedge_fringe', 30, 20], ['deadwood_fringe', 36, 23],
    ['waal_bank', 49, 23], ['vine_margin', 67, 11], ['pond_fringe', 90, 24],
    ['cover_c_north_1', 31, 6],
    ['cover_c_north_2', 35, 6],
    ['cover_d_1', 38, 17],
    ['cover_d_2', 43, 21],
    ['cover_e_1', 50, 19],
    ['cover_e_2', 55, 11],
    ['cover_e_3', 56, 24],
    ['cover_e_4', 61, 27],
    ['cover_e_5', 66, 20],
    ['cover_f_1', 74, 14],
    ['cover_f_2', 78, 20],
    // Zone 3: Dark southern hedge corridor (escapes floodlight & gravel!)
    ['cover_g_south_1', 87, 25],
    ['cover_g_south_2', 92, 25],
    ['cover_g_south_3', 99, 25],
    // Zone 3: Backyard stealth bushes around dog & mower
    ['cover_h_west', 104, 19],
    ['cover_h_mid', 111, 20],
    ['cover_h_east', 119, 19],
    ['cover_i_1', 124, 13],
    ['cover_i_2', 127, 21],
    ['wood_1', 144, 17], ['wood_2', 149, 15], ['wood_3', 154, 18],
    ['wood_4', 159, 15], ['wood_5', 163, 18], ['wood_6', 168, 16],
    ['nest_1', 182, 13], ['nest_2', 188, 21], ['nest_3', 197, 17]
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

  // --- TALL GRASS TUFTS, WILDFLOWERS & LEAF CLUSTERS ---
  const grassTuftCoords: Array<[number, number]> = [
    [7, 20], [13, 23], [20, 11], [26, 19], [30, 8], [37, 23], [42, 14],
    [49, 11], [54, 19], [63, 7], [67, 22], [75, 10], [79, 23]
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

  const flowerCoords: Array<[number, number]> = [
    [6, 20], [13, 11], [15, 24], [22, 12], [21, 25], [28, 7], [30, 19],
    [39, 10], [41, 10], [39, 26], [43, 14],
    [52, 12], [62, 6], [65, 8], [67, 7], [76, 7], [78, 8]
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
    [4, 26], [8, 22], [12, 18], [16, 15], [24, 21], [32, 21], [34, 22],
    [38, 20], [42, 19], [44, 16],
    [56, 26], [61, 25], [63, 27], [76, 14], [78, 17]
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

  // --- PHYSICAL BARRIERS (Zone 1 warm-ups + Zone 2 Kletterabschnitt & Igeldurchgänge!) ---
  const barriers: WorldBarrierDef[] = [
    // Zone 1: gentle 4 cm wooden bed edge leaving the birth nest (walkable!)
    makeBarrier('z1_nest_bed_edge', { x: 11 * T, y: 18 * T, width: 8, height: 6 * T }, {
      label: 'Niedriger Beetrand',
      type: 'bed-edge',
      axis: 'x',
      heightCm: 4,
      surfaceGrip: 0.78,
      slope: 70,
      interactionType: 'automatic',
      successHint: 'Über den niedrigen Beetrand (4 cm) läuft der Jungigel mühelos hinweg.'
    }),
    // Zone 1: rough 9 cm garden step on the northern corridor detour (automatic step_over)
    makeBarrier('z1_corridor_step', { x: 33 * T, y: 5 * T, width: 9, height: 3 * T }, {
      label: 'Gartenstufe',
      type: 'step',
      axis: 'x',
      heightCm: 9,
      surfaceGrip: 0.82,
      slope: 62,
      interactionType: 'automatic',
      successHint: 'Über eine raue 9-cm-Stufe steigt der Jungigel selbstständig hinweg.'
    }),
    // Zone 1 -> Area D: narrow 13x13 cm hedgehog corridor fence (blocks the fox!)
    makeBarrier('z1_corridor_passage', { x: 33 * T, y: 21 * T, width: 10, height: 2 * T }, {
      label: 'Hecken-Durchlass',
      type: 'fence',
      axis: 'x',
      heightCm: 58,
      surfaceGrip: 0.4,
      slope: 90,
      passability: 'blocked',
      hasPassage: true,
      passageGeometry: {
        geometry: { x: 33 * T, y: 21 * T + 12, width: 10, height: 40 },
        widthCm: 13,
        clearanceCm: 13,
        sillCm: 0,
        surfaceGrip: 0.7
      },
      interactionType: 'inspect',
      blockedHint: 'Hier passe ich nur unten durch die kleine 13-cm-Lücke!',
      passageHint: 'Durch den engen 13-cm-Durchlass passe ich durch – der Fuchs bleibt draußen!'
    }),

    // --- ZONE 2: TERRASSEN- & MAUERGARTEN (KLETTERABSCHNITT) ---
    // 1. Entry 4 cm bed edge
    makeBarrier('z2_entry_bed_edge', { x: 48 * T + 8, y: 14 * T, width: 8, height: 5 * T }, {
      label: 'Holz-Beetrand',
      type: 'bed-edge',
      axis: 'x',
      heightCm: 4,
      surfaceGrip: 0.78,
      slope: 70,
      interactionType: 'automatic',
      successHint: 'Der flache Beetrand (4 cm) ist kein Hindernis.'
    }),
    // 2. Rough 10 cm garden step before the main terrace split (automatic step_over)
    makeBarrier('z2_courtyard_step', { x: 53 * T, y: 13 * T, width: 9, height: 7 * T }, {
      label: 'Natursteinstufe',
      type: 'step',
      axis: 'x',
      heightCm: 10,
      surfaceGrip: 0.82,
      slope: 62,
      interactionType: 'automatic',
      successHint: 'Auf der rauen 10-cm-Stufe finden deine Pfoten sicheren Halt.'
    }),
    // 3. Smooth 28 cm concrete wall right down the center (UNCLIMBABLE: > 15 cm & smooth!)
    makeBarrier('z2_concrete_wall', { x: 58 * T, y: 11 * T + 10, width: 10, height: 11 * T - 10 }, {
      label: 'Betonmauer',
      type: 'concrete',
      axis: 'x',
      heightCm: 28,
      surfaceGrip: 0.08,
      slope: 90,
      interactionType: 'inspect',
      blockedHint:
        'Diese Betonmauer ist zu hoch (28 cm) und viel zu glatt – meine Pfoten rutschen ab. Vielleicht gibt es raue Stufen oder eine Zaunlücke?'
    }),
    // 4a. Route A (North) — Dry-Stone Step 1 (8 cm, automatic step_over)
    makeBarrier('z2_dry_step_low', { x: 58 * T, y: 4 * T, width: 9, height: 7 * T }, {
      label: 'Erster Steintritt',
      type: 'dry-stone',
      axis: 'x',
      heightCm: 8,
      surfaceGrip: 0.86,
      slope: 64,
      hasIntermediateSteps: true,
      stepRouteId: 'z2_terrace_stairs',
      interactionType: 'automatic',
      faces: { left: { heightCm: 6, surfaceGrip: 0.86, slope: 60 } },
      successHint: 'Erster Steintritt geschafft – direkt dahinter wartet die obere Kletterstufe!'
    }),
    // 4b. Route A (North) — Dry-Stone Step 2 (13 cm, active [F] climb_over!)
    makeBarrier('z2_dry_step_high', { x: 60 * T, y: 4 * T, width: 10, height: 7 * T }, {
      label: 'Trockenmauer-Stufe',
      type: 'dry-stone',
      axis: 'x',
      heightCm: 13,
      surfaceGrip: 0.88,
      slope: 74,
      hasIntermediateSteps: true,
      stepRouteId: 'z2_terrace_stairs',
      interactionType: 'interact',
      faces: { left: { heightCm: 9, surfaceGrip: 0.86, slope: 62 } },
      successHint: 'Zwei raue Stufen (8 cm + 13 cm) machen die Terrasse erkletterbar!'
    }),
    // 4c. South wall of the raised herb bed (step down going south: 10 cm; trying to climb from south: 22 cm!)
    makeBarrier('z2_terrace_south_rim', { x: 58 * T, y: 11 * T, width: 12 * T + 10, height: 10 }, {
      label: 'Terrassenkante',
      type: 'dry-stone',
      axis: 'y',
      heightCm: 22,
      surfaceGrip: 0.56,
      slope: 86,
      interactionType: 'inspect',
      faces: {
        down: { heightCm: 9, surfaceGrip: 0.82, slope: 64 }
      },
      blockedHint:
        'Von hier unten ist die Mauer zu hoch (22 cm). Über die rauen Steinstufen im Nordwesten schaffe ich es.',
      successHint: 'Vorsichtig steige ich von der Kräuter-Terrasse hinab.'
    }),
    // 4d. One-way eastern drop off the raised herb bed (8 cm stepping down east; 24 cm trying to climb back west!)
    makeBarrier('z2_terrace_oneway_drop', { x: 70 * T, y: 4 * T, width: 10, height: 7 * T }, {
      label: 'Terrassen-Absatz',
      type: 'dry-stone',
      axis: 'x',
      heightCm: 24,
      surfaceGrip: 0.5,
      slope: 88,
      interactionType: 'inspect',
      faces: {
        right: { heightCm: 8, surfaceGrip: 0.84, slope: 62 }
      },
      blockedHint:
        'Dieser Absatz (24 cm) ist von unten nicht kletterbar – nur von der Terrasse hinunter!'
    }),
    // 5. Route B (South) — Tall wooden fence with 13x13 cm Igeldurchgang!
    makeBarrier('z2_fence_south', { x: 58 * T, y: 22 * T, width: 10, height: 8 * T }, {
      label: 'Holzzaun',
      type: 'fence',
      axis: 'x',
      heightCm: 62,
      surfaceGrip: 0.42,
      slope: 90,
      passability: 'blocked',
      hasPassage: true,
      passageGeometry: {
        geometry: { x: 58 * T, y: 25 * T + 6, width: 10, height: 42 },
        widthCm: 13,
        clearanceCm: 13,
        sillCm: 0,
        surfaceGrip: 0.7
      },
      interactionType: 'inspect',
      blockedHint: 'Der Holzzaun ist viel zu hoch. Ich schnüffle am Rand entlang – vielleicht hat er irgendwo eine kleine Lücke.',
      passageHint: 'Hier riecht der Zaun nach frisch gesägtem Holz! Jemand hat genau für meine Größe eine 13-cm-Lücke ausgeschnitten.'
    }),
    // 6. Secured Window Well (Lichtschacht mit Gitter — entrapment inspection!)
    makeBarrier('z2_window_well', { x: 65 * T, y: 13 * T, width: 84, height: 42 }, {
      label: 'Lichtschacht',
      type: 'window-well',
      axis: 'y',
      heightCm: 58,
      surfaceGrip: 0.04,
      slope: 90,
      riskType: 'entrapment',
      interactionType: 'inspect',
      blockedHint:
        'Aus einem glatten Lichtschacht kommen Igel kaum heraus. Zum Glück liegt hier ein feines Schutzgitter drauf!'
    }),
    // 7. Second wooden fence separating mid terrace from the quiet Garden Shed Sanctuary (with 13-cm Igeldurchgang!)
    makeBarrier('z2_fence_east', { x: 72 * T, y: 11 * T, width: 10, height: 19 * T }, {
      label: 'Gartenzaun',
      type: 'fence',
      axis: 'x',
      heightCm: 62,
      surfaceGrip: 0.42,
      slope: 90,
      passability: 'blocked',
      hasPassage: true,
      passageGeometry: {
        geometry: { x: 72 * T, y: 17 * T + 6, width: 10, height: 42 },
        widthCm: 13,
        clearanceCm: 13,
        sillCm: 0,
        surfaceGrip: 0.7
      },
      interactionType: 'inspect',
      blockedHint: 'Hier komme ich nicht durch. Am Zaun entlang finde ich bestimmt eine kleine Lücke.',
      passageHint: 'Durch das 13-cm-Igeltor schlüpfe ich zur Hütte am Weinberg.'
    }),

    // --- ZONE 2 -> ZONE 3: 13x13 cm IGELTOR IN DEN VORSTADTGARTEN ---
    makeBarrier('z2_z3_suburb_fence', { x: 82 * T + 10, y: 20 * T, width: 10, height: 4 * T }, {
      label: 'Zaun zum Teich',
      type: 'fence',
      axis: 'x',
      heightCm: 64,
      surfaceGrip: 0.4,
      slope: 90,
      passability: 'blocked',
      hasPassage: true,
      passageGeometry: {
        geometry: { x: 82 * T + 10, y: 21 * T + 10, width: 10, height: 44 },
        widthCm: 13,
        clearanceCm: 13,
        sillCm: 0,
        surfaceGrip: 0.7
      },
      interactionType: 'inspect',
      blockedHint: 'Ein dichter Zaun – ganz unten finde ich bestimmt ein Igeltor.',
      passageHint: 'Hinter dem Igeltor riecht es nach Wasser und nassem Stein. Hier bleibe ich lieber im Schatten.'
    }),

    // --- ZONE 3: VORGARTEN -> HINTERHOF (Langer geschlossener Zaun mit 13-cm-Durchlässen!) ---
    makeBarrier('z3_front_to_yard_upper', { x: 102 * T, y: 2 * T, width: 10, height: 14 * T }, {
      label: 'Geschlossener Hofzaun',
      type: 'fence',
      axis: 'x',
      heightCm: 64,
      surfaceGrip: 0.35,
      slope: 90,
      passability: 'blocked',
      hasPassage: true,
      passageGeometry: {
        geometry: { x: 102 * T, y: 8 * T + 6, width: 10, height: 44 },
        widthCm: 13,
        clearanceCm: 13,
        sillCm: 0,
        surfaceGrip: 0.7
      },
      interactionType: 'inspect',
      blockedHint: 'Ein langer, geschlossener Zaun. Irgendwo am Boden muss es eine kleine Lücke geben.',
      passageHint: 'Durch die Lücke komme ich in den Hof – direkt neben dem glatten Becken.'
    }),
    makeBarrier('z3_front_to_yard_lower', { x: 102 * T, y: 16 * T, width: 10, height: 14 * T }, {
      label: 'Hofzaun Süd',
      type: 'fence',
      axis: 'x',
      heightCm: 64,
      surfaceGrip: 0.35,
      slope: 90,
      passability: 'blocked',
      hasPassage: true,
      passageGeometry: {
        geometry: { x: 102 * T, y: 22 * T + 6, width: 10, height: 44 },
        widthCm: 13,
        clearanceCm: 13,
        sillCm: 0,
        surfaceGrip: 0.7
      },
      interactionType: 'inspect',
      blockedHint: 'Hier ist der Zaun dicht. Ich taste mich im Schatten nach einer Lücke entlang.',
      passageHint: 'Leise durch die Zaunlücke in den Hof – drüben brummt und schnüffelt es.'
    }),

    // --- ZONE 3: HINTERHOF -> BENJESHECKE & IGELHAUS (Hält den Hund sicher im Hof!) ---
    makeBarrier('z3_yard_south', {
      x: LEGACY_GARDEN_GATE.x, y: LEGACY_GARDEN_GATE.y + LEGACY_GARDEN_GATE.height, width: LEGACY_GARDEN_GATE.width,
      height: 30 * T - LEGACY_GARDEN_GATE.y - LEGACY_GARDEN_GATE.height
    }, {
      label: 'Südlicher Gartenzaun', type: 'fence', axis: 'x', heightCm: 64,
      surfaceGrip: 0.4, slope: 90, passability: 'blocked', interactionType: 'inspect',
      blockedHint: 'Weiter oben am Zaun liegt der kleine Igeldurchlass.'
    }),
    makeBarrier('z3_yard_to_shelter_fence', {
      x: LEGACY_GARDEN_GATE.x, y: 2 * T, width: LEGACY_GARDEN_GATE.width, height: LEGACY_GARDEN_GATE.y - 2 * T
    }, {
      label: 'Gartenzaun zur Benjeshecke',
      type: 'fence',
      axis: 'x',
      heightCm: 64,
      surfaceGrip: 0.4,
      slope: 90,
      passability: 'blocked',
      hasPassage: true,
      passageGeometry: {
        geometry: { x: 121 * T, y: 15 * T + 6, width: 10, height: 44 },
        widthCm: 13,
        clearanceCm: 13,
        sillCm: 0,
        surfaceGrip: 0.7
      },
      interactionType: 'inspect',
      blockedHint: 'Geschlossener Zaun – weiter in der Mitte könnte ein kleiner Durchlass sein.',
      passageHint: 'Wieder dieser Geruch nach frisch gesägtem Fichtenholz! Durch die 13-cm-Lücke bleiben Hofhund und Mähroboter draußen.'
    })
  ];

  // Collect flat solid colliders (excluding barriers, which are managed by BarrierSystem)
  const solidColliders: WorldRect[] = props
    .filter((p) => p.solid && p.collider)
    .map((p) => p.collider as WorldRect);

  const coverZones: WorldRect[] = props
    .filter((p) => p.isCover && p.collider)
    .map((p) => p.collider as WorldRect);

  // Build rich HabitatCover entries for the v9 GroundPredatorController (sight, sound, scent damping!)
  const habitatCovers: HabitatCover[] = [
    // Shelters act as full refuges against the fox
    {
      id: 'refuge_birth_nest',
      label: 'Geburtsnest',
      geometry: { x: 3 * T, y: 23 * T, width: 5 * T, height: 4 * T },
      groundAccessibility: 'refuge',
      height: 26,
      visualOcclusion: 1,
      overheadProtection: 1,
      soundDamping: 0.35,
      scentDamping: 0.6,
      predatorSolid: { x: 3 * T, y: 23 * T, width: 5 * T, height: 4 * T }
    },
    {
      id: 'refuge_deadwood_shelter',
      label: 'Totholz-Versteck',
      geometry: { x: 39 * T, y: 16 * T, width: 5 * T, height: 4 * T },
      groundAccessibility: 'refuge',
      height: 27,
      visualOcclusion: 1,
      overheadProtection: 1,
      soundDamping: 0.3,
      scentDamping: 0.6,
      predatorSolid: { x: 39 * T, y: 16 * T, width: 5 * T, height: 4 * T }
    },
    // Every cover bush hides the hedgehog and blocks the much larger fox from walking straight through its core
    ...props
      .filter((p) => p.isCover && p.collider)
      .map((p): HabitatCover => {
        const c = p.collider!;
        return {
          id: p.id,
          label: 'Dichtes Gebüsch',
          geometry: c,
          groundAccessibility: 'open',
          height: 26,
          visualOcclusion: 0.88,
          overheadProtection: 0.82,
          soundDamping: 0.18,
          scentDamping: 0.4,
          predatorSolid: {
            x: c.x + 8,
            y: c.y + 8,
            width: Math.max(12, c.width - 16),
            height: Math.max(12, c.height - 16)
          }
        };
      }),
    // Solid logs & stone walls block fox line-of-sight
    ...props
      .filter((p) => (p.kind === 'stone_wall' || p.kind === 'fallen_log_h' || p.kind === 'fallen_log_v') && p.collider)
      .map((p): HabitatCover => ({
        id: `occluder_${p.id}`,
        label: p.kind === 'stone_wall' ? 'Steinmauer' : 'Totholz',
        geometry: p.collider!,
        groundAccessibility: 'blocked',
        height: 22,
        visualOcclusion: 0.96,
        overheadProtection: 0.3,
        soundDamping: 0.25,
        scentDamping: 0.3,
        groundSolid: p.collider!
      }))
  ];

  // Rustling leaf patches & noisy pale gravel desert (Zone 3!)
  const leafZones: WorldRect[] = [
    { x: 3 * T, y: 19 * T, width: 7 * T, height: 9 * T },
    { x: 31 * T, y: 20.5 * T, width: 5 * T, height: 2.5 * T },
    { x: 37 * T, y: 13 * T, width: 8 * T, height: 11 * T },
    { x: 60 * T, y: 24 * T, width: 5 * T, height: 4 * T },
    { x: 123 * T, y: 11 * T, width: 6 * T, height: 10 * T }
  ];

  const gravelZones: WorldRect[] = [
    { x: 85 * T, y: 5 * T, width: 15 * T, height: 14 * T }
  ];

  // --- ZONE 3 WATER BODY: SMOOTH SUBURBAN GARDEN BASIN WITH WOODEN ESCAPE RAMP! ---
  const basinRect: WorldRect = { x: 107 * T, y: 5 * T, width: 6 * T, height: 3 * T + 16 };
  const basinWall = { heightCm: 34, surfaceGrip: 0.12, slope: 90 };
  const basinWallNoEntry = { ...basinWall, exitAllowed: false };
  const basinBank = { heightCm: 3, surfaceGrip: 0.74, slope: 15 };
  const basinRamp = { heightCm: 34, surfaceGrip: 0.93, slope: 20 };
  const bx = basinRect.x;
  const by = basinRect.y;
  const bw = basinRect.width;
  const bh = basinRect.height;
  const basinShores: ShoreSection[] = [
    // North & South steep smooth walls (cannot exit — swim_blocked!)
    { id: 'basin-n', side: 'north', geometry: { x: bx - 4, y: by - 4, width: bw + 8, height: 4 }, material: 'concrete', entry: basinWallNoEntry, exit: basinWall },
    { id: 'basin-s', side: 'south', geometry: { x: bx - 4, y: by + bh, width: bw + 8, height: 4 }, material: 'concrete', entry: basinWallNoEntry, exit: basinWall },
    // West entry bank in middle (smooth entry into pool), walls above & below
    { id: 'basin-w-top', side: 'west', geometry: { x: bx - 4, y: by, width: 4, height: 24 }, material: 'concrete', entry: basinWallNoEntry, exit: basinWall },
    { id: 'basin-w-bank', side: 'west', geometry: { x: bx - 4, y: by + 24, width: 4, height: bh - 48 }, material: 'silt', entry: basinBank, exit: basinBank },
    { id: 'basin-w-bot', side: 'west', geometry: { x: bx - 4, y: by + bh - 24, width: 4, height: 24 }, material: 'concrete', entry: basinWallNoEntry, exit: basinWall },
    // East shore: fixed WOODEN ESCAPE RAMP (Ausstiegshilfe!) in the middle!
    { id: 'basin-e-top', side: 'east', geometry: { x: bx + bw, y: by, width: 4, height: 24 }, material: 'concrete', entry: basinWallNoEntry, exit: basinWall },
    { id: 'basin-e-ramp', side: 'east', geometry: { x: bx + bw, y: by + 24, width: 4, height: bh - 48 }, material: 'wood', entry: basinRamp, exit: basinRamp, aid: 'fixed' },
    { id: 'basin-e-bot', side: 'east', geometry: { x: bx + bw, y: by + bh - 24, width: 4, height: 24 }, material: 'concrete', entry: basinWallNoEntry, exit: basinWall }
  ];
  const waterBodies: WaterBody[] = [
    GARDEN_POND,
    {
      id: 'suburb_basin',
      label: 'Gartenbecken mit Holzrampe',
      type: 'basin',
      geometry: basinRect,
      riskType: 'entrapment',
      shores: basinShores
    },
    TERRACE_POND
  ];

  // --- ZONE 3 SUBURBAN HAZARDS (Mower, Dog, Motion Light, Garden Nets!) ---
  const robotMowers: RobotMowerDef[] = [
    {
      id: 'mower_suburb_lawn',
      speed: 122,
      hitRadius: 28
    }
  ];

  const gardenDogs: GardenDogDef[] = [
    {
      id: 'dog_suburb_yard',
      doghouseX: tileCenter(115),
      doghouseY: tileCenter(24),
      homeX: tileCenter(113),
      homeY: tileCenter(25),
      yardBounds: { x: 103 * T, y: 4 * T, width: 17 * T + 24, height: 25 * T },
      wakeDistance: 92,
      chaseSpeed: 108,
      catchRadius: 23
    }
  ];

  const motionLights: MotionLightDef[] = [
    {
      id: 'motion_light_suburb',
      fixtureX: tileCenter(92),
      fixtureY: 2 * T + 6,
      sensorRect: { x: 88 * T, y: 4 * T, width: 8 * T, height: 12 * T },
      lightRadius: 155
    }
  ];

  const gardenNets: GardenNetDef[] = [
    {
      id: 'net_low_suburb',
      rect: { x: 87 * T, y: 15 * T, width: 3 * T, height: 20 },
      kind: 'low',
      label: 'Tief hängendes Gartennetz'
    },
    {
      id: 'net_raised_suburb',
      rect: { x: 86 * T, y: 23 * T, width: 3 * T, height: 20 },
      kind: 'raised',
      label: 'Hochgebundenes Gartennetz (20 cm)'
    }
  ];

  // --- SUITABLE DAY SHELTERS (Semi-Level Goals!) ---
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
    },
    {
      id: 'shelter_shed_hollow',
      x: 77 * T + 16,
      y: 15 * T,
      spawnX: 77 * T + 16,
      spawnY: 17 * T + 16,
      interactionRadius: 64,
      zone: 'area_f_terrace_shelter',
      isPrimaryNight1Goal: false,
      isTopShelter: true
    },
    {
      id: 'shelter_hedgehog_house',
      x: 126 * T,
      y: 14 * T,
      spawnX: 126 * T,
      spawnY: 16 * T + 16,
      interactionRadius: 64,
      zone: 'area_i_suburb_shelter',
      isPrimaryNight1Goal: false,
      isTopShelter: true
    },
    {
      id: 'shelter_roots', x: tileCenter(170), y: 16 * T,
      spawnX: tileCenter(170), spawnY: 18 * T, interactionRadius: 64,
      zone: 'woodland', isPrimaryNight1Goal: false, isTopShelter: true
    }
  ];

  // --- UNSUITABLE DAY SHELTER SPOTS (Teach suitable vs. unsuitable shelter biology!) ---
  const unsuitableShelters: UnsuitableShelterSpotDef[] = [
    {
      id: 'spot_open_grass',
      label: 'Offener Grasbüschel',
      x: tileCenter(21),
      y: tileCenter(24),
      radius: 46,
      zone: 'area_b_wild_garden',
      kind: 'open_grass',
      rejectionMessage:
        'Hier ist es viel zu offen und hell – am Tag würden mich Sonne und Räuber sofort entdecken!'
    },
    {
      id: 'spot_damp_hollow',
      label: 'Feuchte Hangmulde',
      x: tileCenter(63),
      y: tileCenter(21),
      radius: 46,
      zone: 'area_e_terrace_garden',
      kind: 'damp_hollow',
      rejectionMessage:
        'Zu feucht und kalt – hier kühle ich am Tag aus. Ich brauche ein trockenes Versteck.'
    },
    {
      id: 'spot_dog_bush',
      label: 'Strauch neben der Hundehütte',
      x: tileCenter(110),
      y: tileCenter(26),
      radius: 46,
      zone: 'area_h_suburb_yard',
      kind: 'noisy_yard',
      rejectionMessage:
        'Direkt neben Hundehütte und Terrasse ist es viel zu laut und unruhig zum Schlafen.'
    }
  ];

  // --- INSPECTABLE ECOLOGY SPOTS ---
  const inspectableSpots: InspectableSpotDef[] = [
    {
      id: 'fallen_apples_b',
      kind: 'fallen_apples',
      x: tileCenter(15),
      y: tileCenter(11),
      radius: 46,
      zone: 'area_b_wild_garden'
    },
    {
      id: 'milk_bowl_patio',
      kind: 'milk_bowl',
      x: tileCenter(107),
      y: tileCenter(24),
      radius: 44,
      zone: 'area_h_suburb_yard'
    },
    {
      id: 'poison_beet_suburb',
      kind: 'poison_beet',
      x: tileCenter(105),
      y: tileCenter(5),
      radius: 46,
      zone: 'area_h_suburb_yard'
    },
    {
      id: 'water_bowl_friendly',
      kind: 'water_bowl',
      x: tileCenter(124),
      y: tileCenter(19),
      radius: 44,
      zone: 'area_i_suburb_shelter'
    },
    {
      id: 'road_curb_east',
      kind: 'road_curb',
      x: 129 * T + 16,
      y: tileCenter(17),
      radius: 48,
      zone: 'area_i_suburb_shelter'
    }
  ];

  // --- AMBIENT LOCAL LIGHT SOURCES ---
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
      id: 'light_cottage_window_terrace',
      x: tileCenter(66),
      y: 2 * T + 10,
      radius: 150,
      color: 0xffc970,
      baseAlpha: 0.4,
      flickerAmplitude: 0.03,
      flickerSpeed: 1.2,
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
      id: 'light_lantern_e',
      x: tileCenter(50),
      y: 14 * T - 16,
      radius: 118,
      color: 0xffbd63,
      baseAlpha: 0.34,
      flickerAmplitude: 0.04,
      flickerSpeed: 2.4,
      kind: 'lantern'
    },
    {
      id: 'light_lantern_f',
      x: tileCenter(75),
      y: 16 * T - 16,
      radius: 116,
      color: 0xffbd63,
      baseAlpha: 0.35,
      flickerAmplitude: 0.04,
      flickerSpeed: 2.6,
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
    },
    {
      id: 'light_shelter_f',
      x: 77 * T + 16,
      y: 15 * T - 8,
      radius: 102,
      color: 0xd9f09c,
      baseAlpha: 0.24,
      flickerAmplitude: 0.025,
      flickerSpeed: 1.6,
      kind: 'shelter'
    },
    {
      id: 'light_lantern_g',
      x: tileCenter(88),
      y: 22 * T - 16,
      radius: 110,
      color: 0xffbd63,
      baseAlpha: 0.3,
      flickerAmplitude: 0.04,
      flickerSpeed: 2.3,
      kind: 'lantern'
    },
    {
      id: 'light_shelter_i',
      x: 126 * T,
      y: 14 * T - 8,
      radius: 112,
      color: 0xd9f09c,
      baseAlpha: 0.26,
      flickerAmplitude: 0.025,
      flickerSpeed: 1.6,
      kind: 'shelter'
    }
  ];

  // --- VISIBLE CREATURE FOOD SPAWNS (v9 animated beetles, worms, woodlice & snails!) ---
  const foodSpawns: FoodSpawnDef[] = [
    // Woodland & Keschtnhain: natural spacing (surface worms/beetles burrow during first frost; woodlice near deadwood remain!)
    { id: 'autumn_146', type: 'earthworm', x: tileCenter(146), y: tileCenter(17), zone: 'woodland' },
    { id: 'autumn_151', type: 'ground_beetle', x: tileCenter(151), y: tileCenter(15), zone: 'woodland' },
    { id: 'autumn_156', type: 'earthworm', x: tileCenter(156), y: tileCenter(19), zone: 'woodland' },
    { id: 'autumn_161', type: 'ground_beetle', x: tileCenter(161), y: tileCenter(16), zone: 'woodland' },
    { id: 'autumn_166', type: 'woodlouse', x: tileCenter(166), y: tileCenter(18), zone: 'woodland', frostSafe: true },
    { id: 'autumn_172', type: 'ground_beetle', x: tileCenter(172), y: tileCenter(21), zone: 'woodland' },
    { id: 'autumn_180', type: 'woodlouse', x: tileCenter(180), y: tileCenter(18), zone: 'winter_garden', frostSafe: true },
    { id: 'autumn_191', type: 'woodlouse', x: tileCenter(191), y: tileCenter(18), zone: 'winter_garden', frostSafe: true },
    // Zone 1: Birth nest & Wild Garden
    { id: 'food_a_worm_1', type: 'earthworm', x: tileCenter(9), y: tileCenter(21), zone: 'area_a_nest' },
    // Around the fallen apples under the apple tree (Fallobst-Magnet!)
    { id: 'food_b_apple_beetle_1', type: 'ground_beetle', x: tileCenter(14), y: tileCenter(12), zone: 'area_b_wild_garden' },
    { id: 'food_b_apple_beetle_2', type: 'ground_beetle', x: tileCenter(16), y: tileCenter(12), zone: 'area_b_wild_garden' },
    { id: 'food_b_worm_1', type: 'earthworm', x: tileCenter(14), y: tileCenter(17), zone: 'area_b_wild_garden' },
    { id: 'food_b_beetle_1', type: 'ground_beetle', x: tileCenter(16), y: tileCenter(24), zone: 'area_b_wild_garden' },
    { id: 'food_b_snail_1', type: 'garden_snail', x: tileCenter(19), y: tileCenter(21), zone: 'area_b_wild_garden' },
    { id: 'food_b_beetle_2', type: 'ground_beetle', x: tileCenter(22), y: tileCenter(8), zone: 'area_b_wild_garden' },
    { id: 'food_b_woodlouse_1', type: 'woodlouse', x: tileCenter(24), y: tileCenter(15), zone: 'area_b_wild_garden', frostSafe: true },
    { id: 'food_b_worm_3', type: 'earthworm', x: tileCenter(22), y: tileCenter(26), zone: 'area_b_wild_garden' },
    { id: 'food_b_worm_4', type: 'earthworm', x: tileCenter(28), y: tileCenter(21), zone: 'area_b_wild_garden' },
    // Corridor & Area D
    { id: 'food_c_beetle_1', type: 'ground_beetle', x: tileCenter(35), y: tileCenter(6), zone: 'area_c_hedge_corridor' },
    { id: 'food_d_woodlouse_1', type: 'woodlouse', x: tileCenter(40), y: tileCenter(14), zone: 'area_d_shelter', frostSafe: true },
    { id: 'food_d_worm_1', type: 'earthworm', x: tileCenter(43), y: tileCenter(22), zone: 'area_d_shelter' },
    // Zone 2: Terrace Courtyard
    { id: 'food_e_worm_1', type: 'earthworm', x: tileCenter(51), y: tileCenter(15), zone: 'area_e_terrace_garden' },
    { id: 'food_e_snail_1', type: 'garden_snail', x: tileCenter(55), y: tileCenter(21), zone: 'area_e_terrace_garden' },
    // Zone 2: Elevated Herb Bed (RICH BONUS REWARD for climbing the dry-stone steps!)
    { id: 'food_e_terrace_beetle_1', type: 'ground_beetle', x: tileCenter(63), y: tileCenter(6), zone: 'area_e_terrace_garden' },
    { id: 'food_e_terrace_worm_1', type: 'earthworm', x: tileCenter(65), y: tileCenter(8), zone: 'area_e_terrace_garden' },
    { id: 'food_e_terrace_beetle_2', type: 'ground_beetle', x: tileCenter(68), y: tileCenter(7), zone: 'area_e_terrace_garden' },
    { id: 'food_e_terrace_woodlouse', type: 'woodlouse', x: tileCenter(62), y: tileCenter(9), zone: 'area_e_terrace_garden', frostSafe: true },
    // Zone 2: South passage pocket & mid yard
    { id: 'food_e_south_beetle', type: 'ground_beetle', x: tileCenter(61), y: tileCenter(26), zone: 'area_e_terrace_garden' },
    { id: 'food_e_mid_woodlouse', type: 'woodlouse', x: tileCenter(59), y: tileCenter(14), zone: 'area_e_terrace_garden', frostSafe: true },
    { id: 'food_e_mid_worm', type: 'earthworm', x: tileCenter(66), y: tileCenter(23), zone: 'area_e_terrace_garden' },
    // Zone 2: Garden Shed Sanctuary
    { id: 'food_f_beetle_1', type: 'ground_beetle', x: tileCenter(76), y: tileCenter(9), zone: 'area_f_terrace_shelter' },
    { id: 'food_f_woodlouse_1', type: 'woodlouse', x: tileCenter(76), y: tileCenter(23), zone: 'area_f_terrace_shelter', frostSafe: true },
    // Zone 3: Dark southern hedge corridor (ZERO food on gravel — contrast!)
    { id: 'food_g_south_worm', type: 'earthworm', x: tileCenter(91), y: tileCenter(26), zone: 'area_g_suburb_front' },
    { id: 'food_g_south_woodlouse', type: 'woodlouse', x: tileCenter(100), y: tileCenter(26), zone: 'area_g_suburb_front', frostSafe: true },
    // Zone 3: Backyard rewards (pool ramp reward + mower lawn edge push-your-luck!)
    { id: 'food_h_ramp_beetle', type: 'ground_beetle', x: tileCenter(114), y: tileCenter(7), zone: 'area_h_suburb_yard' },
    { id: 'food_h_lawn_beetle', type: 'ground_beetle', x: tileCenter(112), y: tileCenter(14), zone: 'area_h_suburb_yard' },
    { id: 'food_h_lawn_worm', type: 'earthworm', x: tileCenter(108), y: tileCenter(19), zone: 'area_h_suburb_yard' },
    { id: 'food_h_snail', type: 'garden_snail', x: tileCenter(119), y: tileCenter(11), zone: 'area_h_suburb_yard' },
    // Zone 3: Friendly Benjeshecke corner
    { id: 'food_i_beetle', type: 'ground_beetle', x: tileCenter(125), y: tileCenter(22), zone: 'area_i_suburb_shelter' },
    { id: 'food_i_woodlouse', type: 'woodlouse', x: tileCenter(127), y: tileCenter(18), zone: 'area_i_suburb_shelter', frostSafe: true },
    // Rain-Night Bonus Earthworms (Wurm-Boom on Night 3!)
    { id: 'rain_worm_b1', type: 'earthworm', x: tileCenter(20), y: tileCenter(14), zone: 'area_b_wild_garden', rainOnly: true },
    { id: 'rain_worm_e1', type: 'earthworm', x: tileCenter(54), y: tileCenter(17), zone: 'area_e_terrace_garden', rainOnly: true },
    { id: 'rain_worm_g1', type: 'earthworm', x: tileCenter(89), y: tileCenter(23), zone: 'area_g_suburb_front', rainOnly: true },
    { id: 'rain_worm_h1', type: 'earthworm', x: tileCenter(105), y: tileCenter(16), zone: 'area_h_suburb_yard', rainOnly: true },
    { id: 'rain_worm_i1', type: 'earthworm', x: tileCenter(124), y: tileCenter(21), zone: 'area_i_suburb_shelter', rainOnly: true }
  ];

  // --- HIDDEN FORAGING HIDEOUTS (ScentDetectionSystem + ForagingSequenceController!) ---
  const hiddenFoodSources: HiddenFoodSourceDef[] = [
    {
      id: 'hideout_waal', x: 1608, y: 700, foodType: 'earthworm', foodLabel: 'Regenwurm',
      hideoutType: 'moist_soil', hideoutLabel: 'Feuchte Waalböschung',
      detectionRadius: 125, inspectRadius: 34, scentStrength: 1,
      bioNote: 'Wasser sickert aus dem Waal in die Erde. Hier am Rand bleiben die Gänge der Regenwürmer feucht.'
    },
    {
      id: 'hideout_drywall', x: 2020, y: 379, foodType: 'woodlouse', foodLabel: 'Kellerassel',
      hideoutType: 'leaf_litter', hideoutLabel: 'Laub am Mauerfuß',
      detectionRadius: 125, inspectRadius: 34, scentStrength: .95,
      bioNote: 'Die Steine liegen ohne Mörtel aufeinander. Unten im Schatten sammeln sich feuchtes Laub und Asseln.'
    },
    {
      id: 'hideout_roots_deadwood', x: 5410, y: 610, foodType: 'beetle_larva', foodLabel: 'Käferlarve',
      hideoutType: 'deadwood', hideoutLabel: 'Alte Baumwurzeln',
      detectionRadius: 145, inspectRadius: 34, scentStrength: 1.0,
      bioNote: 'Zwischen den morschen Wurzeln am Waldrand finden Käferlarven auch in kalten Nächten Schutz.'
    },
    {
      id: 'hideout_chestnut', x: 5760, y: 491, foodType: 'beetle_larva', foodLabel: 'Käferlarve',
      hideoutType: 'deadwood', hideoutLabel: 'Morscher Kastanienast',
      detectionRadius: 135, inspectRadius: 34, scentStrength: 1,
      bioNote: 'Ein Ast der alten Edelkastanie ist abgebrochen. Unter der Rinde hat eine Käferlarve kleine Gänge hinterlassen.'
    },
    {
      id: 'hideout_pumpkin_leaves', x: 5810, y: 620, foodType: 'beetle_larva', foodLabel: 'Käferlarve',
      hideoutType: 'leaf_litter', hideoutLabel: 'Laub bei den Kürbissen',
      detectionRadius: 145, inspectRadius: 34, scentStrength: 1.05,
      bioNote: 'Im dichten Herbstlaub zwischen den Kürbissen bleiben fette Käferlarven auch bei Frost gut geschützt.'
    },
    {
      id: 'hideout_chestnut_leaves', x: 5968, y: 592, foodType: 'beetle_larva', foodLabel: 'Käferlarve',
      hideoutType: 'leaf_litter', hideoutLabel: 'Kastanienlaub',
      detectionRadius: 150, inspectRadius: 34, scentStrength: 1.05,
      bioNote: 'Selbst wenn der Frost den Rasen leert, bleibt es unter einer dicken Laubschicht noch frostfrei für Larven.'
    },
    {
      id: 'hideout_chestnut_deadwood', x: 6160, y: 448, foodType: 'woodlouse', foodLabel: 'Kellerassel',
      hideoutType: 'deadwood', hideoutLabel: 'Alte Rinde im Keschtnhain',
      detectionRadius: 145, inspectRadius: 34, scentStrength: 1.0,
      bioNote: 'Unter morscher Rinde und altem Holz überdauern Asseln auch die ersten frostigen Nächte.'
    },
    {
      id: 'hideout_a_soil',
      x: tileCenter(8),
      y: tileCenter(23),
      foodType: 'earthworm',
      foodLabel: 'Regenwurm',
      hideoutType: 'moist_soil',
      hideoutLabel: 'Feuchte Erde',
      detectionRadius: 145,
      inspectRadius: 34,
      scentStrength: 1.0,
      bioNote: 'Im feuchten Boden am Nestrand graben Regenwürmer knapp unter der Oberfläche.'
    },
    {
      id: 'hideout_b_leaves',
      x: tileCenter(18),
      y: tileCenter(14),
      foodType: 'beetle_larva',
      foodLabel: 'Käferlarve',
      hideoutType: 'leaf_litter',
      hideoutLabel: 'Laubstreu',
      detectionRadius: 155,
      inspectRadius: 34,
      scentStrength: 1.05,
      bioNote: 'In lockerer Laubstreu verbergen sich fette Käferlarven – aber Wühlen raschelt!'
    },
    {
      id: 'hideout_b_deadwood',
      x: tileCenter(25),
      y: tileCenter(15),
      foodType: 'woodlouse',
      foodLabel: 'Kellerassel',
      hideoutType: 'deadwood',
      hideoutLabel: 'Totholz',
      detectionRadius: 140,
      inspectRadius: 34,
      scentStrength: 0.95,
      bioNote: 'Unter morscher Rinde und Totholz tummeln sich zahlreiche Kellerasseln.'
    },
    {
      id: 'hideout_d_soil',
      x: tileCenter(40),
      y: tileCenter(22),
      foodType: 'earthworm',
      foodLabel: 'Regenwurm',
      hideoutType: 'moist_soil',
      hideoutLabel: 'Feuchte Erde',
      detectionRadius: 145,
      inspectRadius: 34,
      scentStrength: 1.0,
      bioNote: 'Im schattigen Moos am Totholz bleibt die Erde herrlich feucht.'
    },
    {
      id: 'hideout_e_terrace_soil',
      x: tileCenter(66),
      y: tileCenter(6),
      foodType: 'earthworm',
      foodLabel: 'Regenwurm',
      hideoutType: 'moist_soil',
      hideoutLabel: 'Kräuterbeet-Erde',
      detectionRadius: 155,
      inspectRadius: 34,
      scentStrength: 1.1,
      bioNote: 'Der Kletterweg aufs erhöhte Kräuterbeet lohnt sich: lockere Erde voller Würmer!'
    },
    {
      id: 'hideout_e_south_leaves',
      x: tileCenter(62),
      y: tileCenter(26),
      foodType: 'beetle_larva',
      foodLabel: 'Käferlarve',
      hideoutType: 'leaf_litter',
      hideoutLabel: 'Laubhaufen am Zaun',
      detectionRadius: 155,
      inspectRadius: 34,
      scentStrength: 1.05,
      bioNote: 'Direkt hinter dem 13-cm-Igeldurchgang liegen ungestörte Laubschichten voller Larven.'
    },
    {
      id: 'hideout_f_deadwood',
      x: tileCenter(78),
      y: tileCenter(24),
      foodType: 'woodlouse',
      foodLabel: 'Kellerassel',
      hideoutType: 'deadwood',
      hideoutLabel: 'Altes Bauholz',
      detectionRadius: 145,
      inspectRadius: 34,
      scentStrength: 1.0,
      bioNote: 'An der Hütte am Weinberg bietet altes Holz Nahrung und Schutz zugleich.'
    },
    {
      id: 'hideout_g_south_leaves',
      x: tileCenter(89),
      y: tileCenter(26),
      foodType: 'beetle_larva',
      foodLabel: 'Käferlarve',
      hideoutType: 'leaf_litter',
      hideoutLabel: 'Heckenlaub (Schatten)',
      detectionRadius: 150,
      inspectRadius: 34,
      scentStrength: 1.05,
      bioNote: 'Während der Schottergarten tot bleibt, steckt im dunklen Heckenlaub reichlich Leben.'
    },
    {
      id: 'hideout_i_benjes_wood',
      x: tileCenter(125),
      y: tileCenter(12),
      foodType: 'woodlouse',
      foodLabel: 'Kellerassel',
      hideoutType: 'deadwood',
      hideoutLabel: 'Benjeshecke',
      detectionRadius: 150,
      inspectRadius: 34,
      scentStrength: 1.0,
      bioNote: 'Eine Benjeshecke aus aufgeschichtetem Schnittgut ist Futterkammer und Burg in einem!'
    }
  ];

  // --- ZONE 1 FOX TERRITORY & PATROL ROUTE (v9 GroundPredatorController) ---
  const foxTerritoryBounds: WorldRect = {
    x: 11 * T,
    y: 2 * T,
    width: 22 * T,
    height: 28 * T
  };

  const foxWaypoints: WorldPoint[] = [
    { x: tileCenter(20), y: tileCenter(10) },
    { x: tileCenter(28), y: tileCenter(10) },
    { x: tileCenter(28), y: tileCenter(20) },
    { x: tileCenter(20), y: tileCenter(21) },
    { x: tileCenter(17), y: tileCenter(16) }
  ];

  const foxStart: WorldPoint = { x: tileCenter(27), y: tileCenter(10) };

  const foxRoute: GroundPredatorRoute = {
    nodes: [
      { x: tileCenter(27), y: tileCenter(10) },
      { x: tileCenter(28), y: tileCenter(20) },
      { x: tileCenter(20), y: tileCenter(21) },
      { x: tileCenter(16), y: tileCenter(15) },
      { x: tileCenter(20), y: tileCenter(9) },
      { x: tileCenter(24), y: tileCenter(16) }
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 0],
      [0, 5],
      [2, 5],
      [4, 5]
    ],
    rest: { x: tileCenter(27), y: tileCenter(10) },
    start: { x: tileCenter(27), y: tileCenter(10) },
    startHeading: Math.PI,
    seed: 0x5f0c81
  };

  // --- WILDLIFE STORY EVENT 001: BACKYARD CHICKEN COOP & WAYPOINTS (AREA H) ---
  const coopCollider: WorldRect = {
    x: 117 * T + 2,
    y: 4 * T + 6,
    width: 3 * T - 4,
    height: 2 * T - 6
  };
  solidColliders.push(coopCollider);

  const dogDef = gardenDogs[0]!;
  const martenCoopEvent: MartenCoopMapConfig = {
    dogId: dogDef.id,
    coopPosition: { x: tileCenter(118), y: 6 * T + 6 },
    coopCollider,
    coopRunBounds: {
      x: 116 * T + 10,
      y: 6 * T + 4,
      width: 3 * T + 20,
      height: 2 * T - 4
    },
    henRoostPoints: [
      { x: tileCenter(117.2), y: 6 * T + 14 },
      { x: tileCenter(118.1), y: 6 * T + 18 },
      { x: tileCenter(119.0), y: 6 * T + 13 }
    ],
    triggerZones: ['area_g_suburb_front', 'area_h_suburb_yard', 'area_i_suburb_shelter'],
    waypoints: {
      martenEntryPoint: { x: tileCenter(120), y: tileCenter(3) },
      coopApproachPoint: { x: tileCenter(119.4), y: tileCenter(7.4) },
      coopEntrance: { x: tileCenter(118), y: 6 * T + 14 },
      martenExitPoint: { x: tileCenter(116.2), y: tileCenter(8.4) },
      eggDropPoint: { x: tileCenter(111.5), y: tileCenter(10.2) },
      martenEscapePoint: { x: tileCenter(104.3), y: tileCenter(9.8) },
      dogRestPoint: { x: dogDef.homeX, y: dogDef.homeY },
      dogChaseStopPoint: { x: tileCenter(105.7), y: tileCenter(10.5) }
    }
  };

  // --- NAMED ZONES ---
  const zones: ZoneRegionDef[] = [
    { id: 'village_road', bounds: { x: 130 * T, y: 0, width: 13 * T, height: 32 * T } },
    { id: 'woodland', bounds: { x: 143 * T, y: 0, width: 32 * T, height: 32 * T } },
    { id: 'winter_garden', bounds: { x: 175 * T, y: 0, width: 29 * T, height: 32 * T } },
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
      bounds: { x: 37 * T, y: 2 * T, width: 10 * T, height: 28 * T }
    },
    {
      id: 'area_e_terrace_garden',
      bounds: { x: 47 * T, y: 2 * T, width: 25 * T, height: 28 * T }
    },
    {
      id: 'area_f_terrace_shelter',
      bounds: { x: 72 * T, y: 2 * T, width: 10 * T, height: 28 * T }
    },
    {
      id: 'area_g_suburb_front',
      bounds: { x: 82 * T, y: 2 * T, width: 20 * T, height: 28 * T }
    },
    {
      id: 'area_h_suburb_yard',
      bounds: { x: 102 * T, y: 2 * T, width: 19 * T, height: 28 * T }
    },
    {
      id: 'area_i_suburb_shelter',
      bounds: { x: 121 * T, y: 2 * T, width: 9 * T, height: 28 * T }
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
    habitatCovers,
    leafZones,
    gravelZones,
    barriers,
    waterBodies,
    robotMowers,
    gardenDogs,
    motionLights,
    gardenNets,
    lightSources,
    foodSpawns,
    hiddenFoodSources,
    shelters,
    unsuitableShelters,
    inspectableSpots,
    foxTerritoryBounds,
    foxStart,
    foxWaypoints,
    foxRoute,
    martenCoopEvent,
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
