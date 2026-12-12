"""Small garden animals: wall lizard, fire salamander, cabbage-white caterpillar and earwig."""
import numpy as np
from PIL import Image, ImageDraw

from birds import blend, cone, ellipsoid, empty
from common import VIEWS, drop_specks, opaque
from solid import render

W, H, ANCHOR = 72, 64, (36, 42)
ELEVATION = np.radians(42)
TAU = 2 * np.pi
EYE = (20, 14, 20)


class Model:
    """Parts are unions of solids; `limbs` are thin lines (part of the outline), `dots` single pixels."""
    ink, scale = (32, 22, 30), 1.
    limbs, dots = (), ()

    def distance(self, p):
        return self.parts(p).min(0)

    def draw(self, view):
        out, project, f, left, se, ce = render(self, view, (W, H), ANCHOR, ELEVATION, self.ink, 60, 3.2, self.scale, detail=.8)
        image = Image.new('RGBA', (W, H))
        pen = ImageDraw.Draw(image)
        for points, colour in self.limbs:
            line = [tuple(project(q)[:2]) for q in points]
            for width, c in ((3, self.ink), (1, colour)):
                if width == 1 or colour != self.ink:
                    pen.line(line, fill=(*c, 255), width=width)
        base = np.array(image)
        mask = opaque(out)
        base[mask] = out[mask]
        for q, normal, colour in self.dots:
            n = normal[0] * f + normal[1] * left
            if n[1] * ce + normal[2] * se > .1:
                x, y, _ = project(q)
                base[int(round(y)), int(round(x))] = (*colour, 255)
        return drop_specks(base, 5)


class Lizard(Model):
    scale = .92

    def __init__(self, phase=0., bend=1., stride=0., head=0., up=0.):
        x = np.array((15, 9, 3, -3, -9, -15, -21, -27, -33), float)
        sway = np.where(x > 4, 1.2, 1.2 + .16 * (4 - x))
        self.spine = np.stack((x, bend * sway * np.sin(.2 * x + phase), 3.4 + up * np.clip((x + 4) / 18, 0, 1) - .045 * np.maximum(0, -9 - x)), -1)
        self.radii = (2.9, 3.6, 3.9, 3.7, 3, 2.3, 1.7, 1.2, .6)
        a, b = self.spine[0], self.spine[1]
        direction = (a - b) / np.linalg.norm(a - b)
        self.skull = a + direction * 4.5 + (0, head, .5)
        self.tip = self.skull + direction * 4.4 + (0, head * .7, -.5)
        self.legs = []
        for i, side, swing in ((1, 1, 1), (1, -1, -1), (4, 1, -1), (4, -1, 1)):
            hip = self.spine[i]
            reach = stride * swing * np.sin(phase)
            lift = max(0, stride * swing * np.cos(phase)) * .25
            elbow = hip + (2.2 if i == 1 else -2 + reach * .3, side * 5.2, .2)
            foot = hip + ((4.5 if i == 1 else 1.5) + reach, side * 8, 0)
            foot[2] = .8 + lift
            self.legs.append((hip, elbow, foot))
        n = self.skull + (0, 0, 0)
        self.dots = [(n + (1, s * 2.5, 1.4), np.array((.3, s * .7, .6)), EYE) for s in (-1, 1)]
        self.limbs = [([foot, foot + (2.6, s * t, 0)], (148, 124, 92)) for (_, _, foot), s in zip(self.legs, (1, -1, 1, -1)) for t in (-.6, 2)]

    def parts(self, p):
        d = np.full((3, len(p)), 99.)
        for a, b, ra, rb in zip(self.spine, self.spine[1:], self.radii, self.radii[1:]):
            d[0] = np.minimum(d[0], cone(p * (1, 1, 1.25), a * (1, 1, 1.25), b * (1, 1, 1.25), ra, rb))
        d[1] = cone(p, self.skull - (1.5, 0, 0), self.tip, 3.1, 1.5)
        for hip, elbow, foot in self.legs:
            d[2] = np.minimum(d[2], np.minimum(cone(p, hip, elbow, 1.9, 1.5), cone(p, elbow, foot, 1.5, 1)))
        return d

    def colours(self, p, part):
        c = np.full((len(p), 3), (156, 130, 92), float)
        line = np.interp(p[:, 0], self.spine[::-1, 0], self.spine[::-1, 1])
        off = p[:, 1] - line
        r = np.interp(p[:, 0], self.spine[::-1, 0], self.radii[::-1])
        body = part == 0
        speck = np.sin(p[:, 0] * 1.7 + np.sin(off * 2.2) * 1.5) > .45
        c[body & (np.abs(off) < .9) & speck] = (84, 64, 50)
        c[body & (np.abs(off) > r * .5)] = (92, 70, 54)
        c[body & (np.abs(off) > r * .5) & (np.sin(p[:, 0] * 1.5 + 1) > .7)] = (196, 176, 128)
        c[body & (np.abs(off) > r * .42) & (np.abs(off) < r * .55)] = (198, 178, 124)
        c[(p[:, 2] < 2) & (part < 2)] = (214, 196, 150)
        c[(part == 1) & (np.sin(p[:, 0] * 2.4) * np.sin(p[:, 1] * 2.4) > .4)] = (112, 88, 64)
        c[part == 2] = (142, 116, 82)
        return c


class Salamander(Lizard):
    """Plump, slow and glossy black, with the yellow blotches that warn everybody off."""
    ink, scale = (18, 14, 22), .92

    def __init__(self, **pose):
        super().__init__(**pose)
        self.radii = (3.8, 4.4, 4.8, 4.6, 3.9, 3.1, 2.4, 1.7, .8)
        self.limbs = [(line, (58, 54, 66)) for line, _ in self.limbs]

    def parts(self, p):
        d = super().parts(p)
        d[1] = cone(p, self.skull - (1, 0, 0), self.tip - (.8, 0, 0), 4.1, 2.7)
        return d

    def colours(self, p, part):
        c = np.full((len(p), 3), (50, 46, 60), float)
        line = np.interp(p[:, 0], self.spine[::-1, 0], self.spine[::-1, 1])
        off = p[:, 1] - line
        blotch = np.abs(np.abs(off) - 2.2) < 1.5 + .5 * np.sin(p[:, 0] * .9)
        c[(part == 0) & blotch & (np.sin(p[:, 0] * .72 + (off > 0) * 1.1) > -.1) & (p[:, 2] > 2.5)] = (248, 204, 52)
        q = p - self.skull
        c[(part == 1) & (np.abs(np.abs(q[:, 1]) - 2.6) < 1.3) & (np.abs(q[:, 0]) < 2.6) & (q[:, 2] > 0)] = (248, 204, 52)
        hip = np.min([np.linalg.norm(p - elbow, axis=-1) for _, elbow, _ in self.legs], 0)
        c[(part == 2) & (hip < 2)] = (248, 204, 52)
        return c


class Caterpillar(Model):
    ink = (38, 46, 30)

    def __init__(self, phase=0., hump=1., rear=0., sway=0.):
        n = 10
        k = np.arange(n)
        wave = np.maximum(0, np.sin(phase - k * .62))
        x = 14.5 - k * 3.2 - 1.1 * hump * np.cos(phase - k * .62)
        z = 3 + 2.3 * hump * wave
        lift = np.maximum(0, 3 - k) / 3
        self.beads = np.stack((x - 2 * rear * lift, sway * lift * 3, z + 7 * rear * lift ** 1.3), -1)
        self.radii = np.array((3, 3.2, 3.3, 3.4, 3.4, 3.4, 3.4, 3.3, 3, 2.4))
        head = self.beads[0]
        self.dots = [(head + (2.2, s * 1.6, .8), np.array((.8, s * .5, .4)), EYE) for s in (-1, 1)]
        self.limbs = [([b + (0, s * 2.4, -1.2), (b[0] + .5, b[1] + s * 3, max(.2, b[2] - 3))], (86, 96, 44)) for b in self.beads[1:9] for s in (-1, 1)]

    def parts(self, p):
        return np.stack([np.linalg.norm(p - b, axis=-1) - r for b, r in zip(self.beads, self.radii)])

    def colours(self, p, part):
        q = p - self.beads[part]
        c = np.full((len(p), 3), (156, 186, 84), float)
        side = np.abs(q[:, 1])
        c[(side < .8) & (q[:, 2] > 1)] = (232, 212, 92)
        c[(side > 2.1) & (q[:, 2] < .6)] = (224, 206, 96)
        spot = (np.hypot(side - 1.7, q[:, 0]) < .85) & (q[:, 2] > 1)
        c[spot & (part > 0)] = (44, 46, 42)
        c[part == 0] = (70, 64, 50)
        return c


class Chick(Model):
    """A fluffy yellow ball on two thin legs."""
    ink, scale = (92, 58, 40), 1.15

    def __init__(self, phase=None, nod=0., yaw=0., bounce=0.):
        z = bounce
        self.body = np.array((0, 0, 9 + z))
        self.head = np.array((4.5 + 2.5 * nod, 1.5 * yaw, 17 - 9 * nod + z))
        ahead = np.array((np.cos(yaw), np.sin(yaw), -.35 - .9 * nod))
        side = np.array((-np.sin(yaw), np.cos(yaw), 0))
        self.beak = self.head + ahead * 4, self.head + ahead * 7.5
        self.dots = [(self.head + ahead * 2.6 + side * s * 3.6 + (0, 0, 1.6), ahead * .5 + side * s * .8 + (0, 0, .3), EYE) for s in (-1, 1)]
        self.limbs = []
        for s in (-1, 1):
            swing = 0 if phase is None else 3 * np.sin(phase + (s > 0) * np.pi)
            lift = 0 if phase is None else max(0, 2 * np.cos(phase + (s > 0) * np.pi))
            foot = (swing, s * 2.6, lift)
            self.limbs += [([(-.5, s * 2.4, 5 + z), foot], (226, 140, 62)), ([foot, (swing + 2.6, s * 3, lift)], (226, 140, 62))]

    def parts(self, p):
        tail = np.array((-6.5, 0, 2)) + self.body
        return np.stack((np.minimum(blend(ellipsoid(p - self.body, (7, 6, 6)), np.linalg.norm(p - self.head, axis=-1) - 4.7, 3), cone(p, self.body, tail, 4, 1.2)),
                         np.minimum.reduce([ellipsoid(p - self.body - (-1.5, s * 5.2, 0), (4.2, 1.8, 3)) for s in (-1, 1)]),
                         cone(p, *self.beak, 1.6, .6)))

    def colours(self, p, part):
        c = np.full((len(p), 3), (250, 214, 92), float)
        c[(part == 0) & (p[:, 2] < self.body[2] - 2.5)] = (255, 234, 150)
        c[part == 1] = (228, 178, 70)
        c[part == 2] = (232, 136, 60)
        return c


class Earwig(Model):
    scale = 1.02
    ink = (36, 18, 20)

    def __init__(self, phase=None, pinch=0., feel=0.):
        self.pinch = pinch
        self.limbs = []
        for i, (x, reach) in enumerate(((6, 4), (3, 0), (0, -4))):
            for s in (-1, 1):
                swing = 0 if phase is None else 2.2 * np.sin(phase + np.pi * ((i + (s > 0)) % 2))
                lift = 0 if phase is None else max(0, np.cos(phase + np.pi * ((i + (s > 0)) % 2))) * 1.5
                self.limbs.append(([(x, s * 2, 2.6), (x + reach * .5 + swing * .5, s * 5, 3.6), (x + reach + swing, s * 8, lift)], (214, 162, 92)))
        for s in (-1, 1):
            self.limbs.append(([(11, s * 1.2, 3), (15, s * (3 + feel * .6), 4.6), (20, s * (5 - feel * s), 3.6)], (150, 92, 58)))
        self.dots = [((11, s * 2, 3.8), np.array((.3, s * .4, .7)), EYE) for s in (-1, 1)]

    def parts(self, p):
        d = np.full((4, len(p)), 99.)
        d[0] = ellipsoid(p - (10.5, 0, 3), (3, 2.8, 2.2))
        d[1] = ellipsoid(p - (4.5, 0, 3), (4.5, 3.2, 2.4))
        d[2] = np.minimum(ellipsoid(p - (-6, 0, 2.8), (8.5, 3.7, 2.5)), ellipsoid(p - (-11, 0, 2.8), (3.5, 3.4, 2.2)))
        for s in (-1, 1):
            a, b, e = np.array((-13, s * 1.6, 2.6)), np.array((-17.5, s * (3.6 + self.pinch), 2.6)), np.array((-22, s * (.7 + self.pinch), 2.6))
            d[3] = np.minimum(d[3], np.minimum(cone(p, a, b, 1.5, 1.1), cone(p, b, e, 1.1, .6)))
        return d

    def colours(self, p, part):
        c = np.full((len(p), 3), (122, 62, 42), float)
        c[(part == 2) & (np.sin(p[:, 0] * 2.3) > .5)] = (84, 40, 34)
        c[part == 1] = (164, 96, 54)
        c[(part == 1) & (np.abs(p[:, 1]) > 2)] = (206, 156, 92)
        c[(part == 1) & (np.abs(p[:, 1]) < .5)] = (96, 50, 38)
        c[part == 0] = (112, 46, 36)
        c[part == 3] = (188, 120, 62)
        return c


def animations():
    still = [(0, 0), (0, .6), (2, 1.6), (2, 1.8), (0, 1.2), (-2, 1.6), (-2, .8), (0, .2)]
    return {
        'lizard': {
            # Frames 0-9: it darts; 10-15: it freezes and peers about.
            'dart': ([Lizard(phase=TAU * i / 5, stride=3.4) for i in range(10)] + [Lizard(head=h, up=u, bend=.8) for h, u in ((0, .4), (0, 1.4), (1.6, 1.8), (1.6, 1.8), (-1.4, 1.6), (0, .8))],
                     [38] * 10 + [260, 320, 420, 300, 460, 240]),
            'idle': ([Lizard(head=h, up=u, bend=.8) for h, u in still], [420, 320, 360, 420, 300, 380, 360, 420]),
        },
        'salamander': {
            'crawl': ([Salamander(phase=TAU * i / 12, stride=3) for i in range(12)], [90] * 12),
            'idle': ([Salamander(head=h, up=u, bend=.7) for h, u in still], [520, 400, 420, 500, 360, 440, 400, 520]),
        },
        'caterpillar': {
            'crawl': ([Caterpillar(phase=TAU * i / 12) for i in range(12)], [100] * 12),
            'idle': ([Caterpillar(hump=.15, rear=r, sway=s, phase=1) for r, s in ((0, 0), (.4, 0), (.9, .3), (1, -.5), (.9, .6), (.5, 0))], [500, 160, 220, 260, 260, 180]),
        },
        'chick': {
            'walk': ([Chick(phase=TAU * i / 8, bounce=.8 * abs(np.sin(TAU * i / 8))) for i in range(8)], [42] * 8),
            'peck': ([Chick(nod=n) for n in (0, .5, 1, .8, 1, .4)], [120, 50, 90, 60, 100, 70]),
            'idle': ([Chick(yaw=y, bounce=b) for y, b in ((0, 0), (0, .5), (.7, .3), (.7, 0), (-.7, .3), (0, 0))], [240, 160, 260, 220, 280, 180]),
        },
        'earwig': {
            'scuttle': ([Earwig(phase=TAU * i / 8, feel=np.sin(TAU * i / 8)) for i in range(8)], [48] * 8),
            'idle': ([Earwig(pinch=k, feel=f) for k, f in ((0, 0), (0, 2), (.8, -1), (1.8, 2), (1.8, 0), (.4, -2))], [300, 240, 200, 260, 320, 200]),
        },
    }


def build():
    for name, sheet in animations().items():
        atlas, clips = empty('small', f'creatures/{name}', W, H, ANCHOR, 2), {}
        for clip, (models, ms) in sheet.items():
            clips[clip] = {v: [m.draw(v) for m in models] for v in VIEWS}
            atlas.add_clip(clip, clips[clip], ms)
        yield atlas, clips
