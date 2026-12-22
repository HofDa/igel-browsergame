/** The stamp pass: seven places between Meran and the Reschen, somebody at each of them, and a marriage in the guest books. */
import type { RegionId } from './BeutezugState';
import type { Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';

export const WEST_QUEST = 'sq_stempelpass_west';

export const STATION_IDS = ['schloss', 'laerche', 'partschins', 'laas', 'stelvio', 'kloster', 'plamort'] as const;
export type StationId = (typeof STATION_IDS)[number];

export const SISI = 'Sisi von Flatterreich', KAUZ = 'Kauz Richards', KLOPF = 'Jürgen Klopf', GEMSE = 'Michelangemse',
  HOPPI = 'Fausto Hoppi', HILDEGARD = 'Hildegard von Singen', LAUREN = 'Schlaf Lauren';

export interface Station {
  id: StationId;
  /** The place, short enough for a line in the head-up display, and as its sign has it. */
  place: string;
  sign: string;
  who: string;
  region: RegionId;
  /** Where somebody waits to be talked to. */
  at: Point;
  /** The little box with the stamp. */
  box: Point;
  /** What stands there, by its foot. */
  sight: Point;
}

/** From Meran to the west, the way the two are walking. */
export const STATIONS: readonly Station[] = [
  { id: 'schloss', place: 'Schloss Trauttmansdorff', sign: 'SCHLOSS TRAUTTMANSDORFF', who: SISI, region: 'meran', at: { x: 6440, y: 388 }, box: { x: 6508, y: 372 }, sight: { x: 6440, y: 296 } },
  { id: 'laerche', place: 'Urlärchen, Ulten', sign: 'ULTEN · URLÄRCHEN', who: KAUZ, region: 'meran', at: { x: 5400, y: 612 }, box: { x: 5322, y: 610 }, sight: { x: 5400, y: 600 } },
  { id: 'partschins', place: 'Partschins', sign: 'PARTSCHINS · PARCINES', who: KLOPF, region: 'meran', at: { x: 4884, y: 404 }, box: { x: 4826, y: 396 }, sight: { x: 4830, y: 290 } },
  { id: 'laas', place: 'Laaser Marmor', sign: 'LAAS · LASA', who: GEMSE, region: 'vinschgau', at: { x: 4304, y: 552 }, box: { x: 4252, y: 548 }, sight: { x: 4350, y: 478 } },
  { id: 'stelvio', place: 'Stilfser Joch', sign: 'STILFSER JOCH · 2757 M', who: HOPPI, region: 'vinschgau', at: { x: 3690, y: 584 }, box: { x: 3640, y: 580 }, sight: { x: 3830, y: 292 } },
  { id: 'kloster', place: 'Kloster Marienberg', sign: 'KLOSTER MARIENBERG · 1340 M', who: HILDEGARD, region: 'vinschgau', at: { x: 2236, y: 416 }, box: { x: 2236, y: 416 }, sight: { x: 2236, y: 290 } },
  { id: 'plamort', place: 'Panzersperre Plamort', sign: 'PLAMORT · PANZERSPERRE', who: LAUREN, region: 'reschensee', at: { x: 1738, y: 506 }, box: { x: 1636, y: 502 }, sight: { x: 1806, y: 488 } }
];

export const station = (id: StationId): Station => STATIONS.find(s => s.id === id)!;

/** Where the wall along the valley makes room for a mountain. */
export const WALL_GAPS: readonly (readonly [number, number])[] = [[2122, 2350], [3684, 3978], [4750, 4910]];

// --- What is solid ---

/** The teeth of the barrier; between the second and the third block one is missing, and the path goes through there. */
export const TEETH: readonly Point[] = [{ x: 1498, y: 556 }, { x: 1602, y: 556 }, { x: 1758, y: 556 }, { x: 1862, y: 556 }];
export const TOOTH_GAP = { x: 1680, y: 553 } as const;
/** The block of marble that is waiting for a hedgehog. */
export const BLOCK = { x: 4384, y: 560 } as const;
export const BLOCK_REACH = 40;
export const MACHINE = { x: 4928, y: 412 } as const;

const WALLS: readonly { x0: number; x1: number; y0: number; y1: number }[] = [
  { x0: 6342, x1: 6538, y0: 200, y1: 292 }, // the castle and its terraces
  { x0: 5362, x1: 5438, y0: 584, y1: 598 }, // the roots of the larch
  { x0: 4760, x1: 4900, y0: 160, y1: 298 }, // the rock with the waterfall, and its pool
  { x0: 4270, x1: 4430, y0: 458, y1: 480 }, // blocks under the crane
  { x0: 3690, x1: 3972, y0: 160, y1: 290 },
  { x0: 2126, x1: 2348, y0: 160, y1: 288 },
  { x0: 1756, x1: 1856, y0: 466, y1: 488 }, // the bunker
  { x0: TEETH[0]!.x - 52, x1: TEETH[1]!.x + 50, y0: 542, y1: 558 },
  { x0: TEETH[2]!.x - 50, x1: TEETH[3]!.x + 52, y0: 542, y1: 558 }
];

/** Rock, castle walls and concrete: one stands beside them. */
export function aroundSights(x: number, y: number): Point {
  for (const w of WALLS) {
    if (x <= w.x0 || x >= w.x1 || y <= w.y0 || y >= w.y1) continue;
    const ways: readonly (readonly [number, Point])[] = [
      [x - w.x0, { x: w.x0, y }], [w.x1 - x, { x: w.x1, y }], [w.y1 - y, { x, y: w.y1 }], ...(w.y0 > 200 ? [[y - w.y0, { x, y: w.y0 }] as const] : [])
    ];
    return ways.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  }
  const dx = x - BLOCK.x, dy = (y - (BLOCK.y - 6)) * 1.5, d = Math.hypot(dx, dy);
  if (d < 25) return d < 0.01 ? { x: BLOCK.x - 25, y } : { x: BLOCK.x + (dx * 25) / d, y: BLOCK.y - 6 + (dy * 25) / d / 1.5 };
  return { x, y };
}

// --- The walk with an empress ---

export const STROLL: readonly Point[] = [
  { x: 6440, y: 388 }, { x: 6566, y: 424 }, { x: 6556, y: 556 }, { x: 6400, y: 598 }, { x: 6252, y: 556 }, { x: 6238, y: 432 }, { x: 6392, y: 396 }
];
export const STROLL_SPEED = 100;
/** Further behind than this, and she is gone. */
export const STROLL_LOST = 165;

// --- Bends ---

export const BENDS: readonly Point[] = [
  { x: 3950, y: 560 }, { x: 3690, y: 528 }, { x: 3950, y: 496 }, { x: 3690, y: 464 }, { x: 3950, y: 432 }, { x: 3712, y: 402 }
];
export const HARE_SPEED = 112;
export const BEND_REACH = 30;

/** Seconds of silence, and what Stoney makes of them. */
export const SILENCE = 8;
export const WHISPERS: readonly (readonly [sec: number, line: string])[] = [[1.8, '„Bruder.“'], [4, '„Bruder, ich schweige grad.“'], [6.2, '„Es geht voll gut.“']];
/** Seconds as a piece of concrete. */
export const CONCRETE_SECONDS = 1.6;

export const LETTER: readonly string[] = ['Eure Majestät!', 'Es schreibt.', 'Von allein nicht.', 'Aber sonst schon.', 'MfG, P. M.'];

export interface AgeGuess { label: string; sublabel: string; right: boolean; says: readonly DialogueBeat[] }
export const AGE_GUESSES: readonly AgeGuess[] = [
  { label: 'Zweitausend Jahre', sublabel: 'So steht es im Prospekt.', right: false, says: [{ who: KAUZ, text: 'Danke. Aber das ist der Baum. Nochmal.', mood: 'dry' }] },
  { label: 'Achthundertfünfzig', sublabel: 'So steht es im Gutachten.', right: false, says: [{ who: KAUZ, text: 'Du bist vom Labor. Nochmal.', mood: 'alert' }] },
  { label: 'So was fragt man nicht', sublabel: 'So steht es im Knigge.', right: true, says: [{ who: KAUZ, text: 'Richtig.', mood: 'chill' }] }
];

// --- Talks ---

export const INTROS: Readonly<Record<StationId, readonly DialogueBeat[]>> = {
  schloss: [
    { who: SISI, text: 'Bitte keine Bilder.', mood: 'dry' },
    { who: 'Ich', text: 'Wir haben keine Kamera.', mood: 'dry' },
    { who: SISI, text: 'Dann sind Sie die Ersten seit 1870.', mood: 'chill' },
    { who: 'Stoney', text: 'Bruder, das ist die Kaiserin!', mood: 'alert' },
    { who: SISI, text: 'Ich war zweimal hier zur Kur. Seither hat jeder Gasthof im Burggrafenamt ein Bett, in dem ich geschlafen habe.', mood: 'dry' },
    { who: 'Ich', text: 'Und? Haben Sie?', mood: 'dry' },
    { who: SISI, text: 'Ich habe kaum geschlafen. Ich bin spazieren gegangen, stundenlang. Den Hofdamen hat es gereicht. Kommen Sie mit?', mood: 'smug' }
  ],
  laerche: [
    { who: KAUZ, text: 'Nicht so laut. Es ist erst Mitternacht.', mood: 'dry' },
    { who: 'Stoney', text: 'Kauz Richards! Bruder, ich hab gedacht, der ist —', mood: 'alert' },
    { who: KAUZ, text: 'Denken alle. Jedes Jahr. Ich schick dann eine Karte.', mood: 'chill' },
    { who: 'Ich', text: 'Wie alt ist der Baum?', mood: 'dry' },
    { who: KAUZ, text: 'Der Prospekt sagt zweitausend Jahre, das Labor sagt achthundertfünfzig. Seither redet der Baum nicht mehr mit dem Labor.', mood: 'dry' },
    { who: KAUZ, text: 'Und ich? Was schätzt du?', mood: 'smug' }
  ],
  partschins: [
    { who: KLOPF, text: 'Da seid ihr ja! Super! Überragend! Könnt ihr tippen?', mood: 'alert' },
    { who: 'Ich', text: 'Ich habe zwanzig Zehen und kein Tempo.', mood: 'dry' },
    { who: KLOPF, text: 'Reicht! Das ist eine Schreibmaschine. Erfunden hier im Dorf, 1864, von einem Tischler. Fast alles aus Holz!', mood: 'smug' },
    { who: 'Stoney', text: 'Aus Holz. Und du bist ein Specht, Bruder.', mood: 'smug' },
    { who: KLOPF, text: 'Ich darf drauf. Ich darf nicht hinein. Das ist abgesprochen.', mood: 'dry' },
    { who: KLOPF, text: 'Der Mitterhofer ist mit so einer zu Fuß nach Wien gegangen, zum Kaiser. Wir schreiben jetzt den Brief dazu. Haut rein!', mood: 'alert' }
  ],
  laas: [
    { who: GEMSE, text: 'Nicht atmen. Ich arbeite.', mood: 'dry' },
    { who: 'Ich', text: 'Woran?', mood: 'dry' },
    { who: GEMSE, text: 'Ich schaue ihn an. Seit vier Jahren.', mood: 'chill' },
    { who: 'Stoney', text: 'Und was wird das, Bruder?', mood: 'chill' },
    { who: GEMSE, text: 'Es ist schon drin. Man muss nur weghauen, was nicht dazugehört.', mood: 'smug' },
    { who: 'Ich', text: 'Und warum haust du nicht?', mood: 'dry' },
    { who: GEMSE, text: 'Ich habe Hufe.', mood: 'dry' },
    { who: 'Stoney', text: 'Bruder. Zeig ihm den Kugel-Schub.', mood: 'smug' }
  ],
  stelvio: [
    { who: HOPPI, text: 'Achtundvierzig Kehren! Und in jeder steht ein Motorrad und macht ein Foto von sich.', mood: 'alert' },
    { who: 'Stoney', text: 'Fausto Hoppi! Bruder, der hat hier 1953 gewonnen!', mood: 'alert' },
    { who: HOPPI, text: 'Mein Urgroßvater. Ich habe seine Mütze. Und seine Ohren.', mood: 'chill' },
    { who: 'Ich', text: 'Und das Rad?', mood: 'dry' },
    { who: HOPPI, text: 'Ich bin ein Hase. Sechs Kehren, du und ich, von Stein zu Stein. Für achtundvierzig hast du die Beine nicht.', mood: 'smug' },
    { who: 'Ich', text: 'Ich habe Beine. Sie sind innen.', mood: 'dry' }
  ],
  kloster: [
    { who: HILDEGARD, text: 'Grüß Gott. Wir schweigen hier.', mood: 'chill' },
    { who: 'Stoney', text: 'Cool, Bruder! Seit wann?', mood: 'chill' },
    { who: HILDEGARD, text: 'Seit 1150. Mit Unterbrechungen. Eine davon sind Sie.', mood: 'dry' },
    { who: 'Ich', text: 'Er redet, wenn er nervös ist. Und sonst.', mood: 'dry' },
    { who: HILDEGARD, text: 'Das höchste Benediktinerkloster Europas. Näher kommt man zu Fuß nicht hin. Oben erwartet man dafür ein wenig Ruhe.', mood: 'smug' },
    { who: HILDEGARD, text: 'Ein Vaterunser lang stillstehen und nichts sagen. Dann gibt es den Stempel.', mood: 'chill' }
  ],
  plamort: [
    { who: LAUREN, text: 'Zzz … Halt! Wer da!', mood: 'alert' },
    { who: 'Ich', text: 'Igel.', mood: 'dry' },
    { who: LAUREN, text: 'Ich stehe hier seit 1939 und warte auf Panzer.', mood: 'dry' },
    { who: 'Stoney', text: 'Und?', mood: 'chill' },
    { who: LAUREN, text: 'Zwei Wohnmobile.', mood: 'dry' },
    { who: 'Ich', text: 'Der Krieg ist vorbei.', mood: 'dry' },
    { who: LAUREN, text: 'Ach. Wer hat gewonnen?', mood: 'alert' },
    { who: 'Ich', text: 'Die Ferienwohnungen.', mood: 'dry' },
    { who: LAUREN, text: 'In der Sperre fehlt ein Zacken. Da geht seit achtzig Jahren jeder durch. Haben Sie Beton dabei?', mood: 'alert' },
    { who: 'Ich', text: 'Nein.', mood: 'dry' },
    { who: LAUREN, text: 'Können Sie so aussehen?', mood: 'chill' }
  ]
};

export const OUTROS: Readonly<Record<StationId, readonly DialogueBeat[]>> = {
  schloss: [
    { who: SISI, text: 'Sie sind ja noch da. An dieser Stelle haben die Hofdamen gekündigt.', mood: 'smug' },
    { who: 'Ich', text: 'Ich gehe jede Nacht zwei Kilometer. Am Ende gibt es einen Wurm.', mood: 'dry' },
    { who: SISI, text: 'Bei mir gibt es am Ende ein Museum. In meinen Zimmern wohnt jetzt der Tourismus: zweihundertfünfzig Jahre, zwanzig Räume.', mood: 'dry' },
    { who: 'Stoney', text: 'Und wer zahlt da Miete?', mood: 'alert' },
    { who: SISI, text: 'Sie, am Eingang. Leben Sie wohl. Und bitte: keine Bilder.', mood: 'chill' }
  ],
  laerche: [
    { who: KAUZ, text: 'Vier Lärchen waren das einmal. Eine ist 1930 umgefallen. War immer die Vernünftige.', mood: 'chill' },
    { who: 'Ich', text: 'Die Vernünftige fällt zuerst?', mood: 'dry' },
    { who: KAUZ, text: 'Kein Blitz, kein Loch, kein Kauz. Früh schlafen gegangen. Und dann das.', mood: 'dry' },
    { who: 'Stoney', text: 'Bruder, das ist das Weiseste, was ich je gehört hab.', mood: 'chill' },
    { who: 'Ich', text: 'Das ist genau das Problem.', mood: 'dry' }
  ],
  partschins: [
    { who: KLOPF, text: 'Fünf Zeilen, null Fehler! Ihr seid Mentalitätsmonster!', mood: 'alert' },
    { who: 'Ich', text: 'Und was hat der Kaiser damals gesagt?', mood: 'dry' },
    { who: KLOPF, text: 'Zweihundert Gulden und alles Gute. Berühmt geworden ist dann einer in Amerika. Wir haben verloren, aber wir haben schön verloren!', mood: 'smug' },
    { who: KLOPF, text: 'Und jetzt pass auf: Die Buchstaben auf der ersten Maschine, die waren aus abgebrochenen Nadeln!', mood: 'alert' },
    { who: 'Ich', text: 'Von wem?', mood: 'alert' }
  ],
  laas: [
    { who: GEMSE, text: 'Da. Ich habe es immer gesagt: Es war ein Igel.', mood: 'smug' },
    { who: 'Ich', text: 'Das bin ich.', mood: 'dry' },
    { who: GEMSE, text: 'Nein. Das ist Marmor. Sie sind nur ähnlich.', mood: 'dry' },
    { who: 'Stoney', text: 'Und was kostet so was, Bruder?', mood: 'chill' },
    { who: GEMSE, text: 'In New York liegen vierzigtausend Quadratmeter davon in einem Bahnhof. Fragen Sie dort. Und setzen Sie sich vorher.', mood: 'smug' },
    { who: 'Ich', text: 'Dann bin ich das Teuerste, was in diesem Tal je frei herumgelegen ist.', mood: 'dry' }
  ],
  stelvio: [
    { who: HOPPI, text: 'Einmal im Jahr sperren sie die Straße für alles mit Motor. Dann hört man die Murmeltiere.', mood: 'chill' },
    { who: 'Ich', text: 'Und was sagen sie?', mood: 'dry' },
    { who: HOPPI, text: 'Sie schimpfen über die Radfahrer.', mood: 'dry' },
    { who: 'Stoney', text: 'Und oben, Bruder? Was gibt’s oben?', mood: 'chill' },
    { who: HOPPI, text: 'Bratwurst. Zweitausendsiebenhundertsiebenundfünfzig Meter Bergeinsamkeit, und dann Bratwurst.', mood: 'smug' }
  ],
  kloster: [
    { who: HILDEGARD, text: 'Einer von Ihnen hat es geschafft.', mood: 'chill' },
    { who: 'Stoney', text: 'Danke!', mood: 'smug' },
    { who: HILDEGARD, text: 'Nein.', mood: 'dry' },
    { who: HILDEGARD, text: 'Unten in der Krypta waren jahrhundertelang Engel hinter den Gräbern versteckt. Zum Vorschein gekommen sind sie 1980. Darum sind sie noch so schön.', mood: 'chill' },
    { who: 'Ich', text: 'Man müsste öfter vergessen werden.', mood: 'dry' },
    { who: 'Stoney', text: 'Von der Hausverwaltung zum Beispiel.', mood: 'smug' }
  ],
  plamort: [
    { who: LAUREN, text: 'Endlich. Die Sperre ist geschlossen.', mood: 'smug' },
    { who: 'Stoney', text: 'Und wenn jetzt einer durchwill, Bruder?', mood: 'chill' },
    { who: LAUREN, text: 'Dann muss er außen herum. Da ist Wiese.', mood: 'dry' },
    { who: 'Ich', text: 'Die Grenze ist seit 1998 offen.', mood: 'dry' },
    { who: LAUREN, text: 'Das hat mir keiner gesagt. … Unten im Tal verkaufen sie meinen Mantel übrigens als Mode.', mood: 'dry' },
    { who: LAUREN, text: 'Schlaf Lauren mein Name. Falls einer fragt: Ich habe nichts gesehen. Seit achtzig Jahren. Zzz …', mood: 'chill' }
  ]
};

export const RACE_WON: readonly DialogueBeat[] = [{ who: HOPPI, text: 'Du bist innen gefahren. Alle sechs. Das ist gegen die Straßenverkehrsordnung und sehr gut.', mood: 'smug' }];
export const RACE_LOST: readonly DialogueBeat[] = [{ who: HOPPI, text: 'Keine Schande. Hinter mir sind sonst nur Reisebusse.', mood: 'smug' }];

/** For whoever comes by again, with the stamp already in the pass. */
export const LATER: Readonly<Record<StationId, readonly (readonly DialogueBeat[])[]>> = {
  schloss: [
    [{ who: SISI, text: 'Der Garten ist sehr schön geworden. Ich habe ihn nie gesehen. Ich war zu früh.', mood: 'chill' }],
    [{ who: SISI, text: 'Man hat drei Filme über mich gemacht. Ich habe sie im Gebüsch gesehen, durchs Fenster vom Nachbarn.', mood: 'dry' }, { who: 'Ich', text: 'Und?', mood: 'dry' }, { who: SISI, text: 'Die Frau war nett. Wer war das?', mood: 'dry' }]
  ],
  laerche: [
    [{ who: KAUZ, text: 'Die Bäume stehen seit 1979 unter Schutz. Ich nicht. Ich bin freiwillig noch da.', mood: 'chill' }],
    [{ who: KAUZ, text: 'Man hat ein Loch hineingebohrt, um das Alter zu messen. Der Bohrer war zu kurz.', mood: 'smug' }]
  ],
  partschins: [
    [{ who: KLOPF, text: 'Ich hab der Maschine zugehört, die ganze Nacht. Klack, klack, klack. Das ist Heavy Metal in Holz!', mood: 'alert' }],
    [{ who: KLOPF, text: 'Der Wasserfall? Der springt seit der Eiszeit und ist noch kein einziges Mal gut gelandet. DAS ist Einstellung!', mood: 'smug' }]
  ],
  laas: [
    [{ who: GEMSE, text: 'Ein Käufer wollte ihn mit Bikini. Ich habe nicht geantwortet.', mood: 'dry' }],
    [{ who: GEMSE, text: 'Der Block daneben ist ein Pferd. Er weiß es noch nicht.', mood: 'chill' }]
  ],
  stelvio: [
    [{ who: HOPPI, text: 'In Kehre dreißig steht ein Wohnmobil. Seit Juni. Er sagt, er setzt noch einmal zurück.', mood: 'dry' }],
    [{ who: HOPPI, text: 'Im Winter ist die Straße zu. Dann gehört sie wieder dem, der die richtigen Füße hat.', mood: 'smug' }]
  ],
  kloster: [
    [{ who: HILDEGARD, text: '…', mood: 'chill' }, { who: 'Ich', text: '…', mood: 'dry' }, { who: 'Stoney', text: 'Voll gutes Gespräch.', mood: 'smug' }],
    [{ who: HILDEGARD, text: 'Singen zählt nicht als Reden. Fragen Sie die Mönche.', mood: 'smug' }]
  ],
  plamort: [
    [{ who: LAUREN, text: 'Zzz … Parole … zzz.', mood: 'chill' }, { who: 'Ich', text: 'Gute Nacht.', mood: 'dry' }, { who: LAUREN, text: 'Zzz … stimmt.', mood: 'chill' }],
    [{ who: LAUREN, text: 'Zzz … rechts vor links … auch für Panzer … zzz.', mood: 'chill' }]
  ]
};

export const TASKS: Readonly<Record<StationId, string>> = {
  schloss: 'Bleib an Sisi dran. Sie wartet nicht.',
  laerche: 'Frag Kauz Richards noch einmal.',
  partschins: 'Tipp den Brief an den Kaiser.',
  laas: 'Ramm den Marmorblock mit dem Kugel-Schub.',
  stelvio: 'Lauf die sechs Kehren, von Stein zu Stein.',
  kloster: 'Steh still und sag nichts.',
  plamort: 'Stell dich in die Lücke der Sperre und roll dich ein.'
};

export const STROLL_GONE = '„Weg ist sie, Bruder. Die geht ja schneller als meine Nebenkosten.“';
export const NOT_SILENT = 'Von vorne, bitte.';
export const CHIPS: readonly string[] = ['Mehr Gefühl!', 'Jetzt ist es ein Ball. Ein teurer.', 'NICHT MEHR ANFASSEN!'];

// --- Guest books: always the next page, wherever the two are ---

export const FIRST_BOX: readonly DialogueBeat[] = [
  { who: 'Stoney', text: 'Schau, Bruder, ein Stempelkasten! Und da liegt ein Pass drin, den hat einer vergessen. Sieben Felder, alle leer.', mood: 'alert' },
  { who: 'Ich', text: 'Und ein Gästebuch.', mood: 'dry' }
];
export const GUEST_BOOK: readonly (readonly DialogueBeat[])[] = [
  [{ who: 'Gästebuch', text: '„Sehr schön hier. Günther hat die Karte im Hotel gelassen. Wir gehen nach Gefühl. Renate“' }],
  [{ who: 'Gästebuch', text: '„Das hier war nicht geplant. Günther sagt, doch. Renate“' }],
  [{ who: 'Gästebuch', text: '„Haben einen Einheimischen nach dem Weg gefragt. Er hat ‚sell woll‘ gesagt. Günther ist links gegangen, ich rechts. Renate“' }],
  [{ who: 'Gästebuch', text: '„Ruhig hier. Renate“' }, { who: 'Stoney', text: 'Da fehlt einer, Bruder.', mood: 'chill' }],
  [{ who: 'Gästebuch', text: '„HERRLICH. Renate“' }],
  [{ who: 'Gästebuch', text: '„Suche meine Frau. Grüne Jacke. Günther“' }, { who: 'Ich', text: 'Darunter hat jemand geschrieben: Welche Jacke?', mood: 'dry' }],
  [{ who: 'Gästebuch', text: '„Falls ein Mann nach mir fragt: Ihr habt mich nicht gesehen. Die Jacke hängt am Kasten, wer friert, nimmt sie. Renate“' }, { who: 'Ich', text: 'Die Jacke ist weg.', mood: 'dry' }]
];

export const WEST_COMPLETE: readonly DialogueBeat[] = [
  { who: 'Stoney', text: 'Sieben von sieben, Bruder! Was kriegen wir?', mood: 'alert' },
  { who: 'Ich', text: 'Hier steht: „Den vollen Pass im Tourismusbüro abgeben. Montag bis Freitag, neun bis zwölf.“', mood: 'dry' },
  { who: 'Stoney', text: 'Da schlafen wir.', mood: 'dry' },
  { who: 'Ich', text: 'Genau. Dann behalten wir ihn. Er ist das Erste in diesem Land, wo unser Name draufsteht.', mood: 'chill' },
  { who: 'Stoney', text: 'Und die Wandernadel? In Bronze?', mood: 'chill' },
  { who: 'Ich', text: 'Nadeln hab ich.', mood: 'smug' }
];
