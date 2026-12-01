import type * as Phaser from 'phaser';
import { PROP_FRAMES } from '../assets/AssetRegistry';
import {
  BADGER_BARRIERS, BADGER_GARDEN_BOUNDS, BADGER_GARDEN_GOAL, BADGER_HEDGE, BADGER_LEAVES, BADGER_ROUTE
} from '../config/badgerGarden';
import { pointInHabitatRect } from '../systems/HabitatCoverSystem';
import { fill, jitter, SceneryKit, type GardenScenery } from './gardenScenery';

const SOUTH_PATH_Y = 330;

/** Terrain and structures of the badger test garden at the woodland edge (v8.2). */
export function createBadgerScenery(scene: Phaser.Scene): GardenScenery {
  const kit = new SceneryKit(scene);
  const sett = BADGER_ROUTE.rest;
  kit.terrain('badger-garden-ground-v8-2', g => {
    fill(g, 0x18312d, 0, 0, 640, 360);
    const b = BADGER_GARDEN_BOUNDS;
    fill(g, 0x344e38, b.x, b.y, b.width, b.height);
    const lawn = [0x55704a, 0x51694a, 0x5a744c, 0x4d6644];
    const rough = [0x3b573c, 0x405b3e, 0x37523a, 0x455f40];
    const woodland = [0x2b4334, 0x324b37, 0x283e31, 0x36503a];
    const litter = [0x6e4a2c, 0x7f5a33, 0x5e4026, 0x8c6438];
    const soil = [0x4f3a2a, 0x5a4330, 0x463325, 0x604832];
    for (let y = 14; y < 346; y += 2) for (let x = 12; x < 628; x += 2) {
      const t = jitter(x, y);
      const mown = ((x - 310) / 190) ** 2 + ((y - 150) / 70) ** 2 < 1 + (t % 7) * .012;
      const edge = y < 64 + Math.sin(x / 31) * 6;
      const bare = Math.hypot(x - sett.x, y - sett.y - 6) < 22 + (t % 5);
      const path = Math.abs(y - (SOUTH_PATH_Y + Math.sin(x / 41) * 4)) < 7 && x > 90 && x < 520;
      const colors = bare ? soil : pointInHabitatRect({ x, y }, BADGER_LEAVES) ? litter : edge ? woodland
        : path ? soil : mown ? lawn : rough;
      fill(g, colors[t % 4]!, x, y, 2, 2);
      if (t % 67 === 0 && mown) fill(g, 0x7e9466, x, y, 1, 2, .6);
      if (t % 41 === 0 && !mown && !bare) fill(g, 0x6f8150, x, y, 1, 3, .7);
    }
    // dug patches on the lawn where the badger forages
    for (const index of BADGER_ROUTE.digNodes ?? []) {
      const n = BADGER_ROUTE.nodes[index]!;
      for (let i = 0; i < 9; i++) fill(g, soil[i % 4]!, n.x - 8 + (jitter(i, index) % 16), n.y + 4 + (i % 3) * 2, 3, 2, .9);
    }
    // sett entrance
    fill(g, 0x140912, sett.x - 9, sett.y - 6, 18, 8);
    fill(g, 0x34393f, sett.x - 11, sett.y - 8, 22, 2);
    const r = BADGER_GARDEN_GOAL;
    fill(g, 0x5b5942, r.x + 2, r.y + 18, r.width - 4, r.height - 18);
  });
  // woodland edge behind the garden
  for (let x = 22; x < 640; x += 46) {
    kit.prop(x + (jitter(x, 3) % 14), 52 + (jitter(x, 9) % 8), x % 92 < 46 ? PROP_FRAMES.TREE_ELDER : PROP_FRAMES.TREE_APPLE,
      .82 + (jitter(x, 1) % 10) / 60);
  }
  for (let x = 15; x < 640; x += 29) kit.prop(x, 358, ['hedge_front_0', 'hedge_front_1', 'hedge_front_2'][Math.floor(x / 29) % 3]!);
  kit.prop(sett.x - 26, sett.y + 4, PROP_FRAMES.MOSS_ROCK_0, 1.1);
  kit.prop(sett.x + 24, sett.y + 2, PROP_FRAMES.TREE_STUMP, 1.0);
  kit.hedgeBand(BADGER_HEDGE);
  kit.leaves(BADGER_LEAVES, 30);
  kit.fading(kit.prop(173, 158, PROP_FRAMES.COVER_BRAMBLE, 1.05), { x: 150, y: 120, width: 46, height: 36 });
  kit.prop(362, 316, PROP_FRAMES.SHELTER_DEADWOOD_PILE, 1.14);
  kit.prop(60, 326, PROP_FRAMES.SHELTER_BIRTH_NEST, 1.05);
  kit.prop(584, 326, PROP_FRAMES.SHELTER_DEADWOOD_PILE, 1.1);
  kit.prop(302, 203, PROP_FRAMES.FALLEN_LOG_H, 1.0);
  kit.prop(460, 250, PROP_FRAMES.GRASS_TUFT_1);
  kit.prop(118, 200, PROP_FRAMES.GRASS_TUFT_0);
  kit.stoneWall(BADGER_BARRIERS[0]!);
  kit.sign(300, 120, 'Rasen');
  kit.sign(sett.x, sett.y + 22, 'Dachsbau');
  kit.sign(583, 250, 'Unterschlupf');
  return kit;
}
