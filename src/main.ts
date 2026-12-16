import { startGame } from './game/main';

document.addEventListener('DOMContentLoaded', () => {
  // Prevent iOS Safari gesture pinch-zoom from disrupting gameplay
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  const game = startGame('game-container');
  // Handle for the dev-server e2e tests (tests/e2e/world-landscape.mjs).
  if (import.meta.env.DEV) (window as unknown as { __igelGame?: typeof game }).__igelGame = game;

  // Keep Phaser scale tightly synced whenever mobile browser address bars or orientation change
  const refreshScale = (): void => {
    window.setTimeout(() => {
      game.scale.refresh();
    }, 120);
  };
  window.addEventListener('orientationchange', refreshScale);
  window.visualViewport?.addEventListener('resize', refreshScale);
});
