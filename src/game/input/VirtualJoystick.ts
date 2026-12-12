import { speedForDeflection } from '../config/mobileControls';

/**
 * The joystick without its looks: which finger holds it, where its centre is and what it says.
 * The centre stays where the finger went down; only that finger can move or release it.
 */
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

  public start(pointerId: number, originX: number, originY: number, radius: number): boolean {
    if (this.pointerId !== null) return false;
    this.pointerId = pointerId;
    this.originX = originX;
    this.originY = originY;
    this.radius = Math.max(1, radius);
    return true;
  }

  public move(pointerId: number, x: number, y: number): boolean {
    if (pointerId !== this.pointerId) return false;
    const dx = x - this.originX;
    const dy = y - this.originY;
    const distance = Math.hypot(dx, dy);
    this.deflection = Math.min(1, distance / this.radius);
    const speed = speedForDeflection(this.deflection);
    const nx = distance > 0 ? dx / distance : 0;
    const ny = distance > 0 ? dy / distance : 0;
    this.knobX = nx * this.deflection * this.radius;
    this.knobY = ny * this.deflection * this.radius;
    this.axis.x = nx * speed;
    this.axis.y = ny * speed;
    return true;
  }

  public end(pointerId: number): boolean {
    if (pointerId !== this.pointerId) return false;
    this.reset();
    return true;
  }

  public reset(): void {
    this.pointerId = null;
    this.knobX = this.knobY = this.deflection = 0;
    this.axis.x = this.axis.y = 0;
  }
}
