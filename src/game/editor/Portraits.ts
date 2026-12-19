import type Phaser from 'phaser';
import { isPainted } from '../art/lateSheets';
import { restFrame, sheets, type Placement } from './Encounters';

const cache = new Map<string, string | undefined>();

/** A square, tightly cropped picture of an animal (resting, facing south-west) or a scenery sprite, as a data URL. */
export function portrait(scene: Phaser.Scene, id: string): string | undefined {
  if (cache.has(id)) return cache.get(id);
  const sheet = sheets.get(id), key = sheet?.key ?? id;
  if (!scene.textures.exists(key)) return undefined;
  const frame = scene.textures.getFrame(key, sheet ? restFrame(scene, sheet) : undefined);
  // Not remembered, because some sheets arrive after the game has started.
  if (!isPainted(frame)) return undefined;
  const source = frame.source.image as CanvasImageSource;
  const work = document.createElement('canvas');
  work.width = frame.cutWidth;
  work.height = frame.cutHeight;
  const ctx = work.getContext('2d', {willReadFrequently: true})!;
  ctx.drawImage(source, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, frame.cutWidth, frame.cutHeight);
  const {data} = ctx.getImageData(0, 0, work.width, work.height);
  let left = work.width, top = work.height, right = -1, bottom = -1;
  for (let y = 0; y < work.height; y++) for (let x = 0; x < work.width; x++) {
    if (data[(y * work.width + x) * 4 + 3]! < 40) continue;
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  let url: string | undefined;
  if (right >= 0) {
    const w = right - left + 1, h = bottom - top + 1, size = Math.max(w, h) + 4;
    const out = document.createElement('canvas');
    out.width = out.height = size;
    out.getContext('2d')!.drawImage(work, left, top, w, h, (size - w) >> 1, (size - h) >> 1, w, h);
    url = out.toDataURL();
  }
  cache.set(id, url);
  return url;
}

/** The ground footprint that blocks the hedgehog for solid scenery, centred under the placement. */
export function footprint(p: Placement, displayWidth: number, displayHeight: number) {
  const width = Math.max(8, Math.round(displayWidth * .6));
  const height = Math.round(Math.min(22, Math.max(8, displayHeight * .18)));
  return {x: Math.round(p.x - width / 2), y: Math.round(p.y - height), width, height};
}
