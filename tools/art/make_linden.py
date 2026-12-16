"""The great linden of the Lindenwiese, drawn like the other scenery sprites (supersampled, reduced
to pixel art, warm outline; see make_landmarks.py).

A Sommerlinde many centuries old standing alone on a knoll in a wet valley meadow: a short, enormous
trunk with deep twisted furrows, burrs and a hollow at its foot, thick buttress roots snaking out over
the knoll before they dive into the turf, and a huge domed crown of heart-shaped leaves, still green
in autumn but yellowing at its sunny rim.

Run: uv run --with pillow --with numpy python tools/art/make_linden.py
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_flowers import Canvas  # noqa: E402
from make_landmarks import CANOPY_SHADOW, dabs, finish, mix  # noqa: E402

W, H = 340, 320
CX, BASE = 170, 300

BARK = ('#17120e', '#251e18', '#352c24', '#463c32', '#594e42', '#6e6354', '#867a68', '#a09482')
ROOT = ('#211a13', '#34291f', '#4a3c2d', '#615040', '#7a6852', '#968468')
MOSS = ('#2a3a1a', '#3c5222', '#56702c', '#74903a')
LEAF = ('#0f2212', '#163019', '#1f3f20', '#2a5228', '#386630', '#4a7c38', '#609444', '#7aaa50')
GOLD = ('#5a6a24', '#7c8630', '#a0a03a', '#c2b448', '#dcc85a')
GRASS = ('#24401e', '#305426', '#3e6a2e', '#52803a', '#6a9646')


def ramp(tones, t):
    return tones[max(0, min(len(tones) - 1, int(t * len(tones))))]


def curve_pts(p0, p1, p2, p3, n):
    """Cubic Bezier through four control points."""
    out = []
    for i in range(n + 1):
        t = i / n
        a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out


def limb(c, pts, w0, w1, tones, r, moss=0.):
    """A tapering round limb or root along pts: ink rim, body, lit upper-left edge, shaded underside,
    bark grain along it and moss on top. Layers are laid over the whole length at once, so the
    segments join without seams."""
    n = len(pts) - 1
    widths = [w0 + (w1 - w0) * i / n for i in range(n + 1)]
    normals = []
    for i in range(n + 1):
        a, b = pts[max(0, i - 1)], pts[min(n, i + 1)]
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        nx, ny = -math.sin(ang), math.cos(ang)
        if ny < 0 or (ny == 0 and nx > 0):
            nx, ny = -nx, -ny
        normals.append((nx, ny))
    dark, mid, light = tones[0], tones[len(tones) // 2], tones[-1]

    def run(off, scale, col, extra=0.):
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]
            (nx, ny), w = normals[i], (widths[i] + widths[i + 1]) / 2
            o = off * w
            c.line([(x0 + nx * o, y0 + ny * o), (x1 + nx * o, y1 + ny * o)], max(.5, w * scale + extra), col)

    run(0, 1, mix(dark, '#120a05', .5), 1.1)
    run(0, 1, tones[1])
    run(-.08, .72, mid)
    run(-.26, .34, tones[-2])
    run(-.34, .14, light)
    run(.3, .3, dark)
    for _ in range(int(n * 1.6)):
        i = r.randrange(n)
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        (nx, ny), w = normals[i], widths[i]
        o = r.uniform(-.3, .28) * w
        c.line([(x0 + nx * o, y0 + ny * o), (x1 + nx * o, y1 + ny * o)], .45, mix(mid, dark, .7))
    if moss:
        for i in range(n):
            if r.random() < moss:
                (x0, y0), (nx, ny), w = pts[i], normals[i], widths[i]
                c.blob(x0 - nx * w * .34, y0 - ny * w * .34, w * .34, w * .16, 0, MOSS[:3], shift=.2)


def trunk(c, r):
    """The bole: flared into buttresses at the foot, short, very thick, its bark in deep furrows that
    twist a little as they climb; lit from the upper left like a cylinder."""
    top, bottom = 128, BASE - 4
    for yi in range(int((bottom - top) * 4)):
        y = bottom - yi / 4
        k = (bottom - y) / (bottom - top)
        flare = 1 + 1.5 * max(0, 1 - k / .36) ** 2
        half = (38 - 9 * k) * flare + 2.6 * math.sin(y * .19) + 1.6 * math.sin(y * .47)
        cx = CX - 5 * k + 4 * math.sin(k * 3.1)
        twist = k * 2.6
        for xi in range(int(half * 4)):
            u = (xi / 4) / half * 2 - 1
            wob = .5 * math.sin(y * .13 + u * 3) + .3 * math.sin(y * .41 - u * 5)
            ridge = math.sin(u * 15 + twist + wob)
            cyl = math.sqrt(max(0, 1 - u * u))
            light = (.66 - .46 * u) * (.45 + .55 * cyl)
            light += .13 if ridge > .5 else -.28 if ridge < -.5 else .04 * ridge
            light += .08 * (r.random() - .5)
            col = ramp(BARK, max(0, min(.999, light)))
            x = cx - half + xi / 4 * 2
            c.d.rectangle([x * 8, y * 8, (x + .5) * 8 + 1, (y + .25) * 8 + 1], fill=tuple(int(col[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
    # Lichen and moss on the shaded side and in the furrows near the ground.
    for _ in range(120):
        y = r.uniform(top + 30, bottom - 2)
        k = (bottom - y) / (bottom - top)
        half = (38 - 9 * k) * (1 + 1.5 * max(0, 1 - k / .36) ** 2)
        x = CX - 5 * k + r.uniform(-.2, .9) * half
        if r.random() < .55:
            c.disc(x, y, r.uniform(.7, 1.5), r.choice(MOSS))
        else:
            c.disc(x, y, r.uniform(.5, 1), r.choice(('#8a9a7a', '#a4ae90', '#6e7e62')))
    # Burrs: knobbly swellings where shoots once sprouted, each with a ring of twigs.
    for bx, by, rad in ((CX - 30, 236, 7), (CX + 22, 196, 5.5), (CX - 12, 168, 5), (CX + 34, 252, 6), (CX - 26, 190, 4)):
        c.blob(bx, by, rad, rad * .8, 0, (BARK[1], BARK[3], BARK[5]), shift=.22)
        for a in range(5):
            ang = a * 1.3 + bx
            c.line([(bx, by), (bx + math.cos(ang) * rad * 1.3, by + math.sin(ang) * rad * 1.1)], .5, BARK[0])
    # The hollow at its foot: centuries of rot opened the heart of the tree. Dark inside, a lip of
    # callus round it, leaf litter blown in.
    hx, hy = CX + 6, BASE - 26
    c.poly([(hx - 12, hy + 16), (hx - 13, hy - 2), (hx - 8, hy - 18), (hx - 1, hy - 26), (hx + 6, hy - 20),
            (hx + 11, hy - 4), (hx + 12, hy + 16)], (78, 64, 48))
    c.poly([(hx - 9, hy + 16), (hx - 10, hy - 1), (hx - 6, hy - 15), (hx - 1, hy - 21), (hx + 4, hy - 16),
            (hx + 8, hy - 3), (hx + 9, hy + 16)], (14, 10, 7))
    c.poly([(hx - 5, hy + 16), (hx - 6, hy + 4), (hx, hy - 8), (hx + 5, hy + 4), (hx + 5, hy + 16)], (26, 19, 13))
    for _ in range(14):
        c.disc(hx + r.uniform(-8, 8), hy + 12 + r.uniform(-2, 3), .9, r.choice(('#9a6a2a', '#c0902e', '#7a4a20', '#d4b04a')))


ROOTS = [
    # start (offset from the trunk foot), two control points, end, width at the foot; back roots first
    ((-52, -20), (-74, -34), (-98, -30), (-124, -26), 13, 'back'),
    ((50, -22), (72, -36), (96, -30), (126, -24), 12, 'back'),
    ((-60, -10), (-92, -14), (-116, 2), (-156, -4), 20, 'front'),
    ((-50, -2), (-70, 14), (-96, 10), (-128, 16), 18, 'front'),
    ((-30, 2), (-40, 14), (-54, 14), (-70, 19), 15, 'front'),
    ((-6, 4), (-8, 12), (-16, 16), (-24, 20), 13, 'front'),
    ((18, 4), (24, 12), (36, 14), (48, 20), 14, 'front'),
    ((38, 0), (56, 16), (80, 8), (104, 16), 17, 'front'),
    ((58, -10), (88, -16), (112, 0), (152, -6), 20, 'front'),
]


def roots(c, r, layer):
    """Buttress roots running out over the knoll, rising and dipping through the turf before they
    dive in for good; the ones toward the viewer come down to the bottom of the sprite."""
    for (sx, sy), (ax, ay), (bx, by), (ex, ey), w, which in ROOTS:
        if which != layer:
            continue
        jitter = lambda v: v + r.uniform(-3, 3)
        pts = curve_pts((CX + sx, BASE - 8 + sy), (CX + jitter(ax), BASE - 8 + jitter(ay)),
                        (CX + jitter(bx), BASE - 8 + jitter(by)), (CX + ex, BASE - 8 + ey), 22)
        # Knobbly: the root swells and pinches as it goes.
        pts = [(x, y + 1.4 * math.sin(i * .9 + sx)) for i, (x, y) in enumerate(pts)]
        limb(c, pts, w, 2.4, ROOT, r, moss=.38)
        tx, ty = pts[-1]
        tuft(c, tx, ty + 1, 8, r)
        # Where a big root dips into the ground halfway and comes up again, the grass covers its back.
        if w > 15:
            mx, my = pts[14]
            tuft(c, mx, my + w * .28, 7, r)


def tuft(c, x, y, n, r):
    for _ in range(n):
        gx = x + r.uniform(-6, 6)
        c.line([(gx, y + 1), (gx + r.uniform(-2, 2), y - r.uniform(2, 6))], .8, r.choice(GRASS))


def limbs(c, r):
    """The great limbs: five rising from a bowl high on the trunk, dividing into branches that
    disappear into the crown."""
    fork = (CX - 4, 140)
    for (ax, ay), (bx, by), (ex, ey), w in (
            ((-30, -20), (-80, -40), (-128, -66), 16),
            ((-16, -40), (-46, -76), (-70, -112), 15),
            ((2, -44), (-4, -92), (6, -128), 15),
            ((20, -38), (52, -74), (78, -108), 14),
            ((34, -16), (84, -34), (130, -60), 15)):
        p = curve_pts(fork, (fork[0] + ax, fork[1] + ay), (fork[0] + bx, fork[1] + by), (fork[0] + ex, fork[1] + ey), 14)
        limb(c, p, w, 4, BARK, r)
        for k in (6, 10):
            x0, y0 = p[k]
            for side in (-1, 1):
                a = math.atan2(p[k + 1][1] - y0, p[k + 1][0] - x0) + side * r.uniform(.5, .9)
                ln = r.uniform(16, 30)
                q = curve_pts((x0, y0), (x0 + math.cos(a) * ln * .4, y0 + math.sin(a) * ln * .4 - 3),
                              (x0 + math.cos(a) * ln * .8, y0 + math.sin(a) * ln * .8 - 4),
                              (x0 + math.cos(a) * ln, y0 + math.sin(a) * ln - 2), 6)
                limb(c, q, w * .42, 1.6, BARK, r)


def heart_leaf(c, x, y, size, ang, col, dark):
    """A linden leaf: a heart with a drawn-out tip, seen at a slant."""
    ca, sa = math.cos(ang), math.sin(ang)
    pts = []
    for i in range(16):
        t = i / 16 * math.tau
        hx = 16 * math.sin(t) ** 3
        hy = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        hx, hy = hx / 17 * size, hy / 17 * size * .9
        pts.append((x + hx * ca - hy * sa, y + hx * sa + hy * ca))
    c.poly(pts, tuple(int(dark[i:i + 2], 16) for i in (1, 3, 5)))
    inner = [(x + (px - x) * .78 - sa * size * .08, y + (py - y) * .78 + ca * size * .06) for px, py in pts]
    c.poly(inner, tuple(int(col[i:i + 2], 16) for i in (1, 3, 5)))


def crown(c, r):
    """The dome: a dark mass of foliage lobes, then thousands of short leaf strokes lit from the
    upper left, heart-shaped leaves along the silhouette and a few gaps showing the branches."""
    lobes = [
        (170, 92, 150, 78), (96, 128, 66, 44), (244, 126, 68, 44), (60, 150, 42, 26), (282, 148, 42, 26),
        (122, 62, 72, 46), (220, 60, 74, 46), (170, 36, 72, 34), (130, 156, 54, 26), (212, 158, 54, 26),
        (40, 118, 30, 26), (300, 116, 30, 26), (82, 82, 46, 36), (262, 84, 46, 36),
    ]
    # Back layer: the shadowed inside of the crown.
    for cx, cy, rx, ry in lobes:
        c.blob(cx, cy, rx, ry, 0, (LEAF[0], LEAF[1], LEAF[2]), shift=.06)
    # Gaps showing limbs deep inside.
    for gx, gy in ((128, 128), (206, 122), (170, 140), (94, 112), (250, 108)):
        c.blob(gx, gy, 9, 6, 0, ('#0a140c', '#0e1a10', '#122014'), shift=0)
    # Leaf mass, lobe by lobe, lit from the upper left.
    for cx, cy, rx, ry in lobes:
        c.blob(cx - rx * .06, cy - ry * .08, rx * .86, ry * .84, 0, (LEAF[2], LEAF[3], LEAF[4]), shift=.14)
    for cx, cy, rx, ry in lobes:
        dabs(c, cx, cy, rx * .92, ry * .9, int(rx * ry * .55), LEAF, r, length=2.6, width=.75)
    # The sunny rim is turning: a few clusters of gold among the green on the upper left of the lobes.
    for cx, cy, rx, ry in lobes:
        for _ in range(int(rx * ry * .0016) + 1):
            t, d = r.uniform(math.pi * 1.0, math.pi * 1.75), math.sqrt(r.uniform(.4, .95))
            gx, gy = cx + math.cos(t) * rx * d * .9, cy + math.sin(t) * ry * d * .88
            for _ in range(r.randint(7, 16)):
                x, y = gx + r.uniform(-5, 5), gy + r.uniform(-3.5, 3.5)
                c.line([(x, y), (x + r.uniform(-1.6, 1.6), y + r.uniform(-1.2, 1.2))], .8, r.choice(GOLD[1:]))
    # Hearts along the silhouette and hanging from the underside.
    for cx, cy, rx, ry in lobes:
        for _ in range(int(rx * .5)):
            t = r.uniform(0, math.tau)
            x, y = cx + math.cos(t) * rx * r.uniform(.84, 1.0), cy + math.sin(t) * ry * r.uniform(.84, 1.0)
            lit = -math.cos(t) * .6 - math.sin(t) * .8
            col = r.choice(GOLD[2:]) if lit > .6 and r.random() < .12 else ramp(LEAF, .5 + lit * .42)
            heart_leaf(c, x, y, r.uniform(2.6, 3.6), t + math.pi / 2 + r.uniform(-.5, .5), col, LEAF[1])
    # Bracts with the last seed clusters: pale tongues hanging under the leaves.
    for _ in range(46):
        cx, cy, rx, ry = r.choice(lobes)
        t, d = r.uniform(0, math.tau), math.sqrt(r.random()) * .8
        x, y = cx + math.cos(t) * rx * d, cy + math.sin(t) * ry * d
        c.line([(x, y), (x + 1.2, y + 3.4)], 1, '#b8ae6a')
        c.disc(x + 1.4, y + 4.4, .7, '#6a5a32')


def ground(c, r):
    """The knoll top round the foot of the trunk: grass and a few fallen yellow leaves. The crown's
    shade is baked into the ground (LindenMeadowTerrain.ts), so the sprite casts none of its own."""
    c.blob(CX + 4, BASE - 2, 70, 7, 0, CANOPY_SHADOW, shift=.02)
    for _ in range(140):
        x = CX + r.uniform(-150, 150)
        y = BASE + 6 + r.uniform(-9, 11) * (1 - abs(x - CX) / 170)
        c.line([(x, y + 1), (x + r.uniform(-1.6, 1.6), y - r.uniform(2, 6))], .8, r.choice(GRASS))
    for _ in range(40):
        x = CX + r.uniform(-120, 120)
        y = BASE + 4 + r.uniform(-6, 12)
        c.blob(x, y, 1.6, 1, r.uniform(0, 3), ('#7a5a1c', '#c0962e', '#e0c25a'), shift=.2)


def giant_linden():
    c = Canvas(W, H)
    r = random.Random(1915)
    ground(c, r)
    roots(c, r, 'back')
    trunk(c, r)
    limbs(c, r)
    crown(c, r)
    roots(c, r, 'front')
    finish(c, 'giant-linden')


if __name__ == '__main__':
    giant_linden()
