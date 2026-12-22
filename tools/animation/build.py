"""Rebuilds every movement clip in assets/art from the idle art.

    uv run --with numpy --with pillow --with scipy tools/animation/build.py

Safe to rerun: it only reads the idle and perch frames, which it never changes.
"""
import bat
import birds
import brillenschaf
import cat
import coop
import creatures
import dog
import garden_bugs
import doze
import hedgehog_comfort
import hedgehog_walk
import haflinger
import hare
import hen
import marmot
import marten
import mole
import moth
import owl
import quadrupeds
import rodents
import sleep
import small
import spider
import ungulates


def main():
    built = [quadrupeds.build(name) for name in quadrupeds.ANIMALS]
    for atlas, clips in built:
        if atlas.path.name == 'badger_v9':
            clips.update(sleep.build(atlas))
        elif atlas.path.name in ('fox_v9', 'dog_v9'):
            clips.update(doze.build(atlas, atlas.path.name[:3]))
        if atlas.path.name == 'dog_v9':
            clips.update(dog.build(atlas))
        if atlas.path.name == 'hedgehog_juvenile_opt':
            clips.update(hedgehog_walk.build(atlas)[1])
            clips.update(hedgehog_comfort.build(atlas))
    built += list(creatures.build())
    built.append(owl.build())
    built += [*birds.build(), bat.build(), mole.build(), marmot.build(), cat.build(), marten.build(), *small.build(), *rodents.build(), *hare.build(), *ungulates.build(), haflinger.build(), brillenschaf.build(), *hen.build(), moth.build(), spider.build(), *garden_bugs.build()]
    coop.build()
    for atlas, clips in built:
        atlas.save()
        print(f'{atlas.path.name}: {", ".join(clips)}')


if __name__ == '__main__':
    main()
