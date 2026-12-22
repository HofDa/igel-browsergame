/** „Nur ich und die Berge“: the influencer, the camera and the turnstile on the Seceda. Words and rules, no drawing. */
import type { DialogueBeat } from './QuestSystem';

export const SECEDA_QUEST = 'sq_seceda_foto';
/** Where things stand on the meadow: the turnstile is walked under, Chiara poses beyond it. */
export const TURNSTILE = { x: 11470, y: 266 } as const;
export const CHIARA_SPOT = { x: 11604, y: 270 } as const;
export const MONROE_SPOT = { x: 11512, y: 276 } as const;
export const QUEUE_SPOTS = [11424, 11384, 11342, 11304] as const;

const CHIARA = 'Chiara Pfauragni', MONROE = 'Murmel Monroe';

/** Chats with the waiting line, one per visit. */
export const QUEUE_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: 'Platz 37', text: 'Wir stehen seit sechs Uhr früh.', mood: 'smug' },
    { who: 'Ich', text: 'Wofür?', mood: 'dry' },
    { who: 'Platz 37', text: 'Für das Foto.', mood: 'smug' },
    { who: 'Ich', text: 'Von was?', mood: 'dry' },
    { who: 'Platz 37', text: 'Das sehen wir dann.', mood: 'chill' }
  ],
  [
    { who: 'Platz 38', text: 'Außen herum geht übrigens ein Gratisweg.', mood: 'smug' },
    { who: 'Ich', text: 'Und warum stehst du dann hier?', mood: 'dry' },
    { who: 'Platz 38', text: 'Weil hier eine Schlange ist. Da muss es gut sein.', mood: 'smug' }
  ],
  [
    { who: 'Platz 39', text: 'Machst du kurz eins von mir und dem Drehkreuz? Nein, ohne den Berg. Der stört.', mood: 'smug' },
    { who: 'Stoney', text: 'Bruder, morgen steht hier ein Drehkreuz fürs Drehkreuz.', mood: 'chill' }
  ]
];

/** What the owner of the meadow says once it is quiet again. */
export const MONROE_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: MONROE, text: 'Keine Schlange, kein Umsatz. So gut ist es noch nie gelaufen.', mood: 'smug' },
    { who: 'Ich', text: 'Und das Drehkreuz?', mood: 'dry' },
    { who: MONROE, text: 'Bleibt stehen. Falls ich einmal Heimweh nach Ärger habe.', mood: 'chill' }
  ],
  [
    { who: MONROE, text: 'Bitte nicht füttern. Müsliriegel machen uns krank. Und zutraulich. Das ist schlimmer.', mood: 'dry' },
    { who: 'Ich', text: 'Keine Sorge. Ich hätte eh keinen hergegeben.', mood: 'dry' }
  ]
];

/** Chiara hands over the camera. */
export const CHIARA_ASKS: readonly DialogueBeat[] = [
  { who: CHIARA, text: 'STOPP! Raus aus dem Bild! Ich bin hier GANZ allein mit der Natur!', mood: 'alert' },
  { who: 'Ich', text: 'Ich bin die Natur.', mood: 'dry' },
  { who: CHIARA, text: 'Süß. Hast du Daumen? Mein Kameramann sitzt noch im Tal, sein Timeslot ist erst um 21:30. Du drückst ab. Nur ich und die Berge. Der Filter heißt „Einsamkeit“.', mood: 'smug' },
  { who: 'Stoney', text: 'Und was zahlst du?', mood: 'chill' },
  { who: CHIARA, text: 'Reichweite.', mood: 'smug' },
  { who: 'Ich', text: 'Davon kommt man nicht durch den Winter.', mood: 'dry' },
  { who: 'Stoney', text: 'Nimm die Kamera, Bruder. Alles, was du knipst, geht live an 4,2 Millionen. Und niemand hat gesagt, wohin du zielen sollst.', mood: 'chill' }
];

/** After the third true picture. Where she flees to depends on whether the lake is burnt already. */
export function chiaraLeaves(lakeDone: boolean): readonly DialogueBeat[] {
  return [
    { who: CHIARA, text: 'Elf Zuschauer. Zehn sind Bots. Eine ist meine Mama.', mood: 'alert' },
    { who: 'Ich', text: 'Jetzt bist du wirklich allein mit der Natur. Gern geschehen.', mood: 'dry' },
    {
      who: CHIARA,
      text: lakeDone
        ? 'Erst der See, jetzt der Berg! Ihr seid SO un-aesthetic! Ich zieh weiter. Nach Ibiza!'
        : 'Ihr seid SO un-aesthetic! Ich zieh weiter an den Kalterer See. Der ist noch TOTAL geheim!',
      mood: 'alert'
    }
  ];
}

export type PhotoTruth = 'queue' | 'turnstile' | 'contract';
export type PhotoSubject = PhotoTruth | 'chiara' | 'stoney' | 'mountain';

/** The strip of meadow in front of the camera, in picture pixels, and how much of it fits into one photo. */
export const PHOTO_WORLD = 760;
export const PHOTO_WIDTH = 208;
export const PHOTO_HEIGHT = 150;

export const PHOTO_SPOTS: Record<Exclude<PhotoSubject, 'mountain'>, number> = {
  queue: 92, turnstile: 196, chiara: 450, contract: 544, stoney: 668
};

export const PHOTO_LABELS: Record<PhotoSubject, string> = {
  queue: 'Die Warteschlange',
  turnstile: 'Das Drehkreuz ohne Zaun',
  chiara: 'Chiara und die Berge',
  contract: 'Die offene Handtasche',
  stoney: 'Stoney, frisch gekämmt',
  mountain: 'Nur Berg'
};

interface PhotoReaction { chiara: string; chat: string }

const REACTIONS: Record<PhotoTruth, PhotoReaction> = {
  queue: { chiara: 'Was war da drauf?! Das sind … meine engsten Freunde!', chat: 'Ist das die Seceda oder die Sicherheitskontrolle in München?' },
  turnstile: { chiara: 'Das ist Kunst! Das gehört zum Berg!', chat: 'Eine Tür auf einer Wiese. Fünf Euro. Ich storniere.' },
  contract: { chiara: 'Das ist PRIVAT! Finger weg von meiner Tasche!', chat: '‚Honorar: ein Geheimtipp pro Woche.‘ Unterschrift: eine goldene Maus. #Werbung' }
};

/** The picture she wants never is the picture she wants. */
const RETAKES: readonly PhotoReaction[] = [
  { chiara: 'Nochmal. Ich hab geblinzelt.', chat: 'So einsam! 😍 Wo ist das? Ich buche!' },
  { chiara: 'Nochmal. Der Berg schaut komisch.', chat: 'Ganz allein da oben. Ich komme mit 14 Freundinnen!' },
  { chiara: 'Nochmal. Kannst du den Wind wegmachen?', chat: 'Gibt es dort Parkplätze für Busse?' },
  { chiara: 'Aufnahme 48. Das Licht war bei Aufnahme 3 besser.', chat: 'Wer fotografiert da eigentlich, wenn sie allein ist?' }
];

const ASIDE: Record<'stoney' | 'mountain', PhotoReaction> = {
  stoney: { chiara: 'Wer ist DAS denn?', chat: 'Süß, ein Wiesel!' },
  mountain: { chiara: 'Da bin ICH ja gar nicht drauf!', chat: 'Endlich einmal ein schönes Bild.' }
};

/** What a photo taken with its middle at `x` shows. Whatever Chiara wanted to hide wins. */
export function photoSubject(x: number): PhotoSubject {
  let best: PhotoSubject = 'mountain', bestD = 62;
  for (const [subject, at] of Object.entries(PHOTO_SPOTS) as [PhotoSubject, number][]) {
    // The bag stands next to her: it takes less to get it into the picture than to get her out of it.
    const d = Math.abs(at - x) - (subject === 'chiara' ? 0 : 6);
    if (d < bestD) {
      best = subject;
      bestD = d;
    }
  }
  return best;
}

export const isTruth = (s: PhotoSubject): s is PhotoTruth => s in REACTIONS;

/** One live session with the camera: three true pictures end it. */
export class PhotoSession {
  public readonly found: PhotoTruth[] = [];
  public viewers = 4_200_000;
  private retakes = 0;

  public get done(): boolean {
    return this.found.length === 3;
  }

  public shoot(x: number): PhotoReaction & { subject: PhotoSubject; isNew: boolean } {
    const subject = photoSubject(x);
    if (!isTruth(subject)) {
      if (subject !== 'chiara') return { subject, isNew: false, ...ASIDE[subject] };
      if (!this.done) this.viewers += 100_000;
      return { subject, isNew: false, ...RETAKES[Math.min(this.retakes++, RETAKES.length - 1)]! };
    }
    const isNew = !this.found.includes(subject);
    if (isNew) {
      this.found.push(subject);
      this.viewers = [1_900_000, 312_000, 11][this.found.length - 1]!;
    }
    return { subject, isNew, ...REACTIONS[subject] };
  }
}

export const viewerText = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace('.', ',')} Mio.` : n.toLocaleString('de-DE');
