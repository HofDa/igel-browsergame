import * as Phaser from 'phaser';
import type { WorldRect } from '../config/worldData';
import { atOnce } from '../steps';
import { SharedPage, upright } from './SharedPage';

type Object2D = Phaser.GameObjects.GameObject;
type Camera = Phaser.Cameras.Scene2D.Camera;

// Phaser Graphics have no intrinsic bounds. Register drawings that will be redrawn within known world extents.
const bounds = new WeakMap<Object2D, WorldRect>();

export function boundDrawing(object: Object2D, rect: WorldRect, margin = 24): void {
  bounds.set(object, {
    x: rect.x - margin, y: rect.y - margin,
    width: rect.width + 2 * margin, height: rect.height + 2 * margin
  });
}

/** Plain pictures and shapes have an extent of their own, as long as nothing turns them or ties them to the screen. */
function plain(child: Object2D): child is Phaser.GameObjects.Image {
  switch (child.type) {
    case 'Image':
    case 'Sprite':
    case 'Text':
    case 'Ellipse':
    case 'Arc':
    case 'Rectangle': {
      const o = child as Phaser.GameObjects.Image;
      return !(o.rotation || o.parentContainer || o.scrollFactorX !== 1 || o.scrollFactorY !== 1 ||
        o.scaleX <= 0 || o.scaleY <= 0);
    }
    default:
      return false;
  }
}

/** Width of a strip of scenery in world pixels. */
const STRIP = 512;
/** Anything wider, or without a known extent, is looked at for every frame. */
const WIDEST = 1024;
/** Allows for subpixel rounding and camera shake at the edge of the viewport. */
const PAD = 12;
/** Trees may sway and beetles stray by this much from where they have been filed. */
const ROOM = 64;

interface Thing {
  readonly object: Object2D;
  /** Things at the same depth are drawn in the order they came into the world. */
  age: number;
  depth: number;
  /** The list it waits in while it is part of the scenery. */
  list?: { thing: Thing }[];
}

interface FixedThing { thing: Thing; left: number; top: number; right: number; bottom: number }

/**
 * Decides what a camera draws. Trees, hedges, walls and flowers of the whole journey never move, and
 * sorting and checking thousands of them for every frame is more than a phone can do. They leave
 * Phaser's display list and wait in strips along the way; only the strips around a camera are looked
 * at, together with everything that lives in the display list as usual.
 * Simulation and visibility stay untouched, and every camera sees its own part of the world.
 */
export class Scenery {
  private readonly strips: FixedThing[][] = [];
  private readonly wide: { thing: Thing }[] = [];
  /** Collision bodies that are never drawn. They only wait to be destroyed with the scene. */
  private readonly unseen: Object2D[] = [];
  private readonly things = new WeakMap<Object2D, Thing>();
  private readonly page: SharedPage;
  private born = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const { events, displayList } = scene.sys;
    this.page = new SharedPage(scene);
    const born = (object: Object2D) => {
      this.thing(object).age = ++this.born;
      this.page.watch(object);
    };
    events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, born);
    events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, born);
      for (const object of this.everything()) object.destroy();
      for (const object of this.unseen) object.destroy();
    });
    scene.cameras.getVisibleChildren = (children, camera) => this.visible(children as Object2D[], camera as Camera);
    // Only what is in view needs an order, and visible() takes care of that.
    displayList.depthSort = () => {};
  }

  /** Takes over whatever `build` adds to the scene. It must stay where it is, but may fade, hide or go. */
  adopt<T>(build: () => T): T {
    return atOnce(this.adoptInSteps((function* () { return build(); })()));
  }

  /** The same for something that is built bit by bit. Nothing else may come into the scene meanwhile. */
  *adoptInSteps<T>(build: Generator<void, T>): Generator<void, T> {
    const { displayList } = this.scene.sys;
    const before = new Set(displayList.list);
    const built = yield* build;
    const live: Object2D[] = [];
    for (const object of displayList.list as Object2D[]) {
      const hiddenBody = object.body && !(object as Phaser.GameObjects.Rectangle).visible;
      // Animated things and particles need Phaser's update list, which they leave with the display list.
      if (before.has(object) || 'preUpdate' in object || (object.body && !hiddenBody)) live.push(object);
      else if (hiddenBody) this.unseen.push(object);
      else this.file(object);
    }
    // Thousands at once: take them out in one go instead of searching the list for each.
    for (const object of displayList.list as Object2D[]) object.displayList = null as never;
    displayList.list = live as never;
    for (const object of live) object.displayList = displayList;
    return built;
  }

  /** Leaves things where they are until `wake`, like any other scenery. They may stray a little and change their looks. */
  rest(objects: readonly Object2D[]): void {
    const { displayList } = this.scene.sys;
    for (const object of objects) {
      const at = displayList.list.indexOf(object);
      if (at < 0) continue;
      displayList.list.splice(at, 1);
      object.displayList = null as never;
      this.file(object);
    }
  }

  wake(objects: readonly Object2D[]): void {
    const { displayList } = this.scene.sys;
    for (const object of objects) {
      const { list } = this.thing(object), at = list?.findIndex(({ thing }) => thing.object === object) ?? -1;
      if (at < 0) continue;
      list!.splice(at, 1);
      displayList.list.push(object);
      object.displayList = displayList;
    }
  }

  /** The number of things that are part of the scenery. */
  get size(): number {
    return this.wide.length + this.unseen.length + this.strips.reduce((n, strip) => n + (strip?.length ?? 0), 0);
  }

  /** Everything that could be drawn, in no particular order. */
  everything(): Object2D[] {
    return [...this.wide, ...this.strips.flatMap(strip => strip ?? [])].map(({ thing }) => thing.object);
  }

  /** Phaser calls this after camera.preRender, separately for the player and coop cameras. */
  visible(children: readonly Object2D[], camera: Camera): Object2D[] {
    const { page } = this, view = camera.worldView;
    const turned = 'rotation' in camera && !!camera.rotation;
    const left = turned ? -Infinity : view.x - PAD, right = turned ? Infinity : view.right + PAD;
    const top = turned ? -Infinity : view.y - PAD, bottom = turned ? Infinity : view.bottom + PAD;
    const shown: Thing[] = [];
    const look = (object: Object2D, thing?: Thing) => {
      if (!object.willRender(camera) || !inView(object, page, left, top, right, bottom)) return;
      thing ??= this.thing(object);
      thing.depth = (object as Phaser.GameObjects.Image).depth;
      shown.push(thing);
    };
    page.begin();
    for (const child of children) look(child);
    let gone = 0;
    for (const { thing } of this.wide) {
      if (thing.object.scene) look(thing.object, thing);
      else gone++;
    }
    if (gone) sweep(this.wide);
    const last = Math.min(this.strips.length - 1, Math.floor(right / STRIP));
    for (let i = Math.max(0, Math.floor((left - WIDEST) / STRIP)); i <= last; i++) {
      const strip = this.strips[i];
      if (!strip) continue;
      gone = 0;
      for (const fixed of strip) {
        if (fixed.left >= right || fixed.right <= left || fixed.top >= bottom || fixed.bottom <= top) continue;
        const { thing } = fixed;
        if (thing.object.scene) look(thing.object, thing);
        else gone++;
      }
      if (gone) sweep(strip);
    }
    shown.sort((a, b) => a.depth - b.depth || a.age - b.age);
    const pictures = shown.map(thing => page.of(thing.object));
    page.end();
    return pictures;
  }

  private thing(object: Object2D): Thing {
    let thing = this.things.get(object);
    if (!thing) this.things.set(object, thing = { object, age: 0, depth: 0 });
    return thing;
  }

  /** Each thing is filed under its left edge; looking WIDEST further back finds all that reach into view. */
  private file(object: Object2D): void {
    this.page.finished(object);
    const thing = this.thing(object);
    const extent = plain(object) ? {
      x: object.x - object.displayOriginX * object.scaleX, width: object.width * object.scaleX,
      y: object.y - object.displayOriginY * object.scaleY, height: object.height * object.scaleY
    } : bounds.get(object);
    if (!extent || extent.width > WIDEST - 2 * ROOM || extent.x < 0) {
      thing.list = this.wide;
      this.wide.push({ thing });
      return;
    }
    const strip = this.strips[Math.floor(extent.x / STRIP)] ??= [];
    thing.list = strip;
    strip.push({
      thing, left: extent.x - ROOM, right: extent.x + extent.width + ROOM,
      top: extent.y - ROOM, bottom: extent.y + extent.height + ROOM
    });
  }
}

function inView(child: Object2D, page: SharedPage, left: number, top: number, right: number, bottom: number): boolean {
  if (plain(child)) {
    const x = child.x - child.displayOriginX * child.scaleX;
    const y = child.y - child.displayOriginY * child.scaleY;
    return x < right && y < bottom && x + child.width * child.scaleX > left && y + child.height * child.scaleY > top;
  }
  // Many drawings are wiped and only filled when something happens.
  if (child.type === 'Graphics' && !(child as unknown as { commandBuffer: unknown[] }).commandBuffer.length) return false;
  const r = bounds.get(child);
  if (r && !(r.x < right && r.y < bottom && r.x + r.width > left && r.y + r.height > top)) return false;
  // A finished drawing tells itself where it has ink.
  const ink = upright(child) ? page.ink(child) : undefined;
  if (!ink) return true;
  const { x, y } = child as Phaser.GameObjects.Graphics;
  return x + ink.left < right && y + ink.top < bottom && x + ink.right > left && y + ink.bottom > top;
}

/** Drops whatever was destroyed in the meantime; a destroyed object no longer knows its scene. */
function sweep(list: { thing: Thing }[]): void {
  list.splice(0, list.length, ...list.filter(({ thing }) => thing.object.scene));
}
