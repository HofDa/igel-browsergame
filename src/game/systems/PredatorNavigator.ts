import type { WorldPoint, WorldRect } from '../config/worldData';
import type { BarrierSystem } from './BarrierSystem';

export interface NavigationResult {
  /** Waypoints after the start, smoothed with the same footprint sweep as the movement. */
  path: WorldPoint[];
  /** False when the goal itself cannot be entered and the path ends at the closest reachable point. */
  reachesGoal: boolean;
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]
];

/**
 * Grid A* for ground predators. Nodes and links are validated with the footprint sweep of a
 * predator-specific BarrierSystem, so fences, closed openings and blocked habitat cores apply
 * exactly as they do to the predator's movement.
 */
export class PredatorNavigator {
  private readonly cols: number;
  private readonly rows: number;
  private readonly open: Uint8Array;
  private readonly links = new Map<number, boolean>();

  constructor(private readonly barriers: BarrierSystem, private readonly bounds: WorldRect,
    public readonly step = 8) {
    this.cols = Math.floor(bounds.width / step) + 1;
    this.rows = Math.floor(bounds.height / step) + 1;
    this.open = new Uint8Array(this.cols * this.rows);
    for (let i = 0; i < this.open.length; i++) this.open[i] = this.barriers.canWalk(this.point(i), this.point(i)) ? 1 : 0;
  }

  public canStand(point: WorldPoint): boolean {
    return this.barriers.canWalk(point, point);
  }

  public canTravel(from: WorldPoint, to: WorldPoint): boolean {
    return this.barriers.canWalk(from, to);
  }

  /** Walkable grid points, used for QA overlays. */
  public walkable(): WorldPoint[] {
    const out: WorldPoint[] = [];
    for (let i = 0; i < this.open.length; i++) if (this.open[i]) out.push(this.point(i));
    return out;
  }

  public find(from: WorldPoint, goal: WorldPoint): NavigationResult | null {
    if (this.barriers.canWalk(from, goal)) return { path: [{ ...goal }], reachesGoal: true };
    const start = this.nearestNode(from, true);
    if (start === null) return null;
    const reachesGoal = this.canStand(goal);
    const target = this.nearestNode(goal, reachesGoal);
    if (target === null) return null;

    const total = this.open.length;
    const g = new Float64Array(total).fill(Infinity);
    const f = new Float64Array(total).fill(Infinity);
    const came = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const heap: number[] = [];
    const push = (i: number): void => {
      heap.push(i);
      let c = heap.length - 1;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (f[heap[p]!]! <= f[heap[c]!]!) break;
        [heap[p], heap[c]] = [heap[c]!, heap[p]!];
        c = p;
      }
    };
    const pop = (): number => {
      const top = heap[0]!;
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        let p = 0;
        for (;;) {
          const l = p * 2 + 1;
          const r = l + 1;
          let m = p;
          if (l < heap.length && f[heap[l]!]! < f[heap[m]!]!) m = l;
          if (r < heap.length && f[heap[r]!]! < f[heap[m]!]!) m = r;
          if (m === p) break;
          [heap[p], heap[m]] = [heap[m]!, heap[p]!];
          p = m;
        }
      }
      return top;
    };
    const goalPoint = this.point(target);
    const h = (i: number): number => {
      const p = this.point(i);
      return Math.hypot(p.x - goalPoint.x, p.y - goalPoint.y);
    };
    g[start] = 0;
    f[start] = h(start);
    push(start);
    let found = false;
    while (heap.length > 0) {
      const current = pop();
      if (closed[current]) continue;
      if (current === target) {
        found = true;
        break;
      }
      closed[current] = 1;
      const col = current % this.cols;
      const row = Math.floor(current / this.cols);
      for (const [dx, dy] of NEIGHBOURS) {
        const c = col + dx;
        const r = row + dy;
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
        const next = r * this.cols + c;
        if (!this.open[next] || closed[next] || !this.link(current, next)) continue;
        const cost = g[current]! + this.step * (dx && dy ? Math.SQRT2 : 1);
        if (cost < g[next]!) {
          g[next] = cost;
          f[next] = cost + h(next);
          came[next] = current;
          push(next);
        }
      }
    }
    if (!found) return null;
    const nodes: WorldPoint[] = [];
    for (let i = target; i !== -1 && i !== start; i = came[i]!) nodes.push(this.point(i));
    nodes.reverse();
    if (reachesGoal) nodes.push({ ...goal });
    return { path: this.smooth(from, nodes), reachesGoal };
  }

  private smooth(from: WorldPoint, nodes: WorldPoint[]): WorldPoint[] {
    const out: WorldPoint[] = [];
    let anchor = from;
    let i = 0;
    while (i < nodes.length) {
      let far = i;
      for (let j = nodes.length - 1; j > i; j--) {
        if (this.barriers.canWalk(anchor, nodes[j]!)) {
          far = j;
          break;
        }
      }
      out.push(nodes[far]!);
      anchor = nodes[far]!;
      i = far + 1;
    }
    return out;
  }

  private link(a: number, b: number): boolean {
    const key = a < b ? a * this.open.length + b : b * this.open.length + a;
    let value = this.links.get(key);
    if (value === undefined) {
      value = this.barriers.canWalk(this.point(a), this.point(b));
      this.links.set(key, value);
    }
    return value;
  }

  private nearestNode(point: WorldPoint, requireLine: boolean): number | null {
    const col = Math.round((point.x - this.bounds.x) / this.step);
    const row = Math.round((point.y - this.bounds.y) / this.step);
    let best: number | null = null;
    let bestDistance = Infinity;
    for (let radius = 0; radius < 12 && best === null; radius++) {
      for (let r = row - radius; r <= row + radius; r++) {
        for (let c = col - radius; c <= col + radius; c++) {
          if (Math.max(Math.abs(r - row), Math.abs(c - col)) !== radius) continue;
          if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
          const i = r * this.cols + c;
          if (!this.open[i]) continue;
          const p = this.point(i);
          if (requireLine && !this.barriers.canWalk(point, p)) continue;
          const d = Math.hypot(p.x - point.x, p.y - point.y);
          if (d < bestDistance) {
            bestDistance = d;
            best = i;
          }
        }
      }
    }
    return best;
  }

  private point(i: number): WorldPoint {
    return { x: this.bounds.x + (i % this.cols) * this.step, y: this.bounds.y + Math.floor(i / this.cols) * this.step };
  }
}
