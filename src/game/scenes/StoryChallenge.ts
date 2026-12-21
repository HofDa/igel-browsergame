import { getNarrationMode, type Narration } from '../systems/Narration';
import { stories, storyIntroScene, switchLamp } from '../systems/GardenStories';
import { CAST, prose, scene as scriptScene, type Beat } from '../story/Script';
import { statIcon } from './statIcons';
import '../story/comic-bubbles.css';

/** Rosi's Ruhepuls: the pulse steps, one slower breath per step, and what she says at each. */
export const RUHEPULS = {
  pulse: [200, 130, 70, 30, 12],
  breathMs: [1400, 2200, 3100, 4000],
  says: [
    'Du klingst wie ein defekter Rasenmäher.',
    'Besser. Immer noch viel zu lebendig.',
    'Langsamer. Denk an gar nichts. Fällt dir bestimmt leicht.',
    'Fast scheintot. Gleich bist du mir sympathisch.'
  ],
  early: 'Nicht hetzen. Wir üben Koma, keinen Sprint.',
  decoys: [
    ['Laufkäfer (+40 g!)', 'Für einen Käfer riskierst du den Herztod. Typisch.'],
    ['Rascheln! Einrollen!', 'Das war ein Blatt, du Nervenbündel.']
  ]
} as const;

/** A scene as comic bubbles on the story card: left/right speech balloons, thought clouds, captions and sound words. */
function beatsInto(parent: HTMLElement, beats: readonly Beat[]): HTMLElement {
  const stack = document.createElement('div');
  stack.className = 'story-beats';
  for (const beat of beats) {
    const p = document.createElement('p');
    p.className = 'story-beat story-beat-' + beat.kind;
    if (beat.kind === 'say' || beat.kind === 'memory') {
      if (beat.kind === 'say' && beat.who === 'Ich') p.dataset.self = 'true';
      const who = document.createElement('b');
      who.textContent = (beat.kind === 'memory' ? '☁️ ' : '') + (beat.who ?? '') + ': ';
      p.append(who, '„' + beat.text + '“');
    } else {
      p.textContent = (beat.kind === 'think' ? '💭 ' : '') + beat.text;
    }
    stack.append(p);
  }
  parent.append(stack);
  return stack;
}

export function storyChallenge(card: HTMLElement, index: number, portrait: string, trails: number, answered: number,
  narration: Narration, finish: (moss: boolean) => void, leave: () => void) {
  const story = stories[index]!;
  card.classList.add('story-card');
  const touch = Boolean(card.closest('.journey-ui.mobile'));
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
  void answered;
  const intro = scriptScene(storyIntroScene(index, trails));
  const introBox = beatsInto(scene, intro);
  const voiceBeats = (beats: readonly Beat[], container: HTMLElement) => {
    if (getNarrationMode() === 'animal') {
      const spoken = beats.filter(b => b.kind === 'say');
      if (spoken.length) {
        void narration.playAnimalConversation(
          spoken.slice(0, 3).map(b => ({ speaker: (b.who ? CAST[b.who]?.voice : undefined) ?? 'hedgehog', text: b.text }))
        );
        return;
      }
    }
    void narration.read(prose(beats), container);
  };
  voiceBeats(intro, introBox);
  function actionRow() {
    if (!touch) return scene;
    const row = node('footer', '', scene);
    row.className = 'story-actions';
    return row;
  }
  const actions = actionRow();
  button(index === 0 ? 'Puls runter' : 'Helfen', play, actions);
  button('Später', leave, actions);
  function win() {
    clear();
    scene.replaceChildren();
    const ending = scriptScene(story.ending);
    voiceBeats(ending, beatsInto(scene, ending));
    const fact = node('p', story.fact, scene);
    fact.className = 'story-fact';
    node('p', 'Käfer jetzt oder Moos fürs Winternest. Beides geht nicht, das wäre ja Wohlstand.', scene);
    const rewards = actionRow();
    const beetle = button('Käfer fressen', () => finish(false), rewards);
    const moss = button(touch ? 'Moos sammeln' : 'Moos sammeln · 10 g weniger Verlust', () => finish(true), rewards);
    if (touch) {
      rewards.classList.add('story-rewards');
      beetle.insertAdjacentHTML('afterbegin', statIcon('meal'));
      moss.insertAdjacentHTML('afterbegin', statIcon('moss'));
      node('small', 'Energie & Gewicht', beetle);
      node('small', '10 g weniger Verlust', moss);
    }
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

    // Judge a timed tap on contact, even if the player lifts during the next phase.
    // Non-pointer activation (keyboard or voice control) still sends a click.
    function timedButton(press: () => void) {
      const b = button('', press, board);
      const label = node('span', '', b);
      const meter = touch ? node('i', '', b) : null;
      if (touch) {
        b.className = 'story-timed';
        let held: number | undefined;
        b.onpointerdown = e => {
          if (e.button !== 0 || held !== undefined) return;
          e.preventDefault();
          held = e.pointerId;
          b.setPointerCapture(held);
          press();
        };
        b.onlostpointercapture = e => { if (held === e.pointerId) held = undefined; };
        b.onclick = e => { if (!e.detail) press(); };
      }
      let countdown: Animation | undefined;
      return (text: string, lit: boolean, ms: number) => {
        label.textContent = text;
        b.classList.toggle('lit', lit);
        countdown?.cancel();
        if (meter && ms > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          countdown = meter.animate({ transform: ['scaleX(1)', 'scaleX(0)'] }, { duration: ms, fill: 'forwards' });
        }
      };
    }

    if (index === 0) {
      // Ruhepuls: tap once while breathing out at each step. Every breath is slower than the last,
      // so the impatient tap too early; from the second step decoys flash up and must be ignored.
      board.style.gridTemplateColumns = '1fr';
      const {pulse, breathMs, says, early, decoys} = RUHEPULS;
      const rosi = node('p', '', board);
      rosi.className = 'story-rosi';
      const breathe = timedButton(tap);
      const decoy = button('', () => {
        decoy.hidden = true;
        setback(decoyLine);
      }, board);
      decoy.hidden = true;
      let level = 0, start = performance.now(), phase = -1, decoyLine = '', decoyAt = 0;
      const say = (line: string) => { rosi.textContent = 'Rosi: „' + line + '“'; };
      function setback(line: string) {
        level = Math.max(0, level - 1);
        start = performance.now();
        phase = -1;
        say(line);
        draw(start);
      }
      function tap() {
        // Use the phase actually shown, including when a frame is late.
        if (phase % 2 !== 1) return setback(early);
        if (++level === breathMs.length) {
          status.textContent = 'Puls ' + pulse[level] + ' · scheintot';
          return win();
        }
        start = performance.now();
        say(says[level]!);
        draw(start);
      }
      function draw(now: number) {
        const half = breathMs[level]! / 2;
        const current = Math.floor((now - start) / half);
        if (current !== phase) {
          phase = current;
          const out = phase % 2 === 1;
          const label = out ? 'Ausatmen' : 'Einatmen';
          status.textContent = 'Puls ' + pulse[level] + ' · ' + label;
          breathe(label, out, half - (now - start) % half);
        }
        if (!decoy.hidden && now > decoyAt + 1300) decoy.hidden = true;
        if (level >= 1 && decoy.hidden && now > decoyAt + 2600 && Math.random() < .03) {
          const [label, line] = decoys[Math.floor(Math.random() * decoys.length)]!;
          decoy.textContent = label;
          decoyLine = line;
          decoyAt = now;
          decoy.hidden = false;
        }
      }
      say(says[0]);
      draw(start);
      timer = window.setInterval(() => draw(performance.now()), 80);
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
        sneak(moved && touch ? (beat % 2 ? '✓ Schritt' : 'Zu laut!') : 'Schritt', beat % 2 === 1 && !moved, moved ? 0 : 950);
      };
      const sneak = timedButton(() => {
        if (moved) return;
        moved = true;
        steps = beat % 2 === 0 ? Math.max(0, steps - 2) : steps + 1;
        if (steps === 6) win();
        else draw();
      });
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
          lamp.title = 'Kontakt ' + (i + 1);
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
          status.textContent = 'Der Wind verwischt die Spuren. Igel Pop findet das lustig. Versuch es erneut.';
        }
      });
    }
  }
  return clear;
}
