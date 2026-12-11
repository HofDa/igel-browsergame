import * as Phaser from 'phaser';
import {
  analyzeSpriteSheetQa,
  computeFrameDiffOverlay,
  extractFramesFromRgba,
  getDefaultHedgehogIntentionalMasks,
  type AnimationClipQaReport,
  type AsepriteSheetData,
  type QaFrameData,
  type SpriteSheetQaReport
} from './animationQa';
import { drawOrganicQaTile, makeQaTile, paletteHex } from './qaBackgrounds';
import { HEDGEHOG_GROUND_LINE_Y, HEDGEHOG_OPT_SHEET, HEDGEHOG_SHEET, type Dir8 } from './artManifest';

export type QaAnimationId = 'idle' | 'sniff' | 'walk' | 'idle_twitch';
export type QaBackgroundId = 'transparent' | 'grass' | 'soil' | 'stone';

interface DecodedClip {
  frames: QaFrameData[];
  durationsMs: number[];
  cycleDurationMs: number;
  imageDatas: ImageData[];
}

interface DecodedSheet {
  label: string;
  key: string;
  clips: Record<string, DecodedClip>;
  qa: SpriteSheetQaReport;
}

const DIRECTIONS_UI: readonly { id: Dir8; label: string }[] = [
  { id: 'n', label: 'N' },
  { id: 'ne', label: 'NE' },
  { id: 'e', label: 'E' },
  { id: 'se', label: 'SE' },
  { id: 's', label: 'S' },
  { id: 'sw', label: 'SW' },
  { id: 'w', label: 'W' },
  { id: 'nw', label: 'NW' }
];

const ANIMATIONS_UI: readonly { id: QaAnimationId; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'sniff', label: 'Sniff' },
  { id: 'walk', label: 'Walk' },
  { id: 'idle_twitch', label: 'Idle-Twitch' }
];

const BACKGROUNDS_UI: readonly { id: QaBackgroundId; label: string }[] = [
  { id: 'transparent', label: 'Transparent' },
  { id: 'grass', label: 'Gras' },
  { id: 'soil', label: 'Erde' },
  { id: 'stone', label: 'Stein' }
];

const ZOOM_LEVELS = [1, 2, 3, 4, 6] as const;
const SPEED_PRESETS = [0.25, 0.5, 1, 1.5, 2] as const;

export interface AnimationQaViewerOptions {
  onVisibilityChange?: (open: boolean) => void;
  onGardenVersionToggle?: () => void;
  getGardenVersion?: () => 'blender' | 'opt' | 'orig';
}

/**
 * Interaktiver Pixel-Art-Animations-QA-Viewer für die Referenzszene.
 *
 * Lädt und analysiert Original (v4) und Optimiert (v5) einmalig beim ersten Öffnen
 * (keine Canvas-Neuberechnungen oder Texture-Reuploads während der Wiedergabe) und
 * zeichnet Frame-Canvases ausschließlich bei tatsächlichem Frame- oder Einstellungswechsel.
 */
export class AnimationQaViewer {
  private root: HTMLDivElement | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private isOpen = false;

  private decodedOrig: DecodedSheet | null = null;
  private decodedOpt: DecodedSheet | null = null;
  private bgTiles: Record<QaBackgroundId, HTMLCanvasElement> | null = null;

  private animation: QaAnimationId = 'walk';
  private dir: Dir8 = 'w';
  private playing = true;
  private speed = 1;
  private zoom: number = 4;
  private background: QaBackgroundId = 'grass';
  private showDiffOverlay = false;
  private showGroundLine = true;

  private elapsedOrigMs = 0;
  private elapsedOptMs = 0;
  private manualStepMode = false;
  private manualFrameIdx = 0;

  private rafId: number | null = null;
  private lastRafTime = 0;
  private lastMainRenderSig = '';
  private lastOverviewRenderSig = '';

  // DOM refs
  private mainCanvasOrig!: HTMLCanvasElement;
  private mainCanvasOpt!: HTMLCanvasElement;
  private scratchFrameCanvas!: HTMLCanvasElement;
  private scratchCtx!: CanvasRenderingContext2D;
  private metaOrigEl!: HTMLDivElement;
  private metaOptEl!: HTMLDivElement;
  private badgeOrigEl!: HTMLSpanElement;
  private badgeOptEl!: HTMLSpanElement;
  private qaIssuesEl!: HTMLDivElement;
  private playBtn!: HTMLButtonElement;
  private speedSlider!: HTMLInputElement;
  private speedValueEl!: HTMLSpanElement;
  private gardenVerBtn: HTMLButtonElement | null = null;

  private overviewOrigCanvases = new Map<Dir8, HTMLCanvasElement>();
  private overviewOptCanvases = new Map<Dir8, HTMLCanvasElement>();
  private overviewTileEls = new Map<Dir8, HTMLElement[]>();

  private animButtons = new Map<QaAnimationId, HTMLButtonElement>();
  private dirButtons = new Map<Dir8, HTMLButtonElement>();
  private bgButtons = new Map<QaBackgroundId, HTMLButtonElement>();
  private zoomButtons = new Map<number, HTMLButtonElement>();
  private speedButtons = new Map<number, HTMLButtonElement>();
  private diffBtn!: HTMLButtonElement;
  private groundBtn!: HTMLButtonElement;

  private readonly keyHandler = (e: KeyboardEvent): void => {
    if (!this.isOpen) return;
    if (e.code === 'KeyQ' || e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    } else if (e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      this.togglePlay();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      this.stepFrame(-1);
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      this.stepFrame(1);
    } else if (e.code === 'KeyD') {
      e.preventDefault();
      e.stopPropagation();
      this.showDiffOverlay = !this.showDiffOverlay;
      this.syncToolbarState();
      this.forceRender();
    }
  };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: AnimationQaViewerOptions = {}
  ) {}

  public isOpened(): boolean {
    return this.isOpen;
  }

  public toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  public open(): void {
    if (this.isOpen) return;
    this.ensureDecoded();
    this.ensureDom();
    this.isOpen = true;
    this.root!.style.display = 'flex';
    this.options.onVisibilityChange?.(true);
    window.addEventListener('keydown', this.keyHandler, true);
    this.syncToolbarState();
    this.forceRender();
    this.startLoop();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (this.root) this.root.style.display = 'none';
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.keyHandler, true);
    this.options.onVisibilityChange?.(false);
  }

  public destroy(): void {
    this.close();
    this.root?.remove();
    this.styleEl?.remove();
    this.root = null;
    this.styleEl = null;
  }

  // -------------------------------------------------------------------------------------------
  // Einmalige Dekodierung & QA-Analyse
  // -------------------------------------------------------------------------------------------

  private ensureDecoded(): void {
    if (!this.decodedOrig && this.scene.textures.exists(HEDGEHOG_SHEET.key)) {
      this.decodedOrig = this.decodeSheet('Original (v4)', HEDGEHOG_SHEET.key);
    }
    if (!this.decodedOpt && this.scene.textures.exists(HEDGEHOG_OPT_SHEET.key)) {
      this.decodedOpt = this.decodeSheet('Optimiert (v5)', HEDGEHOG_OPT_SHEET.key);
    }
    if (!this.bgTiles) {
      this.bgTiles = this.buildBackgroundTiles();
    }
    if (!this.scratchFrameCanvas) {
      this.scratchFrameCanvas = document.createElement('canvas');
      this.scratchFrameCanvas.width = 48;
      this.scratchFrameCanvas.height = 48;
      this.scratchCtx = this.scratchFrameCanvas.getContext('2d')!;
      this.scratchCtx.imageSmoothingEnabled = false;
    }
  }

  private decodeSheet(label: string, key: string): DecodedSheet | null {
    const data = this.scene.cache.json.get(key) as AsepriteSheetData | undefined;
    if (!data?.frames || !data.meta) return null;

    const img = this.scene.textures.get(key).getSourceImage() as CanvasImageSource & {
      width: number;
      height: number;
    };
    const off = document.createElement('canvas');
    off.width = img.width;
    off.height = img.height;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, off.width, off.height).data;

    const extracted = extractFramesFromRgba(pixels, off.width, data);
    const clips: Record<string, DecodedClip> = {};
    for (const [tag, entry] of extracted) {
      const imageDatas = entry.frames.map((fr) => {
        const clamped = new Uint8ClampedArray(fr.rgba);
        return new ImageData(clamped, fr.width, fr.height);
      });
      clips[tag] = {
        frames: entry.frames,
        durationsMs: entry.durationsMs,
        cycleDurationMs: entry.durationsMs.reduce((a, b) => a + b, 0),
        imageDatas
      };
    }

    const qa = analyzeSpriteSheetQa(pixels, off.width, data);
    return { label, key, clips, qa };
  }

  private buildBackgroundTiles(): Record<QaBackgroundId, HTMLCanvasElement> {
    const foliage = paletteHex('foliage');
    const earth = paletteHex('earth');
    const stone = paletteHex('stone');

    return {
      transparent: makeQaTile((ctx) => {
        for (let y = 0; y < 16; y += 4) {
          for (let x = 0; x < 16; x += 4) {
            ctx.fillStyle = ((x + y) / 4) % 2 === 0 ? '#24302c' : '#1b2421';
            ctx.fillRect(x, y, 4, 4);
          }
        }
      }),
      grass: makeQaTile((ctx) =>
        drawOrganicQaTile(
          ctx,
          [foliage[2]!, foliage[3]!, foliage[4]!, foliage[5]!, foliage[3]!],
          7
        )
      ),
      soil: makeQaTile((ctx) =>
        drawOrganicQaTile(ctx, [earth[0]!, earth[1]!, earth[2]!, earth[3]!, earth[4]!], 13)
      ),
      stone: makeQaTile((ctx) =>
        drawOrganicQaTile(ctx, [stone[0]!, stone[1]!, stone[2]!, stone[3]!, stone[1]!], 29)
      )
    };
  }

  // -------------------------------------------------------------------------------------------
  // DOM-Aufbau
  // -------------------------------------------------------------------------------------------

  private ensureDom(): void {
    if (this.root) return;

    this.styleEl = document.createElement('style');
    this.styleEl.textContent = `
      .igel-qa-backdrop {
        position: fixed; inset: 0; z-index: 9999;
        background: rgba(9, 15, 13, 0.88);
        display: none; align-items: center; justify-content: center;
        padding: 12px; font-family: ui-monospace, 'Cascadia Mono', monospace;
        color: #edf2e6;
      }
      .igel-qa-panel {
        width: min(1160px, 100%); max-height: calc(100vh - 24px);
        overflow-y: auto; background: #131e1a;
        border: 2px solid #5f8254; border-radius: 4px;
        box-shadow: 0 12px 40px rgba(0,0,0,0.7);
        padding: 12px 14px; display: flex; flex-direction: column; gap: 10px;
      }
      .igel-qa-header {
        display: flex; align-items: center; justify-content: space-between;
        border-bottom: 1px solid #2b4036; padding-bottom: 8px; gap: 8px; flex-wrap: wrap;
      }
      .igel-qa-title { font-size: 14px; font-weight: bold; color: #f4ecd2; }
      .igel-qa-sub { font-size: 11px; color: #9cb59c; }
      .igel-qa-controls {
        display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center;
        background: #0e1613; border: 1px solid #253830; padding: 8px 10px; border-radius: 3px;
      }
      .igel-qa-group { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
      .igel-qa-lbl { font-size: 11px; color: #9cb59c; margin-right: 3px; }
      .igel-qa-btn {
        background: #1d2c26; color: #dbe6d4; border: 1px solid #3c5448;
        padding: 3px 7px; font-size: 11px; font-family: inherit; cursor: pointer; border-radius: 2px;
      }
      .igel-qa-btn:hover { background: #293e35; }
      .igel-qa-btn.active { background: #3f6d43; border-color: #9ec989; color: #fffbe8; font-weight: bold; }
      .igel-qa-btn.warn-toggle.active { background: #5a2748; border-color: #ff6ea8; color: #ffe6f2; }
      .igel-qa-stage {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 12px;
      }
      .igel-qa-card {
        background: #0e1613; border: 1px solid #2a3e35; border-radius: 3px;
        padding: 10px; display: flex; flex-direction: column; gap: 8px; align-items: center;
      }
      .igel-qa-card-head {
        width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 6px;
      }
      .igel-qa-badge {
        font-size: 10px; padding: 2px 6px; border-radius: 2px; font-weight: bold;
      }
      .igel-qa-badge.pass { background: #234d2c; color: #a8f0b4; border: 1px solid #4c9159; }
      .igel-qa-badge.fail { background: #59202d; color: #ffb3c4; border: 1px solid #bd4863; }
      .igel-qa-canvas {
        image-rendering: pixelated; image-rendering: crisp-edges;
        border: 1px solid #354c42; background: #141c19;
      }
      .igel-qa-meta {
        width: 100%; font-size: 11px; color: #c7d6c3; line-height: 1.45;
        background: #131e1a; padding: 6px 8px; border: 1px solid #22322b;
      }
      .igel-qa-issues {
        font-size: 11px; background: #111a17; border: 1px solid #2b3f37; padding: 7px 9px;
        line-height: 1.45; color: #d8e2d2;
      }
      .igel-qa-overview {
        background: #0e1613; border: 1px solid #2a3e35; border-radius: 3px; padding: 8px 10px;
        display: flex; flex-direction: column; gap: 6px;
      }
      .igel-qa-ov-grid {
        display: grid; grid-template-columns: repeat(8, minmax(76px, 1fr)); gap: 6px;
        overflow-x: auto;
      }
      .igel-qa-ov-cell {
        border: 1px solid #273931; background: #131e1a; padding: 4px;
        display: flex; flex-direction: column; align-items: center; gap: 3px; cursor: pointer;
      }
      .igel-qa-ov-cell.active { border-color: #9ec989; background: #1c2e26; }
      .igel-qa-ov-pair { display: flex; gap: 3px; align-items: center; }
    `;
    document.head.appendChild(this.styleEl);

    const root = document.createElement('div');
    root.className = 'igel-qa-backdrop';
    root.setAttribute('data-testid', 'qa-viewer');

    const panel = document.createElement('div');
    panel.className = 'igel-qa-panel';

    // Header
    const header = document.createElement('div');
    header.className = 'igel-qa-header';
    const titleBox = document.createElement('div');
    titleBox.innerHTML =
      '<div class="igel-qa-title">IGEL · Animations-QA-Viewer (Original v4 vs. Optimiert v5)</div>' +
      '<div class="igel-qa-sub">Space: Play/Pause · ←/→: Einzelbild · D: Diff-Overlay (Cyan=Nutzbewegung, Magenta=geschützt) · Q/Esc: Schließen</div>';
    header.appendChild(titleBox);

    const headerActions = document.createElement('div');
    headerActions.className = 'igel-qa-group';
    if (this.options.onGardenVersionToggle && this.options.getGardenVersion) {
      this.gardenVerBtn = this.makeBtn('', () => {
        this.options.onGardenVersionToggle!();
        this.syncToolbarState();
      });
      headerActions.appendChild(this.gardenVerBtn);
    }
    headerActions.appendChild(this.makeBtn('Schließen (Q)', () => this.close()));
    header.appendChild(headerActions);
    panel.appendChild(header);

    // Controls Bar 1: Animation + 8 Richtungen
    const bar1 = document.createElement('div');
    bar1.className = 'igel-qa-controls';
    const animGrp = this.makeGroup('Animation:');
    for (const a of ANIMATIONS_UI) {
      const btn = this.makeBtn(a.label, () => {
        this.animation = a.id;
        this.resetTime();
        this.syncToolbarState();
        this.forceRender();
      });
      btn.setAttribute('data-qa-anim', a.id);
      this.animButtons.set(a.id, btn);
      animGrp.appendChild(btn);
    }
    bar1.appendChild(animGrp);

    const dirGrp = this.makeGroup('Richtung:');
    for (const d of DIRECTIONS_UI) {
      const btn = this.makeBtn(d.label, () => this.selectDirection(d.id));
      btn.setAttribute('data-qa-dir', d.id);
      this.dirButtons.set(d.id, btn);
      dirGrp.appendChild(btn);
    }
    bar1.appendChild(dirGrp);
    panel.appendChild(bar1);

    // Controls Bar 2: Playback, Speed, Zoom, Background, Overlays
    const bar2 = document.createElement('div');
    bar2.className = 'igel-qa-controls';

    const playGrp = this.makeGroup('Wiedergabe:');
    this.playBtn = this.makeBtn('Pause', () => this.togglePlay());
    this.playBtn.setAttribute('data-qa-play', '1');
    playGrp.appendChild(this.makeBtn('◀', () => this.stepFrame(-1)));
    playGrp.appendChild(this.playBtn);
    playGrp.appendChild(this.makeBtn('▶', () => this.stepFrame(1)));
    bar2.appendChild(playGrp);

    const spdGrp = this.makeGroup('Tempo:');
    for (const sp of SPEED_PRESETS) {
      const btn = this.makeBtn(`${sp}×`, () => this.setSpeed(sp));
      this.speedButtons.set(sp, btn);
      spdGrp.appendChild(btn);
    }
    this.speedSlider = document.createElement('input');
    this.speedSlider.type = 'range';
    this.speedSlider.min = '0.25';
    this.speedSlider.max = '2';
    this.speedSlider.step = '0.05';
    this.speedSlider.value = '1';
    this.speedSlider.style.width = '76px';
    this.speedSlider.addEventListener('input', () =>
      this.setSpeed(parseFloat(this.speedSlider.value))
    );
    this.speedValueEl = document.createElement('span');
    this.speedValueEl.className = 'igel-qa-lbl';
    spdGrp.appendChild(this.speedSlider);
    spdGrp.appendChild(this.speedValueEl);
    bar2.appendChild(spdGrp);

    const zoomGrp = this.makeGroup('Zoom:');
    for (const z of ZOOM_LEVELS) {
      const btn = this.makeBtn(`${z}×`, () => {
        this.zoom = z;
        this.syncToolbarState();
        this.forceRender();
      });
      btn.setAttribute('data-qa-zoom', String(z));
      this.zoomButtons.set(z, btn);
      zoomGrp.appendChild(btn);
    }
    bar2.appendChild(zoomGrp);

    const bgGrp = this.makeGroup('Untergrund:');
    for (const b of BACKGROUNDS_UI) {
      const btn = this.makeBtn(b.label, () => {
        this.background = b.id;
        this.syncToolbarState();
        this.forceRender();
      });
      btn.setAttribute('data-qa-bg', b.id);
      this.bgButtons.set(b.id, btn);
      bgGrp.appendChild(btn);
    }
    bar2.appendChild(bgGrp);

    const ovGrp = this.makeGroup('Overlays:');
    this.diffBtn = this.makeBtn('Pixel-Diff (D)', () => {
      this.showDiffOverlay = !this.showDiffOverlay;
      this.syncToolbarState();
      this.forceRender();
    });
    this.diffBtn.classList.add('warn-toggle');
    this.diffBtn.setAttribute('data-qa-diff', '1');
    this.groundBtn = this.makeBtn('Bodenlinie y=40', () => {
      this.showGroundLine = !this.showGroundLine;
      this.syncToolbarState();
      this.forceRender();
    });
    ovGrp.appendChild(this.diffBtn);
    ovGrp.appendChild(this.groundBtn);
    bar2.appendChild(ovGrp);

    panel.appendChild(bar2);

    // Side-by-side main stage
    const stage = document.createElement('div');
    stage.className = 'igel-qa-stage';

    const buildCard = (title: string, testId: string) => {
      const card = document.createElement('div');
      card.className = 'igel-qa-card';
      const head = document.createElement('div');
      head.className = 'igel-qa-card-head';
      const hTitle = document.createElement('strong');
      hTitle.textContent = title;
      hTitle.style.fontSize = '12px';
      const badge = document.createElement('span');
      badge.className = 'igel-qa-badge';
      head.appendChild(hTitle);
      head.appendChild(badge);
      const canvas = document.createElement('canvas');
      canvas.className = 'igel-qa-canvas';
      canvas.setAttribute('data-testid', testId);
      const meta = document.createElement('div');
      meta.className = 'igel-qa-meta';
      card.appendChild(head);
      card.appendChild(canvas);
      card.appendChild(meta);
      return { card, badge, canvas, meta };
    };

    const origCard = buildCard('Original (v4)', 'qa-canvas-orig');
    const optCard = buildCard('Optimiert (v5)', 'qa-canvas-opt');
    this.badgeOrigEl = origCard.badge;
    this.mainCanvasOrig = origCard.canvas;
    this.metaOrigEl = origCard.meta;
    this.badgeOptEl = optCard.badge;
    this.mainCanvasOpt = optCard.canvas;
    this.metaOptEl = optCard.meta;
    stage.appendChild(origCard.card);
    stage.appendChild(optCard.card);
    panel.appendChild(stage);

    // QA Report Box
    this.qaIssuesEl = document.createElement('div');
    this.qaIssuesEl.className = 'igel-qa-issues';
    panel.appendChild(this.qaIssuesEl);

    // Simultaneous 8-Directions Overview
    const ovWrap = document.createElement('div');
    ovWrap.className = 'igel-qa-overview';
    const ovHead = document.createElement('div');
    ovHead.className = 'igel-qa-sub';
    ovHead.textContent =
      'Alle 8 Richtungen gleichzeitig (links Original v4 · rechts Optimiert v5 · Klick wählt Richtung):';
    ovWrap.appendChild(ovHead);

    const ovGrid = document.createElement('div');
    ovGrid.className = 'igel-qa-ov-grid';
    for (const d of DIRECTIONS_UI) {
      const cell = document.createElement('div');
      cell.className = 'igel-qa-ov-cell';
      cell.addEventListener('click', () => this.selectDirection(d.id));
      const lbl = document.createElement('span');
      lbl.className = 'igel-qa-lbl';
      lbl.textContent = d.label;
      const pair = document.createElement('div');
      pair.className = 'igel-qa-ov-pair';
      const cOrig = document.createElement('canvas');
      cOrig.className = 'igel-qa-canvas';
      cOrig.width = 48;
      cOrig.height = 48;
      const cOpt = document.createElement('canvas');
      cOpt.className = 'igel-qa-canvas';
      cOpt.width = 48;
      cOpt.height = 48;
      pair.appendChild(cOrig);
      pair.appendChild(cOpt);
      cell.appendChild(lbl);
      cell.appendChild(pair);
      ovGrid.appendChild(cell);
      this.overviewOrigCanvases.set(d.id, cOrig);
      this.overviewOptCanvases.set(d.id, cOpt);
      this.overviewTileEls.set(d.id, [cell]);
    }
    ovWrap.appendChild(ovGrid);
    panel.appendChild(ovWrap);

    root.appendChild(panel);
    document.body.appendChild(root);
    this.root = root;
  }

  private makeGroup(labelText: string): HTMLDivElement {
    const g = document.createElement('div');
    g.className = 'igel-qa-group';
    const lbl = document.createElement('span');
    lbl.className = 'igel-qa-lbl';
    lbl.textContent = labelText;
    g.appendChild(lbl);
    return g;
  }

  private makeBtn(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'igel-qa-btn';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  private selectDirection(d: Dir8): void {
    this.dir = d;
    this.syncToolbarState();
    this.forceRender();
  }

  private togglePlay(): void {
    this.playing = !this.playing;
    if (this.playing) this.manualStepMode = false;
    this.syncToolbarState();
    this.forceRender();
  }

  private stepFrame(delta: number): void {
    this.playing = false;
    this.manualStepMode = true;
    const clip = this.getClip(this.decodedOpt, this.animation, this.dir) ??
      this.getClip(this.decodedOrig, this.animation, this.dir);
    const n = clip?.frames.length ?? 4;
    this.manualFrameIdx = (this.manualFrameIdx + delta + n) % n;
    this.syncToolbarState();
    this.forceRender();
  }

  private setSpeed(val: number): void {
    this.speed = Math.max(0.25, Math.min(2, val));
    this.syncToolbarState();
  }

  private resetTime(): void {
    this.elapsedOrigMs = 0;
    this.elapsedOptMs = 0;
    this.manualFrameIdx = 0;
  }

  private syncToolbarState(): void {
    if (!this.root) return;
    for (const [id, b] of this.animButtons) b.classList.toggle('active', id === this.animation);
    for (const [id, b] of this.dirButtons) b.classList.toggle('active', id === this.dir);
    for (const [id, b] of this.bgButtons) b.classList.toggle('active', id === this.background);
    for (const [z, b] of this.zoomButtons) b.classList.toggle('active', z === this.zoom);
    for (const [sp, b] of this.speedButtons) {
      b.classList.toggle('active', Math.abs(sp - this.speed) < 0.01);
    }
    for (const [d, els] of this.overviewTileEls) {
      for (const el of els) el.classList.toggle('active', d === this.dir);
    }
    this.diffBtn.classList.toggle('active', this.showDiffOverlay);
    this.groundBtn.classList.toggle('active', this.showGroundLine);
    this.playBtn.textContent = this.playing ? 'Pause' : 'Play';
    this.speedSlider.value = String(this.speed);
    this.speedValueEl.textContent = `${this.speed.toFixed(2)}×`;
    if (this.gardenVerBtn && this.options.getGardenVersion) {
      const v = this.options.getGardenVersion();
      this.gardenVerBtn.textContent = `Garten-Igel: ${{ blender: 'Blender', opt: 'Optimiert (v5)', orig: 'Original (v4)' }[v]}`;
    }
  }

  // -------------------------------------------------------------------------------------------
  // Loop & Rendering (ohne unnötige Redraws)
  // -------------------------------------------------------------------------------------------

  private startLoop(): void {
    this.lastRafTime = performance.now();
    const tick = (now: number): void => {
      if (!this.isOpen) return;
      const dtMs = Math.min(100, Math.max(0, now - this.lastRafTime));
      this.lastRafTime = now;
      if (this.playing) {
        this.elapsedOrigMs += dtMs * this.speed;
        this.elapsedOptMs += dtMs * this.speed;
      }
      this.renderIfNeeded();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private forceRender(): void {
    this.lastMainRenderSig = '';
    this.lastOverviewRenderSig = '';
    this.renderIfNeeded();
  }

  private getClip(sheet: DecodedSheet | null, anim: QaAnimationId, dir: Dir8): DecodedClip | null {
    return sheet?.clips[`${anim}_${dir}`] ?? null;
  }

  private resolveFrameIndex(clip: DecodedClip | null, elapsedMs: number): number {
    if (!clip || clip.frames.length === 0) return 0;
    if (this.manualStepMode) return this.manualFrameIdx % clip.frames.length;
    if (clip.cycleDurationMs <= 0) return 0;
    const t = elapsedMs % clip.cycleDurationMs;
    let acc = 0;
    for (let i = 0; i < clip.durationsMs.length; i++) {
      acc += clip.durationsMs[i]!;
      if (t < acc) return i;
    }
    return 0;
  }

  private renderIfNeeded(): void {
    const origClip = this.getClip(this.decodedOrig, this.animation, this.dir);
    const optClip = this.getClip(this.decodedOpt, this.animation, this.dir);
    const fOrig = this.resolveFrameIndex(origClip, this.elapsedOrigMs);
    const fOpt = this.resolveFrameIndex(optClip, this.elapsedOptMs);

    const mainSig = [
      this.animation,
      this.dir,
      this.zoom,
      this.background,
      this.showDiffOverlay ? 1 : 0,
      this.showGroundLine ? 1 : 0,
      fOrig,
      fOpt
    ].join('|');

    if (mainSig !== this.lastMainRenderSig) {
      this.lastMainRenderSig = mainSig;
      this.drawStageCard(
        this.decodedOrig,
        origClip,
        fOrig,
        this.mainCanvasOrig,
        this.metaOrigEl,
        this.badgeOrigEl
      );
      this.drawStageCard(
        this.decodedOpt,
        optClip,
        fOpt,
        this.mainCanvasOpt,
        this.metaOptEl,
        this.badgeOptEl
      );
      this.updateQaSummary(origClip ? this.decodedOrig?.qa.clips[`${this.animation}_${this.dir}`] : undefined, optClip ? this.decodedOpt?.qa.clips[`${this.animation}_${this.dir}`] : undefined);
    }

    // 8-Directions overview uses shared sample elapsed per sheet
    const ovOrigIdx = this.resolveFrameIndex(
      this.getClip(this.decodedOrig, this.animation, 's'),
      this.elapsedOrigMs
    );
    const ovOptIdx = this.resolveFrameIndex(
      this.getClip(this.decodedOpt, this.animation, 's'),
      this.elapsedOptMs
    );
    const ovSig = `${this.animation}|${this.background}|${this.showDiffOverlay ? 1 : 0}|${ovOrigIdx}|${ovOptIdx}`;
    if (ovSig !== this.lastOverviewRenderSig) {
      this.lastOverviewRenderSig = ovSig;
      for (const d of DIRECTIONS_UI) {
        const cO = this.overviewOrigCanvases.get(d.id);
        const clipO = this.getClip(this.decodedOrig, this.animation, d.id);
        if (cO) this.drawFrameCanvas(cO, clipO, ovOrigIdx, 1, d.id, false);

        const cP = this.overviewOptCanvases.get(d.id);
        const clipP = this.getClip(this.decodedOpt, this.animation, d.id);
        if (cP) this.drawFrameCanvas(cP, clipP, ovOptIdx, 1, d.id, false);
      }
    }
  }

  private drawStageCard(
    sheet: DecodedSheet | null,
    clip: DecodedClip | null,
    frameIdx: number,
    canvas: HTMLCanvasElement,
    metaEl: HTMLDivElement,
    badgeEl: HTMLSpanElement
  ): void {
    this.drawFrameCanvas(canvas, clip, frameIdx, this.zoom, this.dir, this.showGroundLine);
    const tag = `${this.animation}_${this.dir}`;
    const report = sheet?.qa.clips[tag];

    if (!clip || !report) {
      badgeEl.className = 'igel-qa-badge';
      badgeEl.textContent = 'NICHT VORHANDEN';
      metaEl.textContent = `Tag "${tag}" existiert in diesem Sheet nicht (nur in optimierter Version).`;
      return;
    }

    badgeEl.className = `igel-qa-badge ${report.passed ? 'pass' : 'fail'}`;
    badgeEl.textContent = report.passed
      ? 'QA PASS'
      : `QA ${report.issues.length} BEFUND${report.issues.length > 1 ? 'E' : ''}`;

    const prevIdx = (frameIdx - 1 + clip.frames.length) % clip.frames.length;
    const tr = report.transitions.find((t) => t.toIndex === frameIdx) ?? report.transitions[prevIdx];
    const effFps = (report.nominalFps * this.speed).toFixed(1);
    const curBounds = report.frameBounds[frameIdx];

    metaEl.innerHTML =
      `Frame: <strong>${frameIdx}/${clip.frames.length - 1}</strong> · ` +
      `FPS: <strong>${effFps}</strong> (Basis ${report.nominalFps.toFixed(1)}) · ` +
      `Zyklus: <strong>${report.cycleDurationMs} ms</strong><br>` +
      `Boden: <strong>y=${curBounds?.groundY ?? '-'}</strong> (Jitter ${report.groundJitterPx} px) · ` +
      `Silhouetten-IoU: <strong>${(tr?.silhouetteIoU ?? 1).toFixed(3)}</strong><br>` +
      `Diff zu vorher: <strong>${tr?.changedPixels ?? 0} px</strong> ` +
      `(geschützt: <strong>${tr?.protectedChangedPixels ?? 0} px</strong>)`;
  }

  private drawFrameCanvas(
    canvas: HTMLCanvasElement,
    clip: DecodedClip | null,
    frameIdx: number,
    scale: number,
    dir: Dir8,
    drawGround: boolean
  ): void {
    const size = 48 * scale;
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const tile = this.bgTiles?.[this.background];
    if (tile) {
      const pattern = ctx.createPattern(tile, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.scale(scale, scale);
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, 48, 48);
        ctx.restore();
      }
    } else {
      ctx.clearRect(0, 0, size, size);
    }

    if (!clip || clip.imageDatas.length === 0) {
      ctx.fillStyle = '#9cb59c';
      ctx.font = `${Math.max(10, scale * 3)}px monospace`;
      ctx.fillText('—', size / 2 - 4, size / 2 + 4);
      return;
    }

    const idx = frameIdx % clip.imageDatas.length;
    this.scratchCtx.putImageData(clip.imageDatas[idx]!, 0, 0);
    ctx.drawImage(this.scratchFrameCanvas, 0, 0, 48, 48, 0, 0, size, size);

    if (this.showDiffOverlay && clip.frames.length > 1) {
      const prevIdx = (idx - 1 + clip.frames.length) % clip.frames.length;
      const masks = getDefaultHedgehogIntentionalMasks(this.animation, dir);
      const diffRgba = computeFrameDiffOverlay(
        clip.frames[prevIdx]!.rgba,
        clip.frames[idx]!.rgba,
        48,
        48,
        masks
      );
      this.scratchCtx.putImageData(new ImageData(new Uint8ClampedArray(diffRgba), 48, 48), 0, 0);
      ctx.drawImage(this.scratchFrameCanvas, 0, 0, 48, 48, 0, 0, size, size);
    }

    if (drawGround) {
      ctx.fillStyle = 'rgba(245, 90, 72, 0.78)';
      ctx.fillRect(0, (HEDGEHOG_GROUND_LINE_Y + 1) * scale - 1, size, 1);
    }
  }

  private updateQaSummary(
    origReport: AnimationClipQaReport | undefined,
    optReport: AnimationClipQaReport | undefined
  ): void {
    const lines: string[] = [];
    if (origReport) {
      const msg =
        origReport.issues.length > 0
          ? origReport.issues.map((i) => i.message).slice(0, 3).join(' | ')
          : 'Keine Fehler';
      lines.push(`<strong>Original v4 (${this.animation}_${this.dir}):</strong> ${msg}`);
    }
    if (optReport) {
      const msg =
        optReport.issues.length > 0
          ? optReport.issues.map((i) => i.message).join(' | ')
          : 'Alle QA-Prüfungen bestanden (0 Duplikate, 0 Boden-Jitter, stabile Silhouette).';
      lines.push(`<strong>Optimiert v5 (${this.animation}_${this.dir}):</strong> ${msg}`);
    }
    const dirCons = this.decodedOpt?.qa.directionConsistency[this.animation];
    if (dirCons) {
      lines.push(
        `<strong>8-Richtungs-Konsistenz (v5 ${this.animation}):</strong> ` +
          `${dirCons.passed ? 'OK' : 'BEFUND'} · Boden y=${dirCons.groundLineMinY}..${dirCons.groundLineMaxY} · ` +
          `Höhe ${dirCons.heightMinPx}..${dirCons.heightMaxPx} px · Zyklus ${dirCons.cycleDurationMinMs}..${dirCons.cycleDurationMaxMs} ms`
      );
    }
    this.qaIssuesEl.innerHTML = lines.join('<br>');
  }
}
