"""Procedurally draws the flower-variation scenery sprites (supersampled, then reduced to pixel art).

Run: uv run --with pillow --with numpy python tools/art/make_flowers.py
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / 'assets/art/props/scenery-v9'
K = 8  # supersampling factor


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.img = Image.new('RGBA', (w * K, h * K), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    def poly(self, pts, col):
        self.d.polygon([(x * K, y * K) for x, y in pts], fill=col + (255,))

    def blob(self, cx, cy, rx, ry, ang, cols, shift=0.18):
        """Rotated ellipse with 3-step shading: dark rim, base, highlight toward the light (up-left)."""
        dark, base, light = (hexc(c) for c in cols)
        for scale, off, col in ((1.0, 0.0, dark), (0.84, shift, base), (0.52, shift * 2.1, light)):
            pts = []
            for i in range(28):
                t = i / 28 * math.tau
                x, y = math.cos(t) * rx * scale, math.sin(t) * ry * scale
                x, y = x - off * rx * 0.7, y - off * ry * 0.9
                pts.append((cx + x * math.cos(ang) - y * math.sin(ang), cy + x * math.sin(ang) + y * math.cos(ang)))
            self.poly(pts, col)

    def line(self, pts, width, col):
        self.d.line([(x * K, y * K) for x, y in pts], fill=hexc(col) + (255,), width=int(width * K), joint='curve')

    def disc(self, cx, cy, r, col):
        self.d.ellipse([(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K], fill=hexc(col) + (255,))


LEAF = ('#31501f', '#4f7a2e', '#7da44a')
STEM = '#41652a'


def leaf(c, x, y, length, width, ang, cols=LEAF):
    c.blob(x + math.cos(ang) * length / 2, y + math.sin(ang) * length / 2, length / 2, width / 2, ang, cols)


def petals(c, cx, cy, n, r_in, length, width, cols, rot=0.0, flat=1.0):
    for i in range(n):
        a = rot + i / n * math.tau
        px, py = cx + math.cos(a) * (r_in + length / 2), cy + math.sin(a) * (r_in + length / 2) * flat
        c.blob(px, py, length / 2, width / 2 * 1.0, a if flat == 1.0 else math.atan2(math.sin(a) * flat, math.cos(a)), cols)


def finish(c, name, border=True):
    """Downsample, harden alpha, add a warm dark outline, and pad by one transparent pixel."""
    small = c.img.resize((c.w, c.h), Image.Resampling.BOX)
    a = np.array(small).astype(float)
    alpha = a[..., 3] > 150
    rgb = a[..., :3] / np.maximum(a[..., 3:4], 1) * 255  # un-premultiply the box blend
    rgb = np.clip(rgb, 0, 255)
    out = np.zeros((c.h + 2, c.w + 2, 4), dtype=np.uint8)
    pad = np.pad(alpha, 1)
    ring = np.zeros_like(pad)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ring |= np.roll(np.roll(pad, dy, 0), dx, 1)
    ring &= ~pad
    prgb = np.pad(rgb, ((1, 1), (1, 1), (0, 0)))
    out[pad, :3] = prgb[pad].astype(np.uint8)
    out[pad, 3] = 255
    if border:
        # outline takes a darkened tone of the nearest interior pixel (soft, warm - like the animals)
        ys, xs = np.nonzero(ring)
        for y, x in zip(ys, xs):
            nb = [prgb[y + dy, x + dx] for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))
                  if 0 <= y + dy < pad.shape[0] and 0 <= x + dx < pad.shape[1] and pad[y + dy, x + dx]]
            col = np.mean(nb, axis=0) * 0.38 + np.array([22, 12, 6]) * 0.62
            out[y, x] = (*col.astype(np.uint8), 205)
    Image.fromarray(out).save(OUT / f'{name}.png')
    print(name, out.shape[1], out.shape[0])


def sunflower():
    c = Canvas(52, 92); r = random.Random(3)
    cx = 26
    c.line([(cx, 88), (cx - 1, 60), (cx, 34)], 2.6, STEM)
    c.line([(cx - 0.6, 86), (cx - 0.6, 40)], 0.8, '#6e9a40')
    leaf(c, cx, 76, 20, 9, math.radians(200), LEAF)
    leaf(c, cx, 68, 18, 8, math.radians(-20), LEAF)
    leaf(c, cx, 82, 16, 7, math.radians(-10), LEAF)
    fy = 22
    petals(c, cx, fy, 16, 8, 10, 5.2, ('#b9700c', '#e8a317', '#ffd33c'), rot=0.1)
    petals(c, cx, fy, 14, 6, 8.5, 4.8, ('#c47e10', '#f3b620', '#ffe36b'), rot=0.3)
    c.disc(cx, fy, 7.6, '#2c1a0b'); c.disc(cx - 0.4, fy - 0.4, 6.6, '#4b2c12'); c.disc(cx - 1, fy - 1, 4.2, '#6b421c')
    for _ in range(26):
        a, d = r.random() * math.tau, r.random() * 5.5
        c.disc(cx + math.cos(a) * d, fy + math.sin(a) * d, 0.5, '#8a5a2a')
    finish(c, 'sunflower')


def lavender():
    c = Canvas(54, 50); r = random.Random(5)
    n = 7
    for i in range(n):
        t = (i - (n - 1) / 2) / ((n - 1) / 2)
        bx = 27 + t * 20
        lean = t * 3
        top = 5 + abs(t) * 8 + r.uniform(0, 3)
        c.line([(bx - lean * 0.4, 49), (bx - lean * 0.2, 32), (bx + lean, top + 8)], 0.9, '#5e8a4f')
        for j in range(8):
            y = top + j * 2.6
            x = bx + lean * (1 - j / 8 * 0.3)
            w = 1.3 if j else 0.9
            sh = ('#4b2d83', '#7a56b8', '#b39bde') if j % 2 else ('#573394', '#8663c4', '#c3aeea')
            c.blob(x - 0.8, y, 1.25, 1.15 * w, 0.5, sh); c.blob(x + 0.8, y + 0.6, 1.25, 1.15 * w, -0.5, sh)
        c.blob(bx + lean, top - 1.2, 1.0, 1.7, 0, ('#573394', '#8663c4', '#c3aeea'))
    for i in range(11):
        leaf(c, 27 + (i - 5) * 2.4, 49, 15 + r.random() * 4, 2.2, math.radians(-90 + (i - 5) * 13), ('#4a6a48', '#70906a', '#9db592'))
    finish(c, 'lavender')


def geranium():
    c = Canvas(48, 44); r = random.Random(9)
    for x, y, s in ((10, 40, 15), (24, 38, 17), (38, 40, 15), (17, 31, 13), (31, 31, 13)):
        for k in range(5):  # scalloped round leaf
            a = k / 5 * math.tau + x
            c.blob(x + math.cos(a) * s * 0.28, y - s * 0.45 + math.sin(a) * s * 0.2, s * 0.26, s * 0.2, a, LEAF)
        c.blob(x, y - s * 0.45, s * 0.34, s * 0.25, 0, ('#3d5f26', '#5d8a35', '#8cb04e'))
        c.blob(x, y - s * 0.47, s * 0.16, s * 0.1, 0, ('#5a3a1c', '#6e5028', '#8a6a38'))  # zonal ring
    for hx, hy, rad in ((14, 18, 8.5), (28, 11, 9.5), (37, 22, 7.5), (22, 25, 7)):
        c.line([(hx, hy + 4), (hx + (24 - hx) * 0.2, 36)], 1.2, STEM)
        for k in range(9):
            a = k / 9 * math.tau + hx
            c.blob(hx + math.cos(a) * rad * 0.52, hy + math.sin(a) * rad * 0.5, rad * 0.36, rad * 0.32, a,
                   ('#8e1220', '#d1253a', '#f2596a'))
        c.blob(hx - 0.5, hy - 0.5, rad * 0.3, rad * 0.28, 0, ('#a51a2b', '#e03348', '#ff8190'))
    finish(c, 'geranium')


def cornflower():
    c = Canvas(44, 52); r = random.Random(11)
    heads = [(12, 12), (28, 8), (35, 22), (20, 22), (8, 30)]
    for hx, hy in heads:
        c.line([(hx, hy + 3), (hx * 0.5 + 11, 50)], 1.0, '#58824a')
    for i in range(6):
        leaf(c, 22 + r.uniform(-4, 4), 48, 12 + r.random() * 4, 1.8, math.radians(-90 + (i - 2.5) * 22), ('#4a6a48', '#6a8c62', '#93b08a'))
    for hx, hy in heads:
        c.blob(hx, hy + 3, 2.4, 2.8, 0, ('#3e5a2f', '#58824a', '#7ea06a'))
        for k in range(11):
            a = k / 11 * math.tau + hx
            c.blob(hx + math.cos(a) * 4.3, hy + math.sin(a) * 4.3, 3.3, 1.2, a, ('#1d3f9a', '#3b6fd8', '#7ea5f5'))
        c.disc(hx, hy, 2.0, '#2a2f86'); c.disc(hx - 0.4, hy - 0.4, 1.2, '#7a5fd0')
    finish(c, 'cornflower')


def daisy():
    c = Canvas(46, 46); r = random.Random(13)
    heads = [(12, 14), (27, 9), (36, 22), (20, 25), (9, 32)]
    for hx, hy in heads:
        c.line([(hx, hy + 3), (hx * 0.6 + 9, 44)], 1.1, '#4f7a3a')
    for i in range(7):
        leaf(c, 23 + r.uniform(-6, 6), 44, 13, 3.2, math.radians(-90 + (i - 3) * 20), LEAF)
    for hx, hy in heads:
        for k in range(14):
            a = k / 14 * math.tau + hx * 0.3
            c.blob(hx + math.cos(a) * 4.6, hy + math.sin(a) * 4.6, 3.6, 1.15, a, ('#a9a9a2', '#ededE6', '#ffffff'))
        c.disc(hx, hy, 2.4, '#b8780c'); c.disc(hx - 0.4, hy - 0.4, 1.7, '#f0b82a'); c.disc(hx - 0.8, hy - 0.8, 0.8, '#ffe37a')
    finish(c, 'daisy')


def poppy():
    c = Canvas(46, 56); r = random.Random(17)
    heads = [(14, 16, 1.0), (31, 11, 1.1), (36, 30, 0.8)]
    buds = [(24, 8), (8, 33)]
    for hx, hy, s in heads:
        c.line([(hx, hy + 4), (hx * 0.4 + 14, 36), (22, 54)], 1.1, '#5d8446')
    for bx, by in buds:
        c.line([(bx, by + 2), (bx * 0.5 + 11, 40), (22, 54)], 0.9, '#5d8446')
        c.blob(bx, by + 1, 2.2, 3.0, 0, ('#4a5a2c', '#71843c', '#a3b45a'))
    for i, a in enumerate((-160, -125, -55, -20, -95)):
        leaf(c, 22 + (i - 2) * 1.5, 54, 15 + (i % 2) * 3, 4.2, math.radians(a), ('#46623a', '#6a8c56', '#98b886'))
    for hx, hy, s in heads:
        for k in range(4):
            a = k / 4 * math.tau + 0.7 + hx
            c.blob(hx + math.cos(a) * 3.2 * s, hy + math.sin(a) * 3.0 * s, 5.0 * s, 4.6 * s, a, ('#8f0f14', '#d92a22', '#ff6a50'))
        c.disc(hx, hy, 2.4 * s, '#2a1608'); c.disc(hx, hy, 1.5 * s, '#4c2a10')
        for k in range(8):
            a = k / 8 * math.tau
            c.disc(hx + math.cos(a) * 3.0 * s, hy + math.sin(a) * 3.0 * s, 0.5, '#1a1008')
    finish(c, 'poppy')


if __name__ == '__main__':
    for f in (sunflower, lavender, geranium, cornflower, daisy, poppy):
        f()
