# Running on Phones

What keeps the game light enough for a phone, and what to watch when you add something. The touch controls have their own document, [mobile-controls.md](mobile-controls.md).

## Rules for new content

| If you … | then … |
|---|---|
| redraw an animal or a piece of landscape in `assets/art` | run `npm run pack:art`. `npm run dev` and `npm run build` do it as well. Commit `assets/packed` together with the drawing. |
| add a picture to `props/scenery-v9` that stands only at x ≥ 2500 | add its name to `FAR` in `tools/art/pack-sheets.mjs`. Without an entry it is loaded before the start, which is always safe but costs time. |
| add an animal of the first garden | add its sheet to `FIRST_SHEETS` in `src/game/art/cast.ts`, everything further along the way to `LATE_SHEETS`. |
| place something that never moves | build it inside `Scenery.adopt()`, so that it is only looked at when a camera comes near. For a `Graphics` object, also say where it is with `boundDrawing()`. |
| draw a `Graphics` object that is redrawn all the time | keep it small, or draw it once and move it. Whatever stays the same for a few frames becomes a picture by itself. |
| let a drawing glimmer or fade all the time | put overlapping parts into separate drawings and mark each with `drawnFlat()`. Only then can a picture of it take its place. |
| add particles | let them appear around the camera, not all over the world. Every one of them costs time, seen or not. |
| write into the page while the game runs | use `setText` and `setShown` from `src/game/pageWrites.ts`. The browser works out the styles anew after every write, even if nothing changed. |
| need a sound that is synthesised, or anything else that takes longer than a few milliseconds | add it to `src/game/workers/tasks.ts` and ask for it with `ask()`. The answer is `null` without a helper, then do the work in place. |
| add something to the planting of the garden | add it to `GameScene.plant()` and `yield` after each step of a few milliseconds. Whatever depends on the saved game belongs in `begin()`. |

## How a start works

1. **Start screen.** `src/main.ts` opens it as plain HTML (`StartScreen.ts`). It does not know the engine, so it is on the page about a second after the first byte, and a tap counts from then on.
2. **First load.** While the phone reads Phaser and the game, `firstLoad.ts` already fetches the tables and the pictures of the first garden. The helper (a Web Worker) lays out the garden and paints the ground around the shelter where the game will begin.
3. **Behind the start screen** (`MenuScene.open`), in slices of 24 ms, so that the page still answers:
   - `drawPictures()` draws the pictures that are made by code;
   - `GameScene.plant()` builds the garden, which is the same for every game;
   - the landscape beyond the first garden and the big animals begin to load, in the order in which they are needed;
   - `GameScene.rehearse()` draws the garden once, hidden, and `Rehearsal.ts` does the same for the signs and buttons. The graphics chip takes longest over what it sees for the first time.
4. **Tap.** From here on nothing pauses any more. `GameScene.begin()` puts the chosen game into the garden. A new game starts even if far pictures are still missing: the path ends before the third stretch until they have arrived. A saved game waits for them, because it may be anywhere.

`?scene=editor` and the test gardens skip the start screen and do everything at once. Their code is only fetched when they are opened.

## Pictures

- `assets/art` holds the originals that the drawing tools read and write. The game loads `assets/packed`: every frame cut to its drawn pixels, equal frames stored once, saved with a palette. The pixels are the same; `node tools/art/pack-sheets.mjs --check` proves it.
- The landscape is two sheets instead of two hundred files, and `tables.json` holds the frames of all sheets.
- Pictures are unpacked by a small worker (`pictures.worker.ts`) where the browser can do that, otherwise by the browser as usual.
- A picture that does not arrive is asked for again, for as long as it takes.

## Garden

- **Scenery** (`world/GardenCulling.ts`): thousands of trees, hedges and walls are not in Phaser's display list. They wait in strips of 512 px, and only the strips near a camera are looked at. `everything()` lists them.
- **Shared page** (`world/SharedPage.ts`): small things that stand still are printed onto one common picture, so the graphics chip can draw them in one go. Drawings made of many lines are printed as soon as they have stayed the same for a few frames.
- **Ground** (`world/GroundChunks.ts`): painted by the helper in pieces of 1,024 px ahead of the hedgehog, and laid in strips over several frames.
- **Pace** (`framePace.ts`): on a 120 Hz screen every second refresh is skipped. The hedgehog walks in steps of a sixtieth of a second anyway.

## Phone

- **Fullscreen** begins with the tap that starts the game, on phones only (shorter screen side below 600 px). iPhones do not allow it; there the game fills the screen once it has been added to the home screen.
- **Screen:** stays on while somebody plays, and up to three minutes after the last touch (`screenAwake.ts`).
- **Offline:** the published game keeps itself on the phone (`public/sw.js`, `offline.ts`). Files in `assets/` come from the phone, all others from the server if it answers within four seconds. So a new version shows at the next start. The spoken lines are not kept, there are 48 MB of them. The dev server does not use any of this.
- **Icons:** `node tools/art/make-app-icons.mjs` draws them from the hedgehog of the game.

## Tests

| Command | What it checks |
|---|---|
| `node tests/run-story-tests.mjs /tests/phoneDrawing.test.ts` | finished drawings and their outlines, the pixel pen |
| `node tests/run-story-tests.mjs /tests/phoneStart.test.ts` | slices and pauses, the pace on screens from 60 to 240 Hz |
| `node tests/run-story-tests.mjs /tests/serviceWorker.test.ts` | what the game keeps on the phone, and when it asks the server |
| `node tests/e2e/render-performance.mjs` | the garden looks exactly as if Phaser had drawn everything. Needs `npm run build` first. |
| `node tests/e2e/mobile-ux.mjs` | start screen, talking and reading on touch screens |
| `node tests/e2e/story-cards.mjs` | the five garden puzzles fit small screens, upright and sideways |

Browsers can slow down their main thread for measurements, but not their workers and not the graphics chip. On a real phone both take several times as long as in the developer tools of a PC.
