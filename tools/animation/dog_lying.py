"""The dog lying down seen from the side: rounded body, folded haunch, forelegs stretched out under the chin."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from common import drop_specks, edge, opaque, over, polygon

LINE, DEEP, COAT, LIGHT = (72, 38, 36), (172, 96, 56), (224, 146, 80), (246, 184, 112)
SHADE, CREAM, SAND, SADDLE = (198, 120, 68), (246, 224, 176), (226, 184, 134), (112, 62, 54)

# Standing art is moved, never bent: body and head keep their pixels, limbs are drawn in their new place.
LYING = {
    'w': dict(
        body=(0, 19), back=[(34, 60), (42, 55), (51, 53), (61, 52), (70, 53), (78, 57), (83, 64), (84, 71), (81, 77)],
        under=[(60, 78), (40, 78), (31, 76), (29, 69)],
        thigh=(0, 19), head=(1, 37), skull=[(0, 0), (46, 0), (45, 28), (40, 38), (30, 42), (24, 42), (24, 37), (0, 37)],
        haunch=((71, 67), (11, 11), -8), hind=([(74, 75), (66, 76), (56, 76)], 3), fore=([(43, 71), (34, 75), (22, 75), (9, 75)], 3),
        far=([(30, 73), (20, 73), (5, 73)], 2.5), elbow=((41, 69), (7, 8), 10), tail=[(82, 73), (90, 76), (98, 76), (106, 72)]),
    'sw': dict(
        body=(0, 19), back=[(48, 60), (55, 53), (63, 49), (71, 49), (78, 53), (83, 60), (84, 68), (80, 75)],
        under=[(66, 77), (50, 78), (34, 78), (32, 68)],
        thigh=(0, 19), head=(0, 34), skull=[(0, 0), (56, 0), (55, 29), (51, 37), (44, 43), (32, 43), (30, 40), (20, 41)],
        haunch=((73, 66), (9, 11), -6), hind=([(76, 73), (69, 75), (61, 76)], 3), fore=([(54, 72), (49, 75), (43, 77)], 3.4),
        far=([(36, 73), (32, 75), (28, 76)], 3), elbow=None, tail=[(82, 70), (90, 75), (98, 75), (104, 71)]),
    'nw': dict(
        body=(0, 18), back=[(33, 63), (40, 56), (49, 53), (60, 52), (70, 54), (77, 59), (81, 67), (79, 75)],
        under=[(72, 79), (56, 78), (42, 76), (33, 72)],
        thigh=(0, 18), head=(0, 34), skull=[(0, 0), (54, 0), (52, 28), (44, 33), (33, 40), (20, 40)],
        haunch=((65, 67), (11, 10), 8), hind=([(66, 76), (58, 77), (50, 77)], 3), fore=([(36, 71), (30, 72), (24, 72)], 3),
        far=None, elbow=None, tail=[(78, 73), (86, 78), (95, 79), (104, 75)], behind=True),
}


def curve(points, n=12):
    """Catmull-Rom through the points."""
    p = [np.array(q, float) for q in points]
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.arange(n) / n:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array([*out, p[-2]])


def limb(shape, points, radius, taper=1., far=False, tip=7, fur=False):
    """A leg or tail along a curve: lit from above, dark below, with a pale paw or tip."""
    h, w = shape
    yy, xx = np.mgrid[:h, :w].astype(float)
    line = curve(points)
    t = np.linspace(0, 1, len(line))
    r = radius * (1 + (taper - 1) * t)
    d = np.hypot(xx[..., None] - line[:, 0], yy[..., None] - line[:, 1]) - r
    mask = d.min(-1) <= 0
    near = d.argmin(-1)
    out = np.zeros((h, w, 4), np.uint8)
    over_axis = yy - line[near, 1]
    for area, colour in ((mask, SHADE if far else COAT), (mask & (over_axis < -.9), DEEP if far else LIGHT), (mask & (over_axis > 1.2), DEEP)):
        out[area] = (*colour, 255)
    left = np.hypot(*(line[-1] - line[near]).transpose(2, 0, 1))
    pale = mask & (left < tip)
    out[pale] = (*(SAND if far else CREAM), 255)
    out[pale & (over_axis > 1)] = (*SAND, 255)
    if fur:
        out[mask & (over_axis < -.4) & ~pale] = (133, 70, 56, 255)
    out[edge(np.pad(mask, 1))[1:-1, 1:-1]] = (*LINE, 255)
    if not fur:
        # Two toes.
        x, y = line[-1]
        for k in (0, 2):
            px, py = int(round(x - radius + 2 + k)), int(round(y + 1))
            if mask[py, px]:
                out[py, px] = (*DEEP, 255)
    return out


def oval(shape, centre, size, tilt):
    h, w = shape
    yy, xx = np.mgrid[:h, :w].astype(float)
    a = np.radians(tilt)
    x, y = xx - centre[0], yy - centre[1]
    return np.hypot((x * np.cos(a) + y * np.sin(a)) / size[0], (-x * np.sin(a) + y * np.cos(a)) / size[1])


def shifted(a, dx, dy):
    return np.array(Image.fromarray(a).transform((a.shape[1], a.shape[0]), Image.AFFINE, (1, 0, -round(dx), 0, 1, -round(dy))))


def lying(view, body, art, q=1., breath=0.):
    """body: standing trunk without legs, head and tail. q 0..1: the last bit of lying down."""
    pose = LYING[view]
    shape = body.shape[:2]
    up = (1 - q) * 5
    out = np.zeros_like(body)
    rise = 1.5 * breath + up
    outline = curve([(x, y - rise * np.clip((78 - y) / 18, 0, 1)) for x, y in pose['back']])
    mask = polygon(shape, [tuple(p) for p in outline] + pose['under'])
    # While settling, the tail still sinks and the forelegs still slide forward.
    (x0, y0), tilt = pose['tail'][0], np.radians(60 * (1 - q))
    tail = [(x0 + (x - x0) * np.cos(tilt) + (y - y0) * np.sin(tilt), y0 - up + (y - y0) * np.cos(tilt) - (x - x0) * np.sin(tilt)) for x, y in pose['tail']]

    def reach(leg):
        points, radius = leg
        (a, b), k = points[0], 1 - .5 * (1 - q)
        return [(a + (x - a) * k, y) for x, y in points], radius

    over(out, limb(shape, tail, 4.2, .5, tip=9, fur=True))
    skull = polygon(shape, pose['skull'])
    head = shifted(np.where(skull[..., None], art, 0).astype(np.uint8), pose['head'][0], pose['head'][1] - up * 2 - .8 * breath)
    if pose.get('far'):
        over(out, limb(shape, *reach(pose['far']), far=True))
    if pose.get('behind'):
        over(out, limb(shape, *reach(pose['fore'])))
        over(out, head)
    # The coat keeps the pattern of the standing dog.
    moved = shifted(body, pose['body'][0], pose['body'][1] - rise)
    tone = moved[..., :3].astype(int).sum(-1)
    inside = opaque(moved) & ~ndimage.binary_dilation(edge(opaque(moved)), iterations=1) & (tone > 190)
    # Only small gaps borrow their neighbour's colour; beyond that it is plain coat.
    far, near = ndimage.distance_transform_edt(~inside, return_indices=True)
    coat = moved[near[0], near[1]]
    coat[(far > 2) & (np.mgrid[:shape[0], :1][0] > 62)] = (*COAT, 255)
    coat[..., 3] = 255
    yy, xx = np.mgrid[:shape[0], :shape[1]].astype(float)
    coat[(yy > 72 + (xx.astype(int) % 5 == 0))] = (*SHADE, 255)
    coat[yy > 75] = (*DEEP, 255)
    out[mask] = coat[mask]
    out[edge(mask)] = (*LINE, 255)
    if pose.get('behind'):
        out[edge(mask) & ndimage.binary_erosion(opaque(head), iterations=2) & (yy < 68)] = (*DEEP, 255)
    # Haunch: a big rounded thigh with the foot tucked in front of it.
    (cx, cy), size, tilt = pose['haunch']
    o = oval(shape, (cx, cy - rise * .5), size, tilt)
    thigh = (o <= 1) & mask & ~edge(mask)
    # The thigh keeps its fur, but not the saddle's dark patch.
    fur = shifted(body, *pose['thigh'])
    bright = opaque(fur) & (fur[..., :3].astype(int).sum(-1) > 400) & (fur[..., 0] > 190)
    out[thigh] = np.where(bright[..., None], fur, (*COAT, 255))[thigh]
    out[thigh & (o > .62) & (o <= .8) & (xx > cx) & (yy > cy + 2)] = (*SHADE, 255)
    out[thigh & (o > .8) & (xx > cx - 3) & (yy > cy)] = (*DEEP, 255)
    ring = (o > .88) & (o <= 1.03) & mask & (yy < cy + size[1] * .72) & (xx < cx + size[0] * .3)
    out[ring] = (*SADDLE, 255)
    out[ring & (xx < cx - size[0] * .55)] = (*LINE, 255)
    over(out, limb(shape, *pose['hind']))
    if not pose.get('behind'):
        if pose['elbow']:
            centre, size, tilt = pose['elbow']
            o = oval(shape, centre, size, tilt)
            out[(o <= 1) & mask & ~edge(mask)] = (*COAT, 255)
            out[(o > .8) & (o <= 1.02) & (xx > centre[0] + 1) & mask & (yy > centre[1] - 4)] = (*DEEP, 255)
        if view == 'sw':
            over(out, head)
            over(out, limb(shape, *reach(pose['far'])))
            over(out, limb(shape, *reach(pose['fore'])))
        else:
            over(out, limb(shape, *reach(pose['fore'])))
            over(out, head)
    out[78:][edge(opaque(out))[78:]] = (*LINE, 255)
    return drop_specks(out, 10)
