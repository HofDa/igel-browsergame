import {
  FOX_BARRIER_SETTINGS, FOX_BARRIERS, FOX_COVERS, FOX_FOOTPRINT, FOX_GARDEN_BOUNDS, FOX_JUMP_HEIGHT_CM, FOX_PROFILE,
  FOX_ROUTE
} from '../config/foxGarden';
import type { WorldRect } from '../config/worldData';
import { BarrierSystem } from './BarrierSystem';
import { GroundPredatorController, type GroundPredatorProfile } from './GroundPredatorController';
import { HabitatCoverSystem } from './HabitatCoverSystem';
import { PredatorNavigator } from './PredatorNavigator';

/** Ground solids of the fox garden that block every animal (logs, trunks). */
export const FOX_GARDEN_SOLIDS: readonly WorldRect[] = FOX_COVERS.flatMap(item => item.groundSolid ? [item.groundSolid] : []);

/** Low walls the fox jumps; the hedgehog cannot climb them. */
export const FOX_JUMP_WALLS: readonly WorldRect[] = FOX_BARRIERS
  .filter(barrier => barrier.heightCm <= FOX_JUMP_HEIGHT_CM).map(barrier => barrier.geometry);

/**
 * The fox's own barrier view: its footprint, its passage limits (the 13 cm hedgehog gap stays
 * closed), the predator-only cores of hedge, shrubs and deadwood, and no low walls.
 */
export function createFoxNavigator(habitat: HabitatCoverSystem): PredatorNavigator {
  const barriers = new BarrierSystem(FOX_BARRIERS.filter(barrier => barrier.heightCm > FOX_JUMP_HEIGHT_CM),
    FOX_FOOTPRINT, FOX_GARDEN_BOUNDS, [...FOX_GARDEN_SOLIDS, ...habitat.predatorSolids()], FOX_BARRIER_SETTINGS);
  return new PredatorNavigator(barriers, FOX_GARDEN_BOUNDS, 8);
}

export function createHedgehogBarriers(footprint: WorldRect): BarrierSystem {
  return new BarrierSystem(FOX_BARRIERS, footprint, FOX_GARDEN_BOUNDS, FOX_GARDEN_SOLIDS);
}

export function createFoxGardenWorld(profile: GroundPredatorProfile = FOX_PROFILE) {
  const habitat = new HabitatCoverSystem(FOX_COVERS);
  const navigator = createFoxNavigator(habitat);
  const fox = new GroundPredatorController(habitat, navigator, FOX_ROUTE, profile);
  return { habitat, navigator, fox };
}
