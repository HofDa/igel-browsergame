import type * as Phaser from 'phaser';
import { BARRIER_GARDEN_BOUNDS } from '../config/barrierGarden';
import type { WorldPoint, WorldRect } from '../config/worldData';
import type { BarrierAssessment, BarrierReachability, BarrierSystem } from '../systems/BarrierSystem';
import type { ClimbSnapshot } from '../systems/ClimbController';
import { DIRECTION8_UNIT_VECTORS } from '../systems/MovementSystem';

export const BARRIER_STATUS = { free: 'frei', climb: 'kletterbar', blocked: 'blockiert', trap: 'Falle' };
const COLORS = { free: 0x9ddc7d, climb: 0xf6c878, blocked: 0xff8b80, trap: 0xdb91f5 };
type Reach = { walking: BarrierReachability; withClimb: BarrierReachability };

export function drawReachability(
  graphics: Phaser.GameObjects.Graphics, reach: Reach | null
): void {
  graphics.clear();
  if (!reach) return;

  graphics.fillStyle(0xe5ad55, 0.34);
  for (const cell of reach.withClimb.cells) graphics.fillRect(cell.x - 2, cell.y - 2, 4, 4);
  graphics.fillStyle(0x65d6a4, 0.37);
  for (const cell of reach.walking.cells) graphics.fillRect(cell.x - 2, cell.y - 2, 4, 4);
}

export function drawBarrierDiagnostics(
  graphics: Phaser.GameObjects.Graphics,
  barriers: BarrierSystem,
  anchor: WorldPoint,
  footprint: WorldRect,
  current: ClimbSnapshot | null,
  last: ClimbSnapshot | null
): void {
  const b = BARRIER_GARDEN_BOUNDS;
  graphics.lineStyle(1, 0x89aba0, 0.7).strokeRect(b.x, b.y, b.width, b.height);
  for (const barrier of barriers.barriers) {
    const direction = barrier.axis === 'x' ? 'right' : 'up';
    const status = barriers.assess(barrier, direction).passability;
    for (const r of barriers.getCollisionRects(barrier.id)) {
      graphics.lineStyle(1, COLORS[status], 0.95).strokeRect(r.x, r.y, r.width, r.height);
      graphics.fillStyle(COLORS[status], 0.11).fillRect(r.x, r.y, r.width, r.height);
    }
    const passage = barriers.getPassage(barrier.id);
    if (passage) {
      graphics.lineStyle(2, COLORS.free, 1).strokeRect(passage.x, passage.y, passage.width, passage.height);
      graphics.fillStyle(COLORS.free, 0.45).fillRect(passage.x, passage.y, passage.width, passage.height);
    }
  }

  const frame = current ?? last;
  if (frame) {
    const { start, end, axis, edgeDistancePx, facing } = frame.plan;
    const [dx, dy] = DIRECTION8_UNIT_VECTORS[facing];
    const edgeX = start.x + (axis === 'x' ? edgeDistancePx * Math.sign(dx) : 0);
    const edgeY = start.y + (axis === 'y' ? edgeDistancePx * Math.sign(dy) : 0);
    const tickX = axis === 'x' ? 0 : 7;
    const tickY = axis === 'y' ? 0 : 7;
    graphics.lineStyle(1, 0xfbe4b9, 0.8).lineBetween(edgeX - tickX, edgeY - tickY, edgeX + tickX, edgeY + tickY);
    graphics.lineStyle(1, 0xffeb8c, 1).lineBetween(start.x, start.y, end.x, end.y);
    graphics.lineStyle(1, 0xf5d272, 1).strokeCircle(start.x, start.y, 3);
    graphics.lineStyle(1, 0x70f0aa, 1).strokeCircle(end.x, end.y, 5);
  }
  const lift = current?.liftPx ?? 0;
  graphics.lineStyle(1, 0x8de8ff, 1)
    .strokeRect(anchor.x + footprint.x, anchor.y + footprint.y, footprint.width, footprint.height)
    .lineBetween(anchor.x - 13, anchor.y + 6, anchor.x + 13, anchor.y + 6);
  graphics.fillStyle(0xffffff, 1).fillRect(anchor.x - 1, anchor.y - 1, 3, 3);
  graphics.lineStyle(1, 0xf5a0ff, 1)
    .lineBetween(anchor.x, anchor.y, anchor.x, anchor.y - lift);
  graphics.fillStyle(0xf5a0ff, 1).fillRect(anchor.x + 2, anchor.y - lift, 3, 1);
}

export function formatBarrierAssessment(assessment: BarrierAssessment): string {
  return `${assessment.heightCm} cm · Grip ${assessment.surfaceGrip.toFixed(2)} · ${assessment.slope}° · ${BARRIER_STATUS[assessment.passability]}`;
}
