import type * as Phaser from 'phaser';
import type { SpriteSheetSpec } from '../art/artManifest';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from '../art/spriteFrameHelper';

export interface Step { x: number; y: number; /** Seconds to stand there, rattling at something. */ rattle?: number; then?: () => void }

/** An animal with a part to play: it stands, and it walks where the story sends it. */
export class Walker {
  public readonly sprite: Phaser.GameObjects.Sprite;
  public steps: Step[] = [];
  /** Set when it leaves for good: it fades on its last step. */
  public leaving = false;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private clock: number;

  constructor(
    scene: Phaser.Scene, private readonly sheet: SpriteSheetSpec, x: number, y: number,
    /** The clip while standing, with its direction, and the one for walking, without. */
    public stand: string, private readonly walk: string, private readonly fps: number, public speed: number
  ) {
    this.shadow = scene.add.ellipse(x, y + 2, sheet.footprint!.width * 1.2, 7, 0x0b1214, 0.36).setDepth(y - 1);
    this.sprite = scene.add.sprite(x, y, sheet.key).setDepth(y);
    this.sprite.setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
    setSpriteWorldScale(this.sprite);
    this.sprite.anims.createFromAseprite(sheet.key);
    this.clock = x % 3;
    this.pose(stand);
  }

  public get x(): number { return this.sprite.x; }
  public get y(): number { return this.sprite.y; }

  private pose(tag: string): void {
    applyDirectionalSpriteFrame(this.sprite, this.sheet, tag, false, Math.floor(this.clock * (tag === this.stand ? this.fps : 10)));
  }

  public setAlpha(alpha: number): void {
    this.sprite.setAlpha(alpha);
    this.shadow.setAlpha(alpha);
  }

  public setShadow(visible: boolean): void {
    this.shadow.setVisible(visible);
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }

  public update(dt: number): void {
    this.clock += dt;
    const to = this.steps[0];
    if (!to) return this.pose(this.stand);
    const dx = to.x - this.x, dy = to.y - this.y, d = Math.hypot(dx, dy), step = this.speed * dt;
    if (d > step) {
      const x = this.x + (dx / d) * step, y = this.y + (dy / d) * step;
      this.sprite.setPosition(x, y).setDepth(y);
      this.shadow.setPosition(x, y + 2).setDepth(y - 1);
      if (this.leaving && this.steps.length === 1) this.setAlpha(Math.min(1, d / 70));
      return this.pose(`${this.walk}_${Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'}`);
    }
    if (to.rattle && to.rattle > 0) {
      to.rattle -= dt;
      this.sprite.setX(to.x - (Math.floor(this.clock * 14) % 2) * 2);
      return this.pose('idle_w');
    }
    this.steps.shift();
    to.then?.();
  }
}
