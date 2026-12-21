import * as Phaser from 'phaser';

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  sniffPressed: boolean;
  /** The senses button is held down. */
  senseHeld: boolean;
  interactPressed: boolean;
  curlPressed: boolean;
  stoneyPressed: boolean;
  mapPressed: boolean;
  radioPressed: boolean;
  pausePressed: boolean;
  notesPressed: boolean;
  debugTogglePressed: boolean;
  debugSpeedPressed: boolean;
  debugResetNightPressed: boolean;
  debugFoodMarkersPressed: boolean;
  debugCollidersPressed: boolean;
}

interface MovementKeys {
  shift: Phaser.Input.Keyboard.Key;
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  w: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  s: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
}

interface ActionQueue {
  sniff: boolean;
  interact: boolean;
  curl: boolean;
  stoney: boolean;
  map: boolean;
  radio: boolean;
  pause: boolean;
  notes: boolean;
  debugToggle: boolean;
  debugSpeed: boolean;
  debugResetNight: boolean;
  debugFoodMarkers: boolean;
  debugColliders: boolean;
}

/**
 * Decoupled input layer: keyboard and touch end up in the same snapshot, so the game cannot tell them apart.
 * One-shot actions are latched on keydown events so rapid taps are never dropped
 * between animation frames.
 */
export class InputController {
  private readonly scene: Phaser.Scene;
  private readonly moveKeys: MovementKeys | null;
  private readonly queued: ActionQueue = {
    sniff: false,
    interact: false,
    curl: false,
    stoney: false,
    map: false,
    radio: false,
    pause: false,
    notes: false,
    debugToggle: false,
    debugSpeed: false,
    debugResetNight: false,
    debugFoodMarkers: false,
    debugColliders: false
  };
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private senseHeld = false;

  private readonly onWindowBlur = (): void => {
    this.resetHeldInputs();
  };

  private readonly onVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.resetHeldInputs();
    }
  };

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', this.onWindowBlur);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('blur', this.onWindowBlur);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.onVisibilityChange);
      }
    });

    const kb = scene.input.keyboard;
    if (!kb) {
      this.moveKeys = null;
      return;
    }

    const KC = Phaser.Input.Keyboard.KeyCodes;
    this.moveKeys = {
      shift: kb.addKey(KC.SHIFT, false),
      up: kb.addKey(KC.UP, true),
      down: kb.addKey(KC.DOWN, true),
      left: kb.addKey(KC.LEFT, true),
      right: kb.addKey(KC.RIGHT, true),
      w: kb.addKey(KC.W, true),
      a: kb.addKey(KC.A, true),
      s: kb.addKey(KC.S, true),
      d: kb.addKey(KC.D, true)
    };

    const bindAction = (
      keyCode: number,
      action: keyof ActionQueue,
      enableCapture = true
    ): void => {
      const key = kb.addKey(keyCode, enableCapture);
      key.on('down', () => {
        this.queued[action] = true;
      });
    };

    bindAction(KC.E, 'sniff', true);
    bindAction(KC.SPACE, 'sniff', true);
    bindAction(KC.F, 'interact', true);
    bindAction(KC.C, 'curl', true);
    bindAction(KC.Q, 'stoney', true);
    bindAction(KC.M, 'map', true);
    bindAction(KC.R, 'radio', true);
    bindAction(KC.ESC, 'pause', true);
    bindAction(KC.P, 'pause', true);
    bindAction(KC.N, 'notes', true);
    bindAction(KC.F3, 'debugToggle', true);
    bindAction(KC.BACKTICK, 'debugToggle', false);
    bindAction(KC.ONE, 'debugSpeed', false);
    bindAction(KC.TWO, 'debugResetNight', false);
    bindAction(KC.THREE, 'debugFoodMarkers', false);
    bindAction(KC.FOUR, 'debugColliders', false);
  }

  /** Touch joystick */
  public setVirtualAxis(x: number, y: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  public queueVirtualSniff(): void {
    this.queued.sniff = true;
  }

  /** Pressing the senses button sniffs once; holding it keeps sniffing. */
  public setVirtualSense(held: boolean): void {
    if (held && !this.senseHeld) this.queued.sniff = true;
    this.senseHeld = held;
  }

  public queueVirtualInteract(): void {
    this.queued.interact = true;
  }

  public queueVirtualCurl(): void {
    this.queued.curl = true;
  }

  public queueVirtualStoney(): void {
    this.queued.stoney = true;
  }

  /** Setzt gehaltene Tasten/Achsen zurück (z. B. bei Tab-Wechsel oder Fokusverlust). */
  public resetHeldInputs(): void {
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.senseHeld = false;
    this.queued.sniff = false;
    this.queued.interact = false;
    this.queued.curl = false;
    this.queued.stoney = false;
    this.queued.map = false;
    this.queued.radio = false;
    this.queued.pause = false;
    this.queued.notes = false;
    this.queued.debugToggle = false;
    this.queued.debugSpeed = false;
    this.queued.debugResetNight = false;
    this.queued.debugFoodMarkers = false;
    this.queued.debugColliders = false;
    this.scene.input.keyboard?.resetKeys();
  }

  public sample(): InputSnapshot {
    let kbX = 0;
    let kbY = 0;

    if (this.moveKeys) {
      if (this.moveKeys.left.isDown || this.moveKeys.a.isDown) kbX -= 1;
      if (this.moveKeys.right.isDown || this.moveKeys.d.isDown) kbX += 1;
      if (this.moveKeys.up.isDown || this.moveKeys.w.isDown) kbY -= 1;
      if (this.moveKeys.down.isDown || this.moveKeys.s.isDown) kbY += 1;
    }

    if (this.moveKeys?.shift.isDown) {
      const gain = 0.25 / Math.max(1, Math.hypot(kbX, kbY));
      kbX *= gain;
      kbY *= gain;
    }
    const snapshot: InputSnapshot = {
      moveX: kbX !== 0 ? kbX : this.virtualMoveX,
      moveY: kbY !== 0 ? kbY : this.virtualMoveY,
      sniffPressed: this.queued.sniff,
      senseHeld: this.senseHeld,
      interactPressed: this.queued.interact,
      curlPressed: this.queued.curl,
      stoneyPressed: this.queued.stoney,
      mapPressed: this.queued.map,
      radioPressed: this.queued.radio,
      pausePressed: this.queued.pause,
      notesPressed: this.queued.notes,
      debugTogglePressed: this.queued.debugToggle,
      debugSpeedPressed: this.queued.debugSpeed,
      debugResetNightPressed: this.queued.debugResetNight,
      debugFoodMarkersPressed: this.queued.debugFoodMarkers,
      debugCollidersPressed: this.queued.debugColliders
    };

    this.queued.sniff = false;
    this.queued.interact = false;
    this.queued.curl = false;
    this.queued.stoney = false;
    this.queued.map = false;
    this.queued.radio = false;
    this.queued.pause = false;
    this.queued.notes = false;
    this.queued.debugToggle = false;
    this.queued.debugSpeed = false;
    this.queued.debugResetNight = false;
    this.queued.debugFoodMarkers = false;
    this.queued.debugColliders = false;

    return snapshot;
  }
}
