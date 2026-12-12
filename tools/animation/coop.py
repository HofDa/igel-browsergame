"""The chicken coop: a red hen house on stilts with a ramp, and the wire fence around its run."""
import numpy as np
from PIL import Image, ImageDraw

from common import ART, edge, opaque

OUT = ART / 'props' / 'scenery-v9'
INK = (44, 26, 30)
RED = ((104, 38, 36), (134, 50, 42), (160, 64, 48), (184, 82, 58))
CREAM = ((150, 122, 92), (196, 170, 130), (226, 206, 164), (242, 228, 192))
WOOD = ((86, 56, 40), (116, 78, 50), (148, 102, 64), (176, 128, 82))
SLATE = ((70, 58, 58), (98, 82, 76), (122, 104, 92), (148, 128, 110))
STRAW = ((150, 112, 50), (196, 154, 72), (230, 194, 104))
rng = np.random.default_rng(11)


def tones(palette, value):
    """value 0..1 -> one of the palette's four tones."""
    return np.array(palette)[np.clip((np.asarray(value) * 4).astype(int), 0, 3)]


class Canvas:
    def __init__(self, w, h):
        self.a = np.zeros((h, w, 4), np.uint8)
        self.yy, self.xx = np.mgrid[:h, :w] + .5

    def face(self, o, a, b, colour, inside=None, rim=True):
        """Paints the parallelogram o + u*a + v*b; colour(s, t) gets the distance in px along a and b."""
        (ax, ay), (bx, by) = a, b
        det = ax * by - ay * bx
        dx, dy = self.xx - o[0], self.yy - o[1]
        u, v = (dx * by - dy * bx) / det, (ax * dy - ay * dx) / det
        mask = (u >= 0) & (u < 1) & (v >= 0) & (v < 1)
        if inside:
            mask &= inside(u, v)
        la, lb = np.hypot(ax, ay), np.hypot(bx, by)
        self.a[mask, :3] = np.clip(colour(u * la, v * lb), 0, 255)[mask]
        self.a[mask, 3] = 255
        if rim:
            border = mask & edge(np.pad(mask, 1))[1:-1, 1:-1]
            self.a[border, :3] = INK
        return mask

    def outline(self):
        full = opaque(self.a)
        grow = np.zeros_like(full)
        for d in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            grow |= np.roll(full, d, (0, 1))
        self.a[grow & ~full] = (*INK, 255)

    def line(self, points, colour, width=1):
        image = Image.fromarray(self.a)
        ImageDraw.Draw(image).line([tuple(p) for p in points], fill=(*colour, 255), width=width)
        self.a = np.array(image)

    def save(self, name):
        a = self.a
        ys, xs = np.nonzero(opaque(a))
        a = np.pad(a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], ((1, 1), (1, 1), (0, 0)))
        Image.fromarray(a).save(OUT / f'{name}.png', optimize=True)
        return xs.min() - 1, ys.min() - 1, a.shape


def planks(palette, width=8, shade=0., along=False):
    """Boards with grain, a dark joint and a light edge. along: boards run along s instead of t."""
    table = rng.random((64, 400))

    def colour(s, t):
        if along:
            s, t = t, s
        k, f = np.floor(s / width).astype(int) % 64, s % width
        grain = np.sin(t * .22 + k * 5 + 1.6 * np.sin(t * .07 + f * .9)) * .12 + (table[k, (t / 5).astype(int) % 400] - .5) * .18
        value = .56 + shade + grain + (table[k, 0] - .5) * .2
        value = np.where(f < 1, .05, np.where(f < 2, value + .2, value))
        out = tones(palette, np.clip(value, 0, .99)).astype(float)
        nail = (np.abs(f - width / 2) < .6) & ((t % 46 < 4) & (t % 46 > 2.6))
        out[nail] = palette[0]
        return out
    return colour


def shingles(shade=0.):
    table = rng.random((64, 64))

    def colour(s, t):
        # t runs down the slope
        row = np.floor(t / 9).astype(int)
        f = t % 9
        shift = s + (row % 2) * 5 + (table[row % 64, 0] * 3)
        k, g = np.floor(shift / 10).astype(int), shift % 10
        ragged = f + table[row % 64, k % 64] * 2.4
        value = .5 + shade + (table[k % 64, row % 64] - .5) * .55 + np.where(f < 2.5, -.22, 0) + np.where((f > 6) & (f < 8), .16, 0)
        out = tones(SLATE, np.clip(value, 0, .99)).astype(float)
        out[(ragged > 9) | (g < 1)] = INK
        moss = (table[(k * 3 + 7) % 64, (row * 5) % 64] > .9) & (f > 3) & (g > 2)
        out[moss] = (104, 118, 66)
        return out
    return colour


def flat(colour):
    return lambda s, t: np.broadcast_to(np.array(colour, float), (*s.shape, 3))


def board(palette, shade=0.):
    return planks(palette, 99, shade, along=True)


def house():
    c = Canvas(200, 212)
    D = np.array((50., -20.))  # depth of the house on screen
    L, R, FLOOR, EAVE, GROUND, APEX = 34, 126, 158, 104, 184, (80, 58)
    # Shade under the floor, then the stilts.
    c.face((L + 4, FLOOR), (R - L - 4, 0), (0, 12), flat((58, 42, 36)), rim=False)
    c.face((R, FLOOR), tuple(D), (0, 10), flat((46, 34, 32)), rim=False)
    for x, y in ((L + 50 + 4, GROUND - 20), (R + D[0] - 8, GROUND - 20), (L + 2, GROUND), (R - 8, GROUND)):
        c.face((x, FLOOR - 24), (8, 0), (0, y - FLOOR + 24), board(WOOD, -.05 if y == GROUND else -.25))
    # Side wall and gable wall
    c.face((R, EAVE - 2), tuple(D), (0, FLOOR - EAVE + 2), planks(RED, 9, -.2))
    c.face((L, APEX[1]), (R - L, 0), (0, FLOOR - APEX[1]), planks(RED, 9, .02), inside=lambda u, v: v * (FLOOR - APEX[1]) > np.abs(u - .5) * 2 * (EAVE - APEX[1]))
    # Cream corner boards and sill
    for x, h in ((L, EAVE), (R - 7, EAVE)):
        c.face((x, h - 2), (7, 0), (0, FLOOR - h + 2), board(CREAM))
    c.face((R + D[0] - 5, EAVE - 2 + D[1] + 2), (5, -2), (0, FLOOR - EAVE + 2), board(CREAM, -.25))
    c.face((L - 2, FLOOR - 5), (R - L + 4, 0), (0, 7), board(WOOD))
    c.face((R + 2, FLOOR - 5), tuple(D), (0, 7), board(WOOD, -.2))
    # Window in the side wall, with a nest box below it
    ux = D / np.linalg.norm(D)
    o = np.array((R, EAVE)) + D * .3
    c.face(o + (0, 6), tuple(D * .42), (0, 14), board(CREAM, -.15))
    c.face(o + ux * 2.5 + (0, 8.5), tuple(D * .42 - ux * 5), (0, 9), flat((34, 26, 36)), rim=False)
    c.line([o + D * .21 + (0, 8), o + D * .21 + (0, 18)], CREAM[1])
    n, out = np.array((R, FLOOR - 24)) + D * .16, np.array((14, 4))
    c.face(n + out, tuple(D * .66), (0, 18), planks(WOOD, 8, -.12))
    c.face(n, tuple(out), (0, 18), planks(WOOD, 7, .06))
    c.face(n + (-1, -6), tuple(D * .68), tuple(out + (3, 7)), planks(SLATE, 7, .15))
    # Door with a cream frame and straw inside
    DL, DR, DT = 64, 96, 112
    arch = lambda u, v: (v > .28) | (((u - .5) / .5) ** 2 + ((v - .28) / .28) ** 2 < 1)
    c.face((DL - 5, DT - 5), (DR - DL + 10, 0), (0, FLOOR - DT + 5), board(CREAM, .1), inside=arch)
    c.face((DL, DT), (DR - DL, 0), (0, FLOOR - DT), lambda s, t: np.where((t > 41 + 2 * np.sin(s * .9))[..., None], tones(STRAW + STRAW[-1:], (np.sin(s * 2.1 + t) * .5 + .5) * .99), np.where((t > 30)[..., None], (40, 26, 30), (24, 16, 24))), inside=arch)
    # A heart above the door
    for dy, row in enumerate(('.##.##.', '#######', '#######', '.#####.', '..###..', '...#...')):
        for dx, ch in enumerate(row):
            if ch == '#':
                c.a[84 + dy, 77 + dx, :3] = (36, 24, 30)
    # Roof: right slope and the cream barge boards in front, overhanging on all sides
    over, slope = np.array((-4., 1.6)), np.array((R + 12 - APEX[0], (EAVE - APEX[1]) * (R + 12 - APEX[0]) / (R - APEX[0])))
    top = np.array(APEX, float) + (0, -5) + over
    c.face(top, tuple(D + (12, -5)), tuple(slope), shingles())
    c.face(top + slope, tuple(D + (12, -5)), (0, 4), board(WOOD, -.1))
    c.face(top, tuple(slope), (0, 8), board(CREAM, .12))
    left = np.array((-slope[0], slope[1]))
    c.face(top, tuple(left), (0, 8), board(CREAM, .2))
    c.face(top + (-3, -3), tuple(D + (14, -5)), (5, 5), planks(WOOD, 12, .1))
    # Weathercock
    px, py = top + (D + (12, -5)) * .5
    c.line([(px, py - 2), (px, py - 18)], (70, 62, 70))
    for dy, row in enumerate(('.........##..', '##......####.', '###....######', '####...####..', '############.', '.##########..', '..########...', '....####.....', '.....#.......')):
        for dx, ch in enumerate(row):
            if ch == '#':
                c.a[int(py) - 25 + dy, int(px) - 5 + dx] = (62, 54, 64, 255)
    # Ramp with slats
    rl, rr, length = 67, 93, 34
    c.face((rl, FLOOR + 1), (rr - rl, 0), (-7, length), lambda s, t: planks(WOOD, 13, .08)(s, t) * np.where((t % 8 > 6)[..., None], .55, np.where((t % 8 < 1.4)[..., None], 1.18, 1)))
    c.face((rl - 7, FLOOR + 1 + length), (rr - rl, 0), (0, 3), board(WOOD, -.2))
    # A few wisps of straw below
    for x, y in ((56, 190), (52, 188), (92, 193), (97, 191), (46, 185)):
        c.line([(x, y), (x + 5, y - 1)], STRAW[int(rng.integers(0, 3))])
    c.outline()
    return c


def mesh(c, x0, x1, y0, y1):
    """Hexagonal chicken wire, thin enough to see the hens through it."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            i, j = (x - x0) % 8, (y - y0) % 10
            shift = 4 if j >= 5 else 0
            k = (i + shift) % 8
            jj = j % 5
            wire = (jj < 3 and k == 0) or (jj == 3 and k in (1, 7)) or (jj == 4 and k in (2, 6, 3, 5))
            if wire and not c.a[y, x, 3]:
                c.a[y, x] = (196, 200, 196, 205) if (x + y) % 3 else (150, 156, 154, 190)


def fence():
    c = Canvas(80, 60)
    for x in (6, 70):
        c.face((x, 8), (6, 0), (0, 46), board(WOOD))
    c.face((6, 11), (70, 0), (0, 5), board(WOOD, .1))
    c.face((6, 46), (70, 0), (0, 6), board(WOOD, -.05))
    for x in (6, 70):
        c.face((x, 6), (6, 0), (0, 48), board(WOOD, .05))
    mesh(c, 12, 70, 16, 46)
    return c


def side():
    """The fence seen along its length: only the rail and the posts' heads show."""
    c = Canvas(20, 250)
    c.face((6, 8), (4, 0), (0, 230), board(WOOD, -.1))
    for y in range(6, 200, 48):
        c.face((5, y), (6, 0), (0, 9), board(WOOD, .15))
    c.face((5, 192), (6, 0), (0, 48), board(WOOD))
    return c


def build():
    for name, canvas in (('chicken-coop', house()), ('chicken-wire', fence()), ('chicken-wire-side', side())):
        print(name, canvas.save(name))


if __name__ == '__main__':
    build()
