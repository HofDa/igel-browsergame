import { PLACED_STRETCHES, type PlacedStretch, type StretchId } from './worldLayout';
import type { FoodType, ZoneId } from './gameConfig';
import type {
  ShelterDef, FoodSpawnDef, GroundTileKind, InspectableSpotDef, TreeSpecies, WorldLightSourceDef, WorldPropDef, WorldRect
} from './worldData';
import type { HiddenFoodSourceDef } from '../systems/ScentDetectionSystem';
import { sceneProse } from '../story/Script';

/**
 * The open country between the gardens. Each stretch has one landscape, a path that
 * meets the garden trails (or the next stretch) at both ends, sparse food, cover to hide in
 * and a landmark or two that the hedgehog stops at. The landmarks are quiet moments, not
 * challenges: they give the long walk a shape and a memory.
 */

export interface StretchMoment {
  id: string;
  x: number;
  y: number;
  radius: number;
  title: string;
  text: string;
  /** A drink at the trough or a warm rock restores a little energy. */
  rest?: { energy: number; label: string };
  /** Saved bit of this moment, stable across layouts (MOMENT_ORDER). */
  bit: number;
}

/** Saved moment bits: append new moments, never reorder. */
const MOMENT_ORDER = [
  'field_stone_heap', 'apple_bins', 'village_shrine', 'village_trough', 'larch_ant_mound', 'chestnut_cross',
  'moor_pool', 'dry_rock', 'dry_cactus', 'gravel_driftwood', 'windthrow_roots', 'pasture_cows',
  'veg_scarecrow', 'orchard_bees', 'vineyard_torggl', 'waal_flume', 'waal_bell',
  'tappeiner_tower', 'tappeiner_bench', 'lake_jetty', 'lake_boathouse', 'alm_hut', 'alm_peaks', 'saeben_monastery',
  'saeben_klausen', 'apple_hailnets', 'vineyard_winery', 'linden_tree', 'linden_spring'
] as const;
export const MOMENT_MASK = (1 << MOMENT_ORDER.length) - 1;
type MomentPlan = Omit<StretchMoment, 'bit'> & { id: (typeof MOMENT_ORDER)[number] };

export interface StretchInfo {
  zone: ZoneId;
  title: string;
  subtitle: string;
  /** Landscape bit for the journal "Durch Südtirol · Meine Lebensräume". */
  landscapeBit: number;
  story: string;
  /** Where the guide arrow points while walking the stretch. */
  guide: string;
  /** Title card on reaching the garden at the far end; only the last stretch before a garden. */
  arrival?: { title: string; subtitle: string };
  /** Ground style in the ground bake (OrganicTerrainRenderer) and in the ground tiles. */
  ground: 'hay' | 'orchard' | 'grass' | 'forest' | 'chestnut' | 'moor' | 'steppe' | 'riverbed' | 'clearing' | 'pasture'
    | 'vegetable' | 'vineyard' | 'meadow';
  /** A garden people tend: hedged in, with a gate where the path enters and leaves. */
  garden?: true;
  pathRadius: number;
  /** Path profile: [t along the stretch, y]. */
  profile: readonly (readonly [number, number])[];
}

export const STRETCH_INFO: Record<StretchId, StretchInfo> = {
  field_margin: {
    zone: 'journey_field_margin',
    title: 'Feldrain',
    subtitle: 'Zwischen Obstwiese und Weinberg',
    landscapeBit: 512,
    story: 'Am Rand der Wiese bleibt ein Streifen ungemäht. Hier stehen eine Feldhecke, ein Haufen Lesesteine und hohes Gras. Für mich ist dieser schmale Rain wie eine Straße mit vielen Verstecken.',
    guide: 'Am Feldrain entlang nach Osten zur großen Linde',
    ground: 'hay',
    pathRadius: 22,
    profile: [[0, 575], [.16, 470], [.38, 610], [.6, 700], [.82, 560], [1, 530]]
  },
  linden_meadow: {
    zone: 'journey_linden_meadow',
    title: 'Lindenwiese',
    subtitle: 'Unter der alten Linde',
    landscapeBit: 134217728,
    story: 'Hier ist die Wiese nass, bunt und hoch. Kleine Bäche schlängeln sich durch das Gras hinunter zum Fluss. Auf einem Hügel steht eine riesige Linde, älter als jedes Haus im Dorf. In so einer Wiese wohnen mehr Tiere und Pflanzen, als ich zählen kann.',
    guide: 'Über die Bäche, an der Linde vorbei ins Moos',
    ground: 'meadow',
    pathRadius: 20,
    profile: [[0, 530], [.16, 588], [.32, 540], [.46, 474], [.6, 536], [.8, 596], [1, 530]]
  },
  wet_meadow: {
    zone: 'journey_wet_meadow',
    title: 'Im Moos',
    subtitle: 'Eine nasse Wiese voller Schilf',
    landscapeBit: 16384,
    story: 'In Südtirol heißen nasse Wiesen „Moos“. Der Boden ist weich und schmatzt unter meinen Pfoten. Zwischen Schilf und Rohrkolben quaken Frösche. Hier gibt es viele Schnecken.',
    guide: 'Durch das Moos zum Gemüseacker',
    ground: 'moor',
    pathRadius: 19,
    profile: [[0, 530], [.2, 620], [.46, 500], [.72, 600], [1, 530]]
  },
  vegetable_field: {
    zone: 'journey_vegetable_field',
    title: 'Gemüseacker',
    subtitle: 'Kohl, Lauch und Kürbisse',
    landscapeBit: 524288,
    story: 'Hier ziehen Menschen ihr Gemüse in langen Beeten: Kohl, Lauch, Bohnen und Kürbisse. Wo Salat wächst, sind auch Schnecken. Manche Menschen streuen blaue Körner gegen sie. Die sind Gift, auch für mich.',
    guide: 'Zwischen den Beeten weiter zum Weinberg',
    arrival: { title: 'Weinberg und Waal', subtitle: 'Ein Garten am Hang' },
    ground: 'vegetable',
    garden: true,
    pathRadius: 22,
    profile: [[0, 530], [.24, 566], [.5, 500], [.76, 566], [1, 530]]
  },
  dry_slope: {
    zone: 'journey_dry_slope',
    title: 'Sonnenhang',
    subtitle: 'Trockenrasen über dem Tal',
    landscapeBit: 32768,
    story: 'Hier scheint die Sonne den ganzen Tag. Das Gras ist dürr und gelb, dazwischen liegen warme Felsen. Es wachsen Wacholder und sogar Kakteen. Würmer gibt es kaum, aber viele Käfer.',
    guide: 'Über den Sonnenhang hinüber zum Waal',
    ground: 'steppe',
    pathRadius: 18,
    profile: [[0, 700], [.24, 610], [.52, 470], [.8, 560], [1, 700]]
  },
  waal_path: {
    zone: 'journey_waal_path',
    title: 'Waalweg',
    subtitle: 'Am alten Wasserwaal',
    landscapeBit: 4194304,
    story: 'Neben dem Weg fließt ein Waal, ein schmaler Graben voller Wasser. Menschen haben ihn vor vielen hundert Jahren in den Hang gegraben, damit die trockenen Wiesen Wasser bekommen. Oben ist alles dürr, unten am Waal ist das Gras grün und feucht.',
    guide: 'Den Waal entlang zur Apfelanlage',
    ground: 'steppe',
    pathRadius: 18,
    profile: [[0, 700], [.12, 620], [.3, 596], [.5, 600], [.7, 588], [.88, 612], [1, 700]]
  },
  apple_rows: {
    zone: 'journey_apple_rows',
    title: 'Apfelanlage',
    subtitle: 'Lange Reihen bis zum Teich',
    landscapeBit: 1024,
    story: 'Die Apfelbäume stehen in langen, geraden Reihen. Dazwischen wächst kurzes Gras. Viele Äpfel aus Südtirol kommen aus solchen Anlagen. Unter den Bäumen liegen Fallobst und Laub. Dort finde ich Würmer und Schnecken.',
    guide: 'Zwischen den Apfelreihen weiter zum Bach',
    ground: 'orchard',
    pathRadius: 25,
    profile: [[0, 700], [.18, 712], [.34, 480], [.66, 480], [.82, 712], [1, 704]]
  },
  gravel_bed: {
    zone: 'journey_gravel_bed',
    title: 'Die Gries',
    subtitle: 'Ein trockenes Bachbett',
    landscapeBit: 65536,
    story: 'Im Frühling rauscht hier der Wildbach. Jetzt im Herbst ist nur Kies übrig: rund geschliffene Steine und weißes Treibholz. Weiden und Erlen stehen am Ufer. Über die Steine laufe ich ganz leise.',
    guide: 'Über die Gries zum Teichgarten',
    arrival: { title: 'Der Teichgarten', subtitle: 'Seerosen, Schotter und ein Hofhund' },
    ground: 'riverbed',
    pathRadius: 20,
    profile: [[0, 704], [.28, 620], [.56, 580], [.82, 660], [1, 704]]
  },
  kaltern_lake: {
    zone: 'journey_kaltern_lake',
    title: 'Am Kalterer See',
    subtitle: 'Schilf, Stege und Bootshäuser',
    landscapeBit: 16777216,
    story: 'Unter den Weinbergen liegt ein See. Er ist einer der wärmsten Badeseen in den Alpen. Jetzt im Herbst ist es still. Am Ufer wächst dichtes Schilf, und auf dem Wasser schlafen Schwäne.',
    guide: 'Am Seeufer entlang zum Obstgarten',
    ground: 'grass',
    pathRadius: 22,
    profile: [[0, 543], [.18, 470], [.5, 440], [.82, 466], [1, 543]]
  },
  farm_orchard: {
    zone: 'journey_farm_orchard',
    title: 'Obstgarten am Hof',
    subtitle: 'Alte Bäume und ein Bienenstand',
    landscapeBit: 1048576,
    story: 'Hinter dem Bauernhof stehen alte, hohe Obstbäume: Äpfel, Birnen, Quitten und Zwetschgen. Das Gras darunter wird nur zweimal im Jahr gemäht. Überall liegt Fallobst, und es duftet süß.',
    guide: 'Durch den Obstgarten zum Dorfrand',
    ground: 'hay',
    garden: true,
    pathRadius: 22,
    profile: [[0, 543], [.3, 622], [.62, 500], [1, 543]]
  },
  village_edge: {
    zone: 'journey_village_edge',
    title: 'Dorfrand',
    subtitle: 'Wo die Gärten enden',
    landscapeBit: 2048,
    story: 'Trockenmauern säumen den Weg. Hinter dem Heustadel stehen ein Backofen und eine weiße Kapelle, unten am Weg ein Bildstock mit einer Kerze. Von weiter vorn höre ich Motoren. Bald kommt die Straße.',
    guide: 'Am Dorfrand entlang zur Straße',
    arrival: { title: 'Die Dorfstraße', subtitle: 'Scheinwerfer in der Nacht' },
    ground: 'grass',
    pathRadius: 24,
    profile: [[0, 543], [.22, 650], [.48, 530], [.74, 610], [1, 560]]
  },
  larch_hollow: {
    zone: 'journey_larch_hollow',
    title: 'Lärchenhohlweg',
    subtitle: 'Unter den goldenen Lärchen',
    landscapeBit: 4096,
    story: 'Der alte Weg liegt tief zwischen zwei Böschungen. Die Lärche ist der einzige Nadelbaum hier, der im Herbst seine Nadeln abwirft. Sie leuchten golden und machen den Boden weich und still.',
    guide: 'Durch den Hohlweg hinauf zur Alm',
    ground: 'forest',
    pathRadius: 17,
    profile: [[0, 524], [.3, 470], [.62, 640], [1, 529]]
  },
  alm_meadow: {
    zone: 'journey_alm_meadow',
    title: 'Almwiese',
    subtitle: 'Zirben, Lärchen und der erste Reif',
    landscapeBit: 33554432,
    story: 'Der Weg führt hinauf auf eine Alm. Hier oben wachsen nur noch Zirben und Lärchen, und die Luft riecht nach Schnee. Die Kühe sind schon ins Tal gezogen. Die Hütten bleiben bis zum Frühling allein.',
    guide: 'Über die Alm hinunter zum Windwurf',
    ground: 'pasture',
    pathRadius: 18,
    profile: [[0, 529], [.2, 604], [.5, 624], [.8, 596], [1, 529]]
  },
  windthrow: {
    zone: 'journey_windthrow',
    title: 'Windwurf',
    subtitle: 'Nach dem großen Sturm',
    landscapeBit: 131072,
    story: 'Vor ein paar Jahren hat ein Sturm hier den ganzen Wald umgeworfen. Überall liegen Stämme. Dazwischen wachsen junge Fichten, Birken und Fingerhut. Für Käfer und für mich ist das ein gutes Versteck.',
    guide: 'Über die Stämme hinunter zur Kuhweide',
    ground: 'clearing',
    pathRadius: 16,
    profile: [[0, 529], [.3, 630], [.62, 480], [1, 524]]
  },
  cow_pasture: {
    zone: 'journey_cow_pasture',
    title: 'Kuhweide',
    subtitle: 'Kühe unter den Sternen',
    landscapeBit: 262144,
    story: 'Auf der Weide liegen Kühe im Gras und schlafen. Manchmal bimmelt eine Glocke. In den Kuhfladen wohnen Mistkäfer. Die Kühe sind riesig, aber sie tun mir nichts, wenn ich leise bin.',
    guide: 'Leise über die Kuhweide zur Weinleite',
    ground: 'pasture',
    pathRadius: 18,
    profile: [[0, 524], [.24, 600], [.5, 470], [.78, 590], [1, 524]]
  },
  vineyard_terrace: {
    zone: 'journey_vineyard_terrace',
    title: 'Weinleite',
    subtitle: 'Terrassen und eine warme Stube',
    landscapeBit: 2097152,
    story: 'Der Hang ist in schmale Terrassen geteilt. Auf jeder steht eine Pergl voller Reben. Die Trauben sind gelesen, nur ein paar hängen noch. Im Herbst sitzen die Menschen in der Stube und gehen Törggelen: neuer Wein und geröstete Kastanien.',
    guide: 'Über die Terrassen hinauf zum Tappeinerweg',
    ground: 'vineyard',
    garden: true,
    pathRadius: 19,
    profile: [[0, 524], [.22, 640], [.48, 560], [.74, 420], [1, 524]]
  },
  tappeiner_path: {
    zone: 'journey_tappeiner_path',
    title: 'Tappeinerweg',
    subtitle: 'Palmen hoch über Meran',
    landscapeBit: 8388608,
    story: 'Hoch über Meran führt ein breiter Spazierweg am Hang entlang. Ein Arzt namens Franz Tappeiner hat ihn anlegen lassen. Hier ist es so warm, dass Palmen, Zypressen, Ölbäume und Agaven wachsen. Unten im Tal leuchten die Lichter der Stadt.',
    guide: 'Den Tappeinerweg entlang weiter ins Eisacktal',
    ground: 'vineyard',
    pathRadius: 26,
    profile: [[0, 524], [.14, 470], [.36, 448], [.6, 456], [.84, 466], [1, 524]]
  },
  saeben_path: {
    zone: 'journey_saeben_path',
    title: 'Am Kreuzweg',
    subtitle: 'Reben und Kastanien über Klausen',
    landscapeBit: 67108864,
    story: 'Über dem Städtchen Klausen führt ein alter Kreuzweg zwischen Reben und Kastanien den Hang hinauf. An jeder Station brennt eine Kerze. Unten im Tal rauscht der Eisack.',
    guide: 'Den Kreuzweg entlang zum Keschtnweg',
    ground: 'vineyard',
    pathRadius: 19,
    profile: [[0, 524], [.2, 600], [.5, 640], [.8, 590], [1, 524]]
  },
  chestnut_path: {
    zone: 'journey_chestnut_path',
    title: 'Keschtnweg',
    subtitle: 'Der letzte Aufstieg',
    landscapeBit: 8192,
    story: 'Ein alter Weg führt zwischen Trockenmauern und Kastanien bergauf. Überall liegen stachelige Hüllen. Die Nächte sind schon kalt. Bald bin ich am Ziel.',
    guide: 'Den Keschtnweg hinauf zur wilden Gartenecke',
    arrival: { title: 'Die wilde Gartenecke', subtitle: 'Hier will ich überwintern' },
    ground: 'chestnut',
    pathRadius: 20,
    profile: [[0, 524], [.2, 420], [.45, 580], [.7, 410], [.9, 500], [1, 524]]
  }
};

export const STRETCH_ZONES = Object.values(STRETCH_INFO).map(info => info.zone);

// --- Path ---------------------------------------------------------------------------------

function profileY(info: StretchInfo, t: number): number {
  return interpolate(info.profile, t);
}

/** Eased between the knots [t, value] of a profile. */
function interpolate(p: readonly (readonly [number, number])[], t: number): number {
  for (let i = 1; i < p.length; i++) {
    const [t0, y0] = p[i - 1]!, [t1, y1] = p[i]!;
    if (t <= t1) {
      const u = (t - t0) / Math.max(1e-6, t1 - t0);
      return y0 + (y1 - y0) * (1 - Math.cos(Math.PI * u)) / 2;
    }
  }
  return p[p.length - 1]![1];
}

/** Knots [x, y, worn half-width] that join the trail at both seams. */
export function stretchPathKnots(s: PlacedStretch): [number, number, number][] {
  const info = STRETCH_INFO[s.id];
  const knots: [number, number, number][] = [];
  const count = Math.max(4, Math.round(s.gap / 104));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = s.left + 36 + (s.gap - 72) * t;
    const wobble = i % 2 ? 9 : -7;
    const r = info.pathRadius + ((i * 7) % 5) - 2;
    knots.push([Math.round(x), Math.round(profileY(info, t) + (i && i < count ? wobble : 0)), r]);
  }
  return knots;
}

export function stretchPathY(s: PlacedStretch, x: number): number {
  const info = STRETCH_INFO[s.id];
  return profileY(info, Math.max(0, Math.min(1, (x - s.left - 36) / (s.gap - 72))));
}

// --- Content ------------------------------------------------------------------------------

export interface StretchContent {
  stretch: PlacedStretch;
  props: WorldPropDef[];
  foodSpawns: FoodSpawnDef[];
  hiddenFoodSources: HiddenFoodSourceDef[];
  leafZones: WorldRect[];
  lightSources: WorldLightSourceDef[];
  inspectableSpots: InspectableSpotDef[];
  moments: MomentPlan[];
  /** Day shelters out in the open country: the windthrow (night 5) and the Tappeinerweg wall (night 6). */
  shelters: ShelterDef[];
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TOP = 140;
const BOTTOM = 872;
const T = 32;

class Placer {
  readonly props: WorldPropDef[] = [];
  private readonly taken: { x: number; y: number; r: number }[] = [];
  private n = 0;
  constructor(readonly s: PlacedStretch, readonly random: () => number) {}

  pathY(x: number) { return stretchPathY(this.s, x); }

  free(x: number, y: number, r: number, pathClearance: number): boolean {
    if (x < this.s.left + 40 || x > this.s.right - 40 || y < TOP || y > BOTTOM) return false;
    if (Math.abs(y - this.pathY(x)) < pathClearance) return false;
    return this.taken.every(o => (o.x - x) ** 2 + (o.y - y) ** 2 >= (o.r + r) ** 2);
  }

  claim(x: number, y: number, r: number) { this.taken.push({ x, y, r }); }

  id(kind: string) { return `${this.s.id}_${kind}_${this.n++}`; }

  /** Tries random spots in [x0, x1] until one is free. */
  scatter(x0: number, x1: number, r: number, clearance: number, place: (x: number, y: number) => void,
    yRange: readonly [number, number] = [TOP, BOTTOM]): boolean {
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = x0 + (x1 - x0) * this.random();
      const y = yRange[0] + (yRange[1] - yRange[0]) * this.random();
      if (!this.free(x, y, r, clearance)) continue;
      this.claim(x, y, r);
      place(Math.round(x), Math.round(y));
      return true;
    }
    return false;
  }

  tree(species: TreeSpecies | 'chestnut', x: number, y: number, scale = 1, solid = true): void {
    const broad = species === 'apple_grand' || species === 'cherry' || species === 'beech' ||
      species === 'valley_oak' || species === 'chestnut';
    const hw = broad ? 11 : 9;
    this.props.push({
      id: this.id('tree'), kind: 'garden_tree', treeSpecies: species, treeScale: scale,
      flipX: this.random() < .5, variant: species === 'apple' ? 1 : 0, x, y, solid,
      ...(solid ? { collider: { x: x - hw, y: y - 16, width: hw * 2, height: 15 } } : {})
    });
  }

  bush(x: number, y: number): void {
    this.props.push({
      id: this.id('cover'), kind: 'cover_bush', x, y, solid: false, isCover: true,
      variant: this.n % 3, collider: { x: x - 20, y: y - 36, width: 40, height: 36 }
    });
  }

  rock(x: number, y: number): void {
    this.props.push({ id: this.id('rock'), kind: 'moss_rock', x, y, solid: true, variant: this.n % 2,
      collider: { x: x - 12, y: y - 21, width: 24, height: 17 } });
  }

  stump(x: number, y: number): void {
    this.props.push({ id: this.id('stump'), kind: 'tree_stump', x, y, solid: true,
      collider: { x: x - 11, y: y - 20, width: 22, height: 18 } });
  }

  log(x: number, y: number): void {
    this.props.push({ id: this.id('log'), kind: 'fallen_log_h', x, y, solid: true,
      collider: { x: x - 27, y: y - 19, width: 54, height: 17 } });
  }

  decor(kind: 'grass_tuft' | 'wildflower_patch' | 'leaf_pile_decor', x: number, y: number): void {
    this.props.push({ id: this.id(kind), kind, x, y, solid: false, variant: this.n % 3 });
  }

  landmark(sprite: string, x: number, y: number, footprint: { w: number; h: number } | null, r: number): void {
    this.claim(x, y, r);
    // Keep a clearing south of it: canopies of trees rooted there would grow up over the landmark.
    for (const dy of [56, 112, 168]) this.claim(x, y + dy, r + 16);
    this.props.push({
      id: this.id('landmark'), kind: 'landmark', sprite, x, y, solid: Boolean(footprint),
      ...(footprint ? { collider: { x: x - footprint.w / 2, y: y - footprint.h, width: footprint.w, height: footprint.h } } : {})
    });
  }

  /** A small non-solid scenery sprite (reeds, foxglove, cow pat); reeds and shrubs can hide the hedgehog. */
  plant(sprite: string, x: number, y: number, r: number, cover = false): void {
    this.claim(x, y, r);
    this.props.push({
      id: this.id('plant'), kind: 'landmark', sprite, x, y, solid: false, flipX: this.random() < .5,
      ...(cover ? { isCover: true, collider: { x: x - 16, y: y - 26, width: 32, height: 26 } } : {})
    });
  }

  /** An unseen wall: the edge of deep water. A run without a sprite casts no shadow and draws nothing. */
  barrier(x0: number, x1: number, y0: number, y1: number): void {
    this.props.push({
      id: this.id('shore'), kind: 'landmark', sprite: '', x: (x0 + x1) / 2, y: y1, runWidth: x1 - x0, runHeight: 1,
      solid: true, collider: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
    });
  }

  /** A horizontal run of a front-facing scenery sprite (dry stone wall, fence). */
  run(sprite: string, x0: number, x1: number, y: number, height: number, solid: boolean, cover = false): void {
    for (let x = x0; x < x1; x += 24) this.claim(x + 12, y - 6, 16);
    this.props.push({
      id: this.id('run'), kind: 'landmark', sprite, x: (x0 + x1) / 2, y, runWidth: x1 - x0, runHeight: height,
      solid, ...(solid || cover ? { collider: { x: x0, y: y - (cover ? 22 : 12), width: x1 - x0, height: cover ? 22 : 12 } } : {}),
      ...(cover ? { isCover: true } : {})
    });
  }

  /** Runs along y wherever there is room, broken where the path or a landmark is in the way.
   *  x1 - x0 must be a multiple of 12. */
  runWhereFree(sprite: string, x0: number, x1: number, y: number, height: number, solid: boolean,
    clearance: number, cover = false, minWidth = 72): void {
    let start: number | null = null;
    for (let x = x0; x <= x1; x += 12) {
      const ok = x < x1 && this.free(x, y - 6, 14, clearance);
      if (ok && start === null) start = x;
      if (!ok && start !== null) {
        if (x - start >= minWidth) this.run(sprite, start, x - 6, y, height, solid, cover);
        start = null;
      }
    }
  }

  /** A hedge across the whole stretch at tile column tx, with a gate where the path goes through. */
  hedgeColumn(tx: number, gate = 64): void {
    const x = tx * T + 16;
    const pathY = this.pathY(x);
    for (let ty = 2; ty < 30; ty++) {
      if (Math.abs(ty * T + 16 - pathY) < gate) continue;
      this.claim(x, ty * T + 16, 22);
      this.props.push({
        id: this.id('hedge'), kind: 'hedge_block', x, y: (ty + 1) * T, tx, ty, solid: true,
        variant: (tx * 7 + ty * 11) % 3,
        collider: { x: tx * T + 2, y: ty * T + 5, width: T - 4, height: T - 7 }
      });
    }
  }

  /**
   * A wild hedge alongside the path, `offset` north (negative) or south of it: overlapping segments
   * of mixed shrubs, broken wherever a landmark or a tree is in the way. The hedgehog can slip in
   * under it and hide.
   */
  wildHedge(x0: number, x1: number, offset: number, variants: readonly WildHedge[], clearance = 84): void {
    for (let x = x0 + 56; x < x1 - 56; x += 98 + this.random() * 20) {
      const y = Math.max(TOP + 40, Math.min(BOTTOM - 4, this.pathY(x) + offset));
      const yy = Math.round(y + (this.random() - .5) * 14);
      if (!this.free(x, yy - 12, 44, clearance)) continue;
      this.claim(x, yy - 12, 50);
      const hx = Math.round(x);
      this.props.push({
        id: this.id('wildhedge'), kind: 'landmark', sprite: variants[Math.floor(this.random() * variants.length)]!,
        x: hx, y: yy, solid: false, flipX: this.random() < .5, isCover: true,
        collider: { x: hx - 56, y: yy - 30, width: 112, height: 30 }
      });
    }
  }
}

type WildHedge = 'wild-hedge-a' | 'wild-hedge-b' | 'wild-hedge-c' | 'wild-hedge-d';
/** Hawthorn and dog rose; hazel, blackthorn and spindle; elder, hawthorn and hazel; low blackthorn and rose. */
const HEDGE_ALL: readonly WildHedge[] = ['wild-hedge-a', 'wild-hedge-b', 'wild-hedge-c', 'wild-hedge-d'];

/** A few wild shrubs standing on their own, deep enough to hide in. */
function shrubs(p: Placer, every: number, sprites: readonly string[]) {
  sprinkle(p, every, (x, y) => p.plant(sprites[Math.floor(p.random() * sprites.length)]!, x, y, 30, true), 70, 30);
}

function at(s: PlacedStretch, t: number) {
  return Math.round(s.left + 36 + (s.gap - 72) * t);
}

/**
 * A rock face: a run of the cliff sprite, the face itself kept clear of anything else, a shrub at
 * each foot corner and, on its brow, a plant that likes dry rock.
 */
function rockFace(p: Placer, x0: number, x1: number, y: number, height: number,
  foot: readonly string[], brow: readonly string[] = []) {
  p.run('cliff-face', x0, x1, y, height, true);
  for (let x = x0; x < x1; x += 20) for (let dy = 18; dy < height; dy += 20) p.claim(x + 10, y - dy, 14);
  for (const [x, dir] of [[x0, 1], [x1, -1]] as const) {
    p.plant(foot[Math.floor(p.random() * foot.length)]!, x + dir * 8, y + 6, 18, true);
    if (brow.length && y - height - 2 > TOP) p.plant(brow[Math.floor(p.random() * brow.length)]!, x + dir * 18, y - height - 2, 18);
  }
}

// --- The Kalterer See ---------------------------------------------------------------------

export interface LakeShore {
  x0: number;
  x1: number;
  /** The waterline: below it lies the lake, out to the south edge of the world. */
  y(x: number): number;
  /** The jetty: planks from the shore out over the water. */
  jetty: { x: number; y0: number; y1: number; half: number };
}

export const KALTERN_LAKE: LakeShore = (() => {
  const s = PLACED_STRETCHES.find(st => st.id === 'kaltern_lake')!;
  const span = s.gap - 72;
  // A bay: the shore runs below the path and turns away south at both ends of the stretch.
  const y = (x: number) => {
    const t = (x - s.left - 36) / span;
    const a = Math.max(0, (.14 - t) / .14), b = Math.max(0, (t - .86) / .14);
    return Math.round(stretchPathY(s, Math.max(s.left, Math.min(s.right, x))) + 100 + 10 * Math.sin(x / 97) +
      6 * Math.sin(x / 41) + 700 * (a * a + b * b));
  };
  const jx = at(s, .32);
  return { x0: s.left, x1: s.right, y, jetty: { x: jx, y0: y(jx) - 6, y1: y(jx) + 124, half: 13 } };
})();

// --- The Waal along the Waalweg -----------------------------------------------------------

/**
 * How far below the path the Waal runs, [t, px]. It keeps to the contour like the path, swings
 * out where the Kandel carries it over a gully and again round the Waalschelle.
 */
const WAAL_OFFSET: readonly (readonly [number, number])[] = [
  [0, 74], [.14, 74], [.2, 142], [.28, 142], [.34, 80], [.5, 80], [.55, 112], [.63, 112], [.68, 76], [1, 76]
];
const WAAL_AT = { flume: .24, wheel: .59, end: .92 } as const;

export interface WaalChannel {
  /** The Waal itself runs from the west edge of the stretch to x1, where it bends down into the ditch. */
  x0: number;
  x1: number;
  /** The Kandel: the water runs in the air over the gully between flume[0] and flume[1]. */
  flumeX: number;
  flume: readonly [number, number];
  halfWidth: number;
  y(x: number): number;
  /** The gully under the Kandel, from just below the Waal down the slope: centre and half width at y. */
  gullyTop: number;
  gully(y: number): { x: number; half: number };
  /** The ditch the Waal turns into at its end, towards the apple rows; the sluice gate stands in it. */
  ditch: readonly (readonly [number, number])[];
  sluice: { x: number; y: number };
}

export const WAAL_PATH: WaalChannel = (() => {
  const s = PLACED_STRETCHES.find(st => st.id === 'waal_path')!;
  const flumeX = at(s, WAAL_AT.flume);
  const raw = (x: number) => {
    const t = Math.max(0, Math.min(1, (x - s.left - 36) / (s.gap - 72)));
    return stretchPathY(s, x) + interpolate(WAAL_OFFSET, t) + 3 * Math.sin(x / 53);
  };
  // Dead level where it enters and leaves the trough, so the water meets the trough at both ends.
  const level = raw(flumeX);
  const y = (x: number) => {
    const d = Math.abs(x - flumeX);
    if (d >= 146) return Math.round(raw(x));
    const u = Math.max(0, (d - 96) / 50);
    return Math.round(level + (raw(x) - level) * u * u * (3 - 2 * u));
  };
  const x1 = at(s, WAAL_AT.end);
  const y1 = y(x1);
  const ditch: [number, number][] = [];
  const bend = 64;
  for (let a = 0; a < 90; a += 2) {
    const r = a * Math.PI / 180;
    ditch.push([Math.round(x1 + bend * Math.sin(r)), Math.round(y1 + bend * (1 - Math.cos(r)))]);
  }
  for (let dy = 0; y1 + bend + dy < 980; dy += 2) {
    ditch.push([Math.round(x1 + bend + dy * .12 + 6 * Math.sin(dy / 26)), Math.round(y1 + bend + dy)]);
  }
  const gate = ditch.find(([, gy]) => gy >= y1 + bend + 30)!;
  const gullyTop = Math.round(level + 14);
  return {
    x0: s.left + 20, x1, flumeX, flume: [flumeX - 80, flumeX + 80], halfWidth: 13, y, gullyTop,
    gully: (gy: number) => ({
      x: Math.round(flumeX + 7 * Math.sin((gy - gullyTop) / 38)),
      half: Math.round(46 - Math.min(12, (gy - gullyTop) * .06))
    }),
    ditch, sluice: { x: gate[0], y: gate[1] }
  };
})();

// --- The Lindenwiese ----------------------------------------------------------------------

export interface Brook {
  /** Where it rises in the north and where it runs into the river. */
  y0: number;
  y1: number;
  halfWidth: number;
  /** Its course: x at each y from y0 to y1 (a brook always runs downhill, south). */
  x(y: number): number;
  /** Where the path crosses it: on planks, on stepping stones, or through the water. */
  crossing: { x: number; y: number; kind: 'bridge' | 'stones' | 'ford' };
}

export interface LindenMeadowLand {
  x0: number;
  x1: number;
  /** The knoll the linden stands on: centre and radii of its outline on the ground. */
  hill: { x: number; y: number; rx: number; ry: number };
  /** The foot of the linden's trunk, where its sprite stands. */
  linden: { x: number; y: number };
  /** The little river along the foot of the meadow; it bends away south under the hedge at both ends. */
  river: { halfWidth: number; y(x: number): number };
  /** West brook, the spring brook from the foot of the knoll, east brook. */
  brooks: readonly Brook[];
}

export const LINDEN_MEADOW: LindenMeadowLand = (() => {
  const s = PLACED_STRETCHES.find(st => st.id === 'linden_meadow')!;
  const span = s.gap - 72;
  const riverY = (x: number) => {
    const t = (x - s.left - 36) / span;
    const a = Math.max(0, (.1 - t) / .1), b = Math.max(0, (t - .9) / .1);
    const dx = x - s.left;
    return Math.round(796 + 20 * Math.sin(dx / 180) + 8 * Math.sin(dx / 67 + 1) + 420 * (a * a + b * b));
  };
  const brook = (sx: number, sy: number, ex: number, amp: number, waves: number, phase: number,
    halfWidth: number, kind: Brook['crossing']['kind']): Brook => {
    const ey = riverY(ex) - 6;
    const x = (y: number) => {
      const u = Math.max(0, Math.min(1, (y - sy) / (ey - sy)));
      return Math.round(sx + (ex - sx) * u + amp * Math.sin(u * Math.PI * waves + phase) * Math.sin(u * Math.PI));
    };
    let best = { x: sx, y: sy, d: Infinity };
    for (let y = sy; y < ey; y++) {
      const d = Math.abs(y - stretchPathY(s, x(y)));
      if (d < best.d) best = { x: x(y), y, d };
    }
    return { y0: sy, y1: ey, halfWidth, x, crossing: { x: best.x, y: best.y, kind } };
  };
  const hx = at(s, .46);
  return {
    x0: s.left, x1: s.right,
    hill: { x: hx, y: 350, rx: 300, ry: 150 },
    linden: { x: hx, y: 398 },
    river: { halfWidth: 18, y: riverY },
    brooks: [
      brook(at(s, .1), 60, at(s, .2), 34, 3, 0, 10, 'bridge'),
      brook(hx + 290, 384, at(s, .68), 22, 2.4, .6, 8, 'stones'),
      brook(at(s, .83), 60, at(s, .86), 40, 3.4, 1.2, 11, 'ford')
    ]
  };
})();

interface FoodPlan { type: FoodType; frostSafe?: boolean; rainOnly?: boolean; t: number }

function addFood(p: Placer, zone: ZoneId, plans: readonly FoodPlan[], out: FoodSpawnDef[]) {
  plans.forEach((plan, i) => {
    const x = at(p.s, plan.t);
    const side = i % 2 ? 1 : -1;
    const base = p.pathY(x) + side * (54 + p.random() * 60);
    for (let attempt = 0; attempt < 30; attempt++) {
      const fx = x + (p.random() - .5) * 120;
      const fy = Math.max(TOP, Math.min(BOTTOM, base + (p.random() - .5) * 40));
      if (!p.free(fx, fy, 14, 30)) continue;
      p.claim(fx, fy, 14);
      out.push({
        id: `${p.s.id}_food_${i}`, type: plan.type, x: Math.round(fx), y: Math.round(fy), zone,
        ...(plan.frostSafe ? { frostSafe: true } : {}), ...(plan.rainOnly ? { rainOnly: true } : {})
      });
      return;
    }
  });
}

function hidden(p: Placer, t: number, side: number, def: Omit<HiddenFoodSourceDef, 'id' | 'x' | 'y'>): HiddenFoodSourceDef {
  const x = at(p.s, t);
  const y = Math.round(p.pathY(x) + side * 96);
  p.claim(x, y, 24);
  return { id: `${p.s.id}_hideout_${Math.round(t * 100)}`, x, y, ...def };
}

/** Trees along both edges of the stretch, leaving the middle open around the path. */
function edgeTrees(p: Placer, species: readonly (TreeSpecies | 'chestnut')[], every: number, clearance: number,
  scale: readonly [number, number] = [.92, 1.06], solid = true) {
  for (let x = p.s.left + 60; x < p.s.right - 60; x += every * (.75 + p.random() * .5)) {
    for (const band of [[TOP + 40, p.pathY(x) - clearance], [p.pathY(x) + clearance, BOTTOM - 10]] as const) {
      if (band[1] - band[0] < 30) continue;
      p.scatter(x - 30, x + 30, 46, clearance, (tx, ty) => {
        const sp = species[Math.floor(p.random() * species.length)]!;
        p.tree(sp, tx, ty, scale[0] + (scale[1] - scale[0]) * p.random(), solid);
      }, band);
    }
  }
}

function sprinkle(p: Placer, every: number, place: (x: number, y: number) => void, clearance: number, r: number) {
  for (let x = p.s.left + 50; x < p.s.right - 50; x += every * (.6 + p.random() * .8)) {
    p.scatter(x - 40, x + 40, r, clearance, place);
  }
}

function fieldMargin(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  // Feldhecke along the north edge with a gap the fox can use too, a lower one along the south.
  p.wildHedge(s.left + 2 * T, s.left + 27 * T, -130, ['wild-hedge-a', 'wild-hedge-b', 'wild-hedge-c']);
  p.wildHedge(s.left + 34 * T, s.right, -130, ['wild-hedge-a', 'wild-hedge-b', 'wild-hedge-c']);
  // Moment landmarks sit south of the path: the thought card at the top never hides them.
  const heapX = at(s, .36), heapY = Math.round(p.pathY(heapX) + 96);
  p.landmark('stone-heap', heapX, heapY, { w: 56, h: 16 }, 44);
  c.moments.push({ id: 'field_stone_heap', x: heapX, y: heapY - 40, radius: 96, title: 'Lesesteine',
    text: 'Ein Haufen Lesesteine. Bauern haben sie über viele Jahre aus der Wiese gesammelt. In den warmen Spalten wohnen Eidechsen und Blindschleichen. Ich höre es darin rascheln.' });
  const stackX = at(s, .72);
  p.landmark('hay-stack', stackX, Math.round(p.pathY(stackX) + 126), { w: 38, h: 12 }, 40);
  p.landmark('hay-stack', stackX + 140, Math.round(p.pathY(stackX + 140) + 190), { w: 38, h: 12 }, 40);
  p.wildHedge(s.left, at(s, .3), 190, ['wild-hedge-a', 'wild-hedge-d']);
  p.wildHedge(at(s, .55), s.right, 190, ['wild-hedge-a', 'wild-hedge-d']);
  shrubs(p, 700, ['dog-rose', 'spindle-bush', 'hazel-bush']);
  edgeTrees(p, ['pear', 'cherry', 'plum', 'ash', 'bird_cherry', 'valley_oak'], 300, 150);
  sprinkle(p, 230, (x, y) => p.bush(x, y), 44, 34);
  sprinkle(p, 520, (x, y) => (p.random() < .5 ? p.rock(x, y) : p.stump(x, y)), 70, 26);
  sprinkle(p, 120, (x, y) => p.decor(p.random() < .55 ? 'wildflower_patch' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'earthworm', t: .12 }, { type: 'ground_beetle', t: .5 }, { type: 'garden_snail', t: .86 },
    { type: 'earthworm', t: .64, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .3, -1, {
    foodType: 'woodlouse', foodLabel: 'Kellerassel', hideoutType: 'deadwood', hideoutLabel: 'Unter den Lesesteinen',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1,
    bioNote: 'Zwischen Lesesteinen bleibt es feucht und geschützt. Hier verstecken sich Asseln und Käfer.'
  }));
}

function appleRows(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const binsX = at(s, .5), binsY = Math.round(p.pathY(binsX) + 96);
  p.landmark('apple-bins', binsX, binsY, { w: 84, h: 18 }, 62);
  c.moments.push({ id: 'apple_bins', x: binsX, y: binsY - 44, radius: 100, title: 'Großkisten',
    text: 'Holzkisten, hoch gestapelt. Hier sammeln die Menschen im Herbst die Äpfel ein. Es riecht süß und ein bisschen nach Most. Ein paar Äpfel sind liegen geblieben.' });
  // The outer rows are a modern Anlage: slim trees on a trellis, the hail net rolled up on the top wire.
  for (const rowY of [214, 840]) p.runWhereFree('hail-net-row', s.left + 60, s.right - 60, rowY, 80, false, 70, false, 128);
  const netX = at(s, .12);
  c.moments.push({ id: 'apple_hailnets', x: netX, y: Math.round(p.pathY(netX) + 40), radius: 100, title: 'Hagelnetze',
    text: 'Tausend Apfelbäume mit dem Lineal gepflanzt, kein einziger Ast schief. Oben hängen schwarze Hagelnetze zusammengerollt. Monokultur mit Bergpanorama.' });
  // Between them straight rows of young apple trees with a gap wherever the path crosses.
  for (const rowY of [350, 610]) {
    for (let x = s.left + 70; x < s.right - 60; x += 86) {
      const y = rowY + ((x / 86) % 2 ? 3 : -2);
      if (!p.free(x, y, 26, 70)) continue;
      p.claim(x, y, 26);
      p.tree('apple', Math.round(x), y, .66 + p.random() * .1, false);
      if (p.random() < .2) p.decor('leaf_pile_decor', Math.round(x + 22), y + 8);
    }
  }
  sprinkle(p, 300, (x, y) => p.bush(x, y), 40, 34);
  sprinkle(p, 160, (x, y) => p.decor('grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'garden_snail', t: .14 }, { type: 'earthworm', t: .44 }, { type: 'ground_beetle', t: .78 },
    { type: 'earthworm', t: .3, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .62, 1, {
    foodType: 'earthworm', foodLabel: 'Regenwurm', hideoutType: 'moist_soil', hideoutLabel: 'Erde unter Fallobst',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.05,
    bioNote: 'Faulende Äpfel ziehen Würmer und Schnecken an. Darum suchen Igel im Herbst gern unter Obstbäumen.'
  }));
  for (let i = 0; i < 6; i++) {
    const x = at(s, .08 + i * .16);
    c.leafZones.push({ x: x - 60, y: 590, width: 120, height: 40 });
  }
}

function villageEdge(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const barnX = at(s, .28), barnY = Math.round(p.pathY(barnX) - 150);
  p.landmark('hay-barn', barnX, barnY, { w: 124, h: 22 }, 96);
  // The farmyard: firewood stacked for the winter, the farmer's new tractor parked behind the wall.
  const pileX = at(s, .14), pileY = Math.round(p.pathY(pileX) - 100);
  p.landmark('woodpile', pileX, pileY, { w: 96, h: 14 }, 62);
  const tractorX = at(s, .07);
  p.landmark('tractor', tractorX, Math.round(p.pathY(tractorX) + 226), { w: 104, h: 16 }, 66);
  // Up the slope a little chapel; below it the bread oven and the washing behind the wall.
  const chapelX = at(s, .6), chapelY = Math.round(p.pathY(chapelX) - 190);
  p.landmark('village-chapel', chapelX, chapelY, { w: 104, h: 26 }, 92);
  c.lightSources.push({ id: 'light_village_chapel', x: chapelX + 30, y: chapelY - 52, radius: 54, color: 0xd8603a,
    baseAlpha: .2, flickerAmplitude: .05, flickerSpeed: 2.6, kind: 'lantern' });
  const ovenX = at(s, .77);
  p.landmark('bread-oven', ovenX, Math.round(p.pathY(ovenX) - 112), { w: 74, h: 14 }, 52);
  const washX = at(s, .66);
  p.landmark('laundry-line', washX, Math.round(p.pathY(washX) + 150), null, 70);
  {
    // The house garden by the bread oven, behind a Staketenzaun.
    const x0 = at(s, .63), x1 = at(s, .85);
    const north = Math.round(Math.min(...[x0, (x0 + x1) / 2, x1].map(x => p.pathY(x))) - 64);
    p.runWhereFree('picket-fence', x0, x1, north, 26, true, 40);
  }
  // The village today: a new timber house with solar panels, an e-bike charging point by it,
  // the bus stop up by the lane and the recycling bins.
  const houseX = at(s, .3), houseY = Math.round(p.pathY(houseX) + 196);
  if (houseY < BOTTOM) {
    p.landmark('modern-house', houseX, houseY, { w: 150, h: 26 }, 96);
    c.lightSources.push({ id: 'light_village_house', x: houseX - 22, y: houseY - 22, radius: 80, color: 0xffc46a,
      baseAlpha: .34, flickerAmplitude: .02, flickerSpeed: 1, kind: 'lantern' });
  }
  const bikeX = at(s, .2);
  p.landmark('ebike-charger', bikeX, Math.round(p.pathY(bikeX) + 116), { w: 64, h: 10 }, 40);
  const busX = at(s, .5), busY = Math.round(p.pathY(busX) - 62);
  p.landmark('bus-stop', busX, busY, { w: 60, h: 10 }, 50);
  c.lightSources.push({ id: 'light_village_bus_stop', x: busX - 40, y: busY - 44, radius: 44, color: 0xf4f0dc,
    baseAlpha: .26, flickerAmplitude: .01, flickerSpeed: 1, kind: 'lantern' });
  const binsX = at(s, .55);
  p.landmark('recycling-bins', binsX, Math.round(p.pathY(binsX) + 104), { w: 100, h: 10 }, 56);
  const signX = at(s, .52);
  p.landmark('signpost', signX, Math.round(p.pathY(signX) + 46), { w: 8, h: 6 }, 18);
  const milkX = at(s, .92);
  p.landmark('milk-bench', milkX, Math.round(p.pathY(milkX) + 56), { w: 52, h: 12 }, 34);
  const shrineX = at(s, .4), shrineY = Math.round(p.pathY(shrineX) + 70);
  p.landmark('wayside-shrine', shrineX, shrineY, { w: 24, h: 10 }, 30);
  c.lightSources.push({ id: 'light_wayside_shrine', x: shrineX + 5, y: shrineY - 58, radius: 70, color: 0xffc46a,
    baseAlpha: .32, flickerAmplitude: .08, flickerSpeed: 4.2, kind: 'lantern' });
  c.moments.push({ id: 'village_shrine', x: shrineX, y: shrineY - 20, radius: 92, title: 'Der Bildstock',
    text: 'Ein kleiner weißer Turm mit Dach. Darin flackert eine Kerze. Jemand hat Blumen hingestellt. Hier kommen Menschen vorbei, aber jetzt in der Nacht ist alles still.' });
  const troughX = at(s, .82), troughY = Math.round(p.pathY(troughX) + 78);
  p.landmark('water-trough', troughX, troughY, { w: 72, h: 14 }, 50);
  c.moments.push({ id: 'village_trough', x: troughX, y: troughY - 30, radius: 90, title: 'Am Brunnen', rest: { energy: 12, label: 'Frisches Wasser' },
    text: 'Aus dem Holzrohr plätschert Wasser in den Trog. Unten am Rand ist eine Pfütze. Ich trinke, bis mein Bauch ganz kalt ist.' });
  // Dry stone walls along the lane, broken where the path bends.
  for (const [t0, t1, side] of [[.04, .2, 1], [.34, .46, -1], [.58, .7, 1], [.86, .97, -1]] as const) {
    const x0 = at(s, t0), x1 = at(s, t1);
    const y = Math.round(Math.max(...[x0, (x0 + x1) / 2, x1].map(x => side * p.pathY(x))) * side + side * 64);
    if (y > TOP && y < BOTTOM) p.run('stone-wall', x0, x1, y, 20, true);
  }
  const lampX = at(s, .97);
  p.props.push({ id: 'village_edge_streetlamp', kind: 'lantern_post', x: lampX, y: Math.round(p.pathY(lampX) - 58),
    solid: true, collider: { x: lampX - 5, y: Math.round(p.pathY(lampX) - 72), width: 10, height: 10 } });
  c.lightSources.push({ id: 'light_village_streetlamp', x: lampX, y: Math.round(p.pathY(lampX) - 84), radius: 132,
    color: 0xffd79a, baseAlpha: .36, flickerAmplitude: .02, flickerSpeed: 1.2, kind: 'lantern' });
  p.wildHedge(s.left, at(s, .5), -130, ['wild-hedge-a', 'wild-hedge-c']);
  p.wildHedge(at(s, .3), s.right, 200, HEDGE_ALL);
  edgeTrees(p, ['ash', 'valley_oak', 'birch', 'cherry'], 340, 140);
  sprinkle(p, 260, (x, y) => p.bush(x, y), 46, 34);
  sprinkle(p, 140, (x, y) => p.decor(p.random() < .4 ? 'wildflower_patch' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'ground_beetle', t: .16 }, { type: 'woodlouse', t: .62, frostSafe: true }, { type: 'earthworm', t: .9 }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .4, -1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'leaf_litter', hideoutLabel: 'Laub an der Mauer',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.05,
    bioNote: 'Am Fuß einer Trockenmauer sammelt sich Laub. Darunter überwintern Larven, Spinnen und Käfer.'
  }));
}

function larchHollow(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const avsX = at(s, .16);
  p.landmark('avs-marker', avsX, Math.round(p.pathY(avsX) + 34), null, 20);
  const moundX = at(s, .46), moundY = Math.round(p.pathY(moundX) + 92);
  p.landmark('ant-mound', moundX, moundY, { w: 58, h: 16 }, 48);
  c.moments.push({ id: 'larch_ant_mound', x: moundX, y: moundY - 30, radius: 96, title: 'Der Ameisenhügel',
    text: 'Ein Hügel aus Nadeln, so hoch wie zehn Igel übereinander. Darin wohnen Waldameisen. Jetzt im Herbst ist es ruhig. Ich mache trotzdem einen Bogen.' });
  // The larch meadow is grazed in summer: a Kreuzzaun runs along the lane on the uphill side.
  {
    const x0 = at(s, .04), x1 = at(s, .36);
    const north = Math.round(Math.min(...[x0, (x0 + x1) / 2, x1].map(x => p.pathY(x))) - 64);
    if (north > TOP) p.runWhereFree('cross-fence', x0, x1, north, 28, true, 40);
  }
  edgeTrees(p, ['larch', 'larch', 'spruce', 'scots_pine', 'beech', 'birch'], 170, 96, [.96, 1.1]);
  sprinkle(p, 210, (x, y) => p.bush(x, y), 36, 34);
  sprinkle(p, 180, (x, y) => {
    const r = p.random();
    if (r < .34) p.rock(x, y); else if (r < .62) p.stump(x, y); else p.log(x, y);
  }, 64, 34);
  sprinkle(p, 110, (x, y) => p.decor(p.random() < .7 ? 'leaf_pile_decor' : 'grass_tuft', x, y), 28, 16);
  addFood(p, info.zone, [
    { type: 'woodlouse', t: .2, frostSafe: true }, { type: 'ground_beetle', t: .7 }, { type: 'earthworm', t: .88, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .78, -1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'deadwood', hideoutLabel: 'Morscher Lärchenstamm',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1,
    bioNote: 'Lärchenholz verrottet langsam. In alten Stämmen leben Käferlarven oft mehrere Jahre.'
  }));
  c.leafZones.push({ x: s.left, y: 160, width: s.gap, height: 720 });
}

function chestnutPath(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const avsX = at(s, .14);
  p.landmark('avs-marker', avsX, Math.round(p.pathY(avsX) + 34), null, 20);
  const crossX = at(s, .88), crossY = Math.round(p.pathY(crossX) + 96);
  p.landmark('wayside-cross', crossX, crossY, { w: 26, h: 10 }, 34);
  c.moments.push({ id: 'chestnut_cross', x: crossX, y: crossY - 44, radius: 100, title: 'Ein Blick zurück',
    text: 'Ein Wegkreuz mit kleinem Dach. Von hier oben sehe ich zurück ins Tal: die Lichter im Dorf, den dunklen Wald, ganz weit hinten den Weinberg. So weit bin ich gelaufen.' });
  for (const [t0, t1] of [[.03, .22], [.3, .52], [.6, .8]] as const) {
    const x0 = at(s, t0), x1 = at(s, t1);
    const ys = [x0, (x0 + x1) / 2, x1].map(x => p.pathY(x));
    const north = Math.round(Math.min(...ys) - 58), south = Math.round(Math.max(...ys) + 62);
    if (north > TOP) p.run('stone-wall', x0, x1, north, 20, true);
    if (south < BOTTOM) p.run('stone-wall', x0, x1, south, 20, true);
  }
  edgeTrees(p, ['chestnut'], 230, 130, [1, 1]);
  sprinkle(p, 260, (x, y) => p.bush(x, y), 44, 34);
  sprinkle(p, 400, (x, y) => (p.random() < .5 ? p.stump(x, y) : p.log(x, y)), 70, 34);
  sprinkle(p, 100, (x, y) => p.decor('leaf_pile_decor', x, y), 28, 16);
  addFood(p, info.zone, [
    { type: 'woodlouse', t: .18, frostSafe: true }, { type: 'woodlouse', t: .56, frostSafe: true },
    { type: 'ground_beetle', t: .76 }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .4, 1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'leaf_litter', hideoutLabel: 'Kastanienlaub am Weg',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.05,
    bioNote: 'Kastanienlaub zersetzt sich langsam. Unter der dicken Schicht bleibt es auch in Frostnächten mild.'
  }));
  c.leafZones.push({ x: s.left, y: 160, width: s.gap, height: 720 });
}


function wetMeadow(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const poolX = at(s, .52), poolY = Math.round(p.pathY(poolX) + 110);
  p.landmark('moor-pool', poolX, poolY, { w: 84, h: 34 }, 66);
  c.moments.push({ id: 'moor_pool', x: poolX, y: poolY - 58, radius: 96, title: 'Das Moorauge',
    text: 'Ein kleiner Tümpel, ganz dunkel und still. Darin spiegelt sich der Mond. Am Rand ist der Boden so weich, dass ich fast einsinke. Irgendwo quakt ein Frosch.' });
  // Reed beds in loose clusters; the larger tussocks are deep enough to hide in.
  for (let x = s.left + 70; x < s.right - 70; x += 90 + p.random() * 90) {
    const n = 2 + Math.floor(p.random() * 4);
    const side = p.random() < .5 ? -1 : 1;
    const cy = p.pathY(x) + side * (70 + p.random() * 160);
    for (let i = 0; i < n; i++) {
      const rx = x + (p.random() - .5) * 70, ry = cy + (p.random() - .5) * 50;
      if (p.free(rx, ry, 22, 46)) p.plant('cattails', Math.round(rx), Math.round(ry), 22, i === 0);
    }
  }
  p.wildHedge(s.left, s.right, -130, ['wild-hedge-c']);
  shrubs(p, 800, ['elder-bush', 'hazel-bush']);
  edgeTrees(p, ['alder', 'willow', 'birch', 'alder'], 360, 150, [.86, 1]);
  sprinkle(p, 240, (x, y) => p.bush(x, y), 46, 34);
  sprinkle(p, 140, (x, y) => p.decor(p.random() < .3 ? 'wildflower_patch' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'garden_snail', t: .14 }, { type: 'earthworm', t: .38 }, { type: 'garden_snail', t: .72 },
    { type: 'earthworm', t: .88, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .3, -1, {
    foodType: 'earthworm', foodLabel: 'Regenwurm', hideoutType: 'moist_soil', hideoutLabel: 'Weicher Moorboden',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.1,
    bioNote: 'Nasse Wiesen sind selten geworden. Viele wurden trockengelegt. Für Schnecken, Frösche und Igel sind sie ein reicher Tisch.'
  }));
}

function drySlope(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const rockX = at(s, .42), rockY = Math.round(p.pathY(rockX) + 100);
  p.landmark('rock-outcrop', rockX, rockY, { w: 86, h: 24 }, 66);
  c.moments.push({ id: 'dry_rock', x: rockX, y: rockY - 48, radius: 96, title: 'Warmer Fels',
    rest: { energy: 8, label: 'Warmer Stein' },
    text: 'Der Fels ist noch warm von der Sonne, obwohl es längst Nacht ist. Ich drücke meinen Bauch an den Stein. Herrlich! Neben mir schläft eine Eidechse.' });
  const cactusX = at(s, .8), cactusY = Math.round(p.pathY(cactusX) + 84);
  p.landmark('prickly-pear', cactusX, cactusY, { w: 30, h: 12 }, 30);
  c.moments.push({ id: 'dry_cactus', x: cactusX, y: cactusY - 40, radius: 84, title: 'Ein Kaktus?',
    text: 'Ein Kaktus mitten in Südtirol! Auf den trockenen Hängen im Vinschgau wächst der Feigenkaktus wild. Seine Stacheln sind fein wie meine eigenen. Ich halte Abstand.' });
  p.wildHedge(s.left, s.right, -130, ['wild-hedge-d', 'wild-hedge-d', 'wild-hedge-b']);
  shrubs(p, 640, ['dog-rose']);
  sprinkle(p, 170, (x, y) => p.plant('juniper', x, y, 22, true), 48, 26);
  sprinkle(p, 330, (x, y) => p.rock(x, y), 60, 26);
  // An old terrace wall below the path, from when vines grew here.
  const x0 = at(s, .44), x1 = at(s, .62);
  const wallY = Math.round(Math.max(...[x0, (x0 + x1) / 2, x1].map(x => p.pathY(x))) + 70);
  if (wallY < BOTTOM) p.run('stone-wall', x0, x1, wallY, 20, true);
  edgeTrees(p, ['scots_pine', 'valley_oak', 'scots_pine'], 520, 170, [.8, .95]);
  sprinkle(p, 130, (x, y) => p.decor(p.random() < .45 ? 'wildflower_patch' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'ground_beetle', t: .18 }, { type: 'ground_beetle', t: .56 }, { type: 'woodlouse', t: .88, frostSafe: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .62, -1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'leaf_litter', hideoutLabel: 'Nadeln unter dem Wacholder',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1,
    bioNote: 'Trockenrasen sind heiß und karg. Unter Sträuchern bleibt es kühler. Dort leben Larven, Spinnen und Käfer.'
  }));
}

/** Centre of the dry stream bed at height y: it crosses the stretch from north to south. */
function bedX(s: PlacedStretch, y: number) {
  return s.left + s.gap * .5 + 120 * Math.sin(y / 170 + 1) + (y - 512) * .12;
}
const BED_HALF = 104;

function gravelBed(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const pathX = at(s, .5);
  const woodY = Math.round(p.pathY(pathX) + 104);
  const woodX = Math.round(bedX(s, woodY));
  p.landmark('driftwood', woodX, woodY, { w: 80, h: 14 }, 60);
  c.moments.push({ id: 'gravel_driftwood', x: woodX, y: woodY - 50, radius: 96, title: 'Treibholz',
    text: 'Weiße, glatte Äste liegen kreuz und quer. Das Wasser hat sie im Frühling hierher getragen. Darunter ist es noch feucht. Es riecht nach Käfern.' });
  const cairnY = Math.round(p.pathY(pathX) - 120);
  p.landmark('stone-cairn', Math.round(bedX(s, cairnY) + 30), cairnY, { w: 20, h: 10 }, 24);
  // Boulders on the bed, willows and alders along both banks.
  for (let y = TOP + 20; y < BOTTOM; y += 60 + p.random() * 50) {
    const x = bedX(s, y) + (p.random() - .5) * BED_HALF * 1.4;
    if (p.free(x, y, 20, 54)) { p.claim(x, y, 20); p.rock(Math.round(x), Math.round(y)); }
  }
  for (let y = TOP + 40; y < BOTTOM; y += 90 + p.random() * 60) {
    for (const side of [-1, 1]) {
      const x = bedX(s, y) + side * (BED_HALF + 40 + p.random() * 50);
      if (!p.free(x, y, 40, 110)) continue;
      p.claim(x, y, 40);
      const sp = (['willow', 'alder', 'silver_poplar', 'alder'] as const)[Math.floor(p.random() * 4)]!;
      p.tree(sp, Math.round(x), Math.round(y), .85 + p.random() * .15);
    }
  }
  edgeTrees(p, ['alder', 'ash', 'poplar'], 420, 160, [.9, 1]);
  sprinkle(p, 260, (x, y) => p.bush(x, y), 46, 34);
  sprinkle(p, 150, (x, y) => p.decor('grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'woodlouse', t: .16, frostSafe: true }, { type: 'ground_beetle', t: .46 }, { type: 'earthworm', t: .84 }
  ], c.foodSpawns);
  c.hiddenFoodSources.push({ id: `${s.id}_hideout_wood`, x: woodX + 30, y: woodY + 14,
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'deadwood', hideoutLabel: 'Unter dem Treibholz',
    detectionRadius: 150, inspectRadius: 40, scentStrength: 1.05,
    bioNote: 'Ein Wildbach braucht Platz. Auf Kiesbänken mit Treibholz leben Laufkäfer und Spinnen, die nirgends sonst vorkommen.' });
}

function windthrow(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const rootX = at(s, .44), rootY = Math.round(p.pathY(rootX) + 120);
  // The sprite carries its own trunk lying off to the right; the footprint covers plate and trunk.
  p.landmark('root-plate', rootX, rootY, { w: 118, h: 18 }, 76);
  // Night 5 ends in the dry pit under the root plate: a heap of broken branches marks the way in.
  const pitX = rootX - 104, pitY = rootY - 14;
  p.claim(pitX, pitY, 46);
  c.shelters.push({ id: 'shelter_windthrow', x: pitX, y: pitY, spawnX: pitX, spawnY: pitY + 48, interactionRadius: 64,
    zone: info.zone, isPrimaryNight1Goal: false, isTopShelter: true });
  c.moments.push({ id: 'windthrow_roots', x: rootX, y: rootY - 66, radius: 100, title: 'Nach dem Sturm',
    text: 'Ein riesiger Wurzelteller steht senkrecht in der Luft. Die ganze Fichte ist mitsamt der Erde umgekippt. Darunter ist eine Grube, trocken und windstill. Hier ruhe ich kurz.' });
  // Fallen trunks lie every which way; young spruce and birch grow up between them.
  sprinkle(p, 120, (x, y) => {
    const r = p.random();
    if (r < .45) p.log(x, y);
    else if (r < .6) p.props.push({ id: p.id('log'), kind: 'fallen_log_v', x, y, solid: true,
      collider: { x: x - 9, y: y - 44, width: 18, height: 42 } });
    else p.stump(x, y);
  }, 58, 34);
  sprinkle(p, 150, (x, y) => p.tree(p.random() < .7 ? 'spruce' : 'birch', x, y, .5 + p.random() * .2), 70, 30);
  sprinkle(p, 110, (x, y) => p.plant('foxglove', x, y, 12), 36, 12);
  sprinkle(p, 230, (x, y) => p.bush(x, y), 40, 34);
  edgeTrees(p, ['spruce', 'larch'], 520, 190, [.95, 1.05]);
  addFood(p, info.zone, [
    { type: 'woodlouse', t: .2, frostSafe: true }, { type: 'ground_beetle', t: .6 }, { type: 'earthworm', t: .86, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .76, -1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'deadwood', hideoutLabel: 'Unter der Fichtenrinde',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.05,
    bioNote: 'Nach dem Sturm Vaia im Jahr 2018 lagen in Südtirol ganze Hänge voller Fichten am Boden. Unter ihrer Rinde vermehren sich Borkenkäfer.'
  }));
  c.leafZones.push({ x: s.left, y: 160, width: s.gap, height: 720 });
}

function cowPasture(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  // Three cows asleep together; the one nearest the path is the moment.
  const cowX = at(s, .42), cowY = Math.round(p.pathY(cowX) + 118);
  p.landmark('sleeping-cow', cowX, cowY, { w: 96, h: 20 }, 66);
  p.landmark('sleeping-cow', cowX + 160, cowY + 64, { w: 96, h: 20 }, 66);
  p.landmark('sleeping-cow', cowX - 170, cowY + 110, { w: 96, h: 20 }, 66);
  // The Kuhdashians on their feet: standing about and looking good, which is the whole job.
  const herdX = at(s, .56);
  p.landmark('standing-cow', herdX, Math.round(p.pathY(herdX) + 104), { w: 92, h: 16 }, 66);
  p.landmark('standing-cow', herdX + 150, Math.round(p.pathY(herdX + 150) - 92), { w: 92, h: 16 }, 66);
  c.moments.push({ id: 'pasture_cows', x: cowX, y: cowY - 62, radius: 100, title: 'Die Kühe schlafen',
    text: 'Da liegt eine Kuh, groß wie ein Haus. Sie atmet tief und langsam. Wenn sie den Kopf bewegt, klingt ihre Glocke. Ich schleiche ganz leise vorbei.' });
  // Fences on both sides of the lane, open where the path wanders: a diagonal Schrägzaun first,
  // then a Ringzaun, its poles held between post pairs by twisted withies.
  for (const [t0, t1, sprite, height] of [[.04, .26, 'larch-fence', 28], [.6, .96, 'ring-fence', 32]] as const) {
    const x0 = at(s, t0), x1 = at(s, t1);
    const ys = [x0, (x0 + x1) / 2, x1].map(x => p.pathY(x));
    const north = Math.round(Math.min(...ys) - 64), south = Math.round(Math.max(...ys) + 64);
    if (north > TOP) p.run(sprite, x0, x1, north, height, true);
    if (south < BOTTOM) p.run(sprite, x0, x1, south, height, true);
  }
  p.wildHedge(s.left, s.right, -130, HEDGE_ALL);
  p.wildHedge(s.left, s.right, 190, ['wild-hedge-a', 'wild-hedge-c', 'wild-hedge-d']);
  shrubs(p, 760, ['spindle-bush', 'hazel-bush', 'elder-bush', 'dog-rose']);
  sprinkle(p, 150, (x, y) => p.plant('dung', x, y, 12), 40, 12);
  edgeTrees(p, ['larch'], 560, 190, [.95, 1.08]);
  sprinkle(p, 320, (x, y) => p.bush(x, y), 50, 34);
  sprinkle(p, 120, (x, y) => p.decor(p.random() < .35 ? 'wildflower_patch' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'ground_beetle', t: .16 }, { type: 'earthworm', t: .46 }, { type: 'ground_beetle', t: .7 },
    { type: 'earthworm', t: .9, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .58, 1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'moist_soil', hideoutLabel: 'Unter dem Kuhfladen',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.15,
    bioNote: 'Ein einziger Kuhfladen ist ein ganzes Zuhause: Mistkäfer, Fliegenlarven und Würmer leben darin. Igel wissen das.'
  }));
}

/** Gardens are hedged in; the path enters and leaves through a gap in the hedge. */
function gardenGates(p: Placer) {
  p.hedgeColumn(p.s.tx0 + 1);
  p.hedgeColumn(p.s.tx1 - 2);
}

/** Beds of tilled soil: two tiles of soil, one tile of grass between them. */
function vegetableBed(ty: number) {
  return ty >= 6 && ty <= 25 && ty % 3 !== 2;
}
const BED_PATH_CLEARANCE = 58;

function vegetableField(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  gardenGates(p);
  const crowX = at(s, .56), crowY = Math.round(p.pathY(crowX) + 156);
  p.landmark('scarecrow', crowX, crowY, { w: 16, h: 8 }, 30);
  c.moments.push({ id: 'veg_scarecrow', x: crowX, y: crowY - 100, radius: 96, title: 'Die Vogelscheuche',
    text: 'Mitten im Acker steht ein Mann mit Hut und rührt sich nicht. Ich erstarre. Dann rieche ich: Er ist aus Stroh und alten Kleidern! Ein Rabe sitzt trotzdem auf seinem Arm.' });
  const pumpkinX = at(s, .3);
  p.landmark('pumpkin-patch', pumpkinX, Math.round(p.pathY(pumpkinX) - 96), { w: 70, h: 14 }, 60);
  const beansX = at(s, .8);
  p.landmark('pole-beans', beansX, Math.round(p.pathY(beansX) - 92), { w: 40, h: 10 }, 40);
  // Compost and a rain barrel by the gate: the field's own little corner.
  const compostX = at(s, .1), compostY = Math.round(p.pathY(compostX) + 96);
  p.claim(compostX, compostY, 40);
  p.props.push({ id: p.id('compost'), kind: 'compost_heap', x: compostX, y: compostY, solid: true,
    collider: { x: compostX - 24, y: compostY - 18, width: 48, height: 16 } });
  p.landmark('rain-barrel', compostX + 52, compostY - 4, { w: 22, h: 10 }, 20);
  // A lettuce bed someone has strewn with blue slug pellets.
  const pelletX = at(s, .42), pelletY = Math.round(p.pathY(pelletX) + 76);
  p.claim(pelletX, pelletY, 30);
  c.inspectableSpots.push({ id: `${s.id}_slug_pellets`, kind: 'poison_beet', x: pelletX, y: pelletY, radius: 46, zone: info.zone });
  // A woven Speltenzaun along the top and bottom of the field keeps the hens and the deer out.
  p.runWhereFree('spelten-fence', s.left + 80, s.right - 80, 150, 32, true, 0);
  p.runWhereFree('spelten-fence', s.left + 80, s.right - 80, 868, 32, true, 0);
  // Rows of cabbage and leek on every bed, broken where the path crosses.
  for (let ty = 6; ty <= 25; ty += 3) {
    const y = (ty + 2) * T - 6;
    p.runWhereFree(ty % 2 ? 'leek-row' : 'cabbage-row', s.left + 100, s.right - 100, y, ty % 2 ? 52 : 40,
      false, BED_PATH_CLEARANCE + 6, true, 124);
  }
  addFood(p, info.zone, [
    { type: 'garden_snail', t: .14 }, { type: 'earthworm', t: .28 }, { type: 'garden_snail', t: .48 },
    { type: 'ground_beetle', t: .62 }, { type: 'garden_snail', t: .74 }, { type: 'earthworm', t: .88, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .2, -1, {
    foodType: 'earthworm', foodLabel: 'Regenwurm', hideoutType: 'moist_soil', hideoutLabel: 'Lockere Beeterde',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.1,
    bioNote: 'In lockerer, gemulchter Erde leben viele Regenwürmer. Gärten ohne Gift sind für Igel ein reich gedeckter Tisch.'
  }));
}

function farmOrchard(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  gardenGates(p);
  const hivesX = at(s, .5), hivesY = Math.round(p.pathY(hivesX) + 112);
  p.landmark('beehives', hivesX, hivesY, { w: 86, h: 14 }, 66);
  c.moments.push({ id: 'orchard_bees', x: hivesX, y: hivesY - 58, radius: 100, title: 'Der Bienenstand',
    text: 'Bunte Kästen unter einem kleinen Dach. Drinnen summt es leise. Die Bienen sitzen eng aneinander und halten sich warm, den ganzen Winter lang. Bald mache ich es wie sie.' });
  const barrowX = at(s, .24);
  p.landmark('wheelbarrow', barrowX, Math.round(p.pathY(barrowX) - 86), { w: 44, h: 10 }, 36);
  // A Staketenzaun of silvered larch laths round the farm orchard.
  p.runWhereFree('picket-fence', s.left + 80, s.right - 80, 150, 28, true, 0);
  p.runWhereFree('picket-fence', s.left + 80, s.right - 80, 868, 28, true, 0);
  // Old standard trees in a loose grid: the meadow beneath is only mown twice a year.
  const species = ['apple_grand', 'apple_grand', 'pear', 'quince', 'plum', 'cherry'] as const;
  const apples: { x: number; y: number }[] = [];
  for (let x = s.left + 110; x < s.right - 90; x += 150 + p.random() * 40) {
    for (const rowY of [250, 420, 650, 830]) {
      const tx = x + (p.random() - .5) * 50, ty = rowY + (p.random() - .5) * 40;
      if (!p.free(tx, ty, 46, 96)) continue;
      p.claim(tx, ty, 46);
      const sp = species[Math.floor(p.random() * species.length)]!;
      p.tree(sp, Math.round(tx), Math.round(ty), .95 + p.random() * .15);
      if (sp === 'apple_grand') apples.push({ x: Math.round(tx), y: Math.round(ty) });
    }
  }
  // A ladder left against the tree nearest the path, and fallen apples under two others.
  const byPath = apples.sort((a, b) => Math.abs(a.y - p.pathY(a.x)) - Math.abs(b.y - p.pathY(b.x)));
  const ladderTree = byPath[0];
  if (ladderTree) p.landmark('orchard-ladder', ladderTree.x + 30, ladderTree.y + 6, { w: 22, h: 8 }, 20);
  byPath.slice(1, 3).forEach((tree, i) => {
    const y = tree.y + (tree.y < p.pathY(tree.x) ? 40 : -40);
    c.inspectableSpots.push({ id: `${s.id}_fallen_apples_${i}`, kind: 'fallen_apples', x: tree.x + 6, y, radius: 46, zone: info.zone });
    c.leafZones.push({ x: tree.x - 60, y: tree.y - 20, width: 120, height: 40 });
  });
  sprinkle(p, 300, (x, y) => p.bush(x, y), 50, 34);
  sprinkle(p, 110, (x, y) => p.decor(p.random() < .5 ? 'wildflower_patch' : 'leaf_pile_decor', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'garden_snail', t: .14 }, { type: 'earthworm', t: .34 }, { type: 'earthworm', t: .5, rainOnly: true },
    { type: 'ground_beetle', t: .64 }, { type: 'woodlouse', t: .84, frostSafe: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .72, -1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'moist_soil', hideoutLabel: 'Unter faulem Fallobst',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.1,
    bioNote: 'Alte Obstbäume auf hohen Stämmen nennt man Streuobst. In ihren Höhlen, im hohen Gras und im Fallobst leben mehr Tiere als in jeder Plantage.'
  }));
}

function vineyardTerrace(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  gardenGates(p);
  const hutX = at(s, .5), hutY = Math.round(p.pathY(hutX) + 176);
  p.landmark('torggl-hut', hutX, hutY, { w: 136, h: 40 }, 104);
  // Glow from the lit front windows, the side windows and the lantern by the door (sprite geometry).
  for (const [key, dx, dy] of [['w', -26, -30], ['e', 42, -38]] as const) {
    c.lightSources.push({ id: `light_torggl_${key}`, x: hutX + dx, y: hutY + dy, radius: 84, color: 0xffc46a,
      baseAlpha: .4, flickerAmplitude: .06, flickerSpeed: 3.2, kind: 'lantern' });
  }
  c.lightSources.push({ id: 'light_torggl_lantern', x: hutX - 7, y: hutY - 28, radius: 60, color: 0xffd79a,
    baseAlpha: .36, flickerAmplitude: .1, flickerSpeed: 5, kind: 'lantern' });
  c.moments.push({ id: 'vineyard_torggl', x: hutX, y: hutY - 132, radius: 104, title: 'Törggelen',
    text: sceneProse('6.4') });
  const wineryX = at(s, .88), wineryY = Math.round(p.pathY(wineryX) - 96);
  p.landmark('modern-winery', wineryX, wineryY, { w: 172, h: 26 }, 92);
  for (let cx = wineryX - 88; cx <= wineryX + 88; cx += 22) for (let dy = 0; dy <= 120; dy += 24) p.claim(cx, wineryY - dy, 16);
  c.lightSources.push({ id: 'light_winery_glass', x: wineryX - 22, y: wineryY - 14, radius: 110, color: 0xffc46a,
    baseAlpha: .34, flickerAmplitude: .03, flickerSpeed: 1.4, kind: 'lantern' });
  const tastingX = at(s, .9);
  c.moments.push({ id: 'vineyard_winery', x: tastingX, y: Math.round(p.pathY(tastingX) - 8), radius: 100, title: 'Die neue Kellerei',
    text: 'Direkt neben dem urigen Buschenschank steht ein Kubus aus rostrotem Stahl, mit Weinblatt-Ausschnitten und Reben auf dem Dach. Drinnen schwenken Menschen Designer-Gläser. Speck und Hochglanz, Wand an Wand.' });
  const tubX = at(s, .26);
  p.landmark('grape-tub', tubX, Math.round(p.pathY(tubX) + 84), { w: 36, h: 10 }, 30);
  p.landmark('grape-tub-white', tubX + 48, Math.round(p.pathY(tubX) + 88), { w: 36, h: 10 }, 30);
  // Narrow terraces held up by dry stone walls, a Pergl of vines above each: red and white in turn.
  for (const [i, y] of [262, 398, 534, 670, 806].entries()) {
    p.runWhereFree(i % 2 ? 'pergola-weissburgunder' : 'pergola-row', s.left + 90, s.right - 90, y - 34, 79, false, 70, false, 96);
    p.runWhereFree('stone-wall', s.left + 80, s.right - 80, y, 20, true, 50, false, 96);
  }
  edgeTrees(p, ['chestnut', 'cherry', 'valley_oak'], 560, 200, [.9, 1]);
  sprinkle(p, 140, (x, y) => p.decor(p.random() < .4 ? 'wildflower_patch' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'ground_beetle', t: .14 }, { type: 'woodlouse', t: .36, frostSafe: true }, { type: 'garden_snail', t: .62 },
    { type: 'ground_beetle', t: .84 }, { type: 'earthworm', t: .74, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .4, -1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'leaf_litter', hideoutLabel: 'Rebenlaub an der Trockenmauer',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.05,
    bioNote: 'Trockenmauern speichern die Wärme der Sonne. In ihren Ritzen wohnen Eidechsen, Käfer und Schnecken. Auch ein Igel findet dort Futter.'
  }));
}

function waalPath(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id], waal = WAAL_PATH;
  const avsX = at(s, .12);
  p.landmark('avs-marker', avsX, Math.round(p.pathY(avsX) - 34), null, 20);
  // The Kandel over the gully: the water in its trough is level with the Waal at both ends.
  const flumeX = waal.flumeX;
  p.landmark('waal-flume', flumeX, waal.y(flumeX) + 47, { w: 104, h: 8 }, 80);
  c.moments.push({ id: 'waal_flume', x: flumeX, y: Math.round(p.pathY(flumeX) + 60), radius: 100, title: 'Der Kandel',
    rest: { energy: 10, label: 'Frisches Waalwasser' },
    text: 'Oben am Hang staubtrocken wie im Vinschgau, zehn Zentimeter weiter plätschert der Waal durch eine Holzrinne, den Kandel. Ich lecke die Tropfen von den Steinen. Kalt und frisch.' });
  // The Waalschelle stands in the Waal, its bell post on the far bank.
  const wheelX = at(s, WAAL_AT.wheel);
  p.landmark('waalschelle', wheelX, waal.y(wheelX) + 9, null, 44);
  c.moments.push({ id: 'waal_bell', x: wheelX, y: Math.round(p.pathY(wheelX) + 50), radius: 96, title: 'Die Waalschelle',
    text: sceneProse('3.2') });
  // The sluice gate stands across the ditch the Waal turns into.
  p.landmark('waal-sluice', waal.sluice.x, waal.sluice.y + 6, null, 26);
  // The Waaler's hut right by the path, looking down over the Waal he tends.
  const hutX = at(s, .42);
  p.landmark('waaler-hut', hutX, Math.round(p.pathY(hutX) - 66), { w: 92, h: 22 }, 74);
  // Nothing grows in the water, in the gully under the Kandel or in the ditch.
  for (let x = waal.x0; x < waal.x1; x += 16) p.claim(x, waal.y(x), 30);
  for (let y = waal.gullyTop; y < BOTTOM + 20; y += 20) {
    const g = waal.gully(y);
    p.claim(g.x, y, g.half + 12);
  }
  waal.ditch.forEach(([x, y], i) => { if (i % 4 === 0) p.claim(x, y, 44); });
  // Dry slope above: a broken hedge of blackthorn and rose, juniper, warm rocks and pines.
  p.wildHedge(s.left, at(s, .3), -130, ['wild-hedge-d', 'wild-hedge-b']);
  p.wildHedge(at(s, .56), s.right, -130, ['wild-hedge-d', 'wild-hedge-d', 'wild-hedge-b']);
  sprinkle(p, 260, (x, y) => { if (y < p.pathY(x)) p.plant('juniper', x, y, 22, true); }, 48, 26);
  sprinkle(p, 420, (x, y) => { if (y < p.pathY(x)) p.rock(x, y); }, 60, 26);
  // Watered side below: elder and hazel where the Waal seeps, larches and chestnuts along it.
  p.wildHedge(s.left, s.right, 190, ['wild-hedge-c', 'wild-hedge-c', 'wild-hedge-a'], 120);
  shrubs(p, 900, ['elder-bush', 'hazel-bush']);
  edgeTrees(p, ['larch', 'chestnut', 'larch', 'scots_pine', 'valley_oak'], 380, 150, [.84, 1]);
  sprinkle(p, 120, (x, y) => p.decor(y > p.pathY(x) ? (p.random() < .6 ? 'grass_tuft' : 'wildflower_patch')
    : p.random() < .35 ? 'wildflower_patch' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'ground_beetle', t: .1 }, { type: 'earthworm', t: .34 }, { type: 'ground_beetle', t: .5 },
    { type: 'garden_snail', t: .7 }, { type: 'woodlouse', t: .84, frostSafe: true }, { type: 'earthworm', t: .44, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .76, 1, {
    foodType: 'earthworm', foodLabel: 'Regenwurm', hideoutType: 'moist_soil', hideoutLabel: 'Feuchter Waalrand',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.1,
    bioNote: 'Ein Waal verliert unterwegs immer etwas Wasser. Darum bleibt die Erde an seinem Rand feucht, auch wenn der Hang ringsum verdorrt. Dort kommen Regenwürmer nach oben.'
  }));
}

function tappeinerPath(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  // The promenade is cut into the Küchelberg: rock faces rise above it, broken where gullies
  // come down, and it drops away below the parapet. Each face is a run of the cliff sprite.
  const span = (x0: number, x1: number) => Array.from({ length: 7 }, (_, i) => p.pathY(x0 + (x1 - x0) * i / 6));
  const above: [number, number, number][] = [[.02, .17, 96], [.21, .39, 70], [.53, .68, 96], [.79, .98, 96]];
  const faces = above.map(([t0, t1, h]) => {
    const x0 = at(s, t0), x1 = at(s, t1);
    return { x0, x1, h, y: Math.round(Math.min(...span(x0, x1)) - 62) };
  });
  // Soften the cut ends of each face: a shrub at each foot corner, an agave or a cactus on the
  // brow (none under the parapet, where the brow is the wall).
  const cliff = (x0: number, x1: number, y: number, height: number, brow = true) =>
    rockFace(p, x0, x1, y, height, ['juniper', 'juniper', 'juniper', 'pomegranate', 'pomegranate'],
      brow ? ['agave', 'agave', 'agave', 'prickly-pear', 'prickly-pear'] : []);
  // The Pulverturm stands on the rock above the path, its foot behind the lower face.
  const towerX = at(s, .3), towerY = faces[1]!.y - 60;
  p.landmark('powder-tower', towerX, towerY, { w: 80, h: 26 }, 92);
  c.moments.push({ id: 'tappeiner_tower', x: towerX, y: Math.round(p.pathY(towerX) - 10), radius: 100, title: 'Der Pulverturm',
    text: 'Über dem Weg steht ein alter, eckiger Turm. Er ist alles, was von einer Burg übrig ist. Später haben die Menschen darin Schießpulver gelagert. Seine Steine sind noch warm vom Tag.' });
  // A bench facing the view, a lamp beside it.
  const benchX = at(s, .74), benchY = Math.round(p.pathY(benchX) - 44);
  p.landmark('promenade-bench', benchX, benchY, null, 40);
  // Night 6 ends in the old dry-stone wall on the uphill side, near the end of the promenade.
  const wallX = at(s, .9), wallY = Math.round(p.pathY(wallX) - 34);
  p.landmark('stone-heap', wallX, wallY, null, 46);
  c.shelters.push({ id: 'shelter_tappeiner_wall', x: wallX, y: wallY, spawnX: wallX, spawnY: wallY + 44, interactionRadius: 64,
    zone: info.zone, isPrimaryNight1Goal: false, isTopShelter: true });
  c.moments.push({ id: 'tappeiner_bench', x: benchX, y: benchY + 20, radius: 96, title: 'Über Meran',
    rest: { energy: 8, label: 'Rast unter der Bank' },
    text: sceneProse('6.5') });
  // Cast-iron lamps along the uphill side.
  for (let i = 0; i < 6; i++) {
    const x = at(s, .06 + i * .175) + (i === 4 ? 56 : 0);
    const y = Math.round(p.pathY(x) - 46);
    if (!p.free(x, y, 10, 30)) continue;
    p.landmark('promenade-lamp', x, y, { w: 8, h: 6 }, 16);
    c.lightSources.push({ id: `light_tappeiner_lamp_${i}`, x, y: y - 62, radius: 110, color: 0xffd79a,
      baseAlpha: .34, flickerAmplitude: .02, flickerSpeed: 1.1, kind: 'lantern' });
  }
  for (const f of faces) cliff(f.x0, f.x1, f.y, f.h);
  // The parapet on the edge of the drop, the cliff falling away beneath it; open every so often
  // where a grassy gully leads down to the vines.
  const seg = 260;
  for (let x = s.left + 40; x < s.right - 60; x += seg + 56) {
    const x1 = Math.min(s.right - 40, x + seg);
    const y = Math.round(Math.max(...span(x, x1)) + 60);
    p.run('promenade-wall', x, x1, y, 30, true);
    cliff(x, x1, y + 92, 94, false);
  }
  // The vineyards further down the slope; cypresses, palms and olives below the parapet.
  for (const dy of [340]) {
    const y = Math.round(Math.max(...[.1, .5, .9].map(t => p.pathY(at(s, t)))) + dy);
    if (y < BOTTOM - 10) p.runWhereFree('pergola-row', s.left + 60, s.right - 60, y, 79, false, 110, false, 96);
  }
  const southern = (x: number, y: number) => {
    const k = p.random();
    if (k < .42) p.landmark('cypress', x, y, { w: 10, h: 6 }, 24);
    else if (k < .6) p.landmark('hemp-palm', x, y, { w: 10, h: 6 }, 26);
    else if (k < .78) p.landmark('olive-tree', x, y, { w: 14, h: 8 }, 40);
    else if (k < .88) p.plant('pomegranate', x, y, 26, true);
    else p.plant('prickly-pear', x, y, 22);
  };
  // Uphill: the planted beds of the promenade, a southern garden; agaves right along the edge.
  const band = (every: number, r: number, dy0: number, dy1: number, place: (x: number, y: number) => void) => {
    for (let x = s.left + 60; x < s.right - 60; x += every * (.7 + p.random() * .6)) {
      const py = p.pathY(x);
      p.scatter(x - 40, x + 40, r, 40, place, [Math.max(TOP + 40, py + dy0), Math.min(BOTTOM - 10, py + dy1)]);
    }
  };
  // A pair of cypresses either side of the bench, rows of them along the top of the rock.
  for (const dx of [-52, 52]) p.landmark('cypress', benchX + dx, benchY - 4, { w: 10, h: 6 }, 22);
  const cypress = (x: number, y: number) => p.landmark('cypress', x, y, { w: 10, h: 6 }, 22);
  band(110, 22, -200, -104, cypress);
  band(95, 30, -230, -88, southern);
  band(260, 30, -400, -230, southern);
  band(190, 20, -96, -50, (x, y) => p.plant('agave', x, y, 20));
  // Downhill, cypresses and olives among the vines below the parapet.
  band(200, 30, 150, 270, southern);
  band(150, 22, 160, 300, cypress);
  sprinkle(p, 130, (x, y) => p.decor(p.random() < .5 ? 'wildflower_patch' : 'grass_tuft', x, y), 40, 16);
  addFood(p, info.zone, [
    { type: 'garden_snail', t: .12 }, { type: 'ground_beetle', t: .4 }, { type: 'woodlouse', t: .56, frostSafe: true },
    { type: 'ground_beetle', t: .9 }, { type: 'earthworm', t: .66, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .48, -1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'leaf_litter', hideoutLabel: 'Laub unter dem Ölbaum',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1,
    bioNote: 'Meran liegt geschützt zwischen hohen Bergen. Darum ist es hier so mild, dass sogar Pflanzen aus dem Süden wachsen. Unter ihrem Laub leben Käfer und ihre Larven.'
  }));
}

function kalternLake(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id], lake = KALTERN_LAKE, j = lake.jetty;
  // Keep everything out of the water, and wall the water off along the shore except onto the jetty.
  for (let x = s.left; x < s.right; x += 24) {
    const y = lake.y(x + 12);
    if (y > 950) continue;
    for (let yy = y - 6; yy < Math.min(BOTTOM + 40, y + 140); yy += 22) p.claim(x + 12, yy, 16);
  }
  for (const [a, b] of [[s.left, j.x - j.half - 8], [j.x + j.half + 8, s.right]] as const) {
    for (let x = a; x < b; x += 24) {
      const x1 = Math.min(b, x + 24), y = lake.y((x + x1) / 2);
      if (y < 950) p.barrier(x, x1, y + 10, Math.min(960, y + 48));
    }
  }
  p.barrier(j.x - j.half - 8, j.x - j.half - 2, j.y0 + 12, j.y1 + 6);
  p.barrier(j.x + j.half + 2, j.x + j.half + 8, j.y0 + 12, j.y1 + 6);
  p.barrier(j.x - j.half - 8, j.x + j.half + 8, j.y1, j.y1 + 12);
  c.moments.push({ id: 'lake_jetty', x: j.x, y: Math.round(p.pathY(j.x) + 56), radius: 100, title: 'Der Steg',
    rest: { energy: 6, label: 'Kühles Seewasser' },
    text: sceneProse('4.2') });
  // The boathouse on its piles, a rowing boat tied up beside it, swans asleep further out.
  const bx = at(s, .7);
  p.landmark('boathouse', bx, lake.y(bx) + 40, null, 70);
  p.landmark('rowing-boat', bx + 96, lake.y(bx + 96) + 58, null, 30);
  c.moments.push({ id: 'lake_boathouse', x: bx, y: Math.round(p.pathY(bx) + 56), radius: 100, title: 'Bootshäuser',
    text: 'Am Ufer stehen Bootshäuser auf Pfählen im Wasser. Im Sommer rudern Menschen hinaus auf den See. Jetzt ist alles still. Nur im Schilf raschelt ein Teichhuhn.' });
  for (const [t, dy] of [[.4, 150], [.5, 96], [.86, 120]] as const) {
    const x = at(s, t);
    p.landmark('sleeping-swan', x, lake.y(x) + dy, null, 24);
  }
  // A belt of reeds along the shore, open at the jetty and at the boathouse.
  for (let x = s.left + 30, i = 0; x < s.right - 30; x += 16 + p.random() * 10, i++) {
    if (Math.abs(x - j.x) < 46 || Math.abs(x - bx) < 76) continue;
    const y = lake.y(x);
    if (y > BOTTOM) continue;
    p.plant('cattails', Math.round(x), Math.round(y + 2 + p.random() * 10), 8, i % 3 === 0);
  }
  // Vineyards on the slope above the lake, willows and poplars along it.
  // Vernatsch on the Pergl first, then Gewürztraminer on wires towards Tramin.
  for (const dy of [150, 290]) {
    const y = Math.round(Math.min(...[.1, .5, .9].map(t => p.pathY(at(s, t)))) - dy);
    const x = s.left + 60 + 12 * 98;
    if (y <= TOP + 60) continue;
    p.runWhereFree('pergola-row', s.left + 60, x, y, 79, false, 80, false, 96);
    p.runWhereFree('vine-row-traminer', x + 24, s.right - 60, y, 56, false, 80, false, 96);
  }
  for (let x = s.left + 80; x < s.right - 80; x += 260 * (.7 + p.random() * .6)) {
    const py = p.pathY(x);
    p.scatter(x - 40, x + 40, 46, 60, (tx, ty) => p.tree(p.random() < .6 ? 'willow' : 'poplar', tx, ty, .9 + p.random() * .15),
      [py - 120, py - 64]);
  }
  sprinkle(p, 260, (x, y) => { if (y < p.pathY(x)) p.bush(x, y); }, 46, 34);
  sprinkle(p, 120, (x, y) => p.decor(p.random() < .5 ? 'grass_tuft' : 'wildflower_patch', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'garden_snail', t: .14 }, { type: 'earthworm', t: .5 }, { type: 'ground_beetle', t: .62 },
    { type: 'garden_snail', t: .9 }, { type: 'woodlouse', t: .8, frostSafe: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .56, -1, {
    foodType: 'earthworm', foodLabel: 'Regenwurm', hideoutType: 'moist_soil', hideoutLabel: 'Feuchter Boden am See',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1.1,
    bioNote: 'Am Kalterer See steht das Schilf unter Naturschutz. Im Schilfgürtel brüten Vögel, und am feuchten Ufer leben viele Würmer und Schnecken.'
  }));
}

function almMeadow(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const avsX = at(s, .18);
  p.landmark('avs-marker', avsX, Math.round(p.pathY(avsX) + 34), null, 20);
  // The treeline along the north edge: Zirben and larches standing close, rocks between them.
  for (let x = s.left + 40; x < s.right - 40; x += 70 + p.random() * 50) {
    const y = Math.round(p.pathY(x) - 190 - p.random() * 110);
    if (y < TOP + 30 || !p.free(x, y, 30, 40)) continue;
    if (p.random() < .22) p.rock(x, y);
    else if (p.random() < .55) p.landmark('stone-pine', x, y, { w: 12, h: 8 }, 30);
    else p.tree('larch', x, y, .9 + p.random() * .25);
  }
  const hutX = at(s, .38), hutY = Math.round(p.pathY(hutX) + 132);
  p.landmark('alm-hut', hutX, hutY, { w: 124, h: 24 }, 96);
  c.moments.push({ id: 'alm_hut', x: hutX, y: Math.round(p.pathY(hutX) + 52), radius: 100, title: 'Die Almhütte',
    text: 'Die Hütte ist leer. Im Sommer haben hier Hirten gewohnt und Käse gemacht. Auf dem Dach liegen Steine, damit der Sturm die Schindeln nicht fortträgt. Unter der Bank riecht es noch nach Kühen.' });
  const crossX = at(s, .72), crossY = Math.round(p.pathY(crossX) - 70);
  p.landmark('wayside-cross', crossX, crossY, { w: 12, h: 8 }, 30);
  c.moments.push({ id: 'alm_peaks', x: crossX, y: Math.round(p.pathY(crossX) - 10), radius: 100, title: 'Das Wegkreuz',
    text: 'Am Wegkreuz auf der Alm bleibe ich kurz stehen. Im Gras glitzert schon der erste Reif. Bald liegt hier oben tiefer Schnee, und nur die Zirben schauen noch heraus.' });
  // Zirben and larches dotted over the Alm, a Kreuzzaun along the lane, haystacks.
  const band = (every: number, r: number, dy0: number, dy1: number, place: (x: number, y: number) => void) => {
    for (let x = s.left + 60; x < s.right - 60; x += every * (.7 + p.random() * .6)) {
      const py = p.pathY(x);
      p.scatter(x - 40, x + 40, r, 44, place, [Math.max(TOP + 40, py + dy0), Math.min(BOTTOM - 10, py + dy1)]);
    }
  };
  const conifer = (x: number, y: number) => p.random() < .5
    ? p.landmark('stone-pine', x, y, { w: 12, h: 8 }, 34) : p.tree('larch', x, y, .9 + p.random() * .2);
  band(240, 34, 140, 300, conifer);
  band(420, 34, -130, -60, conifer);
  {
    const x0 = at(s, .5), x1 = at(s, .66);
    const y = Math.round(Math.max(...[x0, (x0 + x1) / 2, x1].map(x => p.pathY(x))) + 64);
    p.runWhereFree('cross-fence', x0, x1, y, 28, true, 40);
  }
  band(600, 30, 90, 200, (x, y) => p.landmark('hay-stack', x, y, { w: 38, h: 12 }, 30));
  sprinkle(p, 300, (x, y) => p.rock(x, y), 60, 26);
  sprinkle(p, 90, (x, y) => p.decor(p.random() < .55 ? 'wildflower_patch' : 'grass_tuft', x, y), 32, 16);
  addFood(p, info.zone, [
    { type: 'ground_beetle', t: .12 }, { type: 'earthworm', t: .3 }, { type: 'ground_beetle', t: .55 },
    { type: 'woodlouse', t: .86, frostSafe: true }, { type: 'earthworm', t: .7, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .46, 1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'deadwood', hideoutLabel: 'Altes Zirbenholz',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1,
    bioNote: 'Zirben wachsen bis hinauf an die Baumgrenze und werden viele hundert Jahre alt. In ihrem toten Holz leben Käferlarven.'
  }));
}

function saebenPath(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id];
  const avsX = at(s, .14);
  p.landmark('avs-marker', avsX, Math.round(p.pathY(avsX) + 34), null, 20);
  const span = (x0: number, x1: number) => Array.from({ length: 7 }, (_, i) => p.pathY(x0 + (x1 - x0) * i / 6));
  // The little chapel at the top of the Kreuzweg, just above the path.
  const chapelX = at(s, .48), chapelY = Math.round(Math.min(...span(chapelX - 60, chapelX + 60)) - 66);
  p.landmark('village-chapel', chapelX, chapelY, { w: 104, h: 26 }, 92);
  c.lightSources.push({ id: 'light_kreuzweg_chapel', x: chapelX, y: chapelY - 40, radius: 60, color: 0xffd27a,
    baseAlpha: .24, flickerAmplitude: .06, flickerSpeed: 3, kind: 'lantern' });
  c.moments.push({ id: 'saeben_monastery', x: chapelX, y: Math.round(p.pathY(chapelX) - 6), radius: 104, title: 'Die Kapelle am Kreuzweg',
    text: 'Oben am Kreuzweg steht eine kleine Kapelle. Drinnen flackert ein Licht. Die Menschen kommen hier hinauf, um zu beten oder einfach ins Tal zu schauen. Für mich ist es ein windstiller Platz.' });
  // Rock faces either side, the stations of the Kreuzweg along the path, each with a candle.
  for (const [t0, t1] of [[.04, .22], [.7, .9]] as const) {
    const x0 = at(s, t0), x1 = at(s, t1);
    rockFace(p, x0, x1, Math.round(Math.min(...span(x0, x1)) - 62), 84, ['juniper', 'dog-rose'], ['juniper']);
  }
  for (const t of [.25, .34, .62, .94]) {
    const x = at(s, t), y = Math.round(p.pathY(x) - 52);
    if (!p.free(x, y, 14, 30)) continue;
    p.landmark('wayside-shrine', x, y, { w: 18, h: 8 }, 22);
    c.lightSources.push({ id: `light_saeben_station_${Math.round(t * 100)}`, x: x + 5, y: y - 58, radius: 46,
      color: 0xffc46a, baseAlpha: .3, flickerAmplitude: .1, flickerSpeed: 4.4, kind: 'lantern' });
  }
  // Vines and dry-stone walls below the path, chestnuts at the edges, Klausen's lights in the valley.
  // Mostly white up here: Kerner on wires, some red at the warm end.
  for (const dy of [140, 280]) {
    const y = Math.round(Math.max(...[.1, .5, .9].map(t => p.pathY(at(s, t)))) + dy);
    if (y < BOTTOM - 10) {
      const x = s.left + 60 + 12 * 60;
      p.runWhereFree('vine-row-kerner', s.left + 60, x, y - 28, 56, false, 80, false, 96);
      p.runWhereFree('vine-row-lagrein', x + 24, s.right - 60, y - 28, 56, false, 80, false, 96);
      p.runWhereFree('stone-wall', s.left + 50, s.right - 50, y, 20, true, 60, false, 96);
    }
  }
  const klausenX = at(s, .84);
  c.moments.push({ id: 'saeben_klausen', x: klausenX, y: Math.round(p.pathY(klausenX) + 40), radius: 100, title: 'Über Klausen',
    text: sceneProse('7.1') });
  edgeTrees(p, ['chestnut', 'chestnut', 'valley_oak', 'cherry'], 300, 150, [.92, 1.04]);
  sprinkle(p, 260, (x, y) => p.bush(x, y), 46, 34);
  sprinkle(p, 130, (x, y) => p.decor(p.random() < .4 ? 'leaf_pile_decor' : 'grass_tuft', x, y), 34, 16);
  addFood(p, info.zone, [
    { type: 'ground_beetle', t: .12 }, { type: 'woodlouse', t: .3, frostSafe: true }, { type: 'garden_snail', t: .66 },
    { type: 'ground_beetle', t: .9 }, { type: 'earthworm', t: .56, rainOnly: true }
  ], c.foodSpawns);
  c.hiddenFoodSources.push(hidden(p, .3, 1, {
    foodType: 'beetle_larva', foodLabel: 'Käferlarve', hideoutType: 'leaf_litter', hideoutLabel: 'Kastanienlaub an der Mauer',
    detectionRadius: 150, inspectRadius: 34, scentStrength: 1,
    bioNote: 'Im Eisacktal wachsen Reben und Kastanien an steilen Hängen. Trockenmauern halten die Erde. Unter dem Laub davor leben Käfer und ihre Larven.'
  }));
}

function lindenMeadow(p: Placer, c: StretchContent) {
  const s = p.s, info = STRETCH_INFO[s.id], m = LINDEN_MEADOW, L = m.linden;
  const pick = <V,>(list: readonly V[]) => list[Math.floor(p.random() * list.length)]!;
  // Nothing grows in the water. The river is deep: a wall along its middle keeps the hedgehog on
  // the near bank. The brooks are shallow enough to wade.
  for (let x = s.left; x < s.right; x += 20) {
    const y = m.river.y(x + 10);
    if (y > 1000) continue;
    for (let yy = y - 34; yy < Math.min(1000, y + 64); yy += 20) p.claim(x + 10, yy, 16);
  }
  for (let x = s.left; x < s.right; x += 24) {
    const ya = m.river.y(x), yb = m.river.y(x + 24);
    if (Math.min(ya, yb) < 980) p.barrier(x, x + 24, Math.min(ya, yb) - 12, Math.min(1000, Math.max(ya, yb) + 40));
  }
  for (const b of m.brooks) for (let y = b.y0; y < b.y1; y += 10) p.claim(b.x(y), y, b.halfWidth + 14);

  // The knoll stays open, grass and flowers only, so the linden stands alone against the sky.
  p.claim(m.hill.x, m.hill.y - 20, 160);
  p.landmark('giant-linden', L.x, L.y, { w: 92, h: 26 }, 120);
  c.moments.push({ id: 'linden_tree', x: L.x, y: L.y + 44, radius: 110, title: 'Die alte Linde',
    rest: { energy: 10, label: 'Rast zwischen den Wurzeln' },
    text: sceneProse('2.2') });
  c.hiddenFoodSources.push({
    id: `${s.id}_hideout_hollow`, x: L.x - 74, y: L.y + 14, foodType: 'beetle_larva', foodLabel: 'Käferlarve',
    hideoutType: 'deadwood', hideoutLabel: 'Morsches Holz an der Linde', detectionRadius: 150, inspectRadius: 34,
    scentStrength: 1.1,
    bioNote: 'Alte Linden werden innen oft hohl und leben trotzdem weiter. Im weichen, morschen Holz, dem Mulm, wachsen Käferlarven heran. In solchen Höhlen wohnen auch Fledermäuse und Käuze.'
  });
  p.claim(L.x - 74, L.y + 14, 20);

  // The spring at the foot of the knoll; stepping stones where the path crosses its brook.
  const spring = m.brooks[1]!;
  c.moments.push({ id: 'linden_spring', x: spring.crossing.x, y: spring.crossing.y, radius: 96, title: 'Die Quelle am Hügel',
    rest: { energy: 8, label: 'Klares Quellwasser' },
    text: 'Am Fuß des Hügels sprudelt eine Quelle aus dem Boden. Ihr Wasser ist klar und kalt. Über die Steine im Bach komme ich trocken hinüber. Unter den Steinen bauen Köcherfliegenlarven kleine Häuser aus Sand.' });

  // Alders, willows and ash along the far bank of the river, their crowns leaning over the water.
  for (let x = s.left + 60; x < s.right - 60; x += 120 + p.random() * 110) {
    const y = m.river.y(x);
    if (y > 880) continue;
    p.tree(pick(['alder', 'alder', 'willow', 'ash', 'silver_poplar'] as const), Math.round(x),
      Math.round(Math.min(950, y + 66 + p.random() * 34)), .86 + p.random() * .22, false);
  }
  // A few willows and alders on the near bank, open in between so the river shows.
  for (let x = s.left + 140; x < s.right - 140; x += 360 * (.7 + p.random() * .6)) {
    const ry = m.river.y(x);
    if (ry > 880) continue;
    p.scatter(x - 40, x + 40, 40, 90, (tx, ty) => p.tree(p.random() < .55 ? 'willow' : 'alder', tx, ty, .84 + p.random() * .16),
      [ry - 120, ry - 54]);
  }
  // Reeds and cattails right at the river's edge.
  for (let x = s.left + 40, i = 0; x < s.right - 40; x += 26 + p.random() * 40, i++) {
    const y = m.river.y(x);
    if (y > BOTTOM + 20 || !p.free(x, y - 24, 6, 60)) continue;
    p.plant('cattails', Math.round(x), Math.round(y - m.river.halfWidth + 4), 8, i % 3 === 0);
  }
  // Along the brooks: elder, bird cherry and young alders, cattails at the water, cover to slip into.
  for (const b of m.brooks) {
    for (let y = b.y0 + 50, i = 0; y < b.y1 - 40; y += 64 + p.random() * 56, i++) {
      const side = i % 2 ? 1 : -1;
      const x = Math.round(b.x(y) + side * (b.halfWidth + 30 + p.random() * 22));
      if (!p.free(x, y, 24, 66)) continue;
      const k = p.random();
      if (k < .3) p.plant(k < .15 ? 'hazel-bush' : 'elder-bush', x, y, 30, true);
      else if (k < .46) { p.claim(x, y, 40); p.tree('alder', x, y, .78 + p.random() * .14); }
      else if (k < .58) { p.claim(x, y, 40); p.tree('bird_cherry', x, y, .8 + p.random() * .14); }
      else if (k < .82) p.plant('cattails', Math.round(b.x(y) + side * (b.halfWidth + 8)), Math.round(y), 10, true);
      else { p.claim(x, y, 34); p.bush(x, y); }
    }
  }
  // Field hedges along the top of the meadow and a few old solitary trees in the far corners.
  p.wildHedge(s.left, at(s, .3), -250, ['wild-hedge-c', 'wild-hedge-a', 'wild-hedge-b']);
  p.wildHedge(at(s, .64), s.right, -240, ['wild-hedge-a', 'wild-hedge-c', 'wild-hedge-d']);
  for (const t of [.04, .3, .7, .97]) {
    const x = at(s, t);
    p.scatter(x - 60, x + 60, 46, 150, (tx, ty) => p.tree(pick(['valley_oak', 'beech', 'ash'] as const), tx, ty, .9 + p.random() * .14),
      [TOP + 20, p.pathY(x) - 170]);
  }
  // A meadow that is never sprayed and mown only late: flowers everywhere, cover here and there.
  sprinkle(p, 380, (x, y) => p.bush(x, y), 60, 34);
  sprinkle(p, 140, (x, y) => p.plant(pick(['daisy', 'daisy', 'cornflower', 'cornflower', 'foxglove', 'poppy']), x, y, 16),
    38, 16);
  sprinkle(p, 46, (x, y) => p.decor(p.random() < .58 ? 'wildflower_patch' : 'grass_tuft', x, y), 26, 12);
  addFood(p, info.zone, [
    { type: 'earthworm', t: .06 }, { type: 'garden_snail', t: .2 }, { type: 'ground_beetle', t: .34 },
    { type: 'woodlouse', t: .5, frostSafe: true }, { type: 'earthworm', t: .62, rainOnly: true },
    { type: 'garden_snail', t: .72 }, { type: 'ground_beetle', t: .88 }, { type: 'earthworm', t: .95 }
  ], c.foodSpawns);
  const east = m.brooks[2]!;
  const hy = Math.round(east.crossing.y - 110);
  c.hiddenFoodSources.push({
    id: `${s.id}_hideout_brook`, x: east.x(hy) + 34, y: hy, foodType: 'earthworm', foodLabel: 'Regenwurm',
    hideoutType: 'moist_soil', hideoutLabel: 'Nasser Bachrand', detectionRadius: 150, inspectRadius: 34, scentStrength: 1.1,
    bioNote: 'Eine Wiese, die nur ein- oder zweimal im Jahr gemäht und nicht gedüngt wird, ist voller Leben: Auf einem Fleck wachsen dort oft über fünfzig Pflanzenarten. Am nassen Bachrand kommen nachts die Regenwürmer nach oben.'
  });
}

const BUILDERS: Record<StretchId, (p: Placer, c: StretchContent) => void> = {
  field_margin: fieldMargin,
  linden_meadow: lindenMeadow,
  wet_meadow: wetMeadow,
  vegetable_field: vegetableField,
  dry_slope: drySlope,
  waal_path: waalPath,
  apple_rows: appleRows,
  gravel_bed: gravelBed,
  kaltern_lake: kalternLake,
  farm_orchard: farmOrchard,
  village_edge: villageEdge,
  larch_hollow: larchHollow,
  alm_meadow: almMeadow,
  windthrow,
  cow_pasture: cowPasture,
  vineyard_terrace: vineyardTerrace,
  tappeiner_path: tappeinerPath,
  saeben_path: saebenPath,
  chestnut_path: chestnutPath
};

export function buildStretchContent(s: PlacedStretch): StretchContent {
  const p = new Placer(s, rng(s.left * 31 + s.gap));
  const content: StretchContent = {
    stretch: s, props: p.props, foodSpawns: [], hiddenFoodSources: [], leafZones: [], lightSources: [],
    inspectableSpots: [], moments: [], shelters: []
  };
  BUILDERS[s.id](p, content);
  return content;
}

let cached: readonly StretchContent[] | null = null;
export function allStretchContent(): readonly StretchContent[] {
  return cached ??= PLACED_STRETCHES.map(buildStretchContent);
}

/** Takes over what another thread has already laid out. */
export function adoptStretchContent(content: readonly StretchContent[]): void {
  cached ??= content;
}

/** The day shelters out in the open country (night 5 and night 6). */
export const STRETCH_SHELTERS = (): ShelterDef[] => allStretchContent().flatMap(c => c.shelters);

export const STRETCH_MOMENTS = (): StretchMoment[] => allStretchContent().flatMap(c => c.moments)
  .map(m => ({ ...m, bit: 1 << MOMENT_ORDER.indexOf(m.id) }));

/** The ground of one tile column in a stretch, by tile row. Path and terrain only depend on the column. */
export function stretchGround(s: PlacedStretch, tx: number): (ty: number) => GroundTileKind {
  const x = tx * T + 16, pathY = stretchPathY(s, x), ground = STRETCH_INFO[s.id].ground;
  return ty => {
    const hash = (tx * 37 + ty * 73 + tx * ty * 13) % 19;
    const y = ty * T + 16;
    const fromPath = Math.abs(y - pathY);
    switch (ground) {
      case 'hay':
        if (ty <= 6 && hash < 9) return 'meadow_flower';
        return hash < 5 ? 'grass_lush' : hash === 17 || hash === 3 ? 'meadow_flower' : 'grass';
      case 'orchard':
        if ([214, 350, 610, 840].some(r => Math.abs(y - r + 8) < 20) && fromPath > 60) return hash < 12 ? 'leaf_bed' : 'grass';
        return hash < 6 ? 'grass_lush' : 'grass';
      case 'grass':
        return hash < 4 ? 'grass_lush' : hash === 17 ? 'meadow_flower' : 'grass';
      case 'forest':
        if (fromPath < 70) return hash < 8 ? 'leaf_bed' : 'moss';
        return hash < 9 ? 'leaf_bed' : hash < 14 ? 'moss' : 'grass_lush';
      case 'chestnut':
        return hash < 12 ? 'leaf_bed' : hash < 15 ? 'moss' : 'grass';
      case 'moor':
        if (fromPath < 50) return hash < 10 ? 'grass_lush' : 'moss';
        return hash < 8 ? 'moss' : hash < 15 ? 'grass_lush' : 'meadow_flower';
      case 'steppe':
        return hash < 4 ? 'meadow_flower' : 'grass';
      case 'riverbed':
        if (Math.abs(x - bedX(s, y)) < BED_HALF) return 'gravel';
        return hash < 7 ? 'grass_lush' : hash < 10 ? 'moss' : 'grass';
      case 'clearing':
        return hash < 7 ? 'leaf_bed' : hash < 11 ? 'moss' : 'grass_lush';
      case 'pasture':
        return hash < 2 ? 'grass_lush' : hash === 11 ? 'meadow_flower' : 'grass';
      case 'vegetable':
        if (vegetableBed(ty) && fromPath > BED_PATH_CLEARANCE && tx > s.tx0 + 2 && tx < s.tx1 - 3) return 'soil';
        return hash < 4 ? 'grass_lush' : 'grass';
      case 'vineyard':
        return hash < 3 ? 'meadow_flower' : hash < 6 ? 'grass_lush' : 'grass';
      case 'meadow': {
        // Wet and lush: moss along the river, flowers everywhere else.
        if (Math.abs(y - LINDEN_MEADOW.river.y(x)) < 76) return hash < 9 ? 'moss' : 'grass_lush';
        if (fromPath < 40) return hash < 8 ? 'grass_lush' : 'grass';
        return hash < 8 ? 'grass_lush' : hash < 13 ? 'meadow_flower' : hash < 15 ? 'moss' : 'grass';
      }
    }
  };
}
