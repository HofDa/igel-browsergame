import type * as Phaser from 'phaser';
import { COMMON_TOAD_SHEET, DORMOUSE_SHEET, SPARROW_SHEET } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import type { JobState } from './BeutezugState';
import type { Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';
import {
  BOARD, BOARD_TALK, BUFFET, CHECK_OUT, crow, GRUMBLES, GUEST_TENT, type Hour, HOUR_NAMES, hourAt, moonOver, type Outcome, PANORAMA, REACTIONS, READ_IT,
  SOLO, SOLO_LATER, SUMMITS, TENTS, timeAt, UHR_COMPLETE
} from './SonnenuhrStory';
import { Walker } from './Walker';

export interface SonnenuhrHooks {
  reducedMotion: boolean;
  text: (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
  float: (x: number, y: number, words: string, color: string) => void;
  say: (line: string, sec: number) => void;
  dialogue: (beats: readonly DialogueBeat[], then?: () => void) => void;
  sound: (kind: 'tick' | 'crow' | 'eat' | 'clink' | 'snore' | 'cash' | 'cases') => void;
  /** The picture leaves the hedgehog and moves there; without a place it comes back. */
  look: (to?: Point) => void;
  complete: () => void;
}

export interface SonnenuhrContext { label: string; shortLabel: string; kind: 'talk' | 'inspect' | 'read'; run: () => void }

interface Guest { who: Walker; tent: Point; out: boolean; alpha: number; bag: Phaser.GameObjects.Image | null }

const SIGN: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'system-ui, sans-serif', fontSize: '9px', fontStyle: 'bold', color: '#f6eeda', backgroundColor: '#3a2410e8', padding: { x: 4, y: 1 }
};
const CROW_SEC = 1.5;

/** The meadow under the Sexten sundial: three tents, a board with rules, and a rooster on a post he pays rent for. */
export class SonnenuhrMeadow {
  /** open · hours: call one · done */
  public stage: 'open' | 'hours' | 'done';
  /** Something is happening at the tents, and everybody watches. */
  public watching = false;
  private read = false;
  private fed = false;
  private tries = 0;
  private hour: Hour | null = null;
  private readonly heard = new Set<Outcome>();
  private readonly tents: Phaser.GameObjects.Image[];
  private readonly rooster: Phaser.GameObjects.Image;
  private readonly moon: Phaser.GameObjects.Image;
  private readonly names: Phaser.GameObjects.Text[];
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly beam: Phaser.GameObjects.Graphics;
  private readonly guests: Guest[];
  private crowSec = 0;
  /** Until he crows again because nobody asked him to. */
  private ownWill = 6;
  private clock = 0;
  private chats = 0;

  constructor(private readonly scene: Phaser.Scene, done: boolean, private readonly hooks: SonnenuhrHooks) {
    this.stage = done ? 'done' : 'open';
    const still = (key: string, x: number, y: number) => scene.add.image(x, y, key).setOrigin(0.5, 0.94).setDepth(y);
    this.moon = scene.add.image(SUMMITS[2]!.x, 60, SCENERY_SPRITES.karerMond).setDepth(4.8);
    scene.add.image(PANORAMA.left, PANORAMA.foot, SCENERY_SPRITES.sonnenuhr).setOrigin(0, 1).setDepth(5);
    this.names = SUMMITS.map(s => hooks.text(s.x, 151, s.name, SIGN).setOrigin(0.5).setDepth(5.6));
    this.tents = TENTS.map(t => still(done ? SCENERY_SPRITES.glampingzelt2 : SCENERY_SPRITES.glampingzelt, t.x, t.y));
    still(SCENERY_SPRITES.hausordnung, BOARD.x, BOARD.y);
    if (!done) still(SCENERY_SPRITES.fruehstueck, BUFFET.x, BUFFET.y);
    scene.add.ellipse(SOLO.x, SOLO.y, 26, 7, 0x0b1214, 0.34).setDepth(SOLO.y - 1);
    this.rooster = scene.add.image(SOLO.x, SOLO.y + 2, SCENERY_SPRITES.hahn).setOrigin(0.5, 1).setDepth(SOLO.y);
    hooks.text(TENTS[1]!.x, TENTS[1]!.y + 36, 'GLAMPING · AB 390 €', { ...SIGN, fontSize: '10px', backgroundColor: '#1b2a24d8' }).setOrigin(0.5).setDepth(TENTS[1]!.y + 36);
    this.clockText = hooks.text(0, 0, '', { ...SIGN, fontSize: '12px', color: '#ffe89c', backgroundColor: '#1c2440e8', padding: { x: 5, y: 2 } }).setOrigin(0.5).setDepth(2176).setVisible(false);
    this.beam = scene.add.graphics().setDepth(20);
    this.guests = done ? [] : GUEST_TENT.map((tent, i) => {
      const at = { x: TENTS[tent]!.x - 6 + (i % 2) * 12, y: TENTS[tent]!.y + 6 };
      const [sheet, walk] = tent === 0 ? [DORMOUSE_SHEET, 'hop'] as const : tent === 1 ? [SPARROW_SHEET, 'hop'] as const : [COMMON_TOAD_SHEET, 'walk'] as const;
      const who = new Walker(scene, sheet, at.x, at.y, 'idle_n', walk, 4, 78 - i * 3);
      who.setAlpha(0);
      return { who, tent: at, out: false, alpha: 0, bag: null };
    });
  }

  // --- For the scene ---

  public get objective(): string | null {
    if (this.stage !== 'hours') return null;
    if (this.watching) return 'Schauen, was passiert.';
    if (!this.read) return 'Lies die Hausordnung bei den Zelten.';
    return this.fed ? 'Gefrühstückt haben sie. Ruf die nächste Stunde aus.' : 'Stell dich unter einen Berg und ruf die Stunde aus.';
  }

  public target(x: number): { x: number; y: number; label: string } | null {
    if (this.stage !== 'hours') return null;
    return this.read ? { x: Math.max(SUMMITS[0]!.x, Math.min(SUMMITS[4]!.x, x)), y: 192, label: 'Fünf Berge' } : { x: BOARD.x, y: BOARD.y - 30, label: 'Hausordnung' };
  }

  public begin(): void {
    this.stage = 'hours';
  }

  public get progress(): JobState | null {
    return this.stage === 'hours' ? { stage: 'hours', marks: [...this.read ? [1] : [], ...this.fed ? [2] : []] } : null;
  }

  public resume({ stage, marks }: JobState): void {
    if (stage !== 'hours') return;
    this.stage = 'hours';
    this.read = marks.includes(1);
    this.fed = marks.includes(2);
  }

  /** The hour hangs under the hedgehog, where the name of the rooster would hang too. */
  public get tellsTime(): boolean {
    return this.clockText.visible;
  }

  public get hasEaten(): boolean {
    return this.fed;
  }

  /** What the action button does here. */
  public context(x: number, y: number): SonnenuhrContext | null {
    if (this.watching) return null;
    const hour = this.stage === 'hours' ? hourAt(x, y) : null;
    if (hour) return { label: `${HOUR_NAMES[hour]} ausrufen`, shortLabel: 'Rufen', kind: 'inspect', run: () => this.call(hour) };
    if (this.stage !== 'open' && Math.hypot(BOARD.x - x, BOARD.y - y) < 40) {
      return { label: 'Hausordnung lesen', shortLabel: 'Lesen', kind: 'read', run: () => this.hooks.dialogue(BOARD_TALK, () => { this.read = true; }) };
    }
    if (this.stage === 'done' && Math.hypot(SOLO.x - x, SOLO.y - y) < 46) {
      return { label: 'Hahn Solo · Ratschen', shortLabel: 'Ratschen', kind: 'talk', run: () => this.hooks.dialogue(SOLO_LATER[this.chats++ % SOLO_LATER.length]!) };
    }
    return null;
  }

  // --- The job ---

  private after(sec: number, then: () => void): void {
    this.scene.time.delayedCall(sec * 1000, then);
  }

  private crows(): void {
    this.crowSec = CROW_SEC;
    this.hooks.sound('crow');
    this.after(0.25, () => this.hooks.float(SOLO.x + 20, SOLO.y - 88, 'KIKERIKI!', '#ffe89c'));
  }

  private call(hour: Hour): void {
    const { outcome, fed } = crow(hour, this.fed);
    this.watching = true;
    this.tries++;
    this.hooks.look({ x: SOLO.x, y: 372 });
    this.after(0.5, () => this.crows());
    this.after(1.9, () => {
      this.act(outcome);
      this.after(outcome === 'eat' || outcome === 'drink' ? 3 : 1.8, () => {
        this.fed = fed;
        if (outcome === 'leave') return this.hooks.dialogue(CHECK_OUT, () => this.checkOut());
        const back = () => {
          this.goHome();
          this.after(0.9, () => {
            this.watching = false;
            this.hooks.look();
            if (!this.fed && this.tries % 4 === 0) this.hooks.say(READ_IT, 4.4);
          });
        };
        if (this.heard.has(outcome)) {
          GRUMBLES[outcome].forEach((line, i) => this.after(i * 0.7, () => {
            const g = this.guests[i ? 4 : 1]!;
            this.hooks.float(outcome === 'nap' ? TENTS[i + 1]!.x : g.who.x, outcome === 'nap' ? TENTS[i + 1]!.y - 90 : g.who.y - 42, line, '#fff4cc');
          }));
          return this.after(1.7, back);
        }
        this.heard.add(outcome);
        this.hooks.dialogue(REACTIONS[outcome], back);
      });
    });
  }

  private act(outcome: Outcome): void {
    if (outcome === 'nap') {
      this.lights(false);
      this.hooks.sound('snore');
      TENTS.forEach((t, i) => this.after(0.3 + i * 0.35, () => this.hooks.float(t.x + 12, t.y - 74, 'Zzz', '#c8d8ff')));
      return;
    }
    const table = outcome === 'eat' || outcome === 'drink';
    if (!table) this.hooks.look({ x: SOLO.x, y: 424 }); // clear of the words at the bottom of a flat screen
    this.guests.forEach((g, i) => {
      g.out = true;
      // To the table, or no further than the door mat.
      const to = table ? { x: BUFFET.x - 48 + i * 24, y: BUFFET.y + 10 + (i % 2) * 9 } : { x: g.tent.x + (i % 2 ? 12 : -8), y: g.tent.y + 13 };
      g.who.stand = table ? 'idle_n' : i % 2 ? 'idle_w' : 'idle_e';
      // Round the outside of the tents, not through them.
      const lane = g.tent.x < 16540 ? 16541 : g.tent.x < 16660 ? 16659 : 16767;
      g.who.speed = table ? 118 - i * 4 : 40;
      g.who.steps = table ? [{ x: lane, y: g.tent.y }, { x: lane, y: BUFFET.y + 44 }, to] : [to];
    });
    if (table) this.after(1.9, () => this.hooks.sound(outcome === 'eat' ? 'eat' : 'clink'));
    else if (outcome === 'pay') this.after(0.8, () => this.hooks.sound('cash'));
  }

  private goHome(): void {
    this.lights(true);
    for (const g of this.guests) {
      if (!g.out) continue;
      const back = g.who.steps.length || g.who.y < g.tent.y - 20;
      const lane = g.tent.x < 16540 ? 16541 : g.tent.x < 16660 ? 16659 : 16767;
      g.who.steps = [...back ? [{ x: lane, y: BUFFET.y + 44 }, { x: lane, y: g.tent.y }] : [], { ...g.tent, then: () => { g.out = false; } }];
    }
  }

  private lights(on: boolean): void {
    for (const t of this.tents) t.setTexture(on ? SCENERY_SPRITES.glampingzelt : SCENERY_SPRITES.glampingzelt2);
  }

  /** Down the meadow with four small wheels each, and out of the valley. */
  private checkOut(): void {
    this.lights(false);
    this.hooks.look({ x: 16640, y: 500 });
    this.hooks.sound('cases');
    this.guests.forEach((g, i) => {
      g.bag = this.scene.add.image(g.who.x, g.who.y, SCENERY_SPRITES.rollkoffer).setOrigin(0.5, 1);
      g.who.speed = 74 - i * 2;
      g.who.leaving = true;
      g.who.steps = [{ x: 16560 + i * 26, y: 520 + (i % 2) * 12 }, { x: 16640 + i * 14, y: 590 + (i % 2) * 10 }, { x: 16790, y: 604 + (i % 2) * 10 }];
    });
    this.after(4.2, () => this.hooks.dialogue(UHR_COMPLETE, () => {
      this.stage = 'done';
      this.watching = false;
      this.crows();
      this.hooks.look();
      this.hooks.complete();
    }));
  }

  // --- Every frame ---

  public update(dt: number, foot: Point): void {
    if (foot.x < 15500) return;
    this.clock += dt;
    this.crowSec = Math.max(0, this.crowSec - dt);
    if (this.stage === 'done' && !this.watching && Math.hypot(foot.x - SOLO.x, foot.y - SOLO.y) < 280) {
      this.ownWill -= dt;
      if (this.ownWill <= 0) {
        this.ownWill = 34;
        this.crows();
      }
    }
    const open = this.crowSec > 0.15 && this.crowSec < CROW_SEC - 0.1, shake = open && !this.hooks.reducedMotion ? Math.sin(this.clock * 34) * 0.6 : 0;
    this.rooster.setTexture(open ? SCENERY_SPRITES.hahn2 : SCENERY_SPRITES.hahn).setPosition(SOLO.x + shake, SOLO.y + 2);
    for (const g of this.guests) this.updateGuest(g, dt);
    this.tellTime(foot);
  }

  private updateGuest(g: Guest, dt: number): void {
    if (!g.out && g.alpha <= 0) return;
    if (!g.who.leaving || g.alpha < 1) {
      g.alpha = Math.max(0, Math.min(1, g.alpha + (g.out ? dt : -dt) * 4));
      g.who.setAlpha(g.alpha);
    }
    if (g.who.leaving && !g.who.steps.length) {
      g.out = false;
      g.alpha = 0;
      g.who.setAlpha(0);
      g.bag?.setVisible(false);
      return;
    }
    const x = g.who.x;
    g.who.update(dt);
    if (!g.bag) return;
    const side = g.who.x >= x ? -1 : 1, hop = this.hooks.reducedMotion ? 0 : Math.abs(Math.sin(this.clock * 15 + x)) * 1.6;
    g.bag.setPosition(g.who.x + side * 15, g.who.y + 2 - hop).setDepth(g.who.y - 0.5).setAlpha(g.who.sprite.alpha);
  }

  /** The moon goes where the hedgehog goes, the summit under it lights up, and that is the hour. */
  private tellTime(foot: Point): void {
    const { x, y } = moonOver(foot.x);
    this.moon.setPosition(x, y);
    const hour = hourAt(foot.x, foot.y), playing = this.stage === 'hours' && !this.watching;
    if (hour !== this.hour) {
      this.hour = hour;
      this.names.forEach((n, i) => n.setColor(SUMMITS[i]!.hour === hour ? '#2a1a08' : '#f6eeda').setBackgroundColor(SUMMITS[i]!.hour === hour ? '#ffe08a' : '#3a2410e8'));
      if (hour && playing) this.hooks.sound('tick');
    }
    const words = this.stage === 'open' || this.watching ? null : timeAt(foot.x, foot.y);
    this.clockText.setVisible(!!words);
    this.beam.clear();
    if (!words) return;
    if (this.clockText.text !== words) this.clockText.setText(words);
    // Under the paws: over the head hang the names of the mountains.
    this.clockText.setPosition(Math.min(foot.x, 16782 - this.clockText.displayWidth / 2), foot.y + 17);
    // Moonlight between the fence and the paws, brighter on the full hour.
    const a = hour ? 0.085 : 0.035;
    for (const w of [9, 15, 21]) {
      this.beam.fillStyle(0xfdf6d8, a)
        .fillTriangle(x - w * 0.5, 178, x + w * 0.5, 178, foot.x + w, foot.y + 4)
        .fillTriangle(x - w * 0.5, 178, foot.x + w, foot.y + 4, foot.x - w, foot.y + 4);
    }
  }
}
