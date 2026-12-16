import { drawWaal } from './ValleyTerrain';
import { drawWaalPath } from './WaalPathTerrain';
import { drawKalternLake } from './LakeTerrain';
import { drawLindenMeadow } from './LindenMeadowTerrain';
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

let trailCache: { width: number; height: number; mask: Uint8Array } | null = null;
function worldTrails(width: number, height: number): Uint8Array {
  if (trailCache?.width !== width || trailCache.height !== height) {
    trailCache = { width, height, mask: trailCoverage(width, height, 2) };
  }
  return trailCache.mask;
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

function fbm2d(x: number, y: number, seed: number): number {
  return (
    valueNoise2d(x, y, seed) * 0.62 +
    valueNoise2d(x * 2.13, y * 2.13, seed + 17) * 0.27 +
    valueNoise2d(x * 4.31, y * 4.31, seed + 37) * 0.11
  );
}

function sampleTileWeight(
  grid: GroundTileKind[][],
  tilesX: number,
  tilesY: number,
  tileSize: number,
  px: number,
  py: number,
  target: GroundTileKind
): number {
  const gx = px / tileSize - 0.5;
  const gy = py / tileSize - 0.5;
  const x0 = Math.max(0, Math.min(tilesX - 1, Math.floor(gx)));
  const y0 = Math.max(0, Math.min(tilesY - 1, Math.floor(gy)));
  const x1 = Math.max(0, Math.min(tilesX - 1, x0 + 1));
  const y1 = Math.max(0, Math.min(tilesY - 1, y0 + 1));
  const fx = smoothstep(Math.max(0, Math.min(1, gx - x0)));
  const fy = smoothstep(Math.max(0, Math.min(1, gy - y0)));

  const w00 = grid[y0]?.[x0] === target ? 1 : 0;
  const w10 = grid[y0]?.[x1] === target ? 1 : 0;
  const w01 = grid[y1]?.[x0] === target ? 1 : 0;
  const w11 = grid[y1]?.[x1] === target ? 1 : 0;

  const top = w00 + (w10 - w00) * fx;
  const bot = w01 + (w11 - w01) * fx;
  return top + (bot - top) * fy;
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

function fallenLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, index: number): void {
  const lean = index % 2 ? 1 : -1;
  ctx.fillStyle = 'rgba(29,15,12,.54)';
  ctx.fillRect(x, y + 1, 5, 2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 4, 2);
  ctx.fillRect(x + lean, y - 1, 4, 1);
  ctx.fillRect(x + 1 + 2 * lean, y - 2, 2, 1);
  ctx.fillStyle = 'rgba(255,217,120,.3)';
  ctx.fillRect(x + 1 + lean, y - 1, 2, 1);
  ctx.fillStyle = 'rgba(60,22,12,.55)';
  ctx.fillRect(x + 2, y, 2, 1);
  ctx.fillRect(x + 1 - lean, y + 1, 2, 1);
}

// Small leaf fans emerge from one shaded root. These are ground detail, never hiding places.
function herb(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.fillStyle = 'rgba(20,29,25,.45)';
  ctx.fillRect(x - size, y, size * 2 + 3, 2);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < size; i++) {
      const u = x + dir * i, v = y - Math.round(i * .6);
      ctx.fillStyle = '#29472b';
      ctx.fillRect(u, v - 1, 2, 3);
      ctx.fillStyle = i < size / 2 ? '#527333' : '#829842';
      ctx.fillRect(u, v - 2, 2, 1);
    }
  }
  ctx.fillStyle = '#426231';
  ctx.fillRect(x - 1, y - size, 3, size);
  ctx.fillStyle = '#9baf55';
  ctx.fillRect(x - 1, y - size - 1, 1, 3);
}

type TerrainWorld = Pick<WorldDefinition, 'tileSize' | 'tilesX' | 'tilesY' | 'groundGrid' | 'props' | 'shelters'>;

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
  ctx: CanvasRenderingContext2D,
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

  const STEP = 2;
  const trails = worldTrails(width, height);
  const trailAt = (x: number, y: number) => trails[(y >> 1) * (width >> 1) + (x >> 1)]! / 255;
  const groundAt = (x: number, y: number) => x >= x0 && x < x1 ? pixels[y * cw + x - x0] : undefined;
  // Per column: the ground style of a journey stretch, or the legacy x inside the gardens.
  const colStretch: (StretchGround | null)[] = [];
  const colLegacy: number[] = [];
  for (let px = x0; px < x1; px += STEP) {
    colStretch.push(stretchGroundAt(px));
    colLegacy.push(ux(px) - px);
  }
  for (let py = 0; py < height; py += STEP) {
    const row0 = py * cw - x0;
    const row1 = (py + 1) * cw - x0;
    for (let px = x0; px < x1; px += STEP) {
      const nMacro = fbm2d(px * 0.018, py * 0.018, 101);
      const nDetail = valueNoise2d(px * 0.095, py * 0.095, 211);
      const dither = hashInt(px >> 1, py >> 1, 419);
      const nWarp = (fbm2d(px * 0.042, py * 0.042, 307) - 0.5) * .66 + (dither - .5) * .08;
      const relief = nMacro * .58 + nDetail * .42 + (dither - .5) * .09;

      // Warp soft boundaries over several tiles, leaving built edges and gates in place.
      const wx = px + (valueNoise2d(px / 81, py / 73, 83) - .5) * 72;
      const wy = py + (valueNoise2d(px / 92, py / 65, 127) - .5) * 66;
      const pathW = trailAt(px, py) + nWarp;
      const leafW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, wx, wy, 'leaf_bed') + nWarp + (nMacro - .5) * .75;
      const mossW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, wx, wy, 'moss') + nWarp + (nMacro - .5) * .85;
      const lushW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, wx, wy, 'grass_lush');
      const gravelW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, px, py, 'gravel');
      const patioW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, px, py, 'patio');
      const soilW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, px, py + (nWarp * 6 | 0), 'soil');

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
        const bareNoise = fbm2d(px * 0.036, py * 0.036, 557);
        if (bareNoise > 0.77 && lushW < 0.25) {
          abgr = nDetail > 0.5 ? PAL.bareHi : PAL.bareDark;
        } else if (bareNoise > 0.72 && lushW < 0.25) {
          abgr = dither > 0.5 ? PAL.bareRimA : PAL.bareRimB;
        } else {
          const toneVal = relief - lushW * .12;
          const idx = Math.max(0, Math.min(4, Math.floor(toneVal * 6 - .5)));
          // Mown swaths between the fruit trees, dry contour strips below the
          // vines, then a darker woodland fringe opening into a grazed grove.
          const column = (px - x0) >> 1;
          const style = colStretch[column];
          const strip = wy + wx*.15 + 13*Math.sin(wx/95);
          let hay: boolean;
          let under: boolean;
          const own = style ? STYLE_TONES[style] : undefined;
          if (style) {
            // Journey stretches: mown margins, orchard lanes, woodland floor or a grazed grove.
            hay = style === 'hay' ? wy > 230 && strip % 98 < 55
              : style === 'orchard' ? (wy + wx*.02) % 140 < 30
              : style === 'chestnut' ? relief > .52 && wy < 810 : false;
            under = style === 'forest' || style === 'chestnut';
          } else {
            const lx = wx + colLegacy[column]!;
            hay = (lx < 930 && wy > 320 && wy < 845 && strip % 98 < 55) ||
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
    if (py % 16 === 14) yield;
  }
  ctx.putImageData(imageData, 0, 0);
  yield;
  ctx.save();
  ctx.translate(-x0, 0);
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
          fallenLeaf(ctx, lx, ly, ['#844325', '#ac6231', '#c8853a', '#733b22', '#687137'][i % 5]!, i);
        } else if (edge > .04 && edge < .45 && density > .4 && i < 8) {
          herb(ctx, lx, ly, 3 + i % 4);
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
          ctx.fillStyle = 'rgba(17,35,27,.45)';
          ctx.fillRect(gx - 1, gy + 1, 5, 1);
          ctx.fillRect(gx + 1, gy - bladeH + 2, 1, bladeH - 1);
          ctx.fillStyle = dry ? '#8a7a3a' : lush ? '#497038' : '#567c41';
          ctx.fillRect(gx, gy - bladeH + 1, 1, bladeH);
          ctx.fillRect(gx - lean, gy - 1, 1, 2);
          ctx.fillStyle = dry ? (i % 3 ? '#b09a52' : '#cdb76a') : i % 3 ? '#709145' : '#87a453';
          ctx.fillRect(gx + lean, gy - bladeH, 1, 2);
          ctx.fillRect(gx - 2 * lean, gy - 2, 1, 1);
        }

        if (hashInt(tx, ty, 91) > 0.68) {
          const cx = bx + 5 + Math.floor(hashInt(tx, ty, 92) * 20);
          const cy = by + 5 + Math.floor(hashInt(tx, ty, 93) * 20);
          ctx.fillStyle = '#5f9451';
          ctx.fillRect(cx, cy, 2, 1);
          ctx.fillRect(cx + 1, cy - 1, 1, 3);
        }
        if (hashInt(tx, ty, 97) > 0.84) {
          const sx = bx + 4 + Math.floor(hashInt(tx, ty, 98) * 22);
          const sy = by + 4 + Math.floor(hashInt(tx, ty, 99) * 22);
          ctx.fillStyle = '#6f797d';
          ctx.fillRect(sx, sy, 3, 2);
          ctx.fillStyle = '#929ca0';
          ctx.fillRect(sx, sy, 2, 1);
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
          ctx.fillStyle = '#28472b';
          ctx.fillRect(fx, fy, 1, 5);
          ctx.fillRect(fx - 2, fy + 2, 2, 1);
          if (woodFlower || variation < .12) {
            ctx.fillStyle = '#935729';
            ctx.fillRect(fx-1, fy-1, 3, 3);
            ctx.fillStyle = '#d1a462';
            ctx.fillRect(fx-1, fy-1, 2, 1);
          } else if (patch + variation*.16 > .61) {
            ctx.fillStyle = '#963962';
            ctx.fillRect(fx-2, fy-1, 5, 2);
            ctx.fillStyle = '#e993b0';
            for (const dx of [-2, 0, 2]) ctx.fillRect(fx+dx, fy-2, 1, 2);
          } else {
            ctx.fillStyle = '#b29b6b';
            ctx.fillRect(fx-2, fy, 5, 1);
            ctx.fillStyle = '#efe5c3';
            ctx.fillRect(fx-3, fy-1, 2, 1);
            ctx.fillRect(fx-1, fy-2, 3, 2);
            ctx.fillRect(fx+2, fy-1, 2, 1);
          }
        }
      } else if (kind === 'gravel') {
        // Sharp pale crushed gravel stones (lifeless ecological contrast!)
        for (let i = 0; i < 8; i++) {
          const sx = bx + 2 + Math.floor(hashInt(tx, ty, 500 + i * 3) * (T - 5));
          const sy = by + 2 + Math.floor(hashInt(tx, ty, 501 + i * 3) * (T - 5));
          ctx.fillStyle = '#54545a';
          ctx.fillRect(sx, sy + 1, 4 + i % 2, 2);
          ctx.fillStyle = i % 3 === 0 ? '#adaaa4' : '#8c959b';
          ctx.fillRect(sx, sy, 3 + i % 2, 2);
          ctx.fillStyle = '#c4bfb3';
          ctx.fillRect(sx + 1, sy - 1, 2, 1);
        }
      } else if (kind === 'path') {
        const pebbleCount = 3 + Math.floor(density * 4);
        for (let i = 0; i < pebbleCount; i++) {
          const pxX = bx + 3 + Math.floor(hashInt(tx, ty, 200 + i * 3) * (T - 6));
          const pxY = by + 3 + Math.floor(hashInt(tx, ty, 201 + i * 3) * (T - 6));
          if (trailAt(pxX, pxY) < .48) continue;
          const isStone = hashInt(tx, ty, 202 + i * 3) > 0.72;
          if (isStone) {
            ctx.fillStyle = '#8b8174';
            ctx.fillRect(pxX, pxY, 4, 2);
            ctx.fillStyle = '#a89f92';
            ctx.fillRect(pxX, pxY, 3, 1);
            ctx.fillStyle = '#4c3828';
            ctx.fillRect(pxX + 1, pxY + 2, 3, 1);
          } else {
            ctx.fillStyle = i % 2 === 0 ? '#977e66' : '#523b2a';
            ctx.fillRect(pxX, pxY, 2, 1);
          }
        }
      } else if (kind === 'leaf_bed') {
        if (hashInt(tx, ty, 355) > 0.65) {
          const tx0 = bx + 6 + Math.floor(hashInt(tx, ty, 356) * 16);
          const ty0 = by + 6 + Math.floor(hashInt(tx, ty, 357) * 16);
          ctx.fillStyle = '#5c3e26';
          ctx.fillRect(tx0, ty0, 6, 1);
          ctx.fillRect(tx0 + 4, ty0 - 1, 3, 1);
        }
      } else if (kind === 'moss') {
        for (let i = 0; i < 4; i++) {
          const mx = bx + 4 + Math.floor(hashInt(tx, ty, 400 + i * 2) * (T - 10));
          const my = by + 4 + Math.floor(hashInt(tx, ty, 401 + i * 2) * (T - 8));
          ctx.fillStyle = '#6ea055';
          ctx.fillRect(mx, my, 4, 2);
          ctx.fillStyle = '#85b867';
          ctx.fillRect(mx + 1, my, 2, 1);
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
        ctx.fillStyle = 'rgba(14,32,28,.14)';
        ctx.beginPath();
        ctx.ellipse(x, y, 10 + i % 13, 5 + i % 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (i % 2) {
        herb(ctx, x, y, 4 + i % 5);
        herb(ctx, x + 7, y + 2, 3 + i % 3);
      } else {
        fallenLeaf(ctx, x, y, i % 4 ? '#9c5829' : '#936931', i / 2);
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
        ctx.fillStyle = '#294c2c';
        ctx.fillRect(fx, fy + 2, 1, 5);
        ctx.fillStyle = '#477844';
        ctx.fillRect(fx - 1, fy + 4, 2, 1);
        ctx.fillStyle = pal[0];
        ctx.fillRect(fx - 1, fy, 3, 2);
        ctx.fillRect(fx, fy - 1, 1, 3);
        ctx.fillStyle = pal[1];
        ctx.fillRect(fx, fy, 1, 1);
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
        fallenLeaf(ctx, lx, ly, colors[idx % colors.length]!, idx);
      });
    }
  }

  // Asphalt, drainage strips and roadside growth share the ground bake. The stripes,
  // island and moving traffic are drawn above it by AutumnJourney. Drawn in legacy pixels.
  const roadShift = layoutX(4200) - 4200;
  ctx.save();
  ctx.translate(roadShift, 0);
  ctx.fillStyle = '#41444a';
  ctx.fillRect(4200, 64, 288, 896);
  for (const lane of [4260, 4428]) {
    for (const dx of [-23, 23]) {
      ctx.fillStyle = 'rgba(27,30,44,.16)';
      ctx.fillRect(lane + dx - 7, 64, 14, 896);
      ctx.fillRect(lane + dx - 3, 64, 6, 896);
    }
  }
  for (let i = 0; i < 3900; i++) {
    const x = 4200 + Math.floor(hashInt(i, 1, 21) * 286);
    const y = 64 + Math.floor(hashInt(i, 1, 22) * 894);
    ctx.fillStyle = i % 2 ? '#4c4e51' : '#373a42';
    ctx.fillRect(x, y, 1 + i % 3, 1 + i % 2);
  }
  for (const side of [-1, 1]) {
    const curb = 4344 + side * 144;
    ctx.fillStyle = '#32343b';
    ctx.fillRect(side < 0 ? curb : curb - 14, 64, 14, 896);
    for (let i = 0; i < 420; i++) {
      const y = 64 + Math.floor(hashInt(i, side, 30) * 895);
      if (y > 503 && y < 617) continue;
      const x = curb + side * Math.floor(hashInt(i, side, 31) * 48 - 14);
      if (i % 3 || (x - curb) * side < 0) fallenLeaf(ctx, x, y, i % 2 ? '#a25b2c' : '#a5843c', i);
      else herb(ctx, x, y, 3 + i % 6);
    }
  }

  ctx.restore();

  drawWaal(ctx);
  drawWaalPath(ctx);
  drawKalternLake(ctx);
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
