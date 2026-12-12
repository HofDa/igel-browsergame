import { narrationFile, narrationSample } from './NarrationLines';

export type NarrationMode = 'text' | 'voice' | 'both';
const key = 'igel.narration';
const narratorKey = 'igel.narrator';
let mode: NarrationMode = 'text';
let narrator: 'thorsten' | 'kerstin' = 'thorsten';
try {
  const saved = localStorage.getItem(key);
  if (saved === 'voice' || saved === 'both') mode = saved;
  if (localStorage.getItem(narratorKey) === 'kerstin') narrator = 'kerstin';
} catch { /* Settings also work without storage. */ }

export function narrationPicker(getPlayer: () => Narration) {
  const controls = document.createElement('div');
  controls.className = 'narration-controls';
  const label = document.createElement('label');
  label.className = 'narration-picker';
  label.textContent = 'Erzählung';
  const select = document.createElement('select');
  select.append(new Option('Text', 'text'), new Option('Sprache', 'voice'), new Option('Sprache + Text', 'both'));
  select.value = mode;
  label.append(select);

  const row = document.createElement('div');
  row.className = 'narrator-row';
  row.hidden = mode === 'text';
  const voiceLabel = document.createElement('label');
  voiceLabel.textContent = 'Stimme';
  const voice = document.createElement('select');
  voice.append(new Option('Thorsten', 'thorsten'), new Option('Kerstin', 'kerstin'));
  voice.value = narrator;
  voiceLabel.append(voice);
  const sample = document.createElement('button');
  sample.type = 'button';
  sample.textContent = 'Hörprobe';
  const message = document.createElement('small');
  message.setAttribute('role', 'status');
  let playing: { player: Narration } | undefined;
  const stop = () => {
    playing?.player.stop();
    playing = undefined;
    sample.textContent = 'Hörprobe';
    message.textContent = '';
  };
  sample.onclick = async () => {
    if (playing) return stop();
    const player = getPlayer();
    if (!player.enabled) {
      message.textContent = 'Ton in der Pause einschalten.';
      return;
    }
    const attempt = playing = { player };
    sample.textContent = 'Stopp';
    message.textContent = '';
    const done = await player.read(narrationSample);
    if (playing !== attempt) return;
    playing = undefined;
    sample.textContent = 'Hörprobe';
    if (!done) message.textContent = 'Hörprobe gerade nicht verfügbar.';
  };
  voice.onchange = () => {
    stop();
    narrator = voice.value === 'kerstin' ? 'kerstin' : 'thorsten';
    try { localStorage.setItem(narratorKey, narrator); } catch { /* Session only. */ }
  };
  select.onchange = () => {
    stop();
    mode = select.value as NarrationMode;
    row.hidden = mode === 'text';
    try { localStorage.setItem(key, mode); } catch { /* Session only. */ }
  };
  row.append(voiceLabel, sample, message);
  controls.append(label, row);
  return controls;
}

/** Play one scene at a time. The cast and narrator are already mixed into each clip. */
export class Narration {
  private request?: AbortController;
  private source?: AudioBufferSourceNode;
  private element?: HTMLAudioElement;
  private caption?: HTMLElement;

  constructor(private readonly output: () => GainNode | undefined) {}

  get enabled() {
    return mode !== 'text' && !!this.output();
  }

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
          if (!signal.aborted) caption?.classList.toggle('voiced', mode === 'voice');
        }).catch(() => cleanup(false));
      } else {
        caption?.classList.toggle('voiced', mode === 'voice');
      }
    });
  }

  async read(lines: string | string[], caption?: HTMLElement): Promise<boolean> {
    this.stop();
    const bus = this.output();
    if (mode === 'text' || !bus) return false;
    // Kick AudioContext synchronously while still inside any user gesture (critical on iOS Safari).
    if (bus.context.state !== 'running') {
      void (bus.context as AudioContext).resume?.().catch(() => {});
    }
    const directory = narrator === 'kerstin' ? './voice/de/kerstin/' : './voice/de/';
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
