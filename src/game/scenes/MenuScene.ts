import * as Phaser from 'phaser';
import { castComplete } from '../art/lateSheets';
import { drawPictures } from '../assets/ProceduralAssetGenerator';
import { bitByBit } from '../steps';
import { StoryEventAudio } from '../systems/StoryEventAudio';
import { FIRST_SHELTER, gardenPlanned, prepareGarden } from '../world/GardenPreparation';
import type { BootScene } from './BootScene';
import type { GameScene } from './GameScene';
import { rehearse } from './Rehearsal';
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
    const screen = openStartScreen(), closeCurtain = rehearse();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      screen.close();
      closeCurtain();
    });
    void this.open(screen);
  }

  private async open({ saved, start, progress }: StartScreen): Promise<void> {
    const home = saved?.lastShelterId ?? FIRST_SHELTER;
    // On the first visit this is under way already.
    const homeGround = prepareGarden(home, FIRST_SHELTER), firstGround = prepareGarden(FIRST_SHELTER);
    // After the tap nothing pauses any more. Only the message that the garden awakes has to reach the screen first.
    const told = start.then(nextFrame).then(() => patience(0));
    let tapped = false;
    void start.then(() => { tapped = true; });
    await Promise.all([this.pictures(share => progress(share * .6)), gardenPlanned()]);
    await bitByBit(drawPictures(this), told);
    progress(.7);
    const garden = await new Promise<GameScene>(takeOver => this.scene.launch(SCENE_KEYS.GAME, { takeOver }));
    // Nothing moves in there before the game begins. garden.scene.pause() would wait for the next picture.
    garden.sys.pause();
    await bitByBit(garden.plant(), told);
    (this.scene.get(SCENE_KEYS.BOOT) as BootScene).loadLaterAnimals();
    await Promise.race([start, homeGround]);
    if (!tapped) await garden.rehearse(home, told);
    if (!tapped) StoryEventAudio.prepareContext();
    const data = await start;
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
