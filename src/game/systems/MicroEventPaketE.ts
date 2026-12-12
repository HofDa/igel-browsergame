import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt, findNearestMicroShelter, stepMicroMoveTo } from './MicroEventActions';
import {
  coverPoints,
  dist,
  emptyTick,
  grainSpot,
  markGrainScattered,
  sound,
  tick
} from './MicroEventPaketD';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroEventDefinition,
  MicroEventEvalContext,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroScentEmission,
  MicroSoundEvent
} from './WildlifeMicroEvents';

/**
 * Paket E: encounters with the bigger night animals that already have sprites (second hedgehog,
 * badger, eagle owl) and the dusk feeding at the coop that starts chain D (grain -> mice).
 * None of them hurts the hedgehog: badger and owl are warnings that teach cover, not attacks.
 */

/**
 * Walks with obstacle avoidance. Animals start and end inside cover (a bush is a collider), so a
 * fully blocked step pushes through: they squeeze out of and back into the vegetation.
 */
export function walker(speed: number, radius: number) {
  let stuck = 0;
  return (pos: WorldPoint, facing: Direction8, target: WorldPoint, dt: number, ctx: MicroEventEvalContext, speedOverride?: number) => {
    let mv = stepMicroMoveTo(pos, target, speedOverride ?? speed, dt, facing, ctx.world.solidColliders, {
      playerPos: ctx.playerPosition,
      stuckSeconds: stuck,
      actorRadius: radius,
      arrivalRadius: 5
    });
    if (mv.blocked || (stuck > 0.6 && mv.movedDist < 0.2)) {
      mv = stepMicroMoveTo(pos, target, speedOverride ?? speed, dt, facing, [], { playerPos: ctx.playerPosition, arrivalRadius: 5 });
    }
    stuck = mv.movedDist < 0.2 ? stuck + dt : 0;
    return { pos: { x: mv.x, y: mv.y }, facing: mv.facing, arrived: mv.arrived, stuck };
  };
}

/** A cover point at a given distance band from `from`, preferring the side away from `away`. */
export function pickCover(
  ctx: MicroEventEvalContext,
  from: WorldPoint,
  min: number,
  max: number,
  away?: WorldPoint
): WorldPoint | null {
  const shelter = findNearestMicroShelter(from, ctx.world.habitats.microShelters, min, max, away);
  if (shelter) return { x: shelter.x, y: shelter.y };
  let best: WorldPoint | null = null;
  for (const c of coverPoints(ctx)) {
    const d = dist(c, from);
    if (d >= min && d <= max && (!best || d < dist(best, from))) best = { x: c.x, y: c.y };
  }
  return best;
}

// =============================================================================================
// ME-042 – Nächtliche Begegnung (zweiter Igel: beschnuppern, schnaufen, Karussell oder einrollen)
// =============================================================================================

const NPC_HEDGEHOG_TINT = 0xc9b8a4;

const ME_042_HEDGEHOG_ENCOUNTER: MicroEventDefinition = {
  id: 'ME-042',
  title: 'Nächtliche Begegnung',
  category: 'micro',
  eventKind: 'socialBehavior',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['erinaceus_europaeus'],
  requiredWorldObjects: ['hedge'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  requiredHabitats: [],
  weight: 0.8,
  cooldownSeconds: 300,
  maxDurationSeconds: 30,
  repeatable: true,
  maxPlayerDistancePx: 280,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const start = pickCover(ctx, ctx.playerPosition, force ? 80 : 120, force ? 600 : 260);
    if (!start) return { eligible: false, failedReasons: ['Keine Deckung, aus der ein zweiter Igel kommen könnte'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: start, actorIds: ['npc_hedgehog'], meta: { start } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const start = (binding.meta?.start as WorldPoint | undefined) ?? binding.anchor;
    let pos: WorldPoint = { ...start };
    let facing: Direction8 = 's';
    let exit: WorldPoint = { ...start };
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let wanderTime = 0;
    let snorts = 0;
    let carouselAngle = 0;
    let carouselCentre: WorldPoint = { x: 0, y: 0 };
    let outcome: 'pending' | 'greeted' | 'carousel' | 'curled_from_player' | 'passed_by' | 'sniffed_back' | 'gave_space' = 'pending';
    let phase: 'approach' | 'sniff_pause' | 'meet' | 'reply' | 'pause' | 'carousel' | 'curled' | 'leave' = 'approach';
    const walk = walker(32, 6);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput => {
      const clip =
        phase === 'curled' ? 'curl'
          : phase === 'pause' ? 'idle'
          : phase === 'reply' || phase === 'sniff_pause' || phase === 'meet' ? 'sniff'
            : 'walk';
      return tick(
        [{ id: `${ownerId}_npc`, kind: 'hedgehog_npc', x: pos.x, y: pos.y, facing, clip, liftPx: 0, alpha, extra: { tint: NPC_HEDGEHOG_TINT } }],
        [
          { label: 'Fremder Igel', x: pos.x, y: pos.y, kind: 'actor' },
          { label: 'Igel-Versteck', x: exit.x, y: exit.y, kind: 'shelter' }
        ],
        sounds,
        scents,
        done
      );
    };

    const snort = (sounds: MicroSoundEvent[], intensity: number): void => {
      snorts += 1;
      sounds.push(sound(`${ownerId}_snort_${snorts}`, 'hedgehog_snort', pos, intensity, 200));
    };

    const leave = (ctx: MicroEventEvalContext): void => {
      exit = pickCover(ctx, pos, 60, 260, ctx.playerPosition) ?? start;
      setPhase('leave');
    };

    return {
      definitionId: 'ME-042',
      ownerId,
      actorIds: binding.actorIds,
      anchor: start,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_rustle`, 'hedge_rustle', start, 0.3, 200)], [
          {
            id: `${ownerId}_trail`,
            sourceId: `${ownerId}_npc`,
            label: 'Fremder Igel',
            species: 'hedgehog',
            x: start.x,
            y: start.y,
            radius: 180,
            strength: 0.65,
            ttlSeconds: 16
          }
        ]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const pd = dist(ctx.playerPosition, pos);
        // Fade in during every phase before leaving: a hedgehog met nose to nose must not stay a ghost
        if (phase !== 'leave') alpha = Math.min(1, alpha + dt * 1.5);

        // Charged at by the player: roll up tight, then hurry off once it is quiet
        const interacting = phase !== 'leave' && phase !== 'curled' && phase !== 'pause';
        if (interacting && pd < 76 && ctx.playerCurled) {
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          outcome = 'gave_space';
          setPhase('pause');
          return build();
        }
        if (interacting && pd < 60 && ctx.playerSpeedPxPerSec > 66) {
          outcome = 'curled_from_player';
          snort(sounds, 0.45);
          setPhase('curled');
          return build(sounds);
        }

        if ((phase === 'approach' || phase === 'sniff_pause' || phase === 'meet') &&
            ctx.playerSniffing && ctx.playerSpeedPxPerSec < 35 && pd < 68) {
          outcome = 'sniffed_back';
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          setPhase('reply');
          snort(sounds, 0.26);
          return build(sounds, [{
            id: `${ownerId}_trail`, sourceId: `${ownerId}_npc`, label: 'Fremder Igel',
            species: 'hedgehog', ...pos, radius: 105, strength: 0.85, ttlSeconds: 3
          }]);
        }
        if (phase === 'pause' || phase === 'reply') {
          if (phase === 'reply') facing = computeLookAt(pos, ctx.playerPosition, facing);
          if (phaseTime >= (phase === 'pause' ? 0.7 : 1.6)) leave(ctx);
        } else if (phase === 'approach' || phase === 'sniff_pause') {
          if (pd > 300) {
            outcome = 'passed_by';
            leave(ctx);
          } else if (phase === 'sniff_pause') {
            if (phaseTime >= 1.1) setPhase('approach');
          } else {
            // Nose first toward the stranger, stopping now and then to sniff the ground
            const toPlayer = Math.max(1, pd);
            const meet = {
              x: ctx.playerPosition.x + ((pos.x - ctx.playerPosition.x) / toPlayer) * 30,
              y: ctx.playerPosition.y + ((pos.y - ctx.playerPosition.y) / toPlayer) * 30
            };
            const step = walk(pos, facing, meet, dt, ctx);
            pos = step.pos;
            facing = step.facing;
            wanderTime += dt;
            if (step.arrived || pd < 36) {
              facing = computeLookAt(pos, ctx.playerPosition, facing);
              setPhase('meet');
            } else if (wanderTime >= 2.2) {
              wanderTime = 0;
              setPhase('sniff_pause');
            } else if (elapsed > 15) {
              outcome = 'passed_by';
              leave(ctx);
            }
          }
        } else if (phase === 'meet') {
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          if (snorts === 0 && phaseTime >= 0.6) snort(sounds, 0.32);
          if (phaseTime >= 1.8) {
            // Late summer is the tail of the rut: a male may start the snorting carousel
            if (ctx.weather === 'late_summer' || rng() < 0.35) {
              outcome = 'carousel';
              carouselCentre = { ...ctx.playerPosition };
              carouselAngle = Math.atan2(pos.y - carouselCentre.y, pos.x - carouselCentre.x);
              setPhase('carousel');
            } else {
              outcome = 'greeted';
              leave(ctx);
            }
          }
        } else if (phase === 'carousel') {
          carouselAngle += dt * 1.25;
          const target = { x: carouselCentre.x + Math.cos(carouselAngle) * 32, y: carouselCentre.y + Math.sin(carouselAngle) * 22 };
          const step = walk(pos, facing, target, dt, ctx, 46);
          pos = step.pos;
          facing = step.facing;
          if (snorts < 4 && phaseTime >= snorts * 1.2) snort(sounds, 0.4);
          if (phaseTime >= 5) leave(ctx);
        } else if (phase === 'curled') {
          if (phaseTime >= 2.6) leave(ctx);
        } else if (phase === 'leave') {
          const step = walk(pos, facing, exit, dt, ctx, outcome === 'curled_from_player' ? 40 : 26);
          pos = step.pos;
          facing = step.facing;
          if (step.arrived || phaseTime > 5) alpha = Math.max(0, alpha - dt * 2);
          if (alpha <= 0) return build(sounds, [], true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-035 – Nahrungssuchender Dachs (gräbt Regenwürmer aus; prüft einen ungedeckten Igel)
// =============================================================================================

const ME_035_FORAGING_BADGER: MicroEventDefinition = {
  id: 'ME-035',
  title: 'Nahrungssuchender Dachs',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'very_rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, consumesResource: true },
  species: ['meles_meles', 'earthworm'],
  requiredWorldObjects: ['earthworm'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: [],
  // Worms surface in wet nights, which is when badgers hunt them on lawns
  weight: 0.9,
  cooldownSeconds: 420,
  maxDurationSeconds: 26,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: { id: string; x: number; y: number; d: number } | null = null;
    for (const p of ctx.world.getLivePrey()) {
      if (p.type !== 'earthworm' || !p.available) continue;
      const d = dist(p, ctx.playerPosition);
      if (!force && (d < 90 || d > 300)) continue;
      if (!ctx.actors.canReserve(`food:${p.id}`, 'micro:ME-035', 300)) continue;
      if (!best || d < best.d) best = { id: p.id, x: p.x, y: p.y, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Kein Regenwurm in Beobachtungsdistanz'] };
    const entry = pickCover(ctx, best, 90, 240, ctx.playerPosition);
    if (!entry) return { eligible: false, failedReasons: ['Keine Deckung, aus der der Dachs kommen könnte'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.x, y: best.y },
        actorIds: ['ambient_badger', `food:${best.id}`],
        worldObjectId: best.id,
        targetPoint: entry,
        meta: { foodId: best.id, entry }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const foodId = String(binding.meta?.foodId ?? binding.worldObjectId ?? '');
    const entry = (binding.meta?.entry as WorldPoint | undefined) ?? binding.targetPoint ?? binding.anchor;
    const digSpot: WorldPoint = { x: binding.anchor.x + 10, y: binding.anchor.y + 2 };
    const onward: WorldPoint = {
      x: digSpot.x + (digSpot.x - entry.x) * 0.35 + (rng() - 0.5) * 30,
      y: digSpot.y + (digSpot.y - entry.y) * 0.35 + (rng() - 0.5) * 20
    };
    let pos: WorldPoint = { ...entry };
    let facing: Direction8 = computeLookAt(entry, digSpot, 'e');
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let digSounds = 0;
    let checkedPlayer = false;
    let outcome: 'pending' | 'ate_worm' | 'hedgehog_was_faster' | 'investigated_hedgehog' = 'pending';
    let phase: 'enter' | 'sniff' | 'dig' | 'forage_on' | 'alert' | 'investigate' | 'leave' = 'enter';
    const walk = walker(30, 12);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const clipFor = (): string => {
      switch (phase) {
        case 'sniff':
        case 'forage_on':
          return phaseTime % 2.4 < 1.2 ? 'badger_sniff' : 'badger_walk';
        case 'dig':
          return 'badger_dig';
        case 'alert':
          return 'badger_alert';
        case 'investigate':
          return 'badger_approach';
        case 'leave':
          return outcome === 'investigated_hedgehog' ? 'badger_run' : 'badger_walk';
        default:
          return 'badger_walk';
      }
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        [{ id: `${ownerId}_badger`, kind: 'badger', x: pos.x, y: pos.y, facing, clip: clipFor(), liftPx: 0, alpha }],
        [
          { label: 'Dachs', x: pos.x, y: pos.y, kind: 'actor' },
          { label: 'Grabstelle', x: digSpot.x, y: digSpot.y, kind: 'waypoint' },
          { label: 'Dachs-Deckung', x: entry.x, y: entry.y, kind: 'shelter' }
        ],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-035',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...build([sound(`${ownerId}_enter`, 'hedge_rustle', entry, 0.5, 260, 'potential_threat')]),
          scents: [
            {
              id: `${ownerId}_musk`,
              sourceId: `${ownerId}_badger`,
              label: 'Dachs (Moschus)',
              species: 'badger',
              x: entry.x,
              y: entry.y,
              radius: 220,
              strength: 0.85,
              ttlSeconds: 20
            }
          ]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const pd = dist(ctx.playerPosition, pos);

        // An exposed hedgehog close by gets checked out once; one in cover is left alone
        if (!checkedPlayer && (phase === 'enter' || phase === 'sniff' || phase === 'dig' || phase === 'forage_on') && pd < 90 && !ctx.playerInCover) {
          checkedPlayer = true;
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          sounds.push(sound(`${ownerId}_huff`, 'dog_sniff', pos, 0.55, 240, 'potential_threat'));
          setPhase('alert');
          return build(sounds);
        }

        if (phase === 'enter') {
          alpha = Math.min(1, alpha + dt * 1.2);
          const step = walk(pos, facing, digSpot, dt, ctx);
          pos = step.pos;
          facing = step.facing;
          if (step.arrived || phaseTime > 7) setPhase('sniff');
        } else if (phase === 'sniff') {
          if (phaseTime >= 1.4) {
            if (ctx.world.isPreyAvailable(foodId)) {
              setPhase('dig');
            } else {
              outcome = 'hedgehog_was_faster';
              setPhase('forage_on');
            }
          }
        } else if (phase === 'dig') {
          if (digSounds < 3 && phaseTime >= digSounds * 0.9) {
            digSounds += 1;
            sounds.push(sound(`${ownerId}_dig_${digSounds}`, 'hen_scratch', pos, 0.4, 200));
          }
          if (phaseTime >= 3) {
            if (ctx.world.isPreyAvailable(foodId)) {
              // The worm is gone for this night: a real competitor for the hedgehog's food
              ctx.world.hidePreyTemporarily(foodId, 600);
              outcome = 'ate_worm';
            } else if (outcome === 'pending') {
              outcome = 'hedgehog_was_faster';
            }
            setPhase('forage_on');
          }
        } else if (phase === 'forage_on') {
          const step = walk(pos, facing, onward, dt, ctx, 18);
          pos = step.pos;
          facing = step.facing;
          if (step.arrived || phaseTime > 4) setPhase('leave');
        } else if (phase === 'alert') {
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          if (phaseTime >= 1.2) setPhase(pd < 110 && !ctx.playerInCover ? 'investigate' : 'leave');
        } else if (phase === 'investigate') {
          // Nose down toward the hedgehog, then it loses interest in the prickles
          outcome = 'investigated_hedgehog';
          if (pd > 40) {
            const step = walk(pos, facing, ctx.playerPosition, dt, ctx, 26);
            pos = step.pos;
          }
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          if (phaseTime >= 1.6 || ctx.playerInCover) setPhase('leave');
        } else if (phase === 'leave') {
          const step = walk(pos, facing, entry, dt, ctx, outcome === 'investigated_hedgehog' ? 44 : 30);
          pos = step.pos;
          facing = step.facing;
          if (step.arrived || phaseTime > 6) alpha = Math.max(0, alpha - dt * 1.5);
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
// ME-012 – Der vorbeifliegende Uhu (lautloser Gleitflug; stößt auf einen ungedeckten Igel herab)
// =============================================================================================

const OWL_CRUISE_LIFT = 78;

const ME_012_PASSING_OWL: MicroEventDefinition = {
  id: 'ME-012',
  title: 'Der vorbeifliegende Uhu',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['bubo_bubo'],
  requiredWorldObjects: [],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn', 'first_frost'],
  requiredHabitats: [],
  weight: 0.7,
  cooldownSeconds: 360,
  maxDurationSeconds: 9,
  repeatable: true,
  maxPlayerDistancePx: 140,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: { ...ctx.playerPosition }, actorIds: ['ambient_owl'] }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const centre = binding.anchor;
    const heading = rng() * Math.PI * 2;
    const dir = { x: Math.cos(heading), y: Math.sin(heading) };
    const side = rng() < 0.5 ? -1 : 1;
    const offset = 34 + rng() * 30;
    const perp = { x: -dir.y * side * offset, y: dir.x * side * offset };
    const from = { x: centre.x + perp.x - dir.x * 300, y: centre.y + perp.y - dir.y * 300 };
    const to = { x: centre.x + perp.x + dir.x * 300, y: centre.y + perp.y + dir.y * 300 };
    const facing = computeLookAt(from, to, 'e');
    const pos = { ...from };
    let lift = OWL_CRUISE_LIFT;
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let outcome: 'pending' | 'passed_over' | 'swooped_exposed_hedgehog' = 'pending';
    let phase: 'glide' | 'dive' | 'climb' = 'glide';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        [
          {
            id: `${ownerId}_owl`,
            kind: 'owl',
            x: pos.x,
            y: pos.y,
            facing,
            clip: phase === 'dive' ? 'owl_dive' : 'owl_return',
            liftPx: lift,
            alpha
          }
        ],
        [{ label: 'Uhu-Flugbahn', x: to.x, y: to.y, kind: 'waypoint' }],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-012',
      ownerId,
      actorIds: binding.actorIds,
      anchor: centre,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const remaining = dist(pos, to);
        alpha = Math.min(1, Math.min(elapsed / 0.6, remaining / 60));

        if (phase === 'glide') {
          // Silent flight: the only cue is the shadow sweeping over the grass
          pos.x += dir.x * 118 * dt;
          pos.y += dir.y * 118 * dt;
          const pd = dist(pos, ctx.playerPosition);
          if (outcome === 'pending' && pd < 95 && !ctx.playerInCover) {
            outcome = 'swooped_exposed_hedgehog';
            sounds.push(sound(`${ownerId}_swoop`, 'wind_gust', ctx.playerPosition, 0.5, 160, 'potential_threat'));
            setPhase('dive');
          } else if (outcome === 'pending' && pd < 95) {
            outcome = 'passed_over';
          }
        } else if (phase === 'dive') {
          // Drops low over the hedgehog, talons forward, and pulls up just short: the prickles win
          pos.x += dir.x * 150 * dt;
          pos.y += dir.y * 150 * dt;
          lift = Math.max(18, OWL_CRUISE_LIFT - (phaseTime / 0.55) * (OWL_CRUISE_LIFT - 18));
          if (phaseTime >= 0.75) setPhase('climb');
        } else {
          pos.x += dir.x * 132 * dt;
          pos.y += dir.y * 132 * dt;
          lift = Math.min(OWL_CRUISE_LIFT + 10, lift + 70 * dt);
        }

        if (remaining < 8 || dist(pos, from) > 600) {
          if (outcome === 'pending') outcome = 'passed_over';
          return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-059 – Hühnerfütterung (Tür, Körnerwurf, Hühner picken; Reste locken nachts Mäuse an: Kette D)
// =============================================================================================

const ME_059_HEN_FEEDING: MicroEventDefinition = {
  id: 'ME-059',
  title: 'Hühnerfütterung',
  category: 'micro',
  eventKind: 'humanActivity',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, createsResource: true, persistentEffect: true },
  species: ['hen', 'human'],
  requiredWorldObjects: ['chicken_coop'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['chicken_coop'],
  weight: 1.1,
  cooldownSeconds: 240,
  maxDurationSeconds: 15,
  repeatable: true,
  maxPlayerDistancePx: 360,
  abortConditions: ['story_event_started', 'coop_closed'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    if (ctx.world.isStoryEventRunning()) failedReasons.push('Story-Event aktiv');
    if (!force && ctx.world.isCoopClosed()) failedReasons.push('Hühnerstall geschlossen');
    const roost = ctx.world.henRoostPoints[2] ?? ctx.world.coopPosition;
    const grain = grainSpot(ctx);
    return {
      eligible: failedReasons.length === 0,
      failedReasons,
      binding: {
        anchor: grain,
        actorIds: ['coop_hen_micro'],
        worldObjectId: 'chicken_coop',
        meta: { roost, grain }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const roost = (binding.meta?.roost as WorldPoint | undefined) ?? binding.anchor;
    const grain = (binding.meta?.grain as WorldPoint | undefined) ?? binding.anchor;
    // The person stays out of sight below the run; only the door, the call and the grain show it
    const thrower = { x: grain.x - 10, y: grain.y + 70 };
    const grainSeed = Math.floor(rng() * 50);
    let henPos: WorldPoint = { ...roost };
    let henFacing: Direction8 = 's';
    let elapsed = 0;
    let phaseTime = 0;
    let clucks = 0;
    let marked = false;
    let phase: 'door' | 'throw' | 'hen_comes' | 'peck' | 'return' = 'door';
    const walk = walker(44, 6);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        {
          id: `${ownerId}_hen`,
          kind: 'hen',
          x: henPos.x,
          y: henPos.y,
          facing: henFacing,
          clip: phase === 'peck' ? 'peck' : phase === 'door' || phase === 'throw' ? 'idle' : 'walk',
          liftPx: 0,
          alpha: 1
        }
      ];
      if (phase === 'throw') {
        const k = Math.min(1, phaseTime / 0.9);
        visuals.push({
          id: `${ownerId}_grain`,
          kind: 'grain_scatter',
          x: thrower.x + (grain.x - thrower.x) * k,
          y: thrower.y + (grain.y - thrower.y) * k,
          facing: 's',
          clip: 'grain',
          liftPx: Math.sin(k * Math.PI) * 26,
          alpha: 1,
          extra: { count: 16, spread: 4 + k * 12, seed: grainSeed }
        });
      } else if (phase !== 'door') {
        const left = phase === 'peck' ? Math.max(8, 16 - Math.floor(phaseTime * 1.4)) : 8;
        visuals.push({
          id: `${ownerId}_grain`,
          kind: 'grain_scatter',
          x: grain.x,
          y: grain.y,
          facing: 's',
          clip: 'grain',
          liftPx: 0,
          alpha: 1,
          extra: { count: left, spread: 16, seed: grainSeed }
        });
      }
      return tick(
        visuals,
        [
          { label: 'Körner', x: grain.x, y: grain.y, kind: 'waypoint' },
          { label: 'Futterwurf', x: thrower.x, y: thrower.y, kind: 'waypoint' }
        ],
        sounds,
        [],
        done
      );
    };

    return {
      definitionId: 'ME-059',
      ownerId,
      actorIds: binding.actorIds,
      anchor: grain,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([
          { ...sound(`${ownerId}_door`, 'garden_door_shut', thrower, 0.55, 320, 'neutral'), soundClass: 'environmental' }
        ]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase === 'door') {
          henFacing = computeLookAt(henPos, thrower, henFacing);
          if (phaseTime >= 0.9) {
            sounds.push(sound(`${ownerId}_call`, 'hen_soft_cluck', henPos, 0.45, 220));
            setPhase('throw');
          }
        } else if (phase === 'throw') {
          if (phaseTime >= 0.9) {
            if (!marked) {
              marked = true;
              // Leftovers stay till morning and draw mice to the run (ME-037)
              markGrainScattered(ctx);
            }
            setPhase('hen_comes');
          }
        } else if (phase === 'hen_comes') {
          const step = walk(henPos, henFacing, { x: grain.x + 6, y: grain.y - 4 }, dt, ctx, 58);
          henPos = step.pos;
          henFacing = step.facing;
          if (step.arrived || phaseTime > 3) {
            henFacing = computeLookAt(henPos, grain, henFacing);
            setPhase('peck');
          }
        } else if (phase === 'peck') {
          if (clucks < 3 && phaseTime >= clucks * 1.6) {
            clucks += 1;
            sounds.push(sound(`${ownerId}_cluck_${clucks}`, 'hen_soft_cluck', henPos, 0.35, 200, 'neutral'));
          }
          if (phaseTime >= 5.2) setPhase('return');
        } else if (phase === 'return') {
          const step = walk(henPos, henFacing, roost, dt, ctx);
          henPos = step.pos;
          henFacing = step.facing;
          if (step.arrived || phaseTime > 3.5) return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_E_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_042_HEDGEHOG_ENCOUNTER,
  ME_035_FORAGING_BADGER,
  ME_012_PASSING_OWL,
  ME_059_HEN_FEEDING
];
