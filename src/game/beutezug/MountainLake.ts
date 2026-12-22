/** The shape of a mountain lake under a rock face: straight along the rock in the north, round towards the road. */

export interface Point { x: number; y: number }

export interface LakeShape {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  /** 0 in the middle, 1 on the shore. `grow` moves the shore outwards by that many pixels. */
  lakeness(x: number, y: number, grow?: number): number;
  /** How far south the water reaches at x; `level` picks a line inside (< 1) or outside (> 1) the shore. Null beside the lake. */
  edgeY(x: number, level?: number): number | null;
  inside(x: number, y: number, grow?: number): boolean;
  /** The point on the shoreline (moved by `grow`) nearest to one close to it. */
  toShoreline(x: number, y: number, grow: number): Point;
}

export function mountainLake(at: {
  x: number; half: number; top: number;
  /** Down to here the shores run straight, and from here on it is so deep to the southern end. */
  flat: number; depth: number;
  /** How square it is across and down. */
  across: number; down: number;
}): LakeShape {
  const lakeness = (x: number, y: number, grow = 0) =>
    (Math.abs(x - at.x) / (at.half + grow)) ** at.across + (Math.max(0, y - at.flat) / (at.depth + grow)) ** at.down;
  return {
    left: at.x - at.half,
    right: at.x + at.half,
    top: at.top,
    lakeness,
    edgeY(x, level = 1) {
      const rest = level - (Math.abs(x - at.x) / at.half) ** at.across;
      return rest <= 0 ? null : at.flat + at.depth * rest ** (1 / at.down);
    },
    inside: (x, y, grow = 0) => y < at.flat + at.depth + grow && lakeness(x, y, grow) < 1,
    toShoreline(x, y, grow) {
      for (let i = 0; i < 8; i++) {
        const e = 0.5, f = lakeness(x, y, grow) - 1;
        if (Math.abs(f) < 0.002) break;
        const gx = (lakeness(x + e, y, grow) - lakeness(x - e, y, grow)) / (2 * e), gy = (lakeness(x, y + e, grow) - lakeness(x, y - e, grow)) / (2 * e);
        const g = gx * gx + gy * gy;
        if (g < 1e-9) break;
        x -= (f * gx) / g;
        y -= (f * gy) / g;
      }
      return { x, y };
    }
  };
}
