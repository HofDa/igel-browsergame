"""Sleep of the fox (curled, tail wrapped round) and the dog (stretched out, chin on its paws)."""
import numpy as np
from scipy import ndimage

from common import VIEWS, drop_specks, edge, opaque, over, polygon, smooth, warp
from dog_lying import LYING, lying
from quadrupeds import ANIMALS, View
from sleep import LIE_FRAMES, LIE_MS, REST_MS, BREATHS, warp_far

# drop: how far the body sinks; head: (neck pivot, turn in degrees, extra sink, blend); skull: the part of
# the art drawn last, over paws and tail; tail: (outline, base, tip) standing and (base, tip, curl) asleep;
# paws: {leg: slide} that still show when lying; eyes: (patch, pixel with the coat colour); lid: closed lid.
# crown: above this row the skull moves stiffly, apart from the body; arm: (elbow x, paw x, row) of a stretched foreleg.
POSES = {
    'fox': {
        'w': dict(drop=19, head=((42, 46), 24, 6, 18), skull=[(0, 0), (40, 0), (38, 36), (34, 46), (0, 46)], crown=34, paws={},
                  tail=([(77, 62), (82, 57), (92, 54), (108, 62), (108, 80), (88, 80), (80, 72)], (81, 61), (103, 70), (90, 76), (46, 80), 4),
                  eyes=[((15, 31, 22, 35), (24, 33))], lid=[(16, 33), (17, 34), (18, 34), (19, 34), (20, 34), (21, 33)]),
        'sw': dict(drop=18, head=((56, 46), 8, 10, 16), skull=[(0, 0), (56, 0), (54, 42), (46, 48), (20, 52)], crown=34, paws={},
                   tail=([(79, 58), (83, 53), (90, 51), (104, 52), (104, 70), (81, 70)], (82, 59), (98, 59), (87, 74), (48, 80), 3),
                   eyes=[((38, 33, 43, 38), (36, 32)), ((28, 32, 30, 37), (32, 32))],
                   lid=[(38, 36), (39, 37), (40, 37), (41, 37), (42, 37), (43, 36), (28, 36), (29, 37), (30, 37)]),
        's': dict(drop=17, head=((57, 26), 0, 15, 12), skull=[(36, 0), (80, 0), (78, 40), (63, 46), (51, 46), (36, 40)], crown=46, paws={'NF': 2, 'FF': 2}, spread=3,
                  tail=([(72, 56), (90, 56), (90, 78), (71, 78)], (71, 66), (85, 66), (80, 77), (44, 82), 3),
                  eyes=[((48, 29, 54, 34), (56, 32)), ((60, 29, 66, 34), (58, 32))],
                  lid=[(49, 32), (50, 33), (51, 33), (52, 33), (53, 32), (61, 32), (62, 33), (63, 33), (64, 33), (65, 32)]),
        'n': dict(drop=17, head=((64, 18), 0, 12, 12), skull=[(40, 0), (88, 0), (84, 39), (44, 39)], crown=38, paws={}, spread=6, behind=True,
                  tail=([(57, 67), (71, 67), (74, 90), (54, 90)], (64, 67), (64, 84), (68, 79), (100, 81), -2), eyes=[], lid=[]),
        'nw': dict(drop=15, head=((56, 42), 18, 10, 16), skull=[(0, 0), (58, 0), (56, 34), (50, 37), (20, 42)], crown=30, paws={}, behind=True,
                   tail=([(74, 70), (77, 62), (85, 58), (100, 74), (100, 84), (80, 84)], (79, 63), (92, 78), (85, 74), (44, 77), 4), eyes=[], lid=[]),
    },
    'dog': {
        'w': dict(drop=17, reach=10, arch=8, head=((42, 38), 0, 20, 26), skull=[(0, 0), (46, 0), (46, 30), (39, 38), (29, 45), (0, 45)], crown=46, paws={'NH': 4}, arm=(36, 11, 77),
                  tail=([(75, 0), (74, 32), (82, 39), (94, 32), (94, 0)], (80, 37), (80, 14), (78, 64), (104, 72), 3),
                  eyes=[((19, 20, 25, 25), (26, 22))], lid=[(20, 23), (21, 24), (22, 24), (23, 24), (24, 23)]),
        'sw': dict(drop=17, squash=7, reach=10, arch=5, head=((52, 36), 0, 18, 24), skull=[(0, 0), (56, 0), (55, 29), (52, 38), (44, 47), (28, 47), (20, 42)], crown=40, paws={'NF': -2, 'FF': -3}, paws_on_top=True, square=True,
                   tail=([(66, 0), (72, 29), (85, 34), (92, 20), (90, 0)], (77, 32), (73, 11), (73, 60), (99, 69), 3),
                   eyes=[((35, 20, 41, 25), (42, 23)), ((27, 20, 29, 25), (31, 22))],
                   lid=[(36, 23), (37, 24), (38, 24), (39, 24), (40, 23), (27, 23), (28, 24), (29, 24)]),
        's': dict(drop=16, head=((57, 20), 0, 16, 12), skull=[(34, 0), (80, 0), (78, 24), (68, 33), (64, 36), (50, 36), (46, 33), (36, 26)], crown=32, paws={'NF': 4, 'FF': 4}, spread=5,
                  tail=([(70, 48), (70, 36), (74, 26), (86, 22), (86, 48)], (70, 44), (79, 28), (72, 66), (94, 72), 2),
                  eyes=[((48, 18, 54, 23), (56, 18)), ((60, 18, 66, 23), (57, 18))],
                  lid=[(49, 21), (50, 22), (51, 22), (52, 22), (53, 21), (60, 21), (61, 22), (62, 22), (63, 22), (64, 21)]),
        'n': dict(drop=18, head=((57, 10), 0, 9, 12), skull=[(36, 0), (78, 0), (71, 21), (67, 29), (46, 29), (38, 22)], crown=29, paws={}, spread=4, behind=True, round=True,
                  tail=([(69, 20), (82, 20), (82, 48), (71, 48), (71, 36)], (72, 46), (70, 26), (65, 71), (90, 74), -2), eyes=[], lid=[]),
        'nw': dict(drop=15, reach=10, arch=6, head=((50, 32), 0, 15, 24), skull=[(0, 0), (54, 0), (51, 29), (44, 32), (34, 40), (20, 40)], crown=40, paws={}, behind=True,
                   tail=([(70, 0), (72, 32), (76, 41), (80, 42), (94, 34), (94, 0)], (76, 38), (76, 18), (75, 63), (101, 72), 3), eyes=[], lid=[]),
    },
}
# Ground line of each view (the lowest paw row of the side the animal lies on).
FLOOR = {'fox': {'w': 84, 'sw': 83, 's': 84, 'n': 84, 'nw': 82}, 'dog': {'w': 76, 'sw': 78, 's': 76, 'n': 76, 'nw': 76}}
LID = (40, 18, 30)


def close_eyes(art, pose):
    for (x0, y0, x1, y1), (cx, cy) in pose['eyes']:
        patch = art[y0:y1 + 1, x0:x1 + 1]
        tone = patch[..., :3].astype(int).sum(-1)
        patch[(tone < 330) | (tone > 600)] = art[cy, cx]
    for x, y in pose['lid']:
        art[y, x] = (*LID, 255)
    return art


class Sleeper:
    def __init__(self, animal, name, art, asleep):
        spec = ANIMALS[animal]
        self.pose, self.floor = POSES[animal][name], FLOOR[animal][name]
        self.view = view = View(close_eyes(art, self.pose) if asleep else art, name, spec['views'][name], spec['outline'])
        self.trunk, self.tail = view.body.copy(), None
        if self.pose['tail']:
            mask = polygon(art.shape[:2], self.pose['tail'][0]) & opaque(self.trunk)
            self.tail = np.where(mask[..., None], self.trunk, 0).astype(np.uint8)
            self.trunk[mask] = 0
            self.trunk = drop_specks(self.trunk, 40)
            self.trunk[edge(opaque(self.trunk)) & ndimage.binary_dilation(mask)] = (*spec['outline'], 255)
        skull = polygon(art.shape[:2], self.pose['skull'])
        if self.pose.get('round'):
            full = opaque(self.trunk)
            lean = np.zeros_like(full)
            lean[:, 35:80] = full[:, 79:34:-1]  # as round on the tail side as on the other
            self.trunk[~lean & (view.xx > 57) & (view.yy > 28)] = 0
            self.trunk[edge(opaque(self.trunk)) & (view.xx > 60) & (view.yy > 30)] = (*spec['outline'], 255)
            xs, base = np.nonzero(opaque(self.trunk)[50:].any(0))[0], np.nonzero(opaque(self.trunk).any(1))[0][-1]
            corner = np.minimum(view.xx - xs[0], xs[-1] - view.xx) + 1.4 * (base - view.yy) < 8
            self.trunk[corner & (view.yy > 40)] = 0
            self.trunk[edge(opaque(self.trunk)) & (view.yy > 50)] = (*spec['outline'], 255)
        self.outline, self.art = spec['outline'], art
        self.head = np.where(skull[..., None], view.body, 0).astype(np.uint8)
        self.plain = np.where((skull & (view.yy < 27))[..., None], 0, self.trunk).astype(np.uint8)
        self.trunk[skull & (view.yy < self.pose['crown'])] = 0

    def settle(self, p, breath, stiff=False):
        view, pose = self.view, self.pose
        xx, yy = view.xx, view.yy
        (px, py), turn, sink, width = pose['head']
        body_p, head_p = smooth(p / .8), smooth((p - .25) / .75)
        side = view.spec['body'] is not None
        near = smooth((px + pose.get('reach', 4) - xx) / width) if side else np.zeros_like(xx)
        if stiff:
            near = np.ones_like(xx)
        angle = -np.radians(turn) * head_p * near
        rx, ry = xx - px, yy - py
        dx = rx * np.cos(angle) - ry * np.sin(angle) - rx
        dy = rx * np.sin(angle) + ry * np.cos(angle) - ry + pose['drop'] * body_p + near * sink * head_p
        up = np.clip((self.floor - pose['drop'] - yy) / 30, 0, 1)
        dy = dy + up * (1 - near) * (pose.get('squash', 2) * body_p - 2.2 * breath) - near * .5 * breath
        if side and 'arch' in pose:
            # A lying back is round: it slopes down to the neck and over the rump.
            rear, front = view.spec['body']
            slope = smooth((front + 31 - xx) / 20) + .9 * smooth((xx - rear + 12) / 14) ** 2
            dy = dy + pose['arch'] * np.clip((self.floor - pose['drop'] - yy) / 22, 0, 1) * slope * (1 - near) * body_p
        centre = sum(view.spec['body']) / 2 + 6 if side else px
        spread = pose.get('spread', 1.5)
        dx = dx + np.clip((xx - centre) / 14 if not side else (xx - centre) / 30, -1, 1) * (1 - near) * (spread * body_p + .7 * breath)
        if not side or stiff:
            return dx, dy
        # The chest stays on the ground; only the head may bend lower.
        return dx, np.where(yy > py + 12, np.minimum(dy, np.maximum(0, self.floor - yy)), dy)

    def swing_tail(self, p, breath):
        """Carries the tail from where it hangs to where it lies, turning through straight down."""
        _, base, tip, base1, tip1, curl = self.pose['tail']
        t = smooth((p - .1) / .9)
        base, tip, base1, tip1 = (np.array(q, float) for q in (base, tip, base1, tip1))
        v0, v1 = tip - base, tip1 - base1
        l0, l1 = np.hypot(*v0), np.hypot(*v1)
        a0, a1 = np.arctan2(v0[1], v0[0]), np.arctan2(v1[1], v1[0])
        # Through the lower half (straight down = +90 degrees) only.
        a0, a1 = ((a + np.pi / 2) % (2 * np.pi) - np.pi / 2 for a in (a0, a1))
        if l0 and abs(a0 + np.pi / 2) < .6 or a0 > np.pi * 1.4:
            a0 = -np.pi / 2 + (a0 + np.pi / 2 if a0 < np.pi else a0 - 1.5 * np.pi)
        a, length = a0 + (a1 - a0) * t, l0 + (l1 - l0) * t
        # It swings just clear of the ground.
        b = base + (base1 - base) * smooth(p / .85) - (0, 7 * np.sin(np.pi * t) * (base1[0] > tip1[0]))
        u, n = np.array((np.cos(a), np.sin(a))), np.array((-np.sin(a), np.cos(a)))
        u0 = v0 / l0
        n0 = np.array((-u0[1], u0[0]))
        flip = 1
        x, y = self.view.xx - b[0], self.view.yy - b[1] + .4 * breath * (1 - t)
        s = (x * u[0] + y * u[1]) / length
        # A wrapped tail follows the curve of the body.
        c = x * n[0] + y * n[1] + curl * t * 4 * np.clip(s, 0, 1) * (1 - np.clip(s, 0, 1)) * np.sign(n[1]) * -1
        sx = base[0] + u0[0] * s * l0 + n0[0] * c * flip
        sy = base[1] + u0[1] * s * l0 + n0[1] * c * flip
        ix, iy = np.floor(sx + .5).astype(int), np.floor(sy + .5).astype(int)
        h, w = self.tail.shape[:2]
        ok = (ix >= 0) & (iy >= 0) & (ix < w) & (iy < h)
        out = np.zeros_like(self.tail)
        out[ok] = self.tail[iy[ok], ix[ok]]
        if base1[0] > tip1[0]:
            # Wrapped round, the thick end bulges like the haunch it grows from.
            cap = np.clip((.2 - s) / .2, 0, 1) * t
            out[np.abs(c) > 9 * np.sqrt(np.maximum(0, 1 - cap ** 2)) + (1 - t) * 20] = 0
        rim = edge(opaque(out))
        out[rim & ((s > .12) | ~self.near_body(p, breath))] = (*self.outline, 255)
        return out

    def near_body(self, p, breath):
        """Where the tail grows out of the body it needs no outline."""
        body = warp_far(self.trunk, *self.settle(p, breath))
        return ndimage.binary_erosion(opaque(body), iterations=2)

    def arm(self, out, p):
        """A foreleg stretched out along the ground, ending in the paw."""
        elbow, end, row = self.pose['arm']
        leg = next(l for l in self.view.legs if l['role'] == 'NF')
        paw = leg['part'][leg['foot'] - 4:leg['foot'] + 1]
        cols = np.nonzero(opaque(paw).any(0))[0]
        paw = paw[:, cols[0]:cols[-1] + 1]
        left = int(round(cols[0] + (end - cols[0]) * smooth((p - .4) / .5)))
        coat = [self.art[58, 40], self.art[54, 40], self.art[58, 44]]
        for y, colour in zip(range(row - 5, row + 1), ((*self.outline, 255), coat[0], coat[1], coat[1], coat[2], (*self.outline, 255))):
            if elbow > left + 6:
                out[y, left + 6:elbow] = colour
        over(out[row - 4:row + 1, left:left + paw.shape[1]], paw)

    def frame(self, p, breath=0.):
        view, pose = self.view, self.pose
        dx, dy = self.settle(p, breath)
        fold = smooth(p / .9)
        legs = {l['role']: l for l in view.legs if p < .55 or l['role'] in pose['paws']}

        def leg(role):
            if role in legs:
                clip = dict(gait='still', duty=1, reach=pose['paws'].get(role, 0) * fold, lift=0)
                over(out, view.leg(legs[role], 0, clip, dx, dy))

        first, last = (('NH', 'FH'), ('FF', 'NF')) if view.name == 's' else ((), ('FH', 'NH')) if view.name == 'n' else (('FH', 'FF'), ('NH', 'NF'))
        out = np.zeros_like(view.body)
        tail = self.swing_tail(p, breath) if self.tail is not None else None
        wraps = tail is not None and pose['tail'][3][0] > pose['tail'][4][0]
        head = warp_far(self.head, *self.settle(p, breath, stiff=True))
        head[view.yy > self.floor + 1] = 0
        for role in first:
            leg(role)
        if tail is not None and not wraps and view.name != 'n':
            over(out, tail)
        if pose.get('behind'):
            over(out, head)
        trunk = warp_far(self.trunk, dx, dy)
        if p > .55 and view.name in ('w', 'sw', 'nw'):
            # The belly rests on the ground between chest and haunch.
            full = opaque(trunk)
            low = np.where(full.any(0), full.shape[0] - 1 - np.argmax(full[::-1], 0), -1)
            (chest, rump) = (np.argmax(low[:56]), 68 + np.argmax(low[68:96]))
            fill = np.zeros_like(full)
            for x in range(chest, rump):
                line = int(round(low[chest] + (low[rump] - low[chest]) * (x - chest) / (rump - chest)))
                if low[x] > 8 and line > low[x]:
                    fill[low[x] - 2:line + 1, x] = True
            above = ndimage.binary_dilation(fill, iterations=4) & ~fill & full & (trunk[..., :3].astype(int).sum(-1) > 400)
            if above.any():
                trunk[fill] = (np.median(trunk[above], axis=0) * (.84, .8, .78, 1)).astype(np.uint8)
            if pose.get('square'):
                end = np.nonzero(opaque(trunk)[50:].any(0))[0][-1]
                trunk[(end - view.xx) + 1.2 * (low[rump] - view.yy) < 6] = 0
        # Torn-off pixels where neck and shoulder fold.
        for _ in range(3):
            full = opaque(trunk)
            lone = full & (ndimage.convolve(full.astype(int), np.ones((3, 3), int), mode='constant') < 5)
            trunk[lone] = 0
        bottom = opaque(trunk) & ~np.roll(opaque(trunk), -1, 0) & (view.yy > 50)
        bottom |= edge(opaque(trunk)) & (p > .2) & ~ndimage.binary_dilation(opaque(head), iterations=2)
        trunk[bottom] = (*self.outline, 255)
        over(out, trunk)
        top = pose.get('paws_on_top') and p >= .55
        for role in () if top else last:
            leg(role)
        if tail is not None and (wraps or view.name == 'n'):
            over(out, tail)
        if 'arm' in pose and p >= .85:
            self.arm(out, p)
        if not pose.get('behind'):
            over(out, head)
        if top:
            for item in view.legs:
                if item['role'] in pose['paws']:
                    paw, shift = item['part'].copy(), pose['paws'][item['role']]
                    paw[view.yy < item['foot'] - 4] = 0
                    paw[edge(opaque(paw))] = (*self.outline, 255)
                    over(out, warp(paw, np.full(view.xx.shape, shift), np.full(view.xx.shape, self.floor - item['foot'] + 1)))
        # No grass shows through the fold of the neck.
        holes, n = ndimage.label(~opaque(out))
        for i in range(1, n + 1):
            if (holes == i).sum() < 24:
                out[holes == i] = np.median(out[ndimage.binary_dilation(holes == i) & (holes == 0)], axis=0).astype(np.uint8)
        return drop_specks(out, 10)


def build(atlas, animal):
    prefix = 'fox_' if animal == 'fox' else ''
    lie, rest = {}, {}
    for v in VIEWS:
        art = atlas.frame(f'{prefix}idle_{v}')
        awake, asleep = Sleeper(animal, v, art, False), Sleeper(animal, v, art.copy(), True)
        lie[v] = [(asleep if i >= 7 else awake).frame((i + 1) / LIE_FRAMES) for i in range(LIE_FRAMES)]
        rest[v] = [asleep.frame(1, b) for b in BREATHS]
    if animal == 'dog':
        for v in LYING:
            art = atlas.frame(f'idle_{v}')
            asleep = Sleeper(animal, v, art.copy(), True)
            awake = Sleeper(animal, v, art, False)
            for i, q in ((5, .1), (6, .35), (7, .65), (8, .9), (9, 1)):
                seen = asleep if i >= 8 else awake
                lie[v][i] = lying(v, seen.plain, seen.art, q)
            rest[v] = [lying(v, asleep.plain, asleep.art, 1, b) for b in BREATHS]
    atlas.add_clip(f'{prefix}rest', rest, REST_MS)
    atlas.add_clip(f'{prefix}lie', lie, LIE_MS)
    return {f'{prefix}rest': rest, f'{prefix}lie': lie}
