import { drawLeaf, drawRosette } from '../art/GardenDetails';
import * as Phaser from 'phaser';
import { ATLAS_KEYS, FX_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import type { ShelterDef } from '../config/worldData';

const SHED_HOLLOW_TEXTURE_KEY = 'prop_shelter_shed_hollow';
const HEDGEHOG_HOUSE_TEXTURE_KEY = 'prop_shelter_hedgehog_house';

function timberWall(g: Phaser.GameObjects.Graphics, x: number, y: number, boards: number, h: number): void {
  g.fillStyle(0x39211d).fillRect(x, y, boards * 8 + 1, h);
  for (let i = 0; i < boards; i++) {
    const u = x + 1 + i * 8;
    g.fillStyle([0x915431, 0x9f653a, 0x845032][i % 3]!).fillRect(u, y, 7, h - 2);
    g.fillStyle(0xc3894e).fillRect(u, y, 1, h - 3);
    g.fillStyle(0x683824).fillRect(u + 6, y, 1, h - 2);
    for (let j = 0; j < 4; j++) {
      const v = y + 2 + (7 * i + j * 11) % (h - 9);
      g.fillStyle(j % 2 ? 0x693520 : 0xe7a55c, .6).fillRect(u + 1 + (i + j) % 5, v, 1, 3 + j);
    }
    g.fillStyle(0x38222a).fillRect(u + 3, y + h - 5, 2, 2);
    g.fillStyle(0xbd997a).fillRect(u + 3, y + h - 5, 1, 1);
  }
  g.fillStyle(0x2d1a22, .58).fillRect(x, y, boards * 8, 6);
}

function shingleRoof(g: Phaser.GameObjects.Graphics, x: number, y: number, columns: number, moss: boolean): void {
  const tones = moss ? [0x526330, 0x71813a, 0x5d733c] : [0x61545a, 0x765957, 0x725046];
  for (let row = 0; row < 3; row++) {
    const v = y + row * 5;
    for (let i = 0; i < columns; i++) {
      const u = x + i * 10 - row * 2;
      const drop = (i * 13 + row) % 3;
      g.fillStyle(0x2d2327).fillRect(u, v, 11, 8 + drop);
      g.fillStyle(tones[(i + 2 * row) % 3]!).fillRect(u + 1, v, 9, 6 + drop);
      g.fillStyle(moss ? 0x91a94d : 0xaa8569).fillRect(u + 1, v, 1, 6 + drop);
      g.fillStyle(moss ? 0x34472d : 0x463535).fillRect(u + 6, v + 3, 3, 1);
      g.fillStyle(moss ? 0xa2ae53 : 0xb49178).fillRect(u + 2, v + 5 + drop, 5, 1);
    }
  }
}

function ensureHedgehogHouseTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(HEDGEHOG_HOUSE_TEXTURE_KEY)) return;
  const g = scene.make.graphics();
  const w = 78;
  const h = 58;

  // Ground shadow
  g.fillStyle(0x0c1614, 0.52).fillEllipse(39, 50, 68, 16);
  // Benjeshecke twig backdrop behind the hedgehog house
  g.fillStyle(0x3f2e1f, 1).fillRect(6, 16, 66, 28);
  for (let i = 0; i < 14; i++) {
    g.fillStyle(i % 2 === 0 ? 0x694d34 : 0x856645, 1).fillRect(8 + (i * 5) % 52, 18 + (i * 3) % 20, 14, 2);
  }
  timberWall(g, 15, 21, 6, 28);
  shingleRoof(g, 11, 6, 6, true);
  drawRosette(g, 17, 15, false);
  drawRosette(g, 55, 10, true);
  // Recessed entrance, wooden lintel and dry bedding.
  g.fillStyle(0x40241d).fillRect(28, 30, 22, 19);
  g.fillStyle(0xc48544).fillRect(29, 31, 20, 17);
  g.fillStyle(0x60351f).fillRect(31, 33, 16, 15);
  g.fillStyle(0x1d1419).fillRect(32, 34, 14, 14);
  g.fillStyle(0xf0b95c).fillRect(29, 31, 19, 1);
  for (const x of [30, 47]) g.fillStyle(0x422321).fillRect(x, 32, 1, 1);
  drawLeaf(g, 36, 47, 0xd89044, false);
  drawLeaf(g, 43, 47, 0xbf7438, true);
  drawRosette(g, 13, 44, true);
  drawRosette(g, 65, 43, false);

  g.generateTexture(HEDGEHOG_HOUSE_TEXTURE_KEY, w, h);
  g.destroy();
}

function ensureShedHollowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHED_HOLLOW_TEXTURE_KEY)) return;
  const g = scene.make.graphics();
  const w = 92;
  const h = 72;

  // Ground shadow
  g.fillStyle(0x0c1614, 0.55).fillEllipse(46, 63, 82, 18);
  // Dark sheltered cavity beneath the wooden garden shed beams!
  g.fillStyle(0x111714, 1).fillRect(10, 48, 72, 15);
  // Dry golden leaf bedding peeking from the warm shelter entrance
  g.fillStyle(0x8e5d32, 1).fillRect(30, 56, 32, 6);
  g.fillStyle(0xc58a48, 1).fillRect(35, 57, 22, 4);
  g.fillStyle(0xe1b462, 1).fillRect(40, 58, 10, 2);
  // Support stone blocks on left & right
  g.fillStyle(0x5e625b, 1).fillRect(10, 48, 12, 15);
  g.fillStyle(0x888d82, 1).fillRect(11, 48, 10, 3);
  g.fillStyle(0x5e625b, 1).fillRect(70, 48, 12, 15);
  g.fillStyle(0x888d82, 1).fillRect(71, 48, 10, 3);
  timberWall(g, 10, 18, 9, 28);
  g.fillStyle(0x432821).fillRect(8, 44, 76, 6);
  g.fillStyle(0x975938).fillRect(9, 44, 73, 2);
  shingleRoof(g, 8, 3, 8, false);
  drawRosette(g, 20, 10, false);
  drawRosette(g, 68, 15, true);
  for (let i = 0; i < 7; i++) drawLeaf(g, 30 + 5 * i, 59 + i % 3, 0xd3953c, i % 2 === 0);
  for (const x of [10, 70]) {
    g.fillStyle(0x3e3734).fillRect(x, 50, 12, 3).fillRect(x + 9, 52, 3, 11);
    g.fillStyle(0xa0937f).fillRect(x + 1, 53, 6, 2);
    drawRosette(g, x + 5, 61, x === 10);
  }
  // Subtle entrance arch cue
  g.fillStyle(0x281e16, 1).fillRect(28, 47, 36, 4);

  g.generateTexture(SHED_HOLLOW_TEXTURE_KEY, w, h);
  g.destroy();
}

export class Shelter {
  public readonly def: ShelterDef;
  public readonly sprite: Phaser.GameObjects.Image;
  private readonly glowHalo: Phaser.GameObjects.Image;
  private readonly glowSparks: Phaser.GameObjects.Graphics;
  private readonly baseHaloScale: number;
  private readonly sparkRadiusX: number;
  private pulseTime = 0;
  private highlighted = false;

  constructor(scene: Phaser.Scene, def: ShelterDef) {
    this.def = def;
    const isLarge = def.id !== 'shelter_birth_nest';
    this.baseHaloScale = isLarge ? 0.62 : 0.42;
    this.sparkRadiusX = isLarge ? 24 : 16;

    this.glowHalo = scene.add
      .image(def.x, def.y - (isLarge ? 14 : 9), FX_KEYS.LIGHT_HALO_WARM)
      .setTint(def.isTopShelter ? 0xffe494 : 0xcde8a4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(this.baseHaloScale)
      .setAlpha(0.28)
      .setDepth(2094)
      .setVisible(false);

    this.glowSparks = scene.add.graphics().setDepth(2102).setVisible(false);

    if (def.id === 'shelter_shed_hollow') {
      ensureShedHollowTexture(scene);
      this.sprite = scene.add.image(def.x, def.y, SHED_HOLLOW_TEXTURE_KEY);
      this.sprite.setOrigin(0.5, 0.88);
    } else if (def.id === 'shelter_hedgehog_house') {
      ensureHedgehogHouseTexture(scene);
      this.sprite = scene.add.image(def.x, def.y, HEDGEHOG_HOUSE_TEXTURE_KEY);
      this.sprite.setOrigin(0.5, 0.88);
    } else {
      const frameKey =
        def.id === 'shelter_deadwood_pile' || def.id === 'shelter_roots' || def.id === 'shelter_windthrow' ||
        def.id === 'shelter_tappeiner_wall'
          ? PROP_FRAMES.SHELTER_DEADWOOD_PILE
          : PROP_FRAMES.SHELTER_BIRTH_NEST;
      this.sprite = scene.add.image(def.x, def.y, ATLAS_KEYS.PROPS, frameKey);
      this.sprite.setOrigin(0.5, 0.88);
    }
    this.sprite.setDepth(def.y);
    // The Tappeinerweg wall is the stone heap the stretch draws; no branches on top of it.
    if (def.id === 'shelter_tappeiner_wall') this.sprite.setVisible(false);
  }

  public setHighlight(active: boolean): void {
    this.highlighted = active;
    this.glowHalo.setVisible(active);
    if (!active) {
      this.glowSparks.clear().setVisible(false);
    } else {
      this.glowSparks.setVisible(true);
    }
  }

  public update(deltaSeconds: number): void {
    if (!this.highlighted) return;
    this.pulseTime += deltaSeconds * 2.4;
    const breath = 0.5 + 0.5 * Math.sin(this.pulseTime);
    this.glowHalo.setAlpha(0.24 + breath * 0.18);
    this.glowHalo.setScale(this.baseHaloScale * (0.95 + breath * 0.1));

    // Gentle rising warmth fireflies around the safe shelter entrance.
    const g = this.glowSparks;
    g.clear();
    const sparkColor = this.def.isTopShelter ? 0xffe8a3 : 0xd8f2b0;
    for (let i = 0; i < 4; i++) {
      const phase = ((this.pulseTime * 0.24 + i * 0.25) % 1 + 1) % 1;
      const alpha = phase < 0.22 ? phase / 0.22 : Math.max(0, 1 - (phase - 0.22) / 0.78);
      if (alpha <= 0.05) continue;
      const offsetFrac = ((i - 1.5) / 1.5) * this.sparkRadiusX;
      const drift = Math.sin(phase * Math.PI * 2 + i * 1.7) * 3.5;
      const sx = Math.round(this.def.x + offsetFrac + drift);
      const sy = Math.round(this.def.y - 8 - phase * 22);
      g.fillStyle(0x122421, alpha * 0.65);
      g.fillRect(sx, sy + 1, 2, 2);
      g.fillStyle(sparkColor, alpha * 0.9);
      g.fillRect(sx, sy, 2, 2);
    }
  }

  public destroy(): void {
    this.sprite.destroy();
    this.glowHalo.destroy();
    this.glowSparks.destroy();
  }
}
