import { drawWaal } from './ValleyTerrain';
import { drawWaalPath } from './WaalPathTerrain';
import { drawKalternLake } from './LakeTerrain';
import { drawLindenMeadow } from './LindenMeadowTerrain';
import { PixelPen, type RectPen } from './PixelPen';
import { trailCoverage } from '../config/gardenTrails';
import type { GroundTileKind, WorldDefinition } from '../config/worldData';
import { stretchAt, ux, wx as layoutX } from '../config/worldLayout';
import { STRETCH_INFO, type StretchInfo } from '../config/journeyStretches';

type StretchGround = StretchInfo['ground'];

/** Ground style of a journey stretch at world x, or null inside the gardens. */
function stretchGroundAt(x: number): StretchGround | null {
  const s = stretchAt(x);
  return s ? STRETCH_INFO[s.id].ground : null;
}

/** Woodland floor: beyond the road in the gardens, and in the forest stretches. */
function woodlandAt(x: number): boolean {
  const g = stretchGroundAt(x);
  return g ? g === 'forest' || g === 'chestnut' || g === 'clearing' : ux(x) > 4488;
}

function hashInt(x: number, y: number, seed: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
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

/**
 * valueNoise2d for whole rows of a bake. Neighbouring samples share their lattice cell, so the
 * corners are hashed once per cell and each sample is one blend between two stored lines.
 * Same arithmetic in the same order: the values match valueNoise2d to the last bit.
 */
class NoiseRows {
  private readonly cells: Int32Array;
  private readonly blends: Float64Array;
  private readonly corners: Float64Array;
  private readonly firstCell: number;
  private readonly out: Float64Array;
  private upper: Float64Array;
  private lower: Float64Array;
  private line = NaN;

  constructor(xs: Float64Array, private readonly seed: number) {
    const n = xs.length;
    this.cells = new Int32Array(n);
    this.blends = new Float64Array(n);
    this.out = new Float64Array(n);
    this.upper = new Float64Array(n);
    this.lower = new Float64Array(n);
    this.firstCell = Math.floor(xs[0] ?? 0);
    for (let i = 0; i < n; i++) {
      const cell = Math.floor(xs[i]!);
      this.cells[i] = cell - this.firstCell;
      this.blends[i] = smoothstep(xs[i]! - cell);
    }
    this.corners = new Float64Array((this.cells[n - 1] ?? 0) + 2);
  }

  private fill(line: Float64Array, yi: number): void {
    const { cells, blends, corners, firstCell, seed } = this;
    for (let c = 0; c < corners.length; c++) corners[c] = hashInt(firstCell + c, yi, seed);
    for (let i = 0; i < line.length; i++) {
      const left = corners[cells[i]!]!;
      line[i] = left + (corners[cells[i]! + 1]! - left) * blends[i]!;
    }
  }

  /** The noise of every column at height y, valid until the next call. */
  row(y: number): Float64Array {
    const yi = Math.floor(y);
    if (yi !== this.line) {
      if (yi === this.line + 1) [this.upper, this.lower] = [this.lower, this.upper];
      else this.fill(this.upper, yi);
      this.fill(this.lower, yi + 1);
      this.line = yi;
    }
    const { upper, lower, out } = this;
    const blendY = smoothstep(y - yi);
    for (let i = 0; i < out.length; i++) out[i] = upper[i]! + (lower[i]! - upper[i]!) * blendY;
    return out;
  }
}

/** fbm2d for whole rows of a bake. */
class FbmRows {
  private readonly coarse: NoiseRows;
  private readonly middle: NoiseRows;
  private readonly fine: NoiseRows;
  private readonly out: Float64Array;

  constructor(columns: Float64Array, private readonly scale: number, seed: number) {
    this.coarse = new NoiseRows(columns.map(px => px * scale), seed);
    this.middle = new NoiseRows(columns.map(px => px * scale * 2.13), seed + 17);
    this.fine = new NoiseRows(columns.map(px => px * scale * 4.31), seed + 37);
    this.out = new Float64Array(columns.length);
  }

  row(py: number): Float64Array {
    const y = py * this.scale, { out } = this;
    const coarse = this.coarse.row(y), middle = this.middle.row(y * 2.13), fine = this.fine.row(y * 4.31);
    for (let i = 0; i < out.length; i++) out[i] = coarse[i]! * 0.62 + middle[i]! * 0.27 + fine[i]! * 0.11;
    return out;
  }
}

function fbm2d(x: number, y: number, seed: number): number {
  return (
    valueNoise2d(x, y, seed) * 0.62 +
    valueNoise2d(x * 2.13, y * 2.13, seed + 17) * 0.27 +
    valueNoise2d(x * 4.31, y * 4.31, seed + 37) * 0.11
  );
}

/** One bit per ground kind that the macro terrain blends; all other kinds share the first bit. */
const PLAIN = 1, LEAF_BED = 2, MOSS = 4, LUSH = 8, GRAVEL = 16, PATIO = 32, SOIL_BED = 64;
const KIND_BITS: Partial<Record<GroundTileKind, number>> = {
  leaf_bed: LEAF_BED, moss: MOSS, grass_lush: LUSH, gravel: GRAVEL, patio: PATIO, soil: SOIL_BED
};

/**
 * How much of a ground kind lies around a point, blended smoothly between the tile centres.
 * Most points sit between four tiles of one kind, which the stored cells tell at a glance.
 */
class TileWeights {
  private readonly tiles: Uint8Array;
  /** The kinds at the four corners between this tile, its right, lower and lower right neighbour. */
  private readonly cells: Uint8Array;
  private readonly first: number;
  private readonly cols: number;
  private at = 0;
  private gx = 0;
  private gy = 0;

  private readonly tileSize: number;
  private readonly lastX: number;
  private readonly lastY: number;

  constructor(world: TerrainWorld, x0: number, x1: number) {
    const { tileSize, tilesX, tilesY, groundGrid } = world;
    this.tileSize = tileSize;
    this.lastX = tilesX - 1;
    this.lastY = tilesY - 1;
    // Samples are warped by up to 36px and look one tile further.
    this.first = Math.max(0, Math.floor(x0 / tileSize) - 3);
    this.cols = Math.min(tilesX, Math.ceil(x1 / tileSize) + 3) - this.first;
    this.tiles = new Uint8Array(this.cols * tilesY);
    this.cells = new Uint8Array(this.cols * tilesY);
    for (let ty = 0; ty < tilesY; ty++) {
      for (let c = 0; c < this.cols; c++) {
        this.tiles[ty * this.cols + c] = KIND_BITS[groundGrid[ty]?.[this.first + c] ?? 'grass'] ?? PLAIN;
      }
    }
    for (let ty = 0; ty < tilesY; ty++) {
      for (let c = 0; c < this.cols; c++) {
        const at = ty * this.cols + c;
        this.cells[at] = this.tiles[at]! | this.tiles[at + this.right(c)]! | this.tiles[at + this.below(ty)]! |
          this.tiles[at + this.right(c) + this.below(ty)]!;
      }
    }
  }

  private right(c: number): number {
    return c < this.cols - 1 ? 1 : 0;
  }

  private below(ty: number): number {
    return ty < this.lastY ? this.cols : 0;
  }

  /** Whether any of these kinds can show up in the rows y0 to y1. */
  anyIn(y0: number, y1: number, kinds: number): boolean {
    const row = (y: number) => Math.min(this.lastY, Math.max(0, Math.floor(y / this.tileSize - 0.5)));
    for (let ty = row(y0); ty <= row(y1); ty++) {
      for (let c = 0; c < this.cols; c++) if (this.cells[ty * this.cols + c]! & kinds) return true;
    }
    return false;
  }

  /** Looks at a point and tells which kinds lie around it. */
  moveTo(px: number, py: number): number {
    this.gx = px / this.tileSize - 0.5;
    this.gy = py / this.tileSize - 0.5;
    let tx = Math.floor(this.gx) | 0, ty = Math.floor(this.gy) | 0;
    tx = tx < 0 ? 0 : tx > this.lastX ? this.lastX : tx;
    ty = ty < 0 ? 0 : ty > this.lastY ? this.lastY : ty;
    return this.cells[this.at = ty * this.cols + tx - this.first]!;
  }

  weight(kind: number): number {
    const { at, cols, tiles } = this;
    const cell = this.cells[at]!;
    if (!(cell & kind)) return 0;
    if (cell === kind) return 1;
    const ty = Math.floor(at / cols), c = at - ty * cols;
    const right = this.right(c), below = this.below(ty);
    const fx = smoothstep(Math.max(0, Math.min(1, this.gx - (this.first + c))));
    const fy = smoothstep(Math.max(0, Math.min(1, this.gy - ty)));
    const w00 = tiles[at] === kind ? 1 : 0;
    const w10 = tiles[at + right] === kind ? 1 : 0;
    const w01 = tiles[at + below] === kind ? 1 : 0;
    const w11 = tiles[at + below + right] === kind ? 1 : 0;
    const top = w00 + (w10 - w00) * fx;
    const bot = w01 + (w11 - w01) * fx;
    return top + (bot - top) * fy;
  }
}

/** Pack RGB hex (0xRRGGBB) into little-endian Uint32 ABGR for direct ImageData writes */
function rgbToAbgr(hex: number): number {
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  return ((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

const PAL = {
  grass0: rgbToAbgr(0x223e32),
  grass1: rgbToAbgr(0x2d5036),
  grass2: rgbToAbgr(0x395f39),
  grass3: rgbToAbgr(0x496e3b),
  grass4: rgbToAbgr(0x597c40),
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
  gravelHi: rgbToAbgr(0x9ca4a8),
  gravelMid: rgbToAbgr(0x7e878c),
  gravelDark: rgbToAbgr(0x636c72),
  patioHi: rgbToAbgr(0xa6a292),
  patioWarm: rgbToAbgr(0x91887c),
  patioShade: rgbToAbgr(0x686967),
  patioMid: rgbToAbgr(0x797d78),
  patioDark: rgbToAbgr(0x5d625e)
} as const;

const HAY = [0x36472a,0x4b5c2c,0x626e31,0x78803e,0x9a934c].map(rgbToAbgr);
const UNDERSTORY = [0x202f29,0x2a4033,0x314934,0x43532e,0x5c6236].map(rgbToAbgr);
// Sphagnum and sedge, sun-dried steppe grass, a storm clearing's bare earth, short grazed turf.
const MOOR = [0x1f2b22,0x2a3a28,0x3a4c2c,0x55632f,0x76783a].map(rgbToAbgr);
const STEPPE = [0x45452c,0x5a5732,0x716a3a,0x8a7f45,0xa39352].map(rgbToAbgr);
const CLEARING = [0x29261d,0x363323,0x3f4a2c,0x4f5a30,0x6a6a38].map(rgbToAbgr);
const PASTURE = [0x2a4a30,0x355934,0x426a38,0x52783c,0x638842].map(rgbToAbgr);
// Watered garden turf between the beds; autumn-gold grass on the vine terraces.
const VEGETABLE = [0x24452e,0x2e5634,0x3a6638,0x4a763c,0x5b8541].map(rgbToAbgr);
const VINEYARD = [0x3a4428,0x4e572c,0x666a33,0x7e7c3c,0x988f48].map(rgbToAbgr);
// The Lindenwiese: deep, wet, unsprayed grass, still green in autumn.
const MEADOW = [0x21462f,0x2a5734,0x356a3a,0x437c3f,0x548e45].map(rgbToAbgr);
// Tilled bed soil: furrow shadow, dark crumb, mid crumb, ridge top.
const SOIL = [0x2a1d16,0x3a2a1e,0x4b3626,0x5f4630].map(rgbToAbgr);
const STYLE_TONES: Partial<Record<StretchGround, readonly number[]>> = {
  moor: MOOR, steppe: STEPPE, clearing: CLEARING, pasture: PASTURE, vegetable: VEGETABLE, vineyard: VINEYARD,
  meadow: MEADOW
};
const GRASS_TONES: readonly number[] = [PAL.grass0, PAL.grass1, PAL.grass2, PAL.grass3, PAL.grass4];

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

// Small leaf fans emerge from one shaded root. These are ground detail, never hiding places.
function herb(pen: RectPen, x: number, y: number, size: number): void {
  pen.fillStyle = 'rgba(20,29,25,.45)';
  pen.fillRect(x - size, y, size * 2 + 3, 2);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < size; i++) {
      const u = x + dir * i, v = y - Math.round(i * .6);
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

/** The village road: asphalt with worn tyre tracks, gutters and what grows and gathers along them. */
function drawRoad(pen: RectPen, left: number): void {
  pen.fillStyle = '#41444a';
  pen.fillRect(left, 64, 288, 896);
  for (const lane of [left + 60, left + 228]) {
    for (const dx of [-23, 23]) {
      pen.fillStyle = 'rgba(27,30,44,.16)';
      pen.fillRect(lane + dx - 7, 64, 14, 896);
      pen.fillRect(lane + dx - 3, 64, 6, 896);
    }
  }
  for (let i = 0; i < 3900; i++) {
    const x = left + Math.floor(hashInt(i, 1, 21) * 286);
    const y = 64 + Math.floor(hashInt(i, 1, 22) * 894);
    pen.fillStyle = i % 2 ? '#4c4e51' : '#373a42';
    pen.fillRect(x, y, 1 + i % 3, 1 + i % 2);
  }
  for (const side of [-1, 1]) {
    const curb = left + 144 + side * 144;
    pen.fillStyle = '#32343b';
    pen.fillRect(side < 0 ? curb : curb - 14, 64, 14, 896);
    for (let i = 0; i < 420; i++) {
      const y = 64 + Math.floor(hashInt(i, side, 30) * 895);
      if (y > 503 && y < 617) continue;
      const x = curb + side * Math.floor(hashInt(i, side, 31) * 48 - 14);
      if (i % 3 || (x - curb) * side < 0) fallenLeaf(pen, x, y, i % 2 ? '#a25b2c' : '#a5843c', i);
      else herb(pen, x, y, 3 + i % 6);
    }
  }
}

/** Plants and leaves around a tree reach this far; whatever grows beyond a region can spill into it. */
const SPILL = 400;

export type TerrainWorld = Pick<WorldDefinition, 'tileSize' | 'tilesX' | 'tilesY' | 'groundGrid' | 'props' | 'shelters'>;

const STEP = 2;

/** Mown swaths: pale bands of hay that follow the slope. */
function mown(wx: number, wy: number): boolean {
  return (wy + wx*.15 + 13*Math.sin(wx/95)) % 98 < 55;
}

/**
 * The large-scale ground in 2x2 cells: trails, beds, moss, leaf litter and grass that melt into
 * each other along noise-warped edges. Returns a function that paints the two pixel lines at py.
 */
function macroTerrain(
  world: TerrainWorld, pixels: Uint32Array, x0: number, x1: number, trailAt: (x: number, y: number) => number
): (py: number) => void {
  const cw = x1 - x0;
  const samples = Math.ceil(cw / STEP);
  const columns = Float64Array.from({ length: samples }, (_, i) => x0 + i * STEP);
  // Per column: the ground style of a journey stretch, or the legacy x inside the gardens.
  const colStretch = Array.from(columns, px => stretchGroundAt(px));
  const colLegacy = columns.map(px => ux(px) - px);
  const macroRows = new FbmRows(columns, 0.018, 101);
  const detailRows = new NoiseRows(columns.map(px => px * 0.095), 211);
  const warpRows = new FbmRows(columns, 0.042, 307);
  const bendXRows = new NoiseRows(columns.map(px => px / 81), 83);
  const bendYRows = new NoiseRows(columns.map(px => px / 92), 127);
  const bareRows = new FbmRows(columns, 0.036, 557);
  const tiles = new TileWeights(world, x0, x1);

  return py => {
    const row0 = py * cw - x0;
    const row1 = (py + 1) * cw - x0;
    const macro = macroRows.row(py), detail = detailRows.row(py * 0.095), warp = warpRows.row(py);
    const bendX = bendXRows.row(py / 73), bendY = bendYRows.row(py / 65), bare = bareRows.row(py);
    const paved = tiles.anyIn(py, py, GRAVEL | PATIO), tilled = tiles.anyIn(py - 3, py + 3, SOIL_BED);
    for (let column = 0; column < samples; column++) {
      const px = x0 + column * STEP;
      const nMacro = macro[column]!;
      const nDetail = detail[column]!;
      const dither = hashInt(px >> 1, py >> 1, 419);
      const nWarp = (warp[column]! - 0.5) * .66 + (dither - .5) * .08;
      const relief = nMacro * .58 + nDetail * .42 + (dither - .5) * .09;

      let gravelW = 0, patioW = 0, soilW = 0;
      if (paved) {
        tiles.moveTo(px, py);
        gravelW = tiles.weight(GRAVEL);
        patioW = tiles.weight(PATIO);
      }
      if (tilled) {
        tiles.moveTo(px, py + (nWarp * 6 | 0));
        soilW = tiles.weight(SOIL_BED);
      }
      // Warp soft boundaries over several tiles, leaving built edges and gates in place.
      const wx = px + (bendX[column]! - .5) * 72;
      const wy = py + (bendY[column]! - .5) * 66;
      const pathW = trailAt(px, py) + nWarp;
      const around = tiles.moveTo(wx, wy);
      const leafW = (around & LEAF_BED ? tiles.weight(LEAF_BED) : 0) + nWarp + (nMacro - .5) * .75;
      const mossW = (around & MOSS ? tiles.weight(MOSS) : 0) + nWarp + (nMacro - .5) * .85;
      const lushW = around & LUSH ? tiles.weight(LUSH) : 0;

      let abgr: number;
      if (patioW > 0.52) {
        const u = (px + (py & 16)) % 32, v = py % 16;
        const stone = hashInt(px - u, py - v, 87);
        if (!u || !v) abgr = PAL.patioDark;
        else if (u === 30 || v === 14 || relief < .22) abgr = PAL.patioShade;
        else if (u === 2 || v === 2 || relief > .77) abgr = PAL.patioHi;
        else abgr = stone > .6 ? PAL.patioWarm : PAL.patioMid;
      } else if (gravelW > 0.48) {
        const grit = relief * .68 + dither * .32;
        abgr = grit > .66 ? PAL.gravelHi : grit < .35 ? PAL.gravelDark : PAL.gravelMid;
      } else if (soilW > .5 && pathW < .41) {
        // Furrows run along the bed; the crumb breaks up the ridge tops.
        const furrow = (py + Math.round(Math.sin(px / 57) * 2)) % 8;
        const crumb = relief * .6 + dither * .4;
        abgr = soilW < .58 ? SOIL[1]! : furrow < 2 ? SOIL[0]! : furrow < 4 ? (crumb > .6 ? SOIL[2]! : SOIL[1]!)
          : crumb > .55 ? SOIL[3]! : SOIL[2]!;
      } else if (pathW > .53) {
        const dust = relief - Math.max(0, .86 - pathW) * .85;
        abgr = dust < .19 ? PAL.rimSoil : dust < .37 ? PAL.pathDark :
          dust < .5 ? PAL.pathMid : dust < .64 ? PAL.pathMidHi : PAL.pathHi;
      } else if (pathW > .41) {
        abgr = dither > .48 ? PAL.rimSoil : PAL.rimGrass;
      } else if (mossW > .45) {
        const moss = relief - Math.max(0, .8 - mossW) * .45;
        abgr = moss > .62 ? PAL.mossHi : moss > .36 ? PAL.mossMid : PAL.mossDark;
      } else if (leafW > .6) {
        if (relief > .62) abgr = PAL.leafHi;
        else if (relief < .36) abgr = PAL.leafDark;
        else abgr = PAL.leafMid;
      } else if (leafW > .25) {
        abgr = relief + (dither - .5) * .25 > .48 ? PAL.bareRimA : PAL.bareDark;
      } else {
        const bareNoise = bare[column]!;
        if (bareNoise > 0.77 && lushW < 0.25) {
          abgr = nDetail > 0.5 ? PAL.bareHi : PAL.bareDark;
        } else if (bareNoise > 0.72 && lushW < 0.25) {
          abgr = dither > 0.5 ? PAL.bareRimA : PAL.bareRimB;
        } else {
          const toneVal = relief - lushW * .12;
          const idx = Math.max(0, Math.min(4, Math.floor(toneVal * 6 - .5)));
          // Mown swaths between the fruit trees, dry contour strips below the
          // vines, then a darker woodland fringe opening into a grazed grove.
          const style = colStretch[column];
          let hay: boolean;
          let under: boolean;
          const own = style ? STYLE_TONES[style] : undefined;
          if (style) {
            // Journey stretches: mown margins, orchard lanes, woodland floor or a grazed grove.
            hay = style === 'hay' ? wy > 230 && mown(wx, wy)
              : style === 'orchard' ? (wy + wx*.02) % 140 < 30
              : style === 'chestnut' ? relief > .52 && wy < 810 : false;
            under = style === 'forest' || style === 'chestnut';
          } else {
            const lx = wx + colLegacy[column]!;
            hay = (lx < 930 && wy > 320 && wy < 845 && mown(wx, wy)) ||
              (lx > 1510 && lx < 2520 && wy < 640 && (wy + lx*.055) % 108 < 65) ||
              (lx > 5340 && relief > .52 && wy < 810);
            under = lx > 4490;
          }
          const tones = own ?? (hay ? HAY : under ? UNDERSTORY : GRASS_TONES);
          abgr = tones[idx] ?? PAL.grass1;
        }
      }

      pixels[row0 + px] = abgr;
      pixels[row0 + px + 1] = abgr;
      pixels[row1 + px] = abgr;
      pixels[row1 + px + 1] = abgr;
    }
  };
}

/**
 * Deterministically synthesizes the complete organic garden ground canvas:
 * - Fast single-pass Uint32Array ImageData synthesis for curved noise-warped transitions
 * - Natural damp soil rims, bare earth patches, mossy clearings & autumn leaf beds
 * - Irregular micro-flora (grass blades, clover, pebbles, twigs, wildflowers, baked leaf piles)
 * - Directional 3/4 ground cast shadows beneath all solid garden structures
 * It runs in small resumable steps (a few ms each on a phone), so the journey can bake the
 * ground ahead of the hedgehog across several frames instead of stalling one frame.
 */
export function* renderOrganicTerrainSteps(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  world: TerrainWorld,
  /** World x range drawn; the canvas origin sits at regionX0. Callers bake a margin and crop. */
  regionX0 = 0,
  regionX1 = world.tilesX * world.tileSize
): Generator<void, void, void> {
  const T = world.tileSize;
  const width = world.tilesX * T;
  const height = world.tilesY * T;
  const grid = world.groundGrid;
  const x0 = Math.max(0, regionX0 & ~1);
  const x1 = Math.min(width, regionX1);
  const cw = x1 - x0;

  // 1. Fast direct Uint32Array ImageData write (2x2 pixel-art macro terrain, 1 putImageData call)
  const imageData = ctx.createImageData(cw, height);
  const pixels = new Uint32Array(imageData.data.buffer);
  // The worn trails around this region only: a mask of the whole journey takes a phone seconds.
  const trailX0 = Math.max(0, x0 - SPILL), trailX1 = Math.min(width, x1 + SPILL);
  const trails = trailCoverage(width, height, STEP, trailX0, trailX1);
  const trailCols = Math.ceil(trailX1 / STEP) - trailX0 / STEP;
  const trailAt = (x: number, y: number) =>
    x >= trailX0 && x < trailX1 ? trails[(y >> 1) * trailCols + (x - trailX0 >> 1)]! / 255 : 0;
  yield;
  const paintRow = macroTerrain(world, pixels, x0, x1, trailAt);
  for (let py = 0; py < height; py += STEP) {
    paintRow(py);
    if (py % 16 === 14) yield;
  }
  // Leaves and plants follow the bare ground, not whatever was drawn onto it before.
  const soil = pixels.slice();
  const groundAt = (x: number, y: number) => x >= x0 && x < x1 ? soil[y * cw + x - x0] : undefined;
  const pen = new PixelPen(pixels, cw, height, x0);
  yield;
  const tx0 = Math.max(1, Math.floor(x0 / T) - 1);
  const tx1 = Math.min(world.tilesX - 1, Math.ceil(x1 / T) + 1);
  const near = (x: number, reach = 260) => x > x0 - reach && x < x1 + reach;
  const woodTiles = new Map<number, boolean>();
  const woodTile = (x: number) => {
    const tx = Math.floor(x / T);
    let v = woodTiles.get(tx);
    if (v === undefined) woodTiles.set(tx, v = woodlandAt(x));
    return v;
  };

  // 2. Fine 1px deterministic surface flora, pebbles, twigs, moss & leaf litter
  for (let ty = 1; ty < world.tilesY - 1; ty++) {
    yield;
    for (let tx = tx0; tx < tx1; tx++) {
      const kind = grid[ty]?.[tx] ?? 'grass';
      const bx = tx * T;
      const by = ty * T;
      const density = fbm2d(tx * 0.35, ty * 0.35, 701);

      // Follow the painted soil instead of cutting leaf litter off at the tile boundary.
      for (let i = 0; i < 15; i++) {
        const lx = bx + Math.floor(hashInt(tx, ty, 300 + i * 3) * T);
        const ly = by + Math.floor(hashInt(tx, ty, 301 + i * 3) * T);
        const ground = groundAt(lx, ly);
        const litter = ground === PAL.leafDark || ground === PAL.leafMid || ground === PAL.leafHi;
        const margin = ground === PAL.bareRimA || ground === PAL.bareDark;
        const edge = trailAt(lx, ly);
        const wood = woodTile(lx);
        if (litter || (margin && i < 5) || (edge > .08 && edge < .62 && i < 4) ||
            (wood && i < 2 && density > .42 && edge < .8)) {
          fallenLeaf(pen, lx, ly, ['#844325', '#ac6231', '#c8853a', '#733b22', '#687137'][i % 5]!, i);
        } else if (edge > .04 && edge < .45 && density > .4 && i < 8) {
          herb(pen, lx, ly, 3 + i % 4);
        }
      }

      if (kind === 'grass' || kind === 'grass_lush' || kind === 'meadow_flower') {
        const dry = stretchGroundAt(bx) === 'steppe';
        const tuftCount = Math.floor(2 + density * (kind === 'grass_lush' ? 7 : 5));
        for (let i = 0; i < tuftCount; i++) {
          const gx = bx + 2 + Math.floor(hashInt(tx, ty, 10 + i * 3) * (T - 4));
          const gy = by + 3 + Math.floor(hashInt(tx, ty, 11 + i * 3) * (T - 5));
          if (trailAt(gx, gy) > .67) continue;
          const lush = kind === 'grass_lush' || density > .59;
          const bladeH = 2 + Math.floor(hashInt(tx, ty, 12 + i * 3) * (lush ? 5 : 3));
          const lean = gx % 2 ? 1 : -1;
          pen.fillStyle = 'rgba(17,35,27,.45)';
          pen.fillRect(gx - 1, gy + 1, 5, 1);
          pen.fillRect(gx + 1, gy - bladeH + 2, 1, bladeH - 1);
          pen.fillStyle = dry ? '#8a7a3a' : lush ? '#497038' : '#567c41';
          pen.fillRect(gx, gy - bladeH + 1, 1, bladeH);
          pen.fillRect(gx - lean, gy - 1, 1, 2);
          pen.fillStyle = dry ? (i % 3 ? '#b09a52' : '#cdb76a') : i % 3 ? '#709145' : '#87a453';
          pen.fillRect(gx + lean, gy - bladeH, 1, 2);
          pen.fillRect(gx - 2 * lean, gy - 2, 1, 1);
        }

        if (hashInt(tx, ty, 91) > 0.68) {
          const cx = bx + 5 + Math.floor(hashInt(tx, ty, 92) * 20);
          const cy = by + 5 + Math.floor(hashInt(tx, ty, 93) * 20);
          pen.fillStyle = '#5f9451';
          pen.fillRect(cx, cy, 2, 1);
          pen.fillRect(cx + 1, cy - 1, 1, 3);
        }
        if (hashInt(tx, ty, 97) > 0.84) {
          const sx = bx + 4 + Math.floor(hashInt(tx, ty, 98) * 22);
          const sy = by + 4 + Math.floor(hashInt(tx, ty, 99) * 22);
          pen.fillStyle = '#6f797d';
          pen.fillRect(sx, sy, 3, 2);
          pen.fillStyle = '#929ca0';
          pen.fillRect(sx, sy, 2, 1);
        }

        const flowerCount =
          kind === 'meadow_flower'
            ? 3 + Math.floor(density * 3)
            : hashInt(tx, ty, 112) > 0.84
              ? 1
              : 0;
        // A patch shares a dominant species over several tiles. Beyond the
        // road only an occasional dry seed head remains under the canopy.
        const patch = valueNoise2d(tx / 3, ty / 3, 119);
        for (let f = 0; f < flowerCount; f++) {
          const fx = bx + 4 + Math.floor(hashInt(tx, ty, 120 + f * 3) * (T - 8));
          const fy = by + 4 + Math.floor(hashInt(tx, ty, 121 + f * 3) * (T - 8));
          if (trailAt(fx, fy) > .52) continue;
          const variation = hashInt(tx, ty, 122 + f * 3);
          const woodFlower = woodTile(fx);
          if (woodFlower && variation < .74) continue;
          pen.fillStyle = '#28472b';
          pen.fillRect(fx, fy, 1, 5);
          pen.fillRect(fx - 2, fy + 2, 2, 1);
          if (woodFlower || variation < .12) {
            pen.fillStyle = '#935729';
            pen.fillRect(fx-1, fy-1, 3, 3);
            pen.fillStyle = '#d1a462';
            pen.fillRect(fx-1, fy-1, 2, 1);
          } else if (patch + variation*.16 > .61) {
            pen.fillStyle = '#963962';
            pen.fillRect(fx-2, fy-1, 5, 2);
            pen.fillStyle = '#e993b0';
            for (const dx of [-2, 0, 2]) pen.fillRect(fx+dx, fy-2, 1, 2);
          } else {
            pen.fillStyle = '#b29b6b';
            pen.fillRect(fx-2, fy, 5, 1);
            pen.fillStyle = '#efe5c3';
            pen.fillRect(fx-3, fy-1, 2, 1);
            pen.fillRect(fx-1, fy-2, 3, 2);
            pen.fillRect(fx+2, fy-1, 2, 1);
          }
        }
      } else if (kind === 'gravel') {
        // Sharp pale crushed gravel stones (lifeless ecological contrast!)
        for (let i = 0; i < 8; i++) {
          const sx = bx + 2 + Math.floor(hashInt(tx, ty, 500 + i * 3) * (T - 5));
          const sy = by + 2 + Math.floor(hashInt(tx, ty, 501 + i * 3) * (T - 5));
          pen.fillStyle = '#54545a';
          pen.fillRect(sx, sy + 1, 4 + i % 2, 2);
          pen.fillStyle = i % 3 === 0 ? '#adaaa4' : '#8c959b';
          pen.fillRect(sx, sy, 3 + i % 2, 2);
          pen.fillStyle = '#c4bfb3';
          pen.fillRect(sx + 1, sy - 1, 2, 1);
        }
      } else if (kind === 'path') {
        const pebbleCount = 3 + Math.floor(density * 4);
        for (let i = 0; i < pebbleCount; i++) {
          const pxX = bx + 3 + Math.floor(hashInt(tx, ty, 200 + i * 3) * (T - 6));
          const pxY = by + 3 + Math.floor(hashInt(tx, ty, 201 + i * 3) * (T - 6));
          if (trailAt(pxX, pxY) < .48) continue;
          const isStone = hashInt(tx, ty, 202 + i * 3) > 0.72;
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
      } else if (kind === 'leaf_bed') {
        if (hashInt(tx, ty, 355) > 0.65) {
          const tx0 = bx + 6 + Math.floor(hashInt(tx, ty, 356) * 16);
          const ty0 = by + 6 + Math.floor(hashInt(tx, ty, 357) * 16);
          pen.fillStyle = '#5c3e26';
          pen.fillRect(tx0, ty0, 6, 1);
          pen.fillRect(tx0 + 4, ty0 - 1, 3, 1);
        }
      } else if (kind === 'moss') {
        for (let i = 0; i < 4; i++) {
          const mx = bx + 4 + Math.floor(hashInt(tx, ty, 400 + i * 2) * (T - 10));
          const my = by + 4 + Math.floor(hashInt(tx, ty, 401 + i * 2) * (T - 8));
          pen.fillStyle = '#6ea055';
          pen.fillRect(mx, my, 4, 2);
          pen.fillStyle = '#85b867';
          pen.fillRect(mx + 1, my, 2, 1);
        }
      }
    }
  }

  // Let shade, windblown leaves and low plants spill out from either side of the same
  // hedge. Beyond the road the same ground cover spreads further under the orchard.
  let spilled = 0;
  for (const prop of world.props) {
    if (!near(prop.x)) continue;
    const tree = prop.kind === 'garden_tree';
    if (!tree && !prop.isCover && prop.kind !== 'hedge_block' && prop.kind !== 'stone_wall') continue;
    if (++spilled % 16 === 0) yield;
    const isGrandTree =
      prop.treeSpecies === 'apple_grand' ||
      prop.treeSpecies === 'cherry' ||
      prop.treeSpecies === 'beech' ||
      prop.treeSpecies === 'valley_oak' ||
      prop.treeSpecies === 'willow' ||
      prop.treeSpecies === 'silver_poplar';
    const isMediumOrchard =
      prop.treeSpecies === 'pear' ||
      prop.treeSpecies === 'plum' ||
      prop.treeSpecies === 'quince' ||
      prop.treeSpecies === 'larch' ||
      prop.treeSpecies === 'spruce' ||
      prop.treeSpecies === 'scots_pine' ||
      prop.treeSpecies === 'birch' ||
      prop.treeSpecies === 'alder' ||
      prop.treeSpecies === 'poplar' ||
      prop.treeSpecies === 'ash' ||
      prop.treeSpecies === 'bird_cherry';
    const spread = tree
      ? (woodTile(prop.x) ? 115 : isGrandTree ? 102 : isMediumOrchard ? 84 : 68)
      : prop.isCover ? 42 : 38;
    const cy = prop.y - (tree ? 0 : 14);
    const count = tree ? (isGrandTree ? 72 : 54) : prop.isCover ? 14 : 9;
    for (let i = 0; i < count; i++) {
      const angle = hashInt(prop.x, prop.y, i * 3) * Math.PI * 2;
      const r = spread * Math.sqrt(hashInt(prop.x, prop.y, i * 3 + 1));
      const x = Math.round(prop.x + r * Math.cos(angle));
      const y = Math.round(cy + r * Math.sin(angle) * (tree ? .58 : .87));
      if (x < 0 || y < 0 || x >= width || y >= height || trailAt(x, y) > .52) continue;
      const surface = grid[Math.floor(y / T)]?.[Math.floor(x / T)];
      if (surface === 'patio' || surface === 'gravel') continue;
      if (i % 3 === 0) {
        pen.fillStyle = 'rgba(14,32,28,.14)';
        pen.fillEllipse(x, y, 10 + i % 13, 5 + i % 7);
      }
      if (i % 2) {
        herb(pen, x, y, 4 + i % 5);
        herb(pen, x + 7, y + 2, 3 + i % 3);
      } else {
        fallenLeaf(pen, x, y, i % 4 ? '#9c5829' : '#936931', i / 2);
      }
    }
  }

  yield;
  // 3. Bake static ground decorations (wildflower patches & leaf clusters) right into ground texture
  for (const prop of world.props) {
    if (!near(prop.x, 40)) continue;
    if (prop.kind === 'wildflower_patch') {
      const palettes: ReadonlyArray<readonly [string, string]> = [
        ['#f5f0db', '#e4b749'],
        ['#8db8eb', '#dceafc'],
        ['#e89ab2', '#f7dce5']
      ];
      const pal = palettes[(prop.variant ?? 0) % palettes.length] ?? palettes[0]!;
      const stems: Array<[number, number]> = [
        [-8, -4],
        [-1, -8],
        [7, -3],
        [-4, 2],
        [4, 3]
      ];
      for (const [dx, dy] of stems) {
        const fx = Math.round(prop.x + dx);
        const fy = Math.round(prop.y + dy);
        pen.fillStyle = '#294c2c';
        pen.fillRect(fx, fy + 2, 1, 5);
        pen.fillStyle = '#477844';
        pen.fillRect(fx - 1, fy + 4, 2, 1);
        pen.fillStyle = pal[0];
        pen.fillRect(fx - 1, fy, 3, 2);
        pen.fillRect(fx, fy - 1, 1, 3);
        pen.fillStyle = pal[1];
        pen.fillRect(fx, fy, 1, 1);
      }
    } else if (prop.kind === 'leaf_pile_decor') {
      const colors =
        (prop.variant ?? 0) === 0
          ? ['#9c5527', '#bd7332', '#d79642', '#7d4120']
          : ['#8c4b23', '#b3662c', '#c9883b', '#6d7a39'];
      const pts: Array<[number, number]> = [
        [-10, -2],
        [-3, -6],
        [5, -4],
        [-6, 3],
        [2, 2],
        [9, 1],
        [-1, -1]
      ];
      pts.forEach(([dx, dy], idx) => {
        const lx = Math.round(prop.x + dx);
        const ly = Math.round(prop.y + dy);
        fallenLeaf(pen, lx, ly, colors[idx % colors.length]!, idx);
      });
    }
  }

  // Asphalt, drainage strips and roadside growth share the ground bake. The stripes,
  // island and moving traffic are drawn above it by AutumnJourney.
  const road = layoutX(4200);
  if (road + 360 > x0 && road - 72 < x1) drawRoad(pen, road);
  drawWaal(pen, x0, x1);
  drawWaalPath(pen, x0, x1);
  drawKalternLake(pen, x0, x1);

  // Everything so far went straight into the pixels; soft shapes need the canvas.
  ctx.putImageData(imageData, 0, 0);
  ctx.save();
  ctx.translate(-x0, 0);
  drawLindenMeadow(ctx, x0, x1);

  yield;
  // 4. Bake directional 3/4 ground cast shadows (SE-offset for grounded depth)
  ctx.fillStyle = 'rgba(10, 18, 15, 0.34)';
  for (const prop of world.props) {
    if (!near(prop.x, 160)) continue;
    if (prop.kind === 'landmark' && prop.runWidth) continue;
    if (prop.kind !== 'garden_tree' && (!prop.solid || !prop.collider)) continue;
    const c = prop.collider;
    if (prop.kind === 'garden_tree') {
      const isGrand =
        prop.treeSpecies === 'apple_grand' ||
        prop.treeSpecies === 'cherry' ||
        prop.treeSpecies === 'beech' ||
        prop.treeSpecies === 'valley_oak' ||
        prop.treeSpecies === 'willow' ||
        prop.treeSpecies === 'silver_poplar';
      const isMedium =
        prop.treeSpecies === 'pear' ||
        prop.treeSpecies === 'plum' ||
        prop.treeSpecies === 'quince' ||
        prop.treeSpecies === 'larch' ||
        prop.treeSpecies === 'spruce' ||
        prop.treeSpecies === 'scots_pine' ||
        prop.treeSpecies === 'birch' ||
        prop.treeSpecies === 'alder' ||
        prop.treeSpecies === 'poplar' ||
        prop.treeSpecies === 'ash' ||
        prop.treeSpecies === 'bird_cherry';
      const shadeScale = (isGrand ? 1.52 : isMedium ? 1.22 : 1) * (prop.treeScale ?? 1);
      // Broken canopy shade and a smaller, darker root contact.
      ctx.save();
      ctx.fillStyle = 'rgba(13,25,32,.17)';
      ctx.beginPath();
      const dappleCount = isGrand ? 52 : 36;
      for (let i = 0; i < dappleCount; i++) {
        const x = prop.x + 16 * shadeScale + Math.floor(hashInt(prop.x, i, 70) * 68 * shadeScale) - 34 * shadeScale;
        const y = prop.y + 7 + Math.floor(hashInt(prop.y, i, 71) * 26 * shadeScale) - 13 * shadeScale;
        ctx.moveTo(x + 12 * shadeScale, y);
        ctx.ellipse(x, y, 12 * shadeScale, 6 * shadeScale, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(prop.x + 3, prop.y, 18 * shadeScale, 6.5 * shadeScale, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (c && (prop.kind === 'hedge_block' || prop.kind === 'stone_wall')) {
      ctx.fillRect(Math.round(c.x + 4), Math.round(c.y + c.height - 2), Math.round(c.width + 4), 10);
    } else if (c) {
      ctx.beginPath();
      ctx.ellipse(
        c.x + c.width / 2 + 4,
        c.y + c.height - 1,
        c.width * 0.56,
        Math.max(5, c.height * 0.4),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  ctx.fillStyle = 'rgba(10, 18, 15, 0.32)';
  for (const shelter of world.shelters) {
    const rx = shelter.id === 'shelter_deadwood_pile' ? 44 : 31;
    const ry = shelter.id === 'shelter_deadwood_pile' ? 13 : 10;
    ctx.beginPath();
    ctx.ellipse(shelter.x + 4, shelter.y - 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(10, 18, 15, 0.25)';
  for (const prop of world.props) {
    if (!prop.isCover || !near(prop.x, 40)) continue;
    ctx.beginPath();
    ctx.ellipse(prop.x + 3, prop.y - 4, 19, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
