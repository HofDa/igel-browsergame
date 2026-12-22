import * as Phaser from 'phaser';
import {
  HEDGEHOG_CLIMB_SHEET,
  HEDGEHOG_CURL_SHEET,
  HEDGEHOG_FORAGE_SHEET,
  HEDGEHOG_OPT_SHEET,
  HEDGEHOG_REACTION_SHEET,
  HEDGEHOG_SHEET,
  HEDGEHOG_WATER_SHEET,
  type SpriteSheetSpec
} from '../art/artManifest';
import {
  applyBehaviorFrameToSprite,
  applyDirectionalSpriteFrame,
  readSheetClipDurations,
  setSpriteWorldScale
} from '../art/spriteFrameHelper';
import { FX_KEYS, SPRITESHEET_KEYS } from '../assets/AssetRegistry';
import { GAME_CONFIG, type Direction4, type Direction8 } from '../config/gameConfig';
import type { ClimbSnapshot } from '../systems/ClimbController';
import type { ForagingSequenceSnapshot } from '../systems/ForagingSequenceController';
import type { WaterSnapshot } from '../systems/WaterTraversalSystem';
import {
  HedgehogBehaviorController,
  type HedgehogBehaviorSnapshot
} from '../systems/HedgehogBehavior';
import {
  DIRECTION8_UNIT_VECTORS,
  direction8To4,
  type MovementResult
} from '../systems/MovementSystem';

const FOOT_OFFSET_Y = 13;

export class Hedgehog {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  private readonly artSheet: SpriteSheetSpec | null;
  private readonly forageSheet: SpriteSheetSpec | null;
  private readonly climbSheet: SpriteSheetSpec | null;
  private readonly waterSheet: SpriteSheetSpec | null;
  private readonly shadow: Phaser.GameObjects.Ellipse | null;
  private readonly sniffHalo: Phaser.GameObjects.Image;
  private readonly sniffWisps: Phaser.GameObjects.Graphics;
  private readonly sniffParticles: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly rustleParticles: Phaser.GameObjects.Particles.ParticleEmitter;
  /**
   * Ground the walk clip covers per cycle (tools/animation/hedgehog_walk.py: a planted paw sweeps
   * 2 × 6 px over 56% of the cycle). Matching it keeps the paws from skating over the ground.
   */
  private static readonly STRIDE_PX = 21;
  private readonly behavior = new HedgehogBehaviorController({ initialFacing8: 'e', stridePxPerCycle: Hedgehog.STRIDE_PX });

  private facing: Direction4 = 'right';
  private facing8: Direction8 = 'e';
  private lastFootX: number;
  private lastFootY: number;
  private inCover = false;
  private sniffRemaining = 0;
  private sniffCooldown = 0;
  private sniffAnimElapsed = 0;
  private rustleCooldown = 0;
  private sluggishRemaining = 0;
  private manualCurlActive = false;
  private bodyScale = 0;
  private activeLiftPx = 0;

  constructor(scene: Phaser.Scene, footX: number, footY: number) {
    this.artSheet =
      [HEDGEHOG_OPT_SHEET, HEDGEHOG_SHEET].find((sheet) => scene.textures.exists(sheet.key)) ?? null;
    this.forageSheet = scene.textures.exists(HEDGEHOG_FORAGE_SHEET.key)
      ? HEDGEHOG_FORAGE_SHEET
      : null;
    this.climbSheet = scene.textures.exists(HEDGEHOG_CLIMB_SHEET.key) ? HEDGEHOG_CLIMB_SHEET : null;
    this.waterSheet = scene.textures.exists(HEDGEHOG_WATER_SHEET.key) ? HEDGEHOG_WATER_SHEET : null;
    this.lastFootX = footX;
    this.lastFootY = footY;

    if (this.artSheet) {
      this.shadow = scene.add.ellipse(footX + 1, footY + 5, 24, 8, 0x0c1317, 0.42);
      this.sprite = scene.physics.add.sprite(footX, footY, this.artSheet.key);
      this.sprite.setOrigin(
        this.artSheet.anchor.x / this.artSheet.frame.width,
        this.artSheet.anchor.y / this.artSheet.frame.height
      );
      this.sprite.setCollideWorldBounds(true);
      setSpriteWorldScale(this.sprite);
      this.syncArtBody(this.artSheet);

      this.sprite.anims.createFromAseprite(this.artSheet.key);
      for (const extra of [
        HEDGEHOG_CURL_SHEET,
        HEDGEHOG_REACTION_SHEET,
        HEDGEHOG_FORAGE_SHEET,
        HEDGEHOG_CLIMB_SHEET,
        HEDGEHOG_WATER_SHEET
      ]) {
        if (scene.textures.exists(extra.key)) {
          this.sprite.anims.createFromAseprite(extra.key);
        }
      }
      this.behavior.setAnimationDurations(readSheetClipDurations(this.sprite, this.artSheet));
    } else {
      this.shadow = null;
      this.sprite = scene.physics.add.sprite(
        footX,
        footY - FOOT_OFFSET_Y,
        SPRITESHEET_KEYS.HEDGEHOG,
        24
      );
      this.sprite.setOrigin(0.5, 0.5);
      this.sprite.setCollideWorldBounds(true);

      const body = this.sprite.body as Phaser.Physics.Arcade.Body;
      body.setSize(GAME_CONFIG.player.colliderWidth, GAME_CONFIG.player.colliderHeight);
      body.setOffset(GAME_CONFIG.player.colliderOffsetX, GAME_CONFIG.player.colliderOffsetY);
    }

    this.sniffHalo = scene.add
      .image(footX, footY, FX_KEYS.LIGHT_HALO_WARM)
      .setTint(0xffe39a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.32)
      .setAlpha(0)
      .setDepth(2095)
      .setVisible(false);

    this.sniffWisps = scene.add.graphics().setDepth(2105).setVisible(false);

    this.sniffParticles = scene.add.particles(0, 0, FX_KEYS.PARTICLE_SPARK, {
      speed: { min: 9, max: 24 },
      lifespan: { min: 360, max: 620 },
      scale: { start: 0.44, end: 0 },
      alpha: { start: 0.72, end: 0 },
      tint: [0xfff0be, 0xf7cf74],
      emitting: false
    });
    this.sniffParticles.setDepth(2000);

    this.rustleParticles = scene.add.particles(0, 0, FX_KEYS.PARTICLE_LEAF, {
      speed: { min: 10, max: 28 },
      angle: { min: 200, max: 340 },
      lifespan: { min: 320, max: 550 },
      scale: { start: 0.75, end: 0.2 },
      alpha: { start: 0.85, end: 0 },
      emitting: false
    });
    this.rustleParticles.setDepth(2000);

    this.applyCurrentFrame(this.behavior.getSnapshot());
    this.updateDepth();
  }

  public getFootprint(): { x: number; y: number; width: number; height: number } {
    return this.artSheet?.footprint ?? { x: -9, y: -6, width: 18, height: 12 };
  }

  public getFootPosition(): { x: number; y: number } {
    return {
      x: this.sprite.x,
      y: this.artSheet
        ? this.sprite.y + this.activeLiftPx
        : this.sprite.y + FOOT_OFFSET_Y + this.activeLiftPx
    };
  }

  /**
   * Moves the feet to where this frame's walking took them, for scenes that place the hedgehog
   * themselves instead of letting physics move it. Unlike setFootPosition (a jump to a new place)
   * the walk cycle carries on: applyMovement measures the step from the last frame's feet.
   */
  public walkFootTo(footX: number, footY: number): void {
    this.activeLiftPx = 0;
    this.sprite.setPosition(footX, this.artSheet ? footY : footY - FOOT_OFFSET_Y);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.reset(footX, this.artSheet ? footY : footY - FOOT_OFFSET_Y);
  }

  public setFootPosition(footX: number, footY: number): void {
    this.activeLiftPx = 0;
    this.manualCurlActive = false;
    this.behavior.setDangerActive(false, 'manual_curl');
    this.behavior.reset(this.facing8);
    this.applyCurrentFrame(this.behavior.getSnapshot());
    this.sprite.setPosition(footX, this.artSheet ? footY : footY - FOOT_OFFSET_Y);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.reset(footX, this.artSheet ? footY : footY - FOOT_OFFSET_Y);
    this.lastFootX = footX;
    this.lastFootY = footY;
    this.stopMotion();
    this.updateDepth();
  }

  public getFacing(): Direction4 {
    return this.facing;
  }

  public getFacing8(): Direction8 {
    return this.facing8;
  }

  public getBehaviorSnapshot(): HedgehogBehaviorSnapshot {
    return this.behavior.getSnapshot();
  }

  public isInCover(): boolean {
    return this.inCover;
  }

  public setInCover(inCover: boolean): void {
    const enteredCover = !this.inCover && inCover;
    this.inCover = inCover;
    this.sprite.setAlpha(inCover ? 0.84 : 1);
    this.shadow?.setAlpha(inCover ? 0.25 : 0.42);

    if (enteredCover) {
      const foot = this.getFootPosition();
      this.rustleParticles.explode(5, foot.x, foot.y - 4);
    }
  }

  public triggerSluggish(seconds: number): void {
    this.sluggishRemaining = Math.max(this.sluggishRemaining, seconds);
    this.sprite.setTint(0xc8df9e);
  }

  public isSluggish(): boolean {
    return this.sluggishRemaining > 0;
  }

  public isSniffing(): boolean {
    return this.sniffRemaining > 0;
  }

  public canSniff(): boolean {
    return !this.behavior.isDefending && this.sniffCooldown <= 0 && this.sniffRemaining <= 0;
  }

  public triggerSniff(): boolean {
    if (!this.canSniff()) {
      return false;
    }
    this.sniffRemaining = GAME_CONFIG.sniff.durationSeconds;
    this.sniffCooldown = GAME_CONFIG.sniff.cooldownSeconds;
    this.sniffAnimElapsed = 0;
    this.behavior.triggerManualSniff(GAME_CONFIG.sniff.durationSeconds);

    const foot = this.getFootPosition();
    const snoutOffset = this.getSnoutOffset();
    this.sniffHalo
      .setPosition(foot.x + snoutOffset.x * 0.6, foot.y + snoutOffset.y * 0.6)
      .setScale(0.32)
      .setAlpha(0.24)
      .setDepth(2095)
      .setVisible(true);
    this.sniffWisps.clear().setVisible(true);

    this.sniffParticles.explode(5, foot.x + snoutOffset.x, foot.y + snoutOffset.y);
    return true;
  }

  public triggerStartled(threatDir?: Direction8): boolean {
    return this.behavior.triggerStartled(threatDir);
  }

  public get isDefending(): boolean {
    return this.behavior.isDefending;
  }

  public get isCurled(): boolean {
    const state = this.behavior.getSnapshot().state;
    return state === 'curled_idle' || state === 'curl_in';
  }

  public toggleManualCurl(): boolean {
    const { state } = this.behavior.getSnapshot();
    const rolledUp = this.manualCurlActive && this.isDefending;
    // While it is still rolling up, a second press (a nervous double tap) must not open it again.
    if (rolledUp && state !== 'curled_idle') return true;
    this.manualCurlActive = !rolledUp;
    this.setDangerActive(this.manualCurlActive, 'manual_curl');
    return this.manualCurlActive;
  }

  public clearManualCurl(): void {
    if (this.manualCurlActive) {
      this.manualCurlActive = false;
      this.setDangerActive(false, 'manual_curl');
    }
  }

  /** Cuts the rest of the unrolling short, for a hedgehog that is already in a hurry. */
  public openUp(): void {
    this.manualCurlActive = false;
    this.behavior.setDangerActive(false, 'manual_curl');
    this.behavior.reset(this.facing8);
  }

  public setDangerActive(active: boolean, source = 'danger'): void {
    const wasDefending = this.isDefending;
    this.behavior.setDangerActive(active, source);
    if (!wasDefending && this.isDefending) {
      (this.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      this.sniffRemaining = 0;
      this.sniffHalo.setVisible(false);
      this.sniffWisps.clear().setVisible(false);
      this.sniffParticles.killAll();
      this.facing8 = this.behavior.getSnapshot().baseFacing8;
      this.facing = direction8To4(this.facing8);
    }
    if (this.isDefending) {
      this.applyCurrentFrame(this.behavior.getSnapshot());
    }
  }

  public handleVisibilityResume(): void {
    const foot = this.getFootPosition();
    this.lastFootX = foot.x;
    this.lastFootY = foot.y;
  }

  /**
   * Drives the hedgehog through an active barrier crossing (step_over / climb_over / climb_fail).
   * Temporarily moves the physics body along the ClimbController's reserved path without fighting static walls.
   */
  public applyClimbSnapshot(frame: ClimbSnapshot, barrierBottomY?: number): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.activeLiftPx = frame.complete ? 0 : frame.liftPx;

    const footX = frame.position.x;
    const footY = frame.position.y;
    const spriteY = (this.artSheet ? footY : footY - FOOT_OFFSET_Y) - this.activeLiftPx;
    this.sprite.setPosition(footX, spriteY);
    body.reset(footX, this.artSheet ? footY : footY - FOOT_OFFSET_Y);

    this.facing8 = frame.plan.facing;
    this.facing = direction8To4(this.facing8);
    this.lastFootX = footX;
    this.lastFootY = footY;

    if (this.artSheet && this.climbSheet && !frame.complete) {
      const tag = `${frame.clip}_${frame.plan.facing}`;
      if (this.sprite.anims.exists(tag)) {
        applyDirectionalSpriteFrame(this.sprite, this.climbSheet, tag, false, frame.frameIndex);
      }
    } else if (frame.complete) {
      this.behavior.landAfterClimb(this.facing8);
      this.applyCurrentFrame(this.behavior.getSnapshot());
    }

    const baseDepth =
      barrierBottomY !== undefined && frame.plan.outcome === 'crossed' && !frame.complete
        ? Math.max(footY, barrierBottomY + 0.5)
        : footY;
    this.sprite.setDepth(baseDepth);
    if (this.shadow) {
      this.shadow.setPosition(Math.round(footX) + 1, Math.round(footY) + 5);
      this.shadow.setScale(Math.max(0.75, 1 - this.activeLiftPx * 0.015));
      this.shadow.setDepth(footY - 1);
    }
  }

  /**
   * Renders an active foraging interaction (scratch, pull, rummage, probe) while keeping foot grounded.
   */
  public applyForagingFrame(seq: ForagingSequenceSnapshot, deltaSeconds: number): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.activeLiftPx = 0;
    this.facing8 = seq.facing8;
    this.facing = direction8To4(seq.facing8);

    const snap = this.behavior.applyForagePose({
      clip: seq.clip,
      frameIndex: seq.frameIndex,
      frameCount: seq.frameCount,
      clipPhase: seq.progress,
      facing8: seq.facing8
    });
    this.applyCurrentFrame(snap);
    this.updateTimers(deltaSeconds);
    this.updateDepth();
  }

  public clearForagingFrame(): void {
    const snap = this.behavior.endForageToIdle(this.facing8);
    this.applyCurrentFrame(snap);
  }

  /**
   * Renders the hedgehog swimming (`swim_idle` / `swim_move`) or crossing a water shoreline
   * (`water_enter` / `water_exit` / `swim_blocked`) using the dedicated v7.5 swim spritesheet.
   */
  public applyWaterSnapshot(water: WaterSnapshot, movement?: MovementResult): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    const transition = water.transition;

    if (transition) {
      body.setVelocity(0, 0);
      this.activeLiftPx = transition.complete ? 0 : transition.liftPx;
      const footX = transition.position.x;
      const footY = transition.position.y;
      const spriteY = (this.artSheet ? footY : footY - FOOT_OFFSET_Y) - this.activeLiftPx;
      this.sprite.setPosition(footX, spriteY);
      body.reset(footX, this.artSheet ? footY : footY - FOOT_OFFSET_Y);
      this.facing8 = transition.plan.facing;
      this.facing = direction8To4(this.facing8);
      this.lastFootX = footX;
      this.lastFootY = footY;

      if (this.artSheet && this.waterSheet && !transition.complete) {
        const tag = `${transition.clip}_${transition.plan.facing}`;
        if (this.sprite.anims.exists(tag)) {
          applyDirectionalSpriteFrame(
            this.sprite,
            this.waterSheet,
            tag,
            false,
            transition.frameIndex
          );
        }
      } else if (transition.complete && transition.clip === 'water_exit') {
        this.behavior.landAfterClimb(this.facing8);
        this.applyCurrentFrame(this.behavior.getSnapshot());
      }
      this.shadow?.setVisible(water.immersion < 0.7);
      this.updateDepth();
      return;
    }

    // Free swimming inside the basin
    this.activeLiftPx = 0;
    if (movement) {
      body.setVelocity(movement.vx, movement.vy);
      if (movement.isMoving) {
        this.facing8 = movement.facing8;
        this.facing = movement.facing;
      }
    }
    const foot = this.getFootPosition();
    this.lastFootX = foot.x;
    this.lastFootY = foot.y;

    if (this.artSheet && this.waterSheet && water.clip) {
      const tag = `${water.clip}_${water.facing}`;
      if (this.sprite.anims.exists(tag)) {
        applyDirectionalSpriteFrame(this.sprite, this.waterSheet, tag, false, water.frameIndex);
      }
    }
    this.shadow?.setVisible(false);
    this.sprite.setDepth(foot.y);
  }

  public applyMovement(result: MovementResult, deltaSeconds: number): void {
    this.shadow?.setVisible(true);
    const dt = Math.min(0.05, Math.max(0, deltaSeconds));
    this.activeLiftPx = 0;

    const currentFoot = this.getFootPosition();
    const distanceMovedPx = Math.hypot(
      currentFoot.x - this.lastFootX,
      currentFoot.y - this.lastFootY
    );
    this.lastFootX = currentFoot.x;
    this.lastFootY = currentFoot.y;

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    const locked = this.isDefending;
    body.setVelocity(locked ? 0 : result.vx, locked ? 0 : result.vy);
    if (!locked) {
      this.facing = result.facing;
      this.facing8 = result.facing8;
    }

    const snap = this.behavior.update({
      dtSeconds: dt,
      isMovingInput: result.isMoving,
      inputFacing8: result.facing8,
      distanceMovedPx,
      targetSpeedPxPerSec: Math.hypot(result.vx, result.vy)
    });
    this.applyCurrentFrame(snap);

    if (this.rustleCooldown > 0) {
      this.rustleCooldown -= dt;
    }
    if (!locked && result.isMoving && this.inCover && this.rustleCooldown <= 0) {
      this.rustleParticles.explode(2, currentFoot.x, currentFoot.y - 2);
      this.rustleCooldown = 0.45;
    }

    this.updateTimers(dt);
    this.updateDepth();
  }

  public showScratchFrame(frame: number): void {
    const tag = 'scratch_' + this.facing8;
    if (this.artSheet && this.behavior.getSnapshot().state === 'idle' && this.sprite.anims.exists(tag)) {
      applyDirectionalSpriteFrame(this.sprite, this.artSheet, tag, false, frame);
    }
  }

  public stopMotion(): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    const foot = this.getFootPosition();
    this.lastFootX = foot.x;
    this.lastFootY = foot.y;

    const current = this.behavior.getSnapshot();
    if (!this.isDefending && (current.state !== 'idle' || current.frameIndex !== 0)) {
      this.behavior.reset(this.facing8);
      this.applyCurrentFrame(this.behavior.getSnapshot());
    }
  }

  public updateDepth(): void {
    const foot = this.getFootPosition();
    this.sprite.setDepth(foot.y);
    if (this.shadow) {
      this.shadow.setPosition(Math.round(foot.x) + 1, Math.round(foot.y) + 5);
      this.shadow.setScale(1);
      this.shadow.setDepth(foot.y - 1);
    }
  }

  public destroy(): void {
    this.shadow?.destroy();
    this.sniffHalo.destroy();
    this.sniffWisps.destroy();
    this.sniffParticles.destroy();
    this.rustleParticles.destroy();
    this.sprite.destroy();
  }

  private applyCurrentFrame(snapshot: HedgehogBehaviorSnapshot): void {
    if (this.artSheet) {
      applyBehaviorFrameToSprite(this.sprite, this.artSheet, snapshot, this.forageSheet);
      this.syncArtBody(this.artSheet);
      return;
    }

    const animKey =
      snapshot.clip === 'walk'
        ? `hedgehog_walk_${this.facing8}`
        : `hedgehog_idle_${this.facing8}`;
    if (this.sprite.anims.currentAnim?.key !== animKey) {
      this.sprite.anims.play(animKey, true);
    }
  }

  private syncArtBody(sheet: SpriteSheetSpec): void {
    const scale = this.sprite.scaleX;
    if (scale === this.bodyScale) return;
    this.bodyScale = scale;
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    const fp = sheet.footprint;
    body.setSize(fp.width / scale, fp.height / scale, false);
    body.setOffset((sheet.anchor.x + fp.x) / scale, (sheet.anchor.y + fp.y) / scale);
    body.updateFromGameObject();
  }

  private updateTimers(dt: number): void {
    if (this.sluggishRemaining > 0) {
      this.sluggishRemaining = Math.max(0, this.sluggishRemaining - dt);
      if (this.sluggishRemaining <= 0) {
        this.sprite.clearTint();
      }
    }
    this.updateSniffEffect(dt);
  }

  private updateSniffEffect(deltaSeconds: number): void {
    if (this.sniffRemaining > 0) {
      this.sniffRemaining = Math.max(0, this.sniffRemaining - deltaSeconds);
      this.sniffAnimElapsed += deltaSeconds;

      const foot = this.getFootPosition();
      const snoutOffset = this.getSnoutOffset();
      const snoutX = foot.x + snoutOffset.x;
      const snoutY = foot.y + snoutOffset.y;
      const lifeFade = Math.min(1, this.sniffRemaining / 0.35);
      const breath = 0.5 + 0.5 * Math.sin(this.sniffAnimElapsed * 5.2);

      // Soft warm snout aura layered cleanly above the twilight focus veil (2090).
      this.sniffHalo
        .setPosition(foot.x + snoutOffset.x * 0.65, foot.y + snoutOffset.y * 0.65 - 2)
        .setScale(0.32 + breath * 0.11)
        .setAlpha((0.2 + breath * 0.14) * lifeFade)
        .setDepth(2095)
        .setVisible(true);

      // Three graceful pixel-snapped scent ribbons curling outward ahead of the snout.
      const g = this.sniffWisps;
      g.clear().setVisible(true);
      const [dirX, dirY] = DIRECTION8_UNIT_VECTORS[this.facing8];
      const perpX = -dirY;
      const perpY = dirX;
      const cycle = 0.92;

      for (let strand = 0; strand < 3; strand++) {
        const phase = ((this.sniffAnimElapsed + strand * 0.3) % cycle) / cycle;
        const strandFade =
          (phase < 0.18 ? phase / 0.18 : Math.max(0, 1 - (phase - 0.18) / 0.82)) * lifeFade;
        if (strandFade <= 0.04) continue;

        const side = strand === 1 ? 0 : strand === 0 ? -1 : 1;
        for (let seg = 0; seg < 6; seg++) {
          const segT = phase - seg * 0.055;
          if (segT <= 0.02) continue;
          const dist = 5 + segT * 34;
          const curl =
            side * (3.2 + segT * 7.5) + Math.sin(segT * Math.PI * 2.4 + strand * 1.9) * 3.1;
          const rise = -2 - segT * 10;
          const px = Math.round(snoutX + dirX * dist + perpX * curl);
          const py = Math.round(snoutY + dirY * dist + perpY * curl + rise);
          const taper = 1 - seg / 6;
          const segAlpha = strandFade * (0.35 + 0.65 * taper) * 0.94;
          const w = seg <= 1 ? 3 : seg <= 3 ? 2 : 1;
          const h = seg <= 2 ? 2 : 1;

          g.fillStyle(0x122421, segAlpha * 0.72);
          g.fillRect(px, py + 1, w, h);
          g.fillStyle(seg <= 1 ? 0xfff6d2 : seg <= 3 ? 0xffd578 : 0xdcb464, segAlpha);
          g.fillRect(px, py, w, h);
        }
      }

      if (this.sniffRemaining <= 0) {
        this.sniffHalo.setVisible(false);
        this.sniffWisps.clear().setVisible(false);
      }
    } else if (this.sniffCooldown > 0) {
      this.sniffCooldown = Math.max(0, this.sniffCooldown - deltaSeconds);
    }
  }

  private getSnoutOffset(): { x: number; y: number } {
    switch (this.facing8) {
      case 'e':
        return { x: 14, y: -6 };
      case 'w':
        return { x: -14, y: -6 };
      case 'n':
        return { x: 0, y: -14 };
      case 's':
        return { x: 0, y: 1 };
      case 'se':
        return { x: 11, y: -2 };
      case 'sw':
        return { x: -11, y: -2 };
      case 'ne':
        return { x: 11, y: -11 };
      case 'nw':
        return { x: -11, y: -11 };
    }
  }
}
