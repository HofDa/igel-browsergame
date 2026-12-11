import type * as Phaser from 'phaser';
import { OwlGardenArt } from '../art/OwlGardenArt';
import type { BarrierQaOptions, BarrierQaTelemetry, GameplaySlowMoPreset } from '../art/GameplayQaPanel';
import type { Direction8 } from '../config/gameConfig';
import { OWL_BARRIERS, OWL_COVERS, OWL_FOOD, OWL_GARDEN_BOUNDS, OWL_GARDEN_GOAL,
  OWL_GARDEN_START, OWL_LEAVES, OWL_PERCHES, OWL_PROFILE } from '../config/owlGarden';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { BarrierSystem } from '../systems/BarrierSystem';
import { ClimbController } from '../systems/ClimbController';
import { HabitatCoverSystem, pointInHabitatRect } from '../systems/HabitatCoverSystem';
import { PredatorController } from '../systems/PredatorController';
import type { AnimalNoise } from '../systems/PredatorPerceptionSystem';
import type { PredatorGardenMode, PredatorSceneHooks } from './PredatorGardenMode';

interface PendingNoise extends AnimalNoise { remaining: number }

export class OwlGardenMode implements PredatorGardenMode {
  public readonly kind = 'owl';
  public readonly start = OWL_GARDEN_START;
  public readonly startFacing: Direction8 = 'e';
  public readonly bounds = OWL_GARDEN_BOUNDS;
  public readonly food = OWL_FOOD;
  public readonly habitat = new HabitatCoverSystem(OWL_COVERS);
  public readonly predator = new PredatorController(this.habitat, OWL_PERCHES, OWL_PROFILE);
  public readonly climb = new ClimbController();
  public readonly barriers: BarrierSystem;
  public readonly solids = OWL_COVERS.flatMap(item => item.groundSolid ? [item.groundSolid] : []);
  private readonly art: OwlGardenArt;
  private readonly debug: Phaser.GameObjects.Graphics;
  private readonly routes: Phaser.GameObjects.Graphics;
  private previous: WorldPoint = { ...OWL_GARDEN_START };
  private sounds: PendingNoise[] = [];
  private stepCooldown = 0;
  private overlays = { perception: true, cover: true, routes: false };
  private selectedCover = OWL_COVERS[0]!.id;
  private hint: string | null = 'Finde Nahrung und erreiche das Zielversteck.';
  private hintTimer = 4;
  private foundCover = false;
  private needsFood = false;
  public completed = false;
  public checkpointReturns = 0;

  constructor(scene: Phaser.Scene, footprint: WorldRect) {
    this.barriers = new BarrierSystem(OWL_BARRIERS, footprint, OWL_GARDEN_BOUNDS, this.solids);
    this.art = new OwlGardenArt(scene);
    this.routes = scene.add.graphics().setDepth(-902);
    this.debug = scene.add.graphics().setDepth(2901);
  }

  public options({ foot }: PredatorSceneHooks): BarrierQaOptions {
    return {
      variant: 'owl',
      stations: OWL_COVERS.map(({ id, label }) => ({ id, label })),
      onSelect: id => { this.selectedCover = id; },
      onSelectDirection: () => {},
      onStart: () => this.predator.stageAttack(foot()),
      onOverride: () => {
        this.habitat.setEnabled(this.selectedCover, !this.habitat.isEnabled(this.selectedCover));
        this.paintRoutes();
      },
      onReach: () => {
        this.overlays.routes = !this.overlays.routes;
        this.paintRoutes();
      },
      owl: {
        alarm: () => this.predator.investigate(foot()),
        switchPerch: () => this.predator.switchPerch(),
        showPerception: () => { this.overlays.perception = !this.overlays.perception; },
        showCover: () => { this.overlays.cover = !this.overlays.cover; },
        setSight: value => { this.predator.profile.sightRange = value; this.paintRoutes(); },
        setHearing: value => { this.predator.profile.hearingRange = value; },
        setFieldOfView: value => { this.predator.profile.fieldOfView = value; }
      }
    };
  }

  public reset(): void {
    this.habitat.reset();
    this.predator.reset();
    this.checkpoint();
    this.completed = false;
    this.checkpointReturns = 0;
    this.foundCover = this.needsFood = false;
    this.show('Finde Nahrung und erreiche das Zielversteck.');
    this.paintRoutes();
  }

  public checkpoint(): void {
    this.climb.reset();
    this.sounds = [];
    this.stepCooldown = 0;
    this.syncFoot(OWL_GARDEN_START);
  }

  public syncFoot(foot: WorldPoint): void { this.previous = { ...foot }; }

  public closeQa(): void {
    this.debug.clear();
    this.routes.clear();
    this.overlays.routes = false;
  }

  public rustle(point: WorldPoint, kind: AnimalNoise['kind'], intensity: number): void {
    this.sounds.push({ point: { ...point }, intensity, kind, remaining: 0.22 });
  }

  /** Returns true when the scene must move its existing player body to the checkpoint. */
  public advance(foot: WorldPoint, collected: number, seconds: number, realSeconds: number): boolean {
    this.hintTimer = Math.max(0, this.hintTimer - realSeconds);
    if (this.hintTimer === 0) this.hint = null;
    if (seconds <= 0) return false;
    const velocity = { x: (foot.x - this.previous.x) / seconds, y: (foot.y - this.previous.y) / seconds };
    this.syncFoot(foot);
    const speed = Math.hypot(velocity.x, velocity.y);
    this.stepCooldown -= seconds;
    if (speed > 24 && this.stepCooldown <= 0) {
      if (pointInHabitatRect(foot, OWL_LEAVES)) this.rustle(foot, 'leaves', .94);
      else if (speed >= 85) this.rustle(foot, 'running', Math.min(.8, speed / 150));
      this.stepCooldown = .24;
    }
    const outcome = this.predator.update(seconds, { position: foot, velocity, noises: this.sounds });
    this.sounds = this.sounds.filter(event => {
      event.remaining -= seconds;
      return event.remaining > 0;
    });
    if (outcome === 'hit') {
      this.checkpointReturns++;
      this.checkpoint();
      this.show('Auf offenen Flächen bist du leichter zu entdecken.');
      return true;
    }
    if (outcome === 'covered' && !this.foundCover) {
      this.foundCover = true;
      this.show('Unter dichten Zweigen bist du vor dem Anflug geschützt.');
    }
    if (!this.completed && pointInHabitatRect(foot, OWL_GARDEN_GOAL)) {
      if (collected > 0) {
        this.completed = true;
        this.show('Ziel erreicht. Du hast Nahrung und einen geschützten Rückzugsort gefunden.');
      } else if (!this.needsFood) {
        this.needsFood = true;
        this.show('Hier bist du geschützt. Finde noch eine Nahrungsquelle.');
      }
    }
    return false;
  }

  public get message(): string | null { return this.hint; }

  public hudTitle(collected: number): string {
    return this.completed ? 'Offene Wiese · Ziel erreicht' : `Offene Wiese · Beute ${Math.min(1, collected)}/1`;
  }

  public render(foot: WorldPoint, qa: boolean): void {
    const data = this.predator.snapshot();
    this.art.draw(data);
    this.debug.clear();
    if (!qa) return;
    const g = this.debug;
    if (this.overlays.cover) {
      for (const cover of OWL_COVERS) {
        if (!this.habitat.isEnabled(cover.id)) continue;
        const r = cover.geometry;
        const color = cover.groundAccessibility === 'refuge' ? 0x6ae2b6
          : cover.overheadProtection >= .8 ? 0xa4ce7b : 0xe8ce78;
        g.fillStyle(color, .19).fillRect(r.x, r.y, r.width, r.height);
        g.lineStyle(1, color, .9).strokeRect(r.x, r.y, r.width, r.height);
        if (cover.overheadProtection >= .8) {
          g.lineStyle(1, 0x7ed3dd, .95).lineBetween(r.x, r.y + 2, r.x + r.width, r.y + 2);
        }
      }
      g.lineStyle(1, 0xe2a370, .85);
      for (const b of this.barriers.getCollisionRects()) g.strokeRect(b.x, b.y, b.width, b.height);
    }
    if (!this.overlays.perception) return;

    const { x, y } = data.position;
    const cone = this.predator.profile.fieldOfView * Math.PI / 360;
    const range = this.predator.profile.sightRange;
    g.fillStyle(0xf4d676, .12).lineStyle(1, 0xffd673, .62).beginPath();
    g.moveTo(x, y);
    for (let i = 0; i <= 30; i++) {
      const a = data.heading - cone + i / 30 * cone * 2;
      g.lineTo(x + Math.cos(a) * range, y + Math.sin(a) * range);
    }
    g.closePath().fillPath().strokePath();
    g.lineStyle(1, 0x8fd6ec, .68).strokeCircle(x, y, this.predator.profile.hearingRange);
    g.lineStyle(1, data.reading?.visible ? 0x9dfaa1 : 0xd09787, .75).lineBetween(x, y, foot.x, foot.y);
    for (const hit of data.reading?.line.hits ?? []) g.lineStyle(1, 0xfa9273, .92).strokeCircle(hit.at.x, hit.at.y, 3);
    if (data.heardArea) {
      const area = this.predator.profile.soundCellSize;
      g.lineStyle(1, 0xbaaceb, .9).strokeRect(data.heardArea.x - area / 2, data.heardArea.y - area / 2, area, area);
    }
    if (data.lastSeen) g.lineStyle(1, 0xf6e9ab, 1).strokeCircle(data.lastSeen.x, data.lastSeen.y, 4);
    if (data.attackAim && data.attackOrigin) {
      g.lineStyle(1, 0xe7997c, 1).lineBetween(data.attackOrigin.x, data.attackOrigin.y, data.attackAim.x, data.attackAim.y);
      g.strokeCircle(data.attackAim.x, data.attackAim.y, 6);
    }
  }

  public telemetry(paused: boolean, slowMo: GameplaySlowMoPreset): BarrierQaTelemetry {
    const data = this.predator.snapshot();
    const coords = (point: WorldPoint | null): string => point ? `${Math.round(point.x)},${Math.round(point.y)}` : '–';
    const cover = OWL_COVERS.find(item => item.id === this.selectedCover);
    const power = (value: number | undefined): string => (value ?? 0).toFixed(2);
    const windup = data.state === 'targeting' ? Math.max(0, this.predator.profile.prepareSeconds - data.stateSeconds) : 0;
    return {
      paused, slowMo, reachable: this.overlays.routes,
      overrideLabel: this.habitat.isEnabled(this.selectedCover) ? 'Deckungswirkung aus' : 'Deckungswirkung an',
      sightRange: this.predator.profile.sightRange,
      hearingRange: this.predator.profile.hearingRange,
      fieldOfView: this.predator.profile.fieldOfView,
      details: [
        `${data.state} · ${data.perch.id} · ${coords(data.position)} · Höhe ${Math.round(data.height)}`,
        `Blick ${Math.round((data.heading * 180 / Math.PI + 360) % 360)}° · Aufmerksamkeit ${power(data.attention)}`,
        `Sicht ${power(data.reading?.visual)} · Hören ${power(data.reading?.hearing)} · kombiniert ${power(data.reading?.combined)}`,
        `Sichtlinie ${power(data.reading?.line.transmission)} · ${data.reading?.line.hits.map(hit => hit.cover.label).join(', ') || 'frei'}`,
        `Zuletzt gesehen ${coords(data.lastSeen)} · Hörfeld ${coords(data.heardArea)}`,
        `Anflug ${coords(data.attackAim)} · Vorbereitung ${windup.toFixed(2)} s`,
        `Cooldown ${data.cooldown.toFixed(2)} s · Zustand ${data.stateSeconds.toFixed(2)} s`,
        data.outcome ? `Ausgang · ${{ covered: 'Deckung', evaded: 'ausgewichen', hit: 'Checkpoint' }[data.outcome]}` : '',
        cover ? `${cover.label} · Sicht ${cover.visualOcclusion} · Dach ${cover.overheadProtection}` : '',
        this.overlays.routes ? 'Blaugrün erreichbar · Koralle exponiert · Cyan Überdachung' : ''
      ].filter(Boolean).join('\n')
    };
  }

  public state(): Record<string, unknown> {
    return { ...this.predator.snapshot(), config: { ...this.predator.profile } };
  }

  private paintRoutes(): void {
    this.routes.clear();
    if (!this.overlays.routes) return;
    const cells = this.barriers.reachableFrom(OWL_GARDEN_START, { gridStep: 5 }).cells;
    const perch = this.predator.perch;
    for (const cell of cells) {
      const covered = this.habitat.protectionAt(cell) >= .8;
      const exposed = !covered && Math.hypot(cell.x - perch.position.x, cell.y - perch.position.y) <=
        this.predator.profile.sightRange && this.habitat.sight(perch.position, cell, perch.height).transmission > .56;
      this.routes.fillStyle(exposed ? 0xcd786b : 0x79c3aa, exposed ? .24 : .21)
        .fillRect(cell.x - 2, cell.y - 2, 4, 4);
    }
  }

  private show(hint: string): void {
    this.hint = hint;
    this.hintTimer = 4.5;
  }
}
