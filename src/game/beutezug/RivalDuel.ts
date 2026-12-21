import { DECK, START, type Kegeln } from './Kegeln';
import type { MossFrame } from './MossSnooker';

export type FinishGame = (score:number, opponent?:number)=>number;

/** Gitti aims at a legal, visible shell, favouring higher-value colours. */
export function planStroke(frame:MossFrame) {
  const choices = frame.balls.filter(b=>!b.out && frame.legal(b)).map(b=>{
    const angle=frame.aimAt(b);
    const clear=frame.trace(angle).hit===b;
    const distance=Math.hypot(b.x-frame.cue.x,b.y-frame.cue.y);
    return {angle,rank:(clear?10:0)+b.value-distance/400+Math.random()*.55};
  });
  const best=choices.sort((a,b)=>b.rank-a.rank)[0]!;
  return {angle:best.angle+(Math.random()-.5)*.045,power:56+Math.floor(Math.random()*28)};
}

/** Pick a gap on a full rack, then aim through the densest group left standing. */
export function planRoll(game:Kegeln) {
  const {x}=game.ball;
  const targets=game.pins.map(p=>x+(p.x-x)*(START-DECK)/(START-p.y));
  const density=(t:number)=>targets.filter(o=>Math.abs(t-o)<40).length;
  const line=game.attempt===1 ? 174+(Math.random()<.5?-18:18) :
    targets.sort((a,b)=>density(b)-density(a))[0]!;
  return {aim:line+(Math.random()-.5)*29,power:60+Math.floor(Math.random()*38)};
}

export function rivalDuel(body:HTMLElement,name:string,portrait:string|null,refresh:()=>void, challenge:boolean) {
  const score=body.querySelector<HTMLElement>('.moss-score')!;
  const button=document.createElement('button');
  button.className='bz-btn duel-button';
  const face=document.createElement('img');
  face.alt='';
  if(name==='Kuno') face.className='kuno-face';
  if(portrait) face.src=portrait;
  const rules=body.querySelector('dialog')!;
  let timer=0;
  const duel={
    active:challenge,
    cpu:false,
    update(start:boolean,player:number,rival:number) {
      button.hidden=!start;
      button.textContent=duel.active?'Solo spielen':'Gegen '+name;
      if(portrait && start) button.prepend(face);
      score.classList.toggle('duel-ready',start);
      if(!duel.active) return;
      if(start) score.children[0]!.textContent="Duell · Du zuerst";
      score.children[1]!.textContent='Du '+player;
      score.children[2]!.textContent=name+' '+rival;
      if(portrait && duel.cpu && !start) score.children[2]!.prepend(face);
      score.children[1]!.classList.toggle('duel-turn',!duel.cpu);
      score.children[2]!.classList.toggle('duel-turn',duel.cpu);
    },
    wait(play:()=>void) {
      function ready() {
        if(rules.open || document.hidden) timer=window.setTimeout(ready,250);
        else play();
      }
      timer=window.setTimeout(ready,950);
    },
    result(player:number,rival:number,reward:number) {
      const section=body.querySelector('section')!;
      section.querySelector('b')!.textContent=player===rival?'Unentschieden':player>rival?'Du gewinnst!':name+' gewinnt!';
      section.querySelector('p')!.textContent='Du '+player+' : '+rival+' '+name+(reward?' · +'+reward+' ★':'');
    },
    stop(){ window.clearTimeout(timer); }
  };
  button.onclick=()=>{
    duel.active=!duel.active;
    for (const cell of score.children) cell.classList.remove('duel-turn');
    button.blur();
    refresh();
  };
  score.append(button);
  return duel;
}
