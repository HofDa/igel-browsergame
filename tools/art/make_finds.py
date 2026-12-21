"""What the hedgehog finds and picks up, and a few plants and signs along the way. Small things need
clear shapes: one lit volume, a few tones, a highlight. Sizes match the first drawings.

Run: uv run --with pillow --with numpy python tools/art/make_finds.py [name ...]
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_flowers import OUT, Canvas, hexc  # noqa: E402
from make_landmarks import dabs, finish, pole, rect  # noqa: E402
from pixelform import Sprite, curve, dome, wobble  # noqa: E402

LEAF_TONES = (('#7a2e12', '#c05a20', '#f0a050'), ('#8a5a14', '#d0a02c', '#f8dc70'), ('#7a1e16', '#b83624', '#ec7450'))
NUT = ('#4a2410', '#8a4a20', '#c47c3c', '#f0b878')
GREEN = ('#24481a', '#44782a', '#78b040', '#b4dc70')


def fallen_leaf(s, x, y, ln, ang, tones):
    ca, sa = math.cos(ang), math.sin(ang)
    pts = [(x + u * ln * ca - v * ln * sa, y + u * ln * sa + v * ln * ca) for u, v in ((-.5, 0), (-.2, -.3), (.2, -.26), (.55, 0), (.2, .26), (-.2, .3))]
    s.shade(s.mask().poly(pts), tones, radius=1.)
    s.paint(s.mask().line([pts[0], pts[3]], .5), tones[0])


def shroom(s, x, y, h, w, cap, stem=('#a8946c', '#e4d6b0', '#fffaec'), thick=2.4, high=.95):
    """A mushroom standing at (x, y): bellied stem, gills in shadow, a domed cap w wide each way."""
    s.shade(s.mask().poly([(x - thick * .5, y - h)] + curve((x - thick * .6, y - h * .5), (x - thick, y - 1), (x - thick * .7, y)) + [(x + thick * .7, y)] + curve((x + thick, y - 1), (x + thick * .6, y - h * .5), (x + thick * .5, y - h))), stem, radius=1.4)
    s.paint(s.mask().ellipse(x, y - h + .4, w * .86, 1.1), stem[0])
    return s.shade(s.mask().poly(dome(x, y - h, w, w * high) + curve((x + w, y - h + 1), (x, y - h + 1.8), (x - w, y - h + 1))), cap, radius=2.2)


def acorn():
    s = Sprite(11, 14, seed=1)
    s.shade(s.mask().poly(curve((1.6, 5), (1.4, 11), (5.5, 13.4)) + curve((9.6, 11), (9.4, 8), (9.4, 5))), ('#6a3c10', '#b4742a', '#e8b050', '#ffe49c'), radius=2.2)
    s.shade(s.mask().poly([(.4, 6)] + curve((.4, 1.4), (10.6, 1.4), (10.6, 6)) + curve((8, 7.4), (3, 7.4), (.4, 6))), ('#4a3818', '#80683a', '#b89c5c'), radius=1.6)
    for x, y in ((3, 4), (5, 3), (7, 4), (4, 5), (6, 5), (8, 5)):
        s.pixel(x, y, '#5c4822')
    s.paint(s.mask().line([(5.5, 2), (6.4, .5)], 1), '#5a4420')
    s.pixel(3, 8, '#fff4c8')
    s.export(OUT / 'acorn.png')


def hazelnut():
    s = Sprite(11, 12, seed=2)
    s.shade(s.mask().poly([(5.5, .8)] + curve((9, 2.6), (11, 6), (9.6, 9.6)) + curve((7, 11.8), (4, 11.8), (1.4, 9.6)) + curve((0, 6), (2, 2.6), (5.5, .8))), NUT, radius=2.6)
    s.shade(s.mask().poly([(1.4, 8.6), (3, 8), (5.5, 8.8), (8, 8), (9.6, 8.6)] + curve((9, 11.6), (2, 11.6), (1.4, 8.6))), ('#8a6c3c', '#d0b07c', '#f4e0b4'), radius=1.4)
    s.paint(s.mask().line([(7, 3), (8, 7)], .6), NUT[1])
    s.pixel(3, 4, '#ffe4b8')
    s.pixel(3, 5, '#ffe4b8')
    s.export(OUT / 'hazelnut.png')


def snail_shell():
    s = Sprite(14, 12, seed=4)
    shell = ('#6a4414', '#b88434', '#ecc470', '#fff0bc')
    s.shade(s.mask().poly([(6, 9), (1.4, 8), (.6, 11), (7, 11.4)]), ('#8a7048', '#d4b888', '#fff0d0'), radius=1.2)
    s.shade(s.mask().ellipse(7.6, 5.8, 6, 5.4), shell, radius=2.6)
    pts = [(8 + math.cos(t) * (4.6 - t * .42), 5.8 + math.sin(t) * (4.1 - t * .38)) for t in (i * .4 for i in range(24))]
    s.paint(s.mask().line(pts, .8), '#7a3c14')
    s.pixel(5, 2, '#fffbe4')
    s.pixel(6, 2, '#fffbe4')
    s.pixel(8, 5, '#fff0bc')
    s.export(OUT / 'snail-shell.png')


def rosehip():
    s = Sprite(10, 14, seed=5)
    s.paint(s.mask().line(curve((5, 4), (5, 2), (6.6, .6)), 1.1), '#4c7428')
    s.shade(s.mask().poly([(3, 3.4)] + curve((-1, 7), (2, 12), (5, 12)) + curve((8, 12), (11, 7), (7, 3.4))), ('#7a100c', '#cc2a18', '#f46038', '#ffb088'), radius=2.2)
    for x in (3, 5, 7):
        s.paint(s.mask().line([(5, 11.4), (x, 13.6)], .8), '#3c2814')
    s.pixel(3, 5, '#fff0e0')
    s.pixel(3, 6, '#ffd8c0')
    s.export(OUT / 'rosehip.png')


def marble():
    s = Sprite(9, 9, seed=6)
    m = s.shade(s.mask().ellipse(4.5, 4.5, 4.2, 4.2), ('#1c5078', '#4aa4cc', '#a4e0f0', '#f0fdff'), radius=2.4)
    s.paint(s.mask().line(curve((1.4, 6.6), (4, 1), (7.6, 4)), 1.3).get() & m, '#f05030')
    s.paint(s.mask().line(curve((2.8, 7.8), (5, 3.4), (8, 5.4)), .9).get() & m, '#ffd040')
    s.pixel(2, 2, '#ffffff')
    s.pixel(3, 2, '#ffffff')
    s.pixel(6, 7, '#dcf8ff')
    s.export(OUT / 'marble.png')


def walnut():
    s = Sprite(12, 12, seed=7)
    t = ('#5a3c18', '#9a7038', '#cca464', '#f4d8a0')
    m = s.shade(s.mask().poly(wobble(6, 6.2, 5.2, 5.2, .04, 3)), t, radius=2.6)
    for pts in (curve((6, .8), (4.8, 6), (6, 11.4)), curve((3.4, 2.4), (1.6, 5), (3.4, 6.4)), curve((3.4, 7.6), (2.4, 9), (4, 10)), curve((8.4, 2.4), (10.4, 4.6), (8.4, 6)), curve((8.4, 7), (9.8, 8), (8, 9.8))):
        s.paint(s.mask().line(pts, .7).get() & m, t[0] if pts[0][0] == 6 else t[1])
    s.pixel(4, 3, t[3])
    s.pixel(7, 3, t[3])
    s.export(OUT / 'walnut.png')


def chestnut():
    s = Sprite(14, 13, seed=8)
    husk = ('#4a5a14', '#88982c', '#c4d060', '#f0f4a4')
    m = s.mask()
    for k in range(16):
        a = k / 16 * math.tau
        m.taper([(7, 7.6), (7 + math.cos(a) * 6.8, 7.6 + math.sin(a) * 5.2)], 2.2, .7)
    m.ellipse(7, 7.8, 5.2, 4)
    s.shade(m, husk, radius=1.8, texture=.1)
    s.paint(s.mask().ellipse(7, 6.4, 4.4, 3.4), '#f4ecc0')
    s.shade(s.mask().poly([(7, 1.4)] + curve((11, 3), (11.4, 6), (10, 9)) + curve((8, 10), (6, 10), (4, 9)) + curve((2.6, 6), (3, 3), (7, 1.4))), ('#3c140a', '#7c2c14', '#b85428', '#ec9458'), radius=2.2)
    s.paint(s.mask().line([(5, 9.2), (9, 9.2)], 1), '#e0c088')
    s.pixel(5, 4, '#ffe0c0')
    s.pixel(5, 5, '#ffc898')
    s.export(OUT / 'chestnut.png')


def beechnuts():
    s = Sprite(14, 11, seed=9)
    cup = ('#4a2c12', '#8a5a2c', '#c08c50')
    for tip in ((.6, 3), (3.6, .8), (7, 1.4), (8.6, 4.4)):
        s.shade(s.mask().taper([(4.6, 8), tip], 4, 1), cup, radius=1.2)
    s.shade(s.mask().ellipse(4.4, 8, 3.6, 2.6), cup, radius=1.4)
    s.paint(s.mask().ellipse(4.6, 6, 1.8, 1.2), '#f0dcac')
    for x, y in ((8.6, 10), (12, 9.4)):
        s.shade(s.mask().poly([(x - 1.9, y + .6), (x + 1.7, y + .6), (x, y - 4.4)]), ('#4c1e0c', '#94481c', '#d8884c'), radius=1.2)
        s.pixel(x - .6, y - 1.6, '#ffd09c')
    s.export(OUT / 'beechnuts.png')


def mushroom_small():
    s = Sprite(10, 11, seed=10)
    shroom(s, 5, 10.6, 5.4, 4.4, ('#6a2c0e', '#b86428', '#ec9c54', '#ffd8a0'), thick=1.8, high=.8)
    s.pixel(3, 2, '#fff0d4')
    s.export(OUT / 'mushroom-small.png')


def beetle_shell():
    s = Sprite(11, 13, seed=11)
    t = ('#083c34', '#0e8060', '#38d090', '#c0ffd8')
    s.shade(s.mask().ellipse(5.5, 2.4, 3, 2), t[:3], radius=1.4)
    s.shade(s.mask().poly([(5.4, 3)] + curve((.4, 3), (-.4, 9), (5.4, 12.6))), t, radius=2.)
    s.shade(s.mask().poly([(5.6, 3)] + curve((10.6, 3), (11.4, 9), (5.6, 12.6))), ('#083c34', '#0c6c68', '#28acb0'), radius=2.)
    s.paint(s.mask().line([(5.5, 3.4), (5.5, 12)], .6), '#042420')
    s.pixel(3, 5, '#f4fff4')
    s.pixel(3, 6, '#f4fff4')
    s.pixel(8, 9, '#c89cf0')
    s.export(OUT / 'beetle-shell.png')


def vernatsch_grape():
    s = Sprite(20, 24, seed=12)
    stem = ('#4a2c12', '#8a5a2c', '#c08c50')
    s.shade(s.mask().line([(10, 7), (9.4, 1.4)], 1.5), stem, radius=1.)
    s.shade(s.mask().line([(7, 1.4), (12, 1.6)], 1.3), stem, radius=1.)
    s.shade(s.mask().poly([(10.4, 5), (11, 1.4), (14, 2), (16, .4), (17, 3), (19.6, 4.4), (16.6, 6), (15.6, 8.4), (13, 6.6)]), GREEN, radius=1.6)
    s.paint(s.mask().line([(11, 4.6), (17, 3.6)], .6), GREEN[3])
    g = ('#2c0c30', '#5c1c50', '#983c78', '#dc90b8')
    for y, xs in ((21, (10,)), (18, (8, 12)), (14.6, (6, 10, 14)), (11, (4.4, 8.2, 12, 15.6)), (8, (6.6, 10.4, 14))):
        for x in xs:
            s.shade(s.mask().ellipse(x, y, 2.5, 2.4), g, radius=1.4)
            s.pixel(x - 1, y - 1, '#ffd8ec')
    s.export(OUT / 'vernatsch-grape.png')


def fly_agaric():
    s = Sprite(28, 22, seed=13)
    red = ('#74100c', '#c82418', '#f0503c', '#ff9c84')
    fallen_leaf(s, 15, 19.4, 6, .3, LEAF_TONES[1])
    for x, y, h, w in ((9.4, 20, 9.6, 7.6), (21, 20.8, 6, 5)):
        m = shroom(s, x, y, h, w, red, thick=3 if w > 6 else 2.2)
        s.shade(s.mask().poly([(x - 2.6, y - h * .55), (x + 2.6, y - h * .55), (x + 3, y - h * .55 + 1.7), (x - 3, y - h * .55 + 1.7)]), ('#a8946c', '#f0e6cc', '#ffffff'), radius=1.)
        for u, v, d in ((-.62, .3, 1.), (-.2, .62, 1.3), (.3, .36, 1.1), (.68, .16, .9), (-.1, .16, .8), (.4, .74, .8)):
            s.paint(s.mask().ellipse(x + u * w, y - h - v * w * .86, d, d * .8).get() & m, '#fffaf0')
    fallen_leaf(s, 4, 20.4, 6, -.3, LEAF_TONES[0])
    fallen_leaf(s, 25, 21, 5, .5, LEAF_TONES[1])
    s.export(OUT / 'fly-agaric.png')


def porcini():
    s = Sprite(26, 20, seed=14)
    cap = ('#4a200c', '#8a4c22', '#c48044', '#f0bc80')
    for x, y, h, w, th in ((9.4, 19, 7.6, 7.6, 5), (20, 19.4, 5, 5, 3.8)):
        shroom(s, x, y, h, w, cap, stem=('#a88c5c', '#e8d4a4', '#fff6dc'), thick=th, high=.78)
        s.paint(s.mask().line([(x - w * .5, y - h - w * .62), (x - w * .1, y - h - w * .78)], .8), '#ffe4bc')
    fallen_leaf(s, 14.6, 18.6, 6, -.4, LEAF_TONES[0])
    s.export(OUT / 'porcini.png')


def windfall():
    s = Sprite(44, 16, seed=16)
    red, gold = ('#741410', '#c42e20', '#f06c4c', '#ffc09c'), ('#746414', '#bcac2c', '#ece06c', '#fffcc0')
    fallen_leaf(s, 10, 13.6, 6, .4, LEAF_TONES[1])
    fallen_leaf(s, 32, 5, 6, -.5, LEAF_TONES[0])
    for x, y, kind in ((14, 7, 'a'), (28, 7.4, 'p'), (5, 9.4, 'g'), (38.6, 8.4, 'a'), (20.4, 11, 'a'), (33.4, 11.4, 'g')):
        if kind == 'p':
            s.shade(s.mask().poly([(x + 1, y - 5)] + curve((x - 1, y - 2), (x - 4.6, y), (x - 3, y + 3)) + curve((x, y + 5), (x + 4.4, y + 3), (x + 3, y - 1)) + [(x + 2.6, y - 4.6)]), gold, radius=2.)
            s.paint(s.mask().line([(x + 1.8, y - 5), (x + 3, y - 6.6)], .9), '#4a3018')
            continue
        t = red if kind == 'a' else gold
        s.shade(s.mask().ellipse(x - 1.3, y, 2.9, 3.3).ellipse(x + 1.3, y, 2.9, 3.3), t, radius=2.)
        s.pixel(x, y - 3, t[0])
        s.paint(s.mask().line([(x, y - 3), (x + .8, y - 4.8)], .9), '#4a3018')
        s.pixel(x - 2, y - 2, '#fff4e4')
        if x > 18 and kind == 'a':  # a wasp's hole
            s.paint(s.mask().ellipse(x + 1.6, y + .8, 1, .9), '#4a1c0c')
    fallen_leaf(s, 26, 13.6, 6, -.2, LEAF_TONES[2])
    s.export(OUT / 'windfall.png')


def nettles():
    """Five nettles: square stems, crossed pairs of toothed leaves growing towards the ground."""
    s = Sprite(38, 36, seed=17)
    r = random.Random(5)
    dark, bright = ('#1a3c1c', '#2f6430', '#4c8c3e'), ('#1f4a20', '#3f8032', '#74b64c', '#b8e080')
    for x, top, tones in ((12, 5, dark), (27, 4, dark), (5, 13, bright), (19.4, 9, bright), (33, 12, bright)):
        s.shade(s.mask().line([(x, 35.4), (x, top)], 1.5), ('#34501c', '#648a34', '#a0c060'), radius=1.)
        n = int((31 - top) / 6.4)
        for k in range(n, -1, -1):
            y = top + 1.4 + k * 6.4
            ln = 4 + min(k, 2) * 1.2
            for side in (-1, 1):
                a = .5 + r.uniform(-.12, .12)
                ux, uy = side * math.cos(a), math.sin(a)
                nx, ny = -uy * side, ux * side
                pts = [(x, y - .4)]
                for t, w in ((.3, .4), (.42, .3), (.6, .32), (.72, .2), (1.2, 0), (.72, -.2), (.6, -.32), (.42, -.3), (.3, -.4)):
                    pts.append((x + ux * ln * t * 1.1 + nx * w * ln, y + uy * ln * t * 1.1 + ny * w * ln))
                s.shade(s.mask().poly(pts), tones, radius=1.5, bias=.06)
                s.paint(s.mask().line([(x, y), (x + ux * ln, y + uy * ln)], .5), tones[-1])
        s.shade(s.mask().ellipse(x, top, 1.8, 1.7), tones, radius=1.)
    s.export(OUT / 'nettles.png')


def pomegranate():
    s = Sprite(48, 46, seed=19)
    r = random.Random(8)
    s.paint(s.mask().ellipse(24, 42.6, 17, 2.6), '#26281e')
    for x in (20, 24, 28):
        s.shade(s.mask().taper([(24, 43), (x, 30)], 2.6, 1.8), ('#3c2412', '#6e4826', '#a07244'), radius=1.)
    pads = [(24 + math.cos(k * 2.4) * 17 * math.sqrt((k + .5) / 34), 19 + math.sin(k * 2.4) * 14 * math.sqrt((k + .5) / 34)) for k in range(34)]
    s.shade(s.mask().ellipse(24, 20, 19, 15.6), ('#16300f', '#23481a', '#33621f', '#437826'), radius=6)
    for x, y in sorted(pads, key=lambda p: p[1]):
        t = r.choice((('#1c4014', '#346a22', '#5c9c38', '#94cc5c'), ('#22481a', '#407428', '#70a840', '#acd868')))
        for _ in range(5):
            a = r.random() * math.tau
            px, py = x + math.cos(a) * 3.4, y + math.sin(a) * 2.6
            b = r.uniform(-.6, .6) + (0 if px > 24 else math.pi)
            s.shade(s.mask().poly([(px, py), (px + math.cos(b - .4) * 3, py + math.sin(b - .4) * 3), (px + math.cos(b) * 5, py + math.sin(b) * 5), (px + math.cos(b + .4) * 3, py + math.sin(b + .4) * 3)]), t, radius=1.2, bias=.1 * (1 if y < 16 else -1), ink=False)
    fruit = ('#6c0f14', '#b82a24', '#e8604a', '#ffb494')
    for x, y, open_ in ((14, 16, 0), (33, 14, 0), (24, 25, 1), (36, 26, 0), (13, 27, 0), (23, 9, 0)):
        s.paint(s.mask().poly([(x - 1, y + 3), (x + 1, y + 3), (x + 1.8, y + 5.6), (x, y + 4.8), (x - 1.8, y + 5.6)]), '#a02c20')
        s.shade(s.mask().ellipse(x, y, 4, 3.9), fruit, radius=2.2)
        s.pixel(x - 2, y - 2, '#fff0e4')
        if open_:
            s.paint(s.mask().poly([(x - 1.4, y - 2.4), (x + 2.6, y - 1), (x + 1.6, y + 2.4), (x - 1, y + 1.4)]), '#fce8c0')
            for px, py in ((-.4, -1), (1, -.6), (.2, .6), (1.2, .8)):
                s.pixel(x + px, y + py, '#d01c3c')
    s.export(OUT / 'pomegranate.png')


def hemp_palm():
    """Hanfpalme: a trunk in a shaggy coat of fibre, fans of stiff segments with drooping tips."""
    s = Sprite(56, 112, seed=20)
    r = random.Random(1400)
    s.paint(s.mask().ellipse(28, 108.6, 13, 2.8), '#26281e')
    fibre = ('#2c1a0c', '#5e3e20', '#94683a', '#c89c60')
    for k in range(27):
        y = 107 - k * 3
        x = 28 + (107 - y) * .034
        w = 4.8 - k * .03
        s.shade(s.mask().poly([(x - w, y - 3.6), (x + w, y - 3.6), (x + w + 1, y + .6), (x + 1.6, y - .4), (x - .6, y + 1.2), (x - w * .5, y), (x - w - 1.2, y + 1)]), fibre, radius=2.)
    tx, ty = 31, 27
    # Dry fans hanging down the neck.
    for a in (.9, 1.35, 1.8, 2.3):
        ex, ey = tx + math.cos(a) * 11, ty + 3 + math.sin(a) * 13
        for k in range(5):
            b = a + (k - 2) * .16
            s.shade(s.mask().taper([(tx, ty + 3), (tx + math.cos(b) * 10, ty + 3 + math.sin(b) * 13)], 1.8, .8), ('#5a3c18', '#94702e', '#ccaa5c'), radius=1., bias=.1 if k % 2 else -.15, ink=False)
    back, front = ('#1a4426', '#2a6236', '#3e7c44'), ('#24562a', '#3c8238', '#6cb04c', '#b0e070')
    fans = [(2.75, 13, back), (.4, 13, back), (-2.6, 14, back), (-.55, 14, back), (-1.57, 13, back),
            (-3.0, 16, front), (-.14, 16, front), (-2.15, 14, front), (-1., 14, front), (-1.57, 6, front)]
    for a, ln, tones in fans:
        cx, cy = tx + math.cos(a) * ln * .72, ty + math.sin(a) * ln * .8
        s.shade(s.mask().line([(tx, ty), (cx, cy)], 1.1), ('#36501c', '#6c8c34', '#a8c060'), radius=1.)
        for k in sorted(range(11), key=lambda i: -abs(i - 5)):
            b = a + (k - 5) * .27
            l2 = 10.6 + r.uniform(-1, 1)
            mid = (cx + math.cos(b) * l2 * .62, cy + math.sin(b) * l2 * .56)
            end = (cx + math.cos(b) * l2, cy + math.sin(b) * l2 * .82 + 1.6 + abs(math.cos(b)) * 1.6)
            s.shade(s.mask().taper([(cx, cy), mid, end], 1.7, .7), tones, radius=1., bias=.2 * -math.sin(b) + (.12 if k % 2 else -.16), ink=False)
        s.paint(s.mask().ellipse(cx, cy, 1, .9), tones[-1])
    s.export(OUT / 'hemp-palm.png')


def dog_warning_sign():
    """The bilingual yard sign: a red triangle, two lines, one of them added by hand."""
    c = Canvas(32, 42)
    r = random.Random(405)
    c.blob(16, 38.6, 9, 2.2, 0, ('#1c1d17', '#26281e', '#303226'), shift=.02)
    pole(c, 16, 18, 16, 38, 3, ('#3e2814', '#7a522c', '#b48450'), r, grain=4)
    rect(c, 1.6, 3.6, 30.4, 23.4, '#2b2416')
    rect(c, 2.6, 4.6, 29.4, 22.4, '#ffcc34')
    rect(c, 2.6, 4.6, 29.4, 6, '#fff09c')
    rect(c, 2.6, 21, 29.4, 22.4, '#d89c1c')
    c.poly([(8.4, 5.6), (15.4, 17.6), (1.8, 17.6)][::1], hexc('#c4281c'))
    c.poly([(8.5, 8.4), (13, 16.4), (4, 16.4)], hexc('#fffbea'))
    c.line([(8.5, 10.6), (8.5, 13.4)], 1.5, '#1c1610')
    c.disc(8.5, 15.2, .9, '#1c1610')
    for y, x1 in ((8, 27.6), (10.6, 26), (13.6, 27.6), (16.2, 24.6)):
        c.line([(17, y), (x1, y)], 1.3, '#2a2216')
    c.line([(5, 19.6), (9, 18.8), (13, 19.8), (17, 18.8), (22, 19.6), (26, 18.8)], .9, '#3058a0')
    for x, y in ((4, 6.2), (28, 6.2), (4, 21), (28, 21)):
        c.disc(x, y, .7, '#6c6048')
    dabs(c, 16, 38, 6, 2.4, 14, GREEN, r)
    finish(c, 'dog-warning-sign')


def riddle_stone():
    """A weathered boulder with three cut signs that catch the light: a spiral, spines, a moon."""
    s = Sprite(40, 32, seed=21)
    st = ('#3c4448', '#66726f', '#98a59c', '#ccd6c6')
    s.paint(s.mask().ellipse(20, 29.4, 19, 2.4), '#26281e')
    m = s.shade(s.mask().poly([(2, 28), (1, 19), (5, 10), (12, 4.4), (22, 2.6), (31, 5), (37, 12), (39, 21), (37, 28), (28, 30.4), (12, 30.4)]), st, radius=6.5, texture=.07)
    s.shade(s.mask().poly([(1, 27), (4, 22.6), (11, 22), (17, 25), (19, 30.4), (6, 30.6)]), st, radius=3., bias=-.04, texture=.07)
    for pts in ([(27, 4), (28.6, 8), (26.6, 11)], [(38, 20), (34, 22), (33, 26)]):
        s.paint(s.mask().line(pts, .8).get() & m, st[0])
    spiral = [(12 + math.cos(t) * t * .5, 15.4 + math.sin(t) * t * .46) for t in (i * .4 for i in range(1, 25))]
    signs = [spiral, [(20, 20.4), (31, 20.4)]] + [[(20.6 + i * 2.4, 19.6), (21.8 + i * 2.4, 14.6 - (1.4 - abs(i - 2) * .7))] for i in range(5)]
    for pts in signs:
        s.paint(s.mask().line([(x + .7, y + .8) for x, y in pts], .8), st[3])
    for pts in signs:
        s.paint(s.mask().line(pts, 1.2), '#20282c')
    moon = s.mask().ellipse(33.4, 13, 3, 3).ellipse(35, 12, 2.6, 2.6, on=False)
    s.paint(s.mask().ellipse(34, 13.7, 3, 3).ellipse(35.4, 12.4, 2.7, 2.7, on=False), st[3])
    s.paint(moon, '#20282c')
    for x, y, rx in ((9, 7.4, 4.4), (16, 4.4, 4.6), (24, 3.6, 4), (4, 14, 2.6), (8, 28.6, 4), (33, 28.4, 4.4)):
        s.shade(s.mask().poly(wobble(x, y, rx, rx * .5, .14, int(x))), ('#2a481a', '#4c7a28', '#7eac40', '#b4d464'), radius=1.6, texture=.14)
    s.export(OUT / 'riddle-stone.png', grain=.03)


ALL = {
    'acorn': acorn, 'hazelnut': hazelnut, 'snail-shell': snail_shell, 'rosehip': rosehip,
    'marble': marble, 'walnut': walnut, 'chestnut': chestnut, 'beechnuts': beechnuts, 'mushroom-small': mushroom_small,
    'beetle-shell': beetle_shell, 'vernatsch-grape': vernatsch_grape, 'fly-agaric': fly_agaric, 'porcini': porcini,
    'windfall': windfall, 'nettles': nettles,
    'pomegranate': pomegranate, 'hemp-palm': hemp_palm, 'dog-warning-sign': dog_warning_sign, 'riddle-stone': riddle_stone,
}

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        ALL[name]()
