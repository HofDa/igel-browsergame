import { leafFlag, leafTint } from './MicroEventChains';
import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt, stepMicroMoveTo } from './MicroEventActions';
import type {
  ConditionEvalResult,
  HabitatTag,
  MicroEventDefinition,
  MicroEventEvalContext,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroSoundEvent,
  MicroSoundKind,
  MicroWaypointDebug,
  SoundClass
} from './WildlifeMicroEvents';
import type { NightPhase } from './TimeSystem';
import type { WeatherKind } from './WeatherSeasonSystem';

function emptyTick(done = false, aborted = false): MicroEventTickOutput {
  return {
    sounds: [],
    scents: [],
    visuals: [],
    waypoints: [],
    bonusPrey: null,
    done,
    aborted,
    worldChanged: false
  };
}

function findNearestPoint(
  points: ReadonlyArray<{ id: string; x: number; y: number }>,
  pos: WorldPoint,
  maxDist: number,
  force = false
): { id: string; x: number; y: number; dist: number } | null {
  let best: { id: string; x: number; y: number; dist: number } | null = null;
  for (const pt of points) {
    const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
    if (!force && dist > maxDist) continue;
    if (!best || dist < best.dist) {
      best = { id: pt.id, x: pt.x, y: pt.y, dist };
    }
  }
  return best;
}

/**
 * Reusable factory for sparse, biologically grounded audio-only micro events (`ME-071`..`ME-080`).
 * Explicitly tags `soundClass` so distant atmospheric cues never spoof reachable predators or prey!
 */
interface AudioMicroSpec {
  id: string;
  title: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'seasonal';
  species: readonly string[];
  requiredHabitats: readonly HabitatTag[];
  timePhases: readonly NightPhase[];
  weatherKinds: readonly WeatherKind[];
  soundKind: MicroSoundKind;
  soundClass: SoundClass;
  intensity: number;
  range: number;
  category: 'neutral' | 'interesting' | 'potential_threat';
  weight: number;
  cooldownSeconds: number;
  maxPlayerDistancePx: number;
  pulses?: number;
  pulseIntervalSeconds?: number;
  findAnchor: (ctx: MicroEventEvalContext, force: boolean) => { anchor: WorldPoint; worldObjectId?: string; reason?: string };
}

function createAudioMicroEvent(spec: AudioMicroSpec): MicroEventDefinition {
  const pulses = spec.pulses ?? 1;
  const interval = spec.pulseIntervalSeconds ?? 2.4;
  const duration = Math.max(2.6, pulses * interval + 1.2);

  return {
    id: spec.id,
    title: spec.title,
    category: 'micro',
    eventKind: 'audioOnly',
    rarity: spec.rarity,
    triggerMode: 'audioOnly',
    species: spec.species,
    requiredWorldObjects: [],
    seasons: spec.weatherKinds,
    timePhases: spec.timePhases,
    weatherKinds: spec.weatherKinds,
    requiredHabitats: spec.requiredHabitats,
    weight: spec.weight,
    cooldownSeconds: spec.cooldownSeconds,
    maxDurationSeconds: duration + 1,
    repeatable: true,
    maxPlayerDistancePx: spec.maxPlayerDistancePx,
    abortConditions: ['scene_exit'],
    flags: {
      interruptible: true,
      playerReactive: false,
      persistentEffect: false,
      createsResource: false,
      consumesResource: false
    },

    evaluateSpecific(ctx, force): ConditionEvalResult {
      const resolved = spec.findAnchor(ctx, Boolean(force));
      if (resolved.reason) {
        return { eligible: false, failedReasons: [resolved.reason] };
      }
      return {
        eligible: true,
        failedReasons: [],
        binding: {
          anchor: resolved.anchor,
          actorIds: [],
          worldObjectId: resolved.worldObjectId
        }
      };
    },

    createInstance(binding, rng, ownerId): MicroEventInstance {
      let elapsed = 0;
      let emitted = 0;
      const baseVariant = Math.floor(rng() * 3);

      const makeSound = (index: number): MicroSoundEvent => ({
        id: `${ownerId}_snd_${index}`,
        kind: spec.soundKind,
        x: binding.anchor.x,
        y: binding.anchor.y,
        intensity: spec.intensity,
        range: spec.range,
        category: spec.category,
        hearingKind: spec.category === 'potential_threat' ? 'dog_movement' : 'prey_rustle',
        soundClass: spec.soundClass,
        variant: (baseVariant + index) % 3
      });

      return {
        definitionId: spec.id,
        ownerId,
        actorIds: binding.actorIds,
        anchor: binding.anchor,
        getPhase: () => (emitted >= pulses ? 'echo_fade' : `call_${emitted}`),
        getElapsedSeconds: () => elapsed,
        start() {
          emitted = 1;
          return {
            ...emptyTick(false),
            sounds: [makeSound(0)],
            waypoints: [{ label: spec.title, x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
          };
        },
        update(dt) {
          elapsed += dt;
          const sounds: MicroSoundEvent[] = [];
          if (emitted < pulses && elapsed >= emitted * interval) {
            sounds.push(makeSound(emitted));
            emitted += 1;
          }
          if (elapsed >= duration) {
            return { ...emptyTick(true, false), sounds };
          }
          return {
            ...emptyTick(false),
            sounds,
            waypoints: [{ label: spec.title, x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
          };
        },
        abort() {},
        cleanup() {}
      };
    }
  };
}

// =============================================================================================
// ME-025 – Grille (Zirpt in hoher Vegetation und verstummt sofort bei Annäherung des Igels!)
// =============================================================================================

const ME_025_CRICKET_CHIRP: MicroEventDefinition = {
  id: 'ME-025',
  title: 'Zirpende Grille',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'common',
  triggerMode: 'ambient',
  species: ['cricket'],
  requiredWorldObjects: ['wildflower_patch'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['tallGrass'],
  weight: 1.25,
  cooldownSeconds: 110,
  maxDurationSeconds: 12,
  repeatable: true,
  maxPlayerDistancePx: 300,
  abortConditions: ['player_approach_silence'],
  flags: {
    interruptible: true,
    playerReactive: true,
    persistentEffect: false
  },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const patch = findNearestPoint(ctx.world.habitats.wildflowerPatches, ctx.playerPosition, 290, Boolean(force));
    if (!patch) {
      return { eligible: false, failedReasons: ['Keine hohe Gras-/Wildblumen-Struktur in Reichweite'] };
    }
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: patch.x, y: patch.y },
        actorIds: [`cricket:${patch.id}`],
        worldObjectId: patch.id
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const duration = 7.5 + rng() * 3.5;
    let elapsed = 0;
    let nextChirp = 0;
    let chirpCount = 0;
    let phase: 'chirping' | 'silenced_by_player' | 'chirp_finished' = 'chirping';
    const baseVariant = Math.floor(rng() * 3);

    return {
      definitionId: 'ME-025',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start() {
        chirpCount = 1;
        nextChirp = 1.6;
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_chirp_0`,
              kind: 'cricket_chirp',
              x: binding.anchor.x,
              y: binding.anchor.y,
              intensity: 0.34,
              range: 240,
              category: 'neutral',
              hearingKind: 'prey_rustle',
              soundClass: 'environmental',
              variant: baseVariant
            }
          ],
          waypoints: [{ label: 'Grillen-Gras', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        const sounds: MicroSoundEvent[] = [];
        const dist = Math.hypot(
          ctx.playerPosition.x - binding.anchor.x,
          ctx.playerPosition.y - binding.anchor.y
        );

        if (phase === 'chirping' && dist < 62) {
          // Authentic bioacoustics: ground-dwelling crickets fall abruptly silent on footstep approach!
          phase = 'silenced_by_player';
          return { ...emptyTick(true, false) };
        }

        if (phase === 'chirping' && elapsed >= nextChirp && elapsed < duration - 0.8) {
          chirpCount += 1;
          nextChirp = elapsed + 1.4 + rng() * 0.9;
          sounds.push({
            id: `${ownerId}_chirp_${chirpCount}`,
            kind: 'cricket_chirp',
            x: binding.anchor.x,
            y: binding.anchor.y,
            intensity: 0.32,
            range: 240,
            category: 'neutral',
            hearingKind: 'prey_rustle',
            soundClass: 'environmental',
            variant: (baseVariant + chirpCount) % 3
          });
        }

        if (elapsed >= duration) {
          phase = 'chirp_finished';
          return { ...emptyTick(true, false), sounds };
        }

        return {
          ...emptyTick(false),
          sounds,
          waypoints: [{ label: 'Grillen-Gras', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-046 – Windböe (Blätter & Zweige bewegen sich, kurze akustische Überlagerung)
// =============================================================================================

const ME_046_WIND_GUST: MicroEventDefinition = {
  id: 'ME-046',
  title: 'Windböe',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'common',
  triggerMode: 'ambient',
  species: ['environment'],
  requiredWorldObjects: [],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['hedge'],
  weight: 1.15,
  cooldownSeconds: 135,
  maxDurationSeconds: 7.5,
  repeatable: true,
  maxPlayerDistancePx: 500,
  abortConditions: ['scene_exit'],
  flags: { interruptible: true, persistentEffect: false },

  evaluateSpecific(ctx): ConditionEvalResult {
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: ctx.playerPosition.x - 110, y: ctx.playerPosition.y - 34 },
        actorIds: []
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const duration = 4.6 + rng() * 1.8;
    const baseVariant = Math.floor(rng() * 3);
    let elapsed = 0;

    return {
      definitionId: 'ME-046',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => (elapsed < duration * 0.65 ? 'gust_sweep' : 'gust_fade'),
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_wind`,
              kind: 'wind_gust',
              x: binding.anchor.x + 80,
              y: binding.anchor.y + 18,
              intensity: 0.42,
              range: 420,
              category: 'neutral',
              hearingKind: 'prey_rustle',
              soundClass: 'environmental',
              variant: baseVariant
            }
          ]
        };
      },
      update(dt) {
        elapsed += dt;
        if (elapsed >= duration) return emptyTick(true, false);
        const progress = elapsed / duration;
        const alpha = Math.sin(progress * Math.PI) * 0.72;
        const x = binding.anchor.x + progress * 240;
        const y = binding.anchor.y + Math.sin(progress * Math.PI * 2) * 14;
        return {
          ...emptyTick(false),
          visuals: [
            {
              id: `${ownerId}_gust`,
              kind: 'wind_gust',
              x,
              y,
              facing: 'e',
              clip: 'gust',
              liftPx: 14,
              alpha,
              extra: { progress }
            }
          ]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-051 – Herbstblatt (Saisonal gekoppelt! Atmosphärisches fallendes Blatt, keine Ressourcenflut)
// =============================================================================================

const ME_051_AUTUMN_LEAF: MicroEventDefinition = {
  id: 'ME-051',
  title: 'Fallendes Herbstblatt',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'seasonal',
  triggerMode: 'ambient',
  species: ['deciduous_tree'],
  requiredWorldObjects: ['garden_tree'],
  seasons: ['clear_autumn', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['clear_autumn', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['leafLitter'],
  weight: 1.25,
  cooldownSeconds: 95,
  maxDurationSeconds: 5.5,
  repeatable: true,
  maxPlayerDistancePx: 330,
  abortConditions: ['scene_exit'],
  flags: { interruptible: true, persistentEffect: true },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const tree = findNearestPoint(ctx.world.habitats.allTrees, ctx.playerPosition, 320, Boolean(force));
    if (!tree) {
      return { eligible: false, failedReasons: ['Kein Laubbaum in Reichweite'] };
    }
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: tree.x, y: tree.y },
        actorIds: [],
        worldObjectId: tree.id,
        targetPoint: ctx.world.habitats.branchLandings.find(p => p.treeX === tree.x && p.y === tree.y + 32)
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const landing = binding.targetPoint;
    let settled = false;
    let saved = false;
    const duration = 3.8 + rng() * 1.1;
    const driftX = landing ? landing.x - binding.anchor.x : (rng() - 0.5) * 42;
    const landOffsetY = landing ? landing.y - binding.anchor.y : 8 + rng() * 18;
    const tintVariant = landing ? leafTint(landing) : Math.floor(rng() * 3);
    let elapsed = 0;

    return {
      definitionId: 'ME-051',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => (elapsed < duration * 0.78 ? 'drifting' : 'settled'),
      getElapsedSeconds: () => elapsed,
      start() {
        return emptyTick(false);
      },
      update(dt, ctx) {
        elapsed += dt;
        const fallT = Math.min(1, elapsed / (duration * 0.78));
        let worldChanged = false;
        if (landing && fallT === 1 && !settled) {
          settled = true;
          const flag = leafFlag(ctx.night, landing);
          if (!ctx.world.wasBonusPreyConsumed(flag)) {
            ctx.world.markBonusPreyConsumed(flag);
            saved = true;
            worldChanged = true;
          }
        }
        if (saved || elapsed >= duration) return { ...emptyTick(true), worldChanged };
        const sway = Math.sin(fallT * Math.PI * 4) * 14 * (1 - fallT * 0.5);
        const x = binding.anchor.x + driftX * fallT + sway;
        const y = binding.anchor.y + landOffsetY * fallT;
        const liftPx = Math.max(0, 56 * (1 - fallT));
        const fade = elapsed > duration * 0.8 ? Math.max(0, 1 - (elapsed - duration * 0.8) / (duration * 0.2)) : 1;

        return {
          ...emptyTick(false),
          worldChanged,
          visuals: [
            {
              id: `${ownerId}_leaf`,
              kind: 'autumn_leaf',
              x,
              y,
              facing: sway >= 0 ? 'e' : 'w',
              clip: 'fall',
              liftPx,
              alpha: fade,
              extra: { tintVariant, sway }
            }
          ]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-053 – Raschelnde Hecke (Wind bewegt Hecke -> unspezifischer Umweltreiz, kein Fake-Gegner!)
// =============================================================================================

const ME_053_RUSTLING_HEDGE: MicroEventDefinition = {
  id: 'ME-053',
  title: 'Raschelnde Hecke',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'common',
  triggerMode: 'ambient',
  species: ['environment'],
  requiredWorldObjects: ['hedge_block'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['hedge'],
  weight: 1.2,
  cooldownSeconds: 115,
  maxDurationSeconds: 4.5,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['scene_exit'],
  flags: { interruptible: true, persistentEffect: false },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const hedge = findNearestPoint(ctx.world.habitats.hedges, ctx.playerPosition, 300, Boolean(force));
    if (!hedge) {
      return { eligible: false, failedReasons: ['Keine Hecke in Reichweite'] };
    }
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: hedge.x, y: hedge.y },
        actorIds: [],
        worldObjectId: hedge.id
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const duration = 2.6 + rng() * 1.2;
    const variant = Math.floor(rng() * 3);
    let elapsed = 0;

    return {
      definitionId: 'ME-053',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => 'rustling',
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_hedge_wind`,
              kind: 'hedge_rustle',
              x: binding.anchor.x,
              y: binding.anchor.y,
              intensity: 0.36,
              range: 250,
              category: 'neutral',
              hearingKind: 'prey_rustle',
              soundClass: 'environmental',
              variant
            }
          ],
          waypoints: [{ label: 'Heckenrascheln', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      update(dt) {
        elapsed += dt;
        if (elapsed >= duration) return emptyTick(true, false);
        return {
          ...emptyTick(false),
          visuals: [
            {
              id: `${ownerId}_rustle_fx`,
              kind: 'hedge_rustle_fx',
              x: binding.anchor.x,
              y: binding.anchor.y,
              facing: 's',
              clip: 'rustle',
              liftPx: 8,
              alpha: Math.sin((elapsed / duration) * Math.PI) * 0.85,
              extra: { pulse: elapsed * 14 }
            }
          ]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-060 – Gartentür fällt ins Schloss (Menschliche Aktivität über Klang + Zustandsreiz)
// =============================================================================================

const ME_060_GARDEN_DOOR: MicroEventDefinition = {
  id: 'ME-060',
  title: 'Gartentür fällt ins Schloss',
  category: 'micro',
  eventKind: 'humanActivity',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  species: ['human_activity'],
  requiredWorldObjects: ['cottage_window'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['artificialLight'],
  weight: 0.9,
  cooldownSeconds: 210,
  maxDurationSeconds: 3.5,
  repeatable: true,
  maxPlayerDistancePx: 460,
  abortConditions: ['scene_exit'],
  flags: { interruptible: true, persistentEffect: false },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const win = findNearestPoint(ctx.world.habitats.cottageWindows, ctx.playerPosition, 450, Boolean(force));
    if (!win && !force) {
      return { eligible: false, failedReasons: ['Kein Haus-/Gartentürbereich in Hörweite'] };
    }
    const anchor = win ? { x: win.x, y: win.y + 16 } : { x: ctx.playerPosition.x + 120, y: ctx.playerPosition.y - 80 };
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor,
        actorIds: [],
        worldObjectId: win?.id ?? 'house_edge'
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    let elapsed = 0;
    const variant = Math.floor(rng() * 3);

    return {
      definitionId: 'ME-060',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => 'door_latch',
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_door`,
              kind: 'garden_door_shut',
              x: binding.anchor.x,
              y: binding.anchor.y,
              intensity: 0.68,
              range: 460,
              category: 'interesting',
              hearingKind: 'prey_rustle',
              soundClass: 'environmental',
              variant
            }
          ],
          waypoints: [{ label: 'Gartentür', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      update(dt) {
        elapsed += dt;
        if (elapsed >= 2.2) return emptyTick(true, false);
        return {
          ...emptyTick(false),
          waypoints: [{ label: 'Gartentür', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-063 – Hund wird gerufen (Stimme vom Haus -> Hund läuft zum Hausrand -> Rasen kurz sicherer!)
// =============================================================================================

const ME_063_DOG_CALLED_IN: MicroEventDefinition = {
  id: 'ME-063',
  title: 'Hund wird gerufen',
  category: 'micro',
  eventKind: 'humanActivity',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  species: ['dog', 'human_activity'],
  requiredWorldObjects: ['doghouse'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['dog_yard'],
  weight: 0.85,
  cooldownSeconds: 260,
  maxDurationSeconds: 18,
  repeatable: true,
  maxPlayerDistancePx: 420,
  abortConditions: ['story_event_started', 'dog_preempted'],
  flags: { interruptible: true, persistentEffect: false },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    const dog = ctx.world.dog;
    if (!dog) {
      return { eligible: false, failedReasons: ['Kein Hofhund vorhanden'] };
    }
    if (ctx.world.isStoryEventRunning() || dog.isUnderStoryOverride()) {
      failedReasons.push('Hund durch Story-Event belegt');
    }
    if (!force && dog.getState() !== 'sleeping') {
      failedReasons.push(`Hund ruht nicht (${dog.getState()})`);
    }
    const home = dog.getHomePosition();
    const patioDoorPoint: WorldPoint = { x: home.x + 128, y: home.y - 44 };
    return {
      eligible: failedReasons.length === 0,
      failedReasons,
      binding: {
        anchor: home,
        actorIds: [dog.id],
        worldObjectId: dog.id,
        targetPoint: patioDoorPoint,
        meta: { home, patioDoorPoint }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const home = (binding.meta?.home as WorldPoint | undefined) ?? binding.anchor;
    const doorPoint = (binding.meta?.patioDoorPoint as WorldPoint | undefined) ?? {
      x: home.x + 128,
      y: home.y - 44
    };
    const stayDuration = 6.0 + rng() * 2.5;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'human_call' | 'dog_runs_to_door' | 'at_door' | 'return_to_yard' = 'human_call';
    let dogPos: WorldPoint = { ...home };
    let facing: Direction8 = 'e';
    let stuckSec = 0;
    let dogClaimed = false;

    return {
      definitionId: 'ME-063',
      ownerId,
      actorIds: binding.actorIds,
      anchor: home,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        const dog = ctx.world.dog;
        if (!dog || !dog.beginStoryOverride(ownerId)) {
          return emptyTick(false, true);
        }
        dogClaimed = true;
        dogPos = dog.getPosition();
        facing = computeLookAt(dogPos, doorPoint, 'e');
        dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing, anim: 'wake', barking: false }, 0);
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_call`,
              kind: 'human_call_dog',
              x: doorPoint.x,
              y: doorPoint.y,
              intensity: 0.72,
              range: 460,
              category: 'interesting',
              hearingKind: 'dog_movement',
              soundClass: 'environmental',
              variant: Math.floor(rng() * 3)
            }
          ],
          waypoints: [{ label: 'Haustür (Hund gerufen)', x: doorPoint.x, y: doorPoint.y, kind: 'waypoint' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const dog = ctx.world.dog;
        if (!dog || !dogClaimed || ctx.world.isStoryEventRunning()) {
          return emptyTick(false, true);
        }

        const waypoints: MicroWaypointDebug[] = [
          { label: 'Haustür (Hund gerufen)', x: doorPoint.x, y: doorPoint.y, kind: 'waypoint' }
        ];

        if (phase === 'human_call') {
          dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing, anim: 'wake', barking: false }, dt);
          if (phaseTime >= 1.0) {
            phase = 'dog_runs_to_door';
            phaseTime = 0;
          }
        } else if (phase === 'dog_runs_to_door') {
          const mv = stepMicroMoveTo(dogPos, doorPoint, 86, dt, facing, ctx.world.solidColliders, {
            arrivalRadius: 12,
            stuckSeconds: stuckSec
          });
          dogPos = { x: mv.x, y: mv.y };
          facing = mv.facing;
          stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
          dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing, anim: 'trot', barking: false }, dt);
          if (mv.arrived || phaseTime >= 3.8) {
            phase = 'at_door';
            phaseTime = 0;
            stuckSec = 0;
          }
        } else if (phase === 'at_door') {
          dog.applyStoryPose({ x: dogPos.x, y: dogPos.y, facing: 'e', anim: 'idle', barking: false }, dt);
          if (phaseTime >= stayDuration) {
            phase = 'return_to_yard';
            phaseTime = 0;
          }
        } else {
          // Hand cleanly back to real dog AI which trots smoothly home without teleporting!
          dog.endStoryOverride(ownerId);
          dogClaimed = false;
          return emptyTick(true, false);
        }

        return { ...emptyTick(false), waypoints };
      },
      abort(_reason, ctx) {
        if (dogClaimed) {
          ctx.world.dog?.endStoryOverride(ownerId);
          dogClaimed = false;
        }
      },
      cleanup(ctx) {
        if (dogClaimed) {
          ctx.world.dog?.endStoryOverride(ownerId);
          dogClaimed = false;
        }
      }
    };
  }
};

// =============================================================================================
// ME-071 .. ME-080 – Rein akustische Micro Events (hohe Immersion, minimale Mobile-Last!)
// =============================================================================================

const ME_071_TAWNY_OWL_CALL = createAudioMicroEvent({
  id: 'ME-071',
  title: 'Waldkauz ruft',
  rarity: 'common',
  species: ['tawny_owl'],
  requiredHabitats: ['orchard', 'denseVegetation'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn', 'first_frost'],
  soundKind: 'tawny_owl_call',
  soundClass: 'ambient_distant',
  intensity: 0.52,
  range: 520,
  category: 'neutral',
  weight: 1.25,
  cooldownSeconds: 150,
  maxPlayerDistancePx: 540,
  pulses: 2,
  pulseIntervalSeconds: 2.8,
  findAnchor(ctx, force) {
    const tree = findNearestPoint(ctx.world.habitats.allTrees, ctx.playerPosition, 520, force);
    if (!tree) return { anchor: ctx.playerPosition, reason: 'Kein Baumbestand in Hörweite' };
    return { anchor: { x: tree.x, y: tree.y - 36 }, worldObjectId: tree.id };
  }
});

const ME_072_FOX_BARKS = createAudioMicroEvent({
  id: 'ME-072',
  title: 'Fuchs bellt in der Ferne',
  rarity: 'uncommon',
  species: ['red_fox'],
  requiredHabitats: ['hedge', 'denseVegetation'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  soundKind: 'fox_distant_bark',
  soundClass: 'ambient_distant',
  intensity: 0.48,
  range: 560,
  category: 'neutral',
  weight: 0.9,
  cooldownSeconds: 210,
  maxPlayerDistancePx: 560,
  pulses: 2,
  pulseIntervalSeconds: 1.9,
  findAnchor(ctx, force) {
    const isSuburbCore =
      ctx.playerZone === 'area_g_suburb_front' ||
      ctx.playerZone === 'area_h_suburb_yard' ||
      ctx.playerZone === 'area_i_suburb_shelter';
    if (!force && isSuburbCore) {
      return { anchor: ctx.playerPosition, reason: 'Vorstadt-Kern ohne plausibles Fuchsrevier' };
    }
    return { anchor: { x: ctx.playerPosition.x - 190, y: ctx.playerPosition.y - 110 } };
  }
});

const ME_073_HEDGEHOG_SNORT = createAudioMicroEvent({
  id: 'ME-073',
  title: 'Entfernter Igel schnaubt',
  rarity: 'uncommon',
  species: ['hedgehog'],
  requiredHabitats: ['hedge', 'denseVegetation'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  soundKind: 'hedgehog_snort',
  soundClass: 'ambient_distant',
  intensity: 0.36,
  range: 310,
  category: 'interesting',
  weight: 0.95,
  cooldownSeconds: 190,
  maxPlayerDistancePx: 340,
  findAnchor(ctx, force) {
    const hedge = findNearestPoint(ctx.world.habitats.hedges, ctx.playerPosition, 310, force);
    if (!hedge) return { anchor: ctx.playerPosition, reason: 'Keine Heckenstruktur in Hörweite' };
    return { anchor: { x: hedge.x, y: hedge.y }, worldObjectId: hedge.id };
  }
});

const ME_074_MOUSE_GNAW = createAudioMicroEvent({
  id: 'ME-074',
  title: 'Maus nagt im Versteck',
  rarity: 'common',
  species: ['mouse'],
  requiredHabitats: ['deadwood', 'fruitResource'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn', 'first_frost'],
  soundKind: 'mouse_gnaw',
  soundClass: 'ambient_distant',
  intensity: 0.3,
  range: 240,
  category: 'interesting',
  weight: 1.1,
  cooldownSeconds: 140,
  maxPlayerDistancePx: 280,
  pulses: 2,
  pulseIntervalSeconds: 1.4,
  findAnchor(ctx, force) {
    const candidates = [
      ...ctx.world.habitats.fruitSpots,
      ...ctx.world.getFallenApples().map((a) => ({ id: a.id, x: a.x, y: a.y })),
      ...ctx.world.habitats.deadwoodSpots
    ];
    const spot = findNearestPoint(candidates, ctx.playerPosition, 260, force);
    if (!spot) return { anchor: ctx.playerPosition, reason: 'Keine Nahrungs-/Totholzstruktur in Nähe' };
    return { anchor: { x: spot.x, y: spot.y }, worldObjectId: spot.id };
  }
});

const ME_075_LEAF_RUSTLE = createAudioMicroEvent({
  id: 'ME-075',
  title: 'Rascheln im Laub',
  rarity: 'common',
  species: ['invertebrates'],
  requiredHabitats: ['leafLitter'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn', 'first_frost'],
  soundKind: 'leaf_rustle_distant',
  soundClass: 'environmental',
  intensity: 0.34,
  range: 250,
  category: 'neutral',
  weight: 1.25,
  cooldownSeconds: 120,
  maxPlayerDistancePx: 300,
  findAnchor(ctx, force) {
    const centers = ctx.world.habitats.leafZones.map((r, i) => ({
      id: `leaf_zone_${i}`,
      x: r.x + r.width / 2,
      y: r.y + r.height / 2
    }));
    const spot = findNearestPoint(centers, ctx.playerPosition, 280, force);
    if (!spot) return { anchor: ctx.playerPosition, reason: 'Keine Laubstreu in Reichweite' };
    return { anchor: { x: spot.x, y: spot.y }, worldObjectId: spot.id };
  }
});

const ME_076_TOAD_CALL = createAudioMicroEvent({
  id: 'ME-076',
  title: 'Erdkröte ruft',
  rarity: 'seasonal',
  species: ['common_toad'],
  requiredHabitats: ['waterBody', 'moistSoil'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'rain_night'],
  soundKind: 'toad_call',
  soundClass: 'ambient_distant',
  intensity: 0.44,
  range: 380,
  category: 'neutral',
  weight: 1.0,
  cooldownSeconds: 170,
  maxPlayerDistancePx: 380,
  pulses: 2,
  pulseIntervalSeconds: 2.0,
  findAnchor(ctx, force) {
    const water = findNearestPoint(ctx.world.habitats.waterBodies, ctx.playerPosition, 360, force);
    if (water) return { anchor: { x: water.x, y: water.y }, worldObjectId: water.id };
    if (ctx.weather === 'rain_night' || force) {
      const leaf = ctx.world.habitats.leafZones[0];
      if (leaf) return { anchor: { x: leaf.x + leaf.width / 2, y: leaf.y + leaf.height / 2 } };
    }
    return { anchor: ctx.playerPosition, reason: 'Keine Wasserstelle/Feuchte für Krötenruf' };
  }
});

const ME_077_COOP_CLUCK = createAudioMicroEvent({
  id: 'ME-077',
  title: 'Huhn gackert im Stall',
  rarity: 'common',
  species: ['hen'],
  requiredHabitats: ['chicken_coop'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  soundKind: 'coop_muffled_cluck',
  soundClass: 'npc_actual',
  intensity: 0.42,
  range: 320,
  category: 'interesting',
  weight: 1.15,
  cooldownSeconds: 140,
  maxPlayerDistancePx: 340,
  findAnchor(ctx, force) {
    if (ctx.world.isStoryEventRunning()) {
      return { anchor: ctx.world.coopPosition, reason: 'Story-Event am Hühnerstall aktiv' };
    }
    const dist = Math.hypot(
      ctx.world.coopPosition.x - ctx.playerPosition.x,
      ctx.world.coopPosition.y - ctx.playerPosition.y
    );
    if (!force && dist > 340) {
      return { anchor: ctx.world.coopPosition, reason: 'Hühnerstall außer Hörweite' };
    }
    return { anchor: { ...ctx.world.coopPosition }, worldObjectId: 'chicken_coop' };
  }
});

const ME_078_DISTANT_DOG = createAudioMicroEvent({
  id: 'ME-078',
  title: 'Hund bellt in der Ferne',
  rarity: 'common',
  species: ['dog'],
  requiredHabitats: ['artificialLight'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  soundKind: 'distant_dog_bark',
  soundClass: 'ambient_distant',
  intensity: 0.4,
  range: 580,
  category: 'neutral',
  weight: 1.0,
  cooldownSeconds: 195,
  maxPlayerDistancePx: 600,
  pulses: 2,
  pulseIntervalSeconds: 1.1,
  findAnchor(ctx, force) {
    const isWildOnly =
      ctx.playerZone === 'area_a_nest' ||
      ctx.playerZone === 'area_b_wild_garden' ||
      ctx.playerZone === 'area_c_hedge_corridor' ||
      ctx.playerZone === 'area_d_shelter';
    if (!force && isWildOnly) {
      return { anchor: ctx.playerPosition, reason: 'Zu weit von Siedlungsnähe entfernt' };
    }
    return { anchor: { x: ctx.playerPosition.x + 220, y: ctx.playerPosition.y - 120 } };
  }
});

const ME_079_CATS_HISS = createAudioMicroEvent({
  id: 'ME-079',
  title: 'Katzen fauchen in der Nachbarschaft',
  rarity: 'rare',
  species: ['domestic_cat'],
  requiredHabitats: ['stoneWall', 'artificialLight'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  soundKind: 'cat_hiss_distant',
  soundClass: 'ambient_distant',
  intensity: 0.46,
  range: 520,
  category: 'neutral',
  weight: 0.75,
  cooldownSeconds: 290,
  maxPlayerDistancePx: 540,
  findAnchor(ctx, force) {
    const isWildOnly =
      ctx.playerZone === 'area_a_nest' ||
      ctx.playerZone === 'area_b_wild_garden' ||
      ctx.playerZone === 'area_c_hedge_corridor' ||
      ctx.playerZone === 'area_d_shelter';
    if (!force && isWildOnly) {
      return { anchor: ctx.playerPosition, reason: 'Keine Siedlungs-/Katzenumgebung' };
    }
    return { anchor: { x: ctx.playerPosition.x + 170, y: ctx.playerPosition.y + 95 } };
  }
});

const ME_080_DAWN_BIRDSONG = createAudioMicroEvent({
  id: 'ME-080',
  title: 'Morgendlicher Vogelgesang',
  rarity: 'common',
  species: ['songbirds'],
  requiredHabitats: ['hedge', 'orchard'],
  timePhases: ['DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  soundKind: 'dawn_birdsong',
  soundClass: 'ambient_distant',
  intensity: 0.56,
  range: 540,
  category: 'neutral',
  weight: 1.45,
  cooldownSeconds: 75,
  maxPlayerDistancePx: 540,
  pulses: 2,
  pulseIntervalSeconds: 2.5,
  findAnchor(ctx, force) {
    const tree = findNearestPoint(ctx.world.habitats.allTrees, ctx.playerPosition, 500, force);
    if (tree) return { anchor: { x: tree.x, y: tree.y - 24 }, worldObjectId: tree.id };
    return { anchor: { x: ctx.playerPosition.x + 90, y: ctx.playerPosition.y - 70 } };
  }
});

export const PAKET_A_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_025_CRICKET_CHIRP,
  ME_046_WIND_GUST,
  ME_051_AUTUMN_LEAF,
  ME_053_RUSTLING_HEDGE,
  ME_060_GARDEN_DOOR,
  ME_063_DOG_CALLED_IN,
  ME_071_TAWNY_OWL_CALL,
  ME_072_FOX_BARKS,
  ME_073_HEDGEHOG_SNORT,
  ME_074_MOUSE_GNAW,
  ME_075_LEAF_RUSTLE,
  ME_076_TOAD_CALL,
  ME_077_COOP_CLUCK,
  ME_078_DISTANT_DOG,
  ME_079_CATS_HISS,
  ME_080_DAWN_BIRDSONG
];
