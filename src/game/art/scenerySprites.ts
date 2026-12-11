import type * as Phaser from 'phaser';
import { resolveArtFile } from './artFiles';

export const SCENERY_SPRITES = {
  brambleBush: 'bramble-bush',
  appleTree: 'apple-tree',
  hedgerow: 'hedgerow',
  woodenFence: 'wooden-fence',
  concreteWall: 'concrete-wall',
  brickWall: 'brick-wall',
  stoneWall: 'stone-wall'
} as const;

export type ScenerySprite = (typeof SCENERY_SPRITES)[keyof typeof SCENERY_SPRITES];

export function queueScenerySprites(scene: Phaser.Scene): void {
  for (const key of Object.values(SCENERY_SPRITES)) {
    const url = resolveArtFile(`props/scenery-v9/${key}.png`);
    if (url && !scene.textures.exists(key)) scene.load.image(key, url);
  }
}

/** Repeats front-facing segments with their visible edges aligned to the world span. */
export function drawSceneryRun(
  scene: Phaser.Scene,
  key: ScenerySprite,
  left: number,
  right: number,
  groundY: number,
  visibleHeight: number
): Phaser.GameObjects.Image[] {
  if (!scene.textures.exists(key) || right <= left) return [];
  const frame = scene.textures.getFrame(key);

  // Every scenery PNG has one transparent pixel of padding around the artwork.
  const width = frame.width - 2;
  const height = frame.height - 2;
  const count = Math.max(1, Math.round((right - left) / (width * visibleHeight / height)));
  // The concrete sprite has rounded ends. Overlap its internal seams to keep the wall continuous.
  const join = key === SCENERY_SPRITES.concreteWall ? 1 : 0;
  const images: Phaser.GameObjects.Image[] = [];
  let start = left;
  for (let i = 1; i <= count; i++) {
    const end = Math.round(left + (right - left) * i / count);
    const visibleLeft = i > 1 ? start - join : start;
    const visibleRight = i < count ? end + join : end;
    images.push(scene.add.image((visibleLeft + visibleRight) / 2, groundY, key)
      .setOrigin(0.5, (frame.height - 1) / frame.height)
      .setScale((visibleRight - visibleLeft) / width, visibleHeight / height)
      .setDepth(groundY));
    start = end;
  }
  return images;
}
