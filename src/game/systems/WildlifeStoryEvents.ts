import type { ZoneId } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import type { SoundKind } from './HearingDetectionSystem';
import type { NightPhase } from './TimeSystem';

/**
 * Generic lifecycle for autonomous, one-shot ecological story events.
 * Events run autonomously in the world without taking control or camera from the player.
 */
export type StoryEventLifecycle =
  | 'INACTIVE'
  | 'ELIGIBLE'
  | 'STARTING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'CLEANUP';

export type StorySoundKind =
  | 'hedge_rustle'
  | 'marten_steps'
  | 'hen_soft_cluck'
  | 'hen_alarm_cackle'
  | 'hen_wing_flap'
  | 'dog_wake'
  | 'dog_single_bark'
  | 'dog_chase_bark'
  | 'egg_crack'
  | 'marten_escape_rustle'
  | 'ambience_fade';

export interface StorySoundEvent {
  id: string;
  kind: StorySoundKind;
  x: number;
  y: number;
  intensity: number;
  range: number;
  category: 'neutral' | 'interesting' | 'potential_threat';
  hearingKind: SoundKind;
  /** Optional cooldown key so high-frequency sounds throttle smoothly */
  throttleKey?: string;
}

export interface StoryWaypointDebug {
  name: string;
  x: number;
  y: number;
  active?: boolean;
}

export interface StoryNpcTargetDebug {
  npcId: string;
  from: WorldPoint;
  to: WorldPoint;
  label: string;
}

export interface StorySoundEmitterDebug {
  id: string;
  kind: StorySoundKind;
  x: number;
  y: number;
  range: number;
  intensity: number;
}

export interface StoryEventTriggerContext {
  night: number;
  nightPhase: NightPhase;
  elapsedNightMinutes: number;
  playerPosition: WorldPoint;
  playerZone: ZoneId;
  activeEventIds: readonly string[];
  completedEventIds: readonly string[];
  coopAccessible: boolean;
  npcsAvailable: boolean;
}

export interface StoryEventUpdateContext {
  night: number;
  nightPhase: NightPhase;
  playerPosition: WorldPoint;
  playerInCover: boolean;
  playerCurled: boolean;
  playerZone: ZoneId;
  solidColliders: readonly WorldRect[];
}

export interface StoryEventTickResult {
  sounds: StorySoundEvent[];
  stateChanged: boolean;
  persistRequested: boolean;
}

export interface StoryEventPersistenceRecord {
  id: string;
  lifecycle: StoryEventLifecycle;
  completed: boolean;
  phase: string;
  phaseElapsedSeconds: number;
  totalElapsedSeconds: number;
  data: Record<string, unknown>;
}

export interface StoryEventSnapshot {
  id: string;
  title: string;
  lifecycle: StoryEventLifecycle;
  phase: string;
  phaseElapsedSeconds: number;
  totalElapsedSeconds: number;
  completed: boolean;
  summary: string;
  waypoints: StoryWaypointDebug[];
  npcTargets: StoryNpcTargetDebug[];
  soundEmitters: StorySoundEmitterDebug[];
}

export interface IWildlifeStoryEvent {
  readonly id: string;
  readonly title: string;
  readonly incompatibleEventIds: readonly string[];

  getLifecycle(): StoryEventLifecycle;
  getPhase(): string;
  isCompleted(): boolean;
  isRunning(): boolean;
  canTrigger(ctx: StoryEventTriggerContext): boolean;
  start(force?: boolean): boolean;
  update(deltaSeconds: number, ctx: StoryEventUpdateContext): StoryEventTickResult;
  skipToPhase(phase?: string): boolean;
  onDaybreak(): boolean;
  onSceneExit(): void;
  reset(): void;
  serialize(): StoryEventPersistenceRecord;
  restore(record: StoryEventPersistenceRecord): void;
  getSnapshot(): StoryEventSnapshot;
}

export interface ManagerTickOutput {
  sounds: StorySoundEvent[];
  persistRequested: boolean;
  startedIds: string[];
  completedIds: string[];
}

/**
 * Coordinates all registered WildlifeStoryEvents:
 * - Evaluates trigger eligibility & mutual incompatibility
 * - Never cancels a running event just because the player walked away
 * - Aggregates spatial sound cues and persistence requests
 * - Handles daybreak consequences and clean scene exit
 */
export class WildlifeStoryEventManager {
  private readonly events = new Map<string, IWildlifeStoryEvent>();
  private readonly eligibilityTimers = new Map<string, number>();
  private readonly startDelaySeconds: number;

  constructor(startDelaySeconds = 2.0) {
    this.startDelaySeconds = Math.max(0, startDelaySeconds);
  }

  public register(event: IWildlifeStoryEvent): void {
    this.events.set(event.id, event);
  }

  public getEvent<T extends IWildlifeStoryEvent = IWildlifeStoryEvent>(id: string): T | undefined {
    return this.events.get(id) as T | undefined;
  }

  public getAllEvents(): IWildlifeStoryEvent[] {
    return Array.from(this.events.values());
  }

  public getActiveEventIds(): string[] {
    const out: string[] = [];
    for (const ev of this.events.values()) {
      const lc = ev.getLifecycle();
      if (lc === 'STARTING' || lc === 'RUNNING') {
        out.push(ev.id);
      }
    }
    return out;
  }

  public getCompletedEventIds(): string[] {
    const out: string[] = [];
    for (const ev of this.events.values()) {
      if (ev.isCompleted()) out.push(ev.id);
    }
    return out;
  }

  public update(
    deltaSeconds: number,
    triggerCtx: Omit<StoryEventTriggerContext, 'activeEventIds' | 'completedEventIds'>,
    updateCtx: StoryEventUpdateContext
  ): ManagerTickOutput {
    const dt = Math.min(0.1, Math.max(0, deltaSeconds));
    const sounds: StorySoundEvent[] = [];
    const startedIds: string[] = [];
    const completedIds: string[] = [];
    let persistRequested = false;

    const activeIds = this.getActiveEventIds();
    const completedIdsBefore = this.getCompletedEventIds();

    for (const ev of this.events.values()) {
      const lc = ev.getLifecycle();

      // Trigger evaluation for inactive/eligible one-shot events
      if ((lc === 'INACTIVE' || lc === 'ELIGIBLE') && !ev.isCompleted()) {
        const incompatibleActive = ev.incompatibleEventIds.some((id) => activeIds.includes(id));
        const fullTriggerCtx: StoryEventTriggerContext = {
          ...triggerCtx,
          activeEventIds: activeIds,
          completedEventIds: completedIdsBefore
        };

        if (!incompatibleActive && ev.canTrigger(fullTriggerCtx)) {
          const prev = this.eligibilityTimers.get(ev.id) ?? 0;
          const next = prev + dt;
          this.eligibilityTimers.set(ev.id, next);
          if (next >= this.startDelaySeconds) {
            if (ev.start(false)) {
              this.eligibilityTimers.delete(ev.id);
              activeIds.push(ev.id);
              startedIds.push(ev.id);
              persistRequested = true;
            }
          }
        } else {
          this.eligibilityTimers.set(ev.id, 0);
        }
      }

      // Tick all events (running events advance phases; completed events still tick world consequences like egg decay)
      const wasCompleted = ev.isCompleted();
      const tick = ev.update(dt, updateCtx);
      if (tick.sounds.length > 0) {
        sounds.push(...tick.sounds);
      }
      if (tick.persistRequested) {
        persistRequested = true;
      }
      if (!wasCompleted && ev.isCompleted()) {
        completedIds.push(ev.id);
        persistRequested = true;
      }
    }

    return { sounds, persistRequested, startedIds, completedIds };
  }

  public forceStart(id: string): boolean {
    const ev = this.events.get(id);
    if (!ev) return false;
    this.eligibilityTimers.delete(id);
    return ev.start(true);
  }

  public resetEvent(id: string): boolean {
    const ev = this.events.get(id);
    if (!ev) return false;
    this.eligibilityTimers.delete(id);
    ev.reset();
    return true;
  }

  public skipToPhase(id: string, phase?: string): boolean {
    const ev = this.events.get(id);
    if (!ev) return false;
    return ev.skipToPhase(phase);
  }

  public onDaybreak(): boolean {
    let anyChanged = false;
    for (const ev of this.events.values()) {
      if (ev.onDaybreak()) {
        anyChanged = true;
      }
    }
    return anyChanged;
  }

  public onSceneExit(): void {
    for (const ev of this.events.values()) {
      ev.onSceneExit();
    }
    this.eligibilityTimers.clear();
  }

  public serializeAll(): Record<string, StoryEventPersistenceRecord> {
    const out: Record<string, StoryEventPersistenceRecord> = {};
    for (const [id, ev] of this.events.entries()) {
      out[id] = ev.serialize();
    }
    return out;
  }

  public restoreAll(records: Readonly<Record<string, StoryEventPersistenceRecord>> | undefined): void {
    if (!records) return;
    for (const [id, record] of Object.entries(records)) {
      const ev = this.events.get(id);
      if (ev && record) {
        ev.restore(record);
      }
    }
  }

  public getSnapshots(): StoryEventSnapshot[] {
    return Array.from(this.events.values()).map((ev) => ev.getSnapshot());
  }
}
