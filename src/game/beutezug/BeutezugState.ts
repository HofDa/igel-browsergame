import type { StorageLike } from '../systems/SaveSystem';

/** Regions ordered East (right) → West (left), matching real Südtirol geography. */
export type RegionId =
  | 'sexten'
  | 'pustertal'
  | 'eisacktal'
  | 'kaltern'
  | 'meran'
  | 'vinschgau'
  | 'reschensee';

export const MAIN_REGIONS_EAST_TO_WEST: readonly RegionId[] = [
  'sexten',
  'pustertal',
  'eisacktal',
  'kaltern',
  'meran',
  'vinschgau'
] as const;

export const ALL_REGIONS: readonly RegionId[] = [
  ...MAIN_REGIONS_EAST_TO_WEST,
  'reschensee'
] as const;

export type CableStrainId = 'suv' | 'ebike' | 'tractor' | 'vespa';

export interface CableStrainSpec {
  id: CableStrainId;
  vehicleLabel: string;
  perkTitle: string;
  perkSummary: string;
  durationSec: number;
  distractMultiplier: number;
  cooldownMultiplier: number;
  /** How much further away bolts and cables may be. */
  sabotageReach: number;
  bonusDropLoot: number;
  escapeSpeedBoost: number;
  tastingNote: string;
  accentColor: number;
}

export const CABLE_MENU: Readonly<Record<CableStrainId, CableStrainSpec>> = {
  suv: {
    id: 'suv',
    vehicleLabel: 'Münchner Hybrid-SUV',
    perkTitle: 'Langer Köder',
    perkSummary: 'Ablenkungen dauern 60 % länger.',
    durationSec: 85,
    distractMultiplier: 1.6,
    cooldownMultiplier: 0.9,
    sabotageReach: 1,
    bonusDropLoot: 0,
    escapeSpeedBoost: 1,
    tastingNote:
      '„Bruder… erst wollt ich mich nur am warmen Motor aufwärmen, und dann riech ich einen Münchner Tiefgaragen-Marder am Zündkabel! Frechheit! Einmal wegbeißen – jetzt tanz ich dem Wachhund eine ganze Oper vor!“',
    accentColor: 0xffc857
  },
  ebike: {
    id: 'ebike',
    vehicleLabel: 'Touristen-E-MTB',
    perkTitle: 'Flüster-Sabotage',
    perkSummary: 'Riegel & Kabel schon von Weitem, halbierte Abklingzeit.',
    durationSec: 80,
    distractMultiplier: 1.15,
    cooldownMultiplier: 0.52,
    sabotageReach: 1.5,
    bonusDropLoot: 0,
    escapeSpeedBoost: 1.05,
    tastingNote:
      '„Schön warmer Akku – und zack, fremde Marder-Duftmarke am Ladekabel! Nix da, Südtirol gehört uns. Einmal flüsterleise durchgenagt, jetzt öffne ich jedes Tor wie Butter.“',
    accentColor: 0x6ce8c2
  },
  tractor: {
    id: 'tractor',
    vehicleLabel: 'Südtiroler Hof-Traktor',
    perkTitle: 'Schwerlast-Abwurf',
    perkSummary: 'Stoney wirft doppelten Glitzerkram & dicke Vorräte ab.',
    durationSec: 90,
    distractMultiplier: 1.1,
    cooldownMultiplier: 0.85,
    sabotageReach: 1,
    bonusDropLoot: 14,
    escapeSpeedBoost: 1,
    tastingNote:
      '„Warmer Dieselblock, Jahrgang ’98… und der Rivale vom Nachbarhof hat seine Nase ans Kabel gedrückt! Den Duft beiß ich ihm raus – jetzt rüttle ich ganze Pergolen leer!“',
    accentColor: 0xff8f4f
  },
  vespa: {
    id: 'vespa',
    vehicleLabel: 'Piaggio Ape 50 / Vespa',
    perkTitle: 'Zweitakt-Flucht-Turbo',
    perkSummary: 'Spürbarer Tempo- & Ausdauer-Schub bei Hof-Alarm.',
    durationSec: 75,
    distractMultiplier: 1.2,
    cooldownMultiplier: 0.72,
    sabotageReach: 1,
    bonusDropLoot: 4,
    escapeSpeedBoost: 1.22,
    tastingNote:
      '„Kuschlig warm unterm Zweitakter-Motor der Piaggio Ape – und was riech ich?! Einen fremden Tal-Marder am Zündkabel! Ein wütender Biss – meine Schnurrhaare vibrieren im Zweitakt, wir fliegen durch die Hecken!“',
    accentColor: 0xff6b9d
  }
};

export type DuoPerkId = 'samtpfoten' | 'backentaschen' | 'trueffelnase' | 'feinschmecker';

export type VillaUpgradeId =
  | 'moos_teppich'
  | 'sonnenstein_lounge'
  | 'insekten_bar'
  | 'glitzer_leuchter'
  | 'reschen_trophaee'
  | 'marende_tafel';

export interface ShopItemSpec {
  id: DuoPerkId | VillaUpgradeId;
  category: 'perk' | 'villa';
  seller: 'stefan_rabe' | 'saul_goodman';
  title: string;
  cost: number;
  description: string;
  quote: string;
}

export const SHOP_ITEMS: readonly ShopItemSpec[] = [
  {
    id: 'samtpfoten',
    category: 'perk',
    seller: 'stefan_rabe',
    title: 'Samtpfoten',
    cost: 28,
    description: '40 % weniger Schrittlärm auf Schotter, Holz und trockenem Laub.',
    quote: 'Stefan Rabe: „Für zwanzig Kronkorken extra verrat ich dir, wie man auf Kies schwebt.“'
  },
  {
    id: 'backentaschen',
    category: 'perk',
    seller: 'saul_goodman',
    title: 'Backentaschen XL',
    cost: 36,
    description: 'Taschen-Beutelimit steigt von 60 auf 120 Glitzerkram + 20 % Bonus-Beute.',
    quote: 'Sau’l Goodman: „Paragraph 9 Beweis-Sicherung! Je mehr Glitzerkram ihr aus Elon Maus’ Kassen rettet, desto wasserdichter meine Klage.“'
  },
  {
    id: 'trueffelnase',
    category: 'perk',
    seller: 'stefan_rabe',
    title: 'Trüffelnase Pro',
    cost: 42,
    description: 'Schnüffeln enthüllt auch versteckten Glitzerkram, Kisten & Kabel-Spots weit voraus.',
    quote: 'Stefan Rabe: „Glänzt im Dunkeln besser als ein verlorener Ehering am Kalterer See.“'
  },
  {
    id: 'feinschmecker',
    category: 'perk',
    seller: 'saul_goodman',
    title: 'Feinschmecker-Zündung',
    cost: 50,
    description: 'Stoneys Kabel-Kick hält doppelt so lang und lädt 25 % schneller nach.',
    quote: 'Stoney: „Erst die Motorwärme genießen, dann fremde Rivalen wegbeißen – Sau’l nennt das juristisch ‚Notwehr am Zündkabel‘.“'
  },
  {
    id: 'moos_teppich',
    category: 'villa',
    seller: 'stefan_rabe',
    title: 'Vinschgau-Moos-Samtteppich',
    cost: 35,
    description: 'Luxus-Polsterung für deine mietfreie Villa Sonnenschein am Sonnenberg.',
    quote: 'Weich wie im Fünf-Sterne-Chalet, nur ohne 450 € Reinigungsgebühr.'
  },
  {
    id: 'sonnenstein_lounge',
    category: 'villa',
    seller: 'stefan_rabe',
    title: 'Warme Sonnenstein-Lounge',
    cost: 48,
    description: 'Speichert die Vinschger Herbstsonne bis tief in den Januar.',
    quote: 'Südhang, unverbaut, null Nebenkosten.'
  },
  {
    id: 'insekten_bar',
    category: 'villa',
    seller: 'saul_goodman',
    title: 'All-You-Can-Eat Insekten-Bar',
    cost: 55,
    description: 'Lockt Laufkäfer, Heuschrecken und Grillen direkt an die Trockenmauer.',
    quote: 'Sau’l Goodman: „Steuerfrei, unpfändbar und garantiert ohne ImmoMaus-Klausel! Das erste schuldenfreie Buffet westlich von Meran.“'
  },
  {
    id: 'glitzer_leuchter',
    category: 'villa',
    seller: 'stefan_rabe',
    title: 'Glitzerkram-Kronleuchter',
    cost: 65,
    description: 'E-Bike-Reflektoren & Törggelen-Kronkorken als edle Deko.',
    quote: 'Stefan Rabe: „Fast zu schade zum Verkaufen. Fast.“'
  },
  {
    id: 'marende_tafel',
    category: 'villa',
    seller: 'stefan_rabe',
    title: 'Südtiroler Marende-Brett',
    cost: 50,
    description: 'Speck, Vinschger Schüttelbrot, Bergkäse & Palabirnen für eure mietfreie Villa Sonnenschein.',
    quote: 'Stoney: „Endlich mietfrei marenden, Bruder – passt schun!“'
  }
];

export type HeistPhase = 'idle' | 'scout' | 'infiltrate' | 'getaway' | 'completed';
export type HeistGrade = 'S' | 'A' | 'B';

export interface HeistGradeReport {
  grade: HeistGrade;
  bonusGlitzer: number;
  badges: string[];
}

export interface ActiveHeistProgress {
  questId: string;
  regionId: RegionId;
  phase: HeistPhase;
  lootSecured: number;
  lootGoal: number;
  objectivesDone: string[];
  checkpointX: number;
  checkpointY: number;
  peakAlarmStars?: number;
  usedCableKick?: boolean;
  bustedInAttempt?: boolean;
}

// Save only mutable attempt data. The current quest definition owns coordinates and goals.
export interface HeistCheckpoint {
  infiltrated: boolean;
  questId: string;
  lootSecured: number;
  stars: number;
  peakAlarmStars: number;
  usedCableKick: boolean;
  bustedInAttempt: boolean;
}
export interface LooseLoot {
  id: string;
  x: number;
  y: number;
  glitzer: number;
  proviant: number;
  questId?: string;
}

function readCheckpoint(value: HeistCheckpoint | undefined): HeistCheckpoint | undefined {
  if (!value || typeof value.questId !== 'string' || !Number.isFinite(value.lootSecured)) return;
  const stars = (n: number) => Number.isInteger(n) ? Math.min(5, Math.max(0, n)) : 0;
  return {
    questId: value.questId,
    infiltrated: value.infiltrated === true,
    lootSecured: Math.max(0, Math.floor(value.lootSecured)),
    stars: stars(value.stars),
    peakAlarmStars: Math.max(stars(value.stars), stars(value.peakAlarmStars)),
    usedCableKick: value.usedCableKick === true,
    bustedInAttempt: value.bustedInAttempt === true
  };
}

/** How far somebody got with a side quest: its stage, and which of its parts are seen to. */
export interface JobState {
  stage: string;
  marks: number[];
}

export interface BeutezugSaveData {
  attempt?: HeistCheckpoint;
  looseLoot?: LooseLoot[];
  version: 1;
  savedAt: string;
  day: number;
  currentRegion: RegionId;
  playerX: number;
  playerY: number;
  energy: number;
  proviantGrams: number;
  bankedGlitzer: number;
  pocketGlitzer: number;
  unlockedRegions: RegionId[];
  unlockedTunnels: RegionId[];
  completedMainQuests: string[];
  completedSideQuests: string[];
  tastedCables: string[];
  tastedStrains: CableStrainId[];
  sommelierMastered: boolean;
  inspectedAds: string[];
  perks: DuoPerkId[];
  villaUpgrades: VillaUpgradeId[];
  openedGates: string[];
  cutCircuits: string[];
  brokenCrates: string[];
  collectedStashes: string[];
  activeCableStrain: CableStrainId | null;
  activeCableRemainingSec: number;
  trackedQuestId: string;
  reschenseeUnlocked: boolean;
  coldOpenDone: boolean;
  /** Stoney has explained once that running is loud. */
  noiseHint?: boolean;
  /** Where the pass has been stamped. */
  stamps?: string[];
  /** Side quests under way, so that a reload does not begin them again. */
  jobs?: Record<string, JobState>;
  totalHeistsCleared: number;
  totalBusted: number;
  bestHeistGrades: Record<string, HeistGrade>;
  encountersCompleted: number;
  unlockedTrophies: string[];
  mowersTipped: number;
  maxCombo: number;
  collectedPostcards: string[];
  bossDefeated: boolean;
  crackedVaults: string[];
  mossBest: number;
  kunoSexten: boolean;
  kunoPustertal: boolean;
  kegelBest: number;
  mossWins: number;
  kegelWins: number;
  krampusScares: number;
}

export const BEUTEZUG_SAVE_KEY = 'igel_beutezug_save_v1';

export function createInitialBeutezugState(startX: number, startY: number): BeutezugSaveData {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    day: 1,
    currentRegion: 'sexten',
    playerX: startX,
    playerY: startY,
    energy: 100,
    proviantGrams: 310,
    bankedGlitzer: 0,
    pocketGlitzer: 0,
    unlockedRegions: ['sexten'],
    unlockedTunnels: ['sexten'],
    completedMainQuests: [],
    completedSideQuests: [],
    tastedCables: [],
    tastedStrains: [],
    sommelierMastered: false,
    inspectedAds: [],
    perks: [],
    villaUpgrades: [],
    openedGates: [],
    cutCircuits: [],
    brokenCrates: [],
    collectedStashes: [],
    activeCableStrain: null,
    activeCableRemainingSec: 0,
    trackedQuestId: 'hq_sexten',
    reschenseeUnlocked: false,
    coldOpenDone: false,
    totalHeistsCleared: 0,
    totalBusted: 0,
    bestHeistGrades: {},
    encountersCompleted: 0,
    unlockedTrophies: [],
    mowersTipped: 0,
    maxCombo: 0,
    collectedPostcards: [],
    bossDefeated: false,
    crackedVaults: [],
    mossBest: 0,
    kunoSexten: false,
    kunoPustertal: false,
    kegelBest: 0,
    mossWins: 0,
    kegelWins: 0,
    krampusScares: 0
  };
}

export function computeHeistGrade(opts: {
  peakAlarmStars: number;
  usedCableKick: boolean;
  bustedInAttempt: boolean;
  silentExit?: boolean;
}): HeistGradeReport {
  let score = 0;
  let bonusGlitzer = 0;
  const badges: string[] = [];
  if (opts.silentExit && opts.peakAlarmStars === 0 && !opts.bustedInAttempt) {
    bonusGlitzer += 12;
    badges.push('Lautlos +12 ★');
  }
  if (opts.peakAlarmStars <= 2) {
    score += 1;
    bonusGlitzer += 10;
    badges.push('Geist (≤★2)');
  }
  if (opts.usedCableKick) {
    score += 1;
    bonusGlitzer += 8;
    badges.push('Kabel-Kick');
  }
  if (!opts.bustedInAttempt) {
    score += 1;
    bonusGlitzer += 6;
    badges.push('Ohne Einkassieren');
  }
  const grade: HeistGrade = score >= 3 ? 'S' : score === 2 ? 'A' : 'B';
  return { grade, bonusGlitzer, badges };
}

export function recordHeistGrade(state: BeutezugSaveData, questId: string, grade: HeistGrade): HeistGrade {
  const rank: Record<HeistGrade, number> = { B: 1, A: 2, S: 3 };
  const prev = state.bestHeistGrades[questId];
  if (!prev || rank[grade] > rank[prev]) {
    state.bestHeistGrades[questId] = grade;
  }
  return state.bestHeistGrades[questId]!;
}

export function pocketCapacity(state: BeutezugSaveData): number {
  return state.perks.includes('backentaschen') ? 120 : 60;
}

export function noiseMultiplier(state: BeutezugSaveData): number {
  return state.perks.includes('samtpfoten') ? 0.6 : 1;
}

export function sniffRadiusMultiplier(state: BeutezugSaveData): number {
  return state.perks.includes('trueffelnase') ? 1.55 : 1;
}

export function activeCableSpec(state: BeutezugSaveData): CableStrainSpec | null {
  if (!state.activeCableStrain || state.activeCableRemainingSec <= 0) return null;
  return CABLE_MENU[state.activeCableStrain];
}

export function applyCableKick(
  state: BeutezugSaveData,
  spotId: string,
  strain: CableStrainId
): { spec: CableStrainSpec; newlyTasted: boolean; masteredNow: boolean } {
  const spec = CABLE_MENU[strain];
  const newlyTasted = !state.tastedCables.includes(spotId);
  if (newlyTasted) state.tastedCables.push(spotId);
  if (!state.tastedStrains.includes(strain)) state.tastedStrains.push(strain);
  let masteredNow = false;
  if (!state.sommelierMastered && state.tastedStrains.length >= 4) {
    state.sommelierMastered = true;
    state.bankedGlitzer += 40;
    masteredNow = true;
  }
  const durationMult = (state.perks.includes('feinschmecker') ? 2 : 1) * (state.sommelierMastered ? 1.2 : 1);
  state.activeCableStrain = strain;
  state.activeCableRemainingSec = Math.round(spec.durationSec * durationMult);
  return { spec, newlyTasted, masteredNow };
}

export function addPocketGlitzer(state: BeutezugSaveData, amount: number): number {
  const bonus = state.perks.includes('backentaschen') ? Math.round(amount * 1.2) : amount;
  const cap = pocketCapacity(state);
  const space = Math.max(0, cap - state.pocketGlitzer);
  const gained = Math.min(space, Math.max(0, bonus));
  state.pocketGlitzer += gained;
  return gained;
}

export function bankPocketGlitzer(state: BeutezugSaveData): number {
  const banked = state.pocketGlitzer;
  state.bankedGlitzer += banked;
  state.pocketGlitzer = 0;
  return banked;
}

export function purchaseShopItem(
  state: BeutezugSaveData,
  itemId: DuoPerkId | VillaUpgradeId
): { ok: boolean; reason?: string; item?: ShopItemSpec } {
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, reason: 'Unbekanntes Upgrade.' };
  const owned =
    item.category === 'perk'
      ? state.perks.includes(item.id as DuoPerkId)
      : state.villaUpgrades.includes(item.id as VillaUpgradeId);
  if (owned) return { ok: false, reason: 'Schon freigeschaltet!' };
  if (state.bankedGlitzer < item.cost) {
    return {
      ok: false,
      reason: `Fehlt noch Glitzerkram (${state.bankedGlitzer}/${item.cost} ★).`
    };
  }
  state.bankedGlitzer -= item.cost;
  if (item.category === 'perk') state.perks.push(item.id as DuoPerkId);
  else state.villaUpgrades.push(item.id as VillaUpgradeId);
  return { ok: true, item };
}

export function canUnlockReschensee(state: BeutezugSaveData): boolean {
  if (state.reschenseeUnlocked) return true;
  // Unlocks automatically once Vinschgau is reached AND either HQ6 is done, 4+ cable spots tasted, or Stefan Rabe clue finished.
  if (!state.unlockedRegions.includes('vinschgau')) return false;
  return (
    state.completedMainQuests.includes('hq_vinschgau') ||
    state.tastedCables.length >= 4 ||
    state.completedSideQuests.includes('sq_reschen_clue')
  );
}

function readJobs(v: unknown): Record<string, JobState> {
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(Object.entries(v as Record<string, Partial<JobState> | null>).slice(0, 40).flatMap(([id, job]) =>
    job && typeof job.stage === 'string'
      ? [[id, { stage: job.stage, marks: Array.isArray(job.marks) ? job.marks.filter(n => Number.isInteger(n) && n >= 0 && n < 100).slice(0, 40) : [] }]]
      : []));
}

function getStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export class BeutezugSaveStore {
  private readonly storage: StorageLike | null;

  constructor(storage?: StorageLike | null, private readonly key = BEUTEZUG_SAVE_KEY) {
    this.storage = storage === undefined ? getStorage() : storage;
  }

  public load(): BeutezugSaveData | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<BeutezugSaveData>;
      if (!parsed || parsed.version !== 1) return null;
      const base = createInitialBeutezugState(
        typeof parsed.playerX === 'number' && Number.isFinite(parsed.playerX) ? parsed.playerX : 0,
        typeof parsed.playerY === 'number' && Number.isFinite(parsed.playerY) ? parsed.playerY : 640
      );
      const validRegion = (r: unknown): r is RegionId =>
        typeof r === 'string' && (ALL_REGIONS as readonly string[]).includes(r);
      const regions = Array.isArray(parsed.unlockedRegions)
        ? parsed.unlockedRegions.filter(validRegion)
        : ['sexten' as RegionId];
      if (!regions.includes('sexten')) regions.unshift('sexten');
      const tunnels = Array.isArray(parsed.unlockedTunnels)
        ? parsed.unlockedTunnels.filter(validRegion)
        : ['sexten' as RegionId];
      if (!tunnels.includes('sexten')) tunnels.unshift('sexten');
      const stringList = (v: unknown) =>
        Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))].slice(0, 200) : [];
      return {
        ...base,
        attempt: readCheckpoint(parsed.attempt),
        looseLoot: Array.isArray(parsed.looseLoot) ? parsed.looseLoot.filter(d =>
          d && typeof d.id === 'string' && (d.questId === undefined || typeof d.questId === 'string') &&
          Number.isFinite(d.x) && Number.isFinite(d.y) &&
          [d.glitzer, d.proviant].every(n => Number.isInteger(n) && n >= 0 && n <= 999)
        ).slice(0, 200) : undefined,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : base.savedAt,
        day: typeof parsed.day === 'number' && parsed.day >= 1 ? Math.floor(parsed.day) : 1,
        currentRegion: validRegion(parsed.currentRegion) ? parsed.currentRegion : 'sexten',
        energy: typeof parsed.energy === 'number' ? Math.max(0, Math.min(100, parsed.energy)) : 100,
        proviantGrams:
          typeof parsed.proviantGrams === 'number' ? Math.max(200, Math.min(999, Math.round(parsed.proviantGrams))) : 310,
        bankedGlitzer: typeof parsed.bankedGlitzer === 'number' ? Math.max(0, Math.floor(parsed.bankedGlitzer)) : 0,
        pocketGlitzer: typeof parsed.pocketGlitzer === 'number' ? Math.max(0, Math.floor(parsed.pocketGlitzer)) : 0,
        unlockedRegions: regions,
        unlockedTunnels: tunnels,
        completedMainQuests: stringList(parsed.completedMainQuests),
        // The turnstile used to be a two-line job in Sexten; whoever did that one has not met Chiara yet.
        completedSideQuests: stringList(parsed.completedSideQuests).filter((id) => id !== 'sq_seceda_drehkreuz'),
        tastedCables: stringList(parsed.tastedCables),
        tastedStrains: stringList(parsed.tastedStrains).filter((s): s is CableStrainId => s in CABLE_MENU),
        sommelierMastered: Boolean(parsed.sommelierMastered),
        noiseHint: parsed.noiseHint === true || undefined,
        stamps: stringList(parsed.stamps),
        jobs: readJobs(parsed.jobs),
        inspectedAds: stringList(parsed.inspectedAds),
        perks: stringList(parsed.perks).filter((p): p is DuoPerkId =>
          ['samtpfoten', 'backentaschen', 'trueffelnase', 'feinschmecker'].includes(p)
        ),
        villaUpgrades: stringList(parsed.villaUpgrades).filter((u): u is VillaUpgradeId =>
          ['moos_teppich', 'sonnenstein_lounge', 'insekten_bar', 'glitzer_leuchter', 'reschen_trophaee', 'marende_tafel'].includes(u)
        ),
        openedGates: stringList(parsed.openedGates),
        cutCircuits: stringList(parsed.cutCircuits),
        brokenCrates: stringList(parsed.brokenCrates),
        collectedStashes: stringList(parsed.collectedStashes),
        activeCableStrain:
          parsed.activeCableStrain && parsed.activeCableStrain in CABLE_MENU ? parsed.activeCableStrain : null,
        activeCableRemainingSec:
          typeof parsed.activeCableRemainingSec === 'number' ? Math.max(0, parsed.activeCableRemainingSec) : 0,
        trackedQuestId: typeof parsed.trackedQuestId === 'string' ? parsed.trackedQuestId : 'hq_sexten',
        reschenseeUnlocked: Boolean(parsed.reschenseeUnlocked),
        coldOpenDone: Boolean(parsed.coldOpenDone),
        totalHeistsCleared: typeof parsed.totalHeistsCleared === 'number' ? Math.max(0, Math.floor(parsed.totalHeistsCleared)) : 0,
        totalBusted: typeof parsed.totalBusted === 'number' ? Math.max(0, Math.floor(parsed.totalBusted)) : 0,
        bestHeistGrades:
          parsed.bestHeistGrades && typeof parsed.bestHeistGrades === 'object'
            ? Object.fromEntries(
                Object.entries(parsed.bestHeistGrades).filter(
                  (entry): entry is [string, HeistGrade] => entry[1] === 'S' || entry[1] === 'A' || entry[1] === 'B'
                )
              )
            : {},
        encountersCompleted:
          typeof parsed.encountersCompleted === 'number' ? Math.max(0, Math.floor(parsed.encountersCompleted)) : 0,
        unlockedTrophies: stringList(parsed.unlockedTrophies),
        mowersTipped: typeof parsed.mowersTipped === 'number' ? Math.max(0, Math.floor(parsed.mowersTipped)) : 0,
        maxCombo: typeof parsed.maxCombo === 'number' ? Math.max(0, Math.floor(parsed.maxCombo)) : 0,
        collectedPostcards: stringList(parsed.collectedPostcards),
        bossDefeated: Boolean(parsed.bossDefeated),
        crackedVaults: stringList(parsed.crackedVaults),
        mossBest: Number.isSafeInteger(parsed.mossBest) ? Math.max(0,parsed.mossBest!) : 0,
        kunoSexten: parsed.kunoSexten === true,
        kunoPustertal: parsed.kunoPustertal === true,
        kegelBest: Number.isSafeInteger(parsed.kegelBest) ? Math.max(0,parsed.kegelBest!) : 0,
        mossWins: Number.isSafeInteger(parsed.mossWins) ? Math.max(0,parsed.mossWins!) : 0,
        kegelWins: Number.isSafeInteger(parsed.kegelWins) ? Math.max(0,parsed.kegelWins!) : 0,
        krampusScares: typeof parsed.krampusScares === 'number' ? Math.max(0, Math.floor(parsed.krampusScares)) : 0
      };
    } catch {
      return null;
    }
  }

  public save(state: BeutezugSaveData): boolean {
    if (!this.storage) return false;
    try {
      state.savedAt = new Date().toISOString();
      this.storage.setItem(this.key, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  public clear(): void {
    try {
      this.storage?.removeItem(this.key);
    } catch {
      // Ignore blocked storage.
    }
  }
}
