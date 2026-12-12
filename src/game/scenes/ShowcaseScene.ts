import * as Phaser from 'phaser';
import { resolveAsepriteFiles, resolveArtFile } from '../art/artFiles';
import { ChickenCoop, queueChickenCoop } from '../art/ChickenCoop';
import { Fireflies } from '../art/Fireflies';
import { GardenBat, queueGardenBat } from '../art/GardenBat';
import { BIRD_ANCHOR, BIRD_FRAME, GARDEN_BIRDS, GardenBird, queueGardenBirds, type GardenBirdName } from '../art/GardenBird';
import { SCENERY_SPRITES, type ScenerySprite } from '../art/scenerySprites';
import { setSpriteWorldScale } from '../art/spriteFrameHelper';
import type { Direction8 } from '../config/gameConfig';
import { configureLogicalCamera, fixedScreenOffset, snapToScreenPixel } from '../config/renderResolution';
import { SCENE_KEYS } from './SceneEvents';

/**
 * Asset showcase (`?scene=showcase`): every finished sprite in one live garden. The hedgehog is
 * controlled with the arrow keys or WASD, the camera follows it, predators walk loops at their
 * authored stride speed, and everything is depth-sorted by its ground anchor so the hedgehog
 * can walk behind the shrubs. Space toggles the name labels.
 */

interface SheetDef {
  key: string;
  path: string;
  /** 1× frame size and ground anchor */
  frame: [number, number];
  anchor: [number, number];
  prefix: string;
}

const SHEETS = {
  mower: { key: 'show_mower', path: 'props/robot_mower', frame: [72, 60], anchor: [36, 51], prefix: '' },
  hedgehog: { key: 'show_hedgehog', path: 'characters/hedgehog_juvenile_opt', frame: [48, 48], anchor: [24, 34], prefix: '' },
  dog: { key: 'show_dog', path: 'characters/dog_v9', frame: [112, 88], anchor: [56, 74], prefix: '' },
  cat: { key: 'show_cat', path: 'characters/cat', frame: [112, 88], anchor: [56, 74], prefix: '' },
  marten: { key: 'show_marten', path: 'characters/marten', frame: [112, 88], anchor: [56, 74], prefix: '' },
  fox: { key: 'show_fox', path: 'characters/fox_v9', frame: [128, 96], anchor: [64, 82], prefix: 'fox_' },
  badger: { key: 'show_badger', path: 'characters/badger_v9', frame: [136, 88], anchor: [68, 74], prefix: 'badger_' },
  owl: { key: 'show_owl', path: 'characters/owl_v9', frame: [144, 128], anchor: [72, 112], prefix: 'owl_' },
  frog: { key: 'show_frog', path: 'creatures/garden_frog_v9', frame: [64, 64], anchor: [32, 50], prefix: '' },
  snail: { key: 'show_snail', path: 'creatures/garden_snail_v9', frame: [64, 64], anchor: [32, 50], prefix: '' },
  beetle: { key: 'show_beetle', path: 'creatures/ground_beetle_v9', frame: [64, 64], anchor: [32, 42], prefix: '' },
  worm: { key: 'show_worm', path: 'creatures/earthworm_v9', frame: [64, 64], anchor: [32, 44], prefix: '' },
  woodlouse: { key: 'show_woodlouse', path: 'creatures/woodlouse_v9', frame: [64, 64], anchor: [32, 44], prefix: '' },
  lizard: { key: 'show_lizard', path: 'creatures/lizard', frame: [72, 64], anchor: [36, 42], prefix: '' },
  caterpillar: { key: 'show_caterpillar', path: 'creatures/caterpillar', frame: [72, 64], anchor: [36, 42], prefix: '' },
  earwig: { key: 'show_earwig', path: 'creatures/earwig', frame: [72, 64], anchor: [36, 42], prefix: '' },
  salamander: { key: 'show_salamander', path: 'creatures/salamander', frame: [72, 64], anchor: [36, 42], prefix: '' },
  squirrel: { key: 'show_squirrel', path: 'creatures/squirrel', frame: [144, 112], anchor: [72, 90], prefix: '' },
  dormouse: { key: 'show_dormouse', path: 'creatures/dormouse', frame: [144, 112], anchor: [72, 90], prefix: '' },
  hen: { key: 'show_hen', path: 'characters/hen', frame: [168, 144], anchor: [84, 118], prefix: '' },
  woodMouse: { key: 'show_wood_mouse', path: 'creatures/wood_mouse', frame: [144, 112], anchor: [72, 90], prefix: '' },
  spider: { key: 'show_garden_spider', path: 'creatures/garden_spider', frame: [28, 28], anchor: [14, 14], prefix: '' }
} satisfies Record<string, SheetDef>;

/** What the birds do in each preset of the "all at once" stage. */
const BIRD_CLIPS: Record<string, string> = {
  MOVE: 'hop', SIGNATURE: 'sing', 'HUNT+DIVE': 'fly', 'RUN+TAKEOFF': 'fly', ATTACK: 'peck', 'ALERT+LAND': 'fly', 'LISTEN+SCAN': 'sing'
};

type SheetName = keyof typeof SHEETS;

/** Frames of the leap of cat and marten in which they are off the ground, and their speed there (px per ms). */
const LEAP_AIR_FRAMES: readonly [number, number] = [5, 9];
const LEAP_SPEED = 0.2;

const PLANTS_KEY = 'show_plants';
const WORLD = { width: 1776, height: 720 };
/** The fenced run of the hens. */
const HEN_RUN = { left: 1288, right: 1640, top: 110, bottom: 272 };
const LAWN = 0x4f7a3b;
const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

/** Screen direction of a movement vector (+y is south on screen). */
function directionOf(dx: number, dy: number): Direction8 {
  const angle = Math.atan2(dy, dx);
  return DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8]!;
}

/** Deterministic pseudo-random numbers, so the garden looks the same on every load. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

interface Walker {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  prefix: string;
  clip: string;
  centre: Phaser.Math.Vector2;
  radius: Phaser.Math.Vector2;
  speed: number;
  angle: number;
  /** Moves only while the sprite shows these frames (a frog travels in the air). */
  moveFrames?: readonly [number, number];
  /** Lies down now and then: time until the next nap starts or ends. */
  napMs?: number;
  /** Leaps now and then: time until the next leap. */
  jumpMs?: number;
  /** What it does between two stretches of walking. */
  habits?: readonly string[];
  /** Time until it stops or walks on. */
  habitMs?: number;
  habit?: string;
  nap?: 'lie' | 'sleep' | 'rise' | 'bark';
}

interface StageActor {
  name: SheetName;
  sprite: Phaser.GameObjects.Sprite;
  prefix: string;
  moveClip: string;
  idleClip: string;
}

interface StageActionPreset {
  label: string;
  /** Actors left out play their idle clip. */
  clips: Partial<Record<SheetName, string>>;
}

const STAGE_ACTION_PRESETS: readonly StageActionPreset[] = [
  {
    label: 'MOVE',
    clips: {
      mower: 'drive', hedgehog: 'walk', fox: 'walk', badger: 'walk', dog: 'trot', cat: 'walk', marten: 'walk', owl: 'scan',
      frog: 'hop', snail: 'crawl', beetle: 'walk', woodlouse: 'scuttle', worm: 'crawl',
      lizard: 'dart', caterpillar: 'crawl', earwig: 'scuttle',
      salamander: 'crawl', squirrel: 'hop', dormouse: 'hop', hen: 'walk', woodMouse: 'hop', spider: 'crawl'
    }
  },
  {
    label: 'SIGNATURE',
    clips: {
      mower: 'drive', hedgehog: 'sniff', fox: 'sniff', badger: 'dig', dog: 'bark', cat: 'sit', marten: 'idle', owl: 'return',
      frog: 'croak', snail: 'retract', beetle: 'run', woodlouse: 'curl', worm: 'burrow',
      lizard: 'idle', caterpillar: 'idle', earwig: 'idle',
      salamander: 'idle', squirrel: 'eat', dormouse: 'eat', hen: 'dust', woodMouse: 'eat', spider: 'wrap'
    }
  },
  {
    label: 'HUNT+DIVE',
    clips: {
      mower: 'drive', hedgehog: 'walk', fox: 'approach', badger: 'approach', dog: 'trot', cat: 'stalk', marten: 'walk', owl: 'dive',
      frog: 'hop', snail: 'retract', beetle: 'run', woodlouse: 'curl', worm: 'burrow',
      lizard: 'dart', caterpillar: 'crawl', earwig: 'scuttle',
      salamander: 'crawl', squirrel: 'hop', dormouse: 'hop', hen: 'walk'
    }
  },
  {
    label: 'RUN+TAKEOFF',
    clips: {
      mower: 'drive', hedgehog: 'walk', fox: 'run', badger: 'run', dog: 'trot', cat: 'run', marten: 'run', owl: 'takeoff',
      frog: 'hop', snail: 'crawl', beetle: 'run', woodlouse: 'scuttle', worm: 'crawl',
      lizard: 'dart', caterpillar: 'crawl', earwig: 'scuttle',
      salamander: 'crawl', squirrel: 'hop', dormouse: 'hop', hen: 'walk'
    }
  },
  {
    label: 'ATTACK',
    clips: {
      mower: 'drive', hedgehog: 'sniff', fox: 'attack', badger: 'attack', dog: 'bark', cat: 'jump', marten: 'jump', owl: 'target',
      frog: 'croak', snail: 'retract', beetle: 'run', woodlouse: 'curl', worm: 'burrow',
      lizard: 'dart', caterpillar: 'crawl', earwig: 'scuttle',
      salamander: 'idle', squirrel: 'eat', dormouse: 'eat', hen: 'peck'
    }
  },
  {
    label: 'ALERT+LAND',
    clips: {
      woodMouse: 'idle',
      mower: 'drive', hedgehog: 'idle', fox: 'alert', badger: 'alert', dog: 'bark', cat: 'idle', marten: 'idle', owl: 'land',
      frog: 'croak', snail: 'idle', beetle: 'idle', woodlouse: 'idle', worm: 'idle',
      lizard: 'idle', caterpillar: 'idle', earwig: 'idle',
      salamander: 'idle', squirrel: 'idle', dormouse: 'idle', hen: 'shake'
    }
  },
  {
    label: 'LISTEN+SCAN',
    clips: {
      mower: 'drive', hedgehog: 'sniff', fox: 'listen', badger: 'listen', dog: 'idle', cat: 'sit', marten: 'idle', owl: 'scan',
      frog: 'idle', snail: 'idle', beetle: 'idle', woodlouse: 'idle', worm: 'idle',
      lizard: 'idle', caterpillar: 'idle', earwig: 'idle',
      salamander: 'idle', squirrel: 'idle', dormouse: 'idle', hen: 'idle'
    }
  },
  {
    label: 'REST+HIDE',
    clips: {
      mower: 'idle', hedgehog: 'idle', fox: 'rest', badger: 'rest', dog: 'rest', cat: 'rest', marten: 'rest', owl: 'sleep',
      frog: 'idle', snail: 'retract', beetle: 'idle', woodlouse: 'curl', worm: 'burrow',
      lizard: 'idle', caterpillar: 'idle', earwig: 'idle',
      salamander: 'idle', squirrel: 'idle', dormouse: 'rest', hen: 'rest'
    }
  },
  {
    label: 'IDLE',
    clips: {
      mower: 'idle', hedgehog: 'idle', fox: 'idle', badger: 'idle', dog: 'idle', cat: 'idle', marten: 'idle', owl: 'perch',
      frog: 'idle', snail: 'idle', beetle: 'idle', woodlouse: 'idle', worm: 'idle',
      lizard: 'idle', caterpillar: 'idle', earwig: 'idle',
      salamander: 'idle', squirrel: 'idle', dormouse: 'idle', hen: 'idle'
    }
  }
];

interface Obstacle { x: number; y: number; rx: number; ry: number }

export class ShowcaseScene extends Phaser.Scene {
  private hedgehog!: Phaser.GameObjects.Sprite;
  private hedgehogShadow!: Phaser.GameObjects.Ellipse;
  private facing: Direction8 = 'se';
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private readonly walkers: Walker[] = [];
  private readonly stageActors: StageActor[] = [];
  private readonly stageBirds: Phaser.GameObjects.Sprite[] = [];
  private readonly birds: GardenBird[] = [];
  private readonly bats: GardenBat[] = [];
  private coop?: ChickenCoop;
  private readonly fireflies: Fireflies[] = [];
  private readonly obstacles: Obstacle[] = [];
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private allView = false;
  private stageDirIndex = 2; // starts on 's' -> index 2 in DIRS = ['e','se','s','sw','w','nw','n','ne']
  private stageAutoRotate = true;
  private stageActionIndex = 0;
  private stageTimerMs = 0;
  private hudText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.SHOWCASE);
  }

  public preload(): void {
    for (const sheet of Object.values(SHEETS)) {
      const [png, json] = resolveAsepriteFiles({ png: `${sheet.path}.png`, json: `${sheet.path}.json` });
      if (png && json) this.load.aseprite(sheet.key, png, json);
    }
    queueGardenBirds(this);
    queueGardenBat(this);
    queueChickenCoop(this);
    const [png, json] = resolveAsepriteFiles({ png: 'props/garden_plants.png', json: 'props/garden_plants.json' });
    if (png && json) {
      this.load.atlas(PLANTS_KEY, png, json);
      this.load.json(`${PLANTS_KEY}_meta`, json);
    } else {
      console.error('[ART] props/garden_plants fehlt', resolveArtFile('props/garden_plants.png'));
    }
  }

  public create(): void {
    this.walkers.length = 0;
    this.stageActors.length = 0;
    this.stageBirds.length = 0;
    this.birds.length = 0;
    this.bats.length = 0;
    this.fireflies.length = 0;
    this.coop = undefined;
    this.obstacles.length = 0;
    this.labels.length = 0;
    this.allView =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('view') === 'all';
    this.stageDirIndex = 4; // 'w' side view first so gaits read immediately
    this.stageAutoRotate = true;
    this.stageActionIndex = 0;
    this.stageTimerMs = 0;

    this.cameras.main.setBackgroundColor(LAWN);
    configureLogicalCamera(this.cameras.main);

    if (this.allView) {
      this.cameras.main.setBounds(0, 0, 640, 360);
      this.drawLawn(640, 360);
      this.buildAllAtOnceStage();
    } else {
      this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
      this.drawLawn(WORLD.width, WORLD.height);
      this.placePlants();
      this.placeCoop();
      this.placeCreatures();
      this.placePredators();
      this.placeBirds();
      // Bats hunt moths around the apple tree and over the hedge.
      for (const [x, y, radius] of [[400, 360, 130], [430, 330, 110], [680, 290, 150]] as const) {
        this.bats.push(new GardenBat(this, { x, y }, radius));
      }
      // Moths keep to the flowers, fireflies to the hedge and the bramble.
      for (const [x, y] of [[842, 300], [520, 640], [760, 650]] as const) {
        this.bats.push(new GardenBat(this, { x, y }, 45, 'moth'));
      }
      this.fireflies.push(new Fireflies(this, { x: 575, y: 290, rx: 130, ry: 45 }, 7));
      this.fireflies.push(new Fireflies(this, { x: 640, y: 610, rx: 240, ry: 50 }, 8));
      const mower = this.animal('mower', 750, 355, 'drive_s', 'Mähroboter');
      this.walkers.push({
        sprite: mower, shadow: this.shadow(750, 355, 42), prefix: '', clip: 'drive',
        centre: new Phaser.Math.Vector2(698, 355), radius: new Phaser.Math.Vector2(52, 23),
        speed: 0.024, angle: 0
      });

      this.hedgehogShadow = this.shadow(0, 0, 26);
      this.hedgehog = this.animal('hedgehog', 640, 400, 'idle_se', 'Igel');
      this.cameras.main.startFollow(this.hedgehog, true, 0.15, 0.15);
    }

    const keyboard = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      up: keyboard.addKey(K.UP), down: keyboard.addKey(K.DOWN), left: keyboard.addKey(K.LEFT), right: keyboard.addKey(K.RIGHT),
      w: keyboard.addKey(K.W), a: keyboard.addKey(K.A), s: keyboard.addKey(K.S), d: keyboard.addKey(K.D)
    };
    keyboard.on('keydown-SPACE', () => this.labels.forEach(label => label.setVisible(!label.visible)));
    keyboard.on('keydown-V', () => {
      const url = new URL(window.location.href);
      if (this.allView) url.searchParams.delete('view');
      else url.searchParams.set('view', 'all');
      window.location.href = url.toString();
    });
    if (this.allView) {
      keyboard.on('keydown-T', () => {
        this.stageAutoRotate = !this.stageAutoRotate;
        this.updateHud();
      });
      keyboard.on('keydown-I', () => {
        const idleIdx = STAGE_ACTION_PRESETS.length - 1;
        this.stageActionIndex = this.stageActionIndex === idleIdx ? 0 : idleIdx;
        this.applyStageClips();
        this.updateHud();
      });
      keyboard.on('keydown-C', () => {
        this.stageActionIndex = (this.stageActionIndex + 1) % STAGE_ACTION_PRESETS.length;
        this.applyStageClips();
        this.updateHud();
      });
      keyboard.on('keydown-Q', () => {
        this.stageAutoRotate = false;
        this.stageDirIndex = (this.stageDirIndex + 7) % 8;
        this.applyStageClips();
        this.updateHud();
      });
      keyboard.on('keydown-E', () => {
        this.stageAutoRotate = false;
        this.stageDirIndex = (this.stageDirIndex + 1) % 8;
        this.applyStageClips();
        this.updateHud();
      });
    }

    const hudOffset = fixedScreenOffset(this.cameras.main);
    this.hudText = this.add.text(hudOffset.x + 6, hudOffset.y + 4, '', {
      fontFamily: 'monospace', fontSize: '16px', color: '#f6dfb0', backgroundColor: '#0c1317cc', padding: { x: 4, y: 2 }
    }).setScrollFactor(0).setScale(0.5).setDepth(1e6);
    this.updateHud();
    (window as unknown as { __igelShowcase?: ShowcaseScene }).__igelShowcase = this;
  }

  public override update(_time: number, delta: number): void {
    this.moveHedgehog(delta);
    for (const walker of this.walkers) this.moveWalker(walker, delta);
    for (const bat of this.bats) bat.update(delta);
    this.coop?.update(delta);
    for (const swarm of this.fireflies) swarm.update(delta);
    if (this.birds.length) {
      const threats = [this.hedgehog, ...this.walkers.filter(w => w.napMs !== undefined || w.clip === 'drive').map(w => w.sprite)];
      for (const bird of this.birds) {
        bird.update(delta, threats);
        for (const label of this.labels) {
          if (label.getData('follow') === bird.sprite) label.setPosition(bird.sprite.x, bird.sprite.y + 6);
        }
      }
    }
    if (this.allView && this.stageAutoRotate) {
      this.stageTimerMs += delta;
      if (this.stageTimerMs >= 1800) {
        this.stageTimerMs = 0;
        this.stageDirIndex = (this.stageDirIndex + 1) % 8;
        this.applyStageClips();
        this.updateHud();
      }
    }
  }

  private updateHud(): void {
    if (this.allView) {
      const dir = DIRS[this.stageDirIndex]!.toUpperCase();
      const preset = STAGE_ACTION_PRESETS[this.stageActionIndex]!;
      const rot = this.stageAutoRotate ? 'AUTO' : 'FIX';
      this.hudText.setText(
        `Alle ${Object.keys(SHEETS).length + this.stageBirds.length + 3} [${dir} · ${preset.label} · ${rot}] · C: Aktion · Q/E: Drehen · T: Auto · WASD: Igel · V: Garten`
      );
    } else {
      this.hudText.setText('Asset-Schau · Pfeiltasten/WASD: Igel · V: Alle auf einmal · Leertaste: Namen');
    }
  }

  private buildAllAtOnceStage(): void {
    // Framing shrubs & tufts on the 640x360 lawn
    this.plant('shrub_a', 48, 86, false, false);
    this.plant('shrub_b', 592, 86, true, false);
    this.plant('grass_tuft_a', 178, 178, false, false);
    this.plant('grass_tuft_b', 462, 178, true, false);
    this.plant('grass_tuft_a', 148, 304, false, false);
    this.plant('grass_tuft_b', 512, 308, false, false);

    // Row 1: All 4 predators animated side-by-side
    const row1: Array<[SheetName, number, number, string, string, string, number]> = [
      ['fox', 76, 152, 'walk', 'idle', 'Fuchs', 48],
      ['badger', 192, 152, 'walk', 'idle', 'Dachs', 52],
      ['dog', 306, 152, 'trot', 'idle', 'Hund', 44],
      ['cat', 398, 152, 'walk', 'idle', 'Katze', 34],
      ['marten', 488, 152, 'walk', 'idle', 'Steinmarder', 36],
      ['owl', 584, 154, 'perch', 'perch', 'Uhu', 40]
    ];
    for (const [name, x, y, moveClip, idleClip, title, shadowW] of row1) {
      const sheet = SHEETS[name];
      this.shadow(x, y, shadowW, 0.34);
      const sprite = this.animal(name, x, y, `${sheet.prefix}${moveClip}_w`, title);
      this.stageActors.push({ name, sprite, prefix: sheet.prefix, moveClip, idleClip });
    }

    // Row 2: Controllable hedgehog + all 5 small garden creatures
    this.hedgehogShadow = this.shadow(56, 276, 26);
    this.hedgehog = this.animal('hedgehog', 56, 276, 'walk_w', 'Igel');
    this.label('Igel', 56, 282, this.hedgehog);

    const row2: Array<[SheetName, number, number, string, string, string]> = [
      ['frog', 124, 276, 'hop', 'idle', 'Frosch'],
      ['snail', 190, 276, 'crawl', 'idle', 'Schnecke'],
      ['beetle', 254, 276, 'walk', 'idle', 'Käfer'],
      ['woodlouse', 318, 276, 'scuttle', 'idle', 'Assel'],
      ['worm', 382, 276, 'crawl', 'idle', 'Regenwurm'],
      ['lizard', 448, 276, 'dart', 'idle', 'Mauereidechse'],
      ['caterpillar', 520, 276, 'crawl', 'idle', 'Raupe'],
      ['earwig', 586, 276, 'scuttle', 'idle', 'Ohrwurm']
    ];
    for (const [name, x, y, moveClip, idleClip, title] of row2) {
      const sheet = SHEETS[name];
      this.shadow(x, y, 16, 0.24);
      const sprite = this.animal(name, x, y, `${sheet.prefix}${moveClip}_w`, title);
      this.stageActors.push({ name, sprite, prefix: sheet.prefix, moveClip, idleClip });
    }

    // In between: the climbers, the hen and the salamander, with fireflies behind them
    const row15: Array<[SheetName, number, string, string, string, number]> = [
      ['hen', 100, 'walk', 'idle', 'Huhn', 26], ['squirrel', 245, 'hop', 'idle', 'Eichhörnchen', 18],
      ['dormouse', 340, 'hop', 'idle', 'Siebenschläfer', 18], ['woodMouse', 425, 'hop', 'idle', 'Waldmaus', 12],
      ['salamander', 510, 'crawl', 'idle', 'Feuersalamander', 18]
    ];
    for (const [name, x, moveClip, idleClip, title, shadowW] of row15) {
      this.shadow(x, 218, shadowW, 0.24);
      const sprite = this.animal(name, x, 218, `${moveClip}_w`, title);
      this.stageActors.push({ name, sprite, prefix: '', moveClip, idleClip });
    }
    // A second hen in her dust bath, and the cross spider in her web beside the mower
    this.shadow(168, 218, 30, 0.24);
    this.animal('hen', 168, 218, 'dust_sw', 'Staubbad');
    this.add.image(424, 50, SCENERY_SPRITES.spiderWeb).setDepth(40);
    const spider = this.animal('spider', 424, 50, 'idle_s', 'Kreuzspinne').setDepth(41);
    this.stageActors.push({ name: 'spider', sprite: spider, prefix: '', moveClip: 'crawl', idleClip: 'idle' });
    this.bats.push(new GardenBat(this, { x: 590, y: 235 }, 30, 'moth'));
    this.label('Falter', 590, 240);
    this.fireflies.push(new Fireflies(this, { x: 48, y: 190, rx: 30, ry: 18 }, 5));
    this.label('Glühwürmchen', 48, 214);

    const mower = this.animal('mower', 320, 65, 'drive_w', 'Mähroboter');
    this.shadow(320, 65, 42);
    this.stageActors.push({ name: 'mower', sprite: mower, prefix: '', moveClip: 'drive', idleClip: 'idle' });
    this.bats.push(new GardenBat(this, { x: 470, y: 100 }, 70));

    // Row 3: the garden birds
    (Object.keys(GARDEN_BIRDS) as GardenBirdName[]).forEach((name, i) => {
      const x = 130 + i * 98;
      const bird = GARDEN_BIRDS[name];
      this.shadow(x, 338, 14, 0.24);
      const sprite = this.add.sprite(x, 338, bird.key).setDepth(338);
      sprite.setOrigin(BIRD_ANCHOR[0] / BIRD_FRAME[0], BIRD_ANCHOR[1] / BIRD_FRAME[1]);
      setSpriteWorldScale(sprite);
      sprite.anims.createFromAseprite(bird.key);
      this.label(bird.title, x, 344, sprite);
      this.stageBirds.push(sprite);
    });

    this.applyStageClips();
  }

  private applyStageClips(): void {
    const dir = DIRS[this.stageDirIndex]!;
    const preset = STAGE_ACTION_PRESETS[this.stageActionIndex]!;
    for (const actor of this.stageActors) {
      const clip = preset.clips[actor.name] ?? actor.idleClip;
      this.play(actor.sprite, `${actor.prefix}${clip}_${dir}`);
    }
    for (const bird of this.stageBirds) this.play(bird, `${BIRD_CLIPS[preset.label] ?? 'idle'}_${dir}`);
    this.facing = dir;
  }

  /** Quiet lawn: a few larger, slightly darker and lighter patches, no pixel noise. */
  private drawLawn(width: number, height: number): void {
    const g = this.add.graphics().setDepth(-1e5);
    const rnd = random(7);
    const count = width > 800 ? 46 : 22;
    for (let i = 0; i < count; i++) {
      const x = rnd() * width;
      const y = rnd() * height;
      const w = 60 + rnd() * 160;
      g.fillStyle(rnd() < 0.6 ? 0x366137 : 0x719447, rnd() < 0.6 ? 0.22 : 0.16);
      g.fillEllipse(Math.round(x), Math.round(y), Math.round(w), Math.round(w * 0.45));
    }
  }

  private plantFrames(): Record<string, { anchor: { x: number; y: number }; sourceSize: { w: number; h: number } }> {
    return (this.cache.json.get(`${PLANTS_KEY}_meta`) as { frames: Record<string, never> } | undefined)?.frames ?? {};
  }

  private plant(name: string, x: number, y: number, flip = false, label = true): void {
    const meta = this.plantFrames()[name];
    if (!meta) return;
    const image = this.add.image(x, y, PLANTS_KEY, name);
    image.setOrigin(meta.anchor.x / meta.sourceSize.w, meta.anchor.y / meta.sourceSize.h).setFlipX(flip);
    const resolution = (this.cache.json.get(`${PLANTS_KEY}_meta`) as { meta?: { spriteProduction?: { resolutionScale?: number } } })
      .meta?.spriteProduction?.resolutionScale ?? 1;
    image.setScale(1 / resolution).setDepth(y);
    if (name.startsWith('shrub')) {
      const width = meta.sourceSize.w / resolution;
      this.shadow(x + 6, y - 4, width * 0.78, 0.3);
      this.obstacles.push({ x, y: y - 8, rx: width * 0.36, ry: 16 });
      if (label) this.label(name, x, y + 10);
    } else if (label) {
      this.label(name, x, y + 6);
    }
  }

  private placePlants(): void {
    const shrubs: Array<[string, number, number, boolean]> = [
      ['shrub_a', 150, 230, false], ['shrub_b', 640, 215, false], ['shrub_a', 1140, 330, true],
      ['shrub_b', 130, 600, true], ['shrub_a', 1150, 560, false], ['shrub_b', 900, 470, true]
    ];
    shrubs.forEach(([name, x, y, flip], i) => this.plant(name, x, y, flip, i < 2));
    this.label('grass_tuft_a', 600, 470);
    this.label('grass_tuft_b', 668, 470);
    this.plant('grass_tuft_a', 600, 462, false, false);
    this.plant('grass_tuft_b', 668, 462, false, false);

    const scenery: ReadonlyArray<readonly [ScenerySprite, number, number, string]> = [
      [SCENERY_SPRITES.doghouse, 224, 337, 'Hundehütte'],
      [SCENERY_SPRITES.appleTree, 385, 375, 'Apfelbaum'],
      [SCENERY_SPRITES.brambleBush, 504, 327, 'Brombeerbusch'],
      [SCENERY_SPRITES.hedgerow, 640, 289, 'Hecke'],
      [SCENERY_SPRITES.woodenFence, 899, 272, 'Holzzaun'],
      [SCENERY_SPRITES.hollyhock, 842, 311, 'Stockrose'],
      [SCENERY_SPRITES.marigold, 895, 333, 'Ringelblume'],
      [SCENERY_SPRITES.sage, 954, 315, 'Echter Salbei'],
      [SCENERY_SPRITES.chives, 1008, 334, 'Schnittlauch'],
      [SCENERY_SPRITES.poleBeans, 988, 439, 'Stangenbohnen'],
      [SCENERY_SPRITES.rainbowChard, 1059, 458, 'Mangold'],
      [SCENERY_SPRITES.kohlrabi, 1124, 436, 'Kohlrabi'],
      [SCENERY_SPRITES.strawberry, 1173, 459, 'Erdbeere'],
      [SCENERY_SPRITES.tomato, 959, 553, 'Tomate'],
      [SCENERY_SPRITES.redCabbage, 1019, 536, 'Rotkraut'],
      [SCENERY_SPRITES.carrots, 1066, 554, 'Karotten'],
      [SCENERY_SPRITES.zucchini, 1013, 595, 'Zucchini'],
      [SCENERY_SPRITES.beets, 989, 658, 'Rohnen'],
      [SCENERY_SPRITES.butterhead, 1055, 644, 'Kopfsalat'],
      [SCENERY_SPRITES.oakleaf, 1128, 661, 'Roter Eichblattsalat'],
      [SCENERY_SPRITES.leek, 1196, 636, 'Lauch'],
      [SCENERY_SPRITES.onion, 1253, 657, 'Zwiebel'],
      [SCENERY_SPRITES.concreteWall, 440, 532, 'Betonmauer'],
      [SCENERY_SPRITES.brickWall, 632, 532, 'Ziegelmauer'],
      [SCENERY_SPRITES.stoneWall, 824, 532, 'Natursteinmauer'],
      // Flower bed south of the walls: back row first, only one label per kind in the front row.
      [SCENERY_SPRITES.sunflower, 380, 636, 'Sonnenblume'],
      [SCENERY_SPRITES.daisy, 475, 636, ''],
      [SCENERY_SPRITES.lavender, 565, 636, ''],
      [SCENERY_SPRITES.geranium, 655, 636, ''],
      [SCENERY_SPRITES.poppy, 745, 636, ''],
      [SCENERY_SPRITES.cornflower, 835, 636, ''],
      [SCENERY_SPRITES.sunflower, 925, 636, ''],
      [SCENERY_SPRITES.lavender, 430, 672, 'Lavendel'],
      [SCENERY_SPRITES.geranium, 520, 672, 'Geranie'],
      [SCENERY_SPRITES.poppy, 610, 672, 'Klatschmohn'],
      [SCENERY_SPRITES.cornflower, 700, 672, 'Kornblume'],
      [SCENERY_SPRITES.daisy, 790, 672, 'Margerite']
    ];
    const sceneryImages: Phaser.GameObjects.Image[] = [];
    for (const [key, x, y, title] of scenery) {
      if (!this.textures.exists(key)) continue;
      const image = this.add.image(x, y, key);
      image.setOrigin(0.5, (image.height - 1) / image.height).setDepth(y);
      // Neighbouring plants of the same kind are mirrored so a bed never repeats exactly.
      image.setFlipX(!title && (x / 5) % 2 === 1);
      sceneryImages.push(image);
      if (title) this.label(title, x, y + 6);
    }

    this.placePumpkinField(sceneryImages);
    const rnd = random(21);
    for (let i = 0; i < 90; i++) {
      const x = 20 + rnd() * (WORLD.width - 40);
      const y = 40 + rnd() * (WORLD.height - 60);
      if (this.obstacles.some(o => ((x - o.x) / (o.rx + 20)) ** 2 + ((y - o.y) / (o.ry + 30)) ** 2 < 1)) continue;
      const tuft = rnd() < 0.5 ? 'grass_tuft_a' : 'grass_tuft_b';
      const flip = rnd() < 0.5;
      if (x > HEN_RUN.left - 20 && x < HEN_RUN.right + 20 && y > HEN_RUN.top - 70 && y < HEN_RUN.bottom + 12) continue;
      if (sceneryImages.some(image => Math.abs(x - image.x) < image.width / 2 + 12 && Math.abs(y - image.y) < 25)) continue;
      this.plant(tuft, Math.round(x), Math.round(y), flip, false);
    }
  }

  private placePumpkinField(sceneryImages: Phaser.GameObjects.Image[]): void {
    const vines = [SCENERY_SPRITES.pumpkinRipe, SCENERY_SPRITES.pumpkinGreen,
      SCENERY_SPRITES.pumpkinPair, SCENERY_SPRITES.pumpkinBlossom];
    const rnd = random(74);
    for (let row = 0; row < 6; row++) {
      for (let column = 0; column < 6; column++) {
        const x = 1325 + column * 73 + (row % 2) * 13 + Math.round(rnd() * 8);
        const y = 322 + row * 52 + Math.round(rnd() * 6);
        const key = vines[Math.floor(rnd() * vines.length)]!;
        const image = this.add.image(x, y, key);
        image.setOrigin(0.5, (image.height - 1) / image.height)
          .setFlipX(rnd() < 0.5).setDepth(y);
        sceneryImages.push(image);
      }
    }
    this.label('Kürbisfeld', 1330, 605);
  }

  /** Hen house and run, left of the top right corner; the hedgehog has to walk around the fence. */
  private placeCoop(): void {
    const { left, right, top, bottom } = HEN_RUN;
    this.coop = new ChickenCoop(this, HEN_RUN);
    const x = (left + right) / 2;
    const y = (top + bottom) / 2;
    for (const edgeY of [top, bottom]) this.obstacles.push({ x, y: edgeY, rx: (right - left) / 2 + 6, ry: 9 });
    for (const edgeX of [left, right]) this.obstacles.push({ x: edgeX, y, rx: 9, ry: (bottom - top) / 2 + 6 });
    this.label('Hühnerstall', left + 100, bottom + 6);
    this.label('Hühner & Küken', right - 90, bottom + 6);
  }

  private placeCreatures(): void {
    const creatures: Array<[SheetName, number, number, string, string]> = [
      ['frog', 440, 435, 'idle_sw', 'Frosch'], ['snail', 515, 455, 'crawl_e', 'Schnecke'],
      ['beetle', 545, 385, 'walk_se', 'Käfer'], ['worm', 665, 440, 'crawl_w', 'Regenwurm'],
      ['woodlouse', 725, 405, 'scuttle_s', 'Assel'], ['lizard', 830, 546, 'dart_e', 'Mauereidechse'],
      ['caterpillar', 470, 478, 'crawl_w', 'Raupe'], ['earwig', 610, 470, 'scuttle_w', 'Ohrwurm'],
      ['salamander', 735, 478, 'crawl_w', 'Feuersalamander'], ['squirrel', 420, 400, 'hop_e', 'Eichhörnchen'],
      ['dormouse', 500, 350, 'hop_e', 'Siebenschläfer']
    ];
    // Stride in px per cycle and the size of each animal's small round.
    const rounds: Partial<Record<SheetName, { stride: number; rx: number; ry: number; moveFrames?: readonly [number, number] }>> = {
      frog: { stride: 24, rx: 46, ry: 22, moveFrames: [3, 8] }, snail: { stride: 5, rx: 22, ry: 8 },
      beetle: { stride: 9, rx: 30, ry: 16 }, worm: { stride: 6, rx: 20, ry: 9 }, woodlouse: { stride: 7, rx: 24, ry: 12 },
      lizard: { stride: 26, rx: 56, ry: 8, moveFrames: [0, 9] }, caterpillar: { stride: 4, rx: 18, ry: 8 }, earwig: { stride: 9, rx: 26, ry: 12 },
      salamander: { stride: 6, rx: 30, ry: 12 }, squirrel: { stride: 33, rx: 80, ry: 34 }, dormouse: { stride: 27, rx: 46, ry: 16 }
    };
    const habits: Partial<Record<SheetName, readonly string[]>> = {
      salamander: ['idle'], squirrel: ['idle', 'eat'], dormouse: ['eat', 'idle']
    };
    for (const [name, x, y, tag, title] of creatures) {
      const round = rounds[name]!;
      const sheet = SHEETS[name];
      const clip = name === 'frog' ? 'hop' : tag.slice(0, tag.lastIndexOf('_'));
      const sprite = this.animal(name, x, y, `${clip}_e`, title);
      const cycleMs = this.cycleMs(sheet.key, `${clip}_e`);
      const airborne = round.moveFrames ? this.cycleMs(sheet.key, `${clip}_e`, round.moveFrames) : cycleMs;
      this.walkers.push({
        sprite, shadow: this.shadow(x, y, 16, 0.24), prefix: '', clip,
        centre: new Phaser.Math.Vector2(x, y), radius: new Phaser.Math.Vector2(round.rx, round.ry),
        speed: round.stride / airborne, angle: x, moveFrames: round.moveFrames, habits: habits[name], habitMs: 1500
      });
    }
    const owl = this.animal('owl', 820, 380, 'owl_scan_s', 'Uhu');
    this.shadow(owl.x, owl.y, 40);
    // The owl looks around for a while, then dozes off.
    let asleep = false;
    this.time.addEvent({
      delay: 7000, loop: true, callback: () => {
        asleep = !asleep;
        this.play(owl, asleep ? 'owl_sleep_s' : 'owl_scan_s');
      }
    });
  }

  private placePredators(): void {
    const loops: Array<[SheetName, string, number, number, number, number, number, number, string]> = [
      // sheet, clip, centre x/y, radius x/y, stride px, start angle, label
      ['fox', 'walk', 640, 200, 330, 110, 38, 0, 'Fuchs'],
      ['badger', 'walk', 640, 620, 360, 60, 30, 2, 'Dachs'],
      ['dog', 'trot', 330, 420, 200, 90, 44, 4, 'Hund'],
      ['cat', 'walk', 1010, 420, 120, 55, 26, 3, 'Katze'],
      ['marten', 'walk', 640, 128, 210, 38, 26, 1, 'Steinmarder']
    ];
    for (const [name, clip, cx, cy, rx, ry, stride, angle, title] of loops) {
      const sheet = SHEETS[name];
      const sprite = this.animal(name, cx, cy, `${sheet.prefix}${clip}_e`, title);
      const cycleMs = this.cycleMs(sheet.key, `${sheet.prefix}${clip}_e`);
      this.walkers.push({
        sprite, shadow: this.shadow(cx, cy, sheet.frame[0] * 0.38), prefix: sheet.prefix, clip,
        centre: new Phaser.Math.Vector2(cx, cy), radius: new Phaser.Math.Vector2(rx, ry),
        speed: stride / cycleMs, angle, napMs: 4000 + this.walkers.length * 1500,
        jumpMs: name === 'cat' || name === 'marten' ? 2500 : undefined
      });
    }
  }

  /** Five garden birds on the lawn; they take off when the hedgehog, a predator or the mower comes close. */
  private placeBirds(): void {
    const starts: Array<[GardenBirdName, number, number]> = [
      ['blackbird', 585, 345], ['great_tit', 575, 448], ['robin', 548, 420], ['chaffinch', 735, 440], ['sparrow', 705, 462]
    ];
    const landings = [
      [250, 300], [560, 120], [820, 130], [1010, 400], [300, 640], [520, 480], [980, 640], [800, 420], [620, 590], [1000, 190]
    ].map(([x, y]) => ({ x: x!, y: y! }));
    const free = (x: number, y: number): boolean =>
      x > 30 && x < WORLD.width - 30 && y > 60 && y < WORLD.height - 30 &&
      !this.obstacles.some(o => ((x - o.x) / (o.rx + 8)) ** 2 + ((y - o.y) / (o.ry + 8)) ** 2 < 1);
    starts.forEach(([name, x, y], i) => {
      // Everyone lands a little apart from the others.
      const spots = [{ x, y }, ...landings.map(p => ({ x: p.x + (i - 2) * 22, y: p.y + ((i * 13) % 27) - 13 })).filter(p => free(p.x, p.y))];
      const bird = new GardenBird(this, name, spots, free);
      this.birds.push(bird);
      this.label(GARDEN_BIRDS[name].title, x, y + 6, bird.sprite);
    });
  }

  private cycleMs(key: string, tag: string, range?: readonly [number, number]): number {
    const json = this.cache.json.get(key) as {
      frames: Record<string, { duration: number }>; meta: { frameTags: Array<{ name: string; from: number; to: number }> };
    } | undefined;
    const found = json?.meta.frameTags.find(t => t.name === tag);
    if (!json || !found) return 600;
    const frames = Object.values(json.frames);
    let total = 0;
    const first = found.from + (range?.[0] ?? 0);
    const last = range ? found.from + range[1] : found.to;
    for (let i = first; i <= last; i++) total += frames[i]?.duration ?? 100;
    return total;
  }

  private animal(name: SheetName, x: number, y: number, clip: string, title: string): Phaser.GameObjects.Sprite {
    const sheet = SHEETS[name];
    const sprite = this.add.sprite(x, y, sheet.key);
    sprite.setOrigin(sheet.anchor[0] / sheet.frame[0], sheet.anchor[1] / sheet.frame[1]);
    setSpriteWorldScale(sprite);
    sprite.anims.createFromAseprite(sheet.key);
    if (sprite.anims.exists(clip)) sprite.play({ key: clip, repeat: -1 });
    sprite.setDepth(y);
    if (name !== 'hedgehog') this.label(title, x, y + 6, sprite);
    return sprite;
  }

  private shadow(x: number, y: number, width: number, alpha = 0.34): Phaser.GameObjects.Ellipse {
    return this.add.ellipse(x, y, width, Math.max(6, width * 0.28), 0x0c1317, alpha).setDepth(-5e4);
  }

  private label(text: string, x: number, y: number, follow?: Phaser.GameObjects.Sprite): void {
    const label = this.add.text(x, y, text, {
      fontFamily: 'monospace', fontSize: '14px', color: '#f6dfb0', backgroundColor: '#0c1317aa', padding: { x: 3, y: 1 }
    }).setOrigin(0.5, 0).setScale(0.5).setDepth(1e5);
    if (follow) label.setData('follow', follow);
    this.labels.push(label);
  }

  private play(sprite: Phaser.GameObjects.Sprite, key: string): void {
    const current = sprite.anims.currentAnim?.key;
    if (current === key || !sprite.anims.exists(key)) return;
    // Turning keeps the stride: the same clip in a new direction continues at the same frame.
    const clipOf = (tag: string | undefined): string => tag?.slice(0, tag.lastIndexOf('_')) ?? '';
    const startFrame = clipOf(current) === clipOf(key) ? (sprite.anims.currentFrame?.index ?? 1) - 1 : 0;
    sprite.play({ key, repeat: -1, startFrame });
  }

  private moveHedgehog(delta: number): void {
    const k = this.keys;
    const dx = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
    const dy = (k.down.isDown || k.s.isDown ? 1 : 0) - (k.up.isDown || k.w.isDown ? 1 : 0);
    const maxW = this.allView ? 640 : WORLD.width;
    const maxH = this.allView ? 360 : WORLD.height;
    if (dx || dy) {
      const length = Math.hypot(dx, dy);
      const step = 0.055 * delta;
      const x = Phaser.Math.Clamp(this.hedgehog.x + (dx / length) * step, 16, maxW - 16);
      const y = Phaser.Math.Clamp(this.hedgehog.y + (dy / length) * step, 30, maxH - 8);
      const blocked = this.obstacles.some(o => ((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 < 1);
      if (!blocked) this.hedgehog.setPosition(x, y);
      this.facing = directionOf(dx, dy);
      this.play(this.hedgehog, `walk_${this.facing}`);
    } else if (this.allView) {
      const preset = STAGE_ACTION_PRESETS[this.stageActionIndex]!;
      const hogClip = preset.clips.hedgehog;
      this.play(this.hedgehog, `${hogClip}_${this.facing}`);
    } else {
      this.play(this.hedgehog, `idle_${this.facing}`);
    }
    this.hedgehog.setDepth(this.hedgehog.y);
    this.hedgehogShadow.setPosition(this.hedgehog.x, this.hedgehog.y);
    for (const label of this.labels) {
      if (label.getData('follow') === this.hedgehog) {
        label.setPosition(this.hedgehog.x, this.hedgehog.y + 6);
      }
    }
  }

  /** Walk, lie down, sleep for a while, get up again. Returns whether the animal is lying. */
  private napping(walker: Walker, delta: number): boolean {
    if (walker.napMs === undefined) return false;
    walker.napMs -= delta;
    const { sprite, prefix } = walker;
    const tag = sprite.anims.currentAnim?.key ?? '';
    const direction = tag.slice(tag.lastIndexOf('_') + 1);
    if (!walker.nap) {
      if (walker.napMs > 0) return false;
      walker.nap = 'lie';
      sprite.play(`${prefix}lie_${direction}`);
    } else if (walker.nap === 'lie') {
      if (sprite.anims.isPlaying) return true;
      walker.nap = 'sleep';
      walker.napMs = 8000;
      this.play(sprite, `${prefix}rest_${direction}`);
    } else if (walker.nap === 'sleep') {
      if (walker.napMs > 0) return true;
      walker.nap = 'rise';
      sprite.playReverse(`${prefix}lie_${direction}`);
    } else if (walker.nap === 'rise' && !sprite.anims.isPlaying && sprite.anims.exists(`${prefix}bark_${direction}`)) {
      // The dog is the first to say good morning.
      walker.nap = 'bark';
      sprite.play(`${prefix}bark_${direction}`);
    } else if (!sprite.anims.isPlaying) {
      walker.nap = undefined;
      walker.napMs = 12000;
      return false;
    }
    return true;
  }

  /** Stops now and then to eat or look around. Returns whether it stands still. */
  private lingering(walker: Walker, delta: number): boolean {
    walker.habitMs! -= delta;
    if (walker.habitMs! <= 0) {
      const habits = walker.habits!;
      walker.habit = walker.habit ? undefined : habits[Math.floor(Math.random() * habits.length)];
      walker.habitMs = walker.habit ? 2800 + Math.random() * 1500 : 1500 + Math.random() * 2000;
    }
    if (!walker.habit) return false;
    const tag = walker.sprite.anims.currentAnim?.key ?? '';
    this.play(walker.sprite, `${walker.prefix}${walker.habit}_${tag.slice(tag.lastIndexOf('_') + 1)}`);
    return true;
  }

  /** The leap of cat and marten: it crouches on the spot and covers the distance in the air. */
  private leaping(walker: Walker, delta: number): boolean {
    const { sprite, prefix } = walker;
    const tag = sprite.anims.currentAnim?.key ?? '';
    const direction = tag.slice(tag.lastIndexOf('_') + 1);
    if (tag !== `${prefix}jump_${direction}`) {
      if (!walker.nap) walker.jumpMs! -= delta;
      if (walker.nap || walker.jumpMs! > 0 || !sprite.anims.exists(`${prefix}jump_${direction}`)) return false;
      sprite.play(`${prefix}jump_${direction}`);
      return true;
    }
    if (!sprite.anims.isPlaying) {
      walker.jumpMs = 3500;
      return false;
    }
    const frame = (sprite.anims.currentFrame?.index ?? 1) - 1;
    if (frame >= LEAP_AIR_FRAMES[0] && frame <= LEAP_AIR_FRAMES[1]) this.advance(walker, LEAP_SPEED * delta);
    return true;
  }

  private moveWalker(walker: Walker, delta: number): void {
    if (walker.jumpMs !== undefined && this.leaping(walker, delta)) return;
    if (this.napping(walker, delta)) return;
    if (walker.habits && this.lingering(walker, delta)) return;
    // Advance the loop angle so the path speed equals the stride speed (no foot sliding).
    if (walker.moveFrames) {
      const frame = (walker.sprite.anims.currentFrame?.index ?? 1) - 1;
      if (frame < walker.moveFrames[0] || frame > walker.moveFrames[1]) return;
    }
    const direction = this.advance(walker, walker.speed * delta);
    this.play(walker.sprite, `${walker.prefix}${walker.clip}_${direction}`);
  }

  /** Moves the animal along its round; returns the direction it moves in. */
  private advance(walker: Walker, distance: number): Direction8 {
    const { radius } = walker;
    const before = this.loopPoint(walker);
    const tangent = Math.hypot(radius.x * Math.sin(walker.angle), radius.y * Math.cos(walker.angle));
    walker.angle += distance / Math.max(tangent, 1);
    const after = this.loopPoint(walker);
    walker.sprite.setPosition(snapToScreenPixel(after.x), snapToScreenPixel(after.y)).setDepth(after.y);
    walker.shadow.setPosition(after.x, after.y);
    for (const label of this.labels) {
      if (label.getData('follow') === walker.sprite) label.setPosition(after.x, after.y + 6);
    }
    return directionOf(after.x - before.x, after.y - before.y);
  }

  private loopPoint(walker: Walker): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(
      walker.centre.x + Math.cos(walker.angle) * walker.radius.x,
      walker.centre.y + Math.sin(walker.angle) * walker.radius.y
    );
  }
}
