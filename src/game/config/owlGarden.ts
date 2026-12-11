import type { WorldPoint, WorldRect } from './worldData';
import type { BarrierDefinition } from '../systems/BarrierSystem';
import type { HabitatCover } from '../systems/HabitatCoverSystem';
import type { PredatorPerch, PredatorProfile } from '../systems/PredatorController';
import { createForagingTestGardenSources } from '../systems/ScentDetectionSystem';

export const OWL_GARDEN_BOUNDS: WorldRect = { x: 12, y: 14, width: 616, height: 332 };
export const OWL_GARDEN_START: WorldPoint = { x: 77, y: 177 };
export const OWL_GARDEN_GOAL: WorldRect = { x: 527, y: 142, width: 81, height: 64 };
export const OWL_PERCHES: readonly PredatorPerch[] = [
  // Low enough that the large eagle owl (≈ 90 px sitting) stays inside the view.
  { id: 'Eichenast', position: { x: 309, y: 132 }, facing: Math.PI * 0.51, height: 34 },
  { id: 'Waldrand', position: { x: 431, y: 139 }, facing: Math.PI * 0.56, height: 38 }
];
export const OWL_PROFILE: Readonly<PredatorProfile> = {
  sightRange: 180, fieldOfView: 110, hearingRange: 130, visualThreshold: 0.33, acousticThreshold: 0.10,
  soundCellSize: 24, prepareSeconds: 0.96, confirmSeconds: 0.21, lostSightSeconds: 0.24,
  perchedSeconds: 1.3, investigateSeconds: 2.25, perchChangeSeconds: 15, cooldownSeconds: 5.6,
  attackSpeed: 260, returnSpeed: 118, liftSeconds: 0.35, hitRadius: 13,
  correctionBudget: 16, correctionSpeed: 54, turnRate: 2.9
};

export const OWL_COVERS: readonly HabitatCover[] = [
  { id: 'start', label: 'Startversteck', geometry: { x: 28, y: 150, width: 85, height: 61 },
    groundAccessibility: 'refuge', height: 25, visualOcclusion: 1, overheadProtection: 1, soundDamping: 0.35 },
  { id: 'grass', label: 'Hohes Gras', geometry: { x: 157, y: 206, width: 66, height: 31 },
    groundAccessibility: 'open', height: 10, visualOcclusion: .29, overheadProtection: .1, soundDamping: .06 },
  { id: 'shrub', label: 'Dichter Strauch', geometry: { x: 318, y: 215, width: 60, height: 41 },
    groundAccessibility: 'open', height: 34, visualOcclusion: .84, overheadProtection: .9, soundDamping: .25,
    groundSolid: { x: 334, y: 218, width: 23, height: 12 } },
  { id: 'hedge', label: 'Bodennahe Hecke', geometry: { x: 105, y: 265, width: 145, height: 33 },
    groundAccessibility: 'open', height: 27, visualOcclusion: .92, overheadProtection: .91, soundDamping: .17 },
  { id: 'branches', label: 'Überhängende Äste', geometry: { x: 285, y: 257, width: 69, height: 52 },
    groundAccessibility: 'open', height: 29, visualOcclusion: .35, overheadProtection: .94, soundDamping: .10 },
  { id: 'wood', label: 'Totholz mit Hohlraum', geometry: { x: 405, y: 265, width: 62, height: 43 },
    groundAccessibility: 'refuge', height: 23, visualOcclusion: 1, overheadProtection: 1, soundDamping: .23,
    groundSolid: { x: 428, y: 266, width: 24, height: 12 } },
  { id: 'east-shrub', label: 'Brombeeren', geometry: { x: 466, y: 222, width: 37, height: 44 },
    groundAccessibility: 'open', height: 25, visualOcclusion: .82, overheadProtection: .8, soundDamping: .17 },
  { id: 'goal', label: 'Zielversteck', geometry: OWL_GARDEN_GOAL,
    groundAccessibility: 'refuge', height: 27, visualOcclusion: 1, overheadProtection: 1, soundDamping: .25 }
];
export const OWL_LEAVES: WorldRect = { x: 162, y: 268, width: 75, height: 40 };
export const OWL_FOOD = createForagingTestGardenSources().map(source => source.hideoutType === 'leaf_litter'
  ? { ...source, x: 193, y: 285, bioNote: 'Unter der Hecke findest du Nahrung und Deckung.' }
  : source.hideoutType === 'deadwood'
    ? { ...source, x: 417, y: 294, bioNote: 'Im Totholz finden kleine Tiere und Igel Schutz.' }
    : { ...source, x: 564, y: 181, bioNote: 'Am geschützten Beetrand bleibt der Boden feucht.' });

export const OWL_BARRIERS: readonly BarrierDefinition[] = [
  {
    id: 'owl-bed-edge', type: 'bed-edge', position: { x: 271, y: 290 },
    geometry: { x: 270, y: 256, width: 7, height: 74 }, axis: 'x',
    heightCm: 7, surfaceGrip: .76, slope: 64, hasIntermediateSteps: false,
    hasPassage: false, passageGeometry: null, passability: 'by-properties', riskType: 'none', interactionType: 'automatic'
  },
  {
    id: 'owl-fence', type: 'fence', position: { x: 514, y: 170 },
    geometry: { x: 510, y: 102, width: 8, height: 148 }, axis: 'x',
    heightCm: 54, surfaceGrip: .23, slope: 90, hasIntermediateSteps: false,
    hasPassage: true, passageGeometry: {
      geometry: { x: 510, y: 154, width: 8, height: 49 },
      widthCm: 13, clearanceCm: 13, sillCm: 0, surfaceGrip: .67
    },
    passability: 'blocked', riskType: 'none', interactionType: 'inspect'
  }
];
