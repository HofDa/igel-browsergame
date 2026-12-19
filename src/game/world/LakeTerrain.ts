import { KALTERN_LAKE } from '../config/journeyStretches';
import type { RectPen } from './PixelPen';

const BOTTOM = 980;

/**
 * Bakes the Kalterer See into the ground atlas, in world pixels: a muddy, pebbly shore, the water
 * shallow and pale at the edge and dark further out, the moon's glitter and the warm reflections
 * of lights across the lake, and the plank jetty reaching out over it.
 */
export function drawKalternLake(ctx: RectPen, regionX0: number, regionX1: number) {
  const L = KALTERN_LAKE;
  if (L.x1 + 40 < regionX0 || L.x0 - 40 > regionX1) return;
  let seed = 7121;
  const rand = (n: number) => Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * n);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  for (let x = L.x0; x < L.x1; x += 2) {
    const y = L.y(x);
    if (y > BOTTOM) continue;
    rect(x, y - 14 - rand(4), 2, 18, '#4a4434');
    rect(x, y - 8 - rand(2), 2, 10, '#5e5644');
    rect(x, y, 2, BOTTOM - y, '#183440');
    rect(x, y, 2, 46 + rand(6), '#1e3e48');
    rect(x, y, 2, 20 + rand(4), '#26484e');
    rect(x, y, 2, 7 + rand(2), '#335a5a');
    rect(x, y, 2, 2, '#4e7a70');
    if (!rand(3)) rect(x, y - 6 - rand(6), 2 + rand(2), 1 + rand(2), ['#8a8270', '#a29a86', '#6e6656'][rand(3)]!);
  }
  // Ripples and the glitter of the moon, thickest in a broad path across the water.
  const moonX = L.x0 + (L.x1 - L.x0) * .6;
  for (let i = 0; i < 2200; i++) {
    const x = L.x0 + rand(L.x1 - L.x0);
    const y = L.y(x) + 12 + rand(BOTTOM - 12);
    if (y > BOTTOM || y < L.y(x) + 10) continue;
    const near = Math.abs(x - moonX) < 90 + (y - 600) * .2;
    if (!near && rand(3)) continue;
    rect(x, y, 2 + rand(near ? 10 : 6), 1, near ? (rand(3) ? '#cfeaea' : '#8ac4c4') : (rand(2) ? '#2e5a62' : '#4a8088'));
  }
  // Lights from across the lake, drawn out into long wavering streaks.
  for (let k = 0; k < 7; k++) {
    const x = L.x0 + 160 + rand(L.x1 - L.x0 - 320);
    const y0 = L.y(x) + 120 + rand(200);
    for (let d = 0; d < 9; d++) {
      const y = y0 + d * 7;
      if (y < BOTTOM) rect(x - 2 + rand(5), y, 3 + rand(4), 1, d < 3 ? '#f0c870' : '#a88a4a');
    }
  }
  // The jetty: a shadow on the water, boards across it, posts at its sides.
  const j = L.jetty;
  rect(j.x - j.half + 3, j.y0 + 4, 2 * j.half + 4, j.y1 - j.y0 + 6, '#0e1e24');
  for (let y = j.y0, i = 0; y < j.y1; y += 6, i++) {
    rect(j.x - j.half, y, 2 * j.half, 5, i % 2 ? '#7a5e40' : '#8a6a48');
    rect(j.x - j.half, y, 2 * j.half, 1, '#b08a5e');
    rect(j.x - j.half + 3 + rand(12), y + 2, 4 + rand(6), 1, '#5a4430');
  }
  for (let y = j.y0 + 18; y <= j.y1; y += 36) {
    for (const x of [j.x - j.half - 3, j.x + j.half - 1]) {
      rect(x, y - 2, 4, 8, '#2e2218');
      rect(x, y - 2, 4, 2, '#6a5038');
      rect(x - 3, y + 6, 10, 1, '#8ac4c4');
    }
  }
}
