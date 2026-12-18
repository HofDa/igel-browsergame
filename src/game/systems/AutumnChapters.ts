import type { WorldPoint } from '../config/worldData';
import type { MissionProgress } from './SaveSystem';
import { wx } from '../config/worldLayout';
import { caption, scene, sceneProse, withoutCaptions, type Beat, type PanelId } from '../story/Script';

export const chapterTitles = [
  'Das leere Nest', 'Alle wissen Bescheid', 'Ein roter Schatten', 'Zwei Ahnungslose', 'Noch nicht',
  'Bergab ist auch eine Richtung', 'Das war’s schon?'
] as const;

export interface StoryLine { title: string; text: string; chapter?: boolean }

/** The scene that opens each chapter (master script). Night 7 opens with its caption alone. */
const openers: readonly (PanelId | null)[] = ['1.1', '2.1', '3.1', '4.1', '5.1', '6.1', null];
const nights = ['Erste', 'Zweite', 'Dritte', 'Vierte', 'Fünfte', 'Sechste', 'Siebte'];

/**
 * The chapter card. Chapters follow the shelters reached, even if the player needs extra nights.
 * The card shows the opening caption; the opening scene itself plays as a comic (chapterScene).
 */
export function chapterOpening(stage: number, _m?: Pick<MissionProgress, 'answeredCalls' | 'trails' | 'stories'>): StoryLine {
  const id = openers[stage];
  const text = id ? caption(id) : 'Siebte Nacht. Die letzte.';
  return { title: `Kapitel ${stage + 1} · ${chapterTitles[stage]}`, text: text || `${nights[stage]} Nacht.`, chapter: true };
}

/** The opening scene of a chapter, without its caption (the chapter card shows that). */
export function chapterScene(stage: number): Beat[] {
  const id = openers[stage];
  return id ? withoutCaptions(scene(id)) : [];
}

/** The chapter's page in the journal: its caption and opening scene as prose. */
export function chapterJournal(stage: number): string {
  const id = openers[stage];
  return id ? sceneProse(id, { captions: true }) : 'Siebte Nacht. Die letzte.';
}

// The two calls come from just beyond the openings. Either route through the
// orchard can hear the first one. They share a single answer in the journal.
const calls = [
  { stage: 0, x: 1090, y: 704 }, { stage: 0, x: 1090, y: 208 },
  { stage: 1, x: wx(2340), y: 571 }, { stage: 1, x: wx(2360), y: 309 }
];

export function nearbyCall(stage: number, answered: number, p: WorldPoint) {
  return calls.find(c => c.stage === stage && !(answered & (1 << stage)) &&
    Math.hypot(c.x - p.x, c.y - p.y) < 144);
}

/** Answering the snort behind the hedge (night 1) or at the garden fence (night 2). */
export function answerText(stage: number, _answered = 0): string {
  return sceneProse(stage === 0 ? '1.6' : '2.16', { captions: true });
}
