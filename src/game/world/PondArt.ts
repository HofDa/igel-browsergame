import type Phaser from 'phaser';
import type { WaterBody } from '../config/waterGarden';

/** Steep stones and shallow banks follow the collision segments exactly. */
export function drawPond(scene: Phaser.Scene, body: WaterBody) {
  const {x, y, width: w, height: h} = body.geometry;
  const g = scene.add.graphics().setDepth(5);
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
    const bank = shore.material === 'silt';
    const vertical = r.height > r.width;
    for (let i = 0; i < (vertical ? r.height : r.width); i += 8) {
      const u = r.x + (vertical ? 0 : i), v = r.y + (vertical ? i : 0);
      if (bank) {
        const sign = shore.side === 'west' ? 1 : -1;
        const start = sign > 0 ? u - 8 : u - 15;
        const mid = 1 - Math.abs(2 * (i + 4) / r.height - 1);
        const sand = 4 + Math.round(13 * mid) + random(3);
        rect(sign > 0 ? u - 10 : u - sand, v, sand + 14, 8, 0xb18a50);
        rect(sign > 0 ? u - 5 : u - sand, v, sand + 10, 8, 0xd7ae68);
        rect(u + sign * (sand + 4), v + 3, 5, 2, 0x9bd3aa);
        for (let k = 0; k < 6; k++) rect(start + random(24), v + random(7), 2, 2, 0xb18952);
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
  for (const [a,b] of [[30,40],[70,32],[44,275],[156,224],[116,290],[145,132]] as const) {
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
    for (const edge of [shore.geometry.y, shore.geometry.y + shore.geometry.height]) {
      for (let k = 0; k < 10; k++) {
        const u = shore.geometry.x + random(18) - 7, v = edge + random(8);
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
  for (let i = 0; i < 28; i++) {
    const u = x + 24 + random(w - 55), v = y + 18 + random(h - 36);
    light.fillStyle(0xa6e6db).fillRect(u,v,7,1).fillRect(u+9,v-2,3,1);
  }
  scene.tweens.add({targets:light, x:6, alpha:0.15, duration:1700, ease:'Sine.inOut', yoyo:true, repeat:-1});
}
