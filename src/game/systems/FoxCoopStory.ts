import type { PanelId } from '../story/scriptPanels';
import { panel } from '../story/Script';

/**
 * The fox at the chicken coop: the one night the hedgehog meets the fox. The raid itself is
 * the coop story event (MartenChickenCoopEvent with the fox as raider); these are the
 * hedgehog's own scenes around it (master script 3.7 to 3.11). The hedgehog first takes the fox
 * for Winter (WinterQuestion.ts); Kläff Bezos puts that right afterwards.
 */
export const FOX_COOP_SCENES = {
  arrival: '3.7',
  /** What the yard looks like while the hedgehog cannot see it: captions and sound words only. */
  raid: '3.8',
  aftermathWithEgg: '3.9',
  aftermath: '3.9-ohne-ei',
  /** Eating the broken egg. */
  egg: '3.11'
} as const satisfies Record<string, PanelId>;

/** Journal passage, added to the chapter of the night it happened (master script 3.14). */
export const foxCoopJournal = panel('3.14');

/** Chapter (journey stage) whose night leads past the coop: from the shed hollow to the hedgehog house. */
export const FOX_COOP_CHAPTER = 2;
