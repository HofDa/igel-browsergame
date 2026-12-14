import type Phaser from 'phaser';
import type { WorldRect } from '../config/worldData';

type Object2D = Phaser.GameObjects.GameObject;
type Camera = Phaser.Cameras.Scene2D.Camera;

// Phaser Graphics have no intrinsic bounds. Register only drawings with known world extents.
const bounds = new WeakMap<Object2D, WorldRect>();

export function boundDrawing(object: Object2D, rect: WorldRect, margin = 24): void {
  bounds.set(object, {
    x: rect.x - margin, y: rect.y - margin,
    width: rect.width + 2 * margin, height: rect.height + 2 * margin
  });
}

function inView(child: Object2D, left: number, top: number, right: number, bottom: number) {
  switch (child.type) {
    case 'Image':
    case 'Sprite':
    case 'Text':
    case 'Ellipse':
    case 'Rectangle': {
      const o = child as Phaser.GameObjects.Image;
      if (o.rotation || o.parentContainer || o.scrollFactorX !== 1 || o.scrollFactorY !== 1 ||
          o.scaleX <= 0 || o.scaleY <= 0) return true;
      const x = o.x - o.displayOriginX * o.scaleX;
      const y = o.y - o.displayOriginY * o.scaleY;
      return x < right && y < bottom && x + o.width * o.scaleX > left && y + o.height * o.scaleY > top;
    }
    default: {
      const r = bounds.get(child);
      return !r || (r.x < right && r.y < bottom && r.x + r.width > left && r.y + r.height > top);
    }
  }
}

/** Phaser calls this after camera.preRender, separately for the player and coop cameras.
 * Keep simulation and global visibility intact, including objects visible in just one camera. */
export function gardenVisibleChildren(children: Object2D[], camera: Camera): Object2D[] {
  const view = camera.worldView;
  if ('rotation' in camera && camera.rotation) return children.filter(child => child.willRender(camera));
  // Allow for subpixel rounding and camera shake at the edge of the viewport.
  const pad = 12;
  const left = view.x - pad, top = view.y - pad;
  const right = view.right + pad, bottom = view.bottom + pad;
  return children.filter(child => child.willRender(camera) && inView(child, left, top, right, bottom));
}
