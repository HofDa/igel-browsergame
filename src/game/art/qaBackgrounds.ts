import { PALETTE } from './artDirection';

export function paletteHex(rampId: string): string[] {
  return PALETTE.find(ramp => ramp.id === rampId)?.colors.map(color => color.hex) ?? ['#4f7a3b'];
}

export function makeQaTile(
  draw: (ctx: CanvasRenderingContext2D) => void,
  width = 16,
  height = width
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  return canvas;
}

export function drawOrganicQaTile(ctx: CanvasRenderingContext2D, colors: string[], seed: number): void {
  ctx.fillStyle = colors[2] ?? colors[0]!;
  ctx.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y += 2) {
    for (let x = 0; x < 16; x += 2) {
      const h = Math.abs((x * 37 + y * 73 + seed * 19) % 11);
      if (h < 3) {
        ctx.fillStyle = colors[3] ?? colors[1]!;
        ctx.fillRect(x, y, 2, 1);
      } else if (h === 4) {
        ctx.fillStyle = colors[1] ?? colors[0]!;
        ctx.fillRect(x, y, 2, 2);
      } else if (h === 9 && colors[4]) {
        ctx.fillStyle = colors[4];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}
