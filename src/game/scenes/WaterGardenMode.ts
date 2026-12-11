import type * as Phaser from 'phaser';
import type { BarrierQaOptions, BarrierQaTelemetry, GameplaySlowMoPreset } from '../art/GameplayQaPanel';
import type { ForagingInteractUiState } from '../art/ForagingHud';
import { WaterGardenArt } from '../art/WaterGardenArt';
import type { Direction8 } from '../config/gameConfig';
import {
  WATER_AID_BODY, WATER_BODIES, WATER_GARDEN_BOUNDS, WATER_GARDEN_SPAWN, WATER_SPEED
} from '../config/waterGarden';
import type { WorldPoint, WorldRect } from '../config/worldData';
import type { BarrierReachability } from '../systems/BarrierSystem';
import type { MovementResult } from '../systems/MovementSystem';
import {
  WATER_CLIPS, WATER_TIMING, WaterTraversalSystem, type WaterClip, type WaterTransition
} from '../systems/WaterTraversalSystem';

const CLIP_LABELS: Readonly<Record<WaterClip, string>> = {
  swim_idle: 'Schwimmen im Stand',
  swim_move: 'Schwimmzüge',
  water_enter: 'Wassereintritt',
  water_exit: 'Ausstieg',
  swim_blocked: 'Blockierter Ausstieg'
};

export class WaterGardenMode {
  public readonly traversal: WaterTraversalSystem;
  private readonly art: WaterGardenArt;
  private readonly area: Phaser.GameObjects.Graphics;
  private readonly diagnostics: Phaser.GameObjects.Graphics;
  private readonly shown = new Set<string>();
  private reach: BarrierReachability | null = null;
  private readonly safeExitIds = new Map<string, ReadonlySet<string>>();
  private showColliders = true;
  private hintRemaining = 0;
  private station = WATER_BODIES[0]!.id;
  private direction: Direction8 = 'e';
  private clip: WaterClip = 'swim_move';
  private qaMessage = '';
  public hint: string | null = null;

  constructor(scene: Phaser.Scene, private readonly footprint: WorldRect) {
    this.traversal = new WaterTraversalSystem(footprint);
    this.traversal.reset(WATER_GARDEN_SPAWN);
    this.refreshSafeExits();
    this.art = new WaterGardenArt(scene);
    this.area = scene.add.graphics().setDepth(-975);
    this.diagnostics = scene.add.graphics().setDepth(2899);
  }

  public options(place: (point: WorldPoint, direction: Direction8) => void, foot: () => WorldPoint): BarrierQaOptions {
    return {
      variant: 'water',
      stations: WATER_BODIES.map(({ id, label }) => ({ id, label })),
      modes: WATER_CLIPS.map(id => ({ id, label: CLIP_LABELS[id] })),
      onSelect: id => { this.station = id; this.qaMessage = ''; },
      onSelectDirection: dir => { this.direction = dir; this.qaMessage = ''; },
      onSelectMode: id => { this.clip = id as WaterClip; this.qaMessage = ''; },
      onStart: () => {
        if (this.traversal.isTransitioning) return;
        const point = this.traversal.stage(this.station, this.direction, this.clip);
        this.qaMessage = point ? '' : 'An dieser Seite gibt es für diese Bewegung keinen passenden Uferabschnitt.';
        if (point) place(point, this.direction);
      },
      onOverride: () => {
        if (!this.traversal.setAid(!this.traversal.hasAid)) return;
        this.art.setAid(this.traversal.hasAid);
        this.refreshSafeExits();
        if (this.reach) this.setReach(foot());
      },
      onReach: () => {
        if (!this.traversal.isTransitioning) this.setReach(this.reach ? null : foot());
      },
      onToggleGeometry: () => {
        this.showColliders = !this.showColliders;
        this.diagnostics.setVisible(this.showColliders);
      }
    };
  }

  public reset(): void {
    this.traversal.reset(WATER_GARDEN_SPAWN);
    this.art.setAid(false);
    this.refreshSafeExits();
    this.shown.clear();
    this.hint = null;
    this.hintRemaining = 0;
    this.qaMessage = '';
    if (this.reach) this.setReach(WATER_GARDEN_SPAWN);
  }

  public closeQa(): void {
    this.traversal.clearStagedLoop();
    this.setReach(null);
    this.diagnostics.clear();
  }

  public advance(foot: WorldPoint, movement: MovementResult, realDt: number, simDt: number, interact: boolean, paused: boolean) {
    this.hintRemaining = Math.max(0, this.hintRemaining - realDt);
    if (this.hintRemaining === 0) this.hint = null;
    const traversal = this.traversal;
    const near = !paused && !traversal.isTransitioning ? traversal.contact(foot, movement) : null;
    const frame = paused ? traversal.getSnapshot().transition : traversal.step(simDt, foot, movement, near, interact);

    if (near && traversal.isWet && near.assessment.passability === 'blocked') {
      this.show('smooth', 'Hier finden die Pfoten keinen Halt. Schwimme am Rand weiter.');
    }
    if (frame?.complete) {
      if (frame.clip === 'water_enter') {
        this.show('first-swim', 'Igel können schwimmen. Wo geht es zurück an Land?');
      } else if (frame.clip === 'water_exit') {
        if (frame.aidUsed) this.show('ramp', 'Die raue Rampe gibt den Pfoten Halt bis ans Ufer.');
        else this.show('bank', 'An diesem Ufer findet der Igel wieder festen Boden.');
      }
    }
    const water = traversal.getSnapshot();
    const ready = !frame && traversal.isWet && near?.plan &&
      (near.assessment.interaction === 'inspect' || near.assessment.interaction === 'interact');
    const label = near?.assessment.interaction === 'inspect' ? 'Halt suchen' : 'Rausklettern';
    const promptText = frame && !frame.complete ? CLIP_LABELS[frame.clip] + ' …' : ready ? `F · ${label}` : null;
    const context: ForagingInteractUiState = {
      promptText, promptClickable: Boolean(ready), touchLabel: ready ? label : 'Interagieren',
      touchEnabled: Boolean(ready), isReady: Boolean(ready)
    };
    return { frame, water, context };
  }

  public render(foot: WorldPoint, seconds: number, qa: boolean): void {
    const state = this.traversal.getSnapshot();
    this.art.update(seconds, foot, state);
    const g = this.diagnostics;
    g.clear();
    if (!qa || !this.showColliders) return;

    const bounds = WATER_GARDEN_BOUNDS;
    g.lineStyle(1, 0x84a396, 0.75).strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    for (const body of WATER_BODIES) {
      const b = body.geometry;
      g.fillStyle(0x70bad8, 0.08).fillRect(b.x, b.y, b.width, b.height);
      const safe = this.safeExitIds.get(body.id);
      for (const shore of body.shores) {
        const r = shore.geometry;
        const color = safe?.has(shore.id) ? 0x8cee9b : 0xf89987;
        g.lineStyle(1, color, 0.95).strokeRect(r.x, r.y, r.width, r.height);
        g.fillStyle(color, 0.31).fillRect(r.x, r.y, r.width, r.height);
      }
    }
    const { x, y, width, height } = this.footprint;
    g.lineStyle(1, 0xa7e6ff, 0.95).strokeRect(foot.x + x, foot.y + y, width, height);
    g.fillStyle(0xffeacf, 1).fillRect(foot.x - 1, foot.y - 1, 3, 3);
    const plan = state.transition?.plan ?? this.traversal.lastTransition?.plan;
    if (plan) {
      g.lineStyle(1, 0xffe99e, 1).lineBetween(plan.start.x, plan.start.y, plan.end.x, plan.end.y);
      g.strokeCircle(plan.start.x, plan.start.y, 3);
      g.lineStyle(1, 0x8cee9b, 1).strokeCircle(plan.end.x, plan.end.y, 4);
    }
  }

  public telemetry(foot: WorldPoint, paused: boolean, slowMo: GameplaySlowMoPreset): BarrierQaTelemetry {
    const state = this.traversal.getSnapshot();
    const exits = this.safeExitIds.get(this.station)?.size ?? 0;
    const selectedBody = WATER_BODIES.find(body => body.id === this.station);
    const risk = selectedBody?.riskType === 'entrapment' ? 'Steilrand · Fallenrisiko' : 'Flachufer';
    const activeShore = state.transition?.plan.barrierId ?? this.traversal.lastTransition?.plan.barrierId;
    const reading = activeShore ? this.traversal.assessExit(activeShore) : null;
    const details = [
      `${state.state} · ${state.facing.toUpperCase()} · ${state.speed.toFixed(0)} / ${WATER_SPEED} px/s`,
      state.clip ? `${state.clip}_${state.facing} · Frame ${state.frameIndex + 1}/${WATER_TIMING[state.clip].durationsMs.length}` : '',
      `Anker ${foot.x.toFixed(1)}, ${foot.y.toFixed(1)} · Eintauchen ${Math.round(state.immersion * 100)} %`,
      `${risk} · ${exits} ${exits === 1 ? 'sichere Ausstiegsstelle' : 'sichere Ausstiegsstellen'}`,
      this.station === WATER_AID_BODY ? `Nachrüstbare Rampe ${this.traversal.hasAid ? 'aktiv' : 'aus'}` : '',
      reading ? `Letztes Ufer am Ausstieg · ${reading.heightCm} cm · Grip ${reading.surfaceGrip.toFixed(2)} · ${reading.slope}°` : '',
      this.reach ? 'Türkis erreichbar · Grün Ausstieg · Koralle gesperrt' : '',
      this.qaMessage
    ].filter(Boolean).join('\n');
    return { details, paused, slowMo, reachable: this.reach !== null, overrideLabel: this.traversal.hasAid ? 'Rampe abbauen' : 'Rampe einsetzen' };
  }

  public transitionDepth(frame: WaterTransition): number | null {
    if (frame.clip === 'swim_blocked' || frame.frameIndex === 0 || frame.complete) return null;
    const r = this.traversal.barriers.getCollisionRects(frame.plan.barrierId)[0];
    return r ? r.y + r.height + 0.1 : null;
  }

  private refreshSafeExits(): void {
    for (const body of WATER_BODIES) {
      this.safeExitIds.set(body.id, new Set(this.traversal.safeExits(body.id).map(exit => exit.id)));
    }
  }

  private setReach(from: WorldPoint | null): void {
    this.area.clear();
    this.reach = from ? this.traversal.barriers.reachableFrom(from) : null;
    if (!this.reach) return;
    this.area.fillStyle(0x74ddc3, 0.28);
    for (const cell of this.reach.cells) this.area.fillRect(cell.x - 2, cell.y - 2, 4, 4);
  }

  private show(key: string, message: string): void {
    if (this.shown.has(key)) return;
    this.shown.add(key);
    this.hint = message;
    this.hintRemaining = 4;
  }
}
