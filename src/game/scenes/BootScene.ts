import * as Phaser from 'phaser';
import { resolveAsepriteFiles } from '../art/artFiles';
import { queueScenerySprites } from '../art/scenerySprites';
import {
  HEDGEHOG_CURL_SHEET,
  HEDGEHOG_FORAGE_SHEET,
  HEDGEHOG_OPT_SHEET,
  HEDGEHOG_REACTION_SHEET,
  HEDGEHOG_SHEET,
  type SpriteSheetSpec
} from '../art/artManifest';
import {
  generateProceduralAssets,
  registerProceduralAnimations
} from '../assets/ProceduralAssetGenerator';
import { SCENE_KEYS } from './SceneEvents';

/**
 * Loads delivered external pixel-art spritesheets (optimized v5 + original v4 reference)
 * and initializes remaining procedural assets before transitioning to MenuScene or ReferenceGardenScene.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  public preload(): void {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.error(`[ART] Fehler beim Laden von "${file.key}" (${file.url})`);
    });
    queueScenerySprites(this);
    this.queueSheet(HEDGEHOG_OPT_SHEET);
    this.queueSheet(HEDGEHOG_CURL_SHEET);
    this.queueSheet(HEDGEHOG_REACTION_SHEET);
    this.queueSheet(HEDGEHOG_FORAGE_SHEET);
    this.queueSheet(HEDGEHOG_SHEET);
  }

  public create(): void {
    generateProceduralAssets(this);
    registerProceduralAnimations(this);

    if (!this.textures.exists(HEDGEHOG_OPT_SHEET.key) && !this.textures.exists(HEDGEHOG_SHEET.key)) {
      console.warn(
        '[ART] Weder v5- noch v4-Igel-Spritesheet geladen – Fallback auf prozedurales Legacy-Sprite aktiv.'
      );
    }

    // Art-Pipeline-Referenzszene (?scene=reference) & Nahrungssuche-Prototyp (?scene=forage)
    const requested = new URLSearchParams(window.location.search).get('scene');
    if (requested === 'forage' || requested === 'barriers' || requested === 'water' || requested === 'predator-owl' ||
        requested === 'predator-fox' || requested === 'predator-badger') {
      this.scene.start(SCENE_KEYS.REFERENCE, { mode: requested });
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
