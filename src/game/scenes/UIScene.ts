import type { GameScene } from './GameScene';
import { JourneyPanel } from './JourneyPanel';
import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig';
import { configureLogicalCamera } from '../config/renderResolution';
import { getDictionary } from '../i18n';
import { MobileTouchOverlay } from '../input/MobileTouchOverlay';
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

const SAFE = GAME_CONFIG.display.hudSafeMargin;
export class UIScene extends Phaser.Scene {
  // Bottom-center mutually exclusive context area (interaction prompt OR auto-fading goal banner)
  private interactBox!: Phaser.GameObjects.Container;
  private interactBg!: Phaser.GameObjects.Rectangle;
  private interactText!: Phaser.GameObjects.Text;

  private goalPill!: Phaser.GameObjects.Container;
  private goalPillBg!: Phaser.GameObjects.Rectangle;
  private goalPillText!: Phaser.GameObjects.Text;
  private lastGoalText = '';
  private goalDisplaySeconds = 0;

  private panel!: JourneyPanel;
  private get audio() { return (this.scene.get(SCENE_KEYS.GAME) as GameScene).storyAudio; }
  private mobile = false;
  private touchOverlay: MobileTouchOverlay | null = null;

  // Toast banner
  private toastContainer!: Phaser.GameObjects.Container;
  private toastBg!: Phaser.GameObjects.Rectangle;
  private toastText!: Phaser.GameObjects.Text;
  private toastTimer: Phaser.Time.TimerEvent | null = null;

  // Debug HUD
  private debugContainer?: Phaser.GameObjects.Container;
  private debugInfoText!: Phaser.GameObjects.Text;
  private debugSpeedBtnText!: Phaser.GameObjects.Text;
  private debugFoodBtnText!: Phaser.GameObjects.Text;
  private debugColliderBtnText!: Phaser.GameObjects.Text;
  private debugStoryVisBtnText!: Phaser.GameObjects.Text;
  private debugTab: 'story' | 'micro' = 'story';
  private debugStoryGroup!: Phaser.GameObjects.Container;
  private debugMicroGroup!: Phaser.GameObjects.Container;
  private debugTabStoryBg!: Phaser.GameObjects.Rectangle;
  private debugTabMicroBg!: Phaser.GameObjects.Rectangle;
  private debugMicroInfoText!: Phaser.GameObjects.Text;
  private debugMicroSchedBtnText!: Phaser.GameObjects.Text;
  private debugMicroOverlayBtnText!: Phaser.GameObjects.Text;
  private debugMicroSeedBtnText!: Phaser.GameObjects.Text;
  private debugMicroKindBtnText!: Phaser.GameObjects.Text;
  private debugMicroRarityBtnText!: Phaser.GameObjects.Text;
  private debugMicroWeatherBtnText!: Phaser.GameObjects.Text;
  private debugMicroPhaseBtnText!: Phaser.GameObjects.Text;
  private debugMicroHabBtnText!: Phaser.GameObjects.Text;

  // Active modal tracking (rendered consistently via JourneyPanel on desktop & mobile)
  private activeModal: ModalPayload | null = null;
  private modalOpenedAt = 0;

  constructor() {
    super(SCENE_KEYS.UI);
  }

  public create(): void {
    configureLogicalCamera(this.cameras.main);
    this.activeModal = null;
    this.lastGoalText = '';
    this.goalDisplaySeconds = 0;
    this.debugContainer = undefined;
    this.touchOverlay = new MobileTouchOverlay(this.game);
    this.mobile = this.touchOverlay.isEnabled();
    // On a phone the page shows all of this.
    if (!this.mobile) {
      this.buildBottomContextHud();
      this.buildToast();
    }
    this.panel = new JourneyPanel(action => this.game.events.emit(GAME_EVENTS.MODAL_ACTION, action),
      this.mobile ? this.touchOverlay : null, this.audio, this.textures);
    this.cameras.main.setVisible(!this.mobile);
    this.input.enabled = !this.mobile;

    this.game.events.on(GAME_EVENTS.HUD_UPDATE, this.onHudUpdate, this);
    this.game.events.on(GAME_EVENTS.TOAST, this.onToast, this);
    this.game.events.on(GAME_EVENTS.OPEN_MODAL, this.onOpenModal, this);
    this.game.events.on(GAME_EVENTS.CLOSE_MODAL, this.onCloseModal, this);

    this.input.keyboard?.on('keydown', this.onModalKeyDown, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  public update(_time: number, deltaMs: number): void {
    if (this.goalDisplaySeconds > 0 && !this.activeModal) {
      this.goalDisplaySeconds = Math.max(
        0,
        this.goalDisplaySeconds - Math.min(0.1, deltaMs / 1000)
      );
    }
  }

  private buildBottomContextHud(): void {
    const width = GAME_CONFIG.display.baseWidth;
    const height = GAME_CONFIG.display.baseHeight;
    const bottomY = height - SAFE - 11;

    this.interactBox = this.add.container(width / 2, bottomY).setVisible(false).setDepth(320);
    this.interactBg = this.add
      .rectangle(0, 0, 180, 22, 0x14261c, 0.94)
      .setInteractive({ useHandCursor: true });
    this.interactBg.setStrokeStyle(1.5, 0xe8c76b, 0.96);
    this.interactBg.on('pointerdown', () => {
      if (!this.activeModal) {
        this.game.events.emit(GAME_EVENTS.TOUCH_ACTION, 'interact');
      }
    });
    this.interactText = this.add
      .text(0, 0, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fff4cf'
      })
      .setOrigin(0.5);
    this.interactBox.add([this.interactBg, this.interactText]);

    this.goalPill = this.add.container(width / 2, bottomY).setVisible(false).setDepth(310);
    this.goalPillBg = this.add.rectangle(0, 0, 380, 18, 0x0e1915, 0.82);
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
    this.toastContainer = this.add.container(width / 2, 78).setVisible(false).setDepth(360);
    this.toastBg = this.add.rectangle(0, 0, 300, 22, 0x12221a, 0.94);
    this.toastBg.setStrokeStyle(1.5, 0x8fb878, 0.92);
    this.toastText = this.add
      .text(0, 0, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        color: '#f5f2e4',
        align: 'center',
        wordWrap: { width: width - 48 }
      })
      .setOrigin(0.5);
    this.toastContainer.add([this.toastBg, this.toastText]);
  }

  /** Built when it is first opened: some forty labels that players never see would slow down every start. */
  private buildDebugPanel(): Phaser.GameObjects.Container {
    const height = GAME_CONFIG.display.baseHeight;
    const dict = getDictionary();
    const panelW = 356;
    const panelH = 224;

    const panel = this.add.container(SAFE, height - panelH - SAFE).setDepth(420);

    const bg = this.add.rectangle(0, 0, panelW, panelH, 0x0b1014, 0.92).setOrigin(0, 0);
    bg.setStrokeStyle(1, 0x57c5b6, 0.85);

    const title = this.add.text(6, 4, dict.debug.title, {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#6fffe9'
    });

    // Clean tab switchers: Story & Welt vs. Micro-Events QA
    this.debugTabStoryBg = this.add
      .rectangle(136, 3, 96, 13, 0x264b42, 0.96)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x6fffe9, 0.85)
      .setInteractive({ useHandCursor: true });
    const tabStoryTxt = this.add
      .text(184, 9.5, 'Story & Welt', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '7.5px',
        fontStyle: 'bold',
        color: '#eef7f4'
      })
      .setOrigin(0.5);

    this.debugTabMicroBg = this.add
      .rectangle(236, 3, 100, 13, 0x16242b, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x4ca6a8, 0.7)
      .setInteractive({ useHandCursor: true });
    const tabMicroTxt = this.add
      .text(286, 9.5, 'Micro-Events', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '7.5px',
        fontStyle: 'bold',
        color: '#c9e6e4'
      })
      .setOrigin(0.5);

    const setTab = (tab: 'story' | 'micro'): void => {
      this.debugTab = tab;
      this.debugStoryGroup.setVisible(tab === 'story');
      this.debugMicroGroup.setVisible(tab === 'micro');
      this.debugTabStoryBg.setFillStyle(tab === 'story' ? 0x264b42 : 0x16242b, 0.95);
      this.debugTabMicroBg.setFillStyle(tab === 'micro' ? 0x3b2e52 : 0x16242b, 0.95);
    };
    this.debugTabStoryBg.on('pointerdown', () => setTab('story'));
    this.debugTabMicroBg.on('pointerdown', () => setTab('micro'));

    panel.add([
      bg,
      title,
      this.debugTabStoryBg,
      tabStoryTxt,
      this.debugTabMicroBg,
      tabMicroTxt
    ]);

    const makeBtn = (
      parent: Phaser.GameObjects.Container,
      bx: number,
      by: number,
      bw: number,
      label: string,
      action: DebugAction,
      fill = 0x1a2a33
    ): Phaser.GameObjects.Text => {
      const rect = this.add.rectangle(bx, by, bw, 15, fill, 0.95).setOrigin(0, 0);
      rect.setStrokeStyle(1, 0x4ca6a8, 0.8);
      rect.setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(bx + bw / 2, by + 7.5, label, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '7.5px',
          color: '#d9f7f4'
        })
        .setOrigin(0.5);

      rect.on('pointerover', () => rect.setFillStyle(0x27404d, 1));
      rect.on('pointerout', () => rect.setFillStyle(fill, 0.95));
      rect.on('pointerdown', () => this.game.events.emit(GAME_EVENTS.DEBUG_ACTION, action));
      parent.add([rect, txt]);
      return txt;
    };

    // --- TAB 1: STORY EVENT 001 & WORLD TELEMETRY ---
    this.debugStoryGroup = this.add.container(0, 0);
    this.debugInfoText = this.add.text(6, 20, '', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '8px',
      color: '#d8ecef',
      lineSpacing: 2
    });
    this.debugStoryGroup.add(this.debugInfoText);

    this.debugSpeedBtnText = makeBtn(this.debugStoryGroup, 6, 88, 79, '[1] 1x', { type: 'cycle_speed' });
    makeBtn(this.debugStoryGroup, 89, 88, 79, dict.debug.resetNightBtn, { type: 'reset_night' });
    this.debugFoodBtnText = makeBtn(this.debugStoryGroup, 172, 88, 79, '[3] Futter', {
      type: 'toggle_food_markers'
    });
    this.debugColliderBtnText = makeBtn(this.debugStoryGroup, 255, 88, 81, '[4] Koll.', {
      type: 'toggle_colliders'
    });

    const storyHdr = this.add.text(6, 110, 'STORY EVENT 001 – EIERDIEB (QA)', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '8px',
      fontStyle: 'bold',
      color: '#f7d881'
    });
    this.debugStoryGroup.add(storyHdr);

    makeBtn(this.debugStoryGroup, 6, 123, 79, '▶ Start', { type: 'story_force_start' }, 0x264432);
    makeBtn(this.debugStoryGroup, 89, 123, 79, '↺ Reset', { type: 'story_reset' }, 0x3b2626);
    makeBtn(this.debugStoryGroup, 172, 123, 79, '⏭ Phase', { type: 'story_skip_phase' }, 0x243b45);
    this.debugStoryVisBtnText = makeBtn(
      this.debugStoryGroup,
      255,
      123,
      81,
      'WP: AN',
      { type: 'story_toggle_debug' },
      0x293b33
    );

    makeBtn(this.debugStoryGroup, 6, 143, 106, '🥚 Ei spawnen', { type: 'story_spawn_egg' }, 0x3a351f);
    makeBtn(this.debugStoryGroup, 116, 143, 106, '🐕 Hund→Igel', { type: 'story_dog_detect_player' }, 0x452b22);
    makeBtn(this.debugStoryGroup, 226, 143, 110, '📍 Zum Stall', { type: 'story_teleport_coop' }, 0x243b4a);

    const storyHint = this.add.text(
      6,
      166,
      'WP zeigt: 8 Wegpunkte, NPC-Ziele, Sound-Radien & Gehör-Diagnose',
      {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '7px',
        color: '#9dbab8'
      }
    );
    this.debugStoryGroup.add(storyHint);

    // --- TAB 2: WILDLIFE MICRO EVENTS QA PANEL ---
    this.debugMicroGroup = this.add.container(0, 0).setVisible(false);
    this.debugMicroInfoText = this.add.text(6, 19, '', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '7.1px',
      color: '#e5e0f7',
      lineSpacing: 2,
      wordWrap: { width: panelW - 12 }
    });
    this.debugMicroGroup.add(this.debugMicroInfoText);

    makeBtn(this.debugMicroGroup, 6, 134, 82, '◀ Event', { type: 'micro_select_prev' }, 0x282745);
    makeBtn(this.debugMicroGroup, 92, 134, 82, 'Event ▶', { type: 'micro_select_next' }, 0x282745);
    makeBtn(this.debugMicroGroup, 178, 134, 82, '▶ Start', { type: 'micro_force_start' }, 0x264432);
    makeBtn(this.debugMicroGroup, 264, 134, 86, '⏹ Abbruch', { type: 'micro_abort' }, 0x472525);

    makeBtn(this.debugMicroGroup, 6, 153, 82, '↺ Cooldown', { type: 'micro_reset_cooldowns' }, 0x243b45);
    this.debugMicroSchedBtnText = makeBtn(
      this.debugMicroGroup,
      92,
      153,
      82,
      'Sched: AN',
      { type: 'micro_toggle_scheduler' },
      0x293b33
    );
    this.debugMicroSeedBtnText = makeBtn(
      this.debugMicroGroup,
      178,
      153,
      82,
      '🎲 Seed',
      { type: 'micro_cycle_seed' },
      0x342a45
    );
    this.debugMicroOverlayBtnText = makeBtn(
      this.debugMicroGroup,
      264,
      153,
      86,
      'Vis: AN',
      { type: 'micro_toggle_overlay' },
      0x293b33
    );

    this.debugMicroKindBtnText = makeBtn(
      this.debugMicroGroup,
      6,
      172,
      82,
      'Kat: AN',
      { type: 'micro_toggle_kind' },
      0x362a48
    );
    this.debugMicroRarityBtnText = makeBtn(
      this.debugMicroGroup,
      92,
      172,
      82,
      'Rar: ALL',
      { type: 'micro_cycle_rarity_filter' },
      0x2f364d
    );
    this.debugMicroWeatherBtnText = makeBtn(
      this.debugMicroGroup,
      178,
      172,
      82,
      'W: REAL',
      { type: 'micro_cycle_sim_weather' },
      0x263b47
    );
    this.debugMicroPhaseBtnText = makeBtn(
      this.debugMicroGroup,
      264,
      172,
      86,
      'T: REAL',
      { type: 'micro_cycle_sim_phase' },
      0x263b47
    );

    this.debugMicroHabBtnText = makeBtn(
      this.debugMicroGroup,
      6,
      191,
      170,
      'Habitate-Overlay: AUS',
      { type: 'micro_toggle_habitats' },
      0x263d35
    );
    makeBtn(
      this.debugMicroGroup,
      180,
      191,
      170,
      '↺ Sim & Filter zurücksetzen',
      { type: 'micro_reset_sim' },
      0x3b2c2a
    );

    const microHint = this.add.text(
      6,
      210,
      'Legende: ▶ läuft · ✓ bereit · ⏳ CD · Sim ändert keinen Spielstand',
      {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '6.6px',
        color: '#b6a8d6'
      }
    );
    this.debugMicroGroup.add(microHint);

    panel.add([this.debugStoryGroup, this.debugMicroGroup]);
    setTab('story');
    return panel;
  }

  private onHudUpdate = (snapshot: HudSnapshot): void => {
    this.touchOverlay?.syncHud(snapshot);
    this.panel.update(snapshot);
    if (this.mobile) return;
    // Keep desktop toasts clear of top-center story cards and encounter banners.
    if (snapshot.discovery) {
      this.toastContainer.setAlpha(0);
    } else {
      this.toastContainer.setY(snapshot.encounter ? 290 : snapshot.tutorial ? 104 : 78).setAlpha(1);
    }
    // Bottom-center mutually exclusive context area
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
      // Key hints mean nothing on a phone.
      const touch = this.touchOverlay?.isEnabled() ?? false;
      this.interactText.setText(touch ? snapshot.interactionPrompt.replace(/^\[\w\]\s*/, '') : snapshot.interactionPrompt);
      const boxW = Math.min(
        GAME_CONFIG.display.baseWidth - SAFE * 2,
        Math.max(150, Math.ceil(this.interactText.width) + 22)
      );
      this.interactBg.setSize(boxW, 22);
      this.interactBg.updateDisplayOrigin();
      (this.interactBg.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(boxW, 22);
      this.interactBox.setVisible(true);
      this.goalPill.setVisible(false);
    } else {
      this.interactBox.setVisible(false);
      const showGoal =
        !this.activeModal && !snapshot.debug.enabled && !snapshot.tutorial && this.goalDisplaySeconds > 0;
      this.goalPill.setVisible(showGoal);
    }

    this.updateDebugPanel(snapshot.debug);
  };

  private updateDebugPanel(debug: DebugTelemetry): void {
    this.debugContainer?.setVisible(debug.enabled);
    if (!debug.enabled) return;
    this.debugContainer ??= this.buildDebugPanel();

    const dict = getDictionary();
    this.debugInfoText.setText(
      [
        `FPS: ${debug.fps}  Obj: ${debug.gameObjectCount}  ${debug.phase}`,
        `Pos: (${debug.playerX}, ${debug.playerY}) Tile: (${debug.tileX}, ${debug.tileY})`,
        `Energie: ${debug.energy}  Gewicht: ${debug.weightGrams}g  Deckung: ${debug.inCover ? 'JA' : 'NEIN'}`,
        `Fuchs: ${debug.foxState} (${debug.foxDistance}px)  ${debug.windLabel}`,
        `Event: ${debug.storyEventState}`
      ].join('\n')
    );

    this.debugSpeedBtnText.setText(`[1] ${debug.timeScale}x`);
    this.debugFoodBtnText.setText(`[3] Fut:${debug.showFoodMarkers ? dict.debug.on : dict.debug.off}`);
    this.debugColliderBtnText.setText(`[4] Kol:${debug.showColliders ? dict.debug.on : dict.debug.off}`);
    this.debugStoryVisBtnText.setText(`WP:${debug.showStoryDebug ? dict.debug.on : dict.debug.off}`);

    const m = debug.microDebug;
    if (this.debugTab === 'micro') {
      this.debugMicroInfoText.setText(
        [
          `Aktiv:${m.activeCount} (Ton:${m.activeAudioCount}) Bereit:${m.eligibleCount}/${m.registeredCount} Pause:${m.ambientGapSeconds}s`,
          m.compactRosterLine,
          `${m.selectedId} – ${m.selectedTitle} [${m.selectedKind}/${m.selectedRarity}]`,
          `Status:${m.selectedLifecycle} | Ph:${m.selectedPhase} | CD:${m.selectedCooldown}s | Letzt:${m.selectedLastOutcome}`,
          `Hab:${m.selectedHabitats} | Lokal:${m.localHabitats}`,
          `Akteure:${m.selectedActors} | Trigger:${m.selectedEligible ? '✓ BEREIT' : `✗ ${m.selectedFailedReasons}`}`,
          `Verlauf: ${m.historyLine}`
        ].join('\n')
      );
      this.debugMicroSchedBtnText.setText(`Sched:${m.schedulerEnabled ? dict.debug.on : dict.debug.off}`);
      this.debugMicroOverlayBtnText.setText(`Vis:${m.showOverlay ? dict.debug.on : dict.debug.off}`);
      this.debugMicroSeedBtnText.setText(`🎲 ${m.seed.toString(16).slice(-4)}`);
      this.debugMicroKindBtnText.setText(`Kat:${m.selectedKindDisabled ? dict.debug.off : dict.debug.on}`);
      this.debugMicroRarityBtnText.setText(`Rar:${m.rarityFilter.slice(0, 6)}`);
      this.debugMicroWeatherBtnText.setText(`W:${m.simWeather.slice(0, 6)}`);
      this.debugMicroPhaseBtnText.setText(`T:${m.simPhase.slice(0, 6)}`);
      this.debugMicroHabBtnText.setText(`Habitate-Overlay: ${m.showHabitatOverlay ? dict.debug.on : dict.debug.off}`);
    }
  }

  private onToast = (payload: ToastPayload): void => {
    if (this.mobile) return this.panel.notify(payload);
    this.toastText.setText(payload.message);
    const toastW = Math.min(
      GAME_CONFIG.display.baseWidth - SAFE * 2,
      Math.max(190, Math.ceil(this.toastText.width) + 24)
    );
    const toastH = Math.max(20, Math.ceil(this.toastText.height) + 10);
    this.toastBg.setSize(toastW, toastH);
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
    this.modalOpenedAt = this.time.now;
    this.touchOverlay?.setModalOpen(true);
    this.panel.show(payload);
  };

  private onCloseModal = (): void => {
    this.activeModal = null;
    this.panel.close();
    this.touchOverlay?.setModalOpen(false);
  };

  private onModalKeyDown = (event: KeyboardEvent): void => {
    if (!this.activeModal) return;
    if (this.time.now - this.modalOpenedAt < 180) return;

    const code = event.code;
    // Avoid firing both HTML control activation and global shortcut when a button/input has focus.
    if (
      code !== 'Escape' &&
      event.target instanceof HTMLElement &&
      event.target.closest('button, select, input, summary')
    ) {
      return;
    }

    switch (this.activeModal.type) {
      case 'story':
      case 'winter':
        if (code === 'Escape') this.emitAction({ type: 'resume' });
        break;
      case 'pause':
        if (code === 'Escape' || code === 'KeyP') {
          this.emitAction({ type: 'resume' });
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
      case 'hazard_hit':
        if (code === 'Enter' || code === 'Space') {
          this.emitAction({ type: 'confirm_fox_recover' });
        }
        break;
    }
  };

  private emitAction(action: ModalAction): void {
    this.game.events.emit(GAME_EVENTS.MODAL_ACTION, action);
  }

  private cleanup(): void {
    this.game.events.off(GAME_EVENTS.HUD_UPDATE, this.onHudUpdate, this);
    this.game.events.off(GAME_EVENTS.TOAST, this.onToast, this);
    this.game.events.off(GAME_EVENTS.OPEN_MODAL, this.onOpenModal, this);
    this.game.events.off(GAME_EVENTS.CLOSE_MODAL, this.onCloseModal, this);
    this.input.keyboard?.off('keydown', this.onModalKeyDown, this);
    this.panel.destroy();
    this.touchOverlay?.destroy();
    this.touchOverlay = null;
  }
}
