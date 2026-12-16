import { AnimalGallery } from './scenes/AnimalGallery';
import * as Phaser from 'phaser';
import { GAME_CONFIG } from './config/gameConfig';
import { renderResolution } from './config/renderResolution';
import { BirdGallery } from './scenes/BirdGallery';
import { VoiceLabScene } from './scenes/VoiceLabScene';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { ReferenceGardenScene } from './scenes/ReferenceGardenScene';
import { ShowcaseScene } from './scenes/ShowcaseScene';
import { UIScene } from './scenes/UIScene';

export function startGame(parent: string): Phaser.Game {
  const galleries = { animals: AnimalGallery, birds: BirdGallery, voices: VoiceLabScene } as const;
  const requested = new URLSearchParams(location.search).get('scene');
  const gallery = requested && requested in galleries ? galleries[requested as keyof typeof galleries] : null;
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
    scene: gallery ? [gallery] : [BootScene, MenuScene, GameScene, UIScene, ReferenceGardenScene, ShowcaseScene]
  };

  return new Phaser.Game(config);
}
