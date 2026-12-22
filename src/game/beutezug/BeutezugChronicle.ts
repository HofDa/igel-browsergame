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
    headline: 'GLAMPING-ALMHÜTTE AUSGERÄUMT – VERTRAG „PROJEKT ALPEN-GOLD“ VERSCHWUNDEN!',
    lead: 'Ein mürrischer Stachelkopf und ein auffällig streng riechender Steinmarder leerten über Nacht die Baukasse eines 450-€-ImmoMaus-Glamping-Decks. Am Parkplatz wurden fein säuberlich durchtrennte Zündkabel entdeckt.',
    quote: 'Hüttenwirt: „Die Kaution von 3 Kilo Moos wollten sie nicht zahlen – und unsere Baupläne Richtung Pustertal sind auch weg!“'
  },
  {
    heistId: 'hq_pustertal',
    issueNo: 2,
    regionLabel: 'AKT I · PUSTERTAL · LINDENWIESE',
    headline: '§-56-TRICK AUFGEDEKT: KLÄFF BEZOS ÜBERLISTET – MÄHROBOTER VERSTUMMT!',
    lead: 'Trotz Security-Einsatz der ImmoMaus AG räumte das ungewöhnliche Duo den frisch umgewidmeten VIP-Hühnerstall aus. Zeugen berichten von einer dichten Moschus-Wolke, mit der der Marder den Hund vom Igel weglockte.',
    quote: 'Hennifer Lopez: „Endlich schneidet dieses rote Blechding nachts keine Gänseblümchen mehr.“'
  },
  {
    heistId: 'hq_eisacktal',
    issueNo: 3,
    regionLabel: 'AKT II · EISACKTAL · KLAUSEN',
    headline: 'LUFTKARTEN-AFFÄRE: STEFAN RABE PACKT ÜBER ELON MAUS AUS!',
    lead: 'Nach der Razzia am Buschenschank unter Kloster Säben kam ans Licht: Elon Maus ließ sämtliche Sonnenhänge von Sexten bis Glurns aus der Luft kartieren – und vergraulte ausgerechnet seinen eigenen Späher.',
    quote: 'Stefan Rabe (Hehler): „Geschäft ist Geschäft – aber wer meinen Kastanienbaum einzäunt, bekommt Ärger.“'
  },
  {
    heistId: 'hq_kaltern',
    issueNo: 4,
    regionLabel: 'AKT II · ÜBERETSCH · KALTERER SEE',
    headline: 'GEHEIMER ABRISSPLAN ENTDECKT: CYBER-MÄHER ROLLT AUF GLURNS ZU!',
    lead: 'Aus einer 50 Wochen leerstehenden ImmoMaus-Seevilla entwendeten die Täter nicht nur die Baukasse, sondern auch den scharfen Abrissbefehl für die letzte freie Palabirnen-Wiese im Vinschgau.',
    quote: 'Sau’l Goodman (Anwalt): „Laut Paragraph 13 Heckenrecht war das eine reguläre Beweis-Sicherung. Alles sau gut, Mann!“'
  },
  {
    heistId: 'hq_meran',
    issueNo: 5,
    regionLabel: 'AKT II · MERAN · TAPPEINERWEG',
    headline: 'SKANDAL AM PULVERTURM: MARDER WAR EINST ELON MAUS’ WINTER-SABOTEUR!',
    lead: 'Bei einer hitzigen Konfrontation in Meran enthüllte Elon Maus die Vergangenheit des Steinmarders – doch nach einem klärenden Gespräch bei Ex-Sängerin Rosi Haselhoff zogen beide versöhnt weiter in den Vinschgau.',
    quote: 'Rosi Haselhoff: „Zwanzig Gramm reichen für Mut – man braucht keinen Stahlzaun, nur den richtigen Puls.“'
  },
  {
    heistId: 'hq_vinschgau',
    issueNo: 6,
    regionLabel: 'AKT III · GLURNS · VINSCHGAU',
    headline: 'SENSATION IN GLURNS: 20-GRAMM-MOGUL FLIEHT – PROJEKT ALPEN-GOLD GEPLATZT!',
    lead: 'In der Palabirnen-Streuobstwiese vor den Glurnser Stadtmauern zerlegten Igel & Stoney im Teamwork den Cyber-Mäher MK-VI. Ohne Blechkleid suchte CEO Elon Maus kleinlaut das Weite – Villa Sonnenschein bleibt mietfrei!',
    quote: 'Igel Pop (Nachbar): „Drei Kratzspuren haben gereicht! Zwei Eingänge, null Miete und endlich ein Zuhause, das bleibt!“'
  },
  {
    heistId: 'hq_reschensee',
    issueNo: 7,
    regionLabel: 'EPILOG · OBERER VINSCHGAU · RESCHENSEE',
    headline: 'MONDSCHEIN ÜBER ALT-GRAUN: DIE GLOCKE KEHRT UNTER EIN DACH ZURÜCK!',
    lead: 'Ein Nacht-Fotograf beobachtete das legendäre Duo still am Ufer des Reschensees. Die goldene Erinnerungs-Glocke von Alt-Graun ziert nun Villa Sonnenschein – dort, wo der versunkene Kirchturm einst Stoneys Vorfahren schützte.',
    quote: 'Stoney (leise): „1950 hat das Wasser unseren Dachstuhl geholt. Heute haben wir endlich wieder ein Dach.“'
  },
  {
    heistId: 'sq_pfauragni_kaltern',
    issueNo: 8,
    regionLabel: 'EXTRA-BLATT · KALTERER SEE',
    headline: 'INFLUENCER-SKANDAL: CHIARA PFAURAGNI AUF ELON MAUS’ GEHALTSLISTE!',
    lead: 'Ein von der ImmoMaus AG gesponserter 4,2-Millionen-#HiddenGem-Stream brach abrupt ab, nachdem Stoney ihr Ringlicht kappte und der Igel im Chat vor fehlendem WLAN warnte. 800 Reisebusse stornierten sofort.',
    quote: 'Chiara Pfauragni: „Total un-aesthetic!! Elon geht nicht mehr ans Handy – ich fliege nach Dubai!“'
  },
  {
    heistId: 'sq_oetzi_bozen',
    issueNo: 9,
    regionLabel: 'BOZEN · BOLZANO · LAUBEN',
    headline: 'BOZNER LAUBEN-STAUNEN: IGEL BESICHTIGT ÖTZI – „5.300 JAHRE MIETFREI!“',
    lead: 'Vor dem Archäologiemuseum in Bozen wurde das gesuchte Duo beim Fachsimpeln über historische Wohnpreise gesichtet. Eine Mini-Kupferbeil-Replika aus dem Souvenir-Korb fehlt.',
    quote: 'Bozner Zeuge: „I hon gmoant i schaug nit recht – da Marder hot no ‚Passt schun!‘ gschrien!“'
  },
  {
    heistId: 'sq_watten_eisacktal',
    issueNo: 10,
    regionLabel: 'EISACKTAL · BUSCHENSCHANK',
    headline: 'WATTEN-SKANDAL AM WEINFASS: MARDER DEUTET WELI, MAX & SPITZE!',
    lead: 'Bei einer nächtlichen Watten-Runde im Eisacktal räumten Igel und Steinmarder gegen Sepp den Schlaudachs und Gitti die Fuchs-Wirtin den gesamten Glitzer-Pott ab.',
    quote: 'Sepp der Schlaudachs: „Wenn a Marder die Nase rümpft, riecht man’s übern ganzen Hof – des is koa feines Deuten!“'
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
    headline: 'SENSATION IN ANTHOLZ: IGEL SCHIESST 5 VON 5 OHNE STRAFRUNDE!',
    lead: 'Nach den Olympischen Winterspielen 2026 sorgte ein nächtlicher Überraschungsgast am Biathlon-Stand für Staunen: Fünf Treffer mit Tannenzapfen, null Fehler – und das VIP-Shuttle sprang danach wegen angeknabberter Zündkabel nicht mehr an.',
    quote: 'Stoney am Mikrofon: „Fünf von fünf! Und im Vinschgau fährt seit Dezember 2026 sogar die neue E-Bahn direkt bis Mals!“'
  },
  {
    heistId: 'sq_wolf_meran',
    issueNo: 13,
    regionLabel: 'MERAN · BÜROKRATIE-POSSE',
    headline: 'EU-LASERZAUN MELDET 350-G-IGEL ALS GROSSRAUBTIER – WOLF GENERFT!',
    lead: 'Im Meraner Umland musste ein örtlicher Wolf über drei Stunden lang das EU-Formular 47B ausfüllen, weil ein moderner Herdenschutz-Laserzaun wiederholt auf einen vorbeilaufenden Igel ansprang.',
    quote: 'Wolf mit Klemmbrett: „Vergelt’s Gott an den Marder für’s Kabel – endlich wieder a ruhige Nacht!“'
  },
  {
    heistId: 'sq_rosi_meran',
    issueNo: 14,
    regionLabel: 'MERAN · PROMI-COMEBACK',
    headline: 'EX-SÄNGERIN & RETTUNGSSCHWIMMERMAUS ROSI HASELHOFF GIBT ZEITLUPEN-COACHING!',
    lead: 'Zwischen Meraner Palmen, roter Mini-Rettungsboje und Retro-Bühnenmikrofon brachte die Kult-Haselmaus („I’ve Been Looking for Moos“) den gesuchten Igel und einen moschusduftenden Steinmarder auf 14 Schläge pro Minute.',
    quote: 'Rosi Haselhoff: „Erst Rettungsschwimmermaus am Lido, dann Platin-Nuss 1989, jetzt Winterschlaf. Alles andere ist Hektik.“'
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
    description: 'Schließe den Kaltstart-Coup in Sexten ab und brich nach Westen auf.',
    rewardGlitzer: 12,
    check: (s) => s.completedMainQuests.includes('hq_sexten')
  },
  {
    id: 'tr_s_rank',
    icon: '🏅',
    title: 'Geist der Alpen',
    description: 'Verdiene Rang S in mindestens einem Hauptcoup.',
    rewardGlitzer: 20,
    check: (s) => Object.values(s.bestHeistGrades).includes('S')
  },
  {
    id: 'tr_sommelier',
    icon: '⚡',
    title: 'Kabel-Sommelier 4/4',
    description: 'Lass Stoney alle 4 Fahrzeug-Sorten (SUV, E-Bike, Traktor, Vespa) verkosten.',
    rewardGlitzer: 25,
    check: (s) => s.sommelierMastered || s.tastedStrains.length >= 4
  },
  {
    id: 'tr_mower_tipper',
    icon: '💥',
    title: 'Mäher-Kipper',
    description: 'Kippe einen Mähroboter mit dem Kugel-Schub ([C] beim Laufen) um.',
    rewardGlitzer: 15,
    check: (s) => s.mowersTipped >= 1
  },
  {
    id: 'tr_combo_king',
    icon: '🔥',
    title: 'Beute-Rausch ×3',
    description: 'Erreiche eine 3er-Beute-Combo während eines Coups.',
    rewardGlitzer: 16,
    check: (s) => s.maxCombo >= 3
  },
  {
    id: 'tr_ad_critic',
    icon: '🪧',
    title: 'Immobilien-Kritiker',
    description: 'Inspiziere alle 6 absurden „BESETZT!“-Inserate von Sexten bis Vinschgau.',
    rewardGlitzer: 18,
    check: (s) => s.inspectedAds.length >= 6
  },
  {
    id: 'tr_tunnel_baron',
    icon: '🚇',
    title: 'Südtirol-Tiefbau-Baron',
    description: 'Schalte mindestens 5 Buddel-Tunnel-Stationen frei.',
    rewardGlitzer: 20,
    check: (s) => s.unlockedTunnels.length >= 5
  },
  {
    id: 'tr_street_opportunist',
    icon: '◆',
    title: 'Zufalls-Abstauber',
    description: 'Schnapp dir 3 dynamische Südtirol-Zufalls-Begegnungen.',
    rewardGlitzer: 18,
    check: (s) => s.encountersCompleted >= 3
  },
  {
    id: 'tr_villa_tycoon',
    icon: '🏡',
    title: 'Mietfrei & Dekadent',
    description: 'Rüste die Villa Sonnenschein mit mindestens 4 Luxus-Ausbauten aus.',
    rewardGlitzer: 28,
    check: (s) => s.villaUpgrades.length >= 4
  },
  {
    id: 'tr_reschen_legend',
    icon: '🌙',
    title: 'Legende vom Reschensee',
    description: 'Hol die goldene Kirchturm-Trophäe im geheimen Reschensee-Coup.',
    rewardGlitzer: 35,
    check: (s) => s.completedMainQuests.includes('hq_reschensee')
  },
  {
    id: 'tr_cyber_boss',
    icon: '🤖',
    title: 'Cyber-Mäher-Bezwinger',
    description: 'Zerlege Elon Maus’ ImmoMaus Cyber-Mäher MK-VI am Vinschger Sonnenberg.',
    rewardGlitzer: 30,
    check: (s) => s.bossDefeated
  },
  {
    id: 'tr_postcards',
    icon: '📸',
    title: 'Südtirol-Postkarten-Profi',
    description: 'Knipse mindestens 5 Südtirol-Postkarten an den Aussichtspunkten (ohne Selfie-Stick!).',
    rewardGlitzer: 24,
    check: (s) => s.collectedPostcards.length >= 5
  },
  {
    id: 'tr_no_hidden_gem',
    icon: '📵',
    title: '#KeinGeheimtipp',
    description: 'Spreng Chiara Pfauragnis #HiddenGem-Livestream am Kalterer See, bevor 800 Busse kommen.',
    rewardGlitzer: 25,
    check: (s) => s.completedSideQuests.includes('sq_pfauragni_kaltern')
  },
  {
    id: 'tr_vault_cracker',
    icon: '🔐',
    title: 'Meister-Knacker',
    description: 'Knacke mindestens einen gepanzerten ImmoMaus-Tresor am Zahlenschloss.',
    rewardGlitzer: 25,
    check: (s) => s.crackedVaults.length >= 1
  },
  {
    id: 'tr_vinschgau_arrival',
    icon: '🥾',
    title: 'Ost-West-Auswanderer',
    description: 'Schlage dich zu Fuß von Sexten bis in die Palabirnen-Wiese von Glurns durch.',
    rewardGlitzer: 20,
    check: (s) => s.unlockedRegions.includes('vinschgau')
  },
  {
    id: 'tr_watten_king',
    icon: '🃏',
    title: 'Watten-König vom Eisacktal',
    description: 'Gewinne alle 3 Stiche der nächtlichen Südtiroler Watten-Runde durch Stoneys Deuten.',
    rewardGlitzer: 24,
    check: (s) => s.completedSideQuests.includes('sq_watten_eisacktal')
  },
  {
    id: 'tr_krampus_scare',
    icon: '👹',
    title: 'Tuifl-Schreck',
    description: 'Erschrecke Kläff Bezos oder Hofwachen mit der geschnitzten Pustertaler Krampus-Maske.',
    rewardGlitzer: 22,
    check: (s) => s.krampusScares >= 1
  },
  {
    id: 'tr_waaler_honor',
    icon: '🔨',
    title: 'Waaler-Ehre von Glurns',
    description: 'Befreie den Vinschger Waal von Ästen, damit die Waalschelle wieder für die Palabirnen klackt.',
    rewardGlitzer: 24,
    check: (s) => s.completedSideQuests.includes('sq_waalschelle_vinschgau')
  },
  {
    id: 'tr_no_timeslot',
    icon: '🎟️',
    title: 'Ohne Timeslot durch!',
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
    title: 'Antholz-Biathlon-Gold 2026',
    description: 'Triff alle 5 Biathlon-Scheiben im Pustertal ohne Strafrunde.',
    rewardGlitzer: 26,
    check: (s) => s.completedSideQuests.includes('sq_biathlon_antholz')
  },
  {
    id: 'tr_wolf_diplomat',
    icon: '🐺',
    title: 'Formular-47B-Befreier',
    description: 'Erlöse den Südtiroler Wolf vom überdrehten EU-Laserzaun.',
    rewardGlitzer: 22,
    check: (s) => s.completedSideQuests.includes('sq_wolf_meran')
  },
  {
    id: 'tr_rosi_baywatch',
    icon: '🛟',
    title: 'Looking for Moos',
    description: 'Meistere das Zeitlupen- & Ruhepuls-Training bei Ex-Sängerin & Rettungsschwimmermaus Rosi Haselhoff.',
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
    role: 'Der Igel (Jahr 2) · Ex-Einzelgänger',
    region: 'Sexten → Glurns',
    bio: 'Überlebte den ersten Winter allein, verlor sein Nest an ein ImmoMaus-Glamping-Deck – und lernt widerwillig, dass man gegen ein ganzes Immobilien-Kartell nicht allein bestehen kann.'
  },
  {
    who: 'Stoney',
    role: 'Steinmarder · Ex-Saboteur & Kabel-Sommelier',
    region: 'Alt-Graun → Überall mit warmen Motoren',
    bio: 'Nachkomme der Kirchturm-Marder von Alt-Graun (1950). Biss einen Winter lang für Elon Maus Konkurrenz-Kabel durch, lief über, als er den Glurns-Plan sah, und beweist, dass ein streng riechender Außenseiter der treueste Freund sein kann.'
  },
  {
    who: 'Elon Maus',
    role: 'CEO der ImmoMaus AG · 20-Gramm-Kontrollfreak',
    region: 'Sexten → Meran → Glurns',
    bio: 'Baut aus panischer Angst vor Eulen, Füchsen und Mardern ein Imperium aus Zäunen, §-56-Glamping und Stahlpanzerung (Cyber-Mäher MK-VI) – das exakte Gegenbild zur gelassenen 20-Gramm-Haselmaus Rosi Haselhoff.'
  },
  {
    who: 'Igel Pop',
    role: 'Alter Freund aus Jahr 1 · Hüter von Glurns',
    region: 'Glurns · Palabirnen-Wiese',
    bio: 'Schenkte dem Igel im ersten Herbst das Blatt fürs Winter-Nest („Bis zur Apfelblüte!“). Schickte mit drei Kratzspuren auf einem Palabirnen-Blatt den Hilferuf aus der belagerten Vinschger Streuobstwiese.'
  },
  {
    who: 'Stefan Rabe',
    role: 'Glitzerkram-Hehler & reuiger Luft-Späher',
    region: 'Eisacktal & Vinschgau',
    bio: 'Kartierte anfangs Südtirols Sonnenhänge aus der Luft für Elon Maus – bis der ihn prellte. Seitdem rüstet er Igel & Stoney aus und kennt den Pfad zum versunkenen Kirchturm am Reschensee.'
  },
  {
    who: 'Chiara Pfauragni',
    role: '#HiddenGem-Influencerin (ImmoMaus-Sponsoring)',
    region: 'Seceda & Kalterer See',
    bio: 'Flutet ruhige Täler auf Elon Maus’ Rechnung mit #DolomitesVibes und 89-€-Holzbrett-Codes, um die Preise hochzutreiben – bis Stoney ihr Ringlicht kappt.'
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
    role: 'Hecken-Anwalt & Meraner Grau-Markt-Partner',
    region: 'Kalterer See & Meran',
    bio: 'Betreibt in Meran den legal-grauen Ausrüstungsstand gegen die ImmoMaus AG und schreddert Elon Maus’ §-56-Antrag per Paragraph 13 Heckenrecht.'
  },
  {
    who: 'Buddel Spencer',
    role: 'Chef von Südtirol-Tiefbau',
    region: 'Alle Täler',
    bio: 'Gräbt das unterirdische Schnellreisenetz von Sexten bis zum Reschensee – 12 Jahre vor dem Brenner Basistunnel und ganz ohne Maut.'
  },
  {
    who: 'Rosi Haselhoff',
    role: 'Ex-Sängerin, Rettungsschwimmermaus & Ruhepuls-Coach',
    region: 'Meran (früher Lido Kaltern)',
    bio: 'Erst stürmte sie mit „I’ve Been Looking for Moos“ die Charts, dann patrouillierte sie in roter Zeitlupe mit Mini-Rettungsboje am Lido. In Meran bringt sie Igel & Stoney wieder auf Kurs – und auf 14 Schläge pro Minute.'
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
    return { tier: 5, title: 'Mietfreier Vinschgau-Pate', subtitle: 'Ganz Südtirol flüstert eure Namen – Elon Maus hat eingepackt.' };
  }
  if (score >= 14) {
    return { tier: 4, title: 'Schrecken der ImmoMaus AG', subtitle: 'Auf jedem Makler-Schwarzen-Brett klebt euer Steckbrief.' };
  }
  if (score >= 8) {
    return { tier: 3, title: 'Kabel-Kartell des Westens', subtitle: 'Kläff Bezos bellt schon bei jedem entfernten Marder-Geruch.' };
  }
  if (score >= 3) {
    return { tier: 2, title: 'Sextner Kautions-Flüchtling', subtitle: 'Erster Coup geschafft – unterwegs Richtung Abwanderungs-Paradies.' };
  }
  return { tier: 1, title: 'Wohnungsloser Laub-Nomade', subtitle: 'Frisch aus Sexten verdrängt, aber Stoney hat schon einen Plan.' };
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
    caption: 'Abendrot über den Dolomiten – unter uns 450-€-Glamping, über uns echte Freiheit.',
    stoneyNote: 'Stoney: „Mach schnell, Bruder, ich halt mein bestes Zündkabel ins Bild!“'
  },
  {
    id: 'pc_pustertal',
    regionId: 'pustertal',
    title: 'Lindenwiese im Pustertal',
    x: 12580,
    y: 460,
    accentHex: '#9fda72',
    caption: 'Grüne Weiden, stolze Almkühe und ein verdächtig leiser Mähroboter im Hintergrund.',
    stoneyNote: 'Stoney: „Kim Kuhdashian hat sich direkt mit in den Fokus gedrängelt.“'
  },
  {
    id: 'pc_eisacktal',
    regionId: 'eisacktal',
    title: 'Kloster Säben & Keschtnhain',
    x: 11340,
    y: 360,
    accentHex: '#e6a15c',
    caption: 'Goldene Kastanienblätter, Buschenschank-Laternen und kein einziges freies Airbnb.',
    stoneyNote: 'Stoney: „Riecht sogar auf dem Foto nach heißen Maroni!“'
  },
  {
    id: 'pc_kaltern',
    regionId: 'kaltern',
    title: 'Abendglanz am Kalterer See',
    x: 8480,
    y: 1015,
    accentHex: '#67d0c4',
    caption: 'Schilfgürtel, Vernatsch-Pergolen und 50 Wochen lang menschenleere Privatstege.',
    stoneyNote: 'Stoney: „Vice-City-Vibes auf Südtirolerisch, Bruder!“'
  },
  {
    id: 'pc_meran',
    regionId: 'meran',
    title: 'Palmen am Tappeinerweg',
    x: 6120,
    y: 350,
    accentHex: '#ff96bd',
    caption: 'Mittelmeer-Palmen unterm Pulverturm – Quadratmeterpreis unbezahlbar, Aussicht gratis.',
    stoneyNote: 'Stoney: „Schick die Karte direkt an Elon Maus’ Maklerbüro!“'
  },
  {
    id: 'pc_vinschgau',
    regionId: 'vinschgau',
    title: 'Sonnenberg · Endlich mietfrei!',
    x: 2940,
    y: 340,
    accentHex: '#ffc864',
    caption: 'Feigenkakteen, rauschender Waal, warme Trockenmauern – unser neues Zuhause im Westen.',
    stoneyNote: 'Stoney: „Null Euro Miete, tausend Heuschrecken – bester Umzug meines Lebens.“'
  },
  {
    id: 'pc_reschensee',
    regionId: 'reschensee',
    title: 'Mondschein über Alt-Graun',
    x: 1120,
    y: 440,
    accentHex: '#7bc7e8',
    caption: 'Der versunkene Kirchturm im silbernen Mondlicht – stilles Denkmal im oberen Vinschgau.',
    stoneyNote: 'Stoney: „Selbst ich bleib da kurz ganz leise, Bruder.“'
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
