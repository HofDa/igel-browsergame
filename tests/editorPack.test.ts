import assert from 'node:assert/strict';
import { animals, assets, categories, category, collectibles, label, moods, readables, sheets, solidByDefault, type Placement } from '../src/game/editor/Encounters';
import { groupProgress } from '../src/game/editor/Pickups';
import { footprint } from '../src/game/editor/Portraits';
import { ANIMAL_VOICE_IDS } from '../src/game/systems/AnimalVoices';
import { VOICE_TRANSFORMS } from '../src/game/systems/VoiceTransformer';

// Every speaker in the editor has a voice and an animal effect, and every voice has a sprite.
assert.deepEqual([...animals.keys()].sort(), [...ANIMAL_VOICE_IDS].sort());
for (const id of ANIMAL_VOICE_IDS) assert.ok(VOICE_TRANSFORMS[id], id);
for (const id of ['cat', 'marten', 'hen', 'sparrow', 'snail', 'bat', 'mole', 'marmot', 'raven', 'burying_beetle', 'salamander', 'lizard', 'squirrel', 'spider']) assert.ok(animals.has(id), id);
// Animals already in the game but not preloaded are placeable too, birds under their own key.
for (const id of ['squirrel', 'salamander', 'garden_frog', 'hen_white', 'chick', 'bird_robin', 'bird_kingfisher']) assert.ok(sheets.has(id), id);
assert.equal(sheets.get('bird_robin')!.key, 'art_bird_robin');
assert.equal(new Set([...sheets.values()].map(s => s.key)).size, sheets.size, 'one texture key per sheet');
console.log('  [PASS] ' + animals.size + ' Sprecher mit Stimme und Bild');

// Library categories: each asset belongs to exactly one, and the obvious ones land in the right place.
assert.equal(new Set(assets).size, assets.length, 'no duplicate assets');
const count = Object.fromEntries(Object.keys(categories).filter(c => c !== 'all').map(c => [c, assets.filter(a => category(a) === c).length]));
console.log('  ', JSON.stringify(count));
for (const [id, expected] of [['fox', 'animals'], ['ladybird', 'animals'], ['acorn', 'game'], ['notice-board', 'game'],
  ['signpost', 'game'], ['apple-tree', 'plants'], ['daisy', 'plants'], ['dog-rose', 'plants'], ['hedgerow', 'plants'],
  ['flower-pot', 'things'], ['doghouse', 'things'], ['tractor', 'things'], ['wooden-fence', 'things'],
  ['mole', 'animals'], ['bird_robin', 'animals'], ['squirrel', 'animals'], ['chestnut', 'game'], ['beetle-shell', 'game'],
  ['bracken-large', 'plants'], ['fly-agaric', 'plants'], ['nettles', 'plants'], ['autumn-crocus', 'plants'], ['lily-pads', 'plants'],
  ['insect-hotel', 'things'], ['chestnut-roaster', 'things'], ['wine-barrel', 'things'], ['molehill', 'things'], ['plank-bridge', 'things']] as const) {
  assert.equal(category(id), expected, id);
}
for (const id of [...collectibles, ...readables]) assert.ok(!/-/.test(label(id)) || label(id).includes(' '), 'German label for ' + id);
assert.equal(label('acorn'), 'Eichel');
assert.equal(label('cat'), 'Katzy Perry · Katze');
assert.equal(label('fox'), 'Rotfuchs');
assert.equal(label('ladybird'), 'Marienkäfer');
assert.equal(label('mole'), 'Buddel Spencer · Maulwurf');
assert.equal(label('burying_beetle'), 'Grab Pitt · Totengräber');
assert.equal(label('marmot'), 'Bill Murmel · Alpenmurmeltier');
assert.equal(label('raven'), 'Stefan Rabe · Kolkrabe');
assert.equal(label('salamander'), 'Salamandra Bullock · Feuersalamander');
assert.equal(label('lizard'), 'Echsl Rose · Mauereidechse');
assert.equal(label('sparrow'), 'Käpt’n Jack Spatz · Spatz');
assert.equal(label('marten'), 'Marder Moroder · Steinmarder');
assert.equal(label('squirrel'), 'Reinhold Eichhörner · Eichhörnchen');
assert.equal(label('spider'), 'Jannik Spinner · Kreuzspinne');
assert.equal(label('avs-marker'), 'AVS-Markierungsstein');
assert.equal(label('dog-warning-sign'), 'Hundewarnschild');
assert.equal(label('bird_robin'), 'Rotkehlchen');
assert.equal(label('insect-hotel'), 'Insektenhotel');
for (const id of solidByDefault) assert.ok(assets.includes(id), 'solid default ' + id);
// Every scenery prop from the autumn pack has a German name.
for (const id of ['leaf-pile', 'hollow-log', 'brush-pile', 'mossy-stump', 'honey-fungus', 'molehill-row', 'windfall', 'stepping-stones',
  'bird-bath', 'barrel-stack', 'leaf-rake', 'watering-can', 'birdhouse', 'lantern', 'crate', 'plank-ramp', 'walnut', 'beechnuts', 'mushroom-small']) {
  assert.ok(assets.includes(id), id);
  assert.ok(/^[A-ZÄÖÜ]/.test(label(id)), 'German label for ' + id);
}
assert.equal(moods.warm[1], '♥');
console.log('  [PASS] Bibliothek und Namen');

// Collectible groups: pieces sharing a flag count together, a piece without a flag counts alone.
const piece = (id: string, sets?: string): Placement => ({id, asset: 'acorn', x: 0, y: 0, scale: 1, flip: false, radius: 30,
  event: '', after: false, lines: [], collect: true, ...(sets ? {sets} : {})});
const items = [piece('a', 'eicheln'), piece('b', 'eicheln'), piece('c', 'eicheln'), piece('d'), piece('e', 'federn')];
const done = new Set(['a', 'c', 'e']);
assert.deepEqual(groupProgress(items, items[1]!, id => done.has(id)), {found: 2, total: 3});
assert.deepEqual(groupProgress(items, items[3]!, id => done.has(id)), {found: 0, total: 1});
assert.deepEqual(groupProgress(items, items[4]!, id => done.has(id)), {found: 1, total: 1});
console.log('  [PASS] Sammelgruppen');

// Solid scenery blocks a flat strip at its base.
const r = footprint({...piece('x'), x: 200, y: 300}, 100, 120);
assert.deepEqual(r, {x: 170, y: 278, width: 60, height: 22});
assert.equal(footprint({...piece('x'), x: 0, y: 10}, 6, 10).height, 8);
console.log('  [PASS] Feste Kulisse');
console.log('\nALL EDITOR ASSET PACK TESTS PASSED!');
