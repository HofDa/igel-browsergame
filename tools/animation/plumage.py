"""Plumage and build of the valley birds whose songs play in the game (see src/game/systems/BirdSongs.ts).

A plumage colours the points of a bird from their place on it. b = point in the body frame, h = in the head
frame (both about -1..1: forward, sideways, up), w = on the wing (0 shoulder .. 1 tip, -1 lower .. 1 upper edge),
t = on the tail (0 base .. 1 tip, 0 middle .. 1 outer edge). Every function gets the part of each point first.
"""
import numpy as np

BODY, HEAD, WING, TAIL, BEAK = range(5)
WHITE, BLACK = (240, 234, 220), (46, 44, 56)


def mix(where, a, b):
    return np.where(where[..., None], np.array(a, float), np.array(b, float))


def between(x, lo, hi):
    return (x > lo) & (x < hi)


def mottle(b, scale=1.):
    """-1..1 pattern of small irregular flecks."""
    return np.sin(b[:, 0] * 17 * scale + 2 * np.sin(b[:, 1] * 11 * scale)) * np.sin(b[:, 2] * 15 * scale + b[:, 1] * 7 * scale)


def feathers(w, a, b, edge=.5):
    """Folded flight feathers: dark centres with pale edges."""
    return mix(np.sin(w[:, 1] * 8 + w[:, 0] * 4) > edge, a, b)


def paint(part, body, head=None, wing=None, tail=None, beak=(70, 64, 66)):
    c = body
    if head is not None:
        c = mix(part == HEAD, head, c)
    if wing is not None:
        c = mix(part == WING, wing, c)
    if tail is not None:
        c = mix(part == TAIL, tail, c)
    return mix(part == BEAK, beak, c)


def under(b, level=.25):
    return b[:, 2] < level


def blue_tit(part, b, h, w, t):
    body = mix(under(b, .38), (236, 212, 70), (124, 150, 82))
    body = mix((b[:, 0] < -.6) & under(b, .1), (226, 222, 196), body)
    head = mix(h[:, 2] > .34, (70, 126, 196), WHITE)
    head = mix(between(h[:, 2], -.04, .2) & (h[:, 0] > -.75) & (h[:, 0] < .8), (34, 44, 82), head)
    head = mix((h[:, 2] < -.45) & (h[:, 0] > .3), (34, 44, 82), head)
    head = mix((h[:, 0] < -.55) & (h[:, 2] < .34), (40, 58, 110), head)
    wing = mix(between(w[:, 0], .3, .38), WHITE, feathers(w, (54, 96, 168), (84, 132, 196), .6))
    return paint(part, body, head, wing, (70, 116, 182), (60, 60, 70))


def song_thrush(part, b, h, w, t):
    body = mix(under(b, .3), (238, 226, 194), (140, 108, 70))
    body = mix(under(b, .3) & (b[:, 0] > .1), (230, 204, 152), body)
    spots = under(b, .25) & (np.sin(b[:, 0] * 23) * np.sin(b[:, 1] * 21 + b[:, 2] * 9) > .42) & (b[:, 0] > -.55)
    body = mix(spots, (74, 54, 38), body)
    head = mix((h[:, 2] < -.2) & (h[:, 0] > .1), (232, 214, 172), (140, 108, 70))
    head = mix(between(h[:, 2], -.35, -.2) & (h[:, 0] > .2) & (np.abs(h[:, 1]) > .3), (92, 70, 48), head)
    return paint(part, body, head, feathers(w, (196, 160, 112), (126, 96, 62), .7), (124, 94, 62), (96, 80, 62))


def wren(part, b, h, w, t):
    bars = np.sin(b[:, 0] * 26 + b[:, 2] * 4) > .55
    body = mix(under(b, .1), (196, 156, 112), (142, 96, 60))
    body = mix(bars & ~under(b, -.3), (98, 64, 40), body)
    head = mix(between(h[:, 2], .12, .34) & (h[:, 0] > -.4), (222, 196, 158), (142, 96, 60))
    head = mix((h[:, 2] < -.25) & (h[:, 0] > .1), (204, 168, 126), head)
    wing = mix(np.sin(w[:, 0] * 30) > .3, (88, 58, 38), (156, 110, 72))
    tail = mix(np.sin(t[:, 0] * 30) > .3, (88, 58, 38), (146, 100, 64))
    return paint(part, body, head, wing, tail, (84, 68, 60))


def chiffchaff(part, b, h, w, t):
    body = mix(under(b, .3), (222, 220, 180), (128, 130, 84))
    body = mix(under(b, .3) & (b[:, 0] > .4), (218, 214, 150), body)
    head = mix(between(h[:, 2], .05, .25) & (h[:, 0] > -.3), (220, 214, 170), (124, 126, 82))
    head = mix(between(h[:, 2], -.12, .05) & (h[:, 0] > -.6), (84, 80, 56), head)
    head = mix((h[:, 2] < -.12) & (h[:, 0] > 0), (220, 218, 178), head)
    return paint(part, body, head, feathers(w, (154, 150, 100), (96, 94, 66), .6), (102, 98, 70), (64, 56, 52))


def nuthatch(part, b, h, w, t):
    body = mix(under(b, .3), (222, 160, 100), (108, 128, 152))
    body = mix(under(b, .3) & (b[:, 0] < -.55), (176, 92, 54), body)
    head = mix((h[:, 2] < -.05) & (h[:, 0] > -.2), (240, 226, 206), (108, 128, 152))
    head = mix(between(h[:, 2], -.08, .22) & (h[:, 0] > -.9), (34, 32, 40), head)
    tail = mix((t[:, 1] > .65) & (t[:, 0] > .6), WHITE, mix(t[:, 1] > .45, (40, 40, 48), (108, 128, 152)))
    return paint(part, body, head, feathers(w, (124, 144, 166), (84, 100, 122), .7), tail, (70, 74, 84))


def cuckoo(part, b, h, w, t):
    body = mix(under(b, -.05) & (np.sin(b[:, 2] * 34 + b[:, 0] * 3) > .1), (58, 60, 68), (236, 232, 222))
    body = mix(~under(b, -.05) | (b[:, 0] > .6), (124, 130, 140), body)
    tail = mix((np.sin(t[:, 0] * 24) > .75) & (t[:, 1] > .35), WHITE, (64, 66, 76))
    return paint(part, body, (124, 130, 140), feathers(w, (110, 116, 126), (70, 74, 86), .6), tail, (60, 56, 50))


def wood_pigeon(part, b, h, w, t):
    body = mix((b[:, 0] > .1) & under(b, .5), (188, 150, 158), (140, 146, 166))
    neck = (b[:, 0] > .55) & between(b[:, 2], .15, .7)
    body = mix(neck & (np.abs(b[:, 1]) > .42), WHITE, mix(neck, (90, 140, 116), body))
    wing = mix((w[:, 1] > .55) & between(w[:, 0], .2, .55), WHITE, mix(w[:, 0] > .7, (70, 72, 86), (132, 138, 158)))
    tail = mix(t[:, 0] > .72, (50, 50, 62), (124, 130, 150))
    beak = mix(h[:, 0] > 1.25, (236, 210, 90), (214, 120, 126))
    return paint(part, body, (128, 136, 160), wing, tail, beak)


def green_woodpecker(part, b, h, w, t):
    body = mix(under(b, .3), (196, 206, 156), (106, 140, 66))
    body = mix((b[:, 0] < -.55) & ~under(b, .25), (212, 204, 72), body)
    head = mix(h[:, 2] > .3, (206, 40, 40), (196, 206, 156))
    head = mix(between(h[:, 2], -.3, .3) & (h[:, 0] > .1) & (h[:, 0] < 1), (36, 38, 40), head)
    head = mix(between(h[:, 2], -.45, -.25) & (h[:, 0] > .25), (206, 40, 40), head)
    head = mix((h[:, 0] < -.4) & (h[:, 2] < .3), (106, 140, 66), head)
    wing = mix((w[:, 0] > .6) & (np.sin(w[:, 0] * 40) > .4), (220, 214, 170), feathers(w, (124, 156, 78), (86, 112, 56), .6))
    tail = mix(np.sin(t[:, 0] * 22) > .5, (60, 72, 46), (96, 118, 66))
    return paint(part, body, head, wing, tail, (96, 96, 102))


def goldfinch(part, b, h, w, t):
    body = mix(under(b, .3), (238, 228, 214), (186, 146, 104))
    body = mix(under(b, .3) & (np.abs(b[:, 1]) > .6), (206, 170, 128), body)
    head = mix((h[:, 2] > .45) | (h[:, 0] < -.35), (36, 32, 38), WHITE)
    head = mix((h[:, 0] > .35) & between(h[:, 2], -.45, .45), (206, 38, 38), head)
    wing = mix(between(w[:, 0], .18, .44), (246, 206, 40), mix((w[:, 0] > .86) & (np.sin(w[:, 1] * 9) > 0), WHITE, (34, 30, 34)))
    tail = mix((t[:, 0] > .75) & (t[:, 1] > .3), WHITE, (34, 30, 34))
    return paint(part, body, head, wing, tail, (232, 214, 190))


def kingfisher(part, b, h, w, t):
    body = mix(under(b, .25), (230, 120, 50), (36, 120, 176))
    body = mix(~under(b, .55) & (np.abs(b[:, 1]) < .28), (96, 214, 232), body)
    head = mix(h[:, 2] > .3, mix(np.sin(h[:, 0] * 18) > .3, (90, 200, 226), (36, 120, 176)), (230, 120, 50))
    head = mix((h[:, 2] < -.25) & (h[:, 0] > .2), WHITE, head)
    head = mix(between(h[:, 2], -.3, .15) & between(h[:, 0], -.6, -.05) & (np.abs(h[:, 1]) > .5), WHITE, head)
    head = mix(between(h[:, 2], -.45, -.15) & (h[:, 0] > .05) & (np.abs(h[:, 1]) > .45), (36, 120, 176), head)
    wing = mix(np.sin(w[:, 0] * 30 + w[:, 1] * 3) > .55, (90, 200, 226), (30, 108, 150))
    return paint(part, body, head, wing, (40, 116, 180), (34, 30, 34))


def grey_wagtail(part, b, h, w, t):
    body = mix(under(b, .3), (240, 212, 72), (118, 126, 138))
    body = mix(under(b, .3) & (b[:, 0] > .5) & ~under(b, -.2), (226, 220, 196), body)
    head = mix((h[:, 2] < -.3) & (h[:, 0] > .2), (36, 34, 40), (118, 126, 138))
    head = mix(between(h[:, 2], .18, .32) & (h[:, 0] > -.4), WHITE, head)
    head = mix(between(h[:, 2], -.32, -.18) & (h[:, 0] > 0), WHITE, head)
    wing = mix(w[:, 1] < -.45, (228, 220, 200), (46, 46, 54))
    return paint(part, body, head, wing, mix(t[:, 1] > .62, WHITE, (40, 40, 48)), (52, 48, 52))


def mallard(part, b, h, w, t):
    side = np.abs(b[:, 1])
    vermiculate = np.sin(b[:, 2] * 40 + b[:, 0] * 6) > .5
    body = mix(vermiculate, (160, 160, 158), (196, 196, 190))
    body = mix(~under(b, .5), (140, 126, 104), body)
    body = mix((b[:, 0] > .4) & under(b, .62), (116, 68, 48), body)
    body = mix((b[:, 0] > .72) & between(b[:, 2], .2, .62) & (side < .8), WHITE, body)
    body = mix(b[:, 0] < -.62, (36, 34, 40), body)
    head = mix(np.sin(h[:, 1] * 3 + h[:, 2] * 2) > .5, (64, 150, 88), (34, 96, 58))
    wing = mix(between(w[:, 0], .48, .62), (64, 84, 176), (150, 136, 112))
    wing = mix(between(w[:, 0], .44, .48) | between(w[:, 0], .62, .66), WHITE, wing)
    tail = mix(t[:, 0] > .5, WHITE, (36, 34, 40))
    return paint(part, body, head, wing, tail, (222, 200, 72))


def scops_owl(part, b, h, w, t):
    streak = (np.sin(b[:, 1] * 24) > .55) & (mottle(b, 1.4) > -.2)
    body = mix(streak, (78, 68, 62), mix(mottle(b, 1.2) > .6, (172, 160, 146), (134, 118, 104)))
    head = mix((h[:, 0] > .45) & (h[:, 2] < .45), (164, 150, 132), (128, 114, 102))
    head = mix((h[:, 0] > .4) & (np.abs(np.hypot(h[:, 1], h[:, 2] + .1) - .85) < .1), (70, 60, 56), head)
    head = mix(mottle(h, 1.5) > .7, (82, 72, 64), head)
    wing = mix(np.sin(w[:, 0] * 26) > .6, (196, 186, 168), feathers(w, (130, 116, 100), (92, 80, 70), .5))
    return paint(part, body, head, wing, (104, 92, 82), (70, 66, 66))


def little_owl(part, b, h, w, t):
    body = mix(under(b, .2), mix(np.sin(b[:, 1] * 20) > .4, (140, 108, 80), (230, 220, 200)), (132, 102, 74))
    body = mix(~under(b, .2) & (mottle(b, 1.3) > .65), (222, 210, 186), body)
    head = mix(mottle(h, 1.7) > .6, (222, 210, 186), (132, 102, 74))
    head = mix((h[:, 0] > .5) & between(h[:, 2], .12, .4), (236, 230, 216), head)
    head = mix((h[:, 0] > .55) & (h[:, 2] < -.25) & (np.abs(h[:, 1]) < .55), (236, 230, 216), head)
    wing = mix(np.sin(w[:, 0] * 24) * np.sin(w[:, 1] * 9) > .5, (226, 214, 190), (124, 96, 70))
    return paint(part, body, head, wing, mix(np.sin(t[:, 0] * 24) > .6, (220, 206, 182), (120, 92, 66)), (200, 196, 140))


def nightjar(part, b, h, w, t):
    body = mix(mottle(b, 1.3) > .45, (90, 74, 62), mix(mottle(b, .8) < -.55, (182, 166, 138), (134, 114, 92)))
    body = mix(~under(b, .5) & (np.sin(b[:, 1] * 18) > .7), (54, 44, 40), body)
    head = mix(mottle(h, 1.6) > .4, (88, 72, 60), (138, 118, 96))
    head = mix(between(h[:, 2], -.5, -.3) & (h[:, 0] > .2) & (np.abs(h[:, 1]) > .3), WHITE, head)
    wing = mix(np.sin(w[:, 0] * 22 + w[:, 1] * 5) > .5, (82, 66, 56), (144, 124, 100))
    wing = mix(between(w[:, 0], .72, .8) & (w[:, 1] > -.2), (236, 232, 222), wing)
    tail = mix(np.sin(t[:, 0] * 26) > .4, (76, 62, 52), (144, 124, 100))
    tail = mix((t[:, 0] > .82) & (t[:, 1] > .6), WHITE, tail)
    return paint(part, body, head, wing, tail, (64, 54, 52))


def tawny_owl(part, b, h, w, t):
    body = mix(under(b, .2), (192, 152, 106), (150, 100, 62))
    body = mix((np.sin(b[:, 1] * 22) > .6) & (mottle(b, 1.2) > -.3), (86, 56, 38), body)
    body = mix(~under(b, .2) & (mottle(b, 1.4) > .72), (214, 184, 140), body)
    head = mix((h[:, 0] > .4) & (h[:, 2] < .5), (188, 150, 106), (150, 100, 62))
    head = mix((h[:, 0] > .3) & (np.abs(np.hypot(h[:, 1], h[:, 2] + .1) - .88) < .1), (74, 48, 34), head)
    head = mix((h[:, 0] > .55) & (np.abs(h[:, 1]) < .12) & (h[:, 2] > -.1), (214, 190, 150), head)
    head = mix(mottle(h, 1.3) > .76, (90, 60, 40), head)
    wing = mix(np.sin(w[:, 0] * 22) > .55, (214, 182, 136), feathers(w, (146, 98, 62), (98, 64, 42), .5))
    tail = mix(np.sin(t[:, 0] * 20) > .4, (98, 64, 42), (154, 106, 68))
    return paint(part, body, head, wing, tail, (200, 190, 150))


def long_eared_owl(part, b, h, w, t):
    body = mix(under(b, .2), (214, 176, 120), (180, 136, 88))
    body = mix((np.sin(b[:, 1] * 26) > .6) & (b[:, 2] > -.75), (82, 58, 40), body)
    body = mix(~under(b, .2) & (mottle(b, 1.4) > .5), (98, 70, 48), body)
    head = mix((h[:, 0] > .35) & (h[:, 2] < .55), (212, 138, 66), (170, 124, 80))
    head = mix((h[:, 0] > .3) & (np.abs(np.hypot(h[:, 1], h[:, 2] + .1) - .88) < .1), (60, 42, 32), head)
    head = mix((h[:, 0] > .6) & (np.abs(h[:, 1]) < .1), (232, 220, 196), head)
    head = mix(h[:, 2] > 1.05, (56, 40, 32), head)
    wing = mix(np.sin(w[:, 0] * 24) > .5, (204, 166, 112), feathers(w, (156, 116, 76), (96, 70, 48), .5))
    tail = mix(np.sin(t[:, 0] * 22) > .45, (90, 64, 44), (188, 146, 96))
    return paint(part, body, head, wing, tail, (60, 56, 56))


def great_spotted_woodpecker(part, b, h, w, t):
    body = mix(under(b, .3), (230, 224, 210), (36, 34, 42))
    body = mix((b[:, 0] < -.5) & under(b, -.1), (210, 40, 52), body)
    head = mix((h[:, 2] > .3) | (h[:, 0] < -.4), (36, 34, 42), WHITE)
    head = mix((h[:, 0] < -.45) & between(h[:, 2], .05, .6), (210, 40, 52), head)
    head = mix(between(h[:, 2], -.5, -.25) & (h[:, 0] > -.8) & (h[:, 0] < .7), (36, 34, 42), head)
    wing = mix(w[:, 0] < .34, WHITE, mix((w[:, 0] > .4) & (np.sin(w[:, 0] * 46) > .45) & (w[:, 1] < .5), WHITE, (36, 34, 42)))
    tail = mix((t[:, 1] > .72) & (np.sin(t[:, 0] * 22) > 0), WHITE, (36, 34, 42))
    return paint(part, body, head, wing, tail, (84, 86, 96))


def black_woodpecker(part, b, h, w, t):
    head = mix((h[:, 2] > .5) & between(h[:, 0], -.7, .6), (214, 32, 42), (40, 38, 46))
    beak = mix(h[:, 0] > 1.8, (70, 70, 76), (222, 214, 190))
    return paint(part, (40, 38, 46), head, feathers(w, (54, 52, 60), (30, 28, 34), .6), (30, 28, 34), beak)


def coal_tit(part, b, h, w, t):
    body = mix(under(b, .35), (222, 208, 186), (102, 112, 128))
    body = mix((b[:, 0] > .65) & (b[:, 2] > -.2) & (np.abs(b[:, 1]) < .45), (36, 34, 42), body)
    head = mix(between(h[:, 2], -.55, .28) & (np.abs(h[:, 1]) > .38) & between(h[:, 0], -.5, .72), WHITE, (36, 34, 42))
    head = mix((h[:, 0] < -.5) & (h[:, 2] > -.2) & (np.abs(h[:, 1]) < .35), WHITE, head)
    wing = mix(between(w[:, 0], .24, .3) | between(w[:, 0], .37, .42), WHITE, feathers(w, (112, 120, 134), (70, 76, 90), .6))
    return paint(part, body, head, wing, (82, 88, 102), (40, 38, 44))


def crested_tit(part, b, h, w, t):
    body = mix(under(b, .35), (226, 210, 186), (142, 118, 90))
    body = mix((b[:, 0] > .65) & (b[:, 2] > -.2) & (np.abs(b[:, 1]) < .45), (36, 34, 42), body)
    head = mix(h[:, 2] > .3, mix(np.sin(h[:, 2] * 16 + h[:, 0] * 9) > .1, (36, 34, 42), WHITE), (236, 230, 216))
    cheek = np.hypot(h[:, 0] + .1, h[:, 2] + .15)
    head = mix((np.abs(cheek - .5) < .08) & (np.abs(h[:, 1]) > .45) & (h[:, 0] < .5), (36, 34, 42), head)
    head = mix(between(h[:, 2], -.04, .12) & between(h[:, 0], .2, .7), (36, 34, 42), head)
    head = mix((h[:, 2] < -.45) & (h[:, 0] > .3), (36, 34, 42), head)
    head = mix((h[:, 0] < -.55) & (h[:, 2] < .25), (36, 34, 42), head)
    return paint(part, body, head, feathers(w, (156, 130, 98), (104, 86, 66), .6), (112, 92, 70), (40, 38, 44))


def eurasian_jay(part, b, h, w, t):
    body = mix(under(b, .3), (206, 170, 156), (172, 136, 124))
    body = mix((b[:, 0] < -.6) & ~under(b, .2), WHITE, body)
    head = mix(h[:, 2] > .3, mix(np.sin(h[:, 1] * 24) > .3, (40, 36, 40), (230, 224, 216)), (186, 150, 136))
    head = mix(between(h[:, 2], -.5, -.15) & (h[:, 0] > .2) & (np.abs(h[:, 1]) > .3), (36, 32, 38), head)
    head = mix((h[:, 2] < -.45) & (h[:, 0] > .4) & (np.abs(h[:, 1]) < .3), WHITE, head)
    covert = w[:, 0] < .32
    wing = mix(covert, mix(np.sin(w[:, 0] * 70) > .2, (60, 126, 214), mix(np.sin(w[:, 0] * 70) > -.4, (230, 240, 250), (24, 24, 36))),
               mix(between(w[:, 0], .36, .48) & (w[:, 1] > -.4), WHITE, (34, 32, 38)))
    return paint(part, body, head, wing, (34, 32, 38), (46, 42, 46))


def raven(part, b, h, w, t):
    body = mix((b[:, 0] > .55) & under(b, .1) & (np.sin(b[:, 1] * 20) > .3), (56, 54, 70), (34, 32, 42))
    return paint(part, body, (34, 32, 42), feathers(w, (46, 46, 62), (26, 24, 32), .6), (30, 28, 38), (30, 28, 34))


def white_throated_dipper(part, b, h, w, t):
    body = mix(~under(b, .3), (64, 50, 44), (58, 46, 40))
    body = mix(between(b[:, 2], -.55, -.15) & (b[:, 0] > -.1), (126, 68, 40), body)
    body = mix((b[:, 0] > .3) & between(b[:, 2], -.2, .5) & (np.abs(b[:, 1]) < .75), WHITE, body)
    head = mix((h[:, 2] < -.2) & (h[:, 0] > .15), WHITE, (104, 76, 58))
    return paint(part, body, head, feathers(w, (78, 64, 58), (48, 40, 38), .6), (50, 42, 38), (44, 40, 42))


def white_wagtail(part, b, h, w, t):
    body = mix(under(b, .3), (238, 236, 230), (132, 136, 144))
    body = mix((b[:, 0] > .45) & (b[:, 2] > -.15) & (np.abs(b[:, 1]) < .7), (34, 32, 38), body)
    head = mix(((h[:, 2] > .25) & (h[:, 0] < .7)) | (h[:, 0] < -.45), (34, 32, 38), WHITE)
    head = mix((h[:, 2] < -.35) & (h[:, 0] > .15), (34, 32, 38), head)
    wing = mix(between(w[:, 0], .2, .3) | (w[:, 1] < -.4), WHITE, (54, 54, 62))
    return paint(part, body, head, wing, mix(t[:, 1] > .62, WHITE, (34, 32, 38)), (34, 32, 38))


def coot(part, b, h, w, t):
    head = mix((h[:, 0] > .75) & (h[:, 2] > -.15) & (np.abs(h[:, 1]) < .38), (238, 236, 228), (34, 34, 40))
    return paint(part, (52, 54, 64), head, feathers(w, (66, 68, 78), (42, 42, 50), .6), (36, 36, 44), (232, 230, 222))


def moorhen(part, b, h, w, t):
    body = mix(~under(b, .4), (88, 78, 58), (64, 68, 88))
    body = mix((np.abs(b[:, 1]) > .78) & between(b[:, 2], -.05, .2), WHITE, body)
    head = mix((h[:, 0] > .75) & (h[:, 2] > -.15) & (np.abs(h[:, 1]) < .38), (206, 40, 36), (56, 60, 80))
    tail = mix(t[:, 1] > .45, WHITE, (36, 36, 44))
    beak = mix(h[:, 0] > 1.4, (236, 206, 60), (206, 40, 36))
    return paint(part, body, head, feathers(w, (98, 86, 64), (70, 62, 46), .6), tail, beak)


def greenfinch(part, b, h, w, t):
    body = mix(under(b, .3), (178, 192, 82), (124, 142, 70))
    head = mix((h[:, 2] > -.1) & (h[:, 0] < .6) & (np.abs(h[:, 1]) > .55), (138, 146, 128), (130, 150, 70))
    wing = mix((w[:, 1] < -.5) & (w[:, 0] > .3), (238, 216, 44), mix(w[:, 0] < .3, (130, 146, 120), (70, 74, 70)))
    tail = mix((t[:, 0] < .45) & (t[:, 1] > .55), (238, 216, 44), (60, 64, 58))
    return paint(part, body, head, wing, tail, (222, 192, 172))


def black_redstart(part, b, h, w, t):
    body = mix(under(b, .3), (58, 58, 66), (92, 92, 102))
    body = mix((b[:, 0] > .3) & (b[:, 2] > -.4), (34, 32, 38), body)
    body = mix((b[:, 0] < -.55) & under(b, 0), (214, 100, 48), body)
    head = mix((h[:, 0] > .1) & (h[:, 2] < .2), (34, 32, 38), (96, 96, 106))
    wing = mix(between(w[:, 0], .3, .6) & (w[:, 1] > .1), (222, 222, 224), (52, 50, 58))
    tail = mix(t[:, 1] < .22, (70, 54, 46), (214, 100, 48))
    return paint(part, body, head, wing, tail, (34, 32, 38))


def common_redstart(part, b, h, w, t):
    body = mix(under(b, .3), (226, 112, 52), (112, 118, 132))
    body = mix(under(b, .3) & (b[:, 0] < -.4), (236, 214, 190), body)
    body = mix((b[:, 0] > .62) & between(b[:, 2], -.1, .5) & (np.abs(b[:, 1]) < .6), (34, 32, 38), body)
    head = mix((h[:, 0] > .2) & (h[:, 2] < .15), (34, 32, 38), (112, 118, 132))
    head = mix((h[:, 0] > .45) & between(h[:, 2], .15, .42), WHITE, head)
    tail = mix(t[:, 1] < .22, (86, 64, 52), (210, 100, 48))
    return paint(part, body, head, feathers(w, (130, 116, 100), (92, 82, 74), .6), tail, (34, 32, 38))


def blackcap(part, b, h, w, t):
    body = mix(under(b, .3), (198, 196, 186), (128, 126, 112))
    head = mix((h[:, 2] > .36) & between(h[:, 0], -.55, .82), (30, 28, 34), (146, 146, 140))
    return paint(part, body, head, feathers(w, (142, 138, 122), (98, 96, 86), .6), (104, 102, 92), (54, 50, 54))


def collared_dove(part, b, h, w, t):
    body = mix((b[:, 0] > .1) & under(b, .5), (208, 182, 172), (194, 178, 160))
    collar = (b[:, 0] > .6) & between(b[:, 2], .32, .52) & (np.abs(b[:, 1]) > .3)
    body = mix(collar, (36, 34, 40), body)
    body = mix((b[:, 0] > .6) & between(b[:, 2], .52, .58) & (np.abs(b[:, 1]) > .3), WHITE, body)
    wing = mix(w[:, 0] > .66, (92, 86, 86), mix(w[:, 0] < .3, (176, 176, 176), (182, 166, 148)))
    tail = mix(t[:, 0] > .7, (230, 226, 218), (168, 156, 142))
    return paint(part, body, (182, 168, 156), wing, tail, (54, 48, 50))


def starling(part, b, h, w, t):
    sheen = np.sin(b[:, 1] * 4 + b[:, 0] * 3 + b[:, 2] * 2)
    body = mix(sheen > .3, (56, 92, 74), mix(sheen < -.4, (78, 56, 96), (40, 40, 52)))
    body = mix(~under(b, .2) & (np.sin(b[:, 0] * 30) * np.sin(b[:, 1] * 30) > .8), (214, 196, 160), body)
    head = mix(np.sin(h[:, 1] * 4 + h[:, 2] * 3) > .3, (84, 60, 104), (44, 46, 58))
    wing = mix(np.sin(w[:, 0] * 22 + w[:, 1] * 5) > .65, (170, 150, 112), (46, 46, 56))
    return paint(part, body, head, wing, (40, 40, 50), (232, 200, 64))


def barn_swallow(part, b, h, w, t):
    body = mix(under(b, .25), (238, 218, 192), (34, 54, 112))
    body = mix((b[:, 0] > .45) & between(b[:, 2], -.15, .35), (34, 54, 112), body)
    head = mix((h[:, 0] > .45) & between(h[:, 2], -.7, -.05), (184, 62, 42), (34, 54, 112))
    head = mix((h[:, 0] > .7) & between(h[:, 2], .1, .4), (184, 62, 42), head)
    tail = mix(between(t[:, 0], .45, .58) & between(t[:, 1], .2, .7), WHITE, (30, 44, 90))
    return paint(part, body, head, feathers(w, (40, 56, 100), (26, 34, 66), .7), tail, (30, 28, 34))


def common_swift(part, b, h, w, t):
    head = mix((h[:, 0] > .35) & (h[:, 2] < -.25), (178, 172, 162), (50, 46, 48))
    return paint(part, (48, 44, 46), head, feathers(w, (58, 54, 56), (36, 34, 36), .7), (40, 38, 40), (30, 28, 30))


def spec(size, plumage, body, head, beak, tail, upright, leg, **extra):
    return dict(size=size, plumage=plumage, body=body, head=head, beak=beak, tail=tail, upright=upright, leg=leg, **extra)


OWL = dict(head_shape=(.82, 1.04, 1), eye_dir=(.86, .45, .18), stance=4, eye=2.4)
LARGE = dict(frame='large')
# size: scale; body: half lengths (forward, side, up); head radius; beak (length, thickness); tail (length, half width);
# upright: how steeply it stands; leg colour. Optional: frame, crest ('ears' / 'crest' / 'shield'), head_shape (radii
# factors), eye_dir, eye (2+ = big eye), ring (eye ring or iris colour), stance (leg height), wing_len (folded wing),
# cock (tail raised), flat (flatter beak), gloss (shading for black plumage), stoop (how far it tips forward to peck).
VALLEY_BIRDS = {
    'blue_tit': spec(.84, blue_tit, (11.5, 9, 9.2), 7.4, (3.8, 1.8), (13, 3), 22, (84, 100, 130)),
    'song_thrush': spec(1.06, song_thrush, (13.4, 9.2, 9.4), 7, (6.8, 1.9), (16, 3.8), 26, (198, 152, 132)),
    'wren': spec(.74, wren, (10.5, 9.2, 9.6), 7, (5.2, 1.3), (9, 2.6), 16, (156, 116, 96), cock=46),
    'chiffchaff': spec(.8, chiffchaff, (12, 8.4, 8.6), 6.8, (5, 1.3), (14, 3), 20, (64, 52, 50)),
    'nuthatch': spec(.9, nuthatch, (13, 9.6, 9), 7.4, (7.4, 1.9), (9, 3.4), 6, (152, 130, 104)),
    'cuckoo': spec(1.34, cuckoo, (14, 8.6, 8.6), 6.6, (5.4, 1.9), (23, 4.2), 14, (226, 186, 64), ring=(236, 196, 60), frame='large', wing_len=1.1),
    'wood_pigeon': spec(1.56, wood_pigeon, (15, 11, 11), 6, (4.4, 1.7), (16, 5), 10, (202, 96, 104), ring=(230, 226, 190), frame='large'),
    'green_woodpecker': spec(1.36, green_woodpecker, (14, 9.6, 9.6), 7, (10, 2.2), (14, 4.2), 30, (110, 116, 110), ring=(236, 236, 226), frame='large'),
    'goldfinch': spec(.84, goldfinch, (12, 9, 9), 7.4, (5.2, 2.4), (13, 3.2), 22, (196, 160, 146)),
    'kingfisher': spec(.92, kingfisher, (11, 8.6, 8.6), 8.4, (10.5, 2.2), (6.5, 3), 28, (232, 92, 60), wing_len=.85, stance=4),
    'grey_wagtail': spec(.9, grey_wagtail, (12.4, 8, 8.4), 6.6, (5, 1.4), (23, 3), 10, (196, 156, 144), stance=8),
    'mallard': spec(1.5, mallard, (17, 11, 9.4), 7, (9, 2.8), (8, 5), 2, (240, 132, 52), stance=4.5, flat=2.4, stoop=.35, frame='large'),
    'scops_owl': spec(1.04, scops_owl, (10.8, 9.6, 10), 8, (3.2, 1.7), (8, 4), 58, (150, 140, 130), crest='ears', ring=(236, 200, 52), **OWL),
    'little_owl': spec(1.1, little_owl, (11.4, 10.4, 10.4), 8.2, (3.2, 1.8), (8, 4.4), 44, (226, 214, 190), ring=(240, 206, 50),
                       **{**OWL, 'head_shape': (.84, 1.06, .86), 'stance': 6.5}),
    'nightjar': spec(1.22, nightjar, (14, 9, 8), 7.2, (2.4, 1.8), (17, 3.8), 4, (110, 96, 88), stance=3, wing_len=1.2,
                     head_shape=(1, 1.06, .84), eye=2.2, frame='large'),
    'tawny_owl': spec(1.56, tawny_owl, (11.8, 11, 11), 9.4, (3.2, 2), (8, 5), 58, (196, 166, 128), **OWL, **LARGE),
    'long_eared_owl': spec(1.5, long_eared_owl, (11.8, 9.6, 9.8), 8, (3, 1.8), (9, 4.4), 64, (200, 166, 120), crest='ears',
                           ring=(240, 140, 40), **OWL, **LARGE),
    'great_spotted_woodpecker': spec(1.06, great_spotted_woodpecker, (13, 9.2, 9.4), 7.2, (8.6, 2.2), (13, 3.6), 34, (84, 86, 96)),
    'black_woodpecker': spec(1.62, black_woodpecker, (14.4, 9, 9.2), 7.2, (10.5, 2.6), (17, 4), 36, (70, 70, 78),
                             ring=(240, 238, 226), gloss=True, frame='large'),
    'coal_tit': spec(.76, coal_tit, (11.4, 8.8, 9), 7.6, (3.8, 1.5), (12, 3), 22, (74, 76, 88)),
    'crested_tit': spec(.8, crested_tit, (11.6, 8.8, 9), 7.4, (3.8, 1.5), (12, 3), 22, (84, 84, 96), crest='crest'),
    'eurasian_jay': spec(1.4, eurasian_jay, (14.4, 10, 10), 7.6, (6.6, 2.6), (17, 4.6), 22, (180, 140, 122), ring=(214, 222, 236), frame='large'),
    'raven': spec(1.7, raven, (15, 10, 10), 7.8, (10.5, 3.6), (19, 5), 20, (40, 38, 46), gloss=True, frame='large'),
    'white_throated_dipper': spec(.96, white_throated_dipper, (11.6, 10, 10.2), 7.4, (5, 1.8), (8, 3.4), 18, (118, 110, 112), cock=22),
    'white_wagtail': spec(.92, white_wagtail, (12.4, 8, 8.4), 6.6, (5, 1.4), (22, 3), 10, (46, 44, 52), stance=8),
    'coot': spec(1.5, coot, (15, 10.6, 10), 7, (5.6, 2.4), (6, 4), 6, (130, 150, 80), ring=(196, 36, 40), crest='shield', stance=8, stoop=.55, frame='large'),
    'moorhen': spec(1.36, moorhen, (14, 9.6, 9.6), 6.6, (5.4, 2.2), (7, 4), 12, (184, 200, 70), ring=(196, 40, 40), crest='shield',
                    cock=30, stance=10, stoop=.6, frame='large'),
    'greenfinch': spec(.92, greenfinch, (12.6, 9.4, 9.4), 7.6, (5.6, 2.8), (13, 3.4), 20, (210, 166, 152)),
    'black_redstart': spec(.88, black_redstart, (12.2, 8.8, 9), 7, (5, 1.5), (14, 3.4), 26, (40, 38, 44), stance=8),
    'common_redstart': spec(.86, common_redstart, (12.2, 8.8, 9), 7, (5, 1.5), (14, 3.4), 26, (40, 38, 44), stance=8),
    'blackcap': spec(.88, blackcap, (12.4, 8.8, 9), 7, (5, 1.6), (14, 3.2), 20, (84, 84, 94)),
    'collared_dove': spec(1.36, collared_dove, (14, 9.6, 9.8), 5.8, (4.4, 1.5), (17, 4.6), 12, (190, 104, 110), ring=(160, 40, 40), frame='large'),
    'starling': spec(1.0, starling, (13.4, 9.6, 9.4), 7, (7.6, 2), (9, 3.8), 18, (200, 120, 110), gloss=True),
    'barn_swallow': spec(.92, barn_swallow, (12.4, 8.2, 8), 6.8, (2.8, 1.6), (22, 2.6), 14, (54, 46, 48), stance=3.6, wing_len=1.3),
    'common_swift': spec(.96, common_swift, (13, 8.4, 8), 7, (2.4, 1.8), (10, 3.4), 10, (54, 46, 48), stance=2.6, wing_len=1.6, gloss=True),
}
