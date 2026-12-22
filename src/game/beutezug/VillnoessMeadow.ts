import type * as Phaser from 'phaser';
import type { JobState } from './BeutezugState';
import { BRILLENSCHAF_SHEET, HEN_SHEET, SPARROW_SHEET } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import { MEADOW_TALKS } from './MeadowTalks';
import type { DialogueBeat } from './QuestSystem';
import {
  BUS, BUS_FRONT, BUS_REAR, departure, DOOR, ELTON, FLAG, GACKIE, GACKIE_TALKS, GEISLER, GROUP_TALKS, GUIDE, guideWatches, MAEHDONNA,
  PHOTO_LINE, RANUI, STOP_SECONDS, TASKS, type Task
} from './VillnoessStory';
import { Walker } from './Walker';

export interface VillnoessHooks {
  reducedMotion: boolean;
  text: (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
  honk: (x: number, y: number) => void;
  shutter: () => void;
  bell: () => void;
  /** The coach left although it should have stayed. */
  missed: () => void;
  stuck: () => void;
  looked: () => void;
}

interface Guest { who: Walker; phone: Phaser.GameObjects.Image | null; flashSec: number; aboard: boolean }

const SIGN: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'system-ui, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#ffe89c', backgroundColor: '#2c1636e8', padding: { x: 6, y: 3 }
};
/** Ambient coaches do not wait the full four minutes; nobody would notice. */
const SHORT_STOP = 13;

/** The meadow at Ranui: the chapel under the Geisler, the sheep, and one coach after the other. */
export class VillnoessMeadow {
  /** open: coaches come and go · hold: one of them shall stay · looking: it did · done */
  public stage: 'open' | 'hold' | 'looking' | 'done';
  private phase: 'away' | 'arriving' | 'stopped' | 'boarding' | 'leaving' | 'stuck' = 'away';
  private readonly done = new Set<Task>();
  private readonly bus: Phaser.GameObjects.Image;
  private readonly clockSign: Phaser.GameObjects.Text;
  private readonly nameSign: Phaser.GameObjects.Text;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly flash: Phaser.GameObjects.Graphics;
  private readonly flag: Phaser.GameObjects.Image;
  private readonly elton: Walker;
  private readonly maehdonna: Walker;
  private gackie: Walker | null = null;
  private guide: Walker | null = null;
  private guests: Guest[] = [];
  private busX: number = BUS.from;
  private busSpeed = 0;
  /** Counts down whatever the coach is doing: the pause, or the stop. */
  private left = 1.5;
  private clock = 0;
  /** This coach was already here when Elton Schur asked. */
  private tooLate = false;
  private lookSec = 0;
  private bellSec = 0;
  private shutterSec = 0;
  private honkSec = 0;
  /** How many chats there were with each of them. */
  private readonly chats = new Map<string, number>();

  constructor(private readonly scene: Phaser.Scene, done: boolean, private readonly hooks: VillnoessHooks) {
    this.stage = done ? 'done' : 'open';
    const still = (key: string, x: number, y: number, scale = 1) => scene.add.image(x, y, key).setOrigin(0.5, 0.94).setScale(scale).setDepth(y);
    still(SCENERY_SPRITES.ranuiKirchlein, RANUI.x, RANUI.y);
    for (const x of [11062, 11122, 11240, 11290]) still(SCENERY_SPRITES.larchFence, x, 303, 0.86);
    this.glow = scene.add.image(GEISLER.x, GEISLER.y, SCENERY_SPRITES.geislerGlow).setScale(GEISLER.scale).setDepth(5.5).setAlpha(0);
    this.bus = scene.add.image(BUS.from, BUS.y, SCENERY_SPRITES.blitzBus).setOrigin(0.5, 0.94).setDepth(BUS.y).setVisible(false);
    this.flag = still(SCENERY_SPRITES.tourFlag, FLAG.x, FLAG.y).setVisible(false);
    this.clockSign = hooks.text(BUS.stop, BUS.y - 96, '', SIGN).setOrigin(0.5).setDepth(2176).setVisible(false);
    this.nameSign = hooks.text(0, 0, '', { ...SIGN, fontSize: '10px', color: '#a5ffeb', backgroundColor: '#112428cc', padding: { x: 4, y: 2 } }).setOrigin(0.5).setDepth(2050).setVisible(false);
    this.flash = scene.add.graphics().setDepth(2110);
    this.elton = new Walker(scene, BRILLENSCHAF_SHEET, ELTON.x, ELTON.y, 'idle_ne', 'walk', 4, 24);
    this.maehdonna = new Walker(scene, BRILLENSCHAF_SHEET, MAEHDONNA.x, MAEHDONNA.y, 'graze_w', 'walk', 6, 30);
    hooks.text(11294, 242, 'RANUI · 1744', { ...SIGN, fontSize: '11px', color: '#f6eeda', backgroundColor: '#1b2a24d8' }).setOrigin(0.5).setDepth(243);
    if (done) this.settleGackie();
  }

  private settleGackie(x: number = GACKIE.x, y: number = GACKIE.y): void {
    this.gackie = new Walker(this.scene, HEN_SHEET, x, y, 'idle_n', 'walk', 4, 40);
    this.gackie.steps = [{ ...GACKIE }];
  }

  public begin(): void {
    this.stage = 'hold';
    // Whichever coach stands there already is about to go. The next one counts.
    if (this.phase === 'away') this.left = Math.min(this.left, 1.5);
    else if (this.phase === 'arriving') return;
    else this.left = Math.min(this.left, 0.5);
    this.tooLate = this.phase !== 'away';
  }

  /** A coach does not wait for a reload; the next one comes. */
  public get progress(): JobState | null {
    return this.stage === 'hold' || this.stage === 'looking' ? { stage: 'hold', marks: [] } : null;
  }

  public resume({ stage }: JobState): void {
    if (stage === 'hold') this.begin();
  }

  /** No heist begins from here while a coach is being kept; the Eisacktal one reaches as far as the sheep. */
  public holds(x: number): boolean {
    return (this.stage === 'hold' || this.stage === 'looking') && x > BUS_FRONT.x - 60;
  }

  /** The coach is here, it can still be kept, and this has not been seen to yet. */
  public open(task: Task): boolean {
    return this.stage === 'hold' && this.phase === 'stopped' && !this.tooLate && !this.done.has(task);
  }

  public get watching(): boolean {
    return this.stage === 'looking';
  }

  public get hush(): boolean {
    return this.stage === 'looking';
  }

  public get objective(): string | null {
    if (this.stage === 'looking') return 'Schauen.';
    if (this.stage !== 'hold') return null;
    if (this.phase !== 'stopped' || this.tooLate) return 'Warte vor dem Kirchlein auf den nächsten Bus.';
    const todo = TASKS.filter(t => !this.done.has(t)).map(t => ({ schaf: 'Mähdonna vor den Bus', kabel: 'Zündkabel am Heck', faehnchen: 'Fähnchen vom Reiseleiter' })[t]);
    return `Abfahrt in ${departure(this.left)}: ${todo.join(' · ')}`;
  }

  public target(): { x: number; y: number; label: string } | null {
    if (this.stage !== 'hold') return null;
    if (this.open('schaf')) return { x: this.maehdonna.x, y: this.maehdonna.y, label: 'Mähdonna' };
    if (this.open('kabel')) return { ...BUS_REAR, label: 'Zündkabel' };
    if (this.open('faehnchen')) return { ...FLAG, label: 'Fähnchen' };
    return { x: ELTON.x, y: ELTON.y - 40, label: 'Nächster Bus' };
  }

  /** The guide has his eye on the flag just now. */
  public get flagWatched(): boolean {
    return guideWatches(this.clock);
  }

  public sheep(): { x: number; y: number } {
    return { x: this.maehdonna.x, y: this.maehdonna.y };
  }

  public sendSheep(): void {
    this.done.add('schaf');
    this.maehdonna.stand = 'graze_w';
    this.maehdonna.steps = [{ x: 10962, y: 366 }, { ...BUS_FRONT }];
  }

  public unplug(): void {
    this.done.add('kabel');
  }

  public takeFlag(): void {
    this.done.add('faehnchen');
    this.flag.setVisible(false);
  }

  /** Whose name hangs over them: the hen that stayed and the two sheep, when somebody is near enough to talk to them. */
  private named(x: number, y: number): { name: 'Gackie Kennedy' | 'Elton Schur' | 'Mähdonna'; who: Walker } | null {
    const by = (p: Walker | null, reach: number): p is Walker => !!p && Math.hypot(p.x - x, p.y - y) < reach;
    if (this.stage === 'hold' || this.stage === 'looking') return null;
    if (by(this.gackie, 40)) return { name: 'Gackie Kennedy', who: this.gackie };
    // Until his job is done Elton Schur has that to talk about.
    if (this.stage === 'done' && by(this.elton, 56)) return { name: 'Elton Schur', who: this.elton };
    return by(this.maehdonna, 56) ? { name: 'Mähdonna', who: this.maehdonna } : null;
  }

  public chatPartner(x: number, y: number): { name: string; lines: () => readonly DialogueBeat[] } | null {
    if (this.stage === 'hold' || this.stage === 'looking') return null;
    const near = this.named(x, y);
    const name = near?.name ?? (this.phase === 'stopped' && this.guests.some(g => !g.who.steps.length && Math.hypot(g.who.x - x, g.who.y - y) < 34) ? 'Reisegruppe' : null);
    if (name) {
      const talks = name === 'Reisegruppe' ? GROUP_TALKS : name === 'Gackie Kennedy' ? GACKIE_TALKS : MEADOW_TALKS[name];
      return { name, lines: () => {
        const n = this.chats.get(name) ?? 0;
        this.chats.set(name, n + 1);
        return talks[n % talks.length]!;
      } };
    }
    return null;
  }

  /** The evening light on the rock, and nobody holds anything in front of it. */
  public everybodyLooks(): void {
    this.stage = 'looking';
    this.lookSec = 0;
    this.bellSec = 1.2;
    this.guests.forEach((g, i) => {
      g.aboard = false;
      g.who.steps = [{ ...PHOTO_LINE[i]! }];
    });
    if (this.guide) this.guide.steps = [{ x: GUIDE.x, y: GUIDE.y }];
    this.elton.stand = 'idle_n';
  }

  /** All aboard, except one. */
  public release(): void {
    this.stage = 'done';
    const stays = this.guests.splice(3, 1)[0];
    if (stays) {
      this.settleGackie(stays.who.x, stays.who.y);
      stays.who.destroy();
    }
    this.elton.stand = 'idle_ne';
    this.board();
  }

  public update(dt: number, foot: { x: number; y: number }): void {
    if (Math.abs(foot.x - RANUI.x) > 1000) return;
    this.clock += dt;
    for (const a of [this.elton, this.maehdonna, this.gackie, this.guide]) a?.update(dt);
    for (const g of this.guests) if (!g.aboard) g.who.update(dt);
    this.driveBus(dt, foot);
    this.takePictures(dt, foot);
    this.shine(dt);

    const near = this.named(foot.x, foot.y);
    this.nameSign.setVisible(!!near);
    if (near) {
      if (this.nameSign.text !== near.name) this.nameSign.setText(near.name);
      this.nameSign.setPosition(near.who.x, near.who.y - (near.name === 'Gackie Kennedy' ? 48 : 58));
    }

    const seen = this.stage === 'hold' && this.phase === 'stopped' && !this.tooLate;
    this.clockSign.setVisible(seen);
    if (seen) {
      const words = `Abfahrt ${departure(this.left)}`;
      if (this.clockSign.text !== words) this.clockSign.setText(words);
    }
  }

  private driveBus(dt: number, foot: { x: number; y: number }): void {
    this.honkSec = Math.max(0, this.honkSec - dt);
    const roll = (to: number) => {
      // It brakes for the stop and for hedgehogs.
      const blocked = foot.x < this.busX - 40 && foot.x > this.busX - 150 && Math.abs(foot.y - BUS.y) < 26;
      const wanted = blocked ? 0 : Math.min(165, 30 + Math.abs(this.busX - to) * 1.6);
      if (blocked && this.honkSec <= 0) {
        this.honkSec = 3;
        this.hooks.honk(this.busX - 60, BUS.y - 70);
      }
      this.busSpeed += Math.max(-420 * dt, Math.min(110 * dt, wanted - this.busSpeed));
      this.busX = Math.max(to, this.busX - this.busSpeed * dt);
      const alpha = Math.min(1, (BUS.from - this.busX) / 70 + 0.02, (this.busX - BUS.to) / 80);
      const hop = this.hooks.reducedMotion ? 0 : Math.sin(this.busX * 0.35) * 0.5;
      this.bus.setVisible(true).setPosition(this.busX, BUS.y + hop).setAlpha(Math.max(0, alpha));
      return this.busX <= to + 0.5;
    };
    if (this.phase === 'away') {
      this.left -= dt;
      if (this.left > 0) return;
      this.phase = 'arriving';
      this.busX = BUS.from;
      this.busSpeed = 140;
    } else if (this.phase === 'arriving') {
      if (!roll(BUS.stop)) return;
      this.phase = 'stopped';
      this.tooLate = false;
      this.left = this.stage === 'hold' ? STOP_SECONDS : SHORT_STOP;
      this.unload();
    } else if (this.phase === 'stopped') {
      // With everything seen to, the last minutes fly.
      this.left -= dt * (this.stage === 'hold' && this.done.size === TASKS.length ? 5 : 1);
      if (this.left > 0) return;
      if (this.stage === 'hold' && this.done.size === TASKS.length && !this.tooLate) {
        this.phase = 'stuck';
        this.guests.forEach((g, i) => {
          this.dropPhone(g);
          g.who.steps = [{ x: DOOR.x + 30 + (i % 4) * 24, y: 362 + Math.floor(i / 4) * 18 }];
        });
        if (this.guide) this.guide.steps = [{ x: DOOR.x + 4, y: 372 }];
        this.scene.time.delayedCall(2300, () => this.hooks.stuck());
      } else this.board();
    } else if (this.phase === 'boarding') {
      if (this.guests.some(g => !g.aboard) || this.guide?.steps.length) return;
      this.guests.splice(0).forEach(g => g.who.destroy());
      this.guide?.destroy();
      this.guide = null;
      this.phase = 'leaving';
      this.busSpeed = 0;
      if (this.stage === 'hold' && !this.tooLate) this.hooks.missed();
      this.tooLate = false;
      this.done.clear();
      if (Math.hypot(this.maehdonna.x - MAEHDONNA.x, this.maehdonna.y - MAEHDONNA.y) > 4) this.maehdonna.steps = [{ x: 10962, y: 372 }, { ...MAEHDONNA }];
    } else if (this.phase === 'leaving') {
      // Not over a sheep that is still on its way.
      if (this.maehdonna.steps.length > 1 || !roll(BUS.to)) return;
      this.bus.setVisible(false);
      this.phase = 'away';
      this.left = this.stage === 'hold' ? 1.5 : 11;
    }
  }

  private unload(): void {
    this.flag.setVisible(true);
    this.guide = new Walker(this.scene, SPARROW_SHEET, DOOR.x, DOOR.y, 'idle_w', 'hop', 4, 150);
    this.guide.steps = [{ ...GUIDE }];
    this.guests = PHOTO_LINE.map((spot, i) => {
      const who = new Walker(this.scene, i % 3 === 1 ? SPARROW_SHEET : HEN_SHEET, DOOR.x + (i % 3) * 7, DOOR.y + (i % 2) * 6, 'idle_n', i % 3 === 1 ? 'hop' : 'walk', 4, 84 - i * 4);
      const guest: Guest = { who, phone: null, flashSec: 0.4 + (i * 0.37) % 1.1, aboard: false };
      // Since that one evening a few of them leave the phone in the bag.
      who.steps = [{ ...spot, then: () => { if (this.stage !== 'done' || i % 3) this.raisePhone(guest); } }];
      return guest;
    });
  }

  private raisePhone(g: Guest): void {
    if (this.phase !== 'stopped') return;
    g.phone = this.scene.add.image(g.who.x + 3, g.who.y - 12, SCENERY_SPRITES.selfieStick).setOrigin(0.5, 1).setDepth(g.who.y - 1);
  }

  private dropPhone(g: Guest): void {
    g.phone?.destroy();
    g.phone = null;
  }

  private board(): void {
    this.phase = 'boarding';
    this.flag.setVisible(false);
    this.guests.forEach((g, i) => {
      this.dropPhone(g);
      g.who.speed = 104 - i * 3;
      g.who.steps = [{ x: DOOR.x + 8, y: DOOR.y + 4, then: () => {
        g.aboard = true;
        g.who.setAlpha(0);
      } }];
    });
    if (this.guide) this.guide.steps = [{ x: DOOR.x, y: DOOR.y }];
  }

  private takePictures(dt: number, foot: { x: number; y: number }): void {
    this.flash.clear();
    this.shutterSec = Math.max(0, this.shutterSec - dt);
    if (this.guide && !this.guide.steps.length && this.phase === 'stopped') this.guide.stand = this.flagWatched ? 'idle_e' : 'idle_nw';
    for (const g of this.guests) {
      if (!g.phone) continue;
      g.flashSec -= dt;
      if (g.flashSec < -0.09) g.flashSec = 0.9 + ((g.who.x * 7 + this.clock * 13) % 17) / 10;
      if (g.flashSec > 0) continue;
      if (this.shutterSec <= 0 && Math.hypot(foot.x - g.who.x, foot.y - g.who.y) < 300) {
        this.shutterSec = 2.4;
        this.hooks.shutter();
      }
      if (this.hooks.reducedMotion) continue;
      const x = g.phone.x, y = g.phone.y - 30;
      this.flash.fillStyle(0xffffff, 0.9).fillRect(x - 1, y - 4, 2, 9).fillRect(x - 5, y - 0.5, 10, 2);
    }
  }

  /** The rock takes a while to catch fire, and a while to go out. */
  private shine(dt: number): void {
    if (this.stage === 'looking') {
      this.lookSec += dt;
      this.bellSec -= dt;
      if (this.bellSec <= 0) {
        this.bellSec = 2.6;
        this.hooks.bell();
      }
      if (this.lookSec > 9 && this.lookSec - dt <= 9) this.hooks.looked();
    }
    const alpha = this.glow.alpha + Math.max(-dt * 0.05, Math.min(dt * 0.22, (this.stage === 'looking' ? 1 : 0) - this.glow.alpha));
    if (alpha !== this.glow.alpha) this.glow.setAlpha(alpha);
  }
}
