"""Botanical pixel-art generator for three South Tyrolean river-edge (Auwald / Waal)
tree species: European Ash (ash-tree), Silver Poplar (silver-poplar), and Bird Cherry (bird-cherry).

Builds gnarled branching skeletons and populates every twig tip with true multi-leaf pixel
sprays/fronds (no round puffball blobs!), with upper-left directional lighting, fine fluted bark
grain, crisp dark leaf outlines, binary alpha, and 1px transparent padding matching willow-tree.png
and alder-tree.png.

Run: uv run --with pillow --with numpy python tools/art/make_riparian_trees.py
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image

OUT_DIR = Path(__file__).resolve().parents[2] / 'assets/art/props/scenery-v9'


def hex_rgb(h: str) -> np.ndarray:
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.uint8)


class BotanicalPixelCanvas:
    def __init__(self, w: int, h: int, seed: int) -> None:
        self.w = w
        self.h = h
        self.rng = random.Random(seed)
        self.rgb = np.zeros((h, w, 3), dtype=np.uint8)
        self.alpha = np.zeros((h, w), dtype=bool)
        self.kind = np.zeros((h, w), dtype=np.uint8)  # 0=empty, 1=bark, 2=leaf, 3=berry

    def _put(self, x: int, y: int, col: np.ndarray, kind: int) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rgb[y, x] = col
            self.alpha[y, x] = True
            self.kind[y, x] = kind

    def draw_branch(
        self,
        pts: list[tuple[float, float, float]],
        bark_ramp: list[np.ndarray],
        outline: np.ndarray,
        moss: np.ndarray | None = None,
        lenticel: np.ndarray | None = None,
        furrow_amp: float = 0.65,
    ) -> None:
        """Organic gnarled curved branch with cylindrical light, fluted fissures, and dark rim."""
        # Catmull-Rom-ish dense sampling with slight natural crook
        samples: list[tuple[float, float, float, float, float]] = []
        for i in range(len(pts) - 1):
            x0, y0, r0 = pts[i]
            x1, y1, r1 = pts[i + 1]
            dist = max(1.0, math.hypot(x1 - x0, y1 - y0))
            steps = int(dist * 2.5) + 2
            dx, dy = (x1 - x0) / dist, (y1 - y0) / dist
            nx, ny = -dy, dx
            bend = self.rng.uniform(-1.1, 1.1) if dist > 14 else 0.0
            for s in range(steps + 1):
                t = s / steps
                wob = math.sin(t * math.pi) * bend
                cx = x0 + (x1 - x0) * t + nx * wob
                cy = y0 + (y1 - y0) * t + ny * wob
                cr = r0 + (r1 - r0) * t
                samples.append((cx, cy, cr, nx, ny))

        mask = np.zeros((self.h, self.w), dtype=bool)
        tone = np.full((self.h, self.w), -1.0, dtype=np.float32)
        across = np.zeros((self.h, self.w), dtype=np.float32)
        along = np.zeros((self.h, self.w), dtype=np.float32)

        for idx, (cx, cy, cr, nx, ny) in enumerate(samples):
            rad = max(0.7, cr)
            ir = int(math.ceil(rad + 1))
            for py in range(max(1, int(cy) - ir), min(self.h - 1, int(cy) + ir + 1)):
                for px in range(max(1, int(cx) - ir), min(self.w - 1, int(cx) + ir + 1)):
                    vx, vy = px - cx, py - cy
                    if vx * vx + vy * vy <= rad * rad:
                        mask[py, px] = True
                        u = (vx * (-0.75) + vy * (-0.65)) / max(0.8, rad)
                        lt = 0.50 + 0.46 * u
                        if lt > tone[py, px]:
                            tone[py, px] = lt
                            across[py, px] = (vx * nx + vy * ny) / max(0.8, rad)
                            along[py, px] = idx

        # Crisp dark 1px outline around branch
        dil = (
            np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
        )
        rim = dil & (~mask)
        ys, xs = np.nonzero(rim)
        for py, px in zip(ys, xs):
            if self.kind[py, px] != 1:
                self._put(px, py, outline, 1)

        ys, xs = np.nonzero(mask)
        nr = len(bark_ramp)
        for py, px in zip(ys, xs):
            t = float(tone[py, px])
            # Longitudinal twisted bark ridges (gives organic hand-drawn grain!)
            a_val = float(across[py, px])
            l_val = float(along[py, px])
            ridge = math.sin(a_val * 9.5 + math.sin(l_val * 0.11) * 1.8)
            cracks = -0.22 if (ridge < -0.68 and furrow_amp > 0.3) else ridge * 0.16 * furrow_amp
            val = max(0.0, min(0.999, t + cracks))
            col = bark_ramp[int(val * nr)]
            if moss is not None and py > self.h * 0.68 and 0.18 < t < 0.58:
                if (((px * 53 + py * 29) ^ (px * 11)) & 31) < 4:
                    col = moss
            if lenticel is not None and (py % 4 == 0) and abs(a_val) < 0.6:
                if ((px * 23 + py * 37) & 15) < 3:
                    col = lenticel
            self._put(px, py, col, 1)

    def draw_leaf_spray(
        self,
        cx: float,
        cy: float,
        dir_ang: float,
        ramp: list[np.ndarray],
        outline: np.ndarray,
        style: str = 'pinnate',
        light_bias: float = 0.5,
        scale: float = 1.0,
        accent: np.ndarray | None = None,
        accent_prob: float = 0.0,
    ) -> None:
        """Draw an authentic botanical pixel-art leaf sprig/spray (5-9 crisp pointed leaves, NO ball core!)."""
        mask = np.zeros((self.h, self.w), dtype=bool)
        shade = np.full((self.h, self.w), -1.0, dtype=np.float32)
        acc_m = np.zeros((self.h, self.w), dtype=bool)

        leaves: list[tuple[float, float, float, float, float, float]] = []
        if style == 'pinnate':
            # Ash compound leaf: 3-4 paired slender leaflets + terminal leaflet along a central rachis!
            pairs = 4
            step = 3.8 * scale
            for i in range(pairs):
                t = (i - 1.2) * step
                bx = cx + math.cos(dir_ang) * t
                by = cy + math.sin(dir_ang) * t
                for side in (-1, 1):
                    la = dir_ang + side * (0.78 + self.rng.uniform(-0.14, 0.14))
                    ll = (5.4 - i * 0.35 + self.rng.uniform(-0.5, 0.7)) * scale
                    lw = (2.0 + self.rng.uniform(-0.2, 0.3)) * scale
                    lx = bx + math.cos(la) * ll * 0.55
                    ly = by + math.sin(la) * ll * 0.55
                    leaves.append((lx, ly, la, ll, lw, light_bias + (0.14 if side * math.sin(dir_ang) < 0 else -0.05)))
            # Terminal leaflet
            tx = cx + math.cos(dir_ang) * (pairs - 0.8) * step
            ty = cy + math.sin(dir_ang) * (pairs - 0.8) * step
            leaves.append((tx, ty, dir_ang, 5.6 * scale, 2.2 * scale, light_bias + 0.16))
        elif style == 'poplar':
            # Billowing irregular fan of 7 fluttering diamond-lobed silver-poplar leaves
            n = 7
            for i in range(n):
                ang = dir_ang + (i - (n - 1) / 2) * 0.52 + self.rng.uniform(-0.22, 0.22)
                dist = self.rng.uniform(2.0, 7.8) * scale
                lx = cx + math.cos(ang) * dist
                ly = cy + math.sin(ang) * dist
                ll = self.rng.uniform(4.8, 7.2) * scale
                lw = self.rng.uniform(3.4, 5.2) * scale
                leaves.append((lx, ly, ang, ll, lw, light_bias + self.rng.uniform(-0.14, 0.18)))
        else:
            # Bird cherry: drooping spray of 7 pointed serrated oval leaves
            n = 7
            for i in range(n):
                ang = dir_ang + (i - (n - 1) / 2) * 0.48 + self.rng.uniform(-0.2, 0.2)
                dist = self.rng.uniform(1.8, 7.2) * scale
                lx = cx + math.cos(ang) * dist
                ly = cy + math.sin(ang) * dist + 0.8
                ll = self.rng.uniform(4.8, 6.8) * scale
                lw = self.rng.uniform(2.5, 3.6) * scale
                leaves.append((lx, ly, ang, ll, lw, light_bias + self.rng.uniform(-0.14, 0.16)))

        # Rasterize each crisp pointed leaf with directional shading from upper-left
        for lx, ly, ang, ll, lw, lb in leaves:
            ca, sa = math.cos(ang), math.sin(ang)
            ir = int(math.ceil(max(ll, lw) + 1))
            is_acc = accent is not None and self.rng.random() < accent_prob and lb > 0.45
            for py in range(max(1, int(ly) - ir), min(self.h - 1, int(ly) + ir + 1)):
                for px in range(max(1, int(lx) - ir), min(self.w - 1, int(lx) + ir + 1)):
                    vx, vy = px - lx, py - ly
                    u = (vx * ca + vy * sa) / (ll * 0.55)
                    v = (-vx * sa + vy * ca) / (lw * 0.55)
                    # Pointed almond leaf shape
                    if u * u + v * v * (1.0 + 0.65 * u * u) <= 1.0:
                        mask[py, px] = True
                        # Directional upper-left light + leaf midrib/tip highlight
                        lt = lb + 0.18 * u - 0.18 * (vy / max(1.0, lw)) - 0.12 * (vx / max(1.0, ll))
                        lt = max(0.0, min(0.999, lt))
                        if lt > shade[py, px]:
                            shade[py, px] = lt
                            acc_m[py, px] = is_acc and lt > 0.54

        # Soft shaded interior rim vs. crisp warm dark outer silhouette (matches alder-tree.png!)
        dil = (
            np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
        )
        rim = dil & (~mask)
        inner_rim = ramp[0]
        ys, xs = np.nonzero(rim)
        for py, px in zip(ys, xs):
            # Only use the darker silhouette outline against empty air; use soft leaf-shadow tone inside the crown!
            if not self.alpha[py, px]:
                self._put(px, py, outline, 2)
            elif self.kind[py, px] == 2:
                self._put(px, py, inner_rim, 2)

        ys, xs = np.nonzero(mask)
        nr = len(ramp)
        for py, px in zip(ys, xs):
            if acc_m[py, px] and accent is not None:
                self._put(px, py, accent, 2)
                continue
            val = float(shade[py, px])
            idx = max(0, min(nr - 1, int(val * nr)))
            self._put(px, py, ramp[idx], 2)

    def draw_berry_cluster(self, x: float, y: float) -> None:
        """Delicate hanging bird-cherry berry raceme."""
        stem = hex_rgb('#422922')
        dark = hex_rgb('#1a1222')
        mid = hex_rgb('#4d2c62')
        hi = hex_rgb('#a787cc')
        ix, iy = int(round(x)), int(round(y))
        for dy in range(0, 7):
            self._put(ix + (dy // 4), iy + dy, stem, 3)
        for ox, oy in [(-2, 3), (1, 4), (-1, 6), (2, 6), (0, 8), (-2, 8), (1, 10)]:
            bx, by = ix + ox, iy + oy
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if abs(dx) + abs(dy) <= 1:
                        self._put(bx + dx, by + dy, dark, 3)
            self._put(bx, by, mid, 3)
            self._put(bx, by - 1, hi, 3)

    def save(self, stem: str) -> None:
        ys, xs = np.nonzero(self.alpha)
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        out = np.zeros((y1 - y0 + 2, x1 - x0 + 2, 4), dtype=np.uint8)
        sub_a = self.alpha[y0:y1, x0:x1]
        out[1:-1, 1:-1, :3][sub_a] = self.rgb[y0:y1, x0:x1][sub_a]
        out[1:-1, 1:-1, 3][sub_a] = 255
        dest = OUT_DIR / f'{stem}.png'
        Image.fromarray(out, 'RGBA').save(dest, optimize=True)
        print(f'{stem}.png: {out.shape[1]}x{out.shape[0]}, opaque={int(np.sum(sub_a))}')


def populate_canopy_sprays(
    c: BotanicalPixelCanvas,
    nodes: list[tuple[float, float, float, float]],  # (cx, cy, spread, base_light)
    dark_ramp: list[np.ndarray],
    lit_ramp: list[np.ndarray],
    outline: np.ndarray,
    style: str,
    sprays_per_node: int,
    accent: np.ndarray | None = None,
    accent_prob: float = 0.0,
    pass_mode: str = 'both',
) -> None:
    """Layer shadowed back sprays and sunlit front sprays around branch tips (airy botanical texture!)."""
    if pass_mode in ('back', 'both'):
        for cx, cy, sp, lb in nodes:
            for _ in range(max(3, sprays_per_node // 2)):
                ang = c.rng.uniform(0, math.tau)
                r = c.rng.uniform(0.15, 0.95) * sp
                sx = cx + math.cos(ang) * r * 1.1
                sy = cy + math.sin(ang) * r * 0.78 + 3
                c.draw_leaf_spray(sx, sy, ang, dark_ramp, outline, style=style, light_bias=lb * 0.65, scale=c.rng.uniform(0.88, 1.12))

    if pass_mode in ('front', 'both'):
        # Draw lower-right to upper-left so upper sunlit leaf fans overlap lower shaded ones naturally!
        for cx, cy, sp, lb in sorted(nodes, key=lambda n: (-n[1], -n[0])):
            for _ in range(sprays_per_node):
                ang = c.rng.uniform(0, math.tau)
                r = (c.rng.random() ** 0.65) * sp
                sx = cx + math.cos(ang) * r * 1.12
                sy = cy + math.sin(ang) * r * 0.8
                # Upper-left sprays get warmer sunlight
                sun = lb + (-0.25 * math.cos(ang) - 0.25 * math.sin(ang)) * 0.55
                ramp = lit_ramp if sun > 0.42 else dark_ramp
                c.draw_leaf_spray(
                    sx, sy, ang + c.rng.uniform(-0.3, 0.3), ramp, outline, style=style,
                    light_bias=max(0.18, min(0.86, sun)),
                    scale=c.rng.uniform(0.84, 1.14),
                    accent=accent, accent_prob=accent_prob,
                )


def make_ash_tree() -> None:
    """European Ash (Gemeine Esche): tall ash-grey branching tree with airy feathery pinnate sprays."""
    c = BotanicalPixelCanvas(168, 198, seed=411)
    bark = [hex_rgb(x) for x in ('#3a332d', '#544b42', '#736a5d', '#928878', '#b0a795')]
    outline = hex_rgb('#2b2f1d')
    bark_outline = hex_rgb('#2d251e')
    moss = hex_rgb('#5f7337')
    leaf_dark = [hex_rgb(x) for x in ('#2a3c1f', '#3d5628', '#597631', '#7c993d', '#a5bb4e')]
    leaf_lit = [hex_rgb(x) for x in ('#395026', '#567430', '#81a03e', '#b2c552', '#d7d86e', '#eee798')]

    nodes = [
        (32, 96, 16, 0.50), (56, 86, 17, 0.56), (114, 88, 17, 0.44), (138, 96, 15, 0.36),
        (40, 68, 17, 0.64), (72, 70, 17, 0.58), (102, 68, 17, 0.48), (130, 68, 16, 0.40),
        (54, 46, 17, 0.70), (86, 50, 18, 0.64), (116, 46, 16, 0.50),
        (72, 28, 16, 0.74), (98, 30, 16, 0.62), (84, 18, 13, 0.76),
    ]

    populate_canopy_sprays(c, nodes, leaf_dark, leaf_lit, outline, 'pinnate', 7, pass_mode='back')

    for pts in [
        [(83, 174, 5.8), (69, 185, 3.2), (56, 190, 1.3)],
        [(85, 176, 4.8), (76, 189, 2.2), (70, 193, 1.1)],
        [(87, 174, 5.6), (101, 185, 3.1), (114, 190, 1.3)],
        [(86, 176, 4.6), (94, 189, 2.1), (100, 193, 1.1)],
    ]:
        c.draw_branch(pts, bark, bark_outline, moss=moss)

    c.draw_branch([(85, 184, 9.0), (84, 152, 7.2), (86, 120, 6.0), (84, 94, 4.6)], bark, bark_outline, moss=moss)

    branches = [
        [(85, 114, 4.6), (62, 100, 3.2), (38, 94, 1.8)],
        [(86, 110, 4.4), (108, 98, 3.1), (134, 94, 1.7)],
        [(84, 98, 4.2), (66, 76, 2.7), (44, 62, 1.6)],
        [(85, 96, 4.1), (104, 74, 2.7), (126, 62, 1.5)],
        [(84, 92, 3.6), (76, 62, 2.3), (62, 42, 1.3)],
        [(85, 90, 3.5), (96, 60, 2.2), (108, 40, 1.3)],
        [(78, 66, 2.1), (74, 34, 1.2)],
        [(94, 64, 2.0), (96, 34, 1.2)],
    ]
    for pts in branches:
        c.draw_branch(pts, bark, bark_outline, moss=moss, furrow_amp=0.5)

    populate_canopy_sprays(c, nodes, leaf_dark, leaf_lit, outline, 'pinnate', 8, pass_mode='front')
    c.save('ash-tree')


def make_silver_poplar() -> None:
    """White / Silver Poplar (Silberpappel): pale silvery-grey trunk + billowing sage-olive & silver-tipped leaves."""
    c = BotanicalPixelCanvas(184, 188, seed=522)
    dark_base = [hex_rgb(x) for x in ('#342e28', '#4f473e', '#6d6459', '#8d8476')]
    mid_bark = [hex_rgb(x) for x in ('#46423c', '#69645b', '#8d887d', '#b0aba0')]
    pale_bark = [hex_rgb(x) for x in ('#4e4b45', '#76736a', '#a19d92', '#c5c1b5', '#dcd8cc')]
    outline = hex_rgb('#283324')
    bark_outline = hex_rgb('#2f2a24')
    moss = hex_rgb('#5c723e')
    lent = hex_rgb('#46423b')

    # Lush warm olive-sage foliage with subtle silvery undersides (natural, never snowy!)
    leaf_dark = [hex_rgb(x) for x in ('#283a27', '#3f5739', '#5d784f', '#809b6f', '#a7bc96')]
    leaf_lit = [hex_rgb(x) for x in ('#3a5235', '#58754b', '#7f9c6d', '#a9be95', '#cad6ba', '#dfe6d3')]
    silver_glint = hex_rgb('#d8e2cf')

    nodes = [
        (30, 102, 17, 0.54), (58, 92, 18, 0.58), (126, 94, 18, 0.44), (154, 102, 16, 0.36),
        (42, 70, 19, 0.66), (78, 72, 19, 0.60), (112, 72, 18, 0.50), (144, 72, 17, 0.42),
        (60, 46, 19, 0.72), (94, 48, 20, 0.66), (126, 48, 18, 0.52),
        (78, 26, 17, 0.76), (108, 28, 16, 0.64),
    ]

    populate_canopy_sprays(c, nodes, leaf_dark, leaf_lit, outline, 'poplar', 6, pass_mode='back')

    for pts in [
        [(88, 164, 6.2), (72, 175, 3.5), (56, 181, 1.4)],
        [(90, 166, 5.0), (79, 179, 2.5), (72, 184, 1.2)],
        [(94, 164, 6.0), (110, 175, 3.4), (126, 181, 1.4)],
        [(93, 167, 4.6), (102, 180, 2.2), (109, 184, 1.1)],
    ]:
        c.draw_branch(pts, dark_base, bark_outline, moss=moss, furrow_amp=0.8)

    # Gradual natural bark transition: fissured dark base -> mid ash -> smooth silvery-grey limbs
    c.draw_branch([(91, 174, 10.2), (89, 150, 8.6)], dark_base, bark_outline, moss=moss, furrow_amp=0.8)
    c.draw_branch([(89, 152, 8.6), (92, 128, 7.6)], mid_bark, bark_outline, moss=moss, furrow_amp=0.55)
    c.draw_branch([(92, 130, 7.6), (93, 110, 6.6), (90, 88, 5.2)], pale_bark, bark_outline, lenticel=lent, furrow_amp=0.32)

    for pts in [
        [(92, 112, 5.0), (64, 100, 3.4), (34, 96, 1.8)],
        [(93, 108, 4.8), (122, 98, 3.3), (150, 96, 1.7)],
        [(91, 94, 4.4), (66, 72, 2.8), (44, 58, 1.5)],
        [(92, 92, 4.3), (118, 72, 2.7), (142, 58, 1.5)],
        [(90, 86, 3.8), (82, 56, 2.2), (72, 36, 1.2)],
        [(91, 84, 3.6), (104, 56, 2.1), (114, 38, 1.2)],
    ]:
        c.draw_branch(pts, pale_bark, bark_outline, lenticel=lent, furrow_amp=0.3)

    populate_canopy_sprays(
        c, nodes, leaf_dark, leaf_lit, outline, 'poplar', 8,
        accent=silver_glint, accent_prob=0.14, pass_mode='front',
    )
    c.save('silver-poplar')


def make_bird_cherry() -> None:
    """Bird Cherry (Traubenkirsche): picturesque warm coral-apricot riverbank tree with dark berry clusters."""
    c = BotanicalPixelCanvas(156, 152, seed=633)
    bark = [hex_rgb(x) for x in ('#34221d', '#50342b', '#714a3c', '#936451', '#b4836b')]
    outline = hex_rgb('#321d1a')
    bark_outline = hex_rgb('#2a1b17')
    moss = hex_rgb('#566d34')
    lent = hex_rgb('#c8a78f')

    leaf_dark = [hex_rgb(x) for x in ('#3c2b1e', '#623a29', '#8f4b30', '#b86238', '#d68245')]
    leaf_lit = [hex_rgb(x) for x in ('#5c2c25', '#953e31', '#c7563c', '#e47d4e', '#f2a766', '#f9d092')]

    nodes = [
        (26, 90, 15, 0.54), (52, 84, 16, 0.58), (76, 80, 16, 0.54), (102, 84, 16, 0.46), (128, 88, 15, 0.38),
        (36, 62, 16, 0.66), (64, 62, 17, 0.62), (94, 62, 16, 0.52), (120, 62, 15, 0.44),
        (52, 40, 16, 0.72), (78, 40, 17, 0.68), (104, 42, 15, 0.52),
        (74, 24, 15, 0.76),
    ]

    populate_canopy_sprays(c, nodes, leaf_dark, leaf_lit, outline, 'cherry', 7, pass_mode='back')

    for pts in [
        [(74, 132, 5.2), (60, 141, 2.8), (49, 146, 1.2)],
        [(78, 133, 5.0), (91, 142, 2.7), (103, 146, 1.2)],
        [(76, 135, 3.8), (71, 145, 1.8), (67, 148, 1.0)],
        [(77, 135, 3.8), (83, 145, 1.8), (88, 148, 1.0)],
    ]:
        c.draw_branch(pts, bark, bark_outline, moss=moss)

    c.draw_branch([(76, 140, 7.6), (74, 118, 6.2), (77, 100, 5.0)], bark, bark_outline, moss=moss, lenticel=lent)

    for pts in [
        [(75, 104, 4.4), (52, 92, 3.0), (26, 86, 1.5)],
        [(77, 100, 4.2), (100, 90, 2.9), (124, 86, 1.5)],
        [(76, 96, 3.8), (56, 74, 2.4), (38, 58, 1.3)],
        [(77, 94, 3.7), (98, 72, 2.4), (116, 58, 1.3)],
        [(76, 90, 3.2), (72, 60, 1.9), (66, 38, 1.1)],
        [(77, 88, 3.0), (88, 58, 1.8), (94, 40, 1.1)],
    ]:
        c.draw_branch(pts, bark, bark_outline, lenticel=lent, furrow_amp=0.45)

    populate_canopy_sprays(c, nodes, leaf_dark, leaf_lit, outline, 'cherry', 8, pass_mode='front')

    for bx, by in [
        (26, 94), (48, 88), (64, 78), (92, 82), (108, 90), (126, 92),
        (38, 68), (118, 68), (58, 52), (96, 52), (74, 34),
    ]:
        c.draw_berry_cluster(bx, by)

    c.save('bird-cherry')


if __name__ == '__main__':
    make_ash_tree()
    make_silver_poplar()
    make_bird_cherry()
