import { ask } from '../workers/helper';
import { paintGround } from './GroundChunks';
import type { TerrainWorld } from './OrganicTerrainRenderer';

/** Time per frame for painting ahead if there is no helper. */
const BUDGET_MS = 4;
/** Painted pieces that nobody came to see are 4 MB each. */
const MOST_WAITING = 4;

/** Every game has the same garden, so pieces painted behind the title screen fit whatever game starts. */
const painted = new Map<number, Uint8Array>();
/** What the helper is painting or has painted. */
const ordered = new Map<number, Promise<boolean>>();
/** What it could not paint. */
const refused = new Set<number>();

/** Has the helper paint a piece of ground. Answers whether it is ready, or has to be painted here. */
export function orderGround(chunk: number): Promise<boolean> {
  let order = ordered.get(chunk);
  if (!order) {
    order = ask('ground', chunk).then(pixels => {
      if (!pixels) {
        refused.add(chunk);
        ordered.delete(chunk);
        return false;
      }
      painted.set(chunk, pixels);
      for (const old of painted.keys()) {
        if (painted.size <= MOST_WAITING) break;
        painted.delete(old);
        ordered.delete(old);
      }
      return true;
    });
    ordered.set(chunk, order);
  }
  return order;
}

/** Provides the ground around the camera: painted by the helper if possible, otherwise in small steps between frames. */
export class GroundPainter {
  private own?: { chunk: number; steps: Generator<void, Uint8Array, void> };

  constructor(private readonly world: TerrainWorld) {}

  /** Called every frame for a piece that comes into view soon, until it is ready. */
  prepare(chunk: number): boolean {
    if (painted.has(chunk)) return true;
    if (!refused.has(chunk)) {
      void orderGround(chunk);
      return false;
    }
    if (this.own?.chunk !== chunk) this.own = { chunk, steps: this.start(chunk) };
    const until = performance.now() + BUDGET_MS;
    while (performance.now() < until) {
      const step = this.own.steps.next();
      if (!step.done) continue;
      painted.set(chunk, step.value);
      this.own = undefined;
      return true;
    }
    return false;
  }

  /** The pixels of a piece that is in view. If need be it is painted at once, which a phone does notice. */
  take(chunk: number): Uint8Array {
    const ready = painted.get(chunk);
    refused.delete(chunk);
    if (ready) {
      painted.delete(chunk);
      ordered.delete(chunk);
      return ready;
    }
    // The helper may still be at it. Its piece then waits for the next visit.
    const steps = this.own?.chunk === chunk ? this.own.steps : this.start(chunk);
    for (;;) {
      const step = steps.next();
      if (!step.done) continue;
      if (this.own?.chunk === chunk) this.own = undefined;
      return step.value;
    }
  }

  private start(chunk: number) {
    return paintGround(this.world, chunk, document.createElement('canvas'));
  }
}
