/**
 * The journey layout: long overland stretches between the hand-built gardens.
 *
 * The gardens, the road, the woodland and the winter corner were designed in one compact
 * 6528 px strip ("legacy" coordinates). Rather than redraw every hand-placed position, the
 * world is opened at a few seams and a stretch of open country is inserted at each one.
 * Everything east of a seam moves east by that stretch's width. Positions written in legacy
 * pixels go through `wx`, `wp` or `wr`, so the original gardens stay exactly as designed.
 *
 * Seams sit on tile lines where nothing crosses: between the gardens, never through a pond,
 * a fence or a story event. Several stretches may share a seam; they follow one another in
 * the order listed, so one night can lead through more than one landscape. The width of
 * each stretch can be tuned here without touching anything else.
 */

export type StretchId =
  | 'field_margin'
  | 'linden_meadow'
  | 'wet_meadow'
  | 'vegetable_field'
  | 'dry_slope'
  | 'waal_path'
  | 'apple_rows'
  | 'gravel_bed'
  | 'kaltern_lake'
  | 'farm_orchard'
  | 'village_edge'
  | 'larch_hollow'
  | 'alm_meadow'
  | 'windthrow'
  | 'cow_pasture'
  | 'vineyard_terrace'
  | 'tappeiner_path'
  | 'saeben_path'
  | 'chestnut_path';

export interface StretchDef {
  id: StretchId;
  /** Legacy x of the seam. Everything at or east of it moves east by `gap`. */
  at: number;
  /** Width of the inserted stretch in pixels (whole tiles). */
  gap: number;
  /** Rough y the path enters and leaves by, so it meets the garden trails or the next stretch. */
  entryY: number;
  exitY: number;
}

const T = 32;

/** Stored with saves; positions in saves without a layout are legacy pixels. */
export const WORLD_LAYOUT_VERSION = 9;

export const LEGACY_TILES_X = 204;
export const LEGACY_WIDTH = LEGACY_TILES_X * T;

/** Ordered west to east. */
export const STRETCHES: readonly StretchDef[] = [
  // Night 2: out of the home garden past the deadwood pile, along a field margin, across the
  // brooks of the linden meadow past its great linden, over the wet meadow ("im Moos") and
  // through a vegetable field to the vineyard hedge.
  { id: 'field_margin', at: 46 * T, gap: 80 * T, entryY: 575, exitY: 530 },
  { id: 'linden_meadow', at: 46 * T, gap: 88 * T, entryY: 530, exitY: 530 },
  { id: 'wet_meadow', at: 46 * T, gap: 56 * T, entryY: 530, exitY: 530 },
  { id: 'vegetable_field', at: 46 * T, gap: 56 * T, entryY: 530, exitY: 530 },
  // Night 3: from the hut on the vineyard over the dry sunny slope, along the old Waal that
  // waters it, through the apple rows and across the gravel of a dry stream bed to the fence
  // of the pond garden.
  { id: 'dry_slope', at: 82 * T, gap: 48 * T, entryY: 700, exitY: 700 },
  { id: 'waal_path', at: 82 * T, gap: 72 * T, entryY: 700, exitY: 700 },
  { id: 'apple_rows', at: 82 * T, gap: 80 * T, entryY: 700, exitY: 704 },
  { id: 'gravel_bed', at: 82 * T, gap: 48 * T, entryY: 704, exitY: 704 },
  // Night 4: past the hedgehog house along the reeds of the Kalterer See, through a farm orchard,
  // along the village edge until the road.
  { id: 'kaltern_lake', at: 129 * T, gap: 72 * T, entryY: 543, exitY: 543 },
  { id: 'farm_orchard', at: 129 * T, gap: 56 * T, entryY: 543, exitY: 543 },
  { id: 'village_edge', at: 129 * T, gap: 64 * T, entryY: 543, exitY: 560 },
  // Night 4 then runs straight from the owl's clearing to the badger's glade and the chestnuts,
  // where Toni waits. Night 5: from the root hollow up a sunken path under larches, over a high
  // Alm and down a slope of storm-felled spruce, across the cow pasture, up the vineyard terraces
  // past the wine tavern, along the Tappeinerweg high above Meran and up the chestnut path to the
  // wild winter corner.
  { id: 'larch_hollow', at: 175 * T, gap: 48 * T, entryY: 524, exitY: 529 },
  { id: 'alm_meadow', at: 175 * T, gap: 72 * T, entryY: 529, exitY: 529 },
  { id: 'windthrow', at: 175 * T, gap: 48 * T, entryY: 529, exitY: 524 },
  { id: 'cow_pasture', at: 175 * T, gap: 56 * T, entryY: 524, exitY: 524 },
  { id: 'vineyard_terrace', at: 175 * T, gap: 64 * T, entryY: 524, exitY: 524 },
  { id: 'tappeiner_path', at: 175 * T, gap: 72 * T, entryY: 524, exitY: 524 },
  { id: 'saeben_path', at: 175 * T, gap: 64 * T, entryY: 524, exitY: 524 },
  { id: 'chestnut_path', at: 175 * T, gap: 72 * T, entryY: 524, exitY: 524 }
];

export const TOTAL_GAP = STRETCHES.reduce((sum, s) => sum + s.gap, 0);
export const WORLD_TILES_X = LEGACY_TILES_X + TOTAL_GAP / T;
export const WORLD_WIDTH = WORLD_TILES_X * T;

export interface PlacedStretch extends StretchDef {
  /** First new-world x of the stretch. */
  left: number;
  /** First new-world x after the stretch. */
  right: number;
  /** First and last+1 tile column of the stretch in the new world. */
  tx0: number;
  tx1: number;
}

export const PLACED_STRETCHES: readonly PlacedStretch[] = (() => {
  let shift = 0;
  return STRETCHES.map(s => {
    const left = s.at + shift;
    shift += s.gap;
    return { ...s, left, right: left + s.gap, tx0: left / T, tx1: (left + s.gap) / T };
  });
})();

/** Legacy x → world x. A point exactly on a seam belongs to the east side. */
export function wx(x: number): number {
  let out = x;
  for (const s of STRETCHES) if (x >= s.at) out += s.gap;
  return out;
}

/** Legacy x of a right edge → world x. An edge exactly on a seam stays on the west side. */
export function wxEnd(x: number): number {
  let out = x;
  for (const s of STRETCHES) if (x > s.at) out += s.gap;
  return out;
}

/** Legacy tile column → world tile column. */
export function wtx(tx: number): number {
  return wx(tx * T) / T;
}

export function wp<P extends { x: number }>(p: P): P {
  return { ...p, x: wx(p.x) };
}

/**
 * Legacy rectangle → world rectangle. Small objects that happen to straddle a seam move
 * as a whole with their centre; large areas (zones, territories) stretch across it.
 */
export function wr<R extends { x: number; width: number }>(r: R, stretchLimit = 160): R {
  const right = r.x + r.width;
  const spans = STRETCHES.some(s => r.x < s.at && right > s.at);
  if (spans && r.width <= stretchLimit) {
    const shift = wx(r.x + r.width / 2) - (r.x + r.width / 2);
    return { ...r, x: r.x + shift };
  }
  const x = wx(r.x);
  return { ...r, x, width: wxEnd(right) - x };
}

/** World x → legacy x. Inside a stretch the result is that stretch's seam. */
export function ux(x: number): number {
  let out = x;
  for (const s of PLACED_STRETCHES) {
    if (x >= s.right) out -= s.gap;
    else if (x >= s.left) return s.at;
  }
  return out;
}

export function stretchAt(x: number): PlacedStretch | undefined {
  return PLACED_STRETCHES.find(s => x >= s.left && x < s.right);
}

export function stretchById(id: StretchId): PlacedStretch {
  return PLACED_STRETCHES.find(s => s.id === id)!;
}

/** Earlier layouts, west to east: [stretch, legacy seam, width]. Layout 1 is the compact strip. */
const LAYOUT_HISTORY: Record<number, readonly (readonly [StretchId, number, number])[]> = {
  2: [['field_margin', 46 * T, 80 * T], ['apple_rows', 82 * T, 80 * T], ['village_edge', 129 * T, 64 * T],
    ['larch_hollow', 154 * T, 48 * T], ['chestnut_path', 175 * T, 72 * T]],
  3: [['field_margin', 46 * T, 80 * T], ['wet_meadow', 46 * T, 56 * T], ['dry_slope', 82 * T, 48 * T],
    ['apple_rows', 82 * T, 80 * T], ['gravel_bed', 82 * T, 48 * T], ['village_edge', 129 * T, 64 * T],
    ['larch_hollow', 154 * T, 48 * T], ['windthrow', 154 * T, 48 * T], ['cow_pasture', 175 * T, 56 * T],
    ['chestnut_path', 175 * T, 72 * T]],
  4: [['field_margin', 46 * T, 80 * T], ['wet_meadow', 46 * T, 56 * T], ['vegetable_field', 46 * T, 56 * T],
    ['dry_slope', 82 * T, 48 * T], ['apple_rows', 82 * T, 80 * T], ['gravel_bed', 82 * T, 48 * T],
    ['farm_orchard', 129 * T, 56 * T], ['village_edge', 129 * T, 64 * T], ['larch_hollow', 154 * T, 48 * T],
    ['windthrow', 154 * T, 48 * T], ['cow_pasture', 175 * T, 56 * T], ['vineyard_terrace', 175 * T, 64 * T],
    ['chestnut_path', 175 * T, 72 * T]],
  5: [['field_margin', 46 * T, 80 * T], ['wet_meadow', 46 * T, 56 * T], ['vegetable_field', 46 * T, 56 * T],
    ['dry_slope', 82 * T, 48 * T], ['waal_path', 82 * T, 72 * T], ['apple_rows', 82 * T, 80 * T],
    ['gravel_bed', 82 * T, 48 * T], ['farm_orchard', 129 * T, 56 * T], ['village_edge', 129 * T, 64 * T],
    ['larch_hollow', 154 * T, 48 * T], ['windthrow', 154 * T, 48 * T], ['cow_pasture', 175 * T, 56 * T],
    ['vineyard_terrace', 175 * T, 64 * T], ['chestnut_path', 175 * T, 72 * T]],
  6: [['field_margin', 46 * T, 80 * T], ['wet_meadow', 46 * T, 56 * T], ['vegetable_field', 46 * T, 56 * T],
    ['dry_slope', 82 * T, 48 * T], ['waal_path', 82 * T, 72 * T], ['apple_rows', 82 * T, 80 * T],
    ['gravel_bed', 82 * T, 48 * T], ['farm_orchard', 129 * T, 56 * T], ['village_edge', 129 * T, 64 * T],
    ['larch_hollow', 154 * T, 48 * T], ['windthrow', 154 * T, 48 * T], ['cow_pasture', 175 * T, 56 * T],
    ['vineyard_terrace', 175 * T, 64 * T], ['tappeiner_path', 175 * T, 72 * T], ['chestnut_path', 175 * T, 72 * T]],
  7: [['field_margin', 46 * T, 80 * T], ['wet_meadow', 46 * T, 56 * T], ['vegetable_field', 46 * T, 56 * T],
    ['dry_slope', 82 * T, 48 * T], ['waal_path', 82 * T, 72 * T], ['apple_rows', 82 * T, 80 * T],
    ['gravel_bed', 82 * T, 48 * T], ['kaltern_lake', 129 * T, 72 * T], ['farm_orchard', 129 * T, 56 * T],
    ['village_edge', 129 * T, 64 * T], ['larch_hollow', 154 * T, 48 * T], ['alm_meadow', 154 * T, 72 * T],
    ['windthrow', 154 * T, 48 * T], ['cow_pasture', 175 * T, 56 * T], ['vineyard_terrace', 175 * T, 64 * T],
    ['tappeiner_path', 175 * T, 72 * T], ['saeben_path', 175 * T, 64 * T], ['chestnut_path', 175 * T, 72 * T]],
  8: [['field_margin', 46 * T, 80 * T], ['linden_meadow', 46 * T, 88 * T], ['wet_meadow', 46 * T, 56 * T],
    ['vegetable_field', 46 * T, 56 * T], ['dry_slope', 82 * T, 48 * T], ['waal_path', 82 * T, 72 * T],
    ['apple_rows', 82 * T, 80 * T], ['gravel_bed', 82 * T, 48 * T], ['kaltern_lake', 129 * T, 72 * T],
    ['farm_orchard', 129 * T, 56 * T], ['village_edge', 129 * T, 64 * T], ['larch_hollow', 154 * T, 48 * T],
    ['alm_meadow', 154 * T, 72 * T], ['windthrow', 154 * T, 48 * T], ['cow_pasture', 175 * T, 56 * T],
    ['vineyard_terrace', 175 * T, 64 * T], ['tappeiner_path', 175 * T, 72 * T], ['saeben_path', 175 * T, 64 * T],
    ['chestnut_path', 175 * T, 72 * T]]
};

/** An x saved under an older layout → world x now. A point in a stretch stays in that stretch. */
export function fromLayout(version: number | undefined, x: number): number {
  if (version === WORLD_LAYOUT_VERSION) return x;
  let shift = 0;
  for (const [id, at, gap] of LAYOUT_HISTORY[version ?? 1] ?? []) {
    const left = at + shift;
    if (x < left) break;
    if (x < left + gap) {
      const now = stretchById(id);
      return now.left + Math.min(x - left, now.gap - 1);
    }
    shift += gap;
  }
  return wx(x - shift);
}

/** Remaps a list of legacy [x, y, ...rest] tuples. */
export function wtuples<T extends readonly [number, number, ...number[]]>(list: readonly T[]): T[] {
  return list.map(t => [wx(t[0]), ...t.slice(1)] as unknown as T);
}

export type RemapMemo = Map<object, unknown>;

/**
 * Clones a value built in legacy coordinates into world coordinates. Rectangles (objects
 * with x and width) go through `wr`, points through `wx`, `tx` through `wtx` and every
 * numeric key ending in X (spawnX, homeX, …) through `wx`. Shared references stay shared.
 */
export function remapLegacy<V>(value: V, memo: RemapMemo = new Map()): V {
  if (!value || typeof value !== 'object') return value;
  const known = memo.get(value as object);
  if (known) return known as V;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    memo.set(value, out);
    for (const item of value) out.push(remapLegacy(item, memo));
    return out as V;
  }
  const src = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  memo.set(value as object, out);
  const isRect = typeof src.x === 'number' && typeof src.width === 'number';
  for (const [key, v] of Object.entries(src)) {
    if (key === 'x' && typeof v === 'number') out.x = isRect ? wr(src as unknown as { x: number; width: number }).x : wx(v);
    else if (key === 'width' && isRect) out.width = wr(src as unknown as { x: number; width: number }).width;
    else if (key === 'tx' && typeof v === 'number') out.tx = wtx(v);
    else if (/X$/.test(key) && typeof v === 'number') out[key] = wx(v);
    else out[key] = remapLegacy(v, memo);
  }
  return out as V;
}
