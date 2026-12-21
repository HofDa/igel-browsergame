import { BeutezugSaveStore } from '../beutezug/BeutezugState';
import { regionById } from '../beutezug/BeutezugWorld';
import type { ShelterId } from '../config/gameConfig';
import { fillPhoneScreen, isTouchGameplayEnvironment } from '../input/touchDevice';
import { enablePlaybackSession, startAudioContext } from '../systems/audioContext';
import { narrationPicker } from '../systems/narrationPrefs';
import type { StoryEventAudio } from '../systems/StoryEventAudio';

const CLASSIC_SAVE_KEY = 'igel_mein_erstes_jahr_save';

/** Lightweight read-only summary of a Year-1 Classic save so StartScreen doesn't bundle Year-1's 116 KB gameConfig. */
export interface ClassicSavePreview {
  night: number;
  weightGrams: number;
  lastShelterId: ShelterId;
  spring: boolean;
}

function peekClassicSave(): ClassicSavePreview | null {
  try {
    const rawText = window.localStorage?.getItem(CLASSIC_SAVE_KEY);
    if (!rawText) return null;
    const raw = JSON.parse(rawText) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return null;
    const night = typeof raw.night === 'number' && Number.isFinite(raw.night) ? Math.max(1, Math.round(raw.night)) : 1;
    const weightGrams =
      typeof raw.weightGrams === 'number' && Number.isFinite(raw.weightGrams)
        ? Math.max(120, Math.round(raw.weightGrams))
        : 240;
    const lastShelterId =
      typeof raw.lastShelterId === 'string' && raw.lastShelterId.startsWith('shelter_')
        ? (raw.lastShelterId as ShelterId)
        : ('shelter_birth_nest' as ShelterId);
    const missions = raw.missions as Record<string, unknown> | undefined;
    return { night, weightGrams, lastShelterId, spring: Boolean(missions?.spring) };
  } catch {
    return null;
  }
}

/** The game the player has tapped. Only a tap may start sound, so the audio is open already. */
export interface Start {
  mode: 'beutezug' | 'classic';
  loadSaved: boolean;
  audioContext: AudioContext | null;
}

export interface StartScreen {
  readonly saved: ClassicSavePreview | null;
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
  const classicOnly = new URLSearchParams(location.search).get('mode') === 'classic';
  const saved = peekClassicSave();
  const bzSaved = new BeutezugSaveStore().load();
  const page = document.createElement('main');
  page.className = classicOnly ? 'title-screen' : 'title-screen beutezug-cover';
  page.classList.toggle('touch-menu', isTouchGameplayEnvironment());
  page.innerHTML = classicOnly
    ? `<header><span>Südtirol</span><h1><img src="./igel.svg" alt="IGEL"></h1><p>Reise in den Winterschlaf</p></header>
       <nav aria-label="Hauptmenü"></nav>`
    : `<header><span>Südtirol · Jahr 2</span><h1><img src="./igel.svg" alt="IGEL"></h1><p>&amp; STONEY · Der große Südtirol-Beutezug</p></header>
       <nav aria-label="Hauptmenü"></nav>`;
  const nav = page.querySelector('nav')!;
  const bar = document.createElement('progress');
  bar.setAttribute('aria-label', 'Südtirol laden');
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
  const begin = (mode: 'beutezug' | 'classic', loadSaved: boolean) => {
    if (chosen) return;
    chosen = true;
    fillPhoneScreen();
    choose({ mode, loadSaved, audioContext: startAudioContext() });
    clearNav();
    const wait = document.createElement('p');
    wait.className = 'menu-wait';
    wait.setAttribute('role', 'status');
    wait.append(mode === 'beutezug' ? 'Sexten erwacht … Stoney pfeift …' : 'Der Garten erwacht …', bar);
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
    const activeSave = classicOnly ? saved : bzSaved;
    nav.className = activeSave ? 'home saved' : 'home';
    if (classicOnly) {
      if (saved) {
        button(saved.spring ? 'Frühlingsbilanz' : `Weiter · Nacht ${saved.night} · ${saved.weightGrams} g`, () => begin('classic', true));
      }
      button('Neues Spiel', () => {
        if (!saved) return begin('classic', false);
        clearNav();
        button('Spielstand ersetzen', () => begin('classic', false));
        button('Abbrechen', home);
      });
    } else {
      if (bzSaved) {
        const reg = regionById(bzSaved.currentRegion).name;
        button(`Weiter · ${reg} · ★ ${bzSaved.bankedGlitzer}`, () => begin('beutezug', true));
      }
      button('Neues Spiel', () => {
        if (!bzSaved) return begin('beutezug', false);
        clearNav();
        button('Neuen Beutezug starten', () => begin('beutezug', false));
        button('Abbrechen', home);
      });
      button('Jahr 1: Klassisch', () => begin('classic', Boolean(saved)));
    }
    nav.append(narrationPicker(async () => {
      enablePlaybackSession();
      const ctx = startAudioContext();
      if (!preview) {
        const { StoryEventAudio: AudioCtor } = await import('../systems/StoryEventAudio');
        preview = new AudioCtor(ctx, false);
      }
      return preview.narration;
    }));
    const secondary = document.createElement('div');
    secondary.className = 'menu-secondary';
    for (const [label, click] of [
      ['Welt gestalten', () => { location.search = classicOnly ? '?scene=editor' : '?scene=editor&mode=beutezug'; }],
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
    if (e.key === 'Enter' && !(e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement)) {
      if (classicOnly) begin('classic', Boolean(saved));
      else begin('beutezug', Boolean(bzSaved));
    }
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
