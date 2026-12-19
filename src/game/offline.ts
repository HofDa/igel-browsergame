/**
 * Keeps the game on the phone, see public/sw.js. Call this once everything it needs has arrived: whatever the page
 * has asked for until then is what it takes to play without a connection. Spoken lines are not part of it.
 */
export async function keepOnPhone(): Promise<void> {
  if (!import.meta.env.PROD || !navigator.serviceWorker) return;
  try {
    // The browser looks for a newer keeper by itself on every visit. Registering it again can take forever meanwhile.
    if (!await navigator.serviceWorker.getRegistration()) await navigator.serviceWorker.register('./sw.js');
    const { active } = await navigator.serviceWorker.ready;
    const files = performance.getEntriesByType('resource').map(({ name }) => name);
    active?.postMessage([...new Set([location.origin + location.pathname, ...files])]);
  } catch (error) {
    // A private window, for instance, keeps nothing.
    console.info('[OFFLINE]', error);
  }
}
