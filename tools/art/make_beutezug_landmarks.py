"""South Tyrol Year-2 (IGEL & STONEY) landmarks, vehicles, and lore props, built with the
EXACT same 8x-supersampled studio primitives, 3/4 oblique perspective, muted alpine palettes,
and native 1:1 pixel detail scale as tools/art/make_landmarks.py.

Run: uv run --with pillow --with numpy python tools/art/make_beutezug_landmarks.py
"""
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from PIL import Image, ImageDraw  # noqa: E402
from make_flowers import OUT, Canvas, hexc, leaf  # noqa: E402
from make_landmarks import (  # noqa: E402
    GROUND_SHADOW,
    STEEL,
    dabs,
    e_mtb,
    finish,
    gable_planks,
    gothic,
    grass_fringe,
    logs,
    lug_tyre,
    mix,
    planks,
    plaster as rough_plaster,
    pole,
    qlen,
    qpt,
    qsub,
    rect,
    ring,
    shear,
    shingles,
    staves,
    stone,
    window,
)
from pixelform import Sprite, curve, wobble  # noqa: E402


# Shared authentic South Tyrol studio palettes (matched to make_landmarks.py)
LARCH = ('#3e2512', '#6e4523', '#9d6c3d')
LARCH_DARK = ('#2a180c', '#4c2e16', '#704724')
OAK = ('#3d2412', '#6b4222', '#99663a')
PLASTER_CREAM = ('#9a917e', '#beb59e', '#d6cdb6', '#ebe3ce')
PLASTER_SIDE = ('#6a6354', '#867e6c', '#9e9580', '#b2a992')
PLASTER_OCHRE = ('#997c52', '#be9e6e', '#d4b584', '#e8cd9e')
PLASTER_OCHRE_SIDE = ('#695336', '#876d48', '#9e8158', '#b0936a')
TILE_RED = ('#5e2518', '#8c3c26', '#b85a3a')
TILE_DARK = ('#3b2c26', '#59443a', '#785e50')
SLATE_ROOF = ('#282e33', '#424b52', '#647078')
MASONRY_TONES = (
    ('#4a4640', '#7a766a', '#a8a492'),
    ('#4e463a', '#84765e', '#b2a284'),
    ('#44403a', '#6e6a62', '#9a968a'),
)


def masonry_quad(c, q, rows, cols, r, shaded=False):
    """Fine-grained powder_tower-style hand-laid Alpine rubble masonry."""
    c.poly(q, hexc('#2a2620'))
    for j in range(rows):
        for i in range(cols + 1):
            u = (i + (j % 2) * .5 + r.uniform(-.15, .15)) / cols
            if not 0 < u < 1.02:
                continue
            p = qpt(q, min(u, .98), (j + .5) / rows)
            tone = MASONRY_TONES[(i * 5 + j * 3) % 3]
            if shaded:
                tone = tuple(mix(t, '#1a1814', .28) for t in tone)
            c.blob(p[0], p[1], qlen(q) / cols * .58, qlen(q, False) / rows * .62, r.uniform(-.18, .18), tone, shift=.14)


def glass_pane(c, q, glare=True):
    """Tinted dark-slate architectural/vehicle glass matching tractor & modern_house."""
    c.poly(q, hexc('#1e2e38'))
    c.poly(qsub(q, .06, .06, .94, .94), hexc('#293e4a'))
    if glare:
        c.poly([qpt(q, .18, .92), qpt(q, .44, .08), qpt(q, .58, .08), qpt(q, .32, .92)], hexc('#4a6676'))
        c.poly([qpt(q, .52, .92), qpt(q, .74, .14), qpt(q, .80, .14), qpt(q, .58, .92)], hexc('#5c7c8e'))


# ==============================================================================
# 1. VEHICLES & MECHANICAL BOSS (3/4 oblique tractor/ebike_charger craft)
# ==============================================================================

def road_wheel(c, x, y, rad, rim, spin=0., spokes=5, far=False):
    """A car wheel: smooth tyre with a lit shoulder, a rim with spokes (or slots) and a hub."""
    c.disc(x, y, rad, '#101012')
    c.disc(x - .3, y - .5, rad * .92, '#1a1a1e' if far else '#2c2c32')
    c.disc(x, y, rad * .74, '#0e0e10')
    if far:
        c.disc(x, y, rad * .6, '#33363a')
        return
    c.disc(x, y, rad * .68, mix(rim, '#101418', .55))
    for k in range(spokes):
        a = k / spokes * math.tau + spin
        c.line([(x, y), (x + math.cos(a) * rad * .6, y + math.sin(a) * rad * .6)], rad * .2, rim)
    ring(c, x, y, rad * .64, rad * .1, mix(rim, '#ffffff', .25), 24)
    c.disc(x, y, rad * .2, '#50565c')
    c.disc(x - .2, y - .3, rad * .1, '#f0f4f4')


def clipped(c, pts, draw):
    """Let draw(layer) paint freely and keep only what falls inside the outline pts."""
    layer = Canvas(c.w, c.h)
    draw(layer)
    k = layer.img.width // c.w
    mask = Image.new('L', layer.img.size, 0)
    ImageDraw.Draw(mask).polygon([(x * k, y * k) for x, y in pts], fill=255)
    c.img.paste(layer.img, (0, 0), Image.composite(layer.img.getchannel('A'), Image.new('L', mask.size, 0), mask))


def plaster(c, q, tones, n, r):
    """Whitewash that stops at the wall's edge instead of dotting the air beside it."""
    clipped(c, q, lambda layer: rough_plaster(layer, q, tones, n, r))


def crag(c, pts, base, tones, r, slab=7., cx=None):
    """Broken rock inside an outline: upright slabs, lit where they face left, split by ledges and cracks."""
    dark, mid, light = tones
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, top = min(xs), max(xs), min(ys)
    split = (x0 + x1) / 2 if cx is None else cx

    def draw(l):
        l.poly([(x0, top), (x1, top), (x1, base), (x0, base)], hexc(mid))
        x = x0 - 2
        while x < x1:
            w = r.uniform(.6, 1.5) * slab
            y = top - r.uniform(0, 12)
            while y < base:
                h = r.uniform(7, 20)
                shade = .28 if x + w / 2 < split else -.5
                t = max(-1, min(1, shade + r.uniform(-.42, .42)))
                col = mix(mid, light if t > 0 else dark, abs(t))
                lean = r.uniform(-1.6, 1.6)
                q = [(x, y), (x + w, y + lean), (x + w + .6, y + h + lean), (x - .4, y + h)]
                l.poly(q, hexc(col))
                l.poly([(x, y), (x + w * .32, y + lean * .3), (x + w * .26, y + h), (x - .4, y + h)], hexc(mix(col, light, .4)))
                l.line([(x, y + h), (x + w, y + h + lean)], .7, mix(col, dark, .7))
                l.line([(x, y), (x + w, y + lean)], .6, mix(col, light, .55))
                l.line([(x + w, y + lean), (x + w + .5, y + h + lean)], .7, mix(col, dark, .8))
                y += h
            x += w

    clipped(c, pts, draw)


def ape_wheel(c, x, y, rad, spin=0., far=False):
    """The Ape's little road wheel: smooth tyre, cream steel rim with slots, chrome hub cap."""
    c.disc(x, y, rad, '#121214')
    c.disc(x - .3, y - .4, rad * .9, '#1c1c20' if far else '#2e2e34')
    c.disc(x, y, rad * .7, '#141416')
    if far:
        c.disc(x, y, rad * .56, '#4a4a46')
        return
    c.disc(x, y, rad * .62, '#8e8874')
    c.disc(x - .3, y - .4, rad * .56, '#ded6bc')
    for k in range(4):
        a = k / 4 * math.tau + spin
        c.disc(x + math.cos(a) * rad * .4, y + math.sin(a) * rad * .4, rad * .12, '#4e4a40')
    c.disc(x, y, rad * .24, '#7c848a')
    c.disc(x - .3, y - .4, rad * .15, '#f0f4f4')


def piaggio_ape(name='piaggio-ape', road=False, spin=0.):
    """Piaggio Ape 50, seen from its front corner so that it reads as what it is: one wheel under a
    snub nose with a single headlamp, a cab for one and a larch bed full of apples.
    road: the one in traffic, with a farmer at the bars and no grass round the wheels."""
    c = Canvas(104, 72)
    r = random.Random(4109)
    ground = 66
    mint = ('#2a6664', '#4c9c96', '#7cc4ba', '#b4e4d8')
    ink = '#16282a'
    # Every face runs back from the near side to the far one by the same step.
    dx, dy = -17, -6

    def back(q, t=1.):
        return [(x + dx * t, y + dy * t) for x, y in q]

    c.blob(56, ground - 1, 44, 4.4, 0, GROUND_SHADOW, shift=.02)
    # Wheels on the far side and the dark works under the bed.
    ape_wheel(c, 83 + dx * .8, ground - 8.5 + dy * .5, 8, far=True)
    c.poly([(34, 53), (97, 53), (95, 59), (36, 59)], hexc('#17191b'))
    c.line([(40, 57), (70, 57)], 1.2, '#3a3f44')
    # The bed: far board and tailboard from inside, apples between them, then the near side.
    x0, x1, top, low = 57, 99, 39, 54
    planks(c, [(x0 + dx, top + dy), (x1 + dx, top + dy), (x1 + dx, top + 4), (x0 + dx, top + 4)], 2, LARCH_DARK, r, vertical=False)
    c.poly([(x1, top), (x1 + dx, top + dy), (x1 + dx, top + 4), (x1, top + 8)], hexc('#5a3a1e'))
    c.poly([(x0, top), (x0 + dx, top + dy + 3), (x1 + dx, top + dy + 3), (x1, top + 2)], hexc('#3a2010'))
    reds = ('#701c16', '#b23022', '#e2604a')
    dark_reds = ('#5e1814', '#96281e', '#c84c3a')
    golds = ('#80641c', '#c49c34', '#ecd06e')
    greens = ('#4e6420', '#86a036', '#bcd064')
    rows = ((-4.6, 60, 6, (reds, golds, dark_reds, reds, greens)),
            (-7.4, 64, 5.8, (dark_reds, reds, golds)),
            (-2., 61.5, 6.1, (dark_reds, reds, greens, reds, golds, reds)))
    for oy, start, step, cols in rows:
        for i, col in enumerate(cols):
            ax, ay = start + i * step + r.uniform(-.5, .5), top + oy + r.uniform(-.4, .4)
            c.blob(ax, ay, 3.3, 3.1, 0, col, shift=.2)
            c.line([(ax + .2, ay - 2.6), (ax + .8, ay - 3.8)], .6, '#3a2412')
    planks(c, [(x0, top), (x1, top), (x1, low), (x0, low)], 3, LARCH, r, vertical=False)
    c.line([(x0, top + .3), (x1, top + .3)], .9, '#d0a064')
    for px in (60, 78, 97):  # steel stakes with their bolts
        rect(c, px - 1, top - 1, px + 1, low + 1, '#4a5054')
        c.line([(px - .6, top - 1), (px - .6, low)], .5, '#8c969a')
    rect(c, 93.5, low + .5, 98, low + 3, '#b03028')
    # Mudguard and rear wheel on the near side.
    c.disc(83, ground - 8.5, 10.2, '#1c2022')
    ape_wheel(c, 83, ground - 8.5, 8.6, spin)
    # The single front wheel, in the middle under the nose.
    ape_wheel(c, 27, ground - 9, 8, spin)
    # Cab: roof, near side with its door, and the front that catches the light.
    side = [(36.5, 58), (34, 55), (33, 40), (38, 19), (40, 17), (54, 17), (56, 19), (56, 58)]
    c.poly(side, hexc(mint[1]))
    c.poly([(34, 52), (56, 52), (56, 58), (36.5, 58)], hexc(mint[0]))
    c.poly([(53.5, 17), (56, 19), (56, 58), (53.5, 58)], hexc(mint[0]))
    roof = [(38, 19), (40, 17), (54, 17), (55, 17.6), (55 + dx, 17.6 + dy), (54 + dx, 16.6 + dy), (41 + dx, 16.8 + dy), (38 + dx, 19 + dy)]
    c.poly(roof, hexc(mint[2]))
    c.poly([(41, 16.4), (53, 16.4), (53 + dx, 17.6 + dy), (43 + dx, 17.6 + dy)], hexc(mint[3]))
    # Windscreen part of the front, raked, and the snub nose below, rounded to both sides.
    a_near, a_top = (33, 40), (38, 19)
    screen = [(a_top[0] + dx, a_top[1] + dy), a_top, a_near, (a_near[0] + dx, a_near[1] + dy)]
    c.poly(screen, hexc(mint[2]))
    nose = [(16, 34), (33, 40), (34, 55), (31.5, 57.5), (27, 55), (22, 53.4), (17, 52), (14.6, 48.6), (14.2, 38)]
    c.poly(nose, hexc(mint[2]))
    c.poly([(16, 34), (25, 37.2), (24.6, 53.8), (17, 52), (14.6, 48.6), (14.2, 38)], hexc(mint[3]))
    c.poly([(14.2, 38), (16, 34), (17.4, 34.6), (16.6, 50), (14.6, 48.6)], hexc(mint[2]))
    c.poly([(30.4, 39), (33, 40), (34, 55), (31.5, 57.5), (30.4, 56)], hexc(mint[1]))
    c.line([(16, 34.4), (33, 40.4)], .9, '#d8f4ea')
    glass = qsub(screen, .1, .1, .9, .9)
    c.poly(glass, hexc('#1c2c34'))
    c.poly(qsub(screen, .15, .14, .86, .86), hexc('#35525e'))
    # Door with its own seam, window, handle and a vent behind.
    door = [(37, 41), (40.6, 21), (51.5, 21), (51.5, 54), (38, 54)]
    c.line(door + [door[0]], .7, mint[0])
    pane = [(41.6, 23), (50, 23), (50, 37), (39, 37)]
    c.poly(pane, hexc('#1c2c34'))
    c.poly(qsub(pane, .08, .07, .93, .93), hexc('#35525e'))
    if road:
        # The farmer behind the screen: loden hat, white moustache, blue apron; his shoulder in the door.
        c.poly([(41.4, 31), (45, 30), (48, 33), (48.4, 37), (40, 37)], hexc('#2f5596'))
        c.poly([(21.6, 32.6), (25, 31.4), (30.4, 32.4), (32.4, 37.6), (21, 34)], hexc('#2f5596'))
        c.blob(27, 28, 3.3, 3.9, 0, ('#8a5a3e', '#cf9670', '#eab88e'))
        c.disc(25.2, 27.6, .6, '#20140e')
        c.disc(28, 27.9, .6, '#20140e')
        c.line([(24.4, 30.2), (28.8, 30.6)], 1.3, '#e6dfd0')
        c.line([(22.6, 24.6), (31.6, 25.4)], 1.3, '#28341e')
        c.line([(24.8, 23), (29.6, 23.4)], 2.6, '#56683c')
    else:
        c.line([(23, 32.6), (30, 35)], 1.1, '#141c20')
        c.poly([(43.6, 31), (48.6, 31), (48.6, 37), (42.8, 37)], hexc('#20323a'))
    for q, u in ((pane, .5), (glass, .1 if road else .2)):
        c.poly([qpt(q, u, .04), qpt(q, u + .2, .04), qpt(q, u + .02, .5), qpt(q, u - .16, .5)], hexc('#7aa4ae'))
    c.line([qpt(glass, .3, .98), qpt(glass, .62, .5)], .6, '#0e1416')  # wiper
    c.line([(47, 42), (50, 42)], 1.1, '#d8dee0')
    for vy in (44.6, 46.4, 48.2):
        c.line([(53, vy), (55.4, vy)], .6, ink)
    # The face: one lamp in a chrome ring, indicators, badge, plate.
    c.disc(23.4, 42.6, 4.1, '#50585c')
    c.disc(23.2, 42.4, 3.7, '#dfe6e6')
    c.disc(23.2, 42.6, 2.9, '#e2b84c')
    c.disc(22.8, 42.2, 2.2, '#fff2bc')
    c.disc(17, 41.4, 1.2, '#d87a24')
    c.disc(30.4, 45.6, 1.3, '#d87a24')
    c.line([(21.4, 48.2), (25.4, 49.4)], .9, '#3c4448')
    # Mirror on its arm.
    c.line([(17, 26), (12.6, 24)], .9, '#1a1c1e')
    c.poly([(9.6, 20.4), (13, 20.8), (13, 27), (9.6, 26.6)], hexc('#1a1c1e'))
    c.poly([(10.4, 21.6), (12, 21.8), (12, 25.6), (10.4, 25.4)], hexc('#7c98a2'))
    if not road:
        grass_fringe(c, 14, 100, ground + 1, 20, r)
    return finish(c, name)


def munich_suv():
    """The Munich hybrid from its front corner: twin kidney grille, LED eyes, roof box for one weekend."""
    c = Canvas(124, 74)
    r = random.Random(4205)
    ground = 68
    navy = ('#16233a', '#2a4468', '#44689a', '#7ea2cc')
    dx, dy = -17, -6

    def far(p):
        return (p[0] + dx, p[1] + dy)

    c.blob(64, ground - 1, 56, 4.6, 0, GROUND_SHADOW, shift=.02)
    road_wheel(c, 98 + dx, ground - 10 + dy * .6, 9, '#b8c0c6', far=True)
    road_wheel(c, 47 + dx, ground - 10 + dy * .5, 9.4, '#b8c0c6', far=True)
    c.poly([(32, 52), (114, 52), (112, 62), (34, 62)], hexc('#111315'))
    # Bonnet, screen and roof run back to the far side.
    hood = [(31, 42), (54, 37), far((54, 37)), far((31, 42))]
    c.poly(hood, hexc(navy[2]))
    c.poly(qsub(hood, .06, .3, .94, .62), hexc(navy[3]))
    screen = [far((66, 22)), (66, 22), (54, 37), far((54, 37))]
    c.poly(screen, hexc('#121c24'))
    c.poly(qsub(screen, .06, .08, .94, .94), hexc('#2c4656'))
    c.poly([qpt(screen, .2, .06), qpt(screen, .46, .06), qpt(screen, .3, .94), qpt(screen, .08, .94)], hexc('#6d97a8'))
    c.poly([(66, 22), (106, 22), far((106, 22)), far((66, 22))], hexc(navy[2]))
    c.line([(66, 21.8), (106, 21.8)], .7, navy[3])
    # Side.
    c.poly([(31, 42), (54, 37), (66, 21.5), (106, 21.5), (112, 24), (118, 39), (118, 56), (116, 60), (34, 60), (31, 57)], hexc(navy[1]))
    c.poly([(31, 48), (118, 46), (118, 56), (116, 60), (34, 60), (31, 57)], hexc(mix(navy[1], navy[0], .5)))
    c.line([(33, 42.8), (55, 38.6), (117, 39.4)], .9, navy[3])
    c.line([(34, 48.6), (117, 46.8)], .7, navy[0])
    c.poly([(31, 55), (118, 55), (116, 60), (34, 60)], hexc('#1c1f22'))
    for q in ([(58, 36.6), (68, 24), (80, 24), (80, 36.8)], [(82.4, 24), (96, 24), (97, 37), (82.4, 36.8)], [(98.4, 24), (107, 24), (113, 37.4), (99.4, 37)]):
        c.poly(q, hexc('#121c24'))
        c.poly(qsub(q, .06, .08, .94, .92), hexc('#2c4656'))
        c.poly([qpt(q, .5, .1), qpt(q, .72, .1), qpt(q, .5, .9), qpt(q, .28, .9)], hexc('#547a8c'))
    c.line([(67, 22.8), (107, 22.8)], .7, '#c4ccd2')
    c.line([(81.4, 38), (81.4, 55)], .6, navy[0])
    c.line([(98.6, 38), (99.4, 48)], .6, navy[0])
    for hx in (74, 91):
        c.line([(hx, 42.4), (hx + 4.6, 42.3)], 1.1, '#d4dce2')
    rect(c, 114.6, 40.6, 118, 45.6, '#c02c30')
    rect(c, 114.6, 41, 117, 42.4, '#f07068')
    c.poly([(106, 43), (111, 43), (111, 47.4), (106, 47.4)], hexc(navy[2]))  # charging flap, unused
    c.disc(108.5, 45.2, .9, '#58e0a0')
    # Front.
    front = [far((31, 42)), (31, 42), (32, 58), (15.4, 52)]
    c.poly(front, hexc(navy[2]))
    c.poly(qsub(front, 0, 0, 1, .12), hexc(navy[3]))
    c.poly(qsub(front, 0, .74, 1, 1), hexc('#1c1f22'))
    for u in (.29, .52):
        c.poly(qsub(front, u - .015, .13, u + .205, .73), hexc('#d8dfe4'))
        c.poly(qsub(front, u + .02, .19, u + .17, .67), hexc('#14181c'))
        c.poly(qsub(front, u + .08, .19, u + .11, .67), hexc('#59636b'))
    for u in (.02, .77):
        c.poly(qsub(front, u, .2, u + .22, .42), hexc('#1a2430'))
        c.poly(qsub(front, u + .02, .22, u + .2, .34), hexc('#f0fbff'))
    c.poly(qsub(front, .34, .8, .68, .95), hexc('#e8ecee'))
    c.poly([(56.5, 34), (51, 33.4), (51, 38), (56.5, 38.6)], hexc(navy[0]))
    c.poly([(55.8, 34.5), (51.8, 34), (51.8, 36), (55.8, 36.6)], hexc(navy[2]))
    # Roof box and rails.
    c.line([(68, 19.8), (106, 19.8)], 1, '#14171a')
    c.poly([(60, 17), (66, 19.4), (104, 19.4), (106, 14), (100, 11.5), (68, 12)], hexc('#23282d'))
    c.poly([(60, 17), (68, 12), (100, 11.5), (90, 7), (56, 8), (50, 12.4)], hexc('#59646d'))
    c.poly([(57, 9.4), (88, 8.4), (92, 10), (62, 10.8)], hexc('#8b98a2'))
    c.line([(62, 16.4), (104, 15.4)], .6, '#6a757d')
    for wx in (47, 99):
        c.disc(wx, ground - 10.5, 12, '#15181a')
        road_wheel(c, wx, ground - 10, 10, '#c4ccd2')
    grass_fringe(c, 10, 118, ground + 1, 22, r)
    return finish(c, 'munich-suv')


def alpine_ebike():
    """The rental E-MTB: long-travel fork, knobbly tyres, battery in the down tube, motor at the cranks."""
    c = Canvas(74, 52)
    r = random.Random(4206)
    ground = 47
    c.blob(37, ground, 32, 2.8, 0, GROUND_SHADOW, shift=.02)
    e_mtb(c, 37, ground, 1., ('#1c5a58', '#36a49a', '#8ce0d0'), '#e8842c')
    grass_fringe(c, 6, 68, ground + 1, 16, r)
    return finish(c, 'alpine-ebike')


def vespa_scooter():
    """A red Vespa on its stand: swept leg shield, wasp-waisted tail, spare wheel and brown saddle."""
    s = Sprite(66, 50, seed=4207)
    red = ('#5c1218', '#9c2228', '#cc3c3c', '#ec7464')
    chrome = ('#50585e', '#98a4aa', '#dfe8ea')
    s.paint(s.mask().ellipse(33, 46, 28, 2.6), '#26281e')
    for wx in (15, 50):
        s.shade(s.mask().ellipse(wx, 39.6, 7, 7), ('#101012', '#26262c', '#4c4c54'), radius=2.)
        s.paint(s.mask().ellipse(wx, 39.6, 4.4, 4.4), '#8c8878')
        s.paint(s.mask().ellipse(wx - .4, 39.2, 3.8, 3.8), '#e4dcc4')
        s.paint(s.mask().ellipse(wx, 39.6, 1.5, 1.5), '#5a6064')
    # Spare wheel and rack behind the tail.
    s.shade(s.mask().ellipse(61, 28, 2.6, 6), ('#101012', '#26262c', '#4c4c54'), radius=1.6)
    s.shade(s.mask().line([(52, 21.4), (61, 20.4), (62, 23)], 1.2), chrome, radius=1.)
    s.shade(s.mask().line([(33, 41), (29, 46.4)], 1.4), chrome, radius=1.)
    # Front fork cover, leg shield, floor.
    s.shade(s.mask().poly(curve((21, 13), (18, 24), (15, 35)) + curve((19, 36), (24, 24), (25, 13))), red, radius=2.2)
    s.shade(s.mask().poly(curve((22, 14), (21, 30), (27, 40)) + [(40, 40), (40, 37), (31, 37)] + curve((29.4, 36), (25, 28), (26.4, 14))), red, radius=2.4, bias=-.12)
    s.shade(s.mask().poly([(5.6, 38)] + curve((6, 36), (13, 26), (22.6, 35.4)) + [(20.4, 38.4)] + curve((19, 35.6), (13.6, 31), (8.2, 38))), red, radius=2.)
    # Tail: body and its bulging side cowl.
    s.shade(s.mask().poly([(35, 38)] + curve((36, 26), (40, 23), (50, 23)) + curve((58, 24), (62, 30), (60, 38)) + curve((55, 33), (47, 31), (42, 40))), red, radius=3.4, bias=-.08)
    s.shade(s.mask().ellipse(49.6, 31, 9.4, 5.6), red, radius=3.2, bias=.08)
    s.paint(s.mask().line([(43, 28.4), (49, 26.6)], .9), '#ffc0b0')
    for k in range(3):
        s.paint(s.mask().line([(50 + k * 2.4, 31), (49.4 + k * 2.4, 34)], .8), red[0])
    s.paint(s.mask().line([(28, 38), (39, 38)], 1), '#2a2422')
    s.paint(s.mask().ellipse(60.4, 30.6, 1.2, 1.5), '#ffb03c')
    # Saddle, bars, lamp, mirror.
    s.shade(s.mask().poly([(34, 21)] + curve((36, 18.4), (44, 20.6), (54, 18.6)) + [(55, 21.6), (52, 23.4), (37, 23.4)]), ('#4a2812', '#8a5228', '#ba7c44', '#dba868'), radius=2.)
    s.shade(s.mask().line([(23.4, 14), (23, 9.6)], 4.2), red, radius=2.)
    s.shade(s.mask().line([(24, 9.8), (30.4, 8)], 1.7), chrome, radius=1.)
    s.paint(s.mask().line([(28.6, 8.6), (32, 7.6)], 2.4), '#1c1c20')
    s.shade(s.mask().line([(25, 8.6), (27.4, 3.6)], .9), chrome, radius=1.)
    s.shade(s.mask().ellipse(28, 3.4, 2.2, 1.9), chrome, radius=1.2)
    s.shade(s.mask().ellipse(20.4, 9.4, 3.4, 3.4), chrome, radius=1.6)
    s.paint(s.mask().ellipse(19.5, 9.4, 2.2, 2.4), '#ffe9a4')
    s.export(OUT / 'vespa-scooter.png', grain=.03)


def vintage_oldtimer(name='vintage-oldtimer', road=False, spin=0.):
    """A cream seventies-plate roadster with burgundy leather, from its front corner.
    road: with a driver in headscarf and sunglasses and without grass round the wheels."""
    c = Canvas(114, 60)
    r = random.Random(4208)
    ground = 54
    cream = ('#8a7452', '#ccb98e', '#ecdfbe', '#fff8e2')
    burg = ('#46121c', '#7c2432', '#ae4450')
    dx, dy = -16, -5

    def far(p, t=1.):
        return (p[0] + dx * t, p[1] + dy * t)

    c.blob(59, ground - 1, 52, 4, 0, GROUND_SHADOW, shift=.02)
    road_wheel(c, 90 + dx, ground - 8 + dy * .6, 7.4, '#ddd', far=True)
    road_wheel(c, 41 + dx, ground - 8 + dy * .5, 7.8, '#ddd', far=True)
    c.poly([(28, 43), (106, 43), (104, 49), (30, 49)], hexc('#141414'))
    # Upper surfaces: bonnet, open cabin, boot.
    c.poly([(27, 31), (52, 27.5), far((52, 27.5)), far((27, 31))], hexc(cream[2]))
    c.poly([(35, 28.4), (50, 26.2), far((50, 28), .5), far((33, 30), .5)], hexc(cream[3]))
    c.poly([(52, 27.5), (86, 27.5), far((86, 27.5)), far((52, 27.5))], hexc('#2a0d12'))
    c.poly([(84, 27.5), (108, 31), far((108, 31)), far((84, 27.5))], hexc(cream[2]))
    # Seats.
    for t in (1., .25):
        sx, sy = far((76, 27), t)
        c.poly([(sx, sy + 3), (sx + .6, sy - 6), (sx + 3, sy - 7.6), (sx + 6.6, sy - 7), (sx + 8, sy + 3)], hexc(burg[1]))
        c.poly([(sx + 1.2, sy), (sx + 1.6, sy - 5), (sx + 3.4, sy - 6.4), (sx + 4, sy)], hexc(burg[2]))
        if road and t < .5:
            hx, hy = sx - 1.4, sy - 11
            c.poly([(hx - 3.6, sy + 3), (hx - 2.4, sy - 5), (hx + 2.8, sy - 5), (hx + 4.4, sy + 3)], hexc('#3c7a86'))
            c.line([(hx - 2, sy - 3), (hx - 8.6, sy - 2.6)], 1.7, '#3c7a86')
            c.blob(hx, hy, 3, 3.6, 0, ('#8a5a3e', '#d49a76', '#f0c49c'))
            c.poly([(hx - 1.6, hy - 4.4), (hx + 2.4, hy - 4), (hx + 4, hy), (hx + 2.8, hy + 4), (hx + 1, hy + 2), (hx + .6, hy - 1.6)], hexc('#d43c44'))
            c.line([(hx + 3, hy + 1), (hx + 8, hy + 1.6), (hx + 10.6, hy)], 1.4, '#d43c44')
            c.line([(hx - 3, hy - .6), (hx + .4, hy - .4)], 1.5, '#16181c')
    ring(c, 63, 23.5, 3, 1, '#3a2014', 20)
    # Windscreen in its chrome frame.
    screen = [far((60, 17)), (60, 17), (54, 27.6), far((54, 27.6))]
    c.poly(screen, hexc('#7ea6b2'))
    c.poly([qpt(screen, .15, 0), qpt(screen, .5, 0), qpt(screen, .36, 1), qpt(screen, .02, 1)], hexc('#cfe6ea'))
    c.line(screen + [screen[0]], 1, '#dfe6e8')
    # Side with swelling wings and a burgundy sill.
    side = [(27, 44)] + curve((27, 33), (38, 26.4), (54, 29.6)) + [(82, 30.4)] + curve((84, 29.6), (98, 25), (109, 35)) + [(110, 43), (106, 46), (30, 46)]
    c.poly(side, hexc(cream[1]))
    c.poly([(27, 40), (110, 40), (110, 43), (106, 46), (30, 46)], hexc(burg[1]))
    c.line([(29, 33.6)] + curve((31, 32), (40, 28), (54, 30.8)) + [(82, 31.6)] + curve((86, 30), (98, 27), (107, 34.6)), 1.2, cream[3])
    c.line([(28, 39.8), (110, 39.8)], .9, '#eef2f2')
    c.line([(58, 31), (59, 44)], .6, cream[0])
    c.line([(79, 31), (78, 44)], .6, cream[0])
    c.line([(72, 34.6), (76, 34.6)], 1.1, '#f4f8f8')
    c.disc(108, 36.8, 1.7, '#c02c30')
    c.poly([(104, 42.4), (112.6, 41.6), (112.6, 44.6), (104, 45)], hexc('#dfe6e8'))
    # The face: oval grille and two round lamps on the wings.
    nose = [far((27, 32)), (27, 32), (28, 45), (12.4, 40.6), (11, 36)]
    c.poly(nose, hexc(cream[2]))
    c.blob(18.8, 36.8, 4.6, 3, .3, ('#eef2f2', '#1c2022', '#2c3236'), shift=0.)
    for k in range(3):
        c.line([(16.4 + k * 2.2, 34.4 + k * .7), (16.4 + k * 2.2, 38.2 + k * .7)], .5, '#a8b0b4')
    for lx, ly in ((12.6, 31.6), (26.2, 35)):
        c.disc(lx, ly, 3, '#98a2a6')
        c.disc(lx - .2, ly - .1, 2.4, '#f4f0dc')
        c.disc(lx - .5, ly - .4, 1.4, '#fff6c0')
    c.line([(9, 40.8), (28.6, 46), (34, 45.4)], 2.2, '#8f9a9e')
    c.line([(9, 40.2), (28.6, 45.4), (34, 44.8)], 1.1, '#f0f6f6')
    c.poly([(15.6, 41.4), (22.4, 43.4), (22.4, 46), (15.6, 44)], hexc('#181a1c'))
    for wx in (41, 91):
        c.disc(wx, ground - 8.6, 10, '#241014')
        road_wheel(c, wx, ground - 8, 8.2, '#dcd8c8', spin, 8)
    if not road:
        grass_fringe(c, 10, 108, ground + 1, 20, r)
    return finish(c, name)


def ersatzbus():
    """The Schienenersatz-Bus from its front corner: big screen, amber matrix, folding door, ochre over green."""
    c = Canvas(148, 80)
    r = random.Random(4108)
    ground = 74
    yel = ('#8e6a14', '#d0a228', '#f0cc50', '#ffe890')
    grn = ('#133a2a', '#24684a', '#3c8c68')
    dx, dy = -19, -7

    def far(p):
        return (p[0] + dx, p[1] + dy)

    c.blob(75, ground - 1, 68, 5, 0, GROUND_SHADOW, shift=.02)
    road_wheel(c, 116 + dx, ground - 10 + dy * .5, 9, '#b8c0c6', far=True)
    road_wheel(c, 54 + dx, ground - 10 + dy * .5, 9, '#b8c0c6', far=True)
    c.poly([(30, 60), (142, 60), (140, 68), (32, 68)], hexc('#121416'))
    # Roof with its two air-conditioning pods.
    c.poly([(28, 19), (142, 19), far((142, 19)), far((28, 19))], hexc('#dcd8c8'))
    c.poly([(28, 19), (142, 19), (139, 17.6), (25, 17.6)], hexc('#f4f0e2'))
    for ax in (52, 98):
        c.poly([(ax, 15), (ax + 26, 15), (ax + 18, 9.6), (ax - 8, 9.6)], hexc('#b8bab4'))
        rect(c, ax, 14.6, ax + 26, 18, '#7c807c')
        for k in range(5):
            c.line([(ax + 4 + k * 4.4, 15.4), (ax + 4 + k * 4.4, 17.4)], .6, '#4a4e4c')
    # Side.
    rect(c, 28, 19, 143, 66, yel[1])
    rect(c, 28, 19, 143, 21, yel[2])
    c.poly([(28, 50), (143, 50), (143, 63), (141, 66), (28, 66)], hexc(grn[1]))
    rect(c, 28, 61, 143, 66, grn[0])
    c.line([(28, 50), (143, 50)], 1.2, '#f4ecd0')
    band = [(47, 25), (141, 25), (141, 42), (47, 42)]
    c.poly(band, hexc('#121c20'))
    for k in range(5):
        q = qsub(band, .012 + k * .198, .07, .012 + k * .198 + .182, .93)
        c.poly(q, hexc('#2f4a54'))
        c.poly([qpt(q, .45, 0), qpt(q, .75, 0), qpt(q, .45, 1), qpt(q, .15, 1)], hexc('#5e8590'))
        # A few passengers who have been waiting since Schlanders.
        if k in (0, 2, 3):
            hx = 47 + 94 * (.1 + k * .198)
            c.poly([(hx - 3.6, 41), (hx - 2.4, 37), (hx + 2.4, 37), (hx + 3.6, 41)], hexc(('#8c3c3c', '', '#3c5a8c', '#5a7a3c')[k]))
            c.blob(hx, 33.6, 2.2, 2.7, 0, ('#8a5a3e', '#cf9670', '#eab88e'))
            c.poly([(hx - 2.4, 33), (hx - 1.8, 30.6), (hx + 1.6, 30.4), (hx + 2.4, 33)], hexc(('#e4e0d8', '', '#3a2416', '#a8742c')[k]))
    # Folding door behind the front corner.
    for x in (31.5, 38):
        rect(c, x, 24, x + 6.2, 63, '#16201e')
        rect(c, x + .8, 25, x + 5.4, 61.4, '#34525c')
        c.poly([(x + 3, 26), (x + 5, 26), (x + 3, 44), (x + 1.2, 44)], hexc('#6c94a0'))
    rect(c, 138.8, 52, 142, 58, '#c02c30')
    # Front.
    front = [far((28, 19)), (28, 19), (28, 66), (10, 60)]
    c.poly(front, hexc(yel[2]))
    c.poly(qsub(front, 0, 0, .1, 1), hexc(yel[3]))
    c.poly(qsub(front, 0, .7, 1, 1), hexc(grn[2]))
    c.poly(qsub(front, 0, .9, 1, 1), hexc('#1c2022'))
    c.poly(qsub(front, .08, .03, .94, .16), hexc('#14181a'))
    for a, b in ((.14, .3), (.35, .42), (.47, .66), (.71, .86)):
        c.line([qpt(front, a, .095), qpt(front, b, .095)], 1.7, '#ffb42c')
    screen = qsub(front, .06, .18, .95, .64)
    c.poly(screen, hexc('#121c20'))
    c.poly(qsub(screen, .04, .04, .96, .94), hexc('#2f4a54'))
    hx, hy = qpt(screen, .7, .6)
    c.poly([(hx - 3.4, hy + 7), (hx - 2.6, hy + 2.4), (hx + 2.6, hy + 3.4), (hx + 3.4, hy + 8.4)], hexc('#2c4c84'))
    c.blob(hx, hy, 2.3, 3, 0, ('#8a5a3e', '#cf9670', '#eab88e'))
    c.line([(hx - 2.8, hy - 2.2), (hx + 2.4, hy - 1.6)], 1.6, '#243a5c')
    c.poly([qpt(screen, .1, .04), qpt(screen, .36, .04), qpt(screen, .24, .94), qpt(screen, .04, .94)], hexc('#7ca6b0'))
    c.line([qpt(screen, .5, .96), qpt(screen, .3, .5)], .7, '#0c1012')
    c.poly(qsub(front, .24, .66, .74, .69), hexc('#f4ecd0'))
    for u in (.13, .85):
        x, y = qpt(front, u, .78)
        c.disc(x, y, 2.6, '#8c9698')
        c.disc(x - .2, y, 2, '#fff4c4')
    c.poly(qsub(front, .34, .76, .64, .84), hexc('#eceeec'))
    # Mirrors like antennae.
    for a, b in (((10, 14), (4.6, 18)), ((28, 20), (32, 23))):
        c.line([a, b], 1, '#16181a')
    c.poly([(3, 17), (6, 17.4), (6, 25), (3, 24.6)], hexc('#16181a'))
    for wx in (56, 118):
        c.poly([(wx - 12, 66), (wx - 11, 58), (wx - 6, 53.4), (wx + 6, 53.4), (wx + 11, 58), (wx + 12, 66)], hexc('#121416'))
        road_wheel(c, wx, ground - 10, 9.8, '#c4ccd0', .3, 8)
    grass_fringe(c, 10, 142, ground + 1, 26, r)
    return finish(c, 'ersatzbus')


def vinschger_bahn():
    """The electric Vinschger Bahn: a low railcar with a black-masked nose at both ends, wire bow up."""
    c = Canvas(172, 60)
    r = random.Random(4107)
    body = ('#9c988a', '#dcd8ca', '#f4f1e6', '#ffffff')
    grn = ('#123c2a', '#226a48', '#3a9468')
    c.blob(86, 54.5, 83, 3.2, 0, GROUND_SHADOW, shift=.02)
    for sx in range(5, 168, 9):
        rect(c, sx, 51.6, sx + 5, 55, '#5a4632')
        rect(c, sx, 51.6, sx + 5, 52.6, '#7e6448')
    c.line([(3, 51.4), (169, 51.4)], 1.4, '#5c666c')
    c.line([(3, 50.9), (169, 50.9)], .6, '#c0cace')
    # Bogies under the skirts.
    for bx in (30, 44, 126, 140):
        c.disc(bx, 47, 4.4, '#141618')
        c.disc(bx, 47, 3.2, '#565e64')
        c.disc(bx - .3, 46.6, 1.3, '#a8b2b8')
    for bx in (37, 133):
        rect(c, bx - 11, 44, bx + 11, 46.4, '#23282c')
    rect(c, 54, 44, 116, 48.6, '#22272b')
    for k in range(6):
        rect(c, 57 + k * 10, 45, 64 + k * 10, 47.6, '#3c444a')
    # Roof gear and pantograph.
    for ax, w in ((36, 22), (104, 30)):
        c.poly([(ax, 15), (ax + 2, 11.6), (ax + w - 2, 11.6), (ax + w, 15)], hexc('#7c868a'))
        c.line([(ax + 2, 11.8), (ax + w - 2, 11.8)], .8, '#b4bec2')
    c.line([(76, 14), (90, 14)], 1.6, '#3a4248')
    c.line([(88, 13.4), (74, 8.4), (86, 3.4)], 1.4, '#23282c')
    c.line([(86, 13.4), (76.4, 8.6)], .6, '#8a949a')
    c.line([(78, 3.2), (94, 3.2)], 1.5, '#c03a30')
    c.line([(76, 4), (78, 3.2)], 1, '#23282c')
    c.line([(94, 3.2), (96, 4)], 1, '#23282c')
    # Shell: noses raked at both ends.
    shell = [(4, 45), (3.4, 38)] + curve((4, 34), (10, 17), (22, 14.6)) + curve((150, 14.6), (162, 17), (168, 34)) + [(168.6, 38), (168, 45)]
    c.poly(shell, hexc(body[1]))
    c.poly([(20, 15), (152, 15), (158, 18.4), (14, 18.4)], hexc(body[3]))
    c.poly([(3.6, 37), (168.4, 37), (168, 45), (4, 45)], hexc(grn[1]))
    c.poly([(3.6, 37), (168.4, 37), (168.4, 38.4), (3.6, 38.4)], hexc(grn[2]))
    c.poly([(4, 42.8), (168, 42.8), (168, 45), (4, 45)], hexc(grn[0]))
    c.line([(5, 36), (167, 36)], 1., '#e4b030')
    # Masks and screens.
    for m in (1, -1):
        def x(v):
            return v if m > 0 else 172 - v
        c.poly([(x(4.6), 35.4), (x(8), 26), (x(15), 17.4), (x(23), 17), (x(27), 20), (x(22), 35.4)], hexc('#14181c'))
        c.poly([(x(8.2), 30), (x(10.4), 25), (x(16), 19), (x(19), 19), (x(15), 30)], hexc('#33505c'))
        c.poly([(x(10.8), 27), (x(16), 20), (x(17.4), 20), (x(13), 28)], hexc('#86aeb8'))
        c.poly([(x(18), 30), (x(21), 20), (x(25), 20.4), (x(21.6), 30)], hexc('#33505c'))
        c.poly([(x(4.4), 38.6), (x(9), 38), (x(9), 40.4), (x(4), 41)], hexc('#fff4c4' if m > 0 else '#d43430'))
    # Window band with doors in the livery's yellow.
    band = [(29, 21), (143, 21), (143, 33.4), (29, 33.4)]
    c.poly(band, hexc('#14181c'))
    for k in range(9):
        if k in (2, 6):
            continue
        q = qsub(band, .01 + k / 9, .08, .1 + k / 9, .92)
        c.poly(q, hexc('#33505c'))
        c.poly([qpt(q, .5, 0), qpt(q, .8, 0), qpt(q, .5, 1), qpt(q, .2, 1)], hexc('#5e8894'))
        if k in (0, 3, 4, 7):
            hx = qpt(q, .5, 0)[0] + r.uniform(-2, 2)
            c.blob(hx, 29.4, 1.8, 2.3, 0, ('#7a4e34', '#c08a66', '#dcaa82'))
            rect(c, hx - 2.6, 31.4, hx + 2.6, 33, r.choice(('#8c3c3c', '#3c5a8c', '#b88c3c')))
    for k in (2, 6):
        dxx = 29 + 114 * k / 9
        rect(c, dxx, 19, dxx + 12.6, 43.6, '#8c6a12')
        rect(c, dxx + .8, 19.8, dxx + 11.8, 43, '#e8b838')
        for a in (1.8, 7):
            rect(c, dxx + a, 21.4, dxx + a + 4, 34, '#1c2a30')
            rect(c, dxx + a + .5, 22, dxx + a + 2, 33, '#6c949e')
        c.line([(dxx + 6.3, 19.8), (dxx + 6.3, 43)], .7, '#8c6a12')
    return finish(c, 'vinschger-bahn')


def cyber_mower():
    """Elon Maus's Cyber-Mäher MK-VI: a folded-steel wedge with a scanner visor and a rack of blades."""
    c = Canvas(108, 70)
    r = random.Random(4209)
    ground = 64
    steel = ('#323a42', '#5c6872', '#8e9aa4', '#c4d0d8')
    dx, dy = -22, -8

    def far(p, t=1.):
        return (p[0] + dx * t, p[1] + dy * t)

    c.blob(55, ground - 1, 50, 4.8, 0, GROUND_SHADOW, shift=.02)
    lug_tyre(c, 86 + dx, ground - 11 + dy * .5, 9.4, '#7a2c38', r, far=True)
    lug_tyre(c, 45 + dx * .9, ground - 11 + dy * .5, 9.4, '#7a2c38', r, far=True)
    c.poly([(30, 50), (102, 50), (98, 58), (34, 58)], hexc('#101214'))
    # Blade rack slung under the nose.
    a, b = (7, 47), (31, 55.6)
    c.line([a, b], 3, '#23282c')
    for k in range(6):
        x = a[0] + (b[0] - a[0]) * (k + .5) / 6
        y = a[1] + (b[1] - a[1]) * (k + .5) / 6
        c.poly([(x - 2.4, y), (x + 2.4, y + .8), (x - 2, y + 7.4)], hexc('#aab6be'))
        c.poly([(x - 2.4, y), (x - .8, y + .2), (x - 2, y + 7.4)], hexc('#eef6fa'))
    # Rear deck with solar cells, the raked face, the side.
    apex, nose, tail = (58, 17), (29, 42), (103, 31)
    deck = [far(apex), far(tail), tail, apex]
    c.poly(deck, hexc(steel[2]))
    cells = qsub(deck, .12, .14, .9, .86)
    c.poly(cells, hexc('#14202e'))
    for i in range(5):
        for j in range(2):
            c.poly(qsub(cells, i / 5 + .02, j / 2 + .06, (i + 1) / 5 - .02, (j + 1) / 2 - .05), hexc('#2c4c74' if (i + j) % 2 else '#3a6290'))
    face = [far(apex), apex, nose, far(nose)]
    c.poly(face, hexc(steel[3]))
    c.poly(qsub(face, .5, 0, 1, 1), hexc(mix(steel[3], steel[2], .45)))
    side = [apex, tail, (102, 50), (96, 54), (33, 54), (30, 51), nose]
    c.poly(side, hexc(steel[1]))
    c.poly([nose, (103, 41), (102, 50), (96, 54), (33, 54), (30, 51)], hexc(steel[0]))
    c.line([nose, (103, 40.6)], 1, steel[2])
    c.line([apex, tail], .9, '#e4eef4')
    c.line([apex, nose], .9, '#ffffff')
    for _ in range(40):
        gx, gy = r.uniform(50, 98), r.uniform(28, 40)
        if gy > 17 + (gx - 58) * .33 + 2:
            c.line([(gx, gy), (gx + r.uniform(2, 5), gy)], .4, r.choice(('#74808a', '#48525a')))
    c.poly([(52, 27.6), (60, 20.6), (76, 26.4), (76, 33), (52, 35)], hexc('#12161a'))
    c.poly([(60, 22.6), (66, 24.8), (60, 33.4), (55, 33.8), (54, 28.4)], hexc('#2c3c46'))
    c.line([(80, 29.6), (80, 40)], .6, steel[0])
    # Hazard stripes on the sill.
    for k in range(3):
        c.poly([(60 + k * 5, 50), (62.6 + k * 5, 50), (60.6 + k * 5, 54), (58 + k * 5, 54)], hexc('#e0ac2c'))
    # Visor: one red eye that sweeps.
    visor = qsub(face, .06, .34, .94, .68)
    c.poly(visor, hexc('#0e1114'))
    c.poly(qsub(visor, .06, .4, .94, .66), hexc('#b01c34'))
    c.poly(qsub(visor, .3, .42, .7, .62), hexc('#ff5468'))
    c.poly(qsub(visor, .42, .44, .58, .6), hexc('#ffe0e0'))
    c.line([qpt(face, .02, .9), qpt(face, .98, .9)], .9, steel[1])
    low = [far(nose), nose, (31, 53), (10, 45)]
    c.poly(low, hexc(steel[2]))
    c.poly(qsub(low, 0, .55, 1, 1), hexc(steel[1]))
    for u in (.12, .8):
        c.poly(qsub(low, u, .12, u + .12, .44), hexc('#8cf0ff'))
    # Shield emitter.
    c.line([(47, 13), (47, 6)], 1.8, '#2c343a')
    c.line([(46.6, 13), (46.6, 6)], .6, '#aab6be')
    ring(c, 47, 8.4, 3.4, .8, '#5c6872', 18)
    c.disc(47, 4.6, 2.8, '#3aa8bc')
    c.disc(46.6, 4.2, 1.7, '#a4f0f8')
    for wx in (45, 87):
        c.poly([(wx - 13, 54), (wx - 9, 43), (wx + 9, 43), (wx + 13, 54)], hexc('#14181c'))
        c.line([(wx - 13, 54), (wx - 9, 43), (wx + 9, 43), (wx + 13, 54)], .9, steel[2])
        lug_tyre(c, wx, ground - 10, 10.4, '#c03a4c', r)
    grass_fringe(c, 8, 102, ground + 1, 22, r)
    return finish(c, 'cyber-mower')


# ==============================================================================
# 2. LANDMARKS & ARCHITECTURE (3/4 oblique, plaster/shingles/planks/masonry!)
# ==============================================================================

def bozen_museum():
    """Historic 3/4 Bozner Laubengasse townhouse housing the Ötzi Archeology Museum."""
    c = Canvas(146, 124)
    r = random.Random(4101)
    ground, eave = 117, 48
    x0, x1 = 12, 104
    dx, dy = 30, -15
    slope = dy / dx
    c.blob(72, ground, 66, 5.5, 0, GROUND_SHADOW, shift=.02)
    # 3/4 plastered side & front walls (using make_landmarks plaster()!)
    side = [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, ground + dy), (x1, ground)]
    plaster(c, side, PLASTER_OCHRE_SIDE, 150, r)
    front = [(x0, eave), (x1, eave), (x1, ground), (x0, ground)]
    plaster(c, front, PLASTER_OCHRE, 240, r)
    # Stone plinth & corner quoins
    rect(c, x0, ground - 7, x1, ground, '#6c685e')
    c.poly([(x1, ground - 7), (x1 + dx, ground - 7 + dy), (x1 + dx, ground + dy), (x1, ground)], hexc('#524e46'))
    for k in range(6):
        y = ground - 12 - k * 10
        w = 6 if k % 2 else 4
        rect(c, x0, y - 7, x0 + w, y, '#a49880')
        rect(c, x1 - w, y - 7, x1, y, '#8a7e68')
    # 3 vaulted Bozner Lauben medieval stone arcades along ground floor
    for ax in (28, 58, 88):
        c.poly(gothic(ax, ground, 21, 32), hexc('#787062'))
        c.poly(gothic(ax, ground, 17, 29), hexc('#221c16'))
        c.poly(gothic(ax, ground, 14.4, 26), hexc('#7a4c20'))
        c.poly(gothic(ax, ground - 1, 11, 21), hexc('#e09c3c'))
        c.poly(gothic(ax, ground - 5, 6.4, 13), hexc('#ffd880'))
        if ax == 58:  # the way in
            rect(c, ax - 4, ground - 14, ax + 4, ground, '#5a3416')
            rect(c, ax - 3.2, ground - 13, ax - .4, ground - 1, '#8a5a2c')
            rect(c, ax + .4, ground - 13, ax + 3.2, ground - 1, '#8a5a2c')
            c.disc(ax - 1, ground - 6.4, .7, '#ffe08c')
            c.disc(ax + 1, ground - 6.4, .7, '#ffe08c')
        else:  # shelves under the arches
            for k, sy in enumerate((ground - 6, ground - 13)):
                rect(c, ax - 6 + k, sy, ax + 6 - k, sy + 1.2, '#5a3416')
                for b in range(4 - k):
                    c.disc(ax - 4 + k * 1.4 + b * 2.7, sy - 1.5, 1.4, ('#c83c30', '#e0b030', '#6a9c3c', '#a85c98')[(b + k + ax) % 4])
    # Upper-floor shuttered timber windows + glowing Ötzi glacier display vitrine!
    window(c, 26, 62, 12, 14, lit=True, shutters=('#2a4d30', '#44784c'))
    window(c, 90, 62, 12, 14, lit=True, shutters=('#2a4d30', '#44784c'))
    rect(c, 43, 52, 75, 74, '#3a2a1c')
    rect(c, 44.4, 53.4, 73.6, 72.6, '#2c6c8c')
    c.poly([(44.4, 53.4), (73.6, 53.4), (73.6, 57), (68, 60), (62, 56.4), (55, 61), (49, 57), (44.4, 60)], hexc('#d8f2fa'))
    c.poly([(44.4, 72.6), (44.4, 68), (52, 66), (62, 69), (73.6, 66), (73.6, 72.6)], hexc('#e8f8fc'))
    # The man from the ice: bearskin cap, grass cape, axe.
    c.poly([(55, 71), (56, 62.6), (62, 62.6), (63, 71)], hexc('#8a6a34'))
    for k in range(4):
        c.line([(56 + k * 2, 63), (55.4 + k * 2.4, 70.4)], .7, '#d8b468')
    c.blob(59, 60.4, 2.3, 2.6, 0, ('#7a4428', '#b87850', '#dca078'))
    c.poly([(56, 60), (56.6, 56.8), (61.4, 56.8), (62, 60), (59, 58.8)], hexc('#3c2414'))
    c.line([(65.6, 71), (66.6, 59.4)], 1.1, '#6e4020')
    c.poly([(64.6, 58.4), (69.4, 57.6), (69.4, 60.8), (66, 60.6)], hexc('#e88c3c'))
    c.poly([(46, 54), (49, 54), (45.6, 64), (44.4, 64)], hexc('#8cc8dc'))
    for bx, col in ((41, '#b8302c'), (77, '#b8302c')):  # banners
        rect(c, bx - 1.6, 52, bx + 1.6, 70, col)
        rect(c, bx - 1.6, 52, bx - .6, 70, '#e0605a')
        c.poly([(bx - 1.6, 70), (bx, 68.4), (bx + 1.6, 70), (bx + 1.6, 72), (bx, 70.4), (bx - 1.6, 72)], hexc(col))
        rect(c, bx - 1, 56, bx + 1, 58, '#f4ecd8')
    # Side wall small shuttered window (sheared into 3/4!)
    c.poly(shear([(x1 + 10, 66), (x1 + 20, 66), (x1 + 20, 78), (x1 + 10, 78)], x1, slope), hexc('#24262e'))
    c.poly(shear([(x1 + 11.5, 67.5), (x1 + 18.5, 67.5), (x1 + 18.5, 76.5), (x1 + 11.5, 76.5)], x1, slope), hexc('#d8a64c'))
    # Steep terracotta shingled roof + eave shadow + brick chimney
    c.poly([(x0 - 3, eave + 1), (x1 + 3, eave + 1), (x1 + 3, eave + 5), (x0 - 3, eave + 5)], hexc('#362418'))
    roof_f = [(x0 - 4, eave + 1), (x1 + 4, eave + 1), (x1 + 4 + dx * .55, 14), (x0 + dx * .55, 14)]
    shingles(c, roof_f, 7, 13, TILE_RED, r, moss=.08)
    roof_s = [(x1 + 4, eave + 1), (x1 + dx + 4, eave + dy + 1), (x1 + 4 + dx * .55, 14)]
    c.poly(roof_s, hexc('#461d14'))
    rect(c, 84, 8, 94, 24, '#7a5244')
    rect(c, 83, 7, 95, 10, '#5a3a2e')
    grass_fringe(c, 8, 138, ground + 1, 24, r)
    return finish(c, 'bozen-museum')


def walther_park():
    """The Walther-Maus-Park: two glazed shop floors in a stone frame, trees on the roof, gold mouse
    ears over the revolving door and sale signs in every window."""
    c = Canvas(142, 114)
    r = random.Random(4102)
    ground, top = 107, 28
    x0, x1 = 10, 104
    dx, dy = 28, -14
    c.blob(70, ground, 64, 5, 0, GROUND_SHADOW, shift=.02)
    stone_l, stone_m, stone_d = '#f0e8d6', '#d2c8b2', '#968c78'
    side = [(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)]
    c.poly(side, hexc('#857b69'))
    # Side: tall slot windows between stone fins.
    for k in range(4):
        q = qsub(side, .08 + k * .23, .12, .08 + k * .23 + .14, .92)
        c.poly(q, hexc('#1a2830'))
        c.poly(qsub(q, .1, .02, .9, .46), hexc('#30505c'))
        c.poly(qsub(q, .1, .54, .9, .98), hexc('#b8843c'))
        c.line([qpt(side, .06 + k * .23, 0), qpt(side, .06 + k * .23, 1)], 1.2, '#a89e8a')
    # Roof garden.
    c.poly([(x0 - 2, top - 2), (x1 + 2, top - 2), (x1 + dx + 2, top + dy - 2), (x0 + dx - 2, top + dy - 2)], hexc('#4e6a2c'))
    dabs(c, 72, top - 9, 44, 4.4, 90, ('#34501e', '#567a2e', '#86a846'), r)
    for tx, ty, s in ((44, 16, 5.6), (62, 12, 6.6), (84, 15, 5.4), (104, 11, 6.4), (120, 13, 5)):
        c.line([(tx, ty + 8), (tx, ty)], 1.4, '#5a3c20')
        c.blob(tx, ty, s, s * .9, 0, ('#24421c', '#40682c', '#6c963e'), shift=.2)
        dabs(c, tx, ty, s * .8, s * .7, 16, ('#2e5222', '#4e7a32', '#86ac48', '#b0c860'), r, length=1.4)
    rect(c, x0, top, x1, ground, stone_m)
    # Two glazed floors.
    shops = (('#e8b45c', '#ffe2a0'), ('#7ec0c8', '#d4f0ee'), ('#e8b45c', '#ffe2a0'), ('#d88ca0', '#f8d4d8'))
    for f, (ya, yb) in enumerate(((top + 13, 66), (71, ground - 2))):
        for k in range(4):
            xa = x0 + 5 + k * 21.6
            xb = xa + 19.4
            if f == 1 and k in (1, 2):
                continue
            wall, glow = shops[(k + f * 2) % 4]
            rect(c, xa, ya, xb, yb, '#1c2a32')
            rect(c, xa + 1, ya + 1, xb - 1, yb, wall)
            rect(c, xa + 1, ya + 1, xb - 1, ya + 4, glow)
            for lx in (xa + 4, xa + 10, xa + 16):
                c.disc(lx, ya + 2.4, 1.1, '#fffce8')
            # Dummies and shelves behind the glass.
            for i, mx in enumerate((xa + 5, xa + 14)):
                if (k + f) % 2:
                    col = ('#8c3040', '#30507c', '#4c7040')[(k + i) % 3]
                    c.disc(mx, yb - 15, 1.7, '#4a4038')
                    c.poly([(mx - 2.8, yb - 12.6), (mx + 2.8, yb - 12.6), (mx + 1.8, yb - 7), (mx + 3, yb - 1), (mx - 3, yb - 1), (mx - 1.8, yb - 7)], hexc(col))
                else:
                    for sy in (yb - 13, yb - 7, yb - 1.4):
                        rect(c, mx - 3.8, sy, mx + 3.8, sy + 1.2, '#6a4a28')
                        for b in range(3):
                            rect(c, mx - 3.2 + b * 2.4, sy - 3.4, mx - 1.4 + b * 2.4, sy, r.choice(('#b83c34', '#3c78a0', '#e8d8a8', '#5a8c48')))
            c.poly([(xa + 11, ya + 1), (xa + 14.6, ya + 1), (xa + 6.6, yb), (xa + 3, yb)], hexc(mix(wall, '#ffffff', .38)))
            if (k + f) % 2 == 0:
                c.poly([(xa + 7, ya + 7), (xa + 17, ya + 5.6), (xa + 17.4, ya + 10.4), (xa + 7.4, ya + 11.8)], hexc('#c22c2c'))
                c.line([(xa + 9, ya + 9), (xa + 15.4, ya + 8.1)], 1.2, '#fff4e4')
        rect(c, x0, yb, x1, yb + 4.4, stone_l)
        rect(c, x0, yb + 3.6, x1, yb + 5, stone_d)
    # Entrance: revolving door under a canopy.
    xm = (x0 + x1) / 2
    rect(c, xm - 19, 74, xm + 19, ground, '#1c2a32')
    rect(c, xm - 17.6, 76, xm + 17.6, ground, '#f0c064')
    rect(c, xm - 17.6, 76, xm + 17.6, 81, '#fff0b8')
    c.blob(xm, 80, 11, 3, 0, ('#8a949a', '#c4ccd0', '#eef2f4'), shift=.1)
    rect(c, xm - 11, 80, xm + 11, ground, '#38586a')
    for u, col in ((-7, '#6c98a8'), (-1, '#a4ccd4'), (5, '#6c98a8')):
        rect(c, xm + u - 2.4, 82, xm + u + 2.4, ground - 1, col)
    c.line([(xm + 1.8, 81), (xm + 1.8, ground)], 1.1, '#c4ccd0')
    c.line([(xm - 6, 92), (xm + 8, 92)], .9, '#e8b83c')
    c.poly([(xm - 23, 71), (xm + 23, 71), (xm + 25, 76), (xm - 25, 76)], hexc('#2c343a'))
    c.line([(xm - 24.6, 75.6), (xm + 24.6, 75.6)], 1, '#e8b83c')
    for px in (x0, x1 - 4):
        rect(c, px, top, px + 4, ground, stone_l if px == x0 else stone_m)
        rect(c, px + 3.2, top, px + 4, ground, stone_d)
        for y in range(top + 12, ground, 11):
            c.line([(px, y), (px + 4, y)], .6, stone_d)
    # Parapet with the glowing sign.
    rect(c, x0 - 2, top - 2, x1 + 2, top + 9, stone_l)
    rect(c, x0 - 2, top + 8, x1 + 2, top + 10, stone_d)
    c.poly([(x1 + 2, top - 2), (x1 + dx + 2, top + dy - 2), (x1 + dx + 2, top + dy + 9), (x1 + 2, top + 9)], hexc('#9c927e'))
    gold = ('#8a6014', '#e0aa30', '#ffe894')
    for ex in (-5.6, 5.6):
        c.blob(xm + ex, top - 1.4, 4.2, 4.2, 0, gold, shift=.16)
        c.disc(xm + ex, top - 1.2, 1.9, '#c07c78')
    c.blob(xm, top + 4, 6.4, 5.4, 0, gold, shift=.18)
    for ex in (-2.2, 2.2):
        c.disc(xm + ex, top + 3, .9, '#2a1c0c')
    c.disc(xm, top + 6, 1, '#7a2c30')
    for xa, n in ((x0 + 5, 5), (xm + 14, 5)):
        for i in range(n):
            rect(c, xa + i * 5, top + 1.4, xa + 3.4 + i * 5, top + 6.4, '#a87c24')
            rect(c, xa + i * 5, top + 1.4, xa + 2.8 + i * 5, top + 2.8, '#ecc050')
    # Planters.
    for px in (x0 + 10, x1 - 10):
        rect(c, px - 5, ground - 5, px + 5, ground + 1, '#5e6468')
        rect(c, px - 5, ground - 5, px + 5, ground - 3.8, '#9aa2a6')
        c.blob(px, ground - 8.4, 5.4, 4.6, 0, ('#24421c', '#40682c', '#74a044'), shift=.2)
    grass_fringe(c, 8, 134, ground + 1.6, 16, r)
    return finish(c, 'walther-park')


def zeltfest():
    """The Musikkapelle's tent: striped canvas with a scalloped edge, a band stand with tuba and drum,
    beer benches laid with check cloths, lamps along the eave."""
    c = Canvas(168, 108)
    r = random.Random(4103)
    ground, eave = 101, 50
    x0, x1 = 12, 132
    dx, dy = 22, -11
    c.blob(84, ground, 78, 5.6, 0, GROUND_SHADOW, shift=.02)
    # Back wall in lamplight, plank floor.
    rect(c, x0 + 3, eave, x1 - 2, ground, '#7a4c22')
    for i in range(12):
        rect(c, x0 + 4 + i * 9.6, eave, x0 + 12.4 + i * 9.6, ground - 14, '#c88c3c' if i % 2 else '#d89e4a')
    for lx in (34, 72, 110):
        for rr, col in ((17, '#e0aa54'), (11, '#eebe66'), (6, '#f8d684')):
            c.blob(lx, 58, rr, rr * .8, 0, (col, col, col), shift=0.)
    planks(c, [(x0 + 8, ground - 14), (x1 - 8, ground - 14), (x1 - 2, ground), (x0 + 3, ground)], 4, LARCH, r, vertical=False)
    # Band stand.
    planks(c, [(50, 82), (96, 82), (96, 90), (50, 90)], 8, LARCH_DARK, r)
    rect(c, 49, 80.6, 97, 82.6, '#c08a50')
    hats = ('#22301e', '#22301e', '#22301e')
    for bx, coat in ((58, '#8c2824'), (73, '#8c2824'), (88, '#8c2824')):
        c.poly([(bx - 4.6, 81), (bx - 3.8, 71), (bx + 3.8, 71), (bx + 4.6, 81)], hexc(coat))
        rect(c, bx - .9, 71, bx + .9, 78, '#f0e8d4')
        c.blob(bx, 67, 2.9, 3.4, 0, ('#8a5a3e', '#d29a74', '#f0c49a'))
        c.line([(bx - 4.6, 64.8), (bx + 4.6, 64.8)], 1.3, hats[0])
        c.poly([(bx - 2.8, 64.4), (bx - 2, 61), (bx + 2, 61), (bx + 2.8, 64.4)], hexc('#34482c'))
        c.line([(bx + 2, 62.4), (bx + 4, 58.8)], .9, '#f4f0e4')
    brass = ('#7a5010', '#d09a2c', '#ffe08a')
    c.blob(62, 75, 5, 3.8, 0, brass, shift=.2)
    c.line([(64.4, 74), (65.4, 66)], 2.2, '#d09a2c')
    c.blob(65.8, 64.6, 4.2, 2.3, .15, ('#7a5010', '#ffe08a', '#6a4410'), shift=.0)
    c.disc(73, 77, 5.2, '#7c2220')
    c.disc(73, 77, 4.3, '#f4ecd8')
    c.disc(73, 77, 1.4, '#a62e28')
    c.line([(86, 69.4), (95.4, 73)], 1.4, '#ffe08a')
    c.blob(96.4, 73.4, 1.6, 2.8, .3, brass, shift=.1)
    # Tables in front, one each side, with mugs and pretzels.
    for bx in (20, 100):
        for lx in (bx + 3, bx + 23):
            c.line([(lx - 2, ground - .5), (lx + 2, 87)], 1.5, '#4c2e16')
            c.line([(lx + 2, ground - .5), (lx - 2, 87)], 1.5, '#6e4523')
        rect(c, bx - 1, 83, bx + 27, 88, '#f0e8d8')
        for i in range(10):
            for j in range(2):
                if (i + j) % 2:
                    rect(c, bx - 1 + i * 2.8, 83 + j * 2.5, bx + 1.8 + i * 2.8, 85.5 + j * 2.5, '#4a74a8')
        planks(c, [(bx - 3, 93), (bx + 29, 93), (bx + 29, 95.6), (bx - 3, 95.6)], 1, LARCH, r, vertical=False)
        for mx in (bx + 4, bx + 13, bx + 22):
            rect(c, mx - 1.8, 78, mx + 1.8, 83, '#e0a02c')
            rect(c, mx - 1.8, 78, mx - .8, 83, '#ffd878')
            c.blob(mx, 77.6, 2.4, 1.3, 0, ('#d8d0bc', '#fffaf0', '#ffffff'))
            c.line([(mx + 2, 79), (mx + 3.4, 80), (mx + 2, 82)], .7, '#f0dca0')
    # Side wall of canvas with a lit seam.
    c.poly([(x1 - 2, eave), (x1 + dx - 2, eave + dy), (x1 + dx - 2, ground + dy), (x1 - 2, ground)], hexc('#8a7c68'))
    for u in (.25, .5, .75):
        xx = x1 - 2 + dx * u
        c.line([(xx, eave + dy * u), (xx, ground + dy * u)], 1.4, '#6c604e')
        c.line([(xx - 1.4, eave + dy * u), (xx - 1.4, ground + dy * u)], .8, '#a89a82')
    for px in (x0 + 3, x1 - 2):
        pole(c, px, eave, px, ground, 3.6, LARCH, r)
    # Roof, ridge parallel to the front; stripes sag a little towards the eave.
    rl, rr_, ry = x0 + 12 + dx * .5, x1 - 10 + dx * .5, 14
    n = 12
    for i in range(n):
        def at(k, v):
            a = (rl + (rr_ - rl) * k / n, ry)
            b = (x0 - 5 + (x1 + 8 - x0) * k / n, eave + 1)
            return (a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v + math.sin(v * math.pi) * 2.2)
        red = i % 2 == 0
        cols = ('#c8403a', '#a82c28', '#7e1e1c') if red else ('#fff6e2', '#ece0c6', '#c0b296')
        vs = (0, .3, .8, 1)
        for j in range(3):
            c.poly([at(i, vs[j]), at(i + 1, vs[j]), at(i + 1, vs[j + 1]), at(i, vs[j + 1])], hexc(cols[j]))
        a, b = at(i, 1), at(i + 1, 1)
        m = (a[0] + b[0]) / 2
        c.poly([a, b] + curve((b[0], b[1] + 2), (m, b[1] + 8), (a[0], a[1] + 2)), hexc(cols[1]))
        c.line(curve((a[0], a[1] + 2), (m, b[1] + 8), (b[0], b[1] + 2)), .8, '#e0b040')
    c.poly([(rr_, ry), (x1 + 3, eave + 1), (x1 + dx + 2, eave + dy + 1)], hexc('#6a1a1a'))
    c.poly([(rr_, ry), (x1 + 10, eave - 2.4), (x1 + 16, eave - 5.4)], hexc('#a89a82'))
    c.line([(rl, ry), (rr_, ry)], 1.4, '#e8dcc0')
    # Lamps on a slack wire.
    wire = [(x0 + 4 + i * 4, eave + 9 + 2.6 * abs(math.sin(i * math.pi / 7))) for i in range(29)]
    c.line(wire, .6, '#2a1c10')
    for i in range(1, 29, 3):
        x, y = wire[i]
        c.disc(x, y + 1.4, 2, '#e89a30')
        c.disc(x, y + 1.2, 1.3, '#fff2b4')
    pole(c, 82, 3, 82, 15, 1.5, LARCH, r)
    c.poly([(83, 3)] + curve((83, 3), (90, 1), (98, 5)) + curve((98, 7.4), (90, 4), (83, 7)), hexc('#f4ecdc'))
    c.poly([(83, 7)] + curve((83, 7), (90, 4.4), (98, 7.4)) + curve((98, 10), (90, 7.4), (83, 11)), hexc('#b8302c'))
    grass_fringe(c, 8, 160, ground + 1, 28, r)
    return finish(c, 'zeltfest')


def glurns_tor():
    """Medieval 3/4 Glurns / Glorenza fortified town gatehouse with plastered walls, quoins & shingles."""
    c = Canvas(136, 126)
    r = random.Random(4104)
    ground, top = 119, 34
    x0, x1 = 14, 96
    dx, dy = 26, -13
    c.blob(68, ground, 60, 5.5, 0, GROUND_SHADOW, shift=.02)
    # 3/4 medieval plastered stone tower walls
    side = [(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)]
    plaster(c, side, PLASTER_SIDE, 150, r)
    front = [(x0, top), (x1, top), (x1, ground), (x0, ground)]
    plaster(c, front, PLASTER_CREAM, 240, r)
    # Dressed stone corner quoins up both front edges
    for j in range(9):
        y = top + 6 + j * 9.5
        for x, w in ((x0 + 3, 6 if j % 2 else 4), (x1 - 3, 4 if j % 2 else 6)):
            c.blob(x, y, w, 3.2, 0, ('#5a564c', '#8e8878', '#bab4a0'), shift=.15)
    # Hipped weathered terracotta shingled roof inside battlements
    roof_f = [(x0 + 4, top), (x1 - 4, top), (x1 - 14 + dx * .4, 10), (x0 + 18 + dx * .4, 10)]
    shingles(c, roof_f, 5, 9, TILE_RED, r, moss=.1)
    c.poly([(x1 - 4, top), (x1 + dx - 6, top + dy), (x1 - 14 + dx * .4, 10)], hexc('#4a1e14'))
    # Stone merlons along parapet
    for mx in range(x0, x1 - 4, 14):
        rect(c, mx, top - 7, mx + 9, top + 1, '#9a9484')
        rect(c, mx, top - 7, mx + 9, top - 5.6, '#c8c2b0')
    # Deeply recessed arched town gate & wooden portcullis tips
    xm = (x0 + x1) / 2
    c.poly(gothic(xm, ground, 32, 46), hexc('#6e685c'))
    c.poly(gothic(xm, ground, 26, 41), hexc('#1e1812'))
    c.poly(gothic(xm, ground, 20, 34), hexc('#5e523a'))
    for tx in range(int(xm - 9), int(xm + 10), 4):
        c.line([(tx, ground - 36), (tx, ground - 26)], 1.2, '#2a1c10')
    # Small shuttered watch slits + Tyrolean red-eagle crest above gate
    for wx in (x0 + 18, x1 - 18):
        rect(c, wx - 2, 50, wx + 2, 62, '#1c1814')
    # The red eagle on its shield.
    c.poly([(xm - 7, 53), (xm + 7, 53), (xm + 7, 62)] + curve((xm + 7, 62), (xm + 5, 68), (xm, 70.4)) + curve((xm, 70.4), (xm - 5, 68), (xm - 7, 62)), hexc('#7a6c50'))
    c.poly([(xm - 6, 54), (xm + 6, 54), (xm + 6, 62)] + curve((xm + 6, 62), (xm + 4, 67), (xm, 69)) + curve((xm, 69), (xm - 4, 67), (xm - 6, 62)), hexc('#f8f2e0'))
    eagle = '#b8241e'
    c.poly([(xm - 1.4, 58), (xm + 1.4, 58), (xm + 1.8, 63), (xm + 2.6, 67), (xm - 2.6, 67), (xm - 1.8, 63)], hexc(eagle))
    c.disc(xm - .4, 57, 1.4, eagle)
    for side_ in (-1, 1):
        c.poly([(xm + side_ * 1, 59.4), (xm + side_ * 3.4, 56), (xm + side_ * 5.2, 57), (xm + side_ * 4.8, 60), (xm + side_ * 4.4, 63), (xm + side_ * 3, 62), (xm + side_ * 2.4, 64)], hexc(eagle))
    grass_fringe(c, 10, 126, ground + 1, 22, r)
    return finish(c, 'glurns-tor')


def biathlon_stand():
    """The Antholz range: five black targets, two already flipped white, mats and rifles below, icicles
    and fresh snow on the shingles."""
    c = Canvas(136, 76)
    r = random.Random(4105)
    ground, eave = 70, 26
    x0, x1 = 10, 114
    dx, dy = 16, -8
    c.blob(68, ground, 64, 4.8, 0, GROUND_SHADOW, shift=.02)
    planks(c, [(x0 + 4, eave), (x1 - 4, eave), (x1 - 4, ground), (x0 + 4, ground)], 17, LARCH_DARK, r)
    planks(c, [(x1 - 4, eave), (x1 + dx - 4, eave + dy), (x1 + dx - 4, ground + dy), (x1 - 4, ground)], 4, LARCH_DARK, r)
    # Target board: white plate, black discs, lane numbers in the colours of the lanes.
    rect(c, 17, 31, 107, 50, '#5c646a')
    rect(c, 18, 32, 106, 49, '#f2f4f2')
    rect(c, 18, 46.6, 106, 49, '#c4ccd0')
    for i in range(5):
        tx = 28 + i * 17
        c.disc(tx, 40, 6.2, '#aab2b6')
        c.disc(tx, 40, 5.6, '#14181c')
        if i in (0, 2):
            c.disc(tx, 40, 4.6, '#ffffff')
            c.disc(tx + .5, 40.6, 3.4, '#e4eaec')
        else:
            c.disc(tx, 40, 2, '#343c42')
            c.disc(tx - 2, 38, 1, '#6a747a')
        rect(c, tx - 2, 47, tx + 2, 49.4, ('#c83030', '#3068b0', '#e0b030', '#38904c', '#c86a28')[i])
    # Shooting mats and two rifles on the rail.
    planks(c, [(x0 + 2, 56), (x1 - 2, 56), (x1 - 2, 61), (x0 + 2, 61)], 2, LARCH, r, vertical=False)
    c.line([(x0 + 2, 56.2), (x1 - 2, 56.2)], .8, '#d8a468')
    for i in range(5):
        tx = 28 + i * 17
        c.poly([(tx - 6, 64), (tx + 6, 64), (tx + 7.4, 69), (tx - 7.4, 69)], hexc(('#7c2424', '#24487c', '#8c6c1c', '#24603a', '#8c481c')[i]))
        c.line([(tx - 6, 64.3), (tx + 6, 64.3)], .8, ('#d05050', '#5088c8', '#e8c050', '#58a870', '#e08848')[i])
    for tx in (45, 79):
        c.line([(tx - 7, 66), (tx - 1, 54.6)], 2.4, '#8a5428')
        c.line([(tx - 7, 65.6), (tx - 4, 60)], 3.2, '#b87840')
        c.line([(tx - 1.6, 55.6), (tx + 3.6, 46)], 1.3, '#1c2226')
        c.line([(tx - 2, 54), (tx + 1, 49)], .6, '#8a96a0')
    for px in (x0 + 4, x1 - 4):
        pole(c, px, eave, px, ground, 3.6, LARCH, r)
    # Roof under snow, thick at the eave, with icicles.
    roof_f = [(x0 + dx - 4, 9), (x1 + dx - 2, 9), (x1 + 2, eave + 2), (x0 - 4, eave + 2)]
    shingles(c, roof_f, 5, 16, TILE_DARK, r, moss=.0)
    top = [(x0 + dx - 5, 8)] + [(x, 7 + r.uniform(-.8, .8)) for x in range(30, 124, 10)] + [(x1 + dx - 1, 8.4)]
    low = [(x, 15 + 3.4 * math.sin(x * .16) + r.uniform(-1, 1)) for x in range(124, 18, -5)]
    c.poly(top + low, hexc('#c0d0dc'))
    c.poly(top + [(x, y - 1.6) for x, y in low], hexc('#f4fafc'))
    edge = [(x, eave + .4 + math.sin(x * .3) * .8) for x in range(int(x0) - 5, int(x1) + 4, 4)]
    c.line([(x, y + 1) for x, y in edge], 3.4, '#a4b8c8')
    c.line(edge, 2.8, '#f4fafc')
    for x in (12, 22, 31, 52, 63, 74, 96, 104):
        h = r.uniform(3, 6)
        c.poly([(x - 1, eave + 2), (x + 1, eave + 2), (x, eave + 2 + h)], hexc('#d4ecf8'))
    dabs(c, 18, ground, 9, 2, 16, ('#a8b8c8', '#dce8f0', '#ffffff'), r, blob=True)
    dabs(c, 122, ground - 4, 9, 2.6, 18, ('#a8b8c8', '#dce8f0', '#ffffff'), r, blob=True)
    grass_fringe(c, 8, 128, ground + 1, 14, r)
    return finish(c, 'biathlon-stand')


def drei_zinnen():
    """The three towers as seen from the north side of the path: evening rose on the west faces, violet
    in the shade, snow on the ledges, a fan of scree and dwarf pines at the foot."""
    c = Canvas(238, 126)
    r = random.Random(4201)
    rose = ('#8a5648', '#d09a80', '#f6d2b0')
    towers = (
        # Kleine Zinne with the Punta Frida leaning on it, the Große, the broad Westliche.
        ([(26, 108), (30, 80), (36, 62), (39, 44), (45, 41), (48, 30), (54, 24), (58, 33), (62, 35), (64, 50), (70, 54), (74, 66), (82, 72), (86, 92), (90, 108)], 60),
        ([(76, 108), (80, 84), (85, 74), (87, 50), (92, 44), (94, 28), (101, 22), (106, 12), (113, 7), (119, 11), (126, 13), (131, 24), (137, 28), (140, 48), (146, 56), (149, 78), (155, 90), (160, 108)], 119),
        ([(146, 108), (150, 88), (156, 78), (158, 56), (163, 50), (165, 36), (172, 31), (179, 24), (186, 27), (192, 25), (198, 36), (203, 40), (205, 58), (211, 68), (213, 88), (218, 108)], 185),
    )
    for pts, cx in (towers[0], towers[2], towers[1]):
        crag(c, pts, 110, rose, r, slab=6.4, cx=cx)

        def cool(l, pts=pts, cx=cx):
            # The east side falls into violet shade, one ragged edge from summit to foot.
            top = min(p[1] for p in pts)
            edge = [(cx + r.uniform(-3, 4) + (y - top) * .05, y) for y in range(int(top) - 2, 112, 7)]
            l.poly(edge + [(cx + 60, 112), (cx + 60, top - 2)], hexc('#4c4662'))
            for i in range(len(edge) - 1):
                (xa, ya), (xb, yb) = edge[i], edge[i + 1]
                x = xa
                while x < cx + 60:
                    w = r.uniform(4, 9)
                    t = r.uniform(0, 1)
                    l.poly([(x, ya), (x + w + .5, ya), (x + w + .5, yb + .4), (x + xb - xa, yb + .4)], hexc(mix('#47435c', '#76708c', t * (.4 + .6 * r.random()))))
                    if r.random() < .5:
                        l.line([(x, ya), (x + w, ya + r.uniform(-.6, .6))], .7, '#918ba4')
                    l.line([(x + w, ya), (x + w, yb)], .6, '#33304a')
                    x += w
        clipped(c, pts, cool)

        def snow(l, pts=pts, cx=cx):
            top = min(p[1] for p in pts)
            for _ in range(9):
                y = r.uniform(top + 8, 98)
                x = cx + r.uniform(-1, 1) * (8 + (y - top) * .28)
                w = r.uniform(3, 7)
                l.poly([(x - w, y), (x + w, y - 1), (x + w * .6, y + 1.3), (x - w * .5, y + 1.8)], hexc('#f4f6f8' if x < cx else '#b4bcd4'))
        clipped(c, pts, snow)
    # Snow gullies between the towers.
    for x, y in ((83, 80), (152, 84)):
        c.poly([(x - 9, 112), (x - 3, y + 8), (x, y), (x + 3, y + 9), (x + 12, 112)], hexc('#e6ecf2'))
        c.poly([(x + 1, y + 4), (x + 3, y + 9), (x + 12, 112), (x + 3, 112), (x + 2, y + 18)], hexc('#aab6cc'))
    # Scree fans.
    foot = [(6, 121), (18, 110), (30, 103), (48, 99), (62, 102), (78, 98), (100, 101), (120, 97), (142, 101), (162, 97), (186, 101), (206, 100), (220, 108), (232, 121), (180, 124), (60, 124)]

    def scree(l):
        l.poly([(0, 90), (238, 90), (238, 126), (0, 126)], hexc('#8c8274'))
        for _ in range(420):
            x, y = r.uniform(4, 234), r.uniform(96, 125)
            t = (y - 96) / 29
            l.blob(x, y, 1 + 2.2 * t * r.random(), .8 + 1.3 * t * r.random(), 0,
                   r.choice((('#5e564c', '#98907e', '#c8bea6'), ('#6a5e54', '#a89a86', '#d8ccb2'), ('#544e4a', '#847c72', '#aea48e'))), shift=.16)
        for x in (30, 58, 108, 128, 176, 200):
            l.line([(x, 97), (x + r.uniform(-8, 8), 118)], 2.4, '#b4a890')
    clipped(c, foot, scree)
    for x, y in ((16, 119), (40, 121), (70, 118), (92, 122), (140, 120), (166, 122), (196, 118), (220, 120)):
        dabs(c, x, y, r.uniform(6, 9), 3, 26, ('#1c3018', '#2e4c24', '#4a6e34', '#6e9446'), r, length=2.4, width=.9)
    return finish(c, 'drei-zinnen')


def kloster_saeben():
    """Kloster Säben over Klausen: white walls and a tower on a cliff, vineyard terraces and the
    pilgrims' path climbing up in bends."""
    c = Canvas(214, 120)
    r = random.Random(4202)
    rock = [(8, 116), (16, 104), (28, 98), (34, 84), (46, 78), (50, 64), (62, 58), (66, 47), (78, 44), (150, 44), (158, 52), (164, 66), (176, 72), (182, 88), (194, 94), (200, 106), (208, 116)]
    crag(c, rock, 118, ('#453c34', '#81725e', '#b8a688'), r, slab=8., cx=118)

    def green(l):
        # Terraces: a dry-stone lip with a row of vines above it.
        for x0, x1, y in ((20, 74, 107), (38, 84, 93), (52, 86, 80), (126, 186, 106), (140, 178, 92)):
            l.poly([(x0, y - 7), (x1, y - 8), (x1 + 2, y), (x0 - 2, y + 1)], hexc('#6a5636'))
            for k in range(int((x1 - x0) / 3.4)):
                l.blob(x0 + 2 + k * 3.4, y + .8, 2, 1.3, 0, MASONRY_TONES[k % 3], shift=.16)
            for k in range(int((x1 - x0) / 5.4)):
                x = x0 + 3 + k * 5.4
                l.line([(x, y - .5), (x, y - 7)], .7, '#3c2814')
                dabs(l, x, y - 5.4, 2.7, 2.6, 12, ('#2c4a1c', '#4c7428', '#7ea23c', '#c4a43c'), r, length=1.6, width=.8)
        for x, y, w in ((96, 58, 10), (152, 60, 8), (176, 82, 9), (30, 102, 8)):
            dabs(l, x, y, w, 3, 18, ('#24401c', '#3e6428', '#6a8e3a'), r)
    clipped(c, [(8, 116), (16, 100), (34, 80), (62, 54), (156, 48), (182, 82), (208, 116)], green)
    # The path in bends.
    path = [(104, 117), (120, 108), (96, 97), (118, 86), (98, 74), (112, 63), (104, 52)]
    c.line(path, 4.4, '#5e4c34')
    c.line([(x, y - .4) for x, y in path], 3, '#cdb68a')
    for x, y in ((120, 107), (96, 96), (118, 85)):  # wayside shrines at the bends
        rect(c, x - 1.6, y - 8, x + 1.6, y - 1, '#ece4d0')
        c.poly([(x - 2.6, y - 7.6), (x, y - 11), (x + 2.6, y - 7.6)], hexc('#8c3c26'))
        rect(c, x - .7, y - 6.4, x + .7, y - 4, '#3c5a8c')
    # Ring wall on the cliff edge.
    masonry_quad(c, [(66, 42), (158, 42), (158, 50), (66, 50)], 3, 22, r)
    for x in range(67, 158, 7):
        rect(c, x, 39.6, x + 4, 43, '#a8a08c')
        rect(c, x, 39.6, x + 4, 40.8, '#d4ccb4')
    # Convent wing, church with choir, tower.
    plaster(c, [(72, 27), (112, 27), (112, 42), (72, 42)], PLASTER_CREAM, 50, r)
    shingles(c, [(76, 17), (113, 17), (114, 28), (70, 28)], 3, 9, TILE_RED, r, moss=.05)
    for wx in (76, 84, 92, 100):
        rect(c, wx - .6, 30.4, wx + 4, 36.6, '#a89c84')
        rect(c, wx, 31, wx + 3.4, 36, '#2a2622')
        rect(c, wx, 31, wx + 3.4, 33.2, '#e8a83c' if wx in (84, 100) else '#4c5a62')
    plaster(c, [(124, 22), (146, 22), (146, 42), (124, 42)], PLASTER_CREAM, 40, r)
    plaster(c, [(146, 22), (154, 25), (154, 42), (146, 42)], PLASTER_SIDE, 20, r)
    shingles(c, [(128, 10), (143, 10), (148, 23), (122, 23)], 4, 6, TILE_RED, r, moss=.05)
    c.poly([(143, 10), (148, 23), (155, 26)], hexc('#5e2518'))
    for wx in (130, 139):
        c.poly(gothic(wx, 38, 4.6, 12), hexc('#a89c84'))
        c.poly(gothic(wx, 37.6, 3.4, 10.6), hexc('#28303c'))
    plaster(c, [(110, 14), (122, 14), (122, 42), (110, 42)], PLASTER_CREAM, 24, r)
    rect(c, 119.4, 14, 122, 42, '#a89c84')
    c.poly([(108.4, 14.6), (116, 1.6), (123.6, 14.6)], hexc('#8c3c26'))
    c.poly([(108.4, 14.6), (116, 1.6), (114, 14.6)], hexc('#c0603c'))
    c.poly([(119, 14.6), (116, 1.6), (123.6, 14.6)], hexc('#5e2518'))
    for wx in (113.4, 118.2):
        c.poly(gothic(wx, 23.4, 2.8, 6.6), hexc('#201c1a'))
    c.disc(115.8, 29, 2.8, '#6a5c40')
    c.disc(115.8, 29, 2.1, '#f4ecd4')
    c.line([(115.8, 27.4), (115.8, 29), (117, 29.6)], .5, '#1c1814')
    for cx, cy, h in ((64, 48, 9), (159, 52, 8.5), (167, 66, 8), (58, 58, 7)):
        c.blob(cx, cy - h * .6, 2.6, h, 0, ('#162a16', '#284824', '#467038'), shift=.18)
    grass_fringe(c, 10, 204, 117, 40, r)
    return finish(c, 'kloster-saeben')


def villa_sonnenschein():
    """3/4 Vinschgau Villa Sonnenschein hedgehog sanctuary: fine dry-stone masonry, larch pergola & shingles."""
    c = Canvas(172, 122)
    r = random.Random(4203)
    ground, eave = 115, 58
    x0, x1 = 14, 126
    dx, dy = 28, -14
    c.blob(84, ground, 78, 5.5, 0, GROUND_SHADOW, shift=.02)
    # 3/4 fine-grained Vinschgau dry-stone walls matching powder_tower!
    side = [(x1, eave), (x1 + dx, eave + dy), (x1 + dx, ground + dy), (x1, ground)]
    masonry_quad(c, side, 9, 5, r, shaded=True)
    front = [(x0, eave), (x1, eave), (x1, ground), (x0, ground)]
    masonry_quad(c, front, 9, 14, r, shaded=False)
    # Cozy recessed arched hedgehog sanctuary entrance glowing warmly inside!
    xm = (x0 + x1) / 2
    c.poly(gothic(xm, ground, 30, 38), hexc('#4a443c'))
    c.poly(gothic(xm, ground, 24, 33), hexc('#1e160e'))
    c.poly(gothic(xm, ground, 20, 29), hexc('#8a4c1c'))
    c.poly(gothic(xm, ground - 2, 15, 23), hexc('#e08c2c'))
    c.poly(gothic(xm, ground - 6, 9, 15), hexc('#ffd070'))
    # Someone at home: a small spiny back against the light, leaves for a doormat.
    c.poly([(xm - 6.4, ground - 1)] + curve((xm - 6, ground - 10), (xm + 3, ground - 11), (xm + 4, ground - 3)) + [(xm + 7.4, ground - 1.6), (xm + 4, ground - .6)], hexc('#3a2010'))
    for k in range(7):
        a = math.pi * (1.05 + k * .13)
        c.line([(xm - 1.4 + math.cos(a) * 4, ground - 3 + math.sin(a) * 5), (xm - 1.4 + math.cos(a) * 6.4, ground - 3 + math.sin(a) * 7.6)], .8, '#7a4c24')
    for k in range(8):
        leaf(c, xm - 10 + k * 2.8, ground + 1 + (k % 2), 4, 2.2, k * 1.3, (('#7c3a14', '#c06a24', '#eca84c'), ('#7a5a14', '#c09a2c', '#ecd060'))[k % 2])
    # Warm timber shuttered cottage windows flanking the arch
    window(c, 34, 80, 13, 14, lit=True, shutters=('#2e4a28', '#4c743e'))
    window(c, 106, 80, 13, 14, lit=True, shutters=('#2e4a28', '#4c743e'))
    # Gable woodwork & rustic larch veranda posts
    gable_planks(c, xm, 24, x0, x1, eave, 12, LARCH, r)
    for k in range(12):
        a = k / 12 * math.tau
        c.line([(xm + math.cos(a) * 6.4, 45 + math.sin(a) * 6.4), (xm + math.cos(a) * 9.4, 45 + math.sin(a) * 9.4)], 1.5, '#e8b03c')
    c.disc(xm, 45, 5.6, '#8a5a14')
    c.blob(xm, 45, 5, 5, 0, ('#d08c20', '#f4c040', '#fff0a4'), shift=.16)
    c.disc(xm - 1.7, 44.2, .7, '#6a3c0c')
    c.disc(xm + 1.7, 44.2, .7, '#6a3c0c')
    c.line(curve((xm - 2, 46.4), (xm, 48.6), (xm + 2, 46.4)), .7, '#6a3c0c')
    for px in (x0 + 4, x1 - 4):
        pole(c, px, eave, px, ground, 3.0, LARCH, r)
    # Weathered terracotta shingled 3/4 roof + moss & hanging Vernatsch vine leaves!
    roof_f = [(x0 - 6, eave + 2), (xm, 20), (x1 + 6, eave + 2), (x1 + 6, eave + 5), (xm, 24), (x0 - 6, eave + 5)]
    c.poly(roof_f, hexc('#3c1a12'))
    roof_slope = [(xm, 22), (x1 + 6, eave + 2), (x1 + dx + 6, eave + dy + 2), (xm + dx, 22 + dy)]
    shingles(c, roof_slope, 8, 9, TILE_RED, r, moss=.12)
    # Left roof overhang edge
    c.poly([(x0 - 6, eave + 2), (xm, 22), (xm + dx, 22 + dy), (x0 + dx - 6, eave + dy + 2)], hexc('#9e482e'))
    shingles(c, [(x0 - 4, eave + 1), (xm, 22), (xm + dx * .3, 22 + dy * .3), (x0 + dx * .3 - 4, eave + dy * .3)], 6, 6, TILE_RED, r, moss=.1)
    # Climbing Vernatsch vine foliage & tiny purple grapes along front eave
    for vx in range(22, 120, 14):
        dabs(c, vx, eave + 2, 6, 3.2, 8, ('#26441c', '#426a2a', '#68923e'), r)
        if vx % 28 == 22:
            c.blob(vx, eave + 7, 2.4, 3.4, 0, ('#381a44', '#5c2c6e', '#86489c'), shift=.18)
    grass_fringe(c, 8, 158, ground + 1, 28, r)
    return finish(c, 'villa-sonnenschein')


def reschensee_turm():
    """Iconic 3/4 submerged 14th-c. Alt-Graun church bell tower rising from moonlit Reschensee."""
    c = Canvas(116, 156)
    r = random.Random(4204)
    water_y = 136
    x0, x1, top = 36, 70, 48
    dx, dy = 16, -8
    slope = dy / dx
    # Subtle moonlit alpine water ripples around submerged stone plinth
    c.blob(58, water_y + 3, 54, 14, 0, ('#143448', '#1f5470', '#2f7290'), shift=.06)
    # The tower stands on its head in the lake, broken up by the ripples.
    for k in range(9):
        y = water_y + 1 + k * 1.7
        off = math.sin(k * 1.9) * 2.6
        c.line([(x0 + 2 + off, y), (x1 + 12 + off * .6 - k, y)], 1.1, mix('#c8c2a8', '#2f7290', .3 + k * .07))
    for rx, ry, rw in ((22, water_y - 3, 9), (92, water_y - 1, 11), (18, water_y + 5, 8), (96, water_y + 6, 8), (38, water_y + 11, 12), (80, water_y + 11, 10)):
        c.line([(rx - rw, ry), (rx + rw, ry)], .9, '#7cbcd2')
        c.line([(rx - rw * .5, ry + 1), (rx + rw * .7, ry + 1)], .7, '#14384e')
    c.line([(x0 - 5, water_y - .4), (x1 + 2, water_y + .6), (x1 + dx + 5, water_y + dy + 1)], 1.1, '#cfe8ee')
    # 3/4 weathered lime-plaster tower shaft + shaded receding right wall + corner quoins
    side = [(x1, top), (x1 + dx, top + dy), (x1 + dx, water_y + dy), (x1, water_y)]
    plaster(c, side, PLASTER_SIDE, 140, r)
    front = [(x0, top), (x1, top), (x1, water_y), (x0, water_y)]
    plaster(c, front, PLASTER_CREAM, 190, r)
    # Wet dark water-stained masonry band just above water line
    rect(c, x0, water_y - 10, x1, water_y, '#565a56')
    c.poly([(x1, water_y - 10), (x1 + dx, water_y - 10 + dy), (x1 + dx, water_y + dy), (x1, water_y)], hexc('#3c403e'))
    for j in range(9):
        y = top + 6 + j * 9.5
        for x, w in ((x0 + 2.5, 5 if j % 2 else 3.5), (x1 - 2.5, 3.5 if j % 2 else 5)):
            c.blob(x, y, w, 2.8, 0, ('#5c584e', '#8e8878', '#b8b29e'), shift=.14)
    # Gothic double belfry arches (front + sheared side!) with weathered bronze bell silhouette
    for bx in (46, 60):
        c.poly(gothic(bx, 82, 10, 22), hexc('#1a1c20'))
        c.blob(bx, 74, 2.6, 3.4, 0, ('#4a3e28', '#786642', '#a48e5e'), shift=.15)
    c.poly(shear(gothic(x1 + 8, 82, 8, 20), x1, slope), hexc('#14161a'))
    # Historic iron-rimmed tower clock face
    c.disc(53, 98, 7.2, '#4a463e')
    c.disc(53, 98, 5.8, '#e8e2ce')
    c.line([(53, 98), (53, 93.5)], 1.0, '#1e1c18')
    c.line([(53, 98), (56.5, 99.5)], .9, '#1e1c18')
    # Steep 3/4 shingled red Gothic spire + wrought-iron gilt cross
    roof_f = [(x0 - 3, top + 1), (x1 + 3, top + 1), (59, 10)]
    shingles(c, [(x0 - 2, top + 1), (x1 + 2, top + 1), (62, 12), (56, 12)], 7, 6, TILE_RED, r, moss=.06)
    c.poly([(x1 + 2, top + 1), (x1 + dx + 2, top + dy + 1), (59, 10)], hexc('#4a1e14'))
    c.line([(59, 3), (59, 11)], 1.4, '#c89e38')
    c.line([(55.5, 6), (62.5, 6)], 1.3, '#c89e38')
    return finish(c, 'reschensee-turm')


# ==============================================================================
# 3. SMALL & MEDIUM PROPS AT NATIVE 1:1 STUDIO SCALE
# ==============================================================================

def watten_barrel():
    """Buschenschank oak wine barrel matching wine-barrel (28x34) detail scale with Watten cards."""
    c = Canvas(42, 44)
    r = random.Random(4111)
    c.blob(21, 39, 16, 3.0, 0, GROUND_SHADOW, shift=.02)
    staves(c, 21, 14, 39, 13.5, 8, OAK, r, hoops=((21, 1.5), (33, 1.5)), taper=.12)
    c.blob(21, 14, 13.0, 4.4, 0, ('#4e2e16', '#7c4e2a', '#a87446'), shift=.15)
    # Small crisp fanned Salzburger cards, tiny candle & Vernatsch glass
    for cx, cy, ang, sym in ((15, 14.5, -.25, '#a6262c'), (20, 13.5, .05, '#c49022'), (25, 14.5, .3, '#2c6e3c')):
        pts = [(cx + lx * math.cos(ang) - ly * math.sin(ang), cy + lx * math.sin(ang) + ly * math.cos(ang))
               for lx, ly in ((-2.6, -3.6), (2.6, -3.6), (2.6, 3.6), (-2.6, 3.6))]
        c.poly(pts, hexc('#f2ead4'))
        c.disc(cx, cy, 1.2, sym)
    rect(c, 28, 7, 30.5, 13, '#e8dfc6')
    c.blob(29.2, 5.4, 1.4, 2.2, 0, ('#d87424', '#f4b43a', '#fff0a8'), shift=.2)
    c.poly([(10.5, 9), (14, 9), (13.4, 13.2), (11.1, 13.2)], hexc('#7e1e2a'))
    grass_fringe(c, 5, 37, 40, 10, r)
    return finish(c, 'watten-barrel')


def guard_lantern():
    """A wrought-iron yard lamp: scrolled bracket, glazed hood, stone foot."""
    c = Canvas(26, 44)
    r = random.Random(4212)
    c.blob(13, 40.6, 9, 2.2, 0, GROUND_SHADOW, shift=.02)
    stone(c, 13, 39, 6, 3, r, 0)
    iron = ('#161a1e', '#3a444c', '#7e8c96')
    pole(c, 13, 20, 13, 38, 2, iron, r)
    c.disc(13, 24.6, 2, iron[1])
    c.disc(12.6, 24.2, .9, iron[2])
    for side in (-1, 1):
        ring(c, 13 + side * 3, 28.6, 2, .9, iron[1], 18)
    c.poly([(8, 11), (18, 11), (16.4, 21), (9.6, 21)], hexc(iron[0]))
    c.poly([(9.2, 11.8), (16.8, 11.8), (15.6, 20), (10.4, 20)], hexc('#e08c20'))
    c.blob(13, 16, 2.9, 4, 0, ('#f4a82c', '#ffd458', '#fff4b8'), shift=0.)
    c.line([(13, 11.6), (13, 20.6)], .7, iron[0])
    c.line([(9.6, 15), (16.4, 15)], .6, iron[0])
    c.poly([(5.4, 11.6), (10.6, 5.4), (15.4, 5.4), (20.6, 11.6)], hexc(iron[1]))
    c.poly([(5.4, 11.6), (10.6, 5.4), (12.4, 5.4), (9.6, 11.6)], hexc(iron[2]))
    c.line([(5, 11.8), (21, 11.8)], 1, iron[0])
    c.line([(13, 5.4), (13, 2.6)], 1.3, iron[1])
    c.disc(13, 2.4, 1.2, '#c89a34')
    grass_fringe(c, 5, 21, 41.4, 8, r)
    return finish(c, 'guard-lantern')


def cable_box():
    """A junction box with its door ajar: fuses and a green lamp inside, warning sign, armoured cables."""
    c = Canvas(28, 36)
    r = random.Random(4301)
    c.blob(14, 32.4, 11, 2.4, 0, GROUND_SHADOW, shift=.02)
    for pts, w, col, lit in (([(8, 23)] + curve((8, 27), (3, 28), (4, 32.6)), 2.2, '#22262a', '#6a747c'),
                             ([(18, 23)] + curve((18, 28), (24, 27), (23.4, 32.4)), 2.2, '#7a3214', '#e07c3c'),
                             ([(14.4, 23)] + curve((14.4, 27), (15.4, 29), (12.4, 32.8)), 2.2, '#1c4a78', '#5c9cd8')):
        c.line(pts, w, col)
        c.line([(x - .5, y) for x, y in pts], .6, lit)
    c.poly([(21, 7), (25, 4.4), (25, 21.6), (21, 24)], hexc('#46525a'))
    c.poly([(3, 7), (7.4, 3.6), (26, 3.6), (22, 7)], hexc('#d4dee2'))
    c.line([(3, 7.2), (22, 7.2), (26, 3.8)], .8, '#f4fafc')
    rect(c, 4, 7.4, 21, 24, '#8896a0')
    rect(c, 5, 8.4, 20, 23, '#a4b2ba')
    # Door seam, hinge, lock; the fuse window.
    rect(c, 5, 21.6, 20, 23, '#74828c')
    c.line([(5, 8.6), (5, 23)], .7, '#d8e2e6')
    for y in (11, 20):
        rect(c, 3.4, y - 1, 5, y + 1.4, '#4c5860')
    c.poly([(12.4, 9), (6.8, 18.8), (18, 18.8)], hexc('#2a2008'))
    c.poly([(12.4, 10.6), (8.2, 18), (16.6, 18)], hexc('#ffd034'))
    c.line([(13, 11.8), (11.4, 14.6), (13.4, 14.8), (12, 17.4)], 1.1, '#1c1608')
    c.disc(18, 11, 1.5, '#1c4a34')
    c.disc(18, 10.9, 1.1, '#5cf4a4')
    rect(c, 17.4, 15, 19, 18, '#38424a')
    for k in range(3):
        c.line([(7, 20 + k * .9), (11, 20 + k * .9)], .4, '#5c6a74')
    grass_fringe(c, 4, 24, 33.4, 9, r)
    return finish(c, 'cable-box')


def immo_vault():
    """The ImmoMaus safe: bevelled steel, three-spoke wheel, brass hinges and mouse ears on the badge."""
    c = Canvas(44, 44)
    r = random.Random(4210)
    c.blob(22, 39.4, 19, 3.2, 0, GROUND_SHADOW, shift=.02)
    steel = ('#18222a', '#2e404c', '#4a6272', '#7c98a8')
    c.poly([(32, 11), (39, 6.4), (39, 34), (32, 38.6)], hexc(steel[0]))
    c.poly([(33.6, 13), (37.6, 10.4), (37.6, 32), (33.6, 34.8)], hexc('#22303a'))
    c.poly([(5, 11), (12.4, 6.4), (39, 6.4), (32, 11)], hexc(steel[3]))
    c.poly([(8, 10.2), (13, 7.2), (26, 7.2), (22, 10.2)], hexc('#a4bcc8'))
    rect(c, 5, 11, 32, 38.4, steel[1])
    c.line([(5.4, 38), (5.4, 11.4), (31.6, 11.4)], .9, steel[3])
    # Door, sunk into the frame.
    rect(c, 8, 14, 29.4, 35.6, steel[0])
    rect(c, 9, 15, 28.6, 34.8, steel[2])
    c.poly([(9, 15), (28.6, 15), (9, 34.8)], hexc(mix(steel[2], steel[3], .3)))
    c.poly([(11, 17), (26.6, 17), (26.6, 32.8), (11, 32.8)], hexc(steel[1]))
    for rx, ry in ((9.9, 16), (27.7, 16), (9.9, 33.8), (27.7, 33.8), (6.4, 12.4), (30.6, 12.4), (6.4, 37), (30.6, 37)):
        c.disc(rx, ry, .8, '#b8ccd6')
    for y in (18, 28.6):
        rect(c, 6.4, y, 9, y + 4, '#8a6218')
        rect(c, 6.4, y, 9, y + 1.4, '#ecc458')
    # Wheel.
    c.disc(18.8, 25, 6.4, '#141c22')
    ring(c, 18.8, 25, 5.4, 1.5, '#a87820', 28)
    ring(c, 18.5, 24.6, 5.4, .6, '#ffe48c', 28)
    for k in range(3):
        a = k / 3 * math.tau - .5
        c.line([(18.8, 25), (18.8 + math.cos(a) * 6.8, 25 + math.sin(a) * 6.8)], 1.4, '#d8a838')
        c.disc(18.8 + math.cos(a) * 6.8, 25 + math.sin(a) * 6.8, 1.1, '#ffe48c')
    c.disc(18.8, 25, 1.9, '#8a6218')
    c.disc(18.5, 24.7, 1.1, '#ffeca4')
    c.disc(26.6, 19, 1, '#ff5048')
    grass_fringe(c, 4, 38, 40.4, 11, r)
    return finish(c, 'immo-vault')


def immo_drone():
    """An ImmoMaus drone: white shell with a red stripe and one camera eye, a sack of Glitzer on the hook."""
    s = Sprite(50, 38, seed=4212)
    arm = ('#22282c', '#4a545c', '#7c8a94')
    blade = ('#7c94a4', '#b4ccd8', '#e8f6fc')
    for x, y in ((9, 7), (41, 7)):
        s.shade(s.mask().line([(25, 13), (x, y + 2)], 2), arm, radius=1.)
        s.shade(s.mask().poly([(x - 1.6, y - 1), (x + 1.6, y - 1), (x + 1.6, y + 4), (x - 1.6, y + 4)]), arm, radius=1.)
        s.shade(s.mask().ellipse(x, y - 1.4, 8, 1.4), blade, radius=1.2)
    white = ('#8a9298', '#ccd4d6', '#f2f4f0', '#ffffff')
    s.shade(s.mask().ellipse(25, 13.6, 11, 6.4), white, radius=3.4)
    s.shade(s.mask().poly([(15, 12), (35, 12), (35.6, 14.6), (14.4, 14.6)]), ('#7c161c', '#c22c30', '#ec5c54'), radius=1.6, ink=False)
    for x, y in ((6, 15), (44, 15)):
        s.shade(s.mask().line([(25 + (x - 25) * .4, 15.4), (x, y + 2)], 2.4), arm, radius=1.)
        s.shade(s.mask().poly([(x - 2, y - 1), (x + 2, y - 1), (x + 2, y + 5), (x - 2, y + 5)]), arm, radius=1.2)
        s.shade(s.mask().ellipse(x + (3 if x < 25 else -3), y - 1.6, 8.6, 1.7), blade, radius=1.4)
    s.paint(s.mask().ellipse(6, 20.6, 1.1, 1), '#ff5048')
    s.paint(s.mask().ellipse(44, 20.6, 1.1, 1), '#5cf088')
    # Mouse ears, because of course.
    for x in (19, 31):
        s.shade(s.mask().ellipse(x, 7.4, 2.6, 2.4), white, radius=1.4)
        s.paint(s.mask().ellipse(x, 7.6, 1.2, 1.1), '#e09ca0')
    s.shade(s.mask().ellipse(25, 17, 4, 3.8), arm, radius=1.8)
    s.paint(s.mask().ellipse(25, 17, 2.5, 2.4), '#0e2a3c')
    s.paint(s.mask().ellipse(25, 17.2, 1.5, 1.4), '#40b8e0')
    s.pixel(24, 16, '#ffffff')
    s.shade(s.mask().line([(25, 21), (25, 25)], 1), arm, radius=1.)
    s.shade(s.mask().poly([(22, 25), (28, 25)] + curve((27, 27.4), (34, 32), (28.4, 36.4)) + curve((21.6, 36.4), (16, 32), (23, 27.4))), ('#5a3410', '#986024', '#cc9044', '#f0c078'), radius=2.6)
    s.paint(s.mask().line([(22.6, 27.2), (27.4, 27.2)], 1), '#c22c30')
    s.shade(s.mask().ellipse(25, 32, 2, 2), ('#8a5a10', '#ecbc3c', '#fff4b4'), radius=1.)
    s.export(OUT / 'immo-drone.png')


def seceda_turnstile():
    """The Seceda five-euro turnstile: a steel gate with a coin box and three arms, alone on a meadow."""
    c = Canvas(52, 44)
    r = random.Random(4106)
    ground = 39
    c.blob(27, ground, 23, 3.2, 0, GROUND_SHADOW, shift=.02)
    # Post with the price board.
    pole(c, 8, 11, 8, ground, 3.6, LARCH, r)
    rect(c, 1, 8, 17, 21, '#5a3a1e')
    rect(c, 2, 9, 16, 20, '#f4ecd4')
    c.line([(8, 11.2), (4.6, 11.2), (4.6, 14), (7.4, 14.4), (7.4, 17.4), (4.4, 17.6)], 1.3, '#b8241e')
    c.line([(14.2, 11.8), (11.6, 11.8), (10.6, 14.4), (11.6, 17.2), (14.2, 17.2)], 1.2, '#b8241e')
    c.line([(9.6, 13.6), (13, 13.6)], .8, '#b8241e')
    c.line([(9.6, 15.4), (13, 15.4)], .8, '#b8241e')
    # Steel cabinet.
    c.poly([(40, 15), (46, 11.6), (46, ground - 3), (40, ground)], hexc('#48535b'))
    c.poly([(27, 15), (33, 11.6), (46, 11.6), (40, 15)], hexc('#dce6ea'))
    rect(c, 27, 15, 40, ground, '#8896a0')
    rect(c, 27, 15, 29.4, ground, '#c4d0d8')
    rect(c, 28, 34, 39, ground, '#5c6870')
    rect(c, 31, 17, 38.4, 22.4, '#16222a')
    c.poly([(32.4, 18.4), (35.4, 19.7), (32.4, 21)], hexc('#5cf09c'))
    rect(c, 33.4, 24.4, 36.4, 29, '#e0ac2c')
    rect(c, 34.4, 25.4, 35.4, 28, '#2a1c0c')
    # Hub and three arms, one barring the way.
    for ax, ay in ((21, 36), (14.6, 24), (30, 13.6)):
        c.line([(27, 25), (ax, ay)], 2.6, '#4c5860')
        c.line([(26.8, 24.6), (ax, ay - .3)], 1.5, '#e4eef2')
        c.disc(ax, ay, 1.5, '#c03a30')
    c.disc(27, 25, 3.2, '#4c5860')
    c.disc(26.6, 24.6, 2.2, '#c4d0d8')
    grass_fringe(c, 4, 48, ground + 1, 14, r)
    return finish(c, 'seceda-turnstile')


def ortsschild(name='ortsschild', words=None):
    """A bilingual town sign: white enamel in a dark frame, a red-white crest, steel posts.
    words: the German and the Italian name; without them two painted lines stand for any town."""
    c = Canvas(38, 42)
    r = random.Random(4114)
    c.blob(19, 38, 13, 2.2, 0, GROUND_SHADOW, shift=.02)
    for px in (10, 28):
        pole(c, px, 6, px, 38, 2, STEEL, r)
    rect(c, 1.6, 4, 36.4, 24, '#20262c')
    rect(c, 2.8, 5.2, 35.2, 22.8, '#f6f2e6')
    rect(c, 2.8, 5.2, 35.2, 6.4, '#ffffff')
    rect(c, 2.8, 21.4, 35.2, 22.8, '#d4ccb8')
    # Crest, then the German name in larger letters and the Italian one under it.
    c.poly([(5, 8), (10, 8), (10, 12), (7.5, 15), (5, 12)], hexc('#b8241e'))
    rect(c, 5, 9.6, 10, 11, '#ffffff')
    glyphs = {'B': '110101110101110', 'O': '010101101101010', 'Z': '111001010100111', 'E': '111100110100111',
              'N': '110101101101101', 'L': '100100100100111', 'A': '010101111101101'}
    if not words:
        rect(c, 12, 9, 26, 13, '#16202a')
        rect(c, 28, 9, 33, 13, '#16202a')
        rect(c, 5, 17, 19, 20, '#6a7a88')
        rect(c, 21, 17, 30, 20, '#6a7a88')
    for word, x0, y0, col in zip(words or (), (12, 5), (9, 16), ('#16202a', '#4a5a68')):
        for i, ch in enumerate(word):
            for k, bit in enumerate(glyphs[ch]):
                if bit == '1':
                    x, y = x0 + i * 4 + k % 3, y0 + k // 3
                    rect(c, x, y, x + 1, y + 1, col)
    for bx in (10, 28):
        c.disc(bx, 5.4, .7, '#8a949a')
    dabs(c, 10, 37, 4, 2.4, 10, ('#2e4c20', '#4c7430', '#86a846'), r)
    dabs(c, 29, 37, 4, 2.4, 10, ('#2e4c20', '#4c7430', '#86a846'), r)
    c.disc(6, 36, 1.1, '#f0d050')
    c.disc(32, 35.4, 1.1, '#e88ca0')
    grass_fringe(c, 5, 33, 39, 10, r)
    return finish(c, name)


def photo_spot():
    """A postcard camera on a wooden tripod: leather body, brass lens, flash cube, strap hanging down."""
    c = Canvas(34, 40)
    r = random.Random(4211)
    c.blob(17, 36.4, 13, 2.4, 0, GROUND_SHADOW, shift=.02)
    pole(c, 17, 18, 20, 34.4, 1.6, LARCH_DARK, r)
    pole(c, 16, 18, 6, 36.4, 2, LARCH, r)
    pole(c, 18, 18, 29, 36.4, 2, LARCH, r)
    c.line([(10.6, 28.4), (23.6, 28.4)], .9, '#c89a34')
    rect(c, 13, 16.6, 21, 19.6, '#c89a34')
    rect(c, 13, 16.6, 21, 17.6, '#ffe08c')
    # Strap, body, top plate.
    c.line(curve((8, 9), (3.4, 16), (8.6, 22)), 1, '#8a4a20')
    rect(c, 7, 7, 27, 17.4, '#1c2024')
    rect(c, 8, 9.6, 26, 16.6, '#6e3a1c')
    rect(c, 8, 9.6, 26, 10.8, '#a4602e')
    rect(c, 7, 6.4, 27, 9.4, '#aeb8be')
    rect(c, 7, 6.4, 27, 7.4, '#eef4f6')
    rect(c, 13, 3, 21, 6.8, '#30383e')
    rect(c, 14, 3.8, 20, 6, '#a4d4e4')
    c.line([(14.4, 5.6), (16.6, 4)], .7, '#ffffff')
    c.disc(9.8, 5.8, 1.3, '#c83c34')
    rect(c, 23, 4.6, 26, 6.6, '#5c666c')
    c.disc(17, 13, 5.2, '#14181c')
    ring(c, 17, 13, 4.4, 1, '#d8a838', 24)
    c.disc(17, 13, 3.2, '#12324a')
    c.disc(17, 13.2, 2.2, '#2f7ca4')
    c.disc(16, 12, 1, '#dcf4fc')
    c.disc(18.4, 14.4, .5, '#8cc8dc')
    grass_fringe(c, 4, 30, 37.4, 9, r)
    return finish(c, 'photo-spot')


def krampus_mask():
    """A carved Krampus mask: long ribbed horns, brows drawn down, a grin full of teeth, tongue out, a bell."""
    s = Sprite(38, 42, seed=4110)
    horn = ('#2a1e14', '#5c4630', '#8e7252', '#c4a678')
    for side in (-1, 1):
        pts = curve((19 + side * 5, 14), (19 + side * 18, 13), (19 + side * 13.6, 1.6), n=14)
        s.shade(s.mask().taper(pts, 5, 1), horn, radius=2.)
        for k in range(2, 13, 2):
            x, y = pts[k]
            s.paint(s.mask().line([(x - 1.5, y + side * .8), (x + 1.2, y - side * .6)], .7), horn[0])
    # Shaggy pelt round the face.
    fur = ('#140e0a', '#2c2018', '#4e3a2c', '#745840')
    m = s.mask()
    for k in range(26):
        a = k / 26 * math.tau
        if math.sin(a) < -.75:
            continue
        x, y = 19 + math.cos(a) * 9.6, 22 + math.sin(a) * 11
        m.taper([(x, y), (x + math.cos(a) * 4.4 + s.r.uniform(-1, 1), y + abs(math.sin(a)) * 3 + 2.6)], 4, .8)
    m.ellipse(19, 21, 11, 11.6)
    fm = s.shade(m, fur, radius=2.4, texture=.1)
    s.strokes(fm, 50, 4, math.pi / 2, .6)
    wood = ('#4a1c10', '#8a3c20', '#bc6236', '#e4935c')
    s.shade(s.mask().poly([(12, 13), (19, 10.6), (26, 13), (28, 20), (25.6, 27), (22, 31), (16, 31), (12.4, 27), (10, 20)]), wood, radius=3.4, texture=.05)
    for side in (-1, 1):
        s.shade(s.mask().ellipse(19 + side * 5.6, 23.6, 3, 2.5), wood, radius=1.8, bias=.1, ink=False)
        s.paint(s.mask().poly([(19 + side * 2, 18.6), (19 + side * 7, 15.6), (19 + side * 7.2, 20.4), (19 + side * 3.4, 21)]), '#1c0c08')
        s.paint(s.mask().ellipse(19 + side * 4.7, 18.9, 1.5, 1.3), '#ffd040')
        s.pixel(19 + side * 4.4, 18.6, '#1c0c08')
        s.shade(s.mask().taper([(19 + side * 1.4, 17.8), (19 + side * 8.4, 13.4)], 2.4, 1.6), wood, radius=1.2, bias=.14)
    s.shade(s.mask().poly([(17.8, 18), (20.2, 18), (22, 24), (19, 25.4), (16, 24)]), wood, radius=1.8, bias=.06)
    s.paint(s.mask().poly([(12.6, 25.4), (19, 27), (25.4, 25.4), (23.4, 30.4), (19, 31.6), (14.6, 30.4)]), '#200808')
    for x, h in ((13.8, 3.4), (16.4, 1.8), (21, 1.8), (23.6, 3.4)):
        s.paint(s.mask().poly([(x - .9, 26), (x + 1.3, 26.2), (x + .3, 26.4 + h)]), '#fff4d4')
    s.shade(s.mask().taper(curve((19, 29), (19.6, 34), (17.4, 38.4), n=8), 4, 2), ('#781420', '#bc2834', '#ec5a5c'), radius=1.6)
    # Bell on a strap.
    s.shade(s.mask().poly([(27.6, 30), (31.6, 30), (34, 37.4), (25.4, 37.4)]), ('#6a4810', '#b48424', '#ecc250', '#fff0a8'), radius=2.)
    s.paint(s.mask().ellipse(29.8, 38.4, 1.3, 1.2), '#4a300c')
    s.export(OUT / 'krampus-mask.png', grain=.05)


def marende_board():
    """A Marende: Speck cut in strips with its smoked rind, Bergkäse, a Schüttelbrot, gherkins, a knife."""
    s = Sprite(48, 32, seed=4115)
    s.paint(s.mask().ellipse(24, 27.4, 21, 2.8), '#26281e')
    wood = ('#5a3418', '#96602e', '#c48a4c', '#e6b476')
    m = s.shade(s.mask().poly([(6, 12), (39, 12), (42, 25), (3, 25)]), wood, radius=5., texture=.04)
    for y in (15, 18.4, 22):
        s.paint(s.mask().line([(5, y), (41, y + .2)], .6), '#a8703a')
    s.shade(s.mask().poly([(3, 24.6), (42, 24.6), (42, 27.4), (3, 27.4)]), wood[:3], radius=1.6, bias=-.2)
    s.shade(s.mask().line([(41, 18), (46, 18)], 3), wood, radius=1.4)
    s.paint(s.mask().ellipse(45.4, 18, .9, .9), '#4a2812')
    # Schüttelbrot, round and blistered.
    s.shade(s.mask().poly(wobble(28.6, 14.6, 8, 5.4, .05, 5)), ('#7a4c20', '#b88040', '#dcae6c', '#f2d49c'), radius=2.6, texture=.08)
    for x, y in ((25, 13), (30, 12), (32, 16), (27, 16.6), (29, 14.4)):
        s.paint(s.mask().ellipse(x, y, .8, .6), '#8e5c2a')
    # Speck: rind, fat, meat.
    for i, x in enumerate((7, 11.4, 15.8)):
        s.shade(s.mask().poly([(x, 14), (x + 5, 13.2), (x + 6.4, 21), (x + 1, 22)]), ('#5e1418', '#9c2a2c', '#c84c44'), radius=2.)
        s.paint(s.mask().line([(x + 2.4, 14.2), (x + 3.6, 21)], .9), '#f4d8cc')
        s.paint(s.mask().line([(x + .6, 14), (x + 1.8, 21.6)], 1), '#fff0e4')
        s.paint(s.mask().line([(x + 1, 22), (x + 6, 21.2)], .8), '#3c1c10')
    # Cheese wedge with holes.
    s.shade(s.mask().poly([(27, 18.6), (37, 15.6), (39, 18.6)]), ('#c89a2c', '#ecc858', '#ffeaa0'), radius=2., bias=.15)
    s.shade(s.mask().poly([(27, 18.6), (39, 18.6), (39, 24), (27, 24)]), ('#a8781c', '#dca83c', '#f0c860'), radius=2.4, bias=-.05)
    for x, y in ((30, 21), (34.6, 22.2), (36.6, 20)):
        s.paint(s.mask().ellipse(x, y, 1., .8), '#a87420')
    for x in (19.6, 22.6):
        s.shade(s.mask().line([(x, 23), (x + 3, 20)], 2), ('#2c4a18', '#557a28', '#96b450'), radius=1.)
    s.export(OUT / 'marende-board.png', grain=.03)


def waal_dam():
    """Branches, leaves and stones jammed across the Waal, the water backing up behind and spilling through."""
    c = Canvas(52, 30)
    r = random.Random(4113)
    c.blob(25, 16, 24, 11.4, 0, ('#1c4a5e', '#2f7892', '#4c9cb4'), shift=.06)
    for x, y, w in ((8, 9, 5), (18, 7.4, 6), (31, 7.6, 6), (42, 10, 5)):
        c.line([(x - w, y), (x + w, y)], .9, '#a4dcea')
    for sx, sy, rx in ((9, 21, 5), (18, 23, 5.4), (28, 23.4, 6), (38, 22.4, 5.4), (45, 19.6, 4)):
        stone(c, sx, sy, rx, 3.4, r, int(sx) % 3)
    for x, y in ((14, 24), (33, 25)):  # the leaks
        c.poly([(x - 1.4, y - 5), (x + 1.4, y - 5), (x + 2.8, y + 3), (x - 2.8, y + 3)], hexc('#9cdcea'))
        c.line([(x, y - 4), (x + .6, y + 2)], 1, '#f0fcff')
        c.blob(x, y + 3, 3.8, 1.2, 0, ('#8cd0e0', '#d8f4f8', '#ffffff'), shift=.1)
    bark = ('#3a2414', '#7a5230', '#b4885a')
    grey = ('#3c362e', '#7e7464', '#b8ae98')
    for x0, y0, x1, y1, w, t in ((3, 13, 47, 19, 3.6, bark), (6, 21, 44, 9, 3.2, grey), (12, 7, 37, 22, 2.8, bark), (22, 20, 49, 13, 2.6, bark), (2, 17, 26, 12.4, 2.4, grey)):
        pole(c, x0, y0, x1, y1, w, t, r)
        c.disc(x1, y1, w * .5, '#d8b27a')
    for x0, y0, x1, y1 in ((20, 13, 16, 4), (30, 15, 35, 5), (38, 16, 44, 7), (26, 12, 25, 5)):
        c.line([(x0, y0), (x1, y1)], 1, '#4c3018')
    for lx, ly, a in ((15, 5, -.6), (34, 6, .4), (43, 8, -.3), (24, 6, .9), (21, 15, .2), (31, 17, -.5), (39, 14, .6), (10, 14, .1)):
        leaf(c, lx, ly, 5, 2.8, a, r.choice((('#7c3a14', '#c06a24', '#eca84c'), ('#7a5a14', '#c09a2c', '#ecd060'), ('#33551f', '#5c8a34', '#98bc54'))))
    dabs(c, 27, 14, 14, 3, 16, ('#2e4c20', '#527a30', '#8cac48'), r)
    return finish(c, 'waal-dam')


def palabirne():
    """A Glurns Palabirne: long-necked, golden with a red cheek and russet freckles, leaf on the stalk."""
    s = Sprite(20, 24, seed=4112)
    outline = [(8.4, 6)] + curve((8.4, 6), (6.6, 11), (4, 14)) + curve((2, 18), (4, 22.4), (9.6, 22.4)) + curve((16, 22.4), (17.6, 17), (14.6, 13)) + curve((12.4, 10.4), (12, 8), (11.4, 6))
    m = s.shade(s.mask().poly(outline), ('#7a5410', '#bc8c24', '#e8c040', '#ffe98c'), radius=3.6)
    cheek = s.mask().ellipse(14.4, 17, 4.6, 5.4).get() & m
    s.shade(cheek, ('#8e2418', '#cc4c2c', '#ec8048'), radius=2.6, ink=False)
    for x, y in ((8, 18), (10, 20), (6.6, 16), (10.6, 15), (9, 12), (12, 20.4)):
        s.pixel(x, y, '#9a6a1c')
    s.pixel(7, 14, '#fff8d0')
    s.pixel(6, 16, '#fff8d0')
    s.shade(s.mask().taper(curve((10, 6.4), (9.6, 3.6), (11.6, 1.4), n=6), 1.8, 1.2), ('#382112', '#6e4624', '#a06e3c'), radius=1.)
    s.shade(s.mask().poly(curve((11, 4.4), (14, .6), (19, 3)) + curve((19, 3), (15, 7), (11, 4.4))), ('#24481c', '#478430', '#8cc058'), radius=1.4)
    s.paint(s.mask().line([(12, 4.2), (17, 3.2)], .6), '#b8dc84')
    s.export(OUT / 'palabirne.png', grain=.03)


def grasshopper():
    """A grasshopper in profile: folded hind leg, wing case, long feelers."""
    s = Sprite(28, 18, seed=4213)
    green = ('#234a18', '#458430', '#7cb84c', '#c0e480')
    s.shade(s.mask().line([(12, 11), (10, 16)], 1).line([(17, 11), (17.6, 16)], 1).line([(20, 11), (22.4, 16)], 1), green[:3], radius=1.)
    s.shade(s.mask().taper([(20, 9.6), (12, 10.4), (3, 11)], 5.4, 1.6), green, radius=2.)
    for x in (6, 8.4, 10.8):
        s.paint(s.mask().line([(x, 10.6), (x - .4, 12.6)], .6), green[1])
    s.shade(s.mask().poly([(19, 6.8), (10, 7), (1.6, 9.6), (10, 11)]), ('#4a5a1c', '#86963a', '#bccc68'), radius=1.6)
    s.shade(s.mask().poly([(18, 6), (22.4, 6.4), (22.6, 12), (17.4, 12)]), green, radius=2.)
    s.shade(s.mask().ellipse(23.4, 8.6, 2.7, 3.1), green, radius=1.6)
    s.paint(s.mask().ellipse(24, 7.6, 1, 1.1), '#2a1008')
    s.pixel(23.6, 7, '#ffffff')
    s.shade(s.mask().taper([(15.4, 11), (6.6, 3)], 3.4, 1.5), green, radius=1.4, bias=.08)
    s.shade(s.mask().line([(6.6, 3), (3.4, 15.6)], 1.1), ('#5e2c18', '#a85a2c', '#d88c4c'), radius=1.)
    s.shade(s.mask().line([(3.4, 15.8), (6, 16)], 1), green[:3], radius=1.)
    s.paint(s.mask().line(curve((24.4, 5.8), (25.4, 2), (21, 1), n=6), .55), '#3c5c22')
    s.paint(s.mask().line(curve((25, 6), (27, 3.4), (25.6, .8), n=6), .55), '#3c5c22')
    s.export(OUT / 'grasshopper.png', grain=.03)


def vernatsch_grape():
    """Delicate Kaltern Vernatsch grape cluster matching grape-tub fruit scale."""
    s = Sprite(20, 24, seed=4214)
    tones = ('#2c1438', '#4e2464', '#7a3e94', '#a66cc2')
    m = s.mask()
    for gx, gy in ((6.5, 10), (10, 9.5), (13.5, 10), (8, 13.5), (12, 13.5), (10, 17), (10, 20)):
        m.ellipse(gx, gy, 2.6, 2.5)
    s.shade(m, tones, radius=2.2, texture=.06)
    s.shade(s.mask().line([(10, 7.5), (10, 3.5)], 1.4), ('#3a2514', '#664324', '#8f6236'), radius=1.)
    s.shade(s.mask().ellipse(13.2, 5.4, 3.4, 1.9), ('#2a4d1e', '#497d32', '#76ab50'), radius=1.4)
    s.export(OUT / 'vernatsch-grape.png', grain=.04)


def glitzer_gem():
    """Glitzerkram: a cut crystal in a bent gold crown cork, facets catching the light."""
    s = Sprite(22, 22, seed=4215)
    pts = []
    for k in range(28):
        a = k / 28 * math.tau
        rad = 10 if k % 2 else 8.6
        pts.append((11 + math.cos(a) * rad, 11.6 + math.sin(a) * rad * .94))
    s.shade(s.mask().poly(pts), ('#7a4c0c', '#c88e20', '#f2c444', '#fff0a4'), radius=2.6)
    s.paint(s.mask().ellipse(11, 11.6, 6.8, 6.4), '#8a5a14')
    top = [(7.4, 6), (14.6, 6), (18, 10), (11, 18.6), (4, 10)]
    s.paint(s.mask().poly(top), '#38a4cc')
    for tri, col in (([(7.4, 6), (4, 10), (8.4, 10)], '#c4f4ff'), ([(7.4, 6), (14.6, 6), (13.6, 10), (8.4, 10)], '#e8fdff'), ([(14.6, 6), (18, 10), (13.6, 10)], '#70cce8'),
                     ([(4, 10), (8.4, 10), (11, 18.6)], '#7cdcf4'), ([(8.4, 10), (13.6, 10), (11, 18.6)], '#48b4dc'), ([(13.6, 10), (18, 10), (11, 18.6)], '#1c74a4')):
        s.paint(s.mask().poly(tri), col)
    for x, y in ((8, 7), (9, 7), (8, 8)):
        s.pixel(x, y, '#ffffff')
    for x, y in ((16, 3), (16, 4), (16, 5), (15, 4), (17, 4)):
        s.pixel(x, y, '#ffffff')
    s.export(OUT / 'glitzer-gem.png')


def hiker_pack():
    """A canvas rucksack: flap with leather straps, side pocket, rolled mat, enamel mug and an AVS patch."""
    s = Sprite(36, 40, seed=4216)
    s.paint(s.mask().ellipse(18, 36.4, 14, 2.4), '#26281e')
    canvas_ = ('#2e4020', '#56743a', '#86a45a', '#b4cc84')
    leather = ('#4a2410', '#8c5026', '#c47e44')
    s.shade(s.mask().ellipse(6.6, 28, 4, 6), canvas_, radius=2.)
    s.shade(s.mask().ellipse(29.4, 28, 4, 6), canvas_, radius=2., bias=-.1)
    s.shade(s.mask().poly([(9, 13), (27, 13)] + curve((29.6, 18), (31.6, 32), (27, 36.4)) + curve((18, 38), (12, 37.4), (9, 36.4)) + curve((4.4, 32), (6.4, 18), (9, 13))), canvas_, radius=4.4, texture=.05)
    s.shade(s.mask().poly([(10, 26), (26, 26), (26.6, 34.4), (9.4, 34.4)]), canvas_, radius=2.6, bias=.04)
    s.shade(s.mask().poly([(8, 11.6)] + curve((12, 9), (24, 9), (28, 11.6)) + curve((30, 20), (24, 24), (18, 24)) + curve((12, 24), (6, 20), (8, 11.6))), canvas_, radius=3.4, bias=.12, texture=.05)
    s.shade(s.mask().poly([(10.4, 24.6), (25.6, 24.6), (25, 28), (11, 28)]), canvas_, radius=1.6, bias=.1)
    for x in (12.6, 23.4):
        s.shade(s.mask().line([(x, 12), (x, 29.6)], 1.8), leather, radius=1.)
        s.paint(s.mask().poly([(x - 1.7, 21.4), (x + 1.7, 21.4), (x + 1.7, 24.8), (x - 1.7, 24.8)]), '#ecc04c')
        s.paint(s.mask().ellipse(x, 23.1, .7, .8), '#5a2e14')
    s.paint(s.mask().ellipse(18, 17.6, 3, 3), '#f8f4e6')
    s.paint(s.mask().poly([(15.6, 19.4), (18, 15.4), (20.4, 19.4)]), '#c42c2c')
    # Rolled mat with its spiral end, two straps.
    s.shade(s.mask().line([(7, 7.4), (28, 7.4)], 6.6), ('#6a1e1a', '#b0402e', '#dc6e4c', '#f4a07c'), radius=2.6)
    s.shade(s.mask().ellipse(28.6, 7.4, 3, 3.4), ('#6a1e1a', '#b0402e', '#dc6e4c'), radius=1.4)
    s.paint(s.mask().ellipse(28.6, 7.4, 1.2, 1.4), '#5a1614')
    for x in (12.6, 22.4):
        s.shade(s.mask().line([(x, 4.2), (x, 10.8)], 1.6), leather, radius=1.)
    # Mug.
    s.shade(s.mask().poly([(28.6, 27.6), (34.4, 27.6), (34, 33.6), (29, 33.6)]), ('#8c9ca8', '#dce6ec', '#ffffff'), radius=1.6)
    s.paint(s.mask().line([(28.6, 27.8), (34.4, 27.8)], .8), '#2c5c94')
    s.export(OUT / 'hiker-pack.png', grain=.03)


def loot_bundle():
    """The haul: a knotted sack so full that gold caps, a gem and a string of beads spill out."""
    s = Sprite(38, 34, seed=4302)
    s.paint(s.mask().ellipse(19, 30.4, 16, 2.6), '#26281e')
    sack = ('#5a3a1c', '#9a6e3a', '#cc9e60', '#f0cc90')
    s.shade(s.mask().poly(curve((13, 12), (3, 17), (4.6, 28)) + curve((8, 31.6), (28, 32), (32, 28)) + curve((34, 18), (27, 14), (23, 12))), sack, radius=5., texture=.06)
    s.shade(s.mask().poly([(13, 12), (10, 4.4), (14.4, 6), (17, 2.6), (20, 5.6), (24.6, 3.4), (23, 12)]), sack, radius=2.6)
    for x0, x1 in ((14, 11), (17, 16), (20.4, 22)):
        s.paint(s.mask().line([(x0, 15), (x1, 22)], .7), '#7a5228')
    s.shade(s.mask().line([(12, 12), (24, 12)], 3), ('#6e161a', '#b42c30', '#e4605a'), radius=1.4)
    s.shade(s.mask().taper([(23, 12), (29, 17)], 2.2, 1), ('#6e161a', '#b42c30', '#e4605a'), radius=1.2)
    # Patch with stitches.
    s.shade(s.mask().poly([(8, 18), (14, 17), (14.6, 23), (8.6, 24)]), ('#2c4460', '#48709a', '#80a8cc'), radius=2.)
    for x, y in ((8, 16.6), (11, 16), (14, 15.6), (9, 25), (12, 24.6)):
        s.pixel(x, y, '#f4e8c8')
    gold = ('#7a4c0c', '#cc9222', '#f6cc4c', '#fff4b4')
    for x, y, rad in ((24, 24, 3), (29, 27, 3), (23, 29, 2.7), (33.4, 29.6, 2.2), (18, 28.6, 2.6)):
        s.shade(s.mask().ellipse(x, y, rad, rad * .9), gold, radius=1.3)
        s.paint(s.mask().ellipse(x, y, rad * .4, rad * .36), gold[1])
    s.paint(s.mask().poly([(26.4, 19), (30.6, 19), (32.4, 21.4), (28.6, 26), (24.8, 21.4)]), '#38a4cc')
    s.paint(s.mask().poly([(26.4, 19), (30.6, 19), (28.6, 22)]), '#e8fdff')
    s.paint(s.mask().poly([(30.6, 19), (32.4, 21.4), (28.6, 26), (28.6, 22)]), '#1c74a4')
    for k, (x, y) in enumerate(curve((3, 26), (7, 33), (15, 31), n=7)):
        s.shade(s.mask().ellipse(x, y, 1.4, 1.4), ('#8a1c30', '#d84860', '#ffb0bc') if k % 2 else ('#a89c84', '#ece4d0', '#ffffff'), radius=1.)
    s.export(OUT / 'loot-bundle.png', grain=.03)


def dry_stone_wall():
    """Fine-grained South Tyrol Trockenmauer matching OLD stone-wall (106x27) stone scale & tones!"""
    c = Canvas(86, 26)
    r = random.Random(4305)
    c.blob(43, 22.5, 41, 2.8, 0, GROUND_SHADOW, shift=.02)
    masonry_quad(c, [(3, 6), (83, 6), (83, 21), (3, 21)], 4, 14, r, shaded=False)
    # Cap flat coping stones along top + delicate natural moss specks
    for i in range(10):
        sx = 7 + i * 8 + r.uniform(-1, 1)
        c.blob(sx, 6.2, 4.4, 2.0, r.uniform(-.1, .1), MASONRY_TONES[i % 3], shift=.12)
    for mx in (18, 52, 71):
        dabs(c, mx, 5.4, 3.5, 1.4, 5, ('#2a481e', '#466c2c', '#688e3e'), r)
    grass_fringe(c, 4, 82, 23, 14, r)
    return finish(c, 'dry-stone-wall')


def hedgehog_gap():
    """Fine-stone arched 13-cm hedgehog culvert matching OLD stone-wall & dry-stone-wall scale."""
    c = Canvas(44, 28)
    r = random.Random(4303)
    c.blob(22, 24, 18, 2.8, 0, GROUND_SHADOW, shift=.02)
    masonry_quad(c, [(4, 6), (40, 6), (40, 23), (4, 23)], 4, 7, r, shaded=False)
    # Recessed dark crawl-arch opening + weathered larch lintel beam
    c.poly([(13, 24), (13, 15), (17, 10.5), (27, 10.5), (31, 15), (31, 24)], hexc('#0e1612'))
    c.poly([(15, 24), (15, 16), (18, 12.5), (26, 12.5), (29, 16), (29, 24)], hexc('#18241e'))
    pole(c, 11, 9.5, 33, 9.5, 3.0, LARCH, r)
    dabs(c, 15, 6.5, 4, 1.8, 6, ('#2a481e', '#466c2c', '#688e3e'), r)
    dabs(c, 29, 6.8, 4, 1.8, 6, ('#2a481e', '#466c2c', '#688e3e'), r)
    grass_fringe(c, 4, 40, 24.5, 10, r)
    return finish(c, 'hedgehog-gap')


def larch_post_v():
    """A larch fence seen end-on: split rails running away between square posts with chamfered caps."""
    c = Canvas(18, 44)
    r = random.Random(4306)
    pole(c, 6.4, -1, 6.4, 45, 3, LARCH, r, grain=7)
    pole(c, 11.4, -1, 11.4, 45, 3, LARCH_DARK, r, grain=7)
    for py in (7, 22, 37):
        c.poly([(3.6, py - 4), (14.4, py - 4), (15, py + 4), (3, py + 4)], hexc('#2a160a'))
        planks(c, [(4, py - 1), (14, py - 1), (14, py + 4), (4, py + 4)], 2, LARCH_DARK, r)
        c.poly([(4, py - 4), (14, py - 4), (14, py - .6), (4, py - .6)], hexc('#c08a50'))
        c.poly([(5, py - 3.4), (12, py - 3.4), (10.6, py - 1.6), (5, py - 1.6)], hexc('#e8bc80'))
        c.disc(9, py - 2.2, 1.1, '#8a5a2c')
        c.disc(6, py + 1.6, .7, '#8a969e')
        c.disc(12, py + 1.6, .7, '#8a969e')
    return finish(c, 'larch-post-v')


def stoney_gate():
    """A yard gate of upright larch boards: strap hinges, Z-brace, a brass padlock worth cracking."""
    c = Canvas(34, 44)
    r = random.Random(4304)
    c.blob(17, 40.4, 14, 2.6, 0, GROUND_SHADOW, shift=.02)
    n = 6
    for i in range(n):  # boards with uneven tops
        xa = 5 + i * 4
        t = 6 + (2.4, 1, 0, .4, 1.4, 2.8)[i] + r.uniform(-.4, .4)
        planks(c, [(xa, t), (xa + 3.9, t), (xa + 3.9, 39), (xa, 39)], 1, LARCH, r, grain=5)
        c.line([(xa, t), (xa + 3.9, t)], .8, '#dcaa6c')
    for y in (13, 32):
        planks(c, [(4.4, y - 2), (29.6, y - 2), (29.6, y + 2), (4.4, y + 2)], 1, ('#3a2010', '#80502a', '#b88450'), r, vertical=False)
    c.line([(7, 30), (27, 15)], 4, '#3a2010')
    c.line([(7, 29.6), (27, 14.6)], 3, '#8a582e')
    c.line([(7, 28.6), (27, 13.6)], .8, '#c89660')
    for y in (13, 32):  # strap hinges ending in a spade
        c.line([(3.4, y), (14, y)], 1.8, '#1c2024')
        c.line([(3.4, y - .5), (14, y - .5)], .6, '#76828a')
        c.poly([(13.4, y - 1.8), (17, y), (13.4, y + 1.8)], hexc('#1c2024'))
        for x in (6, 10):
            c.disc(x, y, .7, '#a4b0b8')
    # Hasp and lock.
    rect(c, 20, 18, 29, 20.6, '#30383e')
    c.line([(20, 18.4), (29, 18.4)], .6, '#8a969e')
    ring(c, 23.6, 22.4, 2.9, 1.5, '#a4b0b8', 20)
    c.poly([(18.8, 23), (28.4, 23), (28, 31), (19.2, 31)], hexc('#8a5c14'))
    c.poly([(19.6, 23.6), (27.6, 23.6), (27.2, 30), (20, 30)], hexc('#d8a030'))
    c.poly([(19.6, 23.6), (27.6, 23.6), (27.4, 25.4), (19.8, 25.4)], hexc('#ffe48c'))
    c.disc(23.6, 26.8, 1.1, '#2a1a08')
    c.line([(23.6, 26.8), (23.6, 29)], .9, '#2a1a08')
    grass_fringe(c, 4, 30, 41.4, 10, r)
    return finish(c, 'stoney-gate')


def rosi_lifeguard():
    """Rosi's things: a chrome stage microphone on its stand, a red-white lifebuoy, her sunglasses."""
    s = Sprite(42, 40, seed=4307)
    s.paint(s.mask().ellipse(21, 36, 18, 2.6), '#26281e')
    chrome = ('#4c565e', '#8e9ca6', '#d4e0e8', '#ffffff')
    s.shade(s.mask().ellipse(11, 35, 6, 2.2), chrome[:3], radius=1.4)
    s.shade(s.mask().line([(11, 34), (11, 15)], 1.6), chrome, radius=1.)
    s.shade(s.mask().poly([(7.6, 5)] + curve((8, 1), (14, 1), (14.4, 5)) + [(14.4, 12), (12.6, 16), (9.4, 16), (7.6, 12)]), chrome, radius=2.4)
    for y in (5, 7.4, 9.8):
        s.paint(s.mask().line([(8.2, y), (13.8, y)], .7), '#5a666e')
    s.paint(s.mask().line([(11, 3), (11, 11)], .8), '#f4fafc')
    # Lifebuoy leaning against the stand: red and white quarters, rope round the rim.
    red, white = ('#74121a', '#c0282c', '#ec5448', '#ff9c84'), ('#a89c88', '#e8e0d0', '#ffffff')
    s.shade(s.mask().ellipse(28, 21, 12, 12.6).ellipse(28, 21, 5.4, 5.8, on=False), red, radius=2.8)
    for a in (.25, .75, 1.25, 1.75):
        a *= math.pi
        q = s.mask().line([(28 + math.cos(a) * 4, 21 + math.sin(a) * 4), (28 + math.cos(a) * 14, 21 + math.sin(a) * 14)], 4.6).get()
        q &= s.mask().ellipse(28, 21, 12, 12.6).ellipse(28, 21, 5.4, 5.8, on=False).get()
        s.shade(q, white, radius=2.)
    for k in range(4):
        a = k * math.pi / 2
        pts = [(28 + math.cos(a + t) * 13.2, 21 + math.sin(a + t) * 13.8) for t in (-.7, -.35, 0, .35, .7)]
        s.paint(s.mask().line(pts, .8), '#e4d4a4')
    for x in (29.4, 35):
        s.shade(s.mask().ellipse(x, 33, 2.8, 2.2), ('#0c0e12', '#1e242c', '#4c6478'), radius=1.4)
        s.pixel(x - 1, 32, '#d0ecf8')
    s.paint(s.mask().line([(27, 31.6), (37.4, 31.6)], .9), '#e8b83c')
    s.export(OUT / 'rosi-lifeguard.png', grain=.02)


def villa_moos():
    """The moss carpet: deep cushions in three greens with clover, daisies and one lucky toadstool."""
    c = Canvas(72, 34)
    r = random.Random(4217)
    c.blob(36, 22, 34, 10.6, 0, ('#15290f', '#1f3a16', '#28491c'), shift=.04)
    cushions = [(36 + math.cos(k * 2.4) * 28 * math.sqrt((k + .5) / 26), 19.6 + math.sin(k * 2.4) * 8.4 * math.sqrt((k + .5) / 26)) for k in range(26)]
    for x, y in sorted(cushions, key=lambda p: p[1]):
        w = r.uniform(5.4, 7.8)
        t = r.choice((('#264a18', '#437a28', '#74ae42'), ('#2e521c', '#548c2e', '#90c250'), ('#20441c', '#3a6e30', '#64a04a')))
        c.blob(x, y, w, w * .56, 0, t, shift=.2)
        dabs(c, x, y - .6, w * .8, w * .4, 12, (t[0], t[1], t[2], '#b8dc70'), r, length=1.3, width=.6)
    for x, y, col, mid in ((14, 17, '#ffffff', '#f0c030'), (28, 24, '#ffffff', '#f0c030'), (47, 13, '#f0b4d4', '#fff0a0'), (59, 20, '#ffffff', '#f0c030'), (40, 25, '#c49cec', '#fff0a0')):
        for k in range(5):
            a = k / 5 * math.tau
            c.disc(x + math.cos(a) * 1.5, y + math.sin(a) * 1.3, 1, col)
        c.disc(x, y, .9, mid)
    rect(c, 21.6, 11, 23.8, 16, '#f4ead0')
    c.blob(22.7, 10.4, 4, 2.9, 0, ('#7c1416', '#c82c28', '#f05c48'), shift=.2)
    for x, y in ((21, 9.6), (24, 9), (24.8, 11)):
        c.disc(x, y, .7, '#fff8ec')
    return finish(c, 'villa-moos')


def villa_lounge():
    """The sun-stone lounge: a warm granite slab on two boulders, woven cushion, blanket and a parasol leaf."""
    c = Canvas(48, 34)
    r = random.Random(4218)
    c.blob(24, 29, 21, 3.2, 0, GROUND_SHADOW, shift=.02)
    stone(c, 11, 25, 7, 4.8, r, 1)
    stone(c, 36, 25.4, 8, 4.8, r, 0)
    slab = [(3, 19), (9, 14), (40, 13.4), (45, 18.4), (42, 22.4), (6, 23)]
    c.poly(slab, hexc('#6e675c'))
    c.poly([(3, 19), (9, 14), (40, 13.4), (45, 18.4)], hexc('#b8ae98'))
    c.poly([(6, 18.4), (10.4, 15), (28, 14.6), (25, 18.6)], hexc('#d6ccb2'))
    for _ in range(26):
        c.disc(r.uniform(9, 40), r.uniform(15, 21.6), .5, r.choice(('#8a8272', '#e8e0c8', '#5c564c')))
    c.line([(3.4, 19.2), (44.6, 18.8)], .7, '#e8dec4')
    # Blanket hanging over the edge.
    for i, col in enumerate(('#b8402c', '#f0dcb0', '#3c6c8c', '#f0dcb0', '#b8402c')):
        c.poly([(27 + i * 2.6, 14), (29.6 + i * 2.6, 14), (31 + i * 2.6, 24.6), (28.4 + i * 2.6, 24.6)], hexc(col))
    for i in range(7):
        c.line([(28.8 + i * 2, 24.4), (28.8 + i * 2, 26.6)], .7, '#e8d4a0')
    c.blob(16.4, 13.6, 7.6, 4, -.08, ('#8a3a12', '#d8702a', '#f8a858'), shift=.2)
    c.line([(10.4, 13.8), (22.4, 12.8)], .7, '#fcd494')
    c.line([(16, 10.2), (17, 17)], .7, '#fcd494')
    # A burdock leaf as a parasol.
    c.line([(38, 22), (36, 5)], 1.4, '#5c7a30')
    c.poly([(20, 6)] + curve((20, 6), (32, -3), (47, 6)) + curve((47, 8), (40, 6), (36, 8)) + curve((30, 6), (26, 7), (20, 6)), hexc('#4c8030'))
    c.poly([(21, 5.6)] + curve((21, 5.6), (30, -1.6), (36, 1.4)) + [(35, 5.8)], hexc('#84b44c'))
    for x in (25, 30.4, 41.6):
        c.line([(35.6, 1.6), (x, 6.4)], .6, '#b4d87c')
    grass_fringe(c, 4, 44, 30, 12, r)
    return finish(c, 'villa-lounge')


def villa_bar():
    """The insect bar: a bark-fronted counter with leaf bowls, acorn cups, a tap barrel and a lantern."""
    c = Canvas(54, 40)
    r = random.Random(4219)
    c.blob(27, 35, 24, 3, 0, GROUND_SHADOW, shift=.02)
    planks(c, [(6, 21), (48, 21), (48, 34), (6, 34)], 9, LARCH, r)
    for k in range(3):
        c.disc(13 + k * 14, 27.6, 3.4, '#4a2c14')
        c.disc(13 + k * 14, 27.6, 2.6, '#c8945a')
        ring(c, 13 + k * 14, 27.6, 1.5, .5, '#8a5a2c', 14)
    c.poly([(3, 20), (7, 16.4), (47, 16.4), (51, 20)], hexc('#d8a468'))
    c.poly([(3, 20), (51, 20), (51, 23), (3, 23)], hexc('#8c5a2c'))
    c.line([(3, 20.2), (51, 20.2)], .8, '#f4cc94')
    # Tap barrel.
    c.blob(13, 11, 7, 6, 0, ('#4a2a12', '#8c5a2c', '#c08c50'), shift=.16)
    c.disc(13, 11, 4.4, '#b07c44')
    ring(c, 13, 11, 5.4, 1, '#565e64', 24)
    for x in (10.6, 13, 15.4):
        c.line([(x, 7.4), (x, 14.6)], .5, '#7a4e24')
    c.line([(13, 14), (13, 17.4)], 1.6, '#e0b03c')
    # Bowls of berries, larvae and nuts.
    for bx, cols in ((27, ('#2c4c94', '#5478c8')), (37.6, ('#b82838', '#e85c5c'))):
        for k in range(6):
            c.disc(bx - 3.4 + (k % 4) * 2.2 + (k // 4) * 1.4, 14.6 - (k // 4) * 1.8, 1.4, cols[k % 2])
        c.poly([(bx - 6, 14.6)] + curve((bx - 5, 19), (bx, 20.4), (bx + 6, 14.6)), hexc('#3c7428'))
        c.line([(bx - 6, 14.8), (bx + 6, 14.8)], .9, '#94c858')
    # Lantern on a twig.
    c.line([(48, 21), (47.6, 5), (44.6, 3)], 1.4, '#5a3a1c')
    c.disc(44.4, 7, 3, '#e08c24')
    c.disc(44.2, 6.8, 2, '#ffe694')
    c.line([(42.6, 4.4), (46.2, 4.4)], 1, '#3c2814')
    grass_fringe(c, 5, 49, 36, 12, r)
    return finish(c, 'villa-bar')


def villa_leuchter():
    """The Glitzer chandelier: two brass rings on chains, candles lit, crystal drops and bottle caps."""
    s = Sprite(44, 38, seed=4220)
    brass = ('#6a440c', '#b8841e', '#ecbc44', '#fff0a4')
    s.shade(s.mask().line([(22, 1), (22, 13)], 1.4), brass, radius=1.)
    s.shade(s.mask().ellipse(22, 3, 3, 2), brass, radius=1.2)
    for x in (6, 38):
        s.paint(s.mask().line([(22, 5), (x, 17)], .8), '#c4943a')
    s.shade(s.mask().ellipse(22, 12, 8, 2.4).ellipse(22, 11.6, 6, 1.1, on=False), brass, radius=1.2)
    s.shade(s.mask().ellipse(22, 20, 18, 4.4).ellipse(22, 19.2, 15.4, 2.6, on=False), brass, radius=1.6)
    s.shade(s.mask().ellipse(22, 16.6, 2.8, 4.4), brass, radius=1.8)
    for x, y in ((5.4, 18), (13, 21.6), (22, 22.6), (31, 21.6), (38.6, 18)):
        s.shade(s.mask().poly([(x - 1.2, y - 6), (x + 1.2, y - 6), (x + 1.2, y), (x - 1.2, y)]), ('#c8bc9c', '#fff6e0', '#ffffff'), radius=1.)
        s.paint(s.mask().ellipse(x, y - 8.2, 1.5, 2.2), '#ffa42c')
        s.paint(s.mask().ellipse(x, y - 7.8, .8, 1.3), '#fff8c4')
    gems = (('#1c6c94', '#48b8e0', '#d4f6ff'), ('#8a1c30', '#e04c64', '#ffc4cc'), ('#7a5a10', '#ecc040', '#fff8c0'), ('#2c7434', '#64c85c', '#dcffcc'))
    for k, (x, y) in enumerate(((6, 26), (11.4, 29), (16.6, 31), (22, 33), (27.4, 31), (32.6, 29), (38, 26))):
        s.paint(s.mask().line([(x, y - 5), (x, y - 1)], .6), '#c4943a')
        d, b, l = gems[k % 4]
        s.paint(s.mask().poly([(x, y - 2.4), (x + 2.2, y + .6), (x, y + 4), (x - 2.2, y + .6)]), b)
        s.paint(s.mask().poly([(x, y - 2.4), (x + 2.2, y + .6), (x, y + 4)]), d)
        s.paint(s.mask().poly([(x, y - 2.4), (x - 2.2, y + .6), (x, y + .6)]), l)
    s.export(OUT / 'villa-leuchter.png')


def villa_reschen():
    """The Reschen trophy: the drowned tower cast in gold, blue enamel waves, a plate on the oak plinth."""
    s = Sprite(34, 48, seed=4221)
    gold = ('#7a4c0c', '#c48c20', '#f0c444', '#fff2ac')
    oak = ('#3a200e', '#6e4220', '#a06a38')
    s.paint(s.mask().ellipse(17, 44, 13, 2.4), '#26281e')
    s.shade(s.mask().poly([(5, 38), (29, 38), (30.4, 44.4), (3.6, 44.4)]), oak, radius=2.4)
    s.shade(s.mask().poly([(7, 34.6), (27, 34.6), (28, 38.4), (6, 38.4)]), oak, radius=1.8, bias=.1)
    s.shade(s.mask().poly([(12, 39.6), (22, 39.6), (22, 43), (12, 43)]), gold, radius=1.6)
    s.paint(s.mask().line([(13.6, 41.3), (20.4, 41.3)], .8), '#6a440c')
    s.shade(s.mask().poly([(11.4, 17), (22.6, 17), (22.6, 34), (11.4, 34)]), gold, radius=3.6)
    s.paint(s.mask().poly([(20.6, 18), (22.6, 18), (22.6, 34), (20.6, 34)]), gold[1])
    s.shade(s.mask().poly([(9.8, 17.6), (17, 4.6), (24.2, 17.6)]), gold, radius=2.6)
    s.paint(s.mask().poly([(18, 6.6), (24, 17.4), (19.4, 17.4)]), gold[1])
    s.paint(s.mask().line([(17, 1), (17, 6)], 1), gold[2])
    s.paint(s.mask().line([(15.2, 2.8), (18.8, 2.8)], 1), gold[2])
    for x in (14.4, 19):
        s.paint(s.mask().poly([(x - 1.5, 25)] + [(x - 1.5, 21.4), (x, 19.4), (x + 1.5, 21.4)] + [(x + 1.5, 25)]), '#5a340c')
    s.paint(s.mask().ellipse(16.8, 28.4, 2, 2), '#fff8dc')
    s.paint(s.mask().line([(16.8, 27.2), (16.8, 28.4), (17.8, 28.8)], .6), '#5a340c')
    s.shade(s.mask().poly([(5.4, 35)] + curve((5.4, 32), (8, 29.4), (11, 32)) + curve((14, 35), (15, 30), (18, 32)) + curve((21, 34.4), (24, 28.4), (28.6, 32.6)) + [(28.6, 35.4)]), ('#12406c', '#2478b0', '#6cc4e8'), radius=1.6)
    for x, y in ((8, 32), (17, 32.6), (25, 32)):
        s.pixel(x, y, '#ffffff')
    s.export(OUT / 'villa-reschen.png')


ALL = {
    'bozen-museum': bozen_museum,
    'walther-park': walther_park,
    'zeltfest': zeltfest,
    'glurns-tor': glurns_tor,
    'biathlon-stand': biathlon_stand,
    'seceda-turnstile': seceda_turnstile,
    'vinschger-bahn': vinschger_bahn,
    'ersatzbus': ersatzbus,
    'piaggio-ape': piaggio_ape,
    'piaggio-ape-road': lambda: piaggio_ape('piaggio-ape-road', road=True),
    'piaggio-ape-road-2': lambda: piaggio_ape('piaggio-ape-road-2', road=True, spin=math.tau / 8),
    'krampus-mask': krampus_mask,
    'watten-barrel': watten_barrel,
    'palabirne': palabirne,
    'waal-dam': waal_dam,
    'ortsschild': ortsschild,
    'ortsschild-bozen': lambda: ortsschild('ortsschild-bozen', ('BOZEN', 'BOLZANO')),
    'marende-board': marende_board,
    'drei-zinnen': drei_zinnen,
    'kloster-saeben': kloster_saeben,
    'villa-sonnenschein': villa_sonnenschein,
    'reschensee-turm': reschensee_turm,
    'munich-suv': munich_suv,
    'alpine-ebike': alpine_ebike,
    'vespa-scooter': vespa_scooter,
    'vintage-oldtimer': vintage_oldtimer,
    'vintage-oldtimer-road': lambda: vintage_oldtimer('vintage-oldtimer-road', road=True),
    'vintage-oldtimer-road-2': lambda: vintage_oldtimer('vintage-oldtimer-road-2', road=True, spin=math.tau / 16),
    'cyber-mower': cyber_mower,
    'immo-vault': immo_vault,
    'immo-drone': immo_drone,
    'photo-spot': photo_spot,
    'guard-lantern': guard_lantern,
    'grasshopper': grasshopper,
    'vernatsch-grape': vernatsch_grape,
    'glitzer-gem': glitzer_gem,
    'hiker-pack': hiker_pack,
    'villa-moos': villa_moos,
    'villa-lounge': villa_lounge,
    'villa-bar': villa_bar,
    'villa-leuchter': villa_leuchter,
    'villa-reschen': villa_reschen,
    'cable-box': cable_box,
    'loot-bundle': loot_bundle,
    'hedgehog-gap': hedgehog_gap,
    'stoney-gate': stoney_gate,
    'dry-stone-wall': dry_stone_wall,
    'larch-post-v': larch_post_v,
    'rosi-lifeguard': rosi_lifeguard,
}


if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for name in names:
        ALL[name]()
