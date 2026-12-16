import { TERRACE_POND } from '../config/waterGarden';
import type { WorldPoint } from '../config/worldData';
import type { EncounterHud } from './NightCrossing';
import { wx } from '../config/worldLayout';

export interface PondTreatDef {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly label: string;
  readonly breathBonusS: number;
  readonly energyBonus: number;
  readonly gramsBonus: number;
}

export const TERRACE_POND_MAX_STAMINA_S = 22;

export const TERRACE_POND_TREATS: readonly PondTreatDef[] = [
  { id: 'terrace_treat_w', x: wx(2028), y: 520, label: 'Schwimmkäfer', breathBonusS: 4.5, energyBonus: 5, gramsBonus: 8 },
  { id: 'terrace_treat_m', x: wx(2108), y: 578, label: 'Wasserläufer', breathBonusS: 4.5, energyBonus: 5, gramsBonus: 8 },
  { id: 'terrace_treat_e', x: wx(2186), y: 514, label: 'Teichkäfer', breathBonusS: 4.5, energyBonus: 5, gramsBonus: 8 }
];

export type TerracePondEntrySide = 'west' | 'south' | 'east';

export interface PondStepResult {
  driftX: number;
  driftY: number;
  collected?: PondTreatDef;
  frogLeaped: boolean;
  timedOut: boolean;
  retryPoint?: WorldPoint;
}

export interface PondFrogSnapshot {
  x: number;
  y: number;
  jumpHeight: number;
  visible: boolean;
}

const FROG_START: WorldPoint = { x: wx(2110), y: 524 };
const FROG_END: WorldPoint = { x: wx(2142), y: 486 };

/**
 * Stateful, Phaser-free swimming challenge for Garden 2's Waal-fed Weinbergteich (TERRACE_POND):
 * - Gentle cross-current that rewards active steering
 * - 3 floating lily-pad beetle pockets that restore swim stamina + energy + winter grams
 * - A startled pond frog that leaps into the reeds as you swim near
 */
export class PondSwimChallenge {
  public elapsedSeconds = 0;
  public entrySide: TerracePondEntrySide = 'west';
  public crossed = false;
  private readonly collectedIds = new Set<string>();
  private frogPhase: 'resting' | 'leaping' | 'hidden' = 'resting';
  private frogLeapAge = 0;

  public get remainingSeconds(): number {
    return Math.max(0, TERRACE_POND_MAX_STAMINA_S - this.elapsedSeconds);
  }

  public isTreatAvailable(id: string): boolean {
    return !this.collectedIds.has(id);
  }

  public get collectedCount(): number {
    return this.collectedIds.size;
  }

  public onEnter(barrierId: string): void {
    this.entrySide =
      barrierId === 'terrace-pond-south'
        ? 'south'
        : barrierId === 'terrace-pond-ramp'
          ? 'east'
          : 'west';
    this.elapsedSeconds = 0;
  }

  public onExit(barrierId: string): boolean {
    this.elapsedSeconds = 0;
    const reachedOpposite =
      this.entrySide === 'east'
        ? barrierId !== 'terrace-pond-ramp'
        : barrierId === 'terrace-pond-ramp';
    if (reachedOpposite) this.crossed = true;
    return reachedOpposite;
  }

  public resetForNewNight(): void {
    this.elapsedSeconds = 0;
    this.collectedIds.clear();
    this.frogPhase = 'resting';
    this.frogLeapAge = 0;
  }

  public retryAnchor(): WorldPoint {
    if (this.entrySide === 'south') return { x: wx(2016), y: 642 };
    if (this.entrySide === 'east') return { x: wx(2282), y: 541 };
    return { x: wx(1924), y: 528 };
  }

  /** Gentle Waal-fed drift inside the central basin; softens near entry/exit banks so exits feel crisp. */
  public currentVelocity(pos: WorldPoint): { vx: number; vy: number } {
    const g = TERRACE_POND.geometry;
    const marginX = Math.min(pos.x - g.x, g.x + g.width - pos.x);
    const edgeDamp = Math.max(0.18, Math.min(1, marginX / 36));
    return {
      vx: -10 * edgeDamp,
      vy: 7.5 * edgeDamp
    };
  }

  public step(dt: number, pos: WorldPoint): PondStepResult {
    let frogLeaped = false;
    if (this.frogPhase === 'resting' && Math.hypot(pos.x - FROG_START.x, pos.y - FROG_START.y) < 74) {
      this.frogPhase = 'leaping';
      this.frogLeapAge = dt;
      frogLeaped = true;
    } else if (this.frogPhase === 'leaping') {
      this.frogLeapAge += dt;
      if (this.frogLeapAge >= 0.72) this.frogPhase = 'hidden';
    }

    let collected: PondTreatDef | undefined;
    for (const treat of TERRACE_POND_TREATS) {
      if (this.collectedIds.has(treat.id)) continue;
      if (Math.hypot(pos.x - treat.x, pos.y - treat.y) <= 26) {
        this.collectedIds.add(treat.id);
        this.elapsedSeconds = Math.max(0, this.elapsedSeconds - treat.breathBonusS);
        collected = treat;
        break;
      }
    }

    this.elapsedSeconds += dt;
    if (this.elapsedSeconds >= TERRACE_POND_MAX_STAMINA_S) {
      this.elapsedSeconds = 0;
      return {
        driftX: 0,
        driftY: 0,
        collected,
        frogLeaped,
        timedOut: true,
        retryPoint: this.retryAnchor()
      };
    }

    const { vx, vy } = this.currentVelocity(pos);
    return {
      driftX: vx * dt,
      driftY: vy * dt,
      collected,
      frogLeaped,
      timedOut: false
    };
  }

  public frogSnapshot(): PondFrogSnapshot {
    if (this.frogPhase === 'hidden') return { x: FROG_END.x, y: FROG_END.y, jumpHeight: 0, visible: false };
    if (this.frogPhase === 'resting') return { x: FROG_START.x, y: FROG_START.y, jumpHeight: 0, visible: true };
    const t = Math.min(1, this.frogLeapAge / 0.72);
    return {
      x: FROG_START.x + (FROG_END.x - FROG_START.x) * t,
      y: FROG_START.y + (FROG_END.y - FROG_START.y) * t,
      jumpHeight: Math.sin(t * Math.PI) * 24,
      visible: true
    };
  }

  public hud(pos: WorldPoint): EncounterHud {
    const remaining = this.remainingSeconds;
    const seconds = Math.ceil(remaining);
    const toEast = this.entrySide !== 'east';
    const nearEastRamp = pos.x > wx(2204) && pos.y >= 506 && pos.y <= 578;
    const nearWestBank = pos.x < wx(1998) && pos.y >= 494 && pos.y <= 562;
    const cue = toEast
      ? nearEastRamp
        ? 'Holzrampe! Schwimm nach rechts hinaus'
        : pos.x > wx(2204)
          ? 'Steiler Rand · Schwimm zur Holzrampe rechts'
          : seconds <= 8
            ? 'Holzrampe rechts ansteuern · Seerosen geben Atem'
            : 'Gegen die Strömung · Seerosen-Käfer geben Atem'
      : nearWestBank
        ? 'Flaches Ufer! Schwimm nach links hinaus'
        : 'Suche das flache Sandufer links';
    return {
      name: `Weinbergteich · ${seconds} s`,
      cue,
      progress: remaining / TERRACE_POND_MAX_STAMINA_S,
      danger: seconds <= 6
    };
  }
}
