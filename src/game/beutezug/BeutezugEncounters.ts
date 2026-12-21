/**
 * Dynamic GTA-style „Südtirol Street Encounters“ (`◆` random open-world events)
 * that periodically pop up during peaceful roaming in unlocked regions.
 */
import type { CableStrainId, RegionId } from './BeutezugState';
import { regionById } from './BeutezugWorld';

export type EncounterKind = 'immo_drone' | 'hiker_pack' | 'hot_oldtimer';

export interface ActiveEncounter {
  id: string;
  kind: EncounterKind;
  regionId: RegionId;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  startX: number;
  vx: number;
  remainingSec: number;
  maxSec: number;
  rewardGlitzer: number;
  rewardProviant: number;
  strain?: CableStrainId;
  stoneyCallout: string;
}

export interface EncounterTemplate {
  kind: EncounterKind;
  title: string;
  subtitle: string;
  durationSec: number;
  rewardGlitzer: number;
  rewardProviant: number;
  stoneyCallout: string;
}

export const ENCOUNTER_TEMPLATES: readonly EncounterTemplate[] = [
  {
    kind: 'immo_drone',
    title: 'ImmoMaus Makler-Drohne!',
    subtitle: 'Schnapp dir den abgeworfenen Glitzer-Koffer, bevor sie abzieht!',
    durationSec: 36,
    rewardGlitzer: 18,
    rewardProviant: 15,
    stoneyCallout: '„Bruder! Elon Maus’ Werbe-Drohne verliert Glitzerkram – schnapp den Koffer!“'
  },
  {
    kind: 'hiker_pack',
    title: 'Vergessener Wander-Rucksack!',
    subtitle: 'Speck-Krümel, Apfelspalten & ein glänzender Karabiner am Wegesrand.',
    durationSec: 40,
    rewardGlitzer: 15,
    rewardProviant: 45,
    stoneyCallout: '„Jemand hat beim Drei-Zinnen-Selfie seinen Jausen-Rucksack vergessen, Mann!“'
  },
  {
    kind: 'hot_oldtimer',
    title: 'Heißgefahrener Oldtimer!',
    subtitle: 'Pfeif Stoney ans Kabel (Q / Stoney-Taste) für Super-Kabel-Kick + Bonus!',
    durationSec: 38,
    rewardGlitzer: 22,
    rewardProviant: 20,
    stoneyCallout: '„Whoa, riechst du das?! Frisch geparkter Oldtimer – glühend warm und voller Rivalen-Duft!“'
  }
];

export function spawnRandomEncounter(
  regionId: RegionId,
  playerX: number,
  playerY: number,
  seed: number
): ActiveEncounter {
  const region = regionById(regionId);
  const template = ENCOUNTER_TEMPLATES[Math.abs(seed) % ENCOUNTER_TEMPLATES.length]!;
  // Spawn 260..440 px away from the player along the valley road, clamped inside current region.
  const dir = playerX > (region.xMin + region.xMax) / 2 ? -1 : 1;
  const dist = 280 + (Math.abs(seed * 73) % 160);
  const x = Math.max(region.xMin + 150, Math.min(region.xMax - 150, Math.round(playerX + dir * dist)));
  const laneYs = [322, 660, 916] as const;
  const y = laneYs[Math.abs(seed * 19) % laneYs.length]!;
  const strains: readonly CableStrainId[] = ['suv', 'vespa', 'tractor', 'ebike'];
  void playerY;

  return {
    id: `enc_${template.kind}_${seed}`,
    kind: template.kind,
    regionId,
    title: template.title,
    subtitle: template.subtitle,
    x,
    y,
    startX: x,
    vx: template.kind === 'immo_drone' ? -dir * 26 : 0,
    remainingSec: template.durationSec,
    maxSec: template.durationSec,
    rewardGlitzer: template.rewardGlitzer,
    rewardProviant: template.rewardProviant,
    strain: template.kind === 'hot_oldtimer' ? strains[Math.abs(seed) % strains.length] : undefined,
    stoneyCallout: template.stoneyCallout
  };
}

export function tickEncounter(enc: ActiveEncounter, dt: number): { expired: boolean } {
  enc.remainingSec = Math.max(0, enc.remainingSec - dt);
  if (enc.kind === 'immo_drone' && enc.vx !== 0) {
    enc.x += enc.vx * dt;
    if (Math.abs(enc.x - enc.startX) > 130) {
      enc.vx = -enc.vx;
    }
  }
  return { expired: enc.remainingSec <= 0 };
}
