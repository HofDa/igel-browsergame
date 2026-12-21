import type { MobileTouchOverlay } from '../input/MobileTouchOverlay';
import { touchIconUrl, type TouchIcon } from '../input/touchIcons';
import { statIcon, type StatIcon } from './statIcons';
import './mobile-pause.css';

function iconButton(name: StatIcon, button: HTMLButtonElement): HTMLButtonElement {
  button.insertAdjacentHTML('afterbegin', statIcon(name));
  return button;
}

/** All changes are live. Switching between pages never closes the pause or restarts the narration. */
export function mobilePause(card: HTMLElement, touch: MobileTouchOverlay, elements: {
  title: HTMLElement;
  resume: HTMLButtonElement;
  goal: HTMLElement;
  stock?: HTMLElement;
  volume: HTMLElement;
  narration: HTMLElement;
  notes: HTMLButtonElement;
  fullscreen?: HTMLButtonElement;
  menu: HTMLButtonElement;
}) {
  const { title, resume, goal, stock, volume, narration, notes, fullscreen, menu } = elements;
  card.classList.add('touch-pause');
  const head = document.createElement('header');
  const back = document.createElement('button');
  back.className = 'pause-back';
  back.setAttribute('aria-label', 'Zurück zur Pause');
  back.innerHTML = statIcon('back');
  head.append(back, title, goal, iconButton('play', resume));
  resume.className = 'resume';
  const main = document.createElement('section');
  main.className = 'pause-overview';
  const options = document.createElement('section');
  options.className = 'pause-options';
  const sound = document.createElement('div');
  sound.className = 'pause-sound';
  sound.append(volume, narration);
  const links = document.createElement('nav');
  const settings = document.createElement('button');
  settings.textContent = 'Steuerung';
  links.append(iconButton('controls', settings), iconButton('book', notes));
  if (fullscreen) links.append(fullscreen);
  links.append(iconButton('home', menu));
  if (stock) main.append(stock);
  main.append(sound, links);
  card.replaceChildren(head, main, options);

  const choices = document.createElement('div');
  function setting(label: string, key: string, values: [string, string], second: boolean, update: (value: boolean) => void) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = label;
    group.append(legend);
    values.forEach((value, i) => {
      const option = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = key;
      radio.checked = Boolean(i) === second;
      radio.onchange = () => update(Boolean(i));
      option.append(radio, value);
      group.append(option);
    });
    choices.append(group);
  }
  const prefs = touch.preferences;
  const steering = () => touch.preferences.stickMode === 'fixed'
    ? 'Nah an der Stickmitte schleichst du. Am Rand läufst du schnell.'
    : 'Der Stick folgt deinem Daumen. Zieh nur ein kleines Stück zum Schleichen.';
  setting('Stick-Seite', 'stickSide', ['Links', 'Rechts'], prefs.stickSide === 'right',
    right => touch.configure({ stickSide: right ? 'right' : 'left' }));
  setting('Stick', 'stickMode', ['Beweglich', 'Fest'], prefs.stickMode === 'fixed', fixed => {
    touch.configure({ stickMode: fixed ? 'fixed' : 'floating' });
    movementTip.data = steering();
  });
  setting('Größe', 'large', ['Normal', 'Groß'], prefs.large, large => touch.configure({ large }));
  if (typeof navigator.vibrate === 'function') {
    setting('Vibration', 'vibration', ['Aus', 'An'], prefs.vibration, vibration => touch.configure({ vibration }));
  }

  const help = document.createElement('div');
  help.className = 'touch-help';
  function tip(icon: TouchIcon, text: string) {
    const row = document.createElement('p');
    const image = document.createElement('i');
    image.style.backgroundImage = touchIconUrl(icon);
    const description = document.createTextNode(text);
    row.append(image, description);
    help.append(row);
    return description;
  }
  const movementTip = tip('uncurl', steering());
  tip('sense', 'Tippe zum Schnüffeln. Halte die Taste, um leise einer Spur zu folgen.');
  tip('eat', 'Die goldene Taste zeigt, was du tun kannst. Tippe zum Fressen, Klettern oder Schlafen.');
  tip('curl', 'Rolle dich zum Schutz vor dem Fuchs ein. Tippe erneut zum Ausrollen.');
  tip('talk', 'Tippe auf die Sprechblase, um weiterzulesen.');
  const more = document.createElement('details');
  more.innerHTML = '<summary>Spuren und Begegnungen</summary><p>Folge kleinen Pfotenabdrücken und schnüffle am Ende der Spur. Im Spurenbuch unter Notizen findest du deine Erinnerungen.</p><p>Goldene Ausrufezeichen markieren fünf Begegnungen. Jedes Abenteuer bringt dir Futter oder Moos.</p>';
  help.append(more);
  options.append(choices, help);

  const showOptions = (open: boolean) => {
    title.textContent = open ? 'Steuerung' : 'Pause';
    goal.hidden = open;
    back.hidden = !open;
    main.hidden = open;
    options.hidden = !open;
    card.scrollTop = 0;
  };
  settings.onclick = () => { showOptions(true); back.focus({ preventScroll: true }); };
  back.onclick = () => { showOptions(false); settings.focus({ preventScroll: true }); };
  showOptions(false);
}
