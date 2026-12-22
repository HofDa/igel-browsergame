import type Phaser from 'phaser';
import { ANIMAL_VOICES, type AnimalVoiceId, type VoiceMood } from '../systems/AnimalVoices';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import * as art from '../art/artManifest';
import { queueSheet } from '../art/sheetTables';
import { atlasResolution } from '../art/assetValidation';
import { BIRD_NAMES, BIRD_SPECIES, birdSheet } from '../art/birdSpecies';
import { isTouchGameplayEnvironment, thumbSpace } from '../input/touchDevice';
import { setShown, setText } from '../pageWrites';
import { getNarrationMode } from '../systems/narrationPrefs';
import {
  characterCadence,
  charStepDelayMs,
  placeBubble,
  placeEchoBubble,
  revealDurationMs,
  type BubbleAnchor,
  type BubbleBounds,
  type ConversationLogEntry
} from '../story/ComicBubble';
export type { ConversationLogEntry };
import type { BeatKind } from '../story/Script';
import '../story/comic-bubbles.css';

export interface Line {
  speaker: AnimalVoiceId; text: string; audio?: string; mood?: VoiceMood;
  /** Name shown instead of the species label ('' shows none), e.g. a script name like „Katzy Perry“. */
  who?: string;
  /** Portrait asset instead of the speaker's own; '' shows none. */
  face?: string;
  /** Script beats (Script.ts): the hedgehog's thought, a memory, a caption box or a sound word. Speech if absent. */
  kind?: 'think' | 'memory' | 'caption' | 'sound';
}
/** One answer button. `again` keeps the encounter open, e.g. for a wrong riddle answer. */
export interface Choice { text: string; set: string; again: boolean; lines: Line[] }
export interface Placement {
  asset: string; x: number; y: number; scale: number; flip: boolean;
  radius: number; event: string; after: boolean; lines: Line[];
  /** Stable id for saved progress. Older placements fall back to asset and position. */
  id?: string;
  /** 'near' starts on entering the circle, 'interact' on the action key inside it. */
  trigger?: 'near' | 'interact';
  /** Repeatable encounters are never marked as finished. */
  repeat?: boolean;
  /** Only available while this story flag is set. */
  requires?: string;
  /** Not available once this story flag is set. */
  unless?: string;
  /** Story flag set when the encounter completes (not after an answer marked `again`). */
  sets?: string;
  choices?: Choice[];
  /** Picked up by walking over it. All pieces with the same `sets` flag form one group; the last one sets it. */
  collect?: boolean;
  /** Text the player reads with the action key, e.g. on a sign. */
  note?: string;
  /** Scenery the hedgehog cannot walk through. */
  solid?: boolean;
}

/** Story progress: flags and finished encounters. The game saves it, the editor keeps it in memory. */
export interface Story {
  has(flag: string): boolean;
  set(flag: string): void;
  finished(id: string): boolean;
  finish(id: string): void;
}

export function memoryStory(onSet?: (flag: string) => void): Story & { flags: Set<string> } {
  const flags = new Set<string>(), done = new Set<string>();
  return {
    flags,
    has: flag => flags.has(flag),
    set: flag => { flags.add(flag); onSet?.(flag); },
    finished: id => done.has(id),
    finish: id => { done.add(id); }
  };
}

export const FLAG = /^[\w-]{1,40}$/;
export const encounterId = (p: Placement) => p.id ?? `${p.asset}@${p.x},${p.y}`;
export const newId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const allLines = (p: Placement) => [...p.lines, ...(p.choices ?? []).flatMap(c => c.lines)];

/** A sheet the game does not preload: only what the world uses (or everything in the editor) is loaded. */
function extraSheet(key: string, path: string, [width, height]: readonly number[], [x, y]: readonly number[]): art.SpriteSheetSpec {
  return {key, files: {png: `${path}.png`, json: `${path}.json`}, priority: 'optional', frame: {width: width!, height: height!},
    anchor: {x: x!, y: y!}, footprint: {x: -4, y: -2, width: 8, height: 4}, mirrorWestFromEast: false, shadowFrame: 'shadow_tiny', animations: []};
}
const raven = birdSheet('raven');
export const animals = new Map<string, art.SpriteSheetSpec>(Object.entries({
  wood_mouse: art.WOOD_MOUSE_SHEET, dormouse: art.DORMOUSE_SHEET, hedgehog: art.HEDGEHOG_OPT_SHEET,
  owl: art.OWL_SHEET, fox: art.FOX_SHEET, dog: art.DOG_SHEET, badger: art.BADGER_SHEET,
  blackbird: art.BLACKBIRD_SHEET, moth: art.MOTH_SHEET, frog: art.COMMON_TOAD_SHEET,
  cat: art.CAT_SHEET, marten: art.MARTEN_SHEET, hen: art.HEN_SHEET, sparrow: art.SPARROW_SHEET,
  snail: art.GARDEN_SNAIL_SHEET, bat: art.BAT_SHEET, mole: art.MOLE_SHEET,
  marmot: art.MARMOT_SHEET,
  raven: extraSheet(raven.key, raven.path, raven.frame, raven.anchor),
  burying_beetle: art.BURYING_BEETLE_SHEET,
  salamander: extraSheet('art_salamander', 'creatures/salamander', [72, 64], [36, 42]),
  lizard: art.LIZARD_SHEET,
  squirrel: extraSheet('art_squirrel', 'creatures/squirrel', [144, 112], [72, 90]),
  spider: art.GARDEN_SPIDER_SHEET,
  roe_deer: art.ROE_DEER_SHEET,
  boar: art.BOAR_SHEET,
  hare: art.HARE_SHEET,
  hare_buck: art.HARE_BUCK_SHEET
}));
/** Small creatures without a voice: placeable scenery that can still start a dialog with others. */
const critters: Record<string, [art.SpriteSheetSpec, string]> = {
  ladybird: [art.LADYBIRD_SHEET, 'Marienkäfer'], ant: [art.BLACK_ANT_SHEET, 'Ameise'],
  dung_beetle: [art.DUNG_BEETLE_SHEET, 'Mistkäfer'],
  bombardier: [art.BOMBARDIER_SHEET, 'Bombardierkäfer'], ground_beetle: [art.GROUND_BEETLE_SOFT_SHEET, 'Laufkäfer'],
  millipede: [art.MILLIPEDE_SHEET, 'Tausendfüßer'], caterpillar: [art.CATERPILLAR_SHEET, 'Raupe'],
  earwig: [art.EARWIG_SHEET, 'Ohrwurm'], woodlouse: [art.WOODLOUSE_SHEET, 'Assel'], earthworm: [art.EARTHWORM_SHEET, 'Regenwurm'],
  garden_frog: [extraSheet('art_garden_frog', 'creatures/garden_frog_v9', [64, 64], [32, 50]), 'Grasfrosch'],
  hen_white: [extraSheet('art_hen_white', 'characters/hen_white', [168, 144], [84, 118]), 'Weiße Henne'],
  chick: [extraSheet('art_chick', 'creatures/chick', [72, 64], [36, 42]), 'Küken'],
  wolf: [art.WOLF_SHEET, 'Wolf mit Klemmbrett'],
  haflinger: [art.HAFLINGER_SHEET, 'Haflinger'],
  brillenschaf: [art.BRILLENSCHAF_SHEET, 'Villnösser Brillenschaf'],
  peacock: [art.PEACOCK_SHEET, 'Chiara Pfauragni · Pfau'],
  ...Object.fromEntries(BIRD_NAMES.filter(name => name !== 'blackbird' && name !== 'sparrow' && name !== 'raven').map(name => {
    const bird = birdSheet(name);
    return [`bird_${name}`, [extraSheet(bird.key, bird.path, bird.frame, bird.anchor), BIRD_SPECIES[name].title]];
  }))
};
export const sheets = new Map([...animals, ...Object.entries(critters).map(([id, [sheet]]) => [id, sheet] as const)]);
/** Queues the animal sheets among `ids` that are not loaded yet (Phaser skips keys already queued). */
export function queueSheets(scene: Phaser.Scene, ids: Iterable<string>) {
  for (const id of ids) {
    const sheet = sheets.get(id);
    if (sheet) queueSheet(scene, sheet);
  }
}
/** Mini-game props from tools/art/make_game_props.py and make_autumn_props.py. */
export const collectibles = ['acorn', 'hazelnut', 'feather', 'snail-shell', 'rosehip', 'marble',
  'chestnut', 'walnut', 'beechnuts', 'mushroom-small', 'beetle-shell'];
export const readables = ['notice-board', 'riddle-stone', 'signpost', 'wayside-cross', 'wayside-shrine', 'stone-cairn'];
const names: Record<string, string> = {
  wood_mouse: 'Elon Maus · Waldmaus', hedgehog: 'Igel', dormouse: 'Rosi Haselhoff · Haselmaus', marten: 'Stoney · Steinmarder',
  acorn: 'Eichel', hazelnut: 'Haselnuss', feather: 'Eichelhäherfeder', 'snail-shell': 'Schneckenhaus',
  rosehip: 'Hagebutte', marble: 'Glasmurmel', 'riddle-stone': 'Rätselstein', 'notice-board': 'Anschlagbrett',
  signpost: 'Wegweiser', 'wayside-cross': 'Wegkreuz', 'wayside-shrine': 'Bildstock', 'stone-cairn': 'Steinmann',
  'leaf-pile': 'Laubhaufen', 'hollow-log': 'Hohler Baumstamm', 'insect-hotel': 'Insektenhotel', 'brush-pile': 'Reisighaufen',
  'mossy-stump': 'Moosiger Baumstumpf', 'fly-agaric': 'Fliegenpilze', porcini: 'Steinpilze', 'honey-fungus': 'Hallimasch',
  'bracken-large': 'Adlerfarn groß', 'bracken-small': 'Adlerfarn klein', 'autumn-crocus': 'Herbstzeitlose',
  molehill: 'Maulwurfshügel', 'molehill-row': 'Maulwurfshügel-Reihe', windfall: 'Fallobst', nettles: 'Brennnesseln',
  'stepping-stones': 'Trittsteine', 'lily-pads': 'Seerosenblätter', 'plank-bridge': 'Holzsteg', 'bird-bath': 'Vogeltränke',
  'chestnut-roaster': 'Kastanienpfanne', 'wine-barrel': 'Weinfass', 'barrel-stack': 'Fässerstapel', 'leaf-rake': 'Laubrechen',
  'watering-can': 'Gießkanne', birdhouse: 'Vogelhäuschen', lantern: 'Laterne', crate: 'Holzkiste', 'plank-ramp': 'Rampenbrett',
  chestnut: 'Kastanie', walnut: 'Walnuss', beechnuts: 'Bucheckern', 'mushroom-small': 'Kleiner Pilz', 'beetle-shell': 'Käferpanzer',
  'avs-marker': 'AVS-Markierungsstein', 'dog-warning-sign': 'Hundewarnschild',
  // Year-2 South Tyrol Beutezug landmarks, vehicles & props
  'bozen-museum': 'Bozen · Ötzi-Museum', 'walther-park': 'Walther-Maus-Park', zeltfest: 'Musikkapelle-Zeltfest',
  'glurns-tor': 'Glurns · Stadttor', 'biathlon-stand': 'Antholz Biathlon-Stand', 'seceda-turnstile': 'Seceda 5-€-Drehkreuz',
  'vinschger-bahn': 'E-Vinschger Bahn', ersatzbus: 'Schienenersatz-Bus', 'piaggio-ape': 'Piaggio Ape 50',
  'piaggio-ape-road': 'Piaggio Ape mit Fahrer', 'piaggio-ape-road-2': 'Piaggio Ape mit Fahrer (Rad gedreht)',
  'krampus-mask': 'Krampus-Maske', 'watten-barrel': 'Watten-Weinfass', palabirne: 'Glurnser Palabirne',
  'waal-dam': 'Waal-Ast-Damm', ortsschild: 'Südtiroler Ortsschild', 'ortsschild-bozen': 'Ortsschild Bozen · Bolzano', 'marende-board': 'Südtiroler Marende-Brett',
  'drei-zinnen': 'Drei Zinnen', 'kloster-saeben': 'Kloster Säben', 'villa-sonnenschein': 'Villa Sonnenschein',
  'reschensee-turm': 'Reschensee-Kirchturm', 'munich-suv': 'Münchner Hybrid-SUV', 'alpine-ebike': 'Leih-E-MTB',
  'vespa-scooter': 'Vespa-Roller', 'vintage-oldtimer': 'Alt-Graun Oldtimer',
  'vintage-oldtimer-road': 'Oldtimer mit Fahrerin', 'vintage-oldtimer-road-2': 'Oldtimer mit Fahrerin (Rad gedreht)', 'cyber-mower': 'Cyber-Mäher MK-VI',
  'immo-vault': 'ImmoMaus-Tresor', 'immo-drone': 'ImmoMaus-Drohne', 'photo-spot': 'Postkarten-Stativ',
  'guard-lantern': 'Hof-Laterne', grasshopper: 'Heuschrecke', 'vernatsch-grape': 'Vernatsch-Traube',
  'glitzer-gem': 'Glitzerkram', 'hiker-pack': 'Wander-Rucksack', 'villa-moos': 'Villa · Moos-Teppich',
  'villa-lounge': 'Villa · Sonnenstein-Lounge', 'villa-bar': 'Villa · Insekten-Bar',
  'villa-leuchter': 'Villa · Glitzer-Leuchter', 'villa-reschen': 'Villa · Reschen-Trophäe',
  'cable-box': 'Stromkasten', 'loot-bundle': 'Beute-Bündel', 'hedgehog-gap': '13-cm-Igellücke',
  'stoney-gate': 'Holztor mit Schloss', 'dry-stone-wall': 'Trockenmauer-Segment', 'larch-post-v': 'Lärchenzaun (vertikal)',
  'rosi-lifeguard': 'Rosi · Rettungsboje & Mikro'
};
/** Scenery the hedgehog walks around rather than through, unless the author unticks **Fest**. */
export const solidByDefault = ['insect-hotel', 'hollow-log', 'mossy-stump', 'bird-bath', 'chestnut-roaster', 'wine-barrel',
  'barrel-stack', 'crate', 'birdhouse', 'notice-board', 'riddle-stone', 'immo-vault', 'watten-barrel', 'munich-suv',
  'piaggio-ape', 'piaggio-ape-road', 'piaggio-ape-road-2', 'ersatzbus', 'vintage-oldtimer', 'vintage-oldtimer-road',
  'vintage-oldtimer-road-2', 'seceda-turnstile', 'cable-box', 'dry-stone-wall', 'stoney-gate'];
export const assets = [...sheets.keys(), ...collectibles, ...readables,
  ...new Set(Object.values(SCENERY_SPRITES).filter(id => !collectibles.includes(id) && !readables.includes(id)))];
export function label(id: string) {
  if (names[id]) return names[id];
  if (critters[id]) return critters[id][1];
  if (animals.has(id)) {
    const voice = ANIMAL_VOICES[id as AnimalVoiceId];
    const hint = voice.characterHint.split(' · ');
    return hint.length > 1 ? hint[0] + ' · ' + voice.name : voice.name;
  }
  return id.replaceAll('-', ' ');
}

export const categories = {all: 'Alle', animals: 'Tiere', game: 'Spiel', plants: 'Pflanzen', things: 'Dinge'} as const;
export type Category = Exclude<keyof typeof categories, 'all'>;
const PLANT = /tree|pine|palm|hedge|rose|bush|chestnut|keschtn|linden|cypress|juniper|agave|pear|pomegranate|yarrow|knapweed|vernatsch|cattails|ragwort|balsam|hollyhock|marigold|sage|chives|sunflower|lavender|geranium|cornflower|daisy|poppy|beans|chard|kohlrabi|strawberry|tomato|cabbage|carrots|zucchini|beets|salad|leek|onion|pumpkin|foxglove|cherry|bracken|nettle|crocus|agaric|porcini|fungus|lily|leaf-pile|windfall/;
export function category(id: string): Category {
  if (sheets.has(id)) return 'animals';
  if (collectibles.includes(id) || readables.includes(id)) return 'game';
  return PLANT.test(id) && id !== 'flower-pot' && id !== 'chestnut-roaster' ? 'plants' : 'things';
}

export const moods: Record<VoiceMood, [string, string]> = {
  neutral: ['ruhig', ''], curious: ['neugierig', '?'], excited: ['aufgeregt', '!'],
  cautious: ['ängstlich', '…'], sleepy: ['müde', 'z'], warm: ['herzlich', '♥']
};

/** The first resting frame facing south-west (a three-quarter view), else frame 0. */
export function restFrame(scene: Phaser.Scene, sheet: art.SpriteSheetSpec): number {
  const tags: {name: string; from: number}[] = scene.cache.json.get(sheet.key)?.meta?.frameTags ?? [];
  return (tags.find(t => t.name === 'idle_sw') ?? tags.find(t => t.name.endsWith('_sw')))?.from ?? 0;
}

export function drawPlacement(scene: Phaser.Scene, item: Placement) {
  const sheet = sheets.get(item.asset);
  const image = scene.add.image(item.x, item.y, sheet?.key ?? item.asset, sheet ? restFrame(scene, sheet) : undefined);
  if (sheet) image.setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
  else image.setOrigin(.5, 1);
  // Small creatures are drawn at twice the world resolution, like everywhere else in the game.
  const density = sheet ? atlasResolution(scene.cache.json.get(sheet.key)) : 1;
  return image.setFlipX(item.flip).setScale(item.scale / density).setDepth(item.y + .1);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const BEAT_MARK: Record<BeatKind, string> = { say: '', think: '💭', memory: '☁️', caption: '', sound: '' };

function comicSvg(tag: string, attrs: Record<string, string>, children: SVGElement[] = []): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const child of children) el.append(child);
  return el;
}

/** Curved comic speech tail + thought-cloud dot trail (CSS toggles which group shows per beat kind). */
function buildTailSvg(): SVGElement {
  const speechFill = comicSvg('path', {
    class: 'tail-speech-fill',
    d: 'M 5,-1 Q 7,9 15,16 Q 13,8 21,-1 Z'
  });
  const speechStroke = comicSvg('path', {
    class: 'tail-speech-stroke',
    d: 'M 5,1 Q 7,9 15,16 Q 13,8 21,1',
    'stroke-width': '2.6',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round'
  });
  const thoughtDots = comicSvg('g', { class: 'tail-thought' }, [
    comicSvg('circle', { cx: '13', cy: '5.5', r: '4.6', 'stroke-width': '2.2' }),
    comicSvg('circle', { cx: '15.5', cy: '13.5', r: '3.3', 'stroke-width': '2' }),
    comicSvg('circle', { cx: '14', cy: '20', r: '2.1', 'stroke-width': '1.8' })
  ]);
  return comicSvg('svg', {
    class: 'comic-tail',
    viewBox: '0 0 28 24',
    'aria-hidden': 'true'
  }, [speechFill, speechStroke, thoughtDots]);
}

/** 16-spike comic starburst backdrop behind sound-word beats (💥). */
function buildBurstSvg(): SVGElement {
  const grad = comicSvg('linearGradient', { id: 'igel-comic-burst', x1: '0', y1: '0', x2: '0', y2: '1' }, [
    comicSvg('stop', { offset: '0%', 'stop-color': '#fff4a6' }),
    comicSvg('stop', { offset: '55%', 'stop-color': '#ffd666' }),
    comicSvg('stop', { offset: '100%', 'stop-color': '#f5a93b' })
  ]);
  const defs = comicSvg('defs', {}, [grad]);
  const burst = comicSvg('polygon', {
    points: '24,18 10,6 46,15 68,3 92,14 118,2 142,14 170,4 186,16 212,8 198,32 218,48 198,64 212,88 184,80 166,93 140,82 114,94 88,82 62,93 42,81 12,90 22,64 2,48 22,32',
    fill: 'url(#igel-comic-burst)',
    stroke: '#20170e',
    'stroke-width': '3.4',
    'stroke-linejoin': 'round',
    'vector-effect': 'non-scaling-stroke'
  });
  return comicSvg('svg', {
    class: 'comic-burst',
    viewBox: '0 0 220 96',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true'
  }, [defs, burst]);
}

function defaultBounds(): BubbleBounds {
  const topBar = document.querySelector('.journey-bar');
  const barBottom = topBar ? topBar.getBoundingClientRect().bottom : 0;
  return {
    left: 10,
    top: Math.max(12, barBottom > 0 ? barBottom + 8 : 12),
    right: Math.max(220, window.innerWidth - 10),
    bottom: Math.max(180, window.innerHeight - 12)
  };
}

export interface AnimalVoicePlayback {
  stop(): void;
  done: Promise<boolean>;
}

/** Optional game hooks: portrait, world cues, speaker anchor, Tierisch voice and journal log. */
export interface EncounterView {
  portrait?(speaker: string): string | undefined;
  speak?(line: Line, item: Placement): void;
  /** A recorded voice clip for a line without its own audio, e.g. narration of a script beat. */
  recording?(line: Line): string | undefined;
  /** Procedural bio-inspired animal voice (Tierisch mode) when no recorded clip is used. */
  speakAnimal?(line: Line): AnimalVoicePlayback | null;
  /** Screen position above the active speaker so the comic bubble points right at them. */
  anchor?(line: Line, item: Placement, sceneSpeaker?: Line): BubbleAnchor | null;
  /** Safe screen rect for comic bubbles (excludes editor sidebar, letterboxing and top HUD). */
  bounds?(): BubbleBounds | null;
  /** Playing with the on-screen joystick and actions. Not used in the editor. */
  touch?: boolean;
  /** Called when a scene or encounter finishes so the Journal can keep a comic transcript. */
  onLog?(entry: ConversationLogEntry): void;
}

type BeatAction = 'next' | 'prev' | 'replay' | 'abort';

interface EchoState {
  line: Line;
  kind: BeatKind;
  whoText: string;
  text: string;
  self: boolean;
  speakerKey: string;
}

function isSelfLine(speaker: string, line?: Line): boolean {
  const kind = line?.kind ?? 'say';
  if (kind === 'think' || kind === 'memory') return true;
  if (line?.who === 'Ich' || line?.who === 'Die Nase') return true;
  return speaker === 'hedgehog' && line?.who !== 'Igel Pop';
}

function speakerKeyOf(speaker: string, line?: Line, fallbackAsset = ''): string {
  if (isSelfLine(speaker, line)) return 'self';
  return line?.who || line?.face || speaker || fallbackAsset || 'other';
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export class Encounters {
  private inside = new Set<Placement>();
  private caption = document.createElement('div');
  private readonly row = document.createElement('div');
  private face = document.createElement('img');
  private who = document.createElement('div');
  private text = document.createElement('div');
  private textShown = document.createElement('span');
  private textRest = document.createElement('span');
  private answers = document.createElement('div');
  private progressFill = document.createElement('i');
  private bar = document.createElement('div');
  private backCtrl = document.createElement('span');
  private replayCtrl = document.createElement('span');
  private counter = document.createElement('span');
  private nextCtrl = document.createElement('span');
  private echo = document.createElement('div');
  private echoWho = document.createElement('div');
  private echoText = document.createElement('div');
  private hint = document.createElement('div');
  private audio = new Audio();
  private busy = false;
  private asking = false;
  private paused = false;
  private resumeSpeech?: () => void;
  private active?: Placement;
  private currentLine?: Line;
  private currentKind: BeatKind = 'say';
  private sceneSpeaker?: Line;
  private echoState?: EchoState;
  private lastPosKey = '';
  private lastEchoKey = '';
  private readonly shortLandscape?: MediaQueryList;
  private availableHeight = 0;
  private layoutObserver?: ResizeObserver;
  private phoneLayout?: { bounds: BubbleBounds; width: number; height: number };
  /** Depends on its text and the window only. Measuring it in every frame would cost a phone two layouts each time. */
  private echoSize?: { width: number; height: number };
  private revealing = false;
  private revealFullText = '';
  private revealTimer = 0;
  private cancel?: (action?: BeatAction) => void;
  private version = 0;
  private readonly onResize = () => {
    this.phoneLayout = undefined;
    this.echoSize = undefined;
    this.caption.removeAttribute('data-docked');
    this.reposition();
  };
  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!this.busy || this.asking || this.caption.hidden) return;
    const tag = (document.activeElement as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      this.advanceOrReveal(true);
    } else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && !this.backCtrl.hidden) {
      e.preventDefault();
      this.cancel?.('prev');
    } else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      this.cancel?.('replay');
    }
  };

  constructor(private items: Placement[], private invoke: (item: Placement) => void, private volume: () => number,
              private story: Story = memoryStory(), private view: EncounterView = {}) {
    this.caption.className = 'encounter-caption';
    if (view.touch) {
      this.caption.classList.add('touch');
      this.shortLandscape = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
    }
    this.face.className = 'encounter-face';
    this.face.alt = '';
    this.who.className = 'encounter-name';
    this.text.className = 'encounter-text';
    this.textShown.className = 'reveal-shown';
    this.textRest.className = 'reveal-rest';
    this.text.append(this.textShown, this.textRest);
    this.answers.className = 'encounter-answers';

    const row = this.row;
    row.className = 'comic-row';
    const body = document.createElement('div');
    body.className = 'comic-body';
    body.append(this.who, this.text, this.answers);
    row.append(this.face, body);

    const makeCtrl = (el: HTMLSpanElement, cls: string, glyph: string, labelText: string, onTrigger: () => void) => {
      el.className = 'comic-ctrl ' + cls;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.setAttribute('aria-label', labelText);
      el.title = labelText;
      el.textContent = glyph;
      el.onclick = e => { e.stopPropagation(); onTrigger(); };
      el.onkeydown = e => {
        if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); onTrigger(); }
      };
    };
    makeCtrl(this.backCtrl, 'comic-back', '‹', 'Vorherige Blase', () => this.cancel?.('prev'));
    makeCtrl(this.replayCtrl, 'comic-replay', '↻', 'Nochmal', () => this.cancel?.('replay'));
    makeCtrl(this.nextCtrl, 'comic-next', view.touch ? 'Weiter ▸' : '▸', 'Weiter', () => this.cancel?.('next'));
    this.counter.className = 'comic-counter';
    this.bar.className = 'comic-bar';
    this.bar.append(this.backCtrl, this.replayCtrl, this.counter, this.nextCtrl);

    const progress = document.createElement('div');
    progress.className = 'comic-progress';
    progress.setAttribute('aria-hidden', 'true');
    progress.append(this.progressFill);

    this.caption.append(buildBurstSvg(), row, this.bar, progress, buildTailSvg());
    this.caption.hidden = true;
    this.caption.onclick = () => { if (!this.asking) this.advanceOrReveal(); };
    this.caption.title = 'Weiter';

    // Dimmed echo bubble for two-beat comic ping-pong between two speakers.
    this.echo.className = 'encounter-echo';
    this.echo.setAttribute('aria-hidden', 'true');
    this.echoWho.className = 'echo-name';
    this.echoText.className = 'echo-text';
    this.echo.append(this.echoWho, this.echoText, buildTailSvg());
    this.echo.hidden = true;

    this.hint.className = 'encounter-hint';
    this.hint.hidden = true;
    document.body.append(this.echo, this.caption, this.hint);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
  }

  /** Nearest interactable placement (NPC or readable sign) within reach, or null while talking. */
  nearbyInteractable(x: number, y: number): Placement | null {
    return this.busy ? null : (this.near(x, y, 'interact') ?? null);
  }

  /** All interactable placements currently available to talk/read (used for world talk indicators). */
  availableInteractables(): Placement[] {
    return this.items.filter(p => (p.trigger ?? 'near') === 'interact' && this.available(p));
  }

  /** Current speaker & scene partner info for two-shot camera framing. */
  get conversationTarget(): { line: Line; item: Placement; sceneSpeaker?: Line } | null {
    if (!this.busy || !this.currentLine || !this.active) return null;
    return { line: this.currentLine, item: this.active, sceneSpeaker: this.sceneSpeaker };
  }

  available(p: Placement) {
    return !p.collect && !!(p.event || p.lines.length || p.choices?.length || p.note?.trim()) && !this.story.finished(encounterId(p)) &&
      (!p.requires || this.story.has(p.requires)) && (!p.unless || !this.story.has(p.unless));
  }

  private near(x: number, y: number, trigger: 'near' | 'interact') {
    let best: Placement | undefined, distance = Infinity;
    for (const p of this.items) {
      const d = Math.hypot(x - p.x, y - p.y);
      if ((p.trigger ?? 'near') === trigger && d <= p.radius && d < distance && this.available(p)) {
        best = p;
        distance = d;
      }
    }
    return best;
  }

  update(x: number, y: number) {
    if (this.busy) {
      this.audio.volume = this.volume();
      setShown(this.hint, false);
      this.reposition();
      // Walking away ends the conversation. It can start again later.
      if (this.active && Math.hypot(x - this.active.x, y - this.active.y) > this.active.radius + 120) this.stop();
      return;
    }
    let start: Placement | undefined;
    for (const p of this.items) {
      const inside = Math.hypot(x - p.x, y - p.y) <= p.radius;
      if (!inside) this.inside.delete(p);
      else if (!this.inside.has(p)) {
        this.inside.add(p);
        if ((p.trigger ?? 'near') === 'near' && this.available(p)) start ??= p;
      }
    }
    if (start) { void this.play(start); return; }
    // Touch screens use the glowing mobile Interact medallion + journey hint instead of a desktop [F] pill.
    const talk = !isTouchGameplayEnvironment() && this.near(x, y, 'interact');
    setShown(this.hint, Boolean(talk));
    if (talk) {
      setText(this.hint, (talk.note?.trim() && !talk.lines.length ? '[F] Lesen · ' : '[F] Sprechen · ') + label(talk.asset));
    }
  }

  /** Action key inside the circle of an 'interact' encounter. Returns true if one started. */
  interact(x: number, y: number) {
    if (this.busy) return false;
    const talk = this.near(x, y, 'interact');
    if (talk) void this.play(talk);
    return !!talk;
  }

  get talking() { return this.busy; }
  get scripted() { return this.active?.id === 'scene'; }

  private clearReveal() {
    window.clearTimeout(this.revealTimer);
    this.revealTimer = 0;
    this.revealing = false;
  }

  /** Completes any in-progress character reveal immediately without advancing the beat. */
  private finishReveal() {
    this.clearReveal();
    this.textShown.textContent = this.revealFullText;
    this.textRest.textContent = '';
    this.caption.dataset.revealing = 'false';
  }

  /**
   * Reader pacing:
   * - Keyboard Space/Enter uses the two-tap rule (1st press finishes reveal, 2nd advances).
   * - Clicking the bubble uses the two-tap rule in reading-first modes ('text' / 'animal'),
   *   and skips cleanly in one click during voiced Hörspiel ('both' / 'voice').
   */
  private advanceOrReveal(fromKeyboard = false) {
    const twoTap = fromKeyboard || getNarrationMode() === 'text' || getNarrationMode() === 'animal';
    if (this.revealing && twoTap) {
      this.finishReveal();
      return;
    }
    this.cancel?.('next');
  }

  private startReveal(text: string, speaker: string, line?: Line) {
    this.clearReveal();
    this.revealFullText = text;
    const kind = line?.kind ?? 'say';
    const isStaticNote = !line?.speaker && kind === 'say';
    const cadence = isStaticNote || prefersReducedMotion()
      ? { msPerChar: 0, pausePunctMs: 0, vibe: 'normal' as const }
      : characterCadence(speaker, line?.who, kind);
    this.caption.dataset.vibe = cadence.vibe;

    if (cadence.msPerChar <= 0 || text.length <= 2) {
      this.textShown.textContent = text;
      this.textRest.textContent = '';
      this.caption.dataset.revealing = 'false';
      return 0;
    }

    let shown = 1;
    this.revealing = true;
    this.caption.dataset.revealing = 'true';
    this.textShown.textContent = text.slice(0, shown);
    this.textRest.textContent = text.slice(shown);

    const step = () => {
      if (!this.revealing) return;
      shown++;
      if (shown >= text.length) {
        this.finishReveal();
        return;
      }
      this.textShown.textContent = text.slice(0, shown);
      this.textRest.textContent = text.slice(shown);
      const delay = charStepDelayMs(text, shown - 1, cadence);
      this.revealTimer = window.setTimeout(step, delay);
    };
    this.revealTimer = window.setTimeout(step, charStepDelayMs(text, 0, cadence));
    return revealDurationMs(text, cadence);
  }

  private setProgress(durationMs: number) {
    this.progressFill.style.transition = 'none';
    this.progressFill.style.transform = 'scaleX(0)';
    if (durationMs <= 0 || this.asking) return;
    void this.progressFill.offsetWidth;
    this.progressFill.style.transition = `transform ${Math.round(durationMs)}ms linear`;
    this.progressFill.style.transform = 'scaleX(1)';
  }

  private clearEcho() {
    this.echoState = undefined;
    setShown(this.echo, false);
    this.lastEchoKey = '';
  }

  private setEcho(state?: EchoState) {
    if (!state || this.asking || (this.currentKind !== 'say' && this.currentKind !== 'think')) {
      this.clearEcho();
      return;
    }
    this.echoState = state;
    this.echoWho.textContent = state.whoText;
    this.echoWho.hidden = !state.whoText;
    this.echoText.textContent = state.text;
    this.echo.dataset.kind = state.kind;
    this.echo.dataset.self = String(state.self);
    this.lastEchoKey = '';
    this.echoSize = undefined;
    this.echo.hidden = false;
  }

  /** Updates the active comic bubble and optional ping-pong echo bubble to track their speakers. */
  reposition() {
    if (this.caption.hidden || !this.currentLine || !this.active) return;
    // The camera moves every frame. Measuring the controls and caption that often
    // also forces the browser to lay out every letter of the ongoing text reveal.
    if (this.view.touch && !this.layoutObserver) {
      this.layoutObserver = new ResizeObserver(entries => {
        this.phoneLayout = undefined;
        if (entries.some(e => e.target !== this.caption)) this.caption.removeAttribute('data-docked');
      });
      this.layoutObserver.observe(this.caption);
      for (const element of document.querySelectorAll('.journey-status, .journey-bar, .igel-joy-rest, .igel-action-cluster')) {
        this.layoutObserver.observe(element);
      }
    }
    if (this.shortLandscape?.matches) {
      // Short screens have one fixed reading area between the meters and menu.
      // It stays put during a drag and doesn't measure the moving world every frame.
      if (!this.caption.hasAttribute('data-docked')) {
        const room = thumbSpace();
        const gap = room ? room.right - room.left : 0;
        this.caption.dataset.docked = gap >= 320 ? 'wide' : gap >= 185 ? 'narrow' : 'short';
        if (room) {
          this.caption.style.setProperty('--thumb-top', room.top + 'px');
          this.caption.style.setProperty('--thumb-left', room.left + 'px');
          this.caption.style.setProperty('--thumb-right', (window.innerWidth - room.right) + 'px');
        }
        this.caption.style.removeProperty('left');
        this.caption.style.removeProperty('top');
        this.caption.style.removeProperty('--tail-x');
        this.caption.dataset.placement = 'none';
        this.caption.dataset.mode = 'floating';
        this.lastPosKey = '';
      }
      setShown(this.echo, false);
      return;
    }
    if (this.caption.hasAttribute('data-docked')) this.caption.removeAttribute('data-docked');
    const bounds = this.phoneLayout?.bounds ?? this.view.bounds?.() ?? defaultBounds();
    if (this.view.touch && this.availableHeight !== bounds.bottom - bounds.top) {
      this.availableHeight = bounds.bottom - bounds.top;
      this.caption.style.setProperty('--reading-height', this.availableHeight + 'px');
    }
    const anchor = this.view.anchor?.(this.currentLine, this.active, this.sceneSpeaker) ?? null;
    let activeRect = { left: 0, top: 0, width: 0, height: 0 };

    for (let pass = 0; pass < 2; pass++) {
      const width = this.phoneLayout?.width ?? this.caption.offsetWidth;
      const height = this.phoneLayout?.height ?? this.caption.offsetHeight;
      if (!width || !height) return;
      const layout = placeBubble({ kind: this.currentKind, anchor, bubble: { width, height }, bounds });
      activeRect = { left: layout.left, top: layout.top, width, height };
      const key = `${layout.left}|${layout.top}|${layout.placement}|${layout.tailX}|${layout.tailDir}|${layout.mode}`;
      if (key !== this.lastPosKey) {
        this.lastPosKey = key;
        const prevPlacement = this.caption.dataset.placement;
        this.caption.style.left = layout.left + 'px';
        this.caption.style.top = layout.top + 'px';
        this.caption.style.setProperty('--tail-x', layout.tailX + 'px');
        this.caption.dataset.placement = layout.placement;
        this.caption.dataset.tailDir = layout.tailDir;
        this.caption.dataset.mode = layout.mode;
        // Re-measure once if toggling placement changed inner visibility (e.g. anchored thought cloud portrait).
        if (prevPlacement !== layout.placement && this.caption.offsetWidth !== width) {
          this.lastPosKey = '';
          this.phoneLayout = undefined;
          continue;
        }
      }
      if (this.view.touch) this.phoneLayout ??= { bounds, width, height };
      break;
    }

    // Position the previous speaker's dimmed echo bubble if two-beat ping-pong fits cleanly.
    if (!this.echoState || this.asking) {
      setShown(this.echo, false);
      return;
    }
    if (!this.echoSize) {
      setShown(this.echo, true);
      const { offsetWidth: width, offsetHeight: height } = this.echo;
      if (!width || !height) {
        this.echo.hidden = true;
        return;
      }
      this.echoSize = { width, height };
    }
    const echoAnchor = this.view.anchor?.(this.echoState.line, this.active, this.sceneSpeaker) ?? null;
    const echoLayout = placeEchoBubble({
      kind: this.echoState.kind,
      anchor: echoAnchor,
      bubble: this.echoSize,
      bounds,
      activeRect
    });
    setShown(this.echo, Boolean(echoLayout));
    if (!echoLayout) {
      this.lastEchoKey = '';
      return;
    }
    const echoKey = `${echoLayout.left}|${echoLayout.top}|${echoLayout.placement}|${echoLayout.tailX}|${echoLayout.tailDir}`;
    if (echoKey === this.lastEchoKey) return;
    this.lastEchoKey = echoKey;
    this.echo.style.left = echoLayout.left + 'px';
    this.echo.style.top = echoLayout.top + 'px';
    this.echo.style.setProperty('--tail-x', echoLayout.tailX + 'px');
    this.echo.dataset.placement = echoLayout.placement;
    this.echo.dataset.tailDir = echoLayout.tailDir;
  }

  private show(speaker: string, text: string, mood?: VoiceMood, line?: Line, index = 0, total = 1, echo?: EchoState) {
    const kind: BeatKind = line?.kind ?? 'say';
    this.currentKind = kind;
    this.currentLine = line ?? { speaker: speaker as AnimalVoiceId, text };
    const faceId = line?.face ?? speaker;
    const face = faceId ? this.view.portrait?.(faceId) : undefined;
    this.face.hidden = !face;
    if (face) this.face.src = face;
    this.face.dataset.speaker = speaker;
    const emote = mood ? moods[mood][1] : '';
    const mark = BEAT_MARK[kind];
    const name = line?.who !== undefined ? line.who : label(speaker);
    this.who.textContent = [mark, name].filter(Boolean).join(' ') + (emote ? ' ' + emote : '');
    this.who.hidden = !this.who.textContent;
    const isSelf = kind === 'say' && isSelfLine(speaker, line);
    this.caption.dataset.kind = kind;
    this.caption.dataset.self = String(isSelf);
    this.caption.dataset.asking = String(this.asking);
    this.row.scrollTop = 0;
    this.backCtrl.hidden = index <= 0 || this.asking;
    this.replayCtrl.hidden = this.asking || kind === 'caption' || !text.trim();
    this.counter.textContent = total > 1 && !this.asking ? `${index + 1}/${total}` : '';
    this.counter.hidden = !this.counter.textContent;

    const revealMs = this.startReveal(text, speaker, line);
    this.setEcho(echo);
    this.lastPosKey = '';
    this.phoneLayout = undefined;
    this.caption.hidden = false;
    // Replay the comic pop-in on every new beat without flashing off-position.
    this.caption.style.animation = 'none';
    this.reposition();
    void this.caption.offsetWidth;
    this.caption.style.animation = '';
    return revealMs;
  }

  private async say(lines: Line[], version: number, item: Placement, logBeats?: ConversationLogEntry['beats']) {
    const playable = lines.filter(l => l.text.trim());
    if (!playable.length) return true;
    const isOtherSpeaker = (l: Line) =>
      (l.kind ?? 'say') === 'say' && !!l.speaker && l.who !== 'Ich' && (l.speaker !== 'hedgehog' || l.who === 'Igel Pop');
    const firstOther = playable.find(isOtherSpeaker);
    const logged = new Set<number>();

    let i = 0;
    while (i < playable.length) {
      if (this.paused) await new Promise<void>(resolve => { this.resumeSpeech = resolve; });
      if (version !== this.version) return false;
      const line = playable[i]!;
      // Recompute active scene speaker up to beat i so Back navigation restores accurate sound anchors.
      let speakerCtx = firstOther;
      for (let j = 0; j <= i; j++) {
        if (isOtherSpeaker(playable[j]!)) speakerCtx = playable[j]!;
      }
      this.sceneSpeaker = speakerCtx;

      const spk = line.speaker || item.asset;
      const curKind: BeatKind = line.kind ?? 'say';
      const curKey = speakerKeyOf(spk, line, item.asset);

      // Build ping-pong echo from the immediately preceding beat when it came from a different speaker.
      let echo: EchoState | undefined;
      if (i > 0 && (curKind === 'say' || curKind === 'think')) {
        const prev = playable[i - 1]!;
        const prevKind: BeatKind = prev.kind ?? 'say';
        const prevSpk = prev.speaker || item.asset;
        const prevKey = speakerKeyOf(prevSpk, prev, item.asset);
        if ((prevKind === 'say' || prevKind === 'think') && prevKey !== curKey) {
          const prevMark = BEAT_MARK[prevKind];
          const prevName = prev.who !== undefined ? prev.who : label(prevSpk);
          echo = {
            line: prev,
            kind: prevKind,
            whoText: [prevMark, prevName].filter(Boolean).join(' '),
            text: prev.text,
            self: prevKind === 'say' && isSelfLine(prevSpk, prev),
            speakerKey: prevKey
          };
        }
      }

      const revealMs = this.show(spk, line.text, line.mood, line, i, playable.length, echo);
      if (line.speaker && curKind === 'say') this.view.speak?.(line, item);

      if (logBeats && !logged.has(i)) {
        logged.add(i);
        const name = line.who !== undefined ? line.who : label(spk);
        logBeats.push({ kind: curKind, who: name, text: line.text, self: curKind === 'say' && isSelfLine(spk, line) });
      }

      const action = await new Promise<BeatAction>(resolve => {
        const minimum = curKind === 'sound' ? 1400 : 2400;
        const baseWait = Math.max(minimum, revealMs + 1450, line.text.length * 65);
        this.setProgress(baseWait);
        let timer = window.setTimeout(() => finish('next'), baseWait);
        const audio = this.audio;
        let animal: AnimalVoicePlayback | null = null;
        let settled = false;

        const finish = (act: BeatAction = 'next') => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          this.clearReveal();
          audio.onplaying = audio.onended = audio.onerror = audio.onloadedmetadata = null;
          audio.pause();
          animal?.stop();
          resolve(act);
        };
        this.cancel = finish;

        const file = line.audio ?? this.view.recording?.(line);
        if (file) {
          audio.src = line.audio ? './created/' + line.audio : file;
          audio.volume = this.volume();
          audio.onloadedmetadata = () => {
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              this.setProgress(audio.duration * 1000);
            }
          };
          audio.onplaying = () => {
            clearTimeout(timer);
            const ms = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : 60000;
            if (ms < 60000) this.setProgress(ms);
            timer = window.setTimeout(() => finish('next'), 60000);
          };
          audio.onended = () => finish('next');
          // A missing clip keeps the timed subtitle; a broken editor recording moves on soon.
          audio.onerror = () => { if (line.audio) { clearTimeout(timer); timer = window.setTimeout(() => finish('next'), 2000); } };
          void audio.play().catch(() => { /* Keep timed subtitles if playback is blocked. */ });
        } else if (curKind !== 'caption') {
          // Tierisch mode: procedural species voice synced with the comic bubble.
          animal = this.view.speakAnimal?.(line) ?? null;
          if (animal) {
            void animal.done.then(played => {
              if (!played || settled) return;
              // Keep a comfortable reading pause after the animal finishes chirping.
              const readingTail = Math.max(1200, Math.min(2800, line.text.length * 32));
              clearTimeout(timer);
              this.setProgress(readingTail);
              timer = window.setTimeout(() => finish('next'), readingTail);
            });
          }
        }
      });

      if (version !== this.version || action === 'abort') return false;
      if (action === 'prev') i = Math.max(0, i - 1);
      else if (action === 'replay') continue;
      else i++;
    }
    return true;
  }

  private ask(item: Placement, choices: Choice[]) {
    this.asking = true;
    this.clearReveal();
    this.clearEcho();
    this.setProgress(0);
    if (this.caption.hidden) this.show(item.asset, '');
    this.caption.dataset.asking = 'true';
    this.backCtrl.hidden = true;
    this.replayCtrl.hidden = true;
    this.counter.hidden = true;
    this.caption.hidden = false;
    return new Promise<Choice | undefined>(resolve => {
      const keys = new AbortController();
      const done = (choice?: Choice) => {
        keys.abort();
        this.asking = false;
        this.caption.dataset.asking = 'false';
        this.answers.replaceChildren();
        resolve(choice);
      };
      choices.forEach((choice, i) => {
        const button = document.createElement('button');
        button.textContent = (i + 1) + '. ' + choice.text;
        button.onclick = e => { e.stopPropagation(); done(choice); };
        this.answers.append(button);
      });
      this.lastPosKey = '';
      this.phoneLayout = undefined;
      this.reposition();
      window.addEventListener('keydown', e => {
        if (this.paused) return;
        const choice = choices[Number(e.key) - 1];
        if (choice) { e.preventDefault(); done(choice); }
      }, {signal: keys.signal});
      this.cancel = () => done();
    });
  }

  /** Plays an encounter; resolves true once it has run to the end (not when cut short). */
  async play(item: Placement): Promise<boolean> {
    this.stop();
    const version = this.version;
    this.busy = true;
    this.active = item;
    if (item.event && !item.after) this.invoke(item);
    const logBeats: ConversationLogEntry['beats'] = [];
    // A note reads as text without a voice, before any dialog.
    const note = item.note?.trim() ? [{text: item.note.trim()} as Line] : [];
    if (!await this.say([...note, ...item.lines], version, item, logBeats)) return false;
    let again = false;
    const choices = item.choices?.filter(c => c.text.trim()) ?? [];
    if (choices.length) {
      const choice = await this.ask(item, choices);
      if (!choice || version !== this.version) return false;
      if (!await this.say(choice.lines, version, item, logBeats)) return false;
      if (choice.set) this.story.set(choice.set);
      again = choice.again;
    }
    if (logBeats.length) {
      const partner = logBeats.find(b => b.kind === 'say' && !b.self && b.who)?.who
        || (item.asset ? label(item.asset) : 'Unterwegs');
      this.view.onLog?.({ title: partner, beats: logBeats });
    }
    this.caption.hidden = true;
    this.caption.removeAttribute('data-docked');
    this.clearEcho();
    this.clearReveal();
    this.busy = false;
    this.active = undefined;
    this.currentLine = undefined;
    this.sceneSpeaker = undefined;
    this.lastPosKey = '';
    this.cancel = undefined;
    if (again) return true;
    if (item.sets) this.story.set(item.sets);
    if (!item.repeat) this.story.finish(encounterId(item));
    if (item.event && item.after) this.invoke(item);
    return true;
  }

  /** A scripted scene that follows the hedgehog: walking on does not end it, a tap skips a beat. */
  scene(lines: Line[], at: {x: number; y: number}): Promise<boolean> {
    return this.play({asset: '', x: at.x, y: at.y, scale: 1, flip: false, radius: 1e6, event: '', after: false, lines,
      id: 'scene', repeat: true});
  }

  /** Stop the voice and timer together. Replay just this line when the player returns.
   * An unanswered question keeps its buttons and scroll position. */
  pause() {
    if (!this.busy || this.paused) return;
    this.paused = true;
    if (!this.asking) this.cancel?.('replay');
    this.setProgress(0);
    this.clearEcho();
    setShown(this.caption, false);
    this.caption.removeAttribute('data-docked');
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.resumeSpeech?.();
    this.resumeSpeech = undefined;
    if (this.asking) {
      this.phoneLayout = undefined;
      setShown(this.caption, true);
      this.reposition();
    }
  }

  stop() {
    this.version++;
    this.clearReveal();
    this.clearEcho();
    this.setProgress(0);
    this.cancel?.('abort');
    this.cancel = undefined;
    this.busy = false;
    this.asking = false;
    this.resume();
    this.active = undefined;
    this.currentLine = undefined;
    this.sceneSpeaker = undefined;
    this.lastPosKey = '';
    this.answers.replaceChildren();
    this.caption.dataset.asking = 'false';
    setShown(this.caption, false);
    this.caption.removeAttribute('data-docked');
  }
  destroy() {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    this.layoutObserver?.disconnect();
    this.stop();
    this.echo.remove();
    this.caption.remove();
    this.hint.remove();
  }
}
