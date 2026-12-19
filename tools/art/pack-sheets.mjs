/**
 * Packs the drawings for the game. The pixels stay the same.
 *
 * Animal sheets: every frame is cut to its drawn pixels and equal frames are stored once. That takes a fraction of
 * the graphics memory, which phones are short of.
 * Landscape (props/scenery-v9): two hundred pictures become two sheets, one for the first garden and one for everything
 * beyond it. A phone needs longer to ask for two hundred files than to load them.
 * For the same reason tables.json holds the frames of all sheets, see src/game/art/sheetTables.ts.
 *
 *   node tools/art/pack-sheets.mjs            pack what changed in assets/art into assets/packed
 *   node tools/art/pack-sheets.mjs --check    only report stale or damaged sheets (exit code 1)
 *   node tools/art/pack-sheets.mjs --force    pack everything again
 *
 * assets/art stays the original that the drawing tools read and write. Run this after redrawing something.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { decodePng, encodePng } from './png.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const ART = join(root, 'assets/art'), PACKED = join(root, 'assets/packed'), TABLES = join(PACKED, 'tables.json');
/** Raise this when the packing itself changes, so every sheet is packed again. */
const VERSION = 2;
/** Transparent pixels between frames, so that a rounding error at an edge never shows the neighbour. */
const GAP = 2;

const SCENERY = 'props/scenery-v9';
/**
 * Stands beyond the first garden only (from x = 2500) and may arrive while the game is already running.
 * Whatever is not listed here is loaded before the start, so a new picture is always safe without an entry.
 */
const FAR = new Set(`
  ash-tree hay-stack foxglove silver-poplar willow-tree notice-board alder-tree cattails riddle-stone giant-linden
  hedgehog-skin elder-bush birch-tree moor-pool cabbage-row spelten-fence rain-barrel leek-row pumpkin-patch scarecrow
  pole-beans vernatsch geranium chives sunflower rainbow-chard kohlrabi tomato strawberry red-cabbage carrots zucchini
  poplar-tree beets salad1 salad2 leek scots-pine onion juniper rock-outcrop stone-wall prickly-pear ragwort
  larch-tree avs-marker waal-flume waaler-hut chestnut-gold waalschelle chestnut-ancient waal-sluice hail-net-row
  apple-bins driftwood stone-cairn dog-warning-sign doghouse beech-tree pergola-row sleeping-swan boathouse
  rowing-boat picket-fence wheelbarrow beehives orchard-ladder tractor woodpile ebike-charger hay-barn modern-house
  wayside-shrine bus-stop signpost recycling-bins village-chapel laundry-line bread-oven water-trough milk-bench
  spruce-tree chestnut-twin keschtn chestnut-green chestnut-amber cross-fence ant-mound stone-pine alm-hut
  wayside-cross root-plate larch-fence sleeping-cow standing-cow ring-fence grape-tub torggl-hut modern-winery
  cliff-face olive-tree hemp-palm promenade-wall cypress pomegranate agave promenade-lamp powder-tower promenade-bench
  chestnut-russet chestnut-tall pumpkin-blossom pumpkin-ripe pumpkin-pair pumpkin-green
`.trim().split(/\s+/));

/** Frames in order. Sheets use the hash form with running numbers, see `SpriteSheetSpec`. */
const framesOf = json => Object.entries(json.frames);
const source = name => {
  const hash = createHash('sha1').update(String(VERSION)), pictures = picturesOf(name);
  if (!pictures) return hash.update(readFileSync(join(ART, name + '.png'))).update(readFileSync(join(ART, name + '.json'))).digest('hex');
  for (const key of pictures) hash.update(key).update(readFileSync(join(ART, SCENERY, key + '.png')));
  return hash.digest('hex');
};

const FOLDERS = ['characters', 'creatures', 'props'];
const COLLECTIONS = ['props/scenery-near', 'props/scenery-far'];

/** The single pictures a sheet is put together from, or null if it is the sheet of an animal. */
function picturesOf(name) {
  if (!COLLECTIONS.includes(name)) return null;
  const all = readdirSync(join(ART, SCENERY)).filter(file => file.endsWith('.png')).map(file => file.slice(0, -4)).sort();
  for (const key of FAR) if (!all.includes(key)) throw Error(`${key} is listed as far away, but there is no such picture`);
  return all.filter(key => FAR.has(key) === (name === COLLECTIONS[1]));
}

export function sheetNames() {
  return [...COLLECTIONS, 'props/robot_mower', ...['characters', 'creatures'].flatMap(folder => readdirSync(join(ART, folder))
    .filter(file => file.endsWith('.json') && existsSync(join(ART, folder, file.replace(/json$/, 'png'))))
    .map(file => folder + '/' + file.slice(0, -5)))];
}

/** The drawn part of a frame, or null if it is empty. */
function drawnPart(pixels, width, { x, y, w, h }) {
  let left = w, top = h, right = -1, bottom = -1;
  for (let row = 0; row < h; row++) {
    for (let col = 0, at = (y + row) * width + x; col < w; col++, at++) {
      if (!pixels[at]) continue;
      if (col < left) left = col;
      if (col > right) right = col;
      if (row < top) top = row;
      bottom = row;
    }
  }
  return right < 0 ? null : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

/** Lowest free place first along a skyline. Returns the used height, or Infinity if a box is too wide. */
function place(boxes, width) {
  let line = [{ x: 0, y: 0, w: width }], height = 0;
  for (const box of boxes) {
    const w = box.w + GAP, h = box.h + GAP;
    let best;
    for (let i = 0; i < line.length; i++) {
      if (line[i].x + w > width) break;
      let y = 0;
      for (let j = i, left = w; left > 0; left -= line[j].w, j++) y = Math.max(y, line[j].y);
      if (!best || y < best.y) best = { x: line[i].x, y };
    }
    if (!best) return Infinity;
    Object.assign(box, best);
    height = Math.max(height, best.y + h);
    const end = best.x + w, next = [];
    for (const part of line) {
      if (part.x + part.w <= best.x || part.x >= end) { next.push(part); continue; }
      if (part.x < best.x) next.push({ ...part, w: best.x - part.x });
      if (part.x + part.w > end) next.push({ x: end, y: part.y, w: part.x + part.w - end });
    }
    next.push({ x: best.x, y: best.y + h, w });
    next.sort((a, b) => a.x - b.x);
    line = [];
    for (const part of next) {
      const last = line.at(-1);
      if (last && last.y === part.y) last.w += part.w;
      else line.push(part);
    }
  }
  return height;
}

const view = image => new Uint32Array(image.data.buffer, image.data.byteOffset, image.width * image.height);

/** Finds a place (x, y) for every box of the given pictures and returns the sheet with their pixels on it. */
function arrange(boxes) {
  const order = [...boxes].sort((a, b) => b.h - a.h || b.w - a.w);
  // Every phone can draw 4096 px. A nearly square sheet is preferred among equally small ones.
  const sizes = [];
  for (let width = 256; width <= 2048; width += 64) {
    const height = place(order, width);
    if (height <= 4096) sizes.push({ width, height, score: width * height * (1 + Math.abs(width - height) / 20000) });
  }
  if (!sizes.length) throw Error('Does not fit into 2048 x 4096');
  const { width } = sizes.sort((a, b) => a.score - b.score)[0];
  const height = place(order, width), out = { width, height, data: Buffer.alloc(width * height * 4) }, target = view(out);
  for (const { x, y, w, h, from, image } of order) {
    const pixels = view(image);
    for (let row = 0; row < h; row++) {
      const at = (from.y + row) * image.width + from.x;
      target.set(pixels.subarray(at, at + w), (y + row) * width + x);
    }
  }
  return out;
}

/** Writes the sheet and returns its entry for tables.json. The table ends with six numbers for every frame, see `cutsOf`. */
function write(name, out, meta, table) {
  mkdirSync(dirname(join(PACKED, name)), { recursive: true });
  writeFileSync(join(PACKED, name + '.png'), encodePng(out));
  return { meta: { ...meta, size: { w: out.width, h: out.height }, packed: source(name) }, ...table };
}

/** Where a part lies on the sheet (x, y, width, height), and how far right and down in the frame it belongs. */
const cutsOf = parts => parts.flatMap(({ box, part }) => [box.x, box.y, box.w, box.h, part.x, part.y]);

let tables;
const readTables = () => tables ??= existsSync(TABLES) ? JSON.parse(readFileSync(TABLES, 'utf8')) : {};
/** One line for each sheet, so that a redrawn animal changes one line. */
const writeTables = all => writeFileSync(TABLES, `{\n${Object.keys(all).sort().map(name => `${JSON.stringify(name)}:${JSON.stringify(all[name])}`).join(',\n')}\n}\n`);

const readPicture = key => decodePng(readFileSync(join(ART, SCENERY, key + '.png')));

/** Whole pictures side by side, each under its own name. */
function collect(name, keys) {
  const boxes = keys.map(key => {
    const image = readPicture(key);
    return { key, image, w: image.width, h: image.height, from: { x: 0, y: 0 } };
  });
  const out = arrange(boxes);
  const table = write(name, out, {}, { names: keys, cuts: cutsOf(boxes.map(box => ({ box, part: box.from }))) });
  return { table, before: boxes.reduce((sum, { w, h }) => sum + w * h * 4, 0), after: out.width * out.height * 4 };
}

export function packSheet(name) {
  const pictures = picturesOf(name);
  if (pictures) return collect(name, pictures);
  const image = decodePng(readFileSync(join(ART, name + '.png'))), json = JSON.parse(readFileSync(join(ART, name + '.json'), 'utf8'));
  const { frames: _, meta, ...rest } = json, pixels = view(image), boxes = new Map(), placed = [], sizes = new Set();
  for (const [index, [id, entry]] of framesOf(json).entries()) {
    const { trimmed, rotated, pivot, anchor, scale9Borders, sourceSize: size = entry.frame } = entry;
    sizes.add(size.w + ',' + size.h);
    if (id !== String(index) || trimmed || rotated || pivot || anchor || scale9Borders || sizes.size > 1 || Object.keys(rest).length) {
      throw Error(`${name}: frames have to be numbered and equally large, without any extras`);
    }
    const part = drawnPart(pixels, image.width, entry.frame) ?? { x: 0, y: 0, w: 1, h: 1 };
    const from = { x: entry.frame.x + part.x, y: entry.frame.y + part.y };
    const hash = createHash('sha1').update(`${part.w}x${part.h}`);
    for (let y = 0; y < part.h; y++) {
      const at = ((from.y + y) * image.width + from.x) * 4;
      hash.update(image.data.subarray(at, at + part.w * 4));
    }
    const key = hash.digest('hex');
    if (!boxes.has(key)) boxes.set(key, { image, w: part.w, h: part.h, from });
    const { x, y } = entry.spriteSourceSize ?? { x: 0, y: 0 };
    placed.push({ box: boxes.get(key), part: { x: x + part.x, y: y + part.y }, ms: entry.duration });
  }
  const out = arrange(boxes.values()), table = write(name, out, meta, {
    full: [...sizes][0].split(',').map(Number), ms: placed.map(({ ms }) => ms), cuts: cutsOf(placed)
  });
  return { table, before: image.width * image.height * 4, after: out.width * out.height * 4 };
}

/** Compares every frame with the original, pixel by pixel. Returns what is wrong, or null. */
export function compareSheet(name, { meta, full, ms, names, cuts } = readTables()[name]) {
  const sheet = decodePng(readFileSync(join(PACKED, name + '.png'))), b = { width: sheet.width, pixels: view(sheet) };
  const { size: { w, h }, packed, ...kept } = meta, pictures = picturesOf(name);
  if (w !== sheet.width || h !== sheet.height) return 'another size than in tables.json';
  if (pictures) return compareCollection(pictures, b, names, cuts);
  const image = decodePng(readFileSync(join(ART, name + '.png'))), a = { width: image.width, pixels: view(image) };
  const json = JSON.parse(readFileSync(join(ART, name + '.json'), 'utf8')), { size, ...original } = json.meta, frames = framesOf(json);
  if (JSON.stringify(original) !== JSON.stringify(kept)) return 'tags or other data differ';
  if (frames.length * 6 !== cuts.length || frames.length !== ms.length) return 'frame count differs';
  for (const [index, [id, { frame: f, duration, sourceSize = f, spriteSourceSize }]] of frames.entries()) {
    if (id !== String(index) || duration !== ms[index] || sourceSize.w !== full[0] || sourceSize.h !== full[1]) return `frame ${id}: size or duration differs`;
    const [px, py, pw, ph, ox, oy] = cuts.slice(index * 6, index * 6 + 6);
    const dx = ox - (spriteSourceSize?.x ?? 0), dy = oy - (spriteSourceSize?.y ?? 0);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const inside = x >= dx && y >= dy && x < dx + pw && y < dy + ph;
      const want = a.pixels[(f.y + y) * a.width + f.x + x];
      if (want !== (inside ? b.pixels[(py + y - dy) * b.width + px + x - dx] : 0)) return `frame ${id} differs at ${x},${y}`;
    }
  }
  return null;
}

function compareCollection(keys, { width, pixels }, names, cuts) {
  if (names.join() !== keys.join()) return 'other pictures than in ' + SCENERY;
  for (const [index, key] of keys.entries()) {
    const image = readPicture(key), want = view(image), [x, y, w, h, ox, oy] = cuts.slice(index * 6, index * 6 + 6);
    if (w !== image.width || h !== image.height || ox || oy) return key + ' has another size';
    for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
      if (want[row * w + col] !== pixels[(y + row) * width + x + col]) return `${key} differs at ${col},${row}`;
    }
  }
  return null;
}

export const isCurrent = name => existsSync(join(PACKED, name + '.png')) && readTables()[name]?.meta.packed === source(name);

async function main() {
  const check = process.argv.includes('--check'), force = process.argv.includes('--force'), names = sheetNames();
  if (check) {
    const stale = names.filter(name => !isCurrent(name));
    if (stale.length) console.error('Not packed yet, run node tools/art/pack-sheets.mjs: ' + stale.join(', '));
    const damaged = await run(names.filter(name => !stale.includes(name)), 'compare');
    for (const { name, result } of damaged) if (result) console.error(`${name}: ${result}`);
    if (stale.length || damaged.some(d => d.result)) process.exit(1);
    console.log(`${names.length} packed sheets match the originals`);
    return;
  }
  for (const folder of FOLDERS) {
    if (!existsSync(join(PACKED, folder))) continue;
    for (const file of readdirSync(join(PACKED, folder))) {
      if (!file.endsWith('.png') || !names.includes(folder + '/' + file.slice(0, -4))) rmSync(join(PACKED, folder, file));
    }
  }
  const results = await run(names.filter(name => force || !isCurrent(name)), 'pack');
  const known = Object.fromEntries(names.map(name => [name, readTables()[name]]));
  for (const { name, result } of results) if (!result.wrong) known[name] = result.table;
  if (results.length || Object.keys(readTables()).length !== names.length) {
    mkdirSync(PACKED, { recursive: true });
    writeTables(known);
  }
  let before = 0, after = 0;
  for (const { name, result } of results.sort((a, b) => b.result.before - a.result.before)) {
    if (result.wrong) throw Error(`${name}: ${result.wrong}`);
    before += result.before;
    after += result.after;
    console.log(`${name.padEnd(48)} ${(result.before / 1048576).toFixed(1).padStart(6)} -> ${(result.after / 1048576).toFixed(1).padStart(5)} MB`);
  }
  console.log(results.length ? `${results.length} sheets packed, ${(before / 1048576).toFixed(0)} -> ${(after / 1048576).toFixed(0)} MB in memory` : 'All sheets are up to date');
}

/** Spreads the sheets over a few threads. */
function run(names, job) {
  const todo = names.slice(), results = [];
  const threads = Math.min(todo.length, Math.max(1, Math.floor(availableParallelism() / 2)));
  return Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => {
      const name = todo.shift();
      if (name) worker.postMessage({ name, job });
      else { void worker.terminate(); resolve(); }
    };
    worker.on('message', message => { results.push(message); next(); });
    worker.on('error', reject);
    next();
  }))).then(() => results);
}

if (!isMainThread) {
  parentPort.on('message', ({ name, job }) => {
    const result = job === 'compare' ? compareSheet(name) : packSheet(name);
    if (job === 'pack') result.wrong = compareSheet(name, result.table);
    parentPort.postMessage({ name, result });
  });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
