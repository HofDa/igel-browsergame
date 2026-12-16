import type { NoteId } from '../config/gameConfig';
import type { WorldPoint } from '../config/worldData';
import type { StoryLine } from './AutumnChapters';
import type { MicroActorVisual } from './WildlifeMicroEvents';
import { wx } from '../config/worldLayout';

/**
 * Turns what the hedgehog actually sees in the garden into story: the first time a micro event plays out
 * right in front of it, it thinks one line in its own voice and (where it fits) a nature note unlocks.
 * The micro events stay biologically exact; this only gives them a voice in the journey.
 */
export interface Observation {
  title: string;
  text: string;
  note?: NoteId;
  /** Only fire once an actor shows exactly this (the text describes it), e.g. the ladybird's 'bleed'. */
  clip?: string;
  kind?: MicroActorVisual['kind'];
}

export const OBSERVATIONS: Readonly<Record<string, Observation>> = {
  'ME-082': { kind: 'grass_snake', title: 'Zwei gelbe Halbmonde', text: 'Zwei gelbe Flecken leuchten am Ufer. Eine Ringelnatter! Ich bleibe ganz still und schaue ihr zu.', note: 'note_grass_snake' },
  'ME-081': { kind: 'slow_worm', title: 'Ein Schimmer im Laub', text: 'Da glänzt etwas zwischen den Blättern. Eine Blindschleiche! Wie leise sie sich durchs Gras schlängelt.', note: 'note_slow_worm' },
  'ME-041': { clip: 'anoint', title: 'Schaum auf den Stacheln', text: 'Der andere Igel verdreht sich ja ganz! Mit der Zunge streicht er sich Schaum auf die Stacheln. Was hat er da bloß gerochen?' },
  'ME-055': { kind: 'balsam_seeds', title: 'Springkraut', text: 'Plopp! Eben habe ich die Kapsel noch mit der Nase berührt. Jetzt liegen die Samen überall im Gras.' },
  'ME-061': { kind: 'earthworm', clip: 'crawl', title: 'Am Kompost', text: 'Da schiebt sich ein Wurm aus der Erde. Jetzt ganz leise, sonst ist er gleich wieder weg.' },
  'ME-045': { title: 'Eine Igelmutter', text: 'Eine Igelmutter schiebt drei Kleine durchs Gras. So hat Mama uns auch geführt. Bald ziehen die drei allein los, so wie ich.', note: 'note_young_dispersal' },
  'ME-042': { title: 'Ein fremder Igel', text: 'Ein fremder Igel! Wir schnuppern, schnaufen, und dann geht jeder seiner Wege. Mein Futter teile ich nicht so gern.', note: 'note_solitary' },
  'ME-044': { title: 'Ein Nest im Bau', text: 'Ein großer Igel stopft Laub unter den Busch. Nur große, trockene Blätter, Schicht um Schicht. Das merke ich mir für mein Winternest.', note: 'note_hibernation' },
  'ME-035': { title: 'Der Dachs', text: 'Der Dachs pflügt mit der Schnauze durch die Wiese. Gegen ihn hilft meine Stachelkugel nicht. Ich bleibe weit weg.', note: 'note_badger' },
  'ME-012': { title: 'Schatten von oben', text: 'Ein Schatten gleitet lautlos über mich. Ein Uhu! Unter den Zweigen sieht er mich nicht.', note: 'note_owl' },
  'ME-023': { kind: 'dust_puff', title: 'Ein Käfer mit Schaufel', text: 'Ein Mistkäfer gräbt sich neben dem Fuchskot ein und nimmt ein Stück für seine Larven mit. So verschwindet der Haufen und düngt den Boden.', note: 'note_decomposers' },
  'ME-026': { clip: 'dig', title: 'Die Totengräber', text: 'Zwei orange gestreifte Käfer graben eine tote Maus ein. Daraus wird Futter für ihre Larven und wieder fruchtbare Erde.', note: 'note_decomposers' },
  'ME-070': { title: 'Fliegen am Fallobst', text: 'Über dem gärigen Apfel summt eine Wolke Fliegen. Was hier fault, wird bald wieder Erde.', note: 'note_decomposers' },
  'ME-069': { kind: 'wood_mouse', title: 'Eine Eichel verschwindet', text: 'Eine Waldmaus schleppt die Eichel in ihr Versteck. Wenn sie sie vergisst, wächst hier irgendwann eine Eiche.', note: 'note_seed_cache' },
  'ME-068': { kind: 'defense_puff', title: 'Puff!', text: 'Puff! Der kleine Käfer schießt mir eine heiße, beißende Wolke an die Nase. Den lasse ich lieber laufen.', note: 'note_small_defenders' },
  'ME-017': { kind: 'defense_puff', title: 'Ein Käfer mit Kanone', text: 'Puff! Ein Laufkäfer wollte den kleinen Käfer fressen und bekommt eine heiße Wolke ab. Jetzt putzt er sich beleidigt die Fühler.', note: 'note_small_defenders' },
  'ME-028': { clip: 'bleed', title: 'Bitter!', text: 'Der Marienkäfer stellt sich tot, und an seinen Beinen glänzen gelbe Tropfen. Das schmeckt bestimmt furchtbar.', note: 'note_small_defenders' },
  'ME-021': { clip: 'coil', title: 'Eine Spirale', text: 'Der lange Schnurfüßer rollt sich ein, Kopf nach innen. Fast wie ich, nur ohne Stacheln.', note: 'note_small_defenders' },
  'ME-018': { title: 'Eine Ameisenstraße', text: 'Viele kleine Füße folgen einer unsichtbaren Duftspur. Ich bin nicht die einzige Nase in diesem Garten.' },
  'ME-027': { kind: 'black_ant', title: 'Rettet die Puppen', text: 'Ich habe den Stein verschoben. Sofort tragen die Ameisen ihre weißen Puppen in Sicherheit. Entschuldigung!' },
  'ME-038': { kind: 'toad_tongue', title: 'Die Erdkröte', text: 'Eine Erdkröte sitzt ganz still, dann schnellt ihre Zunge vor. Wir fressen dieselben Käfer. Sie wartet, ich suche.' },
  'ME-066': { kind: 'toad_tongue', title: 'Die Erdkröte', text: 'Eine Erdkröte sitzt ganz still, dann schnellt ihre Zunge vor. Wir fressen dieselben Käfer. Sie wartet, ich suche.' },
  'ME-030': { clip: 'fox_attack', title: 'Der Mäusesprung', text: 'Der Fuchs springt hoch und landet mit den Vorderpfoten im Gras. Er hört die Maus, ohne sie zu sehen. Ich halte ganz still.', note: 'note_fox_danger' },
  'ME-057': { kind: 'earthworm', title: 'Gießwasser', text: 'Jemand gießt das Beet. Kurz darauf kommt ein Regenwurm nach oben. Feuchte Erde ist ein gedeckter Tisch.' },
  'ME-062': { kind: 'woodlouse', title: 'Unter dem Blumentopf', text: 'Unter dem Blumentopf wohnen Asseln. Kühle, feuchte Ecken sind kleine Speisekammern.' },
  'ME-032': { title: 'Der Marder', text: 'Ein Marder huscht vorbei, eine Maus im Maul. Heute bin ich nicht gemeint.' },
  'ME-022': { title: 'Kleine Lichter', text: 'Grüne Lichter im Gras: Glühwürmchen. Sie leuchten nur, wo die Nacht richtig dunkel ist.', note: 'note_light_pollution' },
  'ME-009': { clip: 'wrap', title: 'Die Kreuzspinne', text: 'Eine Kreuzspinne wickelt einen Falter ein. Hier jagt jeder auf seine Weise.' },
  'ME-004': { title: 'Die Amsel', text: 'Die Amsel legt den Kopf schief und späht auf den Rasen. Sie sucht dieselben Würmer wie ich, nur früher am Abend.' }
};

/** Path-based story notes: places and journey stages teach their own lesson. */
export function journeyNotes(p: WorldPoint, stage: number, crossingCleared: number): NoteId[] {
  const notes: NoteId[] = [];
  if (p.x > wx(4500) && p.x < wx(4620)) notes.push('note_road');
  if (crossingCleared & 1) notes.push('note_owl');
  if (crossingCleared & 2) notes.push('note_badger');
  if (stage >= 3) notes.push('note_endangered');
  if (stage >= 4) notes.push('note_hibernation');
  return notes;
}

const SEE_DISTANCE_PX = 150;

/**
 * Which micro event a visual belongs to: actors are named "micro:<event id>:<run>_<part>",
 * bonus prey the player may eat carry their prey id "me<nnn>_<what>_…".
 */
export function eventIdOfVisual(visualId: string): string | null {
  const actor = /^micro:(ME-\d+):/.exec(visualId);
  if (actor) return actor[1]!;
  const prey = /^me(\d{3})_/.exec(visualId);
  return prey ? `ME-${prey[1]}` : null;
}

/** How long a witnessed moment may wait for its thought while another line (a plant, a call) is showing. */
const WITNESS_MEMORY_SECONDS = 12;

/** Fires each observation once, the first time one of its actors is close by and clearly visible. */
export class ObservationTracker {
  private readonly seen: Set<string>;
  /** Moments already witnessed whose thought is still waiting for a free line (short, e.g. a ladybird bleeding). */
  private readonly witnessed = new Map<string, number>();

  /** `remembered` is the saved list; confirmed observations are appended to it so they survive reloads. */
  constructor(private readonly remembered: string[] = []) {
    this.seen = new Set(remembered);
  }

  update(visuals: readonly MicroActorVisual[], foot: WorldPoint, dt = 0): { id: string; line: StoryLine; note?: NoteId } | null {
    for (const [id, left] of this.witnessed) {
      if (left - dt <= 0) this.witnessed.delete(id);
      else this.witnessed.set(id, left - dt);
    }
    for (const v of visuals) {
      const id = eventIdOfVisual(v.id);
      const o = id && !this.seen.has(id) ? OBSERVATIONS[id] : undefined;
      if (!id || !o || (o.clip && v.clip !== o.clip) || (o.kind && v.kind !== o.kind)) continue;
      if (v.alpha <= 0.3 || Math.hypot(v.x - foot.x, v.y - foot.y) > SEE_DISTANCE_PX) continue;
      this.witnessed.set(id, WITNESS_MEMORY_SECONDS);
    }
    const next = this.witnessed.keys().next();
    if (next.done) return null;
    const o = OBSERVATIONS[next.value]!;
    return { id: next.value, line: { title: o.title, text: o.text }, note: o.note };
  }

  /** Call once the thought was actually shown; until then the observation can fire again. */
  confirm(id: string): void {
    this.witnessed.delete(id);
    if (this.seen.has(id)) return;
    this.seen.add(id);
    this.remembered.push(id);
  }
}
