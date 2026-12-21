import type { Direction8 } from '../config/gameConfig';
import { DIRECTION8_UNIT_VECTORS } from './MovementSystem';

/** Things the hedgehog can do something with. */
export type InteractionTargetKind =
  | 'hidden_food'
  | 'egg'
  | 'food'
  | 'hideout'
  | 'climb'
  | 'shelter'
  | 'barrier'
  | 'unsuitable_shelter'
  | 'puddle'
  | 'spot';

/** What the interaction button shows. */
export type InteractionAction =
  | 'eat'
  | 'dig'
  | 'climb'
  | 'nest'
  | 'gather'
  | 'insulate'
  | 'hibernate'
  | 'inspect'
  | 'drink'
  | 'swim_exit'
  | 'struggle'
  | 'talk'
  | 'read';

/**
 * Head start in px by kind of action: food beats everything else nearby, merely looking at things comes last.
 * Distance and facing decide between things of similar importance.
 */
const HANDICAP_PX: Readonly<Record<InteractionTargetKind, number>> = {
  hidden_food: 0,
  egg: 0,
  food: 0,
  hideout: 14,
  climb: 18,
  shelter: 22,
  barrier: 30,
  unsuitable_shelter: 32,
  puddle: 28,
  spot: 32
};
/** The chosen target stays chosen unless another one is better by this much, so the button does not flicker. */
const STICKY_PX = 10;

export interface InteractionTarget {
  kind: InteractionTargetKind;
  id: string;
  x: number;
  y: number;
}

/** Picks one target per frame; the prompt, the button, the marker and the action itself all use this choice. */
export class InteractionSelector {
  private readonly chosen: InteractionTarget = { kind: 'spot', id: '', x: 0, y: 0 };
  private hasChosen = false;
  private previousKind: InteractionTargetKind | null = null;
  private previousId = '';
  private bestScore = Infinity;
  private footX = 0;
  private footY = 0;
  private faceX = 0;
  private faceY = 0;

  public get target(): Readonly<InteractionTarget> | null {
    return this.hasChosen ? this.chosen : null;
  }

  /** Starts a new choice: follow with `consider` for everything in reach. */
  public begin(footX: number, footY: number, facing: Direction8): void {
    this.previousKind = this.hasChosen ? this.chosen.kind : null;
    this.previousId = this.chosen.id;
    this.hasChosen = false;
    this.bestScore = Infinity;
    this.footX = footX;
    this.footY = footY;
    [this.faceX, this.faceY] = DIRECTION8_UNIT_VECTORS[facing];
  }

  public consider(kind: InteractionTargetKind, id: string, x: number, y: number): void {
    const dx = x - this.footX;
    const dy = y - this.footY;
    // Ahead counts as 25 % nearer, behind as 25 % farther.
    const distance = Math.hypot(dx, dy);
    let score = distance - 0.25 * (dx * this.faceX + dy * this.faceY) + HANDICAP_PX[kind];
    if (kind === this.previousKind && id === this.previousId) score -= STICKY_PX;
    if (score >= this.bestScore) return;
    this.bestScore = score;
    this.hasChosen = true;
    this.chosen.kind = kind;
    this.chosen.id = id;
    this.chosen.x = x;
    this.chosen.y = y;
  }

  public clear(): void {
    this.hasChosen = false;
  }
}
