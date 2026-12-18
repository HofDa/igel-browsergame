import { boundDrawing } from '../world/GardenCulling';
import { MowerBoss, type MowerEvent } from './MowerBoss';
import { DogCurlEncounter, type DogCurlEncounterSnapshot } from './DogCurlEncounter';
import * as Phaser from 'phaser';
import { DOG_SHEET, loopingAsepriteTags, ROBOT_MOWER_SHEET } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import { setSpriteWorldScale } from '../art/spriteFrameHelper';
import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { isPointInsideRect } from './FoxAI';
import { wx } from '../config/worldLayout';

const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

function dirFromVec(dx: number, dy: number, fallback: Direction8): Direction8 {
  if (Math.hypot(dx, dy) < 1e-3) return fallback;
  const angle = Math.atan2(dy, dx);
  return DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? fallback;
}

export interface RobotMowerDef {
  id: string;
  speed: number;
  hitRadius: number;
}

/**
 * Nocturnal robotic lawn mower patrolling crisp lanes on the manicured suburban lawn.
 * Authentic ecology: curling up (`C`) does NOT protect against mower blades!
 */
export class RobotMowerHazard {
  public readonly def: RobotMowerDef;
  private readonly sprite: Phaser.GameObjects.Sprite | null;
  private readonly fallback: Phaser.GameObjects.Graphics | null;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly soundRings: Phaser.GameObjects.Graphics;
  private readonly ledDot: Phaser.GameObjects.Arc;

  readonly boss: MowerBoss;
  private readonly markings: Phaser.GameObjects.Graphics;
  private x: number;
  private y: number;
  private facing: Direction8 = 'n';
  private activeClip = '';
  private pulseTime = 0;

  constructor(scene: Phaser.Scene, def: RobotMowerDef) {
    this.def = def;
    this.boss = new MowerBoss(def.speed, def.hitRadius);
    this.markings = scene.add.graphics().setDepth(15);
    this.x = this.boss.x;
    this.y = this.boss.y;

    this.shadow = scene.add.ellipse(this.x, this.y + 4, 34, 12, 0x0c1416, 0.42);
    this.soundRings = scene.add.graphics().setDepth(1950);

    if (scene.textures.exists(ROBOT_MOWER_SHEET.key)) {
      this.sprite = scene.add.sprite(this.x, this.y, ROBOT_MOWER_SHEET.key);
      this.sprite.setOrigin(
        ROBOT_MOWER_SHEET.anchor.x / ROBOT_MOWER_SHEET.frame.width,
        ROBOT_MOWER_SHEET.anchor.y / ROBOT_MOWER_SHEET.frame.height
      );
      setSpriteWorldScale(this.sprite);
      this.sprite.anims.createFromAseprite(ROBOT_MOWER_SHEET.key);
      for (const tag of loopingAsepriteTags(ROBOT_MOWER_SHEET)) {
        const anim = this.sprite.anims.get(tag);
        if (anim) anim.repeat = -1;
      }
      this.fallback = null;
      this.playClip('drive', this.facing);
    } else {
      this.sprite = null;
      this.fallback = scene.add.graphics();
    }

    this.ledDot = scene.add.circle(this.x, this.y - 12, 2.2, 0xff5a4a, 0.92).setDepth(this.y + 4);
    this.syncVisuals();
  }

  public getPosition(): WorldPoint {
    return { x: this.x, y: this.y };
  }

  public reset(): void {
    this.boss.reset();
    this.markings.clear();
    this.soundRings.clear();
  }

  public update(dt: number, p: WorldPoint): MowerEvent | undefined {
    const b = this.boss;
    const prevX = b.x, prevY = b.y;
    const event = b.step(dt, p);
    this.pulseTime += dt;
    this.x = b.x;
    this.y = b.y;
    const driving = b.phase === 'sweep' || prevX !== b.x || prevY !== b.y;
    this.facing = prevX !== b.x ? 'e' : b.direction > 0 ? 's' : 'n';
    this.playClip(driving ? 'drive' : 'idle', this.facing);
    this.syncVisuals();
    const g = this.markings.clear();
    this.soundRings.clear();
    if (!b.hud) return event;

    const pulse = (Math.sin(this.pulseTime * 6) + 1) / 2;
    const {x, y} = b.target;
    g.fillStyle(0xb9dc8c, 0.16).fillCircle(x, y, 29)
      .lineStyle(1.5, 0xe8e2a6, 0.62 + 0.25 * pulse).strokeCircle(x, y, 29)
      .strokeCircle(x, y, 23 + 3.5 * pulse);
    if (b.phase !== 'escape') {
      // Mark the closed wooden slats on the passage and the subtle mown strip the mower will sweep next.
      g.fillStyle(0x4d3423).fillRect(wx(3872), 486, 10, 44);
      for (let j = 0; j < 4; j++) g.fillStyle(0x9a754f).fillRect(wx(3873), 489 + j * 11, 8, 4);
      g.fillStyle(0xc95a3d, 0.09).fillRect(b.lane - this.def.hitRadius, 410, this.def.hitRadius * 2, 310);
      const dir = b.direction;
      for (let j = 0; j < 7; j++) {
        const cy = 432 + 42 * j + dir * (this.pulseTime * 32 % 42 - 21);
        g.lineStyle(1.5, 0xe8b57d, 0.56).lineBetween(b.lane - 6, cy, b.lane, cy + 5 * dir)
          .lineBetween(b.lane + 6, cy, b.lane, cy + 5 * dir);
      }
      if (driving) {
        const t = (this.pulseTime * 1.7) % 1;
        this.soundRings.lineStyle(1.5, 0xe6ba7e, (1 - t) * 0.48).strokeCircle(this.x, this.y - 6, 20 + t * 38);
      }
    }
    return event;
  }

  private playClip(clip: 'drive' | 'idle', dir: Direction8): void {
    if (!this.sprite) return;
    const key = `${clip}_${dir}`;
    if (key === this.activeClip) return;
    if (this.sprite.anims.exists(key)) {
      this.activeClip = key;
      this.sprite.anims.play(key, true);
    }
  }

  private syncVisuals(): void {
    const rx = Math.round(this.x);
    const ry = Math.round(this.y);
    this.shadow.setPosition(rx, ry + 4).setDepth(ry - 2);
    if (this.sprite) {
      this.sprite.setPosition(rx, ry).setDepth(ry);
    } else if (this.fallback) {
      this.fallback.clear();
      this.fallback.fillStyle(0x465258, 1).fillRoundedRect(rx - 14, ry - 12, 28, 16, 4);
      this.fallback.fillStyle(0xd9614a, 1).fillRect(rx - 8, ry - 9, 16, 4);
      this.fallback.setDepth(ry);
    }
    this.ledDot
      .setPosition(rx, ry - 11)
      .setAlpha(0.55 + 0.45 * Math.sin(this.pulseTime * 8))
      .setDepth(ry + 2);
  }

  public destroy(): void {
    this.sprite?.destroy();
    this.fallback?.destroy();
    this.shadow.destroy();
    this.markings.destroy();
    this.soundRings.destroy();
    this.ledDot.destroy();
  }
}

export interface GardenDogDef {
  id: string;
  doghouseX: number;
  doghouseY: number;
  homeX: number;
  homeY: number;
  yardBounds: WorldRect;
  wakeDistance: number;
  chaseSpeed: number;
  catchRadius: number;
}

export interface DogStepResult {
  wokeUp: boolean;
  caughtPlayer: boolean;
  /** The dog jabbed its nose on the spines and backs off. */
  deterredByCurl: boolean;
  barked: boolean;
  /** The dog reached the rolled-up hedgehog and starts nosing at it. */
  investigationStarted?: boolean;
  /** A paw swipe at the rolled-up hedgehog: costs energy, no bite. */
  pawedPlayer?: boolean;
  /** The dog gave up on the rolled-up hedgehog without being pricked. */
  lostInterest?: boolean;
}

/** The dog's current (or last) encounter with a rolled-up hedgehog, for observers such as ME-031. */
export interface DogCurlEncounterView extends DogCurlEncounterSnapshot {
  /** Increments with every new encounter. */
  readonly encounterId: number;
  readonly active: boolean;
  readonly dogX: number;
  readonly dogY: number;
  readonly hedgehogX: number;
  readonly hedgehogY: number;
}

export type DogStoryAnim = 'rest' | 'wake' | 'idle' | 'bark' | 'trot' | 'lie';

export interface DogStoryPose {
  x: number;
  y: number;
  facing: Direction8;
  anim: DogStoryAnim;
  barking: boolean;
}

export interface StoryDogController {
  readonly id: string;
  beginStoryOverride(ownerId: string): boolean;
  endStoryOverride(ownerId: string): void;
  isUnderStoryOverride(): boolean;
  getPosition(): WorldPoint;
  getHomePosition(): WorldPoint;
  getState(): string;
  applyStoryPose(pose: DogStoryPose, deltaSeconds: number): void;
  forceDetectPlayer(playerX: number, playerY: number): boolean;
  /** The current or last encounter with a rolled-up hedgehog (regular hazard logic, read-only). */
  getCurlEncounter?(): DogCurlEncounterView | null;
}

/**
 * Domestic backyard dog sleeping beside its doghouse.
 * Wakes and chases inside its fenced yard when alerted by loud gravel, garden-net rattling,
 * floodlight triggers, or a hedgehog running nearby outside cover.
 * Supports temporary scripted story-event takeover with clean restoration to normal AI.
 */
export class GardenDogHazard implements StoryDogController {
  public readonly id: string;
  public readonly def: GardenDogDef;
  private readonly sprite: Phaser.GameObjects.Sprite | null;
  private readonly fallback: Phaser.GameObjects.Graphics | null;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly barkRings: Phaser.GameObjects.Graphics;

  private x: number;
  private y: number;
  private state: 'sleeping' | 'alert' | 'chasing' | 'investigating' | 'returning' | 'story' = 'sleeping';
  private stateTimer = 0;
  private facing: Direction8 = 'w';
  private activeClip = '';
  private targetX: number;
  private targetY: number;
  private barkPhase = 0;
  private storyOverrideOwner: string | null = null;
  private curlDeterCooldown = 0;
  private curlEncounter: DogCurlEncounter | null = null;
  private curlEncounterId = 0;
  private curlEncounterActive = false;
  /** Where the dog stands while nosing at the hedgehog, and where the hedgehog lies. */
  private standX = 0;
  private standY = 0;
  private curlTargetX = 0;
  private curlTargetY = 0;
  private readonly rng: () => number;

  constructor(scene: Phaser.Scene, def: GardenDogDef, rng: () => number = Math.random) {
    this.rng = rng;
    this.id = def.id;
    this.def = def;
    this.x = def.homeX;
    this.y = def.homeY;
    this.targetX = def.homeX;
    this.targetY = def.homeY;

    // Place pixel-art doghouse right behind the dog's sleeping spot
    if (scene.textures.exists(SCENERY_SPRITES.doghouse)) {
      scene.add
        .image(def.doghouseX, def.doghouseY, SCENERY_SPRITES.doghouse)
        .setOrigin(0.5, 0.9)
        .setScale(0.62)
        .setDepth(def.doghouseY);
    }
    if (scene.textures.exists(SCENERY_SPRITES.dogWarningSign)) {
      scene.add
        .image(def.doghouseX - 58, def.doghouseY + 14, SCENERY_SPRITES.dogWarningSign)
        .setOrigin(0.5, 0.92)
        .setDepth(def.doghouseY + 14);
    }

    this.shadow = scene.add.ellipse(this.x, this.y + 4, 42, 13, 0x0c1416, 0.36);
    this.barkRings = scene.add.graphics().setDepth(1960);

    if (scene.textures.exists(DOG_SHEET.key)) {
      this.sprite = scene.add.sprite(this.x, this.y, DOG_SHEET.key);
      this.sprite.setOrigin(
        DOG_SHEET.anchor.x / DOG_SHEET.frame.width,
        DOG_SHEET.anchor.y / DOG_SHEET.frame.height
      );
      setSpriteWorldScale(this.sprite);
      this.sprite.anims.createFromAseprite(DOG_SHEET.key);
      for (const tag of loopingAsepriteTags(DOG_SHEET)) {
        const anim = this.sprite.anims.get(tag);
        if (anim) anim.repeat = -1;
      }
      this.fallback = null;
      this.playClip('rest', this.facing);
    } else {
      this.sprite = null;
      this.fallback = scene.add.graphics();
    }
    this.syncVisuals();
  }

  public beginStoryOverride(ownerId: string): boolean {
    if (this.storyOverrideOwner && this.storyOverrideOwner !== ownerId) {
      return false;
    }
    this.storyOverrideOwner = ownerId;
    this.curlEncounterActive = false;
    this.state = 'story';
    this.barkPhase = 0;
    return true;
  }

  public endStoryOverride(ownerId: string): void {
    if (this.storyOverrideOwner && this.storyOverrideOwner !== ownerId) {
      return;
    }
    this.storyOverrideOwner = null;
    const distHome = Math.hypot(this.x - this.def.homeX, this.y - this.def.homeY);
    if (distHome <= 10) {
      this.x = this.def.homeX;
      this.y = this.def.homeY;
      this.state = 'sleeping';
      this.facing = 'w';
      this.playClip('rest', this.facing);
    } else {
      this.state = 'returning';
      this.targetX = this.def.homeX;
      this.targetY = this.def.homeY;
    }
    this.barkRings.clear();
    this.syncVisuals();
  }

  public isUnderStoryOverride(): boolean {
    return this.storyOverrideOwner !== null;
  }

  public getPosition(): WorldPoint {
    return { x: this.x, y: this.y };
  }

  public getHomePosition(): WorldPoint {
    return { x: this.def.homeX, y: this.def.homeY };
  }

  public getState(): string {
    return this.state;
  }

  public getCurlEncounter(): DogCurlEncounterView | null {
    if (!this.curlEncounter) return null;
    return {
      ...this.curlEncounter.snapshot(),
      encounterId: this.curlEncounterId,
      active: this.curlEncounterActive,
      dogX: this.x,
      dogY: this.y,
      hedgehogX: this.curlTargetX,
      hedgehogY: this.curlTargetY
    };
  }

  public applyStoryPose(pose: DogStoryPose, deltaSeconds: number): void {
    this.x = pose.x;
    this.y = pose.y;
    this.facing = pose.facing;
    this.barkPhase += Math.max(0, deltaSeconds);

    if (pose.anim === 'wake') {
      this.playClipReverse('lie', this.facing);
    } else {
      this.playClip(pose.anim, this.facing);
    }

    this.barkRings.clear();
    if (pose.barking) {
      const t = (this.barkPhase * 2.4) % 1;
      this.barkRings.lineStyle(2, 0xffd088, (1 - t) * 0.78);
      this.barkRings.strokeCircle(this.x, this.y - 14, 14 + t * 58);
    }
    this.syncVisuals();
  }

  public forceDetectPlayer(playerX: number, playerY: number): boolean {
    if (this.storyOverrideOwner !== null) {
      return false;
    }
    this.curlEncounterActive = false;
    this.state = 'alert';
    this.stateTimer = 0.7;
    this.targetX = Math.max(
      this.def.yardBounds.x + 18,
      Math.min(this.def.yardBounds.x + this.def.yardBounds.width - 18, playerX)
    );
    this.targetY = Math.max(
      this.def.yardBounds.y + 18,
      Math.min(this.def.yardBounds.y + this.def.yardBounds.height - 18, playerY)
    );
    this.facing = dirFromVec(playerX - this.x, playerY - this.y, this.facing);
    this.playClip('bark', this.facing);
    this.syncVisuals();
    return true;
  }

  public alertToNoise(noiseX: number, noiseY: number, radius = 260): boolean {
    if (this.storyOverrideOwner !== null) return false;
    if (Math.hypot(noiseX - this.x, noiseY - this.y) > radius) return false;
    const wasSleeping = this.state === 'sleeping';
    this.targetX = Math.max(
      this.def.yardBounds.x + 20,
      Math.min(this.def.yardBounds.x + this.def.yardBounds.width - 20, noiseX)
    );
    this.targetY = Math.max(
      this.def.yardBounds.y + 20,
      Math.min(this.def.yardBounds.y + this.def.yardBounds.height - 20, noiseY)
    );
    if (wasSleeping) {
      this.state = 'alert';
      this.stateTimer = 0.85;
      this.facing = dirFromVec(noiseX - this.x, noiseY - this.y, this.facing);
      this.playClip('bark', this.facing);
      return true;
    }
    if (this.state === 'returning') {
      this.state = 'chasing';
      this.stateTimer = 4.2;
    }
    return false;
  }

  public reset(): void {
    this.storyOverrideOwner = null;
    this.curlDeterCooldown = 0;
    this.curlEncounter = null;
    this.curlEncounterActive = false;
    this.x = this.def.homeX;
    this.y = this.def.homeY;
    this.targetX = this.def.homeX;
    this.targetY = this.def.homeY;
    this.state = 'sleeping';
    this.stateTimer = 0;
    this.facing = 'w';
    this.activeClip = '';
    this.playClip('rest', this.facing);
    this.barkRings.clear();
    this.syncVisuals();
  }

  public update(
    deltaSeconds: number,
    playerX: number,
    playerY: number,
    playerInCover: boolean,
    playerIlluminated: boolean,
    playerCurled = false
  ): DogStepResult {
    if (this.storyOverrideOwner !== null) {
      return { wokeUp: false, caughtPlayer: false, deterredByCurl: false, barked: false };
    }

    const dt = Math.min(0.05, Math.max(0, deltaSeconds));
    if (this.curlDeterCooldown > 0) {
      this.curlDeterCooldown = Math.max(0, this.curlDeterCooldown - dt);
    }

    let wokeUp = false;
    let caughtPlayer = false;
    let deterredByCurl = false;
    let barked = false;
    let investigationStarted = false;
    let pawedPlayer = false;
    let lostInterest = false;

    const playerInsideYard = isPointInsideRect(playerX, playerY, this.def.yardBounds);
    const distToPlayer = Math.hypot(playerX - this.x, playerY - this.y);
    const effectiveWakeDist = playerIlluminated
      ? this.def.wakeDistance * 1.45
      : playerInCover
        ? this.def.wakeDistance * 0.45
        : this.def.wakeDistance;

    if (this.state === 'sleeping') {
      this.playClip('rest', this.facing);
      if (playerInsideYard && distToPlayer <= effectiveWakeDist) {
        this.state = 'alert';
        this.stateTimer = 0.85;
        this.targetX = playerX;
        this.targetY = playerY;
        this.facing = dirFromVec(playerX - this.x, playerY - this.y, this.facing);
        this.playClip('bark', this.facing);
        wokeUp = true;
        barked = true;
      }
    } else if (this.state === 'alert') {
      this.stateTimer -= dt;
      this.barkPhase += dt;
      this.playClip('bark', this.facing);
      if (this.stateTimer <= 0) {
        this.state = 'chasing';
        this.stateTimer = 4.5;
      }
    } else if (this.state === 'chasing') {
      this.stateTimer -= dt;
      if (playerInsideYard && !playerInCover && distToPlayer < 210) {
        this.targetX = playerX;
        this.targetY = playerY;
      }
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const step = Math.min(d, this.def.chaseSpeed * dt);
        this.x += (dx / d) * step;
        this.y += (dy / d) * step;
        this.facing = dirFromVec(dx, dy, this.facing);
        this.playClip('trot', this.facing);
      } else {
        this.playClip('bark', this.facing);
      }

      if (playerInsideYard && !playerInCover && distToPlayer <= this.def.catchRadius) {
        if (playerCurled) {
          // Rolled up is no free pass: the dog stops over the ball and noses at it.
          if (this.curlDeterCooldown <= 0) {
            this.beginCurlEncounter(playerX, playerY);
            investigationStarted = true;
            barked = true;
          }
        } else {
          caughtPlayer = true;
        }
      }

      if (this.state === 'chasing' && (this.stateTimer <= 0 || (!playerInsideYard && d <= 8))) {
        this.state = 'returning';
      }
    } else if (this.state === 'investigating' && this.curlEncounter) {
      const step = this.curlEncounter.update(dt, playerCurled, distToPlayer);
      const snap = this.curlEncounter.snapshot();
      // Stand beside the ball; each poke pushes the nose in and back out again.
      const lx = this.curlTargetX - this.standX;
      const ly = this.curlTargetY - this.standY;
      this.x = this.standX + lx * 0.45 * snap.lunge;
      this.y = this.standY + ly * 0.45 * snap.lunge;
      this.facing = dirFromVec(lx, ly, this.facing);
      if (step.poke === 'paw') {
        pawedPlayer = true;
      }
      if (step.poke === 'sniff' && snap.pokes === 2) {
        barked = true;
      }
      this.playClip(snap.lunge > 0.2 && step.poke !== 'pricked' ? 'trot' : 'idle', this.facing);
      if (step.end) {
        this.curlEncounterActive = false;
        this.curlDeterCooldown = 3.0;
        this.state = 'returning';
        if (step.end === 'pricked_nose') {
          deterredByCurl = true;
        } else if (step.end === 'bit_uncurled') {
          caughtPlayer = true;
        } else {
          lostInterest = true;
        }
      } else if (!playerInsideYard) {
        this.curlEncounterActive = false;
        this.state = 'returning';
        lostInterest = true;
      }
    } else if (this.state === 'returning') {
      const dx = this.def.homeX - this.x;
      const dy = this.def.homeY - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= 6) {
        this.x = this.def.homeX;
        this.y = this.def.homeY;
        this.state = 'sleeping';
        this.facing = 'w';
        this.playClip('rest', this.facing);
      } else {
        const step = Math.min(d, this.def.chaseSpeed * 0.72 * dt);
        this.x += (dx / d) * step;
        this.y += (dy / d) * step;
        this.facing = dirFromVec(dx, dy, this.facing);
        this.playClip('trot', this.facing);
      }
    }

    this.barkRings.clear();
    if (this.state === 'alert') {
      const t = (this.barkPhase * 2.2) % 1;
      this.barkRings.lineStyle(2, 0xffd088, (1 - t) * 0.75);
      this.barkRings.strokeCircle(this.x, this.y - 14, 14 + t * 56);
    }

    this.syncVisuals();
    return { wokeUp, caughtPlayer, deterredByCurl, barked, investigationStarted, pawedPlayer, lostInterest };
  }

  private beginCurlEncounter(playerX: number, playerY: number): void {
    this.curlEncounter = new DogCurlEncounter(this.rng);
    this.curlEncounterId += 1;
    this.curlEncounterActive = true;
    this.curlTargetX = playerX;
    this.curlTargetY = playerY;
    const dx = this.x - playerX;
    const dy = this.y - playerY;
    const d = Math.hypot(dx, dy) || 1;
    const standOff = 26;
    this.standX = playerX + (dx / d) * standOff;
    this.standY = playerY + (dy / d) * standOff;
    this.x = this.standX;
    this.y = this.standY;
    this.state = 'investigating';
  }

  private playClip(clip: 'rest' | 'idle' | 'bark' | 'trot' | 'lie', dir: Direction8): void {
    if (!this.sprite) return;
    const key = `${clip}_${dir}`;
    if (key === this.activeClip) return;
    if (this.sprite.anims.exists(key)) {
      this.activeClip = key;
      this.sprite.anims.play(key, true);
    }
  }

  private playClipReverse(clip: 'lie', dir: Direction8): void {
    if (!this.sprite) return;
    const key = `${clip}_${dir}`;
    const revKey = `${key}_rev`;
    if (revKey === this.activeClip) return;
    if (this.sprite.anims.exists(key)) {
      this.activeClip = revKey;
      this.sprite.anims.playReverse(key, true);
    } else {
      this.playClip('idle', dir);
    }
  }

  private syncVisuals(): void {
    const rx = Math.round(this.x);
    const ry = Math.round(this.y);
    this.shadow.setPosition(rx, ry + 4).setDepth(ry - 2);
    if (this.sprite) {
      this.sprite.setPosition(rx, ry).setDepth(ry);
    } else if (this.fallback) {
      this.fallback.clear();
      this.fallback.fillStyle(0x9c7246, 1).fillEllipse(rx, ry - 8, 36, 18);
      this.fallback.setDepth(ry);
    }
  }

  public destroy(): void {
    this.sprite?.destroy();
    this.fallback?.destroy();
    this.shadow.destroy();
    this.barkRings.destroy();
  }
}

export interface MotionLightDef {
  id: string;
  fixtureX: number;
  fixtureY: number;
  sensorRect: WorldRect;
  lightRadius: number;
}

/**
 * Wall-mounted motion-sensor LED floodlight demonstrating light pollution in suburban gardens.
 * Snaps on harsh cold-white light when triggered, startling the hedgehog and revealing it to predators.
 */
export class MotionLightHazard {
  public readonly def: MotionLightDef;
  private readonly coneGraphics: Phaser.GameObjects.Graphics;
  private readonly fixtureGraphics: Phaser.GameObjects.Graphics;
  private activeSeconds = 0;

  constructor(scene: Phaser.Scene, def: MotionLightDef) {
    this.def = def;
    this.fixtureGraphics = scene.add.graphics().setDepth(def.fixtureY + 6);
    this.fixtureGraphics.fillStyle(0x2d383d, 1).fillRect(def.fixtureX - 7, def.fixtureY - 6, 14, 7);
    this.fixtureGraphics.fillStyle(0xd8ecff, 0.9).fillRect(def.fixtureX - 4, def.fixtureY - 1, 8, 3);
    // Subtle dark-blue dashed sensor perimeter hint on ground
    const sensorHint = scene.add.graphics().setDepth(12);
    sensorHint.lineStyle(1, 0x7cb8d9, 0.24);
    sensorHint.strokeRect(
      def.sensorRect.x,
      def.sensorRect.y,
      def.sensorRect.width,
      def.sensorRect.height
    );

    this.coneGraphics = scene.add
      .graphics()
      .setDepth(2180)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  public update(deltaSeconds: number, playerX: number, playerY: number): {
    justTriggered: boolean;
    illuminatingPlayer: boolean;
  } {
    const inside = isPointInsideRect(playerX, playerY, this.def.sensorRect);
    let justTriggered = false;
    if (inside) {
      if (this.activeSeconds <= 0) {
        justTriggered = true;
      }
      this.activeSeconds = 6.2;
    } else if (this.activeSeconds > 0) {
      this.activeSeconds = Math.max(0, this.activeSeconds - deltaSeconds);
    }

    this.coneGraphics.clear();
    if (this.activeSeconds > 0) {
      const fade = Math.min(1, this.activeSeconds / 1.1);
      const r = this.def.sensorRect;
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      // Harsh cold LED floodlight cone from fixture down onto the courtyard
      this.coneGraphics.fillStyle(0xd8eeff, 0.22 * fade);
      this.coneGraphics.fillTriangle(
        this.def.fixtureX,
        this.def.fixtureY,
        r.x - 10,
        r.y + r.height,
        r.x + r.width + 10,
        r.y + r.height
      );
      this.coneGraphics.fillStyle(0xe8f6ff, 0.28 * fade);
      this.coneGraphics.fillEllipse(cx, cy + 6, r.width + 16, r.height + 10);
      this.coneGraphics.fillStyle(0xffffff, 0.65 * fade);
      this.coneGraphics.fillCircle(this.def.fixtureX, this.def.fixtureY + 2, 7);
    }

    const illuminatingPlayer = this.activeSeconds > 0 && inside;
    return { justTriggered, illuminatingPlayer };
  }

  public destroy(): void {
    this.coneGraphics.destroy();
    this.fixtureGraphics.destroy();
  }
}

export interface GardenNetDef {
  id: string;
  rect: WorldRect;
  kind: 'low' | 'raised';
  label: string;
}

/**
 * Draws both low-hanging berry/garden nets (entanglement trap!) and hedgehog-safe raised nets
 * (20 cm ground clearance) as an immediate visual & tactile contrast.
 */
export class GardenNetHazard {
  public readonly def: GardenNetDef;
  private graceCooldown = 0;
  private raisedHintShown = false;

  constructor(scene: Phaser.Scene, def: GardenNetDef) {
    this.def = def;
    const r = def.rect;
    const g = scene.add.graphics().setDepth(r.y + r.height + 2);
    boundDrawing(g, r);

    // Wooden stakes on left & right ends
    g.fillStyle(0x4d3724, 1).fillRect(r.x - 2, r.y - 18, 4, r.height + 18);
    g.fillStyle(0x4d3724, 1).fillRect(r.x + r.width - 2, r.y - 18, 4, r.height + 18);

    const netBottom = def.kind === 'low' ? r.y + r.height : r.y + r.height - 14;
    const netTop = r.y - 14;
    const lineCol = def.kind === 'low' ? 0x6ea88b : 0x9fd98a;

    // Subtle ground shadow showing clearance gap under raised net!
    g.fillStyle(0x0f1a18, def.kind === 'low' ? 0.55 : 0.35).fillRect(
      r.x,
      r.y + r.height - 2,
      r.width,
      4
    );
    // Mesh pattern
    g.lineStyle(1, lineCol, 0.72);
    for (let x = r.x; x <= r.x + r.width; x += 7) {
      g.lineBetween(x, netTop, x, netBottom);
    }
    for (let y = netTop; y <= netBottom; y += 6) {
      g.lineBetween(r.x, y, r.x + r.width, y);
    }
    // Top tension cord
    g.lineStyle(1.5, def.kind === 'low' ? 0xd98a5f : 0xc5ed9a, 0.9);
    g.lineBetween(r.x - 2, netTop, r.x + r.width + 2, netTop);
  }

  public update(deltaSeconds: number, playerX: number, playerY: number): 'entangled' | 'passed_raised' | null {
    if (this.graceCooldown > 0) {
      this.graceCooldown = Math.max(0, this.graceCooldown - deltaSeconds);
    }
    const inside = isPointInsideRect(playerX, playerY, this.def.rect);
    if (!inside) return null;

    if (this.def.kind === 'low') {
      if (this.graceCooldown <= 0) {
        this.graceCooldown = 4.0;
        return 'entangled';
      }
      return null;
    }

    if (!this.raisedHintShown) {
      this.raisedHintShown = true;
      return 'passed_raised';
    }
    return null;
  }
}
