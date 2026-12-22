"""Wild boar (Sau'l Goodman) and roe deer (Rehhanna): the two big hoofed animals on the way.

The boar is a wedge on short legs: deep chest, long snout with a disc, small eyes, a bristle mane
and little tusks. The roe doe is all legs and ears: grey-brown winter coat, a white rump patch,
white throat patches, a black nose and big dark eyes. Drawn at world resolution like the fox.

Run: uv run --with numpy --with pillow --with scipy python tools/animation/ungulates.py
"""
import numpy as np

import cat
from birds import blend, cone, ellipsoid, empty, turn
from cat import EAR, HEAD, LEGS, MUZZLE, TAIL, TRUNK, WALK, between, moving
from common import VIEWS, drop_specks
from solid import render

TAU = 2 * np.pi
TUSK = 9
INK = (34, 24, 30)
TROT = {'lh': 0, 'rf': .02, 'rh': .5, 'lf': .52}
BASE = dict(yaw=0., nod=0., haunch=0., tuck=0., blink=0., flat=0., ear=0.)


def numeric(pose):
    return {k: np.array(v, float) for k, v in pose.items()}


class Hoofed(cat.Cat):
    size = 1.
    eye = (3.5, 4.4, 2.2)  # head frame
    nose_at = None
    eye_big = False
    fore_r, hind_r = (4, 2.4, 1.7, 1.4), (5, 3.4, 1.8, 1.4)
    hoof_r = (1.8, 1.4, 1.4)

    def limbs(self):
        if hasattr(self, '_limbs'):
            return self._limbs
        self._limbs = {}
        for part, (side, fore) in LEGS.items():
            foot = getattr(self, ('l' if side > 0 else 'r') + ('f' if fore else 'h')) + (0, 0, 1.2)
            if fore:
                top = self.chest + (1.5, side * self.girth[0] * .48, -self.girth[0] * .35)
                length = top[2] - foot[2]
                elbow = top + (-.06 * length, 0, -.3 * length)
                knee = foot + (.03 * length, 0, .36 * length)
                joints, radii = [top, elbow, knee, foot], self.fore_r
            else:
                top = self.rump + (0, side * self.girth[1] * .5, -self.girth[1] * .2)
                length = top[2] - foot[2]
                stifle = top + (.2 * length, 0, -.34 * length)
                hock = foot + (-.07 * length, 0, 0)
                hock[2] = foot[2] + .34 * length
                joints, radii = [top, stifle, hock, foot], self.hind_r
            self._limbs[part] = joints, radii, foot
        return self._limbs

    def trunk(self, p):
        chest, rump = self.girth
        t = blend(ellipsoid(p - self.chest, (chest * 1.25, chest * .85, chest)), ellipsoid(p - self.rump, (rump * 1.2, rump * .9, rump)), 5)
        return blend(t, cone(p, self.chest, self.rump, chest * .88, rump * .9), 4)

    def parts(self, p):
        d = np.full((10, len(p)), 99.)
        h = self.in_head(p)
        self.h = h
        self.head_parts(h, d)
        d[TRUNK] = blend(self.trunk(p), self.neck(p), 3.5)
        for a, b, ra, rb in zip(self.tail, self.tail[1:], self.tail_r, self.tail_r[1:]):
            d[TAIL] = np.minimum(d[TAIL], cone(p, a, b, ra, rb))
        for part, (joints, r, foot) in self.limbs().items():
            for a, b, ra, rb in zip(joints, joints[1:], r, r[1:]):
                d[part] = np.minimum(d[part], cone(p, a, b, ra, rb))
            d[part] = np.minimum(d[part], ellipsoid(p - foot - (.7, 0, -.4), self.hoof_r))
        return d

    def distance(self, p):
        d = self.parts(p)
        skin = blend(blend(d[TRUNK], d[HEAD], 2.5), d[MUZZLE], 1.5)
        for leg in LEGS:
            skin = blend(skin, d[leg], 1.4)
        return np.minimum(np.minimum(skin, d[TAIL]), np.minimum(d[EAR], d[TUSK]))

    def body_frame(self, p):
        axis = self.chest - self.rump
        along = ((p - self.rump) @ axis) / (axis @ axis)
        above = p[:, 2] - (self.rump[2] + along * axis[2])
        return along, above

    def draw(self, view):
        w, h, anchor = self.frame
        out, project, f, left, se, ce = render(self, view, (w, h), anchor, cat.ELEVATION, INK, 70 * self.scale, 2.6, self.scale)
        full = (out[..., 3] > 127) & ~(out[..., :3] == INK).all(-1)

        def face(q):
            return turn(turn(np.array(q, float), float(self.nod), 'pitch'), float(self.yaw), 'yaw')

        def toward(q):
            n = q[0] * f + q[1] * left
            return (n[1] * ce + q[2] * se) / np.linalg.norm(q)

        def put(x, y, colour):
            if 0 <= y < h and 0 <= x < w and full[y, x]:
                out[y, x] = (*colour, 255)

        for side in (-1, 1):
            q = face((self.eye[0], side * self.eye[1], self.eye[2]))
            if toward(q) < .15:
                continue
            ex, ey, _ = project(q * self.size + self.head)
            ex, ey = int(round(ex)), int(round(ey))
            if not full[ey, ex]:
                continue
            if self.blink > .5:
                for k in (-1, 0, 1):
                    put(ex + k, ey, INK)
                continue
            put(ex, ey, (18, 12, 14))
            if self.eye_big:
                for dx, dy in ((-1, 0), (1, 0), (0, 1), (-1, 1), (0, -1)):
                    put(ex + dx, ey + dy, (30, 20, 22))
                put(ex - 1, ey - 1, (238, 232, 222))
            else:
                put(ex - 1, ey, (30, 20, 22))
                put(ex, ey + 1, (30, 20, 22))
                put(ex - 1, ey - 1, (226, 206, 178))
        if self.nose_at is not None:
            q = face(self.nose_at)
            if toward(q) > .05:
                nx, ny, _ = project(q * self.size + self.head)
                nx, ny = int(round(nx)), int(round(ny))
                for dx, dy in ((0, 0), (1, 0), (0, 1)):
                    put(nx + dx, ny + dy, (22, 18, 20))
        return drop_specks(out, 8)


class Boar(Hoofed):
    """Sau'l Goodman: a Keiler in his winter bristles."""
    scale = 1.62
    size = 1.08
    frame = 176, 128, (88, 104)
    eye = (2.6, 4.2, 2.4)
    fore_r, hind_r = (4.2, 2.7, 2, 1.7), (5.8, 3.6, 2.1, 1.7)
    hoof_r = (1.9, 1.5, 1.4)
    tail_r = (1, .8, .7, .7, 1.4)
    coat, back, dark, tip = (116, 96, 78), (88, 70, 58), (54, 43, 39), (176, 152, 122)
    disc, ivory, cheek = (138, 104, 94), (244, 236, 214), (158, 138, 114)

    def neck(self, p):
        return cone(p, self.chest + (3, 0, 1), self.head + (-3, 0, 0), self.girth[0] * .92, 6.2)

    def trunk(self, p):
        t = super().trunk(p)
        # The mane: a ridge of long bristles from the nape to the middle of the back.
        crest = cone(p, self.chest + (5, 0, self.girth[0] * .78), self.rump + (7, 0, self.girth[1] * .74), 2.9, 1.5)
        crest += .7 * np.maximum(0, np.sin(p[:, 0] * 2.3 + p[:, 1] * 1.7))
        return blend(t, crest, 2)

    def head_parts(self, h, d):
        # A long wedge: high at the brow, running down into the snout.
        d[HEAD] = blend(ellipsoid(h, (7.6, 5.2, 6.8)), cone(h, np.array((0, 0, 2.6)), np.array((7, 0, -1)), 4.4, 3.6), 2)
        snout = cone(h, np.array((4, 0, -1)), np.array((14, 0, -3.8)), 4.2, 2.8)
        d[MUZZLE] = blend(snout, ellipsoid(h - (14.2, 0, -3.9), (1.3, 3, 2.8)), 1)
        lay = float(self.ear)
        for side in (-1, 1):
            base = np.array((-3, side * 3.4, 5.2))
            tip = np.array((-3.2 - 2.5 * lay, side * (5.8 + 1.5 * lay), 11.5 - 2 * lay))
            d[EAR] = np.minimum(d[EAR], cone(h * (1, 1, 1), base, tip, 2.6, .5))
            d[TUSK] = np.minimum(d[TUSK], cone(h, np.array((10.5, side * 2.4, -5.4)), np.array((12.2, side * 4, -1.6)), 1, .4))

    def colours(self, p, part):
        h, c = self.h, np.full((len(p), 3), self.coat, float)
        along, above = self.body_frame(p)
        trunk = part == TRUNK
        # Grizzled bristles: pale tips over a near black underfur.
        # Bristles hang down: wavy vertical streaks rather than spots.
        noise = np.sin(p[:, 0] * 2.7 + 1.6 * np.sin(p[:, 2] * .8 + p[:, 1] * 1.3)) * (.6 + .4 * np.sin(p[:, 2] * 1.9 + p[:, 0] * .4))
        c[trunk & (above > self.girth[1] * .45)] = self.back
        c[trunk & (above < -self.girth[1] * .62)] = self.back
        c[part == HEAD] = self.coat
        fur = trunk | (part == HEAD)
        mix = np.clip(noise * .55, 0, .42)[:, None] * fur[:, None]
        c = c * (1 - mix) + np.array(self.tip) * mix
        # The mane: near black bristles from the brow to the loins.
        c[trunk & (above > self.girth[1] * .8) & (np.abs(p[:, 1]) < 3.4 + .8 * noise)] = self.dark
        c[(part == HEAD) & (h[:, 2] > 4.6) & (h[:, 0] < 1.5) & (np.abs(h[:, 1]) < 1.6 + .5 * noise)] = self.dark
        # Grey whiskers on the cheek, a dark eye patch, the bare disc at the end of the snout.
        c[(part == HEAD) & (h[:, 2] < .6) & (h[:, 0] > -3)] = self.cheek
        for side in (-1, 1):
            c[(part == HEAD) & (np.linalg.norm(h - (3, side * 4, 2.4), axis=-1) < 1.3)] = self.dark
        c[part == MUZZLE] = self.coat
        c[(part == MUZZLE) & (h[:, 2] > -1.2 - .22 * (h[:, 0] - 6))] = self.back
        c[(part == MUZZLE) & (h[:, 0] > 14)] = self.disc
        c[part == EAR] = self.back
        c[(part == EAR) & (h[:, 0] > -2.2) & (h[:, 2] < 10)] = (138, 108, 94)
        c[part == TUSK] = self.ivory
        c[part == TAIL] = self.dark
        for leg, (_, _, foot) in self.limbs().items():
            c[(part == leg) & (p[:, 2] < foot[2] + 11)] = self.back
            c[(part == leg) & (p[:, 2] < foot[2] + 7)] = self.dark
            c[(part == leg) & (p[:, 2] < foot[2] + .8)] = (24, 20, 20)
        return c


class Roe(Hoofed):
    """Rehhanna: a roe doe in her grey winter coat."""
    scale = 1.86
    frame = 160, 168, (80, 150)
    size = 1.14
    eye = (1.8, 3.2, 1.2)
    eye_big = True
    nose_at = (7.9, 0, -2.4)
    fore_r, hind_r = (3.8, 2.1, 1.3, 1.15), (5.4, 3, 1.45, 1.15)
    hoof_r = (1.7, 1.2, 1.2)
    tail_r = (1, 1, 1, 1, 1)
    coat, back, belly, leg = (162, 130, 98), (130, 102, 78), (214, 194, 164), (178, 138, 98)
    white, black = (240, 236, 226), (24, 20, 20)

    def neck(self, p):
        return cone(p, self.chest + (2.5, 0, 2), self.head + (-2, 0, -1.6), 5.4, 3.3)

    def head_parts(self, h, d):
        d[HEAD] = ellipsoid(h, (4.8, 3.4, 3.8))
        d[MUZZLE] = cone(h, np.array((2.4, 0, -1)), np.array((7.6, 0, -2.4)), 2.8, 1.7)
        lay = float(self.ear)
        for side in (-1, 1):
            # Big spoon ears, turned out a little; `ear` > 0 swings them back to listen behind.
            base = np.array((-1.6, side * 2.2, 2.8))
            tip = np.array((-2.6 - 3 * lay, side * (5.6 - 1.2 * lay), 8 - .6 * lay))
            # Flattened front to back: a broad spoon, not a spike.
            d[EAR] = np.minimum(d[EAR], cone(h * (1.5, 1, 1), base * (1.5, 1, 1), tip * (1.5, 1, 1), 2.2, .9) / 1.2)

    def colours(self, p, part):
        h, c = self.h, np.full((len(p), 3), self.coat, float)
        along, above = self.body_frame(p)
        trunk = part == TRUNK
        noise = np.sin(p[:, 0] * 1.6 + p[:, 2] * 1.1) * np.sin(p[:, 1] * 1.4 - p[:, 2] * 1.3 + .9)
        c[trunk & (above > self.girth[1] * .5)] = self.back
        mix = np.clip(noise * .4, 0, .25)[:, None] * trunk[:, None]
        c = c * (1 - mix) + np.array(self.back) * mix
        c[trunk & (above < -self.girth[0] * .6)] = self.belly
        # The Spiegel: a white kidney on the rump, a tuft below it (the doe's „Schürze“).
        rear = p[:, 0] - self.rump[0]
        c[trunk & (rear < -self.girth[1] * .8) & (above > -self.girth[1] * .8) & (above < self.girth[1] * .5)] = self.white
        c[part == TAIL] = self.white
        # Winter coat: two white patches on the throat.
        neck_front = trunk & (p[:, 0] > self.chest[0] + 3) & (p[:, 2] > self.chest[2] + 2)
        throat = (np.abs(p[:, 2] - (self.chest[2] + 6)) < 1.2) | (np.abs(p[:, 2] - (self.chest[2] + 11)) < 1)
        c[neck_front & (self.head[2] > self.chest[2] + 4) & throat & (np.abs(p[:, 1]) < 2.2) & (p[:, 0] > self.chest[0] + 5)] = self.white
        c[part == HEAD] = self.coat
        c[(part == HEAD) & (h[:, 2] > 1.6)] = self.back
        c[part == MUZZLE] = self.coat
        c[(part == MUZZLE) & (h[:, 2] < -3)] = self.white
        c[(part == MUZZLE) & (h[:, 0] > 8)] = self.black
        c[(part == MUZZLE) & (h[:, 0] > 5.6) & (h[:, 0] <= 8) & (h[:, 2] > -2.6)] = self.white
        # Pale lashes of fur round the eye, a darker bridge of the nose
        for side in (-1, 1):
            c[(part == HEAD) & (np.linalg.norm(h - (2, side * 3.2, 1.2), axis=-1) < 2)] = self.belly
        c[(part == MUZZLE) & (h[:, 2] > -.6 - .3 * (h[:, 0] - 3)) & (np.abs(h[:, 1]) < 1.6) & (h[:, 0] < 5.6)] = self.back
        c[part == EAR] = self.coat
        c[(part == EAR) & (h[:, 0] > -1.7) & (np.abs(h[:, 1]) > 2.4) & (h[:, 2] < 7.2)] = (226, 206, 184)
        c[(part == EAR) & (h[:, 2] > 7.9)] = (66, 52, 44)
        for leg, (_, _, foot) in self.limbs().items():
            c[part == leg] = self.leg
            c[(part == leg) & (p[:, 2] > foot[2] + 16)] = self.coat
            c[(part == leg) & (p[:, 2] < foot[2] + .7)] = self.black
        return c


# --- boar poses ---
B_TAIL = ((-21, 0, 26), (-22.8, 0, 23), (-23.6, 0, 20), (-23.8, 0, 17.5), (-23.9, 0, 15))
B_STAND = {**BASE, 'chest': (9.5, 0, 24), 'rump': (-12, 0, 22), 'girth': (10.6, 8.4), 'head': (25, 0, 20), 'nod': -10.,
           'lf': (12, 4, 0), 'rf': (12, -4, 0), 'lh': (-14, 4.2, 0), 'rh': (-14, -4.2, 0), 'tail': B_TAIL}
B_ROOT = {**B_STAND, 'chest': (9.5, 0, 22), 'head': (25, 0, 13.5), 'nod': -26., 'ear': .3}
# --- roe poses ---
R_TAIL = ((-18, 0, 31), (-18.6, 0, 30), (-19, 0, 29), (-19.2, 0, 28.4), (-19.3, 0, 28))
R_STAND = {**BASE, 'chest': (8, 0, 28.5), 'rump': (-11, 0, 29.5), 'girth': (7.6, 7.6), 'head': (19.5, 0, 45), 'nod': -12.,
           'lf': (10, 3, 0), 'rf': (10, -3, 0), 'lh': (-12, 3.2, 0), 'rh': (-12, -3.2, 0), 'tail': R_TAIL}
R_GRAZE = {**R_STAND, 'chest': (8.5, 0, 26.5), 'head': (20.5, 0, 10.5), 'nod': -62., 'lf': (12, 3, 0), 'rf': (11, -3, 0)}


def alive(pose, f, yaw=0., nod=0., blink=0., ear=None, swish=0.):
    p = numeric(pose)
    breath = .5 - .5 * np.cos(TAU * f)
    p['girth'] = p['girth'] * (1 + .018 * breath)
    p['chest'] = p['chest'] + (0, 0, .35 * breath)
    p['head'] = p['head'] + (0, 0, .5 * breath)
    wave = np.arange(5) / 4
    p['tail'] = p['tail'] + np.stack((0 * wave, swish * wave ** 1.5 * np.sin(TAU * f * 2), 0 * wave), -1)
    p['yaw'], p['nod'], p['blink'] = np.array(float(yaw)), p['nod'] + nod, np.array(float(blink))
    if ear is not None:
        p['ear'] = np.array(float(ear))
    return p


def boar_clips():
    looks = ([alive(B_STAND, i / 10, yaw=y, nod=n, blink=b, ear=e, swish=s) for i, (y, n, b, e, s) in enumerate(
        ((0, 0, 0, 0, 2), (0, 0, 0, 0, 4), (0, 4, 0, .4, 3), (22, 4, 0, .2, 0), (22, 2, 1, .2, 0),
         (22, 0, 0, 0, 2), (0, -4, 0, 0, 4), (-18, 2, 0, .5, 3), (-18, 2, 0, .5, 0), (0, 0, 0, 0, 2)))],
             [260, 200, 240, 320, 110, 260, 220, 320, 260, 220])
    # Rooting: the snout shoves forward and up through the ground, a jerk, a chew, again.
    root = []
    for i, (push, lift, chew) in enumerate(((0, 0, 0), (2, -1, 0), (3.5, -1.6, 0), (2, 2.5, 0), (.5, 1, 1),
                                            (0, 0, 0), (2.5, -1.2, 0), (4, -1.8, 0), (2, 3, 0), (0, .5, 1))):
        p = alive(B_ROOT, i / 10, nod=lift * 3, swish=3)
        p['head'] = p['head'] + (push, 0, lift * .6)
        p['chest'] = p['chest'] + (push * .25, 0, 0)
        p['girth'] = p['girth'] * (1 + .02 * chew)
        root.append(p)
    trot = [moving(i / 10, TROT, .46, 7, 3.6, bob=1.2, stand=B_STAND) for i in range(10)]
    for p in trot:
        p['nod'] = np.array(-6.)
    return {'idle': looks, 'root': (root, [120, 90, 110, 90, 160, 120, 90, 110, 90, 200]), 'trot': (trot, [60] * 10)}


def roe_clips():
    looks = ([alive(R_STAND, i / 12, yaw=y, nod=n, blink=b, ear=e) for i, (y, n, b, e) in enumerate(
        ((0, 0, 0, 0), (0, 0, 0, .7), (0, 0, 0, 0), (26, 4, 0, 0), (26, 4, 1, 0), (26, 4, 0, .5),
         (0, 0, 0, 0), (-24, 2, 0, 0), (-24, 2, 0, .8), (-24, 2, 0, 0), (0, -6, 0, 0), (0, 0, 0, 0)))],
             [380, 140, 300, 380, 110, 300, 260, 380, 160, 300, 260, 300])
    head_up = alive(R_STAND, 0, nod=6)
    graze = [between(numeric(R_STAND), numeric(R_GRAZE), .5)]
    for i in range(6):
        p = alive(R_GRAZE, i / 6, nod=2 * (i % 2), ear=.6 * (i == 3))
        p['head'] = p['head'] + (.4 * (i % 2), 0, 0)
        graze.append(p)
    graze += [between(numeric(R_GRAZE), numeric(R_STAND), .5), head_up, alive(R_STAND, .5, ear=.6)]
    walk = [moving(i / 12, WALK, .64, 8, 5, bob=.7, stand=R_STAND) for i in range(12)]
    return {'idle': looks, 'graze': (graze, [200, 180, 180, 180, 180, 180, 180, 200, 420, 300]), 'walk': (walk, [80] * 12)}


KINDS = {'boar': (Boar, boar_clips), 'roe_deer': (Roe, roe_clips)}


def build():
    for name, (kind, clips_of) in KINDS.items():
        w, h, anchor = kind.frame
        atlas, clips = empty('ungulates', f'creatures/{name}', w, h, anchor, 1), {}
        for clip, (poses, ms) in clips_of().items():
            clips[clip] = {v: [kind(pose).draw(v) for pose in poses] for v in VIEWS}
            atlas.add_clip(clip, clips[clip], ms)
        yield atlas, clips


if __name__ == '__main__':
    for atlas, _ in build():
        atlas.save()
