/**
 * What a yard dog does when it reaches a hedgehog that has rolled up.
 *
 * A curled hedgehog is not automatically safe from a dog. Dogs nose at it, bark and paw it. A paw
 * costs the hedgehog energy. Opening up while the dog stands over it ends in a bite. Only a jab of
 * the spines into the nose, or the dog losing interest, makes it leave. This lives in the dog's
 * regular hazard logic; ME-031 only observes the encounter for history and atmosphere and never
 * steers the dog.
 *
 * Pure and deterministic for a given rng, so it can be tested without Phaser.
 */

export type DogPokeOutcome = 'sniff' | 'paw' | 'pricked';
export type DogCurlEncounterEnd = 'pricked_nose' | 'lost_interest' | 'bit_uncurled';

export interface DogCurlEncounterSnapshot {
  readonly elapsed: number;
  readonly pokes: number;
  readonly paws: number;
  readonly lastPoke: DogPokeOutcome | null;
  /** 0..1: how far the dog's nose is pushed toward the hedgehog right now (lunge of a poke). */
  readonly lunge: number;
  readonly end: DogCurlEncounterEnd | null;
}

export interface DogCurlEncounterStep {
  readonly poke: DogPokeOutcome | null;
  readonly end: DogCurlEncounterEnd | null;
}

export const DOG_CURL_ENCOUNTER = {
  /** First nose poke after this long, then one every pokeInterval seconds. */
  firstPokeAt: 0.9,
  pokeInterval: 1.25,
  /** The dog gives up after this long without being pricked. */
  maxSeconds: 6.5,
  /** Chance of a painful prick for each poke, rising with each one as the dog gets bolder. */
  prickChanceBase: 0.28,
  prickChancePerPoke: 0.12,
  /** Share of the non-prick pokes that are a paw swipe (costs energy). */
  pawShare: 0.45,
  /** Opening up within this distance of the dog ends in a bite. */
  biteRadius: 46,
  /** A curled hedgehog that is pawed loses this much energy (no weight). */
  pawEnergyPenalty: 4
} as const;

export class DogCurlEncounter {
  private elapsed = 0;
  private nextPokeAt: number = DOG_CURL_ENCOUNTER.firstPokeAt;
  private pokes = 0;
  private paws = 0;
  private lastPoke: DogPokeOutcome | null = null;
  private lungeTimer = 0;
  private end: DogCurlEncounterEnd | null = null;

  public constructor(private readonly rng: () => number = Math.random) {}

  /**
   * Advance the encounter. `playerCurled` is the hedgehog's real state; `distToDog` the distance
   * between the dog and the hedgehog's feet.
   */
  public update(dt: number, playerCurled: boolean, distToDog: number): DogCurlEncounterStep {
    if (this.end) return { poke: null, end: this.end };
    const step = Math.max(0, dt);
    this.elapsed += step;
    this.lungeTimer = Math.max(0, this.lungeTimer - step);

    if (!playerCurled) {
      // The hedgehog opened up. With the dog right there, that is the dangerous moment.
      this.end = distToDog <= DOG_CURL_ENCOUNTER.biteRadius ? 'bit_uncurled' : 'lost_interest';
      return { poke: null, end: this.end };
    }

    let poke: DogPokeOutcome | null = null;
    if (this.elapsed >= this.nextPokeAt) {
      this.nextPokeAt += DOG_CURL_ENCOUNTER.pokeInterval;
      const prickChance = Math.min(
        0.85,
        DOG_CURL_ENCOUNTER.prickChanceBase + DOG_CURL_ENCOUNTER.prickChancePerPoke * this.pokes
      );
      this.pokes += 1;
      this.lungeTimer = 0.35;
      const roll = this.rng();
      if (roll < prickChance) {
        poke = 'pricked';
        this.end = 'pricked_nose';
      } else if ((roll - prickChance) / (1 - prickChance) < DOG_CURL_ENCOUNTER.pawShare) {
        poke = 'paw';
        this.paws += 1;
      } else {
        poke = 'sniff';
      }
      this.lastPoke = poke;
    }

    if (!this.end && this.elapsed >= DOG_CURL_ENCOUNTER.maxSeconds) {
      this.end = 'lost_interest';
    }
    return { poke, end: this.end };
  }

  public snapshot(): DogCurlEncounterSnapshot {
    const t = this.lungeTimer / 0.35;
    return {
      elapsed: this.elapsed,
      pokes: this.pokes,
      paws: this.paws,
      lastPoke: this.lastPoke,
      lunge: this.lungeTimer > 0 ? Math.sin(t * Math.PI) : 0,
      end: this.end
    };
  }
}
