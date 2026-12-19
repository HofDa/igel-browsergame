/** A picture to unpack, and the answer. Without strips the game has to unpack it itself. */
export interface PictureRequest { id: number; url: string }
/** The picture from the first row to the last, cut into strips of full width. */
export interface PictureReply { id: number; strips: ImageBitmap[] }

/** Pixels per strip. The graphics card takes one in a few milliseconds, even on a phone. */
const STRIP = 500_000;

const reply = postMessage as (message: PictureReply, moved: Transferable[]) => void;

addEventListener('message', async ({ data: { id, url } }: MessageEvent<PictureRequest>) => {
  let strips: ImageBitmap[] = [];
  try {
    // The page has just loaded this file, so it comes from the browser's cache, however old.
    const file = await fetch(url, { cache: 'force-cache' });
    // Upside down and with the transparency worked in, just as the graphics card wants it.
    const picture = await createImageBitmap(await file.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply' });
    strips = await cut(picture);
  } catch (error) {
    console.warn('[PICTURES]', url, error);
  }
  reply({ id, strips }, strips);
});

async function cut(picture: ImageBitmap): Promise<ImageBitmap[]> {
  const { width, height } = picture, rows = Math.max(1, Math.floor(STRIP / width));
  if (rows >= height) return [picture];
  const strips: Promise<ImageBitmap>[] = [];
  for (let y = 0; y < height; y += rows) strips.push(createImageBitmap(picture, 0, y, width, Math.min(rows, height - y)));
  const done = await Promise.all(strips);
  picture.close();
  return done;
}
