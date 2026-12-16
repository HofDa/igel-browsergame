import assert from 'node:assert/strict';
import { trailCoverage } from '../src/game/config/gardenTrails';
import { createGardenWorldDefinition } from '../src/game/config/worldData';
import { GARDEN_POND } from '../src/game/config/waterGarden';
import { wx } from '../src/game/config/worldLayout';

const world = createGardenWorldDefinition();
const width = world.tilesX * world.tileSize;
const height = world.tilesY * world.tileSize;
const step = 2;
const mask = trailCoverage(width, height, step);
const cols = width / step;
const index = (x: number, y: number) => Math.floor(y / step) * cols + Math.floor(x / step);

// Check connectivity of the worn ground, independently of gameplay collision and AI.
function follow(x: number, y: number, targetX: number, targetY: number) {
  const start = index(x, y);
  assert.ok(mask[start] >= 128);
  const stack = [start];
  const visited = new Uint8Array(mask.length);
  visited[start] = 1;
  while (stack.length) {
    const p = stack.pop()!;
    for (const q of [p - 1, p + 1, p - cols, p + cols]) {
      if (!visited[q] && mask[q] >= 128) {
        visited[q] = 1;
        stack.push(q);
      }
    }
  }
  assert.ok(visited[index(targetX, targetY)], 'Disconnected route at ' + targetX);
  return visited;
}

const [west, east] = GARDEN_POND.shores.filter(s => s.material === 'silt').sort((a,b) => a.geometry.x - b.geometry.x);
const bank = ({ geometry: r }: typeof west) => [r.x + r.width / 2, r.y + r.height / 2] as const;
const orchard = follow(208, 794, ...bank(west));
const yard = follow(...bank(east), wx(4200), 560);
assert.equal(orchard[index(...bank(east))], 0, 'No dry shortcut across the pond');
follow(wx(4488), 560, wx(6198), 538);

for (const barrier of world.barriers) {
  const gate = barrier.passageGeometry?.geometry;
  if (!gate) continue;
  const centre = index(gate.x + gate.width / 2, gate.y + gate.height / 2);
  assert.ok(orchard[centre] || yard[centre], barrier.id);
}
console.log('Garden paths reach all gates and both banks, and resume after the road.');
