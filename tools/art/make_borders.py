"""Hedges, walls and fences: everything that runs along a field, a yard or a lane.

Run: uv run --with pillow --with numpy python tools/art/make_borders.py [name ...]

One hand for all of them. Leaves come in clumps, each lit on top and dark underneath, so a hedge
reads as leaves and not as speckle. Walls show the top the viewer looks down on and the face below
it. Fences stand on the ground. Outlines are a dark shade of the thing itself, shadows are soft.

- wild-hedge-a..d: Feldhecken of mixed native shrubs in autumn (hawthorn with haws, blackthorn with
  sloes, dog rose with hips, yellowing hazel, elder with black umbels, spindle with pink fruit)
- spindle-bush, dog-rose, elder-bush, bramble-bush: single shrubs of the same kinds
- hazel-bush, hazel-young: a hazel on many rods with its nuts, and a small one for the garden beds
- hedgerow: a clipped hornbeam hedge, tiles seamlessly
- hedge-front-0..2, hedge-crown-0..2: the garden hedges of Year 1, 32 px tiles with overlapping leaves
- dry-stone-wall, stone-wall, brick-wall, concrete-wall: walls along the way, tile seamlessly
- wall-spine-0..2: a mossy wall running away from the viewer (2: its far end)
- larch-fence: Schrägzaun, split poles leaning through between paired posts
- larch-post-v: the same fence running away from the viewer
- hedgehog-gap, stoney-gate: the ways through: a crawlway under a lintel, a locked yard gate
- wooden-fence: board fence; ring-, spelten-, cross-, picket-fence: Tyrolean types, one bay each
  (types as listed in the Tyrol landscape funding guideline; the woven Speltenzaun as shown in the
  Trauttmansdorff gardens in Meran)
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

from make_flowers import OUT, Canvas, hexc  # noqa: E402

INK = np.array([24, 20, 18], dtype=float)
SHADOW = (12, 20, 18)


class Picture:
    """A sprite painted pixel by pixel, with a soft shadow layer below it."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.rgb = np.zeros((h, w, 3))
        self.on = np.zeros((h, w), dtype=bool)
        self.dim = np.zeros((h, w))

    def put(self, x, y, col, wrap=False):
        x, y = int(round(x)), int(round(y))
        if wrap:
            x %= self.w
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rgb[y, x] = hexc(col) if isinstance(col, str) else col
            self.on[y, x] = True

    def bar(self, x0, y0, x1, y1, col):
        for y in range(y0, y1):
            for x in range(x0, x1):
                self.put(x, y, col)

    def shadow(self, cx, cy, rx, ry, strength=.42):
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
        self.dim = np.maximum(self.dim, np.where(d < .8, strength, np.where(d < 1, strength * .5, 0)))

    def ground_shadow(self, y0, y1, strength=.4):
        """A strip along the whole width, for pieces that tile."""
        self.dim[y0:y1] = np.maximum(self.dim[y0:y1], strength)
        if y1 < self.h:
            self.dim[y1:y1 + 1] = np.maximum(self.dim[y1:y1 + 1], strength * .5)

    def lay(self, canvas):
        """Takes over a supersampled drawing, reduced to crisp pixels."""
        a = np.array(canvas.img.resize((canvas.w, canvas.h), Image.Resampling.BOX)).astype(float)
        on = a[..., 3] > 140
        # Clean tones: the box filter blends neighbours, so step the colours a little.
        self.rgb[on] = np.clip(np.round(a[..., :3] / 7) * 7, 0, 255)[on]
        self.on |= on

    def export(self, name, tiles=False, outline=.62, rim=.8):
        """tiles: no outline at the left and right end, so that pieces join without a seam."""
        W, H = self.w + 2, self.h + 2
        out = np.zeros((H, W, 4), dtype=np.uint8)
        dim = np.pad(self.dim, 1, mode='edge' if tiles else 'constant')
        if tiles:
            dim[0] = dim[-1] = 0
        out[..., :3] = SHADOW
        out[..., 3] = (dim * 255).astype(np.uint8)
        on, rgb = np.pad(self.on, 1), np.pad(self.rgb, ((1, 1), (1, 1), (0, 0)))
        ring = np.zeros_like(on)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ring |= np.roll(np.roll(on, dy, 0), dx, 1)
        ring &= ~on
        if tiles:
            ring[:, 0] = ring[:, -1] = False
        for y, x in zip(*np.nonzero(ring)):
            near = [rgb[y + dy, x + dx] for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))
                    if 0 <= y + dy < H and 0 <= x + dx < W and on[y + dy, x + dx]]
            out[y, x] = (*(np.mean(near, axis=0) * (1 - outline) * rim + INK * outline).astype(np.uint8), 255)
        out[on, :3] = np.clip(rgb[on], 0, 255).astype(np.uint8)
        out[on, 3] = 255
        Image.fromarray(out).save(OUT / f'{name}.png')
        print(name, W, H)


def mix(a, b, t):
    a, b = (np.array(hexc(c) if isinstance(c, str) else c, dtype=float) for c in (a, b))
    return a + (b - a) * t


# --- Leaves -------------------------------------------------------------------------------------

# Leaves a few pixels long. 2 catches the light, 1 is the leaf, 0 its shaded side.
SMALL = (('.21', '210'), ('22', '10'), ('12.', '.11'), ('21.', '110'), ('.2', '21', '1.'))
BROAD = (('.22.', '2211', '.110'), ('122.', '1121', '.10.'), ('.12', '221', '110'), ('221', '111', '.0.'))
NARROW = (('221',), ('21.', '.10'), ('.12', '10.'), ('2', '1', '1'), ('.21', '1..'))

# Leaf ramps run from the dark inside of the shrub to a leaf in the light.
KINDS = {
    'hawthorn': dict(ramp=('#141d18', '#1e2f20', '#2c4627', '#40602e', '#5a7a37', '#7c9447', '#a3b05f'),
                     turn=('#2a1f16', '#4a3319', '#70491f', '#946228', '#b27d38', '#c99a50', '#dab96e'), turned=.1,
                     leaf=SMALL, fruit='haw', twig='#4a3a2c'),
    'blackthorn': dict(ramp=('#11191a', '#192724', '#24392f', '#33503a', '#476746', '#637f55', '#869a6a'),
                       turn=('#2a2416', '#443a1c', '#625426', '#7e6d32', '#988542', '#ae9c56', '#c4b470'), turned=.08,
                       leaf=NARROW, fruit='sloe', twig='#2e2826'),
    'dogrose': dict(ramp=('#1a2018', '#29351f', '#3d4d28', '#566833', '#728140', '#929a52', '#b3b46c'),
                    turn=('#33210f', '#553615', '#7a501e', '#9c6c2b', '#b8893e', '#cfa556', '#e0c077'), turned=.3,
                    leaf=SMALL, fruit='hip', twig='#6a4030'),
    'hazel': dict(ramp=('#20231a', '#313620', '#494d29', '#646733', '#807f40', '#9d9852', '#bab06c'),
                  turn=('#2c2a16', '#4a431b', '#6e6122', '#93802d', '#b39b3c', '#cdb552', '#e0cd74'), turned=.4,
                  leaf=BROAD, fruit='nut', twig='#5a4a38'),
    'elder': dict(ramp=('#151e19', '#203022', '#30482a', '#466233', '#617c3e', '#83964f', '#a7b06b'),
                  turn=('#26241a', '#413d20', '#61592a', '#807436', '#9c8d45', '#b5a659', '#cbbf77'), turned=.12,
                  leaf=BROAD, fruit='umbel', twig='#6a5a48'),
    'spindle': dict(ramp=('#25171a', '#3d2022', '#5b2c2a', '#7c3c33', '#9b513e', '#b56c50', '#cb8c6a'),
                    turn=('#1c2118', '#2e3820', '#455229', '#606c34', '#7d8443', '#9a9b57', '#b5b271'), turned=.24,
                    leaf=NARROW, fruit='spindle', twig='#4a5234'),
    'bramble': dict(ramp=('#141d19', '#1f3024', '#2f4a2d', '#456537', '#607f43', '#839a56', '#a9b374'),
                    turn=('#2e1a18', '#4e2820', '#743b28', '#985334', '#b26e46', '#c58c5e', '#d6aa7e'), turned=.16,
                    leaf=BROAD, fruit='berry', twig='#6a4048'),
    'hornbeam': dict(ramp=('#131f1a', '#1c3123', '#294a2d', '#3a6336', '#517b41', '#70934f', '#94ab66'),
                     turn=('#2a2616', '#463e1c', '#665a26', '#857632', '#a08f42', '#b8a758', '#cdbe76'), turned=.06,
                     leaf=SMALL, fruit=None, twig='#4e4236'),
    # Year 1's gardens lie in the blue of the night, so their hedges are cooler.
    'garden': dict(ramp=('#12201d', '#193027', '#224632', '#2f5d3b', '#427547', '#5d8d54', '#82a769'),
                   turn=('#1e2a1c', '#314424', '#4a5f2e', '#667a3a', '#84934a', '#a0aa60', '#bcc07c'), turned=.08,
                   leaf=SMALL, fruit=None, twig='#463a30'),
}


def stamp(p, x, y, art, ramp, tone, wrap):
    h, w = len(art), len(art[0])
    for j, row in enumerate(art):
        for i, ch in enumerate(row):
            if ch != '.':
                p.put(x - w // 2 + i, y - h // 2 + j, ramp[max(0, min(6, tone + int(ch) - 1))], wrap)


def clump(p, x, y, size, kind, tone, r, wrap=False, ramp=None):
    """A handful of leaves on one twig: a dark hollow under them, the lit ones on top, up and left."""
    k = KINDS[kind]
    ramp = ramp or (k['turn'] if r.random() < k['turned'] else k['ramp'])
    for j in range(-int(size * .5), int(size * .8) + 1):
        half = size * math.sqrt(max(0, 1 - ((j - size * .15) / (size * .75)) ** 2))
        for i in range(-int(half), int(half) + 1):
            p.put(x + i, y + j + 1, ramp[max(0, tone - 2)], wrap)
    leaves = []
    for i in range(int(5 + size * 1.3)):
        a, d = r.random() * math.tau, math.sqrt(r.random()) * size
        dx, dy = math.cos(a) * d, math.sin(a) * d * .72
        lit = -.45 * dx / size - .9 * dy / size
        leaves.append((lit, dx, dy))
    for lit, dx, dy in sorted(leaves):
        stamp(p, round(x + dx), round(y + dy), r.choice(k['leaf']), ramp, tone + (1 if lit > .42 else -1 if lit < -.35 else 0), wrap)


FRUIT = {
    # dark, body, glint
    'haw': ('#5e1a1a', '#b03228', '#e07a5c'),
    'hip': ('#7a2a14', '#cc4e22', '#f09a5c'),
    'sloe': ('#1e2238', '#434e78', '#9aa6c8'),
    'berry': ('#1a1424', '#3a2a48', '#8a7aa2'),
    'spindle': ('#8a2e52', '#d4668c', '#f4b8c8'),
}


def fruit(p, x, y, what, r, wrap=False):
    if what == 'nut':
        hazelnuts(p, x, y, r, wrap)
        return
    if what == 'umbel':
        # A flat, hanging head of small black berries on red stalks.
        for i in range(-2, 3):
            p.put(x + i * .5, y - 2 + abs(i) * .5, '#7a3040', wrap)
        for i in range(-3, 4):
            for j in range(2 if abs(i) < 3 else 1):
                p.put(x + i, y + j + (abs(i) == 3) * 0, '#1c1622' if (i + j) % 2 else '#34283c', wrap)
        p.put(x - 2, y, '#7a6c8c', wrap)
        p.put(x + 1, y, '#7a6c8c', wrap)
        return
    dark, body, glint = FRUIT[what]
    for n in range(r.choice((2, 3, 3, 4)) if what != 'hip' else r.choice((1, 2))):
        fx, fy = x + n * 2 - 2 + r.choice((-1, 0, 1)) * (n > 0), y + r.choice((0, 1, 2)) * (n % 2)
        for dx, dy, c in ((0, 0, glint), (1, 0, body), (0, 1, body), (1, 1, dark)):
            p.put(fx + dx, fy + dy, c, wrap)
        if what == 'spindle':
            p.put(fx + 1, fy + 2, '#f0962a', wrap)


def hazelnuts(p, x, y, r, wrap=False):
    """Two or three nuts together, each in its frilled green husk."""
    for n in range(r.choice((2, 2, 3))):
        nx, ny = x + n * 3 - 3, y + (n % 2) * 2
        for dx, dy, c in ((0, 0, '#c4cf86'), (1, 0, '#9fb062'), (2, 0, '#6c7f3e'), (0, 1, '#e2b27a'), (1, 1, '#b97a42'), (2, 1, '#7c4a26'),
                          (0, 2, '#b97a42'), (1, 2, '#8e5a30'), (2, 2, '#4e2e1a'), (1, 3, '#5e381e')):
            p.put(nx + dx, ny + dy, c, wrap)


def grass(p, x, base, r, height=5, wrap=False):
    ramp = ('#24402a', '#355a30', '#4c7438', '#6c8e48')
    for k in range(r.choice((2, 3, 4))):
        lean, h = r.choice((-1, 0, 0, 1)), r.randint(2, height)
        for j in range(h):
            p.put(x + k + (lean if j > h * .55 else 0), base - j, ramp[min(3, int(j / h * 3) + (k == 1))], wrap)


def litter(p, x, y, r, wrap=False):
    c = r.choice((('#7a4420', '#a8662c'), ('#8a7430', '#b8a04a'), ('#5e3a24', '#805432'), ('#8a3a22', '#b4583a')))
    p.put(x, y, c[0], wrap)
    p.put(x + 1, y, c[1], wrap)


def crown(p, lobes, base, kind, r, wrap=False, spacing=5.2, brighten=0.):
    """Fills overlapping lobes (x, y, rx, ry) with clumps of leaves from the top down, so that every
    clump rests on the shaded foot of the one above. Returns where the outer clumps sit."""
    k = KINDS[kind]
    top, spots = min(l[1] - l[3] for l in lobes), []
    x0, x1 = min(l[0] - l[2] for l in lobes), max(l[0] + l[2] for l in lobes)

    def where(x, y):
        best = max(lobes, key=lambda l: 1 - ((x - l[0]) / l[2]) ** 2 - ((y - l[1]) / l[3]) ** 2)
        nx, ny = (x - best[0]) / best[2], (y - best[1]) / best[3]
        return 1 - nx * nx - ny * ny, nx, ny

    y, row = top, 0
    while y <= base:
        x = x0 + (row % 2) * spacing / 2
        while x <= x1:
            cx, cy = x + r.uniform(-1.4, 1.4), y + r.uniform(-1, 1)
            inside, nx, ny = where(cx, cy)
            if inside > .1:
                height = (base - cy) / max(1, base - top)
                light = .36 - .2 * nx - .34 * ny + .3 * height + r.uniform(-.09, .09) + brighten
                spots.append((cy, cx, inside, height, light))
            x += spacing
        y += spacing * .62
        row += 1
    # The dark inside first, with a few stems that show where the leaves leave a gap.
    for cy, cx, inside, height, light in spots:
        for j in range(-2, 4):
            for i in range(-3, 4):
                p.put(cx + i, cy + j, k['ramp'][0], wrap)
    for cy, cx, inside, height, light in sorted(spots):
        if height < .16 and r.random() < .35 or r.random() < .045 and inside > .4:
            continue
        clump(p, cx, cy, r.uniform(2.6, 3.7), kind, max(1, min(5, int(light * 7))), r, wrap)
    return spots


def stems(p, cx, base, spread, height, kind, r):
    twig = KINDS[kind]['twig']
    for k in range(4 + int(spread / 9)):
        t = r.uniform(-.5, .5)
        x, lean = cx + t * spread * .7, t * .5 + r.uniform(-.15, .15)
        for j in range(int(height)):
            col = mix(twig, '#0e1412', .15 if j < height * .5 else .4)
            p.put(x + lean * j, base - j, col)
            if k % 2:
                p.put(x + lean * j - 1, base - j, mix(col, '#b8a084', .22))


def shrub(p, cx, base, w, h, kind, r, lean=0.):
    """One uncut shrub: wide and full at the foot, a few uneven domes above it."""
    k = KINDS[kind]
    lobes = []
    n = max(2, round(w / 20))
    for i in range(n):
        u = (i + .5) / n - .5
        lobes.append((cx + u * w * .82, base - h * .26, w * .5 / n + 5, h * .24))
    tops = max(2, round(w / 17))
    for i in range(tops):
        u = (i + .5) / tops - .5 + r.uniform(-.06, .06)
        reach = 1 - abs(u) * 1.1
        lobes.append((cx + u * w * .8 + lean * h * .3, base - h * (.3 + .42 * reach * r.uniform(.8, 1.05)),
                      w * .42 / tops + 6, h * r.uniform(.2, .27)))
    stems(p, cx, base, w, h * .3, kind, r)
    spots = crown(p, lobes, base - 3, kind, r)
    outer = [s for s in spots if s[3] > .18 and s[4] > .38]
    r.shuffle(outer)
    # A shoot or two that no shears have ever reached.
    for cy, cx2, *_ in sorted(outer)[:2]:
        lean2, top = r.choice((-1, 1)), r.randint(4, 7)
        for j in range(top):
            p.put(cx2 + lean2 * j * .4, cy - 2 - j, k['twig'])
            if j > 1 and j % 2:
                stamp(p, round(cx2 + lean2 * j * .4 + r.choice((-1, 1))), round(cy - 2 - j), r.choice(NARROW), k['ramp'], 4, False)
    if k['fruit']:
        taken = []
        for cy, fx, inside, height, light in outer:
            if len(taken) >= w * h / (420 if k['fruit'] in ('umbel', 'nut') else 330):
                break
            if all(math.hypot(fx - a, cy - b) > 8 for a, b in taken):
                taken.append((fx, cy))
                fruit(p, round(fx), round(cy + 1), k['fruit'], r)


def foot(p, x0, x1, base, r, wrap=False, dense=.16):
    """Where a hedge or a post meets the ground: tufts of grass and some fallen leaves."""
    for x in range(int(x0), int(x1)):
        q = r.random()
        if q < dense:
            grass(p, x, base + r.randint(0, 1), r, wrap=wrap)
        elif q < dense * 1.5:
            litter(p, x, base + r.randint(0, 2), r, wrap)


HEDGES = {
    # name: size of the picture and its shrubs (kind, centre x, width, height, lean)
    'wild-hedge-a': ((150, 84), (('hawthorn', 32, 54, 64, -.1), ('dogrose', 78, 50, 48, .1), ('hawthorn', 118, 54, 72, .05))),
    'wild-hedge-b': ((150, 88), (('hazel', 34, 58, 74, -.1), ('blackthorn', 82, 54, 56, 0), ('spindle', 122, 44, 62, .1))),
    'wild-hedge-c': ((150, 86), (('elder', 36, 60, 72, -.1), ('hawthorn', 88, 52, 58, 0), ('hazel', 122, 46, 68, .1))),
    'wild-hedge-d': ((150, 70), (('blackthorn', 30, 50, 50, -.1), ('dogrose', 74, 54, 44, 0), ('blackthorn', 118, 54, 56, .1))),
}


def wild_hedge(name):
    (w, h), shrubs = HEDGES[name]
    p, r = Picture(w, h), random.Random(sum(map(ord, name)))
    base = h - 6
    p.shadow(w / 2 + 1, base + 1, w / 2 - 1, 5)
    for kind, x, sw, sh, lean in sorted(shrubs, key=lambda s: -s[3]):
        shrub(p, x, base, sw, sh, kind, r, lean)
    foot(p, 6, w - 8, base, r)
    p.export(name)


def single_shrub(name, kind, w, h, cw, ch):
    p, r = Picture(cw, ch), random.Random(sum(map(ord, name)))
    base = ch - 5
    p.shadow(cw / 2 + 1, base + 1, w / 2 + 4, 4)
    shrub(p, cw / 2, base, w, h, kind, r)
    foot(p, cw / 2 - w / 2 + 2, cw / 2 + w / 2 - 4, base, r)
    p.export(name)


def hazel_bush(name='hazel-bush', cw=86, ch=92, rods=9, seed=31):
    """A hazel: a sheaf of straight rods from one stool, leaning outwards, broad leaves over them, nuts
    in threes, and already the small tight catkins of next spring."""
    p, r = Picture(cw, ch), random.Random(seed)
    base, k, cx = ch - 5, KINDS['hazel'], cw / 2
    big = cw > 60
    p.shadow(cx + 1, base + 1, cw * .42, 4 if big else 3)
    lobes = [(cx - cw * .27, base - ch * .47, cw * .2, ch * .19), (cx + cw * .27, base - ch * .45, cw * .2, ch * .19),
             (cx - cw * .15, base - ch * .68, cw * .22, ch * .2), (cx + cw * .17, base - ch * .7, cw * .2, ch * .18),
             (cx, base - ch * .5, cw * .25, ch * .23), (cx - cw * .33, base - ch * .3, cw * .14, ch * .12),
             (cx + cw * .33, base - ch * .27, cw * .13, ch * .12), (cx, base - ch * .36, cw * .3, ch * .13)]
    for i in range(rods):
        t = i / (rods - 1) - .5
        for j in range(int(ch * .6)):
            x = cx + t * cw * .2 + t * j * 1.15 + math.sin(j * .12 + i) * .6
            tone = mix('#8c7358', k['twig'], .3 + .7 * ((i * 5) % 3) / 2)
            if j > ch * .28:
                tone = mix(tone, '#12180f', .55)
            p.put(x, base - j, tone)
            if j < ch * .3 and i % 2:
                p.put(x + 1, base - j, mix(tone, '#241c14', .55))
    # A few leaves on young shoots around the stool.
    for i in range(7 if big else 3):
        clump(p, cx + (r.random() - .5) * cw * .5, base - r.uniform(3, ch * .14), 2.4, 'hazel', 2, r)
    spots = crown(p, lobes, base - ch * .14, 'hazel', r)
    outer = [s for s in spots if s[4] > .36]
    r.shuffle(outer)
    taken = []
    for cy, x, *_ in outer:
        if len(taken) >= (13 if big else 5):
            break
        if all(math.hypot(x - a, cy - b) > (11 if big else 9) for a, b in taken):
            taken.append((x, cy))
            if len(taken) % 3:
                hazelnuts(p, round(x), round(cy), r)
            else:
                for c in range(2):
                    for j in range(4):
                        p.put(x + c * 2, cy + j + c, ('#a8a068', '#8c8450', '#8c8450', '#6a6238')[j])
    for cy, x, *_ in sorted(outer)[:3 if big else 1]:
        for j in range(r.randint(3, 6)):
            p.put(x + j * .4, cy - 2 - j, k['twig'])
        stamp(p, round(x + 2), round(cy - 6), BROAD[0], k['ramp'], 4, False)
    foot(p, cx - cw * .3, cx + cw * .28, base, r, dense=.12)
    for _ in range(5 if big else 2):
        x = r.uniform(cx - cw * .34, cx + cw * .3)
        p.put(x, base + 1, '#c08a50')
        p.put(x + 1, base + 1, '#7c4a26')
    p.export(name)


def bramble_bush():
    """A low mound of brambles, canes arching out of it and rooting where they touch the ground."""
    p, r = Picture(72, 37), random.Random(5)
    base = 32
    p.shadow(37, base + 1, 34, 4)
    for x0, x1, top in ((20, 3, 14), (28, 12, 6), (46, 69, 12), (42, 60, 5)):
        for i in range(41):
            t = i / 40
            x = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * (x0 * .4 + x1 * .6) + t * t * x1
            y = (1 - t) ** 2 * (base - 6) + 2 * t * (1 - t) * (top - 8) + t * t * (base - 1)
            p.put(x, y, '#6a3a44')
            if i % 9 == 4:
                stamp(p, round(x), round(y - 1), r.choice(BROAD), KINDS['bramble']['ramp'], 4, False)
    lobes = [(18, 24, 14, 9), (36, 18, 17, 14), (54, 24, 14, 9), (36, 26, 28, 8)]
    spots = crown(p, lobes, base - 1, 'bramble', r)
    outer = [s for s in spots if s[4] > .4]
    r.shuffle(outer)
    for cy, x, *_ in outer[:9]:
        fruit(p, round(x), round(cy + 1), 'berry', r)
    foot(p, 8, 64, base, r, dense=.1)
    p.export('bramble-bush')


def hedgerow():
    """A clipped hornbeam hedge: a flat top in the light, a straight face, stems at the foot."""
    w, h = 128, 36
    p, r = Picture(w, h), random.Random(12)
    p.ground_shadow(h - 4, h - 1)
    for x in range(w):
        for y in range(6, h - 5):
            p.put(x, y, KINDS['hornbeam']['ramp'][0])
    for x in range(2, w, 7):
        for y in range(h - 9, h - 2):
            p.put(x + (y % 5 == 0), y, KINDS['hornbeam']['twig'])
            p.put(x + 1 + (y % 5 == 0), y, mix(KINDS['hornbeam']['twig'], '#0e1412', .5))
    rows = [(5, 4), (8, 5), (11, 4), (14, 3), (17, 3), (20, 2), (23, 2), (26, 1)]
    for j, (y, tone) in enumerate(rows):
        for i in range(w // 6 + 1):
            x = i * 6.1 + (j % 2) * 3 + r.uniform(-1, 1)
            if y > 22 and r.random() < .2:
                continue
            clump(p, x, y + r.uniform(-.8, .8), r.uniform(2.6, 3.4), 'hornbeam', tone, r, wrap=True)
    for _ in range(12):
        grass(p, r.randrange(w), h - 3, r, 4, wrap=True)
    for _ in range(8):
        litter(p, r.randrange(w), h - 3 + r.randint(0, 1), r, wrap=True)
    p.export('hedgerow', tiles=True)


def hedge_tile(variant, front):
    """One 32 px tile of a garden hedge, five pixels of leaves over on either side. Rows are laid from
    north to south, each over the foot of the last; only the southernmost shows its face."""
    w, h = 40, 58
    p, r = Picture(w, h), random.Random(300 + variant * 7 + front * 50)
    kind, ramp = 'garden', KINDS['garden']['ramp']
    bottom = 56 if front else 50
    if front:
        p.shadow(w / 2 + 1, 54, 20, 3.6, .4)
        for x in (7, 14, 21, 27, 34):
            for y in range(44, 55):
                p.put(x + (y % 6 == 0), y, KINDS[kind]['twig'])
                p.put(x + 1, y, ramp[0])
    for y in range(13, bottom - (8 if front else 2)):
        for x in range(7, w - 7):
            p.put(x, y, ramp[0])
    y, row = 9., 0
    while y < bottom - 6:
        face = max(0, y - 27) / 22 if front else 0
        for i in range(-1, 8):
            x = i * 5.6 + (row % 2) * 2.8 + r.uniform(-1.1, 1.1)
            if not 3 < x < w - 4:
                continue
            tone = 3 + (r.random() < .3) - (r.random() < .22) + (row == 0)
            tone = max(1, tone - round(face * 2.6))
            if face > .75 and r.random() < .25:
                continue
            clump(p, x, y + r.uniform(-1, 1), r.uniform(2.7, 3.5), kind, tone, r)
        y += 3.4
        row += 1
    if variant:
        for x, y in ((11, 24), (27, 34)) if variant == 1 else ((25, 21),):
            fruit(p, x, y, 'haw', r)
    if front:
        foot(p, 3, w - 5, 55, r, dense=.12)
    # Leaves lie over the tile next door, so their edge must not draw a line there.
    p.export(f"hedge-{'front' if front else 'crown'}-{variant}", outline=.3 if not front else .4, rim=.95)


# --- Walls --------------------------------------------------------------------------------------

# Each stone: shaded side, body, lit edge.
GNEISS = (('#4c4f4e', '#75786f', '#a3a493'), ('#54524d', '#827d70', '#b0a892'),
          ('#46494c', '#696d6e', '#949890'), ('#5a5144', '#8b7c65', '#b8a784'))
PORPHYRY = (('#5a4642', '#8a6c62', '#b8958a'), ('#54474a', '#7c6a6c', '#a6928f'),
            ('#5e5046', '#907b68', '#bda68c'), ('#4e4a4c', '#747072', '#a09a96'))
MOSS = ('#2e4a2a', '#46683a', '#66864a')


def block(p, x0, y0, x1, y1, tones, r, wrap=False, soft=True):
    """One dressed or broken stone: knocked-off corners, light along the top and left."""
    dark, body, light = tones
    jit = r.uniform(-.16, .16)
    body = mix(body, light if jit > 0 else dark, abs(jit) * 1.6)
    cut = [soft and x1 - x0 > 3 and r.random() < .7 for _ in range(4)]
    for y in range(y0, y1):
        for x in range(x0, x1):
            corner = (x == x0 and y == y0 and cut[0]) or (x == x1 - 1 and y == y0 and cut[1]) or \
                     (x == x0 and y == y1 - 1 and cut[2]) or (x == x1 - 1 and y == y1 - 1 and cut[3])
            if corner:
                continue
            col = body
            if y == y0:
                col = mix(body, light, .8)
            elif y == y1 - 1:
                col = mix(body, dark, .75)
            elif x == x0:
                col = mix(body, light, .35)
            elif x == x1 - 1:
                col = mix(body, dark, .5)
            p.put(x, y, col, wrap)
    if x1 - x0 > 6 and y1 - y0 > 3:
        # A vein or a chip in the face.
        x, y = r.randint(x0 + 2, x1 - 4), r.randint(y0 + 1, y1 - 3)
        p.put(x, y, mix(body, dark, .45), wrap)
        p.put(x + 1, y + (y1 - y0 > 4), mix(body, dark, .45), wrap)


def course(p, y0, y1, widths, tones, r, wrap=True, offset=0, soft=True, gap=1):
    """A row of stones across the whole width, joining up at the ends."""
    x, end = offset, offset + p.w
    while x < end:
        w = min(r.choice(widths), end - x)
        if end - x - w < min(widths) * .7:
            w = end - x
        block(p, x, y0, x + w - gap, y1, tones[r.randrange(len(tones))], r, wrap, soft)
        x += w


def moss(p, x, y, r, n=9, wrap=True):
    for _ in range(n):
        dx, dy = r.gauss(0, 2.2), r.gauss(0, .9)
        p.put(x + dx, y + dy, MOSS[1 if dy > 0 else 2 if r.random() < .5 else 1], wrap)
        p.put(x + dx, y + dy + 1, MOSS[0], wrap)


def wall(name, w, h, top, tones, rows, widths, cap, r, joint='#2e302f', cap_tones=None, mossy=3, tufts=9):
    """top: height of the surface seen from above; rows: heights of the courses on the face."""
    p = Picture(w, h)
    p.ground_shadow(h - 3, h - 1, .45)
    face = h - 2 - sum(rows)
    for y in range(0 if top else face, h - 2):
        for x in range(w):
            p.put(x, y, joint)
    # Seen from above: flat slabs, paler, as they catch the sky.
    lit = [tuple(mix(c, '#d8d4c0', .16) for c in t) for t in (cap_tones or tones)]
    split = max(3, round(top * .5))
    course(p, 0, split, cap, lit, r, offset=r.randrange(8))
    course(p, split, face - 1, cap, lit, r, offset=r.randrange(8) + 5)
    for x in range(w):
        p.put(x, face - 1, mix(joint, '#000000', .25))
    y = face
    for j, height in enumerate(rows):
        shade = [tuple(mix(c, '#22282c', .06 + .09 * j) for c in t) for t in tones]
        course(p, y, y + height - 1, widths, shade, r, offset=r.randrange(12))
        y += height
    for _ in range(mossy):
        moss(p, r.randrange(w), r.choice((1, split, face)), r)
    for _ in range(tufts):
        grass(p, r.randrange(w), h - 2, r, 5, wrap=True)
    p.export(name, tiles=True)


def dry_stone_wall():
    wall('dry-stone-wall', 86, 26, 8, GNEISS, (6, 5, 5), (7, 8, 9, 11, 13), (9, 11, 14), random.Random(41))


def stone_wall():
    wall('stone-wall', 104, 25, 7, PORPHYRY, (6, 6, 4), (8, 9, 11, 13, 15), (12, 15, 18), random.Random(42))


def brick_wall():
    """Fired brick in running bond under a rowlock coping."""
    w, h, r = 104, 26, random.Random(43)
    p = Picture(w, h)
    brick = (('#6a3028', '#9a4c3a', '#c47a5c'), ('#74362a', '#a85a40', '#cc8864'), ('#5e2e2a', '#8a4438', '#b46e58'))
    p.ground_shadow(h - 3, h - 1, .45)
    for y in range(h - 2):
        for x in range(w):
            p.put(x, y, '#8e8074' if y > 7 else '#5a4640')
    for i in range(w // 4):
        block(p, i * 4, 0, i * 4 + 3, 6, [tuple(mix(c, '#e0b89a', .14) for c in t) for t in brick][r.randrange(3)], r, soft=False)
    for x in range(w):
        p.put(x, 6, '#4a2c28')
        p.put(x, 7, '#3a2422')
    for j in range(4):
        for i in range(w // 13 + 1):
            x = i * 13 + (j % 2) * 6
            tone = tuple(mix(c, '#22262a', .05 * j) for c in brick[r.randrange(3)])
            block(p, x, 8 + j * 4, x + 12, 11 + j * 4, tone, r, True, soft=False)
    for _ in range(2):
        moss(p, r.randrange(w), h - 4, r, 7)
    for _ in range(9):
        grass(p, r.randrange(w), h - 2, r, 4, wrap=True)
    p.export('brick-wall', tiles=True)


def concrete_wall():
    """Cast concrete: a pale coping, formwork joints, rain streaks below it."""
    w, h, r = 104, 20, random.Random(44)
    p = Picture(w, h)
    p.ground_shadow(h - 3, h - 1, .45)
    for y in range(h - 2):
        for x in range(w):
            if y < 5:
                col = mix('#b8b4a6', '#a4a094', (y > 2) * .7)
            elif y == 5:
                col = '#55544f'
            else:
                col = mix('#8e8b81', '#6c6a64', (y - 6) / (h - 8))
            p.put(x, y, col)
    for x in range(0, w, 26):
        for y in range(h - 2):
            p.put(x, y, '#7c7a72' if y < 5 else '#5a5954')
            p.put(x + 1, y, '#c8c4b6' if y < 5 else '#9c998e')
        for dx in (6, 19):
            p.put(x + dx, 10, '#4e4d49')
            p.put(x + dx + 1, 11, '#a4a196')
    for _ in range(22):
        x, n = r.randrange(w), r.randint(3, 9)
        for y in range(6, 6 + n):
            p.put(x, y, mix(p.rgb[y, x], '#4a4a44', .3 * (1 - (y - 6) / n) + .08))
    for _ in range(34):
        x, y = r.randrange(w), r.randrange(0, h - 3)
        if y != 5:
            p.put(x, y, mix(p.rgb[y, x], '#5e5c56', .22))
    for _ in range(3):
        moss(p, r.randrange(w), h - 4, r, 8)
    for _ in range(8):
        grass(p, r.randrange(w), h - 2, r, 4, wrap=True)
    p.export('concrete-wall', tiles=True)


def wall_spine(variant):
    """A wall running away from the viewer: mostly its top, a shaded flank on the right, and the face
    of its near end, which the next tile (32 px further south) covers again."""
    w, h = 36, 58
    p, r = Picture(w, h), random.Random(500 + variant)
    start = 9 if variant == 2 else 0
    left, right = 3, 28
    for y in range(start, 46):
        for x in range(left, right + 6):
            p.put(x, min(h - 1, y + (3 if x > right else 0)), '#2c2e2e')
    slab = [tuple(mix(c, '#d8d4c0', .1) for c in t) for t in GNEISS]
    y, j = start, 0
    while y < 45:
        height = (11, 10, 11)[j % 3]
        split = left + (9, 15, 12)[(j + variant) % 3] + r.choice((-1, 0, 1))
        y1 = min(46, y + height)
        block(p, left, y, split, y1 - 1, slab[r.randrange(4)], r)
        block(p, split + 1, y, right, y1 - 1, slab[r.randrange(4)], r)
        flank = tuple(mix(c, '#1c2226', .42) for c in GNEISS[r.randrange(4)])
        block(p, right + 1, y + 3, right + 6, y1 + 2, flank, r)
        y, j = y + height, j + 1
    for x in range(left, right):
        for y in range(46, 56):
            p.put(x, y, '#2c2e2e')
    for y0, y1, cuts in ((46, 50, (3, 12, 20, 28)), (51, 55, (3, 9, 18, 28))):
        for a, b in zip(cuts, cuts[1:]):
            block(p, a, y0, b - 1, y1, tuple(mix(c, '#22282c', .16) for c in GNEISS[r.randrange(4)]), r)
    for x, y in ((9, 20), (24, 36)) if variant == 0 else ((20, 28), (6, 8)) if variant == 1 else ((13, 12), (22, 30)):
        moss(p, x, y, r, 16, wrap=False)
    p.dim[50:57, 5:35] = .4
    p.export(f'wall-spine-{variant}')


# --- Fences -------------------------------------------------------------------------------------

# Larch weathers from brown to silver; split wood keeps a warm heart.
SILVER = ('#4a443e', '#857b6c', '#b5aa94')
BROWN = ('#46331f', '#7c5c3c', '#a98658')
HONEY = ('#4e3822', '#8a6844', '#b8946a')
BARK = ('#33271d', '#5e4a36', '#8a7152')


def pole(c, x0, y0, x1, y1, w, tones, r, grain=2):
    """A round or split pole: lit along its upper side, shaded below, a few cracks."""
    dark, body, light = tones
    a = math.atan2(y1 - y0, x1 - x0)
    nx, ny = -math.sin(a), math.cos(a)
    if ny < 0 or (abs(ny) < 1e-6 and nx < 0):
        nx, ny = -nx, -ny
    to_hex = lambda v: '#%02x%02x%02x' % tuple(int(i) for i in v)
    c.line([(x0, y0), (x1, y1)], w, body)
    c.line([(x0 + nx * w * .34, y0 + ny * w * .34), (x1 + nx * w * .34, y1 + ny * w * .34)], w * .36, dark)
    c.line([(x0 - nx * w * .32, y0 - ny * w * .32), (x1 - nx * w * .32, y1 - ny * w * .32)], w * .36, light)
    for _ in range(grain):
        t = r.uniform(.05, .75)
        c.line([(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t), (x0 + (x1 - x0) * (t + .16), y0 + (y1 - y0) * (t + .16))], .5,
               to_hex(mix(body, dark, .6)))


def post(c, x, top, bottom, w, tones, r, point=True):
    dark, body, light = tones
    half = w / 2
    peak = top - half * .9 if point else top
    c.poly([(x - half, bottom), (x - half, top), (x, peak), (x + half, top), (x + half, bottom)], hexc(body))
    c.poly([(x - half, bottom), (x - half, top), (x - half * .3, top - (half * .6 if point else 0)), (x - half * .3, bottom)], hexc(light))
    c.poly([(x + half * .4, bottom), (x + half * .4, top - (half * .5 if point else 0)), (x + half, top), (x + half, bottom)], hexc(dark))
    if not point:
        c.poly([(x - half, top - 1.2), (x + half, top - 1.2), (x + half, top), (x - half, top)], hexc(light))
    for _ in range(2):
        y = r.uniform(top + 3, bottom - 6)
        c.line([(x + r.uniform(-.4, .4), y), (x, y + r.uniform(2, 5))], .5, dark)


def fence(name, w, h, draw, tufts=10):
    """One bay on the ground. draw paints a supersampled canvas; bays join left and right."""
    c, r = Canvas(w, h), random.Random(sum(map(ord, name)))
    draw(c, r)
    p = Picture(w, h)
    p.ground_shadow(h - 3, h - 1, .3)
    p.lay(c)
    for _ in range(tufts):
        grass(p, r.randrange(w), h - 2, r, 5, wrap=True)
    p.export(name, tiles=True)


def larch_fence():
    """Schrägzaun: split poles all leaning the same way, held between two rails on paired posts."""
    def draw(c, r):
        for y in (9.5, 22):
            pole(c, -3, y - .4, 67, y - .4, 2.2, SILVER, r, 3)
        for i in range(-2, 9):
            x = i * 8 + 1
            pole(c, x, 29.5, x + 15, 3, 2.3, (HONEY, SILVER, BROWN, HONEY)[i % 4], r)
        pole(c, -3, 13, 67, 13, 1.8, BROWN, r, 3)
        for x in (6, 38):
            post(c, x, 4.5, 31, 4, BARK, r)
            for y in (10.5, 22):
                c.line([(x - 2.4, y + .8), (x + 2.4, y - .4)], 1.1, '#b8a468')
    fence('larch-fence', 64, 32, draw)


def ring_fence():
    """Stangenzaun mit Zaunringen: long poles between pairs of posts, bound by rings of twisted
    willow withies, no nail or wire in it."""
    def draw(c, r):
        for x in (6, 38):
            post(c, x + 3.4, 6, 35, 2.6, BARK, r)
        for k, y in enumerate((12, 20, 28)):
            for x0 in (-28, 4, 36):
                pole(c, x0, y + 1.4, x0 + 37, y - 1.4, 2.8, (SILVER, BROWN)[(x0 // 32 + k) % 2], r, 3)
        for x in (6, 38):
            post(c, x, 5, 35, 3, BARK, r)
            for y in (12, 20, 28):
                for t in range(3):
                    c.line([(x - 2, y - 2 + t * 1.7), (x + 5.4, y - 1.4 + t * 1.7)], 1, ('#8e7c48', '#c0ac6c', '#a08c54')[t])
    fence('ring-fence', 64, 36, draw)


def spelten_fence():
    """Geflochtener Speltenzaun: split larch laths woven through upright stakes, tight enough to keep
    hens and deer out of the farm garden."""
    def draw(c, r):
        step = 64 / 7
        rows = [8 + j * 3.9 for j in range(7)]
        tones = [(SILVER, SILVER, BROWN, SILVER, HONEY, SILVER, BROWN)[j] for j in range(7)]
        for i in range(8):
            post(c, i * step + 3, 3.5, 34, 2.6, BARK, r)
        for j, y in enumerate(rows):
            dark, body, light = tones[j]
            for i in range(-1, 8):
                front = (i + j) % 2 == 0
                xa, xb = i * step + 3 - step / 2, i * step + 3 + step / 2
                if front:
                    c.poly([(xa, y - 1), (xa + 1.5, y - 1.8), (xb - 1.5, y - 1.8), (xb, y - 1), (xb, y + 1.4), (xa, y + 1.4)], hexc(body))
                    c.line([(xa + 1, y - 1.2), (xb - 1, y - 1.2)], .9, light)
                    c.line([(xa, y + 1.5), (xb, y + 1.5)], .7, dark)
                else:
                    x = i * step + 3
                    for a, b in ((xa, x - 1.3), (x + 1.3, xb)):
                        c.poly([(a, y - .9), (b, y - .9), (b, y + 1.4), (a, y + 1.4)], hexc('#%02x%02x%02x' % tuple(int(v) for v in mix(body, dark, .45))))
    fence('spelten-fence', 64, 36, draw, 12)


def cross_fence():
    """Kreuzzaun: two split poles crossing in every bay, under a top rail on stout posts."""
    def draw(c, r):
        for x0 in (2, 34):
            pole(c, x0 + 1, 28, x0 + 31, 9, 2.6, BROWN, r)
            pole(c, x0 + 1, 9, x0 + 31, 28, 2.6, SILVER, r)
            c.disc(x0 + 16, 18.5, 1, '#3a3028')
        pole(c, -3, 6.4, 67, 6.4, 3.2, SILVER, r, 5)
        for x in (2, 34, 66):
            post(c, x, 4, 31, 4, BARK, r)
    fence('cross-fence', 64, 32, draw)


def picket_fence():
    """Staketenzaun: pointed laths nailed to two rails, unpainted larch gone silver."""
    def draw(c, r):
        for y in (11, 22):
            pole(c, -3, y, 67, y, 2.4, BROWN, r, 4)
        for i in range(8):
            post(c, 4 + i * 8, 5 + r.uniform(-.5, .5), 28.5, 4.6, (SILVER, SILVER, BROWN, SILVER, HONEY)[r.randrange(5)], r)
            for y in (11, 22):
                c.disc(4 + i * 8, y, .5, '#33302c')
    fence('picket-fence', 64, 30, draw, 12)


def wooden_fence():
    """A garden fence of broad boards between square posts, nail heads and all."""
    def draw(c, r):
        for y in (11.5, 25):
            pole(c, -3, y, 107, y, 3.2, BARK, r, 6)
        for i in range(8):
            if i % 4 == 0:
                post(c, i * 13 + 6.5, 3, 32, 7, BROWN, r, point=False)
            else:
                post(c, i * 13 + 6.5, 6 + r.uniform(-.7, .7), 30.5, 8, (SILVER, BROWN, SILVER)[r.randrange(3)], r)
                for y in (11.5, 25):
                    c.disc(i * 13 + 6.5, y, .55, '#33302c')
    fence('wooden-fence', 104, 33, draw, 14)


def hedgehog_gap():
    """The 13-cm way through a dry stone wall: a dark crawlway under a larch lintel."""
    w, h, r = 44, 28, random.Random(45)
    p = Picture(w, h)
    p.shadow(22, 25, 21, 3)
    p.bar(3, 1, 41, 25, '#2e302f')
    lit = [tuple(mix(c, '#d8d4c0', .16) for c in t) for t in GNEISS]
    for y0, y1, cuts in ((1, 4, (3, 13, 25, 34, 42)), (5, 8, (3, 9, 20, 31, 42))):
        for a, b in zip(cuts, cuts[1:]):
            block(p, a, y0, b - 1, y1, lit[r.randrange(4)], r)
    for y0, y1, left, right in ((9, 14, (3, 11), (33, 42)), (15, 19, (3, 7, 13), (31, 36, 42)), (20, 25, (3, 13), (31, 42))):
        for cuts in (left, right):
            for a, b in zip(cuts, cuts[1:]):
                block(p, a, y0, b - 1, y1, tuple(mix(c, '#22282c', .1) for c in GNEISS[r.randrange(4)]), r)
    for y in range(13, 26):
        for x in range(13, 31):
            if (x in (13, 30)) and y < 15:
                continue
            p.put(x, y, mix('#0c1412', '#26342a', max(0, (y - 19) / 9)))
    for j, t in enumerate((.95, .55, .3, 0)):
        for x in range(10, 34):
            p.put(x, 9 + j, mix(BROWN[0], BROWN[2], t if (x * 7) % 11 else t * .5))
    moss(p, 8, 4, r, 9, False)
    moss(p, 35, 8, r, 8, False)
    foot(p, 3, 12, 25, r, dense=.4)
    foot(p, 31, 39, 25, r, dense=.4)
    p.export('hedgehog-gap')


def stoney_gate():
    """A yard gate of upright larch boards: strap hinges, a brace, a brass padlock worth cracking."""
    c, r = Canvas(34, 44), random.Random(46)
    for i in range(6):
        post(c, 6.5 + i * 4.2, 5 + (2.6, 1.2, .2, .4, 1.4, 2.8)[i], 40, 4, (BROWN, SILVER, BROWN, BROWN, SILVER, BROWN)[i], r, point=False)
    pole(c, 5, 34, 29, 15, 3, HONEY, r)
    for y in (13, 34):
        pole(c, 4, y, 30, y, 3.4, BROWN, r)
        c.line([(3.4, y), (15, y)], 2, '#1e2226')
        c.line([(3.4, y - .5), (15, y - .5)], .8, '#77828a')
        for x in (6, 11):
            c.disc(x, y, .7, '#b0bac0')
    c.line([(19, 20), (30, 20)], 2, '#3a4248')
    c.line([(21.6, 25), (21.6, 21.6), (23, 20.2), (25, 20.2), (26.4, 21.6), (26.4, 25)], 1.3, '#aab4ba')
    c.poly([(18.8, 24), (29.2, 24), (29, 32), (19, 32)], hexc('#7a5418'))
    c.poly([(19.6, 24.6), (28.4, 24.6), (28.2, 31), (19.8, 31)], hexc('#c4963a'))
    c.poly([(19.6, 24.6), (28.4, 24.6), (28.4, 26.4), (19.6, 26.4)], hexc('#ecd08a'))
    c.disc(24, 27.8, 1.1, '#2a1c0c')
    c.line([(24, 27.8), (24, 30)], 1, '#2a1c0c')
    p = Picture(34, 44)
    p.shadow(18, 41, 16, 2.6)
    p.lay(c)
    foot(p, 4, 28, 41, r, dense=.3)
    p.export('stoney-gate')


def larch_post_v():
    """The fence running away from the viewer: seen along its length, only the rails' upper edges show
    between the paired posts. Tiles from north to south."""
    w, h, r = 18, 44, random.Random(77)
    p = Picture(w, h)
    p.dim[:, 8:15] = .3
    rail = [hexc(t) for t in SILVER]
    for y in range(h):
        # Three rails one above the other, a pixel or two apart to the eye.
        for x, col in ((6, mix(rail[1], rail[2], .7)), (7, rail[2]), (8, rail[1]), (9, rail[0]),
                       (10, mix(hexc(BROWN[1]), hexc(BROWN[0]), .3)), (11, hexc(BROWN[0]))):
            p.put(x, y, col)
        if r.random() < .2:
            p.put(r.choice((7, 8)), y, mix(rail[1], rail[0], .4))
    for y0 in (3, 25):
        # A post on either side of the rails, the withy that ties them, and the shade it throws.
        for x, tones, lift in ((11, BARK, 0), (2, BARK, 1)):
            dark, body, light = (hexc(t) for t in tones)
            top, foot_y = y0 + lift, y0 + 12 + lift
            for y in range(top, foot_y):
                for i, col in enumerate((light, body, body, dark)):
                    p.put(x + i, y, mix(col, dark, max(0, (y - top) / 15 - .3)))
            for i in range(4):
                p.put(x + i, top, mix(light, '#e0d0a8', .35))
            p.put(x, top, dark)
            p.put(x + 3, top, dark)
            p.put(x + 1, top + r.randint(4, 9), dark)
        for x in range(5, 12):
            p.put(x, y0 + 5, '#c0ac6c')
            p.put(x, y0 + 6, '#86744a')
        for x in (1, 11):
            grass(p, x + r.randint(0, 2), y0 + 13, r, 4)
    W, H = w + 2, h + 2
    p.export('larch-post-v')
    # Rails run on through the ends: no outline across them.
    im = Image.open(OUT / 'larch-post-v.png').convert('RGBA')
    a = np.array(im)
    a[0, 7:13], a[H - 1, 7:13] = a[1, 7:13], a[H - 2, 7:13]
    Image.fromarray(a).save(OUT / 'larch-post-v.png')
    assert a.shape[:2] == (H, W)


BORDERS = {
    **{name: (lambda n=name: wild_hedge(n)) for name in HEDGES},
    'spindle-bush': lambda: single_shrub('spindle-bush', 'spindle', 46, 62, 62, 72),
    'dog-rose': lambda: single_shrub('dog-rose', 'dogrose', 50, 44, 66, 54),
    'elder-bush': lambda: single_shrub('elder-bush', 'elder', 54, 72, 70, 82),
    'bramble-bush': bramble_bush,
    'hazel-bush': hazel_bush,
    'hazel-young': lambda: hazel_bush('hazel-young', 46, 46, 5, 33),
    'hedgerow': hedgerow,
    **{f'hedge-front-{v}': (lambda v=v: hedge_tile(v, True)) for v in range(3)},
    **{f'hedge-crown-{v}': (lambda v=v: hedge_tile(v, False)) for v in range(3)},
    'dry-stone-wall': dry_stone_wall,
    'stone-wall': stone_wall,
    'brick-wall': brick_wall,
    'concrete-wall': concrete_wall,
    **{f'wall-spine-{v}': (lambda v=v: wall_spine(v)) for v in range(3)},
    'larch-fence': larch_fence,
    'ring-fence': ring_fence,
    'spelten-fence': spelten_fence,
    'cross-fence': cross_fence,
    'picket-fence': picket_fence,
    'wooden-fence': wooden_fence,
    'larch-post-v': larch_post_v,
    'hedgehog-gap': hedgehog_gap,
    'stoney-gate': stoney_gate,
}

if __name__ == '__main__':
    for wanted in sys.argv[1:] or BORDERS:
        BORDERS[wanted]()
