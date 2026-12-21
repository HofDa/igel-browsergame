import { resolveArtFile } from './art/artFiles';
import { BEUTEZUG_FIRST_SHEETS, BEUTEZUG_LATE_SHEETS, FIRST_SHEETS, LATE_SHEETS } from './art/cast';
import { loadTables } from './art/sheetTables';

/** What was placed in the Year-1 garden with the world editor. */
export let createdWorld: unknown = [];

/** What was placed in the Year-2 South Tyrol Beutezug world with the world editor. */
export let createdBeutezugWorld: unknown = [];

/** The browser hands out a picture a second time without asking for it again, as long as someone holds on to it. */
const pictures: HTMLImageElement[] = [];

/**
 * Asks for what a game needs before it can begin, while the phone is still busy reading the engine. Resolves as soon as
 * the game can be created. Its pictures may take longer, Phaser's loader finds those that have come by then.
 */
export async function firstLoad(fullTables = true): Promise<void> {
  await Promise.all([loadTables(fullTables), loadCreatedWorld()]);
}

export function fetchPictures(gameIsSaved: boolean, classicMode = true): void {
  // Prefetch only the active mode's cast so Year 2 skips downloading 14 unused Year-1 PNGs (~2.2 MB).
  const first = classicMode ? FIRST_SHEETS : BEUTEZUG_FIRST_SHEETS;
  const late = classicMode ? LATE_SHEETS : BEUTEZUG_LATE_SHEETS;
  for (const { files } of gameIsSaved ? [...first, ...late] : first) {
    const picture = new Image();
    picture.src = resolveArtFile(files.png) ?? '';
    pictures.push(picture);
  }
}

async function loadCreatedWorld(): Promise<void> {
  await Promise.all([
    fetch('./created/world.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { createdWorld = data; })
      .catch((error) => { console.error('[WORLD]', error); }),
    fetch('./created/beutezug-world.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { createdBeutezugWorld = data; })
      .catch(() => { createdBeutezugWorld = []; })
  ]);
}
