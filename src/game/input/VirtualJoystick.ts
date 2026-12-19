import { speedForDeflection } from '../config/mobileControls';

/** Suppress small sideways drift on straight paths. Blend back to true analog steering by ~15°. */
function straighten(component: number, along: number): number {
  const ratio = Math.abs(component / along);
  if (ratio >= 0.26) return component;
  if (ratio <= 0.08) return 0;
  const t = (ratio - 0.08) / 0.18;
  return component * t * t * (3 - 2 * t);
}

/** One thumb owns the stick until it lifts, even if it leaves the activation zone. */
export class VirtualJoystick {
  public pointerId: number | null = null;
  public originX = 0;
  public originY = 0;
  /** Knob position relative to the centre, kept within the radius. */
  public knobX = 0;
  public knobY = 0;
  /** 0..1 */
  public deflection = 0;
  /** Movement: direction times speed fraction, never longer than 1. */
  public readonly axis = { x: 0, y: 0 };
  private radius = 1;
  private floating = true;
  private lastX = 0;
  private lastY = 0;
  private resting = false;

  public start(pointerId: number, originX: number, originY: number, radius: number, floating = true): boolean {
    if (this.pointerId !== null) return false;
    this.pointerId = pointerId;
    this.originX = originX;
    this.originY = originY;
    this.lastX = originX;
    this.lastY = originY;
    this.radius = Math.max(1, radius);
    this.floating = floating;
    return true;
  }

  public move(pointerId: number, x: number, y: number): boolean {
    if (pointerId !== this.pointerId) return false;
    if (this.resting && Math.hypot(x - this.lastX, y - this.lastY) < 12) return false;
    this.resting = false;
    this.lastX = x;
    this.lastY = y;
    const dx = x - this.originX;
    const dy = y - this.originY;
    const distance = Math.hypot(dx, dy);
    this.deflection = Math.min(1, distance / this.radius);
    const speed = speedForDeflection(this.deflection);
    const scale = distance > this.radius ? this.radius / distance : 1;
    this.knobX = dx * scale;
    this.knobY = dy * scale;
    if (this.floating && distance > this.radius) {
      // Take up the excess drag. Reversing never requires retracing a long swipe.
      this.originX = x - this.knobX;
      this.originY = y - this.knobY;
    }
    if (!speed) {
      this.axis.x = this.axis.y = 0;
      return true;
    }
    const steerX = straighten(dx, dy);
    const steerY = straighten(dy, dx);
    const gain = speed / Math.hypot(steerX, steerY);
    this.axis.x = steerX * gain;
    this.axis.y = steerY * gain;
    return true;
  }

  /** Tapping dig while walking stops the stick. A deliberate new drag can still interrupt digging. */
  public rest(): void {
    if (this.pointerId === null) return;
    this.resting = true;
    if (this.floating) {
      this.originX = this.lastX;
      this.originY = this.lastY;
    }
    this.knobX = this.knobY = this.deflection = 0;
    this.axis.x = this.axis.y = 0;
  }

  public end(pointerId: number): boolean {
    if (pointerId !== this.pointerId) return false;
    this.reset();
    return true;
  }

  public reset(): void {
    this.pointerId = null;
    this.resting = false;
    this.knobX = this.knobY = this.deflection = 0;
    this.axis.x = this.axis.y = 0;
  }
}
