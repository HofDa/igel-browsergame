"""A pale moth for the lamps and the night garden."""
import numpy as np
from PIL import Image, ImageDraw

from birds import FORWARD, empty
from common import VIEWS, edge, opaque, over

W, H, ANCHOR = 48, 40, (24, 22)
ELEVATION = np.radians(48)
INK, BODY, FORE, BAND, HIND = (58, 42, 44), (150, 120, 92), (214, 192, 150), (150, 118, 86), (238, 226, 198)
BEAT = (64, 40, 8, -24, -38, -14, 24, 54)


def draw(view, beat):
    f = np.array(FORWARD[view], float)
    left = np.array((f[1], -f[0]))
    se, ce = np.sin(ELEVATION), np.cos(ELEVATION)

    def project(q):
        X, Y = q[0] * f + q[1] * left
        return X + ANCHOR[0], Y * se - (q[2] - beat * .03) * ce + ANCHOR[1]

    def blade(side, points, angle):
        a = np.radians(angle)
        return [(x, side * (1 + y * np.cos(a)), 1 + y * np.sin(a)) for x, y in points]

    out = np.zeros((H, W, 4), np.uint8)
    for side in sorted((-1, 1), key=lambda s: s * left[1]):
        for points, colour, lag in ((((-1, 0), (-2.5, 8), (-6, 9), (-7.5, 5), (-4, 0)), HIND, .7), (((2.5, 0), (5, 9), (3.5, 13), (-1.5, 11.5), (-2, 0)), FORE, 1)):
            image = Image.new('RGBA', (W, H))
            pen = ImageDraw.Draw(image)
            pen.polygon([project(q) for q in blade(side, points, beat * lag)], fill=(*colour, 255))
            if colour is FORE:
                for y in (4.5, 8.5):
                    a, b = blade(side, ((-1.6, y), (3.8, y)), beat * lag)
                    pen.line((*project(a), *project(b)), fill=(*BAND, 255))
            layer = np.array(image)
            rim = edge(np.pad(opaque(layer), 1))[1:-1, 1:-1]
            layer[rim & ~opaque(out)] = (*INK, 255)
            over(out, layer)
    image = Image.new('RGBA', (W, H))
    pen = ImageDraw.Draw(image)
    for s in (-1, 1):
        pen.line((*project((3, 0, 1.5)), *project((7.5, s * 3.5, 3))), fill=(*INK, 255))
    pen.line((*project((-6, 0, .5)), *project((4, 0, 1))), fill=(*INK, 255), width=4)
    pen.line((*project((-5, 0, .5)), *project((3, 0, 1))), fill=(*BODY, 255), width=2)
    x, y = project((3.5, 0, 1.4))
    pen.rectangle((x - 1, y - 1, x + 1, y + 1), fill=(*HIND, 255))
    return over(out, np.array(image))


def build():
    atlas = empty('moth', 'creatures/moth', W, H, ANCHOR, 2)
    clips = {'fly': {v: [draw(v, b) for b in BEAT] for v in VIEWS}}
    atlas.add_clip('fly', clips['fly'], [34] * 8)
    return atlas, clips
