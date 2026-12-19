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

/** Nothing comes out of hiding right in front of a hedgehog's nose. It looks again after this many seconds. */
const SHY_DISTANCE = 80;
const PEEK_SECONDS = 0.5;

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
  private shade?: Phaser.GameObjects.Ellipse;
  /** A glow and wisps above the prey. Only what has ever been sniffed out needs them. */
  private scent?: { glow: Phaser.GameObjects.Image; wisps: Phaser.GameObjects.Graphics };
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

  /** What there is to see of it when nobody sniffs. */
  public get parts(): readonly Phaser.GameObjects.GameObject[] {
    return this.shade ? [this.shade, this.sprite] : [this.sprite];
  }

  /** Most prey sleeps far away when the game begins. It gets its shadow when it is first seen awake. */
  private get shadow(): Phaser.GameObjects.Ellipse | undefined {
    if (!this.shade && this.awake) {
      this.shade = this.scene.add.ellipse(Math.round(this.x), Math.round(this.y) + 3, 12, 5, 0x0c1317, 0.34)
        .setDepth(this.y - 2).setVisible(this.sprite.visible);
    }
    return this.shade;
  }

  /** Out of sight nothing needs to crawl. Asleep it stays where it is and no longer wants updates. */
  public get awake(): boolean {
    return this.sprite.active;
  }

  public set awake(awake: boolean) {
    this.sprite.setActive(awake);
    if (!awake) this.setSniffHighlight(false);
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
    this.shadow?.setPosition(Math.round(this.x), Math.round(this.y) + 3).setDepth(this.y - 2).setVisible(true);
    this.scent?.glow.setPosition(this.x, this.y - 1);
  }

  public clearMicroEventOverride(): void {
    this.microOverrideActive = false;
  }

  /** Temporarily hides prey inside a burrow or rock/log refuge (no resource duplication!). It turns up again at home. */
  public hideTemporarily(seconds: number): void {
    if (this.collected) return;
    this.microOverrideActive = false;
    this.tempHiddenRemaining = Math.max(this.tempHiddenRemaining, seconds);
    this.vanish();
    this.goHome();
  }

  /** Its time in hiding has to pass wherever the hedgehog is. It is not available for `update` until then. */
  public waitInHiding(deltaSeconds: number, playerX: number, playerY: number): void {
    const watched = Math.hypot(this.x - playerX, this.y - playerY) < SHY_DISTANCE;
    this.tempHiddenRemaining = Math.max(watched ? PEEK_SECONDS : 0, this.tempHiddenRemaining - deltaSeconds);
    if (this.tempHiddenRemaining > 0) return;
    this.sprite.setVisible(true);
    this.shade?.setVisible(true);
    this.scene.tweens.add({ targets: this.parts, alpha: { from: 0, to: 1 }, duration: 600 });
  }

  /** Not the weather for it: nowhere to be seen until `restore`. */
  public stayAway(): void {
    this.tempHiddenRemaining = 0;
    this.vanish();
  }

  private vanish(): void {
    this.highlighted = false;
    this.sprite.setVisible(false);
    this.shade?.setVisible(false);
    this.showScent(false);
  }

  private goHome(): void {
    this.x = this.def.x;
    this.y = this.def.y;
    this.sprite.setPosition(this.x, this.y);
    this.shade?.setPosition(this.x, this.y + 3);
  }

  public setSniffHighlight(active: boolean): void {
    this.highlighted = active && !this.collected;
    this.showScent(this.highlighted);
  }

  private showScent(visible: boolean): void {
    if (visible && !this.scent) {
      const glow = this.scene.add
        .image(this.x, this.y - 1, FX_KEYS.LIGHT_HALO_WARM)
        .setTint(0xffda78)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.24)
        .setAlpha(0.38)
        .setDepth(2094)
        .setVisible(false);
      this.scent = { glow, wisps: this.scene.add.graphics().setDepth(2102).setVisible(false) };
    }
    if (!this.scent || this.scent.glow.visible === visible) return;
    this.scent.glow.setVisible(visible);
    this.scent.wisps.clear().setVisible(visible);
  }

  public update(deltaSeconds: number, playerX?: number, playerY?: number): void {
    if (this.collected) {
      return;
    }

    const dt = Math.min(0.05, Math.max(0, deltaSeconds));
    if (this.microOverrideActive) {
      if (this.highlighted) {
        this.updateScentVisual(dt);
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
    this.shadow?.setPosition(Math.round(this.x), Math.round(this.y) + 3);
    this.shadow?.setDepth(this.y - 2);
    this.scent?.glow.setPosition(this.x, this.y - 1);

    if (this.highlighted) {
      this.updateScentVisual(dt);
    }
  }

  public collect(): void {
    if (this.collected) return;
    this.collected = true;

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

    this.vanish();
  }

  public restore(): void {
    this.collected = false;
    this.microOverrideActive = false;
    this.tempHiddenRemaining = 0;
    this.goHome();
    this.sprite.setVisible(true);
    this.shade?.setVisible(true);
    this.showScent(this.highlighted);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shade?.destroy();
    this.scent?.glow.destroy();
    this.scent?.wisps.destroy();
  }

  private updateScentVisual(dt: number): void {
    if (!this.scent) return;
    this.pulseTime += dt * 2.8;
    const breath = 0.5 + 0.5 * Math.sin(this.pulseTime);
    this.scent.glow.setScale(0.24 + breath * 0.06);
    this.scent.glow.setAlpha(0.34 + breath * 0.22);

    // Graceful curling golden-ivory scent wisps rising above the prey (above the sense veil).
    const g = this.scent.wisps;
    g.clear();
    for (let strand = 0; strand < 2; strand++) {
      const phase = ((this.pulseTime * 0.34 + strand * 0.5) % 1 + 1) % 1;
      const alpha = phase < 0.18 ? phase / 0.18 : Math.max(0, 1 - (phase - 0.18) / 0.82);
      if (alpha <= 0.05) continue;
      for (let seg = 0; seg < 4; seg++) {
        const segP = phase - seg * 0.07;
        if (segP <= 0.01) continue;
        const sway =
          Math.sin(segP * Math.PI * 2.4 + strand * 2.6) * 4.2 + (strand === 0 ? -2.5 : 2.5);
        const wx = Math.round(this.x + sway);
        const wy = Math.round(this.y - 5 - segP * 20);
        const w = seg <= 1 ? 2 : 1;
        const h = seg === 0 ? 2 : 1;
        const segAlpha = alpha * (1 - seg * 0.2);
        g.fillStyle(0x122421, segAlpha * 0.72);
        g.fillRect(wx, wy + 1, w, h);
        g.fillStyle(seg === 0 ? 0xfff6d2 : 0xffd16e, segAlpha * 0.96);
        g.fillRect(wx, wy, w, h);
      }
    }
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
