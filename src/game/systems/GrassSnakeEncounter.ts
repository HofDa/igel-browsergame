import { GARDEN_POND } from '../config/waterGarden';
import type { WorldPoint } from '../config/worldData';
import { dist, emptyTick, sound, tick } from './MicroEventPaketD';
import type { MicroEventDefinition } from './WildlifeMicroEvents';

const warm = ['late_summer', 'clear_autumn', 'dry_autumn'] as const;
const sites = GARDEN_POND.shores.filter(s => s.material === 'silt').map(s => {
  const dir = s.side === 'west' ? 1 : -1;
  const x = dir === 1 ? GARDEN_POND.geometry.x : GARDEN_POND.geometry.x + GARDEN_POND.geometry.width;
  return { x: x - dir * 10, y: s.geometry.y + s.geometry.height / 2 - 9, dir };
});

// Sample the resting bends and the wider swimming strokes at equal distances.
// Every vertebra follows this track, so the body keeps its length crossing the bank.
function makeTrack() {
  const points: WorldPoint[] = [];
  for (let x = -76; x <= 152; x += 0.125) {
    const y = x < 0 ? 9 * Math.sin(x / 6) : 11 * Math.sin(x / 10) + 4 * Math.sin(x / 10) * Math.exp(-x / 8);
    const prev = points.at(-1);
    if (!prev) {
      points.push({ x, y });
      continue;
    }
    const distance = Math.hypot(x - prev.x, y - prev.y);
    if (distance >= 0.5) points.push({
      x: prev.x + (x - prev.x) * 0.5 / distance,
      y: prev.y + (y - prev.y) * 0.5 / distance
    });
  }
  return points;
}
const track = makeTrack();
const start = track.findIndex(p => p.x >= 0);
const water = track.findIndex(p => p.x >= 10);
const dive = track.findIndex(p => p.x >= 124);
export const SNAKE_SEGMENTS = 144;
export const snakePoint = (index: number) => track[index]!;

export const GRASS_SNAKE: MicroEventDefinition = {
  id: 'ME-082', title: 'Ringelnatter am Teich', category: 'micro', eventKind: 'reactive',
  triggerMode: 'reactive', rarity: 'rare', species: ['natrix'],
  seasons: [...warm], weatherKinds: [...warm], timePhases: ['DUSK', 'DAWN', 'SUNRISE_WARNING'],
  requiredWorldObjects: ['water_body'], requiredHabitats: [], weight: 1, cooldownSeconds: 420,
  maxDurationSeconds: 16, maxPlayerDistancePx: 178, repeatable: true,
  abortConditions: ['story_event_started'], flags: { playerReactive: true, interruptible: true },
  evaluateSpecific(ctx, force) {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const site = sites.filter(s => force || (s.x - ctx.playerPosition.x) * s.dir > 0)
      .sort((a, b) => dist(a, ctx.playerPosition) - dist(b, ctx.playerPosition))[0];
    if (!site || (!force && dist(site, ctx.playerPosition) > 178)) {
      return { eligible: false, failedReasons: ['Kein flaches Teichufer in der Nähe'] };
    }
    return { eligible: true, failedReasons: [], binding: {
      anchor: site, actorIds: ['grass_snake'], meta: { dir: site.dir }
    } };
  },

  createInstance({ anchor, actorIds, meta }, rng, ownerId) {
    const dir = Number(meta!.dir);
    const rest = 5 + rng() * 1.5;
    let elapsed = 0;
    let index = start;
    let speed = 0;
    let startled = false;
    const phase = () => index >= dive ? 'dive' : index >= water ? 'swim' : speed ? 'slide' : 'bask';
    const frame = (splash = false) => {
      const cursor = Math.floor(index);
      const p = snakePoint(cursor);
      const head = { x: anchor.x + dir * p.x, y: anchor.y + p.y };
      const alpha = Math.min(1, elapsed * 3, Math.max(0, 1 - (index - dive) / 42));
      return tick([{
        kind: 'grass_snake', id: ownerId + '_snake', ...head, facing: dir > 0 ? 'e' : 'w',
        clip: phase(), liftPx: 0, alpha, grassSnake: { cursor, elapsed, anchor }
      }], [
        { ...head, label: 'Ringelnatter', kind: 'actor' },
        { x: anchor.x + dir * 10, y: anchor.y, label: 'Flachufer', kind: 'waypoint' }
      ], splash ? [sound(ownerId + '_splash', 'bird_splash', head, 0.24, 155, 'neutral')] : [], [], index >= dive + 42);
    };
    return {
      definitionId: 'ME-082', ownerId, actorIds, anchor,
      getPhase: () => phase() + (startled ? '(startled)' : '(calm)'),
      getElapsedSeconds: () => elapsed, start: () => frame(),
      update(dt, ctx) {
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        elapsed += dt;
        const before = index;
        const distance = dist(ctx.playerPosition, anchor);
        if (!speed && (distance < 70 || (ctx.playerSpeedPxPerSec > 66 && distance < 108))) startled = true;
        if (startled || elapsed >= rest) {
          speed = Math.min(startled ? 98 : 68, speed + dt * (startled ? 240 : 105));
          index = Math.min(dive + 42, index + speed * dt);
        }
        return frame(before < water && index >= water);
      },
      abort() {}, cleanup() {}
    };
  }
};
