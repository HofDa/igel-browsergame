import type { StoryLine } from './AutumnChapters';
import type { WorldPoint } from '../config/worldData';
import { stretchById, wp, wx, type StretchId } from '../config/worldLayout';
import { stretchPathY } from '../config/journeyStretches';
import { LIVED_FLAGS } from './TrailMemories';
import { sceneProse, type PanelId } from '../story/Script';

/**
 * „Wer ist der Winter?“ Mama said: find a nest before Winter comes. The hedgehog has never seen
 * a winter and takes Winter for someone, so it asks every animal on the way. Every answer is a
 * real way of getting through the cold and says more about the animal than about Winter. Each
 * answer is a scene of the master script (scriptPanels.ts) and adds a line to the journal page
 * „Was ich über den Winter weiß“; the first snowflake at the winter nest is the punchline.
 */

/** The winter nest in the wild garden corner (legacy pixels, see worldLayout.ts). */
export const WINTER_NEST = wp({ x: 6208, y: 512 });
/** The last chapter (the Tappeinerweg wall to the winter nest); see AutumnJourney.NEST_STAGE. */
const LAST_STAGE = 6;

export interface WinterContext {
  /** Shelter stage (0 = birth nest … 6 = Tappeinerweg wall). */
  stage: number;
  stories: number;
  lived: number;
  flags: readonly string[];
  /** NightCrossing.cleared: 1 = past the owl, 2 = past the badger. */
  crossed: number;
  foot: WorldPoint;
  /** Eggs eaten at the chicken coop. */
  eggs?: number;
}

type SceneContext = Pick<WinterContext, 'flags' | 'lived'> & { eggs?: number };

/** Someone the hedgehog meets on the way: drawn where they wait until their scene has played. */
/** `ground` is a scenery sprite under the actor (its burrow, its stone); `origin` puts the actor's feet on it. */
/** `clip` loops an animation (e.g. 'box_e') instead of the still rest frame. */
export interface WinterActor {
  asset: string; at: WorldPoint; flip?: boolean; scale?: number; clip?: string;
  ground?: { asset: string; origin: { x: number; y: number } };
}

export interface WinterBeat {
  id: WinterBeatId;
  title: string;
  /** The scene that plays; none for beats that only add a journal line. */
  scene: (c: SceneContext) => PanelId | null;
  /** Line on the journal page; beats without one are passing thoughts. */
  journal?: string;
  due: (c: WinterContext) => boolean;
  actor?: WinterActor;
  /** More characters in the same scene, drawn beside the actor. */
  also?: WinterActor[];
}

/** Saved bits (missions.winter & missions.winter2): append new beats, never reorder. The ids keep the old names. */
const WINTER_ORDER = [
  'rosi', 'minka', 'fritzi', 'lotte', 'pippa', 'bruno', 'leni', 'owl', 'badger', 'toni',
  'frost', 'larch', 'mo', 'cows', 'arrival', 'snow',
  'grab', 'zaunpfahl', 'fledi', 'salamandra', 'maeher', 'hennifer', 'herbert', 'rabe', 'grabriel',
  'echsl', 'torggelen', 'palmen', 'keschtn', 'uhuhaut', 'hasen'
] as const;
/** Overflow beats beyond 31 bits live in missions.winter2. Append new beats here, never reorder. */
const WINTER2_ORDER = ['spinner', 'eichhoerner', 'rehhanna', 'goodman'] as const;
export type Winter1BeatId = (typeof WINTER_ORDER)[number];
export type Winter2BeatId = (typeof WINTER2_ORDER)[number];
export type WinterBeatId = Winter1BeatId | Winter2BeatId;
export const WINTER_MASK = 2 ** WINTER_ORDER.length - 1;
export const WINTER2_MASK = (1 << WINTER2_ORDER.length) - 1;
export const isWinter2 = (id: WinterBeatId): id is Winter2BeatId =>
  (WINTER2_ORDER as readonly string[]).includes(id);
export const winterBit = (id: WinterBeatId) => {
  const i = (WINTER_ORDER as readonly string[]).indexOf(id);
  return i >= 0 ? 1 << i : 1 << (WINTER2_ORDER as readonly string[]).indexOf(id);
};
export const hasWinter = (id: WinterBeatId, heard: number, heard2 = 0) =>
  Boolean((isWinter2(id) ? heard2 : heard) & winterBit(id));

const metLotte = (c: Pick<WinterContext, 'flags'>) => c.flags.includes('kapitel-linde');
const sawFox = (c: Pick<WinterContext, 'lived'>) => Boolean(c.lived & LIVED_FLAGS.FOX_COOP);

/** A place along a stretch: `t` of the way across, `dy` from the path. */
function along(id: StretchId, t: number, dy = 0): WorldPoint {
  const s = stretchById(id);
  const x = Math.round(s.left + s.gap * t);
  return { x, y: Math.round(stretchPathY(s, x) + dy) };
}
/** Due once the hedgehog has walked `t` of the way across a stretch, in the night it belongs to. */
const past = (id: StretchId, t: number, stage: number) => (c: WinterContext) => {
  const s = stretchById(id);
  return c.stage >= stage && c.foot.x >= s.left + s.gap * t && c.foot.x < s.right;
};
const near = (p: WorldPoint, r: number, stage: number) => (c: WinterContext) =>
  c.stage === stage && Math.hypot(c.foot.x - p.x, c.foot.y - p.y) < r;
const ASK = 'Wer ist der Winter?';

// Where the new characters wait (master script 1.4b, 2.16b, 3.2b, 3.2c, 3.11b, 4.2b, 4.5b, 5.5, 5.6, 5.7, 6.3, 6.3b).
const BUDDEL_SPENCER = { x: 930, y: 690 };
const SHED = wp({ x: 77 * 32 + 16, y: 15 * 32 });
const HEN_RUN = wp({ x: 113 * 32 + 16, y: 9 * 32 });
const ROAD_DITCH = wp({ x: 4440, y: 600 });
/** Hasi Hilton and Bad Bunny box in the grass between the apple rows, north of the path. */
const HARES = along('apple_rows', .62, -48);

/** In the order they are checked: an answer that is due waits for the one before it. */
export const WINTER_BEATS: readonly WinterBeat[] = [
  {
    id: 'zaunpfahl', title: 'Am Zaunpfahl', scene: () => '1.5',
    due: c => c.stage === 0 && c.foot.x >= 990 && c.foot.x < 1110
  },
  {
    id: 'rosi', title: ASK, scene: () => '1.4', due: c => !!(c.stories & 1),
    journal: 'Er kommt, wenn man schläft. Rosi schaut ihn sich gar nicht erst an: Puls runter, sieben Monate scheintot auf Probe im Moos. Endlich mal ein Problem, das man liegend aussitzt.'
  },
  {
    id: 'grab', title: ASK, scene: () => '1.4b', due: near(BUDDEL_SPENCER, 96, 0),
    journal: 'Buddel Spencer gräbt sich einfach tiefer, mit Proviant, der noch zappelt.',
    actor: { asset: 'mole', at: BUDDEL_SPENCER }
  },
  {
    // Katzy's answer; then the empty skin under the linden, Uhu Lindenberg's old address.
    id: 'minka', title: ASK, scene: () => '2.4', due: c => c.flags.includes('minka-fragt'),
    journal: 'Er macht Sofas warm, sagt Katzy Perry.'
  },
  { id: 'uhuhaut', title: 'Uhu Lindenberg', scene: () => '2.5', due: c => c.flags.includes('minka-fragt') },
  {
    id: 'fritzi', title: ASK, scene: () => '2.8', due: c => c.flags.includes('fritzi-raetsel'),
    journal: 'Er verteilt Körner, sagt Käpt’n Jack Spatz.'
  },
  {
    id: 'lotte', title: ASK, scene: () => '2.11', due: metLotte,
    journal: 'Vor ihm macht man die Tür zu, sagt Dalai Lahm.'
  },
  {
    id: 'pippa', title: ASK, scene: () => '2.15', due: c => !!(c.stories & 2),
    journal: 'Man braucht ein volles Vorratsloch, sagt Elon Maus, und meins ist mein Bauch.'
  },
  {
    id: 'fledi', title: ASK, scene: () => '2.16b', due: near(SHED, 150, 1),
    journal: 'Fledi Mercury verschläft ihn kopfüber, solange keiner klingelt. Jeder weiß Bescheid. Angeschaut hat ihn keiner.',
    actor: { asset: 'bat', at: { x: SHED.x + 52, y: SHED.y - 18 } }
  },
  {
    id: 'salamandra', title: ASK, scene: () => '3.2b', due: past('waal_path', .3, 2),
    journal: 'Salamandra Bullock hat ihn zwanzigmal überlebt und fand es jedes Mal langweilig.',
    actor: { asset: 'salamander', at: along('waal_path', .33, 34) }
  },
  {
    id: 'hasen', title: ASK, scene: () => '3.2c', due: past('apple_rows', .58, 2),
    journal: 'Hasi Hilton lässt sich von ihm zudecken und isst dann die Apfelbäume an.',
    actor: { asset: 'hare', at: HARES, clip: 'box_e' },
    also: [{ asset: 'hare_buck', at: { x: HARES.x + 38, y: HARES.y + 2 }, clip: 'box_w' }]
  },
  {
    id: 'maeher', title: 'Brrrmmm', scene: () => '3.6',
    due: c => c.stage === 2 && c.foot.x >= wx(3330) && c.foot.x < wx(3900)
  },
  {
    id: 'bruno', title: 'Das war nicht der Winter', scene: () => '3.10', due: sawFox,
    journal: 'Er ist nicht der Fuchs. Er ist weiß und kalt, und Kläff Bezos sagt, man kann ihn fressen. Kläff Bezos frisst allerdings auch Taschenbücher und Socken.'
  },
  {
    id: 'hennifer', title: ASK, scene: c => (c.eggs ?? 0) > 0 ? '3.11b' : '3.11b-ohne-ei',
    due: c => sawFox(c) && Math.hypot(c.foot.x - HEN_RUN.x, c.foot.y - HEN_RUN.y) < 420,
    journal: 'Für Hennifer Lopez ist er die Zeit, in der aus Hühnern Suppe wird.',
    actor: { asset: 'hen_white', at: HEN_RUN }
  },
  {
    id: 'spinner', title: ASK, scene: () => '3.12b', due: past('farm_orchard', .52, 3),
    journal: 'Jannik Spinner legt goldene Seide ab und überlässt den Frühling dem Nachwuchs.',
    actor: { asset: 'spider', at: along('farm_orchard', .56, -34), clip: 'idle_sw', ground: { asset: 'spider-web', origin: { x: 0.5, y: 0.62 } } }
  },
  {
    // In the house garden behind the picket fence, her nose in the rose bush to her left.
    id: 'rehhanna', title: ASK, scene: () => '4.2b', due: past('village_edge', .64, 3),
    journal: 'Rehhanna schaltet für ihn auf Sparflamme, frisst Rosen und hat ihr Kind bis Neujahr auf Pause gelegt.',
    actor: { asset: 'roe_deer', at: along('village_edge', .71, -114), clip: 'graze_sw', ground: { asset: 'dog-rose', origin: { x: 1.26, y: 1 } } }
  },
  {
    id: 'leni', title: ASK, scene: () => '4.5', due: c => !!(c.stories & 8),
    journal: 'Falter White wird ihn nicht erleben.'
  },
  {
    id: 'herbert', title: ASK, scene: () => '4.5b', due: near(ROAD_DITCH, 110, 3),
    journal: 'Herbert Krötemeyer gräbt sich ein, sein Problem ist erst der Frühling.',
    actor: { asset: 'frog', at: ROAD_DITCH }
  },
  { id: 'owl', title: 'Zwei gelbe Augen', scene: () => '4.7', due: c => !!(c.crossed & 1) },
  {
    id: 'badger', title: ASK, scene: () => '4.8', due: c => !!(c.crossed & 2),
    journal: 'Adi Dax schnarcht im Bau, wenn er nicht gerade Igel auspackt.'
  },
  {
    id: 'toni', title: 'Zwei Ahnungslose', scene: () => '4.11', due: c => !!(c.stories & 16),
    journal: 'Alle, die ihn kennen, schlafen, wenn er kommt. Igel Pop glaubt, er tut Schlafenden nichts. Ich beneide Leute mit so wenig Fantasie.'
  },
  { id: 'frost', title: 'Reif', scene: () => '5.3', due: past('larch_hollow', .04, 4) },
  {
    id: 'larch', title: 'Goldene Nadeln', scene: () => '5.4', due: past('larch_hollow', .58, 4),
    journal: 'Die Lärchen werfen für ihn alles ab und tauchen bis April ab. Bei Bäumen nennt man das malerisch.'
  },
  {
    id: 'eichhoerner', title: ASK, scene: () => '5.4b', due: past('larch_hollow', .72, 4),
    journal: 'Reinhold Eichhörner hält nur Winterruhe und schwört, er hat oben im Schnee seine Spuren gesehen.',
    actor: { asset: 'squirrel', at: along('larch_hollow', .76, -38), clip: 'eat_sw' }
  },
  {
    id: 'mo', title: ASK, scene: () => '5.5', due: past('alm_meadow', .5, 4),
    journal: 'Bill Murmel erträgt ihn zu zehnt.',
    actor: { asset: 'marmot', at: along('alm_meadow', .5, -30), ground: { asset: 'marmot-burrow', origin: { x: 54 / 72, y: 22 / 40 } } }
  },
  {
    id: 'rabe', title: ASK, scene: () => '5.6', due: past('alm_meadow', .64, 4),
    journal: 'Stefan Rabe isst, was er übrig lässt.',
    actor: { asset: 'raven', at: along('alm_meadow', .65, 56) }
  },
  {
    id: 'grabriel', title: ASK, scene: () => '5.7', due: past('windthrow', .2, 4),
    journal: 'Grab Pitt begräbt den Rest – natürlich nur von seiner Schokoladenseite. Er tötet also doch. Nicht jeden. Er sucht sich nur keinen aus.',
    actor: { asset: 'burying_beetle', at: along('windthrow', .24, 30) }
  },
  {
    id: 'cows', title: ASK, scene: c => metLotte(c) ? '6.2' : '6.2-ohne', due: past('cow_pasture', .52, 5),
    journal: 'Für die Kuhdashians ist er ein Stall.'
  },
  {
    id: 'echsl', title: ASK, scene: () => '6.3', due: past('vineyard_terrace', .3, 5),
    journal: 'Echsl Rose erstarrt in der Mauer.',
    actor: { asset: 'lizard', at: along('vineyard_terrace', .33, -30) }
  },
  {
    // Falter White's lawyer (4.5 sets it up): roots up a row of vines below the path.
    id: 'goodman', title: ASK, scene: () => '6.3b', due: past('vineyard_terrace', .4, 5),
    journal: 'Sau’l Goodman wühlt sich durch. Gefährlich ist nicht der Winter, sagt er, sondern wer mit ihm kommt. Er hat Einspruch eingelegt.',
    actor: { asset: 'boar', at: along('vineyard_terrace', .44, 60), clip: 'root_sw' }
  },
  {
    // The Törggelen and the palms are rests (journey moments); here they only fill the journal.
    id: 'torggelen', title: 'Törggelen', scene: () => null, due: past('vineyard_terrace', .5, 5),
    journal: 'Die Menschen feiern ihn mit verbrannten Kastanien.'
  },
  {
    id: 'palmen', title: 'Palmen', scene: () => null, due: past('tappeiner_path', .74, 5),
    journal: 'Und unter Palmen traut er sich vielleicht nicht hin. Vielleicht.'
  },
  { id: 'keschtn', title: 'Der letzte Aufstieg', scene: () => '7.2', due: past('chestnut_path', .2, LAST_STAGE) },
  {
    id: 'arrival', title: 'Am Ende des Tals', scene: c => metLotte(c) ? '7.3' : '7.3-ohne',
    due: c => c.stage >= LAST_STAGE && Math.hypot(c.foot.x - WINTER_NEST.x, c.foot.y - WINTER_NEST.y) < 300
  },
  {
    // Played by hand at the finished nest (GameScene), never by position.
    id: 'snow', title: 'Der Winter', scene: c => sawFox(c) ? '7.5' : '7.5-ohne-fuchs', due: () => false,
    journal: 'Am Ende war er weiß, kalt, winzig und auf meiner Nase einfach nass. Sieben Nächte Panik vor Wasser, ohne Kalorien.'
  }
];

export const MAMA_WARNING = 'Mama hat gesagt: „Such dir ein Nest, bevor der Winter kommt.“ Kein Wo, kein Wie, und vor allem kein Wer.';

export function winterBeat(id: WinterBeatId): WinterBeat {
  return WINTER_BEATS.find(b => b.id === id)!;
}

/** The next beat to play, or none. Beats already heard (`heard`/`heard2` bits) never come again. */
export function dueWinterBeat(heard: number, c: WinterContext, heard2 = 0): WinterBeat | undefined {
  return WINTER_BEATS.find(b => !hasWinter(b.id, heard, heard2) && b.due(c));
}

/** A beat as one thought-box line (journal, tests and anything without the comic caption). */
export function winterLine(beat: WinterBeat, c: SceneContext): StoryLine {
  const id = beat.scene(c);
  return { title: beat.title, text: id ? sceneProse(id) : beat.journal ?? '' };
}

/** The journal page, in the order the beats are told. */
export function winterJournal(heard: number, heard2 = 0): string[] {
  return WINTER_BEATS.filter(b => b.journal && hasWinter(b.id, heard, heard2)).map(b => b.journal!);
}

export const WINTER_JOURNAL_SIZE = WINTER_BEATS.filter(b => b.journal).length;

/** Characters still waiting somewhere in the world: their beat has not played yet. */
export function waitingActors(heard: number, heard2 = 0): { id: WinterBeatId; actor: WinterActor }[] {
  return WINTER_BEATS.filter(b => !hasWinter(b.id, heard, heard2)).flatMap(b => actorsOf(b).map(actor => ({ id: b.id, actor })));
}

/** Sprite sheets the waiting characters need (BootScene queues them). */
export const WINTER_ACTOR_ASSETS = WINTER_BEATS.flatMap(b => actorsOf(b).map(a => a.asset));

/** Everyone a beat puts in the world: its actor first, then whoever is with them. */
export function actorsOf(beat: WinterBeat): WinterActor[] {
  return [...(beat.actor ? [beat.actor] : []), ...(beat.also ?? [])];
}

