import assert from 'node:assert/strict';
import { GARDEN_POND, TERRACE_POND } from '../src/game/config/waterGarden';
import { createGardenWorldDefinition } from '../src/game/config/worldData';
import { wx } from '../src/game/config/worldLayout';
import {
  PondSwimChallenge,
  TERRACE_POND_MAX_STAMINA_S,
  TERRACE_POND_TREATS
} from '../src/game/systems/PondSwimChallenge';

const world = createGardenWorldDefinition();
assert.equal(world.waterBodies[0]!.id, GARDEN_POND.id, 'GARDEN_POND stays waterBodies[0] for wildlife/e2e contracts');
assert.ok(world.waterBodies.some((w) => w.id === TERRACE_POND.id), 'TERRACE_POND is registered in world');

// Verify no food spawns or hidden food sources sit inside TERRACE_POND
const insideTerracePond = (x: number, y: number) => {
  const g = TERRACE_POND.geometry;
  return x >= g.x && x <= g.x + g.width && y >= g.y && y <= g.y + g.height;
};
for (const f of world.foodSpawns) {
  assert.ok(!insideTerracePond(f.x, f.y), `Food ${f.id} must not overlap TERRACE_POND`);
}
for (const h of world.hiddenFoodSources) {
  assert.ok(!insideTerracePond(h.x, h.y), `Hideout ${h.id} must not overlap TERRACE_POND`);
}

// All 3 floating treats lie strictly inside TERRACE_POND
for (const t of TERRACE_POND_TREATS) {
  assert.ok(insideTerracePond(t.x, t.y), `Treat ${t.id} must lie inside TERRACE_POND`);
}

// Verify swim current, lily-pad breath refill, frog leap, HUD cues, exit triumph & timeout retry
const ch = new PondSwimChallenge();
ch.onEnter('terrace-pond-west');
assert.equal(ch.entrySide, 'west');

// Mid-pond current pushes gently west-southwest
const vel = ch.currentVelocity({ x: wx(2100), y: 540 });
assert.ok(vel.vx < 0 && vel.vy > 0, 'Waal-fed current pushes west-southwest');

// Step 6s away from treats -> remaining drops by 6s
const s1 = ch.step(6, { x: wx(1980), y: 525 });
assert.equal(s1.timedOut, false);
assert.equal(s1.collected, undefined);
assert.ok(Math.abs(ch.remainingSeconds - (TERRACE_POND_MAX_STAMINA_S - 6)) < 0.01);

// Swim onto first floating beetle pocket -> collects once & refills breath!
const t0 = TERRACE_POND_TREATS[0]!;
const s2 = ch.step(0.5, { x: t0.x + 5, y: t0.y });
assert.equal(s2.collected?.id, t0.id);
assert.equal(ch.isTreatAvailable(t0.id), false);
assert.ok(ch.remainingSeconds > TERRACE_POND_MAX_STAMINA_S - 3, 'Collecting a lily-pad beetle restores swim breath');
// Passing over same spot again does not double-collect
const s3 = ch.step(0.5, { x: t0.x, y: t0.y });
assert.equal(s3.collected, undefined);

// Swim near resting frog -> leaps into the reeds
assert.equal(ch.frogSnapshot().visible, true);
const sFrog = ch.step(0.2, { x: wx(2105), y: 528 });
assert.equal(sFrog.frogLeaped, true);
assert.ok(ch.frogSnapshot().jumpHeight > 0);

// HUD guides player cleanly onto the east wooden ramp
const rampHud = ch.hud({ x: wx(2224), y: 540 });
assert.match(rampHud.name, /Weinbergteich/);
assert.match(rampHud.cue, /Holzrampe/);

// Reaching east ramp counts as crossed
assert.equal(ch.onExit('terrace-pond-ramp'), true);
assert.equal(ch.crossed, true);

// Timeout resets safely to entry shore
ch.onEnter('terrace-pond-south');
const sOut = ch.step(TERRACE_POND_MAX_STAMINA_S + 1, { x: wx(2050), y: 560 });
assert.equal(sOut.timedOut, true);
assert.deepEqual(sOut.retryPoint, { x: wx(2016), y: 642 });

console.log('Garden 2 Terrace Pond geometry, current, lily-pad breath treats, frog leap and exit passed.');
