import * as art from './artManifest';
import { BEUTEZUG_SCENERY, FAR_SCENERY, NEAR_SCENERY } from './scenerySprites';
import type { PictureSheet } from './sheetTables';

/** A game cannot begin without these: the first garden, the hedgehog and all the small animals it may meet there. */
export const FIRST_SHEETS: readonly PictureSheet[] = [
  NEAR_SCENERY,
  art.HEDGEHOG_OPT_SHEET, art.HEDGEHOG_CURL_SHEET, art.HEDGEHOG_REACTION_SHEET, art.HEDGEHOG_FORAGE_SHEET,
  art.HEDGEHOG_CLIMB_SHEET, art.HEDGEHOG_WATER_SHEET, art.HEDGEHOG_SHEET,
  art.MARTEN_SHEET,
  art.EARTHWORM_SHEET, art.GROUND_BEETLE_SOFT_SHEET, art.WOODLOUSE_SHEET, art.GARDEN_SNAIL_SHEET, art.DORMOUSE_SHEET,
  art.MOTH_SHEET, art.WOOD_MOUSE_SHEET, art.GARDEN_SPIDER_SHEET, art.EARWIG_SHEET, art.CATERPILLAR_SHEET, art.LIZARD_SHEET,
  art.BAT_SHEET, art.COMMON_TOAD_SHEET, art.BOMBARDIER_SHEET, art.LADYBIRD_SHEET, art.BLACK_ANT_SHEET, art.DUNG_BEETLE_SHEET,
  art.BURYING_BEETLE_SHEET, art.MILLIPEDE_SHEET
];

/**
 * These may arrive while the game is already running, in the order in which they are needed: the landscape beyond the
 * first garden and its animals. Nobody meets them before the end of the second night, except for a few cats and birds
 * that mean no harm.
 */
export const LATE_SHEETS: readonly PictureSheet[] = [
  FAR_SCENERY,
  art.CAT_SHEET, art.BLACKBIRD_SHEET, art.SPARROW_SHEET, art.DOG_SHEET, art.ROBOT_MOWER_SHEET, art.HEN_SHEET, art.FOX_SHEET,
  art.OWL_SHEET, art.BADGER_SHEET,
  art.MOLE_SHEET, art.MARMOT_SHEET, art.BOAR_SHEET, art.RAVEN_SHEET, art.WOLF_SHEET, art.PEACOCK_SHEET
];

/**
 * Year-2 IGEL & STONEY immediate Sexten + core cast.
 * Skips 14 Year-1-only sheets (~2.2 MB of unused PNGs) while keeping 100% of Sexten & hero/partner sprites ready on frame 1.
 */
export const BEUTEZUG_FIRST_SHEETS: readonly PictureSheet[] = [
  BEUTEZUG_SCENERY,
  art.HEDGEHOG_OPT_SHEET, art.HEDGEHOG_CURL_SHEET, art.HEDGEHOG_REACTION_SHEET, art.HEDGEHOG_FORAGE_SHEET,
  art.MARTEN_SHEET, art.DOG_SHEET, art.WOOD_MOUSE_SHEET,
  art.EARTHWORM_SHEET, art.GROUND_BEETLE_SOFT_SHEET,
  art.RAVEN_SHEET, art.MARMOT_SHEET, art.BAT_SHEET, art.SPARROW_SHEET, art.GARDEN_SNAIL_SHEET
];

/**
 * Year-2 valleys 2–7 cast (Pustertal -> Reschensee). Announced immediately on WebGL and streamed in background without blocking Sexten launch!
 */
export const BEUTEZUG_LATE_SHEETS: readonly PictureSheet[] = [
  art.ROBOT_MOWER_SHEET, art.FOX_SHEET, art.BADGER_SHEET, art.BOAR_SHEET, art.WOLF_SHEET,
  art.MOLE_SHEET, art.PEACOCK_SHEET, art.HEN_SHEET, art.DORMOUSE_SHEET, art.MOTH_SHEET,
  art.BLACKBIRD_SHEET, art.COMMON_TOAD_SHEET, art.LADYBIRD_SHEET, art.LIZARD_SHEET,
  art.HAFLINGER_SHEET, art.BRILLENSCHAF_SHEET
];
