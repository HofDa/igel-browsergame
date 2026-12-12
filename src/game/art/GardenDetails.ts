import type { GameObjects } from 'phaser';

// The origin is the centre of the motif. Combine neighbouring pixels into one draw command.
function stamp(g: GameObjects.Graphics, x: number, y: number, rows: readonly string[],
  palette: Record<string, number>, flip = false): void {
  const top = Math.round(y - rows.length / 2);
  rows.forEach((row, j) => {
    const left = Math.round(x - row.length / 2);
    for (let i = 0; i < row.length;) {
      const key = row[i]!;
      let end = i + 1;
      while (row[end] === key) end++;
      if (key !== '.') {
        g.fillStyle(palette[key]!).fillRect(left + (flip ? row.length - end : i), top + j, end - i, 1);
      }
      i = end;
    }
  });
}

export function drawApple(g: GameObjects.Graphics, x: number, y: number, skin: number, flip: boolean): void {
  stamp(g, x, y, [
    '....s.gg.',
    '....sgg..',
    '..sssss..',
    '.shhrhrs.',
    'shwrrrros',
    'shrrrrros',
    'srrrrroos',
    '.sorroos.',
    '..ssssss.',
  ], { s: 0x48212a, h: 0xffb058, g: 0x658237, r: skin, o: 0x902f22, w: 0xffe6a1 }, flip);
}

export function drawBowl(g: GameObjects.Graphics, x: number, y: number, milk: boolean): void {
  g.fillStyle(0x161b20, .5).fillEllipse(x + 2, y + 3, 21, 9);
  stamp(g, x, y - 1, [
    '......ssssssss......',
    '...ssshhhhhhhhsss...',
    '..shhddddddddddhhs..',
    '.shddllllllllllddrs.',
    'shdlwwwwllllllllddrs',
    'shdllllllllaawllldrs',
    'shrdlllllllllllldrrs',
    '.shhrrddddddddrrros.',
    '.srrhhhhhhrrrrrroos.',
    '..srrrrrrrrrrrooos..',
    '...soooooooooooos...',
    '.....ssssssssss.....',
  ], {
    s: 0x362329, o: milk ? 0x832f2c : 0x69402c, r: milk ? 0xcc5042 : 0xac7141,
    h: milk ? 0xff9a6d : 0xe7b16e, d: milk ? 0xbfb5aa : 0x246079,
    l: milk ? 0xf6edd8 : 0x459eba, a: milk ? 0xfff8e6 : 0x78cad6, w: 0xfffdf1
  });
}

export function drawLeaf(g: GameObjects.Graphics, x: number, y: number, face: number, flip: boolean): void {
  stamp(g, x, y, [
    '.....hh.',
    '..hhffa.',
    '.hffvfas',
    '.ffvaas.',
    '..vaas..',
    '.vsss...',
  ], { h: 0xe6a652, f: face, v: 0x72371e, a: 0x924822, s: 0x422321 }, flip);
}

export function drawRosette(g: GameObjects.Graphics, x: number, y: number, flip: boolean): void {
  stamp(g, x, y, [
    '.....hh...hl...',
    '..hl.lhl.llg...',
    '.lhhl.lglgg..h.',
    '.gllghhglg.hlgl',
    'h.gglhhlg.llgg.',
    'lhhggllggllgs..',
    '.llglgggggghhl.',
    '..ggghhllggllg.',
    '...sglllggggs..',
    '.....sgggss....',
  ], { s: 0x1b2b21, g: 0x355d2e, l: 0x699037, h: 0xa6bc56 }, flip);
}

// A recessed earth patch with a broken rim of moist clods. Keep the centre clear for prey.
export function drawSoil(g: GameObjects.Graphics, x: number, y: number): void {
  g.fillStyle(0x2a1b1b, .85).fillEllipse(x, y, 29, 14);
  g.fillStyle(0x553326).fillEllipse(x, y + 1, 21, 9);
  for (let i = 0; i < 21; i++) {
    const a = i * Math.PI * 2 / 21;
    const u = x + Math.round((13 + i % 4) * Math.cos(a));
    const v = y + Math.round((6 + i % 3) * Math.sin(a));
    g.fillStyle(0x32201b).fillRect(u - 2, v, 5, 3);
    g.fillStyle(i % 2 ? 0x654332 : 0x795034).fillRect(u - 2, v - 1, 4, 3);
    g.fillStyle(i % 3 ? 0x98633c : 0xb48651).fillRect(u - 1, v - 2, 2, 1);
  }
  g.fillStyle(0x341e1c).fillRect(x - 5, y - 2, 7, 2).fillRect(x, y, 5, 1);
  g.fillStyle(0x997150).fillRect(x - 4, y + 1, 3, 1).fillRect(x + 4, y + 2, 2, 1);
}
