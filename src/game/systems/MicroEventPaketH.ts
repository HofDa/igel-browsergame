import type { Direction8, FoodType } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import { computeLookAt } from './MicroEventActions';
import { dist, emptyTick, glide, sound, tick } from './MicroEventPaketD';
import { pickCover, walker } from './MicroEventPaketE';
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
 * Paket H: the common toad hunting real prey, a flower pot lifted at dusk and a stone marten
 * carrying off a mouse. Same contract as the other packages:
 * real NPCs and real food where they exist, every actor reserved, nothing left behind.
 */

const ALL_WEATHER = ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'] as const;

const DIR_VEC: Readonly<Record<Direction8, { x: number; y: number }>> = {
  n: { x: 0, y: -1 },
  ne: { x: 0.7, y: -0.7 },
  e: { x: 1, y: 0 },
  se: { x: 0.7, y: 0.7 },
  s: { x: 0, y: 1 },
  sw: { x: -0.7, y: 0.7 },
  w: { x: -1, y: 0 },
  nw: { x: -0.7, y: -0.7 }
};

// =============================================================================================
// ME-038 / ME-066 – Erdkröte (Bufo bufo) lauert, Zungenschlag auf echte Beute
// =============================================================================================

interface ToadHuntConfig {
  id: string;
  title: string;
  rarity: 'common' | 'uncommon' | 'rare';
  weight: number;
  preyTypes: readonly FoodType[];
  /** Probability that the tongue strike lands. */
  catchChance: number;
  /** Probability that the prey notices the toad and runs before the strike. */
  noticeChance: number;
}

const PREY_CLIPS: Partial<Record<FoodType, { idle: string; move: string; flee: string }>> = {
  ground_beetle: { idle: 'idle', move: 'walk', flee: 'run' },
  woodlouse: { idle: 'idle', move: 'scuttle', flee: 'scuttle' },
  earthworm: { idle: 'idle', move: 'crawl', flee: 'burrow' }
};

function makeToadHunt(cfg: ToadHuntConfig): MicroEventDefinition {
  return {
    id: cfg.id,
    title: cfg.title,
    category: 'micro',
    eventKind: 'predatorPrey',
    rarity: cfg.rarity,
    triggerMode: 'ambient',
    flags: { interruptible: true, playerReactive: true, consumesResource: true },
    species: ['bufo_bufo', ...cfg.preyTypes],
    requiredWorldObjects: [...cfg.preyTypes],
    seasons: ['late_summer', 'clear_autumn', 'rain_night'],
    // Toads hunt on damp, mild nights; frost and dry spells keep them dug in
    timePhases: ['DUSK', 'NIGHT'],
    weatherKinds: ['late_summer', 'clear_autumn', 'rain_night'],
    requiredHabitats: [],
    weight: cfg.weight,
    cooldownSeconds: 240,
    maxDurationSeconds: 22,
    repeatable: true,
    maxPlayerDistancePx: 300,
    abortConditions: ['story_event_started'],

    evaluateSpecific(ctx, force): ConditionEvalResult {
      if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
      let best: { id: string; type: FoodType; x: number; y: number; d: number; cover: WorldPoint } | null = null;
      for (const p of ctx.world.getLivePrey()) {
        if (!cfg.preyTypes.includes(p.type) || !p.available) continue;
        const d = dist(p, ctx.playerPosition);
        if (!force && (d < 70 || d > 280)) continue;
        if (force && d > 700) continue;
        if (!ctx.actors.canReserve(`food:${p.id}`, `micro:${cfg.id}`, 300)) continue;
        // The toad sits in cover close by: under a bush, at the hedge foot or in the leaf litter
        const cover = pickCover(ctx, p, 28, 170, ctx.playerPosition);
        if (!cover) continue;
        if (!best || d < best.d) best = { id: p.id, type: p.type, x: p.x, y: p.y, d, cover };
      }
      if (!best) return { eligible: false, failedReasons: ['Keine passende Beute mit Deckung für eine Kröte in Sicht'] };
      return {
        eligible: true,
        failedReasons: [],
        binding: {
          anchor: { x: best.x, y: best.y },
          actorIds: ['ambient_toad', `food:${best.id}`],
          worldObjectId: best.id,
          targetPoint: best.cover,
          meta: { foodId: best.id, foodType: best.type, cover: best.cover }
        }
      };
    },

    createInstance(binding, rng, ownerId): MicroEventInstance {
      const foodId = String(binding.meta?.foodId ?? binding.worldObjectId ?? '');
      const foodType = (binding.meta?.foodType as FoodType | undefined) ?? cfg.preyTypes[0]!;
      const clips = PREY_CLIPS[foodType] ?? { idle: 'idle', move: 'walk', flee: 'run' };
      const cover = (binding.meta?.cover as WorldPoint | undefined) ?? binding.targetPoint ?? binding.anchor;
      const prey: WorldPoint = { ...binding.anchor };
      const preyHome: WorldPoint = { ...binding.anchor };
      let preyFacing: Direction8 = 's';
      const toward = Math.max(1, dist(prey, cover));
      // Strike range: a toad's tongue reaches a few centimetres, so it creeps up to ~2 body lengths
      const ambush: WorldPoint = {
        x: prey.x + ((cover.x - prey.x) / toward) * 24,
        y: prey.y + ((cover.y - prey.y) / toward) * 24
      };
      const preyNotices = rng() < cfg.noticeChance;
      const strikeHits = rng() < cfg.catchChance;
      const watchSeconds = 1.6 + rng() * 1.2;
      let preyRefuge: WorldPoint | null = null;
      // It shows up at the edge of the vegetation, a short crawl from where it will sit and wait
      const approach = Math.max(1, dist(cover, ambush));
      const edge: WorldPoint =
        approach <= 60 ? { ...cover } : { x: ambush.x + ((cover.x - ambush.x) / approach) * 60, y: ambush.y + ((cover.y - ambush.y) / approach) * 60 };
      let toad: WorldPoint = { ...edge };
      let toadFacing: Direction8 = computeLookAt(edge, prey, 's');
      let alpha = 0;
      let preyHeld = false;
      let tongue = 0;
      let elapsed = 0;
      let phaseTime = 0;
      let phase: 'emerge' | 'watch' | 'strike' | 'swallow' | 'prey_flees' | 'retreat' = 'emerge';
      let outcome: 'pending' | 'caught' | 'missed' | 'prey_noticed' | 'stolen_by_player' | 'toad_disturbed' = 'pending';
      const setPhase = (next: typeof phase): void => {
        phase = next;
        phaseTime = 0;
      };

      const holdPrey = (ctx: MicroEventEvalContext, clip: string): void => {
        if (!ctx.world.isPreyAvailable(foodId)) return;
        ctx.world.overridePreyPose(foodId, prey.x, prey.y, preyFacing, clip);
        preyHeld = true;
      };
      const releasePrey = (ctx: MicroEventEvalContext): void => {
        if (preyHeld) ctx.world.clearPreyOverride(foodId);
        preyHeld = false;
      };
      const preyFlees = (ctx: MicroEventEvalContext, why: 'missed' | 'prey_noticed'): void => {
        outcome = why;
        preyRefuge = pickCover(ctx, prey, 20, 140, toad) ?? { x: prey.x + (prey.x - toad.x) * 2, y: prey.y + (prey.y - toad.y) * 2 };
        setPhase('prey_flees');
      };

      const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
        const clip = phase === 'emerge' || phase === 'retreat' ? 'walk' : phase === 'strike' ? 'strike' : phase === 'swallow' ? 'gulp' : 'idle';
        const visuals: MicroActorVisual[] = [
          { id: `${ownerId}_toad`, kind: 'toad', x: toad.x, y: toad.y, facing: toadFacing, clip, liftPx: 0, alpha, scale: 0.8 }
        ];
        if (tongue > 0) {
          const v = DIR_VEC[toadFacing];
          visuals.push({
            id: `${ownerId}_tongue`,
            kind: 'toad_tongue',
            x: toad.x + v.x * 7,
            y: toad.y - 4 + v.y * 3,
            facing: toadFacing,
            clip: 'strike',
            liftPx: 0,
            alpha: 1,
            extra: { tx: prey.x, ty: prey.y - 2, k: tongue }
          });
        }
        const waypoints: MicroWaypointDebug[] = [
          { label: 'Erdkröte', x: toad.x, y: toad.y, kind: 'actor' },
          { label: 'Beute', x: prey.x, y: prey.y, kind: 'waypoint' },
          { label: 'Krötenversteck', x: cover.x, y: cover.y, kind: 'shelter' }
        ];
        return tick(visuals, waypoints, sounds, [], done);
      };

      return {
        definitionId: cfg.id,
        ownerId,
        actorIds: binding.actorIds,
        anchor: binding.anchor,
        getPhase: () => `${phase}(${outcome})`,
        getElapsedSeconds: () => elapsed,
        start(ctx) {
          holdPrey(ctx, clips.idle);
          return build([sound(`${ownerId}_rustle`, 'leaf_rustle_distant', cover, 0.18, 140)]);
        },
        update(dt, ctx) {
          elapsed += dt;
          phaseTime += dt;
          const sounds: MicroSoundEvent[] = [];
          if (ctx.world.isStoryEventRunning()) {
            releasePrey(ctx);
            return emptyTick(false, true);
          }

          // The hedgehog got there first: the toad has nothing left to wait for
          if (outcome === 'pending' && !ctx.world.isPreyAvailable(foodId) && phase !== 'swallow') {
            preyHeld = false;
            outcome = 'stolen_by_player';
            setPhase('retreat');
          }

          // Heavy steps close by send the toad back into its cover
          const pd = dist(ctx.playerPosition, toad);
          if ((phase === 'emerge' || phase === 'watch') && pd < 46 && ctx.playerSpeedPxPerSec > 50) {
            outcome = 'toad_disturbed';
            setPhase('retreat');
          }

          if (phase === 'emerge') {
            alpha = Math.min(1, alpha + dt * 1.6);
            toadFacing = computeLookAt(toad, ambush, toadFacing);
            if (glide(toad, ambush, 18, dt)) setPhase('watch');
            holdPrey(ctx, clips.idle);
          } else if (phase === 'watch') {
            // Utterly still; only the prey moves a little in front of it
            toadFacing = computeLookAt(toad, prey, toadFacing);
            const wobble = Math.sin(elapsed * 1.7) * 4;
            prey.x = preyHome.x + wobble;
            preyFacing = wobble > 0 ? 'e' : 'w';
            holdPrey(ctx, clips.move);
            if (preyNotices && phaseTime >= watchSeconds * 0.6) {
              preyFlees(ctx, 'prey_noticed');
            } else if (phaseTime >= watchSeconds) {
              setPhase('strike');
            }
          } else if (phase === 'strike') {
            tongue = phaseTime < 0.12 ? phaseTime / 0.12 : Math.max(0, 1 - (phaseTime - 0.12) / 0.14);
            if (phaseTime >= 0.26) {
              tongue = 0;
              if (strikeHits) {
                outcome = 'caught';
                ctx.world.hidePreyTemporarily(foodId, 900);
                preyHeld = false;
                setPhase('swallow');
              } else {
                preyFlees(ctx, 'missed');
              }
            }
          } else if (phase === 'swallow') {
            // Toads blink their eyes down to push the prey into the throat: a slow gulp
            if (phaseTime >= 1.5) setPhase('retreat');
          } else if (phase === 'prey_flees') {
            const refuge = preyRefuge ?? cover;
            preyFacing = computeLookAt(prey, refuge, preyFacing);
            const reached = glide(prey, refuge, foodType === 'earthworm' ? 8 : 38, dt);
            holdPrey(ctx, clips.flee);
            if (outcome === 'missed' && phaseTime < 0.1) sounds.push(sound(`${ownerId}_scurry`, 'beetle_scurry', prey, 0.25, 140));
            if (reached || phaseTime > 4) {
              // Gone into the litter for a while; it turns up again later at its usual spot
              releasePrey(ctx);
              ctx.world.hidePreyTemporarily(foodId, 120);
              setPhase('retreat');
            }
          } else if (phase === 'retreat') {
            toadFacing = computeLookAt(toad, edge, toadFacing);
            const home = glide(toad, edge, outcome === 'toad_disturbed' ? 34 : 18, dt);
            if (outcome === 'toad_disturbed' && preyHeld) releasePrey(ctx);
            if (home || phaseTime > 4) alpha = Math.max(0, alpha - dt * 2);
            if (alpha <= 0) {
              releasePrey(ctx);
              return build(sounds, true);
            }
          }
          return build(sounds);
        },
        abort(_reason, ctx) {
          releasePrey(ctx);
        },
        cleanup(ctx) {
          releasePrey(ctx);
        }
      };
    }
  };
}

const ME_038_TOAD_TONGUE: MicroEventDefinition = makeToadHunt({
  id: 'ME-038',
  title: 'Zungenschlag der Erdkröte',
  rarity: 'uncommon',
  weight: 0.9,
  preyTypes: ['woodlouse', 'earthworm'],
  catchChance: 0.75,
  noticeChance: 0.1
});

const ME_066_TOAD_AND_BEETLE: MicroEventDefinition = makeToadHunt({
  id: 'ME-066',
  title: 'Erdkröte & Laufkäfer',
  rarity: 'rare',
  weight: 0.8,
  preyTypes: ['ground_beetle'],
  // Fast, hard-shelled and chemically defended: ground beetles get away far more often
  catchChance: 0.5,
  noticeChance: 0.3
});

// =============================================================================================
// ME-062 – Der angehobene Blumentopf (Asseln stieben auseinander; eine bleibt eingerollt liegen)
// =============================================================================================

function potSpot(ctx: MicroEventEvalContext): WorldPoint | null {
  const bowl = ctx.world.getWaterBowl?.();
  if (bowl) return { x: bowl.x + 34, y: bowl.y + 6 };
  const win = ctx.world.habitats.cottageWindows[0];
  return win ? { x: win.x + 26, y: win.y + 58 } : null;
}

const ME_062_LIFTED_FLOWER_POT: MicroEventDefinition = {
  id: 'ME-062',
  title: 'Der angehobene Blumentopf',
  category: 'micro',
  eventKind: 'humanActivity',
  rarity: 'uncommon',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true, createsResource: true },
  species: ['homo_sapiens', 'armadillidium_vulgare'],
  requiredWorldObjects: ['cottage'],
  seasons: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  // Someone tidies the terrace in the last light, or early before work
  timePhases: ['DUSK', 'DAWN'],
  weatherKinds: ['late_summer', 'clear_autumn', 'rain_night', 'dry_autumn'],
  requiredHabitats: [],
  weight: 0.9,
  cooldownSeconds: 400,
  maxDurationSeconds: 18,
  repeatable: true,
  maxPlayerDistancePx: 380,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const spot = potSpot(ctx);
    if (!spot) return { eligible: false, failedReasons: ['Kein Haus mit Terrasse in diesem Gebiet'] };
    const bonusId = `me062_woodlouse_n${ctx.night}`;
    if (!force && ctx.world.wasBonusPreyConsumed(bonusId)) {
      return { eligible: false, failedReasons: ['Unter dem Topf wurde heute schon gefressen'] };
    }
    return {
      eligible: true,
      failedReasons: [],
      binding: {
        anchor: spot,
        actorIds: ['terrace_flower_pot'],
        worldObjectId: 'terrace_flower_pot',
        meta: { bonusId: force ? `me062_woodlouse_qa_${Math.round(ctx.elapsedNightMinutes * 10)}` : bonusId }
      }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const spot = { ...binding.anchor };
    const bonusId = String(binding.meta?.bonusId ?? `me062_woodlouse_${ownerId}`);
    const side = rng() < 0.5 ? -1 : 1;
    const setDown: WorldPoint = { x: spot.x + side * 24, y: spot.y + 4 };
    const pot: WorldPoint = { ...spot };
    let lift = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let phase: 'door' | 'lift' | 'scatter' | 'linger' | 'done' = 'door';
    let outcome: 'pending' | 'eaten_by_player' | 'crawled_away' | 'rolled_into_crack' = 'pending';
    // Three woodlice run for the nearest crack; one rolls up where it lay (the one the hedgehog can take)
    const runners = [0, 1, 2].map((i) => {
      const a = rng() * Math.PI * 2;
      return {
        pos: { x: spot.x + Math.cos(a) * 4, y: spot.y + Math.sin(a) * 3 },
        target: { x: spot.x + Math.cos(a) * (30 + i * 9), y: spot.y + Math.sin(a) * (18 + i * 5) },
        facing: 's' as Direction8,
        alpha: 1
      };
    });
    const bonus: MicroBonusPrey = {
      id: bonusId,
      ownerEventId: 'ME-062',
      foodType: 'woodlouse',
      x: spot.x + (rng() - 0.5) * 6,
      y: spot.y + 2,
      facing: 's',
      clip: 'idle',
      available: false,
      consumed: false
    };
    let bonusClip = 'curl';
    let bonusAlpha = 1;
    // Seconds of quiet (no hedgehog close) and of walking off; a pill bug only uncurls once it is calm
    let calm = 0;
    let leaving = 0;
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], done = false): MicroEventTickOutput => {
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_pot`, kind: 'flower_pot', x: pot.x, y: pot.y, facing: 's', clip: 'pot', liftPx: lift, alpha: 1, extra: { ringX: spot.x, ringY: spot.y, ring: phase !== 'door' } }
      ];
      if (phase === 'scatter' || phase === 'linger') {
        runners.forEach((r, i) => {
          if (r.alpha > 0) {
            visuals.push({ id: `${ownerId}_louse_${i}`, kind: 'woodlouse', x: r.pos.x, y: r.pos.y, facing: r.facing, clip: 'scuttle', liftPx: 0, alpha: r.alpha, scale: 0.7 });
          }
        });
        if (!bonus.consumed && bonusAlpha > 0) {
          visuals.push({ id: bonus.id, kind: 'woodlouse', x: bonus.x, y: bonus.y, facing: bonus.facing, clip: bonusClip, liftPx: 0, alpha: bonusAlpha, scale: 0.7 });
        }
      }
      const out = tick(
        visuals,
        [
          { label: 'Blumentopf', x: pot.x, y: pot.y, kind: 'waypoint' },
          { label: 'Eingerollte Assel', x: bonus.x, y: bonus.y, kind: 'actor' }
        ],
        sounds,
        [],
        done
      );
      out.bonusPrey = bonus.available && !bonus.consumed ? bonus : null;
      return out;
    };

    return {
      definitionId: 'ME-062',
      ownerId,
      actorIds: binding.actorIds,
      anchor: spot,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      onBonusPreyConsumed(preyId) {
        if (preyId !== bonus.id) return;
        bonus.consumed = true;
        bonus.available = false;
        outcome = 'eaten_by_player';
      },
      start() {
        // Only the house is heard: a door, then the scrape of terracotta on stone
        return build([{ ...sound(`${ownerId}_door`, 'garden_door_shut', { x: spot.x, y: spot.y - 50 }, 0.5, 420, 'neutral'), soundClass: 'environmental' }]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);

        if (phase === 'door') {
          if (phaseTime >= 1.6) setPhase('lift');
        } else if (phase === 'lift') {
          // Up, a short carry to the side, down again
          if (phaseTime < 0.6) lift = (phaseTime / 0.6) * 12;
          else if (phaseTime < 1.5) glide(pot, setDown, 30, dt);
          else lift = Math.max(0, 12 - ((phaseTime - 1.5) / 0.4) * 12);
          if (phaseTime >= 1.9) {
            lift = 0;
            sounds.push({ ...sound(`${ownerId}_set`, 'apple_thud', pot, 0.3, 220, 'neutral'), soundClass: 'environmental' });
            bonus.available = true;
            setPhase('scatter');
          }
        } else if (phase === 'scatter' || phase === 'linger') {
          runners.forEach((r) => {
            r.facing = computeLookAt(r.pos, r.target, r.facing);
            if (glide(r.pos, r.target, 22, dt)) r.alpha = Math.max(0, r.alpha - dt * 2.5);
          });
          if (phase === 'scatter' && phaseTime < 0.1) sounds.push(sound(`${ownerId}_scuttle`, 'woodlouse_curl', spot, 0.22, 150));
          if (phase === 'scatter' && phaseTime >= 1.6) setPhase('linger');
          if (phase === 'linger' && !bonus.consumed) {
            // It stays rolled up while the hedgehog is near; once it is quiet it uncurls and leaves
            const near = dist(ctx.playerPosition, bonus) < 60;
            calm = near && leaving === 0 ? 0 : calm + dt;
            if (leaving > 0 || (phaseTime >= 7 && calm >= 1.5)) {
              leaving += dt;
              bonusClip = 'scuttle';
              bonus.clip = 'walk';
              bonus.facing = side > 0 ? 'w' : 'e';
              bonus.x -= side * 18 * dt;
              bonusAlpha = Math.max(0, 1 - leaving / 1.6);
              if (bonusAlpha <= 0) {
                bonus.available = false;
                outcome = 'crawled_away';
              }
            } else if (phaseTime >= 10) {
              // Never calm for long and not eaten: the ball rolls off into a crack in the soil
              bonus.x += side * 10 * dt;
              bonus.y += 4 * dt;
              bonusAlpha = Math.max(0, bonusAlpha - dt * 0.8);
              if (bonusAlpha <= 0) {
                bonus.available = false;
                outcome = 'rolled_into_crack';
              }
            }
          }
          const runnersGone = runners.every((r) => r.alpha <= 0);
          if (phase === 'linger' && runnersGone && (bonus.consumed || !bonus.available)) {
            setPhase('done');
            return build(sounds, true);
          }
        }
        return build(sounds);
      },
      abort() {},
      cleanup() {}
    };
  }
};

// =============================================================================================
// ME-032 – Steinmarder mit Beute (trägt eine Maus von Deckung zu Deckung)
// =============================================================================================

const ME_032_MARTEN_WITH_PREY: MicroEventDefinition = {
  id: 'ME-032',
  title: 'Steinmarder mit Beute',
  category: 'micro',
  eventKind: 'resourceTransport',
  rarity: 'rare',
  triggerMode: 'ambient',
  flags: { interruptible: true, playerReactive: true },
  species: ['martes_foina', 'apodemus_sylvaticus'],
  requiredWorldObjects: ['hedge'],
  seasons: [...ALL_WEATHER],
  timePhases: ['NIGHT'],
  weatherKinds: [...ALL_WEATHER],
  requiredHabitats: [],
  weight: 0.7,
  cooldownSeconds: 480,
  maxDurationSeconds: 20,
  repeatable: true,
  maxPlayerDistancePx: 340,
  abortConditions: ['story_event_started'],

  evaluateSpecific(ctx, force): ConditionEvalResult {
    if (ctx.world.isStoryEventRunning()) return { eligible: false, failedReasons: ['Story-Event aktiv'] };
    const from = pickCover(ctx, ctx.playerPosition, force ? 70 : 130, force ? 600 : 300);
    if (!from) return { eligible: false, failedReasons: ['Keine Deckung, aus der ein Marder kommen könnte'] };
    // It crosses the hedgehog's field of view: the far cover lies on the other side of the player
    const away = Math.max(1, dist(from, ctx.playerPosition));
    const beyond = {
      x: ctx.playerPosition.x + ((ctx.playerPosition.x - from.x) / away) * 140,
      y: ctx.playerPosition.y + ((ctx.playerPosition.y - from.y) / away) * 140
    };
    const to = pickCover(ctx, beyond, 0, 160) ?? pickCover(ctx, from, 150, 340);
    if (!to || dist(to, from) < 110) return { eligible: false, failedReasons: ['Kein zweites Versteck in Reichweite'] };
    return {
      eligible: true,
      failedReasons: [],
      binding: { anchor: from, actorIds: ['marten_wild'], targetPoint: to, meta: { from, to } }
    };
  },

  createInstance(binding, rng, ownerId): MicroEventInstance {
    const from = (binding.meta?.from as WorldPoint | undefined) ?? binding.anchor;
    const to = (binding.meta?.to as WorldPoint | undefined) ?? binding.targetPoint ?? binding.anchor;
    const pauseAt = 0.35 + rng() * 0.3;
    const total = Math.max(1, dist(from, to));
    let pos: WorldPoint = { ...from };
    let facing: Direction8 = computeLookAt(from, to, 'e');
    let alpha = 0;
    let elapsed = 0;
    let phaseTime = 0;
    let paused = false;
    let steps = 0;
    let phase: 'enter' | 'carry' | 'pause' | 'dash' | 'vanish' = 'enter';
    let outcome: 'pending' | 'carried_to_cover' | 'hurried_past_hedgehog' = 'pending';
    const walk = walker(44, 10);
    const setPhase = (next: typeof phase): void => {
      phase = next;
      phaseTime = 0;
    };

    const build = (sounds: MicroSoundEvent[] = [], scents: MicroScentEmission[] = [], done = false): MicroEventTickOutput => {
      // Mouse and marten share a single depth-sorted pose, including when facing away.
      const clip = phase === 'dash' ? 'carry_run' : phase === 'carry' ? 'carry' : 'carry_wait';
      const visuals: MicroActorVisual[] = [
        { id: `${ownerId}_marten`, kind: 'marten', x: pos.x, y: pos.y, facing, clip, liftPx: 0, alpha, scale: 0.9 }
      ];
      return tick(
        visuals,
        [
          { label: 'Steinmarder', x: pos.x, y: pos.y, kind: 'actor' },
          { label: 'Ziel-Versteck', x: to.x, y: to.y, kind: 'shelter' }
        ],
        sounds,
        scents,
        done
      );
    };

    return {
      definitionId: 'ME-032',
      ownerId,
      actorIds: binding.actorIds,
      anchor: from,
      getPhase: () => `${phase}(${outcome})`,
      getElapsedSeconds: () => elapsed,
      start() {
        return build([sound(`${ownerId}_rustle`, 'hedge_rustle', from, 0.3, 220)]);
      },
      update(dt, ctx) {
        elapsed += dt;
        phaseTime += dt;
        const sounds: MicroSoundEvent[] = [];
        const scents: MicroScentEmission[] = [];
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const pd = dist(ctx.playerPosition, pos);

        // A hedgehog in the open right on its path: the marten does not drop its catch, it hurries
        if ((phase === 'carry' || phase === 'pause') && pd < 80 && !ctx.playerInCover) {
          outcome = 'hurried_past_hedgehog';
          sounds.push(sound(`${ownerId}_bolt`, 'marten_escape_rustle', pos, 0.45, 240));
          setPhase('dash');
        }

        if (phase === 'enter') {
          alpha = Math.min(1, alpha + dt * 2);
          if (alpha >= 1) setPhase('carry');
        }
        if (phase === 'carry' || phase === 'dash') {
          const step = walk(pos, facing, to, dt, ctx, phase === 'dash' ? 96 : 44);
          pos = step.pos;
          facing = step.facing;
          if (Math.floor(elapsed / 0.6) > steps) {
            steps = Math.floor(elapsed / 0.6);
            sounds.push(sound(`${ownerId}_step_${steps}`, 'marten_steps', pos, 0.16, 150));
          }
          if (phase === 'carry' && !paused && dist(pos, from) >= total * pauseAt) {
            paused = true;
            setPhase('pause');
          }
          if (step.arrived || dist(pos, to) < 8 || phaseTime > 12) {
            if (outcome === 'pending') outcome = 'carried_to_cover';
            setPhase('vanish');
          }
        } else if (phase === 'pause') {
          // Head up, scenting; it looks over if the hedgehog is close
          if (pd < 170) facing = computeLookAt(pos, ctx.playerPosition, facing);
          if (phaseTime >= 1.4) {
            facing = computeLookAt(pos, to, facing);
            setPhase('carry');
          }
        } else if (phase === 'vanish') {
          alpha = Math.max(0, alpha - dt * 2.5);
          if (alpha <= 0) return build(sounds, scents, true);
        }
        if (phaseTime < dt * 1.5 && phase === 'carry') {
          scents.push({
            id: `${ownerId}_musk_${Math.round(elapsed)}`,
            sourceId: `${ownerId}_marten`,
            label: 'Marder mit Beute',
            species: 'marten',
            x: pos.x,
            y: pos.y,
            radius: 170,
            strength: 0.7,
            ttlSeconds: 20
          });
        }
        return build(sounds, scents);
      },
      abort() {},
      cleanup() {}
    };
  }
};

export const PAKET_H_MICRO_EVENTS: readonly MicroEventDefinition[] = [
  ME_038_TOAD_TONGUE,
  ME_066_TOAD_AND_BEETLE,
  ME_062_LIFTED_FLOWER_POT,
  ME_032_MARTEN_WITH_PREY
];
