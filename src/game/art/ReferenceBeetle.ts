import { DIRECTION8_UNIT_VECTORS } from '../systems/MovementSystem';
import { SHADOW_OFFSET } from './artDirection';
import type { AnchoredVisual } from './AnchoredVisual';
import { ALL_DIRECTIONS, resolveDirectionalTag, type Dir8, type SpriteSheetSpec } from './artManifest';
import { applyDirectionalSpriteFrame } from './spriteFrameHelper';

export const BEETLE_TIMING = {
  ingame_display_scale: 1,
  directions: ALL_DIRECTIONS,
  animations: {
    idle: { durations_ms: [240, 240, 240, 240] },
    walk: { durations_ms: Array<number>(12).fill(45), stride_px: 6 },
    run: { durations_ms: Array<number>(12).fill(30), stride_px: 8 }
  }
} as const;

const IDLE = BEETLE_TIMING.animations.idle.durations_ms;
const cycle = (durations: readonly number[]) => durations.reduce((sum, ms) => sum + ms, 0);
const IDLE_MS = cycle(IDLE);
const STEPS = 2;
const gaitTiming = {
  walk: { ...BEETLE_TIMING.animations.walk, cycleMs: cycle(BEETLE_TIMING.animations.walk.durations_ms) },
  run: { ...BEETLE_TIMING.animations.run, cycleMs: cycle(BEETLE_TIMING.animations.run.durations_ms) }
};

/** Preview override affects only the display transform, in world px per atlas px. */
export function beetleDisplayScale(value: string | null): number {
  const scale = Number(value);
  return Number.isFinite(scale) && scale > 0 ? scale : BEETLE_TIMING.ingame_display_scale;
}

export function beetleFrameAt(durations: readonly number[], time: number): number {
  for (const [index, ms] of durations.entries()) {
    if (time < ms) return index;
    time -= ms;
  }
  return durations.length - 1;
}

const route = (BEETLE_TIMING.directions as readonly Dir8[]).map((direction) => ({
  direction, vector: DIRECTION8_UNIT_VECTORS[direction]
}));

/** Short in-place preview patrol around the Tiled spawn in the reference garden. */
export class ReferenceBeetle {
  private elapsedMs = 0;

  constructor(
    private readonly visual: AnchoredVisual,
    private readonly shadow: AnchoredVisual | null,
    private readonly sheet: SpriteSheetSpec,
    private readonly originX: number,
    private readonly originY: number,
    private readonly gait: keyof typeof gaitTiming = 'walk'
  ) {}

  public advance(deltaMs: number): void {
    const { cycleMs, durations_ms, stride_px: distance } = gaitTiming[this.gait];
    const segmentMs = IDLE_MS + cycleMs * STEPS;
    this.elapsedMs = (this.elapsedMs + deltaMs) % (segmentMs * route.length);
    const i = Math.floor(this.elapsedMs / segmentMs);
    const segment = this.elapsedMs % segmentMs;
    let x = this.originX;
    let y = this.originY;

    for (let j = 0; j < i; j++) {
      const [dx, dy] = route[j]!.vector;
      x += dx * distance * STEPS;
      y += dy * distance * STEPS;
    }

    const { direction, vector: [dx, dy] } = route[i]!;
    const moving = segment >= IDLE_MS;
    const travel = moving ? (segment - IDLE_MS) / cycleMs : 0;
    const worldX = x + dx * distance * travel;
    const worldY = y + dy * distance * travel;
    this.visual.setAnchorPosition(worldX, worldY);
    if (this.shadow) {
      this.shadow.object.setPosition(Math.round(worldX) + SHADOW_OFFSET.x, Math.round(worldY) + SHADOW_OFFSET.y);
    }

    const sprite = this.visual.getSprite();
    if (sprite) {
      const { tag, flipX } = resolveDirectionalTag(moving ? this.gait : 'idle', direction, this.sheet.mirrorWestFromEast);
      // One animated stride spans more world pixels when the same sprite is enlarged.
      const worldScale = this.visual.getWorldFrameRect().width / this.sheet.frame.width;
      const scaleRatio = worldScale / BEETLE_TIMING.ingame_display_scale;
      const sample = Math.round(travel / scaleRatio * durations_ms.length);
      const frame = moving ? sample % durations_ms.length : beetleFrameAt(IDLE, segment);
      applyDirectionalSpriteFrame(sprite, this.sheet, tag, flipX, frame, worldScale);
    }
  }
}
