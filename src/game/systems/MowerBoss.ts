import type { WorldPoint } from '../config/worldData';
import type { EncounterHud } from './NightCrossing';
import { wx } from '../config/worldLayout';

export const MOWER_CLEAR = 4;
export const gate = {x: wx(3894), y: 508};
export const refuges = [
  {x: wx(3335), y: 730}, {x: wx(3510), y: 580}, {x: wx(3680), y: 630}, {x: wx(3824), y: 610}
];
const lanes = [wx(3420), wx(3590), wx(3750)];
const north = 410, south = 720;
const name = 'Ein Brummen im Gras';
const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(a.x - b.x, a.y - b.y);

export type MowerEvent = 'intro' | 'sweep' | 'refuge' | 'escape' | 'timeout' | 'hit' | 'clear';

/** Each refuge advances the mower to the next strip of lawn. The gate opens after strip three. */
export class MowerBoss {
  hud: EncounterHud | null = null;
  checkpoint = 0;
  x = lanes[0]!;
  y = south;
  direction = -1;
  phase: 'idle' | 'intro' | 'turn' | 'sweep' | 'escape' | 'clear' = 'idle';
  remaining = 0;
  private traversed = false;

  constructor(private readonly speed: number, private readonly radius: number) {}

  get target() { return refuges[this.checkpoint + 1] ?? gate; }
  get lane() { return lanes[this.checkpoint] ?? lanes[2]!; }
  get safe() { return refuges[this.checkpoint]!; }
  get velocity() { return this.speed + this.checkpoint * 35; }

  reset() {
    this.phase = 'idle';
    this.hud = null;
    this.checkpoint = 0;
    this.x = this.lane;
    this.y = south;
    this.direction = -1;
    this.traversed = false;
  }

  private prepare() {
    this.phase = 'turn';
    this.remaining = 0.95;
    this.traversed = false;
  }

  step(dt: number, p: WorldPoint): MowerEvent | undefined {
    if (this.phase === 'clear') return;
    if (p.x < wx(3290) || p.x > wx(3910)) {
      if (this.phase !== 'idle') this.reset();
      return;
    }
    let event: MowerEvent | undefined;
    if (this.phase === 'idle') {
      this.phase = 'intro';
      this.remaining = 2.2;
      event = 'intro';
    }
    this.remaining -= dt;
    if (this.phase === 'intro' && this.remaining <= 0) this.prepare();
    if (this.phase === 'escape') {
      if (p.x >= wx(3888) && Math.abs(p.y - gate.y) <= 27) {
        this.phase = 'clear';
        this.hud = null;
        return 'clear';
      }
      if (this.remaining <= 0) {
        this.checkpoint = 2;
        this.prepare();
        event = 'timeout';
      } else {
        this.hud = {name, progress: this.remaining / 4.5, danger: true,
          cue: 'Durch das Igeltor! · ' + this.remaining.toFixed(1) + ' s'};
        return;
      }
    }
    if (this.phase === 'turn') {
      const dx = this.lane - this.x;
      // Change strips only at the lawn edge, never through an earned refuge.
      if (dx && this.y !== north && this.y !== south) {
        this.y = Math.max(north, Math.min(south, this.y + this.direction * dt * this.velocity));
        if (this.y === north || this.y === south) this.direction *= -1;
      } else {
        this.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 220);
      }
      if (this.remaining <= 0 && this.x === this.lane) {
        this.phase = 'sweep';
        event = 'sweep';
      }
    }
    if (this.phase === 'sweep') {
      this.y += this.direction * this.velocity * dt;
      if (this.y >= south || this.y <= north) {
        this.y = this.direction > 0 ? south : north;
        this.direction *= -1;
        this.phase = 'turn';
        this.remaining = 0.8;
      }
      if (this.direction > 0 ? this.y >= this.target.y : this.y <= this.target.y) this.traversed = true;
    }
    if (this.phase !== 'intro' && distance(p, this) < this.radius) {
      this.prepare();
      event = 'hit';
    }
    if (!event && this.traversed && distance(p, this.target) <= 29) {
      this.checkpoint++;
      if (this.checkpoint === 3) {
        this.phase = 'escape';
        this.remaining = 4.5;
        this.hud = {name, cue: 'Jetzt durch das Igeltor!', progress: 1, danger: true};
        return 'escape';
      }
      this.prepare();
      event = 'refuge';
    }
    const ahead = (p.y - this.y) * this.direction;
    const danger = this.phase === 'sweep' && Math.abs(p.x - this.x) < 112 && ahead > -30 && ahead < this.velocity;
    const cue = this.phase === 'intro' ? 'Drei Zufluchten · Einrollen hilft nicht'
      : distance(p, this.target) <= 29 ? 'In Deckung · Vorbeifahrt abwarten'
      : danger ? 'Raus aus der Mähspur!'
      : this.phase === 'turn' ? 'Er wendet · Richtung beachten'
      : 'Zur Zuflucht ' + (this.checkpoint + 1) + '/3';
    this.hud = {name, cue, progress: this.checkpoint / 3, danger, intro: this.phase === 'intro'};
    return event;
  }
}
