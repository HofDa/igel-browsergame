import assert from 'node:assert/strict';
import { valleyFlora, floraMask, invasiveMask } from '../src/game/config/valleyFlora';
import { createGardenWorldDefinition } from '../src/game/config/worldData';
import { trailCoverage } from '../src/game/config/gardenTrails';
import { migrateSaveData } from '../src/game/systems/SaveSystem';

const world = createGardenWorldDefinition();
const width = world.tilesX * world.tileSize;
const height = world.tilesY * world.tileSize;
const trail = trailCoverage(width, height, 1);
const old = migrateSaveData({version: 1});
assert.equal(old?.missions.flora, 0);
assert.equal(migrateSaveData({version: 2, missions: {flora: 65535}})?.missions.flora, floraMask);
assert.equal(valleyFlora.filter(plant => plant.bit & invasiveMask).length, 2);
assert.equal(new Set(valleyFlora.map(p => p.bit)).size, valleyFlora.length);
for (const {key, sites, bit} of valleyFlora) {
  assert.equal(bit & (bit-1), 0);
  for (const [x,y] of sites) {
    assert.ok(x > 0 && x < width && y > 0 && y < height);
    const solid = world.solidColliders.some(r => x >= r.x && x <= r.x+r.width && y >= r.y && y <= r.y+r.height);
    assert.ok(!solid && trail[y*width+x]! <= 130, key + ' on path or obstacle at ' + [x,y]);
  }
}
console.log('Valley flora sites, discovery flags and migration passed.');
