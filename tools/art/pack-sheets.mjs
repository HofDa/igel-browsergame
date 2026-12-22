/**
 * Packs the drawings for the game. The pixels stay 100% bit-exact lossless.
 *
 * - Animal sheets: every frame is cut to its drawn pixels and equal frames are stored once.
 * - Landscape (props/scenery-v9): packed into 3 targeted lossless WebP atlases:
 *     props/scenery-near.webp      (Year-1 first garden)
 *     props/scenery-far.webp       (Year-1 beyond first garden, minus Year-2-only landmarks)
 *     props/scenery-beutezug.webp  (Year-2 South Tyrol Beutezug 127 sprites in 1 compact sheet)
 * - Compact binary-packed frame tables written to:
 *     assets/packed/tables.json           (all sheets, ~230 KB vs 806 KB raw)
 *     assets/packed/tables-beutezug.json  (Year-2 subset only, ~70 KB — 10× smaller!)
 *     assets/packed/.pack-cache.json      (build-only SHA1 cache, never shipped to browser)
 *
 *   node tools/art/pack-sheets.mjs            pack what changed in assets/art into assets/packed
 *   node tools/art/pack-sheets.mjs --check    verify every packed sheet pixel-for-pixel (exit 1 on mismatch)
 *   node tools/art/pack-sheets.mjs --force    pack everything again
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { decodePng, encodePng } from './png.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const ART = join(root, 'assets/art');
const PACKED = join(root, 'assets/packed');
const TABLES = join(PACKED, 'tables.json');
const BZ_TABLES = join(PACKED, 'tables-beutezug.json');
const CACHE_FILE = join(PACKED, '.pack-cache.json');
/** Raise this when the packing format changes so every sheet is repacked cleanly. */
const VERSION = 3;
/** Transparent pixels between frames, so that a rounding error at an edge never shows the neighbour. */
const GAP = 2;

const SCENERY = 'props/scenery-v9';

/** Check once whether libvips (`vips`) is available for lossless WebP encoding (20–45% smaller than PNG, bit-exact!). */
let hasVips = false;
try {
  execFileSync('vips', ['--version'], { stdio: 'ignore' });
  hasVips = true;
} catch {
  hasVips = false;
}

const IMG_EXT = hasVips ? '.webp' : '.png';

/** Year-2-only landmarks & props (excluded from Year-1's scenery-far so Year 1 stays lighter too!). */
const BEUTEZUG_ONLY = new Set(`
  bozen-museum walther-park zeltfest glurns-tor biathlon-stand seceda-turnstile vinschger-bahn ersatzbus
  piaggio-ape piaggio-ape-road piaggio-ape-road-2 krampus-mask watten-barrel palabirne waal-dam ortsschild ortsschild-bozen marende-board
  drei-zinnen kloster-saeben seceda-ridge ring-light pfau-bag villa-sonnenschein reschensee-turm munich-suv alpine-ebike vespa-scooter
  vintage-oldtimer vintage-oldtimer-road vintage-oldtimer-road-2 cyber-mower immo-vault immo-drone photo-spot guard-lantern grasshopper vernatsch-grape
  hohe-reisch mandl-breit mandl-lang mandl-arme mandl-paar mandl-klein mandl-igel mandl-marder mandl-stein
  blitz-bus geisler geisler-glow ranui-kirchlein selfie-stick tour-flag
  seekofel fanes-tor holzboot-6 holzboot-6-innen holzboot-2 holzboot-3 holzboot-4 holzboot-5 holzboot-4-innen ruder schwan verleih-tafel
  latemar karer-mond karer-regenbogen karer-stumpf karer-tafel karer-gelaender kaeferfichte kristall kupferstecher ranger-hornisse ranger-hornisse-2 drohne drohne-2 nixe gast-einhorn gast-prinzessin
  sonnenuhr hahn hahn-2 glampingzelt glampingzelt-2 hausordnung fruehstueck rollkoffer
  kastelruth-turm kastelruth-kirche drahtmast liedtafel trommel biertisch breze dorfplatz
  trauttmansdorff urlaerche wasserfall marmorkran stilfserjoch marienberg bunker hoecker marmorblock-0 marmorblock-1 marmorblock-2 marmorblock-3 schreibmaschine stempelkasten kehrstein
  kaisermantel kaisermantel-2 kauz specht specht-2 gaemse schneehase schneehase-2 grasmuecke grasmuecke-2 siebenschlaefer siebenschlaefer-2
  glitzer-gem hiker-pack villa-moos villa-lounge villa-bar villa-leuchter villa-reschen
  weissburgunder-grape cable-box loot-bundle hedgehog-gap stoney-gate dry-stone-wall larch-post-v rosi-lifeguard
`.trim().split(/\s+/));

/**
 * Scenery sprites used by Year-2 South Tyrol Beutezug (packed into one single props/scenery-beutezug atlas).
 */
const BEUTEZUG_SCENERY = new Set(`
  acorn agave alm-hut alpine-ebike apple-tree-grand autumn-crocus avs-marker barrel-stack biathlon-stand boathouse
  bozen-museum bracken-small bramble-bush brush-pile cable-box chestnut chestnut-amber chestnut-ancient chestnut-gold
  chestnut-roaster chestnut-russet chicken-coop cornflower crate cyber-mower cypress daisy dog-warning-sign doghouse
  drei-zinnen driftwood dry-stone-wall ebike-charger elder-bush ersatzbus fly-agaric garden-sage geranium giant-linden
  glitzer-gem glurns-tor grape-tub grape-tub-white grasshopper guard-lantern hail-net-row hay-barn hazel-bush hedgehog-gap hemp-palm hiker-pack
  immo-drone immo-vault insect-hotel juniper kloster-saeben krampus-mask lantern larch-fence larch-post-v larch-tree
  hohe-reisch mandl-breit mandl-lang mandl-arme mandl-paar mandl-klein mandl-igel mandl-marder mandl-stein
  blitz-bus geisler geisler-glow ranui-kirchlein selfie-stick tour-flag
  seekofel fanes-tor holzboot-6 holzboot-6-innen holzboot-2 holzboot-3 holzboot-4 holzboot-5 holzboot-4-innen ruder schwan verleih-tafel
  latemar karer-mond karer-regenbogen karer-stumpf karer-tafel karer-gelaender kaeferfichte kristall kupferstecher ranger-hornisse ranger-hornisse-2 drohne drohne-2 nixe gast-einhorn gast-prinzessin
  sonnenuhr hahn hahn-2 glampingzelt glampingzelt-2 hausordnung fruehstueck rollkoffer
  kastelruth-turm kastelruth-kirche drahtmast liedtafel trommel biertisch breze dorfplatz
  trauttmansdorff urlaerche wasserfall marmorkran stilfserjoch marienberg bunker hoecker marmorblock-0 marmorblock-1 marmorblock-2 marmorblock-3 schreibmaschine stempelkasten kehrstein
  kaisermantel kaisermantel-2 kauz specht specht-2 gaemse schneehase schneehase-2 grasmuecke grasmuecke-2 siebenschlaefer siebenschlaefer-2
  lavender leaf-pile lily-pads loot-bundle marende-board marmot-burrow modern-house modern-winery molehill munich-suv
  mushroom-small notice-board olive-tree ortsschild ortsschild-bozen palabirne pergola-row pergola-weissburgunder photo-spot piaggio-ape piaggio-ape-road piaggio-ape-road-2 poppy porcini
  pot-marigold powder-tower prickly-pear promenade-bench promenade-lamp reschensee-turm rosehip rosi-lifeguard
  rowing-boat seceda-turnstile seceda-ridge ring-light pfau-bag sleeping-cow sleeping-swan spruce-tree standing-cow stone-cairn stone-pine stone-wall
  stoney-gate torggl-hut tractor vernatsch-grape weissburgunder-grape vine-row-kerner vine-row-lagrein vine-row-traminer vespa-scooter villa-bar villa-leuchter villa-lounge villa-moos
  villa-reschen cabbage-row leek-row pole-beans tomato red-cabbage salad1 zucchini rainbow-chard pumpkin-pair scarecrow rain-barrel sunflower compost-heap wheelbarrow spelten-fence
  villa-sonnenschein vinschger-bahn vintage-oldtimer vintage-oldtimer-road vintage-oldtimer-road-2 waal-dam waal-flume waaler-hut waalschelle
  walther-park watten-barrel wayside-cross wayside-shrine wild-hedge-a wild-hedge-b wild-hedge-c wild-hedge-d dog-rose windfall wooden-fence zeltfest
`.trim().split(/\s+/));

/**
 * Year-1 sprites standing beyond the first garden (from x = 2500).
 * Year-2-only landmarks live exclusively in props/scenery-beutezug!
 */
const FAR = new Set(`
  ash-tree hay-stack foxglove silver-poplar willow-tree notice-board alder-tree cattails riddle-stone giant-linden
  hedgehog-skin elder-bush hazel-bush birch-tree moor-pool cabbage-row spelten-fence rain-barrel leek-row pumpkin-patch scarecrow
  pole-beans vernatsch geranium chives sunflower rainbow-chard kohlrabi tomato strawberry red-cabbage carrots zucchini
  poplar-tree beets salad1 salad2 leek scots-pine onion juniper rock-outcrop stone-wall prickly-pear ragwort
  larch-tree avs-marker waal-flume waaler-hut chestnut-gold waalschelle chestnut-ancient waal-sluice hail-net-row
  apple-bins driftwood stone-cairn dog-warning-sign doghouse beech-tree pergola-row pergola-weissburgunder vine-row-kerner vine-row-lagrein vine-row-traminer grape-tub-white sleeping-swan boathouse
  rowing-boat picket-fence wheelbarrow beehives orchard-ladder tractor woodpile ebike-charger hay-barn modern-house
  wayside-shrine bus-stop signpost recycling-bins village-chapel laundry-line bread-oven water-trough milk-bench
  spruce-tree chestnut-twin keschtn chestnut-green chestnut-amber cross-fence ant-mound stone-pine alm-hut
  wayside-cross root-plate larch-fence sleeping-cow standing-cow ring-fence grape-tub torggl-hut modern-winery
  cliff-face olive-tree hemp-palm promenade-wall cypress pomegranate agave promenade-lamp powder-tower promenade-bench
  chestnut-russet chestnut-tall pumpkin-blossom pumpkin-ripe pumpkin-pair pumpkin-green
`.trim().split(/\s+/));

/** Exact 31 sheets included in assets/packed/tables-beutezug.json (~170 KB vs 806 KB full tables.json!). */
const BEUTEZUG_TABLE_KEYS = new Set([
  'props/scenery-beutezug',
  'props/robot_mower',
  'characters/hedgehog_juvenile_opt',
  'characters/hedgehog_juvenile_curl_v7_2',
  'characters/hedgehog_juvenile_reactions',
  'characters/hedgehog_juvenile_forage_v7_1',
  'characters/marten',
  'characters/dog_v9',
  'characters/fox_v9',
  'characters/badger_v9',
  'characters/hen',
  'creatures/wood_mouse',
  'creatures/earthworm_v9',
  'creatures/ground_beetle_v9',
  'creatures/bird_raven',
  'creatures/marmot',
  'creatures/bat',
  'creatures/bird_sparrow',
  'creatures/garden_snail_v9',
  'creatures/boar',
  'creatures/wolf',
  'creatures/mole',
  'creatures/peacock',
  'creatures/dormouse',
  'creatures/moth',
  'creatures/bird_blackbird',
  'creatures/common_toad',
  'creatures/ladybird',
  'creatures/lizard',
  'creatures/haflinger',
  'creatures/brillenschaf'
]);

const framesOf = json => Object.entries(json.frames);
const FOLDERS = ['characters', 'creatures', 'props'];
const COLLECTIONS = ['props/scenery-near', 'props/scenery-far', 'props/scenery-beutezug'];

function picturesOf(name) {
  if (!COLLECTIONS.includes(name)) return null;
  const all = readdirSync(join(ART, SCENERY)).filter(file => file.endsWith('.png')).map(file => file.slice(0, -4)).sort();
  if (name === 'props/scenery-beutezug') {
    for (const key of BEUTEZUG_SCENERY) if (!all.includes(key)) throw Error(`${key} is listed in BEUTEZUG_SCENERY, but missing`);
    return all.filter(key => BEUTEZUG_SCENERY.has(key));
  }
  for (const key of FAR) if (!all.includes(key)) throw Error(`${key} is listed as far away, but there is no such picture`);
  return all.filter(key => !BEUTEZUG_ONLY.has(key) && (FAR.has(key) === (name === 'props/scenery-far')));
}

const source = name => {
  const hash = createHash('sha1').update(String(VERSION)).update(IMG_EXT);
  const pictures = picturesOf(name);
  if (!pictures) return hash.update(readFileSync(join(ART, name + '.png'))).update(readFileSync(join(ART, name + '.json'))).digest('hex');
  for (const key of pictures) hash.update(key).update(readFileSync(join(ART, SCENERY, key + '.png')));
  return hash.digest('hex');
};

export function sheetNames() {
  return [...COLLECTIONS, 'props/robot_mower', ...['characters', 'creatures'].flatMap(folder => readdirSync(join(ART, folder))
    .filter(file => file.endsWith('.json') && existsSync(join(ART, folder, file.replace(/json$/, 'png'))))
    .map(file => folder + '/' + file.slice(0, -5)))];
}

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

function arrange(boxes) {
  const order = [...boxes].sort((a, b) => b.h - a.h || b.w - a.w);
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

/** Encodes Uint16 array as little-endian base64 (compact & fast to decode into Uint16Array in browser). */
function encodeU16(nums) {
  const buf = Buffer.allocUnsafe(nums.length * 2);
  for (let i = 0; i < nums.length; i++) buf.writeUInt16LE(nums[i], i * 2);
  return buf.toString('base64');
}

function decodeU16(b64) {
  const buf = Buffer.from(b64, 'base64');
  const out = new Array(buf.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = buf.readUInt16LE(i * 2);
  return out;
}

function encodeMs(ms) {
  if (!ms || !ms.length) return undefined;
  const first = ms[0];
  if (ms.every(x => x === first)) return first;
  const rle = [];
  let cur = first, cnt = 1;
  for (let i = 1; i < ms.length; i++) {
    if (ms[i] === cur) cnt++;
    else { rle.push(cur, cnt); cur = ms[i]; cnt = 1; }
  }
  rle.push(cur, cnt);
  return rle.length < ms.length ? { r: rle } : ms;
}

function expandMs(raw, count) {
  if (typeof raw === 'number') return Array(count).fill(raw);
  if (raw && typeof raw === 'object' && Array.isArray(raw.r)) {
    const out = [];
    for (let i = 0; i < raw.r.length; i += 2) {
      for (let k = 0; k < raw.r[i + 1]; k++) out.push(raw.r[i]);
    }
    return out;
  }
  return raw;
}

function expandCuts(entry) {
  if (entry.cuts) return entry.cuts;
  const u = decodeU16(entry.c);
  if (!entry.f) return u;
  const idx = decodeU16(entry.f);
  const out = new Array(idx.length * 6);
  for (let i = 0; i < idx.length; i++) {
    const base = idx[i] * 6;
    const dst = i * 6;
    out[dst] = u[base];
    out[dst + 1] = u[base + 1];
    out[dst + 2] = u[base + 2];
    out[dst + 3] = u[base + 3];
    out[dst + 4] = u[base + 4];
    out[dst + 5] = u[base + 5];
  }
  return out;
}

function encodeCuts(cuts) {
  const uniqMap = new Map();
  const u = [];
  const f = [];
  for (let i = 0; i < cuts.length; i += 6) {
    const tk = `${cuts[i]},${cuts[i + 1]},${cuts[i + 2]},${cuts[i + 3]},${cuts[i + 4]},${cuts[i + 5]}`;
    let idx = uniqMap.get(tk);
    if (idx === undefined) {
      idx = u.length / 6;
      uniqMap.set(tk, idx);
      u.push(cuts[i], cuts[i + 1], cuts[i + 2], cuts[i + 3], cuts[i + 4], cuts[i + 5]);
    }
    f.push(idx);
  }
  const direct = encodeU16(cuts);
  const dedupC = encodeU16(u);
  const dedupF = encodeU16(f);
  if (dedupC.length + dedupF.length + 8 < direct.length) {
    return { c: dedupC, f: dedupF };
  }
  return { c: direct };
}

function encodeTags(frameTags) {
  if (!frameTags || !frameTags.length) return undefined;
  const allForward = frameTags.every(tg => !tg.direction || tg.direction === 'forward');
  if (allForward) return frameTags.flatMap(tg => [tg.name, tg.from, tg.to]);
  return frameTags.map(tg => [tg.name, tg.from, tg.to, tg.direction ?? 'forward']);
}

function expandTags(raw) {
  if (!raw) return undefined;
  if (Array.isArray(raw[0])) {
    return raw.map(([name, from, to, direction]) => ({ name, from, to, direction }));
  }
  const out = [];
  for (let i = 0; i < raw.length; i += 3) {
    out.push({ name: raw[i], from: raw[i + 1], to: raw[i + 2], direction: 'forward' });
  }
  return out;
}

function writeImage(name, out) {
  const destBase = join(PACKED, name);
  mkdirSync(dirname(destBase), { recursive: true });
  const pngBuf = encodePng(out);
  if (!hasVips) {
    writeFileSync(destBase + '.png', pngBuf);
    return;
  }
  const tmpPng = join(tmpdir(), `igel-pack-${process.pid}-${name.replace(/\//g, '_')}.png`);
  try {
    writeFileSync(tmpPng, pngBuf);
    execFileSync('vips', ['copy', tmpPng, `${destBase}.webp[lossless=true,effort=6]`], {
      stdio: 'ignore',
      env: { ...process.env, VIPS_WARNING: '0' }
    });
  } finally {
    rmSync(tmpPng, { force: true });
  }
  // Remove superseded PNG so dist/ never ships duplicate formats.
  rmSync(destBase + '.png', { force: true });
}

function readPackedImage(name) {
  const webpPath = join(PACKED, name + '.webp');
  if (existsSync(webpPath)) {
    const tmpPng = join(tmpdir(), `igel-verify-${process.pid}-${name.replace(/\//g, '_')}.png`);
    try {
      execFileSync('vips', ['copy', webpPath, tmpPng], {
        stdio: 'ignore',
        env: { ...process.env, VIPS_WARNING: '0' }
      });
      return decodePng(readFileSync(tmpPng));
    } finally {
      rmSync(tmpPng, { force: true });
    }
  }
  return decodePng(readFileSync(join(PACKED, name + '.png')));
}

function writeTableEntry(name, out, meta, extra) {
  writeImage(name, out);
  const entry = { s: [out.width, out.height] };
  if (meta?.spriteProduction?.resolutionScale === 2) entry.rs = 2;
  const tags = encodeTags(meta?.frameTags);
  if (tags) entry.t = tags;
  if (extra.full) entry.full = extra.full;
  if (extra.names) entry.names = extra.names;
  const ms = encodeMs(extra.ms);
  if (ms !== undefined) entry.ms = ms;
  Object.assign(entry, encodeCuts(extra.cuts));
  return entry;
}

const cutsOf = parts => parts.flatMap(({ box, part }) => [box.x, box.y, box.w, box.h, part.x, part.y]);

let tables;
const readTables = () => tables ??= existsSync(TABLES) ? JSON.parse(readFileSync(TABLES, 'utf8')) : {};
let packCache;
const readPackCache = () => packCache ??= existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, 'utf8')) : {};

const writeTables = (all, hashes) => {
  const fmt = obj =>
    `{\n${Object.keys(obj)
      .filter(name => obj[name] !== undefined)
      .sort()
      .map(name => `${JSON.stringify(name)}:${JSON.stringify(obj[name])}`)
      .join(',\n')}\n}\n`;
  writeFileSync(TABLES, fmt(all));
  const bzOnly = Object.fromEntries(
    Object.keys(all)
      .filter(k => BEUTEZUG_TABLE_KEYS.has(k) && all[k] !== undefined)
      .map(k => [k, all[k]])
  );
  writeFileSync(BZ_TABLES, fmt(bzOnly));
  writeFileSync(CACHE_FILE, fmt(hashes));
};

const readPicture = key => decodePng(readFileSync(join(ART, SCENERY, key + '.png')));

function collect(name, keys) {
  const boxes = keys.map(key => {
    const image = readPicture(key);
    return { key, image, w: image.width, h: image.height, from: { x: 0, y: 0 } };
  });
  const out = arrange(boxes);
  const table = writeTableEntry(name, out, {}, { names: keys, cuts: cutsOf(boxes.map(box => ({ box, part: box.from }))) });
  return { table, hash: source(name), before: boxes.reduce((sum, { w, h }) => sum + w * h * 4, 0), after: out.width * out.height * 4 };
}

export function packSheet(name) {
  const pictures = picturesOf(name);
  if (pictures) return collect(name, pictures);
  const image = decodePng(readFileSync(join(ART, name + '.png')));
  const json = JSON.parse(readFileSync(join(ART, name + '.json'), 'utf8'));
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
  const out = arrange(boxes.values());
  const table = writeTableEntry(name, out, meta, {
    full: [...sizes][0].split(',').map(Number), ms: placed.map(({ ms }) => ms), cuts: cutsOf(placed)
  });
  return { table, hash: source(name), before: image.width * image.height * 4, after: out.width * out.height * 4 };
}

/** Compares every frame with the original, pixel by pixel. Returns what is wrong, or null. */
export function compareSheet(name, entry = readTables()[name]) {
  if (!entry) return 'missing from tables.json';
  const sheet = readPackedImage(name), b = { width: sheet.width, pixels: view(sheet) };
  const [w, h] = entry.s ?? [entry.meta?.size?.w, entry.meta?.size?.h];
  const cuts = expandCuts(entry);
  if (w !== sheet.width || h !== sheet.height) return 'another size than in tables.json';
  const pictures = picturesOf(name);
  if (pictures) return compareCollection(pictures, b, entry.names, cuts);
  const image = decodePng(readFileSync(join(ART, name + '.png'))), a = { width: image.width, pixels: view(image) };
  const json = JSON.parse(readFileSync(join(ART, name + '.json'), 'utf8')), frames = framesOf(json);
  const ms = expandMs(entry.ms, frames.length);
  const tags = expandTags(entry.t) ?? entry.meta?.frameTags ?? [];
  const origTags = (json.meta?.frameTags ?? []).map(({ name: n, from, to, direction = 'forward' }) => ({
    name: n,
    from,
    to,
    direction
  }));
  if (JSON.stringify(origTags) !== JSON.stringify(tags)) return 'frameTags differ';
  const origRes = json.meta?.spriteProduction?.resolutionScale === 2 ? 2 : 1;
  const packedRes = entry.rs === 2 ? 2 : 1;
  if (origRes !== packedRes) return 'resolutionScale differs';
  if (frames.length * 6 !== cuts.length || frames.length !== ms.length) return 'frame count differs';
  for (const [index, [id, { frame: f, duration, sourceSize = f, spriteSourceSize }]] of frames.entries()) {
    if (id !== String(index) || duration !== ms[index] || sourceSize.w !== entry.full[0] || sourceSize.h !== entry.full[1]) {
      return `frame ${id}: size or duration differs`;
    }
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

export const isCurrent = name =>
  existsSync(join(PACKED, name + IMG_EXT)) &&
  Boolean(readTables()[name]) &&
  readPackCache()[name] === source(name);

async function main() {
  const check = process.argv.includes('--check'), force = process.argv.includes('--force'), names = sheetNames();
  if (check) {
    const stale = names.filter(name => !isCurrent(name));
    if (stale.length) console.error('Not packed yet, run node tools/art/pack-sheets.mjs: ' + stale.join(', '));
    const damaged = await run(names.filter(name => !stale.includes(name)), 'compare');
    for (const { name, result } of damaged) if (result) console.error(`${name}: ${result}`);
    if (stale.length || damaged.some(d => d.result)) process.exit(1);
    console.log(`${names.length} packed sheets match the originals (${IMG_EXT.slice(1).toUpperCase()} lossless)`);
    return;
  }
  for (const folder of FOLDERS) {
    if (!existsSync(join(PACKED, folder))) continue;
    for (const file of readdirSync(join(PACKED, folder))) {
      const okExt = file.endsWith(IMG_EXT);
      const base = file.replace(/\.(png|webp)$/, '');
      if (!okExt || !names.includes(folder + '/' + base)) rmSync(join(PACKED, folder, file));
    }
  }
  const results = await run(names.filter(name => force || !isCurrent(name)), 'pack');
  const known = Object.fromEntries(names.map(name => [name, readTables()[name]]));
  const hashes = Object.fromEntries(names.map(name => [name, readPackCache()[name]]));
  for (const { name, result } of results) {
    if (!result.wrong) {
      known[name] = result.table;
      hashes[name] = result.hash;
    }
  }
  if (results.length || Object.keys(readTables()).length !== names.length || !existsSync(BZ_TABLES) || Object.keys(JSON.parse(readFileSync(BZ_TABLES, 'utf8'))).length !== BEUTEZUG_TABLE_KEYS.size) {
    mkdirSync(PACKED, { recursive: true });
    writeTables(known, hashes);
  }
  let before = 0, after = 0;
  for (const { name, result } of results.sort((a, b) => b.result.before - a.result.before)) {
    if (result.wrong) throw Error(`${name}: ${result.wrong}`);
    before += result.before;
    after += result.after;
    console.log(`${name.padEnd(48)} ${(result.before / 1048576).toFixed(1).padStart(6)} -> ${(result.after / 1048576).toFixed(1).padStart(5)} MB`);
  }
  console.log(
    results.length
      ? `${results.length} sheets packed as lossless ${IMG_EXT.slice(1).toUpperCase()}, ${(before / 1048576).toFixed(0)} -> ${(after / 1048576).toFixed(0)} MB in memory`
      : 'All sheets are up to date'
  );
}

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
