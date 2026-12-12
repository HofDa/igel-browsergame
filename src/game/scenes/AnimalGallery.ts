import * as Phaser from 'phaser';
import { resolveAsepriteFiles } from '../art/artFiles';
import { Fireflies } from '../art/Fireflies';
import { MicroEventRenderer } from '../art/MicroEventRenderer';
import { snakePoint, SNAKE_SEGMENTS } from '../systems/GrassSnakeEncounter';
import { END, LENGTH } from '../systems/SlowWormEncounter';

// Optical centre and scale use the union of the visible pixels over the entire clip.
// Keeping a fixed origin preserves the jump height and wingbeats of the source art.
type Entry = [string, string, string, number, number, number] | [string, 'snake' | 'slow' | 'fire' | 'flies'];
const animals: Entry[] = [
  ['Igel', 'characters/hedgehog_juvenile_opt', 'walk_sw', 24.0, 22.5, 1.74],
  ['Fuchs', 'characters/fox_v9', 'fox_walk_sw', 61.5, 51.0, 0.87],
  ['Dachs', 'characters/badger_v9', 'badger_walk_sw', 69.5, 45.5, 0.96],
  ['Hund', 'characters/dog_v9', 'trot_sw', 56.0, 44.5, 0.93],
  ['Katze', 'characters/cat', 'walk_sw', 57.0, 52.0, 1.13],
  ['Steinmarder', 'characters/marten', 'carry_sw', 59.0, 62.0, 1.7],
  ['Uhu', 'characters/owl_v9', 'owl_scan_sw', 68.0, 66.5, 0.69],
  ['Eichhörnchen', 'creatures/squirrel', 'hop_sw', 81.0, 71.5, 1.24],
  ['Siebenschläfer', 'creatures/dormouse', 'eat_sw', 82.0, 76.5, 1.84],
  ['Waldmaus', 'creatures/wood_mouse', 'hop_sw', 79.5, 83.5, 2.4],
  ['Zwergfledermaus', 'creatures/bat', 'fly_sw', 35.0, 36.0, 1.55],
  ['Huhn', 'characters/hen', 'walk_sw', 83.5, 86.5, 0.84],
  ['Weißes Huhn', 'characters/hen_white', 'dust_sw', 87.0, 93.5, 1.01],
  ['Küken', 'creatures/chick', 'peck_sw', 34.5, 38.0, 2.27],
  ['Amsel', 'creatures/bird_blackbird', 'bath_sw', 52.0, 50.5, 1.39],
  ['Italiensperling', 'creatures/bird_sparrow', 'bath_sw', 49.5, 54.5, 2.06],
  ['Kohlmeise', 'creatures/bird_great_tit', 'sing_sw', 50.5, 53.5, 1.94],
  ['Rotkehlchen', 'creatures/bird_robin', 'hop_sw', 50.0, 49.5, 1.58],
  ['Buchfink', 'creatures/bird_chaffinch', 'sing_sw', 51.0, 53.5, 1.94],
  ['Nachtfalter', 'creatures/moth', 'fly_sw', 23.5, 22.5, 2.96],
  ['Glühwürmchen', 'fire'],
  ['Ringelnatter', 'snake'],
  ['Blindschleiche', 'slow'],
  ['Mauereidechse', 'creatures/lizard', 'dart_sw', 39.5, 37.5, 2.06],
  ['Feuersalamander', 'creatures/salamander', 'crawl_sw', 40.0, 37.5, 2.06],
  ['Grasfrosch', 'creatures/garden_frog_v9', 'hop_sw', 35.5, 30.0, 1.31],
  ['Erdkröte', 'creatures/common_toad', 'strike_sw', 32.5, 39.5, 2.06],
  ['Igel im Wasser', 'characters/hedgehog_juvenile_swim_v7_5', 'swim_move_sw', 24.0, 23.0, 2.62],
  ['Laufkäfer', 'creatures/ground_beetle_v9', 'walk_sw', 32.5, 38.0, 2.12],
  ['Bombardierkäfer', 'creatures/bombardier_beetle', 'run_sw', 34.5, 40.5, 3.58],
  ['Totengräber', 'creatures/burying_beetle', 'dig_sw', 34.0, 40.5, 3.24],
  ['Mistkäfer', 'creatures/dung_beetle', 'walk_sw', 34.5, 40.0, 3.09],
  ['Marienkäfer', 'creatures/ladybird', 'walk_sw', 35.0, 40.5, 3.58],
  ['Wegameise', 'creatures/black_ant', 'carry_sw', 35.0, 41.0, 4],
  ['Ohrwurm', 'creatures/earwig', 'scuttle_sw', 35.0, 39.5, 2.72],
  ['Kreuzspinne', 'creatures/garden_spider', 'crawl_sw', 14.0, 16.5, 3.24],
  ['Gartenschnecke', 'creatures/garden_snail_v9', 'crawl_sw', 29.5, 39.0, 2.0],
  ['Regenwurm', 'creatures/earthworm_v9', 'crawl_sw', 38.5, 43.0, 3.22],
  ['Kellerassel', 'creatures/woodlouse_v9', 'scuttle_sw', 31.0, 37.5, 2.19],
  ['Schnurfüßer', 'creatures/millipede', 'crawl_sw', 35.0, 40.5, 3.58],
  ['Raupe', 'creatures/caterpillar', 'crawl_sw', 35.5, 39.5, 2.96],
  ['Fruchtfliegen', 'flies'],
];

const columns = 7;
const width = 180, height = 110;
const centre = (i: number) => ({ x: 100 + i % columns * width, y: 106 + Math.floor(i / columns) * height });
const find = (key: string) => centre(animals.findIndex(a => a[1] === key));

export class AnimalGallery extends Phaser.Scene {
  private micro!: MicroEventRenderer;
  private swarm!: Fireflies;
  private selected = -1;
  private seconds = 0;
  private readonly snake = find('snake');
  private readonly slow = find('slow');
  private readonly flies = find('flies');

  constructor() { super('AnimalGallery'); }

  preload(): void {
    for (const [, path, clip] of animals) {
      if (!clip) continue;
      const [png, json] = resolveAsepriteFiles({ png: path + '.png', json: path + '.json' });
      if (png && json) this.load.aseprite(path, png, json);
    }
  }

  create(): void {
    document.getElementById('loading')?.remove();
    document.title = 'Tiergalerie · IGEL';
    const camera = this.cameras.main;
    camera.setBackgroundColor(0x19382f);
    const text = (x: number, y: number, label: string, size: number, color: string) =>
      this.add.text(x, y, label, { fontFamily: 'system-ui, sans-serif', fontSize: size + 'px', fontStyle: 'bold', color })
        .setOrigin(0.5).setDepth(3000);
    text(28, 27, 'Tiere im Garten', 25, '#fff3ce').setOrigin(0, 0.5);
    text(1250, 28, 'Tier anklicken zum Vergrößern  ·  ← → Blättern  ·  Esc Übersicht', 16, '#d6e5c4').setOrigin(1, 0.5);
    this.micro = new MicroEventRenderer(this);
    const fire = find('fire');
    this.swarm = new Fireflies(this, { x: fire.x, y: fire.y - 12, rx: 66, ry: 28 }, 11);
    const highlight = this.add.graphics().setDepth(3100);
    animals.forEach((entry, i) => {
      const [label, path] = entry;
      const { x, y } = centre(i);
      const dark = path === 'fire' || path === 'flies';
      const water = path === 'snake' || path.includes('swim');
      const background = dark ? 0x385c4c : water ? 0xafd4ca : [0xe8e5c4, 0xd7e2bb, 0xe9dbb9][i % 3]!;
      const card = this.add.graphics().setDepth(-10);
      card.fillStyle(background).fillRoundedRect(x - 87, y - 51, 174, 104, 10);
      card.fillStyle(dark ? 0x213f36 : 0x435f37, 0.13).fillEllipse(x, y + 18, 83, 9);
      text(x, y + 38, label, 15, dark ? '#fff5ce' : '#203b30');
      if (entry.length === 6) {
        const [, , clip, cx, cy, scale] = entry;
        const sprite = this.add.sprite(x, y - 11, path, 0);
        sprite.setOrigin(cx / sprite.width, cy / sprite.height).setScale(scale);
        sprite.anims.createFromAseprite(path, [clip]);
        sprite.play({ key: clip, repeat: -1 });
      }
      this.add.zone(x, y, 174, 104).setInteractive({ useHandCursor: true })
        .on('pointerover', () => highlight.clear().lineStyle(3, 0xffc767).strokeRoundedRect(x - 87, y - 51, 174, 104, 10))
        .on('pointerout', () => highlight.clear())
        .on('pointerdown', () => this.focusAnimal(this.selected < 0 ? i : -1));
    });
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape') this.focusAnimal(-1);
      if (event.key === 'ArrowRight') this.focusAnimal((this.selected + 1) % animals.length);
      if (event.key === 'ArrowLeft') this.focusAnimal((Math.max(0, this.selected) + animals.length - 1) % animals.length);
    });
    this.events.once('shutdown', () => this.micro.destroy());
  }

  private focusAnimal(i: number): void {
    this.selected = i;
    const target = i < 0 ? { x: 640, y: 360 } : centre(i);
    this.cameras.main.setZoom(i < 0 ? 1 : 6.6).centerOn(target.x, target.y);
  }

  update(_time: number, delta: number): void {
    this.seconds += Math.min(delta, 100) / 1000;
    this.swarm.update(delta);
    // Keep both reptiles centred as their actual game tracks advance.
    const cursor = 414 + Math.floor((this.seconds * 68) % 158);
    const mid = snakePoint(cursor - SNAKE_SEGMENTS / 2);
    const anchor = { x: this.snake.x - 2 * mid.x, y: this.snake.y - 10 };
    const along = LENGTH + (this.seconds * 13) % 34;
    const exit = { x: this.slow.x + 2.8 * (END - along + LENGTH / 2), y: this.slow.y - 10 };
    const common = { alpha: 1, facing: 'e' as const, liftPx: 0 };
    this.micro.sync([
      { ...common, ...this.snake, id: 'snake', kind: 'grass_snake', clip: 'swim', scale: 2, grassSnake: { cursor, anchor, elapsed: this.seconds } },
      { ...common, ...this.slow, id: 'slow', kind: 'slow_worm', clip: 'glide', scale: 2.8, extra: { hideCover: true }, slowWorm: { exit, along } },
      { ...common, ...this.flies, id: 'flies', kind: 'fruit_flies', clip: 'fly', scale: 3, liftPx: 10, extra: { t: this.seconds, scatter: 2 } }
    ], []);
  }
}
