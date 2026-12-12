import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt, findNearestMicroShelter, stepMicroMoveTo } from './MicroEventActions';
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
 * Paket D: scenes made possible by the new assets (garden spider + web, hen dust bath,
 * wood mouse, domestic cat). Same contract as the other packages: no own entities, no
 * resources out of thin air, every actor reserved through the EventActorController.
 */

export function emptyTick(done = false, aborted = false): MicroEventTickOutput {
  return { sounds: [], scents: [], visuals: [], waypoints: [], bonusPrey: null, done, aborted, worldChanged: false };
}

export function tick(
  visuals: MicroActorVisual[],
  waypoints: MicroWaypointDebug[],
  sounds: MicroSoundEvent[] = [],
  scents: MicroScentEmission[] = [],
  done = false
): MicroEventTickOutput {
  return { sounds, scents, visuals, waypoints, bonusPrey: null, done, aborted: false, worldChanged: false };
}

export function dist(a: WorldPoint, b: WorldPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function sound(
  id: string,
  kind: MicroSoundEvent['kind'],
  at: WorldPoint,
  intensity: number,
  range: number,
  category: MicroSoundEvent['category'] = 'interesting'
): MicroSoundEvent {
  return { id, kind, x: at.x, y: at.y, intensity, range, category, hearingKind: 'prey_rustle', soundClass: 'npc_actual' };
}

/** Moves `pos` toward `target` at `speed` with no collision (used inside the web plane). */
export function glide(pos: { x: number; y: number }, target: { x: number; y: number }, speed: number, dt: number): boolean {
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  const d = Math.hypot(dx, dy);
  if (d <= speed * dt || d < 0.01) {
    pos.x = target.x;
    pos.y = target.y;
    return true;
  }
  pos.x += (dx / d) * speed * dt;
  pos.y += (dy / d) * speed * dt;
  return false;
}

/** Cover points the small mammals and the spider can use: sampled hedge blocks and dense bushes. */
export function coverPoints(ctx: MicroEventEvalContext): Array<{ id: string; x: number; y: number }> {
  const bushes = ctx.world.habitats.microShelters.filter((s) => s.kind === 'bush' || s.kind === 'hedge');
  return [...ctx.world.habitats.hedges, ...bushes];
}

/**
 * Grain left over from the dusk feeding (ME-059) lies in front of the run for the rest of that night.
 * The flag rides on the bridge's persistent id set, so it is saved with the game like eaten bonus prey.
 */
export function grainScatteredTonight(ctx: MicroEventEvalContext): boolean {
  return ctx.world.wasBonusPreyConsumed(`me059_grain_n${ctx.night}`);
}

export function markGrainScattered(ctx: MicroEventEvalContext): void {
  ctx.world.markBonusPreyConsumed(`me059_grain_n${ctx.night}`);
}

/** Where the feeding throws the grain: the front of the run, where mice slip through the wire. */
export function grainSpot(ctx: MicroEventEvalContext): WorldPoint {
  const run = ctx.world.coopRunBounds;
  return { x: run.x + run.width / 2, y: run.y + run.height - 10 };
}

// =============================================================================================
// ME-009 – Die Spinnenjagd (Araneus diadematus: Falter fliegt ins Radnetz, Spinne spinnt ihn ein)
// =============================================================================================

const WEB_HUB_LIFT = 24;

const ME_009_SPIDER_HUNT: MicroEventDefinition = {
  id: 'ME-009',
  title: 'Die Spinnenjagd',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['araneus_diadematus', 'moth'],
  requiredWorldObjects: ['hedge'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  // Orb weavers rebuild at dusk and hunt through the night; rain and frost keep moths grounded
  timePhases: ['DUSK', 'NIGHT'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['hedge'],
  weight: 1.0,
  cooldownSeconds: 150,
  maxDurationSeconds: 17,
  repeatable: true,
  maxPlayerDistancePx: 260,
  abortConditions: ['story_event_started', 'web_torn_by_player'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) {
      return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    }
    let best: { c: { id: string; x: number; y: number }; d: number } | null = null;
    for (const c of coverPoints(ctx)) {
      const d = dist(c, ctx.playerPosition);
      // Close enough to watch, far enough that the hedgehog does not walk straight into the web
      if (!force && (d < 60 || d > 260)) continue;
      if (!best || d < best.d) best = { c, d };
    }
    if (!best) {
      return { eligible: false, failedReasons: ['Keine Hecke in Beobachtungsdistanz für ein Radnetz'] };
    }
    const ground = { x: best.c.x, y: best.c.y + 14 };
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: ground,
        actorIds: [`spider:${best.c.id}`, 'ambient_moth'],
        worldObjectId: best.c.id
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const ground = { ...binding.anchor };
    const side = rng() < 0.5 ? -1 : 1;
    // Web plane: x is the horizontal offset from the hub, y is the height above the ground point
    const hub = { x: 0, y: WEB_HUB_LIFT };
    const catchPoint = { x: side * (10 + rng() * 7), y: WEB_HUB_LIFT + (rng() * 14 - 6) };
    const spider = { ...hub };
    const moth = { x: side * 96, y: 46 };
    const mothTearsFree = rng() < 0.3;
    let spiderAngle = 0;
    let spiderAlpha = 1;
    let mothVisible = true;
    let mothAlpha = 0.85;
    let parcel: { x: number; y: number; carried: boolean } | null = null;
    let torn = false;
    let webAlpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let outcome: 'pending' | 'wrapped' | 'moth_tore_free' | 'web_torn_by_player' = 'pending';
    let phase:
      | 'spin_up'
      | 'moth_incoming'
      | 'struggle'
      | 'rush'
      | 'wrap'
      | 'carry'
      | 'feeding'
      | 'moth_escape'
      | 'spider_drops'
      | 'fade' = 'spin_up';

    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const climbTo = (target: { x: number; y: number }, speed: number, dt: number): boolean => {
      const dx = target.x - spider.x;
      const dy = target.y - spider.y;
      if (Math.hypot(dx, dy) > 0.5) {
        // Screen y points down while web height points up
        spiderAngle = (Math.atan2(-dy, dx) * 180) / Math.PI - 90;
      }
      return glide(spider, target, speed, dt);
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const struggling = phase === 'struggle' || phase === 'rush';
      const tremble = struggling ? Math.sin(elapsed * 38) * 0.8 : 0;
      const visuals: MicroActorVisual[] = [
        {
          id: `${ownerId}_web`,
          kind: 'spider_web',
          x: ground.x,
          y: ground.y,
          facing: 's',
          clip: 'web',
          liftPx: WEB_HUB_LIFT,
          alpha: webAlpha,
          extra: { torn, tremble }
        },
        {
          id: `${ownerId}_spider`,
          kind: 'garden_spider',
          x: ground.x + spider.x,
          y: ground.y,
          facing: 's',
          clip: phase === 'wrap' ? 'wrap' : phase === 'rush' || phase === 'carry' || phase === 'spider_drops' ? 'crawl' : 'idle',
          liftPx: spider.y,
          alpha: webAlpha * spiderAlpha,
          scale: 0.85,
          extra: { angle: phase === 'feeding' || phase === 'spin_up' || phase === 'fade' ? 0 : spiderAngle }
        }
      ];
      if (mothVisible) {
        visuals.push({
          id: `${ownerId}_moth`,
          kind: 'moth',
          x: ground.x + moth.x + (phase === 'struggle' ? Math.sin(elapsed * 31) * 1.2 : 0),
          y: ground.y,
          facing: moth.x < 0 ? 'e' : 'w',
          clip: 'fly',
          liftPx: moth.y,
          alpha: mothAlpha,
          scale: 0.7
        });
      }
      if (parcel) {
        visuals.push({
          id: `${ownerId}_parcel`,
          kind: 'silk_parcel',
          x: ground.x + parcel.x,
          y: ground.y,
          facing: 's',
          clip: 'parcel',
          liftPx: parcel.y - 3,
          alpha: webAlpha,
          extra: { carried: parcel.carried }
        });
      }
      return tick(visuals, [{ label: torn ? 'Zerrissenes Radnetz' : 'Radnetz', x: ground.x, y: ground.y, kind: 'waypoint' }], sounds, [], done);
    };

    return {
      definitionId: 'ME-009',
      ownerId,
      actorIds: binding.actorIds,
      anchor: ground,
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

        // Running through the web tears it: the spider drops off on its dragline
        if (
          !torn &&
          phase !== 'fade' &&
          dist(ctx.playerPosition, ground) < 26 &&
          ctx.playerSpeedPxPerSec > 40
        ) {
          torn = true;
          outcome = 'web_torn_by_player';
          sounds.push(sound(`${ownerId}_tear`, 'hedge_rustle', ground, 0.2, 90, 'neutral'));
          if (mothVisible && !parcel) setPhase('moth_escape');
          else setPhase('spider_drops');
          return build(sounds);
        }

        if (phase === 'spin_up') {
          webAlpha = Math.min(1, phaseTime / 0.8);
          if (phaseTime >= 1.6) setPhase('moth_incoming');
        } else if (phase === 'moth_incoming') {
          // Erratic flight with a little wobble, straight into the sticky spiral
          moth.y += Math.sin(elapsed * 9) * 0.6;
          if (glide(moth, catchPoint, 52, dt)) {
            sounds.push(sound(`${ownerId}_flutter`, 'moth_flutter', ground, 0.28, 120));
            setPhase('struggle');
          }
        } else if (phase === 'struggle') {
          // The orb weaver feels the vibration and turns toward it before running out
          spiderAngle = (Math.atan2(-(catchPoint.y - spider.y), catchPoint.x - spider.x) * 180) / Math.PI - 90;
          if (phaseTime >= 0.7) setPhase('rush');
        } else if (phase === 'rush') {
          if (mothTearsFree && phaseTime >= 0.45) {
            torn = true;
            outcome = 'moth_tore_free';
            sounds.push(sound(`${ownerId}_free`, 'moth_flutter', ground, 0.3, 120));
            setPhase('moth_escape');
          } else if (climbTo(catchPoint, 30, dt)) {
            setPhase('wrap');
          }
        } else if (phase === 'wrap') {
          if (phaseTime >= 1.1 && !parcel) {
            mothVisible = false;
            parcel = { x: catchPoint.x, y: catchPoint.y, carried: false };
          }
          if (phaseTime >= 2.6) {
            outcome = 'wrapped';
            if (parcel) parcel.carried = true;
            setPhase('carry');
          }
        } else if (phase === 'carry') {
          const arrived = climbTo(hub, 16, dt);
          if (parcel) {
            parcel.x = spider.x;
            parcel.y = spider.y - 4;
          }
          if (arrived) setPhase('feeding');
        } else if (phase === 'feeding') {
          if (parcel) {
            parcel.x = 0;
            parcel.y = WEB_HUB_LIFT - 4;
          }
          if (phaseTime >= 2.6) setPhase('fade');
        } else if (phase === 'moth_escape') {
          mothAlpha = Math.max(0, 0.85 - phaseTime / 1.4);
          moth.x += Math.sign(moth.x || 1) * 60 * dt;
          moth.y += 28 * dt;
          if (torn && outcome === 'web_torn_by_player') {
            spiderAlpha = Math.max(0, 1 - phaseTime / 1.2);
            climbTo({ x: spider.x, y: spider.y + 30 }, 26, dt);
          } else {
            climbTo(hub, 20, dt);
          }
          if (phaseTime >= 1.5) {
            mothVisible = false;
            setPhase('fade');
          }
        } else if (phase === 'spider_drops') {
          // Up and away along the frame thread into the hedge
          spiderAlpha = Math.max(0, 1 - phaseTime / 1.2);
          climbTo({ x: spider.x, y: spider.y + 30 }, 26, dt);
          if (phaseTime >= 1.3) setPhase('fade');
        } else if (phase === 'fade') {
          webAlpha = Math.max(0, 1 - phaseTime / 1.2);
          if (phaseTime >= 1.2) return build(sounds, true);
        }

        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-014 – Das Staubbad (Huhn scharrt eine Mulde, wälzt sich im Staub und schüttelt sich aus)
// =============================================================================================

const ME_014_DUST_BATH: MicroEventDefinition = {
  id: 'ME-014',
  title: 'Das Staubbad',
  category: 'micro',
  eventKind: 'comfortBehavior',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['hen'],
  requiredWorldObjects: ['chicken_coop'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn'],
  // Hens are diurnal: the bath happens in the last or first light, never in rain
  timePhases: ['DUSK', 'DAWN', 'SUNRISE_WARNING'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn'],
  requiredHabitats: ['chicken_coop'],
  weight: 1.0,
  cooldownSeconds: 200,
  maxDurationSeconds: 16,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['story_event_started', 'coop_closed'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    const failedReasons: string[] = [];
    if (ctx.world.isStoryEventRunning()) failedReasons.push('Story-Event aktiv');
    if (!force && ctx.world.isCoopClosed()) failedReasons.push('Hühnerstall geschlossen');
    const roost = ctx.world.henRoostPoints[0] ?? ctx.world.coopPosition;
    return {
      eligible: failedReasons.length === 0,
      failedReasons,
      binding: {
        anchor: { x: roost.x, y: roost.y + 10 },
        actorIds: ['coop_hen_micro'],
        worldObjectId: 'chicken_coop',
        meta: { roost, run: ctx.world.coopRunBounds }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const roost = (binding.meta?.roost as WorldPoint | undefined) ?? binding.anchor;
    const run = binding.meta?.run as { x: number; y: number; width: number; height: number } | undefined;
    let hollow: WorldPoint = { x: roost.x - 18 + rng() * 36, y: roost.y + 20 + rng() * 12 };
    if (run) {
      hollow = {
        x: Math.min(run.x + run.width - 12, Math.max(run.x + 12, hollow.x)),
        y: Math.min(run.y + run.height - 6, Math.max(run.y + 10, hollow.y))
      };
    }
    const bathSeconds = 4.6 + rng() * 1.6;
    let pos: WorldPoint = { ...roost };
    let facing: Direction8 = 's';
    let elapsed = 0;
    let phaseTime = 0;
    let stuckSec = 0;
    let soundsEmitted = 0;
    let outcome: 'pending' | 'bathed' | 'startled_by_player' = 'pending';
    let phase: 'walk' | 'scrape' | 'bathe' | 'shake' | 'return' = 'walk';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
      soundsEmitted = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const clip = phase === 'scrape' ? 'peck' : phase === 'bathe' ? 'dust' : phase === 'shake' ? 'shake' : 'walk';
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_hen`, kind: 'hen', x: pos.x, y: pos.y, facing, clip, liftPx: 0, alpha: 1 }
      ];
      if (phase === 'scrape' || phase === 'bathe') {
        const puff = phase === 'bathe' ? 0.85 + 0.15 * Math.sin(elapsed * 5) : 0.6;
        visuals.push({
          id: `${ownerId}_dust`,
          kind: 'dust_puff',
          x: hollow.x + Math.sin(elapsed * 2.3) * 3,
          y: hollow.y + 2,
          facing: 's',
          clip: 'dust',
          liftPx: phase === 'bathe' ? 3 + Math.abs(Math.sin(elapsed * 3.1)) * 5 : 1,
          alpha: puff,
          scale: phase === 'bathe' ? 1.6 : 0.9
        });
      }
      if (phase === 'shake' || (phase === 'return' && phaseTime < 0.9)) {
        // The dust cloud the shake throws off, drifting up and thinning out
        const t = phase === 'shake' ? phaseTime : 0.9 + phaseTime;
        for (let i = 0; i < 3; i++) {
          visuals.push({
            id: `${ownerId}_cloud_${i}`,
            kind: 'dust_puff',
            x: hollow.x + (i - 1) * (6 + t * 6),
            y: hollow.y,
            facing: 's',
            clip: 'dust',
            liftPx: 6 + t * 9 + i * 3,
            alpha: Math.max(0, 0.8 - t * 0.45),
            scale: 1.2 + t * 0.7
          });
        }
      }
      return tick(visuals, [{ label: 'Staubmulde', x: hollow.x, y: hollow.y, kind: 'waypoint' }], sounds, [], done);
    };

    const walkTo = (target: WorldPoint, dt: number, ctx: MicroEventEvalContext): boolean => {
      const mv = stepMicroMoveTo(pos, target, 40, dt, facing, ctx.world.solidColliders, {
        playerPos: ctx.playerPosition,
        stuckSeconds: stuckSec,
        arrivalRadius: 4
      });
      pos = { x: mv.x, y: mv.y };
      facing = mv.facing;
      stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
      return mv.arrived;
    };

    return {
      definitionId: 'ME-014',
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
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        // A hedgehog right at the hollow startles her: she shakes off at once and leaves
        if ((phase === 'scrape' || phase === 'bathe') && dist(ctx.playerPosition, hollow) < 42) {
          outcome = 'startled_by_player';
          facing = computeLookAt(pos, ctx.playerPosition, facing);
          sounds.push(sound(`${ownerId}_startle`, 'hen_soft_cluck', pos, 0.5, 240));
          setPhase('shake');
          return build(sounds);
        }

        if (phase === 'walk') {
          if (walkTo(hollow, dt, ctx) || phaseTime > 3) {
            pos = { ...hollow };
            setPhase('scrape');
          }
        } else if (phase === 'scrape') {
          if (soundsEmitted < 2 && phaseTime >= soundsEmitted * 0.6) {
            soundsEmitted += 1;
            sounds.push(sound(`${ownerId}_scrape_${soundsEmitted}`, 'hen_scratch', pos, 0.32, 180));
          }
          if (phaseTime >= 1.3) setPhase('bathe');
        } else if (phase === 'bathe') {
          if (soundsEmitted < 3 && phaseTime >= 0.8 + soundsEmitted * 1.5) {
            soundsEmitted += 1;
            sounds.push(sound(`${ownerId}_roll_${soundsEmitted}`, 'hen_scratch', pos, 0.22, 140, 'neutral'));
          }
          if (phaseTime >= bathSeconds) {
            outcome = 'bathed';
            setPhase('shake');
          }
        } else if (phase === 'shake') {
          if (soundsEmitted === 0) {
            soundsEmitted = 1;
            sounds.push(sound(`${ownerId}_shake`, 'hen_wing_flap', pos, 0.4, 220));
          }
          if (phaseTime >= 0.95) setPhase('return');
        } else if (phase === 'return') {
          if (walkTo(roost, dt, ctx) || phaseTime > 3.2) return build(sounds, true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-029 – Die lauernde Katze (Hauskatze schleicht eine Waldmaus an; Fang, Flucht oder Warnung)
// =============================================================================================

const MOUSE_SCALE = 0.62;

const ME_029_STALKING_CAT: MicroEventDefinition = {
  id: 'ME-029',
  title: 'Die lauernde Katze',
  category: 'micro',
  eventKind: 'predatorPrey',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['felis_catus', 'apodemus_sylvaticus'],
  requiredWorldObjects: ['hedge_crossing'],
  seasons: ['late_summer', 'clear_autumn', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'dry_autumn', 'first_frost'],
  requiredHabitats: ['hedge'],
  weight: 0.9,
  cooldownSeconds: 240,
  maxDurationSeconds: 18,
  repeatable: true,
  maxPlayerDistancePx: 320,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) {
      return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    }
    const dogHome = ctx.world.dog?.getHomePosition() ?? null;
    let best: { c: (typeof ctx.world.habitats.hedgeCrossings)[number]; d: number } | null = null;
    for (const c of ctx.world.habitats.hedgeCrossings) {
      const mid = { x: (c.from.x + c.to.x) / 2, y: (c.from.y + c.to.y) / 2 };
      const d = dist(mid, ctx.playerPosition);
      if (!force && (d < 70 || d > 320)) continue;
      // No cat hunts in front of the dog's kennel
      if (!force && dogHome && dist(mid, dogHome) < 200) continue;
      if (!best || d < best.d) best = { c, d };
    }
    if (!best) {
      return { eligible: false, failedReasons: ['Kein ruhiger Heckenübergang für Katze und Maus'] };
    }
    // The mouse forages a third of the way out from the bush it came from
    const from = best.c.from;
    const to = best.c.to;
    const mouse = { x: from.x + (to.x - from.x) * 0.32, y: from.y + (to.y - from.y) * 0.32 + 10 };
    // The cat comes in at right angles to the crossing, from the side away from the hedgehog
    const len = Math.max(1, dist(from, to));
    let nx = -(to.y - from.y) / len;
    let ny = (to.x - from.x) / len;
    if ((mouse.x + nx - ctx.playerPosition.x) ** 2 + (mouse.y + ny - ctx.playerPosition.y) ** 2 <
      (mouse.x - nx - ctx.playerPosition.x) ** 2 + (mouse.y - ny - ctx.playerPosition.y) ** 2) {
      nx = -nx;
      ny = -ny;
    }
    const catStart = { x: mouse.x + nx * 120, y: mouse.y + ny * 120 };
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: mouse,
        actorIds: ['ambient_mouse', 'ambient_cat'],
        worldObjectId: best.c.id,
        targetPoint: catStart,
        meta: { from, catStart }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const mouseHome = (binding.meta?.from as WorldPoint | undefined) ?? binding.anchor;
    const catStart = (binding.meta?.catStart as WorldPoint | undefined) ?? binding.targetPoint ?? binding.anchor;
    let mouse: WorldPoint = { ...binding.anchor };
    let mouseFacing: Direction8 = computeLookAt(mouse, catStart, 's');
    let mouseVisible = true;
    let cat: WorldPoint = { ...catStart };
    let catFacing: Direction8 = computeLookAt(cat, mouse, 'w');
    let catAlpha = 0;
    // Most pounces miss: about one in three ends with a catch
    const catchRoll = rng() < 0.35;
    let warned = false;
    let elapsed = 0;
    let phaseTime = 0;
    let stuckSec = 0;
    let outcome: 'pending' | 'caught' | 'mouse_escaped' | 'mouse_warned_by_player' = 'pending';
    let phase: 'forage' | 'stalk' | 'crouch' | 'pounce' | 'mouse_flees' | 'cat_sits' | 'cat_leaves' = 'forage';
    const pounceFrom: WorldPoint = { x: 0, y: 0 };
    const pounceTo: WorldPoint = { x: 0, y: 0 };
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [];
      if (mouseVisible) {
        visuals.push({
          id: `${ownerId}_mouse`,
          kind: 'wood_mouse',
          x: mouse.x,
          y: mouse.y,
          facing: mouseFacing,
          clip: phase === 'mouse_flees' || (phase === 'pounce' && !catchRoll) ? 'hop' : 'eat',
          liftPx: 0,
          alpha: 0.95,
          scale: MOUSE_SCALE
        });
      }
      const catClip =
        phase === 'stalk' ? 'stalk'
          : phase === 'crouch' ? 'stalk'
            : phase === 'pounce' ? 'jump'
              : phase === 'cat_sits' ? 'sit'
                : phase === 'cat_leaves' ? 'walk'
                  : 'stalk';
      if (phase !== 'forage' || catAlpha > 0) {
        const arc = phase === 'pounce' ? Math.sin(Math.min(1, phaseTime / 0.55) * Math.PI) * 10 : 0;
        visuals.push({ id: `${ownerId}_cat`, kind: 'cat', x: cat.x, y: cat.y, facing: catFacing, clip: catClip, liftPx: arc, alpha: catAlpha });
      }
      return tick(
        visuals,
        [
          { label: 'Maus', x: mouse.x, y: mouse.y, kind: 'actor' },
          { label: 'Katze', x: cat.x, y: cat.y, kind: 'actor' },
          { label: 'Mausversteck', x: mouseHome.x, y: mouseHome.y, kind: 'shelter' }
        ],
        sounds,
        scents,
        done
      );
    };

    const fleeMouse = (sounds: MicroSoundEvent[], why: typeof outcome): void => {
      outcome = why;
      sounds.push(sound(`${ownerId}_squeak`, 'mouse_squeak', mouse, 0.4, 200));
      setPhase('mouse_flees');
    };

    return {
      definitionId: 'ME-029',
      ownerId,
      actorIds: binding.actorIds,
      anchor: binding.anchor,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build(
          [],
          [
            {
              id: `${ownerId}_mouse_scent`,
              sourceId: `${ownerId}_mouse`,
              label: 'Fressende Maus',
              species: 'mouse',
              x: mouse.x,
              y: mouse.y,
              radius: 150,
              strength: 0.55,
              ttlSeconds: 12
            }
          ]
        );
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        // A hedgehog bustling about near the mouse while the cat creeps up warns it in time
        const playerNoisyNearMouse =
          dist(ctx.playerPosition, mouse) < 60 || (dist(ctx.playerPosition, mouse) < 120 && ctx.playerSpeedPxPerSec > 66);
        if (!warned && (phase === 'stalk' || phase === 'crouch') && playerNoisyNearMouse) {
          warned = true;
          fleeMouse(sounds, 'mouse_warned_by_player');
          return build(sounds);
        }

        if (phase === 'forage') {
          catAlpha = Math.min(1, phaseTime / 0.8);
          if (phaseTime >= 1.6) setPhase('stalk');
        } else if (phase === 'stalk') {
          // Belly low, slow, stopping whenever the mouse sits up
          const remaining = dist(cat, mouse);
          if (remaining > 46) {
            const mv = stepMicroMoveTo(cat, mouse, 18, dt, catFacing, ctx.world.solidColliders, {
              playerPos: ctx.playerPosition,
              stuckSeconds: stuckSec,
              actorRadius: 10
            });
            cat = { x: mv.x, y: mv.y };
            catFacing = computeLookAt(cat, mouse, catFacing);
            stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
          }
          if (remaining <= 46 || phaseTime > 6 || stuckSec > 1.2) setPhase('crouch');
        } else if (phase === 'crouch') {
          // Tail twitch, weight shift: the long pause before the jump
          if (phaseTime >= 1.2) {
            pounceFrom.x = cat.x;
            pounceFrom.y = cat.y;
            pounceTo.x = mouse.x + (cat.x - mouse.x) * 0.18;
            pounceTo.y = mouse.y + (cat.y - mouse.y) * 0.18;
            sounds.push(sound(`${ownerId}_pounce`, 'hedge_rustle', mouse, 0.38, 220));
            setPhase('pounce');
          }
        } else if (phase === 'pounce') {
          const k = Math.min(1, phaseTime / 0.55);
          cat = { x: pounceFrom.x + (pounceTo.x - pounceFrom.x) * k, y: pounceFrom.y + (pounceTo.y - pounceFrom.y) * k };
          if (!catchRoll) {
            mouseFacing = computeLookAt(mouse, mouseHome, mouseFacing);
            const mv = stepMicroMoveTo(mouse, mouseHome, 120, dt, mouseFacing, [], { arrivalRadius: 4, actorRadius: 3 });
            mouse = { x: mv.x, y: mv.y };
            mouseFacing = mv.facing;
          }
          if (k >= 1) {
            if (catchRoll && !warned) {
              outcome = 'caught';
              mouseVisible = false;
              sounds.push(sound(`${ownerId}_caught`, 'mouse_squeak', mouse, 0.32, 160));
              setPhase('cat_sits');
            } else {
              fleeMouse(sounds, 'mouse_escaped');
            }
          }
        } else if (phase === 'mouse_flees') {
          const mv = stepMicroMoveTo(mouse, mouseHome, 120, dt, mouseFacing, [], { arrivalRadius: 4, actorRadius: 3 });
          mouse = { x: mv.x, y: mv.y };
          mouseFacing = mv.facing;
          if (mv.arrived) mouseVisible = false;
          // The cat stares after it for a moment
          catFacing = computeLookAt(cat, mouse, catFacing);
          if (phaseTime >= 1.1) setPhase('cat_sits');
        } else if (phase === 'cat_sits') {
          mouseVisible = mouseVisible && phaseTime < 0.4;
          if (phaseTime >= 2) setPhase('cat_leaves');
        } else if (phase === 'cat_leaves') {
          const mv = stepMicroMoveTo(cat, catStart, 34, dt, catFacing, ctx.world.solidColliders, {
            playerPos: ctx.playerPosition,
            stuckSeconds: stuckSec,
            actorRadius: 10
          });
          cat = { x: mv.x, y: mv.y };
          catFacing = mv.facing;
          stuckSec = mv.movedDist < 0.2 ? stuckSec + dt : 0;
          catAlpha = Math.max(0, 1 - Math.max(0, phaseTime - 1.6) / 1.2);
          if (mv.arrived || catAlpha <= 0) return build(sounds, [], true);
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-037 – Die fressende Maus (Waldmaus nagt an Fallobst oder Körnerresten, sichert, flieht)
// =============================================================================================

const ME_037_FEEDING_MOUSE: MicroEventDefinition = {
  id: 'ME-037',
  title: 'Die fressende Maus',
  category: 'micro',
  eventKind: 'ambient',
  rarity: 'common',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['apodemus_sylvaticus'],
  requiredWorldObjects: ['fruitResource'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  timePhases: ['DUSK', 'NIGHT', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'],
  requiredHabitats: [],
  weight: 1.2,
  cooldownSeconds: 120,
  maxDurationSeconds: 18,
  repeatable: true,
  maxPlayerDistancePx: 280,
  abortConditions: ['timeout'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    // Food a wood mouse really finds here: fallen apples, apple spots, or grain spilled at the coop
    const foods: Array<{ id: string; x: number; y: number; label: string; cover?: WorldPoint }> = [
      ...ctx.world.getFallenApples().map((a) => ({ id: a.id, x: a.x, y: a.y, label: 'Fallapfel' })),
      ...ctx.world.habitats.fruitSpots.map((s) => ({ id: s.id, x: s.x, y: s.y, label: 'Fallobst' }))
    ];
    if (grainScatteredTonight(ctx)) {
      const g = grainSpot(ctx);
      // Coop mice live under the henhouse floor, a few hops from the grain
      const coop = ctx.world.coopPosition;
      foods.push({ id: 'coop_grain', x: g.x, y: g.y, label: 'Körnerreste', cover: { x: coop.x + 16, y: coop.y + 6 } });
    }
    const covers = coverPoints(ctx);
    let best: { food: (typeof foods)[number]; cover: WorldPoint; d: number } | null = null;
    for (const food of foods) {
      const d = dist(food, ctx.playerPosition);
      if (!force && (d < 70 || d > 280)) continue;
      const shelter = food.cover ? null : findNearestMicroShelter(food, ctx.world.habitats.microShelters, 20, 140);
      let cover: WorldPoint | null = food.cover ?? (shelter ? { x: shelter.x, y: shelter.y } : null);
      if (!cover) {
        for (const c of covers) {
          const cd = dist(c, food);
          if (cd >= 20 && cd <= 140 && (!cover || cd < dist(cover, food))) cover = { x: c.x, y: c.y };
        }
      }
      if (!cover) continue;
      if (!best || d < best.d) best = { food, cover, d };
    }
    if (!best) {
      return { eligible: false, failedReasons: ['Kein Futter mit nahem Versteck in Beobachtungsdistanz'] };
    }
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: { x: best.food.x + 6, y: best.food.y + 2 },
        actorIds: ['ambient_mouse'],
        worldObjectId: best.food.id,
        targetPoint: best.cover,
        meta: { cover: best.cover, foodLabel: best.food.label }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const cover = (binding.meta?.cover as WorldPoint | undefined) ?? binding.targetPoint ?? binding.anchor;
    const food = { ...binding.anchor };
    const foodLabel = String(binding.meta?.foodLabel ?? 'Futter');
    const eatSeconds = 5 + rng() * 2;
    let pos: WorldPoint = { ...cover };
    let facing: Direction8 = computeLookAt(cover, food, 'e');
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let eatTime = 0;
    let gnaws = 0;
    let nextScan = 1.6 + rng() * 1.2;
    let outcome: 'pending' | 'ate_in_peace' | 'fled_from_player' = 'pending';
    let phase: 'emerge' | 'eat' | 'scan' | 'flee' | 'return' = 'emerge';
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const grain: MicroActorVisual[] =
      foodLabel === 'Körnerreste'
        ? [{ id: `${ownerId}_grain`, kind: 'grain_scatter', x: food.x - 6, y: food.y - 2, facing: 's', clip: 'grain', liftPx: 0, alpha: 0.9, extra: { count: 9, spread: 10, seed: 3 } }]
        : [];
    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput =>
      tick(
        [
          ...grain,
          {
            id: `${ownerId}_mouse`,
            kind: 'wood_mouse',
            x: pos.x,
            y: pos.y,
            facing,
            clip: phase === 'eat' ? 'eat' : phase === 'scan' ? 'idle' : 'hop',
            liftPx: 0,
            alpha,
            scale: MOUSE_SCALE
          }
        ],
        [
          { label: foodLabel, x: food.x, y: food.y, kind: 'waypoint' },
          { label: 'Mausversteck', x: cover.x, y: cover.y, kind: 'shelter' }
        ],
        sounds,
        scents,
        done
      );

    const hopTo = (target: WorldPoint, speed: number, dt: number, ctx: MicroEventEvalContext): boolean => {
      const mv = stepMicroMoveTo(pos, target, speed, dt, facing, ctx.world.solidColliders, {
        arrivalRadius: 4,
        actorRadius: 3
      });
      pos = { x: mv.x, y: mv.y };
      facing = mv.facing;
      // Small animals slip through cover that blocks the hedgehog
      if (mv.blocked) {
        const step = stepMicroMoveTo(pos, target, speed, dt, facing, [], { arrivalRadius: 4 });
        pos = { x: step.x, y: step.y };
        facing = step.facing;
        return step.arrived;
      }
      return mv.arrived;
    };

    return {
      definitionId: 'ME-037',
      ownerId,
      actorIds: binding.actorIds,
      anchor: food,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_out`, 'hedge_rustle', cover, 0.22, 160, 'neutral')]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        const scents: MicroScentEmission[] = [];
        const pd = dist(ctx.playerPosition, pos);
        const threatened = pd < 52 || (pd < 110 && ctx.playerSpeedPxPerSec > 66);
        if (threatened && (phase === 'eat' || phase === 'scan' || phase === 'emerge')) {
          outcome = 'fled_from_player';
          sounds.push(sound(`${ownerId}_squeak`, 'mouse_squeak', pos, 0.36, 180));
          setPhase('flee');
        }

        if (phase === 'emerge') {
          alpha = Math.min(0.95, alpha + dt * 2.5);
          if (hopTo(food, 62, dt, ctx)) {
            facing = computeLookAt(pos, { x: food.x - 6, y: food.y - 2 }, facing);
            setPhase('eat');
            scents.push({
              id: `${ownerId}_scent`,
              sourceId: `${ownerId}_mouse`,
              label: 'Maus am Futter',
              species: 'mouse',
              x: food.x,
              y: food.y,
              radius: 140,
              strength: 0.5,
              ttlSeconds: 10
            });
          }
        } else if (phase === 'eat') {
          eatTime += dt;
          if (gnaws < 4 && eatTime >= 0.4 + gnaws * 1.7) {
            gnaws += 1;
            sounds.push(sound(`${ownerId}_gnaw_${gnaws}`, 'mouse_gnaw', pos, 0.18, 110, 'neutral'));
          }
          if (eatTime >= eatSeconds) {
            outcome = 'ate_in_peace';
            setPhase('return');
          } else if (eatTime >= nextScan) {
            // Sit up, ears and whiskers turned, then back to the food
            nextScan = eatTime + 2 + rng() * 1.5;
            facing = computeLookAt(pos, ctx.playerPosition, facing);
            setPhase('scan');
          }
        } else if (phase === 'scan') {
          if (phaseTime >= 0.9) {
            facing = computeLookAt(pos, { x: food.x - 6, y: food.y - 2 }, facing);
            setPhase('eat');
          }
        } else if (phase === 'flee' || phase === 'return') {
          const arrived = hopTo(cover, phase === 'flee' ? 130 : 70, dt, ctx);
          if (arrived) alpha = Math.max(0, alpha - dt * 4);
          if ((arrived && alpha <= 0) || phaseTime > 3.5) return build(sounds, scents, true);
        }
        return build(sounds, scents);
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_D_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_009_SPIDER_HUNT,
  ME_014_DUST_BATH,
  ME_029_STALKING_CAT,
  ME_037_FEEDING_MOUSE
];
