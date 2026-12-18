import { queueSheets, sheets } from '../editor/Encounters';
import { WINTER_ACTOR_ASSETS } from '../systems/WinterQuestion';
import * as Phaser from 'phaser';
import { resolveAsepriteFiles } from '../art/artFiles';
import { queueScenerySprites } from '../art/scenerySprites';
import {
  BADGER_SHEET,
  OWL_SHEET,
  DOG_SHEET,
  DORMOUSE_SHEET,
  EARTHWORM_SHEET,
  EARWIG_SHEET,
  BAT_SHEET,
  BLACK_ANT_SHEET,
  BOMBARDIER_SHEET,
  BURYING_BEETLE_SHEET,
  COMMON_TOAD_SHEET,
  DUNG_BEETLE_SHEET,
  LADYBIRD_SHEET,
  MILLIPEDE_SHEET,
  BLACKBIRD_SHEET,
  CATERPILLAR_SHEET,
  LIZARD_SHEET,
  SPARROW_SHEET,
  FOX_SHEET,
  GARDEN_SNAIL_SHEET,
  GROUND_BEETLE_SOFT_SHEET,
  HEDGEHOG_CLIMB_SHEET,
  HEDGEHOG_CURL_SHEET,
  HEDGEHOG_FORAGE_SHEET,
  HEDGEHOG_OPT_SHEET,
  HEDGEHOG_REACTION_SHEET,
  HEDGEHOG_SHEET,
  HEDGEHOG_WATER_SHEET,
  HEN_SHEET,
  MARTEN_SHEET,
  MOTH_SHEET,
  WOOD_MOUSE_SHEET,
  CAT_SHEET,
  GARDEN_SPIDER_SHEET,
  ROBOT_MOWER_SHEET,
  WOODLOUSE_SHEET,
  type SpriteSheetSpec
} from '../art/artManifest';
import {
  generateProceduralAssets,
  registerProceduralAnimations
} from '../assets/ProceduralAssetGenerator';
import { SCENE_KEYS } from './SceneEvents';

/**
 * Loads delivered external pixel-art spritesheets (hedgehog v5/v7 cast, v9 fox & prey creatures)
 * and initializes remaining procedural assets before transitioning to MenuScene or test gardens.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  public preload(): void {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.error(`[ART] Fehler beim Laden von "${file.key}" (${file.url})`);
    });
    this.load.json('created-world', './created/world.json');
    // Animal sheets of the editor library that the game does not preload: all of them in the editor,
    // otherwise only those the created world places.
    this.load.once('filecomplete-json-created-world', (_key: string, _type: string, world: unknown) => {
      const editor = import.meta.env.DEV && new URLSearchParams(window.location.search).get('scene') === 'editor';
      const items = Array.isArray(world) ? world as { asset?: unknown }[] : [];
      queueSheets(this, editor ? sheets.keys() : [...items.map(item => String(item.asset ?? '')), ...WINTER_ACTOR_ASSETS]);
    });
    queueScenerySprites(this);
    this.queueSheet(HEDGEHOG_OPT_SHEET);
    this.queueSheet(HEDGEHOG_CURL_SHEET);
    this.queueSheet(HEDGEHOG_REACTION_SHEET);
    this.queueSheet(HEDGEHOG_FORAGE_SHEET);
    this.queueSheet(HEDGEHOG_CLIMB_SHEET);
    this.queueSheet(HEDGEHOG_WATER_SHEET);
    this.queueSheet(HEDGEHOG_SHEET);
    this.queueSheet(FOX_SHEET);
    this.queueSheet(DOG_SHEET);
    this.queueSheet(BADGER_SHEET);
    this.queueSheet(OWL_SHEET);
    this.queueSheet(MARTEN_SHEET);
    this.queueSheet(HEN_SHEET);
    this.queueSheet(ROBOT_MOWER_SHEET);
    this.queueSheet(EARTHWORM_SHEET);
    this.queueSheet(GROUND_BEETLE_SOFT_SHEET);
    this.queueSheet(WOODLOUSE_SHEET);
    this.queueSheet(GARDEN_SNAIL_SHEET);
    this.queueSheet(DORMOUSE_SHEET);
    this.queueSheet(MOTH_SHEET);
    this.queueSheet(WOOD_MOUSE_SHEET);
    this.queueSheet(GARDEN_SPIDER_SHEET);
    this.queueSheet(CAT_SHEET);
    this.queueSheet(EARWIG_SHEET);
    this.queueSheet(BLACKBIRD_SHEET);
    this.queueSheet(SPARROW_SHEET);
    this.queueSheet(CATERPILLAR_SHEET);
    this.queueSheet(LIZARD_SHEET);
    this.queueSheet(BAT_SHEET);
    this.queueSheet(COMMON_TOAD_SHEET);
    this.queueSheet(BOMBARDIER_SHEET);
    this.queueSheet(LADYBIRD_SHEET);
    this.queueSheet(BLACK_ANT_SHEET);
    this.queueSheet(DUNG_BEETLE_SHEET);
    this.queueSheet(BURYING_BEETLE_SHEET);
    this.queueSheet(MILLIPEDE_SHEET);
  }

  public create(): void {
    document.getElementById('loading')?.remove();
    generateProceduralAssets(this);
    registerProceduralAnimations(this);

    if (!this.textures.exists(HEDGEHOG_OPT_SHEET.key) && !this.textures.exists(HEDGEHOG_SHEET.key)) {
      console.warn(
        '[ART] Weder v5- noch v4-Igel-Spritesheet geladen – Fallback auf prozedurales Legacy-Sprite aktiv.'
      );
    }

    const requested = new URLSearchParams(window.location.search).get('scene');
    if (
      requested === 'forage' ||
      requested === 'barriers' ||
      requested === 'water' ||
      requested === 'predator-owl' ||
      requested === 'predator-fox' ||
      requested === 'predator-badger'
    ) {
      this.scene.start(SCENE_KEYS.REFERENCE, { mode: requested });
      return;
    }
    if (import.meta.env.DEV && requested === 'editor') {
      this.scene.start(SCENE_KEYS.GAME);
      return;
    }
    if (requested === 'showcase') {
      this.scene.start(SCENE_KEYS.SHOWCASE);
      return;
    }
    this.scene.start(requested === 'reference' ? SCENE_KEYS.REFERENCE : SCENE_KEYS.MENU);
  }

  private queueSheet(sheet: SpriteSheetSpec): void {
    const [pngUrl, jsonUrl] = resolveAsepriteFiles(sheet.files);
    if (pngUrl && jsonUrl && !this.textures.exists(sheet.key)) {
      this.load.aseprite(sheet.key, pngUrl, jsonUrl);
    }
  }
}
