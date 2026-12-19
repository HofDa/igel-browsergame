import type * as Phaser from 'phaser';
import { isPainted } from './lateSheets';

/**
 * One frame as a picture for the page (HUD coin, story cards, editor library). The animal sheets are cut to
 * their drawn pixels, so the frame is put back into its full size to keep every portrait where it was.
 */
export function framePicture(textures: Phaser.Textures.TextureManager, key: string, name?: string | number): string {
  const frame = textures.getFrame(key, name);
  if (!frame || !isPainted(frame)) return '';
  const canvas = document.createElement('canvas');
  canvas.width = frame.realWidth;
  canvas.height = frame.realHeight;
  // The picture is read back at once, which is slow from a canvas on the graphics card.
  drawWholeFrame(canvas.getContext('2d', { willReadFrequently: true })!, frame, canvas.width, canvas.height);
  return canvas.toDataURL();
}

/** Draws a frame, including its cut-off transparent border, into a box of the given size. */
export function drawWholeFrame(ctx: CanvasRenderingContext2D, frame: Phaser.Textures.Frame, width: number, height: number): void {
  const sx = width / frame.realWidth, sy = height / frame.realHeight;
  ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
    frame.x * sx, frame.y * sy, frame.cutWidth * sx, frame.cutHeight * sy);
}
