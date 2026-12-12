import type * as Phaser from 'phaser';
import type { InteractionTarget } from '../systems/InteractionTargets';

/** A small arrowhead bobbing over the thing the interaction button would act on. */
export class InteractionMarker {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private time = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.graphics = scene.add.graphics().setDepth(depth).setVisible(false);
    this.graphics.fillStyle(0x14261c, 0.75).fillRect(-5, -1, 10, 3).fillRect(-4, 2, 8, 1).fillRect(-3, 3, 6, 1).fillRect(-2, 4, 4, 1);
    this.graphics.fillStyle(0xffe9a8, 0.95).fillRect(-4, 0, 8, 1).fillRect(-3, 1, 6, 1).fillRect(-2, 2, 4, 1).fillRect(-1, 3, 2, 1);
  }

  public update(deltaSeconds: number, target: Readonly<InteractionTarget> | null): void {
    this.graphics.setVisible(target !== null);
    if (!target) return;
    this.time += deltaSeconds;
    // High enough to clear the hedgehog when the target lies right at its feet.
    const height = target.kind === 'shelter' || target.kind === 'climb' ? 38 : 32;
    this.graphics.setPosition(Math.round(target.x), Math.round(target.y - height + Math.sin(this.time * 4) * 2));
  }
}
