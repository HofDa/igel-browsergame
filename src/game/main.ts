import * as Phaser from 'phaser';
import { GAME_CONFIG } from './config/gameConfig';
import { renderResolution } from './config/renderResolution';
import { evenPace } from './framePace';
import { preparePictureLoading, unpackInBackground } from './art/pictureLoading';
import { reuseSheetClips } from './art/sheetClips';
import { skipRepeatedUploads } from './art/textureUploads';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { UIScene } from './scenes/UIScene';
import { keepScreenAwake } from './screenAwake';

/** Scenes that stand alone (`?scene=birds`). Fetched on demand, like everything that is not part of the game. */
const GALLERIES = new Map<string | null, () => Promise<new () => Phaser.Scene>>([
  ['animals', async () => (await import('./scenes/AnimalGallery')).AnimalGallery],
  ['birds', async () => (await import('./scenes/BirdGallery')).BirdGallery],
  ['voices', async () => (await import('./scenes/VoiceLabScene')).VoiceLabScene]
]);

export function startGame(parent: string): Phaser.Game {
  const gallery = GALLERIES.get(new URLSearchParams(location.search).get('scene'));
  const resolution = gallery ? 2 : renderResolution();
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    width: GAME_CONFIG.display.baseWidth * resolution,
    height: GAME_CONFIG.display.baseHeight * resolution,
    backgroundColor: GAME_CONFIG.display.backgroundColor,
    render: {
      pixelArt: true,
      antialias: false,
      roundPixels: true
    },
    audio: {
      noAudio: true
    },
    // Phaser loads only 6 files at a time on Android. The game is served over HTTP/2, where more at once cost nothing.
    // Plain image elements spare a phone the detour through a blob for each of them.
    loader: { maxParallelDownloads: 32, imageLoadType: 'HTMLImageElement' },
    callbacks: {
      postBoot: game => {
        skipRepeatedUploads(game);
        unpackInBackground(game);
        evenPace(game);
      }
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      expandParent: true
    },
    input: {
      activePointers: 4,
      touch: {
        capture: true
      }
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false
      }
    },
    scene: gallery ? [] : [BootScene, MenuScene, GameScene, UIScene]
  };

  preparePictureLoading();
  reuseSheetClips();
  keepScreenAwake();
  const game = new Phaser.Game(config);
  void gallery?.().then(scene => game.scene.add('gallery', scene, true));
  return game;
}
