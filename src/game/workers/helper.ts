import type { Reply, Request } from './helper.worker';
import type { Tasks } from './tasks';

/**
 * A second processor core for work that would make the game stutter: painting the ground ahead of the
 * hedgehog and synthesising sounds. Phones have several cores, but a game loop only ever uses one.
 */
let worker: Worker | null | undefined;
const waiting = new Map<number, (result: unknown) => void>();
let requests = 0;

function helper(): Worker | null {
  if (worker === undefined) worker = hire();
  return worker;
}

export const hasHelper = (): boolean => helper() !== null;

/** Answers null if there is no helper or something went wrong. Then whoever asks does the work alone. */
export function ask<T extends keyof Tasks>(task: T, ...args: Parameters<Tasks[T]>): Promise<ReturnType<Tasks[T]> | null> {
  const hired = helper();
  if (!hired) return Promise.resolve(null);
  return new Promise(resolve => {
    const id = ++requests;
    waiting.set(id, resolve as (result: unknown) => void);
    hired.postMessage({ id, task, args } satisfies Request<T>);
  });
}

function hire(): Worker | null {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  try {
    const hired = new Worker(new URL('./helper.worker.ts', import.meta.url), { type: 'module' });
    hired.onmessage = ({ data: { id, result } }: MessageEvent<Reply>) => {
      waiting.get(id)?.(result ?? null);
      waiting.delete(id);
    };
    hired.onerror = () => {
      console.warn('[HELPER] Kein zweiter Kern verfügbar, das Spiel rechnet allein.');
      hired.terminate();
      worker = null;
      for (const resolve of waiting.values()) resolve(null);
      waiting.clear();
    };
    return hired;
  } catch {
    return null;
  }
}
