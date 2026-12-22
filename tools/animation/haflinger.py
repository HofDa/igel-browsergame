"""A Haflinger from Hafling above Meran: small, broad and sure-footed, a chestnut coat with a light
belly and legs, a thick flaxen mane, forelock and tail, and a white blaze down the face.

Run: uv run --with numpy --with pillow --with scipy python tools/animation/haflinger.py
"""
import numpy as np

from birds import blend, cone, ellipsoid, empty, turn
from cat import EAR, HEAD, LEGS, MUZZLE, TAIL, TRUNK, WALK, between, moving
from common import VIEWS
from ungulates import BASE, Hoofed, alive, numeric

W, H, ANCHOR = 192, 176, (96, 145)
MANE = 9  # the slot the boar uses for its tusks

COAT, BACK, LIGHT_COAT = (200, 128, 62), (174, 104, 50), (222, 164, 102)
FLAX, FLAX_DARK, WHITE = (246, 230, 194), (214, 186, 138), (250, 244, 232)
LIPS, HOOF, NOSTRIL = (156, 112, 92), (84, 66, 54), (44, 30, 28)


class Haflinger(Hoofed):
    scale = 1.74
    size = 1.12
    frame = W, H, ANCHOR
    eye = (2.6, 3.9, 1.6)
    eye_big = True
    fore_r, hind_r = (5, 2.9, 1.9, 1.75), (7, 4, 2.2, 1.85)
    hoof_r = (2.4, 2.1, 1.7)
    tail_r = (1.8, 3, 3.5, 3, 1)

    def crest(self, t):
        """A point on the top line of the neck: 0 at the withers, 1 at the poll."""
        low = np.clip((self.chest[2] - self.head[2]) / 15, 0, 1)
        a = self.chest + (1 + 7 * low, 0, self.girth[0] * (.92 - .3 * low))
        b = self.head + turn(np.array((-3.4, 0, 4.4)), float(self.nod) - STAND['nod'], 'pitch')
        # The neck of a grazing horse hangs straight, a raised one is arched.
        arch = 2.4 * np.sin(np.pi * t) * np.clip((self.head[2] - self.chest[2]) / 12, 0, 1)
        return a + (b - a) * t + (-.5 * arch, 0, arch)

    def neck(self, p):
        return blend(cone(p, self.chest + (3, 0, 2.5), self.head + (-3, 0, -.6), 8.2, 4.7),
                     cone(p, self.crest(0) + (2, 0, -5), self.crest(.6) + (.6, 0, -3.6), 5.4, 3.8), 3)

    def mane(self, p):
        # Locks fall from the crest down both sides of the neck, each ending in a point.
        q = p * (1, 0, 1) + np.abs(p[:, 1:2]) * (0, 1, 0)
        d = np.full(len(p), 99.)
        axis = self.crest(1) - self.crest(0)
        axis = axis / max(np.linalg.norm(axis), 1e-6)
        # Across the neck, but always pulled towards the ground.
        down = np.array((axis[2], 0, -axis[0])) * (.35 if axis[2] > 0 else -.35) + np.array((-.1, 0, -.9))
        for i, t in enumerate(np.linspace(.04, 1, 9)):
            top = self.crest(t)
            wide = 4.6 - 1.2 * t
            length = (6.6, 8.4, 7.4)[i % 3] * (1 - .16 * t)
            side = top + down * length * .45 + (0, wide, 0)
            tip = top + down * length + (0, wide + .9, 0)
            d = np.minimum(d, np.minimum(cone(q, top, side, 1.9, 1.7), cone(q, side, tip, 1.7, .5)))
        return d

    def head_parts(self, h, d):
        d[HEAD] = blend(ellipsoid(h, (5.6, 4.2, 5)), ellipsoid(h - (.4, 0, -2.4), (4.6, 3.7, 4)), 1.5)
        d[MUZZLE] = blend(cone(h, np.array((2.4, 0, -.4)), np.array((10.2, 0, -1.8)), 3.8, 2.6),
                          ellipsoid(h - (11.2, 0, -2.2), (2.6, 2.8, 2.8)), 1.5)
        lay = float(self.ear)
        for side in (-1, 1):
            base = np.array((-1.8, side * 2.3, 4))
            tip = np.array((-1.6 - 3 * lay, side * (3 + .4 * lay), 9.6 - 1.4 * lay))
            d[EAR] = np.minimum(d[EAR], cone(h, base, tip, 1.8, .4))
        # The forelock parts over the brow and hangs between the eyes.
        lock = np.minimum(cone(h, np.array((-2.4, 0, 5)), np.array((2.6, .5, 4.6)), 2, 1.7),
                          cone(h, np.array((2.6, .5, 4.6)), np.array((6, .9, 2.6)), 1.7, .5))
        d[MANE] = np.minimum(d[MANE], lock * self.size)

    def parts(self, p):
        d = super().parts(p)
        d[MANE] = np.minimum(d[MANE], self.mane(p))
        return d

    def colours(self, p, part):
        h, c = self.h, np.full((len(p), 3), COAT, float)
        _, above = self.body_frame(p)
        trunk, head, muzzle = part == TRUNK, part == HEAD, part == MUZZLE
        # Dapples: soft rounds in the summer coat, over flank and croup.
        dapple = np.sin(p[:, 0] * .95 + .6 * np.sin(p[:, 2] * .8)) * np.sin(p[:, 2] * 1.05 + p[:, 1] * .3)
        c[trunk & (above > self.girth[1] * .62)] = BACK
        flank = trunk & (above < self.girth[1] * .62) & (above > -self.girth[1] * .5) & (dapple > .55)
        c[flank] = np.array(COAT) * .6 + np.array(LIGHT_COAT) * .4
        c[trunk & (above < -self.girth[1] * .66)] = LIGHT_COAT
        # Blaze from the brow to the nose, pale lips, dark nostrils
        width = 1.5 - .06 * h[:, 0]
        c[head & (h[:, 0] > 2) & (np.abs(h[:, 1]) < width) & (h[:, 2] > -1)] = WHITE
        c[muzzle & (np.abs(h[:, 1]) < width) & (h[:, 2] > -.6 - .18 * h[:, 0])] = WHITE
        c[head & (h[:, 2] < -3.4)] = LIGHT_COAT
        c[muzzle & (h[:, 0] > 10.8) & ~((np.abs(h[:, 1]) < .9) & (h[:, 2] > -1.4))] = LIPS
        for side in (-1, 1):
            c[muzzle & (np.linalg.norm(h - (13, side * 1.9, -1.4), axis=-1) < 1.15)] = NOSTRIL
        c[part == EAR] = COAT
        c[(part == EAR) & (h[:, 0] > -1) & (h[:, 2] < 8.4)] = LIGHT_COAT
        strand = np.sin(p[:, 0] * 1.9 + p[:, 1] * 1.6 + .5 * np.sin(p[:, 2] * .5)) > .45
        for hair in (MANE, TAIL):
            c[part == hair] = FLAX
            c[(part == hair) & strand] = FLAX_DARK
        for leg, (_, _, foot) in self.limbs().items():
            on = part == leg
            c[on & (p[:, 2] < foot[2] + 13)] = LIGHT_COAT
            c[on & (p[:, 2] < foot[2] + 4.4)] = FLAX  # the feather over the hoof
            c[on & (p[:, 2] < foot[2] + 1.2)] = HOOF
        return c


TAIL_LINE = ((-23, 0, 35), (-26.5, 0, 31), (-27.8, 0, 24), (-28, 0, 16.5), (-27.4, 0, 9.5))
STAND = {**BASE, 'chest': (11.5, 0, 31), 'rump': (-12.5, 0, 31.5), 'girth': (9.8, 9.9), 'head': (26, 0, 47.5), 'nod': -34.,
         'lf': (15, 4.4, 0), 'rf': (12.2, -4.4, 0), 'lh': (-16.6, 4.8, 0), 'rh': (-13.4, -4.8, 0), 'tail': TAIL_LINE}
GRAZE = {**STAND, 'chest': (12, 0, 29), 'head': (29.5, 0, 12.5), 'nod': -66., 'lf': (16.5, 4.4, 0), 'rf': (11.5, -4.4, 0)}


def animations():
    looks = ([alive(STAND, i / 12, yaw=y, nod=n, blink=b, ear=e, swish=s) for i, (y, n, b, e, s) in enumerate(
        ((0, 0, 0, 0, 1), (0, 0, 0, .7, 2), (0, 0, 0, 0, 4), (20, 3, 0, 0, 5), (20, 3, 1, 0, 3), (20, 3, 0, .5, 1),
         (0, 6, 0, 0, 1), (0, -6, 0, .3, 2), (0, 6, 0, .3, 4), (-20, 2, 0, 0, 5), (-20, 2, 0, .6, 3), (0, 0, 0, 0, 1)))],
             [340, 160, 260, 340, 110, 280, 140, 140, 180, 340, 200, 320])
    graze = [between(numeric(STAND), numeric(GRAZE), .5)]
    for i in range(7):
        # A tug at the grass, two chews, a step of the lips to the next tuft.
        p = alive(GRAZE, i / 7, nod=3 * (i % 2), ear=.7 * (i == 4), swish=4)
        p['head'] = p['head'] + ((0, 1.2, .4, 0, -.6, 1, .3)[i], 0, (0, 0, .8, 0, 0, 0, .6)[i])
        graze.append(p)
    graze += [between(numeric(GRAZE), numeric(STAND), .5), alive(STAND, 0, nod=4, ear=.4)]
    walk = [moving(i / 12, WALK, .64, 9, 5, bob=.8, tail=1.5, stand=STAND) for i in range(12)]
    return {'idle': looks, 'graze': (graze, [220, 170, 190, 170, 190, 170, 190, 170, 220, 460]), 'walk': (walk, [84] * 12)}


def build():
    atlas, clips = empty('haflinger', 'creatures/haflinger', W, H, ANCHOR, 1), {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [Haflinger(pose).draw(v) for pose in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips


if __name__ == '__main__':
    atlas, _ = build()
    atlas.save()
