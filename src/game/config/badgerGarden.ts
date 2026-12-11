import type { WorldPoint, WorldRect } from './worldData';
import type { BarrierDefinition, BarrierSettings } from '../systems/BarrierSystem';
import type { HabitatCover } from '../systems/HabitatCoverSystem';
import type { GroundPredatorProfile, GroundPredatorRoute } from '../systems/GroundPredatorController';
import { createForagingTestGardenSources } from '../systems/ScentDetectionSystem';

/**
 * v8.2 · Der Dachs am Gehölzrand. The badger leaves its sett on the woodland edge (north-west),
 * follows the edge and crosses the lawn, where it digs. The direct route to the lawn food
 * crosses that route. The protected route runs along the south behind a hedge that blocks
 * sight but not the badger, past leaf litter and a deadwood cavity only the hedgehog fits
 * into, to a 13 cm gap in the dry stone wall in front of the shelter.
 */
export const BADGER_GARDEN_BOUNDS: WorldRect = { x: 12, y: 14, width: 616, height: 332 };
export const BADGER_GARDEN_START: WorldPoint = { x: 58, y: 300 };
export const BADGER_GARDEN_GOAL: WorldRect = { x: 548, y: 262, width: 70, height: 66 };
export const BADGER_HEDGE: WorldRect = { x: 118, y: 220, width: 300, height: 34 };
export const BADGER_LEAVES: WorldRect = { x: 196, y: 272, width: 82, height: 40 };
export const BADGER_WOODLAND: WorldRect = { x: 12, y: 14, width: 616, height: 44 };

export const BADGER_COVERS: readonly HabitatCover[] = [
  { id: 'start', label: 'Startversteck', geometry: { x: 22, y: 266, width: 78, height: 60 },
    groundAccessibility: 'refuge', height: 26, visualOcclusion: 1, overheadProtection: 1, soundDamping: .35,
    scentDamping: .6, predatorSolid: { x: 28, y: 276, width: 64, height: 44 } },
  { id: 'hedge', label: 'Dichte Hecke (nur Sichtschutz)', geometry: BADGER_HEDGE,
    groundAccessibility: 'open', height: 30, visualOcclusion: .92, overheadProtection: .85, soundDamping: .2,
    scentDamping: .45 },
  { id: 'leaves', label: 'Laubstreu', geometry: BADGER_LEAVES,
    groundAccessibility: 'open', height: 12, visualOcclusion: .5, overheadProtection: .3, soundDamping: .05,
    scentDamping: .2 },
  { id: 'wood', label: 'Totholzhaufen mit Hohlraum', geometry: { x: 326, y: 268, width: 70, height: 48 },
    groundAccessibility: 'refuge', height: 22, visualOcclusion: 1, overheadProtection: 1, soundDamping: .25,
    scentDamping: .5, groundSolid: { x: 328, y: 270, width: 66, height: 9 },
    predatorSolid: { x: 334, y: 279, width: 54, height: 30 } },
  { id: 'brush', label: 'Brombeergestrüpp', geometry: { x: 150, y: 120, width: 46, height: 36 },
    groundAccessibility: 'open', height: 26, visualOcclusion: .85, overheadProtection: .8, soundDamping: .15,
    scentDamping: .35, predatorSolid: { x: 158, y: 128, width: 30, height: 20 } },
  { id: 'wall', label: 'Trockenmauer', geometry: { x: 518, y: 150, width: 16, height: 196 },
    groundAccessibility: 'open', height: 16, visualOcclusion: 1, overheadProtection: 0, soundDamping: .3,
    scentDamping: .35 },
  { id: 'goal', label: 'Unterschlupf', geometry: BADGER_GARDEN_GOAL,
    groundAccessibility: 'refuge', height: 27, visualOcclusion: 1, overheadProtection: 1, soundDamping: .25,
    scentDamping: .6, predatorSolid: { x: 554, y: 270, width: 58, height: 52 } }
];

export const BADGER_FOOD = createForagingTestGardenSources().map(source => source.hideoutType === 'leaf_litter'
  ? { ...source, x: 238, y: 294, bioNote: 'In der Laubstreu findest du Käferlarven. Jeder Schritt raschelt laut.' }
  : source.hideoutType === 'deadwood'
    ? { ...source, x: 362, y: 296, bioNote: 'Der Hohlraum unter dem Totholz ist zu eng für einen Dachs.' }
    : { ...source, x: 300, y: 150, bioNote: 'Auf dem Rasen sucht auch der Dachs nach Regenwürmern.' });

export const BADGER_BARRIERS: readonly BarrierDefinition[] = [
  {
    id: 'badger-wall', type: 'dry-stone', position: { x: 526, y: 248 },
    geometry: { x: 522, y: 150, width: 8, height: 196 }, axis: 'x',
    heightCm: 45, surfaceGrip: .5, slope: 88, hasIntermediateSteps: false,
    hasPassage: true, passageGeometry: {
      geometry: { x: 522, y: 266, width: 8, height: 30 },
      widthCm: 13, clearanceCm: 13, sillCm: 0, surfaceGrip: .6
    },
    passability: 'blocked', riskType: 'none', interactionType: 'inspect'
  },
  {
    id: 'badger-log', type: 'step', position: { x: 300, y: 196 },
    geometry: { x: 268, y: 193, width: 64, height: 7 }, axis: 'y',
    heightCm: 13, surfaceGrip: .7, slope: 80, hasIntermediateSteps: false,
    hasPassage: false, passageGeometry: null, passability: 'by-properties', riskType: 'none', interactionType: 'interact'
  }
];

/** Adult badger: openings under about 18 cm are too narrow; it steps over obstacles up to 20 cm. */
export const BADGER_BARRIER_SETTINGS: Partial<BarrierSettings> = {
  walkHeightCm: 15, stepHeightCm: 22, climbHeightCm: 30, passageWidthCm: 18, passageClearanceCm: 16
};
export const BADGER_STEP_OVER_CM = 20;
export const BADGER_FOOTPRINT: WorldRect = { x: -24, y: -13, width: 48, height: 26 };

export const BADGER_ROUTE: GroundPredatorRoute = {
  nodes: [
    { x: 86, y: 76 }, { x: 214, y: 84 }, { x: 384, y: 86 }, { x: 488, y: 120 }, { x: 300, y: 162 },
    { x: 196, y: 196 }, { x: 452, y: 196 }, { x: 572, y: 108 }, { x: 586, y: 226 }
  ],
  links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [3, 6], [6, 4], [3, 7], [7, 8]],
  rest: { x: 86, y: 76 },
  digNodes: [4, 6],
  start: { x: 214, y: 84 },
  startHeading: 0,
  seed: 0xbad6e2
};

export const BADGER_PROFILE: Readonly<GroundPredatorProfile> = {
  sightRange: 75, fieldOfView: 140, hearingRange: 100, visualThreshold: 0.32, acousticThreshold: 0.14,
  soundCellSize: 28, smellRange: 110, olfactoryThreshold: 0.05, scentCellSize: 28, eyeHeight: 10,
  roamSpeed: 45, walkSpeed: 65, approachSpeed: 85, chaseSpeed: 125, attackSpeed: 150,
  acceleration: 200, deceleration: 280, turnRate: 3.2,
  confirmSeconds: 0.25, alertSeconds: 0.9, lostSightSeconds: 1.2, investigateSeconds: 5.5, searchSeconds: 4,
  sniffSeconds: 2.6, listenSeconds: 1.4, idleSeconds: 2.2, restSeconds: 10, restChance: 0.3,
  chaseTriggerDistance: 70, fleeSpeed: 70, chaseMaxSeconds: 3, chaseMaxDistance: 220,
  attackRange: 46, attackSeconds: 0.5, hitRadius: 14, snoutReach: 35, cooldownSeconds: 8, scentLocateDistance: 40,
  inspectDistance: 27, replanSeconds: 0.3, digSeconds: 3.4, digChance: 0.85, curlProtects: false
};

export const BADGER_QA_POINTS: readonly { id: string; label: string; point: WorldPoint }[] = [
  { id: 'lawn', label: 'Rasenmitte', point: { x: 300, y: 162 } },
  { id: 'sett', label: 'Am Bau', point: { x: 86, y: 76 } },
  { id: 'hedge', label: 'Hinter der Hecke', point: { x: 300, y: 300 } },
  { id: 'wall', label: 'An der Mauerlücke', point: { x: 494, y: 282 } },
  { id: 'east', label: 'Hinter der Mauer', point: { x: 586, y: 226 } }
];
