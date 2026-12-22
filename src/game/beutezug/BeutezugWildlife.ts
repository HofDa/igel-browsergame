import type * as Phaser from 'phaser';
import {
  BAT_SHEET,
  BLACKBIRD_SHEET,
  BRILLENSCHAF_SHEET,
  COMMON_TOAD_SHEET,
  GARDEN_SNAIL_SHEET,
  HAFLINGER_SHEET,
  LADYBIRD_SHEET,
  LIZARD_SHEET,
  SPARROW_SHEET,
  type SpriteSheetSpec
} from '../art/artManifest';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from '../art/spriteFrameHelper';
import type { Direction8 } from '../config/gameConfig';
import { resolveFacing8 } from '../systems/MovementSystem';
import type { RegionSpan } from './BeutezugWorld';
import { MEADOW_TALKS, type MeadowName } from './MeadowTalks';
import type { DialogueBeat } from './QuestSystem';

/** How a grazing animal moves: walking speed and frame rate match, so its hooves do not slide. */
interface GrazerKind {
  sheet: SpriteSheetSpec;
  speed: number;
  walkFps: number;
  grazeFps: number;
  shadow: readonly [width: number, height: number];
  /** How close the hedgehog must come for a chat, and how far above the hooves the name hangs. */
  talk: number;
  sign: number;
}
const HAFLINGER: GrazerKind = { sheet: HAFLINGER_SHEET, speed: 32, walkFps: 8, grazeFps: 5, shadow: [92, 17], talk: 84, sign: 98 };
const BRILLENSCHAF: GrazerKind = { sheet: BRILLENSCHAF_SHEET, speed: 22, walkFps: 10, grazeFps: 6, shadow: [54, 13], talk: 58, sign: 60 };

/** An animal on its meadow: it grazes, looks up, and strolls to the next patch of grass. */
export interface GrazerRuntime {
  name: MeadowName;
  /** Chats held so far. */
  chats: number;
  kind: GrazerKind;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  /** Spots on the meadow it goes to in turn. */
  patches: readonly { x: number; y: number }[];
  next: number;
  x: number;
  y: number;
  dir: Direction8;
  clip: 'graze' | 'idle' | 'walk';
  /** Seconds left in the current clip; walking ends at the next patch instead. */
  left: number;
  clock: number;
}

interface CritterRuntime {
  sheet: SpriteSheetSpec;
  idleClip: string;
  moveClip: string;
  airborne: boolean;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  startledSec: number;
  frameClock: number;
  sprite: Phaser.GameObjects.Sprite;
}

/**
 * Living Südtirol ambient wildlife across all 7 East→West regions:
 * sunbathing Vinschgau wall lizards, swooping Säben/Reschensee bats, Kalterer See toads,
 * Pustertal blackbirds, Meran sparrows, snails, and ladybirds reacting to player sprints.
 */
export class BeutezugWildlife {
  private readonly critters: CritterRuntime[] = [];
  private readonly grazers: GrazerRuntime[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    regions: readonly RegionSpan[],
    /** One name sign for all grazers: it hangs over the one the hedgehog stands next to. */
    private readonly nameSign: Phaser.GameObjects.Text
  ) {
    nameSign.setVisible(false);
    for (const r of regions) {
      this.populateRegion(r);
    }
  }

  private spawn(
    sheet: SpriteSheetSpec,
    idleClip: string,
    moveClip: string,
    x: number,
    y: number,
    speed: number,
    airborne = false
  ): void {
    if (!this.scene.textures.exists(sheet.key)) return;
    const sprite = this.scene.add.sprite(x, y, sheet.key);
    sprite.setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
    setSpriteWorldScale(sprite);
    // The clips live on the sprite: without them it would stay on its first frame.
    sprite.anims.createFromAseprite(sheet.key);
    applyDirectionalSpriteFrame(sprite, sheet, `${idleClip}_e`, false, 0);
    sprite.setDepth(airborne ? 2100 : y);
    this.critters.push({
      sheet,
      idleClip,
      moveClip,
      airborne,
      homeX: x,
      homeY: y,
      x,
      y,
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
      speed,
      startledSec: 0,
      frameClock: Math.random() * 4,
      sprite
    });
  }

  private spawnGrazer(name: MeadowName, kind: GrazerKind, dir: Direction8, patches: GrazerRuntime['patches']): void {
    const { sheet } = kind, { x, y } = patches[0]!;
    if (!this.scene.textures.exists(sheet.key)) return;
    const shadow = this.scene.add.ellipse(x, y, ...kind.shadow, 0x0b1214, 0.36);
    const sprite = this.scene.add.sprite(x, y, sheet.key);
    sprite.setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
    setSpriteWorldScale(sprite);
    sprite.anims.createFromAseprite(sheet.key);
    // Each starts somewhere else in its meal, or a flock would chew in step.
    this.grazers.push({ name, chats: 0, kind, sprite, shadow, patches, next: 1, x, y, dir, clip: 'graze', left: 5 + Math.random() * 9, clock: Math.random() * 2 });
  }

  /** The named grazer within `reach` times its talking distance, the nearest first. */
  private grazerNear(x: number, y: number, reach = 1): GrazerRuntime | null {
    let best: GrazerRuntime | null = null, bestD = Infinity;
    for (const h of this.grazers) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < h.kind.talk * reach && d < bestD) {
        best = h;
        bestD = d;
      }
    }
    return best;
  }

  /** Who the hedgehog could chat with here. `start` stops the animal, turns it round and returns its lines. */
  public chatPartner(x: number, y: number): { name: MeadowName; start: () => readonly DialogueBeat[] } | null {
    const h = this.grazerNear(x, y);
    if (!h) return null;
    return {
      name: h.name,
      start: () => {
        h.clip = 'idle';
        h.left = 4;
        h.clock = 0;
        h.dir = resolveFacing8(x - h.x, y - h.y, h.dir);
        const talks = MEADOW_TALKS[h.name];
        return talks[h.chats++ % talks.length]!;
      }
    };
  }

  private updateNameSign(x: number, y: number): void {
    const h = this.grazerNear(x, y, 1.6);
    this.nameSign.setVisible(!!h);
    if (!h) return;
    if (this.nameSign.text !== h.name) this.nameSign.setText(h.name);
    this.nameSign.setPosition(h.x, h.y - h.kind.sign).setDepth(h.y + 10);
  }

  private updateGrazer(h: GrazerRuntime, dt: number, playerX: number, playerY: number, playerSpeed: number): void {
    const near = Math.abs(h.x - playerX) <= 950;
    if (h.sprite.visible !== near) {
      h.sprite.setVisible(near);
      h.shadow.setVisible(near);
    }
    if (!near) return;
    h.clock += dt;
    const start = (clip: GrazerRuntime['clip'], left: number) => {
      h.clip = clip;
      h.left = left;
      h.clock = 0;
    };
    if (h.clip === 'walk') {
      const to = h.patches[h.next]!, dx = to.x - h.x, dy = to.y - h.y, d = Math.hypot(dx, dy);
      const step = h.kind.speed * dt;
      if (d <= step) {
        h.next = (h.next + 1) % h.patches.length;
        start('graze', 10 + Math.random() * 6);
      } else {
        h.x += (dx / d) * step;
        h.y += (dy / d) * step;
        h.dir = resolveFacing8(dx, dy, h.dir);
      }
    } else {
      h.left -= dt;
      // Somebody small comes racing past: the head goes up. It has seen worse.
      if (h.clip === 'graze' && playerSpeed > 70 && Math.hypot(h.x - playerX, h.y - playerY) < 120) start('idle', 3);
      else if (h.left <= 0) start(h.clip === 'graze' ? 'idle' : 'walk', 3);
    }
    h.sprite.setPosition(h.x, h.y).setDepth(h.y);
    h.shadow.setPosition(h.x, h.y - 1).setDepth(h.y - 1);
    const fps = h.clip === 'walk' ? h.kind.walkFps : h.clip === 'graze' ? h.kind.grazeFps : 4;
    applyDirectionalSpriteFrame(h.sprite, h.kind.sheet, `${h.clip}_${h.dir}`, false, Math.floor(h.clock * fps));
  }

  private populateRegion(r: RegionSpan): void {
    const mid = (r.xMin + r.xMax) / 2;
    if (r.id === 'sexten') {
      this.spawn(BAT_SHEET, 'fly', 'fly', mid - 380, 260, 88, true);
      this.spawn(BAT_SHEET, 'fly', 'fly', mid + 460, 310, 92, true);
      this.spawn(SPARROW_SHEET, 'idle', 'hop', mid + 260, 720, 44);
      this.spawn(GARDEN_SNAIL_SHEET, 'idle', 'crawl', mid - 120, 840, 12);
    } else if (r.id === 'pustertal') {
      this.spawn(BLACKBIRD_SHEET, 'idle', 'hop', mid - 460, 380, 52);
      this.spawn(BLACKBIRD_SHEET, 'idle', 'hop', mid + 340, 740, 50);
      this.spawn(COMMON_TOAD_SHEET, 'idle', 'walk', mid - 620, 410, 24);
      this.spawn(GARDEN_SNAIL_SHEET, 'idle', 'crawl', mid + 540, 860, 11);
      // Dalai Lahm, waiting outside his garden
      this.spawn(GARDEN_SNAIL_SHEET, 'idle', 'crawl', 12118, 632, 5);
    } else if (r.id === 'eisacktal') {
      this.spawn(BAT_SHEET, 'fly', 'fly', mid - 120, 240, 95, true);
      this.spawn(BAT_SHEET, 'fly', 'fly', mid + 360, 270, 90, true);
      this.spawn(LADYBIRD_SHEET, 'idle', 'walk', mid - 420, 760, 26);
      this.spawn(LIZARD_SHEET, 'idle', 'dart', mid + 480, 360, 85);
      // A small flock of Villnösser sheep on the meadow at the mouth of the valley.
      this.spawnGrazer('Schafkira', BRILLENSCHAF, 'sw', [{ x: mid - 1010, y: 830 }, { x: mid - 950, y: 862 }, { x: mid - 1050, y: 870 }]);
      this.spawnGrazer('Mähdonna', BRILLENSCHAF, 'e', [{ x: mid - 920, y: 812 }, { x: mid - 985, y: 795 }]);
      this.spawnGrazer('Elton Schur', BRILLENSCHAF, 'w', [{ x: mid - 965, y: 905 }, { x: mid - 1060, y: 918 }, { x: mid - 1000, y: 890 }]);
    } else if (r.id === 'kaltern') {
      this.spawn(COMMON_TOAD_SHEET, 'idle', 'walk', mid - 360, 1020, 26);
      this.spawn(COMMON_TOAD_SHEET, 'idle', 'walk', mid + 420, 1035, 25);
      this.spawn(BLACKBIRD_SHEET, 'idle', 'hop', mid - 580, 710, 54);
      this.spawn(LIZARD_SHEET, 'idle', 'dart', mid + 140, 330, 92);
    } else if (r.id === 'meran') {
      this.spawn(SPARROW_SHEET, 'idle', 'hop', mid - 440, 355, 48);
      this.spawn(LADYBIRD_SHEET, 'idle', 'walk', mid + 380, 790, 24);
      this.spawn(GARDEN_SNAIL_SHEET, 'idle', 'crawl', mid - 200, 870, 12);
      this.spawn(LIZARD_SHEET, 'idle', 'dart', mid + 520, 340, 95);
      this.spawnGrazer('Gwen Stutefani', HAFLINGER, 'sw', [{ x: mid - 490, y: 850 }, { x: mid - 390, y: 875 }, { x: mid - 440, y: 815 }]);
    } else if (r.id === 'vinschgau') {
      // Sun-baked Vinschgau dry-stone walls teem with wall lizards and insects!
      this.spawn(LIZARD_SHEET, 'idle', 'dart', mid - 620, 330, 105);
      this.spawn(LIZARD_SHEET, 'idle', 'dart', mid + 120, 345, 102);
      this.spawn(LIZARD_SHEET, 'idle', 'dart', mid + 640, 360, 100);
      this.spawn(LADYBIRD_SHEET, 'idle', 'walk', mid - 280, 720, 28);
      this.spawn(LADYBIRD_SHEET, 'idle', 'walk', mid + 340, 810, 28);
      this.spawn(SPARROW_SHEET, 'idle', 'hop', mid - 50, 860, 52);
    } else if (r.id === 'reschensee') {
      this.spawn(BAT_SHEET, 'fly', 'fly', mid - 180, 310, 88, true);
      this.spawn(BAT_SHEET, 'fly', 'fly', mid + 240, 280, 94, true);
      this.spawn(COMMON_TOAD_SHEET, 'idle', 'walk', mid - 260, 460, 22);
    }
  }

  public update(dt: number, playerX: number, playerY: number, playerSpeed: number): void {
    for (const h of this.grazers) this.updateGrazer(h, dt, playerX, playerY, playerSpeed);
    this.updateNameSign(playerX, playerY);
    for (const c of this.critters) {
      // Only render and tick critters near the active viewport to keep mobile FPS silky smooth.
      const near = Math.abs(c.x - playerX) <= 950;
      if (c.sprite.visible !== near) c.sprite.setVisible(near);
      if (!near) continue;

      c.phase += dt;
      c.frameClock += dt;

      if (c.airborne) {
        c.x = c.homeX + Math.cos(c.phase * 1.1) * 140;
        c.y = c.homeY + Math.sin(c.phase * 1.8) * 38;
        const dir = resolveFacing8(-Math.sin(c.phase * 1.1), Math.cos(c.phase * 1.8), 'e');
        c.sprite.setPosition(c.x, c.y);
        applyDirectionalSpriteFrame(c.sprite, c.sheet, `${c.moveClip}_${dir}`, false, Math.floor(c.frameClock * 14));
        continue;
      }

      // Startle gently when the hedgehog sprints right past them (stay calm when sneaking!).
      const dxP = c.x - playerX;
      const dyP = c.y - playerY;
      const distP = Math.hypot(dxP, dyP);
      if (distP < 78 && playerSpeed > 70 && c.startledSec <= 0) {
        c.startledSec = 1.4;
        const norm = Math.max(1, distP);
        c.vx = (dxP / norm) * c.speed * 1.6;
        c.vy = (dyP / norm) * c.speed * 1.6;
      }

      if (c.startledSec > 0) {
        c.startledSec -= dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
      } else {
        // Calm idle/foraging drift around home spot
        const wander = Math.sin(c.phase * 0.7) > 0.25;
        if (wander) {
          const targetX = c.homeX + Math.cos(c.phase * 0.45) * 65;
          const targetY = c.homeY + Math.sin(c.phase * 0.6) * 28;
          const dx = targetX - c.x;
          const dy = targetY - c.y;
          const d = Math.hypot(dx, dy);
          if (d > 3) {
            c.vx = (dx / d) * c.speed * 0.55;
            c.vy = (dy / d) * c.speed * 0.55;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
          } else {
            c.vx = c.vy = 0;
          }
        } else {
          c.vx = c.vy = 0;
        }
      }

      const moving = Math.hypot(c.vx, c.vy) > 4;
      const dir = moving ? resolveFacing8(c.vx, c.vy, 'e') : 'e';
      const clip = moving ? c.moveClip : c.idleClip;
      const fps = moving ? 12 : 4;
      c.sprite.setPosition(c.x, c.y).setDepth(c.y);
      applyDirectionalSpriteFrame(c.sprite, c.sheet, `${clip}_${dir}`, false, Math.floor(c.frameClock * fps));
    }
  }
}
