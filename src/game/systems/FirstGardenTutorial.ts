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
        ? 'Schnell ins Gebüsch oder auf Einrollen tippen – Stacheln schützen dich.'
        : 'Schnell ins Gebüsch oder [C] zum Einrollen – Stacheln schützen dich.',
      urgent: true
    };
  }

  if (ctx.callActive) {
    return {
      stepIndex: currentStepIndex,
      totalSteps,
      completedMask: mask,
      title: 'Zweimal geschnauft!',
      instruction: ctx.touch
        ? 'Halte kurz die Nase, um durch die Hecke zu antworten.'
        : 'Drücke [E] zum Schnüffeln, um durch die Hecke zu antworten.',
      urgent: false
    };
  }

  const header = `Erster Garten · ${currentStepIndex + 1}/${totalSteps}`;

  switch (currentStepIndex) {
    case 0:
      return {
        stepIndex: 0,
        totalSteps,
        completedMask: mask,
        title: header,
        instruction: ctx.touch
          ? 'Links ziehen zum Laufen · Nase halten, um Beute zu erschnüffeln.'
          : 'Mit [WASD] laufen · [E] zum Schnüffeln – so findest du versteckte Beute.'
      };
    case 1:
      return {
        stepIndex: 1,
        totalSteps,
        completedMask: mask,
        title: header,
        instruction: ctx.touch
          ? 'Geh zum Wurm oder Erdloch und tippe auf Aktion – das gibt Energie & Winterspeck.'
          : 'Geh zum Wurm oder Erdloch und drücke [F] zum Fressen – für Energie & Winterspeck.'
      };
    case 2:
      return {
        stepIndex: 2,
        totalSteps,
        completedMask: mask,
        title: header,
        instruction: ctx.touch
          ? 'Über die niedrige Beetkante kletterst du mit Aktion – hinaus in die Wiese.'
          : 'Über die niedrige Beetkante kletterst du mit [F] – hinaus in die Streuobstwiese.'
      };
    case 3:
      return {
        stepIndex: 3,
        totalSteps,
        completedMask: mask,
        title: header,
        instruction: ctx.touch
          ? 'Im Gebüsch bist du getarnt · Bei Gefahr tippst du auf Einrollen.'
          : 'Im Gebüsch bist du getarnt · Vor dem Fuchs rollst du dich mit [C] ein.'
      };
    default:
      if (!(mask & TUTORIAL_FLAGS.HEDGE_PASSAGE) && ctx.playerX < 1090) {
        return {
          stepIndex: 4,
          totalSteps,
          completedMask: mask,
          title: header,
          instruction:
            'Folge der Hecke nach Osten – durch das 13-cm-Loch passt nur du, der Fuchs nicht.'
        };
      }
      return {
        stepIndex: 4,
        totalSteps,
        completedMask: mask,
        title: header,
        instruction: ctx.touch
          ? 'Schlaf vor Sonnenaufgang im Totholz-Versteck, um deinen Winterspeck zu sichern.'
          : 'Drücke [F] am Totholz-Versteck, um vor Sonnenaufgang sicher zu schlafen.'
      };
  }
}
