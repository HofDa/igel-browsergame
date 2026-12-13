import { StoryEventAudio } from '../systems/StoryEventAudio';
import type { ForageSound } from '../systems/NatureSounds';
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
  private readonly audio: StoryEventAudio;
  private destroyed = false;
  private muted = false;

  constructor(scene: Phaser.Scene, depth = 2100, private readonly sharedAudio?: StoryEventAudio) {
    this.audio = sharedAudio ?? new StoryEventAudio(null, false);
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

  public emitInspectBurst(x: number, y: number, hideoutType: HideoutType, withSound = true): void {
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
    if (withSound) this.playSubtleSound('discover');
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
      this.playSubtleSound('scratch');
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
      this.playSubtleSound('pull');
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
      this.playSubtleSound('rummage');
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
      this.playSubtleSound('wood_rustle');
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
    if (!this.sharedAudio) this.audio.setMuted(muted);
  }

  public getBurstCount(): number {
    return this.bursts.length;
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.clear();
    this.destroyed = true;
    this.graphics.destroy();
    if (!this.sharedAudio) this.audio.destroy();
  }

  private drawScentCue(cue: ActiveScentCue): void {
    const progress = 1 - Math.max(0, Math.min(1, cue.remainingSeconds / cue.totalLifetimeSeconds));
    const fade =
      progress < 0.16 ? progress / 0.16 : Math.max(0, 1 - (progress - 0.16) / 0.84);
    if (fade <= 0.03) return;

    const perpX = -cue.dirY;
    const perpY = cue.dirX;

    const strands = cue.band === 'precise' ? 3 : cue.band === 'clear' ? 2 : 1;
    const maxTravel = cue.band === 'precise' ? 42 : cue.band === 'clear' ? 36 : 26;
    const waveAmp = cue.band === 'precise' ? 3.2 : cue.band === 'clear' ? 4.4 : 5.4;
    const headColor =
      cue.band === 'precise' ? 0xfff5cc : cue.band === 'clear' ? 0xfaebc2 : 0xe4e8b4;
    const midColor =
      cue.band === 'precise' ? 0xffcf73 : cue.band === 'clear' ? 0xf2d184 : 0xc6cf84;
    const tailColor =
      cue.band === 'precise' ? 0xe5a44d : cue.band === 'clear' ? 0xcab978 : 0x9ab073;

    // 1. Graceful curling pixel-art scent ribbons drifting from the snout toward the scent source
    for (let s = 0; s < strands; s++) {
      const strandShift = strands === 1 ? 0 : (s - (strands - 1) / 2) * (cue.band === 'precise' ? 4.2 : 5.5);
      const tHead = (progress * 1.15 + s * 0.27) % 1;
      const strandAlpha =
        fade * (tHead < 0.18 ? tHead / 0.18 : Math.max(0, 1 - (tHead - 0.18) / 0.82));
      if (strandAlpha <= 0.04) continue;

      const beads = cue.band === 'weak' ? 5 : 7;
      for (let b = 0; b < beads; b++) {
        const t = tHead - b * 0.055;
        if (t <= 0.02 || t >= 0.98) continue;

        const dist = 7 + t * maxTravel;
        const sway =
          strandShift * (0.4 + 0.6 * t) +
          Math.sin(t * Math.PI * 2.4 + s * 2.1) * waveAmp * (0.35 + 0.65 * t);
        const lift = -2.5 - t * 6.5 - Math.sin(t * Math.PI) * 2;

        const px = Math.round(cue.originX + cue.dirX * dist + perpX * sway);
        const py = Math.round(cue.originY + cue.dirY * dist + perpY * sway + lift);

        const taper = 1 - b / beads;
        const alpha = strandAlpha * (0.32 + 0.68 * taper);
        const color = b <= 1 ? headColor : b <= 3 ? midColor : tailColor;
        const w = b <= 2 ? 2 : 1;
        const h = b === 0 && cue.band !== 'weak' ? 2 : 1;

        this.graphics.fillStyle(CONTRAST_SHADOW, alpha * 0.65);
        this.graphics.fillRect(px, py + 1, w, h);
        this.graphics.fillStyle(color, alpha * 0.94);
        this.graphics.fillRect(px, py, w, h);
      }
    }

    // 2. Precise close-range cue (< 30 px): soft curling golden plume + twinkling star mote above the hideout
    if (cue.band === 'precise') {
      for (let m = 0; m < 3; m++) {
        const phase = (progress * 1.35 + m * 0.33) % 1;
        const mAlpha = fade * (phase < 0.2 ? phase / 0.2 : Math.max(0, 1 - (phase - 0.2) / 0.8));
        if (mAlpha <= 0.05) continue;
        const sway = Math.sin(phase * Math.PI * 2 + m * 2.0) * 3.2 + (m - 1) * 4.5;
        const mx = Math.round(cue.targetX + sway);
        const my = Math.round(cue.targetY - 5 - phase * 15);
        const sz = phase < 0.6 ? 2 : 1;
        this.graphics.fillStyle(CONTRAST_SHADOW, mAlpha * 0.68);
        this.graphics.fillRect(mx, my + 1, sz, sz);
        this.graphics.fillStyle(m === 1 ? 0xfff5cc : 0xffcf73, mAlpha * 0.95);
        this.graphics.fillRect(mx, my, sz, sz);
      }

      // Delicate 4-pixel star glint pulsing gently over the hiding spot
      const glint = 0.45 + 0.55 * Math.sin(progress * Math.PI * 4);
      const gx = Math.round(cue.targetX);
      const gy = Math.round(cue.targetY - 12 - Math.sin(progress * Math.PI * 2) * 2);
      this.graphics.fillStyle(CONTRAST_SHADOW, fade * glint * 0.6);
      this.graphics.fillRect(gx - 1, gy + 1, 3, 1);
      this.graphics.fillStyle(0xfff4c2, fade * glint * 0.95);
      this.graphics.fillRect(gx, gy - 1, 1, 3);
      this.graphics.fillRect(gx - 1, gy, 3, 1);
    }
  }

  private pushBurst(item: TransientBurstPixel): void {
    if (this.bursts.length >= 36) {
      this.bursts.shift();
    }
    this.bursts.push(item);
  }

  private playSubtleSound(kind: ForageSound): void {
    if (!this.muted) this.audio.forage(kind);
  }
}
