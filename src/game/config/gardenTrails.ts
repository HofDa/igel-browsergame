import { PLACED_STRETCHES, STRETCHES, wx } from './worldLayout';
import { stretchPathKnots } from './journeyStretches';

// Legacy pixels (see worldLayout.ts), measured at the feet. The third coordinate is the worn
// half-width. Paired anchors on either side of a gate keep the trail straight through its opening.
type Knot = readonly [x: number, y: number, radius: number];
const legacyTrails: readonly Knot[][] = [
  // The old orchard track runs out of the moss by the nest and through the low hedge.
  [[201,798,7],[262,774,14],[322,721,22],[380,700,25],[518,682,30],
   [683,704,23],[810,730,24],[971,701,23],[1059,704,16],[1130,704,21],
   [1220,680,27],[1302,619,23],[1394,575,24],[1476,530,24],[1560,531,21],
   [1655,558,27],[1744,536,30],[1776,620,26],[1758,750,25],[1822,824,20],
   [1861,827,16],[1920,827,20],[1995,785,22],[2016,690,20],[2016,626,18]],
  // Resume on dry land east of the vineyard pond ramp through the east hedgehog gate to Seerosenteich.
  [[2264,548,18],[2309,571,16],[2360,568,22],[2455,527,27],[2516,578,22],
   [2537,669,23],[2590,700,23],[2639,704,17],[2700,705,22],[2800,738,25],
   [2900,722,20],[2980,730,23]],
  // Spur to the west sandy bank of the vineyard pond.
  [[1920,827,18],[1916,690,17],[1920,565,17],[1946,528,16]],
  // Both banks are dead ends on land. The crossing itself stays open water.
  [[3164,615,21],[3205,647,19],[3216,709,18],[3269,732,16],[3335,730,26],
   [3410,645,23],[3510,580,19],[3595,594,16],[3680,630,18],[3805,610,18],
   [3842,531,18],[3877,508,16],[3930,501,20],[4028,495,22],[4100,543,24],[4202,560,31]],
  // A pair of wider clearings beyond the road, then a fading trail in the leaf litter.
  [[4486,560,30],[4598,560,28],[4700,526,25],[4802,564,42],[4918,558,30],
   [5040,529,21],[5150,560,40],[5300,540,27],[5440,556,21],[5540,524,21],
   [5616,524,17],[5690,511,17],[5820,546,15],[5940,510,14],[6040,538,13],[6198,538,6]],
  // Orchard loop, northern hedge passage and the alternative route across the terrace.
  [[518,682,25],[571,615,20],[566,495,24],[536,383,17],[615,315,23],
   [747,321,24],[875,348,19],[910,464,22],[873,582,19],[810,730,22]],
  [[566,495,19],[668,464,16],[802,494,19],[910,464,18]],
  [[747,321,20],[791,228,18],[925,196,22],[1059,208,19],[1163,211,20],
   [1228,282,19],[1210,430,23],[1249,518,19],[1302,619,16]],
  [[1744,536,26],[1786,415,22],[1761,304,22],[1806,236,23],[1904,230,21],
   [2013,206,13],[2110,238,17],[2246,229,19],[2337,260,21],[2390,362,19],[2455,527,20]],
  // Pool lane, hen run, patio and the watering place.
  [[3205,647,14],[3222,486,17],[3206,338,16],[3269,284,15],[3352,284,17],
   [3434,342,17],[3575,328,18],[3650,254,15],[3725,230,11]],
  [[3434,342,16],[3422,459,16],[3510,580,16]],
  [[3335,730,22],[3400,772,21]], [[3805,610,16],[3770,712,21]],
  [[4028,495,17],[3983,559,14],[3984,624,9]]
];

// Move every knot into world coordinates. Where a trail crosses a seam, it continues along
// the path through that journey stretch.
const trails: readonly Knot[][] = legacyTrails.map(knots => {
  const out: Knot[] = [];
  knots.forEach((k, i) => {
    const prev = knots[i - 1];
    if (prev) {
      STRETCHES.forEach((seam, j) => {
        if (prev[0] < seam.at && k[0] >= seam.at) out.push(...stretchPathKnots(PLACED_STRETCHES[j]!));
      });
    }
    out.push([wx(k[0]), k[1], k[2]]);
  });
  return out;
});

// Rasterise the same splines for rain hollows (tile centres) and ground art (2px samples).
// Taking the maximum keeps intersecting paths free of internal outlines.
// The mask covers x0 to x1, so a ground bake only pays for its own part of the journey.
export function trailCoverage(width: number, height: number, step: number, x0 = 0, x1 = width): Uint8Array {
  const first = Math.floor(x0 / step);
  const cols = Math.ceil(x1 / step) - first, rows = Math.ceil(height / step);
  const mask = new Uint8Array(cols * rows);
  for (const knots of trails) {
    for (let k = 1; k < knots.length; k++) {
      const b = knots[k - 1]!, c = knots[k]!;
      // A curve bends at most a quarter of its neighbours' distance past its own two knots.
      const a = knots[k - 2] ?? b, d = knots[k + 1] ?? c;
      const slack = (Math.abs(c[0] - a[0]) + Math.abs(d[0] - b[0])) / 4 + Math.max(b[2], c[2]) + 12;
      if (Math.max(b[0], c[0]) + slack < x0 || Math.min(b[0], c[0]) - slack > x1) continue;
      const count = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5);
      for (let i = 0; i <= count; i++) {
        const t = i / count, u = 1 - t;
        const axis = (j: 0 | 1) => b[j] + (c[j] - b[j]) * t * t * (3 - 2 * t)
          + .5 * t * u * (u * (c[j] - a[j]) - t * (d[j] - b[j]));
        const x = axis(0), y = axis(1), r = b[2] * u + c[2] * t;
        const reach = r + 12;
        const left = Math.max(first, Math.floor((x - reach) / step));
        const right = Math.min(first + cols, Math.ceil((x + reach) / step));
        const bottom = Math.min(rows, Math.ceil((y + reach) / step));
        for (let j = Math.max(0, Math.floor((y - reach) / step)); j < bottom; j++) {
          const dy = (j + .5) * step - y;
          for (let l = left; l < right; l++) {
            const dx = (l + .5) * step - x;
            const coverage = 128 + (r - Math.sqrt(dx * dx + dy * dy)) * 11;
            const index = j * cols + l - first;
            if (coverage > mask[index]!) mask[index] = Math.min(255, coverage);
          }
        }
      }
    }
  }
  return mask;
}
