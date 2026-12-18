import type { ShelterId } from '../config/gameConfig';
import type { GameStats, MissionProgress } from './SaveSystem';
import { wx } from '../config/worldLayout';
import { sceneProse } from '../story/Script';

export const names = ['Fips', 'Lotti', 'Keks', 'Pino', 'Keschtn', 'Lois'] as const;
/** The hedgehog's one comment on the name the player picks (master script, Namenswahl). */
export const nameComments = [
  'Fips. Mit dem Namen nimmt mich nicht mal ein Regenwurm für voll.',
  'Lotti. Klingt wie Lotterie. Passt zu meinen Überlebenschancen.',
  'Keks. Klingt nach Beute. Danke, Mama.',
  'Pino. Klingt nach Südtiroler Weißwein. Ich wohne im Kompost.',
  'Keschtn. Stachelig, braun, und im Herbst treten alle auf mich drauf. Treffer.',
  'Lois. Klingt nach Lodenmantel und Wanderstock. Ich hab nur Stacheln.'
] as const;

export const LIVED_FLAGS = {
  MILK_BOWL: 1,
  NET_ENTANGLED: 2,
  DOG_CURL_SURVIVED: 4,
  ROAD_QUILL: 8,
  POISON_PREY: 16,
  /** Watched the fox raid the chicken coop (the fox's only appearance). */
  FOX_COOP: 32
} as const;
export const LIVED_MASK = 63;

export interface LivedSpringMemory {
  metToni?: boolean;
  observedCount?: number;
  eggsEaten?: number;
  foxDeterred?: number;
  usedPassage?: boolean;
  lived?: number;
}

/** Trail memories, sniffed out along the way (master script 1.7, 2.12, 3.5, 3.12, 5.2). */
export const memories = [
  {
    // The apple tree by the deadwood pile (orchard_d_sw_apple): Rosi, already officially absent.
    x: 1236, y: 858, clue: 'Am Apfelbaum beim Totholz', title: 'Offiziell abwesend',
    text: sceneProse('1.7')
  },
  {
    x: wx(2072), y: 642, clue: 'Am Rand des Gemüsebeets', title: 'Ein sehr kleiner Gärtner',
    text: sceneProse('2.12')
  },
  {
    x: wx(2830), y: 822, clue: 'Im Moos vor dem Teich', title: 'Zweimal geschnauft',
    text: sceneProse('3.5')
  },
  {
    x: wx(3960), y: 607, clue: 'Hinter dem Igeltor', title: 'Ein stilles Licht',
    text: sceneProse('3.12')
  },
  {
    x: wx(5880), y: 558, clue: 'Zwischen den Kürbissen', title: 'Das Blatt auf der Nase',
    text: sceneProse('5.2')
  }
] as const satisfies readonly { x: number; y: number; clue: string; title: string; text: string; familiar?: string }[];

export function memoryText(index: number, _stories = 0): string {
  return memories[index]!.text;
}

/** Night 3 at the hedgehog house: the fox dream, with the egg sentence only if there was an egg. */
const houseThought = (egg: boolean) => sceneProse(egg ? '3.13' : '3.13-ohne-ei');

/** The thought before falling asleep in each shelter (master script 1.8, 2.17, 3.13, 4.12, 5.9, 6.7). */
export function nightThought(
  id: ShelterId,
  m: MissionProgress,
  _meals: number,
  stats?: Pick<GameStats, 'foxDeterred' | 'climbsCompleted' | 'eggsEaten'>
) {
  const lived = m.lived ?? 0;
  switch (id) {
    case 'shelter_deadwood_pile': return sceneProse('1.8');
    case 'shelter_shed_hollow': return sceneProse('2.17');
    case 'shelter_hedgehog_house':
      if (lived & LIVED_FLAGS.FOX_COOP) return houseThought(Boolean(stats?.eggsEaten));
      if (stats?.eggsEaten) return 'Das zerbrochene Ei vom Hühnerstall war das Beste, was mir je passiert ist. Das sagt einiges über mein Leben. Im Igelhaus riecht es nach frisch gesägtem Holz.';
      return 'Im Igelhaus riecht es nach frisch gesägtem Holz. Jemand hat das für Igel gebaut. Ich warte noch auf den Haken.';
    case 'shelter_roots':
      if (m.stories && (m.stories & 16)) return sceneProse('4.12');
      if (m.metToni) return 'Heute hat das Schnaufen einen Namen bekommen. Igel Pop. Ob er schon einen trockenen Platz gefunden hat? Wahrscheinlich hat er einfach Glück. Leute wie er haben das.';
      return 'Die Wurzeln knacken im Wind. Ich ziehe ein Blatt über die Nase. So ungefähr soll sich ein Winternest anfühlen. Glaube ich.';
    case 'shelter_windthrow': return sceneProse('5.9');
    case 'shelter_tappeiner_wall': return sceneProse('6.7');
    default: return 'Hier kenne ich jedes Blatt. Beim nächsten Sonnenuntergang traue ich mich ein Stück weiter.';
  }
}

/** Spring (master script 7.8 to 7.11). */
export function springLines(
  _name: string,
  trails: number,
  stories: number,
  answered = 0,
  extra?: LivedSpringMemory
) {
  const lines = [sceneProse('7.8')];
  if (stories & 16 || extra?.metToni) lines.push(sceneProse('7.9'));
  else if (answered || trails & 4) lines[0] = 'HATSCHI! Eine Blüte auf der Nase. „Schnauf. Schnauf.“ Aus der blühenden Hecke kommt die Antwort. Eine fremde Nase, gut gelaunt. Ich hätte es wissen müssen.';
  else lines[0] = 'HATSCHI! Eine Blüte auf der Nase. Hinter der Hecke schnauft es. Ich schnaufe zurück. Mehr Gesellschaft brauche ich nicht. Glaube ich.';
  if (extra?.lived && (extra.lived & LIVED_FLAGS.FOX_COOP)) lines.push(sceneProse(extra.eggsEaten ? '7.10-ei' : '7.10'));
  else if (extra?.eggsEaten) lines.push('Das zerbrochene Ei vom Hühnerstall vergesse ich nicht. Es war die beste Mahlzeit meines Lebens, und ich habe sie einem Fuchs zu verdanken.');
  if (extra?.lived && (extra.lived & LIVED_FLAGS.MILK_BOWL)) lines.push('Um Milchschalen mache ich ab jetzt einen großen Bogen. Laktoseintolerant und nachtragend.');
  if ((extra?.observedCount ?? 0) >= 6) lines.push('Im Gras kenne ich jetzt Kröten, Blindschleichen und all die stillen Nachbarn. Grüßen tue ich trotzdem keinen.');
  lines.push(sceneProse('7.11'));
  return lines;
}

export function springStory(...args: Parameters<typeof springLines>) {
  return springLines(...args).join(' ');
}
