import * as Phaser from 'phaser';
import { castComplete } from '../art/lateSheets';
import { generateCoreFxTextures } from '../assets/CoreFxTextures';
import { BeutezugSaveStore } from '../beutezug/BeutezugState';
import { prebakeBeutezugAround } from '../beutezug/BeutezugTerrainCache';
import { BZ_START_POS } from '../beutezug/BeutezugWorld';
import { bitByBit } from '../steps';
import { prepareAudioContext } from '../systems/audioContext';
import type { BootScene } from './BootScene';
import type { GameScene } from './GameScene';
import { LOADED, SCENE_KEYS } from './SceneEvents';
import { openStartScreen, type StartScreen } from './StartScreen';

/** If the ground is not painted by then, something is wrong with the helper, and the game paints it itself. */
const GROUND_PATIENCE_MS = 15000;
/** The same for the big animals, which a saved game may meet right away. Without a connection they never come. */
const CAST_PATIENCE_MS = 60000;
const patience = (ms: number) => new Promise<void>(enough => setTimeout(enough, ms));
const nextFrame = () => new Promise<void>(go => requestAnimationFrame(() => go()));

/** Loads and plants behind the start screen until everything is there for the game that was tapped. */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.MENU);
  }

  public create(): void {
    // One picture and one shape, out of sight: so the graphics card translates its two programs now, not when the game starts.
    this.add.image(-64, -64, '__WHITE');
    this.add.rectangle(-64, -64, 8, 8, 0);
    const screen = openStartScreen();
    let closeCurtain: (() => void) | undefined;
    let alive = true;
    if (new URLSearchParams(location.search).get('mode') === 'classic') {
      void import('./Rehearsal').then(({ rehearse }) => {
        if (alive) closeCurtain = rehearse();
      });
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      alive = false;
      screen.close();
      closeCurtain?.();
    });
    void this.open(screen);
  }

  private async open({ saved, start, progress }: StartScreen): Promise<void> {
    const classicRequested = new URLSearchParams(location.search).get('mode') === 'classic';
    const told = start.then(nextFrame).then(() => patience(0));
    let tapped = false;
    void start.then(() => { tapped = true; });
    // Pre-fetch the active mode's JS chunk & off-thread terrain behind the Start Screen!
    const beutezugChunkPromise = !classicRequested ? import('../beutezug/BeutezugScene') : null;
    const classicChunksPromise = classicRequested
      ? Promise.all([import('./GameScene'), import('./UIScene')])
      : null;
    if (!classicRequested) {
      const bzSaved = new BeutezugSaveStore().load();
      void prebakeBeutezugAround(BZ_START_POS.x);
      if (bzSaved && Math.abs(bzSaved.playerX - BZ_START_POS.x) > 900) {
        void prebakeBeutezugAround(bzSaved.playerX);
      }
    }
    await this.pictures(share => progress(share * .7));
    // Queue late animal sheets immediately so they decode in parallel with scene prep!
    void (this.scene.get(SCENE_KEYS.BOOT) as BootScene).loadLaterAnimals(classicRequested);

    if (!classicRequested) {
      // Year 2 only needs the 5 tiny particle/halo FX textures (~1ms) instead of Year-1's full procedural atlases!
      generateCoreFxTextures(this);
      progress(.9);
      if (!tapped) prepareAudioContext();
      const data = await start;
      await told;
      if (data.mode === 'beutezug') {
        const [{ BeutezugScene }] = await Promise.all([
          beutezugChunkPromise ?? import('../beutezug/BeutezugScene'),
          // Only saved games starting in western valleys wait for valleys 2–7 late sheets; new games in Sexten launch immediately!
          data.loadSaved ? Promise.race([castComplete(), patience(CAST_PATIENCE_MS)]) : Promise.resolve()
        ]);
        if (!this.scene.get(SCENE_KEYS.BEUTEZUG)) {
          this.scene.add(SCENE_KEYS.BEUTEZUG, BeutezugScene, false);
        }
        this.scene.start(SCENE_KEYS.BEUTEZUG, { loadSaved: data.loadSaved, audioContext: data.audioContext });
        return;
      }
      await this.launchClassic(saved, data, told);
      return;
    }

    const { drawPictures } = await import('../assets/ProceduralAssetGenerator');
    await bitByBit(drawPictures(this), told);
    progress(.9);
    if (!tapped) prepareAudioContext();
    const [, { FIRST_SHELTER, gardenPlanned, prepareGarden }] = await Promise.all([
      this.registerClassicScenes(classicChunksPromise),
      import('../world/GardenPreparation')
    ]);

    const home = saved?.lastShelterId ?? FIRST_SHELTER;
    const homeGround = prepareGarden(home, FIRST_SHELTER), firstGround = prepareGarden(FIRST_SHELTER);
    await gardenPlanned();
    const garden = await new Promise<GameScene>(takeOver => this.scene.launch(SCENE_KEYS.GAME, { takeOver }));
    garden.sys.pause();
    await bitByBit(garden.plant(), told);
    await Promise.race([start, homeGround]);
    if (!tapped) await garden.rehearse(home, told);
    const data = await start;
    await Promise.all([
      told,
      Promise.race([data.loadSaved ? homeGround : firstGround, patience(GROUND_PATIENCE_MS)]),
      data.loadSaved && Promise.race([castComplete(), patience(CAST_PATIENCE_MS)])
    ]);
    garden.begin(data);
    this.scene.stop();
  }

  private async registerClassicScenes(
    prefetched?: Promise<[typeof import('./GameScene'), typeof import('./UIScene')]> | null
  ): Promise<void> {
    if (this.scene.get(SCENE_KEYS.GAME) && this.scene.get(SCENE_KEYS.UI)) return;
    const [{ GameScene }, { UIScene }] = await (prefetched ??
      Promise.all([import('./GameScene'), import('./UIScene')]));
    if (!this.scene.get(SCENE_KEYS.GAME)) this.scene.add(SCENE_KEYS.GAME, GameScene, false);
    if (!this.scene.get(SCENE_KEYS.UI)) this.scene.add(SCENE_KEYS.UI, UIScene, false);
  }

  private async launchClassic(
    saved: StartScreen['saved'],
    data: { loadSaved: boolean; audioContext: AudioContext | null },
    told: Promise<void>
  ): Promise<void> {
    const boot = this.scene.get(SCENE_KEYS.BOOT) as BootScene;
    const [{ FIRST_SHELTER, gardenPlanned, prepareGarden }, { drawPictures }] = await Promise.all([
      import('../world/GardenPreparation'),
      import('../assets/ProceduralAssetGenerator'),
      boot.ensureClassicSheets()
    ]);
    void boot.loadLaterAnimals(true, true);
    const home = saved?.lastShelterId ?? FIRST_SHELTER;
    const homeGround = prepareGarden(home, FIRST_SHELTER), firstGround = prepareGarden(FIRST_SHELTER);
    await Promise.all([
      this.registerClassicScenes(),
      bitByBit(drawPictures(this), told),
      gardenPlanned()
    ]);
    const garden = await new Promise<GameScene>(takeOver => this.scene.launch(SCENE_KEYS.GAME, { takeOver }));
    garden.sys.pause();
    await bitByBit(garden.plant(), told);
    await Promise.all([
      told,
      Promise.race([data.loadSaved ? homeGround : firstGround, patience(GROUND_PATIENCE_MS)]),
      data.loadSaved && Promise.race([castComplete(), patience(CAST_PATIENCE_MS)])
    ]);
    garden.begin(data);
    this.scene.stop();
  }

  /** Waits for the pictures from BootScene. */
  private pictures(report: (share: number) => void): Promise<void> {
    return new Promise(done => {
      const look = () => {
        const share: number = this.registry.get(LOADED);
        report(share);
        if (share < 1) return;
        this.registry.events.off('changedata-' + LOADED, look);
        done();
      };
      this.registry.events.on('changedata-' + LOADED, look);
      look();
    });
  }
}
