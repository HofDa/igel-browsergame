import type * as Phaser from 'phaser';
import { GAME_CONFIG } from './gameConfig';

/** Backing pixels per logical screen pixel. World coordinates stay at 640×360. */
export function renderResolution(): number {
  return new URLSearchParams(globalThis.location?.search).get('sprites') === '1x' ? 1 : 2;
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
