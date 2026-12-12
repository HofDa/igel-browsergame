"""Owl flight: a foreshortened body, wings built feather by feather, and talons that tuck or strike."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from common import VIEWS, Atlas, drop_specks, edge, opaque, over, warp
from sleep import BREATHS, REST_MS

TAU = 2 * np.pi
OUTLINE = (40, 17, 34)
DARK, BARS, BROWN, TAN, PALE = (86, 57, 42), (93, 43, 49), (152, 112, 70), (200, 144, 98), (226, 184, 132)
# Travel over the ground (screen x, depth towards the viewer).
TRAVEL = {'w': (-1, 0), 'sw': (-.71, .71), 's': (0, 1), 'n': (0, -1), 'nw': (-.71, -.71)}
# (far or screen left, near or screen right) shoulder joints, in flight and while still upright.
SHOULDERS = {'w': ((60, 59), (58, 65)), 'sw': ((54, 61), (79, 63)), 's': ((57, 58), (87, 58)),
             'n': ((56, 56), (88, 56)), 'nw': ((77, 60), (54, 64))}
UPRIGHT = {**SHOULDERS, 's': ((53, 60), (91, 60)), 'n': ((53, 60), (91, 60))}
LEAN = {'w': (32, (54, 54), 54), 'sw': (20, (62, 56), 56), 'nw': (20, (62, 58), 56)}


def unit(v):
    v = np.asarray(v, float)
    return v / max(1e-6, np.hypot(*v))


def scaled(a, box, width, height):
    return np.array(Image.fromarray(a).crop(box).resize((int(round(width)), int(round(height))), Image.NEAREST))


def paste(out, part, x, y):
    x, y = int(round(x)), int(round(y))
    h, w = part.shape[:2]
    H, W = out.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 > x0 and y1 > y0:
        over(out[y0:y1, x0:x1], part[y0 - y:y1 - y, x0 - x:x1 - x])


def rim(a):
    a[edge(opaque(a))] = (*OUTLINE, 255)
    return a


class Owl:
    def __init__(self, atlas):
        self.perch = {v: atlas.frame(f'owl_perch_{v}') for v in VIEWS}

    def claws(self, out, view, strike):
        """strike 0: feet drawn up under the body. strike 1: both legs thrust forward, toes spread."""
        art = self.perch[view]
        if view == 's':
            size = .85 + .25 * strike
            for x0, x1, leg, side in ((50, 70, 63.5, -1), (75, 95, 80.5, 1)):
                # Tucked feet show the toes against the belly; striking legs reach towards the viewer.
                top = 103 - round(8 * strike)
                foot = art[top:116, x0:x1].copy()
                fy, fx = np.mgrid[top:116, x0:x1]
                foot[(fy < 106) & (np.abs(fx - leg) > 4.5 - np.clip(top + 3 - fy, 0, 2))] = 0
                foot = rim(scaled(foot, (0, 0, x1 - x0, 116 - top), (x1 - x0) * size, (116 - top) * size))
                # Splay the legs a little wider as they strike.
                paste(out, foot, 72 + side * (9 + 4 * strike) - foot.shape[1] / 2, 76 - 2 * strike)
            return
        if view == 'n':
            if strike > .3:
                for box, x in (((50, 103, 60, 110), 51), ((85, 103, 95, 110), 84)):
                    paste(out, scaled(art, box, 10, 7), x, 86 + 4 * strike)
            return
        x0, x1, top = {'w': (42, 77, 96), 'sw': (43, 76, 97), 'nw': (45, 70, 100)}[view]
        part = np.zeros_like(art)
        part[top:116, x0:x1] = art[top:116, x0:x1]
        part = drop_specks(part, 8)
        yy, xx = np.mgrid[:art.shape[0], :art.shape[1]].astype(float)
        if strike > 0:
            # Legs swing forward under the chest.
            part = warp(part, -(yy - top) * .55 * strike - 2, np.full(xx.shape, -11 + 2 * strike))
        else:
            # Feet trail, folded flat against the tail.
            part = scaled(part, (x0, top, x1, 116), (x1 - x0) * .75, (116 - top) * .5)
            dx, dy = {'w': (68, 82), 'sw': (61, 89), 'nw': (64, 91)}[view]
            paste(out, part, dx, dy)
            return
        over(out, part)

    def flight_body(self, view, strike):
        art = self.perch[view]
        h, w = art.shape[:2]
        yy, xx = np.mgrid[:h, :w]
        out = np.zeros_like(art)
        if view in ('s', 'n'):
            head_end = 54 if view == 's' else 48
            # Spread tail, then the trunk foreshortened behind the head.
            fan = scaled(self.perch['n'], (59, 99, 86, 116), 34, 16)
            fy, fx = np.mgrid[:16, :34]
            fan[np.abs(fx - 16.5) > 8 + fy * .65] = 0
            paste(out, rim(fan), 55, 74 if view == 's' else 79)
            if view == 's':
                trunk = scaled(art, (53, 50, 92, 98), 36, 34)
                top = 49
            else:
                trunk = scaled(art, (51, 46, 94, 100), 38, 44)
                top = 42
            th, tw = trunk.shape[:2]
            ty, tx = np.mgrid[:th, :tw]
            limit = np.where(ty > th * .35, np.sqrt(np.clip(1 - ((ty - th * .35) / (th * .65)) ** 2, 0, 1)), 1)
            trunk[np.abs(tx - (tw - 1) / 2) > tw / 2 * np.maximum(limit, .12)] = 0
            # Tucked toes lie on the belly; striking legs come out from under it.
            if strike:
                self.claws(out, view, strike)
            paste(out, rim(trunk), 72 - tw / 2, top)
            if not strike:
                self.claws(out, view, 0)
            head = art.copy()
            head[yy > head_end] = 0
            return over(out, head)
        lean, pivot, head_end = LEAN[view]
        trunk = art.copy()
        trunk[yy < head_end - 10] = 0
        feet = {'w': (yy > 97) & (xx < 76), 'sw': (yy > 97) & (xx < 79), 'nw': (yy > 97) & (xx < 70)}[view]
        trunk[feet] = 0
        big = Image.fromarray(trunk).resize((w * 4, h * 4), 0)
        big = big.rotate(lean, Image.NEAREST, center=(pivot[0] * 4, pivot[1] * 4))
        trunk = np.array(big)[2::4, 2::4]
        trunk[edge(opaque(trunk)) & (yy > head_end)] = (*OUTLINE, 255)
        self.claws(out, view, strike)
        over(out, drop_specks(trunk, 30))
        head = art.copy()
        head[yy > head_end] = 0
        return over(out, warp(head, np.full(xx.shape, -2. if view == 'w' else -1.), np.full(xx.shape, 3.)))

    def wing(self, shape, shoulder, view, side, inner, outer, sweep, scale, dark):
        tx, ty = TRAVEL[view]
        lx, ly = -ty, tx
        if ly * side < 0 or (view in ('s', 'n') and lx * side < 0):
            lx, ly = -lx, -ly
        back = np.array((-tx, -ty * .5))

        def direction(elevation, extra):
            return (np.cos(elevation) * np.array((lx, ly * .55)) + np.sin(elevation) * np.array((0, -1.)) +
                    (sweep + extra) * back * (0 if view == 's' else 1))

        arm, hand = direction(inner, -.1), direction(outer, .3)
        reach = np.clip(np.hypot(*hand), .5, 1.1)
        wrist = shoulder + arm * 22 * scale
        tip = wrist + hand * 6 * scale
        if view == 'w':
            trail = unit((.94, .4))
        else:
            sx, sy = unit(arm)
            left = side < 0 if view != 'nw' else side > 0
            trail = unit(np.array((sy, -sx) if left else (-sy, sx)) + np.array((0, .55)))
        lead = unit(hand)

        def along(u):
            return shoulder + (wrist - shoulder) * (u / .7) if u < .7 else wrist + (tip - wrist) * ((u - .7) / .3)

        # The fan turns from the trailing edge at the body to the hand at the wing tip, the short way round.
        a0, a1 = np.arctan2(trail[1], trail[0]), np.arctan2(lead[1], lead[0])
        turn = np.arctan2(np.sin(a1 - a0), np.cos(a1 - a0))

        def fan(u):
            a = a0 + turn * .93 * u ** 1.9
            return np.array((np.cos(a), np.sin(a)))

        image = Image.new('RGBA', (shape[1], shape[0]))
        draw = ImageDraw.Draw(image)

        def feather(root, d, length, half, fill, line, bars, tipped):
            n = np.array((-d[1], d[0]))
            at = lambda t, s: tuple((root + d * length * t + n * half * s).tolist())
            draw.polygon([at(0, -.7), at(.75, -1), at(.93, -.6), at(1, 0), at(.93, .6), at(.75, 1), at(0, .7)],
                         fill=(*fill, 255), outline=(*line, 255))
            if bars:
                for k in np.arange(6, length - 3, 5):
                    draw.line([at(k / length, -.55), at(k / length, .55)], fill=(*bars, 255), width=1)
            if tipped:
                draw.line([at(.9, -.4), at(.9, .4)], fill=(*tipped, 255), width=1)

        underside = view == 's'
        flight, cover = (TAN, BROWN) if underside else (BROWN, (117, 82, 53))
        for u in np.linspace(1, .04, 11):
            length = (19 + 8 * u) * (reach if u > .6 else 1) * scale
            feather(along(u), fan(u), max(5, length), 3.1, flight, DARK, BARS, DARK if u > .55 else None)
        for u in np.linspace(.95, .02, 8):
            feather(along(u), fan(u), max(4, 11 * scale), 2.8, cover, DARK, None, PALE if not underside else TAN)
        points = [tuple(along(u).tolist()) for u in (0, .7, 1)]
        draw.line(points, fill=(*DARK, 255), width=6, joint='curve')
        draw.line(points, fill=(165, 110, 81, 255), width=4, joint='curve')
        out = np.array(image)
        out[[0, -1]] = 0
        out[:, [0, -1]] = 0
        out = drop_specks(out, 12)
        if dark:
            out[..., :3] = (out[..., :3] * .78).astype(np.uint8)
        return rim(out)

    def frame(self, view, inner, outer, sweep=.2, scale=1., lift=0., strike=0., flying=True):
        shape = self.perch[view].shape[:2]
        far, near = (np.array(s, float) + (0, lift) for s in (SHOULDERS if flying else UPRIGHT)[view])
        trunk = self.flight_body(view, strike) if flying else self.perch[view]
        trunk = warp(trunk, np.zeros(shape), np.full(shape, float(lift)))
        a = self.wing(shape, far, view, -1, inner, outer, sweep, scale, view not in ('s', 'n'))
        b = self.wing(shape, near, view, 1, inner, outer, sweep, scale, False)
        layers = {'s': (a, b, trunk), 'n': (a, b, trunk)}.get(view, (a, trunk, b))
        out = np.zeros((*shape, 4), np.uint8)
        for layer in layers:
            over(out, layer)
        return out


def beat(f, high=52, low=-32):
    """Wing elevation at cycle position f: a quick downstroke, then a slower recovery."""
    f %= 1
    down = .42
    angle = np.pi * f / down if f < down else np.pi + np.pi * (f - down) / (1 - down)
    return np.radians((high + low) / 2 + (high - low) / 2 * np.cos(angle))


# Lid outlines: (x0, y0, x1, y1) of each eye.
EYES = {'w': [(40, 36, 47, 44)], 'sw': [(44, 36, 49, 43), (58, 36, 67, 43)], 's': [(59, 36, 68, 44), (76, 36, 85, 44)]}


def doze(art, view, breath):
    """Asleep on the perch: lids down, head sunk into fluffed-up feathers, breathing slowly."""
    a = art.copy()
    for x0, y0, x1, y1 in EYES.get(view, []):
        cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + .6, (y1 - y0) / 2 + .6
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                u, v = (x - cx) / rx, (y - cy) / ry
                if u * u + v * v <= 1.1:
                    a[y, x] = (*(TAN if v < -.45 else PALE), 255)
        for x in range(x0, x1 + 1):
            y = int(round(cy + 1.2 + 1.8 * (1 - ((x - cx) / rx) ** 2)))
            a[y, x] = (*OUTLINE, 255)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[:h, :w].astype(float)
    head = np.clip((78 - yy) / 24, 0, 1)
    body = np.clip(1 - np.abs(yy - 76) / 30, 0, 1)
    return warp(a, np.clip((xx - 72) / 20, -1, 1) * body * (1.5 + 1.3 * breath), head * (4 - 1.7 * breath))


def build():
    atlas = Atlas('characters/owl_v9')
    owl = Owl(atlas)
    sheets = {'owl_return': {}, 'owl_dive': {}, 'owl_takeoff': {}, 'owl_land': {}}
    # inner and outer wing elevation, sweep, wing size, body lift, talon strike, flying
    dive = [(44, 30, .5, 1, 0, 0), (36, 18, .7, .95, 0, 0), (28, 8, .9, .9, 0, 0), (28, 8, .9, .9, 0, 0),
            (36, 22, .5, .95, 0, .35), (46, 38, .2, 1, 0, .7), (54, 48, .1, 1, -1, 1), (52, 44, .1, 1, -1, 1)]
    takeoff = [(52, 40, .2, .45, 2, 0, False), (62, 54, .2, .75, 0, 0, False), (56, 62, .2, 1, -1, 0, False),
               (14, 34, .2, 1, -2, .3, True), (-24, -6, .2, 1, -3, 0, True), (-28, -32, .2, 1, -2, 0, True),
               (8, -20, .2, 1, 0, 0, True)]
    land = [(50, 40, .1, 1, 0, .6, True), (56, 56, .1, 1, -1, 1, True), (20, 44, .1, 1, -2, 0, False),
            (-8, 10, .1, 1, -1, 0, False), (36, 14, .2, .8, 0, 0, False), (52, 40, .2, .5, 1, 0, False)]
    rad = np.radians
    for v in VIEWS:
        perch = owl.perch[v]
        pose = lambda a, b, s, k, l, t, fly=True: owl.frame(v, rad(a), rad(b), s, k, l, t, fly)
        # The outer wing lags behind the arm, and the body rises on each downstroke.
        sheets['owl_return'][v] = [owl.frame(v, beat(i / 12), beat(i / 12 - .12), lift=1.8 * np.cos(TAU * (i / 12 - .05)))
                                   for i in range(12)]
        crouch = warp(perch, np.zeros(perch.shape[:2]), 4 * np.clip((105 - np.mgrid[:128, :144][0]) / 70, 0, 1))
        sheets['owl_dive'][v] = [pose(*p) for p in dive]
        sheets['owl_takeoff'][v] = [crouch] + [pose(*p) for p in takeoff]
        sheets['owl_land'][v] = [pose(*p) for p in land] + [crouch, perch.copy()]
    for name, ms in (('owl_return', 62), ('owl_dive', 70), ('owl_takeoff', [90, 60, 55, 50, 50, 50, 55, 60]),
                     ('owl_land', [60, 60, 60, 65, 70, 75, 90, 120])):
        atlas.set_clip(name, sheets[name], ms)
    sheets['owl_sleep'] = {v: [doze(owl.perch[v], v, b) for b in BREATHS] for v in VIEWS}
    atlas.add_clip('owl_sleep', sheets['owl_sleep'], REST_MS)
    return atlas, sheets
