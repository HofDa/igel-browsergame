import type * as Phaser from 'phaser';
import type { Direction8 } from '../config/gameConfig';
import { snapToScreenPixel } from '../config/renderResolution';
import type { WorldPoint, WorldRect } from '../config/worldData';
import type { GroundPredatorSnapshot } from '../systems/GroundPredatorController';
import {
  clipFrames, GaitPhase, LIE_DOWN_SECONDS, selectGroundPredatorFrame, type GroundSpecies, type PredatorFrame
} from './groundPredatorAnimation';
import { applyDirectionalSpriteFrame, setSpriteWorldScale } from './spriteFrameHelper';

const DIRECTIONS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

/** QA overrides for the predator sprite. */
export interface PredatorSpritePreview {
  /** Full clip name to play instead of the AI-driven choice. */
  clip: string | null;
  direction: Direction8 | null;
  /** Shows the current frame in all eight directions next to the animal. */
  compare: boolean;
  /** Shows another species beside the animal at the shared world scale. */
  sizeCompanion: GroundSpecies | null;
}

/**
 * Ground predator sprite with shadow, wall hop and QA previews. The atlas frame comes from
 * `selectGroundPredatorFrame`, so animation keys are never started twice: frames are set directly.
 */
export class GroundPredatorSprite {
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly sprite: Phaser.GameObjects.Sprite | null;
  private readonly fallback: Phaser.GameObjects.Graphics | null;
  private readonly strip: Phaser.GameObjects.Sprite[] = [];
  private companion: Phaser.GameObjects.Sprite | null = null;
  private requested = new Set<string>();
  /** Runtime loader for sheets that are not preloaded (QA size comparison). */
  public loadSheet: ((sheet: GroundSpecies['sheet']) => void) | null = null;
  public lastFrame: PredatorFrame | null = null;
  private readonly gaitPhase = new GaitPhase();
  private facing: Direction8 | null = null;
  /** 0 = standing, 1 = lying down asleep. */
  private lying = 0;
  private lastElapsed: number | null = null;
  public readonly preview: PredatorSpritePreview = { clip: null, direction: null, compare: false, sizeCompanion: null };

  constructor(private readonly scene: Phaser.Scene, private readonly species: GroundSpecies,
    private readonly jumpWalls: readonly WorldRect[], shadowWidth: number, private readonly hopPx = 12) {
    this.shadow = scene.add.ellipse(0, 0, shadowWidth, shadowWidth * .28, 0x171b22, .34).setDepth(-870);
    this.sprite = this.make(species);
    this.fallback = this.sprite ? null : scene.add.graphics();
  }

  private make(species: GroundSpecies): Phaser.GameObjects.Sprite | null {
    const sheet = species.sheet;
    if (!this.scene.textures.exists(sheet.key)) return null;
    const sprite = this.scene.add.sprite(0, 0, sheet.key);
    sprite.setOrigin(sheet.anchor.x / sheet.frame.width, sheet.anchor.y / sheet.frame.height);
    setSpriteWorldScale(sprite);
    if (!sprite.anims.exists(`${species.prefix}_idle_e`)) sprite.anims.createFromAseprite(sheet.key);
    return sprite;
  }

  /** Height of the jump or step over a low obstacle at this position (0 elsewhere). */
  public hopHeight(position: WorldPoint): number {
    for (const wall of this.jumpWalls) {
      const alongY = wall.height >= wall.width;
      const [across, along, start, span, from, length] = alongY
        ? [position.x, position.y, wall.y, wall.height, wall.x, wall.width]
        : [position.y, position.x, wall.x, wall.width, wall.y, wall.height];
      if (along < start - 4 || along > start + span + 4) continue;
      const t = (across - (from - 12)) / (length + 24);
      if (t > 0 && t < 1) return Math.sin(Math.PI * t) * this.hopPx;
    }
    return 0;
  }

  public draw(view: GroundPredatorSnapshot, attackSeconds: number, frameOffset = 0): void {
    const x = snapToScreenPixel(view.position.x);
    const y = snapToScreenPixel(view.position.y);
    const hop = this.hopHeight(view.position);
    this.shadow.setPosition(x, y + 1).setScale(1 - hop / 40 - this.lying * .08);
    if (!this.sprite) {
      this.fallback?.clear().fillStyle(0x828882, 1).fillEllipse(x, y - 12, 40, 16)
        .fillStyle(0xfae7c1, 1).fillRect(x + Math.cos(view.heading) * 18, y - 22, 3, 3);
      this.fallback?.setDepth(y);
      return;
    }
    const chosen = selectGroundPredatorFrame(view, this.species, attackSeconds, hop > this.hopPx * .4,
      this.gaitPhase, this.facing);
    this.facing = chosen.direction;
    const lie = this.lieFrame(view);
    const clip = this.preview.clip ?? (lie === null ? chosen.clip : `${this.species.prefix}_lie`);
    const direction = this.preview.direction ?? chosen.direction;
    const count = clipFrames(this.species, clip);
    const base = this.preview.clip ? Math.floor(view.elapsed * 8) : lie ?? chosen.frame;
    const frame = { clip, direction, frame: ((base + frameOffset) % count + count) % count, tag: `${clip}_${direction}` };
    this.lastFrame = frame;
    this.sprite.setPosition(x, snapToScreenPixel(y - hop)).setDepth(y);
    applyDirectionalSpriteFrame(this.sprite, this.species.sheet, frame.tag, false, frame.frame);
    this.drawCompare(frame, x, y);
    this.drawCompanion(x, y);
  }

  /** Frame of lying down or getting up, or null while fully up or fully asleep. Getting up is faster. */
  private lieFrame(view: GroundPredatorSnapshot): number | null {
    const seconds = this.lastElapsed === null ? 0 : view.elapsed - this.lastElapsed;
    this.lastElapsed = view.elapsed;
    const resting = view.state === 'resting' && view.speed < 6;
    const frames = clipFrames(this.species, `${this.species.prefix}_lie`);
    if (frames < 2) return null;
    if (seconds < 0 || (!resting && view.speed > 6)) this.lying = resting ? 1 : 0;
    else this.lying = Math.min(1, Math.max(0, this.lying + seconds / (resting ? LIE_DOWN_SECONDS : -0.5)));
    if (this.lying <= 0 || this.lying >= 1) return null;
    return Math.min(frames - 1, Math.floor(this.lying * frames));
  }

  private drawCompare(frame: PredatorFrame, x: number, y: number): void {
    if (!this.preview.compare) {
      for (const sprite of this.strip) sprite.setVisible(false);
      return;
    }
    while (this.strip.length < DIRECTIONS.length) {
      const sprite = this.make(this.species);
      if (!sprite) return;
      this.strip.push(sprite);
    }
    const spacing = 62;
    const left = Math.max(40, Math.min(640 - 40 - spacing * 7, x - spacing * 3.5));
    const row = y < 180 ? y + 70 : y - 60;
    DIRECTIONS.forEach((direction, i) => {
      const sprite = this.strip[i]!;
      sprite.setVisible(true).setPosition(left + i * spacing, row).setDepth(2800);
      applyDirectionalSpriteFrame(sprite, this.species.sheet, `${frame.clip}_${direction}`, false, frame.frame);
    });
  }

  private drawCompanion(x: number, y: number): void {
    const other = this.preview.sizeCompanion;
    if (!other) {
      this.companion?.setVisible(false);
      return;
    }
    if (!this.scene.textures.exists(other.sheet.key)) {
      if (!this.requested.has(other.sheet.key)) {
        this.requested.add(other.sheet.key);
        this.loadSheet?.(other.sheet);
      }
      return;
    }
    if (!this.companion || this.companion.texture.key !== other.sheet.key) {
      this.companion?.destroy();
      this.companion = this.make(other);
    }
    this.companion?.setVisible(true).setPosition(x + (x > 470 ? -86 : 86), y).setDepth(y);
    if (this.companion) applyDirectionalSpriteFrame(this.companion, other.sheet, `${other.prefix}_idle_w`, false, 0);
  }
}
