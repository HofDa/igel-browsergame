import type { WorldPoint } from '../config/worldData';
import { dist, emptyTick, sound, tick } from './MicroEventPaketD';
import type { MicroEventDefinition } from './WildlifeMicroEvents';

export const LENGTH = 44;
export const END = 100;
const warm = ['late_summer', 'clear_autumn', 'dry_autumn'] as const;

// A shared ground track keeps the tail on the bends the head just passed.
export function slowWormPoint(exit: WorldPoint, direction: number, along: number): WorldPoint {
  return {
    x: exit.x + direction * (along - END),
    y: exit.y + 3.5 * Math.sin((along - END) * Math.PI / 17)
  };
}

export const SLOW_WORM: MicroEventDefinition = {
  id: 'ME-081', title: 'Blindschleiche', category: 'micro', eventKind: 'reactive',
  triggerMode: 'reactive', rarity: 'uncommon', species: ['anguis'],
  seasons: [...warm], weatherKinds: [...warm], timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  requiredWorldObjects: [], requiredHabitats: [], weight: 1, cooldownSeconds: 240,
  maxDurationSeconds: 14, maxPlayerDistancePx: 130, repeatable: true,
  abortConditions: ['story_event_started'], flags: { playerReactive: true, interruptible: true },

  evaluateSpecific(ctx, force) {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    if (!force && (!ctx.playerSniffing || ctx.playerCurled || ctx.playerSpeedPxPerSec > 35)) {
      return { eligible: false, failedReasons: ['In Ruhe am Laub, Totholz oder Kompost schnüffeln'] };
    }
    let best;
    let distance = force ? Infinity : 115;
    for (const trail of ctx.world.habitats.slowWormTrails) {
      const anchor = slowWormPoint(trail, trail.direction, LENGTH);
      const d = dist(anchor, ctx.playerPosition);
      if (d >= distance) continue;
      // The hedgehog's spines extend above its feet. Keep the entire opening pose in view.
      const centre = slowWormPoint(trail, trail.direction, LENGTH / 2);
      if (!force && (d < 24 || (Math.abs(centre.x - ctx.playerPosition.x) < LENGTH / 2 + 23 &&
          Math.abs(trail.y - ctx.playerPosition.y + 13) < 21))) continue;
      distance = d;
      best = { anchor, targetPoint: trail, actorIds: ['slow_worm'] };
    }
    return best ? { eligible: true, failedReasons: [], binding: best }
      : { eligible: false, failedReasons: ['Keine freie Spur ins Versteck'] };
  },

  createInstance(binding, _rng, ownerId) {
    const exit = binding.targetPoint!;
    const direction = Math.sign(exit.x - binding.anchor.x);
    let elapsed = 0;
    let along = LENGTH;
    let pause = 0;
    let noticed = false;
    let fleeing = false;
    let speed = 0;
    const frame = (rustle = false) => {
      const head = slowWormPoint(exit, direction, Math.min(along, END));
      const clip = fleeing ? 'escape' : pause > 0 ? 'freeze' : 'glide';
      return tick([{
        id: ownerId + '_slow_worm', kind: 'slow_worm', ...head, facing: direction > 0 ? 'e' : 'w',
        clip, liftPx: 0, alpha: Math.min(1, elapsed * 3),
        slowWorm: { along, exit }
      }], [
        { ...head, label: 'Blindschleiche', kind: 'actor' },
        { ...exit, label: 'Schlupfwinkel', kind: 'shelter' }
      ], rustle ? [sound(ownerId + '_rustle', 'leaf_rustle_distant', head, 0.22, 130, 'neutral')] : [],
      [], along >= END + LENGTH);
    };
    return {
      definitionId: 'ME-081', ownerId, actorIds: binding.actorIds, anchor: binding.anchor,
      getElapsedSeconds: () => elapsed,
      getPhase: () => fleeing ? 'fled_to_cover' : pause > 0 ? 'freeze' : along >= END ? 'hidden' : 'glide',
      start: () => frame(),
      update(dt, ctx) {
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        elapsed += dt;
        const d = dist(ctx.playerPosition, slowWormPoint(exit, direction, Math.min(along, END)));
        const startled = !fleeing && along < END && (d < 21 || (d < 84 && ctx.playerSpeedPxPerSec > 66));
        if (startled) {
          fleeing = true;
          pause = 0;
        } else if (!fleeing && !noticed && ctx.playerSniffing && d < 115 && along < END) {
          noticed = true;
          pause = 1.1;
          speed = 0;
        }
        pause = Math.max(0, pause - dt);
        if (!pause) {
          speed = Math.min(fleeing ? 54 : 12, speed + dt * (fleeing ? 160 : 42));
          along += speed * dt;
        }
        return frame(startled);
      },
      abort() {}, cleanup() {}
    };
  }
};
