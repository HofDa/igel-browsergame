import * as Phaser from 'phaser';
import type { JobState } from './BeutezugState';
import { COMMON_TOAD_SHEET } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from '../art/spriteFrameHelper';
import {
  aroundStones, COUNT_REACH, drawnIn, HEART, KEEPER, LARCH_MEADOW, LIGHT_PATH, MANDLN, TOAD_TALKS, WHISPERS, type MandlKind
} from './MandlnStory';
import type { DialogueBeat } from './QuestSystem';

const SPRITE: Record<MandlKind, string> = {
  breit: SCENERY_SPRITES.mandlBreit, lang: SCENERY_SPRITES.mandlLang, arme: SCENERY_SPRITES.mandlArme,
  paar: SCENERY_SPRITES.mandlPaar, klein: SCENERY_SPRITES.mandlKlein
};
const FOG_KEY = 'mandln-fog', PUFF_KEY = 'mandln-puff', GLOW_KEY = 'mandln-glow';
/** The fog lies over everything in the world, only the light shines through. */
const FOG_DEPTH = 2160;
const FOG_SIZE = 2800;

export interface MandlnHooks {
  reducedMotion: boolean;
  counted: (n: number) => void;
  allCounted: () => void;
  arrived: () => void;
  /** Hidden by the fog, the two are set down in front of the small cairn, so that nobody sits on it. */
  gather: (x: number, y: number) => void;
  /** Tones: a stone that is counted, the hum in the fog, the light moving on. */
  tone: (kind: 'count' | 'hum' | 'light' | 'heart', step: number) => void;
  text: (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
}

interface Mandl { home: { x: number; y: number }; sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; lit: number; counted: boolean }

/** The stone men on the larch meadow, the fog that comes when they are counted, and the light in it. */
export class MandlnMeadow {
  /** open: nobody asked yet · count · fog: follow the light · heart: among them · lifting · done */
  public stage: 'open' | 'count' | 'fog' | 'heart' | 'lifting' | 'done';
  private readonly stones: Mandl[] = [];
  private readonly toad: Phaser.GameObjects.Sprite;
  private readonly needles: Phaser.GameObjects.Graphics;
  private readonly falling = Array.from({ length: 12 }, (_, i) => ({ x: (i * 97) % 340, y: (i * 61) % 250, sway: i * 1.7 }));
  private readonly small: Phaser.GameObjects.Image[] = [];
  private veil: Phaser.GameObjects.Image | null = null;
  private white: Phaser.GameObjects.Rectangle | null = null;
  private puffs: { img: Phaser.GameObjects.Image; vx: number }[] = [];
  private wisp: { core: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image; x: number; y: number; at: number } | null = null;
  private fog = 0;
  private hole = 1;
  private whiteness = 0;
  /** A moment in which the fog swallows everything; `swap` happens while nothing can be seen. */
  private blink: { t: number; hold: number; swap: () => void; then: () => void } | null = null;
  private clock = 0;
  private stillSec = 0;
  private humSec = 3;
  private chats = 0;

  constructor(private readonly scene: Phaser.Scene, done: boolean, private readonly hooks: MandlnHooks) {
    this.stage = done ? 'done' : 'open';
    this.paintTextures();
    for (const m of MANDLN) {
      const sprite = this.still(SPRITE[m.kind], m.x, m.y).setFlipX(Boolean(m.flip));
      const glow = scene.add.image(m.x, m.y, GLOW_KEY).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.stones.push({ home: { x: m.x, y: m.y }, sprite, glow, lit: 0, counted: false });
      this.place(this.stones[this.stones.length - 1]!, m.x, m.y);
    }
    const sheet = COMMON_TOAD_SHEET;
    scene.add.ellipse(KEEPER.x, KEEPER.y + 2, sheet.footprint!.width * 1.2, 7, 0x0b1214, 0.36).setDepth(KEEPER.y - 1);
    this.toad = scene.add.sprite(KEEPER.x, KEEPER.y, sheet.key).setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height).setDepth(KEEPER.y);
    setSpriteWorldScale(this.toad);
    this.toad.anims.createFromAseprite(sheet.key);
    this.needles = scene.add.graphics().setDepth(2100);
    if (done) this.showPrivateOnes(true);
  }

  private still(key: string, x: number, y: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, key).setOrigin(0.5, 0.94).setDepth(y);
  }

  private place(m: Mandl, x: number, y: number): void {
    m.sprite.setPosition(x, y).setDepth(y);
    m.glow.setPosition(x, y - m.sprite.displayHeight * 0.86).setDepth(y + 1);
  }

  /** The small spiny one in the middle, and later its neighbour with the tail. */
  private showPrivateOnes(both: boolean): void {
    if (!this.small.length) this.small.push(this.still(SCENERY_SPRITES.mandlIgel, HEART.x, HEART.y));
    if (!both || this.small.length > 1) return;
    this.small.push(
      this.still(SCENERY_SPRITES.mandlStein, HEART.x + 7, HEART.y - 29).setDepth(HEART.y + 1),
      this.still(SCENERY_SPRITES.mandlMarder, HEART.x + 66, HEART.y + 7)
    );
  }

  /** Soft shapes no pixel sprite can give: the fog with its clearing, one bank of it, one light. */
  private paintTextures(): void {
    const paint = (key: string, size: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
      if (this.scene.textures.exists(key)) return;
      const tex = this.scene.textures.createCanvas(key, size, size);
      if (!tex) return;
      draw(tex.context);
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    };
    const radial = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stops: readonly (readonly [number, string])[]) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      for (const [at, col] of stops) g.addColorStop(at, col);
      ctx.fillStyle = g;
    };
    paint(FOG_KEY, 1024, ctx => {
      const px = (world: number) => world / (FOG_SIZE / 2);
      radial(ctx, 512, 512, 512, [
        [0, 'rgba(112,126,138,0)'], [px(38), 'rgba(112,126,138,.05)'], [px(72), 'rgba(116,130,143,.42)'], [px(112), 'rgba(124,138,150,.82)'],
        [px(170), 'rgba(134,148,160,.95)'], [px(420), 'rgba(146,159,170,.98)'], [1, 'rgba(146,159,170,.98)']
      ]);
      ctx.fillRect(0, 0, 1024, 1024);
    });
    paint(PUFF_KEY, 256, ctx => {
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4, d = 8 + (i * 29) % 74, r = 26 + (i * 17) % 34;
        const x = 128 + Math.cos(a) * d * 1.15, y = 128 + Math.sin(a) * d * 0.45;
        radial(ctx, x, y, r, [[0, 'rgba(206,217,226,.13)'], [0.6, 'rgba(200,212,222,.07)'], [1, 'rgba(200,212,222,0)']]);
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    paint(GLOW_KEY, 64, ctx => {
      radial(ctx, 32, 32, 32, [[0, 'rgba(238,250,255,1)'], [0.12, 'rgba(196,232,255,.85)'], [0.4, 'rgba(120,184,232,.28)'], [1, 'rgba(90,150,210,0)']]);
      ctx.fillRect(0, 0, 64, 64);
    });
  }

  public get count(): number {
    return this.stones.filter(s => s.counted).length;
  }

  /** Fog enough that nothing else in the world should call for attention. */
  public get foggy(): boolean {
    return this.fog > 0.3;
  }

  /** The radio goes quiet before anybody notices why. */
  public get hush(): boolean {
    return (this.stage === 'count' && this.count >= 10) || this.fog > 0.05 || this.whiteness > 0;
  }

  public get objective(): string | null {
    if (this.stage === 'count') return `Mandln zählen: ${this.count} von ${this.stones.length}. Geh zu jedem hin.`;
    if (this.stage === 'fog') return 'Geh dem Licht nach.';
    if (this.stage === 'heart') return 'Leg einen Stein zum kleinen Mandl.';
    return null;
  }

  public target(x: number, y: number): { x: number; y: number; label: string } | null {
    if (this.stage === 'count') {
      const next = this.stones.filter(s => !s.counted).sort((a, b) => Math.hypot(a.home.x - x, a.home.y - y) - Math.hypot(b.home.x - x, b.home.y - y))[0];
      return next ? { ...next.home, label: `Mandln: ${this.count} von ${this.stones.length}` } : null;
    }
    if (this.stage === 'fog') return this.wisp ? { x: this.wisp.x, y: this.wisp.y, label: 'Dem Licht nach' } : { ...HEART, label: 'Stoanerne Mandln' };
    if (this.stage === 'heart') return { ...HEART, label: 'Das kleine Mandl' };
    return null;
  }

  /** The keeper has time for a word once it is over. */
  public chatPartner(x: number, y: number): readonly DialogueBeat[] | null {
    if (this.stage !== 'done' || Math.hypot(KEEPER.x - x, KEEPER.y - y) > 56) return null;
    return TOAD_TALKS[this.chats % TOAD_TALKS.length]!;
  }

  public chatted(): void {
    this.chats++;
  }

  public begin(): void {
    this.stage = 'count';
  }

  public get progress(): JobState | null {
    if (this.stage === 'open' || this.stage === 'done') return null;
    return { stage: this.stage === 'lifting' ? 'heart' : this.stage, marks: this.stones.flatMap((s, i) => s.counted ? [i] : []) };
  }

  public resume({ stage, marks }: JobState): void {
    if (stage !== 'count' && stage !== 'fog' && stage !== 'heart') return;
    this.stones.forEach((s, i) => {
      s.counted = stage !== 'count' || marks.includes(i);
      s.lit = s.counted ? 1 : 0;
    });
    if (stage === 'heart') this.standAround();
    // Whoever has counted twelve has already heard what comes next. The light waits on the meadow.
    else this.stage = this.count === this.stones.length ? 'fog' : 'count';
  }

  /** Keeps paws off the stones, except while they stand around somebody. */
  public keepOut(x: number, y: number): { x: number; y: number } {
    if (this.stage === 'heart' || this.stage === 'lifting' || x < LARCH_MEADOW.x0 - 40 || x > LARCH_MEADOW.x1 + 40) return { x, y };
    return aroundStones(x, y, [...this.stones.map(s => s.sprite), ...(this.stage === 'done' ? this.small.filter((_, i) => i !== 1) : [])]);
  }

  public startFog(foot: { x: number; y: number }): void {
    this.stage = 'fog';
    // It lights up beside whoever is lost, and leads from there.
    const start = LIGHT_PATH[0]!, d = Math.max(1, Math.hypot(start.x - foot.x, start.y - foot.y)), t = Math.min(1, 76 / d);
    const x = foot.x + (start.x - foot.x) * t, y = foot.y + (start.y - foot.y) * t;
    const glow = (scale: number) => this.scene.add.image(x, y - 20, GLOW_KEY).setScale(scale).setBlendMode(Phaser.BlendModes.ADD).setDepth(FOG_DEPTH + 4).setAlpha(0);
    this.wisp = { halo: glow(1.9), core: glow(0.42), x, y, at: 0 };
    this.showPrivateOnes(false);
    this.small[0]?.setVisible(false);
  }

  /** The stone lies. Everything goes white, and when it clears there is one more of them. */
  public layStone(then: () => void): void {
    this.stage = 'lifting';
    this.blink = {
      t: 0, hold: 1.1, then,
      swap: () => {
        for (const s of this.stones) {
          this.place(s, s.home.x, s.home.y);
          s.lit = 0;
        }
        this.showPrivateOnes(true);
        this.hooks.gather(HEART.x + 4, HEART.y + 50);
        this.stage = 'done';
        this.fog = 0.85;
      }
    };
  }

  private whisper(x: number, y: number, words: string, loud = false): void {
    const t = this.hooks.text(x, y, words, {
      fontFamily: 'Georgia, "Times New Roman", serif', fontSize: loud ? '24px' : '17px', fontStyle: 'italic',
      color: '#f0f7fb', stroke: '#22303a', strokeThickness: 4
    }).setOrigin(0.5).setDepth(FOG_DEPTH + 6).setAlpha(0);
    this.scene.tweens.add({ targets: t, alpha: { from: 0, to: 0.95 }, duration: 380, yoyo: true, hold: loud ? 1500 : 850, onComplete: () => t.destroy() });
    if (!this.hooks.reducedMotion) this.scene.tweens.add({ targets: t, y: y - 16, duration: loud ? 2200 : 1600 });
  }

  public update(dt: number, foot: { x: number; y: number }, calm: boolean): void {
    const near = Math.hypot(foot.x - HEART.x, foot.y - HEART.y);
    if (near > 1100 && !this.fog && !this.blink) return void this.needles.clear();
    this.clock += dt;
    applyDirectionalSpriteFrame(this.toad, COMMON_TOAD_SHEET, 'idle_e', false, Math.floor(this.clock * 4));
    this.fallNeedles(dt);

    if (this.stage === 'count') this.countNear(foot);
    if (this.stage === 'fog' && !this.wisp && !this.blink && near < 430) this.startFog(foot);
    if (this.stage === 'fog') this.followLight(dt, foot, calm && near < 430);

    // Fog comes slowly and goes faster when a guard is about: nobody is caught by something they could not see.
    const wanted = (this.stage === 'fog' || this.stage === 'heart' || this.stage === 'lifting') && calm && near < 430 ? 1 : 0;
    this.fog = Phaser.Math.Clamp(this.fog + Phaser.Math.Clamp(wanted - this.fog, -dt * (calm ? 0.42 : 1.6), dt * 0.4), 0, 1);
    const hole = this.stage === 'heart' || this.stage === 'lifting' ? 1.75 : 1;
    this.hole += (hole - this.hole) * Math.min(1, dt * 1.6);
    this.stepBlink(dt);
    this.drawFog(dt, foot);
    this.drawGlows(dt);
  }

  private countNear(foot: { x: number; y: number }): void {
    for (const s of this.stones) {
      if (s.counted || Math.hypot(s.home.x - foot.x, s.home.y - foot.y) > COUNT_REACH) continue;
      s.counted = true;
      s.lit = 1;
      const n = this.count;
      const t = this.hooks.text(s.home.x, s.sprite.y - s.sprite.displayHeight - 6, String(n), {
        fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '22px', fontStyle: 'bold', color: '#e6f2f8', stroke: '#1a262e', strokeThickness: 4
      }).setOrigin(0.5).setDepth(FOG_DEPTH - 4);
      this.scene.tweens.add({ targets: t, alpha: 0, ...(this.hooks.reducedMotion ? {} : { y: t.y - 24 }), delay: 500, duration: 1100, onComplete: () => t.destroy() });
      this.hooks.tone('count', n);
      if (n === this.stones.length) this.hooks.allCounted();
      else this.hooks.counted(n);
      return;
    }
  }

  private followLight(dt: number, foot: { x: number; y: number }, here: boolean): void {
    const w = this.wisp;
    if (!w || !here || this.fog < 0.55 || this.blink) return;
    const goal = LIGHT_PATH[w.at]!;
    const d = Math.hypot(goal.x - w.x, goal.y - w.y), gap = Math.hypot(w.x - foot.x, w.y - foot.y);
    if (d > 2) {
      // It walks a little ahead and never out of sight.
      const step = Math.min(d, dt * (gap < 60 ? 112 : gap < 120 ? 74 : 0));
      w.x += ((goal.x - w.x) / d) * step;
      w.y += ((goal.y - w.y) / d) * step;
    } else if (gap < (w.at === LIGHT_PATH.length - 1 ? 40 : 52)) {
      this.reached(w.at);
    }

    this.stillSec = gap > 60 && Math.hypot(foot.x - this.lastFoot.x, foot.y - this.lastFoot.y) < 0.5 ? this.stillSec + dt : 0;
    this.lastFoot = { x: foot.x, y: foot.y };
    if (this.stillSec > 5) {
      this.stillSec = -6;
      this.whisper(foot.x, foot.y - 58, '… bleib …');
      this.hooks.tone('hum', 0);
    }
    this.humSec -= dt;
    if (this.humSec <= 0) {
      this.humSec = 5.5;
      this.hooks.tone('hum', w.at);
    }
    // Whoever cannot be seen may move.
    this.stones.forEach((s, i) => {
      if (Math.hypot(s.sprite.x - foot.x, s.sprite.y - foot.y) < 170) return;
      const to = drawnIn(i, Math.min(w.at, LIGHT_PATH.length - 2));
      if (Math.hypot(to.x - foot.x, to.y - foot.y) > 150) this.place(s, to.x, to.y);
    });
  }
  private lastFoot = { x: 0, y: 0 };

  private reached(at: number): void {
    const w = this.wisp!, words = WHISPERS[at], last = LIGHT_PATH.length - 1;
    if (at < last) {
      const closest = [...this.stones].sort((a, b) => Math.hypot(a.sprite.x - w.x, a.sprite.y - w.y) - Math.hypot(b.sprite.x - w.x, b.sprite.y - w.y))[0]!;
      closest.lit = 1;
      if (words) this.whisper(closest.sprite.x, closest.sprite.y - closest.sprite.displayHeight * 0.6, words);
      this.hooks.tone('light', at);
      w.at++;
      return;
    }
    // In the middle. The fog closes for a breath, and then they all stand around.
    this.hooks.tone('heart', 0);
    this.blink = {
      t: 0, hold: 0.55,
      swap: () => {
        this.standAround();
        this.hooks.gather(HEART.x + 4, HEART.y + 50);
        this.dropWisp();
        this.hole = 1.75;
        this.whisper(HEART.x, HEART.y - 58, words!, true);
      },
      then: () => this.hooks.arrived()
    };
  }

  /** All twelve in a ring, and the small one in the middle. */
  private standAround(): void {
    this.stage = 'heart';
    this.stones.forEach((s, i) => {
      const to = drawnIn(i, LIGHT_PATH.length - 1);
      this.place(s, to.x, to.y);
      s.lit = 1;
    });
    this.showPrivateOnes(false);
    this.small[0]?.setVisible(true);
  }

  private dropWisp(): void {
    this.wisp?.core.destroy();
    this.wisp?.halo.destroy();
    this.wisp = null;
  }

  private stepBlink(dt: number): void {
    const b = this.blink;
    if (!b) return;
    const before = b.t, close = 0.55, open = 1.5;
    b.t += dt;
    this.whiteness = b.t < close ? b.t / close : b.t < close + b.hold ? 1 : Math.max(0, 1 - (b.t - close - b.hold) / open);
    if (before < close && b.t >= close) b.swap();
    if (b.t >= close + b.hold + open && (this.stage !== 'done' || this.fog < 0.06)) {
      this.blink = null;
      this.whiteness = 0;
      b.then();
    }
  }

  private drawFog(dt: number, foot: { x: number; y: number }): void {
    // A first thin mist while counting.
    const mist = this.stage === 'count' ? (this.count / this.stones.length) * 0.5 : this.fog * 0.8;
    if (mist > 0.02 && !this.puffs.length) {
      this.puffs = Array.from({ length: 9 }, (_, i) => ({
        img: this.scene.add.image(LARCH_MEADOW.x0 - 60 + (i * 137) % 470, LARCH_MEADOW.y0 + 20 + (i * 83) % 260, PUFF_KEY).setScale(1.1 + (i % 4) * 0.28).setDepth(FOG_DEPTH + 1).setAlpha(0),
        vx: (i % 2 ? 1 : -1) * (5 + (i % 3) * 3)
      }));
    }
    const x0 = LARCH_MEADOW.x0 - 90, x1 = LARCH_MEADOW.x1 + 90;
    for (const p of this.puffs) {
      if (!this.hooks.reducedMotion) p.img.x += p.vx * dt;
      if (p.img.x < x0) p.img.x = x1;
      if (p.img.x > x1) p.img.x = x0;
      const edge = Math.min(1, (p.img.x - x0) / 90, (x1 - p.img.x) / 90);
      p.img.setAlpha(Math.max(0, mist * edge));
    }
    if (mist <= 0.02 && this.puffs.length && this.stage !== 'count') this.puffs.splice(0).forEach(p => p.img.destroy());

    if (this.fog > 0.01) {
      this.veil ??= this.scene.add.image(foot.x, foot.y, FOG_KEY).setDepth(FOG_DEPTH);
      this.veil.setPosition(foot.x, foot.y - 14).setDisplaySize(FOG_SIZE * this.hole, FOG_SIZE * this.hole).setAlpha(this.fog);
    } else if (this.veil) {
      this.veil.destroy();
      this.veil = null;
    }
    if (this.whiteness > 0) {
      this.white ??= this.scene.add.rectangle(foot.x, foot.y, FOG_SIZE, FOG_SIZE, 0x929faa).setDepth(FOG_DEPTH + 3);
      this.white.setPosition(foot.x, foot.y).setAlpha(this.whiteness);
    } else if (this.white) {
      this.white.destroy();
      this.white = null;
    }
  }

  private drawGlows(dt: number): void {
    this.stones.forEach((s, i) => {
      // While counting a light stays; in the fog each one only answers for a moment.
      if (this.stage === 'fog' || this.stage === 'done') s.lit = Math.max(0, s.lit - dt * 0.4);
      s.glow.setVisible(s.lit > 0.01);
      if (s.lit <= 0.01) return;
      const inFog = this.fog > 0.4;
      s.glow.setDepth(inFog ? FOG_DEPTH + 2 : s.sprite.y + 1).setScale(inFog ? 0.6 : 0.5)
        .setAlpha(s.lit * (this.stage === 'heart' ? 0.42 : 0.6) * (1 + Math.sin(this.clock * 1.3 + i * 1.9) * 0.12));
    });
    const w = this.wisp;
    if (!w) return;
    const bob = this.hooks.reducedMotion ? 0 : Math.sin(this.clock * 1.7) * 4;
    const seen = Math.max(0, (this.fog - 0.3) / 0.7);
    w.halo.setPosition(w.x, w.y - 22 + bob).setAlpha(seen * (0.62 + Math.sin(this.clock * 2.3) * 0.08));
    w.core.setPosition(w.x, w.y - 22 + bob).setAlpha(seen);
  }

  /** Larch needles come down one at a time, in gold. */
  private fallNeedles(dt: number): void {
    this.needles.clear();
    if (this.fog > 0.6) return;
    this.falling.forEach((n, i) => {
      if (!this.hooks.reducedMotion) {
        n.y += dt * (11 + (i % 4) * 3);
        n.x -= dt * 5;
        if (n.y > 262) n.y = 0;
        if (n.x < 0) n.x += 344;
      }
      const x = LARCH_MEADOW.x0 + n.x + Math.sin(this.clock * 0.9 + n.sway) * 7, y = LARCH_MEADOW.y0 + n.y;
      this.needles.fillStyle(i % 3 ? 0xd9a441 : 0xf0c766, 0.8 * (1 - this.fog)).fillRect(x, y, i % 2 ? 3 : 2, 1);
    });
  }
}
