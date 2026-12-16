import type * as Phaser from 'phaser';
import { gaitForDeflection, MOBILE_CONTROLS } from '../config/mobileControls';
import { GAME_EVENTS, type HudSnapshot } from '../scenes/SceneEvents';
import { touchIconUrl, type TouchIcon } from './touchIcons';
import type { InteractionAction } from '../systems/InteractionTargets';
import { VirtualJoystick } from './VirtualJoystick';

export async function requestLandscapeFullscreen(): Promise<boolean> {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
    return Boolean(document.fullscreenElement);
  } catch {
    return false;
  }
}

export function canRequestFullscreen(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.documentElement.requestFullscreen === 'function'
  );
}

/** `?touch=1` forces the touch controls on a desktop, `?touch=qa` also shows zones, pointers and values. */
function touchParam(): string | null {
  return new URLSearchParams(window.location.search).get('touch');
}

export function isTouchGameplayEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const forced = touchParam();
  if (forced === '1' || forced === 'qa') return true;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
    return true;
  }
  return 'ontouchstart' in window && navigator.maxTouchPoints > 0;
}

/** Caption under the action button: what a tap does right now. */
const ACTION_LABELS: Readonly<Record<InteractionAction, string>> = {
  eat: 'Fressen',
  dig: 'Wühlen',
  climb: 'Klettern',
  nest: 'Schlafplatz',
  inspect: 'Ansehen',
  drink: 'Trinken',
  swim_exit: 'Raus',
  struggle: 'Befreien'
};

class TouchButton {
  public readonly element = document.createElement('div');
  private readonly iconElement = document.createElement('span');
  private readonly labelElement = document.createElement('span');
  private label = '';
  private pointerId: number | null = null;
  private icon: TouchIcon | null = null;

  constructor(
    className: string,
    ariaLabel: string,
    isBlocked: () => boolean,
    onPress: () => void,
    private readonly onRelease?: () => void
  ) {
    const el = this.element;
    el.className = `igel-touch-btn ${className}`;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', ariaLabel);
    this.iconElement.className = 'igel-touch-btn-icon';
    this.labelElement.className = 'igel-touch-btn-label';
    el.append(this.iconElement, this.labelElement);

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.pointerId !== null || isBlocked()) return;
      this.pointerId = e.pointerId;
      capture(el, e.pointerId);
      el.classList.add('is-pressed');
      onPress();
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId === this.pointerId) this.release();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  public get pointer(): number | null {
    return this.pointerId;
  }

  public release(): void {
    if (this.pointerId === null) return;
    this.pointerId = null;
    this.element.classList.remove('is-pressed');
    this.onRelease?.();
  }

  public setIcon(icon: TouchIcon): void {
    if (icon === this.icon) return;
    this.icon = icon;
    this.iconElement.style.backgroundImage = touchIconUrl(icon);
  }

  public setLabel(label: string): void {
    if (label === this.label) return;
    this.label = label;
    this.labelElement.textContent = label;
  }

  public toggle(className: string, on: boolean): void {
    this.element.classList.toggle(className, on);
  }
}

function capture(el: HTMLElement, pointerId: number): void {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Synthetic pointers cannot be captured.
  }
}

/**
 * The touch controls as HTML above the canvas, so camera and zoom never move them:
 * left thumb a floating joystick, right thumb curl (large), interact and senses (held).
 * Every control belongs to the one pointer that pressed it. It only reports actions as game events;
 * `InputController` merges them with the keyboard.
 */
export class MobileTouchOverlay {
  private readonly root = document.createElement('div');
  private readonly joyZone = document.createElement('div');
  private readonly joyBase = document.createElement('div');
  private readonly joyKnob = document.createElement('div');
  private readonly joystick = new VirtualJoystick();
  private readonly curlBtn: TouchButton;
  private readonly interactBtn: TouchButton;
  private readonly senseBtn: TouchButton;
  private readonly qaText: HTMLPreElement | null;
  private readonly portrait = window.matchMedia('(orientation: portrait)');
  private readonly sentAxis = { x: 0, y: 0 };

  private enabled = false;
  private modalHidden = false;
  private destroyed = false;
  private interactReady = false;

  constructor(private readonly game: Phaser.Game) {
    const { joystick, buttons } = MOBILE_CONTROLS;
    this.root.className = 'igel-touch-layer';
    this.root.style.setProperty('--joy-size', `${joystick.diameterPx}px`);
    this.root.style.setProperty('--curl-size', `${buttons.curlPx}px`);
    this.root.style.setProperty('--interact-size', `${buttons.interactPx}px`);
    this.root.style.setProperty('--sense-size', `${buttons.sensePx}px`);
    this.root.style.setProperty('--btn-gap', `${buttons.gapPx}px`);

    this.joyZone.className = 'igel-joy-zone';
    this.joyBase.className = 'igel-joy-base';
    this.joyKnob.className = 'igel-joy-knob';
    this.joyBase.appendChild(this.joyKnob);

    const blocked = (): boolean => this.modalHidden;
    const act = (action: string): void => {
      this.game.events.emit(GAME_EVENTS.TOUCH_ACTION, action);
    };
    this.curlBtn = new TouchButton('igel-btn-curl', 'Einrollen / Ausrollen', blocked, () => act('curl'));
    this.interactBtn = new TouchButton(
      'igel-btn-interact',
      'Interagieren',
      () => this.modalHidden || !this.interactReady,
      () => act('interact')
    );
    this.senseBtn = new TouchButton(
      'igel-btn-sense',
      'Sinne: gedrückt halten',
      blocked,
      () => act('sense_start'),
      () => act('sense_end')
    );
    this.curlBtn.setIcon('curl');
    this.curlBtn.setLabel('Einrollen');
    this.interactBtn.setIcon('none');
    this.senseBtn.setIcon('sense');
    this.senseBtn.setLabel('Schnüffeln');

    const cluster = document.createElement('div');
    cluster.className = 'igel-action-cluster';
    cluster.append(this.senseBtn.element, this.interactBtn.element, this.curlBtn.element);
    this.root.append(this.joyZone, this.joyBase, cluster);

    this.qaText = touchParam() === 'qa' ? document.createElement('pre') : null;
    if (this.qaText) {
      this.qaText.className = 'igel-touch-qa';
      this.root.append(this.qaText);
      this.root.classList.add('is-qa');
      // Handle for tests/e2e/mobile-controls.mjs.
      (window as unknown as { __igelGame?: Phaser.Game }).__igelGame = game;
    }
    document.body.appendChild(this.root);

    this.joyZone.addEventListener('pointerdown', this.onJoyDown);
    this.joyZone.addEventListener('pointermove', this.onJoyMove);
    this.joyZone.addEventListener('pointerup', this.onJoyEnd);
    this.joyZone.addEventListener('pointercancel', this.onJoyEnd);
    this.joyZone.addEventListener('lostpointercapture', this.onJoyEnd);
    // Keeps iOS from opening its magnifier and Android its context menu under a resting thumb.
    this.root.addEventListener('touchstart', preventDefault, { passive: false });
    this.root.addEventListener('contextmenu', preventDefault);

    window.addEventListener('pointerdown', this.onGlobalTouchDetect, { passive: true });
    window.addEventListener('blur', this.releaseAll);
    window.addEventListener('pagehide', this.releaseAll);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.portrait.addEventListener('change', this.onOrientationChange);
    this.setEnabled(isTouchGameplayEnvironment());
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.root.classList.toggle('is-active', enabled);
    if (!enabled) this.releaseAll();
  }

  public setModalOpen(open: boolean): void {
    this.modalHidden = open;
    this.root.classList.toggle('is-hidden-modal', open);
    if (open) this.releaseAll();
  }

  public syncHud(snapshot: HudSnapshot): void {
    if (!this.enabled || this.destroyed) return;
    this.interactReady = snapshot.interaction !== null;
    this.interactBtn.setIcon(snapshot.interaction ?? 'none');
    this.interactBtn.setLabel(snapshot.interaction ? ACTION_LABELS[snapshot.interaction] : '');
    this.interactBtn.toggle('is-ready', this.interactReady);
    this.curlBtn.setIcon(snapshot.isCurled ? 'uncurl' : 'curl');
    this.curlBtn.setLabel(snapshot.isCurled ? 'Aufrollen' : 'Einrollen');
    this.curlBtn.toggle('is-toggled', snapshot.isCurled);
    this.senseBtn.toggle('is-toggled', snapshot.isSniffing);
    if (this.qaText) this.updateQa(this.qaText, snapshot);
  }

  /** Lets go of everything: no finger may keep steering after an interruption. */
  public readonly releaseAll = (): void => {
    this.joystick.reset();
    this.showJoystick();
    this.sendAxis();
    this.curlBtn.release();
    this.interactBtn.release();
    this.senseBtn.release();
  };

  public destroy(): void {
    if (this.destroyed) return;
    this.releaseAll();
    this.destroyed = true;
    window.removeEventListener('pointerdown', this.onGlobalTouchDetect);
    window.removeEventListener('blur', this.releaseAll);
    window.removeEventListener('pagehide', this.releaseAll);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.portrait.removeEventListener('change', this.onOrientationChange);
    this.root.remove();
  }

  private readonly onJoyDown = (e: PointerEvent): void => {
    e.preventDefault();
    if (this.modalHidden) return;
    const rect = this.joyBase.getBoundingClientRect();
    const floating = MOBILE_CONTROLS.joystick.mode === 'floating';
    const x = floating ? e.clientX : rect.left + rect.width / 2;
    const y = floating ? e.clientY : rect.top + rect.height / 2;
    if (!this.joystick.start(e.pointerId, x, y, rect.width / 2)) return;
    capture(this.joyZone, e.pointerId);
    this.joystick.move(e.pointerId, e.clientX, e.clientY);
    this.showJoystick();
    this.sendAxis();
  };

  private readonly onJoyMove = (e: PointerEvent): void => {
    if (!this.joystick.move(e.pointerId, e.clientX, e.clientY)) return;
    this.showJoystick();
    this.sendAxis();
  };

  private readonly onJoyEnd = (e: PointerEvent): void => {
    if (!this.joystick.end(e.pointerId)) return;
    this.showJoystick();
    this.sendAxis();
  };

  private readonly onGlobalTouchDetect = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' && !this.enabled && !this.destroyed) this.setEnabled(true);
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) this.releaseAll();
  };

  /** Turned to portrait, the "please rotate" card covers the game, so the hedgehog must not be in danger behind it. */
  private readonly onOrientationChange = (e: MediaQueryListEvent): void => {
    this.releaseAll();
    if (e.matches && this.enabled && !this.modalHidden && !document.body.classList.contains('allow-portrait')) {
      this.game.events.emit(GAME_EVENTS.TOUCH_ACTION, 'pause');
    }
  };

  private showJoystick(): void {
    const { joystick, joyBase, joyKnob } = this;
    const held = joystick.pointerId !== null;
    joyBase.classList.toggle('is-held', held);
    // At rest the stylesheet puts the base in its corner.
    joyBase.style.left = held ? `${joystick.originX}px` : '';
    joyBase.style.top = held ? `${joystick.originY}px` : '';
    joyKnob.style.transform = `translate(calc(-50% + ${joystick.knobX.toFixed(1)}px), calc(-50% + ${joystick.knobY.toFixed(1)}px))`;
  }

  private sendAxis(): void {
    const { x, y } = this.joystick.axis;
    if (x === this.sentAxis.x && y === this.sentAxis.y) return;
    this.sentAxis.x = x;
    this.sentAxis.y = y;
    this.game.events.emit(GAME_EVENTS.TOUCH_AXIS, this.sentAxis);
  }

  private updateQa(out: HTMLPreElement, snapshot: HudSnapshot): void {
    const { joystick, curlBtn, interactBtn, senseBtn } = this;
    out.textContent = [
      `Finger  Stick ${joystick.pointerId ?? '–'}  Rollen ${curlBtn.pointer ?? '–'}  Aktion ${interactBtn.pointer ?? '–'}  Sinne ${senseBtn.pointer ?? '–'}`,
      `Vektor  ${joystick.axis.x.toFixed(2)} / ${joystick.axis.y.toFixed(2)}  Auslenkung ${Math.round(joystick.deflection * 100)} % (${gaitForDeflection(joystick.deflection)})`,
      `Tempo   ${snapshot.debug.speed} px/s  Richtung ${snapshot.debug.facing}`,
      `Ziel    ${snapshot.debug.interactionTarget ?? '–'}  → ${snapshot.interaction ?? '–'}`,
      `Anzeige ${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}`
    ].join('\n');
  }
}

function preventDefault(e: Event): void {
  e.preventDefault();
}
