"""Convert chroma-keyed South Tyrolean woodland tree illustrations into crisp pixel-art RGBA
sprites matching assets/art/props/scenery-v9/apple-tree.png.

Run: uv run --with pillow --with numpy python tools/art/convert_woodland_trees.py <input_dir>
"""
import sys
from pathlib import Path

from convert_fruit_trees import convert_one

# (glob_pattern, output_stem, target_height_px)
WOODLAND_SPECS = [
    ('autumn_silver_birch_tree_*.jpg', 'birch-tree', 182),
    ('south_tyrolean_oak_tree_sprite_*.jpg', 'valley-oak', 186),
    ('beech_tree_autumn_v2_*.jpg', 'beech-tree', 188),
    ('scots_pine_sprite_*.jpg', 'scots-pine', 198),
    ('larch_tree_autumn_v2_*.jpg', 'larch-tree', 208),
    ('norway_spruce_tree_*.jpg', 'spruce-tree', 216),
]


def main() -> None:
    src_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('.')
    for pat, stem, th in WOODLAND_SPECS:
        matches = sorted(src_dir.glob(pat))
        if not matches:
            raise FileNotFoundError(f'No file matching {pat} in {src_dir}')
        convert_one(matches[-1], stem, th)


if __name__ == '__main__':
    main()
