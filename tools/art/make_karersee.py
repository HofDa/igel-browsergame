"""The Karersee (side quest „Abgetaucht“): the Latemar, the moon behind it, a rainbow in pieces and in one piece,
and everybody who has to do with it. Same studio primitives and pixel scale as make_beutezug_landmarks.py.

Run: uv run --with pillow --with numpy python tools/art/make_karersee.py [names]
"""
import json
import math
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

from make_beutezug_landmarks import GROUND_SHADOW, LARCH, crag
from make_flowers import OUT, Canvas, hexc
from make_landmarks import clipped, finish, mix, planks, pole, rect
from pixelform import INK, Sprite, curve

RAINBOW = ('#e8423c', '#f08a34', '#f4d248', '#5cc25a', '#46b4dc', '#4a68d0', '#8a4cc0')


def latemar():
    """The Latemar above the Karersee: no wall but a saw, tower beside tower, pale rose above and grey below, and a dark
    collar of spruces. One of them is missing here and there."""
    c = Canvas(276, 138)
    r = random.Random(2842)
    haze = ('#5a5e70', '#7c8092', '#a6a6b2')
    crag(c, [(2, 116), (12, 82), (22, 74), (30, 80), (42, 64), (52, 72), (64, 116)], 120, haze, r, slab=4)
    crag(c, [(214, 116), (226, 70), (236, 78), (246, 62), (256, 72), (266, 86), (275, 116)], 120, haze, r, slab=4)
    tones = (('#5e565e', '#8a8088', '#bcb0ae'), ('#6a6062', '#a2968f', '#dccdbf'), ('#72665f', '#b4a496', '#f0dfce'))
    towers = []
    for t, (n, lo, hi, w) in enumerate(((12, 26, 48, 15), (13, 34, 60, 13), (12, 56, 80, 15))):
        for k in range(n):
            x = 34 + (k + .5) * 208 / n + r.uniform(-5, 5)
            # Highest a little left of the middle, a deep notch at two thirds: the moon comes through there.
            mid = 1 - abs(x - 122) / 130
            top = hi - (hi - lo) * max(0, mid) + r.uniform(-7, 7) + (20 if abs(x - 196) < 9 else 0) - (9 if abs(x - 116) < 9 else 0)
            towers.append((t, x, max(4, top), w * r.uniform(.8, 1.25)))
    for t, x, top, w in towers:
        pts = [(x - w * .95, 124), (x - w * .72, top + 34), (x - w * .5, top + 13), (x - w * .24, top + 5), (x - w * .08, top),
               (x + w * .12, top + 1.5), (x + w * .26, top + 9), (x + w * .55, top + 15), (x + w * .7, top + 38), (x + w * 1.05, 124)]
        crag(c, pts, 126, tones[t], r, slab=3.6, cx=x + w * .06)

        def cracks(l, x=x, top=top, w=w):
            for _ in range(4):
                a, b = x + r.uniform(-w * .6, w * .6), r.uniform(top + 6, 96)
                l.line([(a, b), (a + r.uniform(-1.4, 1.4), b + r.uniform(8, 20))], r.uniform(.7, 1.2), r.choice(('#5a5054', '#6a5c58', '#c8a488')))
            for _ in range(4):
                a, b = x + r.uniform(-w * .6, w * .2), r.uniform(top + 8, 110)
                l.line([(a, b), (a + r.uniform(3, 7), b + r.uniform(-.5, .8))], .8, r.choice(('#f8ece0', '#584e52')))
        clipped(c, pts, cracks)
    # Scree fans under the towers.
    for x, w in ((66, 24), (104, 27), (150, 30), (196, 24), (228, 16)):
        c.poly([(x - 3, 88), (x + 3, 88), (x + w, 131), (x - w, 131)], hexc('#a89c92'))
        for _ in range(110):
            t = r.random()
            c.disc(x + r.uniform(-w, w) * t, 89 + t * 41, r.uniform(.5, 1.2), r.choice(('#7e7470', '#c4b8ac', '#ddd2c4', '#968a84')))

    def spruce(x, y, h, tones):
        dark, base, lit = tones
        for k in range(4):
            w, yy = (4 - k) * h / 15 + .5, y - 1 - k * h / 5
            c.poly([(x - w * 1.3, yy), (x + w * 1.3, yy), (x, yy - h / 2.9)], hexc(dark))
            c.poly([(x - w * 1.1, yy - .4), (x + w * .2, yy - .4), (x - .2, yy - h / 3.2)], hexc(lit if k % 2 else base))
    c.poly([(0, 135), (0, 110), (30, 104), (70, 112), (110, 117), (138, 119), (170, 117), (210, 111), (246, 103), (276, 109), (276, 135)], hexc('#132820'))
    # Where the storm went through, the slope is pale, with a few grey poles left standing.
    gaps = ((58, 15), (214, 19))
    for x, w in gaps:
        c.poly([(x - w, 131), (x - w * .5, 114), (x + w * .7, 113), (x + w, 131)], hexc('#6e6a50'))
        # All blown down the same way, like spilled matches.
        for _ in range(34):
            a, b = x + r.uniform(-w, w * .7) * .85, r.uniform(116, 130)
            n = r.uniform(3, 6)
            c.line([(a, b), (a + n, b - n * r.uniform(.42, .62))], .9, r.choice(('#a89c84', '#8a7e68', '#c4b8a0', '#5e5240')))
    trees = sorted(((r.uniform(1, 275), r.random()) for _ in range(430)), key=lambda t: t[1])
    for x, t in trees:
        if any(abs(x - g) < w * (.55 + .4 * t) for g, w in gaps):
            continue
        y = 112 + 6 * math.cos((x - 138) / 50) + t * 18
        spruce(x, min(y, 134), r.uniform(9, 14), ('#0f2219', '#1b3828', '#31573b') if r.random() > .05 else ('#4a4438', '#7a7060', '#a89c88'))
    for x, w in gaps:
        for k, h in enumerate((5, 9, 3)):
            a = x + (k - 1) * w * .5
            c.line([(a, 122 + k), (a, 122 + k - h)], 1.1, '#8a7e6a')
    c.line([(2, 135), (274, 135)], 2.2, '#9aa49c')
    c.line([(2, 136.6), (274, 136.6)], 1.4, '#4e8a82')
    return finish(c, 'latemar')


def karer_mond():
    """The moon behind the notch of the Latemar."""
    sp = Sprite(24, 24, seed=7)
    sp.shade(sp.mask().ellipse(12, 12, 11, 11), ('#c8c4a8', '#e4dfc4', '#f6f2dc', '#fffdf0'), radius=6, bias=.18)
    for x, y, rx, ry in ((8, 9, 3, 2.4), (14.5, 7, 2.2, 1.6), (15, 14.5, 3.2, 2.6), (8.4, 16.4, 1.8, 1.4), (18.4, 11, 1.4, 1.6)):
        sp.paint(sp.mask().ellipse(x, y, rx, ry), '#d2ccae')
        sp.paint(sp.mask().ellipse(x + .6, y + .6, rx * .6, ry * .6), '#c2bc9e')
    a = np.zeros((24, 24, 4), np.uint8)
    a[..., :3], a[..., 3] = sp.rgb.astype(np.uint8), sp.alpha * 255
    Image.fromarray(a).save(OUT / 'karer-mond.png')


def karer_regenbogen():
    """Half a circle of seven bands, thin as light: dithered towards the edges and towards both feet."""
    w, h, outer, band = 348, 176, 172, 3.4
    a = np.zeros((h, w, 4), np.uint8)
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
    for y in range(h):
        for x in range(w):
            d = math.hypot(x + .5 - w / 2, y + .5 - h)
            k = (outer - d) / band
            if not -.6 <= k < 7.8:
                continue
            col = hexc(RAINBOW[max(0, min(6, int(k)))])
            edge = min(1, (k + .6) / 1.1, (7.8 - k) / 1.4)
            foot = min(1, (h - y) / 34)
            if edge * (.25 + .75 * foot) > bayer[y % 4][x % 4] * .9:
                a[y, x] = (*[int(min(255, v * .82 + 46)) for v in col], int(255 * (.55 + .45 * foot)))
    Image.fromarray(a).save(OUT / 'karer-regenbogen.png')


def kupferstecher():
    """Harry Rindini, bark beetle, escape artist and former sorcerer: two millimetres of him, and three of hat."""
    sp = Sprite(36, 44, seed=1826)
    shell = ('#2a140c', '#54281a', '#8a4626', '#b86a38', '#dc9a5c')
    dark = ('#1c100c', '#38221a', '#5a3a2a')
    for pts in ([(12, 36), (8, 39), (7, 42)], [(17, 38), (16, 41), (14, 42.4)], [(23, 37), (26, 40), (27, 42.4)]):
        sp.paint(sp.mask().line(pts, 2), '#2a1810')
    # The cape first, then the drum of a body with its rows of pits; the slope at the end is cut off, with three teeth.
    sp.shade(sp.mask().poly([(9, 19), (26, 19), (31, 33), (30, 40), (24, 37.6), (17, 40), (10, 37.6), (4, 40), (4, 32)]), ('#1c1440', '#34246c', '#4c3896', '#6a54bc'), radius=4, bias=.05)
    for x, y in ((7, 31), (6, 36), (28, 30), (28.6, 35.6), (9.4, 25)):
        sp.pixel(x, y, '#f4dc7a')
    sp.shade(sp.mask().poly([(12, 20), (23, 20), (25, 28), (24.4, 35), (20, 38.6), (14.6, 38.4), (11, 35), (10.4, 28)]), shell, radius=4.4, bias=.05)
    for x in (13, 16, 19, 22):
        for y in range(25, 37, 2):
            sp.pixel(x + (y % 4) * .1, y, '#4a2416')
    sp.paint(sp.mask().line([(17.6, 22), (17.6, 37)], 1), '#3a1a10')
    # Arms wide: applause, please.
    for pts, hand in (([(11.6, 23), (6, 22), (3, 16)], (2.6, 14.6)), ([(23.6, 23), (29.6, 22), (32.4, 15.6)], (32.6, 14))):
        sp.paint(sp.mask().line(pts, 2.2), '#2a1810')
        sp.shade(sp.mask().ellipse(*hand, 2, 2), ('#b0aca0', '#e8e4d8', '#ffffff'), radius=1.4)
    # The wand.
    sp.paint(sp.mask().line([(32.6, 14), (35, 6)], 1.2), '#1a1614')
    sp.pixel(35, 5, '#fff6c0')
    sp.pixel(34, 6, '#f0e8d0')
    sp.shade(sp.mask().ellipse(17.6, 17.4, 7, 5.6), shell, radius=3, bias=.02)
    for x in (14.4, 20.8):
        sp.shade(sp.mask().ellipse(x, 17.4, 2.2, 2.4), ('#c8c4b4', '#f4f0e4', '#ffffff'), radius=1.6)
        sp.pixel(x + .3, 18, '#1a1210')
        sp.pixel(x + .3, 17, '#1a1210')
    for x in (13, 14, 15, 16, 19, 20, 21, 22):
        sp.pixel(x, 14.6 if x in (13, 22) else 14, '#2a140c')
    # A moustache with points: he practises in front of puddles.
    for x, y in ((17, 21), (18, 21), (16, 21), (19, 21), (15, 22), (20, 22), (14, 22), (21, 22), (13, 21), (22, 21), (12, 20), (23, 20)):
        sp.pixel(x, y, '#1a100c')
    for pts in ([(11.6, 13), (9, 10), (8, 11.4)], [(24, 13), (26.4, 10.4), (27.6, 11.6)]):
        sp.paint(sp.mask().line(pts, 1), '#3a2014')
    # The hat, a little bent, with a star that has lost a point.
    sp.shade(sp.mask().poly([(12.4, 13.6), (15, 6), (17, 2), (22, .6), (19.6, 4), (21, 8), (23, 13.6)]), ('#1c1440', '#34246c', '#4c3896', '#7660c8'), radius=2.6, bias=.08)
    sp.shade(sp.mask().ellipse(17.6, 13.4, 9.6, 1.9), ('#1c1440', '#34246c', '#5a46a6'), radius=1.6, bias=.05)
    sp.paint(sp.mask().line([(12.8, 11.6), (22.4, 11.6)], 1.4), '#d8a83c')
    for x, y in ((17, 7), (18, 7), (19, 7), (18, 6), (18, 8), (17, 9)):
        sp.pixel(x, y, '#fbe88a')
    sp.export(OUT / 'kupferstecher.png')


def karer_stumpf():
    """What is left of a spruce: the stump he stands on, and a piece of the trunk with the bark off. The pattern in it is his."""
    c = Canvas(84, 40)
    r = random.Random(16000)
    c.blob(42, 35, 38, 4, 0, GROUND_SHADOW, shift=.02)
    # The log, stripped.
    pole(c, 34, 28, 78, 24, 13, ('#8a6e4c', '#c8a878', '#ecd4a6'), r, grain=6)
    c.disc(79, 24, 6.6, '#7a5c3a')
    c.disc(79, 24, 5.4, '#dcbc88')
    for q in (3.8, 2.2):
        c.disc(79, 24, q, '#c8a470' if q > 3 else '#e4c896')
    # Galleries: one long mother tunnel, the young ones off to both sides like a comb.
    for x0, y0, x1, y1 in ((42, 24.6, 56, 23.2), (60, 26, 72, 24.8)):
        c.line([(x0, y0), (x1, y1)], 1.1, '#6a4426')
        for k in range(7):
            t = k / 6
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for s in (-1, 1):
                c.line([(x, y), (x + r.uniform(-1, 1), y + s * r.uniform(2.6, 4))], .6, '#7a5232')
    # Bark still hanging on the near end.
    c.poly([(34, 22), (40, 21.4), (38.6, 27), (41, 34), (34, 34.6)], hexc('#4a3626'))
    c.line([(35, 23), (37, 33)], .8, '#6e543c')
    # The stump.
    c.poly([(5, 14), (31, 14), (33, 29), (37, 35), (27, 34), (20, 36.6), (11, 34.6), (1, 36), (4, 29)], hexc('#3a2a1e'))
    for x in range(6, 32, 3):
        c.line([(x, 16), (x + r.uniform(-1.4, 1.4), 33)], r.uniform(.8, 1.5), r.choice(('#5e4630', '#2a1c12', '#6e543c', '#4c3826')))
    c.blob(18, 14, 13.4, 4.4, 0, ('#6a4e30',) * 3, shift=0)
    c.blob(18, 13.6, 12, 3.7, 0, ('#d6b27c',) * 3, shift=0)
    c.blob(17, 13.6, 7.4, 2.3, 0, ('#b88e58',) * 3, shift=0)
    c.blob(16.6, 13.6, 5.4, 1.6, 0, ('#dcbc88',) * 3, shift=0)
    c.blob(16.4, 13.6, 1.8, .7, 0, ('#a07848',) * 3, shift=0)
    for _ in range(26):
        x = r.choice((r.uniform(0, 8), r.uniform(26, 42)))
        c.line([(x, 36.5), (x + r.uniform(-1.6, 1.6), 36.5 - r.uniform(2, 5))], .7, r.choice(('#3c5a30', '#58793c', '#2c4426')))
    return finish(c, 'karer-stumpf')


def wings(sp, spots, up):
    """Two pictures of a wing in motion: high, and low."""
    for x, y, w, h in spots:
        m = sp.mask().ellipse(x, y - (h * .55 if up else -h * .2), w, h * (1 if up else .5))
        sp.paint(m, '#c4d4dc')
        sp.paint(sp.mask().ellipse(x - .4, y - .5 - (h * .55 if up else -h * .2), w * .66, h * (.7 if up else .3)), '#e6f0f4')


def ranger_hornisse(up=True):
    """Sting: a hornet with a ranger's hat and a badge. He hovers; he does not lean on things."""
    sp = Sprite(40, 40, seed=2026)
    rust = ('#38140c', '#6e2a16', '#a44a22', '#cc6e34')
    gold = ('#8a5a10', '#cc921c', '#f0be3c', '#fce08a')
    wings(sp, ((12, 16, 8.6, 5.2), (8.6, 20, 7, 3.8)), up)
    # Abdomen hanging down and back, yellow with brown saw-tooth bands.
    body = sp.shade(sp.mask().poly([(17, 20), (24, 22), (23, 29), (18, 35), (11, 38.6), (8, 38), (9, 32), (12, 25)]), gold, radius=3.6, bias=.04)
    for k, (a, b) in enumerate((((13, 24), (24, 26)), ((11, 28.4), (22, 31)), ((9.6, 32.6), (18.6, 35.4)))):
        for t in np.linspace(0, 1, 15):
            x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            for d in range(2 + (int(t * 14) % 4 == 0)):
                if body[min(39, int(y + d)), min(39, int(x))]:
                    sp.pixel(x, y + d, '#4a1c0e')
    sp.pixel(8, 39, '#1c0e08')
    sp.pixel(7, 39, '#1c0e08')
    sp.shade(sp.mask().ellipse(21, 18.6, 6, 5.6), rust, radius=3, bias=.02)
    for pts in ([(20, 22), (24, 27), (22.6, 31)], [(23, 21.6), (28, 25), (28, 29)], [(25, 20), (30.6, 21), (33, 24)]):
        sp.paint(sp.mask().line(pts, 1.4), '#7a3418')
    # The badge.
    for x, y, col in ((21, 18, '#f6e6a0'), (22, 18, '#e8c84a'), (21, 19, '#e8c84a'), (22, 19, '#b88a20'), (20, 18, '#e8c84a'), (21, 17, '#fff8d0'), (21, 20, '#b88a20')):
        sp.pixel(x, y, col)
    sp.shade(sp.mask().ellipse(29, 13.6, 6, 5.8), gold, radius=3, bias=.02)
    sp.paint(sp.mask().ellipse(31, 12.8, 2, 3.2), '#4a1a10')
    sp.pixel(31, 11, '#e8b8a0')
    # Beard, short and red, and under it the jaws.
    sp.shade(sp.mask().poly([(26, 16), (30, 17.4), (34.4, 16), (34, 19), (31, 21), (27, 19.6)]), rust, radius=2, bias=.1)
    sp.pixel(33, 20, '#2a100a')
    sp.pixel(31, 21, '#2a100a')
    for x, y in ((29, 16), (30, 16), (31, 16)):
        sp.pixel(x, y, '#3a1a10')
    for pts in ([(31, 8.4), (35, 6), (37.4, 8)], [(29, 8), (32, 4.6), (36, 4)]):
        sp.paint(sp.mask().line(pts, 1), '#7a3418')
    # The hat.
    sp.shade(sp.mask().poly([(23.4, 8), (24.4, 2.6), (27, 1.4), (29, 2.6), (31, 1.2), (33, 3), (34, 8)]), ('#3c3a20', '#5e5a30', '#827c44', '#a8a062'), radius=2.4, bias=.06)
    sp.shade(sp.mask().ellipse(28.6, 8.8, 9, 1.8), ('#3c3a20', '#5e5a30', '#989054'), radius=1.6, bias=.06)
    sp.paint(sp.mask().line([(24, 7), (33.6, 7)], 1.2), '#3a2010')
    sp.export(OUT / f'ranger-hornisse{"" if up else "-2"}.png')


def drohne(up=True):
    """A drone, the kind that has eyes over half its head, no sting and nothing to do since August. It holds up a phone."""
    sp = Sprite(36, 34, seed=8)
    fur = ('#4a2e12', '#7c5220', '#b0803a', '#d8ac62')
    dark = ('#1c1410', '#34261c', '#54402e')
    wings(sp, ((13, 12, 7.4, 5), (8.6, 14.6, 6, 3.6)), up)
    sp.shade(sp.mask().ellipse(9.6, 21, 7.6, 6), dark, radius=3.4, bias=.06)
    for x in (5, 9, 13):
        sp.paint(sp.mask().line([(x, 16 + abs(x - 9) * .3), (x - .8, 25.4 - abs(x - 9) * .3)], 1.5), '#a87a34')
    sp.shade(sp.mask().ellipse(18, 18.4, 6.4, 6.2), fur, radius=3, bias=.04)
    for _ in range(26):
        a, q = sp.r.random() * math.tau, sp.r.uniform(2, 6)
        sp.pixel(18 + math.cos(a) * q, 18.4 + math.sin(a) * q, sp.r.choice(('#e8c484', '#8a5e28', '#5c3c18')))
    for pts in ([(15, 23.4), (14, 27), (15, 29)], [(18, 24), (18.4, 28), (20, 29.4)]):
        sp.paint(sp.mask().line(pts, 1.4), '#2a1c14')
    sp.shade(sp.mask().ellipse(25, 16.4, 5, 5.2), dark, radius=2.6, bias=.02)
    sp.shade(sp.mask().ellipse(25.6, 14.4, 4.4, 4.2), ('#3a1410', '#6e2a1c', '#a44c30', '#e09a70'), radius=2.4, bias=.06)
    sp.pixel(24, 12, '#ffe8d8')
    sp.pixel(25, 12, '#ffe8d8')
    for pts in ([(27, 11), (30, 8.4), (32, 9)], [(25, 10.4), (27, 7), (29.4, 6.4)]):
        sp.paint(sp.mask().line(pts, 1), '#34261c')
    # Arm, and the phone with the lake in it.
    sp.paint(sp.mask().line([(21, 22.6), (26, 24.4), (30, 23)], 1.5), '#2a1c14')
    sp.paint(sp.mask().poly([(29, 17), (34, 18.4), (33, 27), (28, 25.6)]), '#14161a')
    sp.paint(sp.mask().poly([(30, 18.6), (33, 19.4), (32.2, 25.4), (29.4, 24.6)]), '#46c4b4')
    sp.pixel(30, 20, '#d8f4ec')
    sp.pixel(31, 20, '#a8a0a0')
    sp.pixel(29, 18, '#e84040')
    sp.export(OUT / f'drohne{"" if up else "-2"}.png')


def nixe():
    """Nixole Kidman, whom everybody takes for a nymph: an alpine newt, slate blue, dotted along the side, and a belly like
    an orange. She leans on the water as if it were a window sill, and holds what fell in last."""
    sp = Sprite(50, 44, seed=22)
    blue = ('#141c30', '#243656', '#3a5680', '#5a7ea8', '#8ab0cc')
    belly = ('#9a3a10', '#d8621c', '#f48a30', '#ffb464')
    for x0, x1, y, col in ((6, 45, 40, '#1c5a5e'), (2, 48, 41, '#2a7a7a'), (8, 44, 42, '#1c5a5e')):
        sp.paint(sp.mask().line([(x0, y + .5), (x1, y + .5)], 1), col)
    # The tail comes up once more behind her.
    sp.shade(sp.mask().taper(curve((42, 41), (49, 34), (44, 28)), 5, 1.6), blue, radius=2, bias=.02)
    sp.shade(sp.mask().poly([(15, 22), (32, 22), (35, 31), (34, 41), (13, 41), (12, 31)]), blue, radius=5, bias=.02)
    sp.shade(sp.mask().poly([(18, 23), (28, 23), (29.6, 32), (29, 41), (17, 41), (16.4, 32)]), belly, radius=5, bias=.1)
    for x, y in ((13, 28), (14, 32), (13, 36), (33, 27), (34, 31), (33, 35), (34, 38), (14, 38)):
        sp.pixel(x, y, '#dce8ec')
        sp.pixel(x + 1, y + 1, '#101828')
    # Broad head, calm mouth, eyelids at half mast.
    sp.shade(sp.mask().poly([(10, 15), (12, 8), (18, 4), (28, 4), (34, 8), (36.4, 15), (33, 21.6), (26, 24.6), (20, 24.6), (13, 21.6)]), blue, radius=5, bias=.06)
    sp.shade(sp.mask().poly([(13, 18), (23, 20.6), (33.4, 18), (31, 22.6), (25, 24.6), (21, 24.6), (15, 22.6)]), belly, radius=3, bias=.06)
    for t in range(21):
        x = 13 + t
        sp.pixel(x, 17.6 + 2.6 * math.sin(t / 20 * math.pi), '#101828')
    for x in (14.4, 31.6):
        sp.shade(sp.mask().ellipse(x, 11, 3.4, 3.2), ('#a87a14', '#e8b83c', '#fce48c'), radius=2, bias=.08)
        sp.paint(sp.mask().ellipse(x + (.5 if x < 20 else -.5), 11.8, 1.4, 1.5), '#0c0e14')
        sp.paint(sp.mask().poly([(x - 3.6, 7.4), (x + 3.6, 7.4), (x + 3.6, 10), (x - 3.6, 10)]), '#3a5680')
        sp.paint(sp.mask().line([(x - 3.4, 10), (x + 3.4, 10)], 1), '#141c30')
    sp.pixel(21, 14, '#141c30')
    sp.pixel(25, 14, '#141c30')
    for x, y in ((19, 6), (23, 5), (27, 6.4), (22, 8.6), (26, 9.6)):
        sp.pixel(x, y, '#8ab0cc')
    # Elbow on the water; in the other hand a propeller toy that nobody came back for.
    sp.shade(sp.mask().taper([(14, 27), (6, 33), (5, 39)], 4.4, 3.4), blue, radius=1.8, bias=.06)
    for dx in (-2, 0, 2):
        sp.paint(sp.mask().line([(5, 39), (5 + dx * 1.3, 41.6)], 1.2), '#5a7ea8')
    sp.shade(sp.mask().taper([(33, 27), (40, 28), (42, 23)], 4.2, 3), blue, radius=1.8, bias=.06)
    sp.paint(sp.mask().poly([(38, 19), (46, 18), (47, 22), (39, 23)]), '#2a2e34')
    sp.paint(sp.mask().poly([(39, 19.4), (45.6, 18.8), (46, 20), (39.4, 20.6)]), '#5a626a')
    for x, y in ((36, 16), (47, 15)):
        sp.paint(sp.mask().line([(x - 3, y + .6), (x + 2.6, y - .4)], 1), '#a8b0b8')
        sp.paint(sp.mask().line([(x, y), (42 + (x - 41.5) * .5, 20)], 1), '#2a2e34')
    sp.pixel(43, 21, '#e84040')
    for x in range(3, 9):
        sp.pixel(x, 42, '#b4e4dc')
    for x in range(12, 36, 3):
        sp.pixel(x, 41, '#b4e4dc')
    sp.export(OUT / 'nixe.png')


def kristall():
    """A piece of the rainbow, stood upright between three stones."""
    sp = Sprite(22, 32, seed=5)
    for m, tones in ((sp.mask().poly([(1, 27), (5, 24), (10, 26), (10, 31), (2, 31)]), ('#4a4a48', '#76746e', '#a8a49a')),
                     (sp.mask().poly([(11, 26), (17, 23), (21, 27), (20, 31), (12, 31)]), ('#4a4a48', '#807c74', '#b4aea2'))):
        sp.shade(m, tones, radius=2)
    body = [(6, 27), (4, 12), (9, 1), (15, 4), (18, 13), (15, 27)]
    m = sp.mask().poly(body).get()
    ys, xs = np.nonzero(m)
    for y, x in zip(ys, xs):
        # The colours lie across it, washed out, and every facet breaks them somewhere else.
        facet = 0 if x < 9 - (y - 1) * .06 else 1 if x < 14 else 2
        k = int((y + facet * 3 + x * .4) / 4.4) % 7
        light = (.62, .38, .16)[facet]
        base = np.array(hexc(RAINBOW[k])).astype(float)
        sp.rgb[y, x] = base * (1 - light) + np.array((250, 252, 255)) * light
        sp.alpha[y, x] = True
    for y in range(3, 27):
        sp.pixel(9 - (y - 1) * .06, y, '#ffffff')
        if y > 5:
            sp.pixel(14, y, '#5a6a8c' if y % 3 else '#8a9ab8')
    for x, y in ((6, 11), (6, 12), (7, 10), (7, 13), (12, 6), (11, 6)):
        sp.pixel(x, y, '#ffffff')
    sp.shade(sp.mask().poly([(6, 27), (9, 24.6), (15, 26), (16, 31.4), (7, 31.4)]), ('#52504c', '#8a867c', '#c0baae'), radius=2.2)
    sp.export(OUT / 'kristall.png')


def karer_tafel():
    """What is not allowed at the Karersee, in pictures: flying, swimming, skating, climbing."""
    c = Canvas(62, 56)
    r = random.Random(1520)
    c.blob(31, 52, 27, 2.6, 0, GROUND_SHADOW, shift=.02)
    for x in (11, 51):
        pole(c, x, 8, x, 52, 3.6, LARCH, r)
    rect(c, 2, 3, 60, 37, '#3a2010')
    planks(c, [(3, 4), (59, 4), (59, 36), (3, 36)], 1, LARCH, r)
    rect(c, 4.6, 5.6, 57.4, 34.4, '#f0ead6')
    rect(c, 4.6, 5.6, 57.4, 9, '#2c5a4a')
    for k, x in enumerate((11.6, 24.6, 37.6, 50.6)):
        c.disc(x, 21.6, 6.2, '#c8302a')
        c.disc(x, 21.6, 4.6, '#fbf8ee')
        ink = '#1c1a18'
        if k == 0:
            rect(c, x - 1.4, 20.8, x + 1.4, 22.6, ink)
            for s in (-1, 1):
                c.line([(x, 21.6), (x + s * 3, 19.6)], .8, ink)
                c.line([(x + s * 3 - 1.4, 19.2), (x + s * 3 + 1.4, 19.2)], .8, ink)
        elif k == 1:
            c.disc(x + 1.6, 19.8, 1.2, ink)
            c.line([(x - 3, 21.6), (x + 1, 21)], 1.4, ink)
            c.line([(x - 3.4, 23.6), (x - 1, 22.9), (x + 1, 23.6), (x + 3.4, 22.9)], .8, '#2a6a9a')
        elif k == 2:
            c.disc(x, 18.9, 1.1, ink)
            c.line([(x, 19.6), (x - .6, 22.2), (x + 1.4, 24)], 1.2, ink)
            c.line([(x - .6, 22.2), (x - 2.6, 23.4)], 1.2, ink)
            c.line([(x, 25), (x + 3, 24.8)], .7, '#6a7a8a')
        else:
            c.disc(x - 1, 18.8, 1.1, ink)
            c.line([(x - 1, 19.6), (x + .4, 22), (x + 2.4, 22)], 1.2, ink)
            c.line([(x + 1.4, 25.4), (x + 1.4, 21)], .8, '#6a4a28')
            c.line([(x - 3, 23.6), (x + 3.4, 23.6)], .8, '#6a4a28')
        c.line([(x - 3.6, 18), (x + 3.6, 25.2)], 1.2, '#c8302a')
    for x, w in ((8, 9), (19, 12), (33, 7), (43, 11)):
        c.line([(x, 31), (x + w, 31)], 1.1, '#8a8472')
    return finish(c, 'karer-tafel')


def karer_gelaender():
    """One bay of the railing at the lake: round larch, two rails, the top one worn smooth by elbows."""
    c = Canvas(60, 30)
    r = random.Random(23)
    for x in (4, 56):
        pole(c, x, 3, x, 28.6, 4, LARCH, r)
        c.disc(x - .2, 3.2, 2.1, '#b88850')
    pole(c, 0, 7, 60, 7, 3.6, ('#4e3018', '#8a5c30', '#d0a064'), r)
    pole(c, 0, 17, 60, 17, 2.8, LARCH, r)
    for x in (4, 56):
        for _ in range(7):
            a = x + r.uniform(-4, 4)
            c.line([(a, 29.4), (a + r.uniform(-1, 1), 29.4 - r.uniform(2, 5))], .7, r.choice(('#3c5a30', '#58793c')))
    return finish(c, 'karer-gelaender')


def kaeferfichte():
    """A spruce the bark beetles have finished with: grey, no needles, lichen in the twigs, the bark coming off in plates."""
    c = Canvas(48, 108)
    r = random.Random(2018)
    c.blob(24, 103, 15, 3, 0, GROUND_SHADOW, shift=.02)
    for k in range(26):
        y = 14 + k * 3
        w = (3 + k * .62) * r.uniform(.6, 1.05)
        s = 1 if k % 2 else -1
        x1, y1 = 24 + s * w, y + w * r.uniform(.16, .4)
        c.line([(24, y), (24 + s * w * .5, y + w * .06), (x1, y1)], 1.1, '#5a5148')
        c.line([(24, y - .5), (24 + s * w * .5, y + w * .06 - .5), (x1, y1 - .5)], .7, '#a89e8e')
        for q in range(int(w / 3.4)):
            t = .4 + q * .22
            a = 24 + s * w * t
            c.line([(a, y + w * .1), (a + s * 1.4, y + w * .1 + r.uniform(2, 4.6))], .6, r.choice(('#8a8070', '#7c8a68', '#a8b090')))
    c.poly([(23, 4), (25, 4), (27.4, 100), (30, 104), (18, 104), (20.6, 100)], hexc('#6a6056'))
    c.poly([(23, 4), (24, 4), (24, 104), (18, 104), (20.6, 100)], hexc('#a69a88'))
    for _ in range(12):
        y = r.uniform(40, 96)
        c.poly([(22, y), (26.4, y + r.uniform(-1, 1)), (26, y + r.uniform(3, 6)), (22.6, y + r.uniform(3, 6))], hexc(r.choice(('#4a3c30', '#5a4836', '#c8b494'))))
    for _ in range(18):
        c.disc(r.uniform(21.6, 26.4), r.uniform(30, 98), .5, '#2a1e16')
    for _ in range(20):
        x = r.uniform(12, 36)
        c.line([(x, 105), (x + r.uniform(-1.4, 1.4), 105 - r.uniform(2, 5))], .7, r.choice(('#3c5a30', '#58793c', '#8a7a4c')))
    return finish(c, 'kaeferfichte')


def guest(name, tag, dress):
    """One of the hens of the hen sheet, standing still, in a costume."""
    folder = OUT.parent.parent / 'characters'
    sheet = json.loads((folder / 'hen.json').read_text())
    start = next(t['from'] for t in sheet['meta']['frameTags'] if t['name'] == tag)
    f = sheet['frames'][str(start)]['frame'] if isinstance(sheet['frames'], dict) else sheet['frames'][start]['frame']
    img = Image.open(folder / 'hen.png').convert('RGBA').crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
    box = img.getbbox()
    pad = 14
    a = np.zeros((box[3] - box[1] + pad, box[2] - box[0] + 2 * pad, 4), np.uint8)
    a[pad:, pad:-pad] = np.array(img.crop(box))
    dress(a, pad)
    out = Image.fromarray(a)
    out.crop(out.getbbox()).save(OUT / f'{name}.png')


def paint(a, pts, cols, only=None, ink=True):
    """A patch on the guest: lit at the upper left, dark at the lower right, outlined. `only` keeps it on the feathers."""
    h, w = a.shape[:2]
    m = Image.new('L', (w * 4, h * 4), 0)
    ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    mask = np.array(m.resize((w, h), Image.Resampling.BOX)) > 127
    if only is not None:
        mask &= only
    ys, xs = np.nonzero(mask)
    lo, hi = (xs + ys).min(), (xs + ys).max()
    pad = np.pad(mask, 1)
    inner = pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
    for y, x in zip(ys, xs):
        t = (x + y - lo) / max(1, hi - lo)
        a[y, x] = (*(INK if ink and not inner[y, x] else hexc(cols[min(len(cols) - 1, int(t * len(cols)))])), 255)
    return mask


def einhorn(a, pad):
    """The third unicorn today: a horn on an elastic band, and a mane in seven colours."""
    neck = ((21, 1), (25, 5), (27, 10), (29, 15), (33, 19), (38, 22), (44, 24))
    for k in range(6, -1, -1):
        x, y = neck[k][0] + pad, neck[k][1] + pad
        paint(a, [(x - 5, y - 2), (x + 1, y - 5), (x + 6, y - 1), (x + 5, y + 5), (x - 2, y + 5)], (RAINBOW[k],))
    x, y = 13 + pad, 5 + pad
    paint(a, [(x - 4, y), (x - 9, y - 17), (x + 4, y - 2)], ('#fff6d0', '#f4d680', '#d8a848'))
    for k in range(3):
        for d in range(4 - k):
            a[y - 4 - k * 4 + d // 2, x - 4 - k + d] = (*hexc('#b07a24'), 255)
    for d in range(16):
        a[y + 4 + d, x + 6 + d // 5] = (*hexc('#e8e4f4'), 255)


def prinzessin(a, pad):
    """An ice queen from the coach park: a pale blue cape with snowflakes and a tin crown."""
    feathers = a[..., 3] > 0
    cape = paint(a, [(25 + pad, 20 + pad), (45 + pad, 17 + pad), (48 + pad, 34 + pad), (46 + pad, 66 + pad), (4 + pad, 66 + pad), (2 + pad, 44 + pad), (12 + pad, 30 + pad)],
                 ('#eaf6fc', '#c0e2f4', '#94c8e8', '#6ea6d4'), only=feathers)
    for x, y in ((18, 40), (30, 30), (34, 46), (22, 56), (40, 58), (11, 52), (42, 26)):
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            if cape[y + pad + dy, x + pad + dx]:
                a[y + pad + dy, x + pad + dx] = (255, 255, 255, 255)
    x, y = 45 + pad, 5 + pad
    paint(a, [(x - 8, y + 3), (x - 9, y - 6), (x - 5, y - 2), (x - 2, y - 9), (x + 1, y - 2), (x + 6, y - 6), (x + 5, y + 3)], ('#fff2b0', '#f0cc50', '#c08a24'))
    a[y - 1:y + 1, x - 3:x - 1] = (*hexc('#4ab4e8'), 255)


ALL = {
    'latemar': latemar, 'karer-mond': karer_mond, 'karer-regenbogen': karer_regenbogen, 'kupferstecher': kupferstecher,
    'karer-stumpf': karer_stumpf, 'ranger-hornisse': ranger_hornisse, 'ranger-hornisse-2': lambda: ranger_hornisse(False),
    'drohne': drohne, 'drohne-2': lambda: drohne(False), 'nixe': nixe, 'kristall': kristall, 'karer-tafel': karer_tafel,
    'karer-gelaender': karer_gelaender, 'kaeferfichte': kaeferfichte,
    'gast-einhorn': lambda: guest('gast-einhorn', 'idle_w', einhorn), 'gast-prinzessin': lambda: guest('gast-prinzessin', 'idle_ne', prinzessin),
}

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        ALL[name]()
        print(name)
