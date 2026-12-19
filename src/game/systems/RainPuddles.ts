import type { WorldDefinition, WorldRect } from '../config/worldData';

/**
 * Rain puddles (ME-050): rainwater collects in hollows of compacted ground (paths, patio). A puddle
 * only forms on a rain night after it has rained for a while. It lasts for the rest of that night
 * and the hedgehog can drink from it once. Whether a puddle exists and whether it was drunk from are
 * kept as per-night ids in the micro-event save set, so there is no separate save format and a
 * puddle never carries over into a dry night.
 */

export interface PuddleHollow {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface RainPuddle extends PuddleHollow {
  readonly radius: number;
  readonly drunk: boolean;
}

export const RAIN_PUDDLE = {
  /** Drawn size of a full puddle. */
  radius: 15,
  /** How close the hedgehog's feet must be to drink. */
  interactRadius: 30,
  /** At most this many puddles per night: no unbounded build-up of world objects. */
  maxPerNight: 2,
  /** Energy from one drink. Less than the fresh water bowl (25): a puddle is a quick sip. */
  drinkRestore: 15,
  /** Minutes of rain (sim time from dusk) before hollows hold water. */
  minRainMinutes: 60,
  /** Minimum spacing between hollows, in tiles. */
  spacingTiles: 4
} as const;

export function puddleFlag(night: number, hollowId: string): string {
  return `me050_puddle_n${night}_${hollowId}`;
}

export function puddleDrunkFlag(night: number, hollowId: string): string {
  return `me050_drunk_n${night}_${hollowId}`;
}

/** Hollows in compacted ground (path and patio tiles) that are free of colliders and open water. */
export function findPuddleHollows(world: WorldDefinition): PuddleHollow[] {
  const size = world.tileSize;
  // Tiles whose centre lies on or close to something solid or wet.
  const blocked = new Uint8Array(world.tilesX * world.tilesY);
  const block = (r: WorldRect, margin: number) => {
    const first = (from: number) => Math.max(0, Math.ceil((from - margin - size / 2) / size));
    const last = (to: number, tiles: number) => Math.min(tiles - 1, Math.floor((to + margin - size / 2) / size));
    for (let ty = first(r.y); ty <= last(r.y + r.height, world.tilesY); ty++) {
      for (let tx = first(r.x); tx <= last(r.x + r.width, world.tilesX); tx++) blocked[ty * world.tilesX + tx] = 1;
    }
  };
  for (const solid of world.solidColliders) block(solid, 18);
  for (const water of world.waterBodies) block(water.geometry, 24);
  const chosen: Array<PuddleHollow & { tx: number; ty: number }> = [];
  for (let ty = 0; ty < world.tilesY; ty++) {
    const row = world.groundGrid[ty];
    if (!row) continue;
    for (let tx = 0; tx < world.tilesX; tx++) {
      const kind = row[tx];
      if (kind !== 'path' && kind !== 'patio') continue;
      // Not every tile of a path is a hollow: a stable, sparse selection.
      if ((tx * 7 + ty * 13) % 5 !== 0) continue;
      if (blocked[ty * world.tilesX + tx]) continue;
      if (chosen.some((c) => Math.abs(c.tx - tx) < RAIN_PUDDLE.spacingTiles && Math.abs(c.ty - ty) < RAIN_PUDDLE.spacingTiles)) continue;
      chosen.push({ id: `hollow_${tx}_${ty}`, x: tx * size + size / 2, y: ty * size + size / 2, tx, ty });
    }
  }
  return chosen.map(({ id, x, y }) => ({ id, x, y }));
}

/** The puddles that exist tonight, rebuilt from the saved per-night ids. */
export function activeRainPuddles(
  hollows: readonly PuddleHollow[],
  night: number,
  has: (flag: string) => boolean
): RainPuddle[] {
  const out: RainPuddle[] = [];
  for (const h of hollows) {
    if (!has(puddleFlag(night, h.id))) continue;
    out.push({ ...h, radius: RAIN_PUDDLE.radius, drunk: has(puddleDrunkFlag(night, h.id)) });
  }
  return out;
}
