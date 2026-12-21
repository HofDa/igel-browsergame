import { CENTER, DECK, Kegeln, type Roller } from './Kegeln';

type Brush = CanvasRenderingContext2D;
function oval(c:Brush,x:number,y:number,w:number,h:number,color:string,angle=0) {
  c.fillStyle=color;
  c.beginPath();
  c.ellipse(x,y,w,h,angle,0,Math.PI*2);
  c.fill();
}

function cone(c:Brush,p:Roller,wide=false) {
  c.save();
  c.translate(p.x,p.y);
  if(wide) c.rotate(-Math.PI/2);
  oval(c,2,7,17,9,'#30142165');
  if (p.down) c.rotate(p.spin);
  oval(c,0,6,14,9,'#43241d');
  oval(c,0,5,12,8,'#ffd57a');
  oval(c,0,2,11,8,'#b53526');
  oval(c,0,-8,14,17,'#482521');
  for(let row=0;row<5;row++) {
    const n=[2,3,4,3,2][row]!;
    for(let i=0;i<n;i++) {
      const x=(i-(n-1)/2)*6, y=-19+row*5;
      oval(c,x,y,4.6,5,'#50251b');
      oval(c,x,y-1,3.8,4,x>3?'#a5532a':'#d78740');
      oval(c,x-1,y-2,2.7,1.7,'#ffce7b');
    }
  }
  c.restore();
}

/** Static, seeded larch boards and a fern border. */
export function laneArt() {
  const tile=document.createElement('canvas');
  tile.width=348; tile.height=640;
  const c=tile.getContext('2d')!;
  let seed=127;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  c.fillStyle='#153927'; c.fillRect(0,0,348,640);
  for(let i=0;i<2400;i++) oval(c,rand()*348,rand()*640,3,6,rand()<.5?'#356335':'#49773a',rand()*4);
  c.fillStyle='#381f1d'; c.beginPath(); c.roundRect(21,17,306,606,20); c.fill();
  for(let i=0;i<9;i++) {
    const x=48+i*28;
    c.fillStyle=['#c38146','#d99851','#e2a35a'][i%3]!;
    c.fillRect(x,27,27.5,586);
    for(let j=0;j<68;j++) {
      oval(c,x+2+rand()*23,42+rand()*554,rand()*.95,4+rand()*25,rand()<.5?'#793a182b':'#ffe6a43b');
    }
    for(let y=62+rand()*180;y<600;y+=212) {
      c.fillStyle='#74351d66'; c.fillRect(x,y,28,1);
      oval(c,x+14,y+5,1.5,1.5,'#71351d93');
    }
  }
  for(const x of [25,303]) {
    const g=c.createLinearGradient(x,0,x+20,0);
    g.addColorStop(0,'#a96535');g.addColorStop(.45,'#331e18');g.addColorStop(1,'#875027');
    c.fillStyle=g; c.fillRect(x,29,20,582);
  }
  c.strokeStyle='#ffedb5ad'; c.lineWidth=2;
  c.beginPath(); c.moveTo(CENTER,39); c.lineTo(282,DECK); c.lineTo(CENTER,251); c.lineTo(66,DECK); c.closePath(); c.stroke();
  c.fillStyle='#813825'; c.fillRect(48,490,252,4);
  for(let i=-3;i<=3;i++) {
    const x=CENTER+i*33,y=335+Math.abs(i)*16;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-5,y+15);c.lineTo(x+5,y+15);c.fill();
  }
  for(const side of [0,348]) for(let y=0;y<660;y+=19) {
    for(let i=0;i<5;i++) {
      oval(c,side+(side?-1:1)*rand()*18,y+rand()*16,5,12,['#274728','#669135','#97b53c'][i%3]!,rand()*4);
    }
    if(rand()<.24) {
      const x=side?334:14;
      for(let j=0;j<6;j++) oval(c,x+6*Math.cos(j*1.05),y+6*Math.sin(j*1.05),5,3,'#fff5ce',j*1.05);
      oval(c,x,y,4,4,'#ffac29');
    }
  }
  return tile;
}

export function laneSign() {
  const tile=laneArt();
  const c=tile.getContext('2d')!;
  for(const p of new Kegeln().pins) cone(c,p);
  return tile;
}

export function paintLane(c:Brush,tile:HTMLCanvasElement,game:Kegeln,aim:number,wide:boolean,frames:HTMLCanvasElement[],curl:number,rival:boolean) {
  c.save();
  c.scale(2,2);
  if(wide) { c.translate(640,0); c.rotate(Math.PI/2); }
  c.drawImage(tile,0,0);
  const ball=game.ball;
  if(!game.moving && !game.done) {
    c.strokeStyle='#fff9ce'; c.lineWidth=3;
    c.setLineDash([6,8]); c.beginPath(); c.moveTo(ball.x,ball.y); c.lineTo(aim,DECK); c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.arc(aim,DECK,21,0,Math.PI*2); c.stroke();
  }
  for(const p of game.pins) cone(c,p,wide);
  if(!game.done) {
    c.translate(ball.x,ball.y);
    oval(c,0,14,26,13,'#44211277');
    c.rotate(ball.spin-(wide?Math.PI/2:0));
    c.imageSmoothingEnabled=false;
    const frame=frames[Math.min(frames.length-1,Math.floor(curl*frames.length))]!;
    if(rival) c.filter='sepia(.7) saturate(2) hue-rotate(320deg)';
    c.drawImage(frame,-36,-36,72,72);
  }
  c.restore();
}
