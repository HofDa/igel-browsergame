import * as Phaser from 'phaser';

export interface WindState {
  /** Normalized vector pointing in the direction the wind blows TO. */
  dirX: number;
  dirY: number;
  /** Wind angle in radians (0 = east, PI/2 = south). */
  angleRad: number;
  /** Relative strength 0..1. */
  strength: number;
  /** Unicode arrow pointing where wind blows TO. */
  arrow: string;
  /** Short German meteorological label (where the wind comes from / blows to). */
  label: string;
}

interface WindPreset {
  baseAngleDeg: number;
  strength: number;
}

const NIGHT_WIND_PRESETS: readonly WindPreset[] = [
  { baseAngleDeg: -22, strength: 0.65 }, // gentle SW -> NE breeze (carries Zone 1 scents nicely!)
  { baseAngleDeg: 18, strength: 0.72 }, // WNW -> ESE across the terrace garden
  { baseAngleDeg: -148, strength: 0.78 }, // NE -> SW autumn breeze
  { baseAngleDeg: 155, strength: 0.68 } // E -> WNW
];

const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'] as const;
const LABELS = [
  'Westwind →',
  'Nordwestwind ↘',
  'Nordwind ↓',
  'Nordostwind ↙',
  'Ostwind ←',
  'Südostwind ↖',
  'Südwind ↑',
  'Südwestwind ↗'
] as const;

/**
 * Simulates a gentle nocturnal garden breeze.
 * Wind stretches scent plumes downwind (from source -> receiver aligned with wind)
 * and compresses them upwind, affecting both the hedgehog's nose and ground predators!
 */
export class WindSystem {
  private baseAngleRad: number;
  private baseStrength: number;
  private elapsed = 0;

  constructor(night = 1) {
    const preset = NIGHT_WIND_PRESETS[(Math.max(1, night) - 1) % NIGHT_WIND_PRESETS.length]!;
    this.baseAngleRad = (preset.baseAngleDeg * Math.PI) / 180;
    this.baseStrength = preset.strength;
  }

  public setNight(night: number): void {
    const preset = NIGHT_WIND_PRESETS[(Math.max(1, night) - 1) % NIGHT_WIND_PRESETS.length]!;
    this.baseAngleRad = (preset.baseAngleDeg * Math.PI) / 180;
    this.baseStrength = preset.strength;
    this.elapsed = 0;
  }

  public update(deltaSeconds: number): void {
    if (deltaSeconds > 0) {
      this.elapsed += deltaSeconds;
    }
  }

  public getState(): WindState {
    // Gentle organic sway of +/- 14 degrees
    const sway = Math.sin(this.elapsed * 0.22) * 0.24;
    const angleRad = this.baseAngleRad + sway;
    const dirX = Math.cos(angleRad);
    const dirY = Math.sin(angleRad);
    const strength = Math.max(
      0.35,
      Math.min(1, this.baseStrength + Math.sin(this.elapsed * 0.37) * 0.12)
    );

    const octant = (Math.round(angleRad / (Math.PI / 4)) + 8) % 8;
    return {
      dirX,
      dirY,
      angleRad,
      strength,
      arrow: ARROWS[octant] ?? '→',
      label: LABELS[octant] ?? 'Westwind →'
    };
  }

  /**
   * Computes a scent multiplier for smell travelling from `source` to `receiver`.
   * - Downwind (wind blows from source toward receiver): up to ~1.42x range/strength
   * - Crosswind: ~1.0x
   * - Upwind (wind blows away from receiver): down to ~0.64x
   */
  public getScentMultiplier(
    sourceX: number,
    sourceY: number,
    receiverX: number,
    receiverY: number
  ): number {
    const dx = receiverX - sourceX;
    const dy = receiverY - sourceY;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) {
      return 1;
    }
    const wind = this.getState();
    const dot = (dx / len) * wind.dirX + (dy / len) * wind.dirY; // -1..+1
    return 1 + dot * 0.42 * wind.strength;
  }
}

interface WindWisp {
  x: number;
  y: number;
  speed: number;
  length: number;
  alpha: number;
  phase: number;
}

/**
 * Lightweight pixel-art wind wisps drifting in world space near the active camera view
 * so players immediately read wind direction without clutter.
 */
export class WindVisualOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly wisps: WindWisp[] = [];
  private readonly worldWidth: number;
  private readonly worldHeight: number;

  constructor(scene: Phaser.Scene, worldWidth: number, worldHeight: number, depth = 2140) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.graphics = scene.add.graphics().setDepth(depth);

    for (let i = 0; i < 24; i++) {
      this.wisps.push({
        x: ((i * 197 + 43) % Math.max(320, worldWidth)),
        y: ((i * 131 + 29) % Math.max(240, worldHeight)),
        speed: 24 + (i % 5) * 8,
        length: 9 + (i % 4) * 4,
        alpha: 0.14 + (i % 3) * 0.06,
        phase: i * 0.85
      });
    }
  }

  public update(deltaSeconds: number, wind: WindState, cam: Phaser.Cameras.Scene2D.Camera): void {
    const view = cam.worldView;
    const pad = 40;
    const minX = Math.max(0, view.x - pad);
    const maxX = Math.min(this.worldWidth, view.right + pad);
    const minY = Math.max(0, view.y - pad);
    const maxY = Math.min(this.worldHeight, view.bottom + pad);
    const spanX = Math.max(64, maxX - minX);
    const spanY = Math.max(64, maxY - minY);

    this.graphics.clear();

    for (const w of this.wisps) {
      w.phase += deltaSeconds * 2.2;
      const spd = w.speed * (0.6 + wind.strength * 0.65);
      w.x += wind.dirX * spd * deltaSeconds;
      w.y += wind.dirY * spd * deltaSeconds;

      // Wrap wisps gently around the camera view so they stay visible everywhere
      if (w.x < minX) w.x += spanX;
      else if (w.x > maxX) w.x -= spanX;
      if (w.y < minY) w.y += spanY;
      else if (w.y > maxY) w.y -= spanY;

      const pulse = 0.55 + 0.45 * Math.sin(w.phase);
      const a = w.alpha * pulse * wind.strength;
      if (a <= 0.03) continue;

      const x0 = Math.round(w.x);
      const y0 = Math.round(w.y);
      const x1 = Math.round(w.x - wind.dirX * w.length);
      const y1 = Math.round(w.y - wind.dirY * w.length);
      this.graphics.lineStyle(1, 0xd8ead2, a);
      this.graphics.lineBetween(x0, y0, x1, y1);
      // Tiny drifting pollen dot at tip
      this.graphics.fillStyle(0xf1f5d3, a * 1.25);
      this.graphics.fillRect(x0, y0, 1, 1);
    }
  }

  public destroy(): void {
    this.graphics.destroy();
  }
}
