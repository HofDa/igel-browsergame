import assert from 'node:assert/strict';
import { analyzePerformance, bounceVowels } from '../src/game/systems/VoicePerformance';
import {
  ANIMAL_VOICE_IDS,
  ANIMAL_VOICES,
  SAMPLE_CONVERSATIONS,
  animalVoiceRate,
  parseTextToSyllables,
  renderConversation,
  renderUtterance
} from '../src/game/systems/AnimalVoices';
import {
  buildVoiceBank,
  decodeWavMono,
  encodeWav,
  prepareVoiceRecording,
  renderConversationFromVoiceBank,
  renderUtteranceFromVoiceBank,
  transformVoiceToAnimal
} from '../src/game/systems/VoiceTransformer';

// 1. Syllable parser handles German umlauts, diphthongs, consonant interjections, and punctuation.
const parsed = parseTextToSyllables('Pff… klopf zurück! Bist du der Marder?');
assert.ok(parsed.length >= 9, `expected >= 9 syllables, got ${parsed.length}`);
assert.equal(parsed[0]!.onset, 'fricative');
assert.equal(parsed[0]!.phraseEndPunct, '…');
assert.equal(parsed.at(-1)!.phraseEndPunct, '?');

// 2. Every animal species renders clean, bounded, non-silent, click-free audio with synced timings.
assert.equal(ANIMAL_VOICE_IDS.length, 10);
for (const id of ANIMAL_VOICE_IDS) {
  const profile = ANIMAL_VOICES[id];
  const utt = renderUtterance(id, profile.sampleLine, { mood: 'curious' });
  assert.equal(utt.sampleRate, animalVoiceRate);
  assert.ok(utt.durationSec > 0.4 && utt.durationSec < 12, `${id} duration=${utt.durationSec}`);
  assert.ok(utt.samples.every(v => Number.isFinite(v) && Math.abs(v) <= 1), `${id} bounded`);
  assert.ok(utt.samples.some(v => Math.abs(v) > 0.12), `${id} audible`);
  assert.equal(utt.samples[0], 0, `${id} starts at zero`);
  assert.equal(utt.samples.at(-1), 0, `${id} ends at zero`);
  assert.ok(utt.syllables.length >= 4, `${id} syllables`);
  for (let i = 1; i < utt.syllables.length; i++) {
    assert.ok(utt.syllables[i]!.startSec >= utt.syllables[i - 1]!.startSec, `${id} monotonic syllables`);
  }
}

// 3. Deterministic rendering for identical inputs, and mood affects timing/duration.
const a = renderUtterance('hedgehog', 'Hallo Waldmaus!', { mood: 'excited' });
const b = renderUtterance('hedgehog', 'Hallo Waldmaus!', { mood: 'excited' });
assert.deepEqual(a.samples, b.samples);
const sleepy = renderUtterance('hedgehog', 'Hallo Waldmaus!', { mood: 'sleepy' });
assert.ok(sleepy.durationSec > a.durationSec, 'sleepy mood should speak slower than excited');

// 4. Every sample conversation renders cleanly in stereo with non-overlapping turns and panning.
for (const conv of SAMPLE_CONVERSATIONS) {
  const mix = renderConversation(conv.turns);
  assert.equal(mix.left.length, mix.right.length);
  assert.equal(mix.turns.length, conv.turns.length);
  assert.ok(mix.left.every(v => Number.isFinite(v) && Math.abs(v) <= 1), `${conv.id} left bounded`);
  assert.ok(mix.right.every(v => Number.isFinite(v) && Math.abs(v) <= 1), `${conv.id} right bounded`);
  assert.equal(mix.left[0], 0);
  assert.equal(mix.right.at(-1), 0);
  for (let i = 1; i < mix.turns.length; i++) {
    assert.ok(mix.turns[i]!.startSec > mix.turns[i - 1]!.endSec, `${conv.id} turn separation`);
  }
  // Multi-speaker stereo panning produces distinct left vs right channels.
  let diff = 0;
  for (let i = 0; i < mix.left.length; i++) diff += Math.abs(mix.left[i]! - mix.right[i]!);
  assert.ok(diff > 10, `${conv.id} stereo separation`);
}

// 5. Voice-to-animal transformer: synthetic human-like recording transforms cleanly into all 10 species.
const srIn = 44100;
const humanTest = new Float32Array(Math.round(srIn * 1.4));
for (let burst = 0; burst < 4; burst++) {
  const start = Math.round((0.12 + burst * 0.3) * srIn);
  const len = Math.round(0.18 * srIn);
  const f0 = 145 + burst * 18;
  for (let i = 0; i < len && start + i < humanTest.length; i++) {
    const t = i / srIn;
    const env = Math.sin((Math.PI * i) / len);
    humanTest[start + i] =
      env * (0.45 * Math.sin(2 * Math.PI * f0 * t) + 0.25 * Math.sin(4 * Math.PI * f0 * t) + 0.12 * Math.sin(6 * Math.PI * f0 * t));
  }
}

for (const id of ANIMAL_VOICE_IDS) {
  const out = transformVoiceToAnimal(humanTest, srIn, id, { mood: 'curious' });
  assert.equal(out.sampleRate, animalVoiceRate);
  assert.ok(out.durationSec > 0.3 && out.durationSec < 5, `transform ${id} duration=${out.durationSec}`);
  assert.ok(out.samples.every(v => Number.isFinite(v) && Math.abs(v) <= 1), `transform ${id} bounded`);
  assert.ok(out.samples.some(v => Math.abs(v) > 0.12), `transform ${id} audible`);
  assert.equal(out.samples[0], 0, `transform ${id} starts at zero`);
  assert.equal(out.samples.at(-1), 0, `transform ${id} ends at zero`);
}

// Calibrate against different registers without turning breath or silence into tones.
const tone = (hz: number, rate = animalVoiceRate) =>
  Float32Array.from({ length: rate / 2 }, (_, i) => 0.35 * Math.sin(2 * Math.PI * hz * i / rate));
for (const hz of [88, 155, 275, 360]) {
  const performance = analyzePerformance(tone(hz));
  assert.ok(Math.abs(performance.median - hz) < 2, `pitch tracking at ${hz} Hz`);
}
// A cartoon accent should bend a vowel without moving either boundary or the next consonant.
const vowel = tone(155);
const bounced = vowel.slice();
const frames = Array.from({ length: 50 }, (_, i) => ({ pitch: 155, voiced: i >= 10 && i < 30 ? 1 : 0 }));
bounceVowels(bounced, frames, 'frog', 1, 1);
assert.deepEqual(bounced.slice(0, 2401), vowel.slice(0, 2401));
assert.deepEqual(bounced.slice(7200), vowel.slice(7200));
assert.ok(analyzePerformance(bounced.slice(2400, 4800)).median > 165);
assert.ok(analyzePerformance(bounced.slice(4800, 7200)).median < 145);
for (const id of ['badger', 'owl', 'dog', 'frog'] as const) {
  const result = transformVoiceToAnimal(vowel, animalVoiceRate, id);
  assert.ok(analyzePerformance(result.samples).median > 165, id + ' should lift the actor’s register');
}
// Two differently projected phrases with steady background noise between them.
const noisy = Float32Array.from({ length: 2 * animalVoiceRate }, (_, i) => {
  const t = i / animalVoiceRate;
  const volume = t < 0.6 ? 0.24 : t > 1.3 ? 0.06 : 0;
  return volume * Math.sin(2 * Math.PI * 200 * t) + 0.007 * Math.sin(2 * Math.PI * 1250 * t);
});
const original = noisy.slice();
const processed = prepareVoiceRecording(noisy, animalVoiceRate);
assert.deepEqual(noisy, original);
const rmsAt = (pcm: Float32Array, sec: number) => {
  const part = pcm.slice(sec * animalVoiceRate, (sec + 0.15) * animalVoiceRate);
  return Math.sqrt(part.reduce((sum, v) => sum + v*v, 0) / part.length);
};
assert.ok(rmsAt(processed, 1) < rmsAt(noisy, 1) * 0.4, 'lower noise during pauses');
assert.ok(rmsAt(processed, 1.6) > rmsAt(noisy, 1.6), 'lift quiet speech');
assert.ok(rmsAt(processed, 0.2) / rmsAt(processed, 1.6) < 3, 'narrow level differences');
assert.ok(processed.every(v => Math.abs(v) <= 0.921));
const silence = new Float32Array(animalVoiceRate);
assert.equal(analyzePerformance(silence).median, 0);
assert.ok(transformVoiceToAnimal(silence, animalVoiceRate, 'owl').samples.every(v => v === 0));
const dry = transformVoiceToAnimal(humanTest, srIn, 'owl', { strength: 0 });
assert.deepEqual(dry.samples, prepareVoiceRecording(humanTest, srIn));
const half = transformVoiceToAnimal(humanTest, srIn, 'owl', { strength: 0.5 });
const full = transformVoiceToAnimal(humanTest, srIn, 'owl');
assert.ok(dry.durationSec < half.durationSec && half.durationSec < full.durationSec);
assert.deepEqual(full.samples, transformVoiceToAnimal(humanTest, srIn, 'owl').samples);
const mousePitch = (hz: number) =>
  analyzePerformance(transformVoiceToAnimal(tone(hz), animalVoiceRate, 'wood_mouse').samples).median;
assert.ok(mousePitch(110) / 110 > mousePitch(190) / 190, 'higher speakers need less upward shift');

// 6. VoiceBank slices recorded syllables and speaks arbitrary lines & conversations.
const bank = buildVoiceBank(humanTest, srIn);
assert.ok(bank.syllables.length >= 3, `expected >= 3 sliced syllables, got ${bank.syllables.length}`);
const bankUtt = renderUtteranceFromVoiceBank(bank, 'wood_mouse', 'Hallo! Siehst du den Apfel?', { mood: 'excited' });
assert.ok(bankUtt.durationSec > 0.4 && bankUtt.syllables.length >= 5);
assert.ok(bankUtt.samples.every(v => Number.isFinite(v) && Math.abs(v) <= 1));
const bankConv = renderConversationFromVoiceBank(bank, SAMPLE_CONVERSATIONS[0]!.turns);
assert.equal(bankConv.turns.length, SAMPLE_CONVERSATIONS[0]!.turns.length);
assert.equal(bankConv.left.length, bankConv.right.length);

// 7. WAV encode/decode round-trip preserves sample rate and signal.
const wavBytes = encodeWav([bankUtt.samples], bankUtt.sampleRate);
const decoded = decodeWavMono(wavBytes);
assert.equal(decoded.sampleRate, bankUtt.sampleRate);
assert.equal(decoded.samples.length, bankUtt.samples.length);
let maxErr = 0;
for (let i = 0; i < decoded.samples.length; i++) {
  maxErr = Math.max(maxErr, Math.abs(decoded.samples[i]! - bankUtt.samples[i]!));
}
assert.ok(maxErr < 0.001, `WAV round-trip error too high: ${maxErr}`);

console.log(`Animal voices & voice transformer OK (${ANIMAL_VOICE_IDS.length} species, ${bank.syllables.length} bank syllables)`);
