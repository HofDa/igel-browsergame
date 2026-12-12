"""A rust-brown garden hen: struts with a nodding head, pecks, dust-bathes, shakes out, and settles down to roost."""
import numpy as np
from PIL import Image, ImageDraw

from birds import blend, cone, ellipsoid, empty, turn
from cat import step
from common import VIEWS, drop_specks, opaque
from sleep import BREATHS, REST_MS
from solid import render

W, H, ANCHOR, SCALE = 168, 144, (84, 118), 1.45
ELEVATION = np.radians(22)
INK, LEG, RED = (40, 24, 30), (222, 168, 70), (208, 48, 46)
BODY, HEAD, WING, TAIL, BEAK, COMB = range(6)
HEAD_AT = np.array((16., 0, 42))


class Hen:
    def __init__(self, reach=(0, 0), nod=0., yaw=0., z=0., pitch=0., feet=((0, 0), (0, 0)), blink=0., flap=0., puff=0., gape=0., roll=0., spread=0.):
        self.__dict__.update(nod=nod, yaw=yaw, z=z, pitch=pitch, feet=feet, blink=blink, flap=flap, puff=puff, gape=gape, roll=roll, spread=spread)
        self.centre = np.array((0, 0, 25 + z))
        self.head = HEAD_AT + (reach[0], 0, reach[1] + z)

    def in_body(self, p):
        return turn(turn(p - self.centre, -self.pitch, 'pitch'), -self.roll, 'roll')

    def in_head(self, p):
        return turn(turn(p - self.head, -self.yaw, 'yaw'), -self.nod, 'pitch')

    def parts(self, p):
        b, h = self.in_body(p), self.in_head(p)
        self.b, self.h = b, h
        d = np.full((6, len(p)), 99.)
        k = 1 + self.puff
        body = blend(ellipsoid(turn(b, -12, 'pitch') - (0, 0, 0), (17, 12 * k, 12)), ellipsoid(b - (8, 0, -1), (9.5, 9.5 * k, 10)), 4)
        shoulder = turn(np.array((9., 0, 4)), self.pitch, 'pitch') + self.centre
        d[BODY] = blend(body, cone(p, shoulder, self.head + (-1, 0, -1), 8.2, 4.6), 5)
        d[HEAD] = ellipsoid(h, (5.8, 5, 5.2))
        for side in (-1, 1):
            fan = self.spread if side > 0 else 0.
            q = turn((b - (-2, side * (10.5 * k + 3 * self.flap + 6 * fan), 1 + 4 * self.flap - 7 * fan)) * (1, side, 1), 8 + 10 * self.flap, 'pitch')
            d[WING] = np.minimum(d[WING], ellipsoid(turn(q, -35 * self.flap + 75 * fan, 'roll'), (12 + 3 * fan, 2.8, 7.5 + 2 * fan)))
            d[COMB] = np.minimum(d[COMB], ellipsoid(h - (4.4, side * 1.6, -6), (1.6, 1.3, 2.8)))
        q = turn(b - (-18, 0, 11), 42, 'pitch')
        d[TAIL] = ellipsoid(q, (11, 4.2, 7))
        for x, z in ((3.6, 5.6), (.6, 6.8), (-2.6, 5.6)):
            d[COMB] = np.minimum(d[COMB], ellipsoid(h - (x, 0, z), (2, 1.2, 2.6)))
        for s in (-1, 1):
            d[BEAK] = np.minimum(d[BEAK], cone(h, np.array((4.5, 0, -.4)), np.array((9.6, 0, -1.6 + s * self.gape)), 2, .5))
        return d

    def distance(self, p):
        d = self.parts(p)
        return np.minimum(np.minimum(blend(d[BODY], d[HEAD], 3), d[WING]), np.minimum(blend(d[TAIL], d[BODY], 2), np.minimum(d[BEAK], d[COMB])))

    def colours(self, p, part):
        b, h = self.b, self.h
        c = np.full((len(p), 3), (186, 108, 56), float)
        scallop = np.sin(b[:, 0] * 1.1 + 1.2 * np.cos(b[:, 2] * 1.1)) > .62
        c[(part == BODY) & scallop] = (152, 82, 44)
        neck = (part == BODY) & (np.linalg.norm(p - self.head, axis=-1) < 17)
        c[neck | (part == HEAD)] = (214, 146, 70)
        c[neck & (np.sin(p[:, 1] * 2 + p[:, 2] * .4) > .5)] = (178, 106, 50)
        c[(part == BODY) & (b[:, 2] < -7)] = (206, 146, 92)
        c[part == WING] = (160, 88, 46)
        c[(part == WING) & (b[:, 0] < -5)] = (104, 60, 46)
        c[(part == WING) & (b[:, 0] >= -5) & scallop] = (128, 70, 42)
        c[part == TAIL] = (66, 52, 58)
        c[(part == TAIL) & (np.sin(b[:, 0] + b[:, 2] * 1.2) > .5)] = (92, 72, 70)
        c[(part == HEAD) & (h[:, 0] > 1.5) & (np.abs(h[:, 2]) < 2.6)] = (220, 96, 74)
        c[part == COMB] = RED
        c[part == BEAK] = (236, 190, 96)
        return c

    def draw(self, view):
        out, project, f, left, se, ce = render(self, view, (W, H), ANCHOR, ELEVATION, INK, 110, 3, SCALE)
        full = opaque(out)
        for s in (-1, 1):
            q = turn(turn(np.array((2.2, s * 4.6, 1.4)), self.nod, 'pitch'), self.yaw, 'yaw')
            n = q[0] * f + q[1] * left
            if (n[1] * ce + q[2] * se) / np.linalg.norm(q) < .15:
                continue
            x, y = (int(round(v)) for v in project(q + self.head)[:2])
            for dy in ((0,) if self.blink else (0, 1)):
                for dx in (0, 1):
                    if full[y + dy, x + dx]:
                        out[y + dy, x + dx] = (*INK, 255)
            if not self.blink:
                out[y, x] = (250, 244, 228, 255)
        image = Image.new('RGBA', (W, H))
        pen = ImageDraw.Draw(image)
        # Roosting, it sits on its feet.
        for s, (along, up) in zip((1, -1), self.feet) if self.z > -10 else ():
            hip, foot = (-1, s * 5, 16 + self.z), (1 + along, s * 4.5, up)
            knee = ((hip[0] + foot[0]) / 2 - 2.5 - up * .4, s * 4.8, max(up + 2, 8 + up * .5 + self.z * .5))
            droop = -1.5 if up > 1 else 0
            lines = [(hip, knee), (knee, foot)] + [(foot, (foot[0] + x, foot[1] + y, max(0, up + droop))) for x, y in ((6.5, 0), (4.6, 3.6), (4.6, -3.6), (-3.5, 0))]
            for grow, colour in ((2, INK), (0, LEG)):
                for i, (p, q) in enumerate(lines):
                    pen.line([project(p)[:2], project(q)[:2]], fill=(*colour, 255), width=(3 if i < 2 else 2) + grow)
        legs = np.array(image)
        mask = opaque(out)
        legs[mask] = out[mask]
        return drop_specks(legs, 8)


def animations():
    def strut(i):
        f = i / 12
        feet = tuple(step(f, start, .62, 7.5, 5) for start in (0, .5))
        # The head stays behind while the body glides on, then thrusts forward; twice per cycle.
        g = (2 * f) % 1
        thrust = 2.6 - 5.2 * g / .65 if g < .65 else -2.6 + 5.2 * (g - .65) / .35
        return Hen(reach=(thrust, -.25 * abs(thrust)), z=.7 * np.cos(4 * np.pi * f), pitch=1.5 * np.sin(4 * np.pi * f), feet=feet)

    down = dict(reach=(9, -34), nod=-38, pitch=-20)
    peck = [Hen(), Hen(reach=(5, -10), nod=-14, pitch=-7), Hen(reach=(9, -24), nod=-30, pitch=-15), Hen(**down), Hen(**{**down, 'reach': (10.5, -37)}), Hen(**down, gape=.8),
            Hen(**{**down, 'reach': (10.5, -37)}), Hen(reach=(8, -20), nod=-20, pitch=-12), Hen(reach=(1, 1), nod=14, gape=1), Hen(reach=(0, 0), nod=4)]
    idle = [Hen(), Hen(reach=(0, .6)), Hen(yaw=38, nod=4, reach=(0, 1)), Hen(yaw=38, nod=-10), Hen(yaw=0, reach=(.5, 1.5)), Hen(yaw=-38, nod=4, reach=(0, 1)), Hen(yaw=-38, blink=1), Hen(flap=.6, z=.6), Hen(flap=1, z=1.2), Hen(flap=.3)]
    settle = [Hen(reach=(-.4 * k, -.35 * k), z=-k, puff=.008 * k) for k in (2, 5, 8, 11, 13)] + [Hen(reach=(-5, -5), z=-13, puff=.1, nod=-10)]
    roost = [Hen(reach=(-5.5, -6 + .6 * b), z=-13, puff=.1 + .05 * b, nod=-14, blink=1) for b in BREATHS]
    # Dust bath: low in a scraped hollow, it rolls onto one side, fans a wing, flicks dust with both wings, rubs its head in.
    low = dict(z=-12, puff=.12, feet=((0, 0), (0, 0)))
    dust = [Hen(**low, reach=(-4, -6), nod=-8),
            Hen(**low, reach=(6, -16), nod=-30, pitch=-8),
            Hen(**low, reach=(7, -19), nod=-36, pitch=-10, gape=.5),
            Hen(**{**low, 'puff': .22}, reach=(-3, -9), nod=-14, roll=10, flap=.5),
            Hen(**{**low, 'puff': .26}, reach=(-3, -10), nod=-10, roll=22, spread=.7, flap=.2),
            Hen(**{**low, 'puff': .28}, reach=(-2, -12), nod=-16, roll=28, spread=1, blink=1),
            Hen(**{**low, 'puff': .28}, reach=(-2, -12), nod=-16, roll=28, spread=1, flap=.8),
            Hen(**{**low, 'puff': .26}, reach=(-2, -11), nod=-12, roll=26, spread=.9, flap=.1, blink=1),
            Hen(**{**low, 'puff': .24}, reach=(-1, -14), nod=-24, roll=20, spread=.6, yaw=24),
            Hen(**{**low, 'puff': .2}, reach=(-3, -9), nod=-10, roll=8, flap=1),
            Hen(**{**low, 'puff': .16}, reach=(-3, -8), nod=-6, flap=.4),
            Hen(**low, reach=(-4, -6), nod=-8, blink=1)]
    # Shaking out: feathers fluff up, a quick shiver from tail to head, wings flick and fold again.
    shake = [Hen(), Hen(puff=.18, reach=(-1, -1)), Hen(puff=.3, roll=7, reach=(-1, -2)), Hen(puff=.32, roll=-7, flap=.5, reach=(-1, -2)),
             Hen(puff=.3, roll=6, flap=1, yaw=18), Hen(puff=.26, roll=-6, flap=.4, yaw=-18), Hen(puff=.18, yaw=20, nod=8),
             Hen(puff=.1, yaw=-20, nod=8), Hen(puff=.04, flap=.3, z=.5), Hen()]
    return {
        'walk': ([strut(i) for i in range(12)], [62] * 12),
        'dust': (dust, [260, 150, 160, 120, 140, 240, 90, 160, 220, 80, 120, 300]),
        'shake': (shake, [140, 80, 50, 50, 50, 50, 60, 60, 90, 200]),
        'idle': (idle, [320, 260, 360, 240, 280, 340, 160, 70, 130, 80]),
        'peck': (peck, [160, 60, 50, 60, 110, 90, 100, 80, 220, 260]),
        'lie': (settle, [90, 90, 100, 110, 150, 240]),
        'rest': (roost, REST_MS),
    }


def pale(frame):
    """The same hen in white: every rusty feather turns cream, the dark tail stays."""
    out = frame.astype(float)
    r, g, b = out[..., 0], out[..., 1], out[..., 2]
    hue = np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b))
    rusty = ((hue > 10) & (hue < 36) & (r - b > 40)) | ((hue > 4) & (hue < 36) & (r < 130) & (r - b > 15))
    light = np.clip((r + g) / 380, 0, 1)[..., None]
    cream = np.array((132, 116, 116)) * (1 - light) + np.array((252, 246, 230)) * light
    out[rusty, :3] = cream[rusty]
    return out.astype(np.uint8)


def build():
    atlas, clips = rusty()
    yield atlas, clips
    white = empty('hen', 'characters/hen_white', W, H, ANCHOR, 2)
    coats = {clip: {v: [pale(f) for f in frames] for v, frames in views.items()} for clip, views in clips.items()}
    for clip, (_, ms) in animations().items():
        white.add_clip(clip, coats[clip], ms)
    yield white, coats


def rusty():
    atlas, clips = empty('hen', 'characters/hen', W, H, ANCHOR, 2), {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [m.draw(v) for m in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips
