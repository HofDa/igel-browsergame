import { queueSheets, sheets } from '../editor/Encounters';
import { BEUTEZUG_WORLD_KEY, loadWorldData } from '../editor/GroundPaint';
import * as Phaser from 'phaser';
import { HEDGEHOG_OPT_SHEET, HEDGEHOG_SHEET } from '../art/artManifest';
import { BEUTEZUG_FIRST_SHEETS, BEUTEZUG_LATE_SHEETS, FIRST_SHEETS, LATE_SHEETS } from '../art/cast';
import { announce, queuePictures } from '../art/lateSheets';
import { unpackGently } from '../art/pictureLoading';
import { FAR_SCENERY, nameScenery, NEAR_SCENERY } from '../art/scenerySprites';
import { ensureFullTables, queueSheet, type PictureSheet } from '../art/sheetTables';
import { generateCoreFxTextures } from '../assets/CoreFxTextures';
import { createdBeutezugWorld, createdWorld } from '../firstLoad';
import { keepOnPhone } from '../offline';
import { atOnce } from '../steps';
import { GAME_EVENTS, LOADED, SCENE_KEYS } from './SceneEvents';

/** The scene named in the address, e.g. ?scene=editor. Without one the game opens with its menu. */
const requestedScene = (): string | null => new URLSearchParams(window.location.search).get('scene');
const requestedMode = (): string | null => new URLSearchParams(window.location.search).get('mode');

/**
 * Loads delivered external pixel-art spritesheets (hedgehog v5/v7 cast, v9 fox & prey creatures).
 * The menu opens right away. As soon as `LOADED` is 1, it draws the remaining pictures and plants the garden.
 */
export class BootScene extends Phaser.Scene {
  private late: readonly PictureSheet[] = [];
  private isBeutezugBoot = false;
  private lateCastQueued = false;
  private winterActorsQueued = false;
  private lateEventsBound = false;

  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  public init(): void {
    this.registry.set(LOADED, 0);
    const req = requestedScene();
    this.isBeutezugBoot =
      (!req && requestedMode() !== 'classic') || (req === 'editor' && requestedMode() === 'beutezug');
    if (req) return;
    this.scene.launch(SCENE_KEYS.MENU);
    if (this.sys.renderer.type === Phaser.WEBGL) {
      this.late = this.isBeutezugBoot ? BEUTEZUG_LATE_SHEETS : LATE_SHEETS;
    }
  }

  private readonly report = (share: number) => { if (share < 1) this.registry.set(LOADED, share); };

  public preload(): void {
    this.load.on(Phaser.Loader.Events.PROGRESS, this.report);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.error(`[ART] Fehler beim Laden von "${file.key}" (${file.url})`);
    });
    const first = this.isBeutezugBoot ? BEUTEZUG_FIRST_SHEETS : FIRST_SHEETS;
    const allLate = this.isBeutezugBoot ? BEUTEZUG_LATE_SHEETS : LATE_SHEETS;
    for (const sheet of first) queueSheet(this, sheet);
    // In Year-2 World Editor, also load Year-1 near & far scenery so all 244 editor library props are placeable!
    if (this.isBeutezugBoot && requestedScene() === 'editor') {
      queueSheet(this, NEAR_SCENERY);
      queueSheet(this, FAR_SCENERY);
    }
    if (!this.late.length) for (const sheet of allLate) queueSheet(this, sheet);
    this.cache.json.add('created-world', createdWorld);
    this.cache.json.add('created-beutezug-world', createdBeutezugWorld);
    // Animal sheets of the editor library that the game does not preload: all of them in the editor,
    // otherwise only those placed in the active mode's custom world.
    const items = this.isBeutezugBoot
      ? (loadWorldData(createdBeutezugWorld, BEUTEZUG_WORLD_KEY) as { asset?: unknown }[])
      : (loadWorldData(createdWorld) as { asset?: unknown }[]);
    const wanted = requestedScene() === 'editor' ? [...sheets.keys()] : items.map(item => String(item.asset ?? ''));
    queueSheets(this, wanted.filter(id => !this.late.some(({ key }) => key === sheets.get(id)?.key)));
  }

  public create(): void {
    this.load.off(Phaser.Loader.Events.PROGRESS, this.report);
    announce(this, this.late);
    nameScenery(this);
    this.registry.set(LOADED, 1);

    if (!this.textures.exists(HEDGEHOG_OPT_SHEET.key) && !this.textures.exists(HEDGEHOG_SHEET.key)) {
      console.warn(
        '[ART] Weder v5- noch v4-Igel-Spritesheet geladen – Fallback auf prozedurales Legacy-Sprite aktiv.'
      );
    }

    const requested = requestedScene();
    if (!requested) return;
    document.getElementById('loading')?.remove();
    void this.open(requested);
  }

  /** Editor and test gardens are only fetched here, so that no phone has to read code its player never sees. */
  private async open(requested: string): Promise<void> {
    if (requested === 'editor' && requestedMode() === 'beutezug') {
      generateCoreFxTextures(this);
    } else {
      const { drawPictures } = await import('../assets/ProceduralAssetGenerator');
      atOnce(drawPictures(this));
    }
    if (requested === 'editor') {
      const { WorldEditor } = await import('../editor/WorldEditor');
      if (requestedMode() === 'beutezug') {
        if (!this.scene.get(SCENE_KEYS.BEUTEZUG)) {
          const { BeutezugScene } = await import('../beutezug/BeutezugScene');
          this.scene.add(SCENE_KEYS.BEUTEZUG, BeutezugScene, false);
        }
        this.scene.start(SCENE_KEYS.BEUTEZUG, { editor: WorldEditor });
      } else {
        if (!this.scene.get(SCENE_KEYS.GAME)) {
          const [{ GameScene }, { UIScene }] = await Promise.all([
            import('./GameScene'),
            import('./UIScene')
          ]);
          this.scene.add(SCENE_KEYS.GAME, GameScene, false);
          this.scene.add(SCENE_KEYS.UI, UIScene, false);
        }
        this.scene.start(SCENE_KEYS.GAME, { editor: WorldEditor });
      }
    } else if (requested === 'showcase') {
      const { ShowcaseScene } = await import('./ShowcaseScene');
      this.scene.add(SCENE_KEYS.SHOWCASE, ShowcaseScene);
      this.scene.start(SCENE_KEYS.SHOWCASE);
    } else if (['reference', 'forage', 'barriers', 'water', 'predator-owl', 'predator-fox', 'predator-badger'].includes(requested)) {
      const { ReferenceGardenScene } = await import('./ReferenceGardenScene');
      this.scene.add(SCENE_KEYS.REFERENCE, ReferenceGardenScene);
      this.scene.start(SCENE_KEYS.REFERENCE, { mode: requested });
    } else {
      this.scene.start(SCENE_KEYS.MENU);
    }
  }

  /**
   * Ensures every Year-1 Classic sheet is loaded when switching from the Year-2 Start Screen into „Jahr 1: Klassisch“.
   */
  public async ensureClassicSheets(): Promise<void> {
    if (!this.isBeutezugBoot) return;
    await ensureFullTables();
    const classicNeeded = [...FIRST_SHEETS, ...LATE_SHEETS].filter((s) => !this.textures.exists(s.key));
    const items = loadWorldData(createdWorld) as { asset?: unknown }[];
    const extraIds = items.map((item) => String(item.asset ?? ''));
    for (const s of classicNeeded) queueSheet(this, s);
    queueSheets(this, extraIds);
    const { WINTER_ACTOR_ASSETS } = await import('../systems/WinterQuestion');
    if (!this.winterActorsQueued) {
      this.winterActorsQueued = true;
      queueSheets(this, WINTER_ACTOR_ASSETS);
    }
    if (this.load.list.size > 0 || this.load.isLoading()) {
      await new Promise<void>((resolve) => {
        this.load.once(Phaser.Loader.Events.COMPLETE, () => resolve());
        if (!this.load.isLoading()) this.load.start();
      });
    }
    nameScenery(this);
  }

  /**
   * Boar, deer, marmot and the others who are asked about Winter live far down the road, too. Their sheets are
   * a quarter of all pictures, so they come last, a few at a time, while the game can already be played.
   */
  public async loadLaterAnimals(includeWinterActors = true, gentle = false): Promise<void> {
    if (!this.lateCastQueued) {
      this.lateCastQueued = true;
      queuePictures(this, this.late);
    }
    if (includeWinterActors && !this.winterActorsQueued) {
      this.winterActorsQueued = true;
      const { WINTER_ACTOR_ASSETS } = await import('../systems/WinterQuestion');
      queueSheets(this, WINTER_ACTOR_ASSETS);
    }
    if (this.load.list.size === 0) {
      if (!this.load.isLoading()) void keepOnPhone();
      return;
    }
    if (gentle) {
      unpackGently();
      this.load.maxParallelDownloads = 2;
    } else {
      this.load.maxParallelDownloads = 6;
    }
    if (!this.lateEventsBound) {
      this.lateEventsBound = true;
      this.load.on(Phaser.Loader.Events.FILE_COMPLETE, () => this.game.events.emit(GAME_EVENTS.LATE_ART));
    }
    if (!this.load.isLoading()) {
      this.load.once(Phaser.Loader.Events.COMPLETE, () => { void keepOnPhone(); });
      this.load.start();
    }
  }
}
