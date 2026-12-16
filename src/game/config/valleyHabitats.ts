import type { WorldPoint } from './worldData';
import { stretchAt, ux, wx } from './worldLayout';
import { LINDEN_MEADOW, STRETCH_INFO, WAAL_PATH } from './journeyStretches';

// A composite valley walk. These boundaries follow the terrain, independently
// of the rectangular areas used by patrols and saved missions.
interface Landscape { bit: number; title: string; story: string }

const gardenLandscapes = {
  orchard: { bit: 1, title: 'Streuobstwiese', story: 'Unter den hohen Apfelbäumen ist das Gras kurz. Nur am Rand hat die Sense einen Streifen stehen lassen. Etwas raschelt darin.' },
  hedge: { bit: 2, title: 'Feldhecke', story: 'Zwischen den Zweigen bin ich kaum zu sehen. Ich folge der Hecke bis zum Totholz. Der Fuchs passt nicht durch das kleine Loch im Zaun.' },
  vines: { bit: 4, title: 'Weinberg', story: 'Über mir rankt Vernatsch an der Pergl. Die Trockenmauer hält die Erde der Terrasse. In ihren Fugen ist Platz für kleine Tiere. An den rauen Stufen komme ich hinauf.' },
  waal: { bit: 8, title: 'Am Waal', story: 'Ein schmaler Graben bringt Wasser auf die Wiesen. Solche Waale gibt es zum Beispiel im Vinschgau. Am feuchten Rand rieche ich Regenwürmer. Über die Bretter komme ich trockenen Fußes hinüber.' },
  pond: { bit: 16, title: 'Teichsaum', story: 'Auf dem Schotter knirscht jeder Schritt. Unter der Hecke am Wasser finde ich weiches Laub. Ich merke mir das flache Ufer zwischen den Halmen. An den glatten Steinen finde ich keinen Halt.' },
  farm: { bit: 32, title: 'Hof und Obstanger', story: 'Zwischen Hühnerstall und gemähter Wiese fehlt mir Deckung. Am Rand liegen abgeschnittene Äste übereinander. Unter der losen Rinde krabbeln Asseln.' },
  road: { bit: 64, title: 'Dorfstraße', story: 'Hier hört der grüne Streifen auf. Die Straße teilt meinen Weg in zwei Hälften. Von der Insel aus kann ich erst einmal die andere Fahrbahn beobachten.' },
  wood: { bit: 128, title: 'Waldrand', story: 'Wo die Wiese an den Wald stößt, stehen Hasel und Brombeeren dicht zusammen. Von der alten Eiche aus überblickt der Uhu die Lichtung. Ich bleibe unter den Zweigen.' },
  chestnut: { bit: 256, title: 'Keschtnhain', story: 'Licht fällt zwischen die alten Kastanien. Menschen pflegen solche Haine am Ritten seit vielen Generationen. Ich höre Käfer unter dem Laub. Ein paar trockene Blätter nehme ich mit ins Nest.' }
} as const;

const stretch = (id: keyof typeof STRETCH_INFO): Landscape =>
  ({ bit: STRETCH_INFO[id].landscapeBit, title: STRETCH_INFO[id].title, story: STRETCH_INFO[id].story });

// In walking order, so the journal reads like the journey. The open country between the
// gardens comes from journeyStretches.ts.
export const landscapes = {
  orchard: gardenLandscapes.orchard,
  hedge: gardenLandscapes.hedge,
  field_margin: stretch('field_margin'),
  linden_meadow: stretch('linden_meadow'),
  wet_meadow: stretch('wet_meadow'),
  vegetable_field: stretch('vegetable_field'),
  waal: gardenLandscapes.waal,
  vines: gardenLandscapes.vines,
  dry_slope: stretch('dry_slope'),
  waal_path: stretch('waal_path'),
  apple_rows: stretch('apple_rows'),
  gravel_bed: stretch('gravel_bed'),
  kaltern_lake: stretch('kaltern_lake'),
  farm_orchard: stretch('farm_orchard'),
  pond: gardenLandscapes.pond,
  farm: gardenLandscapes.farm,
  village_edge: stretch('village_edge'),
  road: gardenLandscapes.road,
  wood: gardenLandscapes.wood,
  larch_hollow: stretch('larch_hollow'),
  alm_meadow: stretch('alm_meadow'),
  windthrow: stretch('windthrow'),
  cow_pasture: stretch('cow_pasture'),
  vineyard_terrace: stretch('vineyard_terrace'),
  tappeiner_path: stretch('tappeiner_path'),
  saeben_path: stretch('saeben_path'),
  chestnut_path: stretch('chestnut_path'),
  chestnut: gardenLandscapes.chestnut
} satisfies Record<string, Landscape>;

export const landscapeMask = Object.values(landscapes).reduce((mask, h) => mask | h.bit, 0);
// The Waal was drawn in legacy pixels; its course is evaluated there (see worldLayout.ts).
export const waal = { left: wx(1528), right: wx(1862), bridge: wx(1759), halfWidth: 13 };
export const waalIsland = { x: wx(1712), y: 746 };

export function waalY(x: number) {
  const u = ux(x);
  return Math.round(746 + 12*Math.sin((u-1712)/78) + 3*Math.sin((u-1712)/21));
}

export function waalDistance({x,y}: WorldPoint) {
  const u = Math.max(waal.left, Math.min(waal.right, x));
  return Math.hypot(u-x, waalY(u)-y);
}

/** Distance to the Waal along the Waalweg, where it runs on the ground (not in the Kandel). */
export function waalPathDistance({x,y}: WorldPoint) {
  const c = WAAL_PATH;
  const u = Math.max(c.x0, Math.min(c.x1, x));
  if (u > c.flume[0] && u < c.flume[1]) return Math.min(Math.hypot(c.flume[0]-x, c.y(c.flume[0])-y), Math.hypot(c.flume[1]-x, c.y(c.flume[1])-y));
  return Math.hypot(u-x, c.y(u)-y);
}

/** Distance to the open water of the Lindenwiese: its river and its three brooks. */
export function lindenWaterDistance({x,y}: WorldPoint) {
  const m = LINDEN_MEADOW;
  if (x < m.x0 - 400 || x > m.x1 + 400) return Infinity;
  const u = Math.max(m.x0, Math.min(m.x1, x));
  let d = Math.max(0, Math.abs(m.river.y(u)-y) - m.river.halfWidth) + Math.abs(u-x);
  for (const b of m.brooks) {
    const v = Math.max(b.y0, Math.min(b.y1, y));
    d = Math.min(d, Math.hypot(b.x(v)-x, v-y));
  }
  return d;
}

/** In a brook of the Lindenwiese, off its plank bridge and its stepping stones. */
function wadingLinden({x,y}: WorldPoint) {
  for (const b of LINDEN_MEADOW.brooks) {
    if (y < b.y0 || y > b.y1 || Math.abs(x-b.x(y)) >= b.halfWidth) continue;
    const c = b.crossing;
    return c.kind === 'ford' || Math.hypot(x-c.x, y-c.y) > 16;
  }
  return Math.abs(y-LINDEN_MEADOW.river.y(x)) < LINDEN_MEADOW.river.halfWidth;
}

export function wading(p: WorldPoint) {
  if (p.x >= LINDEN_MEADOW.x0 && p.x < LINDEN_MEADOW.x1) return wadingLinden(p);
  if (p.x >= WAAL_PATH.x0 && p.x <= WAAL_PATH.x1)
    return !(p.x > WAAL_PATH.flume[0] && p.x < WAAL_PATH.flume[1]) && Math.abs(p.y-WAAL_PATH.y(p.x)) < WAAL_PATH.halfWidth;
  if (p.x < waal.left || p.x > waal.right || Math.abs(p.x-waal.bridge) <= 23) return false;
  if (Math.hypot(p.x-waalIsland.x, p.y-waalIsland.y) <= 11) return false;
  return Math.abs(p.y-waalY(p.x)) < waal.halfWidth;
}

export function landscapeAt(p: WorldPoint): Landscape {
  const stretch = stretchAt(p.x);
  if (stretch) return landscapes[stretch.id]!;
  p = { x: ux(p.x), y: p.y };
  if (p.x < 955) return landscapes.orchard;
  if (p.x < 1504) return landscapes.hedge;
  if (p.x < 2624) return p.x < 2010 && waalDistance({ x: wx(p.x), y: p.y }) < 121 ? landscapes.waal : landscapes.vines;
  if (p.x < 3264) return landscapes.pond;
  if (p.x < 4160) return landscapes.farm;
  if (p.x < 4510) return landscapes.road;
  if (p.x < 5300) return landscapes.wood;
  return landscapes.chestnut;
}
