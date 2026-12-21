import { rivalDuel, planStroke, type FinishGame } from './RivalDuel';
import { COLORS, HEIGHT, MossFrame, NAMES, WIDTH, type Knock, type Point } from './MossSnooker';
import { CURL_SECONDS, mossTable, paintTable } from './MossTable';
import './moss-game.css';

export function mountMossGame(body:HTMLElement, best:number, sound:(kind:Knock)=>void, finish:FinishGame, rivalPic:string|null, challenge=false) {
  body.classList.add('moss-game');
  body.innerHTML = `
    <dialog aria-label="Spielregeln">
      <b>Moos-Snooker</b>
      <p>Tippe eine Assel an, stell die Stärke ein und drücke „Stoßen“. Oder zieh auf dem Tisch zurück und lass los.</p>
      <p>Versenke Rot (1). Danach darfst du eine Farbe spielen. Sie kommt wieder auf den Tisch.</p>
      <p>Nach der letzten Bonuschance räumst du ab: Gelb (2), Blau (3), Violett (4).</p>
      <p>Verfehlt, falsche Farbe oder Weiß versenkt? Das kostet bis zu 2 Punkte.</p>
      <p>Duell gegen Gitti die Fuchs-Wirtin: Nach Rot bleibt dir der Bonusstoß. Sonst wechselt ihr nach jedem Stoß. Wer mehr Punkte hat, gewinnt 10 ★.</p>
      <form method="dialog"><button class="bz-btn primary">Zum Tisch</button></form>
    </dialog>
    <div class="moss-score"><strong></strong><span></span><span></span></div>
    <div class="moss-surface">
      <canvas tabindex="0" aria-label="Moos-Snooker. Mit den Pfeiltasten zielen, mit Leertaste stoßen."></canvas>
      <section hidden><b>Alle im Nest!</b><p></p><button class="bz-btn primary">Noch eine Runde</button></section>
    </div>
    <div class="moss-tools">
      <output aria-live="polite"></output>
      <label>Stärke <input type="range" min="5" max="100" step="1" value="65"></label>
      <button class="bz-btn primary">Stoßen</button>
    </div>`;
  const rules = body.querySelector('dialog')!;
  // Keep the rules dialog's Escape key out of the overworld pause handler.
  rules.onkeydown = e => e.stopPropagation();
  const score = body.querySelector<HTMLElement>('.moss-score')!;
  const canvas = body.querySelector('canvas')!;
  const c = canvas.getContext('2d')!;
  const result = body.querySelector('section')!;
  const shoot = body.querySelector<HTMLButtonElement>('.moss-tools button')!;
  const hint = body.querySelector('output')!;
  const power = body.querySelector('input')!;
  const table = mossTable();
  let frame = new MossFrame(sound);
  let angle = frame.aimAt(frame.balls[1]!);
  let drag: (Point & {id:number; initial:number; strength:string}) | undefined;
  let portrait = false;
  let raf = 0;
  let last = 0;
  let remainder = 0;
  // At the start of each frame the woodlice walk onto their spots and roll up. Any touch or shot cuts it short.
  let openedAt = -Infinity, opening = 0;
  const openingTime = () => {
    const t = (performance.now()-openedAt)/1000;
    return t < CURL_SECONDS ? t : undefined;
  };
  const draw = () => paintTable(c,table,frame,angle,Number(power.value)/100,portrait,openingTime());
  function rollUp() {
    cancelAnimationFrame(opening);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return draw();
    frame.balls.forEach((b,i) => { b.roll = i*2.4 + 0.7; });
    openedAt = performance.now();
    const play = () => { draw(); if (openingTime() !== undefined) opening = requestAnimationFrame(play); };
    play();
  }
  function wakeUp() {
    if (openingTime() === undefined) return;
    cancelAnimationFrame(opening);
    openedAt = -Infinity;
    draw();
  }

  function cancel() {
    if (!drag) return;
    angle = drag.initial;
    power.value = drag.strength;
    drag = undefined;
    draw();
  }
  const resize = new ResizeObserver(() => {
    const vertical = canvas.clientHeight > canvas.clientWidth;
    if (canvas.width !== 300 && vertical === portrait) return;
    cancel();
    portrait = vertical;
    canvas.width = (portrait ? HEIGHT : WIDTH)*2;
    canvas.height = (portrait ? WIDTH : HEIGHT)*2;
    draw();
  });
  resize.observe(canvas);

  const duel = rivalDuel(body,'Gitti',rivalPic,status,challenge);
  let player = 0, rival = 0, strength = '65';
  function status() {
    const target = frame.target;
    const label = score.querySelector('strong')!;
    label.textContent = target === -1 ? 'Farbe frei' : target ? NAMES[target]! + ' dran' : 'Geschafft';
    label.style.color = target > 0 ? COLORS[target]! : '#ffde8a';
    score.children[1]!.textContent = frame.score + ' P.';
    score.children[2]!.textContent = frame.shots + (frame.shots === 1 ? ' Stoß' : ' Stöße');
    duel.update(!frame.shots,player,rival);
    shoot.disabled = power.disabled = !target || frame.moving || duel.cpu;
    if (duel.active && target) {
      hint.textContent = (frame.message ? frame.message+' · ' : '') +
        (duel.cpu ? (frame.moving?'Gitti stößt':'Gitti zielt …') : target<0?'Dein Bonusstoß':'Du bist dran');
      return;
    }
    if (frame.moving) { hint.textContent = 'Die Asseln rollen …'; return; }
    const response = frame.message ? frame.message + ' · ' : '';
    hint.textContent = response + (!frame.shots ? 'Assel antippen oder zurückziehen' :
      target < 0 ? 'Eine Farbe wählen. Sie kommt zurück.' :
      target === 1 ? 'Rot vor Farbe' : 'Gelb → Blau → Violett');
    if (!target) {
      const reward = finish(duel.active?player:frame.score,duel.active?rival:undefined);
      if (!duel.active) best = Math.max(best,frame.score);
      result.hidden = false;
      result.querySelector('p')!.textContent = frame.score + ' Punkte · Bestwert ' + best + ' · +' + reward + ' ★';
      if (duel.active) duel.result(player,rival,reward);
      hint.textContent = 'Die Kugelasseln schlafen.';
      result.querySelector('button')!.focus();
    }
  }

  function tick(now:number) {
    remainder += Math.min(0.06, (now-last)/1000);
    last = now;
    while (remainder >= 1/180 && frame.moving) {
      frame.step();
      remainder -= 1/180;
    }
    draw();
    if (frame.moving) raf = requestAnimationFrame(tick);
    else {
      if (duel.active) {
        if (duel.cpu) rival=frame.score;
        else player=frame.score;
        if (frame.target && frame.target!==-1) duel.cpu=!duel.cpu;
        frame.score=duel.cpu?rival:player;
        if (frame.target && duel.cpu) {
          const shot=planStroke(frame);
          angle=shot.angle;
          power.value=String(shot.power);
          duel.wait(strike);
        } else power.value=strength;
        draw();
      }
      status();
    }
  }
  function strike() {
    if (drag || frame.moving || !frame.target) return;
    wakeUp();
    if (!duel.cpu) strength=power.value;
    frame.shoot(angle,Number(power.value)/100);
    status();
    last = performance.now();
    remainder = 0;
    raf = requestAnimationFrame(tick);
  }
  function point(e:PointerEvent) {
    const box = canvas.getBoundingClientRect();
    const u = (e.clientX-box.left)/box.width, v = (e.clientY-box.top)/box.height;
    return portrait ? {x:(1-v)*WIDTH,y:u*HEIGHT} : {x:u*WIDTH,y:v*HEIGHT};
  }
  function pull(e:PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return false;
    const p = point(e);
    const dx = drag.x-p.x, dy = drag.y-p.y;
    const distance = Math.hypot(dx,dy);
    if (distance < 12) {
      angle = drag.initial;
      power.value = drag.strength;
      draw();
      return false;
    }
    angle = Math.atan2(dy,dx);
    power.value = String(Math.round(distance*0.72));
    draw();
    return true;
  }
  canvas.onpointerdown = e => {
    if (duel.cpu || drag || e.button !== 0 || !frame.target || frame.moving) return;
    wakeUp();
    canvas.setPointerCapture(e.pointerId);
    drag = {...point(e),id:e.pointerId,initial:angle,strength:power.value};
  };
  canvas.onpointermove = pull;
  canvas.onpointercancel = canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) cancel(); };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    const release = pull(e);
    drag = undefined;
    if (release) return strike();
    const p = point(e);
    let distance = 25;
    angle = Math.atan2(p.y-frame.cue.y,p.x-frame.cue.x);
    for (const b of frame.balls) {
      const d = Math.hypot(p.x-b.x,p.y-b.y);
      if (b.value && !b.out && d < distance) {
        distance = d;
        angle = frame.aimAt(b);
      }
    }
    draw();
  };
  const key = (e:KeyboardEvent) => {
    if (duel.cpu || rules.open || frame.moving || drag || !frame.target) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (e.target === power) return;
      e.preventDefault();
      wakeUp();
      angle += (e.key === 'ArrowLeft' ? -1 : 1)*(e.shiftKey ? 0.003 : 0.02);
      draw();
    } else if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      strike();
    }
  };
  window.addEventListener('keydown',key);
  window.addEventListener('blur',cancel);
  power.oninput = draw;
  shoot.onclick = strike;
  result.querySelector('button')!.onclick = () => {
    result.hidden = true;
    duel.cpu=false;
    player=rival=0;
    result.querySelector('b')!.textContent='Alle im Nest!';
    frame = new MossFrame(sound);
    power.value = '65';
    angle = frame.aimAt(frame.balls[1]!);
    status();
    rollUp();
  };
  status();
  rollUp();
  return () => {
    duel.stop();
    cancelAnimationFrame(opening);
    resize.disconnect();
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown',key);
    window.removeEventListener('blur',cancel);
  };
}
