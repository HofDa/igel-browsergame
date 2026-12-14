import { boundDrawing } from '../world/GardenCulling';
import { drawLeaf, drawSoil } from './GardenDetails';
import type * as Phaser from 'phaser';
import { ATLAS_KEYS, PROP_FRAMES, SPRITESHEET_KEYS } from '../assets/AssetRegistry';
import type { ForagingSequenceSnapshot } from '../systems/ForagingSequenceController';
import type { HiddenFoodSourceDef } from '../systems/ScentDetectionSystem';

export interface HabitatDebugState {
  sourceId: string;
  hideoutType: HiddenFoodSourceDef['hideoutType'];
  disturbanceProgress: number;
  revealed: boolean;
  collected: boolean;
  preyVisible: boolean;
  preyX: number;
  preyY: number;
}

interface DestroyableObject {
  destroy: () => void;
}

interface BaseHabitatRecord {
  source: HiddenFoodSourceDef;
  disturbanceProgress: number;
  revealed: boolean;
  collected: boolean;
  idleTime: number;
  preyX: number;
  preyY: number;
}

interface LeafHabitatRecord extends BaseHabitatRecord {
  kind: 'leaf_litter';
  partedLeaves: Phaser.GameObjects.Graphics;
  larvaGraphic: Phaser.GameObjects.Graphics;
  larvaPose: 0 | 1;
}

interface SoilHabitatRecord extends BaseHabitatRecord {
  kind: 'moist_soil';
  soilOverlay: Phaser.GameObjects.Graphics;
  wormSprite: Phaser.GameObjects.Sprite | null;
  wormFallback: Phaser.GameObjects.Graphics | null;
  scratchShown: boolean;
  pullProgress: number;
  dropX: number;
  dropY: number;
}

interface DeadwoodHabitatRecord extends BaseHabitatRecord {
  kind: 'deadwood';
  rustleGraphic: Phaser.GameObjects.Graphics;
  isopodGraphic: Phaser.GameObjects.Graphics;
  rustlePhase: number;
  scuttleElapsed: number;
  scuttleSide: -1 | 1;
  isopodPose: 0 | 1;
}

type HabitatRecord = LeafHabitatRecord | SoilHabitatRecord | DeadwoodHabitatRecord;

/**
 * Verwaltet die drei Mikrohabitat-Verstecke, deren subtile physische Reaktionen
 * (oberflächliche Scharrspur, auseinander geschobenes Laub mit bleibender Lücke,
 * raschelndes Totholz mit unbewegtem Stamm) und das Heraustreten der Beute (v7.1).
 */
export class ForagingHabitatRenderer {
  private readonly habitats = new Map<string, HabitatRecord>();
  private readonly createdObjects: DestroyableObject[] = [];
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    sources: readonly HiddenFoodSourceDef[],
    private readonly groundDetailDepth: number
  ) {
    for (const src of sources) {
      if (src.hideoutType === 'leaf_litter') {
        this.habitats.set(src.id, this.createLeafHabitat(src));
      } else if (src.hideoutType === 'moist_soil') {
        this.habitats.set(src.id, this.createSoilHabitat(src));
      } else {
        this.habitats.set(src.id, this.createDeadwoodHabitat(src));
      }
    }
  }

  public getActiveObjectCount(): number {
    return this.destroyed ? 0 : this.createdObjects.length;
  }

  public getHabitatDebugState(sourceId: string): HabitatDebugState | null {
    const rec = this.habitats.get(sourceId);
    if (!rec) return null;
    const preyVisible =
      rec.kind === 'leaf_litter'
        ? rec.larvaGraphic.visible
        : rec.kind === 'moist_soil'
          ? Boolean(rec.wormSprite?.visible || rec.wormFallback?.visible)
          : rec.isopodGraphic.visible;
    return {
      sourceId: rec.source.id,
      hideoutType: rec.source.hideoutType,
      disturbanceProgress: rec.disturbanceProgress,
      revealed: rec.revealed,
      collected: rec.collected,
      preyVisible,
      preyX: rec.preyX,
      preyY: rec.preyY
    };
  }

  public applySequenceVisual(
    sourceId: string,
    snap: ForagingSequenceSnapshot,
    playerFootX: number,
    playerFootY: number
  ): void {
    const rec = this.habitats.get(sourceId);
    if (!rec || this.destroyed) return;

    rec.disturbanceProgress = Math.max(rec.disturbanceProgress, snap.disturbanceProgress);
    const dxToPlayer = playerFootX - rec.source.x;
    const dyToPlayer = playerFootY - rec.source.y;
    const dist = Math.hypot(dxToPlayer, dyToPlayer);
    const nx = dist > 1e-3 ? dxToPlayer / dist : 0;
    const ny = dist > 1e-3 ? dyToPlayer / dist : 1;

    if (rec.kind === 'leaf_litter') {
      this.redrawPartedLeaves(rec, rec.disturbanceProgress);
      if (snap.revealed && !rec.revealed && !rec.collected) {
        rec.revealed = true;
        rec.larvaGraphic.setVisible(true);
      }
      return;
    }

    if (rec.kind === 'moist_soil') {
      rec.scratchShown = rec.scratchShown || snap.disturbanceProgress > 0.35;
      rec.pullProgress = snap.revealed ? 1 : snap.pullProgress;
      rec.dropX = Math.round(rec.source.x + nx * 2);
      rec.dropY = Math.round(rec.source.y + ny * 2);

      this.redrawSoilOverlay(rec, snap.revealed);

      if (snap.revealed && !rec.revealed && !rec.collected) {
        rec.revealed = true;
        rec.preyX = rec.dropX;
        rec.preyY = rec.dropY - 2;
        if (rec.wormSprite) {
          rec.wormSprite.setPosition(rec.preyX, rec.preyY);
          rec.wormSprite.setVisible(true);
          if (this.scene.anims?.exists?.('food_earthworm_idle')) {
            rec.wormSprite.anims?.play?.('food_earthworm_idle');
          }
        } else if (rec.wormFallback) {
          rec.wormFallback.setPosition(rec.preyX, rec.preyY);
          rec.wormFallback.setVisible(true);
        }
      }
      return;
    }

    // deadwood: Holzstamm selbst bewegt sich NIE – nur subtiles Rascheln am unteren Rand
    rec.rustlePhase = snap.clip === 'forage_probe' ? 0.55 + Math.sin(snap.elapsedSeconds * 32) * 0.45 : 0;
    this.redrawDeadwoodRustle(rec);

    if (snap.revealed && !rec.revealed && !rec.collected) {
      rec.revealed = true;
      rec.scuttleSide = playerFootX > rec.source.x + 8 ? -1 : 1;
      rec.scuttleElapsed = 0;
      rec.preyX = rec.source.x + rec.scuttleSide * 6;
      rec.preyY = rec.source.y + 3;
      rec.isopodGraphic.setPosition(rec.preyX, rec.preyY);
      rec.isopodGraphic.setVisible(true);
    }
  }

  /** Stellt den klassischen v7-Sofortfund für Vorher-/Nachher-QA-Vergleich dar. */
  public markInstantDiscovered(sourceId: string): void {
    const rec = this.habitats.get(sourceId);
    if (!rec || this.destroyed || rec.collected) return;
    rec.disturbanceProgress = 1;
    rec.revealed = true;

    if (rec.kind === 'leaf_litter') {
      this.redrawPartedLeaves(rec, 1);
      rec.larvaGraphic.setVisible(true);
    } else if (rec.kind === 'moist_soil') {
      rec.scratchShown = true;
      rec.pullProgress = 1;
      rec.dropX = rec.source.x;
      rec.dropY = rec.source.y;
      rec.preyX = rec.source.x;
      rec.preyY = rec.source.y - 2;
      this.redrawSoilOverlay(rec, true);
      if (rec.wormSprite) {
        rec.wormSprite.setPosition(rec.preyX, rec.preyY);
        rec.wormSprite.setVisible(true);
      } else if (rec.wormFallback) {
        rec.wormFallback.setPosition(rec.preyX, rec.preyY);
        rec.wormFallback.setVisible(true);
      }
    } else {
      rec.rustlePhase = 0;
      this.redrawDeadwoodRustle(rec);
      rec.scuttleElapsed = 1;
      rec.preyX = rec.source.x + 6;
      rec.preyY = rec.source.y + 8;
      rec.isopodGraphic.setPosition(rec.preyX, rec.preyY);
      rec.isopodGraphic.setVisible(true);
    }
  }

  public markCollected(sourceId: string): void {
    const rec = this.habitats.get(sourceId);
    if (!rec || this.destroyed) return;
    rec.collected = true;
    if (rec.kind === 'leaf_litter') {
      rec.larvaGraphic.setVisible(false);
    } else if (rec.kind === 'moist_soil') {
      rec.wormSprite?.setVisible(false);
      rec.wormFallback?.setVisible(false);
    } else {
      rec.isopodGraphic.setVisible(false);
      rec.rustlePhase = 0;
      this.redrawDeadwoodRustle(rec);
    }
  }

  public resetSource(sourceId: string): void {
    const rec = this.habitats.get(sourceId);
    if (!rec || this.destroyed) return;
    rec.disturbanceProgress = 0;
    rec.revealed = false;
    rec.collected = false;
    rec.idleTime = 0;
    if (rec.kind === 'leaf_litter') {
      this.redrawPartedLeaves(rec, 0);
      rec.larvaGraphic.setVisible(false);
    } else if (rec.kind === 'moist_soil') {
      rec.scratchShown = false;
      rec.pullProgress = 0;
      rec.dropX = rec.source.x;
      rec.dropY = rec.source.y;
      rec.preyX = rec.source.x;
      rec.preyY = rec.source.y - 2;
      this.redrawSoilOverlay(rec, false);
      rec.wormSprite?.setVisible(false);
      rec.wormFallback?.setVisible(false);
    } else {
      rec.rustlePhase = 0;
      rec.scuttleElapsed = 0;
      rec.preyX = rec.source.x;
      rec.preyY = rec.source.y + 4;
      this.redrawDeadwoodRustle(rec);
      rec.isopodGraphic.setVisible(false);
    }
  }

  public resetAll(): void {
    for (const id of this.habitats.keys()) {
      this.resetSource(id);
    }
  }

  public update(simDt: number, paused: boolean): void {
    if (this.destroyed || paused) return;
    const dt = Math.max(0, simDt);

    for (const rec of this.habitats.values()) {
      rec.idleTime += dt;

      if (rec.kind === 'leaf_litter' && rec.revealed && !rec.collected) {
        const nextPose: 0 | 1 = Math.floor(rec.idleTime * 2.4) % 2 === 0 ? 0 : 1;
        if (nextPose !== rec.larvaPose) {
          rec.larvaPose = nextPose;
          this.drawLarva(rec.larvaGraphic, nextPose);
        }
      } else if (rec.kind === 'deadwood') {
        if (rec.rustlePhase > 0 && !rec.revealed) {
          rec.rustlePhase = Math.max(0, rec.rustlePhase - dt * 1.4);
          this.redrawDeadwoodRustle(rec);
        }
        if (rec.revealed && !rec.collected) {
          if (rec.scuttleElapsed < 0.38) {
            rec.scuttleElapsed = Math.min(0.38, rec.scuttleElapsed + dt);
            const t = rec.scuttleElapsed / 0.38;
            const eased = 1 - Math.pow(1 - t, 2);
            rec.preyX = Math.round(rec.source.x + rec.scuttleSide * (6 + 12 * eased));
            rec.preyY = Math.round(rec.source.y + 3 + 7 * eased);
            rec.isopodGraphic.setPosition(rec.preyX, rec.preyY);
          }
          const nextPose: 0 | 1 = Math.floor(rec.idleTime * 4.5) % 2 === 0 ? 0 : 1;
          if (nextPose !== rec.isopodPose) {
            rec.isopodPose = nextPose;
            this.drawIsopod(rec.isopodGraphic, nextPose);
          }
        }
      }
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const obj of this.createdObjects) {
      obj.destroy();
    }
    this.createdObjects.length = 0;
    this.habitats.clear();
  }

  private track<T extends DestroyableObject>(obj: T): T {
    this.createdObjects.push(obj);
    return obj;
  }

  private createLeafHabitat(src: HiddenFoodSourceDef): LeafHabitatRecord {
    const base = this.track(this.scene.add.graphics().setDepth(this.groundDetailDepth));
    boundDrawing(base, { x: src.x, y: src.y, width: 0, height: 0 }, 40);
    drawSoil(base, src.x, src.y);
    for (let i = 0; i < 15; i++) {
      const angle = i * Math.PI * 2 / 15;
      const x = src.x + Math.round((12 + i % 3) * Math.cos(angle));
      const y = src.y + Math.round((6 + i % 2) * Math.sin(angle));
      drawLeaf(base, x, y, [0x9b4825, 0xbc6c2d, 0xc98b38][i % 3]!, i % 2 === 0);
    }

    const partedLeaves = this.track(this.scene.add.graphics().setDepth(this.groundDetailDepth + 1));
    boundDrawing(partedLeaves, { x: src.x, y: src.y, width: 0, height: 0 }, 40);
    const larvaGraphic = this.track(
      this.scene.add.graphics().setPosition(src.x, src.y - 2).setDepth(src.y + 4)
    );
    this.drawLarva(larvaGraphic, 0);
    larvaGraphic.setVisible(false);

    const rec: LeafHabitatRecord = {
      kind: 'leaf_litter',
      source: src,
      partedLeaves,
      larvaGraphic,
      larvaPose: 0,
      disturbanceProgress: 0,
      revealed: false,
      collected: false,
      idleTime: 0,
      preyX: src.x,
      preyY: src.y - 2
    };
    this.redrawPartedLeaves(rec, 0);
    return rec;
  }

  private redrawPartedLeaves(rec: LeafHabitatRecord, progress: number): void {
    const g = rec.partedLeaves;
    const { x, y } = rec.source;
    g.clear();

    // Freigelegte dunkle Erdlücke unter geschobenen Blättern bleibt sichtbar bestehen
    if (progress > 0.15) {
      const gapW = Math.round(6 + 6 * progress);
      const gapH = Math.round(4 + 3 * progress);
      g.fillStyle(0x241917, 0.92);
      g.fillRect(x - Math.floor(gapW / 2), y - Math.floor(gapH / 2) - 1, gapW, gapH);
    }

    const shift = Math.round(progress * 6);
    drawLeaf(g, x - 4 - shift, y - 2, 0xcd853b, false);
    drawLeaf(g, x + 3 + shift, y - 2, 0xe3b25a, true);
    drawLeaf(g, x - 3 - shift, y + 2, 0xa9592a, true);
    drawLeaf(g, x + 4 + shift, y + 3, 0xcd853b, false);
  }

  private drawLarva(g: Phaser.GameObjects.Graphics, pose: 0 | 1): void {
    g.clear();
    const curl = pose === 1 ? 1 : 0;
    g.fillStyle(0x220c1c, 0.85);
    g.fillRect(-5, -2 + curl, 10, 5);
    g.fillStyle(0xfae7c1, 1);
    g.fillRect(-4, -1 + curl, 7, 3);
    g.fillStyle(0xd39f73, 1);
    g.fillRect(-2, -1 + curl, 1, 3);
    g.fillRect(0 + curl, -1 + curl, 1, 3);
    g.fillStyle(0x5d2b31, 1);
    g.fillRect(3, -1 + curl, 2, 2);
  }

  private createSoilHabitat(src: HiddenFoodSourceDef): SoilHabitatRecord {
    const base = this.track(this.scene.add.graphics().setDepth(this.groundDetailDepth));
    boundDrawing(base, { x: src.x, y: src.y, width: 0, height: 0 }, 40);
    drawSoil(base, src.x, src.y);

    const soilOverlay = this.track(this.scene.add.graphics().setDepth(src.y + 3));
    boundDrawing(soilOverlay, { x: src.x, y: src.y, width: 0, height: 0 }, 40);
    let wormSprite: Phaser.GameObjects.Sprite | null = null;
    let wormFallback: Phaser.GameObjects.Graphics | null = null;

    if (this.scene.textures?.exists?.(SPRITESHEET_KEYS.EARTHWORM)) {
      wormSprite = this.track(
        this.scene.add
          .sprite(src.x, src.y - 2, SPRITESHEET_KEYS.EARTHWORM, 0)
          .setOrigin(0.5, 0.65)
          .setDepth(src.y + 4)
      );
      if (this.scene.anims?.exists?.('food_earthworm_idle')) {
        wormSprite.anims?.play?.('food_earthworm_idle');
      }
      wormSprite.setVisible(false);
    } else {
      wormFallback = this.track(
        this.scene.add.graphics().setPosition(src.x, src.y - 2).setDepth(src.y + 4)
      );
      wormFallback.fillStyle(0x73404a, 1);
      wormFallback.fillRect(-5, -1, 10, 3);
      wormFallback.fillStyle(0xd99488, 1);
      wormFallback.fillRect(-4, -1, 7, 2);
      wormFallback.setVisible(false);
    }

    return {
      kind: 'moist_soil',
      source: src,
      soilOverlay,
      wormSprite,
      wormFallback,
      scratchShown: false,
      pullProgress: 0,
      dropX: src.x,
      dropY: src.y,
      disturbanceProgress: 0,
      revealed: false,
      collected: false,
      idleTime: 0,
      preyX: src.x,
      preyY: src.y - 2
    };
  }

  private redrawSoilOverlay(rec: SoilHabitatRecord, revealed: boolean): void {
    const g = rec.soilOverlay;
    const { x, y } = rec.source;
    g.clear();

    if (rec.scratchShown) {
      // Kleine oberflächliche Scharrspur (bleibt dezent nach der Untersuchung sichtbar)
      g.fillStyle(0x241917, 0.95);
      g.fillRect(x - 4, y - 2, 8, 3);
      g.fillStyle(0x755235, 0.9);
      g.fillRect(x - 5, y + 1, 3, 1);
      g.fillRect(x + 2, y + 1, 3, 1);
    }

    // Während Scharr-Ende & Pull vor dem Ablegen: Teil des Regenwurms aus der Erde gezogen
    if (!revealed && rec.pullProgress > 0.01) {
      const p = rec.pullProgress;
      const tipX = Math.round(x + (rec.dropX - x) * p);
      const tipY = Math.round(y - 2 - Math.sin(p * Math.PI) * 5 + (rec.dropY - y) * p);
      g.fillStyle(0x73404a, 1);
      g.fillRect(Math.min(x, tipX) - 1, Math.min(y, tipY) - 1, Math.abs(tipX - x) + 4, 3);
      g.fillStyle(0xd99488, 1);
      g.fillRect(tipX - 2, tipY - 1, 4, 2);
      g.fillStyle(0xb2676a, 1);
      g.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  private createDeadwoodHabitat(src: HiddenFoodSourceDef): DeadwoodHabitatRecord {
    const base = this.track(this.scene.add.graphics().setDepth(this.groundDetailDepth));
    boundDrawing(base, { x: src.x, y: src.y, width: 0, height: 0 }, 40);
    base.fillStyle(0x18251e, .62).fillEllipse(src.x + 2, src.y - 2, 60, 14);
    drawLeaf(base, src.x - 19, src.y + 3, 0x9b592d, false);
    drawLeaf(base, src.x + 14, src.y + 4, 0xae7036, true);

    if (this.scene.textures?.exists?.(ATLAS_KEYS.PROPS)) {
      this.track(
        this.scene.add
          .image(src.x, src.y - 4, ATLAS_KEYS.PROPS, PROP_FRAMES.FALLEN_LOG_H)
          .setOrigin(0.5, 0.72)
          .setDepth(src.y - 2)
      );
    }

    const rustleGraphic = this.track(this.scene.add.graphics().setDepth(src.y - 1));
    boundDrawing(rustleGraphic, { x: src.x, y: src.y, width: 0, height: 0 }, 40);
    const isopodGraphic = this.track(
      this.scene.add.graphics().setPosition(src.x, src.y + 4).setDepth(src.y + 10)
    );
    this.drawIsopod(isopodGraphic, 0);
    isopodGraphic.setVisible(false);

    return {
      kind: 'deadwood',
      source: src,
      rustleGraphic,
      isopodGraphic,
      rustlePhase: 0,
      scuttleElapsed: 0,
      scuttleSide: 1,
      isopodPose: 0,
      disturbanceProgress: 0,
      revealed: false,
      collected: false,
      idleTime: 0,
      preyX: src.x,
      preyY: src.y + 4
    };
  }

  private redrawDeadwoodRustle(rec: DeadwoodHabitatRecord): void {
    const g = rec.rustleGraphic;
    const { x, y } = rec.source;
    g.clear();
    if (rec.rustlePhase <= 0.02) return;

    const a = Math.min(0.95, rec.rustlePhase);
    const shift = rec.rustlePhase > 0.5 ? 1 : -1;
    g.fillStyle(0x262022, a * 0.85);
    g.fillRect(x - 10 + shift, y + 1, 20, 2);
    g.fillStyle(0x857160, a);
    g.fillRect(x - 6 - shift, y + 1, 4, 1);
    g.fillRect(x + 2 + shift, y + 1, 4, 1);
    g.fillStyle(0x719447, a);
    g.fillRect(x - 2, y + 2, 3, 1);
  }

  private drawIsopod(g: Phaser.GameObjects.Graphics, pose: 0 | 1): void {
    g.clear();
    const legShift = pose === 1 ? 1 : 0;
    g.fillStyle(0x15171f, 0.92);
    g.fillRect(-4, -2, 8, 5);
    // Feine Beinchen am Rand
    g.fillRect(-4 + legShift, 3, 1, 1);
    g.fillRect(-1, 3, 1, 1);
    g.fillRect(2 - legShift, 3, 1, 1);
    g.fillStyle(0x575e62, 1);
    g.fillRect(-3, -1, 6, 3);
    g.fillStyle(0x828882, 1);
    g.fillRect(-2, -1, 4, 2);
    g.fillStyle(0xb0b2a4, 1);
    g.fillRect(-1, -1, 2, 1);
    // Winzige Fühler
    g.fillStyle(0x828882, 0.9);
    g.fillRect(4, -1 + legShift, 1, 1);
    g.fillRect(4, 1 - legShift, 1, 1);
  }
}
