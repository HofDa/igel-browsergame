import { WAAL_PATH } from '../config/journeyStretches';
import type { RectPen } from './PixelPen';

const BOTTOM = 980;

/**
 * Bakes the Waal of the Waalweg into the ground atlas, in world pixels like drawWaal and to the
 * same measure as the garden Waal: the channel cut into the slope with a green, seeping margin
 * below it, the gully the Kandel spans and the ditch the Waal turns into at its end. The
 * sprites standing in it (Kandel, Waalschelle, sluice) carry no water of their own.
 */
export function drawWaalPath(ctx: RectPen, regionX0: number, regionX1: number) {
  const c = WAAL_PATH;
  // The ditch runs on for a little way behind the end of the channel.
  if (c.ditch.at(-1)![0] + 60 < regionX0 || c.x0 - 40 > regionX1) return;
  let seed = 4111;
  const rand = (n: number) => Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * n);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const dry = (x: number) => Math.abs(x - c.flumeX) < 72;

  // Seepage: the turf below the Waal and along the ditch stays green while the slope above dries.
  for (let x = c.x0 - 10; x < c.x1 + 40; x += 2) {
    if (Math.abs(x - c.flumeX) < 50) continue;
    const y = c.y(Math.min(x, c.x1));
    const fade = Math.min(1, (x - c.x0 + 10) / 60, (c.x1 + 40 - x) / 50, Math.abs(x - c.flumeX) / 40 - 1.2);
    if (fade <= 0) continue;
    ctx.fillStyle = `rgba(58,92,44,${(.4 * fade).toFixed(3)})`;
    ctx.fillRect(x, y + 8, 2, 40 + rand(10));
    ctx.fillStyle = `rgba(66,104,48,${(.24 * fade).toFixed(3)})`;
    ctx.fillRect(x, y + 46, 2, 26 + rand(14));
  }
  c.ditch.forEach(([x, y], i) => {
    if (i % 2) return;
    ctx.fillStyle = 'rgba(58,92,44,.3)';
    ctx.fillRect(x - 26, y, 52, 3);
  });

  drawGully(c, rect, rand);

  // The channel: the garden Waal's banks and water, except where it runs in the Kandel.
  for (let x = c.x0; x < c.x1; x += 2) {
    if (dry(x)) continue;
    const y = c.y(x);
    const fringe = 23 + rand(5);
    rect(x, y - fringe, 2, fringe * 2, '#496031');
    rect(x, y - 20 - rand(3), 2, 42, '#584326');
    rect(x, y - 18, 2, 38, '#826038');
    rect(x, y - 16, 2, 32, '#332e21');
    rect(x, y - 13, 2, 26, '#5d927b');
    rect(x, y - 10 + rand(2), 2, 20, '#376f69');
    rect(x, y - 8 + rand(2), 2, 13, '#295361');
    rect(x, y - 13, 2, 4, '#1d3d44');
  }
  drawDitch(c, rect, rand);
  for (let x = c.x0; x < c.x1; x += 4) {
    if (dry(x)) continue;
    const y = c.y(x);
    const side = rand(2) ? 1 : -1;
    const bank = y + side * (17 + rand(10));
    for (let i = 0; i < 5; i++) {
      const h = 2 + rand(10);
      rect(x + i, bank - h, 1, h, '#253f27');
      rect(x + i - 1, bank - h, 1, h - 1, rand(2) ? '#729443' : '#587439');
      rect(x + i - 2, bank - h, 1, 2, '#a5ad55');
    }
    if (rand(3)) rect(x, y + rand(19) - 9, rand(8) + 2, 1, rand(2) ? '#79b59f' : '#508b88');
    if (!rand(4)) rect(x + 2, bank, 4 + rand(5), 2, '#b8a37a');
  }

  // Where the Waal begins at the edge of the dry slope it comes out from under a few big stones.
  for (const [dx, dy, r] of [[-2, -14, 12], [8, 12, 9], [-12, 7, 8], [18, -12, 6], [2, 0, 7]] as const) {
    const x = c.x0 + dx, y = c.y(c.x0) + dy;
    rect(x - r - 1, y - 2, 2 * r + 2, 9, '#1e2a24');
    rect(x - r, y - 5, 2 * r, 9, '#5a564c');
    rect(x - r + 1, y - 7, 2 * r - 2, 7, '#8a8676');
    rect(x - r + 3, y - 8, 2 * r - 6, 3, '#b0aa94');
    rect(x + r - 2, y + 3, 6, 1, '#93cbb5');
  }
}

type Rect = (x: number, y: number, w: number, h: number, color: string) => void;

/** The gully under the Kandel: a dry rill cut down the slope, a shaded west wall, a lit east wall, scree on its floor. */
function drawGully(c: typeof WAAL_PATH, rect: Rect, rand: (n: number) => number) {
  for (let y = c.gullyTop; y < BOTTOM; y += 2) {
    const { x, half } = c.gully(y);
    const lip = y - c.gullyTop < 10 ? 10 - (y - c.gullyTop) : 0;
    const l = x - half + lip, r = x + half - lip;
    rect(l - 3 - rand(3), y, r - l + 6 + rand(5), 2, '#3a4a26');
    rect(l, y, r - l, 2, '#4a4032');
    rect(l, y, 9 + rand(3), 2, '#2a241c');
    rect(l + 9, y, 4, 2, '#3a3226');
    rect(r - 10 - rand(3), y, 10, 2, '#7a6a4c');
    rect(r - 4, y, 4, 2, '#9a8a66');
    // The Kandel drips: a dark wet line down the floor.
    rect(x - 2 + Math.round(3 * Math.sin(y / 23)), y, 3, 2, '#2c3428');
  }
  for (let i = 0; i < 220; i++) {
    const y = c.gullyTop + 12 + rand(BOTTOM - c.gullyTop - 12);
    const { x, half } = c.gully(y);
    const px = x + rand(2 * half - 24) - half + 12;
    rect(px, y + 1, 3, 1, '#2a241c');
    rect(px, y, 2 + rand(2), 1, ['#6e6a60', '#8a8676', '#5a564c', '#a29e8e'][rand(4)]!);
  }
  for (let i = 0; i < 9; i++) {
    const y = c.gullyTop + 40 + rand(BOTTOM - c.gullyTop - 60);
    const { x, half } = c.gully(y);
    const bx = x + rand(2 * half - 36) - half + 18, r = 4 + rand(4);
    rect(bx - r - 1, y - 1, 2 * r + 3, 6, '#1e1c16');
    rect(bx - r, y - 4, 2 * r, 7, '#6e6a60');
    rect(bx - r + 1, y - 5, 2 * r - 3, 3, '#a29e8e');
  }
  // Ferns and grass hanging over both rims.
  for (let y = c.gullyTop + 6; y < BOTTOM; y += 6) {
    const { x, half } = c.gully(y);
    for (const side of [-1, 1]) {
      const rx = x + side * (half - 2) - (side < 0 ? 0 : 4);
      const h = 3 + rand(6);
      rect(rx + rand(3), y - h, 1, h, '#253f27');
      rect(rx + 1 + rand(3), y - h, 1, h - 1, rand(2) ? '#729443' : '#587439');
    }
  }
}

/**
 * Cross-section of the Waal across its course, from the left bank (looking downstream) to the
 * right: the same bands the straight channel is painted with row by row, so the bend into the
 * ditch carries on without a seam. d in channel pixels, -25..25.
 */
const PROFILE: readonly [number, number, string][] = [
  [-25, 25, '#496031'], [-20, 21, '#584326'], [-18, 19, '#826038'], [-16, 15, '#332e21'], [-13, 12, '#5d927b'],
  [-10, 9, '#376f69'], [-8, 4, '#295361'], [-13, -10, '#1d3d44']
];

/** The ditch at the end of the Waal: it bends down the slope and narrows, painted across its course. */
function drawDitch(c: typeof WAAL_PATH, rect: Rect, rand: (n: number) => number) {
  // Resample the course to about one pixel apart, starting a little back on the straight Waal.
  const raw: [number, number][] = [];
  for (let x = c.x1 - 12; x < c.x1; x++) raw.push([x, c.y(x)]);
  raw.push(...c.ditch.map(([x, y]) => [x, y] as [number, number]));
  const pts: [number, number][] = [raw[0]!];
  for (const q of raw.slice(1)) {
    const p = pts[pts.length - 1]!;
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let k = 1; k <= Math.ceil(d); k++) pts.push([p[0] + (q[0] - p[0]) * k / Math.ceil(d), p[1] + (q[1] - p[1]) * k / Math.ceil(d)]);
  }
  const frames = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 4)]!, b = pts[Math.min(pts.length - 1, i + 4)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // Full Waal width through the bend, narrowing to a ditch below it.
    const scale = Math.max(.55, Math.min(1, 1 - (i - 110) / 120 * .45));
    return { x: p[0], y: p[1], nx: -(b[1] - a[1]) / len, ny: (b[0] - a[0]) / len, scale };
  });
  for (const [d0, d1, color] of PROFILE) {
    for (const f of frames) {
      const lo = Math.round(d0 * f.scale) - (d0 === -25 ? rand(3) : 0), hi = Math.round(d1 * f.scale);
      for (let d = lo; d <= hi; d++) rect(Math.round(f.x + f.nx * d), Math.round(f.y + f.ny * d), 2, 2, color);
    }
  }
  frames.forEach((f, i) => {
    if (i % 4) return;
    if (rand(3)) {
      const d = (rand(19) - 9) * f.scale;
      rect(Math.round(f.x + f.nx * d), Math.round(f.y + f.ny * d), 2, 1, rand(2) ? '#79b59f' : '#508b88');
    }
    const side = rand(2) ? 1 : -1, d = side * (17 + rand(8)) * f.scale;
    const bx = Math.round(f.x + f.nx * d), by = Math.round(f.y + f.ny * d), h = 2 + rand(9);
    rect(bx, by - h, 1, h, '#253f27');
    rect(bx + 1, by - h, 1, h - 1, rand(2) ? '#729443' : '#587439');
    rect(bx + 2, by - h, 1, 2, '#a5ad55');
  });
}
