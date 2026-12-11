import * as Phaser from 'phaser';
import {
  ATLAS_KEYS,
  BAKED_KEYS,
  FX_KEYS,
  PROP_FRAMES,
  type PropFrameKey
} from '../assets/AssetRegistry';
import type { WorldDefinition, WorldPropDef, WorldRect } from '../config/worldData';
import { renderOrganicTerrainToCanvas } from './OrganicTerrainRenderer';

export interface CoverBushVisual {
  sprite: Phaser.GameObjects.Image;
  zone: WorldRect;
}

export interface CanopyVisual {
  sprite: Phaser.GameObjects.Image;
  canopyZone: WorldRect;
}

export interface BuiltGardenWorld {
  groundImage: Phaser.GameObjects.Image;
  solidGroup: Phaser.Physics.Arcade.StaticGroup;
  coverBushes: CoverBushVisual[];
  overhangingCanopies: CanopyVisual[];
  fireflyEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  solidColliders: WorldRect[];
}

const BAKED_SOUTH_BORDER_KEY = 'baked_garden_south_border';

function isOuterBackgroundBorder(prop: WorldPropDef): boolean {
  return (
    prop.id.startsWith('border_n_') ||
    prop.id.startsWith('border_w_') ||
    prop.id.startsWith('border_e_')
  );
}

function isOuterForegroundBorder(prop: WorldPropDef): boolean {
  return prop.id.startsWith('border_s_');
}

function resolvePropFrame(
  prop: WorldPropDef,
  hedgeTiles: ReadonlySet<string>,
  wallTiles: ReadonlySet<string>
): PropFrameKey | null {
  const variant = prop.variant ?? 0;

  switch (prop.kind) {
    case 'hedge_block': {
      const hasSouthNeighbor =
        prop.tx !== undefined &&
        prop.ty !== undefined &&
        hedgeTiles.has(`${prop.tx},${prop.ty + 1}`);
      if (hasSouthNeighbor) {
        return (
          [PROP_FRAMES.HEDGE_CROWN_0, PROP_FRAMES.HEDGE_CROWN_1, PROP_FRAMES.HEDGE_CROWN_2][
            variant % 3
          ] ?? PROP_FRAMES.HEDGE_CROWN_0
        );
      }
      return (
        [PROP_FRAMES.HEDGE_FRONT_0, PROP_FRAMES.HEDGE_FRONT_1, PROP_FRAMES.HEDGE_FRONT_2][
          variant % 3
        ] ?? PROP_FRAMES.HEDGE_FRONT_0
      );
    }

    case 'stone_wall': {
      const hasNorthNeighbor =
        prop.tx !== undefined &&
        prop.ty !== undefined &&
        wallTiles.has(`${prop.tx},${prop.ty - 1}`);
      if (!hasNorthNeighbor) {
        return PROP_FRAMES.STONE_WALL_2;
      }
      return variant % 2 === 0 ? PROP_FRAMES.STONE_WALL_0 : PROP_FRAMES.STONE_WALL_1;
    }

    case 'garden_tree':
      return variant % 2 === 0 ? PROP_FRAMES.TREE_ELDER : PROP_FRAMES.TREE_APPLE;

    case 'fallen_log_h':
      return PROP_FRAMES.FALLEN_LOG_H;

    case 'fallen_log_v':
      return PROP_FRAMES.FALLEN_LOG_V;

    case 'tree_stump':
      return PROP_FRAMES.TREE_STUMP;

    case 'moss_rock':
      return variant % 2 === 0 ? PROP_FRAMES.MOSS_ROCK_0 : PROP_FRAMES.MOSS_ROCK_1;

    case 'cover_bush':
      return (
        [PROP_FRAMES.COVER_FERN, PROP_FRAMES.COVER_BRAMBLE, PROP_FRAMES.COVER_HAZEL][
          variant % 3
        ] ?? PROP_FRAMES.COVER_FERN
      );

    case 'grass_tuft':
      return variant % 2 === 0 ? PROP_FRAMES.GRASS_TUFT_0 : PROP_FRAMES.GRASS_TUFT_1;

    case 'hedge_arch_marker':
      return variant % 2 === 0 ? PROP_FRAMES.HEDGE_ARCH_0 : PROP_FRAMES.HEDGE_ARCH_1;

    case 'lantern_post':
      return PROP_FRAMES.LANTERN_POST;

    case 'cottage_window':
      return PROP_FRAMES.COTTAGE_WINDOW;

    case 'wildflower_patch':
    case 'leaf_pile_decor':
      return null;
  }
}

/**
 * Merges adjacent collinear collider rectangles horizontally, then vertically,
 * drastically reducing static Arcade Physics bodies and AI raycast checks.
 */
function mergeSolidColliders(rawRects: readonly WorldRect[]): WorldRect[] {
  const sortedX = [...rawRects].sort((a, b) => a.y - b.y || a.x - b.x);
  const horizMerged: WorldRect[] = [];

  for (const r of sortedX) {
    const prev = horizMerged[horizMerged.length - 1];
    if (
      prev &&
      Math.abs(prev.y - r.y) < 0.5 &&
      Math.abs(prev.height - r.height) < 0.5 &&
      r.x <= prev.x + prev.width + 5
    ) {
      const rightEdge = Math.max(prev.x + prev.width, r.x + r.width);
      prev.width = rightEdge - prev.x;
    } else {
      horizMerged.push({ ...r });
    }
  }

  const sortedY = horizMerged.sort((a, b) => a.x - b.x || a.y - b.y);
  const finalMerged: WorldRect[] = [];

  for (const r of sortedY) {
    const prev = finalMerged[finalMerged.length - 1];
    if (
      prev &&
      Math.abs(prev.x - r.x) < 0.5 &&
      Math.abs(prev.width - r.width) < 0.5 &&
      r.y <= prev.y + prev.height + 7
    ) {
      const bottomEdge = Math.max(prev.y + prev.height, r.y + r.height);
      prev.height = bottomEdge - prev.y;
    } else {
      finalMerged.push({ ...r });
    }
  }

  return finalMerged;
}

function stampAtlasFrameOntoCanvas(
  ctx: CanvasRenderingContext2D,
  atlasTex: Phaser.Textures.Texture,
  frameKey: PropFrameKey,
  worldX: number,
  worldY: number,
  originX: number,
  originY: number,
  canvasOffsetY = 0
): void {
  const frame = atlasTex.get(frameKey);
  const source = atlasTex.getSourceImage() as HTMLCanvasElement | HTMLImageElement;
  if (!frame || !source) return;

  const dx = Math.round(worldX - frame.width * originX);
  const dy = Math.round(worldY - frame.height * originY - canvasOffsetY);
  ctx.drawImage(
    source,
    frame.cutX,
    frame.cutY,
    frame.cutWidth,
    frame.cutHeight,
    dx,
    dy,
    frame.width,
    frame.height
  );
}

/**
 * Builds the organic garden world efficiently:
 * - Bakes seamless organic terrain, micro-flora, cast shadows, AND outer N/W/E perimeter hedges
 *   onto 1 single ground GPU texture (eliminating hundreds of redundant perimeter sprites!)
 * - Bakes outer southern perimeter hedge onto 1 foreground strip texture
 * - Merges contiguous Arcade Physics colliders into compact bounding hulls
 * - Instantiates all interactive/interior 3/4 depth-sorted props from the single `atlas_props` atlas
 */
export function buildGardenWorld(scene: Phaser.Scene, world: WorldDefinition): BuiltGardenWorld {
  const worldWidth = world.tilesX * world.tileSize;
  const worldHeight = world.tilesY * world.tileSize;

  const hedgeTiles = new Set<string>();
  const wallTiles = new Set<string>();
  for (const prop of world.props) {
    if (prop.tx === undefined || prop.ty === undefined) continue;
    if (prop.kind === 'hedge_block') hedgeTiles.add(`${prop.tx},${prop.ty}`);
    else if (prop.kind === 'stone_wall') wallTiles.add(`${prop.tx},${prop.ty}`);
  }

  const propAtlas = scene.textures.get(ATLAS_KEYS.PROPS);

  // 1. Bake static ground + outer N/W/E perimeter hedges into 1 GPU CanvasTexture
  if (!scene.textures.exists(BAKED_KEYS.GROUND)) {
    const baked = scene.textures.createCanvas(BAKED_KEYS.GROUND, worldWidth, worldHeight);
    if (baked) {
      const ctx = baked.context;
      ctx.imageSmoothingEnabled = false;
      renderOrganicTerrainToCanvas(ctx, world);

      const bgBorderProps = world.props
        .filter((p) => isOuterBackgroundBorder(p))
        .sort((a, b) => a.y - b.y);
      for (const prop of bgBorderProps) {
        const frameKey = resolvePropFrame(prop, hedgeTiles, wallTiles);
        if (frameKey) {
          stampAtlasFrameOntoCanvas(ctx, propAtlas, frameKey, prop.x, prop.y, 0.5, 0.94);
        }
      }

      baked.refresh();
    }
  }

  const groundImage = scene.add.image(0, 0, BAKED_KEYS.GROUND).setOrigin(0, 0).setDepth(0);

  // 2. Bake outer southern perimeter hedge onto 1 foreground strip (always in front of playable area)
  const southBandHeight = world.tileSize * 3 + 24;
  const southBandTop = worldHeight - southBandHeight;
  if (!scene.textures.exists(BAKED_SOUTH_BORDER_KEY)) {
    const fgTex = scene.textures.createCanvas(
      BAKED_SOUTH_BORDER_KEY,
      worldWidth,
      southBandHeight
    );
    if (fgTex) {
      const ctx = fgTex.context;
      ctx.imageSmoothingEnabled = false;
      const fgBorderProps = world.props
        .filter((p) => isOuterForegroundBorder(p))
        .sort((a, b) => a.y - b.y);
      for (const prop of fgBorderProps) {
        const frameKey = resolvePropFrame(prop, hedgeTiles, wallTiles);
        if (frameKey) {
          stampAtlasFrameOntoCanvas(
            ctx,
            propAtlas,
            frameKey,
            prop.x,
            prop.y,
            0.5,
            0.94,
            southBandTop
          );
        }
      }
      fgTex.refresh();
    }
  }
  scene.add
    .image(0, southBandTop, BAKED_SOUTH_BORDER_KEY)
    .setOrigin(0, 0)
    .setDepth(worldHeight + 10);

  // 3. Merge contiguous static colliders into compact Arcade Physics bodies
  const rawColliders: WorldRect[] = [...world.solidColliders];
  const deadwoodShelter = world.shelters.find((s) => s.id === 'shelter_deadwood_pile');
  if (deadwoodShelter) {
    rawColliders.push({
      x: deadwoodShelter.x - 30,
      y: deadwoodShelter.y - 36,
      width: 60,
      height: 22
    });
  }

  const solidColliders = mergeSolidColliders(rawColliders);
  const solidGroup = scene.physics.add.staticGroup();
  for (const rect of solidColliders) {
    const zone = scene.add.rectangle(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2,
      rect.width,
      rect.height
    );
    zone.setVisible(false);
    scene.physics.add.existing(zone, true);
    solidGroup.add(zone);
  }

  // 4. Instantiate interior & interactive 3/4 depth-sorted props from the single prop atlas
  const coverBushes: CoverBushVisual[] = [];
  const overhangingCanopies: CanopyVisual[] = [];

  for (const prop of world.props) {
    if (isOuterBackgroundBorder(prop) || isOuterForegroundBorder(prop)) continue;

    const frameKey = resolvePropFrame(prop, hedgeTiles, wallTiles);
    if (!frameKey) continue;

    const sprite = scene.add.image(prop.x, prop.y, ATLAS_KEYS.PROPS, frameKey);

    if (prop.kind === 'garden_tree') {
      sprite.setOrigin(0.5, 0.94);
      sprite.setDepth(prop.y);
      overhangingCanopies.push({
        sprite,
        canopyZone: {
          x: prop.x - 40,
          y: prop.y - 88,
          width: 80,
          height: 68
        }
      });
    } else if (prop.kind === 'cottage_window') {
      sprite.setOrigin(0.5, 0.96);
      sprite.setDepth(prop.y + 4);
    } else if (prop.kind === 'lantern_post') {
      sprite.setOrigin(0.5, 0.93);
      sprite.setDepth(prop.y);
    } else if (prop.isCover && prop.collider) {
      sprite.setOrigin(0.5, 0.88);
      sprite.setDepth(prop.y + 4);
      coverBushes.push({ sprite, zone: prop.collider });
    } else if (prop.kind === 'grass_tuft') {
      sprite.setOrigin(0.5, 0.88);
      sprite.setDepth(prop.y);
    } else {
      sprite.setOrigin(0.5, 0.94);
      sprite.setDepth(prop.y);
    }
  }

  // 5. Gentle ambient nocturnal fireflies across the garden
  const fireflyEmitter = scene.add.particles(0, 0, FX_KEYS.PARTICLE_SOFT, {
    x: { min: 96, max: worldWidth - 96 },
    y: { min: 96, max: worldHeight - 96 },
    lifespan: { min: 3200, max: 5600 },
    speedX: { min: -7, max: 7 },
    speedY: { min: -9, max: 4 },
    scale: { start: 0.35, end: 0.1 },
    alpha: {
      onEmit: () => 0,
      onUpdate: (_particle, _key, t) => Math.sin(t * Math.PI) * 0.72
    },
    tint: [0xe8f593, 0xffe48f, 0xc3eb9b],
    frequency: 360,
    quantity: 1,
    maxParticles: 22
  });
  fireflyEmitter.setDepth(2150);

  return {
    groundImage,
    solidGroup,
    coverBushes,
    overhangingCanopies,
    fireflyEmitter,
    solidColliders
  };
}
