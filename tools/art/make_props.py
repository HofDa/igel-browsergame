"""Garden props for the micro events, drawn like the flower sprites (supersampled, reduced to pixel art).

Run: uv run --with pillow --with numpy python tools/art/make_props.py

- flower-pot: terracotta pot with a geranium (ME-062)
- balsam, balsam-burst: Himalayan balsam (Impatiens glandulifera) with ripe and burst seed pods (ME-055)
- compost-heap: slatted wooden bin with fresh kitchen scraps on top (ME-061)
- dung: a small dropping as found on lawns (ME-023 dung beetle)
- mouse-carcass: a dead wood mouse lying on its side, eyes shut (ME-026 burying beetle)
- fallen-branch: a dead oak twig with a few dry leaves (ME-049)
- cyclist-a, cyclist-b: a cyclist seen from above, riding north, the two pedal strokes (ME-064)
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_flowers import Canvas, finish, hexc, leaf, petals  # noqa: E402


def flower_pot():
    c = Canvas(28, 38)
    cx = 14
    # Geranium first, the pot rim overlaps the stems
    for ang, ln in ((200, 9), (235, 8), (-20, 9), (-55, 8), (270, 7)):
        leaf(c, cx, 20, ln, 6.5, math.radians(ang), ('#2d4d1d', '#4b7a2a', '#76a548'))
    for x, y in ((cx - 5, 9), (cx + 4, 8), (cx, 4), (cx - 1, 12), (cx + 6, 13)):
        petals(c, x, y, 5, 1, 3.2, 3, ('#8e1b1f', '#d8343a', '#f2686a'), rot=x * .3)
        c.disc(x, y, .9, '#ffd2a0')
    # Pot: rim, tapering body, shade on the right
    c.poly([(cx - 10, 21), (cx + 10, 21), (cx + 10, 25), (cx - 10, 25)], hexc('#b8592c'))
    c.poly([(cx - 10, 21), (cx + 10, 21), (cx + 10, 22), (cx - 10, 22)], hexc('#d9844f'))
    c.poly([(cx - 8.5, 25), (cx + 8.5, 25), (cx + 6.5, 37), (cx - 6.5, 37)], hexc('#a64d26'))
    c.poly([(cx + 3, 25), (cx + 8.5, 25), (cx + 6.5, 37), (cx + 2.5, 37)], hexc('#7f3a1d'))
    c.poly([(cx - 7.5, 25), (cx - 5, 25), (cx - 4, 37), (cx - 5.6, 37)], hexc('#c9703f'))
    finish(c, 'flower-pot')


def balsam(burst=False):
    c = Canvas(40, 64)
    r = random.Random(7)
    stems = ((20, 62, 19, 8), (14, 62, 9, 16), (26, 62, 31, 14))
    for x0, y0, x1, y1 in stems:
        c.line([(x0, y0), ((x0 + x1) / 2 + 1, (y0 + y1) / 2), (x1, y1)], 2.2, '#8a3b3f')
        c.line([(x0 - .5, y0 - 2), (x1 - .5, y1 + 4)], .7, '#b4585a')
    # Whorls of long serrated leaves along the reddish stems
    for x0, y0, x1, y1 in stems:
        for k in (.35, .6, .82):
            x, y = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
            for side in (-1, 1):
                leaf(c, x, y, 11 + r.random() * 3, 4, math.radians(180 + side * 150 - 90 + side * r.random() * 20), ('#2c4a1c', '#4a7630', '#79a24c'))
    # Pink hooded flowers in loose clusters
    for x0, y0, x1, y1 in stems:
        for dx, dy in ((-3, 2), (2, 0), (0, -3), (4, 4)):
            x, y = x1 + dx, y1 + dy
            c.blob(x, y, 2.6, 3.2, 0.3, ('#8c2c63', '#d45b9c', '#f2a3cf'))
            c.disc(x - .4, y + 1.2, .8, '#fbe0ee')
    # Seed pods: green clubs; burst ones curl back into coils
    for x0, y0, x1, y1 in stems:
        for dx, dy in ((-5, 7), (5, 8)):
            x, y = x1 + dx, y1 + dy
            if burst:
                for side in (-1, 1):
                    c.line([(x, y), (x + side * 2, y - 1.5), (x + side * 2.6, y + .5), (x + side * 1.4, y + 1.4)], .9, '#7fae4a')
            else:
                c.blob(x, y + 2, 1.5, 3.6, 0.1, ('#3c6a26', '#6aa040', '#9ccc6a'))
    finish(c, 'balsam-burst' if burst else 'balsam')


def compost_heap():
    c = Canvas(64, 46)
    r = random.Random(11)
    # Heap above the slats: dark crumbly mass, then fresh scraps
    c.blob(32, 18, 26, 13, 0, ('#2b1c10', '#4a3220', '#6a4a2e'), shift=.12)
    for _ in range(26):
        x, y = 12 + r.random() * 40, 9 + r.random() * 14
        col = r.choice((('#a3471b', '#d4702a', '#f0a04a'), ('#3d6a22', '#5f9a32', '#8fc456'), ('#8a7a3a', '#bba85a', '#e2d28a'), ('#5a3a24', '#7d5432', '#a3784a')))
        c.blob(x, y, 1.6 + r.random() * 2, 1.2 + r.random() * 1.4, r.random() * 3, col)
    # Slatted wooden front, gaps showing the dark compost
    c.poly([(5, 22), (59, 22), (59, 44), (5, 44)], hexc('#2a1a0e'))
    for i in range(4):
        y = 23 + i * 5.4
        c.poly([(4, y), (60, y), (60, y + 4), (4, y + 4)], hexc('#8a6236' if i % 2 else '#7a5630'))
        c.poly([(4, y), (60, y), (60, y + 1), (4, y + 1)], hexc('#b08452'))
    for x in (4, 31, 58):
        c.poly([(x, 20), (x + 3, 20), (x + 3, 45), (x, 45)], hexc('#5c3f22'))
        c.poly([(x, 20), (x + 1, 20), (x + 1, 45), (x, 45)], hexc('#8a6438'))
    finish(c, 'compost-heap')


def dung():
    c = Canvas(14, 9)
    c.blob(6, 6, 5, 2.6, .1, ('#1f140c', '#3e2a18', '#5e432a'))
    c.blob(8.5, 4, 3, 2, .3, ('#24170e', '#47301c', '#6a4c30'))
    c.disc(5, 5, .5, '#7e6040')
    finish(c, 'dung')


def mouse_carcass():
    c = Canvas(22, 12)
    c.line([(3, 8), (1, 6), (2, 4)], .8, '#b88a7a')  # tail
    c.blob(10, 7, 6.5, 3.6, .05, ('#4e3a2a', '#8a6a4e', '#b8966e'))
    c.blob(10, 8.6, 4.5, 1.6, .05, ('#a89a86', '#d8cbb4', '#f0e6d4'))
    c.blob(16.5, 6.8, 3.2, 2.6, -.2, ('#4e3a2a', '#8a6a4e', '#b8966e'))
    c.blob(15, 4.4, 1.4, 1.2, 0, ('#7a5a48', '#c89a88', '#e8bcae'))  # ear
    c.line([(17, 6.2), (18.2, 6.4)], .6, '#2a1c14')  # shut eye
    c.disc(19.6, 7.4, .6, '#d89a90')
    finish(c, 'mouse-carcass')


def fallen_branch():
    c = Canvas(48, 18)
    c.line([(2, 13), (14, 11), (28, 12), (44, 7)], 2.6, '#4a3424')
    c.line([(2, 12.3), (14, 10.3), (28, 11.3), (44, 6.3)], .8, '#7a5a3e')
    c.line([(14, 11), (19, 5), (22, 3)], 1.4, '#4a3424')
    c.line([(28, 12), (33, 15), (38, 16)], 1.2, '#4a3424')
    for x, y, a in ((22, 3, -.6), (19, 6, 2.2), (38, 16, .3), (44, 7, -.2), (33, 14.5, 2.6)):
        c.blob(x + math.cos(a) * 3, y + math.sin(a) * 3, 3.6, 1.9, a, ('#6a3a18', '#a5622c', '#cf8f4a'))
    finish(c, 'fallen-branch')


def cyclist(stroke):
    """Top-down like the cars on the village road: wheels in line, rider's back, helmet, lamp ahead."""
    c = Canvas(18, 42)
    cx = 9
    # Wheels seen from above: thin dark tyres in line, the front one turned a touch
    c.line([(cx, 1.5), (cx + .3, 11.5)], 2.2, '#1b1a1e')
    c.line([(cx, 30), (cx, 40.5)], 2.4, '#1b1a1e')
    c.line([(cx - .3, 2.5), (cx, 10.5)], .7, '#55535c')
    c.line([(cx - .3, 31), (cx - .3, 39.5)], .7, '#55535c')
    # Frame, rear rack and mudguard
    c.line([(cx, 10), (cx, 32)], 1.4, '#2f5f74')
    c.line([(cx - 2.5, 31), (cx + 2.5, 31), (cx + 2.5, 37), (cx - 2.5, 37)], .8, '#3a3a40')
    # Back and shoulders (a green jacket), arms reaching to the handlebar
    c.blob(cx, 21, 4.6, 6.2, 0, ('#24402e', '#3c6a48', '#5f9466'))
    # Legs beside the jacket: one knee up, the other pushed down, swapping with the stroke
    up, down = (-1, 1) if stroke == 0 else (1, -1)
    for side, raised in ((up, True), (down, False)):
        knee = (cx + side * 6.6, 16.5 if raised else 23)
        foot = (cx + side * 3.2, 20 if raised else 29)
        c.line([(cx + side * 3.4, 26), knee, foot], 2.4, '#3a4660')
        c.disc(foot[0], foot[1], 1.3, '#141418')
    c.line([(cx - 6, 10.5), (cx + 6, 10.5)], 1.2, '#2c2c30')
    for side in (-1, 1):
        c.line([(cx + side * 4.6, 17), (cx + side * 5.4, 12), (cx + side * 5.6, 10.8)], 1.8, '#3c6a48')
        c.disc(cx + side * 5.6, 10.6, .9, '#d8a184')
    # Helmet with a vent stripe
    c.blob(cx, 15.2, 3.4, 3.8, 0, ('#7d1f23', '#c4363a', '#ec6a5e'))
    c.line([(cx, 12.2), (cx, 18)], .6, '#5e1418')
    # Lamp ahead, red reflector behind
    c.disc(cx, 1.2, 1.1, '#fff3b0')
    c.disc(cx, 38, .9, '#e8392f')
    finish(c, f'cyclist-{"ab"[stroke]}')


PROPS = {
    'flower-pot': flower_pot,
    'balsam': balsam,
    'balsam-burst': lambda: balsam(burst=True),
    'compost-heap': compost_heap,
    'dung': dung,
    'mouse-carcass': mouse_carcass,
    'fallen-branch': fallen_branch,
    'cyclist-a': lambda: cyclist(0),
    'cyclist-b': lambda: cyclist(1),
}


if __name__ == '__main__':
    # Names on the command line redraw only those props; none redraws all.
    for name in sys.argv[1:] or PROPS:
        PROPS[name]()
