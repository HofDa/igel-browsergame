import { expectedAsepriteTags, type PropSpec, type SpriteSheetSpec } from './artManifest';

/**
 * Prüft gelieferte Assets gegen das Manifest, damit Fehler beim Export (falsche Rahmengröße,
 * fehlende Tags, falsches Frame-Namensschema) sofort und konkret gemeldet werden statt
 * später als verrutschte Anker oder stumme Animationen aufzufallen.
 */

interface AsepriteFrame {
  frame?: { x: number; y: number; w: number; h: number };
  sourceSize?: { w: number; h: number };
  spriteSourceSize?: { x: number; y: number };
  duration?: number;
}

interface AsepriteTag {
  name: string;
  from: number;
  to: number;
}

export interface AsepriteData {
  frames?: Record<string, AsepriteFrame> | AsepriteFrame[];
  meta?: { frameTags?: AsepriteTag[]; spriteProduction?: Record<string, unknown> };
}

export function atlasResolution(data: AsepriteData | null | undefined): number {
  return data?.meta?.spriteProduction?.resolutionScale === 2 ? 2 : 1;
}

export function validateAsepriteData(data: AsepriteData | null | undefined, sheet: SpriteSheetSpec): string[] {
  const issues: string[] = [];
  if (!data?.frames || !data.meta) {
    return [`${sheet.key}: kein gültiges Aseprite-JSON (frames/meta fehlen)`];
  }

  const frameEntries = Array.isArray(data.frames)
    ? data.frames.map((f, i) => [String(i), f] as const)
    : Object.entries(data.frames);

  const nonNumeric = frameEntries.filter(([name]) => !/^\d+$/.test(name));
  if (nonNumeric.length > 0) {
    issues.push(
      `${sheet.key}: Frame-Namen müssen reine Indizes sein (Aseprite: --filename-format "{frame}"), ` +
        `gefunden z. B. "${nonNumeric[0]?.[0]}"`
    );
  }

  const resolution = atlasResolution(data);
  const width = sheet.frame.width * resolution;
  const height = sheet.frame.height * resolution;
  for (const [name, frame] of frameEntries) {
    const size = frame.sourceSize;
    if (size && (size.w !== width || size.h !== height)) {
      issues.push(
        `${sheet.key}: Frame ${name} ist ${size.w}×${size.h}, erwartet ${width}×${height}`
      );
      break;
    }
  }

  const tags = new Map((data.meta.frameTags ?? []).map((t) => [t.name, t]));
  const requiredAnimations = new Map(
    sheet.animations.filter((a) => a.priority === 'required').map((a) => [a.name, a])
  );

  for (const tagName of expectedAsepriteTags(sheet)) {
    const baseName = tagName.replace(/_(s|sw|w|nw|n|ne|e|se)$/, '');
    const anim = sheet.animations.find((a) => a.name === baseName || a.name === tagName);
    const tag = tags.get(tagName);
    if (!tag) {
      if (requiredAnimations.has(baseName) || requiredAnimations.has(tagName)) {
        issues.push(`${sheet.key}: Pflicht-Tag "${tagName}" fehlt`);
      }
      continue;
    }
    const count = tag.to - tag.from + 1;
    if (anim && count !== anim.frames) {
      issues.push(`${sheet.key}: Tag "${tagName}" hat ${count} Frames, erwartet ${anim.frames}`);
    }
  }

  return issues;
}

/**
 * Prüft Atlas-Frames über eine Abfragefunktion (unabhängig vom Atlas-Format).
 * `getFrameSize` liefert die untrimmte Originalgröße eines Frames oder null.
 */
export function validateAtlasFrames(
  atlasKey: string,
  specs: readonly PropSpec[],
  getFrameSize: (frameId: string) => { width: number; height: number } | null
): string[] {
  const issues: string[] = [];
  for (const spec of specs) {
    const size = getFrameSize(spec.id);
    if (!size) {
      if (spec.priority === 'required') issues.push(`${atlasKey}: Frame "${spec.id}" fehlt`);
      continue;
    }
    if (size.width !== spec.frame.width || size.height !== spec.frame.height) {
      issues.push(
        `${atlasKey}: Frame "${spec.id}" ist ${size.width}×${size.height}, ` +
          `erwartet ${spec.frame.width}×${spec.frame.height}`
      );
    }
  }
  return issues;
}

export function validateTilesetImage(
  key: string,
  image: { width: number; height: number } | null,
  expected: { tileSize: number; columns: number; rows: number }
): string[] {
  if (!image) return [`${key}: Bild fehlt`];
  const w = expected.tileSize * expected.columns;
  const h = expected.tileSize * expected.rows;
  return image.width === w && image.height === h
    ? []
    : [`${key}: Bild ist ${image.width}×${image.height}, erwartet ${w}×${h}`];
}

export interface PixelFrameRect {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  sourceX?: number;
  sourceY?: number;
  sourceWidth?: number;
  sourceHeight?: number;
}

/**
 * Prüft die tatsächlichen Pixel eines Spritesheets:
 * - Alpha nur 0 oder 255 (keine halbtransparenten bzw. „unsichtbaren“ Randpixel)
 * - alle deckenden Farben aus der verbindlichen Palette
 * - echte 1-px-Granularität (kein hochskaliertes Bild aus k×k-Blöcken)
 * - kein Pixel auf dem Rahmenrand (kein Überlaufen in Nachbarframes)
 * - unterste deckende Zeile jedes Frames liegt auf der Ankerzeile bzw. höchstens `groundTolerance`
 *   darunter (Bodenkontakt, kein Schweben)
 */
export function validateSpritePixels(
  key: string,
  rgba: ArrayLike<number>,
  sheetWidth: number,
  frames: readonly PixelFrameRect[],
  palette: ReadonlySet<number>,
  anchorY: number,
  groundTolerance = 0,
  resolution = 1
): string[] {
  const issues: string[] = [];
  const at = (x: number, y: number): number => (y * sheetWidth + x) * 4;
  const alpha = (x: number, y: number): number => rgba[at(x, y) + 3] ?? 0;
  const rgb = (x: number, y: number): number => {
    const i = at(x, y);
    return ((rgba[i] ?? 0) << 16) | ((rgba[i + 1] ?? 0) << 8) | (rgba[i + 2] ?? 0);
  };

  let semiTransparent = 0;
  let anyOpaque = false;
  const offPalette = new Set<number>();
  for (const f of frames) {
    const ox = f.sourceX ?? 0, oy = f.sourceY ?? 0;
    const width = f.sourceWidth ?? f.w, height = f.sourceHeight ?? f.h;
    let lowestOpaqueRow = -1;
    let borderHit = false;
    for (let y = 0; y < f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        const a = alpha(f.x + x, f.y + y);
        if (a !== 0 && a !== 255) semiTransparent++;
        if (a === 0) continue;
        anyOpaque = true;
        if (!palette.has(rgb(f.x + x, f.y + y))) offPalette.add(rgb(f.x + x, f.y + y));
        lowestOpaqueRow = Math.max(lowestOpaqueRow, y + oy);
        if (x + ox === 0 || y + oy === 0 || x + ox === width - 1 || y + oy === height - 1) borderHit = true;
      }
    }
    if (borderHit) issues.push(`${key}: Frame ${f.name} berührt den Rahmenrand`);
    if (lowestOpaqueRow >= 0 && (lowestOpaqueRow < anchorY || lowestOpaqueRow > anchorY + groundTolerance)) {
      issues.push(
        `${key}: Frame ${f.name} steht auf Zeile ${lowestOpaqueRow}, Anker ist ${anchorY}` +
          (groundTolerance ? ` (+${groundTolerance})` : '')
      );
    }
  }
  if (semiTransparent > 0) issues.push(`${key}: ${semiTransparent} halbtransparente Pixel`);
  if (offPalette.size > 0) {
    const sample = [...offPalette].slice(0, 3).map((c) => `#${c.toString(16).padStart(6, '0')}`);
    issues.push(`${key}: ${offPalette.size} Farben außerhalb der Palette (z. B. ${sample.join(', ')})`);
  }

  // In a 2× atlas a 2×2 block is one world pixel; only coarser blocks mean upscaled art.
  for (const k of anyOpaque ? [2, 3, 4].map((m) => m * resolution) : []) {
    const upscaled = frames.every((f) => {
      const ox = f.sourceX ?? 0, oy = f.sourceY ?? 0;
      for (let y = 0; y < f.h; y++) {
        for (let x = 0; x < f.w; x++) {
          const dx = x - ((x + ox) % k), dy = y - ((y + oy) % k);
          const blockAlpha = dx < 0 || dy < 0 ? 0 : alpha(f.x + dx, f.y + dy);
          const blockRgb = dx < 0 || dy < 0 ? 0 : rgb(f.x + dx, f.y + dy);
          if (alpha(f.x + x, f.y + y) !== blockAlpha || rgb(f.x + x, f.y + y) !== blockRgb) return false;
        }
      }
      return true;
    });
    if (upscaled) {
      issues.push(`${key}: Pixelgranularität ${k / resolution}× – Grafik ist hochskaliert statt 1 px = 1 Weltpixel`);
      break;
    }
  }
  return issues;
}
