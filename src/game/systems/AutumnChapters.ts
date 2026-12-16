import type { WorldPoint } from '../config/worldData';
import type { MissionProgress } from './SaveSystem';
import { wx } from '../config/worldLayout';

export const chapterTitles = [
  'Das leere Nest', 'Eine Spur im Tau', 'Zwei am Teich', 'Unter der alten Eiche', 'Ein Dach aus Blättern'
] as const;

export interface StoryLine { title: string; text: string; chapter?: boolean }

// Chapters follow the shelters reached, even if the player needs extra nights.
export function chapterOpening(stage: number, m: Pick<MissionProgress, 'answeredCalls' | 'trails' | 'stories'>): StoryLine {
  const calls = m.answeredCalls ?? 0;
  const pond = (m.trails ?? 0) & 4;
  const toni = (m.stories ?? 0) & 16;
  const lines = [
    'Gestern haben wir zu viert hier geschlafen. Heute ist das Nest leer. Bevor der Frost kommt, brauche ich mein eigenes. Da schnauft doch jemand hinter der Hecke … ist das eins meiner Geschwister?',
    calls & 1
      ? 'Im Tau sehe ich zwei Reihen kleiner Pfoten. Die eine ist von mir. Die andere führt zur Gartenhütte. Wenn das wirklich eins meiner Geschwister ist, hole ich es noch ein.'
      : 'Neben meinen Abdrücken im Tau läuft eine zweite Spur. Genauso kleine Pfoten wie meine! Ob meine Geschwister hier lang gelaufen sind? Am Zaun biegt sie zur Gartenhütte ab.',
    calls & 2
      ? 'Zweimal kurz, wie gestern am Zaun. Diesmal schnauft es aus dem Schilf. Dahinter riecht es nach Schotter, kaltem Licht und fremden Gärten. Ich drücke meine Nase ins feuchte Moos.'
      : 'Vor der Hütte endet die Spur in einer Pfütze. Dahinter riecht die Luft nach nassem Stein und grellem Licht. Bis zum Teich kann ich sie noch ahnen. Kann ein Igel eigentlich schwimmen?',
    pond
      ? 'Zwischen zwei Autos höre ich es wieder. Zweimal kurz, wie am Teich. Aber diesmal kommt es von drüben. Wie komme ich über die Straße?'
      : 'Die Straße brummt. Drüben auf der alten Eiche dreht ein Uhu den Kopf. Ich ziehe die Nase vom Bordstein zurück.',
    toni
      ? 'Die Kälte beißt in die Nase, und die Wiese liegt wie gefroren. Drüben unter seiner Kastanienwurzel raschelt Toni schon im Laub. Ich brauche das alte Nest nicht mehr – zwischen den Kürbissen liegt genau das richtige Laub für mein eigenes Dach.'
      : 'Reif knistert im Gras, und die Beute hat sich tief unter Rinde und Laub verkrochen. Ein trockenes Blatt kitzelt mich wach. Dahinter liegt eine ganze Mulde voller Laub. Ich brauche das alte Nest nicht mehr – hier baue ich mein eigenes Dach, bis die Apfelbäume blühen.'
  ];
  return { title: `Kapitel ${stage + 1} · ${chapterTitles[stage]}`, text: lines[stage]!, chapter: true };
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

export function answerText(stage: number, answered: number): string {
  if (stage === 0) return 'Ich schnaufe zweimal. Es wird ganz still. Dann schnauft es zweimal zurück. Das war kein Echo – so haben wir im Nest immer geantwortet!';
  return answered & 1
    ? 'Diesmal antworte ich sofort. Gleich darauf wackelt ein Blatt am Zaun. Zwei kurze Schnaufer. Wir haben ein Zeichen!'
    : 'Ich strecke die Nase durch den Zaun und schnaufe zweimal. Auf der anderen Seite macht es jemand nach.';
}

export function toniGreeting(trails: number, answered: number): string {
  if (trails & 4) return 'Zwei kurze Schnaufer. Ich antworte. „Du warst das am Teich!“, ruft Toni. Ich schnuppere kurz – er riecht nach Kastanien, nicht nach unserem Apfelbaum. Kein Geschwister, aber einer wie ich.';
  if (answered) return 'Ich schnaufe zweimal. Zwei Schnaufer kommen zurück. „Endlich sehe ich mal, wer mir da geantwortet hat! Ich bin Toni.“ Er riecht nach fremdem Wald, nicht nach meinem alten Nest – und doch tut es gut, ihn zu treffen.';
  return '';
}

export function storyIntro(index: number, intro: string, trails: number, answered: number): string {
  if (index === 3 && (trails & 8)) return 'Ich erkenne den Falter von der Laterne am Igelhaus. „Da bist du ja wieder!“ ' + intro;
  if (index !== 4) return intro;
  const greeting = toniGreeting(trails, answered);
  return greeting ? greeting + ' Auch seine Geschwister sind fort. Der Wind hat unsere Spuren durcheinandergewirbelt. Wir suchen zwei getrennte Schlafplätze, bevor es hell wird.' : intro;
}
