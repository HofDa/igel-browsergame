"""The vineyards: South Tyrol's red and white cultivars, on the Pergl and on wires.

Run: uv run --with pillow --with numpy python tools/art/make_vineyard.py [name ...]

- vernatsch: a single painted Pergl of Vernatsch, the plant to be discovered
- pergola-row: one bay of Vernatsch (red): big loose bunches, leaves turning yellow and orange
- pergola-weissburgunder: one bay of Weißburgunder (white): small green-gold bunches, yellowing leaves
- vine-row-lagrein: one bay of Lagrein (red) on wires: blue-black bunches, leaves turning crimson
- vine-row-kerner: one bay of Kerner (white) on wires: green-gold bunches, the vine of the Eisack slopes
- vine-row-traminer: one bay of Gewürztraminer (white wine from coppery pink berries), from Tramin
- grape-tub, grape-tub-white: a Bottich of picked grapes
- vernatsch-grape, weissburgunder-grape: a bunch to eat
The bays tile seamlessly from left to right.
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_borders import BARK, BROWN, SILVER, Picture, foot, grass, mix, pole, post  # noqa: E402
from make_flowers import Canvas  # noqa: E402

# Five-lobed leaves, a few pixels wide. 3 a vein in the light, 2 lit, 1 leaf, 0 its shaded side.
LEAVES = (
    ('..2.2..', '.22221.', '2223211', '.123110', '2113110', '.11.10.', '...1...'),
    ('.2..2.', '222211', '123221', '.12311', '211310', '.1..0.'),
    ('..22..', '2.2211', '222311', '.12310', '113110', '..10..'),
    ('.22.', '2231', '1311', '1.10'),
    ('.2.2.', '22321', '12311', '.1310', '..1..'),
)

# Per cultivar: its autumn leaves (dark to light, with a weight each) and its berries (dark, body, light, glint).
WINES = {
    'vernatsch': dict(leaves=((5, ('#232c1c', '#3c4a26', '#5c6c32', '#829044', '#a8b05e', '#c8c882')),
                              (4, ('#3a3218', '#5e5020', '#8a742c', '#b2983e', '#cfb75a', '#e4d284')),
                              (2, ('#3e2416', '#683a1e', '#965628', '#bc7638', '#d49850', '#e6ba78'))),
                      berries=('#2e1428', '#5e2844', '#8e4a66', '#d49cae'), bunch=(9, 14)),
    'weissburgunder': dict(leaves=((5, ('#222e1c', '#3a4c26', '#5a6e32', '#7e9246', '#a4b262', '#c6ca88')),
                                   (4, ('#38341a', '#5a5422', '#867c30', '#b0a244', '#cebe62', '#e4d88c'))),
                           berries=('#4a5220', '#8a9438', '#bcc05c', '#f0eeb0'), bunch=(7, 10)),
    'lagrein': dict(leaves=((4, ('#1c281e', '#2e4028', '#475a32', '#687a40', '#8c9a56', '#b0b678')),
                            (5, ('#30161a', '#521f22', '#7a2e2a', '#a04636', '#bc684a', '#d29470'))),
                    berries=('#141222', '#2a2a48', '#48507c', '#a2aed0'), bunch=(7, 11)),
    'kerner': dict(leaves=((3, ('#222e1c', '#3a4c26', '#5a6e32', '#7e9246', '#a4b262', '#c6ca88')),
                           (5, ('#3a341a', '#605620', '#90802e', '#baa442', '#d6c260', '#eadc8c'))),
                   berries=('#4a5a2c', '#8ca04c', '#bccb78', '#f2f6c6'), bunch=(6, 10)),
    'traminer': dict(leaves=((5, ('#263020', '#40502a', '#627236', '#88964a', '#aeb666', '#ccce8a')),
                             (3, ('#3e3018', '#644c20', '#92702e', '#ba9442', '#d4b460', '#e6d08a'))),
                     berries=('#5a2a24', '#a05c48', '#cc8a6c', '#f4cca8'), bunch=(5, 8)),
}


def put_leaf(p, x, y, r, wine, tone, wrap=True):
    weights = [w for w, _ in WINES[wine]['leaves']]
    ramp = r.choices([c for _, c in WINES[wine]['leaves']], weights)[0]
    art = r.choice(LEAVES)
    if r.random() < .5:
        art = tuple(row[::-1] for row in art)
    w, h = len(art[0]), len(art)
    cells = {(i, j): int(ch) for j, row in enumerate(art) for i, ch in enumerate(row) if ch != '.'}
    # A shaded rim under the leaf sets it off from the one it lies on.
    for i, j in cells:
        if (i, j + 1) not in cells:
            p.put(x - w // 2 + i, y - h // 2 + j + 1, ramp[max(0, tone - 2)], wrap)
    for (i, j), level in cells.items():
        p.put(x - w // 2 + i, y - h // 2 + j, ramp[max(0, min(5, tone + level - 1))], wrap)


def bunch(p, x, y, r, wine, shade=0., wrap=True):
    """Hangs from (x, y): shoulders, then narrower to the tip. Each berry has its own light and shade."""
    dark, body, light, glint = (mix(c, '#161a1c', shade) for c in WINES[wine]['berries'])
    w, h = WINES[wine]['bunch']
    p.put(x, y - 1, '#6a5a34', wrap)
    p.put(x, y, '#6a5a34', wrap)
    rows = h // 2
    for j in range(rows):
        t = j / max(1, rows - 1)
        half = w / 2 * (.72 if j == 0 else 1 - .82 * max(0, t - .18) ** 1.15)
        # Every other row is one berry wider or narrower, so the berries sit in the gaps of the row above.
        n = max(1, round(half))
        if (n + j) % 2 == (rows - 1) % 2:
            n = n - 1 if n > 2 else n + 1 if j < rows - 1 else n
        for k in range(n):
            bx = x + (k * 2 - n + 1) - (j % 3 == 1 and r.random() < .3)
            by = y + 1 + j * 2
            lit = k < n / 2 and j < rows * .8
            for dx, dy, c in ((0, 0, glint if lit and r.random() < .55 else light if k < n - 1 else body), (1, 0, body), (0, 1, body), (1, 1, mix(dark, body, .25))):
                p.put(bx + dx, by + dy, c, wrap)


def canopy(p, wine, r, y0, y1, x0=0, x1=None, wrap=True, bulge=2., step=5.6, thin=0.):
    """Leaves laid like tiles from the ridge (y0) to the eaves (y1), light above, shade below."""
    x1 = p.w if x1 is None else x1
    y, row = y0, 0
    while y <= y1:
        t = (y - y0) / max(1, y1 - y0)
        n = max(1, round((x1 - x0) / step))
        for i in range(n):
            x = x0 + (i + .5 * (row % 2)) * (x1 - x0) / n + r.uniform(-1.3, 1.3)
            if r.random() < thin * t:
                continue
            wave = math.sin((x - x0) / (x1 - x0) * math.tau * 2 + 1) * bulge * (1 - t)
            tone = round(3.3 - 2.1 * t + r.uniform(-.6, .6))
            put_leaf(p, round(x), round(y + wave + r.uniform(-1, 1)), r, wine, max(1, min(4, tone)), wrap)
        y += 3.6
        row += 1


def trunk(c, x, foot_y, top, sway, r):
    """An old vine: thick, twisted, its bark in strips."""
    path = [(x, foot_y), (x + sway * .8, foot_y - (foot_y - top) * .3), (x - sway * .5, foot_y - (foot_y - top) * .62), (x + sway, top)]
    c.line(path, 3.8, BARK[0])
    c.line([(a - .3, b) for a, b in path], 2.5, BARK[1])
    c.line([(a - .9, b) for a, b in path], .9, BARK[2])
    c.disc(x, foot_y - 1, 2.6, BARK[0])
    c.disc(x - .4, foot_y - 1.6, 1.7, BARK[1])


def pergola(name, wine, w, seed, tiles=True):
    """The Pergl from the front: a sloping roof of laths grown over with vines, carried by two rows of
    posts, the bunches hanging under it in the shade."""
    h, r = 79, random.Random(seed)
    p, c = Picture(w, h), Canvas(w, h)
    if tiles:
        p.dim[70:77] = .34
        p.dim[77:78] = .18
    else:
        p.shadow(w / 2, 73, w / 2 - 1, 5.4, .36)
    bays = [0] if tiles else [2, w - 13]
    # The back posts, further up the slope and in the shade of the roof.
    for x in bays:
        post(c, x + 26 if tiles else x + (12 if x < w / 2 else -4), 36, 66, 3, ('#2c2620', '#4c4336', '#665a48'), r)
    for x in range(-1, w // 30 + 1):
        pole(c, x * 30 + 14, 42, x * 30 + 22, 28, 2.2, BROWN, r)
    pole(c, *((-4, 41, w + 4, 41) if tiles else (3, 41, w - 3, 41)), 3.6, BROWN, r, 6)
    for x in bays:
        post(c, x + 6, 34, 76, 5, BROWN, r, point=False)
        pole(c, x + 7, 54, x + (17 if x < w / 2 else -3), 42, 2.4, BROWN, r)
    for i, x in enumerate([x + 15 for x in bays] + ([58] if tiles else [w // 2])):
        trunk(c, x + (0 if tiles or i != 1 else -14), 75, 38, (-2.4, 2.6, -2)[i % 3], r)
    p.lay(c)
    lo, hi = (0, w) if tiles else (9, w - 9)
    # In the shade right under the roof.
    for x in range(lo, hi):
        for y in range(28, 41 + round(1.5 * math.sin(x * .9))):
            p.put(x, y, '#1c2418' if (x * 3 + y * 5) % 7 else '#2c3620')
    n = round((hi - lo) / (15 if wine == 'vernatsch' else 13))
    for i in range(n):
        x = lo + (i + .5) * (hi - lo) / n + r.uniform(-2.5, 2.5)
        if r.random() < .82:
            bunch(p, round(x), 39 + r.randint(-1, 3), r, wine, .1 * (i % 2), tiles)
    canopy(p, wine, r, 11, 37, lo, hi, tiles, thin=.25)
    # Shoots that got away over the ridge and one or two hanging down.
    for _ in range(3):
        x = r.uniform(lo + 6, hi - 6)
        for j in range(r.randint(4, 7)):
            p.put(x + j * .5, 9 - j, '#7a6a3a', tiles)
        put_leaf(p, round(x + 2), 9, r, wine, 3, tiles)
    for _ in range(w // 9):
        grass(p, r.randrange(4, w - 4), 77, r, 5, wrap=tiles)
    foot(p, 4, w - 6, 76, r, dense=.05)
    p.export(name, tiles=tiles)


def vine_row(name, wine, seed):
    """Vines on wires (Guyot): one arm along the lowest wire, a wall of leaves above it, the bunches
    all at the same height where the pickers find them."""
    w, h, r = 72, 56, random.Random(seed)
    p, c = Picture(w, h), Canvas(w, h)
    p.dim[49:54] = .34
    p.dim[54:55] = .18
    for y in (12, 20, 28, 36):
        c.line([(-2, y), (w + 2, y)], 1, '#8c9290')
    post(c, 4, 5, 53, 3.6, SILVER, r, point=False)
    for i, x in enumerate((15, 34, 53)):
        trunk(c, x, 53, 37, (1.6, -1.8, 1.2)[i], r)
        c.line([(x + 1, 38), (x + 5, 35.6), (x + 15, 36)], 1.8, BARK[1])
        for k in range(4):
            c.line([(x + k * 4, 36), (x + k * 4 + r.uniform(-1, 1), 12)], .9, '#7c6038')
    p.lay(c)
    for x in range(w):
        for y in range(13, 32 + round(1.5 * math.sin(x * 1.1))):
            if (x * 5 + y * 3) % 11:
                p.put(x, y, WINES[wine]['leaves'][0][1][0])
    canopy(p, wine, r, 10, 31, bulge=1.5, thin=.3)
    for i in range(8):
        x = 4 + i * w / 8 + r.uniform(-2, 2)
        if r.random() < .85:
            bunch(p, round(x), 31 + r.randint(0, 3), r, wine)
    for x in (9, 27, 44, 62):
        put_leaf(p, x + r.randint(-3, 3), 33 + r.randint(-1, 1), r, wine, 2)
    # The post head and the shoots stand out above the leaves.
    for x in (22, 41, 60):
        for j in range(r.randint(3, 6)):
            p.put(x + j * .4, 8 - j, '#7a6a3a')
        put_leaf(p, x + 1, 8, r, wine, 3)
    for y in range(3, 14):
        for i, col in enumerate((SILVER[2], SILVER[1], SILVER[1], SILVER[0])):
            p.put(2 + i, y, col if y > 3 else SILVER[2])
    for _ in range(11):
        grass(p, r.randrange(w), 54, r, 5, wrap=True)
    p.export(name, tiles=True)


def tub(name, wine, seed):
    """A Bottich of picked grapes: tapering staves, iron hoops, a few golden leaves on top."""
    w, h, r = 48, 36, random.Random(seed)
    p = Picture(w, h)
    p.shadow(25, 32.5, 21, 3)
    for y in range(12, 34):
        half = 18 - (y - 12) * .16
        for x in range(w):
            u = (x + .5 - 24) / half
            if abs(u) > 1 or y > 31 + 2 * math.sqrt(max(0, 1 - u * u)):
                continue
            stave = math.asin(max(-1, min(1, u))) * 3.6
            k, f = math.floor(stave), stave - math.floor(stave)
            tone = .74 - .5 * abs(u + .35) + ((k * 7) % 5 - 2) * .05
            col = mix(BROWN[0], '#b8905e', max(0, min(1, tone)))
            if f < .16:
                col = mix(col, '#22180e', .5)
            if y in (16, 17, 27, 28):
                col = mix('#33383c', '#98a2a6', max(0, .8 - abs(u + .4)) * (1 if y % 2 == 0 else .55))
            p.put(x, y, col)
    for y in range(5, 15):
        for x in range(w):
            if ((x + .5 - 24) / 18) ** 2 + ((y - 11) / 4.2) ** 2 < 1:
                p.put(x, y, WINES[wine]['berries'][0])
    dark, body, light, glint = WINES[wine]['berries']
    # Heaped berries, back to front.
    for j in range(6):
        for i in range(18):
            x, y = 7 + i * 2 + (j % 2) + r.choice((0, 0, 1)), 5 + j * 1.6 + abs(i - 8.5) * .22
            if ((x - 23.5) / 17) ** 2 > 1:
                continue
            for dx, dy, col in ((0, 0, glint if r.random() < .24 else light), (1, 0, body), (0, 1, body), (1, 1, dark)):
                p.put(x + dx, y + dy, col)
    for x in range(6, 42):
        # The front rim holds them in.
        y = 11.5 + 3.4 * math.sqrt(max(0, 1 - ((x + .5 - 24) / 18) ** 2))
        p.put(x, y, mix('#c8a070', '#7a5a38', abs(x - 18) / 26))
        p.put(x, y + 1, '#4a341e')
    put_leaf(p, 35, 7, r, wine, 4, False)
    put_leaf(p, 14, 6, r, wine, 3, False)
    foot(p, 6, 40, 34, r, dense=.12)
    p.export(name)


def grapes(name, wine, seed):
    """A bunch to eat, larger than life so it can be found in the grass."""
    p, r = Picture(20, 24), random.Random(seed)
    dark, body, light, glint = WINES[wine]['berries']
    for x in range(6, 14):
        p.put(x, 1, '#8a6a3c')
    for y in range(1, 6):
        p.put(10, y, '#6e5230')
        p.put(9, y, '#a07c48')
    ball = ('.bb.', 'blbb', 'bbbd', '.dd.')
    tone = {'b': body, 'l': light, 'd': dark}
    for y, xs in ((5, (4, 8, 12)), (8, (2, 6, 10, 14)), (11, (4, 8, 12)), (14, (5, 9, 12)), (17, (7, 10)), (19, (8,))):
        for x in xs:
            for j, row in enumerate(ball):
                for i, ch in enumerate(row):
                    if ch != '.':
                        p.put(x + i, y + j, mix(tone[ch], dark, .25 if x > 11 else 0))
            p.put(x + 1, y + 1, glint)
    put_leaf(p, 15, 4, r, wine, 4, False)
    p.export(name)


VINEYARD = {
    'vernatsch': lambda: pergola('vernatsch', 'vernatsch', 126, 21, tiles=False),
    'pergola-row': lambda: pergola('pergola-row', 'vernatsch', 89, 22),
    'pergola-weissburgunder': lambda: pergola('pergola-weissburgunder', 'weissburgunder', 89, 23),
    'vine-row-lagrein': lambda: vine_row('vine-row-lagrein', 'lagrein', 24),
    'vine-row-kerner': lambda: vine_row('vine-row-kerner', 'kerner', 25),
    'vine-row-traminer': lambda: vine_row('vine-row-traminer', 'traminer', 26),
    'grape-tub': lambda: tub('grape-tub', 'vernatsch', 27),
    'grape-tub-white': lambda: tub('grape-tub-white', 'weissburgunder', 28),
    'vernatsch-grape': lambda: grapes('vernatsch-grape', 'vernatsch', 29),
    'weissburgunder-grape': lambda: grapes('weissburgunder-grape', 'weissburgunder', 30),
}

if __name__ == '__main__':
    for wanted in sys.argv[1:] or VINEYARD:
        VINEYARD[wanted]()
