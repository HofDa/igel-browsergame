import { PLACED_STRETCHES, stretchAt, type StretchId } from '../config/worldLayout';
import { STRETCH_INFO, STRETCH_MOMENTS, type StretchMoment } from '../config/journeyStretches';
import type { WorldPoint } from '../config/worldData';
import type { StoryLine } from './AutumnChapters';

export interface PlaceCard {
  key: number;
  title: string;
  subtitle: string;
}

/** Seconds before the same place may be announced again (walking back and forth). */
const CARD_REPEAT_SECONDS = 120;
const CARD_SECONDS = 6;
/** A moment reached while another thought was showing may still come this much further on. */
const MOMENT_GRACE_PX = 260;

/**
 * The long walk between the gardens: a title card on entering each stretch of open
 * country and on arriving at the garden beyond it, and a quiet moment at each landmark.
 * Phaser-free, so it can be tested on its own.
 */
export class JourneyMoments {
  card: PlaceCard | null = null;
  /** Laying out the stretches takes a moment, so it waits until someone walks there. */
  private moments?: readonly StretchMoment[];
  private elapsed = 0;
  private cardAge = 0;
  private key = 0;
  private current: StretchId | null | undefined;
  private readonly lastShown = new Map<string, number>();
  /** Moments reached but not yet told, because another thought or a place card was showing. */
  private readonly due = new Set<StretchMoment>();

  /**
   * @param think shows a passing thought; returns false while something else is on screen.
   * @returns the moment just lived, so the scene can apply its effect.
   */
  update(dt: number, p: WorldPoint, seen: number, think: (line: StoryLine) => boolean):
    { moment: StretchMoment; bit: number } | null {
    this.elapsed += dt;
    if (this.card && (this.cardAge += dt) > CARD_SECONDS) this.card = null;

    const stretch = stretchAt(p.x);
    const id = stretch?.id ?? null;
    if (this.current !== undefined && id !== this.current) {
      if (stretch) {
        this.show(stretch.id, STRETCH_INFO[stretch.id].title, STRETCH_INFO[stretch.id].subtitle);
      } else if (this.current) {
        // Leaving the last stretch before a garden eastward means arriving at that garden.
        const left = PLACED_STRETCHES.find(s => s.id === this.current)!;
        const arrival = STRETCH_INFO[left.id].arrival;
        if (arrival && p.x >= left.right) this.show(`arrive_${left.id}`, arrival.title, arrival.subtitle);
      }
    }
    this.current = id;

    for (const moment of this.moments ??= STRETCH_MOMENTS()) {
      if (seen & moment.bit) continue;
      const d = Math.hypot(p.x - moment.x, p.y - moment.y);
      if (d <= moment.radius) this.due.add(moment);
      else if (d > moment.radius + MOMENT_GRACE_PX) this.due.delete(moment);
    }
    // A place card and a thought would cover each other; the moment waits for the card.
    if (this.card) return null;
    for (const moment of this.due) {
      if (seen & moment.bit) { this.due.delete(moment); continue; }
      if (think({ title: moment.title, text: moment.text })) {
        this.due.delete(moment);
        return { moment, bit: moment.bit };
      }
    }
    return null;
  }

  private show(place: string, title: string, subtitle: string) {
    const last = this.lastShown.get(place);
    if (last !== undefined && this.elapsed - last < CARD_REPEAT_SECONDS) return;
    this.lastShown.set(place, this.elapsed);
    this.card = { key: ++this.key, title, subtitle };
    this.cardAge = 0;
  }
}
