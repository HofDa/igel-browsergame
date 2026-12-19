import assert from 'node:assert/strict';
import { inkOfCommands, inkOfOutline } from '../src/game/art/drawingInk';
import { Skyline } from '../src/game/art/Skyline';
import { PixelPen } from '../src/game/world/PixelPen';

// Finding room on the shared picture page.
let seed = 7;
const random = (most: number) => 1 + Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * most);
const page = new Skyline(256, 512);
for (let round = 0; round < 3; round++) {
  const taken = new Uint8Array(256 * 512);
  let placed = 0, area = 0;
  for (let misses = 0; misses < 40;) {
    const width = random(60), height = random(60), spot = page.place(width, height);
    if (!spot) { misses++; continue; }
    placed++;
    area += width * height;
    assert.ok(spot.x >= 0 && spot.y >= 0 && spot.x + width <= 256 && spot.y + height <= 512, 'every picture lies on the page');
    for (let y = spot.y; y < spot.y + height; y++) {
      for (let x = spot.x; x < spot.x + width; x++) assert.equal(taken[y * 256 + x]++, 0, 'no picture lies on another');
    }
  }
  assert.ok(placed > 60 && area > .7 * 256 * 512, `the page is used well: ${placed} pictures on ${Math.round(area / 1310.72)} %`);
  page.clear();
}
assert.equal(page.place(257, 10), undefined, 'a picture wider than the page finds no room');
assert.deepEqual(page.place(256, 512), { x: 0, y: 0 }, 'a page that was cleared is empty');
assert.equal(page.place(1, 1), undefined, 'a full page is full');

// Where a drawing leaves ink. The numbers are the commands of Phaser's Graphics.
const fill = [7, 0xff0000, 1], line = (width: number) => [6, width, 0xffffff, 1];
assert.deepEqual(inkOfCommands([...fill, 3, 10, 20, 30, 40]), { left: 10, top: 20, right: 40, bottom: 60 }, 'a rectangle');
assert.deepEqual(inkOfCommands([...fill, 3, 0, 0, 5, 5, 3, -8, 2, 4, 9]), { left: -8, top: 0, right: 5, bottom: 11 }, 'two rectangles');
assert.deepEqual(inkOfCommands([...line(2), 1, 5, 10, 10, 4, 30, 10, 9]), { left: 8, top: 8, right: 32, bottom: 12 }, 'a line with a wide pen');
assert.deepEqual(inkOfCommands([...fill, 1, 0, 50, 50, 12, 0, 6.28, 0, 0, 8]), { left: 37, top: 37, right: 63, bottom: 63 }, 'a circle');
assert.deepEqual(inkOfCommands([...fill, 10, 0, 0, 10, 0, 5, 8]), { left: -1, top: -1, right: 11, bottom: 9 }, 'a triangle');
assert.equal(inkOfCommands([...fill, 14]), undefined, 'parts that are moved or turned give no answer');
const nothing = inkOfCommands([])!;
assert.ok(nothing.right < nothing.left, 'a blank drawing leaves none');
assert.deepEqual(inkOfOutline([0, 0, 10, 0, 10, 6, 0, 6], 1.5), { left: -1.5, top: -1.5, right: 11.5, bottom: 7.5 }, 'an outline');

// The pen that writes into pixels instead of calling a canvas. Colours are read back as red, green, blue, opacity.
const sheet = (colour = 0) => new Uint32Array(8 * 8).fill(colour);
const at = (pixels: Uint32Array, x: number, y: number) => [...new Uint8Array(pixels.buffer, (y * 8 + x) * 4, 4)];
const painted = (pixels: Uint32Array) => pixels.reduce((n, pixel) => n + (pixel ? 1 : 0), 0);
const draw = (pixels: Uint32Array, style: string, rect: [number, number, number, number], left = 0, top = 0) => {
  const pen = new PixelPen(pixels, 8, 8, left, top);
  pen.fillStyle = style;
  pen.fillRect(...rect);
  return pixels;
};
const solid = draw(sheet(), '#336699', [2, 3, 4, 2]);
assert.deepEqual([at(solid, 2, 3), at(solid, 5, 4), painted(solid)], [[0x33, 0x66, 0x99, 255], [0x33, 0x66, 0x99, 255], 8], 'a rectangle of one colour');
assert.equal(painted(draw(sheet(), '#336699', [-3, -3, 5, 5])), 4, 'whatever lies outside is cut off');
assert.equal(painted(draw(sheet(), '#336699', [100, 200, 1, 1], 98, 199)), 1, 'the pen knows its place in the world');
assert.equal(painted(draw(sheet(), '#336699', [9, 0, 4, 4])), 0, 'nothing at all outside');
assert.deepEqual(at(draw(sheet(0xff000000), 'rgba(255,255,255,0.5)', [0, 0, 1, 1]), 0, 0), [128, 128, 128, 255], 'half of white on black is grey');
const glass = draw(sheet(), 'rgba(200,100,50,0.5)', [0, 0, 1, 1]);
assert.deepEqual(at(glass, 0, 0), [200, 100, 50, 128], 'on glass a thin colour keeps its tone');
assert.equal(at(draw(glass, 'rgba(200,100,50,0.5)', [0, 0, 1, 1]), 0, 0)[3], 192, 'and gets denser with every layer');
const round = sheet(), pen = new PixelPen(round, 8, 8);
pen.fillStyle = '#ffffff';
pen.fillEllipse(4, 4, 3, 2);
for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
  assert.deepEqual(at(round, x, y), at(round, 7 - x, y), 'an ellipse is even from left to right');
  assert.deepEqual(at(round, x, y), at(round, x, 7 - y), 'and from top to bottom');
}
assert.equal(at(round, 4, 4)[3], 255, 'solid inside');
assert.ok(at(round, 1, 2)[3]! < 255, 'with a soft rim');
console.log('Picture page, ink and pixel pen passed.');
