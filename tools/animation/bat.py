"""A small pipistrelle fluttering through the garden."""
import numpy as np
from PIL import Image, ImageDraw

from birds import FORWARD, empty
from common import VIEWS, edge, opaque, over

W, H, ANCHOR = 72, 64, (36, 36)
FUR, LIGHT, DARK, SKIN, BONE, INK = (104, 74, 58), (142, 104, 78), (72, 50, 44), (66, 50, 58), (98, 72, 72), (30, 20, 28)
ELEVATION = np.radians(38)  # seen well from above, so that the wings show
# Elevation of arm and hand in degrees: the hand whips after the arm.
BEAT = [(48, 62), (30, 58), (2, 34), (-26, -8), (-42, -46), (-22, -66), (12, -22), (38, 30)]


def draw(view, arm, hand):
    f = np.array(FORWARD[view], float)
    left = np.array((f[1], -f[0]))
    se, ce = np.sin(ELEVATION), np.cos(ELEVATION)
    bounce = -arm * .05

    def project(q):
        X, Y, Z = q[0] * f[0] + q[1] * left[0], q[0] * f[1] + q[1] * left[1], q[2] + bounce
        return (X + ANCHOR[0], Y * se - Z * ce + ANCHOR[1])

    out = np.zeros((H, W, 4), np.uint8)
    a, b = np.radians(arm), np.radians(hand)
    wings = []
    for side in (-1, 1):
        shoulder = np.array((2.5, side * 2.6, 1.5))
        wrist = shoulder + (4, side * 11 * np.cos(a), 11 * np.sin(a))
        tip = wrist + (-3.5, side * 14 * np.cos(b), 14 * np.sin(b))
        fold = (np.array(wrist) + tip) / 2
        finger = wrist + (-13, side * 6.5 * np.cos(b), 6.5 * np.sin(b) - 1)
        inner = shoulder + (-12.5, side * 5.5 * np.cos(a), 5 * np.sin(a) - 1)
        ankle = np.array((-7.5, side * 1.2, 0))
        # The trailing edge is scalloped between the fingers.
        dip = lambda p, q, w: (p + q) / 2 + (np.array(w) - (p + q) / 2) * .3
        shape = [shoulder, wrist, fold + (1.2, 0, 0), tip, dip(tip, finger, wrist), finger, dip(finger, inner, wrist), inner, dip(inner, ankle, shoulder), ankle]
        wings.append(((shoulder + wrist)[:2] @ np.array((f[1], left[1])), shape, (wrist, tip, finger, inner, shoulder)))
    for _, shape, (wrist, tip, finger, inner, shoulder) in sorted(wings, key=lambda w: w[0]):
        image = Image.new('RGBA', (W, H))
        pen = ImageDraw.Draw(image)
        pen.polygon([project(q) for q in shape], fill=(*SKIN, 255))
        layer = np.array(image)
        layer[edge(opaque(layer))] = (*INK, 255)
        image = Image.fromarray(layer)
        pen = ImageDraw.Draw(image)
        for p, q in ((wrist, finger), (wrist, inner), (wrist, tip), (shoulder, wrist)):
            pen.line((*project(p), *project(q)), fill=(*BONE, 255))
        over(out, np.array(image))
    image = Image.new('RGBA', (W, H))
    pen = ImageDraw.Draw(image)

    def ball(q, r, colour):
        x, y = project(q)
        pen.ellipse((x - r, y - r, x + r, y + r), fill=(*colour, 255))

    solids = [((x, 0, 0), r, FUR) for x, r in ((-6, 2.3), (-4, 3.2), (-1.5, 3.8), (1, 3.9), (3, 3.5))] + [((6.2, 0, 1.6), 3.5, FUR)]
    head = [((6.2, s * 2.6, 5.8), 1.8, DARK) for s in (-1, 1)]
    for q, r, colour in [*head, *sorted(solids, key=lambda s: s[0][0] * f[1])]:
        ball(q, r, colour)
    for q, r, colour in (((1, 0, 2.2), 1.8, LIGHT), ((6, 0, 3.6), 1.4, LIGHT)):
        ball(q, r, colour)
    if view != 'n' and view != 'nw':
        ball((9, 0, .8), 1.2, DARK)
    layer = np.array(image)
    layer[edge(np.pad(opaque(layer), 1))[1:-1, 1:-1]] = (*INK, 255)
    for s in (-1, 1):
        q = np.array((8.4, s * 2, 2.6))
        if view in ('s', 'sw') or (view == 'w' and s * left[1] > 0):
            x, y = (int(round(v)) for v in project(q))
            layer[y, x] = (250, 244, 220, 255)
    return over(out, layer)


def build():
    atlas = empty('bat', 'creatures/bat', W, H, ANCHOR, 2)
    clips = {'fly': {v: [draw(v, *pose) for pose in BEAT] for v in VIEWS}}
    atlas.add_clip('fly', clips['fly'], [46, 40, 36, 36, 40, 46, 48, 48])
    return atlas, clips
