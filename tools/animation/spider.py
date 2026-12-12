"""The garden cross spider (Araneus diadematus) and its orb web.

The web hangs upright, facing the camera; the spider sits on it head down and is seen from behind.
Every view therefore shows the same spider; rotate the sprite to let it climb along a thread.
Clips: idle (rests, a leg tests the threads), crawl (eight-legged walk), wrap (spins a catch with its hind legs).
Props in props/scenery-v9, drawn at world size: spider-web, spider-web-torn, silk-parcel (a wrapped moth).
"""
import numpy as np
from PIL import Image, ImageDraw

from birds import empty
from common import ART, VIEWS, opaque, over

W, H, ANCHOR = 28, 28, (14, 14)
K = .62  # drawing scale: about 9 world px across, legs included
INK = (34, 24, 26)
ABDOMEN = ((120, 70, 40), (158, 98, 52), (190, 132, 72))
CROSS = (244, 236, 214)
LEG, BAND = (112, 72, 46), (186, 138, 88)
TAU = 2 * np.pi
# Legs as (angle from "down" in degrees, femur, tibia), head down so the front pairs reach downwards.
LEGS = ((18, 7 * K, 8 * K), (52, 6.5 * K, 7 * K), (112, 5 * K, 5.5 * K), (150, 6 * K, 7 * K))
OUT = ART / 'props' / 'scenery-v9'


def _outline(a):
    full = opaque(a)
    grow = np.zeros_like(full)
    for d in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        grow |= np.roll(full, d, (0, 1))
    a[grow & ~full] = (*INK, 255)
    return a


def draw(phase=0., reach=None, wrap=0., lift=0.):
    """phase 0..1 swings the legs (crawl); reach lifts one front leg; wrap 0..1 turns the hind legs."""
    cx, cy = ANCHOR
    legs = Image.new('RGBA', (W, H))
    pen = ImageDraw.Draw(legs)
    for side in (-1, 1):
        for i, (angle, femur, tibia) in enumerate(LEGS):
            swing = 14 * np.sin(TAU * phase + (i + (side > 0) * 1) * np.pi)
            if wrap and i == 3:
                swing += 40 * np.sin(TAU * wrap + (side > 0) * np.pi)
            if reach is not None and (i, side) == reach:
                swing -= 18
            a = np.radians(angle + swing)
            root = np.array((cx + side * 1.5 * K, cy + 4 * K))
            out = np.array((side * np.sin(a), np.cos(a)))
            knee = root + out * femur + (0, (-2.5 - lift) * K)
            foot = knee + out * tibia * np.array((1, 1.1)) + (0, 1.5 * K)
            for grow, colour in ((2, INK), (0, LEG)):
                pen.line([tuple(root), tuple(knee), tuple(foot)], fill=(*colour, 255), width=1 + grow, joint='curve')
            mid = (knee + foot) / 2
            pen.point([tuple(np.round(knee)), tuple(np.round(mid))], fill=(*BAND, 255))
    body = Image.new('RGBA', (W, H))
    pen = ImageDraw.Draw(body)
    # Abdomen (above, because the spider hangs head down) with the pale cross and folium.
    up = lift * K
    pen.ellipse((cx - 4, cy - 7 - up, cx + 4, cy + 2 - up), fill=(*ABDOMEN[1], 255))
    pen.ellipse((cx - 2, cy - 5 - up, cx + 2, cy - up), fill=(*ABDOMEN[2], 255))
    pen.line([(cx, cy - 6 - up), (cx, cy - 1 - up)], fill=(*ABDOMEN[0], 255))
    for x, y in ((0, -4), (-1, -4), (1, -4), (0, -5), (0, -3)):
        pen.point((cx + x, cy + y - up), fill=(*CROSS, 255))
    # Cephalothorax and the little head below it.
    pen.ellipse((cx - 2, cy + 1, cx + 2, cy + 5), fill=(*ABDOMEN[0], 255))
    pen.point([(cx, cy + 5)], fill=(96, 60, 40, 255))
    a = _outline(np.array(body))
    return over(_outline(np.array(legs)), a)


def animations():
    idle = [draw(), draw(), draw(reach=(0, 1)), draw(reach=(0, 1)), draw(), draw(lift=.6), draw(lift=.6), draw(reach=(0, -1))]
    crawl = [draw(phase=i / 8) for i in range(8)]
    wrap = [draw(wrap=i / 8, lift=.4) for i in range(8)]
    return {
        'idle': (idle, [600, 260, 120, 160, 400, 220, 260, 200]),
        'crawl': (crawl, [60] * 8),
        'wrap': (wrap, [70] * 8),
    }


SILK = (226, 232, 236)


def web(torn=False, seed=3):
    """An orb web about 50×46 world px: anchor threads, a frame, radii, a spiral, a few dew drops."""
    w, h = 52, 48
    cx, cy = 26, 23
    rng = np.random.default_rng(seed)
    image = Image.new('RGBA', (w, h))
    pen = ImageDraw.Draw(image)
    silk, faint = (*SILK, 200), (*SILK, 120)
    frame = [(5, 3), (30, 1), (49, 6), (47, 40), (24, 46), (3, 41)]
    for a, b in zip(frame, frame[1:] + frame[:1]):
        pen.line([a, b], fill=faint, width=1)
    for a, b in (((5, 3), (0, 0)), ((49, 6), (51, 0)), ((47, 40), (51, 47))):
        pen.line([a, b], fill=faint)
    spokes = 14
    gap = set(range(3, 6)) if torn else set()
    radius = np.array([20 + 2 * np.sin(k * 1.7) for k in range(spokes)])
    angles = np.linspace(0, TAU, spokes, endpoint=False) + .07
    ends = [(cx + np.cos(t) * r, cy + np.sin(t) * r * .92) for t, r in zip(angles, radius)]
    for k, end in enumerate(ends):
        if k in gap:
            # Broken radius: a short loose end drifting down.
            mid = (cx + (end[0] - cx) * .35, cy + (end[1] - cy) * .35)
            pen.line([(cx, cy), mid, (mid[0] + 1, mid[1] + 4)], fill=faint)
            continue
        pen.line([(cx, cy), end], fill=silk)
    # The spiral: lines between neighbouring radii, getting wider apart outward; the hub stays open.
    r = 4.
    while r < 20:
        for k in range(spokes):
            k2 = (k + 1) % spokes
            if k in gap or k2 in gap:
                continue
            f1, f2 = r / radius[k] * 50 / 50, (r + .35) / radius[k2]
            a = (cx + np.cos(angles[k]) * r, cy + np.sin(angles[k]) * r * .92)
            b = (cx + np.cos(angles[k2]) * (r + .35), cy + np.sin(angles[k2]) * (r + .35) * .92)
            if f1 < 1 and f2 < 1:
                pen.line([a, b], fill=faint)
        r += 2.6 + r * .05
    pen.ellipse((cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5), outline=silk)
    a = np.array(image)
    # Dew catches the light.
    ys, xs = np.nonzero(a[..., 3] > 0)
    for i in rng.choice(len(xs), 9, replace=False):
        a[ys[i], xs[i]] = (250, 252, 255, 255)
    return a


def parcel():
    """A silk-wrapped moth hanging from a thread."""
    image = Image.new('RGBA', (9, 13))
    pen = ImageDraw.Draw(image)
    pen.line([(4, 0), (4, 4)], fill=(*SILK, 200))
    pen.ellipse((2, 4, 6, 11), fill=(222, 214, 200, 255))
    for y in (6, 8, 10):
        pen.line([(3, y), (5, y - 1)], fill=(180, 170, 156, 255))
    a = np.array(image)
    full = opaque(a)
    full[:4] = False
    grow = np.zeros_like(full)
    for d in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        grow |= np.roll(full, d, (0, 1))
    a[grow & ~full & (a[..., 3] == 0)] = (*INK, 255)
    return a


def build():
    Image.fromarray(web()).save(OUT / 'spider-web.png', optimize=True)
    Image.fromarray(web(torn=True)).save(OUT / 'spider-web-torn.png', optimize=True)
    Image.fromarray(parcel()).save(OUT / 'silk-parcel.png', optimize=True)
    atlas, clips = empty('spider', 'creatures/garden_spider', W, H, ANCHOR, 2), {}
    for clip, (frames, ms) in animations().items():
        clips[clip] = {v: frames for v in VIEWS}
        atlas.add_clip(clip, clips[clip], ms)
    return atlas, clips
