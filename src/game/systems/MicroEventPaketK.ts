import { compostFlag } from './MicroEventChains';
import { GARDEN_GATE, type WorldPoint } from '../config/worldData';
import { dist, emptyTick, sound, tick } from './MicroEventPaketD';
import type {
  ConditionEvalResult, MicroActorVisual, MicroBonusPrey, MicroEventBinding, MicroEventDefinition,
  MicroEventEvalContext, MicroEventTickOutput, MicroSoundKind
} from './WildlifeMicroEvents';

const defaults = {
  category: 'micro', triggerMode: 'ambient', timePhases: ['DUSK', 'NIGHT'],
  flags: { interruptible: true }, seasons: [], weatherKinds: [], species: [],
  requiredHabitats: [], requiredWorldObjects: [], weight: 1, cooldownSeconds: 240,
  maxPlayerDistancePx: 240, repeatable: true, abortConditions: ['story_event_started']
} as const;

function unavailable(reason: string): ConditionEvalResult {
  return { eligible: false, failedReasons: [reason] };
}

function bind(anchor: WorldPoint, actor: string, meta?: MicroEventBinding['meta']): ConditionEvalResult {
  return { eligible: true, failedReasons: [], binding: { anchor: { x: anchor.x, y: anchor.y }, actorIds: [actor], meta } };
}

function nearest<T extends WorldPoint>(sites: readonly T[], player: WorldPoint): T | undefined {
  let best: T | undefined;
  for (const site of sites) {
    if (!best || dist(site, player) < dist(best, player)) best = site;
  }
  return best;
}

function visual(id: string, kind: MicroActorVisual['kind'], at: WorldPoint, clip: string): MicroActorVisual {
  return { id, kind, x: at.x, y: at.y, facing: 's', clip, alpha: 1, liftPx: 0 };
}

function cue(id: string, kind: MicroSoundKind, at: WorldPoint, range = 170) {
  return { ...sound(id, kind, at, 0.45, range, 'neutral'), soundClass: 'environmental' as const };
}

// Each script owns its timeline. All mutable state belongs to this single activation.
interface Script {
  frame(ctx: MicroEventEvalContext, time: number, previous: number): MicroEventTickOutput;
  eat?(id: string): void;
}

function event(def: Omit<MicroEventDefinition, 'createInstance'>,
  script: (binding: MicroEventBinding, owner: string, random: () => number) => Script): MicroEventDefinition {
  return {
    ...def,
    evaluateSpecific(ctx, force) {
      if (ctx.world.isStoryEventRunning()) return unavailable('Story-Event aktiv');
      return def.evaluateSpecific(ctx, force);
    },
    createInstance(binding, random, ownerId) {
      const timeline = script(binding, ownerId, random);
      let elapsed = 0;
      let phase = 'start';
      const advance = (ctx: MicroEventEvalContext, dt: number): MicroEventTickOutput => {
        if (ctx.world.isStoryEventRunning()) return emptyTick(false, true);
        const previous = elapsed;
        elapsed += dt;
        const out = timeline.frame(ctx, elapsed, previous);
        if (out.done) phase = 'completed';
        else if (out.visuals.length) phase = out.visuals[0]!.clip;
        out.waypoints.push({ ...binding.anchor, label: def.title, kind: 'waypoint' });
        return out;
      };
      return {
        ownerId, definitionId: def.id, actorIds: binding.actorIds, anchor: binding.anchor,
        getElapsedSeconds: () => elapsed, getPhase: () => phase,
        start: ctx => advance(ctx, 0), update: (dt, ctx) => advance(ctx, dt),
        onBonusPreyConsumed: timeline.eat, abort() {}, cleanup() {}
      };
    }
  };
}

const anoint = event({
  ...defaults, id: 'ME-041', title: 'Einspeicheln', eventKind: 'comfortBehavior', rarity: 'very_rare',
  species: ['erinaceus_europaeus'], requiredHabitats: ['hedge', 'leafLitter'], maxDurationSeconds: 10,
  evaluateSpecific(ctx) {
    const spot = nearest(ctx.world.habitats.anointSpots.filter(p => dist(p, ctx.playerPosition) >= 48), ctx.playerPosition);
    return spot ? bind(spot, 'npc_hedgehog') : unavailable('Kein freier Laub- oder Heckenrand');
  }
}, ({ anchor }, id, random) => {
  const facing = random() < 0.5 ? 'w' : 'e';
  return {
    frame(_ctx, t) {
      const clip = t < 1.5 ? 'sniff' : t < 3.2 ? 'chew' : t < 7.3 ? 'anoint' : 'idle';
      const hog = visual(id, 'hedgehog_npc', anchor, clip);
      hog.facing = facing;
      hog.extra = { tint: 0xc9b8a4 };
      hog.alpha = Math.min(1, t * 2, Math.max(0, 9 - t));
      return tick([hog], [], [], [], t >= 9);
    }
  };
});

const scratch = event({
  ...defaults, id: 'ME-043', title: 'Kratzen', eventKind: 'comfortBehavior', rarity: 'uncommon',
  species: ['erinaceus_europaeus'], timePhases: [], maxDurationSeconds: 3, cooldownSeconds: 90,
  evaluateSpecific(ctx, force) {
    if (!force && (ctx.playerSpeedPxPerSec > 0 || ctx.playerCurled || ctx.playerIdle === false)) {
      return unavailable('Der Igel ist beschäftigt');
    }
    return bind(ctx.playerPosition, 'player_idle');
  }
}, ({ anchor }, id) => ({
  frame(ctx, t) {
    if (t >= 1.42 || ctx.playerSpeedPxPerSec > 0 || ctx.playerCurled || ctx.playerIdle === false) return emptyTick(true);
    const pose = visual(id, 'player_scratch', anchor, 'scratch');
    pose.extra = { frame: Math.floor(t * 17) };
    return tick([pose], []);
  }
}));

const branch = event({
  ...defaults, id: 'ME-049', title: 'Fallender Ast', eventKind: 'environmental', rarity: 'rare',
  requiredWorldObjects: ['garden_tree'], timePhases: [], maxDurationSeconds: 20,
  evaluateSpecific(ctx, force) {
    if (!force && (ctx.wind?.strength ?? 0) < 0.35 && ctx.weather === 'late_summer') return unavailable('Kaum Wind');
    const landing = nearest(ctx.world.habitats.branchLandings, ctx.playerPosition);
    return landing ? bind(landing, 'falling_branch', { treeX: landing.treeX }) : unavailable('Kein freier Boden unter dem Baum');
  }
}, ({ anchor, meta }, id) => ({
  frame(_ctx, t, prev) {
    const u = Math.min(1, t / 0.85);
    const stick = visual(id, 'prop', anchor, u < 1 ? 'fall' : 'land');
    stick.x += (Number(meta!.treeX) - anchor.x) * (1 - u);
    stick.liftPx = 78 * (1 - u * u) + (t > 0.85 && t < 1.15 ? 5 * Math.sin((t - 0.85) * Math.PI / 0.3) : 0);
    stick.extra = { key: 'fallen-branch', angle: -45 * (1 - u), depthBias: u < 1 ? 80 : -8 };
    stick.alpha = Math.max(0, Math.min(1, 18 - t));
    const sounds = prev < 0.85 && t >= 0.85 ? [cue(id, 'branch_snap', anchor)] : [];
    return tick([stick], [], sounds, [], t >= 18);
  }
}));

export const burstFlag = (night: number, plant: string) => `me055_${plant}_n${night}`;
const balsam = event({
  ...defaults, id: 'ME-055', title: 'Springkraut', eventKind: 'environmental', rarity: 'seasonal',
  triggerMode: 'reactive', flags: { persistentEffect: true, playerReactive: true },
  timePhases: [], weatherKinds: ['late_summer', 'clear_autumn'], seasons: ['late_summer', 'clear_autumn'],
  requiredWorldObjects: ['balsam'], maxPlayerDistancePx: 34, cooldownSeconds: 3, maxDurationSeconds: 3,
  evaluateSpecific(ctx, force) {
    const plant = nearest(ctx.world.habitats.balsam.filter(p =>
      force || !ctx.world.wasBonusPreyConsumed(burstFlag(ctx.night, p.id))), ctx.playerPosition);
    return plant ? bind(plant, plant.id, { flag: burstFlag(ctx.night, plant.id) }) : unavailable('Keine reife Kapsel');
  }
}, ({ anchor, meta }, id) => ({
  frame(ctx, t, prev) {
    const flag = String(meta!.flag);
    const pop = prev < 0.12 && t >= 0.12;
    if (pop) ctx.world.markBonusPreyConsumed(flag);
    const seeds = visual(id, 'balsam_seeds', anchor, 'burst');
    seeds.extra = { age: t - 0.12 };
    const out = tick(t >= 0.12 ? [seeds] : [], [], pop ? [cue(id, 'seed_pop', anchor, 90)] : [], [], t >= 1.3);
    out.worldChanged = pop;
    return out;
  }
}));

const compost = event({
  ...defaults, id: 'ME-061', title: 'Komposteimer', eventKind: 'humanActivity', rarity: 'uncommon',
  flags: { createsResource: true, persistentEffect: true, playerReactive: true }, requiredHabitats: ['compost'],
  requiredWorldObjects: ['compost_heap'], species: ['homo_sapiens', 'lumbricus_terrestris'],
  triggerMode: 'reactive', maxPlayerDistancePx: 110, maxDurationSeconds: 19, cooldownSeconds: 120,
  evaluateSpecific(ctx, force) {
    const heap = nearest(ctx.world.habitats.compost, ctx.playerPosition);
    if (!heap) return unavailable('Kein Komposthaufen');
    const flag = compostFlag(heap.id);
    const wormId = flag + '_worm_n' + ctx.night;
    const enriched = ctx.world.wasBonusPreyConsumed(flag);
    if (!force && !enriched && ctx.nightPhase !== 'DUSK') return unavailable('Der Eimer kommt in der Dämmerung');
    if (!force && ctx.world.wasBonusPreyConsumed(wormId)) return unavailable('Heute schon gefressen');
    return bind(heap, heap.id, { flag, wormId, enriched });
  }
}, ({ anchor, meta }, id) => {
  let hiddenUntil = 0;
  let exposure = 0;
  let scented = false;
  const worm: MicroBonusPrey = {
    id: String(meta!.wormId), ownerEventId: 'ME-061', foodType: 'earthworm',
    x: anchor.x, y: anchor.y + 12, facing: 'e', clip: 'walk', consumed: false, available: false
  };
  return {
    eat(preyId) {
      if (preyId === worm.id) worm.consumed = true;
    },
    frame(ctx, t, prev) {
      const pouring = !meta!.enriched;
      const deposit = pouring && prev < 1.4 && t >= 1.4;
      if (deposit) ctx.world.markBonusPreyConsumed(String(meta!.flag));
      const visuals: MicroActorVisual[] = [];
      if (pouring && t < 2.8) {
        const bucket = visual(id, 'compost_bucket', anchor, 'pour');
        bucket.extra = { time: t };
        visuals.push(bucket);
      }
      const age = t - (pouring ? 3.5 : 0.5);
      if (age >= 0 && !worm.consumed) {
        worm.x = anchor.x + Math.min(age, 10) * 1.8;
        if (ctx.playerSpeedPxPerSec > 66 && dist(ctx.playerPosition, worm) < 52) hiddenUntil = t + 1.5;
        const hiding = t < hiddenUntil || age >= 10;
        exposure = Math.max(0, Math.min(1, exposure + (t - prev) * (hiding ? -5 : 3)));
        const body = visual(worm.id, 'earthworm', worm, hiding ? 'burrow' : 'crawl');
        body.facing = worm.facing;
        body.alpha = exposure;
        if (exposure > 0) visuals.push(body);
        worm.available = !hiding && exposure >= 0.9 && age > 0.3 && !ctx.world.wasBonusPreyConsumed(worm.id);
      }
      const out = tick(visuals, [], deposit ? [cue(id, 'hedge_rustle', anchor)] : [], [], worm.consumed || age >= 11);
      if (!scented && age >= -2 && age < 0) {
        scented = true;
        out.scents.push({ id: id + '_soil', sourceId: worm.id, label: 'Frische Erde', species: 'earthworm',
          x: worm.x, y: worm.y, radius: 110, strength: 0.8, ttlSeconds: -age });
      }
      out.worldChanged = deposit;
      if (worm.available && !worm.consumed) out.bonusPrey = worm;
      return out;
    }
  };
});

const bicycle = event({
  ...defaults, id: 'ME-064', title: 'Fahrrad', eventKind: 'humanActivity', rarity: 'uncommon',
  triggerMode: 'reactive', requiredWorldObjects: ['village_road'], maxDurationSeconds: 8, maxPlayerDistancePx: 210,
  evaluateSpecific(ctx) {
    const lane = ctx.world.habitats.cycleLane;
    return lane ? bind({ x: lane.x, y: ctx.playerPosition.y }, 'village_cyclist', { lane }) : unavailable('Kein Straßenrand');
  }
}, ({ anchor, meta }, id) => {
  const lane = meta!.lane as { top: number; bottom: number };
  const duration = (lane.bottom - lane.top) / 180;
  let heard = false;
  return {
    frame(ctx, t) {
      const rider = visual(id, 'prop', anchor, 'ride');
      rider.y = lane.bottom - 180 * t;
      rider.extra = { key: Math.floor(t * 5) % 2 ? 'cyclist-a' : 'cyclist-b', headlight: true };
      const passing = !heard && rider.y <= ctx.playerPosition.y + 54 && dist(rider, ctx.playerPosition) < 280;
      if (passing) heard = true;
      const sounds = passing ? [cue(id, 'bicycle_roll', rider, 300)] : [];
      return tick([rider], [], sounds, [], t >= duration);
    }
  };
});

const gate = event({
  ...defaults, id: 'ME-065', title: 'Gartentor', eventKind: 'humanActivity', rarity: 'rare',
  triggerMode: 'reactive', maxPlayerDistancePx: 96, requiredWorldObjects: ['garden_gate'], maxDurationSeconds: 17,
  evaluateSpecific(ctx) {
    if (ctx.gateLocked) return unavailable('Mäher-Aufgabe noch aktiv');
    return bind({ x: GARDEN_GATE.x + GARDEN_GATE.width / 2, y: GARDEN_GATE.y + GARDEN_GATE.height / 2 }, 'garden_gate');
  }
}, ({ anchor }, id) => ({
  frame(ctx, t, prev) {
    if (ctx.gateLocked) return emptyTick(true);
    const leaf = visual(id, 'garden_gate', anchor, t < 1 ? 'open' : t < 13 ? 'pass' : 'close');
    leaf.extra = { open: Math.max(0, Math.min(1, t, 14 - t)) };
    const sounds = prev < 13.95 && t >= 13.95 ? [cue(id, 'garden_door_shut', anchor)] : [];
    return tick([leaf], [], sounds, [], t >= 14);
  }
}));

export const PAKET_K_MICRO_EVENTS = [anoint, scratch, branch, balsam, compost, bicycle, gate];
