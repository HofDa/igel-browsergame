import * as Phaser from 'phaser';
import type { Direction8 } from '../config/gameConfig';
import { snapToScreenPixel } from '../config/renderResolution';
import { resolveAsepriteFiles } from './artFiles';
import { setSpriteWorldScale } from './spriteFrameHelper';

interface Species {
  key: string;
  path: string;
  /** Frame size and centre of the sheet (drawn by `tools/animation/bat.py` and `moth.py`). */
  frame: readonly [number, number];
  centre: readonly [number, number];
  /** px per second */
  speed: number;
  /** How sharply it zigzags */
  agility: number;
  height: number;
  shadow: number;
}

const SPECIES = {
  bat: { key: 'art_bat', path: 'creatures/bat', frame: [72, 64], centre: [36, 36], speed: 78, agility: 7, height: 46, shadow: 14 },
  moth: { key: 'art_moth', path: 'creatures/moth', frame: [48, 40], centre: [24, 22], speed: 30, agility: 13, height: 26, shadow: 6 }
} satisfies Record<string, Species>;

export type FluttererName = keyof typeof SPECIES;

const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

export function queueGardenBat(scene: Phaser.Scene): void {
  for (const { key, path } of Object.values(SPECIES)) {
    const [png, json] = resolveAsepriteFiles({ png: `${path}.png`, json: `${path}.json` });
    if (png && json && !scene.textures.exists(key)) scene.load.aseprite(key, png, json);
  }
}

/** A bat hunting moths, or a moth: it flutters around its home point in quick, erratic turns. */
export class GardenBat {
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private x: number;
  private y: number;
  private heading: number;
  private turn = 0;
  private turnMs = 0;
  private facingMs = 0;
  private time: number;
  private readonly species: Species;

  constructor(
    scene: Phaser.Scene,
    private readonly home: { x: number; y: number },
    private readonly radius: number,
    name: FluttererName = 'bat',
    private readonly random: () => number = Math.random
  ) {
    const species = SPECIES[name];
    this.species = species;
    this.x = home.x + (random() - 0.5) * radius;
    this.y = home.y + (random() - 0.5) * radius * 0.6;
    this.heading = random() * Math.PI * 2;
    this.time = random() * 10;
    this.sprite = scene.add.sprite(this.x, this.y, species.key);
    this.sprite.setOrigin(species.centre[0] / species.frame[0], species.centre[1] / species.frame[1]);
    setSpriteWorldScale(this.sprite);
    this.sprite.anims.createFromAseprite(species.key);
    this.shadow = scene.add.ellipse(this.x, this.y, species.shadow, 4, 0x0c1317, 0.18).setDepth(-5e4);
    this.face();
    this.update(0);
  }

  public update(deltaMs: number): void {
    const seconds = Math.min(deltaMs, 100) / 1000;
    this.time += seconds;
    this.turnMs -= deltaMs;
    if (this.turnMs <= 0) {
      this.turn = (this.random() - 0.5) * this.species.agility;
      this.turnMs = 180 + this.random() * 520;
    }
    // Too far out, it curves back home; the pull grows with the distance.
    const dx = this.home.x - this.x;
    const dy = (this.home.y - this.y) * 1.6;
    const out = Math.max(0, Math.hypot(dx, dy) / this.radius - 0.7);
    const back = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.heading);
    this.heading += (this.turn * Math.max(0, 1 - out * 2) + back * out * 9) * seconds;
    const speed = this.species.speed * (1 + 0.25 * Math.sin(this.time * 2.3));
    this.x += Math.cos(this.heading) * speed * seconds;
    this.y += Math.sin(this.heading) * speed * 0.7 * seconds;
    this.facingMs -= deltaMs;
    if (this.facingMs <= 0) this.face();
    const height = this.species.height + 10 * Math.sin(this.time * 1.7) + 3 * Math.sin(this.time * 9);
    this.sprite.setPosition(snapToScreenPixel(this.x), snapToScreenPixel(this.y - height));
    this.sprite.setDepth(this.y + 200);
    this.shadow.setPosition(this.x, this.y);
  }

  private face(): void {
    this.facingMs = 110;
    const angle = Math.atan2(Math.sin(this.heading) * 0.7, Math.cos(this.heading));
    const key = `fly_${DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8]!}`;
    const anims = this.sprite.anims;
    if (anims.currentAnim?.key === key || !anims.exists(key)) return;
    const startFrame = (anims.currentFrame?.index ?? 1) - 1;
    this.sprite.play({ key, repeat: -1, startFrame });
  }
}
