import type { WorldPoint, WorldRect } from './worldData';
import type { BarrierDefinition } from '../systems/BarrierSystem';

export const BARRIER_GARDEN_BOUNDS: WorldRect = { x: 12, y: 14, width: 616, height: 332 };
export const BARRIER_GARDEN_SPAWN: WorldPoint = { x: 68, y: 296 };

export interface GardenBarrier extends BarrierDefinition {
  station: number;
  label: string;
  sign: WorldPoint | null;
  successHint?: string;
  blockedHint?: string;
}

function barrier(
  id: string, geometry: WorldRect,
  properties: Omit<GardenBarrier, 'id' | 'geometry' | 'position' | 'hasPassage' | 'passageGeometry' |
    'hasIntermediateSteps' | 'riskType' | 'passability'> &
    Partial<Pick<GardenBarrier, 'hasPassage' | 'passageGeometry' | 'hasIntermediateSteps' | 'riskType' | 'passability'>>
): GardenBarrier {
  return {
    id, geometry, position: { x: geometry.x + geometry.width / 2, y: geometry.y + geometry.height / 2 },
    hasPassage: false, passageGeometry: null, hasIntermediateSteps: false,
    riskType: 'none', passability: 'by-properties', ...properties
  };
}

export const GARDEN_BARRIERS: readonly GardenBarrier[] = [
  barrier('bed-edge', { x: 145, y: 260, width: 8, height: 74 }, {
    station: 1, label: 'Beetrand', sign: { x: 131, y: 253 },
    type: 'bed-edge', axis: 'x', heightCm: 4, surfaceGrip: 0.76, slope: 72, interactionType: 'automatic',
    successHint: 'Über den niedrigen Beetrand kommt der Jungigel leicht hinweg.'
  }),
  barrier('garden-step', { x: 224, y: 281, width: 124, height: 9 }, {
    station: 2, label: 'Gartenstufe', sign: { x: 285, y: 310 },
    type: 'step', axis: 'y', heightCm: 11, surfaceGrip: 0.78, slope: 60, interactionType: 'interact',
    faces: { down: { heightCm: 8 } },
    successHint: 'Auf der rauen Stufe finden die Vorderpfoten Halt.'
  }),
  barrier('concrete-wall', { x: 12, y: 225, width: 511, height: 10 }, {
    station: 3, label: 'Betonmauer', sign: { x: 455, y: 249 },
    type: 'concrete', axis: 'y', heightCm: 28, surfaceGrip: 0.08, slope: 90, interactionType: 'inspect',
    blockedHint: 'Die Mauer ist zu hoch und zu glatt. Rechts führt ein Weg um sie herum.'
  }),
  barrier('dry-step-low', { x: 438, y: 120, width: 8, height: 108 }, {
    station: 4, label: 'Erster Steintritt', sign: null,
    type: 'dry-stone', axis: 'x', heightCm: 8, surfaceGrip: 0.87, slope: 66, interactionType: 'automatic',
    hasIntermediateSteps: true, stepRouteId: 'dry-stone-terrace', faces: { right: { heightCm: 5 } }
  }),
  barrier('dry-step-high', { x: 398, y: 120, width: 10, height: 108 }, {
    station: 4, label: 'Steinstufen', sign: { x: 421, y: 194 },
    type: 'dry-stone', axis: 'x', heightCm: 12, surfaceGrip: 0.88, slope: 76, interactionType: 'interact',
    hasIntermediateSteps: true, stepRouteId: 'dry-stone-terrace', faces: { right: { heightCm: 9 } },
    successHint: 'Zwei kleine Tritte machen die raue Mauer überwindbar.'
  }),
  barrier('garden-fence', { x: 12, y: 116, width: 616, height: 8 }, {
    station: 5, label: 'Gartenzaun', sign: { x: 207, y: 152 },
    type: 'fence', axis: 'y', heightCm: 62, surfaceGrip: 0.42, slope: 90, interactionType: 'inspect',
    passability: 'blocked', hasPassage: true,
    passageGeometry: { geometry: { x: 276, y: 116, width: 44, height: 8 },
      widthCm: 13, clearanceCm: 13, sillCm: 0, surfaceGrip: 0.68 },
    blockedHint: 'Die Bretter versperren den Weg. Folge dem Zaun bis zur Öffnung am Boden.',
    successHint: 'Schon eine kleine Öffnung im Zaun verbindet zwei Gärten für Igel.'
  }),
  barrier('window-well', { x: 474, y: 38, width: 85, height: 42 }, {
    station: 6, label: 'Lichtschacht', sign: { x: 517, y: 84 },
    type: 'window-well', axis: 'y', heightCm: 58, surfaceGrip: 0.04, slope: 90, interactionType: 'inspect',
    riskType: 'entrapment',
    blockedHint: 'Aus einem tiefen Lichtschacht kommen Igel kaum heraus. Hier sichert ein Gitter den Schacht.'
  })
];
