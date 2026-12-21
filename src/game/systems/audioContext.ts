/**
 * Minimal browser Web Audio context & iOS playback session helper.
 * Kept dependency-free so StartScreen & MenuScene can prime/unlock audio without pulling in Year-1's SoundBank.
 */
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

type NavigatorWithAudioSession = Navigator & { audioSession?: { type: string } };

let playbackSessionUnlocked = false;
let waitingContext: AudioContext | null = null;

/**
 * Switches iOS Safari into the "playback" audio session so Web Audio and voice narration
 * remain audible even when the iPhone hardware Ring/Silent switch is on.
 */
export function enablePlaybackSession(): void {
  if (typeof navigator !== 'undefined') {
    const session = (navigator as NavigatorWithAudioSession).audioSession;
    if (session && session.type !== 'playback') {
      try {
        session.type = 'playback';
      } catch {
        /* Unsupported value or read-only. */
      }
    }
  }
  if (playbackSessionUnlocked || typeof Audio === 'undefined') return;
  playbackSessionUnlocked = true;
  try {
    const probe = new Audio(SILENT_WAV_DATA_URI);
    probe.setAttribute('playsinline', '');
    probe.volume = 0.01;
    const playPromise = probe.play();
    if (playPromise) {
      void playPromise.catch(() => {
        playbackSessionUnlocked = false;
      });
    }
  } catch {
    playbackSessionUnlocked = false;
  }
}

export function primeAudioContext(ctx: AudioContext): void {
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    /* Ignore if context cannot prime yet. */
  }
  if (ctx.state !== 'running') {
    void ctx.resume().catch(() => {});
  }
}

function openAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  try {
    return AudioCtor ? new AudioCtor() : null;
  } catch {
    return null;
  }
}

/** Opening the sound device holds a phone up for a moment. Done ahead of the tap, only the start itself is left for it. */
export function prepareAudioContext(): void {
  waitingContext ??= openAudioContext();
}

/** Only a tap may start sound. */
export function startAudioContext(): AudioContext | null {
  enablePlaybackSession();
  const ctx = waitingContext ?? openAudioContext();
  waitingContext = null;
  if (ctx) primeAudioContext(ctx);
  return ctx;
}
