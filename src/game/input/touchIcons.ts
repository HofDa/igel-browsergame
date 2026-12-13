import type { InteractionAction } from '../systems/InteractionTargets';

export type TouchIcon = InteractionAction | 'curl' | 'uncurl' | 'sense' | 'none';

/**
 * 16x16 shaded crisp-pixel SVG motifs matching the JourneyHud palette (statIcons.ts).
 * Dark pine rim + warm chestnut/gold/emerald tones stay legible by dusk and deep night.
 */
const SVG_PATHS: Readonly<Record<TouchIcon, string>> = {
  // Spiny chestnut hedgehog ball with distinct radial quill tips
  curl: `
    <path fill="#141e19" d="M7 0h2v2h2V1h2v2h2v2h-1v2h2v2h-2v2h1v2h-2v2h-2v-1H9v2H7v-2H5v1H3v-2H1v-2h1V9H0V7h2V5H1V3h2V1h2v1h2z"/>
    <path fill="#6d4229" d="M7 2h2v1h2v1h1v1h1v2h1v2h-1v2h-1v1h-1v1H9v1H7v-1H5v-1H4v-1H3V9H2V7h1V5h1V4h1V3h2z"/>
    <path fill="#a46c41" d="M6 4h4v1h2v2h1v2h-1v2h-2v1H6v-1H4V9H3V7h1V5h2z"/>
    <path fill="#f3d388" d="M7 1h2v2H7zm4 1h2v2h-2zM3 2h2v2H3zm10 5h2v2h-2zM1 7h2v2H1zm10 5h2v2h-2zm-8 0h2v2H3zm4 1h2v2H7zM6 5h1v2H6zm3 0h1v2H9zm-4 3h2v1H5zm4 0h2v1H9zm-2 2h2v1H7z"/>
    <path fill="#fff3c8" d="M7 1h1v1H7zm5 2h1v1h-1zM3 3h1v1H3zm11 4h1v1h-1zM6 5h1v1H6zm3 3h1v1H9z"/>`,

  // Uncurled little hedgehog standing on warm paws
  uncurl: `
    <path fill="#141e19" d="M5 3h5v1h2v2h1v1h2v3h-1v1h-2v2h-2v-1H6v1H4v-2H2V9H1V6h1V5h2V4h1z"/>
    <path fill="#6f432b" d="M5 4h5v1h1v1h1v4h-1v1H4v-1H2V6h2V5h1z"/>
    <path fill="#a66f46" d="M5 5h4v1h1v3H3V6h2z"/>
    <path fill="#f4d898" d="M6 4h1v2H6zm2 1h1v2H8zM4 6h1v2H4zm3 2h1v1H7z"/>
    <path fill="#f2dbb8" d="M10 6h2v1h2v3h-4z"/>
    <path fill="#141e19" d="M14 7h1v2h-1zm-2 0h1v1h-1z"/>
    <path fill="#d8a26a" d="M4 11h2v2H4zm6 0h2v2h-2z"/>`,

  // Expressive hedgehog head in profile sniffing two curling golden scent ribbons
  sense: `
    <path fill="#141e19" d="M2 4h4v1h2v1h1v2h2v3H9v1H7v1H2v-1H1V6h1z"/>
    <path fill="#6d4229" d="M2 5h4v1h1v6H2V6z"/>
    <path fill="#a66d42" d="M2 6h3v5H2z"/>
    <path fill="#f3d48c" d="M3 5h1v2H3zM2 8h2v1H2zm2 2h1v1H4z"/>
    <path fill="#f2d9b6" d="M6 7h2v1h2v3H6z"/>
    <path fill="#141e19" d="M7 8h1v1H7zm3 1h1v2h-1z"/>
    <path fill="#141e19" d="M11 6h2v2h-2zm1-2h2v2h-2zm-1-2h2v2h-2zm2 5h2v2h-2zm1-2h2v2h-2zm-1-3h2v2h-2z" opacity="0.45"/>
    <path fill="#ffdc7a" d="M11 6h1v2h-1zm1-2h1v2h-1zm-1-2h1v2h-1zm2 5h1v2h-1zm1-2h1v2h-1zm-1-2h1v2h-1z"/>
    <path fill="#fff6cc" d="M11 2h1v1h-1zm1 2h1v1h-1zm2 1h1v1h-1zm-1 2h1v1h-1z"/>`,

  // Shaded emerald-gold beetle (foraging treat)
  eat: `
    <path fill="#141e19" d="M4 2h2v2h4V2h2v2h-1v1h2v2h2v2h-2v2h2v2h-3v-1h-1v2H5v-2H4v1H1v-2h2V9H1V7h2V5h2V4H4z"/>
    <path fill="#4b8c58" d="M5 5h6v1h1v5h-1v2H5v-2H4V6h1z"/>
    <path fill="#84c96d" d="M6 6h4v5H6z"/>
    <path fill="#ffe084" d="M7 4h2v2H7zm0 3h2v3H7z"/>
    <path fill="#fff4cc" d="M6 7h1v2H6z"/>`,

  // Warm paw print for digging/foraging hidden prey
  dig: `
    <path fill="#141e19" d="M4 2h3v4H4zm5 0h3v4H9zM1 6h3v4H1zm11 0h3v4h-3zM5 7h6v1h2v5h-3v-1H6v1H3V8h2z"/>
    <path fill="#cf934e" d="M5 3h1v2H5zm5 0h1v2h-1zM2 7h1v2H2zm11 0h1v2h-1zM5 8h6v1h1v3h-2v-1H6v1H4V9h1z"/>
    <path fill="#ffe08c" d="M5 3h1v1H5zm5 0h1v1h-1zM5 8h6v2H5z"/>`,

  // Dry-stone garden step with bright golden climb arrow above
  climb: `
    <path fill="#141e19" d="M7 1h2v1h1v1h1v1h1v2H9v2H7V6H4V4h1V3h1V2h1zM1 9h14v6H1z"/>
    <path fill="#ffdc7a" d="M7 2h2v1h1v1h1v1H9v3H7V5H5V4h1V3h1z"/>
    <path fill="#fff3c4" d="M7 2h2v2H7z"/>
    <path fill="#7c7566" d="M2 10h12v4H2z"/>
    <path fill="#b2a892" d="M2 10h5v2H2zm6 0h6v2H8zm-6 3h3v1H2zm4 0h4v1H6zm5 0h3v1h-3z"/>`,

  // Cozy autumn leaf shelter mound with dark entrance
  nest: `
    <path fill="#141e19" d="M6 3h4v1h2v1h1v2h1v2h1v4H1V9h1V7h1V5h1V4h2z"/>
    <path fill="#a95a2d" d="M6 4h4v1h2v2h1v2h1v3H2V9h1V7h1V5h2z"/>
    <path fill="#e39d45" d="M6 4h4v1h1v2H5V5h1zm-2 4h8v2H4z"/>
    <path fill="#ffe089" d="M7 4h2v2H7zM4 7h2v1H4zm6 0h2v1h-2z"/>
    <path fill="#12221c" d="M6 9h4v3H6z"/>`,

  // Antique brass magnifying glass with pale-blue gleam
  inspect: `
    <path fill="#141e19" d="M4 1h5v1h2v2h1v5h-1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H9v1H4v-1H2V9H1V4h1V2h2z"/>
    <path fill="#c88d42" d="M4 2h5v1h1v1h1v5h-1v1H9v1H4v-1H3V9H2V4h1V3h1zm6 8h1v1h1v1h1v1h-1v-1h-1v-1h-1z"/>
    <path fill="#79c7db" d="M4 3h5v1h1v5H9v1H4V9H3V4h1z"/>
    <path fill="#e2fbff" d="M4 4h2v1H5v2H4z"/>`,

  // Cool turquoise water droplet with crisp highlight
  drink: `
    <path fill="#141e19" d="M7 1h2v2h1v2h1v2h1v4h-1v2H9v1H7v-1H5v-2H4V7h1V5h1V3h1z"/>
    <path fill="#2d7b93" d="M7 2h2v2h1v2h1v5h-1v1H6v-1H5V6h1V4h1z"/>
    <path fill="#6ed0e6" d="M7 3h1v2h1v2h1v4H6V7h1V5z"/>
    <path fill="#e0fbff" d="M6 7h1v3H6zm1-2h1v1H7z"/>`,

  // Water waves + wooden ramp + golden exit arrow
  swim_exit: `
    <path fill="#141e19" d="M7 1h2v1h1v1h1v2H9v2H7V5H5V3h1V2h1zM1 9h14v5H1z"/>
    <path fill="#ffde7e" d="M7 2h2v1h1v1H9v3H7V4H6V3h1z"/>
    <path fill="#2d7d91" d="M2 10h6v3H2z"/>
    <path fill="#8ce3ea" d="M2 10h2v1H2zm3 1h3v1H5zm-2 1h2v1H3z"/>
    <path fill="#c28c4b" d="M8 9h6v4H8z"/>
    <path fill="#f0c87d" d="M8 9h6v1H8zm0 2h6v1H8z"/>`,

  // Garden net mesh with warm golden break spark
  struggle: `
    <path fill="#141e19" d="M1 1h14v14H1z"/>
    <path fill="#5d7f6e" d="M2 2h12v1H2zm0 5h12v1H2zm0 5h12v1H2zM2 2h1v12H2zm5 0h1v12H7zm5 0h1v12h-1z"/>
    <path fill="#ffda75" d="M7 4h2v3h3v2H9v3H7V9H4V7h3z"/>
    <path fill="#fff5cc" d="M7 7h2v2H7z"/>`,

  // Whisper-subtle neutral dot when no target is in reach
  none: `<circle cx="8" cy="8" r="2" fill="#c8dec5" fill-opacity="0.35"/>`
};

const cache = new Map<TouchIcon, string>();

/** CSS background value for a crisp 16x16 pixel-art touch icon. */
export function touchIconUrl(icon: TouchIcon): string {
  const cached = cache.get(icon);
  if (cached) return cached;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${SVG_PATHS[icon].trim()}</svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  cache.set(icon, url);
  return url;
}
