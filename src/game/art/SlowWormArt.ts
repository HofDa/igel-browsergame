import type Phaser from 'phaser';
import type { MicroActorVisual } from '../systems/WildlifeMicroEvents';
import { END, LENGTH, slowWormPoint } from '../systems/SlowWormEncounter';

// Draw on the same half-world-pixel grid as the animal sheets. The canvas covers
// the whole track, so the tip of the tail can disappear behind the leaves last.
const PAD = 8;
const WIDTH = (END + PAD * 2) * 2;
const HEIGHT = 44;
const MID = HEIGHT / 2;
const KEY = 'micro_slow_worm';
const ORIGIN = { x: 0, y: 0 };
const INK = '#33232a';
const head = [
  '...kkkkkkkk...',
  '.kkhgggggggk..',
  'khhllllhhhhhkk',
  'hhgggggggggggk',
  'ggbbbgghweebgk',
  'bbdddggbeeednk',
  'ddbbbgggbbbddk',
  'bbggghhggghhk.',
  '.kbbbbbbbbkk..',
  '...kkkkkkk....'
];
const colours: Record<string, string> = {
  k: INK, d: '#593b35', b: '#956044', g: '#ca9561', h: '#e5bb81',
  l: '#ffe2a5', w: '#fff3d4', e: '#19131d', n: '#432c2c'
};

export class SlowWormArt {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly image: Phaser.GameObjects.Image;
  private lastFrame = -1;

  constructor(private readonly scene: Phaser.Scene) {
    this.texture = scene.textures.createCanvas(KEY, WIDTH, HEIGHT)!;
    this.image = scene.add.image(0, 0, KEY).setScale(0.5).setVisible(false);
  }

  sync(v?: MicroActorVisual): void {
    this.image.setVisible(Boolean(v?.slowWorm));
    if (!v?.slowWorm) return;
    const { along, exit } = v.slowWorm;
    const dir = v.facing === 'e' ? 1 : -1;
    const scale = v.scale ?? 1;
    this.image.setScale(scale / 2).setFlipX(dir < 0).setPosition(exit.x - dir * scale * END / 2, exit.y)
      .setDepth(v.y).setAlpha(v.alpha);
    const frame = Math.round(along * 2);
    if (frame === this.lastFrame) return;
    this.lastFrame = frame;
    const ctx = this.texture.getContext();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const pixel = (x: number, y: number, colour: string, w = 1, h = 1) => {
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w, h);
    };
    const track = (x: number) => MID + 2 * slowWormPoint(ORIGIN, 1, x / 2).y;
    // The projected width grows on diagonal stretches. Keep the bronze highlight
    // on the sunward flank while scale markings travel with the animal.
    for (let i = LENGTH * 2; i >= 4; i--) {
      const u = frame - i;
      if (u > END * 2) continue;
      const x = PAD * 2 + u;
      const y = Math.round(track(u));
      const slope = (track(u + 1) - track(u - 1)) / 2;
      const taper = Math.min(1, (LENGTH * 2 - i + 2) / 46);
      const r = Math.max(1, Math.round((4.8 - Math.max(0, 16 - i) * 0.06) * Math.sqrt(1 + slope * slope) * taper));
      pixel(x, y + r, '#21162062', 1, 3);
      pixel(x, y - r, INK, 1, r * 2);
      if (r < 2) continue;
      pixel(x, y - r + 1, '#634035', 1, 2 * r - 2);
      pixel(x, y - r + 1, i % 4 === 0 ? '#b68459' : '#cc9967', 1, Math.max(1, r));
      if (r >= 3) pixel(x, y - r + 1, slope < -0.15 ? '#ffe3a3' : '#eabc83');
      if (r >= 4) {
        pixel(x, y - 2, '#764939');
        pixel(x, y + 1, i % 3 === 0 ? '#986043' : '#ae794e');
        if (i % 5 === 1) pixel(x, y + 2, '#42282b');
      }
    }
    // Rotate the rigid skull about the neck. Sampling backwards leaves no gaps
    // between eye and jaw when the neck rounds a bend.
    const neck = frame - 7;
    const angle = Math.atan2(track(frame + 2) - track(neck), 9);
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const base = Math.round(track(neck));
    for (let dx = -5; dx <= 13 && neck + dx <= END * 2; dx++) {
      for (let dy = -11; dy <= 11; dy++) {
        const col = Math.round(dx * cos + dy * sin) + 2;
        const row = Math.round(dy * cos - dx * sin) + 5;
        const c = head[row]?.[col];
        if (c && c !== '.') pixel(PAD * 2 + neck + dx, base + dy, colours[c]!);
      }
    }
    if (v.extra?.hideCover) {
      this.texture.refresh();
      return;
    }
    // Two curled leaves mark the opening into cover.
    const tip = WIDTH - PAD * 2;
    pixel(tip - 9, MID, '#30212882', 20, 5);
    for (let i = -10; i <= 10; i++) {
      const h = Math.round(4 * (1 - Math.abs(i / 11)));
      const y = MID - 4 - Math.round(i * 0.4);
      pixel(tip + i, y - h, '#6d4228', 1, 2 * h + 1);
      pixel(tip + i, y - h, '#ce903d', 1, h + 1);
      pixel(tip + i, y, '#f2bb5d');
      pixel(tip - i, MID + 2 - h + Math.round(i / 4), '#804327', 1, h + 2);
      pixel(tip - i, MID + 2 - h + Math.round(i / 4), '#b56b30');
    }
    this.texture.refresh();
  }

  destroy(): void {
    this.image.destroy();
    this.scene.textures.remove(KEY);
  }
}
