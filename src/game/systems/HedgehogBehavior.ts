import reactionTiming from '../config/reactionTiming.json';
import curlTiming from '../config/curlTiming.json';
import { VisualFacing } from '../art/visualFacing';
import type { Direction8 } from '../config/gameConfig';

type ReactionClip = keyof typeof reactionTiming;

type CurlClip = keyof typeof curlTiming;
type CurlState = Exclude<CurlClip, 'curl_alert'>;

export type HedgehogBehaviorState =
  | CurlState
  | 'idle'
  | 'walk'
  | 'sniff'
  | 'look_around'
  | 'startled'
  | 'foraging';

export type HedgehogClipBase =
  | CurlClip
  | 'idle'
  | 'walk'
  | 'sniff'
  | ReactionClip
  | 'forage_sniff'
  | 'forage_scratch'
  | 'forage_rummage'
  | 'forage_probe'
  | 'forage_pull'
  | 'forage_reveal';

export type SniffSource = 'none' | 'manual' | 'ambient';

export const DIR8_RING: readonly Direction8[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

export function rotateDirection8(dir: Direction8, steps: number): Direction8 {
  const idx = DIR8_RING.indexOf(dir);
  const safeIdx = idx >= 0 ? idx : 4;
  const nextIdx = (((safeIdx + steps) % 8) + 8) % 8;
  return DIR8_RING[nextIdx] ?? 's';
}

/** Kürzester vorzeichenbehafteter Oktant-Abstand von `from` nach `to` (-4..+4). */
export function shortestOctantDelta(from: Direction8, to: Direction8): number {
  const a = DIR8_RING.indexOf(from);
  const b = DIR8_RING.indexOf(to);
  if (a < 0 || b < 0) return 0;
  let delta = b - a;
  if (delta > 4) delta -= 8;
  if (delta < -4) delta += 8;
  return delta;
}

export interface HedgehogBehaviorConfig {
  initialFacing8?: Direction8;
  stridePxPerCycle?: number;
  walkFrameCount?: number;
  idleFrameDurationsMs?: readonly number[];
  sniffFrameDurationsMs?: readonly number[];
  twitchFrameDurationsMs?: readonly number[];
  blockedStandstillGraceSeconds?: number;
  minExploreDistForAmbientSniffPx?: number;
  startledDurationSeconds?: number;
  startledCooldownSeconds?: number;
  seed?: number;
  autonomousBehaviorsEnabled?: boolean;
}

export interface HedgehogBehaviorInput {
  dtSeconds: number;
  isMovingInput: boolean;
  inputFacing8: Direction8;
  distanceMovedPx: number;
  targetSpeedPxPerSec: number;
  nearbyScent?: boolean;
}

export interface HedgehogBehaviorSnapshot {
  state: HedgehogBehaviorState;
  clip: HedgehogClipBase;
  frameIndex: number;
  frameCount: number;
  visualFacing8: Direction8;
  baseFacing8: Direction8;
  stridePhase: number;
  clipPhase: number;
  actualSpeedPxPerSec: number;
  sniffSource: SniffSource;
  twitchActive: boolean;
  isBlockedAgainstObstacle: boolean;
  strideStepWrapped: boolean;
}

const DEFAULT_IDLE_DURATIONS = [580, 420, 560, 440] as const;
const DEFAULT_SNIFF_DURATIONS = [115, 95, 85, 135, 90, 120] as const;
const BLOCKED_MOVE_EPSILON_PX = 0.15;

/**
 * Gemeinsame, engine-unabhängige Verhaltens- und Gangsteuerung für den Igel.
 *
 * Steuert streckenbasierte Walk-Phasen (ohne Foot-Sliding oder Wand-Laufen),
 * unmittelbare Zustandsübergänge mit Player-Input-Vorrang sowie dezente,
 * nicht-periodisch getaktete Tierverhalten (`look_around`, gelegentliches
 * Erkundungs-Schnüffeln, Ohrenzucken und kurzes `startled`).
 */
export class HedgehogBehaviorController {
  private readonly facingSmoother = new VisualFacing(120);
  private readonly blockedStandstillGraceSeconds: number;
  private readonly minExploreDistForAmbientSniffPx: number;
  private readonly startledDurationsMs: readonly number[];
  private readonly startledCooldownSeconds: number;

  private stridePxPerCycle: number;
  private walkFrameCount: number;
  private idleDurationsMs: readonly number[];
  private sniffDurationsMs: readonly number[];
  private readonly twitchDurationsMs: readonly number[];
  private autonomousBehaviorsEnabled: boolean;

  private rngState: number;
  private elapsedMs = 0;

  private state: HedgehogBehaviorState = 'idle';
  private baseFacing8: Direction8;
  private visualFacing8: Direction8;

  private stridePhase = 0;
  private clipElapsedMs = 0;
  private lastInputMoving = false;
  private blockedSeconds = 0;
  private isBlockedAgainstObstacle = false;
  private walkDistanceSinceRest = 0;
  private postWalkSettleSeconds = 0;

  private sniffRemainingSeconds = 0;
  private sniffSource: SniffSource = 'none';
  private pendingAmbientSniffDelaySeconds: number | null = null;
  private ambientSniffCooldownSeconds = 0;

  private twitchActive = false;
  private nextTwitchInSeconds: number;

  private lookAroundPhase: 0 | 1 | 2 = 0;
  private lookAroundSign: -1 | 1 = 1;
  private lookAroundTwoStep = false;
  private nextLookAroundInSeconds: number;

  private readonly dangerSources = new Set<string>();
  private defenseFacing: Direction8 | null = null;
  private startledCooldownSecondsRemaining = 0;

  private readonly snapshot: HedgehogBehaviorSnapshot;

  constructor(config: HedgehogBehaviorConfig = {}) {
    const initialFacing = config.initialFacing8 ?? 's';
    this.baseFacing8 = initialFacing;
    this.visualFacing8 = initialFacing;
    this.stridePxPerCycle = Math.max(8, config.stridePxPerCycle ?? 32);
    this.walkFrameCount = Math.max(1, config.walkFrameCount ?? 6);
    this.idleDurationsMs = config.idleFrameDurationsMs ?? DEFAULT_IDLE_DURATIONS;
    this.sniffDurationsMs = config.sniffFrameDurationsMs ?? DEFAULT_SNIFF_DURATIONS;
    this.twitchDurationsMs = config.twitchFrameDurationsMs ?? reactionTiming.react_ear;
    this.blockedStandstillGraceSeconds = config.blockedStandstillGraceSeconds ?? 0.08;
    this.minExploreDistForAmbientSniffPx = config.minExploreDistForAmbientSniffPx ?? 32;
    const startledTiming = reactionTiming.react_startled;
    const defaultStartledMs = startledTiming.reduce((sum, ms) => sum + ms, 0);
    const startledDuration = config.startledDurationSeconds;
    this.startledDurationsMs = startledDuration === undefined
      ? startledTiming
      : startledTiming.map(ms => ms * startledDuration * 1000 / defaultStartledMs);
    this.startledCooldownSeconds = config.startledCooldownSeconds ?? 4.5;
    this.autonomousBehaviorsEnabled = config.autonomousBehaviorsEnabled ?? true;
    this.rngState = (config.seed ?? 0x16e10006) >>> 0;
    if (this.rngState === 0) this.rngState = 0x16e10006;

    this.nextTwitchInSeconds = this.range(4.8, 8.6);
    this.nextLookAroundInSeconds = this.range(6.2, 11.2);

    this.snapshot = {
      state: 'idle',
      clip: 'idle',
      frameIndex: 0,
      frameCount: this.idleDurationsMs.length,
      visualFacing8: this.visualFacing8,
      baseFacing8: this.baseFacing8,
      stridePhase: 0,
      clipPhase: 0,
      actualSpeedPxPerSec: 0,
      sniffSource: 'none',
      twitchActive: false,
      isBlockedAgainstObstacle: false,
      strideStepWrapped: false
    };
  }

  public update(input: HedgehogBehaviorInput): HedgehogBehaviorSnapshot {
    const dt = Number.isFinite(input.dtSeconds) ? Math.max(0, input.dtSeconds) : 0;
    const dist = Number.isFinite(input.distanceMovedPx) ? Math.max(0, input.distanceMovedPx) : 0;
    this.elapsedMs += dt * 1000;

    if (this.ambientSniffCooldownSeconds > 0) {
      this.ambientSniffCooldownSeconds = Math.max(0, this.ambientSniffCooldownSeconds - dt);
    }
    if (this.startledCooldownSecondsRemaining > 0) {
      this.startledCooldownSecondsRemaining = Math.max(0, this.startledCooldownSecondsRemaining - dt);
    }

    if (this.isDefending) {
      this.advanceDefense(dt * 1000);
      return this.snapshot;
    }

    const actualSpeedPxPerSec = dt > 0 ? dist / dt : 0;
    let strideStepWrapped = false;

    if (input.isMovingInput) {
      this.lastInputMoving = true;
      this.cancelNonWalkActions();

      this.baseFacing8 = this.facingSmoother.resolve(input.inputFacing8, this.elapsedMs);
      this.visualFacing8 = this.baseFacing8;

      if (dist < BLOCKED_MOVE_EPSILON_PX) {
        this.blockedSeconds += dt;
        if (this.blockedSeconds >= this.blockedStandstillGraceSeconds) {
          this.isBlockedAgainstObstacle = true;
        }
      } else {
        this.blockedSeconds = 0;
        this.isBlockedAgainstObstacle = false;
        const prevHalf = Math.floor(this.stridePhase * 2);
        const rawNext = this.stridePhase + dist / this.stridePxPerCycle;
        const nextHalf = Math.floor(rawNext * 2);
        strideStepWrapped = nextHalf > prevHalf;
        this.stridePhase = rawNext % 1;
        this.walkDistanceSinceRest += dist;
      }

      if (this.isBlockedAgainstObstacle) {
        this.state = 'idle';
        this.writeSnapshot('idle', 0, this.idleDurationsMs.length, 0, actualSpeedPxPerSec, false);
        return this.snapshot;
      }

      this.state = 'walk';
      const walkIdx = Math.floor(this.stridePhase * this.walkFrameCount) % this.walkFrameCount;
      this.writeSnapshot(
        'walk',
        walkIdx,
        this.walkFrameCount,
        this.stridePhase,
        actualSpeedPxPerSec,
        strideStepWrapped
      );
      return this.snapshot;
    }

    // Kein Bewegungseingang -> ggf. Walk -> Idle sofort beenden
    this.lastInputMoving = false;
    this.blockedSeconds = 0;
    this.isBlockedAgainstObstacle = false;

    if (this.state === 'walk') {
      this.finishWalkToIdle(Boolean(input.nearbyScent));
    }

    if (this.updateReaction(dt * 1000, actualSpeedPxPerSec)) return this.snapshot;

    if (this.state === 'sniff') {
      this.sniffRemainingSeconds -= dt;
      this.clipElapsedMs += dt * 1000;
      if (this.sniffRemainingSeconds <= 0) {
        this.state = 'idle';
        this.sniffRemainingSeconds = 0;
        this.sniffSource = 'none';
        this.clipElapsedMs = 0;
        this.postWalkSettleSeconds = 0.25;
      } else {
        const res = frameAtElapsed(this.sniffDurationsMs, this.clipElapsedMs, true);
        this.writeSnapshot(
          'sniff',
          res.index,
          this.sniffDurationsMs.length,
          res.phase,
          actualSpeedPxPerSec,
          false
        );
        return this.snapshot;
      }
    }

    if (this.state === 'foraging') {
      this.snapshot.actualSpeedPxPerSec = actualSpeedPxPerSec;
      this.snapshot.strideStepWrapped = false;
      return this.snapshot;
    }

    // Standardzustand: 'idle' (ruhiges Atmen + seltene Mikro-Verhalten)
    if (this.postWalkSettleSeconds > 0) {
      this.postWalkSettleSeconds = Math.max(0, this.postWalkSettleSeconds - dt);
    }

    if (this.pendingAmbientSniffDelaySeconds !== null) {
      if (!this.autonomousBehaviorsEnabled) {
        this.pendingAmbientSniffDelaySeconds = null;
      } else {
        this.pendingAmbientSniffDelaySeconds -= dt;
        if (this.pendingAmbientSniffDelaySeconds <= 0) {
          this.pendingAmbientSniffDelaySeconds = null;
          this.triggerAmbientSniff();
          const res = frameAtElapsed(this.sniffDurationsMs, this.clipElapsedMs, true);
          this.writeSnapshot(
            'sniff',
            res.index,
            this.sniffDurationsMs.length,
            res.phase,
            actualSpeedPxPerSec,
            false
          );
          return this.snapshot;
        }
      }
    }

    if (
      this.autonomousBehaviorsEnabled &&
      this.postWalkSettleSeconds <= 0 &&
      this.pendingAmbientSniffDelaySeconds === null
    ) {
      this.nextTwitchInSeconds -= dt;
      this.nextLookAroundInSeconds -= dt;

      if (this.nextTwitchInSeconds <= 0) {
        this.nextTwitchInSeconds = this.range(4.8, 8.6);
        this.triggerIdleTwitch();
        return this.snapshot;
      }

      if (this.nextLookAroundInSeconds <= 0) {
        this.nextLookAroundInSeconds = this.range(6.2, 11.2);
        this.triggerLookAround();
        return this.snapshot;
      }
    }

    this.clipElapsedMs += dt * 1000;
    const idleRes = frameAtElapsed(this.idleDurationsMs, this.clipElapsedMs, true);
    this.writeSnapshot(
      'idle',
      idleRes.index,
      this.idleDurationsMs.length,
      idleRes.phase,
      actualSpeedPxPerSec,
      false
    );
    return this.snapshot;
  }

  public getSnapshot(): HedgehogBehaviorSnapshot {
    return this.snapshot;
  }

  public get isDefending(): boolean {
    return this.defenseFacing !== null;
  }

  /** Each predator (or QA) owns its signal until it explicitly clears it. */
  public setDangerActive(active: boolean, source = 'danger'): void {
    if (!active) {
      this.dangerSources.delete(source);
      if (this.dangerSources.size === 0 && this.state === 'curled_idle') {
        this.enterCurlClip('curl_out');
      }
      return;
    }

    this.dangerSources.add(source);
    if (this.state === 'curl_out') {
      // Match the openness of the current release pose before closing again.
      const matchingFrame = Math.max(0, curlTiming.curl_in.length - 2 - this.snapshot.frameIndex);
      this.enterCurlClip('curl_in', matchingFrame);
    } else if (!this.isDefending) {
      const facing = this.baseFacing8;
      this.triggerStartled(undefined, true);
      this.lastInputMoving = false;
      this.walkDistanceSinceRest = 0;
      this.blockedSeconds = 0;
      this.isBlockedAgainstObstacle = false;
      this.defenseFacing = facing;
      this.baseFacing8 = facing;
      this.visualFacing8 = facing;
      this.enterCurlClip('curl_alert');
    }
  }

  /** QA seeks the same clock and poses used by normal playback. */
  public stepDefenseFrame(direction: -1 | 1): void {
    if (!this.isDefending) return;
    const clip = this.snapshot.clip as CurlClip;
    const index = this.snapshot.frameIndex + direction;
    if (index >= 0 && index < curlTiming[clip].length) {
      this.enterCurlClip(clip, index);
    } else if (direction > 0 && clip === 'curled_idle') {
      if (this.dangerSources.size === 0) this.enterCurlClip('curl_out');
    } else if (direction > 0) {
      this.advanceDefense(curlTiming[clip].reduce((sum, ms) => sum + ms, 0) - this.clipElapsedMs);
    } else {
      const previous = {
        curl_alert: 'curl_alert',
        curl_in: 'curl_alert',
        curled_idle: 'curl_in',
        curl_out: 'curled_idle'
      } as const;
      const prior = previous[clip];
      this.enterCurlClip(prior, clip === 'curl_alert' ? 0 : curlTiming[prior].length - 1);
    }
  }

  private enterCurlClip(clip: CurlClip, index = 0): void {
    this.state = clip === 'curl_alert' ? 'startled' : clip;
    this.clipElapsedMs = curlTiming[clip].slice(0, index).reduce((sum, ms) => sum + ms, 0);
    this.syncCurlFrame(clip);
  }

  private syncCurlFrame(clip: CurlClip): void {
    const durations = curlTiming[clip];
    const frame = frameAtElapsed(durations, this.clipElapsedMs, false);
    this.writeSnapshot(clip, frame.index, durations.length, frame.phase, 0, false);
  }

  private advanceDefense(dtMs: number): void {
    if (dtMs <= 0) return;
    let remaining = dtMs;
    while (this.defenseFacing !== null) {
      const clip = this.snapshot.clip as CurlClip;
      if (clip === 'curled_idle') {
        if (this.dangerSources.size > 0) return;
        this.enterCurlClip('curl_out');
        continue;
      }
      this.clipElapsedMs += remaining;
      const total = curlTiming[clip].reduce((sum, ms) => sum + ms, 0);
      if (this.clipElapsedMs < total) {
        this.syncCurlFrame(clip);
        return;
      }
      remaining = this.clipElapsedMs - total;
      if (clip === 'curl_out') {
        this.reset(this.defenseFacing);
        this.postWalkSettleSeconds = 0.35;
        return;
      }
      this.enterCurlClip(clip === 'curl_alert' ? 'curl_in' : 'curled_idle');
    }
  }

  public triggerManualSniff(durationSeconds = 2.4): void {
    if (this.isDefending) return;
    this.twitchActive = false;
    this.lookAroundPhase = 0;
    this.pendingAmbientSniffDelaySeconds = null;
    this.visualFacing8 = this.baseFacing8;
    this.state = 'sniff';
    this.sniffSource = 'manual';
    this.sniffRemainingSeconds = Math.max(0.2, durationSeconds);
    this.clipElapsedMs = 0;
    this.syncCurrentFrameImmediate();
  }

  public triggerAmbientSniff(durationSeconds?: number): void {
    if (this.isDefending) return;
    this.twitchActive = false;
    this.lookAroundPhase = 0;
    this.pendingAmbientSniffDelaySeconds = null;
    this.visualFacing8 = this.baseFacing8;
    this.state = 'sniff';
    this.sniffSource = 'ambient';
    this.sniffRemainingSeconds = Math.max(0.4, durationSeconds ?? this.range(1.25, 2.05));
    this.ambientSniffCooldownSeconds = this.range(6.5, 11.5);
    this.clipElapsedMs = 0;
    this.syncCurrentFrameImmediate();
  }

  public triggerLookAround(turnSign?: -1 | 1, force = false): boolean {
    if (this.isDefending || (this.lastInputMoving && !force)) return false;
    this.cancelNonWalkActions();
    this.lookAroundSign = turnSign ?? (this.nextRandom() < 0.5 ? -1 : 1);
    this.lookAroundPhase = 1;
    this.lookAroundTwoStep = turnSign === undefined && (force || this.nextRandom() < 0.35);
    this.state = 'look_around';
    this.clipElapsedMs = 0;
    this.syncCurrentFrameImmediate();
    return true;
  }

  public triggerStartled(threatDir?: Direction8, force = false): boolean {
    if (this.isDefending) return false;
    if (!force && (this.lastInputMoving || this.startledCooldownSecondsRemaining > 0 || this.state === 'startled')) {
      return false;
    }

    if (threatDir) {
      const delta = shortestOctantDelta(this.baseFacing8, threatDir);
      const clamped = Math.max(-2, Math.min(2, delta));
      this.baseFacing8 = rotateDirection8(this.baseFacing8, clamped);
      this.visualFacing8 = this.baseFacing8;
    } else {
      this.visualFacing8 = this.baseFacing8;
    }

    this.twitchActive = false;
    this.lookAroundPhase = 0;
    this.pendingAmbientSniffDelaySeconds = null;
    this.sniffSource = 'none';
    this.sniffRemainingSeconds = 0;

    this.state = 'startled';
    this.startledCooldownSecondsRemaining = this.startledCooldownSeconds;
    this.clipElapsedMs = 0;
    this.syncCurrentFrameImmediate();
    return true;
  }

  public triggerIdleTwitch(): void {
    if (this.isDefending) return;
    this.lookAroundPhase = 0;
    this.pendingAmbientSniffDelaySeconds = null;
    this.sniffSource = 'none';
    this.sniffRemainingSeconds = 0;
    this.visualFacing8 = this.baseFacing8;
    this.state = 'idle';
    this.twitchActive = true;
    this.clipElapsedMs = 0;
    this.syncCurrentFrameImmediate();
  }

  public setFacing8(dir: Direction8): void {
    if (this.isDefending) return;
    this.baseFacing8 = dir;
    this.visualFacing8 = dir;
    this.snapshot.baseFacing8 = dir;
    this.snapshot.visualFacing8 = dir;
  }

  /** Übernimmt eine aktiv gesteuerte Suchpose (v7.1) ohne autonome Idle-Timer auszulösen. */
  public applyForagePose(pose: {
    clip: HedgehogClipBase;
    frameIndex: number;
    frameCount: number;
    clipPhase: number;
    facing8: Direction8;
  }): HedgehogBehaviorSnapshot {
    if (this.isDefending) return this.snapshot;
    this.cancelNonWalkActions();
    this.lastInputMoving = false;
    this.blockedSeconds = 0;
    this.isBlockedAgainstObstacle = false;
    this.state = 'foraging';
    this.baseFacing8 = pose.facing8;
    this.visualFacing8 = pose.facing8;
    this.writeSnapshot(pose.clip, pose.frameIndex, Math.max(1, pose.frameCount), pose.clipPhase, 0, false);
    return this.snapshot;
  }

  /** Beendet eine aktive Suchsequenz ruhig zurück in `idle` mit natürlicher Nachruhephase. */
  public endForageToIdle(facing8?: Direction8): HedgehogBehaviorSnapshot {
    if (this.isDefending) return this.snapshot;
    if (facing8) {
      this.baseFacing8 = facing8;
      this.visualFacing8 = facing8;
    } else {
      this.visualFacing8 = this.baseFacing8;
    }
    this.state = 'idle';
    this.clipElapsedMs = 0;
    this.postWalkSettleSeconds = 0.4;
    this.lastInputMoving = false;
    this.writeSnapshot('idle', 0, this.idleDurationsMs.length, 0, 0, false);
    return this.snapshot;
  }

  public setAutonomousBehaviorsEnabled(enabled: boolean): void {
    this.autonomousBehaviorsEnabled = enabled;
    if (!enabled) {
      this.pendingAmbientSniffDelaySeconds = null;
    }
  }

  public isAutonomousBehaviorsEnabled(): boolean {
    return this.autonomousBehaviorsEnabled;
  }

  public setStridePxPerCycle(px: number): void {
    if (Number.isFinite(px) && px >= 8) {
      this.stridePxPerCycle = px;
    }
  }

  public getStridePxPerCycle(): number {
    return this.stridePxPerCycle;
  }

  public setAnimationDurations(opts: {
    idle?: readonly number[];
    sniff?: readonly number[];
    walkFrameCount?: number;
  }): void {
    if (opts.idle && opts.idle.length > 0) this.idleDurationsMs = opts.idle;
    if (opts.sniff && opts.sniff.length > 0) this.sniffDurationsMs = opts.sniff;
    if (opts.walkFrameCount && opts.walkFrameCount > 0) this.walkFrameCount = opts.walkFrameCount;
  }

  public landAfterClimb(facing8: Direction8): void {
    this.facingSmoother.reset();
    this.stridePhase = 0;
    this.reset(facing8);
  }

  public reset(facing8?: Direction8): void {
    this.defenseFacing = null;
    this.dangerSources.clear();
    if (facing8) {
      this.baseFacing8 = facing8;
      this.visualFacing8 = facing8;
    } else {
      this.visualFacing8 = this.baseFacing8;
    }
    this.state = 'idle';
    this.clipElapsedMs = 0;
    this.blockedSeconds = 0;
    this.isBlockedAgainstObstacle = false;
    this.lastInputMoving = false;
    this.walkDistanceSinceRest = 0;
    this.postWalkSettleSeconds = 0;
    this.sniffRemainingSeconds = 0;
    this.sniffSource = 'none';
    this.pendingAmbientSniffDelaySeconds = null;
    this.twitchActive = false;
    this.lookAroundPhase = 0;
    this.writeSnapshot('idle', 0, this.idleDurationsMs.length, 0, 0, false);
  }

  private finishWalkToIdle(nearbyScent: boolean): void {
    this.state = 'idle';
    this.clipElapsedMs = 0;
    this.postWalkSettleSeconds = 0.45;
    if (
      this.autonomousBehaviorsEnabled &&
      this.walkDistanceSinceRest >= this.minExploreDistForAmbientSniffPx &&
      this.ambientSniffCooldownSeconds <= 0
    ) {
      const chance = nearbyScent ? 0.8 : 0.55;
      if (this.nextRandom() < chance) {
        this.pendingAmbientSniffDelaySeconds = this.range(0.55, 1.35);
      }
    }
    this.walkDistanceSinceRest = 0;
  }

  private cancelNonWalkActions(): void {
    this.sniffRemainingSeconds = 0;
    this.sniffSource = 'none';
    this.pendingAmbientSniffDelaySeconds = null;
    this.twitchActive = false;
    this.lookAroundPhase = 0;
    this.postWalkSettleSeconds = 0;
  }

  private getReactionClip(): ReactionClip | null {
    if (this.isDefending) return null;
    if (this.state === 'startled') return 'react_startled';
    if (this.state === 'look_around') {
      const sign = this.lookAroundPhase === 2 ? -this.lookAroundSign : this.lookAroundSign;
      return sign < 0 ? 'react_glance_left' : 'react_glance_right';
    }
    return this.twitchActive ? 'react_ear' : null;
  }

  private reactionDurations(clip: ReactionClip): readonly number[] {
    if (clip === 'react_startled') return this.startledDurationsMs;
    if (clip === 'react_ear') return this.twitchDurationsMs;
    return reactionTiming[clip];
  }

  private updateReaction(deltaMs: number, speed: number): boolean {
    let clip = this.getReactionClip();
    if (!clip) return false;
    this.clipElapsedMs += deltaMs;
    let durations = this.reactionDurations(clip);
    let frame = frameAtElapsed(durations, this.clipElapsedMs, false);
    if (frame.finished && this.lookAroundPhase === 1 && this.lookAroundTwoStep) {
      this.lookAroundPhase = 2;
      this.clipElapsedMs -= durations.reduce((sum, ms) => sum + ms, 0);
      clip = clip === 'react_glance_left' ? 'react_glance_right' : 'react_glance_left';
      durations = this.reactionDurations(clip);
      frame = frameAtElapsed(durations, this.clipElapsedMs, false);
    }

    if (frame.finished) {
      this.state = 'idle';
      this.twitchActive = false;
      this.lookAroundPhase = 0;
      this.visualFacing8 = this.baseFacing8;
      this.clipElapsedMs = 0;
      if (clip === 'react_startled') this.postWalkSettleSeconds = 0.35;
      return false;
    }

    const looking = this.state === 'look_around' && frame.index >= 2 && frame.index <= 4;
    const lookStep = clip === 'react_glance_left' ? -1 : 1;
    this.visualFacing8 = looking ? rotateDirection8(this.baseFacing8, lookStep) : this.baseFacing8;
    this.writeSnapshot(clip, frame.index, durations.length, frame.phase, speed, false);
    return true;
  }

  public stepReactionFrame(delta: -1 | 1): boolean {
    let clip = this.getReactionClip();
    if (!clip) return false;
    let target = this.snapshot.frameIndex + delta;
    if (target < 0 && this.lookAroundPhase === 2) {
      this.lookAroundPhase = 1;
      clip = this.lookAroundSign < 0 ? 'react_glance_left' : 'react_glance_right';
      target = this.reactionDurations(clip).length - 1;
    }
    const durations = this.reactionDurations(clip);
    target = Math.max(0, target);
    this.clipElapsedMs = durations.slice(0, target).reduce((sum, ms) => sum + ms, 0);
    this.syncCurrentFrameImmediate();
    return true;
  }

  private syncCurrentFrameImmediate(): void {
    if (this.state === 'sniff') {
      this.writeSnapshot('sniff', 0, this.sniffDurationsMs.length, 0, 0, false);
    } else if (!this.updateReaction(0, 0)) {
      this.writeSnapshot('idle', 0, this.idleDurationsMs.length, 0, 0, false);
    }
  }

  private writeSnapshot(
    clip: HedgehogClipBase,
    frameIndex: number,
    frameCount: number,
    clipPhase: number,
    actualSpeedPxPerSec: number,
    strideStepWrapped: boolean
  ): void {
    this.snapshot.state = this.state;
    this.snapshot.clip = clip;
    this.snapshot.frameIndex = frameIndex;
    this.snapshot.frameCount = frameCount;
    this.snapshot.visualFacing8 = this.visualFacing8;
    this.snapshot.baseFacing8 = this.baseFacing8;
    this.snapshot.stridePhase = this.stridePhase;
    this.snapshot.clipPhase = clipPhase;
    this.snapshot.actualSpeedPxPerSec = actualSpeedPxPerSec;
    this.snapshot.sniffSource = this.sniffSource;
    this.snapshot.twitchActive = this.twitchActive;
    this.snapshot.isBlockedAgainstObstacle = this.isBlockedAgainstObstacle;
    this.snapshot.strideStepWrapped = strideStepWrapped;
  }

  private nextRandom(): number {
    this.rngState = (Math.imul(this.rngState, 1664525) + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private range(min: number, max: number): number {
    return min + (max - min) * this.nextRandom();
  }
}

function frameAtElapsed(
  durations: readonly number[],
  elapsedMs: number,
  loop: boolean
): { index: number; phase: number; finished: boolean } {
  const count = durations.length;
  if (count === 0) return { index: 0, phase: 0, finished: !loop };

  let total = 0;
  for (let i = 0; i < count; i++) {
    total += Math.max(1, durations[i] ?? 100);
  }
  if (total <= 0) return { index: 0, phase: 0, finished: !loop };

  if (!loop && elapsedMs >= total) {
    return { index: count - 1, phase: 1, finished: true };
  }

  const mod = loop ? ((elapsedMs % total) + total) % total : Math.max(0, elapsedMs);
  let acc = 0;
  for (let i = 0; i < count; i++) {
    acc += Math.max(1, durations[i] ?? 100);
    if (mod < acc) {
      return { index: i, phase: mod / total, finished: false };
    }
  }
  return { index: count - 1, phase: mod / total, finished: !loop };
}
