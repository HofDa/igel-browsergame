/**
 * „Dolomiten-Klatsche“ dynamic satirical Südtirol newspaper, 10 Beutezug Trophies,
 * and heist loot combo multipliers for IGEL & STONEY.
 */
import type { BeutezugSaveData, RegionId } from './BeutezugState';

export interface NewspaperArticle {
  heistId: string;
  issueNo: number;
  regionLabel: string;
  headline: string;
  lead: string;
  quote: string;
}

export const NEWSPAPER_ARTICLES: readonly NewspaperArticle[] = [
  {
    heistId: 'hq_sexten',
    issueNo: 1,
    regionLabel: 'AKT I · SEXTEN · DREI ZINNEN',
    headline: 'GLAMPING-KASSE LEER: GÄSTE SCHLIEFEN BESTENS!',
    lead: 'Unbekannte haben in Sexten die Baukasse eines Glamping-Decks geleert und einen Bauplan mitgenommen. Die Kaution, drei Kilo Moos, ließen sie liegen. Auf dem Parkplatz startet seither ein SUV aus München nicht mehr. Der Besitzer spricht von einem Anschlag, die Werkstatt von einem Marder.',
    quote: 'Hüttenwirt: „Einer war klein und hatte Stacheln. Den anderen hat man gerochen.“'
  },
  {
    heistId: 'hq_pustertal',
    issueNo: 2,
    regionLabel: 'AKT I · PUSTERTAL · LINDENWIESE',
    headline: 'HOFHUND JAGT MARDER, KASSE GEHT IN DIE ANDERE RICHTUNG!',
    lead: 'Während Kläff Bezos einen Marder dreimal um den Misthaufen verfolgte, verschwand hinter ihm die Kasse des frisch umgewidmeten Hühnerstalls. Die ImmoMaus AG bezeichnet den Stall weiterhin als „strukturschwach“. Dem widerspricht seit gestern niemand mehr.',
    quote: 'Hennifer Lopez, Mieterin: „Der Mäher ist endlich still. Jetzt höre ich wieder die anderen Hennen.“'
  },
  {
    heistId: 'hq_eisacktal',
    issueNo: 3,
    regionLabel: 'AKT II · EISACKTAL · KLAUSEN',
    headline: 'LUFTKARTEN VERKAUFT: RABE BEREUT DEN PREIS!',
    lead: 'Ein Rabe aus dem Eisacktal hat sämtliche Sonnenhänge von Sexten bis Glurns aus der Luft kartiert und an die ImmoMaus AG geliefert. Bedenken kamen ihm, als diese seinen eigenen Kastanienbaum einzäunte. Bezahlt wurde die Arbeit nie, was ihn nach eigener Aussage mehr schmerzt.',
    quote: 'Stefan Rabe, Luftbild: „Ich habe nicht gefragt, wofür. Fragen hätte extra gekostet.“'
  },
  {
    heistId: 'hq_kaltern',
    issueNo: 4,
    regionLabel: 'AKT II · ÜBERETSCH · KALTERER SEE',
    headline: 'SEEVILLA AUSGERÄUMT: BESITZER IST SEIT 48 WOCHEN NICHT DA!',
    lead: 'Aus dem Bootshaus einer Villa am Kalterer See fehlen die Kasse und ein Abrissbescheid für eine Wiese bei Glurns. Das Flutlicht am Steg brannte die ganze Nacht, so wie jede Nacht. Der Eigentümer wird verständigt, sobald er Urlaub hat.',
    quote: 'Sau’l Goodman, Anwalt: „Ein Einbruch setzt voraus, dass jemand wohnt.“'
  },
  {
    heistId: 'hq_meran',
    issueNo: 5,
    regionLabel: 'AKT II · MERAN · TAPPEINERWEG',
    headline: 'STREIT AM PULVERTURM: ZWEI SCHREIEN, EINE WILL SCHLAFEN!',
    lead: 'Elon Maus hat in Meran öffentlich gemacht, dass ein Steinmarder einen Winter lang für ihn Kabel durchgebissen hat. Der Marder bestreitet nichts, auch nicht die Sache mit dem Dienstwagen. Sein Begleiter, ein Igel, war danach längere Zeit sehr laut. Später zogen beide gemeinsam weiter, mit zwei Metern Abstand.',
    quote: 'Rosi Haselhoff, Anwohnerin: „Ich habe sie gebeten, leiser zu streiten. Dann haben sie geflüstert. Das war schlimmer.“'
  },
  {
    heistId: 'hq_vinschgau',
    issueNo: 6,
    regionLabel: 'AKT III · GLURNS · VINSCHGAU',
    headline: 'RASENMÄHER FÜR 400.000 EURO KAPUTT: FAHRER GEHT ZU FUSS!',
    lead: 'Vor den Stadtmauern von Glurns ist ein gepanzerter Rasenmäher nach mehreren Zusammenstößen mit einem Igel ausgefallen. Der Fahrer, ein Unternehmer von zwanzig Gramm, wurde zuletzt Richtung Brenner gesehen. Die Wiese bleibt eine Wiese. Ein Schild dafür ist nicht vorgesehen.',
    quote: 'Igel Pop, Nachbar: „Ich hab zwei Eingänge gebuddelt! Getrennte! Bitte schreiben Sie: getrennte!“'
  },
  {
    heistId: 'hq_reschensee',
    issueNo: 7,
    regionLabel: 'EPILOG · OBERER VINSCHGAU · RESCHENSEE',
    headline: 'GLOCKE AM RESCHENSEE WEG, TURM NOCH DA!',
    lead: 'Am Ufer von Alt-Graun fehlt seit der Nacht eine kleine goldene Glocke. Ein Fotograf hatte zur fraglichen Zeit sein Flutlicht aufgebaut, allerdings für den Turm. Auf dem Bild sind unten rechts zwei Schatten zu erkennen, einer davon mit Stacheln. Sie sollen ziemlich lange dagestanden sein.',
    quote: 'Stoney: „Dazu sag ich nichts.“'
  },
  {
    heistId: 'sq_pfauragni_kaltern',
    issueNo: 8,
    regionLabel: 'EXTRA-BLATT · KALTERER SEE',
    headline: 'GEHEIMTIPP BLEIBT GEHEIM: 800 BUSSE DREHEN UM!',
    lead: 'Ein Livestream vom Kalterer See ist vor 4,2 Millionen Zuschauern plötzlich abgebrochen. Nach Unterlagen, die dieser Zeitung vorliegen, hat die ImmoMaus AG den Auftritt bezahlt. Achthundert Reisebusse waren bereits unterwegs. Sie stehen jetzt auf der A22, wo sie nicht weiter auffallen.',
    quote: 'Chiara Pfauragni: „Kein Kommentar. Ich bin auf Ibiza, da kennt mich keiner.“'
  },
  {
    heistId: 'sq_oetzi_bozen',
    issueNo: 9,
    regionLabel: 'BOZEN · BOLZANO · LAUBEN',
    headline: 'KUPFERBEIL AUS DEM SOUVENIRKORB WEG: DAS ECHTE LIEGT NOCH!',
    lead: 'Vor dem Archäologiemuseum in Bozen haben sich ein Igel und ein Steinmarder längere Zeit über Wohnkosten unterhalten. Als sie gingen, fehlte im Souvenirkorb ein kleines Kupferbeil. Der Ötzi selbst wurde nicht geweckt. Er liegt seit 5300 Jahren und hat noch keine Betriebskostenabrechnung bekommen.',
    quote: 'Verkäuferin: „Der Marder hat noch freundlich genickt. Das hätte mir auffallen müssen.“'
  },
  {
    heistId: 'sq_watten_eisacktal',
    issueNo: 10,
    regionLabel: 'EISACKTAL · BUSCHENSCHANK',
    headline: 'MARDER RÜMPFT NASE, SEPP VERLIERT POTT!',
    lead: 'Eine Kartenrunde am Weinfass ist im Eisacktal zugunsten eines Igels und eines Steinmarders ausgegangen. Geprüft wird noch, ob das Naserümpfen des Marders ein erlaubtes Zeichen war oder ob er sich selbst gerochen hat. Die Karten wurden nachgezählt. Es waren dreiunddreißig.',
    quote: 'Sepp der Schlaudachs: „Ich verlange eine Revanche. Und ein offenes Fenster.“'
  },
  {
    heistId: 'sq_seceda_foto',
    issueNo: 11,
    regionLabel: 'GRÖDEN · SECEDA',
    headline: '„GANZ ALLEIN MIT DER NATUR“: 4,2 MILLIONEN SEHEN DIE WARTESCHLANGE!',
    lead: 'Ein Livestream der Influencerin Chiara Pfauragni zeigte überraschend, was sonst abgeschnitten wird: 39 Wartende, ein Drehkreuz auf einer Wiese ohne Zaun und einen Vertrag mit goldener Maus. Minuten später war die Wiese leer. Die Künstlerin verließ den Berg nach längerem Rütteln außen herum.',
    quote: 'Grundbesitzerin Murmel Monroe: „Raus kostet auch fünf.“'
  },
  {
    heistId: 'sq_biathlon_antholz',
    issueNo: 12,
    regionLabel: 'OLYMPIA 2026 · ANTHOLZ / PUSTERTAL',
    headline: 'IGEL TRIFFT FÜNF VON FÜNF, SHUTTLE TRIFFT NICHT EIN!',
    lead: 'Am Schießstand von Antholz hat ein Igel nachts alle fünf Scheiben getroffen, mit Tannenzapfen. Eine Strafrunde hatte er vorsorglich abgelehnt. Das Shuttle zur Siegerehrung sprang nicht an. Unter der Haube fanden sich Bissspuren und ein Geruch.',
    quote: 'Kommentator Stoney: „Unter welcher Haube?“'
  },
  {
    heistId: 'sq_wolf_meran',
    issueNo: 13,
    regionLabel: 'MERAN · BÜROKRATIE-POSSE',
    headline: 'WOLF FÜLLT FORMULAR AUS: „ANNÄHERUNG, GROSSRÄUMIG“ WAR IGEL!',
    lead: 'Ein Herdenschutzzaun bei Meran hat in einer Nacht vierzehnmal Alarm gegeben, jedes Mal wegen desselben Igels. Zuständig war jedes Mal der Wolf. Er kann das Formular 47B inzwischen auswendig und bittet um ein Feld für „klein, stachelig, schlecht gelaunt“. Seit gestern ist der Zaun aus. Schuld ist ein Kabel, und zwar das blaue.',
    quote: 'Wolf mit Klemmbrett: „Ich habe niemandem gesagt, dass es das blaue ist.“'
  },
  {
    heistId: 'sq_rosi_meran',
    issueNo: 14,
    regionLabel: 'MERAN · PROMI-COMEBACK',
    headline: 'STAR VON 1989 LEHRT LIEGEN: KURS AUSGEBUCHT, ALLE SCHLAFEN!',
    lead: 'Rosi Haselhoff („Looking for Moos“) gibt in Meran Atemkurse. Zuletzt brachte sie einen gesuchten Igel auf vierzehn Schläge pro Minute und seinen Begleiter zum Schweigen, Letzteres für fast eine Minute. Fragen nach einem Comeback beantwortet sie nicht. Sie atmet dann aus.',
    quote: 'Rosi Haselhoff: „Es gibt keine Zugabe.“'
  },
  {
    heistId: 'hq_gemuesegarten',
    issueNo: 15,
    regionLabel: 'DIETENHEIM · PUSTERTAL',
    headline: 'GEMÜSE-ABO GEPLÜNDERT: KASSE WEG, SCHNECKENKORN WEG, EIN KOHLKOPF FEHLT!',
    lead: 'Unbekannte räumten nachts den eingezäunten Bauerngarten der ImmoMaus AG in Dietenheim aus. Der Jätroboter stand mit durchgebissenem Ladekabel zwischen den Rotkohlköpfen. Das Gemüse selbst blieb fast vollständig unberührt, was die Ermittler besonders verstört.',
    quote: 'Augenzeuge Dalai Lahm: „Es ging … alles … sehr schnell.“'
  },
  {
    heistId: 'sq_stoanerne_mandln',
    issueNo: 16,
    regionLabel: 'HOHE REISCH · OBERHALB VON MERAN',
    headline: 'WANDERER ZÄHLT STEINMÄNNER: DREI VERSUCHE, DREI ERGEBNISSE!',
    lead: 'Der Tourismusverein bestätigt, dass bei den Stoanernen Mandln alles in Ordnung sei. Es seien so viele wie immer. Auf die Frage, wie viele das sind, wurde das Gespräch beendet. Eine Anwohnerin meldet zwölf. Zwei kleinere Steinhaufen seien „privat“.',
    quote: 'Anwohnerin Krötney Spears: „Ups.“'
  },
  {
    heistId: 'sq_villnoess_bus',
    issueNo: 17,
    regionLabel: 'VILLNÖSS · ST. JOHANN IN RANUI',
    headline: 'REISEBUS BLEIBT ZU LANGE STEHEN: GRUPPE SIEHT BERG!',
    lead: 'Wegen eines ausgesteckten Zündkabels, eines fehlenden Fähnchens und eines Schafs stand eine Gruppe der ImmoMaus Blitz-Reisen („Alpen in 6 Std.“) deutlich länger vor dem Kirchlein als gebucht. Mehrere Fahrgäste gaben an, dabei den Berg gesehen zu haben. Eine von ihnen wird seither vermisst. Sie lässt ausrichten, es gehe ihr gut.',
    quote: 'Reiseleiter Käpt’n Jack Spatz: „Das war im Preis nicht drin!“'
  },
  {
    heistId: 'sq_pragser_boot',
    issueNo: 18,
    regionLabel: 'PRAGS · PRAGSER WILDSEE',
    headline: 'BOOT NEUN VERMISST: VERLEIH HAT NUR ACHT!',
    lead: 'Am Pragser Wildsee wird seit gestern nach Boot neun gesucht. Nach Angaben des Verleihs hat es nie existiert, was die Suche erschwert. Boot sechs kehrte mit einem Fahrgast weniger zurück; er sei umgestiegen, heißt es. Auf den Fotos der übrigen Gäste sind nur die übrigen Gäste zu sehen.',
    quote: 'Bootsverleiher Schwan-Claude Van Damme: „Solange es nicht zurück ist, läuft die Zeit.“'
  },
  {
    heistId: 'sq_karersee_regenbogen',
    issueNo: 19,
    regionLabel: 'WELSCHNOFEN · KARERSEE',
    headline: 'REGENBOGEN UM MITTERNACHT: RANGER PRÜFT GENEHMIGUNG!',
    lead: 'Über dem Karersee steht seit gestern Nacht ein Regenbogen. Er war zuletzt vor einigen hundert Jahren als zerbrochen gemeldet worden. Laut Augenzeugen hat sich ein Borkenkäfer im Umhang bei einem Bergmolch entschuldigt; die Entschuldigung sei angenommen worden, der Borkenkäfer nicht. Zwei Drohnen, die Aufnahmen hätten machen können, waren da schon im Insektenhotel.',
    quote: 'Ranger Sting: „Heimische Art. Darf bleiben.“'
  },
  {
    heistId: 'sq_stempelpass_west',
    issueNo: 20,
    regionLabel: 'BURGGRAFENAMT · VINSCHGAU',
    headline: 'GATTIN VERMISST GATTEN NICHT!',
    lead: 'Seit dem Herbst sucht ein Urlauber namens Günther zwischen Meran und dem Reschen seine Frau. Gefunden wurden bisher eine Jacke und sein Stempelpass, dieser allerdings vollständig ausgefüllt, von wem, ist unklar. Ein Spezialist für Marmor, ein schlafender Grenzposten und eine Eule machten übereinstimmend keine Angaben. In Partschins ging unterdessen ein Brief an den Kaiser zur Post.',
    quote: 'Renate, 58, per Ansichtskarte: „Welche Jacke?“'
  },
  {
    heistId: 'sq_sonnenuhr_sexten',
    issueNo: 21,
    regionLabel: 'SEXTEN · SONNENUHR',
    headline: 'GÄSTE REISEN UM ZEHN AB: ES WAR HALB DREI!',
    lead: 'Fünf Urlauber haben in Sexten nachts ordnungsgemäß ausgecheckt, nachdem ein Hahn zehn Uhr ausgerufen hatte. Alle hatten gefrühstückt. Die ImmoMaus AG prüft, ob der Zwölfer falsch steht, und behält sich vor, ihn richten zu lassen. In den Bewertungen erhält die Anlage vier Sterne; bemängelt wird, dass kein Tag dabei war.',
    quote: 'Hahn Solo, Zeitansage: „Ich habe nur wiederholt, was der Igel gesagt hat.“'
  },
  {
    heistId: 'sq_spatzen_kastelruth',
    issueNo: 22,
    regionLabel: 'KASTELRUTH · DORFPLATZ',
    headline: 'BREZENSCHWUND BEIM SCHUNKELN: SPATZEN WAREN ES, NICHT DIE SPATZEN!',
    lead: 'Der ersten Reihe sind in Kastelruth während eines Liedes acht Brezen abhandengekommen. Augenzeugen sprachen von Spatzen, was zu Rückfragen führte. Die Redaktion stellt klar: gemeint sind die mit Federn. Die Musikgruppe gleichen Namens hat mit der Sache nichts zu tun und auch keine Federn.',
    quote: 'Tschilp Collins, Bandleader: „Tschilp.“'
  }
];

export interface TrophyDef {
  id: string;
  icon: string;
  title: string;
  description: string;
  rewardGlitzer: number;
  check: (save: BeutezugSaveData) => boolean;
}

export const BEUTEZUG_TROPHIES: readonly TrophyDef[] = [
  {
    id: 'tr_first_heist',
    icon: '🥾',
    title: 'Kautions-Verweigerer',
    description: 'Räum die Baukasse in Sexten aus und zieh weiter nach Westen.',
    rewardGlitzer: 12,
    check: (s) => s.completedMainQuests.includes('hq_sexten')
  },
  {
    id: 'tr_s_rank',
    icon: '🏅',
    title: 'Es war niemand da',
    description: 'Schaffe einen Hauptcoup mit Rang S.',
    rewardGlitzer: 20,
    check: (s) => Object.values(s.bestHeistGrades).includes('S')
  },
  {
    id: 'tr_sommelier',
    icon: '⚡',
    title: 'Vier Gänge',
    description: 'Lass Stoney alle vier Kabel kosten: SUV, E-Bike, Traktor und Ape.',
    rewardGlitzer: 25,
    check: (s) => s.sommelierMastered || s.tastedStrains.length >= 4
  },
  {
    id: 'tr_mower_tipper',
    icon: '💥',
    title: 'Rasen betreten',
    description: 'Kipp einen Mähroboter mit dem Kugel-Schub um ([C] beim Laufen).',
    rewardGlitzer: 15,
    check: (s) => s.mowersTipped >= 1
  },
  {
    id: 'tr_combo_king',
    icon: '🔥',
    title: 'Drei auf einmal',
    description: 'Schnapp dir während eines Coups drei Beutestücke kurz hintereinander.',
    rewardGlitzer: 16,
    check: (s) => s.maxCombo >= 3
  },
  {
    id: 'tr_ad_critic',
    icon: '🪧',
    title: 'Nur mal schauen',
    description: 'Lies alle sechs Inserate von Sexten bis in den Vinschgau.',
    rewardGlitzer: 18,
    check: (s) => s.inspectedAds.length >= 6
  },
  {
    id: 'tr_tunnel_baron',
    icon: '🚇',
    title: 'Dauerkarte',
    description: 'Schalte fünf Stationen von Buddel Spencers Tunnelnetz frei.',
    rewardGlitzer: 20,
    check: (s) => s.unlockedTunnels.length >= 5
  },
  {
    id: 'tr_street_opportunist',
    icon: '◆',
    title: 'Lag da so herum',
    description: 'Nimm bei drei zufälligen Begegnungen etwas mit.',
    rewardGlitzer: 18,
    check: (s) => s.encountersCompleted >= 3
  },
  {
    id: 'tr_villa_tycoon',
    icon: '🏡',
    title: 'Mietfrei mit Leuchter',
    description: 'Kauf vier Ausbauten für die Villa Sonnenschein.',
    rewardGlitzer: 28,
    check: (s) => s.villaUpgrades.length >= 4
  },
  {
    id: 'tr_reschen_legend',
    icon: '🌙',
    title: 'Unter dem obersten Balken',
    description: 'Hol die kleine goldene Glocke vom Ufer des Reschensees.',
    rewardGlitzer: 35,
    check: (s) => s.completedMainQuests.includes('hq_reschensee')
  },
  {
    id: 'tr_cyber_boss',
    icon: '🤖',
    title: 'Gebürsteter Edelstahl',
    description: 'Zerleg Elon Maus’ Cyber-Mäher MK-VI vor Glurns.',
    rewardGlitzer: 30,
    check: (s) => s.bossDefeated
  },
  {
    id: 'tr_postcards',
    icon: '📸',
    title: 'Gruß an niemanden',
    description: 'Knips mindestens fünf Postkarten an den Aussichtspunkten.',
    rewardGlitzer: 24,
    check: (s) => s.collectedPostcards.length >= 5
  },
  {
    id: 'tr_no_hidden_gem',
    icon: '📵',
    title: 'Kein Geheimtipp',
    description: 'Beende Chiara Pfauragnis Livestream am Kalterer See, bevor die Busse kommen.',
    rewardGlitzer: 25,
    check: (s) => s.completedSideQuests.includes('sq_pfauragni_kaltern')
  },
  {
    id: 'tr_vault_cracker',
    icon: '🔐',
    title: 'Ohr am Blech',
    description: 'Knack einen Tresor der ImmoMaus am Zahlenschloss.',
    rewardGlitzer: 25,
    check: (s) => s.crackedVaults.length >= 1
  },
  {
    id: 'tr_vinschgau_arrival',
    icon: '🥾',
    title: 'Ohne Umsteigen',
    description: 'Komm zu Fuß von Sexten bis zur Palabirnen-Wiese vor Glurns.',
    rewardGlitzer: 20,
    check: (s) => s.unlockedRegions.includes('vinschgau')
  },
  {
    id: 'tr_watten_king',
    icon: '🃏',
    title: 'Nase gerümpft',
    description: 'Gewinn am Weinfass die Partie gegen Sepp und Gitti.',
    rewardGlitzer: 24,
    check: (s) => s.completedSideQuests.includes('sq_watten_eisacktal')
  },
  {
    id: 'tr_krampus_scare',
    icon: '👹',
    title: 'Nur Brauchtum',
    description: 'Erschreck Kläff Bezos oder die Wachen mit der Krampus-Maske.',
    rewardGlitzer: 22,
    check: (s) => s.krampusScares >= 1
  },
  {
    id: 'tr_waaler_honor',
    icon: '🔨',
    title: 'Klack',
    description: 'Räum die Äste aus dem Waal, bis die Waalschelle wieder klopft.',
    rewardGlitzer: 24,
    check: (s) => s.completedSideQuests.includes('sq_waalschelle_vinschgau')
  },
  {
    id: 'tr_no_timeslot',
    icon: '🎟️',
    title: 'Ohne Timeslot',
    description: 'Zeig auf der Seceda live, was neben dem Foto steht. Ohne Eintritt und ohne Online-Buchung.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_seceda_foto')
  },
  {
    id: 'tr_nur_kurz_weg',
    icon: '🛶',
    title: 'Nur kurz weg',
    description: 'Rudere Terence Murmel über den Pragser Wildsee nach Hause.',
    rewardGlitzer: 24,
    check: (s) => s.completedSideQuests.includes('sq_pragser_boot')
  },
  {
    id: 'tr_wandernadel',
    icon: '🥾',
    title: 'Nadeln hab ich',
    description: 'Füll den Stempelpass: sieben Orte zwischen Meran und dem Reschen.',
    rewardGlitzer: 28,
    check: (s) => s.completedSideQuests.includes('sq_stempelpass_west')
  },
  {
    id: 'tr_mit_salz',
    icon: '🥨',
    title: 'Mit Salz',
    description: 'Setz in Kastelruth fünf Spatzen so auf die Drähte, dass unten geschunkelt wird.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_spatzen_kastelruth')
  },
  {
    id: 'tr_checkout',
    icon: '🐓',
    title: 'Bitte nicht bewerten',
    description: 'Lass in Sexten einen Hahn so lange die Uhrzeit ausrufen, bis die Gäste pünktlich abreisen.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_sonnenuhr_sexten')
  },
  {
    id: 'tr_ganzer_satz',
    icon: '🌈',
    title: 'Nein ist ein ganzer Satz',
    description: 'Stell am Karersee den Regenbogen wieder auf und hör zu, was die Nixe dazu sagt.',
    rewardGlitzer: 24,
    check: (s) => s.completedSideQuests.includes('sq_karersee_regenbogen')
  },
  {
    id: 'tr_fuenf_minuten',
    icon: '🐑',
    title: 'Fünf Minuten',
    description: 'Halte vor dem Kirchlein in Villnöss einen Reisebus auf, bis jemand hinaufschaut.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_villnoess_bus')
  },
  {
    id: 'tr_dreizehn',
    icon: '🪨',
    title: 'Das Dreizehnte',
    description: 'Zähl bei den Lärchen oberhalb von Meran die Mandln und geh danach dem Licht nach.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_stoanerne_mandln')
  },
  {
    id: 'tr_antholz_gold',
    icon: '🎯',
    title: 'Keine Strafrunde',
    description: 'Triff in Antholz alle fünf Scheiben.',
    rewardGlitzer: 26,
    check: (s) => s.completedSideQuests.includes('sq_biathlon_antholz')
  },
  {
    id: 'tr_wolf_diplomat',
    icon: '🐺',
    title: 'Verfahren eingestellt',
    description: 'Schalt den Laserzaun ab, damit der Wolf kein Formular mehr ausfüllen muss.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_wolf_meran')
  },
  {
    id: 'tr_rosi_baywatch',
    icon: '🛟',
    title: 'Looking for Moos',
    description: 'Bring bei Rosi Haselhoff deinen Puls auf vierzehn.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_rosi_meran')
  }
];

export interface VaultSpotDef {
  id: string;
  regionId: RegionId;
  questId: string;
  label: string;
  x: number;
  y: number;
  rewardGlitzer: number;
}

/** 3 armored high-value ImmoMaus/Villa vaults cracked via the interactive dial mini-game! */
export const HEIST_VAULTS: readonly VaultSpotDef[] = [
  { id: 'vlt_meran', regionId: 'meran', questId: 'hq_meran', label: 'ImmoMaus Kurstadt-Tresor', x: 5840, y: 475, rewardGlitzer: 35 },
  { id: 'vlt_vinschgau', regionId: 'vinschgau', questId: 'hq_vinschgau', label: 'Glamping-Baukasse', x: 3290, y: 415, rewardGlitzer: 38 },
  { id: 'vlt_reschensee', regionId: 'reschensee', questId: 'hq_reschensee', label: 'Alt-Graun Schatulle', x: 960, y: 545, rewardGlitzer: 42 }
];

export interface CastDossierEntry {
  who: string;
  role: string;
  region: string;
  bio: string;
  unlockedBy?: (s: BeutezugSaveData) => boolean;
}

export const CAST_DOSSIER: readonly CastDossierEntry[] = [
  {
    who: 'Ich',
    role: 'Igel, Einzelgänger, neuerdings zu zweit',
    region: 'Sexten → Glurns',
    bio: 'Hat den ersten Winter allein überstanden und dann das Nest an ein Holzdeck verloren. Legt Wert auf zwei Meter Abstand, hat aber schon länger nicht nachgemessen.'
  },
  {
    who: 'Stoney',
    role: 'Steinmarder, zuständig für Schlösser und Kabel',
    region: 'Überall, wo der Motor noch warm ist',
    bio: 'Kostet Kabel, redet gern, antwortet ungern. Hat die Schlösser der ImmoMaus erstaunlich schnell offen und nennt das Talent. Wäscht sich nicht, aus Überzeugung.'
  },
  {
    who: 'Elon Maus',
    role: 'Vorstand der ImmoMaus AG, zwanzig Gramm',
    region: 'Sexten → Meran → Glurns',
    bio: 'Kauft Wiesen, stellt Zäune auf und nennt das Natur. Führt eine Liste mit allen Tieren, die Mäuse fressen. Sie ist lang, und er arbeitet sie ab.'
  },
  {
    who: 'Igel Pop',
    role: 'Freund aus dem ersten Jahr, Nachbar in Glurns',
    region: 'Glurns · Palabirnen-Wiese',
    bio: 'Hat dem Igel im ersten Herbst ein Blatt fürs Winternest geliehen, bis zur Apfelblüte. Findet fast alles super. Wenn er dreimal kratzt, ist es ernst.'
  },
  {
    who: 'Stefan Rabe',
    role: 'Ankauf, Verkauf, Luftbild',
    region: 'Eisacktal & Vinschgau',
    bio: 'Kauft alles, was glänzt, und verkauft es teurer zurück. Hat für Elon Maus die Sonnenhänge kartiert und wurde nicht bezahlt. Seither hat er Prinzipien, zu fairen Preisen.'
  },
  {
    who: 'Chiara Pfauragni',
    role: 'Influencerin, 4,2 Millionen Zuschauer',
    region: 'Seceda & Kalterer See',
    bio: 'Findet unberührte Orte und bringt achthundert Busse mit. Allein ist sie nur im Bild, links und rechts davon stehen die anderen. Die Rechnung geht an Elon Maus.'
  },
  {
    who: 'Murmel Monroe',
    role: 'Grundbesitzerin mit Drehkreuz',
    region: 'Seceda, Gröden',
    bio: 'Cousine von Bill Murmel. Er kassiert an den Drei Zinnen, weil er will. Sie kassiert auf der Seceda, weil ihr tausend Schuhe am Tag übers Schlafzimmer laufen. Taschen hat sie keine.'
  },
  {
    who: 'Terence Murmel',
    role: 'Murmeltier, früher beim Fernsehen',
    region: 'Pragser Wildsee, hinten in der Schlange',
    bio: 'Blaue Augen, wenig Text. Hat früher mit Buddel Spencer gedreht: Der eine hat gegraben, der andere hat geschaut. 2011 wollte er nur kurz zu einer Serie an den See. Die Serie ist weitergezogen, die Schlange ist geblieben.'
  },
  {
    who: 'Schwan-Claude Van Damme',
    role: 'Bootsverleih, Aufsicht, Nahkampf',
    region: 'Pragser Wildsee, am Steg',
    bio: 'Vermietet acht Boote für die ImmoMaus und vermisst neun. Den Spagat zwischen Dienst und Freizeit hat er nie geübt, er hat keine Freizeit.'
  },
  {
    who: 'Sisi von Flatterreich',
    role: 'Kaisermantel, zur Kur',
    region: 'Schloss Trauttmansdorff, Meran',
    bio: 'War zweimal hier und wird seither nicht mehr in Ruhe gelassen. Geht jeden Tag stundenlang spazieren und hat dabei noch nie auf jemanden gewartet. Trägt Sterne im Haar und Schwarz am Körper. Bilder von ihr gibt es nur ohne ihr Wissen.'
  },
  {
    who: 'Kauz Richards',
    role: 'Raufußkauz, Mieter auf Lebenszeit',
    region: 'Urlärchen, Ulten, Loch im ersten Stock',
    bio: 'Wohnt in einem Baum, dessen Alter umstritten ist, und ist selbst der Grund dafür, dass man danach nicht mehr fragt. Totgesagt seit 1973, jährlich. Steht um Mitternacht auf und findet das früh.'
  },
  {
    who: 'Jürgen Klopf',
    role: 'Buntspecht, Trainer der Schreibmaschine',
    region: 'Partschins, am Wasserfall',
    bio: 'Betreut die Schreibmaschine von Peter Mitterhofer und verliert dabei nie den Glauben. Schlägt zwölftausendmal am Tag den Kopf gegen einen Baum und nennt es Gegenpressing.'
  },
  {
    who: 'Michelangemse',
    role: 'Bildhauer ohne Hände',
    region: 'Laas, im Marmorlager',
    bio: 'Eine Gämse mit Papierhut und vier Jahren Vorlaufzeit. Sieht in jedem Block, was drin ist, und wartet, bis es jemand heraushaut. Bisher fertig: ein Igel.'
  },
  {
    who: 'Fausto Hoppi',
    role: 'Schneehase, Bergwertung',
    region: 'Stilfser Joch, Kehre eins bis sechs',
    bio: 'Urenkel eines Siegers, Besitzer einer Mütze. Fährt den Berg ohne Rad, weil er sonst zu schnell wäre. Halb schon weiß, halb noch braun; er sagt, das sei ein Sondertrikot.'
  },
  {
    who: 'Hildegard von Singen',
    role: 'Mönchsgrasmücke',
    region: 'Kloster Marienberg, auf dem Stempelkasten',
    bio: 'Achtet auf 1340 Metern darauf, dass niemand etwas sagt. Singt selbst, aber das zählt nicht. Hat Stoney einmal acht Sekunden lang schweigen gehört. Fast.'
  },
  {
    who: 'Schlaf Lauren',
    role: 'Siebenschläfer, Grenzposten',
    region: 'Plamort, oberhalb von Reschen',
    bio: 'Wurde 1939 aufgestellt und nie abgeholt. Bewacht eine Panzersperre mit einer Lücke. Verschläft davon sieben Monate im Jahr und hat trotzdem nichts verpasst. Sein Mantel gilt inzwischen als Mode.'
  },
  {
    who: 'Tschilp Collins',
    role: 'Spatz, Bandleader, Schlagzeug',
    region: 'Kastelruth, auf der Trommel vor dem Kirchturm',
    bio: 'Leitet die Kastelruther Spatzen, die aus Spatzen bestehen. Das Repertoire umfasst ein Lied, je nach Tempo auch zwei. Am Bass: Spatz Domino, der nach jedem Auftritt etwas schwerer auf dem Draht sitzt. Gage grundsätzlich in Brezen, mit Salz.'
  },
  {
    who: 'Hahn Solo',
    role: 'Hahn, Zeitansage, selbstständig',
    region: 'Sexten, auf einem Pfosten unter dem Elfer',
    bio: 'Zahlt Miete für den Pfosten, auf dem er steht. Sieht im Dunkeln nach eigener Aussage nichts und verlässt sich deshalb auf fremde Leute und fünf Berge. Seit einer Bewertung mit zwei Sternen kräht er nur noch auf Zuruf; privat, wann er will.'
  },
  {
    who: 'Harry Rindini',
    role: 'Borkenkäfer, Entfesselungskünstler',
    region: 'Karersee, auf dem Baumstumpf',
    bio: 'Zwei Millimeter Käfer, drei Millimeter Hut. Befreit Bäume von ihrer Rinde; die Arbeit machen der Sturm und sein Cousin, der Buchdrucker. War früher Hexenmeister von Masaré und hat mit einem Regenbogen um eine Nixe geworben. Vergessen hat er dabei zwei Dinge: die Verkleidung und zu fragen.'
  },
  {
    who: 'Sting',
    role: 'Ranger, der erste am See',
    region: 'Karersee, am Geländer',
    bio: 'Eine Hornisse im öffentlichen Dienst, vorher bei der Polizei. Schaut zu, bei jedem Schritt, den man macht. Drohnen sind bei ihm verboten. Früher waren sie Abendessen, das ist jetzt anders geregelt.'
  },
  {
    who: 'Nixole Kidman',
    role: 'Nixe, genau genommen ein Bergmolch',
    region: 'Karersee, zweiundzwanzig Meter tief',
    bio: 'Ist vor ein paar hundert Jahren abgetaucht und hat es keinen Tag bereut. Sammelt, was von oben kommt: Drohnen, Sonnenbrillen, einen Regenbogen. Sagt wenig, das dafür einmal.'
  },
  {
    who: 'Käpt’n Jack Spatz',
    role: 'Reiseleiter der ImmoMaus Blitz-Reisen',
    region: 'Villnöss, jeweils vier Minuten',
    bio: 'Zeigt Europa in sechs Tagen und die Alpen in sechs Stunden. Gezählt wird nur beim Einsteigen, beim Aussteigen ist noch nie jemand verloren gegangen. Das Meer kennt er vom Prospekt, aber seit er einen Bus hat, nennt er sich Käpt’n.'
  },
  {
    who: 'Krötney Spears',
    role: 'Zählt',
    region: 'Stoanerne Mandln, oberhalb von Meran',
    bio: 'Zählt jeden Abend dieselben zwölf Steinmänner, weil ihre Großmutter das auch getan hat. Kommt eine andere Zahl heraus, sagt sie „Ups“ und fängt von vorne an. Alle paar Wochen häutet sie sich und isst die alte Haut auf. Sie nennt es Abschminken.'
  },
  {
    who: 'Sau’l Goodman',
    role: 'Anwalt für Heckenrecht, nebenbei Handel',
    region: 'Kalterer See & Meran',
    bio: 'Kennt jeden Paragraphen, auch die, die es noch nicht gibt. Verkauft in Meran Ausrüstung und nennt sie Beweismittel. Hat noch nie verloren, höchstens vertagt.'
  },
  {
    who: 'Buddel Spencer',
    role: 'Südtirol-Tiefbau, Alleinunternehmer',
    region: 'Alle Täler',
    bio: 'Gräbt ein Tunnelnetz von Sexten bis zum Reschensee, ohne Maut, ohne Ausschreibung und ohne Plan. Fertig wird er immer. Wann, sagt er danach.'
  },
  {
    who: 'Rosi Haselhoff',
    role: 'Haselmaus, Atemkurse, früher berühmt',
    region: 'Meran, meistens liegend',
    bio: 'Hatte 1989 einen Hit, über den sie nicht spricht. Wiegt so viel wie Elon Maus und regt sich über nichts auf. Schläft sieben Monate im Jahr und übt in den anderen fünf.'
  }
];

export interface WantedRankInfo {
  title: string;
  tier: number;
  subtitle: string;
}

export function computeWantedRank(save: BeutezugSaveData): WantedRankInfo {
  const score =
    save.completedMainQuests.length * 2 +
    save.completedSideQuests.length +
    save.unlockedTrophies.length +
    save.crackedVaults.length * 2 +
    (save.bossDefeated ? 3 : 0);
  if (score >= 22) {
    return { tier: 5, title: 'Verjährt', subtitle: 'Elon Maus hat eingepackt. Gesucht werdet ihr noch, aber keiner will euch finden.' };
  }
  if (score >= 14) {
    return { tier: 4, title: 'Gesucht, auch am Wochenende', subtitle: 'Euer Steckbrief hängt in jedem Maklerbüro, gleich neben den Wohnungen.' };
  }
  if (score >= 8) {
    return { tier: 3, title: 'Der Behörde bekannt', subtitle: 'Kläff Bezos bellt schon, wenn nur der Wind dreht.' };
  }
  if (score >= 3) {
    return { tier: 2, title: 'Sachbeschädigung, geringfügig', subtitle: 'Eine Kasse, ein paar Kabel. Die Akte ist noch dünn.' };
  }
  return { tier: 1, title: 'Ohne festen Wohnsitz', subtitle: 'Das Nest ist weg. Stoney sagt, er hat einen Plan.' };
}

/** Pure helper: returns whether a safe-dial cursor [0..1] lands on the glowing brass target pin. */
export function isSafeDialInSweetSpot(cursor01: number, target01: number, halfWidth = 0.14): boolean {
  return Math.abs(cursor01 - target01) <= halfWidth;
}

export interface PostcardSpotDef {
  id: string;
  regionId: RegionId;
  title: string;
  x: number;
  y: number;
  accentHex: string;
  caption: string;
  stoneyNote: string;
}

/** 7 Scenic Südtirol Postcard viewpoints (1 per region, East -> West + secret Reschensee). */
export const POSTCARD_SPOTS: readonly PostcardSpotDef[] = [
  {
    id: 'pc_sexten',
    regionId: 'sexten',
    title: 'Grüße von den Drei Zinnen',
    x: 16360,
    y: 410,
    accentHex: '#e69ea6',
    caption: 'Abendrot über den Dolomiten. Unten 450 Euro die Nacht, oben nichts.',
    stoneyNote: 'Stoney: „Wart, ich hab das Kabel verkehrt herum gehalten. Noch eins.“'
  },
  {
    id: 'pc_pustertal',
    regionId: 'pustertal',
    title: 'Lindenwiese im Pustertal',
    x: 12580,
    y: 460,
    accentHex: '#9fda72',
    caption: 'Lindenwiese, zwei Kühe und ein Mähroboter, der so tut, als wäre er auch eine.',
    stoneyNote: 'Stoney: „Vorne links, das ist Kim Kuhdashian. Rechts auch. Sie ist zweimal durchs Bild.“'
  },
  {
    id: 'pc_eisacktal',
    regionId: 'eisacktal',
    title: 'Kloster Säben & Keschtnhain',
    x: 11340,
    y: 360,
    accentHex: '#e6a15c',
    caption: 'Goldene Kastanien, ein Kloster am Felsen und an jeder Tür ein Schlüsselkasten.',
    stoneyNote: 'Stoney: „Da war noch eine Keschtn im Bild. Die hab ich dann gegessen.“'
  },
  {
    id: 'pc_kaltern',
    regionId: 'kaltern',
    title: 'Abend am Kalterer See',
    x: 8480,
    y: 1015,
    accentHex: '#67d0c4',
    caption: 'Schilf, Wein und siebzehn Stege, auf denen niemand steht.',
    stoneyNote: 'Stoney: „Überall brennt Licht. Sollen wir winken?“'
  },
  {
    id: 'pc_meran',
    regionId: 'meran',
    title: 'Palmen am Tappeinerweg',
    x: 6120,
    y: 350,
    accentHex: '#ff96bd',
    caption: 'Palmen unter dem Pulverturm. Die Aussicht ist gratis, der Rest nicht.',
    stoneyNote: 'Stoney: „Schick eine an Elon Maus. Ohne Absender. Er riecht es dann eh.“'
  },
  {
    id: 'pc_vinschgau',
    regionId: 'vinschgau',
    title: 'Sonnenberg, mietfrei',
    x: 2940,
    y: 340,
    accentHex: '#ffc864',
    caption: 'Trockenmauer, Waal, Birnbaum. Im Hintergrund winkt Igel Pop. Seit einer Stunde.',
    stoneyNote: 'Stoney: „Das ist das erste Foto von mir vor einer eigenen Tür.“'
  },
  {
    id: 'pc_reschensee',
    regionId: 'reschensee',
    title: 'Mondschein über Alt-Graun',
    x: 1120,
    y: 440,
    accentHex: '#7bc7e8',
    caption: 'Der Turm, das Wasser, der Mond. Sonst war keiner da.',
    stoneyNote: 'Stoney: „Da schreib ich nichts drauf.“'
  }
];

/** Evaluates all trophies against save state, unlocking any newly earned ones and crediting Glitzerkram. */
export function evaluateNewTrophies(save: BeutezugSaveData): TrophyDef[] {
  const newlyUnlocked: TrophyDef[] = [];
  for (const t of BEUTEZUG_TROPHIES) {
    if (save.unlockedTrophies.includes(t.id)) continue;
    if (t.check(save)) {
      save.unlockedTrophies.push(t.id);
      save.bankedGlitzer += t.rewardGlitzer;
      newlyUnlocked.push(t);
    }
  }
  return newlyUnlocked;
}

/** Pure helper for heist loot combo chaining: ×1 → ×2 (+25%) → ×3 (+50%) → ×4 (+75%). */
export function comboBonusMultiplier(streakCount: number): number {
  if (streakCount >= 4) return 1.75;
  if (streakCount === 3) return 1.5;
  if (streakCount === 2) return 1.25;
  return 1;
}
