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
    title: 'Räumung & Zweck-Allianz',
    theme: 'Vom Glamping-Deck vertrieben: Ein Einzelgänger verbündet sich widerwillig mit einem Marder, der verdächtig gut über ImmoMaus-Schlösser Bescheid weiß.',
    regions: ['sexten', 'pustertal']
  },
  {
    id: 2,
    code: 'AKT II',
    title: 'Verrat, Geheimnis & Bruch',
    theme: 'Stefan Rabes alte Luftkarten, Igel Pops Hilferuf – und in Meran sprengt Elon Maus mit Stoneys Geheimnis ihr Vertrauen.',
    regions: ['eisacktal', 'kaltern', 'meran']
  },
  {
    id: 3,
    code: 'AKT III',
    title: 'Die letzte Wiese von Glurns',
    theme: 'Versöhnt stellen sich Igel & Stoney dem Cyber-Mäher – und entlarven, wovor der 20-Gramm-Mogul wirklich Angst hat.',
    regions: ['vinschgau']
  },
  {
    id: 'epilogue',
    code: 'EPILOG',
    title: 'Der Dachstuhl im Wasser',
    theme: 'Am versunkenen Kirchturm von Alt-Graun teilt Stoney sein letztes Geheimnis – und findet nach 76 Jahren wieder ein Dach.',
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
    arcBeat: 'Der Rauswurf & ein Marder, der zu viel weiß',
    regionId: 'sexten',
    nextRegionId: 'pustertal',
    title: 'Hüttenzauber unter den Drei Zinnen',
    subtitle: 'Akt I · Räumung am Morgen & verdächtig nützliche Hilfe',
    housingSatire:
      'Über deinem Vorjahres-Nest – samt Igel Pops letztem Blatt – steht plötzlich ein 450-€-„ImmoMaus Glamping-Deck“.',
    maxStars: 2,
    lootGoal: 24,
    rewardGlitzer: 28,
    rewardProviant: 45,
    targetX: 15520,
    targetY: 360,
    safehouseX: 16220,
    safehouseY: 660,
    scoutObjective: 'Hol Stoney am Münchner SUV einen Kabel-Kick oder nähere dich der Almhütte.',
    infiltrateObjective: 'Lass Stoney Riegel/Vorräte knacken & hol 24 ★ aus der ImmoMaus-Baukasse.',
    getawayObjective: 'Hof-Alarm! Entkomme durch die 13-cm-Lücke in die Hecke oder ins Sextner Versteck.',
    midpointLine:
      'Stoney: „Kleiner Trick bei ImmoMaus-Riegeln: erst nach links drücken, dann… äh, hab ich mal gehört! Schnapp dir die Kisten!“',
    introBeats: [
      {
        who: 'Ich',
        text: 'Einen ganzen Winter lang habe ich geschlafen, mit Igel Pops Blatt über dem Eingang. Heute wache ich auf – und über meinem Nest steht ein Holzdeck: „ImmoMaus Glamping · 450 € die Nacht“.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Psst, Stachelkugel – runter vom Bauplatz, gleich kommt der zweite Bagger! Ich hab den Plan an der Almhütte gesehen: „Projekt Alpen-Gold · Ost nach West bis Glurns“. Genau da ziehen sie als Nächstes hin.',
        mood: 'alert'
      },
      {
        who: 'Ich',
        text: 'Glurns…? Dort wollte Igel Pop im Frühling hin. Warte mal: Woher weißt du überhaupt, was auf deren Bauplänen steht? Und tritt zwei Schritte nach links – du riechst wie ein ganzer Käsekeller im Hochsommer.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Steinmarder-Moschus, mein natürliches Revier-Parfüm – hält Wachhunde auf Abstand! Und die Details? Egal, sag einfach, ich kenn deren Schlösser. Du passt durch ihre 13-cm-Lücken, ich knack ihr Alm-Tor. Ein Coup für die Baukasse und den Vertrag – danach trennen wir uns wieder. Pfeif mich an! Mit ••• oder T wählst du meinen Auftrag. Soll ich zuerst den Bewegungsmelder lahmlegen?',
        mood: 'chill'
      },
      {
        who: 'Ich',
        text: 'Igel sind Einzelgänger. Aber gut: ein einziger Coup. Und du bleibst im Windschatten.',
        mood: 'dry'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: 'Bewegungsmelder! Der Hüttenwirt fuchtelt mit der Stirnlampe – ab durch deine 13-cm-Lücke ins Versteck, ich nebel ihn mit Moschus ein!',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Ich',
        text: 'In der Kasse lag ein Stempel: „ImmoMaus AG – Parzelle 2: Pustertal, Ausnahme § 56“. Und du hast diesen Sicherheitshaken schneller geöffnet als ein Schlüsseldienst.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Äh… Naturtalent! Kletterpfoten, weißt schon. Komm schon, mürrischer Einzelgänger – wenn wir die nächste Kasse im Pustertal nicht abfangen, planieren sie bis Herbst das ganze Tal.',
        mood: 'chill'
      },
      {
        who: 'Ich',
        text: 'Du verheimlichst mir etwas, Marder. Aber bevor Glurns dran ist, finde ich heraus, was hier läuft. Bis ins Pustertal. Im Lee.',
        mood: 'dry'
      }
    ]
  },
  {
    id: 'hq_pustertal',
    act: 1,
    actLabel: 'AKT I · KAPITEL 2',
    arcBeat: 'Das §-56-System & eine echte Bewährungsprobe',
    regionId: 'pustertal',
    nextRegionId: 'eisacktal',
    title: 'Operation Gold-Ei',
    subtitle: 'Akt I · Bettenstopp-Trick § 56 & Kläff Bezos',
    housingSatire:
      'Über Nacht wurde die Lindenwiese als „strukturschwache Luxus-Suite § 56“ umgewidmet – mit 24/7-Mährobotern.',
    maxStars: 3,
    lootGoal: 32,
    rewardGlitzer: 36,
    rewardProviant: 55,
    targetX: 13080,
    targetY: 560,
    safehouseX: 13950,
    safehouseY: 660,
    scoutObjective: 'Späh den Pustertaler Hof aus – der Hof-Traktor im Süden duftet nach Kabel-Kick.',
    infiltrateObjective: 'Lass Stoney das Mäherkabel knabbern oder Kläff Bezos ablenken & hol 32 ★ Beute.',
    getawayObjective: 'Alarm am Hühnerstall! Tauch in den Hecken ab oder flieh ins Pustertal-Versteck.',
    midpointLine:
      'Stoney: „Warte… der gelbe Kabelkanal am Mäher! Genau die Sorte haben sie im Januar… äh, ich mein: ein Biss und Ruh ist!“',
    introBeats: [
      {
        who: 'Hennifer Lopez',
        text: 'Psst! Ihr seid die aus Sexten, oder? Über Nacht hat diese „ImmoMaus AG“ unseren ganzen Hof als §-56-Luxus-Suite abgesteckt – und Kläff Bezos plus einen Nacht-Mähroboter vor den Stall gestellt!',
        mood: 'alert'
      },
      {
        who: 'Ich',
        text: 'Kläff Bezos arbeitet jetzt für Makler? Im ersten Jahr hat er wenigstens noch aus reiner Überzeugung gebellt.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Die Ladestation da drüben ist kuschlig warm – und ich wette, der Nachbar-Marder hat wieder markiert! Wenn ich das Kabel wegbeiße, geht der Mäher schlafen – und wir holen Hennifers beschlagnahmte Kisten zurück.',
        mood: 'chill'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: 'Kläff Bezos bricht durchs Tor! Lauf vor durch deine 13-cm-Zaunlücke – ich zieh ihn mit voller Moschus-Breitseite auf mich!',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Ich',
        text: 'Du hast dich eben freiwillig vor einen fünfzig Kilo schweren Hofhund geworfen, damit ich durchs Loch komme. Ein Zweck-Bündnis sieht anders aus.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Na weil du zu kurz bist, um das nächste Tor zu knacken, klar! … Und vielleicht, weil ich ein paar Sachen wiedergutzumachen hab. Komm, ab ins Eisacktal – Stefan Rabe weiß, wer die Karten für diese ganze Aktion gezeichnet hat.',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'hq_eisacktal',
    act: 2,
    actLabel: 'AKT II · WENDUNG 1',
    arcBeat: 'Stefan Rabes Geständnis & Igel Pops Notruf',
    regionId: 'eisacktal',
    nextRegionId: 'kaltern',
    title: 'Der große Törggelen-Coup',
    subtitle: 'Akt II · Luftkarten-Verrat & drei Kratzspuren aus Glurns',
    housingSatire:
      'Jeder Kastanienhang wird als „Törggelen-Airbnb“ vermietet – kartiert aus der Luft für eine einzige Maus.',
    maxStars: 3,
    lootGoal: 38,
    rewardGlitzer: 44,
    rewardProviant: 60,
    targetX: 10680,
    targetY: 560,
    safehouseX: 11520,
    safehouseY: 660,
    scoutObjective: 'Kundschafte den Buschenschank unter Kloster Säben aus (E-Bike-Kabel im Süden!).',
    infiltrateObjective: 'Stoney wirft Beute & Grundbuch-Beweise vom Torggl-Dach; sammle 38 ★ Beute.',
    getawayObjective: 'Laternen-Alarm im Hof! Verschwindet im Keschtnhain oder im Eisacktal-Versteck.',
    midpointLine:
      'Stefan Rabe (aus den Ästen): „Schnappt euch die gelbe Mappe da oben! Da steht drin, wen Elon am Kalterer See bezahlt!“',
    introBeats: [
      {
        who: 'Stefan Rabe',
        text: 'Na schau – der Einzelgänger vom letzten Winter. Und neben ihm… Moment mal, Marder: Dich kenn ich doch aus Elon Maus’ Winter-Garage?!',
        mood: 'smug'
      },
      {
        who: 'Stoney',
        text: 'Psst! Klappe, Federvieh! Das war ein Missverständnis! Hast du jetzt Infos oder nicht?!',
        mood: 'alert'
      },
      {
        who: 'Stefan Rabe',
        text: 'Ruhig Blut. Ich hab selbst Dreck am Schnabel: Ich habe Elon Maus im Herbst aus der Luft die schönsten Sonnenhänge von Sexten bis Glurns kartiert – bis der Gauner mich geprellt und meinen eigenen Kastanienbaum eingezäunt hat. Und genau deshalb hab ich das hier für dich aufgefangen, Igel.',
        mood: 'smug'
      },
      {
        who: 'Ich',
        text: 'Ein zerknittertes Palabirnen-Blatt… mit drei tiefen Kratzspuren. Das ist kein Gruß von Igel Pop. Drei Striche bedeuten Gefahr. Durch deine Karte weiß Elon genau, wo Igel Pops Wiese liegt.',
        mood: 'alert'
      },
      {
        who: 'Stefan Rabe',
        text: 'Und jetzt holt euch Elons Eisacktal-Kasse vom Buschenschank, dann mach ich euch gratis meine Schwarzmarkt-Werkstatt auf. Quitt?',
        mood: 'smug'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: 'Die Buschenschank-Laternen flackern! Rollen, schnüffeln, ab in die Kastanien-Deckung, Partner!',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Stefan Rabe',
        text: 'Erstklassig! Und schaut mal auf den Beleg in der Kasse: Am Kalterer See bezahlt Elon Maus die Influencerin Chiara Pfauragni dafür, ruhige Täler als „Geheimtipp“ zu fluten – erst 800 Reisebusse, dann sprengen die Preise, dann kauft die ImmoMaus AG billig alles auf.',
        mood: 'smug'
      },
      {
        who: 'Ich',
        text: 'Erst Hype, dann Zäune, dann Beton. Und du, Stoney… was meinte der Rabe vorhin mit Elon Maus’ Garage?',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'N-nichts Wichtiges, Partner! Alte Geschichte! Schau lieber nach vorn: Am Kalterer See liegt Elons Bootshaus – dort finden wir den Zeitplan für Glurns!',
        mood: 'alert'
      }
    ]
  },
  {
    id: 'hq_kaltern',
    act: 2,
    actLabel: 'AKT II · WENDEPUNKT',
    arcBeat: 'Das #HiddenGem-Komplott & der Abrissbefehl für Glurns',
    regionId: 'kaltern',
    nextRegionId: 'meran',
    title: 'Pergola & Bootshaus',
    subtitle: 'Akt II Wendepunkt · Der geheime Glurns-Termin',
    housingSatire:
      '50 Wochen leerstehende See-Zweitwohnsitze – und im Bootshaus lagert der scharfe Abrissbefehl für den Vinschgau.',
    maxStars: 4,
    lootGoal: 44,
    rewardGlitzer: 52,
    rewardProviant: 65,
    targetX: 8280,
    targetY: 560,
    safehouseX: 9150,
    safehouseY: 660,
    scoutObjective: 'Finde den Einstieg zwischen Vernatsch-Pergola (Nord) und Elon Maus’ Bootshaus (Süd).',
    infiltrateObjective: 'Hol Pergola-Abwürfe & knack die Bootshaus-Kisten (Kugel-Schub!) bis 44 ★ Beute.',
    getawayObjective: '★4 See-Alarm! Flieh am Schilfufer entlang ins Überetsch-Versteck.',
    midpointLine:
      'Stoney: „Hab die versiegelte Mappe!! Oh nein… ‚Abriss Palabirnen-Wiese Glurns – sofort!‘ Hol den Rest und raus hier!“',
    introBeats: [
      {
        who: 'Ich',
        text: 'Fünfzig Wochen im Jahr leer – und trotzdem hängen hier mehr Scheinwerfer als an einer Zollstation. Während draußen Chiara Pfauragni für Elon Maus die nächste Preiswelle live ins Netz bläst.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Wenn wir hier die Baukasse und den Vinschgau-Vertrag rausholen, stoppen wir den ganzen Spuk. Und schau mal: Da unten parkt eine warme Piaggio Ape 50! Wir zwei gegen das Imperium, Partner – gib mir das Zeichen!',
        mood: 'chill'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: '★4 Flutlicht am Steg! Selbst der Fuchs schnuppert schon mit – ich hab die Glurns-Akte, ab ins Schilf!',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Stoney',
        text: 'Verdammt, lies das hier: Elon Maus wartet gar nicht bis zum Herbst! Sein gepanzerter „Cyber-Mäher MK-VI“ ist schon auf dem Weg nach Glurns – Igel Pops Wiese soll noch diese Woche plattgemacht werden!',
        mood: 'alert'
      },
      {
        who: 'Ich',
        text: 'Dann rennen wir ab jetzt nicht mehr weg. Wenn wir in Meran seine Zentrale knacken, nehmen wir ihm die letzte Baukasse – und holen Sau’l Goodman die Beweise für das Grundbuch.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: '… Hör zu, bevor wir in Meran vor Elon stehen… da gibt’s was, das ich dir sagen sollte…',
        mood: 'alert'
      },
      {
        who: 'Ich',
        text: 'Spar’s dir für nachher, Partner. In Meran brennt das Licht schon. Bleib dicht an meiner Seite.',
        mood: 'dry'
      }
    ]
  },
  {
    id: 'hq_meran',
    act: 2,
    actLabel: 'AKT II · TIEFPUNKT',
    arcBeat: 'Stoneys Geheimnis fliegt auf · Der Bruch & Rosi Haselhoff',
    regionId: 'meran',
    nextRegionId: 'vinschgau',
    title: 'Palmen, Posh & Pulverturm',
    subtitle: 'Akt II Tiefpunkt · Die Enthüllung am Pulverturm',
    housingSatire:
      'In Meran schlägt Elon Maus zurück – nicht nur mit Mährobotern, sondern mit der Wahrheit über Stoneys Vergangenheit.',
    maxStars: 4,
    lootGoal: 50,
    rewardGlitzer: 64,
    rewardProviant: 70,
    targetX: 5840,
    targetY: 520,
    safehouseX: 6750,
    safehouseY: 660,
    scoutObjective: 'Erkunde die Palmen-Promenade am Pulverturm – zwei Mähroboter sichern Elon Maus’ Villa.',
    infiltrateObjective: 'Sabotiere die Villa-Kabel mit Stoney, brich die Baukasse auf & sichere 50 ★ Beute.',
    getawayObjective: '★4 Kurstadt-Falle! Entwische durch die Obstwiesen ins Meraner Versteck.',
    midpointLine:
      'Elon Maus (über Megafon): „Sag ihm endlich, warum du unsere Schlösser kennst, Marder!!“ · Stoney: „Lauf einfach weiter… bitte!“',
    introBeats: [
      {
        who: 'Elon Maus',
        text: 'Ach, wie rührend – die berühmte Stachelkugel und mein ehemaliger Angestellter! Hat dir dein kleiner Stinkmarder gar nicht erzählt, woher er jedes einzelne ImmoMaus-Schloss kennt?',
        mood: 'smug'
      },
      {
        who: 'Ich',
        text: '… Ehemaliger Angestellter? Stoney?',
        mood: 'alert'
      },
      {
        who: 'Elon Maus',
        text: 'Im Januar hat er für eine warme Garage nächtelang bei meinen Konkurrenten die Kabel durchgebissen! Geflogen ist er erst, als er meinen Vorstandswagen vollmarkiert hat. Und jetzt mein Deal für dich, Igel: ein ruhiges, mietfreies Einzel-Nest unter Meraner Palmen – ohne diesen Verräter.',
        mood: 'smug'
      },
      {
        who: 'Stoney',
        text: 'Es war minus zwölf Grad, ich wusste nicht mal, dass er euer Sexten-Nest plattmacht! Als ich Glurns auf dem Plan sah, bin ich abgehauen und hab dich gewarnt!!',
        mood: 'alert'
      },
      {
        who: 'Ich',
        text: 'Deine Palmen kannst du behalten, Elon – wir holen uns erst deine Baukasse. Und mit dir, Marder, rede ich, sobald wir hier lebend raus sind.',
        mood: 'dry'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: '★4 Kurstadt-Lockdown! Ich zieh die Scheinwerfer am Pulverturm auf mich – renn raus in die Obstwiesen!!',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Ich',
        text: 'Du hast für den Kerl gearbeitet, der mein Nest zerdrückt hat. Und mich fünf Täler lang angelogen. Ich hab es von Anfang an gewusst: Igel sind Einzelgänger. Wer niemanden reinlässt, wird nicht enttäuscht.',
        mood: 'alert'
      },
      {
        who: 'Stoney',
        text: 'Ich wollte es dir sagen! Aber jedes Mal, wenn ich jemandem die Wahrheit sage, fliegt ein Besen! Seit ich klein bin, bin ich überall nur das stinkende Problem… na gut. Dann geh halt allein nach Glurns.',
        mood: 'alert'
      },
      {
        who: 'Rosi Haselhoff',
        text: 'Stopp! Alle beide – Puls sofort unter vierzig! Ich wieg genau zwanzig Gramm, wie dieser aufgeblasene Elon Maus. Aber ich hab am Lido gelernt: Wer aus Angst vor Enttäuschung Mauern baut, endet genau wie er – allein in einer Blechkiste.',
        mood: 'chill'
      },
      {
        who: 'Rosi Haselhoff',
        text: 'Du, Marder, hörst auf dich hinter Sprüchen zu verstecken. Und du, Kastanie: Er hat sich vor einen Hofhund geworfen und gegen seinen alten Boss gekämpft – nur für dich. Manchmal riecht ein echter Freund eben ein bisschen streng.',
        mood: 'chill'
      },
      {
        who: 'Stoney',
        text: '… Tut mir leid, dass ich geschwiegen hab. Hier – die hab ich unterwegs für dich aufgehoben. Eine ungespritzte Palabirne.',
        mood: 'chill'
      },
      {
        who: 'Ich',
        text: '… Ein Winter allein war mehr als genug. Lauf im Lee, wenn Wind geht. Aber komm mit nach Glurns, Bruder. Igel Pop braucht uns beide.',
        mood: 'dry'
      }
    ]
  },
  {
    id: 'hq_vinschgau',
    act: 3,
    actLabel: 'AKT III · FINALE',
    arcBeat: 'Wiedersehen mit Igel Pop & der 20-Gramm-Showdown',
    regionId: 'vinschgau',
    nextRegionId: 'reschensee',
    title: 'Palabirnen-Paradies von Glurns',
    subtitle: 'Akt III Finale · Gegen Elon Maus’ Cyber-Mäher MK-VI',
    housingSatire:
      'In Glurns halten Igel Pop und alte Palabirnen-Bäume noch stand – doch Elon Maus rollt im Cyber-Mäher MK-VI an.',
    maxStars: 5,
    lootGoal: 60,
    rewardGlitzer: 95,
    rewardProviant: 110,
    targetX: 3180,
    targetY: 460,
    safehouseX: 4240,
    safehouseY: 660,
    scoutObjective: 'Erreiche die Palabirnen-Streuobstwiese bei Glurns – Elon Maus rückt im Cyber-Mäher an!',
    infiltrateObjective: 'Teamwork! Stoney kappt das Cyber-Mäher-Kabel, du rammst ihn – sichere 60 ★ für Villa Sonnenschein.',
    getawayObjective: '★5 Voller Hof-Lockdown! Entkomme durch die Streuobstwiese in eure Villa Sonnenschein!',
    midpointLine:
      'Igel Pop (von der Trockenmauer): „Schnauf, schnauf!! Ihr schafft das – Sau’l Goodman hält schon den §-13-Stempel bereit!!“',
    introBeats: [
      {
        who: 'Igel Pop',
        text: 'Schnauf, schnauf!! Du hast meine drei Kratzspuren auf dem Palabirnen-Blatt gelesen – bis zur Apfelblüte! Und du hast wirklich jemanden mitgebracht! Okay, jemanden mit sehr… durchsetzungsstarkem Eigengeruch.',
        mood: 'chill'
      },
      {
        who: 'Stoney',
        text: 'Griaß di, Igel Pop! Und schean schaug’s aus, Bruder… alte Palabirnen-Bäume, warme Trockenmauern, Heuschrecken ohne Ende – die letzte freie Wiese Südtirols!',
        mood: 'chill'
      },
      {
        who: 'Elon Maus',
        text: 'Rührende Wiedervereinigung – und völlig zwecklos! Meine §-56-Sondergenehmigung ist gestempelt, und mein gepanzerter Cyber-Mäher MK-VI verwandelt diese Streuobstwiese jetzt in das „Vinschgau-Glamping Resort“! Kläff Bezos, riegle alles ab!',
        mood: 'smug'
      },
      {
        who: 'Ich',
        text: 'Dein Schild hält einen Igel allein auf, Elon. Und ein Marder allein knickt keinen Edelstahl. Pech für dich, dass ich kein Einzelgänger mehr bin. Bereit, Bruder?',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Ich kenn deine Kabel in- und auswendig, Elon – diesmal beiß ich für die richtige Seite! Du rammst, ich kapp den Schild!',
        mood: 'alert'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: '★5 LOCKDOWN! Alles blinkt und bellt – lei lasn und ab in unsere Villa Sonnenschein!',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Ich',
        text: 'Elon Maus ist über alle Berge, seine §-56-Akte geschreddert – und die „Dolomiten-Klatsche“ druckt morgen Sonderauflage. Keine Miete, uralte Palabirnen-Bäume und warme Steine bis in den Winter.',
        mood: 'dry'
      },
      {
        who: 'Igel Pop',
        text: 'Ihr habt unsere ganze Wiese gerettet! Und schau mal: Ich habe extra zwei getrennte Eingänge in die Trockenmauer gebuddelt – damit du weiter behaupten kannst, du hättest keine WG!',
        mood: 'chill'
      },
      {
        who: 'Stoney',
        text: 'Zwei Eingänge, ein Dach das bleibt, a gscheite Marende… danke, dass du mich nicht weggeschickt hast, Bruder. Ach, und Stefan Rabe hat uns noch einen letzten Weg nach Nordwesten gezeigt: hoch zum Reschensee. Da… muss ich dir noch was zeigen.',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'hq_reschensee',
    act: 'epilogue',
    actLabel: 'EPILOG · ALT-GRAUN',
    arcBeat: 'Stoneys verlorener Dachstuhl & was Heimat bedeutet',
    regionId: 'reschensee',
    nextRegionId: null,
    title: 'Mondschein am versunkenen Turm',
    subtitle: 'Epilog · Der Kirchturm von Alt-Graun (1950)',
    housingSatire:
      'Das große Südtiroler Denkmal verlorener Heimat: 1950 versank Alt-Graun im Stausee – mit ihm auch Stoneys Familiendach.',
    maxStars: 3,
    lootGoal: 35,
    rewardGlitzer: 80,
    rewardProviant: 80,
    targetX: 860,
    targetY: 560,
    safehouseX: 1680,
    safehouseY: 660,
    scoutObjective: 'Betrachte den versunkenen Kirchturm von Alt-Graun im Mondlicht – und den 70er-Oldtimer am Ufer.',
    infiltrateObjective: 'Hol die goldene Erinnerungs-Glocke & sichere 35 ★ am mondhellen Seeufer.',
    getawayObjective: 'Nacht-Fotograf mit Flutlicht am Ufer! Zieh dich mit der Glocke ins Versteck zurück.',
    midpointLine:
      'Stoney (ganz leise): „Schau auf die Turmspitze, Bruder… genau unter dem obersten Balken hatte mein Urgroßvater sein Nest.“',
    introBeats: [
      {
        who: 'Stoney',
        text: '… Jetzt siehst du’s, Bruder. Da draußen im Wasser steht der Kirchturm von Alt-Graun. 1950 haben sie das ganze Dorf geflutet – und ganz oben im Dachstuhl lebte die Steinmarder-Familie meines Urgroßvaters.',
        mood: 'chill'
      },
      {
        who: 'Stoney',
        text: 'Seit das Wasser kam, hat keiner aus unserer Familie je wieder ein Dach behalten dürfen. Immer nur Motoren, Scheunen, Besenstiele… deshalb wollte ich so dringend nach Westen. Einen Ort finden, den niemand mehr unter Wasser setzt oder einzäunt.',
        mood: 'chill'
      },
      {
        who: 'Ich',
        text: 'Im ersten Jahr hatte ich sieben Nächte lang Angst vor dem Winter – dabei war er nur kaltes Wasser. Aber das hier… das vergisst man nicht. Holen wir die kleine goldene Erinnerungs-Glocke fürs Regal in der Villa Sonnenschein.',
        mood: 'dry'
      }
    ],
    getawayBeats: [
      {
        who: 'Stoney',
        text: 'Ein Nacht-Fotograf mit Stativ und Flutlicht! Leise über den Uferwall ins Versteck!',
        mood: 'alert'
      }
    ],
    victoryBeats: [
      {
        who: 'Ich',
        text: 'Ab heute hat deine Familie wieder ein Dach, Stoney. Und meins steht direkt daneben. Zwei Meter Abstand. Maximal.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Die goldene Glocke von Alt-Graun steht im Regal, Igel Pop schleppt Palabirnen an, und niemand klopft mehr wegen Miete. Von Sexten bis zum Reschensee, Bruder… wir sind endlich daheim.',
        mood: 'chill'
      }
    ]
  }
];

export const CYBER_BOSS_PHASE_LINES: readonly string[] = [
  'Elon Maus: „MEIN GEBÜRSTETER EDELSTAHL!! Ein Stachelkopf und mein gefeuerter Ex-Marder zerlegen meinen 400.000-€-Prototyp?!“',
  'Elon Maus: „NICHT DIE PANZERUNG!! Ihr habt keine Ahnung, wie es ist, zwanzig Gramm zu wiegen – überall Eulen, Füchse, Marder!! Einmal wollte ICH der mit dem Zaun sein!!“'
];

export const CYBER_BOSS_DEFEAT_BEATS: readonly DialogueBeat[] = [
  {
    who: 'Elon Maus',
    text: 'Mein Cyber-Mäher… komplett hinüber! *pieps* Ihr versteht das nicht! Wenn man zwanzig Gramm wiegt, frisst dich draußen alles! Ich wollte nur genug Stahl, Mauern und Glamping-Zäune zwischen mich und die Welt bauen…',
    mood: 'alert'
  },
  {
    who: 'Ich',
    text: 'Rosi Haselhoff wiegt auch zwanzig Gramm, Elon. Sie hat ihren Puls gesenkt und anderen geholfen. Du hast Südtirol betoniert.',
    mood: 'dry'
  },
  {
    who: 'Sau’l Goodman',
    text: 'Und juristisch gesehen nennt man das §-56-Erschleichung plus Paragraph 13 Heckenrecht! Dein Glamping-Antrag ist hiermit rechtskräftig geschreddert, Elon – alles sau gut, Mann!',
    mood: 'smug'
  },
  {
    who: 'Stoney',
    text: 'Schau mal, wie er ohne Blechkleid Richtung Brenner flitzt! Jetzt schnapp den letzten Glitzerkram und ab in unsere Villa Sonnenschein, Bruder!',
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
    description: 'Bill Murmel will die fallengelassenen Müsliriegel & Objektivdeckel am Aussichtspunkt abkassieren.',
    kind: 'talk_fetch',
    x: 15020,
    y: 430,
    rewardGlitzer: 20,
    rewardProviant: 30,
    introBeats: [
      {
        who: 'Bill Murmel',
        text: 'Bun dé & bën gnüs in den Dolomiten! Jeden Tag stehen hier hundert Wanderer fürs gleiche Foto. Pfeif mal kurz mit – ich kassier die Selfie-Steuer in Glitzerkram, ihr kriegt euren Anteil!',
        mood: 'smug'
      }
    ],
    completeBeats: [
      {
        who: 'Bill Murmel',
        text: 'Sauber kassiert! Ein Objektivdeckel, zwei Müsliriegel – giulan & viel Glück im Westen!',
        mood: 'smug'
      }
    ]
  },
  {
    id: 'sq_buddel_pustertal',
    regionId: 'pustertal',
    giver: 'Buddel Spencer',
    title: 'Dachs-Riggertalschleife · Pustertal',
    description: 'Hilf Buddel Spencer, die „Dachs-Riggertalschleife“ freizulegen – direkt nach Westen ohne Umsteigen in Franzensfeste!',
    kind: 'tunnel',
    x: 13580,
    y: 910,
    rewardGlitzer: 16,
    rewardProviant: 20,
    unlocksTunnel: 'pustertal',
    introBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Ein kräftiger Stoß gegen die Wurzeln, dann steht meine „Dachs-Riggertalschleife“! Direkt vom Pustertal Richtung Bozen – ohne Umsteigen in Franzensfeste, und 12 Jahre vor dem Brenner Basistunnel fertig!',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Röhre frei! Und im Budget geblieben! Öffne die Karte (`M` oder Minimap tippen) für den Buddel-Express.',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_biathlon_antholz',
    regionId: 'pustertal',
    giver: 'Antholz Biathlon 2026',
    title: 'Olympia 2026 · Antholz-Schießstand',
    description: 'Triff alle 5 Biathlon-Klappscheiben im Olympia-Fieber von Antholz per Tannenzapfen – null Fehler, koa Strafrunde!',
    kind: 'talk_fetch',
    x: 12580,
    y: 880,
    rewardGlitzer: 32,
    rewardProviant: 30,
    introBeats: [
      {
        who: 'Stoney',
        text: 'Olympia-Stimmung im Pustertal, Bruder! Alle fünf Antholz-Scheiben von Schwarz auf Weiß – ich mach dir live den Sportreporter!',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Stoney',
        text: 'FÜNF VON FÜNF!! Goldmedaille für Team Igel & Stoney in Antholz – koa Strafrunde, a richtige Gaudi!',
        mood: 'chill'
      }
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
    title: 'Alm-Drama & Glocken-Glanz',
    description: 'Kim Kuhdashian & Milka Kunis streiten über die glänzendste Kuhglocke auf der Lindenwiese.',
    kind: 'talk_fetch',
    x: 12440,
    y: 340,
    rewardGlitzer: 24,
    rewardProviant: 25,
    introBeats: [
      {
        who: 'Kim Kuhdashian',
        text: 'Milka behauptet, meine Glocke reflektiert das Mondlicht nicht genug! Bring mir eine ehrliche Jury-Meinung, dann schenk ich euch meinen überzähligen Glitzerkram.',
        mood: 'smug'
      }
    ],
    completeBeats: [
      {
        who: 'Stoney',
        text: 'Bruder, wir haben einfach beiden gesagt, ihre Glocke sei „voll vintage“. Gratis Beute!',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_buddel_eisacktal',
    regionId: 'eisacktal',
    giver: 'Buddel Spencer',
    title: 'Südtirol-Tiefbau · Eisacktal',
    description: 'Verbinde Klausen & Säben mit dem unterirdischen Schnellreisenetz.',
    kind: 'tunnel',
    x: 11180,
    y: 920,
    rewardGlitzer: 18,
    rewardProviant: 20,
    unlocksTunnel: 'eisacktal',
    introBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Unterm Kastanienhang gräbt es sich herrlich! Einmal kurz anpacken, dann ist Station Eisacktal am Netz.',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Eisacktal-Express einsatzbereit! Stefan Rabe ist jetzt nur einen Tunnel entfernt.',
        mood: 'chill'
      }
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
      { who: 'Stoney', text: 'Bruder … links und rechts ist Wiese. Soll ich’s ihr sagen?', mood: 'chill' },
      { who: 'Ich', text: 'Nein.', mood: 'dry' },
      { who: 'Murmel Monroe', text: 'Dilan, Stachelkugel. Nimm die Kasse mit. Ich hab ja keine Taschen.', mood: 'chill' },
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
    description: 'Falter White bittet Stoney, eine grelle Werbelaterne am Buschenschank lahmzulegen.',
    kind: 'sabotage',
    x: 10356,
    y: 604,
    rewardGlitzer: 26,
    rewardProviant: 25,
    introBeats: [
      {
        who: 'Falter White',
        text: 'Diese LED-Laterne ruiniert meine ganze Nachtschicht. Dein Marder-Freund sieht aus, als verstünde er etwas von Stromleitungen…',
        mood: 'dry'
      }
    ],
    completeBeats: [
      {
        who: 'Falter White',
        text: 'Endlich echte Nacht! Echte Fakten: Kunstlicht lockt Falter bis zur Erschöpfung – ohne Laternen überleben ganze Nahrungsketten.',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_watten_eisacktal',
    regionId: 'eisacktal',
    giver: 'Watten-Runde',
    title: 'Late-Night Watten-Runde',
    description: 'Echtes Südtiroler Kritisch-Watten (2 gegen 2) am Weinfass mit Stoney gegen Sepp den Schlaudachs & Gitti die Fuchs-Wirtin!',
    kind: 'talk_fetch',
    x: 10180,
    y: 780,
    rewardGlitzer: 32,
    rewardProviant: 30,
    introBeats: [
      {
        who: 'Stoney',
        text: 'Griaß enk! Sepp der Schlaudachs und Gitti die Fuchs-Wirtin sitzen am Weinfass – echtes Südtiroler Watten bis 7 Punkte, schau auf mein Deuten!',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Stoney',
        text: 'Ausgschmiert und abkassiert – passt schun! A richtige Gaudi, Bruder!',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_oetzi_bozen',
    regionId: 'eisacktal',
    giver: 'Bozen · Ötzi-Museum',
    title: 'Bozen: 5.300 Jahre mietfrei!',
    description: 'Vor dem Ötzi-Museum in den Bozner Lauben liegt eine glänzende Kupferbeil-Replika – und ein Stück echte Südtiroler Geschichte.',
    kind: 'talk_fetch',
    x: 9640,
    y: 420,
    rewardGlitzer: 28,
    rewardProviant: 25,
    introBeats: [
      {
        who: 'Ich',
        text: 'Bozen, Bolzano… da drin liegt Ötzi. Der einzige Südtiroler, der 5.300 Jahre lang komplett mietfrei im Eis am Tisenjoch geschlafen hat.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Und heute hat er sogar eine klimatisierte Suite in den Lauben! Elon Maus würde dafür 2.400 Käfer kalt verlangen… schau mal, im Souvenir-Korb blitzt ein Mini-Kupferbeil!',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Ich',
        text: 'Eingepackt. Passt schun als Glücksbringer für unseren Umzug nach Glurns.',
        mood: 'dry'
      }
    ]
  },
  {
    id: 'sq_saul_kaltern',
    regionId: 'kaltern',
    giver: 'Sau’l Goodman',
    title: 'Rechtlich graue Hecke',
    description: 'Sau’l Goodman will die „Zweitwohnsitz-Privat“-Schilder am Kalterer See neu auslegen.',
    kind: 'talk_fetch',
    x: 8820,
    y: 900,
    rewardGlitzer: 30,
    rewardProviant: 25,
    introBeats: [
      {
        who: 'Sau’l Goodman',
        text: 'Paragraph 13 Südtiroler Heckenrecht: Wenn ein Zweitwohnsitz 50 Wochen leer steht, dürfen Igel zumindest das Fallobst pfänden! Unterschreibt mit der Pfote.',
        mood: 'smug'
      }
    ],
    completeBeats: [
      {
        who: 'Sau’l Goodman',
        text: 'Rechtskräftig! Hier euer Honorar in blankem Glitzerkram.',
        mood: 'smug'
      }
    ]
  },
  {
    id: 'sq_pfauragni_kaltern',
    regionId: 'kaltern',
    giver: 'Chiara Pfauragni',
    title: '#HiddenGem-Sperre am See',
    description: 'Pfau-Influencerin Chiara Pfauragni livestreamt euren ruhigen See als „Geheimtipp“ für 4,2 Mio. Follower – sprengt ihren Stream!',
    kind: 'sabotage',
    x: 7660,
    y: 415,
    rewardGlitzer: 30,
    rewardProviant: 25,
    introBeats: [
      {
        who: 'Chiara Pfauragni',
        text: 'OMG Besties!! Sponsored by #ImmoMausAG: Ich hab hier am #KaltererSee einen total UNENTDECKTEN Geheimtipp gefunden! Taggt alle eure Freunde, damit morgen 800 Reisebusse die Quadratmeterpreise sprengen – Code PFAU15 für mein 89-€-Holzbrett!',
        mood: 'smug'
      }
    ],
    completeBeats: [
      {
        who: 'Chiara Pfauragni',
        text: 'NOOO, mein #Aesthetic-Reel ist ruiniert! Elon Maus dreht durch! Ich lösche den Standort-Tag und fliege nach Ibiza!',
        mood: 'alert'
      },
      {
        who: 'Stoney',
        text: 'Elon Maus’ Hype-Maschine abgeschaltet! Noch ein Geheimtipp vor 400 € Kaltmiete gerettet – und ihr goldenes Ringlicht gehört jetzt uns.',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_buddel_kaltern',
    regionId: 'kaltern',
    giver: 'Buddel Spencer',
    title: 'Südtirol-Tiefbau · Kalterer See',
    description: 'Schalte die Buddel-Tunnel-Station am Überetsch-Ufer frei.',
    kind: 'tunnel',
    x: 7620,
    y: 920,
    rewardGlitzer: 20,
    rewardProviant: 20,
    unlocksTunnel: 'kaltern',
    introBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Knapp oberhalb vom Grundwasser hab ich einen trockenen Schacht gezogen. Fertigstellen?',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Station Kalterer See eröffnet! Nie wieder zu Fuß an den Mährobotern vorbei.',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_rosi_meran',
    regionId: 'meran',
    giver: 'Rosi Haselhoff',
    title: 'Ruhepuls & Zeitlupe am Lido',
    description:
      'Die Ex-Sängerin („Looking for Moos“) & ehemalige Rettungsschwimmermaus gibt unter Meraner Palmen Zeitlupen-Atemtraining gegen Miet-Stress.',
    kind: 'talk_fetch',
    x: 6320,
    y: 340,
    rewardGlitzer: 26,
    rewardProviant: 40,
    introBeats: [
      {
        who: 'Rosi Haselhoff',
        text: 'Stopp, Kastanie! Einatmen… Ausatmen… Erst war ich Rettungsschwimmermaus mit roter Boje am Lido, dann Nummer eins mit „I’ve Been Looking for Moos“ – und heute zählt nur noch Puls unter zwanzig!',
        mood: 'chill'
      },
      {
        who: 'Stoney',
        text: 'MOMENT! Du bist DIE Rosi Haselhoff?! Deine Kassette lief in jedem warmen Motorraum! Darf ich ein Autogramm auf mein Zündkabel?!',
        mood: 'alert'
      }
    ],
    completeBeats: [
      {
        who: 'Rosi Haselhoff',
        text: 'Echt: Igel senken ihren Puls im Winterschlaf von fast 200 auf unter 20 Schläge. Erfunden: Dass eine 20-Gramm-Haselmaus in Zeitlupe Badegäste rettet und dabei Balladen schmettert.',
        mood: 'chill'
      }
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
    description: 'Öffne die Tunnel-Anbindung direkt unter dem Tappeinerweg.',
    kind: 'tunnel',
    x: 5220,
    y: 920,
    rewardGlitzer: 22,
    rewardProviant: 25,
    unlocksTunnel: 'meran',
    introBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Direkt unter der Kurpromenade durch! Kein Eintritt, keine Kurtaxe.',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Buddel Spencer',
        text: 'Meran ist am Netz! Nur noch eine Etappe bis ins gelobte Vinschgau.',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_wolf_meran',
    regionId: 'meran',
    giver: 'Wolf mit Klemmbrett',
    title: 'EU-Herdenschutz & Formular 47B',
    description: 'Ein entspannter Südtiroler Wolf hängt vor einem überdrehten EU-Laserzaun fest, der dauernd wegen 350-g-Igeln piept.',
    kind: 'talk_fetch',
    x: 5160,
    y: 760,
    rewardGlitzer: 28,
    rewardProviant: 30,
    introBeats: [
      {
        who: 'Wolf mit Klemmbrett',
        text: 'Griaß enk… sorry für das Geblinke. Dieser neue „EU-Herdenschutz-Laserzaun“ löst schon aus, wenn ein 350-g-Igel niest – und ich darf hier seit drei Stunden Formular 47B ausfüllen!',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Hahaha, typisch! Ein kurzer Biss ins Sensor-Kabel, Kollege – dann hast deine Ruhe und wir kriegen dein Glitzer-Klemmbrett!',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Wolf mit Klemmbrett',
        text: 'Vergelt’s Gott, ihr zwoa! Endlich Ruhe am Hang – passt schun, gute Weiterreise in den Vinschgau!',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_reschen_clue',
    regionId: 'vinschgau',
    giver: 'Stefan Rabe',
    title: 'Spur zum versunkenen Turm',
    description: 'Stefan Rabe kennt den geheimen Waal-Schleichweg hinauf zum Reschensee.',
    kind: 'hehler_tip',
    x: 3860,
    y: 900,
    rewardGlitzer: 28,
    rewardProviant: 30,
    unlocksTunnel: 'vinschgau',
    unlocksReschenseeHint: true,
    introBeats: [
      {
        who: 'Stefan Rabe',
        text: 'Ihr habt es bis in den Vinschgau geschafft! Willst du noch ein echtes Geheimnis? Ganz im Nordwesten liegt der Reschensee – mit dem versunkenen Kirchturm und einem uralten Oldtimer für Stoney!',
        mood: 'smug'
      }
    ],
    completeBeats: [
      {
        who: 'Stoney',
        text: 'Ein warmer Oldtimer am versunkenen Turm – mit fremdem Marder-Duft aus den Siebzigern?! Bruder, der Weg nach Nordwesten ist jetzt auf unserer Karte!',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_igel_pop_vinschgau',
    regionId: 'vinschgau',
    giver: 'Igel Pop',
    title: 'Nachbar ohne Miete',
    description: 'Igel Pop genießt bereits die leeren Sonnenberg-Mauern und teilt sein Käfer-Wissen.',
    kind: 'talk_fetch',
    x: 2480,
    y: 340,
    rewardGlitzer: 32,
    rewardProviant: 45,
    introBeats: [
      {
        who: 'Igel Pop',
        text: 'Schnauf, schnauf! Endlich seid ihr da! Seit mein Palabirnen-Blatt mit dem Ostwind rausging, hab ich jeden Abend gewartet – hier in Glurns gibt’s noch mehr Käfer als Makler!',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Igel Pop',
        text: 'Echt: Alte Vinschger Palabirnen-Bäume und Trockenmauern sind ganze Hochhäuser für Käfer, Siebenschläfer und Eidechsen. Und versprochen: Ich respektiere deine zwei Meter Einzelgänger-Abstand!',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_waalschelle_vinschgau',
    regionId: 'vinschgau',
    giver: 'Waalschelle',
    title: 'Wenn die Waalschelle schweigt',
    description: 'Zwei verstopfte Ast-Dämme blockieren den Vinschger Waal – räum sie per Kugel-Schub frei, damit die historische Waalschelle wieder für die Palabirnen-Wiese klackt!',
    kind: 'sabotage',
    x: 2760,
    y: 622,
    rewardGlitzer: 30,
    rewardProviant: 35,
    introBeats: [
      {
        who: 'Ich',
        text: 'Hörst du das? Nichts. Die hölzerne Waalschelle steht still – das heißt, weiter oben im Vinschger Waal steckt was fest.',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Elon Maus’ Glamping-Gestrüpp verstopft das Wasser für unsere Palabirnen-Streuobstwiese! Hau die zwei Ast-Dämme am Waal weg, dann klackt sie wieder!',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Stoney',
        text: 'Klack… klack… klack… Musik in meinen Ohren, Bruder! Echt: Solange die Waalschelle im Takt schlägt, weiß der Waaler, dass der Bewässerungsgraben frei läuft!',
        mood: 'chill'
      }
    ]
  },
  {
    id: 'sq_glocken_reschen',
    regionId: 'reschensee',
    giver: 'Alt-Graun Ufer',
    title: 'Die Glocken von Alt-Graun',
    description: 'Lausche am mondhellen Ufer von Alt-Graun der berühmten Reschensee-Sage vom versunkenen Kirchturm.',
    kind: 'talk_fetch',
    x: 680,
    y: 470,
    rewardGlitzer: 28,
    rewardProviant: 25,
    introBeats: [
      {
        who: 'Ich',
        text: 'Still… hörst du das tiefe Läuten überm Wasser?',
        mood: 'dry'
      },
      {
        who: 'Stoney',
        text: 'Gänsehaut bis in die Schwanzspitze, Bruder… Echt: 1950 haben sie die Glocken vor der Flutung abgenommen – aber die Sage im Oberland schwört, in ruhigen Nächten läuten sie immer noch unter dem Reschensee.',
        mood: 'chill'
      }
    ],
    completeBeats: [
      {
        who: 'Ich',
        text: 'Ein Stück Südtirol, das man nicht vergisst. Jetzt hoamelen wir wieder runter zu unseren Palabirnen nach Glurns.',
        mood: 'dry'
      }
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
    body: '„Exklusiver Laubhaufen mit Drei-Zinnen-Blick. 450 € / Nacht zzgl. 3 kg Moos Endreinigung. Keine Igel, keine Marder.“',
    stoneyComment: 'Stoney: „3 Kilo Moos Endreinigung?! Für Dreck auf Dreck, Bruder?!“'
  },
  {
    id: 'ad_pustertal',
    regionId: 'pustertal',
    x: 13462,
    y: 566,
    headline: 'BETTENSTOPP-AUSNAHME § 56! · Parzelle 4B',
    body: '„Genehmigt als strukturschwache Luxus-Moos-Suite (Ausnahme-Gemeinde Nr. 56/2026)! Pflegeleichter Schottergarten, 24/7 Mähroboter, garantiert insektenfrei.“',
    stoneyComment: 'Stoney: „Bettenstopp? Elon Maus nennt einfach jeden Laubhaufen ‚strukturschwaches Luxus-Chalet‘!“'
  },
  {
    id: 'ad_eisacktal',
    regionId: 'eisacktal',
    x: 11220,
    y: 510,
    headline: 'AUSGEBUCHT! · Törggelen-Airbnb Astloch',
    body: '„Bis November restlos an Münchner Wochenend-Eichhörnchen vergeben. Check-out streng 09:00 Uhr!“',
    stoneyComment: 'Stoney: „Um neun schlaf ich doch gerade erst ein, Mann.“'
  },
  {
    id: 'ad_kaltern',
    regionId: 'kaltern',
    x: 8960,
    y: 500,
    headline: 'PRIVAT! · See-Zweitwohnsitz Nr. 12',
    body: '„Ferien-Wurzelhöhle einer Mailänder Siebenschläfer-Familie. 50 Wochen leer – Betreten löst Hof-Alarm aus.“',
    stoneyComment: 'Stoney: „Fünfzig Wochen leer, aber wir sollen im Regen stehen. Typisch.“'
  },
  {
    id: 'ad_meran',
    regionId: 'meran',
    x: 6460,
    y: 500,
    headline: 'IMMO-MAUS AG · Micro-Living Meran',
    body: '„Charmantes 11-cm-Regenrohr in bester Tappeiner-Lage! 900 Käfer kalt, Elternbürgschaft Pflicht.“',
    stoneyComment: 'Stoney: „Elon Maus gehört echt mal die Leitung angeknabbert.“'
  },
  {
    id: 'ad_vinschgau',
    regionId: 'vinschgau',
    x: 3420,
    y: 350,
    headline: 'FREI! · Ungespritzte Palabirnen-Wiese (Mals/Glurns)',
    body: '„Abwanderungsgebiet & pestizidfreie Streuobstwiese: 0 Käfer Miete, 0 Spritzmittel, direkte neue E-Vinschger-Bahn ab Dez. 2026 & tausend Heuschrecken inklusive!“',
    stoneyComment: 'Stoney: „Bruder… ungespritzte Palabirnen UND keine Schienenersatz-Busse mehr?! Ich hab echt a Träne im Aug!“'
  }
];

/** Coups beside the main story. They open no valley and count for no act. */
export const EXTRA_HEISTS: readonly MainHeistDef[] = [
  {
    id: 'hq_gemuesegarten',
    act: 1,
    actLabel: 'EXTRA-COUP · DIETENHEIM',
    arcBeat: 'Schneckenkorn, Kohlköpfe & ein Zeuge ohne Eile',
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
      'Stoney: „Bruder, zwischen den Salaten liegen blaue Körner. Das ist das Schneckenkorn. Nicht kosten, nur einpacken!“',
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
        text: 'Flechtzaun, Stirnlampe, ein Jätroboter am Ladekabel – und oben am Bohnengerüst hängt die Abo-Kasse! Du gehst unten durch, ich obendrüber. Und das ganze Gemüse gehört dir, Bruder!',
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
        text: 'Die Stirnlampe kommt! Durch die Lücke und nach Westen – die Wurzelhöhle bei Klausen ist näher als unser altes Versteck!',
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
        text: 'Deko! Für später, wenn wir mal eine Wohnung haben. Der hält länger als jeder Mietvertrag.',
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
    return 'Sprich im Vinschgau mit Stefan Rabe für den geheimen Reschensee-Tipp!';
  }
  return 'Freies Spiel in Südtirol: Bau deine Vinschgau-Villa aus oder verkoste alle Kabel-Sorten!';
}
