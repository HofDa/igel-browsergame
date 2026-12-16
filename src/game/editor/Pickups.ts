import type Phaser from 'phaser';
import { encounterId, label, type Placement, type Story } from './Encounters';

const REACH = 22;

/** Progress of one group of collectibles: pieces sharing a `sets` flag, or a single piece without one. */
export function groupProgress(items: Placement[], piece: Placement, finished: (id: string) => boolean) {
  const group = items.filter(p => p.collect && (piece.sets ? p.sets === piece.sets : p === piece));
  return {found: group.filter(p => finished(encounterId(p))).length, total: group.length};
}

/**
 * Collectibles placed in the editor. The hedgehog picks one up by walking over it. They stay hidden
 * while their `requires`/`unless` flags say no, so a quest can make them appear.
 */
export class Pickups {
  private pieces: {item: Placement; image: Phaser.GameObjects.Image; taken: boolean}[] = [];

  constructor(private scene: Phaser.Scene, private items: Placement[], images: Map<Placement, Phaser.GameObjects.Image>,
              private story: Story, private found: (message: string, done: boolean) => void) {
    for (const item of items) {
      const image = images.get(item);
      if (!item.collect || !image) continue;
      const taken = story.finished(encounterId(item));
      if (taken) image.destroy();
      else this.pieces.push({item, image, taken});
    }
  }

  private visible(p: Placement) {
    return (!p.requires || this.story.has(p.requires)) && (!p.unless || !this.story.has(p.unless));
  }

  update(x: number, y: number, time: number) {
    for (const piece of this.pieces) {
      if (piece.taken) continue;
      const show = this.visible(piece.item);
      piece.image.setVisible(show);
      if (!show) continue;
      // A gentle bob makes collectibles stand out from the scenery.
      piece.image.y = piece.item.y - 2 - Math.sin(time / 260 + piece.item.x) * 2;
      if (Math.hypot(x - piece.item.x, y - piece.item.y) > REACH) continue;
      piece.taken = true;
      this.story.finish(encounterId(piece.item));
      this.scene.tweens.add({targets: piece.image, y: piece.image.y - 26, alpha: 0, scale: piece.image.scale * 1.4,
        duration: 420, ease: 'Sine.easeOut', onComplete: () => piece.image.destroy()});
      const {found, total} = groupProgress(this.items, piece.item, id => this.story.finished(id));
      const done = found === total;
      this.found(label(piece.item.asset) + (total > 1 ? ' · ' + found + ' von ' + total : '') + (done && total > 1 ? ' · alle gefunden!' : ''), done);
      if (done && piece.item.sets) this.story.set(piece.item.sets);
    }
  }

  /** Pieces left in the world. */
  get left() { return this.pieces.filter(p => !p.taken).length; }
}
