import { PixelPen, type RectPen } from '../world/PixelPen';
import { inLarchMeadow, LARCH_MEADOW } from './MandlnStory';
import { DECK, KARER_LAKE, LATEMAR } from './KarerStory';
import { BENDS } from './WestStory';
import type { LakeShape } from './MountainLake';
import { inLake, JETTY, PRAGS_LAKE, SEEKOFEL } from './PragserStory';
import {
  BZ_WORLD_HEIGHT,
  BZ_WORLD_WIDTH,
  buildBeutezugWorld,
  type BeutezugWorldData
} from './BeutezugWorld';

/**
 * Pure, DOM-free & Phaser-free 1:1 studio pixel-art chunk baker for IGEL & STONEY (Year 2).
 * Runs identically inside `helper.worker.ts` (off the main thread!) or on the main thread as fallback.
 *
 * 512×1280 chunks (2.6 MB RGBA each) bake in ~18-28ms, keep GPU textures power-of-two wide,
 * and never duplicate the full pixel buffer (using a compact 160 KB 2×2 surface-tag array).
 */
export const BZ_TERRAIN_CHUNK_WIDTH = 512;
export const BZ_TERRAIN_TOTAL_CHUNKS = Math.ceil(BZ_WORLD_WIDTH / BZ_TERRAIN_CHUNK_WIDTH);
const STEP = 2;
const SKY_BOTTOM = 162;

// Compact 1-byte surface tags stored per 2×2 cell (replaces 5.2 MB full-frame pixels.slice()!)
const SURF_GRASS = 0;
const SURF_PATH = 1;
const SURF_PATIO = 2;
const SURF_GRAVEL = 3;
const SURF_LEAF = 4;
const SURF_YARD = 5;
const SURF_WATER = 6;

// --- Deterministic Value Noise & Cached Row Evaluators ---

const INV_U32 = 1 / 4294967295;
const INV_255 = 1 / 255;

function hashInt(x: number, y: number, seed: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) * INV_U32;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2d(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smoothstep(x - xi);
  const yf = smoothstep(y - yi);
  const v00 = hashInt(xi, yi, seed);
  const v10 = hashInt(xi + 1, yi, seed);
  const v01 = hashInt(xi, yi + 1, seed);
  const v11 = hashInt(xi + 1, yi + 1, seed);
  const a = v00 + (v10 - v00) * xf;
  const b = v01 + (v11 - v01) * xf;
  return a + (b - a) * yf;
}

class NoiseRows {
  private readonly cells: Int32Array;
  private readonly blends: Float32Array;
  private readonly corners: Float32Array;
  private readonly firstCell: number;
  private readonly out: Float32Array;
  private upper: Float32Array;
  private lower: Float32Array;
  private line = NaN;

  constructor(x0: number, samples: number, step: number, scale: number, private readonly seed: number) {
    this.cells = new Int32Array(samples);
    this.blends = new Float32Array(samples);
    this.out = new Float32Array(samples);
    this.upper = new Float32Array(samples);
    this.lower = new Float32Array(samples);
    const first = Math.floor(x0 * scale);
    this.firstCell = first;
    for (let i = 0; i < samples; i++) {
      const sx = (x0 + i * step) * scale;
      const cell = Math.floor(sx);
      this.cells[i] = cell - first;
      const t = sx - cell;
      this.blends[i] = t * t * (3 - 2 * t);
    }
    this.corners = new Float32Array((this.cells[samples - 1] ?? 0) + 2);
  }

  private fill(line: Float32Array, yi: number): void {
    const { cells, blends, corners, firstCell, seed } = this;
    const yTerm = (Math.imul(yi, 668265263) + Math.imul(seed, 1442695041)) | 0;
    const clen = corners.length;
    for (let c = 0; c < clen; c++) {
      let n = (Math.imul(firstCell + c, 374761393) + yTerm) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      corners[c] = ((n ^ (n >>> 16)) >>> 0) * INV_U32;
    }
    const len = line.length;
    for (let i = 0; i < len; i++) {
      const ci = cells[i]!;
      const left = corners[ci]!;
      line[i] = left + (corners[ci + 1]! - left) * blends[i]!;
    }
  }

  row(y: number): Float32Array {
    const yi = Math.floor(y);
    if (yi !== this.line) {
      if (yi === this.line + 1) {
        const tmp = this.upper;
        this.upper = this.lower;
        this.lower = tmp;
      } else {
        this.fill(this.upper, yi);
      }
      this.fill(this.lower, yi + 1);
      this.line = yi;
    }
    const { upper, lower, out } = this;
    const t = y - yi;
    const blendY = t * t * (3 - 2 * t);
    const len = out.length;
    for (let i = 0; i < len; i++) out[i] = upper[i]! + (lower[i]! - upper[i]!) * blendY;
    return out;
  }
}

class FbmRows {
  private readonly coarse: NoiseRows;
  private readonly middle: NoiseRows;
  private readonly fine: NoiseRows | null;
  private readonly out: Float32Array;

  constructor(x0: number, samples: number, step: number, private readonly scale: number, seed: number, octaves: 2 | 3 = 3) {
    this.coarse = new NoiseRows(x0, samples, step, scale, seed);
    this.middle = new NoiseRows(x0, samples, step, scale * 2.13, seed + 17);
    this.fine = octaves === 3 ? new NoiseRows(x0, samples, step, scale * 4.31, seed + 37) : null;
    this.out = new Float32Array(samples);
  }

  row(py: number): Float32Array {
    const y = py * this.scale;
    const { out, fine } = this;
    const coarse = this.coarse.row(y);
    const middle = this.middle.row(y * 2.13);
    const len = out.length;
    if (fine) {
      const f = fine.row(y * 4.31);
      for (let i = 0; i < len; i++) {
        out[i] = coarse[i]! * 0.62 + middle[i]! * 0.27 + f[i]! * 0.11;
      }
    } else {
      for (let i = 0; i < len; i++) {
        out[i] = coarse[i]! * 0.68 + middle[i]! * 0.32;
      }
    }
    return out;
  }
}

function rgbToAbgr(hex: number): number {
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  return ((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

function mixRgb(a: number, b: number, t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  return (
    (Math.round(ar + (br - ar) * u) << 16) |
    (Math.round(ag + (bg - ag) * u) << 8) |
    Math.round(ab + (bb - ab) * u)
  );
}

// --- Year-1 Studio Ground Palettes ---

const PAL = {
  pathHi: rgbToAbgr(0x88684b),
  pathMidHi: rgbToAbgr(0x785a41),
  pathMid: rgbToAbgr(0x6b4f39),
  pathDark: rgbToAbgr(0x5d4430),
  rimSoil: rgbToAbgr(0x4e3c29),
  rimGrass: rgbToAbgr(0x355031),
  mossHi: rgbToAbgr(0x638445),
  mossMid: rgbToAbgr(0x51723b),
  mossDark: rgbToAbgr(0x3c5f36),
  leafHi: rgbToAbgr(0x61462d),
  leafMid: rgbToAbgr(0x4e3925),
  leafDark: rgbToAbgr(0x3e2d1d),
  bareHi: rgbToAbgr(0x594632),
  bareDark: rgbToAbgr(0x4a3a29),
  bareRimA: rgbToAbgr(0x464d31),
  bareRimB: rgbToAbgr(0x365634),
  // Stark pale crushed gravel (used strictly for Elon Maus's sterile anti-nature Meran Villa!)
  gravelHi: rgbToAbgr(0x9ca4a8),
  gravelMid: rgbToAbgr(0x7e878c),
  gravelDark: rgbToAbgr(0x636c72),
  // Warm Alpine porphyry / flagstone plaza (Bozen Lauben, Meran Tappeinerweg, Glurns Tor, Villa Sonnenschein)
  patioShade: rgbToAbgr(0x6c675f),
  patioCurb: rgbToAbgr(0x4a463d),
  settJoint: rgbToAbgr(0x4d463e),
  settShade: rgbToAbgr(0x5f544c),
  settRed: rgbToAbgr(0x7a655b),
  settGrey: rgbToAbgr(0x736d64),
  settViolet: rgbToAbgr(0x6e6060),
  settOchre: rgbToAbgr(0x847259),
  settHi: rgbToAbgr(0x8e7d6e),
  // Warm packed alpine courtyard earth & mossy turf blends (replaces cold noisy grey boxes!)
  yardHi: rgbToAbgr(0x766248),
  yardMid: rgbToAbgr(0x65543e),
  yardShade: rgbToAbgr(0x534534),
  yardDark: rgbToAbgr(0x453a2d),
  // Trodden Pustertal fest-meadow / woodchip ground under Zeltfest & Biathlon
  festHi: rgbToAbgr(0x69673c),
  festMid: rgbToAbgr(0x585934),
  festShade: rgbToAbgr(0x474a2c),
  festDark: rgbToAbgr(0x3a3e27)
} as const;

const BIOME_RESCHEN = 0;
const BIOME_VINSCHGAU = 1;
const BIOME_MERAN = 2;
const BIOME_KALTERN = 3;
const BIOME_EISACKTAL = 4;
const BIOME_PUSTERTAL = 5;
const BIOME_SEXTEN = 6;

const BIOME_TONES_ARR: readonly Uint32Array[] = [
  Uint32Array.from([0x1c2b26, 0x25382e, 0x324735, 0x46593b, 0x5d6d46].map(rgbToAbgr)), // reschensee
  Uint32Array.from([0x45452c, 0x5a5732, 0x716a3a, 0x8a7f45, 0xa39352].map(rgbToAbgr)), // vinschgau
  Uint32Array.from([0x24452e, 0x2e5634, 0x3a6638, 0x4a763c, 0x5b8541].map(rgbToAbgr)), // meran
  Uint32Array.from([0x364428, 0x48562d, 0x5d6733, 0x74773b, 0x8d8946].map(rgbToAbgr)), // kaltern
  Uint32Array.from([0x223328, 0x2d4332, 0x384f34, 0x4a5a30, 0x626a38].map(rgbToAbgr)), // eisacktal
  Uint32Array.from([0x21462f, 0x2a5734, 0x356a3a, 0x437c3f, 0x548e45].map(rgbToAbgr)), // pustertal
  Uint32Array.from([0x223d2e, 0x2c4e33, 0x395e37, 0x496d3b, 0x5c7f41].map(rgbToAbgr))  // sexten
];

const HAY_TONES = Uint32Array.from([0x36472a, 0x4b5c2c, 0x626e31, 0x78803e, 0x9a934c].map(rgbToAbgr));
const LARCH_TONES = Uint32Array.from([0x3d4427, 0x51542b, 0x686432, 0x7f753a, 0x99884a].map(rgbToAbgr));
const NEEDLE_TONES = Uint32Array.from([0x6b4a22, 0x8a5f28].map(rgbToAbgr));
const SEEPAGE_TONES = Uint32Array.from([0x23472d, 0x2f5a34, 0x3d6d3a, 0x4e7f40, 0x649147].map(rgbToAbgr));
const SOIL_TONES = Uint32Array.from([0x2a1d16, 0x3a2a1e, 0x4b3626, 0x5f4630].map(rgbToAbgr));

const SKY_STOPS: readonly { x: number; top: number; mid: number; horizon: number; mtnFar: number; mtnNear: number }[] = [
  { x: 900, top: 0x091524, mid: 0x183450, horizon: 0x497ea6, mtnFar: 0x1a344c, mtnNear: 0x102130 },
  { x: 3300, top: 0x1a201a, mid: 0x49442e, horizon: 0xebb15c, mtnFar: 0x3e3a30, mtnNear: 0x21241c },
  { x: 5850, top: 0x14212c, mid: 0x453b54, horizon: 0xdd7c90, mtnFar: 0x343044, mtnNear: 0x1a202a },
  { x: 8300, top: 0x12222f, mid: 0x3b3d54, horizon: 0xd97d8e, mtnFar: 0x2e3545, mtnNear: 0x16222c },
  { x: 10700, top: 0x181b25, mid: 0x3e3942, horizon: 0xd68e56, mtnFar: 0x312e36, mtnNear: 0x1a1e22 },
  { x: 13100, top: 0x122224, mid: 0x2c4a48, horizon: 0xa6a86a, mtnFar: 0x253c3d, mtnNear: 0x142423 },
  { x: 15600, top: 0x111c2b, mid: 0x46344c, horizon: 0xd97588, mtnFar: 0x3c3244, mtnNear: 0x18212b }
];

function sampleSky(wx: number) {
  if (wx <= SKY_STOPS[0]!.x) return SKY_STOPS[0]!;
  const last = SKY_STOPS[SKY_STOPS.length - 1]!;
  if (wx >= last.x) return last;
  for (let i = 1; i < SKY_STOPS.length; i++) {
    const a = SKY_STOPS[i - 1]!;
    const b = SKY_STOPS[i]!;
    if (wx <= b.x) {
      const t = smoothstep((wx - a.x) / (b.x - a.x));
      return {
        top: mixRgb(a.top, b.top, t),
        mid: mixRgb(a.mid, b.mid, t),
        horizon: mixRgb(a.horizon, b.horizon, t),
        mtnFar: mixRgb(a.mtnFar, b.mtnFar, t),
        mtnNear: mixRgb(a.mtnNear, b.mtnNear, t)
      };
    }
  }
  return last;
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function waalCenterY(wx: number): number {
  return 622 + Math.round(Math.sin(wx * 0.0055) * 4 + Math.cos(wx * 0.013) * 2);
}

export function reschenShoreY(wx: number): number {
  return 390 + Math.round(Math.sin(wx * 0.011) * 7 + Math.cos(wx * 0.026) * 4);
}

export function kalternShoreY(wx: number): number {
  return 1120 + Math.round(Math.sin(wx * 0.01) * 7 + Math.cos(wx * 0.024) * 4);
}

export function beutezugChunksAround(worldX: number, viewWidth = 1280): number[] {
  const viewX = Math.max(0, Math.min(BZ_WORLD_WIDTH - viewWidth, worldX - viewWidth / 2));
  const c0 = Math.max(0, Math.floor((viewX - 256) / BZ_TERRAIN_CHUNK_WIDTH));
  const c1 = Math.min(BZ_TERRAIN_TOTAL_CHUNKS - 1, Math.floor((viewX + viewWidth + 256) / BZ_TERRAIN_CHUNK_WIDTH));
  const out: number[] = [];
  for (let c = c0; c <= c1; c++) out.push(c);
  return out;
}

// --- Organic Catmull-Rom Trails ---

type Knot = readonly [x: number, y: number, radius: number];

let cachedWorld: BeutezugWorldData | null = null;
let cachedTrails: Knot[][] | null = null;

function getSharedWorldAndTrails(world?: BeutezugWorldData): { world: BeutezugWorldData; trails: readonly Knot[][] } {
  if (world) {
    if (cachedWorld !== world || !cachedTrails) {
      cachedWorld = world;
      cachedTrails = buildBeutezugTrails(world);
    }
    return { world: cachedWorld, trails: cachedTrails };
  }
  if (!cachedWorld || !cachedTrails) {
    cachedWorld = buildBeutezugWorld();
    cachedTrails = buildBeutezugTrails(cachedWorld);
  }
  return { world: cachedWorld, trails: cachedTrails };
}

function buildBeutezugTrails(world: BeutezugWorldData): Knot[][] {
  const trails: Knot[][] = [];

  // 1. Gently meandering East-West South Tyrol valley road (nudged slightly south in Vinschgau clear of the Waal)
  const mainRoad: Knot[] = [];
  for (let x = 20; x <= BZ_WORLD_WIDTH - 20; x += 320) {
    const dy = Math.round(Math.sin(x * 0.0021) * 14 + Math.cos(x * 0.0054) * 7);
    const vinschgauShift = x > 2020 && x < 4580 ? 18 : 0;
    mainRoad.push([x, 660 + dy + vinschgauShift, 28]);
  }
  trails.push(mainRoad);

  // 2. Northern terrace footpath (skips Reschensee open water)
  const northLane: Knot[] = [];
  for (let x = 2080; x <= BZ_WORLD_WIDTH - 120; x += 340) {
    const dy = Math.round(Math.cos(x * 0.0028) * 10 + Math.sin(x * 0.0063) * 5);
    northLane.push([x, 316 + dy, 16]);
  }
  trails.push(northLane);

  // The Pragser Wildsee lies across this path: it turns down to the road before the water and goes on behind the border.
  const cut = northLane.findIndex(k => k[0] > 13300);
  trails.push(northLane.splice(northLane.findIndex(k => k[0] > 14300)));
  northLane.splice(cut);
  northLane.push([13396, 336, 15], [13422, 430, 13], [13420, 540, 13], [13440, 650, 14]);
  trails.push([[JETTY.x, JETTY.foot - 4, 11], [JETTY.x + 6, 594, 13], [JETTY.x - 4, 655, 15]]);
  // The same path makes room for the Karersee: it ends on the square in Bozen and begins again at the Buschenschank.
  const east = northLane.splice(northLane.findIndex(k => k[0] > 10440));
  northLane.splice(northLane.findIndex(k => k[0] > 9900));
  northLane.push([9922, 322, 14]);
  trails.push([[10452, 322, 13], ...east]);
  const deckX = (DECK.left + DECK.right) / 2;
  trails.push([[deckX, DECK.bottom - 2, 16], [deckX + 7, 572, 13], [deckX - 5, 655, 15]]);

  // The places of the stamp pass: a few steps from the path to each of them, and six bends that lead nowhere but up.
  trails.push(
    [[6440, 318, 13], [6446, 350, 11], [6440, 392, 13]],
    [[5404, 658, 13], [5398, 630, 12], [5400, 610, 14]],
    [[4866, 322, 12], [4880, 362, 11], [4900, 410, 14], [4940, 418, 12]],
    [[4190, 548, 12], [4250, 562, 12], [4320, 568, 14], [4392, 568, 15]],
    [[2236, 320, 12], [2230, 360, 11], [2236, 420, 14]],
    [[1682, 500, 12], [1716, 512, 12], [1744, 510, 13]],
    [[3660, 590, 12], [3700, 588, 9], ...BENDS.map((b, i): Knot => [b.x + (i % 2 ? -6 : 6), b.y - 2, 8]), [3724, 360, 9], [3740, 320, 11]]
  );

  // 3. Southern parking & orchard lane
  const southLane: Knot[] = [];
  for (let x = 140; x <= BZ_WORLD_WIDTH - 120; x += 340) {
    const dy = Math.round(Math.sin(x * 0.0025 + 1.2) * 11 + Math.cos(x * 0.0059) * 5);
    southLane.push([x, 922 + dy, 18]);
  }
  trails.push(southLane);

  // 4. Organic vertical cross-lanes + worn spurs to safehouses, tunnels, gates, gaps & Hehler booths
  for (const r of world.regions) {
    const span = r.xMax - r.xMin;
    const yTop = r.id === 'reschensee' ? 425 : 316;
    for (const frac of [0.16, 0.5, 0.84]) {
      const cx = Math.round(r.xMin + span * frac);
      if (inLake(cx, 400)) {
        trails.push([[cx, 660, 14], [cx - 10, 790, 13], [cx + 6, 922, 13]]);
        continue;
      }
      trails.push([
        [cx - 8, yTop, 12],
        [cx + 10, Math.round((yTop + 660) / 2), 13],
        [cx, 660, 14],
        [cx - 10, 790, 13],
        [cx + 6, 922, 13]
      ]);
    }
    trails.push([
      [r.safehouse.x - 16, r.safehouse.y + 8, 15],
      [r.safehouse.x + 18, r.safehouse.y + 4, 14]
    ]);
    trails.push([
      [r.tunnel.x, 922, 12],
      [r.tunnel.x + 8, Math.round((922 + r.tunnel.y) / 2), 12],
      [r.tunnel.x, r.tunnel.y, 15]
    ]);
  }
  for (const w of world.walls) {
    if (!w.gateId) continue;
    const gx = w.x + w.w / 2;
    const gy = w.y + w.h / 2;
    if (w.h > w.w) {
      trails.push([[gx - 42, gy, 14], [gx, gy, 16], [gx + 52, gy, 15]]);
    } else {
      trails.push([[gx, gy - 44, 14], [gx, gy, 16], [gx, gy + 54, 15]]);
    }
  }
  for (const g of world.gaps) {
    trails.push([[g.x, g.y - 24, 10], [g.x, g.y, 12], [g.x, g.y + 24, 10]]);
  }
  for (const h of world.hehlers) {
    trails.push([[h.x, 668, 12], [h.x, h.y, 17]]);
  }
  return trails;
}

function rasterizeTrailSegment(
  mask: Uint8Array,
  cols: number,
  rows: number,
  first: number,
  sx0: number,
  sy0: number,
  r0: number,
  sx1: number,
  sy1: number,
  r1: number
): void {
  const maxReach = (r0 > r1 ? r0 : r1) + 12;
  const dx = sx1 - sx0;
  const dy = sy1 - sy0;
  const dr = r1 - r0;
  const len2 = dx * dx + dy * dy;
  const invLen2 = len2 > 1e-6 ? 1 / len2 : 0;

  const minX = sx0 < sx1 ? sx0 : sx1;
  const maxX = sx0 > sx1 ? sx0 : sx1;
  const minY = sy0 < sy1 ? sy0 : sy1;
  const maxY = sy0 > sy1 ? sy0 : sy1;
  const left = Math.max(first, Math.floor((minX - maxReach) / STEP));
  const right = Math.min(first + cols, Math.ceil((maxX + maxReach) / STEP));
  const top = Math.max(0, Math.floor((minY - maxReach) / STEP));
  const bottom = Math.min(rows, Math.ceil((maxY + maxReach) / STEP));

  for (let j = top; j < bottom; j++) {
    const cy = (j + 0.5) * STEP;
    const py0 = cy - sy0;
    const py0dy = py0 * dy;
    const rowBase = j * cols - first;
    for (let l = left; l < right; l++) {
      const idx = rowBase + l;
      if (mask[idx] === 255) continue;
      const cx = (l + 0.5) * STEP;
      const px0 = cx - sx0;
      let s = (px0 * dx + py0dy) * invLen2;
      if (s < 0) s = 0;
      else if (s > 1) s = 1;
      const rx = px0 - dx * s;
      const ry = py0 - dy * s;
      const d2 = rx * rx + ry * ry;
      const r = r0 + dr * s;
      const reach = r + 11.7;
      if (d2 >= reach * reach) continue;
      const fullR = r - 11.55;
      if (fullR > 0 && d2 <= fullR * fullR) {
        mask[idx] = 255;
        continue;
      }
      const coverage = 128 + (r - Math.sqrt(d2)) * 11;
      if (coverage > mask[idx]!) mask[idx] = coverage >= 255 ? 255 : coverage | 0;
    }
  }
}

function rasterizeTrailMask(
  trails: readonly Knot[][],
  x0: number,
  x1: number,
  height: number,
  scratchMask?: Uint8Array
): Uint8Array {
  const first = Math.floor(x0 / STEP);
  const cols = Math.ceil(x1 / STEP) - first;
  const rows = Math.ceil(height / STEP);
  const needed = cols * rows;
  const mask = scratchMask && scratchMask.length >= needed ? scratchMask.subarray(0, needed) : new Uint8Array(needed);
  if (scratchMask) mask.fill(0);
  for (let ti = 0; ti < trails.length; ti++) {
    const knots = trails[ti]!;
    for (let k = 1; k < knots.length; k++) {
      const b = knots[k - 1]!;
      const c = knots[k]!;
      const a = knots[k - 2] ?? b;
      const d = knots[k + 1] ?? c;
      const slack = (Math.abs(c[0] - a[0]) + Math.abs(d[0] - b[0])) * 0.25 + (b[2] > c[2] ? b[2] : c[2]) + 14;
      if ((b[0] > c[0] ? b[0] : c[0]) + slack < x0 || (b[0] < c[0] ? b[0] : c[0]) - slack > x1) continue;

      const segs = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 40));
      let sx0 = b[0];
      let sy0 = b[1];
      let r0 = b[2];
      const cax = c[0] - a[0];
      const cay = c[1] - a[1];
      const dbx = d[0] - b[0];
      const dby = d[1] - b[1];
      const cbx = c[0] - b[0];
      const cby = c[1] - b[1];

      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const u = 1 - t;
        const smooth = t * t * (3 - 2 * t);
        const h = 0.5 * t * u;
        const sx1 = b[0] + cbx * smooth + h * (u * cax - t * dbx);
        const sy1 = b[1] + cby * smooth + h * (u * cay - t * dby);
        const r1 = b[2] * u + c[2] * t;
        const maxReach = (r0 > r1 ? r0 : r1) + 12;
        if ((sx0 > sx1 ? sx0 : sx1) + maxReach >= x0 && (sx0 < sx1 ? sx0 : sx1) - maxReach <= x1) {
          rasterizeTrailSegment(mask, cols, rows, first, sx0, sy0, r0, sx1, sy1, r1);
        }
        sx0 = sx1;
        sy0 = sy1;
        r0 = r1;
      }
    }
  }
  return mask;
}

// --- Contextual Regional Ground Pads (warm courtyards, plazas, vineyards, sterile Meran villa) ---

const PAD_NONE = 0;
const PAD_PATIO = 1;
const PAD_GRAVEL = 2;
const PAD_LEAF_BED = 3;
const PAD_MOSS = 4;
const PAD_SOIL = 5;
const PAD_ALPINE_YARD = 6;
const PAD_FEST_MEADOW = 7;
const PAD_LARCH_MEADOW = 8;

interface GroundPad {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: number;
  margin: number;
  sharp?: boolean;
}

const GROUND_PADS: readonly GroundPad[] = [
  // Sexten Almhütte: warm alpine courtyard earth (softly feathered into Dolomites pasture) + mossy safehouse hollow
  { x0: 15285, y0: 325, x1: 15755, y1: 595, kind: PAD_ALPINE_YARD, margin: 30 },
  { x0: 16120, y0: 610, x1: 16320, y1: 715, kind: PAD_MOSS, margin: 30 },
  // Pustertal: warm farmyard courtyard + trodden grass/woodchip Zeltfest & Biathlon meadow!
  { x0: 12825, y0: 415, x1: 13335, y1: 705, kind: PAD_ALPINE_YARD, margin: 30 },
  // The Bauerngarten in the west: dug beds behind a wattle fence
  { x0: 12004, y0: 372, x1: 12376, y1: 596, kind: PAD_SOIL, margin: 12 },
  { x0: 11975, y0: 785, x1: 12725, y1: 930, kind: PAD_FEST_MEADOW, margin: 30 },
  // Eisacktal Bozen: weathered Alpine porphyry plaza around Ötzi-Museum & Walther-Maus-Park (softly bordered!)
  { x0: 9545, y0: 315, x1: 9935, y1: 472, kind: PAD_PATIO, margin: 4, sharp: true },
  // Eisacktal Buschenschank warm courtyard + rich autumn chestnut leaf clearings!
  { x0: 10415, y0: 415, x1: 10945, y1: 705, kind: PAD_ALPINE_YARD, margin: 30 },
  { x0: 10020, y0: 710, x1: 11720, y1: 1120, kind: PAD_LEAF_BED, margin: 30 },
  // Villnöss: hay meadows around the little church at Ranui
  { x0: 11030, y0: 205, x1: 11300, y1: 545, kind: PAD_MOSS, margin: 30 },
  // The Seceda meadow above the lane stays green, the chestnut leaves lie below it.
  { x0: 11340, y0: 350, x1: 11820, y1: 540, kind: PAD_LEAF_BED, margin: 30 },
  // Kalterer See: tilled dark vineyard soil furrows + warm boathouse courtyard
  { x0: 7220, y0: 210, x1: 7920, y1: 440, kind: PAD_SOIL, margin: 30 },
  { x0: 8660, y0: 210, x1: 9400, y1: 440, kind: PAD_SOIL, margin: 30 },
  { x0: 8015, y0: 415, x1: 8545, y1: 705, kind: PAD_ALPINE_YARD, margin: 30 },
  // Meran: flagged Tappeinerweg promenade + Elon Maus's stark sterile pale crushed-gravel Villa yard!
  { x0: 4740, y0: 292, x1: 6960, y1: 340, kind: PAD_PATIO, margin: 4, sharp: true },
  { x0: 5525, y0: 348, x1: 6155, y1: 692, kind: PAD_GRAVEL, margin: 4, sharp: true },
  // The Stoanerne Mandln: dry high-alpine grass under larches, needles in the hollows
  { ...LARCH_MEADOW, kind: PAD_LARCH_MEADOW, margin: 26 },
  // Vinschgau: Glurns Tor cobblestones + Villa Sonnenschein mossy sanctuary & warm stone terrace!
  { x0: 2545, y0: 278, x1: 2745, y1: 392, kind: PAD_PATIO, margin: 4, sharp: true },
  { x0: 2855, y0: 315, x1: 3505, y1: 645, kind: PAD_MOSS, margin: 30 },
  { x0: 3045, y0: 262, x1: 3315, y1: 415, kind: PAD_PATIO, margin: 30 },
  // Reschensee: subtle moonlit alpine earth lookout
  { x0: 630, y0: 515, x1: 1090, y1: 765, kind: PAD_ALPINE_YARD, margin: 30 }
];

function biomeCodeAt(wx: number): number {
  if (wx < 2000) return BIOME_RESCHEN;
  if (wx < 4600) return BIOME_VINSCHGAU;
  if (wx < 7100) return BIOME_MERAN;
  if (wx < 9500) return BIOME_KALTERN;
  if (wx < 11900) return BIOME_EISACKTAL;
  if (wx < 14300) return BIOME_PUSTERTAL;
  return BIOME_SEXTEN;
}

// --- Year-1 1px Micro-Flora Primitives ---

function fallenLeaf(pen: RectPen, x: number, y: number, color: string, index: number): void {
  const lean = index % 2 ? 1 : -1;
  pen.fillStyle = 'rgba(29,15,12,.54)';
  pen.fillRect(x, y + 1, 5, 2);
  pen.fillStyle = color;
  pen.fillRect(x, y, 4, 2);
  pen.fillRect(x + lean, y - 1, 4, 1);
  pen.fillRect(x + 1 + 2 * lean, y - 2, 2, 1);
  pen.fillStyle = 'rgba(255,217,120,.3)';
  pen.fillRect(x + 1 + lean, y - 1, 2, 1);
  pen.fillStyle = 'rgba(60,22,12,.55)';
  pen.fillRect(x + 2, y, 2, 1);
  pen.fillRect(x + 1 - lean, y + 1, 2, 1);
}

function herb(pen: RectPen, x: number, y: number, size: number): void {
  pen.fillStyle = 'rgba(20,29,25,.45)';
  pen.fillRect(x - size, y, size * 2 + 3, 2);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < size; i++) {
      const u = x + dir * i;
      const v = y - Math.round(i * 0.6);
      pen.fillStyle = '#29472b';
      pen.fillRect(u, v - 1, 2, 3);
      pen.fillStyle = i < size / 2 ? '#527333' : '#829842';
      pen.fillRect(u, v - 2, 2, 1);
    }
  }
  pen.fillStyle = '#426231';
  pen.fillRect(x - 1, y - size, 3, size);
  pen.fillStyle = '#9baf55';
  pen.fillRect(x - 1, y - size - 1, 1, 3);
}

/** Fast integer soft-rimmed pixel ellipse directly into RGBA Uint32Array (avoids 8×8 supersampled cover LUT builds). */
function fillSoftEllipse(
  pixels: Uint32Array,
  cw: number,
  height: number,
  x0: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  r: number,
  g: number,
  b: number,
  alpha: number
): void {
  const minX = Math.max(0, Math.floor(cx - rx - x0));
  const maxX = Math.min(cw - 1, Math.ceil(cx + rx - x0));
  if (minX > maxX) return;
  const minY = Math.max(0, Math.floor(cy - ry));
  const maxY = Math.min(height - 1, Math.ceil(cy + ry));
  if (minY > maxY) return;
  const invRx2 = 1 / (rx * rx);
  const invRy2 = 1 / (ry * ry);
  const aInt = Math.round(alpha * 256);
  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    const ny2 = dy * dy * invRy2;
    if (ny2 > 1) continue;
    const rowOff = y * cw;
    for (let x = minX; x <= maxX; x++) {
      const dx = x + x0 - cx;
      const d = dx * dx * invRx2 + ny2;
      if (d > 1) continue;
      const a = d > 0.82 ? ((aInt * (1 - d) * 5.55) | 0) : aInt;
      if (a <= 0) continue;
      const ia = 256 - a;
      const idx = rowOff + x;
      const under = pixels[idx]!;
      const belowA = under >>> 24;
      if (belowA === 0) {
        const outA = a > 255 ? 255 : a;
        pixels[idx] = ((outA << 24) | (b << 16) | (g << 8) | r) >>> 0;
        continue;
      }
      if (belowA < 255) {
        const seen = a + (belowA * ia) / 255;
        const part = a / seen;
        const nr = Math.round((under & 0xff) + (r - (under & 0xff)) * part);
        const ng = Math.round(((under >> 8) & 0xff) + (g - ((under >> 8) & 0xff)) * part);
        const nb = Math.round(((under >> 16) & 0xff) + (b - ((under >> 16) & 0xff)) * part);
        const outA = Math.min(255, Math.round(seen));
        pixels[idx] = ((outA << 24) | (nb << 16) | (ng << 8) | nr) >>> 0;
        continue;
      }
      const nr = ((under & 0xff) * ia + r * a + 128) >> 8;
      const ng = (((under >> 8) & 0xff) * ia + g * a + 128) >> 8;
      const nb = (((under >> 16) & 0xff) * ia + b * a + 128) >> 8;
      pixels[idx] = (0xff000000 | (nb << 16) | (ng << 8) | nr) >>> 0;
    }
  }
}

// --- 1:1 Pixel-Art Alpine Sky, Mountain Ranges & Feathered Horizon Tree-Line ---

function paintSkyAndMountains(pixels: Uint32Array, x0: number, cw: number): void {
  const upperLut = new Uint32Array(11);
  const lowerLut = new Uint32Array(11);
  for (let col = 0; col < cw; col++) {
    const wx = x0 + col;
    const sky = sampleSky(wx);
    for (let q = 0; q <= 10; q++) {
      const f = q / 10;
      upperLut[q] = rgbToAbgr(mixRgb(sky.top, sky.mid, f));
      lowerLut[q] = rgbToAbgr(mixRgb(sky.mid, sky.horizon, f));
    }
    const farPeak =
      Math.abs(Math.sin(wx * 0.0021 + 0.7) * 44 + Math.cos(wx * 0.0063) * 20 + Math.sin(wx * 0.0155) * 9) + 26;
    const midPeak =
      Math.abs(Math.sin(wx * 0.0036 + 2.1) * 32 + Math.cos(wx * 0.0094) * 14 + Math.sin(wx * 0.023) * 6) + 16;
    const nearPeak =
      Math.abs(Math.sin(wx * 0.0052 + 4.3) * 20 + Math.cos(wx * 0.014) * 9) + 8;

    const yFar = Math.round(SKY_BOTTOM - farPeak);
    const yMid = Math.round(SKY_BOTTOM - midPeak);
    const yNear = Math.round(SKY_BOTTOM - nearPeak);
    const farSlopeLit = Math.cos(wx * 0.0021 + 0.7) * 0.6 + Math.sin(wx * 0.0155) * 0.4 > 0.12;
    const farColorLit = rgbToAbgr(mixRgb(sky.mtnFar, sky.horizon, 0.28));
    const farColorSh = rgbToAbgr(sky.mtnFar);
    const snowCol = rgbToAbgr(mixRgb(0xdfe8f0, sky.horizon, 0.25));
    const midColor = rgbToAbgr(mixRgb(sky.mtnFar, sky.mtnNear, 0.56));
    const nearColor = rgbToAbgr(sky.mtnNear);
    const nearTip = rgbToAbgr(mixRgb(sky.mtnNear, 0x263d2d, 0.38));

    for (let y = 0; y < SKY_BOTTOM; y++) {
      const idx = y * cw + col;
      if (y >= yNear) {
        const treeNoise = hashInt(wx >> 1, y >> 1, 991);
        pixels[idx] = y - yNear < 3 && treeNoise > 0.48 ? nearTip : nearColor;
        continue;
      }
      if (y >= yMid) {
        const ridgeBand = y - yMid < 3 && ((wx + y) & 1) === 0;
        pixels[idx] = ridgeBand ? farColorLit : midColor;
        continue;
      }
      if (y >= yFar) {
        const belowRidge = y - yFar;
        const snowPatch = belowRidge < 11 && farSlopeLit && valueNoise2d(wx * 0.045, y * 0.08, 733) > 0.54;
        pixels[idx] = snowPatch ? snowCol : farSlopeLit ? farColorLit : farColorSh;
        continue;
      }

      const t = y / SKY_BOTTOM;
      const bayer = BAYER4[((y & 3) << 2) | (wx & 3)]! * 0.0625;
      if (t < 0.56) {
        let q = (t * 17.857142857 + bayer) | 0;
        if (q > 10) q = 10;
        pixels[idx] = upperLut[q]!;
      } else {
        let q = ((t - 0.56) * 22.727272727 + bayer) | 0;
        if (q > 10) q = 10;
        pixels[idx] = lowerLut[q]!;
      }
    }
  }

  const pen = new PixelPen(pixels, cw, BZ_WORLD_HEIGHT, x0);
  const starStart = Math.floor(x0 / 48);
  const starEnd = Math.ceil((x0 + cw) / 48);
  for (let s = starStart; s <= starEnd; s++) {
    const sx = s * 48 + Math.floor(hashInt(s, 1, 611) * 44);
    const sy = 6 + Math.floor(hashInt(s, 2, 613) * 86);
    const bright = hashInt(s, 3, 617);
    if (bright < 0.35) continue;
    pen.fillStyle = bright > 0.8 ? '#fff7d8' : bright > 0.58 ? 'rgba(255,244,210,.78)' : 'rgba(218,236,255,.48)';
    pen.fillRect(sx, sy, 1, 1);
    if (bright > 0.82) {
      pen.fillStyle = 'rgba(255,245,214,.42)';
      pen.fillRect(sx - 1, sy, 3, 1);
      pen.fillRect(sx, sy - 1, 1, 3);
    }
  }

  // Full moon hovering over Reschensee (x = 540, y = 52)
  if (x0 < 620 && x0 + cw > 460) {
    fillSoftEllipse(pixels, cw, BZ_WORLD_HEIGHT, x0, 540, 52, 46, 46, 138, 205, 238, 0.15);
    fillSoftEllipse(pixels, cw, BZ_WORLD_HEIGHT, x0, 540, 52, 30, 30, 196, 232, 248, 0.22);
    fillSoftEllipse(pixels, cw, BZ_WORLD_HEIGHT, x0, 540, 52, 18, 18, 255, 245, 207, 1);
    fillSoftEllipse(pixels, cw, BZ_WORLD_HEIGHT, x0, 534, 48, 4, 3, 194, 186, 154, 0.42);
    fillSoftEllipse(pixels, cw, BZ_WORLD_HEIGHT, x0, 546, 56, 5, 4, 194, 186, 154, 0.42);
    fillSoftEllipse(pixels, cw, BZ_WORLD_HEIGHT, x0, 543, 44, 3, 2, 194, 186, 154, 0.42);
  }
}

/** Organic undulating conifer/hillside shadow fringe softening the y = 162 horizon seam (skipped over Reschensee water). */
function paintHorizonTreeline(pen: PixelPen, x0: number, cw: number): void {
  const start = Math.max(1980, x0);
  const end = x0 + cw;
  if (start >= end) return;
  for (let x = start; x < end; x += 4) {
    const h = 4 + Math.floor(hashInt(x, 1, 919) * 10);
    const drop = 3 + Math.floor(hashInt(x, 2, 929) * 8);
    // Soft alpine shadow bleeding from mountain slope onto top meadow
    pen.fillStyle = 'rgba(14,24,20,.55)';
    pen.fillRect(x, SKY_BOTTOM - 2, 4, drop + 2);
    // Tiny dark alpine spruce crowns rising into the misty ridge
    pen.fillStyle = '#182b22';
    pen.fillRect(x + 1, SKY_BOTTOM - h, 2, h + 1);
    pen.fillStyle = '#26422f';
    pen.fillRect(x, SKY_BOTTOM - Math.max(2, h - 2), 4, Math.max(2, h - 2));
    if ((x & 4) === 0) {
      pen.fillStyle = '#365838';
      pen.fillRect(x + 1, SKY_BOTTOM - Math.max(2, h - 3), 2, 2);
    }
  }
}

// --- Year-1 ValleyTerrain.ts Vinschger Waal + Springhead Boulders + Clean Gate-Safe Bridges ---

function drawVinschgauWaal(pen: PixelPen, x0: number, x1: number): void {
  const left = Math.max(2040, x0 - 40);
  const right = Math.min(4560, x1 + 40);
  if (left >= right) return;
  let seed = 193;
  const rand = (n: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };

  for (let x = left & ~1; x < right; x += 2) {
    const y = waalCenterY(x);
    const fringe = 18 + Math.floor(hashInt(x, 1, 301) * 5);
    rect(x, y - fringe, 2, fringe * 2, '#496031');
    rect(x, y - 15 - (x % 4 === 0 ? 2 : 0), 2, 32, '#584326');
    rect(x, y - 13, 2, 28, '#826038');
    rect(x, y - 11, 2, 22, '#332e21');
    rect(x, y - 9, 2, 18, '#5d927b');
    rect(x, y - 7 + (x % 6 === 0 ? 1 : 0), 2, 14, '#376f69');
    rect(x, y - 5, 2, 9, '#295361');
    rect(x, y - 9, 2, 3, '#1d3d44');
  }

  for (let x = left & ~3; x < right; x += 4) {
    const y = waalCenterY(x);
    const side = hashInt(x, 2, 307) > 0.5 ? 1 : -1;
    const bank = y + side * (13 + Math.floor(hashInt(x, 3, 311) * 8));
    for (let i = 0; i < 4; i++) {
      const h = 2 + Math.floor(hashInt(x + i, 4, 313) * 8);
      rect(x + i, bank - h, 1, h, '#253f27');
      rect(x + i - 1, bank - h, 1, h - 1, (x + i) % 2 ? '#729443' : '#587439');
      rect(x + i - 2, bank - h, 1, 2, '#a5ad55');
    }
    if (hashInt(x, 5, 317) > 0.34) {
      const ry = y + Math.floor(hashInt(x, 6, 319) * 14) - 7;
      rect(x, ry, 2 + Math.floor(hashInt(x, 7, 321) * 7), 1, x % 8 === 0 ? '#9be0c8' : '#559692');
    }
    if (hashInt(x, 8, 323) > 0.78) rect(x + 2, bank, 4 + (x % 4), 2, '#b8a37a');
  }

  // Year-1 WaalPathTerrain.ts mossy alpine spring-head boulders capping BOTH ends of the Waal (zero abrupt straight cuts!)
  for (const endX of [2044, 4556]) {
    if (endX < x0 - 36 || endX > x1 + 36) continue;
    const baseY = waalCenterY(endX);
    const dir = endX < 3000 ? 1 : -1;
    for (const [dx, dy, r] of [
      [0, -11, 11], [dir * 10, 10, 9], [-dir * 9, 5, 8], [dir * 16, -9, 6], [0, 1, 7]
    ] as const) {
      const bx = endX + dx;
      const by = baseY + dy;
      rect(bx - r - 1, by - 2, 2 * r + 2, 9, '#1e2a24');
      rect(bx - r, by - 5, 2 * r, 9, '#5a564c');
      rect(bx - r + 1, by - 7, 2 * r - 2, 7, '#8a8676');
      rect(bx - r + 3, by - 8, 2 * r - 6, 3, '#b0aa94');
      // Moss cap on spring boulder
      rect(bx - r + 2, by - 6, Math.max(4, r - 2), 3, '#587836');
      rect(bx - r + 3, by - 7, Math.max(2, r - 4), 1, '#92ab4e');
    }
    for (let f = -14; f <= 14; f += 7) {
      herb(pen, endX - dir * 8, baseY + f, 4);
    }
  }

  // Mossy stepping stones
  for (const [sx, dy, r] of [
    [2340, 3, 6], [2356, -4, 5], [2370, 2, 6],
    [3540, 4, 6], [3556, -3, 7], [3572, 3, 5]
  ] as const) {
    if (sx < x0 - 20 || sx > x1 + 20) continue;
    const y = waalCenterY(sx) + dy;
    rect(sx - r - 1, y - 2, 2 * r + 2, 7, '#183638');
    rect(sx - r, y - 4, 2 * r, 7, '#554c3c');
    rect(sx - r + 1, y - 6, 2 * r - 2, 7, '#938971');
    rect(sx - r + 3, y - 7, 2 * r - 6, 3, '#c7bf99');
    rect(sx + r, y + 1, 7, 1, '#93cbb5');
  }

  // Three larch-plank footbridges (compact vertical span so x = 3180 clears the south gate cleanly!)
  for (const bx of [2660, 3180, 4050]) {
    if (bx < x0 - 40 || bx > x1 + 40) continue;
    const y = waalCenterY(bx);
    const compact = bx === 3180;
    const halfH = compact ? 16 : 20;
    const planks = compact ? 5 : 6;
    rect(bx - 23, y - halfH, 48, halfH * 2 + 2, '#312a21');
    for (const side of [-17, 16]) rect(bx + side, y - halfH - 2, 4, halfH * 2 + 5, '#60412e');
    for (let i = 0; i < planks; i++) {
      const u = bx - 21 + rand(2);
      const v = y - halfH - 1 + Math.round((i * (halfH * 2 + 1)) / planks);
      rect(u, v, 42, 5, i % 2 ? '#91603c' : '#a17449');
      rect(u, v, 41, 1, '#c79861');
      rect(u + 6 + rand(8), v + 2, 10 + rand(12), 1, '#74462f');
      for (const dx of [4, 36]) rect(u + dx, v + 2, 2, 2, '#372e28');
    }
  }
}

// --- Year-1 LakeTerrain.ts Kalterer See + Lakeside Cattails + Boathouse Plank Jetty ---

function drawKaltererSee(pen: PixelPen, x0: number, x1: number): void {
  const left = Math.max(7100, x0);
  const right = Math.min(9480, x1);
  if (left >= right) return;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };

  for (let x = left & ~1; x < right; x += 2) {
    const y = kalternShoreY(x);
    if (y >= BZ_WORLD_HEIGHT) continue;
    const j = Math.floor(hashInt(x, 1, 711) * 4);
    rect(x, y - 14 - j, 2, 18 + j, '#4a4434');
    rect(x, y - 8 - (j >> 1), 2, 10, '#5e5644');
    rect(x, y, 2, BZ_WORLD_HEIGHT - y, '#183440');
    rect(x, y, 2, 52 + j * 2, '#1e3e48');
    rect(x, y, 2, 24 + j, '#26484e');
    rect(x, y, 2, 9 + (j >> 1), '#335a5a');
    rect(x, y, 2, 2, '#4e7a70');
    if (hashInt(x, 2, 719) > 0.65) {
      const py = y - 6 - Math.floor(hashInt(x, 3, 727) * 7);
      rect(x, py, 2 + (x % 2), 1 + ((x >> 1) % 2), ['#8a8270', '#a29a86', '#6e6656'][x % 3]!);
    }
  }

  // Organic Year-1 PondArt.ts lakeside reeds & velvet cattails along Kaltern's reed belt (replaces flat green rectangle!)
  for (let x = Math.max(7320, left); x < Math.min(9220, right); x += 14) {
    if (Math.abs(x - 8280) < 34) continue; // Keep boathouse jetty clear
    if (hashInt(x, 1, 761) < 0.32) continue;
    const shore = kalternShoreY(x) - 6 + Math.floor(hashInt(x, 2, 769) * 10);
    for (let k = 0; k < 4; k++) {
      const rx = x + k * 3 - 4;
      const len = 10 + Math.floor(hashInt(x + k, 3, 773) * 14);
      rect(rx, shore - len, 2, len, '#2d4428');
      rect(rx, shore - len, 1, len - 2, '#8ea248');
      if (k === 1 && hashInt(x, 4, 787) > 0.55) {
        // Russet cattail head
        rect(rx - 1, shore - len - 3, 3, 7, '#512d23');
        rect(rx - 1, shore - len - 3, 2, 5, '#a65a2e');
        rect(rx - 1, shore - len - 3, 1, 3, '#e29b49');
      }
    }
  }

  // Shimmering 1px moonlight ripples + distant village lights
  const moonX = 8420;
  for (let x = left; x < right; x += 6) {
    const shore = kalternShoreY(x);
    for (let row = 0; row < 5; row++) {
      const h = hashInt(x, row, 733);
      if (h < 0.35) continue;
      const wy = shore + 12 + Math.floor(hashInt(x, row, 739) * (BZ_WORLD_HEIGHT - shore - 18));
      const near = Math.abs(x - moonX) < 110 + (wy - shore) * 0.4;
      if (!near && h < 0.65) continue;
      const len = 3 + Math.floor(hashInt(x, row, 743) * (near ? 10 : 6));
      rect(x, wy, len, 1, near ? (h > 0.55 ? '#cfeaea' : '#8ac4c4') : h > 0.8 ? '#4a8088' : '#2e5a62');
    }
  }
  for (const lx of [7460, 7820, 8110, 8680, 9040]) {
    if (lx < x0 - 20 || lx > x1 + 20) continue;
    const y0 = kalternShoreY(lx) + 38;
    for (let d = 0; d < 10; d++) {
      const y = y0 + d * 8;
      if (y < BZ_WORLD_HEIGHT) rect(lx - 2 + ((d * 3) % 5), y, 4 + (d % 4), 1, d < 3 ? '#f0c870' : '#a88a4a');
    }
  }

  // Handcrafted boathouse plank jetty at x = 8280
  const jx = 8280;
  if (jx > x0 - 40 && jx < x1 + 40) {
    const jHalf = 18;
    const jy0 = kalternShoreY(jx) - 18;
    const jy1 = Math.min(BZ_WORLD_HEIGHT - 8, jy0 + 135);
    rect(jx - jHalf + 3, jy0 + 4, 2 * jHalf + 4, jy1 - jy0 + 5, '#0e1e24');
    for (let y = jy0, i = 0; y < jy1; y += 6, i++) {
      rect(jx - jHalf, y, 2 * jHalf, 5, i % 2 ? '#7a5e40' : '#8a6a48');
      rect(jx - jHalf, y, 2 * jHalf, 1, '#b08a5e');
      rect(jx - jHalf + 4 + ((i * 7) % 12), y + 2, 5 + (i % 5), 1, '#5a4430');
    }
    for (let y = jy0 + 16; y <= jy1; y += 34) {
      for (const px of [jx - jHalf - 3, jx + jHalf - 1]) {
        rect(px, y - 2, 4, 8, '#2e2218');
        rect(px, y - 2, 4, 2, '#6a5038');
        rect(px - 3, y + 6, 10, 1, '#8ac4c4');
      }
    }
  }
}

// --- Year-1 LakeTerrain.ts Reschensee + Sunken Tower Reflection + Clear Jetty at x = 1120 ---

function drawReschensee(pen: PixelPen, x0: number, x1: number): void {
  const left = Math.max(0, x0);
  const right = Math.min(1975, x1);
  if (left >= right) return;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };

  for (let x = left & ~1; x < right; x += 2) {
    const shore = reschenShoreY(x);
    const j = Math.floor(hashInt(x, 1, 809) * 4);
    rect(x, shore - 2, 2, 16 + j, '#4a555a');
    rect(x, shore + 1, 2, 8, '#626c70');
    rect(x, SKY_BOTTOM, 2, Math.max(0, shore - SKY_BOTTOM), '#123147');
    rect(x, Math.max(SKY_BOTTOM, shore - 140), 2, Math.min(140, shore - SKY_BOTTOM), '#18405a');
    rect(x, Math.max(SKY_BOTTOM, shore - 64 - j * 2), 2, 64 + j * 2, '#1f526e');
    rect(x, shore - 26 - j, 2, 26 + j, '#2b6780');
    rect(x, shore - 9, 2, 9, '#3d8094');
    rect(x, shore - 2, 2, 2, '#78b8c8');
    if (hashInt(x, 2, 811) > 0.62) {
      const py = shore + 3 + Math.floor(hashInt(x, 3, 821) * 8);
      rect(x, py, 2 + (x % 2), 1 + ((x >> 1) % 2), ['#8f9699', '#a6adb0', '#697276'][x % 3]!);
    }
  }

  // Soft multi-tone moonlight glitter path below the full moon at x = 540
  const moonX = 540;
  for (let x = left; x < right; x += 4) {
    const shore = reschenShoreY(x);
    for (let row = 0; row < 5; row++) {
      const h = hashInt(x, row, 823);
      if (h < 0.42) continue;
      const wy = SKY_BOTTOM + 10 + Math.floor(hashInt(x, row, 827) * (shore - SKY_BOTTOM - 20));
      const distMoon = Math.abs(x - moonX);
      const cone = 34 + (wy - SKY_BOTTOM) * 0.22;
      const core = distMoon < cone * 0.55;
      const near = distMoon < cone;
      if (!near && h < 0.74) continue;
      const len = 3 + Math.floor(hashInt(x, row, 829) * (core ? 9 : near ? 6 : 5));
      rect(
        x,
        wy,
        len,
        1,
        core ? (h > 0.74 ? '#dff7ff' : '#8ed0e8') : near ? '#5293b0' : '#265c78'
      );
    }
  }

  // Wavering dark reflection of the sunken church tower of Alt-Graun (x = 860) + subtle moonlit ripples
  if (860 > x0 - 90 && 860 < x1 + 90) {
    for (let ry = 326; ry < 382; ry += 3) {
      const sway = Math.round(Math.sin(ry * 0.25) * 4);
      const rw = Math.max(10, 44 - Math.round((ry - 326) * 0.45));
      rect(860 - Math.round(rw / 2) + sway, ry, rw, 2, 'rgba(11,26,38,.42)');
      if (ry % 6 === 0) rect(860 - Math.round(rw / 2) + sway + 4, ry + 1, Math.max(4, rw - 10), 1, 'rgba(130,192,216,.24)');
    }
    for (const [rx, ry, col] of [
      [54, 11, 'rgba(164,224,244,.32)'],
      [72, 15, 'rgba(122,190,218,.22)']
    ] as const) {
      for (let a = 0; a < 36; a++) {
        const ang = (a / 36) * Math.PI * 2;
        const px = Math.round(860 + Math.cos(ang) * rx);
        const py = Math.round(318 + Math.sin(ang) * ry);
        if (py < reschenShoreY(px) - 4) rect(px, py, 3, 1, col);
      }
    }
  }

  // Weathered timber jetty cleanly placed at x = 1120 (zero overlap with driftwood at x = 640!)
  const jx = 1120;
  if (jx > x0 - 36 && jx < x1 + 36) {
    const jHalf = 14;
    const jy1 = reschenShoreY(jx) + 12;
    const jy0 = jy1 - 74;
    rect(jx - jHalf + 2, jy0 + 3, 2 * jHalf + 4, jy1 - jy0 + 4, '#0c2030');
    for (let y = jy0, i = 0; y < jy1; y += 6, i++) {
      rect(jx - jHalf, y, 2 * jHalf, 5, i % 2 ? '#645c54' : '#736a60');
      rect(jx - jHalf, y, 2 * jHalf, 1, '#9b9388');
    }
    for (let y = jy0 + 12; y <= jy1 - 6; y += 28) {
      for (const px of [jx - jHalf - 3, jx + jHalf - 1]) {
        rect(px, y - 2, 4, 7, '#282624');
        rect(px, y - 2, 4, 2, '#6c665e');
        rect(px - 2, y + 5, 8, 1, '#8fd4ea');
      }
    }
  }
}

const LEAF_PALETTE = ['#844325', '#ac6231', '#c8853a', '#733b22', '#687137'] as const;
const MAX_SAMPLES = Math.ceil(BZ_TERRAIN_CHUNK_WIDTH / STEP);
const MAX_HALF_ROWS = Math.ceil(BZ_WORLD_HEIGHT / STEP);
// Reusable worker-local scratch buffers (eliminates ~350 KB GC allocation per chunk + keeps V8 array types monomorphic!)
const SCRATCH_TRAIL_MASK = new Uint8Array((MAX_SAMPLES + 2) * MAX_HALF_ROWS);
const SCRATCH_SURF_TAGS = new Uint8Array(MAX_SAMPLES * MAX_HALF_ROWS);
const SCRATCH_WAAL_Y = new Int16Array(MAX_SAMPLES);
const SCRATCH_MOWN_OFF = new Float32Array(MAX_SAMPLES);
const SCRATCH_FURROW = new Int8Array(MAX_SAMPLES);

function paintMacroGround(
  pixels: Uint32Array,
  surfTags: Uint8Array,
  trailMask: Uint8Array,
  x0: number,
  cw: number,
  height: number,
  trailFirst: number,
  trailCols: number,
  surfCols: number
): void {
  const x1 = x0 + cw;
  const samples = surfCols;
  const localPads = GROUND_PADS.filter((p) => p.x1 + 36 >= x0 && p.x0 - 36 <= x1);
  const macroRows = new FbmRows(x0, samples, STEP, 0.018, 101, 3);
  const detailRows = new NoiseRows(x0, samples, STEP, 0.095, 211);
  const warpRows = new FbmRows(x0, samples, STEP, 0.042, 307, 2);
  const bareRows = new FbmRows(x0, samples, STEP, 0.036, 557, 2);

  const hasVinschgau = x1 > 1800 && x0 < 4800;
  const hasPustertal = x1 > 11700 && x0 < 14500;
  const hasKaltern = x1 > 7000 && x0 < 9600;
  if (hasVinschgau) {
    for (let col = 0; col < samples; col++) SCRATCH_WAAL_Y[col] = waalCenterY(x0 + col * STEP);
  }
  if (hasPustertal) {
    for (let col = 0; col < samples; col++) {
      const px = x0 + col * STEP;
      SCRATCH_MOWN_OFF[col] = px * 0.14 + 14 * Math.sin(px / 96);
    }
  }
  if (hasKaltern) {
    for (let col = 0; col < samples; col++) {
      SCRATCH_FURROW[col] = Math.round(Math.sin((x0 + col * STEP) / 57) * 2);
    }
  }

  const rowPads: GroundPad[] = [];
  const ditherSeedY = Math.imul(419, 1442695041) | 0;
  const stoneSeedY = Math.imul(87, 1442695041) | 0;

  for (let py = SKY_BOTTOM; py < height; py += STEP) {
    const row0 = py * cw - x0;
    const row1 = (py + 1) * cw - x0;
    const halfY = py >> 1;
    const surfRow = halfY * surfCols;
    const trailRow = halfY * trailCols - trailFirst;
    const macro = macroRows.row(py);
    const detail = detailRows.row(py * 0.095);
    const warp = warpRows.row(py);
    const bare = bareRows.row(py);
    const yHashTerm = (Math.imul(halfY, 668265263) + ditherSeedY) | 0;
    const hasRowNext = py + 1 < height;

    rowPads.length = 0;
    for (let pi = 0; pi < localPads.length; pi++) {
      const p = localPads[pi]!;
      if (py >= p.y0 - p.margin && py <= p.y1 + p.margin) rowPads.push(p);
    }
    const padCount = rowPads.length;

    for (let col = 0; col < samples; col++) {
      const px = x0 + col * STEP;
      const nMacro = macro[col]!;
      const nDetail = detail[col]!;
      const nWarpRaw = warp[col]!;
      let hn = (Math.imul(px >> 1, 374761393) + yHashTerm) | 0;
      hn = Math.imul(hn ^ (hn >>> 13), 1274126177);
      const dither = ((hn ^ (hn >>> 16)) >>> 0) * INV_U32;
      const nWarp = (nWarpRaw - 0.5) * 0.66 + (dither - 0.5) * 0.08;
      const relief = nMacro * 0.58 + nDetail * 0.42 + (dither - 0.5) * 0.09;
      const biome = biomeCodeAt(px + (nWarpRaw - 0.5) * 190 + (dither - 0.5) * 26);

      let padKind = PAD_NONE;
      let padWeight = 0;
      let padEdgeDist = 99;
      if (padCount > 0) {
        for (let pi = 0; pi < padCount; pi++) {
          const p = rowPads[pi]!;
          if (px < p.x0 - p.margin || px > p.x1 + p.margin) continue;
          const dx = px - p.x0 < p.x1 - px ? px - p.x0 : p.x1 - px;
          const dy = py - p.y0 < p.y1 - py ? py - p.y0 : p.y1 - py;
          const d = dx < dy ? dx : dy;
          let w: number;
          if (p.sharp) {
            w = d >= 0 ? 1 : 0;
          } else {
            const ramp = (d + 16) * 0.0294117647;
            w = (ramp <= 0 ? 0 : ramp >= 1 ? 1 : ramp) + nWarp * 0.65;
          }
          if (w > padWeight) {
            padWeight = w;
            padKind = p.kind;
            padEdgeDist = d;
          }
        }
      }

      const pathW = trailMask[trailRow + (px >> 1)]! * INV_255 + nWarp;
      let abgr: number;
      let tag = SURF_GRASS;

      if (padKind === PAD_PATIO && padWeight > 0.52) {
        // Bozner Porphyr: small setts in staggered rows (kept in step with the shader in BeutezugTerrainGpu.ts).
        const row = py >> 3;
        const u = (px + row * 4) % 9;
        const v = py & 7;
        let sn = (Math.imul(px - u, 374761393) + Math.imul(row, 668265263) + stoneSeedY) | 0;
        sn = Math.imul(sn ^ (sn >>> 13), 1274126177);
        const stone = ((sn ^ (sn >>> 16)) >>> 0) * INV_U32;
        const corner = (u === 1 || u === 8) && (v === 1 || v === 7);
        if (padEdgeDist < 3) abgr = dither > 0.55 ? PAL.patioCurb : PAL.patioShade;
        else if (!u || !v || corner) abgr = (padEdgeDist < 12 || relief < 0.24) && dither > 0.5 ? PAL.mossDark : PAL.settJoint;
        else if (u === 8 || v === 7) abgr = PAL.settShade;
        else if (v === 1 && stone > 0.3) abgr = PAL.settHi;
        else abgr = stone < 0.4 ? PAL.settRed : stone < 0.62 ? PAL.settGrey : stone < 0.84 ? PAL.settViolet : PAL.settOchre;
        tag = SURF_PATIO;
      } else if (padKind === PAD_GRAVEL && padWeight > 0.5) {
        const grit = relief * 0.68 + dither * 0.32;
        abgr = grit > 0.66 ? PAL.gravelHi : grit < 0.35 ? PAL.gravelDark : PAL.gravelMid;
        tag = SURF_GRAVEL;
      } else if (padKind === PAD_SOIL && padWeight > 0.52 && pathW < 0.42) {
        const furrow = (py + (hasKaltern ? SCRATCH_FURROW[col]! : 0)) % 10;
        const crumb = relief * 0.6 + dither * 0.4;
        abgr =
          padWeight < 0.6
            ? SOIL_TONES[1]!
            : furrow < 2
              ? SOIL_TONES[0]!
              : furrow < 4
                ? crumb > 0.6
                  ? SOIL_TONES[2]!
                  : SOIL_TONES[1]!
                : crumb > 0.55
                  ? SOIL_TONES[3]!
                  : SOIL_TONES[2]!;
        tag = SURF_YARD;
      } else if (pathW > 0.53) {
        const dust = relief - (pathW < 0.86 ? (0.86 - pathW) * 0.85 : 0);
        abgr =
          dust < 0.19
            ? PAL.rimSoil
            : dust < 0.37
              ? PAL.pathDark
              : dust < 0.5
                ? PAL.pathMid
                : dust < 0.64
                  ? PAL.pathMidHi
                  : PAL.pathHi;
        tag = SURF_PATH;
      } else if (pathW > 0.41) {
        abgr = dither > 0.48 ? PAL.rimSoil : PAL.rimGrass;
        tag = SURF_GRASS;
      } else if (padKind === PAD_ALPINE_YARD && padWeight > 0.56) {
        const yard = relief * 0.66 + dither * 0.34;
        if (padWeight < 0.72 && dither > 0.55) {
          abgr = PAL.rimGrass;
          tag = SURF_GRASS;
        } else {
          abgr =
            yard > 0.68
              ? PAL.yardHi
              : yard > 0.44
                ? PAL.yardMid
                : yard > 0.24
                  ? PAL.yardShade
                  : PAL.yardDark;
          tag = SURF_YARD;
        }
      } else if (padKind === PAD_FEST_MEADOW && padWeight > 0.52) {
        const fest = relief * 0.65 + dither * 0.35;
        abgr =
          fest > 0.66
            ? PAL.festHi
            : fest > 0.42
              ? PAL.festMid
              : fest > 0.22
                ? PAL.festShade
                : PAL.festDark;
        tag = SURF_GRASS;
      } else if (padKind === PAD_LARCH_MEADOW && padWeight > 0.4 + dither * 0.22) {
        if (nDetail > 0.66 && relief < 0.52) abgr = NEEDLE_TONES[dither > 0.55 ? 1 : 0]!;
        else abgr = LARCH_TONES[Math.max(0, Math.min(4, (relief * 6 - 0.5) | 0))]!;
        tag = SURF_GRASS;
      } else if (padKind === PAD_MOSS && padWeight > 0.48) {
        const moss = relief - (padWeight < 0.8 ? (0.8 - padWeight) * 0.42 : 0);
        abgr = moss > 0.62 ? PAL.mossHi : moss > 0.36 ? PAL.mossMid : PAL.mossDark;
        tag = SURF_GRASS;
      } else if (padKind === PAD_LEAF_BED && padWeight > 0.6) {
        abgr = relief > 0.62 ? PAL.leafHi : relief < 0.36 ? PAL.leafDark : PAL.leafMid;
        tag = SURF_LEAF;
      } else if (padKind === PAD_LEAF_BED && padWeight > 0.34) {
        abgr = relief + (dither - 0.5) * 0.25 > 0.48 ? PAL.bareRimA : PAL.bareDark;
        tag = SURF_LEAF;
      } else {
        const bareNoise = bare[col]!;
        if (bareNoise > 0.78 && biome !== BIOME_PUSTERTAL) {
          abgr = nDetail > 0.5 ? PAL.bareHi : PAL.bareDark;
        } else if (bareNoise > 0.73 && biome !== BIOME_PUSTERTAL) {
          abgr = dither > 0.5 ? PAL.bareRimA : PAL.bareRimB;
        } else {
          let idx = (relief * 6 - 0.5) | 0;
          if (idx < 0) idx = 0;
          else if (idx > 4) idx = 4;
          let tones = BIOME_TONES_ARR[biome]!;
          if (biome === BIOME_VINSCHGAU && hasVinschgau) {
            const wy = SCRATCH_WAAL_Y[col]!;
            if (py > wy + 10 && py < wy + 74 + (((nWarp - 0.1) * 28) | 0)) tones = SEEPAGE_TONES;
          } else if (biome === BIOME_PUSTERTAL && hasPustertal && py > 240 && py < 1080) {
            if ((py + SCRATCH_MOWN_OFF[col]!) % 98 < 54) tones = HAY_TONES;
          }
          abgr = tones[idx]!;
        }
      }

      surfTags[surfRow + col] = tag;
      const p0 = row0 + px;
      pixels[p0] = abgr;
      if (px + 1 < x1) pixels[p0 + 1] = abgr;
      if (hasRowNext) {
        const p1 = row1 + px;
        pixels[p1] = abgr;
        if (px + 1 < x1) pixels[p1 + 1] = abgr;
      }
    }
  }
}

function paintMicroFlora(
  pen: PixelPen,
  surfTags: Uint8Array,
  trailMask: Uint8Array,
  x0: number,
  x1: number,
  height: number,
  trailFirst: number,
  trailCols: number,
  surfCols: number,
  halfRows: number
): void {
  const T = 32;
  const tx0 = Math.floor(x0 / T);
  const tx1 = Math.ceil(x1 / T);
  const ty0 = Math.floor((SKY_BOTTOM + 10) / T);
  const ty1 = Math.floor((height - 16) / T);

  const trailAt = (px: number, py: number): number => {
    const col = (px >> 1) - trailFirst;
    if (col < 0 || col >= trailCols) return 0;
    const row = py >> 1;
    if (row < 0 || row >= halfRows) return 0;
    return trailMask[row * trailCols + col]! * INV_255;
  };
  const surfAt = (gx: number, gy: number): number => {
    const col = (gx - x0) >> 1;
    const row = gy >> 1;
    if (col < 0 || col >= surfCols || row < 0 || row >= halfRows) return SURF_WATER;
    return surfTags[row * surfCols + col]!;
  };

  for (let ty = ty0; ty < ty1; ty++) {
    for (let tx = tx0; tx < tx1; tx++) {
      const bx = tx * T;
      const by = ty * T;
      const biome = biomeCodeAt(bx + 16);
      const density = valueNoise2d(tx * 0.35, ty * 0.35, 701);

      if (biome === BIOME_RESCHEN && by < 396) continue;
      if (biome === BIOME_KALTERN && by > 1106) continue;
      if (biome === BIOME_VINSCHGAU && Math.abs(by + 16 - 622) < 22) continue;

      for (let i = 0; i < 8; i++) {
        const lx = bx + Math.floor(hashInt(tx, ty, 300 + i * 3) * T);
        const ly = by + Math.floor(hashInt(tx, ty, 301 + i * 3) * T);
        const sTag = surfAt(lx, ly);
        if (sTag === SURF_PATIO || sTag === SURF_WATER) continue;
        const edge = trailAt(lx, ly);
        const wood = biome === BIOME_EISACKTAL || biome === BIOME_SEXTEN;
        if (
          sTag === SURF_LEAF ||
          (edge > 0.08 && edge < 0.6 && i < 3) ||
          (wood && i < 2 && density > 0.44 && edge < 0.72)
        ) {
          fallenLeaf(pen, lx, ly, LEAF_PALETTE[i % 5]!, i);
        } else if (edge > 0.04 && edge < 0.44 && density > 0.38 && i < 5) {
          herb(pen, lx, ly, 3 + (i % 4));
        }
      }

      const centerTag = surfAt(bx + 16, by + 16);
      if (centerTag === SURF_PATIO) continue;

      if (centerTag === SURF_GRAVEL) {
        for (let i = 0; i < 7; i++) {
          const sx = bx + 2 + Math.floor(hashInt(tx, ty, 500 + i * 3) * (T - 5));
          const sy = by + 2 + Math.floor(hashInt(tx, ty, 501 + i * 3) * (T - 5));
          pen.fillStyle = '#54545a';
          pen.fillRect(sx, sy + 1, 4 + (i % 2), 2);
          pen.fillStyle = i % 3 === 0 ? '#adaaa4' : '#8c959b';
          pen.fillRect(sx, sy, 3 + (i % 2), 2);
          pen.fillStyle = '#c4bfb3';
          pen.fillRect(sx + 1, sy - 1, 2, 1);
        }
        continue;
      }

      if (centerTag === SURF_PATH || centerTag === SURF_YARD) {
        const pebbleCount = 3 + Math.floor(density * 3);
        for (let i = 0; i < pebbleCount; i++) {
          const pxX = bx + 3 + Math.floor(hashInt(tx, ty, 200 + i * 3) * (T - 6));
          const pxY = by + 3 + Math.floor(hashInt(tx, ty, 201 + i * 3) * (T - 6));
          const isStone = hashInt(tx, ty, 202 + i * 3) > 0.68;
          if (isStone) {
            pen.fillStyle = '#8b8174';
            pen.fillRect(pxX, pxY, 4, 2);
            pen.fillStyle = '#a89f92';
            pen.fillRect(pxX, pxY, 3, 1);
            pen.fillStyle = '#4c3828';
            pen.fillRect(pxX + 1, pxY + 2, 3, 1);
          } else {
            pen.fillStyle = i % 2 === 0 ? '#977e66' : '#523b2a';
            pen.fillRect(pxX, pxY, 2, 1);
          }
        }
        continue;
      }

      const alpine = inLarchMeadow(bx + T / 2, by + T / 2);
      const dry = alpine || (biome === BIOME_VINSCHGAU && by < 610);
      const tuftCount = Math.floor(2 + density * (biome === BIOME_PUSTERTAL ? 6 : 5));
      for (let i = 0; i < tuftCount; i++) {
        const gx = bx + 2 + Math.floor(hashInt(tx, ty, 10 + i * 3) * (T - 4));
        const gy = by + 3 + Math.floor(hashInt(tx, ty, 11 + i * 3) * (T - 5));
        if (trailAt(gx, gy) > 0.62) continue;
        const lush = biome === BIOME_PUSTERTAL || biome === BIOME_MERAN || density > 0.58;
        const bladeH = 2 + Math.floor(hashInt(tx, ty, 12 + i * 3) * (lush ? 5 : 3));
        const lean = gx % 2 ? 1 : -1;
        pen.fillStyle = 'rgba(17,35,27,.45)';
        pen.fillRect(gx - 1, gy + 1, 5, 1);
        pen.fillRect(gx + 1, gy - bladeH + 2, 1, bladeH - 1);
        pen.fillStyle = dry ? '#8a7a3a' : lush ? '#497038' : '#567c41';
        pen.fillRect(gx, gy - bladeH + 1, 1, bladeH);
        pen.fillRect(gx - lean, gy - 1, 1, 2);
        pen.fillStyle = dry
          ? i % 3
            ? '#b09a52'
            : '#cdb76a'
          : i % 3
            ? '#709145'
            : '#87a453';
        pen.fillRect(gx + lean, gy - bladeH, 1, 2);
        pen.fillRect(gx - 2 * lean, gy - 2, 1, 1);
      }

      if (hashInt(tx, ty, 91) > 0.68) {
        const cx = bx + 5 + Math.floor(hashInt(tx, ty, 92) * 20);
        const cy = by + 5 + Math.floor(hashInt(tx, ty, 93) * 20);
        if (trailAt(cx, cy) < 0.5) {
          pen.fillStyle = '#5f9451';
          pen.fillRect(cx, cy, 2, 1);
          pen.fillRect(cx + 1, cy - 1, 1, 3);
        }
      }
      if (hashInt(tx, ty, 97) > (biome === BIOME_SEXTEN || biome === BIOME_VINSCHGAU ? 0.72 : 0.84)) {
        const sx = bx + 4 + Math.floor(hashInt(tx, ty, 98) * 22);
        const sy = by + 4 + Math.floor(hashInt(tx, ty, 99) * 22);
        pen.fillStyle = '#6f797d';
        pen.fillRect(sx, sy, 3, 2);
        pen.fillStyle = '#a2acb0';
        pen.fillRect(sx, sy, 2, 1);
      }

      const patch = valueNoise2d(tx / 3, ty / 3, 119);
      const flowerCount =
        biome === BIOME_PUSTERTAL && patch > 0.45
          ? 2 + Math.floor(density * 2)
          : hashInt(tx, ty, 112) > 0.78
            ? 1
            : 0;
      for (let f = 0; f < flowerCount; f++) {
        const fx = bx + 4 + Math.floor(hashInt(tx, ty, 120 + f * 3) * (T - 8));
        const fy = by + 4 + Math.floor(hashInt(tx, ty, 121 + f * 3) * (T - 8));
        if (trailAt(fx, fy) > 0.5) continue;
        const v = hashInt(tx, ty, 122 + f * 3);
        pen.fillStyle = '#28472b';
        pen.fillRect(fx, fy, 1, 5);
        pen.fillRect(fx - 2, fy + 2, 2, 1);
        if (biome === BIOME_KALTERN && v > 0.42) {
          pen.fillStyle = '#9e262e';
          pen.fillRect(fx - 2, fy - 1, 5, 2);
          pen.fillStyle = '#e85258';
          pen.fillRect(fx - 1, fy - 2, 3, 2);
        } else if (alpine || biome === BIOME_SEXTEN || (biome === BIOME_PUSTERTAL && patch > 0.62)) {
          pen.fillStyle = '#8e62b5';
          pen.fillRect(fx - 1, fy - 1, 3, 2);
          pen.fillStyle = '#dfc2f4';
          pen.fillRect(fx - 1, fy - 2, 3, 1);
        } else if (biome === BIOME_VINSCHGAU || v < 0.32) {
          pen.fillStyle = '#c89820';
          pen.fillRect(fx - 1, fy - 1, 3, 2);
          pen.fillStyle = '#ffeb7a';
          pen.fillRect(fx, fy - 2, 2, 2);
        } else if (patch + v * 0.16 > 0.62) {
          pen.fillStyle = '#963962';
          pen.fillRect(fx - 2, fy - 1, 5, 2);
          pen.fillStyle = '#e993b0';
          pen.fillRect(fx - 2, fy - 2, 1, 2);
          pen.fillRect(fx, fy - 2, 1, 2);
          pen.fillRect(fx + 2, fy - 2, 1, 2);
        } else {
          pen.fillStyle = '#b29b6b';
          pen.fillRect(fx - 2, fy, 5, 1);
          pen.fillStyle = '#efe5c3';
          pen.fillRect(fx - 3, fy - 1, 2, 1);
          pen.fillRect(fx - 1, fy - 2, 3, 2);
          pen.fillRect(fx + 2, fy - 1, 2, 1);
        }
      }
    }
  }
}

function paintCoverDetails(
  pixels: Uint32Array,
  pen: PixelPen,
  wData: BeutezugWorldData,
  trailMask: Uint8Array,
  x0: number,
  cw: number,
  height: number,
  trailFirst: number,
  trailCols: number,
  halfRows: number
): void {
  const x1 = x0 + cw;
  for (let ci = 0; ci < wData.covers.length; ci++) {
    const cov = wData.covers[ci]!;
    if (cov.x + cov.w + 48 < x0 || cov.x - 48 > x1) continue;
    const cx = Math.round(cov.x + cov.w * 0.5);
    const cy = Math.round(cov.y + cov.h * 0.5);
    const count = Math.min(48, Math.max(10, Math.round(cov.w / 14)));
    const isReeds = cov.kind === 'reeds';
    for (let i = 0; i < count; i++) {
      const px = Math.round(cov.x - 8 + hashInt(cx, cy, i * 5 + 1) * (cov.w + 16));
      const py = Math.round(cov.y - 6 + hashInt(cx, cy, i * 5 + 2) * (cov.h + 12));
      if (px < x0 || px >= x1) continue;
      const tCol = (px >> 1) - trailFirst;
      const tRow = py >> 1;
      if (tCol >= 0 && tCol < trailCols && tRow >= 0 && tRow < halfRows && trailMask[tRow * trailCols + tCol]! > 142) {
        continue;
      }
      if ((i & 1) === 0) {
        if (isReeds) fillSoftEllipse(pixels, cw, height, x0, px, py, 12 + (i % 10), 6 + (i % 5), 18, 52, 44, 0.22);
        else fillSoftEllipse(pixels, cw, height, x0, px, py, 12 + (i % 10), 6 + (i % 5), 12, 28, 22, 0.22);
      }
      if (i & 1) herb(pen, px, py, 3 + (i % 4));
      else fallenLeaf(pen, px, py, i % 4 ? '#9c5829' : '#936931', i);
    }
  }
}

/**
 * Synthesizes one 1:1 native pixel-art terrain chunk (`chunkIdx`) into a tightly packed RGBA Uint8Array.
 * Safe in both Web Workers and main thread!
 */
export function bakeBeutezugTerrainChunkPixels(
  chunkIdx: number,
  world?: BeutezugWorldData
): { width: number; height: number; pixels: Uint8Array } {
  const { world: wData, trails } = getSharedWorldAndTrails(world);
  const x0 = chunkIdx * BZ_TERRAIN_CHUNK_WIDTH;
  const cw = Math.min(BZ_TERRAIN_CHUNK_WIDTH, BZ_WORLD_WIDTH - x0);
  const height = BZ_WORLD_HEIGHT;
  const x1 = x0 + cw;

  const bytes = new Uint8Array(cw * height * 4);
  const pixels = new Uint32Array(bytes.buffer);

  // 1. Sky + 3 alpine mountain ranges + stars + Reschensee moon
  paintSkyAndMountains(pixels, x0, cw);

  // 2. Organic Catmull-Rom valley trail mask for this chunk (reuses scratch buffer!)
  const trailMask = rasterizeTrailMask(trails, x0, x1, height, SCRATCH_TRAIL_MASK);
  const trailFirst = Math.floor(x0 / STEP);
  const trailCols = Math.ceil(x1 / STEP) - trailFirst;
  const halfRows = Math.ceil(height / STEP);
  const surfCols = Math.ceil(cw / STEP);
  const surfTags = SCRATCH_SURF_TAGS.subarray(0, surfCols * halfRows);

  // 3. Monomorphic 2×2 macro ground pass (isolated helper -> zero V8 TurboFan valley deopts!)
  paintMacroGround(pixels, surfTags, trailMask, x0, cw, height, trailFirst, trailCols, surfCols);

  const pen = new PixelPen(pixels, cw, height, x0);

  // Feathered conifer horizon fringe blending mountain ridge base into valley turf
  paintHorizonTreeline(pen, x0, cw);

  // 4. Native 1px Studio Micro-Flora + Cover details
  paintMicroFlora(pen, surfTags, trailMask, x0, x1, height, trailFirst, trailCols, surfCols, halfRows);
  paintCoverDetails(pixels, pen, wData, trailMask, x0, cw, height, trailFirst, trailCols, halfRows);

  // 5. Year-1 Water Engineering: Vinschger Waal, Kalterer See & Reschensee
  drawVinschgauWaal(pen, x0, x1);
  drawKaltererSee(pen, x0, x1);
  drawReschensee(pen, x0, x1);
  drawPragserWildsee(pen, x0, x1);
  drawKarersee(pen, x0, x1);

  if (x0 === 0) {
    pen.fillStyle = 'rgba(7,18,16,.55)';
    pen.fillRect(0, SKY_BOTTOM, 14, height - SKY_BOTTOM);
  }
  if (x1 >= BZ_WORLD_WIDTH) {
    pen.fillStyle = 'rgba(7,18,16,.55)';
    pen.fillRect(BZ_WORLD_WIDTH - 14, SKY_BOTTOM, 14, height - SKY_BOTTOM);
  }

  return { width: cw, height, pixels: bytes };
}

export interface ChunkPadUniform {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: number;
  margin: number;
  sharp: number;
}

export function getBeutezugChunkPads(x0: number, x1: number): ChunkPadUniform[] {
  const out: ChunkPadUniform[] = [];
  for (let i = 0; i < GROUND_PADS.length; i++) {
    const p = GROUND_PADS[i]!;
    if (p.x1 + 36 >= x0 && p.x0 - 36 <= x1) {
      out.push({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1, kind: p.kind, margin: p.margin, sharp: p.sharp ? 1 : 0 });
    }
  }
  return out;
}

// --- Mountain lakes: the Pragser Wildsee under the Seekofel and the Karersee under the Latemar ---

interface LakeLook {
  shape: LakeShape;
  /** From the beach inwards: how far out, colour. */
  bands: readonly (readonly [level: number, color: string])[];
  /** How many of them lie dry. */
  dry: number;
  /** The mountain over it: the middle, how wide its picture is, and how far down its image reaches at a distance from the middle. */
  rock: { x: number; half: number; image: (off: number, x: number) => number; lit: string; shade: string };
  /** The dark band the woods throw on the water, beside the rock and below it. */
  woods: readonly [beside: number, below: number];
  pebbles: readonly [string, string, string];
  ripples: { rows: number; reach: number; colour: (h: number, x: number, y: number) => string };
}

const PRAGSER_WILDSEE: LakeLook = {
  shape: PRAGS_LAKE,
  bands: [
    [1.11, '#5c584c'], [1.06, '#8a8472'], [1.015, '#a8a28e'], [1, '#6e9c8c'], [0.985, '#bfeee0'], [0.965, '#6cc4b0'],
    [0.92, '#58b6a2'], [0.87, '#49a896'], [0.81, '#3b998a'], [0.74, '#2f8a80'], [0.66, '#277d76'], [0.56, '#1f706d'],
    [0.45, '#1b6464'], [0.33, '#17595b'], [0.2, '#145054'], [0.09, '#12494e']
  ],
  dry: 3,
  rock: { x: SEEKOFEL.x, half: 168, image: off => 128 - Math.max(0, off - 14) * 1.18, lit: 'rgba(196,190,172,.42)', shade: 'rgba(138,146,146,.38)' },
  woods: [58, 34],
  pebbles: ['#d8d2c0', '#c4bca8', '#76705f'],
  // A little brighter where the evening falls between the mountains.
  ripples: { rows: 7, reach: 300, colour: (h, x, y) => Math.abs(x - 13800) < 60 + (y - PRAGS_LAKE.top) * 0.3 ? (h > 0.85 ? '#a8e0d0' : '#5cae9e') : '#2f8078' }
};

/** In autumn it has sunk by metres: a wide rim of pale silt. And somebody once broke a rainbow in it. */
const KARERSEE: LakeLook = {
  shape: KARER_LAKE,
  bands: [
    [1.36, '#564c36'], [1.29, '#7c6e4e'], [1.19, '#988a64'], [1.1, '#b4a67e'], [1.03, '#c8bc96'], [1, '#86b496'], [0.982, '#d8f4d8'], [0.955, '#8ee0b4'],
    [0.9, '#5ccc9e'], [0.84, '#3cb892'], [0.77, '#2aa48c'], [0.69, '#209088'], [0.6, '#1c7e82'], [0.5, '#1a6e7a'],
    [0.39, '#195e70'], [0.27, '#184e64'], [0.15, '#174058']
  ],
  dry: 5,
  rock: {
    x: LATEMAR.x, half: 172,
    // Tower beside tower, upside down.
    image: (off, x) => 96 - off * 0.32 + Math.abs(((x * 0.061) % 2) - 1) * 26 - Math.abs(((x * 0.023) % 2) - 1) * 14,
    lit: 'rgba(222,200,178,.4)', shade: 'rgba(150,138,146,.36)'
  },
  woods: [40, 30],
  pebbles: ['#dcd2b0', '#b8aa82', '#7a6c4c'],
  ripples: {
    rows: 8, reach: 236,
    colour: (h, x, y) => h > 0.9 ? ['#e88a8a', '#f0b878', '#eee08c', '#8ede9a', '#86cdf0', '#96a4ee', '#c496e0'][((x >> 3) + (y >> 4)) % 7]! : h > 0.8 ? '#8ce4c4' : '#2c9890'
  }
};

function drawMountainLake(pen: PixelPen, x0: number, x1: number, look: LakeLook): void {
  const { shape, bands, dry, rock: mountain, ripples } = look, { top, edgeY, inside } = shape;
  const left = Math.max(shape.left - 30, x0), right = Math.min(shape.right + 30, x1);
  if (left >= right) return;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };
  for (let x = left & ~1; x < right; x += 2) {
    const wobble = Math.sin(x * 0.05) * 2 + Math.cos(x * 0.021) * 2.5, j = hashInt(x, 1, 1511);
    for (let i = 0; i < bands.length; i++) {
      const [level, color] = bands[i]!, y = edgeY(x, level);
      if (y === null) break;
      // The deeper the water, the softer its edge.
      const deep = i - dry + 3;
      const drift = deep > 5 ? Math.sin(x * 0.031 + deep * 1.9) * (deep - 4) * 0.9 + Math.sin(x * 0.083 + deep) * 1.6 + (j - 0.5) * 3 : 0;
      const bottom = Math.round(y + wobble * 0.6 + drift);
      if (bottom > top) rect(x, top, 2, bottom - top, color);
    }
    const shore = edgeY(x, 1.05);
    if (shore !== null && hashInt(x, 2, 1523) > 0.45) {
      const py = Math.round(shore - 2 - hashInt(x, 3, 1531) * 8);
      rect(x, py, 2 + (x % 2), 1 + ((x >> 1) % 2), look.pebbles[(x >> 1) % 3]!);
    }
  }

  // The far shore: dark woods down to the water, and what the water makes of them and of the rock.
  for (let x = left & ~1; x < right; x += 2) {
    if (edgeY(x) === null) continue;
    const off = Math.abs(x - mountain.x), rock = Math.max(0, mountain.image(off, x));
    const deep = look.woods[off > 96 ? 0 : 1];
    rect(x, top, 2, 10, '#0f3a36');
    for (let d = 10; d < deep; d += 2) {
      if (hashInt(x >> 2, d, 1543) * 0.5 + hashInt(x, d, 1545) * 0.5 > (d - 10) / (deep - 10)) rect(x, top + d, 2, 2, d > deep * 0.6 ? 'rgba(15,58,54,.55)' : '#0f3a36');
    }
    if (rock > 8) {
      for (let d = 6; d < rock; d += 2) {
        if (hashInt(x, d, 1549) < 0.3 + (d / 128) * 0.4 || (d + Math.round(Math.sin(x * 0.07 + d) * 1.5)) % 7 < 2) continue;
        if (inside(x, top + d, -8)) rect(x, top + d, 2, 1, x < mountain.x + 6 ? mountain.lit : mountain.shade);
      }
    }
    rect(x, top - 2, 2, 3, '#9a9486');
    rect(x, top + 1, 2, 1, '#2c5c58');
  }
  // Spruces first, then the few larches that have turned, in front of them.
  for (const larch of [false, true]) {
    for (let x = Math.floor((left - 14) / 7) * 7; x < right + 14; x += 7) {
      if (Math.abs(x - mountain.x) < mountain.half) continue;
      if (x < shape.left - 6 || x > shape.right + 22 || hashInt(x, 7, 1567) > 0.9 !== larch) continue;
      const h = (larch ? 16 : 20) + Math.floor(hashInt(x, 5, 1553) * (larch ? 8 : 20)), base = top - 1 - (larch ? 0 : Math.floor(hashInt(x, 6, 1559) * 6));
      for (let d = 0; d < h; d += 2) {
        const half = 1 + Math.floor(((d % 8) + d * 0.55) * 0.34);
        rect(x - half, base - h + d, half * 2 + 1, 2, larch ? '#8a6420' : '#12281e');
        rect(x - half, base - h + d, half, 2, larch ? '#c89434' : '#24462f');
      }
    }
  }

  for (let x = left; x < right; x += 6) {
    for (let row = 0; row < ripples.rows; row++) {
      const h = hashInt(x, row, 1571);
      if (h < 0.6) continue;
      const y = top + 44 + Math.floor(hashInt(x, row, 1579) * ripples.reach);
      if (inside(x, y, -16) && inside(x + 10, y, -16)) rect(x, y, 3 + Math.floor(h * 9), 1, ripples.colour(h, x, y));
    }
  }
}

function drawPragserWildsee(pen: PixelPen, x0: number, x1: number): void {
  drawMountainLake(pen, x0, x1, PRAGSER_WILDSEE);
  // The jetty of the boat rental.
  const { x: jx, half, end, foot } = JETTY, w = half + 3;
  if (jx < x0 - 40 || jx > x1 + 40) return;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };
  rect(jx - w + 3, end + 4, 2 * w + 3, foot - end, '#0d3438');
  for (let y = end, i = 0; y < foot; y += 6, i++) {
    rect(jx - w, y, 2 * w, 5, i % 2 ? '#7e5a34' : '#92683e');
    rect(jx - w, y, 2 * w, 1, '#c49458');
    rect(jx - w + 3 + ((i * 7) % 14), y + 2, 6 + (i % 5), 1, '#5c3e22');
  }
  for (let y = end + 4; y < foot - 8; y += 28) {
    for (const px of [jx - w - 3, jx + w - 1]) {
      rect(px, y - 4, 4, 11, '#3a2614');
      rect(px, y - 4, 4, 2, '#a87c48');
      rect(px - 3, y + 7, 10, 1, '#a8e0d0');
    }
  }
}

/** The Karersee, and the deck in front of it for everybody who only wants a picture. */
function drawKarersee(pen: PixelPen, x0: number, x1: number): void {
  drawMountainLake(pen, x0, x1, KARERSEE);
  const { left, right, top, bottom } = DECK;
  if (right < x0 - 10 || left > x1 + 10) return;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };
  rect(left + 3, bottom - 2, right - left, 7, 'rgba(8,18,12,.42)');
  rect(left, bottom - 1, right - left, 4, '#3a2614');
  for (let x = left, i = 0; x < right; x += 8, i++) {
    const tone = hashInt(i, 3, 1601);
    rect(x, top, 8, bottom - top, '#4a3018');
    rect(x, top, 7, bottom - top, tone > 0.66 ? '#8e683e' : tone > 0.3 ? '#805a34' : '#74502c');
    rect(x, top, 1, bottom - top, '#a87e4c');
    for (let k = 0; k < 3; k++) rect(x + 2 + Math.floor(hashInt(i, k, 1607) * 4), top + 3 + Math.floor(hashInt(i, k, 1609) * (bottom - top - 12)), 1, 5, '#5c3e22');
    rect(x + 3, top + 3, 1, 1, '#2a1c10');
    rect(x + 3, bottom - 5, 1, 1, '#2a1c10');
  }
}

const SCRATCH_OVERLAY = new Uint8Array(BZ_TERRAIN_CHUNK_WIDTH * BZ_WORLD_HEIGHT * 4);

/**
 * Lightweight sparse 1 px foreground overlay pass for WebGL2 GPU-accelerated terrain synthesis.
 * Skips the heavy Sky + 3 Mountain Ranges + 8-Octave Noise Macro Ground passes (which run in <1ms on GPU!),
 * painting only 1 px micro-flora, horizon treeline, cover details, Waal, Kalterer See & Reschensee.
 */
export function bakeBeutezugTerrainOverlay(
  chunkIdx: number,
  world?: BeutezugWorldData
): {
  width: number;
  height: number;
  x0: number;
  trailMask: Uint8Array;
  trailCols: number;
  halfRows: number;
  overlayPixels: Uint8Array;
  pads: ChunkPadUniform[];
} {
  const { world: wData, trails } = getSharedWorldAndTrails(world);
  const x0 = chunkIdx * BZ_TERRAIN_CHUNK_WIDTH;
  const cw = Math.min(BZ_TERRAIN_CHUNK_WIDTH, BZ_WORLD_WIDTH - x0);
  const height = BZ_WORLD_HEIGHT;
  const x1 = x0 + cw;

  const trailMask = rasterizeTrailMask(trails, x0, x1, height, SCRATCH_TRAIL_MASK);
  const trailFirst = Math.floor(x0 / STEP);
  const trailCols = Math.ceil(x1 / STEP) - trailFirst;
  const halfRows = Math.ceil(height / STEP);
  const surfCols = Math.ceil(cw / STEP);
  const pads = getBeutezugChunkPads(x0, x1);

  // Fill coarse surface tags (~0.1ms) so micro-flora places leaves, gravel pebbles & grass tufts identically!
  const surfTags = SCRATCH_SURF_TAGS.subarray(0, surfCols * halfRows);
  surfTags.fill(SURF_GRASS);
  for (let row = SKY_BOTTOM >> 1; row < halfRows; row++) {
    const py = row << 1;
    const tRow = row * trailCols - trailFirst;
    const sRow = row * surfCols;
    for (let col = 0; col < surfCols; col++) {
      const px = x0 + (col << 1);
      let tag = SURF_GRASS;
      const pathW = trailMask[tRow + (px >> 1)]! * INV_255;
      if (pathW > 0.53) tag = SURF_PATH;
      for (let pi = 0; pi < pads.length; pi++) {
        const p = pads[pi]!;
        if (px < p.x0 || px > p.x1 || py < p.y0 || py > p.y1) continue;
        if (p.kind === PAD_PATIO) { tag = SURF_PATIO; break; }
        if (p.kind === PAD_GRAVEL) { tag = SURF_GRAVEL; break; }
        if (p.kind === PAD_SOIL && pathW < 0.42) tag = SURF_YARD;
        else if (p.kind === PAD_ALPINE_YARD && tag === SURF_GRASS) tag = SURF_YARD;
        else if (p.kind === PAD_LEAF_BED && tag === SURF_GRASS) tag = SURF_LEAF;
      }
      surfTags[sRow + col] = tag;
    }
  }

  const byteLen = cw * height * 4;
  const overlayPixels = SCRATCH_OVERLAY.subarray(0, byteLen);
  overlayPixels.fill(0);
  const pixels = new Uint32Array(overlayPixels.buffer, overlayPixels.byteOffset, cw * height);
  const pen = new PixelPen(pixels, cw, height, x0);

  paintHorizonTreeline(pen, x0, cw);
  paintMicroFlora(pen, surfTags, trailMask, x0, x1, height, trailFirst, trailCols, surfCols, halfRows);
  paintCoverDetails(pixels, pen, wData, trailMask, x0, cw, height, trailFirst, trailCols, halfRows);
  drawVinschgauWaal(pen, x0, x1);
  drawKaltererSee(pen, x0, x1);
  drawReschensee(pen, x0, x1);
  drawPragserWildsee(pen, x0, x1);
  drawKarersee(pen, x0, x1);

  if (x0 === 0) {
    pen.fillStyle = 'rgba(7,18,16,.55)';
    pen.fillRect(0, SKY_BOTTOM, 14, height - SKY_BOTTOM);
  }
  if (x1 >= BZ_WORLD_WIDTH) {
    pen.fillStyle = 'rgba(7,18,16,.55)';
    pen.fillRect(BZ_WORLD_WIDTH - 14, SKY_BOTTOM, 14, height - SKY_BOTTOM);
  }

  return { width: cw, height, x0, trailMask, trailCols, halfRows, overlayPixels, pads };
}
