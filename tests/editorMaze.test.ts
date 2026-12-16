import assert from 'node:assert/strict';
import { maze } from '../src/game/editor/Maze';
import { barrier, climbVerdict, type Wall } from '../src/game/editor/Landscape';

// Deterministic random numbers so a failure can be reproduced.
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

for (const [cols, rows] of [[3, 3], [8, 5], [20, 14]] as const) {
  const cell = 48, x = 100, y = 200;
  const {walls, entrance, exit} = maze(x, y, cols, rows, cell, random);
  const blocked = (ax: number, ay: number, bx: number, by: number) => walls.some(w => w.dy
    ? ax !== bx && w.x === x + Math.max(ax, bx) * cell && y + ay * cell >= w.y && y + (ay + 1) * cell <= w.y + w.dy
    : ay !== by && w.y === y + Math.max(ay, by) * cell && x + ax * cell >= w.x && x + (ax + 1) * cell <= w.x + w.dx);
  // Every cell is reachable from the entrance: a perfect maze with no sealed-off rooms.
  const er = Math.floor((entrance.y - y) / cell), xr = Math.floor((exit.y - y) / cell);
  const seen = new Set([`0,${er}`]);
  const queue: [number, number][] = [[0, er]];
  while (queue.length) {
    const [c, r] = queue.shift()!;
    for (const [nc, nr] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]] as const) {
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || seen.has(`${nc},${nr}`) || blocked(c, r, nc, nr)) continue;
      seen.add(`${nc},${nr}`);
      queue.push([nc, nr]);
    }
  }
  assert.equal(seen.size, cols * rows, `${cols}×${rows}: all cells reachable`);
  assert.ok(seen.has(`${cols - 1},${xr}`), 'exit cell reachable');
  // The entrance and exit are open, every other border cell is closed.
  assert.ok(!walls.some(w => w.dy && w.x === x && entrance.y > w.y && entrance.y < w.y + w.dy), 'entrance open');
  assert.ok(!walls.some(w => w.dy && w.x === x + cols * cell && exit.y > w.y && exit.y < w.y + w.dy), 'exit open');
  // A perfect maze has cols*rows-1 openings between cells: internal wall length adds up.
  const length = walls.reduce((sum, w) => sum + w.dx + w.dy, 0) / cell;
  const internal = (cols - 1) * rows + (rows - 1) * cols;
  assert.equal(length - (2 * cols + 2 * rows - 2), internal - (cols * rows - 1), `${cols}×${rows}: wall length`);
  assert.ok(walls.every(w => (w.dx === 0) !== (w.dy === 0)), 'straight runs');
  console.log(`  [PASS] Labyrinth ${cols}×${rows}: ${walls.length} Heckenstücke, alle Gänge erreichbar`);
}

// Climbing verdicts follow the juvenile hedgehog's limits (walk ≤5 cm, step ≤10 cm, climb ≤15 cm with grip).
const wall = (type: Wall['type'], heightCm: number, grip: number): Wall => ({type, x: 0, y: 0, dx: 32, dy: 0, heightCm, grip});
const cases: [Wall, string][] = [
  [wall('step', 4, .88), '→ begehbar'],
  [wall('step', 9, .88), '✓ steigt drüber'],
  [wall('step', 13, .88), '✓ kletterbar [F]'],
  [wall('step', 13, .7), '✓ kletterbar [F]'],
  [wall('step', 13, .25), '✗ zu glatt'],
  [wall('dry-stone', 14, .7), '✗ zu glatt'],
  [wall('dry-stone', 14, .88), '✓ kletterbar [F]'],
  [wall('step', 20, .88), '✗ zu hoch'],
  [wall('dry-stone', 40, .88), '✗ zu hoch']
];
for (const [w, expected] of cases) assert.equal(climbVerdict(w), expected, `${w.type} ${w.heightCm} cm grip ${w.grip}`);
assert.equal(barrier({type: 'fence', x: 0, y: 0, dx: 32, dy: 0}, 0).passability, 'blocked');
assert.equal(barrier(wall('step', 8, .88), 0).interactionType, 'automatic');
console.log('  [PASS] Kletterhöhen und Oberflächen');
console.log('\nALL EDITOR MAZE AND CLIMBING TESTS PASSED!');
