import { GAME_CONFIG } from '../config/gameConfig';

export type NightPhase = 'DUSK' | 'NIGHT' | 'DAWN' | 'SUNRISE_WARNING' | 'DAYBREAK_EXPIRED';

export interface ClockDisplay {
  hours: number;
  minutes: number;
  formatted: string;
}

export interface LightingState {
  /** Legacy / atmospheric ambient color reference */
  color: number;
  /** Atmospheric night depth 0..1 (higher at night, brightening toward sunrise) */
  alpha: number;
  /** Multiplicative color grade tint preserving high contrast (Phaser BlendModes.MULTIPLY) */
  multiplyColor: number;
  /** Subtle warm amber dusk/dawn directional wash alpha (BlendModes.ADD) */
  warmWashColor: number;
  warmWashAlpha: number;
  /** Intensity multiplier for lanterns, cottage windows, and warm light pools */
  lightSourceIntensity: number;
  /** Firefly opacity multiplier */
  fireflyVisibility: number;
}

export interface TimeSystemConfig {
  startHour: number;
  totalSimulatedMinutes: number;
  nightDurationRealSeconds: number;
  duskEndMinutes: number;
  dawnStartMinutes: number;
  sunriseWarningMinutes: number;
}

export interface TimeUpdateEvents {
  previousPhase: NightPhase;
  currentPhase: NightPhase;
  enteredSunriseWarning: boolean;
  reachedDaybreak: boolean;
}

function lerp(a: number, b: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return a + (b - a) * clamped;
}

function lerpRgbHex(colorA: number, colorB: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const rA = (colorA >> 16) & 0xff;
  const gA = (colorA >> 8) & 0xff;
  const bA = colorA & 0xff;

  const rB = (colorB >> 16) & 0xff;
  const gB = (colorB >> 8) & 0xff;
  const bB = colorB & 0xff;

  const r = Math.round(lerp(rA, rB, clamped));
  const g = Math.round(lerp(gA, gB, clamped));
  const b = Math.round(lerp(bA, bB, clamped));

  return (r << 16) | (g << 8) | b;
}

export class TimeSystem {
  private readonly config: TimeSystemConfig;
  private elapsedSimulatedMinutes = 0;
  private paused = false;
  private timeScale = 1;

  constructor(config?: Partial<TimeSystemConfig>) {
    this.config = {
      startHour: config?.startHour ?? GAME_CONFIG.time.startHour,
      totalSimulatedMinutes: config?.totalSimulatedMinutes ?? GAME_CONFIG.time.totalSimulatedMinutes,
      nightDurationRealSeconds:
        config?.nightDurationRealSeconds ?? GAME_CONFIG.time.nightDurationRealSeconds,
      duskEndMinutes: config?.duskEndMinutes ?? GAME_CONFIG.time.duskEndMinutes,
      dawnStartMinutes: config?.dawnStartMinutes ?? GAME_CONFIG.time.dawnStartMinutes,
      sunriseWarningMinutes: config?.sunriseWarningMinutes ?? GAME_CONFIG.time.sunriseWarningMinutes
    };
  }

  public update(deltaSeconds: number): TimeUpdateEvents {
    const previousPhase = this.getPhase();
    if (this.paused || deltaSeconds <= 0 || this.isDaybreakReached()) {
      return {
        previousPhase,
        currentPhase: previousPhase,
        enteredSunriseWarning: false,
        reachedDaybreak: false
      };
    }

    const simulatedMinutesPerRealSecond =
      this.config.totalSimulatedMinutes / this.config.nightDurationRealSeconds;
    const deltaMinutes = deltaSeconds * this.timeScale * simulatedMinutesPerRealSecond;

    this.elapsedSimulatedMinutes = Math.min(
      this.config.totalSimulatedMinutes,
      this.elapsedSimulatedMinutes + deltaMinutes
    );

    const currentPhase = this.getPhase();
    return {
      previousPhase,
      currentPhase,
      enteredSunriseWarning:
        previousPhase !== 'SUNRISE_WARNING' && currentPhase === 'SUNRISE_WARNING',
      reachedDaybreak: previousPhase !== 'DAYBREAK_EXPIRED' && currentPhase === 'DAYBREAK_EXPIRED'
    };
  }

  public resetNight(): void {
    this.elapsedSimulatedMinutes = 0;
  }

  public setElapsedSimulatedMinutes(minutes: number): void {
    this.elapsedSimulatedMinutes = Math.max(
      0,
      Math.min(this.config.totalSimulatedMinutes, minutes)
    );
  }

  public getElapsedSimulatedMinutes(): number {
    return this.elapsedSimulatedMinutes;
  }

  public getRemainingSimulatedMinutes(): number {
    return Math.max(0, Math.ceil(this.config.totalSimulatedMinutes - this.elapsedSimulatedMinutes));
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.25, Math.min(60, scale));
  }

  public getTimeScale(): number {
    return this.timeScale;
  }

  /** A longer night runs the same clock (dusk, dawn, sunrise warning) more slowly. */
  public setNightDurationRealSeconds(seconds: number): void {
    this.config.nightDurationRealSeconds = Math.max(1, seconds);
  }

  public cycleDebugTimeScale(): number {
    const scales = GAME_CONFIG.time.debugTimeScales;
    const currentIndex = scales.findIndex((s) => s === this.timeScale);
    const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % scales.length;
    const nextScale = scales[nextIndex] ?? 1;
    this.timeScale = nextScale;
    return this.timeScale;
  }

  public getProgress(): number {
    if (this.config.totalSimulatedMinutes <= 0) {
      return 1;
    }
    return Math.max(0, Math.min(1, this.elapsedSimulatedMinutes / this.config.totalSimulatedMinutes));
  }

  public isDaybreakReached(): boolean {
    return this.elapsedSimulatedMinutes >= this.config.totalSimulatedMinutes;
  }

  public getPhase(): NightPhase {
    if (this.elapsedSimulatedMinutes >= this.config.totalSimulatedMinutes) {
      return 'DAYBREAK_EXPIRED';
    }
    if (this.elapsedSimulatedMinutes >= this.config.sunriseWarningMinutes) {
      return 'SUNRISE_WARNING';
    }
    if (this.elapsedSimulatedMinutes >= this.config.dawnStartMinutes) {
      return 'DAWN';
    }
    if (this.elapsedSimulatedMinutes >= this.config.duskEndMinutes) {
      return 'NIGHT';
    }
    return 'DUSK';
  }

  public getClockDisplay(): ClockDisplay {
    const totalMinutesFromMidnight =
      (this.config.startHour * 60 + Math.floor(this.elapsedSimulatedMinutes)) % (24 * 60);
    const hours = Math.floor(totalMinutesFromMidnight / 60);
    const minutes = totalMinutesFromMidnight % 60;
    const formatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    return { hours, minutes, formatted };
  }

  public getLightingState(): LightingState {
    const m = this.elapsedSimulatedMinutes;
    const duskEnd = this.config.duskEndMinutes;
    const dawnStart = this.config.dawnStartMinutes;
    const warnStart = this.config.sunriseWarningMinutes;
    const total = this.config.totalSimulatedMinutes;

    // Color-grading palettes tuned for MULTIPLY blending so night stays rich, cool, and crisp
    const DUSK_MULT = 0xf0cfa8; // Warm golden evening twilight
    const NIGHT_MULT = 0x728bc4; // Cool moonlit indigo-blue with strong gameplay contrast
    const DAWN_MULT = 0xd4b6cf; // Soft pre-dawn lavender-rose brightening
    const SUNRISE_MULT = 0xffebd1; // Warm luminous sunrise glow

    const DUSK_COLOR = 0x452d3f;
    const NIGHT_COLOR = 0x102042;
    const DAWN_COLOR = 0x6b455e;
    const SUNRISE_COLOR = 0xe39e56;

    if (m < duskEnd) {
      const t = m / Math.max(1, duskEnd);
      return {
        color: lerpRgbHex(DUSK_COLOR, NIGHT_COLOR, t),
        alpha: lerp(0.18, 0.36, t),
        multiplyColor: lerpRgbHex(DUSK_MULT, NIGHT_MULT, t),
        warmWashColor: 0xffa652,
        warmWashAlpha: lerp(0.12, 0.0, t),
        lightSourceIntensity: lerp(0.7, 1.0, t),
        fireflyVisibility: lerp(0.5, 1.0, t)
      };
    }

    if (m < dawnStart) {
      return {
        color: NIGHT_COLOR,
        alpha: 0.36,
        multiplyColor: NIGHT_MULT,
        warmWashColor: 0xffa652,
        warmWashAlpha: 0,
        lightSourceIntensity: 1.0,
        fireflyVisibility: 1.0
      };
    }

    if (m < warnStart) {
      const t = (m - dawnStart) / Math.max(1, warnStart - dawnStart);
      return {
        color: lerpRgbHex(NIGHT_COLOR, DAWN_COLOR, t),
        alpha: lerp(0.36, 0.18, t),
        multiplyColor: lerpRgbHex(NIGHT_MULT, DAWN_MULT, t),
        warmWashColor: 0xf09278,
        warmWashAlpha: lerp(0.0, 0.09, t),
        lightSourceIntensity: lerp(1.0, 0.45, t),
        fireflyVisibility: lerp(1.0, 0.25, t)
      };
    }

    const t = (m - warnStart) / Math.max(1, total - warnStart);
    return {
      color: lerpRgbHex(DAWN_COLOR, SUNRISE_COLOR, t),
      alpha: lerp(0.18, 0.05, t),
      multiplyColor: lerpRgbHex(DAWN_MULT, SUNRISE_MULT, t),
      warmWashColor: 0xffc66e,
      warmWashAlpha: lerp(0.09, 0.14, t),
      lightSourceIntensity: lerp(0.45, 0.1, t),
      fireflyVisibility: lerp(0.25, 0.0, t)
    };
  }
}
