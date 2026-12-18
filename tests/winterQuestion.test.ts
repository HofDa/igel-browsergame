import assert from 'node:assert/strict';
import {
  WINTER2_MASK, WINTER_ACTOR_ASSETS, WINTER_BEATS, WINTER_JOURNAL_SIZE, WINTER_MASK, actorsOf, WINTER_NEST, dueWinterBeat, isWinter2, winterBeat, winterBit, winterJournal,
  winterLine, type WinterContext
} from '../src/game/systems/WinterQuestion';
import { LIVED_FLAGS } from '../src/game/systems/TrailMemories';
import { migrateSaveData } from '../src/game/systems/SaveSystem';
import { PLACED_STRETCHES, WORLD_LAYOUT_VERSION, fromLayout, stretchById, wx } from '../src/game/config/worldLayout';
import { chapterTitles } from '../src/game/systems/AutumnChapters';
import { PANELS } from '../src/game/story/scriptPanels';
import { CAST, parseBeats } from '../src/game/story/Script';

const base: WinterContext = { stage: 0, stories: 0, lived: 0, flags: [], crossed: 0, foot: { x: 300, y: 600 } };
const ids = WINTER_BEATS.map(b => b.id);

// Bits are unique within each bitfield, saved and never larger than the masks.
const ids1 = ids.filter(id => !isWinter2(id));
const ids2 = ids.filter(isWinter2);
assert.equal(new Set(ids1.map(winterBit)).size, ids1.length);
assert.equal(new Set(ids2.map(winterBit)).size, ids2.length);
assert.equal(ids1.reduce((mask, id) => mask | winterBit(id), 0), WINTER_MASK);
assert.equal(ids2.reduce((mask, id) => mask | winterBit(id), 0), WINTER2_MASK);
assert.equal(migrateSaveData({ version: 2, missions: { winter: 2 ** 31 } })!.missions.winter, 0);
assert.equal(migrateSaveData({ version: 2, missions: { winter: 5, winter2: 3, nameIndex: 5 } })!.missions.winter2, 3);
assert.equal(migrateSaveData({ version: 2, missions: { winter: 5, nameIndex: 5 } })!.missions.nameIndex, 5);
assert.equal(migrateSaveData({ version: 2, missions: {} })!.missions.winter, undefined, 'Older saves are marked for catch-up');

// Nothing is due at the start; each encounter makes its answer due, once.
assert.equal(dueWinterBeat(0, base), undefined);
const steps: [Partial<WinterContext>, string, string?][] = [
  [{ stories: 1 }, 'rosi'],
  // Katzy's answer is followed by the empty skin under the linden.
  [{ flags: ['minka-fragt'] }, 'minka', 'uhuhaut'],
  [{ flags: ['fritzi-raetsel'] }, 'fritzi'],
  [{ flags: ['kapitel-linde'] }, 'lotte'],
  [{ stories: 2 }, 'pippa'],
  [{ lived: LIVED_FLAGS.FOX_COOP }, 'bruno'],
  [{ stories: 8 }, 'leni'],
  [{ crossed: 1 }, 'owl'],
  [{ crossed: 2 }, 'badger'],
  [{ stories: 16 }, 'toni']
];
for (const [change, id, then] of steps) {
  const beat = dueWinterBeat(0, { ...base, ...change });
  assert.equal(beat?.id, id);
  assert.equal(dueWinterBeat(winterBit(beat!.id), { ...base, ...change })?.id, then, id + ' is told once');
}
// The new characters wait at their places, each in its own night.
assert.equal(dueWinterBeat(0, { ...base, foot: { x: 930, y: 690 } })?.id, 'grab');
assert.equal(dueWinterBeat(0, { ...base, stage: 1, foot: { x: 930, y: 690 } }), undefined, 'Buddel Spencer only in night 1');
assert.equal(dueWinterBeat(0, { ...base, foot: { x: 1040, y: 704 } })?.id, 'zaunpfahl');
for (const id of ['fledi', 'salamandra', 'spinner', 'herbert', 'eichhoerner', 'mo', 'rabe', 'grabriel', 'echsl'] as const) {
  const beat = winterBeat(id);
  assert.ok(beat.actor, id + ' is drawn where it waits');
}
const eggs = { ...base, stage: 2, lived: LIVED_FLAGS.FOX_COOP, foot: winterBeat('hennifer').actor!.at };
const yard = winterBit('bruno') | winterBit('maeher');
assert.equal(dueWinterBeat(yard, eggs)?.id, 'hennifer', 'Hennifer talks even without an eaten egg');
assert.equal(winterBeat('hennifer').scene(eggs), '3.11b-ohne-ei');
assert.equal(winterBeat('hennifer').scene({ ...eggs, eggs: 1 }), '3.11b');

// Night 5 beats wait for the place; the first snowflake is only ever played by hand.
const at = (id: 'village_edge' | 'larch_hollow' | 'alm_meadow' | 'windthrow' | 'cow_pasture' | 'vineyard_terrace', t: number, stage = 4) => {
  const s = stretchById(id);
  return { ...base, stage, foot: { x: s.left + s.gap * t, y: 530 } };
};
assert.equal(dueWinterBeat(0, at('larch_hollow', .2))?.id, 'frost');
assert.equal(dueWinterBeat(winterBit('frost'), at('larch_hollow', .2)), undefined);
assert.equal(dueWinterBeat(winterBit('frost'), at('larch_hollow', .7))?.id, 'larch');
assert.equal(dueWinterBeat(0, at('larch_hollow', .7, 3)), undefined, 'Not before night 5');
assert.equal(dueWinterBeat(winterBit('frost') | winterBit('larch'), at('alm_meadow', .6))?.id, 'mo');
assert.equal(dueWinterBeat(winterBit('frost') | winterBit('larch') | winterBit('mo'), at('alm_meadow', .8))?.id, 'rabe');
assert.equal(dueWinterBeat(0, at('windthrow', .3))?.id, 'grabriel');
assert.equal(dueWinterBeat(0, at('cow_pasture', .6)), undefined, 'The cows belong to night 6');
assert.equal(dueWinterBeat(0, at('cow_pasture', .6, 5))?.id, 'cows');
assert.equal(dueWinterBeat(winterBit('cows'), at('vineyard_terrace', .4, 5))?.id, 'echsl');
assert.equal(dueWinterBeat(0, { ...base, stage: 5, foot: WINTER_NEST }), undefined, 'The nest is night 7');
// Hasi Hilton and Bad Bunny box between the apple rows in night 3: two hares, both animated.
const orchard = (t: number, stage = 2) => {
  const s = stretchById('apple_rows');
  return { ...base, stage, foot: { x: s.left + s.gap * t, y: 530 } };
};
assert.equal(dueWinterBeat(winterBit('salamandra'), orchard(.4)), undefined, 'Not before the middle of the orchard');
assert.equal(dueWinterBeat(winterBit('salamandra'), orchard(.7))?.id, 'hasen');
assert.equal(dueWinterBeat(0, orchard(.7, 1)), undefined, 'Not before night 3');
assert.equal(winterBeat('hasen').scene(orchard(.7)), '3.2c');
assert.deepEqual(actorsOf(winterBeat('hasen')).map(a => [a.asset, a.clip]), [['hare', 'box_e'], ['hare_buck', 'box_w']]);
assert.ok(WINTER_ACTOR_ASSETS.includes('hare_buck'), 'Bad Bunny is loaded with the others');
assert.equal(dueWinterBeat(0, { ...base, stage: 6, foot: WINTER_NEST })?.id, 'arrival');
// Jannik Spinner (farm_orchard, night 4) and Reinhold Eichhörner (larch_hollow, night 5) live in winter2.
const farm = { ...base, stage: 3, foot: { x: stretchById('farm_orchard').left + stretchById('farm_orchard').gap * .6, y: 530 } };
assert.equal(dueWinterBeat(0, farm, 0)?.id, 'spinner');
assert.equal(dueWinterBeat(0, farm, winterBit('spinner')), undefined);
assert.equal(dueWinterBeat(winterBit('frost') | winterBit('larch'), at('larch_hollow', .8), 0)?.id, 'eichhoerner');
assert.equal(dueWinterBeat(winterBit('frost') | winterBit('larch'), at('larch_hollow', .8), winterBit('eichhoerner')), undefined);
// Rehhanna grazes in the village garden in night 4; Sau'l Goodman roots in the vineyard in night 6, after Echsl Rose.
assert.equal(dueWinterBeat(0, at('village_edge', .5, 3)), undefined, 'Not before the house garden');
assert.equal(dueWinterBeat(0, at('village_edge', .7, 3), winterBit('spinner'))?.id, 'rehhanna');
assert.equal(winterBeat('rehhanna').scene(base), '4.2b');
assert.equal(dueWinterBeat(winterBit('cows') | winterBit('echsl'), at('vineyard_terrace', .45, 5))?.id, 'goodman');
assert.equal(dueWinterBeat(winterBit('cows') | winterBit('echsl'), at('vineyard_terrace', .35, 5)), undefined, 'Not before the rooted-up vines');
assert.equal(winterBeat('goodman').scene(base), '6.3b');
assert.deepEqual(['rehhanna', 'goodman'].map(id => actorsOf(winterBeat(id as 'goodman'))[0].asset), ['roe_deer', 'boar']);
assert.match(PANELS['4.5'], /Better call Sau’l/, 'Falter White sets up the running gag');
assert.match(PANELS['6.3b'], /Falter White/, 'Sau’l Goodman pays it off');
for (const who of ['Rehhanna', 'Sau’l Goodman']) assert.ok(CAST[who], who);
assert.ok(parseBeats(PANELS['6.3b']).some(b => b.who === 'Sau’l Goodman'), 'Quoted words inside a line do not break the speaker');
assert.equal(dueWinterBeat(WINTER_MASK & ~winterBit('snow'), { ...base, stage: 6, stories: 31, lived: 63, flags: ['minka-fragt', 'fritzi-raetsel', 'kapitel-linde'], crossed: 3, eggs: 1, foot: WINTER_NEST }, WINTER2_MASK), undefined);

// Lines adapt to what the hedgehog knows; every answer has its journal line.
assert.match(winterLine(winterBeat('cows'), { flags: ['kapitel-linde'], lived: 0 }).text, /Dalai Lahms Laubhaufen/);
assert.doesNotMatch(winterLine(winterBeat('cows'), { flags: [], lived: 0 }).text, /Dalai/);
assert.match(winterLine(winterBeat('snow'), { flags: [], lived: LIVED_FLAGS.FOX_COOP }).text, /Kläff Bezos hatte recht/);
assert.match(winterLine(winterBeat('snow'), { flags: [], lived: LIVED_FLAGS.FOX_COOP }).text, /Sieben Nächte Angst\. Vor Wasser\./);
assert.doesNotMatch(winterLine(winterBeat('snow'), { flags: [], lived: 0 }).text, /Kläff/);
assert.match(winterLine(winterBeat('bruno'), base).text, /Das war der Fuchs/);
assert.match(winterLine(winterBeat('bruno'), base).text, /Buchhändler/);
assert.match(winterLine(winterBeat('grab'), base).text, /Buddel Spencer/);
assert.match(winterLine(winterBeat('grabriel'), base).text, /Grab Pitt/);
assert.match(winterLine(winterBeat('grabriel'), base).text, /Schokoladenseite/);
assert.match(winterLine(winterBeat('cows'), { flags: [], lived: 0 }).text, /Kim Kuhdashian/);
assert.match(winterLine(winterBeat('cows'), { flags: [], lived: 0 }).text, /Milka Kunis/);
assert.equal(winterJournal(0, 0).length, 0);
assert.equal(winterJournal(WINTER_MASK, WINTER2_MASK).length, WINTER_JOURNAL_SIZE);
assert.match(winterLine(winterBeat('spinner'), base).text, /Jannik Spinner/);
assert.match(winterLine(winterBeat('eichhoerner'), base).text, /Reinhold Eichhörner/);
assert.deepEqual(winterJournal(winterBit('toni') | winterBit('rosi')), [winterBeat('rosi').journal, winterBeat('toni').journal]);
// A dash between two quotes would become a silent narrator clip.
for (const beat of WINTER_BEATS) for (const lived of [0, 63]) {
  assert.doesNotMatch(winterLine(beat, { flags: [], lived }).text, /“ – „/, beat.id);
}
for (const [id, panel] of Object.entries(PANELS)) {
  assert.doesNotMatch(panel, /“ – „/, id);
  // Every speaker in the script is known to the cast; every beat has text.
  for (const beat of parseBeats(panel)) {
    assert.ok(beat.text, id);
    if (beat.who) assert.ok(CAST[beat.who], `${id}: unknown speaker ${beat.who}`);
  }
}

// Seven chapters. The mountains belong to night 5: the larch hollow, the Alm and the windthrow follow the root hollow.
assert.deepEqual(chapterTitles, ['Das leere Nest', 'Alle wissen Bescheid', 'Ein roter Schatten', 'Zwei Ahnungslose', 'Noch nicht',
  'Bergab ist auch eine Richtung', 'Das war’s schon?']);
const order = PLACED_STRETCHES.map(s => s.id);
assert.deepEqual(order.slice(order.indexOf('village_edge'), order.indexOf('cow_pasture') + 1),
  ['village_edge', 'larch_hollow', 'alm_meadow', 'windthrow', 'cow_pasture']);
assert.ok(stretchById('larch_hollow').left > wx(5440), 'East of the root hollow');
assert.ok(stretchById('windthrow').right === stretchById('cow_pasture').left);
assert.equal(WORLD_LAYOUT_VERSION, 9);
// A hedgehog saved on the Alm under layout 8 stays on the Alm.
const oldAlmLeft = 154 * 32 + [80, 88, 56, 56, 48, 72, 80, 48, 72, 56, 64, 48].reduce((sum, w) => sum + w * 32, 0);
const moved = fromLayout(8, oldAlmLeft + 100);
assert.ok(moved >= stretchById('alm_meadow').left && moved < stretchById('alm_meadow').right);
// The badger's glade (legacy 5100) now comes right after the owl's clearing in night 4.
assert.ok(fromLayout(8, wx(5100) + 168 * 32) === wx(5100));

console.log('Winter question: answers, new characters, journal, seven nights, snowflake and the layout passed.');
