import type { GroundTilesetSpec, TerrainId } from './artManifest';
import { TERRAIN_IDS } from './artManifest';

/**
 * Dual-Grid-Autotiling (Eckmasken-Verfahren).
 *
 * Leveldesigner malen in Tiled nur semantische Terrains je 16-px-Zelle (Gras, Erde, Pfad,
 * Moos, Laubstreu). Die sichtbaren Kacheln liegen um eine halbe Kachel versetzt; jede
 * sichtbare Kachel betrachtet die vier Zellen an ihren Ecken. Pro Überlagerungs-Terrain
 * genügen so 16 handgezeichnete Übergangskacheln für beliebig organische Formen.
 *
 * Variantenwahl ist deterministisch (positionsbasierter Hash) → identisches Bild bei jedem Laden.
 */

/** Positionsbasierter, deterministischer Hash in [0, 1). */
export function positionHash(x: number, y: number, seed: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967296;
}

/** Wählt einen Index anhand von Gewichten deterministisch aus. */
export function pickWeighted(weights: readonly number[], roll: number): number {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let threshold = roll * total;
  for (let i = 0; i < weights.length; i++) {
    threshold -= weights[i] ?? 0;
    if (threshold < 0) return i;
  }
  return weights.length - 1;
}

export const EMPTY_TILE = -1;

export interface AutotiledGround {
  /** Anzahl sichtbarer Kacheln (= Zellen + 1 je Achse) */
  width: number;
  height: number;
  /** Versatz der sichtbaren Kachelebene in Weltpixeln (−halbe Kachel) */
  offsetX: number;
  offsetY: number;
  base: number[][];
  overlays: Array<{ terrain: string; tiles: number[][] }>;
}

const MASK_NW = 1;
const MASK_NE = 2;
const MASK_SW = 4;
const MASK_SE = 8;
const MASK_FULL = MASK_NW | MASK_NE | MASK_SW | MASK_SE;

function cellAt(grid: readonly (readonly TerrainId[])[], x: number, y: number): TerrainId {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const cy = Math.max(0, Math.min(rows - 1, y));
  const cx = Math.max(0, Math.min(cols - 1, x));
  return grid[cy]?.[cx] ?? TERRAIN_IDS.grass;
}

/** Eckmaske einer sichtbaren Kachel (dx, dy) für ein Terrain. */
export function cornerMask(
  grid: readonly (readonly TerrainId[])[],
  dx: number,
  dy: number,
  terrain: TerrainId
): number {
  let mask = 0;
  if (cellAt(grid, dx - 1, dy - 1) === terrain) mask |= MASK_NW;
  if (cellAt(grid, dx, dy - 1) === terrain) mask |= MASK_NE;
  if (cellAt(grid, dx - 1, dy) === terrain) mask |= MASK_SW;
  if (cellAt(grid, dx, dy) === terrain) mask |= MASK_SE;
  return mask;
}

export function autotileGround(
  grid: readonly (readonly TerrainId[])[],
  layout: GroundTilesetSpec
): AutotiledGround {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const width = cols + 1;
  const height = rows + 1;
  const cols16 = layout.columns;

  const base: number[][] = [];
  for (let dy = 0; dy < height; dy++) {
    const row: number[] = [];
    for (let dx = 0; dx < width; dx++) {
      const baseRow =
        layout.grassBaseRows[Math.floor(positionHash(dx, dy, 11) * layout.grassBaseRows.length)] ??
        layout.grassBaseRows[0] ??
        0;
      const variant = pickWeighted(layout.variantWeights, positionHash(dx, dy, 23));
      row.push(baseRow * cols16 + variant);
    }
    base.push(row);
  }

  const overlays = layout.overlays.map((overlay, overlayIndex) => {
    const terrainId = TERRAIN_IDS[overlay.terrain];
    const tiles: number[][] = [];
    for (let dy = 0; dy < height; dy++) {
      const row: number[] = [];
      for (let dx = 0; dx < width; dx++) {
        const mask = cornerMask(grid, dx, dy, terrainId);
        if (mask === 0) {
          row.push(EMPTY_TILE);
        } else if (mask === MASK_FULL) {
          const variant = pickWeighted(
            layout.variantWeights,
            positionHash(dx, dy, 101 + overlayIndex * 17)
          );
          row.push(overlay.fullVariantRow * cols16 + variant);
        } else {
          row.push(overlay.maskRow * cols16 + mask);
        }
      }
      tiles.push(row);
    }
    return { terrain: overlay.terrain, tiles };
  });

  return {
    width,
    height,
    offsetX: -layout.tileSize / 2,
    offsetY: -layout.tileSize / 2,
    base,
    overlays
  };
}
