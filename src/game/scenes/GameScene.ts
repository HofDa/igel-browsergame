import * as Phaser from 'phaser';
import { GAME_CONFIG, type NoteId, type ShelterId, type ZoneId } from '../config/gameConfig';
import { configureLogicalCamera } from '../config/renderResolution';
import {
  createGardenWorldDefinition,
  getZoneAtPoint,
  type WorldDefinition,
  type WorldRect
} from '../config/worldData';
import { FoodItem } from '../entities/FoodItem';
import { Fox } from '../entities/Fox';
import { Hedgehog } from '../entities/Hedgehog';
import { Shelter } from '../entities/Shelter';
import { formatText, getDictionary } from '../i18n';
import { InputController } from '../input/InputController';
import { GameState } from '../state/GameState';
import { EnergySystem } from '../systems/EnergySystem';
import { FoodSystem } from '../systems/FoodSystem';
import { isPointInsideRect } from '../systems/FoxAI';
import { computePlayerMovement, resolveFacing8 } from '../systems/MovementSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { ShelterSystem } from '../systems/ShelterSystem';
import { TimeSystem } from '../systems/TimeSystem';
import { AtmosphereRenderer } from '../world/AtmosphereRenderer';
import { buildGardenWorld, type BuiltGardenWorld } from '../world/GardenWorldBuilder';
import {
  GAME_EVENTS,
  SCENE_KEYS,
  type DebugAction,
  type GameSceneInitData,
  type HudSnapshot,
  type ModalAction,
  type ModalPayload,
  type ToastPayload
} from './SceneEvents';

export class GameScene extends Phaser.Scene {
  private worldDef!: WorldDefinition;
  private builtWorld!: BuiltGardenWorld;
  private atmosphere!: AtmosphereRenderer;
  private inputController!: InputController;

  private saveSystem!: SaveSystem;
  private gameState!: GameState;
  private timeSystem!: TimeSystem;
  private energySystem!: EnergySystem;
  private foodSystem!: FoodSystem;
  private shelterSystem!: ShelterSystem;

  private hedgehog!: Hedgehog;
  private fox!: Fox;
  private foodItems = new Map<string, FoodItem>();
  private shelterEntities = new Map<ShelterId, Shelter>();

  private debugGraphics!: Phaser.GameObjects.Graphics;

  private activeModalOpen = false;
  private currentZone: ZoneId = 'area_a_nest';
  private foodCollectedThisNight = 0;
  private modalLockRemaining = 0;

  // Debug state
  private debugEnabled = false;
  private debugShowFoodMarkers = false;
  private debugShowColliders = true;
  private lastFoxDistance = 0;

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  public create(data?: GameSceneInitData): void {
    configureLogicalCamera(this.cameras.main);
    this.activeModalOpen = false;
    this.foodCollectedThisNight = 0;
    this.modalLockRemaining = 0;
    this.debugEnabled = false;
    this.debugShowFoodMarkers = false;
    this.debugShowColliders = true;
    this.foodItems.clear();
    this.shelterEntities.clear();

    this.saveSystem = new SaveSystem();
    const loadedSave = data?.loadSaved ? this.saveSystem.load() : null;
    this.gameState = loadedSave ? GameState.fromSaveData(loadedSave) : GameState.createFresh();
    this.foodCollectedThisNight = this.gameState.collectedFoodIds.length;

    this.worldDef = createGardenWorldDefinition();
    const worldWidth = this.worldDef.tilesX * this.worldDef.tileSize;
    const worldHeight = this.worldDef.tilesY * this.worldDef.tileSize;

    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
    this.builtWorld = buildGardenWorld(this, this.worldDef);

    // Core simulation systems
    this.timeSystem = new TimeSystem();
    this.energySystem = new EnergySystem(this.gameState.energy, this.gameState.fatReserves);
    this.foodSystem = new FoodSystem(this.worldDef.foodSpawns, this.gameState.collectedFoodIds);
    this.shelterSystem = new ShelterSystem(
      this.worldDef.shelters,
      this.gameState.discoveredShelters
    );

    // Instantiate shelters
    for (const def of this.worldDef.shelters) {
      const entity = new Shelter(this, def);
      this.shelterEntities.set(def.id, entity);
    }

    // Instantiate food items (respecting saved collected IDs)
    for (const spawn of this.worldDef.foodSpawns) {
      const item = new FoodItem(this, spawn);
      if (this.foodSystem.isCollected(spawn.id)) {
        item.collect();
      }
      this.foodItems.set(spawn.id, item);
    }

    // Spawn hedgehog at last safe shelter
    const spawnShelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
    this.hedgehog = new Hedgehog(this, spawnShelter.spawnX, spawnShelter.spawnY);
    this.currentZone = getZoneAtPoint(
      this.worldDef.zones,
      spawnShelter.spawnX,
      spawnShelter.spawnY
    );

    // Spawn fox on patrol route in the wild garden
    this.fox = new Fox(this, this.worldDef.foxStart, this.worldDef.foxWaypoints);

    // Arcade Physics collisions (ground footprints only)
    this.physics.add.collider(this.hedgehog.sprite, this.builtWorld.solidGroup);
    this.physics.add.collider(this.fox.sprite, this.builtWorld.solidGroup);

    // Smooth camera following within world bounds
    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.startFollow(
      this.hedgehog.sprite,
      true,
      GAME_CONFIG.camera.followLerpX,
      GAME_CONFIG.camera.followLerpY
    );
    this.cameras.main.setDeadzone(
      GAME_CONFIG.camera.deadzoneWidth,
      GAME_CONFIG.camera.deadzoneHeight
    );
    this.cameras.main.setRoundPixels(true);

    // Multi-layer atmosphere & localized warm garden light sources
    this.atmosphere = new AtmosphereRenderer(
      this,
      spawnShelter.spawnX,
      spawnShelter.spawnY,
      this.worldDef.lightSources
    );

    // Debug visualization layer (hidden unless debug mode is enabled)
    this.debugGraphics = this.add.graphics().setDepth(2950);

    // Decoupled input controller
    this.inputController = new InputController(this);

    // Launch UI overlay scene & wire communication events
    if (this.scene.isActive(SCENE_KEYS.UI)) {
      this.scene.stop(SCENE_KEYS.UI);
    }
    this.scene.launch(SCENE_KEYS.UI);

    this.registerEventListeners();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupListeners, this);

    this.persistState();
    this.updateAtmosphere(0);
    this.emitHudSnapshot();
  }

  /** Explicit threat signal for predator encounters and simulation commands. */
  public setDangerActive(active: boolean, source = 'danger'): void {
    this.hedgehog.setDangerActive(active, source);
  }

  public update(_time: number, deltaMs: number): void {
    const deltaSeconds = Math.min(0.05, Math.max(0, deltaMs / 1000));
    if (this.modalLockRemaining > 0) {
      this.modalLockRemaining = Math.max(0, this.modalLockRemaining - deltaSeconds);
    }

    const input = this.inputController.sample();

    if (input.debugTogglePressed) {
      this.debugEnabled = !this.debugEnabled;
      if (!this.debugEnabled) {
        this.debugGraphics.clear();
      }
    }

    if (this.debugEnabled) {
      if (input.debugSpeedPressed) this.handleDebugAction({ type: 'cycle_speed' });
      if (input.debugResetNightPressed) this.handleDebugAction({ type: 'reset_night' });
      if (input.debugFoodMarkersPressed) this.handleDebugAction({ type: 'toggle_food_markers' });
      if (input.debugCollidersPressed) this.handleDebugAction({ type: 'toggle_colliders' });
    }

    if (this.activeModalOpen) {
      this.hedgehog.stopMotion();
      this.fox.stopMotion();
      this.renderDebugOverlay();
      this.emitHudSnapshot();
      return;
    }

    if (this.modalLockRemaining <= 0) {
      if (input.pausePressed) {
        this.openModal({
          type: 'pause',
          discoveredNotes: [...this.gameState.discoveredNotes],
          goalText: this.getCurrentGoalText()
        });
        return;
      }
      if (input.notesPressed) {
        this.openModal({
          type: 'notes',
          discoveredNotes: [...this.gameState.discoveredNotes]
        });
        return;
      }
    }

    // 1. Update cover detection & overhanging tree canopy translucency
    const footBefore = this.hedgehog.getFootPosition();
    const inCover = this.checkCoverAndCanopies(footBefore.x, footBefore.y);
    this.hedgehog.setInCover(inCover);

    // 2. Movement (8 directions, normalized)
    const locked = this.hedgehog.isDefending;
    const movement = computePlayerMovement(locked ? 0 : input.moveX, locked ? 0 : input.moveY, {
      isInCover: inCover,
      isExhausted: this.energySystem.isExhausted(),
      currentFacing: this.hedgehog.getFacing(),
      currentFacing8: this.hedgehog.getFacing8()
    });
    this.hedgehog.applyMovement(movement, deltaSeconds);

    // 3. Sniff action (E / Space)
    if (!locked && input.sniffPressed && this.hedgehog.triggerSniff()) {
      this.energySystem.consumeSniffCost();
      const foot = this.hedgehog.getFootPosition();
      const sniffedFood = this.foodSystem.findInSniffRadius(
        foot.x,
        foot.y,
        GAME_CONFIG.sniff.radius
      );
      const dict = getDictionary();
      if (sniffedFood.length > 0) {
        this.emitToast({
          message: formatText(dict.events.sniffFoundCount, { count: sniffedFood.length }),
          tone: 'info',
          durationMs: 2200
        });
      } else {
        this.emitToast({
          message: dict.events.sniffNoneFound,
          tone: 'info',
          durationMs: 1800
        });
      }
    }

    // 4. Energy drain
    this.energySystem.update(deltaSeconds, movement.movementRatio);
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getFatReserves()
    );

    // 5. Night clock & lighting phase transitions
    const timeEvents = this.timeSystem.update(deltaSeconds);
    if (timeEvents.enteredSunriseWarning) {
      this.emitToast({
        message: getDictionary().events.sunriseWarningToast,
        tone: 'warn',
        durationMs: 4200
      });
    }
    if (timeEvents.reachedDaybreak) {
      this.handleDaybreakExpired();
      return;
    }

    // 6. Zone discovery & nature notes
    const foot = this.hedgehog.getFootPosition();
    const newZone = getZoneAtPoint(this.worldDef.zones, foot.x, foot.y);
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      const unlocked = this.gameState.recordZoneEntered(newZone);
      if (unlocked) {
        this.notifyUnlockedNote(unlocked);
        this.persistState();
      }
    }

    // 7. Highlight sniffed or nearby food & shelters
    this.updateFoodAndShelterVisuals(deltaSeconds, foot.x, foot.y);

    // 8. Interact action (F)
    if (!locked && input.interactPressed && this.modalLockRemaining <= 0) {
      this.handleInteraction(foot.x, foot.y);
    }

    // 9. Update Fox AI & check catch consequence
    const foxStep = this.fox.update(
      deltaSeconds,
      foot.x,
      foot.y,
      inCover,
      this.builtWorld.solidColliders
    );
    this.lastFoxDistance = Math.round(foxStep.distanceToPlayer);

    if (foxStep.enteredAlert) {
      const foxFoot = this.fox.getFootPosition();
      const threatDir = resolveFacing8(
        foxFoot.x - foot.x,
        foxFoot.y - foot.y,
        this.hedgehog.getFacing8()
      );
      this.hedgehog.triggerStartled(threatDir);
      const unlocked = this.gameState.recordFoxEncounter();
      this.emitToast({
        message: getDictionary().events.foxAlertToast,
        tone: 'warn',
        durationMs: 3200
      });
      if (unlocked) {
        this.notifyUnlockedNote(unlocked);
      }
      this.persistState();
    }

    if (foxStep.caughtPlayer) {
      this.handleFoxCatch();
      return;
    }

    // 10. Atmosphere, debug overlay & HUD snapshot
    this.updateAtmosphere(deltaSeconds);
    this.renderDebugOverlay();
    this.emitHudSnapshot();
  }

  private checkCoverAndCanopies(footX: number, footY: number): boolean {
    let hidden = false;
    for (const bush of this.builtWorld.coverBushes) {
      const inside = isPointInsideRect(footX, footY, bush.zone);
      bush.sprite.setAlpha(inside ? 0.72 : 1);
      if (inside) {
        hidden = true;
      }
    }

    for (const tree of this.builtWorld.overhangingCanopies) {
      const behindCanopy = isPointInsideRect(footX, footY, tree.canopyZone);
      tree.sprite.setAlpha(behindCanopy ? 0.72 : 1);
    }

    return hidden;
  }

  private updateFoodAndShelterVisuals(deltaSeconds: number, footX: number, footY: number): void {
    const sniffing = this.hedgehog.isSniffing();
    const sniffedFoodIds = new Set<string>();

    if (sniffing) {
      for (const match of this.foodSystem.findInSniffRadius(
        footX,
        footY,
        GAME_CONFIG.sniff.radius
      )) {
        sniffedFoodIds.add(match.spawn.id);
      }
    }

    for (const [id, item] of this.foodItems) {
      const showHighlight = sniffing && sniffedFoodIds.has(id);
      item.setSniffHighlight(showHighlight);
      item.update(deltaSeconds);
    }

    const nearestShelter = this.shelterSystem.findNearestInteractable(footX, footY);
    const sniffedShelters = sniffing
      ? new Set(
          this.shelterSystem
            .findInRadius(footX, footY, GAME_CONFIG.sniff.shelterRadius)
            .map((m) => m.shelter.id)
        )
      : new Set<ShelterId>();

    for (const [id, shelter] of this.shelterEntities) {
      const isNear = nearestShelter?.shelter.id === id;
      if (isNear) {
        const wasNew = this.shelterSystem.markDiscovered(id);
        if (wasNew) {
          const unlocked = this.gameState.recordShelterDiscovered(id);
          if (unlocked) {
            this.notifyUnlockedNote(unlocked);
          }
          this.persistState();
        }
      }
      shelter.setHighlight(isNear || sniffedShelters.has(id));
      shelter.update(deltaSeconds);
    }
  }

  private handleInteraction(footX: number, footY: number): void {
    const foodMatch = this.foodSystem.findNearestInteractable(
      footX,
      footY,
      GAME_CONFIG.player.interactionRadius
    );
    if (foodMatch) {
      const collected = this.foodSystem.collect(foodMatch.spawn.id);
      if (collected) {
        this.foodItems.get(collected.id)?.collect();
        const gain = this.energySystem.consumeFood(collected.type);
        this.foodCollectedThisNight += 1;

        const unlocked = this.gameState.recordFoodCollected(
          collected.id,
          collected.type,
          gain.energy,
          gain.fatReserves
        );

        const dict = getDictionary();
        const foodName = dict.food[collected.type];
        this.emitToast({
          message: formatText(dict.food.collectedToast, {
            name: foodName,
            energy: Math.round(gain.energyGained),
            fat: Math.round(gain.fatGained)
          }),
          tone: 'good',
          durationMs: 2600
        });

        if (unlocked) {
          this.notifyUnlockedNote(unlocked);
        }
        this.persistState();
      }
      return;
    }

    const shelterMatch = this.shelterSystem.findNearestInteractable(footX, footY);
    if (shelterMatch) {
      const shelterId = shelterMatch.shelter.id;
      const unlocked = this.gameState.recordShelterDiscovered(shelterId);
      if (unlocked) {
        this.notifyUnlockedNote(unlocked);
      }
      this.persistState();

      this.openModal({
        type: 'shelter',
        shelterId,
        isNight1BirthNest: this.gameState.night === 1 && shelterId === 'shelter_birth_nest'
      });
    }
  }

  private handleFoxCatch(): void {
    const penalty = GAME_CONFIG.energy.foxAttackEnergyPenalty;
    this.energySystem.applyPenalty(penalty);
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getFatReserves()
    );
    this.cameras.main.shake(220, 0.008);
    this.persistState();

    this.openModal({
      type: 'fox_caught',
      energyPenalty: penalty
    });
  }

  private handleDaybreakExpired(): void {
    const penalty = GAME_CONFIG.energy.sunriseEnergyPenalty;
    this.energySystem.applyPenalty(penalty);
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getFatReserves()
    );
    this.persistState();

    this.openModal({
      type: 'daybreak_penalty',
      energyPenalty: penalty
    });
  }

  private openModal(payload: ModalPayload): void {
    this.activeModalOpen = true;
    this.modalLockRemaining = 0.2;
    this.timeSystem.setPaused(true);
    this.hedgehog.stopMotion();
    this.fox.stopMotion();
    this.game.events.emit(GAME_EVENTS.OPEN_MODAL, payload);
  }

  private closeModal(): void {
    this.activeModalOpen = false;
    this.modalLockRemaining = 0.2;
    this.timeSystem.setPaused(false);
    this.game.events.emit(GAME_EVENTS.CLOSE_MODAL);
  }

  private handleModalAction = (action: ModalAction): void => {
    switch (action.type) {
      case 'resume':
        this.closeModal();
        break;

      case 'open_pause':
        this.openModal({
          type: 'pause',
          discoveredNotes: [...this.gameState.discoveredNotes],
          goalText: this.getCurrentGoalText()
        });
        break;

      case 'open_notes':
        this.openModal({
          type: 'notes',
          discoveredNotes: [...this.gameState.discoveredNotes]
        });
        break;

      case 'sleep_at_shelter': {
        const completedNight = this.gameState.night;
        const foodThisNight = this.foodCollectedThisNight;

        this.energySystem.applyRestRecovery();
        this.gameState.completeNightAtShelter(
          action.shelterId,
          this.energySystem.getEnergy(),
          this.energySystem.getFatReserves()
        );
        this.persistState();

        const dict = getDictionary();
        const tips = [
          dict.notes.entries.note_day_shelter.body,
          dict.notes.entries.note_foraging.body,
          dict.notes.entries.note_hedge_corridor.body
        ];
        const tip = tips[(completedNight - 1) % tips.length] ?? tips[0] ?? '';

        this.openModal({
          type: 'night_transition',
          completedNight,
          nextNight: this.gameState.night,
          foodCollectedThisNight: foodThisNight,
          energy: Math.round(this.energySystem.getEnergy()),
          fatReserves: Math.round(this.energySystem.getFatReserves()),
          tip
        });
        break;
      }

      case 'confirm_night_transition': {
        this.startNewNightAtLastShelter();
        this.closeModal();
        break;
      }

      case 'confirm_daybreak_restart': {
        const safeShelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
        this.hedgehog.setFootPosition(safeShelter.spawnX, safeShelter.spawnY);
        this.fox.resetToStart();
        this.timeSystem.resetNight();
        this.persistState();
        this.closeModal();
        break;
      }

      case 'confirm_fox_recover': {
        const safeShelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
        this.hedgehog.setFootPosition(safeShelter.spawnX, safeShelter.spawnY);
        this.fox.resetToStart();
        this.persistState();
        this.closeModal();
        break;
      }

      case 'reset_save': {
        this.saveSystem.reset();
        this.closeModal();
        this.scene.stop(SCENE_KEYS.UI);
        this.scene.restart({ loadSaved: false });
        break;
      }

      case 'return_to_menu': {
        this.persistState();
        this.activeModalOpen = false;
        this.scene.stop(SCENE_KEYS.UI);
        this.scene.start(SCENE_KEYS.MENU);
        break;
      }
    }
  };

  private handleDebugAction = (action: DebugAction): void => {
    switch (action.type) {
      case 'cycle_speed': {
        const scale = this.timeSystem.cycleDebugTimeScale();
        this.emitToast({
          message: `Debug: Spieluhr ${scale}x`,
          tone: 'info',
          durationMs: 1400
        });
        break;
      }
      case 'reset_night': {
        this.timeSystem.resetNight();
        this.emitToast({
          message: 'Debug: Nacht auf 20:00 Uhr zurückgesetzt',
          tone: 'info',
          durationMs: 1500
        });
        break;
      }
      case 'toggle_food_markers':
        this.debugShowFoodMarkers = !this.debugShowFoodMarkers;
        break;
      case 'toggle_colliders':
        this.debugShowColliders = !this.debugShowColliders;
        break;
    }
  };

  private handleTouchAxis = (payload: { x: number; y: number }): void => {
    this.inputController.setVirtualAxis(payload.x, payload.y);
  };

  private handleTouchAction = (action: 'sniff' | 'interact' | 'pause'): void => {
    if (action === 'sniff') this.inputController.queueVirtualSniff();
    else if (action === 'interact') this.inputController.queueVirtualInteract();
    else if (action === 'pause') this.inputController.queueVirtualPause();
  };

  private startNewNightAtLastShelter(): void {
    this.foodCollectedThisNight = 0;
    this.timeSystem.resetNight();
    this.foodSystem.resetForNewNight();
    for (const item of this.foodItems.values()) {
      item.restore();
    }

    const shelter = this.shelterSystem.getShelterById(this.gameState.lastShelterId);
    this.hedgehog.setFootPosition(shelter.spawnX, shelter.spawnY);
    this.fox.resetToStart();
    this.cameras.main.fadeIn(450, 12, 18, 16);
  }

  private updateAtmosphere(deltaSeconds: number): void {
    const lighting = this.timeSystem.getLightingState();
    const foot = this.hedgehog.getFootPosition();
    this.atmosphere.update(deltaSeconds, lighting, foot.x, foot.y);
    this.builtWorld.fireflyEmitter.setAlpha(lighting.fireflyVisibility);
  }

  private renderDebugOverlay(): void {
    this.debugGraphics.clear();
    if (!this.debugEnabled) {
      return;
    }

    if (this.debugShowColliders) {
      this.debugGraphics.lineStyle(1, 0xff6b6b, 0.85);
      for (const rect of this.builtWorld.solidColliders) {
        this.debugGraphics.strokeRect(rect.x, rect.y, rect.width, rect.height);
      }

      this.debugGraphics.lineStyle(1, 0x62e884, 0.85);
      for (const zone of this.worldDef.coverZones) {
        this.debugGraphics.strokeRect(zone.x, zone.y, zone.width, zone.height);
      }

      const pBody = this.hedgehog.sprite.body as Phaser.Physics.Arcade.Body;
      this.debugGraphics.lineStyle(1.5, 0x5ce1ff, 1);
      this.debugGraphics.strokeRect(pBody.x, pBody.y, pBody.width, pBody.height);

      const fBody = this.fox.sprite.body as Phaser.Physics.Arcade.Body;
      const foxFoot = this.fox.getFootPosition();
      this.debugGraphics.lineStyle(1.5, 0xff9f43, 1);
      this.debugGraphics.strokeRect(fBody.x, fBody.y, fBody.width, fBody.height);
      this.debugGraphics.lineStyle(1, 0xff9f43, 0.45);
      this.debugGraphics.strokeCircle(foxFoot.x, foxFoot.y, GAME_CONFIG.fox.detectionRadiusOpen);
      this.debugGraphics.lineStyle(1, 0x8be9fd, 0.45);
      this.debugGraphics.strokeCircle(
        foxFoot.x,
        foxFoot.y,
        GAME_CONFIG.fox.detectionRadiusInCover
      );

      const wps = this.fox.getWaypoints();
      if (wps.length > 1) {
        this.debugGraphics.lineStyle(1, 0xfeca57, 0.5);
        for (let i = 0; i < wps.length; i++) {
          const a = wps[i] as { x: number; y: number };
          const b = wps[(i + 1) % wps.length] as { x: number; y: number };
          this.debugGraphics.lineBetween(a.x, a.y, b.x, b.y);
          this.debugGraphics.fillStyle(0xfeca57, 0.9);
          this.debugGraphics.fillCircle(a.x, a.y, 3);
        }
      }
    }

    if (this.debugShowFoodMarkers) {
      for (const spawn of this.foodSystem.getActiveSpawns()) {
        const color = spawn.type === 'earthworm' ? 0xff9ff3 : 0x48dbfb;
        this.debugGraphics.lineStyle(2, color, 0.95);
        this.debugGraphics.strokeCircle(spawn.x, spawn.y, 12);
        this.debugGraphics.lineBetween(spawn.x - 16, spawn.y, spawn.x + 16, spawn.y);
        this.debugGraphics.lineBetween(spawn.x, spawn.y - 16, spawn.x, spawn.y + 16);
      }
    }
  }

  private computeInteractionPrompt(): string | null {
    if (this.hedgehog.isDefending) return null;
    const dict = getDictionary();
    const foot = this.hedgehog.getFootPosition();

    const food = this.foodSystem.findNearestInteractable(
      foot.x,
      foot.y,
      GAME_CONFIG.player.interactionRadius
    );
    if (food) {
      return formatText(dict.food.eatPrompt, { name: dict.food[food.spawn.type] });
    }

    const shelter = this.shelterSystem.findNearestInteractable(foot.x, foot.y);
    if (shelter) {
      const name =
        shelter.shelter.id === 'shelter_deadwood_pile'
          ? dict.shelters.shelter_deadwood_pile
          : dict.shelters.shelter_birth_nest;
      return formatText(dict.shelters.inspectPrompt, { name });
    }

    return null;
  }

  private getCurrentGoalText(): string {
    const dict = getDictionary();
    if (this.gameState.night === 1) {
      return this.gameState.missions.reachedNewShelter
        ? dict.goals.firstNightShelterFound
        : dict.goals.firstNight;
    }
    return dict.goals.nextNights;
  }

  private emitHudSnapshot(): void {
    const foot = this.hedgehog.getFootPosition();
    const tileSize = this.worldDef.tileSize;
    const clock = this.timeSystem.getClockDisplay();

    const snapshot: HudSnapshot = {
      energy: this.energySystem.getEnergy(),
      maxEnergy: GAME_CONFIG.energy.maxEnergy,
      fatReserves: this.energySystem.getFatReserves(),
      maxFatReserves: GAME_CONFIG.energy.maxFatReserves,
      isLowEnergy: this.energySystem.isLowEnergy(),
      isExhausted: this.energySystem.isExhausted(),
      night: this.gameState.night,
      clockFormatted: clock.formatted,
      remainingSimulatedMinutes: this.timeSystem.getRemainingSimulatedMinutes(),
      phase: this.timeSystem.getPhase(),
      nightProgress: this.timeSystem.getProgress(),
      zoneId: this.currentZone,
      goalText: this.getCurrentGoalText(),
      isInCover: this.hedgehog.isInCover(),
      isSniffing: this.hedgehog.isSniffing(),
      interactionPrompt: this.activeModalOpen ? null : this.computeInteractionPrompt(),
      discoveredNotes: [...this.gameState.discoveredNotes],
      debug: {
        enabled: this.debugEnabled,
        fps: Math.round(this.game.loop.actualFps),
        gameObjectCount: this.children.length,
        playerX: Math.round(foot.x),
        playerY: Math.round(foot.y),
        tileX: Math.floor(foot.x / tileSize),
        tileY: Math.floor(foot.y / tileSize),
        phase: this.timeSystem.getPhase(),
        timeScale: this.timeSystem.getTimeScale(),
        energy: Math.round(this.energySystem.getEnergy()),
        fatReserves: Math.round(this.energySystem.getFatReserves()),
        foxState: this.fox.getState(),
        foxDistance: this.lastFoxDistance,
        inCover: this.hedgehog.isInCover(),
        showFoodMarkers: this.debugShowFoodMarkers,
        showColliders: this.debugShowColliders
      }
    };

    this.game.events.emit(GAME_EVENTS.HUD_UPDATE, snapshot);
  }

  private notifyUnlockedNote(noteId: NoteId): void {
    const dict = getDictionary();
    const entry = dict.notes.entries[noteId];
    this.emitToast({
      message: formatText(dict.events.newNoteUnlocked, { title: entry.title }),
      tone: 'good',
      durationMs: 3600
    });
  }

  private emitToast(payload: ToastPayload): void {
    this.game.events.emit(GAME_EVENTS.TOAST, payload);
  }

  private persistState(): void {
    this.gameState.syncResources(
      this.energySystem.getEnergy(),
      this.energySystem.getFatReserves()
    );
    this.saveSystem.save(this.gameState.toSaveData());
  }

  private onVisibilityChange = (): void => {
    this.inputController.resetHeldInputs();
    this.hedgehog.handleVisibilityResume();
  };

  private registerEventListeners(): void {
    this.game.events.on(GAME_EVENTS.MODAL_ACTION, this.handleModalAction);
    this.game.events.on(GAME_EVENTS.DEBUG_ACTION, this.handleDebugAction);
    this.game.events.on(GAME_EVENTS.TOUCH_AXIS, this.handleTouchAxis);
    this.game.events.on(GAME_EVENTS.TOUCH_ACTION, this.handleTouchAction);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  private cleanupListeners(): void {
    this.game.events.off(GAME_EVENTS.MODAL_ACTION, this.handleModalAction);
    this.game.events.off(GAME_EVENTS.DEBUG_ACTION, this.handleDebugAction);
    this.game.events.off(GAME_EVENTS.TOUCH_AXIS, this.handleTouchAxis);
    this.game.events.off(GAME_EVENTS.TOUCH_ACTION, this.handleTouchAction);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.atmosphere?.destroy();
  }
}

export type { WorldRect };
