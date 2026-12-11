import type { Dir8 } from './artManifest';

const DIAGONALS: ReadonlySet<Dir8> = new Set<Dir8>(['ne', 'nw', 'se', 'sw']);

/**
 * Rein visuelle Blickrichtungs-Glättung: Diagonaltasten werden fast nie exakt gleichzeitig
 * losgelassen. Fällt die Richtung binnen `graceMs` von einer Diagonalen auf eine ihrer beiden
 * Komponenten zurück (z. B. „ne“ → „e“), bleibt die Darstellung diagonal. Die Bewegung selbst
 * (Geschwindigkeit, Kollision) wird davon nicht beeinflusst.
 */
export class VisualFacing {
  private lastDiagonal: Dir8 | null = null;
  private lastDiagonalAtMs = -Infinity;

  constructor(private readonly graceMs = 120) {}

  public reset(): void {
    this.lastDiagonal = null;
    this.lastDiagonalAtMs = -Infinity;
  }

  public resolve(next: Dir8, nowMs: number): Dir8 {
    if (DIAGONALS.has(next)) {
      this.lastDiagonal = next;
      this.lastDiagonalAtMs = nowMs;
      return next;
    }
    const diag = this.lastDiagonal;
    if (diag && nowMs - this.lastDiagonalAtMs <= this.graceMs && diag.includes(next)) {
      return diag;
    }
    this.lastDiagonal = null;
    return next;
  }
}
