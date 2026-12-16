import type Phaser from 'phaser';
import { barrier, type Wall } from './Landscape';

/** Draws a wooden gate between two hedge posts. `open` swings the leaf from 0 (shut) to 1. */
export function drawGate(scene: Phaser.Scene, w: Wall, open: number, g = scene.add.graphics()) {
  const vertical = !!w.dy;
  const length = w.dx + w.dy;
  const [ux, uy] = vertical ? [0, 1] : [1, 0];
  const [nx, ny] = vertical ? [1, 0] : [0, 1];
  const a = open * Math.PI / 2;
  const dx = ux * Math.cos(a) + nx * Math.sin(a), dy = uy * Math.cos(a) + ny * Math.sin(a);
  g.clear().setDepth(w.y + (vertical ? length : 0) + 1);
  const post = (x: number, y: number) => {
    g.fillStyle(0x1f3d22).fillRect(x - 7, y - 30, 14, 34);
    g.fillStyle(0x3f7434).fillRect(x - 6, y - 32, 12, 8);
    g.fillStyle(0x5d9446).fillRect(x - 4, y - 31, 4, 3);
  };
  for (let i = 4; i < length - 4; i += 7) {
    const px = Math.round(w.x + i * dx), py = Math.round(w.y + i * dy);
    g.fillStyle(0x34251c).fillRect(px - 4, py - 19, 8, 24);
    g.fillStyle(0xa06c40).fillRect(px - 3, py - 18, 6, 21);
    g.fillStyle(0xd8b07a).fillRect(px - 3, py - 18, 5, 2);
  }
  const end = length - 6;
  g.lineStyle(3, 0x5c3a22).lineBetween(w.x + 4 * dx, w.y + 4 * dy - 14, w.x + end * dx, w.y + end * dy - 4);
  post(w.x, w.y);
  post(w.x + ux * length, w.y + uy * length);
  return g;
}

/** Shut gates block the hedgehog physically until their story flag is set, then swing open. */
export class Gates {
  private gates: { wall: Wall; body: Phaser.Physics.Arcade.StaticBody; leaf: Phaser.GameObjects.Graphics; open: boolean }[] = [];

  constructor(private scene: Phaser.Scene, walls: Wall[], group: Phaser.Physics.Arcade.StaticGroup,
              private has: (flag: string) => boolean) {
    walls.forEach((wall, i) => {
      if (wall.type !== 'gate') return;
      const r = barrier(wall, i).geometry;
      const zone = scene.add.rectangle(r.x + r.width / 2, r.y + r.height / 2, r.width, r.height).setVisible(false);
      scene.physics.add.existing(zone, true);
      group.add(zone);
      const open = !!wall.opens && has(wall.opens);
      const body = zone.body as Phaser.Physics.Arcade.StaticBody;
      body.enable = !open;
      this.gates.push({ wall, body, open, leaf: drawGate(scene, wall, open ? 1 : 0) });
    });
  }

  /** Opens every gate whose flag is now set. Returns how many opened. */
  sync(): number {
    let opened = 0;
    for (const gate of this.gates) {
      if (gate.open || !gate.wall.opens || !this.has(gate.wall.opens)) continue;
      gate.open = true;
      gate.body.enable = false;
      opened++;
      this.scene.tweens.addCounter({ from: 0, to: 1, duration: 900, ease: 'Sine.easeOut',
        onUpdate: t => { drawGate(this.scene, gate.wall, t.getValue() ?? 1, gate.leaf); } });
    }
    return opened;
  }
}
