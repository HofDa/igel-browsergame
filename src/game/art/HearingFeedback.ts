import type * as Phaser from 'phaser';
import { DIRECTION8_UNIT_VECTORS } from '../systems/MovementSystem';
import type { HearingCue, HearingReading, SoundKind } from '../systems/HearingDetectionSystem';

const CUE_SECONDS = 0.55;
const WAVE_PIXELS = [[-4, -4], [-3, -3], [-2, -2], [-2, -1], [-2, 0], [-2, 1],
  [-2, 2], [-3, 3], [-4, 4]] as const;

export class HearingFeedback {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly audio = new HearingAudio();
  private cue: HearingCue | null = null;
  private remaining = 0;
  private hasDrawn = false;

  constructor(scene: Phaser.Scene, depth: number) {
    this.graphics = scene.add.graphics().setDepth(depth);
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public get audioState(): string {
    return this.audio.state;
  }

  public update(dt: number, x: number, y: number, cues: readonly HearingCue[]): void {
    this.remaining = Math.max(0, this.remaining - dt);
    const cue = cues.reduce<HearingCue | null>((best, item) =>
      !best || item.strength > best.strength ? item : best, null);
    if (cue) {
      this.audio.play(cue);
      this.cue = cue;
      this.remaining = CUE_SECONDS;
    }

    if (this.hasDrawn) this.graphics.clear();
    this.hasDrawn = !!this.cue && this.remaining > 0;
    if (!this.hasDrawn || !this.cue) return;
    const [dx, dy] = DIRECTION8_UNIT_VECTORS[this.cue.bearing];
    const color = this.cue.level === 'danger' ? 0xffcb90 : 0xaeeafb;
    const alpha = Math.min(1, this.remaining / 0.24) * (this.cue.level === 'heard' ? 0.74 : 1);
    const waves = this.cue.level === 'heard' ? 2 : 3;
    const travel = Math.floor((1 - this.remaining / CUE_SECONDS) * 4);
    const originX = x + dx * 25;
    const originY = y - 13 + dy * 29;
    for (let i = 0; i < waves; i++) {
      const offset = i * 4 + travel;
      const opacity = alpha * (1 - i * 0.19);
      for (const [u, v] of WAVE_PIXELS) {
        const px = Math.round(originX + dx * (offset + u) - dy * v);
        const py = Math.round(originY + dy * (offset + u) + dx * v);
        this.graphics.fillStyle(0x16272e, opacity * 0.88);
        this.graphics.fillRect(px, py + 1, 2, 2);
        this.graphics.fillStyle(color, opacity);
        this.graphics.fillRect(px, py, 2, 1);
      }
    }
  }

  public clear(): void {
    this.cue = null;
    this.remaining = 0;
    this.hasDrawn = false;
    this.graphics.clear();
    this.audio.stop();
  }

  public destroy(): void {
    this.audio.destroy();
    this.graphics.destroy();
  }
}

export function drawHearingDiagnostics(
  graphics: Phaser.GameObjects.Graphics,
  readings: readonly HearingReading[],
  showRanges: boolean
): void {
  for (const { source, level } of readings) {
    const color = source.category === 'potential_threat' ? 0xffa774 : 0x7dcce8;
    const opacity = source.active ? 0.85 : 0.3;
    graphics.lineStyle(1, color, opacity);
    graphics.strokeRect(source.x - 4.5, source.y - 4.5, 9, 9);
    if (level === 'danger') graphics.strokeCircle(source.x, source.y, 8);
    if (!showRanges) continue;
    graphics.lineStyle(1, color, opacity * 0.48);
    graphics.strokeCircle(source.x, source.y, source.range);
    if (source.pulse?.range) {
      graphics.lineStyle(1, color, opacity * 0.25);
      graphics.strokeCircle(source.x, source.y, source.pulse.range);
    }
    if (source.acuteWithinPx) {
      graphics.lineStyle(1, color, opacity);
      graphics.strokeCircle(source.x, source.y, source.acuteWithinPx);
    }
  }
}

class HearingAudio {
  private context: AudioContext | null = null;
  private buffers = new Map<SoundKind, AudioBuffer>();
  private voice: AudioBufferSourceNode | null = null;
  private nextAt = 0;
  private muted = false;
  private readonly unlock = (): void => {
    if (this.muted) return;
    const Audio = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    try {
      this.context ??= new Audio();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      // A browser may decline audio while gameplay continues.
    }
  };

  constructor() {
    for (const event of ['pointerup', 'touchend', 'keydown']) {
      window.addEventListener(event, this.unlock, { capture: true, passive: true });
    }
  }

  public get state(): string {
    return this.muted ? 'stumm' : this.context?.state === 'running' ? 'bereit' : 'wartet auf Eingabe';
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stop();
    else this.unlock();
  }

  public play(cue: HearingCue): void {
    const ctx = this.context;
    if (this.muted || !ctx || ctx.state !== 'running' || this.voice || ctx.currentTime < this.nextAt) return;
    const voice = ctx.createBufferSource();
    let buffer = this.buffers.get(cue.kind);
    if (!buffer) {
      buffer = this.makeBuffer(ctx, cue.kind);
      this.buffers.set(cue.kind, buffer);
    }
    voice.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1, cue.strength) * 0.21;
    voice.connect(gain);
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = DIRECTION8_UNIT_VECTORS[cue.bearing][0] * 0.55;
      gain.connect(pan);
      pan.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }
    this.voice = voice;
    this.nextAt = ctx.currentTime + buffer.duration + 0.09;
    voice.onended = () => {
      voice.disconnect();
      gain.disconnect();
      pan?.disconnect();
      if (this.voice === voice) this.voice = null;
    };
    voice.start();
  }

  public stop(): void {
    this.voice?.stop();
    this.voice = null;
    this.nextAt = 0;
  }

  public destroy(): void {
    for (const event of ['pointerup', 'touchend', 'keydown']) {
      window.removeEventListener(event, this.unlock, true);
    }
    this.stop();
    if (this.context) void this.context.close().catch(() => {});
  }

  private makeBuffer(ctx: AudioContext, kind: SoundKind): AudioBuffer {
    const duration = kind === 'dog_movement' ? 0.25 : 0.32;
    const sampleRate = 16000;
    const buffer = ctx.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 1973;
    let low = 0;
    let phase = 0;
    const puff = (time: number, start: number, decay: number) =>
      time < start ? 0 : Math.min(1, (time - start) / 0.008) * Math.exp(-(time - start) / decay);
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 0x80000000 - 1;
      const t = i / sampleRate;
      low += (noise - low) * (kind === 'dog_movement' ? 0.060 : 0.23);
      if (kind === 'dog_bark') {
        const envelope = puff(t, 0, 0.045) + 0.65 * puff(t, 0.105, 0.038);
        phase += 2 * Math.PI * (165 + 75 * Math.exp(-t / 0.065)) / sampleRate;
        samples[i] = envelope * (0.51 * Math.sin(phase) + 0.17 * Math.sin(phase * 2.08) + low * 0.65);
      } else if (kind === 'dog_movement') {
        samples[i] = low * (puff(t, 0, 0.037) + 0.8 * puff(t, 0.11, 0.025));
      } else {
        const envelope = puff(t, 0, 0.048) + 0.75 * puff(t, 0.075, 0.04) + 0.6 * puff(t, 0.155, 0.045);
        samples[i] = (noise - low) * envelope * 0.52;
      }
      samples[i] = samples[i]! * Math.min(1, (duration - t) / 0.025);
    }
    return buffer;
  }
}
