// Draws the icons with which the game sits on the home screen of a phone: node tools/art/make-app-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png.mjs';

const root = new URL('../../', import.meta.url);
const sheet = decodePng(readFileSync(new URL('assets/art/characters/hedgehog_juvenile_opt.png', root)));
/** The hedgehog of the portrait in the game: frame 24, facing east. */
const HEDGEHOG = { x: 24 * 48, y: 0, size: 48 };
const SKY = ['#1b1840', '#1b1840', '#2a2152', '#2a2152', '#402a60', '#5d3567', '#8b4469', '#c25a66', '#ee8a62', '#ffb56c'];
const GROUND = ['#8a4a2c', '#5a3524', '#33261f', '#241d1b'];

const rgb = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));

/** A square picture of `size` pixels, each of them `scale` wide. Everything that matters lies in the circle that Android may cut out. */
function icon(size, scale) {
  const data = Buffer.alloc((size * scale) ** 2 * 4);
  const dot = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    for (let v = 0; v < scale; v++) for (let u = 0; u < scale; u++) {
      const at = ((y * scale + v) * size * scale + x * scale + u) * 4;
      data[at] = r; data[at + 1] = g; data[at + 2] = b; data[at + 3] = 255;
    }
  };
  const horizon = Math.round(size * .7);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sky = y < horizon, bands = sky ? SKY : GROUND, at = sky ? y / horizon : (y - horizon) / (size - horizon);
    // Where two bands meet, every other pixel already belongs to the next one.
    const band = Math.floor(at * bands.length + ((x + y) % 2) * .34);
    dot(x, y, rgb(bands[Math.min(bands.length - 1, band)]));
  }
  for (const [x, y] of [[.16, .2], [.3, .09], [.47, .17], [.86, .36], [.1, .42], [.62, .06]]) dot(Math.round(x * size), Math.round(y * size), rgb('#ffe9bd'));
  const moon = { x: Math.round(size * .7), y: Math.round(size * .22), r: size * .085 };
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
    if (Math.hypot(x, y) <= moon.r && Math.hypot(x - moon.r * .55, y + moon.r * .45) > moon.r * .85) dot(moon.x + x, moon.y + y, rgb('#fff3c4'));
  }
  const left = Math.round((size - HEDGEHOG.size) / 2), top = Math.round(size * .86) - 44;
  for (let y = 0; y < HEDGEHOG.size; y++) for (let x = 0; x < HEDGEHOG.size; x++) {
    const at = ((HEDGEHOG.y + y) * sheet.width + HEDGEHOG.x + x) * 4;
    if (sheet.data[at + 3] > 127) dot(left + x, top + y, [...sheet.data.subarray(at, at + 3)]);
  }
  return encodePng({ width: size * scale, height: size * scale, data });
}

for (const [name, size, scale] of [['icon-512', 64, 8], ['icon-192', 64, 3], ['apple-touch-icon', 60, 3]]) {
  writeFileSync(new URL(`public/${name}.png`, root), icon(size, scale));
}
