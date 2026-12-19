# Mobile controls

The main game works in portrait and landscape. For the phone loading and drawing pipeline, see [phones.md](phones.md). The editor and test gardens have separate controls.

## Playing

| Control | Gesture | Result |
|---|---|---|
| Stick | Drag in the lower left. Lift to stop. | The stick appears under the thumb. Small pushes sneak. Once the thumb passes the rim, the centre follows so a short change of direction is enough to turn around. |
| Gold action | Tap when the button lights up. | Its icon and German label show the current action, including eating, searching, climbing, swimming ashore, talking and reading. A paw marks the idle button. |
| Nose | Tap once or hold while moving. | A tap sniffs immediately. Holding repeats the sniff, highlights scent trails and limits walking speed to 45% or less. |
| Curled hedgehog | Tap to curl up. Tap again once curled. | A quick double tap keeps the hedgehog protected. Steering resumes after uncurling. |
| Speech | Tap a bubble, use **Weiter**, go back or replay. | Short landscape screens keep the conversation at the top. On taller screens the bubble follows the speaker. Long choices scroll. |

The default stick diameter is 132 CSS pixels. The primary action measures 76 pixels across and both secondary buttons measure 60. Small screens use slightly smaller controls. The resting stick and action cluster stay above the home indicator.

**Pause → Steuerung** changes the stick side, floating or fixed position, button size and optional vibration. Fixed mode steers from the visible centre on first contact. The two sides swap together. Vibration is off by default and the setting only appears when the browser supports it. Preferences use the local storage key `igel.touch` separately from the saved game. A blocked or invalid store still permits play.

## Movement and interruptions

The stick normally reaches full travel at 56 CSS pixels, even with large controls. The curve in `src/game/config/mobileControls.ts` maps deflection to a fraction of the existing 98 world pixels per second walking speed.

| Deflection | Speed |
|---|---|
| 0–10% | Stationary |
| 10–24% | Smooth acceleration from 0 to 20% |
| 24–35% | 20–26%, below the 26 px/s noise threshold |
| 35–75% | 26–82%, below the 82 px/s running threshold |
| 75–100% | 82–100% |

- `VirtualJoystick` suppresses small off-axis drift and preserves the same top speed on diagonals. Starting a dig rests a held stick. A 12-pixel movement resumes control and can interrupt the search.
- Each control captures its own pointer. A finger sliding across another button cannot activate it. Cancellation or lost capture releases the affected pointer. Focus loss, app switching, menus and scene exit release all controls.
- An idle rotation keeps the game running. Turning the device during a gesture releases the controls and pauses. The camera resizes with the available play area and keeps the hedgehog in view. Reduced motion disables movement look-ahead.
- `MobileTouchOverlay` sends axis and action events to `InputController`, which also handles the keyboard. The game uses one input snapshot. Conversations, story encounters and nest building take precedence over foraging targets. `InteractionSelector` weighs distance, facing, target type and the previous choice for the remaining objects.
- The mobile HUD reserves a single message area for encounters, discoveries, feedback and guidance. The pause menu and journal keep a return button within reach while scrolling.

## Verification

- `?touch=1` enables the touch layout on a desktop. The mouse can drive it. `?touch=qa` adds zone outlines, current pointers, the stick vector, speed, facing, target and screen size.
- `npm run test:mobile` exercises steering, speed, target choice and preference storage.
- `npm run test:mobile:e2e` uses Chromium touch events to check handset and tablet sizes, rotation, multiple fingers, digging, settings, interrupted gestures, choices and keyboard play.
- `node tests/e2e/mobile-ux.mjs` covers the start screen, conversations, signs and the mobile editor. `node tests/e2e/comic-bubbles.mjs` covers desktop dialogue.

The browser checks use `playwright-core` and Chromium. Set `PLAYWRIGHT_CORE` to an external module path or install it locally with `npm install --no-save playwright-core`. Set `CHROMIUM` to override the browser path. The controls suite accepts `SHOTS` for screenshots and `WEBGL=1` for WebGL rendering. Emulation covers geometry and input behaviour. Real devices are still needed to judge haptics, thumb comfort and sustained frame pacing.
