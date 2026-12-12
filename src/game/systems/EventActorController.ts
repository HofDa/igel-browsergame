/**
 * Centralized NPC & world-resource reservation arbiter shared across Story Events,
 * Reactive Micro Events, Ambient Micro Events, and acute threat AI.
 *
 * Enforces the strict ecological priority hierarchy:
 * 1. ACUTE_THREAT (500)      – Acute predator / survival threat always wins
 * 2. STORY_EVENT (400)       – Running multi-stage Wildlife Story Event
 * 3. REACTIVE_MICRO (300)    – Direct reactive micro-behavior (fleeing beetle, burrowing worm)
 * 4. AMBIENT_MICRO (200)     – Ambient ecological slice-of-life (moth, dreaming dog, mouse)
 * 5. NORMAL_IDLE (100)       – Default ambient idle/patrol AI
 */
export const ACTOR_PRIORITY = {
  NORMAL_IDLE: 100,
  AMBIENT_MICRO: 200,
  REACTIVE_MICRO: 300,
  STORY_EVENT: 400,
  ACUTE_THREAT: 500
} as const;

export type ActorPriority = (typeof ACTOR_PRIORITY)[keyof typeof ACTOR_PRIORITY] | number;

export interface ActorReservation {
  actorId: string;
  ownerId: string;
  priority: ActorPriority;
  onPreempt?: (byOwnerId: string, byPriority: ActorPriority) => void;
}

export class EventActorController {
  private readonly reservations = new Map<string, ActorReservation>();

  public isReserved(actorId: string): boolean {
    return this.reservations.has(actorId);
  }

  public getOwner(actorId: string): string | null {
    return this.reservations.get(actorId)?.ownerId ?? null;
  }

  public getReservation(actorId: string): Readonly<ActorReservation> | null {
    return this.reservations.get(actorId) ?? null;
  }

  public canReserve(actorId: string, ownerId: string, priority: ActorPriority): boolean {
    const existing = this.reservations.get(actorId);
    if (!existing) return true;
    if (existing.ownerId === ownerId) return true;
    return priority > existing.priority;
  }

  /**
   * Atomically reserves a group of actors/resources. If any actor cannot be reserved at the
   * requested priority, nothing is reserved and `false` is returned.
   * Lower-priority owners are cleanly preempted via their `onPreempt` callback.
   */
  public reserveAll(
    actorIds: readonly string[],
    ownerId: string,
    priority: ActorPriority,
    onPreempt?: (byOwnerId: string, byPriority: ActorPriority) => void
  ): boolean {
    for (const actorId of actorIds) {
      if (!this.canReserve(actorId, ownerId, priority)) {
        return false;
      }
    }

    // Collect distinct lower-priority owners to notify once after takeover
    const preempted = new Map<string, (byOwnerId: string, byPriority: ActorPriority) => void>();
    for (const actorId of actorIds) {
      const prev = this.reservations.get(actorId);
      if (prev && prev.ownerId !== ownerId && prev.onPreempt) {
        preempted.set(prev.ownerId, prev.onPreempt);
      }
      this.reservations.set(actorId, { actorId, ownerId, priority, onPreempt });
    }

    for (const notify of preempted.values()) {
      notify(ownerId, priority);
    }
    return true;
  }

  public releaseActor(actorId: string, ownerId?: string): void {
    const existing = this.reservations.get(actorId);
    if (!existing) return;
    if (ownerId !== undefined && existing.ownerId !== ownerId) return;
    this.reservations.delete(actorId);
  }

  public releaseOwner(ownerId: string): string[] {
    const released: string[] = [];
    for (const [actorId, res] of this.reservations.entries()) {
      if (res.ownerId === ownerId) {
        this.reservations.delete(actorId);
        released.push(actorId);
      }
    }
    return released;
  }

  /**
   * Signal an acute threat on an actor (e.g. fox/dog noticing the hedgehog), immediately
   * preempting any active micro event holding that actor!
   */
  public interruptForAcuteThreat(actorId: string, threatOwnerId = 'acute_threat'): boolean {
    const existing = this.reservations.get(actorId);
    if (!existing) return false;
    if (existing.priority >= ACTOR_PRIORITY.ACUTE_THREAT) return false;
    const cb = existing.onPreempt;
    this.reservations.delete(actorId);
    cb?.(threatOwnerId, ACTOR_PRIORITY.ACUTE_THREAT);
    return true;
  }

  public listReservations(): ReadonlyArray<Readonly<ActorReservation>> {
    return Array.from(this.reservations.values());
  }

  public clear(): void {
    this.reservations.clear();
  }
}
