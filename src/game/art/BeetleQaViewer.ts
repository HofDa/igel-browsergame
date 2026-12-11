import type * as Phaser from 'phaser';
import { ATLAS_KEYS, PROP_FRAMES } from '../assets/AssetRegistry';
import { AnchoredVisual, GREYBOX_FONT } from './AnchoredVisual';
import { GROUND_BEETLE_SOFT_SHEET, GROUND_TILESET, resolveDirectionalTag, type Dir8, type SpriteSheetSpec } from './artManifest';
import type { AsepriteSheetData } from './animationQa';
import { BEETLE_TIMING, beetleFrameAt } from './ReferenceBeetle';
import { drawOrganicQaTile, makeQaTile, paletteHex } from './qaBackgrounds';

const DIRECTIONS: readonly Dir8[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
const SURFACES = [
  { id: 'grass', label: 'Gras', palette: 'foliage', tones: [2, 3, 4, 5, 3], tileRow: 0, seed: 7, terrain: 'grass' },
  { id: 'soil', label: 'Erde', palette: 'earth', tones: [0, 1, 2, 3, 4], tileRow: 3, seed: 13, terrain: 'path' },
  { id: 'leaves', label: 'Laubstreu', palette: 'leaf_litter', tones: [0, 0, 1, 2, 3], tileRow: 9, seed: 19, terrain: 'leaf_bed' },
  { id: 'wood', label: 'Totholz', palette: 'wood', tones: [0, 0, 1, 2, 3], tileRow: 0, seed: 23 }
] as const;
// World px per atlas px. The atlas is exported at game size, so 1× is the in-game beetle.
const BIOLOGICAL_SCALE = 0.5;
const LARGE_SCALE = 2;
const WIDTH = 528;
const HEIGHT = 232;
const SAMPLE_X = [149, 256, 370, 482];
const BEETLE = GROUND_BEETLE_SOFT_SHEET;
type Surface = typeof SURFACES[number];
type Clip = keyof typeof BEETLE_TIMING.animations;

interface SurfaceRow {
  id: Surface['id'];
  group: Phaser.GameObjects.Container;
  hedgehog: AnchoredVisual;
  samples: AnchoredVisual[];
}

interface AtlasRow {
  id: Surface['id'];
  group: HTMLElement;
  tiles: Array<{ dir: Dir8; button: HTMLButtonElement; canvas: HTMLCanvasElement }>;
}

function select<T extends string>(
  name: string, options: readonly (readonly [T, string])[], value: T, change: (value: T) => void
): HTMLLabelElement {
  const label = document.createElement('label');
  const input = document.createElement('select');
  label.textContent = name;
  input.setAttribute('aria-label', name);
  for (const [id, title] of options) input.add(new Option(title, id));
  input.value = value;
  input.addEventListener('change', () => change(input.value as T));
  label.append(input);
  return label;
}

function button(label: string, action: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', action);
  return el;
}

/** Opt-in inspection of the shipped atlas. The scale samples use the existing world camera. */
export class BeetleQaViewer {
  private readonly root = document.createElement('section');
  private readonly atlasPanel = document.createElement('div');
  private readonly readout = document.createElement('output');
  private readonly atlasRows: AtlasRow[];
  private readonly display: Phaser.GameObjects.Container;
  private readonly scaleTitle: Phaser.GameObjects.Text;
  private readonly rows: SurfaceRow[];
  private readonly tiles: Record<Surface['id'], HTMLCanvasElement>;
  private readonly textureKeys: string[] = [];
  private readonly playButton: HTMLButtonElement;

  private direction: Dir8 = 'se';
  private clip: Clip = 'walk';
  private surface: Surface['id'] | 'all' = 'all';
  private view: 'world' | 'atlas' = 'world';
  private playing = true;
  private speed = 1;
  private zoom = 1;
  private scale: number;
  private showHedgehog = true;
  private elapsedMs = 0;
  private frameIndex = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hedgehogSheet: SpriteSheetSpec,
    x: number, y: number, displayScale: number
  ) {
    this.scale = displayScale;
    this.tiles = Object.fromEntries(SURFACES.map(surface => [surface.id, this.makeSurface(surface)])) as
      Record<Surface['id'], HTMLCanvasElement>;
    this.display = scene.add.container(x - WIDTH / 2, y - 80).setDepth(4900);
    this.display.add(scene.add.rectangle(0, 0, WIDTH, HEIGHT, 0x131e1a).setOrigin(0).setStrokeStyle(1, 0x5f8254));
    const label = (x: number, text: string) => this.display.add(scene.add.text(x, 13, text, GREYBOX_FONT).setOrigin(0.5));
    label(SAMPLE_X[0]!, 'Igel');
    label(SAMPLE_X[1]!, '≈ biologisch · 0,5×');
    this.scaleTitle = scene.add.text(SAMPLE_X[2]!, 13, '', GREYBOX_FONT).setOrigin(0.5);
    this.display.add(this.scaleTitle);
    label(SAMPLE_X[3]!, 'Obergrenze · 2×');
    this.rows = SURFACES.map((surface, index) => this.makeRow(surface, index));
    this.display.add(this.rows.map(row => row.group));

    this.root.className = 'beetle-qa';
    this.root.setAttribute('aria-label', 'Laufkäfer-QA');
    this.root.dataset.testid = 'beetle-qa';
    const toolbar = document.createElement('div');
    toolbar.className = 'beetle-qa-controls';
    const title = document.createElement('strong');
    title.textContent = 'Laufkäfer-QA';

    const directionInput = select('Richtung', DIRECTIONS.map(dir => [dir, dir.toUpperCase()]), this.direction, dir => {
      this.direction = dir;
      this.render();
    });
    this.playButton = button('Pause', () => this.setPlaying(!this.playing));
    this.readout.setAttribute('aria-live', 'off');
    toolbar.append(
      title,
      select('Ansicht', [['world', 'Spielvergleich'], ['atlas', 'Atlas']], this.view, value => {
        this.view = value;
        this.render();
      }),
      directionInput,
      select('Animation', [['idle', 'Idle'], ['walk', 'Walk'], ['run', 'Run']], this.clip, value => {
        this.clip = value;
        this.elapsedMs = this.frameIndex = 0;
        this.render();
      }),
      this.playButton,
      button('−1 Frame', () => this.step(-1)),
      button('+1 Frame', () => this.step(1)),
      select('Tempo', ['0.25', '0.5', '1', '2'].map(value => [value, value + '×']), '1', value => {
        this.speed = Number(value);
      }),
      select('Atlaszoom', ['1', '4', '8'].map(value => [value, value + '×']), '1', value => {
        this.zoom = Number(value);
        this.render();
      }),
      select('Prüfmaßstab', [...new Set([0.5, 1, 1.5, 2, displayScale])].sort((a, b) => a - b)
        .map(value => [String(value), this.formatScale(value)]), String(displayScale), value => {
        this.scale = Number(value);
        this.render();
      }),
      select('Untergrund', [['all', 'Alle vier'], ...SURFACES.map(s => [s.id, s.label] as const)], this.surface, value => {
        this.surface = value;
        this.render();
      })
    );
    const toggle = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = true;
    checkbox.addEventListener('change', () => {
      this.showHedgehog = checkbox.checked;
      this.render();
    });
    toggle.append(checkbox, 'Igel');
    const returnLink = document.createElement('a');
    const url = new URL(window.location.href);
    url.searchParams.delete('beetleQa');
    returnLink.href = url.href;
    returnLink.textContent = 'Zum Garten';
    toolbar.append(toggle, this.readout, returnLink);

    this.atlasPanel.className = 'beetle-qa-atlas';
    this.atlasPanel.style.setProperty('--beetle-frame', `${BEETLE.frame.width}px`);
    this.atlasRows = SURFACES.map(surface => {
      const group = document.createElement('section');
      group.dataset.surface = surface.id;
      const name = document.createElement('div');
      name.textContent = surface.label;
      const grid = document.createElement('div');
      grid.className = 'beetle-qa-atlas-row';
      group.append(name, grid);
      const tiles = DIRECTIONS.map(dir => {
        const cell = button(dir.toUpperCase(), () => {
          this.direction = dir;
          directionInput.querySelector('select')!.value = dir;
          this.render();
        });
        const canvas = document.createElement('canvas');
        canvas.width = BEETLE.frame.width;
        canvas.height = BEETLE.frame.height;
        cell.append(canvas);
        grid.append(cell);
        return { dir, button: cell, canvas };
      });
      this.atlasPanel.append(group);
      return { id: surface.id, group, tiles };
    });
    this.root.append(toolbar, this.atlasPanel);
    document.body.append(this.root);
    this.render();
  }

  public advance(deltaMs: number): void {
    if (!this.playing) return;
    const durations = BEETLE_TIMING.animations[this.clip].durations_ms;
    const cycle = durations.reduce((sum, ms) => sum + ms, 0);
    this.elapsedMs = (this.elapsedMs + deltaMs * this.speed) % cycle;
    const index = beetleFrameAt(durations, this.elapsedMs);
    if (index !== this.frameIndex) {
      this.frameIndex = index;
      this.render();
    }
  }

  public destroy(): void {
    this.root.remove();
    this.display.destroy();
    for (const key of this.textureKeys) this.scene.textures.remove(key);
  }

  private step(delta: number): void {
    this.setPlaying(false);
    const durations = BEETLE_TIMING.animations[this.clip].durations_ms;
    this.frameIndex = (this.frameIndex + delta + durations.length) % durations.length;
    this.elapsedMs = durations.slice(0, this.frameIndex).reduce((sum, ms) => sum + ms, 0);
    this.render();
  }

  private setPlaying(value: boolean): void {
    this.playing = value;
    this.playButton.textContent = value ? 'Pause' : 'Wiedergabe';
  }

  private makeSurface(surface: Surface): HTMLCanvasElement {
    if (surface.id === 'wood' && this.scene.textures.exists(ATLAS_KEYS.PROPS)) {
      const frame = this.scene.textures.getFrame(ATLAS_KEYS.PROPS, PROP_FRAMES.FALLEN_LOG_H);
      return makeQaTile(ctx => ctx.drawImage(frame.source.image as CanvasImageSource,
        frame.cutX + 12, frame.cutY + 15, 48, 14, 0, 0, 48, 14), 48, 14);
    }
    if (surface.id !== 'wood' && this.scene.textures.exists(GROUND_TILESET.key)) {
      const texture = this.scene.textures.get(GROUND_TILESET.key).getSourceImage() as CanvasImageSource;
      const size = GROUND_TILESET.tileSize;
      return makeQaTile(ctx => ctx.drawImage(texture, 0, surface.tileRow * size, size, size, 0, 0, size, size));
    }
    const ramp = paletteHex(surface.palette);
    return makeQaTile(ctx => drawOrganicQaTile(ctx, surface.tones.map(index => ramp[index]!), surface.seed));
  }

  private makeRow(surface: Surface, index: number): SurfaceRow {
    const key = 'beetle-qa-' + surface.id;
    const plate = makeQaTile(ctx => {
      ctx.fillStyle = ctx.createPattern(this.tiles[surface.id], 'repeat')!;
      ctx.fillRect(0, 0, WIDTH - 2, 49);
    }, WIDTH - 2, 49);
    this.scene.textures.addCanvas(key, plate);
    this.textureKeys.push(key);
    const group = this.scene.add.container(0, 26 + index * 50);
    group.add(this.scene.add.image(1, 0, key).setOrigin(0));
    group.add(this.scene.add.text(9, 19, surface.label, GREYBOX_FONT));
    const actor = (sheet: SpriteSheetSpec, x: number) => {
      const visual = new AnchoredVisual(this.scene,
        { label: '', frame: sheet.frame, anchor: sheet.anchor, footprint: null, tone: 'creature' },
        this.scene.textures.exists(sheet.key) ? { texture: sheet.key } : null, x, 36);
      group.add(visual.object);
      return visual;
    };
    return { id: surface.id, group, hedgehog: actor(this.hedgehogSheet, SAMPLE_X[0]!),
      samples: SAMPLE_X.slice(1).map(x => actor(BEETLE, x)) };
  }

  private frameName(sheet: SpriteSheetSpec, tag: string, index: number): string | undefined {
    const data = this.scene.cache.json.get(sheet.key) as AsepriteSheetData | undefined;
    const range = data?.meta?.frameTags?.find(item => item.name === tag);
    return range ? String(Math.min(range.to, range.from + index)) : undefined;
  }

  private renderAtlas(): void {
    for (const row of this.atlasRows) {
      row.group.hidden = this.surface !== 'all' && this.surface !== row.id;
      if (row.group.hidden) continue;
      for (const { dir, button, canvas } of row.tiles) {
        button.setAttribute('aria-pressed', String(dir === this.direction));
        const ctx = canvas.getContext('2d')!;
        const { width, height } = canvas;
        ctx.fillStyle = ctx.createPattern(this.tiles[row.id], 'repeat')!;
        ctx.fillRect(0, 0, width, height);
        const name = this.frameName(BEETLE, `${this.clip}_${dir}`, this.frameIndex);
        if (name) {
          const frame = this.scene.textures.getFrame(BEETLE.key, name);
          ctx.drawImage(frame.source.image as CanvasImageSource,
            frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, width, height);
        }
      }
    }
  }

  private render(): void {
    const durations = BEETLE_TIMING.animations[this.clip].durations_ms;
    this.root.dataset.frame = String(this.frameIndex);
    this.root.dataset.view = this.view;
    this.root.dataset.surface = this.surface;
    this.readout.textContent = `Frame ${this.frameIndex + 1}/${durations.length} · ${durations[this.frameIndex]} ms`;
    this.display.setVisible(this.view === 'world');
    this.atlasPanel.hidden = this.view !== 'atlas';
    this.atlasPanel.style.setProperty('--beetle-zoom', String(this.zoom));
    if (this.view === 'atlas') {
      this.renderAtlas();
      return;
    }

    const beetleFrame = this.frameName(BEETLE, `${this.clip}_${this.direction}`, this.frameIndex);
    const hedgehog = resolveDirectionalTag('idle', this.direction, this.hedgehogSheet.mirrorWestFromEast);
    const hedgehogFrame = this.frameName(this.hedgehogSheet, hedgehog.tag, 0);
    const scales = [BIOLOGICAL_SCALE, this.scale, LARGE_SCALE];
    this.scaleTitle.setText(`Prüfmaßstab · ${this.formatScale(this.scale)}`);
    this.rows.forEach((row, i) => {
      row.group.setVisible(this.surface === 'all' || this.surface === row.id);
      row.group.y = this.surface === 'all' ? 26 + i * 50 : 100;
      row.hedgehog.object.setVisible(this.showHedgehog);
      if (hedgehogFrame && !row.hedgehog.isGreybox) {
        row.hedgehog.setFlipX(hedgehog.flipX);
        (row.hedgehog.object as Phaser.GameObjects.Image).setFrame(hedgehogFrame);
      }
      row.samples.forEach((visual, col) => {
        visual.setWorldScale(scales[col]!);
        if (beetleFrame && !visual.isGreybox) {
          (visual.object as Phaser.GameObjects.Image).setFrame(beetleFrame);
        }
      });
    });
  }

  private formatScale(value: number): string {
    return value.toLocaleString('de-DE') + '×';
  }
}
