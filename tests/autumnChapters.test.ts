import assert from 'node:assert/strict';
import { createGardenWorldDefinition } from '../src/game/config/worldData';
import { answerText, chapterJournal, chapterOpening, chapterScene, nearbyCall } from '../src/game/systems/AutumnChapters';
import { stories, storyIntroScene } from '../src/game/systems/GardenStories';
import { sceneProse } from '../src/game/story/Script';
import {
  advanceTutorialMask,
  evaluateFirstGardenTutorial,
  TUTORIAL_FLAGS
} from '../src/game/systems/FirstGardenTutorial';
import { migrateSaveData } from '../src/game/systems/SaveSystem';
import { LIVED_FLAGS, nightThought, springStory } from '../src/game/systems/TrailMemories';
import { WeatherSeasonSystem } from '../src/game/systems/WeatherSeasonSystem';
import { wx } from '../src/game/config/worldLayout';

const old = migrateSaveData({version: 2, missions: {stage: 1}})!;
assert.equal(old.missions.answeredCalls, 0);
assert.equal(old.missions.lived, 0);
for (const [stage, x, y] of [[0, 1059, 704], [0, 1059, 208], [1, wx(2309), 571], [1, wx(2360), 309]]) {
  const p = {x, y};
  assert.ok(nearbyCall(stage, 0, p));
  assert.equal(nearbyCall(stage, 1 << stage, p), undefined);
  assert.equal(nearbyCall(stage + 1, 0, p), undefined);
}
const saved = migrateSaveData({version: 2, missions: {answeredCalls: 3, stage: 2, lived: 127, moments: 1 << 28}})!;
assert.equal(saved.missions.answeredCalls, 3);
assert.equal(saved.missions.lived, 63, 'Six lived memories, the fox at the coop included');
assert.equal(saved.missions.moments, 1 << 28, 'Late journey moments (the linden spring) survive a reload');
assert.equal(migrateSaveData({version: 2, missions: {stage: 6}})!.missions.stage, 6, 'So does the last of the seven nights');
// Seven chapters, each opened by a caption and a scene of the master script.
assert.equal(chapterOpening(0, old.missions).text, 'Erste Nacht. Das Nest unter der Hecke.');
assert.equal(chapterOpening(2, old.missions).title, 'Kapitel 3 · Ein roter Schatten');
assert.equal(chapterOpening(6, {}).title, 'Kapitel 7 · Das war’s schon?');
assert.match(chapterJournal(0), /Geschwister/);
assert.match(chapterJournal(0), /bevor der Winter kommt/);
assert.match(chapterJournal(3), /Straße/);
assert.match(chapterJournal(3), /Uhu/);
assert.match(chapterJournal(4), /Pop/);
assert.ok(chapterScene(0).some(b => b.kind === 'memory' && b.who === 'Mama'), 'Mama is remembered in the first scene');
assert.ok(chapterScene(0).every(b => b.kind !== 'caption'), 'The chapter card shows the caption');
assert.deepEqual(chapterScene(6), []);
assert.match(answerText(0), /Schnauf/);
assert.match(answerText(1), /getrennte Rechnungen/);
assert.match(nightThought('shelter_shed_hollow', saved.missions, 0), /Du bist zu langsam/);

// Igel Pop greets the hedgehog from the pond if it answered him there.
assert.equal(storyIntroScene(4, 4), '4.9-teich');
assert.equal(storyIntroScene(4, 0), '4.9');
assert.match(sceneProse(storyIntroScene(4, 4)), /Du warst das am Teich/);
assert.doesNotMatch(sceneProse(storyIntroScene(4, 4)), /Du schnaufst genau wie ich/);
assert.equal(stories[0].x, 725, 'Rosi sits at the big apple tree, not at the nest');

assert.match(springStory('Pino', 4, 16, 3), /Teich/);
assert.match(springStory('Pino', 4, 16, 3), /Er war winzig, nass und komplett geschmacklos/);
assert.doesNotMatch(springStory('Pino', 0, 0), /Pop|Teich|Pino/);
const deferred = migrateSaveData({version: 2, missions: {metToni: true, answeredCalls: 1, trails: 4}})!.missions;
assert.equal(deferred.stories, 0);
assert.match(nightThought('shelter_roots', deferred, 0), /Igel Pop/);
assert.match(nightThought('shelter_roots', { ...deferred, stories: 16 }, 0), /bis zur Apfelblüte/);
assert.match(nightThought('shelter_windthrow', deferred, 0), /Der Winter muss niemanden fressen/);
assert.match(nightThought('shelter_tappeiner_wall', deferred, 0), /Echsl Rose/);

// Lived moments in the night thoughts and in spring
const emptyMissions = old.missions;
assert.match(nightThought('shelter_deadwood_pile', emptyMissions, 0), /Atemübung/);
assert.match(
  nightThought('shelter_hedgehog_house', emptyMissions, 0, { foxDeterred: 0, climbsCompleted: 0, eggsEaten: 1 }),
  /Ei|Hühnerstall/
);
const richSpring = springStory('Fips', 4, 16 | 8, 3, {
  observedCount: 6,
  eggsEaten: 1,
  foxDeterred: 1,
  usedPassage: true,
  lived: LIVED_FLAGS.MILK_BOWL
});
assert.match(richSpring, /Blindschleichen/);
assert.match(richSpring, /Hühnerstall/);
assert.match(richSpring, /Milchschalen/);
assert.match(richSpring, /frühstücken/);

// The fox at the coop: remembered in the night after it and in spring, with or without the egg.
const foxCoop = { ...emptyMissions, lived: LIVED_FLAGS.FOX_COOP };
assert.match(nightThought('shelter_hedgehog_house', foxCoop, 0), /roten Schwanz/);
assert.match(nightThought('shelter_hedgehog_house', foxCoop, 0), /nicht der Winter/);
assert.doesNotMatch(nightThought('shelter_hedgehog_house', foxCoop, 0), /Sein Ei/);
assert.match(nightThought('shelter_hedgehog_house', foxCoop, 0, { foxDeterred: 0, climbsCompleted: 0, eggsEaten: 1 }), /Sein Ei war trotzdem das Beste/);
assert.match(springStory('Fips', 0, 0, 0, { lived: LIVED_FLAGS.FOX_COOP }), /Fast hätte ich ihn für den Winter gehalten/);
assert.match(springStory('Fips', 0, 0, 0, { lived: LIVED_FLAGS.FOX_COOP, eggsEaten: 1 }), /Lieferdienst/);

// Weather follows journey stage so rain arrives in Zone 3 and frost arrives in the Keschtnhain.
const weather = new WeatherSeasonSystem();
assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((s) => weather.setStage(s).kind), [
  'late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost', 'first_frost', 'first_frost'
]);
const world = createGardenWorldDefinition();
const winterSpawns = world.foodSpawns.filter((f) => f.zone === 'winter_garden');
assert.ok(winterSpawns.length >= 2 && winterSpawns.every((f) => f.frostSafe), 'Winter garden only exposes frost-safe deadwood prey');
assert.ok(world.hiddenFoodSources.filter((h) => h.x >= wx(5600)).length >= 3, 'Keschtnhain offers multiple sniffable frost hideouts');

// First-Garden Tutorial progression, save migration, desktop/touch cues & Stage 1 graduation
assert.equal(old.missions.tutorial, 0);
assert.equal(migrateSaveData({ version: 2, missions: { tutorial: 63 } })!.missions.tutorial, 31);
let tutMask = 0;
const step0Desktop = evaluateFirstGardenTutorial({
  stage: 0, mask: tutMask, touch: false, playerX: 240, callActive: false, foxAlert: false, foxDistance: 500
})!;
assert.equal(step0Desktop.stepIndex, 0);
assert.match(step0Desktop.instruction, /\[WASD\].*\[E\]/);
const step0Touch = evaluateFirstGardenTutorial({
  stage: 0, mask: tutMask, touch: true, playerX: 240, callActive: false, foxAlert: false, foxDistance: 500
})!;
assert.match(step0Touch.instruction, /Stick.*Schnüffeln/);
tutMask = advanceTutorialMask({
  mask: tutMask, sniffed: true, foundFirstFood: false, playerX: 240, climbsCompleted: 0, inCover: false, isCurled: false, foxDeterred: 0
});
assert.equal(tutMask, TUTORIAL_FLAGS.SNIFF);
assert.equal(
  evaluateFirstGardenTutorial({
    stage: 0, mask: tutMask, touch: false, playerX: 260, callActive: false, foxAlert: false, foxDistance: 500
  })!.stepIndex,
  1
);
tutMask = advanceTutorialMask({
  mask: tutMask, sniffed: false, foundFirstFood: true, playerX: 390, climbsCompleted: 1, inCover: false, isCurled: false, foxDeterred: 0
});
assert.equal(
  evaluateFirstGardenTutorial({
    stage: 0, mask: tutMask, touch: false, playerX: 420, callActive: false, foxAlert: true, foxDistance: 180
  })!.urgent,
  true
);
tutMask = advanceTutorialMask({
  mask: tutMask, sniffed: false, foundFirstFood: true, playerX: 1120, climbsCompleted: 1, inCover: true, isCurled: true, foxDeterred: 1
});
const finalStep = evaluateFirstGardenTutorial({
  stage: 0, mask: tutMask, touch: false, playerX: 1200, callActive: false, foxAlert: false, foxDistance: 500
})!;
assert.equal(finalStep.stepIndex, 4);
assert.match(finalStep.instruction, /Totholz/);
assert.equal(
  evaluateFirstGardenTutorial({
    stage: 1, mask: tutMask, touch: false, playerX: 1500, callActive: false, foxAlert: false, foxDistance: 500
  }),
  null
);
console.log('Chapter branches, both routes, saved calls, lived memories, first-garden tutorial, stage weather, frost foraging and spring endings passed.');
