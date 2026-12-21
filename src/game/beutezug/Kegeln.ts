export const STEP = 1/180;
export const START = 550;
export const DECK = 145;
export const CENTER = 174;

function body(x:number,y:number,r:number) {
  return {x,y,r,vx:0,vy:0,spin:0,down:false};
}
export type Roller = ReturnType<typeof body>;

function rack() {
  const pins: Roller[] = [];
  for (let row=-2;row<=2;row++) {
    const n = 2-Math.abs(row);
    for (let i=-n;i<=n;i+=2) pins.push(body(CENTER+i*43,DECK+row*40,15));
  }
  return pins;
}

/** Three short rounds of ninepin clearance. Fallen cones stay in play until the roll ends. */
export class Kegeln {
  round = 1;
  attempt = 1;
  score = 0;
  pins = rack();
  ball = body(CENTER,START,24);
  moving = false;
  done = false;
  gutter = false;
  message = '';
  cleared = false;
  private elapsed = 0;
  private before = 9;

  roll(target:number, power:number) {
    if (this.done || this.moving || !Number.isFinite(target+power)) return;
    this.before = this.pins.length;
    this.moving = true;
    this.elapsed = 0;
    this.gutter = false;
    this.ball.vy = -(360+Math.max(0,Math.min(1,power))*600);
    this.ball.vx = -this.ball.vy*(target-this.ball.x)/(START-DECK);
  }

  step() {
    if (!this.moving) return;
    this.elapsed += STEP;
    const ball = this.ball;
    const bodies = [ball,...this.pins];
    for (const b of bodies) {
      b.x += b.vx*STEP;
      b.y += b.vy*STEP;
      b.spin += Math.hypot(b.vx,b.vy)*STEP/b.r;
      if (b === ball) {
        if (b.x < 52 || b.x > 296) {
          this.gutter = true;
          b.x = b.x < CENTER ? 38 : 310;
          b.vx = 0;
        }
      } else {
        b.vx *= 0.982;
        b.vy *= 0.982;
      }
    }
    for (let i=0;i<bodies.length;i++) {
      const a = bodies[i]!;
      if (a === ball && this.gutter) continue;
      for (let j=i+1;j<bodies.length;j++) {
        const b = bodies[j]!;
        const d = Math.hypot(b.x-a.x,b.y-a.y);
        if (!d || d >= a.r+b.r) continue;
        const nx = (b.x-a.x)/d, ny = (b.y-a.y)/d;
        const closing = (a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
        if (closing <= 0) continue;
        const inverseMass = a === ball ? 0.22 : 1;
        const impulse = 1.68*closing/(1+inverseMass);
        if (impulse < 42 && (!a.down || !b.down)) continue;
        a.vx -= nx*impulse*inverseMass;
        a.vy -= ny*impulse*inverseMass;
        b.vx += nx*impulse;
        b.vy += ny*impulse;
        if (a !== ball) a.down = true;
        b.down = true;
      }
    }
    if (this.elapsed > 2.8 || (ball.y < -28 && this.pins.every(p => Math.hypot(p.vx,p.vy)<32))) {
      this.settle();
    }
  }

  private settle() {
    this.moving = false;
    this.pins = this.pins.filter(p => !p.down);
    const count = this.before-this.pins.length;
    this.score += count;
    this.cleared = this.pins.length === 0;
    this.message = count===9 ? 'Alle Neune!' : !this.pins.length ? 'Abgeräumt!' :
      count ? '+'+count+' Holz' : this.gutter ? 'Rinne!' : 'Vorbei!';
    if (this.pins.length && this.attempt === 1) this.attempt++;
    else if (this.round === 3) { this.done = true; return; }
    else {
      this.round++;
      this.attempt = 1;
      this.pins = rack();
    }
    this.ball = body([CENTER,105,243][this.round-1]!,START,24);
  }
}
