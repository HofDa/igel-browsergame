"""Props for editor mini games, drawn like the flower sprites (supersampled, reduced to pixel art).

Run: uv run --with pillow --with numpy python tools/art/make_game_props.py

Collectibles (the hedgehog picks them up by walking over them):
- acorn: an oak acorn with its scaly cup
- hazelnut: a brown hazelnut with the pale scar at its base
- feather: a fallen jay feather, blue with black bars
- snail-shell: an empty banded snail shell
- rosehip: a red dog-rose hip with its dry sepals
- marble: a lost glass marble with a coloured swirl

Readable objects (the player reads their text with the action key):
- riddle-stone: a mossy boulder with carved signs
- notice-board: a small wooden board on a post
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_flowers import Canvas, finish, hexc  # noqa: E402


def acorn():
    c = Canvas(11, 14)
    c.blob(5.5, 8.6, 3.9, 4.9, 0, ('#6e4a1c', '#a8742e', '#d8a85a'))
    c.disc(5.5, 13.1, .8, '#5a3a16')
    # Scaly cup over the top
    c.blob(5.5, 4.6, 5.0, 2.9, 0, ('#4f3f22', '#7d6a3e', '#a8925c'))
    for x, y in ((3.2, 4.2), (5.5, 3.6), (7.8, 4.2), (4.3, 5.6), (6.7, 5.6)):
        c.disc(x, y, .55, '#5c4a28')
    c.line([(5.5, 2.2), (6.4, .4)], .9, '#4f3f22')
    finish(c, 'acorn')


def hazelnut():
    c = Canvas(11, 12)
    c.blob(5.5, 6.4, 4.6, 4.8, 0, ('#5c3417', '#8f5726', '#c48748'))
    c.blob(5.5, 9.6, 3.4, 1.6, 0, ('#a8895c', '#cdb184', '#e6d2a8'))
    c.line([(5.5, 1.4), (5.9, 3.1)], .8, '#5c3417')
    c.line([(3.4, 4.6), (3.0, 7.2)], .5, '#b07a3e')
    finish(c, 'hazelnut')


def feather():
    c = Canvas(9, 19)
    # Vane: blue with black bars, white tip at the base
    c.blob(4.6, 8.4, 3.4, 7.6, .12, ('#1d3e7a', '#3f74c4', '#8ab6ee'))
    for y in (3.6, 6.4, 9.2, 12.0):
        c.line([(2.0, y + .7), (7.2, y - .3)], .8, '#16213a')
    c.blob(4.0, 15.0, 2.2, 2.0, .12, ('#b8bcc6', '#e3e6ec', '#ffffff'))
    c.line([(5.4, 1.0), (4.6, 9.0), (3.6, 18.4)], .7, '#d9d2c0')
    finish(c, 'feather')


def snail_shell():
    c = Canvas(14, 12)
    c.blob(7.4, 6.2, 6.2, 5.2, 0, ('#7a5a24', '#c9a258', '#f0d892'))
    # Spiral band and dark lip
    pts = [(7.4 + math.cos(t) * r, 6.0 + math.sin(t) * r * .86)
           for t, r in ((i * .32, 4.8 - i * .2) for i in range(22))]
    c.line(pts, .9, '#5a3618')
    c.disc(7.6, 6.0, .9, '#5a3618')
    c.blob(2.2, 9.2, 1.6, 2.2, .3, ('#3c2612', '#6a4826', '#8a6a44'))
    finish(c, 'snail-shell')


def rosehip():
    c = Canvas(10, 14)
    c.line([(5, 1), (5, 4)], .9, '#4b3a22')
    c.blob(5, 8.6, 3.6, 4.6, 0, ('#7d1410', '#cc2d1c', '#f2705a'))
    for a in (-.9, -.3, .3, .9):
        c.line([(5, 4.6), (5 + math.sin(a) * 3.4, 4.6 - math.cos(a) * 2.6)], .8, '#3f2c18')
    finish(c, 'rosehip')


def marble():
    c = Canvas(9, 9)
    c.blob(4.5, 4.5, 4.0, 4.0, 0, ('#3a6d86', '#8cc8dc', '#e8fbff'))
    c.line([(2.0, 6.0), (4.0, 4.4), (5.0, 5.6), (7.0, 3.0)], 1.1, '#e0452c')
    c.disc(3.0, 2.8, .9, '#ffffff')
    finish(c, 'marble')


def riddle_stone():
    c = Canvas(40, 32)
    c.blob(20, 18, 19, 13, 0, ('#4e5452', '#7f8784', '#aab1ab'))
    c.blob(13, 25, 12, 6, .1, ('#3e4442', '#666d6a', '#8a918c'))
    # Moss on top and in the cracks
    r = random.Random(4)
    for _ in range(16):
        x, y = 6 + r.random() * 28, 6 + r.random() * 6
        c.blob(x, y, 2.4 + r.random() * 2, 1.4, r.random(), ('#2f4a1c', '#4f7a2e', '#7da44a'))
    # Carved signs: spiral, hedgehog spines, moon
    pts = [(14 + math.cos(t) * t * .45, 19 + math.sin(t) * t * .45) for t in (i * .45 for i in range(1, 20))]
    c.line(pts, .9, '#2c302f')
    for i in range(5):
        c.line([(22 + i * 2, 21), (23 + i * 2, 16)], .9, '#2c302f')
    c.disc(33, 18, 2.6, '#2c302f')
    c.disc(34.2, 17.2, 2.3, '#7f8784')
    finish(c, 'riddle-stone')


def notice_board():
    c = Canvas(28, 38)
    c.poly([(12.5, 14), (15.5, 14), (15.5, 38), (12.5, 38)], hexc('#5b3a20'))
    c.poly([(12.5, 14), (13.5, 14), (13.5, 38), (12.5, 38)], hexc('#7a5230'))
    # Board with a small roof
    c.poly([(2, 7), (26, 7), (26, 22), (2, 22)], hexc('#8a5e34'))
    c.poly([(3, 8), (25, 8), (25, 21), (3, 21)], hexc('#c49460'))
    for y in (12, 16):
        c.line([(3, y), (25, y)], .5, '#a8794a')
    c.poly([(0, 7), (14, 1), (28, 7), (26, 8), (14, 3), (2, 8)], hexc('#4b3220'))
    # Pinned paper notes
    c.poly([(5, 10), (13, 10), (13, 19), (5, 19)], hexc('#f2ead2'))
    c.poly([(15, 11), (23, 11), (23, 18), (15, 18)], hexc('#e8dcb8'))
    for y in (12.5, 14.5, 16.5):
        c.line([(6, y), (12, y)], .4, '#6a6050')
    c.disc(9, 10.5, .8, '#d8343a')
    c.disc(19, 11.5, .8, '#3f74c4')
    finish(c, 'notice-board')


if __name__ == '__main__':
    for draw in (acorn, hazelnut, feather, snail_shell, rosehip, marble, riddle_stone, notice_board):
        draw()
