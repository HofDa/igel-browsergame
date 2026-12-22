/** „Vier Minuten“: coaches, one photo and three sheep before the little church at Ranui in Villnöss. Words, places and rules. */
import type { DialogueBeat } from './QuestSystem';

export const VILLNOESS_QUEST = 'sq_villnoess_bus';
export const VILLNOESS_CABLE = 'cb_side_villnoess';

export const RANUI = { x: 11178, y: 290 } as const;
export const GEISLER = { x: 11166, y: 98, scale: 1.3 } as const;
/** The coach comes past the Seceda, stops west of the church and leaves behind the Buschenschank. */
export const BUS = { from: 11800, stop: 11010, to: 10800, y: 334 } as const;
export const DOOR = { x: 10974, y: 346 } as const;
export const BUS_REAR = { x: 11092, y: 344 } as const;
export const BUS_FRONT = { x: 10912, y: 350 } as const;
/** Everybody takes the same picture from the same line. */
export const PHOTO_LINE: readonly { x: number; y: number }[] = Array.from({ length: 8 }, (_, i) => ({ x: 11108 + i * 20, y: 358 + (i % 2) * 13 }));
export const GUIDE = { x: 11270, y: 390 } as const;
export const FLAG = { x: 11302, y: 384 } as const;
export const ELTON = { x: 11140, y: 436 } as const;
export const MAEHDONNA = { x: 11034, y: 412 } as const;
export const GACKIE = { x: 11206, y: 424 } as const;

/** The church is solid: whoever walks into it slides along the nearest wall. */
export function outsideChurch(x: number, y: number): { x: number; y: number } {
  const w = 46, top = RANUI.y - 44, bottom = RANUI.y + 3;
  if (Math.abs(x - RANUI.x) >= w || y <= top || y >= bottom) return { x, y };
  const side = w - Math.abs(x - RANUI.x), up = y - top, down = bottom - y;
  if (side <= up && side <= down) return { x: RANUI.x + (x < RANUI.x ? -w : w), y };
  return { x, y: up < down ? top : bottom };
}

/** Real seconds the coach waits; on its clock these are the four minutes. */
export const STOP_SECONDS = 28;
export const TASKS = ['schaf', 'kabel', 'faehnchen'] as const;
export type Task = (typeof TASKS)[number];

/** What the departure clock shows: 4:00 down to 0:00. */
export function departure(leftSec: number): string {
  const s = Math.max(0, Math.ceil((leftSec / STOP_SECONDS) * 240));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The guide looks at his flag for a moment, then shouts at the group again. */
export const guideWatches = (clock: number): boolean => clock % 5 < 1.6;

const JACK = 'Käpt’n Jack Spatz', ELTON_SCHUR = 'Elton Schur', SEAT = 'Fahrgast 23', GACKIE_KENNEDY = 'Gackie Kennedy';

export const VILLNOESS_INTRO: readonly DialogueBeat[] = [
  { who: ELTON_SCHUR, text: 'Vier Minuten.', mood: 'dry' },
  { who: 'Ich', text: 'Was?', mood: 'dry' },
  { who: ELTON_SCHUR, text: 'So lange bleiben sie. Aussteigen, knipsen, einsteigen. Den ganzen Tag. Die Kirche steht seit 1744. Fotografiert wird sie ständig. Angeschaut hat sie heuer noch keiner.', mood: 'dry' },
  { who: 'Stoney', text: 'Vier Minuten, Bruder. So lange brauche ich für ein Zündkabel. Mit Vorspeise.', mood: 'smug' },
  { who: ELTON_SCHUR, text: 'Macht, dass einmal einer fünf bleibt.', mood: 'chill' },
  { who: 'Stoney', text: 'Kabel. Fähnchen vom Reiseleiter. Und eine von euch vor den Bus.', mood: 'chill' },
  { who: ELTON_SCHUR, text: 'Mähdonna. Die geht keinem aus dem Weg. Aber schick sie früh los. Sie geht in ihrem Tempo.', mood: 'smug' }
];

/** The group on the photo line, one chat per visit. */
export const GROUP_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: SEAT, text: 'Wie lange haben wir noch?', mood: 'alert' },
    { who: 'Fahrgast 14', text: 'Zwei Minuten.', mood: 'dry' },
    { who: SEAT, text: 'Dann schaue ich mir die Fotos an.', mood: 'chill' }
  ],
  [
    { who: 'Fahrgast 14', text: 'Wie heißt der Berg?', mood: 'chill' },
    { who: 'Ich', text: 'Geisler.', mood: 'dry' },
    { who: 'Fahrgast 14', text: 'Und wo ist der Eingang?', mood: 'alert' }
  ],
  [
    { who: 'Fahrgast 14', text: 'Ist das hier Hallstatt?', mood: 'alert' },
    { who: 'Ich', text: 'Nein.', mood: 'dry' },
    { who: 'Fahrgast 14', text: 'Macht nichts. Ich hab’s schon so gepostet.', mood: 'smug' }
  ]
];

export const SHEEP_SENT = 'Mähdonna: „Ich gehe ja schon. Das hier ist gehen.“';
export const CABLE_ORDER = '„Zündkabel am Heck. Das ist kein Auftrag, Bruder, das ist ein Hobby.“';
export const CABLE_OUT = '„Ausgesteckt. Nicht einmal angebissen. Ich werde alt.“';
export const FLAG_SEEN = 'Käpt’n Jack Spatz: „Pfoten weg! Eigentum der ImmoMaus!“';
export const FLAG_TAKEN = '„Hab es, Bruder. Jetzt ist er nur noch ein Spatz.“';
export const BUS_GONE = '„Weg sind sie. Der nächste kommt gleich, Bruder. Der nächste kommt immer.“';

export const BUS_STUCK: readonly DialogueBeat[] = [
  { who: JACK, text: 'Einsteigen! Hopp, hopp! Um achtzehn Uhr ist Venedig!', mood: 'alert' },
  { who: 'Der Bus', text: 'Klick. Klick. … Klick.' },
  { who: JACK, text: 'Und wo ist mein Fähnchen? Ohne Fähnchen wissen die nicht, wem sie nachlaufen sollen!', mood: 'alert' },
  { who: SEAT, text: 'Vor dem Bus steht ein Schaf.', mood: 'chill' },
  { who: 'Mähdonna', text: 'Ich grase.', mood: 'smug' },
  { who: JACK, text: 'Da wächst doch gar nichts!', mood: 'alert' },
  { who: 'Mähdonna', text: 'Eben. Das dauert.', mood: 'smug' },
  { who: SEAT, text: 'Und was machen wir jetzt?', mood: 'alert' },
  { who: ELTON_SCHUR, text: 'Schauen.', mood: 'dry' },
  { who: SEAT, text: 'Haben wir schon.', mood: 'dry' },
  { who: ELTON_SCHUR, text: 'Ihr habt geknipst.', mood: 'dry' }
];

/** After a while in which nobody said anything. */
export const EVERYBODY_LOOKED: readonly DialogueBeat[] = [
  { who: 'Stoney', text: 'Bruder. Keiner knipst.', mood: 'chill' },
  { who: 'Ich', text: 'Psst.', mood: 'dry' },
  { who: SEAT, text: 'Das ist ja echt.', mood: 'chill' },
  { who: ELTON_SCHUR, text: 'Schon länger.', mood: 'dry' },
  { who: SEAT, text: 'Grüß Gott übrigens.', mood: 'chill' },
  { who: ELTON_SCHUR, text: '… So viele Busse. Und das ist die Erste.', mood: 'chill' },
  { who: 'Stoney', text: 'Das Kabel ist nur ausgesteckt, Käpt’n. Ich bin ja kein Unmensch. Ich bin ein Marder.', mood: 'smug' }
];

export const VILLNOESS_COMPLETE: readonly DialogueBeat[] = [
  { who: JACK, text: 'Einsteigen! … Bitte.', mood: 'dry' },
  { who: SEAT, text: 'Fahrt nur. Ich nehme den nächsten.', mood: 'chill' },
  { who: ELTON_SCHUR, text: 'Echt: Nach Villnöss kommen Reisebusse, deren Gäste nur für ein paar Fotos aussteigen. Eine Agentur in Verona verkauft das Tal als Nachmittag, am Vormittag gibt es Romeo und Julia. Seit Mai 2026 stehen Schranken. Und uns Brillenschafe hätte man einmal fast aussterben lassen.', mood: 'dry' },
  { who: ELTON_SCHUR, text: 'Erfunden: dass ein Schaf reicht, um einen Bus aufzuhalten. Man braucht mindestens zwei.', mood: 'smug' }
];

export const GACKIE_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: GACKIE_KENNEDY, text: 'Gackie Kennedy. Früher Fahrgast 23.', mood: 'smug' },
    { who: 'Ich', text: 'Und der Bus?', mood: 'dry' },
    { who: GACKIE_KENNEDY, text: 'Kommt alle paar Minuten. Ich winke.', mood: 'chill' }
  ],
  [
    { who: GACKIE_KENNEDY, text: 'Gestern ist der Schatten vom Turm über die ganze Wiese gewandert. Ich habe es gesehen.', mood: 'chill' },
    { who: 'Ich', text: 'Und dann?', mood: 'dry' },
    { who: GACKIE_KENNEDY, text: 'Nichts dann. Das war der ganze Nachmittag.', mood: 'smug' }
  ]
];
