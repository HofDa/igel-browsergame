import assert from 'node:assert/strict';
import { landscapeAt, landscapes, landscapeMask, waal, waalY, wading } from '../src/game/config/valleyHabitats';
import { createGardenWorldDefinition } from '../src/game/config/worldData';
import { trailCoverage } from '../src/game/config/gardenTrails';
import { buildMicroHabitatIndex } from '../src/game/systems/WildlifeMicroEvents';
import { migrateSaveData } from '../src/game/systems/SaveSystem';
import { stories } from '../src/game/systems/GardenStories';
import { PLACED_STRETCHES, WORLD_LAYOUT_VERSION, fromLayout, stretchById, wx } from '../src/game/config/worldLayout';
import { LINDEN_MEADOW, STRETCH_INFO, STRETCH_MOMENTS, WAAL_PATH, allStretchContent, stretchPathY } from '../src/game/config/journeyStretches';

const world = createGardenWorldDefinition();
const { orchard, hedge, vines, waal: stream, pond, farm, road, wood, chestnut } = landscapes;
const route = [
  [323,742,orchard], [1060,704,hedge], [wx(2012),217,vines], [wx(1712),746,stream],
  [wx(2992),705,pond], [wx(3634),501,farm], [wx(4340),560,road], [wx(4708),513,wood], [wx(6208),512,chestnut]
] as const;
for (const [x,y,place] of route) assert.equal(landscapeAt({x,y}),place);
assert.equal(landscapeAt(stories[1]!),stream);
assert.equal(wading(stories[1]!),false);
assert.ok(wading({x:wx(1644),y:waalY(wx(1644))}));
assert.equal(wading({x:waal.bridge,y:waalY(waal.bridge)}),false);
assert.equal(migrateSaveData({version:1})?.missions.landscapes,0);
assert.equal(migrateSaveData({version:2,missions:{landscapes:1023}})?.missions.landscapes,1023);
assert.equal(migrateSaveData({version:2,missions:{landscapes:0xfffffff}})?.missions.landscapes,landscapeMask);
assert.equal(landscapeMask,0xfffffff);
// Saved positions follow the layout they were written in.
assert.equal(fromLayout(undefined, 2000), wx(2000));
assert.equal(fromLayout(2, 2000 + 2560), wx(2000));
assert.equal(fromLayout(2, 1472 + 100), stretchById('field_margin').left + 100);
assert.equal(fromLayout(3, 2000 + 2560 + 1792), wx(2000));
assert.equal(fromLayout(3, 1472 + 2560 + 100), stretchById('wet_meadow').left + 100);
assert.equal(fromLayout(3, 1472 + 2560 + 1792 + 30), wx(1472 + 30));
assert.equal(fromLayout(4, 3000 + 11776), wx(3000));
assert.equal(fromLayout(4, 10304 + 100), stretchById('apple_rows').left + 100);
assert.equal(fromLayout(4, 2624 + 6144 + 40), stretchById('dry_slope').left + 40);
assert.equal(fromLayout(5, 5700 + 27136), wx(5700));
assert.equal(fromLayout(5, 30432 + 50), stretchById('chestnut_path').left + 50);
assert.equal(fromLayout(5, 30432 - 2048 + 70), stretchById('vineyard_terrace').left + 70);
assert.equal(fromLayout(6, 5700 + 29440), wx(5700));
assert.equal(fromLayout(6, 32736 + 50), stretchById('chestnut_path').left + 50);
assert.equal(fromLayout(6, 32736 - 2304 + 90), stretchById('tappeiner_path').left + 90);
// Layout 7 had no Lindenwiese: everything from the Moos on moved east by its width.
const linden = stretchById('linden_meadow');
assert.equal(fromLayout(7, 1472 + 2560 + 100), stretchById('wet_meadow').left + 100);
assert.equal(fromLayout(7, 1472 + 50), stretchById('field_margin').left + 50);
assert.equal(fromLayout(7, 5700 + 36096), wx(5700));
assert.equal(stretchById('wet_meadow').left, linden.right);
assert.equal(fromLayout(WORLD_LAYOUT_VERSION, 12345), 12345);
// The Lindenwiese: the brooks are wet underfoot except on the bridge and the stepping stones, the
// river never reaches the path, and the linden stands on its knoll clear of the path.
const M = LINDEN_MEADOW;
for (let x = linden.left; x < linden.right; x += 8)
  assert.ok(M.river.y(x)-M.river.halfWidth-stretchPathY(linden,x) > 100, 'the river keeps clear of the path at ' + x);
for (const b of M.brooks) {
  const mid = Math.round((b.y0+b.y1)/2);
  assert.ok(Math.abs(b.crossing.y-stretchPathY(linden,b.crossing.x)) < 4, 'the path crosses each brook');
  assert.equal(wading(b.crossing), b.crossing.kind === 'ford');
  const away = b.crossing.y + 40 < b.y1 ? b.crossing.y + 40 : b.crossing.y - 40;
  assert.ok(wading({x:b.x(away),y:away}), 'wading in the brook away from the crossing');
  assert.equal(wading({x:b.x(mid)+b.halfWidth+20,y:mid}), false);
}
assert.ok(M.hill.y+M.hill.ry > stretchPathY(linden,M.hill.x), 'the path climbs over the foot of the knoll');
assert.ok(stretchPathY(linden,M.linden.x)-M.linden.y > 50, 'the linden stands clear of the path');
const lindenContent = allStretchContent().find(c => c.stretch.id === 'linden_meadow')!;
const tree = lindenContent.props.find(p => p.sprite === 'giant-linden')!;
assert.ok(tree && tree.collider);
const water = (p: {x:number,y:number}) => wading(p) || Math.abs(p.y-M.river.y(p.x)) < M.river.halfWidth+12;
for (const p of [...lindenContent.foodSpawns, ...lindenContent.hiddenFoodSources]) {
  assert.ok(!water(p), p.id + ' lies in the water');
  const c = tree.collider!;
  assert.ok(!(p.x>=c.x && p.x<=c.x+c.width && p.y>=c.y && p.y<=c.y+c.height), p.id + ' lies inside the linden');
}
assert.deepEqual(STRETCH_MOMENTS().filter(m => m.id.startsWith('linden_')).map(m => m.id), ['linden_tree','linden_spring']);
// The Waal of the Waalweg: wet underfoot in its channel, dry on the path and under the Kandel.
const waalPath = stretchById('waal_path');
const onChannel = waalPath.left + 300;
assert.ok(wading({x:onChannel,y:WAAL_PATH.y(onChannel)}));
assert.equal(wading({x:onChannel,y:stretchPathY(waalPath,onChannel)}),false);
const inFlume = (WAAL_PATH.flume[0]+WAAL_PATH.flume[1])/2;
assert.equal(wading({x:inFlume,y:WAAL_PATH.y(inFlume)}),false);
for (let x = waalPath.left; x < waalPath.right; x += 8)
  assert.ok(Math.abs(WAAL_PATH.y(x)-stretchPathY(waalPath,x)) > 48, 'the Waal keeps clear of the path at ' + x);
const momentBits = STRETCH_MOMENTS().map(m => m.bit);
assert.ok(momentBits.every(b => b > 0) && new Set(momentBits).size === momentBits.length, 'moment bits are unique');
for (const s of PLACED_STRETCHES) {
  const info = STRETCH_INFO[s.id];
  assert.equal(landscapeAt({x:(s.left+s.right)/2,y:info.profile[0]![1]}).bit,info.landscapeBit);
}
const habitats = buildMicroHabitatIndex(world);
assert.ok(habitats.appleTrees.some(p=>p.x===307));
assert.ok(habitats.appleTrees.every(p=>p.x<wx(4200)));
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
console.log('Twenty-eight landscapes, the Lindenwiese, both Waale, foraging, trees, paths and saves passed.');
