import type Phaser from 'phaser';
import { ANIMAL_VOICES, type AnimalVoiceId, type VoiceMood } from '../systems/AnimalVoices';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import * as art from '../art/artManifest';
import { resolveAsepriteFiles } from '../art/artFiles';
import { atlasResolution } from '../art/assetValidation';
import { BIRD_NAMES, BIRD_SPECIES, birdSheet } from '../art/birdSpecies';

export interface Line { speaker: AnimalVoiceId; text: string; audio?: string; mood?: VoiceMood }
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

export const animals = new Map<string, art.SpriteSheetSpec>(Object.entries({
  wood_mouse: art.WOOD_MOUSE_SHEET, dormouse: art.DORMOUSE_SHEET, hedgehog: art.HEDGEHOG_OPT_SHEET,
  owl: art.OWL_SHEET, fox: art.FOX_SHEET, dog: art.DOG_SHEET, badger: art.BADGER_SHEET,
  blackbird: art.BLACKBIRD_SHEET, moth: art.MOTH_SHEET, frog: art.COMMON_TOAD_SHEET,
  cat: art.CAT_SHEET, marten: art.MARTEN_SHEET, hen: art.HEN_SHEET, sparrow: art.SPARROW_SHEET,
  snail: art.GARDEN_SNAIL_SHEET, bat: art.BAT_SHEET, mole: art.MOLE_SHEET
}));
/** A sheet the game does not preload: only what the world uses (or everything in the editor) is loaded. */
function extraSheet(key: string, path: string, [width, height]: readonly number[], [x, y]: readonly number[]): art.SpriteSheetSpec {
  return {key, files: {png: `${path}.png`, json: `${path}.json`}, priority: 'optional', frame: {width: width!, height: height!},
    anchor: {x: x!, y: y!}, footprint: {x: -4, y: -2, width: 8, height: 4}, mirrorWestFromEast: false, shadowFrame: 'shadow_tiny', animations: []};
}
/** Small creatures without a voice: placeable scenery that can still start a dialog with others. */
const critters: Record<string, [art.SpriteSheetSpec, string]> = {
  lizard: [art.LIZARD_SHEET, 'Eidechse'], spider: [art.GARDEN_SPIDER_SHEET, 'Kreuzspinne'],
  ladybird: [art.LADYBIRD_SHEET, 'Marienkäfer'], ant: [art.BLACK_ANT_SHEET, 'Ameise'],
  dung_beetle: [art.DUNG_BEETLE_SHEET, 'Mistkäfer'], burying_beetle: [art.BURYING_BEETLE_SHEET, 'Totengräber'],
  bombardier: [art.BOMBARDIER_SHEET, 'Bombardierkäfer'], ground_beetle: [art.GROUND_BEETLE_SOFT_SHEET, 'Laufkäfer'],
  millipede: [art.MILLIPEDE_SHEET, 'Tausendfüßer'], caterpillar: [art.CATERPILLAR_SHEET, 'Raupe'],
  earwig: [art.EARWIG_SHEET, 'Ohrwurm'], woodlouse: [art.WOODLOUSE_SHEET, 'Assel'], earthworm: [art.EARTHWORM_SHEET, 'Regenwurm'],
  squirrel: [extraSheet('art_squirrel', 'creatures/squirrel', [144, 112], [72, 90]), 'Eichhörnchen'],
  salamander: [extraSheet('art_salamander', 'creatures/salamander', [72, 64], [36, 42]), 'Feuersalamander'],
  garden_frog: [extraSheet('art_garden_frog', 'creatures/garden_frog_v9', [64, 64], [32, 50]), 'Grasfrosch'],
  hen_white: [extraSheet('art_hen_white', 'characters/hen_white', [168, 144], [84, 118]), 'Weiße Henne'],
  chick: [extraSheet('art_chick', 'creatures/chick', [72, 64], [36, 42]), 'Küken'],
  ...Object.fromEntries(BIRD_NAMES.filter(name => name !== 'blackbird' && name !== 'sparrow').map(name => {
    const bird = birdSheet(name);
    return [`bird_${name}`, [extraSheet(bird.key, bird.path, bird.frame, bird.anchor), BIRD_SPECIES[name].title]];
  }))
};
export const sheets = new Map([...animals, ...Object.entries(critters).map(([id, [sheet]]) => [id, sheet] as const)]);
/** Queues the animal sheets among `ids` that are not loaded yet (Phaser skips keys already queued). */
export function queueSheets(scene: Phaser.Scene, ids: Iterable<string>) {
  for (const id of ids) {
    const sheet = sheets.get(id);
    if (!sheet || scene.textures.exists(sheet.key)) continue;
    const [png, json] = resolveAsepriteFiles(sheet.files);
    if (png && json) scene.load.aseprite(sheet.key, png, json);
  }
}
/** Mini-game props from tools/art/make_game_props.py and make_autumn_props.py. */
export const collectibles = ['acorn', 'hazelnut', 'feather', 'snail-shell', 'rosehip', 'marble',
  'chestnut', 'walnut', 'beechnuts', 'mushroom-small', 'beetle-shell'];
export const readables = ['notice-board', 'riddle-stone', 'signpost', 'wayside-cross', 'wayside-shrine', 'stone-cairn'];
const names: Record<string, string> = {
  wood_mouse: 'Pippa · Waldmaus', hedgehog: 'Toni · Igel', dormouse: 'Rosi · Siebenschläfer',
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
  chestnut: 'Kastanie', walnut: 'Walnuss', beechnuts: 'Bucheckern', 'mushroom-small': 'Kleiner Pilz', 'beetle-shell': 'Käferpanzer'
};
/** Scenery the hedgehog walks around rather than through, unless the author unticks **Fest**. */
export const solidByDefault = ['insect-hotel', 'hollow-log', 'mossy-stump', 'bird-bath', 'chestnut-roaster', 'wine-barrel',
  'barrel-stack', 'crate', 'birdhouse', 'notice-board', 'riddle-stone'];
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

const BOX = 'position:fixed;left:50%;transform:translateX(-50%);max-width:90vw;width:max-content;background:#102e27f5;border:1px solid #e6bf78;border-radius:14px;z-index:90;color:#fff4d9;font:600 17px/1.5 system-ui;';

/** Optional game hooks: a portrait for the caption and a cue in the world while a line plays. */
export interface EncounterView {
  portrait?(speaker: string): string | undefined;
  speak?(line: Line, item: Placement): void;
}

export class Encounters {
  private inside = new Set<Placement>();
  private caption = document.createElement('div');
  private face = document.createElement('img');
  private who = document.createElement('div');
  private text = document.createElement('div');
  private answers = document.createElement('div');
  private hint = document.createElement('div');
  private audio = new Audio();
  private busy = false;
  private asking = false;
  private active?: Placement;
  private cancel?: () => void;
  private version = 0;

  constructor(private items: Placement[], private invoke: (item: Placement) => void, private volume: () => number,
              private story: Story = memoryStory(), private view: EncounterView = {}) {
    this.caption.style.cssText = BOX + 'bottom:15%;padding:14px 20px;cursor:pointer;white-space:pre-line';
    this.caption.className = 'encounter-caption';
    this.face.className = 'encounter-face';
    this.face.alt = '';
    this.face.style.cssText = 'width:72px;height:72px;object-fit:contain;image-rendering:pixelated;flex:none;background:#214137;border:1px solid #e6bf78;border-radius:10px';
    this.who.className = 'encounter-name';
    this.who.style.cssText = 'color:#ffd27d;font-size:14px';
    this.answers.style.cssText = 'display:grid;gap:8px;margin-top:12px;white-space:normal';
    // The flex row sits inside the caption: an inline display on the caption would override `hidden`.
    const row = document.createElement('div'), body = document.createElement('div');
    row.style.cssText = 'display:flex;gap:14px;align-items:flex-start';
    body.append(this.who, this.text, this.answers);
    row.append(this.face, body);
    this.caption.append(row);
    this.caption.hidden = true;
    this.caption.onclick = () => { if (!this.asking) this.cancel?.(); };
    this.caption.title = 'Weiter';
    this.hint.style.cssText = BOX + 'bottom:6%;padding:6px 14px;font-size:14px;pointer-events:none';
    this.hint.hidden = true;
    document.body.append(this.caption, this.hint);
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
      this.hint.hidden = true;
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
    const talk = this.near(x, y, 'interact');
    this.hint.hidden = !talk;
    if (talk) this.hint.textContent = (talk.note?.trim() && !talk.lines.length ? '[F] Lesen · ' : '[F] Sprechen · ') + label(talk.asset);
  }

  /** Action key inside the circle of an 'interact' encounter. Returns true if one started. */
  interact(x: number, y: number) {
    if (this.busy) return false;
    const talk = this.near(x, y, 'interact');
    if (talk) void this.play(talk);
    return !!talk;
  }

  get talking() { return this.busy; }

  private show(speaker: string, text: string, mood?: VoiceMood) {
    const face = this.view.portrait?.(speaker);
    this.face.hidden = !face;
    if (face) this.face.src = face;
    this.face.dataset.speaker = speaker;
    const emote = mood ? moods[mood][1] : '';
    this.who.textContent = label(speaker) + (emote ? ' ' + emote : '');
    this.text.textContent = text;
    this.caption.hidden = false;
  }

  private async say(lines: Line[], version: number, item: Placement) {
    for (const line of lines) {
      if (!line.text.trim()) continue;
      if (line.speaker) this.show(line.speaker, line.text, line.mood);
      else this.show(item.asset, line.text);
      if (line.speaker) this.view.speak?.(line, item);
      await new Promise<void>(resolve => {
        let timer = window.setTimeout(finish, Math.max(2200, line.text.length * 65));
        const audio = this.audio;
        const start = () => { clearTimeout(timer); timer = window.setTimeout(finish, 60000); };
        function finish() {
          clearTimeout(timer);
          audio.onplaying = audio.onended = audio.onerror = null;
          audio.pause();
          resolve();
        }
        this.cancel = finish;
        if (line.audio) {
          audio.src = './created/' + line.audio;
          audio.volume = this.volume();
          audio.onplaying = start;
          audio.onended = finish;
          audio.onerror = () => { clearTimeout(timer); timer = window.setTimeout(finish, 2000); };
          void audio.play().catch(() => { /* Keep timed subtitles if playback is blocked. */ });
        }
      });
      if (version !== this.version) return false;
    }
    return true;
  }

  private ask(item: Placement, choices: Choice[]) {
    if (this.caption.hidden) this.show(item.asset, '');
    this.caption.hidden = false;
    this.asking = true;
    return new Promise<Choice | undefined>(resolve => {
      const keys = new AbortController();
      const done = (choice?: Choice) => {
        keys.abort();
        this.asking = false;
        this.answers.replaceChildren();
        resolve(choice);
      };
      choices.forEach((choice, i) => {
        const button = document.createElement('button');
        button.textContent = (i + 1) + '. ' + choice.text;
        button.style.cssText = 'font:inherit;font-size:15px;text-align:left;padding:8px 12px;border-radius:9px;border:1px solid #e6bf78;background:#214137;color:inherit;cursor:pointer';
        button.onclick = e => { e.stopPropagation(); done(choice); };
        this.answers.append(button);
      });
      window.addEventListener('keydown', e => {
        const choice = choices[Number(e.key) - 1];
        if (choice) { e.preventDefault(); done(choice); }
      }, {signal: keys.signal});
      this.cancel = () => done();
    });
  }

  async play(item: Placement) {
    this.stop();
    const version = this.version;
    this.busy = true;
    this.active = item;
    if (item.event && !item.after) this.invoke(item);
    // A note reads as text without a voice, before any dialog.
    const note = item.note?.trim() ? [{text: item.note.trim()} as Line] : [];
    if (!await this.say([...note, ...item.lines], version, item)) return;
    let again = false;
    const choices = item.choices?.filter(c => c.text.trim()) ?? [];
    if (choices.length) {
      const choice = await this.ask(item, choices);
      if (!choice || version !== this.version) return;
      if (!await this.say(choice.lines, version, item)) return;
      if (choice.set) this.story.set(choice.set);
      again = choice.again;
    }
    this.caption.hidden = true;
    this.busy = false;
    this.active = undefined;
    this.cancel = undefined;
    if (again) return;
    if (item.sets) this.story.set(item.sets);
    if (!item.repeat) this.story.finish(encounterId(item));
    if (item.event && item.after) this.invoke(item);
  }

  stop() {
    this.version++;
    this.cancel?.();
    this.cancel = undefined;
    this.busy = false;
    this.asking = false;
    this.active = undefined;
    this.answers.replaceChildren();
    this.caption.hidden = true;
  }
  destroy() { this.stop(); this.caption.remove(); this.hint.remove(); }
}
