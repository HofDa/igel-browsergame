"""The quest in Sexten: five summits that tell the time, a rooster who may not crow, and the people who would not let him.
Same studio primitives and pixel scale as make_beutezug_landmarks.py.

Run: uv run --with pillow --with numpy python tools/art/make_sonnenuhr.py [names]
"""
import math
import random
import sys

from make_beutezug_landmarks import GROUND_SHADOW, LARCH, LARCH_DARK, crag
from make_flowers import OUT, Canvas, hexc
from make_landmarks import clipped, dabs, finish, grass_fringe, planks, pole, rect
from pixelform import Sprite

# Where each summit stands in the picture; SonnenuhrStory.ts counts on these.
SUMMITS = (40, 104, 168, 232, 296)


def sonnenuhr():
    """The Sexten sundial from the left: Neuner, Zehner, Elfer, Zwölfer, Einser, over a dark belt of forest."""
    c = Canvas(368, 108)
    r = random.Random(1012)
    haze = ('#565a6e', '#777c90', '#a0a4b4')
    crag(c, [(4, 92), (16, 66), (60, 58), (76, 66), (100, 56), (136, 60), (150, 52), (200, 54), (262, 56), (276, 62), (300, 52), (322, 46), (338, 42), (352, 48), (367, 52), (367, 92)], 96, haze, r, slab=6)
    rose, grey = ('#6e5c5c', '#b89c8c', '#f0d6bc'), ('#625a60', '#a0928c', '#dccab8')
    peaks = (
        # Neuner: a broad old shoulder.
        ([(8, 94), (16, 70), (24, 54), (31, 44), (36, 38), (41, 36), (47, 41), (53, 52), (62, 62), (74, 94)], grey),
        # Zehner: a step, and then the tower.
        ([(72, 94), (78, 70), (84, 58), (89, 56), (93, 40), (98, 32), (103, 25), (108, 27), (111, 38), (118, 46), (122, 62), (136, 94)], rose),
        # Elfer: a saw.
        ([(134, 94), (140, 66), (144, 48), (148, 50), (152, 34), (156, 38), (160, 24), (164, 28), (168, 15), (172, 25), (176, 22), (180, 36), (184, 32), (188, 50), (194, 58), (204, 94)], grey),
        # Zwölfer: the one everybody looks at.
        ([(198, 94), (206, 66), (212, 50), (215, 34), (220, 26), (224, 14), (229, 6), (234, 5), (239, 12), (243, 24), (248, 30), (251, 48), (258, 62), (268, 94)], rose),
        # Einser: a wall towards the valley, a slope behind it.
        ([(262, 94), (268, 62), (274, 50), (280, 44), (286, 42), (293, 30), (299, 28), (304, 34), (308, 54), (314, 66), (328, 94)], grey),
    )
    for (pts, tones), x in zip(peaks, SUMMITS):
        crag(c, pts, 96, tones, r, slab=4.6, cx=x)
        top = min(p[1] for p in pts)

        def shade(l, x=x, top=top):
            # The east sides are in the dark already, along one ragged edge.
            edge = [(x + 2 + r.uniform(-2, 3) + (y - top) * .1, y) for y in range(int(top) - 2, 98, 6)]
            for (xa, ya), (xb, yb) in zip(edge, edge[1:]):
                u = xa
                while u < x + 44:
                    w = r.uniform(3, 6)
                    l.poly([(u, ya), (u + w + .4, ya), (u + w + .4, yb + .4), (u + xb - xa, yb + .4)], hexc(r.choice(('#4a4660', '#544f6a', '#605a74', '#423e58'))))
                    u += w
        clipped(c, pts, shade)

        def snow(l, x=x, top=top):
            for _ in range(8):
                y = r.uniform(top + 5, 84)
                u = x + r.uniform(-1, 1) * (4 + (y - top) * .3)
                w = r.uniform(2, 4.6)
                l.poly([(u - w, y), (u + w, y - 1), (u + w * .5, y + 1.2)], hexc('#f4f6f8' if u < x else '#a8b0cc'))
        clipped(c, pts, snow)
    for x in (72, 136, 200, 264):
        c.poly([(x - 1.6, 66), (x + 1.6, 66), (x + 15, 96), (x - 15, 96)], hexc('#9a8c80'))
        for _ in range(40):
            t = r.random()
            c.disc(x + r.uniform(-14, 14) * t, 67 + t * 28, r.uniform(.5, 1.1), r.choice(('#b8a898', '#d8c8b4', '#7c7068')))
    # The forest, spruce by spruce, and a strip of hay meadow in front of it.
    belt = [(3, 105), (4, 90), (367, 90), (367, 105)]
    c.poly(belt, hexc('#12261c'))
    for _ in range(365):
        x, y = r.uniform(6, 365), r.uniform(90, 104)
        h = r.uniform(7, 13)
        col = r.choice(('#16301f', '#1e4028', '#285232', '#336440'))
        c.poly([(x - 2.4, y), (x, y - h), (x + 2.4, y)], hexc(col))
        c.line([(x - .7, y - h * .3), (x - .2, y - h * .8)], .7, '#4a7c50')
    grass_fringe(c, 4, 365, 106, 64, r)
    return finish(c, 'sonnenuhr')


def zelt(name, lit):
    """A bell tent for people who like nature and have a socket in it."""
    c = Canvas(98, 82)
    r = random.Random(340)
    c.blob(49, 76, 44, 4, 0, GROUND_SHADOW, shift=.02)
    planks(c, [(5, 72), (93, 72), (95, 78), (3, 78)], 2, LARCH, r, vertical=False)
    dark, mid, light = ('#8a7450', '#d8bc84', '#fbe8b4') if lit else ('#5c5a58', '#8e8a80', '#b8b2a4')
    c.poly([(10, 52), (88, 52), (88, 73), (10, 73)], hexc(mid))
    c.poly([(70, 52), (88, 52), (88, 73), (70, 73)], hexc(dark))
    for x in range(14, 88, 7):
        c.line([(x, 52), (x + .6, 73)], .7, dark)
    c.poly([(49, 7), (92, 53), (6, 53)], hexc(mid))
    c.poly([(49, 7), (92, 53), (64, 53)], hexc(dark))
    c.poly([(49, 7), (30, 53), (12, 53)], hexc(light))
    for x in (22, 38, 58, 74):
        c.line([(49, 8), (x, 53)], .8, dark)
    for k in range(9):
        x = 8 + k * 9.4
        c.poly([(x, 52), (x + 9.4, 52), (x + 4.7, 57)], hexc(light if x < 60 else mid))
    # The door: a glimpse of a real bed, or nothing.
    c.poly([(40, 74), (43, 40), (49, 32), (55, 40), (58, 74)], hexc('#ffd67a' if lit else '#25282e'))
    if lit:
        c.poly([(43, 74), (45, 60), (56, 60), (57, 74)], hexc('#fff6e0'))
        rect(c, 45.6, 58, 50, 61, '#d86a54')
        c.disc(49, 44, 2.4, '#fff8dc')
    c.poly([(36, 74), (41, 40), (49, 31), (45, 48), (40, 74)], hexc(light))
    c.poly([(62, 74), (57, 40), (49, 31), (53, 48), (58, 74)], hexc(mid))
    c.line([(49, 8), (49, 3)], 1.4, '#4a2c14')
    c.poly([(49, 2.6), (59, 4.6), (49, 7)], hexc('#d8a83a'))
    # Fairy lights, on or off, and the sign: a mouse on gold.
    for k in range(10):
        t = k / 9
        x, y = 8 + t * 82, 49 + math.sin(t * math.pi) * 6
        c.disc(x, y, 1.3, '#fff2a8' if lit else '#6a675e')
    rect(c, 72, 60, 86, 70, '#3a2410')
    rect(c, 73, 61, 85, 69, '#d8a83a')
    c.disc(79, 66, 2.3, '#5a3a14')
    c.disc(77, 63.4, 1.4, '#5a3a14')
    c.disc(81, 63.4, 1.4, '#5a3a14')
    for x in (7, 91):
        c.line([(x, 54), (x + (-4 if x < 40 else 4), 75)], .7, '#d8ccb0')
    grass_fringe(c, 4, 94, 79, 16, r)
    return finish(c, name)


def hausordnung():
    """The house rules: a clock with five times and, beside each, what one may do then."""
    c = Canvas(46, 56)
    r = random.Random(5)
    c.blob(23, 52, 18, 2.6, 0, GROUND_SHADOW, shift=.02)
    for x in (9, 37):
        pole(c, x, 8, x, 52, 3.2, LARCH_DARK, r)
    rect(c, 2, 3, 44, 38, '#3a2410')
    rect(c, 3.4, 4.4, 42.6, 36.6, '#f6f0dc')
    rect(c, 3.4, 4.4, 42.6, 10.6, '#d8a83a')
    for k, w in enumerate((5, 4, 6, 3, 5, 4)):
        rect(c, 9 + k * 5, 6.4, 9 + k * 5 + w * .7, 8.6, '#4a2c10')
    for k, w in enumerate((20, 15, 22, 18, 24)):
        y = 14 + k * 4.6
        c.disc(8, y, 1.9, '#4a2c10')
        c.disc(8, y, 1.2, '#f6f0dc')
        a = (9 + k) / 12 * math.tau
        c.line([(8, y), (8 + math.sin(a) * 1.2, y - math.cos(a) * 1.2)], .5, '#4a2c10')
        rect(c, 12, y - .9, 12 + w, y + .8, '#6a6458')
    c.poly([(0.6, 4.6), (23, -.4), (45.4, 4.6), (45.4, 6), (23, 1.6), (.6, 6)], hexc('#7a4a22'))
    grass_fringe(c, 6, 40, 53, 8, r)
    return finish(c, 'hausordnung')


def fruehstueck():
    """Breakfast included: a white cloth, a tower of rolls, eggs, juice, and a sign that nobody has read."""
    c = Canvas(74, 50)
    r = random.Random(9)
    c.blob(37, 46, 34, 3, 0, GROUND_SHADOW, shift=.02)
    c.poly([(3, 22), (71, 22), (70, 45), (66, 42), (60, 45), (53, 42), (46, 45), (38, 42), (30, 45), (23, 42), (15, 45), (9, 42), (4, 45)], hexc('#d8dce0'))
    c.poly([(3, 22), (30, 22), (30, 45), (23, 42), (15, 45), (9, 42), (4, 45)], hexc('#f4f6f6'))
    for x in (12, 21, 33, 44, 55, 64):
        c.line([(x, 24), (x + .6, 43)], .8, '#a8b0b8')
    c.poly([(1, 18), (73, 18), (72, 23), (2, 23)], hexc('#ffffff'))
    c.line([(2, 23), (72, 23)], .8, '#a8b0b8')
    for x, y in ((9, 16.4), (15, 16.8), (21, 16.4), (12, 12), (18, 12), (15, 7.8)):
        c.blob(x, y, 3.7, 2.8, 0, ('#7a4418', '#c8843a', '#f0bc6c'), shift=.2)
        c.line([(x - 1.4, y - 1), (x + 1.4, y - .6)], .6, '#8a5220')
    for x in (30, 35, 40):
        c.poly([(x - 1.8, 16), (x + 1.8, 16), (x + 1, 19), (x - 1, 19)], hexc('#4a7aa0'))
        c.blob(x, 14, 1.8, 2.6, 0, ('#b89c78', '#ecd8b8', '#fff6e4'), shift=.2)
    rect(c, 46, 6, 53, 18.4, '#c8dce4')
    rect(c, 47, 9, 52, 17.6, '#f0a030')
    rect(c, 47, 9, 48.4, 17.6, '#ffc868')
    c.blob(62, 16, 7, 2.6, 0, ('#9a9ea4', '#d8dce0', '#ffffff'), shift=.1)
    for x, col in ((58, '#d8684c'), (61, '#e8a090'), (64, '#f0c04a'), (67, '#d8684c')):
        c.blob(x, 14.4, 2.2, 1.4, 0, (col, col, '#fff0d8'), shift=.1)
    return finish(c, 'fruehstueck')


def rollkoffer():
    """A suitcase with four wheels, for a meadow."""
    sp = Sprite(18, 26, seed=4)
    sp.paint(sp.mask().line([(6, 1.6), (6, 9)], 1.2), '#8a929a')
    sp.paint(sp.mask().line([(12, 1.6), (12, 9)], 1.2), '#8a929a')
    sp.paint(sp.mask().line([(5.6, 1.6), (12.4, 1.6)], 1.8), '#3a3e44')
    sp.shade(sp.mask().poly([(3, 8), (15, 8), (15.6, 22), (2.6, 22)]), ('#5a1c2a', '#a83a48', '#e0707a'), radius=3)
    for x in (6, 9, 12):
        sp.paint(sp.mask().line([(x, 10), (x, 20)], .9), '#742634')
    for x in (4.6, 13.4):
        sp.paint(sp.mask().ellipse(x, 23.4, 1.7, 1.7), '#1c1c20')
    sp.pixel(12, 12, '#f0d060')
    sp.pixel(13, 12, '#f0d060')
    sp.export(OUT / 'rollkoffer.png')


def hahn(crowing=False):
    """Hahn Solo: a rooster on a fence post, in a waistcoat, with the rest of a voice."""
    sp = Sprite(60, 72, seed=1977)
    green = ('#0e2a26', '#1c5a4c', '#349078', '#74d0a4')
    gold = ('#7a3a10', '#c4741e', '#f0ac3c', '#ffe08a')
    rust = ('#4a1a10', '#8a3418', '#c05a28', '#e89048')
    # The post he keeps to, and that he pays for.
    sp.shade(sp.mask().poly([(25, 53), (36, 53), (37, 70), (24, 70)]), ('#3a2210', '#6e4622', '#a87440', '#c89858'), radius=3)
    sp.shade(sp.mask().poly([(23, 51), (38, 51), (38, 55), (23, 55)]), ('#4e3018', '#8a5c30', '#c89858'), radius=1.6)
    for x, y in ((28, 60), (32, 64), (29, 67)):
        sp.paint(sp.mask().line([(x, y), (x, y + 3)], .8), '#4e3018')
    # Tail: sickle feathers, one over the other.
    for pts, w in (([(17, 38), (8, 32), (4, 40), (5, 49)], 4.4), ([(17, 36), (7, 26), (2, 30), (1, 40)], 4.4), ([(18, 34), (10, 19), (4, 19), (2, 27)], 4.6), ([(20, 33), (15, 15), (9, 11), (5, 15)], 4.4)):
        sp.shade(sp.mask().taper(pts, w + 1.4, 1.6), green, radius=2)
    up = 5 if crowing else 0
    sp.shade(sp.mask().poly([(15, 36), (20, 30), (30, 29), (38, 28), (42, 34), (40, 43), (33, 49), (23, 49), (16, 44)]), rust, radius=6)
    sp.shade(sp.mask().poly([(18, 35), (27, 32), (34, 36), (31, 43), (22, 43)]), gold, radius=3.4)
    sp.paint(sp.mask().line([(21, 41), (30, 41)], 1), '#7a3a10')
    sp.paint(sp.mask().line([(20, 38), (31, 38.6)], 1), '#7a3a10')
    # The waistcoat. Black, and it has seen better meadows.
    sp.shade(sp.mask().poly([(33, 31), (41, 29), (43, 36), (40, 44), (34, 47), (31, 42)]), ('#14161a', '#2a2e34', '#464c54'), radius=3)
    sp.pixel(38, 36, '#c8a040')
    sp.pixel(38, 40, '#c8a040')
    for x in (27, 34):
        sp.paint(sp.mask().line([(x, 48), (x, 52)], 1.8), '#d8a02c')
        sp.paint(sp.mask().line([(x - 2, 52), (x + 3, 52)], 1.3), '#d8a02c')
    hx, hy = 41 + (1 if crowing else 0), 17 - up
    sp.shade(sp.mask().poly([(31, 32), (34, 22 - up), (hx - 4, hy - 2), (hx + 4, hy + 2), (hx + 2, hy + 9), (43, 33), (37, 36)]), gold, radius=3.6)
    sp.shade(sp.mask().ellipse(hx, hy, 5.4, 5), gold, radius=3)
    # Comb, wattles, and an eye that has slept badly.
    red = ('#7a1418', '#c82a2c', '#f05c50')
    sp.shade(sp.mask().poly([(hx - 6, hy - 3), (hx - 7, hy - 9), (hx - 3, hy - 6), (hx - 2, hy - 11), (hx + 1, hy - 6), (hx + 4, hy - 9), (hx + 5, hy - 3), (hx, hy - 3.6)]), red, radius=2)
    if crowing:
        sp.shade(sp.mask().poly([(hx + 3, hy - 2), (hx + 12, hy - 8), (hx + 6, hy + 1)]), ('#7a5a14', '#d8a02c', '#ffdc70'), radius=1.4)
        sp.shade(sp.mask().poly([(hx + 3, hy + 2), (hx + 11, hy + 1), (hx + 4, hy + 4.4)]), ('#7a5a14', '#d8a02c', '#ffdc70'), radius=1.4)
        sp.paint(sp.mask().poly([(hx + 4, hy + 1), (hx + 9, hy - 2), (hx + 8, hy + 1)]), '#7a1418')
        sp.paint(sp.mask().line([(hx - 1, hy - 1), (hx + 2, hy - 1.4)], 1), '#1a1010')
    else:
        sp.shade(sp.mask().poly([(hx + 4, hy - 1.6), (hx + 11, hy + 1.4), (hx + 4, hy + 3.4)]), ('#7a5a14', '#d8a02c', '#ffdc70'), radius=1.4)
        sp.pixel(hx + 1, hy - 1, '#1a1010')
        sp.pixel(hx + 2, hy - 1, '#1a1010')
        sp.pixel(hx + 1, hy, '#fff4d0')
        sp.paint(sp.mask().line([(hx - .6, hy - 2.4), (hx + 3, hy - 1.8)], 1), '#7a3a10')
    sp.shade(sp.mask().ellipse(hx + 3, hy + 7, 2, 3.4), red, radius=1.6)
    sp.export(OUT / f'hahn{"-2" if crowing else ""}.png')


ALL = {
    'sonnenuhr': sonnenuhr, 'glampingzelt': lambda: zelt('glampingzelt', True), 'glampingzelt-2': lambda: zelt('glampingzelt-2', False),
    'hausordnung': hausordnung, 'fruehstueck': fruehstueck, 'rollkoffer': rollkoffer, 'hahn': hahn, 'hahn-2': lambda: hahn(True),
}

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        ALL[name]()
        print(name)
