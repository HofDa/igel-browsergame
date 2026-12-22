"""The quest in Kastelruth: a church, a bell tower that stands beside it, five wires with sparrows on them, and people holding pretzels.
Same studio primitives and pixel scale as make_beutezug_landmarks.py.

Run: uv run --with pillow --with numpy python tools/art/make_kastelruth.py [names]
"""
import math
import random
import sys

import numpy as np
from PIL import Image

from make_beutezug_landmarks import GROUND_SHADOW, LARCH, LARCH_DARK, plaster
from make_flowers import OUT, Canvas, hexc
from make_landmarks import _grain, clipped, finish, gothic, grass_fringe, planks, pole, rect, shingles
from make_westen import WHITE, WHITE_SIDE, onion
from pixelform import Sprite

COPPER = ('#2a5248', '#4c8672', '#8cc4a8')
SLATE = ('#46423e', '#6c665e', '#948c80')


def turm():
    """The bell tower of Kastelruth: 82 metres, nine bells, and not attached to anything."""
    c = Canvas(64, 176)
    r = random.Random(1756)
    c.poly([(8, 168), (20, 163), (58, 160), (62, 165), (50, 172), (14, 174)], hexc('#2a2c1c'))
    x0, x1, dx, dy, top, ground = 14, 44, 9, -5, 66, 170
    plaster(c, [(x0, top), (x1, top), (x1, ground), (x0, ground)], WHITE, 150, r)
    side = [(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)]
    plaster(c, side, WHITE_SIDE, 50, r)

    def band(y, h, over=1.6):
        rect(c, x0 - over, y, x1 + over, y + h, '#c8b48c')
        rect(c, x0 - over, y, x1 + over, y + .9, '#f0e2bc')
        c.poly([(x1 + over, y), (x1 + dx + over, y + dy), (x1 + dx + over, y + h + dy), (x1 + over, y + h)], hexc('#8a7a5c'))
    # Quoins up both corners.
    for k in range(17):
        y, w = 168 - k * 6, 4.6 if k % 2 else 3
        if y < top + 4:
            break
        rect(c, x0, y - 5, x0 + w, y, '#b8ae98')
        rect(c, x0, y - 5, x0 + w, y - 4.1, '#dcd4c0')
        rect(c, x1 - w, y - 5, x1, y, '#a49a86')
    rect(c, x0 - 1, 164, x1 + 1, ground, '#7c786e')
    rect(c, x0 - 1, 164, x1 + 1, 165, '#aca898')
    for y in (140, 108):
        band(y, 3)
    # A door for the sexton, a slit of light on the stairs, a clock.
    c.poly(gothic(29, 164, 9, 17), hexc('#8c8470'))
    c.poly(gothic(29, 164, 6.6, 14.6), hexc('#4a2c16'))
    c.line([(29, 151), (29, 164)], .6, '#2a160b')
    rect(c, 27.6, 120, 30.4, 129, '#262c34')
    rect(c, 27.6, 125, 30.4, 129, '#f0b84a')
    c.disc(29, 131.5 - 32, 7.4, '#7a6a48')
    c.disc(29, 99.5, 6.3, '#f8f0d8')
    for k in range(12):
        a = k / 12 * math.tau
        c.disc(29 + math.sin(a) * 5, 99.5 - math.cos(a) * 5, .55, '#3a2c18')
    c.line([(29, 99.5), (32.2, 97.4)], 1, '#1c1814')
    c.line([(29, 99.5), (29, 95)], .8, '#1c1814')
    # The belfry, open on every side: nobody in the village has ever asked what time it is.
    c.poly(gothic(29, 90, 13, 20), hexc('#a89c84'))
    c.poly(gothic(29, 89.6, 10.4, 18), hexc('#1c1c22'))
    c.poly([(25, 86), (26.2, 79.4), (28, 77.6), (30, 77.6), (31.8, 79.4), (33, 86)], hexc('#b8842c'))
    c.poly([(25.6, 85), (26.8, 79.6), (28.2, 78), (28.6, 85)], hexc('#f0cc68'))
    rect(c, 24.2, 85.6, 33.8, 87, '#7a5418')
    c.disc(29, 87.6, 1.2, '#3a2810')
    c.poly([(x1 + 2, 88), (x1 + 2, 74), (x1 + 4.6, 70), (x1 + 7, 72), (x1 + 7, 85.4)], hexc('#1c1c22'))
    band(top - 3, 4, 2.6)
    # Copper: a skirt, the bulb, a lantern, and a small bulb for the view.
    cx = 33
    c.poly([(x0 - 2, top - 3), (x1 + 2, top - 3), (x1 + dx + 2, top - 3 + dy), (cx + 12, 52), (cx - 13, 52)], hexc(COPPER[1]))
    c.poly([(x1 + 2, top - 3), (x1 + dx + 2, top - 3 + dy), (cx + 12, 52), (cx + 5, 52)], hexc(COPPER[0]))
    c.poly([(x0 - 2, top - 3), (x0 + 7, top - 3), (cx - 8, 52), (cx - 13, 52)], hexc(COPPER[2]))
    onion(c, cx, 53, 30, 34, COPPER)
    for a in (-.5, -.2, .14, .42):
        c.line([(cx + a * 26, 48), (cx + a * 29, 43), (cx + a * 12, 34)], .7, '#223f38')
    grass_fringe(c, 6, 58, 173, 18, r)
    return finish(c, 'kastelruth-turm')


def kirche():
    """The parish church, a polite distance from its own tower."""
    c = Canvas(122, 108)
    r = random.Random(1849)
    c.poly([(4, 100), (14, 95), (112, 90), (118, 96), (92, 104), (14, 106)], hexc('#2a2c1c'))
    x0, x1, ground, eave, apex = 8, 46, 101, 58, 30
    dx, dy = 66, -12
    xm = (x0 + x1) / 2
    plaster(c, [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, ground + dy), (x1, ground)], WHITE_SIDE, 110, r)
    plaster(c, [(x0, eave), (x1, eave), (x1, ground), (x0, ground)], WHITE, 90, r)
    c.poly([(x0, eave + .5), (xm, apex), (x1, eave + .5)], hexc(WHITE[2]))
    shingles(c, [(xm, apex - 2), (xm + dx, apex - 2 + dy), (x1 + dx + 4, eave + dy + 3), (x1 + 3, eave + 3)], 7, 17, SLATE, r, moss=.05)
    c.poly([(xm, apex - 4), (xm + 2, apex - 2), (x0 - 1, eave + 3), (x0 - 4, eave + 2)], hexc('#5a544c'))
    c.line([(xm, apex - 3), (x1 + 3, eave + 2)], 1.6, '#8c8478')
    rect(c, x0 - 1, 95, x1, ground, '#7c786e')
    c.poly([(x1, 95), (x1 + dx, 95 + dy), (x1 + dx, ground + dy), (x1, ground)], hexc('#5c584e'))
    for u in (.14, .38, .62, .86):
        x, y = x1 + dx * u, 90 + dy * u
        c.poly(gothic(x, y, 8, 24), hexc('#6c6656'))
        c.poly(gothic(x, y - .8, 5.8, 21.6), hexc('#20262e'))
        c.poly(gothic(x, y - .8, 5.8, 9), hexc('#c8842c'))
        c.line([(x, y - 21), (x, y - 1)], .6, '#6c6656')
    c.poly(gothic(xm, 100, 13, 25), hexc('#a89c84'))
    c.poly(gothic(xm, 100, 10, 22), hexc('#5a3418'))
    c.line([(xm, 80), (xm, 100)], .7, '#2a160b')
    c.disc(xm, 62, 6, '#a89c84')
    c.disc(xm, 62, 4.6, '#28303c')
    for k in range(6):
        a = k / 6 * math.tau
        c.disc(xm + math.cos(a) * 2.6, 62 + math.sin(a) * 2.6, 1.1, ('#c8542c', '#e0a83c', '#4c78a0')[k % 3])
    c.line([(xm, apex - 4), (xm, apex - 13)], 1.2, '#c89a30')
    c.line([(xm - 3, apex - 10), (xm + 3, apex - 10)], 1.2, '#c89a30')
    grass_fringe(c, 6, 114, 104, 26, r, rise=-.06)
    return finish(c, 'kastelruth-kirche')


# Wire k hangs on arm k from the top; SpatzenStory.ts counts on these.
ARMS = tuple(14 + k * 10 for k in range(5))


def drahtmast():
    """A larch pole with five arms, one for every line of the music."""
    c = Canvas(30, 104)
    r = random.Random(5)
    c.blob(15, 100, 9, 2.6, 0, GROUND_SHADOW, shift=.02)
    pole(c, 15, 5, 15, 100, 4.4, LARCH_DARK, r)
    for y in ARMS:
        planks(c, [(5, y + 1), (25, y + 1), (25, y + 3.6), (5, y + 3.6)], 1, LARCH, r, vertical=False)
        for x in (6.6, 23.4):
            c.blob(x, y - .4, 1.7, 2, 0, ('#7a8a86', '#d4e0da', '#ffffff'), shift=.2)
    c.poly([(11.6, 6), (15, 2), (18.4, 6)], hexc('#5a544c'))
    grass_fringe(c, 6, 24, 102, 8, r)
    return finish(c, 'drahtmast')


def liedtafel():
    """Five lines and a clef. The notes are put on by the game, out of the same list the sparrows are measured by."""
    c = Canvas(70, 60)
    r = random.Random(7)
    c.blob(35, 56, 26, 2.8, 0, GROUND_SHADOW, shift=.02)
    for x in (12, 58):
        pole(c, x, 8, x, 56, 3.2, LARCH_DARK, r)
    rect(c, 2, 4, 68, 43, '#3a2410')
    rect(c, 3.6, 5.6, 66.4, 41.4, '#f6f0dc')
    for k in range(5):
        rect(c, 6, 13 + k * 5, 64, 13.8 + k * 5, '#7a7060')
    # A clef that has been drawn by somebody who sings from memory.
    c.line([(12.4, 37), (14.4, 38), (15, 35), (13, 12), (15, 9), (16.6, 12), (11, 21), (9.6, 27), (12, 31), (16, 30), (17, 26), (14, 23.4), (11.8, 26)], 1.2, '#2a1c10')
    c.poly([(0.6, 5), (35, -.4), (69.4, 5), (69.4, 6.6), (35, 1.8), (.6, 6.6)], hexc('#7a4a22'))
    grass_fringe(c, 8, 62, 57, 10, r)
    return finish(c, 'liedtafel')


def trommel():
    """The drum a band leader sits on."""
    c = Canvas(36, 30)
    c.blob(18, 26, 15, 2.8, 0, GROUND_SHADOW, shift=.02)
    c.poly([(4, 9), (32, 9), (32, 23), (27, 26), (9, 26), (4, 23)], hexc('#a82c2c'))
    c.poly([(4, 9), (12, 9), (12, 26), (9, 26), (4, 23)], hexc('#d8504a'))
    c.poly([(26, 9), (32, 9), (32, 23), (27, 26), (26, 26)], hexc('#741c20'))
    for k in range(5):
        x = 5 + k * 5.4
        c.line([(x, 11), (x + 2.7, 23), (x + 5.4, 11)], .9, '#f4ecd8')
    c.line([(4, 23), (9, 26), (27, 26), (32, 23)], 2, '#d8a83a')
    c.blob(18, 9, 14.6, 4.4, 0, ('#a8741c', '#d8a83a', '#f4d068'), shift=.04)
    c.blob(18, 8.4, 12.8, 3.5, 0, ('#b8b09c', '#ece6d4', '#fffaf0'), shift=.14)
    return finish(c, 'trommel')


def biertisch():
    """A beer table: varnished, sticky, and longer than any friendship round it."""
    c = Canvas(118, 34)
    r = random.Random(33)
    c.blob(59, 29, 54, 3.4, 0, GROUND_SHADOW, shift=.02)
    for x in (18, 96):
        c.line([(x - 5, 14), (x + 5, 29)], 1.8, '#2c4a34')
        c.line([(x + 5, 14), (x - 5, 29)], 1.8, '#3e6a48')
    planks(c, [(6, 7), (112, 7), (115, 15), (3, 15)], 3, ('#8a4e16', '#d08a34', '#f4bc60'), r, vertical=False)
    c.poly([(3, 15), (115, 15), (115, 18), (3, 18)], hexc('#7a4412'))
    for x, y in ((24, 10.6), (57, 9.4), (92, 11)):
        rect(c, x - 2.6, y - 6, x + 2.6, y + 1.6, '#c8902c')
        rect(c, x - 2.6, y - 6, x - .8, y + 1.6, '#f4c858')
        c.line([(x + 3, y - 4), (x + 4.8, y - 3.4), (x + 4.8, y - 1), (x + 3, y - .4)], 1, '#dce4e8')
        c.blob(x, y - 6.6, 3.2, 1.8, 0, ('#d8d4c8', '#ffffff', '#ffffff'), shift=.1)
    return finish(c, 'biertisch')


def breze():
    """With salt."""
    sp = Sprite(16, 13, seed=2)
    tones = ('#5a2c0e', '#a05a1c', '#d08a38', '#f0bc6c')
    sp.shade(sp.mask().line([(8, 11), (3, 9), (1.8, 5), (4.4, 2.2), (7, 4), (10.4, 9.6)], 2.5), tones, radius=1.4)
    sp.shade(sp.mask().line([(8, 11), (13, 9), (14.2, 5), (11.6, 2.2), (9, 4), (5.6, 9.6)], 2.5), tones, radius=1.4)
    for x, y in ((3, 6), (6, 3), (12, 3), (13, 7), (8, 10), (8, 6)):
        sp.pixel(x, y, '#fff8e8')
    sp.export(OUT / 'breze.png')


def dorfplatz():
    """Cobbles, worn round where people stand and wait. Lies flat, so it gets no outline."""
    c = Canvas(400, 196)
    r = random.Random(30000)

    def inside(x, y):
        a = math.atan2((y - 98) / 90, (x - 200) / 190)
        return math.hypot((x - 200) / 190, (y - 98) / 90) < .93 + .045 * math.sin(a * 7 + 1) + .035 * math.sin(a * 13)
    for row in range(38):
        for k in range(66):
            x, y = 4 + k * 6.1 + (row % 2) * 3 + r.uniform(-.7, .7), 4 + row * 5.1 + r.uniform(-.5, .5)
            if not inside(x, y) or r.random() < .035:
                continue
            c.poly([(x - 3.4, y - 2.8), (x + 3.4, y - 2.8), (x + 3.4, y + 2.8), (x - 3.4, y + 2.8)], hexc('#3a3830'))
    for row in range(38):
        for k in range(66):
            x, y = 4 + k * 6.1 + (row % 2) * 3 + r.uniform(-.7, .7), 4 + row * 5.1 + r.uniform(-.5, .5)
            if not inside(x, y) or r.random() < .05:
                continue
            tone = r.choice((('#4e4c46', '#6e6a62', '#87837a'), ('#56524a', '#78736a', '#928c80'), ('#4a4a4c', '#66686a', '#7e8284'), ('#5a5042', '#7a6e5c', '#948672')))
            c.blob(x, y, 2.8, 2.1, r.uniform(-.2, .2), tone, shift=.16)
    small = np.array(c.img.resize((c.w, c.h), Image.Resampling.BOX)).astype(float)
    alpha = small[..., 3] > 130
    rgb = np.clip(small[..., :3] / np.maximum(small[..., 3:4], 1) * 255, 0, 255) * (1 + _grain(c.h, c.w, 4)[..., None] * .07)
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    out[~alpha] = 0
    Image.fromarray(out).save(OUT / 'dorfplatz.png')
    print('dorfplatz', c.w, c.h)


ALL = {
    'kastelruth-turm': turm, 'kastelruth-kirche': kirche, 'drahtmast': drahtmast, 'liedtafel': liedtafel, 'trommel': trommel,
    'biertisch': biertisch, 'breze': breze, 'dorfplatz': dorfplatz,
}

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        ALL[name]()
