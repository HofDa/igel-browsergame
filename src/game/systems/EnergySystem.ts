import { GAME_CONFIG, type FoodType } from '../config/gameConfig';

export interface EnergySystemConfig {
  maxEnergy: number;
  minEnergy: number;
  initialWeightGrams: number;
  targetWinterWeightGrams: number;
  maxWeightGrams: number;
  idleDrainPerSecond: number;
  moveDrainPerSecond: number;
  sniffEnergyCost: number;
  climbEnergyCost: number;
  lowEnergyThreshold: number;
  sleepEnergyRestore: number;
  topShelterEnergyRestore: number;
  minRestedEnergy: number;
  overflowEnergyToGramsRatio: number;
}

export interface FoodConsumptionResult {
  energyGained: number;
  weightGainedGrams: number;
  energy: number;
  weightGrams: number;
  fatReserves: number;
  causedSluggishness: boolean;
}

export class EnergySystem {
  private readonly config: EnergySystemConfig;
  private energy: number;
  private weightGrams: number;

  constructor(initialEnergy?: number, initialWeightGrams?: number, config?: Partial<EnergySystemConfig>) {
    this.config = {
      maxEnergy: config?.maxEnergy ?? GAME_CONFIG.energy.maxEnergy,
      minEnergy: config?.minEnergy ?? GAME_CONFIG.energy.minEnergy,
      initialWeightGrams: config?.initialWeightGrams ?? GAME_CONFIG.energy.initialWeightGrams,
      targetWinterWeightGrams:
        config?.targetWinterWeightGrams ?? GAME_CONFIG.energy.targetWinterWeightGrams,
      maxWeightGrams: config?.maxWeightGrams ?? GAME_CONFIG.energy.maxWeightGrams,
      idleDrainPerSecond: config?.idleDrainPerSecond ?? GAME_CONFIG.energy.idleDrainPerSecond,
      moveDrainPerSecond: config?.moveDrainPerSecond ?? GAME_CONFIG.energy.moveDrainPerSecond,
      sniffEnergyCost: config?.sniffEnergyCost ?? GAME_CONFIG.sniff.energyCost,
      climbEnergyCost: config?.climbEnergyCost ?? GAME_CONFIG.energy.climbEnergyCost,
      lowEnergyThreshold: config?.lowEnergyThreshold ?? GAME_CONFIG.energy.lowEnergyThreshold,
      sleepEnergyRestore: config?.sleepEnergyRestore ?? GAME_CONFIG.energy.sleepEnergyRestore,
      topShelterEnergyRestore:
        config?.topShelterEnergyRestore ?? GAME_CONFIG.energy.topShelterEnergyRestore,
      minRestedEnergy: config?.minRestedEnergy ?? GAME_CONFIG.energy.minRestedEnergy,
      overflowEnergyToGramsRatio:
        config?.overflowEnergyToGramsRatio ?? GAME_CONFIG.energy.overflowEnergyToGramsRatio
    };

    this.energy = this.clampEnergy(initialEnergy ?? GAME_CONFIG.energy.initialEnergy);
    this.weightGrams = this.clampWeight(initialWeightGrams ?? this.config.initialWeightGrams);
  }

  public update(deltaSeconds: number, movementRatio: number, drainMultiplier = 1, isSwimming = false): void {
    if (deltaSeconds <= 0) {
      return;
    }

    const clampedRatio = Math.max(0, Math.min(1, movementRatio));
    const baseDrain = isSwimming
      ? GAME_CONFIG.energy.swimDrainPerSecond * (0.45 + 0.55 * clampedRatio)
      : this.config.idleDrainPerSecond + clampedRatio * this.config.moveDrainPerSecond;
    this.energy = this.clampEnergy(this.energy - baseDrain * Math.max(0.5, drainMultiplier) * deltaSeconds);
  }

  public restoreEnergy(amount: number): number {
    const prev = this.energy;
    this.energy = this.clampEnergy(this.energy + Math.max(0, amount));
    return Math.round((this.energy - prev) * 10) / 10;
  }

  public consumeSniffCost(): void {
    this.energy = this.clampEnergy(this.energy - this.config.sniffEnergyCost);
  }

  public consumeClimbCost(): void {
    this.energy = this.clampEnergy(this.energy - this.config.climbEnergyCost);
  }

  public consumeFood(foodType: FoodType): FoodConsumptionResult {
    const nutrition = GAME_CONFIG.food[foodType];
    const previousEnergy = this.energy;
    const previousWeight = this.weightGrams;

    const rawNewEnergy = this.energy + nutrition.energyGain;
    const overflowEnergy = Math.max(0, rawNewEnergy - this.config.maxEnergy);
    this.energy = this.clampEnergy(rawNewEnergy);

    const bonusGrams = Math.round(overflowEnergy * this.config.overflowEnergyToGramsRatio);
    this.weightGrams = this.clampWeight(this.weightGrams + nutrition.weightGrams + bonusGrams);

    return {
      energyGained: Math.round((this.energy - previousEnergy) * 10) / 10,
      weightGainedGrams: Math.round(this.weightGrams - previousWeight),
      energy: this.energy,
      weightGrams: this.weightGrams,
      fatReserves: this.getFatReserves(),
      causedSluggishness: foodType === 'garden_snail'
    };
  }

  public applyPenalty(energyAmount: number, weightGramsAmount = 0): number {
    const previous = this.energy;
    this.energy = this.clampEnergy(this.energy - Math.max(0, energyAmount));
    if (weightGramsAmount > 0) {
      this.weightGrams = this.clampWeight(this.weightGrams - weightGramsAmount);
    }
    return previous - this.energy;
  }

  public applyRestRecovery(isTopShelter = false): void {
    const restored = isTopShelter
      ? this.config.topShelterEnergyRestore
      : Math.max(this.config.minRestedEnergy, this.energy + this.config.sleepEnergyRestore);
    this.energy = this.clampEnergy(restored);
  }

  public setValues(energy: number, weightGrams: number): void {
    this.energy = this.clampEnergy(energy);
    this.weightGrams = this.clampWeight(weightGrams);
  }

  public getEnergy(): number {
    return this.energy;
  }

  public getWeightGrams(): number {
    return Math.round(this.weightGrams);
  }

  public getTargetWinterWeightGrams(): number {
    return this.config.targetWinterWeightGrams;
  }

  public isWinterReady(): boolean {
    return this.weightGrams >= this.config.targetWinterWeightGrams;
  }

  /** Normalized winter readiness percentage (0..100 for 250g..600g). */
  public getFatReserves(): number {
    const span = Math.max(1, this.config.targetWinterWeightGrams - this.config.initialWeightGrams);
    return Math.max(0, Math.min(100, Math.round(((this.weightGrams - this.config.initialWeightGrams) / span) * 100)));
  }

  public getEnergyRatio(): number {
    return this.energy / this.config.maxEnergy;
  }

  public getWinterReadinessRatio(): number {
    const span = Math.max(1, this.config.targetWinterWeightGrams - this.config.initialWeightGrams);
    return Math.max(0, Math.min(1, (this.weightGrams - this.config.initialWeightGrams) / span));
  }

  public isLowEnergy(): boolean {
    return this.energy <= this.config.lowEnergyThreshold;
  }

  public isExhausted(): boolean {
    return this.energy <= this.config.minEnergy + 0.001;
  }

  private clampEnergy(value: number): number {
    return Math.max(this.config.minEnergy, Math.min(this.config.maxEnergy, value));
  }

  private clampWeight(value: number): number {
    return Math.max(
      this.config.initialWeightGrams - 30,
      Math.min(this.config.maxWeightGrams, value)
    );
  }
}
