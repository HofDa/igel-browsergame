import { BARRIER_GARDEN_BOUNDS, GARDEN_BARRIERS } from '../config/barrierGarden';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { BarrierSystem, type BarrierContact, type BarrierReachability } from './BarrierSystem';
import { ClimbController, type ClimbSnapshot } from './ClimbController';

const HINT_SECONDS = 4;
const FENCE_ID = 'garden-fence';

export class BarrierGarden {
  public readonly barriers: BarrierSystem;
  public readonly climb = new ClimbController();
  private readonly shownHints = new Set<string>();
  private readonly crossedSteps = new Set<string>();
  private hintRemaining = 0;
  private previousPassageSide = 0;
  private enteredPassage = false;
  public hint: string | null = null;
  public lastCrossing: ClimbSnapshot | null = null;

  constructor(private readonly footprint: WorldRect) {
    this.barriers = new BarrierSystem(GARDEN_BARRIERS, footprint, BARRIER_GARDEN_BOUNDS);
  }

  public start(contact: BarrierContact | null, requested: boolean): ClimbSnapshot | null {
    const next = this.climb.start(contact, requested);
    if (!next && requested && contact?.assessment.passability === 'trap') {
      this.showOutcome(contact.barrier.id, 'blocked');
    }
    return next;
  }

  public trackWalk(from: WorldPoint, to: WorldPoint): void {
    const passage = this.barriers.getPassage(FENCE_ID);
    if (!passage) return;
    const near = passage.y - this.footprint.y - this.footprint.height;
    const far = passage.y + passage.height - this.footprint.y;
    const outside = (p: WorldPoint): number => p.y <= near ? -1 : p.y >= far ? 1 : 0;
    const previous = outside(from);
    if (previous !== 0) this.previousPassageSide = previous;
    if (this.barriers.crossedPassage(from, to)) this.enteredPassage = true;
    const next = outside(to);
    if (next !== 0) {
      if (this.enteredPassage && this.previousPassageSide === -next) this.showOutcome(FENCE_ID, 'crossed');
      this.enteredPassage = false;
      this.previousPassageSide = next;
    }
  }

  public finish(snapshot: ClimbSnapshot): void {
    this.lastCrossing = snapshot;
    const { barrierId, outcome } = snapshot.plan;
    const barrier = GARDEN_BARRIERS.find(item => item.id === barrierId);
    if (!barrier) return;
    if (outcome === 'failed') this.showOutcome(barrierId, 'blocked');
    else if (barrier.hasIntermediateSteps && barrier.stepRouteId) {
      this.crossedSteps.add(barrierId);
      const steps = GARDEN_BARRIERS.filter(item => item.stepRouteId === barrier.stepRouteId);
      if (steps.every(step => this.crossedSteps.has(step.id))) {
        for (const step of steps) this.showOutcome(step.id, 'crossed');
      }
    } else {
      this.showOutcome(barrierId, 'crossed');
    }
  }

  public updateHint(seconds: number, near: BarrierContact | null): void {
    this.hintRemaining = Math.max(0, this.hintRemaining - seconds);
    if (this.hintRemaining === 0) this.hint = null;
    if (near?.assessment.passability === 'trap') this.showOutcome(near.barrier.id, 'blocked');
  }

  public clearPassageProgress(): void {
    this.previousPassageSide = 0;
    this.enteredPassage = false;
  }

  public reachability(from: WorldPoint): { walking: BarrierReachability; withClimb: BarrierReachability } {
    return {
      walking: this.barriers.reachableFrom(from, { allowClimb: false }),
      withClimb: this.barriers.reachableFrom(from)
    };
  }

  public reset(): void {
    this.climb.reset();
    this.barriers.clearOverrides();
    this.shownHints.clear();
    this.crossedSteps.clear();
    this.hint = null;
    this.hintRemaining = 0;
    this.clearPassageProgress();
    this.lastCrossing = null;
  }

  private showOutcome(id: string, outcome: 'crossed' | 'blocked'): void {
    const key = `${id}:${outcome}`;
    if (this.shownHints.has(key)) return;
    const barrier = GARDEN_BARRIERS.find(candidate => candidate.id === id);
    const message = outcome === 'crossed' ? barrier?.successHint : barrier?.blockedHint;
    if (!message) return;
    this.shownHints.add(key);
    this.hint = message;
    this.hintRemaining = HINT_SECONDS;
  }
}
