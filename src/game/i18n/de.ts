import type { TranslationDictionary } from './types';

export const de: TranslationDictionary = {
  title: 'Strawanzen – Reise in den Winterschlaf',
  subtitle: 'Von der Streuobstwiese bis zum Keschtnhain',
  menu: {
    continueGame: 'Fortsetzen (Nacht {night})',
    newGame: 'Neues Spiel',
    resetSave: 'Spielstand zurücksetzen',
    resetConfirm: 'Wirklich zurücksetzen? (Nochmals klicken)',
    resetDone: 'Spielstand wurde gelöscht.',
    controlsHint:
      'WASD / Pfeile: Laufen · E / Space: Schnüffeln · F: Interagieren / Klettern · C: Einrollen · N: Notizen',
    versionTag: ''
  },
  hud: {
    energy: 'Energie',
    weight: 'Gewicht',
    winterReady: 'Winterschlaf-bereit!',
    nightLabel: 'Nacht {night}',
    clockSuffix: 'Uhr',
    sunriseLabel: 'Bis Sonnenaufgang',
    remainingHours: 'noch {hours}h {mins}m',
    remainingMinutes: 'noch {mins}m',
    inCover: 'In Deckung',
    sniffing: 'Schnüffelt',
    exhausted: 'Erschöpft',
    curled: 'Eingerollt [C]',
    sluggish: 'Träge',
    swimming: 'Schwimmt',
    entangled: 'Verheddert [F]!',
    illuminated: 'Im Licht!',
    windBadge: '{weather} · {arrow}',
    notesBadge: 'Notizen',
    pauseBadge: 'Pause',
    tooltips: {
      energy: 'Energie ({value}/100): Sinkt bei Bewegung, Klettern & Schwimmen; steigt durch Futter & Schlaf.',
      weight: 'Winterspeck · {grams} g von {target} g. Ab {minimum} g schaffe ich es durch den Winter.',
      clock: '{phase} · Bis Sonnenaufgang (06:00): {remaining}',
      wind: '{weather} · Wind ({wind}): Beeinflusst Duftreichweite, Raschellautstärke & Beute.',
      notes: 'Natur-Notizen ({found}/{total}) öffnen [N]',
      pause: 'Pause & Steuerung öffnen [Esc]'
    }
  },
  phases: {
    dusk: 'Abenddämmerung',
    night: 'Nacht',
    dawn: 'Morgengrauen',
    sunriseWarning: 'Sonnenaufgang naht!',
    daybreak: 'Tagesanbruch'
  },
  goals: {
    stage1Start: 'Etappe 1 (→): Friss dich satt, bleib nah an der Deckung und finde den Totholzhaufen im Osten.',
    stage1ShelterFound: 'Totholzhaufen entdeckt! Schlaf hier [F] oder zieh weiter rechts in den Terrassengarten.',
    stage2Terrace: 'Etappe 2 (→): Meistere Trockenmauer & 13-cm-Igeltore bis zur Gartenhütten-Höhle.',
    stage2ShelterFound: 'Gartenhütten-Höhle entdeckt! Schlaf hier [F] oder schlüpf durchs Igeltor zum Teich.',
    stage3Suburb: 'Etappe 3 (→): Am Teich vorbei und über den Hof zum Igelhaus im Osten!',
    stage3ShelterFound: 'Igelhaus an der Benjeshecke erreicht! Schlaf hier [F] – morgen geht es über die Dorfstraße.',
    winterReadyHint: 'Über 600 g erreicht – genug Winterspeck! Sichere deinen Tagesschlafplatz weiter im Osten.'
  },
  zones: {
    area_a_nest: 'Geburtsnest',
    area_b_wild_garden: 'Streuobstwiese',
    area_c_hedge_corridor: 'Feldhecke',
    area_d_shelter: 'Totholz-Versteck',
    area_e_terrace_garden: 'Weinberg und Waal',
    area_f_terrace_shelter: 'Hütte am Weinberg',
    area_g_suburb_front: 'Teichsaum',
    area_h_suburb_yard: 'Hof und Obstanger',
    village_road: 'Dorfstraße',
    woodland: 'Waldrand',
    winter_garden: 'Keschtnhain',
    area_i_suburb_shelter: 'Benjeshecke & Igelhaus',
    journey_field_margin: 'Feldrain',
    journey_linden_meadow: 'Lindenwiese',
    journey_wet_meadow: 'Im Moos',
    journey_vegetable_field: 'Gemüseacker',
    journey_dry_slope: 'Sonnenhang',
    journey_waal_path: 'Waalweg',
    journey_tappeiner_path: 'Tappeinerweg',
    journey_kaltern_lake: 'Kalterer See',
    journey_alm_meadow: 'Almwiese',
    journey_saeben_path: 'Am Kreuzweg',
    journey_apple_rows: 'Apfelanlage',
    journey_gravel_bed: 'Die Gries',
    journey_farm_orchard: 'Obstgarten am Hof',
    journey_village_edge: 'Dorfrand',
    journey_larch_hollow: 'Lärchenhohlweg',
    journey_windthrow: 'Windwurf',
    journey_cow_pasture: 'Kuhweide',
    journey_vineyard_terrace: 'Weinleite',
    journey_chestnut_path: 'Keschtnweg'
  },
  food: {
    earthworm: 'Regenwurm',
    ground_beetle: 'Laufkäfer',
    beetle_larva: 'Käferlarve',
    woodlouse: 'Kellerassel',
    garden_snail: 'Gartenschnecke',
    brokenChickenEgg: 'Zerbrochenes Hühnerei',
    eatPrompt: '[F] {name} fressen',
    investigatePrompt: '[F] {place} durchsuchen',
    collectedToast: '{name} gefressen (+{energy} Energie, +{grams} g)',
    snailSluggishToast: 'Gartenschnecke (+{grams} g). Schleimig! Nur Notnahrung, mir wird kurz ganz träge.',
    fallenApplePrompt: '[F] Fallobst untersuchen',
    fallenAppleToast: 'Den Apfel mag ich gar nicht. Aber darunter krabbeln Laufkäfer und Würmer, die mag ich sehr.',
    milkBowlPrompt: '[F] Milchschale probieren',
    milkBowlToast: 'Laktoseintolerant (-18 Energie). Danke für die liebevoll hingestellte Schale Durchfall, Nachbar.',
    waterBowlPrompt: '[F] Aus der Wasserschale trinken',
    waterBowlToast: 'Frisches Wasser (+{energy} Energie). Die flache Schale riecht nach kleinen Händen – derselbe gute Nachbar wie an den Igeltoren.',
    puddlePrompt: '[F] Aus der Pfütze trinken',
    puddleDrinkToast: 'Regenwasser aus der Pfütze (+{energy} Energie). Nach dem Regen finde ich überall kleine Trinkstellen.',
    puddleAlreadyDrunkToast: 'Hier habe ich schon getrunken – mein Durst ist gelöscht.',
    poisonPreyPrompt: '[F] Benommene Schnecke am blauen Beet',
    poisonPreyToast: 'Mir ist übel (-20 Energie). Die Schnecke hatte vom blauen Schneckenkorn gefressen. Das Gift steckt jetzt in mir.',
    poisonSniffWarn: 'Igitt, das blaue Beet stinkt stechend nach Chemie. Die Schnecken hier sind vergiftet.'
  },
  barriers: {
    climbPrompt: '[F] Klettern ({label}, {height} cm)',
    inspectPrompt: '[F] {label} prüfen',
    climbSuccessToast: '{label} erklettert! (-{cost} Energie)',
    climbFailToast: '{hint}',
    passageToast: 'Durch die frisch gesägte 13-cm-Lücke geschlüpft. Hier passe ich durch, Fuchs und Hund aber nicht.',
    windowWellToast: 'Ein tiefer Schacht! Zum Glück liegt ein feines Gitter darüber, sonst käme ich nie wieder heraus.',
    roadCurbPrompt: '[F] Abgesenkte Einfahrt zur Dorfstraße prüfen',
    roadCurbToast: 'Hier ist der Bordstein flach. Auf der grünen Mittelinsel kann ich kurz verschnaufen.',
    waterRampToast: 'Geschafft! Die raue Holzrampe riecht nach demselben frischen Fichtenholz wie die Zaunlücken. Jemand hat hier an mich gedacht.',
    waterSmoothEdgeToast: 'Zu glatt, meine Pfoten rutschen ab. Am östlichen Rand gibt es eine raue Holzrampe.'
  },
  shelters: {
    shelter_birth_nest: 'Geburtsnest in der Hecke',
    shelter_birth_nest_desc: 'Mein vertrautes Geburtsnest unter der dichten Hecke. Trocken und geschützt, aber ich bin bereit für neue Reviere.',
    shelter_deadwood_pile: 'Totholz- & Reisighaufen',
    shelter_deadwood_pile_desc: 'Ein trockener, dunkler Haufen aus Ästen, Totholz und Laub – ein geeigneter Tagesschlafplatz fernab vom Fuchs.',
    shelter_shed_hollow: 'Hohlraum unter der Gartenhütte',
    shelter_shed_hollow_desc: 'Stockdunkel, knochentrocken und eng unter den Holzbalken – ein erstklassiges Tagesversteck hinter der Mauer.',
    shelter_roots: 'Wurzelhöhle',
    shelter_roots_desc: 'Unter den alten Wurzeln ist es ruhig und trocken. Morgen geht es hinauf, durch den Lärchenhohlweg auf die Alm.',
    shelter_windthrow: 'Wurzelteller im Windwurf',
    shelter_windthrow_desc: 'Unter dem umgekippten Wurzelteller ist es trocken und still. Morgen geht es nur noch bergab. Endlich eine Richtung, die mir liegt.',
    shelter_tappeiner_wall: 'Trockenmauer am Tappeinerweg',
    shelter_tappeiner_wall_desc: 'In der alten Trockenmauer halten die Steine die Wärme des Tages. Morgen ist das Ziel nah: über Klausen hinauf zum Laubhaufen am Ende des Tals.',
    shelter_hedgehog_house: 'Igelhaus an der Benjeshecke',
    shelter_hedgehog_house_desc: 'Hier riecht es nach frisch gesägtem Fichtenholz und trockener Streu – dieselben helfenden Hände wie an den Zaunlücken. Ein sicheres Igelhaus an der Benjeshecke.',
    topShelterBonus: 'Top-Versteck: Am nächsten Abend starte ich mit voller Energie (100/100)!',
    inspectPrompt: '[F] {name} nutzen',
    unsuitableInspectPrompt: '[F] Schlafplatz prüfen ({label})',
    dialogTitle: 'Geeigneter Tagesschlafplatz',
    sleepAction: '[F / Enter] Bis zum Abend schlafen (Etappe beenden)',
    cancelAction: '[Esc] Weiter erkunden',
    birthNestHint: 'Tipp: Hinter der Feldhecke im Osten wartet der Totholzhaufen als nächster Tagesschlafplatz.'
  },
  events: {
    sunriseWarningToast: 'Der Himmel wird schon hell! Ich brauche rasch einen sicheren Tagesschlafplatz.',
    foxAlertToast: 'Der Fuchs hat mich gewittert! Schnell in Deckung, durch die Zaunlücke oder einrollen [C]!',
    foxDeterredToast: 'Die Stachelkugel wirkt! Der Fuchs schnuppert kurz und zieht ab.',
    foxUnreachableToast: 'In der dichten Hecke und hinter der 13-cm-Lücke kommt der Fuchs nicht an mich heran.',
    foxCatchTitle: 'Zu nah am Fuchs!',
    foxCatchBody:
      'Im letzten Moment reiße ich mich los und husche zurück ins letzte Versteck (-{penalty} Energie, -{weightPenalty} g). Tipp: Mit [C] schützt die Stachelkugel!',
    foxCatchContinue: '[Enter / Leertaste] Weiter',
    mowerHitTitle: 'Vorsicht, Mähroboter!',
    mowerHitBody:
      'Vierzig Millionen Jahre Evolution: zur Kugel rollen. Zweitausend Euro Gartentechnik: fährt trotzdem drüber. Knapp entkommen, zurück ins letzte Versteck (-{penalty} Energie, -{weightPenalty} g).',
    dogCatchTitle: 'Vom Hofhund vertrieben!',
    dogCatchBody:
      'Der Hofhund hat mich aufgespürt und verjagt! Ich flüchte zurück ins letzte Versteck (-{penalty} Energie, -{weightPenalty} g). Lieber leise im Schatten bleiben!',
    hazardContinue: '[Enter / Leertaste] Weiter',
    motionLightToast: 'Flutlicht. Jetzt sieht mich jeder im ganzen Tal. Zurück ins Dunkle an der Hecke.',
    gravelDesertToast: 'Kein Wurm, kein Käfer, nur Geröll. Ein Garten für Leute, die lieber einen Parkplatz hätten.',
    netEntangledToast: 'Meine Stacheln hängen im Netz fest! [F] mehrmals drücken zum Freirütteln.',
    netEscapedToast: 'Frei (-6 Energie)! Netze so dicht am Boden sind gefährlich für mich.',
    raisedNetToast: 'Dieses Netz hängt hoch genug. Ich schlüpfe einfach darunter durch.',
    dogWokeToast: 'Wuff! Ich war zu laut, der Hund ist wach. Schnell in Deckung!',
    dogSniffsCurledToast: 'Der Hund steht über mir und schnüffelt. Still eingerollt bleiben – jetzt bloß nicht öffnen!',
    dogPawedCurledToast: 'Der Hund rollt mich mit der Pfote herum (-{penalty} Energie). Stacheln aufstellen, aushalten!',
    dogPrickedNoseToast: 'Autsch! Der Hund sticht sich die Nase an meinen Stacheln und zieht jaulend ab.',
    dogLostInterestToast: 'Der Hund verliert das Interesse und trottet zur Hütte zurück.',
    daybreakTitle: 'Die Sonne geht auf!',
    daybreakBody:
      'Im hellen Tageslicht fehlt mir der Schutz. Erschöpft ziehe ich mich ins letzte sichere Versteck zurück (-{penalty} Energie) und warte auf die nächste Dämmerung.',
    daybreakContinue: '[Enter / Leertaste] Nächsten Abend beginnen',
    nightCompleteTitle: 'Nacht {night} sicher verschlafen!',
    nightCompleteStats: 'Beute: {food} (+{gramsGained} g)  ·  Gewicht: {weight} / {target} g  ·  Energie: {energy}/100',
    nightCompleteTip: '{tip}',
    nightCompleteNext: '[Enter / Leertaste] Nacht {nextNight} beginnen (20:00 Uhr)',
    newNoteUnlocked: 'Neue Natur-Notiz: {title} ([N])',
    sniffNoneFound: 'In meiner Nähe riecht es nach nichts Essbarem.',
    sniffFoundCount: '{count} Duftspur(en) in der Nase! Der Wind hilft mir weiter.',
    sniffWindHint: 'Der Wind trägt die Düfte heute in Richtung {dir}.',
    weightMilestone400: '400 g! Ich spüre schon den ersten Winterspeck.',
    weightMilestone500: '500 g! Nur noch 100 g bis zum sicheren Wintergewicht.',
    weightMilestone600: '600 g! Genug Vorrat – ich bin bereit für den Winterschlaf!'
  },
  pause: {
    title: 'Pause',
    currentGoalLabel: 'Aktuelles Ziel: {goal}',
    resume: 'Weiterspielen',
    notes: 'Natur-Notizen ({found}/{total})',
    controls: 'Steuerung',
    resetSave: 'Spielstand zurücksetzen',
    resetConfirm: 'Wirklich alles zurücksetzen?',
    mainMenu: 'Zum Startmenü',
    controlsTitle: 'Steuerung',
    controlsBody:
      'WASD / Pfeiltasten – In 8 Richtungen laufen & schwimmen\nE / Leertaste – Schnüffeln (spürt Beute, Gift & Verstecke auf)\nF – Fressen, Wühlen, Klettern, Netz lösen & Schlafplatz prüfen\nC – Zur Stachelkugel einrollen (hilft gegen Fuchs, beim Hund nur bedingt, nicht gegen Mäher!)\nN – Natur-Notizen öffnen   ·   Esc / P – Pause   ·   F3 – Debug',
    back: 'Zurück'
  },
  notes: {
    title: 'Natur-Notizen',
    subtitle: 'Wissen aus dem echten Igelleben – durch Erleben entdeckt',
    locked: 'Noch nicht entdeckt – erkunde Gärten, Mauern und Verstecke weiter.',
    closeHint: '[N / Esc] Schließen',
    entries: {
      note_birth_nest: {
        title: 'Aufbruch aus dem Geburtsnest',
        body: 'Junge Igel müssen vor dem Winterschlaf Reserven aufbauen. 600 g sind unser Spielziel. In der Natur garantiert kein bestimmtes Gewicht das Überleben.'
      },
      note_foraging: {
        title: 'Echte Insektenfresser',
        body: 'Laufkäfer, Regenwürmer, Käferlarven und Asseln liefern Energie und wertvollen Winterspeck.'
      },
      note_wind_scent: {
        title: 'Nase im Wind',
        body: 'Igel sehen schlecht, riechen aber hervorragend. Rückenwind trägt Beutedüfte weit – warnt aber auch Räuber!'
      },
      note_apple_myth: {
        title: 'Der Apfel-Mythos',
        body: 'Igel spießen keine Äpfel auf! Fallobst ist dennoch wertvoll, weil es jede Menge Laufkäfer und Würmer anlockt.'
      },
      note_snail_fallback: {
        title: 'Schnecken als Notnahrung',
        body: 'Schnecken sind leicht zu fangen, aber nährstoffarm und oft Lungenwurm-Träger – Käfer und Würmer sind besser.'
      },
      note_climb_limits: {
        title: 'Klettergrenze: 15 cm & Grip',
        body: 'Raue Stufen bis ~15 cm können Jungigel erklettern; glatte Betonmauern bieten keinen Halt – Zwischenstufen helfen!'
      },
      note_hedge_corridor: {
        title: '13 × 13 cm Igeldurchgänge',
        body: 'Schon eine 13×13-cm-Öffnung im Zaun vernetzt Gärten – für Fuchs, Dachs und Hofhund bleibt sie zu eng.'
      },
      note_window_well: {
        title: 'Falle Lichtschacht',
        body: 'Glatte, tiefe Lichtschächte werden ohne feinmaschiges Gitter oder Ausstiegsbrett zur tödlichen Falle.'
      },
      note_fox_danger: {
        title: 'Fuchs & Stachelkugel',
        body: 'Füchse springen über niedrige Mauern, scheitern aber an 13-cm-Lücken, Totholz-Höhlen und oft an der Stachelkugel.'
      },
      note_day_shelter: {
        title: 'Geeignete Tagesschlafplätze',
        body: 'Tagsüber brauchen Igel trockene, dunkle, ruhige Verstecke wie Totholz, Gartenhütten-Hohlräume oder Igelhäuser.'
      },
      note_gravel_desert: {
        title: 'Ökowüste Schottergarten',
        body: 'In kahlen Schotterbeeten fehlt Bodenleben, Deckung und Nahrung – und lautes Kiesknirschen verrät Igel an Räuber.'
      },
      note_light_pollution: {
        title: 'Lichtverschmutzung',
        body: 'Grelle Bewegungsmelder und Gartenstrahler schrecken nachtaktive Igel und Insekten ab. Dunkle Hecken retten!'
      },
      note_garden_net: {
        title: 'Tief hängende Gartennetze',
        body: 'In bodennahen Netzen verheddern sich Igel mit ihren Stacheln. Netze sollten immer mind. 20 cm hoch hängen!'
      },
      note_robot_mower: {
        title: 'Mähroboter bei Nacht',
        body: 'Igel rollen sich bei Gefahr ein statt zu fliehen – deshalb sind nachts fahrende Mähroboter lebensgefährlich!'
      },
      note_water_ramp: {
        title: 'Der Weg aus dem Wasser',
        body: 'Igel können schwimmen. An hohen, glatten Wänden finden ihre Pfoten keinen Halt. Ein flaches Ufer oder eine raue Holzrampe hilft ihnen an Land.'
      },
      note_milk_and_poison: {
        title: 'Keine Milch, kein Gift!',
        body: 'Kuhmilch macht Igel krank und Schneckenkorn vergiftet ihre Beute. Eine flache Wasserschale ist die beste Hilfe!'
      },
      note_marten_egg: {
        title: 'Gelegenheitsfund: Zerbrochenes Ei',
        body: 'Füchse und Steinmarder nutzen unverschlossene Hühnerställe. Verlieren sie bei der Flucht vor einem Hund ein Ei, profitieren Igel opportunistisch davon.'
      },
      note_fox_coop: {
        title: 'Der Fuchs am Hühnerstall',
        body: 'Der Rotfuchs frisst fast alles: Mäuse, Regenwürmer, Käfer, Fallobst und auch Eier und Hühner aus offenen Ställen. Er jagt vor allem in der Dämmerung und nachts. Wer die Hühnerklappe abends schließt, schützt seine Hühner.'
      },
      note_young_dispersal: {
        title: 'Allein in den ersten Herbst',
        body: 'Junge Igel bleiben nur etwa sechs Wochen bei der Mutter. Dann zieht jedes Geschwister allein los und muss sich bis zum Winter selbst Speck anfressen.'
      },
      note_grass_snake: {
        title: 'Ringelnatter am Teich',
        body: 'Zwei helle Halbmonde hinter dem Kopf verraten oft die Ringelnatter. Sie schwimmt mit seitlichen Körperwellen und kann bei Gefahr im Wasser verschwinden.'
      },
      note_slow_worm: {
        title: 'Die Blindschleiche',
        body: 'Unter dem Laub glänzt ein bronzefarbener Rücken. Die Blindschleiche ist eine Echse ohne Beine. Am Kompost findet sie feuchte Verstecke und reichlich Nahrung.'
      },
      note_solitary: {
        title: 'Einzelgänger mit großem Revier',
        body: 'Igel leben allein und laufen pro Nacht oft ein bis zwei Kilometer. Begegnen sie sich, schnaufen und schnuppern sie, dann geht jeder seiner Wege. Darum brauchen sie viele verbundene Gärten.'
      },
      note_badger: {
        title: 'Der Dachs',
        body: 'Der Dachs hat so kräftige Krallen, dass er eine Stachelkugel aufreißen kann. Einrollen hilft gegen ihn nicht. Er frisst dieselben Würmer und Käfer wie der Igel. Wo viele Dachse leben, gibt es weniger Igel.'
      },
      note_owl: {
        title: 'Gefahr von oben',
        body: 'Uhus jagen lautlos aus der Luft und erbeuten manchmal auch Igel. Gegen sie hilft nur Deckung von oben: Hecken, Äste und dichtes Gebüsch.'
      },
      note_road: {
        title: 'Die Straße',
        body: 'Autos sind eine der häufigsten Todesursachen für Igel. Bei Gefahr rollen sie sich ein, doch gegen Autos hilft das nicht. Durchlässe unter Straßen und langsames Fahren in der Nacht retten Leben.'
      },
      note_decomposers: {
        title: 'Der Garten räumt selbst auf',
        body: 'Mistkäfer, Totengräber, Asseln, Würmer und Fliegen zerlegen Kot, Aas und Fallobst. Daraus wird fruchtbare Erde. Ohne diese Zersetzer gäbe es auch kein Futter für Igel.'
      },
      note_seed_cache: {
        title: 'Vergessliche Gärtner',
        body: 'Waldmäuse, Eichhörnchen und Eichelhäher verstecken Eicheln und Nüsse als Wintervorrat. Was sie vergessen, keimt im Frühling. So wachsen neue Eichen und Haselsträucher.'
      },
      note_small_defenders: {
        title: 'Wehrhafte Winzlinge',
        body: 'Jede Art wehrt sich anders: Bombardierkäfer verpuffen heißes Sekret, Marienkäfer bluten bitter aus den Beinen, Schnurfüßer rollen sich zur Spirale, manche Asseln zur Kugel. Das gilt immer nur für die jeweilige Art.'
      },
      note_hibernation: {
        title: 'Winterschlaf',
        body: 'Im Winterschlaf sinkt die Körpertemperatur von etwa 36 auf 5 °C und das Herz schlägt nur noch wenige Male pro Minute. Ein trockenes, dick gepolstertes Laubnest spart Fett. Jedes Aufwecken kostet viel Energie.'
      },
      note_endangered: {
        title: 'Igel werden seltener',
        body: 'Seit 2024 gilt der Braunbrustigel weltweit als potenziell gefährdet. Gründe sind Straßen, aufgeräumte Gärten, Gift und weniger Insekten. Laubecken, Zaunlücken und Wasserschalen helfen sofort.'
      }
    }
  },
  debug: {
    title: 'DEBUG [F3]',
    speedBtn: '[1] Zeit: {scale}x',
    resetNightBtn: '[2] Nacht neu',
    foodMarkersBtn: '[3] Futter: {state}',
    collidersBtn: '[4] Kollision: {state}',
    on: 'AN',
    off: 'AUS'
  }
};
