import { distanceAttenuation } from './AcousticMath';
import type { Direction8 } from '../config/gameConfig';
import { DIRECTION8_UNIT_VECTORS, resolveFacing8 } from './MovementSystem';

export type SoundKind = 'prey_rustle' | 'dog_movement' | 'dog_bark';
export type HearingLevel = 'silent' | 'heard' | 'attention' | 'danger';

export interface SoundPulse {
  duration: number;
  period: number;
  phase?: number;
  kind?: SoundKind;
  intensity?: number;
  range?: number;
}

export interface SoundSource {
  id: string;
  x: number;
  y: number;
  kind: SoundKind;
  category: 'neutral' | 'interesting' | 'potential_threat';
  intensity: number;
  range: number;
  active: boolean;
  continuous?: boolean;
  pulse?: SoundPulse;
  cueInterval?: number;
  foodId?: string;
  dangerId?: string;
  acuteWithinPx?: number;
}

export interface HearingThresholds {
  hearOn: number;
  hearOff: number;
  attentionOn: number;
  attentionOff: number;
  dangerOn: number;
  dangerOff: number;
  dangerDistanceSlack: number;
  confirmSeconds: number;
  clearSeconds: number;
  falloff: number;
  rearLoss: number;
}

export const HEARING_THRESHOLDS: Readonly<HearingThresholds> = {
  hearOn: 0.085,
  hearOff: 0.055,
  attentionOn: 0.32,
  attentionOff: 0.23,
  dangerOn: 0.64,
  dangerOff: 0.48,
  dangerDistanceSlack: 12,
  confirmSeconds: 0.18,
  clearSeconds: 1.15,
  falloff: 1.5,
  rearLoss: 0.12
};

export interface HearingReading {
  source: SoundSource;
  bearing: Direction8;
  distance: number;
  strength: number;
  threatStrength: number;
  level: HearingLevel;
  pendingSeconds: number;
  clearRemaining: number;
}

export interface HearingCue {
  kind: SoundKind;
  category: SoundSource['category'];
  bearing: Direction8;
  strength: number;
  level: Exclude<HearingLevel, 'silent'>;
  drewAttention: boolean;
}

export interface HearingUpdate {
  readings: HearingReading[];
  cues: HearingCue[];
  dangerChanges: Array<{ id: string; active: boolean }>;
}

interface SourceMemory {
  level: HearingLevel;
  pending: number;
  clearing: number;
  lastPulse: number | null;
  nextCueAt: number;
  lastSource: SoundSource;
}

const STEP = 1 / 120;

export class HearingDetectionSystem {
  public readonly thresholds: Readonly<HearingThresholds>;
  private readonly memory = new Map<string, SourceMemory>();
  private readonly danger = new Set<string>();
  private readonly forcedPulses = new Map<string, number>();
  private tick = 0;
  private accumulator = 0;

  constructor(config: Partial<HearingThresholds> = {}) {
    this.thresholds = { ...HEARING_THRESHOLDS, ...config };
  }

  public pulseNow(id: string): void {
    this.forcedPulses.set(id, this.tick * STEP);
  }

  public reset(): HearingUpdate['dangerChanges'] {
    const changes = [...this.danger].map(id => ({ id, active: false }));
    this.memory.clear();
    this.danger.clear();
    this.forcedPulses.clear();
    this.tick = 0;
    this.accumulator = 0;
    return changes;
  }

  public update(
    seconds: number,
    listener: { x: number; y: number; facing: Direction8 },
    sources: readonly SoundSource[]
  ): HearingUpdate {
    const result: HearingUpdate = { readings: [], cues: [], dangerChanges: [] };
    this.accumulator += Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    const present = new Set(sources.map(source => source.id));
    const removedThreats: SoundSource[] = [];
    for (const [id, state] of this.memory) {
      if (present.has(id)) continue;
      this.forcedPulses.delete(id);
      if (state.level === 'danger') removedThreats.push({ ...state.lastSource, active: false });
      else this.memory.delete(id);
    }
    const emitters = [...sources, ...removedThreats];
    const cues = new Map<string, HearingCue>();
    while (this.accumulator + 1e-9 >= STEP) {
      this.accumulator = Math.max(0, this.accumulator - STEP);
      this.tick++;
      const currentDanger = new Set<string>();
      result.readings = emitters.map(source => {
        const reading = this.evaluate(source, listener, cues);
        if (reading.level === 'danger') currentDanger.add(source.dangerId ?? 'hearing:' + source.id);
        return reading;
      });
      // Shared logical danger IDs stay active until all their emitters clear.
      for (const id of currentDanger) {
        if (!this.danger.has(id)) result.dangerChanges.push({ id, active: true });
      }
      for (const id of this.danger) {
        if (!currentDanger.has(id)) result.dangerChanges.push({ id, active: false });
      }
      this.danger.clear();
      for (const id of currentDanger) this.danger.add(id);
    }
    result.cues = [...cues.values()];
    return result;
  }

  private evaluate(
    source: SoundSource,
    listener: { x: number; y: number; facing: Direction8 },
    cues: Map<string, HearingCue>
  ): HearingReading {
    const cfg = this.thresholds;
    const state = this.memory.get(source.id) ?? { level: 'silent', pending: 0, clearing: 0, lastPulse: null, nextCueAt: 0, lastSource: source };
    state.lastSource = source;
    this.memory.set(source.id, state);
    const dx = source.x - listener.x;
    const dy = source.y - listener.y;
    const distance = Math.hypot(dx, dy);
    const bearing = resolveFacing8(dx, dy, listener.facing);
    const [fx, fy] = DIRECTION8_UNIT_VECTORS[listener.facing];
    const angleGain = 1 - cfg.rearLoss * Math.max(0, -(dx * fx + dy * fy) / (distance || 1));
    const signal = (intensity: number, range: number): number =>
      source.active ? intensity * distanceAttenuation(distance, range, cfg.falloff) * angleGain : 0;

    const elapsed = this.tick * STEP;
    const pulse = source.pulse;
    const scheduled = elapsed - (pulse?.phase ?? 0);
    const forced = this.forcedPulses.get(source.id);
    let pulseStart = pulse && pulse.period > 0 && scheduled >= 0
      ? (pulse.phase ?? 0) + Math.floor((scheduled + 1e-9) / pulse.period) * pulse.period
      : -Infinity;
    if (forced !== undefined) pulseStart = Math.max(pulseStart, forced);
    const pulsing = !!pulse && elapsed - pulseStart < pulse.duration;
    const base = signal(source.intensity, source.range);
    const strength = Math.max(source.continuous === false ? 0 : base,
      pulsing ? signal(pulse.intensity ?? source.intensity, pulse.range ?? source.range) : 0);

    const old = state.level;
    const nearThreat = source.category === 'potential_threat' && source.acuteWithinPx !== undefined;
    // Bark impulses affect audibility. Acute threat requires sustained nearby movement/presence.
    const threatStrength = nearThreat ? base : 0;
    const acuteDistance = source.acuteWithinPx ?? 0;
    if (old === 'danger') {
      const stillThreat = source.active && distance <= acuteDistance + cfg.dangerDistanceSlack && threatStrength >= cfg.dangerOff;
      state.clearing = stillThreat ? 0 : state.clearing + STEP;
      if (state.clearing >= cfg.clearSeconds - 1e-9) {
        state.level = strength >= cfg.attentionOff ? 'attention' : strength >= cfg.hearOff ? 'heard' : 'silent';
        state.clearing = 0;
      }
    } else {
      const entering = source.active && distance <= acuteDistance && threatStrength >= cfg.dangerOn;
      state.pending = entering ? state.pending + STEP : 0;
      if (entering && state.pending >= cfg.confirmSeconds - 1e-9) {
        state.level = 'danger';
        state.pending = 0;
      } else if (strength >= (old === 'attention' ? cfg.attentionOff : cfg.attentionOn)) {
        state.level = 'attention';
      } else {
        state.level = strength >= (old === 'silent' ? cfg.hearOn : cfg.hearOff) ? 'heard' : 'silent';
      }
    }

    const newPulse = pulsing && pulseStart !== state.lastPulse;
    state.lastPulse = pulsing ? pulseStart : null;
    const drewAttention = state.level === 'attention' && (old === 'silent' || old === 'heard');
    const repeat = source.cueInterval !== undefined && elapsed >= state.nextCueAt;
    if (state.level !== 'silent' && strength >= cfg.hearOff &&
        (newPulse || repeat || old === 'silent' || drewAttention || (old !== 'danger' && state.level === 'danger'))) {
      state.nextCueAt = elapsed + (source.cueInterval ?? 0);
      const previous = cues.get(source.id);
      cues.set(source.id, {
        kind: pulsing ? pulse.kind ?? source.kind : source.kind,
        category: source.category,
        bearing, strength, level: state.level,
        drewAttention: drewAttention || !!previous?.drewAttention
      });
    }

    return {
      source, bearing, distance, strength, threatStrength, level: state.level,
      pendingSeconds: state.pending,
      clearRemaining: state.level === 'danger' && state.clearing > 0 ? Math.max(0, cfg.clearSeconds - state.clearing) : 0
    };
  }
}
