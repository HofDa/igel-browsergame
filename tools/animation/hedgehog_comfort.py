"""Comfort behaviour of the hedgehog: scratching between the spines and self-anointing.

    uv run --with numpy --with pillow --with scipy tools/animation/hedgehog_comfort.py

scratch  a hind foot comes up and rakes the flank; the hedgehog sits back a little (ME-043)
chew     head low, chewing a strange taste until froth gathers at the mouth (ME-041)
anoint   the head is thrown back over the shoulder and the froth licked onto the spines (ME-041)

Built on the idle art like every other clip, so it stays in step with the rest of the sheet.
"""
import numpy as np
from scipy import ndimage

from common import Atlas, VIEWS, drop_specks, edge, opaque, over, polygon, smooth, warp
from quadrupeds import ANIMALS, View

OUTLINE = (20, 9, 18)
FOAM = ((251, 249, 241), (226, 229, 228), (196, 203, 206))

# face: the part that turns; pivot: the neck it turns about; back: the angle that throws it over the
# shoulder; mouth: where froth gathers; spines: where it is licked on; paw: the leg that scratches,
# how far it is lifted (x, y) and the side it rakes; lift: rump down, chest up while sitting back.
POSES = {
    'w': dict(face=[(0, 9), (24, 9), (26, 35), (0, 35)], pivot=(22, 31), back=38, mouth=(5, 29),
              spines=[(27, 12), (31, 10), (34, 14), (29, 16), (37, 11), (33, 18), (25, 15)],
              paw=('NH', -5, -8)),
    'sw': dict(face=[(2, 12), (31, 12), (32, 37), (2, 37)], pivot=(29, 31), back=34, mouth=(11, 33),
               spines=[(31, 12), (35, 10), (38, 15), (33, 17), (40, 19), (36, 21), (29, 9)],
               paw=('NH', -4, -8)),
    'nw': dict(face=[(0, 17), (15, 15), (16, 30), (0, 32)], pivot=(15, 27), back=30, mouth=(5, 26),
               spines=[(17, 12), (21, 10), (24, 14), (19, 16), (27, 11), (23, 18), (15, 9)],
               paw=('NH', -4, -8)),
    # Seen from the front the head tips sideways onto the shoulder instead.
    's': dict(face=[(9, 13), (39, 13), (39, 35), (9, 35)], pivot=(24, 38), back=-14, mouth=(24, 30),
              spines=[(36, 12), (39, 16), (34, 9), (40, 21), (37, 19), (31, 7), (41, 13)],
              paw=('FF', 8, -7)),
    # From behind only the back shows: the froth lands on the right shoulder.
    'n': dict(face=None, pivot=(24, 38), back=0, mouth=None,
              spines=[(32, 11), (36, 14), (29, 8), (38, 19), (34, 17), (27, 12), (39, 24)],
              paw=('FH', 7, -10)),
}


def outline(img):
    out = img.copy()
    out[edge(opaque(img))] = (*OUTLINE, 255)
    return out


def face_weight(view, pose):
    """1 on the face, easing to 0 over a few pixels into neck and spines: the bend has no seam."""
    h, w = view.body.shape[:2]
    face = polygon((h, w), pose['face']).astype(float)
    return np.clip(ndimage.gaussian_filter(face, 1.6) * 1.6, 0, 1)


def turn_head(view, pose, p, extra_dy=0.0):
    """Body with the face bent about the neck by the pose angle times p.

    A smooth displacement field (backward mapped) instead of cutting the head out: nothing tears,
    the coat between face and spines simply stretches like a turning neck."""
    body = view.body
    if pose['face'] is None:
        return body.copy()
    wgt = face_weight(view, pose)
    px, py = pose['pivot']
    a = np.radians(pose['back'] * p) * wgt
    xx, yy = view.xx, view.yy
    rx, ry = xx - px, yy - py
    sx = px + rx * np.cos(a) + ry * np.sin(a)
    sy = py - rx * np.sin(a) + ry * np.cos(a) - extra_dy * wgt
    out = warp(body, xx - sx, yy - sy)
    return outline(drop_specks(out, 6))


def rotate_point(pose, point, p):
    px, py = pose['pivot']
    a = np.radians(pose['back'] * p)
    rx, ry = point[0] - px, point[1] - py
    return px + rx * np.cos(a) - ry * np.sin(a), py + rx * np.sin(a) + ry * np.cos(a)


def dab(img, x, y, size=1):
    """A fleck of froth: two light pixels over a grey shade so it reads on brown spines and on cream fur."""
    x, y = int(round(x)), int(round(y))
    h, w = img.shape[:2]
    cells = [(0, 0, 0), (1, 0, 1), (0, 1, 2)] if size == 1 else [(0, 0, 0), (1, 0, 0), (-1, 0, 1), (0, -1, 1), (1, 1, 2), (0, 1, 2)]
    for ox, oy, tone in cells:
        if 0 <= x + ox < w and 0 <= y + oy < h and img[y + oy, x + ox, 3] > 0:
            img[y + oy, x + ox] = (*FOAM[tone], 255)


def legs_at_rest(view, out, skip=None):
    for leg in view.legs:
        if leg['role'] != skip:
            over(out, leg['part'])


def scratch(view, name, f):
    pose = POSES[name]
    role, lx, ly = pose['paw']
    rake = (0, 2, 1, 3, 0, 2)[f]
    # Sitting back: the rump sinks a pixel, the chest and head lift one.
    xx, yy = view.xx, view.yy
    if view.spec['body']:
        rear, front = view.spec['body']
        u = np.clip((rear - xx) / (rear - front), 0, 1)
        dy = (1 - u) * 1.0 - u * 1.0
    else:
        dy = np.where(yy < 30, -1.0, 0.0)
    body = warp(view.body, np.zeros_like(xx), dy)
    out = np.zeros_like(body)
    source = {leg['role']: leg for leg in view.legs}
    # Seen from the front the hind foot is a borrowed fore paw, so both fore paws stay on the ground.
    skip = None if name == 's' else role
    for leg in view.legs:
        if leg['role'][0] == 'F' and leg['role'] != skip:
            over(out, leg['part'])
    over(out, body)
    for leg in view.legs:
        if leg['role'][0] == 'N' and leg['role'] != skip:
            over(out, leg['part'])
    paw = source.get(role) or view.legs[0]
    # The raised leg: the foot swept up from the hip to the flank, outlined so it reads against the belly.
    limb = np.zeros_like(out)
    ty, tx = ly - rake, lx + (rake % 2)
    for k in range(7):
        t = k / 6
        over(limb, np.roll(np.roll(paw['part'], int(round(ty * t)), axis=0), int(round(tx * t)), axis=1))
    limb = outline(limb)
    sole = np.roll(np.roll(paw['part'], ty, axis=0), tx, axis=1)
    over(out, limb)
    tip = opaque(sole) & ~edge(opaque(sole))
    out[tip & (view.yy <= (np.nonzero(tip.any(1))[0].max() if tip.any() else 0)) & (view.yy >= (np.nonzero(tip.any(1))[0].max() - 1 if tip.any() else 0))] = (196, 132, 120, 255)
    return drop_specks(out, 6)


def chew(view, name, f):
    pose = POSES[name]
    nod = (1.0, 2.0, 1.0, 0.0)[f]
    out = np.zeros_like(view.body)
    legs_at_rest(view, out)
    if pose['face'] is not None:
        body = turn_head(view, pose, 0, extra_dy=nod)
    else:
        body = warp(view.body, np.zeros_like(view.xx), np.where(view.yy < 24, nod * .5, 0))
    over(out, body)
    if pose['mouth']:
        mx, my = pose['mouth']
        froth = (1, 2, 2, 1)[f]
        dab(out, mx, my + nod, froth)
        dab(out, mx + 2, my + nod + 1, 1)
    return out


def anoint(view, name, f):
    pose = POSES[name]
    p = (0.25, 0.7, 1.0, 1.0, 0.75, 0.35)[f]
    lick = (0, 0, 1, 0, 1, 0)[f]
    out = np.zeros_like(view.body)
    legs_at_rest(view, out)
    if pose['face'] is not None:
        body = turn_head(view, pose, p)
    else:
        sway = np.where(view.yy < 30, (0.0, 0.5, 1.0, 1.0, 0.5, 0.0)[f], 0.0)
        body = warp(view.body, sway, np.zeros_like(view.xx))
    over(out, body)
    # A paw the turning head uncovered would float on its own: only paws still under the body stay.
    out = drop_specks(out, 60)
    for i, (x, y) in enumerate(pose['spines']):
        dab(out, x, y, 2 if i % 3 == 0 else 1)
    if pose['mouth']:
        mx, my = rotate_point(pose, pose['mouth'], p)
        dab(out, mx, my, 2)
        if lick:
            x, y = int(round(mx)) - 1, int(round(my)) + 1
            if 0 <= x < out.shape[1] and 0 <= y < out.shape[0]:
                out[y, x] = (214, 108, 120, 255)
    return out


CLIPS = {'scratch': (scratch, 6, 60), 'chew': (chew, 4, 140), 'anoint': (anoint, 6, 110)}


def build(atlas):
    spec = ANIMALS['hedgehog']
    views = {v: View(atlas.frame(f'idle_{v}'), v, spec['views'][v], spec['outline']) for v in VIEWS}
    clips = {}
    for name, (make, count, ms) in CLIPS.items():
        frames = {v: [make(views[v], v, f) for f in range(count)] for v in VIEWS}
        atlas.add_clip(name, frames, ms)
        clips[name] = frames
    return clips


if __name__ == '__main__':
    import sys
    from common import contact_sheet
    atlas = Atlas('characters/hedgehog_juvenile_opt')
    clips = build(atlas)
    if len(sys.argv) > 1:
        rows = [[f for v in VIEWS for f in clips[name][v]] for name in clips]
        contact_sheet(rows, sys.argv[1], 4)
    if '--save' in sys.argv:
        atlas.save()
    print('hedgehog_juvenile_opt:', ', '.join(clips))
