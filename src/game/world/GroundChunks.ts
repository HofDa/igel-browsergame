import type { ShelterId } from '../config/gameConfig';
import type { WorldDefinition } from '../config/worldData';
import { renderOrganicTerrainSteps, type TerrainWorld } from './OrganicTerrainRenderer';

/** The journey is far wider than any picture a phone allows, so its ground is painted in pieces of this width. */
export const GROUND_CHUNK_WIDTH = 1024;
/** Painted along on either side, so that decorations spilling over an edge match in both pieces. */
const MARGIN = 32;
/** More than half a phone screen. */
const REACH = 512;

/** The pieces that come into view when a game begins at this shelter. */
export function groundAround({ shelters, tilesX, tileSize }: WorldDefinition, shelter: ShelterId): number[] {
  const start = (shelters.find(s => s.id === shelter) ?? shelters[0]!).spawnX;
  const edges = [Math.max(0, start - REACH), Math.min(tilesX * tileSize - 1, start + REACH)];
  return [...new Set(edges.map(x => Math.floor(x / GROUND_CHUNK_WIDTH)))];
}

/**
 * Paints one piece of ground in small steps and ends with its pixels. They run from the bottom row to the
 * top one, the way WebGL keeps pictures: so they reach the graphics card without any conversion.
 */
export function* paintGround(
  world: TerrainWorld,
  chunk: number,
  canvas: HTMLCanvasElement | OffscreenCanvas
): Generator<void, Uint8Array, void> {
  const worldWidth = world.tilesX * world.tileSize, height = world.tilesY * world.tileSize;
  const left = chunk * GROUND_CHUNK_WIDTH;
  const width = Math.min(GROUND_CHUNK_WIDTH, worldWidth - left);
  const x0 = Math.max(0, left - MARGIN), x1 = Math.min(worldWidth, left + width + MARGIN);
  canvas.width = x1 - x0;
  canvas.height = height;
  // The pixels are read back at the end, which is slow for a canvas that lives on the graphics card.
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('No canvas for the ground');
  ctx.imageSmoothingEnabled = false;
  yield* renderOrganicTerrainSteps(ctx, world, x0, x1);
  yield;
  const { data } = ctx.getImageData(left - x0, 0, width, height);
  const pixels = new Uint8Array(data.length), row = width * 4;
  for (let y = 0; y < height; y++) pixels.set(data.subarray(y * row, (y + 1) * row), (height - 1 - y) * row);
  return pixels;
}
