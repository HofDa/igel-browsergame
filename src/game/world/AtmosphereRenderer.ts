import * as Phaser from 'phaser';
import { FX_KEYS } from '../assets/AssetRegistry';
import { GAME_CONFIG } from '../config/gameConfig';
import { fixedScreenOffset } from '../config/renderResolution';
import type { WorldLightSourceDef } from '../config/worldData';
import type { LightingState } from '../systems/TimeSystem';

interface ActiveWorldLight {
  def: WorldLightSourceDef;
  sprite: Phaser.GameObjects.Image;
}

/**
 * Multi-layer atmospheric lighting controller:
 * - Contrast-preserving MULTIPLY color-grading layer (warm dusk, cool crisp moonlit night,
 *   luminous rose-gold dawn) so gameplay objects never disappear into murky darkness.
 * - Subtle directional warm wash during dusk and dawn.
 * - Localized flickering amber light pools for cottage windows, garden lanterns, and shelters.
 * - Soft player visibility halo following the hedgehog smoothly.
 */
export class AtmosphereRenderer {
  private readonly multiplyGrade: Phaser.GameObjects.Rectangle;
  private readonly warmWash: Phaser.GameObjects.Rectangle;
  private readonly playerHalo: Phaser.GameObjects.Image;
  private readonly worldLights: ActiveWorldLight[] = [];
  private elapsedSeconds = 0;

  constructor(
    scene: Phaser.Scene,
    initialPlayerX: number,
    initialPlayerY: number,
    lightSources: readonly WorldLightSourceDef[]
  ) {
    const baseW = GAME_CONFIG.display.baseWidth;
    const baseH = GAME_CONFIG.display.baseHeight;
    const { x, y } = fixedScreenOffset(scene.cameras.main);

    // 1. Screen-space MULTIPLY tint layer for natural phase color grading
    this.multiplyGrade = scene.add
      .rectangle(x, y, baseW, baseH, 0xf0cfa8, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(3000);

    // 2. Subtle warm sunlight rim wash during Abenddämmerung & Morgengrauen
    this.warmWash = scene.add
      .rectangle(x, y, baseW, baseH, 0xffa652, 0.1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(3002);

    // 3. Soft world-space clarity halo around the hedgehog (above multiply grade!)
    this.playerHalo = scene.add
      .image(initialPlayerX, initialPlayerY - 6, FX_KEYS.LIGHT_HALO_MOON)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(3008)
      .setScale(0.95);

    // 4. Localized warm pools (cottage window, wooden garden lanterns, shelter warmth)
    for (const def of lightSources) {
      const sprite = scene.add
        .image(def.x, def.y, FX_KEYS.LIGHT_HALO_WARM)
        .setTint(def.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3010)
        .setScale((def.radius * 2) / 256)
        .setAlpha(def.baseAlpha);
      this.worldLights.push({ def, sprite });
    }
  }

  public update(
    deltaSeconds: number,
    lighting: LightingState,
    playerFootX: number,
    playerFootY: number
  ): void {
    this.elapsedSeconds += deltaSeconds;

    if (this.multiplyGrade.scene.game.renderer.type === Phaser.CANVAS) {
      this.multiplyGrade.setBlendMode(Phaser.BlendModes.NORMAL).setFillStyle(0x10213e, lighting.alpha * 0.6);
    } else {
      this.multiplyGrade.setFillStyle(lighting.multiplyColor, 1);
    }
    this.warmWash.setFillStyle(lighting.warmWashColor, lighting.warmWashAlpha);

    this.playerHalo.setPosition(playerFootX, playerFootY - 8);
    this.playerHalo.setAlpha(Math.min(0.65, lighting.alpha * 1.45));

    for (const light of this.worldLights) {
      const flicker =
        Math.sin(this.elapsedSeconds * light.def.flickerSpeed + light.def.x * 0.03) *
        light.def.flickerAmplitude;
      const intensity = Math.max(0, (light.def.baseAlpha + flicker) * lighting.lightSourceIntensity);
      light.sprite.setAlpha(intensity);
    }
  }

  public resizeViewport(camera: Phaser.Cameras.Scene2D.Camera): void {
    const { x, y } = fixedScreenOffset(camera);
    this.multiplyGrade.setPosition(x, y).setSize(camera.displayWidth, camera.displayHeight);
    this.warmWash.setPosition(x, y).setSize(camera.displayWidth, camera.displayHeight);
  }

  public destroy(): void {
    this.multiplyGrade.destroy();
    this.warmWash.destroy();
    this.playerHalo.destroy();
    for (const light of this.worldLights) {
      light.sprite.destroy();
    }
    this.worldLights.length = 0;
  }
}
