import { ALL_DIRECTIONS } from './artManifest';
import { HEARING_THRESHOLDS } from '../systems/HearingDetectionSystem';
import { HEARING_GARDEN, type HearingGardenQa } from '../systems/HearingGarden';
import type { Direction8 } from '../config/gameConfig';
import type {
  ForagingSequenceSnapshot,
  ForagingTransitionEntry
} from '../systems/ForagingSequenceController';
import type { HedgehogBehaviorSnapshot } from '../systems/HedgehogBehavior';
import type { HideoutType, ScentSourceEvaluation } from '../systems/ScentDetectionSystem';

export type GameplaySpeedPreset = 'slow' | 'normal' | 'fast';
export type GameplaySlowMoPreset = 1 | 0.5 | 0.25;
export type ForagingQaComparisonMode = 'v7_1' | 'v7_legacy';
export type GameplayTriggerKind =
  | 'idle'
  | 'sniff'
  | 'ambient_sniff'
  | 'look_around'
  | 'startled'
  | 'twitch';

export const GAMEPLAY_SPEED_PX: Readonly<Record<GameplaySpeedPreset, number>> = {
  slow: 48,
  normal: 98,
  fast: 140
};

export interface GameplayQaTelemetry {
  snapshot: HedgehogBehaviorSnapshot;
  speedPreset: GameplaySpeedPreset;
  targetSpeedPxPerSec: number;
  slowMo: GameplaySlowMoPreset;
  fps: number;
  dtMs: number;
  spriteVersion: 'blender' | 'opt' | 'orig';
  stridePxPerCycle: number;
  showAnchorOverlay: boolean;
  showSurfacePatch: boolean;
  showStepMarkers: boolean;
  autonomousEnabled: boolean;
  showScentDebug: boolean;
  hearing: (HearingGardenQa & { audioState: string }) | null;
  showHearingDebug: boolean;
  scentDiagnostics: readonly ScentSourceEvaluation[];
  activeCueCount: number;
  activeCueMaxTtl: number;
  forageProgress: { discovered: number; collected: number; total: number };
  selectedQaHideout: HideoutType;
  foragingMode: ForagingQaComparisonMode;
  qaPaused: boolean;
  forageSequence: ForagingSequenceSnapshot;
  forageTransitions: readonly ForagingTransitionEntry[];
}

export interface BarrierQaOptions {
  variant?: 'water' | 'owl' | 'fox' | 'badger';
  owl?: {
    alarm: () => void;
    switchPerch: () => void;
    showPerception: () => void;
    showCover: () => void;
    setSight: (value: number) => void;
    setHearing: (value: number) => void;
    setFieldOfView: (value: number) => void;
  };
  /** Ground predators (fox v8.1, badger v8.2). */
  ground?: {
    animal: string;
    defaults: { sight: number; fieldOfView: number; hearing: number; smell: number };
    states: readonly { id: string; label: string }[];
    points: readonly { id: string; label: string }[];
    clips: readonly { id: string; label: string }[];
    directions: readonly { id: string; label: string }[];
    togglePatrol: () => void;
    toggleChannel: (channel: 'sight' | 'hearing' | 'smell') => void;
    selectClip: (id: string) => void;
    selectDirection: (id: string) => void;
    togglePreview: () => void;
    toggleCompare: () => void;
    toggleSize: () => void;
    selectState: (id: string) => void;
    triggerState: () => void;
    selectPoint: (id: string) => void;
    place: () => void;
    curlTest: () => void;
    abort: () => void;
    showPerception: () => void;
    showRoutes: () => void;
    showCover: () => void;
    setSight: (value: number) => void;
    setHearing: (value: number) => void;
    setFieldOfView: (value: number) => void;
    setSmell: (value: number) => void;
  };
  modes?: readonly { id: string; label: string }[];
  onSelectMode?: (id: string) => void;
  onToggleGeometry?: () => void;
  stations: readonly { id: string; label: string }[];
  onSelect: (id: string) => void;
  onSelectDirection: (direction: Direction8) => void;
  onStart: () => void;
  onOverride: () => void;
  onReach: () => void;
}

export interface BarrierQaTelemetry {
  sightRange?: number;
  hearingRange?: number;
  fieldOfView?: number;
  smellRange?: number;
  channels?: { sight: boolean; hearing: boolean; smell: boolean; patrol: boolean };
  overrideLabel?: string;
  details: string;
  paused: boolean;
  reachable: boolean;
  slowMo: GameplaySlowMoPreset;
}

export interface GameplayQaPanelCallbacks {
  onDanger: (active: boolean) => void;
  onFacing: (dir: Direction8) => void;
  onDrawCurlComparison: (canvases: HTMLCanvasElement[], dir: Direction8) => void;
  onClose: () => void;
  onToggleHearingDebug: () => void;
  onHearingCommand: (command: HearingQaCommand) => void;
  onDogSpeed: (speed: number) => void;
  onSpeedPreset: (preset: GameplaySpeedPreset) => void;
  onSlowMo: (scale: GameplaySlowMoPreset) => void;
  onTriggerBehavior: (kind: GameplayTriggerKind) => void;
  onToggleAnchorOverlay: () => void;
  onToggleSurfacePatch: () => void;
  onToggleStepMarkers: () => void;
  onToggleAutonomous: () => void;
  onToggleSpriteVersion: () => void;
  onToggleScentDebug: () => void;
  onResetForagingGarden: () => void;
  onSelectQaHideout: (hideout: HideoutType) => void;
  onTriggerQaInvestigation: () => void;
  onReplayQaInvestigation: () => void;
  onToggleQaPause: () => void;
  onStepQaFrame: (delta: -1 | 1) => void;
  onToggleForagingMode: () => void;
  onPadDirection: (dx: number, dy: number) => void;
}

export type HearingQaCommand =
  | 'rustle_toggle'
  | 'rustle_now'
  | 'dog_toggle'
  | 'dog_approach'
  | 'dog_stop'
  | 'dog_retreat'
  | 'ranges'
  | 'mute';

const PAD_DIRECTIONS: ReadonlyArray<{
  dir: Direction8 | 'stop';
  label: string;
  dx: number;
  dy: number;
}> = [
  { dir: 'nw', label: '↖', dx: -1, dy: -1 },
  { dir: 'n', label: '↑', dx: 0, dy: -1 },
  { dir: 'ne', label: '↗', dx: 1, dy: -1 },
  { dir: 'w', label: '←', dx: -1, dy: 0 },
  { dir: 'stop', label: '•', dx: 0, dy: 0 },
  { dir: 'e', label: '→', dx: 1, dy: 0 },
  { dir: 'sw', label: '↙', dx: -1, dy: 1 },
  { dir: 's', label: '↓', dx: 0, dy: 1 },
  { dir: 'se', label: '↘', dx: 1, dy: 1 }
];

/**
 * Kompakter, nicht-blockierender HUD-Overlay-Modus für Gameplay-QA (Phase v6).
 *
 * Lässt die Spielfläche und Tastensteuerung vollständig frei, bietet Schnellzugriffe
 * für Geschwindigkeiten, Zeitlupe, Verhaltensauslösung, 8-Richtungs-Pad und Live-Telemetrie
 * ohne DOM-Layout-Thrashing.
 */
export class GameplayQaPanel {
  private root: HTMLDivElement | null = null;
  private bodyEl: HTMLDivElement | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private isOpen = false;
  private collapsed = false;
  private heldPadDir: Direction8 | null = null;

  private speedBtns = new Map<GameplaySpeedPreset, HTMLButtonElement>();
  private slowMoBtns = new Map<GameplaySlowMoPreset, HTMLButtonElement>();
  private anchorBtn!: HTMLButtonElement;
  private surfaceBtn!: HTMLButtonElement;
  private markersBtn!: HTMLButtonElement;
  private autoBtn!: HTMLButtonElement;
  private versionBtn!: HTMLButtonElement;
  private hearingTab!: HTMLButtonElement;
  private hearingSection!: HTMLDivElement;
  private hearingText!: HTMLPreElement;
  private hearingButtons = new Map<HearingQaCommand, HTMLButtonElement>();
  private dogSpeed!: HTMLInputElement;
  private lastHearingText = '';
  private scentBtn!: HTMLButtonElement;
  private collapseBtn!: HTMLButtonElement;
  private hideoutBtns = new Map<HideoutType, HTMLButtonElement>();
  private directionSelect!: HTMLSelectElement;
  private curlPreviews: HTMLCanvasElement[] = [];
  private comparisonSignature = '';
  private pauseBtn!: HTMLButtonElement;
  private modeBtn!: HTMLButtonElement;
  private seqFillEl!: HTMLDivElement;
  private seqRevealTickEl!: HTMLDivElement;
  private seqInfoEl!: HTMLDivElement;
  private scentSecEl!: HTMLDivElement;
  private scentDiagEl!: HTMLDivElement;

  private teleEls = new Map<string, HTMLElement>();
  private lastStrings = new Map<string, string>();
  private lastButtonSig = '';
  private lastForageSig = '';
  private lastScentSig = '';
  private barrierDetails: HTMLPreElement | null = null;
  private barrierReach: HTMLButtonElement | null = null;
  private owlSight: HTMLInputElement | null = null;
  private owlHearing: HTMLInputElement | null = null;
  private owlFieldOfView: HTMLInputElement | null = null;
  private foxSmell: HTMLInputElement | null = null;
  private channelBtns = new Map<string, HTMLButtonElement>();
  private barrierOverride: HTMLButtonElement | null = null;

  constructor(
    private readonly callbacks: GameplayQaPanelCallbacks,
    private readonly barrierOptions?: BarrierQaOptions
  ) {}

  public isOpened(): boolean {
    return this.isOpen;
  }

  public open(): void {
    if (this.isOpen) return;
    this.ensureDom();
    this.isOpen = true;
    if (this.root) this.root.style.display = 'flex';
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.releasePadHold();
    if (this.root) this.root.style.display = 'none';
  }

  public destroy(): void {
    this.releasePadHold();
    this.root?.remove();
    this.styleEl?.remove();
    this.root = null;
    this.styleEl = null;
  }

  public update(t: GameplayQaTelemetry): void {
    if (!this.isOpen || !this.root) return;
    const s = t.snapshot;
    this.updateHearing(t.hearing, t.showHearingDebug);

    this.directionSelect.value = s.visualFacing8;
    this.directionSelect.disabled = s.clip.startsWith('curl') || s.state === 'foraging';
    const comparison = t.spriteVersion + s.visualFacing8;
    if (comparison !== this.comparisonSignature) {
      this.callbacks.onDrawCurlComparison(this.curlPreviews, s.visualFacing8);
      this.comparisonSignature = comparison;
    }

    const sig = [
      t.speedPreset,
      t.slowMo,
      t.showAnchorOverlay,
      t.showSurfacePatch,
      t.showStepMarkers,
      t.autonomousEnabled,
      t.showScentDebug,
      t.spriteVersion,
      t.selectedQaHideout,
      t.foragingMode,
      t.qaPaused,
      this.collapsed
    ].join('|');

    if (sig !== this.lastButtonSig) {
      this.lastButtonSig = sig;
      for (const [k, btn] of this.speedBtns) btn.classList.toggle('active', k === t.speedPreset);
      for (const [k, btn] of this.slowMoBtns) btn.classList.toggle('active', k === t.slowMo);
      for (const [k, btn] of this.hideoutBtns) btn.classList.toggle('active', k === t.selectedQaHideout);
      this.anchorBtn.classList.toggle('active', t.showAnchorOverlay);
      this.surfaceBtn.classList.toggle('active', t.showSurfacePatch);
      this.markersBtn.classList.toggle('active', t.showStepMarkers);
      this.autoBtn.classList.toggle('active', t.autonomousEnabled);
      this.scentBtn.classList.toggle('active', t.showScentDebug);
      this.scentSecEl.style.display = t.showScentDebug ? 'flex' : 'none';
      this.versionBtn.textContent = `Sprite: ${{ blender: 'Blender', opt: 'v5 Opt', orig: 'v4 Orig' }[t.spriteVersion]}`;
      this.pauseBtn.textContent = t.qaPaused ? 'Weiter (P)' : 'Pause (P)';
      this.pauseBtn.classList.toggle('active', t.qaPaused);
      this.modeBtn.textContent =
        t.foragingMode === 'v7_1' ? 'Modus: v7.1 Sequenz' : 'Modus: v7 Sofort';
      this.modeBtn.classList.toggle('active', t.foragingMode === 'v7_1');
      this.collapseBtn.textContent = this.collapsed ? '+' : '–';
      if (this.bodyEl) {
        this.bodyEl.style.display = this.collapsed ? 'none' : 'flex';
      }
    }

    const fs = t.forageSequence;
    const recentTrans = t.forageTransitions
      .slice(-4)
      .map((tr) => `${tr.timeSec.toFixed(1)}s ${tr.hideoutType}: ${tr.from} -> ${tr.to} (${tr.reason})`)
      .join('\n');
    const forageSig = `${fs.active}|${fs.hideoutType}|${fs.clip}|${fs.frameIndex}|${Math.round(fs.elapsedSeconds * 1000)}|${fs.revealed}|${fs.paused}|${recentTrans}`;
    if (forageSig !== this.lastForageSig) {
      this.lastForageSig = forageSig;
      const pct = fs.active ? Math.round(fs.progress * 100) : 0;
      const revPct =
        fs.active && fs.totalDurationSeconds > 0
          ? Math.round((fs.revealAtSeconds / fs.totalDurationSeconds) * 100)
          : 60;
      this.seqFillEl.style.width = `${pct}%`;
      this.seqFillEl.style.background = fs.revealed ? '#f0ca6d' : '#73bd60';
      this.seqRevealTickEl.style.left = `${revPct}%`;
      this.seqRevealTickEl.style.display = fs.active ? 'block' : 'none';

      const headLine = fs.active
        ? `Clip: ${fs.clip} F${fs.frameIndex + 1}/${fs.frameCount} (${Math.round(fs.elapsedSeconds * 1000)}/${Math.round(fs.totalDurationSeconds * 1000)}ms)`
        : 'Sequenz inaktiv – Versteck wählen & Untersuchen';
      const revealLine = fs.active
        ? `Reveal @ ${Math.round(fs.revealAtSeconds * 1000)}ms · Status: ${fs.revealed ? 'ENTDECKT' : 'vor Reveal'}${fs.paused ? ' [PAUSE]' : ''}`
        : `Vorher/Nachher: ${t.foragingMode === 'v7_1' ? 'v7.1 Animation + Mikrohabitat' : 'v7 Sofort-Reveal'}`;
      this.seqInfoEl.textContent = recentTrans
        ? `${headLine}\n${revealLine}\n${recentTrans}`
        : `${headLine}\n${revealLine}`;
    }

    if (t.showScentDebug) {
      const diagLines = t.scentDiagnostics.map((d) => {
        const shortName =
          d.hideoutType === 'leaf_litter'
            ? 'Laub'
            : d.hideoutType === 'moist_soil'
              ? 'Erde'
              : 'Holz';
        const st =
          d.status === 'hidden'
            ? 'verb'
            : d.status === 'localized'
              ? 'lok'
              : d.status === 'discovered'
                ? 'entd'
                : 'ges';
        return `${shortName}[${st}] ${Math.round(d.distance)}px ${Math.round(d.angleDeg)}° s=${d.signalStrength.toFixed(2)}(${d.band})`;
      });
      const summary = `Fund ${t.forageProgress.collected}/${t.forageProgress.total} · Cues ${t.activeCueCount} (${t.activeCueMaxTtl.toFixed(1)}s)`;
      const scentSig = `${summary}\n${diagLines.join('\n')}`;
      if (scentSig !== this.lastScentSig) {
        this.lastScentSig = scentSig;
        this.scentDiagEl.textContent = scentSig;
      }
    }

    const dirLabel =
      s.visualFacing8 === s.baseFacing8
        ? s.visualFacing8.toUpperCase()
        : `${s.visualFacing8.toUpperCase()} (Basis ${s.baseFacing8.toUpperCase()})`;
    const stateExtra = s.isBlockedAgainstObstacle
      ? ' (Blockade)'
      : s.state === 'sniff' && s.sniffSource === 'ambient'
        ? ' (Spontan)'
        : '';

    this.setText('state', `${s.state}${stateExtra}`);
    this.setText('dir', dirLabel);
    this.setText(
      'speed',
      `${s.actualSpeedPxPerSec.toFixed(0)} / ${t.targetSpeedPxPerSec} px/s`
    );
    this.setText('clip', `${s.clip} · F${s.frameIndex + 1}/${s.frameCount}`);
    this.setText(
      'phase',
      `${Math.round((s.state === 'walk' ? s.stridePhase : s.clipPhase) * 100)}% (${t.stridePxPerCycle}px)`
    );
    this.setText('perf', `${t.fps}fps ${Math.round(t.dtMs)}ms ${t.slowMo}×`);
  }

  public updateBarrier(data: BarrierQaTelemetry): void {
    if (!this.isOpen || !this.barrierDetails || !this.barrierReach) return;
    if (this.barrierDetails.textContent !== data.details) this.barrierDetails.textContent = data.details;
    this.collapseBtn.textContent = this.collapsed ? '+' : '–';
    this.pauseBtn.textContent = data.paused ? 'Weiter (P)' : 'Pause (P)';
    this.pauseBtn.setAttribute('aria-pressed', String(data.paused));
    this.pauseBtn.classList.toggle('active', data.paused);
    this.barrierReach.setAttribute('aria-pressed', String(data.reachable));
    this.barrierReach.classList.toggle('active', data.reachable);
    if (data.overrideLabel && this.barrierOverride) this.barrierOverride.textContent = data.overrideLabel;
    if (this.owlSight && data.sightRange !== undefined && document.activeElement !== this.owlSight) {
      this.owlSight.value = String(data.sightRange);
    }
    if (this.owlHearing && data.hearingRange !== undefined && document.activeElement !== this.owlHearing) {
      this.owlHearing.value = String(data.hearingRange);
    }
    if (this.owlFieldOfView && data.fieldOfView !== undefined && document.activeElement !== this.owlFieldOfView) {
      this.owlFieldOfView.value = String(data.fieldOfView);
    }
    if (this.foxSmell && data.smellRange !== undefined && document.activeElement !== this.foxSmell) {
      this.foxSmell.value = String(data.smellRange);
    }
    if (data.channels) {
      for (const [key, button] of this.channelBtns) {
        const on = data.channels[key as keyof typeof data.channels];
        button.setAttribute('aria-pressed', String(on));
        button.classList.toggle('active', on);
      }
    }
    for (const [scale, button] of this.slowMoBtns) button.classList.toggle('active', scale === data.slowMo);
  }

  private makeOwlSection(options: BarrierQaOptions): HTMLDivElement {
    const commands = options.owl!;
    const section = this.makeSec('Uhu & Lebensraum');
    section.id = 'gq-owl';
    const row = (): HTMLDivElement => {
      const el = document.createElement('div');
      el.className = 'gq-row';
      section.append(el);
      return el;
    };
    const actions = row();
    actions.append(this.makeBtn('Alarmieren', commands.alarm),
      this.makeBtn('Angriff vorbereiten', options.onStart),
      this.makeBtn('Ansitz wechseln', commands.switchPerch));
    const views = row();
    this.barrierReach = this.makeBtn('Erreichbarkeit', options.onReach);
    views.append(this.makeBtn('Sicht & Gehör', commands.showPerception), this.makeBtn('Deckung', commands.showCover), this.barrierReach);
    const coverRow = row();
    const cover = document.createElement('select');
    cover.className = 'gq-btn';
    cover.setAttribute('aria-label', 'Deckungsobjekt');
    for (const { id, label } of options.stations) cover.add(new Option(label, id));
    cover.addEventListener('change', () => { options.onSelect(cover.value); cover.blur(); });
    this.barrierOverride = this.makeBtn('Deckungswirkung aus', options.onOverride);
    coverRow.append(cover, this.barrierOverride);

    const inputs = row();
    const input = (label: string, value: number, callback: (n: number) => void,
      min = 0, max = 480): HTMLInputElement => {
      const field = document.createElement('input');
      field.type = 'number';
      field.className = 'gq-btn';
      field.min = String(min);
      field.max = String(max);
      field.step = '5';
      field.value = String(value);
      field.style.width = '56px';
      field.setAttribute('aria-label', label);
      field.addEventListener('change', () => {
        if (Number.isFinite(field.valueAsNumber)) callback(Math.max(min, Math.min(max, field.valueAsNumber)));
        field.blur();
      });
      const caption = document.createElement('label');
      caption.append(label + ' ', field);
      inputs.append(caption);
      return field;
    };
    this.owlSight = input('Sichtweite', 180, commands.setSight);
    this.owlHearing = input('Hörweite', 130, commands.setHearing);
    this.owlFieldOfView = input('Blickfeld', 110, commands.setFieldOfView, 20, 180);

    const playback = row();
    this.pauseBtn = this.makeBtn('Pause (P)', this.callbacks.onToggleQaPause);
    playback.append(this.pauseBtn, this.makeBtn('Garten zurücksetzen (R)', this.callbacks.onResetForagingGarden));
    for (const scale of [1, 0.5, 0.25] as const) {
      const button = this.makeBtn(`${scale}×`, () => this.callbacks.onSlowMo(scale));
      this.slowMoBtns.set(scale, button);
      playback.append(button);
    }
    this.barrierDetails = document.createElement('pre');
    this.barrierDetails.className = 'gq-seq-info';
    this.barrierDetails.style.whiteSpace = 'pre-wrap';
    this.barrierDetails.setAttribute('aria-label', 'Uhuwerte');
    section.append(this.barrierDetails);
    return section;
  }

  private makeGroundSection(options: BarrierQaOptions): HTMLDivElement {
    const commands = options.ground!;
    const section = this.makeSec(`${commands.animal} · KI, Wahrnehmung & Lebensraum`);
    section.id = `gq-${options.variant}`;
    const row = (): HTMLDivElement => {
      const el = document.createElement('div');
      el.className = 'gq-row';
      section.append(el);
      return el;
    };
    const select = (label: string, items: readonly { id: string; label: string }[], onChange: (id: string) => void) => {
      const el = document.createElement('select');
      el.className = 'gq-btn';
      el.setAttribute('aria-label', label);
      for (const { id, label: text } of items) el.add(new Option(text, id));
      el.addEventListener('change', () => { onChange(el.value); el.blur(); });
      return el;
    };
    const states = row();
    const stateSelect = select('KI-Zustand', commands.states, commands.selectState);
    stateSelect.value = 'patrol';
    commands.selectState('patrol');
    states.append(stateSelect, this.makeBtn('Zustand auslösen', commands.triggerState),
      this.makeBtn('Verfolgung abbrechen', commands.abort));
    const place = row();
    place.append(select(`${commands.animal}position`, commands.points, commands.selectPoint),
      this.makeBtn(`${commands.animal} setzen`, commands.place));
    const tests = row();
    tests.append(this.makeBtn('Angriff testen', options.onStart), this.makeBtn('Einroll-Test (QA)', commands.curlTest));
    const channels = row();
    const channel = (key: 'sight' | 'hearing' | 'smell' | 'patrol', label: string, action: () => void): HTMLButtonElement => {
      const button = this.makeBtn(label, action);
      button.classList.add('active');
      button.setAttribute('aria-pressed', 'true');
      this.channelBtns.set(key, button);
      return button;
    };
    channels.append(channel('sight', 'Sicht', () => commands.toggleChannel('sight')),
      channel('hearing', 'Gehör', () => commands.toggleChannel('hearing')),
      channel('smell', 'Geruchssinn', () => commands.toggleChannel('smell')),
      channel('patrol', 'Patrouille', commands.togglePatrol));
    const anim = row();
    anim.append(select('Animation', commands.clips, commands.selectClip),
      select('Richtung', commands.directions, commands.selectDirection),
      this.makeBtn('Animation zeigen', commands.togglePreview));
    const compare = row();
    compare.append(this.makeBtn('8 Richtungen', commands.toggleCompare), this.makeBtn('Größenvergleich', commands.toggleSize));
    const views = row();
    this.barrierReach = this.makeBtn('Begehbarkeit', options.onReach);
    views.append(this.makeBtn('Wahrnehmung', commands.showPerception), this.makeBtn('Routen', commands.showRoutes),
      this.makeBtn('Deckung', commands.showCover), this.barrierReach);
    const coverRow = row();
    this.barrierOverride = this.makeBtn('Deckungswirkung aus', options.onOverride);
    coverRow.append(select('Deckungsobjekt', options.stations, options.onSelect), this.barrierOverride);
    const inputs = row();
    const input = (label: string, value: number, callback: (n: number) => void, min = 0, max = 480): HTMLInputElement => {
      const field = document.createElement('input');
      field.type = 'number';
      field.className = 'gq-btn';
      field.min = String(min);
      field.max = String(max);
      field.step = '5';
      field.value = String(value);
      field.style.width = '52px';
      field.setAttribute('aria-label', label);
      field.addEventListener('change', () => {
        if (Number.isFinite(field.valueAsNumber)) callback(Math.max(min, Math.min(max, field.valueAsNumber)));
        field.blur();
      });
      const caption = document.createElement('label');
      caption.append(label + ' ', field);
      inputs.append(caption);
      return field;
    };
    this.owlSight = input('Sichtweite', commands.defaults.sight, commands.setSight);
    this.owlFieldOfView = input('Winkel', commands.defaults.fieldOfView, commands.setFieldOfView, 20, 360);
    this.owlHearing = input('Hörweite', commands.defaults.hearing, commands.setHearing);
    this.foxSmell = input('Geruchsweite', commands.defaults.smell, commands.setSmell, 0, 240);
    const playback = row();
    this.pauseBtn = this.makeBtn('Pause (P)', this.callbacks.onToggleQaPause);
    playback.append(this.pauseBtn, this.makeBtn('◀ Bild', () => this.callbacks.onStepQaFrame(-1)),
      this.makeBtn('Bild ▶', () => this.callbacks.onStepQaFrame(1)));
    for (const scale of [1, 0.5, 0.25] as const) {
      const button = this.makeBtn(`${scale}×`, () => this.callbacks.onSlowMo(scale));
      this.slowMoBtns.set(scale, button);
      playback.append(button);
    }
    row().append(this.makeBtn('Testgarten zurücksetzen (R)', this.callbacks.onResetForagingGarden));
    this.barrierDetails = document.createElement('pre');
    this.barrierDetails.className = 'gq-seq-info';
    this.barrierDetails.style.whiteSpace = 'pre-wrap';
    this.barrierDetails.setAttribute('aria-label', `${commands.animal}werte`);
    section.append(this.barrierDetails);
    return section;
  }

  private makeBarrierSection(options: BarrierQaOptions): HTMLDivElement {
    const water = options.variant === 'water';
    const section = this.makeSec(water ? 'Wasser & Ufer' : 'Kollision & Durchlässigkeit');
    section.id = water ? 'gq-water' : 'gq-barriers';
    const selection = document.createElement('div');
    selection.className = 'gq-row';
    const station = document.createElement('select');
    station.className = 'gq-btn';
    station.setAttribute('aria-label', water ? 'Gewässer' : 'Hindernis');
    for (const { id, label } of options.stations) station.add(new Option(label, id));
    station.addEventListener('change', () => { options.onSelect(station.value); station.blur(); });
    const direction = document.createElement('select');
    direction.className = 'gq-btn';
    direction.setAttribute('aria-label', water ? 'Schwimmrichtung' : 'Kletterrichtung');
    for (const dir of ALL_DIRECTIONS) direction.add(new Option(dir.toUpperCase(), dir));
    direction.value = 'e';
    direction.addEventListener('change', () => {
      options.onSelectDirection(direction.value as Direction8);
      direction.blur();
    });
    selection.append(station, direction);
    if (options.modes) {
      const mode = document.createElement('select');
      mode.className = 'gq-btn';
      mode.setAttribute('aria-label', 'Schwimmzustand');
      for (const { id, label } of options.modes) mode.add(new Option(label, id));
      mode.value = 'swim_move';
      mode.addEventListener('change', () => { options.onSelectMode?.(mode.value); mode.blur(); });
      selection.append(mode);
    }

    const commands = document.createElement('div');
    commands.className = 'gq-row';
    this.barrierReach = this.makeBtn('Erreichbarkeit', options.onReach);
    this.barrierOverride = this.makeBtn(water ? 'Rampe einsetzen' : 'Passierbarkeit umschalten', options.onOverride);
    if (options.onToggleGeometry) commands.append(this.makeBtn('Uferkollisionen', options.onToggleGeometry));
    commands.append(
      this.makeBtn(water ? 'Pose testen' : 'Versuch starten', options.onStart),
      this.barrierOverride,
      this.barrierReach,
      this.makeBtn('Garten zurücksetzen (R)', this.callbacks.onResetForagingGarden)
    );
    const playback = document.createElement('div');
    playback.className = 'gq-row';
    this.pauseBtn = this.makeBtn('Pause (P)', this.callbacks.onToggleQaPause);
    playback.append(
      this.pauseBtn,
      this.makeBtn('◀ Frame', () => this.callbacks.onStepQaFrame(-1)),
      this.makeBtn('Frame ▶', () => this.callbacks.onStepQaFrame(1))
    );
    for (const scale of [1, 0.5, 0.25] as const) {
      const button = this.makeBtn(`${scale}×`, () => this.callbacks.onSlowMo(scale));
      this.slowMoBtns.set(scale, button);
      playback.append(button);
    }

    this.barrierDetails = document.createElement('pre');
    this.barrierDetails.className = 'gq-seq-info';
    this.barrierDetails.style.whiteSpace = 'pre-wrap';
    this.barrierDetails.setAttribute('aria-label', water ? 'Wasserwerte' : 'Barrierenwerte');
    section.append(selection, commands, playback, this.barrierDetails);
    return section;
  }

  private updateHearing(data: GameplayQaTelemetry['hearing'], visible: boolean): void {
    this.hearingTab.hidden = data === null;
    this.hearingTab.setAttribute('aria-pressed', String(visible));
    this.hearingTab.classList.toggle('active', visible);
    this.hearingSection.hidden = !visible || !data;
    if (!visible || !data) return;

    const status = { silent: 'still', heard: 'wahrgenommen', attention: 'Aufmerksamkeit', danger: 'akute Gefahr' };
    const lines = data.readings.map(({ source, distance, strength, threatStrength, level, clearRemaining, pendingSeconds }) => {
      const label = source.id === 'dog' ? 'Hund' : 'Laub';
      const signal = `${label} · ${Math.round(distance)} px · Signal ${strength.toFixed(2)}`;
      const state = source.active || level === 'danger' ? status[level] : 'inaktiv';
      const hold = clearRemaining > 0 ? ` · frei in ${clearRemaining.toFixed(1)} s` :
        pendingSeconds > 0 ? ` · prüft ${pendingSeconds.toFixed(2)} s` : '';
      const threat = source.acuteWithinPx ? ` · Gefahr ${threatStrength.toFixed(2)}` : '';
      return `${signal}\n${state}${threat}${hold}`;
    });
    const text = [...lines, `Audio ${data.audioState}`].join('\n');
    if (text !== this.lastHearingText) {
      this.hearingText.textContent = text;
      this.lastHearingText = text;
    }
    this.setHearingButtonText('rustle_toggle', data.rustleEnabled ? 'Laub aus' : 'Laub an');
    this.setHearingButtonText('dog_toggle', data.dogEnabled ? 'Hund aus' : 'Hund an');
    this.setHearingButtonText('mute', data.muted ? 'Ton an' : 'Ton aus');
    const ranges = this.hearingButtons.get('ranges')!;
    ranges.setAttribute('aria-pressed', String(data.showRanges));
    ranges.classList.toggle('active', data.showRanges);
    const rustle = data.readings.find(reading => reading.source.id === 'leaf-rustle');
    this.hearingButtons.get('rustle_now')!.disabled = !data.rustleEnabled || !rustle?.source.active;
    for (const command of ['dog_approach', 'dog_stop', 'dog_retreat'] as const) {
      this.hearingButtons.get(command)!.disabled = !data.dogEnabled;
    }
    if (document.activeElement !== this.dogSpeed) this.dogSpeed.value = String(data.dogSpeed);
  }

  private setHearingButtonText(command: HearingQaCommand, text: string): void {
    const button = this.hearingButtons.get(command)!;
    if (button.textContent !== text) button.textContent = text;
  }

  private makeHearingSection(): HTMLDivElement {
    const section = this.makeSec('Hördiagnose');
    section.hidden = true;
    section.id = 'gq-hearing';
    const row = document.createElement('div');
    row.className = 'gq-row';
    for (const [command, label] of [
      ['rustle_toggle', 'Laub aus'], ['rustle_now', 'Rascheln'],
      ['dog_toggle', 'Hund aus'], ['dog_approach', 'Hund heran'],
      ['dog_stop', 'Hund halten'], ['dog_retreat', 'Hund zurück'],
      ['ranges', 'Hörkreise'], ['mute', 'Ton aus']
    ] as const) {
      const button = this.makeBtn(label, () => this.callbacks.onHearingCommand(command));
      this.hearingButtons.set(command, button);
      row.append(button);
    }

    const speedLabel = document.createElement('label');
    speedLabel.textContent = 'Hundetempo (px/s) ';
    this.dogSpeed = document.createElement('input');
    this.dogSpeed.className = 'gq-btn';
    this.dogSpeed.type = 'number';
    this.dogSpeed.min = String(HEARING_GARDEN.minDogSpeed);
    this.dogSpeed.max = String(HEARING_GARDEN.maxDogSpeed);
    this.dogSpeed.step = '1';
    this.dogSpeed.value = String(HEARING_GARDEN.dogSpeed);
    this.dogSpeed.addEventListener('change', () => {
      this.callbacks.onDogSpeed(this.dogSpeed.valueAsNumber);
      this.dogSpeed.blur();
    });
    speedLabel.append(this.dogSpeed);
    this.hearingText = document.createElement('pre');
    this.hearingText.className = 'gq-seq-info';
    this.hearingText.setAttribute('aria-label', 'Hörwerte je Quelle');
    const cfg = HEARING_THRESHOLDS;
    const thresholds = document.createElement('div');
    thresholds.className = 'gq-seq-info';
    thresholds.textContent = `An / Aus · Hören ${cfg.hearOn} / ${cfg.hearOff} · Aufmerksamkeit ${cfg.attentionOn} / ${cfg.attentionOff}\n` +
      `Gefahr ${cfg.dangerOn} / ${cfg.dangerOff} · Nähe ${HEARING_GARDEN.acuteDistance} / ${HEARING_GARDEN.acuteDistance + cfg.dangerDistanceSlack} px\n` +
      `Bestätigung ${cfg.confirmSeconds} s · Entwarnung ${cfg.clearSeconds} s`;
    section.append(row, speedLabel, this.hearingText, thresholds);
    return section;
  }

  private setText(key: string, value: string): void {
    if (this.lastStrings.get(key) === value) return;
    this.lastStrings.set(key, value);
    const el = this.teleEls.get(key);
    if (el) el.textContent = value;
  }

  private releasePadHold(): void {
    if (this.heldPadDir !== null) {
      this.heldPadDir = null;
      this.callbacks.onPadDirection(0, 0);
    }
  }

  private ensureDom(): void {
    if (this.root) return;

    const style = document.createElement('style');
    style.textContent = `
      #gameplay-qa-panel {
        position: fixed;
        top: 52px;
        right: 8px;
        width: 288px;
        max-width: calc(100vw - 16px);
        max-height: calc(100vh - 60px);
        z-index: 9500;
        display: none;
        flex-direction: column;
        background: rgba(14, 22, 18, 0.9);
        color: #eef1e6;
        border: 1px solid #3f5c49;
        border-radius: 6px;
        font: 11px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
        pointer-events: auto;
        user-select: none;
        overflow: hidden;
      }
      #gameplay-qa-panel * { box-sizing: border-box; }
      #gameplay-qa-panel [hidden] { display: none; }
      .gq-btn:disabled { opacity: 0.45; }
      .gq-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 5px 8px;
        background: #17271f;
        border-bottom: 1px solid #2e4638;
      }
      .gq-title { font-weight: 700; color: #f6e7c1; font-size: 11px; }
      .gq-head-btns { display: flex; gap: 4px; }
      .gq-body {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 7px 8px;
        overflow-y: auto;
      }
      .gq-sec { display: flex; flex-direction: column; gap: 3px; }
      .gq-lbl { font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: #9db0a3; }
      .gq-row { display: flex; flex-wrap: wrap; gap: 3px; }
      .gq-btn {
        background: #203129;
        color: #dce4d9;
        border: 1px solid #3b5344;
        border-radius: 3px;
        padding: 3px 6px;
        font: inherit;
        font-size: 10px;
        cursor: pointer;
      }
      .gq-btn:hover { background: #294035; border-color: #6b8e72; }
      .gq-btn.active { background: #467355; color: #fff8de; border-color: #a9d09c; }
      .gq-pad-wrap { display: flex; gap: 8px; align-items: flex-start; }
      .gq-pad {
        display: grid;
        grid-template-columns: repeat(3, 24px);
        gap: 2px;
        flex-shrink: 0;
      }
      .gq-pad button {
        width: 24px;
        height: 22px;
        padding: 0;
        text-align: center;
        font-size: 11px;
        touch-action: none;
      }
      .gq-tele {
        flex: 1;
        min-width: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 1px 6px;
        background: #101914;
        border: 1px solid #26392d;
        border-radius: 4px;
        padding: 4px 6px;
        font-size: 10px;
      }
      .gq-tk { color: #8ea396; }
      .gq-tv { color: #f4ebd0; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .gq-poses { display: flex; gap: 4px; }
      .gq-poses figure { flex: 1; margin: 0; text-align: center; }
      .gq-poses canvas { display: block; margin: auto; image-rendering: pixelated; }
      .gq-poses figcaption { font-size: 10px; background: #203129; }
      .gq-poses figure { background-size: 16px 16px; }
      .gq-poses[data-ground="Gras"] figure {
        background-color: #366137;
        background-image: linear-gradient(78deg, transparent 90%, #4f7a3b 90%);
        background-size: 7px 3px;
      }
      .gq-poses[data-ground="Erde"] figure {
        background-color: #56392a;
        background-image: radial-gradient(ellipse at 4px 8px, #755235 1px, transparent 2px);
      }
      .gq-poses[data-ground="Stein"] figure {
        background-color: #575e62;
        background-image: linear-gradient(to bottom, #34393f 1px, transparent 1px),
          linear-gradient(to right, #34393f 1px, transparent 1px);
        background-size: 26px 14px;
      }
      .gq-seq-bar {
        position: relative;
        height: 8px;
        background: #101914;
        border: 1px solid #2e4638;
        border-radius: 3px;
        overflow: hidden;
      }
      .gq-seq-fill {
        height: 100%;
        width: 0%;
        background: #73bd60;
      }
      .gq-seq-reveal {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 2px;
        background: #ffcf7a;
        display: none;
      }
      .gq-seq-info {
        background: #101914;
        border: 1px solid #26392d;
        border-radius: 4px;
        padding: 4px 6px;
        font-size: 9.5px;
        line-height: 1.35;
        white-space: pre-line;
        color: #dce4d9;
      }
      @media (max-height: 460px), (max-width: 680px) {
        #gameplay-qa-panel {
          top: 40px;
          right: 4px;
          width: 256px;
          max-height: calc(100vh - 46px);
          font-size: 10px;
        }
        .gq-body { padding: 5px 6px; gap: 4px; }
        .gq-btn { padding: 2px 5px; font-size: 9px; }
        .gq-pad { grid-template-columns: repeat(3, 21px); }
        .gq-pad button { width: 21px; height: 20px; font-size: 10px; }
      }
      @media (orientation: portrait) and (max-width: 680px) {
        #gameplay-qa-panel {
          top: 4px;
          left: 4px;
          width: calc(100vw - 8px);
          max-width: none;
          max-height: max(136px, calc((100dvh - 56.25vw) / 2 - 8px));
        }
        .gq-btn { min-height: 24px; font-size: 10px; }
      }
    `;
    document.head.appendChild(style);
    this.styleEl = style;

    const root = document.createElement('div');
    root.id = 'gameplay-qa-panel';

    const head = document.createElement('div');
    head.className = 'gq-head';
    const title = document.createElement('span');
    title.className = 'gq-title';
    title.textContent = this.barrierOptions?.variant === 'badger' ? 'Gameplay-QA v8.2 (G)'
      : this.barrierOptions?.variant === 'fox' ? 'Gameplay-QA v8.1 (G)'
      : this.barrierOptions?.variant === 'owl' ? 'Gameplay-QA v8 (G)'
      : this.barrierOptions?.variant === 'water' ? 'Gameplay-QA v7.5 (G)'
      : this.barrierOptions ? 'Gameplay-QA v7.4 (G)' : 'Gameplay-QA v7.3 (G)';

    const headBtns = document.createElement('div');
    headBtns.className = 'gq-head-btns';
    this.collapseBtn = this.makeBtn('–', () => {
      this.collapsed = !this.collapsed;
      this.lastButtonSig = '';
      if (this.barrierOptions && this.bodyEl) this.bodyEl.hidden = this.collapsed;
    });
    const closeBtn = this.makeBtn('✕', () => this.callbacks.onClose());
    this.hearingTab = this.makeBtn('Hören (H)', this.callbacks.onToggleHearingDebug);
    this.hearingTab.hidden = true;
    headBtns.append(this.hearingTab, this.collapseBtn, closeBtn);
    head.append(title, headBtns);

    const body = document.createElement('div');
    body.className = 'gq-body';
    this.bodyEl = body;
    if (this.barrierOptions) {
      body.append(this.barrierOptions.variant === 'owl' ? this.makeOwlSection(this.barrierOptions)
        : this.barrierOptions.variant === 'fox' || this.barrierOptions.variant === 'badger'
          ? this.makeGroundSection(this.barrierOptions)
          : this.makeBarrierSection(this.barrierOptions));
      root.append(head, body);
      document.body.appendChild(root);
      this.root = root;
      return;
    }

    // 1. Geschwindigkeit & Zeitlupe
    const secSpeed = this.makeSec('Geschwindigkeit · Zeitlupe (1/2/3 · T)');
    const rSpeed = document.createElement('div');
    rSpeed.className = 'gq-row';
    (
      [
        ['slow', 'Langsam'],
        ['normal', 'Normal'],
        ['fast', 'Schnell']
      ] as const
    ).forEach(([id, lbl]) => {
      const btn = this.makeBtn(lbl, () => this.callbacks.onSpeedPreset(id));
      this.speedBtns.set(id, btn);
      rSpeed.appendChild(btn);
    });
    (
      [
        [1, '1×'],
        [0.5, '0.5×'],
        [0.25, '0.25×']
      ] as const
    ).forEach(([scale, lbl]) => {
      const btn = this.makeBtn(lbl, () => this.callbacks.onSlowMo(scale));
      this.slowMoBtns.set(scale, btn);
      rSpeed.appendChild(btn);
    });
    secSpeed.appendChild(rSpeed);

    // 2. Verhaltenszustände
    const secBeh = this.makeSec('Verhalten auslösen');
    const rBeh = document.createElement('div');
    rBeh.className = 'gq-row';
    (
      [
        ['idle', 'Idle'],
        ['sniff', 'Sniff (E)'],
        ['ambient_sniff', 'Spontan-Sniff'],
        ['look_around', 'Umsehen'],
        ['startled', 'Erschrecken'],
        ['twitch', 'Twitch']
      ] as const
    ).forEach(([kind, lbl]) => {
      rBeh.appendChild(this.makeBtn(lbl, () => this.callbacks.onTriggerBehavior(kind)));
    });
    secBeh.appendChild(rBeh);

    const defense = this.makeSec('Verteidigung');
    const signals = document.createElement('div');
    signals.className = 'gq-row';
    signals.append(this.makeBtn('Einrollen & halten', () => this.callbacks.onDanger(true)),
      this.makeBtn('Ausrollen', () => this.callbacks.onDanger(false)));
    this.directionSelect = document.createElement('select');
    this.directionSelect.className = 'gq-btn';
    this.directionSelect.setAttribute('aria-label', 'Ausgangsrichtung');
    for (const { dir } of PAD_DIRECTIONS) {
      if (dir !== 'stop') this.directionSelect.add(new Option(dir.toUpperCase(), dir));
    }
    this.directionSelect.onchange = () => this.callbacks.onFacing(this.directionSelect.value as Direction8);
    const ground = document.createElement('select');
    ground.className = 'gq-btn';
    ground.setAttribute('aria-label', 'Vergleichsboden');
    for (const label of ['Gras', 'Erde', 'Stein']) ground.add(new Option(label));
    signals.append(this.directionSelect, ground);
    const poses = document.createElement('div');
    poses.className = 'gq-poses';
    poses.dataset.ground = ground.value;
    ground.onchange = () => { poses.dataset.ground = ground.value; };
    for (const caption of ['Normal', 'Halb eingerollt', 'Geschlossen']) {
      const figure = document.createElement('figure');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      this.curlPreviews.push(canvas);
      const label = document.createElement('figcaption');
      label.textContent = caption;
      figure.append(canvas, label);
      poses.appendChild(figure);
    }
    defense.append(signals, poses);

    // 3. Overlays & Optionen
    const secOv = this.makeSec('Ansicht & Prüfhilfen');
    const rOv = document.createElement('div');
    rOv.className = 'gq-row';
    this.anchorBtn = this.makeBtn('Anker (A)', () => this.callbacks.onToggleAnchorOverlay());
    this.surfaceBtn = this.makeBtn('Gras/Erde/Stein', () => this.callbacks.onToggleSurfacePatch());
    this.markersBtn = this.makeBtn('Schritte', () => this.callbacks.onToggleStepMarkers());
    this.autoBtn = this.makeBtn('Auto-Verh.', () => this.callbacks.onToggleAutonomous());
    this.versionBtn = this.makeBtn('Sprite: v5 Opt', () => this.callbacks.onToggleSpriteVersion());
    this.scentBtn = this.makeBtn('Geruchs-QA', () => this.callbacks.onToggleScentDebug());
    const resetBtn = this.makeBtn('Garten-Reset (R)', () => this.callbacks.onResetForagingGarden());
    rOv.append(
      this.anchorBtn,
      this.surfaceBtn,
      this.markersBtn,
      this.autoBtn,
      this.versionBtn,
      this.scentBtn,
      resetBtn
    );
    secOv.appendChild(rOv);

    // 4. 8-Richtungen Pad + Live-Telemetrie
    const secTele = this.makeSec('8 Richtungen (Halten) & Telemetrie');
    const wrap = document.createElement('div');
    wrap.className = 'gq-pad-wrap';

    const pad = document.createElement('div');
    pad.className = 'gq-pad';
    for (const item of PAD_DIRECTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gq-btn';
      btn.textContent = item.label;
      if (item.dir === 'stop') {
        btn.addEventListener('click', () => this.releasePadHold());
      } else {
        const dirId = item.dir;
        const startHold = (ev: Event): void => {
          ev.preventDefault();
          this.heldPadDir = dirId;
          this.callbacks.onPadDirection(item.dx, item.dy);
        };
        const endHold = (): void => {
          if (this.heldPadDir === dirId) {
            this.heldPadDir = null;
            this.callbacks.onPadDirection(0, 0);
          }
        };
        btn.addEventListener('pointerdown', startHold);
        btn.addEventListener('pointerup', endHold);
        btn.addEventListener('pointercancel', endHold);
        btn.addEventListener('pointerleave', endHold);
      }
      pad.appendChild(btn);
    }

    const tele = document.createElement('div');
    tele.className = 'gq-tele';
    const addRow = (key: string, label: string): void => {
      const k = document.createElement('span');
      k.className = 'gq-tk';
      k.textContent = label;
      const v = document.createElement('span');
      v.className = 'gq-tv';
      v.textContent = '–';
      this.teleEls.set(key, v);
      tele.append(k, v);
    };
    addRow('state', 'Zustand');
    addRow('dir', 'Richtung');
    addRow('speed', 'Tempo');
    addRow('clip', 'Clip');
    addRow('phase', 'Phase');
    addRow('perf', 'FPS/dt');

    wrap.append(pad, tele);
    secTele.appendChild(wrap);

    this.scentSecEl = this.makeSec('Geruchsdiagnose (v7)');
    this.scentSecEl.style.display = 'none';
    this.scentDiagEl = document.createElement('div');
    this.scentDiagEl.className = 'gq-tele';
    this.scentDiagEl.style.display = 'block';
    this.scentDiagEl.style.whiteSpace = 'pre-line';
    this.scentDiagEl.style.fontSize = '9.5px';
    this.scentDiagEl.style.lineHeight = '1.35';
    this.scentDiagEl.textContent = '–';
    this.scentSecEl.appendChild(this.scentDiagEl);

    // 5. Nahrungssuche-QA (v7.1)
    const secForage = this.makeSec('Nahrungssuche-QA (v7.1)');
    const rHideouts = document.createElement('div');
    rHideouts.className = 'gq-row';
    (
      [
        ['leaf_litter', 'Laub (Larve)'],
        ['moist_soil', 'Erde (Wurm)'],
        ['deadwood', 'Holz (Assel)']
      ] as const
    ).forEach(([ht, lbl]) => {
      const btn = this.makeBtn(lbl, () => this.callbacks.onSelectQaHideout(ht));
      this.hideoutBtns.set(ht, btn);
      rHideouts.appendChild(btn);
    });

    const rSeqCtrl = document.createElement('div');
    rSeqCtrl.className = 'gq-row';
    const inspectBtn = this.makeBtn('Untersuchen', () => this.callbacks.onTriggerQaInvestigation());
    const replayBtn = this.makeBtn('Wiederholen', () => this.callbacks.onReplayQaInvestigation());
    this.pauseBtn = this.makeBtn('Pause (P)', () => this.callbacks.onToggleQaPause());
    const prevBtn = this.makeBtn('◀ Frame', () => this.callbacks.onStepQaFrame(-1));
    const nextBtn = this.makeBtn('Frame ▶', () => this.callbacks.onStepQaFrame(1));
    this.modeBtn = this.makeBtn('Modus: v7.1 Sequenz', () => this.callbacks.onToggleForagingMode());
    const playback = document.createElement('div');
    playback.className = 'gq-row';
    playback.append(this.pauseBtn, prevBtn, nextBtn);
    secSpeed.appendChild(playback);
    rSeqCtrl.append(inspectBtn, replayBtn, this.modeBtn);

    const barWrap = document.createElement('div');
    barWrap.className = 'gq-seq-bar';
    this.seqFillEl = document.createElement('div');
    this.seqFillEl.className = 'gq-seq-fill';
    this.seqRevealTickEl = document.createElement('div');
    this.seqRevealTickEl.className = 'gq-seq-reveal';
    barWrap.append(this.seqFillEl, this.seqRevealTickEl);

    this.seqInfoEl = document.createElement('div');
    this.seqInfoEl.className = 'gq-seq-info';
    this.seqInfoEl.textContent = '–';

    secForage.append(rHideouts, rSeqCtrl, barWrap, this.seqInfoEl);

    this.hearingSection = this.makeHearingSection();
    body.append(this.hearingSection, this.scentSecEl, defense, secSpeed, secTele, secBeh, secOv, secForage);
    root.append(head, body);
    document.body.appendChild(root);
    this.root = root;
  }

  private makeSec(title: string): HTMLDivElement {
    const sec = document.createElement('div');
    sec.className = 'gq-sec';
    const lbl = document.createElement('span');
    lbl.className = 'gq-lbl';
    lbl.textContent = title;
    sec.appendChild(lbl);
    return sec;
  }

  private makeBtn(text: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gq-btn';
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }
}
