import type { WorldPoint } from '../config/worldData';
import { distanceAttenuation } from './AcousticMath';
import type { HabitatCoverSystem, HabitatTrace } from './HabitatCoverSystem';

export interface PredatorSenses {
  sightRange: number;
  fieldOfView: number;
  hearingRange: number;
  visualThreshold: number;
  acousticThreshold: number;
  soundCellSize: number;
  /** Optional olfactory channel (ground predators). Independent of the view cone. */
  smellRange?: number;
  olfactoryThreshold?: number;
  scentCellSize?: number;
}

export interface AnimalNoise {
  point: WorldPoint;
  intensity: number;
  kind: 'leaves' | 'running' | 'crossing' | 'forage' | 'qa';
}

export interface PredatorTarget {
  position: WorldPoint;
  velocity: WorldPoint;
  noises: readonly AnimalNoise[];
  /** Relative scent strength of the target (1 = juvenile hedgehog). */
  scent?: number;
  /** The hedgehog is rolled up (QA only in this phase). */
  curled?: boolean;
}

export interface PredatorReading {
  visual: number;
  hearing: number;
  combined: number;
  visible: boolean;
  heard: boolean;
  inCone: boolean;
  heardArea: WorldPoint | null;
  noiseKind: AnimalNoise['kind'] | null;
  line: HabitatTrace;
  distance: number;
  smell: number;
  smelled: boolean;
  /** Coarse scent cell; the exact position is not revealed by smell. */
  smellArea: WorldPoint | null;
}

export class PredatorPerceptionSystem {
  constructor(private readonly habitat: HabitatCoverSystem) {}

  public sample(origin: WorldPoint, height: number, heading: number, target: PredatorTarget,
    senses: PredatorSenses): PredatorReading {
    const dx = target.position.x - origin.x;
    const dy = target.position.y - origin.y;
    const distance = Math.hypot(dx, dy);
    const cosine = distance < 0.001 ? 1 : (Math.cos(heading) * dx + Math.sin(heading) * dy) / distance;
    const inCone = senses.sightRange > 0 && distance <= senses.sightRange && cosine >= Math.cos(senses.fieldOfView * Math.PI / 360);
    const line = this.habitat.sight(origin, target.position, height);
    const motion = Math.min(1, Math.hypot(target.velocity.x, target.velocity.y) / 125);
    const visual = inCone ? line.transmission * (0.72 + 0.28 * distanceAttenuation(distance, senses.sightRange, 1)) *
      (0.48 + 0.52 * motion) : 0;

    let hearing = 0;
    let loudest: AnimalNoise | null = null;
    for (const noise of target.noises) {
      const d = Math.hypot(noise.point.x - origin.x, noise.point.y - origin.y);
      const level = distanceAttenuation(d, senses.hearingRange, 1.12) * noise.intensity *
        this.habitat.soundTransmission(origin, noise.point);
      if (level > hearing) {
        hearing = level;
        loudest = noise;
      }
    }
    const heard = hearing >= senses.acousticThreshold && loudest !== null;
    const size = senses.soundCellSize;
    const centered = (p: number, cell = size): number => (Math.floor(p / cell) + 0.5) * cell;

    const smellRange = senses.smellRange ?? 0;
    const smell = smellRange > 0 && distance < smellRange
      ? distanceAttenuation(distance, smellRange, 1.35) * (target.scent ?? 1) *
        this.habitat.scentTransmission(origin, target.position)
      : 0;
    const smelled = smellRange > 0 && smell >= (senses.olfactoryThreshold ?? 1);
    const scentCell = senses.scentCellSize ?? size;
    return {
      visual, hearing, visible: visual >= senses.visualThreshold, heard, inCone, line, distance,
      combined: 1 - (1 - visual) * (1 - Math.min(1, hearing * 0.7)) * (1 - Math.min(1, smell * 0.6)),
      heardArea: heard && loudest ? { x: centered(loudest.point.x), y: centered(loudest.point.y) } : null,
      noiseKind: heard && loudest ? loudest.kind : null,
      smell, smelled,
      smellArea: smelled ? { x: centered(target.position.x, scentCell), y: centered(target.position.y, scentCell) } : null
    };
  }
}
