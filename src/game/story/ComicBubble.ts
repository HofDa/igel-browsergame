import type { BeatKind } from './Script';

/** A recorded comic conversation saved for the Journal's comic-strip transcript. */
export interface ConversationLogEntry {
  title: string;
  beats: { kind: BeatKind; who: string; text: string; self: boolean }[];
}

export interface CameraProjection {
  scrollX: number;
  scrollY: number;
  width: number;
  height: number;
  zoom: number;
  originX?: number;
  originY?: number;
}

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface BubbleBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface BubbleAnchor {
  /** Speaker's head/snout point in CSS viewport pixels. */
  x: number;
  y: number;
  /** Speaker's feet in CSS viewport pixels (cleared if the bubble flips below). */
  footY?: number;
}

export interface BubbleSize {
  width: number;
  height: number;
}

export type BubblePlacementSide = 'above' | 'below' | 'none';
export type BubbleMode = 'anchored' | 'caption' | 'floating';

export interface BubbleLayout {
  mode: BubbleMode;
  left: number;
  top: number;
  placement: BubblePlacementSide;
  /** Horizontal offset of the tail tip from the bubble's left edge (px). */
  tailX: number;
  /** Which way the curved comic tail hooks toward the speaker. */
  tailDir: 'left' | 'right';
}

export interface BubbleLayoutInput {
  kind: BeatKind;
  anchor: BubbleAnchor | null;
  bubble: BubbleSize;
  bounds: BubbleBounds;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Projects a Phaser world coordinate into CSS viewport pixels for the displayed canvas. */
export function worldToViewport(
  worldX: number,
  worldY: number,
  camera: CameraProjection,
  canvasRect: RectLike
): { x: number; y: number } {
  const ox = camera.originX ?? 0.5;
  const oy = camera.originY ?? 0.5;
  const cx = (worldX - camera.scrollX - camera.width * ox) * camera.zoom + camera.width * ox;
  const cy = (worldY - camera.scrollY - camera.height * oy) * camera.zoom + camera.height * oy;
  return {
    x: canvasRect.left + (camera.width ? (cx / camera.width) * canvasRect.width : 0),
    y: canvasRect.top + (camera.height ? (cy / camera.height) * canvasRect.height : 0)
  };
}

/** Whether a projected speaker anchor is close enough to the visible canvas to point a tail at it. */
export function isAnchorVisible(anchor: BubbleAnchor, bounds: BubbleBounds): boolean {
  return (
    anchor.x >= bounds.left - 24 &&
    anchor.x <= bounds.right + 24 &&
    anchor.y >= bounds.top - 56 &&
    anchor.y <= bounds.bottom + 48
  );
}

/**
 * Computes screen placement for a comic bubble:
 * - `caption`: classic top-center narrative bar below the HUD.
 * - `say` / `think` / `memory` / `sound` with a visible anchor: directly above the speaker with
 *   a sliding tail/dot trail; flips below if the top HUD gets in the way; clamps strictly inside `bounds`.
 * - Off-screen or unanchored speaker: clean bottom-center comic card without a detached tail.
 */
export function placeBubble({ kind, anchor, bubble, bounds }: BubbleLayoutInput): BubbleLayout {
  const availW = Math.max(0, bounds.right - bounds.left);
  const availH = Math.max(0, bounds.bottom - bounds.top);
  const maxLeft = bounds.left + Math.max(0, availW - bubble.width);
  const maxTop = bounds.top + Math.max(0, availH - bubble.height);
  const centerLeft = clamp(bounds.left + (availW - bubble.width) / 2, bounds.left, maxLeft);

  if (kind === 'caption') {
    return {
      mode: 'caption',
      left: Math.round(centerLeft),
      top: Math.round(clamp(bounds.top + 6, bounds.top, maxTop)),
      placement: 'none',
      tailX: Math.round(bubble.width / 2),
      tailDir: 'right'
    };
  }

  if (!anchor || !isAnchorVisible(anchor, bounds)) {
    const floatTop = clamp(bounds.bottom - bubble.height - 14, bounds.top, maxTop);
    return {
      mode: 'floating',
      left: Math.round(centerLeft),
      top: Math.round(floatTop),
      placement: 'none',
      tailX: Math.round(bubble.width / 2),
      tailDir: 'right'
    };
  }

  const gap = kind === 'sound' ? 14 : kind === 'think' || kind === 'memory' ? 24 : 18;
  const left = clamp(anchor.x - bubble.width / 2, bounds.left, maxLeft);

  const aboveTop = anchor.y - gap - bubble.height;
  const footY = Math.max(anchor.footY ?? anchor.y + 32, anchor.y + 18);
  const belowTop = footY + gap;

  let top: number;
  let placement: BubblePlacementSide;

  if (aboveTop >= bounds.top) {
    top = aboveTop;
    placement = 'above';
  } else if (belowTop + bubble.height <= bounds.bottom) {
    top = belowTop;
    placement = 'below';
  } else {
    // Tall bubble (e.g. riddle choices on a short screen): pick the side with more room and clamp safely.
    const roomAbove = anchor.y - bounds.top;
    const roomBelow = bounds.bottom - footY;
    if (roomAbove >= roomBelow) {
      top = clamp(aboveTop, bounds.top, maxTop);
      placement = top + bubble.height <= anchor.y + 6 ? 'above' : 'none';
    } else {
      top = clamp(belowTop, bounds.top, maxTop);
      placement = top >= footY - 6 ? 'below' : 'none';
    }
  }

  if (kind === 'sound') {
    // Sound bursts float cleanly near the action without a speech tail.
    placement = 'none';
  }

  const edgePad = Math.min(kind === 'think' || kind === 'memory' ? 34 : 26, Math.max(12, bubble.width * 0.28));
  const tailX = clamp(anchor.x - left, edgePad, Math.max(edgePad, bubble.width - edgePad));
  const tailDir: 'left' | 'right' = tailX <= bubble.width * 0.5 ? 'left' : 'right';

  return {
    mode: 'anchored',
    left: Math.round(left),
    top: Math.round(top),
    placement,
    tailX: Math.round(tailX),
    tailDir
  };
}

/**
 * Sound words that belong to the hedgehog itself (heartbeat, belly rumble, snort, sneeze, ouch),
 * rather than to the animal the hedgehog is talking to.
 */
const SELF_SOUND = /^(schnauf|grummel|autsch|hatschi|bumm)/i;

/** Picks which character owns a sound-word beat when a scene has another animal present. */
export function isSelfSound(text: string): boolean {
  return SELF_SOUND.test(text.trim());
}

/** Minimum viewport width (CSS px) required before showing a second "echo" comic bubble. */
export const ECHO_MIN_VIEWPORT_WIDTH = 560;

export interface EchoBubbleInput {
  kind: BeatKind;
  anchor: BubbleAnchor | null;
  bubble: BubbleSize;
  bounds: BubbleBounds;
  /** Screen rect of the active bubble that the echo bubble must never overlap. */
  activeRect: RectLike;
}

function rectsOverlap(a: RectLike, b: RectLike, pad = 10): boolean {
  return (
    a.left - pad < b.left + b.width &&
    a.left + a.width + pad > b.left &&
    a.top - pad < b.top + b.height &&
    a.top + a.height + pad > b.top
  );
}

/**
 * Places the dimmed previous-speaker "echo" bubble for two-beat comic ping-pong.
 * Returns `null` on narrow viewports, for non-anchored speakers, or when both bubbles cannot sit
 * cleanly side-by-side without overlapping.
 */
export function placeEchoBubble({ kind, anchor, bubble, bounds, activeRect }: EchoBubbleInput): BubbleLayout | null {
  if (kind !== 'say' && kind !== 'think') return null;
  if (bounds.right - bounds.left < ECHO_MIN_VIEWPORT_WIDTH) return null;
  if (!anchor || !isAnchorVisible(anchor, bounds)) return null;

  const base = placeBubble({ kind, anchor, bubble, bounds });
  if (base.mode !== 'anchored') return null;

  const candidate: RectLike = { left: base.left, top: base.top, width: bubble.width, height: bubble.height };
  if (!rectsOverlap(candidate, activeRect)) return base;

  // Try nudging horizontally away from the active bubble so ping-pong partners stay readable.
  const activeCenter = activeRect.left + activeRect.width / 2;
  const maxLeft = bounds.left + Math.max(0, bounds.right - bounds.left - bubble.width);
  const nudgedLeft =
    anchor.x <= activeCenter
      ? clamp(activeRect.left - bubble.width - 14, bounds.left, maxLeft)
      : clamp(activeRect.left + activeRect.width + 14, bounds.left, maxLeft);

  const nudgedRect: RectLike = { left: Math.round(nudgedLeft), top: base.top, width: bubble.width, height: bubble.height };
  if (!rectsOverlap(nudgedRect, activeRect)) {
    const edgePad = Math.min(26, Math.max(12, bubble.width * 0.28));
    const tailX = clamp(anchor.x - nudgedRect.left, edgePad, Math.max(edgePad, bubble.width - edgePad));
    return {
      ...base,
      left: nudgedRect.left,
      tailX: Math.round(tailX),
      tailDir: tailX <= bubble.width * 0.5 ? 'left' : 'right'
    };
  }

  // Last resort: stack cleanly above the active bubble if there is headroom.
  const stackedTop = Math.round(activeRect.top - bubble.height - 12);
  if (stackedTop >= bounds.top) {
    const stackedRect: RectLike = { left: base.left, top: stackedTop, width: bubble.width, height: bubble.height };
    if (!rectsOverlap(stackedRect, activeRect, 6)) {
      return { ...base, top: stackedTop, placement: 'none' };
    }
  }

  return null;
}

export interface SpeechCadence {
  /** Milliseconds per revealed character (0 = instant reveal). */
  msPerChar: number;
  /** Extra beat pause (ms) after sentence punctuation (. ! ? …). */
  pausePunctMs: number;
  /** Personality tag for subtle typographic flavor. */
  vibe: 'normal' | 'slow' | 'fast' | 'airy' | 'heavy';
}

/**
 * Character-specific text reveal rhythm so each animal feels distinct even before audio plays:
 * Dalai Lahm speaks slowly, Elon Maus rattles quickly, Fledi Mercury floats lightly, etc.
 */
export function characterCadence(speaker: string, who?: string, kind: BeatKind = 'say'): SpeechCadence {
  if (kind === 'caption' || kind === 'sound') {
    return { msPerChar: 0, pausePunctMs: 0, vibe: 'normal' };
  }
  if (speaker === 'snail' || who === 'Dalai Lahm') {
    return { msPerChar: 54, pausePunctMs: 240, vibe: 'slow' };
  }
  if (speaker === 'wood_mouse' || who === 'Elon Maus') {
    return { msPerChar: 15, pausePunctMs: 65, vibe: 'fast' };
  }
  if (speaker === 'sparrow' || who === 'Käpt’n Jack Spatz' || who === 'Igel Pop') {
    return { msPerChar: 18, pausePunctMs: 75, vibe: 'fast' };
  }
  if (speaker === 'boar' || who === 'Sau’l Goodman' || speaker === 'squirrel') {
    return { msPerChar: 20, pausePunctMs: 85, vibe: 'fast' };
  }
  if (speaker === 'bat' || who === 'Fledi Mercury' || speaker === 'moth' || who === 'Falter White') {
    return { msPerChar: 24, pausePunctMs: 110, vibe: 'airy' };
  }
  if (speaker === 'badger' || speaker === 'frog' || who === 'Kim Kuhdashian' || who === 'Milka Kunis' || speaker === 'owl') {
    return { msPerChar: 34, pausePunctMs: 150, vibe: 'heavy' };
  }
  return { msPerChar: 24, pausePunctMs: 100, vibe: 'normal' };
}

/** Computes total reveal duration (ms) for a line under a given speech cadence. */
export function revealDurationMs(text: string, cadence: SpeechCadence): number {
  if (cadence.msPerChar <= 0 || !text.length) return 0;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    total += cadence.msPerChar;
    if (ch === '.' || ch === '!' || ch === '?' || ch === '…') total += cadence.pausePunctMs;
    else if (ch === ',' || ch === '–' || ch === ':') total += Math.round(cadence.pausePunctMs * 0.4);
  }
  return Math.min(total, 6500);
}

/** Computes the next character step delay (ms) at character index `idx`. */
export function charStepDelayMs(text: string, idx: number, cadence: SpeechCadence): number {
  if (cadence.msPerChar <= 0) return 0;
  const ch = text[idx] ?? '';
  if (ch === '.' || ch === '!' || ch === '?' || ch === '…') return cadence.msPerChar + cadence.pausePunctMs;
  if (ch === ',' || ch === '–' || ch === ':') return cadence.msPerChar + Math.round(cadence.pausePunctMs * 0.4);
  return cadence.msPerChar;
}

