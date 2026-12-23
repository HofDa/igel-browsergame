/** What Stoney shows a new player during the first coup in Sexten: one card at a time, ticked off by doing it. No drawing here. */
import type { StoneyActionKind } from './StoneyLogic';

export const FIRST_COUP = 'hq_sexten';

export const LESSONS = { WALK: 1, GATE: 2, LIGHT: 4, CRATE: 8, NOSE: 16, HOME: 32, MAP: 64 } as const;
export type LessonId = keyof typeof LESSONS;
const ORDER = Object.keys(LESSONS) as LessonId[];
export const ALL_LESSONS = 127;

/** The control a card talks about. It gets a steady golden frame. */
export type LessonPart = 'stick' | 'interact' | 'curl' | 'sense' | 'stoney' | 'map';

export interface LessonCard {
  id: LessonId;
  title: string;
  /** Keys in square brackets are drawn as keys. */
  text: string;
  remark?: string;
  part: LessonPart | null;
  urgent: boolean;
  /** Just learned: the card says so for a moment before the next one comes. */
  done: boolean;
}

export interface LessonContext {
  touch: boolean;
  walked: number;
  gateOpen: boolean;
  inside: boolean;
  /** What Stoney offers to do right now. */
  offer: StoneyActionKind | null;
  lightOut: boolean;
  crateNear: boolean;
  crateBroken: boolean;
  sniffed: boolean;
  getaway: boolean;
  atHideout: boolean;
  stars: number;
  inCover: boolean;
  /** Somebody hears the paws. */
  heard: boolean;
  won: boolean;
  mapOpened: boolean;
}

interface Progress {
  lessons?: number;
  completedMainQuests: readonly string[];
}

/** Whoever finished Sexten before there were lessons does not get them afterwards. */
export function openLessons(save: Progress): number | null {
  const mask = save.lessons ?? (save.completedMainQuests.includes(FIRST_COUP) ? ALL_LESSONS : 0);
  return mask === ALL_LESSONS ? null : mask;
}

/** Only ever adds to what has been learned. Whoever does a later thing first need not be told the earlier ones. */
export function learn(mask: number, ctx: LessonContext): number {
  const upTo = (id: LessonId): number => LESSONS[id] * 2 - 1;
  let next = mask;
  if (ctx.walked >= 160) next |= LESSONS.WALK;
  if (ctx.gateOpen || ctx.inside) next |= upTo('GATE');
  if (ctx.inside && (ctx.lightOut || ctx.crateNear)) next |= upTo('LIGHT');
  if (ctx.crateBroken) next |= upTo('CRATE');
  if (ctx.getaway) next |= upTo('NOSE');
  if (ctx.won) next |= upTo('HOME');
  if (ctx.mapOpened) next |= LESSONS.MAP;
  return next;
}

export function nextLesson(mask: number): LessonId | null {
  return ORDER.find(id => !(mask & LESSONS[id])) ?? null;
}

type Words = Pick<LessonCard, 'text' | 'remark' | 'part'>;

function words(id: LessonId, ctx: LessonContext): Words {
  const say = (touch: string, keys: string, part: LessonPart | null, remark?: string): Words =>
    ({ text: ctx.touch ? touch : keys, part, remark });
  const both = (text: string, remark?: string): Words => ({ text, part: null, remark });
  switch (id) {
    case 'WALK':
      return say('Zieh am Stick. Der goldenen Spur nach.', 'Lauf mit [WASD] oder den Pfeiltasten der goldenen Spur nach.',
        'stick', 'Vier Beine, eins nach dem anderen.');
    case 'GATE':
      return ctx.offer === 'crack_gate'
        ? say('Tippe auf „Öffnen“. Riegel mache ich.', 'Drück [Q]. Riegel mache ich.', 'stoney', 'Klopfen wäre höflich. Und blöd.')
        : both('Vorn ist ein Tor mit Riegel. Geh näher ran.');
    case 'LIGHT':
      return ctx.offer === 'chew_cable'
        ? say('Tippe auf „Kappen“, dann geht der Wache das Licht aus.', 'Drück [Q], dann geht der Wache das Licht aus.',
          'stoney', 'Außen herum geht auch. Schmeckt halt nach nichts.')
        : both(ctx.inside ? 'Bleib aus dem Hellen. Kegel und Lichtkreis sehen dich.' : 'Geh rein, aber bleib aus dem Hellen. Kegel und Lichtkreis sehen dich.');
    case 'CRATE':
      return say('Lauf auf die Kiste zu und tippe auf „Einrollen“. Das rammt sie auf.', 'Lauf auf die Kiste zu und drück [C]. Das rammt sie auf.',
        'curl', 'Stacheln voraus. Das Schloss ist eh nur Deko.');
    case 'NOSE':
      if (!ctx.sniffed) {
        return say('Tippe auf „Schnüffeln“. Was sich lohnt, leuchtet auf.', 'Drück [E]. Was sich lohnt, leuchtet auf.',
          'sense', 'Deine Nase ist genauer als deren Inventur.');
      }
      return ctx.offer === 'drop_loot'
        ? say('Tippe auf „Abwerfen“. Klettern ist meins, fangen deins.', 'Drück [Q]. Klettern ist meins, fangen deins.', 'stoney')
        : both('Hol den Rest: Kisten rammst du. Was am Dachbalken der Hütte hängt, hole ich.');
    case 'HOME':
      if (ctx.atHideout) return say('Tippe auf „Sichern“.', 'Drück [F] und bring die Beute in Sicherheit.', 'interact');
      return ctx.stars > 0
        ? both('Alle suchen dich. Lauf ins Versteck, oder warte im Gebüsch, bis die Sterne weg sind.', 'Kommt dir wer zu nah: einrollen.')
        : both('Genug eingesackt, und keiner hat was gemerkt. Leise der Spur nach ins Versteck.');
    case 'MAP':
      return say('Tippe oben auf die kleine Karte. Dort steht, wo es weitergeht.', 'Drück [M]. Auf der Karte steht, wo es weitergeht.',
        'map', 'Mehr kann ich dir nicht beibringen. Mehr kann ich auch nicht.');
  }
}

export function lessonCard(id: LessonId, ctx: LessonContext): LessonCard {
  const early = id !== 'HOME' && id !== 'MAP';
  if (early && ctx.stars > 0) {
    return {
      id, title: 'Gesehen', urgent: true, done: false, part: ctx.inCover ? null : 'curl',
      text: ctx.inCover ? 'Bleib im Gebüsch, bis die Sterne weg sind.' : 'Ab ins Gebüsch, bis die Sterne weg sind. Im Notfall einrollen.'
    };
  }
  if (early && ctx.heard) {
    return {
      id, title: 'Du trampelst', urgent: false, done: false, part: ctx.touch ? 'stick' : null,
      text: ctx.touch ? 'Die Wache hört dich. Zieh den Stick nur halb, dann bist du leise.' : 'Die Wache hört dich. Halte [Shift], dann schleichst du.'
    };
  }
  const title = `Stoney zeigt’s dir · ${ORDER.indexOf(id) + 1}/${ORDER.length}`;
  return { id, title, urgent: false, done: false, ...words(id, ctx) };
}

/** A card stays long enough to be read, and shows its tick for a moment. */
const READ_SEC = 3, TICK_SEC = 0.9;
/** The last card gives up by itself: the small map stays where it is. */
const MAP_SEC = 45;

export class FirstCoupGuide {
  private card: LessonCard | null = null;
  private shownSec = 0;
  private doneSec = 0;

  /** How far the paws have carried since the lessons began. */
  public walked = 0;
  public sniffed = false;
  /** For so long the card says that somebody hears the paws. */
  public heardSec = 0;

  constructor(public mask: number) {}

  public update(dt: number, seen: Omit<LessonContext, 'walked' | 'sniffed' | 'heard'>): LessonCard | null {
    this.heardSec = Math.max(0, this.heardSec - dt);
    const ctx: LessonContext = { ...seen, walked: this.walked, sniffed: this.sniffed, heard: this.heardSec > 0 };
    this.mask = learn(this.mask, ctx);
    const next = nextLesson(this.mask);
    this.shownSec += dt;
    if (this.card && this.card.id !== next && !this.card.urgent && !ctx.stars) {
      this.doneSec += dt;
      if (this.shownSec < READ_SEC || this.doneSec < TICK_SEC) return this.card = { ...this.card, done: true };
    }
    if (this.card?.id !== next) this.shownSec = this.doneSec = 0;
    if (next === 'MAP' && this.shownSec > MAP_SEC) this.mask |= LESSONS.MAP;
    return this.card = next && lessonCard(next, ctx);
  }
}
