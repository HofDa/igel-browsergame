import assert from 'node:assert/strict';
import type * as Phaser from 'phaser';
import { evenPace } from '../src/game/framePace';
import { atOnce, bitByBit } from '../src/game/steps';

// Long work in small steps.
function* work(ms: number, steps: number, done: number[]): Generator<void, string> {
  for (let i = 0; i < steps; i++) {
    for (const until = performance.now() + ms; performance.now() < until;);
    done.push(i);
    yield;
  }
  return 'ready';
}
const all = [...Array(12).keys()];
const never = new Promise<void>(() => {});
{
  const done: number[] = [];
  assert.equal(atOnce(work(0, 12, done)), 'ready');
  assert.deepEqual(done, all, 'at once: every step, in order');
}
{
  // Whoever touches the page in the meantime gets an answer.
  const done: number[] = [], seen: number[] = [];
  const touch = setInterval(() => seen.push(done.length));
  assert.equal(await bitByBit(work(4, 12, done), never, 10), 'ready');
  clearInterval(touch);
  assert.deepEqual(done, all, 'bit by bit: every step, in order');
  assert.ok(seen.some(n => n > 0 && n < 12), 'the page gets its turn in between');
}
{
  const done: number[] = [], seen: number[] = [];
  const touch = setInterval(() => seen.push(done.length));
  assert.equal(await bitByBit(work(4, 12, done), Promise.resolve(), 10), 'ready');
  clearInterval(touch);
  const pauses = new Set(seen.filter(n => n > 0 && n < 12)).size;
  assert.ok(pauses <= 1, `no pause once somebody is waiting, but after the very first slice: ${pauses}`);
}
await assert.rejects(bitByBit((function* (): Generator<void> { yield; throw Error('broken'); })(), never), /broken/, 'errors get out');

// An even pace on every screen.
for (const [hertz, skipped, pictures] of [[60, 1, 60], [75, 1, 75], [90, 1, 90], [120, 2, 60], [144, 2, 72], [165, 2, 82], [240, 3, 80]] as const) {
  const shown: number[] = [];
  const loop = { step: (time: number) => { shown.push(time); } };
  evenPace({ loop } as unknown as Phaser.Game);
  // A screen is never quite on time.
  for (let i = 0; i < hertz; i++) loop.step(i * 1000 / hertz + (i % 2 ? .4 : -.4));
  assert.ok(Math.abs(shown.length - pictures) <= 1, `${hertz} Hz: ${shown.length} pictures a second`);
  const gaps = shown.slice(1).map((time, i) => time - shown[i]!);
  const gap = skipped * 1000 / hertz;
  assert.ok(gaps.every(ms => Math.abs(ms - gap) < 1), `${hertz} Hz: always ${gap.toFixed(1)} ms apart`);
}
console.log('Steps and frame pace passed.');
