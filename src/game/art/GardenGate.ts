import type * as Phaser from 'phaser';
import { GARDEN_GATE, type WorldPoint } from '../config/worldData';

/** A hinged wooden gate. Even on event cancellation the latch waits for a clear threshold. */
export class GardenGate {
  private readonly leaf: Phaser.GameObjects.Graphics;
  private readonly latch: Phaser.Physics.Arcade.StaticBody;
  private openness = -1;

  constructor(scene: Phaser.Scene, group: Phaser.Physics.Arcade.StaticGroup) {
    const { x, y, width, height } = GARDEN_GATE;
    const zone = scene.add.rectangle(x + width / 2, y + height / 2, width, height).setVisible(false);
    scene.physics.add.existing(zone, true);
    group.add(zone);
    this.latch = zone.body as Phaser.Physics.Arcade.StaticBody;
    this.leaf = scene.add.graphics();
    this.sync(0, { x: 0, y: 0 });
  }

  sync(requested: number, foot: WorldPoint): void {
    const { x, y, width, height } = GARDEN_GATE;
    const occupied = foot.x > x - 11 && foot.x < x + width + 11 && foot.y > y - 8 && foot.y < y + height + 8;
    const open = occupied && !this.latch.enable ? 1 : requested;
    if (open === this.openness) return;
    this.openness = open;
    this.latch.enable = open < 0.95;

    const angle = open * Math.PI / 2;
    const dx = Math.sin(angle);
    const dy = Math.cos(angle);
    const g = this.leaf.clear().setDepth(y + height * dy + 1);
    const pivot = x + width / 2;
    for (let i = 0; i < height; i += 8) {
      const px = Math.round(pivot + i * dx);
      const py = Math.round(y + i * dy);
      g.fillStyle(0x34251c).fillRect(px - 5, py - 21, 10, 28);
      g.fillStyle(0x94623b).fillRect(px - 4, py - 20, 8, 25);
      g.fillStyle(0xd0a76e).fillRect(px - 4, py - 20, 7, 2).fillRect(px - 4, py - 18, 2, 22);
    }
    const endX = Math.round(pivot + (height - 5) * dx);
    const endY = Math.round(y + (height - 5) * dy);
    g.lineStyle(3, 0x593922).lineBetween(pivot - 4, y - 15, endX - 4, endY - 5);
    g.fillStyle(0xe4c077).fillRect(endX - 5, endY - 12, 6, 3);
  }
}
