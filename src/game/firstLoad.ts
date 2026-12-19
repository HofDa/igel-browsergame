import { resolveArtFile } from './art/artFiles';
import { FIRST_SHEETS, LATE_SHEETS } from './art/cast';
import { loadTables } from './art/sheetTables';

/** What was placed in the garden with the world editor. */
export let createdWorld: unknown = [];

/** The browser hands out a picture a second time without asking for it again, as long as someone holds on to it. */
const pictures: HTMLImageElement[] = [];

/**
 * Asks for what a game needs before it can begin, while the phone is still busy reading the engine. Resolves as soon as
 * the game can be created. Its pictures may take longer, Phaser's loader finds those that have come by then.
 */
export async function firstLoad(): Promise<void> {
  await Promise.all([loadTables(), loadCreatedWorld()]);
}

export function fetchPictures(gameIsSaved: boolean): void {
  // A saved game may be anywhere, so it waits for the late ones, too.
  for (const { files } of gameIsSaved ? [...FIRST_SHEETS, ...LATE_SHEETS] : FIRST_SHEETS) {
    const picture = new Image();
    picture.src = resolveArtFile(files.png) ?? '';
    pictures.push(picture);
  }
}

async function loadCreatedWorld(): Promise<void> {
  try {
    createdWorld = await (await fetch('./created/world.json')).json();
  } catch (error) {
    console.error('[WORLD]', error);
  }
}
