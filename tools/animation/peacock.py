"""Chiara Pfauragni (Indian Peacock / Pfau): iridescent royal-blue neck & breast, delicate 3-plume
head crown, copper-bronze folded wings, and a grand shimmering fanned emerald-turquoise train
studded with golden-sapphire eye-spots (Pfauenaugen).

Built with the exact 3D SDF cel-shaded pixel-art pipeline used by birds.py, marten.py, and solid.py.

Run: uv run --with numpy --with pillow --with scipy python tools/animation/peacock.py
"""
import numpy as np
from PIL import Image, ImageDraw

from birds import ELEVATION, blend, cone, ellipsoid, empty, turn
from common import VIEWS, drop_specks, opaque
from solid import render

W, H, ANCHOR = 168, 144, (84, 118)
TAU = 2 * np.pi
INK = (26, 20, 36)
EYE = (20, 14, 24)
LEG = (126, 114, 102)

BODY, NECK, HEAD, BEAK, CREST, WING, TRAIN = range(7)

BLUE_RICH = np.array((30, 88, 198), float)
BLUE_DEEP = np.array((22, 52, 146), float)
BLUE_SHINE = np.array((56, 152, 232), float)
BRONZE = np.array((162, 134, 78), float)
BRONZE_DARK = np.array((102, 86, 54), float)
BEAK_COL = np.array((214, 196, 152), float)
CHEEK = np.array((244, 242, 234), float)
EMERALD = np.array((44, 150, 96), float)
EMERALD_DARK = np.array((26, 106, 72), float)
TURQUOISE = np.array((48, 192, 198), float)
GOLD = np.array((232, 192, 66), float)
SAPPHIRE = np.array((34, 48, 148), float)
COPPER = np.array((186, 114, 46), float)


class Peacock:
    scale = 1.48

    def __init__(self, pose):
        self.yaw = float(pose.get('yaw', 0.))
        self.nod = float(pose.get('nod', 0.))
        self.bob = float(pose.get('bob', 0.))
        self.shimmer = float(pose.get('shimmer', 0.))
        self.fan_open = float(pose.get('fan_open', 1.0))
        self.stride = float(pose.get('stride', 0.))
        self.head_pos = np.array((12.5, 0., 36.5 + self.bob))
        self.chest_pos = np.array((5.5, 0., 20.5 + self.bob * .45))
        self.rump_pos = np.array((-6.5, 0., 18.0 + self.bob * .3))
        self.fan_center = np.array((-10.5, 0., 27.5 + self.bob * .35))

    def in_head(self, p):
        return turn(turn(p - self.head_pos, -self.yaw, 'yaw'), -self.nod, 'pitch')

    def parts(self, p):
        d = np.full((7, len(p)), 99.)

        # Plump sculpted bird torso
        body = blend(
            ellipsoid(p - self.chest_pos, (10.5, 7.2, 8.2)),
            ellipsoid(p - self.rump_pos, (9.8, 7.6, 7.5)),
            4.0
        )
        d[BODY] = body

        # Graceful S-curved slender royal-blue peacock neck
        neck_mid = np.array((10.8, 0., 28.5 + self.bob * .75))
        n1 = cone(p, self.chest_pos + (3.2, 0., 2.2), neck_mid, 4.4, 2.9)
        n2 = cone(p, neck_mid, self.head_pos + (-1.0, 0., -2.2), 2.9, 2.6)
        d[NECK] = blend(n1, n2, 2.2)

        # Delicate aristocratic head + sleek beak + 3-plume crown (Pfauenkrone)
        h = self.in_head(p)
        d[HEAD] = ellipsoid(h, (5.4, 4.4, 4.6))
        d[BEAK] = cone(h, np.array((4.2, 0., -.6)), np.array((10.4, 0., -1.4)), 1.7, .35)

        crest = np.full(len(p), 99.)
        for angle, dy in ((-22, -1.6), (0, 0.), (22, 1.6)):
            tip = np.array((-1.8 + angle * .07, dy, 10.6))
            stem = cone(h, np.array((-1.2, dy * .4, 4.0)), tip, .55, .45)
            bulb = ellipsoid(h - tip, (1.45, 1.25, 1.35))
            crest = np.minimum(crest, np.minimum(stem, bulb))
        d[CREST] = crest

        # Folded bronze-gold wings tucked sleekly along flanks
        wings = np.full(len(p), 99.)
        for side in (-1, 1):
            wc = np.array((-.5, side * 6.4, 20.8 + self.bob * .35))
            wing = ellipsoid(turn(p - wc, 10, 'pitch'), (10.4, 2.5, 5.2))
            wings = np.minimum(wings, wing)
        d[WING] = wings

        # Grand fanned peacock train tilted proudly behind the back!
        # Transform into fan frame (fan plane is Y-Z tilted backward by ~16 deg)
        fp = turn(p - self.fan_center, -16 - self.shimmer * 2.5, 'pitch')
        # Fan radius & angle in the Y-Z plane (semi-circular/crescent plume fan)
        rx = 2.4
        ry = 25.5 * self.fan_open
        rz = 23.0 * self.fan_open
        fan_disc = ellipsoid(fp - (0., 0., 7.5), (rx, ry, rz))
        # Trim the bottom edge cleanly above ground and keep thick plume contour
        bottom_cut = -(fp[:, 2] + 8.5)
        d[TRAIN] = np.maximum(fan_disc, bottom_cut)

        self.h = h
        self.fp = fp
        return d

    def distance(self, p):
        d = self.parts(p)
        core = blend(blend(d[BODY], d[NECK], 2.4), d[HEAD], 1.8)
        core = np.minimum(core, d[WING])
        return np.minimum(np.minimum(core, d[TRAIN]), np.minimum(d[BEAK], d[CREST]))

    def colours(self, p, part):
        h = self.h
        fp = self.fp
        c = np.full((len(p), 3), BLUE_RICH, float)

        # Iridescent royal-blue breast & shimmering turquoise highlights on neck
        body = part == BODY
        c[body & (p[:, 0] < self.chest_pos[0] - 2.0)] = EMERALD_DARK
        c[body & (p[:, 0] >= self.chest_pos[0] - 2.0)] = BLUE_RICH
        neck = part == NECK
        c[neck] = np.where((np.sin(p[neck, 2] * .9 + p[neck, 1] * .5) > .35)[:, None], BLUE_SHINE, BLUE_RICH)

        # Head with iconic white facial patch around eye
        head = part == HEAD
        c[head] = BLUE_RICH
        c[head & (np.abs(h[:, 1]) > 2.4) & (h[:, 0] > -.5) & (h[:, 2] < 1.8) & (h[:, 2] > -2.0)] = CHEEK
        c[part == BEAK] = BEAK_COL
        c[part == CREST] = np.where((h[part == CREST, 2] > 9.0)[:, None], GOLD, BLUE_SHINE)

        # Warm bronze-scalloped wings with fine feather barring
        wing = part == WING
        bar = np.sin(p[wing, 0] * 1.4 + p[wing, 2] * .5) > .2
        c[wing] = np.where(bar[:, None], BRONZE, BRONZE_DARK)

        # Spectacular fanned peacock train with radial plume streaks & concentric Pfauenaugen (ocelli)!
        train = part == TRAIN
        if train.any():
            ty = fp[train, 1]
            tz = fp[train, 2] - 2.0
            rad = np.hypot(ty, tz)
            ang = np.arctan2(ty, np.maximum(tz, -12.0))

            # Radial feather shafts shimmering between emerald & turquoise
            plume = np.sin(ang * 26.0 + self.shimmer * 1.4) > .25
            tc = np.where(plume[:, None], EMERALD, EMERALD_DARK)
            tc = np.where((rad > 20.5)[:, None], TURQUOISE, tc)

            # Paint 2 concentric rings of authentic peacock eye-spots (gold -> copper -> turquoise -> sapphire core!)
            ocelli = []
            for r_ring, count in ((12.5, 5), (20.0, 9)):
                for k in range(count):
                    a = -1.25 + (2.5 * k / max(1, count - 1))
                    ocelli.append((r_ring * np.sin(a), r_ring * np.cos(a) + 3.0))

            for oy, oz in ocelli:
                dist = np.hypot((ty - oy) * 1.15, (tz - oz) * .95)
                tc = np.where((dist < 3.4)[:, None], GOLD, tc)
                tc = np.where((dist < 2.5)[:, None], COPPER, tc)
                tc = np.where((dist < 1.9)[:, None], TURQUOISE, tc)
                tc = np.where((dist < 1.15)[:, None], SAPPHIRE, tc)

            c[train] = tc
        return c

    def draw(self, view):
        out, project, f, left, se, ce = render(
            self, view, (W, H), ANCHOR, ELEVATION, INK, 92 * self.scale, 2.6, self.scale, detail=1.15
        )
        full = (out[..., 3] > 127) & ~(out[..., :3] == INK).all(-1)

        def face(q):
            return turn(turn(np.array(q, float), self.nod, 'pitch'), self.yaw, 'yaw')

        def toward(q):
            n = q[0] * f + q[1] * left
            return (n[1] * ce + q[2] * se) / np.linalg.norm(q)

        # Glossy dark diva eyes with bright catchlight
        for side in (-1, 1):
            q = face((2.6, side * 3.5, .8))
            if toward(q) < .16:
                continue
            ex, ey, _ = project(q + self.head_pos)
            ex, ey = int(round(ex)), int(round(ey))
            if not (1 <= ey < H - 1 and 1 <= ex < W - 1) or not full[ey, ex]:
                continue
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if abs(dx) + abs(dy) <= 1 and full[ey + dy, ex + dx]:
                        out[ey + dy, ex + dx] = (*EYE, 255)
            out[ey - 1, ex] = (255, 252, 244, 255)

        # Slender peacock legs & splayed toes (drawn behind opaque body, matching birds.py)
        leg_img = Image.new('RGBA', (W, H))
        pen = ImageDraw.Draw(leg_img)
        for s in (-1, 1):
            step_x = s * self.stride * 4.5
            step_z = max(0., s * self.stride) * 3.2
            hip = (0., s * 3.4, 15.5)
            knee = (-1.5 + step_x * .4, s * 3.6, 8.2 + step_z * .5)
            foot = (1.2 + step_x, s * 3.8, .6 + step_z)
            a, k, b = project(hip), project(knee), project(foot)
            pen.line((a[0], a[1], k[0], k[1], b[0], b[1]), fill=(*INK, 255), width=5)
            for tx, ty in ((4.5, 0), (3.4, 2.2), (3.4, -2.2), (-2.6, 0)):
                t = project((foot[0] + tx, foot[1] + ty, foot[2]))
                pen.line((b[0], b[1], t[0], t[1]), fill=(*INK, 255), width=3)
                pen.line((b[0], b[1], t[0], t[1]), fill=(*LEG, 255), width=1)
            pen.line((a[0], a[1], k[0], k[1], b[0], b[1]), fill=(*LEG, 255), width=2)
        legs = np.array(leg_img)
        mask = opaque(out)
        legs[mask] = out[mask]
        return drop_specks(legs, 6)


def animations():
    # Idle: proud #HiddenGem posing — head glances left/right, fanned train shimmers!
    idle = []
    yaws = (0, 12, 26, 26, 8, -10, -26, -26, -10, 0)
    for i in range(10):
        f = i / 10
        idle.append(dict(
            yaw=yaws[i],
            nod=4 * np.sin(TAU * f),
            bob=.7 * np.sin(TAU * f),
            shimmer=np.sin(2 * TAU * f),
            fan_open=.94 + .06 * np.sin(TAU * f),
            stride=0.
        ))

    # Strut: runway walk with tall neck bob and fanning train
    strut = []
    for i in range(10):
        f = i / 10
        strut.append(dict(
            yaw=10 * np.sin(TAU * f),
            nod=6 * np.sin(2 * TAU * f),
            bob=1.4 * abs(np.sin(TAU * f)),
            shimmer=np.sin(2 * TAU * f),
            fan_open=.92 + .08 * abs(np.sin(TAU * f)),
            stride=np.sin(TAU * f)
        ))
    return {'idle': (idle, [175] * 10), 'strut': (strut, [90] * 10)}


def build():
    atlas = empty('peacock', 'creatures/peacock', W, H, ANCHOR, 2)
    clips = {}
    for clip, (poses, ms) in animations().items():
        clips[clip] = {v: [Peacock(pose).draw(v) for pose in poses] for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips


if __name__ == '__main__':
    atlas, clips = build()
    atlas.save()
    print(f'peacock: {", ".join(clips)}')
