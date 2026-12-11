import * as Phaser from 'phaser';
import { resolveAsepriteFiles, resolveArtFile } from '../art/artFiles';
import { SCENERY_SPRITES, type ScenerySprite } from '../art/scenerySprites';
import { setSpriteWorldScale } from '../art/spriteFrameHelper';
import type { Direction8 } from '../config/gameConfig';
import { configureLogicalCamera, fixedScreenOffset } from '../config/renderResolution';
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
  hedgehog: { key: 'show_hedgehog', path: 'characters/hedgehog_juvenile_opt', frame: [48, 48], anchor: [24, 34], prefix: '' },
  dog: { key: 'show_dog', path: 'characters/dog_v9', frame: [112, 88], anchor: [56, 74], prefix: '' },
  fox: { key: 'show_fox', path: 'characters/fox_v9', frame: [128, 96], anchor: [64, 82], prefix: 'fox_' },
  badger: { key: 'show_badger', path: 'characters/badger_v9', frame: [136, 88], anchor: [68, 74], prefix: 'badger_' },
  owl: { key: 'show_owl', path: 'characters/owl_v9', frame: [144, 128], anchor: [72, 112], prefix: 'owl_' },
  frog: { key: 'show_frog', path: 'creatures/garden_frog_v9', frame: [64, 64], anchor: [32, 50], prefix: '' },
  snail: { key: 'show_snail', path: 'creatures/garden_snail_v9', frame: [64, 64], anchor: [32, 50], prefix: '' },
  beetle: { key: 'show_beetle', path: 'creatures/ground_beetle_v9', frame: [64, 64], anchor: [32, 42], prefix: '' },
  worm: { key: 'show_worm', path: 'creatures/earthworm_v9', frame: [64, 64], anchor: [32, 44], prefix: '' },
  woodlouse: { key: 'show_woodlouse', path: 'creatures/woodlouse_v9', frame: [64, 64], anchor: [32, 44], prefix: '' }
} satisfies Record<string, SheetDef>;

type SheetName = keyof typeof SHEETS;

const PLANTS_KEY = 'show_plants';
const WORLD = { width: 1280, height: 720 };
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
  clips: Record<SheetName, string>;
}

const STAGE_ACTION_PRESETS: readonly StageActionPreset[] = [
  {
    label: 'MOVE',
    clips: {
      hedgehog: 'walk', fox: 'walk', badger: 'walk', dog: 'trot', owl: 'scan',
      frog: 'hop', snail: 'crawl', beetle: 'walk', woodlouse: 'scuttle', worm: 'crawl'
    }
  },
  {
    label: 'SIGNATURE',
    clips: {
      hedgehog: 'sniff', fox: 'sniff', badger: 'dig', dog: 'bark', owl: 'return',
      frog: 'croak', snail: 'retract', beetle: 'run', woodlouse: 'curl', worm: 'burrow'
    }
  },
  {
    label: 'HUNT+DIVE',
    clips: {
      hedgehog: 'walk', fox: 'approach', badger: 'approach', dog: 'trot', owl: 'dive',
      frog: 'hop', snail: 'retract', beetle: 'run', woodlouse: 'curl', worm: 'burrow'
    }
  },
  {
    label: 'RUN+TAKEOFF',
    clips: {
      hedgehog: 'walk', fox: 'run', badger: 'run', dog: 'trot', owl: 'takeoff',
      frog: 'hop', snail: 'crawl', beetle: 'run', woodlouse: 'scuttle', worm: 'crawl'
    }
  },
  {
    label: 'ATTACK',
    clips: {
      hedgehog: 'sniff', fox: 'attack', badger: 'attack', dog: 'bark', owl: 'target',
      frog: 'croak', snail: 'retract', beetle: 'run', woodlouse: 'curl', worm: 'burrow'
    }
  },
  {
    label: 'ALERT+LAND',
    clips: {
      hedgehog: 'idle', fox: 'alert', badger: 'alert', dog: 'bark', owl: 'land',
      frog: 'croak', snail: 'idle', beetle: 'idle', woodlouse: 'idle', worm: 'idle'
    }
  },
  {
    label: 'LISTEN+SCAN',
    clips: {
      hedgehog: 'sniff', fox: 'listen', badger: 'listen', dog: 'idle', owl: 'scan',
      frog: 'idle', snail: 'idle', beetle: 'idle', woodlouse: 'idle', worm: 'idle'
    }
  },
  {
    label: 'REST+HIDE',
    clips: {
      hedgehog: 'idle', fox: 'rest', badger: 'rest', dog: 'idle', owl: 'perch',
      frog: 'idle', snail: 'retract', beetle: 'idle', woodlouse: 'curl', worm: 'burrow'
    }
  },
  {
    label: 'IDLE',
    clips: {
      hedgehog: 'idle', fox: 'idle', badger: 'idle', dog: 'idle', owl: 'perch',
      frog: 'idle', snail: 'idle', beetle: 'idle', woodlouse: 'idle', worm: 'idle'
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
      this.placeCreatures();
      this.placePredators();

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
        `Alle 10 [${dir} · ${preset.label} · ${rot}] · C: Aktion · Q/E: Drehen · T: Auto · WASD: Igel · V: Garten`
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
      ['fox', 112, 152, 'walk', 'idle', 'Fuchs', 48],
      ['badger', 258, 152, 'walk', 'idle', 'Dachs', 52],
      ['dog', 402, 152, 'trot', 'idle', 'Hund', 44],
      ['owl', 534, 154, 'perch', 'perch', 'Uhu', 40]
    ];
    for (const [name, x, y, moveClip, idleClip, title, shadowW] of row1) {
      const sheet = SHEETS[name];
      this.shadow(x, y, shadowW, 0.34);
      const sprite = this.animal(name, x, y, `${sheet.prefix}${moveClip}_w`, title);
      this.stageActors.push({ name, sprite, prefix: sheet.prefix, moveClip, idleClip });
    }

    // Row 2: Controllable hedgehog + all 5 small garden creatures
    this.hedgehogShadow = this.shadow(86, 276, 26);
    this.hedgehog = this.animal('hedgehog', 86, 276, 'walk_w', 'Igel');
    this.label('Igel', 86, 282, this.hedgehog);

    const row2: Array<[SheetName, number, number, string, string, string]> = [
      ['frog', 196, 276, 'hop', 'idle', 'Frosch'],
      ['snail', 288, 276, 'crawl', 'idle', 'Schnecke'],
      ['beetle', 380, 276, 'walk', 'idle', 'Käfer'],
      ['woodlouse', 472, 276, 'scuttle', 'idle', 'Assel'],
      ['worm', 562, 276, 'crawl', 'idle', 'Regenwurm']
    ];
    for (const [name, x, y, moveClip, idleClip, title] of row2) {
      const sheet = SHEETS[name];
      this.shadow(x, y, 16, 0.24);
      const sprite = this.animal(name, x, y, `${sheet.prefix}${moveClip}_w`, title);
      this.stageActors.push({ name, sprite, prefix: sheet.prefix, moveClip, idleClip });
    }

    this.applyStageClips();
  }

  private applyStageClips(): void {
    const dir = DIRS[this.stageDirIndex]!;
    const preset = STAGE_ACTION_PRESETS[this.stageActionIndex]!;
    for (const actor of this.stageActors) {
      const clip = preset.clips[actor.name] ?? actor.idleClip;
      this.play(actor.sprite, `${actor.prefix}${clip}_${dir}`);
    }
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
      [SCENERY_SPRITES.appleTree, 385, 375, 'Apfelbaum'],
      [SCENERY_SPRITES.brambleBush, 504, 327, 'Brombeerbusch'],
      [SCENERY_SPRITES.hedgerow, 640, 289, 'Hecke'],
      [SCENERY_SPRITES.woodenFence, 899, 272, 'Holzzaun'],
      [SCENERY_SPRITES.concreteWall, 440, 532, 'Betonmauer'],
      [SCENERY_SPRITES.brickWall, 632, 532, 'Ziegelmauer'],
      [SCENERY_SPRITES.stoneWall, 824, 532, 'Natursteinmauer']
    ];
    const sceneryImages: Phaser.GameObjects.Image[] = [];
    for (const [key, x, y, title] of scenery) {
      if (!this.textures.exists(key)) continue;
      const image = this.add.image(x, y, key);
      image.setOrigin(0.5, (image.height - 1) / image.height).setDepth(y);
      sceneryImages.push(image);
      this.label(title, x, y + 6);
    }

    const rnd = random(21);
    for (let i = 0; i < 90; i++) {
      const x = 20 + rnd() * (WORLD.width - 40);
      const y = 40 + rnd() * (WORLD.height - 60);
      if (this.obstacles.some(o => ((x - o.x) / (o.rx + 20)) ** 2 + ((y - o.y) / (o.ry + 30)) ** 2 < 1)) continue;
      const tuft = rnd() < 0.5 ? 'grass_tuft_a' : 'grass_tuft_b';
      const flip = rnd() < 0.5;
      if (sceneryImages.some(image => Math.abs(x - image.x) < image.width / 2 + 12 && Math.abs(y - image.y) < 25)) continue;
      this.plant(tuft, Math.round(x), Math.round(y), flip, false);
    }
  }

  private placeCreatures(): void {
    const creatures: Array<[SheetName, number, number, string, string]> = [
      ['frog', 470, 420, 'idle_sw', 'Frosch'], ['snail', 520, 430, 'crawl_e', 'Schnecke'],
      ['beetle', 560, 410, 'walk_se', 'Käfer'], ['worm', 595, 430, 'crawl_w', 'Regenwurm'],
      ['woodlouse', 630, 415, 'scuttle_s', 'Assel']
    ];
    for (const [name, x, y, clip, title] of creatures) {
      this.shadow(x, y, 16, 0.24);
      this.animal(name, x, y, clip, title);
    }
    const owl = this.animal('owl', 820, 380, 'owl_scan_s', 'Uhu');
    this.shadow(owl.x, owl.y, 40);
  }

  private placePredators(): void {
    const loops: Array<[SheetName, string, number, number, number, number, number, number, string]> = [
      // sheet, clip, centre x/y, radius x/y, stride px, start angle, label
      ['fox', 'walk', 640, 200, 330, 110, 48, 0, 'Fuchs'],
      ['badger', 'walk', 640, 620, 360, 60, 38, 2, 'Dachs'],
      ['dog', 'trot', 330, 420, 200, 90, 44, 4, 'Hund']
    ];
    for (const [name, clip, cx, cy, rx, ry, stride, angle, title] of loops) {
      const sheet = SHEETS[name];
      const sprite = this.animal(name, cx, cy, `${sheet.prefix}${clip}_e`, title);
      const cycleMs = this.cycleMs(sheet.key, `${sheet.prefix}${clip}_e`);
      this.walkers.push({
        sprite, shadow: this.shadow(cx, cy, sheet.frame[0] * 0.38), prefix: sheet.prefix, clip,
        centre: new Phaser.Math.Vector2(cx, cy), radius: new Phaser.Math.Vector2(rx, ry),
        speed: stride / cycleMs, angle
      });
    }
  }

  private cycleMs(key: string, tag: string): number {
    const json = this.cache.json.get(key) as {
      frames: Record<string, { duration: number }>; meta: { frameTags: Array<{ name: string; from: number; to: number }> };
    } | undefined;
    const found = json?.meta.frameTags.find(t => t.name === tag);
    if (!json || !found) return 600;
    const frames = Object.values(json.frames);
    let total = 0;
    for (let i = found.from; i <= found.to; i++) total += frames[i]?.duration ?? 100;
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
    if (sprite.anims.currentAnim?.key !== key && sprite.anims.exists(key)) sprite.play({ key, repeat: -1 });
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

  private moveWalker(walker: Walker, delta: number): void {
    // Advance the loop angle so the path speed equals the stride speed (no foot sliding).
    const { radius } = walker;
    const before = this.loopPoint(walker);
    const tangent = Math.hypot(radius.x * Math.sin(walker.angle), radius.y * Math.cos(walker.angle));
    walker.angle += (walker.speed * delta) / Math.max(tangent, 1);
    const after = this.loopPoint(walker);
    walker.sprite.setPosition(Math.round(after.x), Math.round(after.y)).setDepth(after.y);
    walker.shadow.setPosition(after.x, after.y);
    this.play(walker.sprite, `${walker.prefix}${walker.clip}_${directionOf(after.x - before.x, after.y - before.y)}`);
    for (const label of this.labels) {
      if (label.getData('follow') === walker.sprite) label.setPosition(after.x, after.y + 6);
    }
  }

  private loopPoint(walker: Walker): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(
      walker.centre.x + Math.cos(walker.angle) * walker.radius.x,
      walker.centre.y + Math.sin(walker.angle) * walker.radius.y
    );
  }
}
