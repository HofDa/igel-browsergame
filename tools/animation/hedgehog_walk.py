"""The hedgehog's walk: a busy little trot on legs you can actually see.

    uv run --with numpy --with pillow --with scipy tools/animation/hedgehog_walk.py

The idle legs are four-pixel stubs under the spine skirt, too short to carry a step. So the body is
cut from the idle art as before, lifted a little the way a walking hedgehog rises off its belly,
and the legs are drawn fresh each frame: hip under the skirt, a knee that folds when the paw comes
up, and a pink-soled paw that plants and pushes back at ground speed. Body, snout and spines follow
the steps.
"""
import numpy as np
from scipy import ndimage

from common import VIEWS, Atlas, drop_specks, opaque, over, warp
from quadrupeds import ANIMALS, TOUCHDOWN, TRAVEL, View, paw

FRAMES = 16
MS = 34
CLIP = dict(gait='walk', reach=6, lift=3, duty=.56, bob=.8, nod=.9, tail=0, roll=1.1, crouch=-2, pitch=.6)

INK = (34, 12, 28)
FUR = {'near': ((131, 70, 57), (165, 110, 81), (93, 43, 49)), 'far': ((93, 43, 49), (116, 57, 63), (60, 25, 40))}
SOLE, TOE = (218, 149, 126), (179, 101, 91)


def segment(mask, a, b, r):
    """Paints a round-ended stroke from a to b, r pixels from its middle line."""
    h, w = mask.shape
    yy, xx = np.mgrid[:h, :w]
    (ax, ay), (bx, by) = a, b
    vx, vy = bx - ax, by - ay
    t = np.clip(((xx - ax) * vx + (yy - ay) * vy) / max(vx * vx + vy * vy, 1e-6), 0, 1)
    mask |= np.hypot(xx - ax - t * vx, yy - ay - t * vy) <= r


class HedgehogView(View):
    def leg(self, leg, f, clip, dx, dy):
        phase = (f - TOUCHDOWN['walk'][leg['role']]) % 1
        along, lift = paw(phase, clip)
        gx, gy = TRAVEL[self.name]
        side = gx != 0
        fore = leg['role'][1] == 'F'
        far = leg['role'][0] == 'F' if side else leg.get('behind', False)
        hip_x = int(np.clip(leg['hip'], 0, self.xx.shape[1] - 1))
        hip_y = int(np.clip(leg['top'] + 2, 0, self.xx.shape[0] - 1))
        hx, hy = dx[hip_y, hip_x], dy[hip_y, hip_x]
        hip = np.array((leg['hip'] + hx, leg['top'] + 1 + hy))
        foot = np.array((leg['x'] + along * gx, leg['foot'] - 1 + along * gy - lift))
        # A lifted wrist folds forward, a lifted hock folds back; seen head-on the knee moves out.
        fold = lift / max(clip['lift'], 1)
        knee = (hip + foot) / 2
        if side:
            knee = knee + (np.sign(gx) * (1.6 if fore else -1.4) * fold, -.4 * fold)
        else:
            knee = knee + ((-1 if leg['x'] < 24 else 1) * .8 * fold, -.3 * fold)
        h, w = self.body.shape[:2]
        limb = np.zeros((h, w), bool)
        r = (1.15 if fore else 1.3) if side else 1.45
        segment(limb, hip, knee, r + .2)
        segment(limb, knee, foot, r)
        sole = np.zeros((h, w), bool)
        # The paw: a little oval pointing where the animal goes, flattened as it lifts.
        # Seen head-on it is the broad pink sole that shows.
        if side:
            toe = np.array((np.sign(gx) * (1.6 - .6 * fold), 0.))
            segment(sole, foot + (0, .4), foot + toe + (0, .4 + .5 * fold), 1.05)
        else:
            spread = 1.3 - .5 * fold
            segment(sole, foot + (-spread, .5), foot + (spread, .5), 1.05)
        fill, light, dark = FUR['far' if far else 'near']
        out = np.zeros((h, w, 4), np.uint8)
        body_mask = limb | sole
        ring = ndimage.binary_dilation(body_mask, np.ones((3, 3), bool)) & ~body_mask
        out[ring] = (*INK, 255)
        out[limb] = (*fill, 255)
        # Light falls from the front and above: the leading edge is paler, the trailing edge darker.
        if side:
            ahead = np.roll(limb, -int(np.sign(gx)), axis=1)
            behind = np.roll(limb, int(np.sign(gx)), axis=1)
            out[limb & ~ahead] = (*light, 255)
            out[limb & ~behind] = (*dark, 255)
        else:
            out[limb & ~np.roll(limb, 1, axis=1)] = (*light, 255)
            out[limb & ~np.roll(limb, -1, axis=1)] = (*dark, 255)
        out[sole] = (*(TOE if far else SOLE), 255)
        tips = sole & ~np.roll(sole, -1, axis=0)
        out[tips] = (*TOE, 255) if not far else (*dark, 255)
        return out

    def __init__(self, art, name, spec, outline):
        super().__init__(art, name, spec, outline)
        if name in ('s', 'n'):
            # Head-on only one pair is cut from the art; the other pair steps between them, set back.
            pair = 'H' if name == 's' else 'F'
            for leg in [l for l in self.legs if l['role'][1] != pair]:
                inward = 4 if leg['x'] < 24 else -4
                self.legs.append(dict(role=leg['role'][0] + pair, top=leg['top'] - 1, foot=leg['foot'] - 2,
                                      x=leg['x'] + inward, hip=leg['hip'] + inward, behind=True))

    def frame(self, f, clip):
        if self.name in ('s', 'n'):
            # Seen head-on a raised body would stand on stilts.
            clip = {**clip, 'crouch': -1, 'lift': 2.2}
        dx, dy = self.field(f, clip)
        out = np.zeros_like(self.body)
        lead = {'s': 'F', 'n': 'H'}.get(self.name)
        legs = sorted(self.legs, key=lambda l: (not l.get('behind'), l['role'][0] == 'N', l['role'][1] == lead))
        # All legs go under the body, so only what shows below the skirt is seen.
        for leg in legs:
            over(out, self.leg(leg, f, clip, dx, dy))
        over(out, warp(self.body, dx, dy))
        return drop_specks(out, 10)


def build(atlas=None):
    animal = ANIMALS['hedgehog']
    atlas = atlas or Atlas(animal['path'])
    views = {v: HedgehogView(atlas.frame(f'idle_{v}'), v, animal['views'][v], animal['outline']) for v in VIEWS}
    frames = {v: [views[v].frame(i / FRAMES, CLIP) for i in range(FRAMES)] for v in VIEWS}
    atlas.add_clip('walk', frames, MS)
    return atlas, {'walk': frames}


if __name__ == '__main__':
    atlas, _ = build()
    atlas.save()
    print(f'{atlas.path.name}: walk')
