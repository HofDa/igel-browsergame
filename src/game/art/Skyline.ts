/**
 * Finds room for rectangles on a page. It remembers for every column how far down the page is taken,
 * which suits tall posts and long hedges alike.
 */
export class Skyline {
  private line: { x: number; y: number; width: number }[] = [];

  constructor(private readonly width: number, private readonly height: number) {
    this.clear();
  }

  clear(): void {
    this.line = [{ x: 0, y: 0, width: this.width }];
  }

  /** The highest free spot for a rectangle, taken from now on; undefined if it fits nowhere. */
  place(width: number, height: number): { x: number; y: number } | undefined {
    const { line } = this;
    let best: { index: number; x: number; y: number } | undefined;
    for (let index = 0; index < line.length && line[index]!.x + width <= this.width; index++) {
      let y = 0;
      for (let i = index, covered = 0; covered < width; covered += line[i++]!.width) y = Math.max(y, line[i]!.y);
      if (y + height <= this.height && (!best || y < best.y)) best = { index, x: line[index]!.x, y };
    }
    if (!best) return undefined;
    let covered = width;
    while (covered > 0) {
      const part = line[best.index]!;
      if (part.width > covered) {
        part.x += covered;
        part.width -= covered;
        break;
      }
      covered -= part.width;
      line.splice(best.index, 1);
    }
    line.splice(best.index, 0, { x: best.x, y: best.y + height, width });
    return { x: best.x, y: best.y };
  }
}
