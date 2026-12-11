import * as Phaser from 'phaser';
import { FX_KEYS, SPRITESHEET_KEYS } from '../assets/AssetRegistry';
import type { FoodSpawnDef } from '../config/worldData';

export class FoodItem {
  public readonly def: FoodSpawnDef;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly scentRing: Phaser.GameObjects.Arc;
  private readonly scentBeacon: Phaser.GameObjects.Arc;
  private readonly scene: Phaser.Scene;
  private collected = false;
  private highlighted = false;
  private pulseTime = 0;

  constructor(scene: Phaser.Scene, def: FoodSpawnDef) {
    this.scene = scene;
    this.def = def;

    const textureKey =
      def.type === 'earthworm' ? SPRITESHEET_KEYS.EARTHWORM : SPRITESHEET_KEYS.GROUND_BEETLE;
    const animKey =
      def.type === 'earthworm' ? 'food_earthworm_idle' : 'food_ground_beetle_idle';

    this.scentRing = scene.add.circle(def.x, def.y + 2, 13, 0xf6d56f, 0.16);
    this.scentRing.setStrokeStyle(2, 0xffe896, 0.9);
    this.scentRing.setDepth(def.y - 3);
    this.scentRing.setVisible(false);

    this.scentBeacon = scene.add.circle(def.x, def.y - 11, 3, 0xfff0a6, 0.9);
    this.scentBeacon.setDepth(def.y + 18);
    this.scentBeacon.setVisible(false);

    this.sprite = scene.add.sprite(def.x, def.y, textureKey, 0);
    this.sprite.setOrigin(0.5, 0.65);
    this.sprite.setDepth(def.y - 1);
    this.sprite.anims.play(animKey);
  }

  public isCollected(): boolean {
    return this.collected;
  }

  public setSniffHighlight(active: boolean): void {
    if (this.collected) {
      this.scentRing.setVisible(false);
      this.scentBeacon.setVisible(false);
      return;
    }
    this.highlighted = active;
    this.scentRing.setVisible(active);
    this.scentBeacon.setVisible(active);
  }

  public update(deltaSeconds: number): void {
    if (this.collected || !this.highlighted) {
      return;
    }
    this.pulseTime += deltaSeconds * 4.5;
    const scale = 0.88 + Math.sin(this.pulseTime) * 0.2;
    this.scentRing.setScale(scale);
    this.scentRing.setAlpha(0.55 + Math.sin(this.pulseTime) * 0.35);
    this.scentBeacon.setY(this.def.y - 12 - Math.abs(Math.sin(this.pulseTime)) * 5);
  }

  public collect(): void {
    if (this.collected) return;
    this.collected = true;
    this.highlighted = false;

    const burst = this.scene.add.particles(this.def.x, this.def.y - 2, FX_KEYS.PARTICLE_SPARK, {
      speed: { min: 16, max: 45 },
      lifespan: 420,
      scale: { start: 0.75, end: 0 },
      alpha: { start: 1, end: 0 },
      emitting: false
    });
    burst.setDepth(2050);
    burst.explode(9);
    this.scene.time.delayedCall(500, () => burst.destroy());

    this.sprite.setVisible(false);
    this.scentRing.setVisible(false);
    this.scentBeacon.setVisible(false);
  }

  public restore(): void {
    this.collected = false;
    this.sprite.setVisible(true);
    this.scentRing.setVisible(this.highlighted);
    this.scentBeacon.setVisible(this.highlighted);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.scentRing.destroy();
    this.scentBeacon.destroy();
  }
}
