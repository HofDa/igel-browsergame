"""The neighbour's cat: a grey tabby with white bib and paws, modelled from rounded solids like the birds."""
import numpy as np

from birds import blend, cone, ellipsoid, empty, turn
from common import VIEWS, drop_specks
from solid import render
from sleep import BREATHS, REST_MS

W, H, ANCHOR = 112, 88, (56, 74)
ELEVATION = np.radians(20)
TAU = 2 * np.pi
COAT, STRIPE, WHITE, PINK = (164, 146, 122), (102, 84, 72), (242, 232, 214), (214, 132, 122)
INK, IRIS, PUPIL = (40, 26, 34), (168, 190, 84), (20, 16, 22)
TRUNK, HEAD, EAR, TAIL, LEFT_FORE, RIGHT_FORE, LEFT_HIND, RIGHT_HIND, MUZZLE = range(9)
BIG = 1.16  # head size
LEGS = {LEFT_FORE: (1, True), RIGHT_FORE: (-1, True), LEFT_HIND: (1, False), RIGHT_HIND: (-1, False)}

STAND = dict(chest=(11, 0, 23), rump=(-12, 0, 23.5), girth=(7.6, 7.8), head=(22.5, 0, 36), yaw=0., nod=0., haunch=0., tuck=0., blink=0., flat=0.,
             lf=(12, 4, 0), rf=(12, -4, 0), lh=(-14, 4.2, 0), rh=(-14, -4.2, 0),
             tail=((-19, 0, 27), (-26, 0, 27), (-32, 0, 31), (-34, 0, 38), (-31, 0, 43)))
SIT = {**STAND, 'chest': (7, 0, 21), 'rump': (-7, 0, 10.5), 'girth': (7.4, 9.2), 'head': (13.5, 0, 36), 'haunch': 1.,
       'lf': (12, 3.2, 0), 'rf': (12, -3.2, 0), 'lh': (5, 7, 0), 'rh': (5, -7, 0),
       'tail': ((-15, 1, 4), (-18, 7, 2.2), (-11, 13.5, 2.2), (-1, 14.5, 2.2), (8, 12.5, 2.2))}
LOAF = {**STAND, 'chest': (9, 0, 9.5), 'rump': (-9, 0, 10.5), 'girth': (8.6, 10.2), 'head': (20.5, 0, 12.5), 'nod': -8., 'haunch': 1., 'tuck': 1., 'blink': 1.,
        'lf': (25, 4.2, 0), 'rf': (24, -4.2, 0), 'lh': (2, 9, 0), 'rh': (2, -9, 0),
        'tail': ((-18, 2, 5), (-19, 9, 2.4), (-11, 14.5, 2.4), (0, 15.5, 2.4), (10, 13.5, 2.4))}


def between(a, b, t):
    return {k: np.array(a[k], float) * (1 - t) + np.array(b[k], float) * t for k in a}


class Cat:
    iris, nose, size = IRIS, PINK, BIG
    frame, scale = (W, H, ANCHOR), 1.

    def __init__(self, pose):
        self.__dict__.update({k: np.array(v, float) for k, v in pose.items()})

    def limbs(self):
        if hasattr(self, '_limbs'):
            return self._limbs
        self._limbs = {}
        for part, (side, fore) in LEGS.items():
            foot = getattr(self, ('l' if side > 0 else 'r') + ('f' if fore else 'h')) + (0, 0, 1.6)
            if fore:
                top = self.chest + (1, side * 3.6, -2)
                mid = (top + foot) / 2 + (-2.2 * (1 - self.tuck), 0, 1)
                joints, radii = [top, mid, foot + (-.6, 0, 1.5)], (4, 2.8, 2.2)
            else:
                top = self.rump + (0, side * 4, -1)
                free = 1 - self.haunch
                knee = top * .55 + foot * .45 + (5.5 * free, 0, 1.5)
                hock = top * .2 + foot * .8 + (-4.5 * free, 0, 2.6)
                joints, radii = [top, knee, hock, foot + (-.6, 0, 1.2)], (5, 3.8, 2.4, 2.1)
            self._limbs[part] = joints, radii, foot
        return self._limbs

    def in_head(self, p):
        return turn(turn(p - self.head, -float(self.yaw), 'yaw'), -float(self.nod), 'pitch') / self.size

    def parts(self, p):
        d = np.full((9, len(p)), 99.)
        chest, rump = self.girth
        trunk = blend(ellipsoid(p - self.chest, (chest * 1.25, chest * .92, chest * 1.1)), ellipsoid(p - self.rump, (rump * 1.2, rump * .95, rump * 1.05)), 4)
        trunk = blend(trunk, cone(p, self.chest - (0, 0, .5), self.rump, chest * .92, rump * .9), 3)
        if self.haunch > .05:
            for side in (-1, 1):
                thigh = p - (self.rump + (2.5, side * 5.2, -3.5))
                trunk = np.minimum(trunk, ellipsoid(thigh, (8 * self.haunch + 1, 3.8, 7 * self.haunch + 1)))
        h = self.in_head(p)
        skull = ellipsoid(h, (7.2, 8, 6.9))
        d[MUZZLE] = ellipsoid(h - (5.6, 0, -2.4), (3.4, 4, 2.7))
        neck = cone(p, self.chest + (3, 0, 3), self.head + (-2, 0, -2), 6.2, 5.2)
        q = h
        for side in (-1, 1):
            d[EAR] = np.minimum(d[EAR], cone(q * (.8, 1.1, 1), np.array((-.8, side * 4.8, 4)), np.array((-1.6, side * (6.6 + 2.2 * self.flat), 12.4 - 3.6 * self.flat)), 3.1, .3))
        for a, b, i in zip(self.tail, self.tail[1:], range(9)):
            d[TAIL] = np.minimum(d[TAIL], cone(p, a, b, 2.5 - .18 * i, 2.5 - .18 * (i + 1)))
        for part, (joints, radii, foot) in self.limbs().items():
            for a, b, ra, rb in zip(joints, joints[1:], radii, radii[1:]):
                d[part] = np.minimum(d[part], cone(p, a, b, ra, rb))
            d[part] = np.minimum(d[part], ellipsoid(p - foot - (.8, 0, .2), (3.6, 2.5, 2)))
        d[TRUNK], d[HEAD] = blend(trunk, neck, 4), skull
        d[[HEAD, MUZZLE, EAR]] *= BIG
        self.h = h
        return d

    def distance(self, p):
        d = self.parts(p)
        skin = blend(d[TRUNK], d[HEAD], 2.5)
        for leg in LEGS:
            skin = blend(skin, d[leg], 2)
        return np.minimum(blend(skin, d[MUZZLE], 1), np.minimum(d[EAR], d[TAIL]))

    def colours(self, p, part):
        h = self.h
        c = np.full((len(p), 3), COAT, float)

        def paint(where, colour):
            c[where] = colour

        axis = self.chest - self.rump
        along = ((p - self.rump) @ axis) / (axis @ axis)
        above = p[:, 2] - (self.rump[2] + along * axis[2])
        trunk = part == TRUNK
        paint(trunk & (np.sin(along * 23 + above * .16) > .5) & (above > -2), STRIPE)
        paint(trunk & (np.abs(p[:, 1]) < 1.6) & (above > 3), STRIPE)
        paint(trunk & (above < -4.5), (206, 190, 164))
        paint(trunk & (along > .95) & (np.abs(p[:, 1]) < 5) & (p[:, 0] > self.chest[0] + 4) & (p[:, 2] < self.head[2] - 3), WHITE)
        head = part == HEAD
        paint(head & (np.sin(h[:, 1] * 1.55 + 1.57) > .4) & (h[:, 2] > 3), STRIPE)
        paint(head & (np.abs(h[:, 1]) > 5) & (np.sin(h[:, 2] * 1.7 + h[:, 0] * .3) > .5) & (h[:, 2] < 2), STRIPE)
        paint((head & (h[:, 2] < -2.6) & (h[:, 0] > 0)) | (part == MUZZLE), WHITE)
        paint((part == MUZZLE) & (np.abs(h[:, 1]) < 1.2) & (h[:, 2] > -2.2) & (h[:, 0] > 7), PINK)
        paint((part == EAR) & (h[:, 0] > -.6) & (h[:, 2] > 5.5) & (h[:, 2] < 10.5), (206, 150, 134))
        paint((part == EAR) & (h[:, 2] >= 10.5), STRIPE)
        seg = np.stack([np.linalg.norm(p - t, axis=-1) for t in self.tail]).argmin(0)
        reach = np.linalg.norm(p - self.tail[0], axis=-1)
        paint((part == TAIL) & (np.sin(reach * 1.05) > .25), STRIPE)
        paint((part == TAIL) & (seg == len(self.tail) - 1), STRIPE)
        for leg, (_, _, foot) in self.limbs().items():
            on = part == leg
            paint(on & (np.sin(p[:, 2] * 1.1) > .6) & (p[:, 2] > 7) & (p[:, 2] < 19), STRIPE)
            paint(on & (p[:, 2] < foot[2] + 3.4), WHITE)
        return c

    def draw(self, view):
        w, h, anchor = self.frame
        out, project, f, left, se, ce = render(self, view, (w, h), anchor, ELEVATION, INK, 70 * self.scale, 2.6, self.scale)
        full = out[..., 3] > 127
        full &= ~(out[..., :3] == INK).all(-1)

        def face(q):
            return turn(turn(np.array(q, float), float(self.nod), 'pitch'), float(self.yaw), 'yaw')

        def toward(q):
            n = q[0] * f + q[1] * left
            return (n[1] * ce + q[2] * se) / np.linalg.norm(q)

        for side in (-1, 1):
            q = face((5.7, side * 4, 1.3))
            if toward(q) < .2:
                continue
            ex, ey, _ = project(q * self.size + self.head)
            ex, ey = int(round(ex)), int(round(ey))
            if not full[ey, ex]:
                continue
            if self.blink > .5:
                for k, down in ((-1, 0), (0, 1), (1, 1), (2, 0)):
                    if full[ey + down, ex + k]:
                        out[ey + down, ex + k] = (*INK, 255)
                continue
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if full[ey + dy, ex + dx]:
                        out[ey + dy, ex + dx] = (*(PUPIL if dy == -1 or dx == 0 else self.iris), 255)
            out[ey - 1, ex - 1] = (250, 248, 240, 255) if full[ey - 1, ex - 1] else out[ey - 1, ex - 1]
        q = face((8.6, 0, -1.4))
        if toward(q) > .1:
            nx, ny, _ = project(q * self.size + self.head)
            nx, ny = int(round(nx)), int(round(ny))
            if full[ny, nx]:
                out[ny, nx] = (*self.nose, 255)
                if full[ny + 1, nx]:
                    out[ny + 1, nx] = (*INK, 255)
        return drop_specks(out, 8)


def step(f, start, duty, reach, lift):
    f = (f - start) % 1
    if f < duty:
        return reach * (1 - 2 * f / duty), 0.
    t = (f - duty) / (1 - duty)
    return -reach * np.cos(np.pi * t), lift * np.sin(np.pi * t)


WALK = {'lh': 0, 'lf': .25, 'rh': .5, 'rf': .75}
GALLOP = {'lh': 0, 'rh': .1, 'lf': .46, 'rf': .58}


def moving(f, order, duty, reach, lift, crouch=0., bob=.7, low=0., tail=0., stand=STAND):
    pose = {k: np.array(v, float) for k, v in stand.items()}
    gallop = order is GALLOP
    for leg, start in order.items():
        along, up = step(f, start, duty, reach, lift)
        pose[leg] = pose[leg] + (along, 0, up)
    sway = np.cos(2 * TAU * f)
    for k, phase in (('chest', .9), ('rump', 0)):
        pose[k] = pose[k] + (0, 0, -crouch - (bob * np.sin(TAU * f + (2.6 if k == 'chest' else 0)) if gallop else bob * np.cos(2 * TAU * f - phase)))
        if gallop:
            pose[k] = pose[k] + ((1 if k == 'chest' else -1) * 2.2 * np.sin(TAU * (f - .1)), 0, 1.5)
    pose['head'] = pose['head'] + (3 * low + (2 if gallop else 0), 0, -crouch - 9 * low - (4 if gallop else 0) + .6 * sway + (pose['chest'][2] + crouch - stand['chest'][2]) * .6)
    pose['flat'] = np.array(.5 if low else 0.)
    line = np.array(stand['tail'])
    if stand is STAND and (gallop or low):
        # Carried low behind when hunting or running.
        line = np.array(((-19, 0, 26), (-26, 0, 25), (-33, 0, 24.5), (-40, 0, 25), (-46, 0, 27.5)))
        line = line if gallop else line * (1, 1, .62)
    wave = np.arange(5) / 4
    line = line + np.stack((0 * wave, (1.4 + tail) * wave * np.sin(TAU * f - 2 * wave), .6 * wave * np.sin(2 * TAU * f)), -1)
    pose['tail'] = line - (0, 0, 0 if low else crouch * .7)
    return pose


def leap():
    """Crouch, spring off the hind legs, stretch, tuck, and land on the forepaws first."""
    def key(chest, rump, head, lf, lh, tail, flat=0., spread=1.4):
        (hx, hz), (fx, fz), (bx, bz) = head, lf, lh
        line = [(-19 + (rump[0] + 12), 0, rump[1] + 3)]
        for angle in tail:
            x, _, z = line[-1]
            line.append((x - 6.6 * np.cos(np.radians(angle)), 0, z + 6.6 * np.sin(np.radians(angle))))
        return {**STAND, 'chest': (chest[0], 0, chest[1]), 'rump': (rump[0], 0, rump[1]), 'head': (hx, 0, hz), 'flat': flat,
                'lf': (fx, 4, fz), 'rf': (fx - spread, -4, fz), 'lh': (bx, 4.2, bz), 'rh': (bx - spread, -4.2, bz), 'tail': tuple(line)}

    stand = {**STAND}
    crouch = key((9, 15), (-12, 14), (21, 24), (13, 0), (-9, 0), (-10, 5, 20, 30), .4, 0)
    twitch = {**crouch, 'rump': (-12, 0, 15.5), 'tail': crouch['tail'][:3] + tuple((x, 4, z) for x, _, z in crouch['tail'][3:])}
    launch = key((12, 33), (-10, 22), (21, 47), (21, 27), (-19, 1), (-25, -15, 0, 10), .2)
    stretch = key((13, 42), (-11, 37), (25, 53), (29, 37), (-30, 28), (0, 0, 10, 20))
    apex = key((11, 45), (-11, 46), (23, 55), (19, 33), (-12, 31), (20, 25, 30, 20))
    descend = key((11, 37), (-10, 45), (23, 45), (23, 20), (-19, 33), (5, 10, 15, 15))
    touch = key((10, 20), (-10, 31), (22, 29), (16, 0), (-17, 18), (55, 60, 50, 40), .3)
    landed = key((9, 16), (-11, 17), (21, 27), (14, 0), (-7, 0), (30, 40, 50, 60), .2, 0)
    path = [stand, between(stand, crouch, .6), crouch, twitch, crouch, launch, stretch, between(stretch, apex, .6), apex, descend, touch, between(touch, landed, .75),
            landed, between(landed, stand, .6)]
    return path, [60, 60, 110, 110, 120, 55, 60, 60, 60, 60, 60, 60, 90, 80]


def animations():
    def still(pose, i, n, blink=-1, sway=1., yaw=0.):
        f = i / n
        p = {k: np.array(v, float) for k, v in pose.items()}
        breath = .5 - .5 * np.cos(TAU * f)
        p['girth'] = p['girth'] * (1 + .02 * breath)
        p['chest'] = p['chest'] + (0, 0, .4 * breath)
        p['head'] = p['head'] + (0, 0, .6 * breath)
        wave = np.arange(5) / 4
        p['tail'] = p['tail'] + np.stack((0 * wave, 3 * sway * wave ** 2 * np.sin(TAU * f), .0 * wave), -1) - np.array((0, 0, 0))
        p['blink'] = np.array(1. if i == blink else 0.)
        p['yaw'] = np.array(yaw)
        return p

    down = [between(STAND, SIT, t) for t in (.12, .35, .65, .9, 1)] + [between({**SIT, 'blink': 0}, {**LOAF, 'blink': 0}, t) for t in (.2, .5, .8, .95)] + [LOAF]

    def asleep(b):
        p = {k: np.array(v, float) for k, v in LOAF.items()}
        p['girth'] = p['girth'] * (1 + .045 * b)
        p['head'] = p['head'] + (0, 0, .5 * b)
        return p

    return {
        'idle': ([still(STAND, i, 10, blink=7, yaw=(0, 0, 0, 18, 18, 18, 0, 0, 0, 0)[i]) for i in range(10)], [170] * 10),
        'walk': ([moving(i / 12, WALK, .62, 8, 4) for i in range(12)], [66] * 12),
        'run': ([moving(i / 10, GALLOP, .36, 13, 7, bob=2.2, crouch=2) for i in range(10)], [46] * 10),
        'stalk': ([moving(i / 12, WALK, .68, 7, 3, crouch=7, bob=.4, low=1, tail=1.5) for i in range(12)], [105] * 12),
        'jump': leap(),
        'sit': ([still(SIT, i, 10, blink=4, sway=.25, yaw=(0, 0, 0, 0, 0, -16, -16, -16, 0, 0)[i]) for i in range(10)], [190] * 10),
        'lie': (down, [90, 90, 90, 100, 160, 100, 100, 110, 130, 180]),
        'rest': ([asleep(b) for b in BREATHS], REST_MS),
    }


def build():
    atlas = empty('cat', 'characters/cat', W, H, ANCHOR, 1)
    clips = {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [Cat(pose).draw(v) for pose in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips
