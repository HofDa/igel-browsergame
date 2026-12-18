import { GAME_CONFIG, type Direction8 } from '../config/gameConfig';
import type { MartenCoopMapConfig, WorldPoint, WorldRect } from '../config/worldData';
import type { DogStoryAnim, StoryDogController } from './SuburbanHazards';
import type {
  IWildlifeStoryEvent,
  StoryEventLifecycle,
  StoryEventPersistenceRecord,
  StoryEventSnapshot,
  StoryEventTickResult,
  StoryEventTriggerContext,
  StoryEventUpdateContext,
  StoryNpcTargetDebug,
  StorySoundEmitterDebug,
  StorySoundEvent,
  StorySoundKind,
  StoryWaypointDebug
} from './WildlifeStoryEvents';

export const MARTEN_COOP_EVENT_ID = 'marten_chicken_coop';
/** The fox raid at the same coop: the fox's only appearance in the whole journey. */
export const FOX_COOP_EVENT_ID = 'fox_chicken_coop';

/** Which animal raids the coop. Both follow the same choreography; the fox cannot climb. */
export type CoopRaider = 'marten' | 'fox';

export const MARTEN_COOP_PHASES = [
  'MARTEN_APPROACH',
  'MARTEN_ENTER_COOP',
  'CHICKEN_ALARM',
  'DOG_WAKE_UP',
  'MARTEN_ESCAPE',
  'DOG_CHASE',
  'EGG_DROP',
  'MARTEN_REACH_REFUGE',
  'DOG_BARK',
  'DOG_RETURN',
  'RESTORE_NPC_BEHAVIOR',
  'COMPLETE'
] as const;

export type MartenCoopPhase = (typeof MARTEN_COOP_PHASES)[number] | 'INACTIVE';

export type MartenAnimClip = 'idle' | 'walk' | 'run' | 'jump' | 'lie' | 'rest';
export type HenAnimClip = 'rest' | 'idle' | 'walk' | 'peck';
export type BrokenEggState = 'none' | 'carried' | 'falling' | 'cracking' | 'available' | 'consumed' | 'decayed';

export interface MartenActorState {
  visible: boolean;
  x: number;
  y: number;
  facing: Direction8;
  anim: MartenAnimClip;
  carryingEgg: boolean;
  climbLiftPx: number;
  alpha: number;
  mode: 'hidden' | 'scripted' | 'ambient';
  raider: CoopRaider;
}

export interface HenActorState {
  id: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  facing: Direction8;
  anim: HenAnimClip;
  alarmed: boolean;
  panicLevel: number;
  flapOffsetPx: number;
  featherBurstCounter: number;
}

export interface EggActorState {
  state: BrokenEggState;
  x: number;
  y: number;
  heightPx: number;
  rotation: number;
  crackProgress: number;
  remainingDecaySeconds: number;
  maxDecaySeconds: number;
}

export interface MartenCoopRenderState {
  coopPosition: WorldPoint;
  coopClosed: boolean;
  coopInteriorRustle: number;
  marten: MartenActorState;
  hens: readonly HenActorState[];
  egg: EggActorState;
  dogUnderOverride: boolean;
}

export interface BrokenEggQuery {
  available: boolean;
  x: number;
  y: number;
  scentRadius: number;
  interactRadius: number;
  remainingDecaySeconds: number;
}

export interface MartenCoopTimingConfig {
  martenSneakSpeed: number;
  martenEscapeSpeed: number;
  dogApproachSpeed: number;
  dogChaseSpeed: number;
  dogReturnSpeed: number;
  enterCoopSeconds: number;
  chickenAlarmSeconds: number;
  dogWakeDurationSeconds: number;
  eggDropAnimationSeconds: number;
  martenClimbSeconds: number;
  dogBarkAtRefugeSeconds: number;
  eggScentRadius: number;
  eggInteractRadius: number;
  eggDecaySeconds: number;
  phaseTimeouts: Readonly<Record<Exclude<MartenCoopPhase, 'INACTIVE' | 'RESTORE_NPC_BEHAVIOR' | 'COMPLETE'>, number>>;
}

const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

function dirFromVec(dx: number, dy: number, fallback: Direction8): Direction8 {
  if (Math.hypot(dx, dy) < 1e-3) return fallback;
  const angle = Math.atan2(dy, dx);
  return DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8] ?? fallback;
}

function dist(a: WorldPoint, b: WorldPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointNearRect(px: number, py: number, rect: WorldRect, margin: number): boolean {
  return (
    px >= rect.x - margin &&
    px <= rect.x + rect.width + margin &&
    py >= rect.y - margin &&
    py <= rect.y + rect.height + margin
  );
}

function rectMatchesCoop(rect: WorldRect, coop: WorldRect): boolean {
  return (
    Math.abs(rect.x - coop.x) < 4 &&
    Math.abs(rect.y - coop.y) < 4 &&
    Math.abs(rect.width - coop.width) < 4
  );
}

interface MoveResult {
  x: number;
  y: number;
  facing: Direction8;
  arrived: boolean;
  movedDist: number;
  blocked: boolean;
}

/**
 * Lightweight, deterministic movement steering with solid-obstacle sliding and gentle
 * player-avoidance so neither the hedgehog standing in front of the coop nor a wall corner
 * can softlock a scripted animal.
 */
function stepActorWithAvoidance(
  pos: WorldPoint,
  target: WorldPoint,
  speed: number,
  dt: number,
  facing: Direction8,
  colliders: readonly WorldRect[],
  coopCollider: WorldRect,
  ignoreCoop: boolean,
  playerPos: WorldPoint | null,
  stuckSeconds: number,
  actorRadius = 11
): MoveResult {
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= 6) {
    return { x: target.x, y: target.y, facing, arrived: true, movedDist: distance, blocked: false };
  }

  const step = Math.min(distance, speed * dt);
  const baseAngle = Math.atan2(dy, dx);
  const dodgeBias = stuckSeconds > 0.7 ? (Math.floor(stuckSeconds * 2) % 2 === 0 ? 1 : -1) : 1;
  const candidateAngles = [
    0,
    0.42 * dodgeBias,
    -0.42 * dodgeBias,
    0.85 * dodgeBias,
    -0.85 * dodgeBias,
    1.28 * dodgeBias,
    -1.28 * dodgeBias
  ];

  const isBlocked = (nx: number, ny: number, checkPlayer: boolean): boolean => {
    for (const r of colliders) {
      if (ignoreCoop && rectMatchesCoop(r, coopCollider)) continue;
      if (pointNearRect(nx, ny, r, actorRadius)) {
        return true;
      }
    }
    if (checkPlayer && playerPos) {
      const pd = Math.hypot(nx - playerPos.x, ny - playerPos.y);
      const currPd = Math.hypot(pos.x - playerPos.x, pos.y - playerPos.y);
      // Avoid walking directly into the player, unless already overlapping (then steer out!)
      if (pd < 20 && pd < currPd + 0.5) {
        return true;
      }
    }
    return false;
  };

  // First try respecting both solid colliders and player personal space
  for (const offset of candidateAngles) {
    const angle = baseAngle + offset;
    const nx = pos.x + Math.cos(angle) * step;
    const ny = pos.y + Math.sin(angle) * step;
    if (!isBlocked(nx, ny, true)) {
      const moved = Math.hypot(nx - pos.x, ny - pos.y);
      return {
        x: nx,
        y: ny,
        facing: dirFromVec(nx - pos.x, ny - pos.y, facing),
        arrived: Math.hypot(target.x - nx, target.y - ny) <= 7,
        movedDist: moved,
        blocked: false
      };
    }
  }

  // If the player completely wedges a narrow gap, squeeze politely past the player while still respecting solid walls
  for (const offset of candidateAngles) {
    const angle = baseAngle + offset;
    const nx = pos.x + Math.cos(angle) * step;
    const ny = pos.y + Math.sin(angle) * step;
    if (!isBlocked(nx, ny, false)) {
      const moved = Math.hypot(nx - pos.x, ny - pos.y);
      return {
        x: nx,
        y: ny,
        facing: dirFromVec(nx - pos.x, ny - pos.y, facing),
        arrived: Math.hypot(target.x - nx, target.y - ny) <= 7,
        movedDist: moved,
        blocked: false
      };
    }
  }

  return {
    x: pos.x,
    y: pos.y,
    facing: dirFromVec(dx, dy, facing),
    arrived: false,
    movedDist: 0,
    blocked: true
  };
}

/**
 * Wildlife Story Event 001 – „Der nächtliche Eierdieb“
 *
 * Autonomous, non-blocking, text-free ecological world event:
 * Stone marten slips into an unclosed chicken coop -> hens raise alarm -> sleeping backyard dog
 * wakes and pursues -> marten flees with an egg, drops it mid-chase -> egg breaks into a rare
 * opportunistic food resource (`brokenChickenEgg`) -> marten climbs a tree out of reach -> dog barks
 * briefly and returns home -> all NPCs reliably restore normal AI -> coop closes next morning.
 */
export class MartenChickenCoopEvent implements IWildlifeStoryEvent {
  public readonly id: string;
  public readonly title: string;
  public readonly incompatibleEventIds: readonly string[] = [];
  /**
   * The fox variant slips into the hedge instead of climbing a tree and never comes back,
   * so the fox appears exactly once in the journey.
   */
  public readonly raider: CoopRaider;

  private readonly map: MartenCoopMapConfig;
  private readonly cfg: MartenCoopTimingConfig;
  private readonly dog: StoryDogController | null;

  private lifecycle: StoryEventLifecycle = 'INACTIVE';
  private phase: MartenCoopPhase = 'INACTIVE';
  private phaseElapsed = 0;
  private totalElapsed = 0;
  private completed = false;
  private coopClosed = false;
  private coopInteriorRustle = 0;

  // Sub-phase progress trackers
  private approachSubStage: 'to_approach' | 'to_entrance' = 'to_approach';
  private dogWakeBarked = false;
  private dogWakePhase: 'rising' | 'barking' | 'running' = 'rising';
  private martenReachedTree = false;
  private dogReachedStop = false;
  private eggFallOrigin: WorldPoint;
  /** Height the egg falls from: the raider's mouth above the ground. */
  private eggFallHeight = 14;
  private martenStuckSeconds = 0;
  private dogStuckSeconds = 0;

  // Sound cadence accumulators
  private martenStepTimer = 0;
  private henSoundTimer = 0;
  private dogBarkTimer = 0;
  private fadeSoundEmitted = false;
  private recentSoundEmitters: Array<StorySoundEmitterDebug & { ttl: number }> = [];

  // Ambient post-event marten state (reappears naturally after event completes!)
  private ambientCooldown = 22;
  private ambientStage: 'waiting' | 'prowling' | 'fleeing' = 'waiting';
  private ambientTarget: WorldPoint;

  // Actor states (read by renderer)
  private marten: MartenActorState;
  private dogPos: WorldPoint;
  private dogFacing: Direction8 = 'w';
  private dogAnim: DogStoryAnim = 'rest';
  private dogBarking = false;
  private hens: HenActorState[];
  private egg: EggActorState;

  // Active debug targets
  private activeNpcTargets: StoryNpcTargetDebug[] = [];

  constructor(
    map: MartenCoopMapConfig,
    dog: StoryDogController | null,
    configOverrides?: Partial<MartenCoopTimingConfig>,
    raider: CoopRaider = 'marten'
  ) {
    this.raider = raider;
    this.id = raider === 'fox' ? FOX_COOP_EVENT_ID : MARTEN_COOP_EVENT_ID;
    this.title = raider === 'fox' ? 'Der Fuchs am Hühnerstall' : 'Der nächtliche Eierdieb';
    this.map = map;
    this.dog = dog;
    const defaults = GAME_CONFIG.storyEvents.martenChickenCoop;
    this.cfg = {
      ...defaults,
      ...configOverrides,
      phaseTimeouts: {
        ...defaults.phaseTimeouts,
        ...(configOverrides?.phaseTimeouts ?? {})
      }
    };

    this.eggFallOrigin = { ...map.waypoints.eggDropPoint };
    this.ambientTarget = { ...map.waypoints.martenEscapePoint };
    this.dogPos = { ...map.waypoints.dogRestPoint };

    this.marten = this.createHiddenMartenState();
    this.hens = this.createInitialHens();
    this.egg = this.createEmptyEggState();
  }

  public getLifecycle(): StoryEventLifecycle {
    return this.lifecycle;
  }

  public getPhase(): MartenCoopPhase {
    return this.phase;
  }

  public isCompleted(): boolean {
    return this.completed;
  }

  public isRunning(): boolean {
    return this.lifecycle === 'STARTING' || this.lifecycle === 'RUNNING';
  }

  public isCoopClosed(): boolean {
    return this.coopClosed;
  }

  public getRenderState(): MartenCoopRenderState {
    return {
      coopPosition: this.map.coopPosition,
      coopClosed: this.coopClosed,
      coopInteriorRustle: this.coopInteriorRustle,
      marten: { ...this.marten },
      hens: this.hens.map((h) => ({ ...h })),
      egg: { ...this.egg },
      dogUnderOverride: Boolean(this.dog?.isUnderStoryOverride())
    };
  }

  public getEggQuery(): BrokenEggQuery {
    return {
      available: this.egg.state === 'available',
      x: this.egg.x,
      y: this.egg.y,
      scentRadius: this.cfg.eggScentRadius,
      interactRadius: this.cfg.eggInteractRadius,
      remainingDecaySeconds: this.egg.remainingDecaySeconds
    };
  }

  public consumeEgg(): boolean {
    if (this.egg.state !== 'available') {
      return false;
    }
    this.egg.state = 'consumed';
    this.egg.remainingDecaySeconds = 0;
    return true;
  }

  public spawnBrokenEggForQa(position?: WorldPoint): void {
    const pt = position ?? this.map.waypoints.eggDropPoint;
    this.egg = {
      state: 'available',
      x: pt.x,
      y: pt.y,
      heightPx: 0,
      rotation: 0,
      crackProgress: 1,
      remainingDecaySeconds: this.cfg.eggDecaySeconds,
      maxDecaySeconds: this.cfg.eggDecaySeconds
    };
  }

  public canTrigger(ctx: StoryEventTriggerContext): boolean {
    if (this.completed || this.isRunning()) return false;
    if (this.coopClosed || !ctx.coopAccessible) return false;
    if (!ctx.npcsAvailable) return false;
    if (this.dog?.isUnderStoryOverride()) return false;

    // Must be late dusk (after 20:30) or night
    const isNightOrLateDusk =
      ctx.nightPhase === 'NIGHT' ||
      (ctx.nightPhase === 'DUSK' && ctx.elapsedNightMinutes >= 30);
    if (!isNightOrLateDusk) return false;

    // Player must be in the relevant suburban garden region
    if (!this.map.triggerZones.includes(ctx.playerZone)) {
      return false;
    }

    if (this.lifecycle === 'INACTIVE') {
      this.lifecycle = 'ELIGIBLE';
    }
    return true;
  }

  public start(force = false): boolean {
    if (!force && (this.completed || this.isRunning() || this.coopClosed)) {
      return false;
    }

    if (force) {
      this.completed = false;
      this.coopClosed = false;
    }

    if (this.dog && !this.dog.beginStoryOverride(this.id)) {
      return false;
    }

    this.lifecycle = 'STARTING';
    this.totalElapsed = 0;
    this.egg = this.createEmptyEggState();
    this.hens = this.createInitialHens();
    this.dogPos = { ...this.map.waypoints.dogRestPoint };
    this.dogFacing = 'w';
    this.dogAnim = 'rest';
    this.dogBarking = false;
    this.dog?.applyStoryPose(
      { x: this.dogPos.x, y: this.dogPos.y, facing: this.dogFacing, anim: 'rest', barking: false },
      0
    );

    this.enterPhase('MARTEN_APPROACH');
    this.lifecycle = 'RUNNING';
    return true;
  }

  public skipToPhase(targetPhase?: string): boolean {
    if (!this.isRunning()) {
      this.start(true);
    }

    const phaseList = MARTEN_COOP_PHASES;
    let nextPhase: MartenCoopPhase;
    if (targetPhase && (phaseList as readonly string[]).includes(targetPhase)) {
      nextPhase = targetPhase as MartenCoopPhase;
    } else {
      const idx = phaseList.indexOf(this.phase as (typeof MARTEN_COOP_PHASES)[number]);
      nextPhase = phaseList[Math.min(phaseList.length - 1, Math.max(0, idx + 1))] ?? 'COMPLETE';
    }

    // Position actors coherently for the skipped-to phase so jumping works from anywhere!
    const wp = this.map.waypoints;
    switch (nextPhase) {
      case 'MARTEN_APPROACH':
        this.marten = this.createScriptedMartenAt(wp.martenEntryPoint, 's', 'walk', false);
        this.dogPos = { ...wp.dogRestPoint };
        this.dogAnim = 'rest';
        this.egg = this.createEmptyEggState();
        break;
      case 'MARTEN_ENTER_COOP':
        this.marten = this.createScriptedMartenAt(wp.coopEntrance, 'n', 'walk', false);
        this.marten.visible = false;
        this.dogPos = { ...wp.dogRestPoint };
        this.dogAnim = 'rest';
        break;
      case 'CHICKEN_ALARM':
        this.marten = this.createScriptedMartenAt(wp.coopEntrance, 'n', 'idle', false);
        this.marten.visible = false;
        this.dogPos = { ...wp.dogRestPoint };
        this.dogAnim = 'rest';
        break;
      case 'DOG_WAKE_UP':
        this.marten = this.createScriptedMartenAt(wp.coopEntrance, 's', 'idle', false);
        this.marten.visible = false;
        this.dogPos = { ...wp.dogRestPoint };
        break;
      case 'MARTEN_ESCAPE':
        this.marten = this.createScriptedMartenAt(wp.coopEntrance, 'sw', 'run', true);
        this.dogPos = {
          x: (wp.dogRestPoint.x + wp.coopEntrance.x) * 0.5,
          y: (wp.dogRestPoint.y + wp.coopEntrance.y) * 0.5
        };
        break;
      case 'DOG_CHASE':
        this.marten = this.createScriptedMartenAt(wp.martenExitPoint, 'w', 'run', true);
        this.dogPos = {
          x: wp.martenExitPoint.x + 28,
          y: wp.martenExitPoint.y + 72
        };
        break;
      case 'EGG_DROP':
        this.marten = this.createScriptedMartenAt(wp.eggDropPoint, 'w', 'run', true);
        this.dogPos = { x: wp.eggDropPoint.x + 56, y: wp.eggDropPoint.y + 24 };
        break;
      case 'MARTEN_REACH_REFUGE':
        this.marten = this.createScriptedMartenAt(
          { x: (wp.eggDropPoint.x + wp.martenEscapePoint.x) * 0.5, y: wp.eggDropPoint.y },
          'w',
          'run',
          false
        );
        this.dogPos = { x: wp.eggDropPoint.x + 18, y: wp.eggDropPoint.y + 16 };
        if (this.egg.state === 'none' || this.egg.state === 'carried') {
          this.spawnBrokenEggForQa(wp.eggDropPoint);
        }
        break;
      case 'DOG_BARK':
        this.marten = this.createHiddenMartenState();
        this.dogPos = { ...wp.dogChaseStopPoint };
        this.dogFacing = dirFromVec(
          wp.martenEscapePoint.x - wp.dogChaseStopPoint.x,
          wp.martenEscapePoint.y - wp.dogChaseStopPoint.y,
          'nw'
        );
        if (this.egg.state === 'none' || this.egg.state === 'carried') {
          this.spawnBrokenEggForQa(wp.eggDropPoint);
        }
        break;
      case 'DOG_RETURN':
        this.marten = this.createHiddenMartenState();
        this.dogPos = { ...wp.dogChaseStopPoint };
        if (this.egg.state === 'none' || this.egg.state === 'carried') {
          this.spawnBrokenEggForQa(wp.eggDropPoint);
        }
        break;
      case 'RESTORE_NPC_BEHAVIOR':
      case 'COMPLETE':
        this.marten = this.createHiddenMartenState();
        this.dogPos = { ...wp.dogRestPoint };
        if (this.egg.state === 'none' || this.egg.state === 'carried') {
          this.spawnBrokenEggForQa(wp.eggDropPoint);
        }
        break;
    }

    this.enterPhase(nextPhase);
    if (nextPhase === 'RESTORE_NPC_BEHAVIOR' || nextPhase === 'COMPLETE') {
      this.finishAndRestoreNpcs();
    }
    return true;
  }

  public update(deltaSeconds: number, ctx: StoryEventUpdateContext): StoryEventTickResult {
    const dt = Math.min(0.1, Math.max(0, deltaSeconds));
    const sounds: StorySoundEvent[] = [];
    let stateChanged = false;
    let persistRequested = false;

    // Decay debug sound emitter visuals
    for (let i = this.recentSoundEmitters.length - 1; i >= 0; i--) {
      this.recentSoundEmitters[i]!.ttl -= dt;
      if (this.recentSoundEmitters[i]!.ttl <= 0) {
        this.recentSoundEmitters.splice(i, 1);
      }
    }

    // Tick persistent broken egg decay even after event completion!
    if (this.egg.state === 'available') {
      this.egg.remainingDecaySeconds = Math.max(0, this.egg.remainingDecaySeconds - dt);
      if (this.egg.remainingDecaySeconds <= 0) {
        this.egg.state = 'decayed';
        stateChanged = true;
        persistRequested = true;
      }
    }

    // Update hens ambiently when event is inactive or completed
    if (!this.isRunning()) {
      this.activeNpcTargets = [];
      this.updateHens(dt, 0, false, sounds);
      if (this.completed && this.raider === 'marten') {
        this.updatePostEventAmbientMarten(dt, ctx, sounds);
      }
      return { sounds, stateChanged, persistRequested };
    }

    this.totalElapsed += dt;
    this.phaseElapsed += dt;
    this.activeNpcTargets = [];

    const prevPhase = this.phase;
    const wp = this.map.waypoints;
    const emit = (
      kind: StorySoundKind,
      pos: WorldPoint,
      intensity: number,
      range: number,
      category: StorySoundEvent['category'],
      hearingKind: StorySoundEvent['hearingKind']
    ): void => {
      const id = `${this.id}:${kind}:${Math.round(this.totalElapsed * 100)}`;
      sounds.push({ id, kind, x: pos.x, y: pos.y, intensity, range, category, hearingKind });
      this.recentSoundEmitters.push({ id, kind, x: pos.x, y: pos.y, range, intensity, ttl: 1.6 });
    };

    switch (this.phase) {
      case 'MARTEN_APPROACH': {
        if (this.phaseElapsed <= dt + 1e-4) {
          emit('hedge_rustle', wp.martenEntryPoint, 0.55, 290, 'interesting', 'prey_rustle');
        }
        const target =
          this.approachSubStage === 'to_approach' ? wp.coopApproachPoint : wp.coopEntrance;
        this.activeNpcTargets.push({
          npcId: 'marten',
          from: { x: this.marten.x, y: this.marten.y },
          to: target,
          label: this.approachSubStage === 'to_approach' ? 'Schleicht zum Stall' : 'Betritt Stall'
        });

        const mv = stepActorWithAvoidance(
          this.marten,
          target,
          this.cfg.martenSneakSpeed,
          dt,
          this.marten.facing,
          ctx.solidColliders,
          this.map.coopCollider,
          this.approachSubStage === 'to_entrance',
          ctx.playerPosition,
          this.martenStuckSeconds
        );
        this.marten.x = mv.x;
        this.marten.y = mv.y;
        this.marten.facing = mv.facing;
        this.marten.anim = mv.movedDist > 0.2 ? 'walk' : 'idle';
        this.martenStuckSeconds = mv.movedDist < 0.35 ? this.martenStuckSeconds + dt : 0;

        this.martenStepTimer += dt;
        if (mv.movedDist > 0.2 && this.martenStepTimer >= 0.72) {
          this.martenStepTimer = 0;
          emit('marten_steps', this.marten, 0.34, 210, 'interesting', 'prey_rustle');
        }

        if (mv.arrived) {
          this.martenStuckSeconds = 0;
          if (this.approachSubStage === 'to_approach') {
            this.approachSubStage = 'to_entrance';
          } else {
            this.enterPhase('MARTEN_ENTER_COOP');
          }
        } else if (this.phaseElapsed >= this.cfg.phaseTimeouts.MARTEN_APPROACH) {
          // Timeout fallback: never get softlocked even if path was completely obstructed
          this.marten.x = wp.coopEntrance.x;
          this.marten.y = wp.coopEntrance.y;
          this.enterPhase('MARTEN_ENTER_COOP');
        }

        this.updateHens(dt, 0.12, false, sounds);
        break;
      }

      case 'MARTEN_ENTER_COOP': {
        this.marten.visible = false;
        this.coopInteriorRustle = Math.min(1, this.phaseElapsed / Math.max(0.5, this.cfg.enterCoopSeconds));
        this.henSoundTimer += dt;
        if (this.henSoundTimer >= 1.15) {
          this.henSoundTimer = 0;
          emit('hen_soft_cluck', this.map.coopPosition, 0.48, 340, 'interesting', 'prey_rustle');
        }
        this.updateHens(dt, 0.35, false, sounds);

        if (this.phaseElapsed >= this.cfg.enterCoopSeconds) {
          this.enterPhase('CHICKEN_ALARM');
        }
        break;
      }

      case 'CHICKEN_ALARM': {
        this.marten.visible = false;
        this.coopInteriorRustle = 1;
        this.henSoundTimer += dt;
        if (this.henSoundTimer >= 0.65) {
          this.henSoundTimer = 0;
          emit('hen_alarm_cackle', this.map.coopPosition, 0.92, 560, 'interesting', 'prey_rustle');
          emit('hen_wing_flap', this.map.coopPosition, 0.72, 420, 'interesting', 'prey_rustle');
        }
        this.updateHens(dt, 1.0, true, sounds);

        if (this.phaseElapsed >= this.cfg.chickenAlarmSeconds) {
          this.enterPhase('DOG_WAKE_UP');
        }
        break;
      }

      case 'DOG_WAKE_UP': {
        this.marten.visible = false;
        this.coopInteriorRustle = 0.85;
        this.henSoundTimer += dt;
        if (this.henSoundTimer >= 0.85) {
          this.henSoundTimer = 0;
          emit('hen_alarm_cackle', this.map.coopPosition, 0.88, 540, 'interesting', 'prey_rustle');
          emit('hen_wing_flap', this.map.coopPosition, 0.65, 400, 'interesting', 'prey_rustle');
        }
        this.updateHens(dt, 0.95, true, sounds);

        const toCoopAngleX = wp.coopEntrance.x - this.dogPos.x;
        const toCoopAngleY = wp.coopEntrance.y - this.dogPos.y;
        this.dogFacing = dirFromVec(toCoopAngleX, toCoopAngleY, 'n');

        if (this.phaseElapsed <= dt + 1e-4) {
          emit('dog_wake', this.dogPos, 0.68, 420, 'potential_threat', 'dog_movement');
        }

        if (this.dogWakePhase === 'rising') {
          this.dogAnim = 'wake';
          this.dogBarking = false;
          if (this.phaseElapsed >= this.cfg.dogWakeDurationSeconds * 0.6) {
            this.dogWakePhase = 'barking';
            if (!this.dogWakeBarked) {
              this.dogWakeBarked = true;
              emit('dog_single_bark', this.dogPos, 0.96, 620, 'potential_threat', 'dog_bark');
            }
          }
        } else if (this.dogWakePhase === 'barking') {
          this.dogAnim = 'bark';
          this.dogBarking = true;
          if (this.phaseElapsed >= this.cfg.dogWakeDurationSeconds) {
            this.dogWakePhase = 'running';
          }
        } else {
          // Sprint toward the coop entrance!
          const approachTarget: WorldPoint = {
            x: wp.martenExitPoint.x + 12,
            y: wp.martenExitPoint.y + 92
          };
          this.activeNpcTargets.push({
            npcId: 'dog',
            from: { ...this.dogPos },
            to: approachTarget,
            label: 'Läuft zum Hühnerstall'
          });

          const dmv = stepActorWithAvoidance(
            this.dogPos,
            approachTarget,
            this.cfg.dogApproachSpeed,
            dt,
            this.dogFacing,
            ctx.solidColliders,
            this.map.coopCollider,
            false,
            ctx.playerPosition,
            this.dogStuckSeconds,
            13
          );
          this.dogPos.x = dmv.x;
          this.dogPos.y = dmv.y;
          this.dogFacing = dmv.facing;
          this.dogAnim = 'trot';
          this.dogBarking = true;
          this.dogStuckSeconds = dmv.movedDist < 0.35 ? this.dogStuckSeconds + dt : 0;

          this.dogBarkTimer += dt;
          if (this.dogBarkTimer >= 1.05) {
            this.dogBarkTimer = 0;
            emit('dog_chase_bark', this.dogPos, 0.95, 620, 'potential_threat', 'dog_bark');
          }

          if (dmv.arrived || dist(this.dogPos, wp.coopEntrance) < 165) {
            this.enterPhase('MARTEN_ESCAPE');
          }
        }

        if (this.phaseElapsed >= this.cfg.phaseTimeouts.DOG_WAKE_UP) {
          this.enterPhase('MARTEN_ESCAPE');
        }
        break;
      }

      case 'MARTEN_ESCAPE': {
        this.coopInteriorRustle = 0.4;
        this.marten.visible = true;
        this.marten.carryingEgg = true;

        this.activeNpcTargets.push({
          npcId: 'marten',
          from: { x: this.marten.x, y: this.marten.y },
          to: wp.martenExitPoint,
          label: 'Flüchtet mit Ei aus Stall'
        });

        const mmv = stepActorWithAvoidance(
          this.marten,
          wp.martenExitPoint,
          this.cfg.martenEscapeSpeed * 0.92,
          dt,
          this.marten.facing,
          ctx.solidColliders,
          this.map.coopCollider,
          true,
          ctx.playerPosition,
          this.martenStuckSeconds
        );
        this.marten.x = mmv.x;
        this.marten.y = mmv.y;
        this.marten.facing = mmv.facing;
        this.marten.anim = 'run';
        this.martenStuckSeconds = mmv.movedDist < 0.35 ? this.martenStuckSeconds + dt : 0;
        this.syncCarriedEggPosition();

        // Dog keeps closing in toward the marten!
        this.stepDogChase(dt, this.marten, this.cfg.dogChaseSpeed, ctx, emit);
        this.updateHens(dt, 0.72, true, sounds);

        if (mmv.arrived || this.phaseElapsed >= this.cfg.phaseTimeouts.MARTEN_ESCAPE) {
          this.marten.x = wp.martenExitPoint.x;
          this.marten.y = wp.martenExitPoint.y;
          this.syncCarriedEggPosition();
          this.enterPhase('DOG_CHASE');
        }
        break;
      }

      case 'DOG_CHASE': {
        this.coopInteriorRustle = 0;
        this.marten.visible = true;
        this.marten.carryingEgg = true;

        this.activeNpcTargets.push({
          npcId: 'marten',
          from: { x: this.marten.x, y: this.marten.y },
          to: wp.eggDropPoint,
          label: 'Flieht Richtung Baum'
        });

        const mmv = stepActorWithAvoidance(
          this.marten,
          wp.eggDropPoint,
          this.cfg.martenEscapeSpeed,
          dt,
          this.marten.facing,
          ctx.solidColliders,
          this.map.coopCollider,
          false,
          ctx.playerPosition,
          this.martenStuckSeconds
        );
        this.marten.x = mmv.x;
        this.marten.y = mmv.y;
        this.marten.facing = mmv.facing;
        this.marten.anim = 'run';
        this.martenStuckSeconds = mmv.movedDist < 0.35 ? this.martenStuckSeconds + dt : 0;
        this.syncCarriedEggPosition();

        this.martenStepTimer += dt;
        if (this.martenStepTimer >= 0.42) {
          this.martenStepTimer = 0;
          emit('marten_steps', this.marten, 0.5, 280, 'interesting', 'prey_rustle');
        }

        // Dog prioritizes marten as chase target!
        this.stepDogChase(dt, this.marten, this.cfg.dogChaseSpeed, ctx, emit);
        this.updateHens(dt, 0.45, false, sounds);

        if (mmv.arrived || this.phaseElapsed >= this.cfg.phaseTimeouts.DOG_CHASE) {
          this.enterPhase('EGG_DROP');
          persistRequested = true;
        }
        break;
      }

      case 'EGG_DROP': {
        this.marten.visible = true;
        this.marten.carryingEgg = false;

        // Marten immediately accelerates on toward the refuge tree after losing the egg
        this.activeNpcTargets.push({
          npcId: 'marten',
          from: { x: this.marten.x, y: this.marten.y },
          to: wp.martenEscapePoint,
          label: 'Flieht ohne Ei zum Baum'
        });

        const mmv = stepActorWithAvoidance(
          this.marten,
          wp.martenEscapePoint,
          this.cfg.martenEscapeSpeed * 1.06,
          dt,
          this.marten.facing,
          ctx.solidColliders,
          this.map.coopCollider,
          false,
          ctx.playerPosition,
          this.martenStuckSeconds
        );
        this.marten.x = mmv.x;
        this.marten.y = mmv.y;
        this.marten.facing = mmv.facing;
        this.marten.anim = 'run';
        this.martenStuckSeconds = mmv.movedDist < 0.35 ? this.martenStuckSeconds + dt : 0;

        // Dog keeps chasing toward the marten / stop point
        this.stepDogChase(dt, this.marten, this.cfg.dogChaseSpeed, ctx, emit);

        // Animate egg falling -> cracking -> brokenChickenEgg!
        const fallT = Math.min(1, this.phaseElapsed / Math.max(0.25, this.cfg.eggDropAnimationSeconds));
        if (fallT < 0.72) {
          const arcT = fallT / 0.72;
          this.egg.state = 'falling';
          this.egg.x = this.eggFallOrigin.x + (wp.eggDropPoint.x - this.eggFallOrigin.x) * arcT;
          this.egg.y = this.eggFallOrigin.y + (wp.eggDropPoint.y - this.eggFallOrigin.y) * arcT;
          this.egg.heightPx = Math.max(0, (1 - arcT) * this.eggFallHeight + Math.sin(arcT * Math.PI) * 9);
          this.egg.rotation = arcT * Math.PI * 1.4;
        } else {
          if (this.egg.state === 'falling' || this.egg.state === 'carried' || this.egg.state === 'none') {
            emit('egg_crack', wp.eggDropPoint, 0.78, 380, 'interesting', 'prey_rustle');
          }
          this.egg.state = 'cracking';
          this.egg.x = wp.eggDropPoint.x;
          this.egg.y = wp.eggDropPoint.y;
          this.egg.heightPx = 0;
          this.egg.crackProgress = Math.min(1, (fallT - 0.72) / 0.28);
        }

        this.updateHens(dt, 0.3, false, sounds);

        if (fallT >= 1 || this.phaseElapsed >= this.cfg.phaseTimeouts.EGG_DROP) {
          this.egg = {
            state: 'available',
            x: wp.eggDropPoint.x,
            y: wp.eggDropPoint.y,
            heightPx: 0,
            rotation: 0,
            crackProgress: 1,
            remainingDecaySeconds: this.cfg.eggDecaySeconds,
            maxDecaySeconds: this.cfg.eggDecaySeconds
          };
          this.enterPhase('MARTEN_REACH_REFUGE');
          persistRequested = true;
        }
        break;
      }

      case 'MARTEN_REACH_REFUGE': {
        this.marten.carryingEgg = false;

        if (!this.martenReachedTree) {
          this.activeNpcTargets.push({
            npcId: 'marten',
            from: { x: this.marten.x, y: this.marten.y },
            to: wp.martenEscapePoint,
            label: 'Klettert auf Fluchtbaum'
          });

          const mmv = stepActorWithAvoidance(
            this.marten,
            wp.martenEscapePoint,
            this.cfg.martenEscapeSpeed * 1.08,
            dt,
            this.marten.facing,
            ctx.solidColliders,
            this.map.coopCollider,
            false,
            ctx.playerPosition,
            this.martenStuckSeconds
          );
          this.marten.x = mmv.x;
          this.marten.y = mmv.y;
          this.marten.facing = mmv.facing;
          this.marten.anim = 'run';
          this.martenStuckSeconds = mmv.movedDist < 0.35 ? this.martenStuckSeconds + dt : 0;

          if (mmv.arrived || this.martenStuckSeconds > 2.2) {
            this.martenReachedTree = true;
            this.marten.x = wp.martenEscapePoint.x;
            this.marten.y = wp.martenEscapePoint.y;
            this.marten.facing = this.raider === 'fox' ? 'w' : 'n';
            this.marten.anim = this.raider === 'fox' ? 'run' : 'jump';
            emit('marten_escape_rustle', wp.martenEscapePoint, 0.74, 420, 'interesting', 'prey_rustle');
          }
        } else if (this.raider === 'fox') {
          // The fox cannot climb: it slips on into the hedge behind the tree and is gone.
          this.marten.anim = 'run';
          this.marten.facing = 'w';
          this.marten.x -= this.cfg.martenEscapeSpeed * 0.8 * dt;
          this.marten.alpha = Math.max(0, this.marten.alpha - 1.7 * dt);
          if (this.marten.alpha <= 0.02) {
            this.marten.visible = false;
          }
        } else {
          // Agile leap & climb up into the tree canopy, fading smoothly out of sight
          this.marten.anim = 'jump';
          this.marten.climbLiftPx = Math.min(72, this.marten.climbLiftPx + 58 * dt);
          this.marten.alpha = Math.max(0, 1 - this.marten.climbLiftPx / 66);
          if (this.marten.alpha <= 0.02) {
            this.marten.visible = false;
          }
        }

        // Dog sprints to the base of the tree and stops
        if (!this.dogReachedStop) {
          this.activeNpcTargets.push({
            npcId: 'dog',
            from: { ...this.dogPos },
            to: wp.dogChaseStopPoint,
            label: 'Stoppt am Fluchtbaum'
          });
          const dmv = stepActorWithAvoidance(
            this.dogPos,
            wp.dogChaseStopPoint,
            this.cfg.dogChaseSpeed,
            dt,
            this.dogFacing,
            ctx.solidColliders,
            this.map.coopCollider,
            false,
            ctx.playerPosition,
            this.dogStuckSeconds,
            13
          );
          this.dogPos.x = dmv.x;
          this.dogPos.y = dmv.y;
          this.dogFacing = dmv.facing;
          this.dogAnim = 'trot';
          this.dogBarking = true;
          this.dogStuckSeconds = dmv.movedDist < 0.35 ? this.dogStuckSeconds + dt : 0;

          this.dogBarkTimer += dt;
          if (this.dogBarkTimer >= 0.95) {
            this.dogBarkTimer = 0;
            emit('dog_chase_bark', this.dogPos, 0.92, 620, 'potential_threat', 'dog_bark');
          }

          if (dmv.arrived || this.dogStuckSeconds > 2.4) {
            this.dogReachedStop = true;
            this.dogAnim = 'bark';
            this.dogFacing = dirFromVec(
              wp.martenEscapePoint.x - this.dogPos.x,
              wp.martenEscapePoint.y - this.dogPos.y,
              'nw'
            );
          }
        } else {
          this.dogAnim = 'bark';
          this.dogBarking = true;
        }

        this.updateHens(dt, 0.2, false, sounds);

        const climbDone = this.martenReachedTree && !this.marten.visible;
        if (
          (climbDone && this.dogReachedStop) ||
          this.phaseElapsed >= this.cfg.phaseTimeouts.MARTEN_REACH_REFUGE
        ) {
          this.marten.visible = false;
          this.marten.alpha = 0;
          this.dogReachedStop = true;
          this.enterPhase('DOG_BARK');
        }
        break;
      }

      case 'DOG_BARK': {
        this.marten.visible = false;
        this.dogFacing = dirFromVec(
          wp.martenEscapePoint.x - this.dogPos.x,
          wp.martenEscapePoint.y - this.dogPos.y,
          'nw'
        );

        // Dog barks upward excitedly at first, then tapers off as it loses interest
        const progress = this.phaseElapsed / Math.max(1, this.cfg.dogBarkAtRefugeSeconds);
        const barkInterval = progress < 0.55 ? 1.05 : 1.75;
        this.dogAnim = progress < 0.85 ? 'bark' : 'idle';
        this.dogBarking = progress < 0.85;

        this.dogBarkTimer += dt;
        if (this.dogBarking && this.dogBarkTimer >= barkInterval) {
          this.dogBarkTimer = 0;
          emit(
            progress < 0.55 ? 'dog_chase_bark' : 'dog_single_bark',
            this.dogPos,
            Math.max(0.45, 0.92 - progress * 0.4),
            560,
            'potential_threat',
            'dog_bark'
          );
        }

        // Hens settle down gradually
        this.updateHens(dt, Math.max(0, 0.18 * (1 - progress)), false, sounds);

        if (
          this.phaseElapsed >= this.cfg.dogBarkAtRefugeSeconds ||
          this.phaseElapsed >= this.cfg.phaseTimeouts.DOG_BARK
        ) {
          this.enterPhase('DOG_RETURN');
        }
        break;
      }

      case 'DOG_RETURN': {
        this.marten.visible = false;
        this.dogBarking = false;

        if (!this.fadeSoundEmitted) {
          this.fadeSoundEmitted = true;
          emit('ambience_fade', this.dogPos, 0.38, 360, 'neutral', 'dog_movement');
        }

        this.activeNpcTargets.push({
          npcId: 'dog',
          from: { ...this.dogPos },
          to: wp.dogRestPoint,
          label: 'Kehrt zur Hundehütte zurück'
        });

        const dmv = stepActorWithAvoidance(
          this.dogPos,
          wp.dogRestPoint,
          this.cfg.dogReturnSpeed,
          dt,
          this.dogFacing,
          ctx.solidColliders,
          this.map.coopCollider,
          false,
          ctx.playerPosition,
          this.dogStuckSeconds,
          13
        );
        this.dogPos.x = dmv.x;
        this.dogPos.y = dmv.y;
        this.dogFacing = dmv.facing;
        this.dogAnim = dmv.arrived ? 'lie' : 'trot';
        this.dogStuckSeconds = dmv.movedDist < 0.35 ? this.dogStuckSeconds + dt : 0;

        this.updateHens(dt, 0, false, sounds);

        if (dmv.arrived || this.phaseElapsed >= this.cfg.phaseTimeouts.DOG_RETURN) {
          this.dogPos = { ...wp.dogRestPoint };
          this.dogFacing = 'w';
          this.dogAnim = 'rest';
          this.enterPhase('RESTORE_NPC_BEHAVIOR');
        }
        break;
      }

      case 'RESTORE_NPC_BEHAVIOR': {
        this.finishAndRestoreNpcs();
        persistRequested = true;
        break;
      }

      case 'COMPLETE':
      case 'INACTIVE':
        break;
    }

    // Apply live pose to the bridged dog controller while still under override
    if (this.isRunning() && this.dog?.isUnderStoryOverride()) {
      this.dog.applyStoryPose(
        {
          x: this.dogPos.x,
          y: this.dogPos.y,
          facing: this.dogFacing,
          anim: this.dogAnim,
          barking: this.dogBarking
        },
        dt
      );
    }

    if (this.phase !== prevPhase) {
      stateChanged = true;
    }

    return { sounds, stateChanged, persistRequested };
  }

  public onDaybreak(): boolean {
    if (this.isRunning()) {
      // Finish gracefully if dawn catches an active sequence mid-flight
      if (this.egg.state === 'carried' || this.egg.state === 'falling' || this.egg.state === 'cracking') {
        this.spawnBrokenEggForQa(this.map.waypoints.eggDropPoint);
      }
      this.finishAndRestoreNpcs();
    }

    if (this.completed && !this.coopClosed) {
      // Next morning: humans notice the disturbance and close the chicken coop hatch!
      this.coopClosed = true;
      return true;
    }
    return false;
  }

  public onSceneExit(): void {
    // Always release NPC overrides cleanly when leaving or restarting a scene!
    this.dog?.endStoryOverride(this.id);
    this.activeNpcTargets = [];
  }

  public reset(): void {
    this.dog?.endStoryOverride(this.id);
    this.lifecycle = 'INACTIVE';
    this.phase = 'INACTIVE';
    this.phaseElapsed = 0;
    this.totalElapsed = 0;
    this.completed = false;
    this.coopClosed = false;
    this.coopInteriorRustle = 0;
    this.approachSubStage = 'to_approach';
    this.dogWakeBarked = false;
    this.dogWakePhase = 'rising';
    this.martenReachedTree = false;
    this.dogReachedStop = false;
    this.martenStuckSeconds = 0;
    this.dogStuckSeconds = 0;
    this.martenStepTimer = 0;
    this.henSoundTimer = 0;
    this.dogBarkTimer = 0;
    this.fadeSoundEmitted = false;
    this.recentSoundEmitters = [];
    this.activeNpcTargets = [];
    this.ambientCooldown = 22;
    this.ambientStage = 'waiting';

    this.marten = this.createHiddenMartenState();
    this.dogPos = { ...this.map.waypoints.dogRestPoint };
    this.dogFacing = 'w';
    this.dogAnim = 'rest';
    this.dogBarking = false;
    this.hens = this.createInitialHens();
    this.egg = this.createEmptyEggState();
  }

  public serialize(): StoryEventPersistenceRecord {
    return {
      id: this.id,
      lifecycle: this.lifecycle,
      completed: this.completed,
      phase: this.phase,
      phaseElapsedSeconds: Math.round(this.phaseElapsed * 100) / 100,
      totalElapsedSeconds: Math.round(this.totalElapsed * 100) / 100,
      data: {
        coopClosed: this.coopClosed,
        approachSubStage: this.approachSubStage,
        eggState: this.egg.state,
        eggX: Math.round(this.egg.x),
        eggY: Math.round(this.egg.y),
        eggRemainingSeconds: Math.round(this.egg.remainingDecaySeconds * 10) / 10,
        martenX: Math.round(this.marten.x),
        martenY: Math.round(this.marten.y),
        martenVisible: this.marten.visible,
        martenCarryingEgg: this.marten.carryingEgg,
        dogX: Math.round(this.dogPos.x),
        dogY: Math.round(this.dogPos.y)
      }
    };
  }

  public restore(record: StoryEventPersistenceRecord): void {
    this.reset();
    if (!record) return;

    const d = record.data ?? {};
    this.completed = Boolean(record.completed);
    this.coopClosed = Boolean(d.coopClosed);
    this.totalElapsed = Math.max(0, record.totalElapsedSeconds || 0);
    this.phaseElapsed = Math.max(0, record.phaseElapsedSeconds || 0);

    const validEggStates: readonly BrokenEggState[] = [
      'none',
      'carried',
      'falling',
      'cracking',
      'available',
      'consumed',
      'decayed'
    ];
    const restoredEggState: BrokenEggState =
      typeof d.eggState === 'string' && (validEggStates as readonly string[]).includes(d.eggState)
        ? (d.eggState as BrokenEggState)
        : 'none';

    const eggX = typeof d.eggX === 'number' && Number.isFinite(d.eggX) ? d.eggX : this.map.waypoints.eggDropPoint.x;
    const eggY = typeof d.eggY === 'number' && Number.isFinite(d.eggY) ? d.eggY : this.map.waypoints.eggDropPoint.y;
    const eggRem =
      typeof d.eggRemainingSeconds === 'number' && Number.isFinite(d.eggRemainingSeconds)
        ? Math.max(0, d.eggRemainingSeconds)
        : this.cfg.eggDecaySeconds;

    this.egg = {
      state: restoredEggState,
      x: eggX,
      y: eggY,
      heightPx: 0,
      rotation: 0,
      crackProgress: restoredEggState === 'available' || restoredEggState === 'consumed' ? 1 : 0,
      remainingDecaySeconds: restoredEggState === 'available' ? eggRem : 0,
      maxDecaySeconds: this.cfg.eggDecaySeconds
    };

    if (this.completed) {
      this.lifecycle = 'COMPLETED';
      this.phase = 'COMPLETE';
      this.marten = this.createHiddenMartenState();
      this.dog?.endStoryOverride(this.id);
      return;
    }

    if (record.lifecycle === 'RUNNING' || record.lifecycle === 'STARTING') {
      const validPhase = (MARTEN_COOP_PHASES as readonly string[]).includes(record.phase)
        ? (record.phase as MartenCoopPhase)
        : 'MARTEN_APPROACH';

      if (validPhase === 'RESTORE_NPC_BEHAVIOR' || validPhase === 'COMPLETE') {
        this.finishAndRestoreNpcs();
        return;
      }

      this.dog?.beginStoryOverride(this.id);
      this.lifecycle = 'RUNNING';
      this.phase = validPhase;
      this.approachSubStage = d.approachSubStage === 'to_entrance' ? 'to_entrance' : 'to_approach';

      const mx = typeof d.martenX === 'number' ? d.martenX : this.map.waypoints.martenEntryPoint.x;
      const my = typeof d.martenY === 'number' ? d.martenY : this.map.waypoints.martenEntryPoint.y;
      this.marten = {
        visible: Boolean(d.martenVisible),
        x: mx,
        y: my,
        facing: 'w',
        anim: 'walk',
        carryingEgg: Boolean(d.martenCarryingEgg),
        climbLiftPx: 0,
        alpha: d.martenVisible ? 1 : 0,
        mode: 'scripted',
        raider: this.raider
      };

      const dx = typeof d.dogX === 'number' ? d.dogX : this.map.waypoints.dogRestPoint.x;
      const dy = typeof d.dogY === 'number' ? d.dogY : this.map.waypoints.dogRestPoint.y;
      this.dogPos = { x: dx, y: dy };
      this.dogAnim = validPhase === 'DOG_BARK' ? 'bark' : validPhase === 'DOG_CHASE' ? 'trot' : 'idle';
      this.dog?.applyStoryPose(
        { x: this.dogPos.x, y: this.dogPos.y, facing: this.dogFacing, anim: this.dogAnim, barking: false },
        0
      );
    } else {
      this.lifecycle = 'INACTIVE';
      this.phase = 'INACTIVE';
    }
  }

  public getSnapshot(): StoryEventSnapshot {
    const wp = this.map.waypoints;
    const waypoints: StoryWaypointDebug[] = [
      { name: 'martenEntry', x: wp.martenEntryPoint.x, y: wp.martenEntryPoint.y, active: this.phase === 'MARTEN_APPROACH' },
      { name: 'coopApproach', x: wp.coopApproachPoint.x, y: wp.coopApproachPoint.y, active: this.phase === 'MARTEN_APPROACH' },
      { name: 'coopEntrance', x: wp.coopEntrance.x, y: wp.coopEntrance.y, active: this.phase === 'MARTEN_ENTER_COOP' || this.phase === 'CHICKEN_ALARM' },
      { name: 'martenExit', x: wp.martenExitPoint.x, y: wp.martenExitPoint.y, active: this.phase === 'MARTEN_ESCAPE' },
      { name: 'eggDrop', x: wp.eggDropPoint.x, y: wp.eggDropPoint.y, active: this.phase === 'EGG_DROP' || this.egg.state === 'available' },
      { name: 'martenEscape', x: wp.martenEscapePoint.x, y: wp.martenEscapePoint.y, active: this.phase === 'MARTEN_REACH_REFUGE' },
      { name: 'dogRest', x: wp.dogRestPoint.x, y: wp.dogRestPoint.y, active: this.phase === 'DOG_RETURN' || this.phase === 'DOG_WAKE_UP' },
      { name: 'dogStop', x: wp.dogChaseStopPoint.x, y: wp.dogChaseStopPoint.y, active: this.phase === 'DOG_BARK' }
    ];

    const eggLabel =
      this.egg.state === 'available'
        ? `Ei bereit (${Math.ceil(this.egg.remainingDecaySeconds)}s)`
        : this.egg.state === 'consumed'
          ? 'Ei gefressen'
          : this.egg.state === 'decayed'
            ? 'Ei verfallen'
            : this.egg.state;

    return {
      id: this.id,
      title: this.title,
      lifecycle: this.lifecycle,
      phase: this.phase,
      phaseElapsedSeconds: Math.round(this.phaseElapsed * 10) / 10,
      totalElapsedSeconds: Math.round(this.totalElapsed * 10) / 10,
      completed: this.completed,
      summary: `${this.lifecycle}/${this.phase} | ${eggLabel} | Stall: ${this.coopClosed ? 'zu' : 'offen'}`,
      waypoints,
      npcTargets: [...this.activeNpcTargets],
      soundEmitters: this.recentSoundEmitters.map(({ ttl: _ttl, ...rest }) => rest)
    };
  }

  private enterPhase(next: MartenCoopPhase): void {
    this.phase = next;
    this.phaseElapsed = 0;
    this.martenStuckSeconds = 0;
    this.dogStuckSeconds = 0;
    this.martenStepTimer = 0;
    this.henSoundTimer = 0;
    this.dogBarkTimer = 0;

    const wp = this.map.waypoints;
    switch (next) {
      case 'MARTEN_APPROACH':
        this.approachSubStage = 'to_approach';
        this.marten = this.createScriptedMartenAt(wp.martenEntryPoint, 's', 'walk', false);
        break;
      case 'MARTEN_ENTER_COOP':
        this.marten.visible = false;
        this.marten.x = wp.coopEntrance.x;
        this.marten.y = wp.coopEntrance.y;
        break;
      case 'CHICKEN_ALARM':
        this.marten.visible = false;
        break;
      case 'DOG_WAKE_UP':
        this.dogWakeBarked = false;
        this.dogWakePhase = 'rising';
        break;
      case 'MARTEN_ESCAPE':
        this.marten = this.createScriptedMartenAt(wp.coopEntrance, 'sw', 'run', true);
        this.egg = {
          state: 'carried',
          x: this.marten.x,
          y: this.marten.y,
          heightPx: 14,
          rotation: 0,
          crackProgress: 0,
          remainingDecaySeconds: this.cfg.eggDecaySeconds,
          maxDecaySeconds: this.cfg.eggDecaySeconds
        };
        this.syncCarriedEggPosition();
        break;
      case 'DOG_CHASE':
        this.marten.visible = true;
        this.marten.carryingEgg = true;
        break;
      case 'EGG_DROP':
        this.marten.carryingEgg = false;
        if (this.raider === 'fox' && this.egg.state === 'carried') {
          this.eggFallOrigin = { x: this.egg.x, y: this.marten.y };
          this.eggFallHeight = Math.max(14, this.marten.y - this.egg.y);
        } else {
          this.eggFallOrigin = { x: this.marten.x, y: this.marten.y };
          this.eggFallHeight = 14;
        }
        this.egg.state = 'falling';
        break;
      case 'MARTEN_REACH_REFUGE':
        this.martenReachedTree = false;
        this.dogReachedStop = false;
        this.marten.climbLiftPx = 0;
        this.marten.alpha = 1;
        break;
      case 'DOG_BARK':
        this.marten.visible = false;
        this.dogBarking = true;
        break;
      case 'DOG_RETURN':
        this.fadeSoundEmitted = false;
        this.dogBarking = false;
        break;
      case 'RESTORE_NPC_BEHAVIOR':
      case 'COMPLETE':
      case 'INACTIVE':
        break;
    }
  }

  private finishAndRestoreNpcs(): void {
    this.marten = this.createHiddenMartenState();
    this.coopInteriorRustle = 0;
    this.dogBarking = false;
    this.activeNpcTargets = [];
    for (const hen of this.hens) {
      hen.alarmed = false;
      hen.panicLevel = 0;
      hen.flapOffsetPx = 0;
      hen.anim = 'rest';
    }
    // Reliably restore normal dog AI!
    this.dog?.endStoryOverride(this.id);
    this.completed = true;
    this.phase = 'COMPLETE';
    this.lifecycle = 'CLEANUP';
    // Immediately settle CLEANUP -> COMPLETED once transient override & targets are freed
    this.lifecycle = 'COMPLETED';
  }

  private stepDogChase(
    dt: number,
    target: WorldPoint,
    speed: number,
    ctx: StoryEventUpdateContext,
    emit: (
      kind: StorySoundKind,
      pos: WorldPoint,
      intensity: number,
      range: number,
      category: StorySoundEvent['category'],
      hearingKind: StorySoundEvent['hearingKind']
    ) => void
  ): void {
    this.activeNpcTargets.push({
      npcId: 'dog',
      from: { ...this.dogPos },
      to: { x: target.x, y: target.y },
      label: this.raider === 'fox' ? 'Verfolgt Rotfuchs' : 'Verfolgt Steinmarder'
    });
    const dmv = stepActorWithAvoidance(
      this.dogPos,
      target,
      speed,
      dt,
      this.dogFacing,
      ctx.solidColliders,
      this.map.coopCollider,
      false,
      ctx.playerPosition,
      this.dogStuckSeconds,
      13
    );
    this.dogPos.x = dmv.x;
    this.dogPos.y = dmv.y;
    this.dogFacing = dmv.facing;
    this.dogAnim = 'trot';
    this.dogBarking = true;
    this.dogStuckSeconds = dmv.movedDist < 0.35 ? this.dogStuckSeconds + dt : 0;

    this.dogBarkTimer += dt;
    if (this.dogBarkTimer >= 0.88) {
      this.dogBarkTimer = 0;
      emit('dog_chase_bark', this.dogPos, 0.96, 640, 'potential_threat', 'dog_bark');
    }
  }

  private syncCarriedEggPosition(): void {
    const offsets: Record<Direction8, WorldPoint> = {
      e: { x: 16, y: -11 },
      se: { x: 13, y: -8 },
      s: { x: 0, y: -6 },
      sw: { x: -13, y: -8 },
      w: { x: -16, y: -11 },
      nw: { x: -12, y: -15 },
      n: { x: 0, y: -16 },
      ne: { x: 12, y: -15 }
    };
    // The fox is far bigger: its mouth, measured on the `fox_run` frames, sits just behind the snout tip.
    const foxMouth: Record<Direction8, WorldPoint> = {
      e: { x: 53, y: -40 },
      se: { x: 36, y: -41 },
      s: { x: -2, y: -50 },
      sw: { x: -36, y: -41 },
      w: { x: -53, y: -40 },
      nw: { x: -36, y: -47 },
      n: { x: 0, y: -58 },
      ne: { x: 36, y: -47 }
    };
    const off = (this.raider === 'fox' ? foxMouth : offsets)[this.marten.facing] ?? { x: 0, y: -10 };
    this.egg.state = 'carried';
    this.egg.x = this.marten.x + off.x;
    this.egg.y = this.marten.y + off.y;
    this.egg.heightPx = 0;
  }

  private updateHens(
    dt: number,
    targetPanic: number,
    flapping: boolean,
    _sounds: StorySoundEvent[]
  ): void {
    const run = this.map.coopRunBounds;
    for (let i = 0; i < this.hens.length; i++) {
      const hen = this.hens[i]!;
      const rate = targetPanic > hen.panicLevel ? 2.4 : 0.7;
      hen.panicLevel =
        hen.panicLevel + Math.sign(targetPanic - hen.panicLevel) * Math.min(Math.abs(targetPanic - hen.panicLevel), rate * dt);
      hen.alarmed = hen.panicLevel > 0.35;

      if (hen.panicLevel > 0.28) {
        // Restless pacing & fluttering inside the coop run!
        const angle = this.totalElapsed * (3.2 + i * 0.9) + i * 2.1;
        const radiusX = 12 + hen.panicLevel * 18;
        const radiusY = 6 + hen.panicLevel * 10;
        const tx = Math.max(run.x + 8, Math.min(run.x + run.width - 8, hen.homeX + Math.cos(angle) * radiusX));
        const ty = Math.max(run.y + 6, Math.min(run.y + run.height - 6, hen.homeY + Math.sin(angle * 1.3) * radiusY));
        const dx = tx - hen.x;
        const dy = ty - hen.y;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          const spd = 42 + hen.panicLevel * 58;
          const step = Math.min(d, spd * dt);
          hen.x += (dx / d) * step;
          hen.y += (dy / d) * step;
          hen.facing = dirFromVec(dx, dy, hen.facing);
        }
        hen.anim = flapping && Math.sin(this.totalElapsed * 12 + i * 2) > 0.2 ? 'peck' : 'walk';
        hen.flapOffsetPx = flapping ? Math.abs(Math.sin(this.totalElapsed * 15 + i * 1.7)) * 7 * hen.panicLevel : 0;
        if (flapping && Math.sin(this.totalElapsed * 9 + i) > 0.92) {
          hen.featherBurstCounter += 1;
        }
      } else {
        // Return smoothly to roost and rest quietly
        const dx = hen.homeX - hen.x;
        const dy = hen.homeY - hen.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          const step = Math.min(d, 28 * dt);
          hen.x += (dx / d) * step;
          hen.y += (dy / d) * step;
          hen.facing = dirFromVec(dx, dy, hen.facing);
          hen.anim = 'walk';
        } else {
          hen.x = hen.homeX;
          hen.y = hen.homeY;
          hen.anim = hen.panicLevel > 0.08 ? 'idle' : 'rest';
        }
        hen.flapOffsetPx = 0;
      }
    }
  }

  /**
   * After completion, the stone marten can occasionally reappear as normal shy nocturnal wildlife
   * along the northern hedge/tree corridor (never attacking the hedgehog, fleeing up the tree if disturbed).
   */
  private updatePostEventAmbientMarten(
    dt: number,
    ctx: StoryEventUpdateContext,
    sounds: StorySoundEvent[]
  ): void {
    if (ctx.nightPhase !== 'NIGHT' && ctx.nightPhase !== 'DUSK') {
      this.marten.visible = false;
      this.marten.mode = 'hidden';
      return;
    }

    const wp = this.map.waypoints;
    if (this.ambientStage === 'waiting') {
      this.marten.visible = false;
      this.marten.mode = 'hidden';
      this.ambientCooldown -= dt;
      if (this.ambientCooldown <= 0 && this.map.triggerZones.includes(ctx.playerZone)) {
        this.ambientStage = 'prowling';
        this.ambientTarget = { ...wp.martenEscapePoint };
        this.marten = {
          visible: true,
          x: wp.martenEntryPoint.x,
          y: wp.martenEntryPoint.y,
          facing: 'w',
          anim: 'walk',
          carryingEgg: false,
          climbLiftPx: 0,
          alpha: 1,
          mode: 'ambient',
          raider: this.raider
        };
      }
      return;
    }

    if (this.ambientStage === 'prowling') {
      const nearPlayer = dist(this.marten, ctx.playerPosition) < 88;
      const dogAlert = this.dog && this.dog.getState() !== 'sleeping';
      if (nearPlayer || dogAlert) {
        this.ambientStage = 'fleeing';
        sounds.push({
          id: `${this.id}:ambient_rustle:${Math.round(this.totalElapsed * 10)}`,
          kind: 'marten_escape_rustle',
          x: this.marten.x,
          y: this.marten.y,
          intensity: 0.45,
          range: 260,
          category: 'interesting',
          hearingKind: 'prey_rustle'
        });
        return;
      }

      const mv = stepActorWithAvoidance(
        this.marten,
        this.ambientTarget,
        48,
        dt,
        this.marten.facing,
        ctx.solidColliders,
        this.map.coopCollider,
        false,
        ctx.playerPosition,
        0
      );
      this.marten.x = mv.x;
      this.marten.y = mv.y;
      this.marten.facing = mv.facing;
      this.marten.anim = 'walk';
      if (mv.arrived || mv.blocked) {
        this.ambientStage = 'fleeing';
      }
      return;
    }

    // Fleeing smoothly up the refuge tree
    const mv = stepActorWithAvoidance(
      this.marten,
      wp.martenEscapePoint,
      118,
      dt,
      this.marten.facing,
      ctx.solidColliders,
      this.map.coopCollider,
      false,
      ctx.playerPosition,
      0
    );
    this.marten.x = mv.x;
    this.marten.y = mv.y;
    this.marten.facing = mv.facing;
    if (!mv.arrived && !mv.blocked) {
      this.marten.anim = 'run';
    } else {
      this.marten.anim = 'jump';
      this.marten.climbLiftPx = Math.min(64, this.marten.climbLiftPx + 54 * dt);
      this.marten.alpha = Math.max(0, 1 - this.marten.climbLiftPx / 60);
      if (this.marten.alpha <= 0.02) {
        this.marten = this.createHiddenMartenState();
        this.ambientStage = 'waiting';
        this.ambientCooldown = 36;
      }
    }
  }

  private createHiddenMartenState(): MartenActorState {
    return {
      visible: false,
      x: this.map.waypoints.martenEntryPoint.x,
      y: this.map.waypoints.martenEntryPoint.y,
      facing: 's',
      anim: 'idle',
      carryingEgg: false,
      climbLiftPx: 0,
      alpha: 0,
      mode: 'hidden',
      raider: this.raider
    };
  }

  private createScriptedMartenAt(
    pos: WorldPoint,
    facing: Direction8,
    anim: MartenAnimClip,
    carryingEgg: boolean
  ): MartenActorState {
    return {
      visible: true,
      x: pos.x,
      y: pos.y,
      facing,
      anim,
      carryingEgg,
      climbLiftPx: 0,
      alpha: 1,
      mode: 'scripted',
      raider: this.raider
    };
  }

  private createInitialHens(): HenActorState[] {
    return this.map.henRoostPoints.map((pt, idx) => ({
      id: `hen_${idx + 1}`,
      x: pt.x,
      y: pt.y,
      homeX: pt.x,
      homeY: pt.y,
      facing: idx === 0 ? 'se' : idx === 1 ? 's' : 'sw',
      anim: 'rest',
      alarmed: false,
      panicLevel: 0,
      flapOffsetPx: 0,
      featherBurstCounter: 0
    }));
  }

  private createEmptyEggState(): EggActorState {
    return {
      state: 'none',
      x: this.map.waypoints.eggDropPoint.x,
      y: this.map.waypoints.eggDropPoint.y,
      heightPx: 0,
      rotation: 0,
      crackProgress: 0,
      remainingDecaySeconds: 0,
      maxDecaySeconds: this.cfg.eggDecaySeconds
    };
  }
}
