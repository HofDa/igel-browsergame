// Render matched dry and animal versions with identical turn gaps across engines.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom' });
try {
  const { decodeWavMono, encodeWav, transformPreparedVoice, prepareVoiceRecording } =
    await server.ssrLoadModule('/src/game/systems/VoiceTransformer.ts');
  const { animalVoiceRate: rate } = await server.ssrLoadModule('/src/game/systems/AnimalVoices.ts');
  const root = 'exports/voice-audition';
  const gaps = [0.22, 0.16, 0.36, 0.1];
  for (const engine of process.argv.slice(2)) {
    const dry = [], cast = [];
    for (const [i, gap] of gaps.entries()) {
      const { samples, sampleRate } = decodeWavMono(readFileSync(`${root}/${engine}-${i}.wav`));
      const clean = prepareVoiceRecording(samples, sampleRate);
      if (clean.length < rate * 0.45 || !clean.some(v => Math.abs(v) > 0.05)) throw Error(`Check ${engine} line ${i}`);
      const pause = new Float32Array(Math.round(rate * gap));
      dry.push(clean, pause);
      const animal = transformPreparedVoice(clean, i % 2 ? 'wood_mouse' : 'hedgehog', {
        strength: i % 2 ? 0.62 : 0.8
      });
      cast.push(animal.samples, pause);
    }
    for (const [version, clips] of [['dry', dry], ['animals', cast]]) {
      const mix = new Float32Array(clips.reduce((n, clip) => n + clip.length, 0));
      let cursor = 0;
      for (const clip of clips) {
        mix.set(clip, cursor);
        cursor += clip.length;
      }
      const path = `${root}/${engine}-${version}.wav`;
      writeFileSync(path, encodeWav([mix], rate));
      console.log(path, (mix.length / rate).toFixed(2), 'seconds');
    }
  }
} finally {
  await server.close();
}
