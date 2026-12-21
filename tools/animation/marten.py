"""The stone marten: long and low, dark brown with a forked white bib and a bushy tail."""
import numpy as np

import cat
from birds import blend, cone, ellipsoid, empty, turn
from cat import EAR, GALLOP, HEAD, LEFT_FORE, LEGS, MUZZLE, RIGHT_FORE, TAIL, TRUNK, WALK, between, moving
from common import VIEWS
from sleep import BREATHS, REST_MS

W, H, ANCHOR = 112, 88, (56, 74)
COAT, BACK, DARK, UNDER, BIB, RIM = (128, 92, 68), (106, 74, 56), (66, 46, 42), (160, 126, 96), (244, 236, 218), (206, 184, 156)
STAND = dict(chest=(12, 0, 15.5), rump=(-13, 0, 16.5), girth=(6, 6.6), head=(24, 0, 24), yaw=0., nod=0., haunch=0., tuck=0., blink=0., flat=0.,
             lf=(14, 3.6, 0), rf=(14, -3.6, 0), lh=(-15, 3.8, 0), rh=(-15, -3.8, 0),
             tail=((-19, 0, 18), (-26, 0, 16), (-33, 0, 15), (-40, 0, 16), (-46, 0, 18)))
UPRIGHT = {**STAND, 'chest': (3, 0, 24), 'rump': (-8, 0, 9), 'girth': (6, 7.4), 'head': (8, 0, 37), 'haunch': .7, 'lf': (9, 3, 14), 'rf': (9, -3, 15), 'lh': (0, 4.5, 0), 'rh': (0, -4.5, 0),
           'tail': ((-14, 0, 5), (-21, 0, 4), (-28, 0, 4), (-34, 0, 5), (-39, 0, 7))}
CURL = {**STAND, 'chest': (7, -2, 7.5), 'rump': (-7, -1, 8.5), 'girth': (6.8, 8), 'head': (13, 4, 8), 'yaw': 40., 'nod': -6., 'haunch': .7, 'tuck': 1., 'blink': 1.,
        'lf': (11, 2, 0), 'rf': (11, -3, 0), 'lh': (0, 6, 0), 'rh': (0, -6, 0),
        'tail': ((-13, 2, 5), (-12, 9, 4), (-5, 13, 3.6), (4, 13.5, 3.6), (12, 11.5, 3.6))}


# Moving, it rises off its belly a little, so the legs show their whole length.
WALKING = {**STAND, 'chest': (12, 0, 19), 'rump': (-13, 0, 20), 'head': (25, 0, 27.5)}
# Diagonal pairs: near hind with far fore, far hind with near fore.
TROT = {'lh': 0, 'rf': .03, 'rh': .5, 'lf': .53}
# Ground covered per cycle, in pixels: a planted paw sweeps 2 x reach while it bears weight.
# BeutezugScene advances the clips by distance with these, so the paws never skate.
STRIDES = {'walk': 2 * 9 / .6, 'trot': 2 * 11 / .44, 'run': 2 * 13 / .34}


class Marten(cat.Cat):
    iris, nose, size = (36, 24, 28), (74, 50, 48), 1.

    def parts(self, p):
        d = np.full((9, len(p)), 99.)
        chest, rump = self.girth
        trunk = blend(ellipsoid(p - self.chest, (chest * 1.25, chest * .95, chest * 1.05)), ellipsoid(p - self.rump, (rump * 1.25, rump * .95, rump)), 4)
        trunk = blend(trunk, cone(p, self.chest, self.rump, chest * .92, rump * .88), 3)
        for side in (-1, 1):
            if self.haunch > .05:
                trunk = np.minimum(trunk, ellipsoid(p - (self.rump + (2, side * 4, -2)), (7 * self.haunch + 1, 3.2, 6 * self.haunch + 1)))
        h = self.in_head(p)
        neck = cone(p, self.chest + (2, 0, 2), self.head + (-2, 0, -1), 5.2, 4.6)
        d[MUZZLE] = cone(h, np.array((3.5, 0, -1.4)), np.array((9.4, 0, -2.2)), 3.4, 1.7)
        for side in (-1, 1):
            d[EAR] = np.minimum(d[EAR], ellipsoid(h - (-1.6, side * 5, 5.2), (1.6, 2.9, 3.4)))
        radii = (2.6, 4, 4.8, 4.6, 2)
        for a, b, ra, rb in zip(self.tail, self.tail[1:], radii, radii[1:]):
            d[TAIL] = np.minimum(d[TAIL], cone(p, a, b, ra, rb))
        for part, (joints, r, foot) in self.limbs().items():
            for a, b, ra, rb in zip(joints, joints[1:], r, r[1:]):
                d[part] = np.minimum(d[part], cone(p, a, b, ra * .92, rb * .95))
            d[part] = np.minimum(d[part], ellipsoid(p - foot - (.8, 0, .2), (3.8, 2.5, 2)))
        d[TRUNK], d[HEAD] = blend(trunk, neck, 4), ellipsoid(h, (7, 6.6, 5.8))
        if hasattr(self, 'swing'):
            # The scruff stays between the jaws. Gravity and stride move the hindquarters
            # around this pivot. Rendering both animals together preserves occlusion.
            q = turn(h - (8, 0, -4.1), self.swing, 'pitch')
            body = ellipsoid(q - (0, 0, -4.4), (3.4, 3.2, 5.4))
            skull = ellipsoid(q - (2, 3, -1.7), (3, 3.1, 2.8))
            ear = ellipsoid(q - (3.8, 1, -.4), (1.1, 1.8, 1.9))
            tail = cone(q, np.array((0, 0, -8)), np.array((-2, -3, -12)), .85, .72)
            tail = np.minimum(tail, cone(q, np.array((-2, -3, -12)),
                                         np.array((-6 + self.flick, -6, -13.5)), .72, .44))
            for side in (-1, 1):
                tail = np.minimum(tail, cone(q, np.array((1, side * 2, -7)),
                                              np.array((3, side * 2.6, -10)), .82, .65))
            d = np.vstack((d, np.minimum(body, skull), ear, tail))
            self.mouse = q
        self.h = h
        return d

    def distance(self, p):
        d = self.parts(p)
        skin = blend(blend(d[TRUNK], d[HEAD], 3), d[MUZZLE], 1.5)
        for leg in LEGS:
            skin = blend(skin, d[leg], 2)
        skin = np.minimum(blend(skin, d[TAIL], 2), d[EAR])
        return np.minimum(skin, d[9:].min(axis=0)) if len(d) > 9 else skin

    def colours(self, p, part):
        h, c = self.h, np.full((len(p), 3), COAT, float)

        def paint(where, colour):
            c[where] = colour

        axis = self.chest - self.rump
        along = ((p - self.rump) @ axis) / (axis @ axis)
        above = p[:, 2] - (self.rump[2] + along * axis[2])
        paint((part == TRUNK) & (above > 2.5), BACK)
        paint((part == TRUNK) & (above < -3.5), UNDER)
        paint((part == HEAD) & (h[:, 2] > 3), BACK)
        # The bib runs from the throat to the forelegs and forks there.
        neck = (self.head - self.chest) / np.linalg.norm(self.head - self.chest)
        front = (p - self.chest) @ np.array((neck[2], neck[1], -neck[0]))
        side = np.abs(p[:, 1] - self.chest[1])
        throat = (part == TRUNK) & (front > 1.2) & (p[:, 0] > self.chest[0] - 1) & (p[:, 2] < self.head[2] + 1) & (side < 5.2) & (np.hypot(*(p - self.head).T[:2]) < 22)
        paint(throat & ~((p[:, 2] < self.chest[2] - 1) & (side < 1.4)), BIB)
        for fore in (LEFT_FORE, RIGHT_FORE):
            paint((part == fore) & (p[:, 2] > self.chest[2] - 5) & (p[:, 0] > self.chest[0] + 2), BIB)
        paint((part == HEAD) & (h[:, 2] < -3.2) & (h[:, 0] > -3), BIB)
        paint((part == MUZZLE) & (h[:, 2] < -2.6), BIB)
        paint((part == MUZZLE) & (h[:, 0] > 8.8), DARK)
        paint((part == EAR) & (h[:, 2] > 6.6), RIM)
        tail = np.linalg.norm(p - self.tail[0], axis=-1)
        paint((part == TAIL) & (tail > 5), BACK)
        paint((part == TAIL) & (tail > 20), DARK)
        for leg, (_, _, foot) in self.limbs().items():
            paint((part == leg) & (p[:, 2] < foot[2] + 7), DARK)
        if hasattr(self, 'swing'):
            x, y, z = self.mouse.T
            paint(part == 9, (163, 128, 95))
            paint((part == 9) & (x > 2.2) & (z < -3), (227, 205, 166))
            paint((part == 10) | (part == 11), (195, 139, 120))
            paint((part == 9) & (x > 3.1) & (y > 3.8) & (abs(z + 1.4) < .75), (39, 27, 24))
        return c


def leap():
    frames, ms = cat.leap()
    out = []
    for pose in frames:
        pose = {k: np.array(v, float) for k, v in pose.items()}
        for k in ('chest', 'rump', 'head'):
            pose[k][2] -= 6.5 if k != 'head' else 9.5
            pose[k][0] *= 1.06
        pose['girth'] = np.array(STAND['girth'])
        for k in ('lf', 'rf', 'lh', 'rh'):
            # In the air the feet follow the body down.
            pose[k][2] = max(0, pose[k][2] - 6)
            pose[k][1] *= .88
        pose['tail'] = pose['tail'] - (2, 0, 6.5)
        out.append(pose)
    return out, ms


def animations():
    def still(pose, i, n, yaw=0., blink=False):
        p = {k: np.array(v, float) for k, v in pose.items()}
        breath = .5 - .5 * np.cos(2 * np.pi * i / n)
        p['chest'] = p['chest'] + (0, 0, .4 * breath)
        p['head'] = p['head'] + (0, 0, .6 * breath)
        wave = np.arange(5) / 4
        p['tail'] = p['tail'] + np.stack((0 * wave, 2 * wave ** 2 * np.sin(2 * np.pi * i / n), 0 * wave), -1)
        p['yaw'], p['blink'] = np.array(float(yaw)), np.array(float(blink))
        return p

    # It looks about, then rises on its hind legs to see further.
    look = [still(STAND, 0, 12), still(STAND, 2, 12), between(STAND, UPRIGHT, .5), still(UPRIGHT, 0, 12), still(UPRIGHT, 3, 12, 28), still(UPRIGHT, 6, 12, 28, True),
            still(UPRIGHT, 8, 12, -28), still(UPRIGHT, 10, 12, -28), between(UPRIGHT, STAND, .5), still(STAND, 6, 12), still(STAND, 9, 12, blink=True), still(STAND, 10, 12)]
    down = [between({**STAND, 'blink': 0}, {**CURL, 'blink': 0}, t) for t in (.08, .2, .35, .5, .65, .78, .88, .95)] + [CURL, CURL]

    def asleep(b):
        p = {k: np.array(v, float) for k, v in CURL.items()}
        p['girth'] = p['girth'] * (1 + .05 * b)
        return p

    def carrying(gait, n):
        poses = []
        for i in range(n):
            t = 2 * np.pi * i / n
            if gait == 'wait':
                p = still(STAND, i, n, yaw=9 * np.sin(t), blink=i == 4)
                swing = 3 * np.sin(t)
            elif gait == 'run':
                p = moving(i / n, GALLOP, .34, 13, 7, bob=2.2, stand=STAND)
                p['head'][2] += 3
                swing = 14 * np.sin(t - .8) - 7
            else:
                p = moving(i / n, WALK, .62, 8, 4, stand=STAND)
                swing = 8 * np.sin(2 * t - .8) - 3
            p.update(swing=swing, flick=1.5 * np.sin(t - 1.2), nod=3.)
            poses.append(p)
        return poses

    return {
        'idle': (look, [420, 420, 90, 260, 300, 160, 360, 300, 90, 420, 120, 360]),
        'walk': ([moving(i / 16, WALK, .6, 9, 5, bob=.9, tail=1, stand=WALKING) for i in range(16)], [70] * 16),
        'trot': ([moving(i / 16, TROT, .44, 11, 6.5, bob=1.5, tail=1.8, stand=WALKING) for i in range(16)], [38] * 16),
        'run': ([moving(i / 10, GALLOP, .34, 13, 7, bob=2.6, stand=STAND) for i in range(10)], [44] * 10),
        'jump': leap(),
        'lie': (down, [80, 80, 80, 80, 90, 90, 100, 110, 130, 180]),
        'rest': ([asleep(b) for b in BREATHS], REST_MS),
        'carry': (carrying('walk', 12), [60] * 12),
        'carry_run': (carrying('run', 10), [44] * 10),
        'carry_wait': (carrying('wait', 8), [135] * 8),
    }


def build():
    atlas = empty('marten', 'characters/marten', W, H, ANCHOR, 1)
    clips = {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [Marten(pose).draw(v) for pose in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips
