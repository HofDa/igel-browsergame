import type * as Phaser from 'phaser';

export const SCENERY_SPRITES = {
  yarrow: 'yarrow',
  knapweed: 'knapweed',
  vernatsch: 'vernatsch',
  cattails: 'cattails',
  ragwort: 'ragwort',
  keschtn: 'keschtn',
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
  chestnutAncient: 'chestnut-ancient',
  chestnutTall: 'chestnut-tall',
  chestnutRusset: 'chestnut-russet',
  chestnutTwin: 'chestnut-twin',
  chestnutGreen: 'chestnut-green',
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
  cyclistB: 'cyclist-b',
  // tools/art/make_landmarks.py: landmarks along the journey stretches
  stoneHeap: 'stone-heap',
  hayStack: 'hay-stack',
  appleBins: 'apple-bins',
  hayBarn: 'hay-barn',
  waysideShrine: 'wayside-shrine',
  waterTrough: 'water-trough',
  antMound: 'ant-mound',
  waysideCross: 'wayside-cross',
  moorPool: 'moor-pool',
  driftwood: 'driftwood',
  stoneCairn: 'stone-cairn',
  rockOutcrop: 'rock-outcrop',
  pricklyPear: 'prickly-pear',
  juniper: 'juniper',
  rootPlate: 'root-plate',
  foxglove: 'foxglove',
  sleepingCow: 'sleeping-cow',
  standingCow: 'standing-cow',
  hedgehogSkin: 'hedgehog-skin',
  marmotBurrow: 'marmot-burrow',
  larchFence: 'larch-fence',
  // Garden hedges and the wall running north, tiles of 32 px (tools/art/make_borders.py)
  hedgeFront0: 'hedge-front-0',
  hedgeFront1: 'hedge-front-1',
  hedgeFront2: 'hedge-front-2',
  hedgeCrown0: 'hedge-crown-0',
  hedgeCrown1: 'hedge-crown-1',
  hedgeCrown2: 'hedge-crown-2',
  wallSpine0: 'wall-spine-0',
  wallSpine1: 'wall-spine-1',
  wallSpine2: 'wall-spine-2',
  // Gardens along the journey (tools/art/make_landmarks.py)
  cabbageRow: 'cabbage-row',
  leekRow: 'leek-row',
  pumpkinPatch: 'pumpkin-patch',
  scarecrow: 'scarecrow',
  rainBarrel: 'rain-barrel',
  // Vines, red and white (tools/art/make_vineyard.py)
  pergolaRow: 'pergola-row',
  pergolaWeissburgunder: 'pergola-weissburgunder',
  vineRowLagrein: 'vine-row-lagrein',
  vineRowKerner: 'vine-row-kerner',
  vineRowTraminer: 'vine-row-traminer',
  grapeTubWhite: 'grape-tub-white',
  torgglHut: 'torggl-hut',
  grapeTub: 'grape-tub',
  beehives: 'beehives',
  orchardLadder: 'orchard-ladder',
  wheelbarrow: 'wheelbarrow',
  // The village edge (tools/art/make_landmarks.py)
  villageChapel: 'village-chapel',
  woodpile: 'woodpile',
  breadOven: 'bread-oven',
  milkBench: 'milk-bench',
  signpost: 'signpost',
  tractor: 'tractor',
  laundryLine: 'laundry-line',
  // Wild hedges along the open country (tools/art/make_landmarks.py)
  wildHedgeA: 'wild-hedge-a',
  wildHedgeB: 'wild-hedge-b',
  wildHedgeC: 'wild-hedge-c',
  wildHedgeD: 'wild-hedge-d',
  spindleBush: 'spindle-bush',
  dogRose: 'dog-rose',
  elderBush: 'elder-bush',
  hazelBush: 'hazel-bush',
  hazelYoung: 'hazel-young',
  // Traditional Tyrolean fences (tools/art/make_landmarks.py)
  ringFence: 'ring-fence',
  speltenFence: 'spelten-fence',
  crossFence: 'cross-fence',
  picketFence: 'picket-fence',
  // The Waalweg: water wheel and bell, wooden flume, the Waaler's hut and a sluice gate
  waalschelle: 'waalschelle',
  waalFlume: 'waal-flume',
  waalerHut: 'waaler-hut',
  waalSluice: 'waal-sluice',
  // The Tappeinerweg above Meran: southern plants, the Pulverturm, bench, lamp and parapet
  hempPalm: 'hemp-palm',
  cypress: 'cypress',
  oliveTree: 'olive-tree',
  agave: 'agave',
  pomegranate: 'pomegranate',
  powderTower: 'powder-tower',
  promenadeBench: 'promenade-bench',
  promenadeLamp: 'promenade-lamp',
  promenadeWall: 'promenade-wall',
  cliffFace: 'cliff-face',
  // Across South Tyrol: the Kalterer See, a high Alm
  boathouse: 'boathouse',
  rowingBoat: 'rowing-boat',
  sleepingSwan: 'sleeping-swan',
  almHut: 'alm-hut',
  stonePine: 'stone-pine',
  // The Lindenwiese (tools/art/make_linden.py)
  giantLinden: 'giant-linden',
  // South Tyrol today: the new house, the bus stop, the e-bike charger, the recycling bins,
  // the apple rows under hail nets and the new wine cellar
  modernHouse: 'modern-house',
  busStop: 'bus-stop',
  ebikeCharger: 'ebike-charger',
  recyclingBins: 'recycling-bins',
  hailNetRow: 'hail-net-row',
  modernWinery: 'modern-winery',
  avsMarker: 'avs-marker',
  dogWarningSign: 'dog-warning-sign',
  // Editor mini-game props (tools/art/make_game_props.py)
  acorn: 'acorn',
  hazelnut: 'hazelnut',
  feather: 'feather',
  snailShell: 'snail-shell',
  rosehip: 'rosehip',
  marble: 'marble',
  riddleStone: 'riddle-stone',
  noticeBoard: 'notice-board',
  // Autumn woodland and garden props (tools/art/make_autumn_props.py)
  leafPile: 'leaf-pile',
  hollowLog: 'hollow-log',
  insectHotel: 'insect-hotel',
  brushPile: 'brush-pile',
  mossyStump: 'mossy-stump',
  flyAgaric: 'fly-agaric',
  porcini: 'porcini',
  honeyFungus: 'honey-fungus',
  brackenLarge: 'bracken-large',
  brackenSmall: 'bracken-small',
  autumnCrocus: 'autumn-crocus',
  molehill: 'molehill',
  molehillRow: 'molehill-row',
  windfall: 'windfall',
  nettles: 'nettles',
  steppingStones: 'stepping-stones',
  lilyPads: 'lily-pads',
  plankBridge: 'plank-bridge',
  birdBath: 'bird-bath',
  chestnutRoaster: 'chestnut-roaster',
  wineBarrel: 'wine-barrel',
  barrelStack: 'barrel-stack',
  leafRake: 'leaf-rake',
  wateringCan: 'watering-can',
  birdhouse: 'birdhouse',
  lantern: 'lantern',
  crate: 'crate',
  plankRamp: 'plank-ramp',
  chestnut: 'chestnut',
  walnut: 'walnut',
  beechnuts: 'beechnuts',
  mushroomSmall: 'mushroom-small',
  beetleShell: 'beetle-shell',
  // Year-2 South Tyrol Beutezug landmarks, vehicles & props (tools/art/make_beutezug_landmarks.py)
  bozenMuseum: 'bozen-museum',
  waltherPark: 'walther-park',
  zeltfest: 'zeltfest',
  glurnsTor: 'glurns-tor',
  biathlonStand: 'biathlon-stand',
  secedaTurnstile: 'seceda-turnstile',
  secedaRidge: 'seceda-ridge',
  ringLight: 'ring-light',
  pfauBag: 'pfau-bag',
  blitzBus: 'blitz-bus',
  geisler: 'geisler',
  geislerGlow: 'geisler-glow',
  ranuiKirchlein: 'ranui-kirchlein',
  selfieStick: 'selfie-stick',
  tourFlag: 'tour-flag',
  seekofel: 'seekofel',
  fanesTor: 'fanes-tor',
  holzboot6: 'holzboot-6',
  holzboot6Innen: 'holzboot-6-innen',
  holzboot2: 'holzboot-2',
  holzboot3: 'holzboot-3',
  holzboot4: 'holzboot-4',
  holzboot5: 'holzboot-5',
  holzboot4Innen: 'holzboot-4-innen',
  ruder: 'ruder',
  schwan: 'schwan',
  verleihTafel: 'verleih-tafel',
  hoheReisch: 'hohe-reisch',
  mandlBreit: 'mandl-breit',
  mandlLang: 'mandl-lang',
  mandlArme: 'mandl-arme',
  mandlPaar: 'mandl-paar',
  mandlKlein: 'mandl-klein',
  mandlIgel: 'mandl-igel',
  mandlMarder: 'mandl-marder',
  mandlStein: 'mandl-stein',
  vinschgerBahn: 'vinschger-bahn',
  ersatzbus: 'ersatzbus',
  piaggioApe: 'piaggio-ape',
  piaggioApeRoad: 'piaggio-ape-road',
  piaggioApeRoad2: 'piaggio-ape-road-2',
  krampusMask: 'krampus-mask',
  wattenBarrel: 'watten-barrel',
  palabirne: 'palabirne',
  waalDam: 'waal-dam',
  ortsschild: 'ortsschild',
  ortsschildBozen: 'ortsschild-bozen',
  marendeBoard: 'marende-board',
  dreiZinnen: 'drei-zinnen',
  klosterSaeben: 'kloster-saeben',
  villaSonnenschein: 'villa-sonnenschein',
  reschenseeTurm: 'reschensee-turm',
  munichSuv: 'munich-suv',
  alpineEbike: 'alpine-ebike',
  vespaScooter: 'vespa-scooter',
  vintageOldtimer: 'vintage-oldtimer',
  vintageOldtimerRoad: 'vintage-oldtimer-road',
  vintageOldtimerRoad2: 'vintage-oldtimer-road-2',
  cyberMower: 'cyber-mower',
  immoVault: 'immo-vault',
  immoDrone: 'immo-drone',
  photoSpot: 'photo-spot',
  guardLantern: 'guard-lantern',
  grasshopper: 'grasshopper',
  vernatschGrape: 'vernatsch-grape',
  weissburgunderGrape: 'weissburgunder-grape',
  glitzerGem: 'glitzer-gem',
  hikerPack: 'hiker-pack',
  villaMoos: 'villa-moos',
  villaLounge: 'villa-lounge',
  villaBar: 'villa-bar',
  villaLeuchter: 'villa-leuchter',
  villaReschen: 'villa-reschen',
  cableBox: 'cable-box',
  lootBundle: 'loot-bundle',
  hedgehogGap: 'hedgehog-gap',
  stoneyGate: 'stoney-gate',
  dryStoneWall: 'dry-stone-wall',
  larchPostV: 'larch-post-v',
  rosiLifeguard: 'rosi-lifeguard'
} as const;

export type ScenerySprite = (typeof SCENERY_SPRITES)[keyof typeof SCENERY_SPRITES];

const sheet = (key: string) => ({ key, files: { png: `props/${key}.png`, json: `props/${key}.json` } });
/** Everything in the first garden, and whatever may turn up anywhere (Year-1 Classic). */
export const NEAR_SCENERY = sheet('scenery-near');
/** Everything beyond the first garden in Year-1 Classic (see tools/art/pack-sheets.mjs). */
export const FAR_SCENERY = sheet('scenery-far');
/** Single compact atlas holding all 127 sprites used by Year-2 South Tyrol Beutezug! */
export const BEUTEZUG_SCENERY = sheet('scenery-beutezug');

/** Cuts loaded scenery sheets up so every picture is a texture of its own with the name from SCENERY_SPRITES. */
export function nameScenery({ textures }: Phaser.Scene): void {
  for (const { key } of [NEAR_SCENERY, FAR_SCENERY, BEUTEZUG_SCENERY]) {
    if (!textures.exists(key)) continue;
    const whole = textures.get(key);
    for (const name of whole.getFrameNames()) {
      if (textures.exists(name)) continue;
      const { cutX, cutY, cutWidth, cutHeight } = whole.get(name);
      const picture = textures.create(name, [] as never, cutWidth, cutHeight);
      if (!picture) continue;
      // The same source object, so a sheet that arrives later shows up in all of its pictures at once.
      picture.source = whole.source;
      picture.add('__BASE', 0, cutX, cutY, cutWidth, cutHeight);
    }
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
