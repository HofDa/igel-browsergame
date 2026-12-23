import type * as Phaser from 'phaser';
import { gaitForDeflection, MOBILE_CONTROLS } from '../config/mobileControls';
import { GAME_EVENTS, type DebugTelemetry, type HudSnapshot, type TouchAction } from '../scenes/SceneEvents';
import { setShown } from '../pageWrites';
import { prepareTouchIcons, touchIconUrl, type TouchIcon } from './touchIcons';
import type { InteractionAction } from '../systems/InteractionTargets';
import { isTouchGameplayEnvironment, touchParam } from './touchDevice';
import { readTouchPreferences, saveTouchPreferences, type TouchPreferences } from './touchPreferences';
import { VirtualJoystick } from './VirtualJoystick';

export type TouchHudSnapshot = Pick<
  HudSnapshot,
  'interaction' | 'isCurled' | 'isSniffing' | 'isDigging' | 'isSwimming' | 'isEntangled' | 'isClimbing'
> & {
  actionLabel?: string;
  debug: Pick<DebugTelemetry, 'speed' | 'facing' | 'interactionTarget'>;
};

/** The picture and caption describe the result of tapping right now. */
const ACTIONS: Readonly<Record<InteractionAction, [TouchIcon, string]>> = {
  eat: ['eat', 'Fressen'],
  dig: ['dig', 'Wühlen'],
  climb: ['climb', 'Klettern'],
  nest: ['nest', 'Schlafplatz'],
  gather: ['leaf', 'Aufheben'],
  insulate: ['nest', 'Ablegen'],
  hibernate: ['curl', 'Schlafen'],
  inspect: ['inspect', 'Ansehen'],
  drink: ['drink', 'Trinken'],
  swim_exit: ['swim_exit', 'Raus'],
  struggle: ['struggle', 'Befreien'],
  talk: ['talk', 'Sprechen'],
  read: ['read', 'Lesen']
};

class TouchButton {
  public readonly element = document.createElement('button');
  private readonly iconElement = document.createElement('span');
  private readonly labelElement = document.createElement('span');
  private label = '';
  private pointerId: number | null = null;
  private icon: TouchIcon | null = null;

  constructor(
    className: string,
    ariaLabel: string,
    onPress: () => void,
    private readonly onRelease?: () => void
  ) {
    const el = this.element;
    el.className = `igel-touch-btn ${className}`;
    el.type = 'button';
    el.setAttribute('aria-label', ariaLabel);
    this.iconElement.className = 'igel-touch-btn-icon';
    this.labelElement.className = 'igel-touch-btn-label';
    el.append(this.iconElement, this.labelElement);

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.button !== 0 || this.pointerId !== null || el.getAttribute('aria-disabled') === 'true') return;
      this.pointerId = e.pointerId;
      capture(el, e.pointerId);
      el.classList.add('is-pressed');
      onPress();
    });
    // Voice control and keyboard activation have no preceding pointerdown.
    el.addEventListener('click', e => {
      if (e.detail !== 0 || this.pointerId !== null || el.getAttribute('aria-disabled') === 'true') return;
      onPress();
      this.onRelease?.();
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

  public attribute(name: string, value: string): void {
    if (this.element.getAttribute(name) !== value) this.element.setAttribute(name, value);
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
 * a movable stick on one side, a mirrored arc of three buttons on the other.
 * Every control belongs to the one pointer that pressed it. It only reports actions as game events;
 * `InputController` merges them with the keyboard.
 */
export class MobileTouchOverlay {
  private readonly root = document.createElement('div');
  private readonly joyZone = document.createElement('div');
  private readonly joyRest = document.createElement('div');
  private readonly joyBase = document.createElement('div');
  private readonly joyKnob = document.createElement('div');
  private readonly joyHeading = document.createElement('div');
  private readonly joystick = new VirtualJoystick();
  private readonly curlBtn: TouchButton;
  private readonly interactBtn: TouchButton;
  private readonly senseBtn: TouchButton;
  private readonly stoneyBtn = document.createElement('button');
  private stoneyPointerId: number | null = null;
  private readonly qaText: HTMLPreElement | null;
  private readonly portrait = window.matchMedia('(orientation: portrait)');
  private readonly sentAxis = { x: 0, y: 0 };

  private enabled = false;
  private modalHidden = false;
  private destroyed = false;
  private settings = readTouchPreferences();
  private restX = 0;
  private restY = 0;
  private lastAction?: InteractionAction | null;
  private lastActionLabel?: string;
  private lastCurled?: boolean;
  private lastSniffing?: boolean;
  private digging = false;

  /** Without a whole game behind it, it is only there to be looked at (see Rehearsal). */
  constructor(private readonly game: Phaser.Game | { events: { emit(event: string, action: unknown): boolean } }, parent: Node = document.body) {
    const { joystick, buttons } = MOBILE_CONTROLS;
    this.root.className = 'igel-touch-layer';
    this.root.style.setProperty('--joy-size', `${joystick.diameterPx}px`);
    this.root.style.setProperty('--curl-size', `${buttons.curlPx}px`);
    this.root.style.setProperty('--interact-size', `${buttons.interactPx}px`);
    this.root.style.setProperty('--sense-size', `${buttons.sensePx}px`);
    this.root.style.setProperty('--btn-gap', `${buttons.gapPx}px`);
    this.applyPreferences();

    this.joyZone.className = 'igel-joy-zone';
    this.joyRest.className = 'igel-joy-rest';
    this.joyBase.className = 'igel-joy-base';
    this.joyKnob.className = 'igel-joy-knob';
    this.joyHeading.className = 'igel-joy-heading';
    this.joyBase.append(this.joyHeading, this.joyKnob);
    this.joyRest.append(this.joyBase);

    const act = (action: TouchAction): void => {
      if (action !== 'sense_end') {
        if (this.modalHidden || !this.enabled) return;
        if (this.settings.vibration) navigator.vibrate?.(action === 'curl' ? 16 : 9);
      }
      this.game.events.emit(GAME_EVENTS.TOUCH_ACTION, action);
    };
    this.curlBtn = new TouchButton('igel-btn-curl', 'Einrollen', () => act('curl'));
    this.interactBtn = new TouchButton('igel-btn-interact', 'Aktion', () => act('interact'));
    this.senseBtn = new TouchButton(
      'igel-btn-sense',
      'Schnüffeln · für leise Schritte halten',
      () => act('sense_start'),
      () => act('sense_end')
    );
    prepareTouchIcons();
    this.curlBtn.setIcon('curl');
    this.curlBtn.setLabel('Einrollen');
    this.interactBtn.setIcon('none');
    this.interactBtn.setLabel('Aktion');
    this.interactBtn.attribute('aria-disabled', 'true');
    this.senseBtn.setIcon('sense');
    this.senseBtn.setLabel('Schnüffeln');

    const cluster = document.createElement('div');
    cluster.className = 'igel-action-cluster';
    this.stoneyBtn.type = 'button';
    this.stoneyBtn.className = 'igel-btn-stoney';
    this.stoneyBtn.hidden = true;
    this.stoneyBtn.setAttribute('aria-label', 'Stoney rufen');
    this.stoneyBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.button !== 0 || this.stoneyPointerId !== null || this.stoneyBtn.getAttribute('aria-disabled') === 'true') return;
      this.stoneyPointerId = e.pointerId;
      capture(this.stoneyBtn, e.pointerId);
      this.stoneyBtn.classList.add('is-pressed');
      act('stoney');
    });
    this.stoneyBtn.addEventListener('click', (e) => {
      if (e.detail !== 0 || this.stoneyPointerId !== null || this.stoneyBtn.getAttribute('aria-disabled') === 'true') return;
      act('stoney');
    });
    const endStoney = (e: PointerEvent): void => {
      if (e.pointerId === this.stoneyPointerId) {
        this.stoneyPointerId = null;
        this.stoneyBtn.classList.remove('is-pressed');
      }
    };
    this.stoneyBtn.addEventListener('pointerup', endStoney);
    this.stoneyBtn.addEventListener('pointercancel', endStoney);
    this.stoneyBtn.addEventListener('lostpointercapture', endStoney);
    cluster.append(this.stoneyBtn, this.senseBtn.element, this.interactBtn.element, this.curlBtn.element);
    this.root.append(this.joyZone, this.joyRest, cluster);

    this.qaText = touchParam() === 'qa' && 'scene' in game ? document.createElement('pre') : null;
    if (this.qaText) {
      this.qaText.className = 'igel-touch-qa';
      this.root.append(this.qaText);
      this.root.classList.add('is-qa');
      // Handle for tests/e2e/mobile-controls.mjs.
      (window as unknown as { __igelGame?: unknown }).__igelGame = game;
    }
    parent.appendChild(this.root);

    this.joyZone.addEventListener('pointerdown', this.onJoyDown);
    // Window also receives the last event if capture isn't available or the finger leaves its target.
    window.addEventListener('pointermove', this.onJoyMove);
    window.addEventListener('pointerup', this.onPointerEnd);
    window.addEventListener('pointercancel', this.onPointerEnd);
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

  public get preferences(): Readonly<TouchPreferences> {
    return this.settings;
  }

  public configure(changes: Partial<TouchPreferences>): void {
    this.releaseAll();
    this.settings = { ...this.settings, ...changes };
    this.applyPreferences();
    saveTouchPreferences(this.settings);
    if (changes.vibration) navigator.vibrate?.(16);
  }

  private applyPreferences(): void {
    this.root.dataset.stick = this.settings.stickSide;
    this.root.dataset.mode = this.settings.stickMode;
    this.root.classList.toggle('is-large', this.settings.large);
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

  /** Something is happening that one only looks at: the buttons get out of the picture. */
  public setWatching(on: boolean): void {
    if (this.root.classList.contains('is-watching') === on) return;
    this.root.classList.toggle('is-watching', on);
    if (on) this.releaseAll();
  }

  /** Puts a steady frame round the one control somebody is talking about. */
  public frame(part: string | null): void {
    if ((this.root.dataset.frame ?? null) === part) return;
    if (part) this.root.dataset.frame = part;
    else delete this.root.dataset.frame;
  }

  public syncHud(snapshot: TouchHudSnapshot): void {
    if (!this.enabled || this.destroyed) return;
    const { interaction, isCurled, isSniffing } = snapshot;
    if (snapshot.isDigging && !this.digging && this.joystick.pointerId !== null) {
      this.joystick.rest();
      this.showJoystick();
      this.sendAxis();
    }
    this.digging = snapshot.isDigging;
    if (interaction !== this.lastAction || snapshot.actionLabel !== this.lastActionLabel) {
      this.lastActionLabel = snapshot.actionLabel;
      this.lastAction = interaction;
      const [icon, fallback] = interaction ? ACTIONS[interaction] : ['none', 'Aktion'] as const;
      const label = snapshot.actionLabel ?? fallback;
      this.interactBtn.setIcon(icon);
      this.interactBtn.setLabel(label);
      this.interactBtn.attribute('aria-label', label);
      this.interactBtn.attribute('aria-disabled', String(!interaction));
      this.interactBtn.toggle('is-ready', Boolean(interaction));
    }
    if (isCurled !== this.lastCurled) {
      this.lastCurled = isCurled;
      const label = isCurled ? 'Ausrollen' : 'Einrollen';
      this.curlBtn.setIcon(isCurled ? 'uncurl' : 'curl');
      this.curlBtn.setLabel(label);
      this.curlBtn.attribute('aria-label', label);
      this.curlBtn.attribute('aria-pressed', String(isCurled));
      this.curlBtn.toggle('is-toggled', isCurled);
    }
    this.curlBtn.attribute('aria-disabled', String(snapshot.isSwimming || snapshot.isEntangled || snapshot.isClimbing));
    this.senseBtn.attribute('aria-disabled', String(isCurled || snapshot.isSwimming || snapshot.isClimbing || snapshot.isDigging));
    if (isSniffing !== this.lastSniffing) {
      this.lastSniffing = isSniffing;
      this.senseBtn.toggle('is-toggled', isSniffing);
      this.senseBtn.attribute('aria-pressed', String(isSniffing));
    }
    if (this.qaText) this.updateQa(this.qaText, snapshot);
  }

  public enablePartnerMenu(open: () => void): void {
    const menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'igel-partner-menu';
    menu.setAttribute('aria-label', 'Stoney – Aufträge wählen');
    menu.textContent = '•••';
    menu.onpointerdown = e => {
      if (e.button === 0 && !this.modalHidden) open();
    };
    menu.onclick = e => { if (!e.detail) open(); };
    this.stoneyBtn.after(menu);
  }

  public setPartnerPrompt(label: string | null, opts?: { kick?: boolean; disabled?: boolean }): void {
    setShown(this.stoneyBtn, Boolean(label));
    if (!label) return;
    if (this.stoneyBtn.textContent !== label) this.stoneyBtn.textContent = label;
    if (this.stoneyBtn.getAttribute('aria-label') !== label) this.stoneyBtn.setAttribute('aria-label', label);
    const disabled = String(Boolean(opts?.disabled));
    if (this.stoneyBtn.getAttribute('aria-disabled') !== disabled) this.stoneyBtn.setAttribute('aria-disabled', disabled);
    this.stoneyBtn.classList.toggle('is-kick', Boolean(opts?.kick));
  }

  /** Lets go of everything: no finger may keep steering after an interruption. */
  public readonly releaseAll = (): void => {
    this.joystick.reset();
    this.showJoystick();
    this.sendAxis();
    this.curlBtn.release();
    this.interactBtn.release();
    this.senseBtn.release();
    this.stoneyPointerId = null;
    this.stoneyBtn.classList.remove('is-pressed');
  };

  public destroy(): void {
    if (this.destroyed) return;
    this.releaseAll();
    this.destroyed = true;
    window.removeEventListener('pointerdown', this.onGlobalTouchDetect);
    window.removeEventListener('pointermove', this.onJoyMove);
    window.removeEventListener('pointerup', this.onPointerEnd);
    window.removeEventListener('pointercancel', this.onPointerEnd);
    window.removeEventListener('blur', this.releaseAll);
    window.removeEventListener('pagehide', this.releaseAll);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.portrait.removeEventListener('change', this.onOrientationChange);
    this.root.remove();
  }

  private readonly onJoyDown = (e: PointerEvent): void => {
    e.preventDefault();
    if (this.modalHidden || e.button !== 0 || this.joystick.pointerId !== null) return;
    const rect = this.joyRest.getBoundingClientRect();
    const floating = this.settings.stickMode === 'floating';
    this.restX = rect.left + rect.width / 2;
    this.restY = rect.top + rect.height / 2;
    const x = floating ? e.clientX : this.restX;
    const y = floating ? e.clientY : this.restY;
    const travel = Math.min(MOBILE_CONTROLS.joystick.travelPx, rect.width * 0.44);
    this.joystick.start(e.pointerId, x, y, travel, floating);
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

  private readonly onPointerEnd = (e: PointerEvent): void => {
    this.onJoyEnd(e);
    if (e.pointerId === this.senseBtn.pointer) this.senseBtn.release();
    if (e.pointerId === this.curlBtn.pointer) this.curlBtn.release();
    if (e.pointerId === this.interactBtn.pointer) this.interactBtn.release();
    if (e.pointerId === this.stoneyPointerId) {
      this.stoneyPointerId = null;
      this.stoneyBtn.classList.remove('is-pressed');
    }
  };

  private readonly onGlobalTouchDetect = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' && !this.enabled && !this.destroyed) this.setEnabled(true);
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) this.releaseAll();
  };

  /** Both orientations are playable. Pause if the rotation interrupted an active gesture. */
  private readonly onOrientationChange = (): void => {
    const interrupted = this.joystick.pointerId !== null || this.senseBtn.pointer !== null ||
      this.curlBtn.pointer !== null || this.interactBtn.pointer !== null || this.stoneyPointerId !== null;
    this.releaseAll();
    if (interrupted && this.enabled && !this.modalHidden) {
      // Interruptions must still pause during the brief input lock after closing a menu.
      this.game.events.emit(GAME_EVENTS.MODAL_ACTION, { type: 'open_pause' });
    }
  };

  private showJoystick(): void {
    const { joystick, joyBase, joyKnob } = this;
    const held = joystick.pointerId !== null;
    joyBase.classList.toggle('is-held', held);
    // The resting position stays in layout, so speech bubbles don't chase a moving thumb.
    joyBase.style.transform = held ? `translate3d(${joystick.originX - this.restX}px,${joystick.originY - this.restY}px,0)` : '';
    joyKnob.style.transform = held ? `translate3d(${joystick.knobX}px,${joystick.knobY}px,0)` : '';
    const { x, y } = joystick.axis;
    setShown(this.joyHeading, Boolean(x || y));
    if (x || y) this.joyHeading.style.transform = `rotate(${Math.atan2(y, x)}rad)`;
  }

  private sendAxis(): void {
    const { x, y } = this.joystick.axis;
    if (x === this.sentAxis.x && y === this.sentAxis.y) return;
    this.sentAxis.x = x;
    this.sentAxis.y = y;
    this.game.events.emit(GAME_EVENTS.TOUCH_AXIS, this.sentAxis);
  }

  private updateQa(out: HTMLPreElement, snapshot: TouchHudSnapshot): void {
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
