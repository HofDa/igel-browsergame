import assert from 'node:assert/strict';
import { birdTracks } from '../src/game/systems/BirdSongs';
import { eventRate, eventSample, eventSounds } from '../src/game/systems/EventSounds';
import { natureSounds } from '../src/game/systems/NatureSounds';
import { renderSound } from '../src/game/workers/tasks';

for (const name of eventSounds) {
  const data = eventSample(name);
  const peak = data.reduce((most, n) => Math.max(most, Math.abs(n)), 0);
  assert.ok(peak > .01 && peak <= 1, `${name} is audible and avoids clipping`);
  assert.ok(Math.abs(data.at(-1)!) < .01, `${name} fades out`);
  assert.deepEqual(eventSample(name), data, `${name} always sounds the same`);
  assert.deepEqual(renderSound(name), { rate: eventRate, channels: [data] }, `${name} is found by its name`);
}
// The sound bank keeps every sound under its name, whatever kind it is.
const names = [...eventSounds, ...natureSounds, ...birdTracks, 'wind', 'water'];
assert.equal(new Set(names).size, names.length, 'no two sounds share a name');
console.log(`${eventSounds.length} event sounds passed.`);
