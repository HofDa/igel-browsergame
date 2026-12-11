import { GAME_CONFIG, type FoodType } from '../config/gameConfig';

export interface EnergySystemConfig {
  maxEnergy: number;
  minEnergy: number;
  maxFatReserves: number;
  idleDrainPerSecond: number;
  moveDrainPerSecond: number;
  sniffEnergyCost: number;
  lowEnergyThreshold: number;
  sleepEnergyRestore: number;
  minRestedEnergy: number;
  overflowEnergyToFatRatio: number;
}

export interface FoodConsumptionResult {
  energyGained: number;
  fatGained: number;
  energy: number;
  fatReserves: number;
}

export class EnergySystem {
  private readonly config: EnergySystemConfig;
  private energy: number;
  private fatReserves: number;

  constructor(initialEnergy?: number, initialFatReserves?: number, config?: Partial<EnergySystemConfig>) {
    this.config = {
      maxEnergy: config?.maxEnergy ?? GAME_CONFIG.energy.maxEnergy,
      minEnergy: config?.minEnergy ?? GAME_CONFIG.energy.minEnergy,
      maxFatReserves: config?.maxFatReserves ?? GAME_CONFIG.energy.maxFatReserves,
      idleDrainPerSecond: config?.idleDrainPerSecond ?? GAME_CONFIG.energy.idleDrainPerSecond,
      moveDrainPerSecond: config?.moveDrainPerSecond ?? GAME_CONFIG.energy.moveDrainPerSecond,
      sniffEnergyCost: config?.sniffEnergyCost ?? GAME_CONFIG.sniff.energyCost,
      lowEnergyThreshold: config?.lowEnergyThreshold ?? GAME_CONFIG.energy.lowEnergyThreshold,
      sleepEnergyRestore: config?.sleepEnergyRestore ?? GAME_CONFIG.energy.sleepEnergyRestore,
      minRestedEnergy: config?.minRestedEnergy ?? GAME_CONFIG.energy.minRestedEnergy,
      overflowEnergyToFatRatio:
        config?.overflowEnergyToFatRatio ?? GAME_CONFIG.energy.overflowEnergyToFatRatio
    };

    this.energy = this.clampEnergy(initialEnergy ?? GAME_CONFIG.energy.initialEnergy);
    this.fatReserves = this.clampFat(initialFatReserves ?? GAME_CONFIG.energy.initialFatReserves);
  }

  public update(deltaSeconds: number, movementRatio: number): void {
    if (deltaSeconds <= 0) {
      return;
    }

    const clampedRatio = Math.max(0, Math.min(1, movementRatio));
    const drainRate =
      this.config.idleDrainPerSecond + clampedRatio * this.config.moveDrainPerSecond;
    this.energy = this.clampEnergy(this.energy - drainRate * deltaSeconds);
  }

  public consumeSniffCost(): void {
    this.energy = this.clampEnergy(this.energy - this.config.sniffEnergyCost);
  }

  public consumeFood(foodType: FoodType): FoodConsumptionResult {
    const nutrition = GAME_CONFIG.food[foodType];
    const previousEnergy = this.energy;
    const previousFat = this.fatReserves;

    const rawNewEnergy = this.energy + nutrition.energyGain;
    const overflowEnergy = Math.max(0, rawNewEnergy - this.config.maxEnergy);
    this.energy = this.clampEnergy(rawNewEnergy);

    const bonusFat = overflowEnergy * this.config.overflowEnergyToFatRatio;
    this.fatReserves = this.clampFat(this.fatReserves + nutrition.fatGain + bonusFat);

    return {
      energyGained: Math.round((this.energy - previousEnergy) * 10) / 10,
      fatGained: Math.round((this.fatReserves - previousFat) * 10) / 10,
      energy: this.energy,
      fatReserves: this.fatReserves
    };
  }

  public applyPenalty(amount: number): number {
    const previous = this.energy;
    this.energy = this.clampEnergy(this.energy - Math.max(0, amount));
    return previous - this.energy;
  }

  public applyRestRecovery(): void {
    const restored = Math.max(
      this.config.minRestedEnergy,
      this.energy + this.config.sleepEnergyRestore
    );
    this.energy = this.clampEnergy(restored);
  }

  public setValues(energy: number, fatReserves: number): void {
    this.energy = this.clampEnergy(energy);
    this.fatReserves = this.clampFat(fatReserves);
  }

  public getEnergy(): number {
    return this.energy;
  }

  public getFatReserves(): number {
    return this.fatReserves;
  }

  public getEnergyRatio(): number {
    return this.energy / this.config.maxEnergy;
  }

  public getFatRatio(): number {
    return this.fatReserves / this.config.maxFatReserves;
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

  private clampFat(value: number): number {
    return Math.max(0, Math.min(this.config.maxFatReserves, value));
  }
}
