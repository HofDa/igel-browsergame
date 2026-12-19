// The HUD and the night ledger share the same small pixel motifs.
const drawings = {
  play: `<path fill="#442a20" d="M3 1h2v1h2v2h3v2h3v1h2v2h-2v1h-3v2H7v2H5v1H3z"/>`,
  back: `<path fill="#ffdfa1" d="M7 1h3v2H8v2H6v2h9v3H6v2h2v2h2v2H7v-2H5v-2H3v-2H1V7h2V5h2V3h2z"/>`,
  controls: `<path fill="#a47448" d="M1 10h14v5H1zM7 4h2v7H7z"/><path fill="#edc177" d="M2 9h12v3H2zM7 4h2v6H7z"/>
    <path fill="#df6143" d="M6 1h4v1h1v4h-1v1H6V6H5V2h1z"/><path fill="#ffedac" d="M6 2h3v1H7v1H6zM3 10h2v1H3z"/>`,
  home: `<path fill="#efd094" d="M3 6h10v9H9v-5H7v5H3z"/><path fill="#dc7042" d="M7 1h2v2h2v2h2v1h2v3h-2V8h-2V6H9V5H7v1H5v2H3v1H1V6h2V5h2V3h2z"/>`,
  fullscreen: `<path fill="#ffdf97" d="M1 1h6v2H3v4H1zM9 1h6v6h-2V3H9zM1 9h2v4h4v2H1zM13 9h2v6H9v-2h4z"/>`,
  energy: `<path fill="#a23d41" d="M2 3h4v1h1v1h2V4h1V3h4v2h1v5h-2v2h-2v2H9v1H7v-1H5v-2H3v-2H1V5h1z"/>
    <path fill="#ff7563" d="M2 3h4v1h1v1h2V4h1V3h4v2h1v3h-2v2h-2v2H9v1H7v-1H5v-2H3V8H1V5h1z"/>
    <path fill="#ffdbad" d="M3 4h3v1H4v2H3z"/> `,
  weight: `<path fill="#bd7640" fill-rule="evenodd" d="M6 1h4v1h1v4h2v3h1v3h1v3H1v-3h1V9h1V6h2V2h1zm1 2v3h2V3z"/>
    <path fill="#ffcc65" d="M6 1h4v1h1v3H9V3H7v2H5V2h1zM3 6h10v3h1v4H2V9h1z"/>
    <path fill="#fff1bc" d="M4 7h6v1H5v3H4z"/>`,
  moon: `<path fill="#e1a34b" d="M6 1h3v2H7v4h2v2h5v2h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2V2h1z"/>
    <path fill="#ffdf84" d="M6 1h3v1H7v5h1v2h2v1h3v1h-2v1H5v-1H3V5h1V3h2z"/>
    <path fill="#fff4cf" d="M12 2h1v2h2v1h-2v2h-1V5h-2V4h2zM5 4h1v3H5z"/>`,
  sun: `<path fill="#ffbc5f" d="M7 0h2v3H7zM1 3h2v2H1zm12 0h2v2h-2zM5 5h6v1h2v5H3V6h2zM0 8h2v2H0zm14 0h2v2h-2z"/>
    <path fill="#ffebae" d="M1 11h14v1H1zm3 2h8v1H4zM5 7h2v2H5z"/>`,
  book: `<path fill="#85503a" d="M1 2h5v1h4V2h5v12h-5v1H6v-1H1z"/>
    <path fill="#ffdda0" d="M1 2h5v1h1v10H6v-1H1zm14 0h-5v1H9v10h1v-1h5z"/>
    <path fill="#fff0c1" d="M2 2h4v9H2zm8 1h4v7h-4z"/>
    <path fill="#c69461" d="M3 5h3v1H3zm0 3h3v1H3zm7-3h3v1h-3zm0 3h3v1h-3z"/><path fill="#e76249" d="M11 9h2v6h-2z"/>`,
  pause: `<path fill="#b77940" d="M3 3h4v11H3zm6 0h4v11H9z"/><path fill="#ffe5ab" d="M3 2h4v10H3zm6 0h4v10H9z"/>`,
  leaf: `<path fill="#ac542d" d="M2 14h2v-3H3V7h2V5h2V3h4V2h4v4h-1v4h-2v2h-2v1H6v-1H5v2H4v1H2z"/>
    <path fill="#ffb747" d="M3 7h2V5h2V3h4V2h4v2h-2v2h-2v2H9v2H7v1H3z"/>
    <path fill="#ffe58c" d="M2 14h2v-2h2v-2h2V8h2V6h2V4h1v3h-2v2H9v2H7v2H5v2H2z"/>`,
  moss: `<path fill="#46773d" d="M1 9h2V6h3V4h4v3h4v3h1v3H1z"/>
    <path fill="#a7d861" d="M1 9h2V6h3V4h4v2H7v2H5v2H1zm8 0h2V7h3v2h-2v2H9z"/>`,
  meal: `<path fill="#91d0ac" d="M4 1h2v2H4zm6 0h2v2h-2zM6 3h4v2H6zM1 5h2v2H1zm12 0h2v2h-2zM1 9h2v1H1zm12 0h2v1h-2zM2 12h2v2H2zm10 0h2v2h-2z"/>
    <path fill="#65ad81" d="M5 6h2v9H5v-2H3V8h2zm6 0H9v9h2v-2h2V8h-2z"/>
    <path fill="#def297" d="M5 6h2v2H5v3H4V8h1zm4 0h2v2H9z"/>`,
  paw: `<path fill="#ffdb86" d="M4 1h3v4H4zm5 0h3v4H9zM0 5h3v4H0zm13 0h3v4h-3zM6 7h4v1h2v2h2v4h-4v-1H6v1H2v-4h2V8h2z"/>`
};

export type StatIcon = keyof typeof drawings;
export function statIcon(kind: StatIcon) {
  return `<svg class="stat-icon" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${drawings[kind]}</svg>`;
}
