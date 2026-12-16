"""The birds of South Tyrol whose songs play in the game, modelled once and drawn as pixel art from every side.

Each bird is a handful of rounded solids (body, head, wings, tail, beak). A frame looks at them from
one of the five drawn directions, colours every pixel from the plumage and shades it in four tones.
"""
import json

import numpy as np
from PIL import Image, ImageDraw

from common import ART, DIRECTIONS, VIEWS, Atlas, drop_specks, edge, opaque
from plumage import BEAK, BLACK, BODY, HEAD, TAIL, VALLEY_BIRDS, WHITE, WING, mix

# Frame (width, height, ground anchor): small birds keep the size of the first five sheets, large ones get room to fly.
FRAMES = {'small': (96, 88, (48, 68)), 'large': (176, 136, (88, 108))}
W, H, ANCHOR = FRAMES['small']
ELEVATION = np.radians(22)
FORWARD = {'w': (-1, 0), 'sw': (-.71, .71), 's': (0, 1), 'n': (0, -1), 'nw': (-.71, -.71)}
LIGHT = np.array((-.45, .4, .8)) / np.linalg.norm((-.45, .4, .8))
INK = (30, 18, 30)
EYE = (20, 14, 22)


# Plumage: base colour per point. b = point in the body frame and h = in the head frame (both -1..1: forward,
# sideways, up), w = point on the wing (0 shoulder .. 1 tip, -1 lower .. 1 upper edge), t = on the tail (0..1, |side|).
def blackbird(part, b, h, w, t):
    c = np.full((len(part), 3), (50, 47, 60), float)
    c = mix((part == WING) & (np.sin(w[:, 1] * 9 + w[:, 0] * 3) > .75), (34, 31, 42), c)
    return mix(part == BEAK, (240, 160, 44), c)


def great_tit(part, b, h, w, t):
    side = np.abs(b[:, 1])
    c = mix(b[:, 2] > .38, (122, 142, 74), (236, 204, 76))
    c = mix((part == BODY) & (side < .24) & (b[:, 2] < .1) & (b[:, 0] > -.5), BLACK, c)
    c = mix((part == BODY) & (b[:, 0] < -.72) & (b[:, 2] < .2), WHITE, c)
    head = mix((np.abs(h[:, 1]) > .42) & (h[:, 2] < .3) & (h[:, 2] > -.6) & (h[:, 0] > -.5) & (h[:, 0] < .72), WHITE, BLACK)
    c = mix(part == HEAD, head, c)
    c = mix((part == BODY) & (b[:, 0] > .62) & (b[:, 2] > -.4) & (side < .55), BLACK, c)
    wing = mix(w[:, 0] < .26, (116, 138, 88), mix((w[:, 0] < .36), WHITE, mix(np.sin(w[:, 1] * 8 + w[:, 0] * 4) > .5, (66, 84, 110), (110, 136, 160))))
    c = mix(part == WING, wing, c)
    c = mix(part == TAIL, mix(t[:, 1] > .7, WHITE, (78, 98, 126)), c)
    return mix(part == BEAK, (104, 102, 116), c)


def robin(part, b, h, w, t):
    back, red = (134, 108, 74), (226, 104, 44)
    c = mix(b[:, 2] > .1, back, (236, 222, 196))
    c = mix((part == BODY) & (np.abs(b[:, 1]) > .62) & (b[:, 2] <= .25), (206, 178, 138), c)
    c = mix((part == BODY) & (b[:, 0] > .05) & (b[:, 2] < .5) & (b[:, 2] - b[:, 0] * .75 < .12) & (b[:, 2] > -.55 - b[:, 0] * .3), red, c)
    grey = (150, 146, 138)
    head = mix((h[:, 0] > .02) & (h[:, 2] < .42), red, mix((h[:, 0] > -.22) & (h[:, 2] < .6), grey, back))
    c = mix(part == HEAD, head, c)
    c = mix(part == WING, mix(np.sin(w[:, 1] * 8 + w[:, 0] * 4) > .5, (92, 74, 54), (124, 98, 68)), c)
    c = mix(part == TAIL, (112, 86, 58), c)
    return mix(part == BEAK, (92, 74, 68), c)


def chaffinch(part, b, h, w, t):
    c = mix(b[:, 2] > .3, mix(b[:, 0] < -.35, (134, 148, 92), (142, 88, 62)), (222, 142, 112))
    c = mix((part == BODY) & (b[:, 0] < -.55) & (b[:, 2] < .1), (240, 224, 208), c)
    head = mix((h[:, 2] > .3) | (h[:, 0] < -.3), (116, 138, 162), (216, 132, 100))
    head = mix((h[:, 0] > .72) & (h[:, 2] > .2) & (h[:, 2] < .6), (48, 46, 56), head)
    c = mix(part == HEAD, head, c)
    wing = mix(w[:, 0] < .16, (116, 120, 130), mix(w[:, 0] < .32, WHITE, mix(w[:, 0] < .42, (48, 44, 52), mix(w[:, 0] < .51, (244, 228, 176), mix(np.sin(w[:, 1] * 8 + w[:, 0] * 4) > .6, (146, 126, 92), (66, 58, 62))))))
    c = mix(part == WING, wing, c)
    c = mix(part == TAIL, mix(t[:, 1] > .68, WHITE, (62, 58, 68)), c)
    return mix(part == BEAK, (128, 138, 156), c)


def sparrow(part, b, h, w, t):
    streak = np.sin(b[:, 1] * 11) > .45
    c = mix(b[:, 2] > .3, mix(streak, (84, 56, 44), (168, 120, 78)), (218, 206, 186))
    side = np.abs(h[:, 1])
    head = mix(h[:, 2] > .18, (152, 74, 42), WHITE)
    head = mix((h[:, 0] < -.45), (152, 74, 42), head)
    head = mix((side < .42) & (h[:, 2] < -.05) & (h[:, 0] > 0), BLACK, head)
    head = mix((h[:, 2] > .02) & (h[:, 2] < .3) & (h[:, 0] > .35), BLACK, head)
    c = mix(part == HEAD, head, c)
    c = mix((part == BODY) & (b[:, 0] > .5) & (np.abs(b[:, 1]) < .62) & (b[:, 2] < .45), BLACK, c)
    wing = mix(w[:, 0] < .2, (156, 82, 46), mix(w[:, 0] < .3, WHITE, mix(np.sin(w[:, 1] * 8 + w[:, 0] * 4) > .35, (78, 56, 46), (172, 122, 78))))
    c = mix(part == WING, wing, c)
    c = mix(part == TAIL, (106, 82, 64), c)
    return mix(part == BEAK, (98, 90, 92), c)


# size: scale; body, head, beak (length, thickness), tail (length, half width), upright: how steeply it stands.
BIRDS = {
    'blackbird': dict(size=1.16, plumage=blackbird, body=(13.5, 8.8, 9), head=6.9, beak=(8, 1.9), tail=(19, 4), upright=24, leg=(92, 62, 48), ring=(240, 170, 50)),
    'great_tit': dict(size=.92, plumage=great_tit, body=(12, 9, 9.2), head=7.4, beak=(4.6, 1.7), tail=(15, 3.2), upright=22, leg=(84, 88, 104)),
    'robin': dict(size=.92, plumage=robin, body=(12, 10, 10), head=7.6, beak=(5, 1.4), tail=(13, 3.2), upright=32, leg=(112, 72, 56), eye=2.1),
    'chaffinch': dict(size=.95, plumage=chaffinch, body=(13, 8.8, 9), head=7, beak=(5.4, 2.4), tail=(17, 3.6), upright=22, leg=(128, 92, 80)),
    'sparrow': dict(size=.94, plumage=sparrow, body=(12.5, 9.4, 9.4), head=7.5, beak=(5.4, 2.6), tail=(14, 3.4), upright=20, leg=(158, 112, 92)),
    **VALLEY_BIRDS,
}
HEAD_SHAPE = (1.06, .96, 1)


def ellipsoid(p, r):
    r = np.array(r, float)
    k0 = np.linalg.norm(p / r, axis=-1)
    return k0 * (k0 - 1) / np.maximum(np.linalg.norm(p / r ** 2, axis=-1), 1e-6)


def cone(p, a, b, ra, rb):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)


def blend(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def turn(p, degrees, axis):
    """Turns points: axis 'pitch' lifts the front, 'yaw' turns to the left, 'roll' lifts the left side."""
    a = np.radians(degrees)
    c, s = np.cos(a), np.sin(a)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    if axis == 'pitch':
        return np.stack((x * c - z * s, y, x * s + z * c), -1)
    if axis == 'yaw':
        return np.stack((x * c - y * s, x * s + y * c, z), -1)
    return np.stack((x, y * c - z * s, y * s + z * c), -1)


class Bird:
    def __init__(self, name):
        self.__dict__.update(ring=None, eye=1.7, frame='small', crest=None, head_shape=HEAD_SHAPE, eye_dir=(.66, .66, .26),
                             stance=6.5, wing_len=1., cock=0., flat=1., gloss=False, stoop=1.)
        self.__dict__.update(BIRDS[name])

    def pose(self, lift=0., pitch=0., crouch=0., yaw=0., nod=0., reach=(0., 0.), gape=0., flap=None, fan=0., tail=0., breath=0., spread=1., tilt=0.):
        """flap: None = wings folded, else the wing's elevation in degrees. reach: shifts the head (forward, up)."""
        bx, by, bz = self.body
        up = (0 if flap is not None else self.upright) + pitch
        self.p = dict(lift=lift, up=up, yaw=yaw, nod=nod, gape=gape, flap=flap, spread=spread, tilt=tilt, fan=fan, tail=tail,
                      centre=np.array((0, 0, self.stance + bz - crouch)), r=(bx, by * (1 + .03 * breath), bz * (1 + .04 * breath)))
        head = np.array((bx * .84 + (2 if flap is not None else 0), 0, bz * (.45 if flap is not None else .82)))
        self.p['head'] = turn(head, up, 'pitch') + self.p['centre'] + np.array((reach[0], 0, reach[1]))
        return self

    # --- solids; p is in the bird's own frame (forward, left, up) ---
    def in_body(self, p):
        return turn(p - self.p['centre'], -self.p['up'], 'pitch')

    def in_head(self, p):
        return turn(turn(p - self.p['head'], -self.p['yaw'], 'yaw'), -self.p['nod'], 'pitch')

    def in_wing(self, b, side):
        bx, by, bz = self.body
        if self.p['flap'] is None:
            # Longer wings reach farther back over the tail; the shoulder stays where it is.
            q = b - np.array((-bx * (.3 + (self.wing_len - 1)), side * by * .86, bz * .1))
            return turn(turn(q, side * -7, 'yaw'), 10, 'pitch') * (1, side, 1), (bx * 1.02 * self.wing_len, 2.4, bz * .62)
        q = (b - np.array((bx * .15, side * by * .55, bz * .4))) * (1, side, 1)
        q = turn(q, -self.p['flap'] - side * self.p['tilt'], 'roll')
        # A bathing bird opens the elbow without extending the primaries as in flight.
        q[:, 1] /= self.p['spread']
        # The wing sweeps back towards its tip.
        sweep = np.array((q[:, 0] + .016 * np.maximum(q[:, 1], 0) ** 2, q[:, 1] - bx * 1.1, q[:, 2])).T
        return sweep, (bx * .6, bx * 1.3, 1.5)

    def parts(self, p):
        b, h = self.in_body(p), self.in_head(p)
        bx, by, bz = self.body
        d = np.full((5, len(p)), 99.)
        d[BODY] = ellipsoid(b, self.p['r'])
        d[HEAD] = ellipsoid(h, np.array(self.head_shape) * self.head)
        n = self.head
        if self.crest == 'ears':
            for sign in (-1, 1):
                d[HEAD] = np.minimum(d[HEAD], cone(h, np.array((.15, sign * .48, .7)) * n, np.array((.02, sign * .64, 1.4)) * n, 1.7, .4))
        elif self.crest == 'crest':
            d[HEAD] = np.minimum(d[HEAD], cone(h, np.array((.12, 0, .72)) * n, np.array((-.42, 0, 1.6)) * n, 2.1, .5))
        elif self.crest == 'shield':
            d[HEAD] = np.minimum(d[HEAD], cone(h, np.array((.72, 0, .1)) * n, np.array((.98, 0, .72)) * n, 1.5, 1))
        for side in (-1, 1):
            q, r = self.in_wing(b, side)
            d[WING] = np.minimum(d[WING], ellipsoid(q, r))
        length, half = self.tail
        half = half * (1 + self.p['fan'])
        q = turn(b - np.array((-bx * .75, 0, 0)), self.p['tail'] + 4 + self.cock, 'pitch') + (length * .62, 0, 0)
        d[TAIL] = ellipsoid(q, (length * .66, half, 1.5))
        n, thick = self.beak
        # A flat bill (duck) is as wide as `thick` but much lower; its tip stays round.
        flat = np.array((1, 1, self.flat))
        for sign in (-1, 1):
            tip = np.array((self.head + n, 0, -1.6 + (sign * self.p['gape'])))
            base = np.array((self.head * .7, 0, -.6 + sign * .35))
            bill = cone(h * flat, base * flat, tip * flat, thick, .35 if self.flat == 1 else thick * .8) / self.flat
            d[BEAK] = np.minimum(d[BEAK], bill)
        self.tail_point = q / (length * .66, max(half, 1e-3), 1)
        self.b, self.h = b, h
        return d

    def distance(self, p):
        d = self.parts(p)
        skin = blend(d[BODY], d[HEAD], 4.5)
        return np.minimum(np.minimum(skin, d[WING]), np.minimum(d[TAIL], d[BEAK]))

    def draw(self, view):
        W, H, ANCHOR = FRAMES[self.frame]
        f = np.array(FORWARD[view], float)
        left = np.array((f[1], -f[0]))
        se, ce = np.sin(ELEVATION), np.cos(ELEVATION)
        sx, sy = np.meshgrid(np.arange(W) - ANCHOR[0] + .5, np.arange(H) - ANCHOR[1] + .5)
        lift = self.p['lift']

        def local(x, y, t):
            X, Y, Z = x, y * se + t * ce, -y * ce + t * se
            return np.stack((X * f[0] + Y * f[1], X * left[0] + Y * left[1], Z - lift), -1) / self.size

        x, y = sx.ravel(), sy.ravel()
        t = np.full(x.shape, 75.)
        live = np.ones(x.shape, bool)
        hit = np.zeros(x.shape, bool)
        for _ in range(60):
            i = np.nonzero(live)[0]
            if not len(i):
                break
            d = self.distance(local(x[i], y[i], t[i])) * self.size
            hit[i] = d < .12
            t[i] -= np.where(d < .12, 0, d * .8)
            live[i] = (d >= .12) & (t[i] > -75)
        i = np.nonzero(hit)[0]
        p = local(x[i], y[i], t[i])
        e = .25
        grad = np.stack([self.distance(p + np.eye(3)[k] * e) - self.distance(p - np.eye(3)[k] * e) for k in range(3)], -1)
        grad /= np.maximum(np.linalg.norm(grad, axis=-1, keepdims=True), 1e-6)
        world = np.stack((grad[:, 0] * f[0] + grad[:, 1] * left[0], grad[:, 0] * f[1] + grad[:, 1] * left[1], grad[:, 2]), -1)
        light = world @ LIGHT
        d = self.parts(p)
        part = np.argmin(d, 0)
        b, h, tail = self.b / self.body, self.h / self.head, self.tail_point
        side = np.where(p[:, 1] >= 0, 1, -1)
        w = np.zeros((len(p), 2))
        for s in (-1, 1):
            q, r = self.in_wing(self.b, s)
            here = side == s
            if self.p['flap'] is None:
                w[here] = np.stack((.5 - .5 * q[:, 0] / r[0], q[:, 2] / r[2]), -1)[here]
            else:
                w[here] = np.stack((.12 + .5 * (.5 - .5 * q[:, 0] / r[0]) + .2 * (q[:, 1] / r[1]), q[:, 1] / r[1]), -1)[here]
        colour = self.plumage(part, b, h, w, np.stack((-tail[:, 0] * .5 + .5, np.abs(tail[:, 1])), -1))
        # The edges between the tones are ragged, like feathers.
        ruffle = .13 * np.sin(13 * b[:, 0] + 4 * np.sin(8 * b[:, 2] + 5 * b[:, 1])) * (part != BEAK)
        tone = np.digitize(light + ruffle, (-.15, .3, .78))
        factor = np.array(((.56, .5, .6), (.78, .74, .8), (1, 1, 1), (1.16, 1.14, 1.08)))[tone]
        if self.plumage is blackbird or self.gloss:
            factor = np.where((part != BEAK)[:, None], np.array(((.62, .6, .7), (.82, .8, .86), (1.08, 1.08, 1.1), (1.5, 1.55, 1.65)))[tone], factor)
        colour = np.clip(colour * factor, 0, 255)

        out = np.zeros((H, W, 4), np.uint8)
        flat = out.reshape(-1, 4)
        flat[i, :3], flat[i, 3] = colour.astype(np.uint8), 255
        ids = np.full(W * H, -1)
        ids[i] = part
        depth = np.full(W * H, -99.)
        depth[i] = t[i]
        ids, depth = ids.reshape(H, W), depth.reshape(H, W)
        # Wing, tail and beak stand out against the body with a darker seam.
        seam = np.zeros((H, W), bool)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            other, od = np.roll(ids, (dy, dx), (0, 1)), np.roll(depth, (dy, dx), (0, 1))
            seam |= (ids >= 0) & (other >= 0) & (other != ids) & ((ids == WING) | (other == WING)) & (od > depth + .2)
            seam |= (ids >= 0) & (other >= 0) & (od > depth + 4)
        out[seam, :3] = (out[seam, :3] * .55).astype(np.uint8)
        full = opaque(out)
        # A dark rim around the whole bird, one pixel outside its skin so that thin parts keep their colour.
        rim = np.zeros_like(full)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            rim |= np.roll(full, (dy, dx), (0, 1))
        rim &= ~full
        out[rim] = (*INK, 255)

        def project(q):
            q = np.array(q, float) * self.size
            X, Y, Z = q[0] * f[0] + q[1] * left[0], q[0] * f[1] + q[1] * left[1], q[2] + lift
            return X + ANCHOR[0], Y * se - Z * ce + ANCHOR[1], Y * ce + Z * se

        for s in (-1, 1):
            direction = np.array(self.eye_dir) * (1, s, 1)
            direction /= np.linalg.norm(direction)
            # On a flattened head (owls) the eye sits on the surface, not on the round head of a songbird.
            radius = self.head if self.head_shape == HEAD_SHAPE else self.head / np.linalg.norm(direction / self.head_shape)
            q = turn(turn(direction * radius, self.p['nod'], 'pitch'), self.p['yaw'], 'yaw')
            normal = q[0] * f + q[1] * left
            if (normal[1] * ce + q[2] * se) / self.head < .12:
                continue
            ex, ey, ez = project(q + self.p['head'])
            ex, ey = int(round(ex - .5)), int(round(ey - .5))
            r = 2 if self.eye > 2 else 1
            for yy in range(-r - 1, r + 3):
                for xx in range(-r - 1, r + 2):
                    if not (0 <= ey + yy < H and 0 <= ex + xx < W) or not full[ey + yy, ex + xx]:
                        continue
                    far = np.hypot(xx, yy - .5)
                    if far < r + .35:
                        out[ey + yy, ex + xx] = (*EYE, 255)
                    elif self.ring and far < r + 1.2:
                        out[ey + yy, ex + xx] = (*self.ring, 255)
            out[ey, ex] = (250, 248, 240, 255)

        legs = np.zeros_like(out)
        if self.p['flap'] is None:
            image = Image.new('RGBA', (W, H))
            pen = ImageDraw.Draw(image)
            for s in (-1, 1):
                hip = (-1, s * 3.4, self.stance + 1.5)
                tuck = min(1, lift / 7)
                foot = (1.5 - 3 * tuck, s * 3.8, 1.2 * tuck)
                a, b2 = project(hip), project(foot)
                pen.line((a[0], a[1], b2[0], b2[1]), fill=(*INK, 255), width=3)
                toes = [project((foot[0] + x1, foot[1] + y1, foot[2])) for x1, y1 in (((4.5, 0), (-2.5, 0)) if view == 'w' else ((4.5, 0), (3.6, 2), (3.6, -2), (-2.5, 0)))]
                for toe in toes:
                    pen.line((b2[0], b2[1], toe[0], toe[1]), fill=(*self.leg, 255))
                pen.line((a[0], a[1], b2[0], b2[1]), fill=(*self.leg, 255))
            legs = np.array(image)
        mask = opaque(out)
        legs[mask] = out[mask]
        return drop_specks(legs, 6)


def animations(bird):
    """Clip name -> (poses, durations)."""
    idle = [dict(breath=b, yaw=y, nod=n, tail=tl, reach=(0, r)) for b, y, n, tl, r in (
        (0, 0, 0, 0, 0), (.5, 0, 0, 0, 0), (1, 34, 6, 0, .6), (.6, 34, 6, 0, .6), (.2, 0, 0, 14, 0), (0, 0, -4, 0, 0), (.5, -34, 4, 0, .6), (1, -34, 4, 0, .6))]
    hop = [dict(), dict(crouch=2.4, pitch=-8, tail=6), dict(lift=4, pitch=10), dict(lift=8, pitch=6), dict(lift=8, pitch=-2), dict(lift=4, pitch=-8, tail=8),
           dict(crouch=2.6, pitch=-4, tail=12), dict(crouch=.8, tail=6)]
    # Long, level birds (ducks, rails) dabble with the neck instead of tipping the whole body forward.
    down = dict(pitch=-44 * bird.stoop, nod=-34, reach=(1.5, -6.5), crouch=2, tail=-6)
    half = dict(pitch=-24 * bird.stoop, nod=-18, reach=(1, -2.5), crouch=1)
    peck = [dict(), half, down, {**down, 'reach': (2, -7.5)}, half, down, half, dict(nod=8)]
    sing = [dict(), dict(nod=14, pitch=6, reach=(0, 1)), dict(nod=24, pitch=8, reach=(0, 1.6), gape=2.4, breath=1), dict(nod=22, pitch=8, reach=(0, 1.6), gape=1, breath=.6),
            dict(nod=26, pitch=9, reach=(0, 1.8), gape=2.6, breath=1), dict(nod=24, pitch=8, reach=(0, 1.6), gape=1.6, yaw=10), dict(nod=26, pitch=9, reach=(0, 1.8), gape=2.6, yaw=-10, breath=1), dict(nod=10, pitch=4)]
    fly = [dict(flap=a, lift=7 + z, pitch=4, fan=.5) for a, z in ((58, 0), (34, .8), (4, 1.6), (-24, 2.2), (-34, 2), (-8, 1.2), (28, .4), (52, 0))]
    clips = {
        'idle': (idle, [420, 260, 380, 420, 240, 380, 420, 380]), 'hop': (hop, [90, 60, 50, 50, 50, 50, 60, 120]),
        'peck': (peck, [160, 70, 60, 90, 80, 110, 80, 260]), 'sing': (sing, [300, 110, 130, 90, 120, 110, 140, 260]),
        'fly': (fly, [44] * 8),
    }

    if bird.plumage in (blackbird, sparrow):
        water = bird.plumage is blackbird
        # Head dip, two scooping strokes, then tuck the wings back against the flanks.
        # Sparrows rake the dust one side at a time; blackbirds dip much farther forward.
        bath = [dict(pitch=-7, crouch=2, nod=-10)]
        for angle, depth, lean in [(12, .5, 0), (40, .9, 1), (12, 1, .6), (-16, .75, 0),
                                   (18, .45, -.5), (46, .74, -1), (9, .92, -.6), (-15, .66, 0), (8, .36, .3)]:
            bath.append(dict(flap=angle, spread=.56 if water else .44, tilt=lean * (5 if water else 19),
                             crouch=3.5 + 2.5 * depth, pitch=13 - (25 if water else 14) * depth,
                             nod=9 - (38 if water else 22) * depth, yaw=lean * (6 if water else 24),
                             fan=depth * .8, tail=9 + depth * 12, breath=depth))
        bath.extend([dict(pitch=-12, crouch=3, nod=7, fan=.35), dict(crouch=1, nod=12)])
        clips['bath'] = (bath, [75] * 12)
        shake = [dict(crouch=1.6 * a, pitch=-4 * a, yaw=side * 26 * a, nod=6 * a,
                      tail=side * 9 * a, breath=1.7 * a, fan=.6 * a)
                 for side, a in zip((1, -1) * 5, (.5, .9, 1, 1, .86, .7, .56, .38, .2, 0))]
        clips['shake'] = (shake, [80] * 10)
    return clips


def empty(tool, path, w, h, anchor, resolution):
    """A new atlas file with the meta data every sheet in assets/art carries."""
    atlas = Atlas.__new__(Atlas)
    atlas.path = ART / path
    atlas.w, atlas.h, atlas.clips = w, h, {}
    size = {'w': w, 'h': h}
    atlas.frames = [{'frame': {}, 'rotated': False, 'trimmed': False, 'spriteSourceSize': {'x': 0, 'y': 0, **size}, 'sourceSize': size, 'duration': 100}]
    atlas.data = {'frames': {}, 'meta': {'app': f'tools/animation/{tool}.py', 'version': '1.0', 'image': f'{atlas.path.name}.png', 'format': 'RGBA8888', 'size': {}, 'scale': '1',
                                         'frameTags': [], 'layers': [], 'slices': [], 'spriteProduction': {'resolutionScale': resolution, 'anchor': list(anchor), 'frame': [w, h]}}}
    return atlas


def build(names=None):
    for name in names or BIRDS:
        bird = Bird(name)
        atlas = empty('birds', f'creatures/bird_{name}', *FRAMES[bird.frame], 2)
        clips = {}
        for clip, (poses, durations) in animations(bird).items():
            clips[clip] = {v: [bird.pose(**pose).draw(v) for pose in poses] for v in VIEWS}
            atlas.add_clip(clip, clips[clip], durations)
        yield atlas, clips
