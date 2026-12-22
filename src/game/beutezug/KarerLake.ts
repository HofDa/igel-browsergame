import type * as Phaser from 'phaser';
import type { JobState } from './BeutezugState';
import { HEN_SHEET, SPARROW_SHEET } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import {
  aimPoint, COLOURS_AFTER, HARRY, HARRY_LATER, DAZZLED, DECK, DEEP, DRONE_LOST, DRONE_SEES, DRONE_SPEED, DRONE_TALKS, droneFollows, DRONES,
  followLight, GUEST_TALKS, GUESTS, IN_CIRCLES, IN_THE_WOODS, KARER_COMPLETE, KARER_LAKE, LATEMAR, LIGHT_HINT, MOON, NYMPH_LATER, NYMPH_TALK,
  RANGER, RANGER_CHATS, RANGER_LATER, RANGER_REACH, RANGER_TALK, SHARD_TOP, SHARDS, TOO_PALE
} from './KarerStory';
import type { Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';
import { Walker } from './Walker';

export interface KarerHooks {
  reducedMotion: boolean;
  text: (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
  /** Something said into the air above a place. */
  float: (x: number, y: number, words: string, color: string) => void;
  say: (line: string, sec: number) => void;
  dialogue: (beats: readonly DialogueBeat[], then?: () => void) => void;
  sound: (kind: 'turn' | 'lit' | 'buzz' | 'splash' | 'rainbow') => void;
  /** The picture leaves the hedgehog and moves there. */
  look: (x: number, y: number, ms: number) => void;
  complete: () => void;
}

export interface KarerContext { label: string; shortLabel: string; kind: 'talk' | 'inspect'; run: () => void }

const RAINBOW = [0xe8423c, 0xf08a34, 0xf4d248, 0x5cc25a, 0x46b4dc, 0x4a68d0, 0x8a4cc0] as const;
/** The order in which the pieces add their colours, so that the bands never jump. */
const BANDS = [0, 2, 1, 3, 4, 5, 6] as const;
/** The end of the railing where the nymph can be talked to. */
const NYMPH_AT = { x: 10162, y: 420 } as const;
const HEIGHT = 44, TURN_SEC = 0.22, RISE_SEC = 1.4;

interface Drone { sprite: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Ellipse; home: Point; x: number; y: number; clock: number; following: boolean; caught: boolean; gone: number }

/** The Karersee: a railing, a ranger, two drones, five pieces of a rainbow, and somebody who dived for a reason. */
export class KarerLake {
  /** open · ranger: ask him · drones: they have to come down · light: the pieces are up · rainbow: everybody looks · done */
  public stage: 'open' | 'ranger' | 'drones' | 'light' | 'rainbow' | 'done';
  /** How each piece stands. */
  public readonly turns: number[] = SHARDS.map(s => s.start);
  private light = followLight(this.turns);
  private turned = -1;
  private turnSec = 0;
  private tries = 0;
  private woods = false;
  private readonly shards: Phaser.GameObjects.Image[];
  private readonly drones: Drone[];
  private caught = 0;
  private lines = 0;
  private readonly guests: Walker[];
  private readonly harry: Phaser.GameObjects.Image;
  private readonly ranger: Phaser.GameObjects.Image;
  private readonly rangerShadow: Phaser.GameObjects.Ellipse;
  private readonly nymph: Phaser.GameObjects.Image;
  /** 0 under water, 1 up to the elbows in it. */
  private risen = 0;
  private wantsUp = false;
  private upSec = 0;
  private readonly bow: Phaser.GameObjects.Image;
  private readonly mirrored: Phaser.GameObjects.Image;
  /** How much of the rainbow stands, from the Rosengarten side over to the Latemar. */
  private shown = 0;
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly focus: Phaser.GameObjects.Graphics;
  private clock = 0;
  private readonly chats = new Map<string, number>();

  constructor(private readonly scene: Phaser.Scene, done: boolean, private readonly hooks: KarerHooks) {
    this.stage = done ? 'done' : 'open';
    const still = (key: string, x: number, y: number, scale = 1) => scene.add.image(x, y, key).setOrigin(0.5, 0.94).setScale(scale).setDepth(y);
    const shade = (x: number, y: number, w: number) => scene.add.ellipse(x, y, w, 7, 0x0b1214, 0.34).setDepth(y - 1);
    scene.add.image(MOON.x, MOON.y, SCENERY_SPRITES.karerMond).setDepth(4.8);
    this.bow = scene.add.image(LATEMAR.x, KARER_LAKE.top + 4, SCENERY_SPRITES.karerRegenbogen).setOrigin(0.5, 1).setDepth(5.6);
    this.mirrored = scene.add.image(LATEMAR.x, KARER_LAKE.top + 6, SCENERY_SPRITES.karerRegenbogen).setOrigin(0.5, 1).setAngle(180).setDepth(20);
    still(SCENERY_SPRITES.karerStumpf, HARRY.x + 24, HARRY.y);
    still(SCENERY_SPRITES.karerTafel, DECK.right + 72, 512);
    this.harry = still(SCENERY_SPRITES.kupferstecher, HARRY.x, HARRY.y - 24).setDepth(HARRY.y + 0.5);
    this.rangerShadow = shade(RANGER.x, RANGER.y, 26);
    this.ranger = scene.add.image(RANGER.x, RANGER.y - 16, SCENERY_SPRITES.rangerHornisse).setOrigin(0.5, 1).setDepth(RANGER.y).setFlipX(true);
    this.nymph = scene.add.image(NYMPH_AT.x, NYMPH_AT.y, SCENERY_SPRITES.nixe).setOrigin(0.5, 0).setDepth(NYMPH_AT.y).setVisible(false);
    this.shards = SHARDS.map(s => still(SCENERY_SPRITES.kristall, s.x, s.y).setVisible(done));
    // Two of the guests have come in costume, and hold very still so that nothing slips.
    [SCENERY_SPRITES.gastEinhorn, SCENERY_SPRITES.gastPrinzessin].forEach((key, i) => {
      const g = GUESTS[i + 1]!;
      shade(g.x, g.y, 28);
      still(key, g.x, g.y, 0.5).setOrigin(0.5, 0.98);
    });
    this.guests = [0, 3].map(i => new Walker(scene, i ? SPARROW_SHEET : HEN_SHEET, GUESTS[i]!.x, GUESTS[i]!.y, i ? 'idle_nw' : 'idle_n', 'walk', 4, 40));
    this.drones = done ? [] : DRONES.map((home, i) => ({
      sprite: scene.add.image(home.x, home.y - HEIGHT, SCENERY_SPRITES.drohne), shadow: scene.add.ellipse(home.x, home.y, 16, 5, 0x0b1214, 0.3).setDepth(20.5),
      home, x: home.x, y: home.y, clock: i * 2.1, following: false, caught: false, gone: 0
    }));
    this.fx = scene.add.graphics().setDepth(21);
    this.focus = scene.add.graphics().setDepth(760); // on the screen of a phone, so nothing is in front of it
    hooks.text(10162, 566, 'KARERSEE · LAGO DI CAREZZA', {
      fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#f6eeda', backgroundColor: '#1b2a24d8', padding: { x: 6, y: 3 }
    }).setOrigin(0.5).setDepth(566);
    if (done) this.settle();
    this.poseBow();
  }

  // --- For the scene ---

  /** Standing still and looking up. */
  public get watching(): boolean {
    return this.stage === 'rainbow';
  }

  public get objective(): string | null {
    if (this.stage === 'ranger') return 'Frag den Ranger am Geländer, ob ihr ans Ufer dürft.';
    if (this.stage === 'drones') return `Lock die Drohnen zum Ranger: ${this.caught} von ${DRONES.length}`;
    if (this.stage === 'light') return `Dreh die Scherben: ${COLOURS_AFTER[this.light.path.length]} von 7 Farben im Licht`;
    return this.stage === 'rainbow' ? 'Schauen.' : null;
  }

  public target(): { x: number; y: number; label: string } | null {
    const ranger = { x: RANGER.x, y: RANGER.y - 20, label: 'Ranger' };
    if (this.stage === 'ranger') return ranger;
    if (this.stage === 'drones') {
      const free = this.drones.find(d => !d.caught);
      return !free || free.following ? ranger : { x: free.x, y: free.y - HEIGHT, label: 'Drohne' };
    }
    if (this.stage !== 'light') return null;
    const last = SHARDS[this.light.path[this.light.path.length - 1]!]!;
    return { x: last.x, y: last.y - 16, label: 'Scherbe' };
  }

  public begin(): void {
    this.stage = 'ranger';
  }

  public get progress(): JobState | null {
    if (this.stage === 'open' || this.stage === 'done') return null;
    if (this.stage === 'ranger') return { stage: 'ranger', marks: [] };
    if (this.stage === 'drones') return { stage: 'drones', marks: this.drones.flatMap((d, i) => d.caught ? [i] : []) };
    // While the rainbow stands, one notch is missing again: whoever comes back may see it from the start.
    return { stage: 'light', marks: this.turns.map((t, i) => this.stage === 'rainbow' && i === this.turned ? (t + SHARDS[i]!.aims.length - 1) % SHARDS[i]!.aims.length : t) };
  }

  public resume({ stage, marks }: JobState): void {
    if (stage === 'ranger') this.stage = 'ranger';
    if (stage !== 'drones' && stage !== 'light') return;
    this.stage = 'drones';
    this.drones.forEach((d, i) => {
      if (stage === 'drones' && !marks.includes(i)) return;
      d.caught = true;
      d.gone = 9;
      this.caught++;
    });
    if (this.caught < DRONES.length) return;
    this.stage = 'light';
    this.shards.forEach(s => s.setVisible(true));
    if (stage !== 'light' || marks.length !== SHARDS.length || marks.some((t, i) => t >= SHARDS[i]!.aims.length)) return;
    const light = followLight(marks);
    if (light.whole) return;
    marks.forEach((t, i) => { this.turns[i] = t; });
    this.light = light;
  }

  /** What the action button does here. */
  public context(x: number, y: number): KarerContext | null {
    if (this.watching) return null;
    const near = (p: Point, reach: number) => Math.hypot(p.x - x, p.y - y) < reach;
    if (this.stage === 'light') {
      const i = SHARDS.findIndex(s => near(s, 34));
      if (i >= 0) return { label: 'Scherbe drehen', shortLabel: 'Drehen', kind: 'inspect', run: () => this.turn(i) };
    }
    if (near(RANGER, 50)) {
      if (this.stage === 'ranger') return { label: 'Sting fragen', shortLabel: 'Fragen', kind: 'talk', run: () => this.hooks.dialogue(RANGER_TALK, () => { this.stage = 'drones'; }) };
      if (!this.drones.some(d => d.following)) return this.chat('Sting', this.stage === 'done' ? RANGER_LATER : RANGER_CHATS);
    }
    if (this.stage === 'done') {
      if (this.risen > 0.9 && near(NYMPH_AT, 74)) return this.chat('Nixole Kidman', NYMPH_LATER);
      if (near(HARRY, 52)) return this.chat('Harry Rindini', HARRY_LATER);
    }
    return GUESTS.some(g => near(g, 32)) ? this.chat('Gäste', GUEST_TALKS) : null;
  }

  private chat(name: string, talks: readonly (readonly DialogueBeat[])[]): KarerContext {
    return { label: `${name} · Ratschen`, shortLabel: 'Ratschen', kind: 'talk', run: () => {
      const n = this.chats.get(name) ?? 0;
      this.chats.set(name, n + 1);
      this.hooks.dialogue(talks[n % talks.length]!);
    } };
  }

  // --- The job ---

  private setUpShards(): void {
    this.stage = 'light';
    this.shards.forEach((s, i) => {
      s.setVisible(true).setAlpha(0).setY(SHARDS[i]!.y - 26);
      this.scene.tweens.add({ targets: s, alpha: 1, y: SHARDS[i]!.y, delay: i * 180, duration: this.hooks.reducedMotion ? 1 : 420, ease: 'Bounce.easeOut' });
    });
    this.hooks.sound('lit');
  }

  /** One notch clockwise. */
  private turn(i: number): void {
    const lit = this.light.path.length, shard = SHARDS[i]!;
    this.turns[i] = (this.turns[i]! + 1) % shard.aims.length;
    this.light = followLight(this.turns);
    this.turned = i;
    this.turnSec = TURN_SEC;
    this.tries++;
    this.hooks.sound(this.light.path.length > lit ? 'lit' : 'turn');
    if (!this.light.path.includes(i)) return;
    const { end, whole } = this.light, at = SHARDS[this.light.path[this.light.path.length - 1]!]!;
    const note = (words: string, p: Point = at) => this.hooks.float(p.x, p.y - 44, words, '#fff4cc');
    if (whole) {
      this.solve();
      return;
    }
    if (end === 'gaeste') note(DAZZLED[this.lines++ % DAZZLED.length]!, aimPoint('gaeste'));
    else if (end === 'mitte') note(TOO_PALE);
    else if (end !== 'wald') note(IN_CIRCLES);
    else if (!this.woods) {
      this.woods = true;
      note(IN_THE_WOODS);
    }
    if (this.tries % 12 === 0) this.hooks.say(LIGHT_HINT, 4);
  }

  private solve(): void {
    const calm = this.hooks.reducedMotion;
    this.stage = 'rainbow';
    this.scene.time.delayedCall(700, () => {
      this.hooks.look(LATEMAR.x, 205, 1500);
      this.hooks.sound('rainbow');
      this.scene.tweens.add({ targets: this, shown: 1, delay: 600, duration: calm ? 1 : 2800, ease: 'Sine.easeInOut' });
      this.scene.tweens.add({ targets: this.harry, x: 10112, y: 470, delay: 500, duration: calm ? 1 : 2600, ease: 'Sine.easeInOut', onUpdate: () => this.harry.setDepth(this.harry.y) });
    });
    this.scene.time.delayedCall(5200, () => {
      this.hooks.look(NYMPH_AT.x, 372, 1200);
      this.wantsUp = true;
      this.hooks.sound('splash');
    });
    this.scene.time.delayedCall(7200, () => this.hooks.dialogue(NYMPH_TALK, () => {
      this.wantsUp = false;
      this.hooks.sound('splash');
      this.scene.time.delayedCall(1300, () => this.hooks.dialogue(KARER_COMPLETE, () => {
        this.stage = 'done';
        this.upSec = -6;
        this.scene.tweens.add({ targets: this.harry, x: HARRY.x, y: HARRY.y - 24, duration: 1800, ease: 'Sine.easeInOut', onComplete: () => this.harry.setDepth(HARRY.y + 0.5) });
        this.hooks.complete();
      }));
    }));
  }

  /** Loaded with the job behind it: the light goes through all five, and the rainbow stands. */
  private settle(): void {
    this.shown = 1;
    // The way over the front: right, deck, left, and back over both pieces in front.
    for (const [from, to] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 'mitte']] as const) this.turns[from] = SHARDS[from]!.aims.indexOf(to);
    this.light = followLight(this.turns);
  }

  // --- Every frame ---

  public update(dt: number, foot: Point): void {
    const near = foot.x > KARER_LAKE.left - 900 && foot.x < KARER_LAKE.right + 900;
    this.fx.setVisible(near);
    if (!near) return;
    this.clock += dt;
    this.turnSec = Math.max(0, this.turnSec - dt);
    this.fx.clear();
    this.focus.clear();
    for (const g of this.guests) g.update(dt);
    this.poseRanger();
    for (const d of this.drones) this.updateDrone(d, dt, foot);
    this.updateNymph(dt, foot);
    this.poseBow();
    if (this.stage === 'light' || this.stage === 'rainbow' || this.stage === 'done') this.drawLight();
  }

  private poseRanger(): void {
    const bob = this.hooks.reducedMotion ? 0 : Math.sin(this.clock * 2.6) * 2.4;
    this.ranger.setTexture(this.flutter(17) ? SCENERY_SPRITES.rangerHornisse : SCENERY_SPRITES.rangerHornisse2).setY(RANGER.y - 14 + bob);
    this.rangerShadow.setScale(1 - bob * 0.03);
  }

  private flutter(perSec: number): boolean {
    return !this.hooks.reducedMotion && Math.floor(this.clock * perSec) % 2 === 0;
  }

  private updateDrone(d: Drone, dt: number, foot: Point): void {
    d.clock += dt;
    if (d.gone > 0) {
      // Off to the insect hotel, rather quietly.
      d.gone += dt;
      d.x -= 90 * dt;
      d.y += 26 * dt;
      const left = Math.max(0, 1 - d.gone / 2.4);
      d.sprite.setAlpha(left);
      d.shadow.setAlpha(left * 0.3);
    } else if (!d.caught) {
      const away = Math.hypot(foot.x - d.x, foot.y - d.y), follows = this.stage === 'drones' && droneFollows(d.following, away);
      if (follows !== d.following) {
        d.following = follows;
        this.hooks.float(d.x, d.y - HEIGHT - 22, (follows ? DRONE_SEES : DRONE_LOST)[this.lines++ % 2]!, follows ? '#ffe896' : '#c8d4d8');
        if (follows) this.hooks.sound('buzz');
      }
      // Beside the hedgehog for the profile, or round and round over the water.
      const side = d.x < foot.x ? -1 : 1, i = this.drones.indexOf(d);
      const to = follows ? { x: foot.x + side * (40 + i * 16), y: foot.y - 4 + i * 8 }
        : { x: d.home.x + Math.cos(d.clock * 0.8) * 30, y: d.home.y + Math.sin(d.clock * 1.1) * 16 };
      const dx = to.x - d.x, dy = to.y - d.y, far = Math.hypot(dx, dy), step = Math.min(far, DRONE_SPEED * dt);
      if (far > 0.5) {
        d.x += (dx / far) * step;
        d.y += (dy / far) * step;
      }
      d.sprite.setFlipX((follows ? foot.x : to.x) < d.x);
      if (follows) this.focusFrame(foot);
      if (follows && Math.hypot(d.x - RANGER.x, d.y - RANGER.y) < RANGER_REACH) this.stopDrone(d);
    }
    const bob = this.hooks.reducedMotion ? 0 : Math.sin(d.clock * 3.4) * 3;
    d.sprite.setTexture(this.flutter(19) ? SCENERY_SPRITES.drohne : SCENERY_SPRITES.drohne2).setPosition(d.x, d.y - HEIGHT + bob).setDepth(d.y + 30);
    d.shadow.setPosition(d.x, d.y);
  }

  private stopDrone(d: Drone): void {
    d.caught = true;
    d.following = false;
    this.focus.clear();
    const talk = DRONE_TALKS[this.caught++]!;
    this.ranger.setFlipX(d.x < RANGER.x);
    this.hooks.sound('buzz');
    this.hooks.dialogue(talk, () => {
      d.gone = 0.001;
      if (this.caught === DRONES.length) this.setUpShards();
    });
  }

  /** What the drone has on its screen: four corners round a hedgehog. */
  private focusFrame(foot: Point): void {
    const w = 27, h = 21, y = foot.y - 14, a = this.hooks.reducedMotion || this.clock % 1 < 0.7 ? 0.9 : 0.35;
    this.focus.lineStyle(1.5, 0xfff4cc, a);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      this.focus.lineBetween(foot.x + sx * w, y + sy * h, foot.x + sx * (w - 8), y + sy * h).lineBetween(foot.x + sx * w, y + sy * h, foot.x + sx * w, y + sy * (h - 7));
    }
    this.focus.fillStyle(0xe84040, a).fillCircle(foot.x + w - 4, y - h + 5, 2);
  }

  private updateNymph(dt: number, foot: Point): void {
    if (this.stage === 'done') {
      // She looks out now and then, and stays for a word when the two are at the railing.
      this.upSec += dt;
      const company = this.risen > 0.5 && Math.hypot(foot.x - NYMPH_AT.x, foot.y - NYMPH_AT.y) < 110;
      if (this.upSec > 0 && !this.wantsUp) this.wantsUp = true;
      if (this.upSec > 9 && this.wantsUp && !company) {
        this.wantsUp = false;
        this.upSec = -11;
      }
    }
    this.risen = Math.max(0, Math.min(1, this.risen + (this.wantsUp ? dt : -dt) / RISE_SEC));
    this.nymph.setVisible(this.risen > 0.02);
    if (this.risen <= 0.02) return;
    const { height, width } = this.nymph, up = Math.round(height * this.risen * (2 - this.risen));
    const bob = this.hooks.reducedMotion ? 0 : Math.round(Math.sin(this.clock * 1.7) * 0.8);
    // The water hides whatever of her is not up yet.
    this.nymph.setPosition(NYMPH_AT.x, NYMPH_AT.y - up + bob).setCrop(0, 0, width, up);
    if (this.risen < 1) {
      const half = 16 + this.risen * 18;
      this.fx.lineStyle(1.5, 0xc8f4e4, 0.6 * (1 - this.risen) + 0.2).strokeEllipse(NYMPH_AT.x, NYMPH_AT.y - 1, half * 2, half * 0.5);
    }
  }

  private poseBow(): void {
    const w = this.bow.width * this.shown, h = this.bow.height, glow = this.hooks.reducedMotion ? 0 : Math.sin(this.clock * 0.9) * 0.05;
    this.bow.setVisible(this.shown > 0).setCrop(0, 0, w, h).setAlpha((this.stage === 'done' ? 0.72 : 0.9) + glow);
    // Turned by half a circle, not flipped: a flipped picture cannot be cropped. It grows from its other end.
    this.mirrored.setVisible(this.shown > 0).setCrop(this.bow.width - w, 0, w, h).setAlpha((this.stage === 'done' ? 0.2 : 0.28) + glow * 0.5);
  }

  /** Moonlight from piece to piece, with one more colour in it each time. */
  private drawLight(): void {
    const { path, end } = this.light, dim = this.stage === 'done' ? 0.4 : 1;
    this.ray(MOON, this.top(0), 0, dim * 0.75);
    for (let n = 0; n < path.length; n++) {
      const i = path[n]!, from = this.top(i), colours = COLOURS_AFTER[n + 1]!;
      this.fx.fillStyle(0xffffff, (0.2 + 0.08 * Math.sin(this.clock * 4 + i)) * dim).fillCircle(from.x, from.y + 3, 15);
      const to = aimPoint(n + 1 < path.length ? path[n + 1]! : end);
      if (this.turnSec > 0 && this.turned === i) {
        // Still swinging round: a stump of light, and nothing further on.
        const aims = SHARDS[i]!.aims, now = this.turns[i]!, was = aimPoint(aims[(now + aims.length - 1) % aims.length]!);
        const a = Math.atan2(was.y - from.y, was.x - from.x), turn = (Math.atan2(to.y - from.y, to.x - from.x) - a + Math.PI * 4) % (Math.PI * 2);
        const angle = a + turn * (1 - this.turnSec / TURN_SEC);
        this.ray(from, { x: from.x + Math.cos(angle) * 120, y: from.y + Math.sin(angle) * 120 }, colours, dim);
        return;
      }
      this.ray(from, to, colours, dim);
    }
    if (typeof end === 'string') {
      const p = end === 'mitte' ? DEEP : aimPoint(end), r = 9 + Math.sin(this.clock * 5) * 1.5;
      this.fx.fillStyle(0xfff8dc, 0.3 * dim).fillEllipse(p.x, p.y, r * 3.4, r * (end === 'mitte' ? 1.3 : 2)).fillStyle(0xffffff, 0.45 * dim).fillEllipse(p.x, p.y, r * 1.6, r * 0.7);
    }
  }

  private top(i: number): Point {
    return { x: SHARDS[i]!.x, y: SHARDS[i]!.y - SHARD_TOP };
  }

  private ray(from: Point, to: Point, colours: number, alpha: number): void {
    const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    const flicker = this.hooks.reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(this.clock * 7);
    this.fx.lineStyle(9 + colours * 1.6, 0xf4f8ff, 0.1 * alpha * flicker).lineBetween(from.x, from.y, to.x, to.y);
    if (!colours) {
      this.fx.lineStyle(3, 0xfdfbe8, 0.55 * alpha * flicker).lineBetween(from.x, from.y, to.x, to.y);
      return;
    }
    const bands = BANDS.slice(0, colours).sort((a, b) => a - b);
    bands.forEach((band, k) => {
      const off = (k - (bands.length - 1) / 2) * 1.8;
      this.fx.lineStyle(1.9, RAINBOW[band]!, 0.82 * alpha * flicker).lineBetween(from.x + nx * off, from.y + ny * off, to.x + nx * off, to.y + ny * off);
    });
  }
}
