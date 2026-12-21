import { openStartScreen, type StartScreen } from './game/scenes/StartScreen';

document.addEventListener('DOMContentLoaded', () => {
  // Prevent iOS Safari gesture pinch-zoom from disrupting gameplay
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  // The start screen comes first. Only once it is visible does the phone get to read the engine and the game.
  const params = new URLSearchParams(location.search);
  const screen = params.get('scene') ? undefined : openStartScreen();
  requestAnimationFrame(() => setTimeout(() => {
    if (screen && params.get('mode') === 'classic') void plantGarden(screen);
    else if (screen) void prebakeBeutezugEarly();
    void loadGame(screen).then(() => sessionStorage.removeItem(RETRIED), startOver);
  }));
});

/** Starts baking Sexten's terrain chunks in parallel Web Workers at t=0 while Phaser downloads! */
async function prebakeBeutezugEarly(): Promise<void> {
  const [{ prebakeBeutezugAround }, { BZ_START_POS }, { BeutezugSaveStore }] = await Promise.all([
    import('./game/beutezug/BeutezugTerrainCache'),
    import('./game/beutezug/BeutezugWorld'),
    import('./game/beutezug/BeutezugState')
  ]);
  void prebakeBeutezugAround(BZ_START_POS.x);
  const bzSaved = new BeutezugSaveStore().load();
  if (bzSaved && Math.abs(bzSaved.playerX - BZ_START_POS.x) > 900) {
    void prebakeBeutezugAround(bzSaved.playerX);
  }
}

/** Meanwhile the second core of the phone lays out the garden and paints the ground where the game will begin. */
async function plantGarden({ saved }: StartScreen): Promise<void> {
  const { FIRST_SHELTER, prepareGarden } = await import('./game/world/GardenPreparation');
  await prepareGarden(saved?.lastShelterId ?? FIRST_SHELTER, FIRST_SHELTER);
}

const RETRIED = 'igel.retried';

/** The connection broke halfway, or a new version has just replaced these files: once more from the top, but only once. */
function startOver(error: unknown): void {
  console.error('[START]', error);
  if (sessionStorage.getItem(RETRIED)) return;
  sessionStorage.setItem(RETRIED, 'yes');
  if (navigator.onLine) setTimeout(() => location.reload(), 2000);
  else window.addEventListener('online', () => location.reload(), { once: true });
}

async function loadGame(screen?: StartScreen): Promise<void> {
  // The browser's list of loaded files, which keepOnPhone() needs, ends at 250 otherwise.
  performance.setResourceTimingBufferSize(1000);
  const engine = import('./game/main'), { fetchPictures, firstLoad } = await import('./game/firstLoad');
  const params = new URLSearchParams(location.search);
  const classicMode = params.get('mode') === 'classic';
  const fullTables = classicMode || Boolean(params.get('scene'));
  if (screen) fetchPictures(!!screen.saved, classicMode);
  const [{ startGame }] = await Promise.all([engine, firstLoad(fullTables)]);
  const game = startGame('game-container');
  // Handle for the dev-server e2e tests (tests/e2e/world-landscape.mjs).
  if (import.meta.env.DEV) (window as unknown as { __igelGame?: typeof game }).__igelGame = game;

  // The game observes its own play area. Give Phaser one final scale refresh after
  // a browser toolbar animation, including on the start screen and in the editor.
  let pendingRefresh = 0;
  const refreshScale = (): void => {
    window.clearTimeout(pendingRefresh);
    pendingRefresh = window.setTimeout(() => game.scale.refresh(), 120);
  };
  window.addEventListener('orientationchange', refreshScale);
  window.visualViewport?.addEventListener('resize', refreshScale);
  game.events.once('destroy', () => {
    window.clearTimeout(pendingRefresh);
    window.removeEventListener('orientationchange', refreshScale);
    window.visualViewport?.removeEventListener('resize', refreshScale);
  });
}
