import type { AnimalVoiceId } from '../systems/AnimalVoices';
import type { Line } from '../editor/Encounters';
import { PANELS, type PanelId } from './scriptPanels';

/**
 * The master script as comic beats. A scene is a run of beats; each beat is one bubble:
 * 💬 speech, 💭 the hedgehog's thought, ☁️ a remembered line (mostly Mama), 🟨 a caption box
 * and 💥 a sound word. Scenes play through the encounter caption (Encounters.ts).
 */

export type BeatKind = 'say' | 'think' | 'memory' | 'caption' | 'sound';
export interface Beat { kind: BeatKind; who?: string; text: string }

interface CastMember {
  voice: AnimalVoiceId;
  /** Portrait asset; '' for none. Defaults to the voice's own sheet. */
  face?: string;
}

/** Everyone who speaks in the script, by the name the script gives them. */
export const CAST: Record<string, CastMember> = {
  Ich: { voice: 'hedgehog' },
  Mama: { voice: 'hedgehog', face: '' },
  'Die Nase': { voice: 'hedgehog' },
  Rosi: { voice: 'dormouse' },
  'Buddel Spencer': { voice: 'mole' },
  'Katzy Perry': { voice: 'cat' },
  'Käpt’n Jack Spatz': { voice: 'sparrow' },
  'Dalai Lahm': { voice: 'snail' },
  'Elon Maus': { voice: 'wood_mouse' },
  'Fledi Mercury': { voice: 'bat' },
  'Salamandra Bullock': { voice: 'salamander' },
  'Kläff Bezos': { voice: 'dog' },
  'Hennifer Lopez': { voice: 'hen', face: 'hen_white' },
  'Falter White': { voice: 'moth' },
  'Herbert Krötemeyer': { voice: 'frog' },
  'Adi Dax': { voice: 'badger' },
  'Igel Pop': { voice: 'hedgehog' },
  'Bill Murmel': { voice: 'marmot' },
  'Stefan Rabe': { voice: 'raven' },
  'Grab Pitt': { voice: 'burying_beetle' },
  'Kim Kuhdashian': { voice: 'badger', face: 'standing-cow' },
  'Milka Kunis': { voice: 'badger', face: 'standing-cow' },
  'Echsl Rose': { voice: 'lizard' },
  'Hasi Hilton': { voice: 'hare' },
  'Bad Bunny': { voice: 'hare_buck' },
  'Rehhanna': { voice: 'roe_deer' },
  'Sau’l Goodman': { voice: 'boar' },
  'Reinhold Eichhörner': { voice: 'squirrel' },
  'Jannik Spinner': { voice: 'spider' }
};

const MARKS: Record<string, BeatKind> = { '💬': 'say', '💭': 'think', '☁️': 'memory', '☁': 'memory', '🟨': 'caption', '💥': 'sound' };
const SPLIT = /(💬|💭|☁️|☁|🟨|💥)/u;
const SPOKEN = /^([^:„“]{1,40}):\s*„([\s\S]*)“$/u;

/** Splits a script panel into beats. Text before the first marker is ignored. */
export function parseBeats(panel: string): Beat[] {
  const parts = panel.split(SPLIT);
  const beats: Beat[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const kind = MARKS[parts[i]!]!;
    const body = parts[i + 1]!.trim();
    if (!body) continue;
    const spoken = (kind === 'say' || kind === 'memory') ? SPOKEN.exec(body) : null;
    beats.push(spoken ? { kind, who: spoken[1]!.trim(), text: spoken[2]!.trim() } : { kind, text: body });
  }
  return beats;
}

export function scene(id: PanelId): Beat[] {
  return parseBeats(PANELS[id]);
}

export function panel(id: PanelId): string {
  return PANELS[id];
}

/** A scene as encounter lines: the caption shows the speaker, a thought, a memory, a caption or a sound. */
export function toLines(beats: readonly Beat[]): Line[] {
  return beats.map(beat => {
    const member = beat.who ? CAST[beat.who] : undefined;
    const voice = member?.voice ?? 'hedgehog';
    switch (beat.kind) {
      case 'say': return { speaker: voice, text: beat.text, who: beat.who ?? '', ...(member?.face !== undefined ? { face: member.face } : {}) };
      case 'memory': return { speaker: voice, text: beat.text, who: beat.who ?? 'Mama', kind: 'memory', face: member?.face ?? '' };
      case 'think': return { speaker: 'hedgehog', text: beat.text, who: '', kind: 'think' };
      case 'caption': return { speaker: 'hedgehog', text: beat.text, who: '', kind: 'caption', face: '' };
      case 'sound': return { speaker: 'hedgehog', text: beat.text, who: '', kind: 'sound', face: '' };
    }
  });
}

/**
 * A scene as running prose, for the thought box, the journal, the story cards and the narration.
 * Speech by others keeps the name; the hedgehog's own words are plain quotes.
 */
export function prose(beats: readonly Beat[], { captions = false } = {}): string {
  return beats
    .filter(b => captions || b.kind !== 'caption')
    .map(b => {
      if (b.kind === 'say') return b.who === 'Ich' ? `„${b.text}“` : `${b.who}: „${b.text}“`;
      if (b.kind === 'memory') return `${b.who ?? 'Mama'}: „${b.text}“`;
      return b.text;
    })
    .join(' ');
}

export const sceneProse = (id: PanelId, options?: { captions?: boolean }) => prose(scene(id), options);

/** The first caption of a scene (time and place), e.g. „Erste Nacht. Das Nest unter der Hecke.“ */
export function caption(id: PanelId): string {
  return scene(id).find(b => b.kind === 'caption')?.text ?? '';
}

/** The scene without its captions. */
export function withoutCaptions(beats: readonly Beat[]): Beat[] {
  return beats.filter(b => b.kind !== 'caption');
}

export type { PanelId };
