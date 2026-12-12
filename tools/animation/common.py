"""Shared pixel helpers: load idle art, warp it, outline it and write clips back to an Aseprite atlas."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ART = Path(__file__).resolve().parents[2] / 'assets' / 'art'
DIRECTIONS = ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se']
MIRROR = {'e': 'w', 'se': 'sw', 'ne': 'nw'}
VIEWS = ['w', 'sw', 's', 'n', 'nw']


class Atlas:
    def __init__(self, path):
        self.path = ART / path
        self.data = json.loads(self.path.with_suffix('.json').read_text())
        self.image = Image.open(self.path.with_suffix('.png')).convert('RGBA')
        frames = self.data['frames']
        self.frames = list(frames.values()) if isinstance(frames, dict) else frames
        self.clips = {}
        for tag in self.data['meta']['frameTags']:
            cells = []
            for f in self.frames[tag['from']:tag['to'] + 1]:
                r = f['frame']
                box = (r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h'])
                cells.append((np.array(self.image.crop(box)), f['duration']))
            self.clips[tag['name']] = (tag, cells)
        self.w, self.h = r['w'], r['h']

    def frame(self, tag, index=0):
        return self.clips[tag][1][index][0].copy()

    def set_clip(self, name, views, duration):
        """Replaces `name` in all eight directions; `views` maps the five drawn views to frame lists."""
        durations = duration if isinstance(duration, list) else None
        for direction in DIRECTIONS:
            cells = views[MIRROR.get(direction, direction)]
            if direction in MIRROR:
                cells = [c[:, ::-1] for c in cells]
            tag = self.clips[f'{name}_{direction}'][0]
            self.clips[f'{name}_{direction}'] = (
                tag, [(c, durations[i] if durations else duration) for i, c in enumerate(cells)])

    def add_clip(self, name, views, duration):
        for direction in DIRECTIONS:
            tag = {'name': f'{name}_{direction}', 'from': 0, 'to': 0, 'direction': 'forward'}
            self.clips.setdefault(tag['name'], (tag, []))
        self.set_clip(name, views, duration)

    def save(self):
        total = sum(len(cells) for _, cells in self.clips.values())
        cols = max(1, 2048 // self.w)
        rows = -(-total // cols)
        if rows * self.h > 4096:
            cols = 4096 // self.w
            rows = -(-total // cols)
        assert rows * self.h <= 4096, f'{self.path.name}: atlas higher than the 4096 px mobile texture limit'
        sheet = np.zeros((rows * self.h, cols * self.w, 4), np.uint8)
        template = self.frames[0]
        frames, tags, i = [], [], 0
        for tag, cells in self.clips.values():
            tags.append({**tag, 'from': i, 'to': i + len(cells) - 1})
            for cell, duration in cells:
                x, y = i % cols * self.w, i // cols * self.h
                sheet[y:y + self.h, x:x + self.w] = cell
                frames.append({**template, 'frame': {'x': x, 'y': y, 'w': self.w, 'h': self.h}, 'duration': duration})
                i += 1
        keyed = isinstance(self.data['frames'], dict)
        self.data['frames'] = {str(n): f for n, f in enumerate(frames)} if keyed else frames
        self.data['meta']['frameTags'] = tags
        self.data['meta']['size'] = {'w': cols * self.w, 'h': rows * self.h}
        Image.fromarray(sheet).save(self.path.with_suffix('.png'), optimize=True)
        self.path.with_suffix('.json').write_text(json.dumps(self.data, indent=2) + '\n')


def polygon(shape, points):
    image = Image.new('L', (shape[1], shape[0]))
    ImageDraw.Draw(image).polygon([tuple(p) for p in points], fill=1, outline=1)
    return np.array(image, bool)


def opaque(a):
    return a[..., 3] > 127


def over(base, top):
    mask = opaque(top)
    base[mask] = top[mask]
    return base


def warp(src, dx, dy):
    """Moves pixels by a smooth displacement field (nearest sampling, so the palette stays untouched)."""
    h, w = src.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    sx = np.floor(xx - dx + .5).astype(int)
    sy = np.floor(yy - dy + .5).astype(int)
    ok = (sx >= 0) & (sy >= 0) & (sx < w) & (sy < h)
    out = np.zeros_like(src)
    out[ok] = src[sy[ok], sx[ok]]
    return out


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def drop_specks(a, size=12):
    labels, n = ndimage.label(opaque(a), np.ones((3, 3)))
    if n:
        counts = ndimage.sum(np.ones(labels.shape), labels, range(1, n + 1))
        for i, c in enumerate(counts, 1):
            if c < size:
                a[labels == i] = 0
    return a


def edge(mask):
    return mask & ~ndimage.binary_erosion(mask, ndimage.generate_binary_structure(2, 1))


def contact_sheet(rows, path, scale=2):
    w = max(sum(c.shape[1] for c in row) for row in rows)
    h = sum(row[0].shape[0] for row in rows)
    out = Image.new('RGBA', (w, h), (92, 127, 69, 255))
    y = 0
    for row in rows:
        x = 0
        for c in row:
            out.alpha_composite(Image.fromarray(c), (x, y))
            x += c.shape[1]
        y += row[0].shape[0]
    out.resize((w * scale, h * scale), 0).save(path)
