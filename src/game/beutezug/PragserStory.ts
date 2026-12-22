/** „Boot neun, bitte zurück“: the queue, the swan, a borrowed boat and the door under the Seekofel. Words, places and rules. */
import type { DialogueBeat } from './QuestSystem';

export const PRAGS_QUEST = 'sq_pragser_boot';

// --- The lake ---

/** A squarish bowl: straight along the rock in the north, round towards the road. */
const LAKE = { x: 13855, half: 385, top: 186, flat: 205, depth: 335 } as const;
export const LAKE_LEFT = LAKE.x - LAKE.half;
export const LAKE_RIGHT = LAKE.x + LAKE.half;
export const LAKE_TOP = LAKE.top;

/** 0 in the middle, 1 on the shore. `grow` moves the shore outwards by that many pixels. */
export function lakeness(x: number, y: number, grow = 0): number {
  const u = Math.abs(x - LAKE.x) / (LAKE.half + grow), v = Math.max(0, y - LAKE.flat) / (LAKE.depth + grow);
  return u ** 3.2 + v ** 2.2;
}

/** How far south the water reaches at x; `level` picks a line inside (< 1) or outside (> 1) the shore. Null beside the lake. */
export function lakeEdgeY(x: number, level = 1): number | null {
  const rest = level - (Math.abs(x - LAKE.x) / LAKE.half) ** 3.2;
  return rest <= 0 ? null : LAKE.flat + LAKE.depth * rest ** (1 / 2.2);
}

export const inLake = (x: number, y: number, grow = 0): boolean => y < LAKE.flat + LAKE.depth + grow && lakeness(x, y, grow) < 1;

/** The point on the shoreline (moved by `grow`) nearest to one close to it. */
function toShoreline(x: number, y: number, grow: number): { x: number; y: number } {
  for (let i = 0; i < 8; i++) {
    const e = 0.5, f = lakeness(x, y, grow) - 1;
    if (Math.abs(f) < 0.002) break;
    const gx = (lakeness(x + e, y, grow) - lakeness(x - e, y, grow)) / (2 * e), gy = (lakeness(x, y + e, grow) - lakeness(x, y - e, grow)) / (2 * e);
    const g = gx * gx + gy * gy;
    if (g < 1e-9) break;
    x -= (f * gx) / g;
    y -= (f * gy) / g;
  }
  return { x, y };
}

/** The jetty runs out into the lake; it is the only place where paws stay dry above the water. */
export const JETTY = { x: 13680, half: 13, end: 462, foot: 536 } as const;

/** Swimming is not allowed, and at fourteen degrees nobody asks twice. */
export function dryFeet(x: number, y: number): { x: number; y: number } {
  if (!inLake(x, y, 4)) return { x, y };
  if (y >= JETTY.end && Math.abs(x - JETTY.x) <= JETTY.half) return { x, y };
  // Off the side of the jetty: back onto the planks.
  if (y >= JETTY.end - 8 && Math.abs(x - JETTY.x) < JETTY.half + 9 && inLake(x, y, -14)) {
    return { x: Math.max(JETTY.x - JETTY.half, Math.min(JETTY.x + JETTY.half, x)), y: Math.max(JETTY.end, y) };
  }
  if (lakeness(x, y) < 0.3) return { x: JETTY.x, y: JETTY.end + 14 };
  return toShoreline(x, y, 4);
}

export const BOATHOUSE = { x: 13892, y: 548 } as const;

/** Where a boat can be: off the shore by half its length, clear of the rock and of the boathouse. */
export function afloat(x: number, y: number): { x: number; y: number } {
  for (let i = 0; i < 2; i++) {
    y = Math.max(214, y);
    if (!inLake(x, y, -44)) ({ x, y } = toShoreline(x, y, -44));
    const side = 122 - Math.abs(x - BOATHOUSE.x), up = y - 432;
    if (side <= 0 || up <= 0) break;
    if (up < side) y -= up;
    else x += x < BOATHOUSE.x ? -side : side;
  }
  return { x, y: Math.max(214, y) };
}

// --- Who stands where ---

export const SEEKOFEL = { x: 14010, y: 103, scale: 1.3 } as const;
/** The cleft in the Seekofel at the water, and where a boat has to lie before it. */
export const GATE = { x: 14063, y: 188 } as const;
export const GATE_LANDING = { x: 14058, y: 222 } as const;
export const MOORING = { x: 13756, y: 474 } as const;
export const SWAN = { x: 13724, y: 516 } as const;
export const TERENCE = { x: 13868, y: 590 } as const;
export const QUEUE: readonly { x: number; y: number }[] = [[13706, 566], [13738, 574], [13768, 568], [13800, 578], [13832, 572]].map(([x, y]) => ({ x: x!, y: y! }));

/** The boats of the others, each on its little round. */
export const SELFIE_BOATS: readonly { x: number; y: number; rx: number; ry: number; speed: number }[] = [
  { x: 13790, y: 372, rx: 46, ry: 16, speed: 0.31 },
  { x: 13905, y: 292, rx: 40, ry: 22, speed: -0.27 },
  { x: 14040, y: 386, rx: 52, ry: 18, speed: 0.24 },
  { x: 13650, y: 278, rx: 38, ry: 20, speed: 0.29 }
];

// --- Rowing and photographs ---

/** One pull at the oars and one glide, in seconds. */
export const STROKE_SEC = 1.05;

/** One moment of rowing: the boat only gains speed while the blades are in the water, and it glides for a long time. */
export function rowStep(v: { x: number; y: number }, phase: number, moveX: number, moveY: number, dt: number): { x: number; y: number; phase: number } {
  const len = Math.hypot(moveX, moveY), rowing = len > 0.2;
  const pulling = rowing && phase < 0.45;
  const push = pulling ? 146 * dt : 0, drag = Math.exp(-(rowing ? 1.05 : 0.8) * dt);
  return {
    x: (v.x + (rowing ? moveX / len : 0) * push) * drag,
    y: (v.y + (rowing ? moveY / len : 0) * push * 0.86) * drag,
    // Letting go finishes the stroke; the next one starts with the blades in the water.
    phase: rowing ? (phase + dt / STROKE_SEC) % 1 : phase === 0 || phase + dt / STROKE_SEC >= 1 ? 0 : phase + dt / STROKE_SEC
  };
}

export const PICTURE_REACH = 150;
export const PICTURE_HALF_ANGLE = 0.44;
/** So many pictures, and somebody looks at one of them. */
export const PICTURES_ALLOWED = 3;

export function inPicture(cam: { x: number; y: number }, angle: number, x: number, y: number): boolean {
  const dx = x - cam.x, dy = y - cam.y;
  if (Math.hypot(dx, dy) > PICTURE_REACH) return false;
  const off = Math.atan2(dy, dx) - angle;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < PICTURE_HALF_ANGLE;
}

// --- Words ---

const TERENCE_MURMEL = 'Terence Murmel', SWAN_NAME = 'Schwan-Claude Van Damme', VOICE = 'Stimme im Fels', OLD = 'Die Alte vom Tor';

export const PRAGS_INTRO: readonly DialogueBeat[] = [
  { who: TERENCE_MURMEL, text: 'Hinten anstellen. Ich stehe seit elf.', mood: 'dry' },
  { who: 'Ich', text: 'Seit elf Uhr?', mood: 'dry' },
  { who: TERENCE_MURMEL, text: 'Seit 2011.', mood: 'dry' },
  { who: 'Stoney', text: 'Und was gibt es am Ende, Bruder?', mood: 'chill' },
  { who: TERENCE_MURMEL, text: 'Ein Boot. 45 Minuten für 55 Euro. Nur dass man als Murmeltier keine Kreditkarte bekommt. Die schreiben einem im Winter, und keiner macht auf.', mood: 'dry' },
  { who: 'Ich', text: 'Wo willst du denn hin?', mood: 'dry' },
  { who: TERENCE_MURMEL, text: 'Heim. Da drüben unterm Seekofel ist eine Tür, da kommt man nur mit dem Boot hin. Ich bin damals kurz raus, sie haben hier eine Fernsehserie gedreht. Nur kurz, hab ich gesagt.', mood: 'chill' },
  { who: 'Stoney', text: 'Wir nehmen dir eins. Boot sechs, das hängt nur am Strick.', mood: 'smug' },
  { who: TERENCE_MURMEL, text: 'Und der Schwan?', mood: 'alert' },
  { who: 'Stoney', text: 'Dem erzählen wir was.', mood: 'smug' }
];

export const SWAN_TALK: readonly DialogueBeat[] = [
  { who: SWAN_NAME, text: 'Der Steg ist nur für Gäste mit Boot. Boote gibt es nur für Gäste mit Buchung. Buchungen gibt es keine mehr.', mood: 'alert' },
  { who: 'Ich', text: 'Es geht um Boot neun.', mood: 'dry' },
  { who: SWAN_NAME, text: 'Was ist mit Boot neun?', mood: 'alert' },
  { who: 'Ich', text: 'Das ist seit gestern draußen.', mood: 'dry' },
  { who: SWAN_NAME, text: 'Wir haben nur acht Boote.', mood: 'alert' },
  { who: 'Stoney', text: 'Dann wundert mich nicht, dass es keinem aufgefallen ist.', mood: 'smug' },
  { who: SWAN_NAME, text: '… Seit gestern? Das sind zweiunddreißig Runden. Das sind … BOOT NEUN! BITTE ZURÜCK! IHRE ZEIT IST UM!', mood: 'alert' }
];

/** Before the job and after it. */
export const SWAN_CHATS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: SWAN_NAME, text: 'Schwan-Claude Van Damme. Verleih, Aufsicht, Nahkampf.', mood: 'smug' },
    { who: 'Ich', text: 'Darf man hier baden?', mood: 'dry' },
    { who: SWAN_NAME, text: 'Nein. An heißen Tagen hat es vierzehn Grad.', mood: 'alert' },
    { who: 'Ich', text: 'Und du?', mood: 'dry' },
    { who: SWAN_NAME, text: 'Ich bade nicht. Ich bin im Dienst.', mood: 'alert' }
  ],
  [
    { who: SWAN_NAME, text: 'Letzte Woche wollte einer das ganze Bootshaus für sich. Zum Sonnenaufgang. Sechshundert Euro.', mood: 'dry' },
    { who: 'Stoney', text: 'Und?', mood: 'chill' },
    { who: SWAN_NAME, text: 'Es war bewölkt.', mood: 'smug' }
  ]
];

export const SWAN_LATER: readonly (readonly DialogueBeat[])[] = [
  [
    { who: SWAN_NAME, text: 'Habt ihr Boot neun gesehen?', mood: 'alert' },
    { who: 'Ich', text: 'Nein.', mood: 'dry' },
    { who: SWAN_NAME, text: 'Seht ihr. Alle sagen dasselbe. Das ist doch kein Zufall.', mood: 'alert' }
  ],
  [
    { who: SWAN_NAME, text: 'Boot sechs dürft ihr nehmen, wenn keiner schaut. Aber wer Boot neun findet, kriegt einen Finderlohn.', mood: 'dry' },
    { who: 'Stoney', text: 'Ich könnte eins anmalen, Bruder.', mood: 'smug' }
  ]
];

export const QUEUE_TALKS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: 'Gast', text: 'Ist das die Schlange fürs Boot oder die fürs Foto vom Boot?', mood: 'chill' },
    { who: 'Zweiter Gast', text: 'Fürs Foto von der Schlange.', mood: 'dry' }
  ],
  [
    { who: 'Gast', text: 'Wir sind um halb fünf aufgestanden, damit wir den See für uns haben.', mood: 'chill' },
    { who: 'Zweiter Gast', text: 'Wir auch.', mood: 'chill' },
    { who: 'Dritter Gast', text: 'Wir auch.', mood: 'chill' }
  ],
  [
    { who: 'Gast', text: 'Und was macht man dann auf dem Boot?', mood: 'chill' },
    { who: 'Zweiter Gast', text: 'Schauen, ob das Licht passt.', mood: 'dry' },
    { who: 'Gast', text: 'Und wenn es passt?', mood: 'chill' },
    { who: 'Zweiter Gast', text: 'Heimfahren.', mood: 'dry' }
  ]
];

export const CAST_OFF = '„Das Seil war Hanf, Bruder. Bio.“';
export const FREE_ROUND = '„Einmal um den See. Ohne Grund. Wie die Reichen.“';
export const BUMPED: readonly string[] = ['„Vorsicht! Wir sind hier ganz allein!“', '„Könntet ihr aus meiner Einsamkeit raus?“', '„Nicht wackeln, das wird ein Zeitraffer!“', '„Ihr steht in meiner Stille!“'];
export const PICTURED: readonly string[] = ['„Wer ist denn der Igel da?“', '„Mach noch eins. Da war wieder dieser Marder.“'];

export const SWAN_CALLS = {
  station: ['„Boot vier! Bitte zurück!“', '„Boot zwei! Noch drei Minuten!“', '„Nicht stehen im Boot! Auch nicht fürs Foto!“'],
  search: ['„BOOT NEUN! BITTE ZURÜCK!“', '„Boot neun! Das kostet extra!“', '„Boot neun! Ich sehe Sie!“', '„Boot neun … bitte?“'],
  suspicious: '„Boot sechs? Haben Sie Schwierigkeiten?“'
} as const;

export const CAUGHT: readonly DialogueBeat[] = [
  { who: SWAN_NAME, text: 'BOOT SECHS! Sie sind auf drei Fotos und auf keiner Liste!', mood: 'alert' },
  { who: 'Stoney', text: 'Wir sind nur zufällig im Bild, Bruder. Das ist hier jeder.', mood: 'smug' },
  { who: SWAN_NAME, text: 'Zurück an den Steg. Und ich suche jetzt weiter Boot neun.', mood: 'alert' },
  { who: TERENCE_MURMEL, text: 'Wenn einer das Handy hebt, zählt er im Kopf bis drei. Da muss man weg sein. Ich hab denen lange genug zugeschaut.', mood: 'dry' }
];

export const KNOCKED: readonly DialogueBeat[] = [
  { who: VOICE, text: 'Haben die silbernen Trompeten geblasen?' },
  { who: TERENCE_MURMEL, text: 'Nein.', mood: 'dry' },
  { who: VOICE, text: 'Ist die verheißene Zeit gekommen?' },
  { who: TERENCE_MURMEL, text: 'Nein. Es ist Dienstag.', mood: 'dry' },
  { who: VOICE, text: 'Wer klopft dann?' },
  { who: TERENCE_MURMEL, text: 'Ich. Der Terence.', mood: 'chill' },
  { who: VOICE, text: '…' },
  { who: VOICE, text: 'Du wolltest nur kurz weg.' }
];

export const OPENED: readonly DialogueBeat[] = [
  { who: OLD, text: 'Schmal bist du geworden.', mood: 'chill' },
  { who: TERENCE_MURMEL, text: 'Das ist das Fernsehen.', mood: 'dry' },
  { who: OLD, text: 'Und wer sind die?', mood: 'alert' },
  { who: TERENCE_MURMEL, text: 'Die haben mich hergefahren. Ohne Foto.', mood: 'chill' },
  { who: OLD, text: 'Sind die Hirten noch draußen? Die hinter dem Schatz her waren? Darum haben sie damals das ganze Tal geflutet.', mood: 'alert' },
  { who: 'Ich', text: 'Hirten nicht. Aber jetzt kommen alle wegen dem Wasser.', mood: 'dry' },
  { who: OLD, text: '… Und nach dem Schatz fragt keiner?', mood: 'chill' },
  { who: 'Stoney', text: 'Ich könnte kurz fragen, Bruder.', mood: 'smug' },
  { who: 'Ich', text: 'Stoney.', mood: 'dry' },
  { who: 'Stoney', text: 'Nur fürs Protokoll.', mood: 'smug' },
  { who: TERENCE_MURMEL, text: 'Danke fürs Mitnehmen. Und wenn wer nach mir fragt: Ich bin nur kurz weg.', mood: 'chill' }
];

/** Halfway home, when nobody is left on the lake to have a ringtone. */
export const TRUMPETS = '„Sag, dass das ein Klingelton war.“';

export const PRAGS_COMPLETE: readonly DialogueBeat[] = [
  { who: SWAN_NAME, text: 'Boot sechs! Sie sind mit drei Leuten hinaus und mit zwei zurück!', mood: 'alert' },
  { who: 'Ich', text: 'Der dritte ist umgestiegen.', mood: 'dry' },
  { who: SWAN_NAME, text: 'In welches Boot?', mood: 'alert' },
  { who: 'Stoney', text: 'Neun.', mood: 'smug' },
  { who: SWAN_NAME, text: 'ICH HAB ES GEWUSST!', mood: 'alert' },
  { who: 'Stoney', text: 'Echt: Unterm Seekofel war laut Sage ein Eingang zum Reich der Fanes, erreichbar nur mit dem Boot. Die letzten Fanes warten dort bei den Murmeltieren auf die silbernen Trompeten. Und im Sommer ist die Straße zum See von neun bis vier zu, außer man hat reserviert.', mood: 'chill' },
  { who: 'Stoney', text: 'Erfunden: Boot neun. Sag es ihm nicht. Er hat jetzt eine Aufgabe.', mood: 'smug' }
];

/** Knocking again, once Terence is home. */
export const GATE_CHATS: readonly (readonly DialogueBeat[])[] = [
  [
    { who: VOICE, text: 'Haben sie geblasen?' },
    { who: 'Ich', text: 'Nein.', mood: 'dry' },
    { who: VOICE, text: 'Dann bis später. Und Grüße vom Terence. Er erzählt seit gestern vom Fernsehen.' }
  ],
  [
    { who: VOICE, text: 'Ist sie da, die verheißene Zeit?' },
    { who: 'Ich', text: 'Nein. Immer noch die andere.', mood: 'dry' },
    { who: VOICE, text: 'Dann lassen wir zu.' }
  ]
];
