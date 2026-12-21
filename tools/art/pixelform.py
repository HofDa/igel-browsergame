"""Form-shaded pixel art for the larger journey sprites (cows, ant hill, root plate).

Parts are drawn as crisp masks; each part is lit as a soft volume from the upper left and
quantised into a few flat tones (cel shading, like the animal sprites). Where a part lies over
another one it gets a dark inner edge, and the whole sprite gets a solid outline.
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

K = 8
INK = np.array([30, 17, 11], dtype=float)
LIGHT = np.array([-.52, -.72, .46])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)


class Mask:
    """A part's silhouette, drawn supersampled and reduced to crisp pixels."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.img = Image.new('L', (w * K, h * K), 0)
        self.d = ImageDraw.Draw(self.img)

    def poly(self, pts, on=True):
        self.d.polygon([(x * K, y * K) for x, y in pts], fill=255 if on else 0)
        return self

    def ellipse(self, cx, cy, rx, ry, on=True):
        self.d.ellipse([(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K], fill=255 if on else 0)
        return self

    def line(self, pts, width, on=True):
        self.d.line([(x * K, y * K) for x, y in pts], fill=255 if on else 0, width=max(1, int(width * K)), joint='curve')
        for x, y in (pts[0], pts[-1]):
            r = width / 2
            self.d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=255 if on else 0)
        return self

    def taper(self, pts, w0, w1, on=True):
        """A root, tail or twig: a polyline narrowing from w0 to w1."""
        n = len(pts) - 1
        for i in range(n):
            w = w0 + (w1 - w0) * (i + .5) / n
            self.line([pts[i], pts[i + 1]], w, on)
        return self

    def get(self):
        small = self.img.resize((self.w, self.h), Image.Resampling.BOX)
        return np.array(small) >= 128


def curve(p0, p1, p2, n=10):
    """Quadratic Bezier through a control point, for tails, horns and roots."""
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in (i / n for i in range(n + 1))]


def dome(x, y, w, h):
    """Outline of a cap: a flat underside at y from x - w to x + w, rounded up to y - h."""
    return curve((x - w, y), (x - w * .95, y - h), (x, y - h)) + curve((x, y - h), (x + w * .95, y - h), (x + w, y))


def wobble(cx, cy, rx, ry, amp, seed, n=48, top_only=False):
    """An irregular closed outline around an ellipse."""
    r = random.Random(seed)
    phase = [r.random() * math.tau for _ in range(3)]
    pts = []
    for i in range(n):
        t = i / n * math.tau
        k = 1 + amp * (math.sin(3 * t + phase[0]) * .5 + math.sin(7 * t + phase[1]) * .3 + math.sin(13 * t + phase[2]) * .2)
        if top_only and math.sin(t) > 0:
            k = 1
        pts.append((cx + math.cos(t) * rx * k, cy + math.sin(t) * ry * k))
    return pts


class Sprite:
    def __init__(self, w, h, seed=1):
        self.w, self.h = w, h
        self.rgb = np.zeros((h, w, 3))
        self.alpha = np.zeros((h, w), dtype=bool)
        self.part = np.full((h, w), -1)
        self.n = 0
        self.r = random.Random(seed)
        self.np = np.random.default_rng(seed)

    def mask(self):
        return Mask(self.w, self.h)

    def shade(self, m, tones, radius=5., flat=0., bias=0., ink=True, light=None, texture=0., dither=0.):
        """Light the part as a soft volume and lay it down in flat tones.
        radius: how round the form reads; flat: pull toward a single tone; bias: brighten or darken.
        texture: per-pixel jitter before quantising (painted grain); dither: ordered dither on tone edges."""
        mask = m.get() if isinstance(m, Mask) else m
        if not mask.any():
            return mask
        cols = [hexc(t) for t in tones]
        img = Image.fromarray((mask * 255).astype(np.uint8))
        blur = np.array(img.filter(ImageFilter.GaussianBlur(radius))).astype(float) / 255
        gy, gx = np.gradient(blur)
        scale = radius * 2.2
        nx, ny = -gx * scale, -gy * scale
        nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0.05, 1))
        norm = np.sqrt(nx * nx + ny * ny + nz * nz)
        L = LIGHT if light is None else np.array(light) / np.linalg.norm(light)
        b = (nx * L[0] + ny * L[1] + nz * L[2]) / norm
        b = b * (1 - flat) + .55 * flat + bias
        if texture:
            b = b + self.np.uniform(-texture, texture, b.shape)
        if dither:
            bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .5
            b = b + np.tile(bayer, (self.h // 4 + 1, self.w // 4 + 1))[:self.h, :self.w] * dither
        idx = np.clip(((b + .15) / 1.1 * len(cols)).astype(int), 0, len(cols) - 1)
        out = np.array(cols)[idx]
        if ink:
            # Dark edge where this part lies over something already drawn.
            pad = np.pad(mask, 1)
            interior = pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
            edge = mask & ~interior
            below = np.zeros_like(mask)
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                below |= np.roll(np.roll(self.alpha & ~mask, dy, 0), dx, 1)
            sep = edge & below
            out[sep] = cols[0] * .55 + INK * .45
        self.rgb[mask] = out[mask]
        self.alpha |= mask
        self.part[mask] = self.n
        self.n += 1
        return mask

    def paint(self, m, color):
        """A flat detail (eye line, nostril, highlight) without shading or ink."""
        mask = m.get() if isinstance(m, Mask) else m
        self.rgb[mask] = hexc(color)
        self.alpha |= mask
        return mask

    def pixel(self, x, y, color):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rgb[y, x] = hexc(color)
            self.alpha[y, x] = True

    def tone_at(self, x, y):
        return self.rgb[int(y), int(x)].copy()

    def strokes(self, within, n, length, angle, jitter, dark=.75, light=1.22, seed_angle=None):
        """Texture strokes in the part's own colours: darker or lighter by a step, following the form."""
        ys, xs = np.nonzero(within)
        if not len(xs):
            return
        for _ in range(n):
            i = self.r.randrange(len(xs))
            x, y = xs[i], ys[i]
            base = self.rgb[y, x].copy()
            f = dark if self.r.random() < .5 else light
            col = np.clip(base * f, 0, 255)
            a = (self.r.random() * math.tau if angle is None else angle + self.r.uniform(-jitter, jitter))
            for k in range(length):
                px, py = int(round(x + math.cos(a) * k)), int(round(y + math.sin(a) * k))
                if 0 <= px < self.w and 0 <= py < self.h and within[py, px]:
                    self.rgb[py, px] = col

    def export(self, path, grain=0.):
        """Solid dark outline, one transparent pixel of padding, like every scenery sprite."""
        rgb = self.rgb.copy()
        if grain:
            g = self.np.uniform(-grain, grain, (self.h, self.w))
            rgb = np.clip(rgb * (1 + g[..., None]), 0, 255)
        out = np.zeros((self.h + 2, self.w + 2, 4), dtype=np.uint8)
        pad = np.pad(self.alpha, 1)
        prgb = np.pad(rgb, ((1, 1), (1, 1), (0, 0)))
        out[pad, :3] = prgb[pad].astype(np.uint8)
        out[pad, 3] = 255
        ring = np.zeros_like(pad)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ring |= np.roll(np.roll(pad, dy, 0), dx, 1)
        ring &= ~pad
        for y, x in zip(*np.nonzero(ring)):
            nb = [prgb[y + dy, x + dx] for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))
                  if 0 <= y + dy < pad.shape[0] and 0 <= x + dx < pad.shape[1] and pad[y + dy, x + dx]]
            out[y, x] = (*(np.mean(nb, axis=0) * .22 + INK * .78).astype(np.uint8), 255)
        Image.fromarray(out).save(path)
        print(path.name, out.shape[1], out.shape[0])
