import { lineFile, narrationFile, narratorSpeaks } from './NarrationLines';
import { ANIMAL_VOICES, type AnimalVoiceId, type VoiceMood } from './AnimalVoices';
import { getNarrationMode, getNarratorVoice, narrationPicker, type NarrationMode } from './narrationPrefs';
import { toBuffer } from './SoundBank';
import { ask } from '../workers/helper';
import { converse, speak } from '../workers/tasks';

export { getNarrationMode, narrationPicker, type NarrationMode };

/** The recording of one comic scene line, or none in text/animal mode. Captions and editor dialogues (no `who`) stay text. */
export function lineRecording(line: { text: string; who?: string; kind?: string }): string | undefined {
  const mode = getNarrationMode();
  if (mode === 'text' || mode === 'animal' || line.who === undefined || line.kind === 'caption') return undefined;
  const folder = getNarratorVoice() === 'kerstin' && narratorSpeaks(line.who) ? './voice/de/kerstin/' : './voice/de/';
  return folder + lineFile(line.who, line.text);
}

/** Play one scene at a time. The cast and narrator are already mixed into each clip. */
export class Narration {
  private request?: AbortController;
  private source?: AudioBufferSourceNode;
  private element?: HTMLAudioElement;
  private caption?: HTMLElement;

  constructor(private readonly output: () => GainNode | undefined) {}

  get enabled() {
    return getNarrationMode() !== 'text' && !!this.output();
  }

  /** A recording is loading or playing. */
  get reading() { return !!this.request; }

  stop() {
    this.request?.abort();
    this.request = undefined;
    try { this.source?.stop(); } catch { /* Already stopped. */ }
    this.source = undefined;
    if (this.element) {
      this.element.pause();
      this.element.removeAttribute('src');
      this.element.load();
      this.element = undefined;
    }
    this.caption?.classList.remove('voiced');
    this.caption = undefined;
  }

  private playViaElement(url: string, volume: number, signal: AbortSignal, caption?: HTMLElement): Promise<boolean> {
    if (typeof Audio === 'undefined' || signal.aborted) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      const audio = this.element = new Audio(url);
      audio.setAttribute('playsinline', '');
      audio.volume = Math.max(0, Math.min(1, volume));
      const cleanup = (ok: boolean) => {
        signal.removeEventListener('abort', onAbort);
        audio.onended = null;
        audio.onerror = null;
        if (this.element === audio) this.element = undefined;
        resolve(ok);
      };
      const onAbort = () => {
        audio.pause();
        cleanup(false);
      };
      signal.addEventListener('abort', onAbort, { once: true });
      audio.onended = () => cleanup(!signal.aborted);
      audio.onerror = () => cleanup(false);
      const started = audio.play();
      if (started) {
        started.then(() => {
          if (!signal.aborted) caption?.classList.toggle('voiced', getNarrationMode() === 'voice');
        }).catch(() => cleanup(false));
      } else {
        caption?.classList.toggle('voiced', getNarrationMode() === 'voice');
      }
    });
  }

  /** Synthesizes and plays a procedural species voice (Tierisch / Animalese) via Web Audio. */
  async playAnimal(speaker: AnimalVoiceId, text: string, mood: VoiceMood = 'neutral'): Promise<boolean> {
    this.stop();
    const bus = this.output();
    if (!bus || !text.trim()) return false;
    const voiceId: AnimalVoiceId = speaker in ANIMAL_VOICES ? speaker : 'hedgehog';
    if (bus.context.state !== 'running') {
      void (bus.context as AudioContext).resume?.().catch(() => {});
    }
    const controller = this.request = new AbortController();
    const { signal } = controller;
    try {
      // Keep procedural utterances crisp and lively (~1–2.8 s) even for long comic paragraphs.
      const clipped = text.length > 92 ? text.slice(0, 92) : text;
      const voice = await ask('utterance', voiceId, clipped, mood) ?? speak(voiceId, clipped, mood);
      if (signal.aborted || !voice.channels[0]?.length) return false;
      if (bus.context.state !== 'running') {
        await (bus.context as AudioContext).resume?.().catch(() => {});
      }
      if (signal.aborted) return false;
      const source = this.source = bus.context.createBufferSource();
      const gain = bus.context.createGain();
      gain.gain.value = 0.82;
      source.buffer = toBuffer(bus.context, voice);
      source.connect(gain);
      gain.connect(bus);
      const ended = new Promise<void>(resolve => { source.onended = () => resolve(); });
      source.start();
      await ended;
      source.disconnect();
      gain.disconnect();
      return !signal.aborted;
    } catch {
      return false;
    } finally {
      if (this.request === controller) {
        this.request = undefined;
        this.source = undefined;
      }
    }
  }

  /** Synthesizes and plays a multi-speaker stereo Animalese exchange (used on story cards in Tierisch mode). */
  async playAnimalConversation(turns: readonly { speaker: AnimalVoiceId; text: string; mood?: VoiceMood }[]): Promise<boolean> {
    this.stop();
    const bus = this.output();
    const valid = turns
      .filter(t => t.text.trim())
      .slice(0, 3)
      .map(t => ({
        speaker: (t.speaker in ANIMAL_VOICES ? t.speaker : 'hedgehog') as AnimalVoiceId,
        text: t.text.length > 64 ? t.text.slice(0, 64) : t.text,
        mood: t.mood ?? 'neutral'
      }));
    if (!bus || !valid.length) return false;
    if (bus.context.state !== 'running') {
      void (bus.context as AudioContext).resume?.().catch(() => {});
    }
    const controller = this.request = new AbortController();
    const { signal } = controller;
    try {
      const voices = await ask('conversation', valid) ?? converse(valid);
      if (signal.aborted || !voices.channels[0]?.length) return false;
      if (bus.context.state !== 'running') {
        await (bus.context as AudioContext).resume?.().catch(() => {});
      }
      if (signal.aborted) return false;
      const source = this.source = bus.context.createBufferSource();
      const gain = bus.context.createGain();
      gain.gain.value = 0.82;
      source.buffer = toBuffer(bus.context, voices);
      source.connect(gain);
      gain.connect(bus);
      const ended = new Promise<void>(resolve => { source.onended = () => resolve(); });
      source.start();
      await ended;
      source.disconnect();
      gain.disconnect();
      return !signal.aborted;
    } catch {
      return false;
    } finally {
      if (this.request === controller) {
        this.request = undefined;
        this.source = undefined;
      }
    }
  }

  async read(lines: string | string[], caption?: HTMLElement): Promise<boolean> {
    this.stop();
    const bus = this.output();
    const mode = getNarrationMode();
    if (mode === 'text' || !bus) return false;
    if (mode === 'animal') {
      const first = typeof lines === 'string' ? lines : lines[0] ?? '';
      return this.playAnimal('hedgehog', first, 'warm');
    }
    // Kick AudioContext synchronously while still inside any user gesture (critical on iOS Safari).
    if (bus.context.state !== 'running') {
      void (bus.context as AudioContext).resume?.().catch(() => {});
    }
    const directory = getNarratorVoice() === 'kerstin' ? './voice/de/kerstin/' : './voice/de/';
    const urls = (typeof lines === 'string' ? [lines] : lines).map(line => directory + narrationFile(line));
    const controller = this.request = new AbortController();
    const { signal } = controller;
    this.caption = caption;
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const entries = await Promise.all(urls.map(async url => {
        const response = await fetch(url, { signal });
        if (!response.ok) throw Error('Missing recording');
        const bytes = await response.arrayBuffer();
        let buffer: AudioBuffer | null = null;
        try {
          buffer = await bus.context.decodeAudioData(bytes.slice(0));
        } catch {
          buffer = null;
        }
        return { url, buffer };
      }));
      window.clearTimeout(timeout);
      if (bus.context.state !== 'running') {
        await (bus.context as AudioContext).resume?.().catch(() => {});
      }
      for (const { url, buffer } of entries) {
        if (signal.aborted) return false;
        if (buffer && bus.context.state === 'running') {
          const source = this.source = bus.context.createBufferSource();
          source.buffer = buffer;
          source.connect(bus);
          const ended = new Promise<void>(resolve => { source.onended = () => resolve(); });
          source.start();
          // Keep the text until playback really starts. An unavailable clip never hides the story.
          caption?.classList.toggle('voiced', mode === 'voice');
          await ended;
          source.disconnect();
        } else {
          // Fallback to native HTMLAudioElement when Web Audio decode fails or iOS keeps AudioContext suspended.
          const ok = await this.playViaElement(url, bus.gain.value, signal, caption);
          if (!ok) throw Error('Audio paused');
        }
      }
      return !signal.aborted;
    } catch {
      controller.abort();
      return false;
    } finally {
      window.clearTimeout(timeout);
      if (this.request === controller) {
        this.request = undefined;
        this.source = undefined;
        this.element = undefined;
        if (signal.aborted) caption?.classList.remove('voiced');
      }
    }
  }
}
