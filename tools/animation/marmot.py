"""Alpine marmot (Bill Murmel): a stout, grizzled brown sentry that sits bolt upright and whistles.

Run: uv run --with numpy --with pillow --with scipy python tools/animation/marmot.py
"""
import numpy as np

import rodents
from birds import ellipsoid, empty
from cat import GALLOP, HEAD, MUZZLE, TAIL, TRUNK, between, moving
from common import VIEWS
from rodents import ANCHOR, BASE, H, NUT, W, alive, numeric

TAU = 2 * np.pi


class Marmot(rodents.Rodent):
    scale = 1.45
    size = 1.02
    snout, head_shape, fluff = (7.4, 2.9), (7.2, 7.2, 6.4), .35
    coat, back, belly, paw = (150, 116, 78), (112, 86, 62), (198, 150, 98), (58, 44, 36)
    ring, ring_size, tail_dark, tuft, nose = (92, 74, 60), 1.7, (52, 40, 32), 99, (44, 34, 32)
    bush = (3.4, 3.6, 3.4, 3., 2.4)
    crown, cheek = (88, 70, 56), (222, 206, 182)

    def ear(self, h, side):
        # Small, round and set low: barely more than a fold of fur.
        return ellipsoid(h - (-2.2, side * 5.4, 3.6), (1.5, 1.8, 1.9))

    def colours(self, p, part):
        c = super().colours(p, part)
        h = self.h
        # Grizzle: pale guard hair tips scattered over the dark back.
        trunk = part == TRUNK
        noise = np.sin(p[:, 0] * 1.3 + p[:, 2] * .7) * np.sin(p[:, 1] * 1.1 - p[:, 2] * .9 + 1.3)
        mix = np.clip(noise[trunk, None] * .5 + .1, 0, .28)
        c[trunk] = c[trunk] * (1 - mix) + np.array((200, 182, 152)) * mix
        # Dark cap over the eyes, a pale nose bridge and cheeks.
        c[(part == HEAD) & (h[:, 2] > 1.5) & (h[:, 0] < 4)] = self.crown
        c[(part == MUZZLE) & (h[:, 2] > -2.4)] = self.cheek
        c[(part == HEAD) & (h[:, 0] > 3) & (h[:, 2] < 0)] = self.cheek
        # Short tail with a black end.
        reach = np.linalg.norm(p - self.tail[0], axis=-1)
        c[(part == TAIL) & (reach < 9)] = self.back
        c[(part == TAIL) & (reach >= 9)] = self.tail_dark
        # Not a nut: a sprig of alpine grass.
        c[part == NUT] = (112, 140, 64)
        return c


SHORT_TAIL = ((-14, 0, 8), (-18, 0, 7), (-22, 0, 7), (-25.5, 0, 8), (-28, 0, 9.5))
STAND = {**BASE, 'chest': (7, 0, 9.5), 'rump': (-8, 0, 10), 'girth': (7, 8.8), 'head': (16, 0, 13.5), 'nod': -4.,
         'lf': (10, 3.8, 0), 'rf': (10, -3.8, 0), 'lh': (-7, 5.6, 0), 'rh': (-7, -5.6, 0), 'tail': SHORT_TAIL}
RUN = {**STAND, 'head': (16, 0, 15), 'nod': 0.}
# The sentry: bolt upright on the haunches, forepaws folded on the belly.
SIT = {**BASE, 'chest': (2, 0, 20), 'rump': (-3, 0, 9), 'girth': (6.8, 9), 'head': (4, 0, 31), 'haunch': 1.,
       'lf': (7.5, 3, 15), 'rf': (7.5, -3, 15), 'lh': (4.5, 5.8, 0), 'rh': (4.5, -5.8, 0),
       'tail': ((-11, 0, 4), (-16, 0, 3), (-20.5, 0, 3), (-24, 1, 4), (-26.5, 2, 5.5))}
EAT = {**SIT, 'head': (5, 0, 29), 'nod': -14., 'lf': (10, 2.4, 22), 'rf': (10, -2.4, 22), 'nut': 1.}


def whistling():
    """Head up, mouth open, the whole body jerks with each blast and the tail flicks."""
    out, ms = [], []
    for i, (lift, jerk, flick) in enumerate(((0, 0, 0), (10, .4, 0), (24, 1.6, 4), (28, 2.2, 7), (24, 1.4, 3), (10, .3, 0),
                                             (24, 1.6, 4), (28, 2.2, 7), (16, .6, 2), (0, 0, 0))):
        p = alive(SIT, i / 10, nod=lift)
        for k in ('chest', 'head', 'lf', 'rf'):
            p[k] = p[k] + (0, 0, jerk)
        p['girth'] = p['girth'] * (1 + .03 * jerk)
        wave = np.arange(5) / 4
        p['tail'] = p['tail'] + np.stack((0 * wave, 0 * wave, flick * wave ** 2), -1)
        out.append(p)
        ms.append((220, 90, 70, 260, 80, 140, 70, 320, 120, 380)[i])
    return out, ms


def eating():
    out = []
    for i, n in enumerate((0, 4, 0, 4, 0, 4, 0, -2, 6, 0)):
        p = alive(EAT, i / 10, nod=n, yaw=0 if i < 7 else 14)
        p['lf'], p['rf'] = p['lf'] + (0, 0, .7 * (i % 2)), p['rf'] + (0, 0, -.5 * (i % 2))
        out.append(p)
    return out, [110, 110, 110, 110, 110, 110, 140, 320, 260, 160]


def animations():
    hop = [moving(i / 10, GALLOP, .4, 8, 4, bob=2.2, stand=RUN) for i in range(10)]
    looks = ([alive(STAND, 0), alive(STAND, .2, nod=-10), between(numeric(STAND), numeric(SIT), .5), alive(SIT, 0), alive(SIT, .2, 30),
              alive(SIT, .4, 30, blink=1), alive(SIT, .6, -30), alive(SIT, .8, -30), alive(SIT, 0, nod=8), between(numeric(SIT), numeric(STAND), .5),
              alive(STAND, .5, nod=-14)],
             [300, 260, 80, 260, 420, 120, 380, 300, 360, 80, 260])
    return {'idle': looks, 'whistle': whistling(), 'eat': eating(), 'hop': (hop, [52] * 10)}


def build():
    atlas, clips = empty('marmot', 'creatures/marmot', W, H, ANCHOR, 2), {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [Marmot(pose).draw(v) for pose in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips


if __name__ == '__main__':
    build()[0].save()
