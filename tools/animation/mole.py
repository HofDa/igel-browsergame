"""The European mole: velvet-black, pink snout and huge digging hands turned outwards.

Same rig as the small garden animals (72x64, resolution 2, anchor 36/42). Clips:
idle (sniffing about), walk (the rowing crawl) and peek (comes up out of its molehill and goes back down).

    uv run --with numpy --with pillow --with scipy python tools/animation/mole.py
"""
import numpy as np

from birds import blend, cone, ellipsoid, empty, turn
from common import VIEWS
from small import ANCHOR, H, TAU, W, Model

FUR, SHEEN, PINK, CLAW, SOIL = (52, 48, 58), (64, 61, 72), (226, 156, 150), (246, 232, 214), (116, 82, 56)


class Mole(Model):
    ink, scale = (24, 18, 26), 1.

    def __init__(self, sniff=0., look=0., row=None, rise=None, pitch=0., hump=0.):
        """sniff: snout tip up/down, look: head turned left (+) or right, row: phase of the crawl.
        rise: None = on the lawn, else how far it is out of its hill (0 hidden .. 1 head and hands out)."""
        self.rise, self.look = rise, look
        self.hill = rise is not None
        self.origin = np.array((0., 0., 0.)) if rise is None else np.array((-4 + 4 * rise, 0, -15 + 17 * rise))
        self.pitch = pitch if rise is None else 34 - 10 * rise
        self.body = np.array((-1.5, 0, 6.2 + hump))
        self.head = np.array((9.5, 1.8 * look, 5.6))
        tip = self.head + (9.5, 4 * look, -.6 + 2.4 * sniff)
        self.snout = self.head + (3.2, 1.2 * look, .2), tip
        paw = 0 if row is None else np.sin(row)
        self.hands = [(np.array((7.5 + 2.6 * paw * s, s * 7.4, 2.6 + .9 * max(0, -paw * s))), s) for s in (-1, 1)]
        self.feet = [np.array((-9 - 1.6 * (0 if row is None else np.sin(row + np.pi / 2) * s), s * 4.6, 1)) for s in (-1, 1)]
        eye = self.head + (2.6, 1.2 * look, 1.6)
        self.eyes = [eye + (0, s * 2.9, 0) for s in (-1, 1)]

    def local(self, p):
        """Points in the mole's own frame (it may be tilted up out of its hill)."""
        return turn(p - self.origin, -self.pitch, 'pitch')

    def parts(self, p):
        q = self.local(p)
        d = np.full((5, len(p)), 99.)
        d[0] = blend(ellipsoid(q - self.body, (11.5, 7.2, 6.2)), ellipsoid(q - self.head, (5.2, 4.3, 3.9)), 3.5)
        d[1] = cone(q, *self.snout, 2.1, .9)
        for hand, s in self.hands:
            # A spade: wide, flat, palm facing out and back, with five claws along the front edge.
            palm = ellipsoid(turn(q - hand, -30 * s, 'yaw'), (3.3, 1.3, 3.4))
            claws = np.min([cone(q, hand + (2.2, s * .4, z), hand + (4.4, s * 1.2, z - .5), .55, .3) for z in (-2.2, -1.1, 0, 1.1, 2.2)], 0)
            arm = cone(q, hand - (2.4, s * 3.2, -1.8), hand, 1.8, 1.4)
            d[2] = np.minimum(d[2], np.minimum(np.minimum(palm, claws), arm))
        tail = cone(q, self.body + (-10.5, 0, .8), self.body + (-14.5, 0, 2.6), 1, .5)
        d[3] = np.minimum.reduce([tail, *[ellipsoid(q - f, (2.4, 1.3, 1)) for f in self.feet]])
        if self.hill:
            d[:4] = np.maximum(d[:4], -p[:, 2] - .5)
            d[4] = ellipsoid(p - (0, 0, -1.5), (15, 13, 9.5)) + .35 * np.sin(p[:, 0] * 1.7) * np.sin(p[:, 1] * 1.9)
            # The tunnel mouth: the mole is drawn through the soil where it comes up.
            mouth = ellipsoid(p - (2 + 3 * self.rise, 0, 7), (6.5, 6.5, 6))
            d[4] = np.maximum(d[4], -mouth) if self.rise > .05 else d[4]
        return d

    def colours(self, p, part):
        q = self.local(p)
        c = np.full((len(p), 3), FUR, float)
        # Velvet: one soft sheen along the back, no pattern.
        c[(part == 0) & (q[:, 2] > self.body[2] + 4.2) & (np.abs(q[:, 1]) < 3.2)] = SHEEN
        c[part == 1] = PINK
        c[(part == 1) & (np.linalg.norm(q - self.snout[1], axis=-1) < 1.4)] = (196, 112, 118)
        c[part == 2] = PINK
        for hand, s in self.hands:
            c[(part == 2) & ((q - hand) @ np.array((1, s * .4, 0)) > 2)] = CLAW
        c[part == 3] = (206, 150, 144)
        if self.hill:
            soil = part == 4
            c[soil] = SOIL
            grain = np.sin(p[:, 0] * 2.3 + np.sin(p[:, 1] * 1.7) * 2) * np.sin(p[:, 1] * 2.1 + p[:, 2])
            c[soil & (grain > .45)] = (148, 108, 74)
            c[soil & (grain < -.55)] = (82, 56, 40)
        return c

    def draw(self, view):
        # Eyes are tiny dark beads half hidden in the fur, a little lighter than the coat.
        self.dots = [(self.origin + turn(e, self.pitch, 'pitch'), np.array((.4, s * .8, .4)), (14, 10, 16)) for e, s in zip(self.eyes, (-1, 1))]
        if self.hill and self.rise < .45:
            self.dots = []
        return super().draw(view)


def animations():
    sniff = [(0, 0), (.4, 0), (-.2, 0), (.5, .4), (0, .6), (.6, -.5), (-.1, -.6), (.3, 0)]
    up = [0, 0, .15, .4, .7, .9, 1, 1, 1, 1, 1, 1, .85, .55, .25, 0]
    tilt = [0] * 6 + [0, .4, -.1, .5, .2, 0] + [0] * 4
    turn_head = [0] * 7 + [.5, .5, -.5, -.5, 0] + [0] * 4
    return {
        'idle': ([Mole(sniff=s, look=l) for s, l in sniff], [420, 160, 200, 260, 380, 300, 260, 340]),
        'walk': ([Mole(row=TAU * i / 8, sniff=.3 * np.sin(TAU * i / 4), hump=.5 * abs(np.sin(TAU * i / 8))) for i in range(8)], [80] * 8),
        'peek': ([Mole(rise=r, sniff=s, look=l) for r, s, l in zip(up, tilt, turn_head)],
                 [900, 300, 120, 110, 110, 110, 260, 220, 160, 300, 240, 260, 120, 110, 120, 700]),
    }


def build():
    atlas, clips = empty('mole', 'creatures/mole', W, H, ANCHOR, 2), {}
    for clip, (models, ms) in animations().items():
        clips[clip] = {v: [m.draw(v) for m in models] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips


if __name__ == '__main__':
    atlas, clips = build()
    atlas.save()
    print(f'{atlas.path.name}: {", ".join(clips)}')
