/**
 * Interactive Year-2 side-quest activities, nature trivia, open-world sub-objectives,
 * and hidden Trüffelnase secret stashes across Südtirol.
 */
import type { RegionId } from './BeutezugState';

export interface RosiBreathStep {
  bpm: number;
  rosiLine: string;
  stoneyLine: string;
}

export const ROSI_BREATH_STEPS: readonly RosiBreathStep[] = [
  {
    bpm: 190,
    rosiLine: '„Du hechelst ja schlimmer als ein Tourist ohne Schwimmflügel am Lido! Erst wenn der Balken golden leuchtet, in Zeitlupe ausatmen – wie ich damals mit der roten Boje.“',
    stoneyLine: 'Stoney: „Warte… DU bist DIE Rosi Haselhoff?! ‚I’ve Been Looking for Moos‘ lief bei mir auf Kassette!“'
  },
  {
    bpm: 112,
    rosiLine: '„Ja, ja, Platin-Nuss 1989 und drei Sommer Rettungsschwimmermaus am Kalterer See. Jetzt konzentrier dich – Bauchatmung statt Zugabe!“',
    stoneyLine: 'Stoney: „Darf ich nachher ein Autogramm auf mein Lieblings-Zündkabel, Legende?!“'
  },
  {
    bpm: 48,
    rosiLine: '„Stark. Langsamer als mein berühmter Zeitlupen-Sprint am Strand. Weißt du: Elon Maus wiegt auch nur zwanzig Gramm – aber statt auszuatmen, betoniert er aus Angst das ganze Tal.“',
    stoneyLine: 'Stoney: „Bruder… mein Puls ist schon bei zwölf. Und Rosi hat echt mehr Durchblick als ganz Meran.“'
  },
  {
    bpm: 14,
    rosiLine: '„Vierzehn Schläge – Baywatch-Niveau! Echtes Naturwissen: Im Winterschlaf senken Igel ihren Puls von fast 200 auf unter 20. Kein Encore, ich übe Winterschlaf.“',
    stoneyLine: 'Stoney: „Tiefenentspannt UND eine echte Südtirol-Ikone getroffen! Her mit der Belohnung!“'
  }
];

export const ROSI_DECOYS = [
  {
    label: '🎤 „Zugabe! Looking for Moos!“',
    scold: 'Rosi Haselhoff: „Meine Bühnenjahre sind vorbei – außer vielleicht für ein Akustik-Set im April! Weiter atmen!“'
  },
  {
    label: '🛟 „Zeitlupe am Lido!“',
    scold: 'Rosi Haselhoff: „Ohne Schwimmabzeichen bleibt die rote Rettungsboje schön im Trockenen! Puls runter!“'
  },
  {
    label: '📄 ImmoMaus erhöht Miete!',
    scold: 'Rosi Haselhoff: „Ignorier Elon Maus’ Briefe – im Vinschgau zahlt niemand Miete! Tief ausatmen!“'
  }
] as const;

export interface JuryOption {
  id: 'kim' | 'milka' | 'both';
  label: string;
  sublabel: string;
  reactionWho: string;
  reactionText: string;
  stoneyLine: string;
}

export const KIM_ALM_JURY_OPTIONS: readonly JuryOption[] = [
  {
    id: 'kim',
    label: '🏆 Kims Gold-Glocke gewinnt',
    sublabel: '„Glänzt bis hinunter nach Bruneck!“',
    reactionWho: 'Kim Kuhdashian',
    reactionText:
      '„Endlich jemand mit Geschmack! Milka schmollt jetzt eine Woche im Heu – nehmt meinen Reserve-Glitzerkram!“',
    stoneyLine: 'Stoney: „Klare Jury-Entscheidung, Bruder. Hauptsache die Beute glänzt.“'
  },
  {
    id: 'milka',
    label: '🔔 Milkas Vintage-Glocke gewinnt',
    sublabel: '„Echter Patina-Klang statt Bling-Bling!“',
    reactionWho: 'Kim Kuhdashian',
    reactionText:
      '„Skandal! … Aber gut, mein PR-Berater sagt, Drama bringt Reichweite. Hier euer Jury-Honorar!“',
    stoneyLine: 'Stoney: „Drama zahlt am besten, Mann.“'
  },
  {
    id: 'both',
    label: '✨ Beide sind „voll Instagram-tauglich“',
    sublabel: 'Diplomatischer Südtirol-Kompromiss',
    reactionWho: 'Kim Kuhdashian',
    reactionText:
      '„Oh, Doppel-Krone! Das teilen wir sofort in der Alm-Story – schnappt euch den Glitzer-Beutel!“',
    stoneyLine: 'Stoney: „Bruder, Diplomatie ist der einfachste Coup überhaupt.“'
  }
];

export interface InfluencerSabotageOption {
  id: 'cable' | 'musk' | 'factcheck';
  label: string;
  sublabel: string;
  chatSpam: string;
  chiaraMeltdown: string;
  stoneyLine: string;
}

export const PFAURAGNI_SABOTAGE_OPTIONS: readonly InfluencerSabotageOption[] = [
  {
    id: 'cable',
    label: '⚡ Stoney kappt das Ringlicht-Kabel',
    sublabel: '„Warmer Akku, fremder Mailänder Marder-Duft – knips!“',
    chatSpam: '💬 Chat: „Äh… warum ist plötzlich stockdunkel? Wo ist der Beauty-Filter hin?!“',
    chiaraMeltdown:
      '„NOOO, mein 400-€-Glow!! Ohne Ringlicht sehe ich aus wie ein gewöhnlicher Fasan!! Stream AUS!“',
    stoneyLine: 'Stoney: „Gutes Kupfer, leichter Prosecco-Abgang – und schon ist der Geheimtipp wieder geheim!“'
  },
  {
    id: 'musk',
    label: '☁️ Stoneys Moschus-Photobomb live im Stream',
    sublabel: 'Stoney posiert direkt hinter ihr mit voller Duftdrüse',
    chatSpam: '💬 Chat: „OMG was ist das für eine grüne Wolke hinter ihr?! Ist das der neue Südtirol-Filter?!“',
    chiaraMeltdown:
      '„IHHH!! Warum riecht sogar mein Smartphone plötzlich nach nassem Steinmarder?! Besties, ich lösch sofort den Standort-Tag!!“',
    stoneyLine: 'Stoney: „Mein natürliches Revier-Parfüm rettet mal wieder die Südtiroler Mieten, Bruder.“'
  },
  {
    id: 'factcheck',
    label: '🦔 Igel-Faktencheck live im Stream-Chat',
    sublabel: '„Nur Zecken, Regen & kein WLAN – bleibt lieber daheim!“',
    chatSpam: '💬 Chat: „Kein 5G?! Und 3 Kilo Moos Kurtaxe?! Ich storniere sofort meinen Miet-SUV!!“',
    chiaraMeltdown:
      '„WAS?! 100.000 Leute haben gerade abgesagt?! Ihr ruiniert mein #DolomitesVibes-Business!!“',
    stoneyLine: 'Stoney: „Trockener Igel-Humor schlägt jeden Algorithmus, Mann.“'
  }
];

export interface TriviaQuestion {
  statement: string;
  isTrue: boolean;
  rightFeedback: string;
  wrongFeedback: string;
}

export const IGEL_POP_TRIVIA: readonly TriviaQuestion[] = [
  {
    statement:
      '„Trockenmauern am Vinschger Sonnenberg speichern tagsüber Sonne und bieten hunderten Käfern, Grillen und Eidechsen Schutz.“',
    isTrue: true,
    rightFeedback:
      'Volltreffer! Genau deshalb sind unverfugte Trockenmauern das echte Schlaraffenland für Igel.',
    wrongFeedback:
      'Doch, das stimmt zu 100 %! In den warmen Steinfugen wimmelt es von Insekten – probier’s nochmal!'
  },
  {
    statement:
      '„Igel zahlen in Südtirol ab dem zweiten Lebensjahr automatisch Zweitwohnungssteuer auf ihren Laubhaufen.“',
    isTrue: false,
    rightFeedback:
      'Natürlich erfunden – das hätte sich höchstens Elon Maus für die ImmoMaus AG ausgedacht!',
    wrongFeedback:
      'Haha, zum Glück erfunden! Sonst könnten wir gleich im Abflussrohr schlafen – tipp auf „Erfunden“!'
  }
];

export interface WattenRound {
  tellTitle: string;
  stoneyTell: string;
  correctCard: 'weli' | 'max' | 'spitze';
  winLine: string;
}

/** Authentic South Tyrolean „Watten“-Deuten rounds at the Eisacktal Buschenschank barrel! */
export const WATTEN_ROUNDS: readonly WattenRound[] = [
  {
    tellTitle: 'Runde 1/3 · Stoney zwinkert auffällig mit dem linken Auge!',
    stoneyTell: 'Merke beim Südtiroler Watten: Zwinkern bedeutet „Ich hab den Weli (Schell-Sechser)!“',
    correctCard: 'weli',
    winLine: 'Stoney: „WELI! Der Dachs schaut drein wie ein geschorenes Schaf – 1:0 für uns!“'
  },
  {
    tellTitle: 'Runde 2/3 · Stoney rümpft kurz die Nase (und schnüffelt)!',
    stoneyTell: 'Merke beim Watten-Deuten: Nase rümpfen heißt „Der Max (Herz-König) liegt bereit!“',
    correctCard: 'max',
    winLine: 'Stoney: „MAX! Passt schun, Bruder – der Fuchs schwitzt schon!“'
  },
  {
    tellTitle: 'Runde 3/3 · Stoney schnalzt leise mit der Zunge!',
    stoneyTell: 'Merke beim Watten-Deuten: Zunge schnalzen bedeutet „Spitze (Eichel-Siebener) – jetzt ausschaffen!“',
    correctCard: 'spitze',
    winLine: 'Stoney: „SPITZE & AUSGESCHAFFT! Gwonnen! A richtige Gaudi, her mit dem Glitzer-Pott!“'
  }
];

export const BIATHLON_COMMENTARY: readonly string[] = [
  '🎙️ Stoney: „Treffer 1! Sauber abgeräumt wie ein Profi in Antholz!“',
  '🎙️ Stoney: „Treffer 2! Das Publikum im Pustertal tobt!“',
  '🎙️ Stoney: „Treffer 3! Ruhiger Puls wie bei Rettungsschwimmermaus Rosi Haselhoff in Meran!“',
  '🎙️ Stoney: „Treffer 4! Nur noch eine Scheibe bis Olympia-Gold 2026!“',
  '🎙️ Stoney: „FÜNF VON FÜNF!! KOA STRAFRUNDE – GOLD FÜR IGEL & STONEY!“'
];

export interface WorldSubTargetDef {
  id: string;
  questId: 'sq_bill_murmel' | 'sq_saul_kaltern' | 'sq_waalschelle_vinschgau';
  kind: 'pickup' | 'smash_sign' | 'waal_dam';
  label: string;
  x: number;
  y: number;
}

/** Live world sub-objectives spawned for Bill Murmel, Sau'l Goodman & Vinschgau Waalschelle. */
export const WORLD_SIDE_SUBTARGETS: readonly WorldSubTargetDef[] = [
  { id: 'bill_item_1', questId: 'sq_bill_murmel', kind: 'pickup', label: 'Objektivdeckel', x: 14950, y: 390 },
  { id: 'bill_item_2', questId: 'sq_bill_murmel', kind: 'pickup', label: 'Bio-Müsliriegel', x: 15095, y: 395 },
  { id: 'bill_item_3', questId: 'sq_bill_murmel', kind: 'pickup', label: 'Selfie-Clip', x: 15040, y: 495 },
  { id: 'saul_sign_1', questId: 'sq_saul_kaltern', kind: 'smash_sign', label: 'PRIVAT-Schild #1', x: 8735, y: 890 },
  { id: 'saul_sign_2', questId: 'sq_saul_kaltern', kind: 'smash_sign', label: 'PRIVAT-Schild #2', x: 8915, y: 885 },
  { id: 'waal_dam_1', questId: 'sq_waalschelle_vinschgau', kind: 'waal_dam', label: 'Ast-Damm #1 im Waal', x: 2595, y: 622 },
  { id: 'waal_dam_2', questId: 'sq_waalschelle_vinschgau', kind: 'waal_dam', label: 'Ast-Damm #2 im Waal', x: 2450, y: 622 }
];

export interface HiddenStashDef {
  id: string;
  regionId: RegionId;
  x: number;
  y: number;
  glitzer: number;
  label: string;
}

/** Buried bonus Glitzerkram revealed brightly when sniffing (`Trüffelnase` synergy!). */
export const HIDDEN_SNIFF_STASHES: readonly HiddenStashDef[] = [
  { id: 'hid_sexten', regionId: 'sexten', x: 16460, y: 520, glitzer: 14, label: 'Verlorene Hütten-Münze' },
  { id: 'hid_pustertal', regionId: 'pustertal', x: 12390, y: 785, glitzer: 14, label: 'Mähroboter-Reflektor' },
  { id: 'hid_eisacktal', regionId: 'eisacktal', x: 9980, y: 760, glitzer: 16, label: 'Goldene Weinkapsel' },
  { id: 'hid_kaltern', regionId: 'kaltern', x: 7590, y: 520, glitzer: 16, label: 'See-Sonnenbrillenclip' },
  { id: 'hid_meran', regionId: 'meran', x: 5190, y: 525, glitzer: 18, label: 'Kurstadt-Kronkorken' },
  { id: 'hid_vinschgau', regionId: 'vinschgau', x: 2620, y: 760, glitzer: 20, label: 'Sonnenberg-Bergkristall' }
];

/** Ambient road-trip banter lines evolving along the 3-Act buddy arc (reluctant ally -> partner -> brother). */
export const REGIONAL_BANTER: Record<RegionId, readonly string[]> = {
  sexten: [
    '„Bun dé, Stachelkugel! Glamping-Decks, 5-€-Foto-Drehkreuz – und überall klebt dieses goldene Maus-Logo. Ein Coup, dann siehst mich nie wieder… versprochen.“',
    '„Witterst du den Münchner SUV da unten? Vier Stunden Brenner-Blockabfertigung – schön heißer Motor und Fremd-Marder! Halte kurz die Luft an!“'
  ],
  pustertal: [
    '„Hörst du die Musikkapelle im Zeltfest?! Und drüben wartet noch der Antholz-Biathlon-Stand von Olympia 2026 – gar nicht so übel mit dir, Stachel-Kollege.“',
    '„Buddel Spencer gräbt hier seine Dachs-Riggertalschleife – schneller als Elon Maus’ Planierraupen!“'
  ],
  eisacktal: [
    '„Geröstete Keschtn, Siaßer, Watten am Weinfass – und drüben glänzt der neue Walther-Maus-Park neben Ötzis Lauben! Wir geben ein ziemlich gutes Team ab, Partner.“',
    '„Auf der A22 steht wieder Blockabfertigung – für mich das reinste All-You-Can-Sniff-Kabel-Buffet!“'
  ],
  kaltern: [
    '„Fünfzig Wochen leerstehende Zweitwohnsitze – aber eine warme Piaggio Ape 50 parkt direkt an der Straße! Holen wir uns Elons Akten, Partner!“',
    '„Chiara Pfauragni streamt hier für die ImmoMaus AG – wenn wir ihr Ringlicht kappen, platzt Elons Preisblase.“'
  ],
  meran: [
    '„Palmen in den Alpen, der neue E-Zug rollt bald rüber in den Vinschgau – und Elon Maus wartet oben am Pulverturm. Bleib nah bei mir… auch wenn ich stinke.“',
    '„Drüben blinkt schon wieder ein EU-Herdenschutz-Laserzaun wegen einer 350-g-Stachelkugel…“'
  ],
  vinschgau: [
    '„Glurns, Bruder! Ungespritzte Palabirnen-Streuobstwiese, Igel Pop an der Trockenmauer, neue E-Vinschger-Bahn bis Mals – schean schaug’s aus!“',
    '„Der letzte Schienenersatz-Bus parkt noch am Ortsrand – und hier hüpfen einem die Heuschrecken freiwillig vor die Schnauze!“'
  ],
  reschensee: [
    '„Stille, Mondlicht, der Turm von Alt-Graun… hier oben vergisst man sogar das Sprücheklopfen, Bruder.“',
    '„Und dieser Oldtimer am Ufer… Zündkabel aus den Siebzigern, Mann. Ein Stück echte Geschichte.“'
  ]
};

/** Pure helper: returns whether a breathing-bar position [0..1] lands in Rosi's golden calm window. */
export function isInCalmBreathZone(phase01: number): boolean {
  return phase01 >= 0.56 && phase01 <= 0.96;
}
