import { compostFlag } from './MicroEventChains';
import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt } from './MicroEventActions';
import { coverPoints, dist, emptyTick, glide, sound, tick } from './MicroEventPaketD';
import { pickCover } from './MicroEventPaketE';
import { freeSpot } from './MicroEventPaketF';
import { speciesHasDefenseTrait } from './SpeciesDefenseTraits';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroBonusPrey,
  MicroEventDefinition,
  MicroEventEvalContext,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroScentEmission,
  MicroSoundEvent,
  MicroWaypointDebug
} from './WildlifeMicroEvents';

/**
 * Paket J: small invertebrates with their own sprites (tools/animation/garden_bugs.py) and props
 * (tools/art/make_props.py): bombardier beetle, ladybird, millipede, black ants, dor beetle, sexton beetle.
 * Defences are species-specific (SpeciesDefenseTraits): spray, reflex bleeding, coiling; never transferred.
 */

const WARM = ['late_summer', 'clear_autumn', 'dry_autumn'] as const;
const DAMP = ['late_summer', 'clear_autumn', 'rain_night'] as const;
/** Scenery texture keys (SCENERY_SPRITES), spelled out so this module stays free of Phaser imports. */
const PROP = { dung: 'dung', carcass: 'mouse-carcass' } as const;
const BOMBARDIER_SPRAYS = speciesHasDefenseTrait('brachinus_crepitans', 'chemicalDefense');
const LADYBIRD_BLEEDS = speciesHasDefenseTrait('coccinella_septempunctata', 'chemicalDefense');
const MILLIPEDE_COILS = speciesHasDefenseTrait('tachypodoiulus_niger', 'spiralCoiling');

function bonusOut(out: MicroEventTickOutput, prey: MicroBonusPrey | null): MicroEventTickOutput {
  out.bonusPrey = prey && prey.available && !prey.consumed ? prey : null;
  return out;
}

/** A spot within [min,max] of the player, near some cover, and free of colliders. */
function groundSpotNearCover(ctx: MicroEventEvalContext, min: number, max: number): WorldPoint | null {
  const cover = pickCover(ctx, ctx.playerPosition, min, max);
  if (!cover) return null;
  const toPlayer = Math.max(1, dist(cover, ctx.playerPosition));
  const step = (k: number) => ({
    x: cover.x + ((ctx.playerPosition.x - cover.x) / toPlayer) * k,
    y: cover.y + ((ctx.playerPosition.y - cover.y) / toPlayer) * k
  });
  return freeSpot(ctx, [step(28), step(36), step(20), step(44)]);
}

// =============================================================================================
// ME-068 – Bombardierkäfer & Igel (Abwehrschuss verschafft ein Fluchtfenster; kein Gift für den Igel)
// =============================================================================================

const ME_068_BOMBARDIER_AND_HEDGEHOG: MicroEventDefinition = {
  id: 'ME-068',
  title: 'Bombardierkäfer & Igel',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, createsResource: true },
  species: ['brachinus_crepitans', 'erinaceus_europaeus'],
  requiredWorldObjects: ['stone'],
  seasons: [...WARM],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: [...WARM],
  requiredHabitats: [],
  weight: 1,
  cooldownSeconds: 360,
  maxDurationSeconds: 24,
  repeatable: true,
  maxPlayerDistancePx: 260,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const bonusId = `me068_beetle_n${ctx.night}`;
    if (!force && ctx.world.wasBonusPreyConsumed(bonusId)) return { eligible: false, failedReasons: ['Heute schon einen Bombardierkäfer gefressen'] };
    // Warm, stony ground: under a rock if there is one in view, otherwise at any cover edge
    const rock = ctx.world.habitats.microShelters
      .filter((s) => s.kind === 'rock' || s.kind === 'deadwood')
      .map((s) => ({ s, d: dist(s, ctx.playerPosition) }))
      .filter(({ d }) => d >= (force ? 30 : 60) && d <= (force ? 700 : 220))
      .sort((a, b) => a.d - b.d)[0]?.s;
    const start = rock ? freeSpot(ctx, [{ x: rock.x + 14, y: rock.y + 10 }, { x: rock.x - 14, y: rock.y + 10 }, { x: rock.x, y: rock.y + 18 }]) : groundSpotNearCover(ctx, force ? 40 : 60, force ? 700 : 220);
    if (!start) return { eligible: false, failedReasons: ['Kein Stein und keine Deckung in Sichtweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: start, actorIds: ['ambient_bombardier'], meta: { bonusId: force ? `me068_beetle_qa_${Math.round(ctx.elapsedNightMinutes * 10)}` : bonusId } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const home = { ...binding.anchor };
    const beetle: MicroBonusPrey = {
      id: String(binding.meta?.bonusId ?? `me068_${ownerId}`),
      ownerEventId: 'ME-068',
      foodType: 'ground_beetle',
      x: home.x,
      y: home.y,
      facing: 's',
      clip: 'walk',
      available: true,
      consumed: false
    };
    let target: WorldPoint = { x: home.x + (rng() - 0.5) * 50, y: home.y + 10 + rng() * 20 };
    let refuge: WorldPoint | null = null;
    let clip = 'idle';
    let alpha = 0;
    let puffAge = -1;
    let puffAt: WorldPoint = { ...home };
    let sprayed = false;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'forage' | 'spray' | 'flee' | 'fade' = 'forage';
    let outcome: 'pending' | 'escaped_after_spray' | 'eaten_after_spray' | 'eaten_by_player' | 'unbothered' = 'pending';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [];
      if (!beetle.consumed && alpha > 0) {
        visuals.push({ id: beetle.id, kind: 'bombardier_beetle', x: beetle.x, y: beetle.y, facing: beetle.facing, clip, liftPx: 0, alpha, scale: 0.85 });
      }
      if (puffAge >= 0 && puffAge < 1) {
        visuals.push({ id: `${ownerId}_puff`, kind: 'defense_puff', x: puffAt.x, y: puffAt.y, facing: 's', clip: 'puff', liftPx: 3, alpha: 1, extra: { age: puffAge } });
      }
      const waypoints: MicroWaypointDebug[] = [{ label: 'Bombardierkäfer', x: beetle.x, y: beetle.y, kind: 'actor' }];
      if (refuge) waypoints.push({ label: 'Käferversteck', x: refuge.x, y: refuge.y, kind: 'shelter' });
      return bonusOut(tick(visuals, waypoints, sounds, scents, done), beetle);
    };

    return {
      definitionId: 'ME-068',
      ownerId,
      actorIds: binding.actorIds,
      anchor: home,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      onBonusPreyConsumed(preyId) {
        if (preyId !== beetle.id) return;
        beetle.consumed = true;
        beetle.available = false;
        outcome = sprayed ? 'eaten_after_spray' : 'eaten_by_player';
        setPhase('fade');
      },
      start() {
        return build([sound(`${ownerId}_rustle`, 'beetle_scurry', home, 0.18, 120)]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        if (puffAge >= 0) puffAge += dt;
        const sounds: MicroSoundEvent[] = [];
        const scents: MicroScentEmission[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const pd = dist(ctx.playerPosition, beetle);
        if (phase !== 'fade') alpha = Math.min(1, alpha + dt * 2);

        if (phase === 'forage') {
          clip = 'run';
          beetle.facing = computeLookAt(beetle, target, beetle.facing);
          if (glide(beetle, target, 16, dt)) {
            target = { x: home.x + (rng() - 0.5) * 60, y: home.y + (rng() - 0.3) * 40 };
          }
          // A hedgehog nose right on it: one boiling shot at the face (the reservoir is good for a few only)
          if (pd < 26 && !sprayed && BOMBARDIER_SPRAYS) {
            sprayed = true;
            puffAge = 0;
            puffAt = { x: (beetle.x + ctx.playerPosition.x) / 2, y: (beetle.y + ctx.playerPosition.y) / 2 };
            beetle.facing = computeLookAt(ctx.playerPosition, beetle, beetle.facing);
            sounds.push({ ...sound(`${ownerId}_pop`, 'bombardier_pop', beetle, 0.6, 160, 'potential_threat') });
            scents.push({ id: `${ownerId}_quinone`, sourceId: beetle.id, label: 'Ätzender Abwehrduft', species: 'bombardier_beetle', x: puffAt.x, y: puffAt.y, radius: 60, strength: 0.9, ttlSeconds: 8 });
            // The hedgehog flinches: for a moment the beetle cannot be taken
            beetle.available = false;
            setPhase('spray');
          } else if (phaseTime >= 14) {
            outcome = 'unbothered';
            refuge = pickCover(ctx, beetle, 10, 140) ?? home;
            setPhase('flee');
          }
        } else if (phase === 'spray') {
          clip = 'spray';
          if (phaseTime >= 0.6) {
            refuge = pickCover(ctx, beetle, 20, 160, ctx.playerPosition) ?? home;
            setPhase('flee');
          }
        } else if (phase === 'flee') {
          clip = 'run';
          // The escape window ends: a persistent hedgehog can still catch it before it reaches cover
          if (sprayed && phaseTime >= 1.6) beetle.available = true;
          const r = refuge ?? home;
          beetle.facing = computeLookAt(beetle, r, beetle.facing);
          if (glide(beetle, r, sprayed ? 34 : 18, dt) || phaseTime > 8) {
            if (outcome === 'pending') outcome = 'escaped_after_spray';
            beetle.available = false;
            setPhase('fade');
          }
        } else if (phase === 'fade') {
          alpha = Math.max(0, alpha - dt * 3);
          if (alpha <= 0 && (puffAge < 0 || puffAge >= 1)) return build(sounds, scents, true);
        }
        return build(sounds, scents);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-017 – Bombardierkäfer gegen Laufkäfer (Chinon-Schuss vertreibt den Jäger)
// =============================================================================================

const ME_017_BOMBARDIER_DEFENCE: MicroEventDefinition = {
  id: 'ME-017',
  title: 'Bombardierkäfer wehrt sich',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true },
  species: ['brachinus_crepitans', 'carabus_nemoralis'],
  requiredWorldObjects: ['stone'],
  seasons: [...WARM],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: [...WARM],
  requiredHabitats: [],
  weight: 0.8,
  cooldownSeconds: 420,
  maxDurationSeconds: 16,
  repeatable: true,
  maxPlayerDistancePx: 240,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const spot = groundSpotNearCover(ctx, force ? 40 : 70, force ? 700 : 220);
    if (!spot) return { eligible: false, failedReasons: ['Keine Deckung in Sichtweite'] };
    return { eligible: true, failedReasons: [], binding: { anchor: spot, actorIds: ['ambient_bombardier', 'ambient_carabus'] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const spot = { ...binding.anchor };
    const bomb: WorldPoint = { x: spot.x, y: spot.y };
    const side = rng() < 0.5 ? -1 : 1;
    const hunter: WorldPoint = { x: spot.x + side * 60, y: spot.y + 12 };
    let bombFacing: Direction8 = side > 0 ? 'e' : 'w';
    let hunterFacing: Direction8 = side > 0 ? 'w' : 'e';
    let bombClip = 'idle';
    let hunterClip = 'run';
    let alpha = 0;
    let puffAge = -1;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'approach' | 'spray' | 'recoil' | 'part' = 'approach';
    const outcome = 'predator_repelled';
    const hunterExit: WorldPoint = { x: spot.x + side * 90, y: spot.y + 30 };
    const bombExit: WorldPoint = { x: spot.x - side * 40, y: spot.y - 8 };
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_bomb`, kind: 'bombardier_beetle', x: bomb.x, y: bomb.y, facing: bombFacing, clip: bombClip, liftPx: 0, alpha, scale: 0.85 },
        { id: `${ownerId}_hunter`, kind: 'bonus_beetle', x: hunter.x, y: hunter.y, facing: hunterFacing, clip: hunterClip, liftPx: 0, alpha }
      ];
      if (puffAge >= 0 && puffAge < 1) {
        visuals.push({ id: `${ownerId}_puff`, kind: 'defense_puff', x: (bomb.x + hunter.x) / 2, y: (bomb.y + hunter.y) / 2, facing: 's', clip: 'puff', liftPx: 3, alpha: 1, extra: { age: puffAge } });
      }
      return tick(visuals, [
        { label: 'Bombardierkäfer', x: bomb.x, y: bomb.y, kind: 'actor' },
        { label: 'Laufkäfer', x: hunter.x, y: hunter.y, kind: 'actor' }
      ], sounds, [], done);
    };

    return {
      definitionId: 'ME-017',
      ownerId,
      actorIds: binding.actorIds,
      anchor: spot,
      getPhase: () => `${phase}(${phase === 'part' ? outcome : 'pending'})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_scurry`, 'beetle_scurry', hunter, 0.2, 140)]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        if (puffAge >= 0) puffAge += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        if (phase !== 'part') alpha = Math.min(1, alpha + dt * 2);

        if (phase === 'approach') {
          // The ground beetle runs in on the smaller beetle
          hunterFacing = computeLookAt(hunter, bomb, hunterFacing);
          if ((glide(hunter, { x: bomb.x + side * 14, y: bomb.y + 2 }, 30, dt) || phaseTime > 4) && BOMBARDIER_SPRAYS) {
            bombFacing = computeLookAt(hunter, bomb, bombFacing);
            puffAge = 0;
            sounds.push(sound(`${ownerId}_pop`, 'bombardier_pop', bomb, 0.55, 150));
            setPhase('spray');
          }
        } else if (phase === 'spray') {
          bombClip = 'spray';
          hunterClip = 'idle';
          if (phaseTime >= 0.7) setPhase('recoil');
        } else if (phase === 'recoil') {
          // Stung, the hunter backs off and wipes its antennae; the bombardier leaves the other way
          hunterClip = 'walk';
          hunterFacing = computeLookAt(hunter, hunterExit, hunterFacing);
          glide(hunter, hunterExit, 14, dt);
          bombClip = 'run';
          bombFacing = computeLookAt(bomb, bombExit, bombFacing);
          glide(bomb, bombExit, 26, dt);
          if (phaseTime >= 3) setPhase('part');
        } else {
          alpha = Math.max(0, alpha - dt * 1.5);
          glide(hunter, hunterExit, 20, dt);
          glide(bomb, bombExit, 26, dt);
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
// ME-028 – Siebenpunkt-Marienkäfer (Reflexbluten statt Flucht, sonst fliegt er davon)
// =============================================================================================

const ME_028_LADYBIRD: MicroEventDefinition = {
  id: 'ME-028',
  title: 'Marienkäfer blutet',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['coccinella_septempunctata'],
  requiredWorldObjects: ['wildflower_patch'],
  seasons: [...WARM],
  // Diurnal: only in the last and first light
  timePhases: ['DUSK', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: [...WARM],
  requiredHabitats: [],
  weight: 1,
  cooldownSeconds: 300,
  maxDurationSeconds: 20,
  repeatable: true,
  maxPlayerDistancePx: 240,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: WorldPoint | null = null;
    let bestD = Infinity;
    for (const p of ctx.world.habitats.wildflowerPatches) {
      const d = dist(p, ctx.playerPosition);
      if (!force && (d < 50 || d > 220)) continue;
      if (d < bestD) {
        bestD = d;
        best = { x: p.x + 8, y: p.y + 10 };
      }
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Blumen in Sichtweite'] };
    return { eligible: true, failedReasons: [], binding: { anchor: freeSpot(ctx, [best, { x: best.x - 16, y: best.y + 4 }]), actorIds: ['ambient_ladybird'] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const pos: WorldPoint = { ...binding.anchor };
    let facing: Direction8 = 'e';
    let target: WorldPoint = { x: pos.x + 20, y: pos.y + 4 };
    let clip = 'walk';
    let lift = 0;
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'wander' | 'bleed' | 'still' | 'fly' = 'wander';
    let outcome: 'pending' | 'reflex_bleeding' | 'flew_off' = 'pending';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };
    const build = (scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput =>
      tick(
        [{ id: `${ownerId}_ladybird`, kind: 'ladybird', x: pos.x, y: pos.y, facing, clip, liftPx: lift, alpha, scale: 1.1 }],
        [{ label: 'Marienkäfer', x: pos.x, y: pos.y, kind: 'actor' }],
        [],
        scents,
        done
      );

    return {
      definitionId: 'ME-028',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const scents: MicroScentEmission[] = [];
        const pd = dist(ctx.playerPosition, pos);
        if (phase !== 'fly') alpha = Math.min(1, alpha + dt * 2);

        if (phase === 'wander') {
          clip = 'walk';
          facing = computeLookAt(pos, target, facing);
          if (glide(pos, target, 7, dt)) target = { x: binding.anchor.x + (rng() - 0.5) * 30, y: binding.anchor.y + (rng() - 0.5) * 14 };
          if (pd < 22 && LADYBIRD_BLEEDS) {
            // Touched by a nose: bitter yellow haemolymph at the leg joints, and it plays dead
            outcome = 'reflex_bleeding';
            scents.push({ id: `${ownerId}_bitter`, sourceId: `${ownerId}_ladybird`, label: 'Bittere Hämolymphe', species: 'ladybird', x: pos.x, y: pos.y, radius: 40, strength: 0.8, ttlSeconds: 10 });
            setPhase('bleed');
          } else if (phaseTime >= 12) {
            setPhase('fly');
          }
        } else if (phase === 'bleed') {
          clip = 'bleed';
          if (phaseTime >= 1.2) setPhase('still');
        } else if (phase === 'still') {
          // Stays motionless until the danger has moved off, then flies
          if (pd > 40 && phaseTime >= 3) setPhase('fly');
          if (phaseTime >= 8) setPhase('fly');
        } else {
          clip = 'fly';
          if (outcome === 'pending') outcome = 'flew_off';
          lift += dt * 26;
          pos.x += dt * 18;
          alpha = Math.max(0, alpha - dt * 0.9);
          if (alpha <= 0) return build(scents, true);
        }
        return build(scents);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-021 – Schnurfüßer (rollt sich bei Bedrohung spiralförmig ein)
// =============================================================================================

const ME_021_MILLIPEDE: MicroEventDefinition = {
  id: 'ME-021',
  title: 'Schnurfüßer rollt sich ein',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['tachypodoiulus_niger'],
  requiredWorldObjects: ['leaf_litter'],
  seasons: [...DAMP],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: [...DAMP],
  requiredHabitats: ['leafLitter'],
  weight: 1,
  cooldownSeconds: 240,
  maxDurationSeconds: 22,
  repeatable: true,
  maxPlayerDistancePx: 240,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const spots = [
      ...ctx.world.habitats.leafZones.map((z) => ({ x: z.x + z.width / 2, y: z.y + z.height / 2 })),
      ...ctx.world.habitats.deadwoodSpots.map((d) => ({ x: d.x + 10, y: d.y + 12 }))
    ];
    let best: WorldPoint | null = null;
    let bestD = Infinity;
    for (const s of spots) {
      const d = dist(s, ctx.playerPosition);
      if (!force && (d < 50 || d > 220)) continue;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Laubstreu oder Totholz in Sichtweite'] };
    return { eligible: true, failedReasons: [], binding: { anchor: freeSpot(ctx, [best, { x: best.x + 12, y: best.y + 6 }]), actorIds: ['ambient_millipede'] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const pos: WorldPoint = { ...binding.anchor };
    const heading = rng() * Math.PI * 2;
    const goal: WorldPoint = { x: pos.x + Math.cos(heading) * 50, y: pos.y + Math.sin(heading) * 26 };
    let facing: Direction8 = computeLookAt(pos, goal, 'e');
    let clip = 'crawl';
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'crawl' | 'coil' | 'wait' | 'leave' = 'crawl';
    let outcome: 'pending' | 'coiled_from_player' | 'crawled_into_litter' = 'pending';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };
    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        [{ id: `${ownerId}_millipede`, kind: 'millipede', x: pos.x, y: pos.y, facing, clip, liftPx: 0, alpha, scale: 1.15 }],
        [{ label: 'Schnurfüßer', x: pos.x, y: pos.y, kind: 'actor' }],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-021',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const sounds: MicroSoundEvent[] = [];
        const pd = dist(ctx.playerPosition, pos);
        if (phase !== 'leave') alpha = Math.min(1, alpha + dt * 1.5);
        if (phase === 'crawl') {
          clip = 'crawl';
          facing = computeLookAt(pos, goal, facing);
          const arrived = glide(pos, goal, 6, dt);
          if (pd < 34 && MILLIPEDE_COILS) {
            outcome = 'coiled_from_player';
            sounds.push(sound(`${ownerId}_coil`, 'woodlouse_curl', pos, 0.15, 90));
            setPhase('coil');
          } else if (arrived || phaseTime >= 14) {
            outcome = 'crawled_into_litter';
            setPhase('leave');
          }
        } else if (phase === 'coil') {
          clip = 'coil';
          if (phaseTime >= 0.6) setPhase('wait');
        } else if (phase === 'wait') {
          // A tight spiral with the legs and head inside; it unrolls once it is quiet again
          if ((pd > 50 && phaseTime >= 3) || phaseTime >= 9) setPhase('leave');
        } else {
          clip = 'crawl';
          facing = computeLookAt(pos, goal, facing);
          glide(pos, goal, 6, dt);
          if (phaseTime >= 2) alpha = Math.max(0, alpha - dt * 1.2);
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
// ME-018 – Ameisenstraße (Lasius niger) & ME-027 – Bruttransport nach Störung eines Steins
// =============================================================================================

interface AntRunner {
  t: number;
  speed: number;
  outbound: boolean;
  scatter: number;
  off: WorldPoint;
}

/** No collider (or water) on the straight line between two ground points. */
function trailClear(ctx: MicroEventEvalContext, a: WorldPoint, b: WorldPoint, margin = 3): boolean {
  const steps = Math.max(2, Math.ceil(dist(a, b) / 5));
  // Reject distant obstacles once per path, then keep the same five-pixel samples.
  const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
  const hit = (r: { x: number; y: number; width: number; height: number }) => {
    const left = r.x - margin, right = r.x + r.width + margin;
    if (left > maxX || right < minX) return false;
    const top = r.y - margin, bottom = r.y + r.height + margin;
    if (top > maxY || bottom < minY) return false;
    for (let i = 1; i <= steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const y = a.y + ((b.y - a.y) * i) / steps;
      if (x >= left && x <= right && y >= top && y <= bottom) return true;
    }
    return false;
  };
  return !ctx.world.solidColliders.some(hit) && !ctx.world.habitats.waterBodies.some(w => hit(w.rect));
}

function antVisuals(ownerId: string, ants: readonly AntRunner[], from: WorldPoint, to: WorldPoint, alpha: number, carryHome: boolean): MicroActorVisual[] {
  return ants.map((a, i) => {
    const k = a.outbound ? a.t : 1 - a.t;
    const x = from.x + (to.x - from.x) * k + a.off.x;
    const y = from.y + (to.y - from.y) * k + a.off.y;
    const facing = computeLookAt(a.outbound ? from : to, a.outbound ? to : from, 'e');
    const carrying = carryHome ? !a.outbound : a.outbound;
    return { id: `${ownerId}_ant_${i}`, kind: 'black_ant' as const, x, y, facing, clip: carrying ? 'carry' : 'walk', liftPx: 0, alpha, scale: 0.75 };
  });
}

const ME_018_ANT_TRAIL: MicroEventDefinition = {
  id: 'ME-018',
  title: 'Ameisenstraße',
  category: 'micro',
  eventKind: 'resourceTransport',
  rarity: 'common',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['lasius_niger'],
  requiredWorldObjects: ['stone'],
  seasons: [...WARM],
  timePhases: ['DUSK'],
  weatherKinds: [...WARM],
  requiredHabitats: [],
  weight: 1,
  cooldownSeconds: 300,
  maxDurationSeconds: 22,
  repeatable: true,
  maxPlayerDistancePx: 260,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    // A sheltered entrance beside the enriched heap leads to scraps below its lip.
    for (const heap of ctx.world.habitats.compost) {
      if (!ctx.world.wasBonusPreyConsumed(compostFlag(heap.id))) continue;
      const food = { x: heap.x, y: heap.y + 14 };
      if (dist(food, ctx.playerPosition) > 180) continue;
      for (const dx of [-64, 64]) {
        const anchor = { x: food.x + dx, y: food.y + 24 };
        if (dist(anchor, ctx.playerPosition) < 60 || !trailClear(ctx, anchor, food)) continue;
        return { eligible: true, failedReasons: [], binding: { anchor, actorIds: ['ant_colony'], targetPoint: food,
          meta: { food, compost: true } } };
      }
    }
    // Nest under a stone or stump; food: a fallen apple if one lies near, otherwise somewhere in the grass
    const nests = ctx.world.habitats.microShelters.filter((s) => s.kind === 'rock' || s.kind === 'deadwood');
    let nest: WorldPoint | null = null;
    let bestD = Infinity;
    for (const n of nests) {
      const d = dist(n, ctx.playerPosition);
      if (!force && (d < 60 || d > 240)) continue;
      if (d < bestD) {
        bestD = d;
        nest = { x: n.x, y: n.y + 10 };
      }
    }
    if (!nest) {
      const fallback = groundSpotNearCover(ctx, force ? 40 : 60, force ? 700 : 240);
      if (!fallback) return { eligible: false, failedReasons: ['Kein Stein und keine Deckung für ein Ameisennest'] };
      nest = fallback;
    }
    const nestPt = nest;
    // The trail must run over open ground: no wall, fence or pond between nest and food
    const apple = ctx.world
      .getFallenApples()
      .find((a) => dist(a, nestPt) > 30 && dist(a, nestPt) < 120 && trailClear(ctx, nestPt, { x: a.x, y: a.y + 2 }));
    const offsets: readonly WorldPoint[] = [
      { x: 64, y: 22 }, { x: -64, y: 22 }, { x: 0, y: 60 }, { x: 60, y: -30 }, { x: -60, y: -30 }, { x: 44, y: 50 }, { x: -44, y: 50 }, { x: 0, y: -56 }
    ];
    const open = offsets.map((o) => ({ x: nestPt.x + o.x, y: nestPt.y + o.y })).filter((c) => trailClear(ctx, nestPt, c));
    if (!apple && open.length === 0) return { eligible: false, failedReasons: ['Kein freier Weg für eine Ameisenstraße'] };
    const food = apple ? { x: apple.x, y: apple.y + 2 } : freeSpot(ctx, open);
    return { eligible: true, failedReasons: [], binding: { anchor: nestPt, actorIds: ['ant_colony'], targetPoint: food, meta: { food, toApple: Boolean(apple) } } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const nest = { ...binding.anchor };
    const food = (binding.meta?.food as WorldPoint | undefined) ?? binding.targetPoint ?? { x: nest.x + 60, y: nest.y };
    const ants: AntRunner[] = Array.from({ length: 12 }, (_, i) => ({
      t: (i / 12 + rng() * 0.05) % 1,
      speed: 0.07 + rng() * 0.03,
      outbound: i % 2 === 0,
      scatter: 0,
      off: { x: (rng() - 0.5) * 3, y: (rng() - 0.5) * 3 }
    }));
    let alpha = 0;
    let elapsed = 0;
    let disrupted = false;
    let ending = false;
    let outcome: 'pending' | 'trail_ran' | 'trail_disrupted' = 'pending';

    const build = (done = false): MicroEventTickOutput =>
      tick(
        antVisuals(ownerId, ants, nest, food, alpha, true),
        [
          { label: 'Ameisennest', x: nest.x, y: nest.y, kind: 'shelter' },
          { label: binding.meta?.compost ? 'Kompostreste' : 'Futterquelle', x: food.x, y: food.y, kind: 'waypoint' }
        ],
        [],
        [],
        done
      );

    return {
      definitionId: 'ME-018',
      ownerId,
      actorIds: binding.actorIds,
      anchor: nest,
      getPhase: () => `${ending ? 'disband' : 'trail'}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        alpha = ending ? Math.max(0, alpha - dt) : Math.min(1, alpha + dt * 1.5);
        const len = Math.max(1, dist(nest, food));
        for (const a of ants) {
          const k = a.outbound ? a.t : 1 - a.t;
          const here = { x: nest.x + (food.x - nest.x) * k, y: nest.y + (food.y - nest.y) * k };
          // A hedgehog walking through the trail breaks the scent line: the ants there scatter and search
          if (dist(here, ctx.playerPosition) < 18 && ctx.playerSpeedPxPerSec > 15 && a.scatter <= 0) {
            a.scatter = 2 + rng();
            disrupted = true;
          }
          if (a.scatter > 0) {
            a.scatter -= dt;
            a.off.x += (rng() - 0.5) * 60 * dt;
            a.off.y += (rng() - 0.5) * 60 * dt;
          } else {
            a.off.x *= 1 - Math.min(1, dt * 1.5);
            a.off.y *= 1 - Math.min(1, dt * 1.5);
            a.t += (a.speed * 60 * dt) / len;
            if (a.t >= 1) {
              a.t -= 1;
              a.outbound = !a.outbound;
            }
          }
        }
        if (!ending && elapsed >= 16) {
          ending = true;
          outcome = disrupted ? 'trail_disrupted' : 'trail_ran';
        }
        if (ending && alpha <= 0) return build(true);
        return build();
      },
      abort() {},
      cleanup() {}
    };
  }
};

const ME_027_BROOD_RESCUE: MicroEventDefinition = {
  id: 'ME-027',
  title: 'Ameisen retten ihre Brut',
  category: 'micro',
  eventKind: 'reactive',
  rarity: 'uncommon',
  // Only when the hedgehog really disturbs a stone or a stump the colony lives under
  triggerMode: 'reactive',
  flags: { interruptible: true, playerReactive: true },
  species: ['lasius_niger'],
  requiredWorldObjects: ['stone'],
  seasons: [...WARM],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: [...WARM],
  requiredHabitats: [],
  weight: 1,
  cooldownSeconds: 360,
  maxDurationSeconds: 16,
  repeatable: true,
  maxPlayerDistancePx: 200,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const stones = ctx.world.habitats.microShelters.filter((s) => s.kind === 'rock' || s.kind === 'deadwood');
    let hit: { x: number; y: number; id: string } | null = null;
    let bestD = Infinity;
    for (const s of stones) {
      const d = dist(s, ctx.playerPosition);
      if (force ? d < bestD : d <= 18 && ctx.playerSpeedPxPerSec > 5 && d < bestD) {
        bestD = d;
        hit = s;
      }
    }
    if (!hit || (force && bestD > 800)) return { eligible: false, failedReasons: ['Igel stört keinen Stein und kein Totholz'] };
    const nest = { x: hit.x, y: hit.y + 8 };
    const away = Math.max(1, dist(nest, ctx.playerPosition));
    const refuge = freeSpot(ctx, [
      { x: nest.x + ((nest.x - ctx.playerPosition.x) / away) * 46, y: nest.y + ((nest.y - ctx.playerPosition.y) / away) * 30 },
      { x: nest.x + 46, y: nest.y + 14 },
      { x: nest.x - 46, y: nest.y + 14 }
    ]);
    return { eligible: true, failedReasons: [], binding: { anchor: nest, actorIds: ['ant_colony'], worldObjectId: hit.id, targetPoint: refuge, meta: { refuge } } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const nest = { ...binding.anchor };
    const refuge = (binding.meta?.refuge as WorldPoint | undefined) ?? binding.targetPoint ?? { x: nest.x + 40, y: nest.y };
    // Workers shuttle: out with a pupa, back empty for the next one
    const ants: AntRunner[] = Array.from({ length: 8 }, (_, i) => ({
      t: -i * 0.12,
      speed: 0.09 + rng() * 0.03,
      outbound: true,
      scatter: 0,
      off: { x: (rng() - 0.5) * 6, y: (rng() - 0.5) * 4 }
    }));
    let alpha = 1;
    let elapsed = 0;
    let trips = 0;
    let ending = false;

    const build = (done = false): MicroEventTickOutput => {
      const live = ants.filter((a) => a.t >= 0);
      return tick(
        antVisuals(ownerId, live, nest, refuge, alpha, false),
        [
          { label: 'Gestörtes Nest', x: nest.x, y: nest.y, kind: 'waypoint' },
          { label: 'Neues Brutversteck', x: refuge.x, y: refuge.y, kind: 'shelter' }
        ],
        [],
        [],
        done
      );
    };

    return {
      definitionId: 'ME-027',
      ownerId,
      actorIds: binding.actorIds,
      anchor: nest,
      getPhase: () => `${ending ? 'settle' : 'carry'}(${ending ? 'brood_moved' : 'pending'})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const len = Math.max(1, dist(nest, refuge));
        for (const a of ants) {
          a.t += (a.speed * 60 * dt) / len;
          if (a.t >= 1) {
            a.t -= 1;
            if (a.outbound) trips += 1;
            a.outbound = !a.outbound;
          }
        }
        if (!ending && (trips >= 10 || elapsed >= 12)) ending = true;
        if (ending) alpha = Math.max(0, alpha - dt);
        if (alpha <= 0) return build(true);
        return build();
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-023 – Mistkäfer am Kot (Geotrupes gräbt einen Schacht und verschwindet)
// =============================================================================================

const ME_023_DOR_BEETLE: MicroEventDefinition = {
  id: 'ME-023',
  title: 'Mistkäfer gräbt',
  category: 'micro',
  eventKind: 'resourceTransport',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, createsResource: true },
  species: ['geotrupes_stercorarius'],
  requiredWorldObjects: ['open_soil'],
  seasons: [...WARM],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: [...WARM],
  requiredHabitats: [],
  weight: 0.9,
  cooldownSeconds: 420,
  maxDurationSeconds: 24,
  repeatable: true,
  maxPlayerDistancePx: 260,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const bonusId = `me023_beetle_n${ctx.night}`;
    if (!force && ctx.world.wasBonusPreyConsumed(bonusId)) return { eligible: false, failedReasons: ['Heute schon einen Mistkäfer gefressen'] };
    const spot = groundSpotNearCover(ctx, force ? 40 : 70, force ? 700 : 230);
    if (!spot) return { eligible: false, failedReasons: ['Keine freie Stelle in Sichtweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: spot, actorIds: ['ambient_dung_beetle'], meta: { bonusId: force ? `me023_beetle_qa_${Math.round(ctx.elapsedNightMinutes * 10)}` : bonusId } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    // Fox droppings left earlier in the night; the dor beetle homes in on the smell
    const dung = { ...binding.anchor };
    const shaft: WorldPoint = { x: dung.x + 9, y: dung.y + 3 };
    const side = rng() < 0.5 ? -1 : 1;
    const beetle: MicroBonusPrey = {
      id: String(binding.meta?.bonusId ?? `me023_${ownerId}`),
      ownerEventId: 'ME-023',
      foodType: 'ground_beetle',
      x: dung.x + side * 50,
      y: dung.y + 16,
      facing: side > 0 ? 'w' : 'e',
      clip: 'walk',
      available: true,
      consumed: false
    };
    let clip = 'walk';
    let alpha = 0;
    let dungAlpha = 1;
    let digs = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'approach' | 'inspect' | 'dig' | 'sink' | 'fade' = 'approach';
    let outcome: 'pending' | 'buried_itself' | 'eaten_by_player' = 'pending';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_dung`, kind: 'prop', x: dung.x, y: dung.y, facing: 's', clip: 'prop', liftPx: 0, alpha: dungAlpha, extra: { key: PROP.dung, depthBias: -2 } }
      ];
      if (!beetle.consumed && alpha > 0) {
        visuals.push({ id: beetle.id, kind: 'dung_beetle', x: beetle.x, y: beetle.y, facing: beetle.facing, clip, liftPx: 0, alpha, scale: 0.9 });
      }
      if (phase === 'dig' || phase === 'sink') {
        visuals.push({ id: `${ownerId}_soil`, kind: 'dust_puff', x: shaft.x, y: shaft.y, facing: 's', clip: 'dust', liftPx: 0, alpha: 0.7, scale: 0.6 });
      }
      return bonusOut(tick(visuals, [
        { label: 'Kot', x: dung.x, y: dung.y, kind: 'waypoint' },
        { label: 'Mistkäfer', x: beetle.x, y: beetle.y, kind: 'actor' }
      ], sounds, scents, done), beetle);
    };

    return {
      definitionId: 'ME-023',
      ownerId,
      actorIds: binding.actorIds,
      anchor: dung,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      onBonusPreyConsumed(preyId) {
        if (preyId !== beetle.id) return;
        beetle.consumed = true;
        beetle.available = false;
        outcome = 'eaten_by_player';
        setPhase('fade');
      },
      start() {
        return build([], [{ id: `${ownerId}_dung`, sourceId: `${ownerId}_dung`, label: 'Fuchskot', species: 'fox', x: dung.x, y: dung.y, radius: 120, strength: 0.5, ttlSeconds: 30 }]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const sounds: MicroSoundEvent[] = [];
        if (phase === 'approach') {
          alpha = Math.min(1, alpha + dt * 2);
          clip = 'walk';
          beetle.facing = computeLookAt(beetle, shaft, beetle.facing);
          if (glide(beetle, shaft, 14, dt) || phaseTime > 6) setPhase('inspect');
        } else if (phase === 'inspect') {
          clip = 'idle';
          beetle.facing = computeLookAt(beetle, dung, beetle.facing);
          if (phaseTime >= 1.6) setPhase('dig');
        } else if (phase === 'dig') {
          clip = 'dig';
          if (phaseTime >= digs * 1.1) {
            digs += 1;
            sounds.push(sound(`${ownerId}_dig_${digs}`, 'worm_burrow', shaft, 0.16, 110));
          }
          if (phaseTime >= 5) setPhase('sink');
        } else if (phase === 'sink') {
          // Down the shaft it goes, with a first ball of dung for its larva
          clip = 'dig';
          alpha = Math.max(0, alpha - dt * 0.8);
          if (alpha <= 0) {
            beetle.available = false;
            outcome = 'buried_itself';
            setPhase('fade');
          }
        } else {
          dungAlpha = Math.max(0, dungAlpha - dt * 0.6);
          alpha = Math.max(0, alpha - dt * 2);
          if (dungAlpha <= 0) return build(sounds, [], true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-026 – Totengräber (zwei Käfer vergraben eine tote Maus)
// =============================================================================================

const ME_026_SEXTON_BEETLES: MicroEventDefinition = {
  id: 'ME-026',
  title: 'Totengräber',
  category: 'micro',
  eventKind: 'resourceTransport',
  rarity: 'very_rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['nicrophorus_vespillo'],
  requiredWorldObjects: ['hedge'],
  seasons: [...WARM],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: [...WARM],
  requiredHabitats: [],
  weight: 0.7,
  cooldownSeconds: 600,
  maxDurationSeconds: 28,
  repeatable: true,
  maxPlayerDistancePx: 260,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const covers = coverPoints(ctx).filter((c) => {
      const d = dist(c, ctx.playerPosition);
      return force ? d < 800 : d >= 70 && d <= 230;
    });
    if (!covers.length) return { eligible: false, failedReasons: ['Keine Hecke in Sichtweite'] };
    const c = covers.sort((a, b) => dist(a, ctx.playerPosition) - dist(b, ctx.playerPosition))[0]!;
    const spot = freeSpot(ctx, [{ x: c.x + 4, y: c.y + 20 }, { x: c.x - 12, y: c.y + 24 }, { x: c.x + 16, y: c.y + 26 }]);
    return { eligible: true, failedReasons: [], binding: { anchor: spot, actorIds: ['ambient_sexton_beetles'] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const carcass = { ...binding.anchor };
    const beetles = [-1, 1].map((s) => ({
      pos: { x: carcass.x + s * 46, y: carcass.y + 18 + rng() * 10 },
      facing: (s > 0 ? 'w' : 'e') as Direction8,
      clip: 'walk',
      slot: { x: carcass.x + s * 7, y: carcass.y + 2 }
    }));
    let alpha = 0;
    let carcassAlpha = 1;
    let digs = 0;
    // Burial progress survives interruptions: the mouse never pops back up
    let dug = 0;
    let interruptions = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'arrive' | 'dig' | 'hide' | 'buried' = 'arrive';
    let outcome: 'pending' | 'carcass_buried' | 'interrupted' = 'pending';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_carcass`, kind: 'prop', x: carcass.x, y: carcass.y, facing: 's', clip: 'prop', liftPx: 0, alpha: carcassAlpha, scale: 0.8, extra: { key: PROP.carcass, depthBias: -2 } }
      ];
      beetles.forEach((b, i) => {
        if (alpha > 0) visuals.push({ id: `${ownerId}_beetle_${i}`, kind: 'burying_beetle', x: b.pos.x, y: b.pos.y, facing: b.facing, clip: b.clip, liftPx: 0, alpha, scale: 0.85 });
      });
      if (phase === 'dig') {
        visuals.push({ id: `${ownerId}_soil`, kind: 'dust_puff', x: carcass.x, y: carcass.y + 2, facing: 's', clip: 'dust', liftPx: 0, alpha: 0.6, scale: 0.7 });
      }
      return tick(visuals, [
        { label: 'Kleiner Kadaver', x: carcass.x, y: carcass.y, kind: 'waypoint' },
        ...beetles.map((b, i) => ({ label: `Totengräber ${i + 1}`, x: b.pos.x, y: b.pos.y, kind: 'actor' as const }))
      ], sounds, scents, done);
    };

    return {
      definitionId: 'ME-026',
      ownerId,
      actorIds: binding.actorIds,
      anchor: carcass,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([], [{ id: `${ownerId}_carrion`, sourceId: `${ownerId}_carcass`, label: 'Aasgeruch', species: 'carrion', x: carcass.x, y: carcass.y, radius: 150, strength: 0.7, ttlSeconds: 40 }]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const sounds: MicroSoundEvent[] = [];
        const pd = dist(ctx.playerPosition, carcass);
        if (phase === 'arrive') {
          alpha = Math.min(1, alpha + dt * 1.5);
          let there = 0;
          for (const b of beetles) {
            b.clip = 'walk';
            b.facing = computeLookAt(b.pos, b.slot, b.facing);
            if (glide(b.pos, b.slot, 16, dt)) there += 1;
          }
          if (there === beetles.length || phaseTime > 6) setPhase('dig');
        } else if (phase === 'dig') {
          // They dig out the soil beneath; the mouse settles lower and lower
          for (const b of beetles) {
            b.clip = 'dig';
            b.facing = computeLookAt(b.pos, carcass, b.facing);
          }
          dug += dt;
          if (dug >= digs * 1.3) {
            digs += 1;
            sounds.push(sound(`${ownerId}_dig_${digs}`, 'worm_burrow', carcass, 0.14, 100));
          }
          carcassAlpha = Math.max(0.15, 1 - dug / 12);
          // A hedgehog rummaging right there makes them freeze and creep under the carcass
          if (pd < 30 && ctx.playerSpeedPxPerSec > 20) {
            interruptions += 1;
            outcome = 'interrupted';
            setPhase('hide');
          } else if (dug >= 11) {
            outcome = 'carcass_buried';
            setPhase('buried');
          }
        } else if (phase === 'hide') {
          for (const b of beetles) b.clip = 'idle';
          alpha = Math.max(0.4, alpha - dt);
          // Twice they go back to work; after that they finish the job underneath, out of sight
          if (pd > 50 && phaseTime >= 2 && interruptions < 3) {
            alpha = 1;
            outcome = 'pending';
            setPhase('dig');
          } else if (phaseTime >= 6) {
            setPhase('buried');
          }
        } else {
          carcassAlpha = Math.max(0, carcassAlpha - dt * 0.6);
          alpha = Math.max(0, alpha - dt * 0.8);
          if (carcassAlpha <= 0 && alpha <= 0) return build(sounds, [], true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_J_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_068_BOMBARDIER_AND_HEDGEHOG,
  ME_017_BOMBARDIER_DEFENCE,
  ME_028_LADYBIRD,
  ME_021_MILLIPEDE,
  ME_018_ANT_TRAIL,
  ME_027_BROOD_RESCUE,
  ME_023_DOR_BEETLE,
  ME_026_SEXTON_BEETLES
];
