/** A phone that nobody has touched for this long has been put aside. */
const PATIENCE_MS = 3 * 60_000;

/** Phones darken their screen after half a minute without a touch, right in the middle of a story. This asks them not to. */
export function keepScreenAwake(): void {
  if (!navigator.wakeLock) return;
  let lock: WakeLockSentinel | undefined, asking = false, bedtime = 0;
  window.addEventListener('pointerdown', async ({ pointerType }) => {
    if (pointerType !== 'touch') return;
    window.clearTimeout(bedtime);
    bedtime = window.setTimeout(() => { void lock?.release(); }, PATIENCE_MS);
    // The phone takes it back whenever the player looks at another app.
    if (asking || (lock && !lock.released)) return;
    asking = true;
    try { lock = await navigator.wakeLock.request('screen'); } catch { /* Not with an empty battery. */ }
    asking = false;
  }, { capture: true, passive: true });
}
