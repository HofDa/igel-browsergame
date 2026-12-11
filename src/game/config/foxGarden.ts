import type { WorldPoint, WorldRect } from './worldData';
import type { BarrierDefinition, BarrierSettings } from '../systems/BarrierSystem';
import type { HabitatCover } from '../systems/HabitatCoverSystem';
import type { GroundPredatorProfile, GroundPredatorRoute } from '../systems/GroundPredatorController';
import { createForagingTestGardenSources } from '../systems/ScentDetectionSystem';

/**
 * v8.1 · Der Fuchs im Garten. A covered route runs from the start shelter along the western
 * hedge and under the northern hedge to the hedgehog gap in the fence. The direct route crosses
 * the open lawn the fox patrols. The low wall stops the hedgehog but not the fox.
 */
export const FOX_GARDEN_BOUNDS: WorldRect = { x: 12, y: 14, width: 616, height: 332 };
export const FOX_GARDEN_START: WorldPoint = { x: 62, y: 232 };
export const FOX_GARDEN_GOAL: WorldRect = { x: 540, y: 36, width: 74, height: 62 };

export const FOX_HEDGE: WorldRect = { x: 112, y: 38, width: 360, height: 44 };
export const FOX_WEST_HEDGE: WorldRect = { x: 22, y: 70, width: 50, height: 132 };
export const FOX_LEAVES: WorldRect = { x: 198, y: 268, width: 74, height: 42 };
export const FOX_PATH_Y = 298;

export const FOX_COVERS: readonly HabitatCover[] = [
  { id: 'start', label: 'Startversteck', geometry: { x: 24, y: 204, width: 78, height: 56 },
    groundAccessibility: 'refuge', height: 26, visualOcclusion: 1, overheadProtection: 1, soundDamping: .35,
    scentDamping: .6, predatorSolid: { x: 30, y: 214, width: 62, height: 40 } },
  { id: 'west-hedge', label: 'Heckenrand West', geometry: FOX_WEST_HEDGE,
    groundAccessibility: 'open', height: 30, visualOcclusion: .92, overheadProtection: .9, soundDamping: .2,
    scentDamping: .45, predatorSolid: { x: 28, y: 76, width: 34, height: 124 } },
  { id: 'hedge', label: 'Dichte Hecke', geometry: FOX_HEDGE,
    groundAccessibility: 'open', height: 30, visualOcclusion: .93, overheadProtection: .9, soundDamping: .2,
    scentDamping: .45, predatorSolid: { x: 116, y: 44, width: 352, height: 26 } },
  { id: 'shrub-west', label: 'Gebüsch am Rasen', geometry: { x: 150, y: 150, width: 48, height: 38 },
    groundAccessibility: 'open', height: 26, visualOcclusion: .86, overheadProtection: .8, soundDamping: .15,
    scentDamping: .35, predatorSolid: { x: 158, y: 158, width: 32, height: 22 } },
  { id: 'shrub-east', label: 'Gebüsch am Weg', geometry: { x: 404, y: 232, width: 50, height: 38 },
    groundAccessibility: 'open', height: 26, visualOcclusion: .86, overheadProtection: .8, soundDamping: .15,
    scentDamping: .35, predatorSolid: { x: 412, y: 240, width: 34, height: 22 } },
  { id: 'leaves', label: 'Laubhaufen', geometry: FOX_LEAVES,
    groundAccessibility: 'open', height: 12, visualOcclusion: .55, overheadProtection: .4, soundDamping: .05,
    scentDamping: .25 },
  { id: 'wood', label: 'Totholz mit Hohlraum', geometry: { x: 328, y: 186, width: 68, height: 44 },
    groundAccessibility: 'refuge', height: 22, visualOcclusion: 1, overheadProtection: 1, soundDamping: .25,
    scentDamping: .5, groundSolid: { x: 330, y: 190, width: 64, height: 9 },
    predatorSolid: { x: 336, y: 199, width: 52, height: 24 } },
  { id: 'wall', label: 'Niedrige Mauer', geometry: { x: 494, y: 222, width: 20, height: 124 },
    groundAccessibility: 'open', height: 14, visualOcclusion: 1, overheadProtection: 0, soundDamping: .25,
    scentDamping: .3 },
  { id: 'goal', label: 'Zielversteck', geometry: FOX_GARDEN_GOAL,
    groundAccessibility: 'refuge', height: 27, visualOcclusion: 1, overheadProtection: 1, soundDamping: .25,
    scentDamping: .6, predatorSolid: { x: 546, y: 44, width: 62, height: 48 } }
];

export const FOX_FOOD = createForagingTestGardenSources().map(source => source.hideoutType === 'leaf_litter'
  ? { ...source, x: 236, y: 292, bioNote: 'Im Laubhaufen raschelt jeder Schritt. Ein Fuchs hört das.' }
  : source.hideoutType === 'deadwood'
    ? { ...source, x: 362, y: 214, bioNote: 'In den Hohlraum unter dem Totholz passt ein Igel, aber kein Fuchs.' }
    : { ...source, x: 300, y: 94, bioNote: 'Am Heckenrand bleibt der Boden feucht. Die Hecke bietet einen Rückzugsort.' });

export const FOX_BARRIERS: readonly BarrierDefinition[] = [
  {
    id: 'fox-fence', type: 'fence', position: { x: 504, y: 118 },
    geometry: { x: 500, y: 14, width: 8, height: 208 }, axis: 'x',
    heightCm: 110, surfaceGrip: .2, slope: 90, hasIntermediateSteps: false,
    hasPassage: true, passageGeometry: {
      geometry: { x: 500, y: 50, width: 8, height: 30 },
      widthCm: 13, clearanceCm: 13, sillCm: 0, surfaceGrip: .7
    },
    passability: 'blocked', riskType: 'none', interactionType: 'inspect'
  },
  {
    id: 'fox-wall', type: 'dry-stone', position: { x: 504, y: 284 },
    geometry: { x: 500, y: 222, width: 8, height: 124 }, axis: 'x',
    heightCm: 32, surfaceGrip: .5, slope: 88, hasIntermediateSteps: false,
    hasPassage: false, passageGeometry: null, passability: 'by-properties', riskType: 'none', interactionType: 'inspect'
  }
];

/** Ground settings of an adult fox: an opening must be wider than about 20 cm, walls up to 60 cm are jumped. */
export const FOX_BARRIER_SETTINGS: Partial<BarrierSettings> = {
  walkHeightCm: 12, stepHeightCm: 30, climbHeightCm: 60, passageWidthCm: 20, passageClearanceCm: 25
};
export const FOX_JUMP_HEIGHT_CM = 60;
/** Ground contact rectangle of the fox around its anchor (body between the paws). */
export const FOX_FOOTPRINT: WorldRect = { x: -20, y: -9, width: 40, height: 18 };

export const FOX_ROUTE: GroundPredatorRoute = {
  nodes: [
    { x: 132, y: 100 }, { x: 300, y: 102 }, { x: 466, y: 104 }, { x: 474, y: 196 }, { x: 452, y: 302 },
    { x: 300, y: 304 }, { x: 140, y: 300 }, { x: 102, y: 150 }, { x: 268, y: 196 }, { x: 566, y: 292 }
  ],
  links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [1, 8], [8, 5], [3, 8], [4, 9]],
  rest: { x: 452, y: 302 },
  start: { x: 380, y: 304 },
  startHeading: Math.PI,
  seed: 0x5f0c81
};

export const FOX_PROFILE: Readonly<GroundPredatorProfile> = {
  sightRange: 140, fieldOfView: 120, hearingRange: 120, visualThreshold: 0.3, acousticThreshold: 0.14,
  soundCellSize: 32, smellRange: 64, olfactoryThreshold: 0.2, scentCellSize: 24, eyeHeight: 16,
  roamSpeed: 55, walkSpeed: 85, approachSpeed: 65, chaseSpeed: 165, attackSpeed: 190,
  acceleration: 260, deceleration: 340, turnRate: 4.2,
  confirmSeconds: 0.18, alertSeconds: 0.75, lostSightSeconds: 0.9, investigateSeconds: 4.5, searchSeconds: 3,
  sniffSeconds: 2.2, listenSeconds: 1.6, idleSeconds: 2.4, restSeconds: 9, restChance: 0.35,
  chaseTriggerDistance: 95, fleeSpeed: 70, chaseMaxSeconds: 3.4, chaseMaxDistance: 280,
  attackRange: 39, attackSeconds: 0.42, hitRadius: 12, snoutReach: 26, cooldownSeconds: 7, scentLocateDistance: 26,
  inspectDistance: 27, replanSeconds: 0.25
};

/** Fixed QA placement points for the fox. */
export const FOX_QA_POINTS: readonly { id: string; label: string; point: WorldPoint }[] = [
  { id: 'lawn', label: 'Rasenmitte', point: { x: 280, y: 160 } },
  { id: 'hedge', label: 'Heckenrand', point: { x: 300, y: 102 } },
  { id: 'path', label: 'Gartenweg', point: { x: 300, y: 304 } },
  { id: 'wood', label: 'Am Totholz', point: { x: 362, y: 246 } },
  { id: 'east', label: 'Hinter der Mauer', point: { x: 566, y: 292 } }
];
