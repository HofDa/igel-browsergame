/** Where a drawing leaves ink, seen from its own position. A blank drawing leaves none: right < left. */
export interface Ink { left: number; top: number; right: number; bottom: number }

function blank(): Ink {
  return { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
}

function touch(ink: Ink, x: number, y: number, room: number): void {
  ink.left = Math.min(ink.left, x - room);
  ink.top = Math.min(ink.top, y - room);
  ink.right = Math.max(ink.right, x + room);
  ink.bottom = Math.max(ink.bottom, y + room);
}

/** An outline of x and y in turn, as Phaser's shapes have it. */
export function inkOfOutline(outline: readonly number[], pen: number): Ink {
  const ink = blank();
  for (let i = 0; i < outline.length; i += 2) touch(ink, outline[i]!, outline[i + 1]!, pen);
  return ink;
}

/**
 * The commands of Phaser's Graphics, see phaser/src/gameobjects/graphics/Commands.js.
 * Turned, moved or scaled parts and commands unknown here give no answer.
 */
export function inkOfCommands(commands: readonly number[]): Ink | undefined {
  const ink = blank();
  let pen = 1;
  for (let i = 0; i < commands.length;) {
    const at = (n: number) => commands[i + n]!;
    switch (commands[i]) {
      case 0: touch(ink, at(1), at(2), at(3) + pen); i += 8; break; // arc
      case 1: case 2: case 8: case 9: i++; break; // begin, close, fill and stroke a path
      case 3: touch(ink, at(1), at(2), 0); touch(ink, at(1) + at(3), at(2) + at(4), 0); i += 5; break; // rectangle
      case 4: case 5: touch(ink, at(1), at(2), pen); i += 3; break; // line to, move to
      case 6: pen = at(1); i += 4; break; // line style
      case 7: i += 3; break; // fill style
      case 10: case 11: for (let n = 1; n < 7; n += 2) touch(ink, at(n), at(n + 1), pen); i += 7; break; // triangles
      default: return undefined;
    }
  }
  return ink;
}
