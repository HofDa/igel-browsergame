/** „Abgetaucht“: the Karersee, five pieces of a rainbow, and a sorcerer who has to hear a no. Words, places and rules. */
import { mountainLake, type Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';

export const KARER_QUEST = 'sq_karersee_regenbogen';

// --- The lake ---

export const KARER_LAKE = mountainLake({ x: 10162, half: 172, top: 186, flat: 214, depth: 226, across: 2.4, down: 2.1 });
/** The deepest spot, where the pieces came from. */
export const DEEP = { x: 10162, y: 316 } as const;
export const LATEMAR = { x: 10162, y: 103, scale: 1.3 } as const;
export const MOON = { x: 10294, y: 44 } as const;
/** The deck for everybody with a phone; the railing runs along its upper edge and on past both ends. */
export const DECK = { left: 10074, right: 10250, top: 474, bottom: 508 } as const;
export const RAILING = { left: 10014, right: 10312, y: 474 } as const;

export const HARRY = { x: 10012, y: 548 } as const;
export const RANGER = { x: 10270, y: 526 } as const;
export const GUESTS: readonly Point[] = [{ x: 10100, y: 500 }, { x: 10140, y: 492 }, { x: 10184, y: 502 }, { x: 10224, y: 494 }];
/** Where they circle while nobody is worth a clip. */
export const DRONES: readonly Point[] = [{ x: 10092, y: 372 }, { x: 10236, y: 350 }];

/** The ground of the lake, as far as the wall of the Buschenschank: no other job begins here. */
export const atKarersee = (x: number): boolean => x > 9940 && x < 10378;

/** Nobody swims in the Karersee. */
export function karerShore(x: number, y: number): Point {
  if (!KARER_LAKE.inside(x, y, 4)) return { x, y };
  return KARER_LAKE.lakeness(x, y) < 0.3 ? { x: DEEP.x, y: 452 } : KARER_LAKE.toShoreline(x, y, 4);
}

// --- Drones ---

export const DRONE_NOTICES = 128;
export const DRONE_LOSES = 215;
export const DRONE_SPEED = 96;
/** So near to the ranger, and the flight is over. */
export const RANGER_REACH = 96;

/** Whether a drone comes along: it takes notice of what moves near it, and keeps it in focus a good deal further. */
export const droneFollows = (following: boolean, distance: number): boolean => distance < (following ? DRONE_LOSES : DRONE_NOTICES);

// --- The light ---

/** Where a piece can send the light: to another one, or to where it is of no use. */
export type Aim = number | 'mitte' | 'wald' | 'gaeste';
export interface Shard extends Point { /** Clockwise from the top, the way it turns. */ aims: readonly Aim[]; start: number }

const PLACES = { mitte: DEEP, wald: { x: 10090, y: 176 }, gaeste: { x: 10140, y: 486 } } as const;
const SPOTS: readonly (Point & { to: readonly Aim[]; first: Aim })[] = [
  { x: 10350, y: 300, to: ['wald', 'gaeste', 1, 2, 3], first: 'wald' }, // right, where the moon comes in
  { x: 10162, y: 459, to: ['wald', 2, 3], first: 3 }, // in front of the deck
  { x: 9975, y: 296, to: ['wald', 0, 3, 4], first: 0 }, // left
  { x: 10302, y: 414, to: ['wald', 'mitte', 1, 4], first: 'wald' }, // front, right
  { x: 10022, y: 414, to: ['wald', 'mitte', 'gaeste', 1, 2], first: 'gaeste' } // front, left
];
/** The light leaves a piece at this height above its foot. */
export const SHARD_TOP = 20;

export const aimPoint = (aim: Aim): Point => typeof aim === 'number' ? { x: SPOTS[aim]!.x, y: SPOTS[aim]!.y - SHARD_TOP } : PLACES[aim];

export const SHARDS: readonly Shard[] = SPOTS.map(s => {
  const turn = (a: Aim) => {
    const p = aimPoint(a);
    return (Math.atan2(p.y - (s.y - SHARD_TOP), p.x - s.x) + Math.PI * 2.5) % (Math.PI * 2);
  };
  const aims = [...s.to].sort((a, b) => turn(a) - turn(b));
  return { x: s.x, y: s.y, aims, start: aims.indexOf(s.first) };
});

/** So many of the seven colours are in the light after that many pieces. */
export const COLOURS_AFTER = [0, 1, 3, 4, 5, 7] as const;

/** Follows the moonlight: through which pieces it goes, and where it ends. `turns` says how each of them stands. */
export function followLight(turns: readonly number[]): { path: number[]; end: Aim; whole: boolean } {
  const path = [0];
  for (;;) {
    const at = path[path.length - 1]!, aim = SHARDS[at]!.aims[turns[at]!]!;
    if (typeof aim !== 'number' || path.includes(aim)) return { path, end: aim, whole: aim === 'mitte' && path.length === SHARDS.length };
    path.push(aim);
  }
}

// --- Words ---

const HARRY_NAME = 'Harry Rindini', RANGER_NAME = 'Sting', NYMPH = 'Nixole Kidman', DRONE = 'Drohne Johnson';

export const KARER_INTRO: readonly DialogueBeat[] = [
  { who: HARRY_NAME, text: 'Meine Damen und Herren! Sie sehen hier: keinen Wald.', mood: 'smug' },
  { who: 'Ich', text: 'Da war einmal einer.', mood: 'dry' },
  { who: HARRY_NAME, text: 'Danke, danke. Umgelegt hat ihn ein Sturm, aufgegessen hat ihn mein Cousin, der Buchdrucker. Ich nehm nur den Applaus. Harry Rindini, Borkenkäfer. Entfesselungskünstler: Ich befreie Bäume von ihrer Rinde.', mood: 'smug' },
  { who: 'Stoney', text: 'Bist du nicht auch der Hexenmeister von Masaré, Bruder? Der aus der Sage, mit der Nixe?', mood: 'chill' },
  { who: HARRY_NAME, text: '… Das war davor. Ich hab ihr einen Regenbogen gezaubert. Vom Rosengarten bis zum Latemar. Eine Hexe hat mir geraten, mich dazu als Juwelenhändler zu verkleiden.', mood: 'chill' },
  { who: 'Ich', text: 'Und?', mood: 'dry' },
  { who: HARRY_NAME, text: 'Das mit dem Regenbogen hab ich geschafft.', mood: 'dry' },
  { who: HARRY_NAME, text: 'Sie hat mich gesehen und ist abgetaucht. Da hab ich ihn abgerissen und ihr nachgeworfen. Seither schillert der See, und alle finden es schön. Ich find es peinlich.', mood: 'dry' },
  { who: 'Ich', text: 'Was hat sie denn gesagt?', mood: 'dry' },
  { who: HARRY_NAME, text: 'Nichts. Sie ist zweiundzwanzig Meter tief gesprungen. Das kann man so oder so auslegen.', mood: 'chill' },
  { who: 'Stoney', text: 'Kann man nicht, Bruder.', mood: 'dry' },
  { who: HARRY_NAME, text: 'Ich will mich ja nur entschuldigen! Fünf Scherben hat der See wieder hergegeben. Wenn der Mond durch alle fünf scheint, steht der Regenbogen, und dann schaut sie vielleicht heraus. Aber da vorne passt ein Ranger auf, und solang die Drohnen fliegen, kommt sie sowieso nicht.', mood: 'alert' }
];

export const RANGER_TALK: readonly DialogueBeat[] = [
  { who: RANGER_NAME, text: 'Halt. Hinter dem Geländer beginnt das Naturdenkmal. Da darf niemand hin.', mood: 'alert' },
  { who: 'Ich', text: 'Niemand?', mood: 'dry' },
  { who: RANGER_NAME, text: 'Ausgenommen heimische Wildtiere.', mood: 'dry' },
  { who: 'Ich', text: 'Ich bin ein Igel.', mood: 'dry' },
  { who: RANGER_NAME, text: 'Das sagt hier jeder. Hinter dir stehen ein Einhorn und eine Eiskönigin.', mood: 'alert' },
  { who: 'Stoney', text: 'Zieh an einem Stachel, Bruder.', mood: 'smug' },
  { who: RANGER_NAME, text: '… Passt. Dann helft mir. Da draußen fliegen zwei Drohnen. Drohnen sind verboten.', mood: 'dry' },
  { who: 'Ich', text: 'Das sind Bienenmännchen.', mood: 'dry' },
  { who: RANGER_NAME, text: 'Drohnen.', mood: 'dry' },
  { who: RANGER_NAME, text: 'Vor einer Hornisse fliegen sie weg. Einem Igel fliegen sie nach, der bringt Klicks. Geh nah ans Wasser, dann haben sie dich im Bild. Und dann langsam zu mir.', mood: 'chill' }
];

export const DRONE_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: RANGER_NAME, text: 'Ausweis.', mood: 'dry' },
    { who: DRONE, text: 'Ich bin eine Biene!', mood: 'alert' },
    { who: RANGER_NAME, text: 'Männlich?', mood: 'dry' },
    { who: DRONE, text: 'Ja.', mood: 'chill' },
    { who: RANGER_NAME, text: 'Also Drohne.', mood: 'dry' },
    { who: DRONE, text: 'Daheim haben sie uns im August hinausgeworfen. Alle Männer auf einmal, jedes Jahr dasselbe. Da hab ich gedacht, mach ich halt was mit Medien.', mood: 'dry' },
    { who: RANGER_NAME, text: '… Beim Parkplatz steht ein Insektenhotel. Sag, der Ranger schickt dich. Und lösch das.', mood: 'chill' }
  ],
  [
    { who: 'Zweite Drohne', text: 'Ich hab nur den Himmel gefilmt!', mood: 'alert' },
    { who: RANGER_NAME, text: 'Den ganzen?', mood: 'dry' },
    { who: 'Zweite Drohne', text: 'Nur den oberen Teil.', mood: 'chill' },
    { who: 'Stoney', text: 'Und was ist, wenn so eine abstürzt?', mood: 'chill' },
    { who: RANGER_NAME, text: 'Dann kommen Taucher. Für ein Spielzeug. Ich schreib es jedes Mal auf.', mood: 'dry' },
    { who: RANGER_NAME, text: 'Der Himmel ist sauber. Ihr könnt ans Ufer. Aber kein Selfie.', mood: 'chill' },
    { who: HARRY_NAME, text: 'Applaus, bitte! Fünf Scherben, einmal rund ums Ufer. Das Licht macht der Mond, drehen müsst ihr. Durch alle fünf, und zum Schluss in die Mitte, dort ist er am tiefsten.', mood: 'smug' }
  ]
];

export const DRONE_SEES: readonly string[] = ['„Uh! Wildlife!“', '„Ein Igel! Nicht wegrennen!“'];
export const DRONE_LOST: readonly string[] = ['„Fokus verloren.“', '„Zu schnell. Schneid ich raus.“'];

/** Where the light should not go. */
export const DAZZLED: readonly string[] = ['„Blitz aus!“', '„Das ist mein Licht! Ich war zuerst da!“', '„Ist das schon das Alpenglühen?“'];
export const IN_THE_WOODS = 'Trifft eine Fichte. Es ist ihr egal.';
export const IN_CIRCLES = 'Das Licht läuft im Kreis.';
export const TOO_PALE = 'Zu blass. Es fehlen noch Scherben.';
export const LIGHT_HINT = '„Durch alle fünf, Bruder. Und erst am Schluss in die Mitte.“';

export const NYMPH_TALK: readonly DialogueBeat[] = [
  { who: NYMPH, text: 'Wer hat das Licht angemacht?', mood: 'dry' },
  { who: HARRY_NAME, text: 'Guten Abend. Ich bin’s. Der Harry.', mood: 'alert' },
  { who: NYMPH, text: 'Ich weiß. Du hast schon wieder vergessen, dich zu verkleiden.', mood: 'dry' },
  { who: HARRY_NAME, text: '…', mood: 'alert' },
  { who: 'Ich', text: 'Sie sind die Nixe?', mood: 'dry' },
  { who: NYMPH, text: 'Ich bin ein Bergmolch. Aber das hat damals keinen interessiert.', mood: 'dry' },
  { who: HARRY_NAME, text: 'Ich möcht mich entschuldigen. Wegen dem Regenbogen.', mood: 'chill' },
  { who: NYMPH, text: 'Der Regenbogen war schön. Ich wollt trotzdem nicht. Entschuldigen kannst du dich fürs Nachwerfen.', mood: 'dry' },
  { who: HARRY_NAME, text: 'Du hättest ja etwas sagen können!', mood: 'alert' },
  { who: NYMPH, text: 'Ich bin vor dir in einen See gesprungen, Harry. Zweiundzwanzig Meter. Was genau war daran unklar?', mood: 'dry' },
  { who: HARRY_NAME, text: '… Nichts. Entschuldigung.', mood: 'chill' },
  { who: NYMPH, text: 'Angenommen. Das Licht kannst du anlassen. Und den Wald da drüben lässt du stehen.', mood: 'chill' },
  { who: HARRY_NAME, text: 'Den ganzen?', mood: 'alert' },
  { who: NYMPH, text: 'Harry.', mood: 'dry' },
  { who: HARRY_NAME, text: 'Den ganzen.', mood: 'chill' }
];

export const KARER_COMPLETE: readonly DialogueBeat[] = [
  { who: RANGER_NAME, text: 'Da steht ein Regenbogen.', mood: 'alert' },
  { who: 'Ich', text: 'Ja.', mood: 'dry' },
  { who: RANGER_NAME, text: 'Mitten in der Nacht. Hat der eine Genehmigung?', mood: 'alert' },
  { who: 'Stoney', text: 'Der ist von hier, Bruder. Heimische Art.', mood: 'smug' },
  { who: RANGER_NAME, text: '… Dann passt’s.', mood: 'dry' },
  { who: 'Stoney', text: 'Echt: Laut Sage wollte der Hexenmeister von Masaré die Nixe mit einem Regenbogen anlocken, hat die Verkleidung vergessen und ihn aus Wut in den See geworfen. Seit Mai 2026 gibt es einen Ranger. Über hundert Drohnenpiloten hat er im ersten Sommer schon angesprochen, und für abgestürzte Drohnen mussten Taucher kommen.', mood: 'chill' },
  { who: 'Stoney', text: 'Erfunden: die Entschuldigung. Auf die wartet sie noch.', mood: 'dry' }
];

type Chats = readonly (readonly DialogueBeat[])[];

export const RANGER_CHATS: Chats = [
  [
    { who: RANGER_NAME, text: 'Sting. Ranger. Der erste, den der See je gehabt hat.', mood: 'dry' },
    { who: 'Ich', text: 'Und vorher?', mood: 'dry' },
    { who: RANGER_NAME, text: 'Bei der Polizei.', mood: 'dry' },
    { who: 'Stoney', text: 'Und warum bist du da weg, Bruder?', mood: 'chill' },
    { who: RANGER_NAME, text: 'Immer nur dieselben drei Leute.', mood: 'dry' }
  ],
  [
    { who: RANGER_NAME, text: 'Über hundert hab ich diesen Sommer schon erwischt.', mood: 'dry' },
    { who: 'Ich', text: 'Und was macht eine Hornisse mit hundert Drohnen?', mood: 'alert' },
    { who: RANGER_NAME, text: 'Reden.', mood: 'dry' },
    { who: RANGER_NAME, text: 'Seit ich im öffentlichen Dienst bin.', mood: 'dry' }
  ]
];

export const RANGER_LATER: Chats = [
  [
    { who: RANGER_NAME, text: 'Der Regenbogen steht jetzt jede Nacht da. Ich hab ihn ins Protokoll geschrieben. Unter „Sonstiges“.', mood: 'dry' }
  ],
  [
    { who: RANGER_NAME, text: 'Heute wollt einer übers Geländer.', mood: 'dry' },
    { who: 'Ich', text: 'Und?', mood: 'dry' },
    { who: RANGER_NAME, text: 'Ich hab ihm zugeschaut. Jeden Schritt.', mood: 'dry' },
    { who: 'Stoney', text: 'Nur geschaut?', mood: 'chill' },
    { who: RANGER_NAME, text: 'Jeden Atemzug. Dann ist er heimgegangen.', mood: 'dry' }
  ]
];

export const HARRY_LATER: Chats = [
  [
    { who: HARRY_NAME, text: 'Sie hat „Harry“ gesagt.', mood: 'chill' },
    { who: 'Ich', text: 'Harry.', mood: 'dry' },
    { who: HARRY_NAME, text: 'Ja, ja. Genau so. Passt schon.', mood: 'chill' }
  ],
  [
    { who: HARRY_NAME, text: 'Ich mach jetzt nur noch kleine Tricks. Einen Ast. Höchstens zwei.', mood: 'smug' },
    { who: 'Stoney', text: 'Und die Säge-Nummer?', mood: 'smug' },
    { who: HARRY_NAME, text: 'Die macht das Forstamt.', mood: 'dry' }
  ],
  [
    { who: HARRY_NAME, text: 'Ich hab auch einmal eine Nummer gehabt, bei der ich im Wasser verschwinde.', mood: 'smug' },
    { who: 'Ich', text: 'Und?', mood: 'dry' },
    { who: HARRY_NAME, text: 'Sie ist besser darin.', mood: 'dry' }
  ]
];

export const NYMPH_LATER: Chats = [
  [
    { who: NYMPH, text: 'Ihr schon wieder.', mood: 'dry' },
    { who: 'Ich', text: 'Wir schauen nur.', mood: 'dry' },
    { who: NYMPH, text: 'Schauen ist in Ordnung. Dafür liegt er ja da.', mood: 'chill' }
  ],
  [
    { who: 'Stoney', text: 'Was liegt denn so da unten?', mood: 'chill' },
    { who: NYMPH, text: 'Vierzehn Drohnen, neun Sonnenbrillen, ein Ehering.', mood: 'dry' },
    { who: 'Ich', text: 'Den Ring hat einer verloren?', mood: 'dry' },
    { who: NYMPH, text: 'Nein. Der ist mit Schwung gekommen.', mood: 'smug' }
  ]
];

export const GUEST_TALKS: Chats = [
  [
    { who: 'Einhorn', text: 'Wir sind um sechs gekommen, wegen der Ruhe.', mood: 'chill' },
    { who: 'Eiskönigin', text: 'Um sechs waren schon drei Einhörner da.', mood: 'dry' }
  ],
  [
    { who: 'Eiskönigin', text: 'Früher hat man bis ans Wasser dürfen.', mood: 'dry' },
    { who: 'Ich', text: 'Und warum nicht mehr?', mood: 'dry' },
    { who: 'Einhorn', text: 'Weil dann alle bis ans Wasser sind.', mood: 'chill' }
  ],
  [
    { who: 'Einhorn', text: 'Ist die Farbe echt?', mood: 'chill' },
    { who: 'Eiskönigin', text: 'Der Filter ist echt.', mood: 'smug' }
  ]
];
