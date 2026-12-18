/**
 * Voice-to-animal DSP transformer & personal syllable-bank speech engine.
 *
 * Takes a recorded human voice (from the browser mic or a WAV file) and either:
 * 1. Transforms the entire performance directly into a specific animal species
 *    via WSOLA time-stretching + cubic resampling (decoupling vocal-tract pitch/formants
 *    from speaking tempo) plus species-specific EQ, rasp, croak/flutter modulation, and ambience.
 * 2. Slices a short recording into voiced syllables and speaks arbitrary text lines
 *    or multi-animal conversations in your transformed voice, synced to punctuation prosody.
 */

import {
  ANIMAL_VOICES,
  animalVoiceRate,
  parseTextToSyllables,
  type AnimalVoiceId,
  type ConversationTurn,
  type ConversationTurnTiming,
  type RenderedConversation,
  type RenderedUtterance,
  type SyllableTiming,
  type VoiceMood
} from './AnimalVoices';
import { analyzePerformance, colourPerformance, bounceVowels } from './VoicePerformance';

export interface VoiceTransformSpec {
  readonly id: AnimalVoiceId;
  /** Shifts both pitch and vocal-tract formants together (>1 smaller animal, <1 larger animal). */
  readonly vocalTractShift: number;
  /** Resulting speaking tempo multiplier independent of vocalTractShift. */
  readonly tempoRatio: number;
  /** High-pass cutoff Hz (cleans mud / thins tiny creatures). */
  readonly highpassHz: number;
  /** Low-pass cutoff Hz (softens harsh highs / creates warm hollow tone). */
  readonly lowpassHz: number;
  /** Optional peaking formant character [freqHz, Q, gainDb]. */
  readonly peak1?: readonly [number, number, number];
  readonly peak2?: readonly [number, number, number];
  /** Soft asymmetric saturation / gravelly rasp (0..1). */
  readonly rasp: number;
  /** Amplitude modulation rate in Hz (e.g. frog croak 34 Hz, moth flutter 24 Hz). */
  readonly modHz: number;
  /** AM depth (0..1). */
  readonly modDepth: number;
  /** Subtle outdoor reflection delay in ms (0 = dry). */
  readonly echoMs: number;
  /** Reflection feedback/wet level (0..0.4). */
  readonly echoMix: number;
}

export const VOICE_TRANSFORMS: Record<AnimalVoiceId, VoiceTransformSpec> = {
  hedgehog: {
    id: 'hedgehog',
    vocalTractShift: 1.39,
    tempoRatio: 1.08,
    highpassHz: 155,
    lowpassHz: 7200,
    peak1: [780, 1.4, 2.7],
    peak2: [2750, 1.5, 2.2],
    rasp: 0.06,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  dormouse: {
    id: 'dormouse',
    vocalTractShift: 1.66,
    tempoRatio: 1.16,
    highpassHz: 240,
    lowpassHz: 7400,
    peak1: [1150, 1.6, 3.0],
    peak2: [3100, 2.0, 2.2],
    rasp: 0.04,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  wood_mouse: {
    id: 'wood_mouse',
    vocalTractShift: 1.85,
    tempoRatio: 1.27,
    highpassHz: 280,
    lowpassHz: 7900,
    peak1: [1850, 1.8, 3.5],
    peak2: [4200, 2.2, 2.0],
    rasp: 0.02,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  owl: {
    id: 'owl',
    vocalTractShift: 1.29,
    tempoRatio: 0.96,
    highpassHz: 135,
    lowpassHz: 6400,
    peak1: [580, 1.8, 3.8],
    peak2: [2280, 1.4, 2.6],
    rasp: 0.02,
    modHz: 0,
    modDepth: 0,
    echoMs: 38,
    echoMix: 0.06
  },
  fox: {
    id: 'fox',
    vocalTractShift: 1.48,
    tempoRatio: 1.14,
    highpassHz: 175,
    lowpassHz: 7400,
    peak1: [1350, 1.9, 3.2],
    peak2: [2900, 2.2, 2.4],
    rasp: 0.09,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  badger: {
    id: 'badger',
    vocalTractShift: 1.19,
    tempoRatio: 1.06,
    highpassHz: 125,
    lowpassHz: 6800,
    peak1: [890, 2.1, 4.6],
    peak2: [2350, 1.5, 2.8],
    rasp: 0.12,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  dog: {
    id: 'dog',
    vocalTractShift: 1.34,
    tempoRatio: 1.17,
    highpassHz: 155,
    lowpassHz: 7100,
    peak1: [700, 1.6, 3.4],
    peak2: [1950, 1.8, 2.7],
    rasp: 0.08,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  frog: {
    id: 'frog',
    vocalTractShift: 1.46,
    tempoRatio: 1.07,
    highpassHz: 170,
    lowpassHz: 6600,
    peak1: [880, 2.4, 4.2],
    peak2: [1860, 2.2, 3.6],
    rasp: 0.05,
    modHz: 19,
    modDepth: 0.4,
    echoMs: 27,
    echoMix: 0.05
  },
  blackbird: {
    id: 'blackbird',
    vocalTractShift: 1.89,
    tempoRatio: 1.18,
    highpassHz: 390,
    lowpassHz: 8000,
    peak1: [2450, 2.4, 3.6],
    peak2: [4300, 2, 1.4],
    rasp: 0,
    modHz: 0,
    modDepth: 0,
    echoMs: 38,
    echoMix: 0.08
  },
  moth: {
    id: 'moth',
    vocalTractShift: 1.72,
    tempoRatio: 1.05,
    highpassHz: 320,
    lowpassHz: 7900,
    peak1: [2200, 1.7, 2.6],
    peak2: [5100, 1.9, 1.4],
    rasp: 0.02,
    modHz: 14,
    modDepth: 0.25,
    echoMs: 32,
    echoMix: 0.06
  },
  cat: {
    id: 'cat',
    vocalTractShift: 1.42,
    tempoRatio: 1.0,
    highpassHz: 170,
    lowpassHz: 7200,
    peak1: [1100, 1.7, 3.2],
    peak2: [2900, 1.8, 2.4],
    rasp: 0.05,
    modHz: 26,
    modDepth: 0.1,
    echoMs: 0,
    echoMix: 0
  },
  marten: {
    id: 'marten',
    vocalTractShift: 1.6,
    tempoRatio: 1.22,
    highpassHz: 210,
    lowpassHz: 7600,
    peak1: [1500, 1.9, 3.3],
    peak2: [3400, 2.0, 2.2],
    rasp: 0.1,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  hen: {
    id: 'hen',
    vocalTractShift: 1.4,
    tempoRatio: 1.12,
    highpassHz: 180,
    lowpassHz: 7000,
    peak1: [950, 2.2, 4.0],
    peak2: [2500, 1.8, 2.6],
    rasp: 0.08,
    modHz: 11,
    modDepth: 0.18,
    echoMs: 0,
    echoMix: 0
  },
  sparrow: {
    id: 'sparrow',
    vocalTractShift: 1.92,
    tempoRatio: 1.26,
    highpassHz: 400,
    lowpassHz: 8000,
    peak1: [2600, 2.3, 3.4],
    peak2: [4500, 2.0, 1.6],
    rasp: 0,
    modHz: 0,
    modDepth: 0,
    echoMs: 20,
    echoMix: 0.05
  },
  snail: {
    id: 'snail',
    vocalTractShift: 1.3,
    tempoRatio: 0.82,
    highpassHz: 140,
    lowpassHz: 6200,
    peak1: [700, 1.6, 3.0],
    peak2: [2200, 1.5, 2.0],
    rasp: 0.03,
    modHz: 5,
    modDepth: 0.12,
    echoMs: 0,
    echoMix: 0
  },
  bat: {
    id: 'bat',
    vocalTractShift: 1.95,
    tempoRatio: 1.18,
    highpassHz: 420,
    lowpassHz: 8000,
    peak1: [2900, 2.2, 3.0],
    peak2: [5200, 2.0, 1.6],
    rasp: 0.02,
    modHz: 30,
    modDepth: 0.22,
    echoMs: 24,
    echoMix: 0.06
  },
  mole: {
    id: 'mole',
    vocalTractShift: 1.12,
    tempoRatio: 1.02,
    highpassHz: 110,
    lowpassHz: 5200,
    peak1: [720, 2.0, 4.2],
    peak2: [1900, 1.4, 2.4],
    rasp: 0.08,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  marmot: {
    id: 'marmot',
    vocalTractShift: 1.62,
    tempoRatio: 1.14,
    highpassHz: 250,
    lowpassHz: 7700,
    peak1: [1750, 2.1, 3.4],
    peak2: [3800, 1.9, 2.2],
    rasp: 0.03,
    modHz: 0,
    modDepth: 0,
    echoMs: 34,
    echoMix: 0.07
  },
  raven: {
    id: 'raven',
    vocalTractShift: 1.14,
    tempoRatio: 1.02,
    highpassHz: 115,
    lowpassHz: 6200,
    peak1: [760, 2.2, 4.5],
    peak2: [2150, 1.7, 3.0],
    rasp: 0.16,
    modHz: 21,
    modDepth: 0.18,
    echoMs: 36,
    echoMix: 0.07
  },
  burying_beetle: {
    id: 'burying_beetle',
    vocalTractShift: 1.54,
    tempoRatio: 1.04,
    highpassHz: 210,
    lowpassHz: 7100,
    peak1: [1280, 2.0, 3.5],
    peak2: [2850, 1.8, 2.4],
    rasp: 0.07,
    modHz: 26,
    modDepth: 0.16,
    echoMs: 18,
    echoMix: 0.04
  },
  salamander: {
    id: 'salamander',
    vocalTractShift: 1.28,
    tempoRatio: 0.88,
    highpassHz: 145,
    lowpassHz: 6000,
    peak1: [680, 1.6, 3.2],
    peak2: [2050, 1.4, 2.0],
    rasp: 0.02,
    modHz: 0,
    modDepth: 0,
    echoMs: 30,
    echoMix: 0.06
  },
  lizard: {
    id: 'lizard',
    vocalTractShift: 1.44,
    tempoRatio: 0.86,
    highpassHz: 190,
    lowpassHz: 6900,
    peak1: [1180, 1.8, 3.0],
    peak2: [3150, 1.6, 2.5],
    rasp: 0.1,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  squirrel: {
    id: 'squirrel',
    vocalTractShift: 1.78,
    tempoRatio: 1.24,
    highpassHz: 270,
    lowpassHz: 7800,
    peak1: [1700, 2.0, 3.4],
    peak2: [3900, 2.1, 2.2],
    rasp: 0.06,
    modHz: 24,
    modDepth: 0.12,
    echoMs: 28,
    echoMix: 0.06
  },
  spider: {
    id: 'spider',
    vocalTractShift: 1.64,
    tempoRatio: 1.15,
    highpassHz: 310,
    lowpassHz: 7600,
    peak1: [2100, 1.9, 3.0],
    peak2: [4600, 2.0, 2.0],
    rasp: 0.04,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  roe_deer: {
    id: 'roe_deer',
    vocalTractShift: 1.22,
    tempoRatio: 0.92,
    highpassHz: 150,
    lowpassHz: 7000,
    peak1: [940, 1.6, 2.8],
    peak2: [2650, 1.6, 2.3],
    rasp: 0.04,
    modHz: 0,
    modDepth: 0,
    echoMs: 34,
    echoMix: 0.05
  },
  boar: {
    id: 'boar',
    vocalTractShift: 1.08,
    tempoRatio: 1.14,
    highpassHz: 110,
    lowpassHz: 6400,
    peak1: [760, 2.2, 4.8],
    peak2: [2100, 1.6, 3.0],
    rasp: 0.18,
    modHz: 18,
    modDepth: 0.1,
    echoMs: 0,
    echoMix: 0
  },
  hare: {
    id: 'hare',
    vocalTractShift: 1.32,
    tempoRatio: 1.08,
    highpassHz: 190,
    lowpassHz: 7600,
    peak1: [1280, 1.8, 3.0],
    peak2: [3150, 1.7, 2.3],
    rasp: 0.03,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  },
  hare_buck: {
    id: 'hare_buck',
    vocalTractShift: 1.18,
    tempoRatio: 1.12,
    highpassHz: 150,
    lowpassHz: 7100,
    peak1: [1040, 2.0, 3.6],
    peak2: [2650, 1.7, 2.6],
    rasp: 0.09,
    modHz: 0,
    modDepth: 0,
    echoMs: 0,
    echoMix: 0
  }
};

export interface VoiceBank {
  readonly sampleRate: number;
  readonly raw: Float32Array;
  readonly syllables: readonly Float32Array[];
}

interface MoodShift {
  pitchMul: number;
  tempoMul: number;
  gainMul: number;
}

const MOOD_SHIFTS: Record<VoiceMood, MoodShift> = {
  neutral: { pitchMul: 1.0, tempoMul: 1.0, gainMul: 1.0 },
  curious: { pitchMul: 1.06, tempoMul: 1.04, gainMul: 1.0 },
  excited: { pitchMul: 1.12, tempoMul: 1.16, gainMul: 1.1 },
  cautious: { pitchMul: 0.94, tempoMul: 0.88, gainMul: 0.88 },
  sleepy: { pitchMul: 0.9, tempoMul: 0.8, gainMul: 0.85 },
  warm: { pitchMul: 0.98, tempoMul: 0.95, gainMul: 1.0 }
};

/** Resamples mono PCM using Catmull-Rom cubic interpolation. */
export function resampleCubic(input: Float32Array, ratio: number): Float32Array {
  if (input.length < 4 || Math.abs(ratio - 1) < 1e-4) return input.slice();
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  const last = input.length - 1;
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const t = pos - idx;
    const y0 = input[Math.max(0, idx - 1)]!;
    const y1 = input[Math.min(last, idx)]!;
    const y2 = input[Math.min(last, idx + 1)]!;
    const y3 = input[Math.min(last, idx + 2)]!;
    const a0 = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3;
    const a1 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
    const a2 = -0.5 * y0 + 0.5 * y2;
    out[i] = ((a0 * t + a1) * t + a2) * t + y1;
  }
  return out;
}

/**
 * WSOLA overlap-add time-scaler.
 * `stretch > 1` makes the clip longer (slower) without changing pitch.
 */
export function timeScaleWSOLA(input: Float32Array, stretch: number, sampleRate: number): Float32Array {
  const clamped = Math.max(0.35, Math.min(3.0, stretch));
  if (input.length < 256 || Math.abs(clamped - 1) < 0.02) return input.slice();

  const winLen = Math.max(256, Math.round(sampleRate * 0.032) & ~1);
  const hopOut = winLen >> 1;
  const search = Math.round(sampleRate * 0.008);
  const outLen = Math.max(winLen, Math.round(input.length * clamped));
  const out = new Float32Array(outLen);
  const weight = new Float32Array(outLen);

  // Periodic Hann window sums cleanly to 1 at 50% overlap.
  const win = new Float32Array(winLen);
  for (let i = 0; i < winLen; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((Math.PI * 2 * i) / winLen);
  }

  // First frame placed at 0.
  for (let i = 0; i < winLen && i < input.length; i++) {
    out[i] = input[i]! * win[i]!;
    weight[i] = win[i]!;
  }

  let prevNaturalEnd = hopOut;
  for (let outPos = hopOut; outPos + winLen <= outLen; outPos += hopOut) {
    const nominalIn = Math.round(outPos / clamped);
    let bestOffset = nominalIn;
    let bestScore = -Infinity;

    // Cross-correlate the overlapping first half with the natural continuation of the previous frame.
    const refStart = Math.max(0, Math.min(input.length - hopOut, prevNaturalEnd));
    const minIn = Math.max(0, nominalIn - search);
    const maxIn = Math.min(input.length - winLen, nominalIn + search);

    if (maxIn >= minIn) {
      // Stride by 2 samples for fast correlation with negligible precision loss.
      for (let cand = minIn; cand <= maxIn; cand += 2) {
        let dot = 0;
        let energy = 1e-6;
        for (let k = 0; k < hopOut; k += 2) {
          const r = input[refStart + k]!;
          const c = input[cand + k]!;
          dot += r * c;
          energy += c * c;
        }
        const score = dot / Math.sqrt(energy);
        if (score > bestScore) {
          bestScore = score;
          bestOffset = cand;
        }
      }
    } else {
      bestOffset = Math.max(0, Math.min(input.length - winLen, nominalIn));
    }

    for (let i = 0; i < winLen && bestOffset + i < input.length; i++) {
      const w = win[i]!;
      out[outPos + i] = out[outPos + i]! + input[bestOffset + i]! * w;
      weight[outPos + i] = weight[outPos + i]! + w;
    }
    prevNaturalEnd = bestOffset + hopOut;
  }

  for (let i = 0; i < outLen; i++) {
    if (weight[i]! > 1e-4) out[i] = out[i]! / weight[i]!;
  }
  return out;
}

type BiquadKind = 'highpass' | 'lowpass' | 'peaking';

function applyBiquad(
  data: Float32Array,
  kind: BiquadKind,
  freqHz: number,
  q: number,
  gainDb: number,
  sampleRate: number
): void {
  const fc = Math.max(30, Math.min(sampleRate * 0.45, freqHz));
  const w0 = (Math.PI * 2 * fc) / sampleRate;
  const cosW = Math.cos(w0);
  const sinW = Math.sin(w0);
  const alpha = sinW / (2 * Math.max(0.4, q));
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (kind === 'highpass') {
    b0 = (1 + cosW) / 2;
    b1 = -(1 + cosW);
    b2 = (1 + cosW) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW;
    a2 = 1 - alpha;
  } else if (kind === 'lowpass') {
    b0 = (1 - cosW) / 2;
    b1 = 1 - cosW;
    b2 = (1 - cosW) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW;
    a2 = 1 - alpha;
  } else {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW;
    a2 = 1 - alpha / A;
  }

  const inv = 1 / a0;
  b0 *= inv;
  b1 *= inv;
  b2 *= inv;
  a1 *= inv;
  a2 *= inv;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
}

// Filter before downsampling so sibilants don't fold into the vowel range.
// Takes ownership of the input buffer.
function resampleSpeech(data: Float32Array, ratio: number, rate: number) {
  if (ratio > 1) {
    for (const q of [0.518, 0.707, 1.932]) {
      applyBiquad(data, 'lowpass', 0.44 * rate / ratio, q, 0, rate);
    }
  }
  return ratio === 1 ? data : resampleCubic(data, ratio);
}

/** Clean a decoded microphone take once, before slicing or changing pitch. */
export function prepareVoiceRecording(input: Float32Array, inputSampleRate: number): Float32Array {
  const sr = animalVoiceRate;
  const pcm = resampleSpeech(input.slice(), inputSampleRate / sr, inputSampleRate);
  applyBiquad(pcm, 'highpass', 78, 0.707, 0, sr);
  const highs = pcm.slice();
  applyBiquad(highs, 'highpass', 4800, 0.707, 0, sr);

  // Measure 10 ms blocks. A percentile reference keeps one pop from
  // setting the gain for the whole take.
  const hop = sr / 100;
  const levels = new Float32Array(Math.ceil(pcm.length / hop));
  const hiss = new Float32Array(levels.length);
  for (let f = 0; f < levels.length; f++) {
    const start = f * hop;
    const end = Math.min(start + hop, pcm.length);
    let power = 0, bright = 0;
    for (let i = start; i < end; i++) {
      power += pcm[i]! ** 2;
      bright += highs[i]! ** 2;
    }
    levels[f] = Math.sqrt(power / (end - start));
    hiss[f] = Math.sqrt(bright / (end - start));
  }
  const sorted = levels.slice().sort();
  const peak = sorted.at(-1) ?? 0;
  if (peak < 0.0001) return new Float32Array(sr / 5);
  const reference = Math.max(peak * 0.12, sorted[Math.floor(sorted.length * 0.9)]!);
  // Cap the noise estimate for takes with no quiet lead-in.
  const floor = Math.min(reference * 0.065, sorted[Math.floor(sorted.length * 0.15)]!);
  const threshold = Math.max(reference * 0.018, floor * 2.4);
  const first = levels.findIndex(v => v >= threshold);
  let last = levels.length - 1;
  while (last > first && levels[last]! < threshold) last--;
  const start = Math.max(0, (first - 6) * hop);
  const end = Math.min(pcm.length, (last + 10) * hop);
  const clean = new Float32Array(end - start);

  // Look ahead two frames to preserve soft consonants. Let speech decay
  // gradually into a quieter room tone instead of switching to silence.
  let envelope = 0, gain = 0;
  const makeup = Math.min(20, 0.16 / reference);
  for (let f = start / hop; f * hop < end; f++) {
    const level = levels[f]!;
    envelope = Math.max(level, levels[f+1] ?? 0, levels[f+2] ?? 0, envelope * 0.84);
    const open = Math.min(1, Math.max(0, (envelope - floor * 1.15) / threshold));
    const gate = 0.14 + 0.86 * open * open * (3 - 2 * open);
    const compression = Math.min(1.8, (reference / Math.max(envelope, 1e-8)) ** 0.42);
    // Tame strong S sounds before upward pitch shifts accentuate them.
    const sibilance = hiss[f]! / Math.max(level, reference * 0.25);
    const deEss = 1 - 0.35 * Math.min(1, Math.max(0, (sibilance - 0.38) * 2.5));
    const target = makeup * gate * compression * deEss;
    if (f * hop === start) gain = target;
    for (let i = f * hop; i < Math.min(end, (f+1) * hop); i++) {
      gain += (target - gain) * (target < gain ? 0.012 : 0.005);
      const sample = pcm[i]! * gain;
      const excess = Math.abs(sample) - 0.7;
      clean[i - start] = excess <= 0 ? sample : Math.sign(sample) * (0.7 + 0.22 * Math.tanh(excess / 0.22));
    }
  }
  applyEdgeFades(clean, Math.min(96, clean.length >> 3));
  return clean;
}

function applyEdgeFades(buf: Float32Array, samples: number): void {
  const n = Math.min(samples, buf.length >> 1);
  for (let i = 0; i < n; i++) {
    const w = i / Math.max(1, n);
    buf[i] = buf[i]! * w;
    buf[buf.length - 1 - i] = buf[buf.length - 1 - i]! * w;
  }
  if (buf.length > 0) {
    buf[0] = 0;
    buf[buf.length - 1] = 0;
  }
}

/**
 * Transforms a human voice take into the chosen animal species voice.
 * Preserves the speaker's acting, rhythm, and inflections while shifting vocal-tract size,
 * speaking pace, spectral coloration, and bio-texture.
 */
export function transformVoiceToAnimal(
  input: Float32Array,
  inputSampleRate: number,
  species: AnimalVoiceId,
  options?: { mood?: VoiceMood; pitchFine?: number; strength?: number }
): { samples: Float32Array; sampleRate: number; durationSec: number } {
  return transformPreparedVoice(prepareVoiceRecording(input, inputSampleRate), species, options);
}

/** Apply animal effects to a preprocessed 24 kHz take or assembled syllables. */
export function transformPreparedVoice(
  clean: Float32Array,
  species: AnimalVoiceId,
  options?: { mood?: VoiceMood; pitchFine?: number; strength?: number }
) {
  const sr = animalVoiceRate;
  const spec = VOICE_TRANSFORMS[species];
  const mood = MOOD_SHIFTS[options?.mood ?? 'neutral'];
  const strength = Math.min(1, Math.max(0, options?.strength ?? 1));
  if (!strength) return { samples: clean, sampleRate: sr, durationSec: clean.length / sr };
  const { frames, median } = analyzePerformance(clean);
  // Partially compensate for register while keeping the actor's pitch contours.
  // Keep the entire cast bright, including higher-register speakers.
  const correction = median ? Math.max(0.84, Math.min(1.18, (155 / median) ** 0.46)) : 1;
  const shift = spec.vocalTractShift * correction;
  const characterPitch = Math.max(1.13, shift);
  const totalPitchRatio = (characterPitch * mood.pitchMul * (options?.pitchFine ?? 1)) ** strength;
  const targetTempo = (spec.tempoRatio * mood.tempoMul) ** strength;

  // Resampling by totalPitchRatio makes the audio totalPitchRatio× shorter,
  // so pre-stretch by (totalPitchRatio / targetTempo) to land at targetTempo!
  const preStretch = totalPitchRatio / targetTempo;
  const stretched = timeScaleWSOLA(clean, preStretch, sr);
  let out = resampleSpeech(stretched, totalPitchRatio, sr);

  // Species tonal shaping.
  applyBiquad(out, 'highpass', 45 * (spec.highpassHz / 45) ** strength, 0.75, 0, sr);
  applyBiquad(out, 'lowpass', 10800 * (spec.lowpassHz / 10800) ** strength, 0.75, 0, sr);
  if (spec.peak1) applyBiquad(out, 'peaking', spec.peak1[0], spec.peak1[1], spec.peak1[2] * strength, sr);
  if (spec.peak2) applyBiquad(out, 'peaking', spec.peak2[0], spec.peak2[1], spec.peak2[2] * strength, sr);

  colourPerformance(out, frames, species, totalPitchRatio, targetTempo, strength);

  // Organic species textures: rasp/growl saturation + croak/flutter AM.
  const tau = Math.PI * 2;
  if (spec.rasp > 0.01 || (spec.modHz > 0 && spec.modDepth > 0)) {
    const drive = 1 + spec.rasp * 3.8;
    for (let i = 0; i < out.length; i++) {
      let s = out[i]!;
      if (spec.rasp > 0.01) {
        // Gentle asymmetric drive adds warm even harmonics (growl/bark texture).
        const driven = Math.tanh((s + spec.rasp * 0.12 * s * s) * drive) / Math.tanh(drive);
        s = s * (1 - strength * spec.rasp * 0.65) + driven * (strength * spec.rasp * 0.65);
      }
      if (spec.modHz > 0 && spec.modDepth > 0) {
        const t = i / sr;
        const pulse = 0.5 + 0.5 * Math.sin(tau * spec.modHz * t);
        s *= 1 - strength * spec.modDepth * (1 - Math.pow(pulse, 1.3));
      }
      out[i] = s;
    }
  }

  bounceVowels(out, frames, species, targetTempo, strength);

  // Optional outdoor woodland early reflection (owl / blackbird / frog / moth).
  if (spec.echoMs > 0 && spec.echoMix > 0) {
    const d1 = Math.round((spec.echoMs / 1000) * sr);
    const d2 = Math.round(d1 * 1.62);
    const tail = d2 + Math.round(sr * 0.08);
    const wet = new Float32Array(out.length + tail);
    wet.set(out);
    for (let i = 0; i < wet.length; i++) {
      let e = 0;
      if (i >= d1) e += wet[i - d1]! * spec.echoMix;
      if (i >= d2) e += wet[i - d2]! * spec.echoMix * 0.45;
      wet[i] = wet[i]! + e * 0.72 * strength;
    }
    out = wet;
  }

  // Final consistent loudness leveling + soft limiter.
  let activeSq = 0;
  let activeCount = 0;
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const a = Math.abs(out[i]!);
    if (a > peak) peak = a;
    if (a > 0.01) {
      activeSq += a * a;
      activeCount++;
    }
  }
  const rms = activeCount > 0 ? Math.sqrt(activeSq / activeCount) : 0;
  const targetRms = 0.17 * mood.gainMul;
  const gain = rms > 1e-4 ? Math.min(3.5, targetRms / rms, 1.65 / Math.max(0.05, peak)) : 1;
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.tanh(out[i]! * gain * 1.08) * 0.9;
  }
  applyEdgeFades(out, Math.min(96, out.length >> 3));

  return { samples: out, sampleRate: sr, durationSec: out.length / sr };
}

/**
 * Automatically slices a recorded voice clip into voiced syllable chunks (65–260 ms)
 * so a single short recording can speak any text sentence in any animal's voice.
 */
export function buildVoiceBank(input: Float32Array, inputSampleRate: number): VoiceBank {
  const sr = animalVoiceRate;
  const clean = prepareVoiceRecording(input, inputSampleRate);

  // Frame-wise RMS envelope (10 ms frames).
  const hop = Math.round(sr * 0.01);
  const frameCount = Math.floor(clean.length / hop);
  const env = new Float32Array(frameCount);
  let maxEnv = 0;
  for (let f = 0; f < frameCount; f++) {
    let sq = 0;
    const base = f * hop;
    for (let k = 0; k < hop; k++) {
      const v = clean[base + k]!;
      sq += v * v;
    }
    const r = Math.sqrt(sq / hop);
    env[f] = r;
    if (r > maxEnv) maxEnv = r;
  }

  const syllables: Float32Array[] = [];
  if (maxEnv > 1e-4) {
    const onThresh = maxEnv * 0.2;
    const offThresh = maxEnv * 0.1;
    const minFrames = 6; // 60 ms
    const maxFrames = 22; // 220 ms

    let inSyl = false;
    let startF = 0;
    for (let f = 0; f < frameCount; f++) {
      const e = env[f]!;
      if (!inSyl && e >= onThresh) {
        inSyl = true;
        startF = Math.max(0, f - 1);
      } else if (inSyl && (e < offThresh || f - startF >= maxFrames || f === frameCount - 1)) {
        const lenF = f - startF;
        if (lenF >= minFrames) {
          const s0 = startF * hop;
          const s1 = Math.min(clean.length, (f + 1) * hop);
          const chunk = clean.slice(s0, s1);
          applyEdgeFades(chunk, Math.round(sr * 0.012));
          syllables.push(chunk);
        }
        inSyl = false;
      }
    }
  }

  // Fallback: if the user spoke one continuous stream without gaps, slice into overlapping voiced beats.
  if (syllables.length < 3 && clean.length >= Math.round(sr * 0.14)) {
    syllables.length = 0;
    const chunkLen = Math.round(sr * 0.14);
    const step = Math.round(sr * 0.11);
    for (let pos = 0; pos + chunkLen <= clean.length && syllables.length < 14; pos += step) {
      const chunk = clean.slice(pos, pos + chunkLen);
      applyEdgeFades(chunk, Math.round(sr * 0.016));
      syllables.push(chunk);
    }
  }
  if (syllables.length === 0) {
    syllables.push(clean.slice());
  }

  return { sampleRate: sr, raw: clean, syllables };
}

function hashString(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/**
 * Speaks an arbitrary written sentence using slices from a user's VoiceBank,
 * mapped to punctuation prosody (`?`, `!`, `…`) and transformed into the target animal.
 */
export function renderUtteranceFromVoiceBank(
  bank: VoiceBank,
  speaker: AnimalVoiceId,
  text: string,
  options?: { mood?: VoiceMood; seed?: number }
): RenderedUtterance {
  const sr = animalVoiceRate;
  const mood = options?.mood ?? 'neutral';
  const moodCfg = MOOD_SHIFTS[mood];
  const profile = ANIMAL_VOICES[speaker];
  const spec = VOICE_TRANSFORMS[speaker];
  const parsed = parseTextToSyllables(text);

  if (parsed.length === 0) {
    return {
      speaker,
      text,
      mood,
      sampleRate: sr,
      samples: new Float32Array(Math.round(sr * 0.08)),
      durationSec: 0.08,
      syllables: []
    };
  }

  let rngState = options?.seed ?? hashString(`${speaker}|${mood}|${text}`);
  const nextRand = () => {
    rngState = (rngState + 0x6d2b79f5) >>> 0;
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Pre-transform each bank syllable once for this species (fast & consistent timbre).
  const baseSyllables = bank.syllables.map(rawChunk => {
    const targetDur = Math.max(0.06, Math.min(0.22, profile.syllableSec * 1.15));
    const currentDur = rawChunk.length / bank.sampleRate;
    const normStretch = targetDur / Math.max(0.04, currentDur);
    const shaped = timeScaleWSOLA(rawChunk, Math.max(0.55, Math.min(1.8, normStretch)), sr);
    applyEdgeFades(shaped, Math.round(sr * 0.01));
    return shaped;
  });

  // Schedule syllables with natural punctuation prosody.
  interface Placed {
    startSec: number;
    chunk: Float32Array;
    gain: number;
    charStart: number;
    charEnd: number;
    text: string;
    stress: number;
  }

  const placed: Placed[] = [];
  let cursorSec = 0.02;
  let lastBankIdx = -1;

  for (const s of parsed) {
    // Pick a varied syllable from the bank deterministically from vowel + hash.
    let bankIdx = (hashString(s.vowelStart + s.text) + Math.floor(nextRand() * baseSyllables.length)) % baseSyllables.length;
    if (baseSyllables.length > 1 && bankIdx === lastBankIdx) {
      bankIdx = (bankIdx + 1) % baseSyllables.length;
    }
    lastBankIdx = bankIdx;

    const p = s.phrasePosition;
    const isFinal = p >= 0.99;
    let pitchBend = 1.0 + (nextRand() - 0.5) * 0.08 + (s.wordInitial ? 0.04 : -0.02);
    if (s.phraseEndPunct === '?' && p > 0.65) {
      pitchBend += 0.14 * ((p - 0.65) / 0.35);
    } else if (s.phraseEndPunct === '!' && p > 0.5) {
      pitchBend += 0.1;
    } else if (s.phraseEndPunct === '…' && p > 0.5) {
      pitchBend -= 0.09 * (p - 0.5);
    } else if (isFinal) {
      pitchBend -= 0.07;
    }

    const bent = resampleCubic(baseSyllables[bankIdx]!, pitchBend);
    applyEdgeFades(bent, Math.round(sr * 0.008));

    const stress =
      (s.wordInitial ? 1.02 : 0.86) *
      (s.phraseEndPunct === '!' ? 1.12 : s.phraseEndPunct === '…' && p > 0.6 ? 0.8 : 1.0);
    placed.push({
      startSec: cursorSec,
      chunk: bent,
      gain: stress,
      charStart: s.charStart,
      charEnd: s.charEnd,
      text: s.text,
      stress
    });

    const gap = (profile.gapSec / (spec.tempoRatio * moodCfg.tempoMul)) * s.pauseAfter * (0.88 + nextRand() * 0.24);
    cursorSec += bent.length / sr + gap;
  }

  // Assemble dry human-prosody track, then pass through the species vocal-tract & FX chain!
  const dryLen = Math.ceil((cursorSec + 0.08) * sr);
  const dry = new Float32Array(dryLen);
  for (const item of placed) {
    const startIdx = Math.round(item.startSec * sr);
    for (let i = 0; i < item.chunk.length && startIdx + i < dryLen; i++) {
      dry[startIdx + i] = dry[startIdx + i]! + item.chunk[i]! * item.gain;
    }
  }

  const transformed = transformPreparedVoice(dry, speaker, { mood });
  const timeScale = transformed.durationSec / Math.max(0.05, dryLen / sr);

  const syllables: SyllableTiming[] = placed.map(item => ({
    startSec: item.startSec * timeScale,
    endSec: (item.startSec + item.chunk.length / sr) * timeScale,
    charStart: item.charStart,
    charEnd: item.charEnd,
    text: item.text,
    stress: item.stress
  }));

  return {
    speaker,
    text,
    mood,
    sampleRate: sr,
    samples: transformed.samples,
    durationSec: transformed.durationSec,
    syllables
  };
}

/**
 * Renders a multi-animal conversation using the user's VoiceBank for every speaker.
 */
export function renderConversationFromVoiceBank(
  bank: VoiceBank,
  turns: readonly ConversationTurn[]
): RenderedConversation {
  const sr = animalVoiceRate;
  const rendered: Array<{ utterance: RenderedUtterance; pan: number; startSec: number; endSec: number }> = [];
  const speakerPan = new Map<AnimalVoiceId, number>();
  const defaultPans = [-0.46, 0.46, 0.0, -0.28, 0.28];

  let cursorSec = 0.06;
  for (const turn of turns) {
    if (!speakerPan.has(turn.speaker)) {
      speakerPan.set(turn.speaker, defaultPans[speakerPan.size % defaultPans.length]!);
    }
    const pan = turn.pan ?? speakerPan.get(turn.speaker)!;
    const utterance = renderUtteranceFromVoiceBank(bank, turn.speaker, turn.text, {
      mood: turn.mood ?? 'neutral'
    });
    const startSec = cursorSec;
    const endSec = startSec + utterance.durationSec;
    rendered.push({ utterance, pan, startSec, endSec });
    cursorSec = endSec + (turn.pauseAfterSec ?? 0.34);
  }

  const totalSamples = Math.max(1, Math.ceil((cursorSec + 0.14) * sr));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  for (const item of rendered) {
    const offset = Math.round(item.startSec * sr);
    const angle = ((Math.max(-1, Math.min(1, item.pan)) + 1) * Math.PI) / 4;
    const gL = Math.cos(angle);
    const gR = Math.sin(angle);
    const src = item.utterance.samples;
    for (let i = 0; i < src.length && offset + i < totalSamples; i++) {
      const s = src[i]!;
      left[offset + i] = left[offset + i]! + s * gL;
      right[offset + i] = right[offset + i]! + s * gR;
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i]!);
    right[i] = Math.tanh(right[i]!);
  }
  applyEdgeFades(left, 64);
  applyEdgeFades(right, 64);

  const turnTimings: ConversationTurnTiming[] = rendered.map((item, index) => ({
    index,
    speaker: item.utterance.speaker,
    text: item.utterance.text,
    mood: item.utterance.mood,
    pan: item.pan,
    startSec: item.startSec,
    endSec: item.endSec,
    syllables: item.utterance.syllables.map(s => ({
      ...s,
      startSec: s.startSec + item.startSec,
      endSec: s.endSec + item.startSec
    }))
  }));

  return {
    sampleRate: sr,
    left,
    right,
    durationSec: totalSamples / sr,
    turns: turnTimings
  };
}

/** Encodes mono or stereo Float32 PCM into a standard 16-bit PCM WAV buffer. */
export function encodeWav(channels: readonly Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = channels.length;
  const frames = channels[0]?.length ?? 0;
  const bytesPerFrame = numChannels * 2;
  const dataBytes = frames * bytesPerFrame;
  const out = new Uint8Array(44 + dataBytes);
  const view = new DataView(out.buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) out[offset + i] = s.charCodeAt(i);
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerFrame, true);
  view.setUint16(32, bytesPerFrame, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let pos = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c]![i] ?? 0));
      view.setInt16(pos, Math.round(s * 32767), true);
      pos += 2;
    }
  }
  return out;
}

/** Decodes a standard uncompressed 16-bit (or 32-bit float) PCM WAV buffer into mono Float32 PCM. */
export function decodeWavMono(bytes: Uint8Array): { samples: Float32Array; sampleRate: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 44) throw new Error('WAV file too short');
  let offset = 12;
  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = animalVoiceRate;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.byteLength) {
    const id = String.fromCharCode(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!);
    const size = view.getUint32(offset + 4, true);
    if (id === 'fmt ') {
      audioFormat = view.getUint16(offset + 8, true);
      numChannels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (id === 'data') {
      dataOffset = offset + 8;
      dataSize = Math.min(size, bytes.byteLength - dataOffset);
      break;
    }
    offset += 8 + size + (size & 1);
  }

  if (dataOffset < 0) throw new Error('WAV missing data chunk');
  const bytesPerSample = bitsPerSample / 8;
  const frameSize = bytesPerSample * numChannels;
  const frames = Math.floor(dataSize / frameSize);
  const mono = new Float32Array(frames);

  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let c = 0; c < numChannels; c++) {
      const p = dataOffset + i * frameSize + c * bytesPerSample;
      if (audioFormat === 3 && bitsPerSample === 32) {
        sum += view.getFloat32(p, true);
      } else if (bitsPerSample === 16) {
        sum += view.getInt16(p, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = bytes[p]!;
        const b1 = bytes[p + 1]!;
        const b2 = bytes[p + 2]!;
        let v = (b2 << 16) | (b1 << 8) | b0;
        if (v & 0x800000) v |= ~0xffffff;
        sum += v / 8388608;
      } else {
        throw new Error(`Unsupported WAV format (${audioFormat}, ${bitsPerSample}-bit)`);
      }
    }
    mono[i] = sum / numChannels;
  }

  return { samples: mono, sampleRate };
}
