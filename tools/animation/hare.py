"""European brown hares: Hasi Hilton (sleek, sandy) and Bad Bunny (bigger, darker buck).

Long black-tipped ears, long hind feet, a white scut that is black on top. They sit hunched,
box upright on their hind legs, and run in long bounds.

Run: uv run --with numpy --with pillow --with scipy python tools/animation/hare.py
"""
import numpy as np

import rodents
from birds import cone, ellipsoid, empty
from cat import EAR, GALLOP, HEAD, LEGS, MUZZLE, TAIL, TRUNK, between, moving
from common import VIEWS
from rodents import BASE, alive, numeric

W, H, ANCHOR = 160, 136, (80, 112)
TAU = 2 * np.pi


class Hare(rodents.Rodent):
    scale = 1.38
    size = .98
    frame = W, H, ANCHOR
    snout, head_shape, fluff = (8.6, 2.5), (7.6, 5.6, 6.2), .2
    coat, back, belly, paw = (192, 146, 98), (150, 110, 72), (244, 238, 226), (196, 156, 112)
    ring, ring_size, tail_dark, tuft, nose = (236, 214, 176), 2.5, (34, 28, 24), 99, (120, 80, 70)
    iris = (138, 78, 30)
    bush = (2.8, 3.1, 2.9, 2.3, 1.4)
    ticking = (70, 56, 42)

    def ear(self, h, side):
        lay = float(self.flat)
        base = np.array((-2, side * 2.4, 4.4))
        tip = np.array((-4.5 - 9 * lay, side * (4.2 + 1.5 * lay), 18.5 - 10 * lay))
        return cone(h * (1, 1.25, 1), base, tip, 2.3, 1.1)

    def parts(self, p):
        d = super().parts(p)
        # Long hind feet, flat on the ground when it sits.
        for part, (side, fore) in LEGS.items():
            if not fore:
                foot = self.limbs()[part][2]
                d[part] = np.minimum(d[part], ellipsoid(p - foot - (2.4, 0, -.2), (6.4, 2.2, 1.6)))
        return d

    def colours(self, p, part):
        c = super().colours(p, part)
        h = self.h
        trunk = part == TRUNK
        # Black-ticked agouti over the back.
        noise = np.sin(p[:, 0] * 1.4 + p[:, 2] * .8) * np.sin(p[:, 1] * 1.2 - p[:, 2] * 1.1 + .7)
        mix = np.clip(noise * .45 + .05, 0, .3)[:, None] * ((c[:, 0] < 200) & trunk)[:, None]
        c = c * (1 - mix) + np.array(self.ticking) * mix
        # Ears: coat coloured, black tips.
        c[part == EAR] = self.back
        c[(part == EAR) & (h[:, 2] > 16.6 - 8.6 * float(self.flat))] = self.tail_dark
        # Pale ring round the big eye, a pale chin.
        c[(part == MUZZLE) & (h[:, 2] < -2.4)] = self.belly
        c[(part == HEAD) & (h[:, 2] < -3) & (h[:, 0] > 0)] = self.ring
        # The scut: white underneath, black on top.
        c[part == TAIL] = self.belly
        c[(part == TAIL) & (p[:, 2] > self.tail[0][2] + 1)] = self.tail_dark
        return c


class Buck(Hare):
    """Bad Bunny: bigger, greyer, darker on the back, and a nick out of one ear."""
    scale = 1.46
    coat, back, belly, paw = (150, 126, 102), (106, 86, 68), (228, 222, 208), (148, 122, 96)
    ring = (218, 198, 164)
    ticking = (52, 42, 32)

    def ear(self, h, side):
        e = super().ear(h, side)
        if side < 0:
            # A bite out of the right ear: souvenir of round three.
            e = np.maximum(e, -ellipsoid(h * (1, 1.25, 1) - (-2.2, side * 4.6, 12), (1.6, 1.4, 1.6)))
        return e


SCUT = ((-12, 0, 9), (-14, 0, 10.5), (-15.2, 0, 11.6), (-15.8, 0, 12.2), (-16, 0, 12.5))
SIT = {**BASE, 'chest': (5, 0, 11.5), 'rump': (-6, 0, 10), 'girth': (6, 8), 'head': (12.5, 0, 18.5), 'nod': -4., 'haunch': 1.,
       'lf': (10.5, 2.8, 0), 'rf': (10.5, -2.8, 0), 'lh': (-1, 5, 0), 'rh': (-1, -5, 0), 'tail': SCUT}
RUN = {**BASE, 'chest': (7, 0, 12), 'rump': (-7, 0, 12.5), 'girth': (5.6, 7.2), 'head': (15.5, 0, 17), 'flat': .6,
       'lf': (11, 3, 0), 'rf': (11, -3, 0), 'lh': (-6, 5, 0), 'rh': (-6, -5, 0),
       'tail': tuple((x + 1, y, z + 2) for x, y, z in SCUT)}
# Up on the hind legs, forepaws up: the guard.
BOX = {**BASE, 'chest': (2.5, 0, 22), 'rump': (-2.5, 0, 10.5), 'girth': (5.6, 7.6), 'head': (6, 0, 32), 'haunch': 1.,
       'lf': (12.5, 3.6, 24), 'rf': (12, -3.6, 22), 'lh': (2, 5, 0), 'rh': (2, -5, 0),
       'tail': tuple((x + 4, y, z - 3) for x, y, z in SCUT)}


def boxing():
    """Left, right, left-left, a duck back, then the guard again."""
    out, ms = [], []
    for i, (left, right, lean, hop) in enumerate(((0, 0, 0, 0), (8, -1, 1.5, 0), (0, 0, 0, 0), (-1, 8, 1.5, 0), (0, 0, 0, 0),
                                                  (8, 0, 2, 1.5), (9, 0, 2.5, 2), (0, 0, -2, .5), (0, 0, -1, 0), (0, 0, 0, 0))):
        p = alive(BOX, i / 10, nod=-6 * (lean > 0) + 4 * (lean < 0))
        p['lf'] = p['lf'] + (left, 0, 1.5 * (left > 0))
        p['rf'] = p['rf'] + (right, 0, 1.5 * (right > 0))
        for k in ('chest', 'head', 'lf', 'rf'):
            p[k] = p[k] + (lean, 0, 0)
        for k in ('chest', 'rump', 'head', 'lf', 'rf', 'lh', 'rh'):
            p[k] = p[k] + (0, 0, hop)
        p['tail'] = p['tail'] + (0, 0, hop)
        out.append(p)
        ms.append((180, 90, 110, 90, 160, 80, 110, 140, 160, 220)[i])
    return out, ms


def animations():
    hop = [moving(i / 10, GALLOP, .3, 12, 6, bob=3.4, stand=RUN) for i in range(10)]
    for p in hop:
        p['flat'] = np.array(.6)
    sit = numeric(SIT)
    flat = {**SIT, 'flat': .45}
    looks = ([alive(SIT, 0), alive(SIT, .2, 25), alive(SIT, .4, 25, blink=1), alive(SIT, .6, 25), alive(flat, .8),
              alive(flat, 0, nod=-10), alive(SIT, .2), alive(SIT, .4, -25), alive(SIT, .6, -25), between(sit, numeric(BOX), .35),
              alive(SIT, 0)],
             [420, 360, 110, 300, 260, 380, 240, 360, 300, 260, 280])
    return {'idle': looks, 'box': boxing(), 'hop': (hop, [40] * 10)}


KINDS = {'hare': Hare, 'hare_buck': Buck}


def build():
    for name, kind in KINDS.items():
        atlas, clips = empty('hare', f'creatures/{name}', W, H, ANCHOR, 2), {}
        for clip, (poses, ms) in animations().items():
            clips[clip] = {v: [kind(pose).draw(v) for pose in poses] for v in VIEWS}
            atlas.add_clip(clip, clips[clip], ms)
        yield atlas, clips


if __name__ == '__main__':
    for atlas, _ in build():
        atlas.save()
