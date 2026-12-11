import * as Phaser from 'phaser';
import { ATLAS_KEYS, UI_FRAMES, type UiFrameKey } from '../assets/AssetRegistry';
import { GAME_CONFIG, type NoteId } from '../config/gameConfig';
import { configureLogicalCamera } from '../config/renderResolution';
import { formatText, getDictionary } from '../i18n';
import type { NightPhase } from '../systems/TimeSystem';
import {
  GAME_EVENTS,
  SCENE_KEYS,
  type DebugAction,
  type DebugTelemetry,
  type HudSnapshot,
  type ModalAction,
  type ModalPayload,
  type ToastPayload
} from './SceneEvents';

const ALL_NOTES: readonly NoteId[] = [
  'note_birth_nest',
  'note_foraging',
  'note_hedge_corridor',
  'note_fox_danger',
  'note_day_shelter'
];

const SAFE = GAME_CONFIG.display.hudSafeMargin;
const RESOURCE_BAR_W = 72;
const SUNRISE_BAR_W = 74;

export class UIScene extends Phaser.Scene {
  // Top-left compact resource panel
  private energyBarFill!: Phaser.GameObjects.Rectangle;
  private energyValueText!: Phaser.GameObjects.Text;
  private fatBarFill!: Phaser.GameObjects.Rectangle;
  private fatValueText!: Phaser.GameObjects.Text;
  private statusPill!: Phaser.GameObjects.Container;
  private statusPillBg!: Phaser.GameObjects.Rectangle;
  private statusPillIcon!: Phaser.GameObjects.Image;
  private statusPillText!: Phaser.GameObjects.Text;

  // Top-right compact night & time panel
  private phaseIcon!: Phaser.GameObjects.Image;
  private nightText!: Phaser.GameObjects.Text;
  private clockText!: Phaser.GameObjects.Text;
  private remainingText!: Phaser.GameObjects.Text;
  private sunriseBarFill!: Phaser.GameObjects.Rectangle;
  private zoneLabelBg!: Phaser.GameObjects.Rectangle;
  private zoneLabelText!: Phaser.GameObjects.Text;
  private notesCountText!: Phaser.GameObjects.Text;

  // Bottom-center mutually exclusive context area (interaction prompt OR auto-fading goal banner)
  private interactBox!: Phaser.GameObjects.Container;
  private interactBg!: Phaser.GameObjects.Rectangle;
  private interactText!: Phaser.GameObjects.Text;

  private goalPill!: Phaser.GameObjects.Container;
  private goalPillBg!: Phaser.GameObjects.Rectangle;
  private goalPillText!: Phaser.GameObjects.Text;
  private lastGoalText = '';
  private goalDisplaySeconds = 0;

  // Hover tooltip (pixel-styled, strictly clamped inside safe screen margins)
  private tooltipBox!: Phaser.GameObjects.Container;
  private tooltipBg!: Phaser.GameObjects.Rectangle;
  private tooltipText!: Phaser.GameObjects.Text;
  private activeTooltipSource: 'energy' | 'fat' | 'clock' | 'notes' | 'pause' | null = null;
  private lastSnapshot: HudSnapshot | null = null;

  // Toast banner
  private toastContainer!: Phaser.GameObjects.Container;
  private toastBg!: Phaser.GameObjects.Rectangle;
  private toastText!: Phaser.GameObjects.Text;
  private toastTimer: Phaser.Time.TimerEvent | null = null;

  // Debug HUD
  private debugContainer!: Phaser.GameObjects.Container;
  private debugInfoText!: Phaser.GameObjects.Text;
  private debugSpeedBtnText!: Phaser.GameObjects.Text;
  private debugFoodBtnText!: Phaser.GameObjects.Text;
  private debugColliderBtnText!: Phaser.GameObjects.Text;

  // Modal container
  private modalContainer!: Phaser.GameObjects.Container;
  private activeModal: ModalPayload | null = null;
  private modalSubView: 'default' | 'controls' = 'default';
  private resetConfirmArmed = false;
  private modalOpenedAt = 0;

  constructor() {
    super(SCENE_KEYS.UI);
  }

  public create(): void {
    configureLogicalCamera(this.cameras.main);
    this.activeModal = null;
    this.modalSubView = 'default';
    this.resetConfirmArmed = false;
    this.lastGoalText = '';
    this.goalDisplaySeconds = 0;
    this.activeTooltipSource = null;
    this.lastSnapshot = null;

    this.buildTopLeftHud();
    this.buildTopRightHud();
    this.buildBottomContextHud();
    this.buildToast();
    this.buildTooltip();
    this.buildDebugPanel();
    this.buildTouchControlsIfCoarsePointer();

    this.modalContainer = this.add.container(0, 0).setDepth(500);

    this.game.events.on(GAME_EVENTS.HUD_UPDATE, this.onHudUpdate, this);
    this.game.events.on(GAME_EVENTS.TOAST, this.onToast, this);
    this.game.events.on(GAME_EVENTS.OPEN_MODAL, this.onOpenModal, this);
    this.game.events.on(GAME_EVENTS.CLOSE_MODAL, this.onCloseModal, this);

    this.input.keyboard?.on('keydown', this.onModalKeyDown, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  public update(_time: number, deltaMs: number): void {
    if (this.goalDisplaySeconds > 0 && !this.activeModal) {
      this.goalDisplaySeconds = Math.max(0, this.goalDisplaySeconds - Math.min(0.1, deltaMs / 1000));
    }
  }

  private buildTopLeftHud(): void {
    const x = SAFE;
    const y = SAFE;
    const panelW = 128;
    const panelH = 36;

    // Compact dark pixel-art frame with subtle moss border
    const bg = this.add.rectangle(x, y, panelW, panelH, 0x0e1915, 0.86).setOrigin(0, 0);
    bg.setStrokeStyle(1.5, 0x5c7e54, 0.92);

    // Row 1: Energy icon + slim bar + compact numeric value
    this.add.image(x + 11, y + 10, ATLAS_KEYS.UI, UI_FRAMES.ENERGY).setOrigin(0.5);
    this.add.rectangle(x + 21, y + 7, RESOURCE_BAR_W, 6, 0x1b2922).setOrigin(0, 0);
    this.energyBarFill = this.add
      .rectangle(x + 21, y + 7, RESOURCE_BAR_W, 6, 0x73bd60)
      .setOrigin(0, 0);
    this.energyValueText = this.add
      .text(x + panelW - 6, y + 5, '78', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#eef4e4'
      })
      .setOrigin(1, 0);

    // Row 2: Fat reserves icon + slim bar + compact numeric value
    this.add.image(x + 11, y + 26, ATLAS_KEYS.UI, UI_FRAMES.FAT).setOrigin(0.5);
    this.add.rectangle(x + 21, y + 23, RESOURCE_BAR_W, 5, 0x262016).setOrigin(0, 0);
    this.fatBarFill = this.add
      .rectangle(x + 21, y + 23, 12, 5, 0xe0a943)
      .setOrigin(0, 0);
    this.fatValueText = this.add
      .text(x + panelW - 6, y + 20, '16', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#f5dc98'
      })
      .setOrigin(1, 0);

    // Interactive hover tooltip hit zones for Energy & Fat rows
    const energyHit = this.add
      .rectangle(x, y, panelW, 18, 0x000000, 0)
      .setOrigin(0, 0)
      .setInteractive();
    energyHit.on('pointerover', () => this.showTooltipFor('energy', x, y + panelH + 4));
    energyHit.on('pointerout', () => this.hideTooltip('energy'));

    const fatHit = this.add
      .rectangle(x, y + 18, panelW, 18, 0x000000, 0)
      .setOrigin(0, 0)
      .setInteractive();
    fatHit.on('pointerover', () => this.showTooltipFor('fat', x, y + panelH + 4));
    fatHit.on('pointerout', () => this.hideTooltip('fat'));

    // Compact active-only status pill below resource panel (In Deckung / Schnüffelt / Erschöpft)
    this.statusPill = this.add.container(x, y + panelH + 5).setVisible(false);
    this.statusPillBg = this.add.rectangle(0, 0, 86, 16, 0x102019, 0.88).setOrigin(0, 0);
    this.statusPillBg.setStrokeStyle(1, 0x76a868, 0.85);
    this.statusPillIcon = this.add.image(9, 8, ATLAS_KEYS.UI, UI_FRAMES.COVER).setOrigin(0.5);
    this.statusPillText = this.add
      .text(18, 3, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#c9f2b8'
      })
      .setOrigin(0, 0);
    this.statusPill.add([this.statusPillBg, this.statusPillIcon, this.statusPillText]);
  }

  private buildTopRightHud(): void {
    const width = GAME_CONFIG.display.baseWidth;
    const panelW = 140;
    const panelH = 36;
    const x = width - panelW - SAFE;
    const y = SAFE;

    const bg = this.add.rectangle(x, y, panelW, panelH, 0x0e1915, 0.86).setOrigin(0, 0);
    bg.setStrokeStyle(1.5, 0x5c7e54, 0.92);

    // Row 1: Dynamic phase icon + Night label + Clock time
    this.phaseIcon = this.add.image(x + 11, y + 10, ATLAS_KEYS.UI, UI_FRAMES.DUSK).setOrigin(0.5);
    this.nightText = this.add.text(x + 21, y + 5, 'Nacht 1', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#f2ead0'
    });
    this.clockText = this.add
      .text(x + panelW - 6, y + 5, '20:00', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f8dd8c'
      })
      .setOrigin(1, 0);

    // Row 2: Sunrise progress bar + remaining time until 06:00
    this.add.rectangle(x + 7, y + 23, SUNRISE_BAR_W, 5, 0x1b2434).setOrigin(0, 0);
    this.sunriseBarFill = this.add
      .rectangle(x + 7, y + 23, 1, 5, 0x7ba5db)
      .setOrigin(0, 0);
    this.remainingText = this.add
      .text(x + panelW - 6, y + 20, '10h 00m', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        color: '#b7cde0'
      })
      .setOrigin(1, 0);

    // Hover tooltip on time panel
    const clockHit = this.add
      .rectangle(x, y, panelW, panelH, 0x000000, 0)
      .setOrigin(0, 0)
      .setInteractive();
    clockHit.on('pointerover', () => this.showTooltipFor('clock', width - SAFE, y + panelH + 24));
    clockHit.on('pointerout', () => this.hideTooltip('clock'));

    // Row below top-right panel: Compact zone badge + icon buttons for Notes [N] & Pause [Esc]
    const subY = y + panelH + 5;
    const pauseX = width - SAFE - 16;
    const notesX = pauseX - 28;

    // Pause icon button
    const pauseBg = this.add
      .rectangle(pauseX, subY, 16, 16, 0x111f1a, 0.86)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x5c7e54, 0.85)
      .setInteractive({ useHandCursor: true });
    this.add.image(pauseX + 8, subY + 8, ATLAS_KEYS.UI, UI_FRAMES.PAUSE).setOrigin(0.5);
    pauseBg.on('pointerover', () => {
      pauseBg.setFillStyle(0x213a2e, 1);
      this.showTooltipFor('pause', width - SAFE, subY + 20);
    });
    pauseBg.on('pointerout', () => {
      pauseBg.setFillStyle(0x111f1a, 0.86);
      this.hideTooltip('pause');
    });
    pauseBg.on('pointerdown', () => {
      if (!this.activeModal) {
        this.emitAction({ type: 'open_pause' });
      }
    });

    // Notes icon button + compact count
    const notesBg = this.add
      .rectangle(notesX, subY, 24, 16, 0x111f1a, 0.86)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x5c7e54, 0.85)
      .setInteractive({ useHandCursor: true });
    this.add.image(notesX + 7, subY + 8, ATLAS_KEYS.UI, UI_FRAMES.NOTES).setOrigin(0.5);
    this.notesCountText = this.add
      .text(notesX + 21, subY + 4, '1', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        color: '#f2e09d'
      })
      .setOrigin(1, 0);
    notesBg.on('pointerover', () => {
      notesBg.setFillStyle(0x213a2e, 1);
      this.showTooltipFor('notes', width - SAFE, subY + 20);
    });
    notesBg.on('pointerout', () => {
      notesBg.setFillStyle(0x111f1a, 0.86);
      this.hideTooltip('notes');
    });
    notesBg.on('pointerdown', () => {
      if (!this.activeModal) {
        this.emitAction({ type: 'open_notes' });
      }
    });

    // Compact current zone badge right-aligned to the left of the Notes icon button
    const zoneRight = notesX - 4;
    this.zoneLabelBg = this.add
      .rectangle(zoneRight, subY, 84, 16, 0x0e1915, 0.78)
      .setOrigin(1, 0)
      .setStrokeStyle(1, 0x456143, 0.75);
    this.zoneLabelText = this.add
      .text(zoneRight - 5, subY + 4, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        color: '#c9d9c2'
      })
      .setOrigin(1, 0);
  }

  private buildBottomContextHud(): void {
    const width = GAME_CONFIG.display.baseWidth;
    const height = GAME_CONFIG.display.baseHeight;
    const bottomY = height - SAFE - 11;

    // 1. Contextual interaction prompt pill (appears ONLY when near food or shelter)
    this.interactBox = this.add.container(width / 2, bottomY).setVisible(false).setDepth(320);
    this.interactBg = this.add.rectangle(0, 0, 180, 20, 0x14261c, 0.94);
    this.interactBg.setStrokeStyle(1.5, 0xe8c76b, 0.96);
    this.interactText = this.add
      .text(0, 0, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fff4cf'
      })
      .setOrigin(0.5);
    this.interactBox.add([this.interactBg, this.interactText]);

    // 2. Concise auto-fading objective pill (hidden whenever an interaction prompt is active!)
    this.goalPill = this.add.container(width / 2, bottomY).setVisible(false).setDepth(310);
    this.goalPillBg = this.add.rectangle(0, 0, 380, 18, 0x0e1915, 0.8);
    this.goalPillBg.setStrokeStyle(1, 0x52734d, 0.75);
    this.goalPillText = this.add
      .text(0, 0, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        color: '#dce8d3'
      })
      .setOrigin(0.5);
    this.goalPill.add([this.goalPillBg, this.goalPillText]);
  }

  private buildToast(): void {
    const width = GAME_CONFIG.display.baseWidth;
    // Positioned cleanly below both top HUD panels and sub-row buttons (zero overlap!)
    this.toastContainer = this.add.container(width / 2, 78).setVisible(false).setDepth(360);
    this.toastBg = this.add.rectangle(0, 0, 300, 20, 0x12221a, 0.93);
    this.toastBg.setStrokeStyle(1.5, 0x8fb878, 0.92);
    this.toastText = this.add
      .text(0, 0, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        color: '#f5f2e4'
      })
      .setOrigin(0.5);
    this.toastContainer.add([this.toastBg, this.toastText]);
  }

  private buildTooltip(): void {
    this.tooltipBox = this.add.container(0, 0).setVisible(false).setDepth(450);
    this.tooltipBg = this.add.rectangle(0, 0, 180, 20, 0x0c1512, 0.96).setOrigin(0, 0);
    this.tooltipBg.setStrokeStyle(1, 0x9fc28e, 0.92);
    this.tooltipText = this.add
      .text(6, 4, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        color: '#f2f0e0'
      })
      .setOrigin(0, 0);
    this.tooltipBox.add([this.tooltipBg, this.tooltipText]);
  }

  private showTooltipFor(
    source: 'energy' | 'fat' | 'clock' | 'notes' | 'pause',
    anchorX: number,
    anchorY: number
  ): void {
    if (this.activeModal || !this.lastSnapshot) return;
    this.activeTooltipSource = source;
    const text = this.resolveTooltipText(source, this.lastSnapshot);
    this.tooltipText.setText(text);

    const w = Math.min(360, Math.ceil(this.tooltipText.width) + 12);
    const h = Math.ceil(this.tooltipText.height) + 8;
    this.tooltipBg.setSize(w, h);

    const maxX = GAME_CONFIG.display.baseWidth - SAFE - w;
    const clampedX = Math.max(SAFE, Math.min(maxX, anchorX > 320 ? anchorX - w : anchorX));
    const maxY = GAME_CONFIG.display.baseHeight - SAFE - h;
    const clampedY = Math.max(SAFE, Math.min(maxY, anchorY));

    this.tooltipBox.setPosition(clampedX, clampedY).setVisible(true);
  }

  private hideTooltip(source: 'energy' | 'fat' | 'clock' | 'notes' | 'pause'): void {
    if (this.activeTooltipSource === source) {
      this.activeTooltipSource = null;
      this.tooltipBox.setVisible(false);
    }
  }

  private resolveTooltipText(
    source: 'energy' | 'fat' | 'clock' | 'notes' | 'pause',
    snapshot: HudSnapshot
  ): string {
    const dict = getDictionary();
    switch (source) {
      case 'energy':
        return formatText(dict.hud.tooltips.energy, { value: Math.round(snapshot.energy) });
      case 'fat':
        return formatText(dict.hud.tooltips.fatReserves, {
          value: Math.round(snapshot.fatReserves)
        });
      case 'clock':
        return formatText(dict.hud.tooltips.clock, {
          phase: this.getPhaseLabel(snapshot.phase),
          remaining: this.formatRemainingLong(snapshot.remainingSimulatedMinutes)
        });
      case 'notes':
        return formatText(dict.hud.tooltips.notes, {
          found: snapshot.discoveredNotes.length,
          total: ALL_NOTES.length
        });
      case 'pause':
        return dict.hud.tooltips.pause;
    }
  }

  private buildDebugPanel(): void {
    const height = GAME_CONFIG.display.baseHeight;
    const dict = getDictionary();
    const panelW = 210;
    const panelH = 122;

    this.debugContainer = this.add
      .container(SAFE, height - panelH - SAFE)
      .setDepth(420)
      .setVisible(false);

    const bg = this.add.rectangle(0, 0, panelW, panelH, 0x0b1014, 0.88).setOrigin(0, 0);
    bg.setStrokeStyle(1, 0x57c5b6, 0.85);

    const title = this.add.text(6, 4, dict.debug.title, {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#6fffe9'
    });

    this.debugInfoText = this.add.text(6, 17, '', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '8px',
      color: '#d8ecef',
      lineSpacing: 2
    });

    const makeBtn = (
      bx: number,
      by: number,
      bw: number,
      label: string,
      action: DebugAction
    ): Phaser.GameObjects.Text => {
      const rect = this.add.rectangle(bx, by, bw, 15, 0x1a2a33, 0.95).setOrigin(0, 0);
      rect.setStrokeStyle(1, 0x4ca6a8, 0.8);
      rect.setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(bx + bw / 2, by + 7.5, label, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '8px',
          color: '#d9f7f4'
        })
        .setOrigin(0.5);

      rect.on('pointerover', () => rect.setFillStyle(0x27404d, 1));
      rect.on('pointerout', () => rect.setFillStyle(0x1a2a33, 0.95));
      rect.on('pointerdown', () => this.game.events.emit(GAME_EVENTS.DEBUG_ACTION, action));
      this.debugContainer.add([rect, txt]);
      return txt;
    };

    this.debugContainer.add([bg, title, this.debugInfoText]);
    this.debugSpeedBtnText = makeBtn(6, 84, 97, '[1] Zeit: 1x', { type: 'cycle_speed' });
    makeBtn(107, 84, 97, dict.debug.resetNightBtn, { type: 'reset_night' });
    this.debugFoodBtnText = makeBtn(6, 102, 97, '[3] Futter: AUS', {
      type: 'toggle_food_markers'
    });
    this.debugColliderBtnText = makeBtn(107, 102, 97, '[4] Kollision: AN', {
      type: 'toggle_colliders'
    });
  }

  private buildTouchControlsIfCoarsePointer(): void {
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    if (!isCoarsePointer) {
      return;
    }

    const width = GAME_CONFIG.display.baseWidth;
    const height = GAME_CONFIG.display.baseHeight;
    const dpadX = 56;
    const dpadY = height - 74;

    const addDirBtn = (ox: number, oy: number, symbol: string, ax: number, ay: number): void => {
      const btn = this.add
        .circle(dpadX + ox, dpadY + oy, 15, 0x12211a, 0.55)
        .setStrokeStyle(1.5, 0x95b887, 0.75)
        .setInteractive();
      this.add
        .text(dpadX + ox, dpadY + oy, symbol, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '11px',
          color: '#edf5e6'
        })
        .setOrigin(0.5);

      btn.on('pointerdown', () => this.game.events.emit(GAME_EVENTS.TOUCH_AXIS, { x: ax, y: ay }));
      btn.on('pointerup', () => this.game.events.emit(GAME_EVENTS.TOUCH_AXIS, { x: 0, y: 0 }));
      btn.on('pointerout', () => this.game.events.emit(GAME_EVENTS.TOUCH_AXIS, { x: 0, y: 0 }));
    };

    addDirBtn(0, -24, '▲', 0, -1);
    addDirBtn(0, 24, '▼', 0, 1);
    addDirBtn(-24, 0, '◀', -1, 0);
    addDirBtn(24, 0, '▶', 1, 0);

    const addActionBtn = (
      bx: number,
      by: number,
      label: string,
      action: 'sniff' | 'interact'
    ): void => {
      const btn = this.add
        .circle(bx, by, 18, 0x1c3424, 0.62)
        .setStrokeStyle(1.5, 0xe8c76b, 0.85)
        .setInteractive();
      this.add
        .text(bx, by, label, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fff4d4'
        })
        .setOrigin(0.5);
      btn.on('pointerdown', () => this.game.events.emit(GAME_EVENTS.TOUCH_ACTION, action));
    };

    addActionBtn(width - 78, height - 62, 'E', 'sniff');
    addActionBtn(width - 36, height - 76, 'F', 'interact');
  }

  private onHudUpdate = (snapshot: HudSnapshot): void => {
    this.lastSnapshot = snapshot;
    const dict = getDictionary();

    // Energy
    const energyRatio = Math.max(0, Math.min(1, snapshot.energy / snapshot.maxEnergy));
    this.energyBarFill.setSize(Math.max(1, Math.round(RESOURCE_BAR_W * energyRatio)), 6);
    const energyColor = snapshot.isExhausted
      ? 0xd6544b
      : snapshot.isLowEnergy
        ? 0xe89b48
        : 0x74be62;
    this.energyBarFill.setFillStyle(energyColor);
    this.energyValueText.setText(`${Math.round(snapshot.energy)}`);

    // Fat reserves
    const fatRatio = Math.max(0, Math.min(1, snapshot.fatReserves / snapshot.maxFatReserves));
    this.fatBarFill.setSize(Math.max(1, Math.round(RESOURCE_BAR_W * fatRatio)), 5);
    this.fatValueText.setText(`${Math.round(snapshot.fatReserves)}`);

    // Compact active-only status pill (highest priority state + icon)
    if (snapshot.isExhausted) {
      this.updateStatusPill(UI_FRAMES.EXHAUSTED, dict.hud.exhausted, '#ff9a85', 0xd66654);
    } else if (snapshot.isInCover) {
      this.updateStatusPill(UI_FRAMES.COVER, dict.hud.inCover, '#baf0a5', 0x6ea862);
    } else if (snapshot.isSniffing) {
      this.updateStatusPill(UI_FRAMES.SNIFF, dict.hud.sniffing, '#fae59e', 0xd9b85c);
    } else {
      this.statusPill.setVisible(false);
    }

    // Night, clock, dynamic phase icon & remaining time until sunrise
    this.phaseIcon.setFrame(this.getPhaseIconFrame(snapshot.phase));
    this.nightText.setText(formatText(dict.hud.nightLabel, { night: snapshot.night }));
    this.clockText.setText(snapshot.clockFormatted);

    const remainingCompact = this.formatRemainingCompact(snapshot.remainingSimulatedMinutes);
    this.remainingText.setText(remainingCompact);
    this.remainingText.setColor(snapshot.phase === 'SUNRISE_WARNING' ? '#ffae66' : '#b7cde0');

    this.sunriseBarFill.setSize(Math.max(1, Math.round(SUNRISE_BAR_W * snapshot.nightProgress)), 5);
    const barColor =
      snapshot.phase === 'SUNRISE_WARNING'
        ? 0xf2934b
        : snapshot.phase === 'DAWN'
          ? 0xd69cb8
          : 0x7ba5db;
    this.sunriseBarFill.setFillStyle(barColor);

    // Compact zone label & notes badge count
    const zoneName = dict.zones[snapshot.zoneId];
    this.zoneLabelText.setText(zoneName);
    const zoneW = Math.ceil(this.zoneLabelText.width) + 10;
    this.zoneLabelBg.setSize(zoneW, 16);
    this.zoneLabelBg.updateDisplayOrigin();
    this.notesCountText.setText(`${snapshot.discoveredNotes.length}`);

    // Bottom-center mutually exclusive context area (never overlaps debug or each other)
    if (snapshot.goalText !== this.lastGoalText) {
      this.lastGoalText = snapshot.goalText;
      this.goalDisplaySeconds = 7.5;
      this.goalPillText.setText(snapshot.goalText);
      const goalW = Math.min(
        GAME_CONFIG.display.baseWidth - SAFE * 2,
        Math.ceil(this.goalPillText.width) + 18
      );
      this.goalPillBg.setSize(goalW, 18);
      this.goalPillBg.updateDisplayOrigin();
    }

    if (snapshot.interactionPrompt && !this.activeModal) {
      this.interactText.setText(snapshot.interactionPrompt);
      const boxW = Math.min(
        GAME_CONFIG.display.baseWidth - SAFE * 2,
        Math.max(150, Math.ceil(this.interactText.width) + 22)
      );
      this.interactBg.setSize(boxW, 20);
      this.interactBg.updateDisplayOrigin();
      this.interactBox.setVisible(true);
      this.goalPill.setVisible(false);
    } else {
      this.interactBox.setVisible(false);
      const showGoal =
        !this.activeModal &&
        !snapshot.debug.enabled &&
        this.goalDisplaySeconds > 0;
      this.goalPill.setVisible(showGoal);
    }

    // Live-refresh hovered tooltip text if open
    if (this.activeTooltipSource && this.tooltipBox.visible) {
      this.tooltipText.setText(this.resolveTooltipText(this.activeTooltipSource, snapshot));
      const w = Math.min(360, Math.ceil(this.tooltipText.width) + 12);
      this.tooltipBg.setSize(w, Math.ceil(this.tooltipText.height) + 8);
    }

    this.updateDebugPanel(snapshot.debug);
  };

  private updateStatusPill(
    iconFrame: UiFrameKey,
    label: string,
    textColor: string,
    borderColor: number
  ): void {
    this.statusPillIcon.setFrame(iconFrame);
    this.statusPillText.setText(label).setColor(textColor);
    const pillW = Math.ceil(this.statusPillText.width) + 24;
    this.statusPillBg.setSize(pillW, 16);
    this.statusPillBg.setStrokeStyle(1, borderColor, 0.9);
    this.statusPill.setVisible(true);
  }

  private formatRemainingCompact(mins: number): string {
    if (mins <= 0) return '0m';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0) {
      return `-${h}h${String(m).padStart(2, '0')}`;
    }
    return `-${m}m`;
  }

  private formatRemainingLong(mins: number): string {
    const dict = getDictionary();
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0) {
      return formatText(dict.hud.remainingHours, { hours: h, mins: String(m).padStart(2, '0') });
    }
    return formatText(dict.hud.remainingMinutes, { mins: m });
  }

  private getPhaseIconFrame(phase: NightPhase): UiFrameKey {
    switch (phase) {
      case 'DUSK':
        return UI_FRAMES.DUSK;
      case 'NIGHT':
        return UI_FRAMES.MOON;
      case 'DAWN':
        return UI_FRAMES.DAWN;
      case 'SUNRISE_WARNING':
      case 'DAYBREAK_EXPIRED':
        return UI_FRAMES.SUN_WARN;
    }
  }

  private updateDebugPanel(debug: DebugTelemetry): void {
    this.debugContainer.setVisible(debug.enabled);
    if (!debug.enabled) return;

    const dict = getDictionary();
    this.debugInfoText.setText(
      [
        `FPS: ${debug.fps}  Obj: ${debug.gameObjectCount}  ${debug.phase}`,
        `Pos: (${debug.playerX}, ${debug.playerY}) Tile: (${debug.tileX}, ${debug.tileY})`,
        `Energie: ${debug.energy} Fett: ${debug.fatReserves} Deckung: ${debug.inCover ? 'JA' : 'NEIN'}`,
        `Fuchs: ${debug.foxState} (Dist: ${debug.foxDistance}px)`
      ].join('\n')
    );

    this.debugSpeedBtnText.setText(formatText(dict.debug.speedBtn, { scale: debug.timeScale }));
    this.debugFoodBtnText.setText(
      formatText(dict.debug.foodMarkersBtn, {
        state: debug.showFoodMarkers ? dict.debug.on : dict.debug.off
      })
    );
    this.debugColliderBtnText.setText(
      formatText(dict.debug.collidersBtn, {
        state: debug.showColliders ? dict.debug.on : dict.debug.off
      })
    );
  }

  private onToast = (payload: ToastPayload): void => {
    this.toastText.setText(payload.message);
    const toastW = Math.min(
      GAME_CONFIG.display.baseWidth - SAFE * 2,
      Math.max(190, Math.ceil(this.toastText.width) + 24)
    );
    this.toastBg.setSize(toastW, 20);
    this.toastBg.updateDisplayOrigin();

    const borderColor =
      payload.tone === 'warn' ? 0xf29f54 : payload.tone === 'good' ? 0x89d97c : 0x89b4c9;
    this.toastBg.setStrokeStyle(1.5, borderColor, 0.95);
    this.toastContainer.setVisible(true);

    if (this.toastTimer) {
      this.toastTimer.remove(false);
    }
    this.toastTimer = this.time.delayedCall(payload.durationMs ?? 2800, () => {
      this.toastContainer.setVisible(false);
    });
  };

  private onOpenModal = (payload: ModalPayload): void => {
    this.activeModal = payload;
    this.modalSubView = 'default';
    this.resetConfirmArmed = false;
    this.modalOpenedAt = this.time.now;
    this.tooltipBox.setVisible(false);
    this.activeTooltipSource = null;
    this.renderModal();
  };

  private onCloseModal = (): void => {
    this.activeModal = null;
    this.modalSubView = 'default';
    this.resetConfirmArmed = false;
    this.modalContainer.removeAll(true);
  };

  private renderModal(): void {
    this.modalContainer.removeAll(true);
    if (!this.activeModal) return;

    const width = GAME_CONFIG.display.baseWidth;
    const height = GAME_CONFIG.display.baseHeight;
    const dict = getDictionary();

    const backdrop = this.add
      .rectangle(0, 0, width, height, 0x070d0b, 0.72)
      .setOrigin(0, 0)
      .setInteractive();
    this.modalContainer.add(backdrop);

    switch (this.activeModal.type) {
      case 'pause':
        this.renderPauseModal(this.activeModal.discoveredNotes, this.activeModal.goalText);
        break;
      case 'notes':
        this.renderNotesModal(this.activeModal.discoveredNotes);
        break;
      case 'shelter':
        this.renderShelterModal(this.activeModal.shelterId, this.activeModal.isNight1BirthNest);
        break;
      case 'night_transition':
        this.renderNightTransitionModal(this.activeModal);
        break;
      case 'daybreak_penalty':
        this.renderSimpleEventModal(
          dict.events.daybreakTitle,
          formatText(dict.events.daybreakBody, { penalty: this.activeModal.energyPenalty }),
          dict.events.daybreakContinue,
          0xe8a454,
          () => this.emitAction({ type: 'confirm_daybreak_restart' })
        );
        break;
      case 'fox_caught':
        this.renderSimpleEventModal(
          dict.events.foxCatchTitle,
          formatText(dict.events.foxCatchBody, { penalty: this.activeModal.energyPenalty }),
          dict.events.foxCatchContinue,
          0xe07855,
          () => this.emitAction({ type: 'confirm_fox_recover' })
        );
        break;
    }
  }

  private renderPauseModal(discoveredNotes: NoteId[], goalText: string): void {
    const dict = getDictionary();
    const cx = GAME_CONFIG.display.baseWidth / 2;
    const cy = GAME_CONFIG.display.baseHeight / 2;

    if (this.modalSubView === 'controls') {
      const box = this.add.rectangle(cx, cy, 404, 198, 0x13211b, 0.97);
      box.setStrokeStyle(2, 0x7fa36d, 0.95);
      const title = this.add
        .text(cx, cy - 76, dict.pause.controlsTitle, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#f5edd4'
        })
        .setOrigin(0.5);
      const body = this.add
        .text(cx, cy - 10, dict.pause.controlsBody, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '10px',
          color: '#d4e2cc',
          lineSpacing: 6,
          align: 'left'
        })
        .setOrigin(0.5);
      this.modalContainer.add([box, title, body]);
      this.addModalButton(cx, cy + 72, 160, 24, dict.pause.back, 0x355c3a, () => {
        this.modalSubView = 'default';
        this.renderModal();
      });
      return;
    }

    const box = this.add.rectangle(cx, cy, 340, 250, 0x13211b, 0.97);
    box.setStrokeStyle(2, 0x7fa36d, 0.95);
    const title = this.add
      .text(cx, cy - 102, dict.pause.title, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f5edd4'
      })
      .setOrigin(0.5);

    const goal = this.add
      .text(cx, cy - 76, formatText(dict.pause.currentGoalLabel, { goal: goalText }), {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        color: '#c9e0bd',
        align: 'center',
        wordWrap: { width: 312 }
      })
      .setOrigin(0.5);

    this.modalContainer.add([box, title, goal]);

    this.addModalButton(cx, cy - 38, 240, 25, dict.pause.resume, 0x3a653d, () =>
      this.emitAction({ type: 'resume' })
    );
    this.addModalButton(
      cx,
      cy - 7,
      240,
      25,
      formatText(dict.pause.notes, {
        found: discoveredNotes.length,
        total: ALL_NOTES.length
      }),
      0x294a38,
      () => this.emitAction({ type: 'open_notes' })
    );
    this.addModalButton(cx, cy + 24, 240, 25, dict.pause.controls, 0x294238, () => {
      this.modalSubView = 'controls';
      this.renderModal();
    });
    this.addModalButton(
      cx,
      cy + 55,
      240,
      25,
      this.resetConfirmArmed ? dict.pause.resetConfirm : dict.pause.resetSave,
      0x592f29,
      () => {
        if (!this.resetConfirmArmed) {
          this.resetConfirmArmed = true;
          this.renderModal();
          return;
        }
        this.emitAction({ type: 'reset_save' });
      }
    );
    this.addModalButton(cx, cy + 86, 240, 25, dict.pause.mainMenu, 0x2f3b35, () =>
      this.emitAction({ type: 'return_to_menu' })
    );
  }

  private renderNotesModal(discoveredNotes: NoteId[]): void {
    const dict = getDictionary();
    const cx = GAME_CONFIG.display.baseWidth / 2;
    const cy = GAME_CONFIG.display.baseHeight / 2;

    const box = this.add.rectangle(cx, cy, 488, 294, 0x13201b, 0.97);
    box.setStrokeStyle(2, 0x87ad72, 0.95);
    const title = this.add
      .text(cx, cy - 128, dict.notes.title, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f5edd4'
      })
      .setOrigin(0.5);
    const subtitle = this.add
      .text(cx, cy - 110, dict.notes.subtitle, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        color: '#a9c29f'
      })
      .setOrigin(0.5);

    this.modalContainer.add([box, title, subtitle]);

    let y = cy - 88;
    for (const noteId of ALL_NOTES) {
      const unlocked = discoveredNotes.includes(noteId);
      const entry = dict.notes.entries[noteId];

      const rowBg = this.add
        .rectangle(cx, y + 16, 452, 39, unlocked ? 0x1c3125 : 0x16201c, 0.95)
        .setStrokeStyle(1, unlocked ? 0x678f5c : 0x394a42, 0.85);

      const heading = this.add.text(
        cx - 216,
        y + 2,
        unlocked ? `● ${entry.title}` : `○ ???`,
        {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: unlocked ? '#f4e3a3' : '#73857a'
        }
      );

      const body = this.add.text(cx - 216, y + 14, unlocked ? entry.body : dict.notes.locked, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '8px',
        color: unlocked ? '#d5e3cc' : '#6c7d74',
        wordWrap: { width: 432 }
      });

      this.modalContainer.add([rowBg, heading, body]);
      y += 44;
    }

    this.addModalButton(cx, cy + 130, 170, 22, dict.notes.closeHint, 0x355c3a, () =>
      this.emitAction({ type: 'resume' })
    );
  }

  private renderShelterModal(
    shelterId: 'shelter_birth_nest' | 'shelter_deadwood_pile',
    isNight1BirthNest: boolean
  ): void {
    const dict = getDictionary();
    const cx = GAME_CONFIG.display.baseWidth / 2;
    const cy = GAME_CONFIG.display.baseHeight / 2;

    const name =
      shelterId === 'shelter_deadwood_pile'
        ? dict.shelters.shelter_deadwood_pile
        : dict.shelters.shelter_birth_nest;
    const desc =
      shelterId === 'shelter_deadwood_pile'
        ? dict.shelters.shelter_deadwood_pile_desc
        : dict.shelters.shelter_birth_nest_desc;

    const boxH = isNight1BirthNest ? 190 : 168;
    const box = this.add.rectangle(cx, cy, 412, boxH, 0x13221b, 0.97);
    box.setStrokeStyle(2, 0x9bc483, 0.95);

    const heading = this.add
      .text(cx, cy - boxH / 2 + 22, name, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f7eccb'
      })
      .setOrigin(0.5);

    const body = this.add
      .text(cx, cy - 22, desc, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        color: '#d8e6cf',
        align: 'center',
        wordWrap: { width: 374 }
      })
      .setOrigin(0.5);

    this.modalContainer.add([box, heading, body]);

    if (isNight1BirthNest) {
      const hint = this.add
        .text(cx, cy + 12, dict.shelters.birthNestHint, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '9px',
          color: '#f0cf7d',
          align: 'center',
          wordWrap: { width: 374 }
        })
        .setOrigin(0.5);
      this.modalContainer.add(hint);
    }

    const btnY = cy + boxH / 2 - 48;
    this.addModalButton(cx, btnY, 272, 26, dict.shelters.sleepAction, 0x3b693e, () =>
      this.emitAction({ type: 'sleep_at_shelter', shelterId })
    );
    this.addModalButton(cx, btnY + 30, 272, 22, dict.shelters.cancelAction, 0x2b3e34, () =>
      this.emitAction({ type: 'resume' })
    );
  }

  private renderNightTransitionModal(
    payload: Extract<ModalPayload, { type: 'night_transition' }>
  ): void {
    const dict = getDictionary();
    const cx = GAME_CONFIG.display.baseWidth / 2;
    const cy = GAME_CONFIG.display.baseHeight / 2;

    const box = this.add.rectangle(cx, cy, 456, 204, 0x111e1d, 0.98);
    box.setStrokeStyle(2, 0xe8c76b, 0.95);

    const title = this.add
      .text(
        cx,
        cy - 74,
        formatText(dict.events.nightCompleteTitle, { night: payload.completedNight }),
        {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f9e9b6'
        }
      )
      .setOrigin(0.5);

    const stats = this.add
      .text(
        cx,
        cy - 34,
        formatText(dict.events.nightCompleteStats, {
          food: payload.foodCollectedThisNight,
          fat: payload.fatReserves,
          energy: payload.energy
        }),
        {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '10px',
          color: '#cde3c6',
          align: 'center',
          wordWrap: { width: 420 }
        }
      )
      .setOrigin(0.5);

    const tip = this.add
      .text(cx, cy + 14, formatText(dict.events.nightCompleteTip, { tip: payload.tip }), {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        color: '#b5ccb8',
        align: 'center',
        wordWrap: { width: 408 }
      })
      .setOrigin(0.5);

    this.modalContainer.add([box, title, stats, tip]);

    this.addModalButton(
      cx,
      cy + 70,
      320,
      28,
      formatText(dict.events.nightCompleteNext, { nextNight: payload.nextNight }),
      0x3c6b40,
      () => this.emitAction({ type: 'confirm_night_transition' })
    );
  }

  private renderSimpleEventModal(
    titleStr: string,
    bodyStr: string,
    buttonStr: string,
    borderColor: number,
    onConfirm: () => void
  ): void {
    const cx = GAME_CONFIG.display.baseWidth / 2;
    const cy = GAME_CONFIG.display.baseHeight / 2;

    const box = this.add.rectangle(cx, cy, 424, 174, 0x1a1919, 0.97);
    box.setStrokeStyle(2, borderColor, 0.95);

    const title = this.add
      .text(cx, cy - 58, titleStr, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffe4b5'
      })
      .setOrigin(0.5);

    const body = this.add
      .text(cx, cy - 8, bodyStr, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        color: '#e5ddd0',
        align: 'center',
        wordWrap: { width: 384 },
        lineSpacing: 4
      })
      .setOrigin(0.5);

    this.modalContainer.add([box, title, body]);
    this.addModalButton(cx, cy + 56, 260, 26, buttonStr, 0x5c422c, onConfirm);
  }

  private addModalButton(
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    fillColor: number,
    onClick: () => void
  ): void {
    const bg = this.add.rectangle(x, y, w, h, fillColor, 0.96);
    bg.setStrokeStyle(1.5, 0xa8c296, 0.9);
    bg.setInteractive({ useHandCursor: true });

    const label = this.add
      .text(x, y, text, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f5f1e1'
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => bg.setAlpha(1).setStrokeStyle(2, 0xf7e199, 1));
    bg.on('pointerout', () => bg.setAlpha(0.96).setStrokeStyle(1.5, 0xa8c296, 0.9));
    bg.on('pointerdown', onClick);

    this.modalContainer.add([bg, label]);
  }

  private onModalKeyDown = (event: KeyboardEvent): void => {
    if (!this.activeModal) return;
    if (this.time.now - this.modalOpenedAt < 180) return;

    const code = event.code;

    switch (this.activeModal.type) {
      case 'pause':
        if (code === 'Escape' || code === 'KeyP') {
          if (this.modalSubView === 'controls') {
            this.modalSubView = 'default';
            this.renderModal();
          } else {
            this.emitAction({ type: 'resume' });
          }
        }
        break;

      case 'notes':
        if (code === 'Escape' || code === 'KeyN') {
          this.emitAction({ type: 'resume' });
        }
        break;

      case 'shelter':
        if (code === 'Escape') {
          this.emitAction({ type: 'resume' });
        } else if (code === 'KeyF' || code === 'Enter' || code === 'Space') {
          this.emitAction({ type: 'sleep_at_shelter', shelterId: this.activeModal.shelterId });
        }
        break;

      case 'night_transition':
        if (code === 'Enter' || code === 'Space') {
          this.emitAction({ type: 'confirm_night_transition' });
        }
        break;

      case 'daybreak_penalty':
        if (code === 'Enter' || code === 'Space') {
          this.emitAction({ type: 'confirm_daybreak_restart' });
        }
        break;

      case 'fox_caught':
        if (code === 'Enter' || code === 'Space') {
          this.emitAction({ type: 'confirm_fox_recover' });
        }
        break;
    }
  };

  private emitAction(action: ModalAction): void {
    this.game.events.emit(GAME_EVENTS.MODAL_ACTION, action);
  }

  private getPhaseLabel(phase: NightPhase): string {
    const dict = getDictionary();
    switch (phase) {
      case 'DUSK':
        return dict.phases.dusk;
      case 'NIGHT':
        return dict.phases.night;
      case 'DAWN':
        return dict.phases.dawn;
      case 'SUNRISE_WARNING':
        return dict.phases.sunriseWarning;
      case 'DAYBREAK_EXPIRED':
        return dict.phases.daybreak;
    }
  }

  private cleanup(): void {
    this.game.events.off(GAME_EVENTS.HUD_UPDATE, this.onHudUpdate, this);
    this.game.events.off(GAME_EVENTS.TOAST, this.onToast, this);
    this.game.events.off(GAME_EVENTS.OPEN_MODAL, this.onOpenModal, this);
    this.game.events.off(GAME_EVENTS.CLOSE_MODAL, this.onCloseModal, this);
    this.input.keyboard?.off('keydown', this.onModalKeyDown, this);
  }
}
