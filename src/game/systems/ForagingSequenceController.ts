import type { Direction8 } from '../config/gameConfig';
import type {
  ForageDiscoveryStatus,
  HiddenFoodSourceDef,
  HideoutType
} from './ScentDetectionSystem';

export type ForageClipName =
  | 'forage_sniff'
  | 'forage_scratch'
  | 'forage_rummage'
  | 'forage_probe'
  | 'forage_pull'
  | 'forage_reveal';

export type ForageFxEventKind =
  | 'soil_crumb'
  | 'soil_scratch_mark'
  | 'worm_peek'
  | 'worm_pull_drop'
  | 'leaf_part'
  | 'leaf_flutter'
  | 'wood_rustle'
  | 'reveal_pop';

export interface ForagePhaseDef {
  clip: ForageClipName;
  startSeconds: number;
  endSeconds: number;
  frameCount: number;
}

export interface ForageFxCueDef {
  atSeconds: number;
  kind: ForageFxEventKind;
  intensity?: number;
}

export interface ForagingSequenceConfig {
  hideoutType: HideoutType;
  label: string;
  totalDurationSeconds: number;
  revealAtSeconds: number;
  animationSpeedScale: number;
  particleIntensity: number;
  phases: readonly ForagePhaseDef[];
  fxCues: readonly ForageFxCueDef[];
}

export interface ForagingTransitionEntry {
  hideoutType: HideoutType;
  sourceId: string;
  from: ForageDiscoveryStatus;
  to: ForageDiscoveryStatus;
  timeSec: number;
  reason: string;
}

export interface ForagingSequenceSnapshot {
  active: boolean;
  sourceId: string | null;
  hideoutType: HideoutType | null;
  facing8: Direction8;
  clip: ForageClipName;
  frameIndex: number;
  frameCount: number;
  phaseIndex: number;
  totalPhases: number;
  elapsedSeconds: number;
  totalDurationSeconds: number;
  revealAtSeconds: number;
  progress: number;
  revealed: boolean;
  completed: boolean;
  paused: boolean;
  disturbanceProgress: number;
  preyEmergenceProgress: number;
  pullProgress: number;
}

export interface ForagingSequenceTickResult {
  snapshot: ForagingSequenceSnapshot;
  justRevealed: boolean;
  justCompleted: boolean;
  triggeredFx: ForageFxCueDef[];
}

export interface ForagingSequenceInterruptResult {
  wasActive: boolean;
  sourceId: string | null;
  wasRevealed: boolean;
}

export const DEFAULT_FORAGING_SEQUENCES: Readonly<Record<HideoutType, ForagingSequenceConfig>> = {
  moist_soil: {
    hideoutType: 'moist_soil',
    label: 'Scharren & Ziehen',
    totalDurationSeconds: 1.28,
    revealAtSeconds: 0.94,
    animationSpeedScale: 1,
    particleIntensity: 1,
    phases: [
      { clip: 'forage_sniff', startSeconds: 0.0, endSeconds: 0.2, frameCount: 2 },
      { clip: 'forage_scratch', startSeconds: 0.2, endSeconds: 0.64, frameCount: 4 },
      { clip: 'forage_pull', startSeconds: 0.64, endSeconds: 0.96, frameCount: 3 },
      { clip: 'forage_reveal', startSeconds: 0.96, endSeconds: 1.28, frameCount: 2 }
    ],
    fxCues: [
      { atSeconds: 0.28, kind: 'soil_crumb', intensity: 1 },
      { atSeconds: 0.4, kind: 'soil_scratch_mark', intensity: 1 },
      { atSeconds: 0.48, kind: 'soil_crumb', intensity: 1 },
      { atSeconds: 0.56, kind: 'worm_peek', intensity: 1 },
      { atSeconds: 0.78, kind: 'worm_pull_drop', intensity: 0.85 },
      { atSeconds: 0.94, kind: 'reveal_pop', intensity: 1 }
    ]
  },
  leaf_litter: {
    hideoutType: 'leaf_litter',
    label: 'Laub durchwühlen',
    totalDurationSeconds: 0.86,
    revealAtSeconds: 0.58,
    animationSpeedScale: 1,
    particleIntensity: 1,
    phases: [
      { clip: 'forage_sniff', startSeconds: 0.0, endSeconds: 0.14, frameCount: 2 },
      { clip: 'forage_rummage', startSeconds: 0.14, endSeconds: 0.6, frameCount: 4 },
      { clip: 'forage_reveal', startSeconds: 0.6, endSeconds: 0.86, frameCount: 2 }
    ],
    fxCues: [
      { atSeconds: 0.2, kind: 'leaf_part', intensity: 1 },
      { atSeconds: 0.28, kind: 'leaf_flutter', intensity: 1 },
      { atSeconds: 0.44, kind: 'leaf_flutter', intensity: 0.9 },
      { atSeconds: 0.58, kind: 'reveal_pop', intensity: 1 }
    ]
  },
  deadwood: {
    hideoutType: 'deadwood',
    label: 'Totholz untersuchen',
    totalDurationSeconds: 0.98,
    revealAtSeconds: 0.56,
    animationSpeedScale: 1,
    particleIntensity: 1,
    phases: [
      { clip: 'forage_sniff', startSeconds: 0.0, endSeconds: 0.14, frameCount: 2 },
      { clip: 'forage_probe', startSeconds: 0.14, endSeconds: 0.56, frameCount: 3 },
      { clip: 'forage_reveal', startSeconds: 0.56, endSeconds: 0.98, frameCount: 2 }
    ],
    fxCues: [
      { atSeconds: 0.26, kind: 'wood_rustle', intensity: 0.9 },
      { atSeconds: 0.42, kind: 'wood_rustle', intensity: 1 },
      { atSeconds: 0.56, kind: 'reveal_pop', intensity: 1 }
    ]
  }
};

const OCTANTS_FROM_EAST: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

/** Bildet einen Richtungsvektor (Welt-XY) exakt auf die nächste 8er-Blickrichtung ab. */
export function direction8FromVector(
  dx: number,
  dy: number,
  fallback: Direction8 = 's'
): Direction8 {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 1e-4) {
    return fallback;
  }
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const wrapped = ((deg % 360) + 360) % 360;
  const idx = Math.floor((wrapped + 22.5) / 45) % 8;
  return OCTANTS_FROM_EAST[idx] ?? fallback;
}

interface DiscreteFrameEntry {
  phaseIndex: number;
  clip: ForageClipName;
  frameIndex: number;
  frameCount: number;
  midTime: number;
}

/**
 * Deterministischer Ablauf-Controller für v7.1-Entdeckungssequenzen.
 * Steuert Phasen, exakten Reveal-Zeitpunkt, konfigurierbares Timing sowie
 * QA-Pause & Einzelbild-Stepping ohne Phaser-Abhängigkeit.
 */
export class ForagingSequenceController {
  private readonly configs: Record<HideoutType, ForagingSequenceConfig>;

  private active = false;
  private sourceId: string | null = null;
  private hideoutType: HideoutType | null = null;
  private facing8: Direction8 = 's';
  private elapsedSeconds = 0;
  private revealed = false;
  private completed = false;
  private paused = false;
  private firedCueIndices = new Set<number>();

  private readonly snapshot: ForagingSequenceSnapshot;

  constructor(overrides: Partial<Record<HideoutType, Partial<ForagingSequenceConfig>>> = {}) {
    this.configs = {
      moist_soil: { ...DEFAULT_FORAGING_SEQUENCES.moist_soil, ...overrides.moist_soil },
      leaf_litter: { ...DEFAULT_FORAGING_SEQUENCES.leaf_litter, ...overrides.leaf_litter },
      deadwood: { ...DEFAULT_FORAGING_SEQUENCES.deadwood, ...overrides.deadwood }
    };

    this.snapshot = this.createEmptySnapshot();
  }

  public getConfig(hideoutType: HideoutType): ForagingSequenceConfig {
    return this.configs[hideoutType];
  }

  public getTotalDiscreteFrames(hideoutType: HideoutType): number {
    return this.buildDiscreteFrames(this.configs[hideoutType]).length;
  }

  public getSnapshot(): ForagingSequenceSnapshot {
    return this.snapshot;
  }

  public isActive(): boolean {
    return this.active;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.snapshot.paused = paused;
  }

  public start(
    source: HiddenFoodSourceDef,
    playerX: number,
    playerY: number,
    fallbackFacing8: Direction8 = 's'
  ): ForagingSequenceSnapshot | null {
    if (this.active) return null;
    this.active = true;
    this.sourceId = source.id;
    this.hideoutType = source.hideoutType;
    this.facing8 = direction8FromVector(source.x - playerX, source.y - playerY, fallbackFacing8);
    this.elapsedSeconds = 0;
    this.revealed = false;
    this.completed = false;
    this.firedCueIndices.clear();
    this.syncSnapshot();
    return this.snapshot;
  }

  public update(dtSeconds: number): ForagingSequenceTickResult {
    if (!this.active || !this.hideoutType) {
      return { snapshot: this.snapshot, justRevealed: false, justCompleted: false, triggeredFx: [] };
    }
    const cfg = this.configs[this.hideoutType];
    if (this.paused) {
      this.syncSnapshot();
      return { snapshot: this.snapshot, justRevealed: false, justCompleted: false, triggeredFx: [] };
    }

    const dt = Number.isFinite(dtSeconds) ? Math.max(0, dtSeconds) : 0;
    this.elapsedSeconds = Math.min(
      cfg.totalDurationSeconds,
      this.elapsedSeconds + dt * Math.max(0.1, cfg.animationSpeedScale)
    );

    return this.evaluateCurrentTime();
  }

  /** Springt exakt um einen diskreten Animations-Frame vor oder zurück (Gameplay-QA). */
  public stepFrame(delta: -1 | 1): ForagingSequenceTickResult {
    if (!this.active || !this.hideoutType) {
      return { snapshot: this.snapshot, justRevealed: false, justCompleted: false, triggeredFx: [] };
    }
    const cfg = this.configs[this.hideoutType];
    const frames = this.buildDiscreteFrames(cfg);
    if (frames.length === 0) {
      return { snapshot: this.snapshot, justRevealed: false, justCompleted: false, triggeredFx: [] };
    }

    this.paused = true;
    let curIdx = this.findDiscreteFrameIndex(frames, this.elapsedSeconds);
    curIdx = Math.max(0, Math.min(frames.length - 1, curIdx + delta));
    const target = frames[curIdx]!;
    this.elapsedSeconds = target.midTime;

    if (delta < 0) {
      // Beim Rückwärts-Steppen bereits später liegende Cues wieder freigeben
      for (let i = 0; i < cfg.fxCues.length; i++) {
        if (cfg.fxCues[i]!.atSeconds > this.elapsedSeconds) {
          this.firedCueIndices.delete(i);
        }
      }
      if (!this.revealed) {
        this.revealed = false;
      }
    }

    return this.evaluateCurrentTime();
  }

  public interrupt(): ForagingSequenceInterruptResult {
    const res: ForagingSequenceInterruptResult = {
      wasActive: this.active,
      sourceId: this.sourceId,
      wasRevealed: this.revealed
    };
    this.reset();
    return res;
  }

  public reset(): void {
    this.active = false;
    this.sourceId = null;
    this.hideoutType = null;
    this.elapsedSeconds = 0;
    this.revealed = false;
    this.completed = false;
    this.paused = false;
    this.firedCueIndices.clear();
    Object.assign(this.snapshot, this.createEmptySnapshot());
  }

  private evaluateCurrentTime(): ForagingSequenceTickResult {
    const cfg = this.configs[this.hideoutType!];
    const triggeredFx: ForageFxCueDef[] = [];
    for (let i = 0; i < cfg.fxCues.length; i++) {
      if (this.firedCueIndices.has(i)) continue;
      const cue = cfg.fxCues[i]!;
      if (this.elapsedSeconds >= cue.atSeconds) {
        this.firedCueIndices.add(i);
        triggeredFx.push({
          ...cue,
          intensity: (cue.intensity ?? 1) * cfg.particleIntensity
        });
      }
    }

    let justRevealed = false;
    if (!this.revealed && this.elapsedSeconds >= cfg.revealAtSeconds) {
      this.revealed = true;
      justRevealed = true;
    }

    let justCompleted = false;
    if (!this.paused && this.elapsedSeconds >= cfg.totalDurationSeconds - 1e-6) {
      this.completed = true;
      justCompleted = true;
    }

    this.syncSnapshot();

    if (justCompleted) {
      const doneSnapshot = { ...this.snapshot, active: false, completed: true };
      this.reset();
      return {
        snapshot: doneSnapshot,
        justRevealed,
        justCompleted: true,
        triggeredFx
      };
    }

    return {
      snapshot: this.snapshot,
      justRevealed,
      justCompleted: false,
      triggeredFx
    };
  }

  private syncSnapshot(): void {
    if (!this.active || !this.hideoutType) {
      Object.assign(this.snapshot, this.createEmptySnapshot());
      return;
    }

    const cfg = this.configs[this.hideoutType];
    const phases = cfg.phases;
    let phaseIndex = Math.max(0, phases.length - 1);
    for (let i = 0; i < phases.length; i++) {
      const ph = phases[i]!;
      if (this.elapsedSeconds < ph.endSeconds || i === phases.length - 1) {
        phaseIndex = i;
        break;
      }
    }
    const activePhase = phases[phaseIndex]!;
    const phaseDur = Math.max(0.01, activePhase.endSeconds - activePhase.startSeconds);
    const localT = clamp((this.elapsedSeconds - activePhase.startSeconds) / phaseDur, 0, 0.9999);
    const frameCount = Math.max(1, activePhase.frameCount);
    const frameIndex = Math.min(frameCount - 1, Math.floor(localT * frameCount));

    let disturbanceProgress: number;
    let pullProgress = 0;
    if (this.hideoutType === 'moist_soil') {
      disturbanceProgress = clamp((this.elapsedSeconds - 0.2) / (0.64 - 0.2), 0, 1);
      pullProgress = clamp((this.elapsedSeconds - 0.56) / (0.94 - 0.56), 0, 1);
    } else if (this.hideoutType === 'leaf_litter') {
      disturbanceProgress = clamp((this.elapsedSeconds - 0.14) / (0.58 - 0.14), 0, 1);
    } else {
      disturbanceProgress = clamp((this.elapsedSeconds - 0.14) / (0.56 - 0.14), 0, 1);
    }

    const preyEmergenceProgress = this.revealed
      ? clamp(
          (this.elapsedSeconds - cfg.revealAtSeconds) /
            Math.max(0.08, cfg.totalDurationSeconds - cfg.revealAtSeconds),
          0,
          1
        )
      : 0;

    this.snapshot.active = this.active;
    this.snapshot.sourceId = this.sourceId;
    this.snapshot.hideoutType = this.hideoutType;
    this.snapshot.facing8 = this.facing8;
    this.snapshot.clip = activePhase.clip;
    this.snapshot.frameIndex = frameIndex;
    this.snapshot.frameCount = frameCount;
    this.snapshot.phaseIndex = phaseIndex;
    this.snapshot.totalPhases = phases.length;
    this.snapshot.elapsedSeconds = this.elapsedSeconds;
    this.snapshot.totalDurationSeconds = cfg.totalDurationSeconds;
    this.snapshot.revealAtSeconds = cfg.revealAtSeconds;
    this.snapshot.progress = clamp(this.elapsedSeconds / Math.max(0.01, cfg.totalDurationSeconds), 0, 1);
    this.snapshot.revealed = this.revealed;
    this.snapshot.completed = this.completed;
    this.snapshot.paused = this.paused;
    this.snapshot.disturbanceProgress = disturbanceProgress;
    this.snapshot.preyEmergenceProgress = preyEmergenceProgress;
    this.snapshot.pullProgress = pullProgress;
  }

  private buildDiscreteFrames(cfg: ForagingSequenceConfig): DiscreteFrameEntry[] {
    const out: DiscreteFrameEntry[] = [];
    cfg.phases.forEach((ph, phaseIndex) => {
      const count = Math.max(1, ph.frameCount);
      const step = (ph.endSeconds - ph.startSeconds) / count;
      for (let f = 0; f < count; f++) {
        out.push({
          phaseIndex,
          clip: ph.clip,
          frameIndex: f,
          frameCount: count,
          midTime: Math.min(cfg.totalDurationSeconds - 0.002, ph.startSeconds + step * (f + 0.35))
        });
      }
    });
    return out;
  }

  private findDiscreteFrameIndex(frames: readonly DiscreteFrameEntry[], elapsed: number): number {
    if (frames.length === 0) return 0;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < frames.length; i++) {
      const dist = Math.abs(frames[i]!.midTime - elapsed);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  private createEmptySnapshot(): ForagingSequenceSnapshot {
    return {
      active: false,
      sourceId: null,
      hideoutType: null,
      facing8: this.facing8,
      clip: 'forage_sniff',
      frameIndex: 0,
      frameCount: 2,
      phaseIndex: 0,
      totalPhases: 3,
      elapsedSeconds: 0,
      totalDurationSeconds: 0,
      revealAtSeconds: 0,
      progress: 0,
      revealed: false,
      completed: false,
      paused: false,
      disturbanceProgress: 0,
      preyEmergenceProgress: 0,
      pullProgress: 0
    };
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
