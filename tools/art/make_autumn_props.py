"""Autumn props for the world editor, drawn like the flower sprites (supersampled, reduced to pixel art).

Run: uv run --with pillow --with numpy python tools/art/make_autumn_props.py

Hiding places: leaf-pile, insect-hotel, brush-pile
Forest floor and meadow: fly-agaric, porcini, bracken-large, bracken-small, autumn-crocus, windfall, nettles
Garden and farm: plank-bridge, chestnut-roaster, leaf-rake
Collectibles: chestnut, walnut, beechnuts, mushroom-small, beetle-shell
Crates, barrels, logs, pond and garden things are in make_yard_props.py.
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_flowers import Canvas, finish, hexc, leaf  # noqa: E402

LEAVES = (('#7a2e12', '#b8501c', '#e08a3a'), ('#8a5a14', '#c99a2a', '#f0cc5a'),
          ('#5e2a14', '#8e4420', '#bf6c36'), ('#6a6a1c', '#9a9230', '#c8c058'), ('#7a1e16', '#a8321e', '#d6603a'))
BARK = ('#3a2818', '#5e4229', '#866142')
MOSS = ('#2f4a1c', '#4f7a2e', '#7da44a')


def rect(c, x0, y0, x1, y1, col):
    c.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], hexc(col))


def plank(c, x0, y0, x1, y1, base, light, dark):
    rect(c, x0, y0, x1, y1, base)
    rect(c, x0, y0, x1, y0 + max(.8, (y1 - y0) * .2), light)
    rect(c, x0, y1 - max(.8, (y1 - y0) * .18), x1, y1, dark)


def leaf_scatter(c, r, n, x0, x1, y0, y1, size=(2.4, 1.5)):
    for _ in range(n):
        x, y = x0 + r.random() * (x1 - x0), y0 + r.random() * (y1 - y0)
        c.blob(x, y, size[0] + r.random(), size[1] + r.random() * .6, r.random() * 3, r.choice(LEAVES), shift=.15)


# --- Hiding places -------------------------------------------------------------------------------

def leaf_pile():
    c = Canvas(66, 36)
    r = random.Random(3)
    c.blob(33, 24, 31, 11, 0, ('#3a1e10', '#5a3018', '#7a4422'), shift=.08)
    # Layers from the bottom up so the top leaves overlap
    for band, (y0, y1, x0, x1) in enumerate(((22, 32, 4, 62), (16, 26, 8, 58), (10, 20, 14, 52), (6, 13, 20, 44))):
        leaf_scatter(c, r, 34 - band * 5, x0, x1, y0, y1)
    # A few twigs sticking out and a dark entrance hole on the left
    c.blob(16, 25, 5, 3.4, 0, ('#140a06', '#1f120a', '#2c1a10'), shift=0)
    c.line([(40, 9), (46, 3)], .9, '#4a3020')
    c.line([(24, 12), (19, 6)], .8, '#4a3020')
    finish(c, 'leaf-pile')


def insect_hotel():
    """A real nesting aid: oak frame under a roof, drilled hardwood, reed and bamboo tubes,
    perforated clay bricks and a hatch of fine twigs, with wire mesh against birds."""
    c = Canvas(42, 66)
    # Post and feet
    rect(c, 19, 50, 23, 66, '#4a3220')
    rect(c, 19, 50, 20, 66, '#6e4a2e')
    # Frame
    rect(c, 4, 10, 38, 52, '#5c3c22')
    rect(c, 6, 12, 36, 50, '#2a1a10')
    # Roof: two slanted boards with a ridge
    c.poly([(1, 12), (21, 1), (41, 12), (41, 15), (21, 4.5), (1, 15)], hexc('#4b3a2e'))
    c.poly([(1, 12), (21, 1), (21, 3), (1, 14)], hexc('#7a6250'))
    # Gable: drilled hardwood block with holes of different sizes
    c.poly([(8, 13), (21, 6), (34, 13)], hexc('#a6784a'))
    for x, y, s in ((15, 11.5, .9), (21, 9.5, 1.1), (27, 11.5, .9), (18, 12.5, .6), (24, 12.5, .6)):
        c.disc(x, y, s, '#2a1a10')
    # Shelves
    for y in (24, 37):
        plank(c, 6, y, 36, y + 1.6, '#7a5230', '#a07040', '#4e321c')
    # Top row: drilled log slices (left) and bamboo tubes (right)
    for x, y in ((10, 17.5), (15, 17.5), (10, 21.5), (15, 21.5)):
        c.disc(x, y, 2.3, '#a87c4e')
        c.disc(x, y, 1.6, '#c99e6c')
        c.disc(x, y, .55, '#2a1a10')
    for i in range(4):
        for j in range(3):
            x, y = 21.5 + i * 3.6, 16.2 + j * 2.7
            c.disc(x, y, 1.45, '#c8b46a')
            c.disc(x, y, .75, '#2a2010')
    # Middle row: perforated clay bricks
    for x0 in (7, 21.5):
        rect(c, x0, 26, x0 + 13.5, 36, '#a0482c')
        rect(c, x0, 26, x0 + 13.5, 27, '#c86a48')
        for i in range(4):
            for j in range(3):
                c.disc(x0 + 2.2 + i * 3.1, 28.8 + j * 2.6, .6, '#3a140c')
    # Bottom row: reed bundle tied with wire (left) and fine twigs with straw (right)
    for i in range(5):
        for j in range(4):
            c.disc(9 + i * 2.2, 40.5 + j * 2.4, .95, '#d8c88a')
            c.disc(9 + i * 2.2, 40.5 + j * 2.4, .45, '#4a3a20')
    r = random.Random(9)
    for _ in range(22):
        x, y = 22 + r.random() * 12, 39 + r.random() * 10
        c.line([(x, y), (x + 3 + r.random() * 2, y + r.random() - .5)], .5, r.choice(('#8a6a3a', '#b89a5a', '#d8c07a')))
    # Wire mesh over the front
    for x in range(7, 36, 3):
        c.line([(x, 13), (x, 50)], .22, '#9aa4a8')
    for y in range(14, 50, 3):
        c.line([(6, y), (36, y)], .22, '#9aa4a8')
    finish(c, 'insect-hotel')


def brush_pile():
    c = Canvas(64, 34)
    r = random.Random(5)
    c.blob(32, 26, 27, 8, 0, ('#24160c', '#33220f', '#3e2a16'), shift=0)
    # Branches stacked in layers, thick ones first, then a tangle of thin twigs on top
    for layer, (n, width, y0, y1) in enumerate(((10, 1.6, 20, 30), (16, 1.1, 13, 26), (34, .6, 7, 24))):
        for _ in range(n):
            x = 6 + r.random() * 48
            # Higher in the middle: a mound rather than a flat layer
            y = y0 + r.random() * (y1 - y0) - 10 * max(0, 1 - ((x - 32) / 26) ** 2) + 4
            a = (r.random() - .5) * 1.6 + (math.pi if r.random() < .5 else 0)
            ln = 8 + r.random() * (16 - layer * 3)
            end = (x + math.cos(a) * ln, y + math.sin(a) * ln * .5)
            c.line([(x, y), end], width, r.choice(('#3e2a1a', '#5a3e26', '#6e4c30', '#7e5a3a')))
            if layer < 2:
                c.line([(x, y - width * .3), (end[0], end[1] - width * .3)], width * .35, '#9a7650')
            if layer == 2 and r.random() < .5:
                fx, fy = (x + end[0]) / 2, (y + end[1]) / 2
                c.line([(fx, fy), (fx + r.random() * 4 - 2, fy - 2 - r.random() * 2)], .45, '#5a3e26')
    leaf_scatter(c, r, 14, 8, 56, 8, 26, (1.6, 1.0))
    finish(c, 'brush-pile')



# --- Forest floor and meadow ---------------------------------------------------------------------

def mushroom(c, x, y, h, cap, stem=('#c8bca8', '#ebe2d2', '#fff8ec'), dots=False):
    c.poly([(x - 1.4, y - h), (x + 1.4, y - h), (x + 1.8, y), (x - 1.8, y)], hexc(stem[1]))
    c.poly([(x + .4, y - h), (x + 1.4, y - h), (x + 1.8, y), (x + .6, y)], hexc(stem[0]))
    c.blob(x, y - h, cap[3], cap[3] * .55, 0, cap[:3], shift=.2)
    if dots:
        for dx, dy in ((-2, -.8), (1.6, -1.4), (0, .4), (-.6, -2.2), (2.6, .2)):
            c.disc(x + dx * cap[3] / 5, y - h + dy * cap[3] / 5, .45 * cap[3] / 5 + .25, '#fff6e8')


def fly_agaric():
    c = Canvas(28, 22)
    mushroom(c, 9, 20, 9, ('#7a0e0a', '#d02818', '#f26a4a', 6.5), dots=True)
    mushroom(c, 20, 21, 5, ('#7a0e0a', '#d02818', '#f26a4a', 4), dots=True)
    for x in (4, 14, 25):
        c.blob(x, 20.5, 2.4, 1.2, 0, LEAVES[1])
    finish(c, 'fly-agaric')


def porcini():
    c = Canvas(26, 20)
    for x, y, h, rr in ((9, 19, 7, 6.4), (19, 19, 5, 4.6)):
        c.blob(x, y - h / 2, 2.8, h / 2 + .6, 0, ('#b8a07a', '#e0cfa6', '#f6ead0'))
        c.blob(x, y - h, rr, rr * .58, 0, ('#4a2410', '#7a4220', '#a86a3a'), shift=.22)
    c.blob(14, 19.4, 3, 1.2, .2, LEAVES[0])
    finish(c, 'porcini')


def frond(c, x, y, length, ang, cols, lean=.35):
    pts = [(x + math.cos(ang + lean * t * t) * length * t, y + math.sin(ang + lean * t * t) * length * t) for t in (i / 10 for i in range(11))]
    c.line(pts, .7, cols[0])
    for i, (px, py) in enumerate(pts[1:-1], 1):
        side = length * .28 * (1 - i / 11)
        a = ang + lean * (i / 10) ** 2
        for s in (-1, 1):
            leaf(c, px, py, side, 1.6, a + s * 1.2, cols)


def bracken(size):
    big = size == 'large'
    c = Canvas(54 if big else 34, 42 if big else 28)
    r = random.Random(17 if big else 18)
    w, h = c.w, c.h
    cols = (('#5a2e12', '#9a521e', '#d08a3a'), ('#6a4a16', '#a8822c', '#d8b04e'), ('#3e5a1c', '#6a8a2a', '#98b44a'))
    n = 5 if big else 3
    for i in range(n):
        side = -1 if i < n / 2 else 1
        a = math.radians(-90 + (i - (n - 1) / 2) * (46 if big else 50) + r.random() * 8)
        length = (h - 4) * (.95 + r.random() * .15)
        col = r.choice(cols)
        # Arched stalk, then clear paired pinnae that shrink toward the tip
        pts = []
        for k in range(12):
            t = k / 11
            aa = a + side * .9 * t * t
            pts.append((w / 2 + math.cos(aa) * length * t * .9, h - 1 + math.sin(aa) * length * t * .9))
        c.line(pts, .9, col[0])
        for k in range(1, 11):
            px, py = pts[k]
            qx, qy = pts[k + 1]
            d = math.atan2(qy - py, qx - px)
            ln = (length * .3) * (1 - k / 12) + 1.2
            for s2 in (-1, 1):
                leaf(c, px, py, ln, 2.2 if big else 1.8, d + s2 * 1.15, col)
    finish(c, 'bracken-' + size)



def autumn_crocus():
    c = Canvas(26, 20)
    for x, y, h, tilt in ((5, 19, 9, -.15), (10, 19, 13, .05), (16, 19, 11, .12), (21, 19, 7, .2)):
        top = (x + tilt * h, y - h)
        c.line([(x, y), top], 1.0, '#efe8f0')  # long pale stalk, no leaves in autumn
        tx, ty = top
        # Goblet: three petals, the middle one in front
        for dx in (-1.6, 1.6):
            c.blob(tx + dx * .7, ty - 2.2, 1.5, 3.2, dx * .15, ('#6a2e7a', '#a464ba', '#d8a8e6'))
        c.blob(tx, ty - 2, 1.7, 3.4, 0, ('#7a3a8a', '#b878cc', '#ecc4f4'))
        c.disc(tx, ty - 4.6, .6, '#f0d060')
    finish(c, 'autumn-crocus')



def molehill_at(c, x, y, rx, ry, seed):
    r = random.Random(seed)
    c.blob(x, y, rx, ry, 0, ('#2e1c10', '#4e3220', '#6e4a30'), shift=.2)
    for _ in range(int(rx * 1.4)):
        px, py = x + (r.random() - .5) * rx * 1.5, y + (r.random() - .5) * ry * 1.2
        c.disc(px, py, .5 + r.random() * .5, r.choice(('#3a2416', '#7a5638', '#5e3e26')))


def apple_at(c, x, y, cols):
    c.blob(x, y, 2.8, 2.5, 0, cols, shift=.2)
    c.line([(x, y - 2.2), (x + .4, y - 3.4)], .5, '#4a3020')


def windfall():
    c = Canvas(44, 16)
    r = random.Random(21)
    for x, y in ((6, 11), (13, 8), (19, 12), (28, 9), (34, 12), (40, 10)):
        if r.random() < .6:
            apple_at(c, x, y, r.choice((('#6e1410', '#b42a1a', '#e8604a'), ('#7a6a14', '#bfae2a', '#e8dc6a'))))
        else:
            c.blob(x, y, 2.3, 3.2, .2, ('#6a5a1a', '#a89a34', '#d8cc6a'))  # pear
        if r.random() < .4:
            c.disc(x + 1, y + .5, .8, '#5a3a18')  # bruise
    leaf_scatter(c, r, 5, 4, 40, 6, 13, (1.8, 1.1))
    finish(c, 'windfall')


def nettles():
    c = Canvas(38, 36)
    r = random.Random(31)
    cols = ('#23401a', '#3e6628', '#5f8c3c')
    for i in range(6):
        x = 5 + i * 5.6 + r.random() * 2
        top = 3 + r.random() * 8
        c.line([(x, 35), (x, top)], .9, '#3a5a24')
        for k in range(4):
            y = top + 3 + k * 6.5
            for s in (-1, 1):
                leaf(c, x, y, 5.5 - k * .4, 2.8, math.radians(90 - s * 70 - 60), cols)
        c.line([(x, top + 2), (x + 2.4, top + 6)], .6, '#8aa05a')  # drooping flower strands
    finish(c, 'nettles')


# --- Water ---------------------------------------------------------------------------------------

def stone_at(c, x, y, rx, ry, seed):
    c.blob(x, y + 1.2, rx, ry, 0, ('#1e2a2a', '#2a3a3a', '#334646'), shift=0)  # wet shadow
    c.blob(x, y, rx, ry, (seed % 3) * .2, ('#4e5452', '#858c88', '#b4bab2'), shift=.22)


def lily_pad(c, x, y, rr, ang):
    pts = [(x, y)]
    for i in range(25):
        t = ang + .3 + i / 24 * (math.tau - .6)
        pts.append((x + math.cos(t) * rr, y + math.sin(t) * rr * .6))
    c.poly(pts, hexc('#2e5a24'))
    pts2 = [(x, y)] + [(x + math.cos(ang + .4 + i / 24 * (math.tau - .8)) * rr * .82, y + math.sin(ang + .4 + i / 24 * (math.tau - .8)) * rr * .5 - .4) for i in range(25)]
    c.poly(pts2, hexc('#4e8a34'))


def plank_bridge():
    """A footbridge over a creek seen from above: the deck runs left to right, planks across it."""
    c = Canvas(70, 26)
    # Shadow on the water and the two support beams peeking out below the deck
    rect(c, 6, 20, 64, 24, '#1a2a2e')
    for y in (6, 17):
        rect(c, 2, y, 68, y + 2, '#3e2a18')
    # Deck planks with dark gaps between them
    rect(c, 5, 5, 65, 20, '#20262a')
    for i in range(14):
        x = 5.4 + i * 4.3
        col = ('#a07a4c', '#b08a58', '#94703f')[i % 3]
        c.poly([(x, 5), (x + 3.7, 5), (x + 3.7, 19.4), (x, 19.4)], hexc(col))
        c.poly([(x, 5), (x + 3.7, 5), (x + 3.7, 6), (x, 6)], hexc('#d0a874'))
        c.disc(x + 1.85, 7.4, .35, '#4a3220')  # nails
        c.disc(x + 1.85, 17.2, .35, '#4a3220')
    # Thin handrail logs along both edges with posts at the ends
    for y in (3.4, 19.6):
        c.line([(3, y), (67, y)], 1.4, '#5a3e24')
        c.line([(3, y - .5), (67, y - .5)], .4, '#8a6640')
    for x in (3, 35, 67):
        for y in (3.4, 19.6):
            c.disc(x, y, 1.6, '#4a3220')
            c.disc(x - .4, y - .4, .6, '#8a6640')
    finish(c, 'plank-bridge')



# --- Garden and farm -----------------------------------------------------------------------------

def chestnut_at(c, x, y, s=1.0):
    c.blob(x, y, 3.2 * s, 2.8 * s, .2, ('#3a1a0a', '#6e3414', '#a8602e'), shift=.25)
    c.blob(x - .2 * s, y + 1.6 * s, 2 * s, .9 * s, 0, ('#a08a6a', '#c8b48e', '#e0d0ae'), shift=0)


def chestnut_roaster():
    c = Canvas(44, 38)
    r = random.Random(41)
    # Ring of stones, embers, a tripod and the perforated pan
    for i in range(9):
        a = math.pi * (.05 + i / 8 * .9)
        stone_at(c, 22 + math.cos(a) * 17, 32 - math.sin(a) * 4 + 2, 3.4, 2.4, i)
    c.blob(22, 31, 14, 4, 0, ('#3a0e06', '#a8280e', '#f08a2a'), shift=0)
    for _ in range(10):
        c.disc(10 + r.random() * 24, 29 + r.random() * 4, .5, r.choice(('#ffd060', '#ff8a2a', '#2a1a10')))
    for x0, x1 in ((6, 15), (38, 29)):
        c.line([(x0, 34), (x1, 6)], .9, '#2a2a2e')
    c.line([(22, 34), (22, 6)], .9, '#2a2a2e')
    c.line([(22, 6), (22, 14)], .5, '#5a5a60')
    c.blob(22, 18, 13, 4.4, 0, ('#141416', '#2a2a2e', '#4a4a50'), shift=0)
    for i in range(8):
        chestnut_at(c, 14 + i * 2.3 + r.random(), 16.5 + r.random() * 2, .7)
    c.line([(35, 18), (43, 16)], 1.1, '#5a3a22')  # long handle
    for x in (18, 24, 28):  # smoke
        c.line([(x, 12), (x - 1, 8), (x + .5, 4)], .5, '#c8c4bc')
    finish(c, 'chestnut-roaster')


def barrel_at(c, x, y, w, h):
    c.blob(x, y + h / 2, w / 2, h / 2, 0, ('#4a2a14', '#7a4a24', '#a87244'), shift=.12)
    for k in (.18, .82):
        yy = y + h * k
        c.line([(x - w / 2 * .95, yy), (x + w / 2 * .95, yy)], 1.1, '#2a2a2e')
    for dx in (-w * .25, 0, w * .25):
        c.line([(x + dx, y + 1), (x + dx * 1.1, y + h - 1)], .4, '#3e2210')
    c.blob(x, y + 1.6, w / 2 * .82, 2, 0, ('#4a2a14', '#8a5a30', '#b88a58'), shift=0)


def leaf_rake():
    c = Canvas(30, 50)
    c.line([(6, 2), (17, 36)], 2.4, '#7a5632')
    c.line([(5.5, 2.2), (16.5, 35.8)], .9, '#c49a66')
    # Fan of springy tines held by a cross wire
    for i in range(11):
        a = math.radians(48 + i * 8.5)
        c.line([(17, 36), (17 + math.cos(a) * 14, 36 + math.sin(a) * 11)], .55, '#6a7076')
        c.disc(17 + math.cos(a) * 14, 36 + math.sin(a) * 11, .45, '#4a5056')
    c.line([(11.5, 41.5), (25, 44)], .7, '#4a5056')
    r = random.Random(7)
    leaf_scatter(c, r, 6, 6, 28, 42, 48, (1.8, 1.1))
    finish(c, 'leaf-rake')



# --- Collectibles --------------------------------------------------------------------------------

def chestnut():
    c = Canvas(14, 13)
    # Half-open spiny husk with a shiny nut
    c.blob(7, 8, 6, 4.4, 0, ('#4e5a1c', '#7a8a2e', '#a8b84e'))
    for a in range(0, 360, 30):
        t = math.radians(a)
        c.line([(7 + math.cos(t) * 5, 8 + math.sin(t) * 3.6), (7 + math.cos(t) * 6.6, 8 + math.sin(t) * 4.8)], .35, '#c8d47a')
    chestnut_at(c, 7, 6.4, 1.05)
    finish(c, 'chestnut')


def walnut():
    c = Canvas(12, 12)
    c.blob(6, 6.4, 5, 4.6, 0, ('#5a4428', '#8e7046', '#bfa06e'), shift=.2)
    c.line([(6, 2), (6, 11)], .5, '#5a4428')
    for dx, dy in ((-2.4, -1), (2.2, 1), (-1.6, 2.2), (2, -1.8)):
        c.line([(6 + dx, 6.4 + dy), (6 + dx * 1.3, 6.4 + dy + .8)], .4, '#6a5232')
    finish(c, 'walnut')


def beechnuts():
    c = Canvas(14, 11)
    c.blob(5, 7, 3.6, 3, 0, ('#4a2e14', '#7a5024', '#a8783e'))  # open cupule
    for a in (-1.6, -.9, -2.3):
        c.line([(5, 7), (5 + math.cos(a) * 4.4, 7 + math.sin(a) * 3.6)], .7, '#6a4420')
    for x, y in ((9, 7.6), (11.2, 6.4)):
        c.poly([(x - 1.4, y + 1.6), (x + 1.4, y + 1.6), (x, y - 2.2)], hexc('#5a3216'))
        c.poly([(x - .6, y + 1.4), (x + .2, y + 1.4), (x - .2, y - 1.4)], hexc('#9a6a3a'))
    finish(c, 'beechnuts')


def mushroom_small():
    c = Canvas(10, 11)
    mushroom(c, 5, 10.5, 5, ('#5a2e12', '#a06030', '#d0945a', 4))
    finish(c, 'mushroom-small')


def beetle_shell():
    c = Canvas(11, 13)
    c.blob(5.5, 7, 4.4, 5.4, 0, ('#0e3a2a', '#1e7a52', '#6ed4a0'), shift=.3)
    c.line([(5.5, 2.4), (5.5, 12)], .5, '#0a241a')
    c.disc(4, 5, .9, '#c8ffe8')
    c.blob(5.5, 2, 2.2, 1.4, 0, ('#0a2a20', '#16503a', '#2e7a5a'))
    finish(c, 'beetle-shell')


ALL = (leaf_pile, insect_hotel, brush_pile, fly_agaric, porcini, lambda: bracken('large'), lambda: bracken('small'), autumn_crocus, windfall, nettles,
       plank_bridge, chestnut_roaster, leaf_rake,
       chestnut, walnut, beechnuts, mushroom_small, beetle_shell)

if __name__ == '__main__':
    only = set(sys.argv[1:])
    for draw in ALL:
        name = getattr(draw, '__name__', '')
        if not only or name in only or name == '<lambda>' and 'bracken' in only:
            draw()
