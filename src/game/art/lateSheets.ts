import type * as Phaser from 'phaser';
import { resolveArtFile } from './artFiles';
import { cutSheet, sizeOf, type PictureSheet } from './sheetTables';

type WebGL = Phaser.Renderer.WebGL.WebGLRenderer;

/** A picture that did not arrive is asked for again after this time, for as long as it takes. */
const RETRY_MS = 8000;

/**
 * The big animals and most of the landscape are far down the road, but their pictures are two thirds of all there is
 * to load. So a game may begin without them: they stand in their places, and the animals know all their movements,
 * only nobody can see them yet.
 */
const awaited = new Set<string>();
const audience: (() => void)[] = [];

/** Whether the picture of a frame is there. The frame itself is, as soon as the texture exists. */
export const isPainted = ({ source }: Phaser.Textures.Frame): boolean => !source.isGLTexture;
/** Whether every animal of the game can be seen, and the land they live in. */
export const isCastComplete = (): boolean => awaited.size === 0;
export const castComplete = (): Promise<void> => new Promise(go => { if (awaited.size) audience.push(go); else go(); });

/** For create(): everything that is still to come takes its place. */
export function announce(scene: Phaser.Scene, sheets: readonly PictureSheet[]): void {
  const { textures } = scene, renderer = scene.sys.renderer as WebGL, { gl } = renderer;
  for (const sheet of sheets) {
    if (textures.exists(sheet.key)) continue;
    // A single transparent pixel that claims to be as large as the picture, so that all frames fit.
    const blank = renderer.createTexture2D(0, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.RGBA, undefined, 1, 1);
    const { w, h } = sizeOf(sheet);
    blank.width = w;
    blank.height = h;
    cutSheet(scene, sheet, textures.addAtlas(sheet.key, blank as never, { frames: {} })!);
    awaited.add(sheet.key);
  }
}

/** For the time after: queues the pictures in the given order. The scene has to start its loader. */
export function queuePictures(scene: Phaser.Scene, sheets: readonly PictureSheet[]): void {
  const { load, time } = scene;
  for (const sheet of sheets) {
    const png = resolveArtFile(sheet.files.png);
    if (!awaited.has(sheet.key) || !png) continue;
    const arriving = `arriving-${sheet.key}`;
    const failed = (file: Phaser.Loader.File) => {
      if (file.key !== arriving) return;
      load.off('loaderror', failed);
      load.off(`filecomplete-image-${arriving}`, arrived);
      time.delayedCall(RETRY_MS, () => {
        queuePictures(scene, [sheet]);
        load.start();
      });
    };
    const arrived = () => {
      load.off('loaderror', failed);
      paint(scene.textures, sheet.key, arriving);
    };
    load.on('loaderror', failed);
    load.once(`filecomplete-image-${arriving}`, arrived);
    load.image(arriving, png);
  }
}

/** Puts a picture that came under another name where its sheet has been waiting for it. */
function paint(textures: Phaser.Textures.TextureManager, key: string, arriving: string): void {
  const place = textures.get(key).source[0]!, picture = textures.get(arriving).source[0]!;
  (place.renderer as WebGL).deleteTexture(place.glTexture!);
  Object.assign(place, { source: picture.source, image: picture.image, glTexture: picture.glTexture, isGLTexture: false });
  // It lives on under the other name.
  picture.glTexture = null;
  textures.remove(arriving);
  awaited.delete(key);
  if (!awaited.size) for (const go of audience.splice(0)) go();
}
