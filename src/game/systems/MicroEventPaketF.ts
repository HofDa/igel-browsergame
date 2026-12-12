import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { ACTOR_PRIORITY } from './EventActorController';
import { computeLookAt } from './MicroEventActions';
import { coverPoints, dist, emptyTick, glide, sound, tick } from './MicroEventPaketD';
import { pickCover } from './MicroEventPaketE';
import type { WeatherKind } from './WeatherSeasonSystem';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroEventDefinition,
  MicroEventEvalContext,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroSoundEvent,
  MicroWaypointDebug
} from './WildlifeMicroEvents';

/**
 * Paket F: birds and small animals whose sprites were already in the repository (blackbird, sparrow,
 * caterpillar, lizard) plus the garden snail. Same contract as the other packages: real prey stays a
 * real FoodItem (no copies), every animal is reserved through the EventActorController, the player
 * keeps control and nothing pops up.
 */

export const ALL_WEATHER: readonly WeatherKind[] = ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'];

/** Stable per-structure hash: decides once which hedges hold a roosting bird or a caterpillar. */
export function stableHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A point that no collider covers, tried in order; falls back to the first. */
export function freeSpot(ctx: MicroEventEvalContext, candidates: readonly WorldPoint[], margin = 6): WorldPoint {
  for (const c of candidates) {
    const blocked = ctx.world.solidColliders.some(
      (r) => c.x >= r.x - margin && c.x <= r.x + r.width + margin && c.y >= r.y - margin && c.y <= r.y + r.height + margin
    );
    if (!blocked) return { ...c };
  }
  return { ...candidates[0]! };
}

// ---------------------------------------------------------------------------------------------
// Birds: a ground position, a lift above it and an optional flight arc
// ---------------------------------------------------------------------------------------------

interface Flight {
  from: WorldPoint;
  to: WorldPoint;
  fromLift: number;
  toLift: number;
  height: number;
  seconds: number;
  t: number;
}

export interface Bird {
  id: string;
  pos: WorldPoint;
  lift: number;
  facing: Direction8;
  clip: string;
  alpha: number;
  angle: number;
  timer: number;
  flight: Flight | null;
}

export function makeBird(id: string, pos: WorldPoint, lift = 0, facing: Direction8 = 's'): Bird {
  return { id, pos: { ...pos }, lift, facing, clip: 'idle', alpha: 1, angle: 0, timer: 0, flight: null };
}

export function flyTo(b: Bird, to: WorldPoint, toLift: number, speed = 115, height = 24): void {
  const d = dist(b.pos, to);
  b.flight = { from: { ...b.pos }, to: { ...to }, fromLift: b.lift, toLift, height, seconds: Math.max(0.45, d / speed), t: 0 };
  b.facing = computeLookAt(b.pos, to, b.facing);
  b.clip = 'fly';
  b.angle = 0;
}

/** Advances the flight arc; true once the bird has arrived. */
export function stepFlight(b: Bird, dt: number): boolean {
  const f = b.flight;
  if (!f) return true;
  f.t = Math.min(f.seconds, f.t + dt);
  const k = f.t / f.seconds;
  b.pos = { x: f.from.x + (f.to.x - f.from.x) * k, y: f.from.y + (f.to.y - f.from.y) * k };
  b.lift = f.fromLift + (f.toLift - f.fromLift) * k + f.height * Math.sin(Math.PI * k);
  if (k >= 1) {
    b.flight = null;
    return true;
  }
  return false;
}

function birdVisual(b: Bird, kind: 'blackbird' | 'sparrow'): MicroActorVisual {
  return {
    id: b.id,
    kind,
    x: b.pos.x,
    y: b.pos.y,
    facing: b.facing,
    clip: b.clip,
    liftPx: b.lift,
    alpha: b.alpha,
    extra: b.angle !== 0 ? { angle: b.angle } : undefined
  };
}

/** A hedgehog close by and moving (or simply very close) makes a ground bird take off. */
function scaresBird(ctx: MicroEventEvalContext, at: WorldPoint, radius: number): boolean {
  const d = dist(ctx.playerPosition, at);
  return d < radius * 0.55 || (d < radius && ctx.playerSpeedPxPerSec > 20);
}

function alarm(ownerId: string, at: WorldPoint, n: number): MicroSoundEvent[] {
  return [
    sound(`${ownerId}_flush_${n}`, 'bird_flush', at, 0.5, 220),
    { ...sound(`${ownerId}_alarm_${n}`, 'blackbird_alarm', at, 0.62, 340), variant: n }
  ];
}

// =============================================================================================
// ME-004 – Die jagende Amsel (Turdus merula zieht einen echten Regenwurm aus dem Rasen)
// =============================================================================================

const ME_004_BLACKBIRD_WORM: MicroEventDefinition = {
  id: 'ME-004',
  title: 'Die jagende Amsel',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, consumesResource: true },
  species: ['turdus_merula', 'earthworm'],
  requiredWorldObjects: ['earthworm'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  // Blackbirds hunt worms on lawns in the half-light; in frost the worms stay deep
  timePhases: ['DUSK', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  requiredHabitats: ['moistSoil', 'shortGrass'],
  weight: 1.0,
  cooldownSeconds: 220,
  maxDurationSeconds: 24,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: { id: string; x: number; y: number; d: number } | null = null;
    for (const p of ctx.world.getLivePrey()) {
      if (p.type !== 'earthworm' || !p.available) continue;
      const d = dist(p, ctx.playerPosition);
      if (!force && (d < 100 || d > 300)) continue;
      if (!ctx.actors.canReserve(`food:${p.id}`, 'micro:ME-004', ACTOR_PRIORITY.AMBIENT_MICRO)) continue;
      if (!best || d < best.d) best = { id: p.id, x: p.x, y: p.y, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Kein Regenwurm in Beobachtungsdistanz'] };
    const entry = pickCover(ctx, best, 50, 240, ctx.playerPosition);
    if (!entry) return { eligible: false, failedReasons: ['Keine Hecke, aus der die Amsel kommen könnte'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.x, y: best.y },
        actorIds: ['ambient_blackbird', `food:${best.id}`],
        worldObjectId: best.id,
        meta: { foodId: best.id, entry }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const foodId = String(binding.meta?.foodId ?? '');
    const worm = binding.anchor;
    const entry = (binding.meta?.entry as WorldPoint | undefined) ?? worm;
    const toEntry = Math.max(1, dist(worm, entry));
    const land = { x: worm.x + ((entry.x - worm.x) / toEntry) * 30, y: worm.y + ((entry.y - worm.y) / toEntry) * 30 };
    const strikeAt = { x: worm.x + ((entry.x - worm.x) / toEntry) * 8, y: worm.y + ((entry.y - worm.y) / toEntry) * 8 };
    const bird = makeBird(`${ownerId}_blackbird`, entry, 12);
    let elapsed = 0;
    let phaseTime = 0;
    let hops = 0;
    let wormHeld = false;
    let outcome: 'pending' | 'pulled_worm' | 'worm_slipped_back' | 'hedgehog_was_faster' | 'flushed_by_hedgehog' = 'pending';
    let phase: 'fly_in' | 'hop' | 'listen' | 'strike' | 'tug' | 'fly_off' = 'fly_in';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };
    flyTo(bird, land, 0, 120, 20);

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        [birdVisual(bird, 'blackbird')],
        [
          { label: 'Amsel', x: bird.pos.x, y: bird.pos.y, kind: 'actor' },
          { label: 'Regenwurm', x: worm.x, y: worm.y, kind: 'waypoint' },
          { label: 'Amsel-Hecke', x: entry.x, y: entry.y, kind: 'shelter' }
        ],
        sounds,
        [],
        done
      );

    const releaseWorm = (ctx: MicroEventEvalContext): void => {
      if (wormHeld && ctx.world.isPreyAvailable(foodId)) ctx.world.clearPreyOverride(foodId);
      wormHeld = false;
    };

    const leave = (ctx: MicroEventEvalContext): void => {
      releaseWorm(ctx);
      const away = pickCover(ctx, bird.pos, 80, 300, ctx.playerPosition) ?? entry;
      flyTo(bird, away, 12, 135, 30);
      setPhase('fly_off');
    };

    return {
      definitionId: 'ME-004',
      ownerId,
      actorIds: binding.actorIds,
      anchor: worm,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_in`, 'bird_flush', entry, 0.3, 180, 'neutral')]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase !== 'fly_off' && phase !== 'fly_in' && scaresBird(ctx, bird.pos, 72)) {
          outcome = 'flushed_by_hedgehog';
          sounds.push(...alarm(ownerId, bird.pos, 0));
          leave(ctx);
          return build(sounds);
        }

        if (phase === 'fly_in') {
          if (stepFlight(bird, dt)) {
            bird.clip = 'idle';
            setPhase('listen');
          }
        } else if (phase === 'listen') {
          // Head cocked to one side: blackbirds find worms mostly by sight at the burrow mouth
          bird.clip = 'idle';
          bird.facing = computeLookAt(bird.pos, worm, bird.facing);
          if (phaseTime >= 0.9) setPhase(hops >= 2 || dist(bird.pos, strikeAt) < 2 ? 'strike' : 'hop');
        } else if (phase === 'hop') {
          bird.clip = 'hop';
          const arrived = glide(bird.pos, strikeAt, 26, dt);
          if (arrived || phaseTime >= 0.55) {
            hops += 1;
            setPhase(arrived ? 'strike' : 'listen');
          }
        } else if (phase === 'strike') {
          bird.clip = 'peck';
          if (phaseTime >= 0.7) {
            if (!ctx.world.isPreyAvailable(foodId)) {
              outcome = 'hedgehog_was_faster';
              leave(ctx);
            } else {
              wormHeld = true;
              setPhase('tug');
            }
          }
        } else if (phase === 'tug') {
          bird.clip = 'peck';
          if (!ctx.world.isPreyAvailable(foodId)) {
            outcome = 'hedgehog_was_faster';
            leave(ctx);
            return build(sounds);
          }
          // Tug of war: the worm is stretched out of its burrow toward the beak
          const k = Math.min(1, phaseTime / 1.8);
          ctx.world.overridePreyPose(foodId, worm.x + (strikeAt.x - worm.x) * k * 0.5, worm.y + (strikeAt.y - worm.y) * k * 0.5, computeLookAt(worm, strikeAt, 's'), 'crawl');
          bird.angle = Math.sin(phaseTime * 14) * 6;
          if (phaseTime >= 1.8) {
            bird.angle = 0;
            wormHeld = false;
            if (rng() < 0.62) {
              outcome = 'pulled_worm';
              // Gone for the night: a real competitor for the hedgehog's food
              ctx.world.hidePreyTemporarily(foodId, 600);
            } else {
              outcome = 'worm_slipped_back';
              sounds.push(sound(`${ownerId}_slip`, 'worm_burrow', worm, 0.3, 140, 'neutral'));
              ctx.world.hidePreyTemporarily(foodId, 25);
            }
            leave(ctx);
          }
        } else if (phase === 'fly_off') {
          const arrived = stepFlight(bird, dt);
          if (arrived) bird.alpha = Math.max(0, bird.alpha - dt * 3);
          if (arrived && bird.alpha <= 0) return build(sounds, true);
        }
        return build(sounds);
      },
      abort(_reason, ctx) {
        releaseWorm(ctx);
      },
      cleanup(ctx) {
        releaseWorm(ctx);
      }
    };
  }
};

// =============================================================================================
// ME-010 – Der aufgeschreckte Vogel (Amsel fliegt mit Warnruf aus der Hecke)
// =============================================================================================

const ME_010_FLUSHED_BIRD: MicroEventDefinition = {
  id: 'ME-010',
  title: 'Der aufgeschreckte Vogel',
  category: 'micro',
  eventKind: 'reactive',
  rarity: 'common',
  triggerMode: 'reactive',
  flags: { interruptible: true, playerReactive: true },
  species: ['turdus_merula'],
  requiredWorldObjects: ['hedge'],
  seasons: ALL_WEATHER,
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ALL_WEATHER,
  requiredHabitats: ['hedge', 'denseVegetation'],
  weight: 1.0,
  cooldownSeconds: 75,
  maxDurationSeconds: 14,
  repeatable: true,
  maxPlayerDistancePx: 80,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    if (!force && ctx.playerSpeedPxPerSec < 30) {
      return { eligible: false, failedReasons: ['Igel schleicht leise – kein Vogel schreckt auf'] };
    }
    let best: { id: string; x: number; y: number; d: number } | null = null;
    const radius = force ? 420 : 34;
    for (const c of coverPoints(ctx)) {
      // Only some hedges hold a sleeping bird; the same ones every night
      if (Math.abs(c.x - ctx.playerPosition.x) > radius || Math.abs(c.y - ctx.playerPosition.y) > radius) continue;
      if (stableHash(c.id) % 3 !== 0) continue;
      const d = dist(c, ctx.playerPosition);
      if (d > radius) continue;
      if (!best || d < best.d) best = { ...c, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Kein Schlafplatz eines Vogels in unmittelbarer Nähe'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: { x: best.x, y: best.y }, actorIds: ['ambient_blackbird', `roost:${best.id}`] }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const roost = binding.anchor;
    const bird = makeBird(`${ownerId}_blackbird`, roost, 10);
    let landing: WorldPoint = { ...roost };
    let elapsed = 0;
    let phaseTime = 0;
    let scolds = 0;
    let outcome: 'pending' | 'settled_in_cover' | 'flushed_twice' = 'pending';
    let phase: 'burst' | 'scold' | 'hide' | 'fly_away' = 'burst';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        [birdVisual(bird, 'blackbird')],
        [
          { label: 'Schlafplatz', x: roost.x, y: roost.y, kind: 'shelter' },
          { label: 'Amsel', x: bird.pos.x, y: bird.pos.y, kind: 'actor' },
          { label: 'Landeplatz', x: landing.x, y: landing.y, kind: 'waypoint' }
        ],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-010',
      ownerId,
      actorIds: binding.actorIds,
      anchor: roost,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        // Bursts out on the far side, away from the hedgehog that blundered into its roost
        landing = pickCover(ctx, roost, 110, 260, ctx.playerPosition) ?? {
          x: roost.x + (roost.x - ctx.playerPosition.x >= 0 ? 150 : -150),
          y: roost.y - 20
        };
        flyTo(bird, landing, 8, 150, 26);
        return build([...alarm(ownerId, roost, Math.floor(rng() * 3)), sound(`${ownerId}_leaves`, 'hedge_rustle', roost, 0.45, 200)]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase === 'burst') {
          if (stepFlight(bird, dt)) {
            bird.clip = 'sing';
            setPhase('scold');
          }
        } else if (phase === 'scold') {
          // Keeps scolding from a low branch for a moment, facing the intruder
          bird.facing = computeLookAt(bird.pos, ctx.playerPosition, bird.facing);
          if (scolds < 2 && phaseTime >= 0.4 + scolds * 1.1) {
            scolds += 1;
            sounds.push({ ...sound(`${ownerId}_scold_${scolds}`, 'blackbird_alarm', bird.pos, 0.45, 300), variant: scolds });
          }
          if (scaresBird(ctx, bird.pos, 70)) {
            outcome = 'flushed_twice';
            const dx = bird.pos.x - ctx.playerPosition.x;
            const dy = bird.pos.y - ctx.playerPosition.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            flyTo(bird, { x: bird.pos.x + (dx / len) * 320, y: bird.pos.y + (dy / len) * 200 }, 60, 160, 20);
            sounds.push(...alarm(ownerId, bird.pos, 2));
            setPhase('fly_away');
          } else if (phaseTime >= 2.8) {
            outcome = 'settled_in_cover';
            bird.clip = 'idle';
            setPhase('hide');
          }
        } else if (phase === 'hide') {
          bird.alpha = Math.max(0, bird.alpha - dt * 1.4);
          if (bird.alpha <= 0) return build(sounds, true);
        } else {
          const arrived = stepFlight(bird, dt);
          bird.alpha = Math.max(0, bird.alpha - dt * 0.6);
          if (arrived || bird.alpha <= 0) return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-015 – Die Schneckenwanderung (Cepaea nemoralis kriecht in feuchter Nacht über den Weg)
// =============================================================================================

const SNAIL_SPEED = 2.4;

function nearLeafLitter(ctx: MicroEventEvalContext, p: WorldPoint, margin: number): boolean {
  return ctx.world.habitats.leafZones.some(
    (r) => p.x >= r.x - margin && p.x <= r.x + r.width + margin && p.y >= r.y - margin && p.y <= r.y + r.height + margin
  );
}

const ME_015_SNAIL_TREK: MicroEventDefinition = {
  id: 'ME-015',
  title: 'Die Schneckenwanderung',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['cepaea_nemoralis'],
  requiredWorldObjects: ['garden_snail'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  // Snails need damp: rain, or dew on the leaf litter; dry autumn and frost keep them sealed in
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night'],
  requiredHabitats: ['moistSoil', 'leafLitter'],
  weight: 1.0,
  cooldownSeconds: 200,
  maxDurationSeconds: 30,
  repeatable: true,
  maxPlayerDistancePx: 300,
  abortConditions: ['story_event_started', 'snail_eaten'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: { id: string; x: number; y: number; d: number } | null = null;
    for (const p of ctx.world.getLivePrey()) {
      if (p.type !== 'garden_snail' || !p.available) continue;
      const d = dist(p, ctx.playerPosition);
      if (!force && (d < 60 || d > 280)) continue;
      if (!force && ctx.weather !== 'rain_night' && !nearLeafLitter(ctx, p, 60)) continue;
      if (!ctx.actors.canReserve(`food:${p.id}`, 'micro:ME-015', ACTOR_PRIORITY.AMBIENT_MICRO)) continue;
      if (!best || d < best.d) best = { id: p.id, x: p.x, y: p.y, d };
    }
    if (!best) {
      return {
        eligible: false,
        failedReasons: [ctx.weather === 'rain_night' ? 'Keine Schnecke in Sichtweite' : 'Keine Schnecke an feuchter Laubstreu']
      };
    }
    // Toward the next cover, at most a few body lengths: snails are slow
    const cover = pickCover(ctx, best, 30, 140);
    const dx = cover ? cover.x - best.x : 40;
    const dy = cover ? cover.y - best.y : 8;
    const len = Math.max(1, Math.hypot(dx, dy));
    const reach = Math.min(46, len);
    const target = { x: best.x + (dx / len) * reach, y: best.y + (dy / len) * reach };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: { x: best.x, y: best.y }, actorIds: [`food:${best.id}`], worldObjectId: best.id, targetPoint: target, meta: { foodId: best.id } }
    };
  },

  createInstance(binding, _rng, ownerId): MicroEventInstance {
    const foodId = String(binding.meta?.foodId ?? '');
    const start = binding.anchor;
    const target = binding.targetPoint ?? { x: start.x + 40, y: start.y };
    const pos = { ...start };
    const facing = computeLookAt(start, target, 'e');
    let elapsed = 0;
    let retractedFor = 0;
    let retractions = 0;
    let holding = false;
    let outcome: 'pending' | 'crossed' | 'eaten_by_hedgehog' = 'pending';
    let phase: 'crawl' | 'retracted' | 'done' = 'crawl';

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        // The glistening mucus trail is what tells of the snail's route later in the night
        [{ id: `${ownerId}_trail`, kind: 'slime_trail', x: pos.x, y: pos.y, facing, clip: 'trail', liftPx: 0, alpha: 0.8, extra: { x2: start.x, y2: start.y } }],
        [
          { label: 'Schnecke', x: pos.x, y: pos.y, kind: 'actor' },
          { label: 'Schneckenziel', x: target.x, y: target.y, kind: 'waypoint' }
        ],
        sounds,
        [],
        done
      );

    const release = (ctx: MicroEventEvalContext): void => {
      if (holding && ctx.world.isPreyAvailable(foodId)) ctx.world.clearPreyOverride(foodId);
      holding = false;
    };

    return {
      definitionId: 'ME-015',
      ownerId,
      actorIds: binding.actorIds,
      anchor: start,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        holding = true;
        ctx.world.overridePreyPose(foodId, pos.x, pos.y, facing, 'crawl');
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        // Still a real snail: the hedgehog may simply eat it on the way
        if (!ctx.world.isPreyAvailable(foodId)) {
          outcome = 'eaten_by_hedgehog';
          holding = false;
          phase = 'done';
          return build(sounds, true);
        }
        const pd = dist(ctx.playerPosition, pos);
        if (phase === 'crawl') {
          if (pd < 34) {
            retractions += 1;
            retractedFor = 0;
            phase = 'retracted';
            sounds.push(sound(`${ownerId}_retract_${retractions}`, 'snail_retract', pos, 0.2, 90, 'neutral'));
            ctx.world.overridePreyPose(foodId, pos.x, pos.y, facing, 'retract');
          } else {
            const arrived = glide(pos, target, SNAIL_SPEED, dt);
            ctx.world.overridePreyPose(foodId, pos.x, pos.y, facing, 'crawl');
            if (arrived) {
              outcome = 'crossed';
              phase = 'done';
              release(ctx);
              return build(sounds, true);
            }
          }
        } else if (phase === 'retracted') {
          // Comes out again only once the disturbance has kept away for a while
          retractedFor = pd > 50 ? retractedFor + dt : 0;
          if (retractedFor >= 3.2) phase = 'crawl';
        }
        if (elapsed >= 27) {
          outcome = 'crossed';
          phase = 'done';
          release(ctx);
          return build(sounds, true);
        }
        return build(sounds);
      },
      abort(_reason, ctx) {
        release(ctx);
      },
      cleanup(ctx) {
        release(ctx);
      }
    };
  }
};

// =============================================================================================
// ME-024 – Raupe am Faden (Spannerraupe lässt sich aus dem gestreiften Strauch ab)
// =============================================================================================

const CANOPY_LIFT = 30;
const HANG_LIFT = 11;

const ME_024_CATERPILLAR_SILK: MicroEventDefinition = {
  id: 'ME-024',
  title: 'Raupe am Faden',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'uncommon',
  triggerMode: 'reactive',
  flags: { interruptible: true, playerReactive: true },
  species: ['geometridae_larva'],
  requiredWorldObjects: ['bush'],
  seasons: ['late_summer', 'clear_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn'],
  requiredHabitats: ['hedge', 'denseVegetation'],
  weight: 1.0,
  cooldownSeconds: 90,
  maxDurationSeconds: 16,
  repeatable: true,
  maxPlayerDistancePx: 60,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    if (!force && ctx.playerSpeedPxPerSec < 18) {
      return { eligible: false, failedReasons: ['Strauch wird nicht gestreift'] };
    }
    let best: { id: string; x: number; y: number; d: number } | null = null;
    const radius = force ? 420 : 24;
    for (const c of coverPoints(ctx)) {
      if (Math.abs(c.x - ctx.playerPosition.x) > radius || Math.abs(c.y - ctx.playerPosition.y) > radius) continue;
      if (stableHash(c.id) % 2 !== 1) continue;
      const d = dist(c, ctx.playerPosition);
      if (d > radius) continue;
      if (!best || d < best.d) best = { ...c, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Kein Strauch mit Raupen gestreift'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: { x: best.x, y: best.y }, actorIds: [`caterpillar:${best.id}`] }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const pos = { x: binding.anchor.x + (rng() - 0.5) * 14, y: binding.anchor.y + 6 };
    const hangSeconds = 3.4 + rng() * 1.6;
    let lift = CANOPY_LIFT;
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let outcome: 'pending' | 'climbed_back' | 'waited_out_disturbance' = 'pending';
    let phase: 'drop' | 'hang' | 'climb' | 'vanish' = 'drop';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const sway = phase === 'hang' ? Math.sin(phaseTime * 2.3) * 14 : Math.sin(elapsed * 1.7) * 5;
      return tick(
        [
          {
            id: `${ownerId}_caterpillar`,
            kind: 'caterpillar',
            x: pos.x,
            y: pos.y,
            facing: 'e',
            clip: phase === 'climb' ? 'crawl' : 'idle',
            liftPx: lift,
            alpha,
            // Turned head down on its thread; the thread runs up into the foliage
            extra: { angle: 90 + sway, threadTop: CANOPY_LIFT + 6 }
          }
        ],
        [{ label: 'Raupe am Faden', x: pos.x, y: pos.y, kind: 'actor' }],
        sounds,
        [],
        done
      );
    };

    return {
      definitionId: 'ME-024',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([{ ...sound(`${ownerId}_brush`, 'hedge_rustle', pos, 0.22, 140, 'neutral'), soundClass: 'environmental' }]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase === 'drop') {
          // Lets go and abseils: out of reach of whatever shook the leaves
          alpha = Math.min(1, alpha + dt * 6);
          lift = Math.max(HANG_LIFT, CANOPY_LIFT - (phaseTime / 0.55) * (CANOPY_LIFT - HANG_LIFT));
          if (lift <= HANG_LIFT) setPhase('hang');
        } else if (phase === 'hang') {
          const disturbed = dist(ctx.playerPosition, pos) < 22;
          if (disturbed && outcome === 'pending' && phaseTime > hangSeconds) outcome = 'waited_out_disturbance';
          if (phaseTime >= hangSeconds && (!disturbed || phaseTime >= hangSeconds + 4)) setPhase('climb');
        } else if (phase === 'climb') {
          // Reels itself up the thread again, slowly
          lift = Math.min(CANOPY_LIFT, HANG_LIFT + (phaseTime / 3.2) * (CANOPY_LIFT - HANG_LIFT));
          if (lift >= CANOPY_LIFT) {
            if (outcome === 'pending') outcome = 'climbed_back';
            setPhase('vanish');
          }
        } else {
          alpha = Math.max(0, alpha - dt * 2.5);
          if (alpha <= 0) return build([], true);
        }
        return build();
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-033 – Sandbad (Haussperlinge baden im trockenen Boden vor dem Hühnerauslauf)
// ME-034 – Badende Amsel (Gefiederbad am flachen Teichrand)
// =============================================================================================

interface BathConfig {
  id: 'ME-033' | 'ME-034';
  kind: 'sparrow' | 'blackbird';
  count: number;
  bathSeconds: number;
  label: string;
}

function createBathInstance(
  cfg: BathConfig,
  spot: WorldPoint,
  entry: WorldPoint,
  rng: () => number,
  ownerId: string,
  actorIds: readonly string[]
): MicroEventInstance {
  const birds: Bird[] = [];
  const grounds: WorldPoint[] = [];
  for (let i = 0; i < cfg.count; i++) {
    const a = (i / cfg.count) * Math.PI * 2 + rng();
    const r = cfg.count > 1 ? 13 + rng() * 3 : 0;
    grounds.push({ x: spot.x + Math.cos(a) * r, y: spot.y + Math.sin(a) * r * 0.6 });
    const b = makeBird(`${ownerId}_bird_${i}`, entry, 12);
    b.timer = -i * 0.3;
    birds.push(b);
  }
  let elapsed = 0;
  let phaseTime = 0;
  let splashes = 0;
  let outcome: 'pending' | 'bathed' | 'flushed_by_hedgehog' = 'pending';
  let phase: 'arrive' | 'bathe' | 'shake' | 'leave' = 'arrive';
  const setPhase = (next: typeof phase): void => {
    phase = next;
    phaseTime = 0;
  };
  const isDust = cfg.kind === 'sparrow';
  // A full stroke lasts 12 × 75 ms. Stagger the sparrows and leave time to tuck their wings.
  const bathTime = (i: number) => (phaseTime - i * 0.22) % 1.4;

  const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
    const visuals: MicroActorVisual[] = birds.map((b) => birdVisual(b, cfg.kind));
    if (phase === 'bathe') {
      birds.forEach((b, i) => {
        const t = bathTime(i);
        if (b.lift > 1 || t < 0.2) return;
        const stroke = t < 0.5 ? t - 0.2 : t - 0.5;
        if (isDust) {
          const k = Math.min(1, stroke / 0.55);
          if (k < 1) visuals.push({ id: `${ownerId}_dust_${i}`, kind: 'dust_puff', x: b.pos.x + (t < 0.5 ? -1 : 1) * (3 + k * 5),
            y: b.pos.y, facing: 's', clip: 'puff', liftPx: 2 + k * 7, alpha: 0.85 * (1 - k), scale: 0.5 + k });
        } else {
          visuals.push({ id: `${ownerId}_ripple_${i}`, kind: 'water_ripple', x: b.pos.x, y: b.pos.y,
            facing: 's', clip: 'ripple', liftPx: 0, alpha: 0.9, extra: { t: t - 0.2, stroke } });
        }
      });
    }
    const waypoints: MicroWaypointDebug[] = [
      { label: cfg.label, x: spot.x, y: spot.y, kind: 'waypoint' },
      { label: 'Anflug-Deckung', x: entry.x, y: entry.y, kind: 'shelter' }
    ];
    return tick(visuals, waypoints, sounds, [], done);
  };

  const leave = (ctx: MicroEventEvalContext): void => {
    const away = pickCover(ctx, spot, 60, 280, ctx.playerPosition) ?? entry;
    birds.forEach((b, i) => {
      b.angle = 0;
      flyTo(b, { x: away.x + (i - 1) * 6, y: away.y }, 12, 140, 26);
    });
    setPhase('leave');
  };

  return {
    definitionId: cfg.id,
    ownerId,
    actorIds,
    anchor: spot,
    getPhase: () => `${phase}(${outcome})`,
    getElapsedSeconds: () => elapsed,
    start() {
      birds.forEach((b, i) => flyTo(b, grounds[i]!, 0, 120, 20));
      return build(isDust ? [sound(`${ownerId}_chirp_in`, 'sparrow_chirp', entry, 0.35, 220, 'neutral')] : []);
    },
    update(dt, ctx) {
      elapsed += dt;
      phaseTime += dt;
      const sounds: MicroSoundEvent[] = [];
      if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

      if (phase !== 'leave' && scaresBird(ctx, spot, 78)) {
        outcome = 'flushed_by_hedgehog';
        sounds.push(sound(`${ownerId}_flush`, 'bird_flush', spot, 0.5, 220));
        if (!isDust) sounds.push({ ...sound(`${ownerId}_alarm`, 'blackbird_alarm', spot, 0.55, 320), variant: 1 });
        leave(ctx);
        return build(sounds);
      }

      if (phase === 'arrive') {
        let landed = 0;
        for (const b of birds) {
          b.timer += dt;
          if (b.timer < 0) continue;
          if (stepFlight(b, dt)) {
            b.clip = 'idle';
            landed += 1;
          }
        }
        if (landed === birds.length) setPhase('bathe');
      } else if (phase === 'bathe') {
        // Crouch, flick dust or water into the plumage with wings and belly, rest, repeat
        birds.forEach((b, i) => {
          const bout = bathTime(i);
          b.clip = bout >= 0 && bout < 0.9 ? 'bath' : 'idle';
        });
        if (phaseTime >= splashes * 1.4 + 0.2) {
          splashes += 1;
          sounds.push(
            isDust
              ? sound(`${ownerId}_chirp_${splashes}`, 'sparrow_chirp', spot, 0.3, 200, 'neutral')
              : sound(`${ownerId}_splash_${splashes}`, 'bird_splash', spot, 0.42, 200, 'neutral')
          );
        }
        if (phaseTime >= cfg.bathSeconds) setPhase('shake');
      } else if (phase === 'shake') {
        for (const b of birds) b.clip = 'shake';
        if (phaseTime >= 0.8) {
          outcome = 'bathed';
          leave(ctx);
        }
      } else {
        let gone = 0;
        for (const b of birds) {
          if (stepFlight(b, dt)) b.alpha = Math.max(0, b.alpha - dt * 3);
          if (b.alpha <= 0) gone += 1;
        }
        if (gone === birds.length) return build(sounds, true);
      }
      return build(sounds);
    },
    abort() {},
    cleanup() {}
  };
}

const ME_033_SPARROW_DUST_BATH: MicroEventDefinition = {
  id: 'ME-033',
  title: 'Sandbad (Sperlinge)',
  category: 'micro',
  eventKind: 'comfortBehavior',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['passer_domesticus'],
  requiredWorldObjects: ['chicken_coop'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  // Sparrows bathe by day; the game only sees the edges of it. Never on wet ground
  timePhases: ['DUSK', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['bareSoil', 'chicken_coop'],
  weight: 0.9,
  cooldownSeconds: 260,
  maxDurationSeconds: 20,
  repeatable: true,
  maxPlayerDistancePx: 360,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    // Loose dry soil just outside the run, where the hens have scratched the grass away
    const run = ctx.world.coopRunBounds;
    const spot = freeSpot(ctx, [
      { x: run.x - 24, y: run.y + run.height + 16 },
      { x: run.x + run.width + 24, y: run.y + run.height + 16 },
      { x: run.x + run.width / 2, y: run.y + run.height + 30 }
    ]);
    const entry = pickCover(ctx, spot, 60, 280, ctx.playerPosition);
    if (!entry) return { eligible: false, failedReasons: ['Keine Hecke für die Sperlinge in der Nähe'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: spot, actorIds: ['ambient_sparrows'], meta: { entry } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const entry = (binding.meta?.entry as WorldPoint | undefined) ?? binding.anchor;
    return createBathInstance(
      { id: 'ME-033', kind: 'sparrow', count: 3, bathSeconds: 8.4, label: 'Staubmulde (Sperlinge)' },
      binding.anchor,
      entry,
      rng,
      ownerId,
      binding.actorIds
    );
  }
};

const ME_034_BLACKBIRD_BATH: MicroEventDefinition = {
  id: 'ME-034',
  title: 'Badende Amsel',
  category: 'micro',
  eventKind: 'comfortBehavior',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['turdus_merula'],
  requiredWorldObjects: ['water_body'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn', 'rain_night'],
  // Late bath before roosting, or the first one at sunrise; not at ice-cold water
  timePhases: ['DUSK', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn', 'rain_night'],
  requiredHabitats: ['waterBody'],
  weight: 0.9,
  cooldownSeconds: 240,
  maxDurationSeconds: 20,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: { spot: WorldPoint; d: number } | null = null;
    for (const spot of ctx.world.habitats.shallowBaths) {
      const d = dist(spot, ctx.playerPosition);
      if (!force && d > 320) continue;
      if (!best || d < best.d) best = { spot, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Kein flaches Gewässer in der Nähe'] };
    const entry = pickCover(ctx, best.spot, 50, 280, ctx.playerPosition) ?? { x: best.spot.x + 120, y: best.spot.y - 40 };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: best.spot, actorIds: ['ambient_blackbird'], meta: { entry } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const entry = (binding.meta?.entry as WorldPoint | undefined) ?? binding.anchor;
    return createBathInstance(
      { id: 'ME-034', kind: 'blackbird', count: 1, bathSeconds: 5.6, label: 'Badestelle (Amsel)' },
      binding.anchor,
      entry,
      rng,
      ownerId,
      binding.actorIds
    );
  }
};

// =============================================================================================
// ME-039 – Eidechse (sonnt sich auf der warmen Mauerkrone, flieht in die Fuge)
// =============================================================================================

const ME_039_BASKING_LIZARD: MicroEventDefinition = {
  id: 'ME-039',
  title: 'Eidechse auf der Mauer',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['podarcis_muralis'],
  requiredWorldObjects: ['stone_wall'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  // Diurnal: only on the still-warm wall at dusk, or in the first sun. Never at night, never in rain
  timePhases: ['DUSK', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['stoneWall'],
  weight: 1.0,
  cooldownSeconds: 200,
  maxDurationSeconds: 20,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: { id: string; top: WorldPoint; heightPx: number; d: number } | null = null;
    for (const s of ctx.world.habitats.climbStructures) {
      if (s.id === 'climb_suburb_tree') continue;
      const d = dist(s.top, ctx.playerPosition);
      if (!force && (d < 110 || d > 320)) continue;
      if (!best || d < best.d) best = { id: s.id, top: s.top, heightPx: s.heightPx, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Trockenmauer in Sichtweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: best.top, actorIds: [`lizard:${best.id}`], meta: { heightPx: best.heightPx } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const height = Number(binding.meta?.heightPx ?? 24);
    const crevice = { x: binding.anchor.x + (rng() - 0.5) * 18, y: binding.anchor.y };
    const pos = { x: crevice.x + 8, y: crevice.y };
    const baskSeconds = 9 + rng() * 4;
    let facing: Direction8 = 'e';
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let outcome: 'pending' | 'retreated_cooling' | 'fled_from_hedgehog' = 'pending';
    let phase: 'emerge' | 'bask' | 'retreat' = 'emerge';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        [{ id: `${ownerId}_lizard`, kind: 'lizard', x: pos.x, y: pos.y, facing, clip: phase === 'bask' ? 'idle' : 'dart', liftPx: height, alpha }],
        [
          { label: 'Eidechse', x: pos.x, y: pos.y, kind: 'actor' },
          { label: 'Mauerfuge', x: crevice.x, y: crevice.y, kind: 'shelter' }
        ],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-039',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        pos.x = crevice.x;
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        // Lizards keep a wide flight distance: anything approaching sends them into the wall
        if (phase !== 'retreat' && dist(ctx.playerPosition, pos) < 85) {
          outcome = 'fled_from_hedgehog';
          sounds.push(sound(`${ownerId}_dart`, 'earwig_rustle', pos, 0.28, 120, 'neutral'));
          setPhase('retreat');
        }

        if (phase === 'emerge') {
          alpha = Math.min(1, alpha + dt * 2);
          facing = 'e';
          if (glide(pos, { x: crevice.x + 8, y: crevice.y }, 30, dt) && alpha >= 1) setPhase('bask');
        } else if (phase === 'bask') {
          // Flattened on the warm stone, turning its head now and then
          const turns: Direction8[] = ['e', 'se', 'e', 'ne'];
          facing = turns[Math.floor(phaseTime / 2.4) % turns.length]!;
          if (phaseTime >= baskSeconds) {
            // The stone cools: back into the crevice for the night
            outcome = 'retreated_cooling';
            setPhase('retreat');
          }
        } else {
          facing = 'w';
          const arrived = glide(pos, crevice, outcome === 'fled_from_hedgehog' ? 90 : 30, dt);
          if (arrived) alpha = Math.max(0, alpha - dt * 5);
          if (alpha <= 0) return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-040 – Vogelschwarm (Sperlinge wechseln gemeinsam zum Schlafbaum bzw. zum Futterplatz)
// =============================================================================================

const ME_040_SPARROW_FLOCK: MicroEventDefinition = {
  id: 'ME-040',
  title: 'Vogelschwarm',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['passer_domesticus'],
  requiredWorldObjects: ['hedge', 'tree'],
  seasons: ALL_WEATHER,
  // Gather to the communal roost at dusk; leave it at dawn
  timePhases: ['DUSK', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ALL_WEATHER,
  requiredHabitats: ['hedge', 'orchard'],
  weight: 1.0,
  cooldownSeconds: 240,
  maxDurationSeconds: 22,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const feed = pickCover(ctx, ctx.playerPosition, force ? 80 : 130, force ? 700 : 300);
    if (!feed) return { eligible: false, failedReasons: ['Keine Hecke für den Schwarm in der Nähe'] };
    let tree: { x: number; y: number; d: number } | null = null;
    for (const t of ctx.world.habitats.allTrees) {
      const d = dist(t, feed);
      if (d < 120 || d > 480) continue;
      if (!tree || d < tree.d) tree = { x: t.x, y: t.y, d };
    }
    if (!tree) return { eligible: false, failedReasons: ['Kein Baum für den Schlafplatz in Reichweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: feed, actorIds: ['ambient_sparrows'], targetPoint: { x: tree.x, y: tree.y } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const feed = binding.anchor;
    const tree = binding.targetPoint ?? { x: feed.x + 200, y: feed.y - 60 };
    const birds: Bird[] = [];
    for (let i = 0; i < 4; i++) {
      const b = makeBird(`${ownerId}_sparrow_${i}`, { x: feed.x - 18 + i * 12 + rng() * 6, y: feed.y + 14 + rng() * 10 }, 0, i % 2 ? 'sw' : 'se');
      b.timer = rng() * 1.2;
      birds.push(b);
    }
    const forageSeconds = 5 + rng() * 2;
    let elapsed = 0;
    let phaseTime = 0;
    let chirps = 0;
    let outcome: 'pending' | 'moved_to_roost' | 'moved_on' | 'flushed_by_hedgehog' = 'pending';
    let phase: 'forage' | 'flight' | 'settle' = 'forage';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        birds.map((b) => birdVisual(b, 'sparrow')),
        [
          { label: 'Schwarm', x: birds[0]!.pos.x, y: birds[0]!.pos.y, kind: 'actor' },
          { label: 'Schlafbaum', x: tree.x, y: tree.y, kind: 'waypoint' }
        ],
        sounds,
        [],
        done
      );

    const takeOff = (sounds: MicroSoundEvent[]): void => {
      // One leaves, the others follow within a heartbeat: a loose flock, not a formation
      birds.forEach((b, i) => {
        b.timer = -i * (0.12 + rng() * 0.1);
        flyTo(b, { x: tree.x - 14 + i * 9 + rng() * 6, y: tree.y - 6 + rng() * 8 }, 44 + rng() * 10, 125 + rng() * 20, 22);
        b.clip = 'idle';
      });
      sounds.push(sound(`${ownerId}_takeoff`, 'bird_flush', feed, 0.45, 220, 'neutral'));
      setPhase('flight');
    };

    return {
      definitionId: 'ME-040',
      ownerId,
      actorIds: binding.actorIds,
      anchor: feed,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        for (const b of birds) b.alpha = 0;
        return build([sound(`${ownerId}_chirp_0`, 'sparrow_chirp', feed, 0.35, 240, 'neutral')]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase === 'forage') {
          const centre = birds[0]!.pos;
          if (scaresBird(ctx, centre, 80)) {
            outcome = 'flushed_by_hedgehog';
            takeOff(sounds);
            return build(sounds);
          }
          for (const b of birds) {
            b.alpha = Math.min(1, b.alpha + dt * 2);
            b.timer -= dt;
            if (b.timer <= 0) {
              const r = rng();
              b.clip = r < 0.45 ? 'peck' : r < 0.75 ? 'hop' : 'idle';
              b.timer = 0.6 + rng() * 0.9;
              if (b.clip === 'hop') b.facing = (['sw', 's', 'se', 'e', 'w'] as const)[Math.floor(rng() * 5)]!;
            }
            if (b.clip === 'hop') {
              const step = 9 * dt;
              const dirs: Record<string, [number, number]> = { s: [0, 1], sw: [-0.7, 0.7], se: [0.7, 0.7], e: [1, 0], w: [-1, 0] };
              const [vx, vy] = dirs[b.facing] ?? [0, 0];
              b.pos.x += vx * step;
              b.pos.y += vy * step * 0.6;
            }
          }
          if (phaseTime >= chirps * 1.6 + 0.8) {
            chirps += 1;
            sounds.push({ ...sound(`${ownerId}_chirp_${chirps}`, 'sparrow_chirp', centre, 0.3, 220, 'neutral'), variant: chirps });
          }
          if (phaseTime >= forageSeconds) {
            outcome = ctx.nightPhase === 'DUSK' ? 'moved_to_roost' : 'moved_on';
            takeOff(sounds);
          }
        } else if (phase === 'flight') {
          let landed = 0;
          for (const b of birds) {
            b.timer += dt;
            // Flushed before they had faded in: a flapping flock is always plainly visible
            b.alpha = Math.min(1, b.alpha + dt * 3);
            if (b.timer < 0) continue;
            if (stepFlight(b, dt)) landed += 1;
            else b.clip = 'fly';
          }
          if (landed === birds.length) setPhase('settle');
        } else {
          // Disappear into the crown, still chattering
          for (const b of birds) {
            b.clip = 'idle';
            b.alpha = Math.max(0, b.alpha - dt * 1.2);
          }
          if (birds.every((b) => b.alpha <= 0)) return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_F_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_004_BLACKBIRD_WORM,
  ME_010_FLUSHED_BIRD,
  ME_015_SNAIL_TREK,
  ME_024_CATERPILLAR_SILK,
  ME_033_SPARROW_DUST_BATH,
  ME_034_BLACKBIRD_BATH,
  ME_039_BASKING_LIZARD,
  ME_040_SPARROW_FLOCK
];
