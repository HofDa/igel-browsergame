"""Props for editor mini games, drawn like the flower sprites (supersampled, reduced to pixel art).

Run: uv run --with pillow --with numpy python tools/art/make_game_props.py

- feather: a fallen jay feather, blue with black bars

The other finds are in make_finds.py, the notice board in make_yard_props.py.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_flowers import Canvas, finish  # noqa: E402


def feather():
    c = Canvas(9, 19)
    # Vane: blue with black bars, white tip at the base
    c.blob(4.6, 8.4, 3.4, 7.6, .12, ('#1d3e7a', '#3f74c4', '#8ab6ee'))
    for y in (3.6, 6.4, 9.2, 12.0):
        c.line([(2.0, y + .7), (7.2, y - .3)], .8, '#16213a')
    c.blob(4.0, 15.0, 2.2, 2.0, .12, ('#b8bcc6', '#e3e6ec', '#ffffff'))
    c.line([(5.4, 1.0), (4.6, 9.0), (3.6, 18.4)], .7, '#d9d2c0')
    finish(c, 'feather')


if __name__ == '__main__':
    for draw in (feather,):
        draw()
