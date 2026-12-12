import type Phaser from 'phaser';
import type { MicroActorVisual } from '../systems/WildlifeMicroEvents';
import { snakePoint, SNAKE_SEGMENTS } from '../systems/GrassSnakeEncounter';

const KEY = 'micro_grass_snake';
const WIDTH = 480;
const HEIGHT = 92;
const X = 156;
const Y = 46;
const head = [
  '     #######      ',
  '   ##hhhhhgg###   ',
  '  #hlllhhhggggh## ',
  ' #hhggggggghwwgg# ',
  ' #hgggghggg#we#hg#',
  ' ggggghgggg#ee#gn#',
  ' ggggbgggggb##bgg#',
  ' bbbggggggggggbbb#',
  ' #bbbggbbbbbbbb## ',
  ' #b#bbbyyy#yy##   ',
  '  ##yyy#yy###     ',
  '    ######        '
];
const palette: Record<string, string> = {
  '#': '#171e21', l: '#e4e6b7', h: '#adb687', g: '#727e5e', b: '#44514a',
  y: '#f6df92', n: '#262f2c', w: '#fffff4', e: '#090c11'
};

export class GrassSnakeArt {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly image: Phaser.GameObjects.Image;
  private lastFrame = -1;

  constructor(private readonly scene: Phaser.Scene) {
    this.texture = scene.textures.createCanvas(KEY, WIDTH, HEIGHT)!;
    this.image = scene.add.image(0, 0, KEY).setScale(0.5).setVisible(false);
  }

  sync(v?: MicroActorVisual): void {
    this.image.setVisible(Boolean(v?.grassSnake));
    if (!v?.grassSnake) return;
    const { anchor, cursor, elapsed } = v.grassSnake;
    const dir = v.facing === 'e' ? 1 : -1;
    const scale = (v.scale ?? 1) / 2;
    this.image.setScale(scale).setPosition(anchor.x + dir * (WIDTH / 2 - X) * scale, anchor.y + (HEIGHT / 2 - Y) * scale)
      .setFlipX(dir < 0).setAlpha(v.alpha).setDepth(v.y);
    const frame = v.clip === 'bask' ? -2 - Math.floor(elapsed * 10) : cursor;
    if (frame === this.lastFrame) return;
    this.lastFrame = frame;
    const ctx = this.texture.getContext();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const dot = (x: number, y: number, r: number, colour: string) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    };
    const nose = snakePoint(cursor);
    const hx = X + Math.round(2 * nose.x), hy = Y + Math.round(2 * nose.y);
    // Clip the widening wake to the water, even during the first stroke.
    if (nose.x > 10) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(X + 20, 0, WIDTH, HEIGHT);
      ctx.clip();
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 38; i++) {
          const t = i / 38;
          ctx.fillStyle = 'rgba(190,236,227,' + (0.85 * (1 - t)) + ')';
          ctx.fillRect(hx - i, hy + side * Math.round(7 + 16 * Math.sqrt(t)), 2, 2);
        }
      }
      ctx.restore();
    }
    const body = [];
    for (let i = SNAKE_SEGMENTS; i >= 3; i--) {
      const p = snakePoint(cursor - i);
      const x = X + Math.round(p.x * 2), y = Y + Math.round(p.y * 2);
      const wet = p.x > 10;
      const taper = Math.min(1, (SNAKE_SEGMENTS + 3 - i) / 56, 0.69 + i / 56);
      const r = (wet ? 4.7 : 5.7) * taper;
      body.push({ x, y, r, wet, i });
      dot(x, y + 2, r + 1.5, wet ? '#103e4a77' : '#271e1966');
    }
    for (const p of body) dot(p.x, p.y, p.r + 1, p.wet ? '#122a35' : '#182022');
    // Paint each layer along the entire spine so a neighbouring segment cannot
    // cover the spots or the two yellow crescents on the sides of the neck.
    for (const p of body) dot(p.x, p.y, p.r, p.wet ? '#394e48' : '#505743');
    for (const p of body) dot(p.x, p.y - 0.8, p.r * 0.74, p.wet ? '#627d70' : '#899262');
    for (const { x, y, r, wet, i } of body) {
      if (r < 1.8 || i < 17) continue;
      const a = snakePoint(cursor - i - 1), b = snakePoint(cursor - i + 1);
      const nx = a.y - b.y, ny = b.x - a.x;
      dot(x - nx * r * 0.53, y - ny * r * 0.53, 0.85, wet ? '#accbbb' : '#c4cc97');
      if (i % 9 < 3) {
        const offset = (i % 18 < 3 ? 0.64 : -0.64) * r;
        dot(x + nx * offset, y + ny * offset, r * 0.34, '#20292a');
      }
      if (i % 16 === 0) dot(x, y, 1, '#434c40');
    }
    for (const p of body) {
      if (p.i >= 6 && p.i <= 15) dot(p.x, p.y, p.r, '#182023');
    }
    const nape = snakePoint(cursor - 10);
    const tangent = snakePoint(cursor - 9);
    const dx = (tangent.x - nape.x) * 2, dy = (tangent.y - nape.y) * 2;
    for (const side of [-1, 1]) {
      for (let k = -2; k <= 2; k++) {
        const across = side * (3 + k * 0.8);
        const along = k * k * 0.52;
        dot(X + nape.x * 2 - dy * across + dx * along, Y + nape.y * 2 + dx * across + dy * along,
          2.1 - Math.abs(k) * 0.36, k < 0 ? '#fff29f' : '#ffd34a');
      }
    }
    const neck = snakePoint(cursor - 8);
    const angle = Math.atan2(nose.y - neck.y, nose.x - neck.x);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    // Inverse mapping keeps the eye and jaw solid through the bends.
    for (let x = -12; x <= 14; x++) {
      for (let y = -14; y <= 14; y++) {
        const col = Math.round(x * cos + y * sin) + 6;
        const row = Math.round(y * cos - x * sin) + 6;
        const c = head[row]?.[col];
        if (!c || c === ' ') continue;
        ctx.fillStyle = palette[c]!;
        ctx.fillRect(hx + x, hy + y, 1, 1);
      }
    }
    if (v.clip === 'bask' && elapsed % 2.3 > 1.9) {
      ctx.fillStyle = '#6e2533';
      const reach = 8 * Math.sin((elapsed % 2.3 - 1.9) * Math.PI / 0.4);
      for (let i = 11; i < 11 + reach; i++) {
        const fork = Math.max(0, i - 14) * 0.65;
        for (const side of [-1, 1]) ctx.fillRect(Math.round(hx + i * cos - side * fork * sin),
          Math.round(hy + i * sin + side * fork * cos), 2, 1);
      }
    }
    this.texture.refresh();
  }

  destroy(): void {
    this.image.destroy();
    this.scene.textures.remove(KEY);
  }
}
