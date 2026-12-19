import * as Phaser from 'phaser';
import { inkOfCommands, inkOfOutline, type Ink } from '../art/drawingInk';
import { Skyline } from '../art/Skyline';
import { ATLAS_KEYS } from '../assets/AssetRegistry';
import { renderResolution } from '../config/renderResolution';

type Object2D = Phaser.GameObjects.GameObject;
type Drawing = Phaser.GameObjects.Graphics;
type Shape = Phaser.GameObjects.Ellipse;

/** The page has room for several screens full of fences, hedges and plants. */
const PAGE = { width: 1024, height: 2048 };
/** Free pixels around each picture, so that none shows at the edge of another. */
const GAP = 2;
/** Pictures larger than this stay where they are. */
const LARGEST = 360;
/** A drawing that looked the same this many times is finished. */
const REST = 30;
/** A full page is wiped and starts over, but never more often than this many looks. */
const PATIENCE = 60;

interface Print { page: number; picture: Phaser.GameObjects.Image; dx: number; dy: number }

/** Drawings whose parts do not overlap. */
const flat = new WeakSet<Object2D>();

/** Tells that no part of a drawing covers another, so that it looks the same as a picture of it while it fades. */
export function drawnFlat<T extends Object2D>(drawing: T): T {
  flat.add(drawing);
  return drawing;
}

/** What is known about a drawing. */
interface Sheet {
  /** When it last changed, counted in looks. */
  changed: number;
  /** Tells an altered drawing from an untouched one. */
  content: unknown;
  ink?: Ink;
  print?: Print;
}

/**
 * One picture page for everything small that stands still.
 *
 * Fences, hedges and shadows are drawings made of hundreds of lines and rectangles, which the graphics
 * chip would be told anew for every frame. Each is printed once, at the resolution of the screen, and
 * shown as a picture from then on. Whatever changes goes back to being drawn until it rests again.
 *
 * Plants, trees and posts move onto the same page as soon as they come into view. A phone draws all
 * neighbours from one page in one go, but has to start over for every change of texture.
 */
export class SharedPage {
  private readonly sheets = new WeakMap<Object2D, Sheet>();
  private readonly free = new Skyline(PAGE.width, PAGE.height);
  private readonly page?: Phaser.Textures.DynamicTexture;
  /** Frames that show their copy on the page at present, with the source they came from. */
  private readonly guests = new Map<Phaser.Textures.Frame, Phaser.Textures.TextureSource>();
  /** Frames whose copy is not on the page before end(). */
  private arrivals: { frame: Phaser.Textures.Frame; copy: Phaser.Textures.Frame }[] = [];
  private looks = 0;
  private pages = 0;
  private wiped = -PATIENCE;
  private full = false;
  private unpainted = false;

  constructor(private readonly scene: Phaser.Scene) {
    const { renderer, textures, events } = scene.sys;
    if (renderer.type !== Phaser.WEBGL) return;
    const page = textures.addDynamicTexture('shared-page', PAGE.width, PAGE.height);
    if (!page) return;
    page.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.page = page;
    // A phone may take the graphics memory away from a game in the background. The page comes back empty.
    const wipe = () => this.wipe();
    renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, wipe);
    events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, wipe);
      this.dismiss();
      textures.remove(page);
    });
  }

  /** Keeps an eye on a drawing from the moment it enters the world. */
  watch(object: Object2D): void {
    if (!drawn(object) || this.sheets.has(object)) return;
    const sheet: Sheet = { changed: this.looks, content: undefined };
    this.sheets.set(object, sheet);
    if (object.type !== 'Graphics') return;
    // Every redrawing starts with clear(); anything merely added shows in the number of commands.
    const drawing = object as Drawing;
    const { clear } = drawing;
    drawing.clear = () => {
      sheet.changed = this.looks;
      return clear.call(drawing);
    };
  }

  /** Tells that a drawing is complete, so it need not prove itself first. */
  finished(object: Object2D): void {
    const sheet = this.sheets.get(object);
    if (sheet) Object.assign(sheet, { content: contentOf(object), changed: this.looks - REST });
  }

  /** Where a finished drawing leaves ink, if that is known. */
  ink(object: Object2D): Ink | undefined {
    const sheet = this.resting(object);
    return sheet && (sheet.ink ??= inkOf(object));
  }

  /** Call this before choosing what one camera shows. */
  begin(): void {
    this.looks++;
    if (this.full && this.looks - this.wiped > PATIENCE) this.wipe();
  }

  /** What to show for `object`: its print, or the thing itself. */
  of(object: Object2D): Object2D {
    if (!this.page) return object;
    if (object.type === 'Image') this.invite(object as Phaser.GameObjects.Image);
    if (!drawn(object)) return object;
    const o = object as Shape, sheet = this.resting(object);
    if (!sheet || !upright(o) || o.blendMode !== Phaser.BlendModes.NORMAL) return object;
    // Where lines overlap, a faded drawing differs from a faded picture of it. A single shape has no overlaps.
    if (o.type === 'Graphics' && o.alpha !== 1 && !flat.has(o)) return object;
    if (sheet.print?.page !== this.pages) sheet.print = this.print(o, sheet.ink ??= inkOf(object));
    const { print } = sheet;
    return print ? print.picture.setPosition(o.x + print.dx, o.y + print.dy).setAlpha(o.alpha) : object;
  }

  /** Call this once everything is chosen: whatever is new gets onto the page before the camera shows it. */
  end(): void {
    if (!this.unpainted) return;
    this.unpainted = false;
    this.page!.render();
    const texture = { glTexture: { value: this.page!.source[0]!.glTexture } };
    for (const { frame, copy } of this.arrivals) {
      this.guests.set(frame, frame.source);
      // Everything but the texture on the graphics chip stays as it was, for whoever needs the original picture.
      frame.source = Object.create(frame.source, texture);
      Object.assign(frame, { u0: copy.u0, v0: copy.v0, u1: copy.u1, v1: copy.v1 });
    }
    this.arrivals = [];
  }

  private resting(object: Object2D): Sheet | undefined {
    const sheet = this.sheets.get(object);
    if (!sheet) return undefined;
    const content = contentOf(object);
    if (content !== sheet.content) {
      sheet.content = content;
      sheet.changed = this.looks;
    }
    if (this.looks - sheet.changed >= REST) return sheet;
    sheet.ink = sheet.print = undefined;
    return undefined;
  }

  private print(object: Shape, ink: Ink | undefined): Print | undefined {
    if (!ink) return undefined;
    const scale = renderResolution();
    const dx = Math.floor(ink.left * scale) / scale, dy = Math.floor(ink.top * scale) / scale;
    const frame = this.reserve(Math.ceil((ink.right - dx) * scale), Math.ceil((ink.bottom - dy) * scale));
    if (!frame) return undefined;
    this.page!.capture(object, {
      alpha: 1,
      transform: new Phaser.GameObjects.Components.TransformMatrix(
        scale, 0, 0, scale, frame.cutX - (object.x + dx) * scale, frame.cutY - (object.y + dy) * scale)
    });
    const picture = new Phaser.GameObjects.Image(this.scene, 0, 0, this.page!, frame.name);
    return { page: this.pages, picture: picture.setOrigin(0, 0).setScale(1 / scale), dx, dy };
  }

  private invite(image: Phaser.GameObjects.Image): void {
    const { frame } = image;
    if (this.guests.has(frame) || image.blendMode !== Phaser.BlendModes.NORMAL || image.isCropped || frame.trimmed) return;
    if (frame.cutWidth > LARGEST || frame.cutHeight > LARGEST || !lasting(frame.texture)) return;
    if (this.arrivals.some(arrival => arrival.frame === frame)) return;
    const copy = this.reserve(frame.cutWidth, frame.cutHeight);
    if (!copy) return;
    this.page!.stamp(frame.texture.key, frame.name, copy.cutX, copy.cutY, { originX: 0, originY: 0 });
    this.arrivals.push({ frame, copy });
  }

  /** A free frame on the page. */
  private reserve(width: number, height: number): Phaser.Textures.Frame | undefined {
    if (this.full || !(width > 0 && height > 0) || width > PAGE.width - GAP || height > PAGE.height - GAP) return undefined;
    const spot = this.free.place(width + GAP, height + GAP);
    if (!spot) {
      this.full = true;
      return undefined;
    }
    this.unpainted = true;
    return this.page!.add(`${this.pages}:${spot.x}:${spot.y}`, 0, spot.x, spot.y, width, height)!;
  }

  private wipe(): void {
    const page = this.page!;
    this.dismiss();
    page.clear();
    for (const name of page.getFrameNames()) page.remove(name);
    this.free.clear();
    this.unpainted = true;
    this.pages++;
    this.full = false;
    this.wiped = this.looks;
  }

  /** Every guest goes home to its own texture. */
  private dismiss(): void {
    for (const [frame, source] of this.guests) {
      frame.source = source;
      frame.updateUVs();
    }
    this.guests.clear();
    this.arrivals = [];
  }
}

function drawn(object: Object2D): boolean {
  return object.type === 'Graphics' || object.type === 'Ellipse' || object.type === 'Arc';
}

/** Pictures from files and the generated atlas never change. A canvas may be painted over at any time. */
function lasting(texture: Phaser.Textures.Texture): boolean {
  return texture.key === ATLAS_KEYS.PROPS || texture.source[0]!.image instanceof HTMLImageElement;
}

/** Neither turned nor stretched nor tied to the screen or to another object. */
export function upright(object: Object2D): boolean {
  const o = object as Shape;
  return !(o.rotation || o.parentContainer || o.scaleX !== 1 || o.scaleY !== 1 || o.scrollFactorX !== 1 || o.scrollFactorY !== 1);
}

/** A drawing is a list of commands that only grows until it is cleared; a shape gets a new outline whenever it changes. */
function contentOf(object: Object2D): unknown {
  return object.type === 'Graphics' ? commandsOf(object).length : (object as Shape).pathData;
}

function commandsOf(object: Object2D): readonly number[] {
  return (object as unknown as { commandBuffer: readonly number[] }).commandBuffer;
}

function inkOf(object: Object2D): Ink | undefined {
  if (object.type === 'Graphics') return inkOfCommands(commandsOf(object));
  const { pathData, isStroked, lineWidth, displayOriginX, displayOriginY } = object as Shape;
  const ink = inkOfOutline(pathData, isStroked ? lineWidth : 0);
  return {
    left: ink.left - displayOriginX, right: ink.right - displayOriginX,
    top: ink.top - displayOriginY, bottom: ink.bottom - displayOriginY
  };
}
