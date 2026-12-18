import { animalVoiceRate as rate, type AnimalVoiceId } from './AnimalVoices';

// Analyze at 6 kHz. Each 10 ms step compares 25 ms of speech with delayed copies.
const step = rate / 100;
interface Frame { pitch: number; voiced: number }

export function analyzePerformance(samples: Float32Array) {
  const signal = new Float32Array(samples.length >> 2);
  for (let i = 0; i < signal.length; i++) {
    const j = i * 4;
    signal[i] = (samples[j]! + samples[j+1]! + samples[j+2]! + samples[j+3]!) / 4;
  }
  const frames: Frame[] = [];
  const pitches: number[] = [];
  const scores = new Float64Array(89);
  let previous = 0;
  for (let i = 0; i < samples.length; i += step) {
    const start = Math.max(0, Math.min(signal.length - 238, (i >> 2) - 119));
    let best = 0;
    let lag = 0;
    if (signal.length >= 238) {
      for (let d = 13; d <= 88; d++) {
        let power = 0.003;
        let dot = 0;
        for (let j = start; j < start + 150; j++) {
          const a = signal[j]!, b = signal[j+d]!;
          power += a*a + b*b;
          dot += a*b;
        }
        scores[d] = 2 * dot / power;
        best = Math.max(best, scores[d]!);
      }
      // Prefer the first strong local peak to avoid mistaking two periods for one.
      for (let d = 14; d < 88; d++) {
        if (scores[d]! >= Math.max(0.58, best * 0.9) &&
            scores[d]! >= scores[d-1]! && scores[d]! > scores[d+1]!) {
          lag = d;
          break;
        }
      }
    }
    if (lag) {
      const l = scores[lag-1]!, r = scores[lag+1]!, mid = scores[lag]!;
      const hz = (rate / 4) / (lag + 0.5 * (l-r) / (l+r-2*mid));
      pitches.push(hz);
      previous = previous ? previous * 0.45 + hz * 0.55 : hz;
    }
    frames.push({ pitch: previous, voiced: lag ? Math.min(1, (scores[lag]! - 0.58) * 3) : 0 });
  }
  pitches.sort((a,b) => a-b);
  const median = pitches.length >= 4 ? pitches[pitches.length >> 1]! : 0;
  return { frames, median };
}

// The secondary voice follows the actor's pitch and vowel energy. Non-integer
// ratios give the little animals a separate whistle and the larger ones a rounded overtone.
interface Colour { ratio: number; level: number; vibratoHz: number; depth: number; air: number }
const colours: Record<AnimalVoiceId, Colour> = {
  hedgehog:  { ratio: 2,    level: 0.14, vibratoHz: 6,  depth: 0.009, air: 0.095 },
  dormouse:  { ratio: 3,    level: 0.13, vibratoHz: 7,  depth: 0.019, air: 0.025 },
  wood_mouse:{ ratio: 3.5,  level: 0.19, vibratoHz: 11, depth: 0.041, air: 0.018 },
  owl:       { ratio: 2,    level: 0.44, vibratoHz: 4,  depth: 0.017, air: 0.035 },
  fox:       { ratio: 2.5,  level: 0.15, vibratoHz: 8,  depth: 0.026, air: 0.05 },
  badger:    { ratio: 2,    level: 0.23, vibratoHz: 5,  depth: 0.024, air: 0.04 },
  dog:       { ratio: 3,    level: 0.16, vibratoHz: 7,  depth: 0.018, air: 0.065 },
  frog:      { ratio: 3,    level: 0.26, vibratoHz: 13, depth: 0.028, air: 0.012 },
  blackbird: { ratio: 4,    level: 0.36, vibratoHz: 9,  depth: 0.067, air: 0.01 },
  moth:      { ratio: 4.5,  level: 0.11, vibratoHz: 16, depth: 0.025, air: 0.19 },
  cat:       { ratio: 2.5,  level: 0.18, vibratoHz: 6,  depth: 0.03,  air: 0.07 },
  marten:    { ratio: 3,    level: 0.17, vibratoHz: 10, depth: 0.028, air: 0.04 },
  hen:       { ratio: 2.5,  level: 0.22, vibratoHz: 9,  depth: 0.04,  air: 0.03 },
  sparrow:   { ratio: 4,    level: 0.3,  vibratoHz: 14, depth: 0.06,  air: 0.012 },
  snail:     { ratio: 2,    level: 0.12, vibratoHz: 4,  depth: 0.012, air: 0.12 },
  bat:       { ratio: 4.5,  level: 0.2,  vibratoHz: 18, depth: 0.04,  air: 0.08 },
  mole:      { ratio: 2,    level: 0.2,  vibratoHz: 5,  depth: 0.02,  air: 0.06 },
  marmot:    { ratio: 3.5,  level: 0.24, vibratoHz: 11, depth: 0.036, air: 0.025 },
  raven:     { ratio: 2,    level: 0.26, vibratoHz: 5,  depth: 0.024, air: 0.055 },
  burying_beetle: { ratio: 3, level: 0.18, vibratoHz: 8, depth: 0.024, air: 0.07 },
  salamander:{ ratio: 2,    level: 0.16, vibratoHz: 4,  depth: 0.014, air: 0.09 },
  lizard:    { ratio: 2.5,  level: 0.14, vibratoHz: 5,  depth: 0.018, air: 0.13 },
  squirrel:  { ratio: 3.5,  level: 0.22, vibratoHz: 13, depth: 0.038, air: 0.03 },
  spider:    { ratio: 4,    level: 0.12, vibratoHz: 11, depth: 0.02,  air: 0.16 },
  roe_deer:  { ratio: 2.5,  level: 0.15, vibratoHz: 5,  depth: 0.016, air: 0.11 },
  boar:      { ratio: 2,    level: 0.25, vibratoHz: 6,  depth: 0.022, air: 0.05 },
  hare:      { ratio: 3,    level: 0.17, vibratoHz: 7,  depth: 0.02,  air: 0.08 },
  hare_buck: { ratio: 2.5,  level: 0.22, vibratoHz: 8,  depth: 0.024, air: 0.07 }
};

export function colourPerformance(out: Float32Array, frames: Frame[], id: AnimalVoiceId,
                                  pitch: number, tempo: number, strength: number) {
  const colour = colours[id];
  const tau = 2 * Math.PI;
  let phase = 0, energy = 0, noise = 0, seed = 12345;
  for (let i = 0; i < out.length; i++) {
    const pos = i * tempo / step;
    const index = Math.floor(pos);
    const a = frames[index];
    if (!a) break;
    const b = frames[index+1] ?? a;
    const voiced = a.voiced + (b.voiced - a.voiced) * (pos-index);
    const hz = (a.pitch || b.pitch) + (b.pitch - (a.pitch || b.pitch)) * (pos-index);
    const vibrato = colour.depth * Math.sin(tau * colour.vibratoHz * i / rate);
    phase += tau * hz * pitch * colour.ratio * (1 + vibrato) / rate;
    const s = out[i]!;
    energy += (s*s - energy) * 0.008;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise += ((seed / 2147483648 - 1) - noise) * 0.48;
    const tone = Math.sin(phase);
    out[i] = s + strength * Math.sqrt(energy) * (voiced * colour.level * tone + colour.air * noise);
  }
}

// Signed playback-rate swings. A positive swing pops up then settles;
// a negative one scoops into the vowel. Alternate accents across a phrase.
const accents: Record<AnimalVoiceId, readonly number[]> = {
  hedgehog: [0.105, -0.07, 0.06],
  dormouse: [-0.12, 0.065],
  wood_mouse: [0.15, 0.06, -0.11],
  owl: [-0.16, -0.075, 0.12],
  fox: [0.08, -0.14, 0.1],
  badger: [0.16, 0.065, -0.09],
  dog: [-0.09, 0.17],
  frog: [0.19, -0.16],
  blackbird: [-0.17, 0.14, 0.08],
  moth: [-0.065, 0.05],
  cat: [-0.14, 0.09, 0.05],
  marten: [0.12, -0.08, 0.1],
  hen: [0.18, -0.1, 0.14],
  sparrow: [0.17, -0.12],
  snail: [-0.05, 0.03],
  bat: [0.14, -0.1],
  mole: [-0.1, 0.07, -0.05],
  marmot: [0.16, -0.11, 0.08],
  raven: [0.15, -0.12, 0.06],
  burying_beetle: [0.11, -0.08, 0.09],
  salamander: [-0.07, 0.04],
  lizard: [-0.08, 0.06, -0.04],
  squirrel: [0.16, -0.1, 0.12],
  spider: [0.11, -0.09],
  roe_deer: [-0.08, 0.05, -0.04],
  boar: [0.17, -0.12, 0.1],
  hare: [0.13, -0.09, 0.06],
  hare_buck: [0.16, -0.11, 0.12]
};

export function bounceVowels(out: Float32Array, frames: Frame[], id: AnimalVoiceId,
                             tempo: number, strength: number) {
  const pattern = accents[id];
  let accent = 0;
  let start = 0;
  while (start < frames.length) {
    if (frames[start]!.voiced < 0.3) {
      start++;
      continue;
    }
    let end = start + 1;
    while (end < frames.length && frames[end]!.voiced >= 0.3) end++;
    const first = Math.round(start * step / tempo);
    const last = Math.min(out.length - 1, Math.round(end * step / tempo), first + rate * 0.24);
    const length = last - first;
    if (length >= rate * 0.045) {
      const amount = pattern[accent++ % pattern.length]! * strength;
      const source = out.slice(first, last + 1);
      // The offset and its derivative vanish at both ends, keeping timing
      // intact and leaving consonants and gaps alone.
      const scale = length / (2 * Math.PI);
      for (let i = 1; i < length; i++) {
        const pos = i + amount * scale * (1 - Math.cos(i / scale));
        const k = Math.floor(pos);
        out[first + i] = source[k]! + (source[k+1]! - source[k]!) * (pos - k);
      }
    }
    start = end;
  }
}
