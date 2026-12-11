import type { TranslationDictionary } from './types';

export const de: TranslationDictionary = {
  title: 'IGEL – Mein erstes Jahr',
  subtitle: 'Ein nächtliches Abenteuer durch den wilden Garten',
  menu: {
    continueGame: 'Fortsetzen (Nacht {night})',
    newGame: 'Neues Spiel',
    resetSave: 'Spielstand zurücksetzen',
    resetConfirm: 'Wirklich zurücksetzen? (Nochmals klicken)',
    resetDone: 'Spielstand wurde gelöscht.',
    controlsHint: 'WASD / Pfeile: Bewegen · E / Leertaste: Schnüffeln · F: Interagieren · Esc: Pause · F3: Debug',
    versionTag: 'Prototyp v0.1'
  },
  hud: {
    energy: 'Energie',
    fatReserves: 'Fettreserven',
    nightLabel: 'Nacht {night}',
    clockSuffix: 'Uhr',
    sunriseLabel: 'Bis Sonnenaufgang',
    remainingHours: 'noch {hours}h {mins}m',
    remainingMinutes: 'noch {mins}m',
    inCover: 'In Deckung',
    sniffing: 'Schnüffelt',
    exhausted: 'Erschöpft',
    notesBadge: 'Notizen',
    pauseBadge: 'Pause',
    tooltips: {
      energy: 'Energie ({value}/100): Sinkt bei Bewegung, steigt durch Nahrung.',
      fatReserves: 'Fettreserven ({value}/100): Bleiben über Nächte für den Winter erhalten.',
      clock: '{phase} · Bis Sonnenaufgang (06:00): {remaining}',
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
    firstNight: 'Finde Nahrung und erreiche vor Sonnenaufgang einen sicheren Unterschlupf.',
    firstNightShelterFound: 'Unterschlupf erreicht! Drücke [F] zum Schlafen oder sammle noch Nahrung.',
    nextNights: 'Baue weitere Fettreserven auf und kehre vor 06:00 Uhr in ein Versteck zurück.'
  },
  zones: {
    area_a_nest: 'Geburtsnest',
    area_b_wild_garden: 'Wilder Garten',
    area_c_hedge_corridor: 'Heckenkorridor',
    area_d_shelter: 'Totholz-Versteck'
  },
  food: {
    earthworm: 'Regenwurm',
    ground_beetle: 'Laufkäfer',
    eatPrompt: '[F] {name} fressen',
    collectedToast: '{name} gefressen (+{energy} Energie, +{fat} Fett)'
  },
  shelters: {
    shelter_birth_nest: 'Geburtsnest in der Hecke',
    shelter_birth_nest_desc: 'Dein geschütztes Geburtsnest unter der dichten Hecke. Hier kannst du jederzeit ruhen.',
    shelter_deadwood_pile: 'Totholz- & Laubhaufen',
    shelter_deadwood_pile_desc: 'Ein trockener, gut geschützter Haufen aus Ästen, Totholz und Laub – ideal für den Tagesschlaf!',
    inspectPrompt: '[F] {name} untersuchen',
    dialogTitle: 'Unterschlupf entdeckt',
    sleepAction: '[F / Enter] Bis zum Abend schlafen',
    cancelAction: '[Esc] Weiter erkunden',
    birthNestHint: 'Tipp: Hinter dem Heckenkorridor im Osten wartet ein neuer Unterschlupf.'
  },
  events: {
    sunriseWarningToast: 'Die Sonne geht bald auf! Suche rasch einen sicheren Unterschlupf.',
    foxAlertToast: 'Ein Fuchs hat dich gewittert! Suche Deckung in einem Busch oder weiche aus.',
    foxCatchTitle: 'Zu nah am Fuchs!',
    foxCatchBody:
      'Du rollst dich blitzschnell zu einer Stachelkugel ein und schlüpfst zurück zu deinem letzten sicheren Versteck. Die Flucht kostet Energie (-{penalty}).',
    foxCatchContinue: '[Enter / Leertaste] Weiter',
    daybreakTitle: 'Die Sonne geht auf!',
    daybreakBody:
      'Im hellen Tageslicht bist du ungeschützt. Erschöpft kehrst du zum letzten sicheren Ruheplatz zurück (-{penalty} Energie) und wartest auf die nächste Dämmerung.',
    daybreakContinue: '[Enter / Leertaste] Nächsten Abend beginnen',
    nightCompleteTitle: 'Nacht {night} sicher überstanden!',
    nightCompleteStats: 'Gesammelte Nahrung: {food}  ·  Fettreserven: {fat} / 100  ·  Energie ausgeruht: {energy} / 100',
    nightCompleteTip: '{tip}',
    nightCompleteNext: '[Enter / Leertaste] Nacht {nextNight} beginnen (20:00 Uhr)',
    newNoteUnlocked: 'Neue Natur-Notiz: {title} ([N])',
    sniffNoneFound: 'Kein Futter in unmittelbarer Nähe gewittert.',
    sniffFoundCount: '{count} Futterstelle(n) in der Nähe gewittert!'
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
      'WASD / Pfeiltasten – In 8 Richtungen laufen\nE / Leertaste – Schnüffeln (spürt Nahrung auf)\nF – Nahrung fressen & Unterschlupf nutzen\nN – Natur-Notizen öffnen (pausiert Zeit)\nEsc / P – Pause\nF3 / ^ – Debugmodus umschalten',
    back: 'Zurück'
  },
  notes: {
    title: 'Natur-Notizen',
    subtitle: 'Beobachtungen aus dem Leben eines jungen Igels',
    locked: 'Noch nicht entdeckt – erkunde den Garten weiter.',
    closeHint: '[N / Esc] Schließen',
    entries: {
      note_birth_nest: {
        title: 'Aufbruch aus dem Geburtsnest',
        body: 'Nach etwa sechs Wochen verlassen junge Igel ihr Geburtsnest und gehen nachts selbstständig auf Nahrungssuche.'
      },
      note_foraging: {
        title: 'Nächtliche Nahrungssuche',
        body: 'Igel orientieren sich stark mit ihrer feinen Nase. Laufkäfer und Regenwürmer liefern Energie und helfen, Fettreserven für den Winter anzulegen.'
      },
      note_hedge_corridor: {
        title: 'Durchlässe in Hecken & Zäunen',
        body: 'Durchgängige Gärten sind für Igel überlebenswichtig: Schon eine kleine Lücke von 10 × 10 cm verbindet Lebensräume.'
      },
      note_fox_danger: {
        title: 'Begegnung mit dem Fuchs',
        body: 'Füchse sind natürliche Gegenspieler. Dichte Büsche, Unterholz und enge Heckenlücken bieten jungen Igeln wertvolle Deckung.'
      },
      note_day_shelter: {
        title: 'Totholz- und Laubhaufen',
        body: 'Aufgeschichtetes Totholz und trockenes Laub bilden perfekte Tagesverstecke – und später geschützte Quartiere für den Winterschlaf.'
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
