import type { WorldRect } from '../config/worldData';

export function segmentRectEntry(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: WorldRect
): number | null {
  const dx = x2 - x1;
  const dy = y2 - y1;

  let tMin = 0;
  let tMax = 1;

  const axes: Array<[number, number, number, number]> = [
    [dx, x1, rect.x, rect.x + rect.width],
    [dy, y1, rect.y, rect.y + rect.height]
  ];

  for (const [d, p, minB, maxB] of axes) {
    if (Math.abs(d) < 1e-8) {
      if (p < minB || p > maxB) {
        return null;
      }
    } else {
      let t1 = (minB - p) / d;
      let t2 = (maxB - p) / d;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) {
        return null;
      }
    }
  }

  return tMin;
}
