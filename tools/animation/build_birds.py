"""Draws only the bird sheets, in parallel, and a contact sheet of every species.

    uv run --with numpy --with pillow --with scipy tools/animation/build_birds.py [name ...] [--preview]

--preview draws just the contact sheet (four poses per species) without writing any sheet.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw

import birds

SHEET = Path(__file__).resolve().parents[2] / 'exports' / 'bird-sprites.png'
POSES = [('idle', 0, 'sw'), ('sing', 4, 'w'), ('fly', 1, 'sw'), ('hop', 0, 'n')]


def save(name):
    for atlas, clips in birds.build([name]):
        atlas.save()
        return name, sum(len(frames) for views in clips.values() for frames in views.values())


def poses(name):
    bird = birds.Bird(name)
    clips = birds.animations(bird)
    return name, [bird.pose(**clips[clip][0][frame]).draw(view) for clip, frame, view in POSES]


def contact_sheet(drawn):
    """One row per species, cells cropped to the large frame so small and large birds keep their relative size."""
    cw, ch, (ax, ay) = birds.FRAMES['large']
    label_w, rows = 170, len(drawn)
    out = Image.new('RGBA', (label_w + cw * len(POSES), ch * rows), (220, 226, 200, 255))
    pen = ImageDraw.Draw(out)
    for r, (name, frames) in enumerate(drawn):
        if r % 2:
            pen.rectangle((0, r * ch, out.width, (r + 1) * ch), fill=(206, 216, 186, 255))
        pen.text((8, r * ch + ch // 2 - 6), f'{r + 1:02d} {name.replace("_", " ")}', fill=(32, 50, 40, 255))
        for c, frame in enumerate(frames):
            h, w = frame.shape[:2]
            fx, fy = birds.FRAMES['large' if w > 96 else 'small'][2]
            out.alpha_composite(Image.fromarray(frame), (label_w + c * cw + ax - fx, r * ch + ay - fy))
    SHEET.parent.mkdir(exist_ok=True)
    out.resize((out.width * 2, out.height * 2), Image.NEAREST).save(SHEET)


def clipped(name):
    """Whether any frame of the bird touches the frame border."""
    bird = birds.Bird(name)
    for poses_, _ in birds.animations(bird).values():
        for pose in poses_:
            for view in birds.VIEWS:
                a = bird.pose(**pose).draw(view)[..., 3] > 0
                if a[0].any() or a[-1].any() or a[:, 0].any() or a[:, -1].any():
                    return True
    return False


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    names = args or list(birds.BIRDS)
    with ProcessPoolExecutor() as pool:
        if '--preview' in sys.argv:
            drawn = dict(pool.map(poses, names))
            contact_sheet([(n, drawn[n]) for n in names])
            print(SHEET)
            return
        if '--check' in sys.argv:
            for name, bad in zip(names, pool.map(clipped, names)):
                print(name, 'CLIPPED' if bad else 'ok')
            return
        for name, count in pool.map(save, names):
            print(f'bird_{name}: {count} frames')


if __name__ == '__main__':
    main()
