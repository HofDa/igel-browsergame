import type { Narration } from '../systems/Narration';
import { storyIntro } from '../systems/AutumnChapters';
import { stories, switchLamp } from '../systems/GardenStories';

export function storyChallenge(card: HTMLElement, index: number, portrait: string, trails: number, answered: number,
  narration: Narration, finish: (moss: boolean) => void, leave: () => void) {
  const story = stories[index]!;
  card.classList.add('story-card');
  let timer = 0;
  const clear = () => window.clearInterval(timer);
  function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', parent: HTMLElement = card) {
    const n = document.createElement(tag);
    n.textContent = text;
    parent.append(n);
    return n;
  }
  function button(label: string, click: () => void, parent = card) {
    const b = node('button', label, parent);
    b.onclick = click;
    return b;
  }
  const image = node('img');
  image.src = portrait;
  if (index === 0 || index === 1 || index === 3) image.className = "small-animal";
  image.alt = '';
  node('strong', story.place);
  node('h2', story.title);
  const scene = node('div');
  const intro = storyIntro(index, story.intro, trails, answered);
  void narration.read(intro, node('p', intro, scene));
  button('Helfen', play, scene);
  button('Später', leave, scene);
  function win() {
    clear();
    scene.replaceChildren();
    void narration.read(story.ending, node('p', story.ending, scene));
    const fact = node('p', story.fact, scene);
    fact.className = 'story-fact';
    node('p', 'Du kannst sofort fressen oder Moos für dein Winternest mitnehmen. Was wählst du?', scene);
    button('Käfer fressen', () => finish(false), scene);
    button('Moos sammeln · 10 g weniger Verlust', () => finish(true), scene);
    card.scrollTop = 0;
  }
  function play() {
    narration.stop();
    clear();
    scene.replaceChildren();
    node('p', story.instruction, scene);
    const status = node('strong', '', scene);
    status.setAttribute('aria-live', 'polite');
    const board = node('div', '', scene);
    board.className = 'story-board';
    button('Neu versuchen', play, scene);
    button('Zurück in den Garten', leave, scene);
    card.scrollTop = 0;
    const cells = (n: number, click: (i: number) => void) =>
      Array.from({length:n}, (_, i) => button('?', () => click(i), board));

    if (index === 0) {
      const pattern = Array.from({length: 4}, () => Math.floor(Math.random() * 3));
      let step = -1;
      const keys = cells(3, i => {
        if (i !== pattern[step]) {
          status.textContent = 'Anders geklopft! Hör noch einmal hin.';
          keys.forEach(k => k.disabled = true);
          timer = window.setTimeout(play, 1100);
        } else if (++step === pattern.length) win();
        else status.textContent = 'Richtig · ' + step + '/4';
      });
      keys.forEach((key, i) => { key.textContent = ['Links','Mitte','Rechts'][i]!; key.disabled = true; });
      status.textContent = 'Rosi klopft …';
      timer = window.setInterval(() => {
        step++;
        keys.forEach(k => k.classList.remove('lit'));
        if (step === pattern.length * 2) {
          clear();
          step = 0;
          keys.forEach(k => k.disabled = false);
          status.textContent = 'Du bist dran · 0/4';
        } else if (step % 2 === 0) keys[pattern[step / 2]!]!.classList.add('lit');
      }, 430);
    } else if (index === 1) {
      const path = [0];
      const stones = cells(9, i => {
        const last = path[path.length - 1]!;
        if (Math.abs(i % 3 - last % 3) + Math.abs(Math.floor(i / 3) - Math.floor(last / 3)) !== 1) {
          status.textContent = 'Nur zum Nachbarstein springen.';
          return;
        }
        path.push(i);
        if (i === 8 && path.length === 9) return win();
        draw();
      });
      function draw() {
        status.textContent = path.includes(8) ? 'Zu früh am Ufer! Versuch es erneut.' : path.length + '/9 Steine';
        stones.forEach((stone, i) => {
          stone.textContent = i === path[path.length - 1] ? 'Maus' : i === 8 ? 'Ufer' : path.includes(i) ? '✓' : '●';
          stone.disabled = path.includes(i) || path.includes(8);
          stone.classList.toggle('lit', path.includes(i));
        });
      }
      draw();
    } else if (index === 2) {
      board.style.gridTemplateColumns = '1fr';
      let steps = 0;
      let beat = 0;
      let moved = false;
      const draw = () => {
        status.textContent = (beat % 2 === 0 ? 'Lauscht' : 'Schläft') + ' · ' + steps + '/6';
        sneak.classList.toggle('lit', beat % 2 === 1 && !moved);
      };
      const sneak = button('Schritt', () => {
        if (moved) return;
        moved = true;
        steps = beat % 2 === 0 ? Math.max(0, steps - 2) : steps + 1;
        if (steps === 6) win();
        else draw();
      }, board);
      node('p', 'Ein Schritt pro Schlafphase.', board);
      draw();
      timer = window.setInterval(() => { beat++; moved = false; draw(); }, 950);
    } else if (index === 3) {
      let lights = [0, 4, 7].reduce(switchLamp, 0);
      const lamps = cells(9, i => {
        lights = switchLamp(lights, i);
        if (!lights) win();
        else draw();
      });
      function draw() {
        status.textContent = 'Noch ' + (lights.toString(2).split('1').length - 1) + ' an';
        lamps.forEach((lamp, i) => {
          const lit = Boolean(lights & (1 << i));
          lamp.textContent = lit ? 'An' : 'Aus';
          lamp.classList.toggle('lit', lit);
        });
      }
      draw();
    } else {
      board.style.gridTemplateColumns = 'repeat(4,1fr)';
      const tokens = ['✦','◆','▲','●','✦','◆','▲','●'];
      for (let i = 7; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tokens[i], tokens[j]] = [tokens[j]!, tokens[i]!];
      }
      let first = -1, pairs = 0, tries = 0, busy = false;
      status.textContent = '0/4 Paare · 8 Versuche';
      const cards = cells(8, i => {
        if (busy) return;
        const c = cards[i]!;
        c.textContent = tokens[i]!;
        c.classList.add('lit');
        c.disabled = true;
        if (first < 0) { first = i; return; }
        tries++;
        if (tokens[i] === tokens[first]) {
          first = -1;
          if (++pairs === 4) return win();
        } else {
          busy = true;
          timer = window.setTimeout(() => {
            for (const tile of [c, cards[first]!]) {
              tile.disabled = false;
              tile.classList.remove('lit');
              tile.textContent = '?';
            }
            first = -1;
            busy = false;
          }, 800);
        }
        status.textContent = pairs + '/4 Paare · ' + (8 - tries) + ' Versuche';
        if (tries === 8) {
          clear();
          busy = true;
          status.textContent = 'Der Wind verwischt die Spuren. Versuch es erneut.';
        }
      });
    }
  }
  return clear;
}
