import type * as Phaser from 'phaser';
import { PROP_FRAMES } from '../assets/AssetRegistry';
import {
  FOX_BARRIERS, FOX_GARDEN_BOUNDS, FOX_GARDEN_GOAL, FOX_HEDGE, FOX_LEAVES, FOX_PATH_Y, FOX_WEST_HEDGE
} from '../config/foxGarden';
import { pointInHabitatRect } from '../systems/HabitatCoverSystem';
import { fill, jitter, SceneryKit, type GardenScenery } from './gardenScenery';

function onPath(x: number, y: number): boolean {
  const main = Math.abs(y - (FOX_PATH_Y + Math.sin(x / 47) * 7)) < 10 && x > 70 && x < 500;
  const spur = Math.abs(x - (96 + Math.sin(y / 29) * 6)) < 9 && y > 250 && y < FOX_PATH_Y;
  return main || spur;
}

/** Terrain and structures of the fox test garden (v8.1). */
export function createFoxScenery(scene: Phaser.Scene): GardenScenery {
  const kit = new SceneryKit(scene);
  kit.terrain('fox-garden-ground-v8-1', g => {
    fill(g, 0x18312d, 0, 0, 640, 360);
    const b = FOX_GARDEN_BOUNDS;
    fill(g, 0x344e38, b.x, b.y, b.width, b.height);
    const lawn = [0x55704a, 0x51694a, 0x5a744c, 0x4d6644];
    const rough = [0x3b573c, 0x405b3e, 0x37523a, 0x455f40];
    const path = [0x6a593e, 0x776446, 0x5e5739, 0x705f43];
    const litter = [0x6e4a2c, 0x7f5a33, 0x5e4026, 0x8c6438];
    for (let y = 14; y < 346; y += 2) for (let x = 12; x < 628; x += 2) {
      const t = jitter(x, y);
      const mown = ((x - 300) / 175) ** 2 + ((y - 182) / 92) ** 2 < 1 + (t % 7) * .012;
      const colors = pointInHabitatRect({ x, y }, FOX_LEAVES) ? litter : onPath(x, y) ? path : mown ? lawn : rough;
      fill(g, colors[t % 4]!, x, y, 2, 2);
      if (t % 67 === 0 && mown) fill(g, 0x7e9466, x, y, 1, 2, .6);
      if (t % 41 === 0 && !mown) fill(g, 0x6f8150, x, y, 1, 3, .7);
    }
    const r = FOX_GARDEN_GOAL;
    fill(g, 0x5b5942, r.x + 2, r.y + 20, r.width - 4, r.height - 18);
    for (let x = r.x + 5; x < r.x + r.width - 2; x += 5) fill(g, 0x786749, x, r.y + 24, 1, r.height - 26, .4);
  });
  kit.border();
  kit.hedgeBand(FOX_HEDGE);
  kit.hedgeBand(FOX_WEST_HEDGE, false);
  kit.fading(kit.prop(174, 190, PROP_FRAMES.COVER_HAZEL, 1.05), { x: 150, y: 150, width: 48, height: 38 });
  kit.fading(kit.prop(429, 272, PROP_FRAMES.COVER_BRAMBLE, 1.02), { x: 404, y: 232, width: 50, height: 38 });
  kit.leaves(FOX_LEAVES);
  kit.prop(362, 232, PROP_FRAMES.SHELTER_DEADWOOD_PILE, 1.12);
  kit.prop(64, 262, PROP_FRAMES.SHELTER_BIRTH_NEST, 1.05);
  kit.prop(578, 100, PROP_FRAMES.SHELTER_DEADWOOD_PILE, 1.05);
  kit.prop(600, 238, PROP_FRAMES.TREE_ELDER, .95);
  kit.prop(250, 250, PROP_FRAMES.GRASS_TUFT_1);
  kit.prop(446, 196, PROP_FRAMES.GRASS_TUFT_0);
  kit.prop(130, 230, PROP_FRAMES.MOSS_ROCK_1);
  kit.fence(FOX_BARRIERS[0]!);
  kit.stoneWall(FOX_BARRIERS[1]!);
  kit.sign(290, 140, 'Rasen');
  kit.sign(220, 330, 'Gartenweg');
  kit.sign(576, 120, 'Zielversteck');
  return kit;
}
