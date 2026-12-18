import { wx } from '../config/worldLayout';
import type { PanelId } from '../story/scriptPanels';

/**
 * The five mini-game encounters. Intro and ending are scenes of the master script (scriptPanels.ts):
 * the intro plays before the game, the ending after it, then the animal's Winter answer follows
 * (WinterQuestion.ts).
 */
export const stories = [
  {
    // Rosi sits by the big apple tree in the middle of the orchard meadow (anger_706), not at the nest.
    x: 725, y: 630, title: 'Ruhepuls', place: 'Am großen Apfelbaum',
    intro: '1.2', ending: '1.3',
    instruction: 'Drücke deinen Puls unter 20 Schläge pro Minute. Tippe ruhig bei „Ausatmen“, jeder Takt wird langsamer. Ignoriere jede Ablenkung.',
    fact: 'Echt: Haselmäuse schlafen bis zu sieben Monate, oft in einem Nest am Boden. Auch Igel senken im Winterschlaf ihren Puls von fast zweihundert auf unter zwanzig Schläge pro Minute. Erfunden: Haselmäuse geben keine Atemkurse. Nicht mal gegen Bezahlung.'
  },
  {
    x: wx(1712), y: 746, title: 'Die Insel im Waal', place: 'Am Bewässerungsgraben',
    intro: '2.13', ending: '2.14',
    instruction: 'Führe Elon Maus von seinem Stein zum Ufer. Besuche jeden Stein genau einmal. Nur waagrecht oder senkrecht springen.',
    fact: 'Echt: Waldmäuse vergraben Nüsse und Samen als Vorrat. Was sie vergessen, keimt. So pflanzen sie Hecken und Wälder, ganz ohne Absicht. Erfunden: Waldmäuse reden nicht über Depotwerte oder Testflüge.'
  },
  {
    x: wx(2900), y: 703, title: 'Auf leisen Pfoten', place: 'Am Teichsaum',
    intro: '3.3', ending: '3.4',
    instruction: 'Schleiche sechs Schritte. Tippe nur bei „Schläft“. Bei „Lauscht“ verlierst du zwei Schritte.',
    fact: 'Echt: Hunde riechen viel besser als Menschen und zucken im Traum mit den Pfoten. Für Igel sind neugierige Hunde gefährlich, auch wenn sie nur spielen wollen. Erfunden: So leicht schleicht man an keinem Hund vorbei. Seine Nase schläft selten mit.'
  },
  {
    x: wx(4595), y: 541, title: 'Ein Stück Dunkelheit', place: 'An der Straßenlaterne',
    intro: '4.3', ending: '4.4',
    instruction: 'Schalte alle neun Kontakte im Schaltkasten auf Aus. Jeder Schalter kippt seine direkten Nachbarn mit.',
    fact: 'Echt: Künstliches Licht lockt Nachtfalter an, bis sie erschöpft sind. Dann fehlen Bestäuber und Futter für Igel und Fledermäuse. Erfunden: Mit dem Mond verwechseln Falter Lampen wohl nicht. Sie drehen dem hellsten Licht den Rücken zu und verlieren so die Richtung. Eine toxische Beziehung ist es trotzdem.'
  },
  {
    x: wx(5360), y: 625, title: 'Zwei Nasen im Laub', place: 'Unter den Kastanien',
    intro: '4.9', ending: '4.10',
    instruction: 'Sortiere die vier Spurenpaare im Laub, damit eure Reviere sauber getrennt sind. Höchstens acht Versuche.',
    fact: 'Echt: Igel sind Einzelgänger. Jeder hat sein eigenes Revier und sein eigenes Winternest. Erfunden: Verabredungen für den Frühling treffen sie nicht. Sie würden sie auch nicht einhalten.'
  }
] as const satisfies readonly { x: number; y: number; title: string; place: string; intro: PanelId; ending: PanelId; instruction: string; fact: string }[];

/** The intro scene: Igel Pop greets differently if the hedgehog answered his snorts at the pond. */
export function storyIntroScene(index: number, trails: number): PanelId {
  return index === 4 && (trails & 4) ? '4.9-teich' : stories[index]!.intro;
}

export const completedStories = (mask: number) => stories.filter((_, i) => mask & (1 << i));
export const winterMinimum = (moss: number) => 480 - completedStories(moss).length * 10;

// Each lamp toggles itself and the four neighbours sharing an edge.
export function switchLamp(state: number, index: number) {
  for (let i = 0; i < 9; i++) {
    if (Math.abs(i % 3 - index % 3) + Math.abs(Math.floor(i / 3) - Math.floor(index / 3)) <= 1) {
      state ^= 1 << i;
    }
  }
  return state;
}
