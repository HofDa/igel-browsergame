import type { BarrierQaOptions, BarrierQaTelemetry, GameplaySlowMoPreset } from '../art/GameplayQaPanel';
import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import type { BarrierSystem } from '../systems/BarrierSystem';
import type { ClimbController } from '../systems/ClimbController';
import type { AnimalNoise } from '../systems/PredatorPerceptionSystem';
import type { HiddenFoodSourceDef } from '../systems/ScentDetectionSystem';
import type { SpriteSheetSpec } from '../art/artManifest';

/** What a predator garden needs to know about the hedgehog each frame. */
export interface HedgehogStatus {
  /** Rolled up through the existing v7.2 curl states (only reachable through QA in this phase). */
  curled: boolean;
}

/** Hooks a predator garden may call on the reference scene (QA only). */
export interface PredatorSceneHooks {
  foot: () => WorldPoint;
  /** Starts or releases the v7.2 curl for an explicit QA sequence. */
  setQaCurl?: (curled: boolean) => void;
  /** Loads an extra sprite sheet at runtime (QA comparisons). */
  loadSheet?: (sheet: SpriteSheetSpec) => void;
}

/**
 * Shared contract of the predator test gardens (owl v8, fox v8.1, badger v8.2). The reference scene drives
 * movement, climbing and foraging; the garden owns predator, habitat, hints and QA output.
 */
export interface PredatorGardenMode {
  readonly kind: 'owl' | 'fox' | 'badger';
  readonly start: WorldPoint;
  readonly startFacing: Direction8;
  readonly bounds: WorldRect;
  readonly food: readonly HiddenFoodSourceDef[];
  readonly climb: ClimbController;
  readonly barriers: BarrierSystem;
  readonly solids: readonly WorldRect[];
  readonly completed: boolean;
  readonly checkpointReturns: number;
  readonly message: string | null;
  options(hooks: PredatorSceneHooks): BarrierQaOptions;
  reset(): void;
  checkpoint(): void;
  syncFoot(foot: WorldPoint): void;
  closeQa(): void;
  rustle(point: WorldPoint, kind: AnimalNoise['kind'], intensity: number): void;
  /** Returns true when the scene must move its existing player body to the checkpoint. */
  advance(foot: WorldPoint, collected: number, seconds: number, realSeconds: number, hedgehog: HedgehogStatus): boolean;
  hudTitle(collected: number): string;
  render(foot: WorldPoint, qa: boolean): void;
  /** QA: inspect neighbouring frames of the current predator animation while paused. */
  stepFrame?(delta: -1 | 1): void;
  telemetry(paused: boolean, slowMo: GameplaySlowMoPreset): BarrierQaTelemetry;
  /** Plain-data state for the automated browser checks. */
  state(): Record<string, unknown>;
}
