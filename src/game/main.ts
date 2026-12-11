import * as Phaser from 'phaser';
import { GAME_CONFIG } from './config/gameConfig';
import { renderResolution } from './config/renderResolution';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { ReferenceGardenScene } from './scenes/ReferenceGardenScene';
import { ShowcaseScene } from './scenes/ShowcaseScene';
import { UIScene } from './scenes/UIScene';

export function startGame(parent: string): Phaser.Game {
  const resolution = renderResolution();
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
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false
      }
    },
    scene: [BootScene, MenuScene, GameScene, UIScene, ReferenceGardenScene, ShowcaseScene]
  };

  return new Phaser.Game(config);
}
