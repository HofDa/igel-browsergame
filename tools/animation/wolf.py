"""European Alpine Wolf (Canis lupus italicus): tall, lean, grey winter ruff, dark dorsal saddle,
warm tawny flanks, pointed ears, bushy black-tipped tail, and piercing amber eyes.

Built with the exact 3D SDF cel-shaded pixel-art pipeline used by marten.py, cat.py, and ungulates.py.

Run: uv run --with numpy --with pillow --with scipy python tools/animation/wolf.py
"""
import numpy as np

import cat
from birds import blend, cone, ellipsoid, empty, turn
from cat import EAR, HEAD, LEFT_FORE, LEGS, MUZZLE, RIGHT_FORE, TAIL, TRUNK, WALK, moving
from common import VIEWS, drop_specks
from solid import render

W, H, ANCHOR = 160, 128, (80, 108)
TAU = 2 * np.pi
INK = (34, 24, 30)

# Authentic Italian / Alpine wolf winter palette
COAT = np.array((158, 148, 134), float)
SADDLE = np.array((98, 91, 88), float)
DARK = np.array((58, 52, 54), float)
TAWNY = np.array((180, 146, 108), float)
CREAM = np.array((232, 222, 204), float)
EAR_IN = np.array((204, 188, 168), float)
IRIS = (224, 174, 52)
PUPIL = (22, 18, 24)
NOSE = (36, 30, 34)

STAND = dict(
    chest=(12.5, 0, 26),
    rump=(-13, 0, 25.5),
    girth=(8, 6.9),
    head=(25, 0, 38),
    yaw=0.,
    nod=-2.,
    haunch=0.,
    tuck=0.,
    blink=0.,
    flat=0.,
    lf=(13.5, 4.0, 0),
    rf=(13.5, -4.0, 0),
    lh=(-14.5, 4.3, 0),
    rh=(-14.5, -4.3, 0),
    tail=((-19, 0, 26), (-24, 0, 22), (-27.5, 0, 17), (-30, 0, 12), (-32.5, 0, 8.5))
)

SIT = {
    **STAND,
    'chest': (8.5, 0, 25),
    'rump': (-7.5, 0, 11.5),
    'girth': (7.2, 7.6),
    'head': (16.5, 0, 39.5),
    'nod': 2.,
    'haunch': 1.,
    'lf': (13.5, 3.6, 0),
    'rf': (13.5, -3.6, 0),
    'lh': (3.5, 6.8, 0),
    'rh': (3.5, -6.8, 0),
    'tail': ((-14, 1, 6), (-19, 5, 4), (-25, 8.5, 3.2), (-30, 9.5, 3.2), (-34, 8, 3.5))
}


class Wolf(cat.Cat):
    iris, nose, size = IRIS, NOSE, 1.16
    frame, scale = (W, H, ANCHOR), 1.48

    def limbs(self):
        if hasattr(self, '_limbs'):
            return self._limbs
        self._limbs = {}
        for part, (side, fore) in LEGS.items():
            foot = getattr(self, ('l' if side > 0 else 'r') + ('f' if fore else 'h')) + (0, 0, 1.6)
            if fore:
                top = self.chest + (1.2, side * 3.8, -2.5)
                mid = top * .48 + foot * .52 + (-1.8, 0, 1.2)
                joints, radii = [top, mid, foot + (-.4, 0, 1.4)], (3.9, 2.5, 2.0)
            else:
                top = self.rump + (0, side * 4.0, -1.2)
                free = 1 - self.haunch
                knee = top * .56 + foot * .44 + (5.2 * free, 0, 1.5)
                hock = top * .22 + foot * .78 + (-4.4 * free, 0, 2.5)
                joints, radii = [top, knee, hock, foot + (-.4, 0, 1.2)], (4.8, 3.5, 2.2, 1.9)
            self._limbs[part] = joints, radii, foot
        return self._limbs

    def parts(self, p):
        d = np.full((9, len(p)), 99.)
        chest, rump = self.girth
        # Deep proud chest & thick winter ruff tapering to lean athletic loins
        trunk = blend(
            ellipsoid(p - self.chest, (chest * 1.32, chest * .92, chest * 1.12)),
            ellipsoid(p - self.rump, (rump * 1.28, rump * .92, rump * 1.05)),
            4.5
        )
        trunk = blend(trunk, cone(p, self.chest, self.rump, chest * .92, rump * .88), 3.2)
        if self.haunch > .05:
            for side in (-1, 1):
                thigh = p - (self.rump + (2.5, side * 4.6, -2.5))
                trunk = np.minimum(trunk, ellipsoid(thigh, (7.5 * self.haunch + 1, 3.5, 6.8 * self.haunch + 1)))

        h = self.in_head(p)
        # Thick ruffed wolf neck bridging chest to skull
        neck = cone(p, self.chest + (3.2, 0, 3.2), self.head + (-2.4, 0, -1.6), 7.4, 6)
        ruff = ellipsoid(p - (self.chest * .55 + self.head * .45 + (1.4, 0, -1.2)), (7, 7.6, 6.8))
        trunk = blend(trunk, blend(neck, ruff, 3.2), 3.5)

        skull = ellipsoid(h, (7.2, 6.8, 6.2))
        # Noble elongated wolf muzzle
        d[MUZZLE] = cone(h, np.array((4.0, 0, -1.2)), np.array((11.6, 0, -2.3)), 4, 2.3)
        for side in (-1, 1):
            # Upright triangular wolf ears
            ear = cone(
                h * (.85, 1.05, 1.0),
                np.array((-1.4, side * 4.2, 4)),
                np.array((-2.0, side * (6 + 1.4 * self.flat), 10.4 - 2.2 * self.flat)),
                2.9,
                .5
            )
            d[EAR] = np.minimum(d[EAR], ear)

        # Full bushy Alpine wolf tail
        radii = (2.6, 3.6, 4.0, 3.4, 1.4)
        for a, b, ra, rb in zip(self.tail, self.tail[1:], radii, radii[1:]):
            d[TAIL] = np.minimum(d[TAIL], cone(p, a, b, ra, rb))

        for part, (joints, radii, foot) in self.limbs().items():
            for a, b, ra, rb in zip(joints, joints[1:], radii, radii[1:]):
                d[part] = np.minimum(d[part], cone(p, a, b, ra, rb))
            d[part] = np.minimum(d[part], ellipsoid(p - foot - (.9, 0, .2), (3.5, 2.3, 1.9)))

        d[TRUNK], d[HEAD] = trunk, skull
        d[[HEAD, MUZZLE, EAR]] *= self.size
        self.h = h
        return d

    def distance(self, p):
        d = self.parts(p)
        skin = blend(blend(d[TRUNK], d[HEAD], 2.8), d[MUZZLE], 1.4)
        for leg in LEGS:
            skin = blend(skin, d[leg], 1.8)
        return np.minimum(blend(skin, d[TAIL], 2.0), d[EAR])

    def colours(self, p, part):
        h = self.h
        c = np.full((len(p), 3), COAT, float)

        # Subtle winter guard-hair grizzle along coat
        grizzle = np.sin(p[:, 0] * .95 + p[:, 2] * .6) * np.sin(p[:, 1] * 1.1 - p[:, 2] * .7 + .9)
        trunk = part == TRUNK
        mix_g = np.clip(grizzle[trunk, None] * .35 + .08, 0, .24)
        c[trunk] = c[trunk] * (1 - mix_g) + CREAM * mix_g

        axis = self.chest - self.rump
        along = ((p - self.rump) @ axis) / (axis @ axis)
        above = p[:, 2] - (self.rump[2] + along * axis[2])

        # The coat runs from a dark saddle over tawny flanks to a pale belly; the guard hairs fray each border.
        fray = 1.3 * np.sin(p[:, 0] * 1.9 + 1.2 * np.sin(p[:, 0] * .7)) + .5 * np.sin(p[:, 0] * 3.7 + 1)
        c[trunk & (above + fray < .6)] = COAT * .45 + TAWNY * .55
        c[trunk & (above + fray > 3.4)] = SADDLE
        c[trunk & (above + .8 * fray > 6.2)] = DARK
        c[trunk & (above + fray < -4.2)] = CREAM
        c[trunk & (p[:, 0] > self.chest[0] + 2.5) & (p[:, 2] + fray < self.head[2] - 5) & (np.abs(p[:, 1]) < 5.4)] = CREAM

        # Face: grey crown, a pale spot over each eye, white cheeks and lips, a dusky bridge down the nose
        head, muzzle = part == HEAD, part == MUZZLE
        side_of = np.abs(h[:, 1])
        c[head] = COAT
        c[head & (h[:, 2] > 3.4)] = SADDLE
        c[head & (h[:, 0] < -1.0) & (h[:, 2] > -1.0) & (h[:, 2] <= 3.4)] = TAWNY
        c[head & (h[:, 2] < .4) & (side_of > 2.4)] = CREAM
        c[head & (h[:, 2] < -2)] = CREAM
        c[head & (np.linalg.norm(h - np.stack((0 * side_of + 5.4, np.sign(h[:, 1]) * 2.8, 0 * side_of + 3.9), -1), axis=-1) < 1.5)] = CREAM
        c[muzzle] = CREAM
        c[muzzle & (h[:, 2] > -.6 - .16 * (h[:, 0] - 4)) & (side_of < 2.4)] = TAWNY * .5 + SADDLE * .5
        c[muzzle & (h[:, 0] > 11.6)] = DARK

        # Ears: tawny back, pale inner fur, dark rim at the tip
        c[part == EAR] = TAWNY * .7 + SADDLE * .3
        c[(part == EAR) & (h[:, 0] > -.9) & (h[:, 2] < 8.8)] = EAR_IN
        c[(part == EAR) & (h[:, 2] >= 9.4)] = DARK

        # Bushy tail: grey base, dark saddle top, charcoal tip
        reach = np.linalg.norm(p - self.tail[0], axis=-1)
        c[(part == TAIL) & (p[:, 0] < self.tail[2][0])] = SADDLE
        c[(part == TAIL) & (reach > 17)] = DARK

        # Slender cream-tawny legs with subtle dark front shin stripe (classic Italian wolf mark!)
        for leg, (_, _, foot) in self.limbs().items():
            on = part == leg
            c[on & (p[:, 2] < foot[2] + 14)] = TAWNY
            c[on & (p[:, 2] < foot[2] + 5)] = CREAM * .55 + TAWNY * .45
            if leg in (LEFT_FORE, RIGHT_FORE):
                c[on & (p[:, 0] > foot[0] + .9) & (np.abs(p[:, 1] - foot[1]) < 1) & (p[:, 2] > foot[2] + 6) & (p[:, 2] < foot[2] + 15)] = SADDLE
        return c

    def draw(self, view):
        w, h, anchor = self.frame
        out, project, f, left, se, ce = render(self, view, (w, h), anchor, cat.ELEVATION, INK, 82 * self.scale, 2.8, self.scale)
        full = (out[..., 3] > 127) & ~(out[..., :3] == INK).all(-1)

        def face(q):
            return turn(turn(np.array(q, float), float(self.nod), 'pitch'), float(self.yaw), 'yaw')

        def toward(q):
            n = q[0] * f + q[1] * left
            return (n[1] * ce + q[2] * se) / np.linalg.norm(q)

        # Piercing amber wolf eyes with crisp dark outline & specular glint
        for side in (-1, 1):
            q = face((5.8, side * 3.9, 1.7))
            if toward(q) < .18:
                continue
            ex, ey, _ = project(q * self.size + self.head)
            ex, ey = int(round(ex)), int(round(ey))
            if not (1 <= ey < h - 1 and 1 <= ex < w - 1) or not full[ey, ex]:
                continue
            if self.blink > .5:
                for k in (-1, 0, 1):
                    if full[ey, ex + k]:
                        out[ey, ex + k] = (*INK, 255)
                continue
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if 0 <= ey + dy < h and 0 <= ex + dx < w and full[ey + dy, ex + dx]:
                        out[ey + dy, ex + dx] = (*(PUPIL if (dx == 0 and dy == 0) or dy == -1 else self.iris), 255)
            if full[ey - 1, ex - 1]:
                out[ey - 1, ex - 1] = (252, 248, 236, 255)

        # Crisp dark wolf nose at muzzle tip
        q = face((12.6, 0, -1.6))
        if toward(q) > .08:
            nx, ny, _ = project(q * self.size + self.head)
            nx, ny = int(round(nx)), int(round(ny))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if 0 <= ny + dy < h and 0 <= nx + dx < w and full[ny + dy, nx + dx] and abs(dx) + abs(dy) <= 1:
                        out[ny + dy, nx + dx] = (*self.nose, 255)
        return drop_specks(out, 8)


def animations():
    def still(pose, i, n, blink=-1, yaw=0., sway=1.):
        f = i / n
        p = {k: np.array(v, float) for k, v in pose.items()}
        breath = .5 - .5 * np.cos(TAU * f)
        p['girth'] = p['girth'] * (1 + .022 * breath)
        p['chest'] = p['chest'] + (0, 0, .4 * breath)
        p['head'] = p['head'] + (0, 0, .55 * breath)
        wave = np.arange(5) / 4
        p['tail'] = p['tail'] + np.stack((0 * wave, 2.6 * sway * wave ** 2 * np.sin(TAU * f), .4 * wave * np.sin(2 * TAU * f)), -1)
        p['blink'] = np.array(1. if i == blink else 0.)
        p['yaw'] = np.array(yaw)
        return p

    yaws = (0, 0, 16, 20, 16, 0, 0, -16, -18, 0)
    return {
        'idle': ([still(STAND, i, 10, blink=6, yaw=yaws[i]) for i in range(10)], [185] * 10),
        'walk': ([moving(i / 12, WALK, .62, 8.5, 4.2, stand=STAND) for i in range(12)], [68] * 12),
        'sit': ([still(SIT, i, 8, blink=4, yaw=(0, 0, 14, 14, 0, -14, -14, 0)[i], sway=.4) for i in range(8)], [210] * 8),
    }


def build():
    atlas = empty('wolf', 'creatures/wolf', W, H, ANCHOR, 2)
    clips = {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [Wolf(pose).draw(v) for pose in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips


if __name__ == '__main__':
    atlas, clips = build()
    atlas.save()
    print(f'wolf: {", ".join(clips)}')
