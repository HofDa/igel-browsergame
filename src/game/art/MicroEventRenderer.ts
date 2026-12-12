import { GrassSnakeArt } from './GrassSnakeArt';
import { SlowWormArt } from './SlowWormArt';
import * as Phaser from 'phaser';
import {
  BADGER_SHEET,
  BLACK_ANT_SHEET,
  BOMBARDIER_SHEET,
  BURYING_BEETLE_SHEET,
  COMMON_TOAD_SHEET,
  DUNG_BEETLE_SHEET,
  LADYBIRD_SHEET,
  MILLIPEDE_SHEET,
  BAT_SHEET,
  BLACKBIRD_SHEET,
  CATERPILLAR_SHEET,
  CAT_SHEET,
  DORMOUSE_SHEET,
  EARTHWORM_SHEET,
  EARWIG_SHEET,
  FOX_SHEET,
  GARDEN_SPIDER_SHEET,
  GROUND_BEETLE_SOFT_SHEET,
  HEDGEHOG_OPT_SHEET,
  HEN_SHEET,
  LIZARD_SHEET,
  loopingAsepriteTags,
  MARTEN_SHEET,
  MOTH_SHEET,
  OWL_SHEET,
  SPARROW_SHEET,
  type SpriteSheetSpec,
  WOOD_MOUSE_SHEET,
  WOODLOUSE_SHEET
} from './artManifest';
import { SCENERY_SPRITES } from './scenerySprites';
import { setSpriteWorldScale } from './spriteFrameHelper';
import type { FallenAppleObject, MicroActorVisual } from '../systems/WildlifeMicroEvents';
import type { RainPuddle } from '../systems/RainPuddles';

interface LiveSpriteHandle {
  sprite: Phaser.GameObjects.Sprite | null;
  shadow: Phaser.GameObjects.Ellipse;
  kind: MicroActorVisual['kind'];
  activeClip: string;
}

function sheetForVisualKind(kind: MicroActorVisual['kind']): SpriteSheetSpec | null {
  switch (kind) {
    case 'dormouse':
      return DORMOUSE_SHEET;
    case 'wood_mouse':
      return WOOD_MOUSE_SHEET;
    case 'garden_spider':
      return GARDEN_SPIDER_SHEET;
    case 'marten':
      return MARTEN_SHEET;
    case 'cat':
      return CAT_SHEET;
    case 'badger':
      return BADGER_SHEET;
    case 'owl':
      return OWL_SHEET;
    case 'hedgehog_npc':
      return HEDGEHOG_OPT_SHEET;
    case 'moth':
      return MOTH_SHEET;
    case 'hen':
      return HEN_SHEET;
    case 'earwig':
      return EARWIG_SHEET;
    case 'bonus_beetle':
      return GROUND_BEETLE_SOFT_SHEET;
    case 'blackbird':
      return BLACKBIRD_SHEET;
    case 'sparrow':
      return SPARROW_SHEET;
    case 'caterpillar':
      return CATERPILLAR_SHEET;
    case 'lizard':
      return LIZARD_SHEET;
    case 'fox':
      return FOX_SHEET;
    case 'bat':
      return BAT_SHEET;
    case 'toad':
      return COMMON_TOAD_SHEET;
    case 'bombardier_beetle':
      return BOMBARDIER_SHEET;
    case 'ladybird':
      return LADYBIRD_SHEET;
    case 'black_ant':
      return BLACK_ANT_SHEET;
    case 'dung_beetle':
      return DUNG_BEETLE_SHEET;
    case 'burying_beetle':
      return BURYING_BEETLE_SHEET;
    case 'millipede':
      return MILLIPEDE_SHEET;
    case 'woodlouse':
      return WOODLOUSE_SHEET;
    case 'earthworm':
      return EARTHWORM_SHEET;
    default:
      return null;
  }
}

/**
 * Smartphone-friendly presentation layer for Wildlife Micro Events.
 * - Lazily spawns & immediately releases sprites for active micro visuals (zero idle overhead)
 * - Uses existing Aseprite sheets (`wood_mouse`, `dormouse`, `garden_spider`, `marten`, `moth`, `hen`, `ground_beetle_v9`)
 * - Caches persistent fallen apples onto a single Graphics layer (redrawn only on change)
 */
export class MicroEventRenderer {
  private readonly scene: Phaser.Scene;
  private readonly liveSprites = new Map<string, LiveSpriteHandle>();
  /** Scenery images that belong to a running event: the spider's web and its silk parcel. */
  private readonly liveImages = new Map<string, Phaser.GameObjects.Image>();
  /** Terracotta pot (ME-062): its own depth-sorted Graphics plus the geranium growing in it. */
  private readonly livePots = new Map<string, { body: Phaser.GameObjects.Graphics; plant: Phaser.GameObjects.Image | null }>();
  private grassSnake?: GrassSnakeArt;
  private slowWorm?: SlowWormArt;
  private readonly fxGraphics: Phaser.GameObjects.Graphics;
  /** Additive light above the night grade (like the world's lamp halos): lamp glow and lightning. */
  private readonly lightGraphics: Phaser.GameObjects.Graphics;
  private readonly appleGraphics: Phaser.GameObjects.Graphics;
  /** Rain puddles lie flat on the ground, under apples and every animal. */
  private readonly puddleGraphics: Phaser.GameObjects.Graphics;
  private puddleTime = 0;
  private renderedAppleCount = -1;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.fxGraphics = scene.add.graphics().setDepth(2040);
    this.lightGraphics = scene.add.graphics().setDepth(3010).setBlendMode(Phaser.BlendModes.ADD);
    this.appleGraphics = scene.add.graphics().setDepth(40);
    this.puddleGraphics = scene.add.graphics().setDepth(38);
  }

  /** A puddle of rainwater; `fill` 0..1 grows it, raindrop rings keep it alive while it rains. */
  private drawPuddle(x: number, y: number, fill: number, raining: boolean): void {
    const g = this.puddleGraphics;
    const k = Math.sqrt(Math.max(0, Math.min(1, fill)));
    if (k <= 0.02) return;
    const rx = Math.round(x);
    const ry = Math.round(y);
    const w = 34 * k;
    const h = 14 * k;
    g.fillStyle(0x2a2418, 0.45);
    g.fillEllipse(rx, ry + 1, w + 6, h + 4);
    g.fillStyle(0x1d3340, 0.85);
    g.fillEllipse(rx, ry, w, h);
    g.fillStyle(0x8fb6c6, 0.28);
    g.fillEllipse(rx - w * 0.18, ry - h * 0.18, w * 0.35, h * 0.28);
    if (raining || fill < 1) {
      const t = this.puddleTime;
      for (let i = 0; i < 2; i++) {
        const phase = (t * 0.8 + i * 0.5 + (rx % 7) * 0.13) % 1;
        const ox = ((i * 37 + Math.floor(t * 0.8 + i * 0.5) * 13) % 11) - 5;
        g.lineStyle(1, 0xb8d8e6, 0.5 * (1 - phase));
        g.strokeEllipse(rx + ox * k, ry + (i ? 1 : -1) * h * 0.15, 2 + phase * 8 * k, 1 + phase * 3 * k);
      }
    }
  }

  public sync(
    visuals: readonly MicroActorVisual[],
    fallenApples: readonly FallenAppleObject[],
    puddles: readonly RainPuddle[] = []
  ): void {
    // 1. Redraw persistent fallen apples ONLY when the list changes (zero per-frame cost!)
    if (fallenApples.length !== this.renderedAppleCount) {
      this.renderedAppleCount = fallenApples.length;
      this.redrawFallenApples(fallenApples);
    }

    // 2. Rain puddles that exist tonight (ME-050); at most a couple, redrawn for the falling drops
    this.puddleGraphics.clear();
    this.puddleTime = this.scene.time.now / 1000;
    for (const p of puddles) this.drawPuddle(p.x, p.y, p.drunk ? 0.8 : 1, true);

    // 3. Sync active transient micro visuals
    this.grassSnake?.sync();
    this.slowWorm?.sync();
    this.fxGraphics.clear();
    this.lightGraphics.clear();
    const seenIds = new Set<string>();

    for (const v of visuals) {
      seenIds.add(v.id);
      const sheet = sheetForVisualKind(v.kind);

      if (v.kind === 'grass_snake') {
        (this.grassSnake ??= new GrassSnakeArt(this.scene)).sync(v);
      } else if (v.kind === 'slow_worm') {
        (this.slowWorm ??= new SlowWormArt(this.scene)).sync(v);
      } else if (v.kind === 'rain_puddle') {
        // A puddle still filling (ME-050): drawn on the ground layer, below everything that walks
        this.drawPuddle(v.x, v.y, Number(v.extra?.fill ?? 1), false);
      } else if (v.kind === 'spider_web' || v.kind === 'silk_parcel') {
        this.syncImage(v);
      } else if (v.kind === 'flower_pot') {
        this.syncPot(v);
      } else if (v.kind === 'prop') {
        this.syncProp(v);
        if (v.extra?.headlight) {
          const y = v.y - 40;
          for (let i = 0; i < 5; i++) {
            const width = 17 + 4 * i;
            this.lightGraphics.fillStyle(0xffedb5, 0.065)
              .fillTriangle(v.x, y, v.x - width, y - 58 - i * 7, v.x + width, y - 58 - i * 7);
          }
          this.lightGraphics.fillStyle(0xffefb8, 0.65).fillCircle(v.x, y, 4);
        }
      } else if (v.kind === 'wet_patch') {
        this.syncWetPatch(v);
      } else if (sheet) {
        let handle = this.liveSprites.get(v.id);
        if (!handle) {
          handle = this.createHandle(v, sheet);
          this.liveSprites.set(v.id, handle);
        }
        this.updateHandle(handle, v);
      } else {
        this.drawSimpleFxVisual(v);
      }
    }

    // 3. Cleanly destroy finished transient sprites
    for (const [id, handle] of Array.from(this.liveSprites.entries())) {
      if (!seenIds.has(id)) {
        handle.sprite?.destroy();
        handle.shadow.destroy();
        this.liveSprites.delete(id);
      }
    }
    for (const [id, image] of Array.from(this.liveImages.entries())) {
      if (!seenIds.has(id)) {
        image.destroy();
        this.liveImages.delete(id);
      }
    }
    for (const [id, pot] of Array.from(this.livePots.entries())) {
      if (!seenIds.has(id)) {
        pot.body.destroy();
        pot.plant?.destroy();
        this.livePots.delete(id);
      }
    }
  }

  /** A scenery image that belongs to an event (dung, a carcass, a flower pot): bottom-centre on its ground point. */
  private syncProp(v: MicroActorVisual): void {
    const key = String(v.extra?.key ?? '');
    if (!key || !this.scene.textures.exists(key)) return;
    let image = this.liveImages.get(v.id);
    if (!image) {
      image = this.scene.add.image(v.x, v.y, key).setOrigin(0.5, 1);
      this.liveImages.set(v.id, image);
    } else if (image.texture.key !== key) {
      image.setTexture(key);
    }
    const ry = Math.round(v.y);
    image
      .setPosition(Math.round(v.x), Math.round(ry - v.liftPx))
      .setAlpha(v.alpha)
      .setScale(v.scale ?? 1)
      .setAngle(Number(v.extra?.angle ?? 0))
      .setDepth(ry + Number(v.extra?.depthBias ?? 0));
  }

  /** Freshly watered soil (ME-057): a dark, glistening patch on the ground layer, under every actor. */
  private syncWetPatch(v: MicroActorVisual): void {
    let patch = this.livePots.get(v.id);
    if (!patch) {
      patch = { body: this.scene.add.graphics(), plant: null };
      this.livePots.set(v.id, patch);
    }
    const rx = Math.round(v.x);
    const ry = Math.round(v.y);
    const w = Number(v.extra?.rx ?? 20);
    const h = Number(v.extra?.ry ?? 10);
    const g = patch.body;
    g.clear().setDepth(6);
    g.fillStyle(0x16211c, 0.5 * v.alpha);
    g.fillEllipse(rx, ry, w * 2, h * 2);
    g.fillStyle(0x0f1814, 0.35 * v.alpha);
    g.fillEllipse(rx + 3, ry + 1, w * 1.3, h * 1.2);
    g.fillStyle(0xbfe0f0, 0.45 * v.alpha);
    for (let i = 0; i < 6; i++) {
      g.fillRect(rx - w + ((i * 37) % (w * 2)), ry - h * 0.6 + ((i * 13) % Math.max(1, h)), 1.5, 1);
    }
  }

  /** A terracotta pot with a geranium (tools/art/make_props.py); liftPx raises it while it is carried, `ring` marks where it stood. */
  private syncPot(v: MicroActorVisual): void {
    let pot = this.livePots.get(v.id);
    if (!pot) {
      const key = SCENERY_SPRITES.flowerPot;
      pot = {
        body: this.scene.add.graphics(),
        plant: this.scene.textures.exists(key) ? this.scene.add.image(v.x, v.y, key).setOrigin(0.5, 1) : null
      };
      this.livePots.set(v.id, pot);
    }
    const rx = Math.round(v.x);
    const ry = Math.round(v.y);
    const g = pot.body;
    g.clear().setDepth(ry - 1);
    if (v.extra?.ring) {
      // Damp, pale soil and a ring of grit where the pot stood all summer
      const ringX = Number(v.extra.ringX ?? rx);
      const ringY = Number(v.extra.ringY ?? ry);
      g.fillStyle(0x1e2a22, 0.55);
      g.fillEllipse(ringX, ringY, 17, 8);
      g.lineStyle(1, 0x8a6a4a, 0.5);
      g.strokeEllipse(ringX, ringY, 17, 8);
    }
    g.fillStyle(0x0c1416, 0.34 * Math.max(0.4, 1 - v.liftPx * 0.05));
    g.fillEllipse(rx, ry + 1, 15, 5);
    if (pot.plant) {
      pot.plant.setPosition(rx, ry + 1 - Math.round(v.liftPx)).setScale(0.8).setAlpha(v.alpha).setDepth(ry);
      return;
    }
    // Fallback if the prop image is missing: a plain drawn pot
    const top = ry - 13 - Math.round(v.liftPx);
    g.fillStyle(0xa94f2a, v.alpha);
    g.fillRect(rx - 6, top + 2, 12, 11);
    g.fillStyle(0xc8693c, v.alpha);
    g.fillRect(rx - 8, top, 16, 3);
  }


  /** Web hangs upright in front of the hedge: liftPx is the height of its centre above the ground point. */
  private syncImage(v: MicroActorVisual): void {
    const key =
      v.kind === 'silk_parcel'
        ? SCENERY_SPRITES.silkParcel
        : v.extra?.torn
          ? SCENERY_SPRITES.spiderWebTorn
          : SCENERY_SPRITES.spiderWeb;
    if (!this.scene.textures.exists(key)) return;
    let image = this.liveImages.get(v.id);
    if (!image) {
      image = this.scene.add.image(v.x, v.y, key);
      this.liveImages.set(v.id, image);
    } else if (image.texture.key !== key) {
      image.setTexture(key);
    }
    const ry = Math.round(v.y);
    const sway = Number(v.extra?.tremble ?? 0);
    image
      .setPosition(Math.round(v.x + sway), Math.round(ry - v.liftPx))
      .setAlpha(v.alpha)
      .setScale(v.scale ?? 1)
      .setDepth(ry + (v.kind === 'spider_web' ? 28 : Number(v.extra?.carried ? 29 : 31)));
  }

  private createHandle(v: MicroActorVisual, sheet: SpriteSheetSpec): LiveSpriteHandle {
    const shadowW =
      v.kind === 'moth' || v.kind === 'garden_spider' || v.kind === 'earwig' || v.kind === 'earthworm' || v.kind === 'black_ant' || v.kind === 'ladybird' || v.kind === 'caterpillar' || v.kind === 'sparrow' ? 7
        : v.kind === 'bonus_beetle' || v.kind === 'wood_mouse' || v.kind === 'lizard' || v.kind === 'bat' || v.kind === 'woodlouse' || v.kind === 'bombardier_beetle' || v.kind === 'dung_beetle' || v.kind === 'burying_beetle' || v.kind === 'millipede' ? 9
          : v.kind === 'toad' ? 15
          : v.kind === 'blackbird' ? 12
            : v.kind === 'fox' ? 28
          : v.kind === 'dormouse' ? 14
            : v.kind === 'cat' || v.kind === 'owl' ? 24
              : v.kind === 'hedgehog_npc' ? 16 * (v.scale ?? 1)
                : v.kind === 'badger' ? 32 : 26;
    const shadow = this.scene.add.ellipse(v.x, v.y + 3, shadowW, Math.max(4, Math.round(shadowW * 0.35)), 0x0c1416, 0.34);

    let sprite: Phaser.GameObjects.Sprite | null = null;
    if (this.scene.textures.exists(sheet.key)) {
      sprite = this.scene.add.sprite(v.x, v.y, sheet.key);
      sprite.setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
      setSpriteWorldScale(sprite, v.scale ?? 1);
      // A second hedgehog is told apart from the player by a slightly darker coat
      if (typeof v.extra?.tint === 'number') sprite.setTint(v.extra.tint);
      sprite.anims.createFromAseprite(sheet.key);
      // Fox and badger list their clips without `perDirection`, yet export one tag per direction:
      // loop both spellings so a walk never freezes on its last frame
      const looping = new Set(loopingAsepriteTags(sheet));
      for (const a of sheet.animations) {
        if (!a.loop) continue;
        for (const dir of ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se']) looping.add(`${a.name}_${dir}`);
      }
      for (const tag of looping) {
        const anim = sprite.anims.get(tag);
        if (anim) anim.repeat = -1;
      }
    }

    return {
      sprite,
      shadow,
      kind: v.kind,
      activeClip: ''
    };
  }

  private updateHandle(handle: LiveSpriteHandle, v: MicroActorVisual): void {
    const rx = Math.round(v.x);
    const ry = Math.round(v.y);
    const drawY = Math.round(ry - v.liftPx);

    handle.shadow
      .setPosition(rx, ry + 3)
      // The eagle owl's broad shadow sliding over the lawn is the whole warning: keep it big
      .setScale(v.kind === 'owl' ? 1.3 : Math.max(0.35, 1 - v.liftPx * 0.012))
      // A spider in its web, a caterpillar on its thread or a bat high up casts no ground shadow worth drawing
      .setAlpha(v.kind === 'garden_spider' || v.kind === 'caterpillar' || v.kind === 'bat' ? 0 : 0.34 * v.alpha)
      .setDepth(ry - 2);

    if (v.kind === 'caterpillar' && typeof v.extra?.threadTop === 'number') {
      this.fxGraphics.lineStyle(1, 0xe8eef0, 0.55 * v.alpha);
      this.fxGraphics.lineBetween(rx, ry - Number(v.extra.threadTop), rx, drawY - 2);
    }

    if (handle.sprite) {
      handle.sprite
        .setPosition(rx, drawY)
        .setAlpha(v.alpha)
        .setDepth(
          (v.kind === 'owl' || v.kind === 'bat') && v.liftPx > 8 ? ry + 600
            : v.kind === 'moth' ? ry + 180
              : v.kind === 'lizard' ? ry + 30
                : ry + (v.liftPx > 8 ? 30 : 0)
        );

      const key = `${v.clip}_${v.facing}`;
      if (key !== handle.activeClip && handle.sprite.anims.exists(key)) {
        handle.activeClip = key;
        handle.sprite.anims.play(key, true);
      }

      // Subtle biological pincer-raise pulse for ME-019 earwig warning posture
      if (v.kind === 'earwig' && v.extra?.warningPosture) {
        const pulse = Number(v.extra.pulse ?? 0);
        handle.sprite.setAngle(Math.sin(pulse) * 9);
      } else if (v.kind === 'garden_spider' || typeof v.extra?.angle === 'number') {
        // The spider is drawn head down (ME-009); the caterpillar hangs on its thread
        handle.sprite.setAngle(Number(v.extra?.angle ?? 0));
      } else if (handle.sprite.angle !== 0) {
        handle.sprite.setAngle(0);
      }
    } else {
      // Crisp fallback if optional spritesheet is absent
      this.fxGraphics.fillStyle(0xb59c72, v.alpha);
      this.fxGraphics.fillCircle(rx, drawY - 4, 5);
    }
  }

  private drawSimpleFxVisual(v: MicroActorVisual): void {
    const rx = Math.round(v.x);
    const ry = Math.round(v.y);

    if (v.kind === 'balsam_seeds') {
      const t = Number(v.extra?.age);
      for (let i = 0; i < 12; i++) {
        const vx = (i % 2 ? 1 : -1) * (23 + (i * 13) % 46);
        const y = ry - 39 - (22 + i * 3) * t + 125 * t * t;
        if (y > ry) continue;
        this.fxGraphics.fillStyle(i % 3 ? 0x633f25 : 0xe7cd85).fillRect(Math.round(rx + vx * t), Math.round(y), 2, 2);
      }
      return;
    }
    if (v.kind === 'compost_bucket') {
      const t = Number(v.extra?.time);
      const tilt = Math.min(1, t / 1.1, (2.8 - t) / 0.9);
      const x = rx - 26 + 8 * tilt;
      const y = ry - 50 - 14 * (1 - tilt);
      const g = this.fxGraphics;
      const angle = tilt * 2;
      const point = (a: number, b: number) => new Phaser.Math.Vector2(
        x + a * Math.cos(angle) - b * Math.sin(angle),
        y + a * Math.sin(angle) + b * Math.cos(angle)
      );
      const left = point(-10, -8);
      const right = point(10, -8);
      g.fillStyle(0x567b68, Math.min(1, t * 4, (2.8 - t) * 4))
        .fillPoints([left, right, point(7, 10), point(-7, 10)], true);
      g.lineStyle(2, 0xc3ceaf, Math.min(1, t * 4, (2.8 - t) * 4)).lineBetween(left.x, left.y, right.x, right.y);
      for (let i = 0; i < 16; i++) {
        const age = t - 0.9 - i * 0.045;
        if (age < 0 || age > 0.55) continue;
        g.fillStyle([0xe5a344, 0x6f942f, 0x8c5635][i % 3]!)
          .fillRect(Math.round(x + 10 + age * (i % 5) * 8), Math.round(y + 75 * age * age), 4, 3);
      }
      return;
    }
    if (v.kind === 'falling_apple') {
      const drawY = Math.round(ry - v.liftPx);
      const shadowScale = Math.max(0.35, 1 - v.liftPx / 72);
      this.fxGraphics.fillStyle(0x0c1416, 0.35);
      this.fxGraphics.fillEllipse(rx, ry + 2, 10 * shadowScale, 5 * shadowScale);
      this.fxGraphics.fillStyle(0xc83e32, 1);
      this.fxGraphics.fillCircle(rx, drawY - 3, 4);
      this.fxGraphics.fillStyle(0xe89a56, 0.9);
      this.fxGraphics.fillCircle(rx - 1, drawY - 4, 1.5);
      this.fxGraphics.fillStyle(0x4b6e35, 1);
      this.fxGraphics.fillRect(rx, drawY - 8, 2, 2);
      return;
    }

    if (v.kind === 'defense_puff') {
      // The bombardier's boiling quinone burst: a pale yellow-white cloud with a sharp core that fades fast
      const age = Number(v.extra?.age ?? 0);
      const k = Math.min(1, age / 0.9);
      const drawY = Math.round(ry - v.liftPx);
      this.fxGraphics.fillStyle(0xf4ecc0, 0.55 * (1 - k) * v.alpha);
      this.fxGraphics.fillCircle(rx, drawY, 3 + k * 9);
      this.fxGraphics.fillStyle(0xffffff, 0.8 * (1 - k) * v.alpha);
      this.fxGraphics.fillCircle(rx, drawY, 1.5 + k * 2);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + age * 3;
        this.fxGraphics.fillStyle(0xe8d878, 0.7 * (1 - k) * v.alpha);
        this.fxGraphics.fillRect(Math.round(rx + Math.cos(a) * (4 + k * 10)), Math.round(drawY + Math.sin(a) * (3 + k * 6)), 1.5, 1.5);
      }
      return;
    }

    if (v.kind === 'acorn') {
      const drawY = Math.round(ry - v.liftPx);
      if (v.liftPx > 1) {
        this.fxGraphics.fillStyle(0x0c1416, 0.25 * v.alpha);
        this.fxGraphics.fillEllipse(rx, ry + 1, 4, 2);
      }
      this.fxGraphics.fillStyle(0x8a5a2b, v.alpha);
      this.fxGraphics.fillEllipse(rx, drawY - 1, 3.6, 4.6);
      this.fxGraphics.fillStyle(0xb57c3e, v.alpha);
      this.fxGraphics.fillRect(rx - 1, drawY - 2, 1, 2);
      this.fxGraphics.fillStyle(0x5c4426, v.alpha);
      this.fxGraphics.fillEllipse(rx, drawY - 3.5, 4.4, 2.2);
      return;
    }

    if (v.kind === 'water_spray') {
      // A soft arc of droplets from the hose (off to the house side) down onto the bed
      const fx = Number(v.extra?.fromX ?? rx);
      const fy = Number(v.extra?.fromY ?? ry - 80);
      const t = Number(v.extra?.t ?? 0);
      for (let i = 0; i < 24; i++) {
        const k = ((t * 1.6 + i / 24) % 1);
        const x = fx + (rx - fx) * k + Math.sin(i * 2.3) * 4 * k;
        const y = fy + (ry - fy) * k - Math.sin(k * Math.PI) * 26;
        this.fxGraphics.fillStyle(0xe2f4ff, 0.9 * v.alpha * (0.55 + k * 0.45));
        this.fxGraphics.fillRect(Math.round(x), Math.round(y), 2, 2.5);
      }
      return;
    }

    if (v.kind === 'leaf_bundle') {
      const drawY = Math.round(ry - v.liftPx);
      const n = Number(v.extra?.count ?? 3);
      const palette = [0xd9893a, 0xb8642c, 0xe6b04a];
      for (let i = 0; i < n; i++) {
        const lx = rx + (i - 1) * 4;
        const ly = drawY - (i % 2) * 3;
        this.fxGraphics.fillStyle(0x3a2412, v.alpha);
        this.fxGraphics.fillEllipse(lx, ly, 8, 5);
        this.fxGraphics.fillStyle(palette[i % 3]!, v.alpha);
        this.fxGraphics.fillEllipse(lx, ly, 6.5, 3.6);
      }
      return;
    }

    if (v.kind === 'toad_tongue') {
      // A quick pink flick from the toad's mouth toward its prey (k: 0 -> 1 -> 0)
      const k = Number(v.extra?.k ?? 0);
      const tx = rx + (Number(v.extra?.tx ?? rx) - rx) * k;
      const ty = ry + (Number(v.extra?.ty ?? ry) - ry) * k;
      this.fxGraphics.lineStyle(2, 0xe07a8a, 0.95 * v.alpha);
      this.fxGraphics.lineBetween(rx, ry, tx, ty);
      this.fxGraphics.fillStyle(0xf09aa6, v.alpha);
      this.fxGraphics.fillCircle(tx, ty, 1.8);
      return;
    }

    if (v.kind === 'dust_puff') {
      const s = v.scale ?? 1;
      const dy = ry - v.liftPx;
      this.fxGraphics.fillStyle(0xc9b382, 0.45 * v.alpha);
      this.fxGraphics.fillCircle(rx - 5 * s, dy, 3.5 * s);
      this.fxGraphics.fillCircle(rx + 4 * s, dy - 2 * s, 3 * s);
      this.fxGraphics.fillCircle(rx, dy + 2 * s, 2.5 * s);
      return;
    }

    if (v.kind === 'grain_scatter') {
      // Scattered wheat and maize grains; liftPx > 0 while they are still in the air
      const count = Number(v.extra?.count ?? 12);
      const spread = Number(v.extra?.spread ?? 14);
      const seed = Number(v.extra?.seed ?? 1);
      for (let i = 0; i < count; i++) {
        const a = (i * 2.399 + seed) % (Math.PI * 2);
        const r = spread * Math.sqrt(((i * 7919 + seed * 31) % 97) / 97);
        const gx = Math.round(rx + Math.cos(a) * r);
        const gy = Math.round(ry + Math.sin(a) * r * 0.55 - v.liftPx * (0.6 + (i % 3) * 0.2));
        this.fxGraphics.fillStyle(i % 4 === 0 ? 0xe8b23a : 0xd9c27a, v.alpha);
        this.fxGraphics.fillRect(gx, gy, 1.5, 1.5);
      }
      return;
    }

    if (v.kind === 'dog_twitch') {
      // Subtle atmospheric sleeping paw/ear twitch waves beside the sleeping dog
      const pulse = Number(v.extra?.pulse ?? 0);
      const offset = Math.sin(pulse) * 2.5;
      this.fxGraphics.lineStyle(1.2, 0xe8d9b5, 0.55 * v.alpha);
      this.fxGraphics.lineBetween(rx - 16 + offset, ry - 8, rx - 20 + offset, ry - 11);
      this.fxGraphics.lineBetween(rx - 14 - offset, ry - 4, rx - 18 - offset, ry - 3);
      return;
    }

    if (v.kind === 'autumn_leaf') {
      const drawY = Math.round(ry - v.liftPx);
      const palette = [0xd47a2f, 0xc44e2b, 0xdfb13d];
      const tint = palette[Number(v.extra?.tintVariant ?? 0) % palette.length]!;
      this.fxGraphics.fillStyle(0x0c1416, 0.22 * v.alpha);
      this.fxGraphics.fillEllipse(rx, ry + 1, 5, 2.5);
      this.fxGraphics.fillStyle(tint, v.alpha);
      this.fxGraphics.fillEllipse(rx, drawY, 5.5, 3);
      this.fxGraphics.fillStyle(0x6e3a18, v.alpha);
      this.fxGraphics.fillRect(rx + 2, drawY, 2, 1);
      return;
    }

    if (v.kind === 'firefly_signal') {
      // Warm yellow-green Lampyris noctiluca bioluminescent glow in low vegetation
      const drawY = Math.round(ry - v.liftPx);
      this.fxGraphics.fillStyle(0xc8f052, 0.16 * v.alpha);
      this.fxGraphics.fillCircle(rx, drawY, 10);
      this.fxGraphics.fillStyle(0xd8ff66, 0.36 * v.alpha);
      this.fxGraphics.fillCircle(rx, drawY, 5);
      this.fxGraphics.fillStyle(0xf5ffad, 0.92 * v.alpha);
      this.fxGraphics.fillCircle(rx, drawY, 1.8);
      return;
    }

    if (v.kind === 'fruit_flies') {
      const t = Number(v.extra?.t ?? 0);
      const scatter = Number(v.extra?.scatter ?? 0);
      const baseY = ry - v.liftPx;
      const spread = 6 + scatter * 16;
      const size = v.scale ?? 1;
      for (let i = 0; i < 4; i++) {
        const ang = t * (3.6 + i * 0.7) + i * 1.65;
        const fx = rx + Math.cos(ang) * spread;
        const fy = baseY + Math.sin(ang * 1.45) * (3.5 + scatter * 8);
        this.fxGraphics.fillStyle(0x1f1e1a, 0.85 * v.alpha);
        this.fxGraphics.fillRect(Math.round(fx), Math.round(fy), 2 * size, 1.5 * size);
        this.fxGraphics.fillStyle(0xd8e2dc, 0.45 * v.alpha);
        this.fxGraphics.fillRect(Math.round(fx - size), Math.round(fy - size), 1.5 * size, size);
      }
      return;
    }

    if (v.kind === 'wind_gust') {
      const drawY = Math.round(ry - v.liftPx);
      this.fxGraphics.lineStyle(1.4, 0xcfe8e4, 0.38 * v.alpha);
      this.fxGraphics.lineBetween(rx - 22, drawY, rx + 18, drawY - 4);
      this.fxGraphics.lineStyle(1, 0xd9efe8, 0.28 * v.alpha);
      this.fxGraphics.lineBetween(rx - 14, drawY + 8, rx + 24, drawY + 5);
      return;
    }

    if (v.kind === 'rain_splash') {
      // A heavy first drop: a dark wet spot and a ring spreading out
      const age = Number(v.extra?.age ?? 0);
      const k = Math.min(1, age / 0.7);
      this.fxGraphics.fillStyle(0x1d2a30, 0.35 * (1 - k * 0.5) * v.alpha);
      this.fxGraphics.fillEllipse(rx, ry, 3.5, 2);
      this.fxGraphics.lineStyle(1, 0xb8d8ec, 0.6 * (1 - k) * v.alpha);
      this.fxGraphics.strokeEllipse(rx, ry, 3 + k * 9, 1.6 + k * 4.5);
      return;
    }

    if (v.kind === 'lightning_flash') {
      // Soft, low-contrast wash over the whole view (kept dim on purpose: no harsh strobing)
      const view = this.scene.cameras.main.worldView;
      this.lightGraphics.fillStyle(0x8c9cc8, 0.45 * v.alpha);
      this.lightGraphics.fillRect(view.x - 20, view.y - 20, view.width + 40, view.height + 40);
      return;
    }

    if (v.kind === 'dew_sparkle') {
      const frost = Boolean(v.extra?.frost);
      this.fxGraphics.fillStyle(frost ? 0xeaf6ff : 0xd8f4ff, 0.85 * v.alpha);
      this.fxGraphics.fillRect(rx, ry - 2, 1.5, 1.5);
      this.fxGraphics.fillStyle(frost ? 0xffffff : 0xf2fbff, 0.45 * v.alpha);
      this.fxGraphics.fillRect(rx - 2, ry - 1.5, 1, 0.8);
      this.fxGraphics.fillRect(rx + 2.5, ry - 1.5, 1, 0.8);
      return;
    }

    if (v.kind === 'dandelion_seed') {
      const drawY = Math.round(ry - v.liftPx);
      this.fxGraphics.lineStyle(0.8, 0xe9e4d4, 0.8 * v.alpha);
      this.fxGraphics.lineBetween(rx, drawY, rx, drawY + 3);
      this.fxGraphics.fillStyle(0xf6f3ea, 0.7 * v.alpha);
      this.fxGraphics.fillCircle(rx, drawY - 1, 1.8);
      return;
    }

    if (v.kind === 'lamp_glow') {
      const drawY = Math.round(ry - v.liftPx);
      const g = this.lightGraphics;
      g.fillStyle(0x8a6a30, 0.22 * v.alpha);
      g.fillCircle(rx, drawY, 34);
      g.fillStyle(0xb08a44, 0.28 * v.alpha);
      g.fillCircle(rx, drawY, 16);
      g.fillStyle(0xfff0c0, 0.9 * v.alpha);
      g.fillCircle(rx, drawY, 2.6);
      // Warm pool of light on the ground below the lamp
      g.fillStyle(0x6e5428, 0.2 * v.alpha);
      g.fillEllipse(rx, ry + 10, 76, 28);
      return;
    }

    if (v.kind === 'water_ripple') {
      const t = Number(v.extra?.t ?? 0);
      // A pair of small sprays follows each downstroke. Other ripples have no stroke.
      const stroke = Number(v.extra?.stroke);
      if (stroke >= 0 && stroke < 0.3) {
        const k = stroke / 0.3;
        this.fxGraphics.fillStyle(0xd2f5ff, (1 - k * k) * v.alpha);
        for (const side of [-1, 1]) {
          for (let j = 0; j < 3; j++) {
            const x = rx + side * (5 + (8 + j * 3) * k);
            const y = ry - 3 - (8 + j * 3) * 4 * k * (1 - k) + j;
            this.fxGraphics.fillRect(Math.round(x), Math.round(y), 1.5, 1.5);
          }
        }
      }
      for (let i = 0; i < 2; i++) {
        const k = ((t * 0.9 + i * 0.5) % 1);
        this.fxGraphics.lineStyle(1, 0xc8e4f0, 0.55 * (1 - k) * v.alpha);
        this.fxGraphics.strokeEllipse(rx, ry, 4 + k * 14, 2 + k * 6);
      }
      return;
    }

    if (v.kind === 'slime_trail') {
      // Faint glistening line where the snail has been
      const x2 = Number(v.extra?.x2 ?? rx);
      const y2 = Number(v.extra?.y2 ?? ry);
      this.fxGraphics.lineStyle(1.5, 0xcfe3e8, 0.3 * v.alpha);
      this.fxGraphics.lineBetween(Math.round(x2), Math.round(y2), rx, ry);
      return;
    }

    if (v.kind === 'hedge_rustle_fx') {
      const pulse = Number(v.extra?.pulse ?? 0);
      const sway = Math.sin(pulse) * 3;
      this.fxGraphics.fillStyle(0x527a48, 0.75 * v.alpha);
      this.fxGraphics.fillCircle(rx - 4 + sway, ry - 9, 2.2);
      this.fxGraphics.fillCircle(rx + 5 - sway, ry - 11, 2);
      this.fxGraphics.fillStyle(0x7aa262, 0.65 * v.alpha);
      this.fxGraphics.fillCircle(rx + sway * 0.6, ry - 14, 1.8);
    }
  }

  private redrawFallenApples(apples: readonly FallenAppleObject[]): void {
    this.appleGraphics.clear();
    for (const a of apples) {
      const ax = Math.round(a.x);
      const ay = Math.round(a.y);
      this.appleGraphics.fillStyle(0x0d1715, 0.36);
      this.appleGraphics.fillEllipse(ax, ay + 2, 10, 5);
      this.appleGraphics.fillStyle(0xb9382e, 0.96);
      this.appleGraphics.fillCircle(ax, ay - 1, 3.8);
      this.appleGraphics.fillStyle(0xe89b52, 0.85);
      this.appleGraphics.fillCircle(ax - 1, ay - 2, 1.4);
      this.appleGraphics.fillStyle(0x4a3520, 1);
      this.appleGraphics.fillRect(ax, ay - 6, 1.5, 2);
    }
  }

  public destroy(): void {
    for (const handle of this.liveSprites.values()) {
      handle.sprite?.destroy();
      handle.shadow.destroy();
    }
    this.liveSprites.clear();
    for (const image of this.liveImages.values()) image.destroy();
    this.liveImages.clear();
    for (const pot of this.livePots.values()) {
      pot.body.destroy();
      pot.plant?.destroy();
    }
    this.livePots.clear();
    this.grassSnake?.destroy();
    this.slowWorm?.destroy();
    this.fxGraphics.destroy();
    this.lightGraphics.destroy();
    this.appleGraphics.destroy();
    this.puddleGraphics.destroy();
  }
}
