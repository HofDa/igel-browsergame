/** „Das Dreizehnte“: the Stoanerne Mandln on the Hohe Reisch above Meran. Words, places and rules, no drawing. */
import type { DialogueBeat } from './QuestSystem';

export const MANDLN_QUEST = 'sq_stoanerne_mandln';

interface Point { readonly x: number; readonly y: number }

/** The larch meadow between the Tappeinerweg and the valley road. */
export const LARCH_MEADOW = { x0: 6735, y0: 352, x1: 7082, y1: 618 } as const;
export const inLarchMeadow = (x: number, y: number): boolean =>
  x > LARCH_MEADOW.x0 && x < LARCH_MEADOW.x1 && y > LARCH_MEADOW.y0 && y < LARCH_MEADOW.y1;

/** Bare grass, until somebody has counted to twelve. */
export const HEART: Point = { x: 6930, y: 486 };
export const KEEPER: Point = { x: 6764, y: 476 };

export type MandlKind = 'breit' | 'lang' | 'arme' | 'paar' | 'klein';
/** Twelve of them, in a ring that nobody measured. One stands apart. */
export const MANDLN: readonly (Point & { kind: MandlKind; flip?: boolean })[] = [
  { x: 6838, y: 430, kind: 'breit' },
  { x: 6890, y: 400, kind: 'lang' },
  { x: 6948, y: 394, kind: 'paar' },
  { x: 7004, y: 410, kind: 'klein', flip: true },
  { x: 7042, y: 452, kind: 'arme' },
  { x: 7054, y: 508, kind: 'lang', flip: true },
  { x: 7014, y: 552, kind: 'breit', flip: true },
  { x: 6958, y: 572, kind: 'klein' },
  { x: 6902, y: 580, kind: 'paar', flip: true },
  { x: 6846, y: 558, kind: 'arme', flip: true },
  { x: 6814, y: 506, kind: 'klein' },
  { x: 6790, y: 378, kind: 'lang' }
];

/** Close enough to count one. */
export const COUNT_REACH = 44;

/** The way the light takes through the fog: once around, then in. */
export const LIGHT_PATH: readonly Point[] = [
  { x: 6866, y: 460 }, { x: 6920, y: 432 }, { x: 6996, y: 452 }, { x: 7006, y: 518 }, { x: 6944, y: 540 }, { x: 6876, y: 520 }, HEART
];
/** What can be heard on the way. Somebody else is counting. The last one is for whoever stands in the middle. */
export const WHISPERS = ['… acht …', '… neun …', '… zehn …', '… elf …', '… zwölf …', null, 'dreizehn'] as const;

/** Their places in the last ring, shoulder to shoulder, everyone by the shortest way. */
const RING: readonly number[] = (() => {
  const angle = (m: Point) => Math.atan2(m.y - HEART.y, m.x - HEART.x);
  const order = [...MANDLN].sort((a, b) => angle(a) - angle(b));
  return MANDLN.map(m => -Math.PI + ((order.indexOf(m) + 0.5) / MANDLN.length) * Math.PI * 2);
})();

/** Where stone man number i stands in the fog: a little closer at every turn of the way, and all around at the end. */
export function drawnIn(i: number, turn: number): Point {
  const home = MANDLN[i]!;
  if (turn >= LIGHT_PATH.length - 1) {
    const a = RING[i]!;
    // Those in front stand further off, or they would hide the small one.
    return { x: HEART.x + Math.cos(a) * 112, y: HEART.y + 14 + Math.sin(a) * (Math.sin(a) < 0 ? 72 : 118) };
  }
  const t = 1 - 0.035 * turn;
  return { x: HEART.x + (home.x - HEART.x) * t, y: HEART.y + (home.y - HEART.y) * t };
}

/** Stones are solid: whoever walks into one slides off around its foot. */
export function aroundStones(x: number, y: number, stones: readonly Point[]): Point {
  for (const s of stones) {
    const dx = x - s.x, dy = (y - s.y) * 1.7, d = Math.hypot(dx, dy);
    if (d >= 18) continue;
    const k = d < 0.01 ? 0 : 18 / d;
    return k ? { x: s.x + dx * k, y: s.y + (dy * k) / 1.7 } : { x: s.x, y: s.y + 11 };
  }
  return { x, y };
}

const TOAD = 'Krötney Spears';

export const MANDLN_INTRO: readonly DialogueBeat[] = [
  { who: TOAD, text: 'Nicht so laut. Ich zähle.', mood: 'dry' },
  { who: 'Ich', text: 'Was?', mood: 'dry' },
  { who: TOAD, text: 'Die Mandln. Zwölf müssen es sein. Meine Großmutter hat sie gezählt, meine Mutter hat sie gezählt, jetzt zähle ich. Seit ein paar Abenden komme ich auf dreizehn.', mood: 'alert' },
  { who: 'Stoney', text: 'Bruder, vielleicht soll sie aufhören, sich abzuschlecken.', mood: 'smug' },
  { who: TOAD, text: 'Zähl du. Geh zu jedem hin, lass keinen aus. Und wenn der Nebel kommt: nicht stehen bleiben. Das halten sie für eine Bewerbung.', mood: 'dry' }
];

/** Remarks while counting, keyed by how many it was. */
export const COUNT_REMARKS: Readonly<Record<number, string>> = {
  2: '„Steine, Bruder. Wir zählen Steine. Das ist der Tiefpunkt.“',
  5: '„Der da hat vorhin woanders hingeschaut.“',
  8: '„Riechst du das? Eben. Hier riecht es nach gar nichts.“',
  11: '„Bruder, wer hat das Radio ausgemacht?“'
};

export const ALL_COUNTED: readonly DialogueBeat[] = [
  { who: 'Ich', text: 'Zwölf. Passt.', mood: 'dry' },
  { who: TOAD, text: 'Und wer steht in der Mitte?', mood: 'alert' },
  { who: 'Ich', text: 'Niemand.', mood: 'dry' },
  { who: 'Stoney', text: 'Bruder. Den Nebel hast du aber schon bemerkt?', mood: 'alert' }
];

export const AT_THE_HEART: readonly DialogueBeat[] = [
  { who: 'Stoney', text: 'Bruder. Die stehen jetzt näher.', mood: 'alert' },
  { who: 'Ich', text: 'Ich weiß.', mood: 'dry' },
  { who: 'Stoney', text: 'Und wen haben sie da gerade gezählt?', mood: 'alert' },
  { who: 'Ich', text: 'Mich.', mood: 'dry' },
  { who: TOAD, text: 'Den Kleinen in der Mitte hat schon meine Großmutter gekannt. Moos wächst langsam. Das da hat dreihundert Jahre gebraucht.', mood: 'chill' },
  { who: 'Ich', text: 'Er hat Stacheln.', mood: 'dry' },
  { who: TOAD, text: 'Ja.', mood: 'chill' },
  { who: 'Ich', text: 'So alt wird kein Igel.', mood: 'dry' },
  { who: TOAD, text: 'Nein. Leg einen Stein dazu. So macht man das hier. Was du damit hinlegst, geht keinen etwas an.', mood: 'chill' }
];

export interface StoneChoice { id: string; label: string; sublabel: string; says: readonly DialogueBeat[] }

export const STONE_CHOICES: readonly StoneChoice[] = [
  {
    id: 'miete', label: 'Die Miete', sublabel: 'Ein flacher, grauer. Unangenehm schwer.',
    says: [{ who: 'Ich', text: 'Neunhundert Käfer, kalt. Der Stein ist leichter. Der Stein kündigt auch nicht.', mood: 'dry' }]
  },
  {
    id: 'winter', label: 'Den letzten Winter', sublabel: 'Ein weißer. Er ist kälter als die anderen.',
    says: [{ who: 'Ich', text: 'Nicht alle, die mit mir eingeschlafen sind, sind wieder aufgewacht. Der ist für die.', mood: 'chill' }]
  },
  {
    id: 'stein', label: 'Nichts. Es ist ein Stein.', sublabel: 'Der nächstbeste.',
    says: [{ who: 'Ich', text: 'Ein Stein ist ein Stein. Ich habe ihn trotzdem vorsichtig hingelegt.', mood: 'dry' }]
  }
];

/** Said once the fog is gone and there is one more of them than before. */
export const MANDLN_COMPLETE: readonly DialogueBeat[] = [
  { who: TOAD, text: 'Zwölf. Na also. Stimmt wieder.', mood: 'chill' },
  { who: 'Ich', text: 'Und der Kleine?', mood: 'dry' },
  { who: TOAD, text: 'Den zähle ich nicht mit. Der ist privat.', mood: 'dry' },
  { who: 'Stoney', text: 'Bruder. Daneben steht jetzt einer mit Schwanz.', mood: 'alert' },
  { who: 'Ich', text: 'Der war vorhin nicht da.', mood: 'dry' },
  { who: TOAD, text: 'Ups.', mood: 'smug' },
  { who: TOAD, text: 'Echt: Auf der Hohen Reisch, 2003 Meter, stehen rund hundert Steinmänner, seit mindestens fünfhundert Jahren. Warum, weiß keiner sicher. 1540 hat man in Sarnthein Barbara Pachler verbrannt. Unter der Folter hatte sie gestanden, sich hier oben mit Hexen getroffen zu haben.', mood: 'chill' },
  { who: 'Ich', text: 'Verbrannt haben sie keine Hexe. Verbrannt haben sie eine Frau.', mood: 'dry' },
  { who: TOAD, text: 'Erfunden: ich. Und hoffentlich der Rest.', mood: 'dry' }
];

/** What the keeper says afterwards, one per visit. */
export const TOAD_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: 'Ich', text: 'Wer hat sie aufgestellt?', mood: 'dry' },
    { who: TOAD, text: 'Die Hirten, sagt der Förster. Die Hexen, sagt der Pfarrer. Die Mandln sagen nichts. Denen glaube ich.', mood: 'chill' }
  ],
  [
    { who: TOAD, text: 'Im Sommer bauen die Touristen eigene dazu. Am Morgen sind sie wieder weg.', mood: 'smug' },
    { who: 'Ich', text: 'Du?', mood: 'dry' },
    { who: TOAD, text: 'Ich habe keine Daumen.', mood: 'smug' }
  ],
  [
    { who: TOAD, text: 'Zwölf.', mood: 'chill' },
    { who: 'Ich', text: 'Und die zwei Kleinen?', mood: 'dry' },
    { who: TOAD, text: 'Die schauen in dieselbe Richtung. Mehr will ich gar nicht wissen.', mood: 'dry' }
  ]
];
