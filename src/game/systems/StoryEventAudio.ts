import type { NightPhase } from './TimeSystem';
import { Narration } from './Narration';
import { Soundscape } from './Soundscape';
import type { ForageSound } from './NatureSounds';
import type { WorldPoint } from '../config/worldData';
import { distanceAttenuation } from './AcousticMath';
import { soundBuffer } from './SoundBank';
import type { MicroSoundEvent } from './WildlifeMicroEvents';
import type { StorySoundEvent } from './WildlifeStoryEvents';

type AnySpatialSoundEvent = StorySoundEvent | MicroSoundEvent;

/**
 * Spatial procedural Web Audio engine shared by Wildlife Story Events and Wildlife Micro Events.
 * Synthesizes all nocturnal wildlife cues (story + micro events) with distance-based attenuation
 * and left/right stereo panning relative to the hedgehog.
 *
 * Gracefully no-ops in headless test environments or when muted / locked by browser autoplay policy.
 */
// Minimal 1-sample silent PCM WAV data URI used once on user gesture to move iOS Safari
// out of the muted-by-ringer-switch "ambient" audio session on iOS versions without navigator.audioSession.
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

type NavigatorWithAudioSession = Navigator & { audioSession?: { type: string } };
const UNLOCK_EVENTS = ['touchstart', 'pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

export class StoryEventAudio {
  private static playbackSessionUnlocked = false;
  private static waiting: AudioContext | null = null;
  private context: AudioContext | null = null;
  private readonly lastPlayedAt = new Map<string, number>();
  private activeVoiceCount = 0;
  private readonly maxSimultaneousVoices = 6;
  private muted = false;

  private mix?: Soundscape;
  readonly narration = new Narration(() => !this.muted && this.level ? this.mix?.master : undefined);
  private level = 70;
  private previousLevel = 70;
  private readonly visibility = () => {
    if (document.hidden) void this.context?.suspend().catch(() => {});
    else this.unlock();
  };

  /**
   * Switches iOS Safari into the "playback" audio session so Web Audio and voice narration
   * remain audible even when the iPhone hardware Ring/Silent switch is on.
   */
  static enablePlaybackSession(): void {
    if (typeof navigator !== 'undefined') {
      const session = (navigator as NavigatorWithAudioSession).audioSession;
      if (session && session.type !== 'playback') {
        try { session.type = 'playback'; } catch { /* Unsupported value or read-only. */ }
      }
    }
    if (StoryEventAudio.playbackSessionUnlocked || typeof Audio === 'undefined') return;
    StoryEventAudio.playbackSessionUnlocked = true;
    try {
      const probe = new Audio(SILENT_WAV_DATA_URI);
      probe.setAttribute('playsinline', '');
      probe.volume = 0.01;
      const playPromise = probe.play();
      if (playPromise) {
        void playPromise.catch(() => {
          StoryEventAudio.playbackSessionUnlocked = false;
        });
      }
    } catch {
      StoryEventAudio.playbackSessionUnlocked = false;
    }
  }

  private static primeContext(ctx: AudioContext): void {
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch { /* Ignore if context cannot prime yet. */ }
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {});
    }
  }

  private static openContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    try { return AudioCtor ? new AudioCtor() : null; } catch { return null; }
  }

  /** Opening the sound device holds a phone up for a moment. Done ahead of the tap, only the start itself is left for it. */
  static prepareContext(): void {
    StoryEventAudio.waiting ??= StoryEventAudio.openContext();
  }

  /** Only a tap may start sound. */
  static startContext(): AudioContext | null {
    StoryEventAudio.enablePlaybackSession();
    const ctx = StoryEventAudio.waiting ?? StoryEventAudio.openContext();
    StoryEventAudio.waiting = null;
    if (ctx) StoryEventAudio.primeContext(ctx);
    return ctx;
  }

  private readonly unlock = () => {
    if (this.muted || typeof window === 'undefined') return;
    StoryEventAudio.enablePlaybackSession();
    if (!this.context) this.context = StoryEventAudio.startContext();
    else if (this.context.state !== 'running') StoryEventAudio.primeContext(this.context);
    const ctx = this.context;
    if (ctx && !this.mix) {
      this.mix = new Soundscape(ctx, kind => soundBuffer(ctx, kind), this.ambient);
      this.mix.master.gain.value = this.level / 100;
    }
  };

  constructor(context?: AudioContext | null, private readonly ambient = true) {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem('igel.volume');
      if (saved !== null && Number.isFinite(+saved)) this.level = Math.max(0, Math.min(100, +saved));
    } catch { /* Storage is optional. */ }
    if (context) {
      this.context = context;
      this.unlock();
    }
    for (const ev of UNLOCK_EVENTS) {
      window.addEventListener(ev, this.unlock, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', this.visibility);
  }

  get volume() { return this.level; }
  get dialogueVolume() { return this.muted ? 0 : this.level / 100; }

  setVolume(value: number) {
    if (!Number.isFinite(value)) return;
    if (this.level) this.previousLevel = this.level;
    this.level = Math.min(100, Math.max(0, Math.round(value)));
    try { localStorage.setItem('igel.volume', String(this.level)); } catch { /* Session only. */ }
    this.applyVolume();
  }

  toggleVolume() { this.setVolume(this.level ? 0 : this.previousLevel); }

  private applyVolume() {
    if (this.muted || !this.level) this.narration.stop();
    if (this.mix && this.context) {
      this.mix.master.gain.setTargetAtTime(this.muted ? 0 : this.level / 100, this.context.currentTime, .015);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolume();
  }

  forage(kind: ForageSound) {
    if (!this.muted) this.mix?.play(kind, .19);
  }

  update(p: WorldPoint, speed: number, rain: boolean, phase?: NightPhase) {
    if (!this.muted && this.context?.state === 'running') this.mix?.update(p, speed, rain, phase);
  }

  chapter() { this.mix?.music([196, 294, 370, 247]); }

  modal(type: string) {
    this.mix?.change(type === 'winter' || type === 'spring' ? 'nest' : 'quiet');
    if (type === 'night_transition' || type === 'story') this.chapter();
  }

  winterEnd(success: boolean) { this.mix?.change(success ? 'spring' : 'quiet'); }
  resume() { this.mix?.change('outside'); }
  owl(p: WorldPoint) { this.mix?.owl(p); }
  car(pan: number, volume = .22) { if (!this.muted) this.mix?.car(pan, volume); }
  branch() { this.mix?.play('branch', .19, -.32); }
  splash() { if (!this.muted) { this.mix?.play('frog', .18); this.mix?.play('ripple', .17, .12, .08); } }

  public encounter(kind: 'intro' | 'alert' | 'clear'): void {
    if (kind === 'clear') this.mix?.music([294, 370, 494], .19);
    else if (kind === 'intro') this.mix?.music([196, 147, 98], .25);
    else this.mix?.music([220, 196], .12, .09);
  }

  public playEvents(events: readonly AnySpatialSoundEvent[], listener: WorldPoint): void {
    const ctx = this.context;
    if (this.muted || !this.mix || !ctx || ctx.state !== 'running' || events.length === 0) return;

    const now = ctx.currentTime;
    for (const ev of events) {
      if (this.activeVoiceCount >= this.maxSimultaneousVoices) break;
      const dist = Math.hypot(ev.x - listener.x, ev.y - listener.y);
      const atten = distanceAttenuation(dist, ev.range, 1.45);
      const volume = Math.min(1, ev.intensity * atten) * 0.28;
      if (volume < 0.008) continue;

      const throttleKey = ('throttleKey' in ev && ev.throttleKey) ? ev.throttleKey : ev.kind;
      const last = this.lastPlayedAt.get(throttleKey) ?? -10;
      if (now - last < 0.16) continue;
      this.lastPlayedAt.set(throttleKey, now);

      const source = ctx.createBufferSource();
      source.buffer = soundBuffer(ctx, ev.kind);
      // Distinct acoustic variants prevent repetitive identical samples!
      const variantShift =
        'variant' in ev && typeof ev.variant === 'number'
          ? (ev.variant % 3 - 1) * 0.075
          : 0;
      source.playbackRate.value = Math.max(0.75, Math.min(1.28, 0.96 + variantShift + Math.random() * 0.08));

      const gain = ctx.createGain();
      gain.gain.value = volume;
      source.connect(gain);

      const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (pan) {
        const dx = ev.x - listener.x;
        pan.pan.value = Math.max(-0.85, Math.min(0.85, dx / Math.max(90, ev.range * 0.55)));
        gain.connect(pan);
        pan.connect(this.mix.master);
      } else {
        gain.connect(this.mix.master);
      }

      this.activeVoiceCount += 1;
      source.onended = () => {
        this.activeVoiceCount = Math.max(0, this.activeVoiceCount - 1);
        source.disconnect();
        gain.disconnect();
        pan?.disconnect();
      };
      source.start();
    }
  }

  public destroy(): void {
    this.narration.stop();
    if (typeof window !== 'undefined') {
      for (const ev of UNLOCK_EVENTS) {
        window.removeEventListener(ev, this.unlock, true);
      }
    }
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.visibility);
    this.mix = undefined;
    if (this.context) {
      void this.context.close().catch(() => {});
      this.context = null;
    }
  }
}
