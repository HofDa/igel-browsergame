import timing from '../config/climbTiming.json';
import type { BarrierContact, CrossingPlan } from './BarrierSystem';
import { crossingFrameTime, sampleCrossing, type CrossingFrame } from './CrossingTimeline';

export type ClimbClip = keyof typeof timing;
export const CLIMB_TIMING = timing;

export type ClimbSnapshot = CrossingFrame<ClimbClip>;

interface Sequence {
  plan: CrossingPlan;
  clip: ClimbClip;
  elapsedMs: number;
}

function sample({ plan, clip, elapsedMs }: Sequence): ClimbSnapshot {
  return sampleCrossing(plan, clip, elapsedMs, timing[clip]);
}

/** Owns one reserved crossing. Time is the only input until all paws are back on the ground. */
export class ClimbController {
  private sequence: Sequence | null = null;

  public start(contact: BarrierContact | null, requested: boolean): ClimbSnapshot | null {
    if (this.sequence || !contact?.plan) return null;
    const { assessment, plan } = contact;
    if (!requested && (assessment.interaction === 'inspect' || assessment.interaction === 'interact')) return null;
    const clip = plan.outcome === 'failed' ? 'climb_fail'
      : assessment.interaction === 'interact' ? 'climb_over' : 'step_over';
    this.sequence = { plan, clip, elapsedMs: 0 };
    return sample(this.sequence);
  }

  public getSnapshot(): ClimbSnapshot | null {
    return this.sequence ? sample(this.sequence) : null;
  }

  public update(seconds: number): ClimbSnapshot | null {
    if (!this.sequence) return null;
    this.sequence.elapsedMs += Number.isFinite(seconds) ? Math.max(0, seconds) * 1000 : 0;
    const snapshot = sample(this.sequence);
    if (snapshot.complete) this.sequence = null;
    return snapshot;
  }

  public stepFrame(delta: -1 | 1): ClimbSnapshot | null {
    if (!this.sequence) return null;
    const current = sample(this.sequence);
    const frame = Math.max(0, Math.min(current.frameCount - 1, current.frameIndex + delta));
    this.sequence.elapsedMs = crossingFrameTime(timing[current.clip], frame);
    return sample(this.sequence);
  }

  public reset(): void {
    this.sequence = null;
  }
}
