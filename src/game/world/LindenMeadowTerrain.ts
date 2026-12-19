import { LINDEN_MEADOW, stretchPathY, type Brook } from '../config/journeyStretches';
import { stretchById } from '../config/worldLayout';

const BOTTOM = 1000;

/** Deterministic noise in 0..1 by position, so every baked region draws the same meadow. */
function hash(a: number, b: number): number {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

type Rect = (x: number, y: number, w: number, h: number, color: string) => void;

/**
 * Bakes the Lindenwiese into the ground atlas, in world pixels: the knoll under the linden lit
 * from the upper left, the shade of the great crown, the little river with its muddy banks, the
 * three brooks with a plank bridge, stepping stones and a ford where the path crosses them, the
 * spring at the foot of the knoll and the late flowers of an unsprayed meadow.
 * Only the part between regionX0 and regionX1 (with a margin) is drawn.
 */
export function drawLindenMeadow(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, regionX0: number, regionX1: number) {
  const m = LINDEN_MEADOW;
  const left = Math.max(m.x0, regionX0 - 60), right = Math.min(m.x1, regionX1 + 60);
  if (left >= right) return;
  const rect: Rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  drawKnoll(ctx, left, right);
  drawFlowers(rect, left, right);
  drawRiver(rect, left, right);
  for (const b of m.brooks) {
    const bx = b.x((b.y0 + b.y1) / 2);
    if (bx < left - 120 || bx > right + 120) continue;
    drawBrook(rect, b);
  }
}

/** The knoll: a dome lit from the upper left, its foot a shade darker toward the viewer, the crown's shadow over its top. */
function drawKnoll(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, left: number, right: number) {
  const { hill, linden } = LINDEN_MEADOW;
  const x0 = Math.max(left, hill.x - hill.rx - 40) & ~1, x1 = Math.min(right, hill.x + hill.rx + 40);
  if (x0 >= x1) return;
  const height = (x: number, y: number) => {
    const nx = (x - hill.x) / hill.rx, ny = (y - hill.y) / hill.ry;
    const a = Math.atan2(ny, nx);
    const d2 = (nx * nx + ny * ny) * (1 + .08 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 7));
    return d2 >= 1 ? 0 : (1 - d2) ** 1.4;
  };
  // Light and shade in a few soft steps of 2×2 cells, the grain of the ground bake.
  const STEPS = 4;
  const lit = Array.from({ length: STEPS }, () => new Path2D());
  const shade = Array.from({ length: STEPS }, () => new Path2D());
  for (let y = (hill.y - hill.ry - 30) & ~1; y < hill.y + hill.ry + 30; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const h = height(x, y);
      if (h <= 0) continue;
      const dx = (height(x + 4, y) - height(x - 4, y)) / 8 * hill.rx;
      const dy = (height(x, y + 4) - height(x, y - 4)) / 8 * hill.ry;
      // Faces toward the upper left catch the light; the far side and the foot toward the viewer fall into shade.
      const ny = (y - hill.y) / hill.ry;
      const face = .6 * dx + .8 * dy - (ny > .2 && h < .32 ? (.32 - h) * 1.4 * ny : 0);
      const step = Math.min(STEPS - 1, Math.floor(Math.abs(face) * 3.2 + hash(x >> 3, y >> 3) * .5));
      if (step <= 0) continue;
      (face > 0 ? lit : shade)[step]!.rect(x, y, 2, 2);
    }
  }
  for (let i = 1; i < STEPS; i++) {
    ctx.fillStyle = `rgba(196,230,132,${(.06 * i).toFixed(3)})`;
    ctx.fill(lit[i]!);
    ctx.fillStyle = `rgba(6,20,14,${(.1 * i).toFixed(3)})`;
    ctx.fill(shade[i]!);
  }
  // The crown's shade: broken, dappled, offset away from the light.
  ctx.fillStyle = 'rgba(13,25,32,.16)';
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = linden.x + 20 + (hash(i, 3) - .5) * 300, y = linden.y - 8 + (hash(i, 4) - .5) * 70;
    ctx.moveTo(x + 22, y);
    ctx.ellipse(x, y, 22, 9, 0, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** Late flowers of a meadow mown once a year: autumn crocus, scabious, knapweed, yarrow, clover, buttercup, and seeding grass. */
function drawFlowers(rect: Rect, left: number, right: number) {
  const m = LINDEN_MEADOW, s = stretchById('linden_meadow');
  const kinds: readonly (readonly [string, string, number])[] = [
    ['#c6a2dc', '#ecd8f4', 3], // Herbstzeitlose
    ['#8c9ade', '#c4cdf4', 2], // Witwenblume / Skabiose
    ['#c870a8', '#e6a8cc', 2], // Flockenblume
    ['#ece6d2', '#fffaea', 2], // Schafgarbe
    ['#d8d4c4', '#f6f2e4', 1], // Weißklee
    ['#c85a78', '#e88ca0', 1], // Rotklee
    ['#e8c830', '#fff08a', 1] // Hahnenfuß
  ];
  const near = (x: number, y: number) => {
    if (Math.abs(y - stretchPathY(s, x)) < 28 || Math.abs(y - m.river.y(x)) < m.river.halfWidth + 14) return true;
    return m.brooks.some(b => y > b.y0 - 6 && y < b.y1 && Math.abs(x - b.x(y)) < b.halfWidth + 6);
  };
  for (let i = 0; i < 5200; i++) {
    const x = Math.round(m.x0 + hash(i, 1) * (m.x1 - m.x0));
    if (x < left - 4 || x > right + 4) continue;
    const y = Math.round(150 + hash(i, 2) * 760);
    if (near(x, y)) continue;
    const k = hash(i, 5);
    if (k < .34) {
      // A grass stem with its seed head, bowing in the wind.
      const h = 4 + Math.floor(hash(i, 6) * 7), lean = hash(i, 7) < .5 ? -1 : 1;
      rect(x, y - h, 1, h, '#2e4a28');
      rect(x + lean, y - h - 2, 1, 3, k < .17 ? '#a8a060' : '#8a8a52');
      continue;
    }
    const [col, hi, size] = kinds[Math.floor(hash(i, 8) * kinds.length)]!;
    rect(x, y + 1, 1, 3, '#2e4c2a');
    rect(x - (size > 1 ? 1 : 0), y - 1, size, size, col);
    rect(x, y - 1, 1, 1, hi);
  }
}

/** The river: muddy banks and pebbles, the water pale at the edges and dark in the middle, the moon on it. */
function drawRiver(rect: Rect, left: number, right: number) {
  const r = LINDEN_MEADOW.river, hw = r.halfWidth;
  for (let x = left & ~1; x < right; x += 2) {
    const ya = r.y(x), yb = r.y(x + 2);
    const top = Math.min(ya, yb), bot = Math.max(ya, yb);
    if (top - hw > BOTTOM) continue;
    const n = hash(x, 11), m = hash(x, 12);
    // Banks: trodden mud, then a fringe of sedge.
    rect(x, top - hw - 9 - Math.floor(n * 3), 2, 6, '#3b4a2a');
    rect(x, top - hw - 5, 2, 6, '#4a4434');
    rect(x, bot + hw - 1, 2, 8 + Math.floor(m * 3), '#4a4434');
    rect(x, bot + hw + 7, 2, 5, '#3b4a2a');
    // Water, banded from the shallow edges to the dark middle.
    rect(x, top - hw, 2, bot - top + 2 * hw, '#183440');
    rect(x, top - hw, 2, 6, '#26484e');
    rect(x, top - hw, 2, 2, '#4e7a70');
    rect(x, bot + hw - 5, 2, 5, '#24444a');
    rect(x, bot + hw - 1, 2, 1, '#3e6a62');
    if (n < .3) rect(x, top - hw - 3 - Math.floor(m * 4), 2, 1, ['#8a8270', '#a29a86', '#6e6656'][Math.floor(m * 3)]!);
    if (m < .22) rect(x, bot + hw + 1 + Math.floor(n * 4), 2, 1, ['#8a8270', '#6e6656'][Math.floor(n * 2)]!);
    // Ripples and the glitter of the moon.
    if (n > .55) rect(x, top - hw + 4 + Math.floor(m * (2 * hw - 6 + bot - top)), 2 + Math.floor(n * 6), 1, n > .85 ? '#cfeaea' : '#4a8088');
  }
}

/** A brook: a narrow channel with sedge on its banks, the spring brook rising out of a ring of stones, and its crossing. */
function drawBrook(rect: Rect, b: Brook) {
  const hw = b.halfWidth;
  for (let y = b.y0; y < b.y1 + 4; y++) {
    const x = b.x(y), n = hash(y, 21 + hw), m = hash(y, 31 + hw);
    // The garden Waal's banks and water, so all running water in the valley reads alike.
    rect(x - hw - 7 - Math.floor(n * 3), y, 2 * hw + 14 + Math.floor(m * 4), 1, '#496031');
    rect(x - hw - 4, y, 2 * hw + 8, 1, '#584326');
    rect(x - hw - 2, y, 2 * hw + 4, 1, '#826038');
    rect(x - hw - 1, y, 2 * hw + 2, 1, '#332e21');
    rect(x - hw + 1, y, 2 * hw - 2, 1, '#5d927b');
    rect(x - hw + 3 + Math.floor(n * 2), y, 2 * hw - 6, 1, '#376f69');
    rect(x - hw + 5, y, Math.max(2, 2 * hw - 10), 1, '#295361');
    rect(x - hw + 1, y, 2, 1, '#1d3d44');
    if (n > .9) rect(x - hw + 3 + Math.floor(m * (2 * hw - 8)), y, 3, 1, '#79b59f');
    // Sedge and forget-me-not leaning over the banks.
    if (y % 3 === 0) {
      const side = n < .5 ? -1 : 1, bx = x + side * (hw + 2 + Math.floor(m * 4)), h = 2 + Math.floor(m * 7);
      rect(bx, y - h, 1, h, '#253f27');
      rect(bx + side, y - h + 1, 1, h - 1, m < .5 ? '#729443' : '#587439');
      if (m > .9) rect(bx + side, y - h - 1, 2, 1, '#7a9ae0');
    }
  }
  // Where it runs into the river: a little fan of gravel.
  for (let i = 0; i < 30; i++) {
    const x = b.x(b.y1) + Math.round((hash(i, b.y1) - .5) * (hw * 5)), y = b.y1 - 4 + Math.round(hash(i, b.y0) * 10);
    rect(x, y, 2, 1, ['#8a8676', '#6e6a60', '#a29e8e'][i % 3]!);
  }
  if (b.y0 > 120) drawSpring(rect, b);
  const c = b.crossing;
  if (c.kind === 'bridge') drawBridge(rect, c.x, c.y, hw);
  else if (c.kind === 'stones') drawStones(rect, c.x, c.y, hw);
  else drawFord(rect, b, c.y);
}

/** The spring: water welling out between mossy stones into a small clear pool. */
function drawSpring(rect: Rect, b: Brook) {
  const x = b.x(b.y0), y = b.y0;
  for (let dy = -6; dy <= 6; dy++) {
    const w = Math.round(Math.sqrt(1 - (dy / 7) ** 2) * 12);
    rect(x - w - 2, y + dy, 2 * w + 4, 1, '#4a4030');
    rect(x - w, y + dy, 2 * w, 1, dy < -3 ? '#3e6a62' : '#24484e');
  }
  rect(x - 4, y - 1, 3, 1, '#cfeaea');
  rect(x + 2, y + 2, 2, 1, '#9cc8c0');
  for (const [dx, dy, r] of [[-14, -4, 6], [-9, -9, 5], [0, -11, 6], [10, -8, 5], [15, -2, 5], [-16, 4, 4], [14, 6, 4]] as const) {
    const sx = x + dx, sy = y + dy;
    rect(sx - r - 1, sy - 1, 2 * r + 2, 6, '#1e2a24');
    rect(sx - r, sy - 4, 2 * r, 7, '#5a564c');
    rect(sx - r + 1, sy - 5, 2 * r - 2, 4, '#8a8676');
    rect(sx - r + 2, sy - 6, r, 2, '#3e5a2a');
    rect(sx - r + 3, sy - 6, Math.max(1, r - 3), 1, '#628a34');
  }
}

/** A plank bridge across the brook, the boards laid along the path, a post at each corner. */
function drawBridge(rect: Rect, x: number, y: number, hw: number) {
  const half = hw + 9, depth = 13;
  rect(x - half + 3, y - depth + 4, 2 * half + 2, 2 * depth, '#0e1e24');
  for (let bx = x - half, i = 0; bx < x + half; bx += 5, i++) {
    rect(bx, y - depth, 4, 2 * depth, i % 2 ? '#7a5e40' : '#8a6a48');
    rect(bx, y - depth, 1, 2 * depth, '#b08a5e');
    rect(bx + 2, y - depth + 3 + (i * 7) % 14, 1, 4, '#5a4430');
  }
  rect(x - half, y - depth - 2, 2 * half, 2, '#5a4430');
  rect(x - half, y + depth, 2 * half, 2, '#3a2a1c');
  for (const px of [x - half - 2, x + half - 1]) {
    for (const py of [y - depth - 3, y + depth - 4]) {
      rect(px, py, 4, 7, '#2e2218');
      rect(px, py, 4, 2, '#6a5038');
    }
  }
}

/** Three flat stones across the brook, wet at the waterline. */
function drawStones(rect: Rect, x: number, y: number, hw: number) {
  for (const [dx, dy, r] of [[-hw - 3, 2, 5], [0, -2, 6], [hw + 3, 1, 5]] as const) {
    const sx = x + dx, sy = y + dy;
    rect(sx - r - 1, sy, 2 * r + 3, 4, '#0e1e24');
    rect(sx - r, sy - 4, 2 * r, 6, '#6e6a60');
    rect(sx - r + 1, sy - 5, 2 * r - 2, 4, '#9a9686');
    rect(sx - r + 2, sy - 5, r - 1, 1, '#c4c0ac');
    rect(sx - r - 1, sy + 2, 2 * r + 2, 1, '#9cc8c0');
  }
}

/** The ford: the brook spreads over a bed of pale pebbles, shallow enough to wade. */
function drawFord(rect: Rect, b: Brook, cy: number) {
  for (let y = cy - 18; y < cy + 18; y++) {
    const x = b.x(y), w = Math.round(b.halfWidth + 6 * Math.sqrt(Math.max(0, 1 - ((y - cy) / 18) ** 2)));
    rect(x - w - 3, y, 2 * w + 6, 1, '#584326');
    rect(x - w - 1, y, 2 * w + 2, 1, '#826038');
    rect(x - w + 1, y, 2 * w - 2, 1, '#5d927b');
    rect(x - w + 4, y, Math.max(2, 2 * w - 8), 1, '#4e8478');
    for (let i = 0; i < 3; i++) {
      const h = hash(y, i + 40);
      rect(x - w + Math.floor(h * (2 * w - 2)), y, 2, 1, ['#8a8676', '#a29e8e', '#6e6a60'][i]!);
    }
  }
}
