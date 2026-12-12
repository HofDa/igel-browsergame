import type { WorldPoint } from '../config/worldData';

// Stable keys for the saved world flags. Each tree has at most one usable leaf per night.
export const leafFlag = (night: number, p: WorldPoint) => `me051_${p.x}_${p.y}_n${night}`;
export const compostFlag = (heapId: string) => 'me061_compost_' + heapId;
export const leafTint = (p: WorldPoint) => Math.round(p.x + p.y) % 3;
