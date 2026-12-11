import type { FoodSpawnDef } from '../config/worldData';

export interface FoodQueryMatch {
  spawn: FoodSpawnDef;
  distance: number;
}

export class FoodSystem {
  private readonly spawns: readonly FoodSpawnDef[];
  private readonly collectedIds: Set<string>;

  constructor(spawns: readonly FoodSpawnDef[], initiallyCollectedIds: readonly string[] = []) {
    this.spawns = spawns;
    this.collectedIds = new Set(initiallyCollectedIds);
  }

  public isCollected(foodId: string): boolean {
    return this.collectedIds.has(foodId);
  }

  public getCollectedIds(): string[] {
    return Array.from(this.collectedIds);
  }

  public getActiveSpawns(): FoodSpawnDef[] {
    return this.spawns.filter((spawn) => !this.collectedIds.has(spawn.id));
  }

  public getAllSpawns(): readonly FoodSpawnDef[] {
    return this.spawns;
  }

  public collect(foodId: string): FoodSpawnDef | null {
    if (this.collectedIds.has(foodId)) {
      return null;
    }
    const spawn = this.spawns.find((item) => item.id === foodId);
    if (!spawn) {
      return null;
    }
    this.collectedIds.add(foodId);
    return spawn;
  }

  public findNearestInteractable(x: number, y: number, maxRadius: number): FoodQueryMatch | null {
    let best: FoodQueryMatch | null = null;
    for (const spawn of this.spawns) {
      if (this.collectedIds.has(spawn.id)) continue;
      const distance = Math.hypot(spawn.x - x, spawn.y - y);
      if (distance <= maxRadius && (!best || distance < best.distance)) {
        best = { spawn, distance };
      }
    }
    return best;
  }

  public findInSniffRadius(x: number, y: number, radius: number): FoodQueryMatch[] {
    const matches: FoodQueryMatch[] = [];
    for (const spawn of this.spawns) {
      if (this.collectedIds.has(spawn.id)) continue;
      const distance = Math.hypot(spawn.x - x, spawn.y - y);
      if (distance <= radius) {
        matches.push({ spawn, distance });
      }
    }
    matches.sort((a, b) => a.distance - b.distance);
    return matches;
  }

  public resetForNewNight(): void {
    this.collectedIds.clear();
  }
}
