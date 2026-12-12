import type { Direction8 } from '../config/gameConfig';
import type { GroundPredatorSnapshot } from '../systems/GroundPredatorController';
import { DIRECTION8_UNIT_VECTORS, resolveFacing8 } from '../systems/MovementSystem';
import {
  BADGER_SHEET, BADGER_STRIDE_PX, FOX_SHEET, FOX_STRIDE_PX,
  type SpriteSheetSpec
} from './artManifest';

/** Clip suffixes shared by the ground predators (`fox_walk`, `badger_walk`, …). */
export type GroundClip = 'idle' | 'walk' | 'run' | 'sniff' | 'dig' | 'listen' | 'alert' | 'approach' | 'attack' |
  'rest' | 'lie' | 'turn';

/** Breathing starts from an empty chest once the animal has lain down. */
export const LIE_DOWN_SECONDS = 1.05;

export interface GroundSpecies {
  prefix: 'fox' | 'badger';
  sheet: SpriteSheetSpec;
  /** World distance per gait cycle, keyed by full clip name. */
  strides: Readonly<Record<string, number>>;
}

export const FOX_SPECIES: GroundSpecies = { prefix: 'fox', sheet: FOX_SHEET, strides: FOX_STRIDE_PX };
export const BADGER_SPECIES: GroundSpecies = { prefix: 'badger', sheet: BADGER_SHEET, strides: BADGER_STRIDE_PX };

export interface PredatorFrame {
  clip: string;
  direction: Direction8;
  frame: number;
  /** Full tag as exported in the atlas. */
  tag: string;
}

export function clipFrames(species: GroundSpecies, clip: string): number {
  return species.sheet.animations.find(animation => animation.name === clip)?.frames ?? 1;
}

/**
 * Turns a heading into one of eight drawn directions. The previous direction wins within a few
 * degrees past the octant border, so an animal heading along a border does not flicker.
 */
export function steadyFacing(heading: number, previous: Direction8 | null): Direction8 {
  if (previous) {
    const [x, y] = DIRECTION8_UNIT_VECTORS[previous];
    const off = Math.abs(Math.atan2(Math.sin(heading - Math.atan2(y, x)), Math.cos(heading - Math.atan2(y, x))));
    if (off < Math.PI / 8 + 0.12) return previous;
  }
  return resolveFacing8(Math.cos(heading), Math.sin(heading), 'w');
}

/** Carries the stride across gait changes, so switching from walk to run never jumps mid-step. */
export class GaitPhase {
  private phase = 0;
  private lastTravelled: number | null = null;

  public advance(travelled: number, stride: number): number {
    const moved = this.lastTravelled === null ? 0 : travelled - this.lastTravelled;
    this.lastTravelled = travelled;
    if (moved > 0) this.phase = (this.phase + moved / stride) % 1;
    return this.phase;
  }
}

/**
 * Chooses one atlas frame from a controller snapshot. The choice depends only on simulation
 * values: gait frames follow the distance travelled, so paws do not slide at any speed or
 * frame time, and identical simulations give identical frame sequences.
 */
export function selectGroundPredatorFrame(view: GroundPredatorSnapshot, species: GroundSpecies, attackSeconds: number,
  hop = false, gaitPhase: GaitPhase | null = null, previous: Direction8 | null = null): PredatorFrame {
  const direction = steadyFacing(view.heading, previous);
  const name = (clip: GroundClip): string => `${species.prefix}_${clip}`;
  const spec = (clip: GroundClip) => species.sheet.animations.find(animation => animation.name === name(clip));
  const make = (clip: GroundClip, frame: number): PredatorFrame => {
    const resolved = spec(clip) ? clip : clip === 'dig' ? 'sniff' : 'idle';
    return { clip: name(resolved), direction, frame, tag: `${name(resolved)}_${direction}` };
  };
  const looped = (clip: GroundClip, seconds: number): number => {
    const s = spec(clip) ?? spec('sniff')!;
    return Math.floor(Math.max(0, seconds) * s.fps) % s.frames;
  };
  const held = (clip: GroundClip, seconds: number): number => {
    const s = spec(clip)!;
    return Math.min(s.frames - 1, Math.floor(Math.max(0, seconds) * s.fps));
  };
  const gait = (clip: 'walk' | 'run' | 'approach'): number => {
    const s = spec(clip)!;
    const stride = species.strides[name(clip)]!;
    const cycles = gaitPhase ? gaitPhase.advance(view.travelled, stride) : view.travelled / stride;
    return Math.floor(cycles * s.frames) % s.frames;
  };
  const attackFrames = spec('attack')!.frames;
  const moving = view.speed > 6;
  const t = view.stateSeconds;

  if (hop) return make('attack', Math.floor(attackFrames / 2) - 1);
  if (view.state === 'attacking') return make('attack', Math.min(attackFrames - 1, Math.floor(t / attackSeconds * attackFrames)));
  if (view.state === 'inspecting' && !moving) {
    if (t >= 2.6 && t < 3.2) return make('attack', attackFrames - 3 + Math.min(2, Math.floor((t - 2.6) / 0.2)));
    if (t >= 3.2) return make('listen', held('listen', 9));
    return make('sniff', looped('sniff', view.elapsed));
  }
  if (view.turning !== 0 && !moving) return make('turn', looped('turn', view.elapsed));
  if (moving) {
    if (view.state === 'chasing' || view.speed > 120 * (species.prefix === 'badger' ? .85 : 1)) {
      return make('run', gait('run'));
    }
    if (view.state === 'approaching' || view.state === 'investigating' || view.state === 'inspecting') {
      return make('approach', gait('approach'));
    }
    return make('walk', gait('walk'));
  }
  switch (view.state) {
    case 'resting': return make('rest', looped('rest', t - LIE_DOWN_SECONDS));
    case 'idle': return make('idle', looped('idle', view.elapsed));
    case 'listening': return make('listen', held('listen', t));
    case 'alert': return make('alert', held('alert', t));
    case 'digging': return make('dig', looped('dig', view.elapsed));
    case 'sniffing':
    case 'searching':
    case 'investigating': return make('sniff', looped('sniff', view.elapsed));
    case 'approaching':
    case 'chasing': return make('alert', spec('alert')!.frames - 1);
    default: return make('walk', 0);
  }
}
