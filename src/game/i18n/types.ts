import type { FoodType, NoteId, ShelterId, ZoneId } from '../config/gameConfig';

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
    weight: string;
    winterReady: string;
    nightLabel: string;
    clockSuffix: string;
    sunriseLabel: string;
    remainingHours: string;
    remainingMinutes: string;
    inCover: string;
    sniffing: string;
    exhausted: string;
    curled: string;
    sluggish: string;
    swimming: string;
    entangled: string;
    illuminated: string;
    windBadge: string;
    notesBadge: string;
    pauseBadge: string;
    tooltips: {
      energy: string;
      weight: string;
      clock: string;
      wind: string;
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
    stage1Start: string;
    stage1ShelterFound: string;
    stage2Terrace: string;
    stage2ShelterFound: string;
    stage3Suburb: string;
    stage3ShelterFound: string;
    winterReadyHint: string;
  };
  zones: Record<ZoneId, string>;
  food: Record<FoodType, string> & {
    eatPrompt: string;
    investigatePrompt: string;
    collectedToast: string;
    snailSluggishToast: string;
    fallenApplePrompt: string;
    fallenAppleToast: string;
    milkBowlPrompt: string;
    milkBowlToast: string;
    waterBowlPrompt: string;
    waterBowlToast: string;
    puddlePrompt: string;
    puddleDrinkToast: string;
    puddleAlreadyDrunkToast: string;
    poisonPreyPrompt: string;
    poisonPreyToast: string;
    poisonSniffWarn: string;
  };
  barriers: {
    climbPrompt: string;
    inspectPrompt: string;
    climbSuccessToast: string;
    climbFailToast: string;
    passageToast: string;
    windowWellToast: string;
    roadCurbPrompt: string;
    roadCurbToast: string;
    waterRampToast: string;
    waterSmoothEdgeToast: string;
  };
  shelters: Record<ShelterId, string> & {
    shelter_birth_nest_desc: string;
    shelter_deadwood_pile_desc: string;
    shelter_shed_hollow_desc: string;
    shelter_hedgehog_house_desc: string;
    shelter_roots_desc: string;
    shelter_windthrow_desc: string;
    shelter_tappeiner_wall_desc: string;
    topShelterBonus: string;
    inspectPrompt: string;
    unsuitableInspectPrompt: string;
    dialogTitle: string;
    sleepAction: string;
    cancelAction: string;
    birthNestHint: string;
  };
  events: {
    sunriseWarningToast: string;
    foxAlertToast: string;
    foxDeterredToast: string;
    foxUnreachableToast: string;
    foxCatchTitle: string;
    foxCatchBody: string;
    foxCatchContinue: string;
    mowerHitTitle: string;
    mowerHitBody: string;
    dogCatchTitle: string;
    dogCatchBody: string;
    hazardContinue: string;
    motionLightToast: string;
    gravelDesertToast: string;
    netEntangledToast: string;
    netEscapedToast: string;
    raisedNetToast: string;
    dogWokeToast: string;
    dogSniffsCurledToast: string;
    dogPawedCurledToast: string;
    dogPrickedNoseToast: string;
    dogLostInterestToast: string;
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
    sniffWindHint: string;
    weightMilestone400: string;
    weightMilestone500: string;
    weightMilestone600: string;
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
    entries: Record<NoteId, { title: string; body: string }>;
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
