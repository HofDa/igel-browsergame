import { boundDrawing, type Scenery } from '../world/GardenCulling';
import { drawnFlat } from '../world/SharedPage';
import { nestThoughts, roadQuill } from './NarrationLines';
import { waal, waalIsland, waalY, wading } from '../config/valleyHabitats';
import { ValleyPlants } from '../art/ValleyPlants';
import { answerText, chapterOpening, nearbyCall, type StoryLine } from './AutumnChapters';
import type { StoryEventAudio } from './StoryEventAudio';
import { owlPerch } from '../config/owlOak';
import { NightCrossing, traffic } from './NightCrossing';
import { SCENERY_SPRITES as plants } from '../art/scenerySprites';
import Phaser from 'phaser';
import { LIVED_FLAGS, memories, memoryText, names } from './TrailMemories';
import { stories } from './GardenStories';
import { DORMOUSE_SHEET, WOOD_MOUSE_SHEET, DOG_SHEET, MOTH_SHEET, BADGER_SHEET, OWL_SHEET, HEDGEHOG_OPT_SHEET, type SpriteSheetSpec } from '../art/artManifest';
import { setSpriteWorldScale } from '../art/spriteFrameHelper';
import { framePicture } from '../art/framePicture';
import { isCastComplete } from '../art/lateSheets';
import { ATLAS_KEYS, FX_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import type { GameState } from '../state/GameState';
import type { WorldPoint } from '../config/worldData';
import { stretchAt, stretchById, wp, wx, type StretchId } from '../config/worldLayout';
import { LINDEN_MEADOW, STRETCH_INFO, STRETCH_SHELTERS, WAAL_PATH, stretchPathY } from '../config/journeyStretches';

// Legacy pixels go through wx/wp (see worldLayout.ts).
const nest = wp({ x: 6208, y: 512 });
const roadQuillPos = wp({ x: 4516, y: 576 });
const leniStarPoints = ([
  { x: 4568, y: 472 },
  { x: 4604, y: 454 },
  { x: 4648, y: 468 },
  { x: 4582, y: 508 },
  { x: 4662, y: 504 },
  { x: 4622, y: 486 }
] as const).map(wp);
const leaves = [
  { x: 6020, y: 460 }, { x: 6110, y: 612 },
  { x: 6300, y: 415 }, { x: 6360, y: 585 }
].map(wp);
const gather = { action: 'gather', prompt: 'Trockenes Laub aufnehmen' } as const;
const insulate = { action: 'insulate', prompt: 'Laub ins Nest legen' } as const;
const hibernate = { action: 'hibernate', prompt: 'Winterschlaf beginnen' } as const;
// One shelter per chapter: the stage is the index of the last shelter slept in.
const stops = ['shelter_birth_nest', 'shelter_deadwood_pile', 'shelter_shed_hollow',
  'shelter_hedgehog_house', 'shelter_roots', 'shelter_windthrow', 'shelter_tappeiner_wall'] as const;
/** The last chapter: from the Tappeinerweg wall to the winter nest. */
export const NEST_STAGE = stops.length - 1;
// A stage ends at its shelter. Until then the hedgehog cannot wander into the next stretch.
const exits = [...[1460, 2620, 4120, 5580].map(wx), stretchById('windthrow').right, stretchById('tappeiner_path').right, Infinity];
// The night in which each journey stretch is walked.
const stretchStage: Record<StretchId, number> = {
  field_margin: 1, linden_meadow: 1, wet_meadow: 1, vegetable_field: 1, dry_slope: 2, waal_path: 2, apple_rows: 2, gravel_bed: 2,
  kaltern_lake: 3, farm_orchard: 3, village_edge: 3, larch_hollow: 4, alm_meadow: 4, windthrow: 4,
  cow_pasture: 5, vineyard_terrace: 5, tappeiner_path: 5, saeben_path: 6, chestnut_path: 6
};

const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(a.x - b.x, a.y - b.y);

/** The part of the journey that is there before anyone sets out: wild plants, flower beds and the road. */
export function* plantJourney(scene: Phaser.Scene, scenery: Scenery): Generator<void, ValleyPlants> {
  const flora = scenery.adopt(() => new ValleyPlants(scene));
  yield;
  const borders = [
    { x: wx(420), y: 611, keys: [plants.hollyhock, plants.sage, plants.marigold, plants.lavender] },
    { x: wx(1568), y: 412, keys: [plants.geranium, plants.chives, plants.sunflower] },
    { x: wx(1920), y: 745, keys: [plants.poleBeans, plants.rainbowChard, plants.kohlrabi, plants.strawberry] },
    { x: wx(2070), y: 790, keys: [plants.tomato, plants.redCabbage, plants.carrots, plants.zucchini] },
    { x: wx(2330), y: 720, keys: [plants.beets, plants.butterhead, plants.oakleaf, plants.leek, plants.onion] },
    { x: wx(5680), y: 405, keys: [plants.pumpkinBlossom, plants.pumpkinRipe, plants.pumpkinGreen, plants.pumpkinPair] },
    { x: wx(5840), y: 655, keys: [plants.pumpkinPair, plants.pumpkinBlossom, plants.pumpkinRipe] }
  ];
  scenery.adopt(() => borders.forEach(({x, y, keys}) => {
    // One shared strip of turned earth anchors each planting, including the wild
    // pumpkins where the cultivated beds give way to the woodland floor.
    const bed = scene.add.graphics().setDepth(1);
    let left = x;
    keys.forEach((key, index) => {
      const bottom = y + [0, 5, 3, -2, 1][index % 5]!;
      const plant = scene.add.image(left, bottom, key).setOrigin(0, 1).setDepth(bottom);
      const cx = Math.round(left + plant.width / 2);
      for (let u = left; u < left + plant.width - 6; u += 4) {
        const v = y + Math.round(2 * Math.sin(u / 16) + Math.cos(u / 7));
        const depth = 14 + Math.round(3 * Math.cos(u / 13));
        bed.fillStyle(0x382c1e).fillRect(u, v - 8, 4, depth + 3);
        bed.fillStyle(0x614027).fillRect(u, v - 9, 4, depth);
      }
      bed.fillStyle(0x30231c, .74).fillEllipse(cx, bottom - 1, plant.width * .73, 7);
      for (let n = 0; n < 15; n++) {
        const u = left + (n * 17 + index) % plant.width;
        const v = bottom + (n * 7 + index) % 12 - 5;
        bed.fillStyle(n % 3 ? 0x462e21 : 0xb28248).fillRect(u, v, 3, 1);
      }
      left += plant.width - 6;
    });
    boundDrawing(bed, { x, y, width: left - x, height: 0 });
  }));
  // The road is drawn in legacy pixels and moved into place as a whole.
  const road = scene.add.graphics().setDepth(2).setX(wx(4144) - 4144);
  boundDrawing(road, { x: wx(4144), y: 64, width: 400, height: 896 });

  for (const x of [4200, 4480]) {
    road.fillStyle(0x99978c).fillRect(x, 64, 8, 448).fillRect(x, 608, 8, 352);
    for (let y = 64; y < 960; y += 32) {
      if (y >= 512 && y < 608) continue;
      road.fillStyle(0x555859).fillRect(x, y, 8, 2).fillRect(x + 6, y + 2, 2, 30);
      road.fillStyle(0xc3bca1).fillRect(x, y + 2, 2, 29);
    }
    // Flush paving at each end of the crossing continues the dirt path to the kerb.
    const start = x === 4200 ? 4144 : 4480;
    for (let row = 0; row < 6; row++) {
      const inset = Math.abs(row - 2.5) * 4 - 2;
      const u = start + (x === 4200 ? inset : 0), v = 524 + row * 12;
      road.fillStyle(0x544e47).fillRect(u, v, 64 - inset, 12);
      road.fillStyle(row % 2 ? 0x968a76 : 0x887f70).fillRect(u, v, 63 - inset, 10);
      road.fillStyle(0xb9aa8c).fillRect(u + 1, v, 61 - inset, 1);
      road.fillStyle(0x5d554b).fillRect(u + 20 + row % 2 * 15, v, 2, 10);
    }
  }
  for (const x of [4216, 4470]) road.fillStyle(0xd0cbb4).fillRect(x, 64, 2, 896);
  road.fillStyle(0x85887a).fillRoundedRect(4314, 420, 60, 260, 24);
  road.fillStyle(0x526831).fillRoundedRect(4318, 424, 52, 252, 21);
  for (let i = 0; i < 95; i++) {
    const x = 4322 + (i * 19 + i * i * 7) % 43;
    const y = 448 + (i * 31 + i * i * 5) % 206;
    if (y > 529 && y < 592) continue;
    road.fillStyle(0x33452b).fillRect(x, y, 3, 2);
    road.fillStyle(i % 4 ? 0x82984a : 0xc98b3b).fillRect(x, y - 2, 1, 3);
  }
  road.fillStyle(0x796343).fillRect(4318, 534, 52, 52);
  road.fillStyle(0x9b7c54).fillRect(4318, 541, 52, 38);
  for (let y = 80; y < 950; y += 42) {
    if (y < 400 || y > 680) road.fillStyle(0xd0cbb4).fillRect(4342, y, 4, 20);
  }
  for (const x of [4210, 4444]) {
    for (let y = 520; y < 608; y += 16) road.fillStyle(0xdcd6b7, 0.6).fillRect(x, y, 34, 7);
  }
  for (const y of [435, 660]) {
    road.fillStyle(0xf2bd53).fillRoundedRect(4330, y, 28, 7, 3);
    road.fillStyle(0x191c24).fillRect(4340, y, 8, 7);
  }
  return flora;
}

export class AutumnJourney {
  private elapsed = 0;
  private carrying = -1;
  private readonly bundles: Phaser.GameObjects.Image[];
  private readonly cargo: Phaser.GameObjects.Image;
  private readonly cars: Phaser.GameObjects.Container[];
  private readonly badger: Phaser.GameObjects.Sprite;
  private readonly owl: Phaser.GameObjects.Sprite;
  private readonly warning: Phaser.GameObjects.Graphics;
  crossing!: NightCrossing;
  private readonly mound: Phaser.GameObjects.Image;
  private readonly arrow: Phaser.GameObjects.Graphics;
  private arrowAlpha = 0;
  private mowerGuided = false;
  private stalledSeconds = 0;
  private lastAnchorPoint: WorldPoint | null = null;
  private target: WorldPoint | null = null;
  private readonly tracks: {prints: Phaser.GameObjects.Graphics[]; visitor: Phaser.GameObjects.Sprite}[];
  private reveal: {index: number; age: number} | null = null;
  private readonly encounters: {
    actor: Phaser.GameObjects.Sprite;
    marker: Phaser.GameObjects.Text;
    /** The frame it was first shown in, for its portrait. */
    pose: string;
    home: WorldPoint;
    departAge: number;
  }[];
  private knownDoneStories = 0;
  private readonly leniGlow: Phaser.GameObjects.Image;
  private leniGlowFactor = 1;
  private leniOwlBlink = 0;
  private readonly leniStars: Phaser.GameObjects.Graphics;
  private readonly rosiEcho: Phaser.GameObjects.Graphics;
  private readonly pippaEcho: Phaser.GameObjects.Graphics;
  private readonly brunoBaseScaleY: number;
  private readonly toniDenMound: Phaser.GameObjects.Image;
  private readonly toniDenHedgehog: Phaser.GameObjects.Sprite;

  private line?: StoryLine;
  private lineTime = 0;
  private call?: WorldPoint;
  private readonly current: Phaser.GameObjects.Graphics;
  private readonly ripples: Phaser.GameObjects.Graphics;
  private pulse = 0;
  private state!: GameState;
  private audio!: StoryEventAudio;

  /** Everyone takes their place. `begin` tells them what has happened in this game so far. */
  constructor(private readonly scene: Phaser.Scene, private readonly flora: ValleyPlants) {
    this.current = scene.add.graphics().setDepth(2);
    this.ripples = scene.add.graphics().setDepth(1050);
    this.cars = traffic.map(({x, speed}, i) => {
      const body = scene.add.graphics();
      body.fillStyle(0xffeb9b, 0.27).fillTriangle(-20, 42, -52, 320, 36, 320)
        .fillTriangle(20, 42, 52, 320, -36, 320);
      body.fillStyle(0x171b23).fillRoundedRect(-33, -55, 66, 116, 10);
      body.fillStyle([0x49859a, 0xd8bc82, 0xb64c34, 0x6d906f, 0x7d729d][i]!).fillRoundedRect(-30, -55, 60, 110, 9);
      body.fillStyle(0x162731).fillRoundedRect(-26, -40, 52, 68, 6);
      body.fillStyle(0xffffff, 0.28).fillRect(-22, -28, 44, 37);
      for (const side of [-1, 1]) {
        body.fillStyle(0xfff1af).fillRect(side * 20 - 7, 47, 14, 7);
        body.fillStyle(0xff5241).fillRect(side * 20 - 6, -54, 12, 6);
      }
      const car = scene.add.container(x, -400, [body]).setRotation(speed < 0 ? Math.PI : 0);
      // Cars move along Y only. Include both headlight beams for the entire trip.
      boundDrawing(car, { x: x - 52, y: 0, width: 104, height: scene.physics.world.bounds.height });
      return car;
    });
    this.badger = this.actor(BADGER_SHEET, wx(5100), 554, 'badger_walk_w');
    this.owl = this.actor(OWL_SHEET, owlPerch.x, owlPerch.y, 'owl_scan_s').setDepth(1110);
    const actors = [
      [DORMOUSE_SHEET, 'idle_w'], [WOOD_MOUSE_SHEET, 'idle_w'], [DOG_SHEET, 'rest_w'],
      [MOTH_SHEET, 'fly_w'], [HEDGEHOG_OPT_SHEET, 'sniff_w']
    ] as const;
    this.encounters = stories.map(({x, y}, i) => {
      const [sheet, clip] = actors[i]!;
      const actor = this.actor(sheet, x, y, clip);
      const pose = actor.frame.name;
      const marker = scene.add.text(x, y - 45, '!', {
        fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '14px', color: '#ffe494',
        backgroundColor: '#132822', stroke: '#0c1613', strokeThickness: 2, padding: {x: 6, y: 1}
      }).setOrigin(0.5).setDepth(1490);
      return {actor, marker, pose, home: {x, y}, departAge: -1};
    });
    // Leni's roadside lantern at the village edge: sits cleanly beside her '!' marker and switches off once solved!
    scene.add.image(wx(4628), 520, ATLAS_KEYS.PROPS, PROP_FRAMES.LANTERN_POST)
      .setOrigin(0.5, 0.92).setDepth(520);
    this.leniGlow = scene.add.image(wx(4628), 502, FX_KEYS.LIGHT_HALO_WARM)
      .setTint(0xffc970).setBlendMode(Phaser.BlendModes.ADD).setDepth(3010)
      .setScale(0.95);
    this.leniStars = scene.add.graphics().setDepth(1060);

    // Visible world echoes after each of the 5 garden stories:
    // 1. Rosi: once her pulse lesson is over, a ball of moss by the apple tree with a tail sticking out.
    this.rosiEcho = scene.add.graphics().setPosition(stories[0].x + 18, stories[0].y + 6).setDepth(stories[0].y + 6);
    this.rosiEcho.fillStyle(0x1c2414, 0.45).fillEllipse(0, 5, 20, 6);
    this.rosiEcho.fillStyle(0x4f6b2a).fillEllipse(0, 0, 17, 12).fillStyle(0x6f8f3a).fillEllipse(-2, -2, 11, 7);
    this.rosiEcho.fillStyle(0x8ba84a).fillRect(-4, -4, 2, 2).fillRect(2, -3, 2, 1);
    this.rosiEcho.lineStyle(2, 0xb08a5a, 1).lineBetween(8, 2, 13, 0);

    // 2. Pippa: a tucked hazelnut beside the fresh-sawed 13-cm southern fence gate
    this.pippaEcho = scene.add.graphics().setPosition(wx(1842), 836).setDepth(836);
    this.pippaEcho.fillStyle(0x231b14, 0.5).fillEllipse(0, 3, 12, 5);
    this.pippaEcho.fillStyle(0xc87d36).fillEllipse(-1, 1, 11, 6);
    this.pippaEcho.fillStyle(0x7d4c24).fillEllipse(1, 0, 7, 6);
    this.pippaEcho.fillStyle(0xc99c62).fillEllipse(1, -2, 5, 3);
    this.pippaEcho.fillStyle(0xecd19c).fillRect(0, -3, 2, 1);

    // 3. Bruno: peaceful sleeping breath scale baseline
    this.brunoBaseScaleY = this.encounters[2]!.actor.scaleY;

    // 5. Toni: his own little chestnut-root winter den in the Keschtnhain
    this.toniDenMound = scene.add.image(wx(6086), 468, ATLAS_KEYS.PROPS, PROP_FRAMES.SHELTER_DEADWOOD_PILE)
      .setTint(0xd8a866).setScale(0.76).setDepth(468).setOrigin(0.5, 0.85);
    this.toniDenHedgehog = this.actor(HEDGEHOG_OPT_SHEET, wx(6064), 472, 'idle_w')
      .setDepth(472);

    // Act II low-point environmental clue: a single banded hedgehog quill at the Dorfstraße east verge
    const roadQuill = scene.add.graphics().setPosition(roadQuillPos.x, roadQuillPos.y).setDepth(roadQuillPos.y);
    roadQuill.fillStyle(0x1f2619, 0.58).fillEllipse(0, 2, 16, 4);
    roadQuill.lineStyle(3, 0xe8ddc2, 1).lineBetween(-6, 1, -2, 0);
    roadQuill.lineStyle(3, 0x3b2c22, 1).lineBetween(-2, 0, 3, -2);
    roadQuill.lineStyle(2, 0xf7eed8, 1).lineBetween(3, -2, 7, -3);
    roadQuill.fillStyle(0xfff5d6, 0.85).fillRect(5, -4, 2, 1);
    const visitors = [
      [DORMOUSE_SHEET, 'idle_w'], [WOOD_MOUSE_SHEET, 'eat_w'], [HEDGEHOG_OPT_SHEET, 'walk_e'],
      [MOTH_SHEET, 'fly_w'], [HEDGEHOG_OPT_SHEET, 'sniff_w']
    ] as const;
    this.tracks = memories.map(({x, y}, i) => {
      const [sheet, clip] = visitors[i]!;
      const visitor = this.actor(sheet, x, y, clip).setVisible(false);
      // Earth and glow are drawn separately: they glimmer all the time, and only flat drawings do that as pictures.
      const prints = [0, 1].map(() => drawnFlat(scene.add.graphics().setPosition(x, y).setDepth(1051)));
      for (const layer of prints) boundDrawing(layer, { x: x - 64, y: y - 78, width: 64, height: 156 });
      const [earth, glow] = prints as [Phaser.GameObjects.Graphics, Phaser.GameObjects.Graphics];
      const dy = i === 2 ? -1 : 1;
      earth.fillStyle(0x392631, 0.9);
      glow.fillStyle(0xffdf96);
      for (let j = 0; j < 7; j++) {
        const u = -j * 10 + (j % 2 ? 4 : -4), v = dy * j * 13;
        earth.fillEllipse(u,v,8,6);
        glow.fillEllipse(u,v-1,6,4);
        for (let toe = -1; toe <= 1; toe++) glow.fillRect(u + toe * 3 - 1,v - dy * (toe ? 4 : 6),2,2);
      }
      return {prints, visitor};
    });
    this.warning = scene.add.graphics().setDepth(1000);
    this.mound = scene.add.image(nest.x, nest.y, ATLAS_KEYS.PROPS, PROP_FRAMES.SHELTER_DEADWOOD_PILE)
      .setTint(0xffc475).setDepth(nest.y).setOrigin(0.5, 0.85);
    this.bundles = leaves.map(({x,y}) => scene.add.image(x, y, ATLAS_KEYS.PROPS, PROP_FRAMES.COVER_FERN)
      .setTint(0xffb94a).setScale(0.72).setDepth(y));
    this.cargo = scene.add.image(0, 0, ATLAS_KEYS.PROPS, PROP_FRAMES.COVER_FERN)
      .setTint(0xffb94a).setScale(0.34).setDepth(1050).setVisible(false);
    // Crisp pixel-art golden compass chevron (pointing along +x, layered above the sense focus veil).
    this.arrow = scene.add.graphics().setDepth(2110).setVisible(false).setAlpha(0);
    const poly = (pts: ReadonlyArray<readonly [number, number]>) =>
      pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));
    // Dark forest outline behind chevron + trailing gem
    this.arrow.fillStyle(0x13221c, 0.94);
    this.arrow.fillPoints(poly([[8, 0], [-1, -7], [-4.5, -4.5], [-1, 0], [-4.5, 4.5], [-1, 7]]), true);
    this.arrow.fillRect(-8, -2, 3, 4);
    // Warm honey-gold chevron fill
    this.arrow.fillStyle(0xf2bc57, 1);
    this.arrow.fillPoints(poly([[6.5, 0], [-1, -5.2], [-3, -3.5], [0.5, 0], [-3, 3.5], [-1, 5.2]]), true);
    // Bright sunlit upper bevel + small trailing spark
    this.arrow.fillStyle(0xfff4c8, 1);
    this.arrow.fillPoints(poly([[5.8, 0], [-0.8, -4.5], [-2.2, -3.2], [2, 0]]), true);
    this.arrow.fillRect(-7, -1, 2, 2);
  }

  /** Takes up the journey where this game has left it. */
  begin(state: GameState, audio: StoryEventAudio): void {
    this.state = state;
    this.audio = audio;
    this.crossing = new NightCrossing(state.missions.bosses);
    const done = this.knownDoneStories = state.missions.stories ?? 0;
    this.encounters.forEach(({ actor, marker }, i) => {
      if (!(done & (1 << i))) return;
      marker.setVisible(false);
      if (i !== 2) actor.setVisible(false);
    });
    this.rosiEcho.setVisible(Boolean(done & 1));
    this.pippaEcho.setVisible(Boolean(done & 2));
    this.leniGlowFactor = done & 8 ? 0 : 1;
    this.leniGlow.setAlpha(0.42 * this.leniGlowFactor);
    this.toniDenMound.setVisible(Boolean(done & 16));
    this.toniDenHedgehog.setVisible(Boolean(done & 16));
    this.syncNest();
  }

  private actor(sheet: SpriteSheetSpec, x: number, y: number, clip: string) {
    const sprite = this.scene.add.sprite(x, y, sheet.key).setDepth(y)
      .setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
    setSpriteWorldScale(sprite);
    sprite.anims.createFromAseprite(sheet.key);
    return sprite.play({ key: clip, repeat: -1 });
  }

  get name() { return names[this.state.missions.nameIndex ?? 0]!; }
  get hasNearbyCall() { return Boolean(this.call); }

  /** Live world anchor for one of the 5 story animals, the oak owl or the glade badger. */
  actorAnchor(asset: string, who?: string): { x: number; y: number; height: number } | null {
    if (who === 'Igel Pop') {
      const e = this.encounters[4]!;
      if (e.actor.visible) return { x: e.actor.x, y: e.actor.y, height: e.actor.displayHeight || 36 };
      if (this.toniDenHedgehog.visible) {
        return { x: this.toniDenHedgehog.x, y: this.toniDenHedgehog.y, height: this.toniDenHedgehog.displayHeight || 36 };
      }
      return { x: e.home.x, y: e.home.y, height: 34 };
    }
    const byAsset: Record<string, number> = { dormouse: 0, wood_mouse: 1, dog: 2, moth: 3 };
    const idx = byAsset[asset];
    if (idx !== undefined) {
      const e = this.encounters[idx]!;
      if (e.actor.visible) return { x: e.actor.x, y: e.actor.y, height: e.actor.displayHeight || 36 };
      if (idx === 0 && this.rosiEcho.visible) return { x: this.rosiEcho.x, y: this.rosiEcho.y, height: 22 };
      return { x: e.home.x, y: e.home.y, height: 34 };
    }
    if (asset === 'owl') return { x: this.owl.x, y: this.owl.y, height: this.owl.displayHeight || 56 };
    if (asset === 'badger') return { x: this.badger.x, y: this.badger.y, height: this.badger.displayHeight || 44 };
    return null;
  }

  private thoughtTitle(title: string) {
    return this.state.missions.nameIndex !== undefined ? `${this.name} · ${title}` : title;
  }

  trailAt(p: WorldPoint) {
    return memories.findIndex((m, i) => !((this.state.missions.trails ?? 0) & (1 << i)) && distance(m, p) < 68);
  }

  sniffTrail(p: WorldPoint) {
    const index = this.trailAt(p);
    if (index < 0) return false;
    const missions = this.state.missions;
    missions.trails = (missions.trails ?? 0) | (1 << index);
    this.line = undefined;
    this.reveal = {index, age: 0};
    if (index === 2 || index === 4) this.snort(memories[index]!, p);
    // Toni's loose leaf can be carried to the real winter nest.
    if (index === 4 && this.carrying < 0) {
      const leaf = this.nextLeaf(p);
      if (leaf) {
        this.carrying = leaves.indexOf(leaf);
        this.syncNest();
      }
    }
    return true;
  }

  openChapter() {
    this.reveal = null;
    this.call = undefined;
    this.ripples.clear();
    this.line = chapterOpening(this.stage, this.state.missions);
    this.lineTime = 5;
    this.chapter = this.stage;
  }

  /** A chapter just opened whose opening scene has not been handed to the comic caption yet. */
  private chapter: number | null = null;
  get chapterPending() { return this.chapter !== null; }
  /** The chapter whose opening scene should play now, once. */
  takeChapter(): number | null {
    const chapter = this.chapter;
    this.chapter = null;
    return chapter;
  }

  private snort(origin: WorldPoint, listener: WorldPoint) {
    this.audio.playEvents([{
      id: 'autumn_call', kind: 'hedgehog_snort', x: origin.x, y: origin.y,
      range: 310, intensity: 1, hearingKind: 'prey_rustle', category: 'neutral'
    }], listener);
  }

  private drawCurrent(p: WorldPoint, speed: number) {
    if (p.x > WAAL_PATH.x0 - 420 && p.x < WAAL_PATH.x1 + 420) return this.drawWaalPathCurrent(p, speed);
    if (p.x > LINDEN_MEADOW.x0 - 420 && p.x < LINDEN_MEADOW.x1 + 420) return this.drawLindenCurrent(p, speed);
    if (p.x < waal.left - 420 || p.x > waal.right + 420) return;
    const g = this.current.clear();
    for (let i=0; i<26; i++) {
      const x = waal.left + Math.floor((i*97 + this.elapsed*(22+i%4*4)) % (waal.right-waal.left-12));
      if (Math.abs(x-waal.bridge+4) < 33 || Math.abs(x-waalIsland.x) < 17) continue;
      const y = waalY(x) + i*11%17 - 8;
      g.fillStyle(0xc0e2bd, .28 + .2*Math.sin(i+this.elapsed*3)).fillRect(x,y,3+i%7,1);
    }
    if (speed > 1 && wading(p)) {
      const t = (this.elapsed*2)%1;
      g.lineStyle(1,0xc0efda,1-t).strokeEllipse(p.x,p.y,12+t*21,5+t*10);
    }
  }

  /** Glints drifting east down the river of the Lindenwiese and south down its brooks, near the hedgehog only. */
  private drawLindenCurrent(p: WorldPoint, speed: number) {
    const g = this.current.clear(), m = LINDEN_MEADOW;
    const x0 = Math.max(m.x0, p.x - 560), span = Math.min(m.x1, p.x + 560) - x0;
    if (span > 12) {
      for (let i=0; i<44; i++) {
        const x = x0 + Math.floor((i*89 + this.elapsed*(30+i%5*6)) % (span-12));
        const y = m.river.y(x) + i*13%27 - 13;
        if (y > 990) continue;
        g.fillStyle(0xc0e2d4, .22 + .2*Math.sin(i+this.elapsed*2.6)).fillRect(x,y,3+i%7,1);
      }
    }
    for (const b of m.brooks) {
      if (Math.abs(b.x((b.y0+b.y1)/2) - p.x) > 700) continue;
      const len = b.y1 - b.y0;
      for (let i=0; i<10; i++) {
        const y = b.y0 + Math.floor((i*61 + this.elapsed*(22+i%3*7)) % len);
        const x = b.x(y) + i*5%(b.halfWidth*2-6) - b.halfWidth + 3;
        g.fillStyle(0xa8dcc8, .16 + .12*Math.sin(i*1.7+this.elapsed*3)).fillRect(x,y,2+i%2,1);
      }
    }
    if (speed > 1 && wading(p)) {
      const t = (this.elapsed*2)%1;
      g.lineStyle(1,0xc0efda,1-t).strokeEllipse(p.x,p.y,12+t*21,5+t*10);
    }
  }

  /** Glints drifting east along the Waal of the Waalweg, near the hedgehog only. */
  private drawWaalPathCurrent(p: WorldPoint, speed: number) {
    const g = this.current.clear();
    const x0 = Math.max(WAAL_PATH.x0, p.x - 520), span = Math.min(WAAL_PATH.x1, p.x + 520) - x0;
    if (span <= 12) return;
    for (let i=0; i<30; i++) {
      const x = x0 + Math.floor((i*89 + this.elapsed*(26+i%4*5)) % (span-12));
      if (x > WAAL_PATH.flume[0] - 6 && x < WAAL_PATH.flume[1] + 6) continue;
      const y = WAAL_PATH.y(x) + i*11%19 - 9;
      g.fillStyle(0xc0e2bd, .26 + .2*Math.sin(i+this.elapsed*3)).fillRect(x,y,3+i%6,1);
    }
    if (speed > 1 && wading(p)) {
      const t = (this.elapsed*2)%1;
      g.lineStyle(1,0xc0efda,1-t).strokeEllipse(p.x,p.y,12+t*21,5+t*10);
    }
  }

  private listen(dt: number, p: WorldPoint) {
    if (this.line && !this.reveal && (this.lineTime -= dt) <= 0) this.line = undefined;
    const source = nearbyCall(this.stage, this.state.missions.answeredCalls ?? 0, p);
    if (!source && !this.call) return;
    this.ripples.clear();
    if (source && source !== this.call) {
      this.pulse = 0;
      this.snort(source, p);
    }
    this.call = source;
    if (!source) return;
    this.pulse = (this.pulse + dt) % 2.4;
    for (const delay of [0, .32]) {
      const t = this.pulse - delay;
      if (t >= 0 && t < 1) this.ripples.lineStyle(2, 0xffdc95, 1 - t)
        .strokeEllipse(source.x, source.y, 10 + t * 54, 6 + t * 26);
    }
  }

  answerCall(p: WorldPoint) {
    if (!this.call) return false;
    const missions = this.state.missions;
    const answered = missions.answeredCalls ?? 0;
    const source = this.call;
    this.call = undefined;
    this.ripples.clear();
    this.snort(p, p);
    this.scene.time.delayedCall(750, () => this.snort(source, p));
    missions.answeredCalls = answered | (1 << this.stage);
    this.line = {title: this.thoughtTitle('Zwei kurze Schnaufer'), text: answerText(this.stage, answered)};
    this.lineTime = 6;
    return true;
  }

  /** A passing thought (e.g. something just seen in the garden); never covers a chapter, call or trail. */
  think(line: StoryLine, seconds = 6): boolean {
    if (this.line || this.reveal || this.call || this.crossing.hud) return false;
    this.line = {title: this.thoughtTitle(line.title), text: line.text};
    this.lineTime = seconds;
    return true;
  }

  /** A line that must be heard now (the first snowflake): replaces any passing thought. */
  tell(line: StoryLine, seconds = 8) {
    this.reveal = null;
    this.line = {title: this.thoughtTitle(line.title), text: line.text};
    this.lineTime = seconds;
  }

  get discovery(): StoryLine | null {
    if (!this.reveal) return this.line ?? null;
    const i = this.reveal.index;
    return {title: this.thoughtTitle(memories[i]!.title), text: memoryText(i, this.state.missions.stories ?? 0)};
  }

  private updateTrails(dt: number) {
    // Long enough to read the memory; the visitor itself is gone after six seconds.
    if (this.reveal && (this.reveal.age += dt) > Math.max(6, memoryText(this.reveal.index).length / 16)) this.reveal = null;
    this.tracks.forEach(({prints, visitor}, i) => {
      const undiscovered = !((this.state.missions.trails ?? 0) & (1 << i));
      const glimmer = 0.72 + Math.sin(this.elapsed * 3 + i) * 0.23;
      for (const layer of prints) layer.setVisible(undiscovered).setAlpha(glimmer);
      visitor.setVisible(this.reveal?.index === i);
      if (!this.reveal || this.reveal.index !== i) return;
      const t = this.reveal.age;
      const {x, y} = memories[i]!;
      const dx = i === 2 ? t * 21 : i === 3 ? Math.sin(t * 2) * 32 : 22;
      const dy = i === 3 ? -t * 15 : i === 0 ? -32 : -10;
      visitor.setPosition(x + dx, y + dy).setDepth(1052)
        .setAlpha(Math.max(0, Math.min(1, t * 4, (6 - t) * 2)));
    });
  }

  private deferred = -1;

  deferStory(index: number) {
    this.deferred = index;
  }

  storyAt(p: WorldPoint) {
    return stories.findIndex((s, i) => i !== this.deferred && !((this.state.missions.stories ?? 0) & (1 << i)) && distance(s, p) < 59);
  }

  private readonly portraits: string[] = [];

  /** The animal of a story as it stood there at first. Drawn when a story card needs it. */
  portrait(index: number): string {
    const {actor, pose} = this.encounters[index]!;
    return this.portraits[index] ||= framePicture(this.scene.textures, actor.texture.key, pose);
  }

  get stage() {
    return Math.max(this.state.missions.stage ?? 0, stops.indexOf(this.state.lastShelterId));
  }

  restAt(id: GameState['lastShelterId']) {
    const previous = this.stage;
    this.state.missions.stage = Math.max(previous, stops.indexOf(id));
    this.line = undefined;
    this.reveal = null;
    if (this.stage > previous) this.openChapter();
    this.carrying = -1;
    this.syncNest();
  }

  get carryingLeaf() { return this.carrying >= 0; }

  progress(x: number, startX: number) {
    return Math.max(0, Math.min(1, (x - startX) / (nest.x - startX)));
  }

  get insulation() {
    return leaves.filter((_, i) => this.used(i)).length;
  }

  private used(i: number) {
    return Boolean((this.state.missions.nestMask ?? 0) & (1 << i));
  }

  private syncNest() {
    this.bundles.forEach((bundle, i) => bundle.setVisible(!this.used(i) && i !== this.carrying));
    this.cargo.setVisible(this.carrying >= 0);
    this.mound.setScale(1.15 + this.insulation * 0.15);
  }

  private nextLeaf(p: WorldPoint) {
    return leaves.filter((_, i) => !this.used(i)).sort((a,b) => distance(p,a) - distance(p,b))[0];
  }

  nestAction(p: WorldPoint) {
    if (this.stage < NEST_STAGE) return null;
    if (distance(p, nest) < 54) {
      if (this.carrying >= 0) return insulate;
      if (this.insulation >= 3) return hibernate;
    }
    const leaf = this.nextLeaf(p);
    return this.carrying < 0 && leaf && distance(p, leaf) < 42 ? gather : null;
  }

  interact(p: WorldPoint) {
    const choice = this.nestAction(p);
    if (!choice) return false;
    if (choice.action === 'hibernate') return 'winter';
    if (choice.action === 'insulate') {
      this.state.missions.nestMask = (this.state.missions.nestMask ?? 0) | (1 << this.carrying);
      this.carrying = -1;
      this.line = {title: this.thoughtTitle('Mein Winternest'), text: nestThoughts[this.insulation - 1]!};
      this.lineTime = 5;
    } else {
      this.carrying = leaves.indexOf(this.nextLeaf(p)!);
    }
    this.syncNest();
    return true;
  }

  guide(p: WorldPoint, mowerTarget?: WorldPoint): string {
    this.mowerGuided = Boolean(mowerTarget);
    const way = (x: number, y: number, label: string) => {
      this.target = {x, y};
      return label;
    };
    if (this.call) return way(this.call.x, this.call.y, 'Zweimal geschnauft! Schnüffle, um zu antworten.');
    const stretch = stretchAt(p.x);
    // Nights 5 and 6 end in a shelter out in the open country: once in its stretch, head for it.
    const shelter = STRETCH_SHELTERS().find(s => s.id === stops[this.stage + 1]);
    if (shelter && stretch && stretchAt(shelter.x)?.id === stretch.id) {
      return way(shelter.x, shelter.y, shelter.id === 'shelter_windthrow'
        ? 'Unter dem Wurzelteller im Windwurf schlafen' : 'In der Trockenmauer am Tappeinerweg schlafen');
    }
    if (stretch && this.stage >= stretchStage[stretch.id]) {
      // Across open country the arrow follows the path a little way ahead.
      const x = Math.min(stretch.right + 60, p.x + 240);
      return way(x, stretchPathY(stretch, Math.min(x, stretch.right - 40)), STRETCH_INFO[stretch.id].guide);
    }
    if (p.x < 350) return way(378, 699, 'Erst mal etwas zu fressen erschnüffeln');
    if (p.x < wx(1125)) return way(wx(1130), 704, 'Nach Osten durch die Streuobstwiese');
    if (this.stage === 0) return way(wx(1328), 576, 'Ein trockenes Versteck im Totholz suchen');
    if (p.x < wx(1540)) return way(wx(1555), 530, 'Weiter ostwärts Richtung Weinberg');
    if (p.x < wx(1880)) return way(wx(1890), 827, 'Einen Weg über Mauer oder Zaun finden');
    if (p.x < wx(2260) && p.y > 390) {
      if (p.x < wx(1952)) return way(wx(1956), 528, 'Weinbergteich · Am flachen Sandufer ins Wasser');
      if (p.y > 616) return way(wx(2016), 618, 'Weinbergteich · Am Schilfufer ins Wasser');
      return way(wx(2256), 541, 'Über den Weinbergteich zur Holzrampe rechts');
    }
    if (p.x < wx(2320)) return way(wx(2330), 571, 'Weiter durch den Weinberg zur Hütte');
    if (this.stage === 1) return way(wx(2480), 480, 'Unter der Hütte am Weinberg schlafen');
    if (p.x < wx(2660)) return way(wx(2670), 704, 'Hinter dem Zaun riecht es nach Wasser');
    if (p.x < wx(2976)) return way(wx(2980), 730, 'Am Seerosenteich einen flachen Einstieg suchen');
    if (p.x <= wx(3168)) {
      this.target = null;
      return 'Finde das flache Ufer auf der anderen Seite';
    }
    if (p.x < wx(3290)) return way(wx(3300), 732, 'Am Zaun entlang Richtung Hof und Obstanger');
    if (mowerTarget) return way(mowerTarget.x, mowerTarget.y, 'Von Zuflucht zu Zuflucht Richtung Igeltor');
    if (p.x < wx(3900)) return way(wx(3910), 508, 'Am Brummen vorbei Richtung Benjeshecke');
    if (this.stage === 2) return way(wx(4032), 448, 'Im Igelhaus schlafen');
    if (p.x < wx(4500)) return way(wx(4510), 556, 'Dorfstraße · Verkehr beobachten, Mittelinsel nutzen');
    if (p.x < wx(4920) && !(this.crossing.cleared & 1)) return way(wx(4920), 558, 'Leise unter den Zweigen durch den Waldrand');
    if (p.x < wx(5300) && !(this.crossing.cleared & 2)) return way(wx(5300), 540, 'Am Dachs vorbei Richtung Kastanien');
    if (this.stage === 3) return way(wx(5456), 512, 'In der Wurzelhöhle schlafen');
    if (p.x < wx(5650)) return way(wx(5660), 524, 'Durch die Hecke in den Keschtnhain');
    const leaf = this.nextLeaf(p);
    if (this.carrying < 0 && this.insulation < 3 && leaf) {
      return way(leaf.x, leaf.y, `Laub sammeln · Nest ${this.insulation}/4`);
    }
    return way(nest.x, nest.y, this.carrying >= 0 ? 'Laub zum Nest tragen' : `Winternest · ${this.insulation}/4 · Ziel 600 g`);
  }

  update(
    dt: number,
    p: WorldPoint,
    cover: boolean,
    late: boolean,
    speed: number,
    maxSpeed: number,
    sniffing = false,
    urgent = false,
    lightIntensity = 1
  ) {
    this.elapsed += dt;
    this.updateTrails(dt);
    this.drawCurrent(p, speed);
    this.listen(dt, p);
    const known = this.state.missions.flora ?? 0;
    const plant = this.flora.observe(p, known);
    if (plant) {
      this.state.missions.flora = known | plant.bit;
      if (plant.thought && !this.call && !this.line && !this.reveal && !this.crossing.hud) {
        this.line = {title: plant.name, text: plant.thought};
        this.lineTime = 5;
      }
    }
    if (this.deferred >= 0 && distance(p, stories[this.deferred]!) > 75) this.deferred = -1;
    const storyMask = this.state.missions.stories ?? 0;
    const newlyDone = storyMask & ~this.knownDoneStories;
    this.knownDoneStories = storyMask;
    const departures = [
      { dx: -18, dy: -46, clip: 'hop_n' },
      { dx: 40, dy: 42, clip: 'hop_s' },
      { dx: 0, dy: 0, clip: 'rest_w' },
      { dx: 52, dy: -70, clip: 'fly_ne' },
      { dx: 68, dy: -16, clip: 'walk_e' }
    ] as const;
    this.encounters.forEach((enc, i) => {
      const bit = 1 << i;
      const done = Boolean(storyMask & bit);
      enc.marker.setVisible(!done && i !== this.deferred).setY(enc.home.y - 46 + Math.sin(this.elapsed * 3) * 3);
      if (newlyDone & bit) {
        if (i === 2) {
          enc.actor.play({ key: 'rest_w', repeat: -1 }, true);
        } else {
          enc.departAge = 0;
          const dep = departures[i]!;
          if (enc.actor.anims.exists(dep.clip)) enc.actor.play({ key: dep.clip, repeat: -1 }, true);
        }
      }
      if (!done && i === 3) {
        // Leni circles her glowing roadside lantern until the lights go out.
        enc.actor.setPosition(
          enc.home.x + Math.sin(this.elapsed * 2.4) * 9,
          enc.home.y + Math.cos(this.elapsed * 3.1) * 5
        );
      } else if (enc.departAge >= 0) {
        enc.departAge += dt;
        const t = Math.min(1, enc.departAge / 2.0);
        const dep = departures[i]!;
        const nx = enc.home.x + dep.dx * t;
        const ny = enc.home.y + dep.dy * t;
        enc.actor.setPosition(nx, ny).setDepth(ny).setAlpha(Math.max(0, 1 - Math.max(0, (t - 0.35) / 0.65)));
        if (t >= 1) {
          enc.departAge = -1;
          enc.actor.setVisible(false);
        }
      } else if (done && i !== 2) {
        enc.actor.setVisible(false);
      }
    });
    // Fade Leni's roadside lantern off once "Ein Stück Dunkelheit" is solved, and dim naturally toward dawn.
    if (newlyDone & 8) this.leniOwlBlink = 2.8;
    if (this.leniOwlBlink > 0) this.leniOwlBlink = Math.max(0, this.leniOwlBlink - dt);
    const wantGlow = (storyMask & 8) ? 0 : 1;
    this.leniGlowFactor += (wantGlow - this.leniGlowFactor) * Math.min(1, dt * 3);
    const flicker = 0.04 * Math.sin(this.elapsed * 3.1 + 1.2);
    this.leniGlow.setAlpha(Math.max(0, (0.4 + flicker) * this.leniGlowFactor * lightIntensity));

    // Sync visible world echoes for all 5 stories
    this.rosiEcho.setVisible(Boolean(storyMask & 1));
    this.pippaEcho.setVisible(Boolean(storyMask & 2));
    if (storyMask & 4) {
      this.encounters[2]!.actor.setScale(
        this.encounters[2]!.actor.scaleX,
        this.brunoBaseScaleY * (1 + Math.sin(this.elapsed * 1.45) * 0.032)
      );
    }
    const toniReady = Boolean(storyMask & 16) && this.encounters[4]!.departAge < 0;
    this.toniDenMound.setVisible(toniReady);
    this.toniDenHedgehog.setVisible(toniReady);
    this.leniStars.clear();
    if (this.leniGlowFactor < 0.45 && p.x > wx(4250) && p.x < wx(5050)) {
      const darkFactor = 1 - this.leniGlowFactor;
      leniStarPoints.forEach((pt, idx) => {
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.elapsed * (1.8 + idx * 0.25) + idx * 1.7));
        const sx = pt.x + Math.sin(this.elapsed * 0.7 + idx * 1.3) * 4;
        const sy = pt.y + Math.cos(this.elapsed * 0.9 + idx * 2.1) * 3;
        this.leniStars.fillStyle(0xffd478, 0.22 * twinkle * darkFactor).fillCircle(sx, sy, 4);
        this.leniStars.fillStyle(0xfff1bf, 0.88 * twinkle * darkFactor).fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 2, 2);
      });
    }

    if (!this.lastAnchorPoint || distance(p, this.lastAnchorPoint) > 95) {
      this.lastAnchorPoint = { x: p.x, y: p.y };
      this.stalledSeconds = 0;
    } else {
      this.stalledSeconds += dt;
    }
    const needCompass = Boolean(
      this.target && distance(p, this.target) > 48 &&
      (sniffing || urgent || this.call || this.carrying >= 0 || this.mowerGuided || this.stalledSeconds > 18)
    );
    const goalAlpha = !needCompass ? 0
      : (sniffing || urgent || this.call || this.mowerGuided || this.carrying >= 0) ? 0.88 : 0.56;
    this.arrowAlpha += (goalAlpha - this.arrowAlpha) * Math.min(1, dt * 6);
    if (this.target && this.arrowAlpha > 0.02) {
      const angle = Math.atan2(this.target.y - p.y, this.target.x - p.x);
      const bob = Math.sin(this.elapsed * 4.5) * 2.5;
      const dist = 46 + bob;
      this.arrow
        .setPosition(p.x + Math.cos(angle) * dist, p.y - 8 + Math.sin(angle) * dist)
        .setRotation(angle)
        .setAlpha(this.arrowAlpha)
        .setVisible(true);
    } else {
      this.arrow.setVisible(false);
    }
    this.cargo.setPosition(p.x, p.y - 24);
    if (p.x > wx(5650)) {
      this.bundles.forEach((bundle, i) => bundle.setY(leaves[i]!.y + Math.sin(this.elapsed * 3 + i) * 2));
    }
    // Beyond the second night wait dogs, mowers and the owl, and it would not be fair to meet them unseen.
    if (!isCastComplete() && p.x > exits[1]! && p.x < exits[1]! + 60) {
      return { x: exits[1]! - 3, y: p.y, message: 'Weiter vorn ist die Welt noch nicht fertig. Typisch. Ich warte.' };
    }
    const limit = exits[this.stage]!;
    if (p.x > limit) return { x: limit - 3, y: p.y, message: 'Es wird bald hell – ich sollte erst im sicheren Versteck schlafen.' };
    const c = this.crossing;
    const correction = c.step(dt, p, speed, cover, late, maxSpeed);
    if (
      !((this.state.missions.lived ?? 0) & LIVED_FLAGS.ROAD_QUILL) &&
      distance(p, roadQuillPos) < 58 &&
      !this.reveal &&
      !this.call &&
      !c.hud
    ) {
      this.state.missions.lived = (this.state.missions.lived ?? 0) | LIVED_FLAGS.ROAD_QUILL;
      this.line = {
        title: this.thoughtTitle('Ein einzelner Stachel'),
        text: roadQuill
      };
      this.lineTime = 7.5;
    }
    if (p.x < wx(3900) || p.x > wx(5600)) return correction;
    this.cars.forEach((car, i) => car.setY(c.cars[i]!.y).setDepth(car.y + 60));
    this.badger.setVisible(!(c.cleared & 2)).setPosition(c.badger.x, c.badger.y).setDepth(c.badger.y)
      .play({key: c.badger.clip, repeat: -1}, true);
    const owlClip = c.cleared & 1 ? 'owl_sleep_s' : this.leniOwlBlink > 0 ? 'owl_target_s' : c.owl.clip;
    this.owl.setPosition(c.owl.x, c.owl.y).setDepth(1110)
      .play({key: owlClip, repeat: -1}, true);
    const marks = this.warning.clear();
    if (c.phase === 'dive' && c.aim) {
      // Swooping dark wing shadow on the forest floor with a soft moonlit rim.
      marks.fillStyle(0x0d1522, 0.42).fillEllipse(c.aim.x, c.aim.y, 82, 54)
        .lineStyle(1.5, 0xe5be78, 0.72).strokeCircle(c.aim.x, c.aim.y, 42);
    }
    if (c.phase === 'listen' && c.noise > 0) {
      marks.fillStyle(0x1b1922, 0.88).fillRect(p.x - 22, p.y - 51, 44, 7)
        .fillStyle(0xe8a45c).fillRect(p.x - 21, p.y - 50, 42 * c.noise, 5);
    }
    if ((c.phase === 'warn' || c.phase === 'rush') && c.aim && c.origin) {
      // Warm dusty ground track with rounded ends instead of harsh neon arcade lasers.
      const a = c.origin, b = c.aim;
      marks.lineStyle(64, 0xc8633e, 0.16).lineBetween(a.x, a.y, b.x, b.y)
        .fillStyle(0xc8633e, 0.16).fillCircle(a.x, a.y, 32)
        .fillStyle(0xc8633e, 0.21).fillCircle(b.x, b.y, 38)
        .lineStyle(1.5, 0xe8be7b, 0.72).strokeCircle(b.x, b.y, 38)
        .lineStyle(1.5, 0xe8be7b, 0.52).lineBetween(a.x, a.y, b.x, b.y);
    }
    return correction;
  }
}
