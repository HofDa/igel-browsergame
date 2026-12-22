/** „Zehn Uhr ist Check-out“: five summits that tell the time, a rooster who may crow once, and guests who stick to the house rules. Words, places and rules. */
import type { Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';

export const UHR_QUEST = 'sq_sonnenuhr_sexten';

/** The panorama behind the fence; its summits stand where tools/art/make_sonnenuhr.py put them. */
export const PANORAMA = { left: 16431, foot: 161 } as const;
export const HOURS = [9, 10, 11, 12, 1] as const;
export type Hour = (typeof HOURS)[number];
export const SUMMITS: readonly { hour: Hour; name: string; x: number; /** Where the moon sits on it. */ tip: number }[] = [
  { hour: 9, name: 'NEUNER', x: 16472, tip: 88 }, { hour: 10, name: 'ZEHNER', x: 16536, tip: 77 }, { hour: 11, name: 'ELFER', x: 16600, tip: 67 },
  { hour: 12, name: 'ZWÖLFER', x: 16664, tip: 57 }, { hour: 1, name: 'EINSER', x: 16728, tip: 80 }
];

export const SOLO = { x: 16600, y: 306 } as const;
export const BOARD = { x: 16494, y: 318 } as const;
export const BUFFET = { x: 16704, y: 334 } as const;
export const TENTS: readonly Point[] = [{ x: 16482, y: 428 }, { x: 16600, y: 446 }, { x: 16718, y: 428 }];
/** Two in the first, two in the second, and one who pays the single supplement. */
export const GUEST_TENT = [0, 0, 1, 1, 2] as const;
/** How far down the meadow the mountains still say what time it is. */
const LOWEST = 266;
const REACH = 23;

const inSight = (x: number, y: number) => x > 16424 && y < LOWEST;

/** The hour under whose summit somebody stands. */
export function hourAt(x: number, y: number): Hour | null {
  return inSight(x, y) ? SUMMITS.find(s => Math.abs(s.x - x) <= REACH)?.hour ?? null : null;
}

export const HOUR_NAMES: Record<Hour, string> = { 9: 'Neun Uhr', 10: 'Zehn Uhr', 11: 'Elf Uhr', 12: 'Zwölf Uhr', 1: 'Ein Uhr' };

/** What time it is where somebody stands. */
export function timeAt(x: number, y: number): string | null {
  if (!inSight(x, y)) return null;
  const hour = hourAt(x, y);
  if (hour) return HOUR_NAMES[hour];
  if (x < SUMMITS[0]!.x) return 'noch zu früh';
  return ['halb zehn', 'halb elf', 'halb zwölf', 'halb eins'][SUMMITS.findIndex(s => s.x > x) - 1] ?? 'fast April';
}

/** Where the moon stands for somebody at x: it goes along, and it is highest over the Zwölfer. */
export function moonOver(x: number): Point {
  const to = Math.max(SUMMITS[0]!.x - 20, Math.min(SUMMITS[4]!.x + 20, x)), i = Math.max(0, Math.min(3, SUMMITS.filter(s => s.x <= to).length - 1));
  const a = SUMMITS[i]!, b = SUMMITS[i + 1]!, t = Math.max(0, Math.min(1, (to - a.x) / (b.x - a.x)));
  return { x: to, y: a.tip + (b.tip - a.tip) * t - 9 };
}

export type Outcome = 'eat' | 'refuse' | 'drink' | 'nap' | 'pay' | 'leave';

/** What the guests do when the rooster calls an hour, and whether they have had their breakfast afterwards. */
export function crow(hour: Hour, fed: boolean): { outcome: Outcome; fed: boolean } {
  if (hour === 9) return { outcome: 'eat', fed: true };
  if (hour === 10) return { outcome: fed ? 'leave' : 'refuse', fed };
  // A glass before noon makes hungry again.
  if (hour === 11) return { outcome: 'drink', fed: false };
  return { outcome: hour === 12 ? 'nap' : 'pay', fed };
}

/** The tents are solid: whoever walks into one slides along its nearest side. */
export function aroundTents(x: number, y: number): Point {
  for (const t of TENTS) {
    const x0 = t.x - 42, x1 = t.x + 42, y0 = t.y - 26, y1 = t.y + 3;
    if (x <= x0 || x >= x1 || y <= y0 || y >= y1) continue;
    const ways: readonly (readonly [number, Point])[] = [[x - x0, { x: x0, y }], [x1 - x, { x: x1, y }], [y - y0, { x, y: y0 }], [y1 - y, { x, y: y1 }]];
    return ways.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  }
  return { x, y };
}

const HAHN = 'Hahn Solo', EINS = 'Zelt eins', ZWEI = 'Zelt zwei', DREI = 'Zelt drei', TAFEL = 'Hausordnung';

export const UHR_INTRO: readonly DialogueBeat[] = [
  { who: HAHN, text: 'Wie spät ist es?', mood: 'alert' },
  { who: 'Ich', text: 'Nacht.', mood: 'dry' },
  { who: HAHN, text: 'Genauer. Seit auf meiner Wiese Zelte mit Fußbodenheizung stehen, darf ich nur noch zur vollen Stunde krähen. Einmal. Es gab eine Bewertung: „Hahn kräht. Zwei Sterne.“', mood: 'dry' },
  { who: 'Stoney', text: 'Dann schau halt, wie spät es ist.', mood: 'chill' },
  { who: HAHN, text: 'Ich bin ein Huhn. Im Dunkeln sehe ich nichts. Ihr könntet auch zwei Wildschweine sein.', mood: 'dry' },
  { who: 'Stoney', text: 'Eines davon ein sehr gut aussehendes.', mood: 'smug' },
  { who: HAHN, text: 'Hinter mir stehen fünf Berge: Neuner, Zehner, Elfer, Zwölfer, Einser. Das ist die Uhr. Was oben am Himmel hängt, hängt über der Stunde.', mood: 'chill' },
  { who: 'Ich', text: 'Und wenn ich ein Stück nach rechts gehe?', mood: 'dry' },
  { who: HAHN, text: 'Dann ist es später.', mood: 'chill' },
  { who: 'Ich', text: 'Wie weit muss ich gehen, bis April ist?', mood: 'alert' },
  { who: HAHN, text: 'Das hat noch keiner gefragt. Stell dich unter die richtige Stunde und ruf. Ich krähe. Und die da reisen ab.', mood: 'smug' },
  { who: 'Stoney', text: 'Und welche ist die richtige?', mood: 'chill' },
  { who: HAHN, text: 'Steht auf der Tafel. Lesen kann ich auch nicht. Ich bin ein Huhn.', mood: 'dry' }
];

export const BOARD_TALK: readonly DialogueBeat[] = [
  { who: TAFEL, text: '9 Uhr: Frühstück, inklusive. 10 Uhr: Check-out. 11 Uhr: Frühschoppen. 12 Uhr: Mittagsruhe. 1 Uhr: Late Check-out, 45 Euro.' },
  { who: TAFEL, text: 'Der Hahn ist Teil des Erlebnisses. Bitte nicht füttern, bitte nicht bewerten. Ihre ImmoMaus.' },
  { who: 'Stoney', text: 'Von der Nacht steht da nichts, Bruder. Die ist nicht im Preis.', mood: 'smug' }
];

/** The first time they hear an hour. After that they only grumble. */
export const REACTIONS: Record<Exclude<Outcome, 'leave'>, readonly DialogueBeat[]> = {
  eat: [
    { who: EINS, text: 'Neun Uhr! Frühstück!', mood: 'alert' },
    { who: ZWEI, text: 'Es ist stockdunkel.', mood: 'dry' },
    { who: EINS, text: 'Es ist inklusive.', mood: 'chill' },
    { who: DREI, text: 'Ich nehme noch drei Semmeln mit. In der Serviette. Für unterwegs.', mood: 'smug' },
    { who: ZWEI, text: 'Fahren wir denn schon?', mood: 'alert' },
    { who: DREI, text: 'Um neun? Nein.', mood: 'smug' }
  ],
  refuse: [
    { who: EINS, text: 'Zehn Uhr. Das wäre Check-out.', mood: 'alert' },
    { who: ZWEI, text: 'Und das Frühstück?', mood: 'alert' },
    { who: EINS, text: 'Inklusive.', mood: 'chill' },
    { who: ZWEI, text: 'Wir hatten noch keines.', mood: 'alert' },
    { who: EINS, text: 'Dann ist es noch nicht zehn.', mood: 'smug' },
    { who: 'Stoney', text: 'Die gehen nicht, Bruder. Nicht ohne die Semmeln, die sie schon bezahlt haben.', mood: 'dry' }
  ],
  drink: [
    { who: DREI, text: 'Elf Uhr! Frühschoppen!', mood: 'alert' },
    { who: ZWEI, text: 'Ist das nicht zu früh?', mood: 'chill' },
    { who: DREI, text: 'Heißt ja so.', mood: 'smug' },
    { who: EINS, text: 'Ich könnte danach gleich noch einmal frühstücken.', mood: 'chill' },
    { who: 'Stoney', text: 'Falsche Richtung, Bruder. Die werden gerade gemütlich.', mood: 'dry' }
  ],
  nap: [
    { who: DREI, text: 'Zwölf Uhr. Mittagsruhe!', mood: 'alert' },
    { who: ZWEI, text: 'Ich habe bis gerade eben geschlafen.', mood: 'dry' },
    { who: DREI, text: 'Das war privat.', mood: 'smug' }
  ],
  pay: [
    { who: EINS, text: 'Ein Uhr. Late Check-out.', mood: 'alert' },
    { who: ZWEI, text: 'Fünfundvierzig Euro. Für wie lange?', mood: 'alert' },
    { who: EINS, text: 'Steht nicht da.', mood: 'chill' },
    { who: ZWEI, text: 'Dann zahlen wir und bleiben.', mood: 'smug' },
    { who: 'Stoney', text: 'Fünfundvierzig Euro fürs Liegenbleiben. Bruder, wir sind seit Jahren im falschen Geschäft.', mood: 'dry' }
  ]
};

export const GRUMBLES: Record<Exclude<Outcome, 'leave'>, readonly string[]> = {
  eat: ['„Schon wieder Frühstück?“', '„Inklusive ist inklusive.“'],
  refuse: ['„Erst das Frühstück!“', '„Das ist bezahlt!“'],
  drink: ['„Noch ein Schoppen?“', '„Jetzt hätte ich wieder Hunger.“'],
  nap: ['„Psst!“', '„Mittagsruhe!“'],
  pay: ['„Noch einmal fünfundvierzig.“', '„Schreiben Sie es aufs Zelt.“']
};

export const CHECK_OUT: readonly DialogueBeat[] = [
  { who: EINS, text: 'Zehn Uhr. Check-out.', mood: 'alert' },
  { who: ZWEI, text: 'Ich habe den Berg noch gar nicht gesehen.', mood: 'chill' },
  { who: EINS, text: 'Check-out ist Check-out.', mood: 'dry' },
  { who: DREI, text: 'Kam mir kurz vor, der Urlaub.', mood: 'dry' },
  { who: ZWEI, text: 'Ich schreibe vier Sterne. Frühstück gut. Tag hat gefehlt.', mood: 'smug' }
];

export const UHR_COMPLETE: readonly DialogueBeat[] = [
  { who: HAHN, text: 'Sind sie weg?', mood: 'alert' },
  { who: 'Ich', text: 'Alle.', mood: 'dry' },
  { who: 'Stoney', text: 'Bis auf zwei Ladekabel. Um die kümmere ich mich persönlich.', mood: 'smug' },
  { who: HAHN, text: 'Und wie spät ist es wirklich?', mood: 'chill' },
  { who: 'Ich', text: 'Halb drei.', mood: 'dry' },
  { who: HAHN, text: 'Dann krähe ich jetzt. Einfach so. Ohne Grund.', mood: 'smug' },
  { who: HAHN, text: 'Echt: Die Sextner Sonnenuhr. Neuner, Zehner, Elfer, Zwölfer und Einser heißen so, weil die Sonne von Sexten aus zu Mittag über dem Zwölfer steht, am genauesten um die Wintersonnenwende. Und unsereins kräht nicht, weil es hell wird. Wir haben eine innere Uhr. In einem Versuch in Japan behielten Hähne auch bei ständigem Dämmerlicht ihren Rhythmus: von Morgen zu Morgen knapp 24 Stunden.', mood: 'dry' },
  { who: 'Stoney', text: 'Erfunden: dass der Mond das genauso macht. Bei Vollmond steht er um Mitternacht über dem Zwölfer. Und dass Gäste zum Check-out freiwillig aufstehen.', mood: 'smug' }
];

export const SOLO_LATER: readonly (readonly DialogueBeat[])[] = [
  [
    { who: HAHN, text: 'Kikeriki.', mood: 'chill' },
    { who: 'Ich', text: 'Es ist mitten in der Nacht.', mood: 'dry' },
    { who: HAHN, text: 'Eben. Es hat mich keiner gebeten.', mood: 'smug' }
  ],
  [
    { who: HAHN, text: 'Die ImmoMaus hat geschrieben. Sie vermietet jetzt den Pfosten.', mood: 'dry' },
    { who: 'Stoney', text: 'An wen?', mood: 'chill' },
    { who: HAHN, text: 'An mich.', mood: 'dry' }
  ],
  [
    { who: 'Ich', text: 'Warum eigentlich Solo?', mood: 'dry' },
    { who: HAHN, text: 'Die Hennen sind jetzt beim Frühstücksbuffet. Fest angestellt. Ich bin selbstständig.', mood: 'dry' }
  ]
];

export const SOLO_WAITS = '„Er kräht, wenn du unter einem Berg stehst und rufst. Welche Stunde, steht auf der Tafel, Bruder.“';
export const SOLO_FED = '„Gefrühstückt haben sie, Bruder. Was kommt auf der Tafel danach?“';
/** After a few hours that did not help. */
export const READ_IT = '„Lies die Tafel von oben nach unten, Bruder. Erst essen, dann gehen. Machen wir auch so.“';
