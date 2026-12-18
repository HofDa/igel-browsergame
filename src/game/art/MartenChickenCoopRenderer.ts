import { boundDrawing } from '../world/GardenCulling';
import * as Phaser from 'phaser';
import { FOX_SHEET, HEN_SHEET, loopingAsepriteTags, MARTEN_SHEET } from './artManifest';
import { setSpriteWorldScale } from './spriteFrameHelper';
import { FX_KEYS } from '../assets/AssetRegistry';
import type { Direction8 } from '../config/gameConfig';
import type { MartenCoopMapConfig } from '../config/worldData';
import type {
  BrokenEggState,
  CoopRaider,
  HenAnimClip,
  MartenAnimClip,
  MartenCoopRenderState
} from '../systems/MartenChickenCoopEvent';

interface HenVisual {
  sprite: Phaser.GameObjects.Sprite | null;
  fallback: Phaser.GameObjects.Graphics | null;
  shadow: Phaser.GameObjects.Ellipse;
  activeClip: string;
  lastFeatherCounter: number;
}

/**
 * Pure presentation layer for Wildlife Story Event 001 (MartenChickenCoopEvent).
 * Decoupled completely from simulation state transitions:
 * - Renders pixel-art Chicken Coop with dynamic open/closed wooden hatch & interior rustle
 * - Renders real `marten` and `hen` Aseprite sheets (with graceful fallbacks)
 * - Renders all 5 egg visual states (intact carried, falling arc, crack burst, broken egg, empty shells)
 * - Renders sniff highlight rings/beacon for `brokenChickenEgg`
 */
export class MartenChickenCoopRenderer {
  private readonly scene: Phaser.Scene;
  private readonly map: MartenCoopMapConfig;

  private readonly coopGraphics: Phaser.GameObjects.Graphics;
  private readonly coopDoorGraphics: Phaser.GameObjects.Graphics;
  private readonly martenShadow: Phaser.GameObjects.Ellipse;
  private readonly martenSprite: Phaser.GameObjects.Sprite | null;
  private readonly martenFallback: Phaser.GameObjects.Graphics | null;
  private readonly henVisuals: HenVisual[] = [];

  private readonly eggGraphics: Phaser.GameObjects.Graphics;
  private readonly eggScentGlow: Phaser.GameObjects.Image;
  private readonly eggScentWisps: Phaser.GameObjects.Graphics;

  private martenActiveClip = '';
  private lastCoopClosed: boolean | null = null;
  private lastEggState: BrokenEggState = 'none';
  private pulseTime = 0;

  constructor(scene: Phaser.Scene, map: MartenCoopMapConfig, private readonly raider: CoopRaider = 'marten') {
    this.scene = scene;
    this.map = map;

    // 1. Static backyard wooden chicken coop + fenced run
    this.coopGraphics = scene.add.graphics().setDepth(map.coopPosition.y - 2);
    this.coopDoorGraphics = scene.add.graphics().setDepth(map.coopPosition.y + 1);
    // Include the roof and the chicken run just south of the coop.
    boundDrawing(this.coopGraphics, map.coopCollider, 80);
    boundDrawing(this.coopDoorGraphics, map.coopCollider, 48);
    this.drawCoopStructure();

    // 2. The raider: stone marten (Martes foina) or red fox (Vulpes vulpes), real Aseprite sheets
    const start = map.waypoints.martenEntryPoint;
    const sheet = raider === 'fox' ? FOX_SHEET : MARTEN_SHEET;
    this.martenShadow = scene.add
      .ellipse(start.x, start.y + 4, raider === 'fox' ? 42 : 30, raider === 'fox' ? 12 : 10, 0x0c1416, 0.38)
      .setVisible(false);

    if (scene.textures.exists(sheet.key)) {
      this.martenSprite = scene.add.sprite(start.x, start.y, sheet.key);
      this.martenSprite.setOrigin(
        sheet.anchor.x / sheet.frame.width,
        sheet.anchor.y / sheet.frame.height
      );
      setSpriteWorldScale(this.martenSprite);
      this.martenSprite.anims.createFromAseprite(sheet.key);
      for (const tag of loopingAsepriteTags(sheet)) {
        const anim = this.martenSprite.anims.get(tag);
        if (anim) anim.repeat = -1;
      }
      this.martenSprite.setVisible(false);
      this.martenFallback = null;
    } else {
      this.martenSprite = null;
      this.martenFallback = scene.add.graphics().setVisible(false);
    }

    // 3. Backyard hens using real `hen` Aseprite sheet (2× resolution auto-scaled via setSpriteWorldScale)
    for (const roost of map.henRoostPoints) {
      const shadow = scene.add.ellipse(roost.x, roost.y + 3, 20, 7, 0x0c1416, 0.34);
      let sprite: Phaser.GameObjects.Sprite | null = null;
      let fallback: Phaser.GameObjects.Graphics | null = null;

      if (scene.textures.exists(HEN_SHEET.key)) {
        sprite = scene.add.sprite(roost.x, roost.y, HEN_SHEET.key);
        sprite.setOrigin(
          HEN_SHEET.anchor.x / HEN_SHEET.frame.width,
          HEN_SHEET.anchor.y / HEN_SHEET.frame.height
        );
        setSpriteWorldScale(sprite);
        sprite.anims.createFromAseprite(HEN_SHEET.key);
        for (const tag of loopingAsepriteTags(HEN_SHEET)) {
          const anim = sprite.anims.get(tag);
          if (anim) anim.repeat = -1;
        }
      } else {
        fallback = scene.add.graphics();
      }

      this.henVisuals.push({
        sprite,
        fallback,
        shadow,
        activeClip: '',
        lastFeatherCounter: 0
      });
    }

    // 4. Egg renderer + soft golden scent glow & curling wisps
    this.eggGraphics = scene.add.graphics();
    this.eggScentGlow = scene.add
      .image(map.waypoints.eggDropPoint.x, map.waypoints.eggDropPoint.y, FX_KEYS.LIGHT_HALO_WARM)
      .setTint(0xffe084)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.24)
      .setAlpha(0.32)
      .setVisible(false);
    this.eggScentWisps = scene.add.graphics().setVisible(false);
  }

  public sync(state: MartenCoopRenderState, deltaSeconds: number, eggSniffHighlighted: boolean): void {
    const dt = Math.min(0.05, Math.max(0, deltaSeconds));
    this.pulseTime += dt;

    // Coop hatch open/closed state + subtle shake when marten rummages inside
    if (this.lastCoopClosed !== state.coopClosed || state.coopInteriorRustle > 0) {
      this.lastCoopClosed = state.coopClosed;
      this.drawCoopDoor(state.coopClosed, state.coopInteriorRustle);
    }

    // Stone marten visual
    const m = state.marten;
    if (m.visible && m.alpha > 0.02) {
      const mx = Math.round(m.x);
      const my = Math.round(m.y);
      const drawY = Math.round(my - m.climbLiftPx);
      this.martenShadow
        .setPosition(mx, my + 4)
        .setScale(Math.max(0.4, 1 - m.climbLiftPx * 0.01))
        .setAlpha(0.38 * m.alpha)
        .setDepth(my - 2)
        .setVisible(true);

      if (this.martenSprite) {
        this.martenSprite
          .setPosition(mx, drawY)
          .setAlpha(m.alpha)
          .setDepth(my + (m.climbLiftPx > 8 ? 35 : 0))
          .setVisible(true);
        this.playMartenClip(m.anim, m.facing);
      } else if (this.martenFallback) {
        const fox = this.raider === 'fox';
        this.martenFallback.clear().setVisible(true).setDepth(my);
        this.martenFallback.fillStyle(fox ? 0xc0602a : 0x5c4334, m.alpha).fillEllipse(mx, drawY - 8, fox ? 38 : 28, 13);
        this.martenFallback.fillStyle(0xeee5d2, m.alpha).fillCircle(mx + (fox ? 13 : 8), drawY - 10, 4);
      }
    } else {
      this.martenShadow.setVisible(false);
      this.martenSprite?.setVisible(false);
      this.martenFallback?.setVisible(false);
    }

    // Hens visuals & feather puffs during alarm!
    for (let i = 0; i < state.hens.length; i++) {
      const h = state.hens[i]!;
      const vis = this.henVisuals[i];
      if (!vis) continue;

      const hx = Math.round(h.x);
      const hy = Math.round(h.y);
      const drawY = Math.round(hy - h.flapOffsetPx);

      vis.shadow
        .setPosition(hx, hy + 3)
        .setScale(Math.max(0.65, 1 - h.flapOffsetPx * 0.03))
        .setDepth(hy - 2);

      if (vis.sprite) {
        vis.sprite.setPosition(hx, drawY).setDepth(hy);
        this.playHenClip(vis, h.anim, h.facing);
      } else if (vis.fallback) {
        vis.fallback.clear().setDepth(hy);
        vis.fallback.fillStyle(0xc98c4e, 1).fillEllipse(hx, drawY - 7, 16, 11);
        vis.fallback.fillStyle(0xd9483b, 1).fillCircle(hx + 4, drawY - 13, 2.5);
      }

      if (h.featherBurstCounter > vis.lastFeatherCounter) {
        vis.lastFeatherCounter = h.featherBurstCounter;
        this.emitFeatherPuff(hx, drawY - 10);
      }
    }

    // Egg visual states + crack burst transition
    const egg = state.egg;
    if (this.lastEggState !== 'cracking' && (egg.state === 'cracking' || (this.lastEggState === 'falling' && egg.state === 'available'))) {
      this.emitEggCrackBurst(egg.x, egg.y);
    }
    if (this.lastEggState === 'available' && egg.state === 'consumed') {
      this.emitEggEatBurst(egg.x, egg.y);
    }
    this.lastEggState = egg.state;

    this.drawEgg(state, eggSniffHighlighted);
  }

  private drawCoopStructure(): void {
    const g = this.coopGraphics;
    const c = this.map.coopCollider;
    const run = this.map.coopRunBounds;
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    const w = Math.round(c.width);
    const h = Math.round(c.height);

    // Subtle straw scatter in front of the coop run
    g.fillStyle(0x9a824a, 0.34);
    g.fillEllipse(run.x + run.width / 2, run.y + run.height / 2, run.width - 8, run.height - 6);
    g.fillStyle(0xc5a962, 0.45);
    for (let i = 0; i < 16; i++) {
      const sx = run.x + 10 + ((i * 23) % Math.max(12, run.width - 20));
      const sy = run.y + 6 + ((i * 17) % Math.max(10, run.height - 12));
      g.fillRect(sx, sy, 4, 1);
    }

    // Low wooden chicken-run corner stakes (open south side so hens & marten read cleanly!)
    g.fillStyle(0x523926, 1);
    g.fillRect(run.x, run.y + 2, 3, 18);
    g.fillRect(run.x + run.width - 3, run.y + 2, 3, 18);
    g.lineStyle(1, 0x8ea38e, 0.42);
    g.lineBetween(run.x + 2, run.y + 8, run.x + 2, run.y + 18);
    g.lineBetween(run.x + run.width - 2, run.y + 8, run.x + run.width - 2, run.y + 18);

    // Contact shadow under the coop house
    g.fillStyle(0x0d1715, 0.52);
    g.fillRoundedRect(x - 4, y + 6, w + 10, h + 4, 4);

    // Timber coop body (3/4 view with warm weathered wood planks)
    g.fillStyle(0x593d28, 1);
    g.fillRect(x, y - 14, w, h + 14);
    g.fillStyle(0x7c5739, 1);
    g.fillRect(x + 2, y - 12, w - 4, h + 10);

    // Horizontal wood-board grooves
    g.fillStyle(0x4a311f, 0.72);
    for (let py = y - 6; py < y + h - 4; py += 7) {
      g.fillRect(x + 2, py, w - 4, 1);
    }

    // Corner timber trim posts
    g.fillStyle(0x462e1d, 1);
    g.fillRect(x, y - 14, 5, h + 14);
    g.fillRect(x + w - 5, y - 14, 5, h + 14);

    // Small screened ventilation window on right side
    g.fillStyle(0x2a1d14, 1);
    g.fillRect(x + w - 26, y + 8, 15, 11);
    g.fillStyle(0x635847, 0.7);
    g.fillRect(x + w - 24, y + 10, 11, 7);
    g.lineStyle(1, 0x3b2c1e, 0.9);
    g.lineBetween(x + w - 19, y + 10, x + w - 19, y + 17);

    // Wooden ramp leading down from the south hatch
    const hatchX = Math.round(x + w * 0.42);
    g.fillStyle(0x8c6844, 1);
    g.fillRect(hatchX - 2, y + h - 2, 22, 12);
    g.fillStyle(0x5c4028, 1);
    g.fillRect(hatchX - 1, y + h + 1, 20, 2);
    g.fillRect(hatchX - 1, y + h + 5, 20, 2);

    // Sloped dark-terracotta / slate shingled roof overhanging slightly
    g.fillStyle(0x3a2c29, 1);
    g.fillRect(x - 5, y - 26, w + 10, 20);
    g.fillStyle(0x5d4339, 1);
    g.fillRect(x - 3, y - 24, w + 6, 15);
    // Roof ridge highlight & shingle rows
    g.fillStyle(0x856455, 0.9);
    g.fillRect(x - 3, y - 24, w + 6, 2);
    g.fillStyle(0x443029, 0.75);
    for (let ry = y - 18; ry < y - 8; ry += 5) {
      g.fillRect(x - 3, ry, w + 6, 1);
    }
  }

  private drawCoopDoor(closed: boolean, interiorRustle: number): void {
    const g = this.coopDoorGraphics;
    g.clear();
    const c = this.map.coopCollider;
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    const w = Math.round(c.width);
    const h = Math.round(c.height);
    const hatchX = Math.round(x + w * 0.42);
    const hatchY = Math.round(y + h - 22);
    const hatchW = 18;
    const hatchH = 20;

    // Frame around coop hatch
    g.fillStyle(0x3f291b, 1);
    g.fillRect(hatchX - 2, hatchY - 2, hatchW + 4, hatchH + 2);

    if (closed) {
      // Firmly shut wooden hatch + iron latch (morning consequence!)
      g.fillStyle(0x8e6945, 1);
      g.fillRect(hatchX, hatchY, hatchW, hatchH);
      g.fillStyle(0x63462c, 1);
      g.fillRect(hatchX + 5, hatchY, 1, hatchH);
      g.fillRect(hatchX + 11, hatchY, 1, hatchH);
      // Crossbar & iron bolt
      g.fillStyle(0x523923, 1);
      g.fillRect(hatchX + 1, hatchY + 7, hatchW - 2, 4);
      g.fillStyle(0xb6c2c8, 1);
      g.fillRect(hatchX + hatchW - 5, hatchY + 8, 4, 2);
    } else {
      // Unclosed coop: dark inviting interior + hinged wooden flap swung open to the left!
      g.fillStyle(0x16110e, 1);
      g.fillRect(hatchX, hatchY, hatchW, hatchH);
      // Warm straw glimpse at doorway threshold
      g.fillStyle(0x8c713c, 0.75);
      g.fillRect(hatchX + 2, hatchY + hatchH - 4, hatchW - 4, 4);

      // Swung-open wooden door hinged on the left
      const jitter = interiorRustle > 0 ? Math.sin(this.pulseTime * 28) * 1.4 * interiorRustle : 0;
      g.fillStyle(0x86613e, 1);
      g.fillRect(Math.round(hatchX - 11 + jitter), hatchY + 1, 9, hatchH - 2);
      g.fillStyle(0x553b25, 1);
      g.fillRect(Math.round(hatchX - 10 + jitter), hatchY + 8, 7, 2);

      // Subtle animated disturbance lines if marten is inside
      if (interiorRustle > 0.25) {
        const a = (0.35 + 0.35 * Math.sin(this.pulseTime * 18)) * interiorRustle;
        g.lineStyle(1.5, 0xf2df9b, a);
        g.lineBetween(hatchX + 4, hatchY + 4, hatchX + 8, hatchY + 1);
        g.lineBetween(hatchX + 12, hatchY + 5, hatchX + 15, hatchY + 2);
      }
    }
  }

  private drawEgg(state: MartenCoopRenderState, sniffHighlighted: boolean): void {
    const g = this.eggGraphics;
    g.clear();
    const egg = state.egg;
    const ex = Math.round(egg.x);
    const ey = Math.round(egg.y);

    if (egg.state === 'none') {
      this.eggScentGlow.setVisible(false);
      this.eggScentWisps.clear().setVisible(false);
      return;
    }

    if (egg.state === 'carried') {
      // Intact warm white/cream chicken egg held in marten's mouth!
      g.setDepth(Math.round(state.marten.y) + 3);
      g.fillStyle(0x201a16, 0.45);
      g.fillEllipse(ex, ey + 1, 10, 8);
      g.fillStyle(0xf6eed6, 1);
      g.fillEllipse(ex, ey, 8, 6);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(ex - 1, ey - 1, 1.5);
      this.eggScentGlow.setVisible(false);
      this.eggScentWisps.clear().setVisible(false);
      return;
    }

    if (egg.state === 'falling') {
      g.setDepth(ey + 6);
      // Ground shadow
      const shadowScale = Math.max(0.45, 1 - egg.heightPx / 32);
      g.fillStyle(0x0c1416, 0.36);
      g.fillEllipse(ex, ey + 2, 10 * shadowScale, 5 * shadowScale);
      // Falling intact egg
      const drawY = Math.round(ey - egg.heightPx);
      g.fillStyle(0xf6eed6, 1);
      g.fillEllipse(ex, drawY, 8, 6);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(ex - 1, drawY - 1, 1.5);
      this.eggScentGlow.setVisible(false);
      this.eggScentWisps.clear().setVisible(false);
      return;
    }

    if (egg.state === 'cracking' || egg.state === 'available') {
      const spread = egg.state === 'cracking' ? 0.5 + egg.crackProgress * 0.5 : 1;
      g.setDepth(ey - 1);

      // Soft ground shadow
      g.fillStyle(0x0e1915, 0.38);
      g.fillEllipse(ex, ey + 3, 24 * spread, 12 * spread);

      // Translucent shiny egg-white (albumen) puddle
      g.fillStyle(0xe8e5cf, 0.52);
      g.fillEllipse(ex + 1, ey + 1, 20 * spread, 10 * spread);

      // Rich golden egg yolk (vivid high-value opportunistic food signal!)
      g.fillStyle(0xe69f24, 0.96);
      g.fillEllipse(ex + 1, ey, 10 * spread, 7 * spread);
      g.fillStyle(0xffcb45, 1);
      g.fillEllipse(ex, ey - 1, 7 * spread, 5 * spread);
      g.fillStyle(0xfff5c2, 0.95);
      g.fillCircle(ex - 1.5, ey - 2, 1.6);

      // Left & right cracked eggshell halves
      g.fillStyle(0xede2c5, 1);
      g.fillCircle(ex - 7 * spread, ey - 1, 4.5);
      g.fillStyle(0xcabca0, 1);
      g.fillCircle(ex - 6 * spread, ey - 1, 2.5);
      g.fillStyle(0xf4ead0, 1);
      g.fillTriangle(ex + 5 * spread, ey + 2, ex + 11 * spread, ey - 1, ex + 8 * spread, ey + 5);
      // Tiny shell fragments
      g.fillStyle(0xf6eed9, 0.92);
      g.fillRect(ex - 3, ey + 5, 2, 2);
      g.fillRect(ex + 6, ey - 4, 2, 2);

      // Soft scent highlight when hedgehog sniffs!
      const showScent = egg.state === 'available' && sniffHighlighted;
      this.eggScentGlow.setVisible(showScent);
      this.eggScentWisps.clear().setVisible(showScent);
      if (showScent) {
        const breath = 0.5 + 0.5 * Math.sin(this.pulseTime * 2.8);
        this.eggScentGlow
          .setPosition(ex, ey - 1)
          .setDepth(2094)
          .setScale(0.25 + breath * 0.06)
          .setAlpha(0.34 + breath * 0.2);
        this.eggScentWisps.setDepth(2102);
        for (let i = 0; i < 3; i++) {
          const phase = ((this.pulseTime * 0.95 + i * 0.33) % 1 + 1) % 1;
          const alpha = phase < 0.2 ? phase / 0.2 : Math.max(0, 1 - (phase - 0.2) / 0.8);
          if (alpha <= 0.05) continue;
          const sway = Math.sin(phase * Math.PI * 2 + i * 2.1) * 3.8 + (i - 1) * 3;
          const wx = Math.round(ex + sway);
          const wy = Math.round(ey - 6 - phase * 16);
          const size = phase < 0.65 ? 2 : 1;
          this.eggScentWisps.fillStyle(0x122421, alpha * 0.65);
          this.eggScentWisps.fillRect(wx, wy + 1, size, size);
          this.eggScentWisps.fillStyle(i === 1 ? 0xfff5cc : 0xffd26a, alpha * 0.94);
          this.eggScentWisps.fillRect(wx, wy, size, size);
        }
      }
      return;
    }

    // Consumed or decayed: empty cracked eggshell remnants remain visibly on the grass!
    g.setDepth(ey - 2);
    const alpha = egg.state === 'consumed' ? 0.88 : 0.48;
    g.fillStyle(0x0e1915, 0.24 * alpha);
    g.fillEllipse(ex, ey + 2, 18, 8);
    g.fillStyle(0xdcd1b6, alpha);
    g.fillCircle(ex - 6, ey, 3.5);
    g.fillStyle(0x9e9278, alpha);
    g.fillCircle(ex - 5, ey, 2);
    g.fillStyle(0xe8dec3, alpha);
    g.fillTriangle(ex + 4, ey + 2, ex + 10, ey - 1, ex + 7, ey + 4);
    g.fillRect(ex - 1, ey + 3, 2, 1.5);
    g.fillRect(ex + 2, ey - 3, 2, 1.5);

    this.eggScentGlow.setVisible(false);
    this.eggScentWisps.clear().setVisible(false);
  }

  private playMartenClip(clip: MartenAnimClip, dir: Direction8): void {
    if (!this.martenSprite) return;
    // The fox sneaks crouched (approach), and has no climbing jump: it keeps running.
    const foxClips: Record<MartenAnimClip, string> = {
      idle: 'fox_idle', walk: 'fox_approach', run: 'fox_run', jump: 'fox_run', lie: 'fox_lie', rest: 'fox_rest'
    };
    const key = `${this.raider === 'fox' ? foxClips[clip] : clip}_${dir}`;
    if (key === this.martenActiveClip) return;
    if (this.martenSprite.anims.exists(key)) {
      this.martenActiveClip = key;
      this.martenSprite.anims.play(key, true);
    }
  }

  private playHenClip(vis: HenVisual, clip: HenAnimClip, dir: Direction8): void {
    if (!vis.sprite) return;
    const key = `${clip}_${dir}`;
    if (key === vis.activeClip) return;
    if (vis.sprite.anims.exists(key)) {
      vis.activeClip = key;
      vis.sprite.anims.play(key, true);
    }
  }

  private emitFeatherPuff(x: number, y: number): void {
    if (!this.scene.textures.exists(FX_KEYS.PARTICLE_SOFT)) return;
    const p = this.scene.add.particles(x, y, FX_KEYS.PARTICLE_SOFT, {
      speedX: { min: -24, max: 24 },
      speedY: { min: -34, max: -10 },
      gravityY: 28,
      lifespan: 650,
      scale: { start: 0.5, end: 0.15 },
      alpha: { start: 0.9, end: 0 },
      tint: [0xf7eed6, 0xd8a86a, 0xead5aa],
      emitting: false
    });
    p.setDepth(y + 24);
    p.explode(5);
    this.scene.time.delayedCall(720, () => p.destroy());
  }

  private emitEggCrackBurst(x: number, y: number): void {
    if (!this.scene.textures.exists(FX_KEYS.PARTICLE_SPARK)) return;
    const p = this.scene.add.particles(x, y - 2, FX_KEYS.PARTICLE_SPARK, {
      speed: { min: 18, max: 52 },
      angle: { min: 190, max: 350 },
      gravityY: 95,
      lifespan: 420,
      scale: { start: 0.75, end: 0.1 },
      alpha: { start: 0.95, end: 0 },
      tint: [0xffcc42, 0xf8eed6, 0xfff5c0],
      emitting: false
    });
    p.setDepth(y + 20);
    p.explode(10);
    this.scene.time.delayedCall(500, () => p.destroy());
  }

  private emitEggEatBurst(x: number, y: number): void {
    if (!this.scene.textures.exists(FX_KEYS.PARTICLE_SPARK)) return;
    const p = this.scene.add.particles(x, y - 2, FX_KEYS.PARTICLE_SPARK, {
      speed: { min: 14, max: 44 },
      lifespan: 450,
      scale: { start: 0.85, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [0xffe066, 0xcdf592],
      emitting: false
    });
    p.setDepth(2050);
    p.explode(12);
    this.scene.time.delayedCall(520, () => p.destroy());
  }

  public destroy(): void {
    this.coopGraphics.destroy();
    this.coopDoorGraphics.destroy();
    this.martenShadow.destroy();
    this.martenSprite?.destroy();
    this.martenFallback?.destroy();
    for (const h of this.henVisuals) {
      h.sprite?.destroy();
      h.fallback?.destroy();
      h.shadow.destroy();
    }
    this.eggGraphics.destroy();
    this.eggScentGlow.destroy();
    this.eggScentWisps.destroy();
  }
}
