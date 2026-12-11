export type LocaleCode = 'de';

export type TranslationParams = Record<string, string | number>;

export interface TranslationDictionary {
  title: string;
  subtitle: string;
  menu: {
    continueGame: string;
    newGame: string;
    resetSave: string;
    resetConfirm: string;
    resetDone: string;
    controlsHint: string;
    versionTag: string;
  };
  hud: {
    energy: string;
    fatReserves: string;
    nightLabel: string;
    clockSuffix: string;
    sunriseLabel: string;
    remainingHours: string;
    remainingMinutes: string;
    inCover: string;
    sniffing: string;
    exhausted: string;
    notesBadge: string;
    pauseBadge: string;
    tooltips: {
      energy: string;
      fatReserves: string;
      clock: string;
      notes: string;
      pause: string;
    };
  };
  phases: {
    dusk: string;
    night: string;
    dawn: string;
    sunriseWarning: string;
    daybreak: string;
  };
  goals: {
    firstNight: string;
    firstNightShelterFound: string;
    nextNights: string;
  };
  zones: {
    area_a_nest: string;
    area_b_wild_garden: string;
    area_c_hedge_corridor: string;
    area_d_shelter: string;
  };
  food: {
    earthworm: string;
    ground_beetle: string;
    eatPrompt: string;
    collectedToast: string;
  };
  shelters: {
    shelter_birth_nest: string;
    shelter_birth_nest_desc: string;
    shelter_deadwood_pile: string;
    shelter_deadwood_pile_desc: string;
    inspectPrompt: string;
    dialogTitle: string;
    sleepAction: string;
    cancelAction: string;
    birthNestHint: string;
  };
  events: {
    sunriseWarningToast: string;
    foxAlertToast: string;
    foxCatchTitle: string;
    foxCatchBody: string;
    foxCatchContinue: string;
    daybreakTitle: string;
    daybreakBody: string;
    daybreakContinue: string;
    nightCompleteTitle: string;
    nightCompleteStats: string;
    nightCompleteTip: string;
    nightCompleteNext: string;
    newNoteUnlocked: string;
    sniffNoneFound: string;
    sniffFoundCount: string;
  };
  pause: {
    title: string;
    currentGoalLabel: string;
    resume: string;
    notes: string;
    controls: string;
    resetSave: string;
    resetConfirm: string;
    mainMenu: string;
    controlsTitle: string;
    controlsBody: string;
    back: string;
  };
  notes: {
    title: string;
    subtitle: string;
    locked: string;
    closeHint: string;
    entries: {
      note_birth_nest: { title: string; body: string };
      note_foraging: { title: string; body: string };
      note_hedge_corridor: { title: string; body: string };
      note_fox_danger: { title: string; body: string };
      note_day_shelter: { title: string; body: string };
    };
  };
  debug: {
    title: string;
    speedBtn: string;
    resetNightBtn: string;
    foodMarkersBtn: string;
    collidersBtn: string;
    on: string;
    off: string;
  };
}
