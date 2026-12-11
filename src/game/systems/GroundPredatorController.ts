import type { WorldPoint } from '../config/worldData';
import type { HabitatCoverSystem } from './HabitatCoverSystem';
import {
  PredatorPerceptionSystem, type PredatorReading, type PredatorSenses, type PredatorTarget
} from './PredatorPerceptionSystem';
import type { PredatorNavigator } from './PredatorNavigator';

export type GroundPredatorState =
  | 'idle' | 'resting' | 'patrol' | 'sniffing' | 'digging' | 'listening' | 'investigating' | 'alert' | 'approaching'
  | 'chasing' | 'attacking' | 'searching' | 'inspecting' | 'disengaging';

/** hit = contact with an exposed hedgehog, deterred = spines of a rolled-up hedgehog. */
export type GroundPredatorOutcome = 'hit' | 'missed' | 'deterred' | 'lost' | 'gave-up' | 'unreachable';

export interface GroundPredatorProfile extends PredatorSenses {
  eyeHeight: number;
  smellRange: number;
  olfactoryThreshold: number;
  roamSpeed: number;
  walkSpeed: number;
  approachSpeed: number;
  chaseSpeed: number;
  attackSpeed: number;
  acceleration: number;
  deceleration: number;
  turnRate: number;
  /** Visual confirmation before the fox reacts to what it sees. */
  confirmSeconds: number;
  /** Reaction time while the fox orients to a detected hedgehog. */
  alertSeconds: number;
  lostSightSeconds: number;
  investigateSeconds: number;
  searchSeconds: number;
  sniffSeconds: number;
  listenSeconds: number;
  idleSeconds: number;
  restSeconds: number;
  restChance: number;
  chaseTriggerDistance: number;
  fleeSpeed: number;
  chaseMaxSeconds: number;
  chaseMaxDistance: number;
  attackRange: number;
  attackSeconds: number;
  hitRadius: number;
  /** Distance from the body anchor to the snout. */
  snoutReach: number;
  cooldownSeconds: number;
  /** Scent closer than this reveals the hedgehog's rough position. */
  scentLocateDistance: number;
  inspectDistance: number;
  replanSeconds: number;
  /** Foraging by digging at dig spots (badger). 0 disables digging. */
  digSeconds?: number;
  digChance?: number;
  /**
   * Whether a rolled-up hedgehog's spines stop the attack. True for the fox; false for the badger,
   * whose strong claws make rolling up no reliable protection.
   */
  curlProtects?: boolean;
}

/** QA switches: individual senses and the autonomous patrol can be turned off. */
export interface GroundPredatorChannels {
  sight: boolean;
  hearing: boolean;
  smell: boolean;
  patrol: boolean;
}

export interface GroundPredatorRoute {
  /** Patrol nodes along edges, paths and structure transitions. */
  nodes: readonly WorldPoint[];
  /** Undirected links between node indices. */
  links: readonly (readonly [number, number])[];
  rest: WorldPoint;
  /** Node indices where the animal digs for food when it passes. */
  digNodes?: readonly number[];
  start: WorldPoint;
  startHeading: number;
  seed: number;
}

export interface GroundPredatorSnapshot {
  state: GroundPredatorState;
  position: WorldPoint;
  heading: number;
  speed: number;
  velocity: WorldPoint;
  travelled: number;
  turning: number;
  attention: number;
  reading: PredatorReading | null;
  lastKnown: WorldPoint | null;
  suspect: WorldPoint | null;
  route: readonly WorldPoint[];
  routeGoal: WorldPoint | null;
  patrolTarget: number;
  chaseOrigin: WorldPoint | null;
  chaseSeconds: number;
  chaseDistance: number;
  attackStarts: number;
  attackDirection: WorldPoint | null;
  stateSeconds: number;
  cooldown: number;
  elapsed: number;
  outcome: GroundPredatorOutcome | null;
  outcomes: number;
  targetCurled: boolean;
}

const STEP = 1 / 120;
const distance = (a: WorldPoint, b: WorldPoint): number => Math.hypot(a.x - b.x, a.y - b.y);
const angle = (a: WorldPoint, b: WorldPoint): number => Math.atan2(b.y - a.y, b.x - a.x);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const CALM: ReadonlySet<GroundPredatorState> = new Set(['idle', 'resting', 'patrol', 'sniffing', 'digging', 'listening']);

/** Small deterministic generator (mulberry32) so patrols and pauses are reproducible. */
export class SeededRandom {
  private state: number;
  constructor(seed: number) { this.state = seed >>> 0; }
  public next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  public range(min: number, max: number): number { return min + (max - min) * this.next(); }
}

/**
 * Fixed-step ground predator built on the same perception, habitat and barrier systems as the
 * owl. The fox only learns the hedgehog's position through its senses: sight reveals the exact
 * position, hearing and scent only a coarse area (scent becomes precise when very close).
 */
export class GroundPredatorController {
  public readonly profile: GroundPredatorProfile;
  public readonly channels: GroundPredatorChannels = { sight: true, hearing: true, smell: true, patrol: true };
  private readonly defaults: GroundPredatorProfile;
  private readonly senses: PredatorPerceptionSystem;
  private random: SeededRandom;
  private state: GroundPredatorState = 'idle';
  private position: WorldPoint;
  private heading: number;
  private speed = 0;
  private velocity: WorldPoint = { x: 0, y: 0 };
  private travelled = 0;
  private turning = 0;
  private elapsed = 0;
  private stateSeconds = 0;
  private stateLimit = 0;
  private accumulator = 0;
  private cooldown = 0;
  private attention = 0;
  private confirmation = 0;
  private unseen = 0;
  private reading: PredatorReading | null = null;
  private lastKnown: WorldPoint | null = null;
  private suspect: WorldPoint | null = null;
  private route: WorldPoint[] = [];
  private routeGoal: WorldPoint | null = null;
  private routeReachesGoal = true;
  private replan = 0;
  private patrolTarget = 0;
  private previousNode = -1;
  private chaseOrigin: WorldPoint | null = null;
  private chaseSeconds = 0;
  private chaseDistance = 0;
  private attackStarts = 0;
  private attackDirection: WorldPoint | null = null;
  private attempts = 0;
  private outcome: GroundPredatorOutcome | null = null;
  private outcomes = 0;
  private targetCurled = false;
  private forcedInspect = false;
  private arrived = false;

  constructor(private readonly habitat: HabitatCoverSystem, private navigator: PredatorNavigator,
    public readonly patrol: GroundPredatorRoute, profile: GroundPredatorProfile) {
    if (patrol.nodes.length === 0) throw new Error('A ground predator requires patrol nodes.');
    this.defaults = { ...profile };
    this.profile = { ...profile };
    this.senses = new PredatorPerceptionSystem(habitat);
    this.random = new SeededRandom(patrol.seed);
    this.position = { ...patrol.start };
    this.heading = patrol.startHeading;
    this.enterIdle();
  }

  public setNavigator(navigator: PredatorNavigator): void {
    this.navigator = navigator;
    this.route = [];
    this.replan = 0;
  }

  public snapshot(): GroundPredatorSnapshot {
    return {
      state: this.state, position: { ...this.position }, heading: this.heading, speed: this.speed,
      velocity: { ...this.velocity }, travelled: this.travelled, turning: this.turning, attention: this.attention,
      reading: this.reading, lastKnown: this.lastKnown && { ...this.lastKnown }, suspect: this.suspect && { ...this.suspect },
      route: this.route.map(point => ({ ...point })), routeGoal: this.routeGoal, patrolTarget: this.patrolTarget,
      chaseOrigin: this.chaseOrigin, chaseSeconds: this.chaseSeconds, chaseDistance: this.chaseDistance,
      attackStarts: this.attackStarts, attackDirection: this.attackDirection, stateSeconds: this.stateSeconds,
      cooldown: this.cooldown, elapsed: this.elapsed, outcome: this.outcome, outcomes: this.outcomes,
      targetCurled: this.targetCurled
    };
  }

  public reset(): void {
    Object.assign(this.profile, this.defaults);
    Object.assign(this.channels, { sight: true, hearing: true, smell: true, patrol: true });
    this.random = new SeededRandom(this.patrol.seed);
    this.position = { ...this.patrol.start };
    this.heading = this.patrol.startHeading;
    this.speed = this.travelled = this.turning = this.elapsed = this.accumulator = this.cooldown = 0;
    this.attention = this.confirmation = this.unseen = this.chaseSeconds = this.chaseDistance = 0;
    this.attackStarts = this.attempts = this.outcomes = 0;
    this.velocity = { x: 0, y: 0 };
    this.reading = null;
    this.lastKnown = this.suspect = this.chaseOrigin = this.attackDirection = this.routeGoal = null;
    this.route = [];
    this.outcome = null;
    this.previousNode = -1;
    this.patrolTarget = 0;
    this.targetCurled = this.forcedInspect = this.arrived = false;
    this.enterIdle();
  }

  // --- QA commands ------------------------------------------------------------------------
  public place(point: WorldPoint, heading = this.heading): void {
    if (!this.navigator.canStand(point)) return;
    this.position = { ...point };
    this.heading = heading;
    this.speed = 0;
    this.route = [];
    this.routeGoal = null;
  }

  public force(state: GroundPredatorState, point?: WorldPoint): void {
    this.cooldown = 0;
    switch (state) {
      case 'idle': this.enterIdle(); break;
      case 'resting': this.change('resting', this.profile.restSeconds); break;
      case 'patrol': this.enterPatrol(); break;
      case 'sniffing': this.change('sniffing', this.profile.sniffSeconds); break;
      case 'digging': this.change('digging', this.profile.digSeconds || 3); break;
      case 'listening': this.change('listening', this.profile.listenSeconds); break;
      case 'investigating':
        if (point) this.investigate(point);
        break;
      case 'alert':
      case 'approaching':
      case 'chasing':
      case 'attacking':
      case 'searching':
        if (!point) return;
        this.lastKnown = { ...point };
        if (state === 'attacking') this.startAttack(point);
        else if (state === 'chasing') this.startChase();
        else this.change(state, state === 'alert' ? this.profile.alertSeconds : this.profile.searchSeconds);
        break;
      case 'inspecting':
        if (!point) return;
        this.lastKnown = { ...point };
        this.forcedInspect = true;
        this.change('inspecting', 6);
        break;
      case 'disengaging': this.disengage('gave-up'); break;
    }
  }

  /** Aborts any hunt immediately (QA). */
  public abortHunt(): void {
    if (CALM.has(this.state)) return;
    this.disengage('gave-up');
  }

  public update(seconds: number, target: PredatorTarget): GroundPredatorOutcome | null {
    this.accumulator += Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    let outcome: GroundPredatorOutcome | null = null;
    while (this.accumulator + 1e-9 >= STEP) {
      this.accumulator = Math.max(0, this.accumulator - STEP);
      this.elapsed += STEP;
      this.stateSeconds += STEP;
      this.cooldown = Math.max(0, this.cooldown - STEP);
      this.replan = Math.max(0, this.replan - STEP);
      const next = this.tick(target);
      if (next) {
        outcome = next;
        this.outcome = next;
        this.outcomes++;
      }
    }
    return outcome;
  }

  // --- decisions -----------------------------------------------------------------------------
  private tick(target: PredatorTarget): GroundPredatorOutcome | null {
    this.targetCurled = Boolean(target.curled);
    this.observe(target);
    const p = this.profile;
    const reading = this.reading!;
    switch (this.state) {
      case 'idle':
      case 'listening':
      case 'sniffing':
      case 'digging':
        this.drive(null, 0);
        if (this.state === 'listening' && this.suspect) this.face(this.suspect);
        if (this.stateSeconds >= this.stateLimit) this.afterPause();
        break;
      case 'resting':
        this.drive(null, 0);
        if (this.stateSeconds >= this.stateLimit) this.enterIdle();
        break;
      case 'patrol':
        if (!this.channels.patrol) {
          this.drive(null, 0);
          break;
        }
        if (this.drive(this.patrol.nodes[this.patrolTarget]!, p.roamSpeed + (p.walkSpeed - p.roamSpeed) *
          (this.patrolTarget % 3 === 0 ? 1 : 0))) this.arriveAtNode();
        break;
      case 'investigating': {
        const goal = this.suspect ?? this.lastKnown;
        if (!goal) {
          this.enterPatrol();
          break;
        }
        if (!this.arrived && this.drive(goal, p.approachSpeed, 10)) this.arrived = true;
        if (this.arrived) {
          this.drive(null, 0);
          this.heading += Math.sin(this.stateSeconds * 2.2) * 0.012;
        }
        if (this.stateSeconds >= this.stateLimit) return this.disengage('lost');
        break;
      }
      case 'alert':
        this.drive(null, 0);
        if (this.lastKnown) this.face(this.lastKnown);
        if (this.stateSeconds >= this.stateLimit) this.afterAlert(target);
        break;
      case 'approaching': {
        const goal = this.lastKnown;
        if (!goal) {
          this.enterSearch();
          break;
        }
        if (this.targetCurled && reading.visible && distance(this.position, goal) < 46) {
          this.change('inspecting', 6);
          break;
        }
        const close = distance(this.position, goal);
        const fleeing = reading.visible && Math.hypot(target.velocity.x, target.velocity.y) >= p.fleeSpeed;
        if (reading.visible && close <= p.attackRange && this.reachable(goal)) {
          this.startAttack(goal);
          break;
        }
        if (reading.visible && (fleeing || close <= p.chaseTriggerDistance * 0.55) && this.reachable(goal)) {
          this.startChase();
          break;
        }
        const arrived = this.drive(goal, p.approachSpeed, 6);
        if (this.unseen >= p.lostSightSeconds || (arrived && !reading.visible) || !this.routeReachesGoal && arrived) {
          this.enterSearch();
        }
        break;
      }
      case 'chasing': {
        const goal = this.lastKnown!;
        this.chaseSeconds += STEP;
        if (this.unseen >= p.lostSightSeconds) {
          this.enterSearch();
          break;
        }
        if (this.chaseSeconds >= p.chaseMaxSeconds || this.chaseDistance >= p.chaseMaxDistance) {
          return this.disengage('gave-up');
        }
        if (this.targetCurled && reading.visible && distance(this.position, goal) < 40) {
          this.change('inspecting', 6);
          break;
        }
        if (distance(this.position, goal) <= p.attackRange && this.reachable(goal) && (reading.visible || reading.smelled)) {
          this.startAttack(goal);
          break;
        }
        const before = { ...this.position };
        const arrived = this.drive(goal, p.chaseSpeed, 4);
        this.chaseDistance += distance(before, this.position);
        if (arrived && !this.routeReachesGoal) this.enterSearch();
        break;
      }
      case 'attacking':
        return this.attack(target);
      case 'searching': {
        const goal = this.lastKnown;
        if (goal && !this.arrived && this.drive(goal, p.walkSpeed, 8)) this.arrived = true;
        if (!goal || this.arrived) {
          this.drive(null, 0);
          this.heading += 0.02;
        }
        if (this.stateSeconds >= this.stateLimit) return this.disengage(this.routeReachesGoal ? 'lost' : 'unreachable');
        break;
      }
      case 'inspecting':
        return this.inspect(target);
      case 'disengaging':
        if (this.drive(this.patrol.nodes[this.patrolTarget]!, p.walkSpeed) || this.stateSeconds > 6) this.enterPatrol();
        break;
    }
    return null;
  }

  private observe(target: PredatorTarget): void {
    const p = this.profile;
    const senses = this.channels.sight && this.channels.hearing && this.channels.smell ? p : {
      ...p, sightRange: this.channels.sight ? p.sightRange : 0, hearingRange: this.channels.hearing ? p.hearingRange : 0,
      smellRange: this.channels.smell ? p.smellRange : 0
    };
    const reading = this.senses.sample(this.position, p.eyeHeight, this.heading, target, senses);
    if (this.state === 'resting') {
      // Eyes closed; ears and nose keep working with reduced sensitivity.
      Object.assign(reading, { visual: 0, visible: false, hearing: reading.hearing * 0.65, smell: reading.smell * 0.8 });
      reading.heard = reading.hearing >= p.acousticThreshold && reading.heardArea !== null;
      reading.smelled = reading.smell >= p.olfactoryThreshold && reading.smellArea !== null;
    }
    this.reading = reading;
    this.attention += (reading.combined - this.attention) * STEP * 3.5;
    const closeScent = reading.smelled && reading.distance <= p.scentLocateDistance;
    if (reading.visible) this.lastKnown = { ...target.position };
    else if (closeScent && reading.smellArea && this.hunting()) this.lastKnown = { ...reading.smellArea };
    this.unseen = reading.visible || closeScent ? 0 : this.unseen + STEP;
    this.confirmation = reading.visible ? this.confirmation + STEP : Math.max(0, this.confirmation - STEP * 2);
    if (this.cooldown > 0 || !CALM.has(this.state) && this.state !== 'investigating' && this.state !== 'searching') return;

    if (this.confirmation >= p.confirmSeconds) {
      this.change('alert', p.alertSeconds);
    } else if (CALM.has(this.state) && (reading.heard || reading.smelled)) {
      // Pause and listen (or lift the nose) first; the investigation follows afterwards.
      this.suspect = { ...(reading.heardArea ?? reading.smellArea)! };
      if (this.state !== 'listening') this.change('listening', p.listenSeconds * (this.state === 'resting' ? 1 : 0.6));
    } else if (this.state === 'searching' && closeScent && this.lastKnown) {
      this.change('alert', p.alertSeconds * 0.5);
    }
  }

  private hunting(): boolean {
    return !CALM.has(this.state) && this.state !== 'disengaging';
  }

  private afterAlert(target: PredatorTarget): void {
    const p = this.profile;
    const reading = this.reading!;
    if (!this.lastKnown) {
      this.enterPatrol();
      return;
    }
    if (!reading.visible) {
      this.investigate(this.lastKnown);
      return;
    }
    const close = distance(this.position, this.lastKnown);
    const fleeing = Math.hypot(target.velocity.x, target.velocity.y) >= p.fleeSpeed;
    if (!this.reachable(this.lastKnown)) {
      this.enterSearch();
    } else if (target.curled && close < 60) {
      this.change('inspecting', 6);
    } else if (close <= p.attackRange) {
      this.startAttack(this.lastKnown);
    } else if (fleeing && close <= p.chaseTriggerDistance) {
      this.startChase();
    } else {
      this.change('approaching', 0);
    }
  }

  private startChase(): void {
    this.chaseOrigin = { ...this.position };
    this.chaseSeconds = this.chaseDistance = 0;
    this.change('chasing', 0);
  }

  private startAttack(point: WorldPoint): void {
    const d = distance(this.position, point) || 1;
    this.attackDirection = { x: (point.x - this.position.x) / d, y: (point.y - this.position.y) / d };
    this.heading = Math.atan2(this.attackDirection.y, this.attackDirection.x);
    this.attackStarts++;
    this.attempts++;
    this.change('attacking', this.profile.attackSeconds);
  }

  private attack(target: PredatorTarget): GroundPredatorOutcome | null {
    const p = this.profile;
    const dir = this.attackDirection!;
    const lunge = this.stateSeconds < p.attackSeconds * 0.7;
    this.speed = lunge ? Math.min(p.attackSpeed, this.speed + p.acceleration * 2.5 * STEP)
      : Math.max(0, this.speed - p.deceleration * 1.5 * STEP);
    const next = { x: this.position.x + dir.x * this.speed * STEP, y: this.position.y + dir.y * this.speed * STEP };
    if (this.navigator.canTravel(this.position, next)) this.move(next);
    else this.speed = 0;
    const reach = this.profile.snoutReach;
    const snout = { x: this.position.x + dir.x * reach, y: this.position.y + dir.y * reach };
    const contact = distance(snout, target.position) <= p.hitRadius && !this.habitat.predatorBlockedAt(target.position) &&
      this.habitat.protectionAt(target.position) < 1;
    if (contact) {
      if (target.curled && this.profile.curlProtects !== false) {
        // Nose meets spines: the poke fails and the fox backs off after a short look.
        this.change('inspecting', 6);
        this.forcedInspect = true;
        this.stateSeconds = 2.6;
        this.speed = 0;
        return null;
      }
      this.disengage('hit');
      return 'hit';
    }
    if (this.stateSeconds < this.stateLimit) return null;
    if (this.reading?.visible && this.attempts < 2 && this.lastKnown && this.reachable(this.lastKnown)) {
      this.startChase();
      return 'missed';
    }
    this.enterSearch();
    return 'missed';
  }

  /** A rolled-up hedgehog: careful approach, nose contact, a failed poke, then the fox loses interest. */
  private inspect(target: PredatorTarget): GroundPredatorOutcome | null {
    const goal = this.lastKnown ?? target.position;
    const p = this.profile;
    if (!this.targetCurled && !this.forcedInspect && this.stateSeconds > 0.5) {
      this.change('approaching', 0);
      return null;
    }
    if (this.stateSeconds < 2.6) {
      if (distance(this.position, goal) > p.inspectDistance) this.drive(goal, p.roamSpeed, p.inspectDistance);
      else {
        this.drive(null, 0);
        this.face(goal);
      }
      return null;
    }
    if (this.stateSeconds < 3.2) {
      this.face(goal);
      return null;
    }
    this.forcedInspect = false;
    if (this.profile.curlProtects === false && this.targetCurled) {
      // Rolling up is no reliable protection: the badger keeps going and strikes.
      this.startAttack(goal);
      return null;
    }
    this.disengage('deterred');
    return 'deterred';
  }

  private afterPause(): void {
    if (this.suspect) {
      this.investigate(this.suspect);
      return;
    }
    if (this.state === 'idle' && this.random.next() < 0.35) {
      this.change(this.random.next() < 0.5 ? 'listening' : 'sniffing',
        this.random.next() < 0.5 ? this.profile.listenSeconds : this.profile.sniffSeconds);
      return;
    }
    this.enterPatrol();
  }

  private arriveAtNode(): void {
    const node = this.patrol.nodes[this.patrolTarget]!;
    if (distance(node, this.patrol.rest) < 8 && this.random.next() < this.profile.restChance) {
      this.chooseNextNode();
      this.change('resting', this.profile.restSeconds * this.random.range(0.8, 1.2));
      return;
    }
    const dig = (this.patrol.digNodes ?? []).includes(this.patrolTarget) && (this.profile.digSeconds ?? 0) > 0;
    this.chooseNextNode();
    if (dig && this.random.next() < (this.profile.digChance ?? 1)) {
      this.change('digging', this.profile.digSeconds! * this.random.range(0.8, 1.25));
      return;
    }
    const roll = this.random.next();
    if (roll < 0.3) this.change('sniffing', this.profile.sniffSeconds * this.random.range(0.7, 1.3));
    else if (roll < 0.48) this.change('listening', this.profile.listenSeconds * this.random.range(0.8, 1.2));
    else if (roll < 0.66) this.change('idle', this.profile.idleSeconds * this.random.range(0.6, 1.4));
  }

  private chooseNextNode(): void {
    const current = this.patrolTarget;
    const options = this.patrol.links.flatMap(([a, b]) => a === current ? [b] : b === current ? [a] : []);
    const fresh = options.filter(node => node !== this.previousNode);
    const pool = fresh.length > 0 ? fresh : options.length > 0 ? options : [(current + 1) % this.patrol.nodes.length];
    this.previousNode = current;
    this.patrolTarget = pool[Math.floor(this.random.next() * pool.length)]!;
  }

  private enterIdle(): void {
    this.change('idle', this.profile.idleSeconds * this.random.range(0.7, 1.3));
  }

  private enterPatrol(): void {
    this.lastKnown = this.state === 'disengaging' ? null : this.lastKnown;
    this.suspect = null;
    this.attempts = 0;
    this.change('patrol', 0);
  }

  private investigate(point: WorldPoint): void {
    this.suspect = { ...point };
    this.arrived = false;
    this.change('investigating', this.profile.investigateSeconds);
  }

  private enterSearch(): void {
    this.arrived = false;
    this.change('searching', this.profile.searchSeconds);
  }

  private disengage(outcome: GroundPredatorOutcome): GroundPredatorOutcome {
    this.cooldown = this.profile.cooldownSeconds;
    this.confirmation = 0;
    const away = this.lastKnown ?? this.position;
    let best = this.patrolTarget;
    let farthest = -1;
    this.patrol.nodes.forEach((node, index) => {
      const d = distance(node, away) + this.random.next() * 30;
      if (d > farthest && distance(node, this.position) > 40) {
        farthest = d;
        best = index;
      }
    });
    this.patrolTarget = best;
    this.previousNode = -1;
    this.chaseOrigin = null;
    this.attackDirection = null;
    this.suspect = null;
    this.change('disengaging', 0);
    return outcome;
  }

  // --- movement --------------------------------------------------------------------------------
  /**
   * Moves along a navigator route towards `goal` with acceleration and deceleration.
   * Returns true when the goal (or the closest reachable point) is reached.
   */
  private drive(goal: WorldPoint | null, cruise: number, arriveWithin = 3): boolean {
    const p = this.profile;
    if (!goal) {
      this.speed = Math.max(0, this.speed - p.deceleration * STEP);
      this.advance(this.speed);
      return true;
    }
    if (!this.routeGoal || distance(this.routeGoal, goal) > 6 || this.route.length === 0 && this.replan === 0) {
      if (this.replan === 0 || !this.routeGoal || distance(this.routeGoal, goal) > 24) this.plan(goal);
    }
    if (this.route.length === 0) {
      this.speed = Math.max(0, this.speed - p.deceleration * STEP);
      return true;
    }
    const remaining = this.routeLength();
    if (remaining <= arriveWithin) {
      this.speed = Math.max(0, this.speed - p.deceleration * STEP);
      if (this.speed < 4) {
        this.route = [];
        return true;
      }
    }
    const waypoint = this.route[0]!;
    const desired = angle(this.position, waypoint);
    const diff = wrap(desired - this.heading);
    if (this.speed < 6 && Math.abs(diff) > Math.PI / 3) {
      // Turn on the spot before setting off (plays the turn animation).
      this.turnTowards(desired, p.turnRate * 0.8);
      this.turning = Math.sign(diff);
      this.velocity = { x: 0, y: 0 };
      return false;
    }
    this.turning = 0;
    const braking = Math.sqrt(2 * p.deceleration * Math.max(0, remaining - arriveWithin));
    const target = Math.min(cruise, braking) * (Math.abs(diff) > 1.2 ? 0.55 : 1);
    this.speed = this.speed < target ? Math.min(target, this.speed + p.acceleration * STEP)
      : Math.max(target, this.speed - p.deceleration * STEP);
    this.turnTowards(desired, p.turnRate);
    this.advance(this.speed);
    return false;
  }

  private advance(speed: number): void {
    let budget = speed * STEP;
    if (budget <= 0 || this.route.length === 0) {
      this.velocity = { x: 0, y: 0 };
      return;
    }
    const before = { ...this.position };
    while (budget > 0 && this.route.length > 0) {
      const waypoint = this.route[0]!;
      const d = distance(this.position, waypoint);
      if (d <= budget) {
        this.move(waypoint);
        this.route.shift();
        budget -= d;
      } else {
        const t = budget / d;
        this.move({ x: this.position.x + (waypoint.x - this.position.x) * t, y: this.position.y + (waypoint.y - this.position.y) * t });
        budget = 0;
      }
    }
    this.velocity = { x: (this.position.x - before.x) / STEP, y: (this.position.y - before.y) / STEP };
  }

  private move(next: WorldPoint): void {
    this.travelled += distance(this.position, next);
    this.position = { ...next };
  }

  private plan(goal: WorldPoint): void {
    this.routeGoal = { ...goal };
    this.replan = this.profile.replanSeconds;
    const result = this.navigator.find(this.position, goal);
    this.route = result?.path ?? [];
    this.routeReachesGoal = result?.reachesGoal ?? false;
  }

  private reachable(point: WorldPoint): boolean {
    return !this.habitat.predatorBlockedAt(point) && this.habitat.protectionAt(point) < 1;
  }

  private routeLength(): number {
    let total = 0;
    let from = this.position;
    for (const point of this.route) {
      total += distance(from, point);
      from = point;
    }
    return total;
  }

  private face(point: WorldPoint): void {
    this.turnTowards(angle(this.position, point), this.profile.turnRate);
  }

  private turnTowards(desired: number, rate: number): void {
    const diff = wrap(desired - this.heading);
    const limit = rate * STEP;
    this.heading = wrap(this.heading + Math.max(-limit, Math.min(limit, diff)));
  }

  private change(state: GroundPredatorState, limit: number): void {
    if (state !== this.state) {
      this.route = [];
      this.routeGoal = null;
    }
    this.state = state;
    this.stateSeconds = 0;
    this.stateLimit = limit;
    this.turning = 0;
  }
}
