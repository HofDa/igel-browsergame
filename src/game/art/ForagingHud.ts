import type { Direction8 } from '../config/gameConfig';
import type { ForageInteractionTarget } from '../systems/ScentDetectionSystem';

export interface ForagingInteractUiState {
  promptText: string | null;
  promptClickable: boolean;
  touchLabel: string;
  touchEnabled: boolean;
  isReady: boolean;
}

export function resolveForagingInteractUi(
  target: ForageInteractionTarget | null,
  investigatingLabel: string | null = null
): ForagingInteractUiState {
  if (investigatingLabel) {
    return {
      promptText: investigatingLabel,
      promptClickable: false,
      touchLabel: 'Sucht...',
      touchEnabled: false,
      isReady: false
    };
  }
  if (target) {
    const verb =
      target.kind === 'collect'
        ? `${target.source.foodLabel} aufnehmen`
        : `${target.source.hideoutLabel} untersuchen`;
    return {
      promptText: `F · ${verb}`,
      promptClickable: true,
      touchLabel: target.kind === 'collect' ? 'Aufnehmen' : 'Untersuchen',
      touchEnabled: true,
      isReady: true
    };
  }
  return {
    promptText: null,
    promptClickable: false,
    touchLabel: 'Versteck',
    touchEnabled: false,
    isReady: false
  };
}

export interface ForagingHudState {
  collected: number;
  discovered: number;
  total: number;
  interactionTarget: ForageInteractionTarget | null;
  investigatingLabel?: string | null;
  bannerText: string | null;
  bannerTone: 'hint' | 'bio' | 'done';
  qaOpen: boolean;
  audioMuted: boolean;
  barrierInteraction?: ForagingInteractUiState;
  gardenTitle?: string;
}

export interface ForagingHudCallbacks {
  onSniff: () => void;
  onInteract: () => void;
  onReset: () => void;
  onToggleQa: () => void;
  onToggleAudio: () => void;
  onReturnMenu: () => void;
  onTouchDirection: (dx: number, dy: number) => void;
}

const TOUCH_DIRS: ReadonlyArray<{
  dir: Direction8 | 'stop';
  label: string;
  name: string;
  dx: number;
  dy: number;
}> = [
  { dir: 'nw', label: '↖', name: 'Oben links', dx: -1, dy: -1 },
  { dir: 'n', label: '↑', name: 'Oben', dx: 0, dy: -1 },
  { dir: 'ne', label: '↗', name: 'Oben rechts', dx: 1, dy: -1 },
  { dir: 'w', label: '←', name: 'Links', dx: -1, dy: 0 },
  { dir: 'stop', label: '•', name: 'Stopp', dx: 0, dy: 0 },
  { dir: 'e', label: '→', name: 'Rechts', dx: 1, dy: 0 },
  { dir: 'sw', label: '↙', name: 'Unten links', dx: -1, dy: 1 },
  { dir: 's', label: '↓', name: 'Unten', dx: 0, dy: 1 },
  { dir: 'se', label: '↘', name: 'Unten rechts', dx: 1, dy: 1 }
];

/**
 * Schlankes, nicht-blockierendes HUD & Touch-Overlay für den spielbaren
 * Nahrungssuche-Prototyp (`v7`, `?scene=forage`).
 */
export class ForagingHud {
  private root: HTMLDivElement | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private progressEl!: HTMLSpanElement;
  private resetBtn!: HTMLButtonElement;
  private audioBtn!: HTMLButtonElement;
  private qaBtn!: HTMLButtonElement;
  private bannerEl!: HTMLDivElement;
  private promptEl!: HTMLButtonElement;
  private touchLayer!: HTMLDivElement;
  private touchInteractBtn!: HTMLButtonElement;

  private isOpen = false;
  private movePointerId: number | null = null;
  private activeDirection: HTMLButtonElement | null = null;
  private touchPad!: HTMLDivElement;
  private lastSig = '';
  public readonly hasTouchControls: boolean;
  private readonly garden: 'forage' | 'barriers' | 'water' | 'owl' | 'fox' | 'badger';

  constructor(
    private readonly callbacks: ForagingHudCallbacks,
    options: { forceTouchUi?: boolean; garden?: 'forage' | 'barriers' | 'water' | 'owl' | 'fox' | 'badger' } = {}
  ) {
    this.hasTouchControls = Boolean(options.forceTouchUi || window.matchMedia('(any-pointer: coarse)').matches);
    this.garden = options.garden ?? 'forage';
  }

  public isOpened(): boolean {
    return this.isOpen;
  }

  public open(): void {
    if (this.isOpen) return;
    this.ensureDom();
    this.isOpen = true;
    this.lastSig = '';
    if (this.root) this.root.style.display = 'block';
    if (this.hasTouchControls) {
      window.addEventListener('blur', this.releaseTouchDir);
      document.addEventListener('visibilitychange', this.releaseTouchDir);
    }
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.releaseTouchDir();
    window.removeEventListener('blur', this.releaseTouchDir);
    document.removeEventListener('visibilitychange', this.releaseTouchDir);
    if (this.root) this.root.style.display = 'none';
  }

  public destroy(): void {
    this.close();
    this.root?.remove();
    this.styleEl?.remove();
    this.root = null;
    this.styleEl = null;
  }

  public update(state: ForagingHudState): void {
    if (!this.isOpen || !this.root) return;

    const targetId = state.interactionTarget?.source.id ?? '';
    const targetKind = state.interactionTarget?.kind ?? '';
    const invLabel = state.investigatingLabel ?? '';
    const ui = state.barrierInteraction ?? resolveForagingInteractUi(state.interactionTarget, state.investigatingLabel ?? null);
    const sig = `${state.collected}/${state.discovered}/${state.total}|${targetId}:${targetKind}|${invLabel}|${state.bannerTone}:${state.bannerText ?? ''}|${state.qaOpen}|${state.audioMuted}|${state.gardenTitle}|${ui.promptText}|${ui.touchEnabled}`;
    if (sig === this.lastSig) return;
    this.lastSig = sig;

    if (state.gardenTitle) this.progressEl.textContent = state.gardenTitle;
    else if (this.garden === 'forage') this.progressEl.textContent = `Nahrungssuche · ${state.collected}/${state.total}`;
    this.resetBtn.style.display = this.garden !== 'forage' || state.collected > 0 ? 'inline-flex' : 'none';
    this.qaBtn.classList.toggle('active', state.qaOpen);
    this.audioBtn.textContent = state.audioMuted ? 'Ton an' : 'Ton aus';

    if (ui.promptText && !(this.garden === 'barriers' && this.hasTouchControls && ui.promptClickable)) {
      this.promptEl.textContent = ui.promptText;
      this.promptEl.style.display = 'inline-flex';
      this.promptEl.style.pointerEvents = ui.promptClickable ? 'auto' : 'none';
      this.promptEl.disabled = !ui.promptClickable;
    } else {
      this.promptEl.style.display = 'none';
    }

    this.touchInteractBtn.textContent = ui.touchLabel;
    this.touchInteractBtn.disabled = !ui.touchEnabled;
    this.touchInteractBtn.classList.toggle('ready', ui.isReady);

    if (state.bannerText) {
      this.bannerEl.textContent = state.bannerText;
      this.bannerEl.dataset.tone = state.bannerTone;
      this.bannerEl.style.display = 'block';
    } else {
      this.bannerEl.style.display = 'none';
    }
  }

  private setTouchDirection(button: HTMLButtonElement | null): void {
    if (button === this.activeDirection) return;
    this.activeDirection?.classList.remove('held');
    this.activeDirection = button;
    button?.classList.add('held');
    const direction = TOUCH_DIRS.find(item => item.dir === button?.dataset.forageDir);
    this.callbacks.onTouchDirection(direction?.dx ?? 0, direction?.dy ?? 0);
  }

  private readonly releaseTouchDir = (): void => {
    const pointerId = this.movePointerId;
    this.movePointerId = null;
    if (pointerId !== null && this.touchPad.hasPointerCapture(pointerId)) this.touchPad.releasePointerCapture(pointerId);
    this.setTouchDirection(null);
  };

  private ensureDom(): void {
    if (this.root) return;

    const style = document.createElement('style');
    style.textContent = `
      #foraging-hud {
        position: fixed;
        inset: 0;
        z-index: 9000;
        pointer-events: none;
        display: none;
        font: 12px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace;
        color: #f4efd8;
        user-select: none;
      }
      #foraging-hud * { box-sizing: border-box; }
      .fh-top {
        position: fixed;
        top: 8px;
        left: 8px;
        right: 8px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
      }
      .fh-pill-row { display: flex; gap: 6px; align-items: center; pointer-events: auto; }
      .fh-badge {
        background: rgba(14, 24, 19, 0.88);
        border: 1px solid #557a55;
        border-radius: 5px;
        padding: 4px 8px;
        font-weight: 700;
        font-size: 11px;
        color: #f6ebc8;
      }
      .fh-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(24, 39, 31, 0.9);
        border: 1px solid #4c6d56;
        border-radius: 5px;
        padding: 4px 8px;
        color: #e6ecd9;
        font: inherit;
        font-size: 11px;
        cursor: pointer;
        pointer-events: auto;
      }
      .fh-btn:hover { background: #2c4637; border-color: #82aa82; }
      .fh-btn.active { background: #467355; color: #fff8de; border-color: #a9d09c; }
      .fh-center-bottom {
        position: fixed;
        left: 50%;
        bottom: 12px;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        max-width: min(520px, calc(100vw - 24px));
      }
      .fh-prompt {
        background: rgba(28, 50, 34, 0.94);
        border: 1px solid #e7c976;
        color: #fff3cb;
        font-weight: 700;
        font-size: 11px;
        padding: 4px 10px;
        border-radius: 5px;
        display: none;
        cursor: pointer;
        pointer-events: auto;
      }
      .fh-banner {
        background: rgba(13, 21, 17, 0.9);
        border: 1px solid #597c5c;
        border-radius: 6px;
        padding: 6px 11px;
        text-align: center;
        font-size: 11px;
        color: #edf1df;
        display: none;
      }
      .fh-banner[data-tone="bio"] {
        border-color: #93be76;
        color: #f4f7e4;
      }
      .fh-banner[data-tone="done"] {
        border-color: #f0ca6d;
        color: #fff2c4;
      }
      .fh-touch {
        position: fixed;
        inset: 0;
        pointer-events: none;
        display: none;
      }
      .fh-touch.enabled { display: block; }
      .fh-touch-pad {
        position: fixed;
        left: 10px;
        bottom: 10px;
        display: grid;
        grid-template-columns: repeat(3, 34px);
        gap: 3px;
        pointer-events: auto;
        touch-action: none;
      }
      .fh-touch-pad button {
        width: 34px;
        height: 32px;
        border-radius: 6px;
        background: rgba(15, 28, 22, 0.72);
        border: 1px solid rgba(145, 184, 134, 0.7);
        color: #f3f7e8;
        font: inherit;
        font-size: 14px;
        padding: 0;
        touch-action: none;
      }
      .fh-touch-pad button.held {
        background: #355a43;
        border-color: #e7c976;
      }
      .fh-touch-actions {
        position: fixed;
        right: 10px;
        bottom: 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        align-items: flex-end;
        pointer-events: auto;
      }
      .fh-touch-act {
        min-width: 96px;
        padding: 9px 11px;
        border-radius: 18px;
        font: inherit;
        font-size: 11px;
        font-weight: 700;
        background: rgba(24, 44, 33, 0.84);
        border: 1.5px solid #96bd8a;
        color: #f5f1de;
        touch-action: manipulation;
      }
      .fh-touch-act.ready {
        background: rgba(54, 86, 46, 0.92);
        border-color: #f1cc6b;
        color: #fff4c9;
      }
      .fh-touch-act:disabled {
        opacity: 0.42;
        border-color: #46584b;
      }
      #foraging-hud:is([data-garden="barriers"], [data-garden="water"], [data-garden="owl"], [data-garden="fox"], [data-garden="badger"]) .fh-touch-pad { grid-template-columns: repeat(3, 42px); }
      #foraging-hud:is([data-garden="barriers"], [data-garden="water"], [data-garden="owl"], [data-garden="fox"], [data-garden="badger"]) .fh-touch-pad button { width: 42px; height: 38px; }
      #foraging-hud.has-touch .fh-center-bottom {
        bottom: 120px;
      }
      @media (max-width: 680px), (max-height: 460px) {
        .fh-banner { font-size: 10px; padding: 5px 8px; }
        .fh-touch-pad { grid-template-columns: repeat(3, 30px); }
        .fh-touch-pad button { width: 30px; height: 28px; font-size: 12px; }
        .fh-touch-act { min-width: 84px; padding: 7px 9px; font-size: 10px; }
        #foraging-hud.has-touch .fh-center-bottom { bottom: 8px; max-width: calc(100vw - 240px); }
      }
      @media (max-width: 480px) {
        #foraging-hud:is([data-garden="owl"], [data-garden="fox"], [data-garden="badger"]) .fh-top { flex-wrap: wrap; row-gap: 4px; }
        #foraging-hud:is([data-garden="owl"], [data-garden="fox"], [data-garden="badger"]) .fh-pill-row:last-child { margin-left: auto; }
        #foraging-hud.has-touch .fh-center-bottom {
          bottom: 132px;
          max-width: calc(100vw - 24px);
        }
      }
      #foraging-hud[data-garden="barriers"].has-touch .fh-top {
        inset: var(--barrier-top) var(--barrier-right) auto var(--barrier-left);
      }
      #foraging-hud[data-garden="barriers"].has-touch .fh-btn { min-height: 44px; }
      #foraging-hud[data-garden="barriers"].has-touch .fh-touch-pad {
        left: var(--barrier-left);
        bottom: var(--barrier-bottom);
        grid-template-columns: repeat(3, var(--barrier-pad-size));
        gap: var(--barrier-pad-gap);
      }
      #foraging-hud[data-garden="barriers"].has-touch .fh-touch-pad button {
        width: var(--barrier-pad-size);
        height: var(--barrier-pad-size);
        font-size: 19px;
      }
      #foraging-hud[data-garden="barriers"].has-touch .fh-touch-actions {
        right: var(--barrier-right);
        bottom: var(--barrier-bottom);
      }
      #foraging-hud[data-garden="barriers"].has-touch .fh-touch-act {
        min-width: 100px;
        min-height: 44px;
        font-size: 12px;
      }
      #foraging-hud[data-garden="barriers"].has-touch .fh-center-bottom {
        bottom: calc(var(--barrier-bottom) + var(--barrier-pad-span) + 16px);
        width: min(440px, calc(100% - var(--barrier-left) - var(--barrier-right)));
        max-width: none;
      }
      @media (orientation: landscape) {
        #foraging-hud[data-garden="barriers"].has-touch .fh-center-bottom {
          left: calc(var(--barrier-left) + var(--barrier-pad-span) + 8px);
          right: calc(var(--barrier-right) + 108px);
          bottom: calc(var(--barrier-bottom) + 4px);
          width: auto;
          transform: none;
        }
      }
    `;
    document.head.appendChild(style);
    this.styleEl = style;

    const root = document.createElement('div');
    root.id = 'foraging-hud';
    root.dataset.garden = this.garden;

    const top = document.createElement('div');
    top.className = 'fh-top';

    const leftRow = document.createElement('div');
    leftRow.className = 'fh-pill-row';
    this.progressEl = document.createElement('span');
    this.progressEl.className = 'fh-badge';
    this.progressEl.textContent = this.garden === 'water' ? 'Wassergarten' : this.garden === 'barriers' ? 'Barrierengarten' : 'Nahrungssuche · 0/3';
    this.resetBtn = document.createElement('button');
    this.resetBtn.type = 'button';
    this.resetBtn.className = 'fh-btn';
    const barrierTouch = this.garden === 'barriers' && this.hasTouchControls;
    this.resetBtn.textContent = barrierTouch ? 'Nochmal' : 'Nochmal (R)';
    this.resetBtn.style.display = 'none';
    this.resetBtn.addEventListener('click', () => {
      this.releaseTouchDir();
      this.callbacks.onReset();
    });
    leftRow.append(this.progressEl, this.resetBtn);

    const rightRow = document.createElement('div');
    rightRow.className = 'fh-pill-row';
    this.qaBtn = document.createElement('button');
    this.qaBtn.type = 'button';
    this.qaBtn.className = 'fh-btn';
    this.qaBtn.textContent = barrierTouch ? 'QA' : 'Gameplay-QA (G)';
    if (barrierTouch) this.qaBtn.setAttribute('aria-label', 'Gameplay-QA');
    this.qaBtn.addEventListener('click', () => this.callbacks.onToggleQa());
    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'fh-btn';
    menuBtn.textContent = 'Menü';
    menuBtn.addEventListener('click', () => this.callbacks.onReturnMenu());
    this.audioBtn = document.createElement('button');
    this.audioBtn.type = 'button';
    this.audioBtn.className = 'fh-btn';
    this.audioBtn.textContent = 'Ton aus';
    this.audioBtn.addEventListener('click', this.callbacks.onToggleAudio);
    if (this.garden === 'forage' || this.garden === 'owl' || this.garden === 'fox' || this.garden === 'badger') rightRow.append(this.audioBtn);
    rightRow.append(this.qaBtn, menuBtn);

    top.append(leftRow, rightRow);

    const centerBottom = document.createElement('div');
    centerBottom.className = 'fh-center-bottom';
    this.promptEl = document.createElement('button');
    this.promptEl.type = 'button';
    this.promptEl.className = 'fh-prompt';
    this.promptEl.addEventListener('click', () => this.callbacks.onInteract());
    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'fh-banner';
    this.bannerEl.setAttribute('role', 'status');
    centerBottom.append(this.promptEl, this.bannerEl);

    this.touchLayer = document.createElement('div');
    this.touchLayer.className = `fh-touch${this.hasTouchControls ? ' enabled' : ''}`;
    if (this.hasTouchControls) root.classList.add('has-touch');

    const pad = document.createElement('div');
    this.touchPad = pad;
    pad.className = 'fh-touch-pad';
    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', 'Bewegung');
    for (const item of TOUCH_DIRS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = item.label;
      btn.dataset.forageDir = item.dir;
      btn.setAttribute('aria-label', item.name);
      btn.tabIndex = -1;
      pad.appendChild(btn);
    }
    const steer = (event: PointerEvent): void => {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      this.setTouchDirection(target instanceof HTMLButtonElement && pad.contains(target) ? target : null);
    };
    pad.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this.movePointerId !== null) return;
      event.preventDefault();
      this.movePointerId = event.pointerId;
      pad.setPointerCapture(event.pointerId);
      steer(event);
    });
    pad.addEventListener('pointermove', event => {
      if (event.pointerId === this.movePointerId) steer(event);
    });
    const endMove = (event: PointerEvent): void => {
      if (event.pointerId === this.movePointerId) this.releaseTouchDir();
    };
    pad.addEventListener('pointerup', endMove);
    pad.addEventListener('pointercancel', endMove);
    pad.addEventListener('lostpointercapture', endMove);

    const actions = document.createElement('div');
    actions.className = 'fh-touch-actions';
    const sniffBtn = document.createElement('button');
    sniffBtn.type = 'button';
    sniffBtn.className = 'fh-touch-act';
    sniffBtn.textContent = 'Schnüffeln';
    sniffBtn.dataset.forageBtn = 'sniff';
    sniffBtn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      this.callbacks.onSniff();
    });

    this.touchInteractBtn = document.createElement('button');
    this.touchInteractBtn.type = 'button';
    this.touchInteractBtn.className = 'fh-touch-act';
    this.touchInteractBtn.textContent = 'Versteck';
    this.touchInteractBtn.disabled = true;
    this.touchInteractBtn.dataset.forageBtn = 'interact';
    this.touchInteractBtn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (!this.touchInteractBtn.disabled) {
        this.callbacks.onInteract();
      }
    });
    this.touchInteractBtn.addEventListener('click', ev => {
      if (ev.detail === 0) this.callbacks.onInteract();
    });

    if (this.garden === 'forage' || this.garden === 'owl' || this.garden === 'fox' || this.garden === 'badger') actions.append(sniffBtn);
    actions.append(this.touchInteractBtn);
    this.touchLayer.append(pad, actions);

    root.append(top, centerBottom, this.touchLayer);
    document.body.appendChild(root);
    this.root = root;
  }
}
