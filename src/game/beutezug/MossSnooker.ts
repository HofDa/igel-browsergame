/** A short solo frame. Units are table pixels, independent of display size and orientation. */
export const WIDTH = 640, HEIGHT = 348, EDGE = 36, R = 14, POCKET = 24;
export const HOLES = [EDGE, HEIGHT - EDGE].flatMap(y =>
  [EDGE, WIDTH / 2, WIDTH - EDGE].map(x => ({ x, y })));
export const NAMES = ['Weiß', 'Rot', 'Gelb', 'Blau', 'Violett'];
export const COLORS = ['#fff0c8', '#ff5544', '#ffd039', '#52bcff', '#d090ff'];
export interface Point { x: number; y: number }
export interface Bug extends Point {
  value: number;
  vx: number;
  vy: number;
  roll: number;
  home: Point;
  out: boolean;
}
function bug(value: number, x: number, y: number): Bug {
  return {value, x, y, home:{x,y}, vx:0, vy:0, roll:0, out:false};
}
export type Knock = 'strike' | 'hit' | 'pot' | 'foul';
export class MossFrame {
  readonly cue = bug(0, 159, 174);
  readonly balls = [this.cue, bug(1, 420, 98), bug(1, 368, 216), bug(1, 477, 245),
    bug(2, 159, 84), bug(3, 287, 185), bug(4, 524, 163)];
  shots = 0;
  score = 0;
  moving = false;
  message = '';
  private freeColour = false;
  private shotTarget = 0;
  private first?: Bug;
  private sunk: Bug[] = [];

  private readonly sound: (kind: Knock) => void;
  constructor(sound: (kind: Knock) => void = () => {}) { this.sound = sound; }

  get target(): number {
    if (this.moving) return this.shotTarget;
    if (this.freeColour) return -1;
    return this.balls.find(b => b.value && !b.out)?.value ?? 0;
  }

  legal(b: Bug, target = this.target) {
    return target < 0 ? b.value > 1 : b.value === target;
  }

  shoot(angle: number, power: number) {
    if (this.moving || !this.target || !Number.isFinite(angle + power) || power <= 0) return;
    this.shotTarget = this.target;
    this.shots++;
    this.moving = true;
    this.first = undefined;
    this.sunk = [];
    this.message = '';
    const speed = 140 + Math.min(power, 1) * 840;
    this.cue.vx = Math.cos(angle) * speed;
    this.cue.vy = Math.sin(angle) * speed;
    this.sound('strike');
  }

  /** First contact of a swept cue ball. Also used for the ghost and the outgoing guide. */
  trace(angle: number) {
    const {x,y} = this.cue;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const limit = EDGE + R;
    let length = Math.min(
      dx ? ((dx > 0 ? WIDTH - limit : limit) - x) / dx : Infinity,
      dy ? ((dy > 0 ? HEIGHT - limit : limit) - y) / dy : Infinity
    );
    let hit: Bug | undefined;
    for (const b of this.balls) {
      if (!b.value || b.out) continue;
      const along = (b.x-x)*dx + (b.y-y)*dy;
      const side = (b.x-x)*dy - (b.y-y)*dx;
      if (along <= 0 || Math.abs(side) >= 2*R) continue;
      const d = along - Math.sqrt(4*R*R - side*side);
      if (d < length) { length = Math.max(0,d); hit = b; }
    }
    return { x:x+dx*length, y:y+dy*length, hit };
  }

  /** Tap a shell to line up a cut towards the best unobstructed pocket. */
  aimAt(ball: Bug) {
    const c = this.cue;
    let best = Math.atan2(ball.y-c.y, ball.x-c.x);
    let quality = 0;
    for (const h of HOLES) {
      // Aim for the pocket mouth where the shell's centre clears both cushions.
      const hx = h.x + Math.sign(WIDTH/2-h.x)*R, hy = h.y + Math.sign(HEIGHT/2-h.y)*R;
      const length = Math.hypot(hx-ball.x, hy-ball.y);
      const dx = (hx-ball.x)/length, dy = (hy-ball.y)/length;
      const x = ball.x-2*R*dx, y = ball.y-2*R*dy;
      const angle = Math.atan2(y-c.y,x-c.x);
      const score = Math.cos(angle)*dx + Math.sin(angle)*dy - length/1700;
      if (score <= quality || this.trace(angle).hit !== ball) continue;
      if (this.balls.some(b => {
        if (b === ball || b.out || !b.value) return false;
        const t = (b.x-ball.x)*dx + (b.y-ball.y)*dy;
        return t > 0 && t < length && Math.abs((b.x-ball.x)*dy-(b.y-ball.y)*dx) < 2*R;
      })) continue;
      quality = score;
      best = angle;
    }
    return best;
  }

  /** Fixed 180 Hz steps keep the fastest shot below half a radius per tick. */
  step() {
    if (!this.moving) return;
    const dt = 1/180;
    for (const b of this.balls) {
      if (b.out) continue;
      const speed = Math.hypot(b.vx,b.vy);
      b.x += b.vx*dt;
      b.y += b.vy*dt;
      b.roll += (b.vx + b.vy*0.68)*dt/R;
      if (HOLES.some(h => Math.hypot(b.x-h.x, b.y-h.y) < POCKET)) {
        b.out = true;
        b.vx = b.vy = 0;
        this.sunk.push(b);
        this.sound('pot');
        continue;
      }
      const drag = speed ? Math.max(0, 1 - dt*(185/speed + 0.26)) : 0;
      b.vx *= drag;
      b.vy *= drag;
      const e = EDGE + R;
      if (b.x < e || b.x > WIDTH-e) {
        b.x = Math.min(WIDTH-e, Math.max(e,b.x));
        b.vx *= -0.78;
      }
      if (b.y < e || b.y > HEIGHT-e) {
        b.y = Math.min(HEIGHT-e, Math.max(e,b.y));
        b.vy *= -0.78;
      }
    }
    for (let i=0; i<this.balls.length; i++) {
      const a = this.balls[i]!;
      if (a.out) continue;
      for (let j=i+1; j<this.balls.length; j++) {
        const b = this.balls[j]!;
        if (b.out) continue;
        const d = Math.hypot(b.x-a.x, b.y-a.y);
        if (d >= 2*R || !d) continue;
        // Rewind the relative motion to contact for an accurate cut at high speeds.
        const x = b.x-a.x, y = b.y-a.y;
        const vx = a.vx-b.vx, vy = a.vy-b.vy;
        const dot = x*vx + y*vy;
        const gap = 4*R*R - d*d;
        const rewind = dot > 0 ? Math.min(dt, gap/(dot+Math.sqrt(dot*dot+(vx*vx+vy*vy)*gap))) : 0;
        const norm = Math.hypot(x+vx*rewind,y+vy*rewind);
        const nx = (x+vx*rewind)/norm, ny = (y+vy*rewind)/norm;
        const shift = (2*R-d)/2;
        a.x -= nx*shift; a.y -= ny*shift;
        b.x += nx*shift; b.y += ny*shift;
        const impulse = ((a.vx-b.vx)*nx + (a.vy-b.vy)*ny)*0.98;
        if (impulse <= 0) continue;
        if (a === this.cue && !this.first) this.first = b;
        a.vx -= nx*impulse; a.vy -= ny*impulse;
        b.vx += nx*impulse; b.vy += ny*impulse;
        if (impulse > 85) this.sound('hit');
      }
    }
    if (!this.balls.some(b => b.vx || b.vy)) this.settle();
  }

  private respot(b: Bug) {
    const free = (x:number,y:number) => this.balls.every(o => o.out || Math.hypot(o.x-x,o.y-y) > 2*R+1);
    let {x,y} = b.home;
    for (let i=0; !free(x,y); i++) { x = 95 + i*48; y = HEIGHT/2; }
    Object.assign(b, {x,y,out:false,roll:0});
  }

  private settle() {
    this.moving = false;
    const target = this.shotTarget;
    const foul = !this.first || !this.legal(this.first,target) ||
      this.sunk.some(b => !this.legal(b,target)) || (target !== 1 && this.sunk.length > 1);
    if (foul) {
      for (const b of this.sunk) this.respot(b);
      const penalty = Math.min(2,this.score);
      this.score -= penalty;
      this.message = this.sunk.includes(this.cue) ? 'Weiße im Loch!' : !this.first ? 'Vorbei!' : 'Falsche Farbe!';
      if (penalty) this.message += ' −' + penalty;
      this.sound('foul');
    } else {
      const points = this.sunk.reduce((sum,b) => sum+b.value,0);
      this.score += points;
      this.message = points ? '+' + points : 'Knapp!';
      if (this.freeColour) for (const b of this.sunk) this.respot(b);
    }
    this.freeColour = !foul && target === 1 && !!this.sunk.length;
  }
}
