import type { NightPhase } from './TimeSystem';
import { Narration } from './Narration';
import { Soundscape } from './Soundscape';
import type { ForageSound } from './NatureSounds';
import type { WorldPoint } from '../config/worldData';
import { distanceAttenuation } from './AcousticMath';
import type { MicroSoundEvent, MicroSoundKind } from './WildlifeMicroEvents';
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
  private context: AudioContext | null = null;
  private readonly buffers = new Map<MicroSoundKind, AudioBuffer>();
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

  static startContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    StoryEventAudio.enablePlaybackSession();
    const AudioCtor = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      const ctx = new AudioCtor();
      StoryEventAudio.primeContext(ctx);
      return ctx;
    } catch { return null; }
  }

  private readonly unlock = () => {
    if (this.muted || typeof window === 'undefined') return;
    StoryEventAudio.enablePlaybackSession();
    if (!this.context) this.context = StoryEventAudio.startContext();
    else if (this.context.state !== 'running') StoryEventAudio.primeContext(this.context);
    const ctx = this.context;
    if (ctx && !this.mix) {
      this.mix = new Soundscape(ctx, kind => this.buffer(ctx, kind), this.ambient);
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

  private buffer(ctx: AudioContext, kind: MicroSoundKind) {
    let buffer = this.buffers.get(kind);
    if (!buffer) {
      buffer = this.synthesizeBuffer(ctx, kind);
      this.buffers.set(kind, buffer);
    }
    return buffer;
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
      source.buffer = this.buffer(ctx, ev.kind);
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
    this.buffers.clear();
    if (this.context) {
      void this.context.close().catch(() => {});
      this.context = null;
    }
  }

  private synthesizeBuffer(ctx: AudioContext, kind: MicroSoundKind): AudioBuffer {
    const sampleRate = 16000;
    const durationMap: Record<MicroSoundKind, number> = {
      hedge_rustle: 0.42,
      marten_steps: 0.22,
      hen_soft_cluck: 0.28,
      hen_alarm_cackle: 0.46,
      hen_wing_flap: 0.34,
      dog_wake: 0.38,
      dog_single_bark: 0.24,
      dog_chase_bark: 0.42,
      egg_crack: 0.32,
      marten_escape_rustle: 0.48,
      ambience_fade: 0.55,
      mouse_squeak: 0.18,
      apple_thud: 0.24,
      hen_scratch: 0.26,
      beetle_scurry: 0.18,
      worm_burrow: 0.22,
      dog_whimper: 0.34,
      dog_sniff: 0.24,
      moth_flutter: 0.28,
      marten_climb: 0.36,
      cricket_chirp: 0.36,
      wind_gust: 0.65,
      garden_door_shut: 0.24,
      human_call_dog: 0.42,
      tawny_owl_call: 0.64,
      fox_distant_bark: 0.34,
      hedgehog_snort: 0.24,
      mouse_gnaw: 0.26,
      leaf_rustle_distant: 0.38,
      toad_call: 0.36,
      coop_muffled_cluck: 0.32,
      distant_dog_bark: 0.26,
      cat_hiss_distant: 0.42,
      dawn_birdsong: 0.56,
      snail_retract: 0.2,
      fly_buzz: 0.3,
      earwig_rustle: 0.18,
      woodlouse_curl: 0.16,
      blackbird_alarm: 0.5,
      bird_flush: 0.32,
      sparrow_chirp: 0.3,
      bird_splash: 0.36,
      rain_patter: 0.9,
      thunder: 1.8,
      water_pour: 0.8,
      lamp_click: 0.08,
      fox_pounce: 0.3,
      branch_snap: 0.38,
      seed_pop: 0.1,
      bicycle_roll: 0.85,
      bombardier_pop: 0.16
    };
    const duration = durationMap[kind] ?? 0.3;
    const length = Math.ceil(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const samples = buffer.getChannelData(0);

    let seed = (kind.length * 7919 + 1337) >>> 0;
    let low = 0;
    let mid = 0;
    let phase = 0;
    let phase2 = 0;

    const env = (t: number, start: number, attack: number, decay: number): number =>
      t < start
        ? 0
        : Math.min(1, (t - start) / Math.max(0.002, attack)) * Math.exp(-(t - start) / decay);

    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 0x80000000 - 1;
      const t = i / sampleRate;
      low += (noise - low) * 0.14;
      mid += (noise - mid) * 0.35;
      const high = noise - mid;

      let s = 0;
      switch (kind) {
        case 'hedge_rustle': {
          const e = env(t, 0, 0.04, 0.09) + 0.75 * env(t, 0.14, 0.03, 0.11);
          s = high * e * 0.65;
          break;
        }
        case 'marten_steps': {
          const e = env(t, 0, 0.005, 0.025) + 0.8 * env(t, 0.09, 0.005, 0.024);
          s = (low * 0.7 + high * 0.4) * e * 0.55;
          break;
        }
        case 'hen_soft_cluck': {
          const e = env(t, 0, 0.015, 0.055) + 0.7 * env(t, 0.12, 0.015, 0.05);
          const freq = 390 + 90 * Math.sin(t * 28);
          phase += (2 * Math.PI * freq) / sampleRate;
          s = (0.65 * Math.sin(phase) + 0.25 * Math.sin(phase * 2.1)) * e * 0.5;
          break;
        }
        case 'hen_alarm_cackle': {
          const e =
            env(t, 0, 0.008, 0.055) +
            0.95 * env(t, 0.11, 0.008, 0.055) +
            0.9 * env(t, 0.23, 0.008, 0.075);
          const freq = 640 + 260 * Math.sin(t * 58) - t * 180;
          phase += (2 * Math.PI * Math.max(280, freq)) / sampleRate;
          phase2 += (2 * Math.PI * Math.max(540, freq * 1.92)) / sampleRate;
          s = (0.58 * Math.sin(phase) + 0.32 * Math.sin(phase2) + high * 0.2) * e * 0.78;
          break;
        }
        case 'hen_wing_flap': {
          const e =
            env(t, 0, 0.012, 0.035) +
            0.9 * env(t, 0.085, 0.012, 0.035) +
            0.8 * env(t, 0.175, 0.012, 0.045);
          s = (low * 1.15 + (mid - low) * 0.5) * e * 0.8;
          break;
        }
        case 'dog_wake': {
          const e = env(t, 0, 0.04, 0.14);
          phase += (2 * Math.PI * (115 + 25 * Math.sin(t * 14))) / sampleRate;
          s = (0.45 * Math.sin(phase) + low * 0.75) * e * 0.65;
          break;
        }
        case 'dog_single_bark': {
          const e = env(t, 0, 0.008, 0.055);
          const freq = 185 + 95 * Math.exp(-t / 0.055);
          phase += (2 * Math.PI * freq) / sampleRate;
          s = (0.52 * Math.sin(phase) + 0.22 * Math.sin(phase * 2.15) + low * 0.68) * e * 0.9;
          break;
        }
        case 'dog_chase_bark': {
          const e = env(t, 0, 0.007, 0.048) + 0.85 * env(t, 0.14, 0.007, 0.052) + 0.6 * env(t, 0.27, 0.007, 0.045);
          const freq = 175 + 105 * Math.exp(-((t % 0.14) / 0.05));
          phase += (2 * Math.PI * freq) / sampleRate;
          s = (0.54 * Math.sin(phase) + 0.22 * Math.sin(phase * 2.08) + low * 0.65) * e * 0.92;
          break;
        }
        case 'egg_crack': {
          // Sharp crisp brittle shell snap + wet yolk splat tail
          const snap = env(t, 0, 0.002, 0.018) + 0.65 * env(t, 0.025, 0.002, 0.015);
          const splat = env(t, 0.032, 0.008, 0.085);
          s = high * snap * 0.95 + low * splat * 0.72;
          break;
        }
        case 'marten_escape_rustle': {
          const e = env(t, 0, 0.015, 0.08) + 0.9 * env(t, 0.11, 0.015, 0.11) + 0.6 * env(t, 0.25, 0.02, 0.12);
          s = (high * 0.85 + mid * 0.45) * e * 0.75;
          break;
        }
        case 'ambience_fade': {
          const e = env(t, 0, 0.08, 0.22);
          s = (low * 0.55 + high * 0.2) * e * 0.38;
          break;
        }
        case 'mouse_squeak': {
          const e = env(t, 0, 0.008, 0.045) + 0.65 * env(t, 0.07, 0.008, 0.035);
          const freq = 2200 + 650 * Math.sin(t * 48);
          phase += (2 * Math.PI * freq) / sampleRate;
          s = Math.sin(phase) * e * 0.48;
          break;
        }
        case 'apple_thud': {
          const e = env(t, 0, 0.004, 0.065);
          const freq = 92 + 55 * Math.exp(-t / 0.035);
          phase += (2 * Math.PI * freq) / sampleRate;
          s = (0.72 * Math.sin(phase) + low * 0.85) * e * 0.9;
          break;
        }
        case 'hen_scratch': {
          const e = env(t, 0, 0.01, 0.045) + 0.8 * env(t, 0.09, 0.01, 0.045);
          s = (high * 0.75 + low * 0.35) * e * 0.62;
          break;
        }
        case 'beetle_scurry': {
          const e = env(t, 0, 0.006, 0.025) + 0.8 * env(t, 0.045, 0.006, 0.025) + 0.7 * env(t, 0.09, 0.006, 0.03);
          s = high * e * 0.44;
          break;
        }
        case 'worm_burrow': {
          const e = env(t, 0, 0.015, 0.08);
          s = (low * 0.65 + (mid - low) * 0.5) * e * 0.42;
          break;
        }
        case 'dog_whimper': {
          const e = env(t, 0, 0.04, 0.14);
          const freq = 340 + 70 * Math.sin(t * 16) - t * 140;
          phase += (2 * Math.PI * Math.max(180, freq)) / sampleRate;
          s = Math.sin(phase) * e * 0.38;
          break;
        }
        case 'dog_sniff': {
          const e = env(t, 0, 0.012, 0.042) + 0.85 * env(t, 0.095, 0.012, 0.045);
          s = (high * 0.5 + (mid - low) * 0.6) * e * 0.5;
          break;
        }
        case 'moth_flutter': {
          const e = env(t, 0, 0.02, 0.09) * (0.65 + 0.35 * Math.sin(t * 68));
          s = (mid - low) * e * 0.3;
          break;
        }
        case 'marten_climb': {
          const e = env(t, 0, 0.01, 0.05) + 0.85 * env(t, 0.09, 0.01, 0.055) + 0.75 * env(t, 0.19, 0.01, 0.065);
          s = (high * 0.65 + low * 0.55) * e * 0.68;
          break;
        }
        case 'cricket_chirp': {
          const pulse = env(t, 0, 0.005, 0.032) + env(t, 0.075, 0.005, 0.032) + env(t, 0.15, 0.005, 0.038);
          phase += (2 * Math.PI * 4150) / sampleRate;
          s = Math.sin(phase) * pulse * 0.36;
          break;
        }
        case 'wind_gust': {
          const e = env(t, 0, 0.16, 0.28);
          s = (low * 0.85 + (mid - low) * 0.45) * e * 0.52;
          break;
        }
        case 'garden_door_shut': {
          const clack = env(t, 0, 0.003, 0.022);
          const latch = env(t, 0.045, 0.004, 0.048);
          phase += (2 * Math.PI * 125) / sampleRate;
          s = (low * 0.95 + Math.sin(phase) * 0.45) * clack * 0.9 + high * latch * 0.45;
          break;
        }
        case 'human_call_dog': {
          // Warm two-note human whistle calling the dog back to the house
          const e1 = env(t, 0, 0.02, 0.12);
          const e2 = env(t, 0.16, 0.02, 0.15);
          const f = t < 0.16 ? 880 + t * 550 : 1180 - (t - 0.16) * 420;
          phase += (2 * Math.PI * Math.max(520, f)) / sampleRate;
          s = Math.sin(phase) * (e1 + e2) * 0.52;
          break;
        }
        case 'tawny_owl_call': {
          // Classic Strix aluco haunting hollow hoot
          const e = env(t, 0, 0.06, 0.24) + 0.65 * env(t, 0.32, 0.05, 0.18);
          const f = t < 0.32 ? 520 - t * 65 : 445 + 18 * Math.sin(t * 28);
          phase += (2 * Math.PI * f) / sampleRate;
          s = (0.78 * Math.sin(phase) + 0.14 * Math.sin(phase * 2)) * e * 0.58;
          break;
        }
        case 'fox_distant_bark': {
          const e = env(t, 0, 0.015, 0.09);
          const f = 560 - t * 240;
          phase += (2 * Math.PI * Math.max(240, f)) / sampleRate;
          s = (0.55 * Math.sin(phase) + (mid - low) * 0.55) * e * 0.62;
          break;
        }
        case 'hedgehog_snort': {
          const e = env(t, 0, 0.012, 0.065) + 0.6 * env(t, 0.095, 0.01, 0.05);
          s = (high * 0.5 + (mid - low) * 0.7) * e * 0.5;
          break;
        }
        case 'mouse_gnaw': {
          const e = env(t, 0, 0.004, 0.02) + env(t, 0.06, 0.004, 0.02) + env(t, 0.13, 0.004, 0.022);
          s = high * e * 0.45;
          break;
        }
        case 'leaf_rustle_distant': {
          const e = env(t, 0, 0.04, 0.12) + 0.65 * env(t, 0.15, 0.04, 0.11);
          s = (high * 0.55 + (mid - low) * 0.35) * e * 0.48;
          break;
        }
        case 'toad_call': {
          // Soft resonant Bufo bufo nasal croak
          const e = env(t, 0, 0.02, 0.1);
          const f = 320 + 25 * Math.sin(t * 40);
          phase += (2 * Math.PI * f) / sampleRate;
          s = (0.65 * Math.sin(phase) + 0.28 * Math.sin(phase * 2)) * e * 0.46;
          break;
        }
        case 'coop_muffled_cluck': {
          const e = env(t, 0, 0.02, 0.07) + 0.6 * env(t, 0.13, 0.02, 0.06);
          const f = 310 + 45 * Math.sin(t * 22);
          phase += (2 * Math.PI * f) / sampleRate;
          s = (0.65 * Math.sin(phase) + low * 0.25) * e * 0.42;
          break;
        }
        case 'distant_dog_bark': {
          const e = env(t, 0, 0.012, 0.065);
          const f = 175 + 55 * Math.exp(-t / 0.06);
          phase += (2 * Math.PI * f) / sampleRate;
          s = (0.5 * Math.sin(phase) + low * 0.55) * e * 0.55;
          break;
        }
        case 'cat_hiss_distant': {
          const e = env(t, 0, 0.025, 0.16);
          phase += (2 * Math.PI * (780 - t * 220)) / sampleRate;
          s = (high * 0.72 + Math.sin(phase) * 0.22) * e * 0.48;
          break;
        }
        case 'dawn_birdsong': {
          // Melodic two-chirp early-morning blackbird/robin motif
          const e1 = env(t, 0, 0.015, 0.09);
          const e2 = env(t, 0.2, 0.015, 0.14);
          const f = t < 0.2 ? 2150 + 520 * Math.sin(t * 36) : 2680 - (t - 0.2) * 1400 + 240 * Math.sin(t * 48);
          phase += (2 * Math.PI * Math.max(1200, f)) / sampleRate;
          s = Math.sin(phase) * (e1 + e2 * 0.9) * 0.42;
          break;
        }
        case 'snail_retract': {
          const e = env(t, 0, 0.015, 0.065);
          s = (mid - low) * e * 0.34;
          break;
        }
        case 'fly_buzz': {
          const e = env(t, 0, 0.025, 0.12);
          phase += (2 * Math.PI * (245 + 35 * Math.sin(t * 24))) / sampleRate;
          phase2 += (2 * Math.PI * 510) / sampleRate;
          s = (0.5 * Math.sin(phase) + 0.35 * Math.sin(phase2)) * e * 0.32;
          break;
        }
        case 'earwig_rustle':
        case 'woodlouse_curl': {
          const e = env(t, 0, 0.008, 0.042);
          s = high * e * 0.36;
          break;
        }
        case 'blackbird_alarm': {
          // The blackbird's hard, repeated "tix-tix-tix" alarm at dusk
          let e = 0;
          for (let k = 0; k < 4; k++) e += env(t, k * 0.11, 0.003, 0.02);
          phase += (2 * Math.PI * (3600 - 500 * ((t * 9) % 1))) / sampleRate;
          s = (Math.sin(phase) * 0.7 + high * 0.3) * e * 0.5;
          break;
        }
        case 'bird_flush': {
          // Whirr of wings as a bird bursts out of cover
          const e = env(t, 0, 0.01, 0.12);
          const flutter = 0.55 + 0.45 * Math.sin(t * 2 * Math.PI * 22);
          s = (high * 0.6 + (mid - low) * 0.5) * e * flutter * 0.55;
          break;
        }
        case 'sparrow_chirp': {
          const e = env(t, 0, 0.006, 0.04) + 0.8 * env(t, 0.13, 0.006, 0.045);
          phase += (2 * Math.PI * (4200 - 900 * Math.min(1, (t % 0.13) / 0.06))) / sampleRate;
          s = Math.sin(phase) * e * 0.38;
          break;
        }
        case 'bird_splash': {
          let e = 0;
          for (let k = 0; k < 3; k++) e += env(t, k * 0.1, 0.004, 0.045);
          s = (high * 0.7 + (mid - low) * 0.4) * e * 0.5;
          break;
        }
        case 'rain_patter': {
          // Sparse first heavy drops on leaves before the steady rain
          const drop = (seed >>> 24) > 246;
          s = (drop ? low * 2.2 : high * 0.06) * env(t, 0, 0.2, 0.6) * 0.7;
          break;
        }
        case 'thunder': {
          // Distant rumble: low noise, slow attack, rolling amplitude
          const roll = 0.6 + 0.4 * Math.sin(t * 9 + Math.sin(t * 3.1) * 2);
          s = low * 1.6 * env(t, 0, 0.18, 0.7) * roll;
          break;
        }
        case 'water_pour': {
          const e = env(t, 0, 0.06, 0.45);
          const gurgle = 0.6 + 0.4 * Math.sin(t * 2 * Math.PI * (11 + 4 * Math.sin(t * 5)));
          s = ((mid - low) * 0.7 + high * 0.25) * e * gurgle * 0.5;
          break;
        }
        case 'lamp_click': {
          s = high * env(t, 0, 0.001, 0.012) * 0.6;
          break;
        }
        case 'branch_snap':
          s = high * env(t, 0, 0.002, 0.035) + low * env(t, 0.04, 0.005, 0.09);
          break;
        case 'seed_pop':
          s = (high - mid) * env(t, 0, 0.002, 0.014) * 0.7;
          break;
        case 'bicycle_roll': {
          const spokes = 0.4 + 0.6 * Math.pow(Math.cos(t * Math.PI * 22), 8);
          s = (mid * 0.65 + high * spokes * 0.35) * Math.sin(Math.PI * t / duration);
          break;
        }
        case 'bombardier_pop': {
          // Brachinus fires its hot spray in a rapid train of tiny pulses: an audible crackling pop
          const e = env(t, 0, 0.001, 0.008) + 0.8 * env(t, 0.018, 0.001, 0.008) + 0.6 * env(t, 0.034, 0.001, 0.01) + 0.4 * env(t, 0.052, 0.001, 0.012);
          s = (high * 0.9 + mid * 0.3) * e * 0.8;
          break;
        }
        case 'fox_pounce': {
          // Landing thump in grass plus a short rustle
          const thump = env(t, 0, 0.004, 0.05);
          phase += (2 * Math.PI * 80) / sampleRate;
          s = (Math.sin(phase) * thump * 0.7 + high * env(t, 0.03, 0.01, 0.08) * 0.35) * 0.9;
          break;
        }
      }

      const fadeOut = Math.min(1, (duration - t) / 0.025);
      samples[i] = Math.max(-1, Math.min(1, s * fadeOut));
    }
    return buffer;
  }
}
