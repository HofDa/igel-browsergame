import type { WorldPoint, WorldRect } from './worldData';
import type { BarrierDefinition, BarrierFace } from '../systems/BarrierSystem';
import type { Direction4 } from './gameConfig';
import { remapLegacy } from './worldLayout';

export type ShoreSide = 'north' | 'south' | 'east' | 'west';
export type ShoreMaterial = 'silt' | 'stone' | 'tile' | 'concrete' | 'wood' | 'mud';
export interface ShoreSection {
  id: string;
  side: ShoreSide;
  geometry: WorldRect;
  material: ShoreMaterial;
  entry: BarrierFace;
  exit: BarrierFace;
  aid?: 'fixed' | 'optional';
}
export interface WaterBody {
  id: string;
  label: string;
  type: 'natural-pond' | 'stone-pond' | 'pool' | 'basin';
  geometry: WorldRect;
  riskType: 'none' | 'entrapment';
  shores: readonly ShoreSection[];
}

export const WATER_GARDEN_BOUNDS: WorldRect = { x: 12, y: 14, width: 616, height: 332 };
export const WATER_GARDEN_SPAWN: WorldPoint = { x: 63, y: 120 };
export const WATER_SPEED = 54;
export const WATER_AID_BODY = 'basin';

export const TOWARD_LAND: Readonly<Record<ShoreSide, Direction4>> = {
  north: 'up', south: 'down', east: 'right', west: 'left'
};
export const TOWARD_WATER: Readonly<Record<ShoreSide, Direction4>> = {
  north: 'down', south: 'up', east: 'left', west: 'right'
};

export interface ShorePort {
  id: string;
  side: ShoreSide;
  from: number;
  to: number;
  /** 'mud' looks like a bank and is easy to enter, but too slippery to climb out of. */
  kind: 'bank' | 'drop' | 'rough' | 'ramp' | 'optional' | 'mud';
}

export function waterBody(
  id: string, type: WaterBody['type'], label: string, geometry: WorldRect, ports: readonly ShorePort[]
): WaterBody {
  const { x, y, width, height } = geometry;
  const shores: ShoreSection[] = [];
  const sideMaterial: ShoreMaterial = type === 'pool' ? 'tile' : type === 'basin' ? 'concrete' : 'stone';
  const heightCm = type === 'pool' ? 46 : type === 'basin' ? 34 : type === 'stone-pond' ? 23 : 18;
  for (const side of ['north', 'south', 'west', 'east'] as const) {
    const horizontal = side === 'north' || side === 'south';
    const end = horizontal ? width : height;
    const segments = ports.filter(p => p.side === side).sort((a, b) => a.from - b.from);
    const wall: BarrierFace = { heightCm, surfaceGrip: type === 'natural-pond' ? 0.41 : 0.12, slope: 90 };
    const blockedEntry = { ...wall, exitAllowed: false };
    const bank: BarrierFace = { heightCm: 3, surfaceGrip: 0.74, slope: 15 };
    const ramp: BarrierFace = { heightCm, surfaceGrip: 0.93, slope: 20 };
    const rough: BarrierFace = { heightCm: 9, surfaceGrip: 0.84, slope: 58 };
    const mud: BarrierFace = { heightCm: 9, surfaceGrip: 0.25, slope: 50 };
    const make = (from: number, to: number, port?: ShorePort): void => {
      if (to <= from) return;
      const thickness = 4;
      // The two horizontal runs cap the ends of the side fixtures.
      const extraStart = horizontal && from === 0 ? thickness : 0;
      const extraEnd = horizontal && to === end ? thickness : 0;
      const rect = horizontal
        ? { x: x + from - extraStart, y: side === 'north' ? y - thickness : y + height,
          width: to - from + extraStart + extraEnd, height: thickness }
        : { x: side === 'west' ? x - thickness : x + width, y: y + from, width: thickness, height: to - from };
      const profile = port?.kind === 'bank' ? bank : port?.kind === 'rough' ? rough : port?.kind === 'ramp' ? ramp
        : port?.kind === 'mud' ? mud : wall;
      const entry = port?.kind === 'drop' ? { heightCm: 4, surfaceGrip: 0.3, slope: 66 }
        : port?.kind === 'mud' ? bank : profile === wall ? blockedEntry : profile;
      const material = port?.kind === 'bank' ? 'silt' : port?.kind === 'ramp' ? 'wood' : port?.kind === 'mud' ? 'mud' : sideMaterial;
      const aid = port?.kind === 'optional' ? 'optional' : port?.kind === 'ramp' ? 'fixed' : undefined;
      shores.push({ id: port?.id ?? `${id}-${side}-${from}`, side, geometry: rect, material, entry, exit: profile, aid });
    };
    let from = 0;
    for (const port of segments) {
      make(from, port.from);
      make(port.from, port.to, port);
      from = port.to;
    }
    make(from, end);
  }
  return { id, type, label, geometry, riskType: type === 'natural-pond' ? 'none' : 'entrapment', shores };
}

// Offsetting the two banks makes the player read the far shoreline instead of swimming straight across.
export const LEGACY_GARDEN_POND = waterBody('garden_pond', 'stone-pond', 'Der Seerosenteich',
  { x: 2976, y: 544, width: 192, height: 320 }, [
    { id: 'pond-entry', side: 'west', from: 148, to: 224, kind: 'bank' },
    { id: 'pond-exit', side: 'east', from: 40, to: 104, kind: 'bank' }
  ]);

// Garden 2 (Stage 1) Waal-fed vineyard pond: wide horizontal swimming challenge with a wooden exit ramp.
export const LEGACY_TERRACE_POND = waterBody('terrace_pond', 'stone-pond', 'Der Weinbergteich',
  { x: 1952, y: 476, width: 304, height: 140 }, [
    { id: 'terrace-pond-west', side: 'west', from: 22, to: 82, kind: 'bank' },
    { id: 'terrace-pond-south', side: 'south', from: 32, to: 96, kind: 'bank' },
    { id: 'terrace-pond-ramp', side: 'east', from: 34, to: 96, kind: 'ramp' }
  ]);

/** In world coordinates, after the journey stretches (worldLayout.ts). */
export const GARDEN_POND = remapLegacy(LEGACY_GARDEN_POND);
export const TERRACE_POND = remapLegacy(LEGACY_TERRACE_POND);

export const WATER_BODIES: readonly WaterBody[] = [
  waterBody('natural', 'natural-pond', 'Naturnaher Teich', { x: 131, y: 76, width: 140, height: 84 }, [
    { id: 'natural-west', side: 'west', from: 23, to: 69, kind: 'bank' },
    { id: 'natural-east', side: 'east', from: 22, to: 69, kind: 'bank' },
    { id: 'natural-north', side: 'north', from: 42, to: 103, kind: 'bank' },
    { id: 'natural-south', side: 'south', from: 41, to: 102, kind: 'bank' }
  ]),
  waterBody('stone', 'stone-pond', 'Teich mit Steilrand', { x: 375, y: 76, width: 155, height: 84 }, [
    { id: 'stone-drop', side: 'west', from: 23, to: 65, kind: 'drop' },
    { id: 'stone-bank', side: 'east', from: 23, to: 67, kind: 'bank' },
    { id: 'stone-ledge', side: 'south', from: 53, to: 109, kind: 'rough' }
  ]),
  waterBody('pool', 'pool', 'Glatter Pool', { x: 106, y: 231, width: 166, height: 75 }, [
    { id: 'pool-drop', side: 'north', from: 52, to: 117, kind: 'drop' },
    { id: 'pool-ramp', side: 'east', from: 23, to: 63, kind: 'ramp' }
  ]),
  waterBody('basin', 'basin', 'Becken mit Ausstiegshilfe', { x: 375, y: 228, width: 155, height: 81 }, [
    { id: 'basin-drop', side: 'north', from: 53, to: 111, kind: 'drop' },
    { id: 'basin-aid', side: 'west', from: 20, to: 62, kind: 'optional' },
    { id: 'basin-ramp', side: 'east', from: 21, to: 66, kind: 'ramp' }
  ])
];

export function shoreBarrier(shore: ShoreSection, aidEnabled: boolean): BarrierDefinition {
  const { x, y, width, height } = shore.geometry;
  const ramp = shore.aid === 'optional' && aidEnabled
    ? { heightCm: shore.exit.heightCm, surfaceGrip: 0.93, slope: 20 } : null;
  const exit = ramp ?? shore.exit;
  const entry = ramp ?? shore.entry;
  return {
    id: shore.id, type: 'shore', position: { x: x + width / 2, y: y + height / 2 }, geometry: shore.geometry,
    axis: shore.side === 'east' || shore.side === 'west' ? 'x' : 'y',
    heightCm: exit.heightCm ?? 0, surfaceGrip: exit.surfaceGrip ?? 0, slope: exit.slope ?? 90,
    hasIntermediateSteps: false, hasPassage: false, passageGeometry: null,
    passability: 'by-properties', riskType: 'none', interactionType: 'interact',
    faces: { [TOWARD_LAND[shore.side]]: exit, [TOWARD_WATER[shore.side]]: entry }
  };
}
