import * as Phaser from 'phaser';
import { SPRITESHEET_KEYS } from '../assets/AssetRegistry';
import { GAME_CONFIG, type Direction4 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { FoxStateMachine, type FoxState, type FoxStepResult } from '../systems/FoxAI';

const FOX_FOOT_OFFSET_Y = 14;

export class Fox {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  private readonly ai: FoxStateMachine;
  private readonly startPosition: WorldPoint;
  private readonly statusTag: Phaser.GameObjects.Text;
  private facing: Direction4 = 'left';

  constructor(scene: Phaser.Scene, start: WorldPoint, waypoints: readonly WorldPoint[]) {
    this.startPosition = { ...start };
    this.ai = new FoxStateMachine(waypoints);

    this.sprite = scene.physics.add.sprite(
      start.x,
      start.y - FOX_FOOT_OFFSET_Y,
      SPRITESHEET_KEYS.FOX,
      12
    );
    this.sprite.setOrigin(0.5, 0.5);
    this.sprite.setCollideWorldBounds(true);

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(GAME_CONFIG.fox.colliderWidth, GAME_CONFIG.fox.colliderHeight);
    body.setOffset(19, 28);

    this.statusTag = scene.add
      .text(start.x, start.y - 44, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffdf7a',
        stroke: '#1a120e',
        strokeThickness: 3
      })
      .setOrigin(0.5, 1)
      .setDepth(2100)
      .setVisible(false);

    this.sprite.anims.play('fox_walk_left');
    this.updateDepth();
  }

  public getFootPosition(): { x: number; y: number } {
    return {
      x: this.sprite.x,
      y: this.sprite.y + FOX_FOOT_OFFSET_Y
    };
  }

  public getState(): FoxState {
    return this.ai.getState();
  }

  public getWaypoints(): readonly WorldPoint[] {
    return this.ai.getWaypoints();
  }

  public resetToStart(): void {
    this.sprite.setPosition(this.startPosition.x, this.startPosition.y - FOX_FOOT_OFFSET_Y);
    this.stopMotion();
    this.ai.resetToPatrol();
    this.statusTag.setVisible(false);
    this.updateDepth();
  }

  public stopMotion(): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
  }

  public update(
    deltaSeconds: number,
    playerFootX: number,
    playerFootY: number,
    playerInCover: boolean,
    obstacles: readonly WorldRect[]
  ): FoxStepResult {
    const foot = this.getFootPosition();
    const step = this.ai.step(deltaSeconds, {
      foxX: foot.x,
      foxY: foot.y,
      playerX: playerFootX,
      playerY: playerFootY,
      playerInCover,
      obstacles
    });

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(step.vx, step.vy);
    this.facing = step.facing;

    const isMoving = Math.hypot(step.vx, step.vy) > 2;
    const prefix = step.state === 'CHASE' ? 'fox_chase' : 'fox_walk';
    const animKey = `${prefix}_${this.facing}`;

    if (isMoving) {
      if (this.sprite.anims.currentAnim?.key !== animKey) {
        this.sprite.anims.play(animKey, true);
      }
    } else {
      this.sprite.anims.stop();
      const row =
        this.facing === 'down' ? 0 : this.facing === 'up' ? 1 : this.facing === 'right' ? 2 : 3;
      this.sprite.setFrame(row * 4);
    }

    this.updateStatusTag(step.state);
    this.updateDepth();
    return step;
  }

  public destroy(): void {
    this.statusTag.destroy();
    this.sprite.destroy();
  }

  private updateStatusTag(state: FoxState): void {
    const foot = this.getFootPosition();
    this.statusTag.setPosition(foot.x, foot.y - 38);

    if (state === 'ALERT') {
      this.statusTag.setText('!').setColor('#ffd45c').setVisible(true);
    } else if (state === 'CHASE') {
      this.statusTag.setText('!!').setColor('#ff7b5c').setVisible(true);
    } else if (state === 'SEARCH') {
      this.statusTag.setText('?').setColor('#e8e4a0').setVisible(true);
    } else {
      this.statusTag.setVisible(false);
    }
  }

  private updateDepth(): void {
    this.sprite.setDepth(this.getFootPosition().y);
  }
}
