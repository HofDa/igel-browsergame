/** What the small ground decorations need from a canvas. */
export interface RectPen {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, width: number, height: number): void;
}

interface Ink {
  /** Opaque colour in ImageData byte order. */
  abgr: number;
  r: number;
  g: number;
  b: number;
  /** Opacity from 0 to FULL. */
  alpha: number;
}

/** Full opacity, as a power of two so that mixing colours needs whole numbers only. */
const FULL = 1 << 16;
/** Edge smoothing of a soft ellipse: 8x8 samples per pixel. */
const FINE = 8;
/** How much of each pixel an ellipse covers, by its radii. */
const ellipses = new Map<number, Float32Array>();

/** Shared ink cache across all PixelPen instances (avoids re-parsing hex/rgba strings on every chunk). */
const globalInks = new Map<string, Ink>();

/**
 * Draws whole-pixel rectangles straight into the pixels of an ImageData. The ground of one screen
 * carries hundreds of thousands of tiny blades and leaves: a canvas call for each of them takes a
 * phone seconds, writing the few pixels takes milliseconds.
 */
export class PixelPen implements RectPen {
  private style = '';
  private ink: Ink = { abgr: 0xff000000, r: 0, g: 0, b: 0, alpha: FULL };

  /** The pixels show the world from x `left` and y `top` on; whatever lies outside is cut off. */
  constructor(
    private readonly pixels: Uint32Array,
    private readonly width: number,
    private readonly height: number,
    private readonly left = 0,
    private readonly top = 0
  ) {}

  get fillStyle(): string {
    return this.style;
  }

  set fillStyle(style: string) {
    if (style === this.style) return;
    this.style = style;
    let ink = globalInks.get(style);
    if (!ink) globalInks.set(style, ink = parseInk(style));
    this.ink = ink;
  }

  fillRect(x: number, y: number, width: number, height: number): void {
    const { pixels, width: stride, ink } = this;
    const x0 = Math.max(0, x - this.left), x1 = Math.min(stride, x - this.left + width);
    const y0 = Math.max(0, y - this.top), y1 = Math.min(this.height, y - this.top + height);
    if (x0 >= x1 || y0 >= y1) return;
    if (ink.alpha === FULL) {
      const abgr = ink.abgr;
      if (x1 - x0 <= 4) {
        for (let row = y0; row < y1; row++) {
          for (let at = row * stride + x0, end = row * stride + x1; at < end; at++) pixels[at] = abgr;
        }
      } else {
        for (let row = y0; row < y1; row++) {
          const at = row * stride + x0;
          pixels.fill(abgr, at, row * stride + x1);
        }
      }
      return;
    }
    const alpha = ink.alpha;
    for (let row = y0; row < y1; row++) {
      for (let at = row * stride + x0, end = row * stride + x1; at < end; at++) {
        pixels[at] = blend(pixels[at]!, ink, alpha);
      }
    }
  }

  /** A filled ellipse around a pixel corner, with the smooth rim a canvas would give it. */
  fillEllipse(x: number, y: number, rx: number, ry: number): void {
    const { pixels, width: stride, ink } = this;
    let cover = ellipses.get(rx * 256 + ry);
    if (!cover) ellipses.set(rx * 256 + ry, cover = ellipseCover(rx, ry));
    for (let v = 0; v < 2 * ry; v++) {
      const row = y - this.top - ry + v;
      if (row < 0 || row >= this.height) continue;
      for (let u = 0; u < 2 * rx; u++) {
        const column = x - this.left - rx + u, part = cover[v * 2 * rx + u]!;
        if (!part || column < 0 || column >= stride) continue;
        const at = row * stride + column;
        pixels[at] = blend(pixels[at]!, ink, ink.alpha * part | 0);
      }
    }
  }
}

/** '#rrggbb' or 'rgba(r,g,b,a)'. The canvas keeps alpha in 8 bits, so this does too. */
function parseInk(style: string): Ink {
  let parts: number[];
  if (style.startsWith('#')) parts = [1, 3, 5].map(i => parseInt(style.slice(i, i + 2), 16));
  else parts = style.slice(style.indexOf('(') + 1, -1).split(',').map(Number);
  const [r = 0, g = 0, b = 0, a = 1] = parts;
  return { abgr: (0xff000000 | b << 16 | g << 8 | r) >>> 0, r, g, b, alpha: Math.round(Math.round(a * 255) / 255 * FULL) };
}

/** On opaque ground, source-over is a plain mix per channel. */
function blend(under: number, ink: Ink, alpha: number): number {
  const rest = FULL - alpha, half = FULL >> 1;
  const below = under >>> 24;
  if (below < 255) {
    // On glass the ink counts for more than it covers, and some of the glass remains.
    const seen = alpha + below / 255 * rest, part = alpha / seen;
    const mix = (from: number, to: number) => Math.round(from + (to - from) * part);
    return (Math.round(seen / FULL * 255) << 24 | mix(under >> 16 & 255, ink.b) << 16 |
      mix(under >> 8 & 255, ink.g) << 8 | mix(under & 255, ink.r)) >>> 0;
  }
  const r = (under & 255) * rest + ink.r * alpha + half >> 16;
  const g = (under >> 8 & 255) * rest + ink.g * alpha + half >> 16;
  const b = (under >> 16 & 255) * rest + ink.b * alpha + half >> 16;
  return 0xff000000 | b << 16 | g << 8 | r;
}

function ellipseCover(rx: number, ry: number): Float32Array {
  const cover = new Float32Array(4 * rx * ry);
  for (let v = 0; v < 2 * ry * FINE; v++) {
    const dy = ((v + .5) / FINE - ry) / ry;
    const reach = rx * Math.sqrt(1 - dy * dy) * FINE;
    for (let u = 0; u < 2 * rx * FINE; u++) {
      if (Math.abs(u + .5 - rx * FINE) < reach) {
        const at = Math.floor(v / FINE) * 2 * rx + Math.floor(u / FINE);
        cover[at] = cover[at]! + 1 / (FINE * FINE);
      }
    }
  }
  return cover;
}
