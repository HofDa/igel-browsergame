import assert from 'node:assert/strict';
import {
  characterCadence,
  charStepDelayMs,
  ECHO_MIN_VIEWPORT_WIDTH,
  isAnchorVisible,
  isSelfSound,
  placeBubble,
  placeEchoBubble,
  revealDurationMs,
  worldToViewport,
  type BubbleBounds,
  type CameraProjection,
  type RectLike
} from '../src/game/story/ComicBubble';
import { CAST } from '../src/game/story/Script';
import { migrateSaveData } from '../src/game/systems/SaveSystem';

// --- World-to-viewport projection ---
const cam2x: CameraProjection = { scrollX: 100, scrollY: 50, width: 1280, height: 720, zoom: 2 };
const rectFit: RectLike = { left: 40, top: 20, width: 1200, height: 675 };

// Center of the camera (scrollX + width/2, scrollY + height/2) maps to the exact center of the canvas rect.
const center = worldToViewport(100 + 640, 50 + 360, cam2x, rectFit);
assert.equal(center.x, 40 + 600);
assert.equal(center.y, 20 + 337.5);

// Right logical edge (center + 320 world px at zoom 2) maps to rect right edge.
const rightEdge = worldToViewport(100 + 640 + 320, 50 + 360, cam2x, rectFit);
assert.equal(rightEdge.x, 40 + 1200);

// Zoomed editor camera (zoom 4: half the logical span = 160 world px to the right edge).
const cam4x: CameraProjection = { scrollX: 200, scrollY: 100, width: 1280, height: 720, zoom: 4 };
const editorRight = worldToViewport(200 + 640 + 160, 100 + 360, cam4x, { left: 0, top: 0, width: 900, height: 506 });
assert.equal(editorRight.x, 900);

// --- Comic bubble placement ---
const bounds: BubbleBounds = { left: 10, top: 84, right: 1270, bottom: 790 };
const bubble = { width: 280, height: 96 };

// 1. Speech bubble sits centered above the speaker with tail pointing down from the middle.
const normalSay = placeBubble({
  kind: 'say',
  anchor: { x: 640, y: 420, footY: 470 },
  bubble,
  bounds
});
assert.equal(normalSay.mode, 'anchored');
assert.equal(normalSay.placement, 'above');
assert.equal(normalSay.left, 500);
assert.equal(normalSay.top, 420 - 18 - 96);
assert.equal(normalSay.tailX, 140);

// 2. Near left edge: bubble clamps to bounds.left while the tail slides left toward the speaker.
const nearLeft = placeBubble({
  kind: 'say',
  anchor: { x: 45, y: 420, footY: 470 },
  bubble,
  bounds
});
assert.equal(nearLeft.mode, 'anchored');
assert.equal(nearLeft.left, bounds.left);
assert.equal(nearLeft.tailX, 35);
assert.equal(nearLeft.tailDir, 'left');

// 3. Very close to right edge: tail stops inside the rounded corner margin.
const nearRight = placeBubble({
  kind: 'say',
  anchor: { x: 1265, y: 420, footY: 470 },
  bubble,
  bounds
});
assert.equal(nearRight.left, bounds.right - bubble.width);
assert.equal(nearRight.tailX, bubble.width - 26);
assert.equal(nearRight.tailDir, 'right');

// 4. Speaker near the top HUD bar: bubble flips cleanly below the speaker's feet.
const nearTop = placeBubble({
  kind: 'say',
  anchor: { x: 640, y: 120, footY: 165 },
  bubble,
  bounds
});
assert.equal(nearTop.mode, 'anchored');
assert.equal(nearTop.placement, 'below');
assert.equal(nearTop.top, 165 + 18);

// 5. Tall choice bubble on a short landscape phone stays strictly inside bounds.
const phoneBounds: BubbleBounds = { left: 8, top: 60, right: 650, bottom: 350 };
const tallChoices = placeBubble({
  kind: 'say',
  anchor: { x: 320, y: 200, footY: 240 },
  bubble: { width: 320, height: 240 },
  bounds: phoneBounds
});
assert.ok(tallChoices.top >= phoneBounds.top, 'never overlaps top HUD');
assert.ok(tallChoices.top + 240 <= phoneBounds.bottom, 'never clips below viewport');

// 6. Yellow caption box always pins to top-center below HUD without a tail.
const caption = placeBubble({
  kind: 'caption',
  anchor: { x: 300, y: 400 },
  bubble: { width: 320, height: 52 },
  bounds
});
assert.equal(caption.mode, 'caption');
assert.equal(caption.placement, 'none');
assert.equal(caption.top, bounds.top + 6);
assert.equal(caption.left, Math.round(bounds.left + (bounds.right - bounds.left - 320) / 2));

// 7. Thought and memory clouds reserve extra vertical clearance for their trailing dots.
const thought = placeBubble({
  kind: 'think',
  anchor: { x: 640, y: 420, footY: 460 },
  bubble: { width: 260, height: 80 },
  bounds
});
assert.equal(thought.placement, 'above');
assert.equal(thought.top, 420 - 24 - 80);

// 8. Sound bursts float near the action with placement 'none' (starburst instead of tail).
const sound = placeBubble({
  kind: 'sound',
  anchor: { x: 500, y: 380 },
  bubble: { width: 160, height: 48 },
  bounds
});
assert.equal(sound.mode, 'anchored');
assert.equal(sound.placement, 'none');
assert.equal(sound.top, 380 - 14 - 48);

// 9. Off-screen or null speaker falls back to bottom-center floating card with no detached tail.
assert.equal(isAnchorVisible({ x: -120, y: 400 }, bounds), false);
const offscreen = placeBubble({
  kind: 'say',
  anchor: { x: -120, y: 400 },
  bubble,
  bounds
});
assert.equal(offscreen.mode, 'floating');
assert.equal(offscreen.placement, 'none');
assert.equal(offscreen.top, bounds.bottom - bubble.height - 14);

const noAnchor = placeBubble({ kind: 'say', anchor: null, bubble, bounds });
assert.equal(noAnchor.mode, 'floating');
assert.equal(noAnchor.placement, 'none');

// --- Self sound-word classification ---
for (const own of ['Schnauf. Schnauf.', 'Grummel.', 'Autsch.', 'HATSCHI!', 'Bumm bumm bumm.']) {
  assert.equal(isSelfSound(own), true, own);
}
for (const other of ['Schmatz.', 'TSCHILP!', 'Knirsch.', 'Muuuuh.', 'Grunz. Schmatz.', 'Tock. Tock-tock.']) {
  assert.equal(isSelfSound(other), false, other);
}

// --- Two-bubble comic ping-pong (echo bubble) ---
const activeRight: RectLike = { left: 700, top: 300, width: 280, height: 96 };
const cleanEcho = placeEchoBubble({
  kind: 'say',
  anchor: { x: 420, y: 420, footY: 465 },
  bubble: { width: 220, height: 70 },
  bounds,
  activeRect: activeRight
});
assert.ok(cleanEcho, 'echo bubble fits cleanly beside the active bubble');
assert.equal(cleanEcho.mode, 'anchored');
assert.ok(cleanEcho.left + 220 <= activeRight.left, 'echo bubble does not overlap active bubble');

// Close speakers: echo nudges horizontally away from the active bubble so they never collide.
const nudgedEcho = placeEchoBubble({
  kind: 'say',
  anchor: { x: 640, y: 420, footY: 465 },
  bubble: { width: 220, height: 70 },
  bounds,
  activeRect: activeRight
});
assert.ok(nudgedEcho, 'echo bubble nudges away instead of overlapping');
assert.ok(nudgedEcho.left + 220 <= activeRight.left - 10, 'nudged echo clears the active bubble');

// Narrow portrait phone collapses cleanly to 1 bubble.
const narrowBounds: BubbleBounds = { left: 8, top: 64, right: ECHO_MIN_VIEWPORT_WIDTH - 40, bottom: 720 };
assert.equal(
  placeEchoBubble({ kind: 'say', anchor: { x: 120, y: 400 }, bubble: { width: 200, height: 64 }, bounds: narrowBounds, activeRect: { left: 160, top: 300, width: 240, height: 80 } }),
  null,
  'narrow portrait screens collapse to a single bubble'
);

// Captions and sound bursts never spawn echo bubbles.
assert.equal(
  placeEchoBubble({ kind: 'caption', anchor: { x: 400, y: 400 }, bubble: { width: 220, height: 60 }, bounds, activeRect: activeRight }),
  null
);
assert.equal(
  placeEchoBubble({ kind: 'sound', anchor: { x: 400, y: 400 }, bubble: { width: 160, height: 48 }, bounds, activeRect: activeRight }),
  null
);

// --- Per-character speech cadence ---
const snail = characterCadence('snail', 'Dalai Lahm', 'say');
const mouse = characterCadence('wood_mouse', 'Elon Maus', 'say');
const bat = characterCadence('bat', 'Fledi Mercury', 'say');
const hedge = characterCadence('hedgehog', 'Ich', 'say');
assert.ok(snail.msPerChar > hedge.msPerChar * 1.8, 'Dalai Lahm speaks noticeably slower');
assert.ok(mouse.msPerChar < hedge.msPerChar, 'Elon Maus speaks faster');
assert.equal(bat.vibe, 'airy');
assert.equal(characterCadence('hedgehog', '', 'caption').msPerChar, 0, 'captions reveal immediately');
assert.equal(characterCadence('hedgehog', '', 'sound').msPerChar, 0, 'sound words reveal immediately');
assert.ok(
  charStepDelayMs('Ich … mache.', 4, snail) > charStepDelayMs('Ich … mache.', 1, snail),
  'ellipsis and punctuation pause longer than letters'
);
assert.ok(
  revealDurationMs('Ich … mache … die Tür zu.', snail) > revealDurationMs('Ich … mache … die Tür zu.', mouse),
  'snail reveal duration exceeds fast mouse reveal'
);

// --- Dedicated hare voices in master script cast ---
assert.equal(CAST['Hasi Hilton']?.voice, 'hare');
assert.equal(CAST['Bad Bunny']?.voice, 'hare_buck');

// --- Conversation log save migration & sanitization ---
const saved = migrateSaveData({
  version: 2,
  conversations: [
    {
      title: 'Buddel Spencer',
      beats: [
        { kind: 'say', who: 'Buddel Spencer', text: 'Runter von meiner Decke!', self: false },
        { kind: 'say', who: 'Ich', text: 'Hast du den Winter gesehen?', self: true },
        { kind: 'bad-kind', who: '', text: 'Fallback kind becomes say', self: false },
        { kind: 'say', who: 'Empty', text: '   ', self: false }
      ]
    },
    { title: '', beats: [{ kind: 'say', who: 'X', text: 'Dropped because no title', self: false }] }
  ]
});
assert.equal(saved?.conversations?.length, 1);
assert.equal(saved!.conversations![0]!.title, 'Buddel Spencer');
assert.equal(saved!.conversations![0]!.beats.length, 3);
assert.equal(saved!.conversations![0]!.beats[2]!.kind, 'say');
assert.equal(migrateSaveData({ version: 2 })?.conversations, undefined, 'older saves without conversations load cleanly');

console.log('Comic bubbles unit tests passed.');
