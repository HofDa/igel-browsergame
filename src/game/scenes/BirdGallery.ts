import * as Phaser from 'phaser';
import { resolveAsepriteFiles } from '../art/artFiles';
import { BIRD_NAMES, birdSheet, type BirdName } from '../art/birdSpecies';
import { birdRate, nightBirds, renderBird, type BirdSong } from '../systems/BirdSongs';
import { StoryEventAudio } from '../systems/StoryEventAudio';

const COLUMNS = 8;
const CARD = { w: 150, h: 124, gap: 6 };
/** One scale for every bird, so their sizes compare as in the game. */
const SCALE = 1.5;
const centre = (i: number) => ({
  x: 22 + CARD.w / 2 + (i % COLUMNS) * (CARD.w + CARD.gap),
  y: 66 + CARD.h / 2 + Math.floor(i / COLUMNS) * (CARD.h + CARD.gap)
});

/**
 * Every bird of the valley with its call (`?scene=birds`). Clicking a bird makes it sing its song;
 * the arrow keys step through them.
 */
export class BirdGallery extends Phaser.Scene {
  private readonly sprites: Phaser.GameObjects.Sprite[] = [];
  private readonly buffers = new Map<BirdSong, AudioBuffer>();
  private audio: AudioContext | null = null;
  private voice: AudioBufferSourceNode | null = null;
  private quiet: Phaser.Time.TimerEvent | null = null;
  private selected = -1;
  private highlight!: Phaser.GameObjects.Graphics;

  constructor() { super('BirdGallery'); }

  preload(): void {
    for (const name of BIRD_NAMES) {
      const bird = birdSheet(name);
      const [png, json] = resolveAsepriteFiles({ png: `${bird.path}.png`, json: `${bird.path}.json` });
      if (png && json) this.load.aseprite(bird.key, png, json);
    }
  }

  create(): void {
    document.getElementById('loading')?.remove();
    document.title = 'Vogelgalerie · IGEL';
    this.cameras.main.setBackgroundColor(0x19382f);
    const text = (x: number, y: number, label: string, size: number, color: string) =>
      this.add.text(x, y, label, { fontFamily: 'system-ui, sans-serif', fontSize: size + 'px', fontStyle: 'bold', color })
        .setOrigin(0.5).setDepth(3000);
    text(28, 30, `Vögel im Tal · ${BIRD_NAMES.length} Arten`, 25, '#fff3ce').setOrigin(0, 0.5);
    text(1252, 30, 'Vogel anklicken zum Singen  ·  ← → Nächster Vogel', 16, '#d6e5c4').setOrigin(1, 0.5);
    this.highlight = this.add.graphics().setDepth(3100);

    BIRD_NAMES.forEach((name, i) => {
      const bird = birdSheet(name);
      const { x, y } = centre(i);
      const night = nightBirds.includes(bird.song);
      const card = this.add.graphics().setDepth(-10);
      card.fillStyle(night ? 0x2d4a5c : [0xe8e5c4, 0xd7e2bb, 0xe9dbb9][i % 3]!).fillRoundedRect(x - CARD.w / 2, y - CARD.h / 2, CARD.w, CARD.h, 10);
      card.fillStyle(night ? 0x0d1d26 : 0x435f37, night ? 0.35 : 0.14).fillEllipse(x, y + 30, 70, 8);
      text(x, y + 47, bird.title, 14, night ? '#fff5ce' : '#203b30');
      if (night) text(x + CARD.w / 2 - 12, y - CARD.h / 2 + 12, '☾', 14, '#ffe6a3');

      const sprite = this.add.sprite(x, y + 30, bird.key);
      sprite.setOrigin(bird.anchor[0] / bird.frame[0], bird.anchor[1] / bird.frame[1]).setScale(SCALE);
      sprite.anims.createFromAseprite(bird.key);
      sprite.play({ key: 'idle_sw', repeat: -1 });
      this.sprites.push(sprite);

      this.add.zone(x, y, CARD.w, CARD.h).setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.sing(i));
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') this.sing((this.selected + 1) % BIRD_NAMES.length);
      if (event.key === 'ArrowLeft') this.sing((Math.max(0, this.selected) + BIRD_NAMES.length - 1) % BIRD_NAMES.length);
      if (event.key === ' ' && this.selected >= 0) this.sing(this.selected);
    });
    this.events.once('shutdown', () => void this.audio?.close());
  }

  /** The bird sings for as long as its call lasts, then looks about again. */
  private sing(i: number): void {
    const previous = this.sprites[this.selected];
    this.quiet?.remove();
    previous?.play({ key: 'idle_sw', repeat: -1 });
    this.selected = i;
    const name = BIRD_NAMES[i]!;
    const { x, y } = centre(i);
    this.highlight.clear().lineStyle(3, 0xffc767).strokeRoundedRect(x - CARD.w / 2, y - CARD.h / 2, CARD.w, CARD.h, 10);
    const sprite = this.sprites[i]!;
    sprite.play({ key: 'sing_sw', repeat: -1 });
    const seconds = this.call(name);
    this.quiet = this.time.delayedCall(Math.max(900, seconds * 1000), () => sprite.play({ key: 'idle_sw', repeat: -1 }));
  }

  /** Plays the bird's call and returns its length in seconds. */
  private call(name: BirdName): number {
    this.audio ??= StoryEventAudio.startContext();
    const ctx = this.audio;
    const song = birdSheet(name).song;
    let buffer = this.buffers.get(song);
    if (!buffer) {
      const data = renderBird(song);
      if (!ctx) return data.length / birdRate;
      buffer = ctx.createBuffer(1, data.length, birdRate);
      buffer.getChannelData(0).set(data);
      this.buffers.set(song, buffer);
    }
    if (!ctx) return buffer.duration;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    try { this.voice?.stop(); } catch { /* Already ended. */ }
    const voice = ctx.createBufferSource();
    voice.buffer = buffer;
    voice.connect(ctx.destination);
    voice.start();
    this.voice = voice;
    return buffer.duration;
  }
}
