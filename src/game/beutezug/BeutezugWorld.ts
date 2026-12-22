import type { CableStrainId, RegionId } from './BeutezugState';
import { KARER_LAKE, LATEMAR } from './KarerStory';
import { inLake, SEEKOFEL } from './PragserStory';
import { GEISLER } from './VillnoessStory';

export const BZ_WORLD_WIDTH = 16800;
export const BZ_WORLD_HEIGHT = 1280;

export interface RegionSpan {
  id: RegionId;
  name: string;
  bilingualSign: string;
  subtitle: string;
  xMin: number;
  xMax: number;
  groundColor: number;
  pathColor: number;
  accentColor: number;
  /** Ambient palette tint for sky/edges. */
  skyColor: number;
  safehouse: { x: number; y: number; name: string };
  tunnel: { x: number; y: number };
  /** West border wall x; blocked until the region's Main Heist clears (except Reschensee). */
  westBorderX?: number;
  /** Optional East border for Reschensee gate (`x = 2000`). */
  isHiddenBonus?: boolean;
}

/**
 * Regions ordered geographically from West (left, x=0) to East (right, x=16800).
 * The player starts in Sexten / Drei Zinnen (far right, East) and journeys Westward (left)!
 */
export const REGION_SPANS: readonly RegionSpan[] = [
  {
    id: 'reschensee',
    name: 'Reschensee',
    bilingualSign: 'RESCHENSEE · LAGO DI RESIA',
    subtitle: 'Alt-Graun / Curon · Geheimer Mondschein-See',
    xMin: 0,
    xMax: 2000,
    groundColor: 0x1c303a,
    pathColor: 0x485861,
    accentColor: 0x7bc7e8,
    skyColor: 0x0b1726,
    safehouse: { x: 1680, y: 660, name: 'Ufer-Steinwall am Reschensee' },
    tunnel: { x: 1520, y: 900 },
    isHiddenBonus: true
  },
  {
    id: 'vinschgau',
    name: 'Glurns · Vinschgau',
    bilingualSign: 'GLURNS · GLORENZA · VAL VENOSTA',
    subtitle: 'Palabirnen-Streuobstwiese, Sonnenberg & Villa Sonnenschein',
    xMin: 2000,
    xMax: 4600,
    groundColor: 0x494629,
    pathColor: 0x8e7c58,
    accentColor: 0xffc864,
    skyColor: 0x1b2016,
    safehouse: { x: 4240, y: 660, name: 'Villa Sonnenschein · Glurns' },
    tunnel: { x: 3860, y: 940 },
    westBorderX: 2000
  },
  {
    id: 'meran',
    name: 'Meran',
    bilingualSign: 'MERAN · MERANO',
    subtitle: 'Obstwiesen, Palmen & Tappeinerweg',
    xMin: 4600,
    xMax: 7100,
    groundColor: 0x29442d,
    pathColor: 0x7b725e,
    accentColor: 0x8ee29b,
    skyColor: 0x142228,
    safehouse: { x: 6750, y: 660, name: 'Palmen-Trockenmauer Meran' },
    tunnel: { x: 5220, y: 960 },
    westBorderX: 4600
  },
  {
    id: 'kaltern',
    name: 'Kalterer See',
    bilingualSign: 'KALTERN · CALDARO',
    subtitle: 'Überetsch / Oltradige · Vernatsch-Pergolen & Schilfufer',
    xMin: 7100,
    xMax: 9500,
    groundColor: 0x264331,
    pathColor: 0x746b57,
    accentColor: 0x67d0c4,
    skyColor: 0x11222d,
    safehouse: { x: 9150, y: 660, name: 'Schilf-Höhle am Kalterer See' },
    tunnel: { x: 7620, y: 960 },
    westBorderX: 7100
  },
  {
    id: 'eisacktal',
    name: 'Eisacktal · Bozen',
    bilingualSign: 'KLAUSEN · CHIUSA / BOZEN · BOLZANO',
    subtitle: 'Kloster Säben, Keschtnhain & Ötzi-Lauben',
    xMin: 9500,
    xMax: 11900,
    groundColor: 0x353c24,
    pathColor: 0x76644a,
    accentColor: 0xe6a15c,
    skyColor: 0x1a1c22,
    safehouse: { x: 11520, y: 660, name: 'Kastanien-Wurzelhöhle Klausen' },
    tunnel: { x: 11180, y: 960 },
    westBorderX: 9500
  },
  {
    id: 'pustertal',
    name: 'Pustertal',
    bilingualSign: 'PUSTERTAL · VAL PUSTERIA',
    subtitle: 'Lindenwiese, Bauernhof & Musikkapelle-Zeltfest',
    xMin: 11900,
    xMax: 14300,
    groundColor: 0x27452a,
    pathColor: 0x746850,
    accentColor: 0x9fda72,
    skyColor: 0x122220,
    safehouse: { x: 13950, y: 660, name: 'Totholz-Versteck an der Lindenwiese' },
    tunnel: { x: 13580, y: 950 },
    westBorderX: 11900
  },
  {
    id: 'sexten',
    name: 'Sexten · Drei Zinnen',
    bilingualSign: 'SEXTEN · SESTO · BUN DÉ!',
    subtitle: 'Hochpustertal · Start im Osten',
    xMin: 14300,
    xMax: 16800,
    groundColor: 0x263f2e,
    pathColor: 0x6e6a5c,
    accentColor: 0xaad9e6,
    skyColor: 0x121d2b,
    safehouse: { x: 16220, y: 660, name: 'Lärchen-Wurzelversteck Sexten' },
    tunnel: { x: 16050, y: 920 },
    westBorderX: 14300
  }
];

export const BZ_START_POS = { x: 16120, y: 660 } as const;

export interface WorldWall {
  id: string;
  regionId: RegionId;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'stone' | 'fence' | 'hedge_wall' | 'water';
  /** A wattle fence round a farm garden instead of the usual larch poles. */
  wattle?: boolean;
  /** If set, this gate opens once Stoney unlatches it. */
  gateId?: string;
}

export interface CoverPatch {
  id: string;
  regionId: RegionId;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'hedge' | 'reeds' | 'chestnut_leaves' | 'cactus_shade' | 'pole_beans' | 'pumpkins';
}

export interface GapShortcut {
  id: string;
  regionId: RegionId;
  x: number;
  y: number;
  label: string;
}

export interface ParkedVehicleDef {
  id: string;
  regionId: RegionId;
  strain: CableStrainId;
  x: number;
  y: number;
  name: string;
  textureKey?: string;
}

export interface CrateStashDef {
  id: string;
  regionId: RegionId;
  questId: string;
  x: number;
  y: number;
  glitzer: number;
  proviant: number;
  requiresRollRam?: boolean;
}

export interface HighDropDef {
  id: string;
  regionId: RegionId;
  questId: string;
  x: number;
  y: number;
  dropX: number;
  dropY: number;
  label: string;
  glitzer: number;
  proviant: number;
}

export interface CableBoxDef {
  id: string;
  regionId: RegionId;
  questId: string;
  x: number;
  y: number;
  disablesGuardId?: string;
  label: string;
}

export interface GuardDef {
  id: string;
  regionId: RegionId;
  questId: string;
  kind: 'dog' | 'mower' | 'lantern' | 'fox';
  name: string;
  x: number;
  y: number;
  patrolToX: number;
  patrolToY: number;
  speed: number;
  coneRange: number;
  coneHalfAngleRad: number;
  minAlarmStars?: number;
}

export interface HehlerSpotDef {
  id: string;
  seller: 'stefan_rabe' | 'saul_goodman';
  name: string;
  regionId: RegionId;
  x: number;
  y: number;
}

export interface LandmarkDef {
  id: string;
  regionId: RegionId;
  textureKey: string;
  x: number;
  y: number;
  scale?: number;
  depth?: number;
}

export interface ProviantSpotDef {
  id: string;
  regionId: RegionId;
  x: number;
  y: number;
  kind: 'beetle' | 'worm' | 'grasshopper' | 'grape' | 'palabirne';
  grams: number;
  energy: number;
}

export interface BeutezugWorldData {
  regions: readonly RegionSpan[];
  walls: readonly WorldWall[];
  covers: readonly CoverPatch[];
  gaps: readonly GapShortcut[];
  vehicles: readonly ParkedVehicleDef[];
  crates: readonly CrateStashDef[];
  highDrops: readonly HighDropDef[];
  cableBoxes: readonly CableBoxDef[];
  guards: readonly GuardDef[];
  hehlers: readonly HehlerSpotDef[];
  landmarks: readonly LandmarkDef[];
  proviant: readonly ProviantSpotDef[];
}

export function regionAtX(x: number): RegionSpan {
  for (const r of REGION_SPANS) {
    if (x >= r.xMin && x < r.xMax) return r;
  }
  return x < 0 ? REGION_SPANS[0]! : REGION_SPANS[REGION_SPANS.length - 1]!;
}

export function regionById(id: RegionId): RegionSpan {
  return REGION_SPANS.find((r) => r.id === id) ?? REGION_SPANS[REGION_SPANS.length - 1]!;
}

/** Builds the complete multi-lane East → West Südtirol world with all 6 regions + hidden Reschensee. */
export function buildBeutezugWorld(): BeutezugWorldData {
  const walls: WorldWall[] = [];
  const covers: CoverPatch[] = [];
  const gaps: GapShortcut[] = [];
  const vehicles: ParkedVehicleDef[] = [];
  const crates: CrateStashDef[] = [];
  const highDrops: HighDropDef[] = [];
  const cableBoxes: CableBoxDef[] = [];
  const guards: GuardDef[] = [];
  const landmarks: LandmarkDef[] = [];
  const proviant: ProviantSpotDef[] = [];

  const hehlers: HehlerSpotDef[] = [
    { id: 'hehler_rabe_eisacktal', seller: 'stefan_rabe', name: 'Stefan Rabe · Hehler', regionId: 'eisacktal', x: 11380, y: 740 },
    { id: 'hehler_saul_meran', seller: 'saul_goodman', name: 'Sau’l Goodman · Grau-Markt', regionId: 'meran', x: 6610, y: 840 },
    { id: 'hehler_rabe_vinschgau', seller: 'stefan_rabe', name: 'Stefan Rabe · Vinschgau', regionId: 'vinschgau', x: 4050, y: 760 }
  ];

  // Helper to stamp a multi-lane heist compound with top/mid/bottom routes, a Stoney gate, and 13-cm escape gap.
  function addCompound(opts: {
    regionId: RegionId;
    questId: string;
    cx: number;
    cy: number;
    width: number;
    height: number;
    gateSide: 'east' | 'south';
  }) {
    const { regionId, questId, cx, cy, width, height, gateSide } = opts;
    const left = cx - width / 2;
    const right = cx + width / 2;
    const top = cy - height / 2;
    const bottom = cy + height / 2;

    // North wall with a narrow 13-cm hedgehog escape gap in the middle.
    const gapX = cx - 40;
    walls.push(
      { id: `${questId}_wall_n1`, regionId, x: left, y: top, w: gapX - left - 26, h: 18, kind: 'stone' },
      { id: `${questId}_wall_n2`, regionId, x: gapX + 26, y: top, w: right - (gapX + 26), h: 18, kind: 'stone' }
    );
    gaps.push({ id: `${questId}_gap_n`, regionId, x: gapX, y: top + 9, label: '13-cm-Igellücke' });

    // West wall with an escape gap on the south-west corner.
    walls.push(
      { id: `${questId}_wall_w1`, regionId, x: left, y: top, w: 18, h: height * 0.56, kind: 'fence' },
      { id: `${questId}_wall_w2`, regionId, x: left, y: bottom - height * 0.22, w: 18, h: height * 0.22, kind: 'fence' }
    );
    gaps.push({ id: `${questId}_gap_w`, regionId, x: left + 9, y: top + height * 0.67, label: '13-cm-Fluchtloch' });

    // East wall + Stoney locked gate (either on East or South side).
    if (gateSide === 'east') {
      walls.push(
        { id: `${questId}_wall_e1`, regionId, x: right - 18, y: top, w: 18, h: height * 0.36, kind: 'fence' },
        { id: `${questId}_gate`, regionId, x: right - 18, y: top + height * 0.36, w: 18, h: 86, kind: 'fence', gateId: `gate_${questId}` },
        { id: `${questId}_wall_e2`, regionId, x: right - 18, y: top + height * 0.36 + 86, w: 18, h: Math.max(24, bottom - (top + height * 0.36 + 86)), kind: 'fence' },
        { id: `${questId}_wall_s`, regionId, x: left, y: bottom - 18, w: width, h: 18, kind: 'stone' }
      );
    } else {
      walls.push(
        { id: `${questId}_wall_e`, regionId, x: right - 18, y: top, w: 18, h: height, kind: 'fence' },
        { id: `${questId}_wall_s1`, regionId, x: left, y: bottom - 18, w: width * 0.42, h: 18, kind: 'stone' },
        { id: `${questId}_gate`, regionId, x: left + width * 0.42, y: bottom - 18, w: 92, h: 18, kind: 'fence', gateId: `gate_${questId}` },
        { id: `${questId}_wall_s2`, regionId, x: left + width * 0.42 + 92, y: bottom - 18, w: Math.max(24, width - (width * 0.42 + 92)), h: 18, kind: 'stone' }
      );
    }

    // Flanking hedges inside and outside for stealth cooling (north hedge flanks left so compound landmark buildings stay unobstructed).
    covers.push(
      { id: `${questId}_cov_n`, regionId, x: left + 12, y: top - 58, w: 155, h: 48, kind: 'hedge' },
      { id: `${questId}_cov_s`, regionId, x: cx - 90, y: bottom + 22, w: 220, h: 52, kind: 'hedge' },
      { id: `${questId}_cov_in`, regionId, x: left + 36, y: top + 34, w: 110, h: 56, kind: 'hedge' }
    );
  }

  // --- 1. SEXTEN & DREI ZINNEN (East Start: x 14300..16800) ---
  landmarks.push(
    { id: 'lm_drei_zinnen', regionId: 'sexten', textureKey: 'drei-zinnen', x: 15650, y: 112, scale: 1.38, depth: 5 },
    { id: 'lm_almhuette', regionId: 'sexten', textureKey: 'alm-hut', x: 15520, y: 242, scale: 1.05, depth: 242 }
  );
  addCompound({ regionId: 'sexten', questId: 'hq_sexten', cx: 15520, cy: 460, width: 540, height: 320, gateSide: 'east' });
  vehicles.push(
    { id: 'veh_sexten_suv', regionId: 'sexten', strain: 'suv', x: 15980, y: 920, name: 'Münchner Hybrid-SUV (Drei-Zinnen-Parkplatz)' },
    { id: 'veh_sexten_ebike', regionId: 'sexten', strain: 'ebike', x: 15280, y: 950, name: 'Leih-E-MTB (Fischleintal)' }
  );
  crates.push(
    { id: 'cr_sexten_1', regionId: 'sexten', questId: 'hq_sexten', x: 15460, y: 455, glitzer: 12, proviant: 20, requiresRollRam: true },
    { id: 'cr_sexten_2', regionId: 'sexten', questId: 'hq_sexten', x: 15640, y: 525, glitzer: 10, proviant: 15 }
  );
  highDrops.push({
    id: 'hd_sexten_rafters', regionId: 'sexten', questId: 'hq_sexten',
    x: 15520, y: 345, dropX: 15520, dropY: 420, label: 'Almhütten-Balken abwerfen', glitzer: 14, proviant: 25
  });
  cableBoxes.push({
    id: 'cb_sexten_light', regionId: 'sexten', questId: 'hq_sexten',
    x: 15685, y: 375, disablesGuardId: 'gd_sexten_lantern', label: 'Bewegungsmelder-Kabel'
  });
  guards.push(
    { id: 'gd_sexten_lantern', regionId: 'sexten', questId: 'hq_sexten', kind: 'lantern', name: 'Hütten-Stirnlampe', x: 15380, y: 490, patrolToX: 15680, patrolToY: 490, speed: 58, coneRange: 135, coneHalfAngleRad: 0.46 },
    { id: 'gd_sexten_dog', regionId: 'sexten', questId: 'hq_sexten', kind: 'dog', name: 'Almhund Bruno', x: 15340, y: 760, patrolToX: 15740, patrolToY: 760, speed: 74, coneRange: 125, coneHalfAngleRad: 0.5, minAlarmStars: 2 }
  );

  // --- 2. PUSTERTAL (x 11900..14300) ---
  landmarks.push(
    { id: 'lm_seekofel', regionId: 'pustertal', textureKey: 'seekofel', ...SEEKOFEL, depth: 5 },
    { id: 'lm_pustertal_hof', regionId: 'pustertal', textureKey: 'hay-barn', x: 13080, y: 320, scale: 1.02, depth: 320 },
    { id: 'lm_zeltfest', regionId: 'pustertal', textureKey: 'zeltfest', x: 12120, y: 845, scale: 1.0, depth: 830 },
    { id: 'lm_biathlon_stand', regionId: 'pustertal', textureKey: 'biathlon-stand', x: 12580, y: 835, scale: 1.0, depth: 820 }
  );
  addCompound({ regionId: 'pustertal', questId: 'hq_pustertal', cx: 13080, cy: 560, width: 580, height: 340, gateSide: 'south' });
  vehicles.push(
    { id: 'veh_pustertal_tractor', regionId: 'pustertal', strain: 'tractor', x: 13440, y: 970, name: 'Roter Pustertaler Hof-Traktor' },
    { id: 'veh_pustertal_olympia', regionId: 'pustertal', strain: 'suv', x: 12760, y: 968, name: 'Olympia-2026 Antholz VIP-Shuttle' }
  );
  crates.push(
    { id: 'cr_pustertal_1', regionId: 'pustertal', questId: 'hq_pustertal', x: 12960, y: 520, glitzer: 14, proviant: 22, requiresRollRam: true },
    { id: 'cr_pustertal_2', regionId: 'pustertal', questId: 'hq_pustertal', x: 13210, y: 615, glitzer: 14, proviant: 20 }
  );
  highDrops.push({
    id: 'hd_pustertal_coop', regionId: 'pustertal', questId: 'hq_pustertal',
    x: 13080, y: 440, dropX: 13080, dropY: 515, label: 'Hühnerstall-Dach abwerfen', glitzer: 16, proviant: 28
  });
  cableBoxes.push({
    id: 'cb_pustertal_mower', regionId: 'pustertal', questId: 'hq_pustertal',
    x: 13280, y: 460, disablesGuardId: 'gd_pustertal_mower', label: 'Mähroboter-Ladekabel'
  });
  guards.push(
    { id: 'gd_pustertal_dog', regionId: 'pustertal', questId: 'hq_pustertal', kind: 'dog', name: 'Kläff Bezos', x: 12910, y: 590, patrolToX: 13240, patrolToY: 590, speed: 78, coneRange: 145, coneHalfAngleRad: 0.5 },
    { id: 'gd_pustertal_mower', regionId: 'pustertal', questId: 'hq_pustertal', kind: 'mower', name: 'Mähroboter „Gras-Ex“', x: 12940, y: 475, patrolToX: 13250, patrolToY: 660, speed: 72, coneRange: 118, coneHalfAngleRad: 0.55 }
  );

  // The Pragser Wildsee. Its round shore has rules of its own (PragserStory); this is the deep part, for everything that only knows walls.
  walls.push({ id: 'prags_lake_water', regionId: 'pustertal', x: 13560, y: 186, w: 590, h: 262, kind: 'water' });

  // The Bauerngarten in Dietenheim, by Bruneck (extra heist): the road stays clear south of it.
  {
    const questId = 'hq_gemuesegarten', regionId: RegionId = 'pustertal';
    const left = 11985, right = 12395, top = 352, bottom = 612;
    const fence = (id: string, x: number, y: number, w: number, h: number, gateId?: string) =>
      walls.push({ id: `${questId}_${id}`, regionId, x, y, w, h, kind: 'fence', ...(gateId ? { gateId } : { wattle: true }) });
    fence('wall_n1', left, top, 139, 18);
    fence('wall_n2', 12176, top, right - 12176, 18);
    fence('wall_w1', left, top, 18, 146);
    fence('wall_w2', left, 550, 18, bottom - 550);
    fence('wall_e', right - 18, top, 18, bottom - top);
    fence('wall_s1', left, bottom - 18, 172, 18);
    fence('gate', 12157, bottom - 18, 92, 18, `gate_${questId}`);
    fence('wall_s2', 12249, bottom - 18, right - 12249, 18);
    gaps.push(
      { id: `${questId}_gap_n`, regionId, x: 12150, y: top + 9, label: '13-cm-Igellücke' },
      { id: `${questId}_gap_w`, regionId, x: left + 9, y: 524, label: '13-cm-Fluchtloch' }
    );
    covers.push(
      { id: `${questId}_cov_beans`, regionId, x: 12012, y: 378, w: 116, h: 52, kind: 'pole_beans' },
      { id: `${questId}_cov_pumpkins`, regionId, x: 12262, y: 528, w: 106, h: 50, kind: 'pumpkins' },
      { id: `${questId}_cov_out`, regionId, x: 12010, y: 284, w: 104, h: 46, kind: 'hedge' }
    );
    crates.push(
      { id: 'cr_gemuese_1', regionId, questId, x: 12058, y: 498, glitzer: 14, proviant: 22, requiresRollRam: true },
      { id: 'cr_gemuese_2', regionId, questId, x: 12340, y: 470, glitzer: 12, proviant: 20 }
    );
    highDrops.push({
      id: 'hd_gemuese_beans', regionId, questId,
      x: 12196, y: 396, dropX: 12196, dropY: 462, label: 'Abo-Kasse vom Bohnengerüst werfen', glitzer: 14, proviant: 24
    });
    cableBoxes.push({
      id: 'cb_gemuese_robot', regionId, questId,
      x: 12352, y: 402, disablesGuardId: 'gd_gemuese_robot', label: 'Jätroboter-Ladekabel'
    });
    guards.push(
      { id: 'gd_gemuese_robot', regionId, questId, kind: 'mower', name: 'Jätroboter „Unkraut-Ex“', x: 12080, y: 452, patrolToX: 12300, patrolToY: 452, speed: 66, coneRange: 112, coneHalfAngleRad: 0.5 },
      { id: 'gd_gemuese_lantern', regionId, questId, kind: 'lantern', name: 'Abo-Stirnlampe', x: 12050, y: 560, patrolToX: 12240, patrolToY: 540, speed: 54, coneRange: 124, coneHalfAngleRad: 0.44 }
    );
  }

  // --- 3. EISACKTAL · KLAUSEN, SÄBEN, KESCHTNHAIN & BOZEN / BOLZANO ÖTZI-LAUBEN (x 9500..11900) ---
  landmarks.push(
    { id: 'lm_geisler', regionId: 'eisacktal', textureKey: 'geisler', ...GEISLER, depth: 5 },
    { id: 'lm_seceda', regionId: 'eisacktal', textureKey: 'seceda-ridge', x: 11612, y: 98, scale: 1.3, depth: 5 },
    { id: 'lm_latemar', regionId: 'eisacktal', textureKey: 'latemar', ...LATEMAR, depth: 5 },
    { id: 'lm_saeben', regionId: 'eisacktal', textureKey: 'kloster-saeben', x: 10720, y: 112, scale: 1.32, depth: 5 },
    { id: 'lm_buschenschank', regionId: 'eisacktal', textureKey: 'torggl-hut', x: 10680, y: 322, scale: 1.08, depth: 322 },
    { id: 'lm_bozen_museum', regionId: 'eisacktal', textureKey: 'bozen-museum', x: 9640, y: 345, scale: 1.0, depth: 335 },
    { id: 'lm_waltherpark', regionId: 'eisacktal', textureKey: 'walther-park', x: 9835, y: 345, scale: 1.0, depth: 334 }
  );
  walls.push({ id: 'karer_lake_water', regionId: 'eisacktal', x: 10037, y: 186, w: 250, h: 178, kind: 'water' });
  addCompound({ regionId: 'eisacktal', questId: 'hq_eisacktal', cx: 10680, cy: 560, width: 600, height: 340, gateSide: 'east' });
  vehicles.push(
    { id: 'veh_eisacktal_ebike', regionId: 'eisacktal', strain: 'ebike', x: 10940, y: 960, name: 'Törggelen-E-Bike-Gruppe' },
    { id: 'veh_eisacktal_suv', regionId: 'eisacktal', strain: 'suv', x: 10340, y: 970, name: 'Buschenschank-SUV' },
    { id: 'veh_eisacktal_brenner', regionId: 'eisacktal', strain: 'suv', x: 11560, y: 965, name: 'A22 Brenner-Blockabfertigungs-SUV' }
  );
  crates.push(
    { id: 'cr_eisacktal_1', regionId: 'eisacktal', questId: 'hq_eisacktal', x: 10540, y: 540, glitzer: 16, proviant: 24, requiresRollRam: true },
    { id: 'cr_eisacktal_2', regionId: 'eisacktal', questId: 'hq_eisacktal', x: 10810, y: 625, glitzer: 14, proviant: 24 }
  );
  highDrops.push({
    id: 'hd_eisacktal_torggl', regionId: 'eisacktal', questId: 'hq_eisacktal',
    x: 10680, y: 440, dropX: 10680, dropY: 520, label: 'Torggl-Gebälk abwerfen', glitzer: 18, proviant: 28
  });
  cableBoxes.push({
    id: 'cb_eisacktal_lamp', regionId: 'eisacktal', questId: 'hq_eisacktal',
    x: 10880, y: 465, disablesGuardId: 'gd_eisacktal_lantern', label: 'Törggelen-Laternenkabel'
  });
  guards.push(
    { id: 'gd_eisacktal_lantern', regionId: 'eisacktal', questId: 'hq_eisacktal', kind: 'lantern', name: 'Buschenschank-Laterne', x: 10520, y: 520, patrolToX: 10850, patrolToY: 610, speed: 66, coneRange: 150, coneHalfAngleRad: 0.48 },
    { id: 'gd_eisacktal_dog', regionId: 'eisacktal', questId: 'hq_eisacktal', kind: 'dog', name: 'Kellner-Hofhund', x: 10480, y: 650, patrolToX: 10860, patrolToY: 650, speed: 80, coneRange: 138, coneHalfAngleRad: 0.5 }
  );

  // --- 4. ÜBERETSCH · KALTERER SEE & WEINBERGE (x 7100..9500) ---
  landmarks.push(
    { id: 'lm_bootshaus', regionId: 'kaltern', textureKey: 'boathouse', x: 8280, y: 330, scale: 1.22, depth: 330 }
  );
  // Decorative shallow lake rim on the far south edge with reed cover.
  walls.push({ id: 'kaltern_lake_water', regionId: 'kaltern', x: 7160, y: 1120, w: 2260, h: 160, kind: 'water' });
  covers.push({ id: 'kaltern_reeds', regionId: 'kaltern', x: 7350, y: 1015, w: 1800, h: 86, kind: 'reeds' });
  addCompound({ regionId: 'kaltern', questId: 'hq_kaltern', cx: 8280, cy: 560, width: 600, height: 340, gateSide: 'south' });
  vehicles.push(
    { id: 'veh_kaltern_vespa', regionId: 'kaltern', strain: 'vespa', x: 8560, y: 930, name: 'Südtiroler Piaggio Ape 50 (Weinberg-Zweitakter)', textureKey: 'piaggio-ape' }
  );
  crates.push(
    { id: 'cr_kaltern_1', regionId: 'kaltern', questId: 'hq_kaltern', x: 8140, y: 530, glitzer: 18, proviant: 25, requiresRollRam: true },
    { id: 'cr_kaltern_2', regionId: 'kaltern', questId: 'hq_kaltern', x: 8420, y: 610, glitzer: 16, proviant: 25 }
  );
  highDrops.push({
    id: 'hd_kaltern_pergola', regionId: 'kaltern', questId: 'hq_kaltern',
    x: 8280, y: 440, dropX: 8280, dropY: 520, label: 'Vernatsch-Pergola abwerfen', glitzer: 20, proviant: 30
  });
  cableBoxes.push({
    id: 'cb_kaltern_alarm', regionId: 'kaltern', questId: 'hq_kaltern',
    x: 8485, y: 470, disablesGuardId: 'gd_kaltern_mower', label: 'Bootshaus-Sensorkabel'
  });
  guards.push(
    { id: 'gd_kaltern_mower', regionId: 'kaltern', questId: 'hq_kaltern', kind: 'mower', name: 'Seevilla-Mähroboter', x: 8120, y: 495, patrolToX: 8440, patrolToY: 495, speed: 78, coneRange: 132, coneHalfAngleRad: 0.55 },
    { id: 'gd_kaltern_fox', regionId: 'kaltern', questId: 'hq_kaltern', kind: 'fox', name: 'Seeufer-Rotfuchs', x: 8060, y: 810, patrolToX: 8520, patrolToY: 810, speed: 88, coneRange: 145, coneHalfAngleRad: 0.5, minAlarmStars: 2 }
  );

  // --- 5. MERAN · OBSTWIESEN & TAPPEINERWEG (x 4600..7100) ---
  landmarks.push(
    { id: 'lm_hohe_reisch', regionId: 'meran', textureKey: 'hohe-reisch', x: 6916, y: 98, scale: 1.3, depth: 5 },
    { id: 'lm_pulverturm', regionId: 'meran', textureKey: 'powder-tower', x: 5840, y: 256, scale: 1.15, depth: 256 }
  );
  addCompound({ regionId: 'meran', questId: 'hq_meran', cx: 5840, cy: 520, width: 640, height: 350, gateSide: 'east' });
  vehicles.push(
    { id: 'veh_meran_vespa', regionId: 'meran', strain: 'vespa', x: 6160, y: 920, name: 'Kurpromenaden-Vespa' },
    { id: 'veh_meran_suv', regionId: 'meran', strain: 'suv', x: 5520, y: 940, name: 'ImmoMaus-Dienst-SUV' }
  );
  crates.push(
    { id: 'cr_meran_1', regionId: 'meran', questId: 'hq_meran', x: 5660, y: 490, glitzer: 20, proviant: 25, requiresRollRam: true },
    { id: 'cr_meran_2', regionId: 'meran', questId: 'hq_meran', x: 6010, y: 585, glitzer: 18, proviant: 25, requiresRollRam: true }
  );
  highDrops.push({
    id: 'hd_meran_palms', regionId: 'meran', questId: 'hq_meran',
    x: 5840, y: 400, dropX: 5840, dropY: 485, label: 'Palmen-Balustrade abwerfen', glitzer: 22, proviant: 30
  });
  cableBoxes.push({
    id: 'cb_meran_villa', regionId: 'meran', questId: 'hq_meran',
    x: 6055, y: 425, disablesGuardId: 'gd_meran_mower_1', label: 'Villa-Flutlichtkabel'
  });
  guards.push(
    { id: 'gd_meran_mower_1', regionId: 'meran', questId: 'hq_meran', kind: 'mower', name: 'Luxus-Mäher Alpha', x: 5640, y: 455, patrolToX: 6040, patrolToY: 455, speed: 84, coneRange: 140, coneHalfAngleRad: 0.56 },
    { id: 'gd_meran_mower_2', regionId: 'meran', questId: 'hq_meran', kind: 'mower', name: 'Luxus-Mäher Beta', x: 5640, y: 615, patrolToX: 6040, patrolToY: 615, speed: 82, coneRange: 140, coneHalfAngleRad: 0.56 },
    { id: 'gd_meran_dog', regionId: 'meran', questId: 'hq_meran', kind: 'dog', name: 'Kläff Bezos (Meran-Filiale)', x: 5580, y: 785, patrolToX: 6120, patrolToY: 785, speed: 90, coneRange: 155, coneHalfAngleRad: 0.52 }
  );

  // --- 6. VINSCHGAU · GLURNS / GLORENZA PALABIRNEN-STREUOBSTWIESE & VILLA SONNENSCHEIN (x 2000..4600) ---
  landmarks.push(
    { id: 'lm_villa_sonnenschein', regionId: 'vinschgau', textureKey: 'villa-sonnenschein', x: 3180, y: 232, scale: 1.12, depth: 232 },
    { id: 'lm_glurns_tor', regionId: 'vinschgau', textureKey: 'glurns-tor', x: 2640, y: 300, scale: 1.04, depth: 270 }
  );
  addCompound({ regionId: 'vinschgau', questId: 'hq_vinschgau', cx: 3180, cy: 480, width: 680, height: 360, gateSide: 'south' });
  vehicles.push(
    { id: 'veh_vinschgau_tractor', regionId: 'vinschgau', strain: 'tractor', x: 3560, y: 940, name: 'Vinschger Obstbau-Traktor' },
    { id: 'veh_vinschgau_ape', regionId: 'vinschgau', strain: 'vespa', x: 3180, y: 935, name: 'Vinschger Piaggio Ape 50 (Apfel-Ladefläche)', textureKey: 'piaggio-ape' },
    { id: 'veh_vinschgau_ebike', regionId: 'vinschgau', strain: 'ebike', x: 2840, y: 940, name: 'Waalweg-E-MTB' },
    { id: 'veh_vinschgau_ersatzbus', regionId: 'vinschgau', strain: 'tractor', x: 4440, y: 925, name: 'Letzter Vinschger Schienenersatz-Bus (2026!)', textureKey: 'ersatzbus' }
  );
  crates.push(
    { id: 'cr_vinschgau_1', regionId: 'vinschgau', questId: 'hq_vinschgau', x: 2980, y: 440, glitzer: 22, proviant: 35, requiresRollRam: true },
    { id: 'cr_vinschgau_2', regionId: 'vinschgau', questId: 'hq_vinschgau', x: 3360, y: 555, glitzer: 22, proviant: 35, requiresRollRam: true }
  );
  highDrops.push({
    id: 'hd_vinschgau_wall', regionId: 'vinschgau', questId: 'hq_vinschgau',
    x: 3180, y: 360, dropX: 3180, dropY: 455, label: 'Sonnenberg-Terrasse abwerfen', glitzer: 26, proviant: 40
  });
  cableBoxes.push({
    id: 'cb_vinschgau_glamping', regionId: 'vinschgau', questId: 'hq_vinschgau',
    x: 3425, y: 390, disablesGuardId: 'gd_vinschgau_mower', label: 'ImmoMaus-Glamping-Stromkasten'
  });
  guards.push(
    { id: 'gd_vinschgau_dog', regionId: 'vinschgau', questId: 'hq_vinschgau', kind: 'dog', name: 'Kläff Bezos · Chef-Security', x: 2960, y: 540, patrolToX: 3400, patrolToY: 540, speed: 92, coneRange: 162, coneHalfAngleRad: 0.54 },
    { id: 'gd_vinschgau_mower', regionId: 'vinschgau', questId: 'hq_vinschgau', kind: 'mower', name: 'Glamping-Mähroboter', x: 2980, y: 420, patrolToX: 3400, patrolToY: 420, speed: 88, coneRange: 145, coneHalfAngleRad: 0.56 },
    { id: 'gd_vinschgau_fox', regionId: 'vinschgau', questId: 'hq_vinschgau', kind: 'fox', name: 'Sonnenberg-Fuchs', x: 2900, y: 785, patrolToX: 3480, patrolToY: 785, speed: 96, coneRange: 155, coneHalfAngleRad: 0.5, minAlarmStars: 3 }
  );

  // --- 7. HIDDEN BONUS REGION: RESCHENSEE (x 0..2000) ---
  walls.push({ id: 'reschen_lake_water', regionId: 'reschensee', x: 0, y: 0, w: 1960, h: 390, kind: 'water' });
  landmarks.push(
    { id: 'lm_reschen_turm', regionId: 'reschensee', textureKey: 'reschensee-turm', x: 860, y: 245, scale: 1.18, depth: 200 }
  );
  addCompound({ regionId: 'reschensee', questId: 'hq_reschensee', cx: 860, cy: 640, width: 520, height: 300, gateSide: 'east' });
  vehicles.push(
    { id: 'veh_reschen_vespa', regionId: 'reschensee', strain: 'vespa', x: 1180, y: 970, name: 'Legendärer Alt-Graun Oldtimer (Kabel-Rarität!)', textureKey: 'vintage-oldtimer' }
  );
  crates.push(
    { id: 'cr_reschen_trophy', regionId: 'reschensee', questId: 'hq_reschensee', x: 780, y: 635, glitzer: 25, proviant: 35, requiresRollRam: true }
  );
  highDrops.push({
    id: 'hd_reschen_bell', regionId: 'reschensee', questId: 'hq_reschensee',
    x: 920, y: 550, dropX: 920, dropY: 635, label: 'Kirchturm-Trophäe bergen', glitzer: 22, proviant: 30
  });
  cableBoxes.push({
    id: 'cb_reschen_tripod', regionId: 'reschensee', questId: 'hq_reschensee',
    x: 1040, y: 560, disablesGuardId: 'gd_reschen_lantern', label: 'Nachtfotograf-Scheinwerfer'
  });
  guards.push(
    { id: 'gd_reschen_lantern', regionId: 'reschensee', questId: 'hq_reschensee', kind: 'lantern', name: 'Nacht-Fotograf', x: 700, y: 660, patrolToX: 1020, patrolToY: 660, speed: 70, coneRange: 155, coneHalfAngleRad: 0.48 }
  );

  // Ambient hedge cover pockets & abundant proviant (extra dense in Vinschgau — "Schlaraffenland der Insekten"!).
  for (const r of REGION_SPANS) {
    covers.push(
      { id: `cov_road_${r.id}_1`, regionId: r.id, x: r.xMin + 240, y: 740, w: 170, h: 58, kind: r.id === 'vinschgau' ? 'cactus_shade' : 'hedge' },
      { id: `cov_road_${r.id}_2`, regionId: r.id, x: r.xMax - 520, y: 760, w: 170, h: 58, kind: r.id === 'eisacktal' ? 'chestnut_leaves' : 'hedge' }
    );
    const snackCount = r.id === 'vinschgau' ? 14 : 6;
    for (let i = 0; i < snackCount; i++) {
      const t = (i + 0.5) / snackCount;
      const sx = Math.round(r.xMin + 180 + t * (r.xMax - r.xMin - 360));
      const lane = r.id === 'reschensee' ? 460 + ((i * 97) % 520) : 290 + ((i * 157) % 720);
      const sy = inLake(sx, lane, 30) || KARER_LAKE.inside(sx, lane, 70) ? 720 : lane; // no worms in the Wildsee, and none on the deck
      const kind: ProviantSpotDef['kind'] =
        r.id === 'vinschgau'
          ? (i % 3 === 0 ? 'palabirne' : i % 2 === 0 ? 'grasshopper' : 'beetle')
          : r.id === 'kaltern' || r.id === 'eisacktal'
            ? (i % 3 === 0 ? 'grape' : 'beetle')
            : (i % 2 === 0 ? 'worm' : 'beetle');
      proviant.push({
        id: `prov_${r.id}_${i}`,
        regionId: r.id,
        x: sx,
        y: sy,
        kind,
        grams: kind === 'palabirne' ? 28 : kind === 'grasshopper' ? 24 : kind === 'grape' ? 18 : 16,
        energy: kind === 'palabirne' ? 28 : kind === 'grasshopper' ? 22 : 16
      });
    }
  }

  return {
    regions: REGION_SPANS,
    walls,
    covers,
    gaps,
    vehicles,
    crates,
    highDrops,
    cableBoxes,
    guards,
    hehlers,
    landmarks,
    proviant
  };
}
