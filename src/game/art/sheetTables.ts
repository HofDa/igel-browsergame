import type * as Phaser from 'phaser';
import tablesFile from '/assets/packed/tables.json?url';
import beutezugTablesFile from '/assets/packed/tables-beutezug.json?url';
import { normalizeArtUrl, resolveArtFile } from './artFiles';
import type { SpriteSheetSpec } from './artManifest';

/** What has to be loaded for a sheet, be it an animal or a piece of landscape. */
export type PictureSheet = Pick<SpriteSheetSpec, 'key' | 'files'>;

/** Compact wire format written by `tools/art/pack-sheets.mjs` (supports both v3 compact & legacy v2). */
interface Table {
  /** Compact sheet size `[w, h]`. */
  s?: readonly [number, number];
  /** Optional `spriteProduction.resolutionScale` (`2` for 2x retina atlases). */
  rs?: number;
  /** Compact flat frameTags `[name, from, to, ...]` or `[[name, from, to, dir], ...]`. */
  t?: readonly (string | number)[] | readonly (readonly [string, number, number, string])[];
  /** Base64 little-endian Uint16Array of 6-tuples `(x, y, w, h, rx, ry)`. */
  c?: string;
  /** Optional Base64 little-endian Uint16Array frame-index palette into `c`. */
  f?: string;
  /** Legacy fields kept for compatibility. */
  meta?: { size: { w: number; h: number }; frameTags?: readonly { name: string; from: number; to: number; direction?: string }[] };
  cuts?: readonly number[];
  /** Width and height of every frame with the empty edges that were cut off. Landscape is whole as it is. */
  full?: readonly [number, number];
  /** Duration per frame: scalar when uniform, `{ r: [val, count, ...] }` RLE, or raw array. */
  ms?: number | { r: readonly number[] } | readonly number[];
  /** The frames are numbered unless they have names. */
  names?: readonly string[];
}

let tables: Readonly<Record<string, Table>> = {};
let fullLoaded = false;
let fullLoading: Promise<void> | null = null;

/**
 * Loads the packed sheet index before Phaser starts.
 * Year-2 play mode fetches only the compact ~70 KB `tables-beutezug.json` instead of all 90 sheets!
 */
export async function loadTables(full = true): Promise<void> {
  if (full) {
    await ensureFullTables();
    return;
  }
  if (fullLoaded || Object.keys(tables).length > 0) return;
  tables = await (await fetch(normalizeArtUrl(beutezugTablesFile))).json();
}

/** Ensures the complete 90-sheet `tables.json` is loaded (used by Classic mode & World Editor). */
export async function ensureFullTables(): Promise<void> {
  if (fullLoaded) return;
  fullLoading ??= fetch(normalizeArtUrl(tablesFile))
    .then((r) => r.json())
    .then((data: Record<string, Table>) => {
      tables = data;
      fullLoaded = true;
    });
  await fullLoading;
}

function decodeU16(b64: string): Uint16Array {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Uint16Array(bytes.buffer);
}

function expandCuts(table: Table): Uint16Array | readonly number[] {
  if (table.cuts) return table.cuts;
  const u = decodeU16(table.c!);
  if (!table.f) return u;
  const idx = decodeU16(table.f);
  const out = new Uint16Array(idx.length * 6);
  for (let i = 0; i < idx.length; i++) {
    const base = idx[i]! * 6;
    const dst = i * 6;
    out[dst] = u[base]!;
    out[dst + 1] = u[base + 1]!;
    out[dst + 2] = u[base + 2]!;
    out[dst + 3] = u[base + 3]!;
    out[dst + 4] = u[base + 4]!;
    out[dst + 5] = u[base + 5]!;
  }
  return out;
}

function expandMs(raw: Table['ms'], count: number): number[] | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === 'number') return Array<number>(count).fill(raw);
  if ('r' in raw) {
    const rle = raw.r;
    const out: number[] = [];
    for (let i = 0; i < rle.length; i += 2) {
      const val = rle[i]!;
      const n = rle[i + 1]!;
      for (let k = 0; k < n; k++) out.push(val);
    }
    return out;
  }
  return raw as number[];
}

function expandTags(raw: Table['t']): { name: string; from: number; to: number; direction: string }[] | undefined {
  if (!raw || !raw.length) return undefined;
  if (Array.isArray(raw[0])) {
    return (raw as readonly (readonly [string, number, number, string])[]).map(([name, from, to, direction]) => ({
      name,
      from,
      to,
      direction
    }));
  }
  const flat = raw as readonly (string | number)[];
  const out: { name: string; from: number; to: number; direction: string }[] = [];
  for (let i = 0; i < flat.length; i += 3) {
    out.push({
      name: flat[i] as string,
      from: flat[i + 1] as number,
      to: flat[i + 2] as number,
      direction: 'forward'
    });
  }
  return out;
}

const tableOf = ({ files }: Pick<PictureSheet, 'files'>): Table | undefined => tables[files.png.slice(0, -4)];
export const hasTable = (sheet: Pick<PictureSheet, 'files'>): boolean => !!tableOf(sheet);

/** For preload(): an animal with all its movements, or a piece of landscape. Does nothing if it is there already. */
export function queueSheet(scene: Phaser.Scene, sheet: PictureSheet): void {
  const { load, textures } = scene, { key } = sheet, img = resolveArtFile(sheet.files.png);
  if (!img || !hasTable(sheet) || textures.exists(key)) return;
  // Before the loader tells anyone that the picture has come.
  textures.once(`addtexture-${key}`, (texture: Phaser.Textures.Texture) => cutSheet(scene, sheet, texture));
  load.image(key, img);
}

/** Phaser could do this from Aseprite's own file, but copies every entry of it a second time for every frame. */
export function cutSheet({ cache }: Phaser.Scene, sheet: PictureSheet, texture: Phaser.Textures.Texture): void {
  const table = tableOf(sheet)!;
  const cuts = expandCuts(table);
  const { full, names } = table;
  if (cache.json.exists(sheet.key)) return;
  cache.json.add(sheet.key, asepriteData(table, cuts));
  for (let at = 0, index = 0; at < cuts.length; at += 6, index++) {
    const x = cuts[at]!, y = cuts[at + 1]!, width = cuts[at + 2]!, height = cuts[at + 3]!;
    const right = cuts[at + 4]!, down = cuts[at + 5]!;
    const frame = texture.add(names?.[index] ?? String(index), 0, x, y, width, height);
    if (full) frame?.setTrim(full[0], full[1], right, down, width, height);
  }
}

export const sizeOf = (sheet: PictureSheet): { w: number; h: number } => {
  const t = tableOf(sheet)!;
  return t.s ? { w: t.s[0], h: t.s[1] } : t.meta!.size;
};

/** Reconstructs Aseprite metadata lazily; only sheets whose frames are queried ever expand `frames`. */
function asepriteData(table: Table, cuts: Uint16Array | readonly number[]) {
  const size = table.s ? { w: table.s[0], h: table.s[1] } : table.meta!.size;
  const frameTags = expandTags(table.t) ?? table.meta?.frameTags;
  const meta: Record<string, unknown> = { size };
  if (frameTags) meta.frameTags = frameTags;
  if (table.rs === 2) meta.spriteProduction = { resolutionScale: 2 };

  let frames: Record<string, unknown> | undefined;
  const describe = () => {
    const count = cuts.length / 6;
    const ms = expandMs(table.ms, count);
    const { full, names } = table;
    const out: Record<string, unknown> = {};
    for (let index = 0; index < count; index++) {
      const at = index * 6;
      const x = cuts[at]!, y = cuts[at + 1]!, w = cuts[at + 2]!, h = cuts[at + 3]!;
      const right = cuts[at + 4]!, down = cuts[at + 5]!;
      out[names?.[index] ?? index] = {
        frame: { x, y, w, h },
        rotated: false,
        trimmed: !!full,
        spriteSourceSize: { x: right, y: down, w, h },
        sourceSize: full ? { w: full[0], h: full[1] } : { w, h },
        duration: ms?.[index]
      };
    }
    return out;
  };
  return { meta, get frames() { return frames ??= describe(); } };
}
