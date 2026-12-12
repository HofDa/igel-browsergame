# Mobile Landscape Controls (Phase 1)

Touch controls for phones and tablets held sideways. The keyboard works exactly as before; both inputs end up in the same `InputSnapshot`, so the game does not know which device was used.

## How it plays

| Thumb | Control | Behaviour |
|---|---|---|
| left | **Floating joystick** in the lower-left zone (36 % × 60 % of the screen) | Appears where the thumb lands, the centre stays there. Stops on release. A faint ghost marks its resting place. |
| right | **Curl** (72 px, largest) | Tap toggles. Gold ring while rolled up. A second tap while it is still rolling up is ignored. Moving the stick does not open it. |
| right | **Interact** (56 px) | The icon shows what will happen: eat, dig, climb, nest, inspect, drink, leave the water, struggle free. Dimmed and inert when nothing is in reach. A small arrow marks the target in the garden. |
| right | **Senses** (56 px, hold) | Sniffs immediately and keeps sniffing while held, at no more than 45 % speed. The garden darkens slightly so the existing scent and sound cues stand out. Shows nothing that sniffing does not already show. |

The screen centre stays free. There are no labels under the buttons; screen readers get `aria-label`s.

### Speed from stick deflection

Deflection maps to speed in a continuous curve between the listed points, so there are no jumps (`src/game/config/mobileControls.ts`). At the full walking speed of 98 px/s:

| Deflection | Gait | Speed | Why this range |
|---|---|---|---|
| 0–12 % | still | 0 | dead zone |
| 12–35 % | sneak | 20–26 % (≈ 20–25 px/s) | below 26 px/s, where dry leaves and gravel start making noise |
| 35–75 % | walk | 26–82 % (≈ 25–80 px/s) | below 82 px/s, where the fox hears "running" |
| 75–100 % | run | 82–100 % | as fast as the keyboard |

Energy use, noise and how predators notice the hedgehog all come from the existing systems, based on the actual speed. No new simulation was added.

## Architecture decisions

1. **The controls are HTML, not Phaser objects.** The existing `MobileTouchOverlay` already worked this way and it was kept. Sizes are CSS pixels, so a 72 px button is 72 px on every phone. Safe areas come from `env(safe-area-inset-*)`. Neither camera nor zoom can move the controls, and CSS pixels never mix with Phaser coordinates.
2. **One input abstraction.** The overlay only sends `TOUCH_AXIS` and `TOUCH_ACTION` (`curl`, `interact`, `sense_start`, `sense_end`, `pause`). `InputController` merges these with the keyboard. The game logic reads only `InputSnapshot` (`moveX/Y`, `curlPressed`, `interactPressed`, `sniffPressed`, `senseHeld`, `pausePressed`).
3. **Each control belongs to one finger.** The joystick and every button store the `pointerId` that pressed them and capture that pointer. A thumb sliding from the stick onto a button does not press it. A finger that lifts somewhere else still ends the control.
4. **Interruptions let go of everything:** `pointercancel`, `lostpointercapture`, window `blur`, `visibilitychange` (app switch), `pagehide`, rotation, an opened menu, and leaving the scene. `InputController` also clears its own state on `blur` and `visibilitychange`.
5. **Upright phone:** the existing "please rotate" card appears and the game pauses. There is no forced orientation lock, except the existing attempt when going fullscreen.
6. **One choice of target, `InteractionSelector`.** Each frame it scores everything in reach once: distance, 25 % closer when ahead and 25 % farther when behind, a head start by kind (food first, then hideouts, climbing, shelter, inspecting), and a 10 px bonus for the current target so it does not flicker. The prompt text, the button icon, the marker and the action itself all use this one choice.
   *This fixes an existing bug:* previously the prompt and the action checked things in different orders, so the prompt could say "search the leaf pile" while the key ate a worm.
7. **Steady facing:** `resolveSteadyFacing8` keeps the current direction until the stick is more than 8° past the border to the next one. Without this, a thumb held near 22.5° made the sprite flicker. Keyboard directions are unaffected and turn at once.
8. **Double taps on curl.** `Hedgehog.toggleManualCurl` ignores a request to open while the hedgehog is still rolling up. It also only counts as "rolled up by the player" while the curl is actually in place, so the flag cannot get out of step after a reset. This change applies to the keyboard too.
9. **Performance:** no allocations per frame on the input path. The overlay sends one reused axis object and only when it changed, writes the DOM only on change, and removes every listener in `destroy()`. The senses veil is a single rectangle, with no shader.

## QA view

- `?touch=1` turns on the touch layout on a desktop browser.
- `?touch=qa` also shows:
  - the joystick zone (blue) and button hitboxes (pink);
  - the safe area (yellow);
  - which finger holds which control;
  - the stick vector, deflection and gait;
  - the actual speed, the facing, and the chosen target and action;
  - the screen size and DPR.
- A mouse acts as a finger.
- Browser dev tools can emulate different screen sizes.

## Tests

| Command | What it checks |
|---|---|
| `npm run typecheck` | TypeScript |
| `npm run test:story` | Existing story event tests (13): regression |
| `npm run test:mobile` | 17 unit tests: speed curve, dead zone, joystick finger ownership, diagonals, steady facing (and unchanged keyboard turning), target choice (distance, facing, kind, no flicker), button sizes |
| `npm run test:mobile:e2e` | 30 browser tests with real multi-touch through Chrome DevTools. Needs `playwright-core` (`npm i --no-save playwright-core`; or `PLAYWRIGHT_CORE=<path>`) and Chromium (`CHROMIUM=<path>`). `SHOTS=<folder>` saves screenshots. |

The browser tests cover:

- **Layout:**
  - 16:9 small, normal and large; 18:9; 19.5:9; 20:9; tablet 4:3; a visible address bar;
  - everything inside the screen, gaps of at least 12 px, the middle free, the picture not distorted.
- **Movement:**
  - the stick appears under the thumb;
  - all 8 directions;
  - sneaking, walking and running at the right speeds;
  - release stops it, also outside the zone;
  - a touch in the middle does nothing;
  - the stick finger does not press buttons.
- **Combined inputs:**
  - curl while running, with a double tap;
  - uncurl with the stick held;
  - move and sense;
  - interact without a target;
  - move and interact, which eats the marked target;
  - three fingers at once.
- **Interruptions:** `touchcancel`, focus loss, app switch, rotation, the pause on rotating upright, a running story event, leaving and re-entering the scene.
- **Desktop:** no touch layer; keyboard speed, curl, uncurl, senses and pause as before; the mouse as a finger.

### Not tested

- **No real devices.** iOS Safari (notch, home indicator, `touch-action`, the magnifier on long press) and Android Chrome were not available. All touch tests ran in headless Chromium with emulated touch. This is the most important open item.
- **Installed web app (PWA)** and **real address bars** showing and hiding: only simulated by changing the window size.
- **Haptics:** not built (Phase 2).
- **Timing feel:** the test browser renders without a GPU at a low frame rate, so the tests wait for states rather than fixed times. The real feel of the speed bands and the curl timing needs a phone in someone's hand.

## Open items and next phases

- **Phase 2:**
  - camera look-ahead in the direction of travel;
  - optional vibration on curl, interact and danger;
  - fade the ghost after idle.
- **Phase 3:**
  - settings: left-handed layout, button size, fixed vs. floating stick, dead zone, opacity.
- **Known issues:**
  - The F3 debug panel sits under the joystick zone. It is desktop-only today.
  - The senses button only tints the existing cues. It does not add new ones, by design.
  - Tap-to-move is not included, as the spec requires.
  - The Reference/QA gardens (`?scene=…`) keep their own touch UI.

## Files

- **New:**
  - `src/game/config/mobileControls.ts`
  - `src/game/input/VirtualJoystick.ts`
  - `src/game/input/touchIcons.ts`
  - `src/game/systems/InteractionTargets.ts`
  - `src/game/art/InteractionMarker.ts`
  - `tests/mobileControls.test.ts`
  - `tests/e2e/mobile-controls.mjs`
  - this document
- **Changed:**
  - `src/game/input/MobileTouchOverlay.ts` (rewritten)
  - `src/game/input/InputController.ts` (held senses)
  - `src/game/scenes/GameScene.ts` (target choice, senses, speed cap, marker)
  - `src/game/scenes/UIScene.ts` (no key hints on touch, larger pause and notes hit areas, help text)
  - `src/game/scenes/SceneEvents.ts` (`interaction`, `TouchAction`, QA values)
  - `src/game/scenes/MenuScene.ts` (hint text)
  - `src/game/systems/MovementSystem.ts` (`resolveSteadyFacing8`)
  - `src/game/entities/Hedgehog.ts` (curl double tap)
  - `public/style.css` (touch section)
  - `tests/run-story-tests.mjs` (takes a test file)
  - `package.json` (scripts)
