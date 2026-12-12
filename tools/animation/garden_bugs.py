"""Garden creatures the micro events still lacked: common toad, beetles, black ant and a millipede.

    uv run --with numpy --with pillow --with scipy tools/animation/garden_bugs.py

Same solid-model pipeline as small.py (five drawn views, east views mirrored, resolution 2):
- common_toad (Bufo bufo): idle (throat pumps), walk (toads crawl rather than hop), strike (lunge), gulp (eyes pressed shut)
- bombardier_beetle (Brachinus crepitans): idle, run, spray (abdomen tip swung up toward the threat)
- ladybird (Coccinella septempunctata): idle, walk, bleed (yellow droplets at the leg joints), fly (elytra open)
- black_ant (Lasius niger): idle, walk, carry (a pale pupa in the mandibles)
- dung_beetle (Geotrupes stercorarius): idle, walk, dig
- burying_beetle (Nicrophorus vespillo): idle, walk, dig
- millipede (Tachypodoiulus niger): crawl, coil (rolls into a flat spiral)
"""
import numpy as np

from birds import cone, ellipsoid, empty
from common import VIEWS
from small import ANCHOR, EYE, H, W, Model

TAU = 2 * np.pi


# ---------------------------------------------------------------------------------------------
# Common toad
# ---------------------------------------------------------------------------------------------

class Toad(Model):
    """Squat and warty, raised copper eyes with a horizontal pupil, big parotoid glands behind them."""
    ink, scale = (34, 24, 18), 1.5

    def __init__(self, phase=None, throat=0., lunge=0., blink=0., rise=0.):
        self.lunge, self.throat, self.blink = lunge, throat, blink
        bob = 0 if phase is None else .5 * abs(np.sin(phase))
        self.body = np.array((-2 + lunge * 1.5, 0, 5.2 + bob + rise))
        self.head = np.array((6.2 + lunge * 3.5, 0, 5.6 + bob + rise + lunge * 1.6))
        self.eyes = [self.head + (1.3, s * 3.0, 3.1 - blink * 1.4) for s in (-1, 1)]
        self.legs = []
        for side in (-1, 1):
            swing = 0 if phase is None else 2.4 * np.sin(phase + (side > 0) * np.pi)
            lift = 0 if phase is None else max(0, np.cos(phase + (side > 0) * np.pi)) * 1.2
            shoulder = self.body + (5.5, side * 4.2, -1.4)
            hand = np.array((9.5 + swing + lunge * 2.5, side * 6, .8 + lift))
            self.legs.append((shoulder, (shoulder + hand) / 2 + (0, side * 1.8, .4), hand, 1.35))
            hip = self.body + (-5, side * 4.8, -1)
            knee = np.array((1.5 - swing * .6, side * 8.6, 2.4 + lift * .5))
            foot = np.array((-6 - swing * .4, side * 7.6, .9))
            self.legs.append((hip, knee, foot, 2.))
        self.dots = []
        self.limbs = [([foot, foot + (2.2, side * t, 0)], (150, 108, 68)) for (_, _, foot, _), side in zip(self.legs, (-1, -1, 1, 1)) for t in (-.8, 1.2)]

    def parts(self, p):
        d = np.full((5, len(p)), 99.)
        d[0] = ellipsoid(p - self.body, (9.5, 7.6, 5))
        d[1] = np.minimum(ellipsoid(p - self.head, (5.4, 6.2, 3.4)),
                          ellipsoid(p - self.head - (1.6, 0, -2.4 - self.throat * .8), (3.2, 3.6, 1.2 + self.throat)))
        d[2] = np.minimum.reduce([ellipsoid(p - self.head - (-3.4, s * 3.9, 2), (2.9, 1.7, 1.5)) for s in (-1, 1)])
        for a, b, c, r in self.legs:
            d[3] = np.minimum(d[3], np.minimum(cone(p, a, b, r, r * .8), cone(p, b, c, r * .8, r * .55)))
        d[4] = np.minimum.reduce([np.linalg.norm(p - e, axis=-1) - (2. - self.blink * .8) for e in self.eyes])
        return d

    def colours(self, p, part):
        c = np.full((len(p), 3), (134, 98, 62), float)
        wart = np.sin(p[:, 0] * 2.1 + np.sin(p[:, 1] * 1.7) * 2) * np.sin(p[:, 1] * 2.3 + p[:, 0] * .4) > .5
        c[wart & (part < 2)] = (96, 68, 44)
        c[(part == 0) & (p[:, 2] > self.body[2] + 3) & (np.abs(p[:, 1]) < 1)] = (164, 128, 82)
        low = p[:, 2] < self.head[2] - 1.4
        c[low & (part < 2)] = (214, 194, 150)
        q = p - self.head
        mouth = (part == 1) & (q[:, 0] > 2.5) & (np.abs(q[:, 2] + .9) < .45)
        c[mouth] = (70, 46, 32)
        c[part == 2] = (170, 126, 78)
        c[part == 3] = (126, 92, 58)
        # Eye: copper iris with a dark horizontal pupil; shut eyes show only the lid
        eye = part == 4
        c[eye] = (232, 156, 58) if self.blink < .5 else (120, 88, 56)
        if self.blink < .5:
            near = np.min([np.abs(p[:, 2] - e[2]) for e in self.eyes], 0)
            front = np.min([p[:, 0] - e[0] for e in self.eyes], 0) > -.6
            c[eye & (near < .5) & front] = (24, 16, 14)
            c[eye & (p[:, 2] > np.max([e[2] for e in self.eyes]) + 1.3)] = (126, 92, 58)
        return c


# ---------------------------------------------------------------------------------------------
# Beetles: one body plan, species by colour, size and proportions
# ---------------------------------------------------------------------------------------------

class Beetle(Model):
    ink = (22, 18, 20)
    length = 1.          # body length factor
    dome = .9            # height of the elytra relative to their width
    pronotum_w = .8      # width of the pronotum relative to the elytra
    antenna = (150, 92, 58)
    club = None          # colour of clubbed antenna tips (burying beetle)

    def __init__(self, phase=None, feel=0., tilt=0., dig=0., bleed=False, carry=False, fly=None):
        L = self.length
        self.tilt, self.dig, self.bleed = tilt, dig, bleed
        # fly: wing-beat phase 0..1; the elytra open sideways and the hind wings beat beneath them
        self.fly = fly
        up = tilt * 4
        self.head = np.array((9 * L - dig * 1.5, 0, 2.8 - dig * 1.4))
        self.pro = np.array((5.2 * L, 0, 3.2))
        self.ely = np.array((-3 * L, 0, 3.3 + up * .4))
        self.tip = np.array((-11 * L, 0, 3 + up))
        self.limbs = []
        joints = []
        for i, (x, reach) in enumerate(((5 * L, 4), (1.5 * L, 0), (-2.5 * L, -4))):
            for s in (-1, 1):
                k = (i + (s > 0)) % 2
                swing = 0 if phase is None else 2.4 * np.sin(phase + np.pi * k)
                lift = 0 if phase is None else max(0, np.cos(phase + np.pi * k)) * 1.4
                if dig and i == 0:
                    swing += 2.5 * np.sin(dig * TAU)
                    lift += 1.2
                knee = (x + reach * .5 + swing * .5, s * 5.4, 3.8)
                foot = (x + reach + swing, s * 8.2 * self.pronotum_w ** .3, lift)
                self.limbs.append(([(x, s * 2, 2.4), knee, foot], self.leg_colour()))
                joints.append(knee)
        for s in (-1, 1):
            tip = (14 * L + feel * .8, s * (4.6 - feel * s * .8), 4.2 - dig * 2)
            self.limbs.append(([(10.4 * L - dig * 1.5, s * 1.2, 3.2 - dig * 1.4), (12.5 * L, s * 3, 4.6 - dig), tip], self.antenna))
            if self.club:
                self.limbs.append(([tip, (tip[0] + 1.4, tip[1] + s * .6, tip[2])], self.club))
        self.dots = [((self.head[0] + 1.2, s * 1.9, self.head[2] + .8), np.array((.4, s * .6, .6)), EYE) for s in (-1, 1)]
        if bleed:
            self.dots += [(j, np.array((0, 0, 1)), (250, 214, 64)) for j in joints[:4]]
        self.carry = carry

    def leg_colour(self):
        return (60, 50, 50)

    def parts(self, p):
        d = np.full((5 if self.fly is not None else 4, len(p)), 99.)
        L = self.length
        d[0] = ellipsoid(p - self.head, (2.6 * L, 2.4, 1.8))
        d[1] = ellipsoid(p - self.pro, (3 * L, 4.1 * self.pronotum_w, 2.4))
        mid = (self.ely + self.tip) / 2
        span = np.linalg.norm(self.ely - self.tip) / 2 + 4.4 * L
        axis = (self.tip - self.ely) / np.linalg.norm(self.tip - self.ely)
        q = p - mid
        along = q @ axis
        across = q - along[:, None] * axis
        d[2] = np.sqrt((along / span) ** 2 + (across[:, 1] / 4.6) ** 2 + (across[:, 2] / (4.6 * self.dome)) ** 2) * min(span, 4.6) - min(span, 4.6)
        if self.fly is not None:
            beat = np.sin(self.fly * TAU)
            # Elytra lifted and swung apart, hind wings spread out wide beneath them
            d[2] = np.minimum.reduce([ellipsoid(p - mid - (2, s * 3.6, 4.2), (span * .8, 2.6, 1.7)) for s in (-1, 1)])
            d[4] = np.minimum.reduce([ellipsoid(p - mid - (-1, s * (6.2 + beat * .8), 2.2 + beat * 1.6), (span * .75, 3.6, .25)) for s in (-1, 1)])
        if self.carry:
            d[3] = ellipsoid(p - (self.head + (3.4, 0, .4)), (2.2, 1.3, 1.3))
        return d

    def colours(self, p, part):
        raise NotImplementedError


class Bombardier(Beetle):
    length, dome, pronotum_w = .82, .75, .68
    antenna = (204, 112, 52)

    def leg_colour(self):
        return (206, 112, 54)

    def colours(self, p, part):
        c = np.full((len(p), 3), (44, 58, 100), float)
        c[(part == 2) & (np.sin(p[:, 1] * 3.2) > .7)] = (60, 82, 132)
        c[part < 2] = (204, 104, 46)
        c[part == 0] = (196, 92, 40)
        c[part == 3] = (236, 230, 210)
        return c


class Ladybird(Beetle):
    length, dome, pronotum_w = .62, 1.15, .78
    antenna = (40, 34, 34)
    ink = (26, 14, 14)
    SPOTS = ((-.4, 0), (-2.6, 2.9), (-2.6, -2.9), (-5.2, 1.5), (-5.2, -1.5), (-7.8, 2.5), (-7.8, -2.5))

    def leg_colour(self):
        return (34, 28, 28)

    def colours(self, p, part):
        c = np.full((len(p), 3), (212, 44, 34), float)
        spot = np.zeros(len(p), bool)
        for x, y in self.SPOTS:
            spot |= np.hypot(p[:, 0] - x, p[:, 1] - y) < 1.15
        c[(part == 2) & spot] = (30, 22, 22)
        c[(part == 2) & (np.abs(p[:, 1]) < .25)] = (120, 24, 20)
        c[part == 1] = (30, 24, 24)
        c[(part == 1) & (np.abs(p[:, 1]) > 2)] = (236, 232, 220)
        c[part == 0] = (28, 22, 22)
        c[part == 3] = (236, 230, 210)
        c[part == 4] = (150, 140, 138)
        return c


class DungBeetle(Beetle):
    length, dome, pronotum_w = 1.05, .95, .95
    antenna = (60, 40, 50)
    ink = (14, 14, 24)

    def leg_colour(self):
        return (44, 40, 64)

    def colours(self, p, part):
        c = np.full((len(p), 3), (40, 46, 84), float)
        c[(part == 2) & (np.sin(p[:, 1] * 3.6) > .6)] = (58, 66, 118)
        c[p[:, 2] < 1.8] = (86, 56, 120)
        c[part == 1] = (46, 52, 96)
        c[part == 0] = (34, 38, 70)
        c[part == 3] = (110, 88, 60)
        return c


class BuryingBeetle(Beetle):
    length, dome, pronotum_w = 1.05, .7, .85
    antenna = (40, 30, 30)
    club = (226, 128, 44)

    def leg_colour(self):
        return (36, 30, 30)

    def colours(self, p, part):
        c = np.full((len(p), 3), (36, 32, 34), float)
        L = self.length
        band = ((p[:, 0] > -2.5 * L) & (p[:, 0] < .5 * L)) | ((p[:, 0] > -9 * L) & (p[:, 0] < -6 * L))
        wavy = np.sin(p[:, 1] * 1.3 + p[:, 0]) * .8
        c[(part == 2) & band & (np.abs(p[:, 1]) + wavy > .4)] = (222, 120, 42)
        c[part == 1] = (40, 34, 36)
        c[part == 0] = (34, 30, 30)
        c[part == 3] = (110, 88, 60)
        return c


# ---------------------------------------------------------------------------------------------
# Black garden ant (Lasius niger)
# ---------------------------------------------------------------------------------------------

class Ant(Model):
    ink, scale = (16, 12, 14), .9

    def __init__(self, phase=None, feel=0., carry=False):
        self.carry = carry
        self.limbs = []
        for i, (x, reach) in enumerate(((2.2, 3), (.6, 0), (-1, -3.4))):
            for s in (-1, 1):
                k = (i + (s > 0)) % 2
                swing = 0 if phase is None else 1.8 * np.sin(phase + np.pi * k)
                lift = 0 if phase is None else max(0, np.cos(phase + np.pi * k)) * 1.1
                self.limbs.append(([(x, s * .8, 2.6), (x + reach * .4 + swing * .4, s * 3.6, 3.4), (x + reach + swing, s * 6, lift)], (70, 52, 44)))
        for s in (-1, 1):
            self.limbs.append(([(6.6, s * .6, 3.2), (8, s * 1.6, 5 + feel * .5), (10.2, s * (3 - feel * s * .5), 3.6)], (76, 56, 48)))
        self.dots = [((6.4, s * 1.2, 3.6), np.array((.3, s * .7, .5)), (70, 64, 60)) for s in (-1, 1)]

    def parts(self, p):
        d = np.full((4, len(p)), 99.)
        d[0] = ellipsoid(p - (6, 0, 3), (1.9, 1.7, 1.5))
        d[1] = np.minimum(ellipsoid(p - (1.2, 0, 3), (3, 1.2, 1.2)), ellipsoid(p - (3.4, 0, 3.2), (1.3, 1.3, 1.3)))
        d[2] = ellipsoid(p - (-4.4, 0, 3.2), (3.4, 2.6, 2.3))
        if self.carry:
            d[3] = ellipsoid(p - (8.6, 0, 3), (2.4, 1.3, 1.3))
        return d

    def colours(self, p, part):
        c = np.full((len(p), 3), (44, 36, 36), float)
        c[(part == 2) & (np.sin(p[:, 0] * 3) > .6)] = (58, 48, 46)
        c[part == 3] = (240, 234, 214)
        return c


# ---------------------------------------------------------------------------------------------
# White-legged snake millipede (Tachypodoiulus niger)
# ---------------------------------------------------------------------------------------------

class Millipede(Model):
    ink, scale = (14, 12, 16), 1.

    N = 18

    def __init__(self, phase=0., coil=0.):
        k = np.arange(self.N)
        # Straight: a gently waving line; coiled: an Archimedean spiral with the head outside
        sx = 15 - k * 1.75
        sy = .7 * np.sin(phase - k * .5)
        t = (self.N - 1 - k) / (self.N - 1)
        ang = 4.4 * np.pi * (1 - t) + .3
        r = 1.8 + 5.4 * (1 - t) ** .9
        cx, cy = r * np.cos(-ang) * -1, r * np.sin(-ang)
        x = sx * (1 - coil) + cx * coil
        y = sy * (1 - coil) + cy * coil
        self.beads = np.stack((x, y, np.full(self.N, 1.9)), -1)
        self.radii = np.full(self.N, 1.55)
        self.radii[0], self.radii[-1] = 1.35, .9
        self.limbs = []
        for i in range(1, self.N - 1, 1):
            b = self.beads[i]
            a = self.beads[i - 1] - self.beads[i + 1]
            a /= max(1e-6, np.linalg.norm(a))
            side = np.array((-a[1], a[0], 0))
            wave = 0 if coil > .5 else .5 * np.sin(phase * 2 - i * .9)
            for s in (-1, 1):
                foot = b + side * s * 2.4 + np.append(a[:2] * wave, 0) + (0, 0, -1.6)
                self.limbs.append(([b + side * s * 1.1 + (0, 0, -.8), foot], (232, 228, 218)))
        head = self.beads[0]
        ahead = self.beads[0] - self.beads[1]
        ahead /= max(1e-6, np.linalg.norm(ahead))
        left = np.array((-ahead[1], ahead[0], 0))
        self.limbs += [([head + ahead * 1, head + ahead * 2.6 + left * s * 1.2 + (0, 0, .4)], (90, 80, 76)) for s in (-1, 1)]

    def parts(self, p):
        return np.stack([np.linalg.norm(p - b, axis=-1) - r for b, r in zip(self.beads, self.radii)])

    def colours(self, p, part):
        c = np.full((len(p), 3), (40, 36, 42), float)
        q = p - self.beads[part]
        c[(q[:, 2] > .9) & (np.abs(q[:, 1]) < .5)] = (92, 88, 100)
        c[part == len(self.beads) - 1] = (66, 52, 44)
        return c


# ---------------------------------------------------------------------------------------------

def animations():
    feel = [0, 1.4, -.8, 1.6, 0, -1.2]
    return {
        'common_toad': {
            'idle': ([Toad(throat=t) for t in (0, .5, .9, .5, 0, 0, .6, .2)], [380, 140, 160, 140, 520, 300, 160, 240]),
            'walk': ([Toad(phase=TAU * i / 8) for i in range(8)], [110] * 8),
            'strike': ([Toad(lunge=l, rise=r) for l, r in ((.2, .2), (.7, .5), (1, .6), (1, .6), (.6, .3), (.1, 0))], [60, 50, 90, 70, 90, 120]),
            'gulp': ([Toad(blink=b, throat=t) for b, t in ((0, .3), (.6, .5), (1, .8), (1, .8), (.6, .4), (0, 0))], [120, 90, 260, 200, 110, 260]),
        },
        'bombardier_beetle': {
            'idle': ([Bombardier(feel=f) for f in feel], [300, 220, 260, 240, 300, 220]),
            'run': ([Bombardier(phase=TAU * i / 8, feel=np.sin(TAU * i / 8)) for i in range(8)], [34] * 8),
            'spray': ([Bombardier(tilt=t) for t in (.3, .8, 1, 1, 1, .5)], [60, 60, 80, 80, 120, 160]),
        },
        'ladybird': {
            'idle': ([Ladybird(feel=f) for f in feel], [320, 260, 280, 240, 320, 260]),
            'walk': ([Ladybird(phase=TAU * i / 8, feel=np.sin(TAU * i / 8)) for i in range(8)], [60] * 8),
            'bleed': ([Ladybird(bleed=b) for b in (False, True, True, True)], [200, 300, 300, 400]),
            'fly': ([Ladybird(fly=i / 4) for i in range(4)], [40] * 4),
        },
        'black_ant': {
            'idle': ([Ant(feel=f) for f in feel], [200, 160, 180, 160, 220, 180]),
            'walk': ([Ant(phase=TAU * i / 8, feel=np.sin(TAU * i / 8)) for i in range(8)], [36] * 8),
            'carry': ([Ant(phase=TAU * i / 8, carry=True) for i in range(8)], [40] * 8),
        },
        'dung_beetle': {
            'idle': ([DungBeetle(feel=f) for f in feel], [320, 240, 280, 240, 320, 240]),
            'walk': ([DungBeetle(phase=TAU * i / 8, feel=np.sin(TAU * i / 8)) for i in range(8)], [56] * 8),
            'dig': ([DungBeetle(dig=i / 6) for i in range(6)], [90] * 6),
        },
        'burying_beetle': {
            'idle': ([BuryingBeetle(feel=f) for f in feel], [320, 240, 280, 240, 320, 240]),
            'walk': ([BuryingBeetle(phase=TAU * i / 8, feel=np.sin(TAU * i / 8)) for i in range(8)], [48] * 8),
            'dig': ([BuryingBeetle(dig=i / 6) for i in range(6)], [90] * 6),
        },
        'millipede': {
            'crawl': ([Millipede(phase=TAU * i / 10) for i in range(10)], [80] * 10),
            'coil': ([Millipede(coil=c) for c in (0, .25, .5, .75, 1, 1)], [80, 80, 80, 100, 400, 600]),
        },
    }


def build():
    for name, sheet in animations().items():
        atlas, clips = empty('garden_bugs', f'creatures/{name}', W, H, ANCHOR, 2), {}
        for clip, (models, ms) in sheet.items():
            clips[clip] = {v: [m.draw(v) for m in models] for v in VIEWS}
            atlas.add_clip(clip, clips[clip], ms)
        yield atlas, clips


if __name__ == '__main__':
    import sys
    from common import contact_sheet
    only = set(sys.argv[1:])
    for atlas, clips in build():
        if only and atlas.path.name not in only:
            continue
        atlas.save()
        rows = [[frames[0] for frames in (clip[v] for v in VIEWS)] + [clip['w'][i] for i in range(1, min(4, len(clip['w'])))] for clip in clips.values()]
        contact_sheet(rows, f'/tmp/claude-1000/-home-dh--t3-projects-igelgame/0f302d60-5540-4d7b-addf-e95aef5b8bd1/scratchpad/o/sheet_{atlas.path.name}.png', 3)
        print(f'{atlas.path.name}: {", ".join(clips)}')
