import type { ShelterId } from '../config/gameConfig';
import { adoptStretchContent } from '../config/journeyStretches';
import { createGardenWorldDefinition, type WorldDefinition } from '../config/worldData';
import { prepareSounds } from '../systems/SoundBank';
import { ask } from '../workers/helper';
import { groundAround } from './GroundChunks';
import { orderGround } from './GroundPainter';

/** Where every new game begins. */
export const FIRST_SHELTER: ShelterId = 'shelter_birth_nest';

let prepared: WorldDefinition | undefined;
let planning: Promise<WorldDefinition> | undefined;

/** Laying out the whole journey takes a phone a second. The helper needs the plan to paint the ground and shares it. */
async function plan(shelters: readonly ShelterId[]): Promise<WorldDefinition> {
  const helped = await ask('garden', shelters);
  if (helped) adoptStretchContent(helped.stretches);
  return prepared = helped?.world ?? createGardenWorldDefinition();
}

/** The garden as every game finds it. A game adds its own walls and lakes, so each gets a new one. */
export function freshGarden(): WorldDefinition {
  const garden = prepared ?? createGardenWorldDefinition();
  prepared = planning = undefined;
  return garden;
}

/** Resolves when the garden is laid out and a game can take it. */
export async function gardenPlanned(): Promise<void> {
  await planning;
}

/**
 * Does the slow part of planting the garden while the player still looks at the title screen. Resolves when the ground
 * around the first of these shelters is ready, or has to be painted by the game itself. The others follow.
 * Once a game has taken the garden, this begins to lay out the next one.
 */
export async function prepareGarden(...shelters: ShelterId[]): Promise<void> {
  const world = await (planning ??= plan(shelters));
  const [first] = shelters.map(shelter => Promise.all(groundAround(world, shelter).map(orderGround)));
  await first;
  // Only now, because sounds cut in on the helper while it paints.
  void prepareSounds(['wind', 'water', 'cricket_chirp']);
}
