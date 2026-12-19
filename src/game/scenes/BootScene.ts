import { queueSheets, sheets } from '../editor/Encounters';
import { loadWorldData } from '../editor/Landscape';
import { WINTER_ACTOR_ASSETS } from '../systems/WinterQuestion';
import * as Phaser from 'phaser';
import { HEDGEHOG_OPT_SHEET, HEDGEHOG_SHEET } from '../art/artManifest';
import { FIRST_SHEETS, LATE_SHEETS } from '../art/cast';
import { announce, queuePictures } from '../art/lateSheets';
import { unpackGently } from '../art/pictureLoading';
import { nameScenery } from '../art/scenerySprites';
import { queueSheet, type PictureSheet } from '../art/sheetTables';
import { drawPictures } from '../assets/ProceduralAssetGenerator';
import { createdWorld } from '../firstLoad';
import { keepOnPhone } from '../offline';
import { atOnce } from '../steps';
import { GAME_EVENTS, LOADED, SCENE_KEYS } from './SceneEvents';

/** The scene named in the address, e.g. ?scene=editor. Without one the game opens with its menu. */
const requestedScene = (): string | null => new URLSearchParams(window.location.search).get('scene');

/**
 * Loads delivered external pixel-art spritesheets (hedgehog v5/v7 cast, v9 fox & prey creatures).
 * The menu opens right away. As soon as `LOADED` is 1, it draws the remaining pictures and plants the garden.
 */
export class BootScene extends Phaser.Scene {
  private late: readonly PictureSheet[] = [];
  private onTheirWay = false;

  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  public init(): void {
    this.registry.set(LOADED, 0);
    if (requestedScene()) return;
    this.scene.launch(SCENE_KEYS.MENU);
    if (this.sys.renderer.type === Phaser.WEBGL) this.late = LATE_SHEETS;
  }

  private readonly report = (share: number) => { if (share < 1) this.registry.set(LOADED, share); };

  public preload(): void {
    this.load.on(Phaser.Loader.Events.PROGRESS, this.report);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.error(`[ART] Fehler beim Laden von "${file.key}" (${file.url})`);
    });
    for (const sheet of FIRST_SHEETS) queueSheet(this, sheet);
    if (!this.late.length) for (const sheet of LATE_SHEETS) queueSheet(this, sheet);
    this.cache.json.add('created-world', createdWorld);
    // Animal sheets of the editor library that the game does not preload: all of them in the editor,
    // otherwise only those the created world places.
    const items = loadWorldData(createdWorld) as { asset?: unknown }[];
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
    atOnce(drawPictures(this));
    document.getElementById('loading')?.remove();
    void this.open(requested);
  }

  /** Editor and test gardens are only fetched here, so that no phone has to read code its player never sees. */
  private async open(requested: string): Promise<void> {
    if (requested === 'editor') {
      const { WorldEditor } = await import('../editor/WorldEditor');
      this.scene.start(SCENE_KEYS.GAME, { editor: WorldEditor });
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
   * Boar, deer, marmot and the others who are asked about Winter live far down the road, too. Their sheets are
   * a quarter of all pictures, so they come last, a few at a time, while the game can already be played.
   */
  public loadLaterAnimals(): void {
    if (this.onTheirWay) return;
    this.onTheirWay = true;
    queuePictures(this, this.late);
    queueSheets(this, WINTER_ACTOR_ASSETS);
    if (this.load.list.size === 0) return void keepOnPhone();
    unpackGently();
    this.load.maxParallelDownloads = 2;
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { void keepOnPhone(); });
    this.load.on(Phaser.Loader.Events.FILE_COMPLETE, () => this.game.events.emit(GAME_EVENTS.LATE_ART));
    this.load.start();
  }
}
