import { valleySprites } from '../config/valleyFlora';
import type * as Phaser from 'phaser';
import { resolveArtFile } from './artFiles';

export const SCENERY_SPRITES = {
  ...valleySprites,
  hollyhock: 'hollyhock',
  marigold: 'pot-marigold',
  sage: 'garden-sage',
  chives: 'chives',
  sunflower: 'sunflower',
  lavender: 'lavender',
  geranium: 'geranium',
  cornflower: 'cornflower',
  daisy: 'daisy',
  poppy: 'poppy',
  poleBeans: 'pole-beans',
  rainbowChard: 'rainbow-chard',
  kohlrabi: 'kohlrabi',
  strawberry: 'strawberry',
  tomato: 'tomato',
  redCabbage: 'red-cabbage',
  carrots: 'carrots',
  zucchini: 'zucchini',
  beets: 'beets',
  butterhead: 'salad1',
  oakleaf: 'salad2',
  leek: 'leek',
  onion: 'onion',
  pumpkinRipe: 'pumpkin-ripe',
  pumpkinGreen: 'pumpkin-green',
  pumpkinPair: 'pumpkin-pair',
  pumpkinBlossom: 'pumpkin-blossom',
  doghouse: 'doghouse',
  robotMower: 'robot-mower',
  brambleBush: 'bramble-bush',
  appleTree: 'apple-tree',
  appleTreeGrand: 'apple-tree-grand',
  pearTree: 'pear-tree',
  plumTree: 'plum-tree',
  quinceTree: 'quince-tree',
  cherryTreeOld: 'cherry-tree-old',
  larchTree: 'larch-tree',
  spruceTree: 'spruce-tree',
  scotsPine: 'scots-pine',
  beechTree: 'beech-tree',
  birchTree: 'birch-tree',
  valleyOak: 'valley-oak',
  willowTree: 'willow-tree',
  alderTree: 'alder-tree',
  poplarTree: 'poplar-tree',
  ashTree: 'ash-tree',
  silverPoplar: 'silver-poplar',
  birdCherry: 'bird-cherry',
  chestnutGold: 'chestnut-gold',
  chestnutAmber: 'chestnut-amber',
  hedgerow: 'hedgerow',
  woodenFence: 'wooden-fence',
  concreteWall: 'concrete-wall',
  brickWall: 'brick-wall',
  stoneWall: 'stone-wall',
  chickenCoop: 'chicken-coop',
  chickenWire: 'chicken-wire',
  chickenWireSide: 'chicken-wire-side',
  // tools/animation/spider.py: an upright orb web, the same torn, a silk-wrapped moth
  spiderWeb: 'spider-web',
  spiderWebTorn: 'spider-web-torn',
  silkParcel: 'silk-parcel',
  // tools/art/make_props.py: micro-event props drawn at world size
  flowerPot: 'flower-pot',
  compostHeap: 'compost-heap',
  dung: 'dung',
  mouseCarcass: 'mouse-carcass',
  fallenBranch: 'fallen-branch',
  balsam: 'balsam',
  balsamBurst: 'balsam-burst',
  cyclistA: 'cyclist-a',
  cyclistB: 'cyclist-b'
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
