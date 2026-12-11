/**
 * Asset-Manifest der Art-Pipeline (Quelle der Wahrheit für Dateien, Rahmen, Ankerpunkte,
 * Bodenflächen und Animationen). Die menschenlesbare Fassung mit Gestaltungsbriefing steht in
 * docs/art-pipeline/03-asset-manifest.md.
 *
 * Koordinatenkonventionen:
 * - `anchor` ist der Bodenkontaktpunkt in Rahmenpixeln (0,0 = linke obere Ecke des Rahmens).
 *   Im Spiel liegt der Anker exakt auf der Weltposition; Tiefe (depth) = Welt-Y des Ankers.
 * - `footprint` ist die feste Bodenfläche relativ zum Anker (x/y = linke obere Ecke).
 *   Nur diese Fläche kollidiert – nie die sichtbare Spritefläche.
 * - `occlusionZone` (relativ zum Anker): Steht der Igel mit den Füßen darin, wird das Objekt
 *   transparent geblendet (z. B. überhängende Baumkronen).
 */

export interface FrameSize {
  width: number;
  height: number;
}

export interface AnchorPoint {
  x: number;
  y: number;
}

export interface RelativeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Paketstatus: `required` blockiert die Referenzszene, `optional` verbessert sie. */
export type AssetPriority = 'required' | 'optional';

export interface AssetFiles {
  /** Pfad relativ zu /assets/art */
  png: string;
  /** Pfad relativ zu /assets/art (Aseprite- bzw. Atlas-JSON); fehlt bei reinen Tilesets */
  json?: string;
}

// ---------------------------------------------------------------------------------------------
// Tilesets
// ---------------------------------------------------------------------------------------------

/** Semantische Terrain-IDs, wie sie Leveldesigner in Tiled malen (Tileset terrain_semantic). */
export const TERRAIN_IDS = {
  grass: 0,
  soil: 1,
  path: 2,
  moss: 3,
  leaf_litter: 4
} as const;

export type TerrainName = keyof typeof TERRAIN_IDS;
export type TerrainId = (typeof TERRAIN_IDS)[TerrainName];

export interface OverlayTerrainLayout {
  terrain: TerrainName;
  /** Zeile mit 16 Übergangskacheln, Spalte = Eckmaske (NW=1, NE=2, SW=4, SE=8) */
  maskRow: number;
  /** Zeile mit 16 Varianten der vollen Kachel (Maske 15) */
  fullVariantRow: number;
}

export interface GroundTilesetSpec {
  key: string;
  files: AssetFiles;
  priority: AssetPriority;
  tileSize: number;
  columns: number;
  rows: number;
  /** Zeilen mit vollflächigen Gras-Basisvarianten */
  grassBaseRows: readonly number[];
  /** Überlagerungs-Terrains in Zeichenreihenfolge (unten → oben) */
  overlays: readonly OverlayTerrainLayout[];
  /**
   * Gewichtung der 16 Vollflächen-Varianten je Zeile: Spalten 0–3 schlicht (häufig),
   * 4–9 dezente Details, 10–15 seltene Merkmale (Steinchen, Blüte, Wurmhäufchen).
   */
  variantWeights: readonly number[];
}

export const GROUND_TILESET: GroundTilesetSpec = {
  key: 'art_tiles_ground',
  files: { png: 'tilesets/ground_16.png' },
  priority: 'required',
  tileSize: 16,
  columns: 16,
  rows: 10,
  grassBaseRows: [0, 1],
  overlays: [
    { terrain: 'soil', maskRow: 2, fullVariantRow: 3 },
    { terrain: 'path', maskRow: 4, fullVariantRow: 5 },
    { terrain: 'moss', maskRow: 6, fullVariantRow: 7 },
    { terrain: 'leaf_litter', maskRow: 8, fullVariantRow: 9 }
  ],
  variantWeights: [12, 12, 12, 12, 4, 4, 4, 4, 4, 4, 1, 1, 1, 1, 1, 1]
};

export interface DetailTilesetSpec {
  key: string;
  files: AssetFiles;
  priority: AssetPriority;
  tileSize: number;
  columns: number;
  rows: number;
  /** Name der Tiled-Ebene, deren Kacheln 1:1 aus diesem Tileset gezeichnet werden */
  tiledLayer: string;
}

/** Handplatzierte, flache Bodendetails (Kiesel, Einzelblätter, Klee, Zweige, Moospolster). */
export const GROUND_DETAIL_TILESET: DetailTilesetSpec = {
  key: 'art_tiles_ground_detail',
  files: { png: 'tilesets/ground_detail_16.png' },
  priority: 'optional',
  tileSize: 16,
  columns: 16,
  rows: 4,
  tiledLayer: 'ground_detail'
};

// ---------------------------------------------------------------------------------------------
// Charakter- und Kreaturen-Spritesheets (Aseprite-Export)
// ---------------------------------------------------------------------------------------------

/** Acht Spielrichtungen, identisch zu Direction8 in gameConfig.ts */
export type Dir8 = 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne' | 'e' | 'se';

/** Gezeichnete Richtungen; sw/w/nw entstehen durch horizontales Spiegeln. */
export const DRAWN_DIRECTIONS = ['s', 'se', 'e', 'ne', 'n'] as const;
export type DrawnDirection = (typeof DRAWN_DIRECTIONS)[number];

/** Alle acht Richtungen (für Figuren, die ohne Spiegelung in jeder Richtung gerendert werden). */
export const ALL_DIRECTIONS = ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'] as const;

export const MIRRORED_DIRECTIONS: Readonly<Record<'sw' | 'w' | 'nw', DrawnDirection>> = {
  sw: 'se',
  w: 'e',
  nw: 'ne'
};

export interface AnimationSpec {
  /** Aseprite-Tag-Basisname; bei richtungsabhängigen Animationen `${name}_${dir}` */
  name: string;
  frames: number;
  fps: number;
  loop: boolean;
  perDirection: boolean;
  priority: AssetPriority;
  description: string;
}

export interface SpriteSheetSpec {
  key: string;
  files: AssetFiles;
  priority: AssetPriority;
  frame: FrameSize;
  anchor: AnchorPoint;
  footprint: RelativeRect;
  /**
   * true: nur s/se/e/ne/n liegen vor, West-Richtungen entstehen durch Spiegeln.
   * false: alle 8 Richtungen liegen vor (korrekte Lichtrichtung auch nach Westen).
   */
  mirrorWestFromEast: boolean;
  /**
   * Erlaubter Abstand (px) der untersten Pixelzeile unterhalb der Ankerzeile. In 3/4-Ansicht
   * liegen die vorderen Füße bzw. die Schnauze in der Frontansicht unter dem Körpermittelpunkt.
   */
  groundTolerance?: number;
  animations: readonly AnimationSpec[];
  /** Schattensprite aus dem Props-Atlas */
  shadowFrame: string;
}

/** Logische Bodenkontakt-Zeile (Fußlinie) innerhalb eines 48×48-Igelrahmens. */
export const HEDGEHOG_GROUND_LINE_Y = 40;

export const HEDGEHOG_SHEET: SpriteSheetSpec = {
  key: 'art_hedgehog_juvenile',
  files: { png: 'characters/hedgehog_juvenile.png', json: 'characters/hedgehog_juvenile.json' },
  priority: 'required',
  // v4: 48×48 (unveränderte Original-Referenz)
  frame: { width: 48, height: 48 },
  anchor: { x: 24, y: 34 },
  // Identisch zur bestehenden Spielkollision (GAME_CONFIG.player.collider 18×12 um den Fußpunkt),
  // damit ein späterer Umstieg des Hauptspiels keine Bewegungs-/Kollisionsmechanik verändert.
  footprint: { x: -9, y: -6, width: 18, height: 12 },
  mirrorWestFromEast: false,
  groundTolerance: 12,
  shadowFrame: 'shadow_small',
  animations: [
    {
      name: 'idle',
      frames: 4,
      fps: 5,
      loop: true,
      perDirection: true,
      priority: 'required',
      description: 'Ruhiges Atmen, Nase zuckt einmal pro Zyklus'
    },
    {
      name: 'walk',
      frames: 6,
      fps: 12,
      loop: true,
      perDirection: true,
      priority: 'required',
      description:
        'Trippelnder Diagonalgang (4 Stand-, 2 Schwungframes), Körper gleitet ruhig, ' +
        'Schnauze senkt sich beim Aufsetzen um 1 px; Tempo skaliert mit der Laufgeschwindigkeit'
    },
    {
      name: 'sniff',
      frames: 6,
      fps: 10,
      loop: true,
      perDirection: true,
      priority: 'required',
      description: 'Kopf gesenkt, Schnauze tastet über den Boden'
    },
    {
      name: 'curl',
      frames: 5,
      fps: 12,
      loop: false,
      perDirection: false,
      priority: 'optional',
      description: 'Einrollen zur Stachelkugel (Fuchskontakt, spätere Phase)'
    }
  ]
};

/**
 * Separat versioniertes Animations-Update (v5 / opt) mit ruhigem 2,0-s-Idle,
 * kopfbetontem Sniff ohne Rumpfhebung, geerdetem Walk und ereignisgesteuertem idle_twitch.
 */
export const HEDGEHOG_OPT_SHEET: SpriteSheetSpec = {
  key: 'art_hedgehog_juvenile_opt',
  files: {
    png: 'characters/hedgehog_juvenile_opt.png',
    json: 'characters/hedgehog_juvenile_opt.json'
  },
  priority: 'optional',
  frame: { width: 48, height: 48 },
  anchor: { x: 24, y: 34 },
  footprint: { x: -9, y: -6, width: 18, height: 12 },
  mirrorWestFromEast: false,
  groundTolerance: 12,
  shadowFrame: 'shadow_small',
  animations: [
    {
      name: 'idle',
      frames: 4,
      fps: 2,
      loop: true,
      perDirection: true,
      priority: 'required',
      description: 'Ruhiges Atmen (2,0 s Zyklus, max. 1 px Kronenrand, ohne Nasenzucken)'
    },
    {
      name: 'walk',
      frames: 6,
      fps: 12,
      loop: true,
      perDirection: true,
      priority: 'required',
      description:
        'Geerdete, kompakte Diagonalschritte (Stützpfote fest auf y=40), Tempo skaliert mit Weltbewegung'
    },
    {
      name: 'sniff',
      frames: 6,
      fps: 10,
      loop: true,
      perDirection: true,
      priority: 'required',
      description: 'Kopf-/Schnauzen-Suchbewegung (1-2 px), Füße & Rumpf ruhig (auch Rückansicht N)'
    },
    {
      name: 'idle_twitch',
      frames: 4,
      fps: 5,
      loop: false,
      perDirection: true,
      priority: 'optional',
      description: 'Seltene, ereignisgesteuerte Mikroanimation (Ohrspitzen + einmaliges Nasenzucken)'
    },
    {
      name: 'curl',
      frames: 5,
      fps: 12,
      loop: false,
      perDirection: false,
      priority: 'optional',
      description: 'Einrollen zur Stachelkugel (Fuchskontakt, spätere Phase)'
    }
  ]
};

/**
 * Separat versionierte v7.1-Suchanimationen (Scharren, Herausziehen, Laubwühlen, Totholz-Abtasten)
 * im 48×48-Raster mit identischem Bodenanker; v4 und v5 bleiben komplett unberührt.
 */
export const HEDGEHOG_FORAGE_SHEET: SpriteSheetSpec = {
  key: 'art_hedgehog_juvenile_forage',
  files: {
    png: 'characters/hedgehog_juvenile_forage_v7_1.png',
    json: 'characters/hedgehog_juvenile_forage_v7_1.json'
  },
  priority: 'optional',
  frame: { width: 48, height: 48 },
  anchor: { x: 24, y: 34 },
  footprint: { x: -9, y: -6, width: 18, height: 12 },
  mirrorWestFromEast: false,
  groundTolerance: 12,
  shadowFrame: 'shadow_small',
  animations: [
    {
      name: 'forage_scratch',
      frames: 4,
      fps: 9,
      loop: false,
      perDirection: true,
      priority: 'optional',
      description: 'Kompaktes Vorderpfoten-Scharren auf feuchtem Boden (Regenwurm)'
    },
    {
      name: 'forage_pull',
      frames: 3,
      fps: 9,
      loop: false,
      perDirection: true,
      priority: 'optional',
      description: 'Fest gestütztes Greifen, Herausziehen und Ablegen des Regenwurms'
    },
    {
      name: 'forage_rummage',
      frames: 4,
      fps: 9,
      loop: false,
      perDirection: true,
      priority: 'optional',
      description: 'Schnauzenbetontes Seitwärts-Wühlen in Laubstreu (Käferlarve)'
    },
    {
      name: 'forage_probe',
      frames: 3,
      fps: 7,
      loop: false,
      perDirection: true,
      priority: 'optional',
      description: 'Vorsichtiges Abtasten und Lauschen am Totholzrand (Assel)'
    }
  ]
};

export const HEDGEHOG_CURL_SHEET: SpriteSheetSpec = {
  ...HEDGEHOG_OPT_SHEET,
  key: 'art_hedgehog_curl_v7_2',
  files: {
    png: 'characters/hedgehog_juvenile_curl_v7_2.png',
    json: 'characters/hedgehog_juvenile_curl_v7_2.json'
  },
  animations: [
    { name: 'curl_alert', frames: 2, fps: 10, description: 'Anspannen und in Deckung gehen' },
    { name: 'curl_in', frames: 8, fps: 15, description: 'Kopf und Pfoten unter den Stachelmantel ziehen' },
    { name: 'curled_idle', frames: 1, fps: 1, description: 'Geschlossene Stachelkugel' },
    { name: 'curl_out', frames: 8, fps: 12, description: 'Vorsichtig öffnen und die Pfoten aufsetzen' }
  ].map(anim => ({ ...anim, priority: 'required', perDirection: true, loop: anim.name === 'curled_idle' }))
};

export const HEDGEHOG_CLIMB_SHEET: SpriteSheetSpec = {
  ...HEDGEHOG_OPT_SHEET,
  key: 'art_hedgehog_climb_v7_5',
  files: {
    png: 'characters/hedgehog_juvenile_climb_v7_5.png',
    json: 'characters/hedgehog_juvenile_climb_v7_5.json'
  },
  animations: [
    { name: 'step_over', frames: 6, fps: 16, description: 'Über einen niedrigen Rand treten' },
    { name: 'climb_over', frames: 8, fps: 10, description: 'Vorderpfoten ansetzen, hochziehen und absetzen' },
    { name: 'climb_fail', frames: 5, fps: 10, description: 'Ansetzen und auf derselben Seite absetzen' }
  ].map(animation => ({ ...animation, priority: 'required', perDirection: true, loop: false }))
};

/**
 * v9 · Uhu im Pixel-Art-Stil des `hedgehog_juvenile_opt`.
 */
export const OWL_SHEET: SpriteSheetSpec = {
  key: 'art_owl_v9',
  files: { png: 'characters/owl_v9.png', json: 'characters/owl_v9.json' },
  priority: 'optional', frame: { width: 96, height: 112 }, anchor: { x: 48, y: 100 },
  footprint: { x: -20, y: -10, width: 40, height: 20 }, mirrorWestFromEast: false,
  groundTolerance: 16, shadowFrame: 'shadow_small',
  animations: [
    { name: 'owl_perch', frames: 6, fps: 3.5, loop: true, priority: 'required' as AssetPriority, description: 'Sitzender Uhu mit ruhigem Atmen und Blinzeln' },
    { name: 'owl_scan', frames: 5, fps: 6, loop: true, priority: 'optional' as AssetPriority, description: 'Kopfwendung auf dem Ansitz' },
    { name: 'owl_target', frames: 5, fps: 5, loop: false, priority: 'optional' as AssetPriority, description: 'Geduckte Fixierung' },
    { name: 'owl_takeoff', frames: 5, fps: 12, loop: false, priority: 'optional' as AssetPriority, description: 'Abstoß und Flügelöffnung' },
    { name: 'owl_dive', frames: 6, fps: 10, loop: false, priority: 'optional' as AssetPriority, description: 'Gerichteter Anflug' },
    { name: 'owl_return', frames: 6, fps: 10, loop: true, priority: 'optional' as AssetPriority, description: 'Rückflug und Abheben' },
    { name: 'owl_land', frames: 5, fps: 11, loop: false, priority: 'optional' as AssetPriority, description: 'Abbremsen und Aufsitzen' }
  ].map(animation => ({ ...animation, perDirection: true }))
};

/**
 * v9 · Rotfuchs im Pixel-Art-Stil des `hedgehog_juvenile_opt`.
 */
export const FOX_SHEET: SpriteSheetSpec = {
  key: 'art_fox_v9',
  files: { png: 'characters/fox_v9.png', json: 'characters/fox_v9.json' },
  priority: 'optional', frame: { width: 128, height: 96 }, anchor: { x: 64, y: 82 },
  footprint: { x: -20, y: -9, width: 40, height: 18 }, mirrorWestFromEast: false,
  groundTolerance: 14, shadowFrame: 'shadow_small',
  animations: [
    { name: 'fox_idle', frames: 6, fps: 3.6, loop: true, description: 'Stehen, Atmen und Blinzeln' },
    { name: 'fox_walk', frames: 6, fps: 9.5, loop: true, description: 'Umherstreifen, an die Wegstrecke gekoppelt' },
    { name: 'fox_run', frames: 8, fps: 15.4, loop: true, description: 'Galopp, an die Wegstrecke gekoppelt' },
    { name: 'fox_sniff', frames: 6, fps: 6.8, loop: true, description: 'Kopf zum Boden, Nase pendelt' },
    { name: 'fox_listen', frames: 4, fps: 4, loop: false, description: 'Kopf schräg, Ohren gespitzt' },
    { name: 'fox_alert', frames: 4, fps: 6.9, loop: false, description: 'Aufrichten, Pfote heben, zur Quelle ausrichten' },
    { name: 'fox_approach', frames: 6, fps: 7.7, loop: true, description: 'Geduckte, vorsichtige Annäherung' },
    { name: 'fox_attack', frames: 8, fps: 10.5, loop: false, description: 'Kurzer Vorstoß mit gestreckten Vorderpfoten' },
    { name: 'fox_rest', frames: 6, fps: 2.2, loop: true, description: 'Ruhiges Liegen und Atmen' },
    { name: 'fox_turn', frames: 6, fps: 13.3, loop: false, description: 'Auf der Stelle wenden (bis 70°)' }
  ].map(animation => ({ ...animation, priority: 'required' as AssetPriority, perDirection: true }))
};

/** Gait distance per animation cycle in px (`fox_v9`). */
export const FOX_STRIDE_PX = { fox_walk: 48, fox_run: 72, fox_approach: 36 } as const;

/**
 * v9 · Europäischer Dachs im Pixel-Art-Stil des `hedgehog_juvenile_opt`.
 */
export const BADGER_SHEET: SpriteSheetSpec = {
  key: 'art_badger_v9',
  files: { png: 'characters/badger_v9.png', json: 'characters/badger_v9.json' },
  priority: 'optional', frame: { width: 136, height: 88 }, anchor: { x: 68, y: 74 },
  footprint: { x: -24, y: -13, width: 48, height: 26 }, mirrorWestFromEast: false,
  groundTolerance: 14, shadowFrame: 'shadow_small',
  animations: [
    { name: 'badger_idle', frames: 6, fps: 3.3, loop: true, priority: 'required' as AssetPriority, description: 'Ruhiges Stehen und Atmen' },
    { name: 'badger_walk', frames: 6, fps: 8.3, loop: true, priority: 'required' as AssetPriority, description: 'Kurzer, kräftiger Gang, an die Wegstrecke gekoppelt' },
    { name: 'badger_run', frames: 8, fps: 14, loop: true, priority: 'optional' as AssetPriority, description: 'Bodennaher Trab, an die Wegstrecke gekoppelt' },
    { name: 'badger_sniff', frames: 6, fps: 7, loop: true, priority: 'optional' as AssetPriority, description: 'Intensives Schnüffeln am Boden' },
    { name: 'badger_dig', frames: 8, fps: 11.5, loop: true, priority: 'optional' as AssetPriority, description: 'Graben mit abwechselnden Vorderpfoten' },
    { name: 'badger_listen', frames: 4, fps: 4, loop: false, priority: 'optional' as AssetPriority, description: 'Vorderkörper heben, lauschen' },
    { name: 'badger_alert', frames: 4, fps: 7, loop: false, priority: 'optional' as AssetPriority, description: 'Aufrichten und orientieren' },
    { name: 'badger_approach', frames: 6, fps: 10, loop: true, priority: 'optional' as AssetPriority, description: 'Zielgerichtetes Annähern, Kopf tief' },
    { name: 'badger_attack', frames: 6, fps: 9, loop: false, priority: 'optional' as AssetPriority, description: 'Kurzer Vorstoß mit Biss' },
    { name: 'badger_rest', frames: 6, fps: 1.8, loop: true, priority: 'optional' as AssetPriority, description: 'Liegen und Atmen' },
    { name: 'badger_turn', frames: 6, fps: 12, loop: false, priority: 'optional' as AssetPriority, description: 'Auf der Stelle wenden (bis 70°)' }
  ].map(animation => ({ ...animation, perDirection: true }))
};

/** Gait distance per animation cycle in px (`badger_v9`). */
export const BADGER_STRIDE_PX = { badger_walk: 38, badger_run: 64, badger_approach: 34 } as const;

export const HEDGEHOG_WATER_SHEET: SpriteSheetSpec = {
  ...HEDGEHOG_OPT_SHEET,
  key: 'art_hedgehog_swim_v7_5',
  files: {
    png: 'characters/hedgehog_juvenile_swim_v7_5.png',
    json: 'characters/hedgehog_juvenile_swim_v7_5.json'
  },
  animations: [
    { name: 'swim_idle', frames: 8, fps: 7, loop: true, description: 'Auf der Stelle paddeln' },
    { name: 'swim_move', frames: 8, fps: 17, loop: true, description: 'Distanzbasierter Schwimmzug' },
    { name: 'water_enter', frames: 6, fps: 10, loop: false, description: 'Vom Ufer ins Wasser gleiten' },
    { name: 'water_exit', frames: 6, fps: 9, loop: false, description: 'Am Ufer aus dem Wasser klettern' },
    { name: 'swim_blocked', frames: 5, fps: 9, loop: false, description: 'An glatten Ufern kurz Halt suchen' }
  ].map(animation => ({ ...animation, priority: 'required', perDirection: true }))
};

export const HEDGEHOG_REACTION_SHEET: SpriteSheetSpec = {
  ...HEDGEHOG_OPT_SHEET,
  key: 'art_hedgehog_reactions',
  files: {
    png: 'characters/hedgehog_juvenile_reactions.png',
    json: 'characters/hedgehog_juvenile_reactions.json'
  },
  animations: [
    { name: 'react_ear', frames: 5, fps: 16, description: 'Kurzes, einseitiges Ohrenzucken' },
    { name: 'react_startled', frames: 7, fps: 11, description: 'Blinzeln, ducken, aufrichten' },
    { name: 'react_glance_left', frames: 7, fps: 9, description: 'Kopfwendung nach links' },
    { name: 'react_glance_right', frames: 7, fps: 9, description: 'Kopfwendung nach rechts' }
  ].map(animation => ({ ...animation, priority: 'required', perDirection: true, loop: false }))
};

export const EARTHWORM_SHEET: SpriteSheetSpec = {
  key: 'art_earthworm',
  files: { png: 'creatures/earthworm_v9.png', json: 'creatures/earthworm_v9.json' },
  priority: 'required',
  frame: { width: 32, height: 32 },
  anchor: { x: 16, y: 22 },
  footprint: { x: -4, y: -3, width: 8, height: 5 },
  mirrorWestFromEast: false,
  groundTolerance: 8,
  shadowFrame: 'shadow_tiny',
  animations: [
    {
      name: 'idle',
      frames: 4,
      fps: 4,
      loop: true,
      perDirection: true,
      priority: 'required',
      description: 'Langsames Schlängeln, Vorderende hebt sich leicht'
    },
    {
      name: 'crawl',
      frames: 6,
      fps: 7,
      loop: true,
      perDirection: true,
      priority: 'required',
      description: 'Peristaltisches Kriechen'
    },
    {
      name: 'burrow',
      frames: 6,
      fps: 12,
      loop: false,
      perDirection: false,
      priority: 'optional',
      description: 'Zieht sich in ein Erdloch zurück (Einsammel-Feedback)'
    }
  ]
};

export const GROUND_BEETLE_SOFT_SHEET: SpriteSheetSpec = {
  key: 'art_ground_beetle_soft',
  files: { png: 'creatures/ground_beetle_v9.png', json: 'creatures/ground_beetle_v9.json' },
  priority: 'required',
  frame: { width: 32, height: 32 },
  anchor: { x: 16, y: 21 },
  footprint: { x: -4, y: -3, width: 8, height: 5 },
  mirrorWestFromEast: false,
  groundTolerance: 8,
  shadowFrame: 'shadow_tiny',
  animations: [
    { name: 'idle', frames: 4, fps: 4.2, loop: true, perDirection: true, priority: 'required', description: 'Fühler tasten' },
    { name: 'walk', frames: 6, fps: 11, loop: true, perDirection: true, priority: 'required', description: 'Alternierender Tripod-Gang' },
    { name: 'run', frames: 6, fps: 16, loop: true, perDirection: true, priority: 'optional', description: 'Schneller Tripod-Lauf' }
  ]
};

export const SPRITE_SHEETS: readonly SpriteSheetSpec[] = [
  HEDGEHOG_SHEET,
  EARTHWORM_SHEET,
  GROUND_BEETLE_SOFT_SHEET
];

// ---------------------------------------------------------------------------------------------
// Requisiten-Atlas (statische Objekte mit Höhe)
// ---------------------------------------------------------------------------------------------

export type PropRole = 'obstacle' | 'shelter' | 'decor' | 'shadow';

export interface PropSpec {
  /** Frame-Name im Atlas-JSON und Objektklasse in Tiled */
  id: string;
  role: PropRole;
  priority: AssetPriority;
  frame: FrameSize;
  anchor: AnchorPoint;
  /** Kollisionsfläche relativ zum Anker; null = begehbar */
  footprint: RelativeRect | null;
  occlusionZone?: RelativeRect;
  shadowFrame?: string;
  /** Darf in Tiled horizontal gespiegelt platziert werden */
  flippable: boolean;
  brief: string;
}

export const PROPS_ATLAS = {
  key: 'art_props_garden',
  files: { png: 'props/garden_props.png', json: 'props/garden_props.json' } as AssetFiles,
  priority: 'required' as AssetPriority
};

export const PROP_SPECS: readonly PropSpec[] = [
  {
    id: 'hedge_mid_a',
    role: 'obstacle',
    priority: 'required',
    frame: { width: 64, height: 72 },
    anchor: { x: 32, y: 66 },
    footprint: { x: -24, y: -12, width: 48, height: 14 },
    shadowFrame: 'shadow_hedge',
    flippable: true,
    brief:
      'Dichtes Heckenmittelstück (Weißdorn/Liguster). Unregelmäßige Kuppel-Silhouette, ' +
      'sichtbare Vorderseite mit tiefen Blatthöhlen, 8 px Blätterüberhang links/rechts für ' +
      'nahtlose Überlappung mit Nachbarstücken.'
  },
  {
    id: 'hedge_mid_b',
    role: 'obstacle',
    priority: 'required',
    frame: { width: 64, height: 72 },
    anchor: { x: 32, y: 66 },
    footprint: { x: -24, y: -12, width: 48, height: 14 },
    shadowFrame: 'shadow_hedge',
    flippable: true,
    brief: 'Variante von hedge_mid_a mit abweichender Kronenlinie (Delle, vorstehender Zweig).'
  },
  {
    id: 'hedge_mid_c',
    role: 'obstacle',
    priority: 'required',
    frame: { width: 64, height: 72 },
    anchor: { x: 32, y: 66 },
    footprint: { x: -24, y: -12, width: 48, height: 14 },
    shadowFrame: 'shadow_hedge',
    flippable: true,
    brief: 'Variante mit Blühakzent (wenige weiße Blüten) und etwas niedrigerer Krone.'
  },
  {
    id: 'hedge_end_l',
    role: 'obstacle',
    priority: 'required',
    frame: { width: 48, height: 72 },
    anchor: { x: 24, y: 66 },
    footprint: { x: -16, y: -12, width: 32, height: 14 },
    shadowFrame: 'shadow_hedge',
    flippable: false,
    brief:
      'Linkes Heckenende (Beginn einer Heckenreihe, z. B. rechts eines Durchlasses). Krone ' +
      'fällt nach links ab, sichtbare Äste und Stammansätze an der offenen Seite.'
  },
  {
    id: 'hedge_end_r',
    role: 'obstacle',
    priority: 'required',
    frame: { width: 48, height: 72 },
    anchor: { x: 24, y: 66 },
    footprint: { x: -16, y: -12, width: 32, height: 14 },
    shadowFrame: 'shadow_hedge',
    flippable: false,
    brief: 'Rechtes Heckenende (Spiegelgegenstück, aber eigenständig gezeichnet wegen Lichtrichtung).'
  },
  {
    id: 'tree_apple',
    role: 'obstacle',
    priority: 'required',
    frame: { width: 128, height: 176 },
    anchor: { x: 64, y: 170 },
    footprint: { x: -10, y: -8, width: 20, height: 10 },
    occlusionZone: { x: -58, y: -150, width: 116, height: 134 },
    shadowFrame: 'shadow_tree',
    flippable: true,
    brief:
      'Alter Apfelbaum mit weit überhängender, lockerer Krone (Lücken im Laub), kurzer ' +
      'knorriger Stamm mit Wurzelansätzen. Krone muss den Igel überdecken können.'
  },
  {
    id: 'shelter_deadwood_leaf_pile',
    role: 'shelter',
    priority: 'required',
    frame: { width: 96, height: 64 },
    anchor: { x: 48, y: 58 },
    footprint: { x: -40, y: -16, width: 80, height: 16 },
    shadowFrame: 'shadow_pile',
    flippable: true,
    brief:
      'Totholz- und Laubhaufen als Tagesunterschlupf: gekreuzte Äste und Reisig, darin ' +
      'Herbstlaub; dunkle Eingangsöffnung unten Mitte (Südseite), gut lesbar.'
  },
  {
    id: 'grass_tuft_a',
    role: 'decor',
    priority: 'required',
    frame: { width: 24, height: 24 },
    anchor: { x: 12, y: 21 },
    footprint: null,
    flippable: true,
    brief: 'Hoher, lockerer Grasbüschel (4–6 Halme), darf den Igel unten leicht überdecken.'
  },
  {
    id: 'grass_tuft_b',
    role: 'decor',
    priority: 'required',
    frame: { width: 24, height: 24 },
    anchor: { x: 12, y: 21 },
    footprint: null,
    flippable: true,
    brief: 'Niedriger, breiter Grasbüschel mit einzelnem Samenstand.'
  },
  {
    id: 'shadow_tree',
    role: 'shadow',
    priority: 'required',
    frame: { width: 112, height: 40 },
    anchor: { x: 52, y: 18 },
    footprint: null,
    flippable: true,
    brief: 'Kronenschatten, 1 Farbe (night_0) bei 45 % Deckkraft, nach rechts unten versetzt.'
  },
  {
    id: 'shadow_hedge',
    role: 'shadow',
    priority: 'required',
    frame: { width: 64, height: 16 },
    anchor: { x: 30, y: 6 },
    footprint: null,
    flippable: true,
    brief: 'Kontaktschatten unter einem Heckenstück, nahtlos kachelbar.'
  },
  {
    id: 'shadow_pile',
    role: 'shadow',
    priority: 'required',
    frame: { width: 96, height: 24 },
    anchor: { x: 46, y: 10 },
    footprint: null,
    flippable: true,
    brief: 'Kontaktschatten unter dem Totholzhaufen.'
  },
  {
    id: 'shadow_small',
    role: 'shadow',
    priority: 'required',
    frame: { width: 24, height: 8 },
    anchor: { x: 12, y: 4 },
    footprint: null,
    flippable: false,
    brief: 'Kontaktschatten für den Igel.'
  },
  {
    id: 'shadow_tiny',
    role: 'shadow',
    priority: 'required',
    frame: { width: 16, height: 8 },
    anchor: { x: 8, y: 4 },
    footprint: null,
    flippable: false,
    brief: 'Kontaktschatten für Regenwurm und Laufkäfer.'
  }
];

export function getPropSpec(id: string): PropSpec | undefined {
  return PROP_SPECS.find((p) => p.id === id);
}

/** Alle Asset-Pakete, die die Referenzszene lädt (für Statusanzeige und Tests). */
export interface AssetPackage {
  key: string;
  label: string;
  kind: 'tileset' | 'aseprite' | 'atlas';
  files: AssetFiles;
  priority: AssetPriority;
}

export const ASSET_PACKAGES: readonly AssetPackage[] = [
  {
    key: GROUND_TILESET.key,
    label: 'Boden-Tileset',
    kind: 'tileset',
    files: GROUND_TILESET.files,
    priority: GROUND_TILESET.priority
  },
  {
    key: GROUND_DETAIL_TILESET.key,
    label: 'Bodendetails',
    kind: 'tileset',
    files: GROUND_DETAIL_TILESET.files,
    priority: GROUND_DETAIL_TILESET.priority
  },
  {
    key: HEDGEHOG_SHEET.key,
    label: 'Junger Igel',
    kind: 'aseprite',
    files: HEDGEHOG_SHEET.files,
    priority: HEDGEHOG_SHEET.priority
  },
  {
    key: EARTHWORM_SHEET.key,
    label: 'Regenwurm',
    kind: 'aseprite',
    files: EARTHWORM_SHEET.files,
    priority: EARTHWORM_SHEET.priority
  },
  {
    key: GROUND_BEETLE_SOFT_SHEET.key,
    label: 'Laufkäfer',
    kind: 'aseprite',
    files: GROUND_BEETLE_SOFT_SHEET.files,
    priority: GROUND_BEETLE_SOFT_SHEET.priority
  },
  {
    key: PROPS_ATLAS.key,
    label: 'Garten-Requisiten',
    kind: 'atlas',
    files: PROPS_ATLAS.files,
    priority: PROPS_ATLAS.priority
  }
];

/**
 * Löst eine Spielrichtung auf ein gezeichnetes Aseprite-Tag auf.
 * Beispiel: ('walk', 'w') → { tag: 'walk_e', flipX: true }
 */
export function resolveDirectionalTag(
  animation: string,
  dir: Dir8,
  mirrorWestFromEast = true
): { tag: string; flipX: boolean } {
  if (mirrorWestFromEast && (dir === 'sw' || dir === 'w' || dir === 'nw')) {
    return { tag: `${animation}_${MIRRORED_DIRECTIONS[dir]}`, flipX: true };
  }
  return { tag: `${animation}_${dir}`, flipX: false };
}

function sheetDirections(sheet: SpriteSheetSpec): readonly Dir8[] {
  return sheet.mirrorWestFromEast ? DRAWN_DIRECTIONS : ALL_DIRECTIONS;
}

/** Alle Aseprite-Tags, die ein Spritesheet exportieren muss. */
export function expectedAsepriteTags(sheet: SpriteSheetSpec): string[] {
  const tags: string[] = [];
  for (const anim of sheet.animations) {
    if (anim.perDirection) {
      for (const dir of sheetDirections(sheet)) tags.push(`${anim.name}_${dir}`);
    } else {
      tags.push(anim.name);
    }
  }
  return tags;
}

/** Tags, die laut Manifest endlos wiederholt werden (Aseprite-Tags tragen keine Loop-Info). */
export function loopingAsepriteTags(sheet: SpriteSheetSpec): string[] {
  return sheet.animations
    .filter((anim) => anim.loop)
    .flatMap((anim) =>
      anim.perDirection ? sheetDirections(sheet).map((dir) => `${anim.name}_${dir}`) : [anim.name]
    );
}
