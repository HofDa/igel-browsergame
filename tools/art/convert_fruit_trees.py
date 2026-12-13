"""Convert chroma-keyed fruit tree illustrations into crisp pixel-art RGBA sprites
matching assets/art/props/scenery-v9/apple-tree.png (binary alpha, 1px transparent padding,
zero cyan fringe).

Run: uv run --with pillow --with numpy python tools/art/convert_fruit_trees.py <input_dir>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT_DIR = Path(__file__).resolve().parents[2] / 'assets/art/props/scenery-v9'

# (glob_pattern, output_stem, target_height_px)
SPECS = [
    ('raw_apple_tree_grand_*.jpg', 'apple-tree-grand', 162),
    ('raw_pear_tree_*.jpg', 'pear-tree', 178),
    ('raw_plum_tree_*.jpg', 'plum-tree', 150),
    ('raw_quince_tree_final_*.jpg', 'quince-tree', 138),
    ('raw_cherry_tree_old_v2_*.jpg', 'cherry-tree-old', 184),
]


def dilate_mask(mask: np.ndarray, radius: int = 1) -> np.ndarray:
    out = mask.copy()
    for _ in range(radius):
        m = out
        out = (
            m
            | np.roll(m, 1, 0)
            | np.roll(m, -1, 0)
            | np.roll(m, 1, 1)
            | np.roll(m, -1, 1)
        )
    return out


def inpaint_edges(rgb: np.ndarray, fg: np.ndarray, iters: int = 6) -> np.ndarray:
    """Spread nearest foreground RGB colors into background pixels so resampling never bleeds cyan/black."""
    filled = rgb.copy()
    valid = fg.copy()
    for _ in range(iters):
        acc = np.zeros_like(filled, dtype=np.float32)
        cnt = np.zeros(valid.shape, dtype=np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            sv = np.roll(np.roll(valid, dy, 0), dx, 1)
            sr = np.roll(np.roll(filled, dy, 0), dx, 1)
            acc += sr * sv[..., None]
            cnt += sv
        fill_now = (~valid) & (cnt > 0)
        if not np.any(fill_now):
            break
        filled[fill_now] = acc[fill_now] / cnt[fill_now, None]
        valid |= fill_now
    return filled


def convert_one(src: Path, stem: str, target_h: int) -> None:
    im = Image.open(src).convert('RGB')
    rgb = np.array(im, dtype=np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]

    # 1. Detect cyan chroma-key background (including sky-holes inside the canopy)
    cyan_score = np.minimum(g, b) - r
    bg = (b > 110) & (g > 110) & (cyan_score > 28)

    # 2. Peel JPEG cyan anti-aliasing halo around background boundary
    for _ in range(3):
        near_bg = dilate_mask(bg, 1) & (~bg)
        bg |= near_bg & (cyan_score > 8) & (b > r + 10)

    fg = ~bg

    # 3. De-spill any remaining cyan tint on dark edge pixels touching background
    rim = dilate_mask(bg, 3) & fg
    cyan_rim = rim & (b > r + 8) & (g > r + 6)
    if np.any(cyan_rim):
        rgb[cyan_rim, 2] = np.minimum(rgb[cyan_rim, 2], np.maximum(rgb[cyan_rim, 0], rgb[cyan_rim, 1] * 0.68))
        # Darken slightly if it was a bright cyan-blended outline pixel
        bright_spill = cyan_rim & (cyan_score > 4)
        rgb[bright_spill, 1] *= 0.72
        rgb[bright_spill, 2] *= 0.62

    # 4. Tight crop to foreground bounding box
    ys, xs = np.nonzero(fg)
    y0, y1 = max(0, int(ys.min()) - 2), min(rgb.shape[0], int(ys.max()) + 3)
    x0, x1 = max(0, int(xs.min()) - 2), min(rgb.shape[1], int(xs.max()) + 3)
    rgb_crop = rgb[y0:y1, x0:x1]
    fg_crop = fg[y0:y1, x0:x1]

    # 5. Inpaint foreground colors outward before resizing so zero cyan/black leaks into edge pixels
    rgb_clean = inpaint_edges(rgb_crop, fg_crop, iters=10)
    rgb_clean = np.clip(rgb_clean, 0, 255).astype(np.uint8)

    ch, cw = fg_crop.shape
    target_w = max(16, int(round(cw * (target_h / ch))))

    # 6. Downsample RGB cleanly (LANCZOS keeps crisp pixel-art micro-detail) and mask via BOX
    small_rgb = np.array(
        Image.fromarray(rgb_clean, 'RGB').resize((target_w, target_h), Image.Resampling.LANCZOS),
        dtype=np.uint8,
    )
    small_alpha = np.array(
        Image.fromarray((fg_crop.astype(np.uint8) * 255), 'L').resize(
            (target_w, target_h), Image.Resampling.BOX
        ),
        dtype=np.uint8,
    )
    solid = small_alpha >= 132

    # Remove isolated 1px speckles in the alpha mask
    nbrs = (
        np.roll(solid, 1, 0).astype(int)
        + np.roll(solid, -1, 0).astype(int)
        + np.roll(solid, 1, 1).astype(int)
        + np.roll(solid, -1, 1).astype(int)
    )
    solid &= nbrs >= 1

    # Final safety de-cyan check on edge pixels of the downsampled sprite
    sr = small_rgb[..., 0].astype(np.float32)
    sg = small_rgb[..., 1].astype(np.float32)
    sb = small_rgb[..., 2].astype(np.float32)
    s_cyan = (np.minimum(sg, sb) - sr) > 10
    s_edge = dilate_mask(~solid, 1) & solid & s_cyan
    if np.any(s_edge):
        small_rgb[s_edge, 2] = np.minimum(small_rgb[s_edge, 2], (small_rgb[s_edge, 1] * 0.65).astype(np.uint8))

    # 7. Tight re-crop after resize + exact 1px transparent padding (matching apple-tree.png!)
    oys, oxs = np.nonzero(solid)
    oy0, oy1 = int(oys.min()), int(oys.max()) + 1
    ox0, ox1 = int(oxs.min()), int(oxs.max()) + 1
    h_out = (oy1 - oy0) + 2
    w_out = (ox1 - ox0) + 2
    out = np.zeros((h_out, w_out, 4), dtype=np.uint8)
    sub_solid = solid[oy0:oy1, ox0:ox1]
    out[1:-1, 1:-1, :3][sub_solid] = small_rgb[oy0:oy1, ox0:ox1][sub_solid]
    out[1:-1, 1:-1, 3][sub_solid] = 255

    dest = OUT_DIR / f'{stem}.png'
    Image.fromarray(out, 'RGBA').save(dest, optimize=True)
    # Report remaining cyan-like pixels (should be 0!)
    or_, og, ob, oa = out[..., 0].astype(int), out[..., 1].astype(int), out[..., 2].astype(int), out[..., 3]
    leaked = int(np.sum((oa > 0) & ((np.minimum(og, ob) - or_) > 25)))
    print(f'{stem}.png: {w_out}x{h_out}, opaque={int(np.sum(oa > 0))}, cyan_leaks={leaked}')


def main() -> None:
    src_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('.')
    for pat, stem, th in SPECS:
        matches = sorted(src_dir.glob(pat))
        if not matches:
            raise FileNotFoundError(f'No file matching {pat} in {src_dir}')
        convert_one(matches[-1], stem, th)


if __name__ == '__main__':
    main()
