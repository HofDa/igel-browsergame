import type * as Phaser from 'phaser';

/** Pictures closer together than this are skipped, in milliseconds. Leaves 60, 75 and 90 a second alone. */
const CLOSEST = 10;

/**
 * Many phones refresh their screen 120 times a second. The hedgehog walks in steps of a sixtieth, so every
 * other picture would show the same garden again and only warm the hand. Taking every second refresh (or
 * third, on faster screens) keeps the pace even.
 */
export function evenPace(game: Phaser.Game): void {
  const loop = game.loop as Phaser.Core.TimeStep & { step: (time: number) => void };
  const { step } = loop;
  let last = -Infinity;
  loop.step = time => {
    if (time - last < CLOSEST) return;
    last = time;
    step.call(loop, time);
  };
}
