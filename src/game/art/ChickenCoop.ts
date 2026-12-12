import * as Phaser from 'phaser';
import type { Direction8 } from '../config/gameConfig';
import { snapToScreenPixel } from '../config/renderResolution';
import { resolveAsepriteFiles } from './artFiles';
import { drawSceneryRun, SCENERY_SPRITES } from './scenerySprites';
import { setSpriteWorldScale } from './spriteFrameHelper';

interface Point { x: number; y: number }

/** Sheets drawn by `tools/animation/hen.py` and `small.py`; pace in world px per second. */
const KINDS = {
  rusty: { key: 'art_hen', path: 'characters/hen', frame: [168, 144], anchor: [84, 118], pace: 23, shadow: 24 },
  white: { key: 'art_hen_white', path: 'characters/hen_white', frame: [168, 144], anchor: [84, 118], pace: 23, shadow: 24 },
  chick: { key: 'art_chick', path: 'creatures/chick', frame: [72, 64], anchor: [36, 42], pace: 27, shadow: 9 }
} as const;

type KindName = keyof typeof KINDS;

/** Points of the coop picture, measured from the middle of its lower edge (the foot of the ramp is there). */
const RAMP_FOOT: Point = { x: -35, y: -3 };
const DOOR: Point = { x: -29, y: -41 };
const FENCE_HEIGHT = 42;
/** Width of the part of the run that the house takes up. */
const HOUSE_WIDTH = 205;
const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

export function queueChickenCoop(scene: Phaser.Scene): void {
  for (const { key, path } of Object.values(KINDS)) {
    const [png, json] = resolveAsepriteFiles({ png: `${path}.png`, json: `${path}.json` });
    if (png && json && !scene.textures.exists(key)) scene.load.aseprite(key, png, json);
  }
}

/** One hen or chick: it walks to a goal, then pecks or looks around for a while. */
class Fowl {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public goal: Point | undefined;
  public pauseMs: number;
  public facing: Direction8 = 's';
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly kind: (typeof KINDS)[KindName];

  constructor(scene: Phaser.Scene, name: KindName, public x: number, public y: number) {
    const kind = this.kind = KINDS[name];
    this.pauseMs = 500 + Math.random() * 2500;
    this.shadow = scene.add.ellipse(x, y, kind.shadow, Math.max(4, kind.shadow * 0.28), 0x0c1317, 0.28).setDepth(-4e4);
    this.sprite = scene.add.sprite(x, y, kind.key);
    this.sprite.setOrigin(kind.anchor[0] / kind.frame[0], kind.anchor[1] / kind.frame[1]);
    setSpriteWorldScale(this.sprite);
    this.sprite.anims.createFromAseprite(kind.key);
    this.play('idle');
    this.place();
  }

  /** Plays a clip; turning keeps the stride. */
  public play(clip: string): void {
    const key = `${clip}_${this.facing}`;
    const anims = this.sprite.anims;
    const current = anims.currentAnim?.key;
    if (current === key || !anims.exists(key)) return;
    const startFrame = current?.startsWith(`${clip}_`) ? (anims.currentFrame?.index ?? 1) - 1 : 0;
    this.sprite.play({ key, repeat: -1, startFrame });
  }

  /** Walks towards the goal; true once it is there. */
  public walk(deltaMs: number, pace = 1): boolean {
    if (!this.goal) return true;
    const dx = this.goal.x - this.x;
    const dy = this.goal.y - this.y;
    const distance = Math.hypot(dx, dy);
    const step = this.kind.pace * pace * deltaMs / 1000;
    if (distance <= step) {
      this.x = this.goal.x;
      this.y = this.goal.y;
      this.goal = undefined;
      this.place();
      return true;
    }
    this.x += dx / distance * step;
    this.y += dy / distance * step;
    this.facing = DIRS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]!;
    this.play('walk');
    this.place();
    return false;
  }

  public place(depth = this.y): void {
    this.sprite.setPosition(snapToScreenPixel(this.x), snapToScreenPixel(this.y)).setDepth(depth);
    this.shadow.setPosition(this.x, this.y);
  }

  public setAlpha(alpha: number): void {
    this.sprite.setAlpha(alpha);
    this.shadow.setAlpha(alpha);
  }
}

/** Roaming, on the way to the ramp, climbing it, inside, and coming down again. */
type Errand = 'roam' | 'home' | 'up' | 'inside' | 'down';

interface Hen {
  fowl: Fowl;
  errand: Errand;
  /** Time until it visits the coop. */
  homeMs: number;
  chicks: Fowl[];
  /** Where it goes after its present goal */
  then?: Point;
}

/** A hen house in a fenced run. The hens scratch about, visit the house over the ramp; one leads three chicks. */
export class ChickenCoop {
  public readonly hens: Hen[] = [];
  private readonly ramp: Point;
  private readonly door: Point;

  /** `run`: the fenced rectangle on the ground. The house stands in its upper left corner. */
  constructor(scene: Phaser.Scene, private readonly run: { left: number; right: number; top: number; bottom: number }) {
    const { left, right, top, bottom } = run;
    const house = { x: left + 100, y: top + 88 };
    this.ramp = { x: house.x + RAMP_FOOT.x, y: house.y + RAMP_FOOT.y };
    this.door = { x: house.x + DOOR.x, y: house.y + DOOR.y };

    const earth = scene.add.graphics().setDepth(-6e4);
    earth.fillStyle(0x7a6238, 0.35).fillEllipse((left + right) / 2, (top + bottom) / 2 + 14, right - left - 24, bottom - top - 40);
    earth.fillStyle(0x8a6f42, 0.4).fillEllipse(this.ramp.x + 20, this.ramp.y + 14, 130, 34);
    earth.fillStyle(0x0c1317, 0.32).fillEllipse(house.x + 8, house.y - 20, 150, 34);

    scene.add.image(house.x, house.y, SCENERY_SPRITES.chickenCoop).setOrigin(0.5, 1).setDepth(house.y - 8);
    drawSceneryRun(scene, SCENERY_SPRITES.chickenWire, left, right, top, FENCE_HEIGHT);
    drawSceneryRun(scene, SCENERY_SPRITES.chickenWire, left, right, bottom, FENCE_HEIGHT);
    for (const x of [left + 3, right - 3]) {
      // The long side fence is cut to the length of the run; its foot is the near corner post.
      const image = scene.add.image(x, bottom, SCENERY_SPRITES.chickenWireSide);
      const length = Math.min(image.height, bottom - top + FENCE_HEIGHT);
      image.setCrop(0, image.height - length, image.width, length).setOrigin(0.5, 1).setDepth(bottom - 1);
    }

    const middle = (top + bottom) / 2 + 30;
    (['rusty', 'white', 'rusty'] as const).forEach((name, i) => {
      const fowl = new Fowl(scene, name, left + 160 + i * 60, middle + (i % 2) * 16);
      // The last hen stays with her chicks and never goes home.
      const chicks = i === 2 ? [0, 1, 2].map(k => new Fowl(scene, 'chick', fowl.x - 22 + k * 20, fowl.y + 10)) : [];
      this.hens.push({ fowl, errand: 'roam', homeMs: chicks.length ? Infinity : 9000 + i * 11000, chicks });
    });
  }

  public update(deltaMs: number): void {
    const delta = Math.min(deltaMs, 100);
    for (const hen of this.hens) {
      this.updateHen(hen, delta);
      hen.chicks.forEach((chick, i) => this.updateChick(hen, chick, i, delta));
    }
  }

  private updateHen(hen: Hen, delta: number): void {
    const { fowl } = hen;
    switch (hen.errand) {
      case 'roam':
        hen.homeMs -= delta;
        if (hen.homeMs <= 0 && this.rampFree()) {
          hen.errand = 'home';
          this.send(hen, { ...this.ramp, y: this.ramp.y + 4 });
        } else if (fowl.goal) {
          if (!fowl.walk(delta)) return;
          fowl.goal = hen.then;
          hen.then = undefined;
          if (!fowl.goal) this.pause(fowl);
        } else if ((fowl.pauseMs -= delta) <= 0) {
          this.send(hen, this.spot());
        }
        return;
      case 'home':
        if (!fowl.walk(delta)) return;
        if (hen.then) {
          fowl.goal = hen.then;
          hen.then = undefined;
        } else {
          hen.errand = 'up';
          fowl.goal = { ...this.door };
        }
        return;
      case 'up':
      case 'down': {
        const there = fowl.walk(delta, 0.8);
        // On the ramp the hen is in front of the house, however high she has climbed.
        fowl.place(this.ramp.y + 1);
        fowl.setAlpha(Phaser.Math.Clamp((fowl.y - this.door.y) / 7, 0, 1));
        if (!there) return;
        hen.errand = hen.errand === 'up' ? 'inside' : 'roam';
        hen.homeMs = hen.errand === 'inside' ? 6000 + Math.random() * 5000 : 16000 + Math.random() * 14000;
        if (hen.errand === 'roam') this.send(hen, this.spot());
        return;
      }
      case 'inside':
        hen.homeMs -= delta;
        if (hen.homeMs <= 0 && this.rampFree()) {
          hen.errand = 'down';
          fowl.goal = { ...this.ramp, y: this.ramp.y + 4 };
        }
    }
  }

  /** The chicks trail behind their mother and peck as soon as they have caught up. */
  private updateChick(hen: Hen, chick: Fowl, index: number, delta: number): void {
    if (chick.goal) {
      if (chick.walk(delta)) this.pause(chick);
      return;
    }
    chick.pauseMs -= delta;
    const { x, y } = hen.fowl;
    const near = { x: x + (index - 1) * 17, y: y + 11 + (index % 2) * 7 };
    const far = Math.hypot(chick.x - near.x, chick.y - near.y);
    if (far > 24 || (far > 4 && chick.pauseMs <= 0)) {
      chick.goal = this.inside({ x: near.x + (Math.random() - 0.5) * 14, y: near.y + (Math.random() - 0.5) * 8 });
    }
  }

  private pause(fowl: Fowl): void {
    fowl.pauseMs = 1400 + Math.random() * 3200;
    fowl.play(Math.random() < 0.65 ? 'peck' : 'idle');
  }

  /** One hen at a time on the ramp. */
  private rampFree(): boolean {
    return this.hens.every(hen => hen.errand === 'roam' || hen.errand === 'inside');
  }

  /** Sends a hen somewhere; between the yard beside the house and the front she goes around its corner. */
  private send(hen: Hen, target: Point): void {
    const front = this.ramp.y + 12;
    const corner = { x: this.run.left + HOUSE_WIDTH + 5, y: front };
    const { fowl } = hen;
    const around = (fowl.y < front && target.x < corner.x) || (target.y < front && fowl.x < corner.x);
    fowl.goal = around ? corner : target;
    hen.then = around ? target : undefined;
  }

  private inside(p: Point): Point {
    const { left, right, top, bottom } = this.run;
    const x = Phaser.Math.Clamp(p.x, left + 24, right - 24);
    return { x, y: Phaser.Math.Clamp(p.y, x > left + HOUSE_WIDTH ? top + 20 : this.ramp.y + 8, bottom - 8) };
  }

  /** A free place in front of the house or in the yard beside it. */
  private spot(): Point {
    const { left, right, top, bottom } = this.run;
    const yard = Math.random() < 0.6;
    const x0 = yard ? left + HOUSE_WIDTH + 10 : left + 30;
    const y0 = yard ? top + 30 : this.ramp.y + 12;
    return { x: x0 + Math.random() * (right - 30 - x0), y: y0 + Math.random() * (bottom - 22 - y0) };
  }
}
