import { GAME_CONFIG, type Direction4, type Direction8 } from '../config/gameConfig';

const INV_SQRT2 = Math.SQRT1_2;

export const DIRECTION8_UNIT_VECTORS: Readonly<Record<Direction8, readonly [number, number]>> = {
  n: [0, -1],
  ne: [INV_SQRT2, -INV_SQRT2],
  e: [1, 0],
  se: [INV_SQRT2, INV_SQRT2],
  s: [0, 1],
  sw: [-INV_SQRT2, INV_SQRT2],
  w: [-1, 0],
  nw: [-INV_SQRT2, -INV_SQRT2]
};

export interface MovementVector {
  x: number;
  y: number;
  magnitude: number;
}

export interface MovementOptions {
  baseSpeed?: number;
  isInCover?: boolean;
  isExhausted?: boolean;
  isSluggish?: boolean;
  currentFacing: Direction4;
  currentFacing8?: Direction8;
}

export interface MovementResult {
  vx: number;
  vy: number;
  isMoving: boolean;
  movementRatio: number;
  facing: Direction4;
  facing8: Direction8;
}

const DIRECTION8_BY_OCTANT: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

export function direction8To4(d: Direction8): Direction4 {
  switch (d) {
    case 'n':
      return 'up';
    case 's':
      return 'down';
    case 'w':
    case 'nw':
    case 'sw':
      return 'left';
    case 'e':
    case 'ne':
    case 'se':
      return 'right';
  }
}

export function direction4To8(dir: Direction4): Direction8 {
  switch (dir) {
    case 'down':
      return 's';
    case 'up':
      return 'n';
    case 'left':
      return 'w';
    case 'right':
      return 'e';
  }
}

export function normalizeDirection(inputX: number, inputY: number): MovementVector {
  const rawLength = Math.hypot(inputX, inputY);
  if (rawLength < 1e-5) {
    return { x: 0, y: 0, magnitude: 0 };
  }

  const clampedMagnitude = Math.min(1, rawLength);
  return {
    x: (inputX / rawLength) * clampedMagnitude,
    y: (inputY / rawLength) * clampedMagnitude,
    magnitude: clampedMagnitude
  };
}

export function resolveFacing(vx: number, vy: number, currentFacing: Direction4): Direction4 {
  const absX = Math.abs(vx);
  const absY = Math.abs(vy);

  if (absX < 1e-4 && absY < 1e-4) {
    return currentFacing;
  }

  // On 3/4 view diagonals, favor left/right sprite orientation when horizontal component is substantial
  if (absX >= absY * 0.85) {
    return vx < 0 ? 'left' : 'right';
  }
  return vy < 0 ? 'up' : 'down';
}

export function resolveFacing8(vx: number, vy: number, currentFacing8: Direction8): Direction8 {
  if (Math.hypot(vx, vy) < 1e-4) {
    return currentFacing8;
  }

  const angle = Math.atan2(vy, vx); // -PI..PI, 0 = east, PI/2 = south
  const octant = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
  return DIRECTION8_BY_OCTANT[octant] ?? currentFacing8;
}

/** How far past the border between two directions the heading must be before the sprite turns. */
const FACING_HYSTERESIS = (8 * Math.PI) / 180;

/** Like `resolveFacing8`, but a stick held near the border of two directions does not flicker between them. */
export function resolveSteadyFacing8(vx: number, vy: number, currentFacing8: Direction8): Direction8 {
  const [cx, cy] = DIRECTION8_UNIT_VECTORS[currentFacing8];
  const length = Math.hypot(vx, vy);
  if (length < 1e-4) return currentFacing8;
  const off = Math.acos(Math.max(-1, Math.min(1, (vx * cx + vy * cy) / length)));
  return off < Math.PI / 8 + FACING_HYSTERESIS ? currentFacing8 : resolveFacing8(vx, vy, currentFacing8);
}

export function computePlayerMovement(
  inputX: number,
  inputY: number,
  options: MovementOptions
): MovementResult {
  const dir = normalizeDirection(inputX, inputY);
  const baseSpeed = options.baseSpeed ?? GAME_CONFIG.player.moveSpeed;

  let speedMultiplier = 1;
  if (options.isExhausted) {
    speedMultiplier *= GAME_CONFIG.player.exhaustedSpeedMultiplier;
  }
  if (options.isInCover) {
    speedMultiplier *= GAME_CONFIG.player.coverSpeedMultiplier;
  }
  if (options.isSluggish) {
    speedMultiplier *= GAME_CONFIG.player.sluggishSpeedMultiplier;
  }

  const vx = dir.x * baseSpeed * speedMultiplier;
  const vy = dir.y * baseSpeed * speedMultiplier;
  const isMoving = dir.magnitude > 0.01;
  const facing = resolveFacing(vx, vy, options.currentFacing);
  const baseFacing8 = options.currentFacing8 ?? direction4To8(options.currentFacing);
  const facing8 = resolveSteadyFacing8(vx, vy, baseFacing8);

  return {
    vx,
    vy,
    isMoving,
    movementRatio: dir.magnitude,
    facing,
    facing8
  };
}
