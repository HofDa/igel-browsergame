import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt, stepMicroMoveTo } from './MicroEventActions';
import { speciesHasDefenseTrait } from './SpeciesDefenseTraits';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroEventDefinition,
  MicroEventInstance,
  MicroEventTickOutput,
  MicroSoundEvent
} from './WildlifeMicroEvents';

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

// =============================================================================================
// ME-016 – Rollassel (Armadillidium vulgare: echte Conglobation über woodlouse_v9 `curl`!)
// =============================================================================================

const ME_016_ROLLING_WOODLOUSE: MicroEventDefinition = {
  id: 'ME-016',
  title: 'Rollassel kugelt sich ein',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'common',
  triggerMode: 'reactive',
  species: ['armadillidium_vulgare', 'hedgehog'],
  requiredWorldObjects: ['woodlouse'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  requiredHabitats: ['deadwood', 'leafLitter'],
  weight: 1.3,
  cooldownSeconds: 24,
  maxDurationSeconds: 6.5,
  repeatable: true,
  maxPlayerDistancePx: 120,
  abortConditions: ['woodlouse_consumed_by_player'],
  flags: {
    interruptible: true,
    playerReactive: true,
    persistentEffect: false
  },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    if (!speciesHasDefenseTrait('armadillidium_vulgare', 'conglobation')) {
      return { eligible: false, failedReasons: ['Art besitzt keine Conglobation-Eigenschaft'] };
    }

    const woodlice = ctx.world
      .getLivePrey()
      .filter((p) => p.type === 'woodlouse' && p.available);
    if (woodlice.length === 0) {
      return { eligible: false, failedReasons: ['Keine aktive Rollassel verfügbar'] };
    }

    const triggerDist = force ? 620 : 56;
    let best: { prey: (typeof woodlice)[number]; dist: number } | null = null;
    for (const w of woodlice) {
      const dist = Math.hypot(w.x - ctx.playerPosition.x, w.y - ctx.playerPosition.y);
      if (dist > triggerDist) continue;
      if (!ctx.actors.canReserve(`food:${w.id}`, 'micro:ME-016', 300)) continue;
      if (!best || dist < best.dist) best = { prey: w, dist };
    }

    if (!best) {
      failedReasons.push('Keine Rollassel in Berührungs-/Bedrohungsnähe');
      return { eligible: false, failedReasons };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.prey.x, y: best.prey.y },
        actorIds: [`food:${best.prey.id}`],
        worldObjectId: best.prey.id,
        meta: { foodId: best.prey.id }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const foodId = String(binding.meta?.foodId ?? binding.worldObjectId ?? '');
    const pos = { ...binding.anchor };
    const holdSeconds = 3.0 + rng() * 1.2;
    let elapsed = 0;
    let phase: 'curled' | 'uncurling' | 'eaten_by_player' = 'curled';

    return {
      definitionId: 'ME-016',
      ownerId,
      actorIds: binding.actorIds,
      anchor: pos,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        ctx.world.overridePreyPose(foodId, pos.x, pos.y, 's', 'curl');
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_curl`,
              kind: 'woodlouse_curl',
              x: pos.x,
              y: pos.y,
              intensity: 0.24,
              range: 110,
              category: 'interesting',
              hearingKind: 'prey_rustle',
              soundClass: 'npc_actual',
              variant: Math.floor(rng() * 3)
            }
          ],
          waypoints: [{ label: 'Eingerollte Rollassel', x: pos.x, y: pos.y, kind: 'actor' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        if (!ctx.world.isPreyAvailable(foodId)) {
          phase = 'eaten_by_player';
          return emptyTick(true, false);
        }

        if (elapsed < holdSeconds) {
          phase = 'curled';
          ctx.world.overridePreyPose(foodId, pos.x, pos.y, 's', 'curl');
        } else if (elapsed < holdSeconds + 0.65) {
          phase = 'uncurling';
          ctx.world.overridePreyPose(foodId, pos.x, pos.y, 'e', 'idle');
        } else {
          ctx.world.clearPreyOverride(foodId);
          return emptyTick(true, false);
        }

        return {
          ...emptyTick(false),
          waypoints: [{ label: 'Rollassel (Kugelabwehr)', x: pos.x, y: pos.y, kind: 'actor' }]
        };
      },
      abort(_reason, ctx) {
        ctx.world.clearPreyOverride(foodId);
      },
      cleanup(ctx) {
        ctx.world.clearPreyOverride(foodId);
      }
    };
  }
};

// =============================================================================================
// ME-019 – Ohrwurm (Forficula auricularia: Zangen-Drohhaltung am Totholz + Rückzug unter Rinde!)
// =============================================================================================

const ME_019_EARWIG_WARNING: MicroEventDefinition = {
  id: 'ME-019',
  title: 'Ohrwurm in Drohhaltung',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'uncommon',
  triggerMode: 'reactive',
  species: ['forficula_auricularia', 'hedgehog'],
  requiredWorldObjects: ['fallen_log_h'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  requiredHabitats: ['deadwood'],
  weight: 1.1,
  cooldownSeconds: 45,
  maxDurationSeconds: 6,
  repeatable: true,
  maxPlayerDistancePx: 140,
  abortConditions: ['timeout'],
  flags: {
    interruptible: true,
    playerReactive: true,
    persistentEffect: false
  },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (!speciesHasDefenseTrait('forficula_auricularia', 'warningPosture')) {
      return { eligible: false, failedReasons: ['Art besitzt keine Drohhaltung-Eigenschaft'] };
    }
    const deadwoods = ctx.world.habitats.deadwoodSpots;
    if (deadwoods.length === 0) {
      return { eligible: false, failedReasons: ['Kein Totholz-Mikrohabitat vorhanden'] };
    }

    const triggerDist = force ? 620 : 86;
    let best: { spot: (typeof deadwoods)[number]; dist: number } | null = null;
    for (const spot of deadwoods) {
      const dist = Math.hypot(spot.x - ctx.playerPosition.x, spot.y - ctx.playerPosition.y);
      if (dist > triggerDist) continue;
      if (!best || dist < best.dist) best = { spot, dist };
    }

    if (!best) {
      return { eligible: false, failedReasons: ['Kein Totholz in unmittelbarer Störungsnähe'] };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.spot.x + 8, y: best.spot.y + 8 },
        actorIds: [`earwig:${best.spot.id}`],
        worldObjectId: best.spot.id,
        targetPoint: { x: best.spot.x, y: best.spot.y },
        meta: { shelter: { x: best.spot.x, y: best.spot.y } }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const shelter = (binding.meta?.shelter as WorldPoint | undefined) ?? binding.anchor;
    let pos: WorldPoint = { ...binding.anchor };
    let facing: Direction8 = 's';
    let elapsed = 0;
    let phase: 'warning_posture' | 'retreat_under_bark' = 'warning_posture';
    const postureDuration = 1.9 + rng() * 0.9;

    return {
      definitionId: 'ME-019',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        facing = computeLookAt(pos, ctx.playerPosition, 's');
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_earwig`,
              kind: 'earwig_rustle',
              x: pos.x,
              y: pos.y,
              intensity: 0.26,
              range: 130,
              category: 'interesting',
              hearingKind: 'prey_rustle',
              soundClass: 'npc_actual',
              variant: Math.floor(rng() * 3)
            }
          ],
          visuals: [
            {
              id: `${ownerId}_earwig_vis`,
              kind: 'earwig',
              x: pos.x,
              y: pos.y,
              facing,
              clip: 'idle',
              liftPx: 0,
              alpha: 1,
              extra: { warningPosture: true, pulse: 0 }
            }
          ],
          waypoints: [{ label: 'Ohrwurm (Totholz)', x: shelter.x, y: shelter.y, kind: 'shelter' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        if (phase === 'warning_posture') {
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          if (elapsed >= postureDuration) {
            phase = 'retreat_under_bark';
          }
        } else {
          const mv = stepMicroMoveTo(pos, shelter, 58, dt, facing, [], { arrivalRadius: 5 });
          pos = { x: mv.x, y: mv.y };
          facing = mv.facing;
          if (mv.arrived || elapsed >= postureDuration + 1.8) {
            return emptyTick(true, false);
          }
        }

        const alpha = phase === 'retreat_under_bark' ? Math.max(0.15, 1 - (elapsed - postureDuration) / 1.4) : 1;
        return {
          ...emptyTick(false),
          visuals: [
            {
              id: `${ownerId}_earwig_vis`,
              kind: 'earwig',
              x: pos.x,
              y: pos.y,
              facing,
              clip: phase === 'warning_posture' ? 'idle' : 'scuttle',
              liftPx: 0,
              alpha,
              extra: {
                warningPosture: phase === 'warning_posture',
                pulse: elapsed * 10
              }
            }
          ],
          waypoints: [{ label: 'Ohrwurm-Versteck', x: shelter.x, y: shelter.y, kind: 'shelter' }]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-020 – Schneckenabwehr (Cepaea nemoralis: Rückzug ins Gehäuse über garden_snail_v9 `retract`!)
// =============================================================================================

const ME_020_SNAIL_WITHDRAW: MicroEventDefinition = {
  id: 'ME-020',
  title: 'Schnecke zieht sich zurück',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'common',
  triggerMode: 'reactive',
  species: ['cepaea_nemoralis', 'hedgehog'],
  requiredWorldObjects: ['garden_snail'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  requiredHabitats: ['moistSoil', 'leafLitter'],
  weight: 1.3,
  cooldownSeconds: 26,
  maxDurationSeconds: 6.5,
  repeatable: true,
  maxPlayerDistancePx: 120,
  abortConditions: ['snail_consumed_by_player'],
  flags: {
    interruptible: true,
    playerReactive: true,
    persistentEffect: false
  },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (!speciesHasDefenseTrait('cepaea_nemoralis', 'withdrawIntoShell')) {
      return { eligible: false, failedReasons: ['Art besitzt kein Gehäuse-Rückzugsmerkmal'] };
    }

    const snails = ctx.world
      .getLivePrey()
      .filter((p) => p.type === 'garden_snail' && p.available);
    if (snails.length === 0) {
      return { eligible: false, failedReasons: ['Keine aktive Gehäuseschnecke verfügbar'] };
    }

    const triggerDist = force ? 620 : 52;
    let best: { prey: (typeof snails)[number]; dist: number } | null = null;
    for (const s of snails) {
      const dist = Math.hypot(s.x - ctx.playerPosition.x, s.y - ctx.playerPosition.y);
      if (dist > triggerDist) continue;
      if (!ctx.actors.canReserve(`food:${s.id}`, 'micro:ME-020', 300)) continue;
      if (!best || dist < best.dist) best = { prey: s, dist };
    }

    if (!best) {
      return { eligible: false, failedReasons: ['Keine Gehäuseschnecke in Berührungsnähe'] };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.prey.x, y: best.prey.y },
        actorIds: [`food:${best.prey.id}`],
        worldObjectId: best.prey.id,
        meta: { foodId: best.prey.id }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const foodId = String(binding.meta?.foodId ?? binding.worldObjectId ?? '');
    const pos = { ...binding.anchor };
    const holdSeconds = 2.9 + rng() * 1.1;
    let elapsed = 0;
    let phase: 'withdrawn' | 'emerging' | 'eaten_by_player' = 'withdrawn';

    return {
      definitionId: 'ME-020',
      ownerId,
      actorIds: binding.actorIds,
      anchor: pos,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        ctx.world.overridePreyPose(foodId, pos.x, pos.y, 's', 'retract');
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_retract`,
              kind: 'snail_retract',
              x: pos.x,
              y: pos.y,
              intensity: 0.22,
              range: 105,
              category: 'interesting',
              hearingKind: 'prey_rustle',
              soundClass: 'npc_actual',
              variant: Math.floor(rng() * 3)
            }
          ],
          waypoints: [{ label: 'Zurückgezogene Schnecke', x: pos.x, y: pos.y, kind: 'actor' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        if (!ctx.world.isPreyAvailable(foodId)) {
          phase = 'eaten_by_player';
          return emptyTick(true, false);
        }

        if (elapsed < holdSeconds) {
          phase = 'withdrawn';
          ctx.world.overridePreyPose(foodId, pos.x, pos.y, 's', 'retract');
        } else if (elapsed < holdSeconds + 0.7) {
          phase = 'emerging';
          ctx.world.overridePreyPose(foodId, pos.x, pos.y, 'e', 'idle');
        } else {
          ctx.world.clearPreyOverride(foodId);
          return emptyTick(true, false);
        }

        return {
          ...emptyTick(false),
          waypoints: [{ label: 'Schnecke im Gehäuse', x: pos.x, y: pos.y, kind: 'actor' }]
        };
      },
      abort(_reason, ctx) {
        ctx.world.clearPreyOverride(foodId);
      },
      cleanup(ctx) {
        ctx.world.clearPreyOverride(foodId);
      }
    };
  }
};

// =============================================================================================
// ME-022 – Glühwürmchen (Lampyris noctiluca: streng saisonale Biolumineszenz im Spätsommer!)
// =============================================================================================

const ME_022_FIREFLIES: MicroEventDefinition = {
  id: 'ME-022',
  title: 'Glühwürmchen in der Vegetation',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'seasonal',
  triggerMode: 'ambient',
  species: ['lampyris_noctiluca'],
  requiredWorldObjects: ['wildflower_patch'],
  seasons: ['late_summer'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer'],
  requiredHabitats: ['tallGrass', 'denseVegetation'],
  weight: 1.15,
  cooldownSeconds: 165,
  maxDurationSeconds: 14,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['daybreak'],
  flags: {
    interruptible: true,
    playerReactive: false,
    persistentEffect: false
  },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (!speciesHasDefenseTrait('lampyris_noctiluca', 'bioluminescence')) {
      return { eligible: false, failedReasons: ['Art besitzt keine Biolumineszenz'] };
    }
    const spots = [
      ...ctx.world.habitats.wildflowerPatches,
      ...ctx.world.habitats.hedges
    ];
    let best: { s: (typeof spots)[number]; dist: number } | null = null;
    for (const s of spots) {
      const dist = Math.hypot(s.x - ctx.playerPosition.x, s.y - ctx.playerPosition.y);
      if (!force && dist > 330) continue;
      if (!best || dist < best.dist) best = { s, dist };
    }
    if (!best) {
      return { eligible: false, failedReasons: ['Keine geeignete Krautschicht/Hecke für Leuchtkäfer'] };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.s.x, y: best.s.y },
        actorIds: [`firefly:${best.s.id}`],
        worldObjectId: best.s.id
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const duration = 9.5 + rng() * 3.8;
    // Female Lampyris noctiluca perch on low stems & emit steady pulsing yellow-green glow!
    const beacons = [
      { dx: -14 + rng() * 8, dy: -4 + rng() * 8, phaseOffset: rng() * Math.PI * 2 },
      { dx: 12 + rng() * 14, dy: 4 + rng() * 10, phaseOffset: rng() * Math.PI * 2 },
      { dx: -4 + rng() * 16, dy: -12 + rng() * 8, phaseOffset: rng() * Math.PI * 2 }
    ];
    let elapsed = 0;

    return {
      definitionId: 'ME-022',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => 'glowing',
      getElapsedSeconds: () => elapsed,
      start() {
        return emptyTick(false);
      },
      update(dt) {
        elapsed += dt;
        if (elapsed >= duration) return emptyTick(true, false);

        const envelope =
          elapsed < 1.2
            ? elapsed / 1.2
            : elapsed > duration - 1.6
              ? Math.max(0, (duration - elapsed) / 1.6)
              : 1;

        const visuals: MicroActorVisual[] = beacons.map((b, idx) => {
          const pulse = 0.52 + 0.48 * Math.sin(elapsed * 2.1 + b.phaseOffset);
          return {
            id: `${ownerId}_glow_${idx}`,
            kind: 'firefly_signal',
            x: binding.anchor.x + b.dx + Math.sin(elapsed * 0.9 + idx) * 2,
            y: binding.anchor.y + b.dy,
            facing: 's',
            clip: 'glow',
            liftPx: 8 + (idx % 2) * 5,
            alpha: envelope * pulse,
            extra: { pulse }
          };
        });

        return {
          ...emptyTick(false),
          visuals,
          waypoints: [{ label: 'Glühwürmchen-Signal', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-070 – Fliegen am Fallobst (Ereigniskette A: nutzt gealterte ME-007 Äpfel oder Fallobst-Spots!)
// =============================================================================================

export const FALLEN_APPLE_FERMENT_AGE_SECONDS = 20;

const ME_070_FRUIT_FLIES: MicroEventDefinition = {
  id: 'ME-070',
  title: 'Fliegen am Fallobst',
  category: 'micro',
  eventKind: 'environmental',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  species: ['fruit_flies'],
  requiredWorldObjects: ['fallen_apples'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['fruitResource'],
  weight: 1.2,
  cooldownSeconds: 135,
  maxDurationSeconds: 14,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['scene_exit'],
  flags: {
    interruptible: true,
    playerReactive: true,
    persistentEffect: false
  },

  evaluateSpecific(ctx, force): ConditionEvalResult {
    // Chain A: Prefer aged/bruised fallen apples created by ME-007, then static fallen_apples spots
    const eligibleFallenApples = ctx.world
      .getFallenApples()
      .filter(
        (a) =>
          force ||
          a.droppedAtNight < ctx.night ||
          (a.ageSeconds ?? 0) >= FALLEN_APPLE_FERMENT_AGE_SECONDS
      )
      .map((a) => ({ id: a.id, x: a.x, y: a.y, fromDynamicDrop: true }));

    const allFruitSources = [
      ...eligibleFallenApples,
      ...ctx.world.habitats.fruitSpots.map((s) => ({
        id: s.id,
        x: s.x,
        y: s.y,
        fromDynamicDrop: false
      }))
    ];

    if (allFruitSources.length === 0) {
      const hasFreshApple = ctx.world.getFallenApples().length > 0;
      return {
        eligible: false,
        failedReasons: [
          hasFreshApple
            ? 'Fallobst noch zu frisch (noch nicht angegoren)'
            : 'Kein geeignetes Fallobst vorhanden'
        ]
      };
    }

    let best: { src: (typeof allFruitSources)[number]; dist: number } | null = null;
    for (const src of allFruitSources) {
      const dist = Math.hypot(src.x - ctx.playerPosition.x, src.y - ctx.playerPosition.y);
      if (!force && dist > 310) continue;
      if (!best || dist < best.dist) best = { src, dist };
    }

    if (!best) {
      return { eligible: false, failedReasons: ['Kein Fallobst in Beobachtungsreichweite'] };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.src.x, y: best.src.y },
        actorIds: [`flies:${best.src.id}`],
        worldObjectId: best.src.id,
        meta: { fromDynamicDrop: best.src.fromDynamicDrop }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const duration = 9.5 + rng() * 3.5;
    let elapsed = 0;
    let scatterLevel = 0; // 0 = hovering on fruit, 1 = scattered upward
    let wasDisturbed = false;
    let returnedAfterDisturbance = false;
    let buzzCooldown = 0;
    let phase: 'orbiting_fruit' | 'scattered' | 'returning' = 'orbiting_fruit';

    return {
      definitionId: 'ME-070',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () =>
        wasDisturbed && returnedAfterDisturbance
          ? 'disturbed_and_returned'
          : phase,
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_buzz_0`,
              kind: 'fly_buzz',
              x: binding.anchor.x,
              y: binding.anchor.y,
              intensity: 0.24,
              range: 155,
              category: 'neutral',
              hearingKind: 'prey_rustle',
              soundClass: 'environmental',
              variant: Math.floor(rng() * 3)
            }
          ],
          scents: [
            {
              id: `${ownerId}_fruit_scent`,
              sourceId: binding.worldObjectId ?? ownerId,
              label: 'Fallobst (Insektenaktivität)',
              species: 'fallen_apple',
              x: binding.anchor.x,
              y: binding.anchor.y,
              radius: 155,
              strength: 0.5,
              ttlSeconds: 10
            }
          ],
          waypoints: [{ label: 'Fallobst-Fliegen', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        buzzCooldown = Math.max(0, buzzCooldown - dt);
        const sounds: MicroSoundEvent[] = [];

        const dist = Math.hypot(
          ctx.playerPosition.x - binding.anchor.x,
          ctx.playerPosition.y - binding.anchor.y
        );

        if (dist < 64) {
          if (phase !== 'scattered' && buzzCooldown <= 0) {
            buzzCooldown = 2.0;
            sounds.push({
              id: `${ownerId}_buzz_scatter_${Math.round(elapsed * 10)}`,
              kind: 'fly_buzz',
              x: binding.anchor.x,
              y: binding.anchor.y,
              intensity: 0.34,
              range: 185,
              category: 'interesting',
              hearingKind: 'prey_rustle',
              soundClass: 'environmental',
              variant: Math.floor(rng() * 3)
            });
          }
          wasDisturbed = true;
          phase = 'scattered';
          scatterLevel = Math.min(1, scatterLevel + dt * 3.8);
        } else if (dist > 78 && scatterLevel > 0.05) {
          phase = 'returning';
          scatterLevel = Math.max(0, scatterLevel - dt * 1.4);
          if (scatterLevel <= 0.08) {
            phase = 'orbiting_fruit';
            if (wasDisturbed) returnedAfterDisturbance = true;
          }
        } else if (scatterLevel <= 0.05) {
          phase = 'orbiting_fruit';
        }

        if (elapsed >= duration) {
          return { ...emptyTick(true, false), sounds };
        }

        const fade = elapsed > duration - 1.2 ? Math.max(0, (duration - elapsed) / 1.2) : 1;
        return {
          ...emptyTick(false),
          sounds,
          visuals: [
            {
              id: `${ownerId}_flies`,
              kind: 'fruit_flies',
              x: binding.anchor.x,
              y: binding.anchor.y,
              facing: 's',
              clip: phase,
              liftPx: 6 + scatterLevel * 24,
              alpha: fade,
              extra: {
                t: elapsed,
                scatter: scatterLevel
              }
            }
          ],
          waypoints: [{ label: 'Fallobst-Fliegen', x: binding.anchor.x, y: binding.anchor.y, kind: 'waypoint' }]
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_B_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_016_ROLLING_WOODLOUSE,
  ME_019_EARWIG_WARNING,
  ME_020_SNAIL_WITHDRAW,
  ME_022_FIREFLIES,
  ME_070_FRUIT_FLIES
];
