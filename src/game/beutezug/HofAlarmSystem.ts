/**
 * Heist-Only Hof-Alarm (★1–★5).
 * Free-roaming across Südtirol stays peaceful; alarm heat only activates during an active heist
 * or while escaping with hot pocket loot before banking it at a Safehouse.
 */

export type AlarmStars = 0 | 1 | 2 | 3 | 4 | 5;

export interface AlarmStageInfo {
  stars: AlarmStars;
  label: string;
  threatNote: string;
  patrolSpeedMultiplier: number;
  coneRangeMultiplier: number;
}

export const ALARM_STAGES: Readonly<Record<AlarmStars, AlarmStageInfo>> = {
  0: {
    stars: 0,
    label: 'Ruhige Nacht',
    threatNote: 'Freies Erkunden ohne Hof-Alarm.',
    patrolSpeedMultiplier: 1,
    coneRangeMultiplier: 1
  },
  1: {
    stars: 1,
    label: '★1 Bewegungsmelder',
    threatNote: 'Hoflichter schwenken über den Platz – bleib in den Hecken!',
    patrolSpeedMultiplier: 1.08,
    coneRangeMultiplier: 1.08
  },
  2: {
    stars: 2,
    label: '★2 Wachhund-Spur',
    threatNote: 'Kläff Bezos nimmt Witterung auf – schick Stoney zum Ablenken!',
    patrolSpeedMultiplier: 1.2,
    coneRangeMultiplier: 1.15
  },
  3: {
    stars: 3,
    label: '★3 Mäher & Taschenlampe',
    threatNote: 'Mähroboter & Hofbesitzer riegeln den Hof ab!',
    patrolSpeedMultiplier: 1.32,
    coneRangeMultiplier: 1.22
  },
  4: {
    stars: 4,
    label: '★4 Jäger der Nacht',
    threatNote: 'Fuchs & Uhu nutzen das Chaos im offenen Gelände!',
    patrolSpeedMultiplier: 1.44,
    coneRangeMultiplier: 1.28
  },
  5: {
    stars: 5,
    label: '★5 Voller Hof-Lockdown',
    threatNote: 'Alle Lichter an! Durch 13-cm-Lücken ins Versteck abtauchen!',
    patrolSpeedMultiplier: 1.56,
    coneRangeMultiplier: 1.35
  }
};

export interface HofAlarmSnapshot {
  eligible: boolean;
  stars: AlarmStars;
  heat: number; // 0..100
  spottedMeter: number; // 0..1 (? -> !)
  cooldownProgress: number; // 0..1 while hiding out of sight
  cooling: boolean;
  stage: AlarmStageInfo;
}

/** Steps up to this loud alarm nobody. */
const NOISE_LIMIT = 0.62;
/** How far a guard hears running, in every direction; its cone of sight reaches 118 to 162. */
export const HEARING_RANGE = 220;

/** Whether a guard this far away takes notice of a noise. */
export function isHeard(noiseLevel: number, distance: number): boolean {
  return noiseLevel > NOISE_LIMIT && distance < HEARING_RANGE;
}

export class HofAlarmSystem {
  private eligible = false;
  private heat = 0;
  private spottedMeter = 0;
  private hideSeconds = 0;
  private lastStars: AlarmStars = 0;
  private maxStarsAllowed: AlarmStars = 5;

  public setHeistContext(eligible: boolean, maxStars: AlarmStars = 5): void {
    this.eligible = eligible;
    this.maxStarsAllowed = maxStars;
    if (!eligible) {
      this.clear();
    }
  }

  public clear(): void {
    this.heat = 0;
    this.spottedMeter = 0;
    this.hideSeconds = 0;
    this.lastStars = 0;
  }

  public get stars(): AlarmStars {
    if (!this.eligible || this.heat <= 0.5) return 0;
    const raw = Math.min(5, Math.ceil(this.heat / 20)) as AlarmStars;
    return Math.min(this.maxStarsAllowed, raw) as AlarmStars;
  }

  /** Instant heat spike (e.g. cracking main heist vault, loud crate break, tripping floodlight). */
  public addHeat(amount: number): AlarmStars {
    if (!this.eligible || amount <= 0) return this.stars;
    const maxHeat = this.maxStarsAllowed * 20;
    this.heat = Math.min(maxHeat, this.heat + amount);
    this.hideSeconds = 0;
    this.lastStars = this.stars;
    return this.lastStars;
  }

  /** Raise immediately to at least `minStars` (e.g. getaway start). */
  public ensureMinimumStars(minStars: AlarmStars): AlarmStars {
    if (!this.eligible || minStars <= 0) return this.stars;
    const clamped = Math.min(this.maxStarsAllowed, minStars) as AlarmStars;
    const minHeat = (clamped - 1) * 20 + 8;
    if (this.heat < minHeat) this.heat = minHeat;
    this.hideSeconds = 0;
    this.lastStars = this.stars;
    return this.lastStars;
  }

  /**
   * Advances detection (? → !) and cooldown.
   * Returns `{ escalatedTo, busted, escaped }` events for audio/UI banners.
   */
  public update(
    dt: number,
    options: {
      inVisionCone: boolean;
      inCover: boolean;
      noiseLevel: number; // 0..1
      curled: boolean;
      guardContact: boolean;
    }
  ): { escalatedTo: AlarmStars | null; busted: boolean; escaped: boolean } {
    if (!this.eligible) {
      this.clear();
      return { escalatedTo: null, busted: false, escaped: false };
    }

    const prevStars = this.stars;
    let busted = false;

    if (options.inVisionCone) {
      const visibility = options.inCover ? 0.35 : 1;
      this.spottedMeter = Math.min(1, this.spottedMeter + dt * 0.92 * visibility);
      this.hideSeconds = 0;
      if (this.spottedMeter >= 1) {
        this.addHeat(22);
        this.spottedMeter = 0.45;
      }
    } else if (options.noiseLevel > NOISE_LIMIT) {
      this.spottedMeter = Math.min(1, this.spottedMeter + dt * (options.noiseLevel - 0.5) * 0.65);
      this.hideSeconds = Math.max(0, this.hideSeconds - dt * 0.5);
      if (this.spottedMeter >= 1) {
        this.addHeat(16);
        this.spottedMeter = 0.3;
      }
    } else {
      this.spottedMeter = Math.max(0, this.spottedMeter - dt * 0.55);
      if (this.heat > 0) {
        const hideRate = options.inCover ? 1.85 : 0.7;
        this.hideSeconds += dt * hideRate;
        // Cooling starts after 2.2 s out of sight; deep cover cools much faster.
        if (this.hideSeconds >= 2.2) {
          const coolPerSec = options.inCover ? 16 : 6.5;
          this.heat = Math.max(0, this.heat - dt * coolPerSec);
        }
      }
    }

    if (options.guardContact && this.stars > 0 && !options.curled) {
      busted = true;
    } else if (options.guardContact && this.stars >= 3 && options.curled) {
      // Robot mower or full lockdown catches even a curled hedgehog if contact persists.
      this.spottedMeter = Math.min(1, this.spottedMeter + dt * 1.4);
      if (this.spottedMeter >= 1) busted = true;
    }

    const nextStars = this.stars;
    const escalatedTo = nextStars > prevStars ? nextStars : null;
    const escaped = prevStars > 0 && nextStars === 0;
    this.lastStars = nextStars;
    return { escalatedTo, busted, escaped };
  }

  public getSnapshot(): HofAlarmSnapshot {
    const stars = this.stars;
    const cooling = this.eligible && this.heat > 0 && this.hideSeconds >= 1.2 && this.spottedMeter < 0.25;
    return {
      eligible: this.eligible,
      stars,
      heat: Math.round(this.heat),
      spottedMeter: Number(this.spottedMeter.toFixed(2)),
      cooldownProgress: stars > 0 ? Math.min(1, this.hideSeconds / 2.2) : 0,
      cooling,
      stage: ALARM_STAGES[stars]
    };
  }
}
