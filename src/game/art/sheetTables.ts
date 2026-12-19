import type * as Phaser from 'phaser';
import tablesFile from '/assets/packed/tables.json?url';
import { normalizeArtUrl, resolveArtFile } from './artFiles';
import type { SpriteSheetSpec } from './artManifest';

/** What has to be loaded for a sheet, be it an animal or a piece of landscape. */
export type PictureSheet = Pick<SpriteSheetSpec, 'key' | 'files'>;

/** How `tools/art/pack-sheets.mjs` notes down where the frames of a sheet are. */
interface Table {
  /** Names of the movements and so on, as Aseprite exports them, and the size of the sheet. */
  meta: { size: { w: number; h: number } };
  /** Six numbers for each frame: x, y, width and height on the sheet, and how far right and down that part belongs. */
  cuts: readonly number[];
  /** Width and height of every frame with the empty edges that were cut off. Landscape is whole as it is. */
  full?: readonly [number, number];
  /** How many milliseconds each frame is shown. */
  ms?: readonly number[];
  /** The frames are numbered unless they have names. */
  names?: readonly string[];
}

let tables: Readonly<Record<string, Table>> = {};

/** One file for all sheets. It has to be there before the first one is asked for. */
export async function loadTables(): Promise<void> {
  tables = await (await fetch(normalizeArtUrl(tablesFile))).json();
}

const tableOf = ({ files }: Pick<PictureSheet, 'files'>): Table | undefined => tables[files.png.slice(0, -4)];
export const hasTable = (sheet: Pick<PictureSheet, 'files'>): boolean => !!tableOf(sheet);

/** For preload(): an animal with all its movements, or a piece of landscape. Does nothing if it is there already. */
export function queueSheet(scene: Phaser.Scene, sheet: PictureSheet): void {
  const { load, textures } = scene, { key } = sheet, png = resolveArtFile(sheet.files.png);
  if (!png || !hasTable(sheet) || textures.exists(key)) return;
  // Before the loader tells anyone that the picture has come.
  textures.once(`addtexture-${key}`, (texture: Phaser.Textures.Texture) => cutSheet(scene, sheet, texture));
  load.image(key, png);
}

/** Phaser could do this from Aseprite's own file, but copies every entry of it a second time for every frame. */
export function cutSheet({ cache }: Phaser.Scene, sheet: PictureSheet, texture: Phaser.Textures.Texture): void {
  const table = tableOf(sheet)!, { cuts, full, names } = table;
  if (cache.json.exists(sheet.key)) return;
  cache.json.add(sheet.key, asepriteData(table));
  for (let at = 0, index = 0; at < cuts.length; at += 6, index++) {
    const [x, y, width, height, right, down] = cuts.slice(at, at + 6) as [number, number, number, number, number, number];
    const frame = texture.add(names?.[index] ?? String(index), 0, x, y, width, height);
    if (full) frame?.setTrim(full[0], full[1], right, down, width, height);
  }
}

export const sizeOf = (sheet: PictureSheet): { w: number; h: number } => tableOf(sheet)!.meta.size;

/** What Aseprite would have written about a sheet. Only the movements of animals that appear are ever looked up. */
function asepriteData({ meta, cuts, full, ms, names }: Table) {
  let frames: Record<string, unknown> | undefined;
  const describe = () => Object.fromEntries(Array.from({ length: cuts.length / 6 }, (_, index) => {
    const [x, y, w, h, right, down] = cuts.slice(index * 6, index * 6 + 6);
    return [names?.[index] ?? index, {
      frame: { x, y, w, h },
      rotated: false,
      trimmed: !!full,
      spriteSourceSize: { x: right, y: down, w, h },
      sourceSize: full ? { w: full[0], h: full[1] } : { w, h },
      duration: ms?.[index]
    }];
  }));
  return { meta, get frames() { return frames ??= describe(); } };
}
