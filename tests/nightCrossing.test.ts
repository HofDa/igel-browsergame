import assert from 'node:assert/strict';
import { owlPerch } from '../src/game/config/owlOak';
import { NightCrossing } from '../src/game/systems/NightCrossing';
import { wx } from '../src/game/config/worldLayout';

const dt = 1 / 60;
for (const late of [false, true]) {
  for (const speed of [45, 70, 98]) {
    for (let offset = 0; offset < 100; offset++) {
      const c = new NightCrossing();
      c.roadTime = offset * 0.41;
      let x = wx(4160);
      for (const end of [wx(4344), wx(4510)]) {
        let moving = false;
        for (let i = 0; i < 900 && x < end; i++) {
          const result = c.step(dt, {x,y:558}, moving ? speed : 0, false, late, speed);
          assert.ok(!result?.hit, 'Traffic hit after a clear signal');
          moving ||= c.roadGapSafe;
          if (moving) x = Math.min(end, x + speed * dt);
        }
        assert.equal(x, end);
      }
    }
  }
}
console.log('600 street crossings passed at three speeds, early and late at night.');

const owl = new NightCrossing();
let x = wx(4611);
for (let i = 0; i < 2100 && !owl.cleared; i++) {
  const wait = owl.hud?.cue.includes('Stillhalten');
  const speed = wait ? 0 : 24;
  x += dt * speed;
  const result = owl.step(dt, {x, y:558}, speed, false, false, 98);
  assert.ok(!result?.hit);
  if (result) x = result.x;
}
assert.equal(owl.cleared, 1);
const loud = new NightCrossing();
let caught = false;
for (let i = 0; i < 250; i++) {
  if (loud.step(dt, {x:wx(4720), y:558}, 98, false, false, 98)?.hit) caught = true;
}
assert.ok(caught);
// Keep still after the dive. The bird must settle back at the same branch.
for (let i = 0; i < 90; i++) loud.step(dt, {x:wx(4720), y:558}, 0, false, false, 98);
assert.equal(loud.phase, 'listen');
assert.equal(loud.owl.x, owlPerch.x);
assert.equal(loud.owl.y, owlPerch.y);
console.log('Quiet traversal and owl detection passed.');

for (const dodge of [true, false]) {
  const c = new NightCrossing(1);
  let y = 558;
  let hit = false;
  for (let i = 0; i < 1200 && c.cleared !== 3; i++) {
    if (dodge && c.phase === 'warn') y += (c.dodges ? -1 : 1) * 90 * dt;
    if (c.step(dt, {x:wx(5060),y}, 90, false, false, 98)?.hit) {hit = true; break;}
  }
  assert.equal(hit, !dodge);
  assert.equal(c.cleared, dodge ? 3 : 1);
}
console.log('Badger dodges and failed charge recovery passed.');

for (const [lane, x, safe] of [[0, wx(4260), wx(4160)], [2, wx(4428), wx(4344)]] as const) {
  const c = new NightCrossing();
  c.roadTime = lane === 0 ? 858 / 268 : 2.8 + 862 / 314;
  const hit = c.step(dt, {x, y:558}, 0, false, false, 98);
  assert.ok(hit?.hit);
  assert.equal(hit.x, safe);
}
const hidden = new NightCrossing();
for (let i = 0; i < 500; i++) {
  hidden.step(dt, {x: wx(4700), y: 558}, 98, true, false, 98);
  assert.equal(hidden.noise, 0);
}
const saved = new NightCrossing(3);
for (const x of [wx(4700), wx(5050)]) {
  saved.step(dt, {x, y:558}, 98, false, false, 98);
  assert.equal(saved.phase, 'idle');
}
// Approaching cars emit stereo-panned audio cues near the road.
const audioRoad = new NightCrossing();
let heardCar = false;
for (let i = 0; i < 600; i++) {
  audioRoad.step(dt, {x: wx(4160), y: 558}, 0, false, false, 98);
  if (audioRoad.passingCar) {
    assert.ok(audioRoad.passingCar.intensity > 0.1 && audioRoad.passingCar.pan > 0);
    heardCar = true;
    break;
  }
}
assert.ok(heardCar, 'Passing car sound cue fires near the village road');
console.log('Lane checkpoints, bush cover, car audio and completed bosses passed.');
