import { narrationPicker } from '../systems/Narration';
import { StoryEventAudio } from '../systems/StoryEventAudio';
import * as Phaser from 'phaser';
import { SaveSystem } from '../systems/SaveSystem';
import { SCENE_KEYS } from './SceneEvents';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.MENU);
  }

  public create(): void {
    const saves = new SaveSystem();
    const saved = saves.load();
    const menu = document.createElement('main');
    menu.className = 'title-screen';
    menu.innerHTML = `<header><span>Südtirol</span><h1><img src="./igel.svg" alt="IGEL"></h1><p>Reise in den Winterschlaf</p></header>
      <nav aria-label="Hauptmenü"></nav>`;
    const nav = menu.querySelector('nav')!;
    let preview: StoryEventAudio | undefined;
    const clearNav = () => {
      preview?.destroy();
      preview = undefined;
      nav.replaceChildren();
    };
    const start = (loadSaved: boolean) => this.scene.start(SCENE_KEYS.GAME, {loadSaved, audioContext: StoryEventAudio.startContext()});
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
        ['Uhu', 'predator-owl'], ['Fuchs', 'predator-fox'], ['Dachs', 'predator-badger']
      ] as const;
      for (const [label, mode] of modes) {
        button(label, () => this.scene.start(SCENE_KEYS.REFERENCE, {mode}));
      }
      button('Tiersprachen', () => { window.location.search = '?scene=voices'; });
      button('Zurück', home);
    };
    const home = () => {
      clearNav();
      nav.classList.remove('labs');
      if (saved) {
        button(saved.missions.spring ? 'Frühlingsbilanz' : `Weiter · Nacht ${saved.night} · ${saved.weightGrams} g`, () => start(true));
      }
      button('Neues Spiel', () => {
        if (!saved) return start(false);
        clearNav();
        button('Spielstand ersetzen', () => start(false));
        button('Abbrechen', home);
      });
      nav.append(narrationPicker(() => {
        StoryEventAudio.enablePlaybackSession();
        preview ??= new StoryEventAudio(StoryEventAudio.startContext(), false);
        return preview.narration;
      }));
      button('Testgärten', labs);
      if (import.meta.env.DEV) button('Welt gestalten', () => { location.search = '?scene=editor'; });
    };
    home();
    document.body.appendChild(menu);
    this.input.keyboard?.on('keydown-ENTER', (e: KeyboardEvent) => {
      if (!(e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement)) start(Boolean(saved));
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      clearNav();
      menu.remove();
    });
  }
}
