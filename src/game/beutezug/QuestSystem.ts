import type { AlarmStars } from './HofAlarmSystem';
import { DRUM, SPATZEN_COMPLETE, SPATZEN_INTRO, SPATZEN_QUEST } from './SpatzenStory';
import { SOLO, UHR_COMPLETE, UHR_INTRO, UHR_QUEST } from './SonnenuhrStory';
import { HARRY, KARER_COMPLETE, KARER_INTRO, KARER_QUEST } from './KarerStory';
import { KEEPER, MANDLN_COMPLETE, MANDLN_INTRO, MANDLN_QUEST } from './MandlnStory';
import { PRAGS_COMPLETE, PRAGS_INTRO, PRAGS_QUEST, TERENCE } from './PragserStory';
import { SECEDA_QUEST } from './SecedaStory';
import { STATIONS, WEST_COMPLETE, WEST_QUEST, INTROS, SISI } from './WestStory';
import { ELTON, VILLNOESS_COMPLETE, VILLNOESS_INTRO, VILLNOESS_QUEST } from './VillnoessStory';
import type { BeutezugSaveData, HeistPhase, RegionId } from './BeutezugState';

export interface DialogueBeat {
  who: string;
  text: string;
  mood?: 'chill' | 'dry' | 'alert' | 'smug';
}

export type StoryActId = 1 | 2 | 3 | 'epilogue';

export interface StoryActInfo {
  id: StoryActId;
  code: string;
  title: string;
  theme: string;
  regions: readonly RegionId[];
}

export const STORY_ACTS: readonly StoryActInfo[] = [
  {
    id: 1,
    code: 'AKT I',
    title: 'Die Räumung',
    theme: 'Über dem Winternest steht ein Glamping-Deck. Ein Igel, der niemanden braucht, trifft einen Marder, der sich mit fremden Schlössern auffallend gut auskennt.',
    regions: ['sexten', 'pustertal']
  },
  {
    id: 2,
    code: 'AKT II',
    title: 'Was Stoney nicht sagt',
    theme: 'Ein Rabe hat Luftkarten verkauft, aus Glurns kommt ein Blatt mit drei Kratzern, und in Meran weiß Elon Maus etwas über Stoney.',
    regions: ['eisacktal', 'kaltern', 'meran']
  },
  {
    id: 3,
    code: 'AKT III',
    title: 'Die letzte Wiese von Glurns',
    theme: 'Elon Maus kommt mit einem gepanzerten Rasenmäher. Igel Pop hat eine Trockenmauer.',
    regions: ['vinschgau']
  },
  {
    id: 'epilogue',
    code: 'EPILOG',
    title: 'Der Dachstuhl im Wasser',
    theme: 'Im Reschensee steht ein Kirchturm. Stoneys Familie hat darin gewohnt, bis 1950 das Wasser kam.',
    regions: ['reschensee']
  }
];

export interface MainHeistDef {
  id: string;
  act: StoryActId;
  actLabel: string;
  arcBeat: string;
  regionId: RegionId;
  nextRegionId: RegionId | null;
  title: string;
  subtitle: string;
  housingSatire: string;
  maxStars: AlarmStars;
  lootGoal: number;
  rewardGlitzer: number;
  rewardProviant: number;
  targetX: number;
  targetY: number;
  safehouseX: number;
  safehouseY: number;
  scoutObjective: string;
  infiltrateObjective: string;
  getawayObjective: string;
  /** For extra heists: the main heist that has to be done first. */
  requires?: string;
  /** Punchy non-blocking discovery line triggered halfway through the heist loot goal. */
  midpointLine: string;
  introBeats: readonly DialogueBeat[];
  getawayBeats: readonly DialogueBeat[];
  victoryBeats: readonly DialogueBeat[];
}

export interface SideQuestDef {
  id: string;
  regionId: RegionId;
  giver: string;
  title: string;
  description: string;
  kind: 'talk_fetch' | 'tunnel' | 'cable_tour' | 'sabotage' | 'hehler_tip';
  x: number;
  y: number;
  objectiveX?: number;
  objectiveY?: number;
  rewardGlitzer: number;
  rewardProviant: number;
  unlocksTunnel?: RegionId;
  unlocksReschenseeHint?: boolean;
  introBeats: readonly DialogueBeat[];
  completeBeats: readonly DialogueBeat[];
}

export interface RentalAdDef {
  id: string;
  regionId: RegionId;
  x: number;
  y: number;
  headline: string;
  body: string;
  stoneyComment: string;
}

export const MAIN_HEISTS: readonly MainHeistDef[] = [
  {
    id: 'hq_sexten',
    act: 1,
    actLabel: 'AKT I · KAPITEL 1',
    arcBeat: 'Ein Deck, ein Nest und ein Marder, der zu viel weiß',
    regionId: 'sexten',
    nextRegionId: 'pustertal',
    title: 'Hüttenzauber unter den Drei Zinnen',
    subtitle: 'Akt I · Die Räumung',
    housingSatire:
      'Über deinem Winternest steht seit gestern ein Holzdeck. ImmoMaus Glamping, 450 € die Nacht. Igel Pops Blatt liegt noch drunter.',
    maxStars: 2,
    lootGoal: 24,
    rewardGlitzer: 28,
    rewardProviant: 45,
    targetX: 15520,
    targetY: 360,
    safehouseX: 16220,
    safehouseY: 660,
    scoutObjective: 'Hol Stoney am Münchner SUV einen Kabel-Kick oder geh gleich zur Almhütte.',
    infiltrateObjective: 'Stoney knackt Riegel und Kisten, du sammelst ein: 24 ★ aus der Baukasse der ImmoMaus.',
    getawayObjective: 'Hof-Alarm! Durch die 13-cm-Lücke in die Hecke oder ins Sextner Versteck.',
    midpointLine:
      'Stoney: „Bei ImmoMaus-Riegeln erst nach links drücken. Hab ich gehört. Von wem, weiß ich nicht mehr.“',
    introBeats: [
      { who: 'Ich', text: 'Den ganzen Winter habe ich geschlafen, unter Igel Pops Blatt. Heute weckt mich ein Akkuschrauber. Über meinem Nest ist jetzt ein Holzdeck: „ImmoMaus Glamping, 450 € die Nacht“.', mood: 'dry' },
      { who: 'Stoney', text: 'Da kommt noch ein Whirlpool drauf. Stoney, Steinmarder. Der Plan hängt drüben an der Almhütte: „Projekt Alpen-Gold, von Ost nach West bis Glurns“.', mood: 'chill' },
      { who: 'Ich', text: 'In Glurns ist Igel Pop.', mood: 'alert' },
      { who: 'Ich', text: 'Und woher weißt du, was auf deren Plänen steht?', mood: 'dry' },
      { who: 'Stoney', text: 'Ich lese gern.', mood: 'smug' },
      { who: 'Ich', text: 'Du riechst wie ein Käsekeller.', mood: 'dry' },
      { who: 'Stoney', text: 'Das ist Moschus. Hunde machen einen Bogen darum. Leute auch. Pass auf: Du kommst durch jede 13-cm-Lücke, ich komme durch jedes Schloss. Und da oben liegt die Baukasse.', mood: 'chill' },
      { who: 'Ich', text: 'Igel sind Einzelgänger.', mood: 'dry' },
      { who: 'Stoney', text: 'Marder auch. Dann sind wir halt zu zweit allein, Bruder.', mood: 'chill' },
      { who: 'Ich', text: 'Ich bin nicht dein Bruder. Ein Mal. Und du gehst im Lee.', mood: 'dry' },
      { who: 'Stoney', text: 'Pfeif, wenn du was brauchst. Den Rest zeig ich dir unterwegs.', mood: 'smug' }
    ],
    getawayBeats: [
      { who: 'Stoney', text: 'Bewegungsmelder. Der Hüttenwirt hat eine Stirnlampe und Hausschuhe. Du nimmst die Lücke, ich nehm den Wirt.', mood: 'alert' }
    ],
    victoryBeats: [
      { who: 'Ich', text: 'In der Kasse liegt ein Stempel: „ImmoMaus AG, Parzelle 2, Pustertal, Ausnahme § 56“. Dann war ich wohl Parzelle 1.', mood: 'dry' },
      { who: 'Stoney', text: 'Im Pustertal fangen sie heute noch an. Bis zum Herbst ist da alles Terrasse.', mood: 'chill' },
      { who: 'Ich', text: 'Den Riegel da oben hattest du in vier Sekunden auf.', mood: 'dry' },
      { who: 'Stoney', text: 'Naturtalent.', mood: 'chill' },
      { who: 'Ich', text: 'Er hatte sechs Ziffern.', mood: 'dry' },
      { who: 'Stoney', text: 'Großes Naturtalent.', mood: 'smug' },
      { who: 'Ich', text: 'Gut. Bis ins Pustertal. Im Lee.', mood: 'dry' }
    ]
  },
  {
    id: 'hq_pustertal',
    act: 1,
    actLabel: 'AKT I · KAPITEL 2',
    arcBeat: 'Ausnahme § 56 und ein Hofhund mit neuem Chef',
    regionId: 'pustertal',
    nextRegionId: 'eisacktal',
    title: 'Operation Gold-Ei',
    subtitle: 'Akt I · Ausnahme § 56',
    housingSatire:
      'In Südtirol gilt ein Bettenstopp, außer für „strukturschwache“ Flächen. Die Lindenwiese ist seit heute Nacht strukturschwach. Ein Mähroboter sorgt dafür, dass es so bleibt.',
    maxStars: 3,
    lootGoal: 32,
    rewardGlitzer: 36,
    rewardProviant: 55,
    targetX: 13080,
    targetY: 560,
    safehouseX: 13950,
    safehouseY: 660,
    scoutObjective: 'Späh den Pustertaler Hof aus. Im Süden steht ein Traktor, der noch warm ist.',
    infiltrateObjective: 'Schick Stoney ans Mäherkabel oder zu Kläff Bezos und hol 32 ★ Beute.',
    getawayObjective: 'Alarm am Hühnerstall! Ab in die Hecken oder ins Pustertaler Versteck.',
    midpointLine:
      'Stoney: „Gelber Kabelkanal. Den haben sie im Jänner verlegt. Also, das sieht man am Gelb.“',
    introBeats: [
      { who: 'Hennifer Lopez', text: 'Ihr seid die aus Sexten. Gut. Über Nacht haben sie unseren Hof abgesteckt. Ich wohne jetzt in einer „Luxus-Suite, Ausnahme § 56“.', mood: 'alert' },
      { who: 'Ich', text: 'Und was hat sich geändert?', mood: 'dry' },
      { who: 'Hennifer Lopez', text: 'Ein Ei kostet acht Euro. Ich sehe davon nichts.', mood: 'dry' },
      { who: 'Hennifer Lopez', text: 'Und vor dem Stall sitzt Kläff Bezos. Für die.', mood: 'alert' },
      { who: 'Ich', text: 'Letztes Jahr hat er noch aus Überzeugung gebellt.', mood: 'dry' },
      { who: 'Hennifer Lopez', text: 'Jetzt bellt er mit Vertrag.', mood: 'dry' },
      { who: 'Stoney', text: 'Der Mäher hängt an einer Ladestation. Die ist warm, und da war schon ein anderer Marder dran. Das muss ich klären. Du holst inzwischen ihre Kisten.', mood: 'chill' }
    ],
    getawayBeats: [
      { who: 'Stoney', text: 'Kläff Bezos ist wach. Du nimmst die Zaunlücke, ich nehm den Hund. Der läuft gern.', mood: 'alert' }
    ],
    victoryBeats: [
      { who: 'Ich', text: 'Fünfzig Kilo Hund, und du läufst ihm vor die Nase.', mood: 'dry' },
      { who: 'Stoney', text: 'Einer von uns muss ja durch die Lücken passen. Ich bin da zu breit gebaut.', mood: 'chill' },
      { who: 'Ich', text: 'Das war nicht der Grund.', mood: 'dry' },
      { who: 'Stoney', text: '… Sagen wir, ich hab was gutzumachen.', mood: 'dry' },
      { who: 'Ich', text: 'Bei wem?', mood: 'dry' },
      { who: 'Stoney', text: 'Im Eisacktal sitzt ein Rabe, der hat die Karten für das alles gezeichnet. Fragen wir lieber den.', mood: 'chill' }
    ]
  },
  {
    id: 'hq_eisacktal',
    act: 2,
    actLabel: 'AKT II · WENDUNG 1',
    arcBeat: 'Ein Rabe gesteht, ein Blatt hat Kratzer',
    regionId: 'eisacktal',
    nextRegionId: 'kaltern',
    title: 'Der große Törggelen-Coup',
    subtitle: 'Akt II · Karten aus der Luft',
    housingSatire:
      'An jedem Kastanienhang hängt ein Schlüsselkasten. Kartiert hat die Hänge ein Rabe, aus der Luft. Er sagt, er hat nicht gefragt, wofür.',
    maxStars: 3,
    lootGoal: 38,
    rewardGlitzer: 44,
    rewardProviant: 60,
    targetX: 10680,
    targetY: 560,
    safehouseX: 11520,
    safehouseY: 660,
    scoutObjective: 'Schau dir den Buschenschank unter Kloster Säben an. Im Süden hängt ein E-Bike am Kabel.',
    infiltrateObjective: 'Stoney wirft vom Dach der Torggl, du sammelst ein: 38 ★ und eine gelbe Mappe.',
    getawayObjective: 'Alle Laternen an! Ab in den Keschtnhain oder ins Eisacktaler Versteck.',
    midpointLine:
      'Stefan Rabe (von oben): „Nehmt die gelbe Mappe. Da steht drin, wen Elon Maus am Kalterer See bezahlt.“',
    introBeats: [
      { who: 'Stefan Rabe', text: 'Der Igel vom letzten Jahr. Du lebst ja noch. Ich hatte dich fest eingeplant.', mood: 'smug' },
      { who: 'Stefan Rabe', text: 'Und der daneben … warst du nicht bei Elon Maus in der Garage?', mood: 'smug' },
      { who: 'Stoney', text: 'Da verwechselst du mich. Marder schauen alle gleich aus.', mood: 'alert' },
      { who: 'Ich', text: 'Was für eine Garage?', mood: 'dry' },
      { who: 'Stoney', text: 'Frag ihn lieber, wer die Karten gezeichnet hat.', mood: 'alert' },
      { who: 'Stefan Rabe', text: 'Ich. Alle Sonnenhänge von Sexten bis Glurns. Bezahlt hat Elon Maus nie. Und dann hat er meinen Kastanienbaum eingezäunt.', mood: 'dry' },
      { who: 'Ich', text: 'Und erst der Baum hat dich gestört.', mood: 'dry' },
      { who: 'Stefan Rabe', text: 'Es ist ein sehr guter Baum. Da, das ist für dich. Kam mit dem Westwind, aus Glurns.', mood: 'smug' },
      { who: 'Ich', text: 'Ein Birnenblatt mit drei Kratzern. Drei heißt Gefahr. Igel Pop findet sonst alles super.', mood: 'alert' },
      { who: 'Stefan Rabe', text: 'Die Kasse steht im Buschenschank. Holt sie, dann bekommt ihr bei mir Freundschaftspreise. Die hat noch nie jemand gebraucht.', mood: 'smug' }
    ],
    getawayBeats: [
      { who: 'Stoney', text: 'Die Laternen gehen an. Unter die Kastanien, und tritt nicht auf die stacheligen Hüllen.', mood: 'alert' },
      { who: 'Ich', text: 'Ich bin eine stachelige Hülle.', mood: 'dry' }
    ],
    victoryBeats: [
      { who: 'Stefan Rabe', text: 'In der Kasse liegt eine Rechnung. Elon Maus zahlt Chiara Pfauragni dafür, dass sie stille Orte „Geheimtipp“ nennt. Dann kommen achthundert Busse, dann will da keiner mehr wohnen, dann kauft er.', mood: 'smug' },
      { who: 'Ich', text: 'Erst das Foto, dann der Zaun.', mood: 'dry' },
      { who: 'Ich', text: 'Stoney. Was war das mit der Garage?', mood: 'dry' },
      { who: 'Stoney', text: 'Das ist eine lange Geschichte.', mood: 'alert' },
      { who: 'Ich', text: 'Wir haben noch drei Täler.', mood: 'dry' },
      { who: 'Stoney', text: 'So lang ist sie auch wieder nicht. Im Bootshaus am Kalterer See liegt der Zeitplan für Glurns. Der ist jetzt wichtiger.', mood: 'alert' }
    ]
  },
  {
    id: 'hq_kaltern',
    act: 2,
    actLabel: 'AKT II · WENDEPUNKT',
    arcBeat: 'Der Termin für Glurns',
    regionId: 'kaltern',
    nextRegionId: 'meran',
    title: 'Pergola & Bootshaus',
    subtitle: 'Akt II · Der Termin für Glurns',
    housingSatire:
      'Fünfzig Wochen im Jahr steht die Seevilla leer. Im Bootshaus liegt der Abrissbescheid für die letzte freie Wiese im Vinschgau.',
    maxStars: 4,
    lootGoal: 44,
    rewardGlitzer: 52,
    rewardProviant: 65,
    targetX: 8280,
    targetY: 560,
    safehouseX: 9150,
    safehouseY: 660,
    scoutObjective: 'Zwei Wege hinein: durch die Vernatsch-Pergola im Norden oder über das Bootshaus im Süden.',
    infiltrateObjective: 'Stoney rüttelt an der Pergola, du knackst die Kisten im Bootshaus mit dem Kugel-Schub: 44 ★.',
    getawayObjective: '★4 am See! Das Schilf entlang ins Überetscher Versteck.',
    midpointLine:
      'Stoney: „Ich hab die Mappe. ‚Palabirnen-Wiese Glurns, Abriss, sofort.‘ Nimm den Rest und komm.“',
    introBeats: [
      { who: 'Ich', text: 'Zwei Wochen im Jahr wohnt hier jemand. Die anderen fünfzig brennt nur das Licht.', mood: 'dry' },
      { who: 'Stoney', text: 'Scheinwerfer, Kamera, Zaun. Für ein leeres Haus. Und wir haben daheim nicht einmal eine Tür.', mood: 'chill' },
      { who: 'Ich', text: 'Wir haben nicht einmal ein Daheim.', mood: 'dry' },
      { who: 'Stoney', text: 'Eben. Drüben an der Straße steht eine Ape, die ist noch warm. Sag was, wenn ich darf.', mood: 'chill' }
    ],
    getawayBeats: [
      { who: 'Stoney', text: 'Flutlicht am Steg, und ein Fuchs ist auch noch da. Ich hab die Akte. Ins Schilf, schnell.', mood: 'alert' }
    ],
    victoryBeats: [
      { who: 'Stoney', text: 'Da steht: „Cyber-Mäher MK-VI, Lieferung Glurns, diese Woche“. Der wartet gar nicht bis zum Herbst.', mood: 'alert' },
      { who: 'Ich', text: 'Was ist ein Cyber-Mäher?', mood: 'dry' },
      { who: 'Stoney', text: 'Ein Rasenmäher mit Panzerung.', mood: 'dry' },
      { who: 'Ich', text: 'Gegen wen?', mood: 'dry' },
      { who: 'Stoney', text: 'Steht nicht da. Gegen alles, glaub ich.', mood: 'dry' },
      { who: 'Ich', text: 'In Meran sitzt er selbst. Wir holen seine letzte Kasse, und Sau’l Goodman bekommt die Beweise.', mood: 'dry' },
      { who: 'Stoney', text: 'Bevor wir da hineingehen, muss ich dir was sagen.', mood: 'alert' },
      { who: 'Ich', text: 'Sag es mir nachher.', mood: 'dry' },
      { who: 'Stoney', text: 'Nachher ist es schlechter.', mood: 'dry' },
      { who: 'Ich', text: 'Das ist es immer. Komm.', mood: 'dry' }
    ]
  },
  {
    id: 'hq_meran',
    act: 2,
    actLabel: 'AKT II · TIEFPUNKT',
    arcBeat: 'Die Garage',
    regionId: 'meran',
    nextRegionId: 'vinschgau',
    title: 'Palmen & Pulverturm',
    subtitle: 'Akt II · Die Garage',
    housingSatire:
      'Elon Maus residiert unter Palmen. Zwei Mähroboter bewachen die Villa. Das Unangenehmste darin ist ein alter Dienstplan.',
    maxStars: 4,
    lootGoal: 50,
    rewardGlitzer: 64,
    rewardProviant: 70,
    targetX: 5840,
    targetY: 520,
    safehouseX: 6750,
    safehouseY: 660,
    scoutObjective: 'Geh die Promenade zum Pulverturm ab. Zwei Mähroboter drehen um die Villa ihre Runden.',
    infiltrateObjective: 'Stoney kappt die Kabel der Villa, du holst die Baukasse: 50 ★.',
    getawayObjective: '★4 in der Kurstadt! Durch die Obstwiesen ins Meraner Versteck.',
    midpointLine:
      'Elon Maus (Megafon): „Und er schnarcht!“ · Stoney: „Das stimmt auch noch.“',
    introBeats: [
      { who: 'Elon Maus', text: 'Der Igel. Und mein ehemaliger Mitarbeiter. Wie schön, ihr habt euch gefunden.', mood: 'smug' },
      { who: 'Ich', text: 'Dein was?', mood: 'alert' },
      { who: 'Elon Maus', text: 'Hat er es nicht erwähnt? Kabel, Abteilung Konkurrenz, den ganzen Jänner lang. Dafür gab es eine beheizte Garage.', mood: 'smug' },
      { who: 'Elon Maus', text: 'Getrennt haben wir uns wegen meines Dienstwagens. Er hat ihn markiert. Innen.', mood: 'dry' },
      { who: 'Ich', text: 'Stoney?', mood: 'dry' },
      { who: 'Stoney', text: 'Es waren minus zwölf Grad. Ich hab nicht gewusst, was er mit Sexten vorhat. Wie ich Glurns auf dem Plan gesehen hab, bin ich gegangen.', mood: 'alert' },
      { who: 'Elon Maus', text: 'Mein Angebot, Igel: ein ruhiges Nest unter Palmen, mietfrei, für eine Person.', mood: 'smug' },
      { who: 'Ich', text: 'Das ist genau das, was ich immer wollte. Wir nehmen trotzdem die Kasse.', mood: 'dry' },
      { who: 'Ich', text: 'Und du redest nachher. Jetzt mach das Tor auf.', mood: 'alert' }
    ],
    getawayBeats: [
      { who: 'Stoney', text: 'Jetzt geht alles an. Ich setz mich auf den Pulverturm, da schauen sie hin. Du nimmst die Obstwiesen.', mood: 'alert' }
    ],
    victoryBeats: [
      { who: 'Ich', text: 'Fünf Täler lang.', mood: 'dry' },
      { who: 'Stoney', text: 'Ich wollt es dir am See sagen.', mood: 'alert' },
      { who: 'Ich', text: 'Du hast für den gearbeitet, der mir ein Deck aufs Bett gebaut hat. Igel sind Einzelgänger. Das hat Gründe.', mood: 'dry' },
      { who: 'Stoney', text: 'Immer wenn ich wo die Wahrheit sag, kommt ein Besen. Bei dir hab ich gedacht, vielleicht nicht. … Passt schon. Dann geh halt allein nach Glurns.', mood: 'dry' },
      { who: 'Rosi Haselhoff', text: 'Geht das leiser? Ich übe Winterschlaf.', mood: 'dry' },
      { who: 'Ich', text: 'Jetzt schon?', mood: 'dry' },
      { who: 'Rosi Haselhoff', text: 'Man kann nicht früh genug anfangen. Er hat Mist gebaut, weil ihm kalt war. Du baust gerade Mist, und dir ist warm.', mood: 'dry' },
      { who: 'Rosi Haselhoff', text: 'So. Vertragt euch oder geht. Aber leise.', mood: 'chill' },
      { who: 'Stoney', text: '… Die ist für dich. Eine Palabirne, ungespritzt. Riecht ein bisschen nach mir.', mood: 'chill' },
      { who: 'Ich', text: 'Sie riecht sehr nach dir.', mood: 'dry' },
      { who: 'Ich', text: '… Du läufst im Lee. Und jetzt komm, Bruder.', mood: 'dry' },
      { who: 'Stoney', text: 'Hast du grad —', mood: 'alert' },
      { who: 'Ich', text: 'Nein.', mood: 'dry' }
    ]
  },
  {
    id: 'hq_vinschgau',
    act: 3,
    actLabel: 'AKT III · FINALE',
    arcBeat: 'Igel Pop, eine Mauer und zwanzig Gramm Größenwahn',
    regionId: 'vinschgau',
    nextRegionId: 'reschensee',
    title: 'Palabirnen-Paradies von Glurns',
    subtitle: 'Akt III · Cyber-Mäher MK-VI',
    housingSatire:
      'Vor Glurns liegt die letzte Wiese ohne Schild. Elon Maus bringt das Schild persönlich, auf einem gepanzerten Rasenmäher.',
    maxStars: 5,
    lootGoal: 60,
    rewardGlitzer: 95,
    rewardProviant: 110,
    targetX: 3180,
    targetY: 460,
    safehouseX: 4240,
    safehouseY: 660,
    scoutObjective: 'Geh zur Palabirnen-Wiese vor Glurns. Elon Maus ist schon unterwegs.',
    infiltrateObjective: 'Stoney kappt das Kabel vom Cyber-Mäher, dann rammst du. Dazu 60 ★ für die Villa Sonnenschein.',
    getawayObjective: '★5! Durch die Streuobstwiese heim in die Villa Sonnenschein.',
    midpointLine:
      'Igel Pop (von der Mauer): „Ihr macht das super! Sau’l hat den Stempel schon angefeuchtet!“',
    introBeats: [
      { who: 'Igel Pop', text: 'Schnauf, schnauf! Du hast mein Blatt gekriegt! Ich hab gewusst, dass du kommst! Also, gehofft. Gepackt hab ich auch.', mood: 'chill' },
      { who: 'Igel Pop', text: 'Und du hast jemanden mitgebracht! Du! Freiwillig!', mood: 'chill' },
      { who: 'Ich', text: 'Es hat sich ergeben.', mood: 'dry' },
      { who: 'Igel Pop', text: 'Er riecht sehr … anwesend.', mood: 'chill' },
      { who: 'Stoney', text: 'Stoney. Schön habt ihr es da. Keine Kamera, kein Schild, und die Mauer ist noch warm.', mood: 'chill' },
      { who: 'Elon Maus', text: 'Das Schild kommt gleich. „Vinschgau Glamping Resort“, genehmigt nach § 56. Ihr steht im Empfangsbereich.', mood: 'smug' },
      { who: 'Ich', text: 'Das ist ein Rasenmäher.', mood: 'dry' },
      { who: 'Elon Maus', text: 'Das ist der Cyber-Mäher MK-VI! Gebürsteter Edelstahl! Vierhunderttausend Euro!', mood: 'alert' },
      { who: 'Stoney', text: 'Das Kabel geht hinten links heraus. Ich hab einen Winter lang danebengeschlafen.', mood: 'smug' },
      { who: 'Ich', text: 'Du das Kabel. Ich den Rest.', mood: 'dry' }
    ],
    getawayBeats: [
      { who: 'Stoney', text: 'Jetzt blinkt alles, was er noch hat. Heim, Bruder.', mood: 'alert' }
    ],
    victoryBeats: [
      { who: 'Ich', text: 'Keine Miete, alte Bäume, und eine Mauer, die bis in den Jänner warm bleibt. Ich suche noch den Haken.', mood: 'dry' },
      { who: 'Igel Pop', text: 'Schau! Ich hab euch zwei Eingänge gebuddelt! Getrennte! Damit du sagen kannst, es ist keine WG!', mood: 'chill' },
      { who: 'Ich', text: 'Es ist keine WG.', mood: 'dry' },
      { who: 'Stoney', text: 'Zwei Eingänge und ein Dach. Für mich hat noch nie einer was gebuddelt.', mood: 'chill' },
      { who: 'Stoney', text: 'Du … oben am Reschensee steht ein Turm im Wasser. Den würd ich dir gern zeigen.', mood: 'dry' }
    ]
  },
  {
    id: 'hq_reschensee',
    act: 'epilogue',
    actLabel: 'EPILOG · ALT-GRAUN',
    arcBeat: 'Ein Dachstuhl unter Wasser',
    regionId: 'reschensee',
    nextRegionId: null,
    title: 'Mondschein am versunkenen Turm',
    subtitle: 'Epilog · Alt-Graun',
    housingSatire:
      '1950 wurde Graun für einen Stausee geflutet. Der Kirchturm durfte stehen bleiben. Im Dachstuhl haben Marder gewohnt, die hat keiner gezählt.',
    maxStars: 3,
    lootGoal: 35,
    rewardGlitzer: 80,
    rewardProviant: 80,
    targetX: 860,
    targetY: 560,
    safehouseX: 1680,
    safehouseY: 660,
    scoutObjective: 'Geh ans Ufer von Alt-Graun. Der Turm steht im Wasser, davor parkt ein Oldtimer aus den Siebzigern.',
    infiltrateObjective: 'Hol die kleine goldene Glocke und 35 ★ vom Ufer.',
    getawayObjective: 'Am Ufer steht ein Nachtfotograf mit Flutlicht. Bring die Glocke ins Versteck.',
    midpointLine:
      'Stoney (leise): „Unter dem obersten Balken war das Nest. So erzählt man es bei uns.“',
    introBeats: [
      { who: 'Stoney', text: 'Da ist er.', mood: 'chill' },
      { who: 'Ich', text: 'Da steht ein Kirchturm im Wasser.', mood: 'dry' },
      { who: 'Stoney', text: 'Da war ein Dorf dran. Graun. 1950 haben sie den See aufgestaut. Oben im Dachstuhl hat mein Urgroßvater gewohnt.', mood: 'chill' },
      { who: 'Stoney', text: 'Seither hat bei uns keiner mehr ein Dach gehabt, das geblieben ist. Scheune, Motorraum, Scheune. Irgendwann kam immer ein Besen.', mood: 'dry' },
      { who: 'Ich', text: 'Ich hatte einmal sieben Nächte lang Angst vor etwas. Am Ende war es nur Wasser.', mood: 'dry' },
      { who: 'Stoney', text: 'Bei uns auch.', mood: 'dry' },
      { who: 'Ich', text: '… Ja.', mood: 'dry' },
      { who: 'Stoney', text: 'Am Ufer liegt eine kleine Glocke. Die hätt ich gern im Regal.', mood: 'chill' }
    ],
    getawayBeats: [
      { who: 'Stoney', text: 'Ein Fotograf mit Flutlicht. Der will nur den Turm. Duck dich, sonst sind wir der Vordergrund.', mood: 'alert' }
    ],
    victoryBeats: [
      { who: 'Stoney', text: 'Die Glocke steht im Regal. Das Regal steht unter einem Dach. Ich hab zweimal nachgeschaut.', mood: 'chill' },
      { who: 'Ich', text: 'Mein Eingang ist der linke.', mood: 'dry' },
      { who: 'Stoney', text: 'Ich weiß, Bruder.', mood: 'chill' },
      { who: 'Ich', text: 'Zwei Meter Abstand.', mood: 'dry' },
      { who: 'Stoney', text: 'Ich weiß.', mood: 'chill' },
      { who: 'Ich', text: '… Im Winter einer.', mood: 'dry' }
    ]
  }
];

export const CYBER_BOSS_PHASE_LINES: readonly string[] = [
  'Elon Maus: „Das war gebürsteter Edelstahl! Wisst ihr, wie lange man das bürstet?“',
  'Elon Maus: „Wisst ihr, wer alles Mäuse frisst? Alle! Ich habe eine Liste!“'
];

export const CYBER_BOSS_DEFEAT_BEATS: readonly DialogueBeat[] = [
  {
    who: 'Elon Maus',
    text: 'Zwanzig Gramm! Wisst ihr, wie das ist? Eulen, Füchse, Katzen, Marder. Wenn es sich ergibt, sogar Igel. Ich wollte einmal auf der richtigen Seite vom Zaun sein.',
    mood: 'alert'
  },
  {
    who: 'Ich',
    text: 'Rosi Haselhoff wiegt auch zwanzig Gramm. Die legt sich einfach hin.',
    mood: 'dry'
  },
  {
    who: 'Sau’l Goodman',
    text: 'Sau’l Goodman, Rechtsbeistand. Dein Antrag nach § 56 ist abgelehnt. Ich habe ihn geschreddert, das ist juristisch dasselbe. Alles sau gut, Mann.',
    mood: 'smug'
  },
  {
    who: 'Stoney',
    text: 'Er geht zu Fuß Richtung Brenner. Ohne Blech schaut er aus wie eine Maus.',
    mood: 'chill'
  }
];

export const SIDE_QUESTS: readonly SideQuestDef[] = [
  {
    id: UHR_QUEST,
    regionId: 'sexten',
    giver: 'Hahn Solo',
    title: 'Zehn Uhr ist Check-out',
    description:
      'Auf der Wiese von Hahn Solo stehen Glampingzelte, und krähen darf er nur noch zur vollen Stunde. Die Gäste halten sich an die Hausordnung. Fünf Berge wissen, wie spät es ist. Es kommt darauf an, wo man steht.',
    kind: 'sabotage',
    ...SOLO,
    rewardGlitzer: 22,
    rewardProviant: 26,
    introBeats: UHR_INTRO,
    completeBeats: UHR_COMPLETE
  },
  {
    id: 'sq_bill_murmel',
    regionId: 'sexten',
    giver: 'Bill Murmel',
    title: 'Selfie-Steuer an den Drei Zinnen',
    description: 'Am Aussichtspunkt fällt den Wanderern beim Fotografieren alles Mögliche hinunter. Bill Murmel hätte es gern. Bücken will er sich nicht.',
    kind: 'talk_fetch',
    x: 15020,
    y: 430,
    rewardGlitzer: 20,
    rewardProviant: 30,
    introBeats: [
      { who: 'Bill Murmel', text: 'Hundert Leute am Tag, alle dasselbe Foto. Und jeder lässt dabei etwas fallen. Holt mir drei Sachen, ihr kriegt die Hälfte.', mood: 'smug' },
      { who: 'Ich', text: 'Und was machst du?', mood: 'dry' },
      { who: 'Bill Murmel', text: 'Ich verwalte.', mood: 'smug' }
    ],
    completeBeats: [
      { who: 'Bill Murmel', text: 'Ein Objektivdeckel, ein Müsliriegel, ein Selfie-Clip. Den Riegel kriegt Onkel Ferdl. Dann redet er zehn Minuten nichts.', mood: 'smug' }
    ]
  },
  {
    id: 'sq_buddel_pustertal',
    regionId: 'pustertal',
    giver: 'Buddel Spencer',
    title: 'Riggertalschleife · Pustertal',
    description: 'Ein fester Stoß gegen die Wurzeln, dann ist Buddel Spencers Tunnel vom Pustertal nach Westen offen. Ohne Umsteigen in Franzensfeste.',
    kind: 'tunnel',
    x: 13580,
    y: 910,
    rewardGlitzer: 16,
    rewardProviant: 20,
    unlocksTunnel: 'pustertal',
    introBeats: [
      { who: 'Buddel Spencer', text: 'Eine Wurzel noch, dann ist der Tunnel durch. Pustertal bis Bozen, ohne Umsteigen in Franzensfeste. Die da oben bauen an derselben Strecke, mit Baggern. Hau einmal fest dagegen.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Buddel Spencer', text: 'Röhre frei. Im Zeitplan bin ich auch, weil ich keinen hab. Auf der Karte (M oder Minimap) siehst du, wo du einsteigst. Basta.', mood: 'chill' }
    ]
  },
  {
    id: 'sq_biathlon_antholz',
    regionId: 'pustertal',
    giver: 'Antholz Biathlon 2026',
    title: 'Fünf Scheiben in Antholz',
    description: 'In Antholz stehen noch die fünf Scheiben von Olympia 2026. Geschossen wird mit Tannenzapfen.',
    kind: 'talk_fetch',
    x: 12580,
    y: 880,
    rewardGlitzer: 32,
    rewardProviant: 30,
    introBeats: [
      { who: 'Stoney', text: 'Fünf Scheiben, Bruder. Du schießt, ich kommentiere.', mood: 'smug' },
      { who: 'Ich', text: 'Ich habe kein Gewehr.', mood: 'dry' },
      { who: 'Stoney', text: 'Du hast Tannenzapfen. Und Zeit.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Stoney', text: 'Fünf von fünf. Keine Strafrunde.', mood: 'chill' },
      { who: 'Ich', text: 'Gut. Ich wäre sie nicht gelaufen.', mood: 'dry' }
    ]
  },
  {
    id: PRAGS_QUEST,
    regionId: 'pustertal',
    giver: 'Terence Murmel',
    title: 'Boot neun, bitte zurück',
    description:
      'Am Pragser Wildsee steht ein Murmeltier in der Schlange für die Ruderboote, seit 2011. Es will nur heim: unter den Seekofel, durch eine Tür, zu der man nur übers Wasser kommt.',
    kind: 'sabotage',
    ...TERENCE,
    rewardGlitzer: 34,
    rewardProviant: 20,
    introBeats: PRAGS_INTRO,
    completeBeats: PRAGS_COMPLETE
  },
  {
    id: 'sq_kim_alm',
    regionId: 'pustertal',
    giver: 'Kim Kuhdashian',
    title: 'Welche Glocke schöner ist',
    description: 'Kim Kuhdashian und Milka Kunis streiten, wessen Glocke schöner glänzt. Gesucht wird eine unabhängige Jury. Es gibt Honorar.',
    kind: 'talk_fetch',
    x: 12440,
    y: 340,
    rewardGlitzer: 24,
    rewardProviant: 25,
    introBeats: [
      { who: 'Kim Kuhdashian', text: 'Milka sagt, ihre Glocke glänzt schöner als meine. Seither reden wir nicht mehr. Wir bimmeln nur noch. Du bist jetzt die Jury.', mood: 'smug' }
    ],
    completeBeats: [
      { who: 'Stoney', text: 'Zwei Kühe, eine Frage, vierundzwanzig Glitzer. Wir sollten öfter beraten.', mood: 'chill' }
    ]
  },
  {
    id: 'sq_buddel_eisacktal',
    regionId: 'eisacktal',
    giver: 'Buddel Spencer',
    title: 'Südtirol-Tiefbau · Eisacktal',
    description: 'Eine Kastanienwurzel trennt den Eisacktaler Schacht vom restlichen Netz.',
    kind: 'tunnel',
    x: 11180,
    y: 920,
    rewardGlitzer: 18,
    rewardProviant: 20,
    unlocksTunnel: 'eisacktal',
    introBeats: [
      { who: 'Buddel Spencer', text: 'Kastanienwurzeln. Das Zäheste, was es gibt, gleich nach meiner Tante. Einmal kurz dagegen, dann ist die Station offen.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Buddel Spencer', text: 'Station Eisacktal. Bitte nicht auf die Würmer treten, die gehören zum Betrieb.', mood: 'chill' }
    ]
  },
  {
    id: SECEDA_QUEST,
    regionId: 'eisacktal',
    giver: 'Murmel Monroe',
    title: 'Nur ich und die Berge',
    description:
      'Unter der Seceda steht ein 5-€-Drehkreuz auf einer Wiese ohne Zaun. Davor eine Schlange, dahinter Chiara Pfauragni: „Ganz allein mit der Natur“. Schau dir das Foto aus der Nähe an.',
    kind: 'sabotage',
    x: 11492,
    y: 272,
    rewardGlitzer: 30,
    rewardProviant: 20,
    introBeats: [
      { who: 'Stoney', text: 'Bruder, da steht eine Tür auf der Wiese. Ohne Haus.', mood: 'chill' },
      { who: 'Ich', text: 'Ein Drehkreuz. Links davon ist Wiese, rechts davon ist Wiese. Und davor eine Schlange bis ins Tal.', mood: 'dry' },
      { who: 'Murmel Monroe', text: 'Murmel Monroe, meine Wiese. Fünf Euro fürs Foto. Kinder und Einheimische zahlen nichts.', mood: 'smug' },
      { who: 'Ich', text: 'Ich bin hier geboren. Unter einem Laubhaufen. Zählt das?', mood: 'dry' },
      { who: 'Murmel Monroe', text: 'Das sagt jeder Zweite. Der letzte kam aus Düsseldorf.', mood: 'smug' },
      { who: 'Murmel Monroe', text: 'Ehrlich? Ich will das Geld gar nicht. Ich hab nicht einmal Taschen. Aber seit die Blaue da hinten uns als Geheimtipp gepostet hat, laufen mir jeden Tag tausend Schuhe übers Schlafzimmer.', mood: 'dry' },
      { who: 'Ich', text: 'Und das Drehkreuz hilft?', mood: 'dry' },
      { who: 'Murmel Monroe', text: 'Nein. Jetzt fotografieren sie das Drehkreuz.', mood: 'dry' },
      { who: 'Stoney', text: 'Welche Blaue?', mood: 'chill' },
      { who: 'Murmel Monroe', text: 'Chiara Pfauragni. Die mit dem Rad.', mood: 'smug' },
      { who: 'Ich', text: 'Hier oben ist Radfahren verboten.', mood: 'dry' },
      { who: 'Murmel Monroe', text: 'Das andere Rad.', mood: 'smug' }
    ],
    completeBeats: [
      { who: 'Chiara Pfauragni', text: '*Klack.* … Warum geht das nicht auf?', mood: 'alert' },
      { who: 'Murmel Monroe', text: 'Raus kostet auch fünf.', mood: 'smug' },
      { who: 'Chiara Pfauragni', text: 'Ich hab nur Reichweite!', mood: 'alert' },
      { who: 'Stoney', text: 'Links und rechts ist Wiese. Soll ich’s ihr sagen?', mood: 'chill' },
      { who: 'Ich', text: 'Nein.', mood: 'dry' },
      { who: 'Murmel Monroe', text: 'Dilan, Stacheltier. Nimm die Kasse mit. Ich hab ja keine Taschen.', mood: 'chill' },
      {
        who: 'Ich',
        text: 'Echt: 2025 haben Grundbesitzer auf der Seceda wirklich so ein Drehkreuz aufgestellt. Fünf Euro, Kinder und Einheimische gratis, aus Protest gegen das Gedränge auf ihren Wiesen. Einen Gratisweg zur Aussicht gab es auch. Erfunden: das Murmeltier an der Kasse.',
        mood: 'dry'
      }
    ]
  },
  {
    id: VILLNOESS_QUEST,
    regionId: 'eisacktal',
    giver: 'Elton Schur',
    title: 'Vier Minuten',
    description:
      'Vor dem Kirchlein in Villnöss hält ein Reisebus nach dem anderen: aussteigen, knipsen, einsteigen. Das Brillenschaf Elton Schur hätte gern, dass einmal einer länger bleibt.',
    kind: 'sabotage',
    ...ELTON,
    rewardGlitzer: 30,
    rewardProviant: 25,
    introBeats: VILLNOESS_INTRO,
    completeBeats: VILLNOESS_COMPLETE
  },
  {
    id: SPATZEN_QUEST,
    regionId: 'eisacktal',
    giver: 'Tschilp Collins',
    title: 'Es geht hurtig durch Fleiß',
    description:
      'Die Kastelruther Spatzen sind fünf Spatzen, sitzen auf fünf Drähten und haben Hunger. Unten warten Fans mit Brezen. Sitzt jeder auf dem richtigen Ton, wird geschunkelt, und beim Schunkeln hält keiner etwas fest.',
    kind: 'sabotage',
    ...DRUM,
    rewardGlitzer: 24,
    rewardProviant: 40,
    introBeats: SPATZEN_INTRO,
    completeBeats: SPATZEN_COMPLETE
  },
  {
    id: KARER_QUEST,
    regionId: 'eisacktal',
    giver: 'Harry Rindini',
    title: 'Abgetaucht',
    description:
      'Harry Rindini war einmal Hexenmeister von Masaré. Er hat der Nixe vom Karersee einen Regenbogen nachgeworfen und möchte sich entschuldigen. Dazu müssen erst die Drohnen vom Himmel und dann fünf Scherben ins Mondlicht.',
    kind: 'sabotage',
    ...HARRY,
    rewardGlitzer: 32,
    rewardProviant: 25,
    introBeats: KARER_INTRO,
    completeBeats: KARER_COMPLETE
  },
  {
    id: 'sq_falter_white',
    regionId: 'eisacktal',
    giver: 'Falter White',
    title: 'Ein Stück Dunkelheit',
    description: 'Am Buschenschank brennt die ganze Nacht eine Werbelaterne. Falter White bittet Stoney, sie auszumachen, bevor er schwach wird.',
    kind: 'sabotage',
    x: 10356,
    y: 604,
    rewardGlitzer: 26,
    rewardProviant: 25,
    introBeats: [
      { who: 'Falter White', text: 'Falter White. Der vom letzten Jahr war mein Vater. Ich habe seinen Namen geerbt und seine Schwäche für Laternen.', mood: 'dry' },
      { who: 'Falter White', text: 'Die da drüben schaut mich seit einer Stunde an. Kann dein Marder etwas tun, bevor ich hinfliege?', mood: 'alert' }
    ],
    completeBeats: [
      { who: 'Falter White', text: 'Dunkel. Schön. Echt: Künstliches Licht hält Nachtfalter gefangen, bis sie erschöpft sind. Dann fehlen sie an den Blüten und auf dem Speiseplan von Fledermäusen und Igeln.', mood: 'chill' },
      { who: 'Falter White', text: 'Erfunden: dass es mir nichts mehr ausmacht. … Ist sie wirklich aus?', mood: 'dry' }
    ]
  },
  {
    id: 'sq_watten_eisacktal',
    regionId: 'eisacktal',
    giver: 'Watten-Runde',
    title: 'Watten am Weinfass',
    description: 'Zwei gegen zwei am Weinfass: du und Stoney gegen Sepp den Schlaudachs und Gitti die Fuchs-Wirtin. Stoney deutet. Nicht immer unauffällig.',
    kind: 'talk_fetch',
    x: 10180,
    y: 780,
    rewardGlitzer: 32,
    rewardProviant: 30,
    introBeats: [
      { who: 'Stoney', text: 'Sepp und Gitti suchen zwei zum Watten. Bis sieben Punkte. Schau mir beim Spielen ins Gesicht, Bruder, ich deute dir, was ich hab.', mood: 'chill' },
      { who: 'Ich', text: 'Das ist Schummeln.', mood: 'dry' },
      { who: 'Stoney', text: 'Beim Watten ist das die Regel.', mood: 'smug' }
    ],
    completeBeats: [
      { who: 'Stoney', text: 'Gewonnen. Sepp will die Karten nachzählen.', mood: 'chill' },
      { who: 'Ich', text: 'Soll er. Es sind dreiunddreißig.', mood: 'dry' }
    ]
  },
  {
    id: 'sq_oetzi_bozen',
    regionId: 'eisacktal',
    giver: 'Bozen · Ötzi-Museum',
    title: 'Fünftausend Jahre mietfrei',
    description: 'In Bozen liegt der Ötzi im Museum. Vor der Tür steht ein Souvenirkorb, und darin liegt ein kleines Kupferbeil.',
    kind: 'talk_fetch',
    x: 9640,
    y: 420,
    rewardGlitzer: 28,
    rewardProviant: 25,
    introBeats: [
      { who: 'Ich', text: 'Da drin liegt der Ötzi. Fünftausenddreihundert Jahre im Eis. Keine Miete, keine Kündigung.', mood: 'dry' },
      { who: 'Stoney', text: 'Und dann haben sie ihn geweckt.', mood: 'chill' },
      { who: 'Ich', text: 'Er ist nicht aufgewacht.', mood: 'dry' },
      { who: 'Stoney', text: 'Hätt ich auch nicht gemacht. … Du, in dem Korb da liegt ein Kupferbeil.', mood: 'dry' }
    ],
    completeBeats: [
      { who: 'Ich', text: 'Eingepackt. Fürs neue Zuhause. Man weiß nie, wer klopft.', mood: 'dry' },
      { who: 'Ich', text: 'Echt: Das richtige Kupferbeil liegt drinnen beim Ötzi. Das Metall kam aus der Toskana. Schon damals war das Teure von auswärts.', mood: 'dry' }
    ]
  },
  {
    id: 'sq_saul_kaltern',
    regionId: 'kaltern',
    giver: 'Sau’l Goodman',
    title: 'Rechtlich graue Hecke',
    description: 'Zwei PRIVAT-Schilder vor einer Villa, in der fünfzig Wochen im Jahr niemand wohnt. Sau’l Goodman legt das Recht aus, ihr legt die Schilder um.',
    kind: 'talk_fetch',
    x: 8820,
    y: 900,
    rewardGlitzer: 30,
    rewardProviant: 25,
    introBeats: [
      { who: 'Sau’l Goodman', text: 'Paragraph 13 Heckenrecht: Steht ein Haus fünfzig Wochen leer, gehört das Fallobst dem, der sich bückt.', mood: 'smug' },
      { who: 'Ich', text: 'Den Paragraphen gibt es?', mood: 'dry' },
      { who: 'Sau’l Goodman', text: 'Ab morgen. Da stehen nur noch zwei Schilder im Weg. Ich darf sie als Anwalt nicht umwerfen. Wegschauen darf ich.', mood: 'smug' }
    ],
    completeBeats: [
      { who: 'Sau’l Goodman', text: 'Zwei Schilder, umgefallen. Der Wind, würde ich sagen. Ich habe ihn schon vertreten. Hier ist euer Anteil.', mood: 'smug' }
    ]
  },
  {
    id: 'sq_pfauragni_kaltern',
    regionId: 'kaltern',
    giver: 'Chiara Pfauragni',
    title: 'Ein Geheimtipp weniger',
    description: 'Chiara Pfauragni filmt sich am Kalterer See und nennt ihn vor 4,2 Millionen Leuten „geheim“. Bezahlt wird sie von Elon Maus.',
    kind: 'sabotage',
    x: 7660,
    y: 415,
    rewardGlitzer: 30,
    rewardProviant: 25,
    introBeats: [
      { who: 'Chiara Pfauragni', text: 'Ihr Lieben, ich habe einen See gefunden, den wirklich niemand kennt. Er liegt direkt neben dem Parkplatz. Morgen seid ihr alle da, ja?', mood: 'smug' },
      { who: 'Ich', text: 'Der ist auf jeder Landkarte.', mood: 'dry' },
      { who: 'Chiara Pfauragni', text: 'Auf meiner nicht. Ich habe keine.', mood: 'smug' }
    ],
    completeBeats: [
      { who: 'Chiara Pfauragni', text: 'Der Standort ist gelöscht. Den See gibt es nicht mehr. Ich fliege nach Ibiza, da kennt mich keiner.', mood: 'alert' },
      { who: 'Stoney', text: 'Achthundert Busse weniger. Und das Ringlicht hat sie dagelassen.', mood: 'chill' }
    ]
  },
  {
    id: 'sq_buddel_kaltern',
    regionId: 'kaltern',
    giver: 'Buddel Spencer',
    title: 'Südtirol-Tiefbau · Kalterer See',
    description: 'Buddel Spencer hat am Überetscher Ufer einen Schacht gegraben. Bis jetzt ist er trocken.',
    kind: 'tunnel',
    x: 7620,
    y: 920,
    rewardGlitzer: 20,
    rewardProviant: 20,
    unlocksTunnel: 'kaltern',
    introBeats: [
      { who: 'Buddel Spencer', text: 'Knapp über dem Grundwasser. Einen Meter tiefer, und ich hab ein Hallenbad. Hilf mir mit der Wurzel.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Buddel Spencer', text: 'Station Kalterer See. Handtücher bringt ihr selber mit.', mood: 'chill' }
    ]
  },
  {
    id: 'sq_rosi_meran',
    regionId: 'meran',
    giver: 'Rosi Haselhoff',
    title: 'Puls unter zwanzig',
    description:
      'Rosi Haselhoff gibt in Meran Atemkurse gegen Mietstress. Früher war sie Rettungsschwimmerin und hatte einen Hit. Sie redet ungern darüber.',
    kind: 'talk_fetch',
    x: 6320,
    y: 340,
    rewardGlitzer: 26,
    rewardProviant: 40,
    introBeats: [
      { who: 'Rosi Haselhoff', text: 'Kastanie. Du atmest immer noch wie eine Luftpumpe.', mood: 'dry' },
      { who: 'Stoney', text: 'Moment. Rosi Haselhoff? Die mit „Looking for Moos“? Das ist bei mir in jedem Motorraum gelaufen.', mood: 'alert' },
      { who: 'Rosi Haselhoff', text: 'Das war 1989.', mood: 'dry' },
      { who: 'Ich', text: 'Haselmäuse werden höchstens sechs.', mood: 'dry' },
      { who: 'Rosi Haselhoff', text: 'Ich hab viel geschlafen. Hinlegen. Einatmen.', mood: 'dry' }
    ],
    completeBeats: [
      { who: 'Rosi Haselhoff', text: 'Echt: Im Winterschlaf sinkt der Puls eines Igels von fast zweihundert auf unter zwanzig Schläge. Erfunden: die Rettungsschwimmerin. Haselmäuse gehen nicht ins Wasser. Ich war nur wegen der Boje dort.', mood: 'chill' }
    ]
  },
  {
    id: MANDLN_QUEST,
    regionId: 'meran',
    giver: 'Krötney Spears',
    title: 'Das Dreizehnte',
    description:
      'Oberhalb von Meran, bei den Lärchen, zählt eine Kröte jeden Abend dieselben zwölf Steinmänner. Seit Kurzem kommt sie auf dreizehn. Zähl nach.',
    kind: 'talk_fetch',
    ...KEEPER,
    rewardGlitzer: 32,
    rewardProviant: 15,
    introBeats: MANDLN_INTRO,
    completeBeats: MANDLN_COMPLETE
  },
  {
    id: WEST_QUEST,
    regionId: 'meran',
    giver: SISI,
    title: 'Der Stempelpass',
    description:
      'Sieben Orte zwischen Meran und dem Reschen, an jedem ein Stempelkasten, ein Gästebuch und jemand, der vorher etwas will. Den Pass hat ein gewisser Günther vergessen.',
    kind: 'talk_fetch',
    ...STATIONS[0]!.at,
    rewardGlitzer: 36,
    rewardProviant: 40,
    introBeats: INTROS.schloss,
    completeBeats: WEST_COMPLETE
  },
  {
    id: 'sq_buddel_meran',
    regionId: 'meran',
    giver: 'Buddel Spencer',
    title: 'Südtirol-Tiefbau · Meran',
    description: 'Der Meraner Tunnel führt unter der Kurpromenade durch. Es fehlt nur noch eine Wurzel.',
    kind: 'tunnel',
    x: 5220,
    y: 920,
    rewardGlitzer: 22,
    rewardProviant: 25,
    unlocksTunnel: 'meran',
    introBeats: [
      { who: 'Buddel Spencer', text: 'Unter der Kurpromenade durch. Oben zahlen sie Kurtaxe, unten zahlst du mit einem Stoß gegen die Wurzel.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Buddel Spencer', text: 'Station Meran. Wenn es tropft, ist das die Therme.', mood: 'chill' }
    ]
  },
  {
    id: 'sq_wolf_meran',
    regionId: 'meran',
    giver: 'Wolf mit Klemmbrett',
    title: 'Formular 47B',
    description: 'Ein Herdenschutzzaun mit Laser löst bei jedem Igel aus. Das Formular dazu muss jedes Mal der Wolf ausfüllen. Er hat nichts getan.',
    kind: 'talk_fetch',
    x: 5160,
    y: 760,
    rewardGlitzer: 28,
    rewardProviant: 30,
    introBeats: [
      { who: 'Wolf mit Klemmbrett', text: 'Bitte nicht niesen. Sonst geht der Zaun los, und ich muss wieder Formular 47B ausfüllen. „Annäherung, großräumig“.', mood: 'dry' },
      { who: 'Ich', text: 'Das vorhin war ich.', mood: 'dry' },
      { who: 'Wolf mit Klemmbrett', text: 'Ich weiß. Igel sind im Formular nicht vorgesehen.', mood: 'dry' },
      { who: 'Stoney', text: 'Welches Kabel ist es denn?', mood: 'smug' },
      { who: 'Wolf mit Klemmbrett', text: 'Ich bin im Verfahren. Ich darf dir nicht sagen, dass es das blaue ist.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Wolf mit Klemmbrett', text: 'Still. Das ist die erste Stunde heute, in der mich keiner verdächtigt. Nehmt das Klemmbrett mit. Vergelt’s Gott.', mood: 'chill' }
    ]
  },
  {
    id: 'sq_reschen_clue',
    regionId: 'vinschgau',
    giver: 'Stefan Rabe',
    title: 'Spur zum versunkenen Turm',
    description: 'Stefan Rabe kennt einen Weg hinauf zum Reschensee. Er verlangt nichts dafür. Das ist ungewöhnlich.',
    kind: 'hehler_tip',
    x: 3860,
    y: 900,
    rewardGlitzer: 28,
    rewardProviant: 30,
    unlocksTunnel: 'vinschgau',
    unlocksReschenseeHint: true,
    introBeats: [
      { who: 'Stefan Rabe', text: 'Im Nordwesten liegt ein See, aus dem schaut ein Kirchturm heraus. Am Ufer steht ein Wagen, den seit den Siebzigern keiner abgeholt hat. Ich zeige euch den Weg.', mood: 'smug' },
      { who: 'Ich', text: 'Was kostet das?', mood: 'dry' },
      { who: 'Stefan Rabe', text: 'Nichts. Schau nicht so.', mood: 'dry' }
    ],
    completeBeats: [
      { who: 'Stoney', text: 'Ein Kirchturm im Wasser. … Den kenn ich, Bruder. Da müssen wir hin.', mood: 'dry' }
    ]
  },
  {
    id: 'sq_igel_pop_vinschgau',
    regionId: 'vinschgau',
    giver: 'Igel Pop',
    title: 'Nachbar ohne Miete',
    description: 'Igel Pop wohnt schon am Sonnenberg und weiß alles über Trockenmauern. Er fragt es auch ab.',
    kind: 'talk_fetch',
    x: 2480,
    y: 340,
    rewardGlitzer: 32,
    rewardProviant: 45,
    introBeats: [
      { who: 'Igel Pop', text: 'Da seid ihr ja! Ich hab jeden Abend gewartet! Also, am Dienstag nicht, da waren Käfer. Aber sonst jeden!', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Igel Pop', text: 'Echt: In alten Birnbäumen und Trockenmauern wohnen Käfer, Siebenschläfer und Eidechsen, manchmal alle in derselben Ritze. Erfunden: dass ich deine zwei Meter Abstand einhalte! Nein, echt! Ich mach das! Ich miss es ab!', mood: 'chill' }
    ]
  },
  {
    id: 'sq_waalschelle_vinschgau',
    regionId: 'vinschgau',
    giver: 'Waalschelle',
    title: 'Wenn die Waalschelle schweigt',
    description: 'Im Waal stecken zwei Dämme aus Ästen, seither schweigt die Waalschelle. Räum sie mit dem Kugel-Schub weg.',
    kind: 'sabotage',
    x: 2760,
    y: 622,
    rewardGlitzer: 30,
    rewardProviant: 35,
    introBeats: [
      { who: 'Ich', text: 'Hörst du das?', mood: 'dry' },
      { who: 'Stoney', text: 'Nein.', mood: 'chill' },
      { who: 'Ich', text: 'Eben. Die Waalschelle steht still. Weiter oben steckt etwas im Waal.', mood: 'dry' },
      { who: 'Stoney', text: 'Äste, keine Kabel. Das ist deine Abteilung.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Stoney', text: 'Klack. Klack. Klack.', mood: 'chill' },
      { who: 'Ich', text: 'Echt: An der Waalschelle hat der Waaler gehört, dass das Wasser läuft. War sie still, musste er los, auch mitten in der Nacht.', mood: 'dry' },
      { who: 'Stoney', text: 'Ein Beruf, bei dem man frei hat, solang es Krach macht. Den hätt ich genommen.', mood: 'chill' }
    ]
  },
  {
    id: 'sq_glocken_reschen',
    regionId: 'reschensee',
    giver: 'Alt-Graun Ufer',
    title: 'Die Glocken von Alt-Graun',
    description: 'Am Ufer von Alt-Graun hört man nachts Glocken. Im Turm hängen seit 1950 keine mehr.',
    kind: 'talk_fetch',
    x: 680,
    y: 470,
    rewardGlitzer: 28,
    rewardProviant: 25,
    introBeats: [
      { who: 'Ich', text: 'Hörst du das Läuten?', mood: 'dry' },
      { who: 'Stoney', text: 'Die Glocken haben sie 1950 abgenommen, bevor das Wasser kam.', mood: 'dry' },
      { who: 'Ich', text: 'Und was läutet dann?', mood: 'dry' },
      { who: 'Stoney', text: 'Das fragt man hier nicht. Die Leute sagen, in stillen Winternächten hört man sie noch.', mood: 'chill' }
    ],
    completeBeats: [
      { who: 'Ich', text: 'Wir haben noch eine Weile zugehört. Keiner hat etwas gesagt. Nicht einmal Stoney.', mood: 'dry' }
    ]
  }
];

export const RENTAL_ADS: readonly RentalAdDef[] = [
  {
    id: 'ad_sexten',
    regionId: 'sexten',
    x: 15890,
    y: 590,
    headline: 'BESETZT! · Dolomiten-Reisig-Chalet',
    body: '„Laubhaufen mit Blick auf die Drei Zinnen. 450 € die Nacht, Endreinigung 3 kg Moos. Keine Igel, keine Marder.“',
    stoneyComment: 'Stoney: „Was wird bei einem Laubhaufen eigentlich gereinigt?“'
  },
  {
    id: 'ad_pustertal',
    regionId: 'pustertal',
    x: 13462,
    y: 566,
    headline: 'AUSNAHME § 56 · Parzelle 4B',
    body: '„Moos-Suite in strukturschwacher Lage. Pflegeleichter Schottergarten, Mähroboter rund um die Uhr, garantiert insektenfrei.“',
    stoneyComment: 'Stoney: „Was mäht der Roboter im Schotter?“'
  },
  {
    id: 'ad_eisacktal',
    regionId: 'eisacktal',
    x: 11220,
    y: 510,
    headline: 'AUSGEBUCHT! · Törggelen-Airbnb Astloch',
    body: '„Bis November an Eichhörnchen aus München vergeben. Check-out 9 Uhr. Vergrabene Nüsse gehen in den Besitz des Hauses über.“',
    stoneyComment: 'Stoney: „Um neun leg ich mich erst hin.“'
  },
  {
    id: 'ad_kaltern',
    regionId: 'kaltern',
    x: 8960,
    y: 500,
    headline: 'PRIVAT! · See-Zweitwohnsitz Nr. 12',
    body: '„Wurzelhöhle einer Siebenschläferfamilie aus Mailand. 50 Wochen im Jahr leer. Betreten löst Alarm aus.“',
    stoneyComment: 'Stoney: „Siebenschläfer mit Zweitwohnsitz. Die sind ja im ersten schon nie wach.“'
  },
  {
    id: 'ad_meran',
    regionId: 'meran',
    x: 6460,
    y: 500,
    headline: 'IMMO-MAUS AG · Micro-Living Meran',
    body: '„Charmantes Regenrohr, 11 cm, beste Tappeiner-Lage. 900 Käfer kalt, bei Regen fließend Wasser. Elternbürgschaft erforderlich.“',
    stoneyComment: 'Stoney: „Elternbürgschaft. Meine Mutter ist zuletzt in einer Dachrinne gesehen worden.“'
  },
  {
    id: 'ad_vinschgau',
    regionId: 'vinschgau',
    x: 3420,
    y: 350,
    headline: 'FREI! · Palabirnen-Wiese (Mals/Glurns)',
    body: '„Streuobst, ungespritzt. Miete: keine. Nachbar: einer, redet viel. Heuschrecken inklusive.“',
    stoneyComment: 'Stoney: „Lies das mit der Miete noch einmal vor. Langsam.“'
  }
];

/** Coups beside the main story. They open no valley and count for no act. */
export const EXTRA_HEISTS: readonly MainHeistDef[] = [
  {
    id: 'hq_gemuesegarten',
    act: 1,
    actLabel: 'EXTRA-COUP · DIETENHEIM',
    arcBeat: 'Schneckenkorn, Kohlköpfe und ein Zeuge ohne Eile',
    regionId: 'pustertal',
    nextRegionId: null,
    requires: 'hq_pustertal',
    title: 'Der Kohl-Coup',
    subtitle: 'Dietenheim · Das Gemüse-Abo hinter dem Flechtzaun',
    housingSatire:
      'In Dietenheim stehen die alten Höfe im Volkskundemuseum. Der Bauerngarten daneben heißt jetzt „ImmoMaus Gemüse-Abo“: 89 Käfer im Monat, ein Kohlkopf inklusive, Betreten verboten.',
    maxStars: 3,
    lootGoal: 28,
    rewardGlitzer: 30,
    rewardProviant: 60,
    targetX: 12190,
    targetY: 400,
    safehouseX: 11520,
    safehouseY: 660,
    scoutObjective: 'Späh den Bauerngarten in Dietenheim aus, ganz im Westen des Pustertals. Bohnen und Kürbisse sind gute Deckung.',
    infiltrateObjective: 'Hol die Abo-Kasse und das Schneckenkorn aus den Beeten: 28 ★.',
    getawayObjective: 'Alarm im Gemüse! Raus durch die 13-cm-Lücke und nach Westen in die Wurzelhöhle bei Klausen.',
    midpointLine:
      'Stoney: „Zwischen den Salaten liegen blaue Körner. Das ist das Schneckenkorn. Nicht kosten, nur einpacken.“',
    introBeats: [
      {
        who: 'Dalai Lahm',
        text: 'Du rennst … immer noch, Igel. Ich sitze … seit Dienstag … vor diesem Zaun. Dahinter … war mein Garten. Jetzt ist er … ein Abo.',
        mood: 'chill'
      },
      {
        who: 'Ich',
        text: 'Dalai Lahm. Du hast mir einmal den besten Laubhaufen meines Lebens empfohlen. Ich esse übrigens immer noch Schnecken.',
        mood: 'dry'
      },
      {
        who: 'Dalai Lahm',
        text: 'Und ich … bin immer noch … nicht beleidigt. Aber die ImmoMaus … streut Schneckenkorn … zwischen den Kohl. Daran sterben wir. Und wer uns danach frisst … dem bekommt es … auch nicht.',
        mood: 'alert'
      },
      {
        who: 'Ich',
        text: 'Eine Todesanzeige und ein Ernährungstipp in einem Satz. Gut. Das Zeug kommt da raus.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Flechtzaun, Stirnlampe, ein Jätroboter am Ladekabel. Und oben am Bohnengerüst hängt die Abo-Kasse. Du gehst unten durch, ich obendrüber. Das ganze Gemüse gehört dir, Bruder.',
        mood: 'chill'
      },
      {
        who: 'Ich',
        text: 'Ich fresse kein Gemüse. Ich fresse, was Gemüse frisst.',
        mood: 'dry'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: 'Die Stirnlampe kommt. Durch die Lücke und nach Westen, die Wurzelhöhle bei Klausen ist näher als unser altes Versteck.',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Ich',
        text: 'Eine Kasse, ein Sack Schneckenkorn und ein Kohlkopf. Den Kohlkopf hat Stoney eingepackt. Niemand weiß, warum.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Deko. Für später, wenn wir mal eine Wohnung haben. Der hält länger als jeder Mietvertrag.',
        mood: 'chill'
      },
      {
        who: 'Dalai Lahm',
        text: 'Der Garten … ist wieder offen. Am Donnerstag … bin ich drin.',
        mood: 'chill'
      },
      {
        who: 'Ich',
        text: 'Echt: Schneckenkorn kann auch Igel vergiften. Ein Garten mit Laubhaufen, Käfern und Igeln braucht es viel seltener. Erfunden: dass eine Schnecke je zu einem Termin erschienen ist.',
        mood: 'dry'
      }
    ]
  }
];

export const ALL_HEISTS: readonly MainHeistDef[] = [...MAIN_HEISTS, ...EXTRA_HEISTS];

/** Whether an extra heist is on offer yet; main heists always are, once their valley is open. */
export function heistOnOffer(heist: MainHeistDef, state: BeutezugSaveData): boolean {
  return state.unlockedRegions.includes(heist.regionId) &&
    (!heist.requires || state.completedMainQuests.includes(heist.requires));
}

export function heistForRegion(regionId: RegionId): MainHeistDef | undefined {
  return MAIN_HEISTS.find((h) => h.regionId === regionId);
}

export function heistById(id: string): MainHeistDef | undefined {
  return ALL_HEISTS.find((h) => h.id === id);
}

export function sideQuestById(id: string): SideQuestDef | undefined {
  return SIDE_QUESTS.find((q) => q.id === id);
}

export function nextMainHeist(state: BeutezugSaveData): MainHeistDef | undefined {
  return MAIN_HEISTS.find(
    (h) =>
      (h.regionId !== 'reschensee' || state.reschenseeUnlocked) &&
      !state.completedMainQuests.includes(h.id)
  );
}

/**
 * Which of the side jobs under way shows the way: the tracked one, just as the quest list says. The others wait
 * as long as something else is tracked and not done; after that the first of them steps in.
 */
export function leadingSideJob(
  underWay: readonly string[],
  state: Pick<BeutezugSaveData, 'trackedQuestId' | 'completedSideQuests' | 'completedMainQuests'>
): string | null {
  const id = state.trackedQuestId;
  if (underWay.includes(id)) return id;
  const pending = sideQuestById(id) ? !state.completedSideQuests.includes(id) : Boolean(heistById(id)) && !state.completedMainQuests.includes(id);
  return pending ? null : underWay[0] ?? null;
}

export function activeObjectiveText(
  state: BeutezugSaveData,
  activeHeist: { questId: string; phase: HeistPhase; lootSecured: number; lootGoal: number } | null
): string {
  if (activeHeist && activeHeist.phase !== 'idle' && activeHeist.phase !== 'completed') {
    const def = heistById(activeHeist.questId);
    if (def) {
      if (activeHeist.phase === 'scout') return def.scoutObjective;
      if (activeHeist.phase === 'infiltrate') {
        return `${def.infiltrateObjective} (${activeHeist.lootSecured}/${activeHeist.lootGoal} ★)`;
      }
      if (activeHeist.phase === 'getaway') return def.getawayObjective;
    }
  }
  const trackedSide = sideQuestById(state.trackedQuestId);
  if (trackedSide && !state.completedSideQuests.includes(trackedSide.id)) {
    return `? ${trackedSide.title}: ${trackedSide.description}`;
  }
  const trackedMain = heistById(state.trackedQuestId) ?? nextMainHeist(state);
  if (trackedMain && !state.completedMainQuests.includes(trackedMain.id)) {
    return `★ ${trackedMain.title}: ${trackedMain.scoutObjective}`;
  }
  if (!state.reschenseeUnlocked) {
    return 'Frag Stefan Rabe im Vinschgau nach dem Reschensee.';
  }
  return 'Freies Spiel: Bau die Villa Sonnenschein aus oder lass Stoney die restlichen Kabel kosten.';
}
