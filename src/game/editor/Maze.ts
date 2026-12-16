export interface MazeWall { x: number; y: number; dx: number; dy: number }

/**
 * A perfect maze (exactly one route between any two cells) of `cols` × `rows` cells, drawn as
 * merged straight wall runs. The entrance is on the west side, the exit on the east side.
 */
export function maze(x: number, y: number, cols: number, rows: number, cell: number, random = Math.random) {
  // v[r][c]: wall left of cell c in row r (c = cols is the east border). h[r][c]: wall above cell c in row r.
  const v = Array.from({length: rows}, () => Array<boolean>(cols + 1).fill(true));
  const h = Array.from({length: rows + 1}, () => Array<boolean>(cols).fill(true));
  const seen = Array.from({length: rows}, () => Array<boolean>(cols).fill(false));
  const entrance = Math.floor(random() * rows), exit = Math.floor(random() * rows);
  const stack: [number, number][] = [[entrance, 0]];
  seen[entrance]![0] = true;
  while (stack.length) {
    const [r, c] = stack.at(-1)!;
    const next = ([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] as [number, number][])
      .filter(([a, b]) => a >= 0 && a < rows && b >= 0 && b < cols && !seen[a]![b]);
    if (!next.length) { stack.pop(); continue; }
    const [a, b] = next[Math.floor(random() * next.length)]!;
    if (a !== r) h[Math.max(a, r)]![c] = false;
    else v[r]![Math.max(b, c)] = false;
    seen[a]![b] = true;
    stack.push([a, b]);
  }
  v[entrance]![0] = false;
  v[exit]![cols] = false;
  const walls: MazeWall[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols;) {
      if (!h[r]![c]) { c++; continue; }
      const from = c;
      while (c < cols && h[r]![c]) c++;
      walls.push({x: x + from * cell, y: y + r * cell, dx: (c - from) * cell, dy: 0});
    }
  }
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r < rows;) {
      if (!v[r]![c]) { r++; continue; }
      const from = r;
      while (r < rows && v[r]![c]) r++;
      walls.push({x: x + c * cell, y: y + from * cell, dx: 0, dy: (r - from) * cell});
    }
  }
  return {walls, entrance: {x, y: y + (entrance + .5) * cell}, exit: {x: x + cols * cell, y: y + (exit + .5) * cell}};
}
