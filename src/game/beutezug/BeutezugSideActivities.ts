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
    rosiLine: '„Hundertneunzig. Bei dem Puls fängt man normalerweise an, etwas zu verkaufen. Wart, bis der Balken golden ist, und atme dann aus.“',
    stoneyLine: 'Stoney: „Singst du noch?“'
  },
  {
    bpm: 112,
    rosiLine: '„Nein. Hundertzwölf. Weiteratmen. Er auch. Er vor allem woanders.“',
    stoneyLine: 'Stoney: „Ich hab die Kassette noch. Ein bisschen angebissen.“'
  },
  {
    bpm: 48,
    rosiLine: '„Achtundvierzig. Elon Maus wiegt genauso viel wie ich. Der atmet seit Jahren nur ein.“',
    stoneyLine: 'Stoney: „Ich glaub, ich bin schon bei zwölf. Ist das gut?“'
  },
  {
    bpm: 14,
    rosiLine: '„Vierzehn. Genau so. Wer jetzt redet, fängt von vorne an.“',
    stoneyLine: 'Stoney nickt. Sehr langsam.'
  }
];

export const ROSI_DECOYS = [
  {
    label: '🎤 „Zugabe!“',
    scold: 'Rosi Haselhoff: „Es gibt keine Zugabe. Schon das Konzert war ein Versehen.“'
  },
  {
    label: '🛟 Jemand ruft um Hilfe',
    scold: 'Rosi Haselhoff: „Der steht im Flachen. Weiteratmen.“'
  },
  {
    label: '📄 Brief von der ImmoMaus',
    scold: 'Rosi Haselhoff: „Briefe macht man im April auf.“'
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
    label: '🏆 Kims goldene Glocke',
    sublabel: '„Die sieht man bis Bruneck.“',
    reactionWho: 'Kim Kuhdashian',
    reactionText:
      '„Danke. Milka hat das nicht gehört. Milka! Hast du das gehört?“',
    stoneyLine: 'Stoney: „Und jetzt langsam rückwärts, Bruder.“'
  },
  {
    id: 'milka',
    label: '🔔 Milkas alte Glocke',
    sublabel: '„Die hat wenigstens schon etwas erlebt.“',
    reactionWho: 'Kim Kuhdashian',
    reactionText:
      '„Interessant. Und wer hat dich gefragt? … Ich. Stimmt. Da ist dein Honorar.“',
    stoneyLine: 'Stoney: „Sie hat es gut aufgenommen. Geh trotzdem nicht hinter ihr vorbei.“'
  },
  {
    id: 'both',
    label: '✨ Beide gleich schön',
    sublabel: 'Feige, aber sicher',
    reactionWho: 'Kim Kuhdashian',
    reactionText:
      '„Beide. Gut. Dann bin ich nicht Zweite. Mehr wollte ich nicht wissen.“',
    stoneyLine: 'Stoney: „Das ist Politik. Die verdienen auch gut.“'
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
    label: '⚡ Stoney ans Ringlicht-Kabel',
    sublabel: '„Es ist warm, und es brummt. Ich mein ja nur.“',
    chatSpam: '💬 Chat: „Ist das der Filter?“ · „Es ist dunkel. Sehr authentisch.“',
    chiaraMeltdown:
      '„Licht! Wo ist mein Licht? So sehe ich ja aus wie ein Fasan!“',
    stoneyLine: 'Stoney: „Ich hab nichts gegen Fasane. Im Gegenteil.“'
  },
  {
    id: 'musk',
    label: '☁️ Stoney stellt sich dazu',
    sublabel: 'Er muss gar nichts machen. Nur dastehen.',
    chatSpam: '💬 Chat: „Warum weint sie?“ · „Schön, so viel Gefühl.“',
    chiaraMeltdown:
      '„Was … was riecht da? Das geht nicht mehr raus. Das ist Seide!“',
    stoneyLine: 'Stoney: „Sie hat gesagt, sie will was Echtes.“'
  },
  {
    id: 'factcheck',
    label: '🦔 Im Chat die Wahrheit schreiben',
    sublabel: '„Drei Stunden Stau, ein Klo, viele Zecken.“',
    chatSpam: '💬 Chat: „EIN Klo?“ · „Storniert.“ · „Storniert.“',
    chiaraMeltdown:
      '„Hunderttausend Absagen? Wer hat das mit dem Klo geschrieben?“',
    stoneyLine: 'Stoney: „Ein Satz, Bruder. Ich hätt ein ganzes Kabel gebraucht.“'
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
      '„Trockenmauern am Vinschger Sonnenberg speichern tagsüber Wärme. In den Fugen wohnen Käfer, Grillen und Eidechsen.“',
    isTrue: true,
    rightFeedback:
      'Stimmt! Solange sie keiner verfugt.',
    wrongFeedback:
      'Doch, das stimmt! In den warmen Fugen wimmelt es. Noch einmal!'
  },
  {
    statement:
      '„Igel zahlen in Südtirol ab dem zweiten Lebensjahr Zweitwohnungssteuer auf ihren Laubhaufen.“',
    isTrue: false,
    rightFeedback:
      'Erfunden! Aber sag es nicht Elon Maus.',
    wrongFeedback:
      'Nein, erfunden. Noch! Probier es noch einmal.'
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
    tellTitle: 'Runde 1/3 · Stoney zwinkert.',
    stoneyTell: 'Zwinkern heißt: Er hat den Weli, den Schell-Sechser.',
    correctCard: 'weli',
    winLine: 'Stoney: „Der Weli. Eins zu null.“'
  },
  {
    tellTitle: 'Runde 2/3 · Stoney rümpft die Nase.',
    stoneyTell: 'Nase rümpfen heißt: Er hat den Max, den Herz-König.',
    correctCard: 'max',
    winLine: 'Stoney: „Der Max. Zwei zu null, Bruder.“'
  },
  {
    tellTitle: 'Runde 3/3 · Stoney schnalzt mit der Zunge.',
    stoneyTell: 'Schnalzen heißt: Er hat den Spitz, den Eichel-Siebener.',
    correctCard: 'spitze',
    winLine: 'Stoney: „Der Spitz. Das war’s.“'
  }
];

export const BIATHLON_COMMENTARY: readonly string[] = [
  '🎙️ Stoney: „Eins. Das Publikum tobt nicht. Es ist auch keins da.“',
  '🎙️ Stoney: „Zwei. Im Stadion wird es still. Vorher war es auch still.“',
  '🎙️ Stoney: „Drei. Ruhige Pfote. Keine Ahnung, woher.“',
  '🎙️ Stoney: „Vier. Jetzt nur nicht freuen. Liegt ihm ja.“',
  '🎙️ Stoney: „Fünf. Gold. Ich hab einen Zapfen im Auge, das ist alles.“'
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
    '„Überall die goldene Maus. Auf dem Deck, auf dem Müll, auf dem Müll vom Deck.“',
    '„Der SUV da unten kommt aus München. Vier Stunden Stau am Brenner, der Motor glüht noch. Wart kurz.“'
  ],
  pustertal: [
    '„Im Zelt spielt die Musikkapelle. Die hören dich nicht. Die hören nicht einmal sich.“',
    '„Da drüben gräbt Buddel Spencer. Er sagt, er ist im Zeitplan. Er sagt nicht, in welchem.“'
  ],
  eisacktal: [
    '„Keschtn, Sußer, Karten am Weinfass. Wenn uns keiner suchen würde, wär das ein Urlaub.“',
    '„Auf der A22 stehen sie wieder. Zwölf Kilometer warme Motoren. Man muss auch Nein sagen können.“'
  ],
  kaltern: [
    '„Fünfzig Wochen leer, und trotzdem brennt Licht. Da, eine Ape. Die wohnt wenigstens hier.“',
    '„Wenn sie sagt, der See ist geheim, dann ist er es ab morgen nicht mehr.“'
  ],
  meran: [
    '„Palmen. In den Alpen. Und oben am Pulverturm sitzt Elon Maus. … Du, wenn der was über mich sagt, frag zuerst mich.“',
    '„Der Zaun da blinkt wegen dir. Vierhundert Gramm, und schon ein Fall für die EU.“'
  ],
  vinschgau: [
    '„Keine Kamera, kein Schild, und die Heuschrecken springen einem ins Maul. Ich such noch den Fehler.“',
    '„Der Schienenersatzbus steht auch noch da. Den hat keiner ersetzt.“'
  ],
  reschensee: [
    '„Da vorn steht er. … Ich sag grad nichts.“',
    '„Der Oldtimer steht seit den Siebzigern da. Das Kabel lass ich ihm. Vielleicht.“'
  ]
};

/** Pure helper: returns whether a breathing-bar position [0..1] lands in Rosi's golden calm window. */
export function isInCalmBreathZone(phase01: number): boolean {
  return phase01 >= 0.56 && phase01 <= 0.96;
}
