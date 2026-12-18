import type { PanelId } from '../story/scriptPanels';

export const TUTORIAL_FLAGS = {
  SNIFF: 1,
  EAT: 2,
  ENTER_GARDEN: 4,
  COVER_OR_CURL: 8,
  HEDGE_PASSAGE: 16
} as const;

export const TUTORIAL_ALL_MASK =
  TUTORIAL_FLAGS.SNIFF |
  TUTORIAL_FLAGS.EAT |
  TUTORIAL_FLAGS.ENTER_GARDEN |
  TUTORIAL_FLAGS.COVER_OR_CURL |
  TUTORIAL_FLAGS.HEDGE_PASSAGE;

export interface TutorialGuide {
  stepIndex: number;
  totalSteps: number;
  completedMask: number;
  title: string;
  instruction: string;
  urgent?: boolean;
  /** Mama's lesson for this step (master script T.1 to T.6), played once as a memory. */
  memory?: PanelId;
}

export interface TutorialEvalContext {
  stage: number;
  mask: number;
  touch: boolean;
  playerX: number;
  callActive: boolean;
  foxAlert: boolean;
  foxDistance: number;
}

export interface TutorialProgressInputs {
  mask: number;
  sniffed: boolean;
  foundFirstFood: boolean;
  playerX: number;
  climbsCompleted: number;
  inCover: boolean;
  isCurled: boolean;
  foxDeterred: number;
}

/** Updates the Stage 0 tutorial bitmask monotonically based on actions the player has performed. */
export function advanceTutorialMask(input: TutorialProgressInputs): number {
  let next = input.mask & TUTORIAL_ALL_MASK;
  if (input.sniffed) next |= TUTORIAL_FLAGS.SNIFF;
  if (input.foundFirstFood) next |= TUTORIAL_FLAGS.EAT;
  if (input.playerX >= 375 || input.climbsCompleted > 0) next |= TUTORIAL_FLAGS.ENTER_GARDEN;
  if (
    input.isCurled ||
    input.foxDeterred > 0 ||
    (input.inCover && input.playerX >= 375) ||
    input.playerX >= 1075
  ) {
    next |= TUTORIAL_FLAGS.COVER_OR_CURL;
  }
  if (input.playerX >= 1090) next |= TUTORIAL_FLAGS.HEDGE_PASSAGE;
  return next;
}

/**
 * Evaluates the current diegetic tutorial guidance for the First Garden (Stage 0).
 * Returns null once the player has slept in their first shelter (stage >= 1).
 */
export function evaluateFirstGardenTutorial(ctx: TutorialEvalContext): TutorialGuide | null {
  if (ctx.stage > 0) return null;

  const mask = ctx.mask & TUTORIAL_ALL_MASK;
  const totalSteps = 5;

  const currentStepIndex = !(mask & TUTORIAL_FLAGS.SNIFF)
    ? 0
    : !(mask & TUTORIAL_FLAGS.EAT)
      ? 1
      : !(mask & TUTORIAL_FLAGS.ENTER_GARDEN)
        ? 2
        : !(mask & TUTORIAL_FLAGS.COVER_OR_CURL)
          ? 3
          : 4;

  // Immediate situational overrides inside the tutorial garden
  if (ctx.foxAlert && ctx.foxDistance < 280) {
    return {
      stepIndex: Math.max(currentStepIndex, 3),
      totalSteps,
      completedMask: mask,
      title: 'Fuchs in der Nähe!',
      instruction: ctx.touch
        ? 'Ins Gebüsch oder Einrollen tippen. Stacheln sind alles, was du hast.'
        : 'Ins Gebüsch oder [C] einrollen. Stacheln sind alles, was du hast.',
      urgent: true
    };
  }

  if (ctx.callActive) {
    return {
      stepIndex: currentStepIndex,
      totalSteps,
      completedMask: mask,
      title: 'Mama hat gesagt',
      instruction: ctx.touch ? 'Nase halten, um zu antworten.' : '[E] schnüffeln, um zu antworten.',
      urgent: false,
      memory: 'T.6'
    };
  }

  // Each step is one of Mama's lessons, remembered; the caption keeps the controls until it is done.
  const header = `Mama hat gesagt · ${currentStepIndex + 1}/${totalSteps}`;
  const step = (stepIndex: number, memory: PanelId, desktop: string, touch: string): TutorialGuide =>
    ({ stepIndex, totalSteps, completedMask: mask, title: header, instruction: ctx.touch ? touch : desktop, memory });

  switch (currentStepIndex) {
    case 0: return step(0, 'T.1', '[WASD] laufen · [E] schnüffeln', 'Links ziehen: laufen · Nase halten: schnüffeln');
    case 1: return step(1, 'T.2', 'Zum Wurm oder Erdloch · [F] fressen: Energie und Winterspeck', 'Zum Wurm oder Erdloch · Aktion: fressen, für Energie und Winterspeck');
    case 2: return step(2, 'T.3', '[F] an der niedrigen Beetkante: hinaus in die Streuobstwiese', 'Aktion an der niedrigen Beetkante: hinaus in die Streuobstwiese');
    case 3: return step(3, 'T.4', 'Im Gebüsch bist du getarnt · [C] einrollen', 'Im Gebüsch bist du getarnt · Einrollen tippen');
    default:
      if (!(mask & TUTORIAL_FLAGS.HEDGE_PASSAGE) && ctx.playerX < 1090) {
        return step(4, 'T.5a', 'Der Hecke nach Osten folgen, durch die Lücke', 'Der Hecke nach Osten folgen, durch die Lücke');
      }
      return step(4, 'T.5b', '[F] am Totholz: schlafen, bevor die Sonne aufgeht', 'Aktion am Totholz: schlafen, bevor die Sonne aufgeht');
  }
}
