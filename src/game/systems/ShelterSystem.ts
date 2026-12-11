import type { ShelterId } from '../config/gameConfig';
import type { ShelterDef } from '../config/worldData';

export interface ShelterQueryMatch {
  shelter: ShelterDef;
  distance: number;
}

export class ShelterSystem {
  private readonly shelters: readonly ShelterDef[];
  private readonly discoveredIds: Set<ShelterId>;

  constructor(shelters: readonly ShelterDef[], initiallyDiscovered: readonly ShelterId[] = []) {
    this.shelters = shelters;
    this.discoveredIds = new Set(initiallyDiscovered);
  }

  public getAllShelters(): readonly ShelterDef[] {
    return this.shelters;
  }

  public getShelterById(id: ShelterId): ShelterDef {
    const found = this.shelters.find((s) => s.id === id);
    if (found) {
      return found;
    }
    const fallback = this.shelters[0];
    if (!fallback) {
      throw new Error('ShelterSystem initialized without shelters.');
    }
    return fallback;
  }

  public markDiscovered(id: ShelterId): boolean {
    const wasNew = !this.discoveredIds.has(id);
    this.discoveredIds.add(id);
    return wasNew;
  }

  public isDiscovered(id: ShelterId): boolean {
    return this.discoveredIds.has(id);
  }

  public getDiscoveredIds(): ShelterId[] {
    return Array.from(this.discoveredIds);
  }

  public findNearestInteractable(x: number, y: number): ShelterQueryMatch | null {
    let best: ShelterQueryMatch | null = null;
    for (const shelter of this.shelters) {
      const distance = Math.hypot(shelter.x - x, shelter.y - y);
      if (distance <= shelter.interactionRadius && (!best || distance < best.distance)) {
        best = { shelter, distance };
      }
    }
    return best;
  }

  public findInRadius(x: number, y: number, radius: number): ShelterQueryMatch[] {
    const matches: ShelterQueryMatch[] = [];
    for (const shelter of this.shelters) {
      const distance = Math.hypot(shelter.x - x, shelter.y - y);
      if (distance <= radius) {
        matches.push({ shelter, distance });
      }
    }
    matches.sort((a, b) => a.distance - b.distance);
    return matches;
  }
}
