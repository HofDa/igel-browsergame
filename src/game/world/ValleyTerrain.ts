import { waal, waalY } from '../config/valleyHabitats';
import { wx } from '../config/worldLayout';
import type { RectPen } from './PixelPen';

// Bake the banks, stepping stones and plank crossing into the same ground atlas as the paths.
export function drawWaal(ctx: RectPen, regionX0: number, regionX1: number) {
  if (waal.right + 40 < regionX0 || waal.left - 40 > regionX1) return;
  let seed = 193;
  const rand = (n: number) => Math.floor((seed = seed*16807%2147483647)/2147483647*n);
  function rect(x: number,y: number,w: number,h: number,color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  for (let x = waal.left; x < waal.right; x += 2) {
    const y = waalY(x);
    const fringe = 23 + rand(5);
    rect(x,y-fringe,2,fringe*2,'#496031');
    rect(x,y-20-rand(3),2,42,'#584326');
    rect(x,y-18,2,38,'#826038');
    rect(x,y-16,2,32,'#332e21');
    rect(x,y-13,2,26,'#5d927b');
    rect(x,y-10+rand(2),2,20,'#376f69');
    rect(x,y-8+rand(2),2,13,'#295361');
    rect(x,y-13,2,4,'#1d3d44');
  }
  for (let x = waal.left; x < waal.right; x += 4) {
    const y = waalY(x);
    const side = rand(2) ? 1 : -1;
    const bank = y+side*(17+rand(10));
    for (let i=0; i<5; i++) {
      const h = 2+rand(10);
      rect(x+i,bank-h,1,h,'#253f27');
      rect(x+i-1,bank-h,1,h-1,rand(2) ? '#729443' : '#587439');
      rect(x+i-2,bank-h,1,2,'#a5ad55');
    }
    if (rand(3)) rect(x,y+rand(19)-9,rand(8)+2,1,rand(2) ? '#79b59f' : '#508b88');
    if (!rand(4)) rect(x+2,bank,4+rand(5),2,'#b8a37a');
  }
  for (const [lx,dy,r] of [[1620,6,6],[1686,9,5],[1698,5,6],[1712,0,12],[1726,-8,5],[1823,-6,6]] as const) {
    const x = wx(lx);
    const y = waalY(x)+dy;
    rect(x-r-1,y-2,2*r+2,7,'#183638');
    rect(x-r,y-4,2*r,7,'#554c3c');
    rect(x-r+1,y-6,2*r-2,7,'#938971');
    rect(x-r+3,y-7,2*r-6,3,'#c7bf99');
    rect(x+r,y+1,7,1,'#93cbb5');
  }
  const x = waal.bridge, y = waalY(x);
  rect(x-26,y-25,54,55,'#312a21');
  for (const side of [-19,18]) rect(x+side,y-31,5,61,'#60412e');
  for (let i=0; i<8; i++) {
    const u = x-24+rand(3), v = y-28+7*i;
    rect(u,v,47,6,i%2 ? '#91603c' : '#a17449');
    rect(u,v,46,1,'#c79861');
    rect(u+7+rand(8),v+3,11+rand(13),1,'#74462f');
    for (const dx of [5,40]) rect(u+dx,v+2,2,2,'#372e28');
  }
}
