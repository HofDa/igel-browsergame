import type * as Phaser from 'phaser';
import { BLACKBIRD_SHEET, COMMON_TOAD_SHEET, DORMOUSE_SHEET, HEN_SHEET, MARMOT_SHEET, PEACOCK_SHEET } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import { CHIARA_SPOT, MONROE_SPOT, MONROE_TALKS, QUEUE_SPOTS, QUEUE_TALKS, TURNSTILE } from './SecedaStory';
import type { DialogueBeat } from './QuestSystem';
import { Walker } from './Walker';

/** The queue, the owner and the influencer on the meadow below the Seceda. */
export class SecedaMeadow {
  private readonly queue: Walker[] = [];
  private chiara: Walker | null = null;
  private readonly props: Phaser.GameObjects.Image[] = [];
  private readonly gone: Walker[] = [];
  private queueChats = 0;
  private monroeChats = 0;
  private readonly monroe: Walker;

  constructor(private readonly scene: Phaser.Scene, crowded: boolean) {
    const { x, y } = TURNSTILE;
    const still = (key: string, px: number, py: number) => scene.add.image(px, py, key).setOrigin(0.5, 0.94).setDepth(py);
    still(SCENERY_SPRITES.secedaTurnstile, x, y + 8);
    still(SCENERY_SPRITES.marmotBurrow, MONROE_SPOT.x + 34, MONROE_SPOT.y - 22).setScale(0.85);
    this.monroe = new Walker(scene, MARMOT_SHEET, MONROE_SPOT.x, MONROE_SPOT.y, 'idle_s', 'hop', 4, 0);
    if (!crowded) return;
    const waiting = [DORMOUSE_SHEET, HEN_SHEET, COMMON_TOAD_SHEET, BLACKBIRD_SHEET];
    QUEUE_SPOTS.forEach((qx, i) => {
      const sheet = waiting[i]!;
      this.queue.push(new Walker(scene, sheet, qx, y + 6 + (i % 2) * 5, 'idle_e', sheet === HEN_SHEET || sheet === COMMON_TOAD_SHEET ? 'walk' : 'hop', 4, 44 + i * 5));
    });
    this.chiara = new Walker(scene, PEACOCK_SHEET, CHIARA_SPOT.x, CHIARA_SPOT.y, 'idle_sw', 'strut', 4, 46);
    this.props.push(
      still(SCENERY_SPRITES.ringLight, CHIARA_SPOT.x - 40, CHIARA_SPOT.y + 16),
      still(SCENERY_SPRITES.pfauBag, CHIARA_SPOT.x + 46, CHIARA_SPOT.y + 12)
    );
  }

  /** Whom the hedgehog could talk to here, apart from the quest itself. */
  public chatPartner(x: number, y: number): { name: string; lines: () => readonly DialogueBeat[] } | null {
    if (this.queue.some(a => Math.hypot(a.sprite.x - x, a.sprite.y - y) < 40)) {
      return { name: 'Warteschlange', lines: () => QUEUE_TALKS[this.queueChats++ % QUEUE_TALKS.length]! };
    }
    if (!this.queue.length && Math.hypot(MONROE_SPOT.x - x, MONROE_SPOT.y - y) < 56) {
      return { name: 'Murmel Monroe', lines: () => MONROE_TALKS[this.monroeChats++ % MONROE_TALKS.length]! };
    }
    return null;
  }

  /** Chiara stalks off to the turnstile, which does not open from inside either. */
  public chiaraToTurnstile(arrived: () => void): void {
    this.props.splice(0).forEach(p => this.scene.tweens.add({ targets: p, alpha: 0, duration: 700, onComplete: () => p.destroy() }));
    const c = this.chiara;
    if (!c) return arrived();
    c.steps = [{ x: TURNSTILE.x + 26, y: TURNSTILE.y + 8, rattle: 0.9, then: arrived }];
  }

  /** The queue has seen the pictures and goes home; Chiara finds out that there is no fence. */
  public everybodyLeaves(): void {
    const c = this.chiara;
    if (c) {
      c.steps = [{ x: TURNSTILE.x + 26, y: TURNSTILE.y + 34 }, { x: TURNSTILE.x - 40, y: TURNSTILE.y + 38 }, { x: TURNSTILE.x - 230, y: TURNSTILE.y + 48 }];
      c.leaving = true;
      this.gone.push(c);
      this.chiara = null;
    }
    this.queue.splice(0).forEach((a, i) => {
      a.steps = [{ x: QUEUE_SPOTS[QUEUE_SPOTS.length - 1]! - 130 - i * 12, y: a.sprite.y + 18 }];
      a.leaving = true;
      this.gone.push(a);
    });
  }

  public update(dt: number, playerX: number): void {
    if (Math.abs(playerX - TURNSTILE.x) > 950) return;
    for (const a of [this.monroe, ...this.queue, ...this.gone]) a.update(dt);
    this.chiara?.update(dt);
    for (let i = this.gone.length; i--;) {
      const a = this.gone[i]!;
      if (a.steps.length) continue;
      a.destroy();
      this.gone.splice(i, 1);
    }
  }
}
