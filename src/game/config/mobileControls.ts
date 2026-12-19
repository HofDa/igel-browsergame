/** Tuning for the touch controls. Lengths are CSS pixels, speeds are fractions of the full walking speed. */
export const MOBILE_CONTROLS = {
  joystick: {
    diameterPx: 132,
    /** Full speed before the thumb reaches the rim. A larger control doesn't require a longer swipe. */
    travelPx: 56,
    deadZone: 0.1,
    /**
     * Deflection (0..1) → speed, linear in between: a smooth curve, not steps.
     * Below the first point the hedgehog stands still. The speeds are chosen so that the existing rules apply:
     * at full speed 98 px/s, sneaking stays under the 26 px/s at which leaves and gravel become noisy,
     * and walking under the 82 px/s at which the fox hears running.
     */
    speedCurve: [
      [0.24, 0.2],
      [0.35, 0.26],
      [0.75, 0.82],
      [1, 1]
    ] as ReadonlyArray<readonly [number, number]>
  },
  buttons: { curlPx: 60, interactPx: 76, sensePx: 60, gapPx: 14 },
  /** Fastest walk while the senses button is held. */
  senseSpeedCap: 0.45,
  /** How dark the world gets around the scent and sound cues (0..1). */
  senseDim: 0.3
} as const;

export type Gait = 'still' | 'sneak' | 'walk' | 'run';

/** Speed fraction for a joystick deflection of 0..1. */
export function speedForDeflection(deflection: number): number {
  const { deadZone, speedCurve: curve } = MOBILE_CONTROLS.joystick;
  if (!(deflection > deadZone)) return 0;
  const first = curve[0]!;
  if (deflection < first[0]) {
    // Ease out of rest. Crossing the dead zone used to jump straight to 20% speed.
    const t = (deflection - deadZone) / (first[0] - deadZone);
    return first[1] * t * t * (3 - 2 * t);
  }
  for (let i = 1; i < curve.length; i++) {
    const [x0, y0] = curve[i - 1]!;
    const [x1, y1] = curve[i]!;
    if (deflection <= x1) return y0 + ((y1 - y0) * (deflection - x0)) / (x1 - x0);
  }
  return curve[curve.length - 1]![1];
}

/** The name of the gait at a joystick deflection of 0..1. */
export function gaitForDeflection(deflection: number): Gait {
  const curve = MOBILE_CONTROLS.joystick.speedCurve;
  if (!(deflection > MOBILE_CONTROLS.joystick.deadZone)) return 'still';
  if (deflection < curve[1]![0]) return 'sneak';
  return deflection < curve[2]![0] ? 'walk' : 'run';
}
