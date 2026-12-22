"""Seven places in the west of Year 2 (the stamp pass): Trauttmansdorff, the old larch of Ulten, Partschins with its
waterfall and its typewriter, marble from Laas, the Stilfser Joch, Marienberg and the tank barrier of Plamort. And who sits there.
Same studio primitives and pixel scale as make_beutezug_landmarks.py.

Run: uv run --with pillow --with numpy python tools/art/make_westen.py [names]
"""
import math
import random
import sys

import numpy as np
from PIL import Image

from make_beutezug_landmarks import (GROUND_SHADOW, LARCH, LARCH_DARK, MASONRY_TONES, PLASTER_CREAM, PLASTER_OCHRE, PLASTER_OCHRE_SIDE,
                                     PLASTER_SIDE, SLATE_ROOF, TILE_RED, crag, masonry_quad, moss_patch, plaster)
from make_flowers import OUT, Canvas, hexc
from make_landmarks import clipped, dabs, finish, gothic, grass_fringe, mix, planks, pole, rect, shingles
from pixelform import INK, Sprite, curve

WHITE = ('#aaa698', '#d2cec0', '#eeeade', '#fffdf4')
WHITE_SIDE = ('#77746a', '#98958a', '#b4b0a4', '#c8c4b6')
MARBLE = ('#7c848e', '#b4bcc4', '#e4e8ea')


def panes(c, x, y, w, h, lit=False, trim='#a89c84'):
    """A small window with a stone frame."""
    rect(c, x - .7, y - .7, x + w + .7, y + h + .7, trim)
    rect(c, x, y, x + w, y + h, '#262c34')
    rect(c, x, y, x + w, y + h * .45, '#f0b84a' if lit else '#50626e')


def onion(c, x, y, w, h, tones):
    """A baroque dome on a tower: bulge, waist, needle and ball."""
    dark, base, light = tones
    side = [(.5, 0), (.62, .12), (.6, .26), (.42, .38), (.2, .47), (.17, .56), (.25, .64), (.2, .74), (.07, .84), (.03, 1)]
    c.poly([(x + a * w, y - b * h) for a, b in side] + [(x - a * w, y - b * h) for a, b in reversed(side)], hexc(base))
    c.poly([(x + a * w, y - b * h) for a, b in side] + [(x + a * w * .3, y - b * h) for a, b in reversed(side)], hexc(dark))
    c.poly([(x - a * w * .85, y - b * h) for a, b in side] + [(x - a * w * .45, y - b * h) for a, b in reversed(side)], hexc(light))
    c.line([(x, y - h), (x, y - h - 4)], .8, '#c89a30')
    c.disc(x, y - h - .4, 1.1, '#f0cc58')


def marienberg():
    """Kloster Marienberg above Burgeis: a white fortress of a monastery on a steep slope, five rows of windows, two onion domes."""
    c = Canvas(232, 134)
    r = random.Random(1150)
    hill = [(2, 130), (14, 116), (30, 104), (44, 88), (58, 82), (176, 80), (190, 92), (206, 104), (220, 118), (230, 130)]
    crag(c, hill, 132, ('#453c34', '#81725e', '#b8a688'), r, slab=8., cx=100)

    def green(l):
        for x, y, w, h, n in ((30, 118, 26, 9, 150), (76, 112, 34, 10, 210), (140, 114, 36, 11, 230), (196, 118, 26, 9, 150), (110, 96, 46, 7, 190), (52, 98, 14, 7, 80), (184, 100, 16, 7, 90)):
            dabs(l, x, y, w, h, n, ('#31461f', '#4e6a2a', '#7c8c3c', '#b0a850'), r, length=2.4, width=1.)
    clipped(c, hill, green)
    # The road up, and the wall that keeps the whole thing from sliding into the valley.
    path = [(150, 131), (176, 122), (128, 113), (164, 104), (142, 95), (158, 86)]
    c.line(path, 4, '#5e4c34')
    c.line([(x, y - .4) for x, y in path], 2.6, '#cdb68a')
    masonry_quad(c, [(50, 72), (184, 72), (188, 88), (46, 88)], 5, 30, r)
    for k in range(6):
        x = 58 + k * 24
        c.poly([(x, 73), (x + 5, 73), (x + 7, 89), (x - 1, 89)], hexc('#6e685c'))
        c.poly([(x, 73), (x + 2.6, 73), (x + 2.4, 89), (x - 1, 89)], hexc('#a8a290'))
    # The long wing, bright on this side and dark round the corner.
    plaster(c, [(56, 34), (142, 34), (142, 73), (56, 73)], WHITE, 90, r)
    plaster(c, [(142, 34), (154, 38), (154, 73), (142, 73)], WHITE_SIDE, 24, r)
    shingles(c, [(62, 21), (138, 21), (144, 35), (53, 35)], 4, 16, ('#46423e', '#6c665e', '#948c80'), r, moss=.04)
    c.poly([(138, 21), (144, 35), (156, 39)], hexc('#3a3632'))
    for row in range(4):
        for k in range(10):
            panes(c, 60.6 + k * 8.2, 38 + row * 8.8, 2.8, 4.2, lit=(row, k) in ((0, 7), (2, 2), (3, 5)))
    for x in (74, 98, 122):
        c.poly([(x - 4, 29), (x, 24), (x + 4, 29)], hexc('#5a544c'))
        rect(c, x - 2.6, 28.4, x + 2.6, 32, '#e6e2d6')
        rect(c, x - 1.1, 28.8, x + 1.1, 31.6, '#2a2c30')
    # Church and its tower at the uphill end; the smaller tower at the other.
    plaster(c, [(150, 40), (180, 40), (180, 73), (150, 73)], WHITE, 34, r)
    shingles(c, [(154, 27), (178, 27), (184, 41), (148, 41)], 4, 8, ('#46423e', '#6c665e', '#948c80'), r, moss=.04)
    for x in (156, 165, 174):
        c.poly(gothic(x, 64, 4.4, 14), hexc('#a89c84'))
        c.poly(gothic(x, 63.6, 3, 12.4), hexc('#28303c'))
    copper = ('#2a5a4c', '#4a8a74', '#84bca0')
    for x, w, top, foot, h in ((146, 13, 20, 73, 19), (52, 11, 30, 74, 15)):
        plaster(c, [(x - w / 2, top), (x + w / 2, top), (x + w / 2, foot), (x - w / 2, foot)], WHITE, 26, r)
        rect(c, x + w / 2 - 2.6, top, x + w / 2, foot, '#a8a498')
        rect(c, x - w / 2 - .8, top - .8, x + w / 2 + .8, top + .6, '#8a8474')
        c.poly(gothic(x, top + 11, 4, 7.4), hexc('#201c1a'))
        c.disc(x - .4, top + 16, 2.7, '#6a5c40')
        c.disc(x - .4, top + 16, 2, '#f4ecd4')
        c.line([(x - .4, top + 14.6), (x - .4, top + 16), (x + .8, top + 16.6)], .5, '#1c1814')
        onion(c, x, top - .6, w, h, copper)
    for x, y, h in ((30, 107, 11), (40, 96, 10), (194, 98, 11), (204, 106, 12), (212, 114, 10), (22, 114, 9)):
        c.blob(x, y - h * .5, 2.8, h * .62, 0, ('#162a16', '#284824', '#467038'), shift=.18)
    grass_fringe(c, 4, 228, 131, 46, r)
    return finish(c, 'marienberg')


def stilfserjoch():
    """The Stilfser Joch with the Ortler beside it: ice above, scree below, and a road that cannot make up its mind."""
    c = Canvas(300, 146)
    r = random.Random(2757)
    haze = ('#5a6074', '#7e8698', '#aab0bc')
    crag(c, [(0, 130), (16, 84), (30, 72), (44, 80), (60, 58), (78, 70), (96, 130)], 134, haze, r, slab=6)
    # The Ortler: a broad head of ice on dark rock.
    ortler = [(146, 140), (156, 112), (166, 98), (170, 82), (181, 72), (186, 55), (197, 44), (201, 32), (211, 25), (217, 12), (227, 8), (236, 13), (243, 11), (249, 24), (257, 32), (261, 50), (271, 58), (276, 76), (287, 88), (291, 108), (297, 122), (299, 140)]
    crag(c, ortler, 136, ('#3e3c44', '#66646c', '#96929a'), r, slab=7, cx=232)

    def ice(l):
        l.poly([(184, 66), (200, 28), (222, 4), (246, 6), (264, 50), (258, 58), (252, 46), (248, 66), (242, 54), (239, 86), (233, 98), (228, 82), (222, 60), (215, 76), (209, 60), (202, 80), (196, 62), (190, 74)], hexc('#b0cadd'))
        l.poly([(186, 60), (200, 28), (222, 4), (234, 6), (232, 30), (224, 44), (216, 38), (208, 54), (202, 50), (194, 62)], hexc('#f6fbff'))
        l.poly([(230, 44), (240, 44), (240, 78), (234, 92), (230, 78)], hexc('#d4e6f2'))
        l.poly([(226, 16), (238, 14), (244, 28), (236, 40), (232, 28)], hexc('#d8e8f4'))
        for _ in range(26):
            x, y = r.uniform(200, 254), r.uniform(18, 52)
            l.line([(x, y), (x + r.uniform(2, 6), y + r.uniform(1, 3))], .7, r.choice(('#8fb0cc', '#ffffff', '#a4c0d6')))
        for x, y, h in ((180, 78, 14), (190, 70, 18), (262, 66, 16), (272, 82, 12)):
            l.line([(x, y), (x + r.uniform(-2, 2), y + h)], 1.6, '#dfeaf2')
    clipped(c, ortler, ice)
    # The slope of the pass: grey scree, a little grass, and at the top the hut that is always open.
    slope = [(30, 142), (46, 116), (62, 92), (78, 66), (92, 46), (104, 36), (124, 34), (138, 44), (154, 66), (172, 92), (194, 118), (214, 142)]
    crag(c, slope, 144, ('#5c554c', '#90867a', '#c2b6a4'), r, slab=9, cx=128)

    def scree(l):
        for _ in range(420):
            x, y = r.uniform(34, 208), r.uniform(40, 142)
            l.disc(x, y, r.uniform(.5, 1.3), r.choice(('#7c7266', '#a89c8c', '#cfc4b2', '#665d52')))
        for x, y, w, h, n in ((70, 130, 34, 10, 130), (150, 128, 44, 12, 170), (110, 112, 40, 9, 90), (100, 86, 26, 6, 40)):
            dabs(l, x, y, w, h, n, ('#3c4c24', '#5c6e30', '#869044', '#aaa456'), r, length=2, width=.9)
    clipped(c, slope, scree)
    # Forty-eight bends; from down here one can count a dozen, and then one has to be sick.
    pts, n = [], 13
    for k in range(n + 1):
        t = k / n
        y = 142 - t * 101
        half = 58 * (1 - t) ** .82 + 7
        pts.append((112 + (half if k % 2 else -half) * (.94 if k else .5) + 2 * t, y))
    for w, col, dy in ((4.4, '#4a4238', 1.1), (3.2, '#d8ccb4', 0), (1.4, '#8a8884', -.1)):
        c.line([(x, y + dy) for x, y in pts], w, col)
        for x, y in pts[1:-1]:
            c.disc(x, y + dy, w * .62, col)
    # The dry-stone walls under each bend.
    for x, y in pts[1:-2]:
        s = 1 if x > 112 else -1
        c.line([(x - s * 7, y + 3.4), (x + s * 1.6, y + 3)], 1.3, '#6a6054')
    # Pass height: hotel, sausage stand, flags.
    plaster(c, [(104, 28), (122, 28), (122, 38), (104, 38)], PLASTER_OCHRE, 12, r)
    shingles(c, [(106, 23), (121, 23), (124, 29), (102, 29)], 2, 5, TILE_RED, r, moss=0)
    for x in (106, 111, 116):
        panes(c, x, 31, 2.2, 3, lit=x == 111)
    c.line([(127, 40), (127, 27)], .8, '#d8d4c8')
    c.poly([(127, 27), (133, 28.6), (127, 31)], hexc('#d43c30'))
    c.poly([(94, 41), (100, 41), (100, 36), (94, 36)], hexc('#e8e2d0'))
    c.poly([(92.6, 36.4), (101.4, 36.4), (99.6, 33.4), (94.4, 33.4)], hexc('#c83a30'))
    # A dark hem of stone pines.
    c.poly([(2, 145), (2, 135), (40, 137), (110, 141), (180, 139), (299, 134), (299, 145)], hexc('#122419'))
    for _ in range(170):
        x = r.uniform(3, 296)
        y = 136 + r.uniform(0, 7)
        if 60 < x < 168 and y < 140:
            continue
        h = r.uniform(7, 12)
        tones = ('#10231a', '#1e3a2a', '#355a3e')
        for k in range(3):
            w, yy = (3 - k) * h / 11 + .5, y - k * h / 4
            c.poly([(x - w * 1.3, yy), (x + w * 1.3, yy), (x, yy - h / 2.4)], hexc(tones[0]))
            c.poly([(x - w * 1.1, yy - .4), (x + w * .2, yy - .4), (x - .2, yy - h / 2.7)], hexc(tones[1 + k % 2]))
    return finish(c, 'stilfserjoch')


def wasserfall():
    """The waterfall of Partschins: it does not run down the rock, it jumps, and is dust before it arrives."""
    c = Canvas(168, 150)
    r = random.Random(98)
    rock = [(2, 146), (10, 104), (20, 74), (34, 50), (48, 34), (60, 22), (74, 17), (100, 17), (112, 24), (126, 40), (140, 62), (152, 92), (160, 120), (166, 146)]
    crag(c, rock, 148, ('#3a342e', '#6c6054', '#a29482'), r, slab=9, cx=84)

    def wet(l):
        l.poly([(74, 16), (98, 16), (110, 148), (58, 148)], hexc('#3c3a3a'))
        for _ in range(60):
            x, y = r.uniform(62, 106), r.uniform(20, 140)
            l.line([(x, y), (x + r.uniform(-1, 1), y + r.uniform(5, 14))], r.uniform(.7, 1.6), r.choice(('#2a282a', '#54524e', '#46524a')))
        for x, y, w, h, n in ((30, 92, 15, 12, 80), (138, 96, 14, 14, 80), (22, 128, 18, 12, 90), (146, 130, 16, 12, 90), (50, 60, 9, 8, 34), (122, 60, 9, 8, 34), (56, 118, 8, 14, 50), (112, 116, 8, 14, 50)):
            dabs(l, x, y, w, h, n, ('#22381c', '#3c5a28', '#648038', '#94a04c'), r, length=2.2, width=1)
    clipped(c, rock, wet)
    # The water: one jet over the lip, then veils.
    c.poly([(80, 17), (92, 17), (93.6, 22), (95, 60), (99, 100), (104, 146), (66, 146), (73, 100), (77, 60), (78.6, 22)], hexc('#9cc0d0'))
    c.poly([(81.4, 17), (90.6, 17), (92, 40), (94, 90), (97, 146), (73, 146), (77, 90), (79.6, 40)], hexc('#cfe6ee'))
    for _ in range(120):
        t = r.random()
        y = 19 + t * 123
        half = 4 + t * 15
        x = 86 + r.uniform(-half, half)
        c.line([(x, y), (x + (x - 86) * .05, y + r.uniform(5, 15))], r.uniform(.6, 1.5), r.choice(('#ffffff', '#f2fafc', '#a4c8d8', '#80aabc', '#ffffff')))
    c.poly([(78, 17), (94, 17), (93, 21), (79, 21)], hexc('#dff0f4'))
    # Spray at the foot, and the stones it has been working on.
    for _ in range(150):
        a, d = r.uniform(math.pi, math.tau), r.random() ** .6
        c.disc(85 + math.cos(a) * d * 34, 146 + math.sin(a) * d * 20, r.uniform(.7, 2), r.choice(('#e8f4f8', '#ffffff', '#c4dce6', '#d8ecf2')))
    for x, y, w in ((52, 144, 9), (118, 144, 10), (38, 146, 7), (134, 146, 7)):
        c.blob(x, y, w, w * .55, 0, ('#33302e', '#6a645c', '#a09a8c'))
    # Trees at the lip.
    for x, y, h in ((56, 28, 17), (48, 38, 15), (64, 22, 13), (110, 26, 16), (119, 34, 15), (128, 46, 14), (39, 50, 13), (103, 19, 12)):
        for k in range(4):
            w, yy = (4 - k) * h / 13 + .5, y - k * h / 5
            c.poly([(x - w * 1.3, yy), (x + w * 1.3, yy), (x, yy - h / 2.8)], hexc('#10241a'))
            c.poly([(x - w * 1.1, yy - .4), (x + w * .2, yy - .4), (x - .2, yy - h / 3.1)], hexc('#2f5638' if k % 2 else '#1c3a28'))
    grass_fringe(c, 4, 50, 147, 16, r)
    grass_fringe(c, 122, 164, 147, 16, r)
    return finish(c, 'wasserfall')


def trauttmansdorff():
    """Schloss Trauttmansdorff: ochre, crenellated, up to the eaves in ivy, above terraces of palms."""
    c = Canvas(206, 142)
    r = random.Random(1870)
    c.blob(103, 134, 100, 6, 0, GROUND_SHADOW, shift=.02)
    # Terraces first: three lips of wall with green between them.
    for y, x0, x1 in ((96, 22, 186), (110, 12, 196), (124, 4, 202)):
        c.poly([(x0, y - 6), (x1, y - 6), (x1 + 3, y + 9), (x0 - 3, y + 9)], hexc('#3c5426'))
        dabs(c, (x0 + x1) / 2, y - 3, (x1 - x0) / 2 - 3, 4, 170, ('#2c4420', '#476a2c', '#749040', '#a4ac4c'), r, length=2.2, width=1)
        masonry_quad(c, [(x0 - 2, y + 2), (x1 + 2, y + 2), (x1 + 3, y + 10), (x0 - 3, y + 10)], 3, 32, r)
        rect(c, x0 - 2.6, y + 1, x1 + 2.6, y + 2.6, '#d0c8b0')
    # Main building, side wing, round the corner in shade.
    plaster(c, [(56, 38), (128, 38), (128, 92), (56, 92)], PLASTER_OCHRE, 100, r)
    plaster(c, [(128, 38), (148, 44), (148, 92), (128, 92)], PLASTER_OCHRE_SIDE, 36, r)
    plaster(c, [(30, 58), (56, 58), (56, 92), (30, 92)], PLASTER_OCHRE, 34, r)

    def battlements(x0, x1, y, step=7.2, tone='#ecdcb4', dark='#a88e60'):
        rect(c, x0, y, x1, y + 3, dark)
        rect(c, x0, y, x1, y + 1.2, tone)
        x = x0
        while x + 4 <= x1 + .1:
            rect(c, x, y - 5, x + 4.4, y + .6, dark)
            rect(c, x, y - 5, x + 3.4, y, tone)
            x += step
    battlements(55, 128.6, 36)
    battlements(29, 56, 56.6)
    c.poly([(128.6, 36), (149, 42), (149, 45), (128.6, 39)], hexc('#7a6240'))
    for k in range(3):
        x, y = 131 + k * 6.6, 36.8 + k * 1.95
        c.poly([(x, y - 5), (x + 3.8, y - 3.9), (x + 3.8, y + 1), (x, y)], hexc('#8c724a'))
    # A corner tower with a flag nobody has lowered since 1889.
    plaster(c, [(112, 18), (130, 18), (130, 92), (112, 92)], PLASTER_OCHRE, 44, r)
    rect(c, 126.4, 18, 130, 92, '#b89868')
    battlements(110.8, 131.4, 16, 5.6)
    c.line([(121, 12), (121, .5)], 1.5, '#8a8478')
    c.poly([(121, 1), (131, 2.6), (128.6, 4.6), (131, 6.8), (121, 6.4)], hexc('#f0c83c'))
    c.poly([(121, 1), (131, 2.6), (129.4, 3.6), (121, 3)], hexc('#2a2622'))
    for row, y in enumerate((44, 58, 73)):
        for k in range(5):
            x = 61 + k * 10
            panes(c, x, y, 4.6, 7.6, lit=(row, k) in ((1, 3), (2, 0)), trim='#f2e6c8')
            if row == 1:
                rect(c, x - 1.6, y + 8.4, x + 6.2, y + 9.6, '#c8b083')
    for y in (28, 44, 60, 76):
        c.poly(gothic(119, y + 8, 5.4, 9), hexc('#f2e6c8'))
        c.poly(gothic(119, y + 7.4, 3.8, 7.6), hexc('#28303c'))
    for x in (36, 46):
        panes(c, x, 66, 4.4, 7, trim='#f2e6c8')
        panes(c, x, 79, 4.4, 7, lit=x == 46, trim='#f2e6c8')
    for k in range(2):
        x = 133 + k * 8
        c.poly([(x, 56 + k * 2.4), (x + 3.6, 57 + k * 2.4), (x + 3.6, 65 + k * 2.4), (x, 64 + k * 2.4)], hexc('#2a2620'))
        c.poly([(x, 74 + k * 1.6), (x + 3.6, 75 + k * 1.6), (x + 3.6, 83 + k * 1.6), (x, 82 + k * 1.6)], hexc('#2a2620'))
    # The balcony of the second floor: hers.
    rect(c, 79, 67.4, 96, 69.4, '#f2e6c8')
    for x in range(80, 97, 3):
        c.line([(x, 62.6), (x, 67.6)], .7, '#3a3430')
    c.line([(79, 62.4), (96.4, 62.4)], .9, '#3a3430')
    # Ivy.
    for x, y, w, h, n in ((58, 82, 6, 12, 110), (62, 66, 4, 14, 60), (110, 84, 5, 10, 70), (33, 82, 5, 12, 80), (141, 82, 7, 12, 90), (100, 87, 14, 5, 80), (74, 88, 12, 5, 70)):
        dabs(c, x, y, w, h, n, ('#1c3418', '#30521f', '#547a2e', '#7ca03e'), r, length=1.6, width=1, blob=True)
    # Palms and cypresses.
    for x, y, h in ((17, 108, 25), (42, 95, 19), (170, 98, 25), (190, 118, 28), (152, 96, 18)):
        c.line([(x, y), (x + .8, y - h)], 2.6, '#3a2a1a')
        c.line([(x - .5, y), (x + .3, y - h)], 1.2, '#8a6a42')
        for k, (dx, up, down) in enumerate(((-10, 1, 7), (10, 1, 7), (-9, 5, 2), (9, 5, 2), (-5, 8, -2), (5, 8, -2), (-6, 1, 9), (6, 1, 9), (0, 9, -5))):
            q = [(x + .8 + dx * t, y - h - up * math.sin(t * math.pi * .8) + down * t * t) for t in (0, .3, .6, .85, 1)]
            c.line(q, 2.4, '#1e3a1c')
            c.line([(u, v - .7) for u, v in q], 1.2, ('#5e8c36', '#3e6a2c', '#86b04a')[k % 3 if dx < 1 else 1])
    for x, y, h in ((29, 92, 27), (158, 93, 29), (180, 108, 24)):
        c.blob(x, y - h * .5, 3.4, h * .56, 0, ('#13241a', '#24442a', '#416a38'), shift=.2)
    for _ in range(90):
        x, y = r.uniform(12, 194), r.choice((93, 107, 121)) + r.uniform(-2, 2)
        c.disc(x, y, .9, r.choice(('#e8584c', '#f4c84a', '#f6f2e4', '#d86ab0', '#8a6ad0')))
    grass_fringe(c, 4, 202, 137, 44, r)
    return finish(c, 'trauttmansdorff')


def urlaerche():
    """The old larch of St. Gertraud: more trunk than tree. Hollow, struck, propped up, and at the top of it one green branch."""
    c = Canvas(150, 190)
    r = random.Random(850)
    c.blob(74, 180, 56, 7, 0, GROUND_SHADOW, shift=.02)
    bark = ('#2c1c14', '#5e4030', '#94694a')
    # Limbs, dead ones grey.
    limbs = (
        ([(70, 70), (52, 54), (34, 50), (18, 40)], 8, True), ([(82, 62), (98, 44), (112, 38), (130, 22)], 8, True),
        ([(76, 56), (74, 36), (80, 20), (76, 5)], 9, False), ([(66, 84), (44, 80), (26, 84)], 6, True),
        ([(88, 88), (110, 78), (130, 80)], 6, True), ([(76, 40), (62, 28), (56, 14)], 4.4, False), ([(98, 44), (100, 30), (96, 18)], 3.6, True))
    for pts, w, alive in limbs:
        tones = bark if alive else ('#4a443c', '#867c6e', '#c0b6a4')
        for (a, b), (d, e) in zip(pts, pts[1:]):
            pole(c, a, b, d, e, w, tones, r, grain=5)
            w *= .72
    # The trunk: wide as a barn door, twisted, a cave at its foot.
    trunk = [(62, 56), (65, 47), (69, 53), (74, 44), (79, 51), (85, 42), (91, 52), (96, 84), (101, 118), (106, 148), (120, 172), (130, 181), (106, 179), (94, 183), (74, 178), (56, 184), (42, 179), (20, 182), (32, 170), (44, 146), (50, 114), (56, 82)]
    c.poly(trunk, hexc(bark[1]))

    def grain(l):
        for _ in range(150):
            t = r.random()
            x0 = 54 + t * 44
            sway = r.uniform(-3, 3)
            p = [(x0 + (t - .5) * -8, 46), (x0 + sway, 90), (x0 + (t - .5) * 22 + sway, 140), (x0 + (t - .5) * 72, 184)]
            k = r.randrange(2)
            l.line(p[k:k + 3], r.uniform(.8, 2.6), r.choice((bark[0], bark[2], mix(bark[1], bark[2], .5), mix(bark[0], bark[1], .5), '#a87c58') if t < .55 else (bark[0], mix(bark[0], bark[1], .5), bark[1])))
        # Where the lightning went down: bare wood.
        l.poly([(82, 48), (89, 48), (90, 84), (84, 116), (87, 134), (80, 118), (84, 84)], hexc('#8a7c68'))
        l.poly([(83, 48), (86, 48), (86, 84), (81.6, 114), (83, 84)], hexc('#cfc2a8'))
        moss_patch(l, r, 48, 160, 13, 16, 90)
        moss_patch(l, r, 60, 104, 6, 22, 46)
        moss_patch(l, r, 100, 172, 16, 7, 46)
    clipped(c, trunk, grain)
    cave = [(60, 180), (58, 160), (62, 146), (70, 138), (78, 141), (84, 152), (88, 168), (88, 180)]
    c.poly([(x + (x - 73) * .14, y - 1.6) for x, y in cave], hexc('#a07a54'))
    c.poly(cave, hexc('#120b0a'))
    c.poly([(62, 180), (61, 164), (66, 150), (70, 150), (66, 166), (68, 180)], hexc('#2e1d15'))
    # A hole higher up, where somebody lives.
    c.blob(74, 98, 17, 16.4, 0, ('#a07a54',) * 3, shift=0)
    c.blob(74, 98.6, 15, 14.4, 0, ('#150d0b',) * 3, shift=0)
    # Two props and an iron band: protected since 1979, and it does not care.
    pole(c, 20, 182, 47, 112, 3.6, LARCH, r)
    rect(c, 48.4, 124, 102, 127, '#34383c')
    rect(c, 48.4, 124, 84, 125.2, '#7c848a')
    # Needles, gold: tufts along everything that is still alive.
    gold = ('#7a5412', '#b4821e', '#e0b03a', '#f8dc78')
    for x, y, w, h, n in ((18, 42, 16, 9, 130), (36, 52, 15, 9, 130), (54, 58, 10, 7, 70), (128, 26, 16, 10, 140), (110, 40, 14, 9, 120), (96, 20, 9, 8, 70), (28, 86, 15, 8, 110), (46, 80, 9, 6, 50),
                          (128, 82, 15, 8, 110), (110, 78, 10, 6, 60), (98, 48, 8, 6, 50)):
        dabs(c, x, y + h * .5, w, h, n // 2, gold[:2], r, length=3.4, width=1.2, angle=math.pi / 2)
        dabs(c, x, y, w, h, n, gold, r, length=2.8, width=1.1)
    for _ in range(40):
        c.line([(x := r.uniform(16, 132), y := r.uniform(180, 186)), (x + 2, y - .4)], .8, r.choice(gold[1:]))
    grass_fringe(c, 20, 130, 185, 34, r)
    return finish(c, 'urlaerche')


def tooth(c, x, foot, h, r, tilt=0.):
    """One tooth of the barrier: a blunt pyramid of poured concrete, eighty winters old."""
    top, w = foot - h, h * .56
    a, b = (x - w * .3 + tilt, top), (x + w * .32 + tilt, top - h * .02)
    c.poly([a, b, (x + w * .3, foot), (x - w, foot - h * .06)], hexc('#b2aea2'))
    c.poly([b, (x + w * .52 + tilt, top + h * .1), (x + w, foot - h * .12), (x + w * .3, foot)], hexc('#6c6a64'))
    c.poly([a, b, (x + w * .52 + tilt, top + h * .1), (x - w * .08 + tilt, top + h * .11)], hexc('#d8d4c6'))
    # Board marks of the formwork.
    for k in range(1, 5):
        t = k / 5
        c.line([(x - w * (.3 + .7 * t) + tilt * (1 - t), top + h * .94 * t), (x + w * .31 + tilt * (1 - t), top + h * t)], .7, '#928e82')
        c.line([(x + w * .31 + tilt * (1 - t), top + h * t), (x + w * (.52 + .46 * t) + tilt * (1 - t), top + h * (.1 + .78 * t))], .6, '#54524e')
    for _ in range(int(h * 1.6)):
        t = r.random()
        px, py = x - w * (.3 + .7 * t) * r.uniform(-.3, .95), top + h * t
        c.disc(px, py, r.uniform(.4, 1), r.choice(('#8a8678', '#c8c4b4', '#9a9c78', '#c4a850', '#7c7a72')))
    c.line([(x + w * .1, top + h * .3), (x + w * .02, top + h * .55), (x + w * .12, top + h * .72)], .8, '#4a4844')
    for dx in (-.5, .1):
        moss_patch(c, r, x + w * dx, foot - 2, w * .4, 2.4, 14)


def hoecker():
    """Three teeth of the tank barrier at Plamort."""
    c = Canvas(104, 48)
    r = random.Random(1939)
    c.blob(52, 42, 50, 4.6, 0, GROUND_SHADOW, shift=.02)
    tooth(c, 18, 41, 33, r, -1)
    tooth(c, 52, 43, 37, r, 1)
    tooth(c, 86, 41, 32, r, 2)
    grass_fringe(c, 2, 102, 45, 40, r)
    return finish(c, 'hoecker')


def bunker():
    """The bunker above the barrier: a rock that is not one. Somebody has put a flower box under the embrasure."""
    c = Canvas(112, 76)
    r = random.Random(20)
    c.blob(56, 70, 53, 5, 0, GROUND_SHADOW, shift=.02)
    hump = [(3, 70), (6, 50), (16, 34), (28, 22), (46, 13), (66, 12), (84, 20), (98, 34), (106, 52), (109, 70)]
    crag(c, hump, 73, ('#46423c', '#7c766a', '#b0a898'), r, slab=10, cx=52)
    clipped(c, hump, lambda l: [dabs(l, x, y, w, h, n, ('#2c4420', '#48662a', '#74903e', '#a0a84a'), r, length=2.4, width=1.1)
                                for x, y, w, h, n in ((42, 18, 28, 7, 150), (82, 28, 16, 8, 80), (14, 48, 9, 12, 60), (100, 54, 8, 14, 60))])
    face = [(26, 36), (84, 36), (88, 70), (22, 70)]
    c.poly(face, hexc('#8e8a7e'))

    def concrete(l):
        for k in range(8):
            l.line([(20, 38 + k * 4.4), (90, 38 + k * 4.4)], .6, r.choice(('#7a766a', '#a29e90')))
        for _ in range(130):
            l.disc(r.uniform(22, 88), r.uniform(36, 70), r.uniform(.4, 1.1), r.choice(('#a8a496', '#76726a', '#bcb8a8', '#868a68')))
        for x in (34, 60, 78):
            l.line([(x, 48), (x + r.uniform(-1, 1), 48 + r.uniform(7, 15))], 1.2, '#8a5a34')
    clipped(c, face, concrete)
    rect(c, 24.6, 33.4, 85.6, 37.4, '#b8b4a4')
    rect(c, 24.6, 36, 85.6, 37.6, '#5c584e')
    # The embrasure, stepped inwards.
    for k, col in enumerate(('#6a665c', '#48453e', '#141210')):
        c.poly([(46 + k * 3, 43 + k * 1.6), (80 - k * 3, 43 + k * 1.6), (78 - k * 3, 53 - k * 1.2), (48 + k * 3, 53 - k * 1.2)], hexc(col))
    rect(c, 48, 54, 78, 58.6, '#7a4c28')
    rect(c, 48, 54, 78, 55.4, '#b07a44')
    for k in range(10):
        x = 50 + k * 3
        c.disc(x, 53.4, 1.6, '#3c6428')
        c.disc(x + .4, 52, 1.3, ('#d8382e', '#f06a58', '#c02c26')[k % 3])
    # The door stands open: iron, rust, a number.
    rect(c, 29, 46, 41, 70, '#141210')
    c.poly([(29, 45), (24, 48), (24, 71), (29, 70)], hexc('#5a3c2a'))
    c.poly([(28, 46), (25, 48.4), (25, 69), (28, 69)], hexc('#7c5238'))
    for i, row in enumerate(('110111', '010101', '110101', '100101', '110111')):
        for j, v in enumerate(row):
            if v == '1':
                rect(c, 63 + j * 1.5, 61.6 + i * 1.5, 64.5 + j * 1.5, 63.1 + i * 1.5, '#ece8da')
    grass_fringe(c, 4, 108, 73, 40, r)
    return finish(c, 'bunker')


def marble_face(c, q, r, shade=0.):
    """Marble: nearly white, grey clouds in it, a glint where the saw went through a crystal."""
    base = mix(MARBLE[2], MARBLE[0], shade)
    c.poly(q, hexc(base))

    def veins(l):
        xs, ys = [p[0] for p in q], [p[1] for p in q]
        for _ in range(int((max(xs) - min(xs)) / 5) + 2):
            x, y = r.uniform(min(xs), max(xs)), r.uniform(min(ys), max(ys))
            l.line([(x, y), (x + r.uniform(3, 8), y + r.uniform(-4, 1)), (x + r.uniform(8, 14), y + r.uniform(-6, 3))], r.uniform(.5, 1), mix(base, '#68727e', r.uniform(.3, .75)))
        for _ in range(int((max(xs) - min(xs)) * (max(ys) - min(ys)) / 26)):
            l.disc(r.uniform(min(xs), max(xs)), r.uniform(min(ys), max(ys)), .5, r.choice(('#ffffff', mix(base, '#8a94a0', .5), mix(base, '#c8b898', .4))))
    clipped(c, q, veins)


def marble_box(c, x, foot, w, h, d, r):
    marble_face(c, [(x, foot - h), (x + w, foot - h), (x + w, foot), (x, foot)], r)
    marble_face(c, [(x + w, foot - h), (x + w + d, foot - h - d * .5), (x + w + d, foot - d * .5), (x + w, foot)], r, .62)
    marble_face(c, [(x, foot - h), (x + d, foot - h - d * .5), (x + w + d, foot - h - d * .5), (x + w, foot - h)], r, .12)
    c.line([(x, foot - h), (x + w, foot - h), (x + w, foot)], .8, '#ffffff')
    for k in range(int(w / 4.4)):  # drill marks of the quarry
        c.line([(x + 2.4 + k * 4.4, foot - h + 1), (x + 2.4 + k * 4.4, foot - h + 5)], .8, '#a4acb4')


def marmorkran():
    """The yard at Laas: a gantry crane from the days of the inclined railway, and blocks numbered in red."""
    c = Canvas(176, 124)
    r = random.Random(1896)
    c.blob(88, 116, 84, 5.6, 0, GROUND_SHADOW, shift=.02)
    steel = ('#24382e', '#3c6650', '#6c9a7c')
    # The far legs first.
    for x0, x1 in ((30, 38), (146, 138)):
        pole(c, x0, 104, x1, 24, 3, tuple(mix(t, '#1c2420', .4) for t in steel), r)
    marble_box(c, 98, 108, 34, 22, 12, r)
    marble_box(c, 104, 88, 24, 15, 10, r)
    # The girder, a lattice.
    for y, w in ((14, 3.4), (27, 3.4)):
        pole(c, 4, y, 172, y, w, steel, r, grain=0)
    for k in range(14):
        x = 8 + k * 11.7
        c.line([(x, 27), (x + 5.8, 14), (x + 11.7, 27)], 1.8, steel[0])
        c.line([(x, 26.4), (x + 5.8, 13.6), (x + 11.7, 26.4)], 1, steel[1])
    for a, b, d in ((14, 30, 20), (162, 146, 156)):
        pole(c, a, 114, d, 28, 4.4, steel, r)
        pole(c, b, 114, d, 28, 4, steel, r)
        c.line([((a + d) / 2, 71), ((b + d) / 2, 71)], 2.2, steel[1])
        for x in (a, b):
            c.disc(x, 115, 3.4, '#1c1e20')
            c.disc(x, 114.6, 1.8, '#7c8488')
    # Trolley, chain, and one block in the air since the lunch break.
    rect(c, 56, 7, 78, 14, '#8c3c26')
    rect(c, 56, 7, 78, 9.4, '#c86a44')
    for x in (60, 74):
        c.disc(x, 14, 2.4, '#22262a')
    c.line([(67, 14), (67, 44)], 1.4, '#30343a')
    for x in (52, 84):
        c.line([(67, 43), (x, 58)], 1, '#30343a')
    c.disc(67, 43.6, 2.6, '#c89a30')
    marble_box(c, 48, 76, 34, 18, 9, r)
    marble_box(c, 22, 115, 40, 20, 12, r)
    marble_box(c, 72, 118, 28, 13, 9, r)
    # Red numbers, painted by hand.
    for x, y, digits in ((30, 100, '48'), (110, 92, '7'), (79, 109, '13')):
        for i, d in enumerate(digits):
            glyph = {'4': '101101111001001', '8': '111101111101111', '7': '111001010010010', '1': '010110010010111', '3': '111001111001111'}[d]
            for k, v in enumerate(glyph):
                if v == '1':
                    rect(c, x + i * 6 + k % 3 * 1.5, y + k // 3 * 1.5, x + i * 6 + k % 3 * 1.5 + 1.5, y + k // 3 * 1.5 + 1.5, '#c43a2c')
    for _ in range(80):
        c.disc(r.uniform(12, 160), r.uniform(114, 119), r.uniform(.6, 1.5), r.choice(('#ffffff', '#d4dadf', '#b4bcc4')))
    grass_fringe(c, 6, 170, 119, 26, r)
    return finish(c, 'marmorkran')


def marmorblock(step):
    """The block for Michelangemse: untouched, twice hit, and what was in it all along."""
    c = Canvas(56, 52)
    r = random.Random(1475)
    c.blob(28, 46, 24, 4, 0, GROUND_SHADOW, shift=.02)
    if step == 0:
        marble_box(c, 6, 46, 32, 30, 13, r)
    elif step == 1:
        q = [(8, 30), (14, 18), (24, 13), (38, 13), (47, 19), (50, 32), (46, 42), (36, 47), (16, 47), (8, 41)]
        marble_face(c, q, r)
        marble_face(c, [(38, 13), (47, 19), (50, 32), (46, 42), (36, 47), (37, 28)], r, .55)
        marble_face(c, [(14, 18), (24, 13), (38, 13), (37, 24), (22, 25)], r, .1)
        c.line([(14, 18), (22, 25), (37, 24), (38, 13)], .8, '#ffffff')
        c.line([(22, 25), (16, 47)], .7, '#b4bcc4')
    elif step == 2:
        # A ball at first sight.
        c.disc(28, 28, 20, MARBLE[0])
        c.disc(27.2, 27.2, 18.8, MARBLE[1])
        c.disc(25, 24.6, 14.4, '#d4dade')
        c.disc(23, 22, 8.4, '#f2f5f6')
        clipped(c, [(28 + math.cos(a / 16 * math.tau) * 20, 28 + math.sin(a / 16 * math.tau) * 20) for a in range(16)], lambda l: [
            l.line([(x := r.uniform(10, 44), y := r.uniform(10, 44)), (x + r.uniform(4, 9), y + r.uniform(-5, 2))], .7, '#a8b0ba') for _ in range(7)])
    else:
        # At second sight it has spines and a nose, and it looks to the left, at whoever carved it.
        for x in (17, 24, 36, 43):
            c.blob(x, 45, 3.4, 1.9, 0, ('#7c848e', '#d4dade', '#ffffff'))
        back = [(17, 43.6), (15.6, 32), (17.4, 21), (23, 13.4), (31, 10.4), (40, 13), (47, 20.6), (50, 31), (48, 41), (43, 45)]
        c.poly(back, hexc('#7c848e'))
        c.blob(31, 37, 9.4, 7.6, 0, ('#8e969f', '#b8c0c8', '#d8dee2'))
        # Spines in rows from the back to the front, each laid towards the tail.
        rows = []
        for ring in (1, .8, .6, .4):
            for k in range(int(17 * ring) + 2):
                a = math.pi * (1.08 + 1.06 * k / (int(17 * ring) + 1))
                rows.append((32.6 + math.cos(a) * 16.6 * ring, 37 + math.sin(a) * 25.6 * ring, a))
        for x, y, a in rows:
            ux, uy = math.cos(a) * 3.4 + 2.6, math.sin(a) * 5 - .4
            n = math.hypot(ux, uy)
            px, py = -uy / n * 1.9, ux / n * 1.9
            c.poly([(x - px * 1.2, y - py * 1.2), (x + ux * 1.14, y + uy * 1.14), (x + px * 1.2, y + py * 1.2)], hexc('#5c646e'))
            c.poly([(x - px * .8, y - py * .8), (x + ux, y + uy), (x + px * .7, y + py * .7)], hexc('#ffffff' if x + y < 46 else '#e4e9ec' if x + y < 62 else '#b8c0c8'))
        # The face: a wedge of polished stone.
        face = [(22.4, 26.6), (16.4, 27.6), (11.6, 32), (4.6, 37), (4.4, 39.6), (9, 42.4), (17, 44.4), (24, 43.6), (26, 35)]
        c.poly([(x + (.9 if x > 16 else -.9), y + (.9 if y > 36 else -.9)) for x, y in face], hexc('#5c646e'))
        c.poly(face, hexc('#eef1f2'))
        c.poly([(4.8, 39.6), (9, 42.4), (17, 44.4), (24, 43.6), (25, 39), (15, 40.4)], hexc('#b8c0c8'))
        c.disc(21.4, 28.4, 3.3, '#5c646e')
        c.disc(21.2, 28.6, 2.5, '#d4dade')
        c.disc(21.6, 29.2, 1.3, '#8e969f')
        c.disc(14, 34, 1.9, '#2e3640')
        c.disc(13.4, 33.4, .7, '#ffffff')
        c.disc(4.6, 37.6, 2.1, '#2e3640')
        c.disc(4.1, 37, .7, '#aeb6be')
        c.line([(8.6, 40.6), (12, 41), (15.4, 39.6)], .9, '#5c646e')
    for _ in range((6, 34, 44, 50)[step]):
        c.disc(r.uniform(4, 52), r.uniform(45, 49), r.uniform(.6, 1.6), r.choice(('#ffffff', '#d4dadf', '#a8b0b8')))
    return finish(c, f'marmorblock-{step}')


def schreibmaschine():
    """Peter Mitterhofer's typewriter of 1864: a wooden box with a drum in it, on a trestle; and the paper that is waiting."""
    c = Canvas(64, 58)
    r = random.Random(1864)
    c.blob(32, 53, 27, 3.4, 0, GROUND_SHADOW, shift=.02)
    for x0, x1 in ((12, 7), (52, 57), (20, 17), (44, 47)):
        pole(c, x0, 34, x1, 53, 2.8, LARCH_DARK, r)
    planks(c, [(4, 30), (60, 30), (62, 36), (2, 36)], 3, LARCH, r, vertical=False)
    rect(c, 2, 35.6, 62, 38, LARCH[0])
    # The box: pear wood, honey brown.
    c.poly([(12, 17), (50, 17), (54, 31), (8, 31)], hexc('#8a5a2c'))
    c.poly([(12, 17), (50, 17), (51, 21), (11, 21)], hexc('#c08a4a'))
    planks(c, [(11, 21), (51, 21), (54, 31), (8, 31)], 4, ('#5c381a', '#9a6834', '#c8925a'), r)
    c.poly([(8, 31), (54, 31), (54, 33), (8, 33)], hexc('#4a2c14'))
    # Keys in two steps, bone on wire.
    for row in range(3):
        for k in range(11):
            x, y = 13.4 + k * 3.4 + row * .8, 23 + row * 3
            c.disc(x, y + .7, 1.3, '#3a2412')
            c.disc(x, y, 1.15, '#f0e6cc')
    # Drum and paper.
    c.poly([(14, 11), (48, 11), (48, 18), (14, 18)], hexc('#5c381a'))
    c.poly([(14, 11), (48, 11), (48, 13.4), (14, 13.4)], hexc('#a87440'))
    for x in (12.6, 49.4):
        c.disc(x, 14.6, 3.6, '#3a2412')
        c.disc(x, 14.6, 2.4, '#a87440')
    c.poly([(19, 1), (43, 1.6), (43, 13), (19, 13)], hexc('#f6f0dc'))
    c.poly([(40.6, 1.6), (43, 1.6), (43, 13), (40.6, 13)], hexc('#d8d0b6'))
    for k, w in enumerate((9, 15, 12)):
        for j in range(int(w / 2.4)):
            rect(c, 21.4 + j * 2.4, 3.4 + k * 3, 23 + j * 2.4, 4.5 + k * 3, '#3c3832')
    return finish(c, 'schreibmaschine')


def stempelkasten():
    """The little box on a post that stands at every place worth a stamp: roof, flap, a pencil on a string."""
    c = Canvas(30, 50)
    r = random.Random(7)
    c.blob(15, 45.6, 10, 2.6, 0, GROUND_SHADOW, shift=.02)
    pole(c, 15, 22, 15, 45, 4, LARCH, r)
    planks(c, [(5, 11), (25, 11), (25, 27), (5, 27)], 1, LARCH, r)
    c.poly([(1.6, 12), (15, 2.4), (28.4, 12)], hexc('#4e3018'))
    shingles(c, [(13, 3), (17, 3), (28.6, 11.6), (1.4, 11.6)], 2, 5, ('#4a2a16', '#7c4a28', '#b07a48'), r, moss=0)
    # Red and white: the mark of the hiking trails.
    rect(c, 7.4, 13.6, 22.6, 24.6, '#f2eee0')
    rect(c, 7.4, 13.6, 22.6, 16.4, '#c83a2c')
    rect(c, 7.4, 21.8, 22.6, 24.6, '#c83a2c')
    c.disc(15, 19.1, 2, '#2a3a6a')
    c.disc(15, 19.1, 1, '#f2eee0')
    c.line([(23.6, 25), (26.6, 30), (25.4, 34)], .8, '#e0d8c0')
    c.line([(25.4, 33.4), (24.8, 38.4)], 1.7, '#e0a830')
    for _ in range(12):
        x = r.uniform(7, 23)
        c.line([(x, 47), (x + r.uniform(-1.2, 1.2), 47 - r.uniform(2, 5))], .8, r.choice(('#3c5a30', '#58793c', '#7a9a48')))
    return finish(c, 'stempelkasten')


def kehrstein():
    """A kerb stone from the pass road, white cap, black number field."""
    c = Canvas(20, 26)
    r = random.Random(48)
    c.blob(10, 23, 8.6, 2, 0, GROUND_SHADOW, shift=.02)
    c.poly([(4, 23), (4, 8), (6.4, 3.6), (13, 3.6), (15, 8), (15, 23)], hexc('#d8d4c6'))
    c.poly([(13, 3.6), (15, 8), (17, 9), (17, 22), (15, 23)], hexc('#7c786c'))
    c.poly([(4, 8), (6.4, 3.6), (13, 3.6), (15, 8)], hexc('#f6f2e6'))
    rect(c, 5.4, 10, 13.6, 16.4, '#22242a')
    for k in range(3):
        rect(c, 6.6 + k * 2.4, 11.6, 8 + k * 2.4, 14.8, '#f2eee0')
    moss_patch(c, r, 7, 21, 3, 1.6, 9)
    return finish(c, 'kehrstein')


# --- And who sits there ---

def kaisermantel(up=True):
    """Sisi von Flatterreich: a silver-washed fritillary, in German „the emperor's coat“. Stars in what would be her hair."""
    sp = Sprite(48, 40, seed=1837)
    wing = ('#7a300e', '#c05c1c', '#ec8c30', '#fabc62')
    k = 1 if up else .46
    fore = [(1, 18), (6, 8), (14, 2), (20, 2), (22, 8), (19, 16), (11, 21), (2, 22)]
    hind = [(1, 21), (10, 20), (17, 24), (18, 31), (13, 36), (6, 35), (2, 28)]
    for s in (-1, 1):
        at = lambda x, y: (23.5 + s * (1 + x * k), y + (0 if up else x * .16))
        for part, dots in ((hind, ((14, 26), (15, 30), (12, 33), (8, 33), (9, 27), (11, 30), (6, 30))),
                           (fore, ((18, 5), (20, 8), (18, 12), (15, 15), (14, 6), (15, 10), (11, 13), (10, 8), (7, 13), (6, 17), (11, 17)))):
            sp.shade(sp.mask().poly([at(*q) for q in part]), wing, radius=3.4, bias=.1 if s < 0 else .02)
            for x, y in dots:
                sp.pixel(*at(x, y), '#3a1408')
                if up:
                    sp.pixel(at(x, y)[0] + 1, at(x, y)[1], '#3a1408')
            for q in part[1:-1:2]:
                for t in np.linspace(.2, .7, 9):
                    sp.pixel(*at(q[0] * t, part[0][1] + (q[1] - part[0][1]) * t), '#8e3e14')
    # The body, laced very tightly, in black since 1889.
    for y0, y1, w in ((14, 21, 4.4), (20, 23, 2.4), (22, 35, 4.4)):
        sp.shade(sp.mask().poly([(23.5 - w / 2, y0), (23.5 + w / 2, y0), (23.5 + w / 2 - (.8 if y1 > 30 else 0), y1), (23.5 - w / 2 + (.8 if y1 > 30 else 0), y1)]), ('#141216', '#2c2830', '#4c4652'), radius=1.8)
    sp.pixel(23, 17, '#f4f0e4')
    sp.pixel(24, 17, '#f4f0e4')
    # A lot of hair, and nine stars.
    sp.shade(sp.mask().ellipse(23.5, 10.4, 5.6, 5), ('#2a160e', '#4e2c1a', '#7a4a2c'), radius=2.4)
    sp.shade(sp.mask().ellipse(23.5, 11.6, 3.5, 3.4), ('#a87858', '#dcb490', '#f6dcc0'), radius=2)
    for x in (22, 25):
        sp.pixel(x, 11, '#1a1014')
        sp.pixel(x, 12, '#1a1014')
    sp.pixel(23, 14, '#b84848')
    sp.pixel(24, 14, '#b84848')
    for x, y in ((18, 10), (20, 7), (23, 6), (26, 6), (28, 9), (19, 13), (28, 13)):
        sp.pixel(x, y, '#ffffff')
    for s in (-1, 1):
        sp.paint(sp.mask().line([(23.5 + s * 2, 6), (23.5 + s * 5, 2), (23.5 + s * 7, 1)], 1), '#2a160e')
        sp.pixel(23.5 + s * 7, 1, '#f0a040')
    sp.export(OUT / f'kaisermantel{"" if up else "-2"}.png')


def kauz():
    """Kauz Richards: a boreal owl in the hole of the larch. Headband, earring, and lids that have seen things."""
    sp = Sprite(34, 34, seed=1943)
    brown = ('#2e2018', '#54402e', '#7c6046', '#a88a68')
    face = ('#8a8274', '#c8c0b0', '#eee8dc')
    sp.shade(sp.mask().poly([(5, 33), (5, 20), (9, 14), (25, 14), (29, 20), (29, 33)]), brown, radius=5)
    for x, y in ((10, 27), (15, 29), (20, 27), (24, 30), (12, 31), (18, 24), (8, 23), (26, 25)):
        sp.pixel(x, y, '#e4dccc')
        sp.pixel(x + 1, y, '#e4dccc')
    sp.shade(sp.mask().ellipse(17, 13.6, 13.4, 11.4), brown, radius=5, bias=.02)
    for x in (11, 23):
        sp.shade(sp.mask().ellipse(x, 14.6, 6, 6.6), face, radius=3.4, bias=.02)
        sp.paint(sp.mask().ellipse(x, 14.8, 3.4, 3.4), '#2a1c14')
        sp.paint(sp.mask().ellipse(x, 15, 2.6, 2.6), '#e8b430')
        sp.paint(sp.mask().ellipse(x + (.4 if x < 17 else -.4), 15.6, 1.3, 1.3), '#0e0a0a')
        # Lids at three quarters.
        sp.paint(sp.mask().poly([(x - 4, 10.6), (x + 4, 10.6), (x + 3.6, 14.4), (x - 3.6, 14.4)]), '#6e5a48')
        sp.paint(sp.mask().line([(x - 3.6, 14.6), (x + 3.6, 14.6)], 1), '#1c120e')
        for dx in (-3, 0, 3):
            sp.pixel(x + dx, 19.6, '#8a7c6a')
    sp.shade(sp.mask().poly([(15.4, 15), (18.6, 15), (17, 20.4)]), ('#8a7a3c', '#d8c878', '#f6ecb0'), radius=1.6)
    # Headband with a tail of cloth, and feathers that will not lie down.
    sp.shade(sp.mask().poly([(3.6, 7), (12, 5.4), (22, 5.4), (30.4, 7), (31, 10.6), (22, 9), (12, 9), (3, 10.6)]), ('#5a1410', '#a42a20', '#d8503c'), radius=1.8, bias=.08)
    for x, y in ((8, 8), (13, 7), (18, 7), (23, 7), (27, 8)):
        sp.pixel(x, y, '#f4d47a')
    sp.shade(sp.mask().poly([(30, 8), (33, 12), (32, 18), (30, 13)]), ('#5a1410', '#a42a20', '#d8503c'), radius=1.2)
    for pts in ([(9, 5), (7, 1)], [(13, 4), (13, 0)], [(18, 4), (20, 0)], [(23, 4.6), (27, 1)], [(16, 4), (15, 1)]):
        sp.paint(sp.mask().line(pts, 1.5), '#7c6046')
        sp.pixel(*pts[-1], '#c0a888')
    sp.pixel(4, 19, '#f0cc50')
    sp.pixel(4, 20, '#f0cc50')
    sp.pixel(4, 21, '#c08a24')
    sp.export(OUT / 'kauz.png')


def specht(up=True):
    """Jürgen Klopf: a great spotted woodpecker with a cap, glasses, and a beard he does not need. Head back, and head down."""
    sp = Sprite(44, 48, seed=67)
    black = ('#101014', '#26262e', '#44444e')
    white = ('#a8a498', '#dcd8cc', '#faf8f0')
    red = ('#6e1410', '#b82a20', '#e8523c')
    sp.shade(sp.mask().poly([(12, 30), (6, 45), (10, 46), (17, 36)]), black, radius=2)
    sp.shade(sp.mask().poly([(14, 17), (23, 17), (26, 26), (24, 35), (18, 39), (12, 36), (10, 27)]), white, radius=4)
    sp.shade(sp.mask().poly([(14, 34), (22, 35), (18, 41), (12, 40)]), red, radius=2)
    sp.shade(sp.mask().poly([(9, 18), (16, 17), (17, 27), (13, 38), (8, 32), (7, 24)]), black, radius=3)
    for y in (22, 26, 30):
        for x in range(9, 15, 2):
            sp.pixel(x, y, '#f4f0e4')
            sp.pixel(x + 1, y, '#f4f0e4')
    for x in (17, 21):
        sp.paint(sp.mask().line([(x, 38), (x + 1, 43), (x + 4, 44)], 1.4), '#5c5a54')
    hx, hy = (20, 12) if up else (25, 18)
    at = lambda pts: [(hx + x, hy + y) for x, y in pts]
    sp.shade(sp.mask().ellipse(hx, hy, 8, 7.2), white, radius=3.4)
    sp.shade(sp.mask().poly(at([(-8, 1), (-5, 4), (-3, 8), (-9, 9), (-10, 3)])), black, radius=2)
    # Beard, short, ginger; it was a mild winter.
    sp.shade(sp.mask().poly(at([(-2, 3), (4, 3.4), (8, 2.4), (7, 6), (3, 8), (-1, 7)])), ('#6a4a28', '#a87a48', '#d0a470'), radius=1.8, bias=.04)
    bill = at([(6, -1), (17, 1.4), (6, 3.4)]) if up else at([(4, 0), (12, 9), (2, 5)])
    sp.shade(sp.mask().poly(bill), ('#3a3a40', '#6e6e78', '#a8a8b0'), radius=1.4)
    # Glasses.
    for x in (0, 5.6):
        sp.paint(sp.mask().ellipse(hx + x, hy - 1, 2.8, 2.5), '#1a1a20')
        sp.paint(sp.mask().ellipse(hx + x, hy - 1, 1.8, 1.5), '#d8ecf4')
        sp.pixel(hx + x + .4, hy - .8, '#0e0a0a')
    sp.paint(sp.mask().line(at([(-3, -1.4), (-7, -2)]), 1), '#1a1a20')
    # The cap.
    sp.shade(sp.mask().poly(at([(-8, -3), (-7, -7.4), (-2, -9.6), (4, -8.6), (7, -4)])), red, radius=2.4, bias=.06)
    sp.shade(sp.mask().poly(at([(4, -5), (13, -4), (13, -2.6), (5, -2.6)])), red, radius=1.4, bias=-.05)
    for dx, dy in ((-1, -6), (0, -6), (-1, -5), (1, -6), (-1, -7)):
        sp.pixel(hx + dx, hy + dy, '#fff4d8')
    if not up:
        for x, y in ((39, 24), (41, 28), (35, 31), (41, 21)):
            sp.pixel(x, y, '#f8e8a0')
    sp.export(OUT / f'specht{"" if up else "-2"}.png')


def gaemse():
    """Michelangemse: a chamois in the paper hat of the marble workers, dusted white to the elbows, chisel behind the ear."""
    sp = Sprite(66, 68, seed=1501)
    fur = ('#3a2414', '#6a4426', '#96683c', '#c09460')
    dark = ('#1c120c', '#38241a', '#5a3e2c')
    pale = ('#a8987c', '#d8cab0', '#f4ecdc')
    # Far legs, near legs: dark, and white with dust from the knee down.
    for pts in ([(20, 44), (17, 54), (18, 64)], [(44, 44), (46, 54), (45, 64)]):
        sp.shade(sp.mask().line(pts, 3.6), ('#140c08', '#2a1a12', '#3c281c'), radius=1.6)
    sp.shade(sp.mask().poly([(12, 30), (22, 26), (38, 27), (48, 24), (53, 32), (50, 43), (40, 47), (24, 47), (13, 45), (9, 38)]), fur, radius=7, bias=.02)
    sp.paint(sp.mask().line([(13, 29.6), (24, 26.4), (38, 27.4), (47, 25)], 1.6), '#3a2414')
    sp.shade(sp.mask().poly([(9, 32), (5, 34), (6, 40), (10, 39)]), dark, radius=1.4)
    for pts in ([(15, 42), (13, 53), (14, 65)], [(40, 44), (40, 54), (39, 65)]):
        sp.shade(sp.mask().line(pts, 4.6), dark, radius=2)
        x, y = pts[2]
        sp.shade(sp.mask().poly([(x - 2.4, 55), (x + 2.4, 55), (x + 2.8, 66), (x - 2.8, 66)]), pale, radius=2)
        sp.paint(sp.mask().poly([(x - 2.8, 64), (x + 3.4, 64), (x + 3.4, 67), (x - 2.8, 67)]), '#1c120c')
    # Neck and head: the white mask with the black stripe through the eye.
    sp.shade(sp.mask().poly([(38, 32), (41, 18), (49, 12), (56, 17), (54, 30), (49, 40)]), fur, radius=4, bias=.02)
    sp.shade(sp.mask().poly([(48, 24), (54, 20), (53, 32), (49, 38)]), pale, radius=2.4)
    sp.shade(sp.mask().poly([(43, 13), (37, 9), (38, 14), (43, 17)]), fur, radius=1.6)
    sp.shade(sp.mask().poly([(44, 12), (52, 10), (58, 15), (64, 22), (63, 26), (57, 27), (50, 24), (44, 20)]), pale, radius=3)
    sp.paint(sp.mask().poly([(48, 12.6), (52, 13), (62, 22), (60, 24), (52, 18), (47, 16)]), '#38241a')
    sp.pixel(53, 15, '#f4ecdc')
    sp.pixel(54, 16, '#0e0a08')
    sp.pixel(54, 15, '#0e0a08')
    sp.paint(sp.mask().ellipse(63, 23, 1.6, 1.4), '#1c120c')
    sp.paint(sp.mask().line([(58, 26), (62, 25.6)], 1), '#5a3e2c')
    # The hat, folded from yesterday's „Dolomiten“, and the chisel.
    sp.shade(sp.mask().poly([(42, 14), (42, 9), (50, 7), (56, 9), (57, 14), (49, 12.4)]), ('#a8a090', '#dcd6c4', '#f8f4e8'), radius=2.4)
    for x, y in ((44, 11), (47, 10), (49, 10), (48, 11), (54, 11), (55, 12), (44, 12)):
        sp.pixel(x, y, '#6a6458')
    sp.paint(sp.mask().line([(37, 8), (41, 14)], 1.6), '#8a949c')
    sp.paint(sp.mask().line([(41, 14), (43, 17)], 2), '#c88a3c')
    # The horns: straight up, and at the very end they change their mind.
    for x in (45, 51):
        sp.paint(sp.mask().line([(x + 1, 14), (x + 1, 6)], 1.8), '#1c1410')
        for dx, dy in ((1, 5), (0, 4), (-1, 3), (-2, 3), (-3, 4), (-3, 5), (0, 3), (-2, 4), (1, 4)):
            sp.pixel(x + dx, dy, '#1c1410')
        sp.pixel(x + 1, 9, '#5a4a40')
    # A mallet, resting too.
    sp.paint(sp.mask().line([(61, 50), (59, 66)], 2), '#a8743c')
    sp.shade(sp.mask().poly([(54, 44), (65, 46), (64, 53), (53, 51)]), ('#4e3018', '#8a5c30', '#c08c54'), radius=2)
    for _ in range(40):
        sp.pixel(sp.r.uniform(11, 50), sp.r.uniform(30, 46), sp.r.choice(('#e8e4d8', '#c0a07c'))) if sp.r.random() < .5 else None
    sp.export(OUT / 'gaemse.png')


def schneehase(leap=False):
    """Fausto Hoppi: a mountain hare halfway into his winter coat, with a racing cap and a pale blue stripe across the chest."""
    sp = Sprite(56, 50, seed=1953)
    white = ('#8e94a0', '#c4cad4', '#eceff4', '#ffffff')
    brown = ('#4e3a28', '#7c6044', '#a88a64')
    if leap:
        for pts in ([(14, 32), (6, 36), (1, 42)], [(40, 30), (47, 34), (53, 33)]):
            sp.shade(sp.mask().taper(pts, 6, 3), ('#767c88', '#a4aab4', '#c8ced6'), radius=2)
        sp.shade(sp.mask().poly([(8, 28), (16, 20), (30, 18), (42, 20), (45, 27), (38, 34), (22, 36), (11, 35)]), white, radius=5)
        for pts in ([(16, 34), (9, 40), (5, 46)], [(38, 32), (45, 38), (52, 40)]):
            sp.shade(sp.mask().taper(pts, 7, 3.4), white, radius=2.4)
        hx, hy, ears = 44, 17, ([(-3, -4), (-14, -9), (-21, -8), (-12, -3)], [(-1, -5), (-11, -13), (-18, -14), (-8, -6)])
        chest = [(36, 19), (41, 20), (42, 31), (37, 33)]
        sp.shade(sp.mask().ellipse(8, 27, 3.4, 3), white, radius=2)
    else:
        sp.shade(sp.mask().ellipse(12, 41, 4, 3.6), white, radius=2)
        sp.shade(sp.mask().poly([(14, 34), (20, 25), (30, 21), (38, 24), (40, 34), (37, 44), (22, 46), (13, 43)]), white, radius=6)
        sp.shade(sp.mask().ellipse(20, 38, 8, 7.4), white, radius=4)
        for pts in ([(16, 45), (24, 46), (30, 46)], [(35, 34), (37, 41), (39, 46)]):
            sp.shade(sp.mask().line(pts, 4), white, radius=2)
        hx, hy, ears = 38, 18, ([(-3, -5), (-6, -14), (-4, -18), (-1, -12), (0, -5)], [(1, -6), (0, -15), (3, -18), (5, -12), (4, -5)])
        chest = [(29, 23), (38, 24), (40, 31), (30, 32)]
    for e in ears:
        sp.shade(sp.mask().poly([(hx + x, hy + y) for x, y in e]), white, radius=2)
        tip = e[2]
        for dx in range(-1, 2):
            for dy in range(3):
                if sp.alpha[min(49, max(0, int(hy + tip[1] + dy))), min(55, max(0, int(hx + tip[0] + dx)))]:
                    sp.pixel(hx + tip[0] + dx, hy + tip[1] + dy, '#1c1a1e')
    sp.shade(sp.mask().poly(chest), ('#3a7a9c', '#6ab4d4', '#a4dcec'), radius=2.4, bias=.05)
    # Patches of summer that have not fallen out yet.
    for x, y, w, h in (((26, 21, 7, 2.6), (17, 24, 4, 2)) if leap else ((21, 29, 5, 3), (17, 36, 3.4, 2.6))):
        sp.shade(sp.mask().ellipse(x, y, w, h), brown, radius=2, ink=False)
    sp.shade(sp.mask().ellipse(hx, hy, 7.6, 6.4), white, radius=3.2)
    sp.shade(sp.mask().ellipse(hx + 5, hy + 2, 4, 3.4), white, radius=2, bias=.06)
    sp.pixel(hx + 9, hy + 1, '#c8747c')
    sp.pixel(hx + 9, hy + 2, '#8e4c54')
    sp.paint(sp.mask().ellipse(hx + 2.4, hy - .6, 1.5, 1.7), '#1c1410')
    sp.pixel(hx + 2, hy - 1.4, '#ffffff')
    for dy in (2, 3.4):
        sp.pixel(hx + 11, hy + dy, '#a8aeb8')
        sp.pixel(hx + 12, hy + dy + .4, '#a8aeb8')
    # Cap with the peak turned up.
    sp.shade(sp.mask().poly([(hx - 6, hy - 3), (hx - 4, hy - 7), (hx + 2, hy - 8), (hx + 6, hy - 4)]), ('#3a7a9c', '#6ab4d4', '#c0eaf4'), radius=2, bias=.05)
    sp.shade(sp.mask().poly([(hx + 4, hy - 5), (hx + 10, hy - 8), (hx + 9, hy - 4), (hx + 5, hy - 3)]), ('#a4a8b0', '#dce0e4', '#ffffff'), radius=1.2)
    sp.paint(sp.mask().line([(hx - 4, hy - 4), (hx + 4, hy - 5)], 1), '#e8dc5a')
    sp.export(OUT / f'schneehase{"-2" if leap else ""}.png')


def grasmuecke(singing=False):
    """Hildegard von Singen: a blackcap, the kind the Germans call monk's warbler. She wears the brown cap of the hens."""
    sp = Sprite(36, 34, seed=1098)
    grey = ('#4a4a4a', '#74746e', '#9c9c90', '#c4c2b2')
    sp.shade(sp.mask().poly([(9, 22), (1, 28), (3, 31), (13, 27)]), grey, radius=2)
    sp.shade(sp.mask().poly([(8, 20), (15, 14), (24, 13), (28, 18), (27, 25), (20, 29), (12, 28)]), ('#7c786c', '#aca898', '#d4d0c0', '#ece8da'), radius=4)
    sp.shade(sp.mask().poly([(7, 21), (13, 15), (20, 17), (18, 24), (9, 27)]), grey, radius=3)
    for y in (22, 24, 26):
        sp.paint(sp.mask().line([(8, y), (16, y - 1)], 1), '#5a5a56')
    for x in (17, 22):
        sp.paint(sp.mask().line([(x, 28), (x + .6, 32), (x + 3, 32.6)], 1.2), '#4a4238')
    hy = 9 if singing else 11
    sp.shade(sp.mask().ellipse(25, hy, 6.4, 6), ('#7c786c', '#aca898', '#d4d0c0'), radius=3)
    # The cap: a veil, if one wants to see it that way.
    sp.shade(sp.mask().poly([(19, hy + 1), (19.4, hy - 4), (24, hy - 6.6), (29, hy - 5), (31, hy - 1.4), (26, hy - 1), (22, hy + 4)]), ('#5a2c18', '#94502c', '#c47a48'), radius=2.4, bias=.05)
    sp.paint(sp.mask().line([(21, hy + 3), (25, hy - .4), (31, hy - .8)], 1), '#f0ece0')
    sp.pixel(28, hy + 1, '#0e0a0a')
    sp.pixel(28, hy, '#ffffff')
    sp.pixel(27, hy + 1, '#0e0a0a')
    if singing:
        sp.shade(sp.mask().poly([(30, hy), (35, hy - 4), (32, hy + 1)]), ('#38383c', '#5e5e64'), radius=1)
        sp.shade(sp.mask().poly([(30, hy + 2), (35, hy + 3), (31, hy + 4)]), ('#38383c', '#5e5e64'), radius=1)
        sp.pixel(31, hy + 1, '#d8604c')
    else:
        sp.shade(sp.mask().poly([(30, hy), (35, hy + 1.6), (30, hy + 3)]), ('#38383c', '#5e5e64', '#88888e'), radius=1)
    sp.pixel(20, 20, '#e8c04a')
    sp.pixel(20, 21, '#e8c04a')
    sp.pixel(20, 22, '#e8c04a')
    sp.pixel(19, 21, '#e8c04a')
    sp.pixel(21, 21, '#e8c04a')
    sp.export(OUT / f'grasmuecke{"-2" if singing else ""}.png')


def siebenschlaefer(awake=False):
    """Schlaf Lauren: an edible dormouse in the greatcoat of 1939. He was told to keep watch, and nobody came to say it was over."""
    sp = Sprite(44, 46, seed=1939)
    fur = ('#3e3e44', '#66666e', '#92929a', '#bcbcc0')
    coat = ('#2e3420', '#4c5632', '#6e7a48', '#949e66')
    pale = ('#a8a498', '#dcd8cc', '#f6f4ec')
    # A tail like a bottle brush.
    sp.shade(sp.mask().taper(curve((14, 40), (2, 38), (6, 22)), 7, 9), fur, radius=4)
    for _ in range(40):
        t = sp.r.random()
        sp.pixel(6 + (1 - t) * 3 + sp.r.uniform(-4, 4), 22 + t * 16, sp.r.choice(('#a8a8b0', '#54545c')))
    sp.shade(sp.mask().poly([(14, 24), (30, 24), (34, 34), (34, 43), (12, 43), (11, 33)]), coat, radius=5)
    sp.paint(sp.mask().line([(22.6, 25), (23, 43)], 1), '#2e3420')
    for y in (29, 34, 39):
        sp.pixel(25, y, '#e8c84a')
        sp.pixel(20, y, '#e8c84a')
    sp.shade(sp.mask().poly([(14, 24), (22, 28), (30, 24), (28, 22), (16, 22)]), coat, radius=1.6, bias=.12)
    sp.paint(sp.mask().line([(12, 36), (34, 36)], 1.6), '#5a3a20')
    sp.pixel(23, 36, '#e8c84a')
    for x in (17, 28):
        sp.shade(sp.mask().ellipse(x, 43.4, 4, 1.9), ('#241a14', '#4a3828', '#6e5640'), radius=1.4)
    hy = 15 if awake else 18
    hx = 22 if awake else 24
    for x in (-7.4, 7.4):
        sp.shade(sp.mask().ellipse(hx + x, hy - 5, 3.4, 3.8), fur, radius=2)
        sp.paint(sp.mask().ellipse(hx + x, hy - 4.6, 1.6, 2), '#c89a98')
    sp.shade(sp.mask().ellipse(hx, hy, 9.4, 7.8), fur, radius=4)
    sp.shade(sp.mask().ellipse(hx + .4, hy + 3.4, 6, 4.2), pale, radius=3)
    sp.paint(sp.mask().ellipse(hx + .4, hy + 1.4, 1.4, 1.1), '#c8747c')
    for x in (-4.4, 4.8):
        if awake:
            sp.paint(sp.mask().ellipse(hx + x, hy - 1, 2.7, 2.9), '#121014')
            sp.pixel(hx + x - 1, hy - 2.4, '#ffffff')
            sp.pixel(hx + x, hy - 2.4, '#ffffff')
        else:
            sp.paint(sp.mask().line([(hx + x - 2.4, hy - .8), (hx + x, hy + .4), (hx + x + 2.4, hy - .8)], 1.2), '#1c181c')
    for s in (-1, 1):
        for dy in (0, 2):
            sp.pixel(hx + s * 9, hy + 3 + dy, '#e4e2dc')
            sp.pixel(hx + s * 10, hy + 2.6 + dy, '#e4e2dc')
    if not awake:
        sp.pixel(hx + 3, hy + 6, '#a8d4e8')
        sp.pixel(hx + 3, hy + 7, '#a8d4e8')
    # The helmet, a size for people.
    tilt = 0 if awake else 2
    sp.shade(sp.mask().poly([(hx - 11, hy - 3 - tilt), (hx - 9, hy - 10), (hx - 2, hy - 13.6), (hx + 6, hy - 12.4), (hx + 11, hy - 7), (hx + 12, hy - 3 + tilt), (hx, hy - 4.4)]), ('#2c3026', '#4a5140', '#6e775c', '#9aa384'), radius=3.4, bias=.05)
    sp.paint(sp.mask().line([(hx - 11, hy - 3 - tilt), (hx, hy - 4.4), (hx + 12, hy - 3 + tilt)], 1.2), '#23261e')
    if awake:
        sp.shade(sp.mask().taper([(31, 28), (38, 24), (33, 12)], 5, 3.4), coat, radius=2)
        sp.shade(sp.mask().ellipse(32.6, 11.4, 2, 1.8), fur, radius=1.4)
    else:
        # The rifle has long been a broom.
        sp.paint(sp.mask().line([(37, 6), (36, 40)], 1.8), '#8a5c30')
        sp.shade(sp.mask().poly([(33, 36), (39, 36), (41, 44), (31, 44)]), ('#6a5020', '#a8843c', '#d8b868'), radius=2)
        sp.shade(sp.mask().ellipse(35.6, 28, 2.2, 2), fur, radius=1.4)
    sp.export(OUT / f'siebenschlaefer{"-2" if awake else ""}.png')


ALL = {
    'marienberg': marienberg, 'stilfserjoch': stilfserjoch, 'wasserfall': wasserfall, 'trauttmansdorff': trauttmansdorff, 'urlaerche': urlaerche,
    'hoecker': hoecker, 'bunker': bunker, 'marmorkran': marmorkran, **{f'marmorblock-{k}': (lambda k=k: marmorblock(k)) for k in range(4)},
    'schreibmaschine': schreibmaschine, 'stempelkasten': stempelkasten, 'kehrstein': kehrstein,
    'kaisermantel': kaisermantel, 'kaisermantel-2': lambda: kaisermantel(False), 'kauz': kauz, 'specht': specht, 'specht-2': lambda: specht(False),
    'gaemse': gaemse, 'schneehase': schneehase, 'schneehase-2': lambda: schneehase(True), 'grasmuecke': grasmuecke, 'grasmuecke-2': lambda: grasmuecke(True),
    'siebenschlaefer': siebenschlaefer, 'siebenschlaefer-2': lambda: siebenschlaefer(True),
}

if __name__ == '__main__':
    for name in sys.argv[1:] or ALL:
        ALL[name]()
        print(name)
