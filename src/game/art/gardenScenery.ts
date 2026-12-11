import type * as Phaser from 'phaser';
import { ATLAS_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import type { WorldPoint, WorldRect } from '../config/worldData';
import type { BarrierDefinition } from '../systems/BarrierSystem';
import { drawSceneryRun, SCENERY_SPRITES } from './scenerySprites';

export const HEDGE_FRAMES = [PROP_FRAMES.HEDGE_FRONT_0, PROP_FRAMES.HEDGE_FRONT_1, PROP_FRAMES.HEDGE_FRONT_2] as const;
export const jitter = (x: number, y: number): number => (Math.imul(x + 91, 27143) ^ Math.imul(y + 17, 59743)) >>> 0;

export function fill(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, w: number, h: number,
  alpha = 1): void {
  g.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), w, h);
}

/** Static scenery of a predator garden; foliage in front of the hedgehog fades so it stays visible. */
export interface GardenScenery {
  fade(foot: WorldPoint): void;
}

interface Fader { image: Phaser.GameObjects.Image; zone: WorldRect }

/** Small helper shared by the fox and badger gardens: props, fading foliage, signs, fences and walls. */
export class SceneryKit implements GardenScenery {
  private readonly faders: Fader[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  public terrain(key: string, paint: (g: Phaser.GameObjects.Graphics) => void): void {
    if (!this.scene.textures.exists(key)) {
      const g = this.scene.make.graphics();
      paint(g);
      g.generateTexture(key, 640, 360);
      g.destroy();
    }
    this.scene.add.image(0, 0, key).setOrigin(0).setDepth(-1000);
  }

  public prop(x: number, y: number, frame: string, scale = 1): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, ATLAS_KEYS.PROPS, frame).setOrigin(.5, .89).setScale(scale).setDepth(y);
  }

  public fading(image: Phaser.GameObjects.Image, zone: WorldRect): Phaser.GameObjects.Image {
    this.faders.push({ image, zone });
    return image;
  }

  public border(): void {
    if (this.scene.textures.exists(SCENERY_SPRITES.hedgerow)) {
      drawSceneryRun(this.scene, SCENERY_SPRITES.hedgerow, 0, 640, 26, 34);
      drawSceneryRun(this.scene, SCENERY_SPRITES.hedgerow, 0, 640, 358, 34);
      return;
    }
    for (let x = 15; x < 640; x += 29) {
      this.prop(x, 26, HEDGE_FRAMES[Math.floor(x / 29) % 3]!);
      this.prop(x, 358, HEDGE_FRAMES[Math.floor(x / 29) % 3]!);
    }
  }

  public hedgeBand(zone: WorldRect, horizontal = true): void {
    if (horizontal) {
      for (let x = zone.x + 12; x < zone.x + zone.width; x += 24) {
        this.fading(this.prop(x, zone.y + 22, HEDGE_FRAMES[(x >> 3) % 3]!, .96), zone);
        this.fading(this.prop(x + 9, zone.y + zone.height + 2, HEDGE_FRAMES[(x >> 4) % 3]!, 1.02), zone);
      }
      return;
    }
    for (let y = zone.y + 18; y <= zone.y + zone.height + 4; y += 20) {
      this.fading(this.prop(zone.x + zone.width / 2, y, HEDGE_FRAMES[(y >> 3) % 3]!, .9), zone);
    }
  }

  public leaves(zone: WorldRect, count = 26): void {
    for (let i = 0; i < count; i++) {
      const n = jitter(i * 13 + zone.x, i * 7 + zone.y);
      const leaf = this.scene.add.graphics().setDepth(zone.y + zone.height - 4);
      const lx = zone.x + 6 + n % Math.max(1, zone.width - 12);
      const ly = zone.y + 8 + (n >> 5) % Math.max(1, zone.height - 14);
      fill(leaf, [0xa9592a, 0xcd853b, 0x7f3a20][n % 3]!, lx, ly, 3, 2);
      fill(leaf, 0x4f2419, lx + 1, ly + 2, 2, 1, .7);
    }
  }

  /** Vertical wooden fence with a low gap at its passage. */
  public fence(barrier: BarrierDefinition): void {
    const b = barrier.geometry;
    const opening = barrier.passageGeometry?.geometry ?? null;
    for (let y = b.y + 4; y < b.y + b.height; y += 7) {
      if (opening && y >= opening.y - 2 && y <= opening.y + opening.height + 2) continue;
      const board = this.scene.add.graphics().setDepth(y + 4);
      fill(board, 0x3c382e, b.x + 3, y - 9, 8, 20);
      fill(board, 0x8c6b46, b.x, y - 12, 6, 22);
      fill(board, 0xb8905b, b.x, y - 12, 2, 17);
    }
    if (!opening) return;
    const arch = this.scene.add.graphics().setDepth(opening.y + opening.height);
    fill(arch, 0x8c6b46, b.x, opening.y - 14, 6, 6);
    fill(arch, 0x3c382e, b.x - 2, opening.y - 8, 10, 2);
    fill(this.scene.add.graphics().setDepth(-950), 0x9f8d61, b.x - 3, opening.y + 3, 13, opening.height - 6, .5);
  }

  /** Dry stone wall along x (vertical) or y (horizontal); a passage leaves a narrow gap. */
  public stoneWall(barrier: BarrierDefinition): void {
    const w = barrier.geometry;
    const opening = barrier.passageGeometry?.geometry ?? null;
    const stone = (x: number, y: number, n: number): void => {
      const g = this.scene.add.graphics().setDepth(y + 2);
      fill(g, 0x34393f, x - 2, y - 11, 12, 13);
      fill(g, [0x828882, 0x757b77, 0x8d918a][n % 3]!, x - 1, y - 12, 10, 9);
      fill(g, 0xb0b2a4, x, y - 12, 6, 2);
      fill(g, 0x4f7a3b, x + (n % 5), y - 12, 3, 1);
    };
    if (barrier.axis === 'x') {
      for (let y = w.y + 6; y < w.y + w.height + 6; y += 9) {
        if (opening && y > opening.y + 2 && y < opening.y + opening.height + 8) continue;
        stone(w.x, y, jitter(w.x, y));
      }
    } else {
      for (let x = w.x; x < w.x + w.width; x += 9) {
        if (opening && x + 9 > opening.x && x < opening.x + opening.width) continue;
        stone(x, w.y + w.height, jitter(x, w.y));
      }
    }
    if (opening) {
      fill(this.scene.add.graphics().setDepth(-950), 0x9f8d61, opening.x - 2, opening.y - 2,
        opening.width + 4, opening.height + 4, .45);
    }
  }

  public sign(x: number, y: number, label: string): void {
    this.scene.add.text(x, y, label, {
      fontFamily: 'ui-monospace, monospace', fontSize: '9px', color: '#f0e9c9',
      backgroundColor: '#253a31', padding: { x: 5, y: 3 }
    }).setOrigin(.5).setDepth(900);
  }

  public fade(foot: WorldPoint): void {
    for (const { image, zone } of this.faders) {
      const inside = foot.x > zone.x - 6 && foot.x < zone.x + zone.width + 6 && foot.y > zone.y - 4 &&
        foot.y < zone.y + zone.height + 18 && Math.abs(image.x - foot.x) < 34 && image.y > foot.y - 4;
      image.setAlpha(inside ? .55 : 1);
    }
  }
}
