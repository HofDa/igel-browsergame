/**
 * Keeps the game on the phone, see public/sw.js. Call this once everything it needs has arrived: whatever the page
 * has asked for until then is what it takes to play without a connection. Spoken lines are not part of it.
 * What the page asks for afterwards, such as Classic's scenes when it is chosen on Year 2's start screen, or a minigame,
 * is added as it comes.
 */
export function keepOnPhone(): Promise<void> {
  if (!import.meta.env.PROD || !navigator.serviceWorker) return Promise.resolve();
  const files = [location.origin + location.pathname, ...performance.getEntriesByType('resource').map(({ name }) => name)];
  // From this moment on, without a gap: what loads while the keeper is still being registered counts too.
  watch();
  return send(files, false);
}

/** The name of the page's own script carries a fingerprint of the whole game: it changes with every new version. */
const build = (): string => document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src ?? '';

/** One after the other: an addition must not reach the service worker before the list it adds to. */
let line: Promise<void> = Promise.resolve();

function send(files: string[], more: boolean): Promise<void> {
  return line = line.then(async () => {
    // The browser looks for a newer keeper by itself on every visit. Registering it again can take forever meanwhile.
    if (!await navigator.serviceWorker.getRegistration()) await navigator.serviceWorker.register('./sw.js');
    const { active } = await navigator.serviceWorker.ready;
    active?.postMessage({ build: build(), files: [...new Set(files)], more });
  }).catch(error => {
    // A private window, for instance, keeps nothing.
    console.info('[OFFLINE]', error);
  });
}

let watching = false;

function watch(): void {
  if (watching || typeof PerformanceObserver === 'undefined') return;
  watching = true;
  const later: string[] = [];
  let timer = 0;
  new PerformanceObserver(list => {
    later.push(...list.getEntries().map(({ name }) => name));
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { void send(later.splice(0), true); }, 2000);
  }).observe({ type: 'resource' });
}
