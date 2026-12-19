import { boundDrawing } from './GardenCulling';
import { SCENERY_SPRITES, drawSceneryRun, type ScenerySprite } from '../art/scenerySprites';
import { owlOak } from '../config/owlOak';
import { drawApple, drawBowl, drawRosette } from '../art/GardenDetails';
import { drawPond } from './PondArt';
import * as Phaser from 'phaser';
import {
  ATLAS_KEYS,
  BAKED_KEYS,
  FX_KEYS,
  PROP_FRAMES,
  type PropFrameKey
} from '../assets/AssetRegistry';
import type {
  InspectableSpotDef,
  UnsuitableShelterSpotDef,
  WorldBarrierDef,
  WorldDefinition,
  WorldPropDef,
  WorldRect
} from '../config/worldData';
import type { WaterBody } from '../config/waterGarden';
import type { BarrierSystem } from '../systems/BarrierSystem';
import { GROUND_CHUNK_WIDTH } from './GroundChunks';
import { GroundPainter } from './GroundPainter';

export interface CoverBushVisual {
  sprite: Phaser.GameObjects.Image;
  zone: WorldRect;
}

export interface CanopyVisual {
  sprite: Phaser.GameObjects.Image;
  canopyZone: WorldRect;
}

export interface BuiltGardenWorld {
  /** Shows the ground around the camera view and releases what lies far behind. */
  streamGround: (viewX: number, viewWidth: number) => void;
  /** Lays the ground for a view that nobody has seen yet, bit by bit. */
  layGround: (viewX: number, viewWidth: number) => Generator<void, void>;
  solidGroup: Phaser.Physics.Arcade.StaticGroup;
  coverBushes: CoverBushVisual[];
  overhangingCanopies: CanopyVisual[];
  fireflyEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  solidColliders: WorldRect[];
}

const BAKED_BORDER_PREFIX = 'baked_garden_border_';
const BAKED_GROUND_PREFIX = 'baked_garden_ground_chunk_';
/** Prepare the next chunk this far before it scrolls into view. */
const GROUND_PREFETCH = 1100;
/** Chunks kept around beyond the visible ones before they are released. */
const GROUND_KEEP_CHUNKS = 2;
/** Wide enough for a phone screen and the way that the hedgehog can walk in the six seconds of a firefly. */
const FIREFLY_STRIP = 2048;

/** Border hedges and the picture that shows them. */
interface Hedges {
  picture: Phaser.Textures.DynamicTexture;
  props: readonly WorldPropDef[];
  area: WorldRect;
}

interface GroundPiece {
  images: Phaser.GameObjects.Image[];
  hedges: Hedges[];
  /** What is left to do before the piece is complete. */
  steps?: Generator<void, void>;
}

/** Takes pixels with the bottom row first. WebGL stores them as they are; a canvas wants them the other way round. */
function addGroundTexture(scene: Phaser.Scene, key: string, pixels: Uint8Array, width: number, height: number): void {
  const { renderer } = scene.sys, { textures } = scene;
  if (textures.exists(key)) textures.remove(key);
  if (renderer.type === Phaser.WEBGL) {
    const webgl = renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    textures.addGLTexture(key, webgl.createUint8ArrayTexture(pixels, width, height, false, false));
    return;
  }
  const texture = textures.createCanvas(key, width, height)!;
  const image = texture.context.createImageData(width, height), row = width * 4;
  for (let y = 0; y < height; y++) image.data.set(pixels.subarray(y * row, (y + 1) * row), (height - 1 - y) * row);
  texture.context.putImageData(image, 0, 0);
  texture.refresh();
}

function isOuterBackgroundBorder(prop: WorldPropDef): boolean {
  return (
    prop.id.startsWith('border_n_') ||
    prop.id.startsWith('border_w_') ||
    prop.id.startsWith('border_e_')
  );
}

function isOuterForegroundBorder(prop: WorldPropDef): boolean {
  return prop.id.startsWith('border_s_');
}

function resolvePropFrame(
  prop: WorldPropDef,
  hedgeTiles: ReadonlySet<string>,
  wallTiles: ReadonlySet<string>
): PropFrameKey | null {
  const variant = prop.variant ?? 0;

  switch (prop.kind) {
    case 'hedge_block': {
      const hasSouthNeighbor =
        prop.tx !== undefined &&
        prop.ty !== undefined &&
        hedgeTiles.has(`${prop.tx},${prop.ty + 1}`);
      if (hasSouthNeighbor) {
        return (
          [PROP_FRAMES.HEDGE_CROWN_0, PROP_FRAMES.HEDGE_CROWN_1, PROP_FRAMES.HEDGE_CROWN_2][
            variant % 3
          ] ?? PROP_FRAMES.HEDGE_CROWN_0
        );
      }
      return (
        [PROP_FRAMES.HEDGE_FRONT_0, PROP_FRAMES.HEDGE_FRONT_1, PROP_FRAMES.HEDGE_FRONT_2][
          variant % 3
        ] ?? PROP_FRAMES.HEDGE_FRONT_0
      );
    }

    case 'stone_wall': {
      const hasNorthNeighbor =
        prop.tx !== undefined &&
        prop.ty !== undefined &&
        wallTiles.has(`${prop.tx},${prop.ty - 1}`);
      if (!hasNorthNeighbor) {
        return PROP_FRAMES.STONE_WALL_2;
      }
      return variant % 2 === 0 ? PROP_FRAMES.STONE_WALL_0 : PROP_FRAMES.STONE_WALL_1;
    }

    case 'garden_tree':
      if (prop.id === owlOak.id) return PROP_FRAMES.TREE_OAK;
      return variant % 2 === 0 ? PROP_FRAMES.TREE_ELDER : PROP_FRAMES.TREE_APPLE;

    case 'fallen_log_h':
      return PROP_FRAMES.FALLEN_LOG_H;

    case 'fallen_log_v':
      return PROP_FRAMES.FALLEN_LOG_V;

    case 'tree_stump':
      return PROP_FRAMES.TREE_STUMP;

    case 'moss_rock':
      return variant % 2 === 0 ? PROP_FRAMES.MOSS_ROCK_0 : PROP_FRAMES.MOSS_ROCK_1;

    case 'cover_bush':
      return (
        [PROP_FRAMES.COVER_FERN, PROP_FRAMES.COVER_BRAMBLE, PROP_FRAMES.COVER_HAZEL][
          variant % 3
        ] ?? PROP_FRAMES.COVER_FERN
      );

    case 'grass_tuft':
      return variant % 2 === 0 ? PROP_FRAMES.GRASS_TUFT_0 : PROP_FRAMES.GRASS_TUFT_1;

    case 'hedge_arch_marker':
      return variant % 2 === 0 ? PROP_FRAMES.HEDGE_ARCH_0 : PROP_FRAMES.HEDGE_ARCH_1;

    case 'lantern_post':
      return PROP_FRAMES.LANTERN_POST;

    case 'cottage_window':
      return PROP_FRAMES.COTTAGE_WINDOW;

    case 'balsam':
    case 'landmark':
    case 'compost_heap':
    case 'wildflower_patch':
    case 'leaf_pile_decor':
      return null;
  }
}

function mergeSolidColliders(rawRects: readonly WorldRect[]): WorldRect[] {
  const sortedX = [...rawRects].sort((a, b) => a.y - b.y || a.x - b.x);
  const horizMerged: WorldRect[] = [];

  for (const r of sortedX) {
    const prev = horizMerged[horizMerged.length - 1];
    if (
      prev &&
      Math.abs(prev.y - r.y) < 0.5 &&
      Math.abs(prev.height - r.height) < 0.5 &&
      r.x <= prev.x + prev.width + 5
    ) {
      const rightEdge = Math.max(prev.x + prev.width, r.x + r.width);
      prev.width = rightEdge - prev.x;
    } else {
      horizMerged.push({ ...r });
    }
  }

  const sortedY = horizMerged.sort((a, b) => a.x - b.x || a.y - b.y);
  const finalMerged: WorldRect[] = [];

  for (const r of sortedY) {
    const prev = finalMerged[finalMerged.length - 1];
    if (
      prev &&
      Math.abs(prev.x - r.x) < 0.5 &&
      Math.abs(prev.width - r.width) < 0.5 &&
      r.y <= prev.y + prev.height + 7
    ) {
      const bottomEdge = Math.max(prev.y + prev.height, r.y + r.height);
      prev.height = bottomEdge - prev.y;
    } else {
      finalMerged.push({ ...r });
    }
  }

  return finalMerged;
}

function fillRect(
  g: Phaser.GameObjects.Graphics,
  color: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1
): void {
  g.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function hash2d(x: number, y: number): number {
  return (Math.imul(x + 23, 342653) ^ Math.imul(y + 41, 972467)) >>> 0;
}

function drawStoneBlock(
  g: Phaser.GameObjects.Graphics,
  r: WorldRect,
  rise: number,
  rough: boolean,
  vertical: boolean
): void {
  const { x, y, width: w, height: h } = r;
  // Soft contact shadow
  fillRect(g, 0x13201e, x + 3, y + 2, w + 4, h + 3, 0.58);
  if (!rough) {
    fillRect(g, 0x676f6d, x, y - rise, w, h + rise);
    fillRect(g, 0x4e5957, x, y + h - rise, w, rise);
    fillRect(g, 0xacb5ac, x, y - rise, w, 2);
    fillRect(g, 0x8d9790, x + 1, y - rise + 2, w - 2, h - 3);
    fillRect(g, 0x333f3d, x, y + h - 2, w, 2);
    // Smooth concrete wall seams & metallic sheen
    if (vertical) {
      for (let ny = y + 28; ny < y + h - 6; ny += 34) {
        fillRect(g, 0x444e4d, x + 1, ny, w - 2, 1);
      }
      fillRect(g, 0xbec7be, x + 2, y - rise + 3, 2, h + rise - 5, 0.55);
    } else {
      for (let nx = x + 32; nx < x + w - 4; nx += 36) {
        fillRect(g, 0x444e4d, nx, y - rise + 2, 1, h + rise - 3);
      }
    }
    return;
  }

  // Lay individual capstones on dark joints, with a warmer top and a recessed front.
  const length = vertical ? h : w;
  fillRect(g, 0x383436, x, y - rise, w, h + rise);
  for (let n = 0; n < length;) {
    const seed = hash2d(x + n, y + n);
    const span = 10 + seed % 9;
    const size = length - n < span + 6 ? length - n : span;
    const u = vertical ? x : x + n, v = vertical ? y - rise + n : y - rise;
    const width = vertical ? w : size, height = vertical ? size : h;
    const face = [0x898171, 0x97866e, 0x797769, 0x937961][seed % 4]!;
    if (!vertical || n + size === length) {
      fillRect(g, 0x554b47, u + 1, v + height, width - 2, rise - 2);
      fillRect(g, 0x675a50, u + 2, v + height, width - 4, Math.max(1, rise - 4));
      fillRect(g, 0x817064, u + 1, v + height, 2, rise - 2);
    }
    fillRect(g, 0x605850, u, v + 2, width - 1, height - 3);
    fillRect(g, face, u + 1, v + 1, width - 3, height - 3);
    fillRect(g, 0xc3ac88, u + 2, v, width - 5, 1);
    fillRect(g, 0xaa9b80, u + 1, v + 1, 1, height - 4);
    fillRect(g, 0x62584f, u + 3, v + 2 + seed % 3, 3, 1);
    if ((seed >>> 4) % 4 === 0) {
      fillRect(g, 0x384c32, u, v + 3, 4, 4);
      fillRect(g, 0x647537, u + 1, v + 2, 5, 3);
      fillRect(g, 0x9dae55, u + 2, v + 2, 2, 1);
    }
    n += size;
  }
}

function drawFenceBarrier(
  scene: Phaser.Scene,
  r: WorldRect,
  opening: WorldRect | null,
  vertical: boolean
): void {
  const g = scene.add.graphics().setDepth(r.y + r.height);
  boundDrawing(g, r);
  if (vertical) {
    const top = r.y;
    const bottom = r.y + r.height;
    const openTop = opening?.y ?? -1;
    const openBot = opening ? opening.y + opening.height : -1;

    // Draw wooden fence posts and planks along Y, with a clear 13x13 cm hedgehog archway at `opening`
    for (let py = top; py < bottom; py += 8) {
      const segH = Math.min(8, bottom - py);
      const inGap = opening && py + segH > openTop && py < openBot;
      if (inGap) {
        // Upper lintel beam spanning over the 13-cm hedgehog opening!
        fillRect(g, 0x5e422d, r.x - 1, py - 14, r.width + 2, segH);
        fillRect(g, 0x9e7d53, r.x, py - 14, r.width, 2);
      } else {
        // Shadow
        fillRect(g, 0x16241d, r.x + 2, py + 1, r.width + 3, segH + 2, 0.55);
        // Upright dark timber plank (20 px tall above ground)
        fillRect(g, 0x4d3726, r.x, py - 18, r.width, segH + 18);
        fillRect(g, 0x866444, r.x + 1, py - 18, r.width - 3, segH + 15);
        fillRect(g, 0xae895c, r.x + 1, py - 18, 2, segH + 14);
        const grain = hash2d(r.x, py);
        fillRect(g, 0x39251d, r.x, py - 18, r.width, 1);
        fillRect(g, 0xc49961, r.x + 1, py - 17, r.width - 3, 1);
        fillRect(g, 0x5c3828, r.x + 3 + grain % 3, py - 15, 1, 2 + grain % 4);
        fillRect(g, 0x3b291c, r.x + r.width - 2, py - 17, 2, segH + 17);
      }
    }

    // Highlight the 13x13 cm hedgehog gate frame + subtle ground entry arrows!
    if (opening) {
      // Framing side posts
      fillRect(g, 0x4c3523, r.x - 2, openTop - 18, r.width + 4, 4);
      fillRect(g, 0x4c3523, r.x - 2, openBot - 1, r.width + 4, 4);
      fillRect(g, 0xc9a063, r.x - 1, openTop - 17, r.width + 2, 2);
      // Warm ground path glow inside the 13-cm opening
      fillRect(g, 0x9b8257, r.x - 5, openTop + 2, r.width + 10, opening.height - 4, 0.45);
      // Tiny golden chevron markers on left & right indicating passable 13-cm gap
      const midY = Math.round(openTop + opening.height / 2);
      fillRect(g, 0xe8c97a, r.x - 9, midY - 1, 4, 2, 0.85);
      fillRect(g, 0xe8c97a, r.x + r.width + 5, midY - 1, 4, 2, 0.85);
    }
    return;
  }

  // Horizontal fence fallback
  const a = opening?.x ?? -1;
  const b = opening ? opening.x + opening.width : -1;
  for (let px = r.x; px < r.x + r.width; px += 6) {
    const gap = opening && px >= a && px < b;
    const h = gap ? 7 : r.height + 18;
    fillRect(g, 0x7a5a3d, px, r.y - 18, 5, h);
    fillRect(g, 0xa18158, px, r.y - 18, 2, h - 1);
  }
}

function drawWindowWell(scene: Phaser.Scene, r: WorldRect): void {
  const g = scene.add.graphics().setDepth(r.y + r.height);
  boundDrawing(g, r);
  const { x, y, width: w, height: h } = r;
  fillRect(g, 0x162422, x + 3, y + 3, w + 5, h + 4, 0.68);
  fillRect(g, 0x7c847b, x, y - 3, w, h + 3);
  fillRect(g, 0x333c3e, x + 3, y, w - 6, h - 4);
  fillRect(g, 0x121922, x + 7, y + 6, w - 14, h - 13);
  fillRect(g, 0x485057, x + 6, y + 4, w - 12, 3);
  // Protective steel grate bars
  for (let col = x + 6; col < x + w - 5; col += 5) {
    fillRect(g, 0x7c8780, col, y + 2, 1, h - 6);
    fillRect(g, 0x2d3a3a, col + 1, y + 3, 1, h - 7);
  }
  for (let row = y + 6; row < y + h - 4; row += 7) {
    fillRect(g, 0x62706f, x + 4, row, w - 8, 1);
  }
}

export function drawWorldBarriers(
  scene: Phaser.Scene,
  barriers: readonly WorldBarrierDef[],
  barrierSystem?: BarrierSystem
): void {
  for (const barrier of barriers) {
    const r = barrier.geometry;
    const vertical = barrier.axis === 'x';

    if (barrier.type === 'bed-edge') {
      const g = scene.add.graphics().setDepth(r.y + r.height);
      boundDrawing(g, r);
      fillRect(g, 0x1c261c, r.x + 2, r.y + 1, r.width + 2, r.height + 2, 0.6);
      fillRect(g, 0x5c4a32, r.x, r.y - 2, r.width, r.height + 2);
      fillRect(g, 0x9b8053, r.x, r.y - 2, vertical ? 2 : r.width, vertical ? r.height : 2);
      fillRect(g, 0x77613e, r.x + 3, r.y, Math.max(2, r.width - 4), Math.max(2, r.height - 2));
      if (vertical) {
        for (let y = r.y; y < r.y + r.height - 8; y += 8) {
          const grain = hash2d(r.x, y);
          const x = r.x + 2 + grain % (r.width - 4);
          fillRect(g, 0x462e23, x, y, 1, 3 + grain % 5);
          fillRect(g, 0xbb8954, x - 1, y + 1, 1, 3);
          if ((y - r.y) % 40 === 0) {
            fillRect(g, 0x352622, r.x, y, r.width, 1);
            fillRect(g, 0xc49461, r.x + 1, y + 1, r.width - 3, 1);
            fillRect(g, 0x322d29, r.x + 3, y + 3, 2, 2);
            fillRect(g, 0xbfb398, r.x + 3, y + 3, 1, 1);
          }
        }
      }
    } else if (barrier.type === 'step') {
      const g = scene.add.graphics().setDepth(r.y + r.height);
      boundDrawing(g, r);
      // Taller steps rise further; the garden's own 9–10 cm steps keep their look.
      drawStoneBlock(g, r, barrier.heightCm >= 14 ? 8 : barrier.heightCm <= 6 ? 3 : 5, true, vertical);
    } else if (barrier.type === 'dry-stone') {
      // Slice vertical dry-stone runs so depth sorting works nicely along the whole terrace!
      const rise = barrier.heightCm >= 18 ? 11 : barrier.heightCm > 10 ? 7 : 4;
      if (vertical) {
        for (let py = r.y; py < r.y + r.height; py += 24) {
          const segH = Math.min(24, r.y + r.height - py);
          const g = scene.add.graphics().setDepth(py + segH);
          boundDrawing(g, { x: r.x, y: py, width: r.width, height: segH });
          drawStoneBlock(g, { x: r.x, y: py, width: r.width, height: segH }, rise, true, true);
        }
      } else {
        const g = scene.add.graphics().setDepth(r.y + r.height);
        boundDrawing(g, r);
        drawStoneBlock(g, r, rise, true, false);
      }
    } else if (barrier.type === 'concrete') {
      const g = scene.add.graphics().setDepth(r.y + r.height);
      boundDrawing(g, r);
      drawStoneBlock(g, r, 16, false, vertical);
    } else if (barrier.type === 'fence') {
      drawFenceBarrier(scene, r, barrierSystem?.getPassage(barrier.id) ?? null, vertical);
    } else if (barrier.type === 'window-well') {
      drawWindowWell(scene, r);
    } else if (barrier.type === 'hedge') {
      drawHedge(scene, r, vertical);
    }
  }
}

/** A dense, clipped beech hedge (labyrinth walls). Sliced so animals sort in front of and behind it. */
export function drawHedge(scene: Phaser.Scene, r: WorldRect, vertical: boolean): Phaser.GameObjects.Graphics[] {
  const parts: Phaser.GameObjects.Graphics[] = [];
  const rise = 30;
  const slice = (x: number, y: number, w: number, h: number) => {
    const g = scene.add.graphics().setDepth(y + h);
    boundDrawing(g, { x, y: y - rise, width: w, height: h + rise }, 8);
    fillRect(g, 0x10201a, x + 2, y + h - 2, w + 2, 5, 0.5);
    fillRect(g, 0x1f3d22, x - 2, y - rise + 4, w + 4, h + rise - 2);
    fillRect(g, 0x2f5a2c, x - 1, y - rise + 2, w + 2, h + rise - 8);
    fillRect(g, 0x3f7434, x, y - rise, w, 7);
    for (let py = y - rise + 2; py < y + h - 4; py += 3) {
      for (let px = x - 1; px < x + w; px += 3) {
        const n = hash2d(px, py) % 23;
        if (n < 5) fillRect(g, n < 2 ? 0x5d9446 : 0x4b8239, px, py, 2, 2);
        else if (n > 20) fillRect(g, 0x18311c, px, py, 2, 2);
      }
    }
    parts.push(g);
  };
  if (vertical) {
    for (let py = r.y; py < r.y + r.height; py += 16) slice(r.x, py, r.width, Math.min(16, r.y + r.height - py));
  } else slice(r.x, r.y, r.width, r.height);
  return parts;
}

function drawWaterBodies(scene: Phaser.Scene, bodies: readonly WaterBody[]): void {
  for (const body of bodies) {
    if (body.type === "stone-pond") { drawPond(scene, body); continue; }
    const r = body.geometry;
    const g = scene.add.graphics().setDepth(4);
    boundDrawing(g, r);
    // Outer stone/concrete coping rim
    fillRect(g, 0x263233, r.x - 6, r.y - 6, r.width + 12, r.height + 12, 0.72);
    fillRect(g, 0x7e8784, r.x - 5, r.y - 5, r.width + 10, r.height + 10);
    fillRect(g, 0x9aa4a0, r.x - 5, r.y - 5, r.width + 10, 2);
    // Deep cool pool water interior
    fillRect(g, 0x234c66, r.x, r.y, r.width, r.height);
    fillRect(g, 0x2d607d, r.x + 3, r.y + 4, r.width - 6, r.height - 8);
    // Subtle top shadow along steep northern concrete wall
    fillRect(g, 0x163448, r.x, r.y, r.width, 8, 0.8);
    // Coping joints and reflected sky break up the regular shape of the basin.
    for (const y of [r.y - 5, r.y + r.height]) {
      for (let x = r.x; x < r.x + r.width - 15; x += 16) {
        fillRect(g, 0x454947, x, y, 1, 5);
        fillRect(g, 0xbdb9a3, x + 1, y, 14, 1);
        fillRect(g, 0x60645d, x + 1, y + 4, 15, 1);
      }
    }
    for (const x of [r.x - 5, r.x + r.width]) {
      for (let y = r.y; y < r.y + r.height - 15; y += 16) {
        fillRect(g, 0x454947, x, y, 5, 1);
        fillRect(g, 0xbdb9a3, x, y + 1, 1, 14);
      }
    }
    for (let j = 8; j < r.height - 4; j += 2) {
      const inset = Math.round(14 + 5 * Math.sin(j * .17) + 3 * Math.cos(j * .32));
      fillRect(g, 0x194358, r.x + 2, r.y + j, inset, 2, .7);
      fillRect(g, 0x43959e, r.x + r.width - inset * 2, r.y + j, inset * 2 - 4, 2, .55);
    }
    for (let i = 0; i < r.width * r.height / 180; i++) {
      const seed = hash2d(r.x + 7 * i, r.y + 13 * i);
      const x = r.x + 6 + seed % (r.width - 28);
      const y = r.y + 10 + (seed >>> 9) % (r.height - 16);
      fillRect(g, 0x163d57, x + 3, y + 1, 5 + seed % 9, 1, .52);
      fillRect(g, 0x7cc0c3, x, y, 4 + seed % 11, 1, .42);
      if (i % 5 === 0) fillRect(g, 0xc6f4e3, x + 8, y - 2, 4, 1, .75);
    }

    // Draw bank entry & wooden escape ramp clearly!
    for (const shore of body.shores) {
      const sr = shore.geometry;
      if (shore.material === 'silt') {
        // Gentle sloped earth/stone entry bank on the west rim
        fillRect(g, 0x6f6048, sr.x - 3, sr.y, 12, sr.height);
        fillRect(g, 0x8e7c5f, sr.x - 2, sr.y + 2, 7, sr.height - 4);
      } else if (shore.material === 'wood' || shore.aid === 'fixed') {
        // Warm rough wooden escape ramp (Ausstiegshilfe!) with cleats protruding into the water!
        const rampX = sr.x - 18;
        const rampW = 24;
        fillRect(g, 0x47321f, rampX, sr.y + 2, rampW, sr.height - 4);
        fillRect(g, 0x8e6741, rampX + 1, sr.y + 3, rampW - 2, sr.height - 6);
        // Horizontal wooden grip cleats for hedgehog paws
        for (let cx = rampX + 3; cx < rampX + rampW - 2; cx += 5) {
          fillRect(g, 0x573822, cx + 1, sr.y + 5, 3, sr.height - 8);
          fillRect(g, 0xc99c62, cx, sr.y + 4, 2, sr.height - 8);
        }
        // Bright subtle arrow cue on eastern land exit
        const midY = Math.round(sr.y + sr.height / 2);
        fillRect(g, 0xf2dc8c, sr.x + 7, midY - 1, 5, 2, 0.9);
      }
    }
  }
}

function drawUnsuitableShelters(
  scene: Phaser.Scene,
  spots: readonly UnsuitableShelterSpotDef[]
): void {
  for (const spot of spots) {
    const g = scene.add.graphics().setDepth(spot.y - 2);
    boundDrawing(g, { x: spot.x, y: spot.y, width: 0, height: 0 }, 48);
    if (spot.kind === 'open_grass') {
      // Soft pressed-grass patch (subtle pixel texture, no artificial wireframe ellipse).
      g.fillStyle(0x284122, 0.2).fillEllipse(spot.x, spot.y + 1, 34, 16);
      g.fillStyle(0x6e9850, 0.22).fillEllipse(spot.x, spot.y, 28, 12);
      for (let i = -2; i <= 2; i++) {
        fillRect(g, 0x5c8442, spot.x + i * 7, spot.y - 4 + (i % 2) * 2, 2, 6);
        fillRect(g, 0x90b35e, spot.x + i * 7 + 1, spot.y - 6 + (i % 2) * 2, 1, 4);
      }
    } else if (spot.kind === 'noisy_yard') {
      // Sparse decorative bush right beside the noisy patio/doghouse
      g.fillStyle(0x2d241b, 0.24).fillEllipse(spot.x, spot.y + 2, 32, 14);
      drawRosette(g, spot.x - 7, spot.y - 3, true);
      drawRosette(g, spot.x + 6, spot.y - 5, false);
      drawRosette(g, spot.x, spot.y, true);
    } else {
      g.fillStyle(0x1f363d, 0.42).fillEllipse(spot.x, spot.y + 2, 46, 24);
      g.fillStyle(0x284757, 0.58).fillEllipse(spot.x, spot.y + 1, 42, 21);
      g.fillStyle(0x4b7a8c, 0.5).fillEllipse(spot.x - 4, spot.y, 28, 13);
      g.fillStyle(0x98cad6, 0.48).fillRect(spot.x - 10, spot.y - 2, 8, 2);
      g.fillStyle(0x98cad6, 0.36).fillRect(spot.x + 4, spot.y + 3, 6, 1);
    }
  }
}

function drawInspectableSpots(
  scene: Phaser.Scene,
  spots: readonly InspectableSpotDef[]
): void {
  for (const spot of spots) {
    const g = scene.add.graphics().setDepth(spot.y - 1);
    boundDrawing(g, { x: spot.x, y: spot.y, width: 0, height: 0 }, 48);
    if (spot.kind === 'fallen_apples') {
      const offsets: Array<[number, number, number]> = [
        [-10, -4, 0xc74238],
        [4, -8, 0xd96b38],
        [11, 2, 0xb83a34],
        [-3, 6, 0xe0a142],
        [-14, 5, 0xc4483a]
      ];
      for (const [ox, oy, col] of offsets) {
        g.fillStyle(0x162418, .55).fillEllipse(spot.x + ox + 1, spot.y + oy + 3, 10, 4);
        drawApple(g, spot.x + ox, spot.y + oy, col, ox < 0);
      }
    } else if (spot.kind === 'milk_bowl' || spot.kind === 'water_bowl') {
      drawBowl(g, spot.x, spot.y, spot.kind === 'milk_bowl');
    } else if (spot.kind === 'poison_beet') {
      // Neat garden soil patch scattered with unmistakable blue slug pellets (Schneckenkorn!)
      fillRect(g, 0x453525, spot.x - 26, spot.y - 14, 52, 28);
      fillRect(g, 0x5c4732, spot.x - 24, spot.y - 12, 48, 24);
      for (let i = 0; i < 48; i++) {
        const seed = hash2d(spot.x + i, spot.y - i);
        const x = spot.x - 23 + seed % 44, y = spot.y - 11 + (seed >>> 8) % 21;
        fillRect(g, 0x39251d, x, y, 3, 2);
        fillRect(g, 0x89613e, x, y, 2, 1);
      }
      for (const dx of [-16, 0, 16]) drawRosette(g, spot.x + dx, spot.y - 5, dx === 0);
      // Bright blue chemical slug-pellet grains!
      const pellets: Array<[number, number]> = [
        [-20, 4], [-12, -2], [-6, 8], [2, 3], [10, -4], [18, 6], [-15, 7], [12, 8], [0, -9]
      ];
      for (const [px, py] of pellets) {
        fillRect(g, 0x1b315e, spot.x + px, spot.y + py + 1, 3, 2);
        fillRect(g, 0x3b96f5, spot.x + px, spot.y + py, 2, 2);
        fillRect(g, 0x9ae3ff, spot.x + px, spot.y + py, 1, 1);
      }
      // Faint toxic purple shimmer ring
      g.lineStyle(1, 0xa864e8, 0.48).strokeRect(spot.x - 26, spot.y - 14, 52, 28);
    } else if (spot.kind === 'road_curb') {
      // The inspection point marks the first paver of the lowered crossing.
      g.setDepth(3);
      fillRect(g, 0x584d43, spot.x - 3, spot.y - 12, 6, 24);
      fillRect(g, 0xb9aa8c, spot.x - 3, spot.y - 11, 2, 22);
    }
  }
}

/** Old chestnuts of different shape and colour; each tree picks one by its position. */
const CHESTNUT_SPRITES = [
  SCENERY_SPRITES.chestnutGold, SCENERY_SPRITES.chestnutAmber, SCENERY_SPRITES.chestnutAncient,
  SCENERY_SPRITES.chestnutTall, SCENERY_SPRITES.chestnutRusset, SCENERY_SPRITES.chestnutTwin,
  SCENERY_SPRITES.chestnutGreen
] as const;

/**
 * Builds the organic 2-zone garden world efficiently:
 * - Bakes seamless organic terrain, micro-flora, cast shadows, AND outer perimeter hedges
 * - Merges contiguous static colliders + renders all physical BarrierSystem obstacles
 * - Instantiates depth-sorted props, cover bushes, fallen apples, unsuitable shelter cues & fireflies
 */
/** Thousands of things, one after the other: whoever calls this may pause after each step. */
export function* buildGardenWorld(
  scene: Phaser.Scene,
  world: WorldDefinition,
  barrierSystem?: BarrierSystem,
  extraSolidColliders: readonly WorldRect[] = []
): Generator<void, BuiltGardenWorld> {
  const worldWidth = world.tilesX * world.tileSize;
  const worldHeight = world.tilesY * world.tileSize;

  const hedgeTiles = new Set<string>();
  const wallTiles = new Set<string>();
  for (const prop of world.props) {
    if (prop.tx === undefined || prop.ty === undefined) continue;
    if (prop.kind === 'hedge_block') hedgeTiles.add(`${prop.tx},${prop.ty}`);
    else if (prop.kind === 'stone_wall') wallTiles.add(`${prop.tx},${prop.ty}`);
  }

  const propAtlas = scene.textures.get(ATLAS_KEYS.PROPS);

  // 1. The organic ground and the outer hedges come in WebGL-safe 1024px chunks. The journey is
  //    far wider than any picture a phone allows, so chunks are shown around the camera as it
  //    moves and released again far behind it (see streamGround).
  const chunkCount = Math.ceil(worldWidth / GROUND_CHUNK_WIDTH);
  if (scene.textures.exists(BAKED_KEYS.GROUND)) scene.textures.remove(BAKED_KEYS.GROUND);
  const ground = new GroundPainter(world);
  const groundKey = (ci: number) => `${BAKED_GROUND_PREFIX}${worldWidth}_${ci}`;
  /** The bushes of one border for each piece of ground, back to front. Those at a seam belong to both sides. */
  const bushesOf = (border: (prop: WorldPropDef) => boolean) => {
    const pieces: WorldPropDef[][] = Array.from({ length: chunkCount }, () => []);
    for (const prop of world.props.filter(border).sort((a, b) => a.y - b.y)) {
      for (const ci of new Set([prop.x - 64, prop.x + 64].map(x => Math.floor(x / GROUND_CHUNK_WIDTH)))) pieces[ci]?.push(prop);
    }
    return pieces;
  };
  const backHedges = bushesOf(isOuterBackgroundBorder), frontHedges = bushesOf(isOuterForegroundBorder);
  // Border hedges are drawn into pictures of their own: thousands of sprites would be too many. The graphics
  // chip does it from the atlas it already has. A phone stumbles over every new picture of this kind, so
  // there are enough from the start, and those out of sight are drawn over for the hedges ahead.
  const hedgeDepth = world.tileSize * 3, hedgeHeight = hedgeDepth + 24;
  const hedgePictures: Phaser.Textures.DynamicTexture[] = [], spareHedges: Phaser.Textures.DynamicTexture[] = [];
  const addHedgePicture = (width: number, height: number) => {
    const key = BAKED_BORDER_PREFIX + hedgePictures.length;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const picture = scene.textures.addDynamicTexture(key, width, height)!;
    hedgePictures.push(picture);
    return picture;
  };
  for (let i = Math.min(chunkCount, 2 + 2 * GROUND_KEEP_CHUNKS); i > 0; i--) {
    for (const height of [hedgeDepth, hedgeHeight]) spareHedges.push(addHedgePicture(GROUND_CHUNK_WIDTH, height));
    yield;
  }
  const hedgePicture = (width: number, height: number) => {
    const spare = spareHedges.findIndex(picture => picture.width === width && picture.height === height);
    return spare < 0 ? addHedgePicture(width, height) : spareHedges.splice(spare, 1)[0]!;
  };

  const drawHedges = ({ picture, props, area }: Hedges) => {
    picture.clear();
    for (const prop of props) {
      if (prop.x < area.x - 64 || prop.x > area.x + area.width + 64) continue;
      const frameKey = resolvePropFrame(prop, hedgeTiles, wallTiles);
      if (!frameKey) continue;
      const { width, height } = propAtlas.get(frameKey);
      picture.stamp(ATLAS_KEYS.PROPS, frameKey, Math.round(prop.x - width * .5) - area.x,
        Math.round(prop.y - height * .94 - area.y), { originX: 0, originY: 0 });
    }
    picture.render();
  };

  /** Lays one piece of ground, in steps that each fit between two pictures. */
  function* layPiece(ci: number, { images, hedges }: GroundPiece): Generator<void, void> {
    const x = ci * GROUND_CHUNK_WIDTH;
    const show = (key: string, left: number, top: number, depth = 0) =>
      images.push(scene.add.image(left, top, key).setOrigin(0, 0).setDepth(depth));
    const plant = (props: readonly WorldPropDef[], area: WorldRect, depth?: number) => {
      const hedge = { props, area, picture: hedgePicture(area.width, area.height) };
      hedges.push(hedge);
      drawHedges(hedge);
      show(hedge.picture.key, area.x, area.y, depth);
    };
    addGroundTexture(scene, groundKey(ci), ground.take(ci), Math.min(GROUND_CHUNK_WIDTH, worldWidth - x), worldHeight);
    show(groundKey(ci), x, 0);
    yield;
    // Behind everything: the northern hedge and, at either end of the journey, the one across.
    plant(backHedges[ci]!, { x, y: 0, width: GROUND_CHUNK_WIDTH, height: hedgeDepth });
    const plantAcross = (left: number) => plant(backHedges[ci]!, { x: left, y: 0, width: hedgeDepth, height: worldHeight });
    if (ci === 0) plantAcross(0);
    if (ci === chunkCount - 1) plantAcross(worldWidth - hedgeDepth);
    yield;
    // In front of everything: the southern hedge.
    plant(frontHedges[ci]!, { x, y: worldHeight - hedgeHeight, width: GROUND_CHUNK_WIDTH, height: hedgeHeight }, worldHeight + 10);
  }

  const groundPieces = new Map<number, GroundPiece>();
  const layNext = (ci: number): void => {
    let piece = groundPieces.get(ci);
    if (!piece) {
      piece = { images: [], hedges: [] };
      piece.steps = layPiece(ci, piece);
      groundPieces.set(ci, piece);
    }
    if (piece.steps?.next().done) piece.steps = undefined;
  };
  const complete = (ci: number) => groundPieces.has(ci) && !groundPieces.get(ci)!.steps;
  const releaseGround = (ci: number) => {
    const piece = groundPieces.get(ci);
    for (const image of piece?.images ?? []) image.destroy();
    for (const { picture } of piece?.hedges ?? []) spareHedges.push(picture);
    scene.textures.remove(groundKey(ci));
    groundPieces.delete(ci);
  };
  const chunksIn = (viewX: number, viewWidth: number) => [
    Math.max(0, Math.floor(viewX / GROUND_CHUNK_WIDTH)),
    Math.min(chunkCount - 1, Math.floor((viewX + viewWidth) / GROUND_CHUNK_WIDTH))
  ] as const;
  function* layGround(viewX: number, viewWidth: number): Generator<void, void> {
    const [first, last] = chunksIn(viewX, viewWidth);
    for (let ci = first; ci <= last; ci++) {
      while (!complete(ci)) {
        layNext(ci);
        yield;
      }
    }
  }
  const streamGround = (viewX: number, viewWidth: number): void => {
    const [first, last] = chunksIn(viewX, viewWidth);
    // Whatever the camera sees has to be there now. The next chunk ahead or behind is prepared in
    // the background, well before the camera reaches it.
    for (let ci = first; ci <= last; ci++) while (!complete(ci)) layNext(ci);
    const ahead = [last + 1, first - 1].find(ci => ci >= 0 && ci < chunkCount && !complete(ci) &&
      Math.abs((ci + .5) * GROUND_CHUNK_WIDTH - (viewX + viewWidth / 2)) < viewWidth / 2 + GROUND_PREFETCH);
    if (ahead !== undefined && (groundPieces.has(ahead) || ground.prepare(ahead))) layNext(ahead);
    for (const ci of groundPieces.keys()) {
      if (ci < first - GROUND_KEEP_CHUNKS || ci > last + GROUND_KEEP_CHUNKS) releaseGround(ci);
    }
  };
  // A phone may take the graphics memory away from a game in the background. Phaser brings back every
  // picture that was uploaded; the hedges have to be drawn once more.
  const redrawHedges = () => {
    for (const { hedges } of groundPieces.values()) hedges.forEach(drawHedges);
  };
  scene.renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, redrawHedges);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, redrawHedges);
    // Textures outlive their scene. Whoever plays several games in a row would run out of memory.
    for (const ci of groundPieces.keys()) releaseGround(ci);
    for (const picture of hedgePictures) scene.textures.remove(picture);
  });

  // 2. Merge contiguous static colliders + barrier & water shore rects into Arcade Physics bodies
  const rawColliders: WorldRect[] = [...world.solidColliders];
  const deadwoodShelter = world.shelters.find((s) => s.id === 'shelter_deadwood_pile');
  if (deadwoodShelter) {
    rawColliders.push({
      x: deadwoodShelter.x - 30,
      y: deadwoodShelter.y - 36,
      width: 60,
      height: 22
    });
  }
  const shedShelter = world.shelters.find((s) => s.id === 'shelter_shed_hollow');
  if (shedShelter) {
    rawColliders.push({
      x: shedShelter.x - 36,
      y: shedShelter.y - 44,
      width: 72,
      height: 26
    });
  }
  const hedgehogHouse = world.shelters.find((s) => s.id === 'shelter_hedgehog_house');
  if (hedgehogHouse) {
    rawColliders.push({
      x: hedgehogHouse.x - 30,
      y: hedgehogHouse.y - 36,
      width: 60,
      height: 22
    });
  }

  const solidColliders = mergeSolidColliders(rawColliders);
  const solidGroup = scene.physics.add.staticGroup();
  for (const { x, y, width, height } of [...solidColliders, ...barrierSystem?.getCollisionRects() ?? [], ...extraSolidColliders]) {
    const zone = scene.add.zone(x + width / 2, y + height / 2, width, height).setVisible(false);
    scene.physics.add.existing(zone, true);
    solidGroup.add(zone);
    yield;
  }
  if (barrierSystem) drawWorldBarriers(scene, world.barriers, barrierSystem);
  yield;

  // 3. Render water bodies, unsuitable shelter cues & ecology inspectables
  for (const body of world.waterBodies) {
    drawWaterBodies(scene, [body]);
    yield;
  }
  drawUnsuitableShelters(scene, world.unsuitableShelters);
  drawInspectableSpots(scene, world.inspectableSpots);

  // 4. Instantiate interior & interactive 3/4 depth-sorted props
  const coverBushes: CoverBushVisual[] = [];
  const overhangingCanopies: CanopyVisual[] = [];

  for (const prop of world.props) {
    if (isOuterBackgroundBorder(prop) || isOuterForegroundBorder(prop)) continue;
    yield;

    if (prop.kind === 'compost_heap') {
      scene.add.image(prop.x, prop.y, SCENERY_SPRITES.compostHeap).setOrigin(0.5, 1).setDepth(prop.y);
      continue;
    }
    if (prop.kind === 'landmark') {
      // Journey landmarks and horizontal runs of dry stone wall along the stretches.
      const key = prop.sprite as ScenerySprite | undefined;
      if (!key || !scene.textures.exists(key)) continue;
      if (prop.runWidth) {
        drawSceneryRun(scene, key, prop.x - prop.runWidth / 2, prop.x + prop.runWidth / 2, prop.y, prop.runHeight ?? 20);
      } else {
        const frame = scene.textures.getFrame(key);
        const image = scene.add.image(prop.x, prop.y, key).setOrigin(0.5, (frame.height - 2) / frame.height)
          .setFlipX(Boolean(prop.flipX)).setDepth(prop.y);
        // The great linden's crown fades like a tree's while the hedgehog walks behind it.
        if (key === SCENERY_SPRITES.giantLinden) {
          overhangingCanopies.push({
            sprite: image,
            canopyZone: { x: prop.x - 160, y: prop.y - 300, width: 320, height: 268 }
          });
        }
      }
      continue;
    }
    const frameKey = resolvePropFrame(prop, hedgeTiles, wallTiles);
    if (!frameKey) continue;

    const chestnut = prop.treeSpecies === 'chestnut';
    const speciesSpriteMap: Partial<Record<NonNullable<WorldPropDef['treeSpecies']>, string>> = {
      apple: SCENERY_SPRITES.appleTree,
      apple_grand: SCENERY_SPRITES.appleTreeGrand,
      pear: SCENERY_SPRITES.pearTree,
      plum: SCENERY_SPRITES.plumTree,
      quince: SCENERY_SPRITES.quinceTree,
      cherry: SCENERY_SPRITES.cherryTreeOld,
      larch: SCENERY_SPRITES.larchTree,
      spruce: SCENERY_SPRITES.spruceTree,
      scots_pine: SCENERY_SPRITES.scotsPine,
      beech: SCENERY_SPRITES.beechTree,
      birch: SCENERY_SPRITES.birchTree,
      valley_oak: SCENERY_SPRITES.valleyOak,
      willow: SCENERY_SPRITES.willowTree,
      alder: SCENERY_SPRITES.alderTree,
      poplar: SCENERY_SPRITES.poplarTree,
      ash: SCENERY_SPRITES.ashTree,
      silver_poplar: SCENERY_SPRITES.silverPoplar,
      bird_cherry: SCENERY_SPRITES.birdCherry
    };
    const treeKey = chestnut
      ? CHESTNUT_SPRITES[hash2d(prop.x >> 5, prop.y >> 5) % CHESTNUT_SPRITES.length]!
      : prop.treeSpecies ? (speciesSpriteMap[prop.treeSpecies] ?? null) : null;
    const sprite = treeKey ? scene.add.image(prop.x, prop.y, treeKey)
      : scene.add.image(prop.x, prop.y, ATLAS_KEYS.PROPS, frameKey);
    if (chestnut) {
      sprite.setScale(.91 + (hash2d(prop.y, prop.x) % 6)*.04).setFlipX(prop.x % 3 === 0);
    } else if (prop.kind === 'garden_tree') {
      if (prop.treeScale && prop.treeScale !== 1) sprite.setScale(prop.treeScale);
      if (prop.flipX) sprite.setFlipX(true);
    }

    if (prop.kind === 'garden_tree') {
      const oak = prop.id === owlOak.id;
      sprite.setOrigin(0.5, oak ? owlOak.rootY / owlOak.height : 0.94);
      sprite.setDepth(prop.y);
      overhangingCanopies.push({
        sprite,
        canopyZone: oak ? {
          x: prop.x - 145, y: prop.y - 272, width: 280, height: 260
        } : {
          x: prop.x - sprite.displayWidth*.46,
          y: prop.y - sprite.displayHeight*.92,
          width: sprite.displayWidth*.92,
          height: sprite.displayHeight*.77
        }
      });
    } else if (prop.kind === 'cottage_window') {
      sprite.setOrigin(0.5, 0.96);
      sprite.setDepth(prop.y + 4);
    } else if (prop.kind === 'lantern_post') {
      sprite.setOrigin(0.5, 0.93);
      sprite.setDepth(prop.y);
    } else if (prop.isCover && prop.collider) {
      sprite.setOrigin(0.5, 0.88);
      sprite.setDepth(prop.y + 4);
      coverBushes.push({ sprite, zone: prop.collider });
    } else if (prop.kind === 'grass_tuft') {
      sprite.setOrigin(0.5, 0.88);
      sprite.setDepth(prop.y);
    } else {
      sprite.setOrigin(0.5, 0.94);
      sprite.setDepth(prop.y);
    }
  }

  // 5. Gentle ambient nocturnal fireflies. The journey is fifty screens long, so they only glow around the one in view.
  // Every place that can come into view while a firefly lives is part of their strip already when it appears.
  const strip = Math.min(FIREFLY_STRIP, worldWidth - 192);
  const fireflyEmitter = scene.add.particles(0, 0, FX_KEYS.PARTICLE_SOFT, {
    x: {
      onEmit: () => Phaser.Math.Clamp(scene.cameras.main.midPoint.x - strip / 2, 96, worldWidth - 96 - strip) +
        Math.random() * strip
    },
    y: { min: 96, max: worldHeight - 96 },
    lifespan: { min: 3200, max: 5600 },
    speedX: { min: -7, max: 7 },
    speedY: { min: -9, max: 4 },
    scale: { start: 0.35, end: 0.1 },
    alpha: {
      onEmit: () => 0,
      onUpdate: (_particle, _key, t) => Math.sin(t * Math.PI) * 0.72
    },
    tint: [0xe8f593, 0xffe48f, 0xc3eb9b],
    // As many to a stretch of ground as in the original garden, which was 6528 px long.
    frequency: 260 * 6528 / strip,
    quantity: 1,
    maxParticles: Math.round(34 * strip / 6528)
  });
  fireflyEmitter.setDepth(2150);

  return {
    streamGround,
    layGround,
    solidGroup,
    coverBushes,
    overhangingCanopies,
    fireflyEmitter,
    solidColliders
  };
}
