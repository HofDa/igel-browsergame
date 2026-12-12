"""Crawl, scuttle and hop cycles for the small garden animals."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from common import VIEWS, Atlas, opaque, over, smooth, warp

FRAMES = 12
TAU = 2 * np.pi
FORWARD = {'w': (-1, 0), 'sw': (-.75, .6), 's': (0, 1), 'n': (0, -1), 'nw': (-.75, -.6)}


def grid(a):
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
    return xx.astype(float), yy.astype(float)


def walk_bug(art, view, reach, wave):
    """Moves each leg of an insect. `wave` is the phase step from one leg to the next."""
    mask = opaque(art)
    disc = np.hypot(*np.mgrid[-2:3, -2:3]) < 2.3
    body = ndimage.binary_opening(mask, disc)
    body |= mask & ndimage.binary_dilation(body)
    labels, count = ndimage.label(mask & ~body, np.ones((3, 3)))
    xx, yy = grid(art)
    fx, fy = FORWARD[view]
    by, bx = ndimage.center_of_mass(body)
    ahead = (xx - bx) * fx + (yy - by) * fy
    side = (xx - bx) * -fy + (yy - by) * fx
    distance = ndimage.distance_transform_edt(~body)
    front = ahead[body].max()
    limbs = []
    for i in range(1, count + 1):
        pixels = labels == i
        if pixels.sum() < 4:
            body |= pixels
            continue
        limbs.append((pixels, ahead[pixels].mean(), np.sign(side[pixels].mean())))
    order = {s: sorted((l[1] for l in limbs if l[2] == s and l[1] <= front), reverse=True) for s in (-1, 0, 1)}
    frames = []
    for n in range(FRAMES):
        f = n / FRAMES
        out = np.zeros_like(art)
        for pixels, position, s in limbs:
            part = np.zeros_like(art)
            part[pixels] = art[pixels]
            weight = np.clip(distance / max(3, distance[pixels].max()), 0, 1)
            if position > front:  # antenna: slow feeling movement
                swing, lift = .9 * np.sin(TAU * f + s), 0
            else:
                phase = (f + order[s].index(position) * wave + (.5 if s > 0 else 0)) % 1
                duty = .55
                if phase < duty:
                    swing, lift = reach * (1 - 2 * phase / duty), 0
                else:
                    t = (phase - duty) / (1 - duty)
                    swing, lift = -reach * np.cos(np.pi * t), np.sin(np.pi * t)
            # Walking along the screen depth, legs reach out sideways instead of overlapping.
            over(out, warp(part, weight * swing * fx, weight * (swing * fy - lift)))
        core = np.zeros_like(art)
        core[body] = art[body]
        over(out, core)
        frames.append(out)
    return frames


def crawl_worm(art, view):
    """Peristalsis: a stretch wave runs from head to tail while the body ripples."""
    xx, yy = grid(art)
    fx, fy = FORWARD[view]
    norm = np.hypot(fx, fy)
    fx, fy = fx / norm, fy / norm
    ahead = xx * fx + yy * fy
    mask = opaque(art)
    lo, hi = ahead[mask].min(), ahead[mask].max()
    u = (hi - ahead) / (hi - lo)
    frames = []
    for n in range(FRAMES):
        f = n / FRAMES
        stretch = 1.7 * np.sin(TAU * (f - u))
        ripple = 1.1 * np.sin(TAU * (f - u * 1.2) + 1.2) * smooth(u + .3)
        if view == 'w':  # seen from the side the ripple lifts off the ground, it never sinks in
            frames.append(warp(art, stretch * fx, -np.abs(ripple) + .4))
        else:
            frames.append(warp(art, stretch * fx - ripple * fy, stretch * fy + ripple * fx))
    return frames


def crawl_snail(art, view):
    xx, yy = grid(art)
    fx, fy = FORWARD[view]
    mask = opaque(art)
    ahead = xx * fx + yy * fy * .6
    lo, hi = ahead[mask].min(), ahead[mask].max()
    u = (ahead - lo) / (hi - lo)
    bottom = np.nonzero(mask.any(1))[0][-1]
    foot = smooth((yy - bottom + 9) / 5)
    if view in ('s', 'n'):
        head = smooth((yy - 47) / 8) if view == 's' else smooth((24 - yy) / 8)
    else:
        head = smooth((u - .68) / .2)
    frames = []
    for n in range(FRAMES):
        f = n / FRAMES
        # The foot ripples, the head reaches out, and the heavy shell follows half a beat later.
        reach = 1.5 * np.sin(TAU * f) * head + .7 * np.sin(TAU * (f - .3)) * (1 - head)
        ripple = .9 * np.sin(TAU * (f * 2 - u * 2.5)) * foot * (1 - head)
        feelers = 1.1 * np.sin(TAU * f + 1) * head * smooth((bottom - 12 - yy) / 8)
        rock = .6 * np.sin(TAU * (f - .3)) * (1 - head) * (1 - foot)
        frames.append(warp(art, (reach + ripple) * fx + (feelers if fx == 0 else 0),
                           reach * fy * .6 - rock + (feelers * .6 if fx else 0)))
    return frames


# Extended hind legs while airborne: hip -> knee -> toes, for each leg.
FROG_LEGS = {
    'w': [[(45, 44), (52, 49), (48, 54), (57, 60)]],
    'sw': [[(47, 42), (53, 46), (49, 50), (57, 53)]],
    's': [[(20, 45), (15, 50), (20, 54), (14, 59)], [(44, 45), (49, 50), (44, 54), (50, 59)]],
    'n': [[(22, 47), (16, 51), (22, 55), (17, 60)], [(42, 47), (48, 51), (42, 55), (47, 60)]],
    'nw': [[(46, 46), (53, 50), (49, 54), (57, 59)]],
}


def hop_frog(art, view):
    h, w = art.shape[:2]
    xx, yy = grid(art)
    base = np.nonzero(opaque(art).any(1))[0][-1]
    colors = [tuple(map(int, c)) for c in np.unique(art[opaque(art)], axis=0)]
    greens = sorted((c for c in colors if c[1] > c[0] + 15 and c[1] > c[2] + 25), key=sum)
    dark = (28, 60, 48, 255)
    mid, light = greens[len(greens) // 2], greens[-2]
    # height, squash (1 = normal), pitch (nose up), leg extension
    poses = [(0, 1, 0, 0), (0, .93, 0, 0), (0, .85, -.04, 0), (2, 1.04, .16, .7), (7, 1.08, .14, 1), (12, 1.04, .08, 1),
             (14, 1, 0, .75), (12, .99, -.08, .4), (6, 1, -.12, .1), (0, .9, -.05, 0), (0, .87, 0, 0), (0, .95, 0, 0)]
    frames = []
    for height, squash, pitch, extend in poses:
        cx = 32
        sy = base - (base - (yy + height)) / squash
        sx = cx + (xx - cx) * np.sqrt(squash)
        if FORWARD[view][0]:
            sy = sy + pitch * (cx - xx) * 1.0
        else:
            sy = base - (base - sy) * (1 + abs(pitch) * .2)
        out = np.zeros_like(art)
        if extend:
            image = Image.new('RGBA', (w, h))
            draw = ImageDraw.Draw(image)
            for leg in FROG_LEGS[view]:
                hip = np.array(leg[0], float)
                points = [tuple((hip + (np.array(p) - hip) * extend - (0, height)).round().astype(int)) for p in leg]
                for a, b, width in zip(points, points[1:], (7, 5, 4)):
                    draw.line([a, b], fill=dark, width=width)
                    draw.ellipse([b[0] - width // 2, b[1] - width // 2, b[0] + width // 2, b[1] + width // 2], fill=dark)
                for a, b, width, color in zip(points, points[1:], (5, 3, 2), (mid, light, mid)):
                    draw.line([a, b], fill=color, width=width)
                x, y = points[-1]
                for dx in (-2, 0, 2):
                    draw.line([(x, y), (x + dx + 1, y + 2)], fill=dark)
            over(out, np.array(image))
        ix, iy = np.floor(sx + .5).astype(int), np.floor(sy + .5).astype(int)
        ok = (ix >= 0) & (iy >= 0) & (ix < w) & (iy < h)
        body = np.zeros_like(art)
        body[ok] = art[iy[ok], ix[ok]]
        frames.append(over(out, body))
    return frames


def build():
    """Yields (atlas, {clip: frames per view})."""
    def make(path, clips):
        atlas = Atlas(path)
        sheets = {}
        for clip, (fn, ms) in clips.items():
            sheets[clip] = {v: fn(atlas.frame(f'idle_{v}'), v) for v in VIEWS}
            atlas.set_clip(clip, sheets[clip], ms)
        return atlas, sheets
    yield make('creatures/ground_beetle_v9', {
        'walk': (lambda a, v: walk_bug(a, v, 2.6, .5), 45), 'run': (lambda a, v: walk_bug(a, v, 3.2, .5), 30)})
    yield make('creatures/woodlouse_v9', {'scuttle': (lambda a, v: walk_bug(a, v, 2, .2), 48)})
    yield make('creatures/earthworm_v9', {'crawl': (crawl_worm, 75)})
    yield make('creatures/garden_snail_v9', {'crawl': (crawl_snail, 110)})
    yield make('creatures/garden_frog_v9', {'hop': (hop_frog, [170, 70, 80, 45, 50, 55, 60, 55, 50, 60, 80, 130])})
