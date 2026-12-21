import { BZ_WORLD_WIDTH, type BeutezugWorldData } from './BeutezugWorld';
import type { BeutezugTerrainReply, BeutezugTerrainRequest } from './beutezugTerrain.worker';

/** Chunk width in world pixels (must match `BZ_TERRAIN_CHUNK_WIDTH` in `BeutezugTerrainBake.ts`). */
const CHUNK_WIDTH = 512;
const TOTAL_CHUNKS = Math.ceil(BZ_WORLD_WIDTH / CHUNK_WIDTH);

/** Max pre-baked chunks held waiting in RAM (~2.6 MB each => ~31 MB peak cap). */
const MAX_CACHED_CHUNKS = 12;

interface WorkerSlot {
  worker: Worker;
  pending: number;
}

const ready = new Map<number, Uint8Array>();
const inFlight = new Map<number, Promise<boolean>>();
const waiting = new Map<number, { resolve: (pixels: Uint8Array | null) => void; slot: WorkerSlot }>();
let pool: WorkerSlot[] | null | undefined;
let workerUnavailable = false;
let reqId = 0;

function ensurePool(): WorkerSlot[] | null {
  if (pool !== undefined) return pool;
  if (typeof Worker === 'undefined') {
    pool = null;
    workerUnavailable = true;
    return null;
  }
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
  // Spawn 2 parallel terrain workers so chunks bake concurrently without starving main-thread Phaser boot.
  const count = cores >= 2 ? 2 : 1;
  const created: WorkerSlot[] = [];
  try {
    for (let i = 0; i < count; i++) {
      const hired = new Worker(new URL('./beutezugTerrain.worker.ts', import.meta.url), { type: 'module' });
      const slot: WorkerSlot = { worker: hired, pending: 0 };
      hired.onmessage = ({ data }: MessageEvent<BeutezugTerrainReply>) => {
        const entry = waiting.get(data.id);
        if (entry) {
          waiting.delete(data.id);
          entry.slot.pending = Math.max(0, entry.slot.pending - 1);
          entry.resolve(data.pixels ?? null);
        }
      };
      hired.onerror = () => {
        console.warn('[BZ-TERRAIN] Worker-Fehler, Gelände wird direkt gerendert.');
        for (const s of created) s.worker.terminate();
        pool = null;
        workerUnavailable = true;
        for (const entry of waiting.values()) entry.resolve(null);
        waiting.clear();
      };
      created.push(slot);
    }
    pool = created;
    return created;
  } catch {
    for (const s of created) s.worker.terminate();
    pool = null;
    workerUnavailable = true;
    return null;
  }
}

function askChunk(chunk: number): Promise<Uint8Array | null> {
  const slots = ensurePool();
  if (!slots || !slots.length) return Promise.resolve(null);
  // Dispatch to the least-busy worker so multi-chunk requests run in parallel across CPU cores!
  let chosen = slots[0]!;
  for (let i = 1; i < slots.length; i++) {
    if (slots[i]!.pending < chosen.pending) chosen = slots[i]!;
  }
  return new Promise((resolve) => {
    const id = ++reqId;
    chosen.pending++;
    waiting.set(id, { resolve, slot: chosen });
    chosen.worker.postMessage({ id, chunk } satisfies BeutezugTerrainRequest);
  });
}

function chunksAround(worldX: number, viewWidth = 1280): number[] {
  const viewX = Math.max(0, Math.min(BZ_WORLD_WIDTH - viewWidth, worldX - viewWidth / 2));
  const c0 = Math.max(0, Math.floor((viewX - 256) / CHUNK_WIDTH));
  const c1 = Math.min(TOTAL_CHUNKS - 1, Math.floor((viewX + viewWidth + 256) / CHUNK_WIDTH));
  const out: number[] = [];
  for (let c = c0; c <= c1; c++) out.push(c);
  return out;
}

/** Requests parallel off-thread baking of a single 512×1280 chunk in the `beutezugTerrain.worker` pool. */
export function orderBeutezugChunk(chunk: number): Promise<boolean> {
  if (chunk < 0 || chunk >= TOTAL_CHUNKS) return Promise.resolve(false);
  if (ready.has(chunk)) return Promise.resolve(true);
  if (workerUnavailable) return Promise.resolve(false);
  let pending = inFlight.get(chunk);
  if (!pending) {
    pending = askChunk(chunk).then((pixels) => {
      inFlight.delete(chunk);
      if (!pixels) {
        workerUnavailable = true;
        return false;
      }
      ready.set(chunk, pixels);
      while (ready.size > MAX_CACHED_CHUNKS) {
        const oldest = ready.keys().next().value;
        if (oldest === undefined) break;
        ready.delete(oldest);
      }
      return true;
    });
    inFlight.set(chunk, pending);
  }
  return pending;
}

/**
 * Starts baking the chunks visible around `worldX` concurrently across the Web Worker pool.
 * Triggered immediately at t=0 in `src/main.ts` while Phaser is still loading!
 */
export function prebakeBeutezugAround(worldX: number, viewWidth = 1280): Promise<boolean[]> {
  return Promise.all(chunksAround(worldX, viewWidth).map((c) => orderBeutezugChunk(c)));
}

/** True when a chunk's pixels have already arrived from the background Web Worker pool. */
export function isBeutezugChunkReady(chunk: number): boolean {
  return ready.has(chunk);
}

/**
 * Returns pre-baked chunk pixels in <1ms if the worker finished them, or falls back to
 * fast synchronous main-thread baking via `fallbackBake` if the player teleported instantaneously.
 */
export function takeBeutezugChunkPixels(
  chunk: number,
  world: BeutezugWorldData,
  fallbackBake: (chunkIdx: number, world: BeutezugWorldData) => { pixels: Uint8Array }
): Uint8Array {
  const cached = ready.get(chunk);
  if (cached) {
    ready.delete(chunk);
    return cached;
  }
  return fallbackBake(chunk, world).pixels;
}
