import * as Phaser from 'phaser';
import type { ForageFxEventKind } from '../systems/ForagingSequenceController';
import type { ActiveScentCue, HideoutType } from '../systems/ScentDetectionSystem';

interface TransientBurstPixel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  age: number;
  lifetime: number;
  size: number;
}

const CONTRAST_SHADOW = 0x122421;

/**
 * Subtiles Pixel-Art-Geruchsfeedback (Phase v7) ohne zusätzliche Partikelbibliothek.
 *
 * Zeichnet im Ruhezustand exakt 0 Befehle pro Frame. Kontrast-Schatten hinter hellen
 * Duftpunkten sichern gute Lesbarkeit auf Gras, feuchter Erde und grauem Stein.
 */
export class ScentFeedbackRenderer {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly bursts: TransientBurstPixel[] = [];
  private hasDrawnLastFrame = false;
  private audioCtx: AudioContext | null = null;
  private destroyed = false;
  private muted = false;

  constructor(scene: Phaser.Scene, depth = 2100) {
    this.graphics = scene.add.graphics().setDepth(depth);
  }

  public emitEmptySniff(snoutX: number, snoutY: number, dirX: number, dirY: number): void {
    const px = -dirY;
    const py = dirX;
    for (let i = 0; i < 3; i++) {
      const offset = (i - 1) * 3;
      this.pushBurst({
        x: snoutX + dirX * 2 + px * offset,
        y: snoutY + dirY * 2 + py * offset,
        vx: dirX * 14 + px * offset * 1.8,
        vy: dirY * 14 - 4 + py * offset * 1.8,
        color: 0xe8e2c8,
        age: 0,
        lifetime: 0.42,
        size: 1
      });
    }
    this.playSubtleSound('sniff');
  }

  public emitInspectBurst(x: number, y: number, hideoutType: HideoutType): void {
    const colors =
      hideoutType === 'leaf_litter'
        ? [0xa9592a, 0xcd853b, 0xe3b25a]
        : hideoutType === 'moist_soil'
          ? [0x56392a, 0x755235, 0x987046]
          : [0x615049, 0x857160, 0x719447];

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spd = 16 + (i % 3) * 8;
      this.pushBurst({
        x: x + Math.cos(ang) * 4,
        y: y + Math.sin(ang) * 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.7 - 10,
        color: colors[i % colors.length] ?? 0xcd853b,
        age: 0,
        lifetime: 0.48,
        size: 2
      });
    }
    this.playSubtleSound('discover');
  }

  public emitCollectBurst(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      this.pushBurst({
        x,
        y: y - 4,
        vx: Math.cos(ang) * 14,
        vy: Math.sin(ang) * 10 - 14,
        color: i % 2 === 0 ? 0xffcf7a : 0xc9cf7f,
        age: 0,
        lifetime: 0.5,
        size: 2
      });
    }
    this.playSubtleSound('collect');
  }

  /**
   * Dezente Mikro-Effekte passend zur laufenden Versteck-Interaktion (v7.1):
   * wenige Erdkrümel, kleine Herbstlaubsplitter oder feines Rindenrascheln.
   */
  public emitForageMicroEffect(
    x: number,
    y: number,
    hideoutType: HideoutType,
    fxKind: ForageFxEventKind,
    dirX: number,
    dirY: number,
    intensity = 1
  ): void {
    const scale = Math.max(0.25, intensity);
    const perpX = -dirY;
    const perpY = dirX;

    if (fxKind === 'soil_crumb') {
      const colors = [0x241917, 0x56392a, 0x755235];
      const count = Math.max(2, Math.round(4 * scale));
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        this.pushBurst({
          x: x + dirX * 2 + perpX * side * (2 + i),
          y: y + dirY * 2 + perpY * side * 2,
          vx: -dirX * (6 + i * 2) + perpX * side * (10 + i * 3),
          vy: -dirY * 6 - 7 + perpY * side * 6,
          color: colors[i % colors.length] ?? 0x56392a,
          age: 0,
          lifetime: 0.34,
          size: i === 0 ? 2 : 1
        });
      }
      this.playForageMicroSound('scratch');
      return;
    }

    if (fxKind === 'worm_pull_drop') {
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1;
        this.pushBurst({
          x: x + perpX * side * 2,
          y: y - 2,
          vx: perpX * side * 6,
          vy: -3,
          color: i === 0 ? 0x3b2820 : 0x755235,
          age: 0,
          lifetime: 0.28,
          size: 1
        });
      }
      this.playForageMicroSound('pull');
      return;
    }

    if (fxKind === 'leaf_flutter' || fxKind === 'leaf_part') {
      const colors = [0xa9592a, 0xcd853b, 0xe3b25a];
      const count = Math.max(2, Math.round((fxKind === 'leaf_part' ? 2 : 3) * scale));
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        this.pushBurst({
          x: x + perpX * side * (3 + i * 2),
          y: y - 1 + perpY * side * 2,
          vx: perpX * side * (9 + i * 2),
          vy: -6 + perpY * side * 4,
          color: colors[i % colors.length] ?? 0xcd853b,
          age: 0,
          lifetime: 0.36,
          size: 2
        });
      }
      this.playForageMicroSound('rummage');
      return;
    }

    if (fxKind === 'wood_rustle') {
      const colors = [0x413537, 0x615049, 0x719447];
      const count = Math.max(2, Math.round(3 * scale));
      for (let i = 0; i < count; i++) {
        const side = i === 0 ? -1 : 1;
        this.pushBurst({
          x: x + side * (4 + i * 2),
          y: y + 2,
          vx: side * 5,
          vy: -4,
          color: colors[i % colors.length] ?? 0x615049,
          age: 0,
          lifetime: 0.28,
          size: 1
        });
      }
      this.playForageMicroSound('wood_rustle');
      return;
    }

    if (fxKind === 'reveal_pop') {
      const colors =
        hideoutType === 'moist_soil'
          ? [0xf6dfb0, 0xd99488]
          : hideoutType === 'leaf_litter'
            ? [0xf6dfb0, 0xe3b25a]
            : [0xf6dfb0, 0x9fb35c];
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        this.pushBurst({
          x: x + Math.cos(ang) * 3,
          y: y - 2 + Math.sin(ang) * 2,
          vx: Math.cos(ang) * 10,
          vy: Math.sin(ang) * 7 - 8,
          color: colors[i % colors.length] ?? 0xf6dfb0,
          age: 0,
          lifetime: 0.36,
          size: i % 2 === 0 ? 2 : 1
        });
      }
      this.playSubtleSound('discover');
    }
  }

  public playForageMicroSound(kind: 'scratch' | 'rummage' | 'wood_rustle' | 'pull'): void {
    this.playSubtleSound(kind);
  }

  public playScentHitSound(strength: number): void {
    this.playSubtleSound(strength >= 0.45 ? 'scent_hit' : 'sniff');
  }

  public render(cues: readonly ActiveScentCue[], dtSeconds: number): void {
    const dt = Math.max(0, dtSeconds);
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]!;
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 12 * dt;
      if (b.age >= b.lifetime) {
        this.bursts.splice(i, 1);
      }
    }

    if (cues.length === 0 && this.bursts.length === 0) {
      if (this.hasDrawnLastFrame) {
        this.graphics.clear();
        this.hasDrawnLastFrame = false;
      }
      return;
    }

    this.graphics.clear();
    this.hasDrawnLastFrame = true;

    for (const cue of cues) {
      this.drawScentCue(cue);
    }

    for (const b of this.bursts) {
      const alpha = Math.max(0, 1 - b.age / b.lifetime);
      const bx = Math.round(b.x);
      const by = Math.round(b.y);
      this.graphics.fillStyle(CONTRAST_SHADOW, alpha * 0.75);
      this.graphics.fillRect(bx, by + 1, b.size, b.size);
      this.graphics.fillStyle(b.color, alpha);
      this.graphics.fillRect(bx, by, b.size, b.size);
    }
  }

  public clear(): void {
    this.bursts.length = 0;
    if (this.hasDrawnLastFrame && !this.destroyed) {
      this.graphics.clear();
      this.hasDrawnLastFrame = false;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public getBurstCount(): number {
    return this.bursts.length;
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.clear();
    this.destroyed = true;
    this.graphics.destroy();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  private drawScentCue(cue: ActiveScentCue): void {
    const progress = 1 - Math.max(0, Math.min(1, cue.remainingSeconds / cue.totalLifetimeSeconds));
    const fade =
      progress < 0.15 ? progress / 0.15 : Math.max(0, 1 - (progress - 0.15) / 0.85);

    const perpX = -cue.dirY;
    const perpY = cue.dirX;

    const count = cue.band === 'precise' ? 7 : cue.band === 'clear' ? 6 : 4;
    const maxTravel = cue.band === 'precise' ? 38 : cue.band === 'clear' ? 34 : 24;
    const spread = cue.band === 'precise' ? 4 : cue.band === 'clear' ? 7 : 10;
    const baseColor =
      cue.band === 'precise' ? 0xffcf7a : cue.band === 'clear' ? 0xf6dfb0 : 0xc9cf7f;

    // 1. Subtile treibende Duftpartikel von der Schnauze in ungefähre Quellrichtung
    for (let i = 0; i < count; i++) {
      const tLocal = (progress + i * 0.14) % 1;
      const distAlong = 6 + tLocal * maxTravel;
      const lateralSign = i % 2 === 0 ? 1 : -1;
      const lateral = lateralSign * spread * (0.25 + 0.75 * Math.sin(tLocal * Math.PI + i));
      const lift = -2 - tLocal * 5;

      const px = Math.round(cue.originX + cue.dirX * distAlong + perpX * lateral);
      const py = Math.round(cue.originY + cue.dirY * distAlong + perpY * lateral + lift);
      const alpha = fade * (0.85 - tLocal * 0.35);
      const sz = cue.band === 'weak' && i % 2 === 1 ? 1 : 2;

      this.graphics.fillStyle(CONTRAST_SHADOW, alpha * 0.7);
      this.graphics.fillRect(px, py + 1, sz, sz);
      this.graphics.fillStyle(baseColor, alpha);
      this.graphics.fillRect(px, py, sz, sz);
    }

    // 2. Bei deutlichem / präzisem Signal: 1-2 sehr dezente, unterbrochene Duftbögen
    if (cue.band === 'clear' || cue.band === 'precise') {
      const waveCount = cue.band === 'precise' ? 2 : 1;
      const baseAngle = Math.atan2(cue.dirY, cue.dirX);
      for (let w = 0; w < waveCount; w++) {
        const radius = 14 + progress * 16 + w * 9;
        const arcAlpha = fade * 0.58;
        const halfSpan = cue.band === 'precise' ? 0.38 : 0.48;
        const steps = 7;
        for (let s = 0; s < steps; s++) {
          if (s % 2 === 1 && cue.band === 'clear') continue;
          const a = baseAngle - halfSpan + (s / (steps - 1)) * halfSpan * 2;
          const wx = Math.round(cue.originX + Math.cos(a) * radius);
          const wy = Math.round(cue.originY + Math.sin(a) * radius - 3);
          this.graphics.fillStyle(CONTRAST_SHADOW, arcAlpha * 0.65);
          this.graphics.fillRect(wx, wy + 1, 2, 1);
          this.graphics.fillStyle(baseColor, arcAlpha);
          this.graphics.fillRect(wx, wy, 2, 1);
        }
      }
    }

    // 3. Präziser Nahhinweis (< 30 px): leises kurzes Aufsteigen über dem Versteck selbst
    if (cue.band === 'precise') {
      for (let m = 0; m < 3; m++) {
        const mx = Math.round(cue.targetX + (m - 1) * 5);
        const my = Math.round(cue.targetY - 6 - ((progress * 14 + m * 3) % 10));
        this.graphics.fillStyle(CONTRAST_SHADOW, fade * 0.7);
        this.graphics.fillRect(mx, my + 1, 2, 2);
        this.graphics.fillStyle(0xffcf7a, fade * 0.92);
        this.graphics.fillRect(mx, my, 2, 2);
      }
    }
  }

  private pushBurst(item: TransientBurstPixel): void {
    if (this.bursts.length >= 36) {
      this.bursts.shift();
    }
    this.bursts.push(item);
  }

  private playSubtleSound(
    kind:
      | 'sniff'
      | 'scent_hit'
      | 'discover'
      | 'collect'
      | 'scratch'
      | 'rummage'
      | 'wood_rustle'
      | 'pull'
  ): void {
    if (this.muted || typeof window === 'undefined') return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    try {
      if (!this.audioCtx) {
        this.audioCtx = new Ctor();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      if (this.audioCtx.state !== 'running') return;

      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (kind === 'sniff') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(125, now + 0.08);
        gain.gain.setValueAtTime(0.02, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (kind === 'scratch') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(155, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 0.06);
        gain.gain.setValueAtTime(0.018, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.075);
      } else if (kind === 'rummage') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.065);
        gain.gain.setValueAtTime(0.016, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.075);
      } else if (kind === 'wood_rustle') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
        gain.gain.setValueAtTime(0.015, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.065);
      } else if (kind === 'pull') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
        gain.gain.setValueAtTime(0.02, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.095);
      } else if (kind === 'scent_hit') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.12);
        gain.gain.setValueAtTime(0.028, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (kind === 'discover') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.14);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(740, now + 0.16);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      }
    } catch {
      // Stumm-Fallback ohne Fehler
    }
  }
}
