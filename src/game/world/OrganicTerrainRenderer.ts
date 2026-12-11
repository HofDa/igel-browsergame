import type { GroundTileKind, WorldDefinition } from '../config/worldData';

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
  grass0: rgbToAbgr(0x29462c),
  grass1: rgbToAbgr(0x315433),
  grass2: rgbToAbgr(0x3a623a),
  grass3: rgbToAbgr(0x447041),
  pathHi: rgbToAbgr(0x836449),
  pathMidHi: rgbToAbgr(0x785a41),
  pathMid: rgbToAbgr(0x6b4f39),
  pathDark: rgbToAbgr(0x5d4430),
  rimSoil: rgbToAbgr(0x4e3c29),
  rimGrass: rgbToAbgr(0x355031),
  mossHi: rgbToAbgr(0x5c8c48),
  mossMid: rgbToAbgr(0x4a763d),
  mossDark: rgbToAbgr(0x3b6235),
  leafHi: rgbToAbgr(0x61462d),
  leafMid: rgbToAbgr(0x4e3925),
  leafDark: rgbToAbgr(0x3e2d1d),
  bareHi: rgbToAbgr(0x594632),
  bareDark: rgbToAbgr(0x4a3a29),
  bareRimA: rgbToAbgr(0x464d31),
  bareRimB: rgbToAbgr(0x365634)
} as const;

const GRASS_TONES: readonly number[] = [PAL.grass0, PAL.grass1, PAL.grass2, PAL.grass3];

/**
 * Deterministically synthesizes the complete organic garden ground canvas:
 * - Fast single-pass Uint32Array ImageData synthesis for curved noise-warped transitions
 * - Natural damp soil rims, bare earth patches, mossy clearings & autumn leaf beds
 * - Irregular micro-flora (grass blades, clover, pebbles, twigs, wildflowers, baked leaf piles)
 * - Directional 3/4 ground cast shadows beneath all solid garden structures
 */
export function renderOrganicTerrainToCanvas(
  ctx: CanvasRenderingContext2D,
  world: Pick<WorldDefinition, 'tileSize' | 'tilesX' | 'tilesY' | 'groundGrid' | 'props' | 'shelters'>
): void {
  const T = world.tileSize;
  const width = world.tilesX * T;
  const height = world.tilesY * T;
  const grid = world.groundGrid;

  // 1. Fast direct Uint32Array ImageData write (2x2 pixel-art macro terrain, 1 putImageData call)
  const imageData = ctx.createImageData(width, height);
  const pixels = new Uint32Array(imageData.data.buffer);

  const STEP = 2;
  for (let py = 0; py < height; py += STEP) {
    const row0 = py * width;
    const row1 = (py + 1) * width;
    for (let px = 0; px < width; px += STEP) {
      const nMacro = fbm2d(px * 0.018, py * 0.018, 101);
      const nDetail = valueNoise2d(px * 0.095, py * 0.095, 211);
      const nWarp = (fbm2d(px * 0.042, py * 0.042, 307) - 0.5) * 0.34;
      const dither = hashInt(px >> 1, py >> 1, 419);

      const pathW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, px, py, 'path') + nWarp;
      const leafW =
        sampleTileWeight(grid, world.tilesX, world.tilesY, T, px, py, 'leaf_bed') + nWarp * 0.9;
      const mossW =
        sampleTileWeight(grid, world.tilesX, world.tilesY, T, px, py, 'moss') + nWarp * 0.85;
      const lushW = sampleTileWeight(grid, world.tilesX, world.tilesY, T, px, py, 'grass_lush');

      let abgr: number;
      if (pathW > 0.53) {
        if (pathW > 0.78 && nDetail > 0.52) abgr = PAL.pathHi;
        else if (nDetail > 0.66) abgr = PAL.pathMidHi;
        else if (nDetail < 0.28) abgr = PAL.pathDark;
        else abgr = PAL.pathMid;
      } else if (pathW > 0.4) {
        abgr = dither > 0.48 ? PAL.rimSoil : PAL.rimGrass;
      } else if (mossW > 0.5) {
        if (nDetail > 0.64) abgr = PAL.mossHi;
        else if (nDetail > 0.34) abgr = PAL.mossMid;
        else abgr = PAL.mossDark;
      } else if (leafW > 0.46) {
        if (nDetail > 0.68) abgr = PAL.leafHi;
        else if (nDetail < 0.3) abgr = PAL.leafDark;
        else abgr = PAL.leafMid;
      } else {
        const bareNoise = fbm2d(px * 0.036, py * 0.036, 557);
        if (bareNoise > 0.77 && lushW < 0.25) {
          abgr = nDetail > 0.5 ? PAL.bareHi : PAL.bareDark;
        } else if (bareNoise > 0.72 && lushW < 0.25) {
          abgr = dither > 0.5 ? PAL.bareRimA : PAL.bareRimB;
        } else {
          const toneVal = nMacro * 0.72 + nDetail * 0.28 - lushW * 0.22 + (dither - 0.5) * 0.12;
          const idx = Math.max(0, Math.min(3, Math.floor(toneVal * 4)));
          abgr = GRASS_TONES[idx] ?? PAL.grass1;
        }
      }

      pixels[row0 + px] = abgr;
      pixels[row0 + px + 1] = abgr;
      pixels[row1 + px] = abgr;
      pixels[row1 + px + 1] = abgr;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. Fine 1px deterministic surface flora, pebbles, twigs, moss & leaf litter
  for (let ty = 1; ty < world.tilesY - 1; ty++) {
    for (let tx = 1; tx < world.tilesX - 1; tx++) {
      const kind = grid[ty]?.[tx] ?? 'grass';
      const bx = tx * T;
      const by = ty * T;
      const density = fbm2d(tx * 0.35, ty * 0.35, 701);

      if (kind === 'grass' || kind === 'grass_lush' || kind === 'meadow_flower') {
        const tuftCount = Math.floor(2 + density * (kind === 'grass_lush' ? 7 : 5));
        for (let i = 0; i < tuftCount; i++) {
          const gx = bx + 2 + Math.floor(hashInt(tx, ty, 10 + i * 3) * (T - 4));
          const gy = by + 3 + Math.floor(hashInt(tx, ty, 11 + i * 3) * (T - 5));
          const bladeH = 2 + (hashInt(tx, ty, 12 + i * 3) > 0.55 ? 1 : 0);
          ctx.fillStyle = '#233c26';
          ctx.fillRect(gx + 1, gy + 1, 1, bladeH);
          ctx.fillStyle = i % 2 === 0 ? '#508249' : '#659b56';
          ctx.fillRect(gx, gy, 1, bladeH);
          if (hashInt(tx, ty, 15 + i * 3) > 0.55) {
            ctx.fillStyle = '#477643';
            ctx.fillRect(gx - 1, gy + 1, 1, Math.max(1, bladeH - 1));
          }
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
        const flowerPalettes: ReadonlyArray<readonly [string, string]> = [
          ['#f4efdc', '#e5b94c'],
          ['#90baf0', '#e1eeff'],
          ['#f5d25c', '#c98e2b'],
          ['#e6a3bc', '#f9e1ea']
        ];
        for (let f = 0; f < flowerCount; f++) {
          const fx = bx + 4 + Math.floor(hashInt(tx, ty, 120 + f * 3) * (T - 8));
          const fy = by + 4 + Math.floor(hashInt(tx, ty, 121 + f * 3) * (T - 8));
          const pal =
            flowerPalettes[Math.floor(hashInt(tx, ty, 122 + f * 3) * flowerPalettes.length)] ??
            flowerPalettes[0]!;
          ctx.fillStyle = '#28472b';
          ctx.fillRect(fx, fy + 2, 1, 3);
          ctx.fillStyle = pal[0];
          ctx.fillRect(fx - 1, fy, 3, 2);
          ctx.fillRect(fx, fy - 1, 1, 3);
          ctx.fillStyle = pal[1];
          ctx.fillRect(fx, fy, 1, 1);
        }
      } else if (kind === 'path') {
        const pebbleCount = 3 + Math.floor(density * 4);
        for (let i = 0; i < pebbleCount; i++) {
          const pxX = bx + 3 + Math.floor(hashInt(tx, ty, 200 + i * 3) * (T - 6));
          const pxY = by + 3 + Math.floor(hashInt(tx, ty, 201 + i * 3) * (T - 6));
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
        const leafColors = ['#9c5527', '#bd7332', '#d79642', '#7e4220', '#697c3b'];
        const leafCount = 5 + Math.floor(density * 5);
        for (let i = 0; i < leafCount; i++) {
          const lx = bx + 2 + Math.floor(hashInt(tx, ty, 300 + i * 3) * (T - 6));
          const ly = by + 2 + Math.floor(hashInt(tx, ty, 301 + i * 3) * (T - 5));
          const color =
            leafColors[Math.floor(hashInt(tx, ty, 302 + i * 3) * leafColors.length)] ?? '#bd7332';
          ctx.fillStyle = 'rgba(24, 15, 9, 0.45)';
          ctx.fillRect(lx + 1, ly + 2, 3, 1);
          ctx.fillStyle = color;
          ctx.fillRect(lx, ly, 4, 2);
          ctx.fillRect(lx + 1, ly - 1, 2, 1);
        }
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

  // 3. Bake static ground decorations (wildflower patches & leaf clusters) right into ground texture
  for (const prop of world.props) {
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
        ctx.fillStyle = 'rgba(20, 13, 8, 0.38)';
        ctx.fillRect(lx + 1, ly + 3, 3, 1);
        ctx.fillStyle = colors[idx % colors.length] ?? '#b3662c';
        ctx.fillRect(lx, ly, 5, 3);
        ctx.fillRect(lx + 1, ly - 1, 3, 1);
      });
    }
  }

  // 4. Bake directional 3/4 ground cast shadows (SE-offset for grounded depth)
  ctx.fillStyle = 'rgba(10, 18, 15, 0.34)';
  for (const prop of world.props) {
    if (!prop.solid || !prop.collider) continue;
    const c = prop.collider;
    if (prop.kind === 'garden_tree') {
      ctx.beginPath();
      ctx.ellipse(prop.x + 10, prop.y + 4, 34, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'hedge_block' || prop.kind === 'stone_wall') {
      ctx.fillRect(Math.round(c.x + 4), Math.round(c.y + c.height - 2), Math.round(c.width + 4), 10);
    } else {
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
    if (!prop.isCover) continue;
    ctx.beginPath();
    ctx.ellipse(prop.x + 3, prop.y - 4, 19, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
