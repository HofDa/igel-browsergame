import * as Phaser from 'phaser';
import {
  EARTHWORM_SHEET,
  GARDEN_SNAIL_SHEET,
  GROUND_BEETLE_SOFT_SHEET,
  loopingAsepriteTags,
  WOODLOUSE_SHEET,
  type SpriteSheetSpec
} from '../art/artManifest';
import { setSpriteWorldScale } from '../art/spriteFrameHelper';
import { FX_KEYS, SPRITESHEET_KEYS } from '../assets/AssetRegistry';
import type { Direction8, FoodType } from '../config/gameConfig';
import type { FoodSpawnDef, WorldPoint } from '../config/worldData';

const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

function dirFromVector(dx: number, dy: number, fallback: Direction8): Direction8 {
  if (Math.hypot(dx, dy) < 1e-3) return fallback;
  const angle = Math.atan2(dy, dx);
  return DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? fallback;
}

interface CreatureVisualConfig {
  sheet: SpriteSheetSpec | null;
  anchorX: number;
  anchorY: number;
  frameW: number;
  frameH: number;
  idleClip: string;
  moveClip: string;
  fleeClip: string;
  wanderRadius: number;
  wanderSpeed: number;
  fleeSpeed: number;
  fleeDistance: number;
}

function resolveCreatureConfig(type: FoodType): CreatureVisualConfig {
  switch (type) {
    case 'ground_beetle':
      return {
        sheet: GROUND_BEETLE_SOFT_SHEET,
        anchorX: 32,
        anchorY: 42,
        frameW: 64,
        frameH: 64,
        idleClip: 'idle',
        moveClip: 'walk',
        fleeClip: 'run',
        wanderRadius: 28,
        wanderSpeed: 22,
        fleeSpeed: 54,
        fleeDistance: 62
      };
    case 'woodlouse':
      return {
        sheet: WOODLOUSE_SHEET,
        anchorX: 32,
        anchorY: 44,
        frameW: 64,
        frameH: 64,
        idleClip: 'idle',
        moveClip: 'scuttle',
        fleeClip: 'scuttle',
        wanderRadius: 18,
        wanderSpeed: 14,
        fleeSpeed: 26,
        fleeDistance: 46
      };
    case 'garden_snail':
      return {
        sheet: GARDEN_SNAIL_SHEET,
        anchorX: 32,
        anchorY: 50,
        frameW: 64,
        frameH: 64,
        idleClip: 'idle',
        moveClip: 'crawl',
        fleeClip: 'idle',
        wanderRadius: 14,
        wanderSpeed: 6,
        fleeSpeed: 0,
        fleeDistance: 36
      };
    case 'earthworm':
    case 'beetle_larva':
    case 'brokenChickenEgg':
      return {
        sheet: type === 'brokenChickenEgg' ? null : EARTHWORM_SHEET,
        anchorX: 32,
        anchorY: 44,
        frameW: 64,
        frameH: 64,
        idleClip: 'idle',
        moveClip: 'crawl',
        fleeClip: 'idle',
        wanderRadius: type === 'brokenChickenEgg' ? 0 : 12,
        wanderSpeed: type === 'brokenChickenEgg' ? 0 : 8,
        fleeSpeed: 0,
        fleeDistance: 0
      };
  }
}

export class FoodItem {
  public readonly def: FoodSpawnDef;
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly cfg: CreatureVisualConfig;
  private readonly usesArtSheet: boolean;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly scentRing: Phaser.GameObjects.Arc;
  private readonly scentBeacon: Phaser.GameObjects.Arc;
  private readonly scene: Phaser.Scene;

  private x: number;
  private y: number;
  private facing: Direction8 = 'e';
  private moveAngle: number;
  private pauseTimer: number;
  private moveTimer: number;
  private currentClipKey = '';
  private collected = false;
  private highlighted = false;
  private pulseTime = 0;
  private microOverrideActive = false;
  private tempHiddenRemaining = 0;

  constructor(scene: Phaser.Scene, def: FoodSpawnDef) {
    this.scene = scene;
    this.def = def;
    this.x = def.x;
    this.y = def.y;
    this.cfg = resolveCreatureConfig(def.type);

    // Deterministic initial phase so creatures don't march in lockstep
    const seed = (def.x * 17 + def.y * 31) % 360;
    this.moveAngle = (seed * Math.PI) / 180;
    this.pauseTimer = (seed % 10) * 0.14;
    this.moveTimer = 1.2 + (seed % 7) * 0.25;

    this.shadow = scene.add.ellipse(def.x, def.y + 3, 12, 5, 0x0c1317, 0.34);
    this.shadow.setDepth(def.y - 2);

    this.scentRing = scene.add.circle(def.x, def.y + 2, 13, 0xf6d56f, 0.16);
    this.scentRing.setStrokeStyle(2, 0xffe896, 0.9);
    this.scentRing.setDepth(def.y - 3);
    this.scentRing.setVisible(false);

    this.scentBeacon = scene.add.circle(def.x, def.y - 11, 3, 0xfff0a6, 0.9);
    this.scentBeacon.setDepth(def.y + 18);
    this.scentBeacon.setVisible(false);

    const hasSheet = Boolean(this.cfg.sheet && scene.textures.exists(this.cfg.sheet.key));
    this.usesArtSheet = hasSheet;

    if (hasSheet && this.cfg.sheet) {
      this.sprite = scene.add.sprite(def.x, def.y, this.cfg.sheet.key);
      this.sprite.setOrigin(
        this.cfg.anchorX / this.cfg.frameW,
        this.cfg.anchorY / this.cfg.frameH
      );
      setSpriteWorldScale(this.sprite);
      this.sprite.anims.createFromAseprite(this.cfg.sheet.key);
      for (const tag of loopingAsepriteTags(this.cfg.sheet)) {
        const anim = this.sprite.anims.get(tag);
        if (anim) anim.repeat = -1;
      }
      this.playClip(this.cfg.idleClip, this.facing);
    } else {
      const textureKey =
        def.type === 'earthworm' ? SPRITESHEET_KEYS.EARTHWORM : SPRITESHEET_KEYS.GROUND_BEETLE;
      const animKey =
        def.type === 'earthworm' ? 'food_earthworm_idle' : 'food_ground_beetle_idle';
      this.sprite = scene.add.sprite(def.x, def.y, textureKey, 0);
      this.sprite.setOrigin(0.5, 0.65);
      this.sprite.anims.play(animKey);
    }
    this.sprite.setDepth(def.y - 1);
  }

  public getPosition(): WorldPoint {
    return { x: this.x, y: this.y };
  }

  public isCollected(): boolean {
    return this.collected;
  }

  public isTemporarilyHidden(): boolean {
    return this.tempHiddenRemaining > 0;
  }

  public isAvailableForForaging(): boolean {
    return !this.collected && this.tempHiddenRemaining <= 0;
  }

  /** Temporary pose override used by reactive micro events (e.g., ME-003 beetle flee, ME-011 worm burrow). */
  public setMicroEventPose(x: number, y: number, facing: Direction8, clip: string): void {
    if (this.collected) return;
    this.microOverrideActive = true;
    this.x = x;
    this.y = y;
    this.facing = facing;
    if (this.usesArtSheet) {
      this.playClip(clip, facing);
    }
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y)).setDepth(this.y - 1).setVisible(true);
    this.shadow.setPosition(Math.round(this.x), Math.round(this.y) + 3).setDepth(this.y - 2).setVisible(true);
    this.scentRing.setPosition(this.x, this.y + 2).setDepth(this.y - 3);
    this.scentBeacon.setPosition(this.x, this.y - 11).setDepth(this.y + 18);
  }

  public clearMicroEventOverride(): void {
    this.microOverrideActive = false;
  }

  /** Temporarily hides prey inside a burrow or rock/log refuge (no resource duplication!). */
  public hideTemporarily(seconds: number): void {
    if (this.collected) return;
    this.microOverrideActive = false;
    this.tempHiddenRemaining = Math.max(this.tempHiddenRemaining, seconds);
    this.highlighted = false;
    this.sprite.setVisible(false);
    this.shadow.setVisible(false);
    this.scentRing.setVisible(false);
    this.scentBeacon.setVisible(false);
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

  public update(deltaSeconds: number, playerX?: number, playerY?: number): void {
    if (this.collected) {
      return;
    }

    const dt = Math.min(0.05, Math.max(0, deltaSeconds));
    if (this.tempHiddenRemaining > 0) {
      this.tempHiddenRemaining = Math.max(0, this.tempHiddenRemaining - dt);
      if (this.tempHiddenRemaining <= 0) {
        // Re-emerge gently near home position once danger has passed
        this.x = this.def.x;
        this.y = this.def.y;
        this.sprite.setPosition(Math.round(this.x), Math.round(this.y)).setVisible(true);
        this.shadow.setPosition(Math.round(this.x), Math.round(this.y) + 3).setVisible(true);
      }
      return;
    }

    if (this.microOverrideActive) {
      if (this.highlighted) {
        this.pulseTime += dt * 4.5;
        const scale = 0.88 + Math.sin(this.pulseTime) * 0.2;
        this.scentRing.setScale(scale);
        this.scentRing.setAlpha(0.55 + Math.sin(this.pulseTime) * 0.35);
        this.scentBeacon.setY(this.y - 12 - Math.abs(Math.sin(this.pulseTime)) * 5);
      }
      return;
    }

    // Alive micro-behavior (beetles dart briefly when approached, snails crawl slowly, etc.)
    let vx = 0;
    let vy = 0;
    let clip = this.cfg.idleClip;

    const distToPlayer =
      playerX !== undefined && playerY !== undefined
        ? Math.hypot(this.x - playerX, this.y - playerY)
        : Infinity;

    if (
      this.cfg.fleeSpeed > 0 &&
      playerX !== undefined &&
      playerY !== undefined &&
      distToPlayer < this.cfg.fleeDistance &&
      distToPlayer > 6
    ) {
      // Short lively dart away from the hedgehog, constrained to a modest home tether so it never clips walls
      const awayX = (this.x - playerX) / distToPlayer;
      const awayY = (this.y - playerY) / distToPlayer;
      const candX = this.x + awayX * this.cfg.fleeSpeed * dt;
      const candY = this.y + awayY * this.cfg.fleeSpeed * dt;
      const distHome = Math.hypot(candX - this.def.x, candY - this.def.y);
      if (distHome <= this.cfg.wanderRadius * 1.45) {
        vx = awayX * this.cfg.fleeSpeed;
        vy = awayY * this.cfg.fleeSpeed;
        clip = this.cfg.fleeClip;
      } else {
        // Turn tangential around home perimeter when tethered
        const tangX = -awayY;
        const tangY = awayX;
        vx = tangX * this.cfg.wanderSpeed;
        vy = tangY * this.cfg.wanderSpeed;
        clip = this.cfg.moveClip;
      }
    } else if (this.cfg.wanderSpeed > 0) {
      if (this.pauseTimer > 0) {
        this.pauseTimer -= dt;
        clip = this.cfg.idleClip;
      } else {
        this.moveTimer -= dt;
        const dxHome = this.def.x - this.x;
        const dyHome = this.def.y - this.y;
        const distHome = Math.hypot(dxHome, dyHome);
        if (distHome > this.cfg.wanderRadius) {
          this.moveAngle = Math.atan2(dyHome, dxHome) + (Math.sin(this.pulseTime) * 0.4);
        }
        vx = Math.cos(this.moveAngle) * this.cfg.wanderSpeed;
        vy = Math.sin(this.moveAngle) * this.cfg.wanderSpeed;
        clip = this.cfg.moveClip;

        if (this.moveTimer <= 0) {
          this.pauseTimer = 0.6 + ((Math.round(this.x + this.y) % 5) * 0.25);
          this.moveTimer = 1.1 + ((Math.round(this.x * 3) % 5) * 0.3);
          this.moveAngle += 1.3 + ((Math.round(this.y) % 4) * 0.45);
        }
      }
    }

    if (vx !== 0 || vy !== 0) {
      this.x += vx * dt;
      this.y += vy * dt;
      this.facing = dirFromVector(vx, vy, this.facing);
    }

    if (this.usesArtSheet) {
      this.playClip(clip, this.facing);
    }

    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setDepth(this.y - 1);
    this.shadow.setPosition(Math.round(this.x), Math.round(this.y) + 3);
    this.shadow.setDepth(this.y - 2);
    this.scentRing.setPosition(this.x, this.y + 2);
    this.scentRing.setDepth(this.y - 3);
    this.scentBeacon.setPosition(this.x, this.y - 11);
    this.scentBeacon.setDepth(this.y + 18);

    if (this.highlighted) {
      this.pulseTime += dt * 4.5;
      const scale = 0.88 + Math.sin(this.pulseTime) * 0.2;
      this.scentRing.setScale(scale);
      this.scentRing.setAlpha(0.55 + Math.sin(this.pulseTime) * 0.35);
      this.scentBeacon.setY(this.y - 12 - Math.abs(Math.sin(this.pulseTime)) * 5);
    }
  }

  public collect(): void {
    if (this.collected) return;
    this.collected = true;
    this.highlighted = false;

    const burst = this.scene.add.particles(this.x, this.y - 2, FX_KEYS.PARTICLE_SPARK, {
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
    this.shadow.setVisible(false);
    this.scentRing.setVisible(false);
    this.scentBeacon.setVisible(false);
  }

  public restore(): void {
    this.collected = false;
    this.microOverrideActive = false;
    this.tempHiddenRemaining = 0;
    this.x = this.def.x;
    this.y = this.def.y;
    this.sprite.setPosition(this.x, this.y).setVisible(true);
    this.shadow.setPosition(this.x, this.y + 3).setVisible(true);
    this.scentRing.setVisible(this.highlighted);
    this.scentBeacon.setVisible(this.highlighted);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.scentRing.destroy();
    this.scentBeacon.destroy();
  }

  private playClip(clip: string, dir: Direction8): void {
    const key = `${clip}_${dir}`;
    if (key === this.currentClipKey) return;
    if (this.sprite.anims.exists(key)) {
      this.currentClipKey = key;
      this.sprite.anims.play(key, true);
    } else if (this.sprite.anims.exists(`${this.cfg.idleClip}_${dir}`)) {
      this.currentClipKey = `${this.cfg.idleClip}_${dir}`;
      this.sprite.anims.play(this.currentClipKey, true);
    }
  }
}
