"""Red squirrel, edible dormouse and wood mouse: round little climbers and scurriers."""
import numpy as np

import cat
from birds import blend, cone, ellipsoid, empty, turn
from cat import EAR, GALLOP, HEAD, LEGS, MUZZLE, TAIL, TRUNK, between, moving
from common import VIEWS
from sleep import BREATHS, REST_MS

W, H, ANCHOR = 144, 112, (72, 90)
TAU = 2 * np.pi
NUT = 9
BASE = dict(yaw=0., nod=0., haunch=.5, tuck=0., blink=0., flat=0., nut=0.)


class Rodent(cat.Cat):
    size = .95
    snout = (7.8, 2)  # tip x, tip radius
    fluff = .5  # tail fur
    head_shape = (6.9, 6.4, 6)
    frame = W, H, ANCHOR
    iris = cat.PUPIL

    def limbs(self):
        if hasattr(self, '_limbs'):
            return self._limbs
        self._limbs = {}
        for part, (side, fore) in LEGS.items():
            foot = getattr(self, ('l' if side > 0 else 'r') + ('f' if fore else 'h')) + (0, 0, 1.4)
            if fore:
                top = self.chest + (1, side * 3, -1)
                mid = (top + foot) / 2 + (-1.6, side * .6, -.6)
                joints, radii = [top, mid, foot], (2.7, 1.9, 1.5)
            else:
                top = self.rump + (1, side * 3.6, -1.5)
                joints, radii = [top, top * .5 + foot * .5 + (2.5 * (1 - self.haunch), side * .6, .6), foot + (-2, 0, .4)], (4, 2.8, 1.7)
            self._limbs[part] = joints, radii, foot
        return self._limbs

    def parts(self, p):
        d = np.full((10, len(p)), 99.)
        chest, rump = self.girth
        trunk = blend(ellipsoid(p - self.chest, (chest * 1.15, chest * .95, chest)), ellipsoid(p - self.rump, (rump * 1.15, rump, rump)), 4)
        trunk = blend(trunk, cone(p, self.chest, self.rump, chest * .95, rump * .92), 3)
        for side in (-1, 1):
            trunk = np.minimum(trunk, ellipsoid(p - (self.rump + (2, side * 4, -1.5)), (5 + 1.5 * self.haunch, 3.2, 4.5 + self.haunch)))
        h = self.in_head(p)
        neck = cone(p, self.chest + (1, 0, 1.5), self.head + (-1.5, 0, -1), 4.6, 4.4)
        d[MUZZLE] = cone(h, np.array((3.4, 0, -1.6)), np.array((self.snout[0], 0, -2.2)), 3.4, self.snout[1])
        for side in (-1, 1):
            d[EAR] = np.minimum(d[EAR], self.ear(h, side))
        for a, b, ra, rb in zip(self.tail, self.tail[1:], self.bush, self.bush[1:]):
            d[TAIL] = np.minimum(d[TAIL], cone(p, a, b, ra, rb))
        d[TAIL] += self.fluff * np.sin(1.1 * p[:, 2] + .9 * p[:, 0]) * np.sin(1.2 * p[:, 1] + .5)
        for part, (joints, r, foot) in self.limbs().items():
            for a, b, ra, rb in zip(joints, joints[1:], r, r[1:]):
                d[part] = np.minimum(d[part], cone(p, a, b, ra, rb))
            d[part] = np.minimum(d[part], ellipsoid(p - foot - (1, 0, -.1), (3.4, 1.9, 1.6) if LEGS[part][1] else (4.6, 2.1, 1.6)))
        if self.nut > .5:
            d[NUT] = ellipsoid(p - (self.lf + self.rf) / 2 - (1.6, 0, 1.8), (2.6, 2.6, 2.8))
        d[TRUNK], d[HEAD] = blend(trunk, neck, 4), ellipsoid(h, self.head_shape)
        self.h = h
        return d

    def distance(self, p):
        d = self.parts(p)
        skin = blend(blend(d[TRUNK], d[HEAD], 2.5), d[MUZZLE], 1.5)
        for leg in LEGS:
            skin = blend(skin, d[leg], 1.2)
        return np.minimum(np.minimum(skin, d[TAIL]), np.minimum(d[EAR], d[NUT]))

    def colours(self, p, part):
        h, c = self.h, np.full((len(p), 3), self.coat, float)

        def paint(where, colour):
            c[where] = colour

        axis = (self.chest - self.rump) / np.linalg.norm(self.chest - self.rump)
        dorsal = np.array((-axis[2], 0, axis[0]))
        above = (p - self.chest) @ dorsal
        paint((part == TRUNK) & (above > 3), self.back)
        paint((part == TRUNK) & (above < -1.5) & (np.abs(p[:, 1] - self.chest[1]) < 4.6), self.belly)
        paint((part == HEAD) & (h[:, 2] > 3), self.back)
        paint((part == HEAD) & (h[:, 2] < -2.8) & (h[:, 0] > -2), self.belly)
        paint((part == MUZZLE) & (h[:, 2] < -2), self.belly)
        paint(part == NUT, (150, 98, 52))
        for side in (-1, 1):
            ring = np.linalg.norm((h - (5.4, side * 4, 1.3)) * (.8, 1, 1), axis=-1) < self.ring_size
            paint((part == HEAD) & ring, self.ring)
        paint((part == EAR) & (h[:, 2] > self.tuft), self.back)
        reach = np.linalg.norm(p - self.tail[0], axis=-1)
        paint((part == TAIL) & (np.sin(p[:, 2] * .9 + p[:, 0] * .7 + p[:, 1]) > .55), self.tail_dark)
        paint((part == TAIL) & (reach > 31), self.tail_dark)
        for leg, (_, _, foot) in self.limbs().items():
            paint((part == leg) & (p[:, 2] < foot[2] + 1.5), self.paw)
        return c


class Squirrel(Rodent):
    scale = 1.35
    coat, back, belly, paw = (198, 98, 50), (172, 80, 42), (246, 234, 214), (164, 78, 46)
    ring, ring_size, tail_dark, tuft, nose = (236, 190, 140), 2.5, (160, 72, 40), 9.2, (70, 40, 40)
    bush = (2.6, 4.6, 5.6, 5.8, 3.2)

    def ear(self, h, side):
        return cone(h, np.array((-1.2, side * 3.8, 4.2)), np.array((-2, side * 5.2, 12)), 2.3, .5)


class Dormouse(Rodent):
    scale = 1.1
    coat, back, belly, paw = (156, 150, 148), (132, 126, 128), (240, 234, 224), (222, 200, 190)
    ring, ring_size, tail_dark, tuft, nose = (80, 70, 76), 2.8, (132, 126, 130), 99, (206, 142, 138)
    bush = (2.2, 3.4, 4, 4, 2.2)

    def ear(self, h, side):
        return ellipsoid(h - (-1.6, side * 4.6, 5), (1.4, 2.6, 2.9))


class WoodMouse(Rodent):
    """Apodemus: sandy brown back, white belly, huge dark eyes and ears, a long bare tail."""
    scale = 1.
    snout, head_shape, fluff = (9.6, 1.3), (7.2, 5.8, 5.6), 0.
    coat, back, belly, paw = (172, 124, 74), (138, 96, 58), (240, 236, 224), (230, 196, 184)
    ring, ring_size, tail_dark, tuft, nose = (92, 62, 44), 1.6, (204, 160, 140), 99, (214, 140, 140)
    bush = (1.5, 1.2, 1, .85, .7)

    def ear(self, h, side):
        return ellipsoid(turn(h - (-1.4, side * 4.4, 5.4), side * 18, 'roll'), (2.4, 2.9, 3.7))

    def colours(self, p, part):
        c = super().colours(p, part)
        c[part == TAIL] = self.tail_dark
        return c


# --- squirrel poses ---
S_STAND = {**BASE, 'chest': (7, 0, 11), 'rump': (-7, 0, 11.5), 'girth': (5.2, 6.8), 'head': (15.5, 0, 18.5),
           'lf': (10, 3, 0), 'rf': (10, -3, 0), 'lh': (-6, 4.5, 0), 'rh': (-6, -4.5, 0),
           'tail': ((-13, 0, 12), (-19, 0, 18), (-20, 0, 27), (-17, 0, 35), (-21, 0, 42))}
S_RUN = {**S_STAND, 'head': (15, 0, 21), 'tail': ((-13, 0, 13), (-19, 0, 17), (-26, 0, 20), (-33, 0, 20), (-40, 0, 17))}
S_SIT = {**BASE, 'chest': (3, 0, 18), 'rump': (-4, 0, 8.5), 'girth': (5.6, 7.6), 'head': (8.5, 0, 28), 'haunch': 1.,
         'lf': (9, 3, 13), 'rf': (9, -3, 13), 'lh': (4, 5, 0), 'rh': (4, -5, 0),
         'tail': ((-10, 0, 5), (-16, 0, 12), (-16, 0, 22), (-13, 0, 31), (-18, 0, 38))}
S_EAT = {**S_SIT, 'head': (8, 0, 27), 'nod': -14., 'lf': (14, 2, 18), 'rf': (14, -2, 18), 'nut': 1.}
# --- dormouse poses ---
D_STAND = {**BASE, 'chest': (6, 0, 8.5), 'rump': (-6, 0, 9), 'girth': (5.2, 6.6), 'head': (13.5, 0, 13),
           'lf': (9, 3.2, 0), 'rf': (9, -3.2, 0), 'lh': (-5, 4.8, 0), 'rh': (-5, -4.8, 0),
           'tail': ((-11, 0, 7), (-17, 0, 5), (-24, 0, 5), (-30, 0, 6), (-36, 0, 8))}
D_RUN = {**D_STAND, 'head': (13, 0, 15.5)}
D_SIT = {**BASE, 'chest': (3, 0, 15), 'rump': (-3, 0, 8), 'girth': (5.6, 7.4), 'head': (8, 0, 23.5), 'haunch': 1.,
         'lf': (8, 3, 10), 'rf': (8, -3, 10), 'lh': (5, 5, 0), 'rh': (5, -5, 0),
         'tail': ((-9, 0, 4), (-15, 1, 4), (-21, 4, 4), (-26, 8, 4), (-28, 13, 4))}
D_EAT = {**D_SIT, 'head': (7.5, 0, 22.5), 'nod': -12., 'lf': (13, 2, 14), 'rf': (13, -2, 14), 'nut': 1.}
D_CURL = {**BASE, 'chest': (5, -1, 7), 'rump': (-4, -1, 8.5), 'girth': (6.8, 8.2), 'head': (9.5, 3.5, 7), 'yaw': 35., 'nod': -14., 'haunch': .6, 'blink': 1.,
          'lf': (8, 2, 0), 'rf': (8, -3, 0), 'lh': (2, 6, 0), 'rh': (2, -5, 0),
          'tail': ((-10, 3, 4), (-9, 10, 4), (-2, 13, 4), (6, 12.5, 4), (13, 8.5, 4))}
# --- wood mouse poses: low and long, the bare tail trails on the ground ---
M_STAND = {**BASE, 'chest': (6, 0, 7.5), 'rump': (-6, 0, 8.5), 'girth': (4.6, 6), 'head': (13.5, 0, 10.5), 'nod': -6.,
           'lf': (9, 3, 0), 'rf': (9, -3, 0), 'lh': (-4.5, 4.4, 0), 'rh': (-4.5, -4.4, 0),
           'tail': ((-11, 0, 5.5), (-19, 0, 2.5), (-28, 1, 1.6), (-37, 3, 1.5), (-45, 6, 1.5))}
M_RUN = {**M_STAND, 'head': (14, 0, 11.5), 'nod': -2.,
         'tail': ((-11, 0, 6.5), (-20, 0, 6), (-29, 0, 4.5), (-38, 0, 3), (-46, 0, 2))}
M_SIT = {**BASE, 'chest': (3, 0, 13.5), 'rump': (-3, 0, 7.5), 'girth': (4.8, 6.6), 'head': (7.5, 0, 21), 'haunch': 1.,
         'lf': (8, 2.6, 9), 'rf': (8, -2.6, 9), 'lh': (4, 4.6, 0), 'rh': (4, -4.6, 0),
         'tail': ((-8, 0, 3), (-16, 2, 1.5), (-24, 6, 1.5), (-31, 11, 1.5), (-35, 17, 1.5))}
M_EAT = {**M_SIT, 'head': (7, 0, 20), 'nod': -12., 'lf': (12, 1.8, 13), 'rf': (12, -1.8, 13), 'nut': 1.}


def numeric(pose):
    return {k: np.array(v, float) for k, v in pose.items()}


def alive(pose, f, yaw=0., nod=0., blink=0., flick=0.):
    p = numeric(pose)
    # Only a raised tail can flick.
    flick = flick if p['tail'][-1, 2] > 20 else 0.
    breath = .5 - .5 * np.cos(TAU * f)
    p['head'] = p['head'] + (0, 0, .7 * breath)
    wave = np.arange(5) / 4
    p['tail'] = p['tail'] + np.stack((-flick * wave ** 2, 1.5 * wave ** 2 * np.sin(TAU * f), -flick * .4 * wave ** 2), -1)
    p['yaw'], p['nod'], p['blink'] = np.array(float(yaw)), p['nod'] + nod, np.array(float(blink))
    return p


def eating(pose):
    """It turns the food in its paws and nibbles in quick bursts."""
    out = []
    for i, n in enumerate((0, 5, 0, 5, 0, 5, 0, -4, -4, 0)):
        p = alive(pose, i / 10, nod=n, yaw=0 if i < 7 else 16)
        p['lf'], p['rf'] = p['lf'] + (0, 0, .8 * (i % 2)), p['rf'] + (0, 0, -.6 * (i % 2))
        out.append(p)
    return out, [80, 80, 80, 80, 80, 80, 120, 320, 260, 120]


def animations(kind):
    stand, run, sit, eat = {Squirrel: (S_STAND, S_RUN, S_SIT, S_EAT), Dormouse: (D_STAND, D_RUN, D_SIT, D_EAT), WoodMouse: (M_STAND, M_RUN, M_SIT, M_EAT)}[kind]
    hop = [moving(i / 10, GALLOP, .36, 9, 5, bob={Squirrel: 3.2, Dormouse: 1.8, WoodMouse: 1.4}[kind], stand=run) for i in range(10)]
    looks = ([alive(stand, 0), between(numeric(stand), numeric(sit), .5), alive(sit, 0, flick=5), alive(sit, .2, 28), alive(sit, .4, 28, blink=1), alive(sit, .6, -28, flick=6),
              alive(sit, .8, -28), alive(sit, 0, flick=3), between(numeric(sit), numeric(stand), .5), alive(stand, .5, nod=-14), alive(stand, .7, nod=-18)],
             [260, 70, 220, 360, 120, 340, 280, 240, 70, 180, 240])
    clips = {'idle': looks, 'eat': eating(eat), 'hop': (hop, [44] * 10)}
    if kind is Dormouse:
        a, b = {**D_STAND, 'blink': 0}, {**D_CURL, 'blink': 0}
        clips['lie'] = [between(a, b, t) for t in (.12, .3, .5, .7, .86, .95)] + [D_CURL], [80, 80, 90, 90, 110, 130, 180]

        def asleep(k):
            p = numeric(D_CURL)
            p['girth'] = p['girth'] * (1 + .05 * k)
            return p
        clips['rest'] = [asleep(k) for k in BREATHS], REST_MS
    return clips


KINDS = {'squirrel': Squirrel, 'dormouse': Dormouse, 'wood_mouse': WoodMouse}


def build():
    for name, kind in KINDS.items():
        atlas, clips = empty('rodents', f'creatures/{name}', W, H, ANCHOR, 2), {}
        for clip, (poses, ms) in animations(kind).items():
            clips[clip] = {v: [kind(pose).draw(v) for pose in poses] for v in VIEWS}
            atlas.add_clip(clip, clips[clip], ms)
        yield atlas, clips
