import { boundDrawing } from './GardenCulling';
import type Phaser from 'phaser';
import type { WaterBody } from '../config/waterGarden';

/** Steep stones and shallow banks follow the collision segments exactly. */
export function drawPond(scene: Phaser.Scene, body: WaterBody) {
  const {x, y, width: w, height: h} = body.geometry;
  const g = scene.add.graphics().setDepth(5);
  boundDrawing(g, body.geometry, 48);
  let seed = 937;
  const random = (n: number) => {
    seed = seed * 16807 % 2147483647;
    return Math.floor(n * seed / 2147483647);
  };
  const rect = (u: number, v: number, a: number, b: number, color: number) =>
    g.fillStyle(color).fillRect(u, v, a, b);
  // Offset bands of submerged sand, green shallows and deep water.
  rect(x, y, w, h, 0x528976);
  for (let j = 0; j < h; j += 2) {
    const inset = Math.round(6 + Math.sin(j / 13) * 3 + random(3));
    const shoreDistance = Math.min(j, h - j);
    for (const [depth, color] of [[1, 0x377c73], [2, 0x26686a], [4, 0x205967], [6, 0x1d4b60]] as const) {
      if (shoreDistance < depth * 5 + random(5)) continue;
      const left = depth * inset + random(4);
      const right = depth * (10 + Math.round(4 * Math.cos(j / 18))) + random(6);
      rect(x + left, y + j, w - left - right, 2, color);
    }
  }
  for (let i = 0; i < 240; i++) {
    const u = x + 10 + random(w - 32), v = y + 6 + random(h - 12);
    const length = 3 + random(12);
    rect(u, v, length, 1, [0x337586, 0x387f87, 0x193e54][i % 3]!);
    if (i % 4 === 0) rect(u + length - 2, v - 1, 5, 1, 0x519492);
  }
  for (const shore of body.shores) {
    const r = shore.geometry;
    const mud = shore.material === 'mud';
    const bank = shore.material === 'silt' || mud;
    const [dark, light] = mud ? [0x4e3a2a, 0x6b4e35] : [0xb18a50, 0xd7ae68];
    const ramp = shore.material === 'wood';
    const vertical = r.height > r.width;
    if (ramp && !vertical) {
      // The same ramp on a north or south bank, slats across the hedgehog's path.
      const ry = shore.side === 'south' ? r.y - 20 : r.y - 2;
      rect(r.x + 3, ry + 2, r.width - 4, 26, 0x183c41);
      rect(r.x + 2, ry, r.width - 6, 26, 0x7c542e);
      rect(r.x + 4, ry + 2, r.width - 10, 22, 0xb8864b);
      rect(r.x + 5, ry + 3, r.width - 12, 20, 0xd4a464);
      for (let slat = r.x + 8; slat < r.x + r.width - 8; slat += 8) {
        rect(slat, ry + 2, 2, 22, 0x6b4523);
        rect(slat + 2, ry + 2, 1, 22, 0xe8c488);
      }
      rect(r.x + 5, shore.side === 'south' ? ry - 2 : ry + 26, r.width - 12, 3, 0x9bd3aa);
      continue;
    }
    if (ramp) {
      // Fresh-sawed spruce hedgehog exit ramp dipping smoothly into the pond with gripping slats.
      const sign = shore.side === 'east' ? -1 : 1;
      const rx = shore.side === 'east' ? r.x - 20 : r.x - 2;
      const rw = 26;
      rect(rx + (sign < 0 ? 2 : 0), r.y + 3, rw, r.height - 4, 0x183c41);
      rect(rx, r.y + 2, rw, r.height - 6, 0x7c542e);
      rect(rx + 2, r.y + 4, rw - 4, r.height - 10, 0xb8864b);
      rect(rx + 3, r.y + 5, rw - 6, r.height - 12, 0xd4a464);
      for (let slat = r.y + 8; slat < r.y + r.height - 8; slat += 8) {
        rect(rx + 2, slat, rw - 4, 2, 0x6b4523);
        rect(rx + 2, slat + 2, rw - 4, 1, 0xe8c488);
      }
      // Subtle water-foam edge where the wood dips under the surface
      rect(shore.side === 'east' ? rx - 2 : rx + rw, r.y + 5, 3, r.height - 12, 0x9bd3aa);
      continue;
    }
    for (let i = 0; i < (vertical ? r.height : r.width); i += 8) {
      const u = r.x + (vertical ? 0 : i), v = r.y + (vertical ? i : 0);
      if (bank) {
        if (vertical) {
          const sign = shore.side === 'west' ? 1 : -1;
          const start = sign > 0 ? u - 8 : u - 15;
          const mid = 1 - Math.abs(2 * (i + 4) / r.height - 1);
          const sand = 4 + Math.round(13 * mid) + random(3);
          rect(sign > 0 ? u - 10 : u - sand, v, sand + 14, 8, dark);
          rect(sign > 0 ? u - 5 : u - sand, v, sand + 10, 8, light);
          rect(u + sign * (sand + 4), v + 3, 5, 2, 0x9bd3aa);
          for (let k = 0; k < 6; k++) rect(start + random(24), v + random(7), 2, 2, mud ? 0x2f241b : 0xb18952);
        } else {
          const sign = shore.side === 'north' ? 1 : -1;
          const mid = 1 - Math.abs(2 * (i + 4) / r.width - 1);
          const sand = 4 + Math.round(10 * mid) + random(3);
          rect(u, sign > 0 ? v - 6 : v - sand, 8, sand + 11, dark);
          rect(u, sign > 0 ? v - 3 : v - sand + 2, 8, sand + 7, light);
          rect(u + 2, v + sign * (sand + 2), 4, 2, 0x9bd3aa);
        }
      } else {
        const a = u - 4 + random(3), b = v - 4;
        const size = 8 + random(4);
        const top = b - random(4);
        rect(a + 1, top + 5, size + 2, 11, 0x1c4041);
        rect(a, top + 2, size + 1, 10, 0x302d30);
        rect(a + 2, top, size - 3, 13, 0x39383a);
        rect(a + 1, top + 2, size - 1, 8, 0x635d56);
        rect(a + 1, top + 2, size - 3, 6, 0x857e6e);
        rect(a + 2, top + 1, size - 4, 5, random(3) ? 0x98947d : 0x817d71);
        rect(a + 2, top + 1, size - 5, 1, 0xcbb998);
        rect(a + 1, top + 2, 2, 2, 0xbeb697);
        if (!random(3)) {
          rect(a, top + 3, 6, 3, 0x385335);
          rect(a + 1, top + 2, 4, 3, 0x647835);
          rect(a + 2, top + 2, 2, 1, 0xa2ab50);
        }
      }
    }
  }
  const clusters: readonly (readonly [number, number])[] = h >= 220
    ? [[30, 40], [70, 32], [44, 275], [156, 224], [116, 290], [145, 132]]
    : [[52, 34], [156, 26], [244, 38], [114, 108], [218, 104]];
  for (const [a, b] of clusters) {
    if (a > w - 24 || b > h - 22) continue;
    for (let i = 0; i < 5; i++) {
      const u = x + a + random(34) - 17, v = y + b + random(30) - 15;
      const green = i % 2 ? 0x719638 : 0x4e863e;
      rect(u-7, v-2, 15, 8, 0x153f44);
      rect(u-5, v+5, 11, 2, 0x153f44);
      rect(u-8, v-2, 16, 5, 0x345f36);
      rect(u-6, v-4, 12, 9, 0x345f36);
      rect(u-7, v-2, 14, 4, green);
      rect(u-5, v-4, 10, 7, green);
      rect(u-4, v-4, 6, 1, 0xb2c55a);
      rect(u-6, v-3, 3, 2, 0x8db54b);
      rect(u+1, v, 7, 1, 0x153f44);
      rect(u+4, v+1, 4, 1, 0x153f44);
      if (!i) {
        rect(u-5,v-3,11,4,0x904858);
        rect(u-6,v-6,3,4,0xffbec2);
        rect(u+3,v-6,3,4,0xffbec2);
        rect(u-4,v-4,9,4,0xe88e93);
        rect(u-2,v-7,5,6,0xffdbbc);
        rect(u-1,v-4,3,3,0xffbd51);
      }
    }
  }
  for (const shore of body.shores.filter(s => s.material === 'silt')) {
    const vertical = shore.geometry.height > shore.geometry.width;
    const anchors = vertical
      ? [
          [shore.geometry.x, shore.geometry.y],
          [shore.geometry.x, shore.geometry.y + shore.geometry.height]
        ]
      : [
          [shore.geometry.x, shore.geometry.y],
          [shore.geometry.x + shore.geometry.width, shore.geometry.y]
        ];
    for (const [ax, ay] of anchors) {
      for (let k = 0; k < 10; k++) {
        const u = ax! + random(18) - 7, v = ay! + random(8);
        const length = 11 + random(17);
        rect(u,v-length,3,length,0x33472c);
        rect(u,v-length,1,length-2,0xa4ad51);
        rect(u-1,v-length+4,1,6,0x708338);
        rect(u-2,v-length+1,1,4,0x9ca847);
        if (k % 3 === 0) {
          rect(u-1,v-length-4,4,9,0x512d23);
          rect(u-1,v-length-4,3,7,0xa65a2e);
          rect(u-1,v-length-4,1,5,0xe29b49);
        }
      }
    }
  }
  const light = scene.add.graphics().setDepth(6);
  boundDrawing(light, body.geometry);
  for (let i = 0; i < 28; i++) {
    const u = x + 24 + random(w - 55), v = y + 18 + random(h - 36);
    light.fillStyle(0xa6e6db).fillRect(u,v,7,1).fillRect(u+9,v-2,3,1);
  }
  scene.tweens.add({targets:light, x:6, alpha:0.15, duration:1700, ease:'Sine.inOut', yoyo:true, repeat:-1});
}
