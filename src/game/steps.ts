/** Long work is written as a generator that yields wherever it may be interrupted. This does it without any pause. */
export function atOnce<T>(steps: Generator<void, T>): T {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Lets the page answer a finger and draw itself before the work goes on. */
const breathe = () => new Promise<void>(go => setTimeout(go));

/**
 * Does the work in slices short enough that nobody notices a delay when they touch the page meanwhile.
 * Once `waiting` settles, somebody is waiting for the result, and the rest is done without any pause.
 */
export async function bitByBit<T>(steps: Generator<void, T>, waiting: Promise<unknown>, sliceMs = 24): Promise<T> {
  let hurry = false;
  void waiting.then(() => { hurry = true; });
  for (let since = performance.now(); ;) {
    const { done, value } = steps.next();
    if (done) return value;
    if (hurry || performance.now() - since < sliceMs) continue;
    await breathe();
    since = performance.now();
  }
}
