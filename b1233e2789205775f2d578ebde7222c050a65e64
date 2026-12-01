import type * as Phaser from 'phaser';
import { ATLAS_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import { WATER_BODIES, WATER_GARDEN_BOUNDS, type ShoreSection, type WaterBody } from '../config/waterGarden';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { DIRECTION8_UNIT_VECTORS } from '../systems/MovementSystem';
import type { WaterSnapshot } from '../systems/WaterTraversalSystem';

const GROUND_KEY = 'water-garden-ground-v7-5';
const OCHRE = 0xb29a71;
const WATER_COLORS: Record<WaterBody['type'], readonly number[]> = {
  'natural-pond': [0x244b43, 0x2d5b54, 0x3d7067, 0x679386],
  'stone-pond': [0x25464d, 0x2e5660, 0x396a70, 0x638f94],
  pool: [0x245064, 0x2c657c, 0x407c8d, 0x69a3ac],
  basin: [0x29464b, 0x375b64, 0x48717a, 0x73929b]
};

function hash(x: number, y: number): number {
  return (Math.imul(x + 69, 24123) ^ Math.imul(y + 110, 62591)) >>> 0;
}

function rect(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, w: number, h: number, alpha = 1): void {
  if (w > 0 && h > 0) g.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), w, h);
}

function paintGround(g: Phaser.GameObjects.Graphics): void {
  rect(g, 0x223730, 0, 0, 640, 360);
  const bounds = WATER_GARDEN_BOUNDS;
  rect(g, 0x40583b, bounds.x, bounds.y, bounds.width, bounds.height);
  const path = (x: number, y: number): boolean =>
    Math.abs(y - (185 + Math.cos(x / 98) * 8)) < 15 ||
    (x > 291 && x < 342 && y > 68 && y < 295 && Math.abs(x - (315 + Math.cos(y / 44) * 10)) < 12) ||
    (x > 37 && x < 140 && Math.abs(y - (133 - x * 0.11)) < 13) ||
    (x > 244 && x < 376 && y >= 238 && y < 292 && Math.abs(y - (266 + Math.sin(x / 23) * 8)) < 10) ||
    (x > 515 && x < 605 && Math.abs(y - 268) < 12);
  for (let y = 16; y < 346; y += 2) for (let x = 12; x < 628; x += 2) {
    const n = hash(x, y) % 37;
    if (path(x, y)) rect(g, n < 8 ? OCHRE : n < 14 ? 0x79654b : 0x907653, x, y, 2, 2);
    else if (n < 14) rect(g, n < 8 ? 0x3a5037 : 0x4c6440, x, y, 2, 2);
  }
  for (let y = 27; y < 342; y += 8) for (let x = 24; x < 615; x += 9) {
    const seed = hash(x, y);
    if (seed % 7 > 1 || path(x, y)) continue;
    const px = x + seed % 5;
    rect(g, 0x778452, px, y, 1, 3, 0.72);
    rect(g, 0x617a4a, px + 1, y + 1, 1, 2);
    if (seed % 3 === 0) rect(g, 0xa7a269, px, y - 1, 2, 1, 0.8);
  }
}

function paintWater(g: Phaser.GameObjects.Graphics, body: WaterBody): void {
  const b = body.geometry;
  const [deep, mid, edge, sparkle] = WATER_COLORS[body.type];
  if (body.type === 'natural-pond') {
    // Scalloped surface at the natural corners remains inside the wall ring.
    for (let y = -6; y < b.height + 8; y++) {
      const edgeDistance = Math.max(0, Math.min(y, b.height - 1 - y));
      const inset = Math.max(0, 8 - edgeDistance) + (hash(b.x, y) % 3 === 0 ? 1 : 0);
      rect(g, 0x626c4d, b.x + inset - 5, b.y + y, b.width - inset * 2 + 10, 1);
      if (y < 0 || y >= b.height) continue;
      rect(g, edge!, b.x + inset, b.y + y, b.width - inset * 2, 1);
      rect(g, mid!, b.x + inset + 3, b.y + y, b.width - inset * 2 - 6, 1);
    }
    rect(g, deep!, b.x + 11, b.y + 14, b.width - 22, b.height - 27, 0.42);
  } else {
    rect(g, 0x182b29, b.x - 7, b.y - 6, b.width + 16, b.height + 19, 0.48);
    rect(g, body.type === 'pool' ? 0x848572 : 0x596147, b.x - 7, b.y - 7, b.width + 14, b.height + 14);
    rect(g, mid!, b.x, b.y, b.width, b.height);
    rect(g, deep!, b.x + 6, b.y + 7, b.width - 12, b.height - 15, 0.6);
  }
  for (let y = b.y + 2; y < b.y + b.height - 3; y += 3) for (let x = b.x + 2; x < b.x + b.width - 8; x += 8) {
    const n = hash(x, y) % 29;
    const naturalCorner = body.type === 'natural-pond' && (y < b.y + 6 || y > b.y + b.height - 7) &&
      (x < b.x + 11 || x > b.x + b.width - 19);
    if (!naturalCorner && n < 12) {
      const length = Math.min(n + 3, b.x + b.width - x - 1);
      rect(g, n < 3 ? sparkle! : edge!, x, y, length, 1, n < 3 ? 0.22 : 0.26);
    }
  }
  if (body.type === 'natural-pond') {
    for (const [dx, dy, size] of [[24, 19, 8], [33, 25, 7], [25, 32, 5], [105, 59, 7], [115, 64, 8]] as const) {
      const x = b.x + dx;
      const y = b.y + dy;
      rect(g, 0x294d43, x + 1, y + 2, size, 4);
      rect(g, 0x658d56, x + 1, y, size - 2, 4);
      rect(g, 0x7f9c60, x, y + 1, size - 1, 2);
      rect(g, mid!, x + size - 3, y + 2, 3, 1);
      if (size === 8) {
        rect(g, 0xbfa19a, x + 2, y - 1, 2, 2);
        rect(g, 0xdfc69a, x + 2, y - 1, 1, 1);
      }
    }
  }
}

function drawRamp(g: Phaser.GameObjects.Graphics, shore: ShoreSection): void {
  const r = shore.geometry;
  const west = shore.side === 'west';
  const x = west ? r.x - 9 : r.x - 19;
  const y = Math.round(r.y + r.height / 2) - 11;
  rect(g, 0x273531, x - 1, y + 1, 32, 24, 0.6);
  rect(g, 0x76583a, x, y, 31, 22);
  rect(g, 0xbe9a64, x, y, 31, 2);
  rect(g, 0x4b3e2d, x, y + 20, 31, 2);
  for (let n = 3; n < 30; n += 5) {
    rect(g, 0xae8a56, x + n, y + 2, 1, 18);
    rect(g, 0x593f2d, x + n + 1, y + 3, 1, 16);
  }
  rect(g, 0xe0ba79, west ? x : x + 27, y + 4, 4, 14);
}

function paintShore(g: Phaser.GameObjects.Graphics, shore: ShoreSection, body: WaterBody): void {
  const { x, y, width, height } = shore.geometry;
  const n = shore.side === 'north';
  const h = width > height;
  if (shore.material === 'wood' || shore.aid === 'optional') return;
  if (shore.material === 'silt') {
    rect(g, 0x8c8257, x - (h ? 0 : 3), y - (h ? 2 : 0), width + (h ? 0 : 6), height + (h ? 4 : 0));
    rect(g, 0x79957c, x + (shore.side === 'west' ? 4 : 0), y + (n ? 4 : 0), width, height, 0.8);
    for (let i = 3; i < Math.max(width, height) - 1; i += 6) {
      rect(g, 0xb0a879, x + (h ? i : 2), y + (h ? 1 : i), 2, 1);
    }
    return;
  }
  if (body.type === 'natural-pond') {
    // Densely scattered stone and moss in place of a tiled coping.
    const span = Math.max(width, height);
    for (let i = 0; i < span - 2; i += 6) {
      const sx = x + (h ? i : hash(x, y + i) % 3 - 2);
      const sy = y + (h ? hash(x + i, y) % 4 - 2 : i);
      const width = 5 + hash(sx, sy) % 5;
      const moss = hash(sx, sy) % 3 === 0;
      rect(g, 0x444f43, sx + 1, sy + 3, width, 4, 0.85);
      rect(g, moss ? 0x718057 : 0x7b7e64, sx, sy + 1, width, 3);
      rect(g, moss ? 0x8e966c : 0xa19b78, sx + 1, sy, width - 3, 1);
    }
    return;
  }
  const tile = shore.material === 'tile';
  const rough = (shore.exit.slope ?? 90) < 65;
  const drop = shore.entry.exitAllowed !== false && !rough;
  const lift = drop ? 2 : h ? 6 : 1;
  rect(g, 0x293b3d, x + 1, y + 2, width + 2, height + 2, 0.7);
  rect(g, tile ? 0x626f70 : 0x59645c, x, y - lift, width, height + lift);
  rect(g, tile ? 0xd3d8b9 : 0xa4a18a, x, y - lift, h ? width : 2, h ? 2 : height);
  for (let i = 3; i < Math.max(width, height); i += tile ? 11 : 7) {
    const tint = hash(x + i, y + i) % 2 ? 0x4d5a55 : 0x7d8174;
    rect(g, tint, x + (h ? i : 1), y + (h ? -lift + 2 : i), h ? 1 : 3, h ? height + lift - 3 : 1);
  }
  if (rough) rect(g, 0xa18f71, x + 4, y + 2, width - 8, 3);
  if (drop) rect(g, 0xa89c75, x + (h ? 5 : -2), y + (h ? -2 : 5), h ? width - 10 : 3, h ? 2 : height - 10);
  if (body.type === 'basin' && h && !drop) rect(g, 0x4b554e, x + 1, y + 2, width - 2, 1);
}

export class WaterGardenArt {
  private readonly surface: Phaser.GameObjects.Graphics;
  private readonly wake: Phaser.GameObjects.Graphics;
  private readonly rings: Phaser.GameObjects.Graphics;
  private readonly aid: Phaser.GameObjects.Graphics;
  private time = 0;
  private surfaceFrame = -1;

  constructor(scene: Phaser.Scene) {
    if (!scene.textures.exists(GROUND_KEY)) {
      const terrain = scene.make.graphics();
      paintGround(terrain);
      terrain.generateTexture(GROUND_KEY, 640, 360);
      terrain.destroy();
    }
    scene.add.image(0, 0, GROUND_KEY).setOrigin(0, 0).setDepth(-1000);
    const water = scene.add.graphics().setDepth(-985);
    this.surface = scene.add.graphics().setDepth(-976);
    this.wake = scene.add.graphics().setDepth(-920);
    this.rings = scene.add.graphics().setDepth(500);
    this.aid = scene.add.graphics().setDepth(-930);
    this.buildProps(scene);
    WATER_BODIES.forEach((body, index) => {
      paintWater(water, body);
      for (const shore of body.shores) {
        const { geometry: r } = shore;
        if (shore.aid === 'fixed') {
          drawRamp(scene.add.graphics().setDepth(-930), shore);
        } else {
          const painter = scene.add.graphics().setDepth(shore.material === 'silt' ? -968 : r.y + r.height);
          if (shore.aid === 'optional') {
            // Paint the closed coping under a later ramp overlay.
            paintShore(painter.setDepth(-945), { ...shore, aid: undefined }, body);
          } else paintShore(painter, shore, body);
        }
      }
      const r = body.geometry;
      scene.add.text(r.x + r.width / 2, r.y - 19, `${index + 1}  ${body.label}`, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px', color: '#eee4bd', backgroundColor: '#293428', padding: { x: 4, y: 2 }
      }).setOrigin(0.5).setDepth(900);
    });
  }

  public setAid(enabled: boolean): void {
    this.aid.clear();
    const shore = WATER_BODIES.flatMap(body => body.shores).find(item => item.aid === 'optional');
    if (enabled && shore) drawRamp(this.aid, shore);
  }

  public update(seconds: number, foot: WorldPoint, state: WaterSnapshot): void {
    this.time += seconds;
    const frame = Math.floor(this.time * 5);
    if (frame !== this.surfaceFrame) {
      this.surfaceFrame = frame;
      this.surface.clear();
      for (const body of WATER_BODIES) {
        const r = body.geometry;
        for (let i = 0; i < 22; i++) {
          const x = r.x + 4 + (hash(i, 91) + frame % 37) % (r.width - 21);
          const y = r.y + 3 + hash(i * 7, r.y) % (r.height - 6);
          rect(this.surface, WATER_COLORS[body.type][3]!, x, y, 4 + i % 9, 1, 0.16 + ((i + frame) % 4) * 0.036);
        }
      }
    }

    this.wake.clear();
    this.rings.clear();
    const body = WATER_BODIES.find(item => item.id === state.bodyId);
    if (!body || state.immersion <= 0) return;
    const [dx, dy] = DIRECTION8_UNIT_VECTORS[state.facing];
    if (state.transition?.clip === 'water_enter' && state.transition.plan.axis === 'x' &&
        dy === 0 && state.frameIndex < state.transition.frameCount - 1) {
      this.drawSideEntry(body, foot, dx, state.frameIndex);
      return;
    }
    const waterlineY = foot.y + Math.round(4 * (1 - state.immersion)) + 1;
    const count = state.clip === 'swim_move' ? 3 : 2;
    const bright = WATER_COLORS[body.type][3]!;
    const phase = state.frameIndex / 8;
    for (let i = 0; i < count; i++) {
      const radius = 10 + i * 4 + phase * 3;
      const behind = state.clip === 'swim_move' ? 4 + i * 3 : 0;
      for (let j = 0; j < 22; j++) {
        if ((j + i * 3 + state.frameIndex) % 6 > 3) continue;
        const angle = j * Math.PI / 11;
        const x = foot.x - dx * behind + Math.cos(angle) * (radius + 5);
        const y = waterlineY - dy * behind * 0.6 + Math.sin(angle) * radius * 0.38;
        const paint = Math.sin(angle) > 0 ? this.rings : this.wake;
        this.waterPixel(paint, body.geometry, bright, x, y, 2 + i, state.immersion * (0.6 - i * 0.12));
      }
    }
    if (state.clip === 'swim_move' || state.transition) {
      const bx = foot.x + dx * 15;
      const by = waterlineY + dy * 8;
      this.waterPixel(this.rings, body.geometry, 0x9abbb1, bx - 2, by, 5, 0.70 * state.immersion);
      this.waterPixel(this.rings, body.geometry, 0xb3c5a8, bx + (state.frameIndex % 3) - 3, by + 2, 2, 0.57 * state.immersion);
      if (state.transition && state.frameIndex === 2) {
        this.waterPixel(this.rings, body.geometry, 0xb3c5a8, foot.x - 9, waterlineY - 3, 2, 0.65);
        this.waterPixel(this.rings, body.geometry, 0xb3c5a8, foot.x + 9, waterlineY - 4, 1, 0.65);
      }
    }
  }

  private drawSideEntry(body: WaterBody, foot: WorldPoint, dx: number, frame: number): void {
    const r = body.geometry;
    const bank = dx > 0 ? r.x : r.x + r.width - 1;
    const nose = foot.x + dx * 13;
    const contact = dx > 0 ? Math.max(bank, nose - 6) : Math.min(bank, nose + 6);
    const bottom = foot.y + 3;
    const skim = (g: Phaser.GameObjects.Graphics, offset: number, y: number, width: number, color: number, alpha: number): void => {
      this.waterPixel(g, r, color, contact + dx * offset - (dx < 0 ? width - 1 : 0), bottom + y, width, alpha);
    };
    const surface = WATER_COLORS[body.type][3]!;
    skim(this.wake, 1, -5, 9, surface, 0.35);
    skim(this.rings, -2, -1, 11, 0x244b50, 0.65);
    skim(this.rings, 0, 0, 6 + frame, surface, 0.78);
    skim(this.rings, 5, 2, 6, 0x9abbb1, 0.54);
    if (frame === 2 || frame === 3) {
      skim(this.rings, 9, -3, 2, 0xb3c5a8, 0.73);
      skim(this.rings, 12, -5, 1, 0xb3c5a8, 0.62);
    }
  }

  private waterPixel(g: Phaser.GameObjects.Graphics, r: WorldRect, color: number,
    x: number, y: number, width: number, alpha: number): void {
    const left = Math.max(Math.round(x), r.x);
    const right = Math.min(Math.round(x) + width, r.x + r.width);
    if (y >= r.y && y < r.y + r.height) rect(g, color, left, y, right - left, 1, alpha);
  }

  private buildProps(scene: Phaser.Scene): void {
    const hedge = [PROP_FRAMES.HEDGE_FRONT_0, PROP_FRAMES.HEDGE_FRONT_1, PROP_FRAMES.HEDGE_FRONT_2];
    for (let x = 15; x < 640; x += 29) {
      const frame = hedge[Math.floor(x / 29) % 3]!;
      scene.add.image(x, 26, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.88).setDepth(25);
      scene.add.image(x, 357, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.88).setDepth(357);
    }
    for (const [x, y, frame] of [
      [37, 66, PROP_FRAMES.COVER_BRAMBLE], [103, 91, PROP_FRAMES.GRASS_TUFT_1],
      [116, 153, PROP_FRAMES.GRASS_TUFT_1], [156, 160, PROP_FRAMES.GRASS_TUFT_1],
      [258, 87, PROP_FRAMES.GRASS_TUFT_1], [274, 160, PROP_FRAMES.GRASS_TUFT_1],
      [335, 91, PROP_FRAMES.COVER_BRAMBLE], [561, 133, PROP_FRAMES.GRASS_TUFT_1],
      [595, 65, PROP_FRAMES.COVER_BRAMBLE], [569, 218, PROP_FRAMES.COVER_BRAMBLE],
      [54, 308, PROP_FRAMES.COVER_BRAMBLE], [340, 331, PROP_FRAMES.GRASS_TUFT_1]
    ] as const) scene.add.image(x, y, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.89).setDepth(y);
    const plants = scene.add.graphics().setDepth(164);
    for (const [x, y] of [[131, 89], [130, 154], [150, 76], [247, 158], [265, 95], [386, 78], [510, 156]]) {
      for (let i = 0; i < 4; i++) {
        const px = x! + i * 3;
        const high = 6 + hash(px, y!) % 8;
        rect(plants, i % 2 ? 0x546f42 : 0x779052, px, y! - high + 3, 1, high);
        if (i % 2 === 0) rect(plants, 0x8c6948, px, y! - high, 2, 4);
      }
    }
  }
}
