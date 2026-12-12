import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';

const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

export function computeLookAt(from: WorldPoint, to: WorldPoint, fallback: Direction8 = 's'): Direction8 {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.hypot(dx, dy) < 1e-3) return fallback;
  const angle = Math.atan2(dy, dx);
  return DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? fallback;
}

export interface MicroMoveStep {
  x: number;
  y: number;
  facing: Direction8;
  arrived: boolean;
  movedDist: number;
  blocked: boolean;
}

function pointNearRect(px: number, py: number, rect: WorldRect, margin: number): boolean {
  return (
    px >= rect.x - margin &&
    px <= rect.x + rect.width + margin &&
    py >= rect.y - margin &&
    py <= rect.y + rect.height + margin
  );
}

/**
 * Reusable action primitive (`moveTo`) with solid obstacle avoidance, gentle player sidestepping,
 * and stuck detection so no micro-event animal ever gets softlocked by a wall or player body.
 */
export function stepMicroMoveTo(
  pos: WorldPoint,
  target: WorldPoint,
  speed: number,
  dt: number,
  facing: Direction8,
  colliders: readonly WorldRect[],
  opts: {
    arrivalRadius?: number;
    actorRadius?: number;
    ignoreCollider?: WorldRect | null;
    playerPos?: WorldPoint | null;
    stuckSeconds?: number;
  } = {}
): MicroMoveStep {
  const arrivalRadius = opts.arrivalRadius ?? 6;
  const actorRadius = opts.actorRadius ?? 8;
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= arrivalRadius) {
    return { x: target.x, y: target.y, facing, arrived: true, movedDist: dist, blocked: false };
  }

  const step = Math.min(dist, speed * dt);
  const baseAngle = Math.atan2(dy, dx);
  const stuck = opts.stuckSeconds ?? 0;
  const bias = stuck > 0.5 ? (Math.floor(stuck * 2.5) % 2 === 0 ? 1 : -1) : 1;
  const offsets = [0, 0.45 * bias, -0.45 * bias, 0.9 * bias, -0.9 * bias, 1.35 * bias, -1.35 * bias];

  const ignored = opts.ignoreCollider;
  const isBlocked = (nx: number, ny: number, checkPlayer: boolean): boolean => {
    for (const r of colliders) {
      if (ignored && Math.abs(r.x - ignored.x) < 2 && Math.abs(r.y - ignored.y) < 2) continue;
      if (pointNearRect(nx, ny, r, actorRadius)) return true;
    }
    if (checkPlayer && opts.playerPos) {
      const pd = Math.hypot(nx - opts.playerPos.x, ny - opts.playerPos.y);
      const currPd = Math.hypot(pos.x - opts.playerPos.x, pos.y - opts.playerPos.y);
      if (pd < 16 && pd < currPd + 0.5) return true;
    }
    return false;
  };

  for (const off of offsets) {
    const a = baseAngle + off;
    const nx = pos.x + Math.cos(a) * step;
    const ny = pos.y + Math.sin(a) * step;
    if (!isBlocked(nx, ny, true)) {
      return {
        x: nx,
        y: ny,
        facing: computeLookAt(pos, { x: nx, y: ny }, facing),
        arrived: Math.hypot(target.x - nx, target.y - ny) <= arrivalRadius + 1,
        movedDist: Math.hypot(nx - pos.x, ny - pos.y),
        blocked: false
      };
    }
  }

  for (const off of offsets) {
    const a = baseAngle + off;
    const nx = pos.x + Math.cos(a) * step;
    const ny = pos.y + Math.sin(a) * step;
    if (!isBlocked(nx, ny, false)) {
      return {
        x: nx,
        y: ny,
        facing: computeLookAt(pos, { x: nx, y: ny }, facing),
        arrived: Math.hypot(target.x - nx, target.y - ny) <= arrivalRadius + 1,
        movedDist: Math.hypot(nx - pos.x, ny - pos.y),
        blocked: false
      };
    }
  }

  return {
    x: pos.x,
    y: pos.y,
    facing: computeLookAt(pos, target, facing),
    arrived: false,
    movedDist: 0,
    blocked: true
  };
}

export interface MicroShelterTarget {
  id: string;
  kind: 'rock' | 'deadwood' | 'bush' | 'hedge';
  x: number;
  y: number;
  distance: number;
}

/**
 * Finds the nearest real, reachable micro-habitat refuge (stone, fallen log, tree stump, or dense bush)
 * so fleeing prey (e.g. ME-003 ground beetle) actually enters existing world cover rather than thin air.
 */
export function findNearestMicroShelter(
  from: WorldPoint,
  shelters: readonly { id: string; kind: 'rock' | 'deadwood' | 'bush' | 'hedge'; x: number; y: number }[],
  minDistPx: number,
  maxDistPx: number,
  awayFrom?: WorldPoint
): MicroShelterTarget | null {
  let best: MicroShelterTarget | null = null;
  let bestScore = Infinity;

  for (const s of shelters) {
    const d = Math.hypot(s.x - from.x, s.y - from.y);
    if (d < minDistPx || d > maxDistPx) continue;
    let score = d;
    if (awayFrom) {
      const toShelterX = (s.x - from.x) / Math.max(1, d);
      const toShelterY = (s.y - from.y) / Math.max(1, d);
      const awayX = from.x - awayFrom.x;
      const awayY = from.y - awayFrom.y;
      const awayLen = Math.hypot(awayX, awayY) || 1;
      const dot = (toShelterX * awayX + toShelterY * awayY) / awayLen;
      // Prefer cover located away from the approaching threat!
      score -= dot * 32;
    }
    if (score < bestScore) {
      bestScore = score;
      best = { ...s, distance: d };
    }
  }

  return best;
}

/** Deterministic fast PRNG (Mulberry32) for reproducible QA & unit tests. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
