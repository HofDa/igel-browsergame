// List every spoken variant. Run with --check to catch missing or stale recordings.
import { createServer } from 'vite';
import { readdirSync } from 'node:fs';

// Map script speaker labels (`Name: „…“`) to their Piper cast role in tools/record-narration.py.
// Unattributed quotes (`„…“` without a speaker prefix) are spoken by the hedgehog narrator.
const speakerRoles = new Map([
  ['Ich', 'narrator'],
  ['Mama', 'narrator'],
  ['Die Nase', 'narrator'],
  ['Rosi', 'rosi'],
  ['Buddel Spencer', 'buddel'],
  ['Katzy Perry', 'katzy'],
  ['Käpt’n Jack Spatz', 'spatz'],
  ['Dalai Lahm', 'dalai'],
  ['Elon Maus', 'elon'],
  ['Fledi Mercury', 'fledi'],
  ['Salamandra Bullock', 'salamandra'],
  ['Kläff Bezos', 'klaeff'],
  ['Hennifer Lopez', 'hennifer'],
  ['Falter White', 'falter'],
  ['Herbert Krötemeyer', 'herbert'],
  ['Adi Dax', 'adi'],
  ['Igel Pop', 'pop'],
  ['Bill Murmel', 'murmel'],
  ['Stefan Rabe', 'rabe'],
  ['Grab Pitt', 'grab'],
  ['Kim Kuhdashian', 'kuh'],
  ['Milka Kunis', 'kuh'],
  ['Echsl Rose', 'echsl'],
  ['Hasi Hilton', 'hasi'],
  ['Bad Bunny', 'bunny'],
  ['Reinhold Eichhörner', 'eichhoerner'],
  ['Jannik Spinner', 'spinner'],
  ['Rehhanna', 'rehhanna'],
  ['Sau’l Goodman', 'saul']
]);

function dialogue(line) {
  const parts = [];
  let start = 0;
  for (const match of line.matchAll(/(?:([A-ZÄÖÜ][^:„“.!?]{0,30}):\s*)?„([^“]+)“/g)) {
    const who = match[1]?.trim();
    const role = who ? speakerRoles.get(who) : 'narrator';
    if (!role) throw Error('Missing speaker role for ' + JSON.stringify(who) + ' in ' + match[0]);
    if (role === 'narrator') continue;
    const before = line.slice(start, match.index).trim();
    if (before) parts.push(['narrator', before]);
    parts.push([role, match[2]]);
    start = match.index + match[0].length;
    if (line[start] === ',') start++;
  }
  const after = line.slice(start).trim();
  if (after) parts.push(['narrator', after]);
  return parts;
}

const server = await createServer({ server: { middlewareMode: true, watch: null }, appType: 'custom', logLevel: 'silent' });
try {
  const load = path => server.ssrLoadModule('/src/game/' + path + '.ts');
  const { lineFile, narrationFile, narratorSpeaks, narrationSample, nestThoughts, roadQuill, winterDreams, winterThoughts } = await load('systems/NarrationLines');
  const { answerText, chapterJournal, chapterOpening, chapterScene } = await load('systems/AutumnChapters');
  const { memories, memoryText, nameComments, nightThought, springLines } = await load('systems/TrailMemories');
  const { stories, storyIntroScene } = await load('systems/GardenStories');
  const { valleyFlora } = await load('config/valleyFlora');
  const { OBSERVATIONS } = await load('systems/StoryObservations');
  const { de } = await load('i18n/de');
  const { FOX_COOP_SCENES, foxCoopJournal } = await load('systems/FoxCoopStory');
  const { WINTER_BEATS, winterLine } = await load('systems/WinterQuestion');
  const { scene, sceneProse, toLines } = await load('story/Script');
  const { PANELS } = await load('story/scriptPanels');

  const lines = new Set([
    narrationSample, roadQuill, ...nestThoughts, ...winterThoughts, ...winterDreams.map(x => x[1]),
    ...nameComments, sceneProse('7.12'), foxCoopJournal
  ]);
  for (const plant of valleyFlora) if (plant.thought) lines.add(plant.thought);
  for (const observation of Object.values(OBSERVATIONS)) lines.add(observation.text);
  for (const id of Object.values(FOX_COOP_SCENES)) lines.add(sceneProse(id));
  for (const beat of WINTER_BEATS) {
    for (const flags of [[], ['kapitel-linde']]) {
      for (const lived of [0, 32]) {
        for (const eggs of [0, 1]) {
          const text = winterLine(beat, { flags, lived, eggs }).text;
          if (text) lines.add(text);
        }
      }
    }
  }
  for (const [i, story] of stories.entries()) {
    lines.add(sceneProse(story.ending));
    for (const trails of [0, 31]) lines.add(sceneProse(storyIntroScene(i, trails)));
  }
  for (const mask of [0, 31]) {
    for (let i = 0; i < memories.length; i++) lines.add(memoryText(i, mask));
    for (let stage = 0; stage < 7; stage++) {
      lines.add(chapterOpening(stage, { trails: mask, answeredCalls: mask, stories: mask }).text);
      lines.add(chapterJournal(stage));
      if (stage < 2) lines.add(answerText(stage, mask));
    }
  }
  for (const id of [
    'shelter_birth_nest', 'shelter_deadwood_pile', 'shelter_shed_hollow', 'shelter_hedgehog_house',
    'shelter_roots', 'shelter_windthrow', 'shelter_tappeiner_wall'
  ]) {
    lines.add(de.shelters[id + '_desc']);
    for (const m of [{}, { answeredCalls: 3 }, { stories: 31 }, { stories: 31, lived: 8 }, { metToni: true }, { trails: 31 }, { lived: 1 }, { lived: 2 }, { lived: 4 }, { lived: 32 }]) {
      for (const stats of [{}, { foxDeterred: 1, climbsCompleted: 1, eggsEaten: 1 }]) {
        for (const food of [0, 1]) lines.add(nightThought(id, m, food, stats));
      }
    }
  }
  for (const line of springLines('', 4, 0, 3, { metToni: true })) lines.add(line);
  for (const trails of [0, 31]) for (const done of [0, 31]) for (const answered of [0, 3]) {
    for (const eggsEaten of [0, 1]) for (const lived of [31, 63]) {
      const extra = { observedCount: 10, lived, usedPassage: true, foxDeterred: 1, eggsEaten };
      for (const line of springLines('', trails, done, answered, extra)) lines.add(line);
    }
  }

  const clips = Object.fromEntries([...lines].map(line => [narrationFile(line), dialogue(line)]));
  if (Object.keys(clips).length !== lines.size) throw new Error('Duplicate narration key');

  // Comic scenes play line by line: one clip per line, with captions left as text (see GameScene.queueScene).
  const scenes = [...Object.values(FOX_COOP_SCENES), ...Object.keys(PANELS).filter(id => id.startsWith('T.'))].map(id => scene(id));
  for (let stage = 0; stage < 7; stage++) scenes.push(chapterScene(stage));
  for (const beat of WINTER_BEATS) for (const flags of [[], ['kapitel-linde']]) for (const lived of [0, 32]) for (const eggs of [0, 1]) {
    const id = beat.scene({ flags, lived, eggs });
    if (id) scenes.push(scene(id));
  }
  for (const text of nameComments) scenes.push([{ kind: 'think', text }]);
  const lineClips = {};
  for (const { who, text, kind } of scenes.flatMap(toLines)) {
    if (kind === 'caption') continue;
    const role = narratorSpeaks(who) ? 'narrator' : speakerRoles.get(who);
    if (!role) throw Error('Missing speaker role for ' + JSON.stringify(who));
    lineClips[lineFile(who, text)] = [[role, text]];
  }
  if (process.argv.includes('--check')) {
    for (const dir of ['public/voice/de', 'public/voice/de/kerstin']) {
      const found = readdirSync(dir).filter(file => file.endsWith('.mp3'));
      const missing = Object.keys(clips).filter(file => !found.includes(file));
      const stale = found.filter(file => !clips[file]);
      if (missing.length || stale.length) throw Error(JSON.stringify({ dir, missing, stale }));
    }
    const own = Object.keys(lineClips).filter(file => lineClips[file][0][0] === 'narrator');
    for (const [dir, expected] of [['public/voice/de', Object.keys(lineClips)], ['public/voice/de/kerstin', own]]) {
      const found = readdirSync(dir + '/zeilen').map(file => 'zeilen/' + file);
      const missing = expected.filter(file => !found.includes(file)), stale = found.filter(file => !expected.includes(file));
      if (missing.length || stale.length) throw Error(JSON.stringify({ dir: dir + '/zeilen', missing, stale }));
    }
    console.log(Object.keys(lineClips).length + ' scene lines matched.');
    console.log(lines.size + ' recordings per narrator matched, including the sample and all dialogue variants.');
  } else console.log(JSON.stringify({ ...clips, ...lineClips }));
} finally { await server.close(); }
