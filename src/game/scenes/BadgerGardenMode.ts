import type * as Phaser from 'phaser';
import { createBadgerScenery } from '../art/BadgerGardenArt';
import { BADGER_SPECIES, FOX_SPECIES } from '../art/groundPredatorAnimation';
import {
  BADGER_COVERS, BADGER_FOOD, BADGER_GARDEN_BOUNDS, BADGER_GARDEN_GOAL, BADGER_GARDEN_START, BADGER_LEAVES,
  BADGER_PROFILE, BADGER_QA_POINTS, BADGER_ROUTE
} from '../config/badgerGarden';
import type { WorldRect } from '../config/worldData';
import {
  BADGER_GARDEN_SOLIDS, BADGER_STEP_OVER, createBadgerHedgehogBarriers, createBadgerNavigator
} from '../systems/BadgerGardenWorld';
import type { GroundPredatorController } from '../systems/GroundPredatorController';
import { GroundPredatorGardenMode, type GroundGardenDefinition } from './GroundPredatorGardenMode';

export const BADGER_GARDEN: GroundGardenDefinition = {
  kind: 'badger', animal: 'Dachs', title: 'Dachsgarten', qaVariant: 'badger',
  bounds: BADGER_GARDEN_BOUNDS, start: BADGER_GARDEN_START, startFacing: 'e', goal: BADGER_GARDEN_GOAL,
  covers: BADGER_COVERS, food: BADGER_FOOD, leaves: [BADGER_LEAVES], solids: BADGER_GARDEN_SOLIDS,
  jumpWalls: BADGER_STEP_OVER, route: BADGER_ROUTE, profile: BADGER_PROFILE, qaPoints: BADGER_QA_POINTS,
  species: BADGER_SPECIES, companion: FOX_SPECIES, shadowWidth: 62, hopPx: 4,
  createNavigator: createBadgerNavigator, createHedgehogBarriers: createBadgerHedgehogBarriers,
  createScenery: createBadgerScenery,
  hints: {
    intro: 'Finde Nahrung und erreiche den Unterschlupf. Ein Dachs ist unterwegs: halte Abstand.',
    hit: 'Der Dachs hat dich erwischt. Einrollen schützt vor ihm nicht. Meide seinen Weg und nutze enge Rückzugsorte.',
    seen: 'Der Dachs ist aufmerksam geworden. Suche einen Ort, an den er nicht hinkommt.',
    goal: 'Ziel erreicht. Die enge Mauerlücke und der Hohlraum im Totholz waren für den Dachs zu klein.',
    needFood: 'Hier bist du sicher. Finde noch eine Nahrungsquelle.',
    outcomes: {
      unreachable: 'Hier passt der Dachs nicht hinein. Enge Hohlräume und Lücken schützen dich.',
      lost: 'Der Dachs hat deine Spur verloren.',
      'gave-up': 'Der Dachs gibt die Verfolgung auf.'
    }
  }
};

/** v8.2 · Der Dachs am Gehölzrand. */
export class BadgerGardenMode extends GroundPredatorGardenMode {
  constructor(scene: Phaser.Scene, footprint: WorldRect) {
    super(scene, footprint, BADGER_GARDEN);
  }

  public get badger(): GroundPredatorController { return this.predator; }
}
