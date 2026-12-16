// The feet of the owl, the oak sprite and the flight path share this branch.
import { wx } from './worldLayout';

// Legacy coordinates for worldData.ts; everything else uses `owlOak` (see worldLayout.ts).
export const LEGACY_OWL_OAK = {
  id: 'clearing_old_oak',
  x: 4708, y: 513,
  branchX: 72, branchHeight: 106,
  width: 300, height: 300, rootY: 282
} as const;

export const owlOak = { ...LEGACY_OWL_OAK, x: wx(LEGACY_OWL_OAK.x) } as const;

export const owlPerch = { x: owlOak.x + owlOak.branchX, y: owlOak.y - owlOak.branchHeight };
