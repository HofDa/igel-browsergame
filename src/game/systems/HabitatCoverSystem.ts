import type { WorldPoint, WorldRect } from '../config/worldData';
import { segmentRectEntry } from '../world/WorldGeometry';

export interface HabitatCover {
  id: string;
  label: string;
  geometry: WorldRect;
  height: number;
  visualOcclusion: number;
  overheadProtection: number;
  groundAccessibility: 'open' | 'refuge' | 'blocked';
  soundDamping?: number;
  /** Share of a scent plume absorbed while crossing (defaults to a fraction of the visual occlusion). */
  scentDamping?: number;
  groundSolid?: WorldRect;
  /**
   * Ground a larger ground predator cannot enter (dense hedge core, a narrow deadwood cavity).
   * The juvenile hedgehog can move there; the area is part of the predator's navigation obstacles.
   */
  predatorSolid?: WorldRect;
}

export interface HabitatTrace {
  transmission: number;
  hits: readonly { cover: HabitatCover; at: WorldPoint }[];
}

export function pointInHabitatRect(p: WorldPoint, rect: WorldRect): boolean {
  return p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;
}

export class HabitatCoverSystem {
  private readonly disabled = new Set<string>();

  constructor(public readonly regions: readonly HabitatCover[]) {}

  public reset(): void { this.disabled.clear(); }

  public isEnabled(id: string): boolean { return !this.disabled.has(id); }

  public setEnabled(id: string, enabled: boolean): void {
    if (enabled) this.disabled.delete(id);
    else if (this.regions.some(cover => cover.id === id)) this.disabled.add(id);
  }

  public at(point: WorldPoint): readonly HabitatCover[] {
    return this.regions.filter(cover => this.isEnabled(cover.id) && pointInHabitatRect(point, cover.geometry));
  }

  public protectionAt(point: WorldPoint): number {
    return Math.max(0, ...this.at(point).map(cover => cover.groundAccessibility === 'refuge' ? 1 : cover.overheadProtection));
  }

  public sight(from: WorldPoint, to: WorldPoint, eyeHeight: number): HabitatTrace {
    return this.trace(from, to, eyeHeight, 3, cover => cover.visualOcclusion);
  }

  public soundTransmission(from: WorldPoint, to: WorldPoint): number {
    return this.trace(from, to, 10, 3, cover => cover.soundDamping ?? 0).transmission;
  }

  /** Near-ground scent transport. Dense structure absorbs part of it, nothing blocks completely by default. */
  public scentTransmission(from: WorldPoint, to: WorldPoint): number {
    return this.trace(from, to, 4, 2, cover => cover.scentDamping ?? cover.visualOcclusion * 0.35).transmission;
  }

  /** Enabled areas a ground predator cannot enter. */
  public predatorSolids(): readonly WorldRect[] {
    return this.regions.flatMap(cover => cover.predatorSolid && this.isEnabled(cover.id) ? [cover.predatorSolid] : []);
  }

  /** True when the point lies inside ground a predator cannot enter (and the cover is active). */
  public predatorBlockedAt(point: WorldPoint): boolean {
    return this.regions.some(cover => cover.predatorSolid && this.isEnabled(cover.id) &&
      pointInHabitatRect(point, cover.predatorSolid));
  }

  /** Horizontal projection of the final descending flight segment. */
  public blocksFlight(from: WorldPoint, to: WorldPoint, startHeight: number, endHeight: number): boolean {
    return this.trace(from, to, startHeight, endHeight, cover =>
      cover.groundAccessibility === 'refuge' ? 1 : cover.overheadProtection
    ).transmission <= 0.2;
  }

  private trace(from: WorldPoint, to: WorldPoint, startHeight: number, endHeight: number,
    strength: (cover: HabitatCover) => number): HabitatTrace {
    const intersections: { cover: HabitatCover; t: number; amount: number }[] = [];
    for (const cover of this.regions) {
      const amount = strength(cover);
      if (amount <= 0 || !this.isEnabled(cover.id)) continue;
      const rect = cover.geometry;
      const enter = segmentRectEntry(from.x, from.y, to.x, to.y, rect);
      const reverse = segmentRectEntry(to.x, to.y, from.x, from.y, rect);
      if (enter === null || reverse === null) continue;
      const exit = 1 - reverse;
      const low = Math.min(startHeight + (endHeight - startHeight) * enter,
        startHeight + (endHeight - startHeight) * exit);
      if (low > cover.height) continue;
      const t = startHeight > endHeight
        ? Math.max(enter, (startHeight - cover.height) / (startHeight - endHeight)) : enter;
      intersections.push({ cover, t, amount });
    }
    intersections.sort((a, b) => a.t - b.t);
    return {
      transmission: intersections.reduce((value, hit) => value * (1 - hit.amount), 1),
      hits: intersections.map(({ cover, t }) =>
        ({ cover, at: { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t } }))
    };
  }
}
