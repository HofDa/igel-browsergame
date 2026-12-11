import type { GroundPredatorSnapshot } from '../systems/GroundPredatorController';
import { FOX_SPECIES, selectGroundPredatorFrame, type PredatorFrame } from './groundPredatorAnimation';

export type FoxFrame = PredatorFrame;

/** Fox frame selection (see `selectGroundPredatorFrame`). */
export function selectFoxFrame(view: GroundPredatorSnapshot, attackSeconds: number, hop = false): FoxFrame {
  return selectGroundPredatorFrame(view, FOX_SPECIES, attackSeconds, hop);
}
