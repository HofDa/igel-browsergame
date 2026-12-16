import type { ShelterId } from '../config/gameConfig';
import type { GameStats, MissionProgress } from './SaveSystem';
import { wx } from '../config/worldLayout';

export const names = ['Fips', 'Lotti', 'Keks', 'Pino'] as const;

export const LIVED_FLAGS = {
  MILK_BOWL: 1,
  NET_ENTANGLED: 2,
  DOG_CURL_SURVIVED: 4,
  ROAD_QUILL: 8,
  POISON_PREY: 16
} as const;

export interface LivedSpringMemory {
  metToni?: boolean;
  observedCount?: number;
  eggsEaten?: number;
  foxDeterred?: number;
  usedPassage?: boolean;
  lived?: number;
}

export const memories = [
  {
    x: 682, y: 614, clue: 'Unter dem Apfelbaum', title: 'Klopf, klopf',
    text: 'Im Apfelbaum raschelt es. Eine Haselmaus schaut heraus und klopft zweimal. Ich stupse mit der Nase gegen den Stamm.',
    familiar: 'Rosi klopft unser Zeichen! Ich klopfe zurück. Diesmal öffnet sie die Augen gar nicht mehr. Haselmäuse schlafen noch länger als wir.'
  },
  {
    x: wx(2072), y: 642, clue: 'Am Rand des Gemüsebeets', title: 'Ein sehr kleiner Gärtner',
    text: 'Eine Waldmaus versteckt eine Nuss unter dem Kohl. Wenn sie die vergisst, wächst hier vielleicht ein ganzer Haselstrauch.',
    familiar: 'Pippa! Sie hat ihre Nuss wiedergefunden. Jetzt vergräbt sie sie direkt unter dem Kohl. Ich merke mir die Stelle.'
  },
  {
    x: wx(2830), y: 822, clue: 'Im Moos vor dem Teich', title: 'Zweimal geschnauft',
    text: 'Im Moos sind Abdrücke, genau wie meine. Ich schnaufe zweimal. Ein anderer Igel schnauft zweimal zurück und verschwindet im Schilf.'
  },
  {
    x: wx(3960), y: 607, clue: 'Hinter dem Igeltor', title: 'Ein stilles Licht',
    text: 'Ein Falter taumelt um die Laterne. Hinter der Hecke fliegt er auf einmal schnurgerade. Dort ist es dunkel.'
  },
  {
    x: wx(5880), y: 558, clue: 'Zwischen den Kürbissen', title: 'Das Blatt auf der Nase',
    text: 'Ein kleiner Igel trägt ein Blatt auf der Nase. Er niest. Das Blatt segelt vor meine Füße. Das nehme ich mit ins Nest.',
    familiar: 'Toni schleppt Laub zu seiner Kastanienwurzel. Er niest so laut, dass ihm ein Blatt von der Nase fällt. „Behalt es, für dein Nest“, sagt er. Als wäre das Absicht gewesen.'
  }
] as const;

export function memoryText(index: number, stories: number) {
  const entry = memories[index]!;
  return 'familiar' in entry && (stories & (1 << index)) ? entry.familiar : entry.text;
}

export function nightThought(
  id: ShelterId,
  m: MissionProgress,
  meals: number,
  stats?: Pick<GameStats, 'foxDeterred' | 'climbsCompleted' | 'eggsEaten'>
) {
  const trails = m.trails ?? 0;
  const stories = m.stories ?? 0;
  const lived = m.lived ?? 0;
  switch (id) {
    case 'shelter_deadwood_pile':
      if ((m.answeredCalls ?? 0) & 1) return 'Ich hatte mir das Alleinschlafen viel stiller vorgestellt. Hinter der Hecke hat mir jemand gute Nacht gesagt.';
      if (trails & 1) return 'Klopf, klopf. Ich antworte im Halbschlaf. Erst dann merke ich, dass nur der Tau vom Holz tropft.';
      if (stories & 1) return 'Ich übe Rosis Klopfzeichen mit der Pfote, bis ich einschlafe.';
      if (stats?.foxDeterred) return 'Meine Stacheln kribbeln noch. Der Fuchs hat direkt über mir geschnuppert – und ist doch weitergezogen.';
      return meals ? 'Zum ersten Mal schlafe ich allein. Mein Bauch gluckert so laut, dass ich kurz denke, jemand liegt neben mir.'
        : 'Mein Bauch knurrt. Gestern lagen noch drei andere warme Bäuche neben mir. Morgen folge ich mit der Nase den kleinen Spuren im Laub.';
    case 'shelter_shed_hollow':
      if ((m.answeredCalls ?? 0) & 2) return 'Durch den Spalt unter der Hütte höre ich Wasser. Dazwischen zweimal unser Zeichen. Morgen suche ich am Teich weiter.';
      if (trails & 2) return 'Unter der Hütte riecht es nach Haselnüssen. Wie viele hat die kleine Maus wohl schon vergessen?';
      if (stories & 2) return 'Ich höre noch das Plätschern im Waal. Gut, dass Pippa es ans Ufer geschafft hat.';
      if (stats?.climbsCompleted) return 'Meine Pfoten spüren noch den rauen Stein der Trockenmauer. Oben zwischen den Kräutern roch es nach Würmern.';
      return 'Im Schlaf laufe ich noch einmal durch den Zaun. Auf der anderen Seite wartet eine Nase wie meine.';
    case 'shelter_hedgehog_house':
      if (stats?.eggsEaten) return 'Das zerbrochene Ei vom Hühnerstall war das größte Festmahl meines Lebens. Und hier im Igelhaus riecht es nach frisch gesägtem Holz.';
      if (lived & LIVED_FLAGS.DOG_CURL_SURVIVED) return 'Der Hofhund hat mich herumgerollt, aber meine Stacheln haben gehalten. Hinter dem frisch gesägten Igeltor kommt er nicht herein.';
      if (lived & LIVED_FLAGS.MILK_BOWL) return 'Mein Bauch beruhigt sich endlich wieder. Milch rühre ich nie wieder an – die Wasserschale war so viel besser.';
      if (lived & LIVED_FLAGS.NET_ENTANGLED) return 'Ein paar Grashalme kleben noch vom tiefen Gartennetz an meinen Stacheln. Gut, dass ich mich freigerüttelt habe.';
      return trails & 4 ? 'Zwei kurze Schnaufer. Ich probiere es vor dem Einschlafen noch einmal. Ob mich der andere Igel hört?'
        : 'Meine Pfoten sind trocken. Im Igelhaus riecht es nach frischem Holz, und an meiner Nase hängt noch ein Tropfen vom Teich.';
    case 'shelter_roots':
      if (m.metToni && !(stories & 16)) return 'Heute hat das Schnaufen endlich einen Namen bekommen. Toni. Ob er wohl schon einen trockenen Platz gefunden hat?';
      if ((lived & LIVED_FLAGS.ROAD_QUILL) && (stories & 16)) {
        return 'Am Straßenrand lag ein einzelner Stachel, da wurde mir ganz kalt. Aber hier drüben raschelt Toni im Kastanienlaub – bis zur Apfelblüte!';
      }
      return stories & 16 ? 'Toni hat „bis zur Apfelblüte“ gesagt. Ich stelle mir vor, wie wir uns unter all den weißen Blüten wiederfinden.'
        : trails & 4 ? 'Da war es wieder, dieses doppelte Schnaufen. Vielleicht finde ich morgen die zweite Spur.'
        : 'Die Wurzeln knacken im Wind. Ich ziehe ein Blatt über die Nase. So soll sich mein Winternest anfühlen.';
    default: return 'Hier kenne ich jedes Blatt. Beim nächsten Sonnenuntergang traue ich mich ein Stück weiter.';
  }
}

export function springLines(
  _name: string,
  trails: number,
  stories: number,
  answered = 0,
  extra?: LivedSpringMemory
) {
  const lines = ['Eine Blüte landet auf meiner Nase. Hatschi!'];
  if (stories & 16) lines.push(trails & 4
    ? 'Zweimal schnaufen. Zweimal Antwort. „Ich hab dich schon damals am Teich gehört!“, sagt Toni. Wir schnuppern einander ab. Dann zieht jeder in sein eigenes Revier. Igel sind eben Einzelgänger, aber unser Zeichen bleibt.'
    : '„Du bist spät dran!“ Toni sitzt schon unter der Kastanie. Er hat sein Versprechen gehalten. Wir schnuppern uns kurz ab, dann trottet jeder seiner Nase nach.');
  else if (extra?.metToni) lines.push('Zweimal schnauft es in der Hecke. „Toni?“ Eine schwarze Nase schiebt sich durch die Blüten. „Du hast mich wiedererkannt!“');
  else if (answered) lines.push('Einmal schnaufen. Noch einmal. Aus der blühenden Hecke kommt die Antwort. Eine kleine Nase schiebt sich durch die Zweige. „Ich bin Toni. Und du?“');
  else if (trails & 4) lines.push('Ein vertrautes Schnaufen aus der Hecke. Diesmal gehe ich der zweiten Spur nach.');
  else lines.push('Wieder schnauft es hinter der Hecke, genau wie in der ersten Nacht. Diesmal stecke ich die Nase hindurch. Eine andere Nase stupst zurück.');
  if (trails & 2) lines.push('Zwischen den Kohlblättern steckt ein winziger grüner Trieb. Genau da, wo die Nuss lag.');
  if (trails & 1 || stories & 1) lines.push('Ich klopfe zweimal auf eine Wurzel. Weit hinten am alten Apfelbaum wacht jetzt bestimmt auch Rosi auf.');
  if ((extra?.observedCount ?? 0) >= 6) {
    lines.push('Im Gras kenne ich jetzt Kröten, Blindschleichen und all die stillen Nachbarn.');
  }
  if (extra?.eggsEaten) {
    lines.push('Und das zerbrochene Ei vom Hühnerstall vergesse ich nie.');
  } else if (extra?.foxDeterred) {
    lines.push('Selbst vor dem Fuchs halte ich stand – meine Stachelkugel hält.');
  }
  if (extra?.lived && (extra.lived & LIVED_FLAGS.MILK_BOWL)) {
    lines.push('Um Milchschalen mache ich ab jetzt einen großen Bogen.');
  }
  if (extra?.usedPassage || (stories & 8)) {
    lines.push('An den Zäunen riecht es wieder nach frisch gesägtem Holz und kleinen Händen.');
  }
  lines.push('Irgendwo schnaufen jetzt sicher auch meine Geschwister.');
  return lines;
}

export function springStory(...args: Parameters<typeof springLines>) {
  return springLines(...args).join(' ');
}
