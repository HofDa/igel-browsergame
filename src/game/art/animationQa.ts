import type { Dir8 } from './artManifest';

/**
 * Reine, engine-unabhängige QA-Analyse für Pixel-Art-Animationen (läuft sowohl in
 * Vitest als auch im interaktiven Browser-QA-Viewer ohne Texture-Reuploads).
 */

export interface QaFrameData {
  index: number;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export interface QaRegionMask {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface QaThresholds {
  /** Maximal erlaubte vertikale Abweichung des unteren Bodenkontakts (px) */
  maxGroundJitterPx: number;
  /** Maximal erlaubte Veränderung der sichtbaren Körperhöhe zwischen zwei Frames (px) */
  maxHeightDeltaPx: number;
  /** Maximal erlaubter Anteil geänderter geschützter Pixel bezogen auf die Frame-Fläche */
  maxProtectedFlickerRatio: number;
  /** Minimale Silhouetten-Überlappung (IoU) zweier aufeinanderfolgender Frames */
  minSilhouetteIoU: number;
  /** Maximal erlaubter Sprung der Loop-Naht (letzter → erster Frame) bezogen auf Silhouette */
  maxLoopWrapJumpRatio: number;
}

export const DEFAULT_QA_THRESHOLDS: QaThresholds = {
  maxGroundJitterPx: 0,
  maxHeightDeltaPx: 1,
  maxProtectedFlickerRatio: 0.08,
  minSilhouetteIoU: 0.85,
  maxLoopWrapJumpRatio: 0.25
};

export type QaIssueSeverity = 'error' | 'warning';

export type QaIssueKind =
  | 'duplicate_frame'
  | 'loop_duplicate'
  | 'ground_jitter'
  | 'silhouette_jump'
  | 'protected_flicker'
  | 'loop_jump'
  | 'direction_mismatch';

export interface QaIssue {
  severity: QaIssueSeverity;
  kind: QaIssueKind;
  animation: string;
  dir: Dir8 | 'all';
  frameIndex?: number;
  message: string;
}

export interface TransitionMetrics {
  fromIndex: number;
  toIndex: number;
  isLoopWrap: boolean;
  changedPixels: number;
  intentionalChangedPixels: number;
  protectedChangedPixels: number;
  protectedFlickerRatio: number;
  silhouetteDiffPixels: number;
  silhouetteIoU: number;
  heightDeltaPx: number;
  widthDeltaPx: number;
  groundDeltaPx: number;
  centroidShiftPx: number;
  isIdentical: boolean;
}

export interface FrameBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
  groundY: number;
  centroidX: number;
  centroidY: number;
  opaqueCount: number;
}

export interface AnimationClipQaReport {
  animation: string;
  dir: Dir8;
  frameCount: number;
  cycleDurationMs: number;
  nominalFps: number;
  frameBounds: FrameBounds[];
  transitions: TransitionMetrics[];
  duplicatePairs: Array<[number, number]>;
  groundLineMinY: number;
  groundLineMaxY: number;
  groundJitterPx: number;
  minSilhouetteIoU: number;
  maxHeightDeltaPx: number;
  maxChangedPixels: number;
  maxProtectedChangedPixels: number;
  maxProtectedFlickerRatio: number;
  loopWrapTransition: TransitionMetrics | null;
  issues: QaIssue[];
  passed: boolean;
}

export interface DirectionConsistencyReport {
  animation: string;
  directionsChecked: Dir8[];
  groundLineMinY: number;
  groundLineMaxY: number;
  heightMinPx: number;
  heightMaxPx: number;
  cycleDurationMinMs: number;
  cycleDurationMaxMs: number;
  issues: QaIssue[];
  passed: boolean;
}

export interface SpriteSheetQaReport {
  clips: Record<string, AnimationClipQaReport>;
  directionConsistency: Record<string, DirectionConsistencyReport>;
  allIssues: QaIssue[];
  errorCount: number;
  warningCount: number;
  passed: boolean;
}

export interface AsepriteSheetFrameEntry {
  frame: { x: number; y: number; w: number; h: number };
  duration?: number;
  /** Packed sheets keep only the drawn part of a frame: where it sits, and how large the whole frame is. */
  spriteSourceSize?: { x: number; y: number };
  sourceSize?: { w: number; h: number };
}

export interface AsepriteSheetData {
  frames: Record<string, AsepriteSheetFrameEntry> | AsepriteSheetFrameEntry[];
  meta: {
    frameTags?: Array<{ name: string; from: number; to: number }>;
  };
}

const DIRECTION_RING: readonly Dir8[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

function isInsideMasks(x: number, y: number, masks: readonly QaRegionMask[]): boolean {
  for (let i = 0; i < masks.length; i++) {
    const m = masks[i]!;
    if (x >= m.x && x < m.x + m.width && y >= m.y && y < m.y + m.height) {
      return true;
    }
  }
  return false;
}

function mirrorMasksX(masks: readonly QaRegionMask[], frameWidth = 48): QaRegionMask[] {
  return masks.map((m) => ({
    ...m,
    x: frameWidth - (m.x + m.width)
  }));
}

/**
 * Liefert definierte Nutzbewegungs-Masken für den 48×48-Igel pro Animation und Blickrichtung,
 * damit gewünschte Bewegung (z. B. Pfoten, Schnauze, äußerste Kronenhebe) von unerwünschtem
 * Stachel- oder Rumpfflimmern sauber getrennt wird.
 */
export function getDefaultHedgehogIntentionalMasks(animation: string, dir: Dir8): QaRegionMask[] {
  const isEastMirror = dir === 'e' || dir === 'se' || dir === 'ne';
  const baseDir: Dir8 =
    dir === 'e' ? 'w' : dir === 'se' ? 'sw' : dir === 'ne' ? 'nw' : dir;

  let masks: QaRegionMask[];
  if (animation === 'idle') {
    masks = [{ label: 'dorsal_breath_rim', x: 10, y: 1, width: 28, height: 9 }];
  } else if (animation === 'idle_twitch') {
    if (baseDir === 'n') {
      masks = [
        { label: 'ears_and_crown', x: 7, y: 1, width: 34, height: 11 }
      ];
    } else if (baseDir === 's') {
      masks = [
        { label: 'ears_and_crown', x: 7, y: 10, width: 34, height: 9 },
        { label: 'nose', x: 19, y: 24, width: 10, height: 8 }
      ];
    } else {
      masks = [
        { label: 'ear_and_crown', x: 4, y: 1, width: 28, height: 19 },
        { label: 'snout_tip', x: 0, y: 22, width: 12, height: 12 }
      ];
    }
  } else if (animation === 'sniff') {
    if (baseDir === 'n') {
      masks = [{ label: 'ears_and_forehead', x: 8, y: 1, width: 32, height: 10 }];
    } else if (baseDir === 's') {
      masks = [
        { label: 'muzzle_and_face', x: 14, y: 19, width: 20, height: 16 },
        { label: 'forehead_crest', x: 15, y: 1, width: 18, height: 7 }
      ];
    } else if (baseDir === 'sw') {
      masks = [
        { label: 'snout_and_face', x: 3, y: 20, width: 16, height: 15 },
        { label: 'ear_and_forehead', x: 17, y: 1, width: 14, height: 19 }
      ];
    } else if (baseDir === 'w') {
      masks = [
        { label: 'snout_and_face', x: 0, y: 19, width: 16, height: 15 },
        { label: 'ear_and_forehead', x: 15, y: 1, width: 14, height: 19 }
      ];
    } else {
      // nw
      masks = [
        { label: 'snout_cheek', x: 2, y: 19, width: 12, height: 13 },
        { label: 'ear_and_forehead', x: 5, y: 1, width: 25, height: 18 }
      ];
    }
  } else {
    // walk / explore / flee
    masks = [
      { label: 'paws_and_lower_belly', x: 6, y: 34, width: 36, height: 9 },
      { label: 'dorsal_crown_rim', x: 10, y: 1, width: 28, height: 9 }
    ];
    if (baseDir === 'w' || baseDir === 'sw' || baseDir === 'nw') {
      masks.push({ label: 'snout_nod', x: 0, y: 23, width: 8, height: 9 });
    }
  }

  return isEastMirror ? mirrorMasksX(masks, 48) : masks;
}

/**
 * Extrahiert alle Animations-Frames als RGBA-Scheiben je Aseprite-Tag.
 */
export function extractFramesFromRgba(
  rgba: ArrayLike<number>,
  sheetWidth: number,
  data: AsepriteSheetData
): Map<string, { frames: QaFrameData[]; durationsMs: number[] }> {
  const entries = Array.isArray(data.frames)
    ? data.frames
    : Object.keys(data.frames)
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => (data.frames as Record<string, AsepriteSheetFrameEntry>)[k]!);

  const result = new Map<string, { frames: QaFrameData[]; durationsMs: number[] }>();
  for (const tag of data.meta.frameTags ?? []) {
    const frames: QaFrameData[] = [];
    const durationsMs: number[] = [];
    for (let idx = tag.from; idx <= tag.to; idx++) {
      const entry = entries[idx];
      if (!entry?.frame) continue;
      const { x, y, w, h } = entry.frame;
      const { w: width, h: height } = entry.sourceSize ?? entry.frame;
      const { x: left, y: top } = entry.spriteSourceSize ?? { x: 0, y: 0 };
      const slice = new Uint8ClampedArray(width * height * 4);
      for (let row = 0; row < h; row++) {
        const srcStart = ((y + row) * sheetWidth + x) * 4;
        const dstStart = ((top + row) * width + left) * 4;
        for (let col = 0; col < w * 4; col++) {
          slice[dstStart + col] = rgba[srcStart + col] ?? 0;
        }
      }
      frames.push({ index: idx - tag.from, width, height, rgba: slice });
      durationsMs.push(entry.duration ?? 100);
    }
    result.set(tag.name, { frames, durationsMs });
  }
  return result;
}

export function computeFrameBounds(frame: QaFrameData): FrameBounds {
  const { width, height, rgba } = frame;
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  let sumX = 0;
  let sumY = 0;
  let opaqueCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3] ?? 0;
      if (a === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sumX += x;
      sumY += y;
      opaqueCount++;
    }
  }

  if (opaqueCount === 0) {
    return {
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0,
      width: 0,
      height: 0,
      groundY: -1,
      centroidX: 0,
      centroidY: 0,
      opaqueCount: 0
    };
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
    groundY: maxY,
    centroidX: sumX / opaqueCount,
    centroidY: sumY / opaqueCount,
    opaqueCount
  };
}

export function compareFramePair(
  prev: QaFrameData,
  curr: QaFrameData,
  prevBounds: FrameBounds,
  currBounds: FrameBounds,
  intentionalMasks: readonly QaRegionMask[],
  isLoopWrap: boolean
): TransitionMetrics {
  const { width, height } = prev;
  let changedPixels = 0;
  let intentionalChangedPixels = 0;
  let protectedChangedPixels = 0;
  let unionOpaque = 0;
  let interOpaque = 0;
  let silhouetteDiffPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a1 = prev.rgba[i + 3] ?? 0;
      const a2 = curr.rgba[i + 3] ?? 0;
      const o1 = a1 > 0;
      const o2 = a2 > 0;
      if (o1 || o2) unionOpaque++;
      if (o1 && o2) interOpaque++;
      if (o1 !== o2) silhouetteDiffPixels++;

      const same =
        o1 === o2 &&
        (!o1 ||
          (prev.rgba[i] === curr.rgba[i] &&
            prev.rgba[i + 1] === curr.rgba[i + 1] &&
            prev.rgba[i + 2] === curr.rgba[i + 2]));
      if (!same) {
        changedPixels++;
        if (isInsideMasks(x, y, intentionalMasks)) {
          intentionalChangedPixels++;
        } else {
          protectedChangedPixels++;
        }
      }
    }
  }

  const silhouetteIoU = unionOpaque > 0 ? interOpaque / unionOpaque : 1;
  const protectedFlickerRatio = unionOpaque > 0 ? protectedChangedPixels / unionOpaque : 0;

  return {
    fromIndex: prev.index,
    toIndex: curr.index,
    isLoopWrap,
    changedPixels,
    intentionalChangedPixels,
    protectedChangedPixels,
    protectedFlickerRatio,
    silhouetteDiffPixels,
    silhouetteIoU,
    heightDeltaPx: Math.abs(currBounds.height - prevBounds.height),
    widthDeltaPx: Math.abs(currBounds.width - prevBounds.width),
    groundDeltaPx: Math.abs(currBounds.groundY - prevBounds.groundY),
    centroidShiftPx: Math.hypot(
      currBounds.centroidX - prevBounds.centroidX,
      currBounds.centroidY - prevBounds.centroidY
    ),
    isIdentical: changedPixels === 0
  };
}

export interface AnalyzeClipOptions {
  durationsMs?: readonly number[];
  intentionalMasks?: readonly QaRegionMask[];
  /** Indizes i, bei denen F[i] == F[i+1] ausdrücklich als gewollte Pause erlaubt ist */
  allowedPauseFrames?: ReadonlySet<number>;
  thresholds?: Partial<QaThresholds>;
  checkLoop?: boolean;
}

export function analyzeAnimationClip(
  animation: string,
  dir: Dir8,
  frames: readonly QaFrameData[],
  options: AnalyzeClipOptions = {}
): AnimationClipQaReport {
  const thresholds: QaThresholds = { ...DEFAULT_QA_THRESHOLDS, ...options.thresholds };
  const intentionalMasks =
    options.intentionalMasks ?? getDefaultHedgehogIntentionalMasks(animation, dir);
  const checkLoop = options.checkLoop ?? animation !== 'idle_twitch';

  const frameBounds = frames.map(computeFrameBounds);
  const durations = options.durationsMs ?? frames.map(() => 100);
  const cycleDurationMs = durations.reduce((acc, d) => acc + d, 0);
  const nominalFps = cycleDurationMs > 0 ? (frames.length * 1000) / cycleDurationMs : 0;

  const groundYs = frameBounds.filter((b) => b.opaqueCount > 0).map((b) => b.groundY);
  const groundLineMinY = groundYs.length > 0 ? Math.min(...groundYs) : -1;
  const groundLineMaxY = groundYs.length > 0 ? Math.max(...groundYs) : -1;
  const groundJitterPx = groundLineMinY >= 0 ? groundLineMaxY - groundLineMinY : 0;

  const transitions: TransitionMetrics[] = [];
  const duplicatePairs: Array<[number, number]> = [];
  const issues: QaIssue[] = [];

  if (groundJitterPx > thresholds.maxGroundJitterPx) {
    issues.push({
      severity: 'error',
      kind: 'ground_jitter',
      animation,
      dir,
      message: `${animation}_${dir}: Bodenkontakt schwankt um ${groundJitterPx} px (Zeile ${groundLineMinY}..${groundLineMaxY})`
    });
  }

  for (let i = 0; i < frames.length; i++) {
    const isWrap = i === frames.length - 1;
    if (isWrap && !checkLoop) continue;
    if (frames.length <= 1) continue;
    const nextIdx = (i + 1) % frames.length;
    const tm = compareFramePair(
      frames[i]!,
      frames[nextIdx]!,
      frameBounds[i]!,
      frameBounds[nextIdx]!,
      intentionalMasks,
      isWrap
    );
    transitions.push(tm);

    if (tm.isIdentical && !options.allowedPauseFrames?.has(i)) {
      duplicatePairs.push([i, nextIdx]);
      issues.push({
        severity: isWrap ? 'error' : 'warning',
        kind: isWrap ? 'loop_duplicate' : 'duplicate_frame',
        animation,
        dir,
        frameIndex: i,
        message: `${animation}_${dir}: identische Nachbarframes F${i} == F${nextIdx}${isWrap ? ' (Loop-Pause)' : ''}`
      });
    }

    if (tm.heightDeltaPx > thresholds.maxHeightDeltaPx) {
      issues.push({
        severity: 'error',
        kind: 'silhouette_jump',
        animation,
        dir,
        frameIndex: nextIdx,
        message: `${animation}_${dir}: Höhensprung ${tm.heightDeltaPx} px bei F${i}->F${nextIdx}`
      });
    }

    if (tm.silhouetteIoU < thresholds.minSilhouetteIoU) {
      issues.push({
        severity: 'error',
        kind: isWrap ? 'loop_jump' : 'silhouette_jump',
        animation,
        dir,
        frameIndex: nextIdx,
        message: `${animation}_${dir}: Silhouetten-IoU ${tm.silhouetteIoU.toFixed(3)} unter ${thresholds.minSilhouetteIoU} bei F${i}->F${nextIdx}`
      });
    }

    if (tm.protectedFlickerRatio > thresholds.maxProtectedFlickerRatio) {
      issues.push({
        severity: 'error',
        kind: 'protected_flicker',
        animation,
        dir,
        frameIndex: nextIdx,
        message: `${animation}_${dir}: ${tm.protectedChangedPixels} geschützte Pixel (${(tm.protectedFlickerRatio * 100).toFixed(1)} %) flimmern bei F${i}->F${nextIdx}`
      });
    }

    if (isWrap && frameBounds[0]!.opaqueCount > 0) {
      const wrapJumpRatio = tm.silhouetteDiffPixels / frameBounds[0]!.opaqueCount;
      if (wrapJumpRatio > thresholds.maxLoopWrapJumpRatio) {
        issues.push({
          severity: 'error',
          kind: 'loop_jump',
          animation,
          dir,
          frameIndex: 0,
          message: `${animation}_${dir}: starker Loop-Übergang F${i}->F0 (${(wrapJumpRatio * 100).toFixed(1)} % Silhouette)`
        });
      }
    }
  }

  const minSilhouetteIoU =
    transitions.length > 0 ? Math.min(...transitions.map((t) => t.silhouetteIoU)) : 1;
  const maxHeightDeltaPx =
    transitions.length > 0 ? Math.max(...transitions.map((t) => t.heightDeltaPx)) : 0;
  const maxChangedPixels =
    transitions.length > 0 ? Math.max(...transitions.map((t) => t.changedPixels)) : 0;
  const maxProtectedChangedPixels =
    transitions.length > 0 ? Math.max(...transitions.map((t) => t.protectedChangedPixels)) : 0;
  const maxProtectedFlickerRatio =
    transitions.length > 0 ? Math.max(...transitions.map((t) => t.protectedFlickerRatio)) : 0;
  const loopWrapTransition = transitions.find((t) => t.isLoopWrap) ?? null;

  return {
    animation,
    dir,
    frameCount: frames.length,
    cycleDurationMs,
    nominalFps,
    frameBounds,
    transitions,
    duplicatePairs,
    groundLineMinY,
    groundLineMaxY,
    groundJitterPx,
    minSilhouetteIoU,
    maxHeightDeltaPx,
    maxChangedPixels,
    maxProtectedChangedPixels,
    maxProtectedFlickerRatio,
    loopWrapTransition,
    issues,
    passed: issues.every((i) => i.severity !== 'error')
  };
}

export function analyzeDirectionConsistency(
  animation: string,
  clipsByDir: Partial<Record<Dir8, AnimationClipQaReport>>,
  thresholds: Partial<QaThresholds> = {}
): DirectionConsistencyReport {
  const maxGroundJitterPx = thresholds.maxGroundJitterPx ?? DEFAULT_QA_THRESHOLDS.maxGroundJitterPx;
  const checked = DIRECTION_RING.filter((d) => Boolean(clipsByDir[d]));
  const issues: QaIssue[] = [];

  if (checked.length === 0) {
    return {
      animation,
      directionsChecked: [],
      groundLineMinY: -1,
      groundLineMaxY: -1,
      heightMinPx: 0,
      heightMaxPx: 0,
      cycleDurationMinMs: 0,
      cycleDurationMaxMs: 0,
      issues,
      passed: false
    };
  }

  const groundMin = Math.min(...checked.map((d) => clipsByDir[d]!.groundLineMinY));
  const groundMax = Math.max(...checked.map((d) => clipsByDir[d]!.groundLineMaxY));
  const heights = checked.flatMap((d) =>
    clipsByDir[d]!.frameBounds.filter((b) => b.opaqueCount > 0).map((b) => b.height)
  );
  const heightMinPx = Math.min(...heights);
  const heightMaxPx = Math.max(...heights);
  const durations = checked.map((d) => clipsByDir[d]!.cycleDurationMs);
  const cycleDurationMinMs = Math.min(...durations);
  const cycleDurationMaxMs = Math.max(...durations);

  if (checked.length < 8) {
    issues.push({
      severity: 'error',
      kind: 'direction_mismatch',
      animation,
      dir: 'all',
      message: `${animation}: nur ${checked.length}/8 Richtungen vorhanden`
    });
  }

  if (groundMax - groundMin > maxGroundJitterPx) {
    issues.push({
      severity: 'error',
      kind: 'direction_mismatch',
      animation,
      dir: 'all',
      message: `${animation}: Bodenlinie variiert zwischen Richtungen (${groundMin}..${groundMax})`
    });
  }

  if (cycleDurationMaxMs - cycleDurationMinMs > 40) {
    issues.push({
      severity: 'error',
      kind: 'direction_mismatch',
      animation,
      dir: 'all',
      message: `${animation}: Zyklusdauer inkonsistent (${cycleDurationMinMs}..${cycleDurationMaxMs} ms)`
    });
  }

  return {
    animation,
    directionsChecked: checked,
    groundLineMinY: groundMin,
    groundLineMaxY: groundMax,
    heightMinPx,
    heightMaxPx,
    cycleDurationMinMs,
    cycleDurationMaxMs,
    issues,
    passed: issues.every((i) => i.severity !== 'error')
  };
}

export function analyzeSpriteSheetQa(
  rgba: ArrayLike<number>,
  sheetWidth: number,
  asepriteData: AsepriteSheetData,
  options: { thresholds?: Partial<QaThresholds>; allowedPauseFrames?: ReadonlySet<number> } = {}
): SpriteSheetQaReport {
  const extracted = extractFramesFromRgba(rgba, sheetWidth, asepriteData);
  const clips: Record<string, AnimationClipQaReport> = {};
  const byAnim: Record<string, Partial<Record<Dir8, AnimationClipQaReport>>> = {};

  for (const [tag, entry] of extracted) {
    const match =
      /^(idle_twitch|idle|walk|sniff|forage_scratch|forage_pull|forage_rummage|forage_probe)_(n|ne|e|se|s|sw|w|nw)$/.exec(
        tag
      );
    if (!match) continue;
    const animation = match[1]!;
    const dir = match[2] as Dir8;
    const report = analyzeAnimationClip(animation, dir, entry.frames, {
      durationsMs: entry.durationsMs,
      thresholds: options.thresholds,
      allowedPauseFrames: options.allowedPauseFrames,
      checkLoop: animation !== 'idle_twitch' && !animation.startsWith('forage_')
    });
    clips[tag] = report;
    byAnim[animation] ??= {};
    byAnim[animation]![dir] = report;
  }

  const directionConsistency: Record<string, DirectionConsistencyReport> = {};
  for (const [animation, dirMap] of Object.entries(byAnim)) {
    directionConsistency[animation] = analyzeDirectionConsistency(
      animation,
      dirMap,
      options.thresholds
    );
  }

  const allIssues = [
    ...Object.values(clips).flatMap((c) => c.issues),
    ...Object.values(directionConsistency).flatMap((d) => d.issues)
  ];
  const errorCount = allIssues.filter((i) => i.severity === 'error').length;
  const warningCount = allIssues.filter((i) => i.severity === 'warning').length;

  return {
    clips,
    directionConsistency,
    allIssues,
    errorCount,
    warningCount,
    passed: errorCount === 0
  };
}

/**
 * Erzeugt ein pixelgenaues RGBA-Diff-Overlay zweier Frames:
 * - Cyan (`#48e8ff`): geänderte Pixel innerhalb der definierten Nutzbewegungs-Masken
 * - Magenta (`#ff4080`): unerwartete Pixeländerungen in geschützten Zonen (z. B. Stachelflimmern)
 */
export function computeFrameDiffOverlay(
  prevRgba: ArrayLike<number>,
  currRgba: ArrayLike<number>,
  width: number,
  height: number,
  intentionalMasks: readonly QaRegionMask[] = []
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a1 = prevRgba[i + 3] ?? 0;
      const a2 = currRgba[i + 3] ?? 0;
      const o1 = a1 > 0;
      const o2 = a2 > 0;
      const same =
        o1 === o2 &&
        (!o1 ||
          (prevRgba[i] === currRgba[i] &&
            prevRgba[i + 1] === currRgba[i + 1] &&
            prevRgba[i + 2] === currRgba[i + 2]));
      if (same) continue;

      if (isInsideMasks(x, y, intentionalMasks)) {
        out[i] = 72;
        out[i + 1] = 232;
        out[i + 2] = 255;
        out[i + 3] = 210;
      } else {
        out[i] = 255;
        out[i + 1] = 64;
        out[i + 2] = 128;
        out[i + 3] = 235;
      }
    }
  }
  return out;
}
