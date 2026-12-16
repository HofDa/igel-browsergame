"""Autumn props for the world editor, drawn like the flower sprites (supersampled, reduced to pixel art).

Run: uv run --with pillow --with numpy python tools/art/make_autumn_props.py

Hiding places: leaf-pile, hollow-log, insect-hotel, brush-pile, mossy-stump
Forest floor and meadow: fly-agaric, porcini, honey-fungus, bracken-large, bracken-small, autumn-crocus,
  molehill, molehill-row, windfall, nettles
Water: stepping-stones, lily-pads, plank-bridge, bird-bath
Garden and farm: chestnut-roaster, wine-barrel, barrel-stack, leaf-rake, watering-can, birdhouse, lantern,
  crate, plank-ramp
Collectibles: chestnut, walnut, beechnuts, mushroom-small, beetle-shell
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


def hollow_log():
    c = Canvas(84, 34)
    # Body: a log lying left to right, the open end facing the viewer on the left
    c.poly([(14, 6), (74, 4), (82, 17), (74, 30), (14, 30)], hexc(BARK[1]))
    c.poly([(14, 6), (74, 4), (77, 9), (14, 11)], hexc(BARK[2]))
    c.poly([(14, 25), (76, 26), (74, 30), (14, 30)], hexc(BARK[0]))
    for x in range(20, 72, 7):  # bark furrows
        c.line([(x, 7), (x + 3, 17), (x + 1, 28)], .7, '#2e2014')
    c.blob(80, 17, 3, 12, 0, ('#6a4a2c', '#a07a4c', '#c9a06a'))  # cut end
    # Moss on top, a bracket fungus
    for x in range(24, 70, 6):
        c.blob(x, 5.5, 4, 1.8, 0, MOSS)
    c.blob(52, 22, 5, 2.2, 0, ('#7a5226', '#c88e44', '#f0c27a'))
    # Open end: rim and a dark tunnel
    c.blob(14, 18, 10, 12.5, 0, ('#5a3e24', '#8e6a42', '#b8925e'), shift=0)
    c.blob(14.6, 18.4, 7.4, 9.6, 0, ('#0e0806', '#1a100a', '#2a1a10'), shift=-.05)
    finish(c, 'hollow-log')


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



def mossy_stump():
    c = Canvas(40, 34)
    c.poly([(6, 12), (34, 12), (36, 28), (38, 32), (2, 32), (4, 28)], hexc(BARK[1]))
    for x in (9, 15, 21, 27, 32):
        c.line([(x, 14), (x + 1, 31)], .8, '#2e2014')
    c.poly([(26, 13), (34, 12), (36, 28), (38, 32), (30, 32)], hexc(BARK[0]))
    # Root flares
    for x0, x1 in ((4, -1), (36, 41)):
        c.poly([(x0, 26), (x1, 33), (x0 + (3 if x1 < x0 else -3), 33)], hexc(BARK[1]))
    # Cut top with rings
    c.blob(20, 12, 14.5, 5, 0, ('#7a5a36', '#b08a58', '#d4b07a'), shift=0)
    for k in (.66, .4, .16):
        c.d.ellipse([(20 - 14 * k) * 8, (12 - 4.6 * k) * 8, (20 + 14 * k) * 8, (12 + 4.6 * k) * 8], outline=hexc('#8a6a42') + (255,), width=5)
    # Moss cushions over the edge and down the side
    for x, y, rx in ((8, 12, 5), (12, 15, 4), (6, 20, 3.4), (28, 10, 4), (33, 16, 3), (16, 30, 5), (26, 30, 4)):
        c.blob(x, y, rx, rx * .55, 0, MOSS)
    finish(c, 'mossy-stump')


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


def honey_fungus():
    c = Canvas(36, 30)
    c.poly([(8, 12), (28, 12), (30, 28), (6, 28)], hexc(BARK[1]))
    c.blob(18, 12, 10.5, 3.6, 0, ('#7a5a36', '#b08a58', '#d4b07a'), shift=0)
    for x, y, h, rr in ((6, 27, 5, 3.6), (10, 28, 7, 4), (26, 27, 6, 3.8), (30, 28, 4, 3), (14, 10, 4, 3.2), (21, 9, 5, 3.6)):
        mushroom(c, x, y, h, ('#7a4a14', '#c08a2c', '#e8b860', rr), stem=('#b8a070', '#e0cc98', '#f4e8c4'))
    finish(c, 'honey-fungus')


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


def molehill():
    c = Canvas(26, 14)
    molehill_at(c, 13, 8, 11.5, 5.4, 1)
    finish(c, 'molehill')


def molehill_row():
    c = Canvas(96, 22)
    for x, y, rx, s in ((12, 14, 10, 1), (34, 9, 8, 2), (52, 15, 11, 3), (73, 10, 8.5, 4), (88, 15, 6.5, 5)):
        molehill_at(c, x, y, rx, rx * .48, s)
    finish(c, 'molehill-row')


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


def stepping_stones():
    c = Canvas(76, 26)
    for i, (x, y) in enumerate(((8, 17), (23, 11), (39, 16), (55, 10), (69, 15))):
        stone_at(c, x, y, 6.5 - (i % 2), 4.2, i)
    finish(c, 'stepping-stones')


def lily_pad(c, x, y, rr, ang):
    pts = [(x, y)]
    for i in range(25):
        t = ang + .3 + i / 24 * (math.tau - .6)
        pts.append((x + math.cos(t) * rr, y + math.sin(t) * rr * .6))
    c.poly(pts, hexc('#2e5a24'))
    pts2 = [(x, y)] + [(x + math.cos(ang + .4 + i / 24 * (math.tau - .8)) * rr * .82, y + math.sin(ang + .4 + i / 24 * (math.tau - .8)) * rr * .5 - .4) for i in range(25)]
    c.poly(pts2, hexc('#4e8a34'))


def lily_pads():
    c = Canvas(58, 28)
    for x, y, rr, a in ((10, 18, 8, .6), (26, 10, 7, 2.4), (32, 21, 9, 4.0), (48, 13, 8, 1.2)):
        lily_pad(c, x, y, rr, a)
    c.blob(26, 8, 2.4, 1.8, 0, ('#c8a0b0', '#f2dce6', '#ffffff'))  # a late flower
    c.disc(26, 7.6, .8, '#f0d060')
    finish(c, 'lily-pads')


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



def bird_bath():
    c = Canvas(30, 36)
    # Pedestal, bowl, water and a fallen leaf
    c.poly([(11, 34), (19, 34), (17, 16), (13, 16)], hexc('#8a8a84'))
    c.poly([(16, 34), (19, 34), (17, 16), (15.5, 16)], hexc('#6a6a64'))
    c.blob(15, 34.5, 7, 1.6, 0, ('#5a5a54', '#7a7a74', '#9a9a94'), shift=0)
    c.blob(15, 13, 14, 5, 0, ('#6a6a64', '#a4a49c', '#c8c8c0'), shift=0)
    c.blob(15, 12, 11, 3.2, 0, ('#2e5a6a', '#4a8294', '#8ec4d0'), shift=.1)
    c.blob(19, 11.6, 2.2, 1.2, .4, LEAVES[1])
    c.line([(9, 11), (12, 11)], .5, '#e6f6fa')
    finish(c, 'bird-bath')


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


def wine_barrel():
    c = Canvas(26, 32)
    barrel_at(c, 13, 1, 22, 30)
    finish(c, 'wine-barrel')


def barrel_stack():
    c = Canvas(52, 44)
    # Two barrels lying on their side, one on top
    for x, y in ((14, 30), (38, 30), (26, 14)):
        c.blob(x, y, 12, 12, 0, ('#4a2a14', '#7a4a24', '#a87244'), shift=.1)
        c.d.ellipse([(x - 9.5) * 8, (y - 9.5) * 8, (x + 9.5) * 8, (y + 9.5) * 8], outline=hexc('#2a2a2e') + (255,), width=9)
        c.blob(x, y, 6.5, 6.5, 0, ('#6a3e1c', '#94643a', '#b88a58'), shift=0)
        c.disc(x, y + 3, .8, '#2a1a10')  # bung
    finish(c, 'barrel-stack')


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



def watering_can():
    c = Canvas(34, 26)
    # Green drum on its base, long spout from the bottom with a sprinkler rose, carrying handle on top
    c.poly([(6, 9), (20, 9), (20, 24), (6, 24)], hexc('#2e6a3a'))
    c.poly([(6, 9), (9, 9), (9, 24), (6, 24)], hexc('#4e9a56'))
    c.poly([(17, 9), (20, 9), (20, 24), (17, 24)], hexc('#1e4a28'))
    c.blob(13, 9, 7, 2, 0, ('#1e4a28', '#3e7e48', '#6ab070'), shift=0)
    c.blob(13, 24, 7, 1.6, 0, ('#1a3a20', '#2a5a32', '#3e7a46'), shift=0)
    c.line([(20, 21), (29, 9)], 1.4, '#2e6a3a')
    c.line([(20.4, 20.2), (29.2, 8.4)], .4, '#6ab070')
    c.blob(30, 7.6, 2.2, 1.6, -.9, ('#4a4e50', '#8a9294', '#c0c8ca'))
    c.d.arc([5 * 8, 1 * 8, 21 * 8, 15 * 8], 190, 350, fill=hexc('#1e4a28') + (255,), width=11)
    finish(c, 'watering-can')



def birdhouse():
    c = Canvas(26, 60)
    rect(c, 11.5, 24, 14.5, 60, '#4a3220')
    rect(c, 11.5, 24, 12.5, 60, '#6e4a2e')
    rect(c, 4, 9, 22, 26, '#a07a4c')
    rect(c, 17, 9, 22, 26, '#7a5a36')
    c.poly([(1, 11), (13, 2), (25, 11), (25, 13), (13, 4.5), (1, 13)], hexc('#5a2a1e'))
    c.poly([(1, 11), (13, 2), (13, 4), (1, 13)], hexc('#8a4030'))
    c.disc(11, 15, 2.4, '#1a100a')
    c.line([(11, 20), (11, 22)], .8, '#5a3a22')  # perch
    finish(c, 'birdhouse')


def lantern():
    c = Canvas(16, 28)
    c.d.arc([4 * 8, 0, 12 * 8, 6 * 8], 180, 360, fill=hexc('#2a2a2e') + (255,), width=8)
    c.poly([(3, 5), (13, 5), (11, 8), (5, 8)], hexc('#2a2a2e'))
    rect(c, 4, 8, 12, 22, '#3a3a40')
    rect(c, 5, 9, 11, 21, '#f6c04a')
    c.blob(8, 15.5, 2.4, 4.2, 0, ('#f08a2a', '#ffd870', '#fffbe0'))
    c.line([(8, 17), (8, 21)], .8, '#f2ead6')  # candle
    for x in (4, 12):
        c.line([(x, 8), (x, 22)], .8, '#2a2a2e')
    c.poly([(3, 22), (13, 22), (13, 25), (3, 25)], hexc('#2a2a2e'))
    finish(c, 'lantern')


def crate():
    c = Canvas(30, 28)
    # Front face, top face, slats
    c.poly([(2, 8), (22, 8), (22, 27), (2, 27)], hexc('#9a7244'))
    c.poly([(2, 8), (8, 2), (28, 2), (22, 8)], hexc('#c49a62'))
    c.poly([(22, 8), (28, 2), (28, 21), (22, 27)], hexc('#7a5630'))
    for y in (8, 14.5, 21):
        c.line([(2, y), (22, y)], .6, '#5a3e22')
    for x in (2.6, 21.4):
        c.line([(x, 8), (x, 27)], 1, '#6a4a2a')
    c.line([(2, 27), (22, 8)], .9, '#6a4a2a')
    finish(c, 'crate')


def plank_ramp():
    c = Canvas(48, 24)
    # A wide board laid from the ground up onto a stone block, with cleats for grip
    stone_at(c, 40, 14, 7, 6, 2)
    c.poly([(1, 19), (38, 5), (41, 10), (4, 23)], hexc('#9a7244'))
    c.poly([(1, 19), (38, 5), (38.8, 6.6), (1.8, 20.6)], hexc('#c89e6a'))
    c.poly([(3.2, 22), (40, 8.6), (41, 10), (4, 23)], hexc('#6a4a2a'))
    for k in range(1, 7):
        t = k / 7
        x0, y0 = 1 + 37 * t, 19 - 14 * t
        c.line([(x0, y0), (x0 + 3, y0 + 4)], .7, '#5a3e22')
    finish(c, 'plank-ramp')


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


ALL = (leaf_pile, hollow_log, insect_hotel, brush_pile, mossy_stump, fly_agaric, porcini, honey_fungus,
       lambda: bracken('large'), lambda: bracken('small'), autumn_crocus, molehill, molehill_row, windfall, nettles,
       stepping_stones, lily_pads, plank_bridge, bird_bath, chestnut_roaster, wine_barrel, barrel_stack, leaf_rake,
       watering_can, birdhouse, lantern, crate, plank_ramp, chestnut, walnut, beechnuts, mushroom_small, beetle_shell)

if __name__ == '__main__':
    only = set(sys.argv[1:])
    for draw in ALL:
        name = getattr(draw, '__name__', '')
        if not only or name in only or name == '<lambda>' and 'bracken' in only:
            draw()
