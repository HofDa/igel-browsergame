import { ALL_LESSONS, FirstCoupGuide, learn, LESSONS, nextLesson, openLessons, type LessonContext } from '../src/game/beutezug/FirstCoupLessons';
import { recordDuelClue, duelConfrontation, duelVictory } from '../src/game/beutezug/DuelStory';
import { Kegeln } from '../src/game/beutezug/Kegeln';
import { MossFrame } from '../src/game/beutezug/MossSnooker';
import assert from 'node:assert/strict';
import {
  activeCableSpec,
  addPocketGlitzer,
  applyCableKick,
  bankPocketGlitzer,
  BeutezugSaveStore,
  CABLE_MENU,
  canUnlockReschensee,
  computeHeistGrade,
  createInitialBeutezugState,
  noiseMultiplier,
  pocketCapacity,
  purchaseShopItem,
  recordHeistGrade,
  SHOP_ITEMS,
  sniffRadiusMultiplier
} from '../src/game/beutezug/BeutezugState';
import {
  ENCOUNTER_TEMPLATES,
  spawnRandomEncounter,
  tickEncounter
} from '../src/game/beutezug/BeutezugEncounters';
import {
  BEUTEZUG_TROPHIES,
  CAST_DOSSIER,
  comboBonusMultiplier,
  computeWantedRank,
  evaluateNewTrophies,
  HEIST_VAULTS,
  isSafeDialInSweetSpot,
  NEWSPAPER_ARTICLES,
  POSTCARD_SPOTS
} from '../src/game/beutezug/BeutezugChronicle';
import {
  buildBeutezugWorld,
  BZ_START_POS,
  BZ_WORLD_HEIGHT,
  regionAtX,
  regionById
} from '../src/game/beutezug/BeutezugWorld';
import {
  bakeBeutezugTerrainChunkPixels,
  beutezugChunksAround,
  BZ_TERRAIN_CHUNK_WIDTH
} from '../src/game/beutezug/BeutezugTerrainBake';
import {
  buildJourneyRoutePath,
  regionPinById,
  SOUTH_TYROL_BORDER_POINTS,
  SOUTH_TYROL_LAKES,
  SOUTH_TYROL_PEAKS,
  SOUTH_TYROL_REGION_PINS,
  SOUTH_TYROL_RIVER_PATHS,
  ST_VIEW_H,
  ST_VIEW_W,
  worldXToSouthTyrolPoint
} from '../src/game/beutezug/SouthTyrolMap';
import {
  BUS, BUS_FRONT, BUS_REAR, departure, DOOR, ELTON, FLAG, GACKIE, GUIDE, guideWatches, MAEHDONNA, outsideChurch, PHOTO_LINE, RANUI, STOP_SECONDS, TASKS, VILLNOESS_QUEST
} from '../src/game/beutezug/VillnoessStory';
import {
  afloat, BOATHOUSE, dryFeet, GATE, GATE_LANDING, inLake, inPicture, JETTY, lakeEdgeY, MOORING, PICTURE_REACH, PRAGS_QUEST, QUEUE, rowStep, SELFIE_BOATS, SWAN, TERENCE
} from '../src/game/beutezug/PragserStory';
import {
  aimPoint, atKarersee, COLOURS_AFTER, HARRY, DECK, DEEP, DRONE_LOSES, DRONE_NOTICES, DRONE_SPEED, DRONE_TALKS, droneFollows, DRONES, followLight, GUESTS,
  KARER_LAKE, KARER_QUEST, karerShore, RANGER, RANGER_REACH, SHARDS
} from '../src/game/beutezug/KarerStory';
import {
  aroundVillage, DRUM, FANS, inTune, LINES, SEATS, SHEET, SPATZEN_QUEST, SQUARE, START, TOWER, TUNE, under, whistle, wireY
} from '../src/game/beutezug/SpatzenStory';
import {
  aroundTents, BOARD, BUFFET, crow, HOUR_NAMES, hourAt, HOURS, moonOver, SOLO, SUMMITS, TENTS, timeAt, UHR_QUEST
} from '../src/game/beutezug/SonnenuhrStory';
import {
  AGE_GUESSES, aroundSights, BEND_REACH, BENDS, BLOCK, BLOCK_REACH, CHIPS, GUEST_BOOK, HARE_SPEED, INTROS, LATER, LETTER, OUTROS, STATION_IDS, station, STATIONS, STROLL,
  STROLL_LOST, STROLL_SPEED, TEETH, TOOTH_GAP, WALL_GAPS, WEST_QUEST
} from '../src/game/beutezug/WestStory';
import { MEADOW_TALKS } from '../src/game/beutezug/MeadowTalks';
import { HEARING_RANGE, HofAlarmSystem, isHeard } from '../src/game/beutezug/HofAlarmSystem';
import {
  activeObjectiveText,
  CYBER_BOSS_DEFEAT_BEATS,
  CYBER_BOSS_PHASE_LINES,
  ALL_HEISTS,
  EXTRA_HEISTS,
  heistById,
  heistOnOffer,
  leadingSideJob,
  nextMainHeist,
  MAIN_HEISTS,
  RENTAL_ADS,
  SIDE_QUESTS,
  STORY_ACTS
} from '../src/game/beutezug/QuestSystem';
import {
  chiaraLeaves, CHIARA_SPOT, PHOTO_SPOTS, PHOTO_WIDTH, PHOTO_WORLD, photoSubject, PhotoSession, SECEDA_QUEST, viewerText
} from '../src/game/beutezug/SecedaStory';
import {
  aroundStones, COUNT_REACH, drawnIn, HEART, inLarchMeadow, KEEPER, LIGHT_PATH, MANDLN, MANDLN_QUEST, STONE_CHOICES, WHISPERS
} from '../src/game/beutezug/MandlnStory';
import { easeVelocity, stepAroundWalls } from '../src/game/systems/MovementSystem';
import { StoneyController } from '../src/game/beutezug/StoneyLogic';
import { BeutezugAudio, RADIO_STATIONS } from '../src/game/beutezug/BeutezugAudio';
import {
  BIATHLON_COMMENTARY,
  HIDDEN_SNIFF_STASHES,
  IGEL_POP_TRIVIA,
  isInCalmBreathZone,
  KIM_ALM_JURY_OPTIONS,
  PFAURAGNI_SABOTAGE_OPTIONS,
  REGIONAL_BANTER,
  ROSI_BREATH_STEPS,
  WATTEN_ROUNDS,
  WORLD_SIDE_SUBTARGETS
} from '../src/game/beutezug/BeutezugSideActivities';
import {
  cardSpecialTag,
  computeStoneyTell,
  createWattenDeck,
  evaluateCardPower,
  evaluateTrickWinner,
  WattenMatch
} from '../src/game/beutezug/WattenGame';

let passed = 0;
function test(name: string, fn: () => void): void {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

test('world geography runs true East (Sexten) on right to West (Vinschgau & Reschensee) on left', () => {
  const sexten = regionById('sexten');
  const pustertal = regionById('pustertal');
  const eisacktal = regionById('eisacktal');
  const kaltern = regionById('kaltern');
  const meran = regionById('meran');
  const vinschgau = regionById('vinschgau');
  const reschensee = regionById('reschensee');

  assert.ok(sexten.xMin > pustertal.xMin);
  assert.ok(pustertal.xMin > eisacktal.xMin);
  assert.ok(eisacktal.xMin > kaltern.xMin);
  assert.ok(kaltern.xMin > meran.xMin);
  assert.ok(meran.xMin > vinschgau.xMin);
  assert.ok(vinschgau.xMin > reschensee.xMin);
  assert.equal(regionAtX(BZ_START_POS.x).id, 'sexten');
});

test('all 6 main regions + hidden Reschensee have heists, vehicles, landmarks, and abundant Vinschgau proviant', () => {
  const world = buildBeutezugWorld();
  assert.equal(MAIN_HEISTS.length, 7);
  assert.ok(SIDE_QUESTS.length >= 10);
  assert.equal(RENTAL_ADS.length, 6);
  const strains = new Set(world.vehicles.map((v) => v.strain));
  assert.deepEqual([...strains].sort(), ['ebike', 'suv', 'tractor', 'vespa']);
  const vinschgauSnacks = world.proviant.filter((p) => p.regionId === 'vinschgau').length;
  const sextenSnacks = world.proviant.filter((p) => p.regionId === 'sexten').length;
  assert.ok(vinschgauSnacks > sextenSnacks, 'Vinschgau is the Land of Plenty for insects');
});

test('the vegetable garden is an extra heist: offered after the Pustertal job, winnable, and no part of the main count', () => {
  const world = buildBeutezugWorld();
  assert.equal(new Set(ALL_HEISTS.map(h => h.id)).size, MAIN_HEISTS.length + EXTRA_HEISTS.length);
  for (const h of EXTRA_HEISTS) {
    const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
    save.unlockedRegions.push(h.regionId);
    assert.equal(heistOnOffer(h, save), false, 'closed until its main heist is done');
    save.completedMainQuests.push(h.requires!);
    assert.equal(heistOnOffer(h, save), true);
    assert.equal(h.nextRegionId, null);
    assert.equal(heistById(h.id), h);
    assert.notEqual(nextMainHeist(save)?.id, h.id);
    const loot = [...world.crates, ...world.highDrops].filter(c => c.questId === h.id);
    assert.ok(loot.reduce((n, c) => n + c.glitzer, 0) >= h.lootGoal + 10, 'one container may be left behind');
    assert.ok(world.regions.some(r => Math.hypot(r.safehouse.x - h.safehouseX, r.safehouse.y - h.safehouseY) < 62), 'the hideout exists');
    assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === h.id));

    // Everything can be reached on foot through the hedgehog gaps, gate shut.
    const walls = world.walls.filter(w => w.id.startsWith(h.id));
    const gaps = world.gaps.filter(g => g.id.startsWith(h.id));
    const things = [...loot, ...world.cableBoxes.filter(c => c.questId === h.id), ...world.guards.filter(g => g.questId === h.id)];
    const blocked = (x: number, y: number) => walls.some(w => x > w.x - 6 && x < w.x + w.w + 6 && y > w.y - 6 && y < w.y + w.h + 6);
    for (const gap of gaps) {
      const seen = new Set<string>();
      const queue: [number, number][] = [[Math.round(gap.x / 6) * 6, Math.round(gap.y / 6) * 6]];
      while (queue.length) {
        const [x, y] = queue.pop()!;
        const key = `${x},${y}`;
        if (seen.has(key) || blocked(x, y) || Math.abs(x - h.targetX) > 400 || y < 250 || y > 720) continue;
        seen.add(key);
        queue.push([x + 6, y], [x - 6, y], [x, y + 6], [x, y - 6]);
      }
      const near = (x: number, y: number) => [...seen].some(k => { const [a, b] = k.split(',').map(Number); return Math.hypot(a! - x, b! - y) < 12; });
      for (const t of things) assert.ok(near(t.x, t.y), `${t.id} is reachable through ${gap.id}`);
      assert.ok(near(h.targetX, 660), `${gap.id} leads out to the road`);
    }
  }
});

test('the Stoanerne Mandln: twelve to count, one light to follow, and the way is never blocked', () => {
  const q = SIDE_QUESTS.find(s => s.id === MANDLN_QUEST)!;
  assert.equal(q.regionId, 'meran');
  assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === MANDLN_QUEST));
  assert.equal(MANDLN.length, 12);
  assert.ok(MANDLN.every(m => inLarchMeadow(m.x, m.y)) && inLarchMeadow(KEEPER.x, KEEPER.y));
  assert.ok(MANDLN.every(m => Math.hypot(m.x - HEART.x, m.y - HEART.y) > COUNT_REACH + 20), 'the middle is empty');
  const world = buildBeutezugWorld();
  for (const p of [...MANDLN, ...LIGHT_PATH]) {
    assert.ok(!world.walls.some(w => p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h), 'nothing stands in a wall');
  }
  // The light passes between the stones, wherever they have moved to by then.
  for (let i = 1; i < LIGHT_PATH.length; i++) {
    const stones = MANDLN.map((_, k) => drawnIn(k, i - 1)), a = LIGHT_PATH[i - 1]!, b = LIGHT_PATH[i]!;
    for (let t = 0; t <= 1; t += 0.05) {
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      assert.deepEqual(aroundStones(p.x, p.y, stones), p, `free at ${i}/${t.toFixed(2)}`);
    }
  }
  const ring = MANDLN.map((_, k) => drawnIn(k, LIGHT_PATH.length - 1));
  assert.ok(ring.every(p => Math.hypot(p.x - HEART.x, p.y - HEART.y) < 140), 'at the end they stand all around');
  assert.ok(ring.every((p, k) => ring.every((o, j) => j === k || Math.hypot(p.x - o.x, p.y - o.y) > 30)), 'and nobody inside another');
  const pushed = aroundStones(MANDLN[0]!.x, MANDLN[0]!.y, MANDLN);
  assert.ok(Math.hypot(pushed.x - MANDLN[0]!.x, pushed.y - MANDLN[0]!.y) > 8, 'a stone is solid');
  assert.equal(WHISPERS.length, LIGHT_PATH.length);
  assert.equal(WHISPERS.at(-1), 'dreizehn');
  assert.equal(STONE_CHOICES.length, 3);
});

test('the stamp pass: seven places in the west that can be reached, played and told apart', () => {
  const world = buildBeutezugWorld();
  assert.equal(STATIONS.length, 7);
  assert.deepEqual(STATIONS.map(s => s.id), [...STATION_IDS]);
  const inside = (p: { x: number; y: number }, w: { x: number; y: number; w: number; h: number }, by = 0) => p.x > w.x - by && p.x < w.x + w.w + by && p.y > w.y - by && p.y < w.y + w.h + by;
  // Everybody is talked to with dry paws, outside walls and hedges, and has something to say.
  const ways = [...STATIONS.flatMap(s => [s.at, s.box]), ...STROLL, ...BENDS, TOOTH_GAP];
  for (const p of ways) {
    assert.deepEqual(aroundSights(p.x, p.y), { x: p.x, y: p.y }, `free ground at ${p.x},${p.y}`);
    for (const w of world.walls) assert.ok(!inside(p, w, 12), `${w.id} at ${p.x},${p.y}`);
  }
  for (const s of STATIONS) {
    const region = world.regions.find(r => r.id === s.region)!;
    assert.ok(s.at.x > region.xMin + 60 && s.at.x < region.xMax - 60, s.id);
    assert.ok(INTROS[s.id].length >= 5 && OUTROS[s.id].length >= 4 && LATER[s.id].length === 2, s.id);
    assert.ok(INTROS[s.id].some(b => b.who === s.who) && OUTROS[s.id].some(b => b.who === s.who), s.who);
    for (const o of STATIONS) assert.ok(o === s || Math.hypot(o.at.x - s.at.x, o.at.y - s.at.y) > 400, `${s.id} and ${o.id} do not talk over each other`);
    for (const q of SIDE_QUESTS) if (q.id !== WEST_QUEST) assert.ok(Math.hypot(q.x - s.at.x, q.y - s.at.y) > 112, `${s.id} and ${q.id}`);
  }
  assert.equal(GUEST_BOOK.length, STATIONS.length);
  assert.equal(AGE_GUESSES.filter(g => g.right).length, 1);
  assert.equal(CHIPS.length, 3);
  assert.equal(LETTER.length, 5);

  // An empress can be kept up with at a walk of 122, and a hare can be beaten by whoever runs straight.
  const length = (path: readonly { x: number; y: number }[]) => path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y), 0);
  assert.ok(STROLL_SPEED < 122 && STROLL_LOST > 120);
  assert.ok(length(STROLL) / STROLL_SPEED > 7 && length(STROLL) / STROLL_SPEED < 12);
  const climb = length([station('stelvio').at, ...BENDS]);
  assert.ok((climb - BENDS.length * BEND_REACH) / 122 < climb / HARE_SPEED - 1.5, 'some seconds to spare');
  assert.ok(climb / 122 > climb / HARE_SPEED - 4, 'but not for a detour');

  // Concrete holds, the gap does not; and the block can be reached but not walked through.
  for (const t of TEETH) assert.notDeepEqual(aroundSights(t.x, t.y - 6), { x: t.x, y: t.y - 6 });
  for (let y = 520; y < 600; y += 4) assert.deepEqual(aroundSights(TOOTH_GAP.x, y), { x: TOOTH_GAP.x, y });
  for (let a = 0; a < 16; a++) {
    const p = aroundSights(BLOCK.x + Math.cos(a / 8 * Math.PI) * 8, BLOCK.y - 6 + Math.sin(a / 8 * Math.PI) * 8), d = Math.hypot(p.x - BLOCK.x, (p.y - BLOCK.y + 6) * 1.2);
    assert.ok(d > 18 && d < BLOCK_REACH, 'a roll reaches the block: ' + d);
  }
  for (const [a, b] of WALL_GAPS) assert.ok(STATIONS.some(s => s.sight.x > a && s.sight.x < b));

  const quest = SIDE_QUESTS.find(q => q.id === WEST_QUEST)!;
  assert.equal(quest.regionId, 'meran');
  assert.deepEqual([quest.x, quest.y], [STATIONS[0]!.at.x, STATIONS[0]!.at.y]);
});

test('the Sexten sundial: further right is later, and only breakfast before ten gets the guests out', () => {
  const q = SIDE_QUESTS.find(s => s.id === UHR_QUEST)!, world = buildBeutezugWorld();
  assert.equal(regionAtX(q.x).id, q.regionId);
  assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === UHR_QUEST));
  assert.deepEqual(SUMMITS.map(s => s.hour), [9, 10, 11, 12, 1]);
  assert.equal(new Set(SUMMITS.map(s => s.name)).size, 5);

  // Walking east, the hours come in their order, with room between them.
  const seen: string[] = [];
  for (let x = 16426; x <= 16776; x += 2) {
    const words = timeAt(x, 200)!;
    assert.equal(words, hourAt(x, 200) ? HOUR_NAMES[hourAt(x, 200)!] : words);
    if (seen.at(-1) !== words) seen.push(words);
  }
  assert.deepEqual(seen, ['noch zu früh', 'Neun Uhr', 'halb zehn', 'Zehn Uhr', 'halb elf', 'Elf Uhr', 'halb zwölf', 'Zwölf Uhr', 'halb eins', 'Ein Uhr', 'fast April']);
  assert.deepEqual([timeAt(16600, 300), hourAt(16600, 300), timeAt(16200, 200)], [null, null, null], 'nobody tells the time from the tents or from the road');
  // The moon goes along, and it is highest over the Zwölfer.
  for (let x = 16452; x < 16740; x += 10) assert.ok(moonOver(x + 10).x > moonOver(x).x);
  for (const s of SUMMITS) {
    assert.equal(moonOver(s.x).x, s.x);
    assert.ok(moonOver(s.x).y >= moonOver(16664).y);
  }

  // Every order of up to three hours: they leave at ten, if the last thing before it was breakfast and no glass came between.
  for (const a of HOURS) for (const b of HOURS) for (const c of HOURS) {
    let fed = false, left = false;
    for (const hour of [a, b, c]) {
      const res = crow(hour, fed);
      fed = res.fed;
      left ||= res.outcome === 'leave';
    }
    const day = [a, b, c].join(' ');
    assert.equal(left, /9 (12 |1 |9 )?10/.test(day), day);
  }

  // Everything stands free, and the tents let everybody round them.
  for (const p of [SOLO, BOARD, BUFFET, ...TENTS]) {
    assert.ok(!world.walls.some(w => p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h));
    assert.deepEqual(TENTS.includes(p) ? { ...p } : aroundTents(p.x, p.y), { x: p.x, y: p.y });
  }
  for (const p of [...world.proviant, ...world.crates, ...world.vehicles, ...world.covers, ...world.cableBoxes, ...HIDDEN_SNIFF_STASHES, ...RENTAL_ADS, ...POSTCARD_SPOTS]) {
    assert.deepEqual(aroundTents(p.x, p.y), { x: p.x, y: p.y }, `${JSON.stringify(p).slice(0, 60)} is under a tent`);
  }
  for (let x = 16420; x <= 16776; x += 6) for (let y = 380; y <= 470; y += 6) {
    const p = aroundTents(x, y);
    assert.deepEqual(aroundTents(p.x, p.y), p, `free at ${x}/${y}`);
  }
});

test('the sparrows of Kastelruth: from left to right every muddle can be put in tune', () => {
  const q = SIDE_QUESTS.find(s => s.id === SPATZEN_QUEST)!, world = buildBeutezugWorld();
  assert.equal(regionAtX(q.x).id, q.regionId);
  assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === SPATZEN_QUEST));
  assert.deepEqual(LINES.join(' '), 'E G H D F');
  assert.deepEqual([TUNE.length, START.length], [SEATS.length, SEATS.length]);
  assert.equal(inTune(START), 0, 'at the beginning nobody sits right');

  // One pass from the left is always enough, whatever the seats: 3125 of them.
  const solve = (seats: number[]): number => {
    let n = 0;
    SEATS.forEach((_, i) => {
      while (seats[i] !== TUNE[i]) {
        seats = whistle(seats, i);
        n++;
      }
    });
    assert.equal(inTune(seats), TUNE.length);
    return n;
  };
  for (let code = 0; code < 5 ** 5; code++) assert.ok(solve([0, 1, 2, 3, 4].map(k => Math.floor(code / 5 ** k) % 5)) <= 20);
  assert.equal(solve([...START]), 8);
  assert.deepEqual(whistle([4, 0, 0, 0, 4], 0), [0, 1, 0, 0, 4], 'from the top one drops to the bottom');
  assert.deepEqual(whistle([4, 0, 0, 0, 4], 4), [4, 0, 0, 0, 0], 'nobody sits to the right of the last');

  // Higher line, higher wire; the paws find each of them, and only one at a time.
  for (const x of SEATS) for (let line = 1; line < LINES.length; line++) assert.ok(wireY(line, x) < wireY(line - 1, x));
  SEATS.forEach((x, i) => assert.equal(under(x, 1104), i));
  assert.equal(under(SEATS[0], 1200), -1);

  for (const p of [DRUM, SHEET, { x: TOWER.x, y: TOWER.y + 8 }, ...FANS.map(f => ({ x: f.x, y: f.y + 8 })), ...SEATS.map(x => ({ x, y: 1104 }))]) {
    assert.deepEqual(aroundVillage(p.x, p.y), { x: p.x, y: p.y }, 'whoever has to be reached can be reached');
    assert.ok(!world.walls.some(w => p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h));
  }
  for (const p of [...world.proviant, ...world.crates, ...world.vehicles, ...world.covers, ...world.cableBoxes, ...world.guards, ...HIDDEN_SNIFF_STASHES, ...RENTAL_ADS, ...POSTCARD_SPOTS]) {
    assert.deepEqual(aroundVillage(p.x, p.y), { x: p.x, y: p.y });
    assert.ok(Math.abs(p.x - SQUARE.x) > 200 || Math.abs(p.y - SQUARE.y) > 98, `${JSON.stringify(p).slice(0, 60)} lies on the square`);
  }
});

test('the Karersee: drones can be led to the ranger, and the light finds a way through all five pieces', () => {
  const q = SIDE_QUESTS.find(s => s.id === KARER_QUEST)!, world = buildBeutezugWorld();
  assert.equal(regionAtX(q.x).id, q.regionId);
  assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === KARER_QUEST));
  const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const { inside } = KARER_LAKE;
  for (const p of [HARRY, RANGER, ...GUESTS, ...SHARDS]) {
    assert.ok(atKarersee(p.x));
    assert.deepEqual(karerShore(p.x, p.y), { x: p.x, y: p.y }, 'whoever has to be reached stands on land');
    assert.ok(!world.walls.some(w => p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h));
  }
  for (const p of GUESTS) assert.ok(p.x > DECK.left && p.x < DECK.right && p.y > DECK.top && p.y < DECK.bottom, 'the guests stay on the deck');
  for (const p of [...world.proviant, ...world.crates, ...world.vehicles, ...world.covers, ...world.cableBoxes, ...SIDE_QUESTS, ...RENTAL_ADS, ...POSTCARD_SPOTS]) {
    assert.ok(!inside(p.x, p.y, 6), `${JSON.stringify(p).slice(0, 60)} is under water`);
  }
  for (let x = 9960; x <= 10370; x += 10) {
    for (let y = 170; y <= 480; y += 10) {
      const p = karerShore(x, y);
      if (!inside(x, y, 4)) assert.deepEqual(p, { x, y });
      assert.ok(!inside(p.x, p.y, 2), `dry at ${x}/${y}`);
      if (inside(x, y, 4) && !inside(x, y, -4)) assert.ok(far(p, { x, y }) < 14, `no leap at ${x}/${y}`);
    }
  }
  const p = karerShore(DEEP.x, 330);
  assert.ok(!inside(p.x, p.y), 'even from the middle');

  // Drones: seen from the shore, kept a while, slower than a hedgehog that means it.
  assert.equal(DRONE_TALKS.length, DRONES.length);
  assert.ok(droneFollows(false, DRONE_NOTICES - 1) && !droneFollows(false, DRONE_NOTICES + 1) && droneFollows(true, DRONE_NOTICES + 1) && !droneFollows(true, DRONE_LOSES + 1));
  for (const d of DRONES) {
    let best = Infinity;
    for (let x = 9960; x <= 10370; x += 4) for (let y = 200; y <= 500; y += 4) if (!inside(x, y, 4)) best = Math.min(best, far(d, { x, y }));
    assert.ok(best < DRONE_NOTICES - 34, 'a drone notices somebody on the shore, wherever it is on its round: ' + best);
    assert.ok(far(d, RANGER) > RANGER_REACH + 60, 'and does not fly into the ranger by itself');
  }
  assert.ok(DRONE_SPEED < 122 && DRONE_SPEED > 80);

  // The light: dark at first, solvable, never within a few taps by accident, and no piece aims at one it cannot see for another.
  assert.deepEqual(followLight(SHARDS.map(s => s.start)), { path: [0], end: 'wald', whole: false });
  assert.equal(COLOURS_AFTER.length, SHARDS.length + 1);
  assert.equal(COLOURS_AFTER.at(-1), 7);
  const all = SHARDS.reduce((n, s) => n * s.aims.length, 1), solutions: number[] = [];
  for (let k = 0; k < all; k++) {
    let rest = k;
    const turns = SHARDS.map(s => { const t = rest % s.aims.length; rest = Math.floor(rest / s.aims.length); return t; });
    const light = followLight(turns);
    assert.ok(light.path.length <= SHARDS.length && new Set(light.path).size === light.path.length);
    if (light.whole) solutions.push(SHARDS.reduce((n, s, i) => n + (turns[i]! - s.start + s.aims.length) % s.aims.length, 0));
  }
  assert.ok(solutions.length >= 1 && solutions.length <= 4, 'a few ways: ' + solutions);
  assert.ok(Math.min(...solutions) >= 5 && Math.min(...solutions) <= 10, 'taps: ' + solutions);
  for (const [i, s] of SHARDS.entries()) {
    for (const aim of s.aims) {
      const from = { x: s.x, y: s.y - 20 }, to = aimPoint(aim), d = far(from, to);
      for (const [j, other] of SHARDS.entries()) {
        if (j === i || j === aim) continue;
        const t = ((other.x - from.x) * (to.x - from.x) + (other.y - 20 - from.y) * (to.y - from.y)) / (d * d);
        if (t <= 0 || t >= 1) continue;
        assert.ok(far({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, { x: other.x, y: other.y - 20 }) > 16, `the ray from ${i} to ${aim} passes through ${j}`);
      }
    }
  }
});

test('the Pragser Wildsee: paws stay dry, boats stay wet, and the door can be reached between two pictures', () => {
  const q = SIDE_QUESTS.find(s => s.id === PRAGS_QUEST)!, world = buildBeutezugWorld();
  assert.equal(regionAtX(q.x).id, q.regionId);
  assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === PRAGS_QUEST));
  const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const p of [TERENCE, ...QUEUE]) {
    assert.ok(!inLake(p.x, p.y, 8), 'the queue stands on land');
    assert.ok(!world.walls.some(w => p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h));
  }
  for (const p of [SWAN, MOORING, GATE_LANDING, ...SELFIE_BOATS]) assert.ok(inLake(p.x, p.y), 'boats and the swan are on the water');
  // Nothing anybody needs lies on the bottom of the lake.
  for (const p of [...world.proviant, ...world.crates, ...world.vehicles, ...world.covers, ...world.cableBoxes, ...SIDE_QUESTS, ...RENTAL_ADS, ...POSTCARD_SPOTS]) {
    assert.ok(!inLake(p.x, p.y, 6), `${JSON.stringify(p).slice(0, 60)} is under water`);
  }

  // Walking into the lake from any side ends on its shore, and never far from where the paws were.
  for (let x = 13440; x <= 14270; x += 10) {
    for (let y = 170; y <= 600; y += 10) {
      const p = dryFeet(x, y);
      if (!inLake(x, y, 4)) assert.deepEqual(p, { x, y });
      const onJetty = Math.abs(p.x - JETTY.x) <= JETTY.half && p.y >= JETTY.end;
      assert.ok(onJetty || !inLake(p.x, p.y, 2), `dry at ${x}/${y}`);
      if (inLake(x, y, 4) && !inLake(x, y, -4) && !onJetty) assert.ok(far(p, { x, y }) < 14, `no leap at ${x}/${y}`);
    }
  }
  assert.deepEqual(dryFeet(JETTY.x, JETTY.end + 8), { x: JETTY.x, y: JETTY.end + 8 }, 'the jetty carries');

  // A boat keeps off the shore and out of the boathouse, and staying put is staying put.
  for (let x = 13440; x <= 14270; x += 15) {
    for (let y = 170; y <= 600; y += 15) {
      const p = afloat(x, y);
      if (far(p, { x, y }) > 60) continue; // nobody rows there
      assert.ok(inLake(p.x, p.y, -20), `afloat from ${x}/${y}`);
      assert.ok(far(afloat(p.x, p.y), p) < 6);
    }
  }
  assert.ok(far(afloat(MOORING.x, MOORING.y), MOORING) < 48 && far(afloat(GATE_LANDING.x, GATE_LANDING.y), GATE_LANDING) < 2);
  assert.ok(lakeEdgeY(BOATHOUSE.x)! < BOATHOUSE.y && far(GATE, GATE_LANDING) < 44);

  // Rowing: surges and glides, tops out well below running, and stops by itself.
  let v = { x: 0, y: 0, phase: 0 }, x = 0, top = 0;
  for (let t = 0; t < 10; t += 1 / 60) {
    v = rowStep(v, v.phase, 1, 0, 1 / 60);
    x += v.x / 60;
    top = Math.max(top, v.x);
  }
  assert.ok(x > 420 && x < 640 && top < 90, `ten seconds of rowing: ${Math.round(x)} px, at most ${Math.round(top)} px/s`);
  let coarse = { x: 0, y: 0, phase: 0 }, cx = 0;
  for (let t = 0; t < 10; t += 1 / 30) {
    coarse = rowStep(coarse, coarse.phase, 1, 0, 1 / 30);
    cx += coarse.x / 30;
  }
  assert.ok(Math.abs(cx - x) < x * 0.06, 'the same at 30 and 60 Hz');
  for (let t = 0; t < 6; t += 1 / 60) v = rowStep(v, v.phase, 0, 0, 1 / 60);
  assert.ok(Math.hypot(v.x, v.y) < 2 && v.phase === 0);

  assert.ok(inPicture({ x: 0, y: 0 }, 0, 100, 20) && inPicture({ x: 0, y: 0 }, Math.PI, -100, -10), 'also across the seam of the circle');
  assert.ok(!inPicture({ x: 0, y: 0 }, 0, 100, 80) && !inPicture({ x: 0, y: 0 }, 0, PICTURE_REACH + 1, 0) && !inPicture({ x: 0, y: 0 }, 0, -100, 0));
});

test('four minutes in Villnöss: everything can be reached before the coach leaves', () => {
  const q = SIDE_QUESTS.find(s => s.id === VILLNOESS_QUEST)!;
  assert.equal(regionAtX(q.x).id, q.regionId);
  assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === VILLNOESS_QUEST));
  const world = buildBeutezugWorld();
  for (const p of [DOOR, BUS_REAR, BUS_FRONT, GUIDE, FLAG, ELTON, MAEHDONNA, GACKIE, ...PHOTO_LINE]) {
    assert.equal(regionAtX(p.x).id, q.regionId);
    assert.ok(!world.walls.some(w => p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h), 'nothing stands in a wall');
    assert.deepEqual(outsideChurch(p.x, p.y), { x: p.x, y: p.y }, 'or in the church');
  }
  assert.ok(BUS.from > BUS.stop && BUS.stop > BUS.to);
  assert.equal(TASKS.length, 3);

  assert.equal(departure(STOP_SECONDS), '4:00');
  assert.equal(departure(STOP_SECONDS / 2), '2:00');
  assert.equal(departure(0), '0:00');
  assert.equal(departure(-1), '0:00');

  // A hedgehog makes about 95 px a second: sheep, cable, flag and back again fit in with time to spare.
  const leg = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok((leg(ELTON, MAEHDONNA) + leg(MAEHDONNA, BUS_REAR) + leg(BUS_REAR, FLAG)) / 95 < STOP_SECONDS * 0.6);
  // And the flag is unguarded often enough.
  const free = Array.from({ length: 100 }, (_, i) => i / 10).filter(t => !guideWatches(t)).length;
  assert.ok(free > 60 && free < 80);

  for (const [x, y] of [[RANUI.x, RANUI.y - 6], [RANUI.x - 40, RANUI.y - 20], [RANUI.x + 44, RANUI.y - 30], [RANUI.x + 2, RANUI.y - 42]] as const) {
    const p = outsideChurch(x, y);
    assert.ok(leg(p, { x, y }) > 0, 'nobody walks through the church');
    assert.deepEqual(outsideChurch(p.x, p.y), p, 'and outside is outside');
  }
});

test('the Seceda sketch: three true pictures empty the stream, the wanted one never satisfies', () => {
  const q = SIDE_QUESTS.find(s => s.id === SECEDA_QUEST)!;
  assert.equal(regionAtX(q.x).id, q.regionId);
  assert.equal(regionAtX(CHIARA_SPOT.x).id, q.regionId);
  assert.ok(Math.hypot(CHIARA_SPOT.x - q.x, CHIARA_SPOT.y - q.y) > 100, 'the two talks do not overlap');
  assert.ok(NEWSPAPER_ARTICLES.some(a => a.heistId === SECEDA_QUEST));

  // Every subject can be brought to the middle of the picture, and between them there is only mountain.
  for (const [subject, x] of Object.entries(PHOTO_SPOTS)) {
    const middle = Math.max(PHOTO_WIDTH / 2, Math.min(PHOTO_WORLD - PHOTO_WIDTH / 2, x));
    assert.equal(photoSubject(middle), subject);
  }
  assert.equal(photoSubject((PHOTO_SPOTS.turnstile + PHOTO_SPOTS.chiara) / 2), 'mountain');

  const session = new PhotoSession();
  const wanted = Array.from({ length: 6 }, () => session.shoot(PHOTO_SPOTS.chiara));
  assert.ok(wanted.every(shot => !shot.isNew) && session.viewers > 4_200_000 && !session.done);
  assert.equal(session.shoot(PHOTO_SPOTS.queue + 20).isNew, true);
  assert.equal(session.shoot(PHOTO_SPOTS.queue + 20).isNew, false, 'the same picture counts once');
  session.shoot(PHOTO_SPOTS.stoney);
  session.shoot(PHOTO_SPOTS.contract);
  assert.equal(session.done, false);
  session.shoot(PHOTO_SPOTS.turnstile);
  assert.ok(session.done);
  assert.equal(session.viewers, 11);
  assert.equal(viewerText(4_300_000), '4,3 Mio.');
  assert.match(chiaraLeaves(false).at(-1)!.text, /Kalterer See/);
  assert.doesNotMatch(chiaraLeaves(true).at(-1)!.text, /Kalterer See/);

  // Whoever did the old two-line job gets to see the new one.
  const mem = new Map<string, string>();
  const store = new BeutezugSaveStore({
    getItem: k => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: k => void mem.delete(k)
  });
  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  save.completedSideQuests.push('sq_bill_murmel', 'sq_seceda_drehkreuz');
  store.save(save);
  assert.deepEqual(store.load()!.completedSideQuests, ['sq_bill_murmel']);
});

test('Kabel-Menü applies 4 vehicle perks, tasting notes, and Feinschmecker double duration', () => {
  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  const suv = applyCableKick(save, 'veh_sexten_suv', 'suv');
  assert.equal(suv.newlyTasted, true);
  assert.equal(activeCableSpec(save)?.id, 'suv');
  assert.equal(save.activeCableRemainingSec, CABLE_MENU.suv.durationSec);

  save.perks.push('feinschmecker');
  const vespa = applyCableKick(save, 'veh_kaltern_vespa', 'vespa');
  assert.equal(vespa.newlyTasted, true);
  assert.equal(vespa.masteredNow, false);
  assert.equal(save.activeCableRemainingSec, CABLE_MENU.vespa.durationSec * 2);
  assert.ok(CABLE_MENU.vespa.escapeSpeedBoost > 1.15);
  assert.ok(CABLE_MENU.ebike.sabotageReach > 1);
  assert.ok(CABLE_MENU.tractor.bonusDropLoot > 0);

  applyCableKick(save, 'veh_sexten_ebike', 'ebike');
  const mastery = applyCableKick(save, 'veh_pustertal_tractor', 'tractor');
  assert.equal(mastery.masteredNow, true, 'tasting all 4 vehicle strains awards Kabel-Sommelier mastery');
  assert.equal(save.sommelierMastered, true);
  assert.equal(save.bankedGlitzer, 40);
});

test('Heist-Only Hof-Alarm stays zero during free roam, escalates ★1..★5 in heist, and cools in cover', () => {
  const alarm = new HofAlarmSystem();
  // Free roam: sight cone & noise must NOT trigger stars
  alarm.setHeistContext(false);
  alarm.update(2, { inVisionCone: true, inCover: false, noiseLevel: 1, curled: false, guardContact: true });
  assert.equal(alarm.stars, 0);

  // Active heist: escalates on sight cone and cools down in hedge cover
  alarm.setHeistContext(true, 5);
  alarm.ensureMinimumStars(2);
  assert.equal(alarm.stars, 2);
  alarm.addHeat(60);
  assert.equal(alarm.stars, 5);

  // Hide in deep hedge cover until stars drop to 0
  let escaped = false;
  for (let i = 0; i < 60; i++) {
    const res = alarm.update(0.25, {
      inVisionCone: false,
      inCover: true,
      noiseLevel: 0,
      curled: false,
      guardContact: false
    });
    if (res.escaped) escaped = true;
  }
  assert.equal(escaped, true);
  assert.equal(alarm.stars, 0);
});

test('Stoney AI prioritizes sabotage/gates, executes vehicle Kabel-Kick, and runs extended SUV distraction', () => {
  const save = createInitialBeutezugState(15600, 500);
  const stoney = new StoneyController(15640, 500);
  const best = stoney.findBestTarget(15600, 500, [
    { id: 'v1', kind: 'taste_vehicle', x: 15640, y: 500, label: 'SUV', strain: 'suv' },
    { id: 'cb1', kind: 'chew_cable', x: 15690, y: 500, label: 'Kabel' }
  ]);
  assert.equal(best?.id, 'cb1', 'cable sabotage takes priority over vehicle taste when both are in range');

  applyCableKick(save, 'veh_sexten_suv', 'suv');
  const distracted = stoney.command(
    { id: 'dog', kind: 'distract', x: 15610, y: 500, label: 'Kläff Bezos ablenken' },
    save
  );
  assert.equal(distracted, true);
  let completedId: string | null = null;
  for (let i = 0; i < 10; i++) {
    const tick = stoney.update(0.1, 15600, 500, save);
    if (tick.completed) completedId = tick.completed.id;
  }
  assert.equal(completedId, 'dog');
  assert.ok(stoney.distractRemainingSec > 10, 'SUV Kabel-Kick extends distraction duration by 1.6x');
  assert.equal(stoney.getSnapshot(save).stinkIntensity, 1, 'Stoney emits full musk stink cloud during distraction');
});

test('Running is only heard by a guard near by, and velvet paws or rain silence it', () => {
  assert.equal(isHeard(0.78, HEARING_RANGE - 1), true);
  assert.equal(isHeard(0.78, HEARING_RANGE + 1), false, 'far from any guard running is free');
  assert.equal(isHeard(0.78 * 0.6, 10), false, 'velvet paws');
  assert.equal(isHeard(0.78 * 0.7, 10), false, 'rain');
});

test('Movement eases in and out alike at 30 and 120 Hz and slips round corners, not through walls', () => {
  const after = (hz: number) => {
    let v = { x: 0, y: 0 };
    for (let i = 0; i < hz / 10; i++) v = easeVelocity(v, 122, 0, 1 / hz);
    return v.x;
  };
  assert.ok(Math.abs(after(30) - after(120)) < 1, 'the ramp does not depend on the frame rate');
  assert.deepEqual(easeVelocity({ x: 3, y: 0 }, 0, 0, 1 / 60), { x: 0, y: 0 }, 'it comes to a full stop');

  const wall = (x: number, y: number) => x > 100 && x < 122 && y > 50 && y < 200;
  let p = { x: 90, y: 55 };
  for (let i = 0; i < 60; i++) p = stepAroundWalls(p, { x: p.x + 2, y: p.y }, wall);
  assert.ok(p.x > 122, 'a corner caught by a few pixels lets the body past');
  let q = { x: 90, y: 120 };
  for (let i = 0; i < 60; i++) q = stepAroundWalls(q, { x: q.x + 2, y: q.y }, wall);
  assert.ok(q.x <= 100 && q.y === 120, 'the middle of a wall stays shut and does not push sideways');
});

test('Stoney trails the hedgehog at its own pace without surging or dithering', () => {
  const save = createInitialBeutezugState(5000, 500), stoney = new StoneyController(5038, 484), dt = 1 / 60;
  let x = 5000, last = 0, surge = 0;
  for (let i = 0; i < 360; i++) {
    x += 122 * dt;
    stoney.update(dt, x, 500, save);
    surge = Math.max(surge, Math.abs(stoney.speed - last));
    last = stoney.speed;
  }
  assert.ok(surge < 25, `no jumps in his pace (${surge})`);
  assert.ok(Math.abs(stoney.speed - 122) < 6, 'he settles at the hedgehog’s speed');
  assert.ok(x - stoney.x > 30 && x - stoney.x < 90, 'he walks close behind');
  for (let i = 0; i < 120; i++) stoney.update(dt, x, 500, save);
  const rest = stoney.x;
  for (let i = 0; i < 60; i++) stoney.update(dt, x, 500, save);
  assert.equal(stoney.x, rest, 'he stands still when the hedgehog does');
});

test('Glitzerkram economy, Hehler upgrades, Reschensee unlock, and save store round-trip cleanly', () => {
  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  assert.equal(pocketCapacity(save), 60);
  assert.equal(noiseMultiplier(save), 1);
  assert.equal(sniffRadiusMultiplier(save), 1);

  addPocketGlitzer(save, 50);
  assert.equal(save.pocketGlitzer, 50);
  assert.equal(bankPocketGlitzer(save), 50);
  assert.equal(save.bankedGlitzer, 50);
  assert.equal(save.pocketGlitzer, 0);

  const buy = purchaseShopItem(save, 'samtpfoten');
  assert.equal(buy.ok, true);
  assert.equal(noiseMultiplier(save), 0.6);

  save.unlockedRegions.push('vinschgau');
  assert.equal(canUnlockReschensee(save), false);
  save.completedMainQuests.push('hq_vinschgau');
  assert.equal(canUnlockReschensee(save), true);
  assert.ok(activeObjectiveText(save, null).length > 5);

  const memory = new Map<string, string>();
  const store = new BeutezugSaveStore({
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, v),
    removeItem: (k) => void memory.delete(k)
  });
  assert.equal(store.save(save), true);
  const restored = store.load();
  assert.ok(restored);
  assert.equal(restored.bankedGlitzer, save.bankedGlitzer);
  assert.deepEqual(restored.perks, save.perks);
  assert.deepEqual(restored.perks, ['samtpfoten']);
});

test('Südtirol FM radio cycles all 4 stations and tracks Hof-Alarm music state', () => {
  const audio = new BeutezugAudio(null);
  assert.equal(RADIO_STATIONS.length, 4);
  assert.equal(audio.getStation().id, 'sonnenberg');
  assert.equal(audio.cycleStation().id, 'zuendkabel');
  assert.equal(audio.cycleStation().id, 'toerggelen');
  assert.equal(audio.cycleStation().id, 'off');
  assert.equal(audio.cycleStation().id, 'sonnenberg');
  assert.equal(audio.setStation('toerggelen').id, 'toerggelen');
  audio.tickMusic(0.2, 3, false);
  assert.equal(audio.getAlarmStars(), 3);
});

test('interactive side-quest mini-games, hidden Trüffelnase stashes, and regional banter are well-formed', () => {
  assert.equal(isInCalmBreathZone(0.2), false);
  assert.equal(isInCalmBreathZone(0.75), true);
  assert.equal(isInCalmBreathZone(0.99), false);
  assert.equal(ROSI_BREATH_STEPS.at(-1)?.bpm, 14);
  assert.equal(KIM_ALM_JURY_OPTIONS.length, 3);
  assert.equal(IGEL_POP_TRIVIA.length, 2);
  assert.equal(WORLD_SIDE_SUBTARGETS.filter((s) => s.questId === 'sq_bill_murmel').length, 3);
  assert.equal(WORLD_SIDE_SUBTARGETS.filter((s) => s.questId === 'sq_saul_kaltern').length, 2);
  assert.equal(WORLD_SIDE_SUBTARGETS.filter((s) => s.questId === 'sq_waalschelle_vinschgau').length, 2);
  assert.equal(WATTEN_ROUNDS.length, 3);
  assert.equal(HIDDEN_SNIFF_STASHES.length, 6);
  for (const r of ['sexten', 'pustertal', 'eisacktal', 'kaltern', 'meran', 'vinschgau', 'reschensee'] as const) {
    assert.ok(REGIONAL_BANTER[r].length >= 2, `banter exists for ${r}`);
  }
});

test('heist S/A/B grading, best-grade persistence, and dynamic street encounters work cleanly', () => {
  const sRank = computeHeistGrade({ peakAlarmStars: 2, usedCableKick: true, bustedInAttempt: false });
  assert.equal(sRank.grade, 'S');
  assert.equal(sRank.bonusGlitzer, 24);
  const aRank = computeHeistGrade({ peakAlarmStars: 3, usedCableKick: true, bustedInAttempt: false });
  assert.equal(aRank.grade, 'A');
  const bRank = computeHeistGrade({ peakAlarmStars: 4, usedCableKick: false, bustedInAttempt: true });
  assert.equal(bRank.grade, 'B');

  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  assert.equal(recordHeistGrade(save, 'hq_sexten', 'A'), 'A');
  assert.equal(recordHeistGrade(save, 'hq_sexten', 'S'), 'S');
  assert.equal(recordHeistGrade(save, 'hq_sexten', 'B'), 'S', 'best grade never downgrades');

  assert.equal(ENCOUNTER_TEMPLATES.length, 3);
  const drone = spawnRandomEncounter('sexten', 15800, 660, 0);
  assert.equal(drone.kind, 'immo_drone');
  const startX = drone.x;
  assert.equal(tickEncounter(drone, 1).expired, false);
  assert.notEqual(drone.x, startX, 'ImmoMaus drone moves across the valley');
  assert.equal(tickEncounter(drone, 40).expired, true);

  const oldtimer = spawnRandomEncounter('kaltern', 8400, 660, 2);
  assert.equal(oldtimer.kind, 'hot_oldtimer');
  assert.ok(oldtimer.strain);
});

test('Dolomiten-Klatsche newspaper, 25 trophies, 7 postcards, 3 vaults, wanted ranks, influencer parody, Rosi Haselhoff, and 2026 South Tyrol lore work cleanly', () => {
  const world = buildBeutezugWorld();
  assert.ok(world.regions.every((r) => r.bilingualSign.includes('·')), 'every region has a bilingual Ortsschild');
  assert.ok(world.proviant.some((p) => p.regionId === 'vinschgau' && p.kind === 'palabirne'), 'Glurns orchard has golden Palabirnen');
  assert.ok(world.vehicles.some((v) => v.id === 'veh_vinschgau_ersatzbus'), 'last Vinschger Schienenersatz-Bus parked as Kabel-Menü gag');
  assert.ok(SHOP_ITEMS.some((i) => i.id === 'marende_tafel'), 'Südtiroler Marende-Brett available for Villa Sonnenschein');
  assert.equal(BIATHLON_COMMENTARY.length, 5);
  assert.equal(NEWSPAPER_ARTICLES.length, 22);
  assert.equal(BEUTEZUG_TROPHIES.length, 29);
  assert.equal(POSTCARD_SPOTS.length, 7);
  assert.equal(HEIST_VAULTS.length, 3);
  assert.equal(CAST_DOSSIER.length, 26);
  for (const [name, talks] of Object.entries(MEADOW_TALKS)) {
    assert.ok(talks.length >= 2, `${name} has more than one chat`);
    for (const talk of talks) assert.ok(talk.some((b) => b.who === name), `${name} speaks in each of their chats`);
  }
  assert.ok(CAST_DOSSIER.some((d) => d.who === 'Igel Pop'), 'Igel Pop from Year 1 is featured in Cast Dossier');
  assert.ok(
    CAST_DOSSIER.some((d) => d.who === 'Rosi Haselhoff' && /Haselmaus/.test(d.role) && /1989/.test(d.bio)),
    'Rosi Haselhoff dossier mentions the hit she does not talk about'
  );
  assert.equal(PFAURAGNI_SABOTAGE_OPTIONS.length, 3);
  assert.equal(isSafeDialInSweetSpot(0.68, 0.68), true);
  assert.equal(isSafeDialInSweetSpot(0.2, 0.68), false);
  assert.equal(comboBonusMultiplier(1), 1);
  assert.equal(comboBonusMultiplier(2), 1.25);
  assert.equal(comboBonusMultiplier(3), 1.5);
  assert.equal(comboBonusMultiplier(4), 1.75);

  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  assert.equal(computeWantedRank(save).tier, 1);
  assert.equal(evaluateNewTrophies(save).length, 0);
  save.completedMainQuests.push('hq_sexten');
  save.completedSideQuests.push(
    'sq_pfauragni_kaltern',
    'sq_watten_eisacktal',
    'sq_waalschelle_vinschgau',
    'sq_seceda_foto',
    'sq_biathlon_antholz',
    'sq_wolf_meran',
    'sq_rosi_meran'
  );
  save.krampusScares = 1;
  save.bestHeistGrades.hq_sexten = 'S';
  save.mowersTipped = 1;
  save.maxCombo = 3;
  save.bossDefeated = true;
  save.crackedVaults.push('vlt_meran');
  save.unlockedRegions.push('vinschgau');
  save.collectedPostcards.push('pc_sexten', 'pc_pustertal', 'pc_eisacktal', 'pc_kaltern', 'pc_meran');
  const unlocked = evaluateNewTrophies(save);
  assert.equal(unlocked.length, 16, 'unlocks all 16 earned trophies including Looking for Moos, Ohne Timeslot, Antholz-Gold & Formular-47B');
  assert.ok(computeWantedRank(save).tier >= 4, 'high progression upgrades GTA Wanted Rank');
  assert.ok(save.bankedGlitzer > 290, 'trophies award bonus Glitzerkram');
  assert.equal(evaluateNewTrophies(save).length, 0, 'trophies never unlock twice');
});

test('South Tyrolean Kritisch-Watten engine enforces 33-card deck, Kritische/Rechter/Linker hierarchy, Deuten, Bieten, and full 2v2 match', () => {
  const deck = createWattenDeck();
  assert.equal(deck.length, 33, '33 cards including the legendary Schell-6 Weli');
  assert.ok(deck.some((c) => c.id === 'schell_6'), 'Weli is in the deck');

  const max = { id: 'herz_13', suit: 'herz' as const, rank: 13 as const };
  const weli = { id: 'schell_6', suit: 'schell' as const, rank: 6 as const };
  const spitz = { id: 'eichel_7', suit: 'eichel' as const, rank: 7 as const };
  const rechter = { id: 'laub_12', suit: 'laub' as const, rank: 12 as const };
  const linker1 = { id: 'herz_12', suit: 'herz' as const, rank: 12 as const };
  const linker2 = { id: 'schell_12', suit: 'schell' as const, rank: 12 as const };
  const trumpAce = { id: 'laub_14', suit: 'laub' as const, rank: 14 as const };

  assert.equal(cardSpecialTag(max, 12, 'laub'), 'MAX');
  assert.equal(cardSpecialTag(weli, 12, 'laub'), 'WELI');
  assert.equal(cardSpecialTag(spitz, 12, 'laub'), 'SPITZ');
  assert.equal(cardSpecialTag(rechter, 12, 'laub'), 'RECHTER');
  assert.equal(cardSpecialTag(linker1, 12, 'laub'), 'LINKER');
  assert.equal(cardSpecialTag(trumpAce, 12, 'laub'), 'TRUMPF');

  assert.ok(evaluateCardPower(max, 12, 'laub', null) > evaluateCardPower(weli, 12, 'laub', null));
  assert.ok(evaluateCardPower(weli, 12, 'laub', null) > evaluateCardPower(spitz, 12, 'laub', null));
  assert.ok(evaluateCardPower(spitz, 12, 'laub', null) > evaluateCardPower(rechter, 12, 'laub', null));
  assert.ok(evaluateCardPower(rechter, 12, 'laub', null) > evaluateCardPower(linker1, 12, 'laub', null));
  assert.ok(evaluateCardPower(linker1, 12, 'laub', null) > evaluateCardPower(trumpAce, 12, 'laub', null));

  // Two Linke colliding in the same trick: FIRST played Linker wins (authentic Watten rule)
  const tieWinner = evaluateTrickWinner(
    [
      { seat: 1, card: linker1 },
      { seat: 2, card: linker2 }
    ],
    12,
    'laub'
  );
  assert.equal(tieWinner?.seat, 1, 'first-played Linker wins ties');

  // Stoney Deuten detects Kritische in priority order
  assert.equal(computeStoneyTell([weli, spitz, trumpAce], 12, 'laub').tag, 'WELI');
  assert.equal(computeStoneyTell([max, weli], 12, 'laub').tag, 'MAX');

  // Play a full deterministic 2v2 match to 7 points via the pure state machine
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const match = new WattenMatch({ targetScore: 7, rng });
  assert.equal(match.phase, 'choose_schlag');
  assert.equal(match.hands[0].length, 5);
  assert.equal(match.chooseSchlag(12), true);
  assert.equal(match.phase, 'playing');
  assert.ok(match.stoneyTell, 'Stoney signals his tell once Schlag & Trumpf are set');
  assert.ok(match.playerDeuten(), 'Player can Deuten to Stoney once per round');
  assert.equal(match.playerDeuten(), null, 'Player cannot Deuten twice in the same round');

  let guard = 0;
  while (match.phase !== 'match_done' && guard < 400) {
    guard++;
    if (match.phase === 'choose_schlag') {
      match.chooseSchlag(12);
    } else if (match.phase === 'choose_trump') {
      match.chooseTrump('herz');
    } else if (match.phase === 'enemy_bid') {
      match.respondToEnemyBid(true);
    } else if (match.phase === 'trick_done') {
      match.resolveTrick();
    } else if (match.phase === 'round_done') {
      match.startRound(false);
    } else if (match.phase === 'playing') {
      if (match.turnSeat === 0) {
        match.playCard(0, match.hands[0][0]!.id);
      } else {
        match.stepAiTurn();
      }
    }
  }
  assert.equal(match.phase, 'match_done', '2v2 Watten match finishes cleanly');
  assert.ok(match.scoreUs >= 7 || match.scoreThem >= 7, 'winning team reaches targetScore (7)');
});

test('South Tyrol cartography projects real provincial outline, rivers, lakes, peaks, and East->West valley coordinates', () => {
  assert.ok(SOUTH_TYROL_BORDER_POINTS.length >= 40, 'detailed real South Tyrol border polygon');
  for (const pt of SOUTH_TYROL_BORDER_POINTS) {
    assert.ok(pt.x >= 0 && pt.x <= ST_VIEW_W && pt.y >= 0 && pt.y <= ST_VIEW_H, 'border fits SVG viewBox');
  }
  assert.equal(SOUTH_TYROL_REGION_PINS.length, 7, 'all 7 regions pinned on South Tyrol map');
  assert.equal(SOUTH_TYROL_LAKES.length, 3, 'Reschensee, Kalterer See & Pragser Wildsee');
  assert.ok(SOUTH_TYROL_PEAKS.length >= 5, 'Ortler, Drei Zinnen, Schlern, Seceda & Brenner peaks');
  assert.ok(SOUTH_TYROL_RIVER_PATHS.etsch.startsWith('M') && SOUTH_TYROL_RIVER_PATHS.eisack.startsWith('M') && SOUTH_TYROL_RIVER_PATHS.rienz.startsWith('M'));
  assert.ok(buildJourneyRoutePath(true).length > buildJourneyRoutePath(false).length, 'Reschensee extends valley journey route');

  // Authentic real-world South Tyrol spatial relationships!
  const sexten = regionPinById('sexten');
  const pustertal = regionPinById('pustertal');
  const eisacktal = regionPinById('eisacktal');
  const kaltern = regionPinById('kaltern');
  const meran = regionPinById('meran');
  const vinschgau = regionPinById('vinschgau');
  const reschensee = regionPinById('reschensee');
  assert.ok(reschensee.x < meran.x && vinschgau.x < meran.x && meran.x < eisacktal.x && pustertal.x < sexten.x, 'true West -> East geographic longitude order');
  assert.ok(reschensee.y < kaltern.y && pustertal.y < kaltern.y && meran.y < kaltern.y, 'Kalterer See lies south of Reschensee, Meran & Pustertal');

  // Player world X interpolates smoothly onto real South Tyrol valleys
  const startPt = worldXToSouthTyrolPoint(BZ_START_POS.x);
  const reschenPt = worldXToSouthTyrolPoint(900);
  assert.ok(startPt.x > reschenPt.x + 300, 'player in Sexten plots far east of player at Reschensee');
});

test('3-Act Projekt Alpen-Gold narrative arc, twists, Sau’l Meran shop, and marende_tafel persistence work cleanly', () => {
  assert.equal(STORY_ACTS.length, 4, '3 main acts plus Alt-Graun epilogue');
  const covered = STORY_ACTS.flatMap((a) => a.regions);
  assert.equal(new Set(covered).size, 7, 'every South Tyrol region belongs to an Act');
  for (const h of ALL_HEISTS) {
    assert.ok(h.actLabel.length > 0 && h.arcBeat.length > 0, `heist ${h.id} has Act label and arc beat`);
    assert.ok(h.midpointLine.length > 10, `heist ${h.id} has mid-heist discovery beat`);
    assert.ok(h.introBeats.length >= 2 && h.victoryBeats.length >= 2, `heist ${h.id} has multi-beat dialogue`);
  }
  assert.equal(CYBER_BOSS_PHASE_LINES.length, 2, '2 escalating Cyber-Mäher mid-fight meltdown lines');
  assert.ok(CYBER_BOSS_DEFEAT_BEATS.length >= 3, 'dramatic post-boss confrontation dialogue');

  // Elon Maus stays pure antagonist; Meran shop belongs to Sau'l Goodman
  const world = buildBeutezugWorld();
  assert.ok(
    world.hehlers.some((h) => h.regionId === 'meran' && h.seller === 'saul_goodman'),
    'Sau’l Goodman runs the Meran grey-market upgrade stand'
  );
  assert.ok(
    SHOP_ITEMS.every((i) => i.seller === 'stefan_rabe' || i.seller === 'saul_goodman'),
    'no shop upgrades sold by main antagonist Elon Maus'
  );

  // marende_tafel villa upgrade round-trips cleanly through BeutezugSaveStore
  const mem = new Map<string, string>();
  const store = new BeutezugSaveStore({
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => void mem.set(k, v),
    removeItem: (k) => void mem.delete(k)
  });
  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  save.bankedGlitzer = 200;
  assert.equal(purchaseShopItem(save, 'marende_tafel').ok, true);
  store.save(save);
  const loaded = store.load();
  assert.ok(loaded?.villaUpgrades.includes('marende_tafel'), 'marende_tafel survives save/load');

  // Pure DOM-free 512x1280 chunk terrain baker works cleanly for Web Worker off-thread streaming
  const chunks = beutezugChunksAround(BZ_START_POS.x, 1280);
  assert.ok(chunks.length >= 2 && chunks.length <= 5, `compact pre-bake chunk count (${chunks.length})`);
  const baked = bakeBeutezugTerrainChunkPixels(0, world);
  assert.equal(baked.width, BZ_TERRAIN_CHUNK_WIDTH);
  assert.equal(baked.height, BZ_WORLD_HEIGHT);
  assert.equal(baked.pixels.byteLength, BZ_TERRAIN_CHUNK_WIDTH * BZ_WORLD_HEIGHT * 4);
  assert.equal(baked.pixels[3], 255, 'opaque pixel buffer ready for direct WebGL upload');
});

test('Heist checkpoints tolerate older versions and corrupt optional loot entries', () => {
  let json = '';
  const store = new BeutezugSaveStore({
    getItem: () => json, setItem: (_, value) => { json = value; }, removeItem: () => { json = ''; }
  });
  const save = createInitialBeutezugState(16220, 660);
  json = JSON.stringify({ ...save, cutCircuits: undefined });
  assert.deepEqual(store.load()?.cutCircuits, []);
  assert.equal(store.load()?.attempt, undefined);
  save.cutCircuits.push('cb_sexten_light');
  save.attempt = { questId: 'hq_sexten', lootSecured: 14, infiltrated: true, stars: 2,
    peakAlarmStars: 3, bustedInAttempt: false, usedCableKick: true };
  save.looseLoot = [{id:'crate_1', questId:'hq_sexten', x:15460, y:455, glitzer:12, proviant:20}];
  store.save(save);
  assert.deepEqual(store.load()?.attempt, save.attempt);
  assert.deepEqual(store.load()?.looseLoot, save.looseLoot);
  json = JSON.stringify({...save, attempt:{...save.attempt, stars:99}, looseLoot:[null, ...save.looseLoot, {x:23}]});
  assert.equal(store.load()?.attempt?.stars, 5);
  assert.deepEqual(store.load()?.looseLoot, save.looseLoot);
});

test('Silent exit rewards cutting power and avoiding detection all the way home', () => {
  const clean = {peakAlarmStars:0, usedCableKick:false, bustedInAttempt:false};
  const base = computeHeistGrade(clean).bonusGlitzer;
  assert.equal(computeHeistGrade({...clean, silentExit:true}).bonusGlitzer, base + 12);
  assert.equal(computeHeistGrade({...clean, silentExit:true, peakAlarmStars:1}).bonusGlitzer, base);
  assert.ok(!computeHeistGrade({...clean, silentExit:true, bustedInAttempt:true}).badges.some(b => b.includes('Lautlos')));
});

test('Duel clues unlock with their chapters and only the pair exposes the copied permit', () => {
  let json = '';
  const store = new BeutezugSaveStore({
    getItem: () => json, setItem: (_, value) => { json = value; }, removeItem: () => { json = ''; }
  });
  json = JSON.stringify({...createInitialBeutezugState(16220,660), kunoSexten:undefined, kunoPustertal:'false'});
  const save = store.load()!;
  assert.equal(save.kunoSexten,false);
  assert.equal(save.kunoPustertal,false);
  assert.equal(recordDuelClue(save,'moss'),undefined);
  assert.equal(recordDuelClue(save,'kegel')?.quest,'hq_sexten');
  assert.equal(recordDuelClue(save,'kegel'),undefined);
  assert.equal(duelVictory(save,'hq_sexten').length,1);
  assert.deepEqual(duelConfrontation(save,'hq_meran'),[]);
  assert.deepEqual(duelVictory(save,'hq_vinschgau'),[]);
  save.unlockedRegions.push('pustertal');
  assert.equal(recordDuelClue(save,'moss')?.quest,'hq_pustertal');
  store.save(save);
  const loaded=store.load()!;
  assert.equal(duelVictory(loaded,'hq_pustertal')[0]?.who,'Stoney');
  assert.equal(duelVictory(loaded,'hq_pustertal')[1]?.who,'Gitti die Fuchs-Wirtin');
  assert.equal(duelVictory(loaded,'hq_vinschgau').at(-1)?.who,'Gitti die Fuchs-Wirtin');
  assert.equal(duelConfrontation(loaded,'hq_meran')[0]?.who,'Elon Maus');
  assert.match(duelVictory(loaded,'hq_vinschgau')[0]!.text,/Bauschein 17/);
  assert.deepEqual(duelVictory(loaded,'hq_reschensee'),[]);
});

function bowl(game: Kegeln, aim: number) {
  game.roll(aim, 0.8);
  game.roll(0, 0.2);
  for (let i=0; i<600 && game.moving; i++) game.step();
  assert.ok(!game.moving);
}

test('Side quests under way are kept in the save, and nonsense in it is dropped', () => {
  const kept = new Map<string, string>();
  const store = new BeutezugSaveStore({ getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) });
  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  store.save(save);
  assert.deepEqual(store.load()!.jobs, {}, 'a save from before has none');
  save.jobs = { [MANDLN_QUEST]: { stage: 'count', marks: [0, 3, 11] }, [PRAGS_QUEST]: { stage: 'steal', marks: [] } };
  store.save(save);
  assert.deepEqual(store.load()!.jobs, save.jobs);
  save.jobs = { a: null, b: { stage: 7, marks: [] }, c: { stage: 'count', marks: [1, -2, 1.5, 'x', 900] }, d: { stage: 'count' } } as never;
  store.save(save);
  assert.deepEqual(store.load()!.jobs, { c: { stage: 'count', marks: [1] }, d: { stage: 'count', marks: [] } });
});

test('The whispering e-bike lets Stoney reach bolts and cables from further away, and nothing else', () => {
  const stoney = new StoneyController(0, 0), reach = CABLE_MENU.ebike.sabotageReach;
  const bolt = { id: 'g', kind: 'crack_gate', x: 360, y: 0, label: '' } as const, dog = { id: 'd', kind: 'distract', x: 360, y: 0, label: '' } as const;
  assert.equal(stoney.findBestTarget(0, 0, [bolt, dog]), null);
  assert.equal(stoney.findBestTarget(0, 0, [bolt, dog], undefined, undefined, reach), bolt);
  assert.equal(stoney.findBestTarget(0, 0, [dog], undefined, undefined, reach), null);
});

test('With two side quests open, the tracked one shows the way', () => {
  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  const both = [MANDLN_QUEST, PRAGS_QUEST];
  assert.equal(leadingSideJob([], save), null);
  // The toad was asked first, the boat second: the newer one leads, whatever its place in the row.
  save.trackedQuestId = PRAGS_QUEST;
  assert.equal(leadingSideJob(both, save), PRAGS_QUEST);
  save.trackedQuestId = MANDLN_QUEST;
  assert.equal(leadingSideJob(both, save), MANDLN_QUEST);
  // Something else was picked on the map, a quest or a heist: no open job pushes in front of it.
  save.trackedQuestId = 'sq_rosi_meran';
  assert.equal(leadingSideJob(both, save), null);
  save.trackedQuestId = 'hq_meran';
  assert.equal(leadingSideJob(both, save), null);
  // The boat is home, or the heist is over: what is still open steps in again.
  save.completedMainQuests.push('hq_meran');
  assert.equal(leadingSideJob(both, save), MANDLN_QUEST);
  save.trackedQuestId = PRAGS_QUEST;
  save.completedSideQuests.push(PRAGS_QUEST);
  assert.equal(leadingSideJob([MANDLN_QUEST], save), MANDLN_QUEST);
  save.trackedQuestId = 'gibt_es_nicht';
  assert.equal(leadingSideJob(both, save), MANDLN_QUEST);
});

test('Ninepin clearance advances immediately and caps the score at 27', () => {
  const game = new Kegeln();
  for (const x of [155,163,185]) {
    bowl(game,x);
    assert.ok(game.cleared);
    assert.equal(game.attempt,1);
  }
  assert.equal(game.score,27);
  assert.ok(game.done);
  game.roll(174,1);
  assert.ok(!game.moving);
});

test('The second throw keeps standing cones and a gutter costs a throw', () => {
  const game = new Kegeln();
  bowl(game,174);
  assert.ok(game.score>0 && game.score<9);
  assert.equal(game.pins.length,9-game.score);
  assert.equal(game.attempt,2);
  const score = game.score;
  bowl(game,0);
  assert.ok(game.gutter);
  assert.equal(game.score,score);
  assert.equal(game.round,2);
  assert.equal(game.pins.length,9);
  for(let i=0; i<4; i++) bowl(game,0);
  assert.ok(game.done);
});

function playStroke(frame: MossFrame, angle: number, power = 0.65) {
  const count = frame.shots;
  frame.shoot(angle, power);
  frame.shoot(angle, power);
  assert.equal(frame.shots, count + 1);
  for (let i = 0; i < 1200 && frame.moving; i++) frame.step();
  assert.ok(!frame.moving);
}

test('Snooker alternates reds and bonus colours before the final clearance', () => {
  const frame = new MossFrame();
  const targets = [1,-1,1,-1,1,-1,2,3,4];
  const shots = [[1,65],[4,95],[2,80],[4,55],[3,65],[5,65],[4,65],[5,65],[6,80]] as const;
  shots.forEach(([index, power], i) => {
    const ball = frame.balls[index]!;
    assert.equal(frame.target, targets[i]);
    const angle = frame.aimAt(ball);
    assert.equal(frame.trace(angle).hit,ball);
    playStroke(frame, angle, power / 100);
    assert.equal(ball.out, targets[i] !== -1);
  });
  assert.equal(frame.target,0);
  assert.equal(frame.score,19);
  frame.shoot(0,1);
  assert.equal(frame.shots,9);
});

test('Snooker scratches respot the cue and wrong first contacts cost at most two points', () => {
  const frame = new MossFrame();
  frame.score = 3;
  playStroke(frame, Math.atan2(50-174,50-159));
  assert.equal(frame.score,1);
  assert.equal(frame.cue.out,false);
  assert.equal(frame.cue.x,frame.cue.home.x);
  assert.equal(frame.cue.y,frame.cue.home.y);
  playStroke(frame,-Math.PI/2,0.2);
  assert.equal(frame.score,0);
  assert.equal(frame.target,1);
  assert.ok(frame.balls.every(b => !b.out));
});

const FRESH: LessonContext = {
  touch: true, walked: 0, gateOpen: false, inside: false, offer: null, lightOut: false, crateNear: false, crateBroken: false,
  sniffed: false, getaway: false, atHideout: false, stars: 0, inCover: false, heard: false, won: false, mapOpened: false
};

test('The first coup teaches one thing after the other, each ticked off by doing it', () => {
  const guide = new FirstCoupGuide(0);
  const seen: string[] = [];
  const play = (now: Partial<LessonContext>): string => {
    const ctx = { ...FRESH, ...now };
    Object.assign(guide, { walked: ctx.walked, sniffed: ctx.sniffed });
    // Long enough for the old card to show its tick and leave.
    for (let i = 0; i < 80; i++) guide.update(0.05, ctx);
    const card = guide.update(0.05, ctx);
    if (card) seen.push(card.id);
    return card ? `${card.id} ${card.part ?? '-'}` : 'none';
  };
  assert.equal(play({}), 'WALK stick');
  assert.equal(play({ walked: 200 }), 'GATE -');
  assert.equal(play({ walked: 400, offer: 'crack_gate' }), 'GATE stoney');
  assert.equal(play({ gateOpen: true }), 'LIGHT -');
  assert.equal(play({ gateOpen: true, inside: true, offer: 'chew_cable' }), 'LIGHT stoney');
  assert.equal(play({ gateOpen: true, inside: true, lightOut: true }), 'CRATE curl');
  assert.equal(play({ gateOpen: true, inside: true, crateBroken: true }), 'NOSE sense');
  assert.equal(play({ inside: true, sniffed: true, offer: 'drop_loot' }), 'NOSE stoney');
  assert.equal(play({ getaway: true }), 'HOME -');
  assert.equal(play({ getaway: true, atHideout: true }), 'HOME interact');
  assert.equal(play({ won: true }), 'MAP map');
  assert.equal(play({ won: true, mapOpened: true }), 'none');
  assert.equal(guide.mask, ALL_LESSONS);
  assert.deepEqual([...new Set(seen)], ['WALK', 'GATE', 'LIGHT', 'CRATE', 'NOSE', 'HOME', 'MAP']);
});

test('A lesson can be read before it leaves, trouble interrupts it, and nobody is taught twice', () => {
  const guide = new FirstCoupGuide(0);
  assert.equal(guide.update(0.05, FRESH)?.id, 'WALK');
  guide.walked = 500;
  const quick = guide.update(0.05, FRESH);
  assert.deepEqual([quick?.id, quick?.done], ['WALK', true], 'the first card stays although the first steps are quick');
  assert.equal(guide.update(0.05, { ...FRESH, stars: 1 })?.title, 'Gesehen', 'an alarm does not wait for a tick');
  assert.equal(guide.update(0.05, { ...FRESH, stars: 1, inCover: true })?.part, null);
  guide.heardSec = 1;
  assert.equal(guide.update(0.05, FRESH)?.title, 'Du trampelst');
  for (let i = 0; i < 30; i++) guide.update(0.05, FRESH);
  assert.match(guide.update(0.05, FRESH)?.title ?? '', /2\/7/, 'and then goes on where it was');
  // Whoever comes in through the hole in the wall needs no gate, and whoever has the loot needs no crate.
  assert.equal(nextLesson(learn(0, { ...FRESH, inside: true })), 'LIGHT');
  assert.equal(nextLesson(learn(0, { ...FRESH, getaway: true })), 'HOME');
  assert.equal(learn(LESSONS.CRATE, FRESH) & LESSONS.CRATE, LESSONS.CRATE, 'caught: what was learned stays learned');

  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  assert.equal(openLessons(save), 0);
  save.completedMainQuests.push('hq_sexten');
  assert.equal(openLessons(save), null, 'an old save beyond Sexten gets no lessons');
  save.lessons = ALL_LESSONS - LESSONS.MAP;
  assert.equal(openLessons(save), ALL_LESSONS - LESSONS.MAP, 'the last one comes after the coup');
  save.lessons = ALL_LESSONS;
  assert.equal(openLessons(save), null);
});

test('Stoney never loses himself when he coasts exactly onto his place beside the hedgehog', () => {
  const save = createInitialBeutezugState(BZ_START_POS.x, BZ_START_POS.y);
  let seed = 7;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 1500; run++) {
    const stoney = new StoneyController(BZ_START_POS.x, BZ_START_POS.y);
    let x: number = BZ_START_POS.x, y: number = BZ_START_POS.y, vx = 0, vy = 0;
    for (let i = 0; i < 160; i++) {
      const dt = 0.016 + random() * 0.034;
      // Somebody who dashes about, turns round and stops dead, as with the stick on a slow phone.
      if (i % 9 === 0) {
        const angle = random() * Math.PI * 2, speed = [0, 0, 122, 235][Math.floor(random() * 4)]!;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
      }
      x += vx * dt;
      y += vy * dt;
      stoney.update(dt, x, y, save);
      assert.ok(Number.isFinite(stoney.x) && Number.isFinite(stoney.y), `run ${run}, step ${i}`);
    }
  }
});

console.log(`${passed} Year-2 Beutezug tests passed`);
