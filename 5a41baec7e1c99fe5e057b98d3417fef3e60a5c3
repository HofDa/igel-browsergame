import { renderResolution } from '../config/renderResolution';

/**
 * Build-Zeit-Index aller vorhandenen Art-Dateien unter /assets/art.
 *
 * Vite löst den Glob beim Bauen auf: Vorhandene Dateien erhalten gehashte URLs, fehlende
 * tauchen schlicht nicht auf. Dadurch entstehen keine 404-Anfragen für noch nicht gelieferte
 * Assets, und neu abgelegte PNG/JSON-Dateien werden ohne Codeänderung erkannt.
 */
const files = import.meta.glob('/assets/art/**/*.{png,json}', {
  query: '?url',
  import: 'default',
  eager: true
}) as Record<string, string>;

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
  const raw = files[`/assets/art/${relativePath}`] ?? null;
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

export function listArtFiles(): string[] {
  return Object.keys(files).sort();
}
