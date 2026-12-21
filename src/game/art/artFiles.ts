import { renderResolution } from '../config/renderResolution';

/**
 * Build-Zeit-Index aller vorhandenen Art-Dateien unter /assets/art und der gepackten Tiere unter /assets/packed.
 *
 * Vite löst den Glob beim Bauen auf: Vorhandene Dateien erhalten gehashte URLs, fehlende
 * tauchen schlicht nicht auf. Dadurch entstehen keine 404-Anfragen für noch nicht gelieferte
 * Assets, und neu abgelegte PNG/JSON-Dateien werden ohne Codeänderung erkannt.
 */
const files = import.meta.glob(['/assets/art/{props,tilesets}/**/*.{png,json}', '!/assets/art/props/scenery-v9/**'], {
  query: '?url',
  import: 'default',
  eager: true
}) as Record<string, string>;

/**
 * Animals and landscape come from `tools/art/pack-sheets.mjs`: the same drawings as in assets/art, but the animals are
 * cut to their pixels, so a phone needs a fifth of the graphics memory, and the landscape is two files instead of two
 * hundred. `npm run dev` and `npm run build` pack new ones.
 */
const packed = import.meta.glob(
  ['/assets/packed/**/*.{webp,png,json}', '!/assets/packed/tables*.json', '!/assets/packed/.pack-cache.json'],
  {
    query: '?url',
    import: 'default',
    eager: true
  }
) as Record<string, string>;

/**
 * Löst root-relative Vite-Dev-URLs (`/assets/...`) relativ zum Projektstamm der aktuellen
 * Modul-URL auf, damit Assets auch hinter Subpath-Reverse-Proxys (z. B. `/proxy/8080/`)
 * ohne 404 geladen werden. Bereits vollständige HTTP(S)- oder File-URLs bleiben unverändert.
 */
export function normalizeArtUrl(raw: string, moduleUrl: string = import.meta.url): string {
  if (raw.startsWith('/assets/') && /^https?:/.test(moduleUrl)) {
    return new URL(raw.slice(1), new URL('../../../', moduleUrl)).href;
  }
  return raw;
}

/** Liefert die auslieferbare URL zu einem Pfad relativ zu /assets/art – oder null. */
export function resolveArtFile(relativePath: string): string | null {
  const webpKey = relativePath.endsWith('.png') ? `/assets/packed/${relativePath.slice(0, -4)}.webp` : null;
  const raw =
    (webpKey ? packed[webpKey] : undefined) ??
    packed[`/assets/packed/${relativePath}`] ??
    files[`/assets/art/${relativePath}`] ??
    null;
  return raw ? normalizeArtUrl(raw) : null;
}

export function resolveAsepriteFiles(files: { png: string; json?: string }): [string | null, string | null] {
  const png = resolveArtFile(files.png);
  const json = files.json ? resolveArtFile(files.json) : null;
  if (renderResolution() === 2 && files.json) {
    const densePng = resolveArtFile(files.png.replace(/\.png$/, '_2x.png'));
    const denseJson = resolveArtFile(files.json.replace(/\.json$/, '_2x.json'));
    if (densePng && denseJson) return [densePng, denseJson];
  }
  return [png, json];
}
