import type { RegionId } from './BeutezugState';
import { REGION_SPANS } from './BeutezugWorld';

export interface MapPoint {
  x: number;
  y: number;
}

export interface MapRegionPin {
  id: RegionId;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  /** Label anchor offset so bilingual captions never collide. */
  labelDx: number;
  labelDy: number;
  align: 'start' | 'middle' | 'end';
}

export interface MapPeak {
  name: string;
  elevation: string;
  x: number;
  y: number;
}

export interface MapLandmarkPin {
  label: string;
  icon: string;
  regionId: RegionId;
  x: number;
  y: number;
}

/** SVG viewBox dimensions for the interactive Südtirol topographic atlas. */
export const ST_VIEW_W = 680;
export const ST_VIEW_H = 420;

/**
 * Equirectangular projection tuned to South Tyrol's latitude (46.65°N, cos ≈ 0.6865)
 * mapping real geographic coordinates (lon 10.22°E..12.66°E, lat 46.12°N..47.18°N)
 * cleanly into the 680×420 SVG viewport with generous margin for neighboring labels.
 */
export function projectSouthTyrol(lon: number, lat: number): MapPoint {
  const lonMin = 10.22;
  const lonMax = 12.66;
  const latMin = 46.12;
  const latMax = 47.18;
  // Aspect check: Δlon*cos(46.65°) = 2.44 * 0.6865 = 1.675, Δlat = 1.06 -> ratio 1.58 vs 680/420 = 1.619!
  const x = ((lon - lonMin) / (lonMax - lonMin)) * ST_VIEW_W;
  const y = ((latMax - lat) / (latMax - latMin)) * ST_VIEW_H;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

function toPolylinePath(coords: readonly [number, number][], close = false): string {
  const pts = coords.map(([lon, lat]) => projectSouthTyrol(lon, lat));
  if (!pts.length) return '';
  const body = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  return close ? `${body} Z` : body;
}

/**
 * Recognizable real-world border outline of South Tyrol (Südtirol / Alto Adige),
 * traced clockwise from Reschenpass (NW) → Brenner → Prettau/Ahrntal (NE horn) →
 * Sexten/Drei Zinnen (E) → Dolomites → Salurner Klause (S tip) → Ortler/Stilfser Joch (W).
 */
const SOUTH_TYROL_BORDER_LONLAT: readonly [number, number][] = [
  // NW: Reschenpass & Ötztaler Alpen
  [10.47, 46.84],
  [10.58, 46.86],
  [10.72, 46.80],
  [10.87, 46.78],
  [11.02, 46.86],
  // Timmelsjoch & Stubaier Alpen up to Brenner
  [11.10, 46.92],
  [11.22, 46.97],
  [11.35, 47.00],
  [11.45, 46.98],
  [11.51, 47.01], // Brennerpass
  // Zillertaler Alpen & unmistakable Ahrntal / Prettau NE horn!
  [11.67, 46.98],
  [11.83, 47.00],
  [11.98, 47.04],
  [12.11, 47.08],
  [12.21, 47.09], // Klockerkarkopf (northernmost tip of South Tyrol!)
  [12.24, 47.02],
  [12.17, 46.94],
  [12.23, 46.89], // Antholz / Staller Sattel
  [12.27, 46.80],
  // Far East: Hochpustertal, Innichen & Sexten / Drei Zinnen
  [12.39, 46.75],
  [12.48, 46.69], // Helm / Sexten East border
  [12.42, 46.63],
  [12.30, 46.61], // Drei Zinnen
  // SE Dolomites: Pragser, Fanes, Gadertal, Gröden, Schlern, Rosengarten
  [12.16, 46.62],
  [12.06, 46.56],
  [11.95, 46.51],
  [11.84, 46.52],
  [11.77, 46.49], // Sellajoch
  [11.64, 46.46], // Rosengarten
  [11.57, 46.39], // Karerpass / Latemar
  [11.46, 46.35],
  [11.38, 46.29],
  // Unmistakable South Unterland finger: Salurner Klause!
  [11.26, 46.22],
  [11.18, 46.23], // Salurn
  [11.17, 46.33],
  [11.19, 46.42], // Mendelpass
  [11.13, 46.47], // Deutschnonsberg
  [11.03, 46.45],
  [10.90, 46.47], // Ultental
  [10.76, 46.45],
  // Far West: Cevedale, Ortler & Stilfser Joch -> Münstertal
  [10.62, 46.44],
  [10.48, 46.51], // Ortler / Stilfser Joch
  [10.44, 46.55],
  [10.50, 46.61],
  [10.44, 46.65], // Taufers im Münstertal
  [10.46, 46.75]
];

/** Subtle inner alpine ridge shading (Texelgruppe / Dolomites / Ortler massifs). */
const ALPINE_HIGHLAND_LONLAT: readonly (readonly [number, number][])[] = [
  // Ortler / Vinschgau South Massif
  [[10.49, 46.52], [10.66, 46.56], [10.85, 46.54], [10.94, 46.49], [10.68, 46.47]],
  // Dolomites (Drei Zinnen -> Fanes -> Gröden -> Schlern -> Rosengarten)
  [[12.35, 46.65], [12.15, 46.66], [11.92, 46.61], [11.68, 46.57], [11.54, 46.46], [11.72, 46.48], [11.98, 46.54], [12.26, 46.61]],
  // Zillertaler / Ötztaler Northern Alpine Crest
  [[10.65, 46.81], [11.05, 46.86], [11.42, 46.96], [11.88, 46.99], [12.18, 47.06], [12.10, 46.92], [11.64, 46.91], [11.15, 46.81]]
];

/** Iconic "Y"-shaped South Tyrol valley river system: Etsch (Adige), Eisack (Isarco), Rienz (Rienza). */
const ETSCH_LONLAT: readonly [number, number][] = [
  [10.52, 46.81], // Reschensee
  [10.54, 46.72], // Mals
  [10.55, 46.67], // Glurns
  [10.65, 46.63], // Prad / Laas
  [10.78, 46.63], // Schlanders
  [10.96, 46.65], // Naturns
  [11.16, 46.67], // Meran
  [11.21, 46.58], // Lana / Terlan
  [11.33, 46.49], // Bozen confluence
  [11.29, 46.39], // Auer / Kaltern valley
  [11.21, 46.23]  // Salurner Klause
];

const EISACK_LONLAT: readonly [number, number][] = [
  [11.51, 47.00], // Brenner
  [11.44, 46.89], // Sterzing
  [11.60, 46.79], // Franzensfeste
  [11.66, 46.72], // Brixen
  [11.56, 46.64], // Klausen / Säben
  [11.46, 46.56], // Blumau
  [11.35, 46.50]  // Bozen
];

const RIENZ_LONLAT: readonly [number, number][] = [
  [12.33, 46.69], // Sexten / Innichen
  [12.22, 46.73], // Toblach
  [12.08, 46.76], // Welsberg / Antholz entry
  [11.94, 46.80], // Bruneck
  [11.79, 46.80], // Kiens
  [11.66, 46.72]  // Brixen confluence
];

/** Electrified Vinschger Bahn (Dec 2026 direct line Meran <-> Glurns/Mals). */
const VINSCHGER_BAHN_LONLAT: readonly [number, number][] = [
  [11.16, 46.67],
  [10.96, 46.65],
  [10.78, 46.63],
  [10.56, 46.67],
  [10.54, 46.69]
];

/** Real lakes of South Tyrol. */
export const SOUTH_TYROL_LAKES = [
  {
    id: 'reschensee',
    name: 'Reschensee',
    center: projectSouthTyrol(10.525, 46.81),
    rx: 6.5,
    ry: 13.5,
    rotate: -12
  },
  {
    id: 'kalterersee',
    name: 'Kalterer See',
    center: projectSouthTyrol(11.26, 46.38),
    rx: 6.2,
    ry: 9.5,
    rotate: 8
  },
  {
    id: 'pragser',
    name: 'Pragser Wildsee',
    center: projectSouthTyrol(12.085, 46.694),
    rx: 4.0,
    ry: 3.4,
    rotate: -8
  }
] as const;

export const SOUTH_TYROL_BORDER_POINTS: readonly MapPoint[] = SOUTH_TYROL_BORDER_LONLAT.map(([lon, lat]) =>
  projectSouthTyrol(lon, lat)
);
export const SOUTH_TYROL_BORDER_PATH = toPolylinePath(SOUTH_TYROL_BORDER_LONLAT, true);
export const SOUTH_TYROL_HIGHLAND_PATHS = ALPINE_HIGHLAND_LONLAT.map((poly) => toPolylinePath(poly, true));
export const SOUTH_TYROL_RIVER_PATHS = {
  etsch: toPolylinePath(ETSCH_LONLAT),
  eisack: toPolylinePath(EISACK_LONLAT),
  rienz: toPolylinePath(RIENZ_LONLAT),
  vinschgerBahn: toPolylinePath(VINSCHGER_BAHN_LONLAT)
} as const;

export const SOUTH_TYROL_RIVER_LABELS = [
  { name: 'Etsch', ...projectSouthTyrol(10.97, 46.60), rotate: -8 },
  { name: 'Eisack', ...projectSouthTyrol(11.61, 46.78), rotate: -58 },
  { name: 'Rienz', ...projectSouthTyrol(11.82, 46.76), rotate: -14 }
] as const;

/** Signature Alpine peaks to anchor spatial recognition immediately. */
export const SOUTH_TYROL_PEAKS: readonly MapPeak[] = [
  { name: 'Ortler', elevation: '3905 m', ...projectSouthTyrol(10.545, 46.51) },
  { name: 'Drei Zinnen', elevation: '2999 m', ...projectSouthTyrol(12.30, 46.62) },
  { name: 'Schlern', elevation: '2563 m', ...projectSouthTyrol(11.57, 46.50) },
  { name: 'Seceda', elevation: '2519 m', ...projectSouthTyrol(11.84, 46.59) },
  { name: 'Brenner', elevation: '1370 m', ...projectSouthTyrol(11.51, 47.00) }
];

/** Surrounding region context labels outside the South Tyrol border. */
export const NEIGHBOR_LABELS = [
  { text: 'ÖSTERREICH · TIROL', ...projectSouthTyrol(11.22, 47.12) },
  { text: 'OSTTIROL', ...projectSouthTyrol(12.48, 46.88) },
  { text: 'SCHWEIZ', ...projectSouthTyrol(10.33, 46.64) },
  { text: 'TRENTINO', ...projectSouthTyrol(11.02, 46.23) },
  { text: 'VENETO · DOLOMITEN', ...projectSouthTyrol(12.18, 46.36) }
] as const;

/** Real geographic pins for all 7 playable Beutezug regions (ordered East -> West along the journey!). */
export const SOUTH_TYROL_REGION_PINS: readonly MapRegionPin[] = [
  {
    id: 'sexten',
    label: 'Sexten · Drei Zinnen',
    sublabel: 'Sesto · Start (Ost)',
    ...projectSouthTyrol(12.35, 46.70),
    labelDx: -10,
    labelDy: -16,
    align: 'end'
  },
  {
    id: 'pustertal',
    label: 'Pustertal · Bruneck',
    sublabel: 'Lindenwiese · Zeltfest',
    ...projectSouthTyrol(11.95, 46.80),
    labelDx: -10,
    labelDy: -16,
    align: 'middle'
  },
  {
    id: 'eisacktal',
    label: 'Eisacktal · Klausen',
    sublabel: 'Kloster Säben · Watten',
    ...projectSouthTyrol(11.53, 46.62),
    labelDx: 13,
    labelDy: 3,
    align: 'start'
  },
  {
    id: 'kaltern',
    label: 'Kalterer See',
    sublabel: 'Kaltern · Überetsch',
    ...projectSouthTyrol(11.24, 46.40),
    labelDx: 14,
    labelDy: 4,
    align: 'start'
  },
  {
    id: 'meran',
    label: 'Meran',
    sublabel: 'Merano · Tappeinerweg',
    ...projectSouthTyrol(11.16, 46.67),
    labelDx: 0,
    labelDy: -16,
    align: 'middle'
  },
  {
    id: 'vinschgau',
    label: 'Glurns · Vinschgau',
    sublabel: 'Villa Sonnenschein',
    ...projectSouthTyrol(10.56, 46.67),
    labelDx: 12,
    labelDy: 17,
    align: 'start'
  },
  {
    id: 'reschensee',
    label: 'Reschensee',
    sublabel: 'Alt-Graun · Turm im See',
    ...projectSouthTyrol(10.53, 46.82),
    labelDx: 14,
    labelDy: -6,
    align: 'start'
  }
];

/** Extra iconic South Tyrol micro-pins visible when their region is unlocked. */
export const SOUTH_TYROL_SUB_PINS: readonly MapLandmarkPin[] = [
  { label: 'Antholz 2026', icon: '🎯', regionId: 'pustertal', ...projectSouthTyrol(12.14, 46.92) },
  { label: 'Bozen · Ötzi', icon: '🧊', regionId: 'eisacktal', ...projectSouthTyrol(11.35, 46.50) }
];

/** Ordered East -> West journey route connecting every region through the real South Tyrolean valleys. */
export const BEUTEZUG_JOURNEY_ORDER: readonly RegionId[] = [
  'sexten',
  'pustertal',
  'eisacktal',
  'kaltern',
  'meran',
  'vinschgau',
  'reschensee'
];

export function regionPinById(id: RegionId): MapRegionPin {
  return SOUTH_TYROL_REGION_PINS.find((p) => p.id === id) ?? SOUTH_TYROL_REGION_PINS[0]!;
}

/**
 * Builds the smooth SVG route path following the real valley trail from Sexten (East)
 * through Pustertal -> Brixen/Klausen/Bozen -> Kalterer See -> Meran -> Vinschgau -> Reschensee.
 */
export function buildJourneyRoutePath(includeReschensee: boolean): string {
  const waypoints: [number, number][] = [
    [12.35, 46.70], // Sexten
    [12.22, 46.73], // Toblach
    [11.96, 46.80], // Pustertal / Bruneck
    [11.66, 46.72], // Brixen
    [11.49, 46.58], // Eisacktal / Klausen
    [11.35, 46.50], // Bozen
    [11.24, 46.40], // Kalterer See
    [11.22, 46.54], // Etschtal north toward Meran
    [11.16, 46.67], // Meran
    [10.86, 46.64], // Mittelvinschgau
    [10.56, 46.67]  // Glurns / Vinschgau
  ];
  if (includeReschensee) {
    waypoints.push([10.53, 46.82]); // Reschensee
  }
  return toPolylinePath(waypoints);
}

/**
 * Projects any in-game world X coordinate (0..16800, West=0 .. East=16800) smoothly
 * onto its real geographic position along the South Tyrol valley map!
 */
export function worldXToSouthTyrolPoint(worldX: number): MapPoint {
  // Region spans are ordered West -> East (reschensee[0] .. sexten[6]).
  const clamped = Math.max(0, Math.min(16800, worldX));
  for (let i = 0; i < REGION_SPANS.length; i++) {
    const span = REGION_SPANS[i]!;
    if (clamped >= span.xMin && (clamped < span.xMax || i === REGION_SPANS.length - 1)) {
      const center = (span.xMin + span.xMax) / 2;
      const pin = regionPinById(span.id);
      if (clamped === center) return { x: pin.x, y: pin.y };
      // Interpolate smoothly toward the West (i - 1) or East (i + 1) neighboring region pin!
      if (clamped < center && i > 0) {
        const westSpan = REGION_SPANS[i - 1]!;
        const westPin = regionPinById(westSpan.id);
        const halfDist = center - (westSpan.xMin + westSpan.xMax) / 2;
        const t = Math.max(0, Math.min(0.5, (center - clamped) / Math.max(1, halfDist)));
        return {
          x: Math.round((pin.x + (westPin.x - pin.x) * t) * 10) / 10,
          y: Math.round((pin.y + (westPin.y - pin.y) * t) * 10) / 10
        };
      }
      if (clamped > center && i < REGION_SPANS.length - 1) {
        const eastSpan = REGION_SPANS[i + 1]!;
        const eastPin = regionPinById(eastSpan.id);
        const halfDist = (eastSpan.xMin + eastSpan.xMax) / 2 - center;
        const t = Math.max(0, Math.min(0.5, (clamped - center) / Math.max(1, halfDist)));
        return {
          x: Math.round((pin.x + (eastPin.x - pin.x) * t) * 10) / 10,
          y: Math.round((pin.y + (eastPin.y - pin.y) * t) * 10) / 10
        };
      }
      return { x: pin.x, y: pin.y };
    }
  }
  const fallback = regionPinById('sexten');
  return { x: fallback.x, y: fallback.y };
}
