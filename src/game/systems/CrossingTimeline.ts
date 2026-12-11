import type { WorldPoint } from '../config/worldData';
import type { CrossingPlan } from './BarrierSystem';

export interface CrossingTiming {
  durationsMs: readonly number[];
  travel: readonly number[];
  lift: readonly number[];
}

export interface CrossingFrame<Clip extends string> {
  plan: CrossingPlan;
  clip: Clip;
  frameIndex: number;
  frameCount: number;
  position: WorldPoint;
  liftPx: number;
  complete: boolean;
}

export function crossingFrameTime(timing: CrossingTiming, index: number): number {
  return timing.durationsMs.slice(0, index).reduce((sum, ms) => sum + ms, 0);
}

export function sampleCrossing<Clip extends string>(
  plan: CrossingPlan, clip: Clip, elapsedMs: number, { durationsMs, travel, lift }: CrossingTiming
): CrossingFrame<Clip> {
  let elapsedInFrame = elapsedMs;
  const lastFrame = durationsMs.length - 1;
  let index = 0;
  while (index < lastFrame && elapsedInFrame >= durationsMs[index]!) {
    elapsedInFrame -= durationsMs[index++]!;
  }
  const next = Math.min(index + 1, lastFrame);
  const fraction = Math.min(1, elapsedInFrame / durationsMs[index]!);
  const progress = travel[index]! + (travel[next]! - travel[index]!) * fraction;
  return {
    plan, clip, frameIndex: index, frameCount: durationsMs.length,
    position: {
      x: plan.start.x + (plan.end.x - plan.start.x) * progress,
      y: plan.start.y + (plan.end.y - plan.start.y) * progress
    },
    liftPx: Math.round(lift[index]! + (lift[next]! - lift[index]!) * fraction),
    complete: index === lastFrame && elapsedInFrame >= durationsMs[index]!
  };
}
