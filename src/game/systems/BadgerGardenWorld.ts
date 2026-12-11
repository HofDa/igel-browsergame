import {
  BADGER_BARRIER_SETTINGS, BADGER_BARRIERS, BADGER_COVERS, BADGER_FOOTPRINT, BADGER_GARDEN_BOUNDS, BADGER_PROFILE,
  BADGER_ROUTE, BADGER_STEP_OVER_CM
} from '../config/badgerGarden';
import type { WorldRect } from '../config/worldData';
import { BarrierSystem } from './BarrierSystem';
import { GroundPredatorController, type GroundPredatorProfile } from './GroundPredatorController';
import { HabitatCoverSystem } from './HabitatCoverSystem';
import { PredatorNavigator } from './PredatorNavigator';

export const BADGER_GARDEN_SOLIDS: readonly WorldRect[] =
  BADGER_COVERS.flatMap(item => item.groundSolid ? [item.groundSolid] : []);

/** Low obstacles (the fallen log) the badger simply steps over; the hedgehog has to climb them. */
export const BADGER_STEP_OVER: readonly WorldRect[] = BADGER_BARRIERS
  .filter(barrier => barrier.heightCm <= BADGER_STEP_OVER_CM).map(barrier => barrier.geometry);

/** The badger's barrier view: its footprint and passage limits; the 13 cm wall gap stays closed. */
export function createBadgerNavigator(habitat: HabitatCoverSystem): PredatorNavigator {
  const barriers = new BarrierSystem(BADGER_BARRIERS.filter(barrier => barrier.heightCm > BADGER_STEP_OVER_CM),
    BADGER_FOOTPRINT, BADGER_GARDEN_BOUNDS, [...BADGER_GARDEN_SOLIDS, ...habitat.predatorSolids()], BADGER_BARRIER_SETTINGS);
  return new PredatorNavigator(barriers, BADGER_GARDEN_BOUNDS, 8);
}

export function createBadgerHedgehogBarriers(footprint: WorldRect): BarrierSystem {
  return new BarrierSystem(BADGER_BARRIERS, footprint, BADGER_GARDEN_BOUNDS, BADGER_GARDEN_SOLIDS);
}

export function createBadgerGardenWorld(profile: GroundPredatorProfile = BADGER_PROFILE) {
  const habitat = new HabitatCoverSystem(BADGER_COVERS);
  const navigator = createBadgerNavigator(habitat);
  const badger = new GroundPredatorController(habitat, navigator, BADGER_ROUTE, profile);
  return { habitat, navigator, badger };
}
