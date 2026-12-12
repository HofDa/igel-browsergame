import type * as Phaser from 'phaser';
import { GAME_CONFIG } from './gameConfig';

let resolution: number | null = null;

/** Backing pixels per logical screen pixel. World coordinates stay at 640×360. */
export function renderResolution(): number {
  resolution ??= new URLSearchParams(globalThis.location?.search).get('sprites') === '1x' ? 1 : 2;
  return resolution;
}

/** Rounds a world coordinate to the backing-pixel grid: half steps at 2×, so slow movement glides. */
export function snapToScreenPixel(value: number): number {
  const scale = renderResolution();
  return Math.round(value * scale) / scale;
}

export function configureLogicalCamera(camera: Phaser.Cameras.Scene2D.Camera): void {
  const { baseWidth, baseHeight } = GAME_CONFIG.display;
  camera.setZoom(camera.width / baseWidth);
  camera.centerOn(baseWidth / 2, baseHeight / 2);
}

/** Draw coordinates for objects pinned with scrollFactor zero on a following camera. */
export function fixedScreenOffset(camera: Phaser.Cameras.Scene2D.Camera): { x: number; y: number } {
  return { x: (camera.width - camera.displayWidth) / 2, y: (camera.height - camera.displayHeight) / 2 };
}
