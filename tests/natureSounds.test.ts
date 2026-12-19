import assert from 'node:assert/strict';
import { canopy, natureSample, type NatureSound } from '../src/game/systems/NatureSounds';

const sounds: NatureSound[] = [
  'sniff', 'scent_hit', 'discover', 'collect', 'scratch', 'rummage', 'wood_rustle', 'pull',
  'step', 'branch', 'uhu', 'breath', 'pulse', 'ripple', 'frog', 'reeds', 'car',
  'waal_bell', 'cowbell', 'church_bell', 'stube_murmur'
];
function check(name: string, data: Float32Array) {
  const rms = Math.sqrt(data.reduce((sum, n) => sum + n*n, 0) / data.length);
  assert.ok(rms > .003 && rms < .45, name + ' has audible, finite levels');
  assert.ok(data.every(n => Math.abs(n) <= 1), name + ' avoids clipping');
}
for (const name of sounds) {
  const data = natureSample(name);
  check(name, data);
  assert.ok(Math.abs(data[0]!) < .001 && Math.abs(data.at(-1)!) < .001, name + ' fades at both ends');
}
for (const water of [false, true]) {
  const [a, b] = canopy(water) as [Float32Array, Float32Array];
  check('left', a);
  check('right', b);
  assert.ok(a.some((value, i) => value !== b[i]), 'stereo channels differ');
}
console.log(`${sounds.length} nature sounds and both stereo loops passed.`);
