import * as Phaser from 'phaser';
import type { Direction8 } from '../config/gameConfig';
import { snapToScreenPixel } from '../config/renderResolution';
import { resolveAsepriteFiles } from './artFiles';
import { BIRD_FRAMES, birdSheet, type BirdName } from './birdSpecies';
import { setSpriteWorldScale } from './spriteFrameHelper';

const GARDEN_BIRD_NAMES = ['blackbird', 'great_tit', 'robin', 'chaffinch', 'sparrow'] as const;
export type GardenBirdName = typeof GARDEN_BIRD_NAMES[number];

/** The five common garden birds on the lawn; every other species is in BIRD_SPECIES. */
export const GARDEN_BIRDS = Object.fromEntries(GARDEN_BIRD_NAMES.map(name => [name, birdSheet(name)])) as
  Record<GardenBirdName, ReturnType<typeof birdSheet>>;

/** Frame size and ground anchor of the small bird sheets, which all garden birds use. */
export const BIRD_FRAME = BIRD_FRAMES.small.frame;
export const BIRD_ANCHOR = BIRD_FRAMES.small.anchor;

/** Frames of the hop in which the bird is in the air. */
const HOP_FRAMES: readonly [number, number] = [2, 5];
const FLIGHT_SPEED = 120;
const DIRS: readonly Direction8[] = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];

interface Point { x: number; y: number }

export function queueGardenBirds(scene: Phaser.Scene, names: readonly BirdName[] = GARDEN_BIRD_NAMES): void {
  for (const bird of names.map(birdSheet)) {
    const [png, json] = resolveAsepriteFiles({ png: `${bird.path}.png`, json: `${bird.path}.json` });
    if (png && json && !scene.textures.exists(bird.key)) scene.load.aseprite(bird.key, png, json);
  }
}

/**
 * A bird foraging on the lawn: it hops about, pecks, looks around and sings now and then.
 * When something comes too close it flies off and lands at another spot.
 */
export class GardenBird {
  public readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private facing: Direction8 = 'sw';
  private ground: Point;
  private clip = '';
  /** Remaining hops in a row. */
  private hops = 0;
  private readonly hopDistance: number;
  private flight: { from: Point; to: Point; t: number; seconds: number; height: number } | null = null;

  constructor(
    scene: Phaser.Scene,
    name: BirdName,
    /** Places where the bird likes to land; it starts at the first one. */
    private readonly spots: readonly Point[],
    /** Whether the bird may stand here. */
    private readonly free: (x: number, y: number) => boolean = () => true,
    private readonly random: () => number = Math.random
  ) {
    const bird = birdSheet(name);
    this.hopDistance = bird.hop;
    this.ground = { ...spots[0]! };
    this.sprite = scene.add.sprite(this.ground.x, this.ground.y, bird.key);
    this.sprite.setOrigin(bird.anchor[0] / bird.frame[0], bird.anchor[1] / bird.frame[1]);
    setSpriteWorldScale(this.sprite);
    this.sprite.anims.createFromAseprite(bird.key);
    const width = name === 'blackbird' ? 18 : bird.large ? 22 : 13;
    this.shadow = scene.add.ellipse(this.ground.x, this.ground.y, width, 5, 0x0c1317, 0.3).setDepth(-5e4);
    this.play('idle');
    this.place(0);
  }

  public get flying(): boolean {
    return this.flight !== null;
  }

  /** Where the bird is on the ground (or above which point it flies). */
  public get position(): Readonly<Point> {
    return this.ground;
  }

  /** `threats`: animals the bird keeps its distance from. */
  public update(deltaMs: number, threats: readonly Point[]): void {
    if (this.flight) {
      this.fly(deltaMs / 1000);
      return;
    }
    const threat = threats.find(t => Math.hypot(t.x - this.ground.x, (t.y - this.ground.y) * 1.3) < 48);
    if (threat) {
      this.takeOff(threat);
      return;
    }
    if (this.clip === 'hop') this.hop(deltaMs);
    if (!this.sprite.anims.isPlaying) this.next();
    this.place(0);
  }

  private next(): void {
    if (this.clip === 'hop' && --this.hops > 0) {
      this.play('hop');
      return;
    }
    const roll = this.random();
    if (roll < 0.4) {
      this.hops = 1 + Math.floor(this.random() * 3);
      const turn = Math.floor(this.random() * 3) - 1;
      this.facing = DIRS[(DIRS.indexOf(this.facing) + turn + 8) % 8]!;
      this.play('hop');
    } else if (roll < 0.68) {
      this.play('peck');
    } else if (roll < 0.94) {
      this.play('idle');
    } else {
      this.play('sing');
    }
  }

  private hop(deltaMs: number): void {
    const frame = (this.sprite.anims.currentFrame?.index ?? 1) - 1;
    if (frame < HOP_FRAMES[0] || frame > HOP_FRAMES[1]) return;
    // The hop covers its distance in the 200 ms that the bird is in the air.
    const step = this.hopDistance * Math.min(1, deltaMs / 200);
    const angle = DIRS.indexOf(this.facing) * (Math.PI / 4);
    const x = this.ground.x + Math.cos(angle) * step;
    const y = this.ground.y + Math.sin(angle) * step * 0.75;
    if (this.free(x, y)) {
      this.ground = { x, y };
    } else {
      this.facing = DIRS[(DIRS.indexOf(this.facing) + 3) % 8]!;
      this.hops = 0;
    }
  }

  /** Flies to a landing spot away from the threat. */
  private takeOff(threat: Point): void {
    const away = (spot: Point): number =>
      Math.hypot(spot.x - threat.x, spot.y - threat.y) - 0.35 * Math.hypot(spot.x - this.ground.x, spot.y - this.ground.y);
    const choices = this.spots
      .filter(spot => Math.hypot(spot.x - this.ground.x, spot.y - this.ground.y) > 60)
      .sort((a, b) => away(b) - away(a));
    const to = choices[Math.floor(this.random() * Math.min(2, choices.length))];
    if (!to) return;
    const distance = Math.hypot(to.x - this.ground.x, to.y - this.ground.y);
    this.flight = {
      from: { ...this.ground }, to: { ...to }, t: 0,
      seconds: distance / FLIGHT_SPEED + 0.35, height: Math.min(60, 22 + distance * 0.12)
    };
    this.facing = DIRS[(Math.round(Math.atan2(to.y - this.ground.y, to.x - this.ground.x) / (Math.PI / 4)) + 8) % 8]!;
    this.play('fly', true);
  }

  private fly(seconds: number): void {
    const flight = this.flight!;
    flight.t = Math.min(1, flight.t + seconds / flight.seconds);
    // Quick start, gentle landing.
    const s = Math.sin((flight.t * Math.PI) / 2) ** 1.4;
    this.ground = {
      x: flight.from.x + (flight.to.x - flight.from.x) * s,
      y: flight.from.y + (flight.to.y - flight.from.y) * s
    };
    const height = flight.height * Math.sin(Math.PI * flight.t ** 0.8);
    if (flight.t >= 1) {
      this.flight = null;
      this.play('idle');
      this.place(0);
      return;
    }
    this.place(height);
  }

  private place(height: number): void {
    this.sprite.setPosition(snapToScreenPixel(this.ground.x), snapToScreenPixel(this.ground.y - height));
    // Up in the air it passes in front of bushes and trees.
    this.sprite.setDepth(this.ground.y + height * 3);
    this.shadow.setPosition(this.ground.x, this.ground.y).setScale(1 - Math.min(0.5, height / 120));
  }

  private play(clip: string, repeat = false): void {
    this.clip = clip;
    this.sprite.play({ key: `${clip}_${this.facing}`, repeat: repeat ? -1 : 0 });
  }
}
