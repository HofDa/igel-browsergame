export function distanceAttenuation(distance: number, range: number, falloff: number): number {
  return range > 0 ? Math.max(0, 1 - distance / range) ** falloff : 0;
}
