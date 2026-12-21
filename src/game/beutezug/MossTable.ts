import { COLORS, EDGE, HEIGHT, HOLES, R, WIDTH, type Bug, type MossFrame } from './MossSnooker';

type Brush = CanvasRenderingContext2D;
function oval(c: Brush, x:number, y:number, rx:number, ry:number, fill:string, tilt = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x,y,rx,ry,tilt,0,Math.PI*2);
  c.fill();
}
function line(c:Brush, x:number, y:number, u:number, v:number, color:string, width=1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
}

/** Cache the bark, moss and plants once. Only the shells and guides move. */
export function mossTable() {
  const tile = document.createElement('canvas');
  tile.width = WIDTH;
  tile.height = HEIGHT;
  const c = tile.getContext('2d')!;
  let seed = 92;
  const random = () => (seed = seed*16807 % 2147483647)/2147483647;
  const w = WIDTH, h = HEIGHT;
  for (const [pad, color] of [[6,'#160f13'],[9,'#744024'],[11,'#ebad62'],[14,'#ac6034'],[27,'#542c22'],[30,'#b17b42'],[33,'#192e1a']] as const) {
    c.fillStyle = color;
    c.beginPath(); c.roundRect(pad,pad,w-pad*2,h-pad*2,35-pad*0.48); c.fill();
  }
  for (let i=0;i<620;i++) {
    const x = 25+random()*(w-50), y = 14+random()*12;
    const ink = random()<0.5 ? '#5d281b72' : '#f7be6766';
    const len = 2+random()*21;
    for (const yy of [y,h-y]) line(c,x,yy,x+len,yy+random()*2-1,ink,1.3);
    if (i%2) for (const xx of [y,w-y]) line(c,xx,x/2,xx+1,x/2+len,ink);
  }
  const grass = c.createRadialGradient(284,146,30,320,174,327);
  grass.addColorStop(0,'#52874f'); grass.addColorStop(0.7,'#336c47'); grass.addColorStop(1,'#1d4936');
  c.fillStyle = grass;
  c.fillRect(EDGE,EDGE,w-2*EDGE,h-2*EDGE);
  for (let i=0;i<7800;i++) {
    const x = EDGE+random()*(w-2*EDGE-3), y = EDGE+random()*(h-2*EDGE-3);
    c.fillStyle = random()<0.5 ? '#d2f57916' : '#102d261c';
    c.fillRect(Math.floor(x),Math.floor(y),random()<0.7 ? 2 : 4,2);
  }
  c.strokeStyle = '#d6e79855';
  c.lineWidth = 1.6;
  c.beginPath(); c.arc(159,174,66,Math.PI/2,1.5*Math.PI); c.stroke();
  line(c,159,36,159,h-36,'#d6e79855',1.6);
  for (const x of [108,178,248,392,462,532]) {
    for (const y of [20,h-20]) oval(c,x,y,4,2.4,'#ffde90',-0.65);
  }
  for (const {x,y} of HOLES) {
    oval(c,x,y,25,25,'#4e2c1f');
    oval(c,x,y,23,23,'#d5974c');
    oval(c,x,y,20,20,'#14231c');
    oval(c,x,y-2,18,17,'#081514');
    for (let i=0;i<8;i++) {
      const t = i*0.8;
      oval(c,x+22*Math.cos(t),y+22*Math.sin(t),5,2,'#76532f',t+1.25);
    }
  }
  for (const x of [0,w]) for (const y of [0,h]) {
    c.save(); c.translate(x,y); c.scale(x ? -1:1,y ? -1:1);
    for (let j=0;j<2;j++) {
      c.save();
      if (j) c.transform(0,1,1,0,0,0);
      for (let i=0;i<9;i++) {
        const a = i%2 ? -0.5 : 0.6;
        const px = 9+8*i, py = 9+random()*6;
        oval(c,px,py,12,6,'#192f1b',a);
        oval(c,px,py-1,11,4.4,i%3 ? '#6d992e' : '#a6c34c',a);
        line(c,px-8,py-8*a,px+7,py+7*a,'#425f2a',1.5);
      }
      c.restore();
    }
    for (const [u,v] of [[16,16],[50,10],[11,61]] as const) {
      for (let k=0;k<6;k++) oval(c,u+5*Math.cos(k*1.05),v+5*Math.sin(k*1.05),4.5,2.4,'#fff5ce',k*1.05);
      oval(c,u,v,3,3,'#ffac29');
    }
    c.restore();
  }
  return tile;
}

/** Segmented plates wrap around a tucked head, with two feet and feelers. */
export function shell(c: Brush, b: Bug) {
  c.save();
  c.translate(b.x,b.y);
  oval(c,1,4,R+2,R-1,'#09281988');
  c.rotate(b.roll);
  oval(c,0,0,R+0.6,R+0.6,'#18111a');
  oval(c,0,0,R-1,R-1,COLORS[b.value]!);
  oval(c,0,0,13,13,'#260f245c');
  oval(c,-1,-1.7,12.3,11.4,COLORS[b.value]!);
  for (let i=0;i<9;i++) {
    c.rotate(0.56);
    c.beginPath(); c.moveTo(6,0); c.quadraticCurveTo(10,3,13,1.3);
    c.strokeStyle='#321e29bb'; c.lineWidth=1.35; c.stroke();
    line(c,7,1.6,11,2.8,'#fff8c277',1);
  }
  c.rotate(-0.56*9);
  oval(c,1,1,7,6,'#251824');
  oval(c,3,-1,6.6,5.5,COLORS[b.value]!);
  oval(c,4,0,4.7,3.8,'#271d2a');
  for (const x of [2,6]) oval(c,x,-0.5,1.1,1.5,'#fff7dd');
  line(c,5,-4,9,-8,'#372530',1.3);
  line(c,2,-4,1,-9,'#372530',1.3);
  oval(c,-6,-8,4,1.8,'#fffde5bc',-0.6);
  c.restore();
}

export function paintTable(c: Brush, table:HTMLCanvasElement, frame:MossFrame, angle:number, power:number, portrait:boolean) {
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.save();
  c.scale(2,2);
  if (portrait) { c.translate(0,WIDTH); c.rotate(-Math.PI/2); }
  c.drawImage(table,0,0);
  const ball = frame.cue;
  if (!frame.moving && frame.target) {
    const end = frame.trace(angle);
    const valid = end.hit && frame.legal(end.hit);
    const ink = valid ? '#fff5a8' : end.hit ? '#ff9784' : '#ecffec';
    c.setLineDash([5,6]);
    line(c,ball.x,ball.y,end.x,end.y,ink,2);
    c.setLineDash([]);
    c.beginPath(); c.arc(end.x,end.y,R,0,Math.PI*2); c.stroke();
    if (end.hit) {
      const b = end.hit;
      const t = Math.atan2(b.y-end.y,b.x-end.x);
      const dx = Math.cos(t), dy = Math.sin(t);
      const length = Math.min(180, ((dx>0 ? WIDTH-EDGE : EDGE)-b.x)/dx,
        dy ? ((dy>0 ? HEIGHT-EDGE : EDGE)-b.y)/dy : Infinity);
      line(c,b.x,b.y,b.x+dx*length,b.y+dy*length,ink,2);
    }
    c.save(); c.translate(ball.x,ball.y); c.rotate(angle); c.translate(-R-3-power*15,0);
    c.lineCap = 'round';
    line(c,-110,6,-3,3,'#172a2077',10);
    line(c,-110,3,0,0,'#38241c',9);
    line(c,-110,2,0,-1,'#cd843e',6);
    line(c,-110,0,-3,-2,'#ffd484',2);
    line(c,-62,0,-76,-13,'#875126',5);
    oval(c,-80,-14,9,4,'#c7df61',0.25);
    line(c,-3,0,0,0,'#faebba',6);
    c.restore();
    for (const b of frame.balls) if (!b.out && frame.legal(b)) {
      c.strokeStyle = '#ffefacbb'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(b.x,b.y,R+3,0,Math.PI*2); c.stroke();
    }
  }
  for (const b of frame.balls) if (!b.out) shell(c,b);
  c.restore();
}
