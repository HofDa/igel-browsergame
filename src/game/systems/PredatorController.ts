import type { WorldPoint } from '../config/worldData';
import type { HabitatCoverSystem } from './HabitatCoverSystem';
import { PredatorPerceptionSystem, type PredatorReading, type PredatorSenses, type PredatorTarget } from './PredatorPerceptionSystem';

export type PredatorState = 'perched' | 'scanning' | 'investigating' | 'targeting' | 'attacking' | 'disengaging' | 'returning';
export type PredatorOutcome = 'hit' | 'evaded' | 'covered';
export interface PredatorPerch {
  id: string;
  position: WorldPoint;
  facing: number;
  height: number;
}

export interface PredatorProfile extends PredatorSenses {
  prepareSeconds: number;
  confirmSeconds: number;
  lostSightSeconds: number;
  perchedSeconds: number;
  investigateSeconds: number;
  perchChangeSeconds: number;
  cooldownSeconds: number;
  attackSpeed: number;
  returnSpeed: number;
  liftSeconds: number;
  hitRadius: number;
  correctionBudget: number;
  correctionSpeed: number;
  turnRate: number;
}

export interface PredatorSnapshot {
  state: PredatorState;
  position: WorldPoint;
  height: number;
  heading: number;
  perch: PredatorPerch;
  attention: number;
  lastSeen: WorldPoint | null;
  heardArea: WorldPoint | null;
  attackAim: WorldPoint | null;
  attackOrigin: WorldPoint | null;
  stateSeconds: number;
  cooldown: number;
  elapsed: number;
  attackStarts: number;
  perchDeparture: boolean;
  outcome: PredatorOutcome | null;
  reading: PredatorReading | null;
}

const STEP = 1 / 120;
const YAW_ARC = 0.55;
const PROTECTION = 0.8;
const distance = (a: WorldPoint, b: WorldPoint): number => Math.hypot(a.x - b.x, a.y - b.y);
const angle = (a: WorldPoint, b: WorldPoint): number => Math.atan2(b.y - a.y, b.x - a.x);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function stepToward(from: WorldPoint, to: WorldPoint, max: number): WorldPoint {
  const d = distance(from, to);
  const t = d === 0 ? 1 : Math.min(1, max / d);
  return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) };
}

function nearestOnPath(from: WorldPoint, to: WorldPoint, point: WorldPoint): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy || 1)));
}

/** Fixed-step predator decisions. Perception may use sound to orient, visual confirmation gates normal attacks. */
export class PredatorController {
  public readonly profile: PredatorProfile;
  private readonly defaults: PredatorProfile;
  private readonly senses: PredatorPerceptionSystem;
  private perchIndex = 0;
  private state: PredatorState = 'perched';
  private position: WorldPoint;
  private heading: number;
  private height: number;
  private elapsed = 0;
  private stateSeconds = 0;
  private cooldown = 0;
  private accumulator = 0;
  private confirmation = 0;
  private lostSight = 0;
  private attention = 0;
  private lastSeen: WorldPoint | null = null;
  private heardArea: WorldPoint | null = null;
  private aim: WorldPoint | null = null;
  private origin: WorldPoint | null = null;
  private launchHeight = 0;
  private flightDuration = 0;
  private remainingCorrection = 0;
  private reading: PredatorReading | null = null;
  private attackStarts = 0;
  private outcome: PredatorOutcome | null = null;
  private forced = false;
  private returningFromPerch = false;

  constructor(private readonly habitat: HabitatCoverSystem, public readonly perches: readonly PredatorPerch[],
    profile: PredatorProfile) {
    if (perches.length === 0) throw new Error('A predator requires at least one perch.');
    this.defaults = { ...profile };
    this.profile = { ...profile };
    this.senses = new PredatorPerceptionSystem(habitat);
    this.position = { ...this.perch.position };
    this.heading = this.perch.facing;
    this.height = this.perch.height;
  }

  public get perch(): PredatorPerch { return this.perches[this.perchIndex]!; }

  public snapshot(): PredatorSnapshot {
    return {
      state: this.state, position: { ...this.position }, height: this.height, heading: this.heading, perch: this.perch,
      attention: this.attention, lastSeen: this.lastSeen, heardArea: this.heardArea, attackAim: this.aim,
      attackOrigin: this.origin, stateSeconds: this.stateSeconds, elapsed: this.elapsed, cooldown: this.cooldown,
      attackStarts: this.attackStarts, perchDeparture: this.state === 'returning' && this.returningFromPerch,
      outcome: this.outcome, reading: this.reading
    };
  }

  public reset(): void {
    Object.assign(this.profile, this.defaults);
    this.perchIndex = 0;
    this.position = { ...this.perch.position };
    this.heading = this.perch.facing;
    this.height = this.perch.height;
    this.change('perched');
    this.elapsed = this.cooldown = this.accumulator = this.confirmation = this.attention = this.attackStarts = 0;
    this.lastSeen = this.heardArea = this.aim = this.origin = null;
    this.outcome = null;
    this.reading = null;
    this.forced = this.returningFromPerch = false;
  }

  public investigate(point: WorldPoint): void {
    if (this.onPerch() && this.state !== 'targeting') {
      this.heardArea = { ...point };
      this.attention = Math.max(this.attention, 0.55);
      this.change('investigating');
    }
  }

  public stageAttack(point: WorldPoint): void {
    if (!this.onPerch() || this.state === 'targeting') return;
    this.lastSeen = { ...point };
    this.forced = true;
    this.change('targeting');
  }

  public switchPerch(): void {
    if (!this.onPerch() || this.perches.length < 2) return;
    this.perchIndex = (this.perchIndex + 1) % this.perches.length;
    this.beginReturn(true);
  }

  public update(seconds: number, target: PredatorTarget): PredatorOutcome | null {
    this.accumulator += Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    let outcome: PredatorOutcome | null = null;
    while (this.accumulator + 1e-9 >= STEP) {
      this.accumulator = Math.max(0, this.accumulator - STEP);
      this.elapsed += STEP;
      this.stateSeconds += STEP;
      this.cooldown = Math.max(0, this.cooldown - STEP);
      const next = this.tick(target);
      if (next) outcome = next;
    }
    return outcome;
  }

  private tick(target: PredatorTarget): PredatorOutcome | null {
    if (this.state === 'attacking') return this.attack(target);
    if (this.state === 'disengaging') {
      this.height = lerp(this.launchHeight, this.perch.height + 7, Math.min(1, this.stateSeconds / this.profile.liftSeconds));
      if (this.stateSeconds >= this.profile.liftSeconds) this.beginReturn(false);
      return null;
    }
    if (this.state === 'returning') {
      this.returnToPerch();
      return null;
    }

    this.observe(target);
    switch (this.state) {
      case 'perched':
        if (this.stateSeconds >= this.profile.perchedSeconds) this.change('scanning');
        break;
      case 'scanning':
        this.turn(this.perch.facing + Math.sin(this.stateSeconds * 1.25) * YAW_ARC);
        if (this.stateSeconds >= this.profile.perchChangeSeconds) this.switchPerch();
        break;
      case 'investigating': {
        const location = this.reading?.visible ? this.lastSeen : this.heardArea ?? this.lastSeen;
        if (location) this.turn(angle(this.position, location));
        if (this.stateSeconds >= this.profile.investigateSeconds) {
          this.heardArea = null;
          this.change('scanning');
        }
        break;
      }
      case 'targeting':
        this.prepare(target);
        break;
    }
    return null;
  }

  private observe(target: PredatorTarget): void {
    const reading = this.senses.sample(this.position, this.height, this.heading, target, this.profile);
    this.reading = reading;
    this.attention += (reading.combined - this.attention) * STEP * 4;
    if (reading.visible) this.lastSeen = { ...target.position };
    if (reading.heardArea) this.heardArea = reading.heardArea;
    this.confirmation = reading.visible ? this.confirmation + STEP * (1 + reading.hearing * 0.65) : 0;
    if (this.state === 'targeting') return;
    if (this.confirmation >= this.profile.confirmSeconds && this.cooldown === 0) {
      this.change('targeting');
    } else if (reading.heard && this.state !== 'investigating') {
      this.change('investigating');
    }
  }

  private prepare(target: PredatorTarget): void {
    if (!this.lastSeen) {
      this.change('scanning');
      return;
    }
    this.turn(angle(this.position, this.lastSeen));
    this.lostSight = this.reading?.visible || this.forced ? 0 : this.lostSight + STEP;
    if (this.lostSight >= this.profile.lostSightSeconds) {
      this.change('investigating');
      return;
    }
    if (this.stateSeconds < this.profile.prepareSeconds) return;
    if ((!this.reading?.visible && !this.forced) || this.habitat.protectionAt(target.position) >= PROTECTION) {
      this.forced = false;
      this.cooldown = this.profile.cooldownSeconds * 0.4;
      this.change('scanning');
      return;
    }

    const speed = Math.hypot(target.velocity.x, target.velocity.y);
    const lead = this.forced ? 0 : Math.min(0.13, 12 / (speed || 1));
    this.aim = { x: this.lastSeen.x + target.velocity.x * lead, y: this.lastSeen.y + target.velocity.y * lead };
    this.origin = { ...this.position };
    this.launchHeight = this.height;
    this.flightDuration = Math.max(0.25, distance(this.position, this.aim) / this.profile.attackSpeed);
    this.remainingCorrection = this.profile.correctionBudget;
    this.attackStarts++;
    this.outcome = null;
    this.forced = false;
    this.change('attacking');
  }

  private attack(target: PredatorTarget): PredatorOutcome | null {
    const aim = this.aim!;
    if (this.habitat.protectionAt(target.position) >= PROTECTION) return this.disengage('covered');
    const visible = this.senses.sample(this.position, this.height, this.heading, target, this.profile).visible;
    if (visible && this.remainingCorrection > 0 && this.stateSeconds < this.flightDuration * 0.78) {
      const corrected = stepToward(aim, target.position, Math.min(this.remainingCorrection, this.profile.correctionSpeed * STEP));
      this.remainingCorrection -= distance(aim, corrected);
      this.aim = corrected;
    }

    const next = stepToward(this.position, this.aim!, this.profile.attackSpeed * STEP);
    const until = Math.max(0, 1 - this.stateSeconds / this.flightDuration);
    const height = this.launchHeight * until ** 1.18;
    this.heading = angle(this.position, this.aim!);
    if (this.habitat.blocksFlight(this.position, next, this.height, height)) return this.disengage('covered');
    const sample = nearestOnPath(this.position, next, target.position);
    const closest = { x: lerp(this.position.x, next.x, sample), y: lerp(this.position.y, next.y, sample) };
    this.position = next;
    this.height = height;
    if (height < 12 && distance(closest, target.position) <= this.profile.hitRadius) return this.disengage('hit');
    if (distance(next, this.aim!) < 1 || this.stateSeconds > this.flightDuration + 0.28) return this.disengage('evaded');
    return null;
  }

  private disengage(outcome: PredatorOutcome): PredatorOutcome {
    this.outcome = outcome;
    this.launchHeight = this.height;
    this.cooldown = this.profile.cooldownSeconds;
    this.change('disengaging');
    return outcome;
  }

  private beginReturn(fromPerch: boolean): void {
    this.returningFromPerch = fromPerch;
    this.launchHeight = this.height;
    this.confirmation = 0;
    this.change('returning');
  }

  private returnToPerch(): void {
    const left = distance(this.position, this.perch.position);
    if (left < 1) {
      this.position = { ...this.perch.position };
      this.height = this.perch.height;
      this.heading = this.perch.facing;
      this.aim = this.origin = this.heardArea = null;
      this.change('perched');
      return;
    }
    this.heading = angle(this.position, this.perch.position);
    if (this.returningFromPerch && this.stateSeconds < 0.22) {
      this.height = this.launchHeight + this.stateSeconds * 24;
      return;
    }
    this.height = this.perch.height + Math.min(8, left * 0.23);
    this.position = stepToward(this.position, this.perch.position, this.profile.returnSpeed * STEP * (left < 19 ? 0.65 : 1));
  }

  private turn(desired: number): void {
    const diff = Math.atan2(Math.sin(desired - this.heading), Math.cos(desired - this.heading));
    const limit = this.profile.turnRate * STEP;
    this.heading += Math.max(-limit, Math.min(limit, diff));
  }

  private change(state: PredatorState): void {
    this.state = state;
    this.stateSeconds = this.lostSight = 0;
  }

  private onPerch(): boolean {
    return this.state === 'perched' || this.state === 'scanning' || this.state === 'investigating' || this.state === 'targeting';
  }
}
