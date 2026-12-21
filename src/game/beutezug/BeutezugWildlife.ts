import type * as Phaser from 'phaser';
import {
  BAT_SHEET,
  BLACKBIRD_SHEET,
  COMMON_TOAD_SHEET,
  GARDEN_SNAIL_SHEET,
  LADYBIRD_SHEET,
  LIZARD_SHEET,
  SPARROW_SHEET,
  type SpriteSheetSpec
} from '../art/artManifest';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from '../art/spriteFrameHelper';
import { resolveFacing8 } from '../systems/MovementSystem';
import type { RegionSpan } from './BeutezugWorld';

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

  constructor(private readonly scene: Phaser.Scene, regions: readonly RegionSpan[]) {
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
    } else if (r.id === 'eisacktal') {
      this.spawn(BAT_SHEET, 'fly', 'fly', mid - 120, 240, 95, true);
      this.spawn(BAT_SHEET, 'fly', 'fly', mid + 360, 270, 90, true);
      this.spawn(LADYBIRD_SHEET, 'idle', 'walk', mid - 420, 760, 26);
      this.spawn(LIZARD_SHEET, 'idle', 'dart', mid + 480, 360, 85);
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
