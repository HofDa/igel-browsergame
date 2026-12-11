import type * as Phaser from 'phaser';
import { BARRIER_GARDEN_BOUNDS, GARDEN_BARRIERS } from '../config/barrierGarden';
import type { WorldRect } from '../config/worldData';
import { ATLAS_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import type { BarrierSystem } from '../systems/BarrierSystem';
import { drawSceneryRun, SCENERY_SPRITES } from './scenerySprites';

const GROUND_TEXTURE = 'barrier-garden-ground-v7-4';

const COLORS = {
  grassDark: 0x28462e,
  grassMid: 0x35573a,
  grassLight: 0x466840,
  moss: 0x65764a,
  soil: 0x574834,
  soilLight: 0x746044,
  shade: 0x172d29
} as const;

function fill(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, w: number, h: number, alpha = 1): void {
  g.fillStyle(color, alpha).fillRect(x, y, w, h);
}

function pattern(x: number, y: number): number {
  return (Math.imul(x + 23, 342653) ^ Math.imul(y + 41, 972467)) >>> 0;
}

function textureGround(g: Phaser.GameObjects.Graphics): void {
  const b = BARRIER_GARDEN_BOUNDS;
  fill(g, COLORS.shade, 0, 0, 640, 360);
  fill(g, COLORS.grassMid, b.x, b.y, b.width, b.height);
  for (let y = 16; y < 344; y += 2) {
    for (let x = 12; x < 628; x += 2) {
      const lowerPath = y > 245 && Math.abs(y - (295 - Math.max(0, x - 380) * 0.18)) < 13;
      const eastPath = y > 163 && y < 287 && Math.abs(x - 558) < 22;
      const middlePath = x > 184 && x < 578 && Math.abs(y - (173 + (x - 300) * 0.03)) < 15;
      const fencePath = x > 254 && x < 334 && y > 96 && y < 182 && Math.abs(x - (302 - (y - 110) * 0.32)) < 13;
      const upperPath = x > 286 && x < 509 && Math.abs(y - (91 - (x - 300) * 0.071)) < 11;
      const bed = x > 153 && x < 204 && y > 258 && y < 334;
      const roll = pattern(x, y) % 31;
      if (lowerPath || eastPath || middlePath || fencePath || upperPath || bed) {
        if (roll !== 0) fill(g, roll < 5 ? COLORS.soilLight : roll < 11 ? 0x65553c : COLORS.soil, x, y, 2, 2);
      } else if (roll < 10) {
        fill(g, roll < 5 ? COLORS.grassDark : COLORS.grassLight, x, y, 2, 2);
      }
    }
  }

  for (let y = 24; y < 338; y += 8) {
    for (let x = 19; x < 620; x += 10) {
      const n = pattern(x, y);
      if (n % 5 !== 0) continue;
      fill(g, 0x647a46, x, y - 1, 1, 3, 0.65);
      fill(g, 0x849651, x + 1, y - 2, 1, 2, 0.65);
      if (n % 11 === 0) fill(g, y < 110 ? 0xbab978 : 0xb5a277, x, y - 2, 2, 1);
    }
  }

  // Planted border and newly accessible meadow.
  for (let y = 264; y < 333; y += 12) for (let x = 160; x < 200; x += 10) {
    fill(g, COLORS.grassDark, x - 2, y, 5, 3);
    fill(g, 0x739451, x, y - 2, 1, 4);
    fill(g, 0xa29a5c, x - 1, y - 3, 3, 1);
  }
  for (let y = 29; y < 105; y += 7) for (let x = 45; x < 253; x += 7) {
    if (pattern(x, y) % 4 !== 0) continue;
    fill(g, 0x75934d, x, y, 1, 4);
    fill(g, pattern(x, y) % 3 === 0 ? 0xdbab72 : 0xc0be83, x - 1, y - 1, 3, 2);
  }

  for (let y = 125; y < 224; y += 3) for (let x = 408; x < 438; x += 3) {
    const n = pattern(x, y) % 7;
    fill(g, [0x6a6553, 0x736a55, 0x605e4c, 0x756e5a, 0x656d4d, 0x5c604c, 0x7c725b][n]!, x, y, 3, 3);
  }
}

function stone(g: Phaser.GameObjects.Graphics, r: WorldRect, rise: number, rough: boolean, vertical: boolean): void {
  const { x, y, width: w, height: h } = r;
  fill(g, 0x182a28, x + 3, y + 2, w + 5, h + 4, 0.62);
  fill(g, rough ? 0x575849 : 0x626866, x, y - rise, w, h + rise);
  fill(g, rough ? 0x575548 : 0x4f5a58, x, y + h - Math.max(4, rise), w, Math.max(4, rise));
  fill(g, rough ? 0x90836a : 0xa5ada3, x, y - rise, w, 2);
  fill(g, rough ? 0x746d59 : 0x89928b, x + 1, y - rise + 2, w - 2, Math.max(1, h - 3));
  fill(g, 0x374542, x, y + h - 2, w, 2);
  if (!rough) {
    for (let n = x + 35; n < x + w - 3; n += 37) fill(g, 0x475150, n, y - rise + 2, 1, h + rise - 3);
    fill(g, 0x6c7771, x + 2, y + h - rise, w - 4, 1);
    return;
  }
  const length = vertical ? h : w;
  for (let n = 4; n < length - 3; n += 4) {
    const roll = pattern(x + n, y) % 17;
    const sx = vertical ? x + 1 + roll % 3 : x + n;
    const sy = vertical ? y - rise + n : y - rise + 1 + roll % 5;
    const tint = roll < 4 ? 0x495b47 : roll < 9 ? 0x9b8c73 : 0x5b584b;
    fill(g, tint, sx, sy, vertical ? Math.min(w - 3, 2 + roll % 4) : 3, 1 + roll % 2);
    if (roll % 3 === 0) {
      fill(g, 0x494b40, sx, sy + 2, vertical ? w - 2 : 1, vertical ? 1 : rise + 1);
    }
  }
}

export function drawBarrierGarden(scene: Phaser.Scene, barriers: BarrierSystem): (opening: WorldRect | null) => void {
  if (!scene.textures.exists(GROUND_TEXTURE)) {
    const terrain = scene.make.graphics();
    textureGround(terrain);
    terrain.generateTexture(GROUND_TEXTURE, 640, 360);
    terrain.destroy();
  }
  scene.add.image(0, 0, GROUND_TEXTURE).setOrigin(0, 0).setDepth(-1000);
  let redrawOpening = (_opening: WorldRect | null): void => {};
  const b = BARRIER_GARDEN_BOUNDS;
  const hedgeFrames = [PROP_FRAMES.HEDGE_FRONT_0, PROP_FRAMES.HEDGE_FRONT_1, PROP_FRAMES.HEDGE_FRONT_2];
  if (scene.textures.exists(SCENERY_SPRITES.hedgerow)) {
    drawSceneryRun(scene, SCENERY_SPRITES.hedgerow, 0, 640, 21, 33);
    drawSceneryRun(scene, SCENERY_SPRITES.hedgerow, 0, 640, 359, 33);
  } else {
    for (let x = b.x + 12; x < b.x + b.width; x += 28) {
      const frame = hedgeFrames[Math.floor(x / 28) % hedgeFrames.length]!;
      scene.add.image(x, 21, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.89).setDepth(20);
      scene.add.image(x, 359, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.89).setDepth(359);
    }
  }
  for (let y = b.y + 22; y < b.y + b.height; y += 25) {
    const frame = hedgeFrames[Math.floor(y / 25) % hedgeFrames.length]!;
    scene.add.image(6, y, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.89).setDepth(y);
    scene.add.image(635, y, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.89).setDepth(y);
  }
  for (const [x, y, frame] of [
    [104, 74, PROP_FRAMES.COVER_BRAMBLE],
    [173, 100, PROP_FRAMES.GRASS_TUFT_1],
    [577, 101, PROP_FRAMES.COVER_BRAMBLE],
    [375, 67, PROP_FRAMES.GRASS_TUFT_1],
    [105, 201, PROP_FRAMES.COVER_BRAMBLE],
    [596, 270, PROP_FRAMES.COVER_BRAMBLE],
    [57, 276, PROP_FRAMES.GRASS_TUFT_1]
  ] as const) {
    scene.add.image(x, y, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.9).setDepth(y);
  }

  for (const barrier of GARDEN_BARRIERS) {
    const { geometry: r, type } = barrier;
    if (type === 'dry-stone' || type === 'bed-edge') {
      for (let y = r.y; y < r.y + r.height; y += 9) {
        const h = Math.min(9, r.y + r.height - y);
        const g = scene.add.graphics().setDepth(y + h);
        if (type === 'bed-edge') {
          fill(g, 0x2d3022, r.x + 1, y + 1, r.width + 2, h + 2, 0.8);
          fill(g, 0x5d4d35, r.x, y - 2, r.width, h + 2);
          fill(g, 0x9b8053, r.x, y - 2, 2, h);
          fill(g, 0x77613e, r.x + 3, y, 2, h - 1);
        } else {
          stone(g, { ...r, y, height: h }, barrier.heightCm > 10 ? 6 : 4, true, true);
        }
      }
    } else if (type === 'concrete' && scene.textures.exists(SCENERY_SPRITES.concreteWall)) {
      drawSceneryRun(scene, SCENERY_SPRITES.concreteWall, r.x, r.x + r.width, r.y + r.height, r.height + 17);
    } else {
      const g = scene.add.graphics().setDepth(r.y + r.height);
      if (type === 'concrete' || type === 'step') stone(g, r, type === 'concrete' ? 17 : 5, type === 'step', false);
      if (type === 'fence') {
        let segments: Phaser.GameObjects.Image[] = [];
        redrawOpening = opening => {
          g.clear();
          if (!scene.textures.exists(SCENERY_SPRITES.woodenFence)) {
            drawFence(g, r, opening);
            return;
          }
          segments.forEach(segment => segment.destroy());
          const groundY = r.y + r.height;
          segments = drawSceneryRun(scene, SCENERY_SPRITES.woodenFence, r.x, opening?.x ?? r.x + r.width,
            groundY, r.height + 20);
          if (opening) {
            segments.push(...drawSceneryRun(scene, SCENERY_SPRITES.woodenFence, opening.x + opening.width,
              r.x + r.width, groundY, r.height + 20));
            fill(g, 0x503a2b, opening.x - 2, r.y - 11, opening.width + 4, 5);
            fill(g, 0x9a7950, opening.x - 2, r.y - 11, opening.width + 4, 1);
            drawFenceOpening(g, r, opening);
          }
        };
        redrawOpening(barriers.getPassage(barrier.id));
      }
      if (type === 'window-well') drawWell(g, r);
    }

    if (barrier.sign) {
      const { x, y } = barrier.sign;
      const sign = scene.add.graphics().setDepth(1100);
      fill(sign, 0x393525, x - 1, y + 3, 2, 6);
      scene.add.text(x, y, `${barrier.station}  ${barrier.label}`, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        color: '#f0e4c4',
        backgroundColor: '#242c24',
        padding: { x: 4, y: 2 }
      }).setOrigin(0.5).setDepth(1101);
    }
  }
  return redrawOpening;
}

function drawFence(g: Phaser.GameObjects.Graphics, r: WorldRect, opening: WorldRect | null): void {
  const bottom = r.y + r.height;
  const top = r.y - 20;
  const a = opening?.x ?? r.x;
  const b = a + (opening?.width ?? 0);
  for (let x = r.x; x < r.x + r.width; x += 6) {
    for (let dx = 0; dx < 6 && x + dx < r.x + r.width; dx++) {
      const column = x + dx;
      const gap = opening && column >= a && column < b;
      const floor = gap ? r.y - 5 : bottom;
      const color = dx === 0 ? 0x413326 : dx < 2 ? 0xa18158 : dx < 4 ? 0x7a5a3d : 0x634d36;
      fill(g, color, column, top + (x % 5 === 0 ? 2 : 0), 1, floor - top);
      if (!gap) fill(g, 0x29392b, column, bottom, 1, 3, 0.75);
    }
  }
  fill(g, 0x503a2b, r.x, top + 10, r.width, 2);
  fill(g, 0x9a7950, r.x, top + 9, r.width, 1);
  if (opening) drawFenceOpening(g, r, opening);
}

function drawFenceOpening(g: Phaser.GameObjects.Graphics, r: WorldRect, opening: WorldRect): void {
  const { x: a, width } = opening;
  const b = a + width;
  const bottom = r.y + r.height;
  fill(g, 0xc19861, a - 2, r.y - 6, b - a + 4, 2);
  fill(g, 0x5e422d, a - 3, r.y - 5, 3, 14);
  fill(g, 0x5e422d, b, r.y - 5, 3, 14);
  const mid = Math.round((a + b) / 2);
  for (let d = 0; d < 4; d++) fill(g, 0xc6ad6d, mid - d, bottom + 8 + d, d * 2 + 1, 1);
}

function drawWell(g: Phaser.GameObjects.Graphics, r: WorldRect): void {
  const { x, y, width: w, height: h } = r;
  fill(g, 0x243331, x + 3, y + 3, w + 5, h + 4, 0.72);
  fill(g, 0x787f76, x, y - 3, w, h + 3);
  fill(g, 0x333c3e, x + 3, y, w - 6, h - 4);
  fill(g, 0x151d26, x + 8, y + 7, w - 15, h - 15);
  fill(g, 0x485057, x + 6, y + 4, w - 12, 3);
  for (let col = x + 6; col < x + w - 5; col += 5) {
    fill(g, 0x707a74, col, y + 2, 1, h - 7);
    fill(g, 0x303d3d, col + 1, y + 3, 1, h - 8);
  }
  for (let row = y + 6; row < y + h - 5; row += 7) fill(g, 0x586766, x + 4, row, w - 8, 1);
}
