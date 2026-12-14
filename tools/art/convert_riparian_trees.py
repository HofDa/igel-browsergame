"""Convert chroma-keyed South Tyrolean river-edge tree illustrations into crisp pixel-art RGBA
sprites matching assets/art/props/scenery-v9/apple-tree.png.

Run: uv run --with pillow --with numpy python tools/art/convert_riparian_trees.py <input_dir>
"""
import sys
from pathlib import Path

from convert_fruit_trees import convert_one

# (glob_pattern, output_stem, target_height_px)
RIPARIAN_SPECS = [
    ('weeping_willow_tree_*.jpg', 'willow-tree', 184),
    ('grey_alder_tree_v2_*.jpg', 'alder-tree', 176),
    ('golden_autumn_river_poplar_*.jpg', 'poplar-tree', 216),
]


def main() -> None:
    src_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('.')
    for pat, stem, th in RIPARIAN_SPECS:
        matches = sorted(src_dir.glob(pat))
        if not matches:
            raise FileNotFoundError(f'No file matching {pat} in {src_dir}')
        convert_one(matches[-1], stem, th)


if __name__ == '__main__':
    main()
