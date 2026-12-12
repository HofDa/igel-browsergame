import assert from 'node:assert/strict';
import { landscapeAt, landscapes, landscapeMask, waal, waalY, wading } from '../src/game/config/valleyHabitats';
import { createGardenWorldDefinition } from '../src/game/config/worldData';
import { trailCoverage } from '../src/game/config/gardenTrails';
import { buildMicroHabitatIndex } from '../src/game/systems/WildlifeMicroEvents';
import { migrateSaveData } from '../src/game/systems/SaveSystem';
import { stories } from '../src/game/systems/GardenStories';

const world = createGardenWorldDefinition();
const { orchard, hedge, vines, waal: stream, pond, farm, road, wood, chestnut } = landscapes;
const route = [
  [323,742,orchard], [1060,704,hedge], [2012,217,vines], [1712,746,stream],
  [2992,705,pond], [3634,501,farm], [4340,560,road], [4708,513,wood], [6208,512,chestnut]
] as const;
for (const [x,y,place] of route) assert.equal(landscapeAt({x,y}),place);
assert.equal(landscapeAt(stories[1]!),stream);
assert.equal(wading(stories[1]!),false);
assert.ok(wading({x:1644,y:waalY(1644)}));
assert.equal(wading({x:waal.bridge,y:waalY(waal.bridge)}),false);
assert.equal(migrateSaveData({version:1})?.missions.landscapes,0);
assert.equal(migrateSaveData({version:2,missions:{landscapes:1023}})?.missions.landscapes,landscapeMask);
const habitats = buildMicroHabitatIndex(world);
assert.ok(habitats.appleTrees.some(p=>p.x===307));
assert.ok(habitats.appleTrees.every(p=>p.x<4200));
const width = world.tilesX*world.tileSize;
const paths = trailCoverage(width,world.tilesY*world.tileSize,1);
for (const tree of world.props.filter(p=>p.treeSpecies==='chestnut')) {
  const box = tree.collider!;
  for(let y=box.y;y<box.y+box.height;y++){
    for(let x=box.x;x<box.x+box.width;x++) assert.ok(paths[y*width+x]! < 128, tree.id);
  }
  for(const p of [...world.foodSpawns,...world.hiddenFoodSources,...stories]){
    assert.ok(Math.hypot(p.x-tree.x,p.y-tree.y+9)>22,tree.id + ' near ' + p.x + ',' + p.y);
  }
}
for(const id of ['hideout_waal','hideout_drywall','hideout_chestnut']){
  const p = world.hiddenFoodSources.find(h=>h.id===id)!;
  assert.ok(p && !wading(p));
  assert.ok(!world.solidColliders.some(r=>p.x>=r.x && p.x<=r.x+r.width && p.y>=r.y && p.y<=r.y+r.height));
}
console.log('Nine landscapes, Waal, foraging, trees, paths and saves passed.');
