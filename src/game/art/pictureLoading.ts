import * as Phaser from 'phaser';
import type { PictureReply, PictureRequest } from '../workers/pictures.worker';

type WebGL = Phaser.Renderer.WebGL.WebGLRenderer;
type Texture = Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;

interface PictureFile {
  data: HTMLImageElement;
  /** Counts down from the loader's maxRetries. */
  retryAttempts: number;
  loadImage(): void;
}

/** In pixels. Smaller pictures are unpacked faster than they are sent back and forth. */
const LARGE = 100_000;
/** So many pictures are unpacked at once. The largest takes 18 MB until the graphics card has it. */
const AT_ONCE = 6;

/** Unpacks pictures on another processor core, if there is one for it. */
let worker: Worker | null = null;
let webgl: WebGL | undefined;
const underway = new Map<number, { picture: HTMLImageElement; done: () => void }>();
const queue: (() => void)[] = [];
/** Pictures that already are on the graphics card by the time Phaser wants to put them there. */
const uploaded = new WeakMap<object, Texture>();
let requests = 0;
let gently = false;

/** From now on someone is playing: large pictures go to the graphics card strip by strip, one for every frame. */
export function unpackGently(): void {
  gently = true;
}

/**
 * A browser unpacks an <img> only when it goes to the graphics card, and the game stands still meanwhile: up to
 * 0.1 s on a PC and several times that on a phone. This does it beforehand. `done` is called in any case.
 */
function unpack(picture: HTMLImageElement, done: () => void): void {
  if (!worker) return done();
  if (underway.size >= AT_ONCE) { queue.push(() => unpack(picture, done)); return; }
  const id = ++requests;
  underway.set(id, { picture, done });
  worker.postMessage({ id, url: picture.src } satisfies PictureRequest);
}

async function receive({ id, strips }: PictureReply): Promise<void> {
  const { picture, done } = underway.get(id)!;
  if (strips.length) {
    const texture = webgl!.createTextureFromSource(null as never, picture.width, picture.height, Phaser.ScaleModes.DEFAULT);
    // The phone may take the graphics memory away while the game is in the background. Then this is needed again.
    texture!.pixels = picture;
    let y = 0;
    for (const strip of strips) {
      if (gently) await new Promise(requestAnimationFrame);
      upload(texture!, strip, y);
      y += strip.height;
      strip.close();
    }
    uploaded.set(picture, texture!);
  }
  underway.delete(id);
  done();
  queue.shift()?.();
}

function upload(texture: Texture, strip: ImageBitmap, y: number): void {
  const { gl } = webgl!;
  webgl!.glTextureUnits.bind(texture, 0);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip);
}

/**
 * Pictures are loaded as plain image elements (`imageLoadType` in main.ts). Unlike Phaser's own requests these
 * are not tried again when the connection drops for a moment, which is an everyday thing on the road.
 * To be called before the game is created.
 */
export function preparePictureLoading(): void {
  const file = Phaser.Loader.FileTypes.ImageFile.prototype as unknown as PictureFile;
  const load = file.loadImage;
  file.loadImage = function (this: PictureFile) {
    load.call(this);
    const picture = this.data, { onload: done, onerror: giveUp } = picture;
    picture.onload = event => {
      if (picture.width * picture.height >= LARGE) unpack(picture, () => done?.call(picture, event));
      else done?.call(picture, event);
    };
    picture.onerror = (...args) => {
      if (this.retryAttempts-- > 0) this.loadImage();
      else giveUp?.apply(picture, args);
    };
  };
}

/** Only Chromium does this outside the game's own thread throughout. On iPhones it might well be a detour. */
export function unpackInBackground({ renderer }: Phaser.Game): void {
  if (renderer?.type !== Phaser.WEBGL || !navigator.userAgent.includes('Chrome/')) return;
  try {
    worker = new Worker(new URL('../workers/pictures.worker.ts', import.meta.url), { type: 'module' });
  } catch { return; }
  worker.onmessage = ({ data }: MessageEvent<PictureReply>) => void receive(data);
  worker.onerror = () => {
    worker?.terminate();
    worker = null;
    for (const id of [...underway.keys()]) void receive({ id, strips: [] });
  };
  webgl = renderer as WebGL;
  const create = webgl.createTexture2D.bind(webgl);
  webgl.createTexture2D = (...args) => {
    const picture = args[6], texture = picture && uploaded.get(picture);
    if (!texture) return create(...args);
    uploaded.delete(picture);
    return texture;
  };
}
