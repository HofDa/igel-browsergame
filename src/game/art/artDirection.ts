/**
 * Verbindliche Art-Direction-Regeln als Code.
 *
 * Diese Werte sind die maschinenlesbare Fassung von docs/art-pipeline/04-art-direction.md.
 * Tests (tests/artPipeline.test.ts) prüfen das Asset-Manifest gegen diese Regeln, damit
 * Raster, Granularität und Größenverhältnisse nicht schleichend auseinanderlaufen.
 */

/** Kachelraster aller Tilesets und Level-Editoren (Tiled). */
export const ART_GRID = 16;

/** Alle Sprite-Rahmen sind ganzzahlige Vielfache dieses Werts. */
export const FRAME_SNAP = 8;

/**
 * Standardmaßstab: 1 Grafikpixel = 1 Weltpixel. Assets mit eigener Anzeigeskala,
 * wie der Laufkäfer, behalten einen ganzzahligen Weltanker.
 */
export const ART_PIXEL_SCALE = 1;

/** Interne Renderauflösung (ganzzahlig skalierbar auf 720p ×2, 1080p ×3, 1440p ×4). */
export const ART_BASE_RESOLUTION = { width: 640, height: 360 } as const;

/**
 * Einheitliche Lichtrichtung: Hauptlicht von oben links (Nordwest), ca. 45° Elevation.
 * Hell: obere/linke Kanten. Dunkel: untere/rechte Kanten. Schlagschatten fallen nach
 * rechts unten und werden als eigene Schattensprites (nicht in die Objekte gebacken) geführt.
 */
export const LIGHT_DIRECTION = { x: -1, y: -1 } as const;
export const SHADOW_OFFSET = { x: 2, y: 1 } as const;

/**
 * 3/4-Perspektive: Bodenflächen werden in voller Tiefe gezeichnet, vertikale Flächen
 * (Stämme, Heckenfronten, Seiten von Totholz) zeigen ihre Vorderseite. Verhältnis
 * Draufsicht-Tiefe : Höhe ≈ 1 : 1 (keine echte Isometrie, keine Verkürzung).
 */
export const PERSPECTIVE = {
  name: '3/4 top-down (orthogonal)',
  topFaceToFrontFaceRatio: 1
} as const;

/** Referenzgrößen in Weltpixeln (Breite × sichtbare Höhe), gemessen an der Silhouette. */
export const SIZE_REFERENCE = {
  hedgehogJuvenile: { bodyLength: 36, bodyHeight: 22 },
  earthworm: { length: 12, thickness: 2 },
  groundBeetle: { length: 8, width: 6 },
  grassTuft: { width: 16, height: 14 },
  hedge: { minHeight: 52, maxHeight: 64 },
  deadwoodPile: { width: 88, height: 52 },
  tree: { crownWidth: 120, totalHeight: 168 }
} as const;

export interface PaletteColor {
  name: string;
  hex: string;
}

export interface PaletteRamp {
  id: string;
  usage: string;
  colors: readonly PaletteColor[];
}

/**
 * Feste Garten-Palette. Rampen sind hue-shifted: Schatten
 * kippen Richtung Blau/Violett, Lichter Richtung Gelb. Keine Farben außerhalb der
 * Palette in finalen Assets; halbtransparente Pixel nur in Schatten- und FX-Sprites.
 * Exportiert für Aseprite als art-src/palette/igel_garden.gpl.
 */
export const PALETTE: readonly PaletteRamp[] = [
  {
    id: 'foliage',
    usage: 'Gras, Hecken, Baumkronen, Moos',
    colors: [
      { name: 'foliage_0', hex: '#122421' },
      { name: 'foliage_1', hex: '#1b362c' },
      { name: 'foliage_2', hex: '#264a32' },
      { name: 'foliage_3', hex: '#366137' },
      { name: 'foliage_4', hex: '#4f7a3b' },
      { name: 'foliage_5', hex: '#719447' },
      { name: 'foliage_6', hex: '#9fb35c' },
      { name: 'foliage_7', hex: '#c9cf7f' }
    ]
  },
  {
    id: 'earth',
    usage: 'Erde, Trampelpfad, kahle Stellen',
    colors: [
      { name: 'earth_0', hex: '#241917' },
      { name: 'earth_1', hex: '#3b2820' },
      { name: 'earth_2', hex: '#56392a' },
      { name: 'earth_3', hex: '#755235' },
      { name: 'earth_4', hex: '#987046' },
      { name: 'earth_5', hex: '#bc9566' }
    ]
  },
  {
    id: 'wood',
    usage: 'Totholz, Rinde, Baumstämme',
    colors: [
      { name: 'wood_0', hex: '#262022' },
      { name: 'wood_1', hex: '#413537' },
      { name: 'wood_2', hex: '#615049' },
      { name: 'wood_3', hex: '#857160' },
      { name: 'wood_4', hex: '#ab977d' }
    ]
  },
  {
    id: 'leaf_litter',
    usage: 'Herbstlaub, Laubstreu, Laubhaufen',
    colors: [
      { name: 'litter_0', hex: '#4f2419' },
      { name: 'litter_1', hex: '#7f3a20' },
      { name: 'litter_2', hex: '#a9592a' },
      { name: 'litter_3', hex: '#cd853b' },
      { name: 'litter_4', hex: '#e3b25a' }
    ]
  },
  {
    id: 'stone',
    usage: 'Kiesel, Steine, Mauerreste',
    colors: [
      { name: 'stone_0', hex: '#34393f' },
      { name: 'stone_1', hex: '#575e62' },
      { name: 'stone_2', hex: '#828882' },
      { name: 'stone_3', hex: '#b0b2a4' }
    ]
  },
  {
    id: 'hedgehog',
    usage: 'Igel v4: Stachelkleid (samtige Pflaumenschatten → warmes Kastanienbraun), Honig-Cremespitzen, Gesichts-/Bauchfell, Haut, Auge, Nase',
    colors: [
      { name: 'hog_coat_0', hex: '#220c1c' },
      { name: 'hog_coat_1', hex: '#3c192b' },
      { name: 'hog_coat_2', hex: '#5d2b31' },
      { name: 'hog_coat_3', hex: '#834639' },
      { name: 'hog_coat_4', hex: '#b06d48' },
      { name: 'hog_tip_0', hex: '#c89062' },
      { name: 'hog_tip_1', hex: '#e2b884' },
      { name: 'hog_tip_2', hex: '#f6dfb0' },
      { name: 'hog_fur_0', hex: '#6f403b' },
      { name: 'hog_fur_1', hex: '#a56e51' },
      { name: 'hog_fur_2', hex: '#d39f73' },
      { name: 'hog_fur_3', hex: '#ebd0a0' },
      { name: 'hog_fur_4', hex: '#fae7c1' },
      { name: 'hog_skin_0', hex: '#74393f' },
      { name: 'hog_skin_1', hex: '#b3655b' },
      { name: 'hog_skin_2', hex: '#da957e' },
      { name: 'hog_eye', hex: '#140912' },
      { name: 'hog_eye_light', hex: '#fff6e6' },
      { name: 'hog_nose', hex: '#281122' },
      { name: 'hog_nose_light', hex: '#5c343f' }
    ]
  },
  {
    id: 'creatures',
    usage: 'Regenwurm, Laufkäfer',
    colors: [
      { name: 'worm_0', hex: '#73404a' },
      { name: 'worm_1', hex: '#b2676a' },
      { name: 'worm_2', hex: '#d99488' },
      { name: 'beetle_0', hex: '#15171f' },
      { name: 'beetle_1', hex: '#2a3552' },
      { name: 'beetle_2', hex: '#5677aa' }
    ]
  },
  {
    id: 'accents',
    usage: 'Blüten, Pilze – sparsam, max. 2 Akzente pro Sprite',
    colors: [
      { name: 'bloom_white', hex: '#e8e2c8' },
      { name: 'bloom_yellow', hex: '#e4c44e' },
      { name: 'bloom_blue', hex: '#9cb6e4' },
      { name: 'bloom_pink', hex: '#d688a4' }
    ]
  },
  {
    id: 'night_and_light',
    usage: 'Nachtschatten, Mondlicht, warmes Fensterlicht (nur FX & UI)',
    colors: [
      { name: 'night_0', hex: '#0c1317' },
      { name: 'night_1', hex: '#1a2939' },
      { name: 'night_2', hex: '#2e4962' },
      { name: 'warm_light', hex: '#ffcf7a' },
      { name: 'moon_light', hex: '#cfe0f2' }
    ]
  },
  {
    id: 'hedgehog_blender',
    usage: 'Igel-Blender-Master mit Kastanienstacheln und Cremefell',
    colors: [
      { name: 'hedgehog_spine_0', hex: '#371d16' },
      { name: 'hedgehog_spine_1', hex: '#48251a' },
      { name: 'hedgehog_spine_2', hex: '#593021' },
      { name: 'hedgehog_spine_3', hex: '#6e3925' },
      { name: 'hedgehog_spine_4', hex: '#844129' },
      { name: 'hedgehog_spine_5', hex: '#974e2e' },
      { name: 'hedgehog_spine_6', hex: '#ac5e35' },
      { name: 'hedgehog_spine_7', hex: '#c6753e' },
      { name: 'hedgehog_spine_8', hex: '#e09150' },
      { name: 'hedgehog_spine_9', hex: '#f6b771' },
      { name: 'hedgehog_fur_0', hex: '#9b633a' },
      { name: 'hedgehog_fur_1', hex: '#b07747' },
      { name: 'hedgehog_fur_2', hex: '#c38b57' },
      { name: 'hedgehog_fur_3', hex: '#d69c64' },
      { name: 'hedgehog_fur_4', hex: '#e8ad72' },
      { name: 'hedgehog_fur_5', hex: '#f1be82' },
      { name: 'hedgehog_fur_6', hex: '#facc93' },
      { name: 'hedgehog_fur_7', hex: '#fcd8a5' },
      { name: 'hedgehog_fur_8', hex: '#ffe6b9' },
      { name: 'hedgehog_skin_0', hex: '#6d3922' },
      { name: 'hedgehog_skin_1', hex: '#86492a' },
      { name: 'hedgehog_skin_2', hex: '#a65c33' },
      { name: 'hedgehog_skin_3', hex: '#bc6f3e' },
      { name: 'hedgehog_eye', hex: '#23110c' },
      { name: 'hedgehog_nose', hex: '#391d14' },
      { name: 'hedgehog_glint', hex: '#fff7da' }
    ]
  },
  {
    id: 'beetle_soft',
    usage: 'Laufkäfer: blau-schwarze Flügeldecken, Halsschild und warmes Chitin',
    colors: [
      { name: 'beetle_blue_shadow', hex: '#223449' },
      { name: 'beetle_blue_mid', hex: '#354761' },
      { name: 'beetle_blue_light', hex: '#46607c' },
      { name: 'beetle_shield_shadow', hex: '#2e2e34' },
      { name: 'beetle_shield_light', hex: '#44474e' },
      { name: 'beetle_chitin_dark', hex: '#382821' },
      { name: 'beetle_chitin_light', hex: '#a67b50' }
    ]
  },
  {
    id: 'garden_snail',
    usage: 'Gartenschnecke mit olivfarbener Haut und bernsteinfarbenem Gehäuse',
    colors: [
      { name: 'snail_skin_0', hex: '#2a301e' },
      { name: 'snail_skin_1', hex: '#3f4626' },
      { name: 'snail_skin_2', hex: '#565e2f' },
      { name: 'snail_skin_3', hex: '#70783d' },
      { name: 'snail_skin_4', hex: '#8f914f' },
      { name: 'snail_skin_5', hex: '#b1ab67' },
      { name: 'snail_shell_0', hex: '#3c1f17' },
      { name: 'snail_shell_1', hex: '#592d1d' },
      { name: 'snail_shell_2', hex: '#793f25' },
      { name: 'snail_shell_3', hex: '#9d552f' },
      { name: 'snail_shell_4', hex: '#bc713c' },
      { name: 'snail_shell_5', hex: '#d89650' },
      { name: 'snail_shell_6', hex: '#ebb76c' }
    ]
  },
  {
    id: 'woodlouse',
    usage: 'Kugelassel mit grauvioletten Panzerplatten',
    colors: [
      { name: 'woodlouse_0', hex: '#25202a' },
      { name: 'woodlouse_1', hex: '#342f3d' },
      { name: 'woodlouse_2', hex: '#433e4f' },
      { name: 'woodlouse_3', hex: '#534d62' },
      { name: 'woodlouse_4', hex: '#686077' },
      { name: 'woodlouse_5', hex: '#80778c' },
      { name: 'woodlouse_6', hex: '#998e9e' },
      { name: 'woodlouse_7', hex: '#b5a8b5' }
    ]
  },
  {
    id: 'garden_frog',
    usage: 'Gartenfrosch mit jadegrüner Haut und cremefarbener Kehle',
    colors: [
      { name: 'frog_0', hex: '#182e28' },
      { name: 'frog_1', hex: '#264736' },
      { name: 'frog_2', hex: '#355e40' },
      { name: 'frog_3', hex: '#43744d' },
      { name: 'frog_4', hex: '#5a8b55' },
      { name: 'frog_5', hex: '#76a063' },
      { name: 'frog_6', hex: '#97b474' },
      { name: 'frog_belly', hex: '#ccbd81' }
    ]
  }
];

export function flattenPalette(): PaletteColor[] {
  return PALETTE.flatMap((ramp) => [...ramp.colors]);
}
