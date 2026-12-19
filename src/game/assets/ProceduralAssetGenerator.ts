import { owlOak } from '../config/owlOak';
import * as Phaser from 'phaser';
import { SCENERY_SPRITES, type ScenerySprite } from '../art/scenerySprites';
import { PixelPen, type RectPen } from '../world/PixelPen';
import type { Direction8 } from '../config/gameConfig';
import {
  ATLAS_KEYS,
  FX_KEYS,
  PROP_FRAMES,
  SPRITESHEET_KEYS,
  SPRITESHEET_REGISTRY,
  UI_FRAMES,
  type PropFrameKey,
  type UiFrameKey
} from './AssetRegistry';

type DrawContext = CanvasRenderingContext2D;

function px(ctx: RectPen, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawEllipsePixels(
  ctx: RectPen,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
): void {
  ctx.fillStyle = color;
  const left = Math.floor(cx - rx), right = Math.ceil(cx + rx);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    const inside = (x: number) => ((x + 0.5 - cx) / rx) ** 2 + dy * dy <= 1;
    // Each row is one run of pixels, painted in one go.
    let from = left, to = right;
    while (from <= to && !inside(from)) from++;
    while (to >= from && !inside(to)) to--;
    if (from <= to) ctx.fillRect(from, y, to - from + 1, 1);
  }
}

function drawLeafCluster(
  ctx: RectPen,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  dark: string,
  mid: string,
  light: string
): void {
  // Paint overlapping sprays from the underside up. Keep the same silhouette on every load.
  let seed = Math.abs(cx * 127 + cy * 397) || 1;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  drawEllipsePixels(ctx, cx, cy, rx * .9, ry * .88, dark);
  for (let row = ry - 1; row >= -ry + 1; row -= 3) {
    const span = rx * Math.sqrt(1 - (row / ry) ** 2);
    for (let col = -span + rand() * 3; col < span; col += 3 + rand() * 3) {
      const x = Math.round(cx + col);
      const y = Math.round(cy + row + rand() * 3 - 1);
      const lightness = -.65 * row / ry - .32 * col / rx + rand() * .65;
      const base = lightness < .12 ? '#182521' : lightness < .8 ? dark : mid;
      const face = lightness < .12 ? dark : lightness < .8 ? mid : light;
      const tip = lightness < .12 ? mid : lightness < .8 ? light : '#a9bd63';
      const lean = rand() < .5 ? -1 : 1;
      px(ctx, x - 2, y, 5, 3, base);
      px(ctx, x - 1 + lean, y + 2, 3, 2, base);
      px(ctx, x - 2, y - 1, 4, 2, face);
      px(ctx, x + lean - 1, y + 1, 3, 1, face);
      px(ctx, x - 1, y - 2, 2, 1, tip);
      if (rand() > .5) px(ctx, x - 2, y - 1, 1, 1, tip);
    }
  }
}

// A stepped line keeps fine twigs and grass crisp at native resolution.
function twig(ctx: RectPen, x: number, y: number, dx: number, dy: number, color: string): void {
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= steps; i++) px(ctx, x + dx * i / steps, y + dy * i / steps, 1, 1, color);
}

function drawBark(ctx: DrawContext, x: number, y: number, width: number, height: number, vertical = false): void {
  for (let i = 0; i < width * height / 23; i++) {
    const u = x + (i * 43 + i * i * 7) % (width - (vertical ? 2 : 8));
    const v = y + (i * 19 + Math.floor(i / 3)) % (height - (vertical ? 8 : 2));
    const run = 3 + i % 5, kink = i % 3 - 1;
    twig(ctx, u, v, vertical ? kink : run, vertical ? run : kink, 'rgba(255,195,113,.29)');
    twig(ctx, u + 1, v + 1, vertical ? kink : run, vertical ? run : kink, 'rgba(38,15,21,.58)');
  }
}

function weave(ctx: DrawContext, cx: number, cy: number, rx: number, ry: number): void {
  for (let layer = 0; layer < 9; layer++) {
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12 + layer * 1.7;
      const r = 1 - layer * .05 + .06 * Math.sin(i * 37 + layer);
      const x = cx + Math.round(rx * r * Math.cos(a));
      const y = cy + Math.round(ry * r * Math.sin(a)) - layer;
      const dx = Math.round(-8 * Math.sin(a)), dy = Math.round(4 * Math.cos(a)) + i % 3 - 1;
      twig(ctx, x, y + 1, dx, dy, '#49271b');
      twig(ctx, x, y, dx, dy, ['#93532c', '#ba7539', '#67351e', '#e3ac5b'][(i + layer) % 4]!);
    }
  }
}

// Local coordinates are relative to the root. Tapered ridges follow each bend of
// the trunk, so the bark runs continuously out onto the old horizontal limb.
function drawOldOak(ctx: RectPen): void {
  type Joint = [number, number, number];
  const bark = ['#251c22', '#40282a', '#59362c', '#794b32', '#99613b', '#c48b51'];
  function limb(...joints: Joint[]): void {
    const horizontal = Math.abs(joints[0]![0] - joints.at(-1)![0]) > Math.abs(joints[0]![1] - joints.at(-1)![1]);
    let distance = 0;
    for (let k = 1; k < joints.length; k++) {
      const [x0, y0, r0] = joints[k - 1]!, [x1, y1, r1] = joints[k]!;
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++, distance++) {
        const t = i / steps, r = Math.round(r0 + (r1 - r0) * t);
        const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
        for (let j = -r; j <= r; j++) {
          const u = j / r;
          const grain = Math.sin(j * 1.53 + 1.7 * Math.sin(distance * .13 + u * 5)) +
            .65 * Math.sin(j * .76 - distance * .07);
          const light = 3.8 - Math.abs(u + .4) * 2.45 + grain;
          const tone = Math.abs(j) === r ? 0 : Math.max(1, Math.min(5, Math.round(light)));
          px(ctx, x + (horizontal ? 0 : j), y + (horizontal ? j : 0), 2, 2, bark[tone]!);
        }
      }
    }
  }

  function crown(x: number, y: number, r: number, bright = false): void {
    drawLeafCluster(ctx, x, y, r, Math.round(r * .74), '#19251f', '#293d29', '#465832');
    drawLeafCluster(ctx, x - 3, y - 10, r - 4, Math.round(r * .55),
      '#283824', bright ? '#556331' : '#40562d', bright ? '#8b923d' : '#647537');
  }

  drawEllipsePixels(ctx, 10, -1, 59, 13, 'rgba(17,26,21,.48)');
  crown(-81, -157, 48);
  crown(-18, -194, 66);
  crown(62, -183, 57);
  crown(111, -148, 32);
  limb([-6,-87,17],[-31,-118,14],[-68,-137,10],[-82,-173,6],[-110,-193,2]);
  limb([-51,-127,10],[-86,-122,7],[-119,-138,3],[-133,-160,1]);
  limb([0,-118,17],[19,-163,14],[54,-181,10],[76,-207,5],[109,-225,2]);
  limb([35,-172,10],[81,-160,6],[110,-173,3],[117,-191,1]);
  limb([-4,-102,19],[-21,-159,15],[-16,-198,11],[-48,-235,4],[-44,-251,1]);
  limb([-15,-166,10],[-51,-184,7],[-66,-221,2]);
  // Buttress roots and a hollow under the fork.
  limb([-4,-37,16],[-26,-14,9],[-46,-9,5],[-63,1,1]);
  limb([4,-31,17],[23,-10,11],[43,-6,5],[58,4,1]);
  limb([0,2,27],[-3,-21,22],[6,-53,18],[1,-74,20],[-6,-98,24],[-6,-126,17],[-12,-155,13]);
  limb([-10,-27,9],[-16,-6,7],[-35,7,2],[-46,9,1]);
  limb([2,-28,8],[6,-5,6],[17,9,2],[29,12,1]);
  drawEllipsePixels(ctx, -2, -64, 10, 17, '#9d6336');
  drawEllipsePixels(ctx, -1, -65, 9, 16, '#442729');
  drawEllipsePixels(ctx, 0, -66, 7, 13, '#241a20');
  drawEllipsePixels(ctx, 0, -72, 4, 10, '#241a20');

  const x = owlOak.branchX, y = -owlOak.branchHeight;
  limb([0,-75,15],[29,-86,13],[x-24,y+12,10],[x,y+9,8],[x+26,y+8,7],[x+48,y-2,4],[x+61,y-17,1]);
  limb([x+30,y+7,5],[x+42,y-10,3],[x+40,y-24,1]);
  drawLeafCluster(ctx, 3, -85, 10, 5, '#263822', '#44572b', '#788334');
  twig(ctx, x-19, y+1, 41, 0, '#d09c60');
  twig(ctx, x-13, y+2, 28, 0, '#533321');
  for (const [u,v] of [[-31,-9],[13,-14],[-18,-38],[21,-87],[39,-99],[105,-106],[-81,-130]] as const) {
    drawLeafCluster(ctx, u, v, 9, 4, '#243621', '#435d2d', '#758334');
  }
  crown(-115, -173, 31);
  crown(-80, -206, 49, true);
  crown(-27, -228, 56, true);
  crown(33, -232, 46, true);
  crown(87, -213, 41);
  crown(-47, -169, 34);
  crown(-110, -124, 26);
  crown(116, -132, 21);
}

/** An empty picture to draw on, or null if there is one by this name already. */
function blankTexture(scene: Phaser.Scene, key: string, width: number, height: number): Phaser.Textures.CanvasTexture | null {
  const canvasTex = scene.textures.exists(key) ? null : scene.textures.createCanvas(key, width, height);
  if (canvasTex) canvasTex.context.imageSmoothingEnabled = false;
  return canvasTex;
}

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: DrawContext, tex: Phaser.Textures.CanvasTexture) => void
): Phaser.Textures.CanvasTexture | null {
  const canvasTex = blankTexture(scene, key, width, height);
  if (!canvasTex) return null;
  draw(canvasTex.context, canvasTex);
  canvasTex.refresh();
  return canvasTex;
}

function sliceGridFrames(
  canvasTex: Phaser.Textures.CanvasTexture | null,
  frameWidth: number,
  frameHeight: number,
  cols: number,
  rows: number
): void {
  if (!canvasTex) return;
  let idx = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      canvasTex.add(idx, 0, col * frameWidth, row * frameHeight, frameWidth, frameHeight);
      idx++;
    }
  }
}

/**
 * Generates packed 3/4 pixel-art texture atlases (props + UI icons) and
 * uniform-granularity animated spritesheets (8-direction hedgehog, fox, food).
 * A phone draws for about a second, so this may be interrupted after every picture.
 */
export function* drawPictures(scene: Phaser.Scene): Generator<void> {
  yield* generatePropsAtlas(scene);
  for (const generate of [
    generateUiIconsAtlas, generateHedgehogSpriteSheet, generateFoxSpriteSheet, generateFoodSpriteSheets,
    generateParticlesAndFx, registerProceduralAnimations
  ]) {
    generate(scene);
    yield;
  }
}

function* generatePropsAtlas(scene: Phaser.Scene): Generator<void> {
  const tex = blankTexture(scene, ATLAS_KEYS.PROPS, 514 + owlOak.width, owlOak.height);
  if (!tex) return;
  for (const draw of propDrawings(scene, tex)) {
    draw();
    yield;
  }
  tex.refresh();
}

/** One drawing for each frame of the props atlas. */
function propDrawings(scene: Phaser.Scene, tex: Phaser.Textures.CanvasTexture): (() => void)[] {
  const ctx = tex.context, drawings: (() => void)[] = [];
  const defineFrame = (
    name: PropFrameKey,
    x: number,
    y: number,
    w: number,
    h: number,
    render: (ox: number, oy: number) => void
  ): void => {
    drawings.push(() => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      render(x, y);
      ctx.restore();
      tex.add(name, 0, x, y, w, h);
    });
  };

  defineFrame(PROP_FRAMES.TREE_OAK, 514, 0, owlOak.width, owlOak.height, (x, y) => {
    // A hundred thousand single pixels: a phone needs a second to draw them on a canvas one by one.
    const { width, height, rootY } = owlOak;
    const picture = ctx.createImageData(width, height);
    drawOldOak(new PixelPen(new Uint32Array(picture.data.buffer), width, height, -width / 2, -rootY));
    ctx.putImageData(picture, x, y);
  });

  const drawSceneryProp = (key: ScenerySprite, centerX: number, groundY: number, width: number): boolean => {
    if (!scene.textures.exists(key)) return false;
    const frame = scene.textures.getFrame(key), source = frame.source.image;
    if (!(source instanceof HTMLImageElement)) return false;
    const height = Math.round(width * (frame.height - 2) / (frame.width - 2));
    ctx.drawImage(source, frame.cutX + 1, frame.cutY + 1, frame.width - 2, frame.height - 2,
      centerX - width / 2, groundY - height, width, height);
    return true;
  };

  // --- CONNECTED 3/4 LIVING HEDGES (42x60) ---
  // Wide overlapping canopy edges so adjacent hedge tiles merge seamlessly into
  // cohesive spatial hedge structures with visible woody/shaded 3/4 front walls.
  const drawHedgeFront = (ox: number, oy: number, variant: number): void => {
    // Shaded woody stems & roots at bottom 3/4 face
    px(ctx, ox + 3, oy + 44, 36, 13, '#13241a');
    px(ctx, ox + 5, oy + 46, 3, 10, '#342419');
    px(ctx, ox + 17, oy + 47, 4, 9, '#2b1d14');
    px(ctx, ox + 31, oy + 45, 3, 11, '#342419');
    // Deep vertical shadowed foliage front face
    px(ctx, ox + 1, oy + 24, 40, 24, '#1b3523');
    drawEllipsePixels(ctx, ox + 10, oy + 40, 11, 9, '#193221');
    drawEllipsePixels(ctx, ox + 31, oy + 41, 11, 9, '#172d1e');
    drawEllipsePixels(ctx, ox + 21, oy + 38, 13, 10, '#214029');
    // Mid-wall foliage overhang lip casting shadow onto lower front face
    drawLeafCluster(ctx, ox + 9, oy + 30, 10, 8, '#1a3422', '#264b2f', '#35633a');
    drawLeafCluster(ctx, ox + 32, oy + 31, 10, 8, '#193221', '#24472c', '#325e38');
    drawLeafCluster(ctx, ox + 21, oy + 28, 12, 9, '#1d3a26', '#2c5434', '#3d6d41');
    // Brighter 3/4 top canopy plane with undulating organic crown height
    const crownLift = variant === 1 ? -3 : variant === 2 ? -1 : 0;
    drawLeafCluster(ctx, ox + 8, oy + 19 + crownLift, 11, 8, '#23462c', '#34633a', '#4a7f47');
    drawLeafCluster(ctx, ox + 33, oy + 20, 10, 8, '#214229', '#315e37', '#457843');
    drawLeafCluster(ctx, ox + 20, oy + 14 + crownLift, 13, 9, '#274d30', '#3d6f40', '#58904f');
    // Fine 1px sunlit/moonlit top leaf rim highlights
    const highlights: Array<[number, number]> = [
      [7, 13 + crownLift],
      [15, 8 + crownLift],
      [21, 7 + crownLift],
      [28, 12],
      [34, 15],
      [11, 22],
      [24, 21]
    ];
    for (const [hx, hy] of highlights) {
      px(ctx, ox + hx, oy + hy, 2, 1, '#71aa5e');
      px(ctx, ox + hx + 1, oy + hy + 1, 1, 1, '#58904f');
    }
    // Subtle botanical variety (rosehips, tiny hawthorn blossoms, ivy)
    if (variant === 1) {
      px(ctx, ox + 11, oy + 27, 2, 2, '#b8423e');
      px(ctx, ox + 11, oy + 27, 1, 1, '#e06c5c');
      px(ctx, ox + 29, oy + 22, 2, 2, '#b8423e');
    } else if (variant === 2) {
      px(ctx, ox + 14, oy + 21, 2, 2, '#ede6c7');
      px(ctx, ox + 27, oy + 29, 2, 2, '#e3d59c');
      px(ctx, ox + 20, oy + 34, 2, 2, '#ede6c7');
    }
  };

  const drawHedgeCrown = (ox: number, oy: number, variant: number): void => {
    // Seamless interior/top hedge canopy mass bridging N-S & E-W
    px(ctx, ox + 0, oy + 16, 42, 42, '#214029');
    const shift = variant === 1 ? -2 : variant === 2 ? 2 : 0;
    drawLeafCluster(ctx, ox + 9, oy + 42, 12, 11, '#1c3724', '#2a5032', '#3a6a3f');
    drawLeafCluster(ctx, ox + 32, oy + 43, 12, 11, '#1a3422', '#284c30', '#38663d');
    drawLeafCluster(ctx, ox + 20 + shift, oy + 33, 14, 11, '#203f28', '#315d38', '#447744');
    drawLeafCluster(ctx, ox + 10, oy + 22, 12, 10, '#24472c', '#37673d', '#4e844a');
    drawLeafCluster(ctx, ox + 32, oy + 23, 12, 10, '#22442a', '#35633b', '#4b8048');
    drawLeafCluster(ctx, ox + 21, oy + 15, 13, 9, '#284f31', '#3f7242', '#5b9452');
    // Subtle 1px leaf glint
    px(ctx, ox + 16, oy + 10, 2, 1, '#71aa5e');
    px(ctx, ox + 24, oy + 12, 2, 1, '#71aa5e');
    px(ctx, ox + 9, oy + 18, 2, 1, '#669d56');
    px(ctx, ox + 30, oy + 29, 2, 1, '#669d56');
    if (variant === 1) {
      px(ctx, ox + 15, oy + 27, 2, 2, '#c24a42');
    } else if (variant === 2) {
      px(ctx, ox + 26, oy + 20, 2, 2, '#ebe4c4');
    }
  };

  defineFrame(PROP_FRAMES.HEDGE_FRONT_0, 0, 0, 42, 60, (ox, oy) => drawHedgeFront(ox, oy, 0));
  defineFrame(PROP_FRAMES.HEDGE_FRONT_1, 44, 0, 42, 60, (ox, oy) => drawHedgeFront(ox, oy, 1));
  defineFrame(PROP_FRAMES.HEDGE_FRONT_2, 88, 0, 42, 60, (ox, oy) => drawHedgeFront(ox, oy, 2));
  defineFrame(PROP_FRAMES.HEDGE_CROWN_0, 132, 0, 42, 60, (ox, oy) => drawHedgeCrown(ox, oy, 0));
  defineFrame(PROP_FRAMES.HEDGE_CROWN_1, 176, 0, 42, 60, (ox, oy) => drawHedgeCrown(ox, oy, 1));
  defineFrame(PROP_FRAMES.HEDGE_CROWN_2, 220, 0, 42, 60, (ox, oy) => drawHedgeCrown(ox, oy, 2));

  // --- 3/4 MOSSY STONE GARDEN WALL (38x60) ---
  // Variant 0 & 1: continuous N-S vertical stone wall section (seamless mossy stone spine)
  // Variant 2: exposed north end-cap of stone wall with angled bevel top
  const drawStoneWall = (ox: number, oy: number, variant: number): void => {
    const isNorthCap = variant === 2;
    // Right-hand 3/4 vertical shaded masonry wall face
    px(ctx, ox + 29, oy + (isNorthCap ? 10 : 0), 7, isNorthCap ? 48 : 58, '#343c41');
    // Stagger the joints between the coping stones and the two courses below.
    const top = isNorthCap ? 8 : 0;
    px(ctx, ox + 4, oy + top, 26, 58 - top, '#383438');
    for (let sy = top; sy < 46; sy += 12) {
      const height = Math.min(12, 46 - sy);
      const split = 9 + (sy + 3 * variant) % 8;
      for (const [left, width] of [[4, split], [4 + split, 26 - split]] as const) {
        const x = ox + left, y = oy + sy;
        px(ctx, x, y + 1, width - 1, height - 2, '#655c55');
        px(ctx, x + 1, y + 1, width - 3, height - 3, left === 4 ? '#958a79' : '#847e71');
        px(ctx, x + 2, y, width - 5, 1, '#c6b396');
        px(ctx, x, y + 2, 1, height - 4, '#a69a87');
        px(ctx, x + 3, y + 3, 2, 1, '#746d61');
      }
      px(ctx, ox + 30, oy + sy + 3, 5, height - 1, '#514946');
      px(ctx, ox + 30, oy + sy + 3, 4, 1, '#756a5e');
    }
    for (let i = 0; i < 2; i++) {
      const x = ox + 5 + i * 13;
      px(ctx, x, oy + 46, 11, 10, '#594f4b');
      px(ctx, x, oy + 46, 10, 7, '#74685a');
      px(ctx, x + 1, oy + 46, 9, 1, '#a3937e');
    }
    // Creeping garden moss & draping ivy accents
    if (variant === 0) {
      drawLeafCluster(ctx, ox + 11, oy + 18, 6, 4, '#2f562c', '#4a7b3f', '#699e53');
      px(ctx, ox + 25, oy + 26, 5, 3, '#46743c');
      px(ctx, ox + 29, oy + 29, 4, 8, '#355c2f');
    } else if (variant === 1) {
      drawLeafCluster(ctx, ox + 21, oy + 28, 6, 4, '#2f562c', '#4a7b3f', '#699e53');
      px(ctx, ox + 9, oy + 38, 6, 3, '#4a7b3f');
    } else {
      drawLeafCluster(ctx, ox + 15, oy + 14, 7, 4, '#2f562c', '#4a7b3f', '#699e53');
      px(ctx, ox + 24, oy + 20, 5, 3, '#46743c');
    }
  };

  defineFrame(PROP_FRAMES.STONE_WALL_0, 266, 0, 38, 60, (ox, oy) => drawStoneWall(ox, oy, 0));
  defineFrame(PROP_FRAMES.STONE_WALL_1, 306, 0, 38, 60, (ox, oy) => drawStoneWall(ox, oy, 1));
  defineFrame(PROP_FRAMES.STONE_WALL_2, 346, 0, 38, 60, (ox, oy) => drawStoneWall(ox, oy, 2));

  // --- WARM WOODEN GARDEN POST LANTERN (32x60) ---
  defineFrame(PROP_FRAMES.LANTERN_POST, 388, 0, 32, 60, (ox, oy) => {
    // Base stone collar & timber post (3/4 shaded)
    px(ctx, ox + 11, oy + 50, 10, 6, '#5f686c');
    px(ctx, ox + 12, oy + 50, 8, 2, '#828c90');
    px(ctx, ox + 13, oy + 22, 6, 30, '#5a3d27');
    px(ctx, ox + 13, oy + 22, 2, 30, '#785437');
    px(ctx, ox + 17, oy + 22, 2, 30, '#3d2819');
    drawBark(ctx, ox + 13, oy + 25, 6, 25, true);
    px(ctx, ox + 11, oy + 54, 10, 2, '#343039');
    px(ctx, ox + 12, oy + 51, 3, 1, '#b0a387');
    px(ctx, ox + 12, oy + 47, 8, 3, '#302d32');
    px(ctx, ox + 13, oy + 47, 4, 1, '#a88657');
    // Cross-arm bracket
    px(ctx, ox + 11, oy + 22, 10, 3, '#4d3320');
    // Lantern iron housing & warm glowing glass panes
    px(ctx, ox + 10, oy + 10, 12, 13, '#2c3136');
    px(ctx, ox + 12, oy + 12, 8, 9, '#ffbf5e');
    px(ctx, ox + 13, oy + 13, 6, 7, '#ffe79e');
    px(ctx, ox + 15, oy + 15, 2, 3, '#fffdf0');
    // Mullion crossbars
    px(ctx, ox + 15, oy + 12, 1, 9, '#393f45');
    // Pitched little lantern roof cap
    px(ctx, ox + 8, oy + 9, 16, 2, '#2d3338');
    px(ctx, ox + 10, oy + 7, 12, 2, '#424b52');
    px(ctx, ox + 13, oy + 5, 6, 2, '#535e66');
    px(ctx, ox + 15, oy + 2, 2, 4, '#302831');
    px(ctx, ox + 15, oy + 2, 1, 2, '#dbad63');
    px(ctx, ox + 11, oy + 7, 5, 1, '#938572');
    px(ctx, ox + 9, oy + 10, 14, 1, '#b07839');
    px(ctx, ox + 10, oy + 12, 1, 8, '#86603f');
    px(ctx, ox + 12, oy + 12, 8, 1, '#df802e');
    px(ctx, ox + 16, oy + 15, 2, 4, '#fffcee');
    px(ctx, ox + 9, oy + 22, 14, 2, '#332934');
    px(ctx, ox + 10, oy + 22, 9, 1, '#bc814a');
    twig(ctx, ox + 10, oy + 24, 4, 5, '#32272a');
    twig(ctx, ox + 21, oy + 24, -4, 5, '#32272a');
  });

  // --- COZY COTTAGE GARDEN WINDOW BEHIND NORTHERN HEDGE (56x56) ---
  defineFrame(PROP_FRAMES.COTTAGE_WINDOW, 424, 0, 56, 56, (ox, oy) => {
    // Plaster & dark timber cottage gable peeking over hedge
    px(ctx, ox + 6, oy + 10, 44, 38, '#53473e');
    px(ctx, ox + 8, oy + 12, 40, 34, '#6e6053');
    // Roof eaves overhang
    px(ctx, ox + 2, oy + 4, 52, 8, '#3b2c25');
    px(ctx, ox + 4, oy + 2, 48, 4, '#543d32');
    px(ctx, ox + 2, oy + 11, 52, 2, '#241a16');
    for (let i = 0; i < 8; i++) {
      const x = ox + 4 + i * 6;
      px(ctx, x, oy + 3, 5, 5, i % 3 ? '#774435' : '#915039');
      px(ctx, x, oy + 3, 1, 4, '#b6714d');
      px(ctx, x + 1, oy + 8, 4, 1, '#402927');
    }
    for (const dx of [8, 41]) {
      px(ctx, ox + dx, oy + 17, 7, 22, '#402922');
      px(ctx, ox + dx + 1, oy + 18, 5, 20, '#875036');
      for (let i = 0; i < 5; i++) {
        px(ctx, ox + dx + 1, oy + 19 + i * 4, 5, 1, '#c27b4f');
        px(ctx, ox + dx + 1, oy + 21 + i * 4, 5, 1, '#542f25');
      }
    }
    // Wooden window frame & warm lit panes
    px(ctx, ox + 15, oy + 17, 26, 22, '#3d2a1d');
    px(ctx, ox + 17, oy + 19, 22, 18, '#f5b858');
    px(ctx, ox + 19, oy + 21, 18, 14, '#ffe194');
    px(ctx, ox + 22, oy + 23, 12, 8, '#fff4cf');
    // Window mullions
    px(ctx, ox + 27, oy + 19, 2, 18, '#4a3324');
    px(ctx, ox + 17, oy + 27, 22, 2, '#4a3324');
    // Window sill & little flower box
    px(ctx, ox + 13, oy + 38, 30, 3, '#5c3f2b');
    px(ctx, ox + 15, oy + 36, 26, 3, '#3c683a');
    px(ctx, ox + 18, oy + 35, 2, 2, '#e87872');
    px(ctx, ox + 27, oy + 34, 2, 2, '#f4e8b0');
    px(ctx, ox + 35, oy + 35, 2, 2, '#e87872');
    // Lower foliage fringe blending with hedge
    drawLeafCluster(ctx, ox + 14, oy + 48, 12, 7, '#1b3523', '#2d5635', '#427344');
    drawLeafCluster(ctx, ox + 42, oy + 48, 12, 7, '#1b3523', '#2d5635', '#427344');
    drawLeafCluster(ctx, ox + 28, oy + 50, 14, 6, '#183020', '#274c30', '#3a683e');
  });

  // --- TALL OVERHANGING 3/4 GARDEN TREES (96x110) ---
  const drawTree = (ox: number, oy: number, variant: number): void => {
    // Forked elder trunk with flared roots and a shaded side.
    for (let y = 52; y <= 102; y++) {
      const fork = Math.max(0, 81 - y);
      const root = Math.max(0, y - 92);
      if (root) px(ctx, ox + 40, oy + y, 15, 1, '#372322');
      for (const side of [-1, 1]) {
        const x = ox + 47 + Math.round(Math.sin(y / 6) * 2 + side * (.72 * fork + .9 * root));
        const w = Math.round(6 - fork * .1 + root * .12);
        px(ctx, x - w, oy + y, w * 2, 1, '#302020');
        px(ctx, x - w + 1, oy + y, w + 2, 1, '#68412d');
        px(ctx, x - w + 2, oy + y, 2, 1, '#ae7345');
        px(ctx, x + 1, oy + y, 1, 1, '#442821');
      }
    }
    drawBark(ctx, ox + 43, oy + 78, 9, 20, true);
    drawLeafCluster(ctx, ox + 40, oy + 97, 5, 3, '#343423', '#607335', '#879445');

    // Deep shaded under-canopy volume (gives strong 3/4 height!)
    const dark = variant === 0 ? '#183322' : '#1d3623';
    const mid = variant === 0 ? '#2b5535' : '#355f38';
    const bright = variant === 0 ? '#447a46' : '#538648';
    const hi = variant === 0 ? '#65a057' : '#78ad5a';

    drawLeafCluster(ctx, ox + 46, oy + 57, 34, 20, '#19251f', dark, mid);
    drawLeafCluster(ctx, ox + 26, oy + 52, 18, 15, dark, mid, bright);
    drawLeafCluster(ctx, ox + 70, oy + 53, 18, 15, dark, mid, bright);
    drawLeafCluster(ctx, ox + 48, oy + 44, 26, 20, dark, mid, bright);
    drawLeafCluster(ctx, ox + 31, oy + 32, 18, 15, mid, bright, hi);
    drawLeafCluster(ctx, ox + 64, oy + 34, 17, 14, mid, bright, hi);
    drawLeafCluster(ctx, ox + 48, oy + 22, 20, 14, mid, bright, hi);

    // Sunlit/moonlit fine 1px foliage leaf accents
    const crownDots: Array<[number, number]> = [
      [37, 14],
      [45, 11],
      [54, 13],
      [24, 25],
      [32, 22],
      [61, 24],
      [72, 34],
      [19, 40]
    ];
    for (const [dx, dy] of crownDots) {
      px(ctx, ox + dx, oy + dy, 3, 2, hi);
      px(ctx, ox + dx + 1, oy + dy - 1, 2, 1, '#8cc26c');
    }

    // Elderberry blossoms or little orchard apples
    if (variant === 0) {
      const blossoms: Array<[number, number]> = [
        [28, 42],
        [56, 36],
        [42, 28],
        [66, 48]
      ];
      for (const [bx, by] of blossoms) {
        px(ctx, ox + bx, oy + by, 3, 2, '#f0ebd0');
        px(ctx, ox + bx + 1, oy + by - 1, 2, 1, '#fffdf0');
      }
    } else {
      const apples: Array<[number, number]> = [
        [32, 46],
        [62, 42],
        [46, 34],
        [24, 38]
      ];
      for (const [ax, ay] of apples) {
        px(ctx, ox + ax, oy + ay, 3, 3, '#b84239');
        px(ctx, ox + ax, oy + ay, 1, 1, '#e87966');
      }
    }
  };

  defineFrame(PROP_FRAMES.TREE_ELDER, 0, 66, 96, 110, (ox, oy) => drawTree(ox, oy, 0));
  defineFrame(PROP_FRAMES.TREE_APPLE, 100, 66, 96, 110, (ox, oy) => {
    if (!drawSceneryProp(SCENERY_SPRITES.appleTree, ox + 48, oy + 103, 90)) drawTree(ox, oy, 1);
  });

  // --- NEUER TAGESUNTERSCHLUPF: TOTHOLZ- & LAUBHAUFEN (104x80) ---
  defineFrame(PROP_FRAMES.SHELTER_DEADWOOD_PILE, 200, 66, 104, 80, (ox, oy) => {
    // Deep leafy & mossy mound base
    drawEllipsePixels(ctx, ox + 52, oy + 52, 42, 22, '#5c361c');
    drawEllipsePixels(ctx, ox + 52, oy + 46, 38, 21, '#7d4a25');
    drawEllipsePixels(ctx, ox + 50, oy + 38, 32, 18, '#9e602e');
    weave(ctx, ox + 52, oy + 53, 40, 20);
    // Layered 3/4 deadwood logs stacked with visible bark & end-grain
    const drawStackedLog = (lx: number, ly: number, lw: number, lh: number): void => {
      px(ctx, ox + lx, oy + ly, lw, lh, '#563925');
      px(ctx, ox + lx, oy + ly, lw, 3, '#7b5539');
      px(ctx, ox + lx, oy + ly, lw, 1, '#946b4b');
      px(ctx, ox + lx, oy + ly + lh - 2, lw, 2, '#382417');
      drawBark(ctx, ox + lx, oy + ly, lw, lh);
      drawEllipsePixels(ctx, ox + lx + lw, oy + ly + lh / 2, 3, lh / 2, '#b08b61');
      drawEllipsePixels(ctx, ox + lx + lw, oy + ly + lh / 2, 1, Math.max(1, lh / 2 - 2), '#88623f');
    };
    drawStackedLog(14, 34, 46, 9);
    drawStackedLog(36, 26, 48, 9);
    drawStackedLog(24, 18, 42, 8);
    drawStackedLog(46, 36, 38, 8);
    // Velvety moss cushions & little bracket fungi on deadwood
    drawLeafCluster(ctx, ox + 36, oy + 18, 10, 5, '#31572e', '#4c7e41', '#6ba055');
    drawLeafCluster(ctx, ox + 64, oy + 24, 9, 5, '#31572e', '#4c7e41', '#6ba055');
    px(ctx, ox + 22, oy + 39, 6, 3, '#dfa95b');
    px(ctx, ox + 23, oy + 38, 4, 2, '#f5cf86');
    // Rich blanket of fallen golden oak & copper beech leaves
    const leaves: Array<[number, number, string]> = [
      [14, 52, '#c87f35'],
      [22, 46, '#df9c46'],
      [72, 45, '#c87f35'],
      [80, 54, '#a65c29'],
      [26, 58, '#b86c2f'],
      [70, 60, '#df9c46'],
      [48, 30, '#d89440'],
      [58, 35, '#b86c2f'],
      [18, 59, '#8c4a22'],
      [34, 42, '#cc8438'],
      [68, 52, '#a65c29']
    ];
    for (const [lx, ly, c] of leaves) {
      px(ctx, ox + lx, oy + ly, 6, 3, c);
      px(ctx, ox + lx + 1, oy + ly - 1, 4, 1, c);
      px(ctx, ox + lx + 1, oy + ly + 3, 4, 1, 'rgba(20, 12, 8, 0.45)');
    }
    // Cozy arched entrance hollow with timber lintel & warm dry leaf threshold
    drawEllipsePixels(ctx, ox + 52, oy + 60, 15, 11, '#26170f');
    drawEllipsePixels(ctx, ox + 52, oy + 61, 11, 8, '#130b07');
    px(ctx, ox + 39, oy + 66, 26, 4, '#c79953');
    px(ctx, ox + 43, oy + 67, 18, 2, '#e8c47a');
  });

  // --- GEBURTSNEST (80x64) ---
  defineFrame(PROP_FRAMES.SHELTER_BIRTH_NEST, 308, 66, 80, 64, (ox, oy) => {
    // Outer woven 3/4 twig & leaf bowl with visible raised rim
    drawEllipsePixels(ctx, ox + 40, oy + 42, 31, 17, '#58371e');
    drawEllipsePixels(ctx, ox + 40, oy + 38, 29, 15, '#7c4e2a');
    drawEllipsePixels(ctx, ox + 40, oy + 35, 25, 12, '#a46a34');
    // Woven twig highlights around upper rim
    drawEllipsePixels(ctx, ox + 40, oy + 34, 22, 10, '#bd803f');
    weave(ctx, ox + 40, oy + 42, 30, 16);
    // Deep cozy interior depression
    drawEllipsePixels(ctx, ox + 40, oy + 36, 15, 8, '#2d1c11');
    drawEllipsePixels(ctx, ox + 40, oy + 37, 12, 6, '#40291a');
    // Soft dry straw & moss bedding
    px(ctx, ox + 32, oy + 36, 6, 2, '#d1af6e');
    px(ctx, ox + 41, oy + 38, 7, 2, '#bd9757');
    px(ctx, ox + 36, oy + 39, 5, 1, '#e3c888');
    // Tucked-in autumn leaves & protective moss edges
    const rimLeaves: Array<[number, number, string]> = [
      [14, 36, '#cb8238'],
      [21, 26, '#a35929'],
      [37, 21, '#df9e48'],
      [52, 25, '#bc7031'],
      [59, 36, '#cb8238'],
      [49, 46, '#924e25'],
      [25, 45, '#bc7031'],
      [17, 30, '#4c7b40'],
      [56, 30, '#4c7b40']
    ];
    for (const [lx, ly, c] of rimLeaves) {
      px(ctx, ox + lx, oy + ly, 5, 3, c);
      px(ctx, ox + lx + 1, oy + ly - 1, 3, 1, c);
    }
  });

  // --- FALLEN DEADWOOD LOGS (72x42 & 40x74) ---
  defineFrame(PROP_FRAMES.FALLEN_LOG_H, 392, 66, 72, 42, (ox, oy) => {
    // 3/4 Cylindrical deadwood trunk with top highlight & shadowed belly
    px(ctx, ox + 6, oy + 14, 58, 20, '#543824');
    px(ctx, ox + 6, oy + 12, 58, 6, '#755135');
    px(ctx, ox + 6, oy + 13, 58, 2, '#916948');
    px(ctx, ox + 6, oy + 28, 58, 6, '#342215');
    drawBark(ctx, ox + 6, oy + 12, 58, 21);
    // Broken hollow left & pale wood cut rings right
    drawEllipsePixels(ctx, ox + 64, oy + 23, 5, 9, '#b08b61');
    drawEllipsePixels(ctx, ox + 64, oy + 23, 3, 6, '#8d6641');
    drawEllipsePixels(ctx, ox + 64, oy + 23, 1, 2, '#6d4c2f');
    drawEllipsePixels(ctx, ox + 6, oy + 23, 4, 8, '#2b1b11');
    // Lush moss & orange polypore mushrooms
    drawLeafCluster(ctx, ox + 24, oy + 12, 9, 4, '#325a2f', '#4e8041', '#6ea356');
    drawLeafCluster(ctx, ox + 46, oy + 13, 7, 3, '#325a2f', '#4e8041', '#6ea356');
    px(ctx, ox + 36, oy + 26, 6, 3, '#d9a455');
    px(ctx, ox + 37, oy + 25, 4, 2, '#f2cc82');
    px(ctx, ox + 41, oy + 29, 4, 2, '#c78c40');
  });

  defineFrame(PROP_FRAMES.FALLEN_LOG_V, 468, 66, 40, 74, (ox, oy) => {
    px(ctx, ox + 10, oy + 10, 20, 56, '#543824');
    px(ctx, ox + 11, oy + 10, 7, 56, '#755135');
    px(ctx, ox + 12, oy + 10, 3, 56, '#8c6443');
    px(ctx, ox + 24, oy + 10, 6, 56, '#362316');
    drawBark(ctx, ox + 10, oy + 10, 20, 56, true);
    drawEllipsePixels(ctx, ox + 20, oy + 11, 10, 5, '#b08b61');
    drawEllipsePixels(ctx, ox + 20, oy + 11, 6, 3, '#8d6641');
    drawLeafCluster(ctx, ox + 16, oy + 30, 7, 5, '#325a2f', '#4e8041', '#6ea356');
    px(ctx, ox + 23, oy + 46, 6, 4, '#dfa95b');
    px(ctx, ox + 24, oy + 45, 4, 2, '#f5cf86');
  });

  // --- 3 BOTANICAL WALKABLE COVER SHRUBS (48x48 each) ---
  // Species 1: Wild Woodland Fern Clump
  defineFrame(PROP_FRAMES.COVER_FERN, 0, 182, 48, 48, (ox, oy) => {
    drawEllipsePixels(ctx, ox + 24, oy + 39, 10, 3, '#1a3822');
    for (const reach of [-17, 15, -7, 5, -20, 20, -12, 10, -16, 14, -8, 6]) {
      const rise = Math.abs(reach) % 2 ? 29 - Math.floor(Math.abs(reach) * .75) : 5 + Math.abs(reach) % 9;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = ox + 24 + Math.round(reach * t);
        const y = oy + 40 - Math.round(rise * t + 9 * Math.sin(t * Math.PI));
        px(ctx, x, y, 2, 2, '#1b3523');
        px(ctx, x, y, 1, 1, '#a0b853');
        if (i % 3 || i < 6) continue;
        for (const side of [-1, 1]) {
          const len = side * Math.round(6 - 4 * t);
          twig(ctx, x, y + 1, len, -2, '#193d2a');
          twig(ctx, x, y, len, -2, t < .55 ? '#47743b' : '#80a644');
          px(ctx, x + len, y - 3, 1, 1, '#afc961');
        }
      }
    }
  });

  // Species 2: Flowering Wild Bramble / Dog-Rose Bush
  defineFrame(PROP_FRAMES.COVER_BRAMBLE, 52, 182, 48, 48, (ox, oy) => {
    if (drawSceneryProp(SCENERY_SPRITES.brambleBush, ox + 24, oy + 43, 46)) return;
    px(ctx, ox + 14, oy + 36, 20, 7, '#1c3322');
    drawLeafCluster(ctx, ox + 14, oy + 31, 11, 9, '#22472b', '#33693b', '#4d884b');
    drawLeafCluster(ctx, ox + 34, oy + 31, 11, 9, '#204329', '#306338', '#498248');
    drawLeafCluster(ctx, ox + 24, oy + 23, 14, 11, '#275030', '#3d7643', '#5ca055');
    drawLeafCluster(ctx, ox + 24, oy + 16, 10, 7, '#346a3c', '#4e8c4d', '#71b062');
    // Soft dog-rose blossoms making walkable cover unmistakably inviting
    const roses: Array<[number, number]> = [
      [15, 25],
      [31, 22],
      [23, 31],
      [26, 15]
    ];
    for (const [rx, ry] of roses) {
      px(ctx, ox + rx - 1, oy + ry, 3, 2, '#f4c7d6');
      px(ctx, ox + rx, oy + ry - 1, 1, 3, '#f4c7d6');
      px(ctx, ox + rx, oy + ry, 1, 1, '#f4d36a');
    }
  });

  // Species 3: Leafy Young Hazel / Forget-Me-Not Undergrowth
  defineFrame(PROP_FRAMES.COVER_HAZEL, 104, 182, 48, 48, (ox, oy) => {
    px(ctx, ox + 16, oy + 37, 16, 6, '#1a3322');
    drawLeafCluster(ctx, ox + 15, oy + 29, 11, 10, '#234c2e', '#387040', '#549150');
    drawLeafCluster(ctx, ox + 33, oy + 30, 11, 9, '#21482b', '#346a3d', '#4e8a4c');
    drawLeafCluster(ctx, ox + 24, oy + 21, 13, 10, '#295734', '#437f48', '#64a65a');
    // Tiny sky-blue woodland blossoms
    const blues: Array<[number, number]> = [
      [17, 22],
      [30, 27],
      [22, 32],
      [27, 17]
    ];
    for (const [bx, by] of blues) {
      px(ctx, ox + bx, oy + by, 2, 2, '#99c4f2');
      px(ctx, ox + bx, oy + by, 1, 1, '#e8f3ff');
    }
  });

  // --- 3/4 TREE STUMP (40x48) ---
  defineFrame(PROP_FRAMES.TREE_STUMP, 156, 182, 40, 48, (ox, oy) => {
    // Flared 3/4 roots
    px(ctx, ox + 5, oy + 33, 7, 10, '#4f3321');
    px(ctx, ox + 6, oy + 33, 3, 8, '#6e4b32');
    px(ctx, ox + 28, oy + 33, 7, 10, '#3a2417');
    // Cylindrical bark trunk
    px(ctx, ox + 9, oy + 17, 22, 26, '#5c3d28');
    px(ctx, ox + 10, oy + 17, 7, 25, '#785438');
    px(ctx, ox + 25, oy + 17, 6, 25, '#3b2518');
    px(ctx, ox + 18, oy + 23, 1, 14, '#3a2517');
    drawBark(ctx, ox + 9, oy + 21, 22, 21, true);
    // 3/4 Top pale-wood plane with growth rings
    drawEllipsePixels(ctx, ox + 20, oy + 17, 12, 6, '#bc9568');
    drawEllipsePixels(ctx, ox + 20, oy + 17, 9, 4, '#9b744b');
    drawEllipsePixels(ctx, ox + 20, oy + 17, 5, 2, '#cfa87b');
    // Moss patch & little woodland mushrooms
    drawLeafCluster(ctx, ox + 28, oy + 22, 4, 3, '#335c30', '#4f8243', '#6da357');
    px(ctx, ox + 8, oy + 36, 2, 5, '#ede0c7');
    px(ctx, ox + 6, oy + 34, 6, 3, '#d47c3e');
    px(ctx, ox + 7, oy + 34, 3, 1, '#f0a665');
    px(ctx, ox + 13, oy + 38, 2, 3, '#ede0c7');
    px(ctx, ox + 12, oy + 37, 4, 2, '#c76d34');
  });

  // --- 2 FACETED 3/4 MOSSY GARDEN ROCKS (40x40 each) ---
  function rock(cx: number, bottom: number, radius: number, height: number): void {
    for (let i = 0; i < height; i++) {
      const t = i / height;
      const bevel = Math.max(0, .35 - t, (t - .76) * 1.8);
      const left = cx - radius + Math.floor(radius * bevel * 1.5);
      const right = cx + radius - Math.floor(radius * bevel * 2);
      const y = bottom - height + i;
      px(ctx, left, y, right - left, 1, '#333038');
      if (i === 0 || i === height - 1) continue;
      const ridge = Math.floor(radius * (.29 + .32 * t));
      px(ctx, left + 1, y, right - left - 2, 1, t > .72 ? '#49454a' : '#655e5b');
      px(ctx, left + 1, y, Math.max(1, right - left - ridge - 2), 1,
        t < .32 ? '#afa692' : t < .62 ? '#887e71' : '#686364');
      if (t < .45) px(ctx, left + 1, y, i === 1 ? radius : 2, 1, '#d4c3a2');
    }
  }

  defineFrame(PROP_FRAMES.MOSS_ROCK_0, 200, 182, 40, 40, (ox, oy) => {
    rock(ox + 20, oy + 35, 15, 23);
    drawLeafCluster(ctx, ox + 25, oy + 16, 7, 4, '#325a2f', '#4e8041', '#6fa456');
    px(ctx, ox + 28, oy + 20, 3, 4, '#416d38');
  });

  defineFrame(PROP_FRAMES.MOSS_ROCK_1, 244, 182, 40, 40, (ox, oy) => {
    rock(ox + 15, oy + 34, 11, 18);
    rock(ox + 27, oy + 36, 9, 13);
    drawLeafCluster(ctx, ox + 15, oy + 18, 6, 3, '#335c30', '#518544', '#72a85a');
  });

  // --- TALL GRASS TUFTS (28x28) ---
  const drawTuft = (ox: number, oy: number, variant: number): void => {
    const blades: Array<[number, number, number, string]> =
      variant === 0
        ? [
            [8, 12, 12, '#356338'],
            [10, 9, 15, '#4b8046'],
            [13, 7, 17, '#649e54'],
            [16, 10, 14, '#427340'],
            [19, 13, 11, '#315934']
          ]
        : [
            [7, 13, 11, '#335d36'],
            [11, 8, 16, '#528a4b'],
            [14, 10, 14, '#3d6d3d'],
            [17, 7, 17, '#68a357'],
            [21, 12, 12, '#356338']
          ];
    for (const [bx, by, bh, c] of blades) {
      for (let i = 0; i < bh; i++) {
        const t = i / bh;
        const x = ox + 14 + (bx - 14) * (.45 + t * t);
        const y = oy + by + bh - i;
        px(ctx, x, y, 2, 1, '#203922');
        px(ctx, x, y, 1, 1, t > .8 ? '#a7be59' : c);
      }
    }
    if (variant === 1) {
      px(ctx, ox + 13, oy + 11, 2, 2, '#f5efd6');
    }
  };
  defineFrame(PROP_FRAMES.GRASS_TUFT_0, 288, 182, 28, 28, (ox, oy) => drawTuft(ox, oy, 0));
  defineFrame(PROP_FRAMES.GRASS_TUFT_1, 320, 182, 28, 28, (ox, oy) => drawTuft(ox, oy, 1));

  // --- HEDGE CORRIDOR TWIG ARCH POSTS (32x44) ---
  const drawArch = (ox: number, oy: number, variant: number): void => {
    px(ctx, ox + 12, oy + 12, 7, 28, '#543824');
    px(ctx, ox + 13, oy + 12, 3, 28, '#755136');
    px(ctx, ox + 17, oy + 12, 2, 28, '#382417');
    // Arching leafy twig overhang signaling the hedgehog tunnel!
    const dir = variant === 0 ? 1 : -1;
    px(ctx, ox + 14 + dir * 2, oy + 10, 10, 3, '#63432b');
    drawLeafCluster(ctx, ox + 16 + dir * 3, oy + 9, 8, 5, '#274d30', '#3f7342', '#5f9a53');
    px(ctx, ox + 9, oy + 36, 5, 3, '#c87e36');
    px(ctx, ox + 18, oy + 37, 5, 3, '#a45929');
  };
  defineFrame(PROP_FRAMES.HEDGE_ARCH_0, 352, 182, 32, 44, (ox, oy) => drawArch(ox, oy, 0));
  defineFrame(PROP_FRAMES.HEDGE_ARCH_1, 388, 182, 32, 44, (ox, oy) => drawArch(ox, oy, 1));
  return drawings;
}

function generateUiIconsAtlas(scene: Phaser.Scene): void {
  createCanvasTexture(scene, ATLAS_KEYS.UI, 192, 16, (ctx, tex) => {
    const icon = (idx: number, key: UiFrameKey, draw: (ox: number, oy: number) => void): void => {
      const x = idx * 16 + 2;
      const y = 2;
      draw(x, y);
      tex.add(key, 0, x, y, 12, 12);
    };

    // 0: Energy leaf-bolt icon
    icon(0, UI_FRAMES.ENERGY, (ox, oy) => {
      px(ctx, ox + 5, oy + 1, 4, 2, '#9ce878');
      px(ctx, ox + 3, oy + 3, 6, 3, '#72c95b');
      px(ctx, ox + 2, oy + 6, 5, 3, '#54a846');
      px(ctx, ox + 6, oy + 5, 4, 2, '#d8f79e');
      px(ctx, ox + 4, oy + 8, 4, 3, '#9ce878');
      px(ctx, ox + 3, oy + 10, 2, 1, '#f4ffd6');
    });

    // 1: Fat reserves golden acorn icon
    icon(1, UI_FRAMES.FAT, (ox, oy) => {
      px(ctx, ox + 5, oy + 1, 2, 2, '#7d5230');
      px(ctx, ox + 2, oy + 3, 8, 3, '#8c5a32');
      px(ctx, ox + 3, oy + 3, 6, 1, '#b37b47');
      px(ctx, ox + 3, oy + 6, 6, 4, '#e0a943');
      px(ctx, ox + 4, oy + 6, 3, 2, '#f8d87a');
      px(ctx, ox + 5, oy + 10, 2, 1, '#c4892d');
    });

    // 2: Dusk setting sun
    icon(2, UI_FRAMES.DUSK, (ox, oy) => {
      px(ctx, ox + 4, oy + 3, 4, 4, '#f5a956');
      px(ctx, ox + 3, oy + 5, 6, 3, '#f7c873');
      px(ctx, ox + 1, oy + 8, 10, 2, '#4a6478');
      px(ctx, ox + 3, oy + 10, 6, 1, '#2f4556');
    });

    // 3: Night crescent moon
    icon(3, UI_FRAMES.MOON, (ox, oy) => {
      px(ctx, ox + 4, oy + 1, 4, 2, '#f5e8ad');
      px(ctx, ox + 2, oy + 3, 3, 6, '#f5e8ad');
      px(ctx, ox + 4, oy + 9, 4, 2, '#f5e8ad');
      px(ctx, ox + 8, oy + 2, 2, 2, '#b9ccf0');
      px(ctx, ox + 9, oy + 7, 1, 1, '#e8effc');
    });

    // 4: Dawn lavender-gold horizon
    icon(4, UI_FRAMES.DAWN, (ox, oy) => {
      px(ctx, ox + 4, oy + 4, 4, 4, '#f29ea6');
      px(ctx, ox + 3, oy + 6, 6, 2, '#fbd29c');
      px(ctx, ox + 1, oy + 8, 10, 2, '#6c5a7a');
    });

    // 5: Sunrise warning bright sun
    icon(5, UI_FRAMES.SUN_WARN, (ox, oy) => {
      px(ctx, ox + 5, oy + 0, 2, 2, '#ffd45c');
      px(ctx, ox + 5, oy + 10, 2, 2, '#ffd45c');
      px(ctx, ox + 0, oy + 5, 2, 2, '#ffd45c');
      px(ctx, ox + 10, oy + 5, 2, 2, '#ffd45c');
      px(ctx, ox + 3, oy + 3, 6, 6, '#ff9843');
      px(ctx, ox + 4, oy + 4, 4, 4, '#ffe788');
    });

    // 6: Cover bush icon
    icon(6, UI_FRAMES.COVER, (ox, oy) => {
      px(ctx, ox + 2, oy + 5, 8, 5, '#3b7843');
      px(ctx, ox + 4, oy + 3, 4, 4, '#62a85a');
      px(ctx, ox + 1, oy + 7, 10, 3, '#2b5933');
      px(ctx, ox + 5, oy + 4, 2, 1, '#9be082');
    });

    // 7: Sniff scent swirl icon
    icon(7, UI_FRAMES.SNIFF, (ox, oy) => {
      px(ctx, ox + 2, oy + 7, 3, 3, '#f7e199');
      px(ctx, ox + 5, oy + 5, 3, 2, '#f7e199');
      px(ctx, ox + 7, oy + 2, 3, 2, '#ffeeb8');
      px(ctx, ox + 9, oy + 6, 2, 2, '#f7e199');
    });

    // 8: Exhausted warning icon
    icon(8, UI_FRAMES.EXHAUSTED, (ox, oy) => {
      px(ctx, ox + 5, oy + 1, 2, 6, '#ff8066');
      px(ctx, ox + 5, oy + 9, 2, 2, '#ff8066');
    });

    // 9: Field journal / notes icon
    icon(9, UI_FRAMES.NOTES, (ox, oy) => {
      px(ctx, ox + 2, oy + 1, 8, 10, '#c8a974');
      px(ctx, ox + 3, oy + 2, 6, 8, '#efe3c2');
      px(ctx, ox + 2, oy + 1, 2, 10, '#785233');
      px(ctx, ox + 5, oy + 4, 3, 1, '#58784e');
      px(ctx, ox + 5, oy + 6, 3, 1, '#7a6c55');
      px(ctx, ox + 5, oy + 8, 2, 1, '#7a6c55');
    });

    // 10: Pause bars icon
    icon(10, UI_FRAMES.PAUSE, (ox, oy) => {
      px(ctx, ox + 2, oy + 2, 3, 8, '#e8f0df');
      px(ctx, ox + 7, oy + 2, 3, 8, '#e8f0df');
    });
  });
}

/**
 * 8-Directional Young European Hedgehog Spritesheet (48x48, 8 rows x 4 walk frames).
 * Row order: 0=s, 1=sw, 2=w, 3=nw, 4=n, 5=ne, 6=e, 7=se.
 * Refined juvenile proportions (~26x20 silhouette) at uniform 1px native pixel granularity.
 */
function generateHedgehogSpriteSheet(scene: Phaser.Scene): void {
  const meta = SPRITESHEET_REGISTRY.HEDGEHOG;
  const fw = meta.frameWidth;
  const fh = meta.frameHeight;

  const tex = createCanvasTexture(
    scene,
    meta.key,
    fw * meta.cols,
    fh * meta.rows,
    (ctx) => {
      const drawSpineDome = (
        cx: number,
        cy: number,
        rx: number,
        ry: number,
        tiltDir: number
      ): void => {
        // Dark umber base contour + warm chestnut mid-mantle
        drawEllipsePixels(ctx, cx, cy, rx, ry, '#2f2016');
        drawEllipsePixels(ctx, cx, cy - 1, rx - 1, ry - 1, '#4f3624');
        drawEllipsePixels(ctx, cx - tiltDir, cy - 2, Math.max(4, rx - 3), Math.max(3, ry - 3), '#694931');
        // Organic curved spine streaks catching moonlight (zero waffle grid!)
        const bands = [
          { dy: -ry + 3, step: 3.4, c: '#dfcca7' },
          { dy: -ry + 6, step: 3.1, c: '#c7b08a' },
          { dy: -ry + 9, step: 3.3, c: '#a88c68' },
          { dy: -ry + 12, step: 3.5, c: '#866b4e' }
        ];
        bands.forEach((band, bIdx) => {
          const offset = (bIdx % 2) * 1.5;
          for (let sx = -rx + 2 + offset; sx <= rx - 2; sx += band.step) {
            const nx = sx / (rx - 0.5);
            const ny = (band.dy + 1) / (ry - 0.5);
            if (nx * nx + ny * ny <= 0.88) {
              const qx = Math.round(cx + sx);
              const qy = Math.round(cy + band.dy);
              px(ctx, qx, qy, 2, 1, band.c);
              px(ctx, qx + tiltDir, qy + 1, 2, 1, '#312116');
            }
          }
        });
      };

      const drawFrame = (row: number, col: number): void => {
        const ox = col * fw;
        const oy = row * fh;
        const bob = col % 2 === 1 ? -1 : 0;
        const stride = col === 1 ? 2 : col === 3 ? -2 : 0;
        const cx = ox + 24;
        const groundY = oy + 39;

        // Ground-contact elliptical shadow anchored directly at foot line
        drawEllipsePixels(ctx, cx, groundY + 1, 11, 3.5, 'rgba(9, 15, 12, 0.48)');

        if (row === 6 || row === 2) {
          // Pure side profile: 6=east (+1), 2=west (-1)
          const dir = row === 6 ? 1 : -1;
          const cy = oy + 29 + bob;
          // Paws
          px(ctx, cx - dir * (5 + stride) - 2, groundY - 2, 4, 3, '#33241d');
          px(ctx, cx + dir * (4 - stride) - 2, groundY - 2, 4, 3, '#443228');
          // Soft beige belly
          drawEllipsePixels(ctx, cx + dir * 2, cy + 4, 10, 6, '#ab8a68');
          drawEllipsePixels(ctx, cx + dir * 3, cy + 5, 8, 4, '#c7a784');
          // Layered spines
          drawSpineDome(cx - dir * 2, cy - 1, 10, 8, -dir);
          // Tapered furry face & dark snout
          drawEllipsePixels(ctx, cx + dir * 7, cy + 2, 5, 4, '#be9d7a');
          drawEllipsePixels(ctx, cx + dir * 10, cy + 3, 4, 3, '#d4b693');
          px(ctx, cx + dir * 13 - (dir < 0 ? 2 : 0), cy + 2, 2, 2, '#1d1410');
          // Small rounded ear & dark eye with glint
          px(ctx, cx + dir * 4 - 1, cy - 3, 3, 3, '#88694e');
          px(ctx, cx + dir * 4, cy - 2, 1, 1, '#583f2f');
          const ex = cx + dir * 8 - (dir < 0 ? 1 : 0);
          px(ctx, ex, cy, 2, 2, '#150f0c');
          px(ctx, ex + (dir > 0 ? 1 : 0), cy, 1, 1, '#fff9ec');
        } else if (row === 7 || row === 1) {
          // 3/4 Front-Diagonal: 7=SE (+1), 1=SW (-1) — iconic top-down adventure silhouette!
          const dir = row === 7 ? 1 : -1;
          const cy = oy + 29 + bob;
          // Alternating tiny paws
          px(ctx, cx - dir * (4 + stride) - 1, groundY - 2, 3, 3, '#33241d');
          px(ctx, cx + dir * (4 - stride) - 1, groundY - 2, 3, 3, '#423027');
          // Spiky rounded mantle angled slightly behind
          drawSpineDome(cx - dir * 2, cy - 2, 10, 8, -dir);
          // Warm cheek & tapered forward-angled snout
          drawEllipsePixels(ctx, cx + dir * 5, cy + 3, 6, 5, '#be9d7a');
          drawEllipsePixels(ctx, cx + dir * 6, cy + 4, 5, 4, '#d4b693');
          // Rounded ears
          px(ctx, cx - dir * 1 - 1, cy - 2, 3, 3, '#8a6b50');
          px(ctx, cx + dir * 7 - 1, cy - 1, 2, 2, '#8a6b50');
          // Eyes (near eye prominent, far eye subtle)
          const nearEyeX = cx + dir * 4 - (dir < 0 ? 1 : 0);
          const farEyeX = cx + dir * 8 - (dir < 0 ? 1 : 0);
          px(ctx, nearEyeX, cy + 2, 2, 2, '#150f0c');
          px(ctx, nearEyeX, cy + 2, 1, 1, '#fff9ec');
          px(ctx, farEyeX, cy + 2, 2, 2, '#1c1410');
          // Dark nose tip pointing SE / SW
          px(ctx, cx + dir * 8 - (dir < 0 ? 1 : 0), cy + 5, 3, 2, '#1d1410');
        } else if (row === 5 || row === 3) {
          // 3/4 Back-Diagonal: 5=NE (+1), 3=NW (-1)
          const dir = row === 5 ? 1 : -1;
          const cy = oy + 29 + bob;
          px(ctx, cx - dir * (4 + stride) - 1, groundY - 2, 3, 3, '#33241d');
          px(ctx, cx + dir * (3 - stride) - 1, groundY - 2, 3, 3, '#423027');
          // Little face/snout peeking diagonally forward-up
          drawEllipsePixels(ctx, cx + dir * 8, cy - 2, 4, 3, '#c7a784');
          px(ctx, cx + dir * 11 - (dir < 0 ? 2 : 0), cy - 3, 2, 2, '#1d1410');
          px(ctx, cx + dir * 5 - 1, cy - 5, 3, 3, '#88694e');
          // Full angled spiky back
          drawSpineDome(cx - dir * 1, cy, 10, 8, -dir);
        } else if (row === 0) {
          // Pure Front (0=south)
          const cy = oy + 28 + bob;
          px(ctx, cx - 7, groundY - 2 + (stride > 0 ? -1 : 0), 4, 3, '#33241d');
          px(ctx, cx + 3, groundY - 2 + (stride < 0 ? -1 : 0), 4, 3, '#33241d');
          drawSpineDome(cx, cy - 3, 11, 8, 0);
          drawEllipsePixels(ctx, cx, cy + 3, 7, 6, '#be9d7a');
          drawEllipsePixels(ctx, cx, cy + 5, 6, 4, '#d4b693');
          px(ctx, cx - 8, cy, 3, 3, '#8a6b50');
          px(ctx, cx + 5, cy, 3, 3, '#8a6b50');
          px(ctx, cx - 5, cy + 2, 2, 2, '#150f0c');
          px(ctx, cx - 4, cy + 2, 1, 1, '#fff9ec');
          px(ctx, cx + 3, cy + 2, 2, 2, '#150f0c');
          px(ctx, cx + 4, cy + 2, 1, 1, '#fff9ec');
          px(ctx, cx - 1, cy + 6, 3, 2, '#1d1410');
        } else {
          // Pure Back (4=north)
          const cy = oy + 28 + bob;
          px(ctx, cx - 6, groundY - 2 + (stride > 0 ? -1 : 0), 4, 3, '#33241d');
          px(ctx, cx + 2, groundY - 2 + (stride < 0 ? -1 : 0), 4, 3, '#33241d');
          px(ctx, cx - 8, cy - 5, 3, 3, '#8a6b50');
          px(ctx, cx + 5, cy - 5, 3, 3, '#8a6b50');
          drawSpineDome(cx, cy, 11, 9, 0);
          px(ctx, cx - 2, cy + 8, 4, 2, '#5a3f2d');
        }
      };

      for (let row = 0; row < meta.rows; row++) {
        for (let col = 0; col < meta.cols; col++) {
          drawFrame(row, col);
        }
      }
    }
  );

  sliceGridFrames(tex, fw, fh, meta.cols, meta.rows);
}

function generateFoxSpriteSheet(scene: Phaser.Scene): void {
  const meta = SPRITESHEET_REGISTRY.FOX;
  const fw = meta.frameWidth;
  const fh = meta.frameHeight;

  const tex = createCanvasTexture(scene, meta.key, fw * meta.cols, fh * meta.rows, (ctx) => {
    const drawFrame = (row: number, col: number): void => {
      const ox = col * fw;
      const oy = row * fh;
      const bob = col % 2 === 1 ? -1 : 0;
      const stride = col === 1 ? 4 : col === 3 ? -4 : 0;

      drawEllipsePixels(ctx, ox + 32, oy + 42, 19, 4.5, 'rgba(9, 14, 12, 0.45)');

      if (row === 2 || row === 3) {
        const dir = row === 2 ? 1 : -1;
        const cx = ox + 32;
        const cy = oy + 24 + bob;

        // Bushy white-tipped brush tail
        const tailX = cx - dir * 18;
        const tailSway = col % 2 === 0 ? 0 : -2;
        drawEllipsePixels(ctx, tailX, cy + 2 + tailSway, 10, 5, '#9f3e19');
        drawEllipsePixels(ctx, tailX - dir * 2, cy + 1 + tailSway, 7, 4, '#d9692f');
        drawEllipsePixels(ctx, tailX - dir * 7, cy + 2 + tailSway, 4, 3, '#f3ebd8');

        // Dark-socked slender legs
        px(ctx, cx - dir * (9 - stride) - 2, oy + 31, 3, 11, '#241915');
        px(ctx, cx - dir * (4 + stride) - 2, oy + 32, 3, 10, '#362620');
        px(ctx, cx + dir * (6 + stride) - 2, oy + 31, 3, 11, '#241915');
        px(ctx, cx + dir * (11 - stride) - 2, oy + 32, 3, 10, '#362620');

        // Shaded russet torso & dorsal highlight
        drawEllipsePixels(ctx, cx, cy + 2, 15, 8, '#9e3e19');
        drawEllipsePixels(ctx, cx, cy, 14, 6, '#d6642b');
        drawEllipsePixels(ctx, cx + dir * 2, cy - 2, 10, 3.5, '#ea8645');
        drawEllipsePixels(ctx, cx + dir * 11, cy + 4, 5, 5, '#f0e3c9');

        // Alert head & tapered muzzle
        const hx = cx + dir * 15;
        const hy = cy - 6;
        drawEllipsePixels(ctx, hx, hy, 7.5, 5.5, '#d6642b');
        drawEllipsePixels(ctx, hx + dir * 6, hy + 2, 5, 3, '#e88240');
        px(ctx, hx + dir * 4 - (dir < 0 ? 6 : 0), hy + 3, 6, 3, '#f0e3c9');
        px(ctx, hx + dir * 10 - (dir < 0 ? 2 : 0), hy + 1, 2, 2, '#1a120f');
        // Dark-tipped alert ears
        px(ctx, hx - dir * 3 - 2, hy - 10, 4, 6, '#b5491e');
        px(ctx, hx - dir * 3 - 2, hy - 11, 4, 3, '#231814');
        px(ctx, hx + dir * 2 - 2, hy - 9, 4, 5, '#d6642b');
        px(ctx, hx + dir * 2 - 2, hy - 10, 4, 2, '#231814');
        // Keen amber eye
        const ex = hx + dir * 3 - (dir < 0 ? 2 : 0);
        px(ctx, ex, hy - 2, 2, 2, '#18110e');
        px(ctx, ex + (dir > 0 ? 1 : 0), hy - 2, 1, 1, '#f7d87c');
      } else if (row === 0) {
        const cx = ox + 32;
        const cy = oy + 23 + bob;
        drawEllipsePixels(ctx, cx + 11, cy + 5, 7, 5, '#d6642b');
        drawEllipsePixels(ctx, cx + 15, cy + 5, 4, 3, '#f3ebd8');
        px(ctx, cx - 7, oy + 31 + (stride > 0 ? -1 : 1), 3, 11, '#241915');
        px(ctx, cx + 4, oy + 31 + (stride < 0 ? -1 : 1), 3, 11, '#241915');
        drawEllipsePixels(ctx, cx, cy + 4, 11, 9, '#bd4f20');
        drawEllipsePixels(ctx, cx, cy + 6, 7, 6, '#f0e3c9');
        drawEllipsePixels(ctx, cx, cy - 6, 8, 6.5, '#d6642b');
        drawEllipsePixels(ctx, cx, cy - 3, 5, 3.5, '#f0e3c9');
        px(ctx, cx - 8, cy - 15, 4, 7, '#b5491e');
        px(ctx, cx - 8, cy - 16, 4, 3, '#231814');
        px(ctx, cx + 4, cy - 15, 4, 7, '#b5491e');
        px(ctx, cx + 4, cy - 16, 4, 3, '#231814');
        px(ctx, cx - 4, cy - 7, 2, 2, '#18110e');
        px(ctx, cx + 2, cy - 7, 2, 2, '#18110e');
        px(ctx, cx - 1, cy - 2, 3, 2, '#1a120f');
      } else {
        const cx = ox + 32;
        const cy = oy + 23 + bob;
        px(ctx, cx - 7, oy + 31 + (stride > 0 ? -1 : 1), 3, 11, '#241915');
        px(ctx, cx + 4, oy + 31 + (stride < 0 ? -1 : 1), 3, 11, '#241915');
        drawEllipsePixels(ctx, cx, cy + 3, 11, 9, '#b5491e');
        drawEllipsePixels(ctx, cx, cy - 6, 7.5, 6.5, '#d6642b');
        px(ctx, cx - 8, cy - 15, 4, 6, '#231814');
        px(ctx, cx + 4, cy - 15, 4, 6, '#231814');
        drawEllipsePixels(ctx, cx, cy + 10, 6.5, 5.5, '#d6642b');
        drawEllipsePixels(ctx, cx, cy + 13, 4.5, 3.5, '#f3ebd8');
      }
    };

    for (let row = 0; row < meta.rows; row++) {
      for (let col = 0; col < meta.cols; col++) {
        drawFrame(row, col);
      }
    }
  });

  sliceGridFrames(tex, fw, fh, meta.cols, meta.rows);
}

function generateFoodSpriteSheets(scene: Phaser.Scene): void {
  const wormMeta = SPRITESHEET_REGISTRY.EARTHWORM;
  const wormTex = createCanvasTexture(scene, wormMeta.key, 48, 24, (ctx) => {
    for (let f = 0; f < 2; f++) {
      const ox = f * 24;
      drawEllipsePixels(ctx, ox + 12, 18, 7, 2.5, 'rgba(26, 18, 12, 0.55)');
      const lift = f === 0 ? 0 : -1;
      px(ctx, ox + 6, 15, 4, 3, '#b85c54');
      px(ctx, ox + 9, 13 + lift, 5, 3, '#d4746b');
      px(ctx, ox + 12, 12 + lift, 4, 3, '#eb998e');
      px(ctx, ox + 15, 14, 4, 3, '#c86a62');
      px(ctx, ox + 18, 15 - lift, 3, 2, '#a74e48');
      px(ctx, ox + 13, 12 + lift, 2, 1, '#fbd0c7');
    }
  });
  sliceGridFrames(wormTex, wormMeta.frameWidth, wormMeta.frameHeight, wormMeta.cols, wormMeta.rows);

  const beetleMeta = SPRITESHEET_REGISTRY.GROUND_BEETLE;
  const beetleTex = createCanvasTexture(scene, beetleMeta.key, 48, 24, (ctx) => {
    for (let f = 0; f < 2; f++) {
      const ox = f * 24;
      drawEllipsePixels(ctx, ox + 12, 17, 6.5, 2.5, 'rgba(10, 14, 14, 0.45)');
      const legShift = f === 0 ? 0 : 1;
      px(ctx, ox + 5, 10 + legShift, 3, 1, '#1a242c');
      px(ctx, ox + 16, 10 + (1 - legShift), 3, 1, '#1a242c');
      px(ctx, ox + 4, 13 + (1 - legShift), 3, 1, '#1a242c');
      px(ctx, ox + 17, 13 + legShift, 3, 1, '#1a242c');
      px(ctx, ox + 5, 16 + legShift, 3, 1, '#1a242c');
      px(ctx, ox + 16, 16 + (1 - legShift), 3, 1, '#1a242c');
      px(ctx, ox + 9, 6, 1, 3, '#2d3f4d');
      px(ctx, ox + 14, 6, 1, 3, '#2d3f4d');
      drawEllipsePixels(ctx, ox + 12, 14, 5, 5, '#192e3d');
      drawEllipsePixels(ctx, ox + 12, 13, 4, 4, '#2a5a6c');
      drawEllipsePixels(ctx, ox + 12, 9, 3, 2, '#1d3948');
      px(ctx, ox + 12, 11, 1, 7, '#11202b');
      px(ctx, ox + 10, 11, 2, 2, '#78cfc9');
      px(ctx, ox + 13, 12, 2, 1, '#52a3a6');
    }
  });
  sliceGridFrames(
    beetleTex,
    beetleMeta.frameWidth,
    beetleMeta.frameHeight,
    beetleMeta.cols,
    beetleMeta.rows
  );
}

function generateParticlesAndFx(scene: Phaser.Scene): void {
  createCanvasTexture(scene, FX_KEYS.PARTICLE_SOFT, 8, 8, (ctx) => {
    drawEllipsePixels(ctx, 4, 4, 3, 3, '#ffffff');
    px(ctx, 3, 3, 2, 2, '#fffbe8');
  });

  createCanvasTexture(scene, FX_KEYS.PARTICLE_SPARK, 8, 8, (ctx) => {
    px(ctx, 3, 1, 2, 6, '#ffe588');
    px(ctx, 1, 3, 6, 2, '#ffe588');
    px(ctx, 3, 3, 2, 2, '#ffffff');
  });

  createCanvasTexture(scene, FX_KEYS.PARTICLE_LEAF, 8, 8, (ctx) => {
    px(ctx, 2, 3, 4, 3, '#c87e36');
    px(ctx, 3, 2, 2, 1, '#e0a24f');
  });

  // Soft player clarity aura (cool-warm moonlight halo, subtle and never harsh)
  createCanvasTexture(scene, FX_KEYS.LIGHT_HALO_MOON, 256, 256, (ctx) => {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(255, 244, 214, 0.22)');
    grad.addColorStop(0.5, 'rgba(196, 218, 255, 0.09)');
    grad.addColorStop(1, 'rgba(196, 218, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  });

  // Warm amber radial light pool for garden lanterns & cottage windows
  createCanvasTexture(scene, FX_KEYS.LIGHT_HALO_WARM, 256, 256, (ctx) => {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
    grad.addColorStop(0, 'rgba(255, 224, 150, 0.65)');
    grad.addColorStop(0.35, 'rgba(255, 186, 92, 0.30)');
    grad.addColorStop(0.72, 'rgba(235, 140, 62, 0.10)');
    grad.addColorStop(1, 'rgba(235, 140, 62, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  });
}

const HEDGEHOG_DIR8_ROWS: ReadonlyArray<{ dir: Direction8; row: number }> = [
  { dir: 's', row: 0 },
  { dir: 'sw', row: 1 },
  { dir: 'w', row: 2 },
  { dir: 'nw', row: 3 },
  { dir: 'n', row: 4 },
  { dir: 'ne', row: 5 },
  { dir: 'e', row: 6 },
  { dir: 'se', row: 7 }
];

function registerProceduralAnimations(scene: Phaser.Scene): void {
  // 8-directional hedgehog animations
  for (const { dir, row } of HEDGEHOG_DIR8_ROWS) {
    const start = row * 4;
    const walkKey = `hedgehog_walk_${dir}`;
    if (!scene.anims.exists(walkKey)) {
      scene.anims.create({
        key: walkKey,
        frames: scene.anims.generateFrameNumbers(SPRITESHEET_KEYS.HEDGEHOG, {
          start,
          end: start + 3
        }),
        frameRate: 8,
        repeat: -1
      });
    }

    const idleKey = `hedgehog_idle_${dir}`;
    if (!scene.anims.exists(idleKey)) {
      scene.anims.create({
        key: idleKey,
        frames: [{ key: SPRITESHEET_KEYS.HEDGEHOG, frame: start }],
        frameRate: 1,
        repeat: 0
      });
    }
  }

  // 4-directional fox animations
  const foxDirs: Array<{ key: string; row: number }> = [
    { key: 'down', row: 0 },
    { key: 'up', row: 1 },
    { key: 'right', row: 2 },
    { key: 'left', row: 3 }
  ];
  for (const { key, row } of foxDirs) {
    const start = row * 4;
    const walkKey = `fox_walk_${key}`;
    if (!scene.anims.exists(walkKey)) {
      scene.anims.create({
        key: walkKey,
        frames: scene.anims.generateFrameNumbers(SPRITESHEET_KEYS.FOX, {
          start,
          end: start + 3
        }),
        frameRate: 7,
        repeat: -1
      });
    }

    const chaseKey = `fox_chase_${key}`;
    if (!scene.anims.exists(chaseKey)) {
      scene.anims.create({
        key: chaseKey,
        frames: scene.anims.generateFrameNumbers(SPRITESHEET_KEYS.FOX, {
          start,
          end: start + 3
        }),
        frameRate: 12,
        repeat: -1
      });
    }
  }

  if (!scene.anims.exists('food_earthworm_idle')) {
    scene.anims.create({
      key: 'food_earthworm_idle',
      frames: scene.anims.generateFrameNumbers(SPRITESHEET_KEYS.EARTHWORM, { start: 0, end: 1 }),
      frameRate: 3,
      repeat: -1
    });
  }

  if (!scene.anims.exists('food_ground_beetle_idle')) {
    scene.anims.create({
      key: 'food_ground_beetle_idle',
      frames: scene.anims.generateFrameNumbers(SPRITESHEET_KEYS.GROUND_BEETLE, {
        start: 0,
        end: 1
      }),
      frameRate: 5,
      repeat: -1
    });
  }
}
