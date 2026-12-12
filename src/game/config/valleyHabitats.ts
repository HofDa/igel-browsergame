import type { WorldPoint } from './worldData';

// A composite valley walk. These boundaries follow the terrain, independently
// of the rectangular areas used by patrols and saved missions.
export const landscapes = {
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

export const landscapeMask = Object.values(landscapes).reduce((mask, h) => mask | h.bit, 0);
export const waal = { left: 1528, right: 1862, bridge: 1759, halfWidth: 13 };

export function waalY(x: number) {
  return Math.round(746 + 12*Math.sin((x-1712)/78) + 3*Math.sin((x-1712)/21));
}

export function waalDistance({x,y}: WorldPoint) {
  const u = Math.max(waal.left, Math.min(waal.right, x));
  return Math.hypot(u-x, waalY(u)-y);
}

export function wading(p: WorldPoint) {
  if (p.x < waal.left || p.x > waal.right || Math.abs(p.x-waal.bridge) <= 23) return false;
  if (Math.hypot(p.x-1712, p.y-746) <= 11) return false;
  return Math.abs(p.y-waalY(p.x)) < waal.halfWidth;
}

export function landscapeAt(p: WorldPoint) {
  if (p.x < 955) return landscapes.orchard;
  if (p.x < 1504) return landscapes.hedge;
  if (p.x < 2624) return p.x < 2010 && waalDistance(p) < 121 ? landscapes.waal : landscapes.vines;
  if (p.x < 3264) return landscapes.pond;
  if (p.x < 4160) return landscapes.farm;
  if (p.x < 4510) return landscapes.road;
  if (p.x < 5300) return landscapes.wood;
  return landscapes.chestnut;
}
