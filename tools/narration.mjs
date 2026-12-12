// List every spoken variant. Run with --check to catch missing or stale recordings.
import { createServer } from 'vite';
import { readdirSync } from 'node:fs';

// Exact attributions matter: a line can contain BOTH the hedgehog and another animal.
// Fail the build-time check on new quotes until the speaker has been identified.
const roles = new Map([
  ['Da bist du ja wieder!', 'narrator'],
  ['Toni?', 'narrator'],
  ['bis zur Apfelblüte', 'narrator'],
  ['Klopf genauso zurück, sonst glaube ich, der Marder ist noch da!', 'rosi'],
  ['Du bist ja noch kleiner als der Apfel!', 'rosi'],
  ['Da ist schon einer von euch durch. Der hat auch so geschnauft.', 'rosi'],
  ['Da passt du auch durch', 'pippa'],
  ['Auf der anderen Seite steht die alte Hütte.', 'pippa'],
  ['Ich fliege und fliege, aber der Mond kommt immer wieder!', 'leni'],
  ['Siehst du die beiden Zipfel oben in der Eiche? Das sind keine Zweige.', 'leni'],
  ['Du schnaufst genau wie ich!', 'toni'],
  ['Endlich sehe ich mal, wer mir da geantwortet hat! Ich bin Toni.', 'toni'],
  ['Du warst das am Teich!', 'toni'],
  ['Wenn die Apfelbäume blühen, sehen wir uns wieder!', 'toni'],
  ['Behalt es, für dein Nest', 'toni'],
  ['Du hast mich wiedererkannt!', 'toni'],
  ['Ich bin Toni. Und du?', 'toni'],
  ['Du bist spät dran!', 'toni'],
  ['Ich hab dich schon damals am Teich gehört!', 'toni']
]);

function dialogue(line) {
  const parts = [];
  let start = 0;
  for (const match of line.matchAll(/„([^“]+)“/g)) {
    const role = roles.get(match[1]);
    if (!role) throw Error('Missing speaker for ' + match[0]);
    if (role === 'narrator') continue;
    const before = line.slice(start, match.index).trim();
    if (before) parts.push(['narrator', before]);
    parts.push([role, match[1]]);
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
  const { narrationFile, narrationSample, nestThoughts, roadQuill, winterDreams, winterThoughts } = await load('systems/NarrationLines');
  const { chapterOpening, answerText, storyIntro } = await load('systems/AutumnChapters');
  const { memories, memoryText, nightThought, springLines } = await load('systems/TrailMemories');
  const { stories } = await load('systems/GardenStories');
  const { valleyFlora } = await load('config/valleyFlora');
  const { OBSERVATIONS } = await load('systems/StoryObservations');
  const { de } = await load('i18n/de');
  const lines = new Set([narrationSample, roadQuill, ...nestThoughts, ...winterThoughts, ...winterDreams.map(x => x[1])]);
  for (const plant of valleyFlora) if (plant.thought) lines.add(plant.thought);
  for (const observation of Object.values(OBSERVATIONS)) lines.add(observation.text);
  for (const [i, story] of stories.entries()) {
    lines.add(story.ending);
    for (const trails of [0, 31]) for (const answers of [0, 3]) {
      lines.add(storyIntro(i, story.intro, trails, answers));
    }
  }
  for (const mask of [0, 31]) {
    for (let i = 0; i < memories.length; i++) lines.add(memoryText(i, mask));
    for (let stage = 0; stage < 5; stage++) {
      lines.add(chapterOpening(stage, { trails: mask, answeredCalls: mask, stories: mask }).text);
      if (stage < 2) lines.add(answerText(stage, mask));
    }
  }
  for (const id of ['shelter_birth_nest','shelter_deadwood_pile','shelter_shed_hollow','shelter_hedgehog_house','shelter_roots']) {
    lines.add(de.shelters[id + '_desc']);
    for (const m of [{}, {answeredCalls:3}, {stories:31}, {stories:31,lived:8}, {metToni:true}, {trails:31}, {lived:1}, {lived:2}, {lived:4}]) {
      for (const stats of [{}, {foxDeterred:1, climbsCompleted:1, eggsEaten:1}]) {
        for (const food of [0,1]) lines.add(nightThought(id, m, food, stats));
      }
    }
  }
  for (const line of springLines('', 4, 0, 3, {metToni:true})) lines.add(line);
  for (const trails of [0,31]) for (const done of [0,31]) for (const answered of [0,3]) {
    for (const eggsEaten of [0,1]) {
      const extra = {observedCount:10, lived:31, usedPassage:true, foxDeterred:1, eggsEaten};
      for (const line of springLines('', trails, done, answered, extra)) lines.add(line);
    }
  }
  const clips = Object.fromEntries([...lines].map(line => [narrationFile(line), dialogue(line)]));
  if (Object.keys(clips).length !== lines.size) throw new Error('Duplicate narration key');
  if (process.argv.includes('--check')) {
    for (const dir of ['public/voice/de', 'public/voice/de/kerstin']) {
      const found = readdirSync(dir).filter(file => file.endsWith('.mp3'));
      const missing = Object.keys(clips).filter(file => !found.includes(file));
      const stale = found.filter(file => !clips[file]);
      if (missing.length || stale.length) throw Error(JSON.stringify({ dir, missing, stale }));
    }
    console.log(lines.size + ' recordings per narrator matched, including the sample and all dialogue variants.');
  } else console.log(JSON.stringify(clips));
} finally { await server.close(); }
