import { allStretchContent } from '../config/journeyStretches';
import { createGardenWorldDefinition } from '../config/worldData';
import { groundAround, paintGround } from '../world/GroundChunks';
import { converse, renderSound, speak, type GardenPlan, type Sound, type Tasks } from './tasks';

export interface Request<T extends keyof Tasks = keyof Tasks> { id: number; task: T; args: Parameters<Tasks[T]> }
/** Without a result the game has to do the work itself. */
export interface Reply { id: number; result?: unknown }

let plan: GardenPlan | undefined;
const garden = () => plan ??= { world: createGardenWorldDefinition(), stretches: allStretchContent() };
/** Pieces of ground that are being painted or wait to be collected. */
const pieces = new Map<number, Promise<Uint8Array>>();
let lastPiece: Promise<unknown> = Promise.resolve();

/** Lets waiting requests through. Unlike a timeout, a message comes back at once. */
function pause(): Promise<void> {
  const { port1, port2 } = new MessageChannel();
  return new Promise(go => {
    port1.onmessage = () => { port1.close(); go(); };
    port2.postMessage(0);
  });
}

/** Ground takes longest, so a voice that is wanted right now may cut in between two steps. */
async function ground(chunk: number): Promise<Uint8Array> {
  const steps = paintGround(garden().world, chunk, new OffscreenCanvas(1, 1));
  for (let count = 1; ; count++) {
    const step = steps.next();
    if (step.done) return step.value;
    if (count % 8 === 0) await pause();
  }
}

/** One after the other: the first one asked for is needed first. */
function piece(chunk: number): Promise<Uint8Array> {
  let painting = pieces.get(chunk);
  if (!painting) {
    painting = lastPiece.then(() => ground(chunk));
    lastPiece = painting.catch(() => {});
    pieces.set(chunk, painting);
  }
  return painting;
}

const buffers = (sound: Sound) => sound.channels.map(data => data.buffer as ArrayBuffer);

addEventListener('message', async ({ data }: MessageEvent<Request>) => {
  const reply = (result?: unknown, moved: Transferable[] = []) =>
    (postMessage as (message: Reply, transfer: Transferable[]) => void)({ id: data.id, result }, moved);
  try {
    if (data.task === 'garden') {
      const { world } = garden(), [shelters] = data.args as Parameters<Tasks['garden']>;
      reply(garden());
      // The game still has its engine to read and would ask for these much later.
      for (const shelter of shelters) for (const chunk of groundAround(world, shelter)) void piece(chunk).catch(() => {});
      return;
    }
    if (data.task === 'ground') {
      const [chunk] = data.args as Parameters<Tasks['ground']>;
      const painting = piece(chunk);
      // It is given away and can be collected only once.
      pieces.delete(chunk);
      const pixels = await painting;
      reply(pixels, [pixels.buffer as ArrayBuffer]);
      return;
    }
    const sound = data.task === 'sound' ? renderSound(...data.args as Parameters<Tasks['sound']>)
      : data.task === 'utterance' ? speak(...data.args as Parameters<Tasks['utterance']>)
      : converse(...data.args as Parameters<Tasks['conversation']>);
    reply(sound, buffers(sound));
  } catch (error) {
    console.warn('[HELPER]', data.task, error);
    reply();
  }
});
