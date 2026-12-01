import type { HearingUpdate, SoundSource } from './HearingDetectionSystem';

interface Point { x: number; y: number }
type DogMotion = 'waiting' | 'approaching' | 'holding' | 'retreating' | 'stopped';

export const HEARING_GARDEN = {
  rustleRange: 142,
  dogMovementRange: 186,
  barkRange: 270,
  acuteDistance: 40,
  dogSpeed: 78,
  minDogSpeed: 30,
  maxDogSpeed: 140,
  holdSeconds: 1.6,
  eastPath: { x: 535, minY: 294, maxY: 390 },
  dogStart: { x: 694, y: 344 }
} as const;

export interface HearingGardenQa {
  readings: HearingUpdate['readings'];
  rustleEnabled: boolean;
  dogEnabled: boolean;
  dogSpeed: number;
  muted: boolean;
  showRanges: boolean;
}

/** The two emitters in the forage garden. The dog travels a line chosen at the start of a pass. */
export class HearingGarden {
  public readonly rustle: SoundSource & { foodId: string };
  public readonly dog: SoundSource = {
    id: 'dog', ...HEARING_GARDEN.dogStart, kind: 'dog_movement', category: 'potential_threat',
    intensity: 1.08, range: HEARING_GARDEN.dogMovementRange, active: false,
    dangerId: 'hearing:dog', acuteWithinPx: HEARING_GARDEN.acuteDistance,
    pulse: { kind: 'dog_bark', intensity: 0.94, range: HEARING_GARDEN.barkRange,
      period: 1.9, duration: 0.30, phase: 0.25 }
  };

  public rustleEnabled = true;
  public dogEnabled = true;
  public dogSpeed: number = HEARING_GARDEN.dogSpeed;
  private motion: DogMotion = 'waiting';
  private autoArmed = true;
  private autoPass = false;
  private hold = 0;
  private home: Point = { ...HEARING_GARDEN.dogStart };
  private target: Point = this.home;

  constructor(leaf: Point & { id: string }) {
    this.rustle = {
      id: 'leaf-rustle', foodId: leaf.id, x: leaf.x, y: leaf.y,
      kind: 'prey_rustle', category: 'interesting', intensity: 0.79, range: HEARING_GARDEN.rustleRange,
      active: true, continuous: false, pulse: { duration: 0.34, period: 2.35, phase: 0.25 }
    };
  }

  public setDogEnabled(enabled: boolean): void {
    this.dogEnabled = enabled;
    if (!enabled) {
      this.dog.active = false;
      this.motion = 'waiting';
      Object.assign(this.dog, this.home);
    }
  }

  public approach(player: Point, auto = false): void {
    if (!this.dogEnabled) return;
    if (this.motion === 'waiting') {
      this.home = { x: HEARING_GARDEN.dogStart.x, y: player.y };
      Object.assign(this.dog, this.home);
    }
    this.dog.active = true;
    this.motion = 'approaching';
    this.autoPass = auto;
    this.autoArmed = false;
    const distance = Math.hypot(this.dog.x - player.x, this.dog.y - player.y);
    const keep = Math.min(1, 17 / (distance || 1));
    this.target = {
      x: player.x + (this.dog.x - player.x) * keep,
      y: player.y + (this.dog.y - player.y) * keep
    };
  }

  public retreat(): void {
    if (!this.dog.active) return;
    this.motion = 'retreating';
    this.target = this.home;
  }

  public stop(): void {
    if (this.dog.active) this.motion = 'stopped';
  }

  public update(seconds: number, player: Point, hiddenPrey: boolean): readonly SoundSource[] {
    this.rustle.active = this.rustleEnabled && hiddenPrey;
    if (seconds <= 0) return [this.rustle, this.dog];

    const path = HEARING_GARDEN.eastPath;
    const onPath = player.x >= path.x && player.y >= path.minY && player.y <= path.maxY;
    if (onPath && this.autoArmed && this.dogEnabled && this.motion === 'waiting') {
      this.approach(player, true);
    } else if (!onPath && this.motion === 'waiting') {
      this.autoArmed = true;
    }

    if (this.motion === 'approaching' || this.motion === 'retreating') {
      const dx = this.target.x - this.dog.x;
      const dy = this.target.y - this.dog.y;
      const distance = Math.hypot(dx, dy);
      const fraction = distance > 0 ? Math.min(1, this.dogSpeed * seconds / distance) : 1;
      this.dog.x += dx * fraction;
      this.dog.y += dy * fraction;
      if (fraction === 1) {
        if (this.motion === 'retreating') {
          this.motion = 'waiting';
          this.dog.active = false;
        } else {
          this.motion = this.autoPass ? 'holding' : 'stopped';
          this.hold = HEARING_GARDEN.holdSeconds;
        }
      }
    } else if (this.motion === 'holding') {
      this.hold -= seconds;
      if (this.hold <= 0) this.retreat();
    }
    this.dog.cueInterval = this.motion === 'approaching' || this.motion === 'retreating' ? 0.92 : undefined;
    return [this.rustle, this.dog];
  }
}
