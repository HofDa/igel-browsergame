import { owlPerch as perch } from '../config/owlOak';
import type { WorldPoint } from '../config/worldData';
import { wx } from '../config/worldLayout';

// Positions are legacy pixels moved into the journey layout by wx (see worldLayout.ts).

export interface EncounterHud {
  name: string;
  cue: string;
  progress: number;
  danger: boolean;
  intro?: boolean;
  bannerSide?: 'left' | 'right';
}
type ReturnPoint = WorldPoint & { message: string; hit?: boolean };
const gap = (p: WorldPoint, q: WorldPoint) => Math.hypot(p.x - q.x, p.y - q.y);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const den = {x: wx(5160), y: 540};

// Cars in the same lane travel in a group. The two gaps drift relative to one another.
export const traffic = [
  { x: wx(4260), speed: 268, period: 7.8, offset: 0 },
  { x: wx(4260), speed: 268, period: 7.8, offset: 1.65 },
  { x: wx(4428), speed: -314, period: 9.6, offset: 2.8 },
  { x: wx(4428), speed: -314, period: 9.6, offset: 4.25 },
  { x: wx(4428), speed: -314, period: 9.6, offset: 5.7 }
];

export class NightCrossing {
  hud: EncounterHud | null = null;
  roadTime = 0;
  roadGapSafe = false;
  passingCar: { pan: number; intensity: number } | null = null;
  cars = traffic.map(c => ({x: c.x, y: -300}));
  private carAnnounced = traffic.map(() => false);
  owl = {...perch, clip: 'owl_scan_s'};
  badger = {...den, clip: 'badger_sniff_w'};
  aim: WorldPoint | null = null;
  origin: WorldPoint | null = null;
  phase = 'idle';
  age = 0;
  noise = 0;
  dodges = 0;
  private boss = '';
  get isOwl() { return this.boss === 'owl'; }
  private still = 0;
  private lastSafeX = wx(4610);
  private fromWest = true;

  constructor(public cleared = 0) {}

  private begin(phase: string) {
    this.phase = phase;
    this.age = 0;
  }

  reset() {
    this.boss = '';
    this.begin('idle');
    this.noise = this.still = this.dodges = 0;
    this.lastSafeX = wx(4610);
    this.aim = this.origin = this.hud = null;
    this.owl = {...perch, clip: 'owl_scan_s'};
    this.badger = {...den, clip: 'badger_sniff_w'};
  }

  step(dt: number, p: WorldPoint, speed: number, cover: boolean, late: boolean, maxSpeed: number): ReturnPoint | undefined {
    this.age += dt;
    this.hud = null;
    this.roadGapSafe = false;
    this.passingCar = null;
    const rate = late ? 0.84 : 1;
    this.roadTime += dt * rate;
    const nearRoad = p.x >= wx(3950) && p.x <= wx(4760);
    for (const [i, car] of this.cars.entries()) {
      const {speed, period, offset} = traffic[i]!;
      const t = (this.roadTime + period - offset) % period;
      car.y = (speed > 0 ? -300 : 1420) + speed * t;
      const ahead = (p.y - car.y) * Math.sign(speed);
      if (ahead > 420 || ahead < -220) {
        this.carAnnounced[i] = false;
      } else if (nearRoad && !this.carAnnounced[i] && ahead <= 260 && ahead >= 40) {
        this.carAnnounced[i] = true;
        const distX = Math.abs(car.x - p.x);
        const intensity = clamp(1 - distX / 440);
        if (intensity > 0.12) {
          this.passingCar = { pan: Math.max(-0.85, Math.min(0.85, (car.x - p.x) / 260)), intensity };
        }
      }
    }

    const next = p.x >= wx(4610) && p.x < wx(4920) && !(this.cleared & 1) ? 'owl'
      : p.x >= wx(4960) && p.x < wx(5310) && !(this.cleared & 2) ? 'badger' : '';
    if (this.boss !== next) {
      this.reset();
      this.boss = next;
      if (next) this.begin('intro');
    }
    if (p.x < wx(4100) || p.x > wx(5490)) return;
    if (p.x < wx(4530)) return this.road(p, maxSpeed, rate);
    if (next === 'owl') return this.listen(p, speed, cover, dt);
    if (next === 'badger') return this.charge(p, dt);
  }

  private road(p: WorldPoint, maxSpeed: number, rate: number): ReturnPoint | undefined {
    if (p.x <= wx(4180)) this.fromWest = true;
    if (p.x >= wx(4500)) this.fromWest = false;
    if (p.x >= wx(4500) || p.x < wx(4140)) return;
    const east = this.fromWest;
    const lane = p.x < wx(4310) ? wx(4260) : p.x > wx(4378) ? wx(4428) : east ? wx(4428) : wx(4260);
    const distance = (lane - p.x) * (east ? 1 : -1);
    const low = p.y >= 512 && p.y <= 608;
    const edge = p.x < wx(4344) ? wx(4204) : wx(4484);
    if (!low && Math.abs(p.x - edge) < 10) {
      return { x: edge + Math.sign(p.x - edge || 1) * 12, y: p.y, message: 'Hoher Bordstein · Folge der Einfahrt.' };
    }
    let next = Infinity;
    for (const [i, car] of this.cars.entries()) {
      const spec = traffic[i]!;
      if (Math.abs(p.x - car.x) < 41 && Math.abs(p.y - car.y) < 62) {
        const island = east ? car.x === wx(4428) : car.x === wx(4260);
        return {x: island ? wx(4344) : east ? wx(4160) : wx(4520), y: 558, hit: true,
          message: island ? 'Zurück auf die Insel!' : 'Knapp entkommen! Warte auf eine Lücke.'};
      }
      if (car.x !== lane) continue;
      const eta = (p.y - car.y) / spec.speed;
      const margin = 68 / Math.abs(spec.speed);
      next = Math.min(next, ((eta < -margin ? eta + spec.period : eta) - margin) / rate);
    }
    const safe = next > (distance + 45) / maxSpeed + 0.35;
    this.roadGapSafe = safe;
    const island = p.x >= wx(4310) && p.x <= wx(4378);
    const onLane = distance < 45;
    const direction = lane === wx(4260) ? '↓' : '↑';
    const first = east ? lane === wx(4260) : lane === wx(4428);
    const cue = !low ? 'Zur abgesenkten Einfahrt'
      : onLane ? (first ? 'Auf der Mittelinsel anhalten' : 'Zügig bis zum Grünstreifen')
      : safe ? (first ? 'Lücke frei · rüber zur Insel' : 'Lücke frei · rüber zum Rand')
      : 'Scheinwerfer nahen · ' + direction;
    this.hud = { name: island ? 'Mittelinsel' : 'Dorfstraße ' + direction,
      progress: clamp((p.x - wx(4180)) / 320), cue, danger: !safe };
  }

  private listen(p: WorldPoint, speed: number, cover: boolean, dt: number): ReturnPoint | undefined {
    const name = 'Der Uhu in der Eiche';
    const progress = clamp((p.x - wx(4640)) / 252);
    let cue = 'Leise schleichen · Nase oder Shift halten';
    if (this.phase === 'intro' && this.age >= 1.9) this.begin('listen');
    if (this.phase === 'listen') {
      const searching = Math.floor(this.age / 3.5) % 2 === 1;
      const noisy = !cover && (speed > 26 || (searching && speed > 1));
      this.noise = clamp(this.noise + dt * (noisy ? (speed > 26 ? 1.45 : 0.86) : -1.6));
      this.owl.clip = searching ? 'owl_target_s' : 'owl_scan_s';
      if (cover) cue = 'In Deckung · Der Uhu verliert dich';
      else if (searching) cue = 'Er lauscht! Stillhalten';
      else if (this.noise > 0.1) cue = 'Zu laut! Stehen bleiben';
      if (this.noise >= 1) {
        this.aim = {...p};
        this.begin('dive');
      }
    }
    if (this.phase === 'dive') {
      cue = 'Sturzflug! Raus aus dem Kreis!';
      const t = clamp((this.age - 0.55) / 0.52);
      const aim = this.aim!;
      this.owl = { x: perch.x + (aim.x - perch.x) * t, y: perch.y + (aim.y - perch.y) * t,
        clip: t ? 'owl_dive_s' : 'owl_takeoff_s' };
      if (t === 1) {
        this.begin('return');
        this.noise = 0;
        if (!cover && gap(p, aim) < 42) return { x: this.lastSafeX, y: 558, hit: true, message: 'Erwischt! Schleiche oder bleib stehen.' };
      }
    } else if (this.phase === 'return') {
      cue = 'Er dreht ab · Leise weiter';
      const t = clamp(this.age / 0.85);
      this.owl = { x: this.aim!.x + (perch.x - this.aim!.x) * t, y: this.aim!.y + (perch.y - this.aim!.y) * t, clip: 'owl_return_n' };
      if (t === 1) { this.aim = null; this.begin('listen'); }
    }
    // A quiet pause at each exposed clearing is required even if a dive misses.
    const stop = this.lastSafeX < wx(4750) ? wx(4750) : wx(4892);
    if (p.x >= stop - 25 && this.phase === 'listen' && (cover || speed < 1)) this.still += dt;
    else this.still = 0;
    if (this.still >= 0.85) {
      this.lastSafeX = stop;
      this.still = 0;
      if (stop === wx(4892)) this.cleared |= 1;
      else cue = 'Geschafft · Weiter zur nächsten Lichtung';
    } else if (p.x >= stop - 25 && this.phase === 'listen') {
      cue = 'Stillhalten · ' + Math.floor(this.still / 0.85 * 100) + ' %';
    }
    this.hud = {name, progress, cue, bannerSide: p.x < perch.x ? 'left' : 'right', danger: this.noise > 0.1 || this.owl.clip === 'owl_target_s', intro: this.phase === 'intro'};
    if (p.x > stop && this.lastSafeX !== stop) return {x: stop, y: p.y, message: ''};
  }

  private charge(p: WorldPoint, dt: number): ReturnPoint | undefined {
    const name = 'Der Dachs am Waldrand';
    let cue = 'Zweimal der roten Spur ausweichen';
    if (this.phase === 'intro') {
      this.badger.y = p.y;
      if (this.age >= 2) this.begin('track');
    }
    if (this.phase === 'track') {
      cue = 'Anlauf ' + (this.dodges + 1) + '/2 · Er wittert dich …';
      this.badger.clip = 'badger_sniff_w';
      if (this.age >= 0.9) {
        this.origin = {x: this.badger.x, y: this.badger.y};
        this.aim = {...p};
        this.begin('warn');
      }
    }
    if (this.phase === 'warn') {
      cue = 'Jetzt ausweichen! Raus aus der Spur';
      this.badger.clip = 'badger_alert_w';
      if (this.age >= (this.dodges ? 1.05 : 1.45)) this.begin('rush');
    }
    if (this.phase === 'rush') {
      const a = this.origin!, b = this.aim!;
      const t = clamp(this.age / 0.65);
      this.badger = {x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t,
        clip: b.x < a.x ? 'badger_run_w' : 'badger_run_e'};
      cue = 'Aus der Spur!';
      if (gap(this.badger, p) < 40) {
        this.reset();
        return {x: wx(4938), y: 555, hit: true, message:'Erwischt! Warte auf die rote Spur, dann lauf quer.'};
      }
      if (t === 1) {
        this.dodges++;
        this.begin('rest');
        this.aim = null;
        if (this.dodges === 2) this.cleared |= 2;
      }
    }
    if (this.phase === 'rest') {
      cue = 'Geschafft! Gleich kommt der zweite Anlauf';
      this.badger.clip = 'badger_rest_w';
      if (this.age > 1.2) {
        this.badger.clip = 'badger_walk_e';
        const d = Math.max(1, gap(this.badger, den));
        this.badger.x += (den.x - this.badger.x) * Math.min(1, dt * 146 / d);
        this.badger.y += (den.y - this.badger.y) * Math.min(1, dt * 146 / d);
        if (d < 4) this.begin('track');
      }
    }
    this.hud = {name, cue, progress: this.dodges / 2, danger: this.phase === 'warn' || this.phase === 'rush', intro: this.phase === 'intro'};
    if (p.x > wx(5230) && !(this.cleared & 2)) return {x: wx(5230), y: p.y, message: ''};
  }
}
