import type * as Phaser from 'phaser';
import { createFoxScenery } from '../art/FoxGardenArt';
import { BADGER_SPECIES, FOX_SPECIES } from '../art/groundPredatorAnimation';
import {
  FOX_COVERS, FOX_FOOD, FOX_GARDEN_BOUNDS, FOX_GARDEN_GOAL, FOX_GARDEN_START, FOX_LEAVES, FOX_PROFILE, FOX_QA_POINTS,
  FOX_ROUTE
} from '../config/foxGarden';
import type { WorldRect } from '../config/worldData';
import {
  createFoxNavigator, createHedgehogBarriers, FOX_GARDEN_SOLIDS, FOX_JUMP_WALLS
} from '../systems/FoxGardenWorld';
import type { GroundPredatorController } from '../systems/GroundPredatorController';
import { GroundPredatorGardenMode, type GroundGardenDefinition } from './GroundPredatorGardenMode';

export const FOX_GARDEN: GroundGardenDefinition = {
  kind: 'fox', animal: 'Fuchs', title: 'Fuchsgarten', qaVariant: 'fox',
  bounds: FOX_GARDEN_BOUNDS, start: FOX_GARDEN_START, startFacing: 'e', goal: FOX_GARDEN_GOAL,
  covers: FOX_COVERS, food: FOX_FOOD, leaves: [FOX_LEAVES], solids: FOX_GARDEN_SOLIDS, jumpWalls: FOX_JUMP_WALLS,
  route: FOX_ROUTE, profile: FOX_PROFILE, qaPoints: FOX_QA_POINTS,
  species: FOX_SPECIES, companion: BADGER_SPECIES, shadowWidth: 48, hopPx: 12,
  createNavigator: createFoxNavigator, createHedgehogBarriers, createScenery: createFoxScenery,
  hints: {
    intro: 'Finde Nahrung und erreiche das Zielversteck. Beobachte den Fuchs.',
    hit: 'Der Fuchs hat dich erwischt. Auf offenem Rasen sieht er dich früh, nutze Hecke und Totholz.',
    seen: 'Der Fuchs hat dich bemerkt. Weiche in dichte Deckung aus.',
    goal: 'Ziel erreicht. Hecke, Totholz und die Zaunlücke haben dir den Weg gesichert.',
    needFood: 'Hier bist du geschützt. Finde noch eine Nahrungsquelle.',
    outcomes: {
      unreachable: 'In dichter Hecke und unter Totholz kommt der Fuchs nicht an dich heran.',
      lost: 'Der Fuchs hat dich aus den Augen verloren.',
      'gave-up': 'Der Fuchs gibt die Verfolgung auf.',
      deterred: 'Der Stachelmantel schützt: Der Fuchs verliert das Interesse.'
    }
  }
};

/** v8.1 · Fuchs im Garten. */
export class FoxGardenMode extends GroundPredatorGardenMode {
  constructor(scene: Phaser.Scene, footprint: WorldRect) {
    super(scene, footprint, FOX_GARDEN);
  }

  public get fox(): GroundPredatorController { return this.predator; }
}
