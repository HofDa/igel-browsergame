import * as Phaser from 'phaser';
import { HEDGEHOG_OPT_SHEET, HEDGEHOG_SHEET, loopingAsepriteTags } from '../art/artManifest';
import { setSpriteWorldScale } from '../art/spriteFrameHelper';
import { ATLAS_KEYS, FX_KEYS, PROP_FRAMES, SPRITESHEET_KEYS } from '../assets/AssetRegistry';
import { GAME_CONFIG } from '../config/gameConfig';
import { configureLogicalCamera } from '../config/renderResolution';
import { formatText, getDictionary } from '../i18n';
import { SaveSystem } from '../systems/SaveSystem';
import { SCENE_KEYS } from './SceneEvents';

interface MenuButton {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

export class MenuScene extends Phaser.Scene {
  private readonly saveSystem = new SaveSystem();
  private resetArmed = false;
  private statusText!: Phaser.GameObjects.Text;
  private continueBtn: MenuButton | null = null;
  private resetBtn: MenuButton | null = null;

  constructor() {
    super(SCENE_KEYS.MENU);
  }

  public create(): void {
    configureLogicalCamera(this.cameras.main);
    this.resetArmed = false;
    const dict = getDictionary();
    const width = GAME_CONFIG.display.baseWidth;
    const height = GAME_CONFIG.display.baseHeight;

    // Atmospheric twilight-garden backdrop
    this.add.rectangle(0, 0, width, height, 0x0d161b).setOrigin(0, 0);
    this.add.rectangle(0, height * 0.5, width, height * 0.5, 0x1a3023).setOrigin(0, 0);

    // Moon & subtle starfield
    this.add.circle(width - 96, 52, 26, 0xf2e8c4, 0.12);
    this.add.circle(width - 96, 52, 15, 0xf6eed0, 0.88);
    const stars: Array<[number, number, number]> = [
      [64, 34, 0.7],
      [142, 22, 0.5],
      [215, 48, 0.8],
      [330, 26, 0.6],
      [410, 42, 0.55],
      [485, 24, 0.75],
      [592, 92, 0.5]
    ];
    for (const [sx, sy, alpha] of stars) {
      this.add.rectangle(sx, sy, 2, 2, 0xf5f0d6, alpha);
    }

    // Connected 3/4 living garden hedge horizon from packed prop atlas
    const hedgeFrames = [
      PROP_FRAMES.HEDGE_FRONT_0,
      PROP_FRAMES.HEDGE_FRONT_1,
      PROP_FRAMES.HEDGE_FRONT_2
    ];
    for (let x = 16; x < width + 24; x += 32) {
      const frame = hedgeFrames[Math.floor(x / 32) % 3] ?? PROP_FRAMES.HEDGE_FRONT_0;
      this.add.image(x, height * 0.59, ATLAS_KEYS.PROPS, frame).setOrigin(0.5, 0.92).setAlpha(0.84);
    }

    // Cozy overhanging garden tree, lantern & warm light pool, deadwood shelter, cover bushes
    this.add
      .image(56, height - 30, ATLAS_KEYS.PROPS, PROP_FRAMES.TREE_ELDER)
      .setOrigin(0.5, 0.92)
      .setAlpha(0.85);
    this.add
      .image(566, height - 40, ATLAS_KEYS.PROPS, PROP_FRAMES.LANTERN_POST)
      .setOrigin(0.5, 0.92);
    this.add
      .image(566, height - 76, FX_KEYS.LIGHT_HALO_WARM)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.75)
      .setAlpha(0.42);
    this.add
      .image(132, height - 34, ATLAS_KEYS.PROPS, PROP_FRAMES.SHELTER_DEADWOOD_PILE)
      .setOrigin(0.5, 0.88);
    this.add
      .image(510, height - 36, ATLAS_KEYS.PROPS, PROP_FRAMES.COVER_BRAMBLE)
      .setOrigin(0.5, 0.88);
    this.add
      .image(458, height - 32, ATLAS_KEYS.PROPS, PROP_FRAMES.GRASS_TUFT_1)
      .setOrigin(0.5, 0.88);

    // Animated young hedgehog walking gently on the start screen (optimized v5 pixel-art sheet)
    const activeSheet = [HEDGEHOG_OPT_SHEET, HEDGEHOG_SHEET].find((sheet) => this.textures.exists(sheet.key));
    const useArtSheet = Boolean(activeSheet);
    const heroY = height - 42;
    const heroShadow = activeSheet
      ? this.add.ellipse(width / 2 - 140, heroY + 6, 26, 8, 0x0c1317, 0.45)
      : null;
    const heroIgel = activeSheet
      ? this.add
          .sprite(width / 2 - 140, heroY, activeSheet.key)
          .setOrigin(
            activeSheet.anchor.x / activeSheet.frame.width,
            activeSheet.anchor.y / activeSheet.frame.height
          )
      : this.add.sprite(width / 2 - 140, height - 46, SPRITESHEET_KEYS.HEDGEHOG, 24);

    if (activeSheet) {
      setSpriteWorldScale(heroIgel);
      heroIgel.anims.createFromAseprite(activeSheet.key);
      for (const tag of loopingAsepriteTags(activeSheet)) {
        const anim = heroIgel.anims.get(tag);
        if (anim) anim.repeat = -1;
      }
      heroIgel.anims.play('walk_e');
      heroIgel.anims.timeScale = 0.78;
    } else {
      heroIgel.anims.play('hedgehog_walk_e');
    }

    this.tweens.add({
      targets: heroShadow ? [heroIgel, heroShadow] : heroIgel,
      x: width / 2 + 140,
      duration: 9000,
      yoyo: true,
      repeat: -1,
      onYoyo: () => heroIgel.anims.play(useArtSheet ? 'walk_w' : 'hedgehog_walk_w'),
      onRepeat: () => heroIgel.anims.play(useArtSheet ? 'walk_e' : 'hedgehog_walk_e')
    });

    // Subtle floating fireflies
    this.add.particles(0, 0, FX_KEYS.PARTICLE_SOFT, {
      x: { min: 30, max: width - 30 },
      y: { min: 70, max: height - 60 },
      lifespan: { min: 2600, max: 4600 },
      speedX: { min: -6, max: 6 },
      speedY: { min: -8, max: 4 },
      scale: { start: 0.35, end: 0.1 },
      alpha: {
        onEmit: () => 0,
        onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.65
      },
      tint: [0xebfa96, 0xffe084],
      frequency: 420,
      maxParticles: 14
    });

    // Title card panel
    const panel = this.add.rectangle(width / 2, 179, 372, 298, 0x111e19, 0.88);
    panel.setStrokeStyle(2, 0x6c8e5e, 0.92);

    this.add
      .text(width / 2, 74, dict.title, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#f4ecd2',
        stroke: '#0c1510',
        strokeThickness: 4
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 98, dict.subtitle, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        color: '#b7cca9'
      })
      .setOrigin(0.5);

    const existingSave = this.saveSystem.load();
    let buttonY = 132;

    if (existingSave) {
      this.continueBtn = this.createButton(
        width / 2,
        buttonY,
        244,
        26,
        formatText(dict.menu.continueGame, { night: existingSave.night }),
        0x3a643d,
        0x508750,
        () => this.startGame(true)
      );
      buttonY += 32;
    }

    this.createButton(
      width / 2,
      buttonY,
      244,
      26,
      dict.menu.newGame,
      existingSave ? 0x2a4533 : 0x3a643d,
      existingSave ? 0x3b6047 : 0x508750,
      () => {
        this.saveSystem.reset();
        this.startGame(false);
      }
    );
    buttonY += 32;

    this.createButton(
      width / 2,
      buttonY,
      244,
      26,
      'Nahrungssuche (Testgarten v7.1)',
      0x29483b,
      0x3a6653,
      () => this.scene.start(SCENE_KEYS.REFERENCE, { mode: 'forage' })
    );
    buttonY += 32;

    this.createButton(
      width / 2, buttonY, 244, 26, 'Barrierengarten', 0x29483b, 0x3a6653,
      () => this.scene.start(SCENE_KEYS.REFERENCE, { mode: 'barriers' })
    );
    buttonY += 30;

    this.createButton(
      width / 2, buttonY, 244, 26, 'Wassergarten', 0x294a46, 0x38625b,
      () => this.scene.start(SCENE_KEYS.REFERENCE, { mode: 'water' })
    );
    buttonY += 30;

    // Predator gardens share one row so the menu keeps its height.
    this.createButton(
      width / 2 - 82, buttonY, 80, 26, 'Uhu', 0x334536, 0x536a48,
      () => this.scene.start(SCENE_KEYS.REFERENCE, { mode: 'predator-owl' })
    );
    this.createButton(
      width / 2, buttonY, 80, 26, 'Fuchs', 0x4a3426, 0x6b4a32,
      () => this.scene.start(SCENE_KEYS.REFERENCE, { mode: 'predator-fox' })
    );
    this.createButton(
      width / 2 + 82, buttonY, 80, 26, 'Dachs', 0x3a3c40, 0x575e62,
      () => this.scene.start(SCENE_KEYS.REFERENCE, { mode: 'predator-badger' })
    );
    buttonY += 30;

    if (existingSave) {
      this.resetBtn = this.createButton(
        width / 2,
        buttonY,
        244,
        22,
        dict.menu.resetSave,
        0x4a2a26,
        0x6b3a34,
        () => this.handleResetClick()
      );
    }

    this.statusText = this.add
      .text(width / 2, 113, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        color: '#e8d288'
      })
      .setOrigin(0.5);

    // Controls legend at bottom
    this.add.rectangle(width / 2, height - 13, width, 26, 0x0b1310, 0.86).setOrigin(0.5);
    this.add
      .text(width / 2, height - 13, dict.menu.controlsHint, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        color: '#b5c6b0'
      })
      .setOrigin(0.5);

    this.add
      .text(width - 10, 10, dict.menu.versionTag, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        color: '#7c947d'
      })
      .setOrigin(1, 0);

    const kb = this.input.keyboard;
    if (kb) {
      kb.once('keydown-ENTER', () => this.startGame(Boolean(this.saveSystem.load())));
    }
  }

  private createButton(
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    fillColor: number,
    hoverColor: number,
    onClick: () => void
  ): MenuButton {
    const container = this.add.container(x, y);
    const bg = this.add.rectangle(0, 0, w, h, fillColor, 0.96);
    bg.setStrokeStyle(2, 0x9ab585, 0.85);
    bg.setInteractive({ useHandCursor: true });

    const label = this.add
      .text(0, 0, text, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f5f1e1'
      })
      .setOrigin(0.5);

    container.add([bg, label]);

    bg.on('pointerover', () => bg.setFillStyle(hoverColor, 1));
    bg.on('pointerout', () => bg.setFillStyle(fillColor, 0.96));
    bg.on('pointerdown', onClick);

    return { container, bg, label };
  }

  private handleResetClick(): void {
    const dict = getDictionary();
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.resetBtn?.label.setText(dict.menu.resetConfirm);
      return;
    }

    this.saveSystem.reset();
    this.resetArmed = false;
    this.continueBtn?.container.setVisible(false);
    this.resetBtn?.container.setVisible(false);
    this.statusText.setText(dict.menu.resetDone);
  }

  private startGame(loadSaved: boolean): void {
    this.scene.start(SCENE_KEYS.GAME, { loadSaved });
  }
}
