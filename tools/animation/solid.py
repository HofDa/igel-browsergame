"""Draws a solid model as pixel art: one colour per pixel, four tones of light, a dark rim."""
import numpy as np

from birds import FORWARD, LIGHT
from common import opaque


def render(model, view, size, anchor, elevation, ink, depth_range, seam_step, scale, detail=1.5):
    """model: has distance(p), parts(p) and colours(p, part) in its own frame (forward, left, up).

    Returns the picture, a function that projects model points onto it, and the view's axes.
    """
    w, h = size
    f = np.array(FORWARD[view], float)
    left = np.array((f[1], -f[0]))
    se, ce = np.sin(elevation), np.cos(elevation)
    sx, sy = np.meshgrid(np.arange(w) - anchor[0] + .5, np.arange(h) - anchor[1] + .5)

    def local(x, y, t):
        X, Y, Z = x, y * se + t * ce, -y * ce + t * se
        return np.stack((X * f[0] + Y * f[1], X * left[0] + Y * left[1], Z), -1) / scale

    x, y = sx.ravel(), sy.ravel()
    t = np.full(x.shape, float(depth_range))
    live, hit = np.ones(x.shape, bool), np.zeros(x.shape, bool)
    for _ in range(45):
        i = np.nonzero(live)[0]
        if not len(i):
            break
        d = model.distance(local(x[i], y[i], t[i])) * scale
        hit[i] = d < .12
        t[i] -= np.where(d < .12, 0, d * .85)
        live[i] = (d >= .12) & (t[i] > -depth_range)
    i = np.nonzero(hit)[0]
    p = local(x[i], y[i], t[i])
    e = .3
    grad = np.stack([model.distance(p + np.eye(3)[k] * e) - model.distance(p - np.eye(3)[k] * e) for k in range(3)], -1)
    grad /= np.maximum(np.linalg.norm(grad, axis=-1, keepdims=True), 1e-6)
    light = np.stack((grad[:, 0] * f[0] + grad[:, 1] * left[0], grad[:, 0] * f[1] + grad[:, 1] * left[1], grad[:, 2]), -1) @ LIGHT
    part = np.argmin(model.parts(p), 0)
    colour = model.colours(p, part)
    ruffle = .08 * detail * np.sin(1.5 * p[:, 0] + 2 * np.sin(.9 * p[:, 2] + p[:, 1] * .6))
    tone = np.digitize(light + ruffle, (-.2, .25, .75))
    colour = np.clip(colour * np.array(((.55, .5, .6), (.78, .74, .8), (1, 1, 1), (1.14, 1.12, 1.06)))[tone], 0, 255)
    out = np.zeros((h, w, 4), np.uint8)
    flat = out.reshape(-1, 4)
    flat[i, :3], flat[i, 3] = colour.astype(np.uint8), 255
    ids, depth = np.full(w * h, -1), np.full(w * h, -99.)
    ids[i], depth[i] = part, t[i]
    ids, depth = ids.reshape(h, w), depth.reshape(h, w)
    full = opaque(out)
    seam, rim = np.zeros_like(full), np.zeros_like(full)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        other, od = np.roll(ids, (dy, dx), (0, 1)), np.roll(depth, (dy, dx), (0, 1))
        seam |= full & (other >= 0) & (od > depth + seam_step)
        rim |= np.roll(full, (dy, dx), (0, 1))
    out[seam, :3] = (out[seam, :3] * .5).astype(np.uint8)
    out[rim & ~full] = (*ink, 255)

    def project(q):
        q = np.array(q, float) * scale
        X, Y, Z = q[0] * f[0] + q[1] * left[0], q[0] * f[1] + q[1] * left[1], q[2]
        return X + anchor[0] - .5, Y * se - Z * ce + anchor[1] - .5, Y * ce + Z * se

    return out, project, f, left, se, ce
