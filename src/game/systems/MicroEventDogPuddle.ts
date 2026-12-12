import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { dist, sound, tick } from './MicroEventPaketD';
import { activeRainPuddles, puddleFlag, RAIN_PUDDLE, type PuddleHollow } from './RainPuddles';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroEventDefinition,
  MicroEventEvalContext,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroSoundEvent
} from './WildlifeMicroEvents';

/**
 * The yard dog nosing at a rolled-up hedgehog (ME-031) and rain puddles (ME-050).
 *
 * ME-031 only observes. The encounter itself (pokes, paw swipes, the bite when the hedgehog opens
 * up too early) belongs to the dog's regular hazard logic in `GardenDogHazard`/`DogCurlEncounter`,
 * so the event can never make the hedgehog safer or the dog more dangerous. It adds the sounds,
 * the little dust puffs and the history record.
 */

const ALL_WEATHER = ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'] as const;

// =============================================================================================
// ME-031 – Neugieriger Hund (Hofhund beschnüffelt und bepfötelt einen eingerollten Igel)
// =============================================================================================

const ME_031_CURIOUS_DOG: MicroEventDefinition = {
  id: 'ME-031',
  title: 'Neugieriger Hund',
  category: 'micro',
  eventKind: 'reactive',
  rarity: 'uncommon',
  triggerMode: 'reactive',
  flags: { playerReactive: true },
  species: ['canis_familiaris', 'erinaceus_europaeus'],
  requiredWorldObjects: ['doghouse'],
  seasons: [...ALL_WEATHER],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: [...ALL_WEATHER],
  requiredHabitats: ['dog_yard'],
  weight: 5,
  // Short: an encounter lasts at most a few seconds, and each new one should be noticed.
  cooldownSeconds: 8,
  maxDurationSeconds: 12,
  repeatable: true,
  maxPlayerDistancePx: 220,
  abortConditions: ['story_event_started', 'dog_preempted'],

  evaluateSpecific(ctx): ConditionEvalResult {
    const dog = ctx.world.dog;
    if (!dog) return { eligible: false, failedReasons: ['Kein Hofhund vorhanden'] };
    const enc = dog.getCurlEncounter?.() ?? null;
    if (!enc || !enc.active) {
      return { eligible: false, failedReasons: ['Hund untersucht gerade keinen eingerollten Igel'] };
    }
    // Only picked up at the start, so one encounter is never recorded twice.
    if (enc.elapsed > 1.5) return { eligible: false, failedReasons: ['Begegnung läuft schon zu lange'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: enc.hedgehogX, y: enc.hedgehogY },
        actorIds: [dog.id],
        worldObjectId: dog.id,
        meta: { encounterId: enc.encounterId }
      }
    };
  },

  createInstance(binding, _rng, ownerId): MicroEventInstance {
    const encounterId = binding.meta?.encounterId as number;
    const hedgehog = binding.anchor;
    let elapsed = 0;
    let seenPokes = 0;
    let paws = 0;
    let outcome: 'pending' | 'pricked_nose' | 'lost_interest' | 'bit_uncurled' | 'interrupted' = 'pending';
    const puffs: Array<{ born: number; dx: number }> = [];

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = puffs
        .filter((p) => elapsed - p.born < 0.7)
        .map((p, i) => ({
          id: `${ownerId}_puff_${i}`,
          kind: 'dust_puff' as const,
          x: hedgehog.x + p.dx,
          y: hedgehog.y + 2,
          facing: 's' as Direction8,
          clip: 'puff',
          liftPx: 2 + (elapsed - p.born) * 6,
          alpha: 0.7 * (1 - (elapsed - p.born) / 0.7),
          scale: 0.5
        }));
      return tick(visuals, [{ label: 'Eingerollter Igel', x: hedgehog.x, y: hedgehog.y, kind: 'actor' }], sounds, [], done);
    };

    return {
      definitionId: 'ME-031',
      ownerId,
      actorIds: binding.actorIds,
      anchor: hedgehog,
      getPhase: () => `${outcome === 'pending' ? 'investigating' : 'done'}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        const enc = ctx.world.dog?.getCurlEncounter?.() ?? null;
        if (!enc || enc.encounterId !== encounterId) {
          // The dog was taken over or reset: nothing more to observe.
          outcome = 'interrupted';
          return build([], true);
        }
        const at: WorldPoint = { x: enc.dogX, y: enc.dogY };
        const sounds: MicroSoundEvent[] = [];
        if (enc.pokes > seenPokes) {
          seenPokes = enc.pokes;
          if (enc.lastPoke === 'sniff') {
            sounds.push(sound(`${ownerId}_sniff_${seenPokes}`, 'dog_sniff', at, 0.6, 240, 'potential_threat'));
          } else if (enc.lastPoke === 'paw') {
            paws += 1;
            puffs.push({ born: elapsed, dx: (seenPokes % 2 === 0 ? 1 : -1) * 4 });
            sounds.push(sound(`${ownerId}_paw_${seenPokes}`, 'dog_sniff', at, 0.75, 240, 'potential_threat'));
            // Hedgehogs huff and hiss when handled
            sounds.push(sound(`${ownerId}_huff_${seenPokes}`, 'hedgehog_snort', hedgehog, 0.55, 160, 'neutral'));
          } else if (enc.lastPoke === 'pricked') {
            sounds.push(sound(`${ownerId}_yelp`, 'dog_whimper', at, 0.85, 320, 'neutral'));
          }
        }
        if (!enc.active) {
          outcome = enc.end ?? 'lost_interest';
          return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {
        if (outcome === 'pending') outcome = 'interrupted';
      },
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-050 – Pfütze (Regenwasser sammelt sich in einer Mulde im festgetretenen Weg)
// =============================================================================================

const PUDDLE_FILL_SECONDS = 22;

const ME_050_RAIN_PUDDLE: MicroEventDefinition = {
  id: 'ME-050',
  title: 'Pfütze',
  category: 'micro',
  eventKind: 'resourceCreation',
  rarity: 'seasonal',
  triggerMode: 'ambient',
  flags: { persistentEffect: true, createsResource: true },
  species: [],
  requiredWorldObjects: ['path'],
  seasons: ['rain_night'],
  timePhases: ['NIGHT', 'DAWN'],
  weatherKinds: ['rain_night'],
  requiredHabitats: ['bareSoil'],
  weight: 2.2,
  cooldownSeconds: 90,
  maxDurationSeconds: PUDDLE_FILL_SECONDS + 6,
  repeatable: true,
  maxPlayerDistancePx: 9999,
  abortConditions: [],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    // No puddle without water: even a forced start needs a rain night.
    if (ctx.weather !== 'rain_night') return { eligible: false, failedReasons: ['Kein Regen – keine Pfütze'] };
    if (!force && ctx.elapsedNightMinutes < RAIN_PUDDLE.minRainMinutes) {
      return { eligible: false, failedReasons: ['Es hat noch nicht lange genug geregnet'] };
    }
    const hollows = ctx.world.habitats.puddleHollows ?? [];
    if (hollows.length === 0) return { eligible: false, failedReasons: ['Keine Mulde in festem Boden'] };
    const has = (flag: string): boolean => ctx.world.wasBonusPreyConsumed(flag);
    if (activeRainPuddles(hollows, ctx.night, has).length >= RAIN_PUDDLE.maxPerNight) {
      return { eligible: false, failedReasons: ['Genug Pfützen in dieser Nacht'] };
    }
    // The nearest dry hollow within sight, but not right under the hedgehog's feet.
    let best: { h: PuddleHollow; d: number } | null = null;
    for (const h of hollows) {
      if (has(puddleFlag(ctx.night, h.id))) continue;
      const d = dist(h, ctx.playerPosition);
      if (d < 40 || (!force && d > 420)) continue;
      if (!best || d < best.d) best = { h, d };
    }
    if (!best) return { eligible: false, failedReasons: ['Keine Mulde in Sichtweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: { x: best.h.x, y: best.h.y }, actorIds: [], worldObjectId: best.h.id, meta: { hollowId: best.h.id } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const hollowId = binding.meta?.hollowId as string;
    const spot = binding.anchor;
    let elapsed = 0;
    let fill = 0;
    let formed = false;
    let nextDrip = 0;
    let drips = 0;

    const markFormed = (ctx: MicroEventEvalContext): void => {
      if (formed) return;
      formed = true;
      ctx.world.markBonusPreyConsumed(puddleFlag(ctx.night, hollowId));
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput =>
      tick(
        done
          ? []
          : [{ id: `${ownerId}_puddle`, kind: 'rain_puddle', x: spot.x, y: spot.y, facing: 's', clip: 'fill', liftPx: 0, alpha: 1, extra: { fill } }],
        [{ label: 'Mulde', x: spot.x, y: spot.y, kind: 'waypoint' }],
        sounds,
        [],
        done
      );

    return {
      definitionId: 'ME-050',
      ownerId,
      actorIds: [],
      anchor: spot,
      getPhase: () => (formed ? 'formed(puddle_formed)' : `filling(${Math.round(fill * 100)}%)`),
      getElapsedSeconds: () => elapsed,
      start() {
        return build();
      },
      update(dt, ctx) {
        elapsed += dt;
        fill = Math.min(1, elapsed / PUDDLE_FILL_SECONDS);
        const sounds: MicroSoundEvent[] = [];
        if (elapsed >= nextDrip && fill < 1) {
          drips += 1;
          nextDrip = elapsed + 2.5 + rng() * 2.5;
          // Water trickling into the hollow: environmental, never a reachable target
          sounds.push({
            ...sound(`${ownerId}_drip_${drips}`, 'rain_patter', spot, 0.25, 140, 'neutral'),
            soundClass: 'environmental'
          });
        }
        if (fill >= 1) {
          markFormed(ctx);
          return { ...build(sounds, true), worldChanged: true };
        }
        return build(sounds);
      },
      abort(_reason, ctx) {
        // A half-full hollow still holds water when interrupted.
        if (fill >= 0.5) markFormed(ctx);
      },
      cleanup() {}
    };
  }
};

export const DOG_PUDDLE_MICRO_EVENTS: readonly MicroEventDefinition[] = [ME_031_CURIOUS_DOG, ME_050_RAIN_PUDDLE];
