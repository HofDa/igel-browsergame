import * as Phaser from 'phaser';
import type { WindState } from './WindSystem';

export type WeatherKind =
  | 'late_summer'
  | 'clear_autumn'
  | 'rain_night'
  | 'dry_autumn'
  | 'first_frost';

export interface WeatherProfile {
  kind: WeatherKind;
  shortLabel: string;
  label: string;
  icon: string;
  /** Multiplier on dry leaf rustling loudness (< 1 when damp, > 1 when dry). */
  leafNoiseMultiplier: number;
  /** Multiplier on energy drain (higher in frost). */
  energyDrainMultiplier: number;
  /** True on damp rain nights when extra earthworms surface. */
  wormBoom: boolean;
  /** Slight scent bonus on damp air, slight penalty in frost. */
  scentHumidityFactor: number;
}

const WEATHER_BY_NIGHT: readonly WeatherProfile[] = [
  {
    kind: 'late_summer',
    shortLabel: 'Mild',
    label: 'Spätsommer (mild)',
    icon: '✦',
    leafNoiseMultiplier: 1.0,
    energyDrainMultiplier: 1.0,
    wormBoom: false,
    scentHumidityFactor: 1.0
  },
  {
    kind: 'clear_autumn',
    shortLabel: 'Klar',
    label: 'Frühherbst (klar & frisch)',
    icon: '☽',
    leafNoiseMultiplier: 1.08,
    energyDrainMultiplier: 1.02,
    wormBoom: false,
    scentHumidityFactor: 1.0
  },
  {
    kind: 'rain_night',
    shortLabel: 'Regen',
    label: 'Regennacht (Wurm-Boom, leises Laub)',
    icon: '☂',
    leafNoiseMultiplier: 0.55,
    energyDrainMultiplier: 1.04,
    wormBoom: true,
    scentHumidityFactor: 1.12
  },
  {
    kind: 'dry_autumn',
    shortLabel: 'Laub',
    label: 'Trockener Herbst (lautes Laub!)',
    icon: '🍂',
    leafNoiseMultiplier: 1.38,
    energyDrainMultiplier: 1.12,
    wormBoom: false,
    scentHumidityFactor: 0.94
  },
  {
    kind: 'first_frost',
    shortLabel: 'Frost',
    label: 'Erster Frost (Beute nur noch in Totholz & Laub!)',
    icon: '❄',
    leafNoiseMultiplier: 1.25,
    energyDrainMultiplier: 1.28,
    wormBoom: false,
    scentHumidityFactor: 0.88
  }
];

export class WeatherSeasonSystem {
  private profile: WeatherProfile;

  constructor(night = 1) {
    this.profile = this.resolveForNight(night);
  }

  public setNight(night: number): WeatherProfile {
    this.profile = this.resolveForNight(night);
    return this.profile;
  }

  /** Aligns seasonal weather with journey stage (0..4) so frost always arrives in the Keschtnhain. */
  public setStage(stage: number): WeatherProfile {
    this.profile = this.resolveForNight(stage + 1);
    return this.profile;
  }

  public getProfile(): WeatherProfile {
    return this.profile;
  }

  private resolveForNight(night: number): WeatherProfile {
    const idx = Math.max(0, Math.min(WEATHER_BY_NIGHT.length - 1, Math.floor(night) - 1));
    return WEATHER_BY_NIGHT[idx]!;
  }
}

interface DropParticle {
  x: number;
  y: number;
  speed: number;
  size: number;
  phase: number;
  color: number;
}

/**
 * Lightweight world-space weather overlay rendered near the camera viewport
 * (drizzle streaks on rain nights, drifting golden leaves in dry autumn, frost sparkles in frost).
 */
export class WeatherVisualOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly particles: DropParticle[] = [];
  private readonly worldWidth: number;
  private readonly worldHeight: number;
  private rainIntensity = 1;

  constructor(scene: Phaser.Scene, worldWidth: number, worldHeight: number, depth = 2160) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.graphics = scene.add.graphics().setDepth(depth);

    const leafPalette = [0xc97b32, 0xde9e48, 0xb85a2e, 0xd8b25c];
    for (let i = 0; i < 48; i++) {
      this.particles.push({
        x: (i * 151 + 29) % Math.max(320, worldWidth),
        y: (i * 89 + 17) % Math.max(240, worldHeight),
        speed: 140 + (i % 5) * 28,
        size: 1 + (i % 2),
        phase: i * 0.7,
        color: leafPalette[i % leafPalette.length]!
      });
    }
  }

  /** 0..1 share of rain streaks drawn: lets the rain set in gradually at the start of a rain night. */
  public setRainIntensity(k: number): void {
    this.rainIntensity = Math.max(0, Math.min(1, k));
  }

  public update(
    deltaSeconds: number,
    profile: WeatherProfile,
    wind: WindState,
    cam: Phaser.Cameras.Scene2D.Camera
  ): void {
    this.graphics.clear();
    if (profile.kind === 'late_summer' || profile.kind === 'clear_autumn') {
      return;
    }

    const view = cam.worldView;
    const pad = 28;
    const minX = Math.max(0, view.x - pad);
    const maxX = Math.min(this.worldWidth, view.right + pad);
    const minY = Math.max(0, view.y - pad);
    const maxY = Math.min(this.worldHeight, view.bottom + pad);
    const spanX = Math.max(64, maxX - minX);
    const spanY = Math.max(64, maxY - minY);

    const drawn = profile.kind === 'rain_night' ? Math.round(this.particles.length * this.rainIntensity) : this.particles.length;
    for (let i = 0; i < drawn; i++) {
      const p = this.particles[i]!;
      p.phase += deltaSeconds * 3.1;

      if (profile.kind === 'rain_night') {
        const vx = wind.dirX * 36 - 14;
        const vy = p.speed * 1.15;
        p.x += vx * deltaSeconds;
        p.y += vy * deltaSeconds;
      } else if (profile.kind === 'dry_autumn') {
        p.x += (wind.dirX * 34 + Math.sin(p.phase) * 14) * deltaSeconds;
        p.y += (24 + wind.dirY * 14) * deltaSeconds;
      } else {
        // first_frost
        p.x += (wind.dirX * 14 + Math.sin(p.phase) * 8) * deltaSeconds;
        p.y += 18 * deltaSeconds;
      }

      if (p.x < minX) p.x += spanX;
      else if (p.x > maxX) p.x -= spanX;
      if (p.y < minY) p.y += spanY;
      else if (p.y > maxY) p.y -= spanY;

      const rx = Math.round(p.x);
      const ry = Math.round(p.y);

      if (profile.kind === 'rain_night') {
        this.graphics.lineStyle(1, 0xa8d4f0, 0.34);
        this.graphics.lineBetween(rx, ry, rx - 2, ry + 7);
      } else if (profile.kind === 'dry_autumn') {
        this.graphics.fillStyle(p.color, 0.72);
        this.graphics.fillRect(rx, ry, 3, 2);
      } else {
        const twinkle = 0.3 + 0.5 * Math.abs(Math.sin(p.phase));
        this.graphics.fillStyle(0xdcf2ff, twinkle);
        this.graphics.fillRect(rx, ry, p.size, p.size);
      }
    }
  }

  public destroy(): void {
    this.graphics.destroy();
  }
}
