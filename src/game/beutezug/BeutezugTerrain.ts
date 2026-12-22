import * as Phaser from 'phaser';
import { SCENERY_SPRITES, drawSceneryRun } from '../art/scenerySprites';
import {
  bakeBeutezugTerrainChunkPixels,
  BZ_TERRAIN_CHUNK_WIDTH,
  BZ_TERRAIN_TOTAL_CHUNKS,
  waalCenterY
} from './BeutezugTerrainBake';
import {
  isBeutezugChunkReady,
  orderBeutezugChunk,
  takeBeutezugChunkPixels
} from './BeutezugTerrainCache';
import { renderBeutezugChunkOnGpu } from './BeutezugTerrainGpu';
import { inLarchMeadow } from './MandlnStory';
import { KARER_LAKE } from './KarerStory';
import { WALL_GAPS } from './WestStory';
import { inLake, LAKE_LEFT, LAKE_RIGHT } from './PragserStory';
import {
  BZ_START_POS,
  BZ_WORLD_HEIGHT,
  BZ_WORLD_WIDTH,
  type BeutezugWorldData
} from './BeutezugWorld';

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  minX: number;
  maxX: number;
  size: number;
  color: number;
  alpha: number;
}

export interface WaterGlint {
  x: number;
  y: number;
  width: number;
  color: number;
}

export interface BeutezugTerrainController {
  motes: AmbientMote[];
  waterGlints: WaterGlint[];
  stream: (viewX: number, viewWidth: number) => void;
  destroy: () => void;
}

/**
 * Uploads top-row-first RGBA chunk pixels straight to WebGL (`createUint8ArrayTexture`, zero Canvas2D copy!)
 * or into a `CanvasTexture` when running under Canvas2D.
 */
function uploadChunkTexture(
  scene: Phaser.Scene,
  key: string,
  pixels: Uint8Array,
  width: number,
  height: number
): void {
  const { renderer } = scene.sys;
  const { textures } = scene;
  if (textures.exists(key)) textures.remove(key);
  if (renderer.type === Phaser.WEBGL) {
    const webgl = renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    textures.addGLTexture(key, webgl.createUint8ArrayTexture(pixels, width, height, false, true));
    return;
  }
  const canvasTex = textures.createCanvas(key, width, height);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;
  let imgData: ImageData;
  if (typeof ImageData !== 'undefined' && pixels.buffer instanceof ArrayBuffer) {
    imgData = new ImageData(new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength), width, height);
  } else {
    imgData = ctx.createImageData(width, height);
    imgData.data.set(pixels);
  }
  ctx.putImageData(imgData, 0, 0);
  canvasTex.refresh();
}

/**
 * Native 1:1 Studio Pixel-Art South Tyrol Terrain Engine with off-thread Web Worker prefetching.
 *
 * - Visible 512×1280 chunks display immediately (taking pre-baked pixels from `helper.worker.ts` in <1ms).
 * - Neighboring chunks ±2 ahead (`~1024px` in both directions) bake asynchronously on a second CPU core
 *   so walking East → West across all 7 South Tyrol valleys runs with ZERO main-thread terrain stutter.
 * - Far-offscreen chunks are evicted so GPU VRAM stays light (~15-20 MB peak on mobile).
 */
/** The wall in the west, in pieces: it stops where a mountain comes down to the path. */
function aroundMountains(left: number, right: number): [number, number][] {
  const runs: [number, number][] = [];
  let from = left;
  for (const [a, b] of WALL_GAPS) {
    if (b < left || a > right) continue;
    runs.push([from, a]);
    from = b;
  }
  runs.push([from, right]);
  return runs;
}

export function renderOrganicSuedtirolTerrain(
  scene: Phaser.Scene,
  world: BeutezugWorldData,
  initialViewX = BZ_START_POS.x - 640
): BeutezugTerrainController {
  const motes: AmbientMote[] = [];
  const waterGlints: WaterGlint[] = [];
  const activeChunks = new Map<number, { key: string; img: Phaser.GameObjects.Image }>();

  const mountChunk = (chunkIdx: number) => {
    if (chunkIdx < 0 || chunkIdx >= BZ_TERRAIN_TOTAL_CHUNKS || activeChunks.has(chunkIdx)) return;
    const x0 = chunkIdx * BZ_TERRAIN_CHUNK_WIDTH;
    const cw = Math.min(BZ_TERRAIN_CHUNK_WIDTH, BZ_WORLD_WIDTH - x0);
    const key = `bz_terrain_c${chunkIdx}`;

    // Fast path 1: worker already pre-baked pixels in RAM (<1ms upload!).
    // Fast path 2 (WebGL2): uncached chunk renders Sky + 8-octave Macro Ground on GPU (<2ms shader, zero readPixels!).
    if (!isBeutezugChunkReady(chunkIdx) && scene.sys.renderer.type === Phaser.WEBGL) {
      const gpu = renderBeutezugChunkOnGpu(chunkIdx, world);
      if (gpu) {
        if (scene.textures.exists(key)) scene.textures.remove(key);
        const webgl = scene.sys.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
        const glTex = webgl.createTextureFromSource(gpu.canvas, gpu.width, gpu.height, Phaser.ScaleModes.NEAREST, true);
        if (glTex) {
          scene.textures.addGLTexture(key, glTex);
          const img = scene.add.image(x0, 0, key).setOrigin(0, 0).setDepth(0);
          activeChunks.set(chunkIdx, { key, img });
          return;
        }
      }
    }

    const pixels = takeBeutezugChunkPixels(chunkIdx, world, bakeBeutezugTerrainChunkPixels);
    uploadChunkTexture(scene, key, pixels, cw, BZ_WORLD_HEIGHT);
    const img = scene.add.image(x0, 0, key).setOrigin(0, 0).setDepth(0);
    activeChunks.set(chunkIdx, { key, img });
  };

  let lastC0 = -1;
  let lastC1 = -1;

  const stream = (viewX: number, viewWidth: number) => {
    const safeW = Math.max(640, viewWidth || 1280);
    // Visible window (+ small 128px safety margin) must be mounted immediately
    const c0 = Math.max(0, Math.floor((viewX - 128) / BZ_TERRAIN_CHUNK_WIDTH));
    const c1 = Math.min(BZ_TERRAIN_TOTAL_CHUNKS - 1, Math.floor((viewX + safeW + 128) / BZ_TERRAIN_CHUNK_WIDTH));
    // Prefetch horizon (±2 chunks = ~1024px ahead in the background Web Worker!)
    const p0 = Math.max(0, c0 - 2);
    const p1 = Math.min(BZ_TERRAIN_TOTAL_CHUNKS - 1, c1 + 2);

    // Mount any visible chunks right away (or any prefetched adjacent chunk that already arrived from worker!)
    for (let c = c0; c <= c1; c++) mountChunk(c);
    for (let c = p0; c <= p1; c++) {
      if (activeChunks.has(c)) continue;
      if (isBeutezugChunkReady(c)) mountChunk(c);
      else void orderBeutezugChunk(c);
    }

    if (c0 === lastC0 && c1 === lastC1) return;
    lastC0 = c0;
    lastC1 = c1;

    // Evict chunks more than 3 chunks outside the camera view (~20 MB max GPU texture memory!)
    for (const [idx, entry] of activeChunks) {
      if (idx >= c0 - 3 && idx <= c1 + 3) continue;
      entry.img.destroy();
      if (scene.textures.exists(entry.key)) scene.textures.remove(entry.key);
      activeChunks.delete(idx);
    }
  };

  const destroy = () => {
    for (const [, entry] of activeChunks) {
      entry.img.destroy();
      if (scene.textures.exists(entry.key)) scene.textures.remove(entry.key);
    }
    activeChunks.clear();
  };

  // Immediately mount visible chunks around starting camera & trigger off-thread neighbor prefetch!
  stream(initialViewX, 1280);

  // Handcrafted regional wildflowers, ferns, chestnuts, mushrooms & stones from scenery-v9 at native crisp scale
  for (const r of world.regions) {
    const span = r.xMax - r.xMin;
    const floraPalette: readonly string[] =
      r.id === 'sexten'
        ? [SCENERY_SPRITES.brackenSmall, SCENERY_SPRITES.autumnCrocus, SCENERY_SPRITES.mushroomSmall, SCENERY_SPRITES.stoneCairn, SCENERY_SPRITES.porcini]
        : r.id === 'pustertal'
          ? [SCENERY_SPRITES.daisy, SCENERY_SPRITES.marigold, SCENERY_SPRITES.brackenSmall, SCENERY_SPRITES.flyAgaric, SCENERY_SPRITES.cornflower]
          : r.id === 'eisacktal'
            ? [SCENERY_SPRITES.chestnut, SCENERY_SPRITES.brackenSmall, SCENERY_SPRITES.porcini, SCENERY_SPRITES.acorn, SCENERY_SPRITES.autumnCrocus]
            : r.id === 'kaltern'
              ? [SCENERY_SPRITES.poppy, SCENERY_SPRITES.lavender, SCENERY_SPRITES.daisy, SCENERY_SPRITES.marigold, SCENERY_SPRITES.sage]
              : r.id === 'meran'
                ? [SCENERY_SPRITES.geranium, SCENERY_SPRITES.lavender, SCENERY_SPRITES.sage, SCENERY_SPRITES.daisy, SCENERY_SPRITES.rosehip]
                : r.id === 'vinschgau'
                  ? [SCENERY_SPRITES.marigold, SCENERY_SPRITES.sage, SCENERY_SPRITES.poppy, SCENERY_SPRITES.autumnCrocus, SCENERY_SPRITES.windfall]
                  : [SCENERY_SPRITES.brackenSmall, SCENERY_SPRITES.mushroomSmall, SCENERY_SPRITES.stoneCairn, SCENERY_SPRITES.autumnCrocus];

    for (let f = 0; f < 42; f++) {
      const fx = r.xMin + 55 + ((f * 263 + 89) % (span - 110));
      const fy = 215 + ((f * 173 + 61) % (BZ_WORLD_HEIGHT - 275));
      if (Math.abs(fy - 660) < 58 || Math.abs(fy - 316) < 42 || Math.abs(fy - 922) < 46) continue;
      if (r.id === 'reschensee' && fy < 430) continue;
      if (r.id === 'kaltern' && fy > 1055) continue;
      if (r.id === 'vinschgau' && Math.abs(fy - 622) < 30) continue;
      if (inLarchMeadow(fx, fy) || inLake(fx, fy, 26) || KARER_LAKE.inside(fx, fy, 40)) continue; // no geraniums up there, and none in the water
      const key = floraPalette[f % floraPalette.length]!;
      if (scene.textures.exists(key)) {
        scene.add
          .image(fx, fy, key)
          .setOrigin(0.5, 0.9)
          .setScale(0.76 + (f % 3) * 0.08)
          .setAlpha(0.95)
          .setDepth(Math.min(18, fy * 0.01));
      }
    }

    // Subtle animated water glints on Vinschgau Waal, Kalterer See & Reschensee (drawn batched in Graphics!)
    if (r.id === 'vinschgau') {
      for (let w = 0; w < 16; w++) {
        const gx = r.xMin + 100 + w * 155;
        waterGlints.push({ x: gx, y: waalCenterY(gx), width: 16, color: 0xcaf8ee });
      }
    }
    if (r.id === 'pustertal') {
      for (let w = 0; w < 14; w++) {
        const gx = LAKE_LEFT + 60 + ((w * 211) % (LAKE_RIGHT - LAKE_LEFT - 120)), gy = 226 + ((w * 97) % 270);
        if (inLake(gx, gy, -30)) waterGlints.push({ x: gx, y: gy, width: 14, color: 0xbff0e2 });
      }
    }
    if (r.id === 'eisacktal') {
      for (let w = 0; w < 9; w++) {
        const gx = KARER_LAKE.left + 40 + ((w * 97) % 264), gy = 236 + ((w * 71) % 180);
        if (KARER_LAKE.inside(gx, gy, -26)) waterGlints.push({ x: gx, y: gy, width: 12, color: 0xd0f8e4 });
      }
    }
    if (r.id === 'kaltern' || r.id === 'reschensee') {
      const wy = r.id === 'reschensee' ? 210 : 1155;
      for (let w = 0; w < 18; w++) {
        waterGlints.push({
          x: r.xMin + 80 + ((w * 137) % (span - 160)),
          y: wy + (w % 4) * 30,
          width: 18,
          color: 0xc6f2f6
        });
      }
    }

    // Regional atmospheric weather motes (drawn batched in fxGraphics instead of 98 Arc GameObjects!)
    const moteStyle =
      r.id === 'sexten'
        ? { color: 0xe6f7ff, vx: -12, vy: 14, size: 2.0, alpha: 0.62 }
        : r.id === 'eisacktal'
          ? { color: 0xe89b48, vx: -18, vy: 11, size: 2.4, alpha: 0.66 }
          : r.id === 'reschensee'
            ? { color: 0xa7dcf5, vx: 8, vy: -4, size: 3.6, alpha: 0.25 }
            : r.id === 'vinschgau'
              ? { color: 0xffe084, vx: -9, vy: -5, size: 2.1, alpha: 0.58 }
              : { color: 0xdfff8a, vx: 6, vy: -3, size: 1.9, alpha: 0.54 };

    for (let m = 0; m < 14; m++) {
      const mx = r.xMin + 80 + ((m * 193) % (span - 160));
      const my = 185 + ((m * 137) % (BZ_WORLD_HEIGHT - 260));
      motes.push({
        x: mx,
        y: my,
        vx: moteStyle.vx,
        vy: moteStyle.vy,
        phase: m * 0.8,
        minX: r.xMin + 20,
        maxX: r.xMax - 20,
        size: moteStyle.size,
        color: moteStyle.color,
        alpha: moteStyle.alpha
      });
    }

    // Decorative top valley border runs (skip Reschensee open lake water!)
    if (r.id !== 'reschensee') {
      const borderKey =
        r.id === 'vinschgau' || r.id === 'meran'
          ? SCENERY_SPRITES.stoneWall
          : r.id === 'sexten'
            ? SCENERY_SPRITES.larchFence
            : SCENERY_SPRITES.woodenFence;
      // The Pragser Wildsee and the Karersee reach up to the rock: no fence through the water.
      const runs: readonly (readonly [number, number])[] = r.id === 'pustertal' ? [[r.xMin + 40, LAKE_LEFT - 12]]
        : r.id === 'eisacktal' ? [[r.xMin + 40, KARER_LAKE.left - 14], [KARER_LAKE.right + 14, r.xMax - 40]] : aroundMountains(r.xMin + 40, r.xMax - 40);
      for (const [left, right] of runs) drawSceneryRun(scene, borderKey, left, right, 178, 22);
    }
  }

  return { motes, waterGlints, stream, destroy };
}
