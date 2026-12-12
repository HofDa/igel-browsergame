import { leafFlag } from './MicroEventChains';
import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt } from './MicroEventActions';
import { dist, emptyTick, glide, sound, tick } from './MicroEventPaketD';
import { pickCover, walker } from './MicroEventPaketE';
import { freeSpot, stableHash } from './MicroEventPaketF';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroBonusPrey,
  MicroEventDefinition,
  MicroEventEvalContext,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroSoundEvent,
  MicroWaypointDebug
} from './WildlifeMicroEvents';

/**
 * Paket I: evening watering that brings a worm up, an acorn that a wood mouse later caches,
 * a hedgehog mother with her independent young, and a hedgehog carrying leaves to its nest.
 * Persistent effects ride on the bridge's saved id set (like the grain of chain D).
 */

function neutral(id: string, kind: MicroSoundEvent['kind'], at: WorldPoint, intensity: number, range: number): MicroSoundEvent {
  return { ...sound(id, kind, at, intensity, range, 'neutral'), soundClass: 'environmental' };
}

const NPC_ADULT_TINT = 0xc9b8a4;
const HOGLET_TINT = 0xe6dccd;

// =============================================================================================
// ME-057 – Abendliches Gießen (Beet wird nass; ein Regenwurm kommt an die Oberfläche)
// =============================================================================================

const ME_057_EVENING_WATERING: MicroEventDefinition = {
  id: 'ME-057',
  title: 'Abendliches Gießen',
  category: 'micro',
  eventKind: 'humanActivity',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, createsResource: true, persistentEffect: true },
  species: ['homo_sapiens', 'lumbricus_terrestris'],
  requiredWorldObjects: ['cottage', 'wildflower_patch'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  // Only worth it after a dry day, in the last light
  timePhases: ['DUSK'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: [],
  weight: 1,
  cooldownSeconds: 600,
  maxDurationSeconds: 30,
  repeatable: true,
  maxPlayerDistancePx: 360,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const flag = `me057_watered_n${ctx.night}`;
    if (!force && ctx.world.wasBonusPreyConsumed(flag)) return { eligible: false, failedReasons: ['Heute schon gegossen'] };
    // The bed closest to the house; a hose reaches perhaps 15 m
    let bed: { x: number; y: number; d: number } | null = null;
    for (const p of ctx.world.habitats.wildflowerPatches) {
      const toHouse = Math.min(...ctx.world.habitats.cottageWindows.map((w) => dist(w, p)), Infinity);
      const dp = dist(p, ctx.playerPosition);
      if (!force && (toHouse > 520 || dp > 340)) continue;
      if (force && dp > 900) continue;
      const score = force ? dp : toHouse;
      if (!bed || score < bed.d) bed = { x: p.x, y: p.y + 6, d: score };
    }
    if (!bed) return { eligible: false, failedReasons: ['Kein Beet in Hausnähe und Sichtweite'] };
    const spot = freeSpot(ctx, [{ x: bed.x, y: bed.y }, { x: bed.x + 14, y: bed.y + 8 }, { x: bed.x - 14, y: bed.y + 8 }]);
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: spot,
        actorIds: ['garden_hose'],
        worldObjectId: 'garden_hose',
        meta: { flag, wormId: force ? `me057_worm_qa_${Math.round(ctx.elapsedNightMinutes * 10)}` : `me057_worm_n${ctx.night}` }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const bed = { ...binding.anchor };
    const flag = String(binding.meta?.flag ?? `me057_watered_${ownerId}`);
    const wormId = String(binding.meta?.wormId ?? `me057_worm_${ownerId}`);
    // The water comes from the house side (north) in a soft arc
    const nozzle: WorldPoint = { x: bed.x - 30 + rng() * 20, y: bed.y - 90 };
    let wet = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let pours = 0;
    let wormClip = 'crawl';
    let wormAlpha = 0;
    let phase: 'door' | 'spray' | 'soak' | 'worm' | 'burrow' | 'fade' = 'door';
    let outcome: 'pending' | 'eaten_by_player' | 'worm_burrowed' | 'worm_scared_down' = 'pending';
    const worm: MicroBonusPrey = {
      id: wormId,
      ownerEventId: 'ME-057',
      foodType: 'earthworm',
      x: bed.x + (rng() - 0.5) * 12,
      y: bed.y + 2,
      facing: rng() < 0.5 ? 'e' : 'w',
      clip: 'walk',
      available: false,
      consumed: false
    };
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [];
      if (wet > 0) {
        visuals.push({ id: `${ownerId}_wet`, kind: 'wet_patch', x: bed.x, y: bed.y, facing: 's', clip: 'wet', liftPx: 0, alpha: wet, extra: { rx: 22, ry: 11 } });
      }
      if (phase === 'spray') {
        visuals.push({ id: `${ownerId}_spray`, kind: 'water_spray', x: bed.x, y: bed.y, facing: 's', clip: 'spray', liftPx: 0, alpha: 1, extra: { fromX: nozzle.x, fromY: nozzle.y, t: elapsed } });
      }
      if (wormAlpha > 0 && !worm.consumed) {
        visuals.push({ id: worm.id, kind: 'earthworm', x: worm.x, y: worm.y, facing: worm.facing, clip: wormClip, liftPx: 0, alpha: wormAlpha });
      }
      const waypoints: MicroWaypointDebug[] = [
        { label: 'Gegossenes Beet', x: bed.x, y: bed.y, kind: 'waypoint' },
        { label: 'Regenwurm', x: worm.x, y: worm.y, kind: 'actor' }
      ];
      const out = tick(visuals, waypoints, sounds, [], done);
      out.bonusPrey = worm.available && !worm.consumed ? worm : null;
      return out;
    };

    return {
      definitionId: 'ME-057',
      ownerId,
      actorIds: binding.actorIds,
      anchor: bed,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      onBonusPreyConsumed(preyId) {
        if (preyId !== worm.id) return;
        worm.consumed = true;
        worm.available = false;
        outcome = 'eaten_by_player';
        setPhase('fade');
      },
      start() {
        return build([neutral(`${ownerId}_door`, 'garden_door_shut', { x: nozzle.x, y: nozzle.y - 40 }, 0.45, 420)]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase === 'door') {
          if (phaseTime >= 1.4) setPhase('spray');
        } else if (phase === 'spray') {
          wet = Math.min(0.85, wet + dt * 0.18);
          if (phaseTime >= pours * 1.6) {
            pours += 1;
            sounds.push(neutral(`${ownerId}_pour_${pours}`, 'water_pour', bed, 0.4, 300));
          }
          if (phaseTime >= 6) {
            // The bed stays damp for the rest of the night (saved with the game)
            ctx.world.markBonusPreyConsumed(flag);
            setPhase('soak');
          }
        } else if (phase === 'soak') {
          // Water reaches the burrows; an earthworm comes up to the wet surface
          if (phaseTime >= 3.5) {
            worm.available = true;
            sounds.push(sound(`${ownerId}_worm`, 'worm_burrow', worm, 0.18, 120));
            setPhase('worm');
          }
        } else if (phase === 'worm') {
          wormAlpha = Math.min(1, wormAlpha + dt * 1.5);
          wormClip = 'crawl';
          const dir = worm.facing === 'e' ? 1 : -1;
          worm.x += dir * 3 * dt;
          if (Math.abs(worm.x - bed.x) > 14) worm.facing = worm.facing === 'e' ? 'w' : 'e';
          // Worms feel vibration: a hedgehog running up makes it pull back (ME-011 rule)
          const pd = dist(ctx.playerPosition, worm);
          if (pd < 50 && ctx.playerSpeedPxPerSec >= 66) {
            outcome = 'worm_scared_down';
            setPhase('burrow');
          } else if (phaseTime >= 12) {
            outcome = 'worm_burrowed';
            setPhase('burrow');
          }
        } else if (phase === 'burrow') {
          wormClip = 'burrow';
          if (phaseTime >= 0.7) {
            worm.available = false;
            wormAlpha = 0;
            setPhase('fade');
          }
        } else if (phase === 'fade') {
          wet = Math.max(0, wet - dt * 0.5);
          if (wet <= 0.3) return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-069 – Eichel & Waldmaus (Fall in der Nacht, später holt eine Maus sie in ihr Versteck)
// =============================================================================================

function acornFlag(night: number, treeId: string, what: 'fell' | 'cached'): string {
  return `me069_${what}_n${night}_${treeId}`;
}

/** Where tonight's acorn from this tree lands: fixed per tree and night, so the later visit finds it. */
function acornSpot(ctx: MicroEventEvalContext, tree: { id: string; x: number; y: number }): WorldPoint {
  const h = stableHash(`${tree.id}:${ctx.night}`);
  const a = ((h % 360) * Math.PI) / 180;
  const r = 18 + ((h >>> 9) % 26);
  return freeSpot(ctx, [
    { x: tree.x + Math.cos(a) * r, y: tree.y + 10 + Math.sin(a) * r * 0.5 },
    { x: tree.x - Math.cos(a) * r, y: tree.y + 14 },
    { x: tree.x, y: tree.y + 30 }
  ]);
}

const ME_069_ACORN_AND_MOUSE: MicroEventDefinition = {
  id: 'ME-069',
  title: 'Eichel & Waldmaus',
  category: 'micro',
  eventKind: 'resourceCreation',
  rarity: 'seasonal',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, persistentEffect: true },
  species: ['quercus_robur', 'apodemus_sylvaticus'],
  requiredWorldObjects: ['garden_tree'],
  // Acorns drop from late September; wood mice hoard them through autumn
  seasons: ['clear_autumn', 'dry_autumn', 'rain_night', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['clear_autumn', 'dry_autumn', 'rain_night', 'first_frost'],
  requiredHabitats: [],
  weight: 1,
  cooldownSeconds: 200,
  maxDurationSeconds: 26,
  repeatable: true,
  maxPlayerDistancePx: 360,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const oaks = ctx.world.habitats.allTrees.filter((t) => !t.isApple);
    // 1. A fallen acorn from earlier tonight still lies there: a mouse comes for it
    for (const tree of oaks) {
      if (!ctx.world.wasBonusPreyConsumed(acornFlag(ctx.night, tree.id, 'fell'))) continue;
      if (ctx.world.wasBonusPreyConsumed(acornFlag(ctx.night, tree.id, 'cached'))) continue;
      const acorn = acornSpot(ctx, tree);
      const d = dist(acorn, ctx.playerPosition);
      if (!force && (d < 60 || d > 320)) continue;
      const den = pickCover(ctx, acorn, 40, 200, ctx.playerPosition);
      if (!den) continue;
      return {
        eligible: true,
        failedReasons: [],
        binding: { anchor: acorn, actorIds: ['ambient_mouse'], worldObjectId: tree.id, meta: { treeId: tree.id, variant: 'retrieve', den } }
      };
    }
    // 2. Otherwise an acorn drops from an oak in view
    let best: { id: string; x: number; y: number; d: number } | null = null;
    for (const tree of oaks) {
      if (!force && ctx.world.wasBonusPreyConsumed(acornFlag(ctx.night, tree.id, 'fell'))) continue;
      const d = dist(tree, ctx.playerPosition);
      if (!force && (d < 80 || d > 380)) continue;
      if (!best || d < best.d) best = { id: tree.id, x: tree.x, y: tree.y, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Eiche in Sichtweite (oder ihre Eichel liegt schon)'] };
    const acorn = acornSpot(ctx, best);
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: acorn,
        actorIds: ['ambient_mouse'],
        worldObjectId: best.id,
        meta: { treeId: best.id, variant: 'fall', den: pickCover(ctx, acorn, 40, 200, ctx.playerPosition) }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const acornHome = { ...binding.anchor };
    const acorn: WorldPoint = { ...acornHome };
    const treeId = String(binding.meta?.treeId ?? binding.worldObjectId ?? 'oak');
    const den = (binding.meta?.den as WorldPoint | null | undefined) ?? null;
    // After a fall the mouse sometimes comes at once (it heard the thud); otherwise the acorn waits for a later visit
    const mouseNow = binding.meta?.variant === 'retrieve' || (den !== null && rng() < 0.4);
    let acornLift = binding.meta?.variant === 'retrieve' ? 0 : 70;
    let acornAlpha = 1;
    let carried = false;
    let mouse: WorldPoint = den ? { ...den } : { ...acornHome };
    let mouseFacing: Direction8 = computeLookAt(mouse, acornHome, 'e');
    let mouseAlpha = 0;
    let mouseClip = 'hop';
    let hops = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'fall' | 'lie' | 'mouse_in' | 'grab' | 'carry' | 'flee' | 'fade' =
      binding.meta?.variant === 'retrieve' ? 'mouse_in' : 'fall';
    let outcome: 'pending' | 'acorn_lies' | 'cached_by_mouse' | 'mouse_fled' = 'pending';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [];
      if (acornAlpha > 0) {
        visuals.push({ id: `${ownerId}_acorn`, kind: 'acorn', x: acorn.x, y: acorn.y, facing: 's', clip: 'acorn', liftPx: acornLift, alpha: acornAlpha });
      }
      if (mouseAlpha > 0) {
        visuals.push({ id: `${ownerId}_mouse`, kind: 'wood_mouse', x: mouse.x, y: mouse.y, facing: mouseFacing, clip: mouseClip, liftPx: 0, alpha: mouseAlpha });
      }
      const waypoints: MicroWaypointDebug[] = [
        { label: 'Eichel', x: acorn.x, y: acorn.y, kind: 'waypoint' },
        { label: 'Waldmaus', x: mouse.x, y: mouse.y, kind: 'actor' }
      ];
      if (den) waypoints.push({ label: 'Mausversteck', x: den.x, y: den.y, kind: 'shelter' });
      return tick(visuals, waypoints, sounds, [], done);
    };

    return {
      definitionId: 'ME-069',
      ownerId,
      actorIds: binding.actorIds,
      anchor: acornHome,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build(phase === 'fall' ? [sound(`${ownerId}_leaves`, 'leaf_rustle_distant', acornHome, 0.2, 180)] : []);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const pd = dist(ctx.playerPosition, mouse);

        if (phase === 'fall') {
          acornLift = Math.max(0, 70 - phaseTime * phaseTime * 140);
          if (acornLift <= 0) {
            sounds.push(neutral(`${ownerId}_thud`, 'apple_thud', acorn, 0.22, 200));
            ctx.world.markBonusPreyConsumed(acornFlag(ctx.night, treeId, 'fell'));
            setPhase('lie');
          }
        } else if (phase === 'lie') {
          // A little bounce, then it rests in the grass
          acornLift = phaseTime < 0.3 ? Math.sin((phaseTime / 0.3) * Math.PI) * 4 : 0;
          if (phaseTime >= 2.5) {
            if (mouseNow && den) {
              setPhase('mouse_in');
            } else {
              outcome = 'acorn_lies';
              return build(sounds, true);
            }
          }
        } else if (phase === 'mouse_in') {
          // Hops and freezes, hops and freezes: open ground is dangerous for a wood mouse
          mouseAlpha = Math.min(1, mouseAlpha + dt * 2);
          const cycle = phaseTime % 1.1;
          if (cycle < 0.6) {
            mouseClip = 'hop';
            mouseFacing = computeLookAt(mouse, acorn, mouseFacing);
            if (glide(mouse, { x: acorn.x + 6, y: acorn.y + 1 }, 46, dt)) setPhase('grab');
          } else {
            mouseClip = 'idle';
          }
          if (Math.floor(phaseTime / 1.1) > hops) {
            hops = Math.floor(phaseTime / 1.1);
            sounds.push(sound(`${ownerId}_rustle_${hops}`, 'leaf_rustle_distant', mouse, 0.12, 110));
          }
          if (phaseTime > 9) setPhase('grab');
        } else if (phase === 'grab') {
          mouseClip = 'eat';
          mouseFacing = computeLookAt(mouse, acorn, mouseFacing);
          if (phaseTime >= 1.2) {
            carried = true;
            setPhase('carry');
          }
        } else if (phase === 'carry') {
          const target = den ?? acornHome;
          mouseClip = 'hop';
          mouseFacing = computeLookAt(mouse, target, mouseFacing);
          const home = glide(mouse, target, 52, dt);
          acorn.x = mouse.x + (mouseFacing.includes('e') ? 5 : mouseFacing.includes('w') ? -5 : 0);
          acorn.y = mouse.y + 1;
          if (home || phaseTime > 8) {
            outcome = 'cached_by_mouse';
            ctx.world.markBonusPreyConsumed(acornFlag(ctx.night, treeId, 'cached'));
            setPhase('fade');
          }
        } else if (phase === 'flee') {
          const target = den ?? acornHome;
          mouseClip = 'hop';
          mouseFacing = computeLookAt(mouse, target, mouseFacing);
          if (glide(mouse, target, 90, dt) || phaseTime > 4) setPhase('fade');
        } else if (phase === 'fade') {
          mouseAlpha = Math.max(0, mouseAlpha - dt * 2.5);
          if (carried) acornAlpha = mouseAlpha;
          if (mouseAlpha <= 0) return build(sounds, true);
        }

        // A hedgehog rushing up makes it bolt: the acorn stays where it is (still there for later)
        if ((phase === 'mouse_in' || phase === 'grab') && pd < 55 && ctx.playerSpeedPxPerSec > 40) {
          outcome = 'mouse_fled';
          sounds.push(sound(`${ownerId}_squeak`, 'mouse_squeak', mouse, 0.3, 160));
          setPhase('flee');
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-045 – Igelmutter mit Jungen (die Jungen erkunden eigenständig, kein Gänsemarsch)
// =============================================================================================

const ME_045_HEDGEHOG_FAMILY: MicroEventDefinition = {
  id: 'ME-045',
  title: 'Igelmutter mit Jungen',
  category: 'micro',
  eventKind: 'socialBehavior',
  rarity: 'very_rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['erinaceus_europaeus'],
  requiredWorldObjects: ['hedge'],
  // Most litters leave the nest in August/September; late litters still forage in early autumn
  seasons: ['late_summer', 'clear_autumn'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn'],
  requiredHabitats: [],
  weight: 0.8,
  cooldownSeconds: 600,
  maxDurationSeconds: 32,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const nest = pickCover(ctx, ctx.playerPosition, force ? 70 : 110, force ? 600 : 260);
    if (!nest) return { eligible: false, failedReasons: ['Keine Deckung für ein Igelnest in Sichtweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: nest, actorIds: ['npc_hedgehog', 'npc_hoglets'], meta: { nest } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const nest = (binding.meta?.nest as WorldPoint | undefined) ?? binding.anchor;
    // Mother forages in a loose loop in front of the nest
    const loop: WorldPoint[] = [0, 1, 2].map((i) => {
      const a = rng() * Math.PI * 2 + i * 2.1;
      return { x: nest.x + Math.cos(a) * (36 + rng() * 26), y: nest.y + 18 + Math.abs(Math.sin(a)) * 34 };
    });
    let mother: WorldPoint = { ...nest };
    let motherFacing: Direction8 = 's';
    let motherClip = 'walk';
    let loopIdx = 0;
    let alpha = 0;
    // Each young one runs its own little programme: target, speed, pauses
    const young = [0, 1, 2].map((i) => ({
      pos: { x: nest.x + (i - 1) * 6, y: nest.y + 2 },
      target: { ...nest },
      facing: 's' as Direction8,
      clip: 'walk',
      pause: 0.4 + i * 0.5,
      speed: 18 + rng() * 10,
      curiosity: rng()
    }));
    let elapsed = 0;
    let phaseTime = 0;
    let snorted = false;
    let sniffedPlayer = false;
    let phase: 'emerge' | 'forage' | 'alarm' | 'home' = 'emerge';
    let outcome: 'pending' | 'returned_to_nest' | 'curled_from_player' | 'hoglet_sniffed_player' = 'pending';
    const motherWalk = walker(20, 7);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_mother`, kind: 'hedgehog_npc', x: mother.x, y: mother.y, facing: motherFacing, clip: motherClip, liftPx: 0, alpha, scale: 1.25, extra: { tint: NPC_ADULT_TINT } }
      ];
      young.forEach((y, i) => {
        visuals.push({ id: `${ownerId}_young_${i}`, kind: 'hedgehog_npc', x: y.pos.x, y: y.pos.y, facing: y.facing, clip: y.clip, liftPx: 0, alpha, scale: 0.62, extra: { tint: HOGLET_TINT } });
      });
      return tick(
        visuals,
        [
          { label: 'Igelmutter', x: mother.x, y: mother.y, kind: 'actor' },
          { label: 'Igelnest', x: nest.x, y: nest.y, kind: 'shelter' },
          ...young.map((y, i) => ({ label: `Jungigel ${i + 1}`, x: y.pos.x, y: y.pos.y, kind: 'actor' as const }))
        ],
        sounds,
        [],
        done
      );
    };

    const stepYoung = (dt: number, ctx: MicroEventEvalContext, homeward: boolean): void => {
      for (const y of young) {
        if (phase === 'alarm') {
          y.clip = 'curl';
          continue;
        }
        if (homeward) {
          y.clip = 'walk';
          y.facing = computeLookAt(y.pos, nest, y.facing);
          glide(y.pos, nest, y.speed * 1.2, dt);
          continue;
        }
        if (y.pause > 0) {
          y.pause -= dt;
          y.clip = 'sniff';
          continue;
        }
        y.clip = 'walk';
        y.facing = computeLookAt(y.pos, y.target, y.facing);
        if (glide(y.pos, y.target, y.speed, dt)) {
          // New target: mostly near mother, the curious one sometimes toward the stranger
          const towardPlayer = y.curiosity > 0.6 && dist(ctx.playerPosition, mother) < 140 && rng() < 0.5;
          const base = towardPlayer ? ctx.playerPosition : mother;
          const r = towardPlayer ? 16 : 18 + rng() * 34;
          const a = rng() * Math.PI * 2;
          y.target = { x: base.x + Math.cos(a) * r, y: base.y + Math.sin(a) * r * 0.6 };
          y.pause = 0.6 + rng() * 1.4;
        }
      }
    };

    return {
      definitionId: 'ME-045',
      ownerId,
      actorIds: binding.actorIds,
      anchor: nest,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_rustle`, 'hedge_rustle', nest, 0.3, 200)]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const pd = dist(ctx.playerPosition, mother);
        const nearestYoung = Math.min(...young.map((y) => dist(ctx.playerPosition, y.pos)));

        if ((phase === 'emerge' || phase === 'forage') && Math.min(pd, nearestYoung) < 70 && ctx.playerSpeedPxPerSec > 60) {
          outcome = 'curled_from_player';
          setPhase('alarm');
        }
        if (phase === 'forage' && !sniffedPlayer && nearestYoung < 22 && ctx.playerSpeedPxPerSec < 20) {
          // A young one bumps into the quiet player and sniffs at it
          sniffedPlayer = true;
          outcome = 'hoglet_sniffed_player';
          sounds.push({ ...sound(`${ownerId}_sniff`, 'hedgehog_snort', ctx.playerPosition, 0.12, 90, 'neutral') });
        }

        if (phase === 'emerge') {
          alpha = Math.min(1, alpha + dt * 1.5);
          if (alpha >= 1) setPhase('forage');
          stepYoung(dt, ctx, false);
        } else if (phase === 'forage') {
          const target = loop[loopIdx % loop.length]!;
          const step = motherWalk(mother, motherFacing, target, dt, ctx);
          mother = step.pos;
          motherFacing = step.facing;
          motherClip = step.arrived ? 'sniff' : 'walk';
          if (step.arrived && phaseTime > (loopIdx + 1) * 4) loopIdx += 1;
          stepYoung(dt, ctx, false);
          if (phaseTime >= 16) {
            if (outcome === 'pending') outcome = 'returned_to_nest';
            setPhase('home');
          }
        } else if (phase === 'alarm') {
          motherClip = 'curl';
          if (!snorted) {
            snorted = true;
            sounds.push(sound(`${ownerId}_snort`, 'hedgehog_snort', mother, 0.45, 220));
          }
          stepYoung(dt, ctx, false);
          if (phaseTime >= 3) setPhase('home');
        } else if (phase === 'home') {
          motherClip = 'walk';
          const step = motherWalk(mother, motherFacing, nest, dt, ctx, 26);
          mother = step.pos;
          motherFacing = step.facing;
          stepYoung(dt, ctx, true);
          const allHome = dist(mother, nest) < 8 && young.every((y) => dist(y.pos, nest) < 6);
          if (allHome || phaseTime > 8) alpha = Math.max(0, alpha - dt * 2);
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
// ME-044 – Nestbau (ein Igel trägt trockenes Laub in sein Nest; Kette E)
// =============================================================================================

const ME_044_NEST_BUILDING: MicroEventDefinition = {
  id: 'ME-044',
  title: 'Nestbau mit Laub',
  category: 'micro',
  eventKind: 'resourceTransport',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, persistentEffect: true },
  species: ['erinaceus_europaeus'],
  requiredWorldObjects: ['leaf_litter'],
  // Dry leaves only: nests are built from them before winter
  seasons: ['clear_autumn', 'dry_autumn', 'first_frost'],
  timePhases: ['NIGHT'],
  weatherKinds: ['clear_autumn', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['leafLitter'],
  weight: 0.9,
  cooldownSeconds: 480,
  maxDurationSeconds: 40,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: { litter: WorldPoint; nest: WorldPoint; d: number; pickup?: string } | null = null;
    for (const litter of ctx.world.habitats.branchLandings) {
      const d = dist(litter, ctx.playerPosition);
      if (d > 300 || (!force && d < 70)) continue;
      const flag = leafFlag(ctx.night, litter);
      const pickup = flag + '_taken';
      if (!ctx.world.wasBonusPreyConsumed(flag) || ctx.world.wasBonusPreyConsumed(pickup)) continue;
      const nest = pickCover(ctx, litter, 50, 155, ctx.playerPosition);
      if (nest && (!best || d < best.d)) best = { litter, nest, d, pickup };
    }
    for (const z of ctx.world.habitats.leafZones) {
      if (best?.pickup) break;
      const litter = { x: z.x + z.width / 2, y: z.y + z.height / 2 };
      const d = dist(litter, ctx.playerPosition);
      if (!force && (d < 70 || d > 300)) continue;
      if (force && d > 900) continue;
      const nest = pickCover(ctx, litter, 50, 200, ctx.playerPosition);
      if (!nest) continue;
      if (!best || d < best.d) best = { litter, nest, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Laubstreu mit Neststandort in Sichtweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: best.nest, actorIds: ['npc_hedgehog'], targetPoint: best.litter, meta: { nest: best.nest, litter: best.litter, pickup: best.pickup } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const nest = (binding.meta?.nest as WorldPoint | undefined) ?? binding.anchor;
    const litter = (binding.meta?.litter as WorldPoint | undefined) ?? binding.targetPoint ?? binding.anchor;
    const trips = 2;
    let trip = 0;
    let pos: WorldPoint = { ...nest };
    let facing: Direction8 = computeLookAt(nest, litter, 's');
    let alpha = 0;
    let carrying = 0;
    let dropped: Array<{ x: number; y: number; v: number }> = [];
    let gatherAt: WorldPoint = { ...litter };
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'emerge' | 'to_litter' | 'gather' | 'to_nest' | 'stuff' | 'curled' | 'vanish' = 'emerge';
    let outcome: 'pending' | 'nest_padded' | 'dropped_leaves' = 'pending';
    const walk = walker(24, 7);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };
    const pickGatherSpot = (): void => {
      gatherAt = { x: litter.x + (rng() - 0.5) * 30, y: litter.y + (rng() - 0.5) * 16 };
    };
    let pickup = binding.meta?.pickup as string | undefined;
    if (!pickup) pickGatherSpot();

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const clip = phase === 'curled' ? 'curl' : phase === 'gather' || phase === 'stuff' ? 'sniff' : 'walk';
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_npc`, kind: 'hedgehog_npc', x: pos.x, y: pos.y, facing, clip, liftPx: 0, alpha, extra: { tint: NPC_ADULT_TINT } }
      ];
      if (carrying > 0 && phase !== 'curled') {
        // No carry clip yet: a bundle of dry leaves held in the mouth, drawn just ahead of the snout
        const ahead = facing.includes('e') ? 17 : facing.includes('w') ? -17 : 0;
        const dy = facing.startsWith('s') ? 6 : facing.startsWith('n') ? -9 : 0;
        visuals.push({ id: `${ownerId}_bundle`, kind: 'leaf_bundle', x: pos.x + ahead, y: pos.y + dy, facing, clip: 'carry', liftPx: 4, alpha, extra: { count: carrying } });
      }
      dropped.forEach((l, i) => {
        visuals.push({ id: `${ownerId}_drop_${i}`, kind: 'autumn_leaf', x: l.x, y: l.y, facing: 's', clip: 'leaf', liftPx: 0, alpha: alpha, extra: { tintVariant: l.v } });
      });
      return tick(
        visuals,
        [
          { label: 'Nestbauer', x: pos.x, y: pos.y, kind: 'actor' },
          { label: 'Laubstreu', x: litter.x, y: litter.y, kind: 'waypoint' },
          { label: 'Neststandort', x: nest.x, y: nest.y, kind: 'shelter' }
        ],
        sounds,
        [],
        done
      );
    };

    return {
      definitionId: 'ME-044',
      ownerId,
      actorIds: binding.actorIds,
      anchor: nest,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_rustle`, 'hedge_rustle', nest, 0.25, 180)]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        let changed = false;
        // Startled while carrying: it drops the bundle and rolls up
        if ((phase === 'to_litter' || phase === 'gather' || phase === 'to_nest') && dist(ctx.playerPosition, pos) < 55 && ctx.playerSpeedPxPerSec > 60) {
          if (carrying > 0) {
            dropped = Array.from({ length: carrying }, (_, i) => ({ x: pos.x + (i - 1) * 5, y: pos.y + 4 + (i % 2) * 3, v: i % 3 }));
            carrying = 0;
          }
          outcome = 'dropped_leaves';
          sounds.push(sound(`${ownerId}_snort`, 'hedgehog_snort', pos, 0.4, 200));
          setPhase('curled');
        }

        if (phase === 'emerge') {
          alpha = Math.min(1, alpha + dt * 1.5);
          if (alpha >= 1) setPhase('to_litter');
        } else if (phase === 'to_litter' || phase === 'to_nest') {
          const target = phase === 'to_litter' ? gatherAt : nest;
          const step = walk(pos, facing, target, dt, ctx);
          pos = step.pos;
          facing = step.facing;
          if (phaseTime > 12 && !step.arrived && pickup) setPhase('vanish');
          else if (step.arrived || phaseTime > 12) setPhase(phase === 'to_litter' ? 'gather' : 'stuff');
        } else if (phase === 'gather') {
          // Rakes leaves together with the snout and takes a mouthful
          if (phaseTime >= (carrying + 1) * 0.7 && carrying < 3) {
            if (pickup) {
              ctx.world.markBonusPreyConsumed(pickup);
              pickup = undefined;
              changed = true;
            }
            carrying += 1;
            sounds.push(sound(`${ownerId}_leaf_${trip}_${carrying}`, 'leaf_rustle_distant', pos, 0.2, 140));
          }
          if (phaseTime >= 2.4) setPhase('to_nest');
        } else if (phase === 'stuff') {
          if (phaseTime >= 0.4 && carrying > 0) {
            carrying = 0;
            sounds.push(sound(`${ownerId}_stuff_${trip}`, 'hedge_rustle', nest, 0.22, 160));
          }
          if (phaseTime >= 1.4) {
            trip += 1;
            if (trip >= trips) {
              outcome = 'nest_padded';
              // The nest in this cover now has bedding (kept in the save for later winter chains)
              ctx.world.markBonusPreyConsumed(`me044_nest_${Math.round(nest.x)}_${Math.round(nest.y)}`);
              changed = true;
              setPhase('vanish');
            } else {
              pickGatherSpot();
              setPhase('to_litter');
            }
          }
        } else if (phase === 'curled') {
          if (phaseTime >= 3) setPhase('vanish');
        } else if (phase === 'vanish') {
          const step = walk(pos, facing, nest, dt, ctx, 30);
          pos = step.pos;
          facing = step.facing;
          if (step.arrived || phaseTime > 6) alpha = Math.max(0, alpha - dt * 2);
          if (alpha <= 0) return build(sounds, true);
        }
        return { ...build(sounds), worldChanged: changed };
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_I_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_057_EVENING_WATERING,
  ME_069_ACORN_AND_MOUSE,
  ME_045_HEDGEHOG_FAMILY,
  ME_044_NEST_BUILDING
];
