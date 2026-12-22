"""A Villnösser Brillenschaf from the valley under the Geisler: cream wool in thick curls, a white face
with a Roman nose, black rings round the eyes like a pair of spectacles, and black drooping ears.

Run: uv run --with numpy --with pillow --with scipy python tools/animation/brillenschaf.py
"""
import numpy as np

import cat
from birds import FORWARD, blend, cone, ellipsoid, empty, turn
from cat import EAR, HEAD, LEGS, MUZZLE, TAIL, TRUNK, WALK, between, moving
from common import VIEWS
from ungulates import BASE, INK, Hoofed, alive, numeric

W, H, ANCHOR = 144, 120, (72, 98)
WOOL, WOOL_DARK, WOOL_LIGHT = (232, 220, 196), (202, 186, 158), (250, 243, 226)
FACE, BLACK, PINK, HOOF = (250, 246, 236), (44, 37, 40), (176, 136, 124), (62, 52, 48)
IRIS, GLINT = (214, 156, 66), (255, 250, 238)


class Brillenschaf(Hoofed):
    scale = 1.6
    size = 1.1
    frame = W, H, ANCHOR
    eye = (2, 3.1, 1.2)
    fore_r, hind_r = (3.2, 2, 1.35, 1.25), (4.2, 2.6, 1.5, 1.3)
    hoof_r = (1.6, 1.4, 1.2)
    tail_r = (2.2, 2.6, 2.6, 2.2, 1.2)

    def curls(self, p):
        """Locks of wool: rounded bumps, a little smaller towards the head."""
        a = np.sin(p[:, 0] * 1.25 + .7 * np.sin(p[:, 2] * .9)) * np.sin(p[:, 2] * 1.3 + .8 * np.sin(p[:, 1] * .8))
        return a * np.cos(p[:, 1] * .7)

    def trunk(self, p):
        return super().trunk(p) - .55 * self.curls(p)

    def neck(self, p):
        return cone(p, self.chest + (2.5, 0, 1.5), self.head + (-2.6, 0, -1.2), 6.4, 4.4) - .4 * self.curls(p)

    def head_parts(self, h, d):
        d[HEAD] = ellipsoid(h, (4.8, 3.6, 4))
        # The Roman nose: the bridge arches before it drops to the lips.
        nose = np.minimum(cone(h, np.array((2, 0, .2)), np.array((5.8, 0, -.4)), 3, 2.6), cone(h, np.array((5.8, 0, -.4)), np.array((9, 0, -2)), 2.6, 1.9))
        d[MUZZLE] = nose
        lay = float(self.ear)
        for side in (-1, 1):
            # Ears hang out sideways; listening lifts them.
            base, tip = np.array((-1.4, side * 2.8, 1.8)), np.array((-2.2, side * 8.2, -.8 + 3 * lay))
            d[EAR] = np.minimum(d[EAR], cone(h * (1.4, 1, 1), base * (1.4, 1, 1), tip * (1.4, 1, 1), 1.3, 1.5) / 1.2)

    def colours(self, p, part):
        h, c = self.h, np.full((len(p), 3), WOOL, float)
        _, above = self.body_frame(p)
        trunk, head, muzzle = part == TRUNK, part == HEAD, part == MUZZLE
        curl = self.curls(p)
        fleece = trunk | (part == TAIL)
        c[fleece & (curl < -.32)] = WOOL_DARK
        c[fleece & (curl > .4)] = WOOL_LIGHT
        c[trunk & (above < -self.girth[1] * .72)] = WOOL_DARK
        c[head | muzzle] = FACE
        # A woolly poll above the white face
        c[head & (h[:, 2] > 2.6) & (h[:, 0] < 2)] = WOOL
        for side in (-1, 1):
            ring = np.linalg.norm((h - (self.eye[0], side * self.eye[1], self.eye[2])) * (.85, 1, 1), axis=-1)
            c[(head | muzzle) & (ring < 2.35)] = BLACK
        c[muzzle & (h[:, 0] > 9) & (h[:, 2] > -3)] = PINK
        c[muzzle & (h[:, 0] > 7.6) & (np.abs(h[:, 2] + 3.1) < .5)] = PINK
        for side in (-1, 1):
            c[muzzle & (np.linalg.norm(h - (10.3, side * 1.1, -1.6), axis=-1) < .8)] = BLACK
        c[part == EAR] = BLACK
        for leg, (_, _, foot) in self.limbs().items():
            on = part == leg
            c[on & (p[:, 2] < foot[2] + 10)] = FACE
            c[on & (p[:, 2] < foot[2] + 1)] = HOOF
        return c

    def draw(self, view):
        out = super().draw(view)
        if self.blink > .5:
            return out
        # Amber eyes with a glint, or they would drown in the black rings.
        f = np.array(FORWARD[view], float)
        left, se, ce = np.array((f[1], -f[0])), np.sin(cat.ELEVATION), np.cos(cat.ELEVATION)
        for side in (-1, 1):
            q = turn(turn(np.array((self.eye[0], side * self.eye[1], self.eye[2])), float(self.nod), 'pitch'), float(self.yaw), 'yaw')
            n = q[0] * f + q[1] * left
            if (n[1] * ce + q[2] * se) / np.linalg.norm(q) < .15:
                continue
            X, Y = (((q * self.size + self.head) * self.scale)[:2, None] * np.stack((f, left))).sum(0)
            Z = (q[2] * self.size + self.head[2]) * self.scale
            x, y = int(round(X + ANCHOR[0] - .5)), int(round(Y * se - Z * ce + ANCHOR[1] - .5))
            for dx, dy, colour in ((0, 0, IRIS), (1, 0, IRIS), (0, 1, (22, 16, 18)), (0, -1, GLINT)):
                if out[y + dy, x + dx, 3] and tuple(out[y + dy, x + dx, :3]) != INK:
                    out[y + dy, x + dx, :3] = colour
        return out


TAIL_LINE = ((-15.5, 0, 22), (-17.2, 0, 19.5), (-17.8, 0, 16.5), (-17.9, 0, 13.5), (-17.8, 0, 11.5))
STAND = {**BASE, 'chest': (7, 0, 19), 'rump': (-7.5, 0, 19.4), 'girth': (8.4, 8.9), 'head': (17.5, 0, 29.5), 'nod': -26.,
         'lf': (9, 3.4, 0), 'rf': (7.2, -3.4, 0), 'lh': (-10, 3.6, 0), 'rh': (-8.2, -3.6, 0), 'tail': TAIL_LINE}
GRAZE = {**STAND, 'chest': (7.5, 0, 18), 'head': (19.5, 0, 8.6), 'nod': -58., 'lf': (10.5, 3.4, 0)}


def animations():
    looks = []
    for i, (y, n, b, e, chew) in enumerate(((0, 0, 0, 0, 0), (0, 0, 0, 0, 1), (0, 0, 0, 0, 0), (0, 0, 0, 0, 1), (24, 3, 0, .6, 0), (24, 3, 1, .6, 0),
                                            (24, 3, 0, 1, 0), (0, 0, 0, 0, 1), (0, 0, 0, 0, 0), (-24, 3, 0, .6, 0), (-24, 3, 0, 1, 0), (0, 0, 0, 0, 0))):
        looks.append(alive(STAND, i / 12, yaw=y + 3 * chew, nod=n - 3 * chew, blink=b, ear=e, swish=1.5))
    graze = [between(numeric(STAND), numeric(GRAZE), .5)]
    for i in range(7):
        p = alive(GRAZE, i / 7, nod=4 * (i % 2), ear=.6 * (i == 4), swish=2)
        p['head'] = p['head'] + ((0, .9, .2, 0, -.6, .8, .2)[i], 0, (0, 0, .5, 0, 0, 0, .4)[i])
        graze.append(p)
    graze += [between(numeric(GRAZE), numeric(STAND), .5), alive(STAND, 0, nod=3, ear=.6)]
    walk = [moving(i / 12, WALK, .64, 5.4, 3, bob=.6, tail=1, stand=STAND) for i in range(12)]
    return {'idle': (looks, [300, 180, 180, 200, 320, 110, 260, 180, 200, 320, 260, 280]),
            'graze': (graze, [160, 150, 160, 150, 160, 150, 160, 150, 170, 420]), 'walk': (walk, [70] * 12)}


def build():
    atlas, clips = empty('brillenschaf', 'creatures/brillenschaf', W, H, ANCHOR, 1), {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [Brillenschaf(pose).draw(v) for pose in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips


if __name__ == '__main__':
    atlas, _ = build()
    atlas.save()
