import assert from 'node:assert/strict';
import { createGardenWorldDefinition } from '../src/game/config/worldData';
import { chapterOpening, nearbyCall, storyIntro, toniGreeting } from '../src/game/systems/AutumnChapters';
import { stories } from '../src/game/systems/GardenStories';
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
const saved = migrateSaveData({version: 2, missions: {answeredCalls: 3, stage: 2, lived: 63}})!;
assert.equal(saved.missions.answeredCalls, 3);
assert.equal(saved.missions.lived, 31);
assert.notEqual(chapterOpening(1, old.missions).text, chapterOpening(1, saved.missions).text);
assert.match(chapterOpening(0, old.missions).text, /Geschwister/);
assert.match(chapterOpening(2, old.missions).text, /Licht/);
assert.match(chapterOpening(3, old.missions).text, /Straße.*Uhu/);
assert.match(chapterOpening(4, old.missions).text, /Reif|eigenes Dach/);
assert.match(nightThought('shelter_shed_hollow', saved.missions, 0), /Zeichen/);
assert.equal(toniGreeting(0, 0), '');
assert.match(toniGreeting(0, 1), /geantwortet/);
assert.match(toniGreeting(0, 1), /fremdem Wald/);
assert.match(toniGreeting(4, 3), /Teich/);
assert.match(toniGreeting(4, 3), /Kastanien/);
assert.doesNotMatch(chapterOpening(4, {}).text, /Toni/);
assert.match(chapterOpening(4, {stories:16}).text, /Toni/);
assert.match(springStory('Pino', 0, 0, 1), /Ich bin Toni/);
assert.match(springStory('Pino', 4, 16, 3), /Teich/);
assert.doesNotMatch(springStory('Pino', 0, 0), /Toni|Teich|Pino/);
const deferred = migrateSaveData({version: 2, missions: {metToni: true, answeredCalls: 1, trails: 4}})!.missions;
assert.equal(deferred.stories, 0);
assert.match(nightThought('shelter_roots', deferred, 0), /Toni/);
const reunion = springStory('Pino', 4, 0, 1, deferred);
assert.match(reunion, /wiedererkannt/);
assert.doesNotMatch(reunion, /Ich bin Toni|Versprechen/);
assert.doesNotMatch(storyIntro(4, stories[4].intro, 4, 3), /Du schnaufst genau wie ich/);

// Reactive lived-moment memories in nightThought & springStory
const emptyMissions = old.missions;
assert.match(
  nightThought('shelter_deadwood_pile', emptyMissions, 0, { foxDeterred: 1, climbsCompleted: 0, eggsEaten: 0 }),
  /Fuchs/
);
assert.match(
  nightThought('shelter_shed_hollow', emptyMissions, 0, { foxDeterred: 0, climbsCompleted: 1, eggsEaten: 0 }),
  /Trockenmauer/
);
assert.match(
  nightThought('shelter_hedgehog_house', emptyMissions, 0, { foxDeterred: 0, climbsCompleted: 0, eggsEaten: 1 }),
  /Ei|Hühnerstall/
);
assert.match(
  nightThought('shelter_hedgehog_house', { ...emptyMissions, lived: LIVED_FLAGS.DOG_CURL_SURVIVED }, 0),
  /Hofhund|Stacheln/
);
assert.match(
  nightThought('shelter_hedgehog_house', { ...emptyMissions, lived: LIVED_FLAGS.MILK_BOWL }, 0),
  /Milch/
);
assert.match(
  nightThought('shelter_hedgehog_house', { ...emptyMissions, lived: LIVED_FLAGS.NET_ENTANGLED }, 0),
  /Gartennetz/
);
assert.match(
  nightThought('shelter_roots', { ...emptyMissions, lived: LIVED_FLAGS.ROAD_QUILL, stories: 16 }, 0),
  /Stachel.*Toni/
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
assert.match(richSpring, /frisch gesägtem Holz/);
const foxSpring = springStory('Fips', 0, 0, 0, { foxDeterred: 2 });
assert.match(foxSpring, /Fuchs|Stachelkugel/);
assert.doesNotMatch(foxSpring, /Hühnerstall|Milchschalen/);

// Weather follows journey stage so rain arrives in Zone 3 and frost arrives in the Keschtnhain.
const weather = new WeatherSeasonSystem();
assert.deepEqual([0, 1, 2, 3, 4].map((s) => weather.setStage(s).kind), [
  'late_summer', 'clear_autumn', 'rain_night', 'dry_autumn', 'first_frost'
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
assert.match(step0Touch.instruction, /Nase/);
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
