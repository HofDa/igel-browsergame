import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BIRD_NAMES, birdSheet } from '../src/game/art/birdSpecies';
import { birdRate, birdTracks, morningBirds, nightBirds, renderBird } from '../src/game/systems/BirdSongs';
import { Soundscape } from '../src/game/systems/Soundscape';

const birds = [...morningBirds, ...nightBirds];
assert.equal(new Set(birds).size, 40);
assert.deepEqual(new Set(birds), new Set(birdTracks));
for (const species of birds) {
  const data = renderBird(species);
  assert.ok(data.length > .5*birdRate && data.length < 3*birdRate, species);
  assert.ok(data.every(v => Math.abs(v) < 1), species);
  assert.ok(data.some(v => Math.abs(v) > .1), species);
  assert.equal(Math.abs(data[0]!), 0);
  assert.equal(data.at(-1), 0);
}

const clock = { currentTime: 2, createGain: () => ({ connect() {} }) };
const mix = new Soundscape(clock as unknown as AudioContext, () => assert.fail(), false);
const heard: string[] = [];
mix.play = kind => { if (birds.some(b => b === kind)) heard.push(kind); };
const garden = { x: 0, y: 0 };
mix.update(garden, 0, false, 'NIGHT');
assert.ok(nightBirds.some(b => b === heard[0]));
clock.currentTime = 3;
mix.update(garden, 0, false, 'DAWN');
clock.currentTime = 6;
mix.update(garden, 0, false, 'DAWN');
assert.ok(morningBirds.some(b => b === heard[1]));
clock.currentTime = 13;
mix.update(garden, 0, false, 'DAWN');
assert.equal(heard.length, 3);
assert.notEqual(heard[1], heard[2]);
// Every call has a drawn bird, and every sheet has the frame and clips the game expects.
assert.deepEqual(new Set(BIRD_NAMES.map(name => birdSheet(name).song)), new Set(birdTracks));
assert.equal(BIRD_NAMES.length, birdTracks.length);
for (const name of BIRD_NAMES) {
  const bird = birdSheet(name);
  const json = JSON.parse(readFileSync(`assets/art/${bird.path}.json`, 'utf8')) as {
    frames: Record<string, { frame: { w: number; h: number } }>;
    meta: { frameTags: Array<{ name: string }>; spriteProduction: { anchor: number[] } };
  };
  assert.deepEqual(Object.values(json.frames)[0]!.frame, { ...Object.values(json.frames)[0]!.frame, w: bird.frame[0], h: bird.frame[1] }, name);
  assert.deepEqual(json.meta.spriteProduction.anchor, [...bird.anchor], name);
  const tags = new Set(json.meta.frameTags.map(tag => tag.name));
  for (const clip of ['idle', 'hop', 'peck', 'sing', 'fly']) {
    for (const dir of ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se']) assert.ok(tags.has(`${clip}_${dir}`), `${name} ${clip}_${dir}`);
  }
}
console.log('40 bird calls, their drawn birds and night-to-dawn playback passed');
