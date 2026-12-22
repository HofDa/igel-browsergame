import type { Direction8 } from '../config/gameConfig';
import { resolveFacing8, resolveSteadyFacing8 } from '../systems/MovementSystem';
import { activeCableSpec, type BeutezugSaveData, type CableStrainId } from './BeutezugState';

export type StoneyActionKind = 'distract' | 'drop_loot' | 'crack_gate' | 'chew_cable' | 'taste_vehicle';

export interface StoneyTarget {
  id: string;
  kind: StoneyActionKind;
  x: number;
  y: number;
  label: string;
  /** Optional cable strain if kind === 'taste_vehicle'. */
  strain?: CableStrainId;
}

export type StoneyAiState =
  | 'follow'
  | 'sprint_to_target'
  | 'performing'
  | 'distracting'
  | 'chilling';

export interface StoneySnapshot {
  x: number;
  y: number;
  liftPx: number;
  facing8: Direction8;
  aiState: StoneyAiState;
  speed: number;
  cooldownSec: number;
  maxCooldownSec: number;
  activeTarget: StoneyTarget | null;
  distractRemainingSec: number;
  cableKickActive: boolean;
  cableAccentColor: number;
  /** 0.35 baseline mustelid musk up to 1.0 during distraction / Kabel-Kick. */
  stinkIntensity: number;
  sayLine: string | null;
}

const BASE_COOLDOWN_SEC = 5.5;
const BASE_DISTRACT_SEC = 7.5;
/** Where he keeps when following: this far beside the hedgehog, a little further up. */
const FOLLOW_X = 38;
const FOLLOW_Y = -16;
/** He sets off once his place is this far away and stops this close to it, so he never dithers in between. */
const FOLLOW_START = 34;
const FOLLOW_STOP = 20;
/** The hedgehog must keep one heading this long before he changes over to walk behind it. */
const CHANGE_SIDE_SEC = 0.3;

const STONEY_LINES: Record<StoneyActionKind, readonly string[]> = {
  distract: [
    '„Hey Kläffi! Riech mal mein frisches Revier-Moschus – fang mich doch, Bruder!“',
    '„Kein Stress, ich lass hier kurz eine Duftwolke stehen. Der Hund riecht dich zehn Meter nicht!“',
    '„Ablenkung läuft im entspannten 4/4-Takt… plus meine beste Stinknote!“'
  ],
  drop_loot: [
    '„Oben auf der Pergola liegt das gute Zeug… Achtung, es regnet Beute!“',
    '„Klettern ist wie Zen, Bruder – fang auf!“',
    '„Schau mal, was die Touris oben vergessen haben. 50/50, eh klar.“'
  ],
  crack_gate: [
    '„Geschlossenes ImmoMaus-Tor? Pff… erst links drücken, dann übern Riegel – frag nicht, woher ich das weiß!“',
    '„Kein Privatweg hält einen Südtiroler Steinmarder auf!“',
    '„Klack! Dein persönlicher VIP-Durchgang nach Westen steht offen.“'
  ],
  chew_cable: [
    '„Warte… an dem Mähroboter-Kabel klebt der Geruch von einem anderen Marder! Ein Bissen und Strom aus!“',
    '„Warmer Schaltkasten und fremder Tiergeruch? Revier-Reflex kickt, Bruder – zack, Licht aus!“',
    '„Wenn da ein Rivale geschnüffelt hat, kann ich einfach nicht anders… Leitung durch!“'
  ],
  taste_vehicle: [
    '„Schön warm unter der Haube… warte mal, riecht das hier nach einem fremden Marder?!“'
  ]
};

export class StoneyController {
  public x: number;
  public y: number;
  public liftPx = 0;
  public facing8: Direction8 = 'w';
  public aiState: StoneyAiState = 'follow';
  public speed = 0;
  public cooldownSec = 0;
  public maxCooldownSec = BASE_COOLDOWN_SEC;
  public activeTarget: StoneyTarget | null = null;
  public distractRemainingSec = 0;
  public performRemainingSec = 0;
  private sayLine: string | null = null;
  private sayTimer = 0;
  private lineCounter = 0;
  private idleSec = 0;
  private side = 1;
  private headingSec = 0;
  private lastPlayer: { x: number; y: number } | null = null;

  constructor(startX: number, startY: number) {
    this.x = startX;
    this.y = startY;
  }

  public teleportNear(x: number, y: number): void {
    this.x = x + 36;
    this.y = y - 14;
    this.liftPx = 0;
    this.aiState = 'follow';
    this.activeTarget = null;
    this.distractRemainingSec = 0;
    this.performRemainingSec = 0;
    this.speed = 0;
    this.side = 1;
    this.lastPlayer = null;
  }

  public say(line: string, durationSec = 4.2): void {
    this.sayLine = line;
    this.sayTimer = durationSec;
  }

  /** Picks the highest-priority valid Stoney target in command range (`~260 px`). */
  public findBestTarget(
    playerX: number,
    playerY: number,
    candidates: readonly StoneyTarget[],
    maxRange = 270,
    /** The target on offer now: it keeps a small lead, so the button does not flicker between two near ones. */
    currentId?: string,
    /** How much further than usual he goes for bolts and cables. */
    sabotageReach = 1
  ): StoneyTarget | null {
    const priority: Record<StoneyActionKind, number> = {
      chew_cable: 5,
      crack_gate: 4,
      drop_loot: 3,
      distract: 3,
      taste_vehicle: 2
    };
    let best: StoneyTarget | null = null;
    let bestScore = -Infinity;
    for (const c of candidates) {
      const dist = Math.hypot(c.x - playerX, c.y - playerY) / (c.kind === 'crack_gate' || c.kind === 'chew_cable' ? sabotageReach : 1);
      if (dist > maxRange) continue;
      // Proximity dominates so walking right up to a drop/vehicle always picks it,
      // while action priority breaks close ties cleanly.
      const score = priority[c.kind] * 35 - dist + (c.id === currentId ? 18 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  public command(target: StoneyTarget | null, save: BeutezugSaveData): boolean {
    if (!target) {
      // Recall Stoney close to the Hedgehog.
      this.aiState = 'follow';
      this.activeTarget = null;
      this.distractRemainingSec = 0;
      this.performRemainingSec = 0;
      this.say('„Bin schon da, Bruder – und nein, ich hab mich nicht gewaschen. Das ist Charakter.“', 2.8);
      return true;
    }
    // Tasting a parked vehicle is always allowed immediately (it *gives* a buff).
    if (target.kind !== 'taste_vehicle' && this.cooldownSec > 0) {
      this.say('„Ganz ruhig, Bruder… kurz verschnaufen.“', 1.8);
      return false;
    }
    this.activeTarget = target;
    this.aiState = 'sprint_to_target';
    this.distractRemainingSec = 0;
    const pool = STONEY_LINES[target.kind];
    this.say(pool[this.lineCounter++ % pool.length]!, 3.8);
    const cable = activeCableSpec(save);
    const perkMult = save.perks.includes('feinschmecker') ? 0.75 : 1;
    this.maxCooldownSec = Math.max(
      1.6,
      BASE_COOLDOWN_SEC * (cable?.cooldownMultiplier ?? 1) * perkMult
    );
    return true;
  }

  /**
   * Updates Stoney's movement & active job.
   * Returns the completed `StoneyTarget` on the frame Stoney finishes an action.
   */
  public update(
    dt: number,
    playerX: number,
    playerY: number,
    save: BeutezugSaveData
  ): { completed: StoneyTarget | null; distractionPos: { x: number; y: number } | null } {
    if (this.cooldownSec > 0) this.cooldownSec = Math.max(0, this.cooldownSec - dt);
    if (this.sayTimer > 0) {
      this.sayTimer = Math.max(0, this.sayTimer - dt);
      if (this.sayTimer <= 0) this.sayLine = null;
    }
    if (save.activeCableRemainingSec > 0) {
      save.activeCableRemainingSec = Math.max(0, save.activeCableRemainingSec - dt);
      if (save.activeCableRemainingSec <= 0) save.activeCableStrain = null;
    }

    const cable = activeCableSpec(save);
    const speedBoost = cable?.escapeSpeedBoost ?? 1;
    let completed: StoneyTarget | null = null;

    // How fast the hedgehog is going, from where it was a moment ago. A jump (tunnel, shelter) is no walk.
    const last = this.lastPlayer ?? { x: playerX, y: playerY };
    this.lastPlayer = { x: playerX, y: playerY };
    const jumped = Math.hypot(playerX - last.x, playerY - last.y) > 40;
    const playerVx = jumped || dt <= 0 ? 0 : (playerX - last.x) / dt;
    const playerVy = jumped || dt <= 0 ? 0 : (playerY - last.y) / dt;

    if (this.aiState === 'sprint_to_target' && this.activeTarget) {
      const dx = this.activeTarget.x - this.x;
      const dy = this.activeTarget.y - this.y;
      const dist = Math.hypot(dx, dy);
      const sprintSpeed = 215 * speedBoost;
      if (dist <= 16) {
        this.x = this.activeTarget.x;
        this.y = this.activeTarget.y;
        this.speed = 0;
        if (this.activeTarget.kind === 'distract') {
          this.aiState = 'distracting';
          this.distractRemainingSec = BASE_DISTRACT_SEC * (cable?.distractMultiplier ?? 1);
          this.cooldownSec = this.maxCooldownSec;
          completed = this.activeTarget;
        } else {
          this.aiState = 'performing';
          this.performRemainingSec = this.activeTarget.kind === 'taste_vehicle' ? 0.85 : 0.7;
        }
      } else {
        const step = Math.min(dist, sprintSpeed * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.speed = sprintSpeed;
        this.facing8 = resolveFacing8(dx, dy, this.facing8);
        // Playful hop arc when sprinting to climb/gate targets.
        this.liftPx =
          this.activeTarget.kind === 'drop_loot' || this.activeTarget.kind === 'crack_gate'
            ? Math.sin(Math.min(1, 1 - dist / 160) * Math.PI) * 18
            : 0;
      }
    } else if (this.aiState === 'performing' && this.activeTarget) {
      this.performRemainingSec -= dt;
      this.speed = 0;
      this.liftPx =
        this.activeTarget.kind === 'drop_loot' || this.activeTarget.kind === 'crack_gate'
          ? 16 + Math.sin(this.performRemainingSec * 14) * 4
          : 0;
      if (this.performRemainingSec <= 0) {
        completed = this.activeTarget;
        if (this.activeTarget.kind !== 'taste_vehicle') {
          this.cooldownSec = this.maxCooldownSec;
        }
        this.activeTarget = null;
        this.liftPx = 0;
        this.aiState = 'follow';
      }
    } else if (this.aiState === 'distracting' && this.activeTarget) {
      this.distractRemainingSec -= dt;
      // Dance in playful circles around the distraction point.
      const angle = this.distractRemainingSec * 5.2;
      const targetX = this.activeTarget.x + Math.cos(angle) * 24;
      const targetY = this.activeTarget.y + Math.sin(angle) * 14;
      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1) {
        this.x += (dx / dist) * Math.min(dist, 150 * dt);
        this.y += (dy / dist) * Math.min(dist, 150 * dt);
        this.facing8 = resolveFacing8(dx, dy, this.facing8);
      }
      this.speed = 135;
      this.liftPx = Math.abs(Math.sin(angle * 2)) * 8;
      if (this.distractRemainingSec <= 0) {
        this.activeTarget = null;
        this.liftPx = 0;
        this.aiState = 'follow';
      }
    } else {
      this.follow(dt, playerX, playerY, playerVx, playerVy, speedBoost);
    }

    const distractionPos =
      this.aiState === 'distracting' ? { x: this.x, y: this.y } : null;

    return { completed, distractionPos };
  }

  /**
   * Keeps him company: he trails the hedgehog at its own pace, faster the further he has fallen back,
   * and lets it walk past him when it turns round instead of running through it.
   */
  private follow(dt: number, playerX: number, playerY: number, playerVx: number, playerVy: number, boost: number): void {
    this.liftPx = 0;
    const heading = Math.abs(playerVx) > 40 ? Math.sign(playerVx) : 0;
    this.headingSec = heading && heading !== -this.side ? this.headingSec + dt : 0;
    if (this.headingSec > CHANGE_SIDE_SEC) this.side = -heading;

    const dx = playerX + this.side * FOLLOW_X - this.x;
    const dy = playerY + FOLLOW_Y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 460) {
      // Catch up cleanly across tunnels or long sprints.
      this.x += dx;
      this.y += dy;
      this.speed = 0;
      return;
    }
    const pace = Math.hypot(playerVx, playerVy);
    const oncoming = pace > 40 && dist < 130 && dx * playerVx + dy * playerVy < 0;
    const going = this.speed > 1 ? dist > FOLLOW_STOP : dist > FOLLOW_START;
    const wanted = going && !oncoming ? Math.min(230, Math.max(48, pace + (dist - FOLLOW_START) * 2.6)) * boost : 0;
    this.speed += (wanted - this.speed) * (1 - Math.exp(-9 * dt));
    if (this.speed < 8) this.speed = 0;
    if (this.speed > 0) {
      this.idleSec = 0;
      this.aiState = 'follow';
      const step = Math.min(dist, this.speed * dt);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      if (dist > 6) this.facing8 = resolveSteadyFacing8(dx, dy, this.facing8);
    } else {
      this.idleSec += dt;
      this.aiState = this.idleSec > 4 ? 'chilling' : 'follow';
    }
  }

  public getSnapshot(save: BeutezugSaveData): StoneySnapshot {
    const cable = activeCableSpec(save);
    const stinkIntensity =
      this.aiState === 'distracting'
        ? 1
        : cable
          ? 0.85
          : this.aiState === 'performing'
            ? 0.7
            : 0.42;
    return {
      x: this.x,
      y: this.y,
      liftPx: this.liftPx,
      facing8: this.facing8,
      aiState: this.aiState,
      speed: this.speed,
      cooldownSec: this.cooldownSec,
      maxCooldownSec: this.maxCooldownSec,
      activeTarget: this.activeTarget,
      distractRemainingSec: this.distractRemainingSec,
      cableKickActive: Boolean(cable),
      cableAccentColor: cable?.accentColor ?? 0x99d98c,
      stinkIntensity,
      sayLine: this.sayLine
    };
  }
}
