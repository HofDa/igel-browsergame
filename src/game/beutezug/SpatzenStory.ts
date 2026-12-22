/** „Es geht hurtig durch Fleiß“: the sparrows of Kastelruth, who are sparrows. Five wires, five notes, eight pretzels. Words, places and rules. */
import type { Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';

export const SPATZEN_QUEST = 'sq_spatzen_kastelruth';

export const SQUARE = { x: 10660, y: 1162 } as const;
export const TOWER = { x: 10504, y: 1098 } as const;
export const CHURCH = { x: 10402, y: 1106 } as const;
export const DRUM = { x: 10556, y: 1136 } as const;
export const SHEET = { x: 10679, y: 1188 } as const;
/** On a phone held upright the buttons lie over the square: there it hangs above the wires. */
export const SHEET_ABOVE = { x: 10679, y: 1000 } as const;
export const MASTS = [10584, 10774] as const;
export const MAST_FOOT = 1095;
/** Where the five of them sit, seen from below. */
export const SEATS = [10615, 10647, 10679, 10711, 10743] as const;
export const TABLES: readonly Point[] = [{ x: 10618, y: 1216 }, { x: 10742, y: 1216 }];
export const FANS: readonly Point[] = TABLES.flatMap(t => [-42, -14, 14, 42].map(dx => ({ x: t.x + dx, y: t.y + 9 })));

/** The lines from the bottom to the top, as every child here learns them. */
export const LINES = ['E', 'G', 'H', 'D', 'F'] as const;
/** What stands on the song sheet, and where they sit when nobody has told them. */
export const TUNE: readonly number[] = [1, 2, 3, 2, 0];
export const START: readonly number[] = [4, 4, 0, 4, 2];

/** The wires hang through a little; line 0 is the lowest. */
export function wireY(line: number, x: number): number {
  const t = (x - MASTS[0]) / (MASTS[1] - MASTS[0]);
  return MAST_FOOT - 50 - line * 10 + 16 * t * (1 - t);
}

/** Whoever is whistled at moves up one wire, and so does the one to the right. From the top they drop to the bottom. */
export function whistle(seats: readonly number[], i: number): number[] {
  return seats.map((line, k) => (k === i || k === i + 1 ? (line + 1) % LINES.length : line));
}

export const inTune = (seats: readonly number[]): number => seats.filter((line, i) => line === TUNE[i]).length;

/** Which of them hears a whistle from here. */
export function under(x: number, y: number): number {
  return y > 1080 && y < 1128 ? SEATS.findIndex(s => Math.abs(s - x) < 15) : -1;
}

/** Church, tower and tables are solid: whoever walks into one slides along its nearest side. */
const SOLID: readonly { x0: number; x1: number; y0: number; y1: number }[] = [
  { x0: CHURCH.x - 58, x1: CHURCH.x + 58, y0: CHURCH.y - 34, y1: CHURCH.y + 2 },
  { x0: TOWER.x - 26, x1: TOWER.x + 26, y0: TOWER.y - 18, y1: TOWER.y + 2 },
  ...TABLES.map(t => ({ x0: t.x - 60, x1: t.x + 60, y0: t.y - 16, y1: t.y + 2 }))
];

export function aroundVillage(x: number, y: number): Point {
  for (const s of SOLID) {
    if (x <= s.x0 || x >= s.x1 || y <= s.y0 || y >= s.y1) continue;
    const ways: readonly (readonly [number, Point])[] = [
      [x - s.x0, { x: s.x0, y }], [s.x1 - x, { x: s.x1, y }], [y - s.y0, { x, y: s.y0 }], [s.y1 - y, { x, y: s.y1 }]
    ];
    return ways.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  }
  return { x, y };
}

const TSCHILP = 'Tschilp Collins', DOMINO = 'Spatz Domino', FAHNE = 'Fan mit Fahne', HUT = 'Fan mit Hut';

export const SPATZEN_INTRO: readonly DialogueBeat[] = [
  { who: TSCHILP, text: 'Eins, zwo. Eins, zwo. Tschilp.', mood: 'chill' },
  { who: 'Ich', text: 'Und ihr seid?', mood: 'dry' },
  { who: TSCHILP, text: 'Die Kastelruther Spatzen.', mood: 'smug' },
  { who: 'Stoney', text: 'Die habe ich mir größer vorgestellt.', mood: 'chill' },
  { who: TSCHILP, text: 'Das sagen alle. Es gibt noch welche, die sind Menschen. Nette Leute. Im Oktober kommt ihretwegen das halbe Alpenvorland ins Dorf.', mood: 'dry' },
  { who: 'Ich', text: 'Und jetzt seid ihr eifersüchtig.', mood: 'dry' },
  { who: TSCHILP, text: 'Wir sind hungrig. Jeder von denen hat eine Breze. Und hält sie fest.', mood: 'alert' },
  { who: TSCHILP, text: 'Es gibt nur eine Sache, bei der ein Fan seine Breze loslässt: Schunkeln. Dafür braucht es ein Lied. Eines haben wir. Es hängt an der Liedtafel.', mood: 'chill' },
  { who: 'Ich', text: 'Und warum singt ihr es nicht?', mood: 'dry' },
  { who: TSCHILP, text: 'Wir sitzen falsch. Jeder kann nur den Ton, auf dem er sitzt. Fünf Drähte, fünf Linien: Es geht hurtig durch Fleiß.', mood: 'chill' },
  { who: 'Stoney', text: 'Was geht hurtig?', mood: 'alert' },
  { who: TSCHILP, text: 'E, G, H, D, F. Stell dich unter einen und pfeif, dann rückt er einen Draht hinauf. Der rechts neben ihm auch.', mood: 'dry' },
  { who: 'Ich', text: 'Warum der auch?', mood: 'dry' },
  { who: TSCHILP, text: 'Weil wir Spatzen sind. Fliegt einer auf, hat der nächste auch schon immer wegwollen.', mood: 'smug' }
];

export const WHISTLES = ['Tschilp!', 'Tschilp?', 'Tschilp.', 'Tschilp …'] as const;
export const OVER_THE_TOP = 'Zu hoch!';

export const WRONG_SONGS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: FAHNE, text: 'Das kenne ich gar nicht.', mood: 'alert' },
    { who: HUT, text: 'Das ist bestimmt neu.', mood: 'chill' },
    { who: FAHNE, text: 'Neu mag ich nicht.', mood: 'dry' }
  ],
  [
    { who: HUT, text: 'Das ist Jazz.', mood: 'alert' },
    { who: FAHNE, text: 'In Kastelruth?', mood: 'alert' },
    { who: HUT, text: 'Halt deine Breze fest.', mood: 'dry' }
  ],
  [
    { who: FAHNE, text: 'Soll ich jetzt klatschen?', mood: 'alert' },
    { who: HUT, text: 'Wart, bis wer anfängt.', mood: 'dry' },
    { who: FAHNE, text: 'Das sagen hier alle.', mood: 'dry' }
  ]
];

export const LEFT_FIRST = '„Noten liest man von links nach rechts, Bruder. Bring den ganz links in Ordnung und schau nicht mehr zurück.“';
export const SHEET_TALK: readonly DialogueBeat[] = [
  { who: 'Liedtafel', text: 'Schwarz: wo sie sitzen sollen. Rot: wo sie sitzen. Darunter steht: „Bitte nicht mitsingen.“' }
];

export const SCHUNKELN: readonly DialogueBeat[] = [
  { who: FAHNE, text: 'Das kenne ich! Das ist von früher!', mood: 'alert' },
  { who: HUT, text: 'Das ist von gerade eben.', mood: 'dry' },
  { who: FAHNE, text: 'Egal. Unterhaken!', mood: 'smug' }
];

export const PRETZELS_GONE: readonly DialogueBeat[] = [
  { who: HUT, text: 'Wo ist meine Breze?', mood: 'alert' },
  { who: FAHNE, text: 'Da waren Spatzen!', mood: 'alert' },
  { who: HUT, text: 'Natürlich waren da die Spatzen. Ihretwegen sind wir ja hier.', mood: 'dry' }
];

export const SPATZEN_COMPLETE: readonly DialogueBeat[] = [
  { who: DOMINO, text: 'Mit Salz.', mood: 'smug' },
  { who: TSCHILP, text: 'Acht Brezen. So viel hatten wir zuletzt bei einer Hochzeit.', mood: 'chill' },
  { who: 'Stoney', text: 'Und mir ist beim Schunkeln ein bisschen Glitzer entgegengefallen. Kultur, Bruder. Ich gehe da viel zu selten hin.', mood: 'smug' },
  { who: TSCHILP, text: 'Zugabe?', mood: 'alert' },
  { who: 'Ich', text: 'Nein.', mood: 'dry' },
  { who: TSCHILP, text: 'Echt: Die Menschen, die so heißen wie wir, feiern jeden Oktober in Kastelruth ihr Spatzenfest. Der Kirchturm steht wirklich neben der Kirche und nicht an ihr: 82 Meter, neun Glocken. Und 2009 hat ein Brasilianer auf einem Zeitungsfoto Vögel auf fünf Stromdrähten gesehen und sie vom Blatt gespielt. Klingt gut.', mood: 'dry' },
  { who: 'Stoney', text: 'Erfunden: dass ein Spatz sitzen bleibt, wo man ihn hinsetzt.', mood: 'smug' }
];

export const TSCHILP_LATER: readonly (readonly DialogueBeat[])[] = [
  [
    { who: TSCHILP, text: 'Genau genommen sind wir Italiensperlinge. Halb Haussperling, halb Weidensperling, vor langer Zeit.', mood: 'chill' },
    { who: 'Ich', text: 'Und was sagt das Dorf dazu?', mood: 'dry' },
    { who: TSCHILP, text: 'Tschilp. In beiden Sprachen.', mood: 'smug' }
  ],
  [
    { who: TSCHILP, text: 'Wir arbeiten am zweiten Lied.', mood: 'chill' },
    { who: 'Ich', text: 'Wie heißt es?', mood: 'dry' },
    { who: TSCHILP, text: 'Tschilp.', mood: 'smug' },
    { who: 'Ich', text: 'Und das erste?', mood: 'dry' },
    { who: TSCHILP, text: 'Auch. Aber langsamer.', mood: 'dry' }
  ],
  [
    { who: DOMINO, text: 'Ich singe den Bass.', mood: 'chill' },
    { who: 'Stoney', text: 'Das klang auch wie Tschilp.', mood: 'dry' },
    { who: DOMINO, text: 'Tiefer gemeint.', mood: 'smug' }
  ]
];

export const FAN_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: FAHNE, text: 'Wann kommen denn die Spatzen?', mood: 'alert' },
    { who: 'Ich', text: 'Die sitzen da oben.', mood: 'dry' },
    { who: FAHNE, text: 'Nein, das sind Spatzen. Ich meine die Spatzen.', mood: 'dry' }
  ],
  [
    { who: HUT, text: 'Wir kommen seit neunzehn Jahren. Mit dem Bus.', mood: 'chill' },
    { who: 'Ich', text: 'Und wie ist Kastelruth so?', mood: 'dry' },
    { who: HUT, text: 'Der Parkplatz ist sehr gut.', mood: 'smug' }
  ],
  [
    { who: FAHNE, text: 'Schau, die Uhr am Turm geht auch noch.', mood: 'chill' },
    { who: HUT, text: 'Alles handgemacht.', mood: 'smug' }
  ]
];
