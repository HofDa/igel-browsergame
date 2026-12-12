import * as Phaser from 'phaser';

interface Firefly {
  /** Two soft rings, the inner one brighter */
  glow: Phaser.GameObjects.Arc[];
  spark: Phaser.GameObjects.Rectangle;
  phase: number;
  pace: number;
}

/** A handful of fireflies drifting around a place; each one lights up and fades at its own pace. */
export class Fireflies {
  private readonly flies: Firefly[] = [];
  private time = 0;

  constructor(scene: Phaser.Scene, private readonly area: { x: number; y: number; rx: number; ry: number }, count: number) {
    for (let i = 0; i < count; i++) {
      const depth = area.y + area.ry + 200;
      this.flies.push({
        glow: [5, 2.5].map(radius => scene.add.circle(0, 0, radius, 0xd8f25a, 0.2).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth)),
        spark: scene.add.rectangle(0, 0, 1.5, 1.5, 0xfdffc4).setDepth(depth + 1),
        phase: i * 2.4,
        pace: 0.8 + ((i * 7) % 5) * 0.12
      });
    }
    this.update(0);
  }

  public update(deltaMs: number): void {
    this.time += Math.min(deltaMs, 100) / 1000;
    const { x, y, rx, ry } = this.area;
    for (const { glow, spark, phase, pace } of this.flies) {
      const t = this.time * pace;
      // Two slow swings of unrelated length on each axis never look like a circle.
      const px = x + rx * (0.65 * Math.sin(t * 0.31 + phase) + 0.35 * Math.sin(t * 0.83 + phase * 2.7));
      const py = y + ry * (0.65 * Math.cos(t * 0.27 + phase * 1.9) + 0.35 * Math.sin(t * 0.71 + phase));
      const light = Math.max(0, Math.sin(t * 1.9 + phase * 3)) ** 1.5;
      for (const ring of glow) ring.setPosition(px, py).setAlpha(light).setScale(0.7 + 0.5 * light);
      spark.setPosition(px, py).setAlpha(0.25 + 0.75 * light);
    }
  }
}
