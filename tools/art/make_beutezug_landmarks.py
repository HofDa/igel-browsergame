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
    plaster,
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
    """Sleek 3/4 Munich touring hybrid SUV with roof box, alloy tyres, LED lights & grass fringe."""
    c = Canvas(124, 74)
    r = random.Random(4205)
    ground = 68
    c.blob(62, ground, 56, 4.5, 0, GROUND_SHADOW, shift=.02)
    navy = ('#182436', '#283c54', '#466180')
    anth = ('#16181a', '#2c3034', '#4e545a')
    # Far tyres (3/4 perspective!)
    lug_tyre(c, 34, ground - 12, 11, '#b8c0c6', r, far=True)
    lug_tyre(c, 96, ground - 12, 11, '#b8c0c6', r, far=True)
    # Rooftop ski/luggage box (3/4 oblique)
    c.poly([(44, 16), (94, 16), (102, 12), (52, 12)], hexc('#687078'))
    c.poly([(44, 16), (94, 16), (95, 22), (43, 22)], hexc('#383e44'))
    c.poly([(94, 16), (102, 12), (102, 18), (95, 22)], hexc('#22262a'))
    c.line([(46, 22), (96, 22)], 1.2, '#141618')
    # Sculpted 3/4 SUV body (hood, beltline, rear hatch, receding roof & rear quarter)
    c.poly([(36, 25), (96, 24), (106, 20), (48, 21)], hexc(navy[2]))
    c.poly([(10, 56), (11, 41), (18, 37), (34, 35), (42, 24), (96, 24), (106, 37), (108, 56)], hexc(navy[1]))
    c.poly([(106, 37), (115, 33), (115, 51), (108, 56)], hexc(navy[0]))
    c.poly([(11, 41), (34, 35), (42, 37), (13, 44)], hexc(navy[2]))
    # Lower anthracite cladding & side shoulder crease
    rect(c, 10, 52, 108, 57, anth[0])
    c.line([(16, 44), (102, 42)], .8, '#5c7898')
    c.line([(16, 45), (102, 43)], .5, navy[0])
    # Dark greenhouse windows with diagonal glare & black pillars
    glass_pane(c, [(37, 36), (44, 26), (59, 26), (59, 36)])
    glass_pane(c, [(62, 26), (82, 26), (82, 36), (62, 36)])
    glass_pane(c, [(85, 26), (95, 26), (102, 36), (85, 36)])
    for px in (60.5, 83.5):
        c.line([(px, 25), (px, 37)], 1.5, '#121416')
    # Door handles, side mirror, chrome grille & sharp LED lights
    c.line([(57, 41), (62, 41)], 1.1, '#9aa6b0')
    c.line([(80, 40.5), (85, 40.5)], 1.1, '#9aa6b0')
    rect(c, 37, 35, 42, 38.5, navy[2])
    c.poly([(8, 43), (14, 42), (14, 53), (8, 53)], hexc('#141618'))
    for gy in (45, 48, 51):
        c.line([(8.8, gy), (13.4, gy)], .5, '#8a929a')
    c.poly([(11, 39.5), (19, 38.5), (19, 41.5), (11, 42.2)], hexc('#e8f4fc'))
    rect(c, 102, 40, 108, 44, '#a82226')
    c.line([(103, 41), (107, 41)], .8, '#e65a5e')
    # Near alloy tyres + flared anthracite wheel arches
    for wx in (28, 90):
        c.disc(wx, ground - 11, 13, anth[0])
        lug_tyre(c, wx, ground - 11, 11.5, '#b8c0c6', r)
    grass_fringe(c, 6, 118, ground + 1, 24, r)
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
    """Delicate vintage South Tyrol Vespa scooter matching ebike_charger 1:1 scale."""
    c = Canvas(62, 46)
    r = random.Random(4207)
    ground = 41
    c.blob(31, ground, 25, 2.8, 0, GROUND_SHADOW, shift=.02)
    red = ('#6a1c20', '#a62e32', '#cf5256')
    for wx in (16, 46):
        ring(c, wx, ground - 7, 6.8, 2.0, '#181a1c')
        c.disc(wx, ground - 7, 4.4, '#c8c4b6')
        c.disc(wx, ground - 7, 1.8, '#4a4e52')
    # Sculpted curved Vespa legshield, floorboard & rounded rear cowling
    c.poly([(14, 30), (18, 16), (23, 16), (22, 34), (36, 34), (40, 24), (53, 26), (54, 34), (38, 37), (19, 37)], hexc(red[1]))
    c.poly([(40, 24), (53, 26), (51, 29), (40, 28)], hexc(red[2]))
    c.poly([(14, 30), (18, 16), (20, 16), (16.5, 30)], hexc(red[2]))
    c.poly([(22, 34), (38, 34), (38, 37), (22, 37)], hexc(red[0]))
    # Tan leather saddle & chrome luggage rack
    c.poly([(30, 21), (48, 20.5), (49, 25), (31, 25)], hexc('#8a5c34'))
    c.poly([(31, 21), (47, 20.5), (47, 22.8), (31, 22.8)], hexc('#b88454'))
    c.line([(49, 23), (56, 22), (55, 27)], 1.2, '#b4bcc2')
    # Handlebars & chrome round headlamp
    c.line([(20, 16), (21.5, 11), (26, 12)], 1.8, '#9aa4ac')
    c.disc(17.5, 12.5, 3.2, '#3a4046')
    c.disc(16.8, 12.5, 2.1, '#f4ecc4')
    grass_fringe(c, 5, 57, ground + 1, 14, r)
    return finish(c, 'vespa-scooter')


def vintage_oldtimer():
    """1970s cream-and-burgundy 3/4 Alpine touring convertible matching tractor scale."""
    c = Canvas(114, 60)
    r = random.Random(4208)
    ground = 54
    c.blob(57, ground, 52, 4.0, 0, GROUND_SHADOW, shift=.02)
    cream = ('#8e8064', '#c8ba98', '#e6dac0')
    burg = ('#4a161e', '#782632', '#9e404d')
    lug_tyre(c, 30, ground - 10, 9.2, '#d8d0bc', r, far=True)
    lug_tyre(c, 92, ground - 10, 9.2, '#d8d0bc', r, far=True)
    # Rear deck & receding 3/4 trunk/bonnet plane
    c.poly([(14, 29), (42, 27), (86, 27), (104, 29), (98, 33), (10, 33)], hexc(cream[2]))
    c.poly([(10, 45), (11, 33), (38, 30), (84, 30), (100, 33), (101, 45)], hexc(cream[1]))
    c.poly([(100, 33), (106, 29), (106, 42), (101, 45)], hexc(cream[0]))
    # Burgundy lower touring stripe & chrome trim
    rect(c, 10, 40, 101, 46, burg[1])
    c.line([(11, 40), (101, 40)], .7, '#d4dce2')
    # Open-top tan leather cockpit, steering wheel & angled chrome windscreen
    c.poly([(46, 31), (76, 31), (74, 22), (65, 22), (62, 28), (48, 28)], hexc('#6e4020'))
    c.poly([(65, 22), (74, 22), (73, 24.5), (65, 24.5)], hexc('#9a6238'))
    c.line([(46, 29), (50, 23)], 1.2, '#1a1c1e')
    c.poly([(38, 31), (45, 20), (50, 19), (44, 31)], hexc('#293e4a'))
    c.line([(38, 31), (45, 20), (50, 19)], 1.6, '#c4ccd2')
    c.line([(41, 29), (46, 21)], .7, '#7ca2b4')
    # Chrome bumpers, grille & round warm headlamp / ruby taillight
    rect(c, 6, 42, 13, 45.5, '#c4ccd2')
    rect(c, 98, 42, 106, 45.5, '#c4ccd2')
    c.disc(12.5, 36, 2.6, '#f4ebc0')
    c.disc(99, 36, 2.2, '#a82226')
    lug_tyre(c, 25, ground - 9, 9.5, '#e2dac6', r)
    lug_tyre(c, 86, ground - 9, 9.5, '#e2dac6', r)
    grass_fringe(c, 6, 108, ground + 1, 20, r)
    return finish(c, 'vintage-oldtimer')


def ersatzbus():
    """South Tyrol SAD Schienenersatz-Bus in 3/4 perspective: muted alpine ochre-yellow & pine green."""
    c = Canvas(148, 80)
    r = random.Random(4108)
    ground = 74
    c.blob(74, ground, 68, 4.8, 0, GROUND_SHADOW, shift=.02)
    yel = ('#9a7a1c', '#d2ab32', '#ebd068')
    grn = ('#184230', '#2b6a4e', '#4c9072')
    # Far tyres
    lug_tyre(c, 36, ground - 12, 11, '#b8c0c6', r, far=True)
    lug_tyre(c, 114, ground - 12, 11, '#b8c0c6', r, far=True)
    # 3/4 Roof with HVAC pods
    c.poly([(14, 22), (132, 22), (140, 17), (24, 17)], hexc('#c4beb0'))
    for ax in (44, 88):
        c.poly([(ax, 18), (ax + 24, 18), (ax + 28, 15), (ax + 4, 15)], hexc('#949088'))
        rect(c, ax, 18, ax + 24, 21.5, '#6e6c66')
    # Main side body & shaded receding rear wall
    c.poly([(10, 62), (12, 24), (16, 21), (132, 21), (134, 62)], hexc(yel[1]))
    c.poly([(132, 21), (140, 17), (140, 56), (134, 62)], hexc(yel[0]))
    rect(c, 10, 48, 134, 62, grn[1])
    c.poly([(134, 48), (140, 43), (140, 56), (134, 62)], hexc(grn[0]))
    c.line([(12, 48), (134, 48)], .9, '#e8e4d4')
    # Front destination matrix + tinted wraparound windscreen + 5 passenger windows with diagonal glare!
    rect(c, 14, 24, 34, 28.5, '#14181a')
    c.line([(16, 26.2), (31, 26.2)], 1.1, '#f0b840')
    glass_pane(c, [(13, 30), (26, 30), (26, 46), (12, 46)])
    for wx in (30, 50, 70, 90, 110):
        glass_pane(c, [(wx, 29), (wx + 17, 29), (wx + 17, 45), (wx, 45)])
    # Folding bus door seam, wing mirror, headlights & rear brake light
    c.line([(28, 28), (28, 60)], 1.0, '#18241e')
    c.line([(12, 31), (7, 30)], .9, '#1a1c1e')
    rect(c, 5.5, 28, 8, 35, '#1a1c1e')
    c.disc(13, 55, 2.2, '#f4ecc0')
    rect(c, 131, 51, 134, 57, '#a82226')
    # Near wheels
    for wx in (31, 108):
        c.disc(wx, ground - 11, 12.5, '#1a1c1e')
        lug_tyre(c, wx, ground - 11, 11, '#b8c0c6', r)
    grass_fringe(c, 6, 142, ground + 1, 26, r)
    return finish(c, 'ersatzbus')


def vinschger_bahn():
    """December 2026 electrified Vinschger Bahn FLIRT train car in 3/4 perspective."""
    c = Canvas(172, 60)
    r = random.Random(4107)
    # Ballast sleepers underneath
    c.blob(86, 54, 82, 3.2, 0, GROUND_SHADOW, shift=.02)
    for sx in range(8, 166, 10):
        rect(c, sx, 51, sx + 5, 54, '#4a3d30')
    c.line([(4, 52), (168, 52)], 1.2, '#7c868c')
    # Folding overhead pantograph collector on roof!
    c.line([(86, 15), (72, 9), (88, 4)], 1.4, '#3a4248')
    c.line([(76, 4), (100, 4)], 1.6, '#b4bec4')
    # 3/4 roof & sleek cream/slate/pine-green South Tyrolmobil livery
    c.poly([(14, 17), (158, 17), (165, 13), (22, 13)], hexc('#b4b8b4'))
    c.poly([(6, 46), (11, 20), (18, 16), (158, 16), (162, 46)], hexc('#e2dfd2'))
    c.poly([(158, 16), (165, 13), (167, 42), (162, 46)], hexc('#9c9a8e'))
    rect(c, 8, 37, 162, 46, '#2b6a4e')
    c.line([(9, 36.5), (162, 36.5)], 1.2, '#d2ab32')
    # Tinted cab + passenger windows with diagonal glass reflection
    glass_pane(c, [(10, 34), (15, 20), (26, 20), (24, 34)])
    for wx in (32, 52, 72, 94, 114, 134):
        glass_pane(c, [(wx, 21), (wx + 16, 21), (wx + 16, 33), (wx, 33)])
    # Door seams, headlamp & dark bogie wheelsets
    for dx in (69, 131):
        c.line([(dx, 19), (dx, 45)], .8, '#5a6266')
    c.disc(9, 41, 1.8, '#f4ecc0')
    for bx in (26, 42, 128, 144):
        c.disc(bx, 48, 4.4, '#24282c')
        c.disc(bx, 48, 2.2, '#687078')
    return finish(c, 'vinschger-bahn')


def cyber_mower():
    """Elon Maus's angular brushed-steel 3/4 Cyber-Mäher MK-VI matching tractor & steel palettes."""
    c = Canvas(108, 70)
    r = random.Random(4209)
    ground = 64
    c.blob(54, ground, 48, 4.4, 0, GROUND_SHADOW, shift=.02)
    steel = ('#384048', '#6a747e', '#a4aeb8')
    # Far rugged tyres (3/4 depth)
    lug_tyre(c, 34, ground - 11, 10, '#7a2c38', r, far=True)
    lug_tyre(c, 88, ground - 11, 10, '#7a2c38', r, far=True)
    # Brushed steel underside cutting blades
    for bx in range(24, 86, 11):
        c.poly([(bx, 55), (bx + 5, 62), (bx + 9, 55)], hexc('#9ca6b0'))
    # Faceted 3/4 brushed-steel Cybertruck wedge hull (lit left, mid front, dark right)
    c.poly([(10, 54), (24, 28), (54, 14), (52, 36)], hexc(steel[2]))
    c.poly([(54, 14), (88, 28), (94, 54), (52, 36)], hexc(steel[1]))
    c.poly([(88, 28), (98, 24), (102, 49), (94, 54)], hexc(steel[0]))
    c.poly([(10, 54), (52, 36), (94, 54)], hexc('#525b64'))
    # Brushed-steel micro-grain lines & sharp armor crease
    for _ in range(45):
        gx, gy = r.uniform(22, 86), r.uniform(26, 50)
        c.line([(gx, gy), (gx + r.uniform(3, 7), gy)], .4, r.choice(('#88929c', '#485058')))
    c.line([(12, 41), (92, 41)], 1.2, '#1e242a')
    # Recessed dark armored visor + muted crimson scanner beam
    c.poly([(22, 34), (54, 21), (82, 34), (78, 39), (26, 39)], hexc('#14181c'))
    c.line([(28, 36), (76, 36)], 2.2, '#b82840')
    c.line([(36, 36), (68, 36)], 1.0, '#f08898')
    # Roof energy shield emitter antenna
    pole(c, 54, 5, 54, 15, 2.0, STEEL, r)
    c.disc(54, 5.2, 2.8, '#5eb8c4')
    c.disc(53.4, 4.6, 1.1, '#daf8fc')
    # Near rugged off-road tyres
    lug_tyre(c, 26, ground - 10, 10.5, '#9e3042', r)
    lug_tyre(c, 80, ground - 10, 10.5, '#9e3042', r)
    grass_fringe(c, 6, 102, ground + 1, 22, r)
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
        c.poly(gothic(ax, ground, 14, 25), hexc('#382d22'))
    # Upper-floor shuttered timber windows + glowing Ötzi glacier display vitrine!
    window(c, 26, 62, 12, 14, lit=True, shutters=('#2a4d30', '#44784c'))
    window(c, 90, 62, 12, 14, lit=True, shutters=('#2a4d30', '#44784c'))
    rect(c, 45, 53, 73, 72, '#3a2a1c')
    rect(c, 47, 55, 71, 70, '#5a94a8')
    rect(c, 47, 55, 71, 60, '#8cc2d4')
    c.blob(56, 65, 2.8, 4.4, 0, ('#523820', '#7e5834', '#a87c4e'), shift=.15)
    c.line([(63, 68), (66, 58)], 1.0, '#6e4c26')
    c.poly([(64.5, 58), (68.5, 57), (67, 60.5)], hexc('#b8783c'))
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
    """Contemporary 3/4 Bozen Walther-Maus-Park limestone & tinted-glass arcade matching modern_winery."""
    c = Canvas(142, 114)
    r = random.Random(4102)
    ground, top = 107, 26
    x0, x1 = 10, 102
    dx, dy = 28, -14
    c.blob(70, ground, 64, 5, 0, GROUND_SHADOW, shift=.02)
    # Pale Dolomite limestone facade & shaded receding side wall
    side = [(x1, top), (x1 + dx, top + dy), (x1 + dx, ground + dy), (x1, ground)]
    plaster(c, side, PLASTER_SIDE, 120, r)
    front = [(x0, top), (x1, top), (x1, ground), (x0, ground)]
    plaster(c, front, PLASTER_CREAM, 160, r)
    # Recessed tinted glass curtain wall with steel mullions & warm interior glow
    glass_pane(c, [(x0 + 6, top + 12), (x1 - 6, top + 12), (x1 - 6, ground - 26), (x0 + 6, ground - 26)])
    for mx in range(x0 + 20, x1 - 8, 18):
        c.line([(mx, top + 12), (mx, ground - 26)], 1.2, STEEL[0])
    c.line([(x0 + 6, top + 34), (x1 - 6, top + 34)], 1.2, STEEL[0])
    # Warm ground-floor retail gallery & slender limestone piers
    rect(c, x0 + 6, ground - 24, x1 - 6, ground, '#1e2428')
    rect(c, x0 + 8, ground - 22, x1 - 8, ground - 2, '#d8a454')
    rect(c, x0 + 8, ground - 22, x1 - 8, ground - 16, '#f0cc84')
    for px in (x0 + 6, x0 + 34, x0 + 62, x1 - 12):
        rect(c, px, ground - 25, px + 6, ground, '#cbc4b2')
    # Flat cantilevered green roof parapet (like modern_winery)
    c.poly([(x0 - 2, top - 2), (x1 + 2, top - 2), (x1 + dx + 2, top + dy - 2), (x0 + dx - 2, top + dy - 2)], hexc('#4a5e2c'))
    rect(c, x0 - 2, top - 2, x1 + 2, top + 3, '#a49e90')
    c.poly([(x1 + 2, top - 2), (x1 + dx + 2, top + dy - 2), (x1 + dx + 2, top + dy + 3), (x1 + 2, top + 3)], hexc('#6c685e'))
    # Tiny stylized gold mouse emblem on parapet
    c.disc(56, top + 6, 3.2, '#b88c2c')
    c.disc(53, top + 3.2, 1.5, '#d4aa46')
    c.disc(59, top + 3.2, 1.5, '#d4aa46')
    grass_fringe(c, 8, 134, ground + 1, 20, r)
    return finish(c, 'walther-park')


def zeltfest():
    """3/4 Pustertal Musikkapelle festival tent with weathered red-cream canvas, larch posts & benches."""
    c = Canvas(168, 108)
    r = random.Random(4103)
    ground, eave = 101, 50
    x0, x1 = 12, 132
    dx, dy = 22, -11
    c.blob(84, ground, 76, 5.5, 0, GROUND_SHADOW, shift=.02)
    # Warm lantern-lit interior wood stage & recessed canvas backdrop
    c.poly([(x0 + 6, eave), (x1 - 4, eave), (x1 - 4, ground), (x0 + 6, ground)], hexc('#6e4824'))
    c.poly([(x0 + 10, eave + 3), (x1 - 8, eave + 3), (x1 - 8, ground - 2), (x0 + 10, ground - 2)], hexc('#b87c34'))
    c.poly([(x0 + 18, eave + 6), (x1 - 16, eave + 6), (x1 - 16, ground - 6), (x0 + 18, ground - 6)], hexc('#e0a84a'))
    # Shaded right canvas gable wall
    c.poly([(x1 - 4, eave), (x1 + dx - 4, eave + dy), (x1 + dx - 4, ground + dy), (x1 - 4, ground)], hexc('#786c5c'))
    # Wooden Biertisch benches & tables inside using planks()
    for bx in (24, 62, 98):
        planks(c, [(bx, 82), (bx + 26, 82), (bx + 26, 87), (bx, 87)], 2, LARCH, r, vertical=False)
        for lx in (bx + 3, bx + 22):
            pole(c, lx, 87, lx, ground, 2.0, LARCH_DARK, r)
    # Gleaming brass tuba silhouette on bandstand
    c.blob(72, 71, 6, 4.8, -.2, ('#7a5414', '#bd8c2a', '#e6c054'), shift=.2)
    # Larch timber support poles
    for px in (x0 + 4, x1 - 4):
        pole(c, px, eave, px, ground, 3.4, LARCH, r)
    # 3/4 striped pitched canvas roof (muted Tyrolean crimson & warm unbleached linen!)
    roof_f = [(x0 - 4, eave + 2), (x1 + 2, eave + 2), (x1 - 10 + dx * .5, 16), (x0 + 12 + dx * .5, 16)]
    stripes = 10
    for i in range(stripes):
        sub = qsub(roof_f, i / stripes, 0, (i + 1) / stripes, 1)
        col = '#9e2e28' if i % 2 == 0 else '#dfd5be'
        c.poly(sub, hexc(col))
        c.poly(qsub(sub, 0, .75, 1, 1), hexc(mix(col, '#1c120c', .18)))
    # Shaded right roof slope
    c.poly([(x1 + 2, eave + 2), (x1 + dx + 2, eave + dy + 2), (x1 - 10 + dx * .5, 16)], hexc('#68201c'))
    # Warm string fairy lights draped along front eave
    for i in range(9):
        lx = x0 + 6 + i * 14
        ly = eave + 4 + math.sin(i * 1.1) * 2.2
        c.disc(lx, ly, 1.8, '#ffdf88')
        c.disc(lx, ly, .9, '#fff7d4')
    # Tiny red-white Tyrolean pennant at ridge
    pole(c, 82, 4, 82, 16, 1.4, LARCH, r)
    c.poly([(83, 5), (96, 8), (83, 11)], hexc('#a62c28'))
    c.poly([(83, 8), (94, 8), (83, 11)], hexc('#e6dfd0'))
    grass_fringe(c, 8, 160, ground + 1, 26, r)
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
    rect(c, xm - 5, 58, xm + 5, 68, '#dfd8c4')
    c.disc(xm, 63, 2.4, '#a62a24')
    grass_fringe(c, 10, 126, ground + 1, 22, r)
    return finish(c, 'glurns-tor')


def biathlon_stand():
    """3/4 Olympia 2026 Antholz larch-timber biathlon shooting stand with 5 mechanical discs."""
    c = Canvas(136, 76)
    r = random.Random(4105)
    ground, eave = 70, 26
    x0, x1 = 10, 114
    dx, dy = 16, -8
    c.blob(68, ground, 62, 4.5, 0, GROUND_SHADOW, shift=.02)
    # Recessed wooden back wall & timber posts
    planks(c, [(x0 + 4, eave), (x1 - 4, eave), (x1 - 4, ground), (x0 + 4, ground)], 10, LARCH_DARK, r)
    planks(c, [(x1 - 4, eave), (x1 + dx - 4, eave + dy), (x1 + dx - 4, ground + dy), (x1 - 4, ground)], 3, LARCH_DARK, r)
    # Heavy snow-rimmed mechanical target board holding 5 dark steel targets!
    rect(c, 18, 34, 106, 52, '#d8d6cc')
    rect(c, 20, 36, 104, 50, '#20262c')
    for i in range(5):
        tx = 29 + i * 16.5
        c.disc(tx, 43, 5.2, '#e4e0d4')
        c.disc(tx, 43, 3.8, '#161a1e')
        if i in (0, 2):
            c.disc(tx, 43, 3.8, '#e4e0d4')  # flipped white hit targets!
    # Larch timber shooting counter & support posts
    planks(c, [(x0 + 2, 56), (x1 - 2, 56), (x1 - 2, 62), (x0 + 2, 62)], 2, LARCH, r, vertical=False)
    for px in (x0 + 4, x1 - 4):
        pole(c, px, eave, px, ground, 3.2, LARCH, r)
    # Overhanging shingled alpine timber roof with organic snowdrifts along ridge & eave!
    roof_f = [(x0 - 4, eave + 2), (x1 + 2, eave + 2), (x1 + dx - 2, 10), (x0 + dx - 4, 10)]
    shingles(c, roof_f, 4, 13, TILE_DARK, r, moss=.04)
    snow = ('#a8b6c0', '#cfdbe2', '#eaf2f6')
    dabs(c, 42, 14, 24, 3.2, 22, snow, r, blob=True)
    dabs(c, 92, 15, 22, 3.0, 20, snow, r, blob=True)
    grass_fringe(c, 8, 128, ground + 1, 20, r)
    return finish(c, 'biathlon-stand')


def drei_zinnen():
    """Painterly Dolomites Drei Zinnen massif: razor-faceted Enrosadira limestone spires & couloirs."""
    c = Canvas(238, 126)
    r = random.Random(4201)
    # Wide Dolomite scree apron at foot
    c.poly([(10, 120), (36, 98), (204, 98), (228, 120)], hexc('#686258'))
    for _ in range(70):
        sx, sy = r.uniform(22, 214), r.uniform(102, 119)
        c.blob(sx, sy, r.uniform(2, 4.2), r.uniform(1.1, 2.0), 0, MASONRY_TONES[int(sx) % 3], shift=.14)
    # Three unmistakable Dolomites towers with crisp sunlit limestone facets & alpine violet-slate shadow planes!
    peaks = [
        (56, 26, 28, 104),   # Kleine Zinne
        (118, 10, 38, 104),  # Große Zinne
        (182, 22, 32, 104),  # Westliche Zinne
    ]
    rose_lit = ('#a4786c', '#c89e90', '#e4c4b2')
    slate_sh = ('#383844', '#505060', '#6e6c7e')
    for cx, top, hw, bot in peaks:
        # Outer left/right silhouettes
        c.poly([(cx - hw, bot), (cx - hw * .62, top + 16), (cx, top), (cx + 3, bot)], hexc(rose_lit[1]))
        c.poly([(cx, top), (cx + hw * .64, top + 18), (cx + hw, bot), (cx + 2, bot)], hexc(slate_sh[1]))
        # Crisp angular ridge facets (sunlit western ribs + deep vertical couloir shadows!)
        c.poly([(cx - hw * .78, bot), (cx - hw * .48, top + 24), (cx - hw * .22, top + 10), (cx - hw * .18, bot)], hexc(rose_lit[2]))
        c.poly([(cx - hw * .24, bot), (cx - hw * .18, top + 14), (cx, top), (cx + 2, bot)], hexc(rose_lit[0]))
        c.poly([(cx + 2, bot), (cx + hw * .18, top + 16), (cx + hw * .44, top + 26), (cx + hw * .55, bot)], hexc(slate_sh[0]))
        c.poly([(cx + hw * .48, bot), (cx + hw * .46, top + 28), (cx + hw * .64, top + 18), (cx + hw, bot)], hexc(slate_sh[2]))
        # Subtle stratified Dolomite bedding bands & fine vertical fissures (strictly inside peak silhouette)
        for band in range(6):
            t = (band + 1.6) / 7.8
            ly = top + (bot - top) * t
            # Interpolate exact silhouette width along left/right edges so no band overhangs the summit!
            sh_y = top + 16
            if ly < sh_y:
                frac = max(0.08, (ly - top) / 16.0) * 0.56
            else:
                frac = 0.56 + 0.38 * ((ly - sh_y) / max(1.0, bot - sh_y))
            lx0 = cx - hw * frac
            lx1 = cx + hw * frac
            c.line([(lx0, ly), (cx + 2, ly + 1.2)], .8, rose_lit[0] if band % 2 else rose_lit[2])
            c.line([(cx + 2, ly + 1.2), (lx1, ly - .8)], .8, slate_sh[0])
        for fx in (-.35, -.12, .22, .45):
            c.line([(cx + hw * fx, top + 24), (cx + hw * fx * 1.15, bot - 4)], .6, '#2e2b34')
    # Steep snowfields wedged in the saddles between the three towers
    for sx, sy in ((85, 86), (151, 84)):
        c.poly([(sx - 14, 104), (sx - 4, sy), (sx + 8, sy + 2), (sx + 16, 104)], hexc('#d8dce0'))
        c.poly([(sx, sy + 1), (sx + 8, sy + 2), (sx + 16, 104), (sx + 2, 104)], hexc('#9ca6b2'))
    return finish(c, 'drei-zinnen')


def kloster_saeben():
    """Painterly Eisacktal Säbener Berg rocky crag topped with 3/4 whitewashed monastery & spire."""
    c = Canvas(214, 120)
    r = random.Random(4202)
    # Steep craggy Eisacktal porphyry mountain rock with stone strata
    rock = [(14, 114), (44, 62), (76, 44), (144, 44), (176, 66), (202, 114)]
    c.poly(rock, hexc('#544e44'))
    c.poly([(14, 114), (44, 62), (76, 44), (112, 44), (110, 114)], hexc('#6e6658'))
    for _ in range(95):
        rx, ry = r.uniform(34, 180), r.uniform(50, 112)
        if ry > 46 + abs(rx - 108) * .55:
            c.blob(rx, ry, r.uniform(2.5, 5.5), r.uniform(1.6, 3.2), r.uniform(-.2, .2), MASONRY_TONES[int(rx) % 3], shift=.16)
    # Terraced sunlit vineyard scrub & dark cypress trees on the slope
    for vx, vy in ((54, 96), (86, 84), (132, 88), (160, 100)):
        dabs(c, vx, vy, 12, 4, 14, ('#2a441e', '#46682c', '#6a8a3e'), r)
    for cx, cy in ((66, 62), (148, 66), (162, 74)):
        c.blob(cx, cy, 2.6, 8.5, 0, ('#1a3018', '#2c4c26', '#466a38'), shift=.15)
    # 3/4 Whitewashed Kloster Säben buildings perched atop the crag
    plaster(c, [(74, 24), (136, 24), (136, 48), (74, 48)], PLASTER_CREAM, 60, r)
    plaster(c, [(136, 24), (148, 18), (148, 42), (136, 48)], PLASTER_SIDE, 35, r)
    shingles(c, [(72, 25), (138, 25), (145, 14), (82, 14)], 3, 10, TILE_RED, r, moss=.05)
    for wx in (82, 94, 106, 118, 128):
        rect(c, wx, 31, wx + 3.5, 37, '#22201c')
    # Slender monastery church bell tower rising above the ridge
    plaster(c, [(112, 12), (124, 12), (124, 34), (112, 34)], PLASTER_CREAM, 20, r)
    c.poly([(111, 13), (118, 2), (125, 13)], hexc('#8c3c26'))
    rect(c, 116.5, 15, 119.5, 20, '#1e1c18')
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
    c.blob(xm, ground - 11, 8.5, 7.2, 0, ('#9c561a', '#d88a2c', '#f4c65e'), shift=.2)
    # Warm timber shuttered cottage windows flanking the arch
    window(c, 34, 80, 13, 14, lit=True, shutters=('#2e4a28', '#4c743e'))
    window(c, 106, 80, 13, 14, lit=True, shutters=('#2e4a28', '#4c743e'))
    # Gable woodwork & rustic larch veranda posts
    gable_planks(c, xm, 24, x0, x1, eave, 12, LARCH, r)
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
    c.blob(58, water_y + 2, 52, 12, 0, ('#183c52', '#265874', '#3c7a98'), shift=.08)
    for ry, rw in ((water_y - 4, 38), (water_y + 1, 46), (water_y + 6, 32)):
        c.line([(58 - rw, ry), (58 + rw, ry)], 1.0, '#78b4cc')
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
    """Delicate wrought-iron courtyard lantern post matching lantern (18x30) & promenade-lamp."""
    c = Canvas(26, 44)
    r = random.Random(4212)
    c.blob(13, 40, 8, 2.2, 0, GROUND_SHADOW, shift=.02)
    pole(c, 13, 21, 13, 40, 2.2, STEEL, r)
    rect(c, 9, 37, 17, 40, '#2a2e32')
    # Fine wrought-iron lantern cage + warm glowing candle glass
    c.poly([(7.5, 12), (18.5, 12), (17.2, 22), (8.8, 22)], hexc('#1c2024'))
    c.poly([(9, 13), (17, 13), (16, 20.8), (10, 20.8)], hexc('#e8b246'))
    c.poly([(11, 14), (15, 14), (14.5, 19.5), (11.5, 19.5)], hexc('#fff0b0'))
    c.line([(13, 12.5), (13, 21.5)], .7, '#1c2024')
    c.poly([(6, 12), (13, 6), (20, 12)], hexc('#262c30'))
    c.disc(13, 5.2, 1.2, '#5a6268')
    grass_fringe(c, 5, 21, 41, 8, r)
    return finish(c, 'guard-lantern')


def cable_box():
    """3/4 weathered galvanized Alpine electrical junction box matching ebike-charger & notice-board."""
    c = Canvas(28, 36)
    r = random.Random(4301)
    c.blob(14, 32, 10, 2.4, 0, GROUND_SHADOW, shift=.02)
    pole(c, 13, 23, 13, 32, 2.6, STEEL, r)
    # 3/4 steel box with shaded right side & bevelled top rain cap
    rect(c, 5, 8, 20, 24, '#5a686e')
    rect(c, 6, 9, 19, 23, '#7c8c92')
    rect(c, 6, 9, 19, 11, '#a4b2b8')
    c.poly([(20, 8), (24, 5.5), (24, 21.5), (20, 24)], hexc('#3c464a'))
    c.poly([(5, 8), (9, 5.5), (24, 5.5), (20, 8)], hexc('#9aa8ae'))
    # Muted high-voltage warning triangle + tiny status LED + dark looped cables
    c.poly([(12.5, 11.5), (8.5, 19.5), (16.5, 19.5)], hexc('#d4ae3a'))
    c.line([(13, 13.5), (11.2, 16.5), (13.4, 16.5), (12, 19)], 1.0, '#1e1a10')
    c.disc(17, 11.5, 1.2, '#4ad098')
    c.line([(9, 24), (7.5, 28.5), (11, 29.5), (12, 24)], 1.1, '#2a5a78')
    c.line([(15, 24), (17.5, 28.5), (19.5, 27), (17.5, 24)], 1.0, '#9e5628')
    grass_fringe(c, 4, 24, 33, 8, r)
    return finish(c, 'cable-box')


def immo_vault():
    """3/4 dark cast-iron riveted ImmoMaus safe matching crate (32x30) scale."""
    c = Canvas(44, 44)
    r = random.Random(4210)
    c.blob(22, 39, 18, 3.2, 0, GROUND_SHADOW, shift=.02)
    # 3/4 armored steel safe cube
    rect(c, 7, 11, 32, 38, '#2c363e')
    rect(c, 8, 12, 31, 37, '#3e4c56')
    c.poly([(32, 11), (38, 7), (38, 34), (32, 38)], hexc('#1e262c'))
    c.poly([(7, 11), (13, 7), (38, 7), (32, 11)], hexc('#5c6e7a'))
    rect(c, 11, 15, 28, 34, '#323e46')
    for rx in (12.5, 26.5):
        for ry in (16.5, 24.5, 32.5):
            c.disc(rx, ry, .9, '#7c8e9a')
    # Brushed antique brass combination dial & wheel spokes
    c.disc(19.5, 24.5, 5.8, '#78561a')
    c.disc(19.5, 24.5, 4.6, '#c89e38')
    c.disc(19.5, 24.5, 2.8, '#201a10')
    c.disc(19.5, 24.5, 1.4, '#ead078')
    for ang in (0, 2.1, 4.2):
        c.line([(19.5, 24.5), (19.5 + math.cos(ang) * 4.4, 24.5 + math.sin(ang) * 4.4)], 1.0, '#ead078')
    grass_fringe(c, 5, 38, 40, 10, r)
    return finish(c, 'immo-vault')


def immo_drone():
    """Muted slate-and-crimson quadcopter carrying a small leather glitzer pouch."""
    c = Canvas(46, 36)
    for ax, ay in ((9, 10), (37, 10), (12, 18), (34, 18)):
        c.line([(23, 14), (ax, ay)], 1.6, '#262c30')
        c.blob(ax, ay, 6.2, 1.8, 0, ('#5e6c74', '#94a4ae', '#c8d6de'), shift=.15)
    c.blob(23, 15, 9, 4.5, 0, ('#7a7e80', '#b8bcb8', '#dce0dc'), shift=.18)
    rect(c, 17, 13.5, 29, 15.8, '#9e2830')
    c.disc(23, 16.5, 2.0, '#181e24')
    c.disc(22.4, 16, .8, '#8cc8d8')
    # Hanging leather pouch with gold clasp
    c.line([(23, 19), (23, 24)], 1.0, '#3a2c1e')
    c.blob(23, 28, 5.4, 4.8, 0, ('#5c3a18', '#8e5c2a', '#bc8648'), shift=.2)
    c.disc(23, 27, 1.4, '#d8b040')
    return finish(c, 'immo-drone')


def seceda_turnstile():
    """3/4 weathered Alpine larch gate post + brushed steel tripod turnstile & 5-Euro coin box."""
    c = Canvas(52, 44)
    r = random.Random(4106)
    ground = 39
    c.blob(26, ground, 22, 3.0, 0, GROUND_SHADOW, shift=.02)
    # Larch timber fence post & 3/4 brushed steel pedestal
    pole(c, 9, 10, 9, ground, 4.2, LARCH, r)
    rect(c, 26, 15, 39, ground, '#647078')
    rect(c, 26, 15, 30, ground, '#94a2aa')
    c.poly([(39, 15), (44, 12), (44, ground - 3), (39, ground)], hexc('#3e464c'))
    c.poly([(26, 15), (31, 12), (44, 12), (39, 15)], hexc('#aebbc2'))
    # Small green coin-accept LED & steel tripod arms
    rect(c, 29, 18, 36, 23, '#1e282e')
    c.disc(32.5, 20.5, 1.3, '#58c488')
    for ax, ay in ((13, 25), (17, 34), (24, 21)):
        c.line([(27, 25), (ax, ay)], 1.8, '#9ca8b0')
        c.line([(27, 24.4), (ax, ay - .5)], .7, '#dce4e8')
    # Tiny cream metal "5 €" plaque on larch post
    rect(c, 4, 13, 14, 21, '#e6e0cc')
    c.line([(6, 17), (12, 17)], 1.0, '#9e2828')
    grass_fringe(c, 4, 46, ground + 1, 12, r)
    return finish(c, 'seceda-turnstile')


def ortsschild():
    """Authentic bilingual South Tyrol town sign matching notice-board (30x40) scale."""
    c = Canvas(38, 42)
    r = random.Random(4114)
    c.blob(19, 38, 8, 2.0, 0, GROUND_SHADOW, shift=.02)
    pole(c, 19, 20, 19, 38, 2.4, STEEL, r)
    rect(c, 4, 5, 34, 22, '#242a30')
    rect(c, 5.5, 6.5, 32.5, 20.5, '#eae6d8')
    rect(c, 8, 9, 30, 11.5, '#2b4a78')
    c.line([(7, 13.5), (31, 13.5)], .7, '#242a30')
    rect(c, 9.5, 15.5, 28.5, 18, '#2b4a78')
    grass_fringe(c, 10, 28, 39, 8, r)
    return finish(c, 'ortsschild')


def photo_spot():
    """Delicate dark tripod & vintage rangefinder camera matching lantern/notice-board scale."""
    c = Canvas(34, 40)
    r = random.Random(4211)
    c.blob(17, 36, 12, 2.4, 0, GROUND_SHADOW, shift=.02)
    for tx in (6, 17, 28):
        c.line([(17, 17), (tx, 36)], 1.6, '#2e3438')
        c.line([(16.6, 17), (tx - .4, 36)], .5, '#68727a')
    # Compact vintage camera body & lens
    rect(c, 9, 9, 25, 18, '#262c30')
    rect(c, 9, 9, 25, 11.5, '#9ea8ae')
    rect(c, 13, 6.5, 20, 9.5, '#262c30')
    c.disc(17, 13.8, 3.6, '#14181c')
    c.disc(17, 13.8, 2.2, '#427894')
    c.disc(16.2, 13, .8, '#c8e8f4')
    grass_fringe(c, 5, 29, 37, 8, r)
    return finish(c, 'photo-spot')


def krampus_mask():
    """Finely carved larch-wood South Tyrol Krampus/Tuifl mask at native 1:1 prop scale."""
    s = Sprite(32, 36, seed=4110)
    horn = ('#261c14', '#463426', '#6e5640', '#967c62')
    for side in (-1, 1):
        pts = curve((16 + side * 4.5, 11), (16 + side * 12, 7.5), (16 + side * 9, 2.5), n=10)
        s.shade(s.mask().taper(pts, 3.4, 1.0), horn, radius=1.8)
    s.shade(s.mask().poly(wobble(16, 18.5, 10.5, 11, .12, 4111)), ('#1c1410', '#32241c', '#4c382c'), radius=3., texture=.12)
    s.shade(s.mask().poly(wobble(16, 19, 8, 9.2, .06, 4112)), ('#4a2514', '#753d22', '#9e5834', '#c2784e'), radius=3., texture=.08)
    for ex in (13, 19):
        s.paint(s.mask().ellipse(ex, 17, 1.8, 1.3), '#1e100a')
        s.paint(s.mask().ellipse(ex, 17, 1.0, .8), '#e6ba44')
    s.paint(s.mask().ellipse(16, 23.5, 4.0, 2.2), '#1e0d0a')
    s.shade(s.mask().taper(curve((16, 23.5), (17, 28), (15.5, 31.5), n=8), 2.5, 1.3), ('#6a181e', '#9e2630', '#c8444e'), radius=1.5)
    s.shade(s.mask().poly([(23, 23), (27.5, 23), (28.5, 29.5), (22, 29.5)]), ('#6a4a16', '#a47826', '#d6b652'), radius=1.8)
    s.export(OUT / 'krampus-mask.png', grain=.05)


def marende_board():
    """Rustic oiled larch Südtiroler Marende-Brett at native 1:1 scale."""
    c = Canvas(46, 30)
    r = random.Random(4115)
    c.blob(23, 26, 20, 2.8, 0, GROUND_SHADOW, shift=.02)
    board = [(5, 15), (38, 15), (41, 24), (3, 24)]
    planks(c, board, 3, LARCH, r, vertical=False)
    rect(c, 3, 23.5, 41, 26, '#4c2e16')
    rect(c, 38, 18, 44, 21, '#82522c')
    # Smoked Speck slices, crisp Schüttelbrot & Bergkäse wedge
    for sx in (9, 13.5, 18):
        c.poly([(sx, 17), (sx + 4.5, 16.5), (sx + 5, 21.5), (sx + .5, 22)], hexc('#7c2224'))
        c.line([(sx + .6, 17.6), (sx + 4.4, 17.2)], .8, '#e6dcd0')
    c.blob(25, 18.5, 5.2, 3.6, 0, ('#785226', '#a8783c', '#d0a260'), shift=.16)
    c.poly([(29, 18), (37, 16), (37, 22), (29, 22)], hexc('#d6a838'))
    c.poly([(29, 18), (37, 16), (34, 14), (28, 16)], hexc('#ecd06e'))
    return finish(c, 'marende-board')


def waal_dam():
    """Tangled larch driftwood & mossy stones clogging the Vinschgau Waal channel."""
    c = Canvas(52, 30)
    r = random.Random(4113)
    c.blob(12, 16, 8, 6, 0, ('#26586e', '#4890ab', '#9cd2e2'), shift=.18)
    for sx, sy in ((22, 20), (34, 19), (28, 15)):
        stone(c, sx, sy, 4.5, 3.0, r, int(sx) % 3)
    pole(c, 10, 12, 44, 19, 3.4, LARCH, r)
    pole(c, 14, 22, 43, 10, 3.0, LARCH_DARK, r)
    pole(c, 19, 10, 39, 24, 2.6, LARCH, r)
    for lx, ly, ang in ((20, 12, -.4), (31, 11, .3), (37, 15, -.2)):
        leaf(c, lx, ly, 5.2, 2.4, ang, ('#7c421a', '#b06a28', '#d69e44'))
    return finish(c, 'waal-dam')


def palabirne():
    """Delicate golden-russet Glurns Palabirne matching acorn/windfall 1:1 scale."""
    s = Sprite(18, 22, seed=4112)
    m = s.mask().ellipse(9, 14.5, 5.4, 5.8).ellipse(9, 9, 3.4, 4.0)
    s.shade(m, ('#6e5016', '#a47e28', '#d4ae3e', '#eed26e'), radius=3., texture=.06)
    cheek = s.mask().ellipse(11.8, 14, 2.6, 3.2).get() & m.get()
    s.shade(cheek, ('#7e2a1c', '#b4442e', '#d6664a'), radius=1.8, ink=False)
    s.shade(s.mask().taper(curve((9, 5.2), (8.6, 3.2), (10, 1.8), n=5), 1.3, .8), ('#382112', '#613c20', '#875832'), radius=1.)
    s.shade(s.mask().ellipse(12.5, 3.8, 3.0, 1.5), ('#2c4d1f', '#4b7d32', '#7eb052'), radius=1.2)
    s.export(OUT / 'palabirne.png', grain=.04)


def grasshopper():
    """Muted alpine meadow grasshopper at delicate insect scale."""
    s = Sprite(22, 16, seed=4213)
    body = s.mask().ellipse(11, 9.5, 6.2, 2.5).ellipse(16, 8.2, 2.4, 2.2)
    s.shade(body, ('#2d4f1e', '#4d7d30', '#7ca84c', '#a6cc6a'), radius=2., texture=.06)
    s.shade(s.mask().line([(8, 9), (12, 4.2), (5, 13.2)], 1.4), ('#264218', '#426a28', '#6e9842'), radius=1.)
    s.pixel(17, 7.6, '#141c10')
    s.export(OUT / 'grasshopper.png', grain=.04)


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
    """Warm gleaming bottle-cap & alpine quartz Glitzerkram piece at crisp 1:1 scale."""
    s = Sprite(20, 20, seed=4215)
    s.shade(s.mask().poly([(10, 2.5), (17.5, 10), (10, 17.5), (2.5, 10)]),
            ('#8a6216', '#c8982c', '#ecc658', '#faf0b8'), radius=3., texture=.04)
    s.paint(s.mask().poly([(10, 5.5), (14, 10), (10, 14.5), (6, 10)]), '#96d8e4')
    s.pixel(9, 7, '#ffffff')
    s.export(OUT / 'glitzer-gem.png', grain=.03)


def hiker_pack():
    """Weathered olive alpine canvas rucksack with leather straps & brass buckles."""
    c = Canvas(32, 34)
    r = random.Random(4216)
    c.blob(16, 30, 12, 2.6, 0, GROUND_SHADOW, shift=.02)
    pack = ('#324228', '#526842', '#789264')
    c.blob(16, 19, 10.5, 10.5, 0, pack, shift=.18)
    c.poly([(8, 10), (24, 10), (25, 17), (7, 17)], hexc(pack[2]))
    c.poly([(9, 20), (23, 20), (23, 28), (9, 28)], hexc('#3c4e30'))
    for sx in (11.5, 20.5):
        rect(c, sx - 1.1, 11, sx + 1.1, 28, '#6e4422')
        rect(c, sx - 1.3, 18.5, sx + 1.3, 21, '#c89e38')
    # Rolled terracotta alpine blanket strapped on top
    c.blob(16, 7.5, 9, 3.0, 0, ('#6a2c24', '#9e4436', '#c86854'), shift=.16)
    grass_fringe(c, 5, 27, 31, 8, r)
    return finish(c, 'hiker-pack')


def loot_bundle():
    """Weathered burlap heist bundle tied with twine matching crate (32x30) scale."""
    c = Canvas(32, 30)
    r = random.Random(4302)
    c.blob(16, 26, 12, 2.6, 0, GROUND_SHADOW, shift=.02)
    sack = ('#6a4a28', '#9c7240', '#c89e64')
    c.blob(16, 18, 10, 8, 0, sack, shift=.2)
    c.blob(16, 10, 4.6, 4.0, 0, sack, shift=.16)
    c.line([(11, 12), (21, 12)], 2.0, '#8c282a')
    c.disc(10.5, 22, 2.8, '#9e2628')
    c.disc(21.5, 22, 2.6, '#d4a634')
    c.poly([(16, 20), (18.5, 22), (16, 24), (13.5, 22)], hexc('#6eb8c8'))
    grass_fringe(c, 5, 27, 27, 8, r)
    return finish(c, 'loot-bundle')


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
    """Slender vertical weathered larch fence matching OLD larch-fence wood tone & grain."""
    c = Canvas(18, 44)
    r = random.Random(4306)
    pole(c, 9, 2, 9, 42, 4.2, LARCH, r)
    for py in (7, 22, 37):
        rect(c, 4.5, py - 3.2, 13.5, py + 3.2, LARCH_DARK[1])
        rect(c, 5.5, py - 2.4, 12.5, py + 2.0, LARCH[1])
        rect(c, 5.5, py - 2.4, 12, py - .8, LARCH[2])
        c.disc(9, py, .9, '#1e2226')
    return finish(c, 'larch-post-v')


def stoney_gate():
    """Weathered larch timber compound gate matching larch-fence wood grain & antique brass padlock."""
    c = Canvas(34, 44)
    r = random.Random(4304)
    c.blob(17, 40, 13, 2.6, 0, GROUND_SHADOW, shift=.02)
    planks(c, [(6, 7), (28, 7), (28, 38), (6, 38)], 5, LARCH, r)
    pole(c, 5, 14, 29, 14, 3.2, LARCH_DARK, r)
    pole(c, 5, 31, 29, 31, 3.2, LARCH_DARK, r)
    pole(c, 7, 32, 27, 14, 2.4, LARCH, r)
    rect(c, 5, 13, 15, 15, '#24282c')
    rect(c, 5, 30, 15, 32, '#24282c')
    # Antique brass padlock in center
    c.line([(14.5, 20), (14.5, 16), (19.5, 16), (19.5, 20)], 1.6, '#9ea8ae')
    rect(c, 12.5, 19.5, 21.5, 27.5, '#a87c24')
    rect(c, 13.5, 20.5, 20, 23, '#e2be58')
    c.disc(17, 23.5, 1.1, '#22180a')
    grass_fringe(c, 5, 29, 41, 8, r)
    return finish(c, 'stoney-gate')


def rosi_lifeguard():
    """Rosi Haselhoff's delicate 1:1 silver 80s stage mic, muted Baywatch buoy & mini shades."""
    c = Canvas(38, 34)
    r = random.Random(4307)
    ground = 30
    c.blob(19, ground, 16, 2.8, 0, GROUND_SHADOW, shift=.02)
    # Slender retro silver stage mic on weighted base
    c.blob(10, ground - 1, 4.4, 1.8, 0, STEEL, shift=.15)
    pole(c, 10, 11, 10, ground - 1, 1.4, ('#525c64', '#94a2ac', '#d4dfe6'), r)
    c.blob(10, 8.5, 3.2, 4.2, 0, ('#56626c', '#9caab4', '#dde6ec'), shift=.2)
    for my in (7, 8.6, 10.2):
        c.line([(7.6, my), (12.4, my)], .6, '#38424a')
    # Vintage muted-red rescue torpedo buoy with cream lifeguard strap & coiled lanyard
    c.blob(25, 18, 5.2, 10.6, -.26, ('#6e181e', '#a8262e', '#d44e54'), shift=.2)
    c.line([(20.5, 16.5), (29.5, 19.5)], 2.2, '#ece4d0')
    c.line([(29, 25), (32.5, 28), (28, 29.5), (23, 28.5)], 1.0, '#c8bc9c')
    c.disc(18, 27.5, 1.8, '#1a2026')
    c.disc(22.5, 27.5, 1.8, '#1a2026')
    c.line([(16, 26.4), (24.5, 26.4)], .8, '#d4b048')
    grass_fringe(c, 4, 34, ground + 1, 10, r)
    return finish(c, 'rosi-lifeguard')


def villa_moos():
    """Plush mossy woodland carpet dotted with tiny alpine wildflowers."""
    c = Canvas(72, 34)
    r = random.Random(4217)
    c.blob(36, 20, 32, 11.5, 0, ('#1d3b18', '#336126', '#568c3c'), shift=.18)
    dabs(c, 36, 18, 26, 8, 36, ('#264a1e', '#467a32', '#74a84e'), r)
    for fx, fy, col in ((18, 18, '#e8e2ce'), (30, 14, '#e6c658'), (45, 21, '#e8e2ce'), (55, 17, '#c292d4'), (25, 24, '#e6c658')):
        c.disc(fx, fy, 1.4, col)
    return finish(c, 'villa-moos')


def villa_lounge():
    """Sun-warmed flat Vinschgau granite lounge rocks with a cozy woven wool cushion."""
    c = Canvas(48, 30)
    r = random.Random(4218)
    c.blob(24, 25, 20, 3.2, 0, GROUND_SHADOW, shift=.02)
    stone(c, 16, 19, 10.5, 5.2, r, 1)
    stone(c, 32, 20, 9.5, 4.8, r, 0)
    stone(c, 23, 14, 11.5, 4.6, r, 2)
    c.blob(22, 10.5, 7.0, 2.8, 0, ('#8a4018', '#be6228', '#e08e48'), shift=.18)
    grass_fringe(c, 4, 44, 26, 10, r)
    return finish(c, 'villa-lounge')


def villa_bar():
    """Rustic larch beetle-and-berry tasting counter using planks() & leaf bowls."""
    c = Canvas(54, 34)
    r = random.Random(4219)
    c.blob(27, 29, 23, 3.0, 0, GROUND_SHADOW, shift=.02)
    planks(c, [(6, 15), (48, 15), (48, 28), (6, 28)], 4, LARCH, r, vertical=False)
    planks(c, [(4, 11.5), (50, 11.5), (50, 15.5), (4, 15.5)], 1, ('#5e3a1c', '#946234', '#be8a54'), r, vertical=False)
    for bx, col in ((15, '#3a6298'), (27, '#589e48'), (39, '#c89c32')):
        c.blob(bx, 11, 4.4, 2.4, 0, ('#24421a', '#426e2c', '#6c9c44'), shift=.16)
        c.disc(bx - 1, 10.4, 1.3, col)
        c.disc(bx + 1.4, 10.6, 1.2, col)
    grass_fringe(c, 5, 49, 30, 10, r)
    return finish(c, 'villa-bar')


def villa_leuchter():
    """Delicate rustic brass chandelier with bottle-cap & reflector pendants."""
    c = Canvas(40, 32)
    c.line([(20, 2), (20, 11)], 1.4, '#6e521e')
    c.line([(7, 15), (33, 15)], 1.8, '#a47c28')
    c.line([(11, 10.5), (29, 10.5)], 1.4, '#c89e38')
    for gx, gy, col in ((7, 19.5, '#e8ca5e'), (14, 21, '#c85264'), (20, 22, '#78c4d4'), (26, 21, '#e8ca5e'), (33, 19.5, '#c85264')):
        c.line([(gx, 15), (gx, gy)], .8, '#8a6c26')
        c.disc(gx, gy, 2.4, col)
        c.disc(gx - .6, gy - .6, .8, '#faf6e4')
    return finish(c, 'villa-leuchter')


def villa_reschen():
    """Miniature bronze-and-gold Alt-Graun submerged bell-tower trophy on an oak plinth."""
    c = Canvas(32, 42)
    c.blob(16, 38, 11, 2.4, 0, GROUND_SHADOW, shift=.02)
    rect(c, 7, 31, 25, 37, '#4c2e16')
    rect(c, 8.5, 32.5, 23.5, 35.5, '#7a4e2a')
    rect(c, 11.5, 15, 20.5, 31, '#b88c28')
    rect(c, 11.5, 15, 14.5, 31, '#e4c258')
    c.poly([(10.5, 16), (16, 4.5), (21.5, 16)], hexc('#cfa234'))
    rect(c, 14.5, 18.5, 17.5, 23.5, '#4c3010')
    c.disc(16, 3.8, 1.4, '#f6e8a4')
    return finish(c, 'villa-reschen')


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
    'marende-board': marende_board,
    'drei-zinnen': drei_zinnen,
    'kloster-saeben': kloster_saeben,
    'villa-sonnenschein': villa_sonnenschein,
    'reschensee-turm': reschensee_turm,
    'munich-suv': munich_suv,
    'alpine-ebike': alpine_ebike,
    'vespa-scooter': vespa_scooter,
    'vintage-oldtimer': vintage_oldtimer,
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
