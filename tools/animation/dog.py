"""The dog's idle (breathing, wagging, blinking) and a bark with an open mouth."""
import numpy as np

from common import VIEWS, drop_specks, opaque, smooth, warp
from doze import POSES, close_eyes
from quadrupeds import ANIMALS, TAU, View

MOUTH, TONGUE, LINE = (74, 22, 38, 255), (206, 92, 92, 255), (60, 34, 30, 255)
IDLE_FRAMES, BLINK = 12, 8
IDLE_MS = [150] * IDLE_FRAMES
# Two woofs. jaw: how far it drops; nod: head down (+) or up (-); push: head thrust forward.
JAW = (0, 0, 5, 5, 2, 0, 5, 4, 1, 0)
NOD = (1, 2, -3, -2, 0, 1.5, -3, -2, 0, .4)
PUSH = (0, -1, 2, 2, 1, -.5, 2, 1.4, .5, 0)
BARK_MS = [90, 80, 60, 110, 70, 90, 60, 110, 90, 160]


def open_mouth(art, view, k):
    a = art.copy()
    if k and view in ('w', 'sw'):
        tip, corner, line, jaw = (13, 24, 34, 35) if view == 'w' else (27, 38, 36, 38)
        for x in range(tip, corner):
            drop = int(round(k * min(1, (corner - x) / (corner - tip - 2))))
            if not drop:
                continue
            column = art[line:jaw + 1, x].copy()
            full = opaque(column)
            for y in range(line, line + drop):
                a[y, x] = TONGUE if y >= line + drop - 2 and tip + 2 < x < corner - 3 else MOUTH
            for i in range(jaw - line + 1):
                if full[i]:
                    a[line + drop + i, x] = column[i]
            if x <= tip + 1:
                a[line:line + drop + 1, x] = 0 if x == tip else LINE
    elif k and view == 's':
        chin = art[35:38, 51:63].copy()
        for y in range(34, 36 + k):
            half = 5.5 - .5 * max(0, y - 33 - k) ** 1.5
            for x in range(50, 64):
                d = abs(x - 56.5)
                if d <= half:
                    a[y, x] = TONGUE if y >= 34 + k * .6 and d < 3 else MOUTH
                elif d <= half + 1:
                    a[y, x] = LINE
        for j in range(3):
            for i in range(j, 12 - j):
                a[35 + k + j, 51 + i] = chin[j, i]
    return a


class Dog:
    def __init__(self, atlas, name):
        spec = ANIMALS['dog']
        self.art, self.name = atlas.frame(f'idle_{name}'), name
        self.view = v = View(self.art, name, spec['views'][name], spec['outline'])
        hx, hy = v.spec['head']
        if v.spec['body']:
            self.head = smooth((hx + 5 - v.xx) / 14 + .6) * smooth((hy + 24 - v.yy) / 16)
        else:
            self.head = smooth((hy - v.yy) / 14 + .9)
        self.chest = smooth((66 - v.yy) / 26)

    def wag(self, f, amount):
        dx, dy = self.view.field(f, dict(gait='walk', bob=0, nod=0, tail=amount, roll=0))
        dx0, dy0 = self.view.field(0, dict(gait='walk', bob=0, nod=0, tail=amount, roll=0))
        return dx - dx0, dy - dy0

    def idle(self, i):
        if i == 0:
            return self.art  # the source every other clip is built from
        f = i / IDLE_FRAMES
        art = close_eyes(self.art.copy(), POSES['dog'][self.name]) if i == BLINK else self.art
        dx, dy = self.wag(f, 2.6)
        breath = .5 - .5 * np.cos(TAU * f)
        late = .5 - .5 * np.cos(TAU * (f - .12)) - (.5 - .5 * np.cos(TAU * .12))
        return drop_specks(warp(art, dx, dy - 1.1 * breath * self.chest * (1 - self.head) - 1.2 * late * self.head))

    def bark(self, i):
        dx, dy = self.wag(i / len(JAW), 2.2)
        forward = {'w': (-1, 0), 'sw': (-.7, .4), 's': (0, .5), 'n': (0, -.3), 'nw': (-.7, -.3)}[self.name]
        nod = NOD[i] - .35 * min(0, NOD[i]) * (self.name == 's')
        dx = dx + self.head * PUSH[i] * forward[0]
        dy = dy + self.head * (nod + PUSH[i] * forward[1]) + (1 - self.head) * self.chest * min(0, NOD[i]) * .35
        return drop_specks(warp(open_mouth(self.art, self.name, JAW[i]), dx, dy))


def build(atlas):
    dogs = {v: Dog(atlas, v) for v in VIEWS}
    idle = {v: [d.idle(i) for i in range(IDLE_FRAMES)] for v, d in dogs.items()}
    bark = {v: [d.bark(i) for i in range(len(JAW))] for v, d in dogs.items()}
    atlas.set_clip('idle', idle, IDLE_MS)
    atlas.set_clip('bark', bark, BARK_MS)
    return {'idle': idle, 'bark': bark}
