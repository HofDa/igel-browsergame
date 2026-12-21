import { rivalDuel, planRoll, type FinishGame } from './RivalDuel';
import { CENTER, DECK, Kegeln, START, STEP } from './Kegeln';
import { laneArt, paintLane } from './KegelArt';
import type { Knock } from './MossSnooker';

export function mountKegeln(body:HTMLElement, frames:HTMLCanvasElement[], best:number,
  sound:(kind:Knock)=>void, finish:FinishGame, rivalPic:string|null, challenge=false) {
  body.classList.add('moss-game');
  body.innerHTML = `
    <dialog aria-label="Spielregeln">
      <b>Waldkegeln</b>
      <p>Tippe auf die Bahn zum Zielen. Stell den Schwung ein und drücke „Rollen“. Oder wische in Richtung der Zapfen. Je weiter, desto schneller rollt der Igel.</p>
      <p>Du hast drei Runden mit je zwei Würfen. Jeder gefällte Zapfen zählt ein Holz. Ab neun Holz bekommst du Glitzer. Schaffst du alle neun auf einmal, geht es sofort weiter.</p>
      <p>Der Igel startet jede Runde an einer anderen Stelle. Vorsicht vor der Rinne!</p>
      <p>Duell gegen Kuno Blitzigel: Ihr spielt nacheinander auf frische Zapfen. Wer nach drei Runden mehr Holz hat, gewinnt 10 ★.</p>
      <form method="dialog"><button class="bz-btn primary">Zur Bahn</button></form>
    </dialog>
    <div class="moss-score"><strong></strong><span></span><span></span></div>
    <div class="moss-surface">
      <canvas tabindex="0" aria-label="Waldkegeln. Pfeiltasten zum Zielen, Leertaste zum Rollen."></canvas>
      <section hidden><b></b><p></p><button class="bz-btn primary">Noch eine Runde</button></section>
    </div>
    <div class="moss-tools">
      <output aria-live="polite"></output>
      <label>Schwung <input type="range" min="5" max="100" value="80"></label>
      <button class="bz-btn primary">Rollen</button>
    </div>`;
  const score=body.querySelector<HTMLElement>('.moss-score')!;
  const result=body.querySelector('section')!;
  const canvas=body.querySelector('canvas')!;
  const c=canvas.getContext('2d')!;
  const hint=body.querySelector('output')!;
  const power=body.querySelector('input')!;
  const roll=body.querySelector<HTMLButtonElement>('.moss-tools button')!;
  const rules=body.querySelector('dialog')!;
  rules.onkeydown=e=>e.stopPropagation();
  const tile=laneArt();
  let player=new Kegeln(), rival=new Kegeln(), game=player;
  let strength='80', started=false;
  const duel=rivalDuel(body,'Kuno',rivalPic,status,challenge);
  let aim=CENTER, wide=false, raf=0, last=0, elapsed=0, curl=0;
  let drag:{id:number;x:number;y:number;aim:number;power:string}|undefined;
  const draw=()=>paintLane(c,tile,game,aim,wide,frames,curl,duel.cpu);
  function status() {
    score.children[0]!.textContent='Runde '+game.round+'/3';
    score.children[1]!.textContent='Wurf '+game.attempt+'/2';
    score.children[2]!.textContent=game.score+' Holz';
    duel.update(!started,player.score,rival.score);
    roll.disabled=power.disabled=game.moving||game.done||duel.cpu;
    hint.textContent=game.moving?'Igel rollt …':game.message?
      game.message+(game.attempt===1?' · Neue Runde':' · Noch '+game.pins.length+' Holz'):'Ziel antippen oder zu den Zapfen wischen';
    if(duel.active) {
      hint.textContent=(duel.cpu?'Kuno':'Du')+' · Wurf '+game.attempt+'/2'+
        (game.moving?' · rollt …':game.attempt===2?' · '+game.pins.length+' stehen':'');
    }
    if(game.done) {
      const reward=finish(player.score,duel.active?rival.score:undefined);
      if(!duel.active) best=Math.max(game.score,best);
      result.hidden=false;
      result.querySelector('b')!.textContent=game.score===27?'Volle 27!':'Bahn frei!';
      result.querySelector('p')!.textContent=game.score+' / 27 Holz · Bestwert '+best+(reward?' · +'+reward+' ★':'');
      if(duel.active) duel.result(player.score,rival.score,reward);
      hint.textContent=game.message;
      result.querySelector('button')!.focus();
    }
  }
  function tick(now:number) {
    elapsed+=Math.max(0,Math.min(.06,(now-last)/1000));
    last=now;
    const fallen=game.pins.filter(p=>p.down).length;
    while(elapsed>=STEP && game.moving) {
      if(curl<1) curl=Math.min(1,curl+STEP/.36);
      else game.step();
      elapsed-=STEP;
    }
    if(!game.moving) {
      curl=0;
      aim=CENTER;
      if(game.cleared) sound('pot');
      if(duel.active) {
        if(game.attempt===1 || game.done) {
          if(!duel.cpu || !game.done) duel.cpu=!duel.cpu;
          game=duel.cpu?rival:player;
        }
        if(duel.cpu && !game.done) {
          const shot=planRoll(game);
          aim=shot.aim;
          power.value=String(shot.power);
          duel.wait(launch);
        } else power.value=strength;
      }
      status();
    } else {
      if(game.pins.filter(p=>p.down).length>fallen) sound('hit');
      raf=requestAnimationFrame(tick);
    }
    draw();
  }
  function launch() {
    if(game.moving||game.done||drag||rules.open) return;
    started=true;
    if(!duel.cpu) strength=power.value;
    game.roll(aim,Number(power.value)/100);
    sound('strike');
    status();
    last=performance.now();
    elapsed=0;
    raf=requestAnimationFrame(tick);
  }
  function cancel() {
    if(!drag) return;
    aim=drag.aim;
    power.value=drag.power;
    drag=undefined;
    draw();
  }
  const resize=new ResizeObserver(()=>{
    cancel();
    wide=canvas.clientWidth>canvas.clientHeight;
    canvas.width=wide?1280:696;
    canvas.height=wide?696:1280;
    draw();
  });
  resize.observe(canvas);
  function point(e:PointerEvent) {
    const rect=canvas.getBoundingClientRect();
    const u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height;
    return wide?{x:v*348,y:(1-u)*640}:{x:u*348,y:v*640};
  }
  const clamp=(x:number)=>Math.max(0,Math.min(348,x));
  canvas.onpointerdown=e=>{
    if(duel.cpu||game.moving||game.done||drag||e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={...point(e),id:e.pointerId,aim,power:power.value};
  };
  function swipe(e:PointerEvent) {
    if(!drag||drag.id!==e.pointerId) return false;
    const p=point(e), distance=drag.y-p.y;
    if(distance<35) {
      power.value=drag.power;
      aim=clamp(p.x);
    } else {
      aim=clamp(game.ball.x+(p.x-drag.x)*(START-DECK)/distance);
      power.value=String(Math.round(distance/2.5));
    }
    draw();
    return distance>=35;
  }
  canvas.onpointermove=swipe;
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId) return;
    const fire=swipe(e);
    drag=undefined;
    if(fire) launch();
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId) cancel();};
  const key=(e:KeyboardEvent)=>{
    if(duel.cpu) return;
    if(game.moving||game.done||drag||rules.open) return;
    if(e.code==='Space' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault(); launch();
    } else if(e.target!==power && e.key.startsWith('Arrow')) {
      e.preventDefault();
      aim=clamp(aim+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)*(e.shiftKey?1:5));
      draw();
    }
  };
  roll.onclick=launch;
  result.querySelector('button')!.onclick=()=>{
    duel.cpu=started=false;
    player=game=new Kegeln();
    rival=new Kegeln();
    power.value='80';
    result.hidden=true;
    status(); draw();
  };
  status();
  window.addEventListener('keydown',key);
  window.addEventListener('blur',cancel);
  return ()=>{
    duel.stop();
    resize.disconnect();
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown',key);
    window.removeEventListener('blur',cancel);
  };
}
