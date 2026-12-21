"""Walk, run and stalk cycles for fox, badger and dog.

Legs are cut out of the standing pose and re-posed frame by frame: planted paws travel back at a
constant speed, lifted paws swing forward in an arc, and body, head and tail follow the steps.
"""
import numpy as np
from scipy import ndimage

from common import VIEWS, Atlas, drop_specks, edge, opaque, over, polygon, smooth, warp

FRAMES = 12
TAU = 2 * np.pi

# Leg order: near fore, far fore, near hind, far hind. In front/back views "near" is screen left.
# Screen travel of a paw per ground pixel, and the direction the animal walks in.
TRAVEL = {'w': (-1, 0), 'sw': (-.74, .32), 's': (0, .34), 'n': (0, -.34), 'nw': (-.74, -.32)}

ANIMALS = {
    'fox': dict(
        path='characters/fox_v9', idle='fox_idle', outline=(66, 30, 42),
        views={
            'w': dict(belly=[(24, 64), (43, 65), (60, 62), (72, 68), (80, 66)], body=(84, 30), head=(38, 26), tail=((78, 46), (104, 72)),
                      legs=[('NF', [(31, 60), (43, 60), (42, 76), (41, 86), (30, 86), (30, 81), (34, 79), (34, 70), (33, 66)]),
                            ('FF', [(27, 62), (33, 60), (33, 76), (30, 80), (30, 83), (23, 83), (23, 78), (28, 76)]),
                            ('NH', [(60, 57), (78, 57), (79, 70), (78, 86), (67, 86), (67, 81), (72, 76), (70, 70), (62, 67)]),
                            ('FH', [(55, 62), (66, 60), (70, 70), (68, 76), (65, 83), (56, 83), (56, 77), (62, 74), (60, 69)])]),
            'sw': dict(belly=[(34, 64), (46, 65), (57, 62), (67, 57), (74, 66), (82, 66)], body=(84, 32), head=(52, 40), tail=((80, 42), (98, 62)),
                       legs=[('NF', [(47, 58), (57, 58), (56, 72), (54, 86), (44, 86), (44, 80), (48, 78)]),
                             ('FF', [(36, 62), (46, 64), (44, 72), (42, 84), (33, 84), (33, 78), (37, 76)]),
                             ('NH', [(67, 54), (79, 54), (79, 66), (79, 80), (70, 80), (70, 74), (73, 72), (73, 66)]),
                             ('FH', [(60, 60), (68, 57), (68, 64), (66, 70), (65, 77), (57, 77), (57, 71), (62, 68)])]),
            's': dict(belly=[(40, 67), (74, 67)], body=None, head=(57, 42), tail=((70, 58), (84, 68)),
                      legs=[('NF', [(45, 58), (53, 62), (55, 70), (55, 86), (45, 86), (45, 70)]),
                            ('FF', [(69, 58), (60, 62), (58, 70), (58, 86), (69, 86), (67, 70)]),
                            ('NH', [(42, 64), (50, 64), (50, 81), (42, 81)]), ('FH', [(63, 64), (69, 64), (70, 80), (63, 80)])]),
            'n': dict(belly=[(48, 67), (80, 67)], body=None, head=(64, 38), tail=((64, 50), (64, 84)),
                      legs=[('NH', [(50, 60), (57, 60), (57, 70), (59, 78), (59, 86), (49, 86)]),
                            ('FH', [(71, 60), (78, 60), (79, 86), (69, 86), (69, 78), (71, 70)])]),
            'nw': dict(belly=[(34, 63), (46, 62), (56, 63), (60, 70), (69, 71), (80, 68)], body=(86, 32), head=(52, 40), tail=((72, 48), (92, 78)),
                       legs=[('NF', [(37, 57), (46, 57), (45, 70), (43, 78), (34, 78), (34, 73), (38, 70)]),
                             ('FF', [(47, 60), (55, 60), (54, 76), (45, 76)]),
                             ('NH', [(57, 55), (72, 55), (71, 68), (69, 80), (67, 86), (58, 86), (58, 80), (63, 76), (62, 70), (57, 64)]),
                             ('FH', [(70, 62), (74, 66), (79, 76), (79, 83), (70, 83), (70, 78), (73, 74)])]),
        },
        clips={
            'fox_walk': dict(gait='walk', reach=11, lift=5, duty=.6, bob=.8, nod=.9, tail=1.6, ms=80),
            'fox_run': dict(gait='gallop', reach=13, lift=8, duty=.36, bob=2.4, nod=1.0, tail=2.4, pitch=1.7, stretch=1.8, ms=46),
            'fox_approach': dict(gait='walk', reach=9, lift=4, duty=.66, bob=.5, nod=.5, tail=.8, crouch=3, headdrop=3, ms=100),
        }),
    'badger': dict(
        path='characters/badger_v9', idle='badger_idle', outline=(36, 26, 40),
        views={
            'w': dict(belly=[(24, 52), (41, 53), (42, 61), (72, 61), (84, 64), (98, 60)], body=(98, 34), head=(44, 30), tail=((98, 46), (110, 60)),
                      legs=[('NF', [(42, 50), (57, 50), (55, 62), (51, 70), (49, 77), (32, 77), (32, 72), (40, 70), (40, 60)]),
                            ('FF', [(31, 48), (41, 48), (41, 69), (39, 71), (24, 71), (24, 66), (31, 64)]),
                            ('NH', [(74, 50), (97, 50), (97, 62), (96, 72), (92, 77), (77, 77), (77, 70), (85, 68), (84, 64), (78, 62)]),
                            ('FH', [(70, 58), (82, 63), (82, 68), (76, 70), (66, 70), (66, 66), (71, 63)])]),
            'sw': dict(belly=[(38, 58), (58, 60), (75, 60), (88, 56), (104, 54)], body=(102, 40), head=(60, 40), tail=((102, 38), (112, 46)),
                       legs=[('NF', [(60, 48), (75, 52), (72, 62), (69, 72), (66, 79), (53, 79), (53, 72), (59, 68), (59, 58)]),
                             ('FF', [(41, 53), (54, 56), (52, 62), (49, 72), (37, 74), (37, 67), (43, 64)]),
                             ('NH', [(87, 44), (103, 44), (102, 58), (99, 64), (96, 68), (86, 68), (86, 63), (90, 60), (89, 56)]),
                             ('FH', [(73, 60), (84, 56), (82, 60), (77, 64), (72, 64)])]),
            's': dict(belly=[(40, 61), (96, 61)], body=None, head=(68, 46), tail=None,
                      legs=[('NF', [(53, 54), (61, 60), (64, 78), (52, 78)]), ('FF', [(74, 60), (83, 54), (85, 78), (72, 78)]),
                            ('NH', [(44, 58), (52, 58), (52, 68), (44, 68)]), ('FH', [(85, 58), (93, 58), (93, 68), (84, 68)])]),
            'n': dict(belly=[(40, 63), (96, 63)], body=None, head=(68, 26), tail=((68, 48), (68, 72)),
                      legs=[('NH', [(46, 56), (60, 56), (60, 79), (46, 79)]), ('FH', [(76, 56), (92, 56), (91, 79), (76, 79)])]),
            'nw': dict(belly=[(34, 56), (50, 58), (62, 61), (68, 66), (82, 65), (96, 64)], body=(98, 40), head=(42, 30), tail=((90, 50), (102, 70)),
                       legs=[('NF', [(39, 50), (51, 50), (50, 62), (47, 67), (33, 67), (33, 63), (40, 60)]),
                             ('FF', [(50, 56), (62, 58), (61, 65), (50, 65)]),
                             ('NH', [(63, 54), (84, 54), (84, 66), (80, 72), (78, 79), (62, 79), (62, 74), (70, 70), (68, 66)]),
                             ('FH', [(83, 60), (90, 62), (95, 70), (94, 73), (82, 73), (82, 69), (86, 68), (86, 64)])]),
        },
        clips={
            'badger_walk': dict(gait='walk', reach=9, lift=3, duty=.62, bob=.9, nod=1.0, tail=1.0, roll=1, ms=100),
            'badger_run': dict(gait='trot', reach=10, lift=5, duty=.44, bob=1.8, nod=1.0, tail=1.4, roll=1, pitch=.8, ms=54),
            'badger_approach': dict(gait='walk', reach=9, lift=3, duty=.64, bob=.6, nod=.6, tail=.8, crouch=2, headdrop=2, ms=90),
        }),
    'hedgehog': dict(
        path='characters/hedgehog_juvenile_opt', idle='idle', outline=(20, 9, 18),
        views={
            'w': dict(belly=[(0, 36), (47, 36)], body=(40, 14), head=(16, 20), tail=None,
                      legs=[('NF', [(18, 34), (23, 34), (23, 41), (18, 41)]), ('FF', [(14, 34), (18, 34), (18, 40), (14, 40)]), ('NH', [(33, 35), (38, 35), (38, 41), (33, 41)]), ('FH', [(30, 35), (34, 35), (34, 40), (30, 40)])]),
            'sw': dict(belly=[(0, 36), (47, 36)], body=(40, 12), head=(20, 20), tail=None,
                       legs=[('NF', [(22, 34), (27, 34), (27, 41), (22, 41)]), ('FF', [(13, 34), (17, 34), (17, 40), (13, 40)]), ('NH', [(34, 34), (39, 34), (39, 40), (34, 40)])]),
            's': dict(belly=[(0, 36), (47, 36)], body=None, head=(24, 30), tail=None,
                      legs=[('NF', [(13, 35), (20, 35), (20, 41), (13, 41)]), ('FF', [(27, 35), (34, 35), (34, 41), (27, 41)])]),
            'n': dict(belly=[(0, 38), (47, 38)], body=None, head=(24, 14), tail=None,
                      legs=[('NH', [(15, 36), (20, 36), (20, 41), (15, 41)]), ('FH', [(28, 36), (33, 36), (33, 41), (28, 41)])]),
            'nw': dict(belly=[(0, 36), (47, 37)], body=(40, 12), head=(14, 20), tail=None,
                       legs=[('NF', [(11, 34), (15, 34), (15, 39), (11, 39)]), ('NH', [(20, 36), (28, 36), (28, 41), (20, 41)]), ('FH', [(32, 35), (38, 35), (38, 40), (32, 40)])]),
        },
        # The walk is drawn in hedgehog_walk.py: the idle legs are too short to be cut out and moved.
        clips={}),
    'dog': dict(
        path='characters/dog_v9', idle='idle', outline=(72, 38, 36),
        views={
            'w': dict(belly=[(26, 57), (46, 59), (60, 55), (67, 57), (74, 62), (86, 62)], body=(84, 30), head=(40, 30), tail=((78, 34), (88, 6)),
                      legs=[('NF', [(38, 51), (47, 51), (45, 64), (43, 72), (42, 78), (32, 78), (32, 73), (38, 71), (37, 60)]),
                            ('FF', [(31, 56), (38, 58), (37, 70), (36, 74), (27, 75), (27, 70), (31, 68)]),
                            ('NH', [(66, 50), (81, 50), (84, 64), (84, 77), (74, 77), (74, 72), (79, 70), (78, 66), (71, 62)]),
                            ('FH', [(61, 55), (70, 60), (73, 64), (71, 72), (62, 73), (62, 68), (67, 66)])]),
            'sw': dict(belly=[(30, 58), (47, 59), (57, 56), (68, 53), (74, 58), (84, 56)], body=(80, 34), head=(50, 36), tail=((76, 34), (80, 8)),
                       legs=[('NF', [(47, 50), (57, 54), (55, 60), (54, 78), (44, 78), (44, 73), (47, 70)]),
                             ('FF', [(34, 56), (43, 58), (42, 70), (40, 75), (31, 75), (31, 70), (35, 68)]),
                             ('NH', [(69, 47), (81, 47), (81, 70), (73, 70), (73, 65), (76, 62), (74, 58)]),
                             ('FH', [(61, 53), (68, 51), (69, 62), (66, 67), (59, 67), (59, 62), (63, 60)])]),
            's': dict(belly=[(36, 59), (78, 59)], body=None, head=(57, 36), tail=((70, 44), (78, 24)), tail_from=(71, 28),
                      legs=[('NF', [(44, 52), (52, 56), (53, 78), (43, 78)]), ('FF', [(61, 56), (69, 52), (69, 78), (60, 78)]),
                            ('NH', [(40, 55), (49, 55), (49, 71), (40, 71)]), ('FH', [(64, 55), (73, 55), (73, 71), (64, 71)])]),
            'n': dict(belly=[(38, 57), (78, 57)], body=None, head=(57, 22), tail=((56, 46), (76, 24)), tail_from=(69, 23),
                      legs=[('NH', [(43, 52), (51, 52), (51, 78), (43, 78)]), ('FH', [(63, 52), (72, 52), (71, 78), (63, 78)]),
                            ('NF', [(50, 56), (54, 56), (54, 71), (50, 71)]), ('FF', [(60, 56), (64, 56), (64, 71), (59, 71)])]),
            'nw': dict(belly=[(30, 56), (42, 55), (56, 56), (62, 62), (70, 62), (71, 56), (82, 56)], body=(82, 32), head=(44, 34), tail=((72, 40), (84, 14)),
                       legs=[('NF', [(33, 49), (43, 49), (41, 62), (39, 71), (31, 71), (31, 66), (35, 63)]),
                             ('FF', [(47, 55), (52, 55), (52, 68), (44, 68), (44, 63), (48, 62)]),
                             ('NH', [(56, 48), (71, 48), (69, 60), (69, 70), (67, 78), (58, 78), (58, 73), (64, 70), (63, 62), (58, 58)]),
                             ('FH', [(71, 50), (79, 52), (81, 62), (80, 73), (71, 74), (71, 69), (76, 67), (71, 58)])]),
        },
        clips={'trot': dict(gait='trot', reach=10, lift=6, duty=.48, bob=1.3, nod=.7, tail=2.2, ms=48)}),
}

# Start of each leg's ground contact within the cycle.
TOUCHDOWN = {
    'walk': {'NH': 0, 'NF': .25, 'FH': .5, 'FF': .75},
    'trot': {'NH': 0, 'FF': .02, 'FH': .5, 'NF': .52},
    'gallop': {'NH': 0, 'FH': .12, 'NF': .46, 'FF': .58},
}


def paw(phase, clip):
    """Ground offset along the walking direction, and paw height."""
    duty, reach = clip['duty'], clip['reach']
    phase %= 1
    if phase < duty:
        return reach * (1 - 2 * phase / duty), 0
    t = (phase - duty) / (1 - duty)
    return -reach * np.cos(np.pi * t), clip['lift'] * np.sin(np.pi * t ** .8)


class View:
    def __init__(self, art, name, spec, outline):
        self.name, self.spec, self.outline = name, spec, outline
        h, w = art.shape[:2]
        yy, xx = np.mgrid[:h, :w]
        belly = np.interp(np.arange(w), *zip(*spec['belly']))
        self.legs = []
        erase = np.zeros((h, w), bool)
        taken = np.zeros((h, w), bool)
        for role, points in sorted(spec['legs'], key=lambda leg: ((leg[0][1] == 'H') if name == 's' else (leg[0][0] != 'N'), leg[0])):
            shape = polygon((h, w), points) & opaque(art)
            hidden = role[0] == 'F' or (name == 's' and role[1] == 'H')
            mask = shape if hidden else shape & ~taken
            below = mask & (yy > belly[None, :])
            if hidden:
                # Where the near leg hides the far one, continue the far leg's own colours.
                own = shape & ~taken
                nearest = ndimage.distance_transform_edt(~own, return_distances=False, return_indices=True)
                source = art[nearest[0], nearest[1]]
            else:
                source = art
            erase |= below
            taken |= below
            part = np.zeros_like(art)
            part[mask] = source[mask]
            cut = edge(mask) & (yy > belly[None, :] + 1) & ~edge(opaque(art))
            part[cut] = (*outline, 255)
            rows = np.nonzero(mask.any(1))[0]
            foot = rows[-1]
            cols = np.nonzero(mask[foot - 3:foot + 1].any(0))[0]
            top = points[0][1]
            hip_cols = np.nonzero(mask[min(top + 4, foot)])[0]
            self.legs.append(dict(role=role, part=part, top=top, foot=foot, x=cols.mean(),
                                  hip=hip_cols.mean() if len(hip_cols) else cols.mean()))
        # Leftover outline pixels right beside a removed leg go with it.
        erase |= ndimage.binary_dilation(erase, iterations=2) & (yy > belly[None, :] + 1) & (art[..., :3].sum(-1) < 240)
        body = art.copy()
        body[erase] = 0
        body = drop_specks(body, 40)
        fresh = edge(opaque(body)) & ndimage.binary_dilation(erase & opaque(art)) & ~edge(opaque(art))
        body[fresh] = (*outline, 255)
        self.body = body
        self.xx, self.yy = xx.astype(float), yy.astype(float)

    def field(self, f, clip):
        """Displacement of body, head and tail at cycle position f."""
        xx, yy, spec = self.xx, self.yy, self.spec
        side = spec['body'] is not None
        step = np.cos(2 * TAU * f)
        dy = np.full(xx.shape, clip.get('crouch', 0) - clip['bob'] * step)
        dx = np.zeros(xx.shape)
        if side:
            rear, front = spec['body']
            u = np.clip((rear - xx) / (rear - front), -.15, 1.1)  # 0 rump, 1 chest
            if clip['gait'] == 'gallop':
                # One bound per cycle: hind paws land, the back arches, then it stretches out.
                dy = -clip['bob'] * np.cos(TAU * (f - .78)) * np.ones_like(xx)
                dy += clip['pitch'] * np.sin(TAU * (f - .12)) * (u - .5) * 2
                dx = -clip['stretch'] * np.cos(TAU * (f - .34)) * (u - .5) * -2
            else:
                # Shoulder and rump rise a quarter step apart.
                dy = clip.get('crouch', 0) - clip['bob'] * np.cos(2 * TAU * f - np.pi * .5 * u)
                dy += clip.get('pitch', 0) * np.sin(2 * TAU * f) * (u - .5)
            head_w = smooth((spec['head'][0] - xx) / 14 + .5) * smooth((spec['head'][1] + 24 - yy) / 16)
        else:
            dx = dx + clip.get('roll', .7) * np.sin(TAU * f) * smooth((xx.shape[0] - 8 - yy) / (xx.shape[0] * .45))
            if clip['gait'] == 'gallop':
                dy = -clip['bob'] * np.cos(TAU * (f - .78)) * np.ones_like(xx)
            head_w = smooth((spec['head'][1] - yy) / 14 + .5)
        lag = TAU * f if clip['gait'] == 'gallop' else 2 * TAU * f
        dy = dy + head_w * (clip['nod'] * np.cos(lag - 1.1) + clip.get('headdrop', 0))
        if spec['tail']:
            (bx, by), (tx, ty) = spec['tail']
            length = np.hypot(tx - bx, ty - by)
            along = ((xx - bx) * (tx - bx) + (yy - by) * (ty - by)) / length
            across = np.abs((xx - bx) * (ty - by) - (yy - by) * (tx - bx)) / length
            t = np.clip(along / length, 0, 1.2)
            weight = smooth((16 - across) / 5) * smooth(along / (length * .7))
            if 'tail_from' in spec:
                # Right beside face and back: only the free part of the tail moves.
                left, top = spec['tail_from']
                weight = weight * smooth((xx - left) / 3) * smooth((yy - top) / 3)
            wave = clip['tail'] * t * np.sin(lag - 2.2 * t)
            nx, ny = -(ty - by) / length, (tx - bx) / length
            dx, dy = dx + weight * wave * nx, dy + weight * wave * ny
        return dx, dy

    def leg(self, leg, f, clip, dx, dy):
        phase = 0 if clip['gait'] == 'still' else (f - TOUCHDOWN[clip['gait']][leg['role']]) % 1
        along, lift = paw(phase, clip)
        gx, gy = TRAVEL[self.name]
        fx, fy = along * gx, along * gy
        hip_x, hip_y = int(leg['hip']), leg['top']
        hx, hy = dx[hip_y, hip_x], dy[hip_y, hip_x]
        fore = leg['role'][1] == 'F'
        top, foot = leg['top'], leg['foot']
        pad = min(4, max(1, (foot - top) // 3))
        out = np.zeros_like(leg['part'])
        y0, y1 = top + hy, foot + fy - lift
        first, last = int(round(y0)), int(round(y1))
        # A lifted wrist folds forward, a lifted hock folds back.
        knee = lift * (.55 if fore else -.5)
        flick = -lift * .35 if fore else -lift * .2
        for y in range(first, last + 1):
            from_foot = last - y
            if from_foot <= pad:
                src = foot - from_foot
            else:
                src = top + (y - first) / max(1, last - pad - first) * (foot - pad - top)
            t = np.clip((src - top) / (foot - pad - top), 0, 1)
            # The hip stays inside the body; the swing builds up below it.
            swing = t ** 1.15
            shift = hx * (1 - t) + fx * swing + (gx or .0) * (knee * np.sin(np.pi * t) + flick * smooth((t - .7) / .3))
            src, shift = int(round(src)), int(round(shift))
            if 0 <= y < out.shape[0] and 0 <= src < out.shape[0]:
                out[y] = np.roll(leg['part'][src], shift, axis=0)
        return out

    def frame(self, f, clip):
        dx, dy = self.field(f, clip)
        order = {'FH': 0, 'FF': 1, 'body': 2, 'NH': 3, 'NF': 4}
        if self.name in ('s', 'n'):
            lead = 'F' if self.name == 's' else 'H'
            behind = [l for l in self.legs if l['role'][1] != lead]
            front = [l for l in self.legs if l['role'][1] == lead]
        else:
            behind = [l for l in self.legs if order[l['role']] < 2]
            front = [l for l in self.legs if order[l['role']] > 2]
        out = np.zeros_like(self.body)
        for leg in sorted(behind, key=lambda l: order[l['role']]):
            over(out, self.leg(leg, f, clip, dx, dy))
        over(out, warp(self.body, dx, dy))
        for leg in sorted(front, key=lambda l: order[l['role']]):
            over(out, self.leg(leg, f, clip, dx, dy))
        if self.name == 'n' and self.spec['tail']:
            # Seen from behind, the tail hangs in front of the legs.
            (bx, by), (tx, ty) = self.spec['tail']
            tail = self.body.copy()
            tail[(abs(self.xx - bx) > 8) | (self.yy < by + 10)] = 0
            if abs(tx - bx) < 3:
                over(out, warp(tail, dx, dy))
        return drop_specks(out, 10)


def build(name):
    animal = ANIMALS[name]
    atlas = Atlas(animal['path'])
    views = {v: View(atlas.frame(f"{animal['idle']}_{v}"), v, animal['views'][v], animal['outline']) for v in VIEWS}
    sheets = {}
    for clip_name, clip in animal['clips'].items():
        frames = {v: [views[v].frame(i / FRAMES, clip) for i in range(FRAMES)] for v in VIEWS}
        atlas.set_clip(clip_name, frames, clip['ms'])
        sheets[clip_name] = frames
    return atlas, sheets
