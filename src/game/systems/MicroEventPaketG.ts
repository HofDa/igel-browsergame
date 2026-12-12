import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt, stepMicroMoveTo } from './MicroEventActions';
import { dist, emptyTick, glide, sound, tick } from './MicroEventPaketD';
import { pickCover, walker } from './MicroEventPaketE';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroEventDefinition,
  MicroEventEvalContext,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroScentEmission,
  MicroSoundEvent,
  MicroWaypointDebug
} from './WildlifeMicroEvents';

/**
 * Paket G: hunting mammals (fox, cat, marten), the dog chasing the cat, weather moments that tie into
 * the night's weather (first drops, thunderstorm, dew, dandelion seed in the wind) and the people in
 * the house, who are only heard and seen through what they change: a lamp, a refilled water bowl.
 */

const SUBURB_CORE = new Set(['area_g_suburb_front', 'area_h_suburb_yard', 'area_i_suburb_shelter']);

/** A one-per-night world flag that rides on the bridge's persistent id set (saved with the game). */
function nightFlag(ctx: MicroEventEvalContext, key: string): string {
  return `${key}_n${ctx.night}`;
}

function withWorldChange(out: MicroEventTickOutput): MicroEventTickOutput {
  return { ...out, worldChanged: true };
}

function environmental(s: MicroSoundEvent): MicroSoundEvent {
  return { ...s, soundClass: 'environmental' };
}

// =============================================================================================
// ME-030 – Fuchssprung (Rotfuchs ortet eine Maus im hohen Gras und springt sie an)
// =============================================================================================

const ME_030_FOX_POUNCE: MicroEventDefinition = {
  id: 'ME-030',
  title: 'Fuchssprung',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['vulpes_vulpes', 'apodemus_sylvaticus'],
  requiredWorldObjects: ['tall_grass'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['tallGrass'],
  weight: 0.9,
  cooldownSeconds: 360,
  maxDurationSeconds: 26,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['story_event_started', 'real_fox_nearby'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    if (ctx.world.isStoryEventRunning()) failedReasons.push('Story-Event aktiv');
    if (!force && SUBURB_CORE.has(ctx.playerZone)) failedReasons.push('Vorstadt-Kern ohne Fuchsrevier');
    let patch: { id: string; x: number; y: number; d: number } | null = null;
    for (const p of ctx.world.habitats.wildflowerPatches) {
      const d = dist(p, ctx.playerPosition);
      if (!force && (d < 130 || d > 320)) continue;
      if (!patch || d < patch.d) patch = { ...p, d };
    }
    if (!patch) return { eligible: false, failedReasons: [...failedReasons, 'Kein hohes Gras mit Mäusen in Sichtweite'] };
    // The territory has one fox. If the hunting fox of the zone is about, the scene would show two
    const realFox = ctx.world.getRealFoxPosition?.() ?? null;
    if (realFox && dist(realFox, patch) < (force ? 260 : 650)) failedReasons.push('Revierfuchs ist in der Nähe');
    if (ctx.world.isFoxAlertNearby(patch, 700)) failedReasons.push('Revierfuchs jagt gerade');
    const entry = pickCover(ctx, patch, 120, 320, ctx.playerPosition);
    if (!entry) failedReasons.push('Keine Deckung, aus der der Fuchs kommen könnte');
    if (failedReasons.length > 0 || !entry) return { eligible: false, failedReasons };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: { x: patch.x, y: patch.y }, actorIds: ['ambient_fox', 'ambient_mouse'], meta: { entry } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const mouseAt = binding.anchor;
    const entry = (binding.meta?.entry as WorldPoint | undefined) ?? mouseAt;
    const toEntry = Math.max(1, dist(mouseAt, entry));
    const listenAt = { x: mouseAt.x + ((entry.x - mouseAt.x) / toEntry) * 40, y: mouseAt.y + ((entry.y - mouseAt.y) / toEntry) * 40 };
    const jumpFrom = { x: mouseAt.x + ((entry.x - mouseAt.x) / toEntry) * 22, y: mouseAt.y + ((entry.y - mouseAt.y) / toEntry) * 22 };
    let fox: WorldPoint = { ...entry };
    let foxFacing: Direction8 = computeLookAt(entry, mouseAt, 'e');
    let foxLift = 0;
    let foxAlpha = 0;
    const mouse = { ...mouseAt };
    let mouseAlpha = 0;
    let mouseTarget: WorldPoint = { ...mouseAt };
    let elapsed = 0;
    let phaseTime = 0;
    let outcome: 'pending' | 'caught_mouse' | 'mouse_escaped' | 'mouse_warned_by_hedgehog' | 'noticed_hedgehog' = 'pending';
    let phase: 'enter' | 'listen' | 'creep' | 'pounce' | 'land' | 'alert' | 'leave' = 'enter';
    const walk = walker(34, 12);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const clip = (): string => {
      switch (phase) {
        case 'listen':
          return 'fox_listen';
        case 'creep':
          return 'fox_approach';
        case 'pounce':
          return 'fox_attack';
        case 'land':
          return outcome === 'caught_mouse' ? 'fox_sniff' : 'fox_idle';
        case 'alert':
          return 'fox_alert';
        case 'leave':
          return outcome === 'noticed_hedgehog' || outcome === 'mouse_warned_by_hedgehog' ? 'fox_run' : 'fox_walk';
        default:
          return 'fox_walk';
      }
    };

    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [{ id: `${ownerId}_fox`, kind: 'fox', x: fox.x, y: fox.y, facing: foxFacing, clip: clip(), liftPx: foxLift, alpha: foxAlpha }];
      // The mouse is under the grass: the fox hears it, the player sees it only when it bolts
      if (mouseAlpha > 0) {
        visuals.push({ id: `${ownerId}_mouse`, kind: 'wood_mouse', x: mouse.x, y: mouse.y, facing: computeLookAt(mouseAt, mouseTarget, 's'), clip: 'hop', liftPx: 0, alpha: mouseAlpha });
      }
      return tick(
        visuals,
        [
          { label: 'Fuchs', x: fox.x, y: fox.y, kind: 'actor' },
          { label: 'Maus im Gras', x: mouseAt.x, y: mouseAt.y, kind: 'waypoint' },
          { label: 'Fuchs-Deckung', x: entry.x, y: entry.y, kind: 'shelter' }
        ],
        sounds,
        scents,
        done
      );
    };

    const mouseBolts = (ctx: MicroEventEvalContext): void => {
      mouseTarget = pickCover(ctx, mouseAt, 40, 200, fox) ?? { x: mouseAt.x - 80, y: mouseAt.y + 30 };
      mouseAlpha = 1;
    };

    return {
      definitionId: 'ME-030',
      ownerId,
      actorIds: binding.actorIds,
      anchor: mouseAt,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build(
          [sound(`${ownerId}_enter`, 'hedge_rustle', entry, 0.45, 260, 'potential_threat')],
          [{ id: `${ownerId}_scent`, sourceId: `${ownerId}_fox`, label: 'Rotfuchs', species: 'fox', x: entry.x, y: entry.y, radius: 230, strength: 0.8, ttlSeconds: 20 }]
        );
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const pd = dist(ctx.playerPosition, fox);

        if (mouseAlpha > 0) {
          if (glide(mouse, mouseTarget, 95, dt)) mouseAlpha = Math.max(0, mouseAlpha - dt * 4);
        }

        // Hunting, not hunting hedgehogs: an exposed hedgehog close by makes it break off and go
        if ((phase === 'enter' || phase === 'listen' || phase === 'creep') && pd < 75 && !ctx.playerInCover) {
          outcome = 'noticed_hedgehog';
          foxFacing = computeLookAt(fox, ctx.playerPosition, foxFacing);
          setPhase('alert');
          return build(sounds);
        }
        // A hedgehog bustling through the grass warns the mouse before the leap
        if ((phase === 'listen' || phase === 'creep') && dist(ctx.playerPosition, mouseAt) < 110 && ctx.playerSpeedPxPerSec > 66) {
          outcome = 'mouse_warned_by_hedgehog';
          sounds.push(sound(`${ownerId}_squeak`, 'mouse_squeak', mouseAt, 0.3, 150));
          mouseBolts(ctx);
          setPhase('alert');
          return build(sounds);
        }

        if (phase === 'enter') {
          foxAlpha = Math.min(1, foxAlpha + dt * 1.4);
          const step = walk(fox, foxFacing, listenAt, dt, ctx);
          fox = step.pos;
          foxFacing = step.facing;
          if (step.arrived || phaseTime > 8) setPhase('listen');
        } else if (phase === 'listen') {
          // Stock-still, ears forward: the fox pinpoints the mouse by its rustling
          foxFacing = computeLookAt(fox, mouseAt, foxFacing);
          if (phaseTime >= 1.8) setPhase('creep');
        } else if (phase === 'creep') {
          if (glide(fox, jumpFrom, 14, dt) || phaseTime > 1.8) setPhase('pounce');
        } else if (phase === 'pounce') {
          // High arching leap, landing front paws first on the spot
          const k = Math.min(1, phaseTime / 0.65);
          fox = { x: jumpFrom.x + (mouseAt.x - jumpFrom.x) * k, y: jumpFrom.y + (mouseAt.y - jumpFrom.y) * k };
          foxLift = Math.sin(Math.PI * k) * 22;
          if (k >= 1) {
            foxLift = 0;
            sounds.push(sound(`${ownerId}_land`, 'fox_pounce', mouseAt, 0.55, 240));
            if (rng() < 0.35) {
              outcome = 'caught_mouse';
            } else {
              outcome = 'mouse_escaped';
              sounds.push(sound(`${ownerId}_squeak`, 'mouse_squeak', mouseAt, 0.35, 160));
              mouseBolts(ctx);
            }
            setPhase('land');
          }
        } else if (phase === 'land') {
          if (phaseTime >= (outcome === 'caught_mouse' ? 2.2 : 1.2)) setPhase('leave');
        } else if (phase === 'alert') {
          if (phaseTime >= 1.1) setPhase('leave');
        } else {
          const fast = outcome === 'noticed_hedgehog' || outcome === 'mouse_warned_by_hedgehog';
          const step = walk(fox, foxFacing, entry, dt, ctx, fast ? 70 : 36);
          fox = step.pos;
          foxFacing = step.facing;
          if (step.arrived || phaseTime > 6) foxAlpha = Math.max(0, foxAlpha - dt * 1.6);
          if (foxAlpha <= 0 && mouseAlpha <= 0) return build(sounds, [], true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-036 – Erschrockene Katze (Hofhund wacht auf und jagt eine Katze über die Mauer)
// =============================================================================================

const ME_036_DOG_CHASES_CAT: MicroEventDefinition = {
  id: 'ME-036',
  title: 'Erschrockene Katze',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['canis_familiaris', 'felis_catus'],
  requiredWorldObjects: ['doghouse', 'stone_wall'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['dog_yard'],
  weight: 0.9,
  cooldownSeconds: 300,
  maxDurationSeconds: 22,
  repeatable: true,
  maxPlayerDistancePx: 420,
  abortConditions: ['story_event_started', 'dog_preempted'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const dog = ctx.world.dog;
    if (!dog) return { eligible: false, failedReasons: ['Kein Hofhund vorhanden'] };
    const failedReasons: string[] = [];
    if (ctx.world.isStoryEventRunning() || dog.isUnderStoryOverride()) failedReasons.push('Hund durch Story-Event belegt');
    if (!force && dog.getState() !== 'sleeping') failedReasons.push(`Hund ruht nicht (${dog.getState()})`);
    const home = dog.getHomePosition();
    let escape: { id: string; start: WorldPoint; top: WorldPoint; exit: WorldPoint; heightPx: number; d: number } | null = null;
    for (const s of ctx.world.habitats.climbStructures) {
      const d = dist(s.start, home);
      if (d < 90 || d > 560) continue;
      if (!escape || d < escape.d) escape = { ...s, d };
    }
    const catFrom = pickCover(ctx, home, 110, 280);
    if (!catFrom) failedReasons.push('Keine Hecke, aus der die Katze kommen könnte');
    if (failedReasons.length > 0 || !catFrom) return { eligible: false, failedReasons };
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: home,
        actorIds: [dog.id, 'ambient_cat'],
        worldObjectId: dog.id,
        meta: { catFrom, escape }
      }
    };
  },

  createInstance(binding, _rng, ownerId): MicroEventInstance {
    const home = binding.anchor;
    const catFrom = binding.meta?.catFrom as WorldPoint;
    const escape = binding.meta?.escape as { start: WorldPoint; top: WorldPoint; exit: WorldPoint; heightPx: number } | null;
    const prowlTo = { x: home.x + (catFrom.x - home.x) * 0.45, y: home.y + (catFrom.y - home.y) * 0.45 + 10 };
    let cat: WorldPoint = { ...catFrom };
    let catFacing: Direction8 = computeLookAt(catFrom, prowlTo, 'e');
    let catLift = 0;
    let catAlpha = 0;
    let catTarget: WorldPoint = escape ? escape.start : catFrom;
    let dogPos: WorldPoint = { ...home };
    let dogFacing: Direction8 = 'w';
    let dogClaimed = false;
    let dogStuck = 0;
    let barks = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let outcome: 'pending' | 'cat_escaped_over_wall' | 'cat_slipped_into_hedge' | 'dog_switched_to_hedgehog' = 'pending';
    let phase: 'prowl' | 'dog_wakes' | 'chase' | 'climb' | 'bark_up' | 'done' = 'prowl';
    const catWalk = walker(26, 8);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const releaseDog = (ctx: MicroEventEvalContext): void => {
      if (dogClaimed) ctx.world.dog?.endStoryOverride(ownerId);
      dogClaimed = false;
    };

    const catClip = (): string =>
      phase === 'prowl' ? 'walk' : phase === 'dog_wakes' ? 'idle' : phase === 'climb' ? 'jump' : 'run';

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const waypoints: MicroWaypointDebug[] = [
        { label: 'Katze', x: cat.x, y: cat.y, kind: 'actor' },
        { label: 'Katzen-Fluchtziel', x: catTarget.x, y: catTarget.y, kind: 'waypoint' }
      ];
      return tick(
        catAlpha > 0 ? [{ id: `${ownerId}_cat`, kind: 'cat', x: cat.x, y: cat.y, facing: catFacing, clip: catClip(), liftPx: catLift, alpha: catAlpha }] : [],
        waypoints,
        sounds,
        [],
        done
      );
    };

    const bark = (sounds: MicroSoundEvent[], kind: 'dog_single_bark' | 'dog_chase_bark'): void => {
      barks += 1;
      sounds.push({ ...sound(`${ownerId}_bark_${barks}`, kind, dogPos, 0.75, 460, 'potential_threat'), hearingKind: 'dog_bark', variant: barks });
    };

    return {
      definitionId: 'ME-036',
      ownerId,
      actorIds: binding.actorIds,
      anchor: home,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        const dog = ctx.world.dog;
        if (!dog || !dog.beginStoryOverride(ownerId)) return emptyTick(false, true);
        dogClaimed = true;
        dogPos = dog.getPosition();
        dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: dogFacing, anim: 'rest', barking: false }, 0);
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        const dog = ctx.world.dog;
        if (!dog || ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        // Lost the dog to a higher priority (story event, acute threat): end cleanly
        if (!dogClaimed && phase !== 'done') return emptyTick(false, true);

        // The dog never stops being a danger: an exposed hedgehog nearby takes over its attention
        if ((phase === 'dog_wakes' || phase === 'chase' || phase === 'bark_up') && dist(ctx.playerPosition, dogPos) < 70 && !ctx.playerInCover) {
          outcome = 'dog_switched_to_hedgehog';
          releaseDog(ctx);
          dog.forceDetectPlayer(ctx.playerPosition.x, ctx.playerPosition.y);
          catTarget = pickCover(ctx, cat, 60, 300, dogPos) ?? catFrom;
          setPhase('done');
        }

        if (phase === 'prowl') {
          catAlpha = Math.min(1, catAlpha + dt * 1.5);
          const step = catWalk(cat, catFacing, prowlTo, dt, ctx);
          cat = step.pos;
          catFacing = step.facing;
          dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: dogFacing, anim: 'rest', barking: false }, dt);
          if (step.arrived || phaseTime > 5) {
            dogFacing = computeLookAt(dogPos, cat, dogFacing);
            setPhase('dog_wakes');
          }
        } else if (phase === 'dog_wakes') {
          catFacing = computeLookAt(cat, dogPos, catFacing);
          dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: dogFacing, anim: 'wake', barking: false }, dt);
          if (phaseTime >= 0.9) {
            bark(sounds, 'dog_single_bark');
            sounds.push({ ...sound(`${ownerId}_hiss`, 'cat_hiss_distant', cat, 0.5, 260), variant: 1 });
            if (!escape) catTarget = pickCover(ctx, cat, 60, 300, dogPos) ?? catFrom;
            setPhase('chase');
          }
        } else if (phase === 'chase') {
          // Cat bolts for the wall; the dog charges after it, barking, but only for a few bounds
          const catStep = catWalk(cat, catFacing, catTarget, dt, ctx, 118);
          cat = catStep.pos;
          catFacing = catStep.facing;
          if (phaseTime < 2.4) {
            const mv = stepMicroMoveTo(dogPos, cat, 92, dt, dogFacing, ctx.world.solidColliders, { arrivalRadius: 26, stuckSeconds: dogStuck });
            dogPos = { x: mv.x, y: mv.y };
            dogFacing = mv.facing;
            dogStuck = mv.movedDist < 0.2 ? dogStuck + dt : 0;
            dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: dogFacing, anim: 'trot', barking: true }, dt);
          } else {
            dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: computeLookAt(dogPos, cat, dogFacing), anim: 'bark', barking: true }, dt);
          }
          if (barks < 4 && phaseTime >= barks * 0.6) bark(sounds, 'dog_chase_bark');
          if (catStep.arrived || phaseTime > 6) {
            if (escape) {
              outcome = 'cat_escaped_over_wall';
              setPhase('climb');
            } else {
              outcome = 'cat_slipped_into_hedge';
              setPhase('bark_up');
            }
          }
        } else if (phase === 'climb' && escape) {
          // One leap to the top of the wall, a look back, then down the other side
          const k = Math.min(1, phaseTime / 0.6);
          cat = { x: escape.start.x + (escape.top.x - escape.start.x) * k, y: escape.start.y + (escape.top.y - escape.start.y) * k };
          catLift = escape.heightPx * k;
          catFacing = phaseTime < 1.4 ? computeLookAt(cat, dogPos, catFacing) : computeLookAt(escape.top, escape.exit, catFacing);
          dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: computeLookAt(dogPos, cat, dogFacing), anim: 'bark', barking: true }, dt);
          if (phaseTime >= 1.8) {
            catAlpha = Math.max(0, catAlpha - dt * 2.5);
            cat = { x: cat.x + (escape.exit.x - cat.x) * Math.min(1, dt * 3), y: cat.y + (escape.exit.y - cat.y) * Math.min(1, dt * 3) };
          }
          if (catAlpha <= 0) setPhase('bark_up');
        } else if (phase === 'bark_up') {
          catAlpha = Math.max(0, catAlpha - dt * 2);
          dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: dogFacing, anim: 'bark', barking: phaseTime < 1.2 }, dt);
          if (phaseTime >= 1.6) {
            // Back to its own AI, which trots it home to the doghouse
            releaseDog(ctx);
            return build(sounds, true);
          }
        } else {
          const step = catWalk(cat, catFacing, catTarget, dt, ctx, 120);
          cat = step.pos;
          catFacing = step.facing;
          if (step.arrived || phaseTime > 3) catAlpha = Math.max(0, catAlpha - dt * 2.5);
          if (catAlpha <= 0) return build(sounds, true);
        }
        return build(sounds);
      },
      abort(_reason, ctx) {
        releaseDog(ctx);
      },
      cleanup(ctx) {
        releaseDog(ctx);
      }
    };
  }
};

// =============================================================================================
// ME-067 – Zwei Jäger, eine Maus (Hauskatze und Steinmarder an derselben Hecke)
// =============================================================================================

const ME_067_TWO_HUNTERS: MicroEventDefinition = {
  id: 'ME-067',
  title: 'Zwei Jäger, eine Maus',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'very_rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['felis_catus', 'martes_foina', 'apodemus_sylvaticus'],
  requiredWorldObjects: ['hedge'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['hedge'],
  weight: 0.8,
  cooldownSeconds: 600,
  maxDurationSeconds: 28,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const dogHome = ctx.world.dog?.getHomePosition() ?? null;
    let best: { from: WorldPoint; to: WorldPoint; d: number } | null = null;
    for (const c of ctx.world.habitats.hedgeCrossings) {
      if (dogHome && dist(c.from, dogHome) < 400) continue;
      const d = dist(c.from, ctx.playerPosition);
      if (!force && (d < 140 || d > 320)) continue;
      if (!best || d < best.d) best = { from: c.from, to: c.to, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Hecke mit Mäusewechsel in Sichtweite'] };
    const mouse = { x: best.from.x + (best.to.x - best.from.x) * 0.3, y: best.from.y + (best.to.y - best.from.y) * 0.3 + 12 };
    // Two separate approaches: the cat from the side away from the hedgehog, the marten from the other one
    const catFrom = pickCover(ctx, mouse, 70, 280, ctx.playerPosition);
    let martenFrom: WorldPoint | null = null;
    if (catFrom) {
      for (const c of ctx.world.habitats.microShelters) {
        const d = dist(c, mouse);
        if (d < 70 || d > 300 || dist(c, catFrom) < 80) continue;
        if (!martenFrom || dist(c, catFrom) > dist(martenFrom, catFrom)) martenFrom = { x: c.x, y: c.y };
      }
    }
    if (!catFrom || !martenFrom) {
      return { eligible: false, failedReasons: ['Keine zwei getrennten Anschleichwege'] };
    }
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: mouse,
        actorIds: ['ambient_mouse', 'ambient_cat', 'marten_wild'],
        meta: { catFrom, martenFrom, hideout: best.from }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const mouseAt = binding.anchor;
    const catFrom = binding.meta?.catFrom as WorldPoint;
    const martenFrom = binding.meta?.martenFrom as WorldPoint;
    const hideout = (binding.meta?.hideout as WorldPoint | undefined) ?? mouseAt;
    type Hunter = { pos: WorldPoint; facing: Direction8; alpha: number; lift: number; clip: string; home: WorldPoint; yielded: boolean };
    const cat: Hunter = { pos: { ...catFrom }, facing: computeLookAt(catFrom, mouseAt, 'e'), alpha: 0, lift: 0, clip: 'stalk', home: catFrom, yielded: false };
    const marten: Hunter = { pos: { ...martenFrom }, facing: computeLookAt(martenFrom, mouseAt, 'w'), alpha: 0, lift: 0, clip: 'walk', home: martenFrom, yielded: false };
    const mouse = { ...mouseAt };
    let mouseAlpha = 1;
    let mouseTarget: WorldPoint | null = null;
    let mouseClip = 'eat';
    let winner: Hunter | null = null;
    let elapsed = 0;
    let phaseTime = 0;
    let first: 'cat_yielded' | 'marten_yielded' | 'standoff' | 'mouse_warned_by_hedgehog' | 'pending' = 'pending';
    let second: 'cat_caught_mouse' | 'marten_caught_mouse' | 'mouse_escaped' | 'pending' = 'pending';
    let phase: 'approach' | 'notice' | 'pounce' | 'leave' = 'approach';
    const catWalk = walker(18, 8);
    const martenWalk = walker(28, 8);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_cat`, kind: 'cat', x: cat.pos.x, y: cat.pos.y, facing: cat.facing, clip: cat.clip, liftPx: cat.lift, alpha: cat.alpha },
        { id: `${ownerId}_marten`, kind: 'marten', x: marten.pos.x, y: marten.pos.y, facing: marten.facing, clip: marten.clip, liftPx: marten.lift, alpha: marten.alpha }
      ];
      if (mouseAlpha > 0) {
        visuals.push({ id: `${ownerId}_mouse`, kind: 'wood_mouse', x: mouse.x, y: mouse.y, facing: mouseTarget ? computeLookAt(mouseAt, mouseTarget, 's') : 'sw', clip: mouseClip, liftPx: 0, alpha: mouseAlpha });
      }
      return tick(
        visuals,
        [
          { label: 'Maus', x: mouse.x, y: mouse.y, kind: 'actor' },
          { label: 'Katze', x: cat.pos.x, y: cat.pos.y, kind: 'actor' },
          { label: 'Marder', x: marten.pos.x, y: marten.pos.y, kind: 'actor' },
          { label: 'Mausversteck', x: hideout.x, y: hideout.y, kind: 'shelter' }
        ],
        sounds,
        [],
        done
      );
    };

    const mouseFlees = (): void => {
      mouseTarget = hideout;
      mouseClip = 'hop';
    };

    const retreat = (h: Hunter, speed: number, dt: number, ctx: MicroEventEvalContext, walk: ReturnType<typeof walker>): boolean => {
      const step = walk(h.pos, h.facing, h.home, dt, ctx, speed);
      h.pos = step.pos;
      h.facing = step.facing;
      h.clip = speed > 40 ? 'run' : 'walk';
      if (step.arrived || phaseTime > 5) h.alpha = Math.max(0, h.alpha - dt * 2);
      return h.alpha <= 0;
    };

    return {
      definitionId: 'ME-067',
      ownerId,
      actorIds: binding.actorIds,
      anchor: mouseAt,
      getPhase: () => `${phase}(${first}>${second})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_rustle`, 'hedge_rustle', martenFrom, 0.35, 220, 'potential_threat')]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (mouseTarget && mouseAlpha > 0 && glide(mouse, mouseTarget, 90, dt)) mouseAlpha = Math.max(0, mouseAlpha - dt * 5);

        if (phase === 'approach') {
          if (dist(ctx.playerPosition, mouseAt) < 110 && ctx.playerSpeedPxPerSec > 66) {
            first = 'mouse_warned_by_hedgehog';
            second = 'mouse_escaped';
            sounds.push(sound(`${ownerId}_squeak`, 'mouse_squeak', mouseAt, 0.3, 150));
            mouseFlees();
            setPhase('leave');
            return build(sounds);
          }
          cat.alpha = Math.min(1, cat.alpha + dt * 1.2);
          marten.alpha = Math.min(1, marten.alpha + dt * 1.2);
          const stopAt = (h: Hunter): WorldPoint => {
            const d = Math.max(1, dist(h.home, mouseAt));
            return { x: mouseAt.x + ((h.home.x - mouseAt.x) / d) * 52, y: mouseAt.y + ((h.home.y - mouseAt.y) / d) * 52 };
          };
          const cs = catWalk(cat.pos, cat.facing, stopAt(cat), dt, ctx);
          cat.pos = cs.pos;
          cat.facing = cs.facing;
          cat.clip = cs.arrived ? 'sit' : 'stalk';
          const ms = martenWalk(marten.pos, marten.facing, stopAt(marten), dt, ctx);
          marten.pos = ms.pos;
          marten.facing = ms.facing;
          marten.clip = ms.arrived ? 'idle' : 'walk';
          if ((cs.arrived && ms.arrived) || phaseTime > 9) {
            // Each now sees the other: same prey, two hunters
            cat.facing = computeLookAt(cat.pos, marten.pos, cat.facing);
            marten.facing = computeLookAt(marten.pos, cat.pos, marten.facing);
            cat.clip = 'idle';
            marten.clip = 'idle';
            setPhase('notice');
          }
        } else if (phase === 'notice') {
          if (phaseTime >= 1.4 && first === 'pending') {
            const r = rng();
            if (r < 0.3) {
              first = 'cat_yielded';
              cat.yielded = true;
              winner = marten;
              sounds.push({ ...sound(`${ownerId}_hiss`, 'cat_hiss_distant', cat.pos, 0.5, 260), variant: 2 });
            } else if (r < 0.55) {
              first = 'marten_yielded';
              marten.yielded = true;
              winner = cat;
            } else {
              // Mutual wariness: the cat hisses, both freeze, and the mouse uses the moment
              first = 'standoff';
              cat.yielded = true;
              marten.yielded = true;
              second = 'mouse_escaped';
              sounds.push({ ...sound(`${ownerId}_hiss`, 'cat_hiss_distant', cat.pos, 0.55, 260), variant: 0 });
              sounds.push(sound(`${ownerId}_squeak`, 'mouse_squeak', mouseAt, 0.28, 150));
              mouseFlees();
            }
          }
          if (phaseTime >= 2.2) setPhase(winner ? 'pounce' : 'leave');
        } else if (phase === 'pounce' && winner) {
          if (cat.yielded) retreat(cat, 60, dt, ctx, catWalk);
          if (marten.yielded) retreat(marten, 40, dt, ctx, martenWalk);
          const from = winner.pos;
          winner.clip = 'jump';
          const k = Math.min(1, phaseTime / 0.55);
          winner.lift = Math.sin(Math.PI * k) * 12;
          if (k < 1) {
            winner.pos = { x: from.x + (mouseAt.x - from.x) * Math.min(1, dt * 5), y: from.y + (mouseAt.y - from.y) * Math.min(1, dt * 5) };
          } else if (second === 'pending') {
            winner.lift = 0;
            const catches = rng() < (winner === marten ? 0.5 : 0.4);
            if (catches) {
              second = winner === marten ? 'marten_caught_mouse' : 'cat_caught_mouse';
              mouseAlpha = 0;
            } else {
              second = 'mouse_escaped';
              sounds.push(sound(`${ownerId}_squeak2`, 'mouse_squeak', mouseAt, 0.3, 150));
              mouseFlees();
            }
            winner.clip = 'idle';
            setPhase('leave');
          }
        } else if (phase === 'leave') {
          const catGone = retreat(cat, cat.yielded ? 60 : 30, dt, ctx, catWalk);
          const martenGone = retreat(marten, 40, dt, ctx, martenWalk);
          if (catGone && martenGone && mouseAlpha <= 0) return build(sounds, true);
          if (catGone && martenGone && !mouseTarget) mouseAlpha = Math.max(0, mouseAlpha - dt * 2);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-047 – Erste Regentropfen (Beginn von Kette B: einzelne schwere Tropfen, dann der Regen)
// =============================================================================================

const ME_047_FIRST_RAIN: MicroEventDefinition = {
  id: 'ME-047',
  title: 'Erste Regentropfen',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'seasonal',
  triggerMode: 'ambient',
  flags: { persistentEffect: true },
  species: [],
  requiredWorldObjects: [],
  seasons: ['rain_night'],
  // Only on a rain night, while the rain is still setting in (the weather overlay ramps up over dusk)
  timePhases: ['DUSK'],
  weatherKinds: ['rain_night'],
  requiredHabitats: [],
  weight: 3.0,
  cooldownSeconds: 120,
  maxDurationSeconds: 14,
  repeatable: false,
  maxPlayerDistancePx: 9999,
  abortConditions: [],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (!force && ctx.world.wasBonusPreyConsumed(nightFlag(ctx, 'me047_rain'))) {
      return { eligible: false, failedReasons: ['Regen hat in dieser Nacht schon eingesetzt'] };
    }
    return { eligible: true, failedReasons: [], binding: { anchor: { ...ctx.playerPosition }, actorIds: [] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    let elapsed = 0;
    let pats = 0;
    let centre = binding.anchor;
    const drops: Array<{ dx: number; dy: number; born: number }> = [];
    let nextDrop = 0;

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        drops.map((d, i) => ({
          id: `${ownerId}_drop_${i}`,
          kind: 'rain_splash' as const,
          x: centre.x + d.dx,
          y: centre.y + d.dy,
          facing: 's' as Direction8,
          clip: 'splash',
          liftPx: 0,
          alpha: 1,
          extra: { age: elapsed - d.born }
        })),
        [{ label: 'Regenbeginn', x: centre.x, y: centre.y, kind: 'waypoint' }],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-047',
      ownerId,
      actorIds: [],
      anchor: binding.anchor,
      getPhase: () => (elapsed < 10 ? 'first_drops' : 'rain_set_in'),
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        // Marks the onset for the night: from here on the soil is getting wet (chain B)
        ctx.world.markBonusPreyConsumed(nightFlag(ctx, 'me047_rain'));
        return withWorldChange(build([environmental(sound(`${ownerId}_pat_0`, 'rain_patter', centre, 0.4, 400, 'neutral'))]));
      },
      update(dt, ctx) {
        elapsed += dt;
        centre = ctx.playerPosition;
        const sounds: MicroSoundEvent[] = [];
        // Big, sparse drops darkening the path one by one; more of them as the seconds pass
        nextDrop -= dt;
        if (nextDrop <= 0 && elapsed < 11) {
          nextDrop = Math.max(0.12, 0.7 - elapsed * 0.055);
          drops.push({ dx: (rng() - 0.5) * 300, dy: (rng() - 0.5) * 190, born: elapsed });
        }
        for (let i = drops.length - 1; i >= 0; i--) if (elapsed - drops[i]!.born > 0.7) drops.splice(i, 1);
        if (drops.length > 8) drops.splice(0, drops.length - 8);
        if (elapsed >= pats * 2.6 + 2.6 && pats < 4) {
          pats += 1;
          sounds.push({ ...environmental(sound(`${ownerId}_pat_${pats}`, 'rain_patter', centre, 0.4 + pats * 0.08, 400, 'neutral')), variant: pats });
        }
        if (elapsed >= 12) return build(sounds, true);
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-048 – Blitz und Donner (Wetterleuchten, Donner mit entfernungsabhängiger Verzögerung)
// =============================================================================================

const ME_048_THUNDERSTORM: MicroEventDefinition = {
  id: 'ME-048',
  title: 'Blitz und Donner',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: false },
  species: [],
  requiredWorldObjects: [],
  seasons: ['rain_night'],
  timePhases: ['NIGHT'],
  weatherKinds: ['rain_night'],
  requiredHabitats: [],
  weight: 0.8,
  cooldownSeconds: 150,
  maxDurationSeconds: 8,
  repeatable: true,
  maxPlayerDistancePx: 9999,
  abortConditions: [],

  evaluateSpecific(ctx): ConditionEvalResult {
    return { eligible: true, failedReasons: [], binding: { anchor: { ...ctx.playerPosition }, actorIds: [] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    // Sound travels ~340 m/s: 1–3.5 s delay is a storm 0.3–1.2 km away
    const delay = 1 + rng() * 2.5;
    const bearing = rng() * Math.PI * 2;
    const loudness = 0.95 - (delay - 1) * 0.15;
    let elapsed = 0;
    let thundered = false;
    let source: WorldPoint = binding.anchor;

    const flashAlpha = (): number => {
      // Two quick flickers, as sheet lightning seen through rain
      const f1 = elapsed < 0.12 ? 1 - elapsed / 0.12 : 0;
      const f2 = elapsed > 0.2 && elapsed < 0.42 ? 0.7 * (1 - (elapsed - 0.2) / 0.22) : 0;
      return Math.max(f1, f2);
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const a = flashAlpha();
      return tick(
        a > 0 ? [{ id: `${ownerId}_flash`, kind: 'lightning_flash', x: binding.anchor.x, y: binding.anchor.y, facing: 's', clip: 'flash', liftPx: 0, alpha: a }] : [],
        [{ label: `Gewitter (${delay.toFixed(1)} s)`, x: source.x, y: source.y, kind: 'waypoint' }],
        sounds,
        [],
        done
      );
    };

    return {
      definitionId: 'ME-048',
      ownerId,
      actorIds: [],
      anchor: binding.anchor,
      getPhase: () => (thundered ? 'thunder' : 'lightning'),
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        const sounds: MicroSoundEvent[] = [];
        if (!thundered && elapsed >= delay) {
          thundered = true;
          source = { x: ctx.playerPosition.x + Math.cos(bearing) * 420, y: ctx.playerPosition.y + Math.sin(bearing) * 300 };
          // A real, loud environmental cue: a near clap may startle the hedgehog, a far one only rumbles
          sounds.push({
            ...environmental(sound(`${ownerId}_thunder`, 'thunder', source, loudness, 1400, loudness > 0.75 ? 'interesting' : 'neutral')),
            variant: Math.floor(rng() * 3)
          });
        }
        if (thundered && elapsed >= delay + 2) return build(sounds, true);
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-052 – Morgentau / Raureif (Tropfen bzw. Eiskristalle glitzern im ersten Licht)
// =============================================================================================

const ME_052_MORNING_DEW: MicroEventDefinition = {
  id: 'ME-052',
  title: 'Morgentau',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'common',
  triggerMode: 'ambient',
  flags: {},
  species: [],
  requiredWorldObjects: ['grass'],
  seasons: ['late_summer', 'clear_autumn', 'first_frost'],
  // Dew needs a clear, calm night: not in rain, not in the dry windy autumn nights
  timePhases: ['DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'first_frost'],
  requiredHabitats: ['tallGrass', 'shortGrass'],
  weight: 1.2,
  cooldownSeconds: 160,
  maxDurationSeconds: 14,
  repeatable: true,
  maxPlayerDistancePx: 9999,
  abortConditions: [],

  evaluateSpecific(ctx): ConditionEvalResult {
    return { eligible: true, failedReasons: [], binding: { anchor: { ...ctx.playerPosition }, actorIds: [] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const sparkles: WorldPoint[] = [];
    for (let i = 0; i < 16; i++) {
      sparkles.push({ x: binding.anchor.x + (rng() - 0.5) * 340, y: binding.anchor.y + (rng() - 0.5) * 220 });
    }
    let elapsed = 0;
    let frost = false;

    const build = (done = false): MicroEventTickOutput => {
      const fade = Math.min(1, elapsed / 2, (13 - elapsed) / 2);
      return tick(
        sparkles.map((p, i) => ({
          id: `${ownerId}_dew_${i}`,
          kind: 'dew_sparkle' as const,
          x: p.x,
          y: p.y,
          facing: 's' as Direction8,
          clip: 'dew',
          liftPx: 0,
          alpha: Math.max(0, fade) * (0.35 + 0.65 * Math.abs(Math.sin(elapsed * 1.7 + i * 1.3))),
          extra: { frost }
        })),
        [],
        [],
        [],
        done
      );
    };

    return {
      definitionId: 'ME-052',
      ownerId,
      actorIds: [],
      anchor: binding.anchor,
      getPhase: () => (frost ? 'hoarfrost' : 'dew'),
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        frost = ctx.weather === 'first_frost';
        return build();
      },
      update(dt) {
        elapsed += dt;
        return build(elapsed >= 13);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-054 – Löwenzahnsamen (reife Schirmchenflieger treiben mit dem Wind davon)
// =============================================================================================

const ME_054_DANDELION_SEEDS: MicroEventDefinition = {
  id: 'ME-054',
  title: 'Löwenzahnsamen',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'seasonal',
  triggerMode: 'ambient',
  flags: {},
  species: ['taraxacum_officinale'],
  requiredWorldObjects: ['wildflower_patch'],
  seasons: ['late_summer'],
  // Seed heads open in dry air; only while ripe seed is about (late summer), never in rain or frost
  timePhases: ['DUSK', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer'],
  requiredHabitats: ['tallGrass'],
  weight: 1.0,
  cooldownSeconds: 180,
  maxDurationSeconds: 14,
  repeatable: true,
  maxPlayerDistancePx: 280,
  abortConditions: [],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const wind = ctx.wind ?? { dirX: 0.8, dirY: 0.2, strength: 0.4 };
    if (!force && wind.strength < 0.15) return { eligible: false, failedReasons: ['Windstille – die Samen bleiben am Fruchtstand'] };
    let best: { x: number; y: number; d: number } | null = null;
    for (const p of ctx.world.habitats.wildflowerPatches) {
      const d = dist(p, ctx.playerPosition);
      if (!force && d > 260) continue;
      if (!best || d < best.d) best = { x: p.x, y: p.y, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Wiese mit Löwenzahn in der Nähe'] };
    return { eligible: true, failedReasons: [], binding: { anchor: { x: best.x, y: best.y }, actorIds: [] } };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const seeds = Array.from({ length: 7 }, (_, i) => ({ delay: i * 0.6 + rng() * 0.5, x: binding.anchor.x + (rng() - 0.5) * 10, y: binding.anchor.y, lift: 6, phase: rng() * 6 }));
    let elapsed = 0;
    let wind = { dirX: 0.8, dirY: 0.2, strength: 0.4 };

    const build = (done = false): MicroEventTickOutput =>
      tick(
        seeds
          .filter((s) => elapsed >= s.delay)
          .map((s, i) => ({
            id: `${ownerId}_seed_${i}`,
            kind: 'dandelion_seed' as const,
            x: s.x,
            y: s.y,
            facing: 's' as Direction8,
            clip: 'seed',
            liftPx: s.lift,
            alpha: Math.max(0, Math.min(1, (12 - (elapsed - s.delay)) / 3))
          })),
        [{ label: 'Löwenzahn', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }],
        [],
        [],
        done
      );

    return {
      definitionId: 'ME-054',
      ownerId,
      actorIds: [],
      anchor: binding.anchor,
      getPhase: () => 'drifting',
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        if (ctx.wind) wind = ctx.wind;
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        if (ctx.wind) wind = ctx.wind;
        const speed = 14 + wind.strength * 30;
        for (const s of seeds) {
          if (elapsed < s.delay) continue;
          s.phase += dt;
          s.x += (wind.dirX * speed + Math.sin(s.phase * 2.1) * 4) * dt;
          s.y += wind.dirY * speed * 0.6 * dt;
          s.lift = Math.min(46, s.lift + (5 + Math.sin(s.phase * 1.3) * 4) * dt);
        }
        return build(elapsed >= 13);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-056 – Außenlicht (Kette C: Lampe an, Falter sammeln sich, Zwergfledermaus jagt, Lampe aus)
// =============================================================================================

const LAMP_LIFT = 26;

const ME_056_PORCH_LIGHT: MicroEventDefinition = {
  id: 'ME-056',
  title: 'Außenlicht',
  category: 'micro',
  eventKind: 'humanActivity',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true },
  species: ['human_activity', 'moth', 'pipistrellus_pipistrellus'],
  requiredWorldObjects: ['cottage_window'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  // Moths fly on mild nights; rain and frost keep them grounded
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['artificialLight'],
  weight: 1.0,
  cooldownSeconds: 280,
  maxDurationSeconds: 26,
  repeatable: true,
  maxPlayerDistancePx: 400,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    let best: { id: string; x: number; y: number; d: number } | null = null;
    for (const w of ctx.world.habitats.cottageWindows) {
      const d = dist(w, ctx.playerPosition);
      if (!force && d > 380) continue;
      if (!best || d < best.d) best = { ...w, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Kein Haus mit Außenlampe in der Nähe'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: { x: best.x, y: best.y + 8 }, actorIds: [`lamp:${best.id}`, 'ambient_moth', 'ambient_bat'] }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const lamp = binding.anchor;
    const lampOnSeconds = 15 + rng() * 4;
    const moths = Array.from({ length: 3 }, (_, i) => {
      const a = rng() * Math.PI * 2;
      return { pos: { x: lamp.x + Math.cos(a) * 220, y: lamp.y + Math.sin(a) * 150 }, phase: i * 2.1 + rng(), alive: true, alpha: 0 };
    });
    const bat = { pos: { x: lamp.x - 260, y: lamp.y - 40 }, alpha: 0, passes: 0, dir: 1 };
    let glow = 0;
    let elapsed = 0;
    let caught = false;
    let outcome: 'pending' | 'bat_caught_moth' | 'moths_dodged' = 'pending';
    let phase: 'switch_on' | 'gather' | 'bat_hunts' | 'switch_off' | 'disperse' = 'switch_on';

    const orbit = (m: (typeof moths)[number], dt: number): void => {
      m.phase += dt;
      // Erratic loops around the bulb, never a perfect circle
      const target = { x: lamp.x + Math.cos(m.phase * 2.3) * (10 + Math.sin(m.phase * 3.7) * 6), y: lamp.y + Math.sin(m.phase * 1.9) * 7 };
      glide(m.pos, target, 70, dt);
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [];
      if (glow > 0) visuals.push({ id: `${ownerId}_glow`, kind: 'lamp_glow', x: lamp.x, y: lamp.y, facing: 's', clip: 'glow', liftPx: LAMP_LIFT, alpha: glow });
      moths.forEach((m, i) => {
        if (m.alive && m.alpha > 0) {
          visuals.push({ id: `${ownerId}_moth_${i}`, kind: 'moth', x: m.pos.x, y: m.pos.y, facing: computeLookAt(lamp, m.pos, 'e'), clip: 'fly', liftPx: LAMP_LIFT, alpha: m.alpha, scale: 0.8 });
        }
      });
      if (bat.alpha > 0) {
        visuals.push({ id: `${ownerId}_bat`, kind: 'bat', x: bat.pos.x, y: bat.pos.y, facing: bat.dir > 0 ? 'e' : 'w', clip: 'fly', liftPx: LAMP_LIFT + 14, alpha: bat.alpha });
      }
      return tick(visuals, [{ label: 'Außenlampe', x: lamp.x, y: lamp.y, kind: 'waypoint' }], sounds, [], done);
    };

    return {
      definitionId: 'ME-056',
      ownerId,
      actorIds: binding.actorIds,
      anchor: lamp,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([environmental(sound(`${ownerId}_on`, 'lamp_click', lamp, 0.4, 240, 'neutral'))]);
      },
      update(dt, ctx) {
        elapsed += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase !== 'switch_off' && phase !== 'disperse') glow = Math.min(1, glow + dt * 3);
        if (phase === 'switch_on') {
          if (elapsed >= 0.8) phase = 'gather';
        } else if (phase === 'gather') {
          // Drawn in from the dark garden, one after another
          moths.forEach((m, i) => {
            if (elapsed < 0.8 + i * 0.9) return;
            m.alpha = Math.min(1, m.alpha + dt * 2);
            orbit(m, dt);
          });
          if (elapsed >= 5) phase = 'bat_hunts';
        } else if (phase === 'bat_hunts') {
          moths.forEach((m) => m.alive && orbit(m, dt));
          // The pipistrelle works the swarm in fast passes through the light (its calls are ultrasonic)
          bat.alpha = Math.min(1, bat.alpha + dt * 3);
          bat.pos.x += bat.dir * 150 * dt;
          bat.pos.y = lamp.y - 4 + Math.sin(bat.pos.x * 0.03) * 10;
          if (!caught && bat.passes >= 1) {
            const prey = moths.find((m) => m.alive && dist(m.pos, bat.pos) < 14);
            if (prey && rng() < 0.6) {
              prey.alive = false;
              caught = true;
              outcome = 'bat_caught_moth';
            }
          }
          if (Math.abs(bat.pos.x - lamp.x) > 240) {
            bat.passes += 1;
            bat.dir *= -1;
          }
          if (bat.passes >= 3 || elapsed >= lampOnSeconds) {
            if (outcome === 'pending') outcome = 'moths_dodged';
            phase = 'switch_off';
            sounds.push(environmental(sound(`${ownerId}_off`, 'lamp_click', lamp, 0.4, 240, 'neutral')));
          }
        } else if (phase === 'switch_off') {
          glow = Math.max(0, glow - dt * 4);
          bat.pos.x += bat.dir * 150 * dt;
          bat.alpha = Math.max(0, bat.alpha - dt * 1.5);
          if (glow <= 0) phase = 'disperse';
        } else {
          // Without the light the moths scatter back into the garden
          moths.forEach((m, i) => {
            const a = m.phase + i * 2;
            m.pos.x += Math.cos(a) * 60 * dt;
            m.pos.y += Math.sin(a) * 40 * dt;
            m.alpha = Math.max(0, m.alpha - dt * 0.8);
          });
          bat.alpha = Math.max(0, bat.alpha - dt * 1.5);
          if (moths.every((m) => !m.alive || m.alpha <= 0) && bat.alpha <= 0) return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-058 – Wasserschale (jemand füllt die Igel-Wasserschale auf der Terrasse frisch auf)
// =============================================================================================

const ME_058_WATER_BOWL: MicroEventDefinition = {
  id: 'ME-058',
  title: 'Wasserschale',
  category: 'micro',
  eventKind: 'humanActivity',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { persistentEffect: true, createsResource: true },
  species: ['human_activity'],
  requiredWorldObjects: ['water_bowl'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  // Topped up in the evening; on rain nights there is water everywhere, in frost it would freeze
  timePhases: ['DUSK'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['artificialLight'],
  weight: 1.3,
  cooldownSeconds: 200,
  maxDurationSeconds: 10,
  repeatable: false,
  maxPlayerDistancePx: 460,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const bowl = ctx.world.getWaterBowl?.() ?? null;
    if (!bowl) return { eligible: false, failedReasons: ['Keine Wasserschale in dieser Welt'] };
    if (!force && ctx.world.wasBonusPreyConsumed(nightFlag(ctx, 'me058_refill'))) {
      return { eligible: false, failedReasons: ['Schale wurde heute schon aufgefüllt'] };
    }
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    return { eligible: true, failedReasons: [], binding: { anchor: bowl, actorIds: ['water_bowl'] } };
  },

  createInstance(binding, _rng, ownerId): MicroEventInstance {
    const bowl = binding.anchor;
    const door = { x: bowl.x - 30, y: bowl.y - 70 };
    let elapsed = 0;
    let poured = false;
    let outcome: 'pending' | 'bowl_refilled' = 'pending';

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        elapsed >= 1.6 && elapsed < 5.5
          ? [{ id: `${ownerId}_ripple`, kind: 'water_ripple', x: bowl.x, y: bowl.y, facing: 's', clip: 'ripple', liftPx: 0, alpha: 1, extra: { t: elapsed } }]
          : [],
        [
          { label: 'Wasserschale', x: bowl.x, y: bowl.y, kind: 'waypoint' },
          { label: 'Terrassentür', x: door.x, y: door.y, kind: 'waypoint' }
        ],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-058',
      ownerId,
      actorIds: binding.actorIds,
      anchor: bowl,
      getPhase: () => `${poured ? 'filled' : 'door'}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([environmental(sound(`${ownerId}_door`, 'garden_door_shut', door, 0.55, 360, 'neutral'))]);
      },
      update(dt, ctx) {
        elapsed += dt;
        const sounds: MicroSoundEvent[] = [];
        if (!poured && elapsed >= 1.6) {
          poured = true;
          // Fresh water, never milk: the bowl can be drunk from again tonight
          ctx.world.refillWaterBowl?.();
          ctx.world.markBonusPreyConsumed(nightFlag(ctx, 'me058_refill'));
          outcome = 'bowl_refilled';
          sounds.push(environmental(sound(`${ownerId}_pour`, 'water_pour', bowl, 0.45, 220, 'neutral')));
          return withWorldChange(build(sounds));
        }
        if (elapsed >= 7) {
          sounds.push(environmental(sound(`${ownerId}_door2`, 'garden_door_shut', door, 0.45, 360, 'neutral')));
          return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_G_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_030_FOX_POUNCE,
  ME_036_DOG_CHASES_CAT,
  ME_067_TWO_HUNTERS,
  ME_047_FIRST_RAIN,
  ME_048_THUNDERSTORM,
  ME_052_MORNING_DEW,
  ME_054_DANDELION_SEEDS,
  ME_056_PORCH_LIGHT,
  ME_058_WATER_BOWL
];
