import type Phaser from 'phaser';
import { makeBarrier } from '../config/worldData';
import { waterBody, type WaterBody } from '../config/waterGarden';
import { BarrierSystem } from '../systems/BarrierSystem';
import {
  BEUTEZUG_WORLD_KEY,
  CUSTOM_WORLD_KEY,
  GroundPaint,
  lakePorts,
  loadWorldData,
  readWorld,
  surfaces,
  walls,
  type GroundPaintWorldBounds,
  type Lake,
  type LakePort,
  type Landscape,
  type Surface,
  type Wall
} from './GroundPaint';

export {
  BEUTEZUG_WORLD_KEY,
  CUSTOM_WORLD_KEY,
  GroundPaint,
  lakePorts,
  loadWorldData,
  readWorld,
  surfaces,
  walls,
  type GroundPaintWorldBounds,
  type Lake,
  type LakePort,
  type Landscape,
  type Surface,
  type Wall
};

export const grips = { rough: ['rau', .88], moss: ['moosig', .7], smooth: ['glatt', .25] } as const;
export type Grip = keyof typeof grips;
export const climbable = (type: Wall['type']) => type === 'step' || type === 'dry-stone';
export function gripName(grip: number) {
  return (Object.values(grips).reduce((a, b) => Math.abs(b[1] - grip) < Math.abs(a[1] - grip) ? b : a))[0];
}

export const portId = (lake: Lake, i: number) => lake.id + '-' + i;

export function lakeBody(lake: Lake): WaterBody {
  return waterBody(
    lake.id,
    'stone-pond',
    lake.name || 'Teich',
    { x: lake.x, y: lake.y, width: lake.w, height: lake.h },
    lake.ports.map((port, i) => ({ id: portId(lake, i), side: port.side, from: port.from, to: port.to, kind: port.kind }))
  );
}

export function barrier(w: Wall, index: number) {
  const vertical = !!w.dy;
  const step = w.type === 'step', hedge = w.type === 'hedge', climb = climbable(w.type);
  const heightCm = w.heightCm ?? (step ? 12 : hedge ? 120 : 60);
  const geometry = {
    x: w.x - (vertical ? 5 : 0), y: w.y - (vertical ? 0 : 5),
    width: w.dx || 10, height: w.dy || 10
  };
  return makeBarrier('placed-' + index, geometry, {
    type: w.type === 'gate' ? 'fence' : w.type, label: walls[w.type], axis: vertical ? 'x' : 'y',
    heightCm, surfaceGrip: w.grip ?? (step ? .88 : hedge ? .2 : .3),
    slope: step ? 58 : w.type === 'dry-stone' ? 80 : 90,
    interactionType: climb ? (heightCm <= 10 ? 'automatic' : 'interact') : 'inspect',
    passability: climb ? 'by-properties' : 'blocked'
  });
}

const judge = new BarrierSystem([], { x: -9, y: -6, width: 18, height: 12 }, { x: 0, y: 0, width: 1e7, height: 1e7 });

/** How the young hedgehog gets over a placed barrier, for editor labels. */
export function climbVerdict(w: Wall) {
  const b = barrier(w, 0);
  const a = judge.assess(b, b.axis === 'x' ? 'right' : 'down');
  if (a.passability === 'free') return '→ begehbar';
  if (a.passability === 'climb') return a.interaction === 'automatic' ? '✓ steigt drüber' : '✓ kletterbar [F]';
  return a.reason === 'grip' ? '✗ zu glatt' : '✗ zu hoch';
}

/** Moss and wet sheen on climbable walls with their own grip. Returns the drawn objects. */
export function decorateWalls(scene: Phaser.Scene, all: Wall[]) {
  const out: Phaser.GameObjects.Graphics[] = [];
  for (const w of all) {
    if (!climbable(w.type) || w.grip === undefined || w.grip >= .8) continue;
    const r = barrier(w, 0).geometry;
    const g = scene.add.graphics().setDepth(r.y + r.height + .5);
    const rise = w.type === 'step' ? 5 : (w.heightCm ?? 60) >= 18 ? 11 : 7;
    const len = Math.max(r.width, r.height);
    for (let i = 2; i < len - 2; i += 5) {
      const [x, y] = w.dy ? [r.x + 1 + (i * 7) % 7, r.y + i] : [r.x + i, r.y - rise + (i * 3) % 5];
      if (w.grip >= .5) g.fillStyle(i % 3 ? 0x5d8a3a : 0x86b04a).fillRect(x, y, 3, 2);
      else g.fillStyle(0xbfe6f0, .55).fillRect(x, y, 3, 1);
    }
    out.push(g);
  }
  return out;
}
