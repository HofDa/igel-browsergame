import type { Direction4, Direction8 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { segmentRectEntry } from '../world/WorldGeometry';
import { resolveFacing8 } from './MovementSystem';

export type BarrierPassability = 'free' | 'climb' | 'blocked' | 'trap';
export type BarrierInteraction = 'walk' | 'automatic' | 'interact' | 'inspect';
export type BarrierType = 'bed-edge' | 'step' | 'concrete' | 'dry-stone' | 'fence' | 'window-well' | 'ramp' | 'shore' | 'hedge';
export type BarrierRisk = 'none' | 'drop' | 'water' | 'entrapment';
export type BarrierAxis = 'x' | 'y';

export interface BarrierFace {
  heightCm?: number;
  surfaceGrip?: number;
  slope?: number;
  exitAllowed?: boolean;
}

export interface BarrierPassage {
  /** Clear floor rectangle, including the full thickness of the barrier. */
  geometry: WorldRect;
  widthCm: number;
  clearanceCm: number;
  sillCm: number;
  surfaceGrip: number;
}

export interface BarrierDefinition {
  id: string;
  type: BarrierType;
  position: WorldPoint;
  geometry: WorldRect;
  /** Normal to the traversable faces. The other two faces remain solid. */
  axis: BarrierAxis;
  heightCm: number;
  /** 0 = smooth, 1 = rough. */
  surfaceGrip: number;
  /** Inclination in degrees, 0 = flat, 90 = vertical. */
  slope: number;
  hasIntermediateSteps: boolean;
  /** Shared ID for consecutive physical ledges separated by usable floor. */
  stepRouteId?: string;
  hasPassage: boolean;
  passageGeometry: BarrierPassage | null;
  passability: 'by-properties' | 'blocked';
  riskType: BarrierRisk;
  interactionType: 'automatic' | 'interact' | 'inspect';
  /** Keys indicate the direction of travel into the edge. */
  faces?: Partial<Record<Direction4, BarrierFace>>;
}

export interface BarrierSettings {
  walkHeightCm: number;
  stepHeightCm: number;
  climbHeightCm: number;
  walkSlope: number;
  climbSlope: number;
  minimumGrip: number;
  difficultGrip: number;
  steepClimbGrip: number;
  passageWidthCm: number;
  passageClearanceCm: number;
  passageGrip: number;
  contactDistancePx: number;
  edgeInsetPx: number;
  minimumApproachCos: number;
  maxCrossingPx: number;
}

export const JUVENILE_BARRIER_SETTINGS: Readonly<BarrierSettings> = {
  walkHeightCm: 5,
  stepHeightCm: 10,
  climbHeightCm: 15,
  walkSlope: 22,
  climbSlope: 65,
  minimumGrip: 0.32,
  difficultGrip: 0.62,
  steepClimbGrip: 0.8,
  passageWidthCm: 13,
  passageClearanceCm: 13,
  passageGrip: 0.18,
  contactDistancePx: 1.5,
  edgeInsetPx: 2,
  minimumApproachCos: 0.65,
  maxCrossingPx: 46
};

export interface BarrierAssessment {
  passability: BarrierPassability;
  interaction: BarrierInteraction;
  heightCm: number;
  surfaceGrip: number;
  slope: number;
  reason: 'low' | 'ramp' | 'climb' | 'height' | 'grip' | 'exit' | 'side' | 'closed' | 'risk' | 'passage' | 'override';
}

interface Solid {
  barrier: BarrierDefinition;
  geometry: WorldRect;
  expanded: WorldRect;
}

interface Layout {
  barrier: BarrierDefinition;
  passage: WorldRect | null;
  parts: readonly Solid[];
}

export interface BarrierContact {
  barrier: BarrierDefinition;
  assessment: BarrierAssessment;
  facing: Direction8;
  plan: CrossingPlan | null;
}

export interface CrossingPlan {
  barrierId: string;
  start: WorldPoint;
  end: WorldPoint;
  facing: Direction8;
  outcome: 'crossed' | 'failed';
  heightCm: number;
  /** Distance from the ground anchor to the actual face along the normal. */
  edgeDistancePx: number;
  axis: BarrierAxis;
}

export interface RouteOptions {
  allowClimb?: boolean;
  avoidBarrierIds?: readonly string[];
  gridStep?: number;
}

export interface BarrierReachability {
  cells: readonly WorldPoint[];
  blockedBy: readonly string[];
  canReach: (point: WorldPoint) => boolean;
}

const CLEARANCE = 0.25;
const EPSILON = 1e-7;
const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function axisStart(r: WorldRect, axis: BarrierAxis): number {
  return r[axis];
}

function axisSize(r: WorldRect, axis: BarrierAxis): number {
  return axis === 'x' ? r.width : r.height;
}

function withSpan(r: WorldRect, axis: BarrierAxis, start: number, size: number): WorldRect {
  return axis === 'x' ? { ...r, x: start, width: size } : { ...r, y: start, height: size };
}

function includes(r: WorldRect, p: WorldPoint): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}

function inwardDirection(axis: BarrierAxis, sign: number): Direction4 {
  if (axis === 'x') return sign > 0 ? 'right' : 'left';
  return sign > 0 ? 'down' : 'up';
}

function entry(from: WorldPoint, to: WorldPoint, rect: WorldRect): number | null {
  if (Math.max(from.x, to.x) < rect.x || Math.min(from.x, to.x) > rect.x + rect.width ||
      Math.max(from.y, to.y) < rect.y || Math.min(from.y, to.y) > rect.y + rect.height) return null;
  return segmentRectEntry(from.x, from.y, to.x, to.y, rect);
}

export class BarrierSystem {
  private layouts: readonly Layout[] = [];
  private solids: readonly Solid[] = [];
  private readonly staticExpanded: readonly WorldRect[];
  private readonly overrides = new Map<string, 'climb' | 'blocked'>();
  private readonly settings: BarrierSettings;

  constructor(
    public readonly barriers: readonly BarrierDefinition[],
    private readonly footprint: WorldRect,
    private readonly bounds: WorldRect,
    staticColliders: readonly WorldRect[] = [],
    settings: Partial<BarrierSettings> = {}
  ) {
    this.settings = { ...JUVENILE_BARRIER_SETTINGS, ...settings };
    this.staticExpanded = staticColliders.map(rect => this.expand(rect));
    this.rebuildLayout();
  }

  public getCollisionRects(id?: string): readonly WorldRect[] {
    return this.solids.flatMap(solid => !id || solid.barrier.id === id ? [solid.geometry] : []);
  }

  public getPassage(id: string): WorldRect | null {
    return this.layouts.find(layout => layout.barrier.id === id)?.passage ?? null;
  }

  public setOverride(id: string, value: 'climb' | 'blocked' | null): void {
    const barrier = this.barriers.find(candidate => candidate.id === id);
    if (!barrier || barrier.riskType !== 'none' || (barrier.hasPassage && value === 'climb')) return;
    if (value) this.overrides.set(id, value);
    else this.overrides.delete(id);
    this.rebuildLayout();
  }

  public getOverride(id: string): 'climb' | 'blocked' | null {
    return this.overrides.get(id) ?? null;
  }

  public clearOverrides(): void {
    if (this.overrides.size === 0) return;
    this.overrides.clear();
    this.rebuildLayout();
  }

  public assess(barrier: BarrierDefinition, direction: Direction4, at?: WorldPoint): BarrierAssessment {
    const face = barrier.faces?.[direction];
    const heightCm = Math.max(0, face?.heightCm ?? barrier.heightCm);
    const surfaceGrip = face?.surfaceGrip ?? barrier.surfaceGrip;
    const slope = face?.slope ?? barrier.slope;
    const result = (passability: BarrierPassability, interaction: BarrierInteraction, reason: BarrierAssessment['reason']): BarrierAssessment =>
      ({ passability, interaction, heightCm, surfaceGrip, slope, reason });

    if (barrier.riskType !== 'none') return result('trap', 'inspect', 'risk');
    const lateral = direction === 'left' || direction === 'right' ? barrier.axis === 'y' : barrier.axis === 'x';
    if (lateral) return result('blocked', 'inspect', 'side');

    const passage = at && this.getPassage(barrier.id);
    const across = barrier.axis === 'x' ? 'y' : 'x';
    if (passage && at[across] + this.footprint[across] >= passage[across] &&
        at[across] + this.footprint[across] + axisSize(this.footprint, across) <= passage[across] + axisSize(passage, across)) {
      return result('free', 'walk', 'passage');
    }

    const override = this.getOverride(barrier.id);
    if (override === 'climb') return result('climb', 'interact', 'override');
    if (override === 'blocked') return result('blocked', 'inspect', 'override');
    if (face?.exitAllowed === false) return result('blocked', 'inspect', 'exit');
    if (barrier.passability === 'blocked') return result('blocked', 'inspect', 'closed');
    if (slope <= this.settings.walkSlope && surfaceGrip >= this.settings.minimumGrip) return result('free', 'walk', 'ramp');
    if (heightCm <= this.settings.walkHeightCm) return result('free', 'walk', 'low');
    if (heightCm > this.settings.climbHeightCm) return result('blocked', 'inspect', 'height');

    const requiredGrip = heightCm <= this.settings.stepHeightCm
      ? this.settings.minimumGrip
      : slope > this.settings.climbSlope ? this.settings.steepClimbGrip : this.settings.difficultGrip;
    if (surfaceGrip < requiredGrip) return result('blocked', 'inspect', 'grip');
    return result('climb', barrier.interactionType === 'automatic' && heightCm <= this.settings.stepHeightCm
      ? 'automatic' : 'interact', 'climb');
  }

  /** Exact footprint sweep used to validate every authorized crossing and navigation link. */
  public canWalk(from: WorldPoint, to: WorldPoint): boolean {
    return this.clearPath(from, to, null);
  }

  public contact(at: WorldPoint, intent: WorldPoint): BarrierContact | null {
    const magnitude = Math.hypot(intent.x, intent.y);
    if (magnitude < EPSILON) return null;
    const dx = intent.x / magnitude;
    const dy = intent.y / magnitude;
    const heading = { x: dx, y: dy };
    const probe = {
      x: at.x + dx * this.settings.contactDistancePx / this.settings.minimumApproachCos,
      y: at.y + dy * this.settings.contactDistancePx / this.settings.minimumApproachCos
    };
    let hit: Solid | null = null;
    let first = Infinity;
    for (const solid of this.solids) {
      // Arcade allows sliding along a touching surface. Ignore a parallel/tangential touch.
      const shrunk = {
        x: solid.expanded.x + EPSILON, y: solid.expanded.y + EPSILON,
        width: solid.expanded.width - 2 * EPSILON, height: solid.expanded.height - 2 * EPSILON
      };
      const t = entry(at, probe, shrunk);
      if (t !== null && t < first) {
        first = t;
        hit = solid;
      }
    }
    if (!hit) return null;
    return this.contactOnSolid(at, heading, hit);
  }

  /** QA staging point on the selected real fixture. Movement still uses the normal crossing checks. */
  public approachPoint(id: string, intent: WorldPoint): WorldPoint | null {
    const layout = this.layouts.find(candidate => candidate.barrier.id === id);
    if (!layout) return null;
    const axis = layout.barrier.axis;
    const across = axis === 'x' ? 'y' : 'x';
    if (Math.abs(intent[axis]) < EPSILON) return null;
    const side = Math.sign(intent[axis]);
    for (const solid of [...layout.parts].sort((a, b) => axisSize(b.geometry, across) - axisSize(a.geometry, across))) {
      const edge = solid.expanded[axis] + (side < 0 ? axisSize(solid.expanded, axis) : 0);
      for (const fraction of [0.5, 0.28, 0.72, 0.16, 0.84]) {
        const at = { ...solid.geometry };
        at[axis] = edge - side * 0.5;
        at[across] += axisSize(solid.geometry, across) * fraction;
        if (this.canWalk(at, at) && this.contact(at, intent)?.barrier.id === id) return { x: at.x, y: at.y };
      }
    }
    return null;
  }

  /** Returns the passage only when a continuous move crosses its middle inside the clear floor span. */
  public crossedPassage(from: WorldPoint, to: WorldPoint): BarrierDefinition | null {
    for (const { barrier, passage } of this.layouts) {
      if (!passage) continue;
      const axis = barrier.axis;
      const mid = passage[axis] + axisSize(passage, axis) / 2;
      const a = from[axis] - mid;
      const b = to[axis] - mid;
      if ((a < 0) === (b < 0) || !this.canWalk(from, to)) continue;
      const t = -a / (b - a);
      const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      const direction = inwardDirection(axis, Math.sign(b - a));
      if (this.assess(barrier, direction, point).reason === 'passage') return barrier;
    }
    return null;
  }

  /** Geometric connections include lines crossed even when the animal cannot use them. */
  public geometricBarriersBetween(from: WorldPoint, to: WorldPoint): readonly BarrierDefinition[] {
    return this.barriers.filter(barrier => entry(from, to, barrier.geometry) !== null);
  }

  /** Footprint-aware directed flood fill. Every grid link and every landing is swept. */
  public reachableFrom(start: WorldPoint, options: RouteOptions = {}): BarrierReachability {
    const step = Math.max(1, options.gridStep ?? 4);
    const lowerX = this.bounds.x;
    const lowerY = this.bounds.y;
    const cols = Math.floor(this.bounds.width / step) + 1;
    const rows = Math.floor(this.bounds.height / step) + 1;
    const seen = new Uint8Array(cols * rows);
    const queue: number[] = [];
    const points: WorldPoint[] = [];
    const blocked = new Set<string>();
    const traversed = new Set<string>();
    const avoidIds = new Set(options.avoidBarrierIds);
    const excludedLayouts = this.layouts.filter(layout => avoidIds.has(layout.barrier.id));
    const pointAt = (index: number): WorldPoint => ({
      x: lowerX + (index % cols) * step,
      y: lowerY + Math.floor(index / cols) * step
    });
    const gridSpots = (p: WorldPoint): number[] => {
      const x = (p.x - lowerX) / step;
      const y = (p.y - lowerY) / step;
      const out: number[] = [];
      for (let row = Math.floor(y); row <= Math.ceil(y); row++) {
        for (let col = Math.floor(x); col <= Math.ceil(x); col++) {
          if (row >= 0 && row < rows && col >= 0 && col < cols) out.push(row * cols + col);
        }
      }
      return out;
    };
    const routeClear = (a: WorldPoint, b: WorldPoint): boolean =>
      this.canWalk(a, b) && !excludedLayouts.some(layout => entry(a, b, layout.barrier.geometry) !== null);
    const visit = (i: number): void => {
      if (!seen[i]) {
        seen[i] = 1;
        queue.push(i);
      }
    };
    if (this.canWalk(start, start)) {
      for (const i of gridSpots(start)) if (routeClear(start, pointAt(i))) visit(i);
    }
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head]!;
      const at = pointAt(i);
      points.push(at);
      for (const [dx, dy] of NEIGHBORS) {
        const dest = { x: at.x + dx * step, y: at.y + dy * step };
        const col = i % cols + dx;
        const row = Math.floor(i / cols) + dy;
        if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
        const j = row * cols + col;
        if (seen[j]) continue;
        if (routeClear(at, dest)) {
          visit(j);
          continue;
        }

        let solid: Solid | undefined;
        let nearest = Infinity;
        for (const candidate of this.solids) {
          const hit = entry(at, dest, candidate.expanded);
          if (hit !== null && hit < nearest) {
            nearest = hit;
            solid = candidate;
          }
        }
        if (!solid) {
          for (const layout of excludedLayouts) {
            if (entry(at, dest, layout.barrier.geometry) !== null) {
              blocked.add(layout.barrier.id);
            }
          }
          continue;
        }
        const axis = solid.barrier.axis;
        const tangent = axis === 'x' ? 'y' : 'x';
        const normal = axis === 'x' ? dx : dy;
        const edge = solid.expanded[axis] + (normal < 0 ? axisSize(solid.expanded, axis) : 0);
        const approach = { ...at, [axis]: edge - normal * CLEARANCE };
        const contact = normal !== 0 && this.axisFits(solid.expanded, tangent, at[tangent]) && routeClear(at, approach)
          ? this.contactOnSolid(approach, { x: dx, y: dy }, solid) : null;
        const plan = contact?.plan;
        if (!plan || plan.outcome !== 'crossed' ||
            (contact.assessment.passability === 'climb' && options.allowClimb === false) ||
            excludedLayouts.some(layout => entry(approach, plan.end, layout.barrier.geometry) !== null)) {
          blocked.add(solid.barrier.id);
          continue;
        }
        for (const landing of gridSpots(plan.end)) {
          if (routeClear(plan.end, pointAt(landing))) {
            traversed.add(solid.barrier.id);
            visit(landing);
          }
        }
      }
    }
    return {
      cells: points,
      blockedBy: [...blocked].filter(id => !traversed.has(id)).sort(),
      canReach: point => routeClear(start, point) || gridSpots(point).some(i => seen[i] && routeClear(pointAt(i), point))
    };
  }

  public hasAlternativeRoute(start: WorldPoint, goal: WorldPoint, avoidBarrierIds: readonly string[]): boolean {
    return this.reachableFrom(start, { avoidBarrierIds }).canReach(goal);
  }

  private contactOnSolid(at: WorldPoint, heading: WorldPoint, solid: Solid): BarrierContact | null {
    const { barrier, geometry, expanded } = solid;
    const axis = barrier.axis;
    const across = axis === 'x' ? 'y' : 'x';
    const facing = resolveFacing8(heading.x, heading.y, 's');
    const normal = heading[axis];
    const side = Math.sign(normal);
    const assessment = this.assess(barrier, inwardDirection(axis, side));
    const crossingEdge = expanded[axis] + (side < 0 ? axisSize(expanded, axis) : 0);
    const distance = side * (crossingEdge - at[axis]);
    if (side === 0 || Math.abs(normal) < this.settings.minimumApproachCos ||
        distance < -EPSILON || distance > this.settings.contactDistancePx ||
        !this.axisFits(geometry, across, at[across] + heading[across] * distance / Math.abs(normal))) {
      return barrier.riskType === 'none' ? null : { barrier, assessment, facing, plan: null };
    }
    if (assessment.passability === 'trap') return { barrier, assessment, facing, plan: null };

    const edgeDistancePx = distance + (side > 0
      ? this.footprint[axis] + axisSize(this.footprint, axis) : -this.footprint[axis]);
    const endAxis = crossingEdge + side * (axisSize(expanded, axis) + CLEARANCE);
    const length = Math.abs(endAxis - at[axis]);
    const end = { ...at, [axis]: endAxis };
    // A diagonal approach retains its heading but straightens slightly over the ledge.
    end[across] += heading[across] * length * 0.42;
    const base = { barrierId: barrier.id, start: { ...at }, facing, heightCm: assessment.heightCm,
      edgeDistancePx, axis };
    if (assessment.passability === 'blocked') {
      return { barrier, assessment, facing, plan: { ...base, end: { ...at }, outcome: 'failed' } };
    }
    if (Math.hypot(end.x - at.x, end.y - at.y) > this.settings.maxCrossingPx ||
        !this.canWalk(end, end) || !this.clearPath(at, end, solid)) {
      const blocked: BarrierAssessment = { ...assessment, passability: 'blocked', interaction: 'inspect', reason: 'exit' };
      return { barrier, facing, assessment: blocked, plan: null };
    }
    return { barrier, assessment, facing, plan: { ...base, end, outcome: 'crossed' } };
  }

  private axisFits(rect: WorldRect, axis: BarrierAxis, value: number): boolean {
    const inset = this.settings.edgeInsetPx + axisSize(this.footprint, axis) * 0.25;
    return value >= rect[axis] + inset && value <= rect[axis] + axisSize(rect, axis) - inset;
  }

  private rebuildLayout(): void {
    this.layouts = this.barriers.map(barrier => this.layout(barrier));
    this.solids = this.layouts.flatMap(layout => layout.parts);
  }

  private layout(barrier: BarrierDefinition): Layout {
    const opening = barrier.hasPassage && barrier.riskType === 'none' && this.getOverride(barrier.id) !== 'blocked'
      ? barrier.passageGeometry : null;
    const r = barrier.geometry;
    const axis = barrier.axis;
    const across = axis === 'x' ? 'y' : 'x';
    const min = r[across];
    const max = min + axisSize(r, across);
    let passage: WorldRect | null = null;
    let pieces = [r];
    if (opening && opening.widthCm >= this.settings.passageWidthCm &&
        opening.clearanceCm >= this.settings.passageClearanceCm &&
        opening.sillCm <= this.settings.walkHeightCm && opening.surfaceGrip >= this.settings.passageGrip &&
        opening.geometry[axis] <= r[axis] &&
        opening.geometry[axis] + axisSize(opening.geometry, axis) >= r[axis] + axisSize(r, axis)) {
      const a = Math.max(min, opening.geometry[across]);
      const b = Math.min(max, opening.geometry[across] + axisSize(opening.geometry, across));
      if (b - a > axisSize(this.footprint, across) + 2 * CLEARANCE) {
        passage = withSpan(r, across, a, b - a);
        pieces = [withSpan(r, across, min, a - min), withSpan(r, across, b, max - b)]
          .filter(piece => axisSize(piece, across) > 0);
      }
    }
    // Flat, walkable features are rendered but have no fixture if the entire barrier is freely walkable.
    if ((barrier.type === 'ramp' || barrier.type === 'bed-edge') &&
        this.assess(barrier, inwardDirection(axis, 1)).passability === 'free' &&
        this.assess(barrier, inwardDirection(axis, -1)).passability === 'free') pieces = [];
    const parts = pieces.map(geometry => ({ barrier, geometry, expanded: this.expand(geometry) }));
    return { barrier, parts, passage };
  }

  private expand(rect: WorldRect): WorldRect {
    const fp = this.footprint;
    return {
      x: axisStart(rect, 'x') - fp.x - fp.width,
      y: axisStart(rect, 'y') - fp.y - fp.height,
      width: rect.width + fp.width,
      height: rect.height + fp.height
    };
  }

  private clearPath(from: WorldPoint, to: WorldPoint, except: Solid | null): boolean {
    const fp = this.footprint;
    const inner = {
      x: this.bounds.x - fp.x, y: this.bounds.y - fp.y,
      width: this.bounds.width - fp.width, height: this.bounds.height - fp.height
    };
    if (!includes(inner, from) || !includes(inner, to)) return false;
    const blocks = (r: WorldRect): boolean => {
      // Contact without overlap is legal (matches Arcade body separation).
      const inset = { x: r.x + EPSILON, y: r.y + EPSILON, width: r.width - 2 * EPSILON, height: r.height - 2 * EPSILON };
      return entry(from, to, inset) !== null;
    };
    return !this.staticExpanded.some(blocks) && !this.solids.some(solid => solid !== except && blocks(solid.expanded));
  }
}
