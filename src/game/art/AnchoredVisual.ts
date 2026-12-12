import { snapToScreenPixel } from '../config/renderResolution';
import * as Phaser from 'phaser';
import type { AnchorPoint, FrameSize, RelativeRect } from './artManifest';

export interface VisualSpec {
  label: string;
  frame: FrameSize;
  anchor: AnchorPoint;
  footprint: RelativeRect | null;
  occlusionZone?: RelativeRect;
  /** Greybox-Färbung */
  tone: 'obstacle' | 'shelter' | 'decor' | 'creature' | 'player';
  /** Greybox-Beschriftung anzeigen (Standard: ja) */
  showLabel?: boolean;
}

export interface TextureSource {
  texture: string;
  frame?: string | number;
  /** true → animierbares Sprite statt Image */
  animated?: boolean;
}

const GREYBOX_TONES: Record<VisualSpec['tone'], number> = {
  obstacle: 0x56604f,
  shelter: 0x6e5a45,
  decor: 0x6d7d58,
  creature: 0xb59c74,
  player: 0xc8b089
};

export const GREYBOX_FONT: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'ui-monospace, monospace',
  fontSize: '8px',
  color: '#f1ecd8',
  backgroundColor: '#1a1f1bcc',
  padding: { x: 2, y: 1 }
};

/** Spiegelt ein ankerrelatives Rechteck horizontal am Anker. */
export function mirrorRelativeRect(rect: RelativeRect): RelativeRect {
  return { x: -(rect.x + rect.width), y: rect.y, width: rect.width, height: rect.height };
}

/**
 * Einheitliche Darstellung eines Weltobjekts über seinen Bodenanker.
 *
 * - Mit Textur: Image/Sprite, Origin = Anker, Tiefe = Welt-Y des Ankers (+ Bias).
 * - Ohne Textur: neutrale Greybox mit exakt denselben Maßen (Rahmen, Bodenfläche, Anker,
 *   Beschriftung). Sie ist bewusst als Entwicklungsansicht erkennbar und keine Ersatzgrafik.
 */
export class AnchoredVisual {
  public readonly object:
    | Phaser.GameObjects.Image
    | Phaser.GameObjects.Sprite
    | Phaser.GameObjects.Container;
  public readonly isGreybox: boolean;
  public readonly spec: VisualSpec;
  private flipX = false;
  private facingMarker: Phaser.GameObjects.Graphics | null = null;

  constructor(
    scene: Phaser.Scene,
    spec: VisualSpec,
    source: TextureSource | null,
    x: number,
    y: number,
    private readonly depthBias = 0
  ) {
    this.spec = spec;

    if (source) {
      this.isGreybox = false;
      this.object = source.animated
        ? scene.add.sprite(x, y, source.texture, source.frame)
        : scene.add.image(x, y, source.texture, source.frame);
      this.applyOrigin();
      this.setWorldScale(1);
    } else {
      this.isGreybox = true;
      this.object = this.buildGreybox(scene, spec, x, y);
    }
    this.setAnchorPosition(x, y);
  }

  public setAnchorPosition(x: number, y: number): this {
    this.object.setPosition(snapToScreenPixel(x), snapToScreenPixel(y));
    this.object.setDepth(Math.round(y) + this.depthBias);
    return this;
  }

  public setFlipX(flip: boolean): this {
    if (this.flipX === flip) return this;
    this.flipX = flip;
    if (!this.isGreybox) {
      (this.object as Phaser.GameObjects.Image).setFlipX(flip);
      this.applyOrigin();
    }
    return this;
  }

  public setAlpha(alpha: number): this {
    this.object.setAlpha(alpha);
    return this;
  }

  public setWorldScale(scale: number): this {
    if (this.isGreybox) {
      this.object.setScale(scale);
    } else {
      const image = this.object as Phaser.GameObjects.Image;
      image.setScale(scale * this.spec.frame.width / image.frame.realWidth);
    }
    return this;
  }

  /** Nur Greybox: Blickrichtungspfeil (Einheitsvektor) zur Prüfung der 8 Richtungen. */
  public setFacingVector(dx: number, dy: number): void {
    if (!this.facingMarker) return;
    this.facingMarker.clear();
    this.facingMarker.lineStyle(1, 0xffe7a3, 1);
    this.facingMarker.lineBetween(0, -4, Math.round(dx * 11), Math.round(dy * 11) - 4);
    this.facingMarker.fillStyle(0xffe7a3, 1);
    this.facingMarker.fillRect(Math.round(dx * 11) - 1, Math.round(dy * 11) - 5, 3, 3);
  }

  public getSprite(): Phaser.GameObjects.Sprite | null {
    return this.object instanceof Phaser.GameObjects.Sprite ? this.object : null;
  }

  /** Sichtbare Rahmenfläche in Weltkoordinaten (für Überdeckungstests). */
  public getWorldFrameRect(): Phaser.Geom.Rectangle {
    const image = this.object as Phaser.GameObjects.Image;
    const width = (this.isGreybox ? this.spec.frame.width : image.frame.realWidth) * this.object.scaleX;
    const height = (this.isGreybox ? this.spec.frame.height : image.frame.realHeight) * this.object.scaleY;
    const originX = this.flipX ? 1 - this.spec.anchor.x / this.spec.frame.width : this.spec.anchor.x / this.spec.frame.width;
    return new Phaser.Geom.Rectangle(
      this.object.x - originX * width,
      this.object.y - this.spec.anchor.y / this.spec.frame.height * height,
      width,
      height
    );
  }

  public destroy(): void {
    this.object.destroy();
  }

  private applyOrigin(): void {
    const img = this.object as Phaser.GameObjects.Image;
    const ax = this.flipX ? this.spec.frame.width - this.spec.anchor.x : this.spec.anchor.x;
    img.setOrigin(ax / this.spec.frame.width, this.spec.anchor.y / this.spec.frame.height);
  }

  private buildGreybox(
    scene: Phaser.Scene,
    spec: VisualSpec,
    x: number,
    y: number
  ): Phaser.GameObjects.Container {
    const g = scene.add.graphics();
    const left = -spec.anchor.x;
    const top = -spec.anchor.y;
    const tone = GREYBOX_TONES[spec.tone];

    // Sichtbare Rahmenfläche (bewusst flach & neutral, deckend genug für Y-Sort-Prüfung)
    g.fillStyle(tone, 0.78);
    g.fillRect(left, top, spec.frame.width, spec.frame.height);
    g.lineStyle(1, 0xe9e4cf, 0.55);
    g.strokeRect(left + 0.5, top + 0.5, spec.frame.width - 1, spec.frame.height - 1);

    // Überhangzone (z. B. Baumkrone)
    if (spec.occlusionZone) {
      const o = spec.occlusionZone;
      g.lineStyle(1, 0x8fd3ff, 0.6);
      g.strokeRect(o.x + 0.5, o.y + 0.5, o.width - 1, o.height - 1);
    }

    // Kollisionsfläche
    if (spec.footprint) {
      const f = spec.footprint;
      g.fillStyle(0xc4523f, 0.75);
      g.fillRect(f.x, f.y, f.width, f.height);
    }

    // Bodenanker
    g.fillStyle(0xffffff, 1);
    g.fillRect(-2, 0, 5, 1);
    g.fillRect(0, -2, 1, 5);

    const children: Phaser.GameObjects.GameObject[] = [g];
    if (spec.tone === 'player') {
      this.facingMarker = scene.add.graphics();
      children.push(this.facingMarker);
    }

    if (spec.showLabel === false) {
      return scene.add.container(x, y, children);
    }
    const label = scene.add
      .text(left + 2, top + 2, `${spec.label}\n${spec.frame.width}×${spec.frame.height}`, GREYBOX_FONT)
      .setOrigin(0, 0);
    if (spec.frame.width < 40) {
      label.setText(spec.label).setPosition(left, top - 11);
    }
    children.push(label);

    return scene.add.container(x, y, children);
  }
}
