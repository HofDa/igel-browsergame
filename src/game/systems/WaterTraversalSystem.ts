import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import {
  shoreBarrier, TOWARD_LAND, WATER_BODIES, WATER_GARDEN_BOUNDS, WATER_SPEED,
  type ShoreSection, type WaterBody
} from '../config/waterGarden';
import timing from '../config/waterTiming.json';
import { BarrierSystem, type BarrierContact, type BarrierDefinition, type CrossingPlan } from './BarrierSystem';
import { crossingFrameTime, sampleCrossing, type CrossingFrame } from './CrossingTimeline';
import { DIRECTION8_UNIT_VECTORS, type MovementResult } from './MovementSystem';

export type WaterState = 'land' | 'entering_water' | 'swimming' | 'exiting_water';
export type WaterClip = keyof typeof timing;
type TransitionClip = 'water_enter' | 'water_exit' | 'swim_blocked';
export const WATER_TIMING = timing;
export const WATER_CLIPS = Object.keys(timing) as WaterClip[];
const CYCLE_DISTANCE = 25;
const IDLE_CYCLE_SECONDS = 1.2;

interface ShoreLink {
  body: WaterBody;
  shore: ShoreSection;
  barrier: BarrierDefinition;
}

interface Sequence {
  body: WaterBody;
  shore: ShoreSection;
  plan: CrossingPlan;
  clip: TransitionClip;
  elapsedMs: number;
  sideGlide: boolean;
}

export interface WaterTransition extends CrossingFrame<TransitionClip> {
  bodyId: string;
  aidUsed: boolean;
}

export interface WaterSnapshot {
  state: WaterState;
  bodyId: string | null;
  clip: WaterClip | null;
  facing: Direction8;
  frameIndex: number;
  immersion: number;
  speed: number;
  transition: WaterTransition | null;
}

const EXIT_FACING = { up: 'n', down: 's', left: 'w', right: 'e' } as const;

function includesFootprint(rect: WorldRect, fp: WorldRect, at: WorldPoint): boolean {
  return at.x + fp.x >= rect.x && at.y + fp.y >= rect.y &&
    at.x + fp.x + fp.width <= rect.x + rect.width &&
    at.y + fp.y + fp.height <= rect.y + rect.height;
}

function heading(direction: Direction8): WorldPoint {
  const [x, y] = DIRECTION8_UNIT_VECTORS[direction];
  return { x, y };
}

/** Uses the same shore geometry for Arcade fixtures, contact reservations and garden routes. */
export class WaterTraversalSystem {
  private links = new Map<string, ShoreLink>();
  private system!: BarrierSystem;
  private waterBody: WaterBody | null = null;
  private sequence: Sequence | null = null;
  private facing: Direction8 = 'e';
  private previous: WorldPoint | null = null;
  private phase = 0;
  private swimmingClip: 'swim_idle' | 'swim_move' = 'swim_idle';
  private speed = 0;
  private stagedLoop: 'swim_idle' | 'swim_move' | null = null;
  private aidEnabled = false;
  public lastTransition: WaterTransition | null = null;

  constructor(private readonly footprint: WorldRect, public readonly bodies = WATER_BODIES,
    private readonly bounds = WATER_GARDEN_BOUNDS) {
    this.rebuildShoreRules();
  }

  public get barriers(): BarrierSystem { return this.system; }
  public get hasAid(): boolean { return this.aidEnabled; }
  public get isWet(): boolean { return this.waterBody !== null; }
  public get isTransitioning(): boolean { return this.sequence !== null; }

  public setAid(enabled: boolean): boolean {
    if (this.sequence) return false;
    if (enabled !== this.aidEnabled) {
      this.aidEnabled = enabled;
      this.rebuildShoreRules();
    }
    return true;
  }

  public getSnapshot(): WaterSnapshot {
    const active = this.sequence;
    const transition = active ? this.sample(active) : null;
    const state: WaterState = active?.clip === 'water_enter' ? 'entering_water'
      : active?.clip === 'water_exit' ? 'exiting_water' : this.isWet ? 'swimming' : 'land';
    const clip = active?.clip ?? (this.isWet ? this.swimmingClip : null);
    const frameIndex = transition?.frameIndex ?? (clip ? Math.floor(this.phase * timing[clip].durationsMs.length) : 0);
    return {
      state, bodyId: active?.body.id ?? this.waterBody?.id ?? null, clip, frameIndex, facing: this.facing,
      immersion: active ? timing[active.clip].immersion[frameIndex]! : this.isWet ? 1 : 0,
      speed: this.speed, transition
    };
  }

  public clearStagedLoop(): void { this.stagedLoop = null; }

  public reset(at: WorldPoint, facing: Direction8 = 'e'): void {
    this.sequence = null;
    this.lastTransition = null;
    this.setAid(false);
    this.place(at, facing);
  }

  /** QA placement derives the medium from the same shoreline footprints as live play. */
  public place(at: WorldPoint, facing: Direction8): void {
    this.sequence = null;
    this.stagedLoop = null;
    this.waterBody = this.bodies.find(body => includesFootprint(body.geometry, this.footprint, at)) ?? null;
    this.facing = facing;
    this.previous = at;
    this.phase = 0;
    this.speed = 0;
    this.swimmingClip = 'swim_idle';
  }

  public contact(at: WorldPoint, movement: MovementResult): BarrierContact | null {
    const intent = movement.isMoving ? { x: movement.vx, y: movement.vy } : heading(movement.facing8);
    const contact = this.system.contact(at, intent);
    const link = contact && this.links.get(contact.barrier.id);
    return link && (!this.waterBody || this.waterBody === link.body) ? contact : null;
  }

  public step(
    seconds: number, at: WorldPoint, movement: MovementResult, contact: BarrierContact | null, requested: boolean
  ): WaterTransition | null {
    const dt = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    if (this.sequence) {
      this.sequence.elapsedMs += dt * 1000;
      const frame = this.sample(this.sequence);
      if (frame.complete) {
        const { body, clip, plan } = this.sequence;
        this.sequence = null;
        this.waterBody = clip === 'water_exit' ? null : body;
        this.previous = plan.end;
        this.phase = 0;
        this.swimmingClip = 'swim_idle';
        this.lastTransition = frame;
      }
      return frame;
    }
    if (contact && (requested || movement.isMoving) && this.start(contact, requested)) return this.getSnapshot().transition;

    const distance = this.previous ? Math.hypot(at.x - this.previous.x, at.y - this.previous.y) : 0;
    this.previous = at;
    this.facing = movement.facing8;
    this.speed = this.isWet && dt > 0 ? Math.min(WATER_SPEED, distance / dt) : 0;
    if (!this.isWet) return null;

    this.swimmingClip = distance > 0.04 || this.stagedLoop === 'swim_move' ? 'swim_move' : 'swim_idle';
    const advance = this.swimmingClip === 'swim_idle' ? dt / IDLE_CYCLE_SECONDS
      : (this.stagedLoop ? WATER_SPEED * dt : distance) / CYCLE_DISTANCE;
    this.phase = (this.phase + advance) % 1;
    return null;
  }

  /** Manual QA triggers use an actual shore reservation whenever a crossing is involved. */
  public stage(bodyId: string, direction: Direction8, clip: WaterClip): WorldPoint | null {
    if (this.sequence) return null;
    const body = this.bodies.find(item => item.id === bodyId);
    if (!body) return null;
    if (clip === 'swim_idle' || clip === 'swim_move') {
      const { x, y, width, height } = body.geometry;
      const at = { x: x + width / 2, y: y + height / 2 };
      this.place(at, direction);
      this.stagedLoop = clip;
      this.swimmingClip = clip;
      return at;
    }

    const intent = heading(direction);
    for (const shore of body.shores) {
      const at = this.system.approachPoint(shore.id, intent);
      const contact = at && this.system.contact(at, intent);
      if (!contact?.plan || !at || contact.barrier.id !== shore.id) continue;
      const inWater = includesFootprint(body.geometry, this.footprint, at);
      if (inWater !== (clip !== 'water_enter') ||
          (contact.plan.outcome === 'failed') !== (clip === 'swim_blocked') ||
          (contact.plan.outcome === 'crossed' &&
            inWater === includesFootprint(body.geometry, this.footprint, contact.plan.end))) continue;
      this.place(at, direction);
      if (this.start(contact, true)) return at;
    }
    return null;
  }

  public stepFrame(direction: -1 | 1): WaterTransition | null {
    if (this.sequence) {
      const frame = this.sample(this.sequence);
      const index = Math.max(0, Math.min(frame.frameCount - 1, frame.frameIndex + direction));
      this.sequence.elapsedMs = crossingFrameTime(timing[frame.clip], index);
      return this.sample(this.sequence);
    }
    if (this.isWet) {
      const count = timing[this.swimmingClip].durationsMs.length;
      this.phase = ((this.getSnapshot().frameIndex + direction + count) % count + 0.01) / count;
    }
    return null;
  }

  public assessExit(shoreId: string) {
    const link = this.links.get(shoreId);
    return link ? this.system.assess(link.barrier, TOWARD_LAND[link.shore.side]) : null;
  }

  public safeExits(bodyId: string, from?: WorldPoint): readonly ShoreSection[] {
    const body = this.bodies.find(item => item.id === bodyId);
    if (!body) return [];
    return body.shores.filter(shore => {
      const facing = EXIT_FACING[TOWARD_LAND[shore.side]];
      const vector = heading(facing);
      const start = this.system.approachPoint(shore.id, vector);
      const contact = start && this.system.contact(start, vector);
      return start && contact?.plan?.outcome === 'crossed' &&
        includesFootprint(body.geometry, this.footprint, start) &&
        (!from || this.system.canWalk(from, start));
    });
  }

  private start(contact: BarrierContact, requested: boolean): boolean {
    const plan = contact.plan;
    const link = this.links.get(contact.barrier.id);
    if (!plan || !link || this.sequence) return false;
    const startsWet = this.waterBody === link.body;
    const endsWet = includesFootprint(link.body.geometry, this.footprint, plan.end);
    if (plan.outcome === 'crossed' && startsWet === endsWet) return false;
    if (plan.outcome === 'failed' && (!startsWet || !requested)) return false;
    if (startsWet && contact.assessment.interaction === 'interact' && !requested) return false;
    const clip = plan.outcome === 'failed' ? 'swim_blocked' : startsWet ? 'water_exit' : 'water_enter';
    const end = clip === 'water_enter' ? this.sideGlideEnd(plan, link.body) : null;
    this.sequence = {
      body: link.body, shore: link.shore, plan: end ? { ...plan, end } : plan, clip, elapsedMs: 0,
      sideGlide: end !== null
    };
    this.facing = plan.facing;
    this.stagedLoop = null;
    this.speed = 0;
    return true;
  }

  private sideGlideEnd(plan: CrossingPlan, body: WaterBody): WorldPoint | null {
    if (plan.axis !== 'x' || (plan.facing !== 'e' && plan.facing !== 'w')) return null;
    const dx = plan.facing === 'e' ? 1 : -1;
    const end = { ...plan.end, x: plan.end.x + dx * timing.water_enter.sideGlidePx };
    // Land the full silhouette in the water before changing to the swimming pose.
    return includesFootprint(body.geometry, this.footprint, end) && this.system.canWalk(plan.end, end) ? end : null;
  }

  private sample(sequence: Sequence): WaterTransition {
    const curve = sequence.sideGlide
      ? { ...timing.water_enter, travel: timing.water_enter.sideTravel }
      : timing[sequence.clip];
    return {
      ...sampleCrossing(sequence.plan, sequence.clip, sequence.elapsedMs, curve),
      bodyId: sequence.body.id,
      aidUsed: sequence.shore.aid === 'fixed' || (sequence.shore.aid === 'optional' && this.aidEnabled)
    };
  }

  private rebuildShoreRules(): void {
    this.links.clear();
    for (const body of this.bodies) for (const shore of body.shores) {
      this.links.set(shore.id, { body, shore, barrier: shoreBarrier(shore, this.aidEnabled) });
    }
    this.system = new BarrierSystem([...this.links.values()].map(link => link.barrier), this.footprint, this.bounds);
  }
}
