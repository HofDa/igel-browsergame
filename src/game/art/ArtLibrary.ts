import * as Phaser from 'phaser';
import {
  ASSET_PACKAGES,
  GROUND_DETAIL_TILESET,
  GROUND_TILESET,
  PROPS_ATLAS,
  PROP_SPECS,
  SPRITE_SHEETS,
  type AssetPackage,
  type SpriteSheetSpec
} from './artManifest';
import { resolveArtFile, resolveAsepriteFiles } from './artFiles';
import {
  atlasResolution,
  validateAsepriteData,
  validateAtlasFrames,
  validateSpritePixels,
  validateTilesetImage,
  type AsepriteData,
  type PixelFrameRect
} from './assetValidation';
import { flattenPalette } from './artDirection';

export type PackageState = 'missing' | 'queued' | 'loaded' | 'failed';

export interface PackageStatus {
  pkg: AssetPackage;
  state: PackageState;
  missingFiles: string[];
}

/**
 * Lädt alle Manifest-Pakete, die als Datei vorliegen, und führt Buch über fehlende.
 * Fehlende Pakete werden nicht ersetzt, sondern von der Szene als Greybox dargestellt.
 */
export class ArtLibrary {
  private readonly statuses = new Map<string, PackageStatus>();
  private issues: string[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** In `preload()` aufrufen. */
  public queueAll(): void {
    const load = this.scene.load;

    for (const pkg of ASSET_PACKAGES) {
      const [pngUrl, jsonUrl] = pkg.kind === 'aseprite' ? resolveAsepriteFiles(pkg.files) : [
        resolveArtFile(pkg.files.png), pkg.files.json ? resolveArtFile(pkg.files.json) : null
      ];
      const missingFiles: string[] = [];
      if (!pngUrl) missingFiles.push(pkg.files.png);
      if (pkg.files.json && !jsonUrl) missingFiles.push(pkg.files.json);

      if (missingFiles.length > 0 || !pngUrl) {
        this.statuses.set(pkg.key, { pkg, state: 'missing', missingFiles });
        continue;
      }

      this.statuses.set(pkg.key, { pkg, state: 'queued', missingFiles: [] });
      if (this.scene.textures.exists(pkg.key)) continue;

      if (pkg.kind === 'tileset') {
        load.image(pkg.key, pngUrl);
      } else if (pkg.kind === 'aseprite' && jsonUrl) {
        load.aseprite(pkg.key, pngUrl, jsonUrl);
      } else if (pkg.kind === 'atlas' && jsonUrl) {
        load.atlas(pkg.key, pngUrl, jsonUrl);
      }
    }

    load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      const status = this.statuses.get(file.key);
      if (status) status.state = 'failed';
    });
  }

  /** In `create()` aufrufen: übernimmt erfolgreich geladene Pakete. */
  public finalize(): void {
    for (const status of this.statuses.values()) {
      if (status.state === 'queued') {
        status.state = this.scene.textures.exists(status.pkg.key) ? 'loaded' : 'failed';
      }
    }

    this.issues = this.validateLoaded();
    if (this.issues.length > 0) {
      console.warn(`[ART] ${this.issues.length} Hinweise zu gelieferten Assets:`, this.issues);
    }

    const missing = [...this.statuses.values()].filter((s) => s.state !== 'loaded');
    if (missing.length > 0) {
      console.info(
        `[ART] ${missing.length}/${this.statuses.size} Asset-Pakete fehlen – Greybox aktiv:`,
        missing.map((s) => `${s.pkg.label} (${s.state}: ${s.missingFiles.join(', ') || s.pkg.files.png})`)
      );
    }
  }

  public isLoaded(key: string): boolean {
    return this.statuses.get(key)?.state === 'loaded';
  }

  public hasPropFrame(frameId: string): boolean {
    return this.isLoaded(PROPS_ATLAS.key) && this.scene.textures.get(PROPS_ATLAS.key).has(frameId);
  }

  public getStatuses(): PackageStatus[] {
    return [...this.statuses.values()];
  }

  public getIssues(): string[] {
    return [...this.issues];
  }

  /** Validiert ein optional separat versioniertes Spritesheet (z. B. `HEDGEHOG_OPT_SHEET`). */
  public validateExternalSheet(sheet: SpriteSheetSpec): string[] {
    if (!this.scene.textures.exists(sheet.key)) return [];
    const data = this.scene.cache.json.get(sheet.key) as AsepriteData | undefined;
    return [
      ...validateAsepriteData(data, sheet),
      ...this.validatePixels(sheet.key, data, sheet.anchor.y, sheet.groundTolerance ?? 0)
    ];
  }

  private validateLoaded(): string[] {
    const issues: string[] = [];
    const textures = this.scene.textures;

    for (const tileset of [GROUND_TILESET, GROUND_DETAIL_TILESET]) {
      if (!this.isLoaded(tileset.key)) continue;
      const img = textures.get(tileset.key).getSourceImage() as { width: number; height: number };
      issues.push(...validateTilesetImage(tileset.key, img, tileset));
    }

    for (const sheet of SPRITE_SHEETS) {
      if (!this.isLoaded(sheet.key)) continue;
      const data = this.scene.cache.json.get(sheet.key) as AsepriteData | undefined;
      issues.push(...validateAsepriteData(data, sheet));
      issues.push(...this.validatePixels(sheet.key, data, sheet.anchor.y, sheet.groundTolerance ?? 0));
    }

    if (this.isLoaded(PROPS_ATLAS.key)) {
      const atlas = textures.get(PROPS_ATLAS.key);
      issues.push(
        ...validateAtlasFrames(PROPS_ATLAS.key, PROP_SPECS, (id) => {
          if (!atlas.has(id)) return null;
          const frame = atlas.get(id);
          return { width: frame.realWidth, height: frame.realHeight };
        })
      );
    }
    return issues;
  }

  private validatePixels(
    key: string,
    data: AsepriteData | undefined,
    anchorY: number,
    groundTolerance: number
  ): string[] {
    if (!data?.frames || typeof document === 'undefined') return [];
    const source = this.scene.textures.get(key).getSourceImage() as CanvasImageSource & {
      width: number;
      height: number;
    };
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

    const entries = Array.isArray(data.frames)
      ? data.frames.map((f, i) => [String(i), f] as const)
      : Object.entries(data.frames);
    const rects: PixelFrameRect[] = entries.flatMap(([name, f]) => {
      const r = f.frame;
      return r ? [{ name, ...r, sourceX: f.spriteSourceSize?.x, sourceY: f.spriteSourceSize?.y,
        sourceWidth: f.sourceSize?.w, sourceHeight: f.sourceSize?.h }] : [];
    });
    const palette = new Set(flattenPalette().map((c) => parseInt(c.hex.slice(1), 16)));
    const resolution = atlasResolution(data);
    // A finer one-texel outline can end just above the original ground pixel.
    return validateSpritePixels(key, pixels, canvas.width, rects, palette,
      anchorY * resolution - (resolution - 1), groundTolerance * resolution + 2 * (resolution - 1), resolution);
  }
}
