import type { FoodType } from '../config/gameConfig';
import { getPropSpec, TERRAIN_IDS, type TerrainId } from './artManifest';

/**
 * Minimaler, abhängigkeitsfreier Parser für Tiled-JSON-Karten (.tmj, Tiled ≥ 1.9).
 *
 * Konventionen der Karte (siehe docs/art-pipeline/02-asset-architektur.md):
 * - Kachelebene `terrain`: semantisches Tileset `terrain_semantic` (IDs = TERRAIN_IDS)
 * - Kachelebene `ground_detail`: handplatzierte Bodendetails (optional)
 * - Objektebene `objects`: Punktobjekte; Position = Bodenanker in Weltpixeln.
 *   Klasse (`type`/`class`) = Prop-ID aus dem Manifest oder eine Spielmarke:
 *   `player_spawn`, `food` (Eigenschaft foodType), `shelter` (Eigenschaft asset).
 *   Optionale Eigenschaft `flipX` (bool) für spiegelbare Props.
 */

interface TiledProperty {
  name: string;
  type?: string;
  value: unknown;
}

interface TiledObject {
  id: number;
  name?: string;
  type?: string;
  class?: string;
  x: number;
  y: number;
  point?: boolean;
  properties?: TiledProperty[];
}

interface TiledLayer {
  name: string;
  type: 'tilelayer' | 'objectgroup' | string;
  width?: number;
  height?: number;
  data?: number[];
  objects?: TiledObject[];
}

interface TiledTilesetRef {
  firstgid: number;
  source?: string;
  name?: string;
}

export interface TiledMapJson {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets: TiledTilesetRef[];
}

export interface PlacedProp {
  mapId: number;
  assetId: string;
  x: number;
  y: number;
  flipX: boolean;
}

export interface PlacedFood {
  mapId: number;
  type: FoodType;
  x: number;
  y: number;
}

export interface ParsedScene {
  widthCells: number;
  heightCells: number;
  cellSize: number;
  terrain: TerrainId[][];
  /** Rohdaten der Detail-Ebene (lokale Tile-IDs, −1 = leer) */
  groundDetail: number[][] | null;
  props: PlacedProp[];
  food: PlacedFood[];
  playerSpawn: { x: number; y: number };
  issues: string[];
}

const GID_MASK = 0x1fffffff;
const VALID_TERRAIN = new Set<number>(Object.values(TERRAIN_IDS));

function prop<T>(obj: TiledObject, name: string): T | undefined {
  return obj.properties?.find((p) => p.name === name)?.value as T | undefined;
}

function firstGidFor(map: TiledMapJson, needle: string): number | null {
  const ts = map.tilesets.find(
    (t) => (t.source ?? '').includes(needle) || (t.name ?? '').includes(needle)
  );
  return ts ? ts.firstgid : null;
}

function toGrid(
  layer: TiledLayer | undefined,
  map: TiledMapJson,
  firstGid: number | null,
  empty: number
): number[][] | null {
  if (!layer?.data || firstGid === null) return null;
  const grid: number[][] = [];
  for (let y = 0; y < map.height; y++) {
    const row: number[] = [];
    for (let x = 0; x < map.width; x++) {
      const raw = (layer.data[y * map.width + x] ?? 0) & GID_MASK;
      row.push(raw === 0 ? empty : raw - firstGid);
    }
    grid.push(row);
  }
  return grid;
}

export function parseTiledScene(map: TiledMapJson): ParsedScene {
  const issues: string[] = [];
  const layer = (name: string): TiledLayer | undefined => map.layers.find((l) => l.name === name);

  const terrainLayer = layer('terrain');
  const terrainGid = firstGidFor(map, 'terrain_semantic');
  if (!terrainLayer) issues.push('Ebene "terrain" fehlt');
  if (terrainGid === null) issues.push('Tileset "terrain_semantic" fehlt');

  const rawTerrain = toGrid(terrainLayer, map, terrainGid, TERRAIN_IDS.grass);
  const terrain: TerrainId[][] = [];
  for (let y = 0; y < map.height; y++) {
    const row: TerrainId[] = [];
    for (let x = 0; x < map.width; x++) {
      const id = rawTerrain?.[y]?.[x] ?? TERRAIN_IDS.grass;
      if (!VALID_TERRAIN.has(id)) {
        issues.push(`Unbekannte Terrain-ID ${id} bei Zelle ${x},${y}`);
        row.push(TERRAIN_IDS.grass);
      } else {
        row.push(id as TerrainId);
      }
    }
    terrain.push(row);
  }

  const groundDetail = toGrid(
    layer('ground_detail'),
    map,
    firstGidFor(map, 'ground_detail'),
    -1
  );

  const props: PlacedProp[] = [];
  const food: PlacedFood[] = [];
  let playerSpawn: { x: number; y: number } | null = null;

  for (const obj of layer('objects')?.objects ?? []) {
    const cls = obj.type ?? obj.class ?? '';
    const x = Math.round(obj.x);
    const y = Math.round(obj.y);

    if (cls === 'player_spawn') {
      playerSpawn = { x, y };
    } else if (cls === 'food') {
      const type = prop<string>(obj, 'foodType');
      if (type === 'earthworm' || type === 'ground_beetle') {
        food.push({ mapId: obj.id, type, x, y });
      } else {
        issues.push(`Objekt ${obj.id}: food ohne gültigen foodType`);
      }
    } else {
      const assetId = cls === 'shelter' ? (prop<string>(obj, 'asset') ?? '') : cls;
      const spec = getPropSpec(assetId);
      if (!spec) {
        issues.push(`Objekt ${obj.id}: unbekannte Klasse "${cls}"`);
        continue;
      }
      const flipX = prop<boolean>(obj, 'flipX') === true;
      if (flipX && !spec.flippable) {
        issues.push(`Objekt ${obj.id}: ${assetId} darf nicht gespiegelt werden`);
      }
      props.push({ mapId: obj.id, assetId, x, y, flipX: flipX && spec.flippable });
    }
  }

  if (!playerSpawn) {
    issues.push('player_spawn fehlt');
    playerSpawn = { x: (map.width * map.tilewidth) / 2, y: (map.height * map.tileheight) / 2 };
  }

  return {
    widthCells: map.width,
    heightCells: map.height,
    cellSize: map.tilewidth,
    terrain,
    groundDetail,
    props,
    food,
    playerSpawn,
    issues
  };
}
