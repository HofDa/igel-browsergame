"""Landmarks along the journey stretches, drawn like the other scenery sprites
(supersampled, reduced to pixel art, warm outline).

Run: uv run --with pillow --with numpy python tools/art/make_landmarks.py [name ...]

- stone-heap: Lesesteinhaufen, field stones gathered from a meadow over generations (Feldrain)
- hay-stack: a Heuschober, hay piled around a pole to dry (Feldrain)
- apple-bins: stacked wooden harvest bins, a few apples left on top (Apfelanlage)
- hay-barn: a Heustadel, log barn on a stone base with a shingle roof (Dorfrand)
- wayside-shrine: a Bildstock, whitewashed pillar with a small roof and a candle niche (Dorfrand)
- water-trough: a Brunnen, a hollowed larch trunk with a wooden spout post (Dorfrand)
- ant-mound: a red wood ant mound of conifer needles against an old stump (Lärchenhohlweg)
- wayside-cross: a Wegkreuz, wooden cross with a little gabled roof (Keschtnweg)
- moor-pool: a Moorauge, a dark peat pool ringed by sphagnum and cattails (Im Moos)
- driftwood: bleached branches the Wildbach left on the gravel (Gries)
- stone-cairn: a Steinmandl, stones stacked by walkers (Gries)
- rock-outcrop: warm porphyry rock with lichen and a lizard (Sonnenhang)
- prickly-pear: Opuntia pads with red fruit, as on the dry slopes of the Vinschgau (Sonnenhang)
- juniper: a low Wacholder bush with blue berries (Sonnenhang)
- root-plate: a storm-felled spruce, trunk on the ground and its root plate on edge (Windwurf)
- foxglove: a purple Fingerhut spire (Windwurf)
- sleeping-cow: a Pinzgauer cow, chestnut with a white back, lying in the grass with her bell (Kuhweide)
- standing-cow: the same Pinzgauer standing about, chewing, lashes down (the Kuhdashians, Kuhweide)
- hedgehog-skin: the inside-out skin an eagle owl leaves of a hedgehog (under the linden)
- marmot-burrow: a scree mound with the burrow entrance and a lookout stone (Alm)
- larch-fence: one segment of a diagonal larch fence, a Schrägzaun (Kuhweide)
Gardens along the way:
- cabbage-row, leek-row: segments of vegetable rows on a bed of dark soil (Gemüseacker)
- pumpkin-patch, scarecrow, rain-barrel (Gemüseacker); the rows and the patch are put together from
  the painted vegetable sprites; the beans and the fence are the painted pole-beans and wooden-fence
- pergola-row: one bay of the painted Vernatsch pergola, repeated along the terraces (Weinleite)
- torggl-hut: a Buschenschank with lit windows, where people go Törggelen in autumn (Weinleite)
- grape-tub: a wooden tub full of picked grapes (Weinleite)
- beehives: a small roofed Bienenstand with painted hives (Obstgarten am Hof)
- orchard-ladder: a tall tapered three-legged Obstleiter (Obstgarten am Hof)
- wheelbarrow: a wooden Scheibtruhe full of apples (Obstgarten am Hof)
The village edge (Dorfrand):
- village-chapel: a whitewashed Dorfkapelle with a sundial and a needle spire over the bell turret
- woodpile: a Holzlege of split firewood under a board roof, chopping block and axe in front
- bread-oven: a Backofen in the yard, sooty above the mouth, the bread peel leaning by it
- milk-bench: a Milchbankl with aluminium milk cans waiting for the dairy
- signpost: a Wegweiser, white arrow boards with the red-white-red mark
- tractor: a brand-new green tractor with red rims and a big glass cab, parked behind the wall
- laundry-line: washing on a sagging line between two posts
Wild hedges (Feldhecken) along the open country, in autumn:
- wild-hedge-a..d: hedge segments of mixed native shrubs, laid in a row along field edges:
  hawthorn with red haws, blackthorn with blue sloes, dog rose with hips, yellowing hazel,
  elder with black umbels, spindle with pink fruit; bramble and leaf litter at the foot
- spindle-bush, dog-rose, elder-bush: single shrubs of the same kinds, standing on their own
Traditional fences, one repeating bay each (Tyrolean fence types as listed in the Tyrol landscape
funding guideline; the woven Speltenzaun as shown in the Trauttmansdorff gardens in Meran):
- ring-fence: Stangenzaun mit Zaunringen, round poles between post pairs held by twisted withies (Kuhweide)
- spelten-fence: geflochtener Speltenzaun, split larch laths woven through stakes round the Bauerngarten
- cross-fence: Kreuzzaun, poles crossed in an X under a top rail (Lärchenhohlweg, Feldrain)
- picket-fence: Staketenzaun of silvered larch laths round the house garden (Dorfrand, Obstgarten)
Waalweg, the path along an irrigation channel on the sunny slope:
- waalschelle: the paddle wheel whose hammer rings a bell while water flows
- waal-flume: a Kandel, the wooden trough on trestles carrying the Waal over a rocky gully
- waaler-hut: the Waaler's dry-stone hut with a slab roof and his shovel
- waal-sluice: a board gate lifted to let water off into the orchard ditches
Tappeinerweg, the promenade on the Küchelberg above Meran:
- cypress, olive-tree, agave: the southern plants along it
- powder-tower: the Pulverturm, square keep of Burg Ortenstein, with battlements
- promenade-bench, promenade-lamp: green slat bench and cast-iron lamp
- promenade-wall: low dressed-stone parapet with an iron railing (run, tiles seamlessly)
- cliff-face: layered gneiss rock face, the cut above and the drop below the promenade (run, tiles seamlessly)
Across South Tyrol:
- boathouse, sleeping-swan: the shore of the Kalterer See
- alm-hut, stone-pine: a high Alm meadow
South Tyrol today:
- modern-house: a KlimaHaus, timber cube with larch cladding, big glass front and solar panels (Dorfrand)
- bus-stop: larch shelter on a concrete plinth with a shingle roof and geraniums, the bilingual
  FERMATA | HALTESTELLE sign over the place-name plate (Dorfrand)
- ebike-charger: charging column with an e-bike plugged in (Dorfrand)
- recycling-bins: a Wertstoffinsel, bell containers for glass, bins for paper and plastic (Dorfrand)
- hail-net-row: a modern apple row on a trellis, the hail net rolled up on the top wire (run, Apfelanlage)
- modern-winery: a new wine cellar in weathering steel with a vine-leaf pattern and lit glass (Weinleite)
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

from make_flowers import K, OUT, Canvas, hexc, leaf  # noqa: E402
from pixelform import Sprite, curve, wobble  # noqa: E402

INK = np.array([30, 17, 11], dtype=float)


def _grain(h, w, seed):
    """Two octaves of blocky value noise in -1..1: the brush grain of the painted scenery."""
    rng = np.random.default_rng(seed)
    fine = rng.uniform(-1, 1, (h, w))
    coarse = np.kron(rng.uniform(-1, 1, (h // 3 + 2, w // 3 + 2)), np.ones((3, 3)))[:h, :w]
    return fine * .55 + coarse * .45


def finish(c, name, save=True):
    """Reduce to pixel art the way the painted props read: richer colour, brush grain,
    ink lines where shapes meet and a solid dark outline."""
    small = c.img.resize((c.w, c.h), Image.Resampling.BOX)
    a = np.array(small).astype(float)
    alpha = a[..., 3] > 150
    rgb = np.clip(a[..., :3] / np.maximum(a[..., 3:4], 1) * 255, 0, 255)
    # Warmer, more saturated colour with a little more contrast.
    lum = rgb @ np.array([.3, .59, .11])
    rgb = lum[..., None] + (rgb - lum[..., None]) * 1.28
    rgb = (rgb - 112) * 1.1 + 112 + np.array([4, 1, -4])
    # Brush grain: stronger on mid tones, never on the brightest highlights.
    lum = np.clip(rgb @ np.array([.3, .59, .11]), 0, 255)
    g = _grain(c.h, c.w, sum(map(ord, name)))
    rgb = rgb * (1 + g[..., None] * .085 * (1 - (lum[..., None] / 255) ** 3))
    rgb = np.clip(rgb, 0, 255)
    # Ink: where a pixel sits on a clear tone step below or right of a lighter neighbour, darken it.
    lum = rgb @ np.array([.3, .59, .11])
    ink = np.zeros_like(alpha)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nl = np.roll(np.roll(lum, dy, 0), dx, 1)
        na = np.roll(np.roll(alpha, dy, 0), dx, 1)
        ink |= alpha & na & (nl - lum > 46)
    rgb[ink] = rgb[ink] * .62 + INK * .38
    out = np.zeros((c.h + 2, c.w + 2, 4), dtype=np.uint8)
    pad = np.pad(alpha, 1)
    prgb = np.pad(rgb, ((1, 1), (1, 1), (0, 0)))
    ring = np.zeros_like(pad)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ring |= np.roll(np.roll(pad, dy, 0), dx, 1)
    ring &= ~pad
    out[pad, :3] = prgb[pad].astype(np.uint8)
    out[pad, 3] = 255
    for y, x in zip(*np.nonzero(ring)):
        nb = [prgb[y + dy, x + dx] for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))
              if 0 <= y + dy < pad.shape[0] and 0 <= x + dx < pad.shape[1] and pad[y + dy, x + dx]]
        out[y, x] = (*(np.mean(nb, axis=0) * .26 + INK * .74).astype(np.uint8), 255)
    img = Image.fromarray(out)
    if save:
        img.save(OUT / f'{name}.png')
        print(name, out.shape[1], out.shape[0])
    return img


def sprite(name):
    """One of the hand-painted garden sprites, so new rows share their look."""
    return Image.open(OUT / f'{name}.png').convert('RGBA')


def save(img, name):
    img.save(OUT / f'{name}.png')
    print(name, img.width, img.height)


def bed(w, h, seed):
    """A strip of tilled bed soil: furrows, crumbs and a few stones, with the painted outline."""
    c = Canvas(w - 2, h - 2)
    r = random.Random(seed)
    c.blob(w / 2 - 1, h / 2 - 1, w / 2 - 1, h / 2 - 1.5, 0, ('#24180f', '#3c2a1c', '#56402a'), shift=.05)
    for k in range(3):
        y = h * (.3 + k * .22)
        c.line([(4, y), (w - 6, y + r.uniform(-.5, .5))], .9, '#24180f')
        c.line([(4, y - 1), (w - 6, y - 1)], .5, '#6a503a')
    for _ in range(int(w * .6)):
        x, y = 3 + r.random() * (w - 8), 2 + r.random() * (h - 6)
        c.disc(x, y, .5 + r.random() * .5, r.choice(('#6a5038', '#2e2016', '#7a6048', '#4a3624')))
    for _ in range(3):
        stone(c, 6 + r.random() * (w - 14), 3 + r.random() * (h - 7), 1.4, 1, r, r.randrange(3))
    return finish(c, '', save=False)


def plant_row(name, plants, gap, seed, lift=6):
    """Garden plants side by side on one bed; each tile of a run repeats the row."""
    parts = [sprite(n) for n in plants]
    w = sum(p.width for p in parts) - gap * (len(parts) - 1)
    h = max(p.height for p in parts) + lift
    out = Image.new('RGBA', (w, h))
    soil = bed(w, 14, seed)
    out.alpha_composite(soil, (0, h - soil.height))
    x = 0
    for p in parts:
        out.alpha_composite(p, (x, h - p.height - 3))
        x += p.width - gap
    save(out, name)


def rect(c, x0, y0, x1, y1, col):
    c.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], hexc(col))


FIELDSTONE = (
    ('#4a4740', '#7b776b', '#a8a493'),
    ('#45423e', '#6f6c66', '#9d9a8e'),
    ('#514638', '#857560', '#b2a183'),
)


def stone(c, x, y, rx, ry, r, tone=0):
    """A split fieldstone: an angular outline, a shaded flank below and right, a lit facet on top."""
    o = random.Random(r.random())
    dark, base, light = FIELDSTONE[tone % 3]
    n = 7 if rx < 4 else 9
    turn, lean = o.random() * math.tau, o.uniform(-.25, .25)
    pts = []
    for i in range(n):
        t = turn + (i + o.uniform(-.28, .28)) / n * math.tau
        k = o.uniform(.86, 1.06)
        # Squarer than an ellipse, and flat where it lies.
        px = math.copysign(abs(math.cos(t)) ** .8, math.cos(t)) * rx * k
        py = min(.82, math.copysign(abs(math.sin(t)) ** .8, math.sin(t)) * k) * ry
        pts.append((px, py + px * lean * ry / rx * .5))

    def facet(scale, dx, dy, col):
        c.poly([(x + px * scale + dx * rx, y + py * scale + dy * ry) for px, py in pts], hexc(col))

    facet(1, 0, 0, dark)
    facet(.86, -.08, -.12, base)
    facet(.6, -.2, -.34, mix(base, light, .75))
    if rx > 5:
        ax, ay = pts[o.randrange(n)]
        c.line([(x + ax * .7, y + ay * .7), (x + ax * .2 + o.uniform(-1, 1), y + ay * .1)], .6, mix(dark, base, .3))


def clipped(c, pts, draw):
    """Let draw(layer) paint freely and keep only what falls inside the outline pts."""
    layer = Canvas(c.w, c.h)
    draw(layer)
    k = layer.img.width // c.w
    mask = Image.new('L', layer.img.size, 0)
    ImageDraw.Draw(mask).polygon([(x * k, y * k) for x, y in pts], fill=255)
    c.img.paste(layer.img, (0, 0), Image.composite(layer.img.getchannel('A'), Image.new('L', mask.size, 0), mask))


def masonry(c, q, rows, cols, r, tones, shaded=False, joint='#2c2720'):
    """A rubble wall on face q: courses of uneven height, stones of uneven length with broken corners,
    each with a lit upper edge and a shaded foot. rows and cols are averages."""
    c.poly(q, hexc(joint))
    width, height = qlen(q), qlen(q, False)
    cuts = [0.]
    for _ in range(rows):
        cuts.append(cuts[-1] + r.uniform(.72, 1.28))
    cuts = [v / cuts[-1] for v in cuts]
    gu, gv = .42 / width, .42 / height
    for v0, v1 in zip(cuts, cuts[1:]):
        u = -r.random() / cols
        while u < 1:
            u1 = u + r.choice((.62, .8, 1, 1.2, 1.55)) / cols
            a, b = max(0, u) + gu, min(1, u1) - gu
            if 1 - b < .3 / cols:
                b = 1 - gu
            u = u1 if b < 1 - gu else 1
            if b - a < .22 / cols:
                continue
            tone = tones[r.randrange(len(tones))]
            if shaded:
                tone = tuple(mix(t, '#1a1814', .3) for t in tone)
            dark, base, light = tone
            jit = r.uniform(-.38, .38)
            col = mix(base, light if jit > 0 else dark, abs(jit))
            lo, hi = v0 + gv + r.uniform(0, .5) / height, v1 - gv - r.uniform(0, .5) / height
            # Two or three corners knocked off.
            cu, cv = min(1.7 / width, (b - a) * .3), min(1.6 / height, (hi - lo) * .34)
            k = [r.choice((.2, .7, 1.2)) for _ in range(4)]

            def body(foot, side):
                h, w = hi - foot, b - side
                return [qpt(q, uu, vv) for uu, vv in (
                    (a + cu * k[0], lo), (w - cu * k[1], lo), (w, lo + cv * k[1]), (w, h - cv * k[2]),
                    (w - cu * k[2], h), (a + cu * k[3], h), (a, h - cv * k[3]), (a, lo + cv * k[0]))]

            c.poly(body(0, 0), hexc(mix(col, dark, .72)))
            c.poly(body(1.1 / height, .8 / width), hexc(col))
            lit = mix(col, light, .7)
            c.poly([qpt(q, uu, vv) for uu, vv in ((a + cu * k[0], lo), (b - cu * k[1] - 1 / width, lo), (b - cu * k[1] - 2 / width, lo + 1.1 / height), (a + .3 / width, lo + 1.1 / height))], hexc(lit))
            if (b - a) * width > 8 and r.random() < .5:
                m = r.uniform(a + (b - a) * .35, b - (b - a) * .25)
                c.line([qpt(q, m, lo + (hi - lo) * .3), qpt(q, m + r.uniform(-1, 1) / width, hi - (hi - lo) * .25)], .5, mix(col, dark, .7))


# --- 3/4-view building kit, after the doghouse and chicken coop: gable towards the viewer,
# one side wall receding up-right, planks and shingles drawn one by one.

def mix(a, b, t):
    a, b = hexc(a), hexc(b)
    return '#%02x%02x%02x' % tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def qpt(q, u, v):
    """Point at (u, v) inside quad q = (top-left, top-right, bottom-right, bottom-left)."""
    tl, tr, br, bl = q
    tx, ty = tl[0] + (tr[0] - tl[0]) * u, tl[1] + (tr[1] - tl[1]) * u
    bx, by = bl[0] + (br[0] - bl[0]) * u, bl[1] + (br[1] - bl[1]) * u
    return (tx + (bx - tx) * v, ty + (by - ty) * v)


def qsub(q, u0, v0, u1, v1):
    return [qpt(q, u0, v0), qpt(q, u1, v0), qpt(q, u1, v1), qpt(q, u0, v1)]


def qlen(q, along_u=True):
    """Length of the quad along u (or v), from its longer edge: gables taper to a point."""
    pairs = ((q[0], q[1]), (q[3], q[2])) if along_u else ((q[0], q[3]), (q[1], q[2]))
    return max(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in pairs)


def planks(c, q, n, tones, r, vertical=True, seam='#2a160b', grain=3):
    """Boards across a face with dark seams, a lit edge on each board and a few grain lines."""
    dark, base, light = tones
    c.poly(q, hexc(seam))
    span = qlen(q, vertical)
    gap = .8 / span
    for i in range(n):
        a, b = i / n + gap / 2, (i + 1) / n - gap / 2
        jit = r.uniform(-.35, .35)
        col = mix(base, light if jit > 0 else dark, abs(jit))
        box = qsub(q, a, 0, b, 1) if vertical else qsub(q, 0, a, 1, b)
        c.poly(box, hexc(col))
        lit = qsub(q, a, 0, a + (b - a) * .22, 1) if vertical else qsub(q, 0, a, 1, a + (b - a) * .22)
        c.poly(lit, hexc(mix(col, light, .55)))
        for _ in range(grain):
            t = a + (b - a) * r.uniform(.35, .9)
            s0, s1 = sorted((r.uniform(0, 1), r.uniform(0, 1)))
            p0 = qpt(q, t, s0) if vertical else qpt(q, s0, t)
            p1 = qpt(q, t, s1) if vertical else qpt(q, s1, t)
            c.line([p0, p1], .45, mix(col, dark, .6))
        if r.random() < .25:
            t = (a + b) / 2
            k = qpt(q, t, r.uniform(.2, .8)) if vertical else qpt(q, r.uniform(.2, .8), t)
            c.disc(k[0], k[1], .7, mix(col, dark, .8))


def shingles(c, q, rows, per_row, tones, r, moss=.12, moss_tones=('#3c5a22', '#5e7e30', '#86a44a')):
    """Roof plane q (ridge on top, eave at the bottom) covered row by row; each shingle casts
    a dark lip onto the row below, a few carry moss."""
    dark, base, light = tones
    c.poly(q, hexc(mix(dark, '#1a1008', .4)))
    for j in range(rows):
        v0, v1 = j / rows, min(1, (j + 1.18) / rows)
        off = (j % 2) * .5
        for i in range(-1, per_row + 1):
            u0, u1 = (i + off) / per_row, (i + off + 1) / per_row
            u0, u1 = max(0, u0), min(1, u1)
            if u1 - u0 < .2 / per_row:
                continue
            g = .4 / qlen(q)
            jit = r.uniform(-.4, .4)
            col = mix(base, light if jit > 0 else dark, abs(jit))
            c.poly(qsub(q, u0 + g, v0, u1 - g, v1), hexc(mix(dark, '#1a1008', .3)))
            c.poly(qsub(q, u0 + g, v0, u1 - g, v1 - .9 / qlen(q, False)), hexc(col))
            c.poly(qsub(q, u0 + g, v0, u1 - g, v0 + (v1 - v0) * .28), hexc(mix(col, light, .5)))
            c.poly(qsub(q, u0 + g, v0, u0 + g + (u1 - u0) * .18, v1 - .9 / qlen(q, False)), hexc(mix(col, light, .3)))
            if r.random() < moss:
                p = qpt(q, (u0 + u1) / 2 + r.uniform(-.3, .3) / per_row, v0 + (v1 - v0) * r.uniform(.4, .8))
                c.blob(p[0], p[1], 2 + r.random() * 2.4, 1.3 + r.random(), r.uniform(-.3, .3), moss_tones, shift=.2)


def logs(c, q, n, tones, r, ends=None):
    """Horizontal round logs across a face; ends=(side, depth vector) draws the crossed log heads."""
    dark, base, light = tones
    c.poly(q, hexc('#24140a'))
    for i in range(n):
        a, b = i / n, (i + 1) / n
        jit = r.uniform(-.3, .3)
        col = mix(base, light if jit > 0 else dark, abs(jit))
        c.poly(qsub(q, 0, a + .04, 1, b - .06), hexc(col))
        c.poly(qsub(q, 0, a + .06, 1, a + (b - a) * .32), hexc(mix(col, light, .5)))
        c.poly(qsub(q, 0, b - (b - a) * .26, 1, b - .06), hexc(mix(col, dark, .5)))
        for _ in range(4):
            s0, s1 = sorted((r.uniform(0, 1), r.uniform(0, 1)))
            t = a + (b - a) * r.uniform(.45, .7)
            c.line([qpt(q, s0, t), qpt(q, s1, t)], .4, mix(col, dark, .55))


def quoins(c, x0, x1, top, ground, n):
    """Dressed corner stones up both edges of a front wall, long and short in turn."""
    h = (ground - top) / n
    for j in range(n):
        y = top + j * h
        for left in (True, False):
            w = 11 if (j % 2 == 0) == left else 7
            xa, xb = (x0 - 1, x0 + w) if left else (x1 - w, x1 + 1)
            rect(c, xa, y, xb, y + h, '#2c2720')
            rect(c, xa, y + .5, xb - .5, y + h - .3, '#6e695c')
            rect(c, xa, y + .5, xb - 1.1, y + h - 1.5, ('#a09a88', '#948e7e', '#a89f88')[(j * 2 + left) % 3])
            rect(c, xa, y + .5, xb - 1.7, y + 1.7, '#c8c2b0')


def gable_planks(c, xm, apex, x0, x1, eave, n, tones, r):
    """Upright boards in a triangular gable: board the rectangle, then clear the two corners."""
    planks(c, [(x0, apex), (x1, apex), (x1, eave), (x0, eave)], n, tones, r)
    clear = (0, 0, 0, 0)
    c.d.polygon([(x * K, y * K) for x, y in ((x0 - 1, apex - 1), (xm, apex - 1), (x0 - 1, eave))], fill=clear)
    c.d.polygon([(x * K, y * K) for x, y in ((xm, apex - 1), (x1 + 1, apex - 1), (x1 + 1, eave))], fill=clear)


def log_head(c, x, y, rad, r):
    c.blob(x, y, rad, rad * .92, 0, ('#4a2e16', '#b08452', '#d8b27a'), shift=.08)
    c.disc(x, y, rad * .45, '#c09462')
    c.disc(x, y, rad * .18, '#7a5430')


def window(c, x, y, w, h, lit=True, cross=True, frame='#3a2414', shutters=None):
    if shutters:
        for sx in (x - w * .42 - 1, x + w + 1):
            rect(c, sx, y - .5, sx + w * .42, y + h + .5, shutters[0])
            rect(c, sx + .6, y + .5, sx + w * .42 - .6, y + h - .5, shutters[1])
            for k in range(1, 4):
                c.line([(sx + .8, y + h * k / 4), (sx + w * .42 - .8, y + h * k / 4)], .45, shutters[0])
    rect(c, x - 1, y - 1, x + w + 1, y + h + 1, frame)
    if lit:
        rect(c, x, y, x + w, y + h, '#e8962a')
        rect(c, x + .6, y + .6, x + w - .6, y + h * .55, '#ffcf5a')
        c.disc(x + w * .32, y + h * .3, min(w, h) * .2, '#fff2b8')
    else:
        rect(c, x, y, x + w, y + h, '#1e2228')
        rect(c, x, y, x + w * .4, y + h * .35, '#4a5a66')
    if cross:
        c.line([(x + w / 2, y), (x + w / 2, y + h)], .9, frame)
        c.line([(x, y + h / 2), (x + w, y + h / 2)], .9, frame)
    rect(c, x - 1.5, y + h + .6, x + w + 1.5, y + h + 2, '#c8b89a')


def dabs(c, cx, cy, rx, ry, n, tones, r, length=2.2, width=.7, angle=None, lift=0., blob=False):
    """Short brush strokes over an ellipse, lit from the upper left like the painted plants.
    tones run dark to light; brighter strokes are laid last so the light side reads on top."""
    strokes = []
    for _ in range(n):
        t, d = r.random() * math.tau, math.sqrt(r.random())
        nx, ny = math.cos(t) * d, math.sin(t) * d
        b = .5 + .45 * (-.6 * nx - .8 * ny) + r.uniform(-.2, .2) + lift
        strokes.append((b, cx + nx * rx, cy + ny * ry))
    for b, x, y in sorted(strokes):
        col = tones[max(0, min(len(tones) - 1, int(b * len(tones))))]
        a = (r.random() * math.tau) if angle is None else angle + r.uniform(-.45, .45)
        if blob:
            c.disc(x, y, width, col)
        else:
            c.line([(x, y), (x + math.cos(a) * length, y + math.sin(a) * length)], width, col)


def pole(c, x0, y0, x1, y1, w, tones, r, grain=4):
    """A round or split pole: dark underside, lit edge toward the upper left, grain along it."""
    dark, base, light = tones
    ang = math.atan2(y1 - y0, x1 - x0)
    nx, ny = -math.sin(ang), math.cos(ang)
    if ny < 0 or (ny == 0 and nx > 0):
        nx, ny = -nx, -ny
    c.line([(x0, y0), (x1, y1)], w + .9, mix(dark, '#1a0e06', .4))
    c.line([(x0, y0), (x1, y1)], w, base)
    c.line([(x0 - nx * w * .28, y0 - ny * w * .28), (x1 - nx * w * .28, y1 - ny * w * .28)], w * .32, light)
    c.line([(x0 + nx * w * .32, y0 + ny * w * .32), (x1 + nx * w * .32, y1 + ny * w * .32)], w * .26, dark)
    for _ in range(grain):
        t0 = r.random() * .8
        t1 = t0 + .08 + r.random() * .2
        o = r.uniform(-.25, .25) * w
        c.line([(x0 + (x1 - x0) * t0 + nx * o, y0 + (y1 - y0) * t0 + ny * o),
                (x0 + (x1 - x0) * t1 + nx * o, y0 + (y1 - y0) * t1 + ny * o)], .4, mix(base, dark, .6))


def staves(c, cx, top, bottom, rx, n, tones, r, hoops=(), taper=0.):
    """A barrel or tub of upright staves, rounded by light falling from the left."""
    dark, base, light = tones
    for i in range(n):
        u0, u1 = i / n, (i + 1) / n
        a0, a1 = -math.cos(u0 * math.pi), -math.cos(u1 * math.pi)
        lit = math.sin((u0 + u1) / 2 * math.pi) * (1 - (u0 + u1) / 2 * .9)
        col = mix(dark, light, max(0, min(1, .2 + lit * .9 + r.uniform(-.08, .08))))
        x0t, x1t = cx + a0 * rx, cx + a1 * rx
        x0b, x1b = cx + a0 * rx * (1 - taper), cx + a1 * rx * (1 - taper)
        c.poly([(x0t, top), (x1t, top), (x1b, bottom), (x0b, bottom)], hexc(col))
        c.line([(x0t, top), (x0b, bottom)], .45, mix(dark, '#1a0e06', .5))
        if r.random() < .5:
            t = r.uniform(.2, .8)
            c.line([((x0t + x1t) / 2, top + (bottom - top) * t), ((x0b + x1b) / 2, top + (bottom - top) * (t + .15))], .35, mix(col, dark, .5))
    for y, w in hoops:
        k = (y - top) / (bottom - top)
        hw = rx * (1 - taper * k)
        c.line([(cx - hw, y), (cx + hw, y)], w, '#3a3a3e')
        c.line([(cx - hw * .9, y - w * .3), (cx + hw * .2, y - w * .3)], w * .35, '#9a9aa0')


def stone_heap():
    c = Canvas(66, 40)
    r = random.Random(4)
    c.blob(33, 30, 31, 9, 0, ('#2b2a22', '#3a3a2c', '#4a4a36'), shift=.05)
    rows = ((33, 8, 4), (26, 13, 5), (34, 18, 6), (22, 22, 6), (44, 22, 6), (14, 28, 5), (52, 28, 5))
    placed = []
    for cy_base, (cx, cy, n) in enumerate(rows):
        for i in range(n):
            x = cx + (i - n / 2) * 7.5 + r.random() * 3
            y = cy + r.random() * 3 + (cy_base > 3) * 2
            if not 4 < x < 62:
                continue
            placed.append((y, x))
    for y, x in sorted(placed):
        stone(c, x, y + 4, 4.4 + r.random() * 2, 3.2 + r.random() * 1.4, r, int(r.random() * 3))
    # Lichen and a few grass blades growing out of the gaps
    for _ in range(12):
        c.disc(8 + r.random() * 50, 8 + r.random() * 24, .7, r.choice(('#b9b46a', '#d6d39a', '#8aa05a')))
    for x in (6, 11, 57, 61, 30):
        c.line([(x, 38), (x + r.random() * 2 - 1, 31 - r.random() * 4)], .9, '#6f8c3c')
    finish(c, 'stone-heap')


def hay_stack():
    """Heuschober: hay combed down around a pole, sunlit on the left, damp and dark at the foot."""
    c = Canvas(56, 70)
    r = random.Random(9)
    c.blob(28, 65, 26, 4.2, 0, ('#1e2418', '#2a3220', '#344028'), shift=.03)
    c.line([(28, 1), (28, 22)], 2.6, '#3a2410')
    c.line([(27.4, 1), (27.4, 20)], 1.1, '#a07c4c')
    hay = ('#4a3a14', '#6a5420', '#8c7230', '#ae9240', '#ccb256', '#e2ce78', '#f4e8a8')

    def half(t):
        """Half width at height t: 0 at the peak, 1 at the ground; belly low, drawn in at the foot."""
        return 24 * math.sin(min(1, t * 1.12 + .06) * math.pi / 2) ** .8 * (1 - max(0, t - .86) * .9)

    top, foot = 10, 65
    side = [(half(k / 24), top + (foot - top) * k / 24) for k in range(25)]
    c.poly([(28 - w - .4, y) for w, y in side] + [(28 + w + .4, y) for w, y in reversed(side)], hexc(hay[0]))
    # Each wisp follows the slope from the peak outward; light falls from the upper left.
    wisps = []
    for _ in range(1100):
        t, u = r.random() ** .8, r.uniform(-1, 1)
        t1 = min(1, t + r.uniform(.05, .11))
        # Combed in three layers: the lower edge of each lies in shade.
        layer = (t * 3.1) % 1
        b = .62 - u * .34 - t * .2 - (layer > .82) * .3 + (layer < .2) * .14 + r.uniform(-.13, .13)
        wisps.append((t, 28 + u * half(t), top + (foot - top) * t, 28 + u * half(t1) + r.uniform(-.5, .5), top + (foot - top) * t1, b))
    for t, xa, ya, xb, yb, b in sorted(wisps):
        c.line([(xa, ya), (xb, yb)], .85, hay[max(0, min(6, int(b * 7)))])
    # Loose straw: a tuft at the pole, ends sticking out at the sides and lying round the foot
    for k in range(9):
        c.line([(28, 14), (28 + (k - 4) * 1.5, 7 + abs(k - 4) * 1.2)], .8, hay[3 + k % 3])
    for _ in range(26):
        t = r.uniform(.3, .95)
        d = r.choice((-1, 1))
        x, y = 28 + d * half(t), top + (foot - top) * t
        c.line([(x - d, y), (x + d * r.uniform(.6, 2.2), y + r.uniform(1, 3))], .8, r.choice(hay[2:5]))
    for _ in range(30):
        x = 28 + r.uniform(-25, 25)
        y = 65 + r.uniform(-1, 2.4)
        c.line([(x, y), (x + r.uniform(-3, 3), y + r.uniform(-1, 1))], .7, r.choice(hay[2:6]))
    finish(c, 'hay-stack')


def apple_bins():
    """Wooden harvest bins in 3/4 view, two below and one on top, the top one heaped with apples."""
    c = Canvas(100, 76)
    r = random.Random(13)
    c.blob(48, 70, 46, 6, 0, ('#22231a', '#2e3022', '#3a3c2a'), shift=.03)
    wood = ('#5a3a1c', '#8a6236', '#b8905c')
    dx, dy = 10, -7

    def bin_(x, y, w, h, apples=False):
        planks(c, [(x + w, y), (x + w + dx, y + dy), (x + w + dx, y + h + dy), (x + w, y + h)], 4,
               ('#3e2812', '#64482a', '#8a6a44'), r, vertical=False, grain=1)
        c.poly([(x, y), (x + dx, y + dy), (x + w + dx, y + dy), (x + w, y)], hexc('#2a1a0c'))
        if apples:
            for _ in range(40):
                u, v = r.random(), r.random()
                ax, ay = x + 2 + u * (w - 4) + v * dx * .8, y - 1 + v * dy * .8
                skin = r.choice((('#5e0f12', '#b3262a', '#ef6a5a'), ('#6a2a10', '#c8442a', '#f49a5a'),
                                 ('#4c5a16', '#8fae2c', '#d0e46a')))
                c.blob(ax, ay - 1.5, 2.5, 2.2, 0, skin, shift=.22)
                c.disc(ax - .7, ay - 2.4, .5, '#ffe8d0')
        else:
            c.poly([(x + 1.5, y - .5), (x + dx + 1, y + dy + .8), (x + w + dx - 1.5, y + dy + .8), (x + w - 1, y - .5)], hexc('#4a3018'))
        planks(c, [(x, y), (x + w, y), (x + w, y + h), (x, y + h)], 4, wood, r, vertical=False)
        for px in (x, x + w / 2 - 1.2, x + w - 2.4):
            rect(c, px, y - .5, px + 2.4, y + h + .5, '#5c3c1e')
            rect(c, px, y - .5, px + .8, y + h + .5, '#a07448')
        rect(c, x + 4, y + h - 6, x + 12, y + h - 3, '#e8e0c8')
        c.line([(x + 5, y + h - 4.5), (x + 11, y + h - 4.5)], .5, '#8a3a2a')

    bin_(4, 44, 40, 24)
    bin_(48, 44, 40, 24)
    bin_(24, 20, 40, 24, apples=True)
    for x, y in ((10, 70), (52, 71), (94, 66), (30, 72)):
        c.blob(x, y, 2.4, 2.1, 0, ('#5e0f12', '#b3262a', '#ef6a5a'), shift=.22)
    finish(c, 'apple-bins')


def hay_barn():
    """Heustadel in 3/4 view: crossed larch logs on a dry-stone base, hay showing in the gable."""
    c = Canvas(156, 144)
    r = random.Random(21)
    c.blob(76, 136, 74, 7, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    dx, dy = 48, -24
    x0, x1, ground, base, eave, apex = 12, 94, 136, 110, 60, 22
    xm = (x0 + x1) / 2
    stones = (('#3e3a34', '#6e6a60', '#9a968a'), ('#463e34', '#76685a', '#a2927e'))

    masonry(c, [(x1, base), (x1 + dx, base + dy), (x1 + dx, ground + dy), (x1, ground)], 3, 6, r, stones, shaded=True)
    logs(c, [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, base + dy), (x1, base)], 8, ('#4a3220', '#7a5a3a', '#a68660'), r)
    masonry(c, [(x0, base), (x1, base), (x1, ground), (x0, ground)], 3, 9, r, stones)
    logs(c, [(x0, eave), (x1, eave), (x1, base), (x0, base)], 8, ('#4a3220', '#7a5a3a', '#a68660'), r)
    # Log heads where the walls cross at the front corners.
    for i in range(8):
        y = eave + (base - eave) * (i + .5) / 8
        log_head(c, x0 - 2, y, 3.4, r)
        log_head(c, x1 + 1, y, 3.4, r)
    # Gable of upright boards, with a gap under the ridge stuffed with hay.
    gable_planks(c, xm, apex, x0, x1, eave, 11, ('#4a3220', '#7a5a3a', '#a68660'), r)
    c.poly([(xm - 12, eave - 8), (xm + 12, eave - 8), (xm + 6, apex + 14), (xm - 6, apex + 14)], hexc('#2a1c10'))
    for _ in range(60):
        x, y = xm - 11 + r.random() * 22, eave - 22 + r.random() * 16
        c.line([(x, y), (x + r.uniform(-3, 3), y + r.uniform(2, 5))], .6, r.choice(('#e8d27e', '#c4a74c', '#a88a3a')))
    # Big double door in the log wall, a low dark opening in the stone base.
    planks(c, [(xm - 15, 72), (xm + 15, 72), (xm + 15, base), (xm - 15, base)], 6, ('#3e2814', '#6a4a2a', '#9a7448'), r)
    c.line([(xm, 72), (xm, base)], 1, '#24140a')
    for y in (78, 102):
        c.line([(xm - 14, y), (xm + 14, y)], 1.2, '#2a2a2a')
    c.line([(xm - 14, 102), (xm - 2, 78)], 1.2, '#3e2814')
    c.line([(xm + 14, 102), (xm + 2, 78)], 1.2, '#3e2814')
    c.poly([(xm - 10, ground), (xm - 10, 118), (xm + 10, 118), (xm + 10, ground)], hexc('#14100c'))
    rect(c, xm - 11, 116, xm + 11, 118.5, '#5c3f22')
    for _ in range(14):
        x = xm - 9 + r.random() * 18
        c.line([(x, ground - 1), (x + r.uniform(-2, 2), ground - 4)], .6, '#c4a74c')
    # Roof: weathered larch shingles, the gable edged with a bargeboard.
    ov = 8
    ridge0, ridge1 = (xm, apex - 6), (xm + dx, apex - 6 + dy)
    eave0 = (x1 + ov, eave + ov * .7)
    shingles(c, [ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0], 10, 11, ('#3a3028', '#6e5a48', '#9c8670'), r, moss=.18)
    c.poly([(x0 - ov, eave + ov * .7), ridge0, (ridge0[0], ridge0[1] + 5), (x0 - ov + 4, eave + ov * .7 + 1)], hexc('#3a2a1c'))
    for a, b in (((x0 - ov, eave + ov * .7), ridge0), (ridge0, eave0)):
        c.line([a, b], 3.4, '#3e2814')
        c.line([(a[0], a[1] - 1), (b[0], b[1] - 1)], 1.4, '#9a7a56')
    # Nettles and grass along the foot of the wall.
    for _ in range(26):
        x = x0 + r.random() * (x1 + dx - x0)
        y = ground - max(0, x - x1) * .5
        c.line([(x, y + 1), (x + r.uniform(-1.5, 1.5), y - r.uniform(3, 7))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'hay-barn')


def wayside_shrine():
    """A Bildstock: whitewashed pillar, shingled cap, a painted Madonna lit by a candle."""
    c = Canvas(38, 88)
    r = random.Random(5)
    c.blob(19, 84, 16, 3.5, 0, ('#22231a', '#2e3022', '#3a3c2a'), shift=.03)
    for i, (x, y) in enumerate(((10, 80), (19, 81), (28, 80))):
        stone(c, x, y, 6, 3.4, r, i)
    rect(c, 10, 32, 28, 77, '#c8c0aa')
    dabs(c, 19, 55, 9, 22, 340, ('#8a8270', '#a8a08c', '#c8c0aa', '#e0dac6', '#f0ecdc'), r, length=1.4, width=.6, blob=True)
    rect(c, 24, 32, 28, 77, '#8a826e')
    dabs(c, 26, 55, 2, 22, 60, ('#6a6252', '#7a7260', '#8a826e', '#9a927c'), r, length=1.2, width=.5, blob=True)
    for _ in range(5):
        c.blob(12 + r.random() * 12, 46 + r.random() * 28, 1.6, 1, 0, ('#7a7262', '#948c78', '#aaa28e'), shift=.2)
    # Niche: a painted Madonna in blue, a gold halo, the candle at her feet
    rect(c, 9, 16, 29, 34, '#5a5246')
    rect(c, 11, 18, 27, 33, '#1e2a40')
    c.disc(19, 21.5, 3.2, '#c8a040')
    c.disc(19, 22, 2.1, '#e0b88a')
    c.poly([(15, 25), (23, 25), (24.5, 33), (13.5, 33)], hexc('#2a4a8a'))
    c.poly([(15, 25), (19, 25), (18, 33), (13.5, 33)], hexc('#4a72b8'))
    c.line([(19, 26), (19, 32)], .5, '#d8c890')
    rect(c, 23.5, 29, 25.5, 33, '#efe4c8')
    c.disc(24.5, 28, 1.3, '#ffb84a')
    c.disc(24.5, 27.5, .7, '#fff4c0')
    rect(c, 8, 33, 30, 35, '#6a6252')
    rect(c, 8, 33, 30, 33.6, '#a8a08c')
    # Shingled cap with a little cross
    shingles(c, [(19, 3), (19.2, 3), (34, 18), (4, 18)], 3, 6, ('#3a3028', '#6e5a48', '#9c8670'), r, moss=.15)
    c.line([(4, 18), (19, 3), (34, 18)], 1.6, '#3e2814')
    c.line([(5, 17.4), (19, 3.6)], .6, '#c89a62')
    c.line([(19, 3), (19, -1)], .8, '#c8a64a')
    c.line([(17.6, .6), (20.4, .6)], .8, '#c8a64a')
    for x in (10, 28):
        leaf(c, x, 76, 7, 3, math.radians(-100 + (x - 19) * 2), ('#2f4d1e', '#4b7a2e', '#79a24c'))
        c.blob(x, 69, 1.8, 1.6, 0, ('#7a1018', '#d8343a', '#ff7a70'), shift=.25)
        c.disc(x + 1.6, 70.6, 1.1, '#f2c84a')
    finish(c, 'wayside-shrine')


def water_trough():
    """A Brunnen: a hollowed larch trunk in bark, fed by a pipe on a post, the water spilling over."""
    c = Canvas(86, 58)
    r = random.Random(17)
    c.blob(42, 52, 40, 5, 0, ('#1d2019', '#272b21', '#313629'), shift=.03)
    c.blob(30, 52, 13, 2.6, 0, ('#22302a', '#2e4238', '#3a5244'), shift=.05)
    # Spout post with a little shingle cap and an iron pipe
    planks(c, [(64, 8), (72, 8), (72, 46), (64, 46)], 2, ('#4a2e18', '#8a5a32', '#c08a52'), r)
    c.poly([(61, 9), (68, 2), (75, 9)], hexc('#3a2a1c'))
    c.poly([(62.5, 8.5), (68, 3.4), (73.5, 8.5)], hexc('#6e5a48'))
    c.line([(62.5, 8.5), (68, 3.4)], .6, '#9c8670')
    c.line([(54, 17.5), (65, 17.5)], 2.4, '#3a3a3e')
    c.line([(54, 16.8), (65, 16.8)], .7, '#a3a8aa')
    c.line([(54.6, 19), (54.4, 31)], 1, '#7ab8d0')
    c.line([(55.1, 19.5), (55, 30)], .4, '#e4f6fc')
    for x in (14, 56):
        rect(c, x, 42, x + 5, 52, '#3e2a18')
        rect(c, x, 42, x + 1.4, 52, '#7a5634')
    # The trunk: bark outside, pale worked wood at the rim, water inside
    c.blob(40, 39, 36, 9.5, 0, ('#2a1a0c', '#4a3220', '#6a4a2e'), shift=.1)
    dabs(c, 40, 41, 34, 7, 380, ('#24160a', '#3a2614', '#5a3e24', '#7a5a36', '#9a7a50'), r, length=2.6, width=.6, angle=0)
    c.blob(40, 32.5, 32, 6, 0, ('#6a4a2a', '#a8804e', '#d0aa72'), shift=.1)
    c.blob(40, 32.6, 29.5, 4.6, 0, ('#1e3a40', '#2e5a62', '#4a8088'), shift=.1)
    c.blob(36, 31.6, 18, 2.2, 0, ('#4a8088', '#6aa2a6', '#a8d4d8'), shift=.2)
    for _ in range(7):
        x = 16 + r.random() * 48
        c.line([(x, 32), (x + 3, 32)], .45, '#e4f6fc')
    for x, d in ((5, -1), (75, 1)):
        c.blob(x, 38, 4.4, 7.4, 0, ('#5a3e22', '#a8804e', '#d0aa72'), shift=.1)
        for k in (2.2, 4.2):
            c.line([(x - k * .5, 38 - k), (x + k * .5, 38 + k * .6)], .4, '#7a5634')
    c.line([(6, 33), (6, 40)], .8, '#9fd0e6')  # spill over the rim
    for _ in range(14):
        c.disc(8 + r.random() * 68, 43 + r.random() * 5, .8, r.choice(('#4f7a2e', '#6b9a3a', '#86b04a')))
    finish(c, 'water-trough')


def ant_mound():
    """A red wood ant mound heaped against an old spruce stump: a dome of needles and twig bits,
    entrances near the foot, ants swarming the sunny side and trailing off into the grass."""
    sp = Sprite(82, 60, seed=29)
    r = random.Random(29)
    needles = ('#2a160a', '#421f10', '#5e2e18', '#7a4222', '#96582e', '#b47440', '#cc9058')
    sp.shade(sp.mask().ellipse(42, 53, 39, 6), ('#1a2014', '#222a1a', '#2a3420'), radius=2, flat=1, ink=False)
    # The stump behind: bark sides and a cut top with growth rings
    stump = sp.mask().poly([(6, 20), (25, 20), (26, 47), (5, 47)]).ellipse(15.5, 20, 10, 4)
    sp.shade(stump, ('#2a2018', '#3e3024', '#5a4634', '#76604a'), radius=3, texture=.12)
    sp.strokes(stump.get(), 40, 6, math.pi / 2, .08, dark=.7, light=1.15)
    top = sp.shade(sp.mask().ellipse(15.5, 19.5, 9, 3.4), ('#6a4a2a', '#9a7448', '#c09a68'), radius=1.5, flat=.6)
    for rr in (6, 3.4):
        m = sp.mask().ellipse(15.5, 19.5, rr, rr * .38).get() & ~sp.mask().ellipse(15.5, 19.5, rr - .9, rr * .38 - .5).get()
        sp.paint(m, '#7a5434')
    # The dome of needles
    rim = curve((12, 51), (24, 20), (46, 11), 16) + curve((46, 11), (66, 17), (80, 51), 16)[1:]
    rr = random.Random(5)
    dome = sp.mask().poly([(x + rr.uniform(-.6, .6), y + rr.uniform(-.8, .8)) for x, y in rim])
    dome.poly([(0, 51), (82, 51), (82, 60), (0, 60)], on=False)
    d = sp.shade(dome, needles, radius=9, texture=.14, dither=.3)
    sp.strokes(d, 700, 2, None, 0, dark=.8, light=1.18)
    # Twigs and a spruce cone caught in the heap
    for _ in range(10):
        x, y = 20 + r.random() * 50, 22 + r.random() * 26
        if not d[int(y), int(x)]:
            continue
        a = r.uniform(-.5, .5) + (math.pi if r.random() < .5 else 0)
        ln = 5 + r.random() * 6
        sp.shade(sp.mask().line([(x, y), (x + math.cos(a) * ln, y + math.sin(a) * ln * .5)], 1.2),
                 ('#4a3a2a', '#7a6a54', '#a8987a'), radius=.8)
    sp.shade(sp.mask().ellipse(58, 34, 3.4, 2), ('#4a2a14', '#7a4a24', '#a86a38'), radius=1.2)
    # Entrances: dark holes near the foot and one higher up
    for x, y in ((28, 46), (40, 48), (55, 47.5), (64, 44), (47, 33)):
        sp.paint(sp.mask().ellipse(x, y, 1.8, 1.2), '#140a04')
    # Ants: on the sunny side of the dome and in two trails through the grass
    def ant(x, y):
        sp.pixel(x, y, '#140804')
        sp.pixel(x + 1, y, '#7a2410')
    for _ in range(16):
        x, y = 24 + r.random() * 30, 18 + r.random() * 24
        if d[int(y), int(x)]:
            ant(x, y)
    for k in range(5):
        ant(71 + k * 2.4, 50 + k * 1.4 + r.uniform(-.5, .5))
        ant(15 - k * 2.6, 50 + k * 1.3 + r.uniform(-.5, .5))
    for _ in range(26):
        x = 4 + r.random() * 74
        h = 2 + r.random() * 4
        for k in range(int(h)):
            sp.pixel(x + (k * .3 if x > 40 else -k * .3), 52 - k, r.choice(('#3e5e24', '#5a7a30', '#7a9a44')))
    sp.export(OUT / 'ant-mound.png')


def wayside_cross():
    """A Wegkreuz of weathered larch under a little shingle roof, a carved figure, a wreath of dry flowers."""
    c = Canvas(46, 100)
    r = random.Random(31)
    c.blob(23, 96, 16, 3.5, 0, ('#1f2019', '#2a2c22', '#34372a'), shift=.03)
    for i, (x, y) in enumerate(((15, 92), (23, 93), (31, 92), (19, 88), (28, 88))):
        stone(c, x, y, 5, 3.2, r, i)
    pole(c, 23, 90, 23, 22, 5.4, ('#4a2e18', '#8a5a32', '#c08a52'), r, grain=8)
    pole(c, 8, 37, 38, 37, 4.6, ('#4a2e18', '#8a5a32', '#c08a52'), r, grain=6)
    # Carved corpus in pale wood
    c.disc(23, 41, 1.9, '#e0c8a0')
    c.line([(23, 43), (23, 53)], 2, '#d0b48a')
    c.line([(22.4, 43), (22.4, 53)], .6, '#f0dcb8')
    c.line([(13, 38.5), (33, 38.5)], 1.1, '#d0b48a')
    c.line([(23, 53), (22.5, 59)], 1.2, '#c0a47a')
    c.poly([(21, 50), (25, 50), (24.5, 53), (21.5, 53)], hexc('#f0e8d0'))
    # Shingled roof over the cross, with a pale bargeboard
    shingles(c, [(23, 13), (23.2, 13), (39, 27), (7, 27)], 3, 6, ('#3a3028', '#6e5a48', '#9c8670'), r, moss=.15)
    c.line([(7, 27), (23, 13), (39, 27)], 1.8, '#3e2814')
    c.line([(8, 26.2), (23, 13.6)], .7, '#c89a62')
    # Wreath of dry flowers and ribbon
    for a in range(14):
        t = a / 14 * math.tau
        c.blob(23 + math.cos(t) * 4.4, 66 + math.sin(t) * 3.2, 1.3, 1.1, t, r.choice((('#6a2a10', '#b85a2a', '#e08a4a'), ('#7a5a10', '#e0a84a', '#f8d88a'), ('#3a4a1a', '#7a8a3a', '#a8b45a'), ('#6a1010', '#c8402a', '#f07a5a'))), shift=.2)
    c.line([(23, 69), (21, 75)], .8, '#c8302a')
    c.line([(23, 69), (25.5, 74)], .8, '#c8302a')
    finish(c, 'wayside-cross')


def moor_pool():
    """A Moorauge: dark still water ringed by sphagnum, the painted cattails standing at both ends."""
    c = Canvas(98, 34)
    r = random.Random(41)

    def ragged(rx, ry, amp, y=17):
        return [(49 + math.cos(t) * rx * k, y + math.sin(t) * ry * k)
                for t, k in ((i / 40 * math.tau, 1 + r.uniform(-amp, amp)) for i in range(40))]

    c.poly(ragged(47, 15, .03), hexc('#2c3a1a'))
    # Moss in round cushions, larger towards us, green to rust
    cushions = sorted((17 + math.sin(t) * 12.6 + r.uniform(-1.6, 1.6), 49 + math.cos(t) * 41.5 + r.uniform(-3, 3))
                      for t in (i / 130 * math.tau for i in range(130)))
    for y, x in cushions:
        size = 1.5 + y * .035 + r.uniform(-.3, .4)
        c.blob(x, min(y, 30), size * 1.7, size, 0, r.choice((
            ('#33461c', '#58752c', '#8caa48'), ('#33461c', '#4e6a28', '#7a963c'), ('#3e4a1c', '#7a8836', '#b4b85a'),
            ('#4a3a1c', '#80602c', '#a8864a'))), shift=.2)
    c.poly(ragged(36, 9.6, .035, 16.6), hexc('#0a0f0e'))
    c.poly([(x, y + 1.6) for x, y in ragged(33.6, 8, .03, 16.4)], hexc('#15211f'))
    # The sky lies on the far half: a few flat bands, broken up
    for y, x0, x1, col in ((11.5, 30, 62, '#2e444a'), (13.5, 26, 54, '#3c565c'), (13.5, 60, 70, '#2e444a'), (15.5, 32, 48, '#5c7c82'), (17.5, 37, 57, '#2e444a')):
        c.line([(x0, y), (x1, y)], 1, col)
    c.line([(35, 14.5), (43, 14.5)], 1, '#a8c4c8')
    # Two birch leaves afloat, cotton grass at the near edge
    for x, y in ((63, 19.5), (56, 22)):
        c.blob(x, y, 1.8, 1, .3, ('#8a6a1a', '#c8a83a', '#ecd46a'), shift=.15)
    for x, y in ((36, 27), (40, 29), (62, 28)):
        c.line([(x, y), (x + .6, y - 7)], .8, '#8a9a4a')
        c.blob(x + .8, y - 8, 1.6, 1.4, 0, ('#a8a498', '#e4e0d4', '#ffffff'), shift=.15)
    pool = finish(c, '', save=False)
    reeds = sprite('cattails')
    out = Image.new('RGBA', (pool.width + 14, pool.height + 40))
    out.alpha_composite(reeds.transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize((42, 51), Image.Resampling.NEAREST), (out.width - 46, 0))
    out.alpha_composite(pool, (7, 38))
    out.alpha_composite(reeds.resize((42, 51), Image.Resampling.NEAREST), (0, 8))
    save(out, 'moor-pool')



def driftwood():
    """Bleached wood the Wildbach left on the gravel: a barkless trunk with its root fan, branches against it."""
    c = Canvas(96, 46)
    r = random.Random(47)
    c.blob(48, 38, 45, 6.5, 0, ('#4a4842', '#6a6860', '#8a877c'), shift=.04)
    for i in range(20):
        stone(c, 6 + r.random() * 84, 34 + r.random() * 8, 2.4 + r.random() * 2, 1.7, r, i)
    bone = ('#5a5448', '#8a8272', '#b8b0a0', '#d8d0bc', '#f0e8d4')
    for _ in range(9):
        x = 14 + r.random() * 62
        ang = r.uniform(-.6, .6) + (math.pi if r.random() < .5 else 0)
        ln = 10 + r.random() * 16
        pole(c, x, 31, x + math.cos(ang) * ln, 31 + math.sin(ang) * ln * .45 - 3, 1.4 + r.random() * 1.2,
             ('#6a6458', '#a8a090', '#e0d8c4'), r, grain=1)
    pole(c, 10, 29, 78, 22, 7, ('#6a6458', '#b0a894', '#e8e0cc'), r, grain=14)
    for a in range(9):
        t = math.radians(-70 + a * 18)
        ln = 8 + r.random() * 6
        c.line([(80, 22), (80 + math.cos(t) * ln * .7, 22 + math.sin(t) * ln)], 1.4, '#5a5448')
        c.line([(80, 22), (80 + math.cos(t) * ln * .7, 22 + math.sin(t) * ln)], .9, r.choice(bone[2:]))
    c.blob(80, 22, 4, 5, 0, ('#6a6458', '#b8b0a0', '#dcd4c0'), shift=.2)
    for _ in range(12):
        x = 14 + r.random() * 62
        c.disc(x, 22 + (78 - x) / 68 * 7 + r.uniform(-1, 1), .6, '#4a4438')
    finish(c, 'driftwood')


def stone_cairn():
    c = Canvas(30, 52)
    r = random.Random(53)
    c.blob(15, 48, 13, 3, 0, ('#3a3a34', '#4a4a42', '#5a5a50'), shift=.04)
    y = 45
    for i, (rx, ry) in enumerate(((11, 5), (9, 4.6), (8, 4.2), (6.5, 3.8), (5.5, 3.4), (4.4, 3), (3.4, 2.6))):
        stone(c, 15 + r.random() * 2 - 1, y, rx, ry, r, i)
        y -= ry * 1.55
    c.disc(10, 40, .7, '#c8c46a')
    c.disc(19, 30, .7, '#d6d39a')
    finish(c, 'stone-cairn')


def rock_outcrop():
    """Warm porphyry: a huddle of split boulders, broken flat on top, with lichen and a sunning lizard."""
    c = Canvas(100, 60)
    r = random.Random(59)
    c.blob(50, 54, 47, 5, 0, ('#2c2a20', '#3a3828', '#4a4632'), shift=.03)
    ink, dark, low, mid, light, pale = '#2a1c18', '#4e3830', '#6c4e44', '#8c675a', '#ae8877', '#d4b4a2'

    def rock(outline, top, planes, cracks=()):
        """Silhouette in shade; planes are (polygon, tone); the top facet last, with its lit front edge."""
        c.poly(outline, hexc(dark))
        for pts, col in planes:
            c.poly(pts, hexc(col))
        for pts, col in planes:
            clipped(c, pts, lambda layer, pts=pts, col=col: [
                layer.line([(x, y), (x + r.uniform(-.8, .8), y + r.uniform(1.5, 4))], .8, mix(col, r.choice((dark, pale)), .22))
                for x, y in ((r.uniform(min(p[0] for p in pts), max(p[0] for p in pts)), r.uniform(min(p[1] for p in pts), max(p[1] for p in pts)))
                             for _ in range(26))])
        c.poly(top, hexc(light))
        clipped(c, top, lambda layer: [layer.line([(x, y), (x + 3, y - .6)], .8, r.choice((pale, mid, light)))
                                       for x, y in ((r.uniform(5, 95), r.uniform(8, 48)) for _ in range(420))])
        for pts in cracks:
            c.line(pts, 1, ink)
            c.line([(x + .9, y + .3) for x, y in pts], .5, light)

    # The big one at the back, leaning to the right
    rock([(28, 54), (29, 38), (32, 25), (38, 15), (54, 10), (68, 13), (75, 21), (76, 36), (78, 54)],
         [(32, 25), (38, 15), (54, 10), (68, 13), (62, 20), (47, 23), (40, 27)],
         [([(29, 38), (32, 25), (40, 27), (42, 41), (38, 54), (28, 54)], light),
          ([(40, 27), (47, 23), (55, 39), (52, 54), (38, 54), (42, 41)], mid),
          ([(47, 23), (62, 20), (65, 36), (62, 54), (52, 54), (55, 39)], low),
          ([(62, 20), (68, 13), (75, 21), (76, 36), (78, 54), (62, 54), (65, 36)], dark)],
         [[(47, 24), (49, 32), (54, 39), (53, 47)], [(35, 34), (38, 37), (37, 43)], [(62, 21), (64, 29)]])
    # A long low one leaning on it from the left
    rock([(4, 54), (5, 44), (10, 35), (22, 31), (34, 34), (39, 43), (41, 54)],
         [(10, 35), (22, 31), (34, 34), (28, 39), (15, 41)],
         [([(4, 54), (5, 44), (10, 35), (15, 41), (17, 54)], light),
          ([(15, 41), (28, 39), (30, 47), (28, 54), (17, 54)], mid),
          ([(28, 39), (34, 34), (39, 43), (41, 54), (28, 54), (30, 47)], low)],
         [[(21, 41), (23, 46), (20, 51)]])
    # One on the right, split off and tilted
    rock([(62, 55), (63, 42), (70, 33), (84, 31), (93, 38), (96, 47), (95, 55)],
         [(63, 42), (70, 33), (84, 31), (93, 38), (82, 41), (72, 45)],
         [([(62, 55), (63, 42), (72, 45), (74, 55)], light),
          ([(72, 45), (82, 41), (85, 49), (84, 55), (74, 55)], mid),
          ([(82, 41), (93, 38), (96, 47), (95, 55), (84, 55), (85, 49)], low)],
         [[(78, 43), (79, 48), (77, 53)]])
    # A flake in front
    rock([(40, 56), (42, 49), (50, 45), (59, 48), (62, 56)], [(42, 49), (50, 45), (59, 48), (51, 51)],
         [([(40, 56), (42, 49), (51, 51), (51, 56)], light), ([(51, 51), (59, 48), (62, 56), (51, 56)], low)])
    for x, y in ((34, 55), (67, 56), (90, 56), (9, 55)):
        stone(c, x, y, r.uniform(2.6, 3.8), 2, r, 2)
    for x, y, k in ((12, 38, 0), (25, 34, 1), (34, 30, 0), (46, 34, 1), (66, 15, 0), (70, 38, 0), (87, 36, 1), (58, 27, 0), (79, 50, 1)):
        col = (('#9a701a', '#c8a444', '#e4cc74'), ('#6a7a42', '#98a86c', '#c4d09c'))[k]
        c.blob(x, y, 1.9, 1.2, 0, col, shift=.2)
        c.disc(x + 2.4, y + .8, .6, col[1])
    # Green lizard sunning on the flat top, tail over the edge
    c.line([(47, 18), (54, 15), (59, 16), (64, 19), (67, 18)], 1.6, '#3a5a1a')
    c.line([(47, 17.6), (54, 14.6), (59, 15.6)], 1.7, '#5a7a2a')
    c.line([(47, 18), (43.4, 19)], 2.2, '#5a7a2a')
    c.line([(46, 17.4), (54, 14.2), (58, 15)], .7, '#a8c858')
    for x, y in ((49, 19.6), (57, 18.4)):
        c.line([(x, y - 3), (x - 1.4, y)], .8, '#3a5a1a')
    c.disc(43.6, 18.5, .5, '#121008')
    for _ in range(20):
        x = 4 + r.random() * 92
        c.line([(x, 57), (x + r.uniform(-1.5, 1.5), 56 - r.uniform(2, 7))], .9, r.choice(('#a89a4a', '#6a8a3a', '#4e6e2e')))
    finish(c, 'rock-outcrop')


def prickly_pear():
    """Opuntia: fleshy pads in brush strokes, rows of pale areoles, ripe red fruit on the rims."""
    c = Canvas(44, 48)
    r = random.Random(61)
    c.blob(22, 44, 18, 3.5, 0, ('#2c2a1c', '#3a3826', '#4a4630'), shift=.03)
    pad = ('#1e3a1c', '#2c4a26', '#3e6a32', '#4a7a3a', '#6a9a4e', '#8ab866')
    for x, y, rx, ry, a in ((22, 34, 9, 11, 0), (12, 28, 7, 9, -.5), (32, 26, 7, 9, .45), (21, 16, 6, 8, .1),
                            (7, 16, 5, 7, -.7), (35, 13, 5, 6, .6)):
        c.blob(x, y, rx, ry, a, ('#1e3a1c', '#3e6a32', '#6a9a4e'), shift=.16)
        dabs(c, x, y, rx * .85, ry * .85, int(rx * ry * 2.2), pad, r, length=1.4, width=.6, blob=True)
        for k in range(int(rx * ry / 9)):
            t, d = r.random() * math.tau, math.sqrt(r.random()) * .75
            ax, ay = x + math.cos(t) * rx * d, y + math.sin(t) * ry * d
            c.disc(ax, ay, .55, '#e8e0b0')
            c.line([(ax, ay), (ax + r.uniform(-1.4, 1.4), ay - 1.2)], .3, '#f8f4e0')
    for x, y in ((19, 8), (24, 8.5), (33, 6), (5, 9), (38, 9)):
        c.blob(x, y, 2.1, 2.5, 0, ('#4a0a16', '#a82a3a', '#e8665e'), shift=.2)
        c.disc(x - .6, y - .9, .5, '#ffb0a0')
    finish(c, 'prickly-pear')


def juniper():
    """A low Wacholder: prickly blue-green tufts, frosted berries."""
    c = Canvas(42, 44)
    r = random.Random(67)
    c.blob(21, 40, 18, 3.5, 0, ('#1c2218', '#262e20', '#303a28'), shift=.03)
    c.blob(21, 27, 18, 13, 0, ('#12261e', '#1e3a30', '#2e5446'), shift=.1)
    c.blob(18, 17, 11, 9, 0, ('#16302a', '#24443a', '#36604e'), shift=.1)
    tufts = ('#142a22', '#1e3a30', '#2e5446', '#3e6a58', '#5a8a74', '#86b09a')
    dabs(c, 21, 28, 17, 12, 420, tufts, r, length=2.2, width=.5)
    dabs(c, 18, 17, 10, 8.5, 200, tufts, r, length=2, width=.5, lift=.08)
    for _ in range(16):
        x, y = 7 + r.random() * 28, 10 + r.random() * 24
        c.disc(x, y, 1.1, '#2a3460')
        c.disc(x - .3, y - .3, .7, r.choice(('#5a6aa0', '#7a8ab8')))
        c.disc(x - .5, y - .5, .3, '#c8d0e8')
    finish(c, 'juniper')


def root_plate():
    """A storm-felled spruce: the trunk lying along the ground, at its foot the root plate torn up
    on edge, an irregular wall of earth with the forest floor still on top, thick roots wandering
    out of it and snapped off at its rim, the pit in front where it stood."""
    sp = Sprite(128, 90, seed=71)
    r = random.Random(71)
    sp.shade(sp.mask().ellipse(64, 81, 62, 7), ('#1a1812', '#24211a', '#2e2a20'), radius=2, flat=1, ink=False)
    bark = ('#20160e', '#35281c', '#4c3a28', '#665038', '#80684a')
    # Trunk along the ground, thinning toward the broken top, a few branch stubs
    trunk = sp.mask().poly([(52, 58), (122, 64), (123, 74), (52, 80)])
    t = sp.shade(trunk, bark, radius=4, texture=.08)
    sp.strokes(t, 220, 8, math.atan2(6, 70), .05, dark=.68, light=1.22)
    for x, a in ((76, -1.9), (94, -1.2), (108, -2.2), (86, 1.4)):
        y = 60 + (x - 52) * .09 if a < 0 else 78 - (x - 52) * .05
        sp.shade(sp.mask().taper([(x, y), (x + math.cos(a) * 6, y + math.sin(a) * 6)], 2.4, 1.4), bark, radius=1)
    sp.shade(sp.mask().ellipse(122.5, 69, 3, 5.2), ('#6a5030', '#a8845a', '#d4b080', '#ecd2a4'), radius=2)
    for k in range(4):
        y = 65 + k * 2.6
        sp.shade(sp.mask().line([(123, y), (126.5, y + r.uniform(-1.5, 1.5))], .9), ('#8a6a44', '#c8a878', '#ecd8b0'), radius=.6)
    # Thickness of the plate where the trunk joins it
    sp.shade(sp.mask().poly([(56, 18), (66, 24), (70, 44), (66, 78), (56, 78)]), ('#140d08', '#22170e', '#302114', '#40301e'), radius=3, bias=-.12, texture=.1)
    # The face of the root plate: irregular, higher than it is deep, sunk into the ground
    face = sp.mask().poly(wobble(36, 44, 30, 34, .09, 17))
    face.poly([(0, 78), (128, 78), (128, 90), (0, 90)], on=False)
    plate = sp.shade(face, ('#1a110a', '#2c1e14', '#40301f', '#56422c', '#6e583a'), radius=8, flat=.3, bias=.1, texture=.12, dither=.4)
    for _ in range(60):
        x, y = 8 + r.random() * 56, 14 + r.random() * 62
        if plate[int(y), int(x)]:
            sp.shade(sp.mask().ellipse(x, y, 1.5 + r.random() * 2, 1 + r.random() * 1.2),
                     r.choice((('#24180f', '#382a1c', '#4c3a28'), ('#3a2a1c', '#56422c', '#76603e'))), radius=1, ink=False)
    for _ in range(6):
        x, y = 14 + r.random() * 44, 24 + r.random() * 46
        sp.shade(sp.mask().ellipse(x, y, 2.2 + r.random() * 1.8, 1.7 + r.random()), ('#3e3c36', '#6a675e', '#96927e', '#bcb8a4'), radius=1.4)
    roots = ('#3a2818', '#6a4e32', '#94744e', '#bc9c70')
    # Fine roots over the face, every which way
    ys, xs = np.nonzero(plate)
    for _ in range(26):
        k = r.randrange(len(xs))
        x, y = xs[k], ys[k]
        a = r.random() * math.tau
        pts = curve((x, y), (x + math.cos(a) * 4 + r.uniform(-3, 3), y + math.sin(a) * 4 + r.uniform(-3, 3)),
                    (x + math.cos(a) * 9, y + math.sin(a) * 9), 6)
        sp.shade(sp.mask().taper(pts, 1.3, .7), roots[1:], radius=.8)
    # A few thick roots surfacing low on the face and wandering out past the rim, each its own way
    for (x0, y0), (cx, cy), (x1, y1), w in (
            ((40, 60), (22, 58), (4, 40), 4.2), ((44, 56), (50, 34), (40, 9), 3.6), ((36, 64), (16, 72), (3, 64), 3.2),
            ((48, 62), (60, 50), (64, 30), 3.4), ((42, 58), (30, 36), (16, 16), 3), ((46, 66), (54, 70), (66, 62), 2.6)):
        sp.shade(sp.mask().taper(curve((x0, y0), (cx, cy), (x1, y1), 14), w, 1.1), roots, radius=1.3)
        sp.pixel(x1, y1, '#e0caa0')
    sp.shade(sp.mask().ellipse(44, 61, 5, 4), roots, radius=2)
    # Short snapped stubs here and there along the rim
    rim = [(10, 26), (26, 11), (58, 20), (66, 46), (6, 56), (60, 70), (20, 76)]
    for x, y in rim:
        a = math.atan2(y - 44, x - 36) + r.uniform(-.4, .4)
        ln = 3 + r.random() * 5
        tip = (x + math.cos(a) * ln, y + math.sin(a) * ln)
        sp.shade(sp.mask().taper([(x - math.cos(a) * 2, y - math.sin(a) * 2), tip], 2.2, 1.1), roots, radius=1)
        sp.pixel(*tip, '#e0caa0')
    # Forest floor on top: a mat of moss along the upper rim, drooping over, with grass and bilberry
    tops = np.where(plate.any(axis=0), plate.argmax(axis=0), -1)
    mat = np.zeros_like(plate)
    for x in range(sp.w):
        if tops[x] >= 0 and tops[x] < 30:
            depth = 4 + int(2 * math.sin(x * .8) + 1.5)
            mat[max(0, tops[x] - 2):tops[x] + depth, x] = True
    sp.shade(mat, ('#1e3414', '#2e4a1c', '#466a26', '#628a34', '#84a848'), radius=2, texture=.12)
    for x in range(sp.w):
        if 0 <= tops[x] < 30:
            for k in range(int(1 + r.random() * 4)):
                sp.pixel(x + k * r.uniform(-.4, .4), tops[x] - 3 - k, r.choice(('#466a26', '#628a34', '#84a848', '#a8b858')))
            if r.random() < .12:
                sp.paint(sp.mask().ellipse(x, tops[x] - 3, 1.1, 1.1), '#2a3a6a')
                sp.pixel(x - .4, tops[x] - 3.4, '#7a8ac8')
    # The pit in front, holding a little rainwater
    sp.shade(sp.mask().ellipse(34, 81, 30, 5), ('#0e0b08', '#1a1510', '#262018'), radius=2, flat=.5)
    sp.shade(sp.mask().ellipse(30, 81.5, 13, 2.2), ('#1e2e34', '#2e464e', '#4e6c74'), radius=1.5, ink=False)
    sp.paint(sp.mask().line([(23, 81), (31, 81)], .8), '#8ab0b8')
    sp.export(OUT / 'root-plate.png')


def foxglove():
    """A Fingerhut spire: a rosette of downy leaves, nodding purple bells spotted inside, buds at the tip."""
    c = Canvas(24, 50)
    r = random.Random(73)
    for x, a, ln in ((6, -150, 11), (18, -30, 11), (9, -120, 10), (15, -60, 10), (12, -95, 8)):
        leaf(c, 12, 47, ln, 4, math.radians(a), ('#2a4420', '#4a6a32', '#7a9a58'))
    pole(c, 12, 46, 12, 5, 1.2, ('#2e4a20', '#4a6a2e', '#6a8a48'), r, grain=0)
    for i in range(11):
        y = 10 + i * 3.3
        side = -1 if i % 2 else 1
        bx = 12 + side * 2.6
        c.blob(bx, y, 2.6, 2, side * .3, ('#4a1040', '#a03a7a', '#e08ab8'), shift=.22)
        c.blob(bx + side * 1.6, y + .8, 1.2, 1.1, 0, ('#5a1a4a', '#d88ab8', '#f8d8e8'), shift=.1)
        c.disc(bx + side * 1.6, y + .9, .35, '#5a1030')
    for y in (4.5, 7):
        c.blob(12 + (y - 6), y, 1.3, 1.6, 0, ('#3a4a20', '#6a8a3a', '#9ab85a'), shift=.2)
    finish(c, 'foxglove')


COW_COAT = ('#2c130c', '#4a2012', '#692f19', '#864224', '#a25935', '#bd764f')
COW_WHITE = ('#8c8478', '#b6ada0', '#d8d0c2', '#efe9de', '#fbf8f1')
COW_HOOF = ('#14100c', '#2a221a', '#463a2e')


def cow_head(sp, ox, oy, eyes):
    """The Pinzgauer's head, poll at the origin, facing right: broad brow, long nose, pale muzzle ring."""
    horn = ('#7a6a4c', '#bfae84', '#ece2c4')

    def at(pts):
        return [(ox + x, oy + y) for x, y in pts]

    # Far ear and far horn
    sp.shade(sp.mask().poly(at([(11, 4), (17, .5), (20.5, 2.5), (18, 6), (13, 7.5)])), COW_COAT, radius=1.5, bias=-.2)
    sp.shade(sp.mask().taper(at(curve((10, 1.5), (17, -1.5), (15, -9))), 2.6, 1.1), horn, radius=1.2, bias=-.15)
    head = sp.mask().poly(at([(0, 6), (3, 1.5), (8, 0), (12, 1.5), (14.5, 6), (16, 13), (19, 21), (22, 26), (22.5, 30.5),
                              (19.5, 33.5), (13.5, 33), (9.5, 28), (5.5, 23.5), (1.5, 19), (-1, 12)]))
    sp.shade(head, COW_COAT, radius=4, bias=.05, texture=.03)
    # Cheekbone and the long bridge of the nose catch the light
    sp.shade(sp.mask().poly(at([(7, 3), (11, 3.5), (13.5, 10), (16, 19), (13.5, 20), (10, 12)])).get() & head.get(), COW_COAT[3:], radius=2, ink=False)
    sp.shade(sp.mask().ellipse(ox + 4.5, oy + 17, 4, 4.6).get() & head.get(), COW_COAT[2:5], radius=2.5, ink=False)
    muzzle = sp.mask().ellipse(ox + 17.6, oy + 29, 5.6, 4.6).get() & head.get()
    sp.shade(muzzle, ('#8a7464', '#bda592', '#e2d0be'), radius=2, ink=False)
    nose = sp.mask().ellipse(ox + 19, oy + 28.4, 3.8, 3).get() & head.get()
    sp.shade(nose, ('#4a2c26', '#74483e', '#9a6a5c'), radius=1.6, ink=False)
    for x, y in ((20, 27), (21, 28), (17, 28)):
        sp.pixel(ox + x, oy + y, '#1c0e0a')
    for x in range(14, 20):
        sp.pixel(ox + x, oy + 31.6 + (x > 17) * .6, '#5a4036')
    # Near horn curving up, near ear hanging back with its pale lining
    sp.shade(sp.mask().taper(at(curve((4, 2), (-4, -1.5), (-1, -9.5))), 3, 1.1), horn, radius=1.2)
    sp.pixel(ox - 1, oy - 10, '#3a2e22')
    sp.pixel(ox + 15, oy - 9, '#3a2e22')
    sp.shade(sp.mask().poly(at([(2.5, 5), (-3, 3), (-9, 5), (-11, 8.5), (-7, 10.5), (-1, 9.5)])), COW_COAT, radius=1.6, bias=.02)
    for x, y in ((-8, 8), (-7, 8), (-6, 8), (-5, 8), (-4, 7)):
        sp.pixel(ox + x, oy + y, '#c08a76')
    # A tuft between the horns
    for x, y in ((6, 1), (7, 2), (8, 1), (9, 3), (7, 4)):
        sp.pixel(ox + x, oy + y, COW_COAT[5])
    ex, ey = ox + 9, oy + 12
    if eyes == 'shut':
        for x, y in ((-2, 0), (-1, 1), (0, 1), (1, 1), (2, 0), (-1, 2), (1, 2)):
            sp.pixel(ex + x, ey + y, '#170906')
        for x in (-1, 0, 1):
            sp.pixel(ex + x, ey - 1, COW_COAT[5])
    else:  # half shut, long lashes: bored and beautiful
        for x in (-2, -1, 0, 1, 2):
            sp.pixel(ex + x, ey - 1, '#170906')
        for x, y in ((-3, -2), (3, -2), (3, -1), (-1, 0), (0, 0), (0, 1), (1, 0)):
            sp.pixel(ex + x, ey + y, '#170906')
        sp.pixel(ex - 1, ey, '#f2e6d4')
        sp.pixel(ex + 1, ey + 1, COW_COAT[4])


def cow_bell(sp, strap, x, y):
    sp.shade(sp.mask().line(strap, 2.2), ('#1e1208', '#3a2412', '#6a4424'), radius=1)
    sp.shade(sp.mask().poly([(x - 2.2, y - 3.6), (x + 2.2, y - 3.6), (x + 3.8, y + 3.4), (x - 3.8, y + 3.4)]), ('#5a3c14', '#a87a2e', '#d8a84a', '#f8e0a0'), radius=1.6)
    sp.pixel(x, y + 4, '#2a1a0a')
    sp.pixel(x - 1.6, y - 1, '#fff2c0')


def meadow_edge(sp, x0, x1, y, n, seed):
    r = random.Random(seed)
    for _ in range(n):
        x, h, lean = x0 + r.random() * (x1 - x0), 2 + r.random() * 4, r.choice((-.3, .3))
        for k in range(int(h)):
            sp.pixel(x + k * lean, y - k, r.choice(('#3e5e24', '#5a7a30', '#7a9a44')))


def sleeping_cow():
    """A Pinzgauer cow lying in the grass, head up, eyes shut: chestnut coat, the breed's white
    stripe along the back and tail, white belly, pale horns and a bell on a leather strap."""
    sp = Sprite(116, 70, seed=79)
    coat, white = COW_COAT, COW_WHITE
    sp.shade(sp.mask().ellipse(56, 62, 53, 6.5), ('#1a2014', '#222a1a', '#2a3420'), radius=2, flat=1, ink=False)
    # Tail round the haunch, white like the back stripe
    sp.shade(sp.mask().taper(curve((12, 30), (1, 44), (9, 58)), 2.8, 1.8), white, radius=1.5)
    sp.shade(sp.mask().ellipse(11, 59.5, 4, 2.6), white, radius=1.5, bias=-.1)
    # Trunk: hip bone, a dip at the loin, withers; it spreads where it rests on the ground
    outline = [(9, 40), (11, 30), (17, 24.5), (24, 22.5), (31, 25), (44, 26), (58, 25), (70, 21.5), (80, 22), (90, 32),
               (92, 46), (87, 56), (76, 61), (14, 61), (8, 53)]
    body = sp.mask().poly(outline).get()
    sp.shade(body, coat, radius=8, texture=.035)
    stripe = sp.mask().poly([(7, 44), (9, 29), (17, 22), (31, 22), (58, 22), (72, 19), (84, 21), (78, 26), (66, 29.5), (56, 32),
                             (44, 31), (36, 33.5), (28, 31), (20, 34), (15, 41), (14, 52), (8, 56)]).get() & body
    sp.shade(stripe, white, radius=5, ink=False, bias=.05)
    belly = sp.mask().poly([(42, 55), (52, 52.5), (64, 54), (74, 56), (76, 61.5), (40, 61.5)]).get() & body
    sp.shade(belly, white, radius=3, ink=False, bias=-.2)
    # Ribs, faintly
    for x in (50, 55, 60):
        for k in range(9):
            px, py = int(x + math.sin(k / 9 * math.pi) * 2), 36 + k
            sp.rgb[py, px] = sp.rgb[py, px] * .86
    # Hind leg: the thigh's big round, the shank folded forward, the cloven hoof
    sp.shade(sp.mask().poly([(17, 44), (24, 36.5), (34, 36), (42, 42), (46, 51), (43, 58), (34, 61), (20, 61), (15, 54)]), coat, radius=6, texture=.035)
    sp.shade(sp.mask().poly([(32, 55.5), (44, 54.5), (55, 57), (56, 61), (34, 61.5)]), coat, radius=2, bias=-.03)
    sp.shade(sp.mask().poly([(55, 57), (60.5, 58), (62, 61.5), (55, 61.5)]), COW_HOOF, radius=1.2)
    # Shoulder and the folded foreleg
    sp.shade(sp.mask().poly([(69, 36), (77, 32), (86, 38), (89, 50), (82, 58), (73, 55), (68, 46)]), coat, radius=5, bias=-.02, ink=False, texture=.035)
    sp.shade(sp.mask().poly([(74, 53), (84, 52), (97, 56.5), (98, 61), (78, 61.5)]), coat, radius=2.4)
    sp.shade(sp.mask().poly([(97, 57), (102.5, 58), (104, 61.5), (97, 61.5)]), COW_HOOF, radius=1.2)
    # Neck with its loose dewlap
    sp.shade(sp.mask().poly([(70, 25), (80, 18), (88, 13), (97, 24), (96, 36), (93, 46), (87, 53), (80, 49), (73, 38)]), coat, radius=5, ink=False, texture=.035)
    for x0, y0, x1, y1 in ((80, 30, 84, 44), (86, 34, 87, 48)):
        for k in range(12):
            px, py = int(x0 + (x1 - x0) * k / 12), int(y0 + (y1 - y0) * k / 12)
            sp.rgb[py, px] = sp.rgb[py, px] * .78
    cow_bell(sp, [(80, 23), (85, 35), (93, 42)], 91, 47)
    cow_head(sp, 88, 11, 'shut')
    meadow_edge(sp, 4, 110, 62, 40, 7)
    sp.export(OUT / 'sleeping-cow.png')


def standing_cow():
    """A Kuhdashian: the same Pinzgauer, standing about and looking good. Chestnut with the white
    back stripe and belly, horns up, lashes down, the bell hanging under the throat."""
    sp = Sprite(122, 88, seed=83)
    coat, white = COW_COAT, COW_WHITE
    ground = 82
    sp.shade(sp.mask().ellipse(56, ground + 1, 50, 4.6), ('#1a2014', '#222a1a', '#2a3420'), radius=2, flat=1, ink=False)

    def hind(x, far=False):
        b = -.26 if far else 0
        sp.shade(sp.mask().poly([(x - 7, 44), (x + 9, 46), (x + 6, 56), (x + 1.5, 61), (x + 2, 68), (x + 1.6, ground - 4), (x - 3.4, ground - 4),
                                 (x - 3.6, 68), (x - 5.6, 61), (x - 8, 54)]), coat, radius=2.6, bias=b)
        sp.shade(sp.mask().poly([(x - 3.6, ground - 4.4), (x + 2, ground - 4.4), (x + 3.6, ground), (x - 4, ground)]), COW_HOOF, radius=1, bias=b)

    def fore(x, far=False):
        b = -.26 if far else 0
        sp.shade(sp.mask().poly([(x - 5, 46), (x + 6, 46), (x + 4, 60), (x + 3.4, 65), (x + 2, 69), (x + 2, ground - 4), (x - 2.8, ground - 4),
                                 (x - 2.8, 69), (x - 3.6, 64)]), coat, radius=2.4, bias=b)
        sp.shade(sp.mask().poly([(x - 3, ground - 4.4), (x + 2.4, ground - 4.4), (x + 4, ground), (x - 3.2, ground)]), COW_HOOF, radius=1, bias=b)

    hind(35, True)
    fore(75, True)
    # Udder between the hind legs
    sp.shade(sp.mask().ellipse(42, 57, 7, 4.6), ('#a06258', '#cf9084', '#ecbcae'), radius=2.4)
    for x in (39, 44):
        sp.shade(sp.mask().line([(x, 60), (x, 63)], 1.8), ('#a06258', '#cf9084', '#ecbcae'), radius=1)
    # Trunk: tail head, hip bone, level back, withers, deep belly
    body = sp.mask().poly([(12, 30), (15, 24.5), (22, 21.5), (29, 23.5), (44, 24.5), (60, 24), (74, 20.5), (84, 22), (93, 32),
                           (94, 44), (89, 53), (78, 56.5), (62, 59), (48, 57), (38, 53), (26, 55), (15, 50), (11, 40)]).get()
    sp.shade(body, coat, radius=8, texture=.035)
    stripe = sp.mask().poly([(9, 46), (10, 28), (16, 20), (30, 20), (60, 20), (76, 17), (88, 21), (82, 25.5), (70, 28.5), (58, 31),
                             (46, 30), (36, 32), (28, 30), (21, 33), (17, 40), (17, 52), (10, 52)]).get() & body
    sp.shade(stripe, white, radius=5, ink=False, bias=.05)
    belly = sp.mask().poly([(38, 52), (50, 52.5), (64, 54), (80, 52), (88, 54), (80, 60), (40, 60)]).get() & body
    sp.shade(belly, white, radius=3, ink=False, bias=-.2)
    for x in (50, 55, 60):
        for k in range(10):
            px, py = int(x + math.sin(k / 10 * math.pi) * 2), 35 + k
            sp.rgb[py, px] = sp.rgb[py, px] * .86
    # Thigh and shoulder over the trunk, then the near legs growing out of them
    hind(24)
    thigh = sp.mask().poly([(15, 38), (22, 33), (32, 35), (36, 44), (33, 52), (27, 56), (18, 55), (14.5, 47)])
    sp.shade(thigh, coat, radius=6, ink=False, texture=.035)
    fore(84)
    sp.shade(sp.mask().poly([(74, 38), (82, 33), (91, 38), (92, 48), (88, 56), (79, 56), (74, 48)]), coat, radius=5, ink=False, texture=.035)
    # Tail hanging down with the white switch
    sp.shade(sp.mask().taper(curve((14, 25), (6, 34), (9, 56)), 2.6, 1.6), white, radius=1.4)
    sp.shade(sp.mask().poly([(7, 54), (11, 54), (12.5, 62), (10, 68), (7, 65), (5.8, 60)]), white, radius=1.6, bias=-.05)
    # Neck and dewlap, head
    sp.shade(sp.mask().poly([(74, 24), (84, 20), (94, 18), (103, 30), (102, 42), (97, 52), (89, 54), (80, 46), (75, 36)]), coat, radius=5, ink=False, texture=.035)
    for x0, y0, x1, y1 in ((85, 32, 89, 48), (91, 38, 92, 51)):
        for k in range(14):
            px, py = int(x0 + (x1 - x0) * k / 14), int(y0 + (y1 - y0) * k / 14)
            sp.rgb[py, px] = sp.rgb[py, px] * .78
    cow_bell(sp, [(85, 26), (90, 40), (98, 48)], 96, 54)
    cow_head(sp, 94, 17, 'lashes')
    meadow_edge(sp, 4, 112, ground, 44, 11)
    sp.export(OUT / 'standing-cow.png')


def hedgehog_skin():
    """What an eagle owl leaves of a hedgehog: the skin, turned inside out, spines down, licked clean."""
    sp = Sprite(46, 26, seed=97)
    cx, cy = 23, 14
    sp.shade(sp.mask().ellipse(cx, 20, 20, 3.8), ('#1a2014', '#222a1a', '#2a3420'), radius=2, flat=1, ink=False)
    # A dense brush of dark, pale-tipped spines all round the rim, splayed out flat.
    r = random.Random(5)
    for back in (True, False):
        dark, tips = sp.mask(), sp.mask()
        for k in range(84):
            a = (k + r.random() * .6) / 84 * math.tau
            if (math.sin(a) < 0) != back:
                continue
            ln = 6 + r.random() * 3.5
            x0, y0 = cx + math.cos(a) * 8, cy + math.sin(a) * 3.4
            x1, y1 = cx + math.cos(a) * (8 + ln), cy + math.sin(a) * (3.4 + ln * .42) + (1.2 if not back else -.4)
            xm, ym = x0 + (x1 - x0) * .72, y0 + (y1 - y0) * .72
            dark.line([(x0, y0), (xm, ym)], .9)
            tips.line([(xm, ym), (x1, y1)], .8)
        sp.shade(dark, ('#1a120a', '#2e2216', '#4a3826') if back else ('#22180e', '#3e2e1e', '#5e4a34'), radius=.8)
        sp.shade(tips, ('#8a7a60', '#c8b898', '#eee2cc'), radius=.6, ink=False)
    # The bowl: dry leathery underside of the skin, pale and creased, darker deep inside.
    sp.shade(sp.mask().ellipse(cx, cy, 9.4, 4.2), ('#7a5442', '#a87e66', '#cca488', '#e4c4a6'), radius=2.5)
    sp.shade(sp.mask().ellipse(cx + .5, cy - .3, 6.2, 2.4), ('#4a3024', '#6e4a36', '#8a6248'), radius=1.6, ink=False, bias=-.1)
    for x, y in ((19, 14), (21, 13), (26, 14), (27, 13)):
        sp.pixel(x, y, '#3a261a')
    sp.export(OUT / 'hedgehog-skin.png')


def marmot_burrow():
    """Bill Murmel's roof: a mound of dug-out scree and earth, the dark entrance, a lookout stone."""
    sp = Sprite(70, 38, seed=101)
    earth = ('#3a2618', '#5a3e26', '#7a5838', '#9a7a52', '#b89a6e')
    stone = ('#4a4a46', '#6e6c66', '#94918a', '#bcb8ae')
    sp.shade(sp.mask().ellipse(35, 33, 32, 4.2), ('#1a2014', '#222a1a', '#2a3420'), radius=2, flat=1, ink=False)
    mound = sp.mask().ellipse(35, 27, 30, 9).ellipse(30, 23, 16, 8).ellipse(44, 25, 13, 6.5)
    mound.poly([(0, 33), (70, 33), (70, 38), (0, 38)], on=False)
    sp.shade(mound, earth, radius=5, texture=.08)
    r = random.Random(13)
    for _ in range(16):
        x, y = 8 + r.random() * 54, 20 + r.random() * 11
        sp.shade(sp.mask().ellipse(x, y, 1.2 + r.random() * 1.4, .9 + r.random() * .8), stone, radius=1)
    # The way in: a dark mouth under a lip of turf.
    sp.shade(sp.mask().ellipse(34, 28, 8.4, 5.2), ('#0c0806', '#140c08', '#1e140c'), radius=2, ink=False)
    sp.shade(sp.mask().ellipse(34, 22.4, 9.6, 1.4), ('#2e4a1c', '#4a6e2a', '#6a8e3a'), radius=1)
    # A flat lookout stone on the far side, worn smooth by a fat backside.
    sp.shade(sp.mask().ellipse(54, 21, 8, 4.2), stone, radius=3, bias=.05)
    for _ in range(46):
        x = 2 + r.random() * 66
        h = 2 + r.random() * 4
        for k in range(int(h)):
            sp.pixel(x + (k * .25 if r.random() < .5 else -k * .25), 33 - k, r.choice(('#3e5e24', '#5a7a30', '#7a9a44')))
    sp.export(OUT / 'marmot-burrow.png')


def larch_fence():
    """One bay of a Schrägzaun: paired split-larch uprights, rails leaning between them, a wire tie."""
    c = Canvas(64, 32)
    r = random.Random(139)
    for i in range(7):
        x = -6 + i * 11
        pole(c, x, 29, x + 17, 4, 2.3, ('#4a2e18', '#8a5a32', '#c08a52'), r, grain=2)
    for x in (4, 36):
        pole(c, x, 31, x, 2, 2.4, ('#3a2410', '#6a4626', '#9a6c40'), r)
        pole(c, x + 3, 31, x + 3, 4, 2.2, ('#4a2e18', '#8a5a32', '#c08a52'), r)
        c.line([(x - 1.4, 14), (x + 4.4, 15)], .7, '#4a4a50')
        c.line([(x - 1.4, 13.5), (x + 2, 14)], .3, '#a8a8b0')
    for _ in range(6):
        x = r.random() * 64
        c.disc(x, 6 + r.random() * 20, .6, r.choice(('#7a8a4a', '#a8b070')))
    finish(c, 'larch-fence')


SOIL = ('#2a1a10', '#3e2818', '#56381f')


def soil_bed(c, w, y, h):
    c.blob(w / 2, y, w / 2 + 1, h, 0, SOIL, shift=.06)


def cabbage_row():
    plant_row('cabbage-row', ('red-cabbage', 'kohlrabi', 'red-cabbage', 'salad1'), 6, 83)


def leek_row():
    plant_row('leek-row', ('leek', 'onion', 'leek', 'carrots'), 12, 89)


def pumpkin_patch():
    """The painted pumpkin vines, a ripe one in front of a pair, on a patch of straw-mulched soil."""
    pair, ripe = sprite('pumpkin-pair'), sprite('pumpkin-ripe')
    out = Image.new('RGBA', (ripe.width + 30, ripe.height + 20))
    soil = bed(out.width - 8, 22, 97)
    out.alpha_composite(soil, (4, out.height - soil.height))
    out.alpha_composite(pair.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (30, 0))
    out.alpha_composite(ripe, (0, out.height - ripe.height - 4))
    save(out, 'pumpkin-patch')



def checked_shade(layer):
    """The jacket's far side: a sparse dark hatch that keeps the check readable."""
    for k in range(-8, 40, 2):
        layer.line([(30, 33 + k), (44, 41 + k)], .8, '#2e100c')


def scarecrow():
    """A Vogelscheuche in an old checked jacket and a frayed straw hat; a crow sits on its arm."""
    c = Canvas(56, 92)
    r = random.Random(103)
    c.blob(28, 88, 12, 3, 0, ('#1e2418', '#2a3220', '#344028'), shift=.03)
    c.line([(28, 88), (28, 24)], 2.8, '#4a3018')
    c.line([(27.2, 88), (27.2, 26)], .8, '#8a6438')
    c.line([(6, 38), (50, 38)], 2.2, '#4a3018')
    straw = ('#7e6424', '#a08436', '#c4a84c', '#dcc46a', '#f0e098')

    def checked(q, across, down, base='#7a3428'):
        c.poly(q, hexc(base))
        for k in range(across):
            c.poly(qsub(q, (k + .55) / across, 0, (k + .95) / across, 1), hexc(mix(base, '#1e0a08', .5)))
        for k in range(down):
            for m in range(across):
                on = m / across
                c.poly(qsub(q, on, (k + .5) / down, on + .55 / across, (k + .9) / down), hexc(mix(base, '#1e0a08', .4)))
                c.poly(qsub(q, on + .55 / across, (k + .5) / down, on + .95 / across, (k + .9) / down), hexc('#2a0e0a'))
            c.line([qpt(q, 0, (k + .2) / down), qpt(q, 1, (k + .2) / down)], .6, '#c88a5a')

    # Sleeves hang from the crossbar, the body flares at the ragged hem; the right side is in shade.
    checked([(5, 35), (17, 33), (17, 43), (6, 45)], 2, 2)
    checked([(39, 33), (51, 35), (50, 45), (39, 43)], 2, 2, '#642a20')
    checked([(15, 33), (41, 33), (42, 66), (14, 66)], 4, 6)
    clipped(c, [(34, 33), (41, 33), (42, 66), (34, 66)], lambda layer: checked_shade(layer))
    for x in range(15, 42, 4):
        c.poly([(x, 65.6), (x + 4, 65.6), (x + 2 + r.uniform(-1, 1), 68.5)], hexc('#4a1e16'))
    # Open front, lapels, two buttons, a patch with its stitches
    c.line([(28, 40), (27.4, 66)], 1, '#1e0a08')
    c.poly([(22, 33), (34, 33), (28, 42)], hexc('#d8c890'))
    c.poly([(20, 33), (23.4, 33), (28, 42), (25, 43)], hexc('#4a1e16'))
    c.poly([(36, 33), (32.6, 33), (28, 42), (31, 43)], hexc('#3a1610'))
    for y in (48, 56):
        c.disc(29.8, y, 1, '#e0c878')
    rect(c, 17.5, 51, 24, 57.5, '#3c5278')
    rect(c, 17.5, 51, 24, 52, '#6a86b0')
    for x, y in ((17, 53), (17, 56), (24.4, 53), (24.4, 56), (19, 50.6), (22, 50.6), (19, 58), (22, 58)):
        c.disc(x, y, .5, '#efe6cc')
    for x0, d in ((6, -1), (50, 1)):
        for k in range(7):
            c.line([(x0, 38.5), (x0 + d * (3 + r.random() * 3), 35 + k * 1.3)], .6, straw[1 + k % 4])
    for k in range(10):
        x = 18 + k * 2.2
        c.line([(x, 66), (x + r.uniform(-1, 1), 70 + r.random() * 3)], .6, straw[k % 5])
    # Sack-cloth head with stitches for a face
    c.blob(28, 26, 7.5, 8, 0, ('#7a6a42', '#b8a470', '#e0d0a0'), shift=.2)
    dabs(c, 28, 26, 7, 7.5, 80, ('#8a7a52', '#a8966a', '#c8b480', '#e0d0a0'), r, length=1.2, width=.5)
    for x in (25, 31.2):  # button eyes
        c.disc(x, 25, 1.5, '#1e140c')
        c.disc(x - .3, 24.7, .6, '#8a96a4')
    c.poly([(27.6, 26), (29, 28.4), (26.8, 28.4)], hexc('#c86a2a'))
    c.line([(23.6, 29.6), (26, 31), (30, 31), (32.6, 29.6)], .8, '#3a2414')
    for x in (25, 28, 31):
        c.line([(x, 29.6), (x, 32)], .6, '#3a2414')
    c.line([(28, 33), (28, 35)], 1.2, '#7a5a3a')
    # Floppy straw hat with a red band
    c.blob(28, 18, 16, 3.6, -.05, ('#6a5420', '#a08436', '#d0b45a'), shift=.2)
    dabs(c, 28, 18, 15, 3.2, 120, straw, r, length=2.4, width=.5, angle=0)
    c.blob(28, 13, 8, 5.5, 0, ('#6a5420', '#a08436', '#d0b45a'), shift=.2)
    dabs(c, 28, 13, 7.5, 5, 60, straw, r, length=2, width=.5, angle=0, lift=.08)
    c.line([(20.5, 16.5), (35.5, 16.5)], 1.1, '#8a2a22')
    for x in (13, 43):
        c.line([(x, 19), (x + r.uniform(-2, 2), 22)], .5, straw[2])
    # The crow on the right arm, head turned
    c.blob(46, 31, 5, 3.4, -.2, ('#0e0e14', '#1e1e2a', '#3a3a4e'), shift=.2)
    c.blob(50, 27.5, 2.6, 2.4, 0, ('#0e0e14', '#1e1e2a', '#3a3a4e'), shift=.2)
    c.poly([(52, 27), (55.5, 28), (52, 29)], hexc('#2a2a30'))
    c.disc(50.6, 26.8, .5, '#e8e0c0')
    c.line([(41.5, 32), (38, 34.5)], 1.6, '#16161e')
    c.line([(46, 34), (46, 36.4)], .5, '#3a3020')
    finish(c, 'scarecrow')


def rain_barrel():
    """An old wine barrel catching rain: rounded staves, iron hoops, a dark mirror of water."""
    c = Canvas(32, 44)
    r = random.Random(143)
    c.blob(16, 41, 14, 3, 0, ('#1e2418', '#2a3220', '#344028'), shift=.03)
    staves(c, 16, 9, 39, 12.5, 9, ('#3a2410', '#7a5030', '#b07a48'), r, hoops=((13, 1.5), (24, 1.2), (35, 1.5)))
    for y, dx in ((9, 0), (39, 0)):
        pass
    c.blob(16, 9, 12.4, 3.2, 0, ('#3a2410', '#6a4626', '#9a6c40'), shift=.06)
    c.blob(16, 9.2, 10.4, 2.3, 0, ('#0e1a1e', '#1e343a', '#3e5a62'), shift=.12)
    c.line([(10, 8.6), (15, 8.2)], .5, '#c8e0e8')
    c.disc(19, 9.6, .7, '#d8a83a')  # a fallen leaf afloat
    for _ in range(8):
        x = 5 + r.random() * 22
        c.line([(x, 40), (x + r.uniform(-1, 1), 35 - r.random() * 3)], .7, r.choice(('#4e6e2e', '#6a8a3a')))
    finish(c, 'rain-barrel')


def pergola_row():
    """One bay of the painted Vernatsch pergola: from its left posts to just before the right ones,
    so a run of bays reads as one long Pergl with a post pair every bay."""
    vine = sprite('vernatsch')
    save(vine.crop((10, 0, 101, vine.height)), 'pergola-row')


def torggl_hut():
    """Buschenschank in 3/4 view: whitewashed stone below, larch boards above, a balcony of geraniums."""
    c = Canvas(156, 136)
    r = random.Random(113)
    c.blob(76, 129, 74, 7, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    dx, dy = 46, -22
    x0, x1, ground, floor, eave, apex = 14, 98, 128, 92, 62, 26
    xm = (x0 + x1) / 2
    # Side wall receding to the right: stone below, boards above, one lit window each.
    side_stone = [(x1, floor), (x1 + dx, floor + dy), (x1 + dx, ground + dy), (x1, ground)]
    side_wood = [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, floor + dy), (x1, floor)]
    c.poly(side_stone, hexc('#8a8272'))
    for _ in range(40):
        u, v = r.random(), r.random()
        p = qpt(side_stone, u, v)
        c.blob(p[0], p[1], 1.6, 1.1, 0, ('#6a6254', '#7e7666', '#948c7a'), shift=.2)
    planks(c, side_wood, 9, ('#4e3018', '#7a4e28', '#a87444'), r, vertical=True)
    for u in (.3, .7):
        wx, wy = qpt(side_stone, u, .32)
        c.poly([(wx - 4, wy - 4), (wx + 4, wy - 8), (wx + 4, wy + 3), (wx - 4, wy + 7)], hexc('#3a2414'))
        c.poly([(wx - 3, wy - 3), (wx + 3, wy - 6), (wx + 3, wy + 2), (wx - 3, wy + 5)], hexc('#f2b04a'))
        c.poly([(wx - 3, wy - 3), (wx + 3, wy - 6), (wx + 3, wy - 2), (wx - 3, wy + 1)], hexc('#ffe08a'))
    # Front: stone ground floor, board upper floor and gable.
    c.poly([(x0, floor), (x1, floor), (x1, ground), (x0, ground)], hexc('#d8d0be'))
    for _ in range(46):
        c.blob(x0 + 3 + r.random() * (x1 - x0 - 6), floor + 3 + r.random() * (ground - floor - 6), 1.8, 1.2, 0,
               ('#a8a090', '#c0b8a6', '#d8d0be'), shift=.2)
    rect(c, x0, ground - 4, x1, ground, '#8a8272')
    planks(c, [(x0, eave), (x1, eave), (x1, floor), (x0, floor)], 12, ('#5a3618', '#8a5a2e', '#bc8a52'), r)
    gable_planks(c, xm, apex, x0, x1, eave, 12, ('#5a3618', '#8a5a2e', '#bc8a52'), r)
    # Arched door, a lantern beside it, lit windows with green shutters.
    c.poly([(xm - 9, ground), (xm - 9, 108), (xm - 6, 102), (xm, 100), (xm + 6, 102), (xm + 9, 108), (xm + 9, ground)], hexc('#3a2010'))
    planks(c, [(xm - 7.5, 104), (xm + 7.5, 104), (xm + 7.5, ground), (xm - 7.5, ground)], 4, ('#4a2a12', '#7a4a22', '#a06a36'), r)
    c.poly([(xm - 7.5, 104), (xm - 5, 101.5), (xm, 101.5), (xm + 5, 101.5), (xm + 7.5, 104)], hexc('#5a3418'))
    c.disc(xm + 4, 116, .8, '#e8c060')
    # Buschenschank-Buschen: green pine bough & red ribbon above the door, showing new wine is served.
    c.line([(xm - 10, 99), (xm + 1, 93)], 1.2, '#4a2c14')
    for bx, by, ang in ((xm - 9, 98, -2.5), (xm - 7, 96.5, -2.0), (xm - 5, 95, -1.6), (xm - 10, 95.5, -2.8), (xm - 6, 98.5, -1.2)):
        leaf(c, bx, by, 4.4, 2.2, ang, ('#1d3a18', '#2f5d24', '#4e8438'))
    c.line([(xm - 4.5, 95.2), (xm - 5.2, 100.5)], .9, '#d62a2a')
    c.line([(xm - 3.6, 95.0), (xm - 2.4, 99.8)], .8, '#f4efe2')
    c.line([(xm + 11, 104), (xm + 15, 104)], .9, '#2a1a10')
    c.blob(xm + 15, 108, 2.4, 3.2, 0, ('#8a5a1a', '#f2c24a', '#fff4b0'), shift=.2)
    shut = ('#26422a', '#3e6a3e')
    for x in (x0 + 12, x1 - 24):
        window(c, x, 104, 12, 12, shutters=shut)
        window(c, x, 70, 12, 12, shutters=shut)
    window(c, xm - 5, 44, 10, 10)
    # Balcony across the front, red geraniums in the box.
    rect(c, x0 - 3, 86, x1 + 3, 90, '#3e2410')
    rect(c, x0 - 3, 86, x1 + 3, 87, '#a87444')
    for x in range(x0 - 2, x1 + 3, 4):
        rect(c, x, 78, x + 2.4, 86, '#7a4a22')
        rect(c, x, 78, x + .8, 86, '#b47c48')
    rect(c, x0 - 3, 76.5, x1 + 3, 78.5, '#5a3418')
    for _ in range(46):
        x = x0 + r.random() * (x1 - x0)
        leaf(c, x, 77, 3, 2, -math.pi / 2 + r.uniform(-1, 1), ('#24401c', '#3e6a2a', '#6a9a44'))
    for _ in range(34):
        x = x0 + r.random() * (x1 - x0)
        c.blob(x, 75 + r.random() * 2, 1.3, 1.1, 0, ('#7a1018', '#d8303a', '#ff7a70'), shift=.25)
    # Roof: the right-hand plane in shingles, the gable edged with a pale bargeboard.
    ov = 7
    ridge0, ridge1 = (xm, apex - 6), (xm + dx, apex - 6 + dy)
    eave0 = (x1 + ov, eave + ov * .7)
    shingles(c, [ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0], 9, 11, ('#3a3028', '#6e5a48', '#9c8670'), r, moss=.1)
    c.poly([(x0 - ov, eave + ov * .7), ridge0, (ridge0[0], ridge0[1] + 5), (x0 - ov + 4, eave + ov * .7 + 1)], hexc('#3a2a1c'))
    for a, b in (((x0 - ov, eave + ov * .7), ridge0), (ridge0, eave0)):
        c.line([a, b], 3.4, '#4a2c16')
        c.line([(a[0], a[1] - 1), (b[0], b[1] - 1)], 1.6, '#c89a62')
    # Chimney with a thread of smoke: the stove inside is roasting chestnuts.
    cx_, cy_ = qpt([ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0], .62, .35)
    rect(c, cx_ - 4, cy_ - 13, cx_ + 4, cy_ + 2, '#8a8272')
    rect(c, cx_ - 4, cy_ - 13, cx_ - 1.5, cy_ + 2, '#b0a896')
    rect(c, cx_ - 5, cy_ - 15, cx_ + 5, cy_ - 12, '#4a4038')
    for k in range(5):
        c.disc(cx_ + k * 2.2 + math.sin(k) * 1.5, cy_ - 18 - k * 3.2, 1.6 + k * .5, mix('#c8c4bc', '#8a8880', k / 5))
    # Bench with a jug by the side wall.
    rect(c, x1 + 6, 114, x1 + 30, 116.5, '#6a4224')
    rect(c, x1 + 6, 114, x1 + 30, 115, '#a87444')
    for x in (x1 + 8, x1 + 27):
        rect(c, x, 116.5, x + 2, 124, '#3e2410')
    c.blob(x1 + 18, 111, 2.6, 3.2, 0, ('#4a4a4a', '#9a9a9a', '#e0e0e0'), shift=.2)
    finish(c, 'torggl-hut')


def grape_tub():
    """A Bottich of picked Vernatsch: tapering staves, dusky blue clusters, a few golden vine leaves."""
    c = Canvas(48, 36)
    r = random.Random(127)
    c.blob(24, 33, 22, 3, 0, ('#1e2418', '#2a3220', '#344028'), shift=.03)
    staves(c, 24, 12, 32, 18, 10, ('#3a2410', '#7a5030', '#b07a48'), r, hoops=((15.5, 1.3), (28, 1.3)), taper=.18)
    c.blob(24, 12, 18, 3.6, 0, ('#2a1a0e', '#3a2410', '#4a3018'), shift=.05)
    for _ in range(16):
        cx, cy = 8 + r.random() * 32, 7 + r.random() * 5
        for k in range(10):
            gx, gy = cx + r.uniform(-2.6, 2.6), cy + r.uniform(-1.5, 2.5) + k * .3
            c.disc(gx, gy, 1.25, '#1e1028')
            c.disc(gx - .2, gy - .2, 1, r.choice(('#3e2a5a', '#4e3268', '#5a3a7a')))
            c.disc(gx - .5, gy - .5, .35, '#a898c8')
    leaf(c, 37, 10, 8, 5, math.radians(200), ('#5a3a10', '#a8781e', '#d8b44a'))
    c.line([(27, 6), (30, 2), (33, 3)], .5, '#5a4a22')
    finish(c, 'grape-tub')


def beehives():
    """Bienenstand in 3/4 view: a board shelter with a shingle roof, painted hives on a bench."""
    c = Canvas(104, 80)
    r = random.Random(131)
    c.blob(50, 74, 48, 6, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    dx, dy = 14, -9
    x0, x1, ground, bench, top = 8, 84, 74, 56, 26
    wood = ('#4a2c14', '#7a4e28', '#a87444')
    # Back wall and right side wall of the shelter.
    planks(c, [(x0 + dx, top + dy), (x1 + dx, top + dy), (x1 + dx, bench + dy), (x0 + dx, bench + dy)], 12,
           ('#2e1c0e', '#4a3018', '#6a4828'), r)
    planks(c, [(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)], 3, wood, r)
    # Bench, then each hive as a little box: painted front, lid on top, shaded side.
    rect(c, x0, bench, x1, bench + 4, '#5a3418')
    rect(c, x0, bench, x1, bench + 1.2, '#b47c48')
    hives = (('#24508a', '#3a74b8', '#6a9ad8'), ('#b4801c', '#e8b83a', '#ffd870'),
             ('#2e6a34', '#4a8a4a', '#7ab070'), ('#8a2a20', '#c84a3a', '#e8786a'))
    for i, (d, b, l) in enumerate(hives):
        hx = x0 + 3 + i * 18.5
        hw, hy = 14, bench - 19
        c.poly([(hx + hw, hy), (hx + hw + 4, hy - 3), (hx + hw + 4, bench - 3), (hx + hw, bench)], hexc(d))
        c.poly([(hx - .5, hy), (hx + 3.5, hy - 3.5), (hx + hw + 4.5, hy - 3.5), (hx + hw + .5, hy)], hexc('#e8e0c8'))
        planks(c, [(hx, hy), (hx + hw, hy), (hx + hw, bench), (hx, bench)], 4, (d, b, l), r, vertical=False, seam=mix(d, '#000000', .4), grain=1)
        rect(c, hx - .5, hy - .5, hx + hw + .5, hy + 2, '#f2ead8')
        c.disc(hx + hw / 2, hy + 8, 2.4, '#f2ead8')
        c.disc(hx + hw / 2, hy + 8, 1.3, l)
        rect(c, hx + 4, bench - 4.5, hx + hw - 4, bench - 2.5, '#140c06')
        rect(c, hx + 2.5, bench - 2.5, hx + hw - 2.5, bench - 1, '#9a6a3a')
    # Posts and roof.
    for x, y in ((x0, ground), (x1, ground)):
        rect(c, x - 1.5, top, x + 1.5, y, '#3e2410')
        rect(c, x - 1.5, top, x - .5, y, '#8a5a30')
    rect(c, x0 + 6, bench + 4, x0 + 9, ground, '#3e2410')
    rect(c, x1 - 9, bench + 4, x1 - 6, ground, '#3e2410')
    shingles(c, [(x0 - 4 + dx, top - 12 + dy), (x1 + 6 + dx, top - 12 + dy), (x1 + 6, top + 2), (x0 - 4, top + 2)], 4, 12,
             ('#3a3028', '#6e5a48', '#9c8670'), r, moss=.12)
    c.line([(x0 - 4, top + 2.5), (x1 + 6, top + 2.5)], 2, '#3e2410')
    c.line([(x0 - 4, top + 1.6), (x1 + 6, top + 1.6)], .8, '#c89a62')
    c.poly([(x1 + 6, top + 2), (x1 + 6 + dx, top - 12 + dy), (x1 + 7 + dx, top - 10 + dy), (x1 + 7, top + 3.5)], hexc('#3e2410'))
    # Bees on the flight boards, and a few in the air even this late in the year.
    for _ in range(9):
        x, y = x0 + r.random() * (x1 - x0), bench - 8 - r.random() * 30
        c.disc(x, y, .8, '#e8c040')
        c.disc(x + .6, y - .6, .5, '#f8f4e8')
    finish(c, 'beehives')


def orchard_ladder():
    """A tapered Obstleiter, weathered grey-brown, its single back leg behind."""
    c = Canvas(36, 92)
    r = random.Random(141)
    c.blob(18, 88, 15, 3, 0, ('#1e2418', '#2a3220', '#344028'), shift=.03)
    pole(c, 27, 88, 18, 5, 2, ('#2e2014', '#4e3a26', '#6a523a'), r)
    for k in range(11):
        t = (k + .5) / 11
        y = 88 - 80 * t
        pole(c, 5 + 10 * t, y, 31 - 10 * t, y, 1.5, ('#4a3420', '#8a6a46', '#b8986a'), r, grain=1)
    pole(c, 5, 88, 15, 5, 2.3, ('#4a3420', '#7a5c3c', '#a8885e'), r, grain=6)
    pole(c, 31, 88, 21, 5, 2.3, ('#4a3420', '#7a5c3c', '#a8885e'), r, grain=6)
    c.disc(18, 4.6, 1.7, '#3a2a1a')
    c.disc(17.5, 4, .7, '#8a6a46')
    for _ in range(5):
        c.disc(6 + r.random() * 24, 60 + r.random() * 26, .7, r.choice(('#7a8a4a', '#9aa860')))
    finish(c, 'orchard-ladder')


def wheelbarrow():
    """A wooden Scheibtruhe standing on its legs, the tray heaped with windfall apples."""
    c = Canvas(66, 46)
    r = random.Random(137)
    c.blob(34, 42, 30, 3.6, 0, ('#1e2418', '#2a3220', '#344028'), shift=.03)
    wood, shade_ = ('#5a3a1c', '#8a6236', '#b8905c'), ('#3e2812', '#64482a', '#8a6a44')
    # Far shaft and far leg
    pole(c, 14, 28, 63, 20, 2, shade_, r, grain=2)
    pole(c, 48, 26, 50, 38, 2, shade_, r, grain=1)
    # Tray: the inside of the far wall, the apples, then the near wall leaning out
    c.poly([(13, 12), (53, 9), (47, 28), (20, 30)], hexc('#3a2410'))
    c.line([(13, 11.6), (53, 8.6)], 1.6, '#a07c4c')
    heap = []
    for row, (y, x0, x1) in enumerate(((7, 24, 42), (10, 19, 48), (13.4, 16, 51))):
        n = 4 + row * 2
        for i in range(n):
            heap.append((x0 + (x1 - x0) * i / (n - 1) + r.uniform(-.8, .8), y + r.uniform(-.8, .8)))
    skins = (('#5e0f12', '#b3262a', '#ef6a5a'), ('#6a2a10', '#c8442a', '#f49a5a'), ('#5a5a16', '#a8a82c', '#e4e46a'))
    for k, (x, y) in enumerate(heap):
        c.disc(x, y, 3.5, '#2a0e0a')
        c.blob(x, y, 3, 2.9, 0, skins[(k * 5 + k // 4) % 3], shift=.2)
        c.disc(x - 1, y - 1.2, .55, '#fff0dc')
        c.line([(x + .2, y - 2.4), (x + .8, y - 3.6)], .6, '#3a2410')
    planks(c, [(10, 15), (55, 12), (49, 30), (19, 33)], 3, wood, r, vertical=False)
    c.line([(10, 14.8), (55, 11.8)], 1.5, '#d0a870')
    for (xa, ya), (xb, yb) in (((17, 14.6), (24, 32.6)), ((48.4, 12.6), (44, 30.4))):
        c.line([(xa, ya), (xb, yb)], 2.4, '#3e2410')
        c.line([(xa - .3, ya), (xb - .3, yb)], 1.3, '#a07c4c')
        c.disc(xa + (xb - xa) * .3, ya + (yb - ya) * .3, .6, '#2a2a2e')
        c.disc(xa + (xb - xa) * .75, ya + (yb - ya) * .75, .6, '#2a2a2e')
    # Near shaft from the axle to the grip, near leg with its brace
    pole(c, 44, 30, 42, 41, 2.4, wood, r, grain=1)
    pole(c, 11, 35, 63, 26, 2.6, wood, r, grain=3)
    c.line([(57, 27), (64, 25.8)], 3, '#3a2a1e')
    # Wheel with spokes and an iron tyre
    c.disc(10.5, 34, 8.2, '#1e1e22')
    c.disc(10.5, 34, 7.2, '#50525a')
    c.disc(10.5, 34, 6.6, '#7a5632')
    c.disc(10.5, 34, 4.6, '#2a1a0e')
    for k in range(6):
        a = k * math.pi / 3 + .3
        c.line([(10.5, 34), (10.5 + math.cos(a) * 5.4, 34 + math.sin(a) * 5.4)], 1.3, '#a07848')
    c.disc(10.5, 34, 2, '#3a2a1e')
    c.disc(10.2, 33.6, 1, '#a0a4aa')
    c.line([(4.4, 29.6), (7, 27.4), (10, 26.6)], .8, '#b0b4ba')
    finish(c, 'wheelbarrow')


# --- Dorf: more of the village the path skirts before the road.

def gothic(cx, bottom, w, h):
    """A pointed (equilateral) arch opening, as on the Gothic churches of the valley."""
    spring = bottom - h + .866 * w
    pts = [(cx - w / 2, bottom), (cx - w / 2, spring)]
    for k in range(1, 9):
        a = math.pi - k / 8 * math.pi / 3
        pts.append((cx + w / 2 + w * math.cos(a), spring - w * math.sin(a)))
    for k in range(1, 9):
        a = math.pi / 3 - k / 8 * math.pi / 3
        pts.append((cx - w / 2 + w * math.cos(a), spring - w * math.sin(a)))
    pts.append((cx + w / 2, bottom))
    return pts


def shear(pts, xa, slope):
    """Lay a shape drawn flat onto the side wall receding up-right from x = xa."""
    return [(x, y + (x - xa) * slope) for x, y in pts]


def plaster(c, q, tones, n, r):
    """Whitewash over rubble stone: an even ground with soft dabs and a few bare patches."""
    c.poly(q, hexc(tones[2]))
    for _ in range(n):
        p = qpt(q, r.random(), r.random())
        c.blob(p[0], p[1], 1.8, 1.2, 0, tones[1:4], shift=.2)
    for _ in range(max(1, n // 40)):
        p = qpt(q, r.uniform(.1, .9), r.uniform(.5, .9))
        c.blob(p[0], p[1], 3.2, 2, 0, ('#5a554c', '#7e786a', '#9a9482'), shift=.18)
        for _ in range(3):
            c.blob(p[0] + r.uniform(-2, 2), p[1] + r.uniform(-1, 1), 1.2, .9, 0, ('#4a463e', '#6e6a5e', '#8e8a7a'), shift=.2)


def village_chapel():
    """A Dorfkapelle: whitewashed, a pointed door, a sundial on the south wall and a needle spire
    over the little bell turret on the ridge."""
    c = Canvas(126, 204)
    r = random.Random(411)
    c.blob(60, 196, 58, 7, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    dx, dy = 40, -20
    x0, x1, ground, eave, apex = 10, 74, 196, 132, 92
    xm = (x0 + x1) / 2
    slope = dy / dx
    white_side = ('#7a7462', '#948e7a', '#aaa48e', '#bcb69e')
    white_front = ('#b8b2a0', '#d2ccb8', '#e6e0cc', '#f2eedc')
    side = [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, ground + dy), (x1, ground)]
    plaster(c, side, white_side, 160, r)
    front = [(x0, eave), (x1, eave), (x1, ground), (x0, ground)]
    plaster(c, front, white_front, 240, r)
    c.poly([(x0, eave + .5), (xm, apex), (x1, eave + .5)], hexc(white_front[2]))
    for _ in range(70):
        x, y = xm + r.uniform(-28, 28), r.uniform(apex + 4, eave)
        if abs(x - xm) < (y - apex) * (x1 - xm) / (eave - apex) - 2:
            c.blob(x, y, 1.8, 1.2, 0, white_front[1:4], shift=.2)
    # Grey stone plinth and painted corner quoins.
    c.poly([(x1, ground - 8), (x1 + dx, ground - 8 + dy), (x1 + dx, ground + dy), (x1, ground)], hexc('#5e5a50'))
    c.poly([(x1, ground - 8), (x1 + dx, ground - 8 + dy), (x1 + dx, ground - 7 + dy), (x1, ground - 7)], hexc('#8a8676'))
    rect(c, x0, ground - 8, x1, ground, '#76726a')
    rect(c, x0, ground - 8, x1, ground - 7, '#a8a494')
    for k in range(6):
        y = ground - 14 - k * 9
        w = 7 if k % 2 else 4.5
        rect(c, x0, y - 7, x0 + w, y, '#9c988a')
        rect(c, x0, y - 7, x0 + w, y - 6, '#c0bcac')
        rect(c, x1 - w, y - 7, x1, y, '#8a8678')
        c.poly(shear([(x1, y - 7), (x1 + w, y - 7), (x1 + w, y), (x1, y)], x1, slope), hexc('#6e6a5e'))
    # Two tall pointed windows in the side wall; the red Ewiges Licht glows inside.
    for u in (.22, .8):
        wx = x1 + dx * u
        c.poly(shear(gothic(wx, 176, 8, 34), x1, slope), hexc('#5a5648'))
        c.poly(shear(gothic(wx, 175, 5.6, 31), x1, slope), hexc('#1c1e26'))
        c.poly(shear(gothic(wx, 175, 5.6, 12), x1, slope), hexc('#6a2a22'))
        c.poly(shear([(wx - 2.8, 163), (wx + 2.8, 163), (wx + 2.8, 165), (wx - 2.8, 165)], x1, slope), hexc('#c8522e'))
        c.line(shear([(wx, 145), (wx, 175)], x1, slope), .5, '#5a5648')
    # Painted sundial between them: a cream panel, the hour lines fanning from the iron rod.
    sx = x1 + dx * .51
    panel = shear([(sx - 7, 140), (sx + 7, 140), (sx + 7, 156), (sx - 7, 156)], x1, slope)
    c.poly(panel, hexc('#6a5a3a'))
    c.poly(shear([(sx - 6, 141), (sx + 6, 141), (sx + 6, 155), (sx - 6, 155)], x1, slope), hexc('#e8d8a8'))
    for k in range(7):
        a = math.pi * (.15 + .7 * k / 6)
        c.line(shear([(sx, 142.5), (sx - math.cos(a) * 5.4, 142.5 + math.sin(a) * 11.5)], x1, slope), .4, '#7a5a3a')
    c.disc(*shear([(sx, 142.5)], x1, slope)[0], 1, '#c8a040')
    c.line(shear([(sx, 142.5), (sx + 3.5, 150)], x1, slope), .7, '#2a2a2e')
    # Pointed door in a stone frame, a painted lunette above, a round window in the gable.
    c.poly(gothic(xm, ground, 22, 40), hexc('#7e7a6c'))
    c.poly(gothic(xm, ground, 19, 37), hexc('#a8a496'))
    c.poly(gothic(xm, ground, 16, 34), hexc('#2a160a'))
    planks(c, [(xm - 8, ground - 30), (xm + 8, ground - 30), (xm + 8, ground), (xm - 8, ground)], 5,
           ('#4a2a12', '#7a4a22', '#a06a36'), r)
    c.poly([(xm - 9, ground - 31), (xm + 9, ground - 31)] + [(xm + 9, ground - 50), (xm - 9, ground - 50)], hexc('#00000000'))
    clear = (0, 0, 0, 0)
    door = gothic(xm, ground, 16, 34)
    left = [(x, y) for x, y in door if x <= xm + .01]
    right = [(x, y) for x, y in door if x >= xm - .01]
    c.d.polygon([(x * K, y * K) for x, y in [(xm - 8, ground - 30)] + left[1:] + [(xm - 9, ground - 36)]], fill=hexc('#2a160a'))
    c.d.polygon([(x * K, y * K) for x, y in right[:-1] + [(xm + 8, ground - 30), (xm + 9, ground - 36)]], fill=hexc('#2a160a'))
    for y in (ground - 24, ground - 9):
        c.line([(xm - 7.5, y), (xm + 7.5, y)], .9, '#2a2a2e')
    c.disc(xm + 4.5, ground - 15, .8, '#c8a040')
    c.line([(xm, ground - 33), (xm, ground)], .6, '#24140a')
    rect(c, xm - 12, ground - 2, xm + 12, ground, '#8a8676')
    # Lunette: Mary in blue between two saints, faded.
    c.poly([(xm - 10, 150), (xm + 10, 150), (xm + 10, 139), (xm, 134), (xm - 10, 139)], hexc('#8a8270'))
    c.poly([(xm - 9, 149), (xm + 9, 149), (xm + 9, 139.6), (xm, 135.2), (xm - 9, 139.6)], hexc('#c8b48a'))
    c.disc(xm, 139.5, 1.9, '#d8a83a')
    c.disc(xm, 140, 1.2, '#e8c49a')
    c.poly([(xm - 2.6, 142), (xm + 2.6, 142), (xm + 3.4, 149), (xm - 3.4, 149)], hexc('#3a5a9a'))
    for sx_, col in ((xm - 6, '#9a3a2a'), (xm + 6, '#4a6a3a')):
        c.disc(sx_, 142, 1, '#e0bc94')
        c.poly([(sx_ - 1.6, 143.4), (sx_ + 1.6, 143.4), (sx_ + 2, 149), (sx_ - 2, 149)], hexc(col))
    c.disc(xm, 112, 6.4, '#7e7a6c')
    c.disc(xm, 112, 5.2, '#a8a496')
    c.disc(xm, 112, 4, '#1c1e26')
    for k in range(4):
        a = k * math.pi / 4
        c.line([(xm - math.cos(a) * 4, 112 - math.sin(a) * 4), (xm + math.cos(a) * 4, 112 + math.sin(a) * 4)], .5, '#5a5648')
    c.disc(xm, 112, 1, '#7a3a2a')
    # Steep shingle roof, bargeboard along the gable.
    ov = 6
    ridge0, ridge1 = (xm, apex - 6), (xm + dx, apex - 6 + dy)
    eave0 = (x1 + ov, eave + ov * .9)
    roof = [ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0]
    shingles(c, roof, 14, 10, ('#2e2a26', '#5a4e44', '#86786a'), r, moss=.12)
    c.poly([(x0 - ov, eave + ov * .9), ridge0, (ridge0[0], ridge0[1] + 5), (x0 - ov + 4, eave + ov * .9 + 1)], hexc('#3a2a1c'))
    for a, b in (((x0 - ov, eave + ov * .9), ridge0), (ridge0, eave0)):
        c.line([a, b], 3.2, '#3e2814')
        c.line([(a[0], a[1] - 1), (b[0], b[1] - 1)], 1.3, '#9a7a56')
    c.line([ridge0, ridge1], 1.6, '#3e2814')
    # Bell turret on the ridge, under a needle spire with a gilt ball and cross.
    bx, by = xm + dx * .3, apex - 6 + dy * .3 + 2
    tw, td = 7, 5
    c.poly([(bx + tw, by - 22), (bx + tw + td, by - 24.5), (bx + tw + td, by - 1), (bx + tw, by + 2)], hexc('#8e8876'))
    plaster(c, [(bx - tw, by - 22), (bx + tw, by - 22), (bx + tw, by + 2), (bx - tw, by + 2)], white_front, 30, r)
    c.poly(gothic(bx, by - 6, 8, 14), hexc('#14161c'))
    c.blob(bx, by - 11, 2.8, 3, 0, ('#6a4a12', '#c8962a', '#f0d070'), shift=.2)
    c.line([(bx - 3.4, by - 8), (bx + 3.4, by - 8)], .8, '#8a6a1a')
    c.line([(bx - tw - 1, by - 22), (bx + tw + td + .5, by - 24.5)], 1.6, '#3e2814')
    top = by - 70
    shingles(c, [(bx, top), (bx + .2, top), (bx + tw + 1.5, by - 22), (bx - tw - 1.5, by - 22)], 9, 3,
             ('#2e2a26', '#5e5246', '#8e8070'), r, moss=0)
    c.poly([(bx + .2, top), (bx + tw + td + 1, by - 24.5), (bx + tw + 1.5, by - 22)], hexc('#2a2420'))
    c.line([(bx + .4, top + 2), (bx + tw + td + .6, by - 24.8)], .5, '#4a3e34')
    c.line([(bx, top), (bx - tw - 1.5, by - 22)], .9, '#1e1814')
    c.disc(bx, top - 1, 1.6, '#d8a83a')
    c.disc(bx - .5, top - 1.5, .6, '#fff0a0')
    c.line([(bx, top - 2), (bx, top - 9)], .8, '#c8962a')
    c.line([(bx - 2, top - 6.5), (bx + 2, top - 6.5)], .8, '#c8962a')
    # Grass and a few late flowers at the foot of the walls.
    for _ in range(40):
        x = x0 - 4 + r.random() * (x1 + dx - x0 + 4)
        y = ground - max(0, x - x1) * .5
        c.line([(x, y + 1), (x + r.uniform(-1.5, 1.5), y - r.uniform(2, 6))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    for x in (x0 + 4, x1 - 5):
        c.blob(x, ground - 3, 1.5, 1.3, 0, ('#7a1018', '#d8343a', '#ff7a70'), shift=.25)
    finish(c, 'village-chapel')


def split_piece(c, x, y, rad, kind, rot, r):
    """End grain of one split log: a round, a half or a wedge, bark rim and pale heartwood."""
    if kind == 'round':
        c.disc(x, y, rad, '#3a2414')
        c.disc(x, y, rad * .8, r.choice(('#c89a5a', '#d6aa6a', '#b8884a')))
        c.disc(x - rad * .18, y - rad * .18, rad * .45, '#e4c48a')
        c.disc(x, y, rad * .16, '#8a5a30')
        return
    sweep = math.pi if kind == 'half' else math.pi * r.uniform(.45, .7)
    cx, cy = (x - math.cos(rot + sweep / 2) * rad * .35, y - math.sin(rot + sweep / 2) * rad * .35)
    pts = [(cx, cy)] + [(cx + math.cos(rot + sweep * k / 10) * rad * 1.3, cy + math.sin(rot + sweep * k / 10) * rad * 1.3)
                        for k in range(11)]
    c.poly(pts, hexc('#3a2414'))
    inner = [(cx, cy)] + [(cx + math.cos(rot + sweep * k / 10) * rad * 1.05, cy + math.sin(rot + sweep * k / 10) * rad * 1.05)
                          for k in range(11)]
    c.poly(inner, hexc(r.choice(('#c89a5a', '#d6aa6a', '#b8884a', '#c0a070'))))
    c.line([(cx, cy), (cx + math.cos(rot + sweep * .5) * rad * .9, cy + math.sin(rot + sweep * .5) * rad * .9)], .4, '#9a7040')


def woodpile():
    """A Holzlege: split firewood stacked under a board roof, the chopping block with its axe in front."""
    c = Canvas(118, 74)
    r = random.Random(77)
    c.blob(56, 66, 54, 5, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    x0, x1, top, bottom = 10, 82, 24, 64
    dx, dy = 20, -10
    # Bark along the receding side and on top.
    c.poly([(x1, top), (x1 + dx, top + dy), (x1 + dx, bottom + dy), (x1, bottom)], hexc('#2a1a0e'))
    for j in range(7):
        y = top + (bottom - top) * (j + .5) / 7
        col = r.choice(('#4a3220', '#5a3e26', '#3e2a1a'))
        c.line([(x1, y), (x1 + dx, y + dy)], 4.4, col)
        c.line([(x1, y - 1.6), (x1 + dx, y + dy - 1.6)], 1, mix(col, '#9a7a56', .5))
    c.poly([(x0, top), (x1, top), (x1 + dx, top + dy), (x0 + dx, top + dy)], hexc('#2a1a0e'))
    for i in range(12):
        x = x0 + (x1 - x0) * (i + .5) / 12
        c.line([(x, top), (x + dx, top + dy)], 4.6, r.choice(('#5a3e26', '#6a4a2e', '#4a3220')))
        c.line([(x - 1.4, top), (x - 1.4 + dx, top + dy)], .9, '#9a7a56')
    # End grain toward the viewer, row on row.
    rect(c, x0, top, x1, bottom, '#24160a')
    rows = 7
    for j in range(rows):
        y = top + (bottom - top) * (j + .5) / rows
        x = x0 + 3 + (j % 2) * 2.6
        while x < x1 - 2:
            rad = r.uniform(2.4, 3.1)
            kind = r.choices(('round', 'half', 'wedge'), (.25, .35, .4))[0]
            split_piece(c, x, y + r.uniform(-.4, .4), rad, kind, r.uniform(0, math.tau), r)
            x += rad * 1.9 + r.uniform(0, .6)
    # A hedgehog-sized hollow at the bottom left.
    c.blob(20, 61, 6, 4.6, 0, ('#0e0a06', '#16100a', '#1e160e'), shift=.05)
    # Corner posts and the board roof, weighed down with two stones.
    for x in (x0 - 1, x1):
        pole(c, x, top - 6, x, bottom + 1, 2.6, ('#3e2814', '#6a4a2a', '#9a7448'), r, grain=2)
    pole(c, x1 + dx, top - 6 + dy, x1 + dx, bottom + dy + 1, 2.4, ('#3e2814', '#5a3e22', '#7a5a38'), r, grain=1)
    roof = [(x0 - 6, top - 7), (x1 + 6, top - 7), (x1 + dx + 8, top + dy - 12), (x0 + dx - 4, top + dy - 12)]
    planks(c, roof, 10, ('#4a3626', '#7a6450', '#a89074'), r, vertical=True, grain=2)
    c.poly([(x0 - 6, top - 7), (x1 + 6, top - 7), (x1 + 6, top - 4.5), (x0 - 6, top - 4.5)], hexc('#3a2818'))
    c.line([(x0 - 6, top - 7), (x1 + 6, top - 7)], .8, '#b89c7c')
    c.poly([(x1 + 6, top - 7), (x1 + dx + 8, top + dy - 12), (x1 + dx + 8, top + dy - 9.5), (x1 + 6, top - 4.5)], hexc('#2a1c10'))
    stone(c, 36, top - 12, 4.4, 2.6, r, 1)
    stone(c, 70, top - 14, 3.8, 2.4, r, 2)
    for _ in range(3):
        p = qpt(roof, r.random(), r.uniform(.2, .8))
        c.blob(p[0], p[1], 2.4, 1.2, 0, ('#3c5a22', '#5e7e30', '#86a44a'), shift=.2)
    # Chopping block with the axe in it, chips around it.
    bx, by = 100, 68
    c.blob(bx, by - 1, 12, 3, 0, ('#3a2a1a', '#6a5236', '#8a7050'), shift=.1)
    staves(c, bx, by - 15, by - 1, 9, 9, ('#3a2414', '#5e4026', '#8a6440'), r)
    c.blob(bx, by - 15, 9, 3, 0, ('#8a6438', '#c8a06a', '#e0c48e'), shift=.12)
    for k in (2, 4.2, 6.4):
        c.blob(bx, by - 15, k, k * .32, 0, ('#a07a48', '#a07a48', '#a07a48'), shift=0)
        c.blob(bx, by - 15, k - .5, k * .32 - .3, 0, ('#c8a06a', '#d4ac74', '#e0c48e'), shift=.1)
    c.line([(bx - 1, by - 16), (bx - 14, by - 34)], 2, '#5a3a1e')
    c.line([(bx - 1.6, by - 16.6), (bx - 14.6, by - 34.6)], .7, '#c89a62')
    c.poly([(bx - 4.4, by - 18), (bx + 3.4, by - 19.4), (bx + 4.4, by - 14.4), (bx - 3.4, by - 14)], hexc('#4a4c52'))
    c.line([(bx - 3.8, by - 17.8), (bx + 3.2, by - 19)], .7, '#b8bcc2')
    for _ in range(14):
        x, y = bx - 16 + r.random() * 24, by - 1 + r.random() * 3
        c.line([(x, y), (x + r.uniform(1, 2.4), y + r.uniform(-.6, .6))], .7, r.choice(('#d6aa6a', '#b8884a', '#e4c48a')))
    for _ in range(26):
        x = x0 - 6 + r.random() * (x1 - x0 + 12)
        c.line([(x, bottom + 1), (x + r.uniform(-1.5, 1.5), bottom - r.uniform(1.5, 5))], .8,
               r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'woodpile')


def bread_oven():
    """A Backofen in the yard: whitewashed with bare stones showing, sooty above the mouth,
    the bread peel leaning by the door."""
    c = Canvas(94, 84)
    r = random.Random(57)
    c.blob(46, 78, 44, 5, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    dx, dy = 28, -14
    x0, x1, ground, eave, apex = 10, 58, 78, 44, 22
    xm = (x0 + x1) / 2
    side = [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, ground + dy), (x1, ground)]
    plaster(c, side, ('#7a7462', '#948e7a', '#aaa48e', '#bcb69e'), 90, r)
    # The round back of the oven bulging out of the side wall.
    c.blob(x1 + dx * .55, ground + dy * .55 - 9, 12, 8, -.45, ('#7a7462', '#948e7a', '#aaa48e'), shift=.12)
    rect(c, x0, eave, x1, ground, '#000000')
    plaster(c, [(x0, eave), (x1, eave), (x1, ground), (x0, ground)], ('#b8b2a0', '#d2ccb8', '#e6e0cc', '#f2eedc'), 130, r)
    gable = [(x0, eave + .5), (xm, apex), (x1, eave + .5)]
    gable_planks(c, xm, apex, x0, x1, eave, 8, ('#4a3220', '#7a5a3a', '#a68660'), r)
    # Soot fanning up from the oven mouth.
    for k in range(9):
        c.blob(xm + r.uniform(-4, 4), 50 + k * 1.2 - 2, 9 - k * .5, 5, 0, ('#3a3630', '#55504a', '#6e6a62'), shift=.1)
    c.blob(xm, 52, 12, 6, 0, ('#4a4640', '#625e56', '#7a766c'), shift=.1)
    # Stone sill, arched mouth with an iron door ajar, wood stored in the niche below.
    c.poly([(xm - 11, 64), (xm - 11, 56), (xm - 7, 51), (xm, 49.5), (xm + 7, 51), (xm + 11, 56), (xm + 11, 64)], hexc('#8a8676'))
    c.poly([(xm - 8, 63), (xm - 8, 57), (xm - 5, 53), (xm, 52), (xm + 5, 53), (xm + 8, 57), (xm + 8, 63)], hexc('#120e0a'))
    c.blob(xm - 1, 61, 4, 1.4, 0, ('#4a1a0a', '#8a2a10', '#c8501a'), shift=.2)
    c.poly([(xm + 8, 63), (xm + 8, 52.5), (xm + 13, 54), (xm + 13, 64)], hexc('#2e3034'))
    c.line([(xm + 8.6, 54), (xm + 12.4, 55.2)], .5, '#6a6e74')
    c.disc(xm + 11.6, 59, .7, '#8a8e94')
    rect(c, xm - 13, 63.5, xm + 14, 66.5, '#6e6a60')
    rect(c, xm - 13, 63.5, xm + 14, 64.3, '#a8a494')
    rect(c, xm - 11, 67, xm + 11, ground, '#1a120a')
    for i in range(4):
        for j in range(2):
            log_head(c, xm - 8 + i * 5.4 + (j % 2) * 2, 70 + j * 4.4, 2.3, r)
    # Shingle roof and a short chimney at the back.
    ov = 5
    ridge0, ridge1 = (xm, apex - 5), (xm + dx, apex - 5 + dy)
    eave0 = (x1 + ov, eave + ov * .8)
    roof = [ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0]
    cx_, cy_ = qpt(roof, .78, .2)
    shingles(c, roof, 7, 7, ('#3a3028', '#6e5a48', '#9c8670'), r, moss=.2)
    rect(c, cx_ - 3.5, cy_ - 11, cx_ + 3.5, cy_ + 2, '#8a8272')
    rect(c, cx_ - 3.5, cy_ - 11, cx_ - 1.2, cy_ + 2, '#b0a896')
    rect(c, cx_ - 4.5, cy_ - 13, cx_ + 4.5, cy_ - 10, '#3a3430')
    c.poly([(x0 - ov, eave + ov * .8), ridge0, (ridge0[0], ridge0[1] + 4), (x0 - ov + 3, eave + ov * .8 + 1)], hexc('#3a2a1c'))
    for a, b in (((x0 - ov, eave + ov * .8), ridge0), (ridge0, eave0)):
        c.line([a, b], 2.8, '#3e2814')
        c.line([(a[0], a[1] - .8), (b[0], b[1] - .8)], 1.2, '#9a7a56')
    # The long bread peel leaning on the front corner.
    c.line([(x0 - 3, ground - 1), (x0 + 3, eave - 4)], 1.3, '#6a4a2a')
    c.line([(x0 - 3.4, ground - 1.4), (x0 + 2.6, eave - 4.4)], .45, '#b08452')
    c.poly([(x0 + .8, eave - 3), (x0 + 6.4, eave - 1.8), (x0 + 8.6, eave - 14), (x0 + 3.6, eave - 15.6)], hexc('#8a6238'))
    c.poly([(x0 + .8, eave - 3), (x0 + 3, eave - 2.5), (x0 + 5.6, eave - 15.2), (x0 + 3.6, eave - 15.6)], hexc('#c09462'))
    for _ in range(30):
        x = x0 - 4 + r.random() * (x1 + dx - x0 + 4)
        y = ground - max(0, x - x1) * .5
        c.line([(x, y + 1), (x + r.uniform(-1.5, 1.5), y - r.uniform(2, 5))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'bread-oven')


def milk_can(c, cx, bottom, s, r):
    """An aluminium Milchkanne: straight body, sloped shoulder, a neck and a lid with a clasp."""
    alu = ('#4e555c', '#8e979e', '#dce4e8')
    staves(c, cx, bottom - 11 * s, bottom, 4.4 * s, 9, alu, r, hoops=((bottom - 1.2 * s, .9 * s), (bottom - 7 * s, .6 * s)))
    staves(c, cx, bottom - 11 * s, bottom - 14 * s, 4.4 * s, 9, alu, r, taper=.5)
    staves(c, cx, bottom - 14 * s, bottom - 16 * s, 2.3 * s, 6, alu, r)
    c.blob(cx, bottom - 16.4 * s, 3 * s, 1.2 * s, 0, ('#5a6168', '#a4adb4', '#eef4f6'), shift=.2)
    c.disc(cx - .6 * s, bottom - 17.2 * s, .9 * s, '#6a7178')
    for d in (-1, 1):
        c.line([(cx + d * 4.4 * s, bottom - 12 * s), (cx + d * 5.6 * s, bottom - 13.4 * s), (cx + d * 5.4 * s, bottom - 10 * s)],
               .55 * s, '#5a6168')


def milk_bench():
    """A Milchbankl by the lane: a little wooden stand where the cans wait for the dairy truck."""
    c = Canvas(64, 64)
    r = random.Random(31)
    c.blob(32, 59, 30, 4, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    x0, x1, y, dx, dy = 6, 40, 38, 10, -6
    wood = ('#3e2814', '#6a4a2a', '#9a7448')
    for x in (x0 + 2 + dx, x1 - 2 + dx):
        pole(c, x, y + dy + 2, x, 58 + dy, 2.2, ('#2e1c0c', '#4a3220', '#6a4a2e'), r, grain=1)
    top = [(x0, y), (x1, y), (x1 + dx, y + dy), (x0 + dx, y + dy)]
    planks(c, top, 4, wood, r, vertical=False, grain=2)
    c.poly([(x0, y), (x1, y), (x1, y + 3), (x0, y + 3)], hexc('#4a3018'))
    c.line([(x0, y), (x1, y)], .7, '#b08452')
    c.poly([(x1, y), (x1 + dx, y + dy), (x1 + dx, y + dy + 3), (x1, y + 3)], hexc('#2e1c0c'))
    for x in (x0 + 2, x1 - 2):
        pole(c, x, y + 2, x, 58, 2.6, wood, r, grain=1)
    c.line([(x0 + 2, 52), (x1 - 2, 52)], 1.4, '#4a3018')
    milk_can(c, 29, y - 2.5, 1.55, r)
    milk_can(c, 16, y - .5, 1.6, r)
    milk_can(c, 53, 59, 1.5, r)
    for _ in range(22):
        x = 3 + r.random() * 58
        c.line([(x, 59), (x + r.uniform(-1.5, 1.5), 59 - r.uniform(1.5, 4.5))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'milk-bench')


def signpost():
    """A Wegweiser: white arrow boards with the red-white-red mark, on a larch post with a cap."""
    c = Canvas(54, 82)
    r = random.Random(9)
    c.blob(26, 77, 14, 3, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    stone(c, 21, 76, 5, 2.6, r, 0)
    stone(c, 31, 76.5, 4, 2.2, r, 2)
    pole(c, 26, 8, 26, 76, 3.6, ('#3e2814', '#6a4a2a', '#9a7448'), r, grain=5)
    c.poly([(21.5, 9), (26, 4.5), (30.5, 9), (30.5, 10), (21.5, 10)], hexc('#3e2814'))
    c.line([(21.8, 8.8), (26, 4.8)], .7, '#a87c4c')
    for (y, x0, x1, d) in ((15, 27, 52, 1), (25, 2, 25, -1), (35, 27, 46, 1)):
        h = 7
        tip = x1 if d > 0 else x0
        tail = x0 if d > 0 else x1
        pts = [(tail, y), (tip - d * 4, y), (tip, y + h / 2), (tip - d * 4, y + h), (tail, y + h)]
        c.poly([(px + .8, py + .9) for px, py in pts], hexc('#2a2a26'))
        c.poly(pts, hexc('#e8e4d6'))
        c.poly([(tail, y), (tip - d * 4, y), (tip - d * 4.4, y + 1.2), (tail, y + 1.2)], hexc('#fbf8ee'))
        # Red-white-red flag toward the tip.
        for k, col in ((0, '#c8282a'), (1, '#f4f0e4'), (2, '#c8282a')):
            fx = tip - d * (5.4 + k * 1.8)
            c.poly([(fx, y + .6), (fx - d * 1.6, y + .6), (fx - d * 1.6, y + h - .6), (fx, y + h - .6)], hexc(col))
        # Two lines of lettering and a number.
        for k, ly in enumerate((y + 2.4, y + 4.8)):
            xa, xb = (tail + d * 2, tip - d * (11 + k * 3))
            c.line([(min(xa, xb), ly), (max(xa, xb), ly)], .7, '#3a3a36')
        c.line([(tail + d * 2, y + h - 1.2), (tail + d * 5, y + h - 1.2)], .5, '#9a2a22')
        c.line([(26 + d * .5, y + 1), (26 + d * .5, y + h - 1)], .9, '#4a4c50')
    for _ in range(18):
        x = 14 + r.random() * 26
        c.line([(x, 77), (x + r.uniform(-1.5, 1.5), 77 - r.uniform(2, 6))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    c.blob(17, 71, 1.4, 1.2, 0, ('#4a2a7a', '#7a5ab8', '#b49ae0'), shift=.25)
    finish(c, 'signpost')


def lug_tyre(c, x, y, rad, rim, r, far=False):
    """A deep-lugged radial tyre on a big rim, clean and new."""
    dark = far
    c.disc(x, y, rad, '#0e0e10')
    n = int(rad * 1.6)
    for k in range(n):
        a = k / n * math.tau
        p0 = (x + math.cos(a) * rad * .8, y + math.sin(a) * rad * .8)
        p1 = (x + math.cos(a + .16) * rad * .99, y + math.sin(a + .16) * rad * .99)
        lit = -math.cos(a + .9)  # lugs on the upper left catch the light
        c.line([p0, p1], rad * .13, mix('#26262a', '#5a5a60', max(0, lit) * (.4 if dark else 1)))
    c.disc(x, y, rad * .76, '#1a1a1e')
    c.disc(x - rad * .04, y - rad * .04, rad * .7, '#2c2c32')
    rim_d = mix(rim, '#000000', .5 if not dark else .7)
    c.disc(x, y, rad * .6, rim_d)
    c.disc(x - rad * .04, y - rad * .04, rad * .55, mix(rim, '#000000', .35) if dark else rim)
    if not dark:
        c.disc(x - rad * .16, y - rad * .18, rad * .3, mix(rim, '#ffffff', .22))
        c.disc(x, y, rad * .42, mix(rim, '#000000', .18))
        for k in range(8):
            a = k / 8 * math.tau + .2
            c.disc(x + math.cos(a) * rad * .48, y + math.sin(a) * rad * .48, rad * .05 + .2, mix(rim, '#000000', .55))
    c.disc(x, y, rad * .24, '#3a3c40' if not dark else '#202224')
    c.disc(x - rad * .05, y - rad * .05, rad * .17, '#8a8e94' if not dark else '#3a3c40')
    c.disc(x, y, rad * .07, '#2a2a2e')


def tractor():
    """A brand-new tractor parked by the barn: deep green bonnet and cab, anthracite frame,
    red rims, the big glass cab and a row of work lights on the roof. No badge or lettering."""
    c = Canvas(124, 100)
    r = random.Random(2026)
    c.blob(62, 95, 58, 5, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    green = ('#1a4012', '#36701e', '#62983a')
    anth = ('#1a1c1e', '#2e3236', '#4e5458')
    red = '#c81e1c'
    ground = 95
    rx, ry, rr = 88, ground - 24, 24
    fx, fy, fr = 26, ground - 16, 16
    lug_tyre(c, rx + 7, ry - 4, rr, red, r, far=True)
    lug_tyre(c, fx + 6, fy - 3, fr, red, r, far=True)
    # Frame, front weight and the engine sump in anthracite.
    rect(c, 18, 58, 84, 76, anth[1])
    rect(c, 18, 58, 84, 60, anth[2])
    c.poly([(3, 58), (14, 56), (16, 78), (5, 78)], hexc(anth[0]))
    c.poly([(3, 58), (14, 56), (14, 59), (3, 61)], hexc(anth[2]))
    for y in (64, 69, 74):
        c.line([(5, y), (15, y - .5)], .6, '#4e5458')
    # Bonnet: long, rising toward the cab, a black band with a plain silver pinstripe along its side.
    bonnet = [(9, 44), (13, 38), (24, 36), (64, 32), (66, 32), (66, 60), (9, 60)]
    c.poly(bonnet, hexc(green[1]))
    c.poly([(13, 38), (24, 36), (64, 32), (66, 32), (66, 36), (24, 40), (12, 42)], hexc(green[2]))
    c.line([(14, 38.4), (24, 36.6), (64, 32.6)], .5, '#a8d070')
    c.poly([(9, 55), (66, 55), (66, 60), (9, 60)], hexc(green[0]))
    c.poly([(16, 46), (60, 43), (60, 52), (16, 53)], hexc(anth[0]))
    c.line([(16, 46), (60, 43)], .5, '#5a6066')
    c.line([(19, 49.6), (46, 47.6)], .7, '#b8bec4')
    c.line([(19, 50.4), (46, 48.4)], .4, '#6a7076')
    for k in range(5):
        c.line([(49 + k * 2, 45), (49 + k * 2, 50.5)], .6, '#4e5458')
    # Grille and the LED headlights.
    c.poly([(5, 44), (10, 42), (11, 60), (5, 60)], hexc('#141416'))
    for y in range(46, 60, 2):
        c.line([(5.6, y), (10.4, y - .3)], .5, '#6a7076')
    c.poly([(8, 39), (14, 37), (15, 40), (9, 42)], hexc('#2a2c30'))
    c.line([(9, 40.6), (14.2, 38.6)], .9, '#f4fbff')
    c.disc(11, 40, 1.2, '#ffffff')
    # Front mudguard that steers with the wheel.
    lug_tyre(c, fx, fy, fr, red, r)
    pts = [(fx + math.cos(a) * (fr + 3), fy + math.sin(a) * (fr + 3)) for a in [math.pi * (1.12 + .78 * k / 12) for k in range(13)]]
    inner = [(fx + math.cos(a) * (fr + 1), fy + math.sin(a) * (fr + 1)) for a in [math.pi * (1.12 + .78 * k / 12) for k in range(13)]]
    c.poly(pts + inner[::-1], hexc(anth[0]))
    c.line(pts, .6, '#5a6066')
    # Cab: green base, black pillars, tinted glass all round, green roof with work lights.
    c.poly([(62, 60), (62, 50), (104, 50), (108, 58), (104, 62)], hexc(green[1]))
    c.line([(62, 50.4), (104, 50.4)], .6, green[2])
    c.poly([(63, 51), (63, 20), (67, 14), (104, 14), (108, 20), (108, 51)], hexc('#121416'))
    c.poly([(65, 50), (65, 22), (68, 17), (72, 17), (72, 50)], hexc('#22343e'))
    c.poly([(74, 50), (74, 17), (104, 17), (106, 21), (106, 50)], hexc('#2a3e4a'))
    c.poly([(80, 50), (92, 17), (97, 17), (85, 50)], hexc('#4a6676'))
    c.poly([(88, 50), (99, 20), (101, 20), (90, 50)], hexc('#5a7888'))
    c.line([(66, 22), (70, 18)], .6, '#8aa8b8')
    c.blob(88, 40, 6, 7, 0, ('#16202a', '#1e2a34', '#26343e'), shift=.1)  # the empty seat
    c.line([(73, 17), (73, 50)], 1.4, '#0e1012')
    c.poly([(60, 15), (64, 8), (106, 7), (110, 12), (110, 16), (60, 17)], hexc(green[1]))
    c.poly([(64, 8), (106, 7), (108, 9.5), (62, 11)], hexc(green[2]))
    c.poly([(60, 15), (110, 14.6), (110, 17), (60, 17.4)], hexc(green[0]))
    for x in (64, 70, 98, 104):
        rect(c, x, 15, x + 3, 17, '#1a1c1e')
        rect(c, x + .5, 15.5, x + 2.5, 16.6, '#f4fbff')
    c.disc(85, 6.5, 1.4, '#f0a020')  # beacon
    c.disc(84.6, 6, .6, '#ffe8a0')
    # Mirror on its arm, the upright exhaust with a chrome tip.
    c.line([(63, 22), (55, 20)], .9, '#1a1c1e')
    rect(c, 52, 15, 56, 25, '#1a1c1e')
    rect(c, 52.6, 15.6, 54, 24.4, '#5a7888')
    c.line([(61, 52), (61, 6)], 2.4, '#1a1c1e')
    c.line([(60.4, 50), (60.4, 7)], .6, '#5a6066')
    rect(c, 59.6, 3, 62.4, 7, '#c8ccd0')
    rect(c, 59.6, 3, 60.6, 7, '#f4f6f8')
    # Steps up to the door and the rear mudguard over the big wheel.
    for y in (62, 67, 72):
        rect(c, 64, y, 72, y + 1.6, '#1a1c1e')
        c.line([(64, y), (72, y)], .4, '#6a7076')
    lug_tyre(c, rx, ry, rr, red, r)
    a0, a1 = math.pi * 1.04, math.pi * 1.9
    pts = [(rx + math.cos(a0 + (a1 - a0) * k / 16) * (rr + 4), ry + math.sin(a0 + (a1 - a0) * k / 16) * (rr + 4)) for k in range(17)]
    inner = [(rx + math.cos(a0 + (a1 - a0) * k / 16) * (rr + 1), ry + math.sin(a0 + (a1 - a0) * k / 16) * (rr + 1)) for k in range(17)]
    c.poly(pts + inner[::-1], hexc(green[1]))
    c.line(pts, .8, green[2])
    c.line(inner, .6, green[0])
    # Rear linkage.
    c.line([(108, 66), (120, 72)], 1.8, '#1a1c1e')
    c.line([(108, 76), (120, 72)], 1.8, '#1a1c1e')
    c.disc(120, 72, 1.4, '#c8ccd0')
    for _ in range(26):
        x = 4 + r.random() * 116
        c.line([(x, ground + 1), (x + r.uniform(-1.5, 1.5), ground - r.uniform(1.5, 4))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'tractor')


def laundry_line():
    """Washing hung out between two posts, a forked prop holding up the sagging line."""
    c = Canvas(132, 78)
    r = random.Random(64)
    c.blob(66, 73, 62, 3.6, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    wood = ('#3e2814', '#6a4a2a', '#9a7448')
    for x in (8, 124):
        pole(c, x, 8, x, 73, 2.8, wood, r, grain=3)
        pole(c, x - 6, 10, x + 6, 10, 1.8, wood, r, grain=1)
    sag = lambda x: 11 + 9 * (1 - ((x - 66) / 58) ** 2)  # noqa: E731
    pole(c, 64, 73, 66.4, sag(66) + 1, 1.6, ('#4a3220', '#7a5a3a', '#a68660'), r, grain=2)
    c.line([(66.4, sag(66) + 1.5), (64.4, sag(66) - 2.5)], .9, '#7a5a3a')
    c.line([(66.4, sag(66) + 1.5), (68.6, sag(66) - 2.5)], .9, '#7a5a3a')
    c.line([(x, sag(x)) for x in range(2, 131, 3)], .6, '#d8d4c8')

    def hang(x0, x1, length, cols, kind):
        ya, yb = sag(x0), sag(x1)
        dark, base, light = cols
        if kind == 'shirt':
            body = [(x0 + 2, ya), (x1 - 2, yb), (x1 + 1, yb + 3), (x1 - 1, yb + 7), (x1 - 2.4, yb + 6),
                    (x1 - 2.4, yb + length), (x0 + 2.4, ya + length), (x0 + 2.4, ya + 6), (x0 + 1, ya + 7), (x0 - 1, ya + 3)]
            c.poly(body, hexc(base))
            c.poly([(x0 + 2, ya), (x0 + 5, ya + .3), (x0 + 5, ya + length), (x0 + 2.4, ya + length)], hexc(light))
            c.line([((x0 + x1) / 2, (ya + yb) / 2 + 1), ((x0 + x1) / 2, (ya + yb) / 2 + length - 1)], .45, dark)
            for k in range(3):
                c.disc((x0 + x1) / 2 + .8, (ya + yb) / 2 + 3 + k * 3, .45, dark)
        elif kind == 'trousers':
            xm = (x0 + x1) / 2
            c.poly([(x0, ya), (x1, yb), (x1 + .6, yb + length), (xm + 1, (ya + yb) / 2 + length),
                    (xm, (ya + yb) / 2 + 6), (xm - 1, (ya + yb) / 2 + length), (x0 - .6, ya + length)], hexc(base))
            c.poly([(x0, ya), (x0 + 2.4, ya), (x0 + 1.8, ya + length), (x0 - .6, ya + length)], hexc(light))
            c.line([(xm + 2.6, yb + 2), (xm + 3, yb + length - 1)], .45, dark)
            c.line([(x0, ya + 1.6), (x1, yb + 1.6)], .7, dark)
        elif kind == 'cloth':
            c.poly([(x0, ya), (x1, yb), (x1 - .5, yb + length), (x0 + .5, ya + length)], hexc(light))
            n = 5
            for i in range(n):
                for j in range(int(length / 3)):
                    if (i + j) % 2 == 0:
                        p = qsub([(x0, ya), (x1, yb), (x1 - .5, yb + length), (x0 + .5, ya + length)],
                                 i / n, j * 3 / length, (i + 1) / n, min(1, (j + 1) * 3 / length))
                        c.poly(p, hexc(base))
            c.line([(x1 - .3, yb), (x1 - .7, yb + length)], .6, dark)
        elif kind == 'towel':
            c.poly([(x0, ya), (x1, yb), (x1 - .3, yb + length), (x0 + .3, ya + length)], hexc(base))
            for f in (.25, .75):
                c.line([(x0, ya + length * f), (x1, yb + length * f)], 1.2, cols[0])
            c.poly([(x0, ya), (x0 + 1.6, ya), (x0 + 1.9, ya + length), (x0 + .3, ya + length)], hexc(light))
        elif kind == 'sock':
            c.poly([(x0, ya), (x1, yb), (x1, yb + length - 2), (x1 + 2.4, yb + length - 1),
                    (x1 + 2.2, yb + length + 1), (x0, ya + length)], hexc(base))
            c.line([(x0, ya + 1.2), (x1, yb + 1.2)], .7, light)
        for px in (x0 + 1, x1 - 1):
            c.poly([(px - .6, sag(px) - 1.8), (px + .6, sag(px) - 1.8), (px + .6, sag(px) + 2), (px - .6, sag(px) + 2)],
                   hexc('#a87c4c'))

    hang(16, 30, 15, ('#9a9a90', '#e4e2d8', '#fafaf2'), 'shirt')
    hang(34, 46, 24, ('#1e2e4a', '#3a5482', '#5a78a8'), 'trousers')
    hang(50, 63, 15, ('#7a1a18', '#c8302a', '#f4ece0'), 'cloth')
    hang(71, 75, 9, ('#3a3a3a', '#6a6a66', '#9a9a92'), 'sock')
    hang(78, 82, 9, ('#6a1a14', '#a83a2a', '#d06a52'), 'sock')
    hang(87, 101, 18, ('#2a5a3a', '#e4dcc4', '#faf4e4'), 'towel')
    hang(105, 118, 14, ('#5a5a50', '#c8c2a8', '#e4dec4'), 'shirt')
    for _ in range(40):
        x = 2 + r.random() * 128
        c.line([(x, 74), (x + r.uniform(-1.5, 1.5), 74 - r.uniform(2, 6))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    c.blob(30, 72, 4, 1.6, 0, ('#6a5a3a', '#9a8458', '#c0a878'), shift=.15)  # the wicker basket
    for k in range(4):
        c.line([(26.5 + k * 2.2, 70.6), (27 + k * 2.2, 73)], .4, '#5a4a2a')
    finish(c, 'laundry-line')


# --- Wild hedges: Feldhecken of mixed native shrubs, in their autumn colours and fruit.

SHRUBS = {
    # leaves dark..light (back to the sunny side), twigs, fruit (dark, base, light), fruit size, leaf size
    'hawthorn': dict(leaves=('#24381a', '#365222', '#4e6a2c', '#6e8238', '#8e9046'), twig='#3a2a1e',
                     fruit=('#5a120e', '#a02a1e', '#d8604a'), fr=1, cluster=3, leaf=(2.6, 1.6), density=1.0),
    'blackthorn': dict(leaves=('#1c2a16', '#2a3e1c', '#3e5226', '#56662e', '#707440'), twig='#1e1612',
                       fruit=('#1e1e36', '#3a4470', '#8a96bc'), fr=1.2, cluster=2, leaf=(2.2, 1.2), density=.7),
    'dogrose': dict(leaves=('#34341a', '#4e4c22', '#6e6a2a', '#8e8236', '#a89040'), twig='#5a2a1a',
                    fruit=('#6a1a0c', '#b83a18', '#e8784a'), fr=1.2, cluster=1, leaf=(2.4, 1.6), density=.75),
    'hazel': dict(leaves=('#3e3c1a', '#5a5422', '#7a6e2a', '#9a8a36', '#b4a04a'), twig='#4a3a2a',
                  fruit=None, fr=0, cluster=0, leaf=(4, 3), density=.95),
    'elder': dict(leaves=('#20321a', '#304822', '#46602a', '#5e7634', '#7a8a40'), twig='#5a4a3a',
                  fruit=('#120a14', '#2e1a2e', '#6a4a6a'), fr=.8, cluster=9, leaf=(3.2, 1.6), density=.9),
    'spindle': dict(leaves=('#3e1a16', '#5e2420', '#82342a', '#a24a34', '#ba6a44'), twig='#3a4a2a',
                    fruit=('#7a2244', '#c8547a', '#eea0b8'), fr=1.1, cluster=2, leaf=(2.8, 1.5), density=.85),
}


def shrub(c, cx, base, w, h, kind, r, lean=0.):
    """One wild shrub: a fan of stems, a loose crown of leaves lit from the upper left, fruit on
    the outside where a hedgehog can smell it falling."""
    sp = SHRUBS[kind]
    tones = sp['leaves']
    # Irregular crown down to the ground: a low tier of wide lobes, a ragged upper tier.
    lobes = []
    n_low, n_up = 2 + int(w / 22), 3 + int(w / 14)
    for k in range(n_low):
        lx = cx + ((k + .5) / n_low - .5) * w * .8 + r.uniform(-3, 3)
        lobes.append((lx, base - h * r.uniform(.2, .3), w * r.uniform(.2, .28), h * r.uniform(.22, .3)))
    for _ in range(n_up):
        u = r.uniform(-.42, .42)
        lx = cx + u * w + lean * h * .25
        ly = base - h * (r.uniform(.5, .78) - abs(u) * .3)
        lobes.append((lx, ly, w * r.uniform(.13, .22), h * r.uniform(.14, .24)))
    def inside(x, y):
        return any(((x - lx) / lrx) ** 2 + ((y - ly) / lry) ** 2 < 1 for lx, ly, lrx, lry in lobes)

    # Stems fanning out of the ground.
    for k in range(5 + int(w / 12)):
        t = (k + .5) / (5 + int(w / 12)) - .5
        x1 = cx + t * w * .9 + lean * h * .4 + r.uniform(-3, 3)
        y1 = base - h * r.uniform(.45, .85)
        mx = cx + t * w * .3 + r.uniform(-2, 2)
        pts = [(cx + t * 6, base), (mx, base - h * .3), (x1, y1)]
        c.line(pts, 1.4, mix(sp['twig'], '#000000', .3))
        c.line([(p[0] - .3, p[1]) for p in pts], .5, mix(sp['twig'], '#a89070', .35))
    # Dark interior mass, then leaves back to front, brighter where they face the light.
    for lx, ly, lrx, lry in lobes:
        c.blob(lx, ly + 2, lrx * .92, lry * .9, 0, (mix(tones[0], '#000000', .35), tones[0], tones[1]), shift=.05)
    n = int(w * h * .16 * sp['density'])
    leaves = []
    tries = 0
    while len(leaves) < n and tries < n * 12:
        tries += 1
        x = cx + r.uniform(-.75, .75) * w + lean * h * .3
        y = base - r.random() * h
        if not inside(x, y):
            continue
        # How much this spot faces the light: up and left of its lobe centre, and toward the outside.
        best = min(lobes, key=lambda L: ((x - L[0]) / L[2]) ** 2 + ((y - L[1]) / L[3]) ** 2)
        nx, ny = (x - best[0]) / best[2], (y - best[1]) / best[3]
        edge = min(1, math.hypot(nx, ny))
        b = .45 + .45 * (-.55 * nx - .8 * ny) * edge + r.uniform(-.18, .18) + (base - y) / h * .15
        leaves.append((b, x, y))
    ll, lw = sp['leaf']
    for b, x, y in sorted(leaves):
        i = max(0, min(4, int(b * 5)))
        cols = (tones[max(0, i - 1)], tones[i], tones[min(4, i + 1)])
        a = r.uniform(0, math.tau) if kind != 'hazel' else r.uniform(-2.6, -.5)
        leaf(c, x, y, ll * r.uniform(.8, 1.2), lw, a, cols)
    # Shoots poking out of the top: a wild hedge is never cut.
    for _ in range(2 + int(w / 20)):
        top = min(lobes, key=lambda L: L[1] - L[3] + r.random() * 8)
        x = top[0] + r.uniform(-.6, .6) * top[2]
        y = top[1] - top[3] * .7
        a = -math.pi / 2 + r.uniform(-.8, .8) + (.5 if kind == 'dogrose' else 0) * r.choice((-1, 1))
        L = r.uniform(4, 9)
        c.line([(x, y), (x + math.cos(a) * L, y + math.sin(a) * L)], .5, sp['twig'])
        if kind not in ('blackthorn',):
            leaf(c, x + math.cos(a) * L, y + math.sin(a) * L, ll, lw, a, tones[2:5])
    # A few holes into the hedge with bare twigs crossing them.
    for _ in range(max(1, int(w / 30))):
        x, y = cx + r.uniform(-.35, .35) * w, base - h * r.uniform(.2, .5)
        if inside(x, y):
            c.blob(x, y, r.uniform(2, 3.4), r.uniform(1.6, 2.6), 0, ('#0e140a', '#141c0e', '#1a2412'), shift=.05)
            c.line([(x - 3, y + 1), (x + 3, y - 1.5)], .5, sp['twig'])
    # Fruit, on the outside of the crown.
    if sp['fruit']:
        nf = int(w * h * .0075 * (1.3 if kind in ('dogrose', 'spindle') else 1))
        for _ in range(nf):
            for _ in range(20):
                x = cx + r.uniform(-.7, .7) * w + lean * h * .3
                y = base - h * r.uniform(.2, .95)
                if inside(x, y) and not inside(x - 2, y - 3) or (inside(x, y) and r.random() < .35):
                    break
            else:
                continue
            fr = sp['fr']
            if kind == 'elder':
                c.line([(x, y - 3), (x - 2, y + 1)], .4, '#8a2a4a')
                c.line([(x, y - 3), (x + 2.4, y + .6)], .4, '#8a2a4a')
                for _ in range(sp['cluster']):
                    c.disc(x + r.uniform(-2.6, 2.6), y + r.uniform(-.6, 1.8), fr, sp['fruit'][0])
                for _ in range(3):
                    c.disc(x + r.uniform(-2, 1), y + r.uniform(-.4, 1), fr * .6, sp['fruit'][2])
                continue
            for k in range(max(1, r.randint(1, sp['cluster']))):
                fx, fy = x + r.uniform(-1.6, 1.6) * (k > 0), y + r.uniform(-1, 1.4) * (k > 0)
                if kind == 'dogrose':
                    c.blob(fx, fy, fr * .8, fr * 1.15, r.uniform(-.4, .4), sp['fruit'], shift=.25)
                    c.disc(fx, fy + fr, .4, '#3a1a0a')
                elif kind == 'spindle':
                    c.blob(fx, fy, fr, fr, 0, sp['fruit'], shift=.2)
                    c.disc(fx + .3, fy + fr * .6, fr * .45, '#f0a020')
                else:
                    c.blob(fx, fy, fr, fr, 0, sp['fruit'], shift=.22)


def hedge_base(c, x0, x1, base, r, bramble=True):
    """The foot of a hedge: shadow, leaf litter, grass and a bramble or two creeping out."""
    for _ in range(int((x1 - x0) * .5)):
        x = r.uniform(x0, x1)
        c.blob(x, base + r.uniform(-1, 1.5), r.uniform(1.4, 2.6), 1, 0,
               r.choice((('#5a2a12', '#8a4a1e', '#b8742e'), ('#6a5a1e', '#9a8a2e', '#c8b44a'), ('#4a2a1a', '#6a3a1e', '#8a5a2e'))), shift=.2)
    if bramble:
        for _ in range(int((x1 - x0) / 40) + 1):
            bx = r.uniform(x0 + 6, x1 - 6)
            for k in range(7):
                a = -math.pi / 2 + r.uniform(-1.1, 1.1)
                leaf(c, bx + r.uniform(-6, 6), base - 1 - r.random() * 4, 3.4, 2.6, a, ('#24381a', '#3e5a24', '#5e7e30'))
            for _ in range(3):
                c.disc(bx + r.uniform(-6, 6), base - 2 - r.random() * 5, .9, r.choice(('#1a1020', '#2a1a30', '#6a1a24')))
    for _ in range(int((x1 - x0) * .5)):
        x = r.uniform(x0, x1)
        c.line([(x, base + 1.5), (x + r.uniform(-1.5, 1.5), base - r.uniform(2, 6))], .8,
               r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22', '#8a8a3a')))


HEDGES = {
    # name: canvas size and shrubs (kind, centre x, width, height, lean)
    'wild-hedge-a': ((150, 84), (('hawthorn', 32, 50, 66, -.1), ('dogrose', 78, 46, 46, .1), ('hawthorn', 118, 54, 74, .05))),
    'wild-hedge-b': ((150, 88), (('hazel', 34, 58, 78, -.15), ('blackthorn', 84, 52, 58, 0), ('spindle', 122, 40, 62, .1))),
    'wild-hedge-c': ((150, 86), (('elder', 36, 60, 76, -.1), ('hawthorn', 92, 48, 60, 0), ('hazel', 124, 40, 70, .15))),
    'wild-hedge-d': ((150, 70), (('blackthorn', 30, 46, 50, -.1), ('dogrose', 72, 54, 44, 0), ('blackthorn', 118, 56, 56, .1))),
}


def wild_hedge(name):
    (w, h), shrubs = HEDGES[name]
    c = Canvas(w, h)
    r = random.Random(sum(map(ord, name)))
    base = h - 6
    c.blob(w / 2, base + 2, w / 2 - 2, 4.5, 0, ('#1a1c14', '#22261a', '#2c3022'), shift=.02)
    # Back row first so the front shrubs overlap it.
    for kind, x, sw, sh, lean in sorted(shrubs, key=lambda s: -s[3]):
        shrub(c, x, base, sw, sh, kind, r, lean)
    hedge_base(c, 4, w - 4, base, r)
    finish(c, name)


def single_shrub(name, kind, w, h, cw, ch):
    c = Canvas(cw, ch)
    r = random.Random(sum(map(ord, name)))
    base = ch - 5
    c.blob(cw / 2, base + 1.5, w / 2 + 4, 3.6, 0, ('#1a1c14', '#22261a', '#2c3022'), shift=.02)
    shrub(c, cw / 2, base, w, h, kind, r)
    hedge_base(c, cw / 2 - w / 2, cw / 2 + w / 2, base, r, bramble=False)
    finish(c, name)


# --- Traditional Tyrolean fences, each one repeating bay; runs tile them along the lane.
# Larch weathers silver-grey; fresh-split wood is warm brown.

GREY_LARCH = ('#3a2e24', '#6e6252', '#a49882')
OLD_LARCH = ('#3e2a1a', '#6e5238', '#a08260')
BARK = ('#2e2016', '#54402c', '#7e6648')


def ring_fence():
    """Stangenzaun mit Zaunringen: long round poles laid between pairs of upright posts and held
    by rings of twisted willow or spruce withies, no nail or wire in it."""
    c = Canvas(64, 36)
    r = random.Random(71)
    for x in (6, 38):  # the back post of each pair
        pole(c, x + 3.4, 35, x + 3.4, 5, 2.2, BARK, r, grain=2)
    for k, y in enumerate((12, 20, 28)):
        # Each pole spans a bay and rests on the next pair a little higher, the ends overlapping.
        for x0 in (-28, 4, 36):
            pole(c, x0, y + 1.6, x0 + 37, y - 1.6, 2.2 + (k == 0) * .2, BARK if (x0 // 32 + k) % 2 else GREY_LARCH, r, grain=3)
    for x in (6, 38):
        pole(c, x, 35, x, 4, 2.5, BARK, r, grain=3)
        c.disc(x, 4.2, 1.3, '#7e6648')
        for y in (12, 20, 28):
            # The twisted ring around both posts, binding the poles.
            for t in range(4):
                c.line([(x - 2, y - 2.8 + t * 1.5), (x + 5.4, y - 2.2 + t * 1.5)], .75, ('#8a7a4a', '#b0a066')[t % 2])
            c.line([(x - 2.2, y - 2.8), (x - 2.2, y + 2.4)], .7, '#6a5a32')
    for _ in range(5):
        x = r.random() * 64
        c.disc(x, 8 + r.random() * 22, .6, r.choice(('#7a8a4a', '#a8b070')))
    finish(c, 'ring-fence')


def spelten_fence():
    """Geflochtener Speltenzaun: thin split larch laths woven in and out of upright stakes,
    the tight fence that keeps hens and deer out of the Bauerngarten."""
    c = Canvas(64, 36)
    r = random.Random(73)
    stakes = [3 + i * 9.15 for i in range(7)]
    rows = [8 + j * 3.9 for j in range(7)]
    tones = [r.choice((GREY_LARCH, GREY_LARCH, GREY_LARCH, OLD_LARCH)) for _ in rows]

    def lath_y(j, x):
        # The lath bows toward the viewer where it passes in front of a stake.
        k = (x - stakes[0]) / 9.15
        return rows[j] + .45 * math.cos(k * math.pi + j * math.pi)

    def lath(j, xa, xb):
        dark, base, light = tones[j]
        xs = [xa + (xb - xa) * t / 8 for t in range(9)]
        top = [(x, lath_y(j, x) - 1.6) for x in xs]
        bot = [(x, lath_y(j, x) + 1.6) for x in xs[::-1]]
        c.poly(top + bot, hexc(base))
        c.line(top, .55, light)
        c.line([(x, y + 3.1) for x, y in top], .5, dark)

    for j in range(len(rows)):
        lath(j, -2, 66)
        for _ in range(3):
            gx = r.uniform(0, 60)
            c.line([(gx, lath_y(j, gx) - .2), (gx + r.uniform(2, 4), lath_y(j, gx))], .35, tones[j][0])
    for i, x in enumerate(stakes):
        pole(c, x, 35, x + r.uniform(-.3, .3), 3.5, 2.2, BARK, r, grain=2)
        c.poly([(x - 1.1, 4), (x, 1.4), (x + 1.1, 4)], hexc(BARK[1]))
        for j in range(len(rows)):
            if (i + j) % 2 == 0:  # this lath passes in front of the stake
                lath(j, x - 2.2, x + 2.2)
    for _ in range(14):
        x = r.random() * 64
        c.line([(x, 35), (x + r.uniform(-1, 1), 35 - r.uniform(2, 5))], .7, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'spelten-fence')


def cross_fence():
    """Kreuzzaun: two split poles crossing in an X in every bay, under a top rail on stout posts."""
    c = Canvas(64, 32)
    r = random.Random(79)
    for x0 in (2, 34):
        pole(c, x0 + 1, 28, x0 + 31, 9, 2, OLD_LARCH, r, grain=2)
        pole(c, x0 + 1, 9, x0 + 31, 28, 2, GREY_LARCH, r, grain=2)
        c.disc(x0 + 16, 18.5, .8, '#2a2a2e')  # the wooden peg where they cross
    pole(c, -2, 7, 66, 6, 2.6, GREY_LARCH, r, grain=5)
    for x in (2, 34):
        pole(c, x, 31, x, 3, 3, BARK, r, grain=3)
        c.disc(x - .5, 6.4, .7, '#2a2a2e')
        c.poly([(x - 1.6, 3.4), (x, 1.6), (x + 1.6, 3.4)], hexc(BARK[1]))
    for _ in range(12):
        x = r.random() * 64
        c.line([(x, 31), (x + r.uniform(-1, 1), 31 - r.uniform(2, 5))], .7, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'cross-fence')


def picket_fence():
    """Staketenzaun: pointed laths nailed to two rails, unpainted larch gone silver,
    round the house garden."""
    c = Canvas(64, 30)
    r = random.Random(83)
    for y in (11, 22):
        pole(c, -2, y, 66, y, 2.2, OLD_LARCH, r, grain=4)
    for i in range(8):
        x = 4 + i * 8
        top = 3 + r.uniform(-.6, .6)
        col = r.choice((GREY_LARCH, GREY_LARCH, OLD_LARCH))
        c.poly([(x - 2.2, 29), (x - 2.2, top + 2.2), (x, top), (x + 2.2, top + 2.2), (x + 2.2, 29)], hexc(col[1]))
        c.poly([(x - 2.2, 29), (x - 2.2, top + 2.2), (x - 1.2, top + 1.2), (x - 1.2, 29)], hexc(mix(col[1], col[2], .55)))
        c.line([(x + 1.9, top + 2.2), (x + 1.9, 29)], .6, col[0])
        for y in (11, 22):
            c.disc(x + .2, y, .35, '#2a2a2e')
        if r.random() < .3:
            c.line([(x + .4, top + 6), (x + .2, top + 12)], .35, col[0])
        if r.random() < .15:
            c.blob(x, r.uniform(16, 26), 1.4, 1.1, 0, ('#3c5a22', '#5e7e30', '#86a44a'), shift=.2)
    for _ in range(16):
        x = r.random() * 64
        c.line([(x, 29), (x + r.uniform(-1, 1), 29 - r.uniform(2, 6))], .7, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'picket-fence')


# --- Waalweg: the irrigation channel along the sunny slope and the things that keep it running.
# The water itself is painted into the ground (src/game/world/WaalPathTerrain.ts); these sprites
# carry no water of their own, only what stands in it or spans it, so they sit on the channel.

FOAM = ('#cfeaea', '#a6d6d0', '#79b59f')


def waalschelle():
    """Waalschelle: a small paddle wheel turning in the Waal, half under water. On the bank behind
    it a little roofed post holds the bell; a rod from a cam on the hub works the hammer, so the
    Waaler hears from afar that the water still flows. Waterline at y 62 = the channel's centre."""
    c = Canvas(60, 72)
    r = random.Random(1300)
    wl = 62
    # The bell post on the far bank, behind the wheel: two posts, a crossbeam and a shingle cap.
    for x in (13, 45):
        pole(c, x, 47, x, 15, 2.8, GREY_LARCH, r, grain=2)
    pole(c, 9, 16, 49, 16, 2.4, OLD_LARCH, r, grain=2)
    shingles(c, [(19, 4), (39, 4), (54, 14), (4, 14)], 2, 6, ('#3a2c20', '#6a5440', '#9a805e'), r, moss=.25)
    c.line([(29, 17), (29, 19)], .8, '#2a2a2e')
    c.poly([(25.4, 27), (26.4, 21), (29, 19), (31.6, 21), (32.6, 27)], hexc('#7a5a1a'))
    c.poly([(26, 26.6), (26.8, 21.4), (29, 19.6), (29, 26.6)], hexc('#d0a03a'))
    c.line([(26.6, 22.6), (27.6, 20.4)], .6, '#fff0a0')
    rect(c, 24.8, 26.4, 33.2, 28, '#4a3810')
    # Hammer on an arm pivoting at the right post; a rod drops from it to the hub.
    c.line([(45, 30), (35.4, 25.6)], 1.4, '#5a3e26')
    c.blob(34.6, 25.2, 2.2, 1.6, -.4, ('#3a2a1e', '#6a4a2e', '#9a7a56'), shift=.15)
    c.disc(45, 30, 1.1, '#2a2a2e')
    c.line([(40, 28), (31.4, 45)], .9, '#3a3a3e')
    for x in (9, 15, 43, 49):
        c.line([(x, 47), (x + r.uniform(-1.5, 1.5), 47 - r.uniform(2, 5))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    # The wheel, only the part above the water: two rims with the paddle boards between them.
    cx, cy, rad = 30, 49, 17
    back = (2.6, -1.8)

    def wheel(layer):
        def on(a, d, o=(0, 0)):
            return cx + o[0] + math.cos(a) * d, cy + o[1] + math.sin(a) * d

        ring(layer, cx + back[0], cy + back[1], rad, 1.8, '#3e2c1c', 48)
        for k in range(12):
            a = k / 12 * math.tau + .2
            board = [on(a, rad - 3), on(a, rad + 3), on(a, rad + 3, back), on(a, rad - 3, back)]
            layer.poly(board, hexc(('#7a6248', '#927658', '#6a5440')[k % 3]))
            layer.line([board[0], board[1]], .9, '#b89a72')
            layer.line([board[2], board[3]], .7, '#32241a')
        for k in range(3):
            a = k / 3 * math.pi + .2
            layer.line([on(a, -rad), on(a, rad)], 2.4, '#32241a')
            layer.line([on(a, -rad), on(a, rad)], 1.5, '#7e6446')
        ring(layer, cx, cy, rad, 2.6, '#32241a', 48)
        ring(layer, cx, cy, rad, 1.7, '#8a6e4e', 48)
        layer.line([on(math.pi + k * .1, rad + .5) for k in range(3, 17)], .7, '#c0a278')

    clipped(c, [(0, 0), (60, 0), (60, wl), (0, wl)], wheel)
    c.disc(cx, cy, 3.2, '#2a1c12')
    c.disc(cx, cy, 2.4, '#5e4630')
    c.disc(cx - .5, cy - .6, 1.2, '#a8acb0')
    # White water where the paddles come up, spray lifted on the rising (left) side.
    for k in range(7):
        x = cx - rad + 1 + k * (2 * rad - 2) / 6
        c.blob(x, wl - .2, 2.2, 1.1, 0, FOAM, shift=.1)
    for _ in range(7):
        c.disc(cx - rad + r.uniform(-1, 4), wl - r.uniform(2, 7), .55, r.choice(FOAM[:2]))
    finish(c, 'waalschelle')


def waal_flume():
    """Kandel: where a gully cuts the slope, the Waal runs over it in a wooden trough on trestles.
    Seen from above at an angle: the water in the open trough, its front board, the trestles
    standing in the gully (painted in the ground) and dry-stone packing where it meets each bank.
    Water at y 12 = the channel's centre at both ends."""
    c = Canvas(176, 60)
    r = random.Random(1310)
    x0, x1 = 3, 173
    # Trestles: crossed legs down to the gully floor, a brace under each joint.
    for x in (52, 88, 124):
        foot = 54 - abs(x - 88) * .06
        pole(c, x - 10, foot, x + 7, 23, 2.2, GREY_LARCH, r, grain=2)
        pole(c, x + 10, foot, x - 7, 23, 2.2, OLD_LARCH, r, grain=2)
        pole(c, x - 9, 26, x + 9, 26, 1.6, GREY_LARCH, r, grain=1)
        for k in range(4):
            c.disc(x + r.uniform(-1.4, 1.4), 28 + k * 6 + r.uniform(0, 3), .65, FOAM[2])
    # The trough: back board's top edge, the water, the front board's top edge and face.
    rect(c, x0, 5, x1, 7.4, '#8a6e4c')
    rect(c, x0, 6.6, x1, 7.4, '#4a3624')
    rect(c, x0, 7.4, x1, 16.6, '#2e5a62')
    rect(c, x0, 7.4, x1, 8.6, '#1d3d44')
    rect(c, x0, 10.6, x1, 12.4, '#376f69')
    for _ in range(44):
        gx = r.uniform(x0, x1 - 4)
        c.line([(gx, r.uniform(9.5, 15.5)), (gx + r.uniform(2, 5), None or r.uniform(9.5, 15.5))], .45, r.choice(('#79b59f', '#5d927b', '#a6d6d0')))
    rect(c, x0, 16.6, x1, 18, '#b08a5e')
    planks(c, [(x0, 18), (x1, 18), (x1, 25), (x0, 25)], 2, OLD_LARCH, r, vertical=False, grain=6)
    for x in (44, 88, 132):
        c.line([(x, 18), (x, 25)], .8, '#2a1a0e')
        rect(c, x - 1.4, 4.6, x + 1.4, 25.6, '#3a3a3e')
        c.line([(x - .8, 5), (x - .8, 25)], .4, '#8a8e94')
    for _ in range(9):
        c.blob(r.uniform(30, 146), r.uniform(21, 25), 1.6, .9, 0, ('#3c5a22', '#5e7e30', '#86a44a'), shift=.2)
    # Dry-stone packing at both banks, with grass growing over the stones.
    stones = [(x, y) for x in (6, 15, 24, 33) for y in (20, 27)] + [(176 - x, y) for x in (6, 15, 24, 33) for y in (20, 27)]
    for i, (x, y) in enumerate(stones):
        if (x > 30 and x < 146) and y == 27:
            continue
        stone(c, x + r.uniform(-1.5, 1.5), y + r.uniform(-1, 1), r.uniform(4.6, 5.6), r.uniform(3.2, 4), r, i)
    for x in list(range(0, 38, 3)) + list(range(140, 176, 3)):
        c.line([(x, 31), (x + r.uniform(-1.5, 1.5), 31 - r.uniform(3, 7))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22', '#8a8a3a')))
    for x in (8, 168):
        for k in range(4):
            leaf(c, x, 30, 6, 2, -math.pi / 2 + (k - 1.5) * .5, ('#24381a', '#3e5a24', '#5e7e30'))
    finish(c, 'waal-flume')


def waaler_hut():
    """Waalerhütte: the Waaler's little dry-stone hut by the channel, a slab roof, his shovel by the door."""
    c = Canvas(104, 92)
    r = random.Random(1320)
    c.blob(50, 86, 48, 5, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    dx, dy = 30, -15
    x0, x1, ground, eave, apex = 10, 64, 86, 48, 26
    xm = (x0 + x1) / 2
    stones = (('#3e3a34', '#6e6a60', '#9a968a'), ('#463e34', '#76685a', '#a2927e'), ('#4a4238', '#7e7262', '#aa9a82'))

    masonry(c, [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, ground + dy), (x1, ground)], 6, 4, r, stones, shaded=True)
    masonry(c, [(x0, eave), (x1, eave), (x1, ground), (x0, ground)], 6, 7, r, stones)
    clipped(c, [(x0, eave + .5), (xm, apex), (x1, eave + .5)],
            lambda layer: masonry(layer, [(x0, apex), (x1, apex), (x1, eave + 1), (x0, eave + 1)], 3, 7, r, stones))
    planks(c, [(xm - 8, 62), (xm + 8, 62), (xm + 8, ground), (xm - 8, ground)], 4, GREY_LARCH, r)
    rect(c, xm - 10, 59, xm + 10, 62, '#4a3a2a')
    c.disc(xm + 5, 74, .8, '#2a2a2e')
    c.poly(shear([(x1 + 12, 58), (x1 + 16, 58), (x1 + 16, 66), (x1 + 12, 66)], x1, dy / dx), hexc('#14100c'))
    ov = 5
    ridge0, ridge1 = (xm, apex - 5), (xm + dx, apex - 5 + dy)
    eave0 = (x1 + ov, eave + ov * .8)
    shingles(c, [ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0], 5, 5, ('#3a3834', '#6e6a62', '#9a968a'), r, moss=.3)
    c.poly([(x0 - ov, eave + ov * .8), ridge0, (ridge0[0], ridge0[1] + 4), (x0 - ov + 3, eave + ov * .8 + 1)], hexc('#3a3632'))
    for a, b in (((x0 - ov, eave + ov * .8), ridge0), (ridge0, eave0)):
        c.line([a, b], 3, '#3a3632')
        c.line([(a[0], a[1] - 1), (b[0], b[1] - 1)], 1.2, '#8a867c')
    c.line([(x0 - 2, ground), (x0 + 6, eave - 10)], 1.3, '#6a4a2a')
    c.line([(x0 - 2.4, ground - .4), (x0 + 5.6, eave - 10.4)], .45, '#b08452')
    c.poly([(x0 - 5, ground + 1), (x0 + 1, ground + 1), (x0 + .4, ground - 7), (x0 - 4, ground - 7)], hexc('#5a5e64'))
    c.line([(x0 - 4.6, ground), (x0 - 3.8, ground - 6.6)], .5, '#a8acb2')
    stone(c, x1 + 8, ground - 1, 3, 2.2, r, 0)
    stone(c, x1 + 22, ground - 8, 3, 2.2, r, 1)
    c.line([(x1 + 4, ground - 4), (x1 + 26, ground - 12)], 2.2, '#7a6450')
    c.line([(x1 + 4, ground - 5), (x1 + 26, ground - 13)], .7, '#a89074')
    for _ in range(30):
        x = x0 - 6 + r.random() * (x1 + dx - x0 + 8)
        y = ground - max(0, x - x1) * .5
        c.line([(x, y + 1), (x + r.uniform(-1.5, 1.5), y - r.uniform(2, 5))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22', '#8a8a3a')))
    finish(c, 'waaler-hut')


def waal_sluice():
    """Schieber: where a ditch leaves the Waal for the orchards, a board gate stands across it
    between two posts on its banks. Lifted a hand's breadth, the water pours out beneath it.
    No water of its own: the ditch is painted in the ground. Gate foot at y 40 = ditch line."""
    c = Canvas(40, 48)
    r = random.Random(1330)
    for x in (7, 33):
        pole(c, x, 44, x, 8, 3, BARK, r, grain=3)
        for _ in range(3):
            c.line([(x - 2 + r.random() * 4, 44), (x + r.uniform(-2, 2), 44 - r.uniform(2, 5))], .8, r.choice(('#4e6e2e', '#6a8a3a')))
    pole(c, 4, 10, 36, 10, 2.4, GREY_LARCH, r, grain=2)
    # The opening under the lifted board, water pouring out.
    rect(c, 9, 33, 31, 39, '#14181c')
    for k in range(13):
        x = 10 + k * 1.6
        c.line([(x, 34), (x + r.uniform(-.4, .4), 41.5)], .8, r.choice(FOAM))
    c.blob(20, 41.6, 10, 1.6, 0, FOAM, shift=.1)
    planks(c, [(9, 15), (31, 15), (31, 33), (9, 33)], 3, GREY_LARCH, r, grain=2)
    rect(c, 9, 32, 31, 33.4, '#3a2a1e')
    # Notched rod and a cross handle to lift it.
    c.line([(20, 15), (20, 3)], 1.2, '#3a3a3e')
    for y in (5, 7.4, 9.8, 12.2):
        c.line([(19.2, y), (21, y - .6)], .5, '#8a8e94')
    c.line([(15, 3), (25, 3)], 1.6, '#3a3a3e')
    c.line([(15, 2.4), (22, 2.4)], .5, '#a8acb2')
    finish(c, 'waal-sluice')


# --- Tappeinerweg: the promenade on the Küchelberg above Meran, planted with southern trees.

CANOPY_SHADOW = ('#1c2218', '#262e20', '#303a28')


def cypress():
    """Säulenzypresse: a tall dark flame of scale foliage, tighter at the tip."""
    c = Canvas(34, 126)
    r = random.Random(1410)
    c.blob(17, 121, 12, 3, 0, CANOPY_SHADOW, shift=.03)
    rect(c, 15.6, 112, 18.4, 122, '#3a2a1e')
    tones = ('#0e1a12', '#16281a', '#203820', '#2e4a28', '#40602e', '#587838')
    for k in range(30):
        y = 116 - k * 3.6
        w = 10.5 * math.sin(min(1, (116 - y) / 110) * math.pi * .92 + .12) ** .7
        c.blob(17 + r.uniform(-1, 1), y, max(1.6, w), 4.4, 0, tones[:3], shift=.12)
    for k in range(30):
        y = 116 - k * 3.6
        w = 10.5 * math.sin(min(1, (116 - y) / 110) * math.pi * .92 + .12) ** .7
        dabs(c, 17 - w * .15, y, max(1.2, w * .9), 3.6, 26, tones, r, length=2.4, width=.6, angle=-math.pi / 2)
    finish(c, 'cypress')


def olive_tree():
    """Olivenbaum: a gnarled, twisted grey trunk and a loose crown of small silvery leaves."""
    c = Canvas(84, 88)
    r = random.Random(1420)
    c.blob(42, 83, 30, 4.5, 0, CANOPY_SHADOW, shift=.03)
    bark = ('#3a3630', '#625c52', '#8e877a')
    for dx, lean in ((-3, -.35), (3, .3), (0, .05)):
        pts = [(42 + dx, 84)]
        for k in range(1, 6):
            pts.append((42 + dx + lean * k * 7 + math.sin(k * 1.7 + dx) * 2.4, 84 - k * 8))
        for a, b in zip(pts, pts[1:]):
            pole(c, a[0], a[1], b[0], b[1], 4.2 - pts.index(a) * .45, bark, r, grain=2)
    for a, ln in ((-2.5, 18), (-.7, 18), (-1.6, 16), (-2.1, 12), (-1.1, 13)):
        x0, y0 = 42, 46
        pole(c, x0, y0, x0 + math.cos(a) * ln, y0 + math.sin(a) * ln, 2, bark, r, grain=1)
    leaves = ('#2a3a2a', '#3e5240', '#566c56', '#748a70', '#94a88c', '#b4c4a8')
    for cx, cy, rx, ry in ((42, 30, 30, 18), (24, 36, 15, 11), (60, 34, 16, 12), (42, 18, 20, 11), (30, 22, 12, 9), (56, 22, 13, 9)):
        c.blob(cx, cy, rx * .82, ry * .78, 0, leaves[:3], shift=.1)
    for cx, cy, rx, ry in ((42, 30, 30, 18), (24, 36, 15, 11), (60, 34, 16, 12), (42, 18, 20, 11)):
        dabs(c, cx, cy, rx * .9, ry * .85, int(rx * ry * 1.1), leaves, r, length=2, width=.55)
    # A few holes in the crown showing branches, and the last olives.
    for _ in range(6):
        c.blob(r.uniform(22, 62), r.uniform(22, 42), 2.2, 1.4, 0, ('#141a12', '#1e2618', '#262e20'), shift=0)
    for _ in range(14):
        x, y = r.uniform(18, 66), r.uniform(18, 44)
        c.disc(x, y, .9, '#1e1828')
        c.disc(x - .3, y - .3, .4, '#5a4a6a')
    finish(c, 'olive-tree')


def agave():
    """Agave: a rosette of thick blue-grey leaves with a spine at each tip, yellow-edged."""
    c = Canvas(50, 38)
    r = random.Random(1430)
    c.blob(25, 34, 20, 3.4, 0, CANOPY_SHADOW, shift=.03)
    tones = ('#2a4446', '#46686a', '#6a9090', '#9ab8b2')
    order = sorted(range(9), key=lambda k: -abs(math.cos(-math.pi * (k / 8))))
    for k in order:
        a = -math.pi * (.04 + k / 8 * .92)
        ln = 16 + 5 * math.sin(k / 8 * math.pi) + r.uniform(-1, 1)
        tip = (25 + math.cos(a) * ln * 1.05, 31 + math.sin(a) * ln * .95)
        nx, ny = -math.sin(a), math.cos(a)
        base = (25, 31)
        pts = [(base[0] + nx * 5, base[1] + ny * 2.2), (tip[0] + nx * 1, tip[1] + ny * 1), tip,
               (base[0] - nx * 5, base[1] - ny * 2.2)]
        c.poly(pts, hexc(tones[1]))
        c.poly([pts[0], pts[1], tip, base], hexc(tones[2] if nx < 0 or a < -math.pi / 2 else tones[0]))
        c.line([base, tip], .5, tones[3])
        c.line([pts[0], pts[1]], .45, '#b8a84a')
        c.line([tip, (tip[0] + math.cos(a) * 2, tip[1] + math.sin(a) * 2)], .5, '#3a2a1e')
    for k in range(5):
        a = -math.pi * (.3 + k * .1)
        c.poly([(25 + math.cos(a) * 6, 30 + math.sin(a) * 6), (25 - 2, 31), (25 + 2, 31)], hexc(tones[2]))
    finish(c, 'agave')


def powder_tower():
    """Pulverturm: the square keep of Burg Ortenstein above Meran, all that is left of it. Rough
    stone, battlements on top, a few slit windows, the later door at its foot."""
    c = Canvas(92, 156)
    r = random.Random(1450)
    c.blob(48, 150, 44, 5, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    x0, x1, ground, top = 10, 58, 150, 30
    dx, dy = 24, -12
    stones = (('#4a4640', '#7a766a', '#a8a492'), ('#4e463a', '#84765e', '#b2a284'), ('#44403a', '#6e6a62', '#9a968a'))

    # Shaded side wall receding to the right, lit front.
    masonry(c, [(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)], 19, 3, r, stones, shaded=True)
    masonry(c, [(x0, top), (x1, top), (x1, ground), (x0, ground)], 19, 6, r, stones)
    quoins(c, x0, x1, top - 1, ground, 11)
    # Battlements: merlons along the front and the side, the wall walk behind.
    c.poly([(x0, top), (x0 + dx, top + dy), (x1 + dx, top + dy), (x1, top)], hexc('#3a3630'))
    for k in range(4):
        mx = x0 + 2 + k * 13.4
        rect(c, mx, top - 10, mx + 8, top + 1, '#7a766a')
        rect(c, mx, top - 10, mx + 8, top - 8.6, '#b4ae9a')
        rect(c, mx + 6.6, top - 10, mx + 8, top + 1, '#4a4640')
    for k in range(2):
        mx = x1 + 5 + k * 11
        my = top + (mx - x1) * dy / dx
        sl = dy / dx
        c.poly([(mx, my - 10), (mx + 7, my - 10 + 7 * sl), (mx + 7, my + 7 * sl + 1), (mx, my + 1)], hexc('#55514a'))
        c.poly([(mx - 2, my - 9), (mx, my - 10), (mx + 7, my - 10 + 7 * sl), (mx + 5, my - 9 + 7 * sl)], hexc('#a8a290'))
    # Slit windows and a later arched door.
    for x, y in ((x0 + 24, 62), (x0 + 24, 98), (x1 + 12, 70)):
        rect(c, x - 1.4, y - 6, x + 1.4, y + 6, '#14100c')
        c.line([(x - 2.6, y + 6.6), (x + 2.6, y + 6.6)], 1, '#c2bca8')
    xm = (x0 + x1) / 2
    c.poly(gothic(xm, ground, 13, 24), hexc('#1a1410'))
    planks(c, [(xm - 5, ground - 16), (xm + 5, ground - 16), (xm + 5, ground), (xm - 5, ground)], 3, ('#2a1a10', '#4a3020', '#6a4a30'), r)
    c.disc(xm + 3, ground - 9, .7, '#c8a04a')
    # Ivy on the shaded corner, grass at the foot.
    for _ in range(26):
        y = r.uniform(ground - 60, ground - 4)
        x = x1 + r.uniform(-2, 7) - (ground - y) * .03
        c.blob(x, y, 2, 1.5, 0, ('#1a2e14', '#2e4a20', '#4a6a2c'), shift=.15)
    for _ in range(34):
        x = x0 - 6 + r.random() * (x1 + dx - x0 + 10)
        y = ground - max(0, x - x1) * .5
        c.line([(x, y + 1), (x + r.uniform(-1.5, 1.5), y - r.uniform(2, 6))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22', '#8a8a3a')))
    finish(c, 'powder-tower')


def promenade_bench():
    """A promenade bench: green slats on curled cast-iron ends, facing the view."""
    c = Canvas(52, 32)
    r = random.Random(1460)
    c.blob(26, 29, 24, 2.6, 0, CANOPY_SHADOW, shift=.03)
    iron = '#1e2420'
    for x in (7, 45):
        c.line([(x - 2, 29), (x - 1, 20), (x + 1, 16), (x, 8), (x - 1.6, 6)], 1.4, iron)
        c.line([(x + 2, 29), (x + 1, 20)], 1.4, iron)
        c.line([(x - 2, 20), (x + 3, 20)], 1.2, iron)
        c.disc(x - 1.6, 6.4, 1.2, iron)
    for k, y in enumerate((8, 11.4)):
        rect(c, 4, y, 48, y + 2.6, '#2e5a3a')
        rect(c, 4, y, 48, y + .8, '#5a8a62')
    for k, y in enumerate((17.4, 19.6)):
        rect(c, 3, y, 49, y + 2, '#2e5a3a' if k else '#4a7a52')
    finish(c, 'promenade-bench')


def promenade_lamp():
    """A cast-iron promenade lamp: fluted post, a four-sided lantern with a warm light."""
    c = Canvas(20, 74)
    r = random.Random(1470)
    c.blob(10, 71, 7, 2, 0, CANOPY_SHADOW, shift=.03)
    iron = ('#141816', '#262e2a', '#46524a')
    rect(c, 6, 64, 14, 71, iron[1])
    rect(c, 6, 64, 7.2, 71, iron[2])
    pole(c, 10, 64, 10, 22, 2.6, iron, r, grain=0)
    for y in (40, 22):
        rect(c, 7.4, y - 1, 12.6, y + 1, iron[1])
    c.line([(10, 26), (4, 30), (3, 27)], .7, iron[1])
    c.line([(10, 26), (16, 30), (17, 27)], .7, iron[1])
    c.poly([(5, 10), (15, 10), (14, 21), (6, 21)], hexc('#ffd88a'))
    c.poly([(6.4, 11), (9.4, 11), (9, 20), (7, 20)], hexc('#fff2c8'))
    for x in (5, 10, 15):
        c.line([(x, 10), (x + (10 - x) * .1, 21)], .7, iron[0])
    c.poly([(3, 10), (10, 3), (17, 10)], hexc(iron[1]))
    c.line([(3.4, 9.6), (10, 3.4)], .5, iron[2])
    c.disc(10, 2.4, 1.2, iron[1])
    finish(c, 'promenade-lamp')


def promenade_wall():
    """The parapet along the promenade: a low wall of dressed stone, capped with slabs, an iron
    railing of plain bars on top. Tiles seamlessly."""
    c = Canvas(64, 34)
    r = random.Random(1480)
    for j, y in enumerate((22, 28)):
        for i in range(5):
            x = i * 14 + (7 if j % 2 else 0) - 4
            stone(c, x + 7, y + 2, 7.4, 3.2, r, i + j)
    rect(c, 0, 17, 64, 20.4, '#8a867a')
    rect(c, 0, 17, 64, 18, '#c2bca8')
    rect(c, 0, 20, 64, 21, '#3a3630')
    for k in range(4):
        c.line([(k * 16 + 15.5, 17), (k * 16 + 15.5, 20.4)], .5, '#4a4640')
    iron = '#1e2420'
    c.line([(0, 2), (64, 2)], 1.4, iron)
    c.line([(0, 1.4), (64, 1.4)], .4, '#56625a')
    c.line([(0, 13), (64, 13)], 1, iron)
    for k in range(8):
        x = 4 + k * 8
        c.line([(x, 2), (x, 17)], .9, iron)
    for x in (4, 36):
        c.line([(x, 17), (x, 1)], 1.6, iron)
        c.disc(x, 1, 1.3, iron)
    for _ in range(8):
        x = r.uniform(0, 64)
        c.line([(x, 33), (x + r.uniform(-1, 1), 33 - r.uniform(2, 5))], .7, r.choice(('#4e6e2e', '#6a8a3a')))
    finish(c, 'promenade-wall')


def cliff_face():
    """Felswand of the Küchelberg: gneiss broken into slanting slabs and facets, each lit by the
    way it faces (light from the upper left), dark joints between them, shadow under every
    overhang and a lit lip on every ledge. A grassy brow on top, scree at the foot. Generated per
    pixel so it wraps seamlessly when tiled."""
    W, H = 128, 96
    rs = np.random.RandomState(1500)
    top, foot = 11, H - 4
    ys, xs = np.mgrid[0:H, 0:W].astype(float)
    # Facets: Voronoi cells stretched along the slant of the foliation, wrapping in x.
    n = 58
    px, py = rs.uniform(0, W, n), rs.uniform(top - 4, foot + 4, n)
    ang = -.3
    ca, sa = math.cos(ang), math.sin(ang)
    d1 = np.full((H, W), 1e9)
    d2 = np.full((H, W), 1e9)
    cell = np.zeros((H, W), int)
    for k in range(n):
        for off in (-W, 0, W):
            dx, dy = xs - (px[k] + off), ys - py[k]
            u, v = dx * ca + dy * sa, -dx * sa + dy * ca
            d = np.hypot(u / 2.3, v)
            closer = d < d1
            d2 = np.where(closer, d1, np.minimum(d2, d))
            cell = np.where(closer, k, cell)
            d1 = np.where(closer, d, d1)
    # Each facet faces its own way; mostly outwards, some tipped up (lit) or under (dark).
    nx, ny = rs.uniform(-.55, .4, n), rs.uniform(-.6, .4, n)
    light = np.array([-.55, -.6, .58])
    light /= np.linalg.norm(light)
    normal = np.stack([nx[cell], ny[cell], np.ones((H, W))], -1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    shade = normal @ light
    # Gentle grain inside each facet.
    grain = np.sin(xs * .9 + ys * .37 + cell * 1.7) * .03 + rs.uniform(-.05, .05, (H, W))
    shade = shade + grain
    crack = (d2 - d1) < .7
    below = np.roll(crack, 1, 0) | np.roll(crack, 2, 0)
    above = np.roll(crack, -1, 0)
    shade = np.where(below & ~crack, shade - .22, shade)
    shade = np.where(above & ~crack & ~below, shade + .14, shade)
    q = np.clip(((shade - .3) / .72 * 5).astype(int), 0, 4)
    greys = np.array([[30, 28, 26], [58, 55, 50], [82, 78, 71], [108, 102, 92], [138, 131, 117]])
    browns = np.array([[32, 27, 22], [64, 55, 45], [88, 77, 64], [114, 101, 84], [144, 128, 104]])
    warm = (rs.uniform(0, 1, n) < .35)[cell]
    rgb = np.where(warm[..., None], browns[q], greys[q])
    rgb = np.where(crack[..., None], np.array([18, 15, 13]), rgb)
    edge = top + 2.2 * np.sin(xs / W * math.tau * 3) + 1.4 * np.sin(xs / W * math.tau * 7 + 1)
    alpha = (ys >= edge) & (ys <= foot)
    img = np.zeros((H, W, 4), np.uint8)
    img[..., :3] = rgb
    img[..., 3] = np.where(alpha, 255, 0)
    c = Canvas(W, H)
    c.img.alpha_composite(Image.fromarray(img, 'RGBA').resize((W * K, H * K), Image.Resampling.NEAREST))
    r = random.Random(1501)
    # Plants: tufts in the joints, an ivy curtain, a cushion of moss.
    for _ in range(10):
        gx, gy = r.uniform(2, W - 2), r.uniform(28, foot - 8)
        for k in range(r.randint(3, 6)):
            x = gx + r.uniform(-3, 3)
            c.line([(x, gy), (x + r.uniform(-1.5, 1.5), gy - r.uniform(2, 5))], .7, r.choice(('#4e6e2e', '#6a8a3a', '#8a8a3a')))
    for k in range(17):
        c.blob(78 + math.sin(k * .7) * 3 + r.uniform(-1, 1), top + 3 + k * 2.6, 2.4, 1.7, 0, ('#16281a', '#284426', '#3e6230'), shift=.15)
    for k in range(9):
        c.blob(84 + r.uniform(-2, 2), top + 3 + k * 2.4, 2, 1.5, 0, ('#16281a', '#284426', '#3e6230'), shift=.15)
    c.blob(24, 52, 4, 2.2, 0, ('#2a3a1a', '#3e5a24', '#5e7e30'), shift=.2)
    # Grassy brow along the top, hanging over the edge.
    for gx in range(0, W, 2):
        e = top + 2.2 * math.sin(gx / W * math.tau * 3) + 1.4 * math.sin(gx / W * math.tau * 7 + 1)
        h = 4 + r.uniform(0, 3)
        c.line([(gx, e + 1.4), (gx + r.uniform(-1, 1), e + 1.4 - h)], 1.4, r.choice(('#3a5a22', '#4e6e2e', '#6a8a3a')))
        if r.random() < .3:
            c.line([(gx, e + 1), (gx + r.uniform(-1, 1), e + 3 + r.uniform(0, 3))], .9, r.choice(('#3a5a22', '#4e6e2e')))
    # Scree and grass at the foot.
    for k in range(30):
        sx = (k * 4.3 + r.uniform(0, 3)) % W
        stone(c, sx, foot + r.uniform(-1, 1), r.uniform(2, 3.4), r.uniform(1.4, 2.2), r, k)
    for gx in range(0, W, 3):
        c.line([(gx, H - 1), (gx + r.uniform(-1, 1), H - 1 - r.uniform(2, 5))], .7, r.choice(('#4e6e2e', '#6a8a3a', '#3a5a22')))
    finish(c, 'cliff-face')


# --- Across South Tyrol: Kalterer See and a high Alm.

def facet_rock(W, H, inside, seed, n=60, stretch=2.2, ang=-.3, warm_share=.35):
    """Gneiss or porphyry broken into facets, each lit by the way it faces (light from the upper
    left), dark joints, shadow under overhangs. inside: boolean (H, W) mask. Returns RGBA uint8."""
    rs = np.random.RandomState(seed)
    ys, xs = np.mgrid[0:H, 0:W].astype(float)
    px, py = rs.uniform(0, W, n), rs.uniform(0, H, n)
    ca, sa = math.cos(ang), math.sin(ang)
    d1 = np.full((H, W), 1e9)
    d2 = np.full((H, W), 1e9)
    cell = np.zeros((H, W), int)
    for k in range(n):
        dx, dy = xs - px[k], ys - py[k]
        u, v = dx * ca + dy * sa, -dx * sa + dy * ca
        d = np.hypot(u / stretch, v)
        closer = d < d1
        d2 = np.where(closer, d1, np.minimum(d2, d))
        cell = np.where(closer, k, cell)
        d1 = np.where(closer, d, d1)
    nx, ny = rs.uniform(-.55, .4, n), rs.uniform(-.6, .4, n)
    light = np.array([-.55, -.6, .58])
    light /= np.linalg.norm(light)
    normal = np.stack([nx[cell], ny[cell], np.ones((H, W))], -1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    shade = normal @ light + np.sin(xs * .9 + ys * .37 + cell * 1.7) * .03 + rs.uniform(-.05, .05, (H, W))
    crack = (d2 - d1) < .7
    below = np.roll(crack, 1, 0) | np.roll(crack, 2, 0)
    above = np.roll(crack, -1, 0)
    shade = np.where(below & ~crack, shade - .22, shade)
    shade = np.where(above & ~crack & ~below, shade + .14, shade)
    q = np.clip(((shade - .3) / .72 * 5).astype(int), 0, 4)
    greys = np.array([[30, 28, 26], [58, 55, 50], [82, 78, 71], [108, 102, 92], [138, 131, 117]])
    browns = np.array([[32, 27, 22], [64, 55, 45], [88, 77, 64], [114, 101, 84], [144, 128, 104]])
    warm = (rs.uniform(0, 1, n) < warm_share)[cell]
    rgb = np.where(warm[..., None], browns[q], greys[q])
    rgb = np.where(crack[..., None], np.array([18, 15, 13]), rgb)
    img = np.zeros((H, W, 4), np.uint8)
    img[..., :3] = rgb
    img[..., 3] = np.where(inside, 255, 0)
    return img


def paste(c, img):
    W, H = img.shape[1], img.shape[0]
    c.img.alpha_composite(Image.fromarray(img, 'RGBA').resize((W * K, H * K), Image.Resampling.NEAREST))


RIPPLE = ('#1e3a40', '#4a8088', '#8ac4c4')


def boathouse():
    """Bootshaus at the Kalterer See: a plank hut on piles standing in the water, the gable with
    a wide boat door, a rowing boat's bow in the dark inside, a shingle roof."""
    c = Canvas(124, 104)
    r = random.Random(1600)
    dx, dy = 34, -17
    x0, x1, water, floor, eave, apex = 10, 78, 100, 82, 46, 18
    xm = (x0 + x1) / 2
    wood = ('#3a2a1c', '#6a5038', '#9a7a56')
    grey = GREY_LARCH
    # Piles into the water, under the floor of the side and the front.
    for x in (x0 + 2, xm, x1 - 2):
        pole(c, x, water, x, floor, 3, BARK, r, grain=1)
    for k in (1, 2):
        x = x1 + dx * k / 2.2
        pole(c, x, water + dy * k / 2.2, x, floor + dy * k / 2.2, 2.6, BARK, r, grain=1)
    for x in (x0 + 2, xm, x1 - 2):
        c.blob(x, water, 5, 1.3, 0, RIPPLE, shift=.1)
    # Side wall receding, then the front.
    planks(c, [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, floor + dy), (x1, floor)], 7, tuple(mix(t, '#14100c', .3) for t in grey), r)
    planks(c, [(x0, eave), (x1, eave), (x1, floor), (x0, floor)], 12, grey, r)
    gable_planks(c, xm, apex, x0, x1, eave, 10, wood, r)
    rect(c, x0 - 1, floor - 1, x1 + dx + 1, floor + 2.4, '#3a2a1e')
    # The boat door, open: dark inside, the bow of a boat, its reflection on the water below.
    c.poly([(xm - 18, floor), (xm - 18, 56), (xm + 18, 56), (xm + 18, floor)], hexc('#0e0c0a'))
    c.poly([(xm - 11, 70), (xm + 11, 70), (xm + 2, floor - 1), (xm - 2, floor - 1)], hexc('#2e5a3a'))
    c.poly([(xm - 11, 70), (xm, 71.4), (xm + 2, floor - 1), (xm - 2, floor - 1)], hexc('#3e7a4c'))
    c.line([(xm - 11, 70), (xm, 71.4), (xm + 11, 70)], 1.2, '#d8d0b8')
    c.line([(xm, 71.4), (xm, floor - 1)], .6, '#1e3e28')
    rect(c, xm - 19, 54, xm + 19, 56.6, '#4a3420')
    for side in (-1, 1):
        planks(c, [(xm + side * 18 - (5 if side > 0 else 0), 56), (xm + side * 18 + (0 if side > 0 else 5), 56),
                   (xm + side * 18 + (0 if side > 0 else 5), floor), (xm + side * 18 - (5 if side > 0 else 0), floor)], 1, wood, r)
    # A small window up in the gable, a lifebuoy on the side wall.
    rect(c, xm - 4, 32, xm + 4, 40, '#14100c')
    c.line([(xm, 32), (xm, 40)], .6, '#6a5038')
    c.disc(x1 + 14, 62, 4.2, '#c8301e')
    c.disc(x1 + 14, 62, 2, '#14100c')
    for a in (.6, 2.2, 3.8, 5.4):
        c.line([(x1 + 14 + math.cos(a) * 2.2, 62 + math.sin(a) * 2.2), (x1 + 14 + math.cos(a) * 4, 62 + math.sin(a) * 4)], .9, '#f0ece0')
    # Roof: dark shingles, bargeboards along the gable.
    ov = 6
    ridge0, ridge1 = (xm, apex - 5), (xm + dx, apex - 5 + dy)
    eave0 = (x1 + ov, eave + ov * .7)
    shingles(c, [ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0], 7, 9, ('#2e2620', '#5a4a3e', '#867060'), r, moss=.2)
    c.poly([(x0 - ov, eave + ov * .7), ridge0, (ridge0[0], ridge0[1] + 4), (x0 - ov + 3, eave + ov * .7 + 1)], hexc('#2e2218'))
    for a, b in (((x0 - ov, eave + ov * .7), ridge0), (ridge0, eave0)):
        c.line([a, b], 3, '#3a2818')
        c.line([(a[0], a[1] - 1), (b[0], b[1] - 1)], 1.2, '#9a7a56')
    finish(c, 'boathouse')


def sleeping_swan():
    """A mute swan asleep on the water: wings folded, neck laid back, the bill tucked in the feathers."""
    sp = Sprite(38, 24, seed=1610)
    white = ('#7f8a98', '#a9b2bc', '#d2d6d8', '#eeeeea', '#fdfcf8')
    for x0, x1, y, col in ((3, 35, 20, '#2e5a68'), (1, 36, 21, '#3f7482'), (5, 33, 22, '#2e5a68')):
        sp.paint(sp.mask().line([(x0, y + .5), (x1, y + .5)], 1), col)
    for x0, x1, y in ((2, 7, 20), (28, 35, 22), (10, 16, 22)):
        for x in range(x0, x1):
            sp.pixel(x, y, '#a8ccd0')
    # Body with the tail lifted at the left, breast round at the right
    sp.shade(sp.mask().poly([(2, 10), (7, 11), (13, 8), (22, 8), (30, 9), (34.5, 13), (34, 18), (30, 21), (12, 21), (6, 17)]), white, radius=4, bias=.05)
    # Folded wing: three rows of feather tips
    sp.shade(sp.mask().poly([(4, 9), (10, 8), (17, 5.5), (25, 8), (28, 13), (23, 17), (14, 17), (8, 13)]), white, radius=3, bias=.1)
    for pts in (((8, 12), (13, 15), (20, 16)), ((9, 10), (15, 12.6), (22, 13)), ((13, 9), (18, 10.4), (23, 10.6))):
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            for k in range(7):
                if k % 3 != 2:
                    sp.pixel(ax + (bx - ax) * k / 6, ay + (by - ay) * k / 6, '#a9b2bc')
    # Neck up from the breast and back over the wing
    neck = curve((31.5, 15), (35, 3), (26, 3.6)) + curve((26, 3.6), (21, 4), (19, 8))
    sp.shade(sp.mask().taper(neck, 4.6, 3.6), white, radius=1.8, bias=.08)
    sp.shade(sp.mask().ellipse(19.4, 8.4, 3.2, 2.5), white, radius=1.8, bias=.1)
    for x, y, col in ((16, 9, '#1a1614'), (17, 8, '#1a1614'), (16, 10, '#d8701e'), (15, 10, '#e88a34'), (15, 11, '#d8701e'), (14, 11, '#b85a18'),
                      (19, 8, '#3a3a40'), (20, 8, '#3a3a40')):
        sp.pixel(x, y, col)
    sp.export(OUT / 'sleeping-swan.png')


def alm_hut():
    """Almhütte: a log cabin on a dry-stone base, a low roof of split shingles held down with
    stones, a small window, a bench and the summer's firewood under the eave."""
    c = Canvas(146, 118)
    r = random.Random(1630)
    c.blob(70, 112, 68, 6, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    dx, dy = 46, -23
    x0, x1, ground, base, eave, apex = 12, 92, 112, 98, 56, 30
    xm = (x0 + x1) / 2
    stones = (('#3e3a34', '#6e6a60', '#9a968a'), ('#463e34', '#76685a', '#a2927e'))

    wood = ('#3a2414', '#6a4628', '#9a6e44')
    masonry(c, [(x1, base), (x1 + dx, base + dy), (x1 + dx, ground + dy), (x1, ground)], 2, 6, r, stones, shaded=True)
    logs(c, [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, base + dy), (x1, base)], 7, tuple(mix(t, '#14100c', .28) for t in wood), r)
    masonry(c, [(x0, base), (x1, base), (x1, ground), (x0, ground)], 2, 9, r, stones)
    logs(c, [(x0, eave), (x1, eave), (x1, base), (x0, base)], 7, wood, r)
    for i in range(7):
        y = eave + (base - eave) * (i + .5) / 7
        log_head(c, x0 - 2, y, 3.2, r)
        log_head(c, x1 + 1, y, 3.2, r)
    gable_planks(c, xm, apex, x0, x1, eave, 10, wood, r)
    # Door, a small window with a cross, a bench by the door.
    planks(c, [(xm - 20, 64), (xm - 6, 64), (xm - 6, base), (xm - 20, base)], 3, ('#2e1c10', '#5a3c22', '#86603c'), r)
    rect(c, xm + 6, 68, xm + 20, 80, '#4a2e18')
    rect(c, xm + 7.4, 69.4, xm + 18.6, 78.6, '#1a1e26')
    c.line([(xm + 13, 69.4), (xm + 13, 78.6)], .8, '#6a4628')
    c.line([(xm + 7.4, 74), (xm + 18.6, 74)], .8, '#6a4628')
    c.line([(xm + 4, 92), (xm + 26, 92)], 2, '#7a5a3a')
    for x in (xm + 6, xm + 24):
        c.line([(x, 92), (x, 98)], 1.4, '#4a3220')
    # Firewood stacked along the side wall.
    for j in range(4):
        for i in range(7):
            u = (i + .5 + (j % 2) * .3) / 7.6
            p = (x1 + 6 + u * (dx - 10), base - 3 - j * 4.4 + u * (dy + 6))
            log_head(c, p[0], p[1], 2.2, r)
    # Roof: low pitch, split larch shingles, rows of stones to hold them down in the wind.
    ov = 8
    ridge0, ridge1 = (xm, apex - 4), (xm + dx, apex - 4 + dy)
    eave0 = (x1 + ov, eave + ov * .5)
    roof = [ridge0, ridge1, (eave0[0] + dx, eave0[1] + dy), eave0]
    shingles(c, roof, 6, 12, ('#3a3028', '#6a5848', '#968270'), r, moss=.25)
    for v in (.3, .7):
        for k in range(8):
            p = qpt(roof, (k + .5 + r.uniform(-.2, .2)) / 8, v)
            stone(c, p[0], p[1], r.uniform(2.6, 3.6), r.uniform(1.8, 2.4), r, k)
    c.poly([(x0 - ov, eave + ov * .5), ridge0, (ridge0[0], ridge0[1] + 4), (x0 - ov + 4, eave + ov * .5 + 1)], hexc('#3a2a1c'))
    for a, b in (((x0 - ov, eave + ov * .5), ridge0), (ridge0, eave0)):
        c.line([a, b], 3, '#3e2814')
        c.line([(a[0], a[1] - 1), (b[0], b[1] - 1)], 1.2, '#9a7a56')
    # A crooked stovepipe and alpine grass.
    rect(c, xm + dx * .55 - 2, apex - 4 + dy * .55 - 10, xm + dx * .55 + 2, apex - 4 + dy * .55 + 2, '#3a3a3e')
    for _ in range(40):
        x = x0 - 6 + r.random() * (x1 + dx - x0 + 8)
        y = ground - max(0, x - x1) * .5
        c.line([(x, y + 1), (x + r.uniform(-1.5, 1.5), y - r.uniform(2, 6))], .8, r.choice(('#4e6e2e', '#6a8a3a', '#8a8a3a', '#a08a3a')))
    finish(c, 'alm-hut')


def stone_pine():
    """Zirbe: the stone pine at the tree line, a dense rounded crown of blue-green needle tufts on a
    short reddish trunk, its top broken into two by an old storm."""
    c = Canvas(66, 114)
    r = random.Random(1640)
    c.blob(33, 109, 22, 4, 0, CANOPY_SHADOW, shift=.03)
    pole(c, 33, 110, 32, 60, 6, ('#2e1a12', '#5a3424', '#86563c'), r, grain=3)
    pole(c, 32, 70, 22, 52, 3, ('#2e1a12', '#5a3424', '#86563c'), r, grain=1)
    pole(c, 33, 64, 44, 46, 3, ('#2e1a12', '#5a3424', '#86563c'), r, grain=1)
    needles = ('#0c1c18', '#142a24', '#1e3c32', '#2c5244', '#3e6a58', '#5a8a74')
    lobes = [(33, 80, 28, 17), (21, 66, 15, 12), (47, 62, 16, 13), (34, 56, 24, 15), (26, 40, 16, 12), (44, 36, 13, 11),
             (33, 26, 12, 10), (40, 18, 7, 7), (16, 80, 9, 8), (52, 78, 9, 8)]
    for cx, cy, rx, ry in lobes:
        c.blob(cx, cy, rx * .9, ry * .86, 0, needles[:3], shift=.1)
    for cx, cy, rx, ry in lobes:
        dabs(c, cx, cy, rx * .92, ry * .9, int(rx * ry * 1.2), needles, r, length=2, width=.55)
    for _ in range(8):
        c.blob(r.uniform(12, 54), r.uniform(30, 90), 2.2, 1.3, 0, ('#081210', '#0e1a16', '#142420'), shift=0)
    for _ in range(6):
        x, y = r.uniform(16, 50), r.uniform(26, 70)
        c.blob(x, y, 2, 1.6, 0, ('#3a2a40', '#5a4a66', '#7a6a8a'), shift=.2)
    finish(c, 'stone-pine')


# --- South Tyrol today: modern building and the things along a lane now.

GRASS = ('#4e6e2e', '#6a8a3a', '#3a5a22', '#8a8a3a')
STEEL = ('#1c2024', '#33393f', '#5a636b')
GROUND_SHADOW = ('#1c1d17', '#26281e', '#303226')


def grass_fringe(c, x0, x1, y, n, r, rise=0.):
    for _ in range(n):
        x = x0 + r.random() * (x1 - x0)
        yy = y - max(0, x - x1 + 40) * rise if rise else y
        c.line([(x, yy + 1), (x + r.uniform(-1.5, 1.5), yy - r.uniform(2, 5))], .8, r.choice(GRASS))


def ring(c, cx, cy, rad, width, col, n=40):
    pts = [(cx + math.cos(t / n * math.tau) * rad, cy + math.sin(t / n * math.tau) * rad * .96) for t in range(n + 1)]
    c.line(pts, width, col)


def modern_house():
    """A KlimaHaus as they are built in the villages now: a timber cube with a flat roof, silvered
    larch cladding above a plastered ground floor, a big lit glass front and solar panels on top."""
    c = Canvas(154, 124)
    r = random.Random(3010)
    c.blob(76, 118, 72, 5, 0, GROUND_SHADOW, shift=.02)
    dx, dy = 44, -22
    x0, x1, ground, mid, top = 12, 100, 118, 84, 46
    larch = ('#5a4a3a', '#8a7a64', '#b4a68c')
    side = tuple(mix(t, '#14100c', .3) for t in larch)
    # Side wall: plaster below, larch boards above, one tall window.
    c.poly([(x1, mid), (x1 + dx, mid + dy), (x1 + dx, ground + dy), (x1, ground)], hexc('#9c9a92'))
    planks(c, [(x1, top), (x1 + dx, top + dy), (x1 + dx, mid + dy), (x1, mid)], 9, side, r, grain=2)
    sw = [qpt([(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)], u, v) for u, v in ((.55, .18), (.72, .18), (.72, .62), (.55, .62))]
    c.poly(sw, hexc('#2a2e30'))
    c.poly([sw[0], sw[1], qpt([sw[0], sw[1], sw[2], sw[3]], 1, .4), qpt([sw[0], sw[1], sw[2], sw[3]], 0, .4)], hexc('#d8a85a'))
    # Front: plastered ground floor with a wide sliding glass door, larch above with a ribbon window.
    rect(c, x0, mid, x1, ground, '#d8d4c8')
    rect(c, x0, mid, x1, mid + 2, '#b8b4a8')
    planks(c, [(x0, top), (x1, top), (x1, mid), (x0, mid)], 16, larch, r, grain=2)
    rect(c, x0 + 18, mid + 6, x0 + 70, ground - 1, STEEL[1])
    rect(c, x0 + 19.4, mid + 7.4, x0 + 68.6, ground - 1, '#ffc46a')
    rect(c, x0 + 19.4, mid + 7.4, x0 + 68.6, mid + 12, '#ffe2a0')
    for x in (x0 + 36, x0 + 52):
        c.line([(x, mid + 7), (x, ground - 1)], 1, STEEL[1])
    c.line([(x0 + 28, mid + 18), (x0 + 28, ground - 1)], 3, '#b07a3a')
    c.blob(x0 + 60, ground - 6, 4, 5, 0, ('#2a4a1a', '#4a7a2a', '#7aa84a'), shift=.2)
    rect(c, x0 + 6, top + 10, x1 - 8, top + 24, STEEL[1])
    rect(c, x0 + 7.4, top + 11.4, x1 - 9.4, top + 22.6, '#30383e')
    rect(c, x0 + 7.4, top + 11.4, x0 + 40, top + 22.6, '#e8b464')
    for x in (x0 + 30, x0 + 56):
        c.line([(x, top + 11), (x, top + 23)], 1, STEEL[1])
    c.line([(x0 + 9, top + 13), (x0 + 16, top + 13)], .6, '#fff0c8')
    # Wooden terrace in front of the glass.
    c.poly([(x0 + 12, ground), (x0 + 76, ground), (x0 + 74, ground + 3), (x0 + 10, ground + 3)], hexc('#7a5a3a'))
    # Flat roof: a thin slab edge, gravel, and two rows of tilted solar panels.
    roof = [(x0 - 2, top), (x1 + 2, top), (x1 + dx + 2, top + dy), (x0 + dx - 2, top + dy)]
    c.poly([(x0 - 2, top - 3), (x1 + 2, top - 3), (x1 + 2, top + 1), (x0 - 2, top + 1)], hexc('#e4e0d4'))
    c.poly([(x1 + 2, top - 3), (x1 + dx + 2, top + dy - 3), (x1 + dx + 2, top + dy + 1), (x1 + 2, top + 1)], hexc('#b4b0a4'))
    c.poly([(x0 - 2, top - 3), (x1 + 2, top - 3), (x1 + dx + 2, top + dy - 3), (x0 + dx - 2, top + dy - 3)], hexc('#8a867a'))
    for j, v in enumerate((.28, .7)):
        a = qpt([(x0, top - 3), (x1, top - 3), (x1 + dx, top + dy - 3), (x0 + dx, top + dy - 3)], .06, v)
        b = qpt([(x0, top - 3), (x1, top - 3), (x1 + dx, top + dy - 3), (x0 + dx, top + dy - 3)], .94, v)
        panel = [(a[0], a[1] - 7), (b[0], b[1] - 7), (b[0], b[1]), (a[0], a[1])]
        c.poly([(p[0] + 1, p[1] + 1) for p in panel], hexc('#3a3a36'))
        c.poly(panel, hexc('#1e2c4a'))
        for k in range(1, 9):
            p0, p1 = qpt(panel, k / 9, 0), qpt(panel, k / 9, 1)
            c.line([p0, p1], .45, '#5a7aa8')
        c.line([qpt(panel, 0, .5), qpt(panel, 1, .5)], .45, '#5a7aa8')
        c.line([panel[0], panel[1]], .6, '#8aa8d0')
    grass_fringe(c, x0 - 6, x1 + dx, ground, 50, r)
    finish(c, 'modern-house')


def bus_stop():
    """A village bus stop as they stand along the roads in South Tyrol: a larch shelter on a
    concrete plinth with a shingle roof, a bench, geraniums in a trough, and the bilingual stop
    sign, a blue plate FERMATA | HALTESTELLE over the white plate with the place name, the
    timetable case on the pole. No logo."""
    c = Canvas(96, 84)
    r = random.Random(3021)
    c.blob(50, 80, 44, 3.4, 0, GROUND_SHADOW, shift=.02)
    # Kerb and paving.
    c.poly([(8, 78), (90, 78), (94, 82), (4, 82)], hexc('#8a8880'))
    c.line([(4, 82), (94, 82)], 1, '#5a5850')
    x0, x1, eave, ground, dx, dy = 26, 78, 42, 78, 14, -7
    larch = ('#5a3c22', '#8a6038', '#b88a54')
    shade = tuple(mix(t, '#14100c', .3) for t in larch)
    concrete = ('#6e6c66', '#9a978e', '#c2bfb4')
    # Back wall: concrete plinth, larch boards above, seen inside the shelter.
    back = [(x0 + dx, eave + dy), (x1 + dx, eave + dy), (x1 + dx, ground + dy), (x0 + dx, ground + dy)]
    planks(c, back, 12, shade, r, grain=2)
    c.poly([(x0 + dx, ground + dy - 9), (x1 + dx, ground + dy - 9), (x1 + dx, ground + dy), (x0 + dx, ground + dy)], hexc(concrete[0]))
    # Timetable and a village notice pinned to the back wall.
    rect(c, x0 + dx + 30, eave + dy + 7, x0 + dx + 40, eave + dy + 19, '#f0ecdc')
    for y in range(int(eave + dy) + 9, int(eave + dy) + 18, 2):
        c.line([(x0 + dx + 31, y), (x0 + dx + 38 - r.random() * 2, y)], .45, '#5a5a54')
    rect(c, x0 + dx + 8, eave + dy + 8, x0 + dx + 16, eave + dy + 16, '#e8d8a8')
    c.line([(x0 + dx + 9, eave + dy + 10), (x0 + dx + 15, eave + dy + 10)], .6, '#9a2a22')
    # Left side: a clear panel; right side: larch boards on concrete.
    c.poly([(x0, eave + 2), (x0 + dx, eave + dy + 2), (x0 + dx, ground + dy - 9), (x0, ground - 9)], hexc('#a8c4c8'))
    c.line([(x0 + 3, eave + 8), (x0 + 9, eave + 4)], .7, '#dceef0')
    planks(c, [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, ground + dy - 9), (x1, ground - 9)], 4, shade, r, vertical=False, grain=1)
    c.poly([(x1, ground - 9), (x1 + dx, ground + dy - 9), (x1 + dx, ground + dy), (x1, ground)], hexc(concrete[0]))
    c.poly([(x0, ground - 9), (x0 + dx, ground + dy - 9), (x0 + dx, ground + dy), (x0, ground)], hexc(concrete[1]))
    # Bench of larch boards.
    c.poly([(x0 + 6, 62), (x1 - 4, 62), (x1 - 4 + dx * .55, 62 + dy * .55), (x0 + 6 + dx * .55, 62 + dy * .55)], hexc(larch[2]))
    rect(c, x0 + 6, 62, x1 - 4, 64.4, larch[0])
    for x in (x0 + 10, x1 - 8):
        rect(c, x - 1, 64, x + 1, 72, concrete[0])
    # Front posts on concrete feet, a beam under the eave.
    for x in (x0, x1):
        rect(c, x - 2, eave, x + 2, ground - 3, larch[1])
        rect(c, x - 2, eave, x - .8, ground - 3, larch[2])
        rect(c, x - 2.6, ground - 4, x + 2.6, ground, concrete[1])
        c.line([(x - 1.6, eave + 6), (x + (6 if x == x0 else -6), eave + 1)], 1.4, larch[0])
    rect(c, x0 - 4, eave - 3, x1 + 4, eave + 1, larch[0])
    rect(c, x0 - 4, eave - 3, x1 + 4, eave - 2, larch[2])
    # Gable roof, ridge along the shelter: front slope of shingles, the gable end on the right.
    ridge_l, ridge_r = (x0 - 4 + dx * .5, eave - 15 + dy * .5), (x1 + 4 + dx * .5, eave - 15 + dy * .5)
    roof = [ridge_l, ridge_r, (x1 + 8, eave - 1), (x0 - 8, eave - 1)]
    shingles(c, roof, 4, 12, ('#3a2c20', '#6a5040', '#987a5e'), r, moss=.07)
    gable = [(x1 + 8, eave - 1), ridge_r, (x1 + 8 + dx, eave - 1 + dy)]
    c.poly(gable, hexc(shade[1]))
    for k in range(1, 5):
        a = qpt([gable[0], gable[1], gable[1], gable[2]], 0, 0)
        u = k / 5
        p0 = (gable[0][0] + (gable[2][0] - gable[0][0]) * u, gable[0][1] + (gable[2][1] - gable[0][1]) * u)
        c.line([p0, (p0[0], ridge_r[1] + abs(u - .5) * 14)], .45, shade[0])
    c.line([(x0 - 8, eave - 1), ridge_l, ridge_r, (x1 + 8, eave - 1)], 1.2, '#3e2814')
    c.line([ridge_l, ridge_r], 1.6, '#2a1c10')
    # Geraniums in a larch trough by the left post.
    rect(c, x0 - 16, ground - 7, x0 - 3, ground - 1, larch[0])
    rect(c, x0 - 16, ground - 7, x0 - 3, ground - 6, larch[2])
    for k in range(7):
        gx = x0 - 15 + k * 2
        c.blob(gx, ground - 9 - (k % 2), 2, 1.6, 0, ('#2a4a1a', '#4a7a2a', '#7aa84a'), shift=.2)
    for k in range(5):
        c.blob(x0 - 14 + k * 2.6, ground - 11 - (k % 2) * 1.4, 1.3, 1.2, 0, ('#8a1418', '#d42a2a', '#ff7a6a'), shift=.25)
    # The stop pole: blue FERMATA | HALTESTELLE plate over the white place-name plate.
    px = 9
    c.line([(px, ground), (px, 10)], 1.6, '#8a9096')
    rect(c, px - 8, 4, px + 8, 13, '#f4f4f0')
    rect(c, px - 7.2, 4.8, px + 7.2, 12.2, '#1e4a9a')
    c.line([(px, 5.6), (px, 11.4)], .5, '#f4f4f0')
    for side in (-1, 1):
        a = px + side * 1.4
        b = px + side * 6.2
        c.line([(min(a, b), 7.4), (max(a, b), 7.4)], .8, '#f4f4f0')
        c.line([(min(a, b) + (1 if side < 0 else 0), 9.8), (max(a, b) - (0 if side < 0 else 1.4), 9.8)], .6, '#b8c8e8')
    rect(c, px - 8, 14, px + 8, 21, '#f4f4f0')
    rect(c, px - 8, 14, px + 8, 14.6, '#1e4a9a')
    c.line([(px - 6, 16.6), (px + 4, 16.6)], .6, '#2a2a2a')
    c.line([(px - 6, 18.8), (px + 2, 18.8)], .5, '#5a5a5a')
    # Timetable case lower on the pole.
    rect(c, px - 5, 30, px + 5, 44, '#2a3036')
    rect(c, px - 4, 31, px + 4, 43, '#f4f0dc')
    for y in range(33, 42, 2):
        c.line([(px - 3.4, y), (px + 2.6 - r.random() * 2, y)], .45, '#5a5a54')
    rect(c, px - 4, 31, px + 4, 32.2, '#1e4a9a')
    grass_fringe(c, 2, 94, 79, 26, r)
    finish(c, 'bus-stop')


def e_mtb(c, cx, ground, s, frame, accent):
    """An E-MTB on its stand, facing right. s scales it (1: 66 px long); frame runs dark to light."""
    dark, base, light = frame

    def p(x, y):
        return cx + (x - 37) * s, ground + (y - 47) * s

    def ln(pts, w, col):
        c.line([p(x, y) for x, y in pts], max(.4, w * s), col)

    def dot(x, y, rad, col):
        c.disc(*p(x, y), rad * s, col)

    def tube(a, b, w, tones=None):
        d, m, l = tones or frame
        ln([a, b], w + .9, d)
        ln([a, b], w, m)
        ln([(a[0] - .3, a[1] - w * .26), (b[0] - .3, b[1] - w * .26)], w * .36, l)

    rear, front, bb = (15.5, 35.6), (58.5, 35.6), (33, 37)
    for wx, wy in (rear, front):
        x, y = p(wx, wy)
        for k in range(26):  # knobs on the tread
            a = k / 26 * math.tau
            dot(wx + math.cos(a) * 11, wy + math.sin(a) * 11, .62, '#26262a')
        ring(c, x, y, 9.9 * s, 2.3 * s, '#1c1c20')
        ring(c, x - .2, y - .3, 9.9 * s, .7 * s, '#4c4c54')
        ring(c, x, y, 8.3 * s, .8 * s, '#a4aaae')
        for k in range(7):
            a = k / 7 * math.pi + .2
            u, v = math.cos(a) * 8, math.sin(a) * 8
            ln([(wx - u, wy - v), (wx + u, wy + v)], .45, '#8c9296')
        ring(c, x, y, 3 * s, .8 * s, '#c4cacc', 20)  # brake disc
        dot(wx, wy, 1.5, '#33373b')
    # Cassette and chain.
    dot(*rear, 2.4, '#5c6266')
    dot(*rear, 1.1, '#24272a')
    ln([(15.5, 33.4), (33, 33.6)], .6, '#3a3e42')
    ln([(16.4, 39.4), (33, 40.2)], .6, '#3a3e42')
    # Fork: bright stanchions running into dark lowers.
    ln([(50.4, 22), (54.2, 28.6)], 1.9, '#d0a04a')
    ln([(53.6, 27.4), front], 2.9, '#17191b')
    ln([(53.3, 27.6), (57.6, 34.6)], .8, '#5a6268')
    # Swing arm and shock, then the main frame.
    tube(rear, (30.6, 36), 1.7)
    tube(rear, (30, 25.4), 1.4)
    tube((28.6, 21.6), (32.4, 35), 2.2)
    ln([(31, 27.6), (38.6, 24.2)], 1.9, '#17191b')
    ln([(32.6, 26.9), (36.4, 25.2)], 1, accent)
    tube((28.8, 23), (48.6, 18.4), 2.1)
    tube((34, 35.4), (49.6, 21.4), 5.2)
    ln([(37.4, 33.8), (47.2, 25)], 2.9, '#1b1f22')  # battery cover
    ln([(40, 31.2), (43.4, 28.2)], .9, '#6cf0b0')  # charge lights
    tube((48.2, 16.6), (50.2, 22), 2.6)
    # Motor, chainring, cranks and flat pedals.
    ln([bb, (29.4, 32.4)], 1.3, '#4c5256')
    ln([(27.2, 32), (31, 32)], 1.2, '#17191b')
    dot(bb[0], bb[1], 4.3, '#17191b')
    dot(bb[0] - .3, bb[1] - .4, 3.5, '#343a3f')
    dot(bb[0], bb[1], 1.9, '#9aa2a6')
    ln([bb, (36.4, 42)], 1.4, '#c0c6c8')
    ln([(34.4, 42.4), (39, 42.4)], 1.5, '#17191b')
    # Stand.
    ln([(29.6, 38.4), (25.6, 46.6)], 1, '#50565a')
    # Dropper post and saddle.
    ln([(28.4, 21), (27, 14.8)], 1.5, '#23272a')
    c.poly([p(*q) for q in ((20.6, 12.4), (24, 12.8), (33.4, 13), (33.2, 14.4), (27, 15.8), (21.4, 15.2))], hexc('#17191b'))
    ln([(21.6, 12.9), (32.6, 13.4)], .7, '#5c6468')
    # Stem, bar with grips, display and lamp.
    ln([(48, 16.6), (47.2, 12.8), (50, 12)], 1.7, '#23272a')
    ln([(43.6, 10.6), (50, 12), (53, 11.2)], 1.4, '#23272a')
    ln([(42.8, 10.4), (46, 11)], 2.1, accent)
    ln([(47.6, 10.6), (49.8, 9.4)], 1.5, '#2c3a40')
    ln([(51, 12.6), (53.6, 15)], .6, '#17191b')
    dot(52.6, 13.4, 1.5, '#23272a')
    dot(53.1, 13.4, .9, '#fff2bc')


def ebike_charger():
    """An e-bike charging point by the cycle path: a slim steel column with a green light ring,
    an e-bike leaning on its stand with the cable plugged in."""
    c = Canvas(70, 52)
    r = random.Random(3030)
    c.blob(36, 48, 32, 3, 0, GROUND_SHADOW, shift=.02)
    # Column.
    rect(c, 54, 8, 64, 48, '#c4c8c8')
    rect(c, 54, 8, 56, 48, '#e8ecea')
    rect(c, 62, 8, 64, 48, '#8a9090')
    c.poly([(53, 8), (65, 8), (64, 5), (54, 5)], hexc('#5a6262'))
    rect(c, 56.4, 14, 61.6, 20, '#20303a')
    rect(c, 57, 14.6, 61, 17, '#4ad0a0')
    ring(c, 59, 27, 2.4, .9, '#3ae07a', 18)
    c.disc(59, 27, 1, '#bafad0')
    rect(c, 56, 32, 62, 34, '#5a6262')
    e_mtb(c, 28, 48, .82, ('#1e4468', '#3c7cb4', '#90c4e8'), '#e8842c')
    # The charging cable from the column to the battery.
    c.line([(57, 33), (54, 40), (47, 44), (39, 43), (32, 37)], .9, '#101012')
    grass_fringe(c, 2, 68, 48, 26, r)
    finish(c, 'ebike-charger')


def recycling_bins():
    """A Wertstoffinsel: the bell containers for glass and the bins for paper, plastic and cans
    in a row on a concrete slab, one bag left beside them."""
    c = Canvas(108, 58)
    r = random.Random(3040)
    c.blob(54, 54, 50, 3.4, 0, GROUND_SHADOW, shift=.02)
    c.poly([(4, 54), (100, 54), (106, 50), (10, 50)], hexc('#9a968a'))
    c.poly([(4, 54), (100, 54), (100, 56), (4, 56)], hexc('#6a665c'))
    cols = (('#1a4a2a', '#2e7a44', '#5aa86a'), ('#1a4a2a', '#2e7a44', '#5aa86a'),
            ('#1a3a6a', '#2e5aa0', '#6a90d0'), ('#7a6a12', '#d0b42a', '#f0dc6a'))
    for i, (dark, base, light) in enumerate(cols):
        x0 = 8 + i * 23
        x1 = x0 + 20
        if i < 2:
            # Bell container: round shoulders, the round slots on top, a lifting hook.
            body = [(x0, 52), (x0, 26), (x0 + 3, 18), (x1 - 3, 18), (x1, 26), (x1, 52)]
            c.poly(body, hexc(base))
            c.poly([(x0, 52), (x0, 26), (x0 + 3, 18), (x0 + 6, 18), (x0 + 4, 26), (x0 + 4, 52)], hexc(light))
            c.poly([(x1 - 4, 52), (x1 - 4, 26), (x1 - 3, 18), (x1 - 3, 18), (x1, 26), (x1, 52)], hexc(dark))
            c.disc(x0 + 10, 28, 3, '#101410')
            c.disc(x0 + 10, 27.4, 2.2, '#202820')
            c.line([(x0 + 10, 18), (x0 + 10, 12)], 1.4, '#3a3e42')
            ring(c, x0 + 10, 11, 2.2, 1, '#3a3e42', 16)
            rect(c, x0 + 5, 38, x1 - 5, 44, '#e8e4d8')
            c.disc(x0 + 10, 41, 1.6, base)
        else:
            body = [(x0, 52), (x0, 24), (x1, 24), (x1, 52)]
            c.poly(body, hexc(base))
            rect(c, x0, 24, x0 + 4, 52, light)
            rect(c, x1 - 4, 24, x1, 52, dark)
            c.poly([(x0 - 1, 24), (x1 + 1, 24), (x1 + 3, 19), (x0 + 1, 19)], hexc(dark))
            c.poly([(x0 - 1, 22), (x1 + 1, 22), (x1 + 1, 24), (x0 - 1, 24)], hexc(mix(dark, '#000000', .3)))
            rect(c, x0 + 5, 30, x1 - 5, 32.4, '#101410')
            rect(c, x0 + 5, 38, x1 - 5, 44, '#e8e4d8')
            rect(c, x0 + 8, 40, x1 - 8, 42, base)
        for wy in (52, ):
            c.disc(x0 + 3, wy, 1.4, '#18181a')
            c.disc(x1 - 3, wy, 1.4, '#18181a')
    # A full bag someone left by the bins.
    c.blob(99, 48, 5, 5.4, 0, ('#4a4a44', '#8a8a80', '#c4c4b8'), shift=.2)
    c.line([(98, 43), (99, 41), (101, 43)], .8, '#6a6a60')
    grass_fringe(c, 2, 106, 55, 22, r)
    finish(c, 'recycling-bins')


def hail_net_row():
    """One bay of a modern apple row: slim spindle trees on a wire trellis between concrete
    posts, the black hail net rolled up and clipped along the top wire after the harvest,
    the drip line along the foot. Tiles seamlessly."""
    c = Canvas(64, 80)
    r = random.Random(3050)
    ground = 76
    c.poly([(0, ground - 3), (64, ground - 3), (64, ground + 1), (0, ground + 1)], hexc('#3a3020'))
    for _ in range(30):
        x = r.uniform(0, 64)
        c.line([(x, ground), (x + r.uniform(-1, 1), ground - r.uniform(2, 5))], .8, r.choice(GRASS))
    # Trellis wires behind the trees.
    for y in (30, 48, 64):
        c.line([(0, y), (64, y)], .45, '#8a9096')
    leaf = (('#3a4a1a', '#6a7a2a', '#a4a446'), ('#4a521e', '#7e862e', '#bcb04a'), ('#3a5220', '#5a7a2c', '#8aa448'))
    for i, tx in enumerate((8, 24, 40, 56)):
        c.line([(tx, ground), (tx, 16)], 1.8, '#4a3826')
        c.line([(tx + .6, ground), (tx + .6, 40)], .5, '#7a6248')
        # Narrow spindle: short side branches, leaves gone yellow, a few apples left over.
        for j in range(9):
            y = 18 + j * 5.6
            w = 3.6 + (j / 9) * 4.4
            for side in (-1, 1):
                c.line([(tx, y + 2), (tx + side * w, y)], .7, '#5a4430')
                c.blob(tx + side * (w * .7), y, w * .62, 3.2, side * .3, leaf[(i + j) % 3], shift=.22)
            if r.random() < .3:
                c.blob(tx + r.choice((-1, 1)) * r.uniform(2, 5), y + 2.4, 1.8, 1.8, 0, ('#7a1a12', '#c42e1e', '#f07a4a'), shift=.25)
        c.blob(tx, 14, 3, 4, 0, leaf[i % 3], shift=.22)
    # Concrete posts at the bay ends; the rolled net hangs along the top wire between them.
    for px in (0, 32, 64):
        rect(c, px - 1.6, 6, px + 1.6, ground, '#a4a49a')
        rect(c, px - 1.6, 6, px - .6, ground, '#d4d4c8')
        rect(c, px + .8, 6, px + 1.6, ground, '#74746a')
        c.poly([(px - 2.4, 6), (px + 2.4, 6), (px + 2.4, 4), (px - 2.4, 4)], hexc('#3a3a36'))
    for k in range(2):
        a = k * 32
        pts = [(a + u, 7 + math.sin(u / 32 * math.pi) * 2.2) for u in range(0, 33, 2)]
        c.line(pts, 4.2, '#101214')
        c.line([(x, y - 1.2) for x, y in pts], 1, '#3a4048')
        for u in (8, 16, 24):
            y = 7 + math.sin(u / 32 * math.pi) * 2.2
            c.line([(a + u, y - 2), (a + u, y + 2)], .9, '#e8e4d8')
    # Drip line along the foot of the trees.
    c.line([(0, ground - 2), (64, ground - 2)], 1, '#141414')
    for x in (12, 28, 44, 60):
        c.disc(x, ground - 2, .8, '#2a2a2a')
    finish(c, 'hail-net-row')


def modern_winery():
    """A new wine cellar as the wine villages build them now: a block dug half into the slope,
    clad in rust-brown weathering steel punched with a pattern of vine leaves, a long lit glass
    band where the tasting room is, vines growing on the flat roof, barrels by the door."""
    c = Canvas(176, 116)
    r = random.Random(3060)
    c.blob(86, 110, 84, 5, 0, GROUND_SHADOW, shift=.02)
    dx, dy = 46, -23
    x0, x1, ground, glass_top, top = 10, 124, 110, 82, 36
    corten = ('#4a2410', '#8a4a22', '#b8703a')
    # Side wall in shadow, sinking into the slope at the back.
    side = [(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)]
    c.poly(side, hexc(mix(corten[1], '#100804', .38)))
    for j in range(14):
        for i in range(8):
            p = qpt(side, (i + .5 + (j % 2) * .5) / 8.5, (j + .5) / 14)
            c.disc(p[0], p[1], .55, '#2a1408')
    c.poly([(x1, ground - 10), (x1 + dx, ground + dy - 24), (x1 + dx, ground + dy), (x1, ground)], hexc('#5a6a2e'))
    for k in range(18):
        u = k / 18
        c.blob(x1 + u * dx, ground - 10 + u * (dy - 14) + 2, 4, 2.4, -.45, ('#3a4a1a', '#5a6e2a', '#86963e'), shift=.2)
    # Front: steel panels with a perforated vine-leaf motif.
    rect(c, x0, top, x1, glass_top, corten[1])
    n_panels = 6
    pw = (x1 - x0) / n_panels
    for i in range(n_panels):
        a = x0 + i * pw
        tone = mix(corten[1], corten[2] if i % 2 else corten[0], .18)
        rect(c, a + .4, top + .4, a + pw - .4, glass_top, tone)
        c.line([(a, top), (a, glass_top)], .6, corten[0])
    # Vine leaves left solid in the punched pattern: five pointed lobes, a stalk; lit from behind.
    leaves = [(x0 + 22, top + 21, 15, .2), (x0 + 60, top + 19, 12, -.3), (x0 + 94, top + 24, 15, .1)]

    def in_leaf(px, py):
        for lx, ly, lr, rot in leaves:
            d = math.hypot(px - lx, py - ly)
            ang = math.atan2(py - ly, px - lx) - rot + math.pi / 2
            lobe = lr * (.5 + .5 * abs(math.cos(ang * 2.5)) ** 1.6)
            if ang % math.tau > math.tau * .42 and ang % math.tau < math.tau * .58:
                lobe *= .55
            if d < lobe:
                return True
            if abs(px - lx - math.sin(rot) * (d)) < .9 and 0 < py - ly < lr * 1.05 and d > lr * .4:
                return True
        return False
    for yy in range(int(top) + 2, glass_top - 1, 2):
        for xx in range(x0 + 1, x1, 2):
            sx = xx + (1 if (yy // 2) % 2 else 0)
            if in_leaf(sx, yy):
                c.disc(sx, yy, .62, '#ffcf86')
            elif r.random() < .9:
                c.disc(sx, yy, .32, '#3a1a0a')
    # The glass band of the tasting room, lit, the mullions dark.
    rect(c, x0, glass_top, x1, ground, STEEL[0])
    rect(c, x0 + 1, glass_top + 1.4, x1 - 1, ground - 1, '#ffc46a')
    rect(c, x0 + 1, glass_top + 1.4, x1 - 1, glass_top + 5, '#ffe4a8')
    for k in range(1, 9):
        x = x0 + k * (x1 - x0) / 9
        c.line([(x, glass_top + 1), (x, ground - 1)], 1, STEEL[0])
    # Inside: a long table and the outlines of people at a tasting.
    rect(c, x0 + 20, ground - 10, x0 + 70, ground - 8, '#6a4422')
    for x in (x0 + 26, x0 + 40, x0 + 56, x0 + 66):
        c.disc(x, ground - 16, 2, '#7a5a3a')
        rect(c, x - 2.4, ground - 14, x + 2.4, ground - 8, '#7a5a3a')
    c.line([(x0 + 90, ground - 1), (x0 + 90, glass_top + 4)], 1.4, '#8a6a3a')
    # Roof slab and the vines planted on it.
    c.poly([(x0 - 2, top - 3), (x1 + 2, top - 3), (x1 + 2, top + 1), (x0 - 2, top + 1)], hexc('#9a968a'))
    c.poly([(x1 + 2, top - 3), (x1 + dx + 2, top + dy - 3), (x1 + dx + 2, top + dy + 1), (x1 + 2, top + 1)], hexc('#6a665c'))
    roof = [(x0 - 2, top - 3), (x1 + 2, top - 3), (x1 + dx + 2, top + dy - 3), (x0 + dx - 2, top + dy - 3)]
    c.poly(roof, hexc('#4a5a26'))
    for v in (.22, .5, .78):
        a, b = qpt(roof, .03, v), qpt(roof, .97, v)
        for k in range(28):
            u = k / 27
            x, y = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
            c.blob(x, y - 2.4, 3, 2.4, 0, r.choice((('#4a4a16', '#7e7428', '#b4a040'), ('#5a2a14', '#94461e', '#c87036'),
                                                     ('#3e4a18', '#66782a', '#9aa848'))), shift=.22)
    # Barrique barrels by the door.
    for bx in (x1 - 26, x1 - 15):
        staves(c, bx, ground - 12, ground, 5, 5, ('#4a2a14', '#7a4a26', '#a8743e'), r, hoops=((ground - 10, .8), (ground - 2, .8)))
    grass_fringe(c, x0 - 6, x1 + 4, ground, 40, r)
    finish(c, 'modern-winery')


def avs_marker():
    """South Tyrolean AVS trail stone: mossy porphyry boulder painted with the red-white-red stripe."""
    c = Canvas(28, 26)
    r = random.Random(404)
    c.blob(14, 21.5, 10.5, 2.8, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    stone(c, 14, 14, 9.5, 7.6, r, 1)
    # Moss cap on the left shoulder.
    for mx, my, rx, ry in ((9.5, 8.8, 3.2, 1.8), (12.2, 8.0, 2.5, 1.4)):
        c.blob(mx, my, rx, ry, -.2, ('#314c22', '#4c7432', '#729e4c'), shift=.15)
    # Iconic AVS red-white-red trail mark painted across the stone face.
    for dy, col in ((0, '#c8282a'), (2.2, '#f6f2e6'), (4.4, '#c8282a')):
        rect(c, 9.5, 11.4 + dy, 19.5, 13.5 + dy, col)
    # Tiny dark trail number on the white band.
    c.line([(13.8, 14.0), (13.8, 15.3)], .7, '#262624')
    c.line([(15.2, 14.0), (15.2, 15.3)], .7, '#262624')
    for _ in range(8):
        x = 6 + r.random() * 16
        c.line([(x, 22), (x + r.uniform(-1, 1), 22 - r.uniform(2, 4.5))], .7, r.choice(('#466628', '#608236')))
    finish(c, 'avs-marker')


LANDMARKS = {
    'stone-heap': stone_heap,
    'hay-stack': hay_stack,
    'apple-bins': apple_bins,
    'hay-barn': hay_barn,
    'wayside-shrine': wayside_shrine,
    'water-trough': water_trough,
    'ant-mound': ant_mound,
    'wayside-cross': wayside_cross,
    'moor-pool': moor_pool,
    'driftwood': driftwood,
    'stone-cairn': stone_cairn,
    'rock-outcrop': rock_outcrop,
    'prickly-pear': prickly_pear,
    'juniper': juniper,
    'root-plate': root_plate,
    'foxglove': foxglove,
    'sleeping-cow': sleeping_cow,
    'standing-cow': standing_cow,
    'hedgehog-skin': hedgehog_skin,
    'marmot-burrow': marmot_burrow,
    'larch-fence': larch_fence,
    'cabbage-row': cabbage_row,
    'leek-row': leek_row,
    'pumpkin-patch': pumpkin_patch,
    'scarecrow': scarecrow,
    'rain-barrel': rain_barrel,
    'pergola-row': pergola_row,
    'torggl-hut': torggl_hut,
    'grape-tub': grape_tub,
    'beehives': beehives,
    'orchard-ladder': orchard_ladder,
    'wheelbarrow': wheelbarrow,
    'village-chapel': village_chapel,
    'woodpile': woodpile,
    'bread-oven': bread_oven,
    'milk-bench': milk_bench,
    'signpost': signpost,
    'tractor': tractor,
    'laundry-line': laundry_line,
    'wild-hedge-a': lambda: wild_hedge('wild-hedge-a'),
    'wild-hedge-b': lambda: wild_hedge('wild-hedge-b'),
    'wild-hedge-c': lambda: wild_hedge('wild-hedge-c'),
    'wild-hedge-d': lambda: wild_hedge('wild-hedge-d'),
    'spindle-bush': lambda: single_shrub('spindle-bush', 'spindle', 46, 62, 62, 72),
    'dog-rose': lambda: single_shrub('dog-rose', 'dogrose', 50, 44, 66, 54),
    'ring-fence': ring_fence,
    'spelten-fence': spelten_fence,
    'cross-fence': cross_fence,
    'picket-fence': picket_fence,
    'waalschelle': waalschelle,
    'waal-flume': waal_flume,
    'waaler-hut': waaler_hut,
    'waal-sluice': waal_sluice,
    'cypress': cypress,
    'olive-tree': olive_tree,
    'agave': agave,
    'powder-tower': powder_tower,
    'promenade-bench': promenade_bench,
    'promenade-lamp': promenade_lamp,
    'promenade-wall': promenade_wall,
    'cliff-face': cliff_face,
    'boathouse': boathouse,
    'sleeping-swan': sleeping_swan,
    'alm-hut': alm_hut,
    'stone-pine': stone_pine,
    'modern-house': modern_house,
    'bus-stop': bus_stop,
    'ebike-charger': ebike_charger,
    'recycling-bins': recycling_bins,
    'hail-net-row': hail_net_row,
    'modern-winery': modern_winery,
    'avs-marker': avs_marker,
    'elder-bush': lambda: single_shrub('elder-bush', 'elder', 54, 72, 70, 82),
}


if __name__ == '__main__':
    for name in sys.argv[1:] or LANDMARKS:
        LANDMARKS[name]()
