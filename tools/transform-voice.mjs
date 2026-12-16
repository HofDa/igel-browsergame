#!/usr/bin/env node
/**
 * Batch-transform a recorded WAV voice clip into any (or all) animal voices.
 *
 * Usage:
 *   node tools/transform-voice.mjs <input.wav> <species|all|conversations|clean> [outDir] [mood]
 *
 * Examples:
 *   node tools/transform-voice.mjs my-voice.wav wood_mouse
 *   node tools/transform-voice.mjs my-voice.wav all exports/my-animal-voices
 *   node tools/transform-voice.mjs my-voice.wav conversations exports/my-animal-voices
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { createServer } from 'vite';

const [inputPath, target = 'all', outDir = 'exports/transformed-voices', mood = 'neutral'] = process.argv.slice(2);

if (!inputPath || inputPath === '--help' || inputPath === '-h') {
  console.log('Usage: node tools/transform-voice.mjs <input.wav> <species|all|conversations|clean> [outDir] [mood]');
  process.exit(inputPath ? 0 : 1);
}

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent'
});

try {
  const { ANIMAL_VOICE_IDS, SAMPLE_CONVERSATIONS, animalVoiceRate } = await server.ssrLoadModule('/src/game/systems/AnimalVoices.ts');
  const {
    buildVoiceBank,
    decodeWavMono,
    encodeWav,
    prepareVoiceRecording,
    renderConversationFromVoiceBank,
    transformVoiceToAnimal
  } = await server.ssrLoadModule('/src/game/systems/VoiceTransformer.ts');

  const rawBytes = new Uint8Array(readFileSync(inputPath));
  const { samples, sampleRate } = decodeWavMono(rawBytes);
  const stem = basename(inputPath, extname(inputPath));
  mkdirSync(outDir, { recursive: true });

  if (target === 'clean') {
    const outPath = join(outDir, `${stem}-clean.wav`);
    writeFileSync(outPath, encodeWav([prepareVoiceRecording(samples, sampleRate)], animalVoiceRate));
    console.log(`Wrote ${outPath}`);
  } else if (target === 'conversations') {
    const bank = buildVoiceBank(samples, sampleRate);
    console.log(`Built voice bank: ${bank.syllables.length} syllables from ${inputPath}`);
    for (const conv of SAMPLE_CONVERSATIONS) {
      const mix = renderConversationFromVoiceBank(bank, conv.turns);
      const outPath = join(outDir, `${stem}-${conv.id}.wav`);
      writeFileSync(outPath, encodeWav([mix.left, mix.right], mix.sampleRate));
      console.log(`Wrote ${outPath} (${mix.durationSec.toFixed(2)} s)`);
    }
  } else {
    const speciesList = target === 'all' ? ANIMAL_VOICE_IDS : [target];
    for (const species of speciesList) {
      if (!ANIMAL_VOICE_IDS.includes(species)) {
        console.error(`Unknown species "${species}". Available: ${ANIMAL_VOICE_IDS.join(', ')}`);
        process.exit(1);
      }
      const result = transformVoiceToAnimal(samples, sampleRate, species, { mood });
      const outPath = join(outDir, `${stem}-${species}.wav`);
      writeFileSync(outPath, encodeWav([result.samples], result.sampleRate));
      console.log(`Wrote ${outPath} (${result.durationSec.toFixed(2)} s)`);
    }
  }
} finally {
  await server.close();
}
