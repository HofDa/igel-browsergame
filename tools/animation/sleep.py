"""The badger's sleep: it folds its legs, lays its head on its paws, shuts its eyes and breathes slowly."""
import numpy as np

from common import VIEWS, drop_specks, edge, opaque, over, smooth, warp
from quadrupeds import ANIMALS, View

LIE_FRAMES = 10
LIE_MS = [90, 90, 90, 90, 90, 90, 100, 110, 130, 180]
# Breathe in, out a little slower, then a short pause.
BREATHS = (0, .15, .4, .7, .92, 1, .92, .74, .52, .3, .13, .03)
REST_MS = [300, 220, 200, 200, 220, 300, 240, 240, 240, 260, 300, 480]
TAU = 2 * np.pi
LID, STRIPE = (24, 17, 26), (65, 53, 55)
# drop: how far the belly sinks; head: (neck pivot, turn in degrees, extra sink); paws: forward slide
# (fore, hind); eyes: patches to close (x0, y0, x1, y1) and the pixels of the closed lid.
POSES = {
    'w': dict(drop=12, head=((50, 38), 20, 4), width=26, paws=(11, 5),
              eyes=[(12, 31, 16, 34)], lid=[(12, 33), (13, 34), (14, 34), (15, 33)]),
    'sw': dict(drop=13, head=((60, 40), 10, 3), width=26, paws=(9, 4),
               eyes=[(39, 40, 43, 43), (27, 39, 29, 42)], lid=[(39, 42), (40, 43), (41, 43), (42, 42), (28, 42)]),
    's': dict(drop=14, head=((68, 30), 0, 4), width=0, paws=(4, 0),
              eyes=[(60, 38, 63, 42), (73, 38, 76, 42)],
              lid=[(59, 40), (60, 41), (61, 41), (62, 41), (63, 40), (72, 40), (73, 41), (74, 41), (75, 41), (76, 40)]),
    'n': dict(drop=9, head=((68, 24), 0, 3), width=0, paws=(0, 0), eyes=[], lid=[]),
    'nw': dict(drop=10, head=((46, 26), 20, 9), width=26, paws=(8, 2), eyes=[(22, 19, 24, 21)], lid=[(22, 21), (23, 21)]),
}


def close_eyes(art, pose):
    for x0, y0, x1, y1 in pose['eyes']:
        patch = art[y0:y1 + 1, x0:x1 + 1]
        dark = (patch[..., 3] > 0) & (patch[..., :3].astype(int).sum(-1) < 330)
        light_dot = (patch[..., 2] > patch[..., 0]) & (patch[..., 3] > 0)  # the bluish glint
        # Keep the coat colour around the eye.
        coat = patch[dark & (patch[..., :3].astype(int).sum(-1) > 130)]
        patch[dark | light_dot] = np.median(coat, axis=0).astype(np.uint8) if len(coat) else (*STRIPE, 255)
    for x, y in pose['lid']:
        art[y, x] = (*LID, 255)
    return art


def settle(view, pose, p, breath):
    """p 0 = standing, 1 = lying. breath 0..1 = chest filled."""
    xx, yy = view.xx, view.yy
    (px, py), turn, sink = pose['head']
    body_p, head_p = smooth(p / .8), smooth((p - .3) / .7)
    side = view.spec['body'] is not None
    # Head and neck bend around the shoulder; everything else sinks straight down.
    if side:
        near = smooth((px + 8 - xx) / pose['width'])
    else:
        near = smooth((py + 24 - yy) / 12)
    angle = -np.radians(turn) * head_p * near
    rx, ry = xx - px, yy - py
    dx = rx * np.cos(angle) - ry * np.sin(angle) - rx
    dy = rx * np.sin(angle) + ry * np.cos(angle) - ry
    dy = dy + pose['drop'] * body_p + near * sink * head_p
    # Lying flat: the flanks spread a little and rise with every breath.
    ground = 64.
    up = np.clip((ground - yy) / 36, 0, 1)
    chest = (1 - near) if side else 1 - .7 * near
    dy = dy + up * chest * (3 * body_p - 2.3 * breath) - near * .5 * breath
    centre = (view.spec['body'][0] + view.spec['body'][1]) / 2 + 8 if side else 68
    dx = dx + np.clip((xx - centre) / 30, -1, 1) * chest * (1.3 * body_p + .7 * breath)
    # Nothing sinks into the ground.
    if view.name in ('w', 'nw'):
        # The head and tail find their own place; only the chest would push below.
        floor = np.where((xx > 34) & (xx < 62) & (yy > py + 12), 75 if view.name == 'w' else 70, 200)
        dy = np.minimum(dy, np.maximum(0, floor - yy))
    return dx, dy


def warp_far(src, dx, dy):
    """Like `warp`, but for large displacements: solves for the true source pixel."""
    h, w = src.shape[:2]
    yy, xx = np.mgrid[:h, :w].astype(float)
    sx, sy = xx - dx, yy - dy
    for _ in range(12):
        ix = np.clip(np.round(sx), 0, w - 1).astype(int)
        iy = np.clip(np.round(sy), 0, h - 1).astype(int)
        sx, sy = .5 * sx + .5 * (xx - dx[iy, ix]), .5 * sy + .5 * (yy - dy[iy, ix])
    return warp(src, xx - sx, yy - sy)


def frame(view, pose, p, breath=0.):
    dx, dy = settle(view, pose, p, breath)
    fold = smooth(p / .9)

    def leg(item):
        slide = pose['paws'][0 if item['role'][1] == 'F' else 1] * fold
        clip = dict(gait='still', duty=1, reach=slide, lift=0)
        return view.leg(item, 0, clip, dx, dy)

    names = {l['role']: l for l in view.legs}
    if view.name == 's':
        behind, front = ['NH', 'FH'], ['NF', 'FF']
    elif view.name == 'n':
        behind, front = [], ['NH', 'FH']
    else:
        behind, front = ['FH', 'FF'], ['NH', 'NF']
    if p > .6:
        # Legs that end up under the body are no longer visible.
        hidden = {'w': ['FH'], 's': [], 'nw': ['FF', 'FH', 'NF']}.get(view.name, [])
        names = {role: l for role, l in names.items() if role not in hidden}
    out = np.zeros_like(view.body)
    for role in behind:
        if role in names:
            over(out, leg(names[role]))
    late = [r for r in front if r in names]
    body = warp_far(view.body, dx, dy)
    over(out, body)
    for role in late:
        over(out, leg(names[role]))
    # The chin rests on the paws, so the head is drawn last.
    (px, py), _, _ = pose['head']
    if p > .25 and view.name != 'n':
        head = view.body.copy()
        if view.spec['body'] is not None:
            head[(view.xx > px - 8)] = 0
        else:
            head[(view.yy > 56) | (np.abs(view.xx - 67.5) > 19)] = 0
        over(out, warp_far(head, dx, dy))
    elif view.name == 'n':
        over(out, np.where(((np.abs(view.xx - 68) < 9) & (view.yy > 58))[..., None], body, 0).astype(np.uint8))
    return drop_specks(out, 10)


def build(atlas):
    animal = ANIMALS['badger']
    lie, rest = {}, {}
    for v in VIEWS:
        pose = POSES[v]
        art = atlas.frame(f'badger_idle_{v}')
        awake = View(art, v, animal['views'][v], animal['outline'])
        asleep = View(close_eyes(art.copy(), pose), v, animal['views'][v], animal['outline'])
        if v == 's':
            # Round off the flanks where the hind legs were.
            for seen in (awake, asleep):
                corner = (seen.yy > 52) & (np.abs(seen.xx - 68) > 23 - .55 * (seen.yy - 52))
                seen.body[corner] = 0
                seen.body[edge(opaque(seen.body)) & (seen.yy > 50)] = (*animal['outline'], 255)
        lie[v] = [frame(asleep if i >= 7 else awake, pose, (i + 1) / LIE_FRAMES) for i in range(LIE_FRAMES)]
        rest[v] = [frame(asleep, pose, 1, b) for b in BREATHS]
    atlas.set_clip('badger_rest', rest, REST_MS)
    atlas.add_clip('badger_lie', lie, LIE_MS)
    return {'badger_rest': rest, 'badger_lie': lie}
