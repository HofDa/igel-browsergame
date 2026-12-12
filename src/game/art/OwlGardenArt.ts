import { owlOak } from '../config/owlOak';
import type * as Phaser from 'phaser';
import { ATLAS_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import { OWL_BARRIERS, OWL_GARDEN_BOUNDS, OWL_GARDEN_GOAL, OWL_LEAVES, OWL_PERCHES } from '../config/owlGarden';
import { snapToScreenPixel } from '../config/renderResolution';
import type { WorldRect } from '../config/worldData';
import { pointInHabitatRect } from '../systems/HabitatCoverSystem';
import { resolveFacing8 } from '../systems/MovementSystem';
import type { PredatorSnapshot } from '../systems/PredatorController';
import { OWL_SHEET } from './artManifest';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from './spriteFrameHelper';

const TERRAIN = 'owl-garden-ground-v8';
const HEDGE = [PROP_FRAMES.HEDGE_FRONT_0, PROP_FRAMES.HEDGE_FRONT_1, PROP_FRAMES.HEDGE_FRONT_2] as const;
const jitter = (x: number, y: number): number => (Math.imul(x + 73, 27143) ^ Math.imul(y + 23, 59743)) >>> 0;

function fill(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, w: number, h: number, alpha = 1): void {
  g.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), w, h);
}

function makeTerrain(scene: Phaser.Scene): void {
  if (scene.textures.exists(TERRAIN)) return;
  const g = scene.make.graphics();
  fill(g, 0x18312d, 0, 0, 640, 360);
  const bounds = OWL_GARDEN_BOUNDS;
  fill(g, 0x344e38, bounds.x, bounds.y, bounds.width, bounds.height);
  const twilight = [0x354e38, 0x3b573c, 0x405b3e, 0x485f42];
  const edge = [0x5e5739, 0x6a593e, 0x776446, 0x554f36];
  const meadow = [0x506744, 0x4f6541, 0x57704a, 0x4a6242];
  for (let y = 14; y < 346; y += 2) for (let x = 12; x < 628; x += 2) {
    const t = jitter(x, y);
    const trail = (Math.abs(y - (288 + Math.sin(x / 53) * 12)) < 11 && x > 45 && x < 570) ||
      (Math.abs(x - (66 + Math.sin(y / 24) * 13)) < 11 && y > 176 && y < 296) ||
      (Math.abs(x - (545 + Math.sin(y / 35) * 9)) < 12 && y > 177 && y < 290);
    const clearing = ((x - 324) / 205) ** 2 + ((y - 166) / 76) ** 2 < 1 + (t % 5) * .01;
    const leaves = pointInHabitatRect({ x, y }, OWL_LEAVES);
    const colors = trail || leaves ? edge : clearing ? meadow : twilight;
    fill(g, colors[t % 4]!, x, y, 2, 2);
    if (t % 73 === 0) fill(g, clearing ? 0x829067 : 0x718353, x, y, 1, 2, .6);
  }
  for (let x = 30; x < 620; x += 11) {
    for (let y = 58; y < 338; y += 11) {
      const n = jitter(x, y);
      if (n % 8 > 1) continue;
      fill(g, n % 2 ? 0x8a8753 : 0x517246, x, y, 1, 3, .8);
      fill(g, 0x354e3a, x + 1, y + 2, 2, 1);
    }
  }
  const r = OWL_GARDEN_GOAL;
  fill(g, 0x5b5942, r.x + 2, r.y + 22, r.width - 2, r.height - 10);
  for (let x = r.x + 5; x < r.x + r.width; x += 5) fill(g, 0x786749, x, r.y + 26, 1, r.height - 17, .4);
  g.generateTexture(TERRAIN, 640, 360);
  g.destroy();
}

export class OwlGardenArt {
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly bird: Phaser.GameObjects.Sprite | null;
  private readonly fallback: Phaser.GameObjects.Graphics | null;

  constructor(scene: Phaser.Scene) {
    makeTerrain(scene);
    scene.add.image(0, 0, TERRAIN).setOrigin(0).setDepth(-1000);
    const prop = (x: number, y: number, frame: string, scale = 1): Phaser.GameObjects.Image =>
      scene.add.image(x, y, ATLAS_KEYS.PROPS, frame).setOrigin(.5, .89).setScale(scale).setDepth(y);
    for (let x = 15; x < 640; x += 29) {
      const shade = HEDGE[Math.floor(x / 29) % 3]!;
      prop(x, 28, shade);
      prop(x, 356, shade);
    }
    for (let x = 119; x <= 244; x += 27) {
      prop(x, 275, HEDGE[Math.floor(x / 27) % 3]!);
    }
    for (const [x, y, scale] of [[41, 153, 1], [97, 154, .9], [348, 240, 1.35], [483, 247, .94],
      [583, 112, .96], [94, 257, .75], [232, 89, 1.02], [594, 274, 1.05]] as const) {
      prop(x, y, PROP_FRAMES.COVER_BRAMBLE, scale);
    }
    const grass = scene.add.graphics().setDepth(233);
    for (let x = 161; x <= 220; x += 3) {
      const y = 220 + jitter(x, 13) % 15;
      fill(grass, 0x708352, x, y - 7, 1, 7);
      fill(grass, 0x958c58, x - 1, y - 7, 1, 2, .9);
      fill(grass, 0x435c3a, x + 1, y - 2, 2, 2);
    }

    prop(317, 262, PROP_FRAMES.TREE_ELDER, 1.1).setAlpha(.78);
    prop(444, 288, PROP_FRAMES.SHELTER_DEADWOOD_PILE, 1.07);
    prop(598, 155, PROP_FRAMES.SHELTER_DEADWOOD_PILE, 1.1);
    prop(42, 168, PROP_FRAMES.SHELTER_DEADWOOD_PILE, .9);
    prop(248, 301, PROP_FRAMES.GRASS_TUFT_1);
    prop(395, 250, PROP_FRAMES.GRASS_TUFT_1);
    for (const perch of OWL_PERCHES) {
      const { x, y } = perch.position;
      const scale = .62;
      const side = perch === OWL_PERCHES[0] ? 1 : -1;
      prop(x - side * owlOak.branchX * scale, y - perch.height + owlOak.branchHeight * scale,
        PROP_FRAMES.TREE_OAK, scale).setOrigin(.5, owlOak.rootY / owlOak.height).setFlipX(side < 0);
    }
    this.drawObstacles(scene);
    const sign = (x: number, y: number, label: string): void => {
      scene.add.text(x, y, label, {
        fontFamily: 'ui-monospace, monospace', fontSize: '9px', color: '#f0e9c9',
        backgroundColor: '#253a31', padding: { x: 5, y: 3 }
      }).setOrigin(.5).setDepth(900);
    };
    sign(288, 154, 'Wiesenweg');
    sign(235, 322, 'Heckenweg');
    sign(566, 127, 'Zielversteck');
    this.shadow = scene.add.ellipse(0, 0, 30, 9, 0x171b22, .34).setDepth(-870);
    this.bird = scene.textures.exists(OWL_SHEET.key) ? scene.add.sprite(0, 0, OWL_SHEET.key) : null;
    this.fallback = this.bird ? null : scene.add.graphics();
    if (this.bird) {
      this.bird.setOrigin(OWL_SHEET.anchor.x / OWL_SHEET.frame.width, OWL_SHEET.anchor.y / OWL_SHEET.frame.height);
      setSpriteWorldScale(this.bird);
      this.bird.anims.createFromAseprite(OWL_SHEET.key);
    }
  }

  public draw(view: PredatorSnapshot): void {
    this.shadow.setPosition(Math.round(view.position.x), Math.round(view.position.y))
      .setAlpha(Math.max(.15, .48 - view.height / 145)).setScale(1 + view.height / 95);
    const x = snapToScreenPixel(view.position.x);
    const y = snapToScreenPixel(view.position.y - view.height);
    if (!this.bird) {
      this.fallback?.clear().fillStyle(0x6b4d41, 1).fillEllipse(x, y - 12, 23, 28)
        .fillStyle(0xe3ad4c, 1).fillRect(x - 6, y - 21, 3, 3).fillRect(x + 3, y - 21, 3, 3);
      this.fallback?.setDepth(820);
      return;
    }
    const direction = resolveFacing8(Math.cos(view.heading), Math.sin(view.heading), 's');
    const left = Math.hypot(view.position.x - view.perch.position.x, view.position.y - view.perch.position.y);
    // The dive follows the remaining height, so the talons reach out just before the ground.
    const diveFrame = Math.max(0, Math.min(7, (1 - view.height / view.perch.height) * 8));
    let clip = 'perch';
    let progress = view.elapsed * 3.5 % 6;
    if (view.state === 'scanning' || view.state === 'investigating') {
      clip = 'scan'; progress = view.stateSeconds * 5.6 % 5;
    } else if (view.state === 'targeting') {
      clip = 'target'; progress = Math.min(4, view.stateSeconds * 5);
    } else if (view.state === 'attacking') {
      clip = view.stateSeconds < .15 ? 'takeoff' : 'dive';
      progress = clip === 'takeoff' ? view.stateSeconds * 53 : diveFrame;
    } else if (view.perchDeparture && view.stateSeconds < .22) {
      clip = 'takeoff'; progress = Math.min(7, view.stateSeconds * 36);
    } else if (view.state === 'returning' || view.state === 'disengaging') {
      clip = view.state === 'returning' && left < 26 ? 'land' : 'return';
      progress = clip === 'land' ? Math.min(7, (26 - left) / 3.4) : view.stateSeconds * 16 % 12;
    }
    this.bird.setPosition(x, y).setDepth(view.state === 'attacking' && view.height < 9 ? view.position.y + 2 : 820);
    applyDirectionalSpriteFrame(this.bird, OWL_SHEET, `owl_${clip}_${direction}`, false, Math.floor(progress));
  }

  private drawObstacles(scene: Phaser.Scene): void {
    const [step, fence] = OWL_BARRIERS;
    const g = scene.add.graphics().setDepth(329);
    const a = step!.geometry;
    fill(g, 0x39382d, a.x + 3, a.y + 2, a.width, a.height);
    fill(g, 0x876644, a.x, a.y, 7, a.height);
    for (let y = a.y; y < a.y + a.height; y += 7) fill(g, 0xb48b60, a.x, y, 4, 1);
    const b = fence!.geometry;
    const opening = fence!.passageGeometry!.geometry;
    for (let y = b.y; y < b.y + b.height; y += 7) {
      if (y >= opening.y - 3 && y <= opening.y + opening.height) continue;
      const board = scene.add.graphics().setDepth(y + 4);
      fill(board, 0x3c382e, b.x + 3, y - 9, 8, 20);
      fill(board, 0x8c6b46, b.x, y - 12, 6, 22);
      fill(board, 0xb8905b, b.x, y - 12, 2, 17);
    }
    const passage: WorldRect = opening;
    fill(scene.add.graphics().setDepth(-950), 0x9f8d61, b.x - 3, passage.y + 7, 13, passage.height - 14, .50);
  }
}
