import * as Phaser from 'phaser';
import type { JobState } from './BeutezugState';
import { HEN_SHEET, MARMOT_SHEET, SPARROW_SHEET, type SpriteSheetSpec } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from '../art/spriteFrameHelper';
import {
  afloat, BOATHOUSE, BUMPED, CAST_OFF, CAUGHT, FREE_ROUND, GATE, GATE_CHATS, GATE_LANDING, inPicture, JETTY, KNOCKED, LAKE_LEFT, LAKE_RIGHT,
  MOORING, OPENED, PICTURED, PICTURE_HALF_ANGLE, PICTURE_REACH, PICTURES_ALLOWED, PRAGS_COMPLETE, QUEUE, QUEUE_TALKS, rowStep,
  SELFIE_BOATS, SWAN, SWAN_CALLS, SWAN_CHATS, SWAN_LATER, SWAN_TALK, TERENCE, TRUMPETS
} from './PragserStory';
import type { DialogueBeat } from './QuestSystem';
import { Walker } from './Walker';

export interface PragserHooks {
  reducedMotion: boolean;
  text: (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
  float: (x: number, y: number, words: string, color: string) => void;
  say: (line: string, sec: number) => void;
  dialogue: (beats: readonly DialogueBeat[], then?: () => void) => void;
  sound: (kind: 'oar' | 'splash' | 'bump' | 'knock' | 'shutter' | 'gate' | 'trumpet') => void;
  /** Puts hedgehog and Stoney down on the planks. */
  ashore: (x: number, y: number) => void;
  complete: () => void;
}

export interface LakeContext { label: string; shortLabel: string; kind: 'talk' | 'inspect' | 'eat'; run: () => void }

/** A larch boat in two halves with somebody between them. y is the waterline. */
class Boat {
  public readonly inside: Phaser.GameObjects.Image;
  public readonly side: Phaser.GameObjects.Image;
  constructor(scene: Phaser.Scene, public x: number, public y: number, side: string) {
    const part = (key: string) => scene.add.image(x, y, key).setOrigin(0.5, 0.84);
    this.inside = part(side === SCENERY_SPRITES.holzboot6 ? SCENERY_SPRITES.holzboot6Innen : SCENERY_SPRITES.holzboot4Innen);
    this.side = part(side);
    this.place(x, y);
  }
  public place(x: number, y: number, bob = 0): void {
    this.x = x;
    this.y = y;
    this.inside.setPosition(x, y + bob).setDepth(y - SEAT_UP - 0.5);
    this.side.setPosition(x, y + bob).setDepth(y);
  }
  public setAlpha(alpha: number): void {
    this.inside.setAlpha(alpha);
    this.side.setAlpha(alpha);
  }
}

/** Whoever sits in a boat has the feet this far above its waterline. */
const SEAT_UP = 9;

interface SelfieBoat {
  boat: Boat;
  guest: Phaser.GameObjects.Sprite;
  sheet: SpriteSheetSpec;
  phone: Phaser.GameObjects.Image;
  round: number;
  /** Counts up: looking about, then holding the phone up, then the flash. */
  clock: number;
  idle: number;
  angle: number;
  shots: number;
  bumped: number;
}

const AIM_SEC = 1.7, FLASH_SEC = 0.16;
const FACING = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const;
const facing = (angle: number) => FACING[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8]!;

/** The Pragser Wildsee: a queue, a swan, four boats full of solitude, and one that can be borrowed. */
export class PragserLake {
  /** open · swan: he has to look the other way · steal: the boat hangs on its rope · crossing · gate: somebody opens · home · done */
  public stage: 'open' | 'swan' | 'steal' | 'crossing' | 'gate' | 'home' | 'done';
  /** The hedgehog is on the water. */
  public rowing = false;
  public pictures = 0;
  private readonly boat: Boat;
  private readonly oars: readonly [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  private velocity = { x: 0, y: 0 };
  private phase = 0;
  private pullSec = 0;
  private readonly others: SelfieBoat[];
  /** How much of the others is still there: they go home while the gate is open. */
  private crowd = 1;
  private readonly queue: Walker[];
  private terence: Walker | null = null;
  private readonly swan: Phaser.GameObjects.Image;
  private swanAt = 0;
  private callSec = 3;
  private calls = 0;
  private readonly tor: Phaser.GameObjects.Image;
  private keepers: Walker[] = [];
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly wake: { x: number; y: number; age: number }[] = [];
  private wakeSec = 0;
  private clock = 0;
  private trumpeted = false;
  private readonly chats = new Map<string, number>();

  constructor(private readonly scene: Phaser.Scene, done: boolean, private readonly hooks: PragserHooks) {
    this.stage = done ? 'done' : 'open';
    const still = (key: string, x: number, y: number, scale = 1) => scene.add.image(x, y, key).setOrigin(0.5, 0.94).setScale(scale).setDepth(y);
    still(SCENERY_SPRITES.boathouse, BOATHOUSE.x, BOATHOUSE.y);
    still(SCENERY_SPRITES.verleihTafel, 13636, 580);
    new Boat(scene, 13614, 472, SCENERY_SPRITES.holzboot4);
    this.tor = scene.add.image(GATE.x, GATE.y + 2, SCENERY_SPRITES.fanesTor).setOrigin(0.5, 0.96).setDepth(5.5).setAlpha(0);
    this.boat = new Boat(scene, MOORING.x, MOORING.y, SCENERY_SPRITES.holzboot6);
    const oar = () => scene.add.image(0, 0, SCENERY_SPRITES.ruder).setOrigin(0.12, 0.5);
    this.oars = [oar(), oar()];
    this.swan = scene.add.image(SWAN.x, SWAN.y, SCENERY_SPRITES.schwan).setOrigin(0.5, 0.92).setDepth(SWAN.y);
    this.fx = scene.add.graphics().setDepth(21);
    hooks.text(13556, 604, 'PRAGSER WILDSEE · LAGO DI BRAIES', {
      fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#f6eeda', backgroundColor: '#1b2a24d8', padding: { x: 6, y: 3 }
    }).setOrigin(0.5).setDepth(604);
    this.queue = QUEUE.map((p, i) => new Walker(scene, i % 3 === 2 ? SPARROW_SHEET : HEN_SHEET, p.x, p.y, i % 2 ? 'idle_w' : 'idle_nw', 'walk', 4, 40));
    if (!done) this.terence = new Walker(scene, MARMOT_SHEET, TERENCE.x, TERENCE.y, 'idle_w', 'hop', 4, 60);
    this.others = SELFIE_BOATS.map((b, i) => {
      const sheet = i % 3 === 1 ? SPARROW_SHEET : HEN_SHEET;
      const guest = scene.add.sprite(b.x, b.y, sheet.key).setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
      setSpriteWorldScale(guest);
      guest.anims.createFromAseprite(sheet.key);
      return {
        boat: new Boat(scene, b.x, b.y, [SCENERY_SPRITES.holzboot2, SCENERY_SPRITES.holzboot3, SCENERY_SPRITES.holzboot5, SCENERY_SPRITES.holzboot2][i]!), guest, sheet, phone: scene.add.image(b.x, b.y, SCENERY_SPRITES.selfieStick).setOrigin(0.5, 1),
        round: i * 1.7, clock: i * 0.8, idle: 2 + i * 0.4, angle: 0, shots: i, bumped: 0
      };
    });
    this.poseBoat(0);
    for (const o of this.others) this.poseOther(o, 0);
  }

  // --- For the scene ---

  public get hush(): boolean {
    return this.stage === 'gate' || this.stage === 'home';
  }

  public get objective(): string | null {
    if (this.stage === 'swan') return 'Lenk den Schwan am Steg ab.';
    if (this.stage === 'steal') return 'Boot sechs hängt am Steg. Nur am Strick.';
    if (this.stage === 'crossing') return `Rudere zur Tür unterm Seekofel. Auf Fotos: ${this.pictures} von ${PICTURES_ALLOWED}`;
    if (this.stage === 'gate') return 'Warten.';
    return this.stage === 'home' ? this.rowing ? 'Rudere zurück an den Steg.' : 'Melde Boot sechs am Steg zurück.' : null;
  }

  public target(): { x: number; y: number; label: string } | null {
    if (this.stage === 'swan') return { x: SWAN.x, y: SWAN.y - 20, label: 'Schwan' };
    if (this.stage === 'steal') return { x: JETTY.x, y: JETTY.end + 10, label: 'Boot sechs' };
    if (this.stage === 'crossing' || this.stage === 'gate') return { x: GATE.x, y: GATE.y - 20, label: 'Tür im Fels' };
    return this.stage === 'home' ? { x: JETTY.x, y: JETTY.end + 10, label: 'Steg' } : null;
  }

  /** Terence Murmel stands in the queue, for the sign over his head. */
  public get waiting(): boolean {
    return this.stage === 'open' || this.stage === 'swan' || this.stage === 'steal';
  }

  public begin(): void {
    this.stage = 'swan';
  }

  /** A crossing begins again at the jetty; once Terence is home, he stays there. */
  public get progress(): JobState | null {
    if (this.stage === 'open' || this.stage === 'done') return null;
    return { stage: this.stage === 'crossing' || this.stage === 'gate' ? 'steal' : this.stage, marks: [] };
  }

  public resume({ stage }: JobState): void {
    if (stage !== 'swan' && stage !== 'steal' && stage !== 'home') return;
    this.stage = stage;
    if (stage !== 'home') return;
    this.terence?.destroy();
    this.terence = null;
    this.trumpeted = true;
    this.crowd = 0;
  }

  /** Where hedgehog and Stoney sit. */
  public get seat(): { x: number; y: number } {
    return { x: this.boat.x + 2, y: this.boat.y - SEAT_UP };
  }

  public get stoneySeat(): { x: number; y: number } {
    return { x: this.boat.x - 34, y: this.boat.y - SEAT_UP - 0.2 };
  }

  /** What the action button does here. `calm`: nobody is chasing the two. */
  public context(x: number, y: number, calm: boolean): LakeContext | null {
    if (this.rowing) return this.onTheWater();
    const near = (p: { x: number; y: number }, reach: number) => Math.hypot(p.x - x, p.y - y) < reach;
    if (calm && (this.stage === 'steal' || this.stage === 'done') && near({ x: JETTY.x, y: JETTY.end + 8 }, 30)) {
      return { label: this.stage === 'steal' ? 'Boot sechs nehmen' : 'Eine Runde rudern', shortLabel: 'Ablegen', kind: 'inspect', run: () => this.castOff() };
    }
    // Only after a reload: on the water the way home ends with the report.
    if (this.stage === 'home' && near({ x: JETTY.x, y: JETTY.end + 14 }, 44)) {
      return { label: 'Boot sechs zurückmelden', shortLabel: 'Melden', kind: 'talk', run: () => this.report() };
    }
    if (near(SWAN, 58) && this.swanAt === 0) {
      if (this.stage === 'swan') return { label: 'Schwan-Claude Van Damme ablenken', shortLabel: 'Ablenken', kind: 'talk', run: () => this.hooks.dialogue(SWAN_TALK, () => this.sendSwan()) };
      return this.chat('Schwan-Claude Van Damme', this.stage === 'done' ? SWAN_LATER : SWAN_CHATS);
    }
    return this.queue.some(g => near(g, 34)) ? this.chat('Warteschlange', QUEUE_TALKS) : null;
  }

  private chat(name: string, talks: readonly (readonly DialogueBeat[])[]): LakeContext {
    return { label: `${name} · Ratschen`, shortLabel: 'Ratschen', kind: 'talk', run: () => {
      const n = this.chats.get(name) ?? 0;
      this.chats.set(name, n + 1);
      this.hooks.dialogue(talks[n % talks.length]!);
    } };
  }

  private onTheWater(): LakeContext | null {
    if (this.stage === 'gate') return null;
    if (Math.hypot(this.boat.x - GATE_LANDING.x, this.boat.y - GATE_LANDING.y) < 44 && this.stage !== 'home') {
      return { label: 'An den Fels klopfen', shortLabel: 'Klopfen', kind: 'talk', run: () => this.knock() };
    }
    if (this.stage !== 'crossing' && Math.hypot(this.boat.x - MOORING.x, this.boat.y - MOORING.y) < 48) {
      return { label: 'Am Steg anlegen', shortLabel: 'Anlegen', kind: 'inspect', run: () => this.dock() };
    }
    return { label: 'Fest durchziehen', shortLabel: 'Zieh!', kind: 'inspect', run: () => {
      if (this.pullSec > 0) return;
      this.pullSec = 1.6;
      const v = Math.hypot(this.velocity.x, this.velocity.y);
      if (v < 6) return;
      this.velocity.x += (this.velocity.x / v) * 46;
      this.velocity.y += (this.velocity.y / v) * 40;
      this.phase = 0;
      this.hooks.sound('splash');
    } };
  }

  // --- The job ---

  private sendSwan(): void {
    this.stage = 'steal';
    this.swanAt = 0.001;
    this.callSec = 1.2;
    this.calls = 0;
  }

  private castOff(): void {
    this.rowing = true;
    this.velocity = { x: 16, y: -10 };
    this.phase = 0;
    this.hooks.sound('splash');
    this.hooks.say(this.stage === 'steal' ? CAST_OFF : FREE_ROUND, 3);
    if (this.stage !== 'steal') return;
    this.stage = 'crossing';
    this.pictures = 0;
  }

  private knock(): void {
    this.hooks.sound('knock');
    this.velocity = { x: 0, y: 0 };
    if (this.stage !== 'crossing') {
      this.chat('Tor', GATE_CHATS).run();
      return;
    }
    this.stage = 'gate';
    this.scene.time.delayedCall(1300, () => this.hooks.dialogue(KNOCKED, () => this.openGate()));
  }

  private openGate(): void {
    this.hooks.sound('gate');
    this.scene.tweens.add({ targets: this.tor, alpha: 1, duration: 1500, ease: 'Sine.easeInOut' });
    this.scene.time.delayedCall(1100, () => {
      this.keepers = [[-9, 1], [10, 3]].map(([dx, dy]) => {
        const k = new Walker(this.scene, MARMOT_SHEET, GATE.x + dx!, GATE.y + dy! - 8, 'idle_s', 'hop', 3, 40);
        k.sprite.setTint(0xcfe2f6);
        k.steps = [{ x: GATE.x + dx!, y: GATE.y + dy! }];
        return k;
      });
    });
    this.scene.time.delayedCall(2300, () => this.hooks.dialogue(OPENED, () => {
      const t = this.terence;
      if (t) t.steps = [{ x: GATE.x, y: GATE.y + 5 }, { x: GATE.x, y: GATE.y - 3, then: () => this.closeGate() }];
      this.stage = 'home';
    }));
  }

  private closeGate(): void {
    this.terence?.destroy();
    this.terence = null;
    for (const k of this.keepers) k.destroy();
    this.keepers = [];
    this.hooks.sound('gate');
    this.scene.tweens.add({ targets: this.tor, alpha: 0, duration: 1800, ease: 'Sine.easeInOut' });
  }

  private dock(): void {
    this.rowing = false;
    this.moor();
    this.hooks.ashore(JETTY.x, JETTY.end + 14);
    if (this.stage === 'home') this.report();
  }

  private report(): void {
    this.swanAt = 0;
    this.hooks.dialogue(PRAGS_COMPLETE, () => {
      this.stage = 'done';
      this.hooks.complete();
    });
  }

  private moor(): void {
    this.velocity = { x: 0, y: 0 };
    this.phase = 0;
    this.boat.place(MOORING.x, MOORING.y);
  }

  private caught(): void {
    this.velocity = { x: 0, y: 0 };
    this.hooks.dialogue(CAUGHT, () => {
      this.stage = 'steal';
      this.rowing = false;
      this.moor();
      this.terence?.sprite.setPosition(TERENCE.x, TERENCE.y).setDepth(TERENCE.y);
      this.hooks.ashore(JETTY.x, JETTY.end + 14);
    });
  }

  // --- Every frame ---

  /** Moves the boat and says where the hedgehog sits now. */
  public row(dt: number, moveX: number, moveY: number): { x: number; y: number } {
    if (this.stage === 'gate') moveX = moveY = 0;
    this.pullSec = Math.max(0, this.pullSec - dt);
    const before = this.phase, v = rowStep(this.velocity, this.phase, moveX, moveY, dt);
    this.phase = v.phase;
    if (Math.hypot(moveX, moveY) > 0.2 && (v.phase < before || (before === 0 && v.phase > 0))) this.hooks.sound('oar');
    const wanted = { x: this.boat.x + v.x * dt, y: this.boat.y + v.y * dt }, free = afloat(wanted.x, wanted.y);
    this.velocity = { x: dt > 0 ? (free.x - this.boat.x) / dt : 0, y: dt > 0 ? (free.y - this.boat.y) / dt : 0 };
    // Sliding along the shore must not turn into speed.
    const speed = Math.hypot(this.velocity.x, this.velocity.y), limit = Math.hypot(v.x, v.y);
    if (speed > limit && speed > 0) this.velocity = { x: (this.velocity.x / speed) * limit, y: (this.velocity.y / speed) * limit };
    this.boat.place(free.x, free.y);
    return this.seat;
  }

  public update(dt: number, foot: { x: number; y: number }): void {
    const near = foot.x > LAKE_LEFT - 900 && foot.x < LAKE_RIGHT + 900;
    this.fx.setVisible(near);
    if (!near) return;
    this.clock += dt;
    this.fx.clear();
    for (const g of this.queue) g.update(dt);
    for (const k of this.keepers) k.update(dt);
    this.updateTerence(dt);
    this.crowd = Math.max(0, Math.min(1, this.crowd + (this.stage === 'home' ? -dt * 0.4 : dt * 0.4)));
    this.poseBoat(dt);
    for (const o of this.others) this.updateOther(o, dt, foot);
    this.updateSwan(dt, foot);
    this.glimmer();
    if (this.stage === 'home' && !this.trumpeted && this.boat.x < 13930) {
      this.trumpeted = true;
      this.hooks.sound('trumpet');
      this.scene.time.delayedCall(2600, () => this.hooks.say(TRUMPETS, 4));
    }
  }

  private updateTerence(dt: number): void {
    const t = this.terence;
    if (!t) return;
    if (this.stage === 'crossing' || this.stage === 'gate') {
      t.stand = 'idle_e';
      t.steps = [];
      t.sprite.setPosition(this.boat.x + 36, this.boat.y - SEAT_UP).setDepth(this.boat.y - SEAT_UP + 0.1);
      t.setShadow(false);
    } else if (this.stage !== 'home') {
      t.stand = 'idle_w';
      t.setShadow(true);
    }
    t.update(dt);
  }

  private poseBoat(dt: number): void {
    const { x, y } = this.boat, still = this.hooks.reducedMotion;
    this.boat.place(x, y, still ? 0 : Math.round(Math.sin(this.clock * 1.6) * 0.8));
    // The near oar over the side, the far one behind it. In the water they sweep back, out of it they swing forward again.
    const ahead = this.velocity.x < -4 ? -1 : 1, p = this.phase;
    const sweep = !this.rowing ? 0.15 : p < 0.45 ? 1 - (p / 0.45) * 2 : -1 + ((p - 0.45) / 0.55) * 2;
    const lift = this.rowing && p >= 0.45 ? 0.72 : 1;
    const down = Math.PI / 2 - ahead * sweep * 0.62;
    this.oars[0].setPosition(x + 4, y - 14).setRotation(this.rowing ? down : 0.12).setScale(this.rowing ? 0.86 * lift : 1, 1).setDepth(y + 0.4);
    this.oars[1].setPosition(x + 4, y - 27).setRotation(this.rowing ? -down : -0.1).setScale(this.rowing ? 0.7 * lift : 1, 1).setDepth(y - SEAT_UP - 0.6);
    if (!this.rowing || still) return;
    this.wakeSec -= dt;
    if (this.wakeSec <= 0 && Math.hypot(this.velocity.x, this.velocity.y) > 14) {
      this.wakeSec = 0.22;
      this.wake.push({ x: x - Math.sign(this.velocity.x) * 44, y: y - 1, age: 0 });
    }
    for (const w of this.wake) w.age += dt;
    while (this.wake[0] && this.wake[0].age > 2) this.wake.shift();
    for (const w of this.wake) {
      const half = 6 + w.age * 13;
      this.fx.fillStyle(0xbfeee0, 0.4 * (1 - w.age / 2)).fillRect(w.x - half, w.y - 1 - w.age * 2, half * 0.8, 1).fillRect(w.x + half * 0.2, w.y + 1 + w.age * 2, half * 0.8, 1);
    }
  }

  private poseOther(o: SelfieBoat, dt: number): void {
    const plan = SELFIE_BOATS[this.others.indexOf(o)]!;
    // Nobody rows and takes a picture at the same time.
    if (o.clock < o.idle) o.round += dt * plan.speed * this.crowd;
    const x = plan.x + Math.cos(o.round) * plan.rx, y = plan.y + Math.sin(o.round) * plan.ry;
    o.boat.place(x, y, this.hooks.reducedMotion ? 0 : Math.round(Math.sin(this.clock * 1.5 + plan.x) * 0.8));
    const aiming = o.clock >= o.idle, dir = aiming ? facing(o.angle) : facing(o.round);
    applyDirectionalSpriteFrame(o.guest, o.sheet, `idle_${dir}`, false, Math.floor(this.clock * 4 + plan.x) % 8);
    o.guest.setPosition(x, y - SEAT_UP).setDepth(y - SEAT_UP).setAlpha(this.crowd);
    o.phone.setVisible(aiming && this.crowd > 0.5).setPosition(x + Math.cos(o.angle) * 13, y - SEAT_UP - 12 + Math.sin(o.angle) * 4)
      .setDepth(y - SEAT_UP + (Math.sin(o.angle) > 0 ? 0.2 : -0.2));
    o.boat.setAlpha(this.crowd);
  }

  private updateOther(o: SelfieBoat, dt: number, foot: { x: number; y: number }): void {
    this.poseOther(o, dt);
    if (this.crowd < 1) return;
    const { x, y } = o.boat, cam = { x, y: y - 20 };
    o.bumped = Math.max(0, o.bumped - dt);
    if (this.rowing) this.bumpInto(o);
    o.clock += dt;
    if (o.clock < o.idle) {
      // The phone goes up: at the mountain, at the others, now and then where the borrowed boat is.
      const seen = this.rowing && Math.hypot(this.boat.x - x, this.boat.y - y) < PICTURE_REACH + 50 && o.shots % 2 === 0;
      o.angle = seen ? Math.atan2(this.boat.y - 14 - cam.y, this.boat.x - x) : [-1.9, 0.5, 2.7, -0.7, 1.7][o.shots % 5]!;
      return;
    }
    const t = o.clock - o.idle;
    if (t < AIM_SEC) {
      this.cone(cam, o.angle, 0.1 + (t / AIM_SEC) * 0.16);
      return;
    }
    if (!o.bumped && !this.hooks.reducedMotion) this.cone(cam, o.angle, 0.62);
    if (t < AIM_SEC + FLASH_SEC) return;
    o.clock = 0;
    o.idle = 1.6 + ((o.shots * 0.7) % 1.3);
    o.shots++;
    if (Math.hypot(foot.x - x, foot.y - y) < 320) this.hooks.sound('shutter');
    // Whoever has just been rammed takes a picture of the sky.
    if (this.rowing && !o.bumped && [-34, 0, 36].some(dx => inPicture(cam, o.angle, this.boat.x + dx, this.boat.y - 16))) this.inThePicture(o);
  }

  private cone(cam: { x: number; y: number }, angle: number, alpha: number): void {
    const at = (r: number, a: number) => [cam.x + Math.cos(a) * r, cam.y + Math.sin(a) * r] as const;
    for (const [reach, k] of [[PICTURE_REACH, 0.55], [PICTURE_REACH * 0.62, 0.45]] as const) {
      const [ax, ay] = at(reach, angle - PICTURE_HALF_ANGLE), [mx, my] = at(reach * 1.06, angle), [bx, by] = at(reach, angle + PICTURE_HALF_ANGLE);
      this.fx.fillStyle(0xfff4cc, alpha * k).fillTriangle(cam.x, cam.y, ax, ay, mx, my).fillTriangle(cam.x, cam.y, mx, my, bx, by);
    }
    const [ax, ay] = at(PICTURE_REACH, angle - PICTURE_HALF_ANGLE), [bx, by] = at(PICTURE_REACH, angle + PICTURE_HALF_ANGLE);
    this.fx.lineStyle(1, 0xfff4cc, alpha * 1.8).lineBetween(cam.x, cam.y, ax, ay).lineBetween(cam.x, cam.y, bx, by);
  }

  private inThePicture(o: SelfieBoat): void {
    if (this.stage !== 'crossing') {
      this.hooks.float(this.boat.x, this.boat.y - 46, 'Schon wieder im Bild.', '#fff4cc');
      return;
    }
    this.pictures++;
    this.hooks.float(this.boat.x, this.boat.y - 46, `📸 Im Bild! ${this.pictures} von ${PICTURES_ALLOWED}`, '#ffd27a');
    if (this.pictures >= PICTURES_ALLOWED) {
      this.caught();
      return;
    }
    this.hooks.float(o.boat.x, o.boat.y - 60, PICTURED[(this.pictures - 1) % PICTURED.length]!, '#f6eeda');
    if (this.pictures === 2) this.callSec = Math.min(this.callSec, 1.6);
  }

  private bumpInto(o: SelfieBoat): void {
    const dx = this.boat.x - o.boat.x, dy = this.boat.y - o.boat.y;
    if (Math.abs(dx) > 96 || Math.abs(dy) > 21) return;
    const out = 21 - Math.abs(dy), side = 96 - Math.abs(dx);
    // Past the end of it or past its side, whichever is nearer.
    const to = out * 3 < side ? afloat(this.boat.x, this.boat.y + (dy < 0 ? -out : out)) : afloat(this.boat.x + (dx < 0 ? -side : side), this.boat.y);
    this.boat.place(to.x, to.y);
    if (out * 3 < side) this.velocity.y = (dy < 0 ? -1 : 1) * Math.max(14, Math.abs(this.velocity.y) * 0.4);
    else this.velocity.x = (dx < 0 ? -1 : 1) * Math.max(14, Math.abs(this.velocity.x) * 0.4);
    if (o.bumped) return;
    o.bumped = 2.4;
    this.hooks.sound('bump');
    this.hooks.float(o.boat.x, o.boat.y - 52, BUMPED[this.calls++ % BUMPED.length]!, '#f6eeda');
  }

  /** On duty beside the jetty, or out looking for a boat that does not exist. */
  private updateSwan(dt: number, foot: { x: number; y: number }): void {
    const away = this.stage === 'steal' || this.stage === 'crossing' || this.stage === 'gate' || this.stage === 'home';
    if (away) this.swanAt += dt;
    else this.swanAt = 0;
    const t = this.swanAt, out = Math.min(1, t / 9), a = 1.9 + t * 0.055;
    // Slowly round and round, further out than anybody rows.
    const x = SWAN.x + (13855 + Math.cos(a) * 285 - SWAN.x) * out, y = SWAN.y + (330 + Math.sin(a) * 108 - SWAN.y) * out;
    const bob = this.hooks.reducedMotion ? 0 : Math.round(Math.sin(this.clock * 1.9) * 0.8);
    this.swan.setFlipX(away && x < this.swan.x - 0.01).setPosition(x, y + bob).setDepth(y);
    this.callSec -= dt;
    if (this.callSec > 0 || Math.hypot(foot.x - x, foot.y - y) > 460) return;
    this.callSec = away ? 8.5 : 15;
    const lines = away ? SWAN_CALLS.search : SWAN_CALLS.station;
    const line = this.stage === 'crossing' && this.pictures === 2 ? SWAN_CALLS.suspicious : lines[this.calls++ % lines.length]!;
    this.hooks.float(x, y - 52, line, '#ffffff');
  }

  /** Silver on the water while the gate is open. */
  private glimmer(): void {
    const a = this.tor.alpha;
    if (a < 0.02) return;
    for (let i = 0; i < 16; i++) {
      const y = GATE.y + 6 + i * 6, half = 7 + i * 1.5, sway = this.hooks.reducedMotion ? 0 : Math.sin(this.clock * 2.2 + i * 1.3) * (2 + i * 0.4);
      this.fx.fillStyle(0xdff0ff, a * (0.7 - i * 0.04)).fillRect(GATE.x + sway - half * (i % 2 ? 0.9 : 0.5), y, half * 1.4, 1.5);
    }
  }
}

