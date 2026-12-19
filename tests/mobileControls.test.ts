import assert from 'node:assert/strict';
import type { Direction8 } from '../src/game/config/gameConfig';
import { gaitForDeflection, MOBILE_CONTROLS, speedForDeflection } from '../src/game/config/mobileControls';
import { VirtualJoystick } from '../src/game/input/VirtualJoystick';
import { readTouchPreferences, saveTouchPreferences } from '../src/game/input/touchPreferences';
import { InteractionSelector } from '../src/game/systems/InteractionTargets';
import { computePlayerMovement, resolveFacing8, resolveSteadyFacing8 } from '../src/game/systems/MovementSystem';

let count = 0;
function test(name: string, run: () => void): void {
  run();
  count++;
  console.log(`  ok  ${name}`);
}
const near = (a: number, b: number, tolerance = 1e-6): void =>
  assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`);
const rad = (degrees: number): number => (degrees * Math.PI) / 180;

// --- Speed
test('still inside the dead zone, moving just outside it', () => {
  assert.equal(speedForDeflection(0), 0);
  assert.equal(speedForDeflection(0.1), 0);
  assert.equal(speedForDeflection(NaN), 0);
  assert.ok(speedForDeflection(0.101) > 0 && speedForDeflection(0.101) < 0.001);
  near(speedForDeflection(0.24), 0.2);
  assert.deepEqual([0.05, 0.2, 0.5, 0.9].map(gaitForDeflection), ['still', 'sneak', 'walk', 'run']);
});

test('more deflection is never slower, and the curve does not jump', () => {
  for (let d = 0; d < 1; d += 0.005) {
    const step = speedForDeflection(d + 0.005) - speedForDeflection(d);
    assert.ok(step >= 0 && step < 0.03, `at ${d}`);
  }
  assert.equal(speedForDeflection(1), 1);
  assert.equal(speedForDeflection(5), 1);
});

test('gaits match the noise rules: sneaking < 26 px/s, walking < 82 px/s, running above', () => {
  assert.ok(speedForDeflection(0.349) * 98 < 26);
  assert.ok(speedForDeflection(0.749) * 98 < 82);
  assert.ok(speedForDeflection(0.9) * 98 > 82);
});

// --- Joystick
test('floating stick follows excess travel and reverses without lifting', () => {
  const stick = new VirtualJoystick();
  stick.start(1, 100, 200, 65);
  stick.move(1, 158, 200);
  assert.deepEqual([stick.originX, stick.originY], [100, 200]);
  stick.move(1, 400, 200);
  assert.deepEqual([stick.originX, stick.originY], [335, 200]);
  near(stick.knobX, 65);
  near(stick.axis.x, 1);
  near(stick.axis.y, 0);
  stick.move(1, 335, 200);
  near(stick.axis.x, 0);
  stick.move(1, 270, 200);
  near(stick.axis.x, -1);
});

test('fixed stick keeps its centre even after a long swipe', () => {
  const stick = new VirtualJoystick();
  stick.start(7, 100, 200, 56, false);
  stick.move(7, 400, 200);
  stick.move(7, 300, 200);
  assert.deepEqual([stick.originX, stick.originY, stick.axis.x], [100, 200, 1]);
});

test('straight paths tolerate drift without snapping diagonal steering', () => {
  const stick = new VirtualJoystick();
  stick.start(1, 0, 0, 56);
  stick.move(1, 44, -3);
  near(stick.axis.y, 0);
  stick.move(1, 2, 40);
  near(stick.axis.x, 0);
  stick.move(1, 32, 24);
  near(stick.axis.y / stick.axis.x, 0.75);
});

test('every direction reaches full speed, with gentle assistance only near cardinal axes', () => {
  for (let a = 0; a < 360; a += 5) {
    const stick = new VirtualJoystick();
    stick.start(1, 0, 0, 65);
    stick.move(1, Math.cos(rad(a)) * 90, Math.sin(rad(a)) * 90);
    near(Math.hypot(stick.axis.x, stick.axis.y), 1);
    const alignment = stick.axis.x * Math.cos(rad(a)) + stick.axis.y * Math.sin(rad(a));
    assert.ok(alignment >= Math.cos(rad(6)), `angle ${a}`);
    if (a % 90 === 0 || (a % 90 >= 15 && a % 90 <= 75)) near(alignment, 1);
  }
});

test('digging rests a held stick until an intentional drag in either mode', () => {
  for (const floating of [true, false]) {
    const stick = new VirtualJoystick();
    stick.start(1, 0, 0, 56, floating);
    stick.move(1, 70, 0);
    stick.rest();
    assert.deepEqual([stick.pointerId, stick.axis.x, stick.axis.y], [1, 0, 0]);
    assert.equal(stick.move(1, 67, 1), false);
    assert.equal(stick.move(1, 90, 2), true);
    assert.ok(stick.axis.x > 0);
    stick.end(1);
    assert.equal(stick.move(1, 100, 0), false);
  }
});

test('only the finger that holds it can move or release it', () => {
  const stick = new VirtualJoystick();
  assert.ok(stick.start(7, 0, 0, 65));
  assert.equal(stick.start(8, 50, 50, 65), false);
  assert.equal(stick.move(8, 50, 0), false);
  stick.move(7, 65, 0);
  assert.equal(stick.end(8), false);
  near(stick.axis.x, 1);
  assert.ok(stick.end(7));
  assert.deepEqual([stick.axis.x, stick.axis.y, stick.deflection, stick.pointerId], [0, 0, 0, null]);
  assert.equal(stick.move(7, 65, 0), false, 'a late move after release must do nothing');
});

// --- Movement
const step = (x: number, y: number, facing: Direction8 = 's') => computePlayerMovement(x, y, {
  baseSpeed: 98, isExhausted: false, isInCover: false, currentFacing: 'down', currentFacing8: facing
} as Parameters<typeof computePlayerMovement>[2]);

test('diagonals are not faster, with stick or keys', () => {
  near(Math.hypot(step(1, 1).vx, step(1, 1).vy), 98);
  near(Math.hypot(step(1, 0).vx, step(1, 0).vy), 98);
});

test('the stick sets the speed', () => {
  const speed = speedForDeflection(0.2);
  near(Math.hypot(step(speed, 0).vx, step(speed, 0).vy), 98 * speed);
});

test('heading near a border of two directions does not flicker', () => {
  let facing: Direction8 = 'e';
  for (let i = 0; i < 40; i++) {
    const a = rad(22.5 + (i % 2 ? 5 : -5));
    facing = resolveSteadyFacing8(Math.cos(a), Math.sin(a), facing);
    assert.equal(facing, 'e');
  }
  assert.equal(resolveSteadyFacing8(Math.cos(rad(33)), Math.sin(rad(33)), 'e'), 'se');
});

test('keyboard directions turn at once, from any facing', () => {
  const all: Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
  for (const from of all) {
    for (let a = 0; a < 360; a += 45) {
      const x = Math.cos(rad(a));
      const y = Math.sin(rad(a));
      assert.equal(resolveSteadyFacing8(x, y, from), resolveFacing8(x, y, from), `${from} to ${a}`);
    }
  }
});

// --- Choice of interaction target
test('nothing in reach: no target', () => {
  const s = new InteractionSelector();
  s.begin(0, 0, 'e');
  assert.equal(s.target, null);
});

test('the nearer one of a kind wins', () => {
  const s = new InteractionSelector();
  s.begin(0, 0, 'n');
  s.consider('food', 'far', 20, 0);
  s.consider('food', 'close', -8, 0);
  assert.equal(s.target?.id, 'close');
});

test('at equal distance the one ahead wins', () => {
  for (const [facing, id] of [['e', 'right'], ['w', 'left']] as const) {
    const s = new InteractionSelector();
    s.begin(0, 0, facing);
    s.consider('food', 'left', -16, 0);
    s.consider('food', 'right', 16, 0);
    assert.equal(s.target?.id, id);
  }
});

test('food beats a hideout or shelter nearby, whatever the order', () => {
  for (const flip of [false, true]) {
    const s = new InteractionSelector();
    s.begin(0, 0, 'e');
    const add = [
      () => s.consider('food', 'worm', 16, 0),
      () => s.consider('shelter', 'nest', 12, 0),
      () => s.consider('hideout', 'leaves', 14, 0)
    ];
    for (const f of flip ? add.reverse() : add) f();
    assert.equal(s.target?.id, 'worm');
  }
});

test('the target does not flicker between two similar ones, but changes when one is clearly nearer', () => {
  const s = new InteractionSelector();
  const at = (x: number): string | undefined => {
    s.begin(x, 0, 'n');
    s.consider('food', 'a', -10, 0);
    s.consider('food', 'b', 10, 0);
    return s.target?.id;
  };
  assert.equal(at(-2), 'a');
  assert.equal(at(2), 'a');
  assert.equal(at(-2), 'a');
  assert.equal(at(8), 'b');
  assert.equal(at(1), 'b');
});

test('a target out of reach is dropped', () => {
  const s = new InteractionSelector();
  s.begin(0, 0, 'e');
  s.consider('food', 'worm', 5, 0);
  s.begin(200, 0, 'e');
  assert.equal(s.target, null);
});

test('touch targets and gaps are big enough', () => {
  const { curlPx, interactPx, sensePx, gapPx } = MOBILE_CONTROLS.buttons;
  assert.ok(interactPx >= 72 && interactPx > curlPx && interactPx > sensePx);
  for (const size of [curlPx, sensePx]) assert.ok(size >= 56 && size <= 68);
  assert.ok(gapPx >= 12 && gapPx <= 16);
});

test('touch settings round trip and tolerate corrupt data or disabled storage', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const defaults = { stickSide: 'left', stickMode: 'floating', large: false, vibration: false };
  const custom = { stickSide: 'right', stickMode: 'fixed', large: true, vibration: true } as const;
  let data = 'broken';
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true, value: { getItem: () => data, setItem: (_: string, value: string) => { data = value; } }
    });
    assert.deepEqual(readTouchPreferences(), defaults);
    data = '{"stickSide":"other","stickMode":"magic","large":"no","vibration":1}';
    assert.deepEqual(readTouchPreferences(), defaults);
    saveTouchPreferences(custom);
    assert.deepEqual(readTouchPreferences(), custom);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw Error('disabled'); } });
    saveTouchPreferences(custom);
    assert.deepEqual(readTouchPreferences(), defaults);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

console.log(`${count} mobile control tests passed`);
