import { DIRECTION8_UNIT_VECTORS } from './MovementSystem';
export { DIRECTION8_UNIT_VECTORS } from './MovementSystem';
import type { Direction8 } from '../config/gameConfig';

export type ForageFoodType = 'beetle_larva' | 'earthworm' | 'woodlouse';

export type HideoutType = 'leaf_litter' | 'moist_soil' | 'deadwood';

export type ForageDiscoveryStatus =
  | 'hidden'
  | 'localized'
  | 'investigating'
  | 'discovered'
  | 'collected';

export type ScentSignalBand = 'none' | 'weak' | 'clear' | 'precise';

export interface HiddenFoodSourceDef {
  id: string;
  x: number;
  y: number;
  foodType: ForageFoodType;
  foodLabel: string;
  hideoutType: HideoutType;
  hideoutLabel: string;
  detectionRadius: number;
  inspectRadius: number;
  scentStrength?: number;
  bioNote: string;
}

export interface ScentThresholdConfig {
  maxDistancePx: number;
  weakDistancePx: number;
  clearDistancePx: number;
  frontDirectionFactor: number;
  sideDirectionFactor: number;
  rearDirectionFactor: number;
  minEffectiveStrength: number;
  cueLifetimeSeconds: number;
}

export interface ScentSourceEvaluation {
  sourceId: string;
  x: number;
  y: number;
  foodType: ForageFoodType;
  foodLabel: string;
  hideoutType: HideoutType;
  hideoutLabel: string;
  detectionRadius: number;
  inspectRadius: number;
  status: ForageDiscoveryStatus;
  distance: number;
  angleDeg: number;
  distanceFactor: number;
  directionFactor: number;
  signalStrength: number;
  band: ScentSignalBand;
  dirX: number;
  dirY: number;
}

export interface ActiveScentCue {
  id: number;
  sourceId: string;
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  dirX: number;
  dirY: number;
  strength: number;
  band: Exclude<ScentSignalBand, 'none'>;
  distance: number;
  angleDeg: number;
  remainingSeconds: number;
  totalLifetimeSeconds: number;
}

export interface ActiveSniffOutcome {
  detected: boolean;
  strongest: ScentSourceEvaluation | null;
  hits: ScentSourceEvaluation[];
  newlyLocalizedIds: string[];
  emittedCues: ActiveScentCue[];
}

export interface ForageInteractionTarget {
  kind: 'inspect' | 'collect';
  source: HiddenFoodSourceDef;
  status: ForageDiscoveryStatus;
  distance: number;
}

export interface ForageInteractionResult {
  kind: 'inspect' | 'collect';
  source: HiddenFoodSourceDef;
  isFirstDiscovery: boolean;
}

export const DEFAULT_SCENT_THRESHOLDS: ScentThresholdConfig = {
  maxDistancePx: 120,
  weakDistancePx: 70,
  clearDistancePx: 30,
  frontDirectionFactor: 1.0,
  sideDirectionFactor: 0.72,
  rearDirectionFactor: 0.42,
  minEffectiveStrength: 0.08,
  cueLifetimeSeconds: 2.2
};

export const FORAGING_GARDEN_BOUNDS = {
  x: 96,
  y: 88,
  width: 576,
  height: 320
} as const;

export const FORAGING_PLAYER_SPAWN = {
  x: 384,
  y: 342
} as const;

export function createForagingTestGardenSources(): HiddenFoodSourceDef[] {
  return [
    {
      id: 'forage_leaf_larva',
      x: 286,
      y: 268,
      foodType: 'beetle_larva',
      foodLabel: 'Käferlarve',
      hideoutType: 'leaf_litter',
      hideoutLabel: 'Laubstreu',
      detectionRadius: 120,
      inspectRadius: 34,
      scentStrength: 1.0,
      bioNote:
        'Unter Laub leben viele kleine Tiere. Für Igel ist die Laubstreu ein wichtiger Ort zur Nahrungssuche.'
    },
    {
      id: 'forage_soil_worm',
      x: 492,
      y: 246,
      foodType: 'earthworm',
      foodLabel: 'Regenwurm',
      hideoutType: 'moist_soil',
      hideoutLabel: 'Feuchter Boden',
      detectionRadius: 120,
      inspectRadius: 34,
      scentStrength: 1.0,
      bioNote:
        'In feuchter Erde kommen Regenwürmer nah an die Oberfläche – dort findet der Igel sie mit der Nase.'
    },
    {
      id: 'forage_wood_isopod',
      x: 374,
      y: 152,
      foodType: 'woodlouse',
      foodLabel: 'Assel',
      hideoutType: 'deadwood',
      hideoutLabel: 'Totholz',
      detectionRadius: 120,
      inspectRadius: 36,
      scentStrength: 1.0,
      bioNote:
        'Unter feuchtem Totholz finden Asseln Schutz. Totholz macht Gärten für Igel besonders wertvoll.'
    }
  ];
}

export function getSnoutWorldPoint(
  footX: number,
  footY: number,
  facing8: Direction8
): { x: number; y: number } {
  switch (facing8) {
    case 'e':
      return { x: footX + 14, y: footY - 6 };
    case 'w':
      return { x: footX - 14, y: footY - 6 };
    case 'n':
      return { x: footX, y: footY - 14 };
    case 's':
      return { x: footX, y: footY + 2 };
    case 'se':
      return { x: footX + 11, y: footY - 2 };
    case 'sw':
      return { x: footX - 11, y: footY - 2 };
    case 'ne':
      return { x: footX + 11, y: footY - 11 };
    case 'nw':
      return { x: footX - 11, y: footY - 11 };
  }
}

/**
 * Schlankes, deterministisches Geruchserkennungssystem (Phase v7 / v7.1).
 *
 * Trennt ausdrücklich:
 * - Geruchslokalisierung (`hidden` -> `localized`) durch aktives Schnüffeln,
 * - Laufende Versteck-Untersuchung (`hidden | localized` -> `investigating`) ohne vorzeitiges Erscheinen,
 * - Tatsächliche Entdeckung erst zum Reveal-Zeitpunkt (`investigating` -> `discovered`),
 * - Einmalige Aufnahme (`discovered` -> `collected`).
 */
export class ScentDetectionSystem {
  private readonly sources: HiddenFoodSourceDef[];
  private readonly config: ScentThresholdConfig;
  private readonly statuses = new Map<string, ForageDiscoveryStatus>();
  private readonly preInvestigateStatus = new Map<string, 'hidden' | 'localized'>();
  private readonly activeCues: ActiveScentCue[] = [];
  private nextCueId = 1;

  constructor(
    sources: readonly HiddenFoodSourceDef[] = createForagingTestGardenSources(),
    config: Partial<ScentThresholdConfig> = {}
  ) {
    this.sources = sources.map((s) => ({ ...s }));
    this.config = { ...DEFAULT_SCENT_THRESHOLDS, ...config };
    this.reset();
  }

  public getSources(): readonly HiddenFoodSourceDef[] {
    return this.sources;
  }

  public getStatus(sourceId: string): ForageDiscoveryStatus {
    return this.statuses.get(sourceId) ?? 'hidden';
  }

  public getActiveCues(): readonly ActiveScentCue[] {
    return this.activeCues;
  }

  public getProgress(): { discovered: number; collected: number; total: number } {
    let discovered = 0;
    let collected = 0;
    for (const s of this.sources) {
      const st = this.getStatus(s.id);
      if (st === 'discovered' || st === 'collected') discovered += 1;
      if (st === 'collected') collected += 1;
    }
    return { discovered, collected, total: this.sources.length };
  }

  /**
   * Bewertet alle Quellen für Position & Blickrichtung (auch für QA-Diagnose nutzbar),
   * verändert dabei keine Entdeckungszustände.
   */
  public evaluateAll(px: number, py: number, facing8: Direction8): ScentSourceEvaluation[] {
    return this.sources.map((src) => this.evaluateSource(src, px, py, facing8));
  }

  /**
   * Aktives Spieler-Schnüffeln: prüft alle noch nicht entdeckten/gesammelten Quellen,
   * stuft getroffene Quellen höchstens auf `localized` und emittiert max. 2 kurze Cues.
   */
  public performActiveSniff(
    px: number,
    py: number,
    facing8: Direction8,
    snoutX = px,
    snoutY = py,
    windMultiplier?: (sourceX: number, sourceY: number, receiverX: number, receiverY: number) => number
  ): ActiveSniffOutcome {
    const hits: ScentSourceEvaluation[] = [];
    for (const src of this.sources) {
      const status = this.getStatus(src.id);
      if (status === 'investigating' || status === 'discovered' || status === 'collected') continue;
      const windFactor = windMultiplier ? windMultiplier(src.x, src.y, px, py) : 1;
      const ev = this.evaluateSource(src, px, py, facing8, windFactor);
      if (ev.band !== 'none') {
        hits.push(ev);
      }
    }

    hits.sort((a, b) => {
      if (Math.abs(b.signalStrength - a.signalStrength) > 1e-6) {
        return b.signalStrength - a.signalStrength;
      }
      if (Math.abs(a.distance - b.distance) > 1e-6) {
        return a.distance - b.distance;
      }
      return a.sourceId.localeCompare(b.sourceId);
    });

    const newlyLocalizedIds: string[] = [];
    const emittedCues: ActiveScentCue[] = [];
    const maxEmitted = 2;

    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i]!;
      if (this.getStatus(hit.sourceId) === 'hidden') {
        this.statuses.set(hit.sourceId, 'localized');
        hit.status = 'localized';
        newlyLocalizedIds.push(hit.sourceId);
      }
      if (i < maxEmitted && hit.band !== 'none') {
        this.removeCuesForSource(hit.sourceId);
        const cue: ActiveScentCue = {
          id: this.nextCueId++,
          sourceId: hit.sourceId,
          originX: snoutX,
          originY: snoutY,
          targetX: hit.x,
          targetY: hit.y,
          dirX: hit.dirX,
          dirY: hit.dirY,
          strength: hit.signalStrength,
          band: hit.band,
          distance: hit.distance,
          angleDeg: hit.angleDeg,
          remainingSeconds: this.config.cueLifetimeSeconds,
          totalLifetimeSeconds: this.config.cueLifetimeSeconds
        };
        this.activeCues.push(cue);
        emittedCues.push(cue);
      }
    }

    // Strikte Obergrenze aktiver Cues gegen unkontrollierte Anhäufung
    while (this.activeCues.length > 4) {
      this.activeCues.shift();
    }

    return {
      detected: hits.length > 0,
      strongest: hits[0] ?? null,
      hits,
      newlyLocalizedIds,
      emittedCues
    };
  }

  public update(dtSeconds: number): void {
    if (this.activeCues.length === 0) return;
    const dt = Math.max(0, dtSeconds);
    for (let i = this.activeCues.length - 1; i >= 0; i--) {
      const cue = this.activeCues[i]!;
      cue.remainingSeconds -= dt;
      if (cue.remainingSeconds <= 0) {
        this.activeCues.splice(i, 1);
      }
    }
  }

  public isAnyInvestigating(): boolean {
    for (const status of this.statuses.values()) {
      if (status === 'investigating') return true;
    }
    return false;
  }

  public getInvestigatingSourceId(): string | null {
    for (const [id, status] of this.statuses.entries()) {
      if (status === 'investigating') return id;
    }
    return null;
  }

  public beginInvestigation(
    sourceId: string,
    px: number,
    py: number,
    options: { ignoreDistance?: boolean } = {}
  ): HiddenFoodSourceDef | null {
    if (this.isAnyInvestigating()) return null;
    const src = this.sources.find((s) => s.id === sourceId);
    if (!src) return null;
    const status = this.getStatus(sourceId);
    if (status !== 'hidden' && status !== 'localized') return null;

    const distance = Math.hypot(src.x - px, src.y - py);
    if (!options.ignoreDistance && distance > src.inspectRadius) return null;

    this.preInvestigateStatus.set(sourceId, status);
    this.statuses.set(sourceId, 'investigating');
    return src;
  }

  public revealInvestigation(sourceId: string): HiddenFoodSourceDef | null {
    const src = this.sources.find((s) => s.id === sourceId);
    if (!src) return null;
    if (this.getStatus(sourceId) !== 'investigating') return null;

    this.preInvestigateStatus.delete(sourceId);
    this.statuses.set(sourceId, 'discovered');
    this.removeCuesForSource(sourceId);
    return src;
  }

  public cancelInvestigation(sourceId: string): boolean {
    if (this.getStatus(sourceId) !== 'investigating') return false;
    const prev = this.preInvestigateStatus.get(sourceId) ?? 'localized';
    this.preInvestigateStatus.delete(sourceId);
    this.statuses.set(sourceId, prev);
    return true;
  }

  public resetSource(sourceId: string, status: 'hidden' | 'localized' = 'hidden'): boolean {
    const src = this.sources.find((s) => s.id === sourceId);
    if (!src) return false;
    this.preInvestigateStatus.delete(sourceId);
    this.removeCuesForSource(sourceId);
    this.statuses.set(sourceId, status);
    return true;
  }

  public findNearestInteractable(px: number, py: number): ForageInteractionTarget | null {
    const investigating = this.isAnyInvestigating();
    let bestCollect: ForageInteractionTarget | null = null;
    let bestInspect: ForageInteractionTarget | null = null;

    for (const src of this.sources) {
      const status = this.getStatus(src.id);
      if (status === 'collected' || status === 'investigating') continue;
      const distance = Math.hypot(src.x - px, src.y - py);

      if (status === 'discovered') {
        if (distance <= src.inspectRadius + 6 && (!bestCollect || distance < bestCollect.distance)) {
          bestCollect = { kind: 'collect', source: src, status, distance };
        }
      } else if (
        !investigating &&
        distance <= src.inspectRadius &&
        (!bestInspect || distance < bestInspect.distance)
      ) {
        bestInspect = { kind: 'inspect', source: src, status, distance };
      }
    }

    return bestCollect ?? bestInspect;
  }

  public inspectHideout(sourceId: string, px: number, py: number): HiddenFoodSourceDef | null {
    const src = this.sources.find((s) => s.id === sourceId);
    if (!src) return null;
    const status = this.getStatus(sourceId);
    if (status !== 'hidden' && status !== 'localized') return null;

    const distance = Math.hypot(src.x - px, src.y - py);
    if (distance > src.inspectRadius) return null;

    this.statuses.set(sourceId, 'discovered');
    this.removeCuesForSource(sourceId);
    return src;
  }

  public collectDiscoveredFood(sourceId: string, px: number, py: number): HiddenFoodSourceDef | null {
    const src = this.sources.find((s) => s.id === sourceId);
    if (!src) return null;
    if (this.getStatus(sourceId) !== 'discovered') return null;

    const distance = Math.hypot(src.x - px, src.y - py);
    if (distance > src.inspectRadius + 6) return null;

    this.statuses.set(sourceId, 'collected');
    this.removeCuesForSource(sourceId);
    return src;
  }

  public interactNearest(px: number, py: number): ForageInteractionResult | null {
    const target = this.findNearestInteractable(px, py);
    if (!target) return null;

    if (target.kind === 'collect') {
      const collected = this.collectDiscoveredFood(target.source.id, px, py);
      return collected ? { kind: 'collect', source: collected, isFirstDiscovery: false } : null;
    }

    const discovered = this.inspectHideout(target.source.id, px, py);
    return discovered ? { kind: 'inspect', source: discovered, isFirstDiscovery: true } : null;
  }

  public markCollected(sourceId: string): void {
    if (this.sources.some((s) => s.id === sourceId)) {
      this.preInvestigateStatus.delete(sourceId);
      this.statuses.set(sourceId, 'collected');
      this.removeCuesForSource(sourceId);
    }
  }

  public reset(): void {
    this.statuses.clear();
    this.preInvestigateStatus.clear();
    for (const src of this.sources) {
      this.statuses.set(src.id, 'hidden');
    }
    this.activeCues.length = 0;
  }

  private removeCuesForSource(sourceId: string): void {
    for (let i = this.activeCues.length - 1; i >= 0; i--) {
      if (this.activeCues[i]!.sourceId === sourceId) {
        this.activeCues.splice(i, 1);
      }
    }
  }

  private evaluateSource(
    src: HiddenFoodSourceDef,
    px: number,
    py: number,
    facing8: Direction8,
    windFactor = 1
  ): ScentSourceEvaluation {
    const dx = src.x - px;
    const dy = src.y - py;
    const distance = Math.hypot(dx, dy);
    const [fx, fy] = DIRECTION8_UNIT_VECTORS[facing8];

    const dirX = distance > 1e-4 ? dx / distance : fx;
    const dirY = distance > 1e-4 ? dy / distance : fy;

    const cosAngle = distance > 1e-4 ? clamp((dx * fx + dy * fy) / distance, -1, 1) : 1;
    const angleDeg = (Math.acos(cosAngle) * 180) / Math.PI;

    const clampedWind = clamp(windFactor, 0.55, 1.55);
    const maxR = Math.max(1, (src.detectionRadius || this.config.maxDistancePx) * clampedWind);
    const radiusScale = maxR / Math.max(1, this.config.maxDistancePx);
    const clearR = this.config.clearDistancePx * radiusScale;
    const weakR = this.config.weakDistancePx * radiusScale;

    let distanceFactor = 0;
    if (distance <= maxR) {
      if (distance < clearR) {
        const u = clamp(1 - distance / Math.max(1, clearR), 0, 1);
        distanceFactor = 0.85 + 0.15 * u;
      } else if (distance < weakR) {
        const u = clamp(1 - (distance - clearR) / Math.max(1, weakR - clearR), 0, 1);
        distanceFactor = 0.48 + 0.37 * u;
      } else {
        const u = clamp(1 - (distance - weakR) / Math.max(1, maxR - weakR), 0, 1);
        distanceFactor = 0.16 + 0.32 * u;
      }
    }

    // Kontinuierliche Richtungsbewertung von vorn (1.0) über Seite (0.72) bis hinten (0.42)
    const t = (cosAngle + 1) * 0.5;
    const directionFactor =
      t >= 0.5
        ? this.config.sideDirectionFactor +
          (this.config.frontDirectionFactor - this.config.sideDirectionFactor) * ((t - 0.5) * 2)
        : this.config.rearDirectionFactor +
          (this.config.sideDirectionFactor - this.config.rearDirectionFactor) * (t * 2);

    const strengthMul = src.scentStrength ?? 1;
    const signalStrength =
      distance > maxR ? 0 : clamp(distanceFactor * directionFactor * strengthMul, 0, 1);

    let band: ScentSignalBand = 'none';
    if (distance <= maxR && signalStrength >= this.config.minEffectiveStrength) {
      if (distance < clearR && signalStrength >= 0.65) {
        band = 'precise';
      } else if (signalStrength >= 0.42) {
        band = 'clear';
      } else {
        band = 'weak';
      }
    }

    return {
      sourceId: src.id,
      x: src.x,
      y: src.y,
      foodType: src.foodType,
      foodLabel: src.foodLabel,
      hideoutType: src.hideoutType,
      hideoutLabel: src.hideoutLabel,
      detectionRadius: maxR,
      inspectRadius: src.inspectRadius,
      status: this.getStatus(src.id),
      distance,
      angleDeg,
      distanceFactor,
      directionFactor,
      signalStrength,
      band,
      dirX,
      dirY
    };
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
