"""Everyday things in yards, gardens and ponds, redrawn with the lit volumes of pixelform and the
timber kit of make_landmarks. Sizes match the first drawings, so nothing in the game moves.

Run: uv run --with pillow --with numpy python tools/art/make_yard_props.py [name ...]
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_flowers import OUT, Canvas, hexc  # noqa: E402
from make_landmarks import dabs, finish, leaf, mix, planks, pole, qpt, qsub, rect, ring, staves, stone  # noqa: E402
from pixelform import Sprite, curve, wobble  # noqa: E402

PINE = ('#5a3818', '#a87440', '#dcae70')
PINE_SIDE = ('#3c2410', '#7c5028', '#a87640')
OAK = ('#3d2412', '#7a4c26', '#b07c48')
IRON = ('#1c2024', '#40484e', '#8a969e')
BARK = ('#2a1a0e', '#523620', '#7e5a38', '#a67e52')
CUT = ('#7a5228', '#b88850', '#e0b87c', '#f4d8a0')
MOSS = ('#2a481a', '#4c7a28', '#7eac40', '#b4d464')


def moss(s, spots, seed=1):
    """Moss cushions: lumpy pads of three greens."""
    for i, (x, y, rx) in enumerate(spots):
        s.shade(s.mask().poly(wobble(x, y, rx, rx * .55, .14, seed + i)), MOSS, radius=1.8, texture=.14)


def crate():
    c = Canvas(30, 28)
    r = random.Random(31)
    front, top, side = [(1, 8), (22, 8), (22, 27), (1, 27)], [(7, 2), (28, 2), (22, 8), (1, 8)], [(22, 8), (28, 2), (28, 21), (22, 27)]
    planks(c, front, 4, PINE, r, vertical=False)
    planks(c, side, 4, PINE_SIDE, r, vertical=False)
    planks(c, top, 3, ('#7a5028', '#cc9858', '#f4cc90'), r, vertical=False)
    # Frame battens with nail heads.
    for q, t in ((front, ('#7a4e24', '#c08a4c', '#e8bc80')), (side, ('#4c2e14', '#8c5c30', '#b07c44'))):
        for box in (qsub(q, 0, 0, .15, 1), qsub(q, .85, 0, 1, 1), qsub(q, 0, 0, 1, .16), qsub(q, 0, .84, 1, 1)):
            c.poly(box, hexc(t[1]))
        c.line([qpt(q, .14, .86), qpt(q, .86, .14)], 2.4, t[0])
        c.line([qpt(q, .14, .84), qpt(q, .86, .12)], 1.5, t[1])
        c.line([qpt(q, .01, .02), qpt(q, .99, .02)], .8, t[2])
        c.line([qpt(q, .15, .17), qpt(q, .15, .83)], .6, t[0])
        for u in (.075, .925):
            for v in (.08, .92):
                x, y = qpt(q, u, v)
                c.disc(x, y, .7, '#33281e')
    finish(c, 'crate')


def hollow_log():
    s = Sprite(84, 34, seed=32)
    s.paint(s.mask().ellipse(44, 31, 38, 2.4), '#26281e')
    body = s.shade(s.mask().poly([(14, 5)] + curve((14, 5), (44, 2), (76, 5)) + curve((82, 10), (83, 24), (76, 30)) + curve((44, 32), (30, 31), (14, 31))), BARK, radius=6.5, texture=.1)
    for k in range(11):  # furrows running along the bark
        y = 7 + k * 2.2
        x = 18 + s.r.random() * 8
        while x < 76:
            w = s.r.uniform(5, 13)
            s.paint(s.mask().line([(x, y + s.r.uniform(-.7, .7)), (x + w, y + s.r.uniform(-.7, .7))], .8).get() & body, BARK[0])
            s.paint(s.mask().line([(x + 1, y + 1.2), (x + w - 2, y + 1.2)], .5).get() & body, BARK[3] if y < 18 else BARK[2])
            x += w + s.r.uniform(2, 6)
    # A sawn-off branch and the closed far end.
    s.shade(s.mask().taper([(60, 9), (65, 2)], 5, 4), BARK, radius=1.8)
    s.paint(s.mask().ellipse(65.4, 2, 2, 1.3), CUT[2])
    s.shade(s.mask().ellipse(78.6, 17.4, 4, 12.2), CUT, radius=2.6)
    for k in (.7, .4):
        s.paint(s.mask().ellipse(78.6, 17.4, 4 * k, 12 * k).ellipse(78.6, 17.4, 4 * k - .8, 12 * k - 1, on=False), CUT[1])
    # The open end: broken rim, dark inside, a little litter for a bed.
    s.shade(s.mask().poly(wobble(14, 18, 11.6, 13.4, .035, 7)), CUT, radius=2.6, bias=-.05)
    s.paint(s.mask().poly(wobble(14.8, 18.4, 8.6, 10.4, .03, 8)), '#3a2414')
    s.paint(s.mask().ellipse(16, 18, 7, 9), '#140c08')
    for k in range(9):
        x = 9 + k * 1.3
        s.shade(s.mask().ellipse(x, 26.4 + s.r.uniform(-1, 1), 2, 1.1), s.r.choice((('#7a2e12', '#b8501c', '#e89a4a'), ('#8a5a14', '#c99a2a', '#f0cc5a'))), radius=1.)
    # Bracket fungi and moss.
    for x, y, w in ((38, 19, 5), (44, 23, 4), (36, 25, 3.4)):
        s.shade(s.mask().poly([(x - w, y)] + curve((x - w, y), (x, y - w * .9), (x + w, y)) + curve((x + w, y + 1), (x, y + 2.6), (x - w, y + 1))), ('#8a4c18', '#d88c3c', '#f8d08c'), radius=1.4)
        s.paint(s.mask().line([(x - w + 1, y + 1.2), (x + w - 1, y + 1.2)], .7), '#fff0d0')
    moss(s, ((26, 5, 6), (36, 4, 5), (45, 4.6, 6), (54, 4.4, 4), (71, 6, 5), (70, 28, 5), (25, 29.6, 5)), 3)
    s.export(OUT / 'hollow-log.png', grain=.04)


def mossy_stump():
    s = Sprite(40, 34, seed=33)
    s.paint(s.mask().ellipse(20, 31, 19, 2.6), '#26281e')
    m = s.mask().poly([(6, 11), (34, 11)] + curve((34, 20), (34, 28), (39.4, 32)) + [(29, 32.6), (24, 30.6), (18, 33), (12, 31)] + curve((8, 33), (4, 33), (.6, 32)) + curve((6, 28), (6, 20), (6, 11)))
    b = s.shade(m, BARK, radius=5, texture=.1)
    for x in range(8, 34, 3):
        s.paint(s.mask().line([(x, 14), (x + s.r.uniform(-1, 1), 22), (x + (x - 20) * .14, 31)], .8).get() & b, BARK[0])
        s.paint(s.mask().line([(x + 1.2, 16), (x + 1.2 + (x - 20) * .1, 28)], .5).get() & b, BARK[3] if x < 20 else BARK[2])
    s.shade(s.mask().poly(wobble(20, 10.6, 15, 5.8, .03, 4)), CUT, radius=3., flat=.4)
    for k in (.78, .56, .34, .14):
        s.paint(s.mask().ellipse(19, 10.4, 14 * k, 5 * k).ellipse(19, 10.4, 14 * k - .9, 5 * k - .6, on=False), CUT[1])
    s.paint(s.mask().line([(19, 10.4), (29, 13.4)], .8), CUT[0])
    s.paint(s.mask().line([(19, 10.4), (12, 7.6)], .7), CUT[0])
    moss(s, ((7, 11, 5), (10, 16, 4), (5.6, 21, 3), (32, 9, 4.4), (34, 14, 3), (13, 30, 5), (33, 30.4, 4.4)), 5)
    for x, y, h in ((26, 26, 4), (29.4, 24, 5), (23.4, 24.6, 3)):
        s.shade(s.mask().line([(x, y), (x, y - h * .5)], 1.4), ('#a89468', '#e8d8ac', '#fff6d8'), radius=1.)
        s.shade(s.mask().poly([(x - 2.3, y - h * .5)] + curve((x - 2, y - h), (x + 2, y - h), (x + 2.3, y - h * .5))), ('#7a3410', '#c86c28', '#f0a85c'), radius=1.2)
    s.export(OUT / 'mossy-stump.png', grain=.04)


def plank_ramp():
    c = Canvas(48, 24)
    r = random.Random(34)
    stone(c, 41, 17, 6.6, 5.6, r, 0)
    stone(c, 34, 19.6, 5, 3.6, r, 2)
    top = [(1, 17.4), (37, 2.4), (43, 8), (6, 22)]
    c.poly([(6, 22), (43, 8), (43, 10), (6.4, 23.8)], hexc('#4c2e14'))
    planks(c, [top[0], top[1], top[2], top[3]], 3, PINE, r, vertical=False)
    for k in range(1, 8):  # cleats nailed across for small feet
        a, b = qpt(top, k / 8, .04), qpt(top, k / 8, .96)
        c.line([(a[0] + .4, a[1] + .8), (b[0] + .4, b[1] + .8)], 1.4, '#4c2e14')
        c.line([a, b], 1.2, '#e4b87a')
    c.line([top[0], top[1]], .7, '#f4d49c')
    dabs(c, 38, 21, 5, 1.6, 8, MOSS, r)
    finish(c, 'plank-ramp')


def pad(s, x, y, rad, ang, seed):
    """A lily pad: notched disc with a turned-up rim and pale veins."""
    pts = [(x, y)]
    for k in range(25):
        a = ang + .24 + k / 24 * (math.tau - .48)
        rr = rad * (1 + .03 * math.sin(a * 5 + seed))
        pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr * .56))
    s.paint(s.mask().poly([(px + .5, py + 1.5) for px, py in pts]), '#12343c')
    m = s.shade(s.mask().poly(pts), ('#22521e', '#3c7e2c', '#64a83c', '#94cc58'), radius=2.6, flat=.3)
    for k in range(8):
        a = ang + .5 + k / 8 * (math.tau - .7)
        s.paint(s.mask().line([(x, y), (x + math.cos(a) * rad * .8, y + math.sin(a) * rad * .45)], .5).get() & m, '#a4d468')
    rim = s.mask().poly(pts).get() & ~s.mask().poly([(x + (px - x) * .88, y + (py - y) * .86) for px, py in pts]).get()
    ys = np_rows(rim)
    s.paint(rim & (ys < y), '#b4dc74')
    s.paint(rim & (ys >= y), '#2c6424')


def np_rows(mask):
    import numpy as np
    return np.arange(mask.shape[0])[:, None] * np.ones(mask.shape[1])[None]


def lily_pads():
    s = Sprite(58, 28, seed=35)
    for i, (x, y, rr, a) in enumerate(((10, 18, 8.6, .6), (26, 9.4, 8, 2.6), (33, 21, 9.4, 5.4), (48.6, 13, 8.4, 1.2))):
        pad(s, x, y, rr, a, i)
    # A late flower, and a drop left on the biggest leaf.
    for ring_, col, ry in ((5.4, ('#b45c88', '#ec9cc0', '#ffd4e4'), 3.), (3.6, ('#d890b0', '#ffd0e0', '#ffffff'), 2.6)):
        for k in range(9):
            a = k / 9 * math.tau
            s.shade(s.mask().taper([(26, 8), (26 + math.cos(a) * ring_, 6.4 + math.sin(a) * ring_ * .5 - (ry - 2))], 2.4, .8), col, radius=1., ink=False)
    s.paint(s.mask().ellipse(26, 6.4, 1.5, 1.1), '#f8c830')
    s.paint(s.mask().ellipse(37, 20, 1.3, .9), '#dcf6ff')
    s.shade(s.mask().taper([(45, 5), (43.6, 9)], 2.6, 1.6), ('#b45c88', '#ec9cc0', '#ffd4e4'), radius=1.)
    s.export(OUT / 'lily-pads.png')


def stepping_stones():
    s = Sprite(76, 26, seed=36)
    greys = (('#4c4a44', '#7e7a70', '#aca698', '#d8d2c0'), ('#46484c', '#74787c', '#a4a8a8', '#d0d4d0'), ('#54483c', '#8a7a66', '#b8a88e', '#e0d2b4'))
    for i, (x, y) in enumerate(((8, 16), (23, 10), (39, 15), (55, 9), (68.4, 15))):
        w = 7.4 - (i % 2) * .6
        s.paint(s.mask().ellipse(x, y + 4.6, w, 2.6), '#2a5a66')
        s.shade(s.mask().poly(wobble(x, y + 2.4, w, 4.8, .05, 40 + i)), greys[i % 3][:3], radius=2.4, bias=-.22, texture=.06)
        s.shade(s.mask().poly(wobble(x, y, w - .4, 4, .06, 40 + i)), greys[i % 3], radius=2.6, bias=.1, texture=.08)
        s.paint(s.mask().line([(x - w + 1.4, y + 5.6), (x + w - 1.4, y + 6)], .7), '#b4e0e4')
        for _ in range(3):
            s.pixel(x + s.r.uniform(-4, 4), y + s.r.uniform(-1.6, 1.6), greys[i % 3][1])
    moss(s, ((4, 14, 2.6), (43, 13, 3), (64.6, 13.4, 2.4)), 9)
    s.shade(s.mask().ellipse(56, 8.6, 2, 1), ('#8a3a14', '#d0702c', '#f0a858'), radius=1.)
    s.export(OUT / 'stepping-stones.png', grain=.03)


def watering_can():
    s = Sprite(34, 26, seed=37)
    zinc = ('#1c4a2c', '#2f7a44', '#58ac64', '#a4e0a0')
    s.paint(s.mask().ellipse(13, 24.4, 11, 1.5), '#26281e')
    s.shade(s.mask().line(curve((5, 11), (-1, 13), (5.4, 20)), 1.8), zinc, radius=1.)
    s.shade(s.mask().line(curve((6.4, 9), (12, -4), (20, 9)), 1.8), zinc, radius=1.)
    s.shade(s.mask().poly([(17, 21), (18.6, 16.6), (28.4, 5), (30.4, 6.4)]), zinc, radius=1.4)
    s.shade(s.mask().poly([(5, 9), (20.6, 9), (21.6, 24), (4, 24)]), zinc, radius=4.4)
    for y in (12.4, 20.4):
        s.paint(s.mask().line([(4.8, y), (20.8, y)], .8), zinc[0])
        s.paint(s.mask().line([(5, y - 1), (12, y - 1)], .6), zinc[3])
    s.paint(s.mask().line([(8, 13.6), (7.6, 19)], 1.1), '#c4f0bc')
    s.shade(s.mask().ellipse(12.8, 9, 8, 2.2), zinc, radius=1.2, bias=.1)
    s.paint(s.mask().ellipse(12.8, 9.2, 6.2, 1.3), '#123420')
    s.paint(s.mask().line([(9, 9.5), (14, 9.5)], .7), '#5ab0c0')
    s.shade(s.mask().poly([(27, 3.4), (32.6, 7.6), (31.4, 9), (26, 5)]), ('#7a4c10', '#cc9430', '#f8d878'), radius=1.2)
    for x, y in ((32, 11), (30.6, 13.4)):
        s.paint(s.mask().ellipse(x, y, .7, 1), '#8cd4ec')
    s.export(OUT / 'watering-can.png', grain=.02)


def bird_bath():
    s = Sprite(30, 36, seed=38)
    st = ('#56544c', '#8a867a', '#b8b2a2', '#e2dcc8')
    s.paint(s.mask().ellipse(15, 34, 10, 1.9), '#26281e')
    s.shade(s.mask().poly([(7, 32), (23, 32), (24, 35), (6, 35)]), st, radius=1.6)
    s.shade(s.mask().poly([(9.4, 29.6), (20.6, 29.6), (22, 32.4), (8, 32.4)]), st, radius=1.6)
    s.shade(s.mask().poly([(11, 17)] + curve((13.4, 21), (10.4, 25), (10, 30)) + [(20, 30)] + curve((19.6, 25), (16.6, 21), (19, 17))), st, radius=2.6, texture=.05)
    s.shade(s.mask().ellipse(15, 23, 3.6, 1.2), st, radius=1.2)
    s.shade(s.mask().poly([(1, 11)] + curve((3, 19), (27, 19), (29, 11))), st, radius=3.)
    s.shade(s.mask().ellipse(15, 11, 14.4, 5), st, radius=2., bias=.12)
    s.paint(s.mask().ellipse(15, 11.4, 11.8, 3.6), '#24586a')
    s.paint(s.mask().ellipse(15, 12, 10.6, 2.8), '#3f8ca4')
    s.paint(s.mask().line([(7, 11.2), (13, 11.2)], .8), '#c4ecf4')
    s.paint(s.mask().line([(15, 13.4), (21, 13.4)], .7), '#8ccadc')
    s.shade(s.mask().poly([(17, 12), (20, 9.8), (23.4, 11.4), (20, 12.8)]), ('#8a3a14', '#d87c2c', '#f8bc64'), radius=1.)
    # A blue tit on the rim.
    s.shade(s.mask().poly([(3.6, 9), (1, 10.4), (2, 7)]), ('#1c3c6c', '#3c74b4', '#7cb0e0'), radius=1.)
    s.shade(s.mask().ellipse(6, 6.4, 3, 3), ('#a48c1c', '#e8cc3c', '#fff08c'), radius=1.2)
    s.shade(s.mask().ellipse(4.4, 6.4, 2, 2.4), ('#1c3c6c', '#3c74b4', '#7cb0e0'), radius=1.)
    s.paint(s.mask().ellipse(7.4, 3, 2, 1.7), '#f8f8f4')
    s.paint(s.mask().line([(5.8, 1.6), (8.6, 1.5)], 1.1), '#3c80c8')
    s.paint(s.mask().line([(6, 3), (9.4, 3)], .7), '#141c2c')
    s.pixel(10, 3, '#2a2a2a')
    moss(s, ((12, 33, 3), (25, 15.4, 2.2)), 12)
    s.export(OUT / 'bird-bath.png', grain=.03)


def birdhouse():
    c = Canvas(26, 60)
    r = random.Random(39)
    c.blob(13, 58.4, 7, 1.6, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    pole(c, 13, 25, 13, 58, 3, OAK, r)
    pole(c, 13, 34, 20, 27, 1.8, OAK, r)
    planks(c, [(4, 10), (18, 10), (18, 27), (4, 27)], 3, PINE, r)
    planks(c, [(18, 10), (22.6, 7.4), (22.6, 24.4), (18, 27)], 2, PINE_SIDE, r)
    c.poly([(3, 26.4), (18.6, 26.4), (24, 23.6), (24, 25), (18.6, 28.4), (3, 28.4)], hexc('#6e4420'))
    # Roof: two courses of red-stained shingle, the ridge towards the back.
    c.poly([(1, 11.6), (5, 3), (23, 1), (25.4, 7), (19.4, 11.6)], hexc('#5a1e14'))
    for j in range(3):
        for i in range(5):
            y0, y1 = 3 + j * 2.7, 3 + (j + 1) * 2.7
            xl, w = 5 - j * 1.4 + (j % 2) * 1.2, 3.1
            c.poly([(xl + i * w, y0), (xl + (i + 1) * w - .5, y0), (xl + (i + 1) * w - .7, y1), (xl + i * w - .2, y1)], hexc(r.choice(('#a8402c', '#c0563a', '#94341f', '#d06c4c'))))
    c.line([(5, 2.8), (22.6, .9)], 1, '#e8947c')
    c.disc(11, 17, 3.2, '#5a3818')
    c.disc(11, 17.2, 2.5, '#140c08')
    c.line([(11, 22.2), (11, 24.4)], 1.2, '#dcae70')
    c.line([(8.6, 22), (13, 22)], 1, '#f0cc90')
    c.disc(10.6, 17.4, .7, '#f4f0e0')  # someone is in
    dabs(c, 13, 57, 5, 1.8, 9, MOSS, r)
    finish(c, 'birdhouse')


def compost_heap():
    c = Canvas(64, 46)
    r = random.Random(40)
    c.blob(32, 43.6, 31, 2.2, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    c.blob(32, 19, 27, 15, 0, ('#22140a', '#46301c', '#66482c'), shift=.12)
    dabs(c, 32, 17, 24, 12, 150, ('#1c1008', '#3a2414', '#5e4226', '#86643c'), r, length=2)
    scraps = (('#a3471b', '#e07c2c', '#f8b860'), ('#3d6a22', '#62a034', '#a0d060'), ('#a88c2c', '#e4c85c', '#fff0ac'), ('#8a1c1c', '#cc3c34', '#f08070'), ('#6a4a24', '#a87840', '#d8ac70'))
    for _ in range(26):
        a, d = r.random() * math.tau, math.sqrt(r.random())
        x, y = 32 + math.cos(a) * 21 * d, 14 + math.sin(a) * 8 * d
        c.blob(x, y, 1.6 + r.random() * 1.6, 1 + r.random() * .9, r.random() * 3, r.choice(scraps), shift=.2)
    # Things worth finding: apple core, eggshell, carrot top, lettuce leaf.
    c.blob(20, 11, 2.6, 1.7, .2, ('#a82c24', '#e8d8a0', '#fff6d0'))
    c.poly([(41, 10), (42.6, 6.6), (45, 8), (47, 6.2), (48.6, 10)], hexc('#f4ead8'))
    c.poly([(42.4, 10), (47.4, 10), (46, 12.4), (43.4, 12.4)], hexc('#d8c8ac'))
    c.line([(29, 9), (35, 5.6)], 2.4, '#e87c28')
    for k in (-1, 0, 1):
        c.line([(35, 5.6), (38.4, 3 + k * 1.6)], .8, '#6ca838')
    leaf(c, 12, 18, 8, 5, -.5, ('#3d6a22', '#74b03c', '#b4e070'))
    # Bin: gaps, slats, posts.
    rect(c, 5, 22, 59, 43, '#1e1208')
    tones = ('#4c2e14', '#8a5c30', '#c08c54')
    for i in range(4):
        y = 22.4 + i * 5.3
        planks(c, [(3, y), (61, y + r.uniform(-.4, .4)), (61, y + 4.2), (3, y + 4.2)], 1, tones, r, vertical=False, grain=7)
    for x in (5.4, 32, 58.6):
        pole(c, x, 19, x, 44, 3.4, tones, r)
        for i in range(4):
            c.disc(x, 24.5 + i * 5.3, .6, '#241a12')
    for lx, a in ((17, .3), (46, -.4)):
        leaf(c, lx, 23, 6, 3, a + 1.2, scraps[1])
    dabs(c, 12, 43, 6, 1.6, 10, MOSS, r)
    dabs(c, 50, 43, 6, 1.6, 10, MOSS, r)
    finish(c, 'compost-heap')


def barrel_end(c, x, y, rad, r):
    """A barrel lying with its head to the viewer: stave ends, iron hoop, boards of the lid, a tap hole."""
    c.disc(x, y, rad, '#2a180a')
    for k in range(18):
        a0, a1 = k / 18 * math.tau, (k + .86) / 18 * math.tau
        lit = -.6 * math.cos((a0 + a1) / 2) - .8 * math.sin((a0 + a1) / 2)
        col = mix('#7a4a22', '#d8a464' if lit > 0 else '#3c2210', abs(lit) * .8)
        c.poly([(x + math.cos(a) * d, y + math.sin(a) * d) for a, d in ((a0, rad - .4), (a1, rad - .4), (a1, rad * .8), (a0, rad * .8))], hexc(col))
    ring(c, x, y, rad * .84, 1.5, '#30383e')
    c.line([(x + math.cos(a) * rad * .86, y + math.sin(a) * rad * .84) for a in (3.4, 3.7, 4, 4.3, 4.6)], .8, '#a0acb4')
    c.disc(x, y, rad * .74, '#4a2a12')
    k = c.img.width // c.w
    n = 5
    for i in range(n):  # boards of the head, each cut to the circle
        u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n - .06
        rr = rad * .7
        pts = [(x + u * rr, y - math.sqrt(max(0, 1 - u * u)) * rr) for u in (u0, (u0 + u1) / 2, u1)]
        pts += [(x + u * rr, y + math.sqrt(max(0, 1 - u * u)) * rr) for u in (u1, (u0 + u1) / 2, u0)]
        c.poly(pts, hexc(('#b07c44', '#c08a50', '#a8723a', '#b8824a', '#94622e')[i]))
        c.line([pts[0], pts[-1]], .5, '#e0b078')
    c.disc(x, y + rad * .36, 1.4, '#e8c890')
    c.disc(x, y + rad * .36, .8, '#1c100a')


def barrel_stack():
    c = Canvas(52, 44)
    r = random.Random(41)
    c.blob(26, 41.6, 25, 2, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    for x, y in ((13.4, 29.4), (38.6, 29.4), (26, 12.6)):
        barrel_end(c, x, y, 12.2, r)
    for x in (2, 26, 50):  # wedges
        c.poly([(x - 3, 42), (x + 3, 42), (x + (2 if x < 26 else -2), 38)], hexc('#a87440'))
    finish(c, 'barrel-stack')


def wine_barrel():
    c = Canvas(26, 32)
    r = random.Random(42)
    c.blob(13, 30, 11.6, 1.8, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    staves(c, 13, 4, 30, 9.6, 8, ('#4a2a12', '#965e2e', '#cc9458'), r, hoops=((8, 1.7), (14, 1.3), (22, 1.3), (27, 1.7)), taper=.16)
    c.blob(13, 4.2, 9.4, 3, 0, ('#4a2a12', '#7a4a22', '#8a5a2c'), shift=0)
    c.blob(13, 4.4, 7.8, 2.1, 0, ('#8a5a2c', '#c08a50', '#e4b87c'), shift=.1)
    c.line([(10, 3), (10, 6)], .5, '#7a4e24')
    c.line([(15.6, 3), (15.6, 6)], .5, '#7a4e24')
    c.disc(13, 18, 1.6, '#e8c890')
    c.disc(13, 18, .9, '#5a1424')
    c.line([(13, 19), (13.2, 22)], .7, '#7a1c30')
    finish(c, 'wine-barrel')


def rowing_boat():
    c = Canvas(62, 26)
    c.blob(31, 19.6, 30, 5.4, 0, ('#174250', '#2a6476', '#3c8092'), shift=.04)
    c.line([(5, 21), (24, 23.4)], .8, '#a4dce4')
    c.line([(38, 23.6), (56, 20.6)], .8, '#a4dce4')
    gun_far = curve((2, 7), (30, 1.6), (60, 7), n=16)
    gun_near = curve((60, 7), (31, 17), (2, 7), n=16)
    keel = curve((2, 7), (8, 19), (20, 21)) + curve((42, 21), (54, 19), (60, 7))
    # Hull of three lapped strakes.
    c.poly(keel + gun_near, hexc('#17402a'))
    for t, col in ((.72, '#226040'), (.42, '#2f7c50'), (.16, '#3f9a62')):
        low = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(curve((2, 7), (31, 17), (60, 7), n=22), curve((2, 7), (31, 29), (60, 7), n=22))]
        c.poly(low + gun_near, hexc(col))
        c.line(low, .6, '#103020')
    c.line([(6, 10)] + curve((8, 12), (31, 18.6), (54, 11.6)), .8, '#f0e4c0')
    # Inside: ribs and floor boards.
    c.poly(gun_far + gun_near, hexc('#4a2e16'))
    c.poly(curve((5, 7.2), (30, 4), (57, 7.2)) + curve((57, 7.4), (31, 14.4), (5, 7.4)), hexc('#8a5e34'))
    for k in range(3):
        c.line(curve((9 + k * 3, 7.6 + k * .6), (31, 6.8 + k * 2.4), (53 - k * 3, 7.6 + k * .6)), .5, '#5a3a1c')
    for x in range(12, 54, 6):
        c.line([(x, 4.6), (x + (x - 31) * -.04, 11)], .8, '#6e4824')
    for x, w in ((17, 3), (32, 3.4), (46, 3)):
        h = 4 - abs(x - 31) * .05
        c.poly([(x - w / 2, 7 - h * .9), (x + w / 2, 7 - h * .9), (x + w / 2, 7.6 + h), (x - w / 2, 7.6 + h)], hexc('#d8a868'))
        c.poly([(x + w / 2 - .8, 7 - h * .9), (x + w / 2, 7 - h * .9), (x + w / 2, 7.6 + h), (x + w / 2 - .8, 7.6 + h)], hexc('#8a5e34'))
    # Oars across the thwarts, a coil of rope in the bow.
    for y0, y1 in ((5.4, 7.8), (9.6, 7)):
        c.line([(12, y0), (50, y1)], 1.2, '#f0d09c')
        c.line([(49, y1), (56, y1 + (y1 - y0) * .16)], 2.6, '#e4bc7c')
    ring(c, 9.4, 7.8, 1.7, .9, '#e8dcb8', 16)
    c.line(gun_far, 1.5, '#e8dcbc')
    c.line(gun_near, 1.7, '#fff6dc')
    for x, y in ((24, 3.4), (24, 12.6)):
        c.disc(x, y, 1, '#4c565c')
    finish(c, 'rowing-boat')


def hill(s, x, y, rx, ry, seed):
    """Fresh earth pushed up in crumbs, with a pebble and a worm's worth of roots."""
    r = random.Random(seed)
    tones = ('#22130a', '#43291a', '#68452c', '#926844')
    s.shade(s.mask().poly(wobble(x, y + ry * .3, rx, ry * .9, .06, seed)), tones, radius=2.8, texture=.16)
    crumbs = []
    for _ in range(int(rx * 3.2)):
        a, d = r.random() * math.tau, math.sqrt(r.random())
        crumbs.append((y + math.sin(a) * ry * .85 * d - ry * .12, x + math.cos(a) * rx * .84 * d))
    for cy, cx in sorted(crumbs):
        w = r.uniform(.9, 1.9)
        s.shade(s.mask().ellipse(cx, cy, w, w * .8), tones, radius=1.1, bias=.12 * (1 if cx < x else -1), ink=r.random() < .6)
    for _ in range(3):
        s.shade(s.mask().ellipse(x + r.uniform(-1.1, 1.1) * rx * .92, y + ry * r.uniform(.6, 1), 1, .8), tones, radius=1.)
    s.pixel(x + rx * .3, y, '#b8ac98')
    s.pixel(x + rx * .3 + 1, y, '#8e8474')


def molehill():
    s = Sprite(26, 14, seed=43)
    hill(s, 13, 7, 11.6, 6, 1)
    s.export(OUT / 'molehill.png')


def molehill_row():
    s = Sprite(96, 22, seed=44)
    for x, y, rx, k in ((12, 13, 10.4, 1), (34, 8, 8.6, 2), (52, 14, 11.4, 3), (73, 9, 9, 4), (88, 14.6, 6.8, 5)):
        hill(s, x, y, rx, rx * .52, k)
    s.export(OUT / 'molehill-row.png')


def honey_fungus():
    s = Sprite(36, 30, seed=45)
    s.paint(s.mask().ellipse(18, 27.6, 17, 2), '#26281e')
    b = s.shade(s.mask().poly([(8, 9), (28, 9), (30, 24), (33, 28), (3, 28), (6, 24)]), BARK, radius=4., texture=.1)
    for x in range(9, 29, 3):
        s.paint(s.mask().line([(x, 12), (x + (x - 18) * .12, 27)], .7).get() & b, BARK[0])
    s.shade(s.mask().ellipse(18, 9, 10.8, 4), CUT, radius=2.2, flat=.3)
    s.paint(s.mask().ellipse(18, 9, 6.4, 2.2).ellipse(18, 9, 5.4, 1.6, on=False), CUT[1])
    s.paint(s.mask().ellipse(18, 9, 2.6, .9), CUT[1])
    honey = ('#7a3c0c', '#c87c1c', '#f0b040', '#ffe08c')
    for x, y, h, w in ((21, 9.6, 5.4, 3.6), (13.4, 10.6, 4, 2.8), (4.6, 25, 6, 3.6), (31.4, 24.6, 6, 3.6), (13, 28, 7, 4.6), (24.4, 28.4, 5.6, 3.8)):
        s.shade(s.mask().line([(x, y), (x + .2, y - h + 1)], 2), ('#9a7c44', '#e4d09c', '#fff4d4'), radius=1.)
        s.shade(s.mask().poly([(x - w, y - h + 1)] + curve((x - w, y - h - w * 1.1), (x + w, y - h - w * 1.1), (x + w, y - h + 1))), honey, radius=1.8)
        s.paint(s.mask().line([(x - w + .8, y - h + 1.4), (x + w - .8, y - h + 1.4)], .8) , '#5a2c0c')
        s.pixel(x - .4, y - h - w * .3, '#8a4a10')
        s.pixel(x + 1, y - h + .2, '#a45c14')
    s.export(OUT / 'honey-fungus.png', grain=.02)


def lantern():
    c = Canvas(16, 28)
    ring(c, 8, 3, 2.6, 1, '#3a4248', 20)
    c.poly([(6, 4), (10, 4), (14, 8.6), (2, 8.6)], hexc('#30383e'))
    c.poly([(6, 4), (8, 4), (6, 8.6), (2, 8.6)], hexc('#6c7a84'))
    rect(c, 3, 8.4, 13, 22.6, '#1c2226')
    rect(c, 4.2, 9.4, 11.8, 21.6, '#e08c20')
    c.blob(8, 15.4, 3.8, 6, 0, ('#f0a42c', '#ffcc50', '#ffe894'), shift=.0)
    rect(c, 6.6, 17, 9.4, 21.6, '#fff4dc')
    rect(c, 8.4, 17, 9.4, 21.6, '#dcc8a0')
    c.blob(8, 14.4, 1.2, 2.4, 0, ('#ff9c2c', '#fff0a0', '#ffffff'), shift=0.)
    c.line([(5.2, 10.4), (5.2, 16)], .7, '#fff6cc')
    for x in (3.4, 12.6):
        c.line([(x, 8.6), (x, 22.6)], 1.2, '#30383e')
    c.line([(3.1, 9), (3.1, 22)], .5, '#7c8a94')
    c.line([(3, 15.4), (13, 15.4)], .6, '#262e33')
    c.poly([(3, 22), (13, 22), (14.6, 25), (14.6, 27), (1.4, 27), (1.4, 25)], hexc('#30383e'))
    c.line([(2.4, 24.4), (13, 24.4)], .8, '#76848e')
    finish(c, 'lantern')


def notice_board():
    c = Canvas(28, 38)
    r = random.Random(46)
    c.blob(14, 36, 11, 1.8, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    for x in (6, 22):
        pole(c, x, 9, x, 36, 2.4, OAK, r)
    planks(c, [(2, 8), (26, 8), (26, 25), (2, 25)], 4, PINE, r, vertical=False)
    for a, b in (((2, 8), (2, 25)), ((26, 8), (26, 25)), ((2, 25), (26, 25))):
        c.line([a, b], 1.5, '#7a4e24')
    c.poly([(0, 8.4), (4, 2.4), (24, 2.4), (28, 8.4)], hexc('#4c2e16'))
    for j in range(2):
        for i in range(7):
            x = 3.4 - j * 1.6 + i * 3.2 + (j % 2) * .8
            c.poly([(x, 2.8 + j * 2.7), (x + 2.8, 2.8 + j * 2.7), (x + 2.6, 5.4 + j * 2.7), (x - .2, 5.4 + j * 2.7)], hexc(r.choice(('#8a5a34', '#a06c40', '#744824'))))
    c.line([(4, 2.4), (24, 2.4)], .9, '#c89864')
    # Papers: a notice, a photo with an X, a curled corner.
    c.poly([(4.4, 11), (12, 10.4), (12.6, 21), (5, 21.6)], hexc('#fbf4de'))
    for k, w in enumerate((5.4, 4.4, 5.6, 3.4)):
        c.line([(5.8, 13.4 + k * 1.9), (5.8 + w, 13 + k * 1.9)], .7, '#6a6256')
    c.poly([(15, 11.4), (23.4, 12), (23, 18.4), (14.6, 17.8)], hexc('#f0d890'))
    c.blob(18.8, 15, 2.8, 1.9, 0, ('#4a3420', '#7a5a3a', '#a8845c'))
    c.poly([(16, 19.6), (22, 19.2), (22, 23.4), (16.4, 23.6)], hexc('#cfe4ec'))
    c.line([(17.2, 21.4), (20.8, 21.2)], .7, '#4c7890')
    for x, y, col in ((8.4, 11.4, '#e03c38'), (19.2, 12.6, '#3c80d0'), (19, 20, '#48a83c')):
        c.disc(x, y, 1.1, mix(col, '#000000', .4))
        c.disc(x - .2, y - .2, .8, col)
    dabs(c, 7, 35.6, 4, 1.6, 8, MOSS, r)
    dabs(c, 21, 35.6, 4, 1.6, 8, MOSS, r)
    finish(c, 'notice-board')


ALL = {
    'crate': crate, 'hollow-log': hollow_log, 'mossy-stump': mossy_stump, 'plank-ramp': plank_ramp,
    'lily-pads': lily_pads, 'stepping-stones': stepping_stones, 'watering-can': watering_can, 'bird-bath': bird_bath,
    'birdhouse': birdhouse, 'compost-heap': compost_heap, 'barrel-stack': barrel_stack, 'wine-barrel': wine_barrel,
    'rowing-boat': rowing_boat, 'molehill': molehill, 'molehill-row': molehill_row, 'honey-fungus': honey_fungus,
    'lantern': lantern, 'notice-board': notice_board,
}

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        ALL[name]()
