import type * as Phaser from 'phaser';
import type { BarrierQaOptions, BarrierQaTelemetry, GameplaySlowMoPreset } from '../art/GameplayQaPanel';
import type { GardenScenery } from '../art/gardenScenery';
import { clipFrames, type GroundSpecies } from '../art/groundPredatorAnimation';
import { GroundPredatorSprite } from '../art/GroundPredatorSprite';
import type { Direction8 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import type { BarrierSystem } from '../systems/BarrierSystem';
import { ClimbController } from '../systems/ClimbController';
import {
  GroundPredatorController, type GroundPredatorOutcome, type GroundPredatorProfile, type GroundPredatorRoute,
  type GroundPredatorState
} from '../systems/GroundPredatorController';
import { HabitatCoverSystem, pointInHabitatRect, type HabitatCover } from '../systems/HabitatCoverSystem';
import type { PredatorNavigator } from '../systems/PredatorNavigator';
import type { AnimalNoise } from '../systems/PredatorPerceptionSystem';
import type { HiddenFoodSourceDef } from '../systems/ScentDetectionSystem';
import type { HedgehogStatus, PredatorGardenMode, PredatorSceneHooks } from './PredatorGardenMode';

interface PendingNoise extends AnimalNoise { remaining: number }

const DIRECTIONS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

export const GROUND_QA_STATES: readonly { id: GroundPredatorState; label: string }[] = [
  { id: 'idle', label: 'Idle' }, { id: 'resting', label: 'Ruhen' }, { id: 'patrol', label: 'Patrouille' },
  { id: 'sniffing', label: 'Schnüffeln' }, { id: 'digging', label: 'Graben' }, { id: 'listening', label: 'Lauschen' },
  { id: 'investigating', label: 'Untersuchen (Igel)' }, { id: 'alert', label: 'Alarm (Igel)' },
  { id: 'approaching', label: 'Annähern (Igel)' }, { id: 'chasing', label: 'Verfolgen (Igel)' },
  { id: 'searching', label: 'Suchen (Igel)' }, { id: 'disengaging', label: 'Abbrechen' }
];

const STATE_LABEL: Record<GroundPredatorState, string> = {
  idle: 'Idle', resting: 'Ruhen', patrol: 'Patrouille', sniffing: 'Schnüffeln', digging: 'Graben', listening: 'Lauschen',
  investigating: 'Untersuchen', alert: 'Alarm', approaching: 'Annähern', chasing: 'Verfolgen', attacking: 'Angriff',
  searching: 'Suchen', inspecting: 'Eingerollten Igel prüfen', disengaging: 'Abbrechen'
};

/** Everything that makes one ground predator garden (fox v8.1, badger v8.2). */
export interface GroundGardenDefinition {
  kind: 'fox' | 'badger';
  /** German name of the animal, used in QA labels. */
  animal: string;
  title: string;
  qaVariant: 'fox' | 'badger';
  bounds: WorldRect;
  start: WorldPoint;
  startFacing: Direction8;
  goal: WorldRect;
  covers: readonly HabitatCover[];
  food: readonly HiddenFoodSourceDef[];
  leaves: readonly WorldRect[];
  solids: readonly WorldRect[];
  jumpWalls: readonly WorldRect[];
  route: GroundPredatorRoute;
  profile: GroundPredatorProfile;
  qaPoints: readonly { id: string; label: string; point: WorldPoint }[];
  species: GroundSpecies;
  /** Other species offered in the QA size comparison. */
  companion: GroundSpecies;
  shadowWidth: number;
  /** Height of the hop over `jumpWalls` (fox jumps, badger clambers). */
  hopPx: number;
  createNavigator(habitat: HabitatCoverSystem): PredatorNavigator;
  createHedgehogBarriers(footprint: WorldRect): BarrierSystem;
  createScenery(scene: Phaser.Scene): GardenScenery;
  hints: {
    intro: string;
    hit: string;
    seen: string;
    goal: string;
    needFood: string;
    outcomes: Partial<Record<GroundPredatorOutcome, string>>;
  };
}

/**
 * Shared garden mode for ground predators. It feeds the hedgehog's movement noises and scent
 * into the GroundPredatorController, applies the checkpoint, and provides hints and the QA panel.
 */
export class GroundPredatorGardenMode implements PredatorGardenMode {
  public readonly kind: 'fox' | 'badger';
  public readonly start: WorldPoint;
  public readonly startFacing: Direction8;
  public readonly bounds: WorldRect;
  public readonly food: readonly HiddenFoodSourceDef[];
  public readonly habitat: HabitatCoverSystem;
  public readonly climb = new ClimbController();
  public readonly barriers: BarrierSystem;
  public readonly solids: readonly WorldRect[];
  public readonly predator: GroundPredatorController;
  public navigator: PredatorNavigator;
  public readonly sprite: GroundPredatorSprite;
  private readonly scenery: GardenScenery;
  private readonly debug: Phaser.GameObjects.Graphics;
  private readonly routes: Phaser.GameObjects.Graphics;
  private hooks: PredatorSceneHooks | null = null;
  private previous: WorldPoint;
  private sounds: PendingNoise[] = [];
  private stepCooldown = 0;
  private overlays = { perception: true, routes: true, cover: true, walkable: false };
  private selectedCover: string;
  private selectedState: GroundPredatorState = 'patrol';
  private selectedPoint: string;
  private selectedClip: string;
  private selectedDirection: Direction8 = 's';
  private hint: string | null;
  private hintTimer = 5;
  private shown = new Set<string>();
  private needsFood = false;
  private curlTest = 0;
  private qaCurled = false;
  private frameOffset = 0;
  public completed = false;
  public checkpointReturns = 0;
  public lastOutcome: GroundPredatorOutcome | null = null;

  constructor(scene: Phaser.Scene, footprint: WorldRect, protected readonly definition: GroundGardenDefinition) {
    const d = definition;
    this.kind = d.kind;
    this.start = d.start;
    this.startFacing = d.startFacing;
    this.bounds = d.bounds;
    this.food = d.food;
    this.solids = d.solids;
    this.habitat = new HabitatCoverSystem(d.covers);
    this.barriers = d.createHedgehogBarriers(footprint);
    this.navigator = d.createNavigator(this.habitat);
    this.predator = new GroundPredatorController(this.habitat, this.navigator, d.route, d.profile);
    this.scenery = d.createScenery(scene);
    this.sprite = new GroundPredatorSprite(scene, d.species, d.jumpWalls, d.shadowWidth, d.hopPx);
    this.routes = scene.add.graphics().setDepth(-902);
    this.debug = scene.add.graphics().setDepth(2901);
    this.previous = { ...d.start };
    this.selectedCover = d.covers[1]?.id ?? d.covers[0]!.id;
    this.selectedPoint = d.qaPoints[0]!.id;
    this.selectedClip = `${d.species.prefix}_walk`;
    this.hint = d.hints.intro;
  }

  private rebuildNavigator(): void {
    this.navigator = this.definition.createNavigator(this.habitat);
    this.predator.setNavigator(this.navigator);
  }

  public options(hooks: PredatorSceneHooks): BarrierQaOptions {
    this.hooks = hooks;
    this.sprite.loadSheet = hooks.loadSheet ?? null;
    const d = this.definition;
    const foot = hooks.foot;
    const near = (distance: number): WorldPoint => {
      const f = foot();
      const at = this.predator.snapshot().position;
      const len = Math.hypot(at.x - f.x, at.y - f.y) || 1;
      for (const scale of [1, .8, .6, -1, -.8]) {
        const p = { x: f.x + (at.x - f.x) / len * distance * scale, y: f.y + (at.y - f.y) / len * distance * scale };
        if (this.navigator.canStand(p)) return p;
      }
      return at;
    };
    const faceFoot = (from: WorldPoint): number => Math.atan2(foot().y - from.y, foot().x - from.x);
    const preview = this.sprite.preview;
    return {
      variant: d.qaVariant,
      stations: d.covers.map(({ id, label }) => ({ id, label })),
      onSelect: id => { this.selectedCover = id; },
      onSelectDirection: () => {},
      onStart: () => {
        const at = near(30);
        this.predator.place(at, faceFoot(at));
        this.predator.force('attacking', foot());
      },
      onOverride: () => {
        this.habitat.setEnabled(this.selectedCover, !this.habitat.isEnabled(this.selectedCover));
        this.rebuildNavigator();
        this.paintRoutes();
      },
      onReach: () => {
        this.overlays.walkable = !this.overlays.walkable;
        this.paintRoutes();
      },
      ground: {
        animal: d.animal,
        defaults: { sight: d.profile.sightRange, fieldOfView: d.profile.fieldOfView, hearing: d.profile.hearingRange,
          smell: d.profile.smellRange },
        states: GROUND_QA_STATES,
        points: [...d.qaPoints.map(({ id, label }) => ({ id, label })), { id: 'hedgehog', label: 'Beim Igel (70 px)' }],
        clips: d.species.sheet.animations.map(({ name }) => ({ id: name, label: name.replace(`${d.species.prefix}_`, '') })),
        directions: DIRECTIONS.map(id => ({ id, label: id.toUpperCase() })),
        selectState: id => { this.selectedState = id as GroundPredatorState; },
        triggerState: () => this.predator.force(this.selectedState, foot()),
        selectPoint: id => { this.selectedPoint = id; },
        place: () => {
          const fixed = d.qaPoints.find(point => point.id === this.selectedPoint)?.point;
          const at = fixed ?? near(70);
          this.predator.place(at, faceFoot(at));
          this.paintRoutes();
        },
        curlTest: () => this.startCurlTest(),
        abort: () => this.predator.abortHunt(),
        togglePatrol: () => { this.predator.channels.patrol = !this.predator.channels.patrol; },
        toggleChannel: channel => { this.predator.channels[channel] = !this.predator.channels[channel]; },
        showPerception: () => { this.overlays.perception = !this.overlays.perception; },
        showRoutes: () => { this.overlays.routes = !this.overlays.routes; },
        showCover: () => { this.overlays.cover = !this.overlays.cover; },
        selectClip: id => { this.selectedClip = id; if (preview.clip) preview.clip = id; },
        selectDirection: id => { this.selectedDirection = id as Direction8; if (preview.direction) preview.direction = this.selectedDirection; },
        togglePreview: () => {
          const on = preview.clip === null;
          preview.clip = on ? this.selectedClip : null;
          preview.direction = on ? this.selectedDirection : null;
        },
        toggleCompare: () => { preview.compare = !preview.compare; },
        toggleSize: () => { preview.sizeCompanion = preview.sizeCompanion ? null : d.companion; },
        setSight: value => { this.predator.profile.sightRange = value; },
        setHearing: value => { this.predator.profile.hearingRange = value; },
        setFieldOfView: value => { this.predator.profile.fieldOfView = value; },
        setSmell: value => { this.predator.profile.smellRange = value; }
      }
    };
  }

  /** QA only: the hedgehog rolls up (v7.2) and the predator is staged to examine it. */
  public startCurlTest(): void {
    if (!this.hooks?.setQaCurl) return;
    const foot = this.hooks.foot();
    this.hooks.setQaCurl(true);
    this.qaCurled = true;
    this.curlTest = 12;
    const at = this.predator.snapshot().position;
    if (Math.hypot(at.x - foot.x, at.y - foot.y) > 90) {
      const spot = [{ x: 70, y: 0 }, { x: -70, y: 0 }, { x: 0, y: 60 }, { x: 0, y: -60 }]
        .map(o => ({ x: foot.x + o.x, y: foot.y + o.y })).find(p => this.navigator.canStand(p));
      if (spot) this.predator.place(spot, Math.atan2(foot.y - spot.y, foot.x - spot.x));
    }
    this.predator.force('inspecting', foot);
  }

  public reset(): void {
    this.habitat.reset();
    this.rebuildNavigator();
    this.predator.reset();
    this.releaseCurl();
    Object.assign(this.sprite.preview, { clip: null, direction: null, compare: false, sizeCompanion: null });
    this.checkpoint();
    this.completed = false;
    this.checkpointReturns = 0;
    this.needsFood = false;
    this.lastOutcome = null;
    this.shown.clear();
    this.show(this.definition.hints.intro);
    this.paintRoutes();
  }

  public checkpoint(): void {
    this.climb.reset();
    this.sounds = [];
    this.stepCooldown = 0;
    this.syncFoot(this.definition.start);
  }

  public syncFoot(foot: WorldPoint): void { this.previous = { ...foot }; }

  public closeQa(): void {
    this.debug.clear();
    this.routes.clear();
    this.overlays.walkable = false;
    this.releaseCurl();
    this.frameOffset = 0;
    Object.assign(this.sprite.preview, { clip: null, direction: null, compare: false, sizeCompanion: null });
  }

  public stepFrame(delta: -1 | 1): void { this.frameOffset += delta; }

  public rustle(point: WorldPoint, kind: AnimalNoise['kind'], intensity: number): void {
    this.sounds.push({ point: { ...point }, intensity, kind, remaining: 0.22 });
  }

  public advance(foot: WorldPoint, collected: number, seconds: number, realSeconds: number,
    hedgehog: HedgehogStatus): boolean {
    const d = this.definition;
    this.hintTimer = Math.max(0, this.hintTimer - realSeconds);
    if (this.hintTimer === 0) this.hint = null;
    if (seconds <= 0) return false;
    this.frameOffset = 0;
    const velocity = { x: (foot.x - this.previous.x) / seconds, y: (foot.y - this.previous.y) / seconds };
    this.syncFoot(foot);
    const speed = Math.hypot(velocity.x, velocity.y);
    this.stepCooldown -= seconds;
    if (speed > 24 && this.stepCooldown <= 0) {
      if (d.leaves.some(zone => pointInHabitatRect(foot, zone))) this.rustle(foot, 'leaves', .94);
      else if (speed >= 85) this.rustle(foot, 'running', Math.min(.8, speed / 150));
      this.stepCooldown = .24;
    }
    const outcome = this.predator.update(seconds, {
      position: foot, velocity, noises: this.sounds, scent: 1, curled: hedgehog.curled
    });
    this.sounds = this.sounds.filter(event => {
      event.remaining -= seconds;
      return event.remaining > 0;
    });
    if (this.curlTest > 0) {
      this.curlTest -= seconds;
      const data = this.predator.snapshot();
      const away = Math.hypot(data.position.x - foot.x, data.position.y - foot.y) > 70;
      if (this.curlTest <= 0 || (this.lastOutcome && data.state !== 'inspecting' && away)) this.releaseCurl();
    }
    if (outcome) this.lastOutcome = outcome;
    if (outcome === 'hit') {
      this.checkpointReturns++;
      this.releaseCurl();
      this.checkpoint();
      this.show(d.hints.hit);
      return true;
    }
    const text = outcome && d.hints.outcomes[outcome];
    if (outcome && text && !this.shown.has(outcome)) {
      this.shown.add(outcome);
      this.show(text);
    }
    const state = this.predator.snapshot().state;
    if ((state === 'alert' || state === 'approaching') && !this.shown.has('seen')) {
      this.shown.add('seen');
      this.show(d.hints.seen);
    }
    if (!this.completed && pointInHabitatRect(foot, d.goal)) {
      if (collected > 0) {
        this.completed = true;
        this.show(d.hints.goal);
      } else if (!this.needsFood) {
        this.needsFood = true;
        this.show(d.hints.needFood);
      }
    }
    return false;
  }

  public get message(): string | null { return this.hint; }

  public hudTitle(collected: number): string {
    return this.completed ? `${this.definition.title} · Ziel erreicht` : `${this.definition.title} · Nahrung ${Math.min(1, collected)}/1`;
  }

  public render(foot: WorldPoint, qa: boolean): void {
    const data = this.predator.snapshot();
    this.scenery.fade(foot);
    this.sprite.draw(data, this.predator.profile.attackSeconds, qa ? this.frameOffset : 0);
    this.debug.clear();
    if (!qa) return;
    const g = this.debug;
    const d = this.definition;
    if (this.overlays.cover) {
      for (const cover of d.covers) {
        if (!this.habitat.isEnabled(cover.id)) continue;
        const r = cover.geometry;
        const color = cover.groundAccessibility === 'refuge' ? 0x6ae2b6 : cover.visualOcclusion >= .8 ? 0xa4ce7b : 0xe8ce78;
        g.fillStyle(color, .14).fillRect(r.x, r.y, r.width, r.height);
        g.lineStyle(1, color, .85).strokeRect(r.x, r.y, r.width, r.height);
        const core = cover.predatorSolid;
        if (core) {
          g.lineStyle(1, 0x7ed3dd, .9).strokeRect(core.x, core.y, core.width, core.height);
          for (let x = core.x + 4; x < core.x + core.width; x += 8) g.lineBetween(x, core.y, x - 4, core.y + core.height);
        }
      }
      g.lineStyle(1, 0xe2a370, .85);
      for (const b of this.barriers.getCollisionRects()) g.strokeRect(b.x, b.y, b.width, b.height);
      for (const barrier of this.barriers.barriers) {
        const gap = this.barriers.getPassage(barrier.id);
        if (gap) g.lineStyle(2, 0x6ae2b6, 1).strokeRect(gap.x - 1, gap.y - 1, gap.width + 2, gap.height + 2);
      }
    }
    if (this.overlays.routes) {
      g.lineStyle(1, 0xb7c7ff, .45);
      for (const [a, b] of d.route.links) {
        const p = d.route.nodes[a]!;
        const q = d.route.nodes[b]!;
        g.lineBetween(p.x, p.y, q.x, q.y);
      }
      d.route.nodes.forEach((node, index) => {
        const dig = d.route.digNodes?.includes(index);
        g.fillStyle(index === data.patrolTarget ? 0xffffff : dig ? 0xc8a06a : 0xb7c7ff, .85).fillCircle(node.x, node.y, dig ? 3.5 : 2.5);
      });
      g.lineStyle(1, 0xffffff, .5).strokeCircle(d.route.rest.x, d.route.rest.y, 6);
      if (data.routeGoal) g.lineStyle(1, 0xffffff, .9).strokeCircle(data.routeGoal.x, data.routeGoal.y, 3);
      if (data.route.length > 0) {
        g.lineStyle(2, data.state === 'chasing' ? 0xff7b5c : 0x9ee6ff, .85).beginPath();
        g.moveTo(data.position.x, data.position.y);
        for (const point of data.route) g.lineTo(point.x, point.y);
        g.strokePath();
      }
      if (data.chaseOrigin) {
        g.lineStyle(1, 0xff7b5c, .9).strokeCircle(data.chaseOrigin.x, data.chaseOrigin.y, 4);
        g.lineBetween(data.chaseOrigin.x, data.chaseOrigin.y, data.position.x, data.position.y);
      }
    }
    if (!this.overlays.perception) return;
    const { x, y } = data.position;
    const p = this.predator.profile;
    const ch = this.predator.channels;
    if (ch.sight) {
      const cone = p.fieldOfView * Math.PI / 360;
      g.fillStyle(0xf4d676, .1).lineStyle(1, 0xffd673, .6).beginPath();
      g.moveTo(x, y);
      for (let i = 0; i <= 30; i++) {
        const a = data.heading - cone + i / 30 * cone * 2;
        g.lineTo(x + Math.cos(a) * p.sightRange, y + Math.sin(a) * p.sightRange);
      }
      g.closePath().fillPath().strokePath();
    }
    if (ch.hearing) g.lineStyle(1, 0x8fd6ec, .6).strokeCircle(x, y, p.hearingRange);
    if (ch.smell) g.lineStyle(1, 0xd6a3e8, .7).strokeCircle(x, y, p.smellRange);
    g.lineStyle(1, 0xff9e7a, .9).strokeCircle(x, y, p.attackRange);
    g.lineStyle(1, data.reading?.visible ? 0x9dfaa1 : 0xd09787, .75).lineBetween(x, y, foot.x, foot.y);
    for (const hit of data.reading?.line.hits ?? []) g.lineStyle(1, 0xfa9273, .92).strokeCircle(hit.at.x, hit.at.y, 3);
    if (data.suspect) {
      const s = p.soundCellSize;
      g.lineStyle(1, 0xbaaceb, .9).strokeRect(data.suspect.x - s / 2, data.suspect.y - s / 2, s, s);
    }
    if (data.reading?.smellArea) {
      const s = p.scentCellSize ?? 24;
      g.lineStyle(1, 0xd6a3e8, .9).strokeRect(data.reading.smellArea.x - s / 2, data.reading.smellArea.y - s / 2, s, s);
    }
    if (data.lastKnown) g.lineStyle(1, 0xf6e9ab, 1).strokeCircle(data.lastKnown.x, data.lastKnown.y, 4);
    g.fillStyle(0x1b2420, .8).fillRect(x - 16, y - 72, 32, 4);
    g.fillStyle(data.attention > .5 ? 0xff7b5c : 0xffd673, 1).fillRect(x - 16, y - 72, 32 * Math.min(1, data.attention), 4);
  }

  public telemetry(paused: boolean, slowMo: GameplaySlowMoPreset): BarrierQaTelemetry {
    const d = this.definition;
    const data = this.predator.snapshot();
    const p = this.predator.profile;
    const ch = this.predator.channels;
    const coords = (point: WorldPoint | null): string => point ? `${Math.round(point.x)},${Math.round(point.y)}` : '–';
    const power = (value: number | undefined): string => (value ?? 0).toFixed(2);
    const cover = d.covers.find(item => item.id === this.selectedCover);
    const foot = this.previous;
    const here = this.habitat.at(foot).map(item => item.label).join(', ') || 'offen';
    const frame = this.sprite.lastFrame;
    const deg = Math.round((data.heading * 180 / Math.PI + 360) % 360);
    const off = (on: boolean): string => on ? '' : ' (aus)';
    return {
      paused, slowMo, reachable: this.overlays.walkable,
      overrideLabel: this.habitat.isEnabled(this.selectedCover) ? 'Deckungswirkung aus' : 'Deckungswirkung an',
      sightRange: p.sightRange, hearingRange: p.hearingRange, fieldOfView: p.fieldOfView, smellRange: p.smellRange,
      channels: { ...ch },
      details: [
        `${STATE_LABEL[data.state]} (${data.state}) · ${data.stateSeconds.toFixed(2)} s · ${coords(data.position)}`,
        `Richtung ${deg}° · ${Math.round(data.speed)} px/s · Weg ${Math.round(data.travelled)} px${ch.patrol ? '' : ' · Patrouille gestoppt'}`,
        `Aufmerksamkeit ${power(data.attention)} · Sicht${off(ch.sight)} ${power(data.reading?.visual)} · ` +
          `Hören${off(ch.hearing)} ${power(data.reading?.hearing)} · Geruch${off(ch.smell)} ${power(data.reading?.smell)}`,
        `Sichtlinie ${power(data.reading?.line.transmission)} · ${data.reading?.line.hits.map(hit => hit.cover.label).join(', ') || 'frei'}`,
        `Zuletzt erkannt ${coords(data.lastKnown)} · Verdacht ${coords(data.suspect)}`,
        `Route ${data.route.length} Punkte · Ziel ${coords(data.routeGoal)} · Patrouille → ${data.patrolTarget}`,
        data.chaseOrigin || data.chaseSeconds > 0
          ? `Verfolgung ${data.chaseSeconds.toFixed(2)}/${p.chaseMaxSeconds} s · ${Math.round(data.chaseDistance)}/${p.chaseMaxDistance} px` : '',
        `Angriffe ${data.attackStarts} · Reichweite ${p.attackRange} px · Cooldown ${data.cooldown.toFixed(2)} s`,
        `Igel · ${here} · ${d.animal} kommt hin: ${this.habitat.predatorBlockedAt(foot) ? 'nein' : 'ja'}` +
          `${this.qaCurled ? ` · eingerollt (QA${p.curlProtects === false ? ', kein Schutz' : ''})` : ''}`,
        frame ? `Animation ${frame.tag} · Bild ${frame.frame + 1}/${clipFrames(d.species, frame.clip)}` +
          `${this.sprite.preview.clip ? ' · Vorschau' : ''}` : '',
        this.lastOutcome ? `Letzter Ausgang · ${this.lastOutcome}` : '',
        cover ? `${cover.label} · Sicht ${cover.visualOcclusion} · Sperrfläche ${cover.predatorSolid ? 'ja' : 'nein'}` +
          `${this.habitat.isEnabled(cover.id) ? '' : ' · AUS'}` : ''
      ].filter(Boolean).join('\n')
    };
  }

  public state(): Record<string, unknown> {
    return {
      ...this.predator.snapshot(), config: { ...this.predator.profile }, channels: { ...this.predator.channels },
      frame: this.sprite.lastFrame, lastOutcome: this.lastOutcome, qaCurled: this.qaCurled,
      blockedAtFoot: this.habitat.predatorBlockedAt(this.previous), preview: { ...this.sprite.preview,
        sizeCompanion: this.sprite.preview.sizeCompanion?.prefix ?? null }
    };
  }

  private releaseCurl(): void {
    if (!this.qaCurled) return;
    this.qaCurled = false;
    this.curlTest = 0;
    this.hooks?.setQaCurl?.(false);
  }

  private paintRoutes(): void {
    this.routes.clear();
    if (!this.overlays.walkable) return;
    for (const cell of this.navigator.walkable()) this.routes.fillStyle(0xcd786b, .22).fillRect(cell.x - 2, cell.y - 2, 4, 4);
    for (const cell of this.barriers.reachableFrom(this.definition.start, { gridStep: 8 }).cells) {
      this.routes.fillStyle(0x79c3aa, .3).fillRect(cell.x - 1, cell.y - 1, 3, 3);
    }
  }

  private show(hint: string): void {
    this.hint = hint;
    this.hintTimer = 4.5;
  }
}
