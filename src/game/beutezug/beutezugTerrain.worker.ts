import { bakeBeutezugTerrainChunkPixels } from './BeutezugTerrainBake';

export interface BeutezugTerrainRequest {
  id: number;
  chunk: number;
}

export interface BeutezugTerrainReply {
  id: number;
  pixels?: Uint8Array;
}

/**
 * Dedicated lightweight Web Worker for Year-2 IGEL & STONEY 1:1 studio terrain chunks.
 * Keeps Year-2 off-thread baking completely decoupled from Year-1's garden/sound worker (~260 KB -> ~30 KB).
 */
let queue: Promise<unknown> = Promise.resolve();

addEventListener('message', ({ data }: MessageEvent<BeutezugTerrainRequest>) => {
  const { id, chunk } = data;
  queue = queue.then(() => {
    try {
      const { pixels } = bakeBeutezugTerrainChunkPixels(chunk);
      (postMessage as (msg: BeutezugTerrainReply, transfer: Transferable[]) => void)(
        { id, pixels },
        [pixels.buffer as ArrayBuffer]
      );
    } catch (error) {
      console.warn('[BZ-TERRAIN-WORKER]', chunk, error);
      (postMessage as (msg: BeutezugTerrainReply) => void)({ id });
    }
  });
});
