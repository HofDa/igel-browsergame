"""Old grafted chestnuts. Run uv run --with pillow --with numpy python tools/art/make_chestnuts.py [name ...]

- chestnut-gold, chestnut-amber: the two old Keschtnbäume first drawn for the Keschtnweg
- chestnut-ancient: a giant of several hundred years, short hollow trunk with spiral bark and burls,
  a broad low crown and one dead limb standing out of it
- chestnut-tall: a younger tree, straight trunk and a high narrow crown, still half green
- chestnut-russet: late in the year, the crown thin and rust-brown, bare twigs showing, burrs below
- chestnut-twin: two trunks grown apart from one stool, the crown spread wide and leaning
- chestnut-green: a tree that turns late, mostly green with the first yellow leaves
"""
import random
import sys
from math import cos, sin, tau
from make_flowers import Canvas, finish, leaf

def tree(seed, name):
    c = Canvas(160, 148)
    r = random.Random(seed)
    bark = ['#362324','#5c3928','#92603b','#cb9257']
    def limb(points, width):
        for i,col in enumerate(bark):
            c.line([(x-i*width*.09,y-i*width*.06) for x,y in points],width*(1-.27*i),col)
    for dx in [-26,21,-14,8]:
        limb([(80,124),(80+dx*.5,137),(80+dx,141+r.randint(-2,3))],6)
    limb([(80,140),(82,116),(76,95),(82,59)],20)
    for j in range(10):
        x=r.randrange(73,89)
        c.line([(x,138),(x+2,117),(x-4,99)],r.uniform(.6,2),r.choice(bark[:3]))
    c.blob(78,109,4,8,-.25,('#ad7242','#422522','#211820'))
    clusters = []
    for side in (-1,1):
        for j in range(5):
            x = 80+side*(56-11*j)
            y = 33+r.randrange(-9,9)+7*(4-j)
            path=[(79,98-j*5),(80+side*r.randint(10,24),r.randint(70,87)-4*j),(x-side*11,y+12),(x,y)]
            limb(path,8)
            limb([path[1],(x,y+20),(x+side*6,y+14)],4)
            clusters.extend([(x,y),(x-side*11,y+14),(x,y+17)])
    colors=[('#393d20','#595a24','#858633'),('#594222','#957023','#c29738'),
            ('#55331c','#995126','#d48035'),('#3e471c','#73772a','#b5ad42')]
    for x,y in sorted(clusters+[(67,24),(84,21),(101,28)],key=lambda p:-p[1]):
        palette=r.choice(colors)
        c.blob(x,y,18,13,0,('#302c1c',palette[0],palette[1]))
        for _ in range(58):
            a=r.random()*tau
            f=r.random()**.5
            u,v=x+13*f*cos(a),y+9*f*sin(a)
            leaf(c,u,v,r.uniform(6,10),r.uniform(2.4,4.2),a+.4, palette if v<y+4 else colors[0])
        if r.random()<.57:
            for i in range(10):
                leaf(c,x,y+7,4,1.3,i*tau/10,colors[3])
            c.blob(x,y+7,2.4,2.5,0,('#775023','#a9993b','#f2ca64'))
    finish(c,name)

BARK = ('#362324', '#5c3928', '#92603b', '#cb9257')
DEAD = ('#2e2a28', '#55504a', '#857e74', '#b0a89a')
GREEN = ('#2e3d1a', '#4a6424', '#76923a')
OLIVE = ('#393d20', '#595a24', '#858633')
GOLD = ('#594222', '#957023', '#c29738')
AMBER = ('#55331c', '#995126', '#d48035')
YELLOW = ('#3e471c', '#73772a', '#b5ad42')
RUST = ('#4a2616', '#843e1c', '#b45a28')
BROWN = ('#3e2a1a', '#6a4826', '#9a6c3a')


def variant(name, seed, W, H, trunk, height, spread, crown_top, palettes, leaves=58, limbs=5, lean=0., twin=0.,
            hollow=False, burls=0, dead=0, burrs=3, twigs=0, cluster=(18, 13)):
    """A chestnut built like the old ones (limbs to clusters of leaves) with its own shape.
    The trunk foot sits at 94 % of the sprite height, where the game anchors every chestnut."""
    c = Canvas(W, H)
    r = random.Random(seed)
    base = .94 * (H + 2) - 1
    cx = W / 2

    def limb(points, width, bark=BARK):
        for i, col in enumerate(bark):
            c.line([(x - i * width * .09, y - i * width * .06) for x, y in points], width * (1 - .27 * i), col)

    # Root flare.
    for dx in (-trunk * 1.3, trunk * 1.05, -trunk * .7, trunk * .4, trunk * 1.5):
        limb([(cx, base - trunk * .7), (cx + dx * .5, base - 3), (cx + dx, base + r.uniform(-1, 1.5))], max(4, trunk * .3))
    # One trunk, or two from a common stool; each ends at a crown top.
    tops = []
    for k, side in enumerate((-1, 1) if twin else (0,)):
        ttop = base - height + r.uniform(-4, 4)
        tx = cx + lean + side * twin
        fork = base - height * (.28 if twin else 0)
        bend = r.choice((-1, 1)) * trunk * .22
        pts = [(cx + side * trunk * .2, base), (cx + side * trunk * .3 + lean * .1 + bend * .4, fork - (base - fork) * .1),
               (cx + lean * .4 + side * twin * .45 - bend, fork + (ttop - fork) * .45),
               (cx + lean * .75 + side * twin * .8 + bend * .5, fork + (ttop - fork) * .75), (tx, ttop)]
        w = trunk * (.66 if twin else 1)
        # Tapering: thick at the foot, narrower where it divides into the limbs.
        for i in range(len(pts) - 1):
            limb(pts[i:i + 2], w * (1 - .1 * i))
        # Spiral bark: the grain of an old chestnut twists round the trunk.
        for j in range(int(w * 1.6)):
            t0 = r.uniform(.05, .85)
            y0 = pts[0][1] + (ttop - pts[0][1]) * t0
            xm = pts[0][0] + (tx - pts[0][0]) * t0
            x0 = xm + r.uniform(-.4, .15) * w
            c.line([(x0, y0), (x0 + w * .28, y0 - w * .5)], r.uniform(.6, 1.8), r.choice(BARK[:3]))
        tops.append((tx, ttop, side))
    if hollow:
        hy = base - height * .42
        c.blob(cx + lean * .4 - 2, hy, trunk * .2, trunk * .36, -.15, ('#ad7242', '#2e1c18', '#140e10'))
        c.blob(cx + lean * .4 - 3, hy + trunk * .12, trunk * .1, trunk * .16, 0, ('#140e10', '#0e0a0a', '#0e0a0a'))
    for _ in range(burls):
        t = r.uniform(.2, .7)
        c.blob(cx + lean * t + r.choice((-1, 1)) * trunk * .36, base - height * t, trunk * .1, trunk * .08, 0,
               ('#362324', '#5c3928', '#7e5236'))
    # Limbs out to the leaf clusters.
    clusters = []
    for tx, ttop, side0 in tops:
        sides = (-1, 1) if not twin else (side0, side0, -side0)
        for side in sides:
            n = limbs if not twin or side == side0 else max(2, limbs - 3)
            reach = spread if not twin or side == side0 else spread * .45
            for j in range(n):
                f = j / max(1, n - 1)
                x = tx + side * reach * (1 - .78 * f)
                y = crown_top + (ttop - crown_top) * .8 * (1 - f) + r.uniform(-8, 8) + (1 - f) ** 2 * 10
                path = [(tx, ttop + 10 - j * 4), (tx + side * reach * r.uniform(.15, .3), (ttop + y) / 2 + r.uniform(-6, 6)),
                        (x - side * 11, y + 12), (x, y)]
                limb(path, max(4, trunk * (.42 if f < .5 else .32)))
                limb([path[1], (x, y + 20), (x + side * 6, y + 14)], max(2.4, trunk * .16))
                clusters.extend([(x, y), (x - side * 11, y + 14), (x, y + 17)])
        clusters.extend([(tx - 14, crown_top + 4), (tx + 3, crown_top), (tx + 19, crown_top + 6)])
    crx, cry = cluster
    for x, y in sorted(clusters, key=lambda p: -p[1]):
        palette = r.choice(palettes)
        c.blob(x, y, crx, cry, 0, ('#302c1c', palette[0], palette[1]))
        for _ in range(leaves):
            a = r.random() * tau
            f = r.random() ** .5
            u, v = x + (crx - 5) * f * cos(a), y + (cry - 4) * f * sin(a)
            leaf(c, u, v, r.uniform(6, 10), r.uniform(2.4, 4.2), a + .4, palette if v < y + 4 else palettes[0])
        if r.random() < .5:
            for i in range(10):
                leaf(c, x, y + 7, 4, 1.3, i * tau / 10, YELLOW)
            c.blob(x, y + 7, 2.4, 2.5, 0, ('#775023', '#a9993b', '#f2ca64'))
    # Bare twigs poking out of a thinning crown.
    for _ in range(twigs):
        x, y = r.choice(clusters)
        a = r.uniform(-2.6, -.5)
        L = r.uniform(8, 16)
        c.line([(x, y), (x + cos(a) * L, y + sin(a) * L)], .9, BARK[1])
        c.line([(x + cos(a) * L * .6, y + sin(a) * L * .6), (x + cos(a - .6) * L * .9, y + sin(a - .6) * L * .9)], .6, BARK[1])
    # A dead limb, silver-grey, standing out of the crown.
    for k in range(dead):
        tx, ttop, _ = tops[0]
        side = 1 if k % 2 == 0 else -1
        tip = (tx + side * spread * .62, crown_top - 10)
        mid = (tx + side * spread * .3, crown_top + 12)
        limb([(tx + side * spread * .18, crown_top + 22), mid, tip], max(3, trunk * .2), DEAD)
        limb([mid, (mid[0] + side * 4, crown_top - 6), (mid[0] - side * 4, crown_top - 12)], 2, DEAD)
        limb([tip, (tip[0] + side * 8, tip[1] + 2)], 1.6, DEAD)
    # Burrs and chestnuts fallen round the foot.
    for _ in range(burrs):
        x = cx + r.uniform(-1, 1) * (trunk + 20)
        y = base + r.uniform(-1, 2.5)
        for i in range(9):
            leaf(c, x, y, 3, 1.1, i * tau / 9, YELLOW if r.random() < .5 else BROWN)
        c.blob(x, y, 2.2, 1.8, 0, ('#4a3218', '#7a5a2a', '#a8843e'))
        if r.random() < .6:
            c.blob(x + 2.4, y + .6, 1.5, 1.2, 0, ('#2a160c', '#5a2e16', '#8a4e2a'))
    finish(c, name)


VARIANTS = {
    'chestnut-gold': lambda: tree(4, 'chestnut-gold'),
    'chestnut-amber': lambda: tree(29, 'chestnut-amber'),
    'chestnut-ancient': lambda: variant('chestnut-ancient', 71, 196, 164, trunk=36, height=76, spread=82, crown_top=26,
                                        palettes=(OLIVE, GOLD, AMBER, GOLD, YELLOW), limbs=6, hollow=True, burls=2,
                                        burrs=6, cluster=(20, 14)),
    'chestnut-tall': lambda: variant('chestnut-tall', 83, 140, 180, trunk=18, height=92, spread=50, crown_top=20,
                                     palettes=(GREEN, OLIVE, YELLOW, GOLD), limbs=6, lean=4, burrs=2, cluster=(18, 15)),
    'chestnut-russet': lambda: variant('chestnut-russet', 97, 166, 148, trunk=22, height=62, spread=64, crown_top=30,
                                       palettes=(BROWN, RUST, AMBER, RUST), leaves=30, twigs=22, burrs=10),
    'chestnut-twin': lambda: variant('chestnut-twin', 113, 184, 156, trunk=26, height=78, spread=58, crown_top=26,
                                     palettes=(OLIVE, GOLD, AMBER, YELLOW), limbs=5, lean=-6, twin=20, burls=2, burrs=4),
    'chestnut-green': lambda: variant('chestnut-green', 131, 160, 150, trunk=20, height=66, spread=60, crown_top=24,
                                      palettes=(GREEN, GREEN, OLIVE, YELLOW), burrs=2),
}

if __name__ == '__main__':
    for name in sys.argv[1:] or VARIANTS:
        VARIANTS[name]()
