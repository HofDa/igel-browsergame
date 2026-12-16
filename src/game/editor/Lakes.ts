import type Phaser from 'phaser';
import type { WorldPoint } from '../config/worldData';
import type { EncounterHud } from '../systems/NightCrossing';
import { portId, type Lake, type LakePort } from './Landscape';

export const TREAT_BREATH_S = 5;
export const TREAT_GRAMS = 3;
const CURRENT: Record<Lake['current'], [number, number]> = { '': [0, 0], n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };

/** A beetle on a lily pad. */
export function drawTreat(scene: Phaser.Scene, at: WorldPoint, g = scene.add.graphics()) {
  g.clear().setDepth(6);
  g.fillStyle(0x153f44).fillEllipse(at.x + 1, at.y + 2, 22, 11);
  g.fillStyle(0x4e863e).fillEllipse(at.x, at.y, 22, 11);
  g.fillStyle(0x719638).fillEllipse(at.x - 1, at.y - 1, 16, 7);
  g.fillStyle(0x153f44).fillTriangle(at.x, at.y, at.x + 11, at.y - 2, at.x + 11, at.y + 3);
  g.fillStyle(0x2b2140).fillEllipse(at.x - 1, at.y - 3, 8, 6);
  g.fillStyle(0x6f5fa8).fillRect(at.x - 3, at.y - 6, 2, 2);
  return g;
}

/** The land point just outside a port, used to restart a swim. */
export function landSide(lake: Lake, port: LakePort): WorldPoint {
  const mid = (port.from + port.to) / 2;
  if (port.side === 'west') return {x: lake.x - 22, y: lake.y + mid};
  if (port.side === 'east') return {x: lake.x + lake.w + 22, y: lake.y + mid};
  if (port.side === 'north') return {x: lake.x + mid, y: lake.y - 18};
  return {x: lake.x + mid, y: lake.y + lake.h + 22};
}

interface Swim { lake: Lake; start: WorldPoint; elapsed: number; collected: Set<number> }

export interface LakeStep { timedOut: boolean; retry?: WorldPoint; collected?: WorldPoint }

/** Runs the swimming challenges of lakes made in the world editor. Phaser is only used for the beetles. */
export class Lakes {
  private swim?: Swim;
  private pads = new Map<Lake, Phaser.GameObjects.Graphics[]>();

  constructor(readonly lakes: Lake[], scene?: Phaser.Scene) {
    if (scene) for (const lake of lakes) this.pads.set(lake, lake.treats.map(t => drawTreat(scene, t)));
  }

  owns(bodyId: string | null | undefined) { return !!bodyId && this.lakes.some(l => l.id === bodyId); }
  private find(bodyId: string) { return this.lakes.find(l => l.id === bodyId); }

  enter(bodyId: string, start: WorldPoint) {
    const lake = this.find(bodyId);
    if (!lake) return;
    this.swim = {lake, start: {...start}, elapsed: 0, collected: new Set()};
    this.pads.get(lake)?.forEach(g => g.setVisible(true));
  }

  /** Returns the lake and whether the exit was a goal. */
  exit(bodyId: string, shoreId: string) {
    const lake = this.find(bodyId);
    this.swim = undefined;
    if (!lake) return null;
    const port = lake.ports.find((_, i) => portId(lake, i) === shoreId);
    return {lake, goal: !!port?.goal};
  }

  /** Sets up a swim when the hedgehog starts out in the water, e.g. after loading. */
  private current(bodyId: string) {
    if (this.swim?.lake.id === bodyId) return this.swim;
    const lake = this.find(bodyId);
    if (!lake) return undefined;
    const port = lake.ports.find(p => p.kind === 'bank' || p.kind === 'ramp') ?? lake.ports[0];
    this.enter(bodyId, port ? landSide(lake, port) : {x: lake.x - 22, y: lake.y + lake.h / 2});
    return this.swim;
  }

  step(bodyId: string, dt: number, pos: WorldPoint): LakeStep {
    const swim = this.current(bodyId);
    if (!swim) return {timedOut: false};
    let collected: WorldPoint | undefined;
    swim.lake.treats.forEach((t, i) => {
      if (collected || swim.collected.has(i) || Math.hypot(pos.x - t.x, pos.y - t.y) > 20) return;
      swim.collected.add(i);
      swim.elapsed = Math.max(0, swim.elapsed - TREAT_BREATH_S);
      this.pads.get(swim.lake)?.[i]?.setVisible(false);
      collected = t;
    });
    swim.elapsed += dt;
    if (swim.lake.stamina > 0 && swim.elapsed >= swim.lake.stamina) {
      const retry = swim.start;
      this.swim = undefined;
      return {timedOut: true, retry, collected};
    }
    return {timedOut: false, collected};
  }

  /** Current in px/s, weaker close to the banks so exits stay reachable. */
  drift(bodyId: string, pos: WorldPoint) {
    const lake = this.find(bodyId);
    if (!lake?.current) return {vx: 0, vy: 0};
    const edge = Math.min(pos.x - lake.x, lake.x + lake.w - pos.x, pos.y - lake.y, lake.y + lake.h - pos.y);
    const damp = Math.max(.2, Math.min(1, edge / 36));
    const [dx, dy] = CURRENT[lake.current];
    return {vx: dx * lake.strength * damp, vy: dy * lake.strength * damp};
  }

  hud(bodyId: string): EncounterHud | null {
    const swim = this.current(bodyId);
    if (!swim) return null;
    const {lake} = swim;
    const name = lake.name || 'Teich';
    const pads = lake.treats.length - swim.collected.size;
    if (lake.stamina <= 0) return {name, cue: 'Finde den richtigen Ausstieg', progress: 1, danger: false};
    const remaining = Math.max(0, lake.stamina - swim.elapsed);
    const seconds = Math.ceil(remaining);
    const cue = seconds <= 6 ? 'Schnell ans Ufer!'
      : pads > 0 ? 'Käfer auf Seerosen geben Atem' : 'Finde den richtigen Ausstieg';
    return {name: name + ' · ' + seconds + ' s', cue, progress: remaining / lake.stamina, danger: seconds <= 6};
  }
}
