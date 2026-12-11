import * as Phaser from 'phaser';
import { ATLAS_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import type { ShelterDef } from '../config/worldData';

export class Shelter {
  public readonly def: ShelterDef;
  public readonly sprite: Phaser.GameObjects.Image;
  private readonly glowRing: Phaser.GameObjects.Arc;
  private pulseTime = 0;
  private highlighted = false;

  constructor(scene: Phaser.Scene, def: ShelterDef) {
    this.def = def;
    const frameKey =
      def.id === 'shelter_deadwood_pile'
        ? PROP_FRAMES.SHELTER_DEADWOOD_PILE
        : PROP_FRAMES.SHELTER_BIRTH_NEST;

    this.glowRing = scene.add.circle(
      def.x,
      def.y - 8,
      def.id === 'shelter_deadwood_pile' ? 42 : 28,
      0x99d98c,
      0.1
    );
    this.glowRing.setStrokeStyle(2, 0xc7f0a8, 0.72);
    this.glowRing.setDepth(def.y - 4);
    this.glowRing.setVisible(false);

    this.sprite = scene.add.image(def.x, def.y, ATLAS_KEYS.PROPS, frameKey);
    this.sprite.setOrigin(0.5, 0.88);
    this.sprite.setDepth(def.y);
  }

  public setHighlight(active: boolean): void {
    this.highlighted = active;
    this.glowRing.setVisible(active);
  }

  public update(deltaSeconds: number): void {
    if (!this.highlighted) return;
    this.pulseTime += deltaSeconds * 3.2;
    this.glowRing.setAlpha(0.4 + Math.sin(this.pulseTime) * 0.3);
    this.glowRing.setScale(0.95 + Math.sin(this.pulseTime) * 0.08);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.glowRing.destroy();
  }
}
