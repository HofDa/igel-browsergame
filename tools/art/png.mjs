// A small PNG codec, so the art tools run with plain Node (8-bit images, not interlaced).
import { deflateSync, inflateSync, constants } from 'node:zlib';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Returns {width, height, data} with RGBA bytes. Fully transparent pixels come out as 0,0,0,0. */
export function decodePng(file) {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw Error('Not a PNG');
  let width = 0, height = 0, type = 0, palette, alpha;
  const parts = [];
  for (let at = 8; at < file.length;) {
    const size = file.readUInt32BE(at), name = file.toString('latin1', at + 4, at + 8), body = file.subarray(at + 8, at + 8 + size);
    at += size + 12;
    if (name === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      type = body[9];
      if (body[8] !== 8 || body[12] || !(type in CHANNELS)) throw Error('Unsupported PNG format');
    } else if (name === 'PLTE') palette = body;
    else if (name === 'tRNS') alpha = body;
    else if (name === 'IDAT') parts.push(body);
    else if (name === 'IEND') break;
  }
  const n = CHANNELS[type], stride = width * n, raw = inflateSync(Buffer.concat(parts)), rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], from = y * (stride + 1) + 1, to = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= n ? rows[to + x - n] : 0, b = y ? rows[to + x - stride] : 0, c = x >= n && y ? rows[to + x - stride - n] : 0;
      const guess = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : paeth(a, b, c);
      rows[to + x] = raw[from + x] + guess;
    }
  }
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const s = i * n, d = i * 4;
    let r, g, b, a = 255;
    if (type === 3) {
      const p = rows[s];
      r = palette[p * 3]; g = palette[p * 3 + 1]; b = palette[p * 3 + 2];
      if (alpha && p < alpha.length) a = alpha[p];
    } else if (type === 0 || type === 4) {
      r = g = b = rows[s];
      if (type === 4) a = rows[s + 1];
    } else {
      r = rows[s]; g = rows[s + 1]; b = rows[s + 2];
      if (type === 6) a = rows[s + 3];
    }
    if (a) { data[d] = r; data[d + 1] = g; data[d + 2] = b; data[d + 3] = a; }
  }
  return { width, height, data };
}

function chunk(name, body) {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(name, 4, 'latin1');
  body.copy(out, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < body.length + 8; i++) crc = CRC[(crc ^ out[i]) & 255] ^ (crc >>> 8);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 8);
  return out;
}

function pack(rows, stride, height, n, mode) {
  const out = Buffer.alloc((stride + 1) * height), tries = Array.from({ length: 5 }, () => Buffer.alloc(stride));
  for (let y = 0; y < height; y++) {
    const at = y * stride;
    let best = 0;
    if (mode === 'adaptive') {
      let least = Infinity;
      for (let f = 0; f < 5; f++) {
        let sum = 0;
        for (let x = 0; x < stride; x++) {
          const a = x >= n ? rows[at + x - n] : 0, b = y ? rows[at + x - stride] : 0, c = x >= n && y ? rows[at + x - stride - n] : 0;
          const v = (rows[at + x] - (f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c))) & 255;
          tries[f][x] = v;
          sum += v < 128 ? v : 256 - v;
        }
        if (sum < least) { least = sum; best = f; }
      }
      tries[best].copy(out, y * (stride + 1) + 1);
    } else rows.copy(out, y * (stride + 1) + 1, at, at + stride);
    out[y * (stride + 1)] = best;
  }
  return deflateSync(out, { level: 9, memLevel: 9, strategy: mode === 'adaptive' ? constants.Z_FILTERED : constants.Z_DEFAULT_STRATEGY });
}

/** Lossless. Uses a palette when the picture has at most 256 colours, which halves most pixel art. */
export function encodePng({ width, height, data }) {
  const index = new Map(), colours = [];
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
  for (const c of pixels) if (!index.has(c) && colours.push(c) && index.set(c, 0).size > 256) break;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  const chunks = [];
  let rows = data, n = 4;
  if (colours.length <= 256) {
    // Translucent entries first: the tRNS chunk ends after the last one.
    const bytes = c => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, c >>> 24];
    colours.sort((a, b) => bytes(a)[3] - bytes(b)[3] || a - b).forEach((c, i) => index.set(c, i));
    const palette = Buffer.from(colours.flatMap(c => bytes(c).slice(0, 3)));
    const alpha = Buffer.from(colours.map(c => bytes(c)[3]).filter(a => a < 255));
    chunks.push(['PLTE', palette], ...(alpha.length ? [['tRNS', alpha]] : []));
    rows = Buffer.alloc(width * height);
    pixels.forEach((c, i) => { rows[i] = index.get(c); });
    n = 1;
  }
  header[9] = n === 1 ? 3 : 6;
  const body = ['plain', 'adaptive'].map(mode => pack(rows, width * n, height, n, mode)).sort((a, b) => a.length - b.length)[0];
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), ...chunks.map(([k, v]) => chunk(k, v)), chunk('IDAT', body), chunk('IEND', Buffer.alloc(0))]);
}
