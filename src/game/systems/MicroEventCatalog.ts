import { GRASS_SNAKE } from './GrassSnakeEncounter';
import { SLOW_WORM } from './SlowWormEncounter';
import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import {
  computeLookAt,
  findNearestMicroShelter,
  stepMicroMoveTo
} from './MicroEventActions';
import { PAKET_A_MICRO_EVENTS } from './MicroEventPaketA';
import { PAKET_B_MICRO_EVENTS } from './MicroEventPaketB';
import { PAKET_D_MICRO_EVENTS } from './MicroEventPaketD';
import { PAKET_E_MICRO_EVENTS } from './MicroEventPaketE';
import { PAKET_F_MICRO_EVENTS } from './MicroEventPaketF';
import { PAKET_G_MICRO_EVENTS } from './MicroEventPaketG';
import { PAKET_H_MICRO_EVENTS } from './MicroEventPaketH';
import { PAKET_I_MICRO_EVENTS } from './MicroEventPaketI';
import { PAKET_K_MICRO_EVENTS } from './MicroEventPaketK';
import { PAKET_J_MICRO_EVENTS } from './MicroEventPaketJ';
import { DOG_PUDDLE_MICRO_EVENTS } from './MicroEventDogPuddle';
import type {
  ConditionEvalResult,
  MicroActorVisual,
  MicroBonusPrey,
  MicroEventBinding,
  MicroEventDefinition,
  MicroEventInstance,
  MicroEventRegistry,
  MicroEventTickOutput,
  MicroScentEmission,
  MicroSoundEvent,
  MicroWaypointDebug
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
// ME-001 – Das scharrende Huhn (Dusk / Dawn on open soil at chicken coop; uncovers real beetle!)
// =============================================================================================

const ME_001_SCRATCHING_HEN: MicroEventDefinition = {
  id: 'ME-001',
  title: 'Das scharrende Huhn',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, createsResource: true, consumesResource: true },
  species: ['hen', 'ground_beetle'],
  requiredWorldObjects: ['chicken_coop', 'open_soil'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn', 'rain_night'],
  timePhases: ['DUSK', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['chicken_coop', 'open_soil'],
  weight: 1.15,
  cooldownSeconds: 180,
  maxDurationSeconds: 13,
  repeatable: true,
  maxPlayerDistancePx: 360,
  abortConditions: ['story_event_started', 'coop_closed', 'fox_nearby'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    if (ctx.world.isStoryEventRunning()) failedReasons.push('Story-Event aktiv');
    if (!force && ctx.world.isCoopClosed()) failedReasons.push('Hühnerstall geschlossen');
    const roost = ctx.world.henRoostPoints[1] ?? ctx.world.coopPosition;
    if (!roost) failedReasons.push('Kein Hühnerstall vorhanden');
    const bonusId = `me001_beetle_n${ctx.night}`;
    const alreadyConsumed = ctx.world.wasBonusPreyConsumed(bonusId);
    if (!force && alreadyConsumed) failedReasons.push('Bonus-Käfer dieser Nacht bereits gefressen');

    const binding: MicroEventBinding | undefined = roost
      ? {
          anchor: { x: roost.x, y: roost.y + 10 },
          actorIds: ['coop_hen_micro'],
          worldObjectId: 'chicken_coop',
          meta: { roost, bonusId: force ? `me001_beetle_qa_${Math.round(ctx.elapsedNightMinutes * 10)}` : bonusId }
        }
      : undefined;

    return {
      eligible: failedReasons.length === 0 && Boolean(binding),
      failedReasons,
      binding
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const roost = (binding.meta?.roost as WorldPoint | undefined) ?? binding.anchor;
    const bonusId = String(binding.meta?.bonusId ?? `me001_beetle_${ownerId}`);
    const scratchSpot: WorldPoint = { x: roost.x - 14 + rng() * 28, y: roost.y + 18 + rng() * 14 };
    const fleeDir = rng() < 0.5 ? -1 : 1;
    const beetleEscape: WorldPoint = { x: scratchSpot.x + fleeDir * 56, y: scratchSpot.y + 16 };
    const henCatchesBeetle = rng() < 0.58;

    let phase: 'approach' | 'scratch' | 'chase' | 'return' = 'approach';
    let elapsed = 0;
    let phaseTime = 0;
    let henPos: WorldPoint = { ...roost };
    let henFacing: Direction8 = 's';
    let scratchSoundsEmitted = 0;
    let dustVisible = false;
    let beetle: MicroBonusPrey | null = null;
    let beetleOutcome: 'active' | 'eaten_by_hen' | 'escaped' | 'eaten_by_player' = 'active';
    let stuckSec = 0;

    const buildOutput = (
      sounds: MicroSoundEvent[],
      scents: MicroScentEmission[],
      done: boolean,
      aborted = false
    ): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        {
          id: `${ownerId}_hen`,
          kind: 'hen',
          x: henPos.x,
          y: henPos.y,
          facing: henFacing,
          clip: phase === 'scratch' ? 'peck' : phase === 'chase' ? 'walk' : phase === 'return' ? 'walk' : 'walk',
          liftPx: phase === 'scratch' ? Math.abs(Math.sin(phaseTime * 10)) * 2 : 0,
          alpha: 1
        }
      ];
      if (dustVisible) {
        visuals.push({
          id: `${ownerId}_dust`,
          kind: 'dust_puff',
          x: scratchSpot.x,
          y: scratchSpot.y + 2,
          facing: 's',
          clip: 'dust',
          liftPx: 0,
          alpha: 0.7
        });
      }
      if (beetle && beetle.available && !beetle.consumed) {
        visuals.push({
          id: beetle.id,
          kind: 'bonus_beetle',
          x: beetle.x,
          y: beetle.y,
          facing: beetle.facing,
          clip: beetle.clip,
          liftPx: 0,
          alpha: 1
        });
      }

      const waypoints: MicroWaypointDebug[] = [
        { label: 'Scharrplatz', x: scratchSpot.x, y: scratchSpot.y, kind: 'waypoint' },
        { label: 'Käfer-Flucht', x: beetleEscape.x, y: beetleEscape.y, kind: 'shelter' }
      ];

      return {
        sounds,
        scents,
        visuals,
        waypoints,
        bonusPrey: beetle && beetle.available && !beetle.consumed ? beetle : null,
        done,
        aborted,
        worldChanged: false
      };
    };

    return {
      definitionId: 'ME-001',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => `${phase}(${beetleOutcome})`,
      getElapsedSeconds: () => elapsed,
      onBonusPreyConsumed(preyId) {
        if (beetle && beetle.id === preyId) {
          beetle.consumed = true;
          beetle.available = false;
          beetleOutcome = 'eaten_by_player';
          phase = 'return';
          phaseTime = 0;
        }
      },
      start() {
        return buildOutput([], [], false);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        const scents: MicroScentEmission[] = [];
        dustVisible = false;

        if (ctx.world.isStoryEventRunning()) {
          return emptyTick(false, true);
        }

        if (phase === 'approach') {
          const mv = stepMicroMoveTo(henPos, scratchSpot, 42, dt, henFacing, ctx.world.solidColliders, {
            playerPos: ctx.playerPosition,
            stuckSeconds: stuckSec
          });
          henPos = { x: mv.x, y: mv.y };
          henFacing = mv.facing;
          stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
          if (mv.arrived || phaseTime > 2.4) {
            phase = 'scratch';
            phaseTime = 0;
            stuckSec = 0;
          }
        } else if (phase === 'scratch') {
          dustVisible = true;
          if (scratchSoundsEmitted < 3 && phaseTime >= scratchSoundsEmitted * 0.72) {
            scratchSoundsEmitted += 1;
            sounds.push({
              id: `${ownerId}_scratch_${scratchSoundsEmitted}`,
              kind: 'hen_scratch',
              x: henPos.x,
              y: henPos.y,
              intensity: 0.45,
              range: 240,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            });
          }
          if (phaseTime >= 2.2) {
            // Expose ONE non-duplicated ground beetle!
            if (!ctx.world.wasBonusPreyConsumed(bonusId)) {
              beetle = {
                id: bonusId,
                ownerEventId: ownerId,
                foodType: 'ground_beetle',
                x: scratchSpot.x + fleeDir * 10,
                y: scratchSpot.y + 4,
                facing: fleeDir > 0 ? 'e' : 'w',
                clip: 'run',
                available: true,
                consumed: false
              };
              scents.push({
                id: `${ownerId}_beetle_scent`,
                sourceId: bonusId,
                label: 'Freigelegter Laufkäfer',
                species: 'ground_beetle',
                x: beetle.x,
                y: beetle.y,
                radius: 175,
                strength: 0.75,
                ttlSeconds: 5.5
              });
            }
            phase = 'chase';
            phaseTime = 0;
          }
        } else if (phase === 'chase') {
          if (!beetle || !beetle.available || beetle.consumed) {
            phase = 'return';
            phaseTime = 0;
          } else {
            // Beetle flees away from hen
            const bmv = stepMicroMoveTo(
              beetle,
              beetleEscape,
              henCatchesBeetle ? 26 : 44,
              dt,
              beetle.facing,
              ctx.world.solidColliders,
              { arrivalRadius: 5, actorRadius: 4 }
            );
            beetle.x = bmv.x;
            beetle.y = bmv.y;
            beetle.facing = bmv.facing;

            // Hen orients and pursues beetle
            const hmv = stepMicroMoveTo(henPos, beetle, 56, dt, henFacing, ctx.world.solidColliders, {
              arrivalRadius: 11,
              playerPos: ctx.playerPosition,
              stuckSeconds: stuckSec
            });
            henPos = { x: hmv.x, y: hmv.y };
            henFacing = computeLookAt(henPos, beetle, henFacing);
            stuckSec = hmv.movedDist < 0.2 ? stuckSec + dt : 0;

            if (hmv.arrived && henCatchesBeetle) {
              // Outcome 1: Hen catches and eats the beetle (resource competition!)
              beetle.available = false;
              beetle.consumed = true;
              ctx.world.markBonusPreyConsumed(beetle.id);
              beetleOutcome = 'eaten_by_hen';
              sounds.push({
                id: `${ownerId}_peck_eat`,
                kind: 'hen_soft_cluck',
                x: henPos.x,
                y: henPos.y,
                intensity: 0.5,
                range: 260,
                category: 'interesting',
                hearingKind: 'prey_rustle'
              });
              phase = 'return';
              phaseTime = 0;
            } else if (bmv.arrived || phaseTime >= 3.2) {
              // Outcome 2: Beetle escapes into nearby vegetation
              beetle.available = false;
              beetleOutcome = 'escaped';
              phase = 'return';
              phaseTime = 0;
            }
          }
        } else if (phase === 'return') {
          const mv = stepMicroMoveTo(henPos, roost, 44, dt, henFacing, ctx.world.solidColliders, {
            playerPos: ctx.playerPosition,
            stuckSeconds: stuckSec
          });
          henPos = { x: mv.x, y: mv.y };
          henFacing = mv.facing;
          stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
          if (mv.arrived || phaseTime >= 3.0) {
            return buildOutput(sounds, scents, true);
          }
        }

        return buildOutput(sounds, scents, false);
      },
      abort() {
        if (beetle) beetle.available = false;
      },
      cleanup() {
        if (beetle) beetle.available = false;
      }
    };
  }
};

// =============================================================================================
// ME-002 – Der aufmerksame Hund (Resting dog lifts head, orients, sniffs/listens, returns to rest
//          OR hands off cleanly to normal dog threat AI if hedgehog is spotted exposed!)
// =============================================================================================

const ME_002_ATTENTIVE_DOG: MicroEventDefinition = {
  id: 'ME-002',
  title: 'Der aufmerksame Hund',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'common',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['dog'],
  requiredWorldObjects: ['doghouse'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['dog_yard'],
  weight: 1.1,
  cooldownSeconds: 150,
  maxDurationSeconds: 8.5,
  repeatable: true,
  maxPlayerDistancePx: 360,
  abortConditions: ['story_event_started', 'dog_alerted_by_threat'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    const dog = ctx.world.dog;
    if (!dog) {
      failedReasons.push('Kein Hofhund vorhanden');
      return { eligible: false, failedReasons };
    }
    if (ctx.world.isStoryEventRunning() || dog.isUnderStoryOverride()) {
      failedReasons.push('Hund durch Story-Event belegt');
    }
    if (!force && dog.getState() !== 'sleeping') {
      failedReasons.push(`Hund ruht nicht (${dog.getState()})`);
    }

    const pos = dog.getPosition();
    return {
      eligible: failedReasons.length === 0,
      failedReasons,
      binding: {
        anchor: pos,
        actorIds: [dog.id],
        worldObjectId: dog.id
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    let elapsed = 0;
    let phase: 'lift_head' | 'listen' | 'settle' = 'lift_head';
    let sniffSoundDone = false;
    const listenDuration = 2.4 + rng() * 1.8;
    let lookTarget: WorldPoint = {
      x: binding.anchor.x + (rng() < 0.5 ? -80 : 80),
      y: binding.anchor.y - 60
    };
    let dogClaimed = false;

    return {
      definitionId: 'ME-002',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        const dog = ctx.world.dog;
        if (!dog || !dog.beginStoryOverride(ownerId)) {
          return emptyTick(false, true);
        }
        dogClaimed = true;
        // Orient slightly toward hedgehog if nearby, otherwise a subtle ambient yard sound
        const distPlayer = Math.hypot(
          ctx.playerPosition.x - binding.anchor.x,
          ctx.playerPosition.y - binding.anchor.y
        );
        if (distPlayer < 220) {
          lookTarget = { ...ctx.playerPosition };
        }
        const facing = computeLookAt(dog.getPosition(), lookTarget, 'w');
        dog.applyStoryPose({ x: dog.getPosition().x, y: dog.getPosition().y, facing, anim: 'wake', barking: false }, 0);
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_wake`,
              kind: 'dog_wake',
              x: binding.anchor.x,
              y: binding.anchor.y,
              intensity: 0.35,
              range: 240,
              category: 'potential_threat',
              hearingKind: 'dog_movement'
            }
          ],
          waypoints: [{ label: 'Geräuschrichtung', x: lookTarget.x, y: lookTarget.y, kind: 'waypoint' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        const dog = ctx.world.dog;
        if (!dog || !dogClaimed || ctx.world.isStoryEventRunning()) {
          return emptyTick(false, true);
        }

        const pos = dog.getPosition();
        const facing = computeLookAt(pos, lookTarget, 'w');
        const sounds: MicroSoundEvent[] = [];

        if (phase === 'lift_head') {
          dog.applyStoryPose({ x: pos.x, y: pos.y, facing, anim: 'wake', barking: false }, dt);
          if (elapsed >= 0.9) {
            phase = 'listen';
          }
        } else if (phase === 'listen') {
          dog.applyStoryPose({ x: pos.x, y: pos.y, facing, anim: 'idle', barking: false }, dt);
          if (!sniffSoundDone && elapsed >= 1.3) {
            sniffSoundDone = true;
            sounds.push({
              id: `${ownerId}_sniff`,
              kind: 'dog_sniff',
              x: pos.x,
              y: pos.y,
              intensity: 0.32,
              range: 220,
              category: 'potential_threat',
              hearingKind: 'dog_movement'
            });
          }

          // If the hedgehog walks exposed right in front of the listening dog, hand over to real threat AI!
          const distPlayer = Math.hypot(ctx.playerPosition.x - pos.x, ctx.playerPosition.y - pos.y);
          if (!ctx.playerInCover && distPlayer <= 102) {
            dog.endStoryOverride(ownerId);
            dogClaimed = false;
            dog.forceDetectPlayer(ctx.playerPosition.x, ctx.playerPosition.y);
            return emptyTick(true, false);
          }

          if (elapsed >= 0.9 + listenDuration) {
            phase = 'settle';
          }
        } else {
          dog.applyStoryPose({ x: pos.x, y: pos.y, facing: 'w', anim: 'lie', barking: false }, dt);
          if (elapsed >= 0.9 + listenDuration + 1.1) {
            return emptyTick(true, false);
          }
        }

        return {
          ...emptyTick(false),
          sounds,
          waypoints: [{ label: 'Hund lauscht', x: lookTarget.x, y: lookTarget.y, kind: 'waypoint' }]
        };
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
// ME-003 – Der flüchtende Käfer (Reactive! Real ground_beetle flees to real rock/log/bush cover!)
// =============================================================================================

const ME_003_FLEEING_BEETLE: MicroEventDefinition = {
  id: 'ME-003',
  title: 'Der flüchtende Käfer',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'common',
  triggerMode: 'reactive',
  flags: { interruptible: true, playerReactive: true },
  species: ['ground_beetle', 'hedgehog'],
  requiredWorldObjects: ['ground_beetle', 'micro_shelter'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['deadwood', 'leaf_litter'],
  weight: 1.4,
  cooldownSeconds: 22,
  maxDurationSeconds: 6,
  repeatable: true,
  maxPlayerDistancePx: 140,
  abortConditions: ['beetle_consumed_by_player', 'shelter_unreachable'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    const beetles = ctx.world
      .getLivePrey()
      .filter((p) => p.type === 'ground_beetle' && p.available);

    if (beetles.length === 0) {
      failedReasons.push('Kein aktiver Laufkäfer verfügbar');
      return { eligible: false, failedReasons };
    }

    const triggerDist = force ? 600 : 88;
    let best: {
      beetle: (typeof beetles)[number];
      shelter: NonNullable<ReturnType<typeof findNearestMicroShelter>>;
      distToPlayer: number;
    } | null = null;

    for (const b of beetles) {
      const dp = Math.hypot(b.x - ctx.playerPosition.x, b.y - ctx.playerPosition.y);
      if (dp > triggerDist) continue;
      if (!ctx.actors.canReserve(`food:${b.id}`, 'micro:ME-003', 300)) continue;
      const shelter = findNearestMicroShelter(
        b,
        ctx.world.habitats.microShelters,
        24,
        150,
        ctx.playerPosition
      );
      if (!shelter) continue;
      if (!best || dp < best.distToPlayer) {
        best = { beetle: b, shelter, distToPlayer: dp };
      }
    }

    if (!best) {
      failedReasons.push('Kein Laufkäfer nahe Spieler + erreichbarem Versteck');
      return { eligible: false, failedReasons };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.beetle.x, y: best.beetle.y },
        actorIds: [`food:${best.beetle.id}`],
        worldObjectId: best.beetle.id,
        targetPoint: { x: best.shelter.x, y: best.shelter.y },
        meta: { beetleId: best.beetle.id, shelter: best.shelter }
      }
    };
  },

  createInstance(binding, _rng, ownerId): MicroEventInstance {
    const beetleId = String(binding.meta?.beetleId ?? binding.worldObjectId ?? '');
    const shelter = binding.targetPoint ?? binding.anchor;
    let pos: WorldPoint = { ...binding.anchor };
    let facing: Direction8 = 'e';
    let elapsed = 0;
    let stuckSec = 0;
    let phase: 'sprint_to_shelter' | 'entered_shelter' = 'sprint_to_shelter';

    return {
      definitionId: 'ME-003',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        facing = computeLookAt(pos, shelter, 'e');
        ctx.world.overridePreyPose(beetleId, pos.x, pos.y, facing, 'run');
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_scurry`,
              kind: 'beetle_scurry',
              x: pos.x,
              y: pos.y,
              intensity: 0.34,
              range: 140,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            }
          ],
          waypoints: [{ label: 'Käfer-Versteck', x: shelter.x, y: shelter.y, kind: 'shelter' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        // Player ate the beetle before it reached cover -> clean exit, zero duplication!
        if (!ctx.world.isPreyAvailable(beetleId)) {
          return emptyTick(true, false);
        }

        const mv = stepMicroMoveTo(pos, shelter, 72, dt, facing, ctx.world.solidColliders, {
          arrivalRadius: 12,
          actorRadius: 3,
          stuckSeconds: stuckSec
        });
        pos = { x: mv.x, y: mv.y };
        facing = mv.facing;
        stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
        ctx.world.overridePreyPose(beetleId, pos.x, pos.y, facing, 'run');

        if (mv.arrived || stuckSec >= 1.3) {
          phase = 'entered_shelter';
          if (mv.arrived) {
            ctx.world.hidePreyTemporarily(beetleId, 18);
          } else {
            ctx.world.clearPreyOverride(beetleId);
          }
          return emptyTick(true, false);
        }

        return {
          ...emptyTick(false),
          waypoints: [{ label: 'Käfer-Versteck', x: shelter.x, y: shelter.y, kind: 'shelter' }]
        };
      },
      abort(_reason, ctx) {
        ctx.world.clearPreyOverride(beetleId);
      },
      cleanup(ctx) {
        ctx.world.clearPreyOverride(beetleId);
      }
    };
  }
};

// =============================================================================================
// ME-005 – Die flüchtende Maus (Emerges from hedge, pauses, dashes across open area into cover,
//          emitting real spatial rustle + rodent scent trail!)
// =============================================================================================

const ME_005_FLEEING_MOUSE: MicroEventDefinition = {
  id: 'ME-005',
  title: 'Die flüchtende Maus',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'common',
  triggerMode: 'ambient',
  flags: { interruptible: true },
  species: ['mouse'],
  requiredWorldObjects: ['hedge_crossing'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['hedge'],
  weight: 1.35,
  cooldownSeconds: 130,
  maxDurationSeconds: 7,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['timeout'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const crossings = ctx.world.habitats.hedgeCrossings;
    if (crossings.length === 0) {
      return { eligible: false, failedReasons: ['Kein Hecken-Übergang in Welt vorhanden'] };
    }

    let best: { c: (typeof crossings)[number]; dist: number } | null = null;
    for (const c of crossings) {
      const midX = (c.from.x + c.to.x) / 2;
      const midY = (c.from.y + c.to.y) / 2;
      const d = Math.hypot(midX - ctx.playerPosition.x, midY - ctx.playerPosition.y);
      if (!force && (d < 45 || d > 340)) continue;
      if (!best || d < best.dist) best = { c, dist: d };
    }

    if (!best) {
      return { eligible: false, failedReasons: ['Kein Deckungs-Übergang in Beobachtungsdistanz'] };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { ...best.c.from },
        actorIds: ['ambient_mouse'],
        worldObjectId: best.c.id,
        targetPoint: { ...best.c.to },
        meta: { from: best.c.from, to: best.c.to }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const reverse = rng() < 0.5;
    const rawFrom = (binding.meta?.from as WorldPoint | undefined) ?? binding.anchor;
    const rawTo = (binding.meta?.to as WorldPoint | undefined) ?? binding.targetPoint ?? binding.anchor;
    const from = reverse ? rawTo : rawFrom;
    const to = reverse ? rawFrom : rawTo;

    let pos: WorldPoint = { ...from };
    let facing = computeLookAt(from, to, 'e');
    let elapsed = 0;
    let phase: 'emerge_pause' | 'dash' | 'vanish' = 'emerge_pause';
    let stuckSec = 0;
    let dashSoundEmitted = false;

    return {
      definitionId: 'ME-005',
      ownerId,
      actorIds: binding.actorIds,
      anchor: from,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_hedge_in`,
              kind: 'hedge_rustle',
              x: from.x,
              y: from.y,
              intensity: 0.42,
              range: 240,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            }
          ],
          scents: [
            {
              id: `${ownerId}_scent_start`,
              sourceId: `${ownerId}_mouse_trail`,
              label: 'Maus-Duftspur',
              species: 'mouse',
              x: from.x,
              y: from.y,
              radius: 165,
              strength: 0.6,
              ttlSeconds: 11
            }
          ],
          visuals: [
            {
              id: `${ownerId}_mouse`,
              kind: 'wood_mouse',
              x: pos.x,
              y: pos.y,
              facing,
              clip: 'idle',
              liftPx: 0,
              alpha: 0.9,
              scale: 0.62
            }
          ],
          waypoints: [
            { label: 'Maus-Start', x: from.x, y: from.y, kind: 'waypoint' },
            { label: 'Maus-Deckung', x: to.x, y: to.y, kind: 'shelter' }
          ]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        const sounds: MicroSoundEvent[] = [];
        const scents: MicroScentEmission[] = [];

        if (phase === 'emerge_pause') {
          if (elapsed >= 0.75) {
            phase = 'dash';
            sounds.push({
              id: `${ownerId}_squeak`,
              kind: 'mouse_squeak',
              x: pos.x,
              y: pos.y,
              intensity: 0.46,
              range: 240,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            });
          }
        } else if (phase === 'dash') {
          const mv = stepMicroMoveTo(pos, to, 126, dt, facing, ctx.world.solidColliders, {
            arrivalRadius: 10,
            actorRadius: 5,
            playerPos: ctx.playerPosition,
            stuckSeconds: stuckSec
          });
          pos = { x: mv.x, y: mv.y };
          facing = mv.facing;
          stuckSec = mv.movedDist < 0.25 ? stuckSec + dt : 0;

          if (!dashSoundEmitted && elapsed >= 1.1) {
            dashSoundEmitted = true;
            sounds.push({
              id: `${ownerId}_steps`,
              kind: 'marten_steps',
              x: pos.x,
              y: pos.y,
              intensity: 0.35,
              range: 200,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            });
            scents.push({
              id: `${ownerId}_scent_mid`,
              sourceId: `${ownerId}_mouse_trail`,
              label: 'Frische Maus-Spur',
              species: 'mouse',
              x: pos.x,
              y: pos.y,
              radius: 175,
              strength: 0.72,
              ttlSeconds: 14
            });
          }

          if (mv.arrived || stuckSec >= 1.1) {
            phase = 'vanish';
            sounds.push({
              id: `${ownerId}_hedge_out`,
              kind: 'hedge_rustle',
              x: pos.x,
              y: pos.y,
              intensity: 0.44,
              range: 240,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            });
            return { ...emptyTick(true, false), sounds, scents };
          }
        }

        return {
          sounds,
          scents,
          visuals: [
            {
              id: `${ownerId}_mouse`,
              kind: 'wood_mouse',
              x: pos.x,
              y: pos.y,
              facing,
              clip: phase === 'dash' ? 'hop' : 'idle',
              liftPx: 0,
              alpha: 1,
              scale: 0.62
            }
          ],
          waypoints: [
            { label: 'Maus-Start', x: from.x, y: from.y, kind: 'waypoint' },
            { label: 'Maus-Deckung', x: to.x, y: to.y, kind: 'shelter' }
          ],
          bonusPrey: null,
          done: false,
          aborted: false,
          worldChanged: false
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-006 – Der kletternde Marder (Nocturnal stone marten climbs stone wall/terrace/tree!)
// =============================================================================================

const ME_006_CLIMBING_MARTEN: MicroEventDefinition = {
  id: 'ME-006',
  title: 'Der kletternde Marder',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true },
  species: ['marten'],
  requiredWorldObjects: ['stone_wall'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['stone_wall'],
  weight: 1.0,
  cooldownSeconds: 210,
  maxDurationSeconds: 15,
  repeatable: true,
  maxPlayerDistancePx: 380,
  abortConditions: ['story_event_started', 'timeout'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    if (ctx.world.isStoryEventRunning()) failedReasons.push('Story-Event aktiv');

    const structures = ctx.world.habitats.climbStructures;
    if (structures.length === 0) {
      failedReasons.push('Keine Kletterstruktur in Welt vorhanden');
      return { eligible: false, failedReasons };
    }

    let best: { s: (typeof structures)[number]; dist: number } | null = null;
    for (const s of structures) {
      const d = Math.hypot(s.top.x - ctx.playerPosition.x, s.top.y - ctx.playerPosition.y);
      if (!force && d > 380) continue;
      if (!best || d < best.dist) best = { s, dist: d };
    }

    if (!best) {
      failedReasons.push('Keine Mauer/Kletterstruktur in Reichweite');
      return { eligible: false, failedReasons };
    }

    return {
      eligible: failedReasons.length === 0,
      failedReasons,
      binding: {
        anchor: { ...best.s.start },
        actorIds: ['marten_wild'],
        worldObjectId: best.s.id,
        targetPoint: { ...best.s.exit },
        meta: { structure: best.s }
      }
    };
  },

  createInstance(binding, _rng, ownerId): MicroEventInstance {
    const st = binding.meta?.structure as {
      label: string;
      start: WorldPoint;
      top: WorldPoint;
      exit: WorldPoint;
      heightPx: number;
    };

    let pos: WorldPoint = { ...st.start };
    let liftPx = 0;
    let alpha = 0.05;
    let facing = computeLookAt(st.start, st.top, 'e');
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'approach' | 'climb_up' | 'scan' | 'depart' = 'approach';
    let stuckSec = 0;

    return {
      definitionId: 'ME-006',
      ownerId,
      actorIds: binding.actorIds,
      anchor: st.start,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_steps`,
              kind: 'marten_steps',
              x: st.start.x,
              y: st.start.y,
              intensity: 0.38,
              range: 240,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            }
          ],
          visuals: [
            {
              id: `${ownerId}_marten`,
              kind: 'marten',
              x: pos.x,
              y: pos.y,
              facing,
              clip: 'walk',
              liftPx: 0,
              alpha: 0.6
            }
          ],
          waypoints: [
            { label: 'Marder-Anlauf', x: st.start.x, y: st.start.y, kind: 'waypoint' },
            { label: `Kletterpunkt (${st.label})`, x: st.top.x, y: st.top.y, kind: 'waypoint' },
            { label: 'Marder-Abgang', x: st.exit.x, y: st.exit.y, kind: 'shelter' }
          ]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        const scents: MicroScentEmission[] = [];

        if (ctx.world.isStoryEventRunning()) {
          return emptyTick(false, true);
        }

        if (phase === 'approach') {
          alpha = Math.min(1, alpha + dt * 2.5);
          const mv = stepMicroMoveTo(pos, st.top, 64, dt, facing, [], {
            arrivalRadius: 10,
            stuckSeconds: stuckSec
          });
          pos = { x: mv.x, y: mv.y };
          facing = mv.facing;
          stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
          if (mv.arrived || phaseTime > 2.8) {
            phase = 'climb_up';
            phaseTime = 0;
            sounds.push({
              id: `${ownerId}_climb`,
              kind: 'marten_climb',
              x: st.top.x,
              y: st.top.y,
              intensity: 0.56,
              range: 310,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            });
          }
        } else if (phase === 'climb_up') {
          const t = Math.min(1, phaseTime / 1.15);
          liftPx = st.heightPx * t;
          pos.x += (st.top.x - pos.x) * Math.min(1, dt * 6);
          pos.y += (st.top.y - pos.y) * Math.min(1, dt * 6);
          if (t >= 1) {
            phase = 'scan';
            phaseTime = 0;
            scents.push({
              id: `${ownerId}_marten_scent`,
              sourceId: `${ownerId}_marten_scent`,
              label: 'Steinmarder-Witterung',
              species: 'marten',
              x: st.top.x,
              y: st.top.y,
              radius: 205,
              strength: 0.65,
              ttlSeconds: 14
            });
          }
        } else if (phase === 'scan') {
          facing = phaseTime < 0.9 ? 's' : computeLookAt(st.top, st.exit, 'e');
          if (phaseTime >= 1.9) {
            phase = 'depart';
            phaseTime = 0;
          }
        } else if (phase === 'depart') {
          const mv = stepMicroMoveTo(pos, st.exit, 92, dt, facing, [], { arrivalRadius: 10 });
          pos = { x: mv.x, y: mv.y };
          facing = mv.facing;
          alpha = Math.max(0, 1 - phaseTime / 1.6);
          if (mv.arrived || alpha <= 0.04 || phaseTime >= 2.4) {
            sounds.push({
              id: `${ownerId}_leave`,
              kind: 'marten_escape_rustle',
              x: pos.x,
              y: pos.y,
              intensity: 0.44,
              range: 260,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            });
            return { ...emptyTick(true, false), sounds, scents };
          }
        }

        const clip =
          phase === 'climb_up'
            ? 'jump'
            : phase === 'scan'
              ? 'idle'
              : phase === 'depart'
                ? 'run'
                : 'walk';

        return {
          sounds,
          scents,
          visuals: [
            {
              id: `${ownerId}_marten`,
              kind: 'marten',
              x: pos.x,
              y: pos.y,
              facing,
              clip,
              liftPx,
              alpha
            }
          ],
          waypoints: [
            { label: 'Marder-Anlauf', x: st.start.x, y: st.start.y, kind: 'waypoint' },
            { label: `Kletterpunkt (${st.label})`, x: st.top.x, y: st.top.y, kind: 'waypoint' },
            { label: 'Marder-Abgang', x: st.exit.x, y: st.exit.y, kind: 'shelter' }
          ],
          bonusPrey: null,
          done: false,
          aborted: false,
          worldChanged: false
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-007 – Der fallende Apfel (Ripe fruit drops from real apple tree -> persistent world object!)
// =============================================================================================

const ME_007_FALLING_APPLE: MicroEventDefinition = {
  id: 'ME-007',
  title: 'Der fallende Apfel',
  category: 'micro',
  eventKind: 'resourceCreation',
  rarity: 'seasonal',
  triggerMode: 'ambient',
  flags: { interruptible: false, persistentEffect: true, createsResource: true },
  species: ['apple_tree'],
  requiredWorldObjects: ['apple_tree'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['apple_tree'],
  weight: 1.05,
  cooldownSeconds: 180,
  maxDurationSeconds: 3.5,
  repeatable: true,
  maxPlayerDistancePx: 350,
  abortConditions: ['no_ripe_fruit'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const trees = ctx.world.habitats.appleTrees;
    if (trees.length === 0) {
      return { eligible: false, failedReasons: ['Kein Apfelbaum in Welt vorhanden'] };
    }

    const existingApples = ctx.world.getFallenApples();
    let best: { tree: (typeof trees)[number]; dist: number; count: number } | null = null;
    for (const tree of trees) {
      const count = existingApples.filter((a) => a.treeId === tree.id).length;
      if (count >= 3) continue; // Each tree holds max 3 ripe apples to drop!
      const d = Math.hypot(tree.x - ctx.playerPosition.x, tree.y - ctx.playerPosition.y);
      if (!force && d > 350) continue;
      if (!best || d < best.dist) best = { tree, dist: d, count };
    }

    if (!best) {
      return { eligible: false, failedReasons: ['Kein Apfelbaum mit reifen Früchten in Reichweite'] };
    }

    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.tree.x, y: best.tree.y },
        actorIds: [`tree:${best.tree.id}`],
        worldObjectId: best.tree.id,
        meta: { tree: best.tree, slotIndex: best.count }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const tree = (binding.meta?.tree as { id: string; x: number; y: number } | undefined) ?? {
      id: 'tree_apple',
      x: binding.anchor.x,
      y: binding.anchor.y
    };
    const slotIndex = Number(binding.meta?.slotIndex ?? 0);
    const angle = (slotIndex * 2.1 + rng() * 0.9) % (Math.PI * 2);
    const radius = 18 + rng() * 18;
    const landX = Math.round(tree.x + Math.cos(angle) * radius);
    const landY = Math.round(tree.y + 4 + Math.sin(angle) * (radius * 0.55));
    const appleId = `fallen_apple_${tree.id}_${slotIndex}`;

    let elapsed = 0;
    let phase: 'falling' | 'bounce' | 'landed' = 'falling';
    let liftPx = 62;
    let thudDone = false;

    return {
      definitionId: 'ME-007',
      ownerId,
      actorIds: binding.actorIds,
      anchor: { x: landX, y: landY },
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          visuals: [
            {
              id: appleId,
              kind: 'falling_apple',
              x: landX,
              y: landY,
              facing: 's',
              clip: 'fall',
              liftPx,
              alpha: 1
            }
          ],
          waypoints: [{ label: 'Apfel-Fallpunkt', x: landX, y: landY, kind: 'waypoint' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        const sounds: MicroSoundEvent[] = [];
        const scents: MicroScentEmission[] = [];
        let worldChanged = false;

        if (phase === 'falling') {
          const t = Math.min(1, elapsed / 0.58);
          liftPx = Math.max(0, 62 * (1 - t * t));
          if (t >= 1) {
            phase = 'bounce';
            if (!thudDone) {
              thudDone = true;
              sounds.push({
                id: `${ownerId}_thud`,
                kind: 'apple_thud',
                x: landX,
                y: landY,
                intensity: 0.62,
                range: 340,
                category: 'interesting',
                hearingKind: 'prey_rustle'
              });
            }
          }
        } else if (phase === 'bounce') {
          const bt = Math.min(1, (elapsed - 0.58) / 0.34);
          liftPx = Math.sin(bt * Math.PI) * 7;
          if (bt >= 1) {
            liftPx = 0;
            phase = 'landed';
            worldChanged = ctx.world.addFallenApple({
              id: appleId,
              treeId: tree.id,
              x: landX,
              y: landY,
              droppedAtNight: ctx.night
            });
            scents.push({
              id: `${ownerId}_apple_scent`,
              sourceId: appleId,
              label: 'Fallobst (lockt Laufkäfer an)',
              species: 'fallen_apple',
              x: landX,
              y: landY,
              radius: 145,
              strength: 0.45,
              ttlSeconds: 16
            });
            return {
              sounds,
              scents,
              visuals: [],
              waypoints: [],
              bonusPrey: null,
              done: true,
              aborted: false,
              worldChanged
            };
          }
        }

        return {
          sounds,
          scents,
          visuals: [
            {
              id: appleId,
              kind: 'falling_apple',
              x: landX,
              y: landY,
              facing: 's',
              clip: 'fall',
              liftPx,
              alpha: 1
            }
          ],
          waypoints: [{ label: 'Apfel-Fallpunkt', x: landX, y: landY, kind: 'waypoint' }],
          bonusPrey: null,
          done: false,
          aborted: false,
          worldChanged
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-008 – Der Nachtfalter (Organic erratic moth flight around real lit garden lanterns!)
// =============================================================================================

const ME_008_NIGHT_MOTH: MicroEventDefinition = {
  id: 'ME-008',
  title: 'Der Nachtfalter',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'common',
  triggerMode: 'ambient',
  flags: { interruptible: true },
  species: ['moth'],
  requiredWorldObjects: ['lantern_post'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  timePhases: ['NIGHT', 'DUSK'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['lantern'],
  weight: 1.3,
  cooldownSeconds: 120,
  maxDurationSeconds: 16,
  repeatable: true,
  maxPlayerDistancePx: 360,
  abortConditions: ['daybreak'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const lanterns = ctx.world.habitats.lanterns;
    if (lanterns.length === 0) {
      return { eligible: false, failedReasons: ['Keine Gartenlampe vorhanden'] };
    }
    let best: { l: (typeof lanterns)[number]; dist: number } | null = null;
    for (const l of lanterns) {
      const d = Math.hypot(l.x - ctx.playerPosition.x, l.y - ctx.playerPosition.y);
      if (!force && d > 360) continue;
      if (!best || d < best.dist) best = { l, dist: d };
    }
    if (!best) {
      return { eligible: false, failedReasons: ['Keine eingeschaltete Gartenlampe in Reichweite'] };
    }
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.l.x, y: best.l.y },
        actorIds: [`lantern_moth:${best.l.id}`],
        worldObjectId: best.l.id,
        meta: { lantern: best.l }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const lantern = binding.anchor;
    const duration = 9 + rng() * 6;
    const startAngle = rng() * Math.PI * 2;
    let x = lantern.x + Math.cos(startAngle) * 78;
    let y = lantern.y + Math.sin(startAngle) * 48;
    let heading = Math.atan2(lantern.y - y, lantern.x - x);
    let turnRate = 0;
    let nextTurnTimer = 0.2;
    let elapsed = 0;
    let phase: 'approach' | 'flutter' | 'depart' = 'approach';
    let facing: Direction8 = 'e';

    return {
      definitionId: 'ME-008',
      ownerId,
      actorIds: binding.actorIds,
      anchor: lantern,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start() {
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_flutter`,
              kind: 'moth_flutter',
              x,
              y,
              intensity: 0.22,
              range: 160,
              category: 'neutral',
              hearingKind: 'prey_rustle'
            }
          ],
          visuals: [
            {
              id: `${ownerId}_moth`,
              kind: 'moth',
              x,
              y,
              facing,
              clip: 'fly',
              liftPx: 26,
              alpha: 0.5
            }
          ],
          waypoints: [{ label: 'Gartenlampe', x: lantern.x, y: lantern.y, kind: 'waypoint' }]
        };
      },
      update(dt) {
        elapsed += dt;
        nextTurnTimer -= dt;
        if (nextTurnTimer <= 0) {
          // Non-circular erratic zigzag impulses!
          turnRate = (rng() - 0.5) * 14.5;
          nextTurnTimer = 0.16 + rng() * 0.42;
        }

        if (elapsed < 1.8) phase = 'approach';
        else if (elapsed < duration - 2.0) phase = 'flutter';
        else phase = 'depart';

        const dx = lantern.x - x;
        const dy = (lantern.y - y) * 1.4;
        const dist = Math.hypot(dx, dy);

        if (phase === 'depart') {
          // Drift organically away from the light into darkness
          const awayAngle = Math.atan2(-dy, -dx);
          const diff = Math.atan2(Math.sin(awayAngle - heading), Math.cos(awayAngle - heading));
          heading += (diff * 2.8 + turnRate * 0.35) * dt;
        } else {
          // Irregular pull toward light combined with erratic darts outward & inward
          const toLight = Math.atan2(dy, dx);
          const pullStrength = dist > 38 ? 5.8 : dist < 12 ? -3.2 : 1.9;
          const diff = Math.atan2(Math.sin(toLight - heading), Math.cos(toLight - heading));
          heading += (diff * pullStrength + turnRate) * dt;
        }

        const speed = 34 + 14 * Math.sin(elapsed * 3.7);
        const vx = Math.cos(heading) * speed;
        const vy = Math.sin(heading) * speed * 0.72;
        x += vx * dt;
        y += vy * dt;
        facing = computeLookAt({ x: 0, y: 0 }, { x: vx, y: vy }, facing);

        const liftPx = 24 + 9 * Math.sin(elapsed * 2.4) + 3 * Math.sin(elapsed * 9.5);
        const alpha =
          phase === 'approach'
            ? Math.min(1, elapsed / 0.8)
            : phase === 'depart'
              ? Math.max(0, (duration - elapsed) / 2.0)
              : 1;

        if (elapsed >= duration) {
          return emptyTick(true, false);
        }

        return {
          sounds: [],
          scents: [],
          visuals: [
            {
              id: `${ownerId}_moth`,
              kind: 'moth',
              x,
              y,
              facing,
              clip: 'fly',
              liftPx,
              alpha
            }
          ],
          waypoints: [{ label: 'Gartenlampe', x: lantern.x, y: lantern.y, kind: 'waypoint' }],
          bonusPrey: null,
          done: false,
          aborted: false,
          worldChanged: false
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-011 – Der verschwindende Regenwurm (Reactive! Heavy footstep vibrations cause real worm to
//          play its real `burrow` animation and retreat underground temporarily!)
// =============================================================================================

const ME_011_BURROWING_WORM: MicroEventDefinition = {
  id: 'ME-011',
  title: 'Der verschwindende Regenwurm',
  category: 'micro',
  eventKind: 'defensiveBehavior',
  rarity: 'common',
  triggerMode: 'reactive',
  flags: { interruptible: true, playerReactive: true },
  species: ['earthworm'],
  requiredWorldObjects: ['earthworm'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  requiredHabitats: ['moist_soil'],
  weight: 1.2,
  cooldownSeconds: 26,
  maxDurationSeconds: 4,
  repeatable: true,
  maxPlayerDistancePx: 110,
  abortConditions: ['worm_consumed_by_player'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    if (!force && ctx.playerSpeedPxPerSec < 66) {
      failedReasons.push('Keine starke Bodenerschütterung (Igel schleicht ruhig)');
    }

    const worms = ctx.world
      .getLivePrey()
      .filter((p) => p.type === 'earthworm' && p.available);
    if (worms.length === 0) {
      failedReasons.push('Kein aktiver Regenwurm verfügbar');
      return { eligible: false, failedReasons };
    }

    const maxDist = force ? 600 : 72;
    let best: { worm: (typeof worms)[number]; d: number } | null = null;
    for (const w of worms) {
      const d = Math.hypot(w.x - ctx.playerPosition.x, w.y - ctx.playerPosition.y);
      if (d > maxDist) continue;
      if (!ctx.actors.canReserve(`food:${w.id}`, 'micro:ME-011', 300)) continue;
      if (!best || d < best.d) best = { worm: w, d };
    }

    if (!best) {
      failedReasons.push('Kein Regenwurm im Erschütterungsradius');
      return { eligible: false, failedReasons };
    }

    return {
      eligible: failedReasons.length === 0,
      failedReasons,
      binding: {
        anchor: { x: best.worm.x, y: best.worm.y },
        actorIds: [`food:${best.worm.id}`],
        worldObjectId: best.worm.id,
        meta: { wormId: best.worm.id }
      }
    };
  },

  createInstance(binding, _rng, ownerId): MicroEventInstance {
    const wormId = String(binding.meta?.wormId ?? binding.worldObjectId ?? '');
    const pos = { ...binding.anchor };
    let elapsed = 0;
    let phase: 'sense_vibration' | 'burrowing' = 'sense_vibration';

    return {
      definitionId: 'ME-011',
      ownerId,
      actorIds: binding.actorIds,
      anchor: pos,
      getPhase: () => phase,
      getElapsedSeconds: () => elapsed,
      start(ctx) {
        ctx.world.overridePreyPose(wormId, pos.x, pos.y, 's', 'burrow');
        phase = 'burrowing';
        return {
          ...emptyTick(false),
          sounds: [
            {
              id: `${ownerId}_burrow`,
              kind: 'worm_burrow',
              x: pos.x,
              y: pos.y,
              intensity: 0.25,
              range: 120,
              category: 'interesting',
              hearingKind: 'prey_rustle'
            }
          ],
          waypoints: [{ label: 'Wurmröhre', x: pos.x, y: pos.y, kind: 'shelter' }]
        };
      },
      update(dt, ctx) {
        elapsed += dt;
        if (!ctx.world.isPreyAvailable(wormId)) {
          return emptyTick(true, false);
        }
        ctx.world.overridePreyPose(wormId, pos.x, pos.y, 's', 'burrow');
        if (elapsed >= 0.78) {
          ctx.world.hidePreyTemporarily(wormId, 20);
          return emptyTick(true, false);
        }
        return {
          ...emptyTick(false),
          waypoints: [{ label: 'Wurmröhre', x: pos.x, y: pos.y, kind: 'shelter' }]
        };
      },
      abort(_reason, ctx) {
        ctx.world.clearPreyOverride(wormId);
      },
      cleanup(ctx) {
        ctx.world.clearPreyOverride(wormId);
      }
    };
  }
};

// =============================================================================================
// ME-013 – Der träumende Hund (Purely atmospheric sleeping dog paw twitch + soft whimper!)
// =============================================================================================

const ME_013_DREAMING_DOG: MicroEventDefinition = {
  id: 'ME-013',
  title: 'Der träumende Hund',
  category: 'micro',
  eventKind: 'comfortBehavior',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true },
  species: ['dog'],
  requiredWorldObjects: ['doghouse'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['dog_yard'],
  weight: 0.9,
  cooldownSeconds: 200,
  maxDurationSeconds: 6,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['story_event_started', 'dog_woken'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    const dog = ctx.world.dog;
    if (!dog) {
      failedReasons.push('Kein Hofhund vorhanden');
      return { eligible: false, failedReasons };
    }
    if (ctx.world.isStoryEventRunning() || dog.isUnderStoryOverride()) {
      failedReasons.push('Hund durch Story-Event belegt');
    }
    if (!force && dog.getState() !== 'sleeping') {
      failedReasons.push(`Hund schläft nicht (${dog.getState()})`);
    }
    return {
      eligible: failedReasons.length === 0,
      failedReasons,
      binding: {
        anchor: dog.getPosition(),
        actorIds: [dog.id],
        worldObjectId: dog.id
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const duration = 3.4 + rng() * 2.2;
    let elapsed = 0;
    let whimperDone = false;

    return {
      definitionId: 'ME-013',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => 'dreaming',
      getElapsedSeconds: () => elapsed,
      start() {
        return emptyTick(false);
      },
      update(dt, ctx) {
        elapsed += dt;
        const dog = ctx.world.dog;
        if (!dog || dog.getState() !== 'sleeping' || ctx.world.isStoryEventRunning()) {
          return emptyTick(false, true);
        }
        const pos = dog.getPosition();
        const sounds: MicroSoundEvent[] = [];
        if (!whimperDone && elapsed >= 1.1) {
          whimperDone = true;
          sounds.push({
            id: `${ownerId}_whimper`,
            kind: 'dog_whimper',
            x: pos.x,
            y: pos.y,
            intensity: 0.28,
            range: 200,
            category: 'neutral',
            hearingKind: 'dog_movement'
          });
        }
        if (elapsed >= duration) {
          return emptyTick(true, false);
        }
        return {
          sounds,
          scents: [],
          visuals: [
            {
              id: `${ownerId}_twitch`,
              kind: 'dog_twitch',
              x: pos.x,
              y: pos.y,
              facing: 'w',
              clip: 'twitch',
              liftPx: 0,
              alpha: 0.85,
              extra: { pulse: elapsed * 9 }
            }
          ],
          waypoints: [],
          bonusPrey: null,
          done: false,
          aborted: false,
          worldChanged: false
        };
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const FIRST_GROUP_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_001_SCRATCHING_HEN,
  ME_002_ATTENTIVE_DOG,
  ME_003_FLEEING_BEETLE,
  ME_005_FLEEING_MOUSE,
  ME_006_CLIMBING_MARTEN,
  ME_007_FALLING_APPLE,
  ME_008_NIGHT_MOTH,
  ME_011_BURROWING_WORM,
  ME_013_DREAMING_DOG
];

export const ALL_IMPLEMENTED_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ...FIRST_GROUP_MICRO_EVENTS,
  ...PAKET_A_MICRO_EVENTS,
  ...PAKET_B_MICRO_EVENTS,
  ...PAKET_D_MICRO_EVENTS,
  ...PAKET_E_MICRO_EVENTS,
  ...PAKET_F_MICRO_EVENTS,
  ...PAKET_G_MICRO_EVENTS,
  ...PAKET_H_MICRO_EVENTS,
  ...PAKET_I_MICRO_EVENTS,
  ...PAKET_J_MICRO_EVENTS,
  ...PAKET_K_MICRO_EVENTS,
  GRASS_SNAKE,
  SLOW_WORM,
  // Dog vs. rolled-up hedgehog (observes the regular hazard) and rain puddles
  ...DOG_PUDDLE_MICRO_EVENTS
];

export function registerDefaultMicroEvents(registry: MicroEventRegistry, exclude: readonly string[] = []): void {
  for (const def of ALL_IMPLEMENTED_MICRO_EVENTS) {
    if (!exclude.includes(def.id)) registry.register(def);
  }
}
