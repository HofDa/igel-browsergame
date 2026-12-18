/**
 * Procedural bio-inspired animal speech synthesizer.
 *
 * Converts arbitrary text lines (and multi-speaker conversations) into expressive,
 * species-distinct vocalizations in pure Float32Array PCM using glottal harmonic
 * excitation, vocal-tract formant filters (F1/F2), consonant onset bursts, and
 * punctuation-driven prosody.
 */

export const animalVoiceRate = 24000;

export type AnimalVoiceId =
  | 'hedgehog'
  | 'dormouse'
  | 'wood_mouse'
  | 'owl'
  | 'fox'
  | 'badger'
  | 'dog'
  | 'frog'
  | 'blackbird'
  | 'moth'
  | 'cat'
  | 'marten'
  | 'hen'
  | 'sparrow'
  | 'snail'
  | 'bat'
  | 'mole'
  | 'marmot'
  | 'raven'
  | 'burying_beetle'
  | 'salamander'
  | 'lizard'
  | 'squirrel'
  | 'spider'
  | 'roe_deer'
  | 'boar'
  | 'hare'
  | 'hare_buck';

export type VoiceMood = 'neutral' | 'curious' | 'excited' | 'cautious' | 'sleepy' | 'warm';

type VowelKey = 'a' | 'e' | 'i' | 'o' | 'u' | 'ae' | 'oe' | 'ue';
type ConsonantClass = 'none' | 'plosive' | 'fricative' | 'nasal' | 'liquid';

export interface AnimalVoiceProfile {
  readonly id: AnimalVoiceId;
  readonly name: string;
  readonly characterHint: string;
  /** Base fundamental frequency in Hz. */
  readonly baseHz: number;
  /** Expressive pitch excursion as a fraction of baseHz. */
  readonly pitchRange: number;
  /** Vocal-tract formant scale (>1 smaller/brighter, <1 larger/deeper). */
  readonly tractScale: number;
  /** Typical syllable duration in seconds. */
  readonly syllableSec: number;
  /** Typical gap between syllables in seconds. */
  readonly gapSec: number;
  /** Harmonic rolloff exponent (higher = flutier/sweeter, lower = buzzier/richer). */
  readonly spectralTilt: number;
  /** Mix of formant-shaped vowel body vs pure fundamental whistle (0..1). */
  readonly formantMix: number;
  /** Band-limited breath noise blended into the vocal tract (0..1). */
  readonly breath: number;
  /** Subharmonic / gravelly vocal fry weight (0..1). */
  readonly growl: number;
  /** Amplitude-modulation pulse rate in Hz (e.g. frog croak / moth flutter). */
  readonly pulseHz: number;
  /** Depth of AM pulsing (0..1). */
  readonly pulseDepth: number;
  /** Natural vibrato rate in Hz. */
  readonly vibratoHz: number;
  /** Natural vibrato depth as a fraction of pitch. */
  readonly vibratoDepth: number;
  /** Species bias toward a consonant texture (0..1). */
  readonly onsetGain: number;
  /** Preferred vowel color bias (pulls formants slightly toward species signature). */
  readonly signatureVowel: VowelKey;
  /** Strength of signature vowel coloring (0..1). */
  readonly signaturePull: number;
  /** Output level normalization gain. */
  readonly gain: number;
  /** Sample line for previews. */
  readonly sampleLine: string;
}

export interface SyllableTiming {
  readonly startSec: number;
  readonly endSec: number;
  readonly charStart: number;
  readonly charEnd: number;
  readonly text: string;
  readonly stress: number;
}

export interface RenderedUtterance {
  readonly speaker: AnimalVoiceId;
  readonly text: string;
  readonly mood: VoiceMood;
  readonly sampleRate: number;
  readonly samples: Float32Array;
  readonly durationSec: number;
  readonly syllables: readonly SyllableTiming[];
}

export interface ConversationTurn {
  readonly speaker: AnimalVoiceId;
  readonly text: string;
  readonly mood?: VoiceMood;
  /** Optional stereo pan (-1 left .. +1 right). Defaults to alternating speakers. */
  readonly pan?: number;
  /** Extra beat after this turn in seconds. */
  readonly pauseAfterSec?: number;
}

export interface ConversationTurnTiming {
  readonly index: number;
  readonly speaker: AnimalVoiceId;
  readonly text: string;
  readonly mood: VoiceMood;
  readonly pan: number;
  readonly startSec: number;
  readonly endSec: number;
  readonly syllables: readonly SyllableTiming[];
}

export interface RenderedConversation {
  readonly sampleRate: number;
  readonly left: Float32Array;
  readonly right: Float32Array;
  readonly durationSec: number;
  readonly turns: readonly ConversationTurnTiming[];
}

const VOWEL_FORMANTS: Record<VowelKey, readonly [number, number, number, number]> = {
  // [F1 Hz, F2 Hz, Q1, Q2]
  a: [730, 1180, 4.5, 6.0],
  e: [520, 1840, 5.0, 6.5],
  i: [310, 2260, 5.2, 7.2],
  o: [470, 860, 4.8, 6.2],
  u: [330, 720, 5.0, 6.0],
  ae: [650, 1700, 4.8, 6.4],
  oe: [430, 1460, 4.8, 6.4],
  ue: [305, 1780, 5.2, 6.8]
};

export const ANIMAL_VOICES: Record<AnimalVoiceId, AnimalVoiceProfile> = {
  hedgehog: {
    id: 'hedgehog',
    name: 'Igel',
    characterHint: 'Igel Pop · warm & schnaufend',
    baseHz: 215,
    pitchRange: 0.24,
    tractScale: 1.08,
    syllableSec: 0.105,
    gapSec: 0.042,
    spectralTilt: 1.35,
    formantMix: 0.86,
    breath: 0.34,
    growl: 0.14,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 6.5,
    vibratoDepth: 0.014,
    onsetGain: 0.72,
    signatureVowel: 'u',
    signaturePull: 0.24,
    gain: 1.08,
    sampleLine: 'Pff… du schnaufst ja genau wie ich! Riechst du die Käfer unter dem Laub?'
  },
  dormouse: {
    id: 'dormouse',
    name: 'Haselmaus',
    characterHint: 'Rosi Haselhoff · verschlafen-fiepig',
    baseHz: 560,
    pitchRange: 0.34,
    tractScale: 1.48,
    syllableSec: 0.092,
    gapSec: 0.036,
    spectralTilt: 1.65,
    formantMix: 0.72,
    breath: 0.18,
    growl: 0.03,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 9.5,
    vibratoDepth: 0.02,
    onsetGain: 0.45,
    signatureVowel: 'i',
    signaturePull: 0.26,
    gain: 0.96,
    sampleLine: 'Ich rede nicht mit Leuten über hundertachtzig. Bring erst mal deinen Puls runter.'
  },
  wood_mouse: {
    id: 'wood_mouse',
    name: 'Waldmaus',
    characterHint: 'Elon Maus · visionär & hell',
    baseHz: 940,
    pitchRange: 0.38,
    tractScale: 1.78,
    syllableSec: 0.064,
    gapSec: 0.025,
    spectralTilt: 1.75,
    formantMix: 0.62,
    breath: 0.14,
    growl: 0,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 13,
    vibratoDepth: 0.018,
    onsetGain: 0.52,
    signatureVowel: 'i',
    signaturePull: 0.35,
    gain: 0.92,
    sampleLine: 'Das war kein Stolpern, das war ein erfolgreicher Testflug! Und mein Nuss-Depot wächst trotzdem!'
  },
  owl: {
    id: 'owl',
    name: 'Uhu',
    characterHint: 'Uhu Lindenberg · rund & beschwingt',
    baseHz: 182,
    pitchRange: 0.19,
    tractScale: 0.78,
    syllableSec: 0.185,
    gapSec: 0.075,
    spectralTilt: 2.15,
    formantMix: 0.58,
    breath: 0.28,
    growl: 0.06,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 5.2,
    vibratoDepth: 0.022,
    onsetGain: 0.24,
    signatureVowel: 'u',
    signaturePull: 0.55,
    gain: 1.05,
    sampleLine: 'Huu… wer huscht da so spät noch über die offene Wiese?'
  },
  fox: {
    id: 'fox',
    name: 'Rotfuchs',
    characterHint: 'keck & frech',
    baseHz: 355,
    pitchRange: 0.38,
    tractScale: 1.15,
    syllableSec: 0.088,
    gapSec: 0.038,
    spectralTilt: 0.95,
    formantMix: 0.92,
    breath: 0.26,
    growl: 0.26,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 8.5,
    vibratoDepth: 0.022,
    onsetGain: 0.78,
    signatureVowel: 'ae',
    signaturePull: 0.3,
    gain: 1.02,
    sampleLine: 'Na sowas, ein Stachelkneuel ganz allein? Der Wind steht heute günstig für mich!'
  },
  badger: {
    id: 'badger',
    name: 'Dachs',
    characterHint: 'Adi Dax · grantig & näselnd',
    baseHz: 126,
    pitchRange: 0.17,
    tractScale: 0.76,
    syllableSec: 0.145,
    gapSec: 0.056,
    spectralTilt: 0.85,
    formantMix: 0.94,
    breath: 0.22,
    growl: 0.44,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 4.5,
    vibratoDepth: 0.015,
    onsetGain: 0.58,
    signatureVowel: 'o',
    signaturePull: 0.36,
    gain: 1.12,
    sampleLine: 'Hmph. Bleib aus meinem Wurzelbau, Kleiner – diese Ecke grabe ich gerade um.'
  },
  dog: {
    id: 'dog',
    name: 'Hund',
    characterHint: 'Kläff Bezos · eifrig & geschäftig',
    baseHz: 185,
    pitchRange: 0.32,
    tractScale: 0.92,
    syllableSec: 0.115,
    gapSec: 0.045,
    spectralTilt: 1.08,
    formantMix: 0.9,
    breath: 0.24,
    growl: 0.22,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 6,
    vibratoDepth: 0.016,
    onsetGain: 0.68,
    signatureVowel: 'o',
    signaturePull: 0.28,
    gain: 1.08,
    sampleLine: 'Wuff! Ich hab klein angefangen, mit einem Buch neben der Hütte. Heute liefere ich alles bis zur Hecke!'
  },
  frog: {
    id: 'frog',
    name: 'Erdkröte',
    characterHint: 'Herbert Krötemeyer · nuschelnd & rhythmisch',
    baseHz: 235,
    pitchRange: 0.28,
    tractScale: 1.05,
    syllableSec: 0.118,
    gapSec: 0.055,
    spectralTilt: 0.82,
    formantMix: 0.94,
    breath: 0.09,
    growl: 0.18,
    pulseHz: 34,
    pulseDepth: 0.68,
    vibratoHz: 7,
    vibratoDepth: 0.012,
    onsetGain: 0.62,
    signatureVowel: 'a',
    signaturePull: 0.34,
    gain: 1.15,
    sampleLine: 'Mmhrrmm… der Winter ist nicht das Problem. Das Problem kommt erst im Frühling auf der Straße.'
  },
  blackbird: {
    id: 'blackbird',
    name: 'Amsel',
    characterHint: 'flötend & melodisch',
    baseHz: 1420,
    pitchRange: 0.34,
    tractScale: 1.65,
    syllableSec: 0.105,
    gapSec: 0.032,
    spectralTilt: 2.35,
    formantMix: 0.38,
    breath: 0.06,
    growl: 0,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 11.5,
    vibratoDepth: 0.018,
    onsetGain: 0.2,
    signatureVowel: 'e',
    signaturePull: 0.22,
    gain: 0.84,
    sampleLine: 'Hörst du den Wind in den Apfelbäumen? Gleich bricht die Dämmerung an!'
  },
  moth: {
    id: 'moth',
    name: 'Nachtfalter',
    characterHint: 'Falter White · luftig & zart',
    baseHz: 760,
    pitchRange: 0.28,
    tractScale: 1.72,
    syllableSec: 0.088,
    gapSec: 0.034,
    spectralTilt: 1.9,
    formantMix: 0.66,
    breath: 0.56,
    growl: 0,
    pulseHz: 23,
    pulseDepth: 0.34,
    vibratoHz: 12,
    vibratoDepth: 0.025,
    onsetGain: 0.58,
    signatureVowel: 'e',
    signaturePull: 0.28,
    gain: 1.12,
    sampleLine: 'Ich fliege und fliege, aber der Mond bleibt immer an derselben Laterne…'
  },
  cat: {
    id: 'cat',
    name: 'Katze',
    characterHint: 'Katzy Perry · schnurrend & schlau',
    baseHz: 420,
    pitchRange: 0.42,
    tractScale: 1.3,
    syllableSec: 0.11,
    gapSec: 0.04,
    spectralTilt: 1.2,
    formantMix: 0.84,
    breath: 0.3,
    growl: 0.08,
    pulseHz: 26,
    pulseDepth: 0.12,
    vibratoHz: 6,
    vibratoDepth: 0.03,
    onsetGain: 0.6,
    signatureVowel: 'ae',
    signaturePull: 0.34,
    gain: 1.0,
    sampleLine: 'Miau… so spät noch unterwegs, Kleiner? Ich sehe alles, was im Garten raschelt.'
  },
  marten: {
    id: 'marten',
    name: 'Steinmarder',
    characterHint: 'Marder Moroder · flink & disco-frech',
    baseHz: 470,
    pitchRange: 0.36,
    tractScale: 1.36,
    syllableSec: 0.07,
    gapSec: 0.028,
    spectralTilt: 1.0,
    formantMix: 0.86,
    breath: 0.24,
    growl: 0.18,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 9,
    vibratoDepth: 0.02,
    onsetGain: 0.82,
    signatureVowel: 'e',
    signaturePull: 0.26,
    gain: 1.0,
    sampleLine: 'Schnell, schnell! Unter dem Dach gibt es Eier, aber verrat es keinem!'
  },
  hen: {
    id: 'hen',
    name: 'Henne',
    characterHint: 'Hennifer Lopez · gackernd & nachtragend',
    baseHz: 390,
    pitchRange: 0.46,
    tractScale: 1.22,
    syllableSec: 0.08,
    gapSec: 0.05,
    spectralTilt: 1.05,
    formantMix: 0.8,
    breath: 0.2,
    growl: 0.1,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 7,
    vibratoDepth: 0.024,
    onsetGain: 0.86,
    signatureVowel: 'o',
    signaturePull: 0.3,
    gain: 1.0,
    sampleLine: 'Pock, pock! Kinder, bleibt im Stall, da draußen schleicht der Fuchs herum!'
  },
  sparrow: {
    id: 'sparrow',
    name: 'Spatz',
    characterHint: 'Käpt’n Jack Spatz · frech & zwitschernd',
    baseHz: 1050,
    pitchRange: 0.44,
    tractScale: 1.86,
    syllableSec: 0.058,
    gapSec: 0.022,
    spectralTilt: 1.7,
    formantMix: 0.6,
    breath: 0.1,
    growl: 0,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 14,
    vibratoDepth: 0.03,
    onsetGain: 0.6,
    signatureVowel: 'i',
    signaturePull: 0.36,
    gain: 0.94,
    sampleLine: 'Tschilp! Krümel unter der Bank! Wer zuerst kommt, frisst zuerst!'
  },
  snail: {
    id: 'snail',
    name: 'Schnecke',
    characterHint: 'Dalai Lahm · langsam & erleuchtet',
    baseHz: 300,
    pitchRange: 0.18,
    tractScale: 1.24,
    syllableSec: 0.16,
    gapSec: 0.07,
    spectralTilt: 1.45,
    formantMix: 0.82,
    breath: 0.36,
    growl: 0.02,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 4,
    vibratoDepth: 0.012,
    onsetGain: 0.4,
    signatureVowel: 'o',
    signaturePull: 0.28,
    gain: 1.04,
    sampleLine: 'Nur… keine… Eile… Der Salat… läuft mir… schon nicht… davon.'
  },
  bat: {
    id: 'bat',
    name: 'Fledermaus',
    characterHint: 'Fledi Mercury · hoch & flatternd',
    baseHz: 1180,
    pitchRange: 0.3,
    tractScale: 1.9,
    syllableSec: 0.06,
    gapSec: 0.024,
    spectralTilt: 1.8,
    formantMix: 0.58,
    breath: 0.3,
    growl: 0,
    pulseHz: 31,
    pulseDepth: 0.3,
    vibratoHz: 15,
    vibratoDepth: 0.03,
    onsetGain: 0.55,
    signatureVowel: 'i',
    signaturePull: 0.3,
    gain: 0.92,
    sampleLine: 'Ich höre die Mücken schon von Weitem. Komm, ich zeige dir, wo die Laterne brummt!'
  },
  mole: {
    id: 'mole',
    name: 'Maulwurf',
    characterHint: 'Buddel Spencer · brummelig & handfest',
    baseHz: 148,
    pitchRange: 0.14,
    tractScale: 0.82,
    syllableSec: 0.15,
    gapSec: 0.07,
    spectralTilt: 0.9,
    formantMix: 0.9,
    breath: 0.26,
    growl: 0.2,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 5,
    vibratoDepth: 0.016,
    onsetGain: 0.5,
    signatureVowel: 'u',
    signaturePull: 0.34,
    gain: 1.1,
    sampleLine: 'Runter von meiner Decke. Alles hier ist meins, bis einen Meter runter.'
  },
  marmot: {
    id: 'marmot',
    name: 'Alpenmurmeltier',
    characterHint: 'Bill Murmel · pfeifend & trocken',
    baseHz: 680,
    pitchRange: 0.34,
    tractScale: 1.42,
    syllableSec: 0.088,
    gapSec: 0.036,
    spectralTilt: 1.85,
    formantMix: 0.66,
    breath: 0.14,
    growl: 0.04,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 10.5,
    vibratoDepth: 0.022,
    onsetGain: 0.54,
    signatureVowel: 'i',
    signaturePull: 0.34,
    gain: 0.98,
    sampleLine: 'Pfiiiff! Zu zehnt in einem Loch, sechs Monate lang, dieselben Witze von Onkel Ferdl.'
  },
  raven: {
    id: 'raven',
    name: 'Kolkrabe',
    characterHint: 'Stefan Rabe · krächzend & bissig',
    baseHz: 142,
    pitchRange: 0.22,
    tractScale: 0.8,
    syllableSec: 0.132,
    gapSec: 0.052,
    spectralTilt: 0.78,
    formantMix: 0.94,
    breath: 0.22,
    growl: 0.48,
    pulseHz: 21,
    pulseDepth: 0.24,
    vibratoHz: 5.5,
    vibratoDepth: 0.016,
    onsetGain: 0.72,
    signatureVowel: 'o',
    signaturePull: 0.38,
    gain: 1.12,
    sampleLine: 'Krok! Für mich ist Winter Buffet. Und uns nennen sie Rabenmütter.'
  },
  burying_beetle: {
    id: 'burying_beetle',
    name: 'Totengräber',
    characterHint: 'Grab Pitt · schnarrend & eitel',
    baseHz: 320,
    pitchRange: 0.28,
    tractScale: 1.28,
    syllableSec: 0.104,
    gapSec: 0.044,
    spectralTilt: 1.12,
    formantMix: 0.84,
    breath: 0.24,
    growl: 0.12,
    pulseHz: 28,
    pulseDepth: 0.22,
    vibratoHz: 7.5,
    vibratoDepth: 0.018,
    onsetGain: 0.64,
    signatureVowel: 'a',
    signaturePull: 0.26,
    gain: 1.04,
    sampleLine: 'Bitte Abstand, keine Fotos. Hier wird nachhaltig beerdigt, von meiner Schokoladenseite.'
  },
  salamander: {
    id: 'salamander',
    name: 'Feuersalamander',
    characterHint: 'Salamandra Bullock · ruhig & uralt',
    baseHz: 260,
    pitchRange: 0.18,
    tractScale: 1.14,
    syllableSec: 0.145,
    gapSec: 0.06,
    spectralTilt: 1.55,
    formantMix: 0.82,
    breath: 0.28,
    growl: 0.04,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 4.8,
    vibratoDepth: 0.014,
    onsetGain: 0.38,
    signatureVowel: 'u',
    signaturePull: 0.28,
    gain: 1.04,
    sampleLine: 'Nicht anfassen, nicht ablecken. Ich habe zwanzig Winter überlebt und alle anderen gehen sehen.'
  },
  lizard: {
    id: 'lizard',
    name: 'Mauereidechse',
    characterHint: 'Echsl Rose · heiser & gedrosselt',
    baseHz: 380,
    pitchRange: 0.24,
    tractScale: 1.32,
    syllableSec: 0.14,
    gapSec: 0.062,
    spectralTilt: 1.05,
    formantMix: 0.8,
    breath: 0.42,
    growl: 0.2,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 5.2,
    vibratoDepth: 0.016,
    onsetGain: 0.56,
    signatureVowel: 'e',
    signaturePull: 0.26,
    gain: 1.05,
    sampleLine: 'Tagsüber bin ich auf dieser Mauer eine Legende. Nachts ist Rock ’n’ Roll pausiert.'
  },
  squirrel: {
    id: 'squirrel',
    name: 'Eichhörnchen',
    characterHint: 'Reinhold Eichhörner · keckernd & entschlossen',
    baseHz: 860,
    pitchRange: 0.36,
    tractScale: 1.68,
    syllableSec: 0.072,
    gapSec: 0.028,
    spectralTilt: 1.35,
    formantMix: 0.72,
    breath: 0.16,
    growl: 0.06,
    pulseHz: 24,
    pulseDepth: 0.18,
    vibratoHz: 11.5,
    vibratoDepth: 0.022,
    onsetGain: 0.82,
    signatureVowel: 'i',
    signaturePull: 0.3,
    gain: 0.96,
    sampleLine: 'Alle vierzehn Zirben, ohne Vorratsnetz! Und oben im Schnee hab ich die Spuren gesehen!'
  },
  spider: {
    id: 'spider',
    name: 'Kreuzspinne',
    characterHint: 'Jannik Spinner · präzise & trocken',
    baseHz: 620,
    pitchRange: 0.2,
    tractScale: 1.56,
    syllableSec: 0.078,
    gapSec: 0.032,
    spectralTilt: 1.5,
    formantMix: 0.7,
    breath: 0.44,
    growl: 0.04,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 9,
    vibratoDepth: 0.014,
    onsetGain: 0.78,
    signatureVowel: 'e',
    signaturePull: 0.26,
    gain: 1.02,
    sampleLine: 'Drei Sätze, kein Satzverlust. Im Herbst leg ich goldene Seide ab und gehe in Rente.'
  },
  roe_deer: {
    id: 'roe_deer',
    name: 'Reh',
    characterHint: 'Rehhanna · samtig & unbeeindruckt',
    baseHz: 300,
    pitchRange: 0.2,
    tractScale: 1.12,
    syllableSec: 0.15,
    gapSec: 0.06,
    spectralTilt: 1.6,
    formantMix: 0.86,
    breath: 0.34,
    growl: 0.03,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 4.6,
    vibratoDepth: 0.014,
    onsetGain: 0.4,
    signatureVowel: 'ae',
    signaturePull: 0.3,
    gain: 1.04,
    sampleLine: 'Ich schalte auf Sparflamme und sehe dabei gut aus. Das Grau ist Absicht.'
  },
  boar: {
    id: 'boar',
    name: 'Wildschwein',
    characterHint: 'Sau’l Goodman · grunzend & redselig',
    baseHz: 112,
    pitchRange: 0.26,
    tractScale: 0.72,
    syllableSec: 0.09,
    gapSec: 0.032,
    spectralTilt: 0.8,
    formantMix: 0.92,
    breath: 0.2,
    growl: 0.52,
    pulseHz: 18,
    pulseDepth: 0.16,
    vibratoHz: 5,
    vibratoDepth: 0.014,
    onsetGain: 0.7,
    signatureVowel: 'o',
    signaturePull: 0.34,
    gain: 1.12,
    sampleLine: 'Alles sau gut, Mann. Hattest du einen Unfall? Da ist Geld drin.'
  },
  hare: {
    id: 'hare',
    name: 'Feldhase',
    characterHint: 'Hasi Hilton · mondän & schlagfertig',
    baseHz: 330,
    pitchRange: 0.3,
    tractScale: 1.18,
    syllableSec: 0.095,
    gapSec: 0.04,
    spectralTilt: 1.32,
    formantMix: 0.88,
    breath: 0.24,
    growl: 0.05,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 6.4,
    vibratoDepth: 0.018,
    onsetGain: 0.62,
    signatureVowel: 'ae',
    signaturePull: 0.28,
    gain: 1.03,
    sampleLine: 'Wir daten, Schatz. Bau ist was für Kaninchen – ich hab Präsenz.'
  },
  hare_buck: {
    id: 'hare_buck',
    name: 'Feldhase (Rammler)',
    characterHint: 'Bad Bunny · forsch & raufbereit',
    baseHz: 228,
    pitchRange: 0.34,
    tractScale: 0.98,
    syllableSec: 0.088,
    gapSec: 0.036,
    spectralTilt: 1.02,
    formantMix: 0.9,
    breath: 0.26,
    growl: 0.19,
    pulseHz: 0,
    pulseDepth: 0,
    vibratoHz: 7.2,
    vibratoDepth: 0.02,
    onsetGain: 0.74,
    signatureVowel: 'a',
    signaturePull: 0.26,
    gain: 1.06,
    sampleLine: 'Hast du das gesehen? Linke Gerade! Runde vier – Apfelrinde ist Fine Dining.'
  }
};

export const ANIMAL_VOICE_IDS = Object.keys(ANIMAL_VOICES) as AnimalVoiceId[];

interface MoodParams {
  pitchMul: number;
  rangeMul: number;
  tempoMul: number;
  gainMul: number;
  breathAdd: number;
}

const MOOD_PARAMS: Record<VoiceMood, MoodParams> = {
  neutral: { pitchMul: 1.0, rangeMul: 1.0, tempoMul: 1.0, gainMul: 1.0, breathAdd: 0 },
  curious: { pitchMul: 1.07, rangeMul: 1.24, tempoMul: 1.04, gainMul: 1.0, breathAdd: 0.03 },
  excited: { pitchMul: 1.14, rangeMul: 1.42, tempoMul: 1.2, gainMul: 1.12, breathAdd: 0.02 },
  cautious: { pitchMul: 0.93, rangeMul: 0.72, tempoMul: 0.84, gainMul: 0.85, breathAdd: 0.14 },
  sleepy: { pitchMul: 0.88, rangeMul: 0.62, tempoMul: 0.74, gainMul: 0.82, breathAdd: 0.16 },
  warm: { pitchMul: 0.97, rangeMul: 1.08, tempoMul: 0.94, gainMul: 1.0, breathAdd: 0.05 }
};

interface ParsedSyllable {
  text: string;
  charStart: number;
  charEnd: number;
  onset: ConsonantClass;
  vowelStart: VowelKey;
  vowelEnd: VowelKey;
  wordInitial: boolean;
  wordFinal: boolean;
  phrasePosition: number; // 0..1 within current clause
  phraseEndPunct: '' | '.' | '?' | '!' | '…' | ',';
  pauseAfter: number; // multiplier of base gap
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function classifyConsonant(cluster: string): ConsonantClass {
  const c = cluster.toLowerCase();
  if (!c) return 'none';
  if (/(sch|ch|sh|th|ph|[fsvzßxh])/.test(c)) return 'fricative';
  if (/[ptkbdgcq]/.test(c)) return 'plosive';
  if (/[mn]/.test(c)) return 'nasal';
  if (/[lrwj]/.test(c)) return 'liquid';
  return 'none';
}

function mapVowelCluster(raw: string): readonly [VowelKey, VowelKey] {
  const v = raw.toLowerCase();
  if (v.startsWith('ei') || v.startsWith('ai') || v.startsWith('ey') || v.startsWith('ay')) return ['a', 'i'];
  if (v.startsWith('au')) return ['a', 'u'];
  if (v.startsWith('eu') || v.startsWith('äu')) return ['o', 'ue'];
  if (v.startsWith('ie')) return ['i', 'i'];
  if (v.startsWith('ä')) return ['ae', 'ae'];
  if (v.startsWith('ö')) return ['oe', 'oe'];
  if (v.startsWith('ü') || v.startsWith('y')) return ['ue', 'ue'];
  if (v.startsWith('a')) return ['a', 'a'];
  if (v.startsWith('e')) return ['e', 'e'];
  if (v.startsWith('i')) return ['i', 'i'];
  if (v.startsWith('o')) return ['o', 'o'];
  return ['u', 'u'];
}

/**
 * Splits German/English text into pronounceable syllable units with punctuation
 * and clause boundaries so prosody follows the actual written sentence.
 */
export function parseTextToSyllables(text: string): ParsedSyllable[] {
  const result: ParsedSyllable[] = [];
  const tokenRe = /([A-Za-zÄÖÜäöüß]+)|([.!?…,:;–—]+)/g;
  const tokens: Array<{ value: string; start: number; end: number; isWord: boolean }> = [];
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(text)) !== null) {
    tokens.push({
      value: match[0],
      start: match.index,
      end: match.index + match[0].length,
      isWord: Boolean(match[1])
    });
  }

  let clauseStartIdx = 0;

  const finalizeClause = (punct: ParsedSyllable['phraseEndPunct'], pauseMul: number) => {
    const count = result.length - clauseStartIdx;
    if (count <= 0) return;
    for (let i = 0; i < count; i++) {
      const syl = result[clauseStartIdx + i]!;
      syl.phrasePosition = count === 1 ? 1 : i / (count - 1);
      syl.phraseEndPunct = punct;
    }
    const last = result[result.length - 1]!;
    last.pauseAfter = Math.max(last.pauseAfter, pauseMul);
    clauseStartIdx = result.length;
  };

  const vowelRe = /(?:ei|ai|ey|ay|au|eu|äu|ie|[aeiouäöüy])+/gi;

  for (const token of tokens) {
    if (!token.isWord) {
      const p = token.value;
      if (p.includes('?')) finalizeClause('?', 5.8);
      else if (p.includes('!')) finalizeClause('!', 5.2);
      else if (p.includes('…') || p.includes('...')) finalizeClause('…', 6.5);
      else if (p.includes('.')) finalizeClause('.', 5.4);
      else if (/[,:;–—]/.test(p)) finalizeClause(',', 3.4);
      continue;
    }

    const word = token.value;
    const matches = [...word.matchAll(vowelRe)];
    if (matches.length === 0) {
      // Pure consonant interjection like "hmph", "pff", "psst", "brrr".
      const isFric = /[fshzß]/i.test(word);
      result.push({
        text: word,
        charStart: token.start,
        charEnd: token.end,
        onset: isFric ? 'fricative' : 'nasal',
        vowelStart: 'u',
        vowelEnd: 'u',
        wordInitial: true,
        wordFinal: true,
        phrasePosition: 0.5,
        phraseEndPunct: '',
        pauseAfter: 1.7
      });
      continue;
    }

    let cursor = 0;
    for (let s = 0; s < matches.length; s++) {
      const m = matches[s]!;
      const vStart = m.index!;
      const vEnd = vStart + m[0].length;
      const onsetStr = word.slice(cursor, vStart);
      const nextStart = s + 1 < matches.length ? matches[s + 1]!.index! : word.length;
      // Split consonant cluster between syllables: keep the last consonant as next onset.
      const codaEnd =
        s + 1 < matches.length
          ? Math.max(vEnd, nextStart - (nextStart - vEnd > 1 ? 1 : 0))
          : word.length;
      const [vs, ve] = mapVowelCluster(m[0]);
      result.push({
        text: word.slice(cursor, codaEnd),
        charStart: token.start + cursor,
        charEnd: token.start + codaEnd,
        onset: classifyConsonant(onsetStr),
        vowelStart: vs,
        vowelEnd: ve,
        wordInitial: s === 0,
        wordFinal: s === matches.length - 1,
        phrasePosition: 0.5,
        phraseEndPunct: '',
        pauseAfter: s === matches.length - 1 ? 1.8 : 1.0
      });
      cursor = codaEnd;
    }
  }

  finalizeClause('.', 1.0);
  return result;
}

class BandpassResonator {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;

  tune(freqHz: number, q: number, sampleRate: number): void {
    const clamped = Math.max(160, Math.min(sampleRate * 0.43, freqHz));
    const w0 = (Math.PI * 2 * clamped) / sampleRate;
    const sinW = Math.sin(w0);
    const cosW = Math.cos(w0);
    const alpha = sinW / (2 * Math.max(1.2, q));
    const invA0 = 1 / (1 + alpha);
    this.b0 = alpha * invA0;
    this.b2 = -alpha * invA0;
    this.a1 = -2 * cosW * invA0;
    this.a2 = (1 - alpha) * invA0;
  }

  process(x: number): number {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/**
 * Renders one spoken utterance for a single animal species.
 */
export function renderUtterance(
  speaker: AnimalVoiceId,
  text: string,
  options?: { mood?: VoiceMood; seed?: number; pitchShift?: number }
): RenderedUtterance {
  const profile = ANIMAL_VOICES[speaker];
  const mood = options?.mood ?? 'neutral';
  const moodCfg = MOOD_PARAMS[mood];
  const pitchShift = options?.pitchShift ?? 1;
  const rand = mulberry32(options?.seed ?? hashSeed(`${speaker}|${mood}|${text}`));
  const parsed = parseTextToSyllables(text);
  const sr = animalVoiceRate;
  const tau = Math.PI * 2;

  if (parsed.length === 0) {
    return {
      speaker,
      text,
      mood,
      sampleRate: sr,
      samples: new Float32Array(Math.ceil(sr * 0.08)),
      durationSec: 0.08,
      syllables: []
    };
  }

  // Schedule syllable timing first so we know exact total length.
  interface ScheduledSyllable extends ParsedSyllable {
    startSec: number;
    durationSec: number;
    pitchStart: number;
    pitchMid: number;
    pitchEnd: number;
    stress: number;
  }

  const scheduled: ScheduledSyllable[] = [];
  let cursorSec = 0.02;

  for (let i = 0; i < parsed.length; i++) {
    const s = parsed[i]!;
    const jitterDur = 0.9 + rand() * 0.2;
    const isFinalInClause = s.phrasePosition >= 0.99;
    const finalStretch =
      isFinalInClause && s.phraseEndPunct === '…'
        ? 1.45
        : isFinalInClause && (s.phraseEndPunct === '?' || s.phraseEndPunct === '!')
          ? 1.22
          : isFinalInClause
            ? 1.14
            : 1.0;

    // Short monosyllables feel slightly punchier; multi-syllable interiors run a touch faster.
    const wordShape = s.wordInitial ? 1.06 : s.wordFinal ? 1.02 : 0.88;
    const durationSec = Math.max(
      0.036,
      (profile.syllableSec / moodCfg.tempoMul) * jitterDur * finalStretch * wordShape
    );

    // Prosody arc: gentle rise early, gradual declination, punctuated ending.
    const p = s.phrasePosition;
    let intonation = 0.12 * Math.sin(Math.PI * Math.min(1, p * 1.15)) - 0.14 * p;
    if (s.wordInitial) intonation += 0.08;
    intonation += (rand() - 0.5) * 0.18;

    let contourEndDelta = -0.08;
    if (s.phraseEndPunct === '?' && p > 0.65) {
      const ramp = (p - 0.65) / 0.35;
      intonation += 0.22 * ramp;
      contourEndDelta = 0.24 + 0.26 * ramp;
    } else if (s.phraseEndPunct === '!' && p > 0.55) {
      intonation += 0.22;
      contourEndDelta = 0.06;
    } else if (s.phraseEndPunct === '…' && p > 0.5) {
      intonation -= 0.18 * (p - 0.5);
      contourEndDelta = -0.22;
    } else if (s.phraseEndPunct === ',' && isFinalInClause) {
      contourEndDelta = 0.09;
    } else if (isFinalInClause) {
      intonation -= 0.1;
      contourEndDelta = -0.18;
    }

    const base = profile.baseHz * moodCfg.pitchMul * pitchShift;
    const range = profile.pitchRange * moodCfg.rangeMul;
    const center = base * (1 + intonation * range);
    const onsetScoop = s.onset === 'plosive' ? 0.07 : s.onset === 'fricative' ? 0.04 : -0.05;
    const pitchStart = Math.max(70, center * (1 + onsetScoop * range));
    const pitchMid = Math.max(70, center * (1 + (0.06 + (rand() - 0.5) * 0.08) * range));
    const pitchEnd = Math.max(70, center * (1 + contourEndDelta * range));

    const stress =
      (s.wordInitial ? 1.0 : 0.84) *
      (s.phraseEndPunct === '!' ? 1.12 : s.phraseEndPunct === '…' && p > 0.6 ? 0.78 : 1.0) *
      (0.92 + rand() * 0.16);

    scheduled.push({
      ...s,
      startSec: cursorSec,
      durationSec,
      pitchStart,
      pitchMid,
      pitchEnd,
      stress
    });

    const gapJitter = 0.85 + rand() * 0.3;
    const gap = (profile.gapSec / moodCfg.tempoMul) * s.pauseAfter * gapJitter;
    cursorSec += durationSec + gap;
  }

  const totalSec = cursorSec + 0.08;
  const out = new Float32Array(Math.ceil(totalSec * sr));
  const sigFormant = VOWEL_FORMANTS[profile.signatureVowel];
  const breathLevel = Math.min(0.85, profile.breath + moodCfg.breathAdd);

  // Synthesize each syllable into the output buffer.
  for (const syl of scheduled) {
    const startIdx = Math.round(syl.startSec * sr);
    const count = Math.round(syl.durationSec * sr);
    const f1Res = new BandpassResonator();
    const f2Res = new BandpassResonator();
    const onsetRes = new BandpassResonator();

    const startF = VOWEL_FORMANTS[syl.vowelStart];
    const endF = VOWEL_FORMANTS[syl.vowelEnd];
    const blendSig = (val: number, sig: number) => val * (1 - profile.signaturePull) + sig * profile.signaturePull;

    const f1Start = blendSig(startF[0], sigFormant[0]) * profile.tractScale;
    const f2Start = blendSig(startF[1], sigFormant[1]) * profile.tractScale;
    const f1End = blendSig(endF[0], sigFormant[0]) * profile.tractScale;
    const f2End = blendSig(endF[1], sigFormant[1]) * profile.tractScale;
    const q1 = startF[2];
    const q2 = startF[3];

    // Consonant onset burst placed immediately at syllable head.
    const onsetSec =
      syl.onset === 'fricative'
        ? Math.min(0.042, syl.durationSec * 0.34)
        : syl.onset === 'plosive'
          ? Math.min(0.02, syl.durationSec * 0.2)
          : syl.onset === 'nasal'
            ? Math.min(0.026, syl.durationSec * 0.24)
            : 0;
    const onsetCount = Math.round(onsetSec * sr);
    if (onsetCount > 0 && profile.onsetGain > 0.01) {
      const onsetFreq =
        syl.onset === 'fricative'
          ? 2400 * Math.min(1.6, profile.tractScale)
          : syl.onset === 'plosive'
            ? 1450 * Math.min(1.5, profile.tractScale)
            : 420 * profile.tractScale;
      const onsetQ = syl.onset === 'nasal' ? 4.5 : 1.6;
      onsetRes.tune(onsetFreq, onsetQ, sr);
      for (let i = 0; i < onsetCount; i++) {
        const idx = startIdx + i;
        if (idx >= out.length) break;
        const u = i / onsetCount;
        const env = Math.sin(Math.PI * u) ** (syl.onset === 'plosive' ? 0.6 : 1.1);
        const burst = onsetRes.process(rand() * 2 - 1);
        const amp =
          profile.onsetGain *
          syl.stress *
          moodCfg.gainMul *
          (syl.onset === 'fricative' ? 0.36 : syl.onset === 'plosive' ? 0.42 : 0.24);
        out[idx] = out[idx]! + burst * env * amp;
      }
    }

    // Main voiced syllable body (overlaps gently with the tail of the onset).
    const bodyOffset = Math.round(onsetCount * 0.45);
    const bodyCount = Math.max(32, count - Math.round(onsetCount * 0.3));
    let phase = rand() * tau;
    let subPhase = phase * 0.5;
    let breathLp = 0;

    // Retune formants every 16 samples (~0.67 ms) for smooth vowel glides at low CPU cost.
    for (let i = 0; i < bodyCount; i++) {
      const idx = startIdx + bodyOffset + i;
      if (idx >= out.length) break;
      const u = i / bodyCount;
      const t = i / sr;

      if ((i & 15) === 0) {
        const glide = u * u * (3 - 2 * u);
        f1Res.tune(f1Start + (f1End - f1Start) * glide, q1, sr);
        f2Res.tune(f2Start + (f2End - f2Start) * glide, q2, sr);
      }

      // Quadratic Bezier pitch contour across the syllable.
      const inv = 1 - u;
      let hz = inv * inv * syl.pitchStart + 2 * inv * u * syl.pitchMid + u * u * syl.pitchEnd;
      hz *= 1 + profile.vibratoDepth * Math.sin(tau * profile.vibratoHz * t);
      const step = (tau * hz) / sr;
      phase += step;
      subPhase += step * 0.5;

      // Band-limited warm glottal source.
      let source = Math.sin(phase);
      const maxHarm = Math.min(11, Math.floor((sr * 0.4) / Math.max(80, hz)));
      for (let h = 2; h <= maxHarm; h++) {
        const nyqFade = Math.min(1, (sr * 0.42 - h * hz) / 1400);
        if (nyqFade <= 0) break;
        source += (nyqFade / Math.pow(h, profile.spectralTilt)) * Math.sin(h * phase);
      }
      if (profile.growl > 0.01) {
        source += profile.growl * 0.42 * Math.sin(subPhase + 0.35 * Math.sin(phase));
      }

      // Filtered breath texture blended into the vocal tract.
      const white = rand() * 2 - 1;
      breathLp += 0.24 * (white - breathLp);
      const exc = source * (1 - breathLevel * 0.45) + breathLp * breathLevel * 1.15;

      const f1Out = f1Res.process(exc);
      const f2Out = f2Res.process(exc);
      const shaped = f1Out * 1.45 + f2Out * 1.05;
      const fundamental = Math.sin(phase) * 0.55 + Math.sin(phase * 2) * 0.11;
      let voice = shaped * profile.formantMix + fundamental * (1 - profile.formantMix);

      // Optional pulsatile modulation (frog croak / moth flutter).
      if (profile.pulseHz > 0 && profile.pulseDepth > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(tau * profile.pulseHz * t);
        voice *= 1 - profile.pulseDepth + profile.pulseDepth * Math.pow(pulse, 1.35);
      }

      // Smooth rounded envelope (fast friendly rise, gentle tail).
      const attack = Math.min(1, u / 0.14);
      const release = Math.min(1, (1 - u) / 0.28);
      const env = Math.pow(attack, 0.75) * Math.pow(release, 0.9);

      out[idx] = out[idx]! + voice * env * 0.65 * profile.gain * syl.stress * moodCfg.gainMul;
    }
  }

  // Normalize active speech loudness so quiet breathy/resonant species match brighter ones.
  let activeSq = 0;
  let activeCount = 0;
  let maxAbs = 0;
  for (let i = 0; i < out.length; i++) {
    const a = Math.abs(out[i]!);
    if (a > maxAbs) maxAbs = a;
    if (a > 0.008) {
      activeSq += a * a;
      activeCount++;
    }
  }
  const activeRms = activeCount > 0 ? Math.sqrt(activeSq / activeCount) : 0;
  const targetRms = 0.21 * moodCfg.gainMul;
  const scale = activeRms > 1e-4 ? Math.min(3.2, targetRms / activeRms, 0.92 / Math.max(0.05, maxAbs)) : 1;

  // Soft-clip and enforce zero endpoints so looping/chaining never clicks.
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.tanh(out[i]! * scale * 1.1) * 0.9;
  }
  const edge = Math.min(64, Math.floor(out.length / 4));
  for (let i = 0; i < edge; i++) {
    const w = i / edge;
    out[i] = out[i]! * w;
    out[out.length - 1 - i] = out[out.length - 1 - i]! * w;
  }
  out[0] = 0;
  out[out.length - 1] = 0;

  const syllables: SyllableTiming[] = scheduled.map(s => ({
    startSec: s.startSec,
    endSec: s.startSec + s.durationSec,
    charStart: s.charStart,
    charEnd: s.charEnd,
    text: s.text,
    stress: s.stress
  }));

  return {
    speaker,
    text,
    mood,
    sampleRate: sr,
    samples: out,
    durationSec: out.length / sr,
    syllables
  };
}

/**
 * Renders a multi-animal back-and-forth conversation into a stereo PCM mix
 * with exact per-turn and per-syllable timing for synced speech bubbles.
 */
export function renderConversation(turns: readonly ConversationTurn[]): RenderedConversation {
  const sr = animalVoiceRate;
  const rendered: Array<{
    utterance: RenderedUtterance;
    pan: number;
    startSec: number;
    endSec: number;
  }> = [];

  // Assign stable left/right stereo spots by order of first speaker appearance.
  const speakerPan = new Map<AnimalVoiceId, number>();
  const defaultPans = [-0.46, 0.46, 0.0, -0.28, 0.28];

  let cursorSec = 0.06;
  for (let i = 0; i < turns.length; i++) {
    const turn = turns[i]!;
    if (!speakerPan.has(turn.speaker)) {
      speakerPan.set(turn.speaker, defaultPans[speakerPan.size % defaultPans.length]!);
    }
    const pan = turn.pan ?? speakerPan.get(turn.speaker)!;
    const utterance = renderUtterance(turn.speaker, turn.text, { mood: turn.mood ?? 'neutral' });
    const startSec = cursorSec;
    const endSec = startSec + utterance.durationSec;
    rendered.push({ utterance, pan, startSec, endSec });
    cursorSec = endSec + (turn.pauseAfterSec ?? 0.34);
  }

  const totalSamples = Math.max(1, Math.ceil((cursorSec + 0.14) * sr));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  for (const item of rendered) {
    const offset = Math.round(item.startSec * sr);
    const angle = ((Math.max(-1, Math.min(1, item.pan)) + 1) * Math.PI) / 4;
    const gL = Math.cos(angle);
    const gR = Math.sin(angle);
    const src = item.utterance.samples;
    for (let i = 0; i < src.length && offset + i < totalSamples; i++) {
      const s = src[i]!;
      left[offset + i] = left[offset + i]! + s * gL;
      right[offset + i] = right[offset + i]! + s * gR;
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i]!);
    right[i] = Math.tanh(right[i]!);
  }
  left[0] = 0;
  right[0] = 0;
  left[totalSamples - 1] = 0;
  right[totalSamples - 1] = 0;

  const turnTimings: ConversationTurnTiming[] = rendered.map((item, index) => ({
    index,
    speaker: item.utterance.speaker,
    text: item.utterance.text,
    mood: item.utterance.mood,
    pan: item.pan,
    startSec: item.startSec,
    endSec: item.endSec,
    syllables: item.utterance.syllables.map(s => ({
      ...s,
      startSec: s.startSec + item.startSec,
      endSec: s.endSec + item.startSec
    }))
  }));

  return {
    sampleRate: sr,
    left,
    right,
    durationSec: totalSamples / sr,
    turns: turnTimings
  };
}

export interface SampleConversation {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly turns: readonly ConversationTurn[];
}

export const SAMPLE_CONVERSATIONS: readonly SampleConversation[] = [
  {
    id: 'rosi_apple',
    title: 'Am Apfelbaum',
    subtitle: 'Igel & Haselmaus',
    turns: [
      { speaker: 'dormouse', mood: 'cautious', text: 'Stopp! Ich rede nicht mit Leuten über hundertachtzig.' },
      { speaker: 'hedgehog', mood: 'warm', text: 'Zwanzig Gramm Maus schicken mich in eine Atemübung.' },
      { speaker: 'dormouse', mood: 'curious', text: 'Na bitte, geht doch. Du siehst jetzt fast aus wie tot.' },
      { speaker: 'hedgehog', mood: 'excited', text: 'Danke. Glaube ich. War vorhin eins meiner Geschwister hier?' }
    ]
  },
  {
    id: 'pippa_waal',
    title: 'Am Bewässerungsgraben',
    subtitle: 'Waldmaus & Igel',
    turns: [
      { speaker: 'wood_mouse', mood: 'excited', text: 'Mmpf! Das Wasser steigt! Mein Nuss-Depot ist in Gefahr!' },
      { speaker: 'hedgehog', mood: 'curious', text: 'Lass einfach die Nuss los, Elon Maus, dann kannst du springen.' },
      { speaker: 'wood_mouse', mood: 'excited', text: 'Niemals! Zeig mir jeden Stein, das wird ein historischer Testflug!' }
    ]
  },
  {
    id: 'pond_dusk',
    title: 'Abendtratsch am Teich',
    subtitle: 'Amsel, Erdkröte & Nachtfalter',
    turns: [
      { speaker: 'blackbird', mood: 'warm', text: 'Die Sonne sinkt hinter die Lärchen. Zeit für das letzte Lied!' },
      { speaker: 'frog', mood: 'neutral', text: 'Mmhrrmm… für mich fängt die Nacht gerade erst an.' },
      { speaker: 'moth', mood: 'sleepy', text: 'Vorsicht vor der hellen Lampe am Weg… die dreht mir den Kopf.' }
    ]
  },
  {
    id: 'forest_edge',
    title: 'Nachtwache am Waldrand',
    subtitle: 'Rotfuchs, Dachs & Uhu',
    turns: [
      { speaker: 'fox', mood: 'curious', text: 'Na, alter Brummbär, wieder nach Wurzeln am Graben?' },
      { speaker: 'badger', mood: 'cautious', text: 'Hmph. Und du schleichst schon wieder gegen den Wind.' },
      { speaker: 'owl', mood: 'neutral', text: 'Huu… still, ihr beiden. Unten im Laub raschelt etwas.' }
    ]
  }
];
