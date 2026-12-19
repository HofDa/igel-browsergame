import { fillPhoneScreen, isTouchGameplayEnvironment } from '../input/touchDevice';
import { narrationPicker } from '../systems/Narration';
import { SaveSystem, type SaveData } from '../systems/SaveSystem';
import { StoryEventAudio } from '../systems/StoryEventAudio';

/** The game the player has tapped. Only a tap may start sound, so the audio is open already. */
export interface Start {
  loadSaved: boolean;
  audioContext: AudioContext | null;
}

export interface StartScreen {
  readonly saved: SaveData | null;
  /** Settles with the tap on a new or saved game. */
  readonly start: Promise<Start>;
  /** How far the loading is, from 0 to 1. Shown to whoever has tapped already. */
  progress(share: number): void;
  close(): void;
}

let onPage: StartScreen | undefined;

/**
 * The start screen is plain HTML and knows nothing of the engine, which a phone needs seconds to read. So it is on
 * the page long before the game is, and a tap counts from the first moment. MenuScene takes over from here.
 */
export function openStartScreen(): StartScreen {
  if (onPage) return onPage;
  document.getElementById('loading')?.remove();
  const saved = new SaveSystem().load();
  const page = document.createElement('main');
  page.className = 'title-screen';
  page.classList.toggle('touch-menu', isTouchGameplayEnvironment());
  page.innerHTML = `<header><span>Südtirol</span><h1><img src="./igel.svg" alt="IGEL"></h1><p>Reise in den Winterschlaf</p></header>
    <nav aria-label="Hauptmenü"></nav>`;
  const nav = page.querySelector('nav')!;
  const bar = document.createElement('progress');
  bar.setAttribute('aria-label', 'Garten laden');
  let preview: StoryEventAudio | undefined;
  const clearNav = () => {
    preview?.destroy();
    preview = undefined;
    nav.replaceChildren();
    nav.className = '';
  };
  let choose!: (start: Start) => void;
  const start = new Promise<Start>(resolve => { choose = resolve; });
  let chosen = false;
  const begin = (loadSaved: boolean) => {
    if (chosen) return;
    chosen = true;
    fillPhoneScreen();
    choose({loadSaved, audioContext: StoryEventAudio.startContext()});
    clearNav();
    const wait = document.createElement('p');
    wait.className = 'menu-wait';
    wait.setAttribute('role', 'status');
    wait.append('Der Garten erwacht …', bar);
    nav.append(wait);
  };
  const button = (label: string, click: () => void) => {
    const item = document.createElement('button');
    item.textContent = label;
    item.onclick = click;
    nav.appendChild(item);
  };
  const labs = () => {
    clearNav();
    nav.classList.add('labs');
    const modes = [
      ['Nahrungssuche', 'forage'], ['Hindernisse', 'barriers'], ['Wasser', 'water'],
      ['Uhu', 'predator-owl'], ['Fuchs', 'predator-fox'], ['Dachs', 'predator-badger'], ['Tiersprachen', 'voices']
    ] as const;
    for (const [label, mode] of modes) button(label, () => { location.search = '?scene=' + mode; });
    button('Zurück', home);
  };
  const home = () => {
    clearNav();
    nav.className = saved ? 'home saved' : 'home';
    if (saved) {
      button(saved.missions.spring ? 'Frühlingsbilanz' : `Weiter · Nacht ${saved.night} · ${saved.weightGrams} g`, () => begin(true));
    }
    button('Neues Spiel', () => {
      if (!saved) return begin(false);
      clearNav();
      button('Spielstand ersetzen', () => begin(false));
      button('Abbrechen', home);
    });
    nav.append(narrationPicker(() => {
      StoryEventAudio.enablePlaybackSession();
      preview ??= new StoryEventAudio(StoryEventAudio.startContext(), false);
      return preview.narration;
    }));
    const secondary = document.createElement('div');
    secondary.className = 'menu-secondary';
    for (const [label, click] of [
      ['Welt gestalten', () => { location.search = '?scene=editor'; }],
      ['Testgärten', labs]
    ] as const) {
      const item = document.createElement('button');
      item.textContent = label;
      item.onclick = click;
      secondary.appendChild(item);
    }
    nav.appendChild(secondary);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement)) begin(Boolean(saved));
  };
  home();
  document.body.appendChild(page);
  window.addEventListener('keydown', onKey);
  return onPage = {
    saved,
    start,
    progress: share => { bar.value = share; },
    close: () => {
      onPage = undefined;
      window.removeEventListener('keydown', onKey);
      clearNav();
      page.remove();
    }
  };
}
