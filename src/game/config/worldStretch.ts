import {
  LEGACY_TILES_X, PLACED_STRETCHES, WORLD_TILES_X, remapLegacy as remap, stretchAt, ux, wx, type RemapMemo as Memo
} from './worldLayout';
import { STRETCH_INFO, allStretchContent, stretchGround } from './journeyStretches';
import { trailCoverage } from './gardenTrails';
import type { GroundTileKind, WorldDefinition, WorldPropDef, WorldRect, ZoneRegionDef } from './worldData';
import type { HabitatCover } from '../systems/HabitatCoverSystem';

/** Props move as a whole, so a collider can never drift away from its sprite. */
function remapProp(prop: WorldPropDef, memo: Memo): WorldPropDef {
  const shift = wx(prop.x) - prop.x;
  const out: WorldPropDef = { ...prop, x: prop.x + shift };
  if (prop.tx !== undefined) out.tx = prop.tx + shift / 32;
  if (prop.collider) {
    const collider = { ...prop.collider, x: prop.collider.x + shift };
    memo.set(prop.collider, collider);
    out.collider = collider;
  }
  memo.set(prop, out);
  return out;
}

function coverHabitat(c: WorldRect, id: string): HabitatCover {
  return {
    id, label: 'Dichtes Gebüsch', geometry: c, groundAccessibility: 'open', height: 26,
    visualOcclusion: 0.88, overheadProtection: 0.82, soundDamping: 0.18, scentDamping: 0.4,
    predatorSolid: { x: c.x + 8, y: c.y + 8, width: Math.max(12, c.width - 16), height: Math.max(12, c.height - 16) }
  };
}

function rebuildGround(legacy: GroundTileKind[][], tilesY: number, tileSize: number): GroundTileKind[][] {
  const columns = Array.from({ length: WORLD_TILES_X }, (_, tx) => {
    const s = stretchAt(tx * tileSize);
    if (s) return stretchGround(s, tx);
    const from = Math.min(LEGACY_TILES_X - 1, ux(tx * tileSize) / tileSize);
    return (ty: number) => legacy[ty]![from]!;
  });
  const grid = Array.from({ length: tilesY }, (_, ty) => columns.map(ground => ground(ty)));
  const trails = trailCoverage(WORLD_TILES_X * tileSize, tilesY * tileSize, tileSize);
  for (let y = 0; y < tilesY; y++) {
    for (let x = 0; x < WORLD_TILES_X; x++) {
      const kind = grid[y]![x];
      if (kind !== 'patio' && kind !== 'gravel' && trails[y * WORLD_TILES_X + x]! >= 128) grid[y]![x] = 'path';
    }
  }
  return grid;
}

/** Turns the compact legacy garden strip into the long journey. */
export function stretchWorld(legacy: WorldDefinition): WorldDefinition {
  const memo: Memo = new Map();
  const T = legacy.tileSize;
  const props = legacy.props.map(p => remapProp(p, memo));
  const def = remap({ ...legacy, props: [], groundGrid: [] }, memo) as WorldDefinition;
  def.props = props;
  const legacyCount = props.length;
  def.tilesX = WORLD_TILES_X;
  def.groundGrid = rebuildGround(legacy.groundGrid, legacy.tilesY, T);

  const stretchZones: ZoneRegionDef[] = [];
  for (const content of allStretchContent()) {
    const s = content.stretch;
    // The perimeter hedges continue as field hedges along the open country.
    for (const [prefix, ty0] of [['border_n', 0], ['border_s', legacy.tilesY - 2]] as const) {
      for (let tx = s.tx0; tx < s.tx1; tx++) {
        for (let ty = ty0; ty < ty0 + 2; ty++) {
          def.props.push({
            id: `${prefix}_${s.id}_${tx}_${ty}`, kind: 'hedge_block', x: tx * T + T / 2, y: (ty + 1) * T, tx, ty,
            solid: true, variant: (tx * 7 + ty * 11) % 3,
            collider: { x: tx * T + 2, y: ty * T + 5, width: T - 4, height: T - 7 }
          });
        }
      }
      // One collider per hedge band: thousands of tile rects would slow every collision scan.
      def.solidColliders.push({ x: s.left + 2, y: ty0 * T + 5, width: s.gap - 4, height: 2 * T - 7 });
    }
    def.props.push(...content.props);
    def.foodSpawns.push(...content.foodSpawns);
    def.hiddenFoodSources.push(...content.hiddenFoodSources);
    def.leafZones.push(...content.leafZones);
    def.lightSources.push(...content.lightSources);
    def.inspectableSpots.push(...content.inspectableSpots);
    def.shelters.push(...content.shelters);
    stretchZones.push({ id: STRETCH_INFO[s.id].zone, bounds: { x: s.left, y: 0, width: s.gap, height: legacy.tilesY * T } });
  }

  const added = def.props.slice(legacyCount);
  for (const p of added) {
    if (p.solid && p.collider && !p.id.startsWith('border_')) def.solidColliders.push(p.collider);
    if (p.isCover && p.collider) {
      def.coverZones.push(p.collider);
      def.habitatCovers.push(coverHabitat(p.collider, p.id));
    }
    if (p.kind === 'fallen_log_h' && p.collider) {
      def.habitatCovers.push({
        id: `occluder_${p.id}`, label: 'Totholz', geometry: p.collider, groundAccessibility: 'blocked', height: 22,
        visualOcclusion: 0.96, overheadProtection: 0.3, soundDamping: 0.25, scentDamping: 0.3, groundSolid: p.collider
      });
    }
  }
  // Stretch zones come first: getZoneAtPoint returns the first match.
  def.zones = [...stretchZones, ...def.zones];
  return def;
}

export { PLACED_STRETCHES };
