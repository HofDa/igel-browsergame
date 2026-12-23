import { caseForQuest, KUNO, DUEL_CASES } from './DuelStory';
import type { LessonCard } from './FirstCoupLessons';
import { mountKegeln } from './KegelGame';
import { mountPhotoGame, type PhotoArt } from './SecedaPhotoGame';
import { mountMossGame } from './MossGame';
import type { Knock } from './MossSnooker';
import {
  activeCableSpec,
  CABLE_MENU,
  pocketCapacity,
  SHOP_ITEMS,
  type BeutezugSaveData,
  type DuoPerkId,
  type RegionId,
  type VillaUpgradeId
} from './BeutezugState';
import {
  activeObjectiveText,
  ALL_HEISTS,
  EXTRA_HEISTS,
  heistById,
  heistOnOffer,
  MAIN_HEISTS,
  RENTAL_ADS,
  SIDE_QUESTS,
  STORY_ACTS,
  type DialogueBeat
} from './QuestSystem';
import {
  BIATHLON_COMMENTARY,
  IGEL_POP_TRIVIA,
  isInCalmBreathZone,
  KIM_ALM_JURY_OPTIONS,
  PFAURAGNI_SABOTAGE_OPTIONS,
  ROSI_BREATH_STEPS,
  ROSI_DECOYS
} from './BeutezugSideActivities';
import {
  cardSpecialTag,
  doesCardBeatCurrentTrick,
  evaluateTrickWinner,
  rankFullLabel,
  rankShortLabel,
  seatTeam,
  suitIcon,
  suitLabel,
  WATTEN_SCHLAG_RANKS,
  WATTEN_SEATS,
  WATTEN_SUITS,
  WattenMatch,
  type WattenCard,
  type WattenSeat
} from './WattenGame';
import { RADIO_STATIONS, type RadioStationId, type RadioStationSpec } from './BeutezugAudio';
import {
  BEUTEZUG_TROPHIES,
  CAST_DOSSIER,
  computeWantedRank,
  isSafeDialInSweetSpot,
  NEWSPAPER_ARTICLES,
  POSTCARD_SPOTS,
  type TrophyDef
} from './BeutezugChronicle';
import { BZ_WORLD_HEIGHT, BZ_WORLD_WIDTH, REGION_SPANS, regionById } from './BeutezugWorld';
import {
  buildJourneyRoutePath,
  NEIGHBOR_LABELS,
  regionPinById,
  SOUTH_TYROL_BORDER_PATH,
  SOUTH_TYROL_BORDER_POINTS,
  SOUTH_TYROL_HIGHLAND_PATHS,
  SOUTH_TYROL_LAKES,
  SOUTH_TYROL_PEAKS,
  SOUTH_TYROL_REGION_PINS,
  SOUTH_TYROL_RIVER_LABELS,
  SOUTH_TYROL_RIVER_PATHS,
  SOUTH_TYROL_SUB_PINS,
  ST_VIEW_H,
  ST_VIEW_W,
  worldXToSouthTyrolPoint
} from './SouthTyrolMap';
import type { HofAlarmSnapshot } from './HofAlarmSystem';
import type { StoneySnapshot, StoneyTarget } from './StoneyLogic';
import type { MobileTouchOverlay } from '../input/MobileTouchOverlay';
import './beutezug-hud.css';

export interface MinimapEntityDot {
  x: number;
  y: number;
  color: string;
  size: number;
}

export interface MinimapGuardCone {
  x: number;
  y: number;
  heading: number;
  range: number;
  halfAngle: number;
  alert: boolean;
}

export interface MinimapExtras {
  guardCones?: readonly MinimapGuardCone[];
  gpsTarget?: { x: number; y: number; urgent?: boolean } | null;
  facingAngle?: number;
}

export interface WaypointInfo {
  label: string;
  arrow: string;
  meters: number;
  urgent?: boolean;
}

export interface BeutezugHudCallbacks {
  onFastTravel(regionId: RegionId): void;
  onTrackQuest(questId: string): void;
  onReplayHeist(questId: string): void;
  onBuyUpgrade(id: DuoPerkId | VillaUpgradeId): void;
  onCycleRadio(): RadioStationSpec;
  onSelectRadio(id: RadioStationId): RadioStationSpec;
  getRadioStation(): RadioStationSpec;
  onCalmBreath?(stepIndex: number): void;
  onDialClick?(pinIndex: number): void;
  onBiathlonHit?(hit: boolean): void;
  onWattenSound?(kind: 'slap' | 'knock' | 'win' | 'lose'): void;
  onStartWattenReplay?(): void;
  onMossSound(kind: Knock): void;
  onLaneWin(game: 'moss' | 'kegel', score: number, opponent?:number): number;
  curlFrames(): HTMLCanvasElement[];
  onResetSave(): void;
  onSkipLessons(): void;
  onReturnToMenu(): void;
  onSwitchToClassic(): void;
  onModalToggle(open: boolean): void;
  resolvePortrait?(who: string): string | null;
}

function heistCount(save: BeutezugSaveData): string {
  const available = MAIN_HEISTS.filter(h => h.regionId !== 'reschensee' || save.reschenseeUnlocked);
  return available.filter(h => save.completedMainQuests.includes(h.id)).length + '/' + available.length;
}

/** „Drück [Q]“ with the Q drawn as a key. */
function withKeys(text: string): (string | HTMLElement)[] {
  return text.split(/(\[[^\]]+\])/).filter(Boolean).map(part => {
    if (part[0] !== '[') return part;
    const key = document.createElement('kbd');
    key.textContent = part.slice(1, -1);
    return key;
  });
}

const TOUCH_CONTROLS: readonly (readonly [string, string])[] = [
  ['Stick', 'Laufen. Nur halb gezogen schleichst du, das hört keiner.'],
  ['Goldene Taste', 'Kisten, Versteck, Reden. Leuchtet, wenn etwas in Reichweite ist.'],
  ['Einrollen', 'Im Stehen Schutz. Im Laufen Kugel-Schub: rammt Kisten und Schilder auf.'],
  ['Schnüffeln', 'Zeigt Beute, Lücken und Verstecktes. Gehalten gehst du leise.'],
  ['Stoney', 'Er macht, was gerade draufsteht: Öffnen, Kappen, Ablenken, Abwerfen.'],
  ['•••', 'Alle Aufträge für Stoney. Auch „Spur zeigen“ und zurückrufen.'],
  ['Kleine Karte', 'Aufträge, Täler, Postkarten.'],
  ['📻', 'Nächster Sender.']
];
const KEY_CONTROLS: readonly (readonly [string, string])[] = [
  ['[WASD]', 'Laufen, geht auch mit den Pfeiltasten. Mit [Shift] schleichst du, das hört keiner.'],
  ['[F]', 'Kisten, Versteck, Reden.'],
  ['[C]', 'Einrollen. Im Stehen Schutz, im Laufen Kugel-Schub: rammt Kisten und Schilder auf.'],
  ['[E]', 'Schnüffeln: zeigt Beute, Lücken und Verstecktes.'],
  ['[Q]', 'Stoney macht, was unten gerade steht: Riegel, Kabel, Wachen, Beute von oben.'],
  ['[T]', 'Alle Aufträge für Stoney. Auch „Spur zeigen“ und zurückrufen.'],
  ['[M]', 'Karte: Aufträge, Täler, Postkarten.'],
  ['[R]', 'Nächster Sender.']
];

export class BeutezugHud {
  private readonly root = document.createElement('div');
  private readonly energyFill = document.createElement('i');
  private readonly proviantText = document.createElement('span');
  private readonly glitzerText = document.createElement('span');
  private readonly pocketText = document.createElement('span');
  private readonly cablePill = document.createElement('div');
  private readonly rideChip = document.createElement('div');
  private readonly alarmBadge = document.createElement('div');
  private readonly stealthBadge = document.createElement('div');
  private readonly bossPill = document.createElement('div');
  private readonly bossLabel = document.createElement('span');
  private readonly bossPips = document.createElement('span');
  private readonly heistPill = document.createElement('div');
  private readonly heistFill = document.createElement('i');
  private readonly heistLabel = document.createElement('span');
  private readonly comboChip = document.createElement('span');
  private readonly waypointPill = document.createElement('div');
  private readonly objectiveEl = document.createElement('div');
  private readonly minimapCanvas = document.createElement('canvas');
  private readonly minimapCtx: CanvasRenderingContext2D | null;
  private readonly minimapLabel = document.createElement('span');
  private selectedMapRegion: RegionId | null = null;
  private readonly radioBtn = document.createElement('button');
  private readonly radioToast = document.createElement('div');
  private readonly trophyToast = document.createElement('div');
  private readonly flashOverlay = document.createElement('div');
  private readonly stoneySay = document.createElement('div');
  private readonly lessonEl = document.createElement('div');
  private readonly lessonTitle = document.createElement('b');
  private readonly lessonText = document.createElement('p');
  private readonly lessonRemark = document.createElement('small');
  private lessonKey = '';
  /** The big map has been looked at since the scene began. */
  public mapOpened = false;
  private readonly stoneySayName = document.createElement('b');
  private readonly stoneySayBody = document.createTextNode('');
  private readonly actionHint = document.createElement('div');
  private readonly stoneyHint = document.createElement('div');
  // Dirty-check caches so 60 FPS hud.update() performs ZERO redundant DOM writes or layout thrash!
  private prevEnergyPct = -1;
  private prevProviant = '';
  private prevGlitzer = '';
  private prevPocket = '';
  private prevCable = '';
  private prevAmbient = '';
  private prevAlarm = '';
  private prevAlarmCooling = false;
  private prevStealth = '';
  private prevBossLabel = '';
  private prevBossPipsKey = '';
  private prevHeistLabel = '';
  private prevHeistPct = -1;
  private prevCombo = '';
  private prevObjective = '';
  private prevWaypoint = '';
  private prevWaypointUrgent = false;
  private prevStoneySay = '';
  private prevActionHint = '';
  private prevStoneyHint = '';
  private readonly bannerWrap = document.createElement('div');
  private readonly bannerCard = document.createElement('div');
  private readonly dialogueBox = document.createElement('div');
  private readonly dialogueFace = document.createElement('img');
  private readonly dialogueWho = document.createElement('div');
  private readonly dialogueText = document.createElement('div');
  private readonly dialogueOffer = document.createElement('input');
  private offer?: {label:string;run:()=>void};
  private readonly dialogueNextBtn = document.createElement('button');
  private readonly modalBackdrop = document.createElement('div');
  private readonly modalEl = document.createElement('article');

  private bannerTimer = 0;
  private radioToastTimer = 0;
  private trophyToastTimer = 0;
  private stopLaneGame?: () => void;
  private modalRafId = 0;
  private wattenTimerId = 0;
  public activeWattenMatch: WattenMatch | null = null;
  private modalOpen = false;
  private dialogueQueue: DialogueBeat[] = [];
  private dialogueSince = 0;
  private dialogueOnDone?: () => void;
  /** A side quest under way may say in its own words what is next. */
  public objectiveNote: string | null = null;

  constructor(
    private readonly callbacks: BeutezugHudCallbacks,
    private readonly touchOverlay: MobileTouchOverlay | null
  ) {
    this.root.className = 'bz-ui';
    this.root.classList.toggle('bz-touch', !!touchOverlay?.isEnabled());

    // --- TOP BAR ---
    const topbar = document.createElement('div');
    topbar.className = 'bz-topbar';

    const stats = document.createElement('div');
    stats.className = 'bz-panel bz-stats';
    const row1 = document.createElement('div');
    row1.className = 'bz-stats-row';
    const bar = document.createElement('span');
    bar.className = 'bz-bar';
    bar.append(this.energyFill);
    row1.append('⚡', bar, this.proviantText);

    const row2 = document.createElement('div');
    row2.className = 'bz-stats-row';
    this.glitzerText.className = 'bz-glitzer';
    this.pocketText.className = 'bz-pocket';
    row2.append(this.glitzerText, this.pocketText);

    this.cablePill.className = 'bz-cable-pill';
    this.cablePill.hidden = true;
    this.rideChip.className = 'bz-ride-chip';
    this.rideChip.hidden = true;
    stats.append(row1, row2, this.cablePill, this.rideChip);

    const center = document.createElement('div');
    center.className = 'bz-center';
    this.alarmBadge.className = 'bz-alarm';
    this.alarmBadge.hidden = true;
    this.stealthBadge.className = 'bz-stealth';
    this.stealthBadge.hidden = true;
    this.bossPill.className = 'bz-boss-pill';
    this.bossPill.hidden = true;
    this.bossPips.className = 'bz-boss-pips';
    this.bossPill.append(this.bossLabel, this.bossPips);
    this.heistPill.className = 'bz-heist-pill';
    this.heistPill.hidden = true;
    const hMeter = document.createElement('span');
    hMeter.className = 'bz-heist-meter';
    hMeter.append(this.heistFill);
    this.comboChip.className = 'bz-combo-chip';
    this.comboChip.hidden = true;
    this.heistPill.append(this.heistLabel, hMeter, this.comboChip);
    this.waypointPill.className = 'bz-waypoint';
    this.waypointPill.hidden = true;
    this.objectiveEl.className = 'bz-objective';
    center.append(this.alarmBadge, this.stealthBadge, this.bossPill, this.heistPill, this.waypointPill, this.objectiveEl);

    const right = document.createElement('div');
    right.className = 'bz-right';
    const mapBtn = document.createElement('button');
    mapBtn.type = 'button';
    mapBtn.className = 'bz-minimap-btn';
    mapBtn.setAttribute('aria-label', 'Südtirol-Karte öffnen');
    this.minimapCanvas.width = 144;
    this.minimapCanvas.height = 54;
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.minimapLabel.className = 'bz-minimap-label';
    this.minimapLabel.textContent = 'Südtirol · Sexten';
    mapBtn.append(this.minimapCanvas, this.minimapLabel);
    mapBtn.onclick = () => this.openMap(this.lastSave);

    this.radioBtn.type = 'button';
    this.radioBtn.className = 'bz-icon-btn bz-radio-btn';
    this.radioBtn.setAttribute('aria-label', 'Südtirol FM wechseln');
    this.radioBtn.textContent = '📻';
    this.radioBtn.onclick = () => {
      const station = this.callbacks.onCycleRadio();
      this.showRadioToast(station);
    };

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'bz-icon-btn bz-pause-btn';
    pauseBtn.setAttribute('aria-label', 'Pause');
    pauseBtn.textContent = '☰';
    pauseBtn.onclick = () => this.openPause(this.lastSave);

    right.append(mapBtn, this.radioBtn, pauseBtn);
    topbar.append(stats, center, right);

    this.radioToast.className = 'bz-radio-toast';
    this.radioToast.hidden = true;
    this.trophyToast.className = 'bz-trophy-toast';
    this.trophyToast.hidden = true;
    this.flashOverlay.className = 'bz-flash';

    // --- FLOATING STONEY BANTER & HINTS ---
    this.stoneySay.className = 'bz-stoney-say';
    this.stoneySay.hidden = true;
    this.stoneySay.append(this.stoneySayName, this.stoneySayBody);

    const hints = document.createElement('div');
    hints.className = 'bz-bottom-hints';
    this.actionHint.className = 'bz-hint-pill';
    this.actionHint.hidden = true;
    this.stoneyHint.className = 'bz-hint-pill stoney';
    this.stoneyHint.hidden = true;
    hints.append(this.actionHint, this.stoneyHint);

    // --- STONEY'S LESSONS IN THE FIRST COUP ---
    this.lessonEl.className = 'bz-lesson';
    this.lessonEl.hidden = true;
    this.lessonEl.setAttribute('role', 'status');
    const lessonFace = document.createElement('i');
    const stoneyFace = callbacks.resolvePortrait?.('Stoney');
    if (stoneyFace) lessonFace.style.backgroundImage = `url(${stoneyFace})`;
    const lessonSkip = document.createElement('button');
    lessonSkip.type = 'button';
    lessonSkip.textContent = 'Überspringen';
    lessonSkip.onclick = () => this.callbacks.onSkipLessons();
    this.lessonEl.append(lessonFace, this.lessonTitle, lessonSkip, this.lessonText, this.lessonRemark);

    // --- GTA BANNER ---
    this.bannerWrap.className = 'bz-banner';
    this.bannerWrap.hidden = true;
    this.bannerCard.className = 'bz-banner-card';
    this.bannerWrap.append(this.bannerCard);

    // --- DIALOGUE BOX WITH PIXEL-ART PORTRAIT ---
    this.dialogueBox.className = 'bz-dialogue-box';
    this.dialogueBox.hidden = true;
    const dRow = document.createElement('div');
    dRow.className = 'bz-dialogue-row';
    this.dialogueFace.className = 'bz-dialogue-face';
    this.dialogueFace.alt = '';
    this.dialogueFace.hidden = true;
    const dBody = document.createElement('div');
    dBody.className = 'bz-dialogue-body';
    this.dialogueWho.className = 'bz-dialogue-who';
    this.dialogueText.className = 'bz-dialogue-text';
    dBody.append(this.dialogueWho, this.dialogueText);
    dRow.append(this.dialogueFace, dBody);
    const dActions = document.createElement('div');
    dActions.className = 'bz-dialogue-actions';
    this.dialogueNextBtn.type = 'button';
    this.dialogueNextBtn.className = 'bz-btn primary';
    this.dialogueNextBtn.textContent = 'Weiter ▸';
    this.dialogueNextBtn.onclick = () => this.advanceDialogue();
    this.dialogueOffer.type = 'button';
    this.dialogueOffer.className = 'bz-btn primary bz-dialogue-offer';
    this.dialogueOffer.onclick = () => {
      const offer = this.offer;
      if (!offer || this.dialogueQueue.length !== 1) return;
      this.advanceDialogue();
      offer.run();
    };
    dActions.append(this.dialogueOffer,this.dialogueNextBtn);
    this.dialogueBox.append(dRow, dActions);
    // The whole box turns the page, not just its button. An offer still wants its own answer.
    this.dialogueBox.onclick = (e) => {
      if (e.target instanceof Element && e.target.closest('button, input')) return;
      if (this.dialogueOffer.hidden && performance.now() - this.dialogueSince > 200) this.advanceDialogue();
    };

    // --- MODAL ---
    this.modalBackdrop.className = 'bz-modal-backdrop';
    this.modalBackdrop.hidden = true;
    this.modalEl.className = 'bz-modal';
    this.modalBackdrop.append(this.modalEl);

    this.root.append(
      topbar,
      this.radioToast,
      this.trophyToast,
      this.flashOverlay,
      this.stoneySay,
      hints,
      this.lessonEl,
      this.bannerWrap,
      this.dialogueBox,
      this.modalBackdrop
    );
    if (touchOverlay?.isEnabled()) center.append(this.lessonEl, this.bannerWrap, this.stoneySay);
    document.body.append(this.root);
  }

  private lastSave!: BeutezugSaveData;

  public get isModalOpen(): boolean {
    return this.modalOpen;
  }

  public showLesson(card: LessonCard | null): void {
    const key = card ? `${card.title}|${card.text}|${card.done}` : '';
    if (key === this.lessonKey) return;
    this.lessonKey = key;
    this.lessonEl.hidden = !card;
    this.root.dataset.lesson = card && !card.done ? card.part ?? '' : '';
    if (!card) return;
    this.lessonEl.classList.toggle('urgent', card.urgent);
    this.lessonEl.classList.toggle('done', card.done);
    this.lessonTitle.textContent = card.title + (card.done ? ' ✓' : '');
    this.lessonText.replaceChildren(...withKeys(card.text));
    this.lessonRemark.textContent = card.remark ?? '';
    this.lessonRemark.hidden = !card.remark;
  }

  public get isDialogueOpen(): boolean {
    return !this.dialogueBox.hidden;
  }

  public startDialogue(beats: readonly DialogueBeat[], onDone?: () => void,
    offer?: {label:string;run:()=>void}): void {
    this.offer = offer;
    if (!beats.length) {
      onDone?.();
      return;
    }
    this.touchOverlay?.setModalOpen(true);
    this.dialogueQueue = [...beats];
    this.dialogueSince = performance.now();
    this.dialogueOnDone = onDone;
    this.renderCurrentBeat();
  }

  public advanceDialogue(): void {
    if (this.dialogueBox.hidden) return;
    this.dialogueQueue.shift();
    if (this.dialogueQueue.length > 0) {
      this.renderCurrentBeat();
      return;
    }
    this.dialogueBox.hidden = true;
    this.touchOverlay?.setModalOpen(this.modalOpen);
    const cb = this.dialogueOnDone;
    this.dialogueOnDone = undefined;
    this.offer = undefined;
    cb?.();
  }

  private renderCurrentBeat(): void {
    const beat = this.dialogueQueue[0];
    if (!beat) return;
    const portrait = this.callbacks.resolvePortrait?.(beat.who) ?? null;
    if (portrait) {
      this.dialogueFace.src = portrait;
      this.dialogueFace.hidden = false;
    } else {
      this.dialogueFace.hidden = true;
    }
    this.dialogueWho.textContent = beat.who;
    this.dialogueText.textContent = beat.text;
    const choice = this.dialogueQueue.length===1 ? this.offer : undefined;
    this.dialogueFace.classList.toggle('kuno-face',beat.who===KUNO);
    this.dialogueOffer.hidden = !choice;
    this.dialogueOffer.value = choice?.label ?? '';
    this.dialogueNextBtn.classList.toggle('primary',!choice);
    this.dialogueNextBtn.textContent = choice ? 'Später' : this.dialogueQueue.length > 1 ? 'Weiter ▸' : 'Verstanden ✓';
    this.dialogueBox.hidden = false;
  }

  public showBanner(
    title: string,
    subtitle: string,
    tone: 'victory' | 'busted' | 'kick' | 'region' | 'event' = 'victory',
    ms = 2800
  ): void {
    window.clearTimeout(this.bannerTimer);
    this.bannerCard.className =
      'bz-banner-card' +
      (tone === 'busted' ? ' busted' : tone === 'kick' ? ' kick' : tone === 'event' ? ' event' : '');
    this.bannerCard.replaceChildren();
    const h2 = document.createElement('h2');
    h2.textContent = title;
    const p = document.createElement('p');
    p.textContent = subtitle;
    this.bannerCard.append(h2, p);
    this.bannerWrap.hidden = false;
    this.bannerTimer = window.setTimeout(() => {
      this.bannerWrap.hidden = true;
    }, ms);
  }

  public showRadioToast(station: RadioStationSpec): void {
    window.clearTimeout(this.radioToastTimer);
    this.radioBtn.textContent = station.id === 'off' ? '🔇' : '📻';
    this.radioToast.replaceChildren();
    const b = document.createElement('b');
    b.textContent = `📻 ${station.name}`;
    const sm = document.createElement('small');
    sm.textContent = station.tagline;
    this.radioToast.append(b, sm);
    this.radioToast.hidden = false;
    this.radioToastTimer = window.setTimeout(() => {
      this.radioToast.hidden = true;
    }, 2200);
  }

  public showTrophyToast(trophy: TrophyDef): void {
    window.clearTimeout(this.trophyToastTimer);
    this.trophyToast.replaceChildren();
    const b = document.createElement('b');
    b.textContent = `🏆 TROPHÄE · ${trophy.icon} ${trophy.title} (+${trophy.rewardGlitzer} ★)`;
    const sm = document.createElement('small');
    sm.textContent = trophy.description;
    this.trophyToast.append(b, sm);
    this.trophyToast.hidden = false;
    this.trophyToastTimer = window.setTimeout(() => {
      this.trophyToast.hidden = true;
    }, 3400);
  }

  public triggerCameraFlash(): void {
    this.flashOverlay.classList.add('active');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => this.flashOverlay.classList.remove('active'));
    });
  }

  public update(
    save: BeutezugSaveData,
    alarm: HofAlarmSnapshot,
    stoney: StoneySnapshot,
    activeHeist: { questId: string; phase: 'idle' | 'scout' | 'infiltrate' | 'getaway' | 'completed'; lootSecured: number; lootGoal: number } | null,
    actionPrompt: string | null,
    stoneyPrompt: string | null,
    dots: readonly MinimapEntityDot[] | null,
    waypoint: WaypointInfo | null = null,
    stealthMode: 'none' | 'cover' | 'musk' = 'none',
    minimapExtras?: MinimapExtras,
    comboStreak = 0,
    bossStatus: { hp: number; maxHp: number; shielded: boolean } | null = null,
    ambientMask: 'none' | 'rain' | 'zeltfest' | 'bergfeuer' = 'none'
  ): void {
    this.lastSave = save;
    const energyPct = Math.round(save.energy);
    if (energyPct !== this.prevEnergyPct) {
      this.prevEnergyPct = energyPct;
      this.energyFill.style.width = `${energyPct}%`;
    }
    const proviantStr = `${save.proviantGrams} g`;
    if (proviantStr !== this.prevProviant) {
      this.prevProviant = proviantStr;
      this.proviantText.textContent = proviantStr;
    }
    const compact = this.touchOverlay?.isEnabled();
    const glitzerStr = `★ ${save.bankedGlitzer}${compact ? '' : ' Glitzerkram'}`;
    if (glitzerStr !== this.prevGlitzer) {
      this.prevGlitzer = glitzerStr;
      this.glitzerText.textContent = glitzerStr;
    }
    const pocketStr = save.pocketGlitzer > 0
      ? compact ? `+${save.pocketGlitzer}/${pocketCapacity(save)}` : `(+${save.pocketGlitzer}/${pocketCapacity(save)} heiß)`
      : '';
    if (pocketStr !== this.prevPocket) {
      this.prevPocket = pocketStr;
      this.pocketText.hidden = !pocketStr;
      if (pocketStr) this.pocketText.textContent = pocketStr;
    }

    const cable = activeCableSpec(save);
    const cableStr = cable ? `⚡ ${cable.perkTitle} · ${Math.ceil(save.activeCableRemainingSec)}s` : '';
    if (cableStr !== this.prevCable) {
      this.prevCable = cableStr;
      this.cablePill.hidden = !cableStr;
      if (cableStr) this.cablePill.textContent = cableStr;
    }

    if (ambientMask !== this.prevAmbient) {
      this.prevAmbient = ambientMask;
      if (ambientMask === 'zeltfest') {
        this.rideChip.hidden = false;
        this.rideChip.classList.remove('rain', 'bergfeuer');
        this.rideChip.classList.add('fest');
        this.rideChip.textContent = '🎺 Zeltfest-Musik · -50 % Lärm';
      } else if (ambientMask === 'rain') {
        this.rideChip.hidden = false;
        this.rideChip.classList.remove('fest', 'bergfeuer');
        this.rideChip.classList.add('rain');
        this.rideChip.textContent = '🌧️ Sommerregen · -30 % Lärm';
      } else if (ambientMask === 'bergfeuer') {
        this.rideChip.hidden = false;
        this.rideChip.classList.remove('fest', 'rain');
        this.rideChip.classList.add('bergfeuer');
        this.rideChip.textContent = '🔥 Herz-Jesu-Bergfeuer';
      } else {
        this.rideChip.hidden = true;
      }
    }

    // Heist-Only Hof-Alarm stars
    let alarmStr = '';
    if (alarm.eligible && (alarm.stars > 0 || alarm.spottedMeter > 0.12)) {
      const starsStr = '★'.repeat(alarm.stars) + '☆'.repeat(5 - alarm.stars);
      alarmStr =
        alarm.stars > 0
          ? `${starsStr} ${alarm.stage.label.replace(/^★\d\s*/, '')}`
          : `⚠️ Verdacht ${Math.round(alarm.spottedMeter * 100)} %`;
    }
    if (alarmStr !== this.prevAlarm || alarm.cooling !== this.prevAlarmCooling) {
      this.prevAlarm = alarmStr;
      this.prevAlarmCooling = alarm.cooling;
      this.alarmBadge.hidden = !alarmStr;
      if (alarmStr) {
        this.alarmBadge.classList.toggle('cooling', alarm.cooling);
        this.alarmBadge.textContent = alarmStr;
      }
    }

    if (stealthMode !== this.prevStealth) {
      this.prevStealth = stealthMode;
      if (stealthMode === 'musk') {
        this.stealthBadge.hidden = false;
        this.stealthBadge.classList.add('musk');
        this.stealthBadge.textContent = '☁️ MOSCHUS-TARNUNG';
      } else if (stealthMode === 'cover') {
        this.stealthBadge.hidden = false;
        this.stealthBadge.classList.remove('musk');
        this.stealthBadge.textContent = '🌿 VERSTECKT';
      } else {
        this.stealthBadge.hidden = true;
      }
    }

    if (bossStatus && bossStatus.hp > 0) {
      const bossLbl = bossStatus.shielded
        ? '🤖 Cyber-Mäher MK-VI · 🛡️ Stoney ans Kabel!'
        : '🤖 Cyber-Mäher MK-VI · 💥 Kugel-Schub!';
      if (bossLbl !== this.prevBossLabel) {
        this.prevBossLabel = bossLbl;
        this.bossPill.hidden = false;
        this.bossLabel.textContent = bossLbl;
      }
      const pipsKey = `${bossStatus.hp}/${bossStatus.maxHp}`;
      if (pipsKey !== this.prevBossPipsKey) {
        this.prevBossPipsKey = pipsKey;
        this.bossPips.replaceChildren();
        for (let i = 0; i < bossStatus.maxHp; i++) {
          const pip = document.createElement('i');
          if (i >= bossStatus.hp) pip.className = 'broken';
          this.bossPips.append(pip);
        }
      }
    } else if (this.prevBossLabel) {
      this.prevBossLabel = '';
      this.prevBossPipsKey = '';
      this.bossPill.hidden = true;
    }

    if (activeHeist && (activeHeist.phase === 'scout' || activeHeist.phase === 'infiltrate')) {
      const pct = Math.min(100, Math.round((activeHeist.lootSecured / Math.max(1, activeHeist.lootGoal)) * 100));
      const hLbl = `🎒 Beute ${activeHeist.lootSecured}/${activeHeist.lootGoal} ★`;
      if (hLbl !== this.prevHeistLabel) {
        this.prevHeistLabel = hLbl;
        this.heistPill.hidden = false;
        this.heistLabel.textContent = hLbl;
      }
      if (pct !== this.prevHeistPct) {
        this.prevHeistPct = pct;
        this.heistFill.style.width = `${pct}%`;
      }
      const comboStr = comboStreak >= 2 ? `🔥 ×${comboStreak}` : '';
      if (comboStr !== this.prevCombo) {
        this.prevCombo = comboStr;
        this.comboChip.hidden = !comboStr;
        if (comboStr) this.comboChip.textContent = comboStr;
      }
    } else if (this.prevHeistLabel) {
      this.prevHeistLabel = '';
      this.prevHeistPct = -1;
      this.prevCombo = '';
      this.heistPill.hidden = true;
    }

    const obj = activeHeist?.phase === 'getaway' && !alarm.stars
      ? 'Leise ins Versteck. Sichere dort die Beute, ohne Alarm auszulösen.'
      : this.objectiveNote ?? activeObjectiveText(save, activeHeist);
    if (obj !== this.prevObjective) {
      this.prevObjective = obj;
      this.objectiveEl.textContent = obj;
    }

    const wpStr = waypoint ? `${waypoint.arrow} ${waypoint.meters} m · ${waypoint.label}` : '';
    const wpUrgent = Boolean(waypoint?.urgent);
    if (wpStr !== this.prevWaypoint || wpUrgent !== this.prevWaypointUrgent) {
      this.prevWaypoint = wpStr;
      this.prevWaypointUrgent = wpUrgent;
      this.waypointPill.hidden = !wpStr;
      if (wpStr) {
        this.waypointPill.classList.toggle('urgent', wpUrgent);
        this.waypointPill.textContent = wpStr;
      }
    }

    const sayText = stoney.sayLine && this.dialogueBox.hidden ? stoney.sayLine : '';
    if (sayText !== this.prevStoneySay) {
      this.prevStoneySay = sayText;
      this.stoneySay.hidden = !sayText;
      if (sayText) {
        // A line may name its own speaker („Stefan Rabe (aus den Ästen): …“); otherwise it is Stoney's.
        const speaker = /^([^„:]+: )(?=„)/.exec(sayText)?.[1] ?? '';
        this.stoneySayName.textContent = speaker.trimEnd() || 'Stoney:';
        this.stoneySayBody.data = sayText.slice(speaker.length);
      }
    }

    const actStr = actionPrompt ? `[F] ${actionPrompt}` : '';
    if (actStr !== this.prevActionHint) {
      this.prevActionHint = actStr;
      this.actionHint.hidden = !actStr;
      if (actStr) this.actionHint.textContent = actStr;
    }

    const stHintStr = stoneyPrompt ? `[Q] ${stoneyPrompt} · [T] Aufträge` : '';
    if (stHintStr !== this.prevStoneyHint) {
      this.prevStoneyHint = stHintStr;
      this.stoneyHint.hidden = !stHintStr;
      if (stHintStr) this.stoneyHint.textContent = stHintStr;
    }

    if (dots) {
      this.drawMinimap(save, stoney, dots, minimapExtras);
    }
  }

  private drawMinimap(
    save: BeutezugSaveData,
    stoney: StoneySnapshot,
    dots: readonly MinimapEntityDot[],
    extras?: MinimapExtras
  ): void {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Draw zoomed regional slice centered around the player (West left, East right)
    const spanX = 2400;
    const leftX = Math.max(0, Math.min(BZ_WORLD_WIDTH - spanX, save.playerX - spanX / 2));
    const toMapX = (wx: number) => ((wx - leftX) / spanX) * w;
    const toMapY = (wy: number) => (wy / BZ_WORLD_HEIGHT) * h;

    // Background band per region
    for (const r of REGION_SPANS) {
      const rx0 = toMapX(r.xMin);
      const rx1 = toMapX(r.xMax);
      if (rx1 < 0 || rx0 > w) continue;
      ctx.fillStyle = '#' + r.groundColor.toString(16).padStart(6, '0');
      ctx.fillRect(Math.max(0, rx0), 0, Math.min(w, rx1) - Math.max(0, rx0), h);
    }

    // Center road lane guide + subtle north/south lanes
    ctx.fillStyle = '#8b7e6288';
    ctx.fillRect(0, h * 0.48, w, 4);
    ctx.fillStyle = '#8b7e6244';
    ctx.fillRect(0, h * 0.24, w, 2);
    ctx.fillRect(0, h * 0.72, w, 2);

    // Tactical guard vision cones during active heists
    if (extras?.guardCones) {
      for (const c of extras.guardCones) {
        const cx = toMapX(c.x);
        const cy = toMapY(c.y);
        if (cx < -16 || cx > w + 16) continue;
        const rPx = Math.max(7, (c.range / spanX) * w * 1.4);
        ctx.fillStyle = c.alert ? 'rgba(255, 92, 78, 0.45)' : 'rgba(255, 223, 120, 0.28)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rPx, c.heading - c.halfAngle, c.heading + c.halfAngle);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Golden dashed GPS route line from player toward active objective
    const px = toMapX(save.playerX);
    const py = toMapY(save.playerY);
    if (extras?.gpsTarget) {
      const tx = Math.max(4, Math.min(w - 4, toMapX(extras.gpsTarget.x)));
      const ty = Math.max(4, Math.min(h - 4, toMapY(extras.gpsTarget.y)));
      ctx.save();
      ctx.strokeStyle = extras.gpsTarget.urgent ? '#ff7c66cc' : '#ffd872cc';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // Entity dots (guards, vehicles, crates, quests, safehouses)
    for (const d of dots) {
      const dx = toMapX(d.x);
      const dy = toMapY(d.y);
      if (dx < -4 || dx > w + 4) continue;
      ctx.fillStyle = d.color;
      ctx.fillRect(Math.round(dx - d.size / 2), Math.round(dy - d.size / 2), d.size, d.size);
    }

    // Stoney dot (mint)
    const sx = toMapX(stoney.x);
    const sy = toMapY(stoney.y);
    ctx.fillStyle = '#79e5c2';
    ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);

    // Directional Player chevron (bright gold)
    const angle = extras?.facingAngle ?? Math.PI;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffe588';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3.5, -3.5);
    ctx.lineTo(-1.8, 0);
    ctx.lineTo(-3.5, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Miniature South Tyrol provincial outline inset in top-left corner showing live valley position!
    const insetX = 3;
    const insetY = 3;
    const insetW = 34;
    const insetH = 21;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 19, 17, 0.82)';
    ctx.fillRect(insetX, insetY, insetW, insetH);
    ctx.strokeStyle = 'rgba(201, 164, 104, 0.72)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(insetX, insetY, insetW, insetH);
    ctx.beginPath();
    SOUTH_TYROL_BORDER_POINTS.forEach((pt, idx) => {
      const mx = insetX + 2 + (pt.x / ST_VIEW_W) * (insetW - 4);
      const my = insetY + 1.5 + (pt.y / ST_VIEW_H) * (insetH - 3);
      if (idx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(62, 118, 86, 0.78)';
    ctx.fill();
    ctx.strokeStyle = '#ebd08c';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    const geoPt = worldXToSouthTyrolPoint(save.playerX);
    const gx = insetX + 2 + (geoPt.x / ST_VIEW_W) * (insetW - 4);
    const gy = insetY + 1.5 + (geoPt.y / ST_VIEW_H) * (insetH - 3);
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Live South Tyrol valley short caption in minimap corner
    const shortRegionNames: Record<RegionId, string> = {
      sexten: 'Sexten · O',
      pustertal: 'Pustertal',
      eisacktal: 'Eisacktal',
      kaltern: 'Kaltern',
      meran: 'Meran',
      vinschgau: 'Vinschgau · W',
      reschensee: 'Reschensee'
    };
    const nextLabel = this.touchOverlay?.isEnabled()
      ? shortRegionNames[save.currentRegion].split(' · ')[0]!
      : `Südtirol · ${shortRegionNames[save.currentRegion]}`;
    if (this.minimapLabel.textContent !== nextLabel) {
      this.minimapLabel.textContent = nextLabel;
    }
  }

  public openLaneGame(save: BeutezugSaveData, game: 'moss' | 'kegel', challenge=false): void {
    this.openModalFrame(game === 'moss' ? 'Moos-Snooker' : 'Waldkegeln', (body,head,closeBtn) => {
      const clue = DUEL_CASES.find(c=>c.game===game)!;
      const finish = (score:number,opponent?:number) => {
        const known = save[clue.flag];
        const reward = this.callbacks.onLaneWin(game,score,opponent);
        const section = body.querySelector('section')!;
        section.querySelector('.duel-note')?.remove();
        if (!known && save[clue.flag]) {
          const note = document.createElement('p');
          note.className='duel-note';
          note.textContent=clue.reveal + (save.kunoSexten && save.kunoPustertal ? ' Zwei Wiesen, eine Nummer. Das ist der Beweis.' : '');
          section.querySelector('button')!.before(note);
        }
        return reward;
      };
      const portrait = this.callbacks.resolvePortrait?.(clue.who) ?? null;
      this.stopLaneGame = game === 'moss'
        ? mountMossGame(body,save.mossBest,this.callbacks.onMossSound,finish,portrait,challenge)
        : mountKegeln(body,this.callbacks.curlFrames(),save.kegelBest,this.callbacks.onMossSound,finish,portrait,challenge);
      closeBtn.textContent = 'Zurück';
      const help = document.createElement('button');
      help.className = 'bz-btn moss-help';
      help.textContent = '?';
      help.setAttribute('aria-label','Spielregeln');
      help.onclick = () => body.querySelector('dialog')!.showModal();
      head.insertBefore(help,closeBtn);
    });
  }

  public closeModal(): void {
    this.stopLaneGame?.();
    this.stopLaneGame = undefined;
    if (this.modalRafId) {
      window.cancelAnimationFrame(this.modalRafId);
      this.modalRafId = 0;
    }
    if (this.wattenTimerId) {
      window.clearTimeout(this.wattenTimerId);
      this.wattenTimerId = 0;
    }
    this.activeWattenMatch = null;
    if (!this.modalOpen) return;
    this.modalOpen = false;
    this.modalBackdrop.hidden = true;
    this.modalEl.replaceChildren();
    this.callbacks.onModalToggle(false);
  }

  private openModalFrame(title: string, buildBody: (body: HTMLElement, head: HTMLElement, closeBtn: HTMLButtonElement) => void, extraButtons: HTMLElement[] = []): void {
    this.modalOpen = true;
    this.modalBackdrop.hidden = false;
    this.callbacks.onModalToggle(true);
    this.modalEl.replaceChildren();

    const head = document.createElement('header');
    head.className = 'bz-modal-head';
    const h2 = document.createElement('h2');
    h2.textContent = title;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'bz-btn primary';
    closeBtn.textContent = 'Weiterspielen';
    closeBtn.onclick = () => this.closeModal();
    head.append(h2, closeBtn);

    const body = document.createElement('div');
    body.className = 'bz-modal-body';
    buildBody(body,head,closeBtn);

    const foot = document.createElement('footer');
    foot.className = 'bz-modal-foot';
    foot.append(...extraButtons);

    this.modalEl.append(head, body);
    if (extraButtons.length) this.modalEl.append(foot);
  }

  public openMap(save: BeutezugSaveData, tab: 'map' | 'paper' | 'postcards' | 'dossier' | 'trophies' = 'map'): void {
    if (!save) return;
    this.mapOpened = true;
    const titles = {
      map: 'Südtirol-Karte (West ◄── Ost) & Aufträge',
      paper: '📰 Dolomiten-Klatsche · Südtiroler Tageblatt',
      postcards: `📸 Südtirol-Postkarten (${save.collectedPostcards.length}/${POSTCARD_SPOTS.length})`,
      dossier: '🕵️ Steckbrief · Crew & Gegenspieler',
      trophies: `🏆 Beutezug-Trophäen (${save.unlockedTrophies.length}/${BEUTEZUG_TROPHIES.length})`
    };
    this.openModalFrame(titles[tab], (body) => {
      // Tab navigation across Map / Satirical Newspaper / Postcards / Steckbrief / Trophies
      const tabs = document.createElement('div');
      tabs.className = 'bz-tabbar';
      const unlockedArticles = NEWSPAPER_ARTICLES.filter(
        (a) => save.completedMainQuests.includes(a.heistId) || save.completedSideQuests.includes(a.heistId)
      );
      for (const [id, label] of [
        ['map', '🗺️ Karte'],
        ['paper', `📰 Tageblatt (${unlockedArticles.length}/${NEWSPAPER_ARTICLES.length})`],
        ['postcards', `📸 Postkarten (${save.collectedPostcards.length}/${POSTCARD_SPOTS.length})`],
        ['dossier', '🕵️ Steckbrief'],
        ['trophies', `🏆 Trophäen (${save.unlockedTrophies.length}/${BEUTEZUG_TROPHIES.length})`]
      ] as const) {
        const tBtn = document.createElement('button');
        tBtn.type = 'button';
        tBtn.className = 'bz-btn' + (tab === id ? ' primary' : '');
        tBtn.textContent = label;
        tBtn.onclick = () => this.openMap(save, id);
        tabs.append(tBtn);
      }
      body.append(tabs);

      if (tab === 'dossier') {
        const rank = computeWantedRank(save);
        const wanted = document.createElement('div');
        wanted.className = 'bz-wanted-card';
        wanted.innerHTML =
          `<span>FAHNDUNGS-STUFE ${rank.tier}/5 · SÜDTIROL-AKTE</span>` +
          `<h3>${rank.title}</h3>` +
          `<p>${rank.subtitle}</p>` +
          `<p style="color:#ffd479;font-size:12px">🏆 Hauptcoups: ${heistCount(save)} · 🔐 Tresore: ${save.crackedVaults.length}/3 · 📸 Postkarten: ${save.collectedPostcards.length}/7 · 🏆 Trophäen: ${save.unlockedTrophies.length}/${BEUTEZUG_TROPHIES.length}</p>`;
        body.append(wanted);

        const grid = document.createElement('div');
        grid.className = 'bz-list-grid';
        for (const entry of CAST_DOSSIER) {
          const card = document.createElement('div');
          card.className = 'bz-dossier-card';
          const pic = this.callbacks.resolvePortrait?.(entry.who);
          if (pic) {
            const img = document.createElement('img');
            img.src = pic;
            img.alt = entry.who;
            card.append(img);
          }
          const copy = document.createElement('div');
          copy.innerHTML = `<h4>${entry.who}</h4><small>${entry.role} · ${entry.region}</small><p>${entry.bio}</p>`;
          card.append(copy);
          grid.append(card);
        }
        body.append(grid);
        return;
      }

      if (tab === 'postcards') {
        const lead = document.createElement('p');
        lead.textContent =
          'An sieben Aussichtspunkten steht ein Stativ. Jedes Bild kommt als Postkarte in die Villa Sonnenschein.';
        body.append(lead);
        const grid = document.createElement('div');
        grid.className = 'bz-list-grid';
        for (const pc of POSTCARD_SPOTS) {
          const got = save.collectedPostcards.includes(pc.id);
          const card = document.createElement('div');
          card.className = 'bz-postcard' + (got ? '' : ' locked');
          card.innerHTML =
            `<div class="bz-postcard-stripe" style="background:${pc.accentHex}"></div>` +
            `<h4>${got ? '📸' : '🔒'} ${pc.title}</h4>` +
            `<p>${got ? pc.caption : 'Noch nicht geknipst. Das Stativ steht irgendwo in dieser Region.'}</p>` +
            `<small>${got ? pc.stoneyNote : 'Belohnung: +12 ★ Glitzerkram'}</small>`;
          grid.append(card);
        }
        body.append(grid);
        return;
      }

      if (tab === 'paper') {
        const mast = document.createElement('div');
        mast.className = 'bz-paper-masthead';
        mast.innerHTML =
          '<h3>DOLOMITEN-KLATSCHE</h3><small>Unabhängiges Südtiroler Skandal-, Immobilien- &amp; Marderblatt</small>';
        body.append(mast);
        if (!unlockedArticles.length) {
          const empty = document.createElement('p');
          empty.textContent =
            'Noch keine Schlagzeilen. Nach dem ersten Coup in Sexten ändert sich das.';
          body.append(empty);
          return;
        }
        for (const art of [...unlockedArticles].reverse()) {
          const grade = save.bestHeistGrades[art.heistId];
          const card = document.createElement('article');
          card.className = 'bz-article-card';
          card.innerHTML =
            `<div class="bz-article-meta">Ausgabe #${art.issueNo} · ${art.regionLabel}${grade ? ` · Bestwertung: Rang ${grade}` : ''}</div>` +
            `<h4>${art.headline}</h4>` +
            `<p>${art.lead}</p>` +
            `<blockquote>${art.quote}</blockquote>`;
          body.append(card);
        }
        return;
      }

      if (tab === 'trophies') {
        const stats = document.createElement('p');
        stats.textContent =
          `Abgeschlossene Coups: ${save.totalHeistsCleared} · Mäher gekippt: ${save.mowersTipped} · Beste Combo: ×${Math.max(1, save.maxCombo)} · Zufalls-Begegnungen: ${save.encountersCompleted} · Kabel-Sorten: ${save.tastedStrains.length}/4`;
        body.append(stats);
        const tGrid = document.createElement('div');
        tGrid.className = 'bz-list-grid';
        for (const tr of BEUTEZUG_TROPHIES) {
          const earned = save.unlockedTrophies.includes(tr.id);
          const card = document.createElement('div');
          card.className = 'bz-item-card' + (earned ? ' done' : '');
          card.innerHTML = `<h4>${earned ? '✓' : '🔒'} ${tr.icon} ${tr.title} · +${tr.rewardGlitzer} ★</h4><p>${tr.description}</p>`;
          tGrid.append(card);
        }
        body.append(tGrid);
        return;
      }

      // Interactive Topographic South Tyrol (Südtirol / Alto Adige) Map!
      const focusedRegion: RegionId =
        this.selectedMapRegion &&
        (!regionById(this.selectedMapRegion).isHiddenBonus || save.reschenseeUnlocked)
          ? this.selectedMapRegion
          : save.currentRegion;
      body.append(this.buildSouthTyrolAtlas(save, focusedRegion));

      const compass = document.createElement('div');
      compass.className = 'bz-map-compass';
      compass.innerHTML = '<span>◄ WESTEN · Vinschgau & Reschensee</span><span>OSTEN · Sexten / Drei Zinnen ►</span>';
      body.append(compass);

      const strip = document.createElement('div');
      strip.className = 'bz-map-strip';
      for (const r of REGION_SPANS) {
        if (r.isHiddenBonus && !save.reschenseeUnlocked) continue;
        const unlocked = save.unlockedRegions.includes(r.id);
        const card = document.createElement('div');
        card.className =
          'bz-region-card' +
          (save.currentRegion === r.id ? ' current' : '') +
          (focusedRegion === r.id ? ' selected' : '') +
          (!unlocked ? ' locked' : '') +
          (r.isHiddenBonus ? ' bonus' : '');
        card.onclick = (ev) => {
          if ((ev.target as HTMLElement)?.closest('button')) return;
          this.selectedMapRegion = r.id;
          this.openMap(save, 'map');
        };
        const h4 = document.createElement('h4');
        h4.textContent = r.name;
        const sm = document.createElement('small');
        const heist = MAIN_HEISTS.find((h) => h.regionId === r.id);
        const heistDone = heist ? save.completedMainQuests.includes(heist.id) : false;
        sm.textContent = !unlocked
          ? '🔒 Hauptcoup im Osten zuerst erledigen'
          : heistDone
            ? `✓ ${heist!.title}`
            : `★ ${heist?.title ?? r.subtitle}`;
        card.append(h4, sm);

        if (unlocked && save.unlockedTunnels.includes(r.id) && save.currentRegion !== r.id) {
          const travelBtn = document.createElement('button');
          travelBtn.type = 'button';
          travelBtn.className = 'bz-btn';
          travelBtn.textContent = '⇄ Buddel-Tunnel';
          travelBtn.onclick = () => {
            this.closeModal();
            this.callbacks.onFastTravel(r.id);
          };
          card.append(travelBtn);
        }
        strip.append(card);
      }
      body.append(strip);

      // 3-Act Narrative Arc progress strip (Projekt Alpen-Gold)
      const h3Arc = document.createElement('h3');
      h3Arc.textContent = 'Projekt Alpen-Gold · Akt I bis III und Epilog';
      body.append(h3Arc);
      const actStrip = document.createElement('div');
      actStrip.className = 'bz-act-strip';
      for (const act of STORY_ACTS) {
        if (act.id === 'epilogue' && !save.reschenseeUnlocked) continue;
        const actHeists = MAIN_HEISTS.filter((h) => h.act === act.id);
        const allDone = actHeists.every((h) => save.completedMainQuests.includes(h.id));
        const anyUnlocked = act.regions.some((rid) => save.unlockedRegions.includes(rid));
        const pill = document.createElement('div');
        pill.className = 'bz-act-pill' + (allDone ? ' done' : anyUnlocked ? ' active' : ' locked');
        pill.innerHTML =
          `<div class="bz-act-head"><span>${allDone ? '✓ ' : anyUnlocked ? '● ' : '🔒 '}${act.code}</span><strong>${act.title}</strong></div>` +
          `<p>${anyUnlocked || allDone ? act.theme : 'Schließe das vorherige Kapitel im Osten ab, um diesen Akt freizuschalten.'}</p>`;
        actStrip.append(pill);
      }
      body.append(actStrip);

      // Main heists, then the extra ones
      const heading = (text: string) => {
        const h3 = document.createElement('h3');
        h3.textContent = text;
        body.append(h3);
        const grid = document.createElement('div');
        grid.className = 'bz-list-grid';
        body.append(grid);
        return grid;
      };
      const mainGrid = heading(`Hauptcoups (${heistCount(save)})`);
      const extraDone = EXTRA_HEISTS.filter((h) => save.completedMainQuests.includes(h.id)).length;
      const extraGrid = heading(`Extra-Coups (${extraDone}/${EXTRA_HEISTS.length})`);
      for (const h of ALL_HEISTS) {
        if (h.regionId === 'reschensee' && !save.reschenseeUnlocked) continue;
        const done = save.completedMainQuests.includes(h.id);
        const grade = save.bestHeistGrades[h.id];
        const gradeHtml = grade ? `<span class="bz-grade-badge grade-${grade}">Rang ${grade}</span>` : '';
        const card = document.createElement('div');
        card.className = 'bz-item-card' + (done ? ' done' : '');
        card.innerHTML =
          `<div class="bz-act-tag">${h.actLabel} · ${h.arcBeat}</div>` +
          `<h4>${done ? '✓' : '★'} ${h.title}${gradeHtml}</h4><p>${h.housingSatire}</p>`;
        const first = h.requires ? heistById(h.requires) : undefined;
        if (!done && first && !heistOnOffer(h, save)) {
          const note = document.createElement('p');
          note.textContent = `🔒 Erst den Hauptcoup „${first.title}“ abschließen.`;
          card.append(note);
        } else if (!done && save.unlockedRegions.includes(h.regionId)) {
          const track = document.createElement('button');
          track.type = 'button';
          track.className = 'bz-btn';
          track.textContent = save.trackedQuestId === h.id ? '● Aktiv verfolgt' : 'Als Ziel markieren';
          track.onclick = () => {
            this.callbacks.onTrackQuest(h.id);
            this.openMap(save);
          };
          card.append(track);
        } else if (done && save.unlockedRegions.includes(h.regionId)) {
          const replay = document.createElement('button');
          replay.type = 'button';
          replay.className = 'bz-btn';
          replay.textContent = '↻ Coup wiederholen';
          replay.onclick = () => {
            this.closeModal();
            this.callbacks.onReplayHeist(h.id);
          };
          card.append(replay);
        }
        const clue = caseForQuest(h.id);
        if (clue && save.unlockedRegions.includes(clue.region)) {
          const note = document.createElement('p');
          note.textContent = save[clue.flag] ? '✓ '+clue.document+' · Wartungscode gesichert' :
            clue.name+'s Zettel · Spiel das Duell zu Ende, um den Kassenalarm zu umgehen. Ein Sieg ist nicht nötig.';
          card.append(note);
          if (!save[clue.flag]) {
            const play = document.createElement('button');
            play.className='bz-btn';
            play.textContent=clue.title+' gegen '+clue.name;
            play.onclick=()=>this.openLaneGame(save,clue.game,true);
            card.append(play);
          }
        }
        (h.requires ? extraGrid : mainGrid).append(card);
      }

      // Side Quests & Kabel-Sommelier Summary
      const h3Side = document.createElement('h3');
      h3Side.textContent = `Nebenmissionen (${save.completedSideQuests.length}/${SIDE_QUESTS.length}) · Kabel-Sorten (${save.tastedStrains.length}/4${save.sommelierMastered ? ' ✓' : ''}) · Inserate (${save.inspectedAds.length}/${RENTAL_ADS.length})`;
      body.append(h3Side);
      const sideGrid = document.createElement('div');
      sideGrid.className = 'bz-list-grid';
      for (const q of SIDE_QUESTS) {
        if (!save.unlockedRegions.includes(q.regionId)) continue;
        const done = save.completedSideQuests.includes(q.id);
        const card = document.createElement('div');
        card.className = 'bz-item-card' + (done ? ' done' : '');
        card.innerHTML = `<h4>${done ? '✓' : '?'} ${q.title} · ${q.giver}</h4><p>${q.description}</p>`;
        if (!done) {
          const track = document.createElement('button');
          track.type = 'button';
          track.className = 'bz-btn';
          track.textContent = save.trackedQuestId === q.id ? '● Aktiv verfolgt' : 'Duft-GPS setzen';
          track.onclick = () => {
            this.callbacks.onTrackQuest(q.id);
            this.openMap(save);
          };
          card.append(track);
        }
        sideGrid.append(card);
      }
      body.append(sideGrid);

      // Kabel-Menü cheat sheet + real Stone Marten biology fact
      const h3Cable = document.createElement('h3');
      h3Cable.textContent = 'Stoneys Kabel-Menü';
      body.append(h3Cable);
      const bioNote = document.createElement('p');
      bioNote.style.margin = '0';
      bioNote.style.fontSize = '12.5px';
      bioNote.style.color = '#c7e8d6';
      bioNote.textContent =
        'Echt: Steinmarder kriechen in Motorräume, weil es dort warm ist. Zugebissen wird vor allem, wenn schon ein anderer Marder markiert hat. Der Geruch ist auch echt.';
      body.append(bioNote);
      const cableGrid = document.createElement('div');
      cableGrid.className = 'bz-list-grid';
      for (const spec of Object.values(CABLE_MENU)) {
        const tasted = save.tastedStrains.includes(spec.id);
        const card = document.createElement('div');
        card.className = 'bz-item-card' + (tasted ? ' done' : '');
        card.innerHTML = `<h4>${tasted ? '✓' : '⚡'} ${spec.vehicleLabel} → ${spec.perkTitle}</h4><p>${spec.perkSummary}</p>`;
        cableGrid.append(card);
      }
      body.append(cableGrid);
    });
  }

  private buildSouthTyrolAtlas(save: BeutezugSaveData, focusedRegion: RegionId): HTMLElement {
    const NS = 'http://www.w3.org/2000/svg';
    const el = <K extends keyof SVGElementTagNameMap>(
      tag: K,
      attrs: Record<string, string | number> = {},
      text?: string
    ): SVGElementTagNameMap[K] => {
      const node = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
      if (text !== undefined) node.textContent = text;
      return node;
    };

    const wrap = document.createElement('section');
    wrap.className = 'bz-st-atlas';
    wrap.setAttribute('aria-label', 'Topographische Südtirol-Karte');

    const frame = document.createElement('div');
    frame.className = 'bz-st-map-frame';

    const svg = el('svg', {
      class: 'bz-st-svg',
      viewBox: `0 0 ${ST_VIEW_W} ${ST_VIEW_H}`,
      role: 'img',
      'aria-label': 'Karte von Südtirol mit Tälern, Flüssen, Gipfeln und Beutezug-Stationen'
    });

    // Defs: alpine topography gradient + border glow shadow
    const defs = el('defs');
    const grad = el('linearGradient', { id: 'bz-st-land-grad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    grad.append(
      el('stop', { offset: '0%', 'stop-color': '#2e5c45' }),
      el('stop', { offset: '52%', 'stop-color': '#234937' }),
      el('stop', { offset: '100%', 'stop-color': '#385738' })
    );
    const shadow = el('filter', { id: 'bz-st-shadow', x: '-8%', y: '-8%', width: '116%', height: '116%' });
    shadow.append(
      el('feDropShadow', { dx: '0', dy: '3', stdDeviation: '4', 'flood-color': '#030b09', 'flood-opacity': '0.72' })
    );
    defs.append(grad, shadow);
    svg.append(defs);

    // Subtle cartographic graticule lines
    for (const gx of [115, 255, 395, 535]) {
      svg.append(el('line', { x1: gx, y1: 10, x2: gx, y2: ST_VIEW_H - 10, class: 'bz-st-grid' }));
    }
    for (const gy of [86, 198, 310]) {
      svg.append(el('line', { x1: 12, y1: gy, x2: ST_VIEW_W - 12, y2: gy, class: 'bz-st-grid' }));
    }

    // Neighboring region captions outside South Tyrol
    for (const nb of NEIGHBOR_LABELS) {
      svg.append(el('text', { x: nb.x, y: nb.y, class: 'bz-st-neighbor' }, nb.text));
    }

    // Authentic South Tyrol provincial outline + highland relief shading
    svg.append(el('path', { d: SOUTH_TYROL_BORDER_PATH, class: 'bz-st-land' }));
    for (const hp of SOUTH_TYROL_HIGHLAND_PATHS) {
      svg.append(el('path', { d: hp, class: 'bz-st-highland' }));
    }

    // Real South Tyrol rivers (Etsch, Eisack, Rienz)
    svg.append(
      el('path', { d: SOUTH_TYROL_RIVER_PATHS.etsch, class: 'bz-st-river' }),
      el('path', { d: SOUTH_TYROL_RIVER_PATHS.eisack, class: 'bz-st-river' }),
      el('path', { d: SOUTH_TYROL_RIVER_PATHS.rienz, class: 'bz-st-river' })
    );
    for (const rl of SOUTH_TYROL_RIVER_LABELS) {
      svg.append(
        el(
          'text',
          {
            x: rl.x,
            y: rl.y,
            class: 'bz-st-river-label',
            transform: `rotate(${rl.rotate} ${rl.x} ${rl.y})`
          },
          rl.name
        )
      );
    }

    // Electrified Vinschger Bahn (Meran <-> Glurns/Mals)
    svg.append(el('path', { d: SOUTH_TYROL_RIVER_PATHS.vinschgerBahn, class: 'bz-st-rail' }));

    // Real South Tyrol lakes (Reschensee, Kalterer See, Pragser Wildsee)
    for (const lk of SOUTH_TYROL_LAKES) {
      svg.append(
        el('ellipse', {
          cx: lk.center.x,
          cy: lk.center.y,
          rx: lk.rx,
          ry: lk.ry,
          class: 'bz-st-lake',
          transform: `rotate(${lk.rotate} ${lk.center.x} ${lk.center.y})`
        })
      );
    }

    // Iconic Alpine mountain peaks
    for (const pk of SOUTH_TYROL_PEAKS) {
      svg.append(
        el('polygon', {
          points: `${pk.x},${pk.y - 5.5} ${pk.x - 4.5},${pk.y + 3} ${pk.x + 4.5},${pk.y + 3}`,
          class: 'bz-st-peak-tri'
        }),
        el('text', { x: pk.x, y: pk.y + 11, class: 'bz-st-peak-lbl' }, `${pk.name}`)
      );
    }

    // Golden dashed Beutezug valley route (East -> West)
    svg.append(el('path', { d: buildJourneyRoutePath(save.reschenseeUnlocked), class: 'bz-st-route' }));

    // Micro sub-landmark icons for unlocked valleys (Antholz 2026, Bozen Ötzi, Turm im See)
    for (const sp of SOUTH_TYROL_SUB_PINS) {
      if (sp.regionId === 'reschensee' && !save.reschenseeUnlocked) continue;
      if (!save.unlockedRegions.includes(sp.regionId)) continue;
      svg.append(el('text', { x: sp.x, y: sp.y, class: 'bz-st-subpin' }, `${sp.icon} ${sp.label}`));
    }

    // Active tracked quest beacon
    const trackedHeist = heistById(save.trackedQuestId);
    const trackedSide = SIDE_QUESTS.find((q) => q.id === save.trackedQuestId);
    const trackedRegionId = trackedHeist?.regionId ?? trackedSide?.regionId;
    if (trackedRegionId) {
      const tp = regionPinById(trackedRegionId);
      svg.append(el('circle', { cx: tp.x, cy: tp.y, r: 12, class: 'bz-st-quest-ring' }));
    }

    // Interactive region pins across South Tyrol
    for (const pin of SOUTH_TYROL_REGION_PINS) {
      const span = regionById(pin.id);
      if (span.isHiddenBonus && !save.reschenseeUnlocked) continue;
      const unlocked = save.unlockedRegions.includes(pin.id);
      const heist = MAIN_HEISTS.find((h) => h.regionId === pin.id);
      const heistDone = heist ? save.completedMainQuests.includes(heist.id) : false;
      const grade = heist ? save.bestHeistGrades[heist.id] : undefined;
      const hasTunnel = save.unlockedTunnels.includes(pin.id);
      const isCurrent = save.currentRegion === pin.id;
      const isSelected = focusedRegion === pin.id;

      const g = el('g', {
        class:
          'bz-st-pin' +
          (isSelected ? ' is-selected' : '') +
          (isCurrent ? ' is-current' : '') +
          (!unlocked ? ' is-locked' : '') +
          (span.isHiddenBonus ? ' is-bonus' : ''),
        role: 'button',
        tabindex: '0',
        'aria-label': `${pin.label} auf der Südtirol-Karte auswählen`
      });
      g.addEventListener('click', () => {
        this.selectedMapRegion = pin.id;
        this.openMap(save, 'map');
      });
      g.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          this.selectedMapRegion = pin.id;
          this.openMap(save, 'map');
        }
      });

      // Invisible generous touch hit area
      g.append(el('circle', { cx: pin.x, cy: pin.y, r: 17, fill: 'transparent' }));

      if (isSelected) {
        g.append(
          el('circle', {
            cx: pin.x,
            cy: pin.y,
            r: 13.5,
            fill: 'rgba(121, 255, 224, 0.14)',
            stroke: '#79ffe0',
            'stroke-width': 1.8
          })
        );
      }

      const fill = !unlocked
        ? '#263834'
        : heistDone
          ? '#2f8a5b'
          : span.isHiddenBonus
            ? '#2a6f94'
            : '#c78c28';
      const stroke = isCurrent ? '#fff2b0' : !unlocked ? '#6e877e' : '#ffe59c';
      g.append(
        el('circle', {
          cx: pin.x,
          cy: pin.y,
          r: 8.5,
          fill,
          stroke,
          'stroke-width': isCurrent ? 2.4 : 1.7,
          class: 'bz-st-pin-dot'
        })
      );

      const glyph = !unlocked ? '🔒' : heistDone ? '✓' : span.isHiddenBonus ? '☾' : '★';
      g.append(
        el(
          'text',
          {
            x: pin.x,
            y: pin.y + 3.5,
            'text-anchor': 'middle',
            fill: '#fff9e6',
            'font-size': !unlocked ? '8.5' : '10',
            'font-weight': '900',
            'pointer-events': 'none'
          },
          glyph
        )
      );

      // Tiny Buddel-Tunnel or Rang badge beside pin
      if (grade) {
        g.append(
          el('rect', {
            x: pin.x + 8,
            y: pin.y - 14,
            width: 15,
            height: 12,
            rx: 3,
            fill: grade === 'S' ? '#ffd966' : grade === 'A' ? '#79e5c2' : '#507285',
            stroke: '#10221c',
            'stroke-width': 1
          }),
          el(
            'text',
            {
              x: pin.x + 15.5,
              y: pin.y - 5,
              'text-anchor': 'middle',
              fill: '#141e19',
              'font-size': '8.5',
              'font-weight': '900'
            },
            grade
          )
        );
      } else if (hasTunnel && unlocked) {
        g.append(
          el('circle', { cx: pin.x + 10, cy: pin.y - 9, r: 5.5, fill: '#102a23', stroke: '#79e5c2', 'stroke-width': 1.1 }),
          el(
            'text',
            { x: pin.x + 10, y: pin.y - 6.3, 'text-anchor': 'middle', fill: '#a3ffe0', 'font-size': '7.5', 'font-weight': '900' },
            '⇄'
          )
        );
      }

      const lx = pin.x + pin.labelDx;
      const ly = pin.y + pin.labelDy;
      g.append(
        el('text', { x: lx, y: ly, 'text-anchor': pin.align, class: 'bz-st-pin-lbl' }, pin.label),
        el('text', { x: lx, y: ly + 10.5, 'text-anchor': pin.align, class: 'bz-st-pin-sub' }, pin.sublabel)
      );

      svg.append(g);
    }

    // Live animated player & Stoney beacon projected smoothly along South Tyrol!
    const playerGeo = worldXToSouthTyrolPoint(save.playerX);
    const playerLblX = Math.max(58, Math.min(ST_VIEW_W - 58, playerGeo.x));
    const playerLblY = playerGeo.y > ST_VIEW_H - 90 ? playerGeo.y - 13 : playerGeo.y + 20;
    const pGroup = el('g', { 'pointer-events': 'none' });
    pGroup.append(
      el('circle', { cx: playerGeo.x, cy: playerGeo.y, r: 9.5, class: 'bz-st-pulse' }),
      el('circle', {
        cx: playerGeo.x,
        cy: playerGeo.y,
        r: 6.2,
        fill: '#ffe47a',
        stroke: '#141c18',
        'stroke-width': 1.8
      }),
      el('circle', { cx: playerGeo.x + 7.5, cy: playerGeo.y + 3.5, r: 3.6, fill: '#79ffe0', stroke: '#0c201a', 'stroke-width': 1.2 }),
      el(
        'text',
        {
          x: playerLblX,
          y: playerLblY,
          'text-anchor': 'middle',
          fill: '#fff3ba',
          'font-size': '8.5',
          'font-weight': '900',
          'paint-order': 'stroke',
          stroke: '#0a1815',
          'stroke-width': '3'
        },
        '🦔 Igel & Stoney'
      )
    );
    svg.append(pGroup);

    // Ornate Alpine Compass Rose (top-left) + Vintage Südtirol Cartouche (bottom-left)
    const compassG = el('g', { transform: 'translate(44, 48)', 'pointer-events': 'none' });
    compassG.append(
      el('circle', { cx: 0, cy: 0, r: 17, fill: 'rgba(10, 26, 23, 0.78)', stroke: '#c9a66b', 'stroke-width': 1.2 }),
      el('polygon', { points: '0,-13 3,-2 -3,-2', fill: '#ffd875' }),
      el('polygon', { points: '0,13 3,2 -3,2', fill: '#7ea696' }),
      el('polygon', { points: '13,0 2,-3 2,3', fill: '#c9a66b' }),
      el('polygon', { points: '-13,0 -2,-3 -2,3', fill: '#c9a66b' }),
      el('text', { x: 0, y: -20, 'text-anchor': 'middle', fill: '#ffe39c', 'font-size': '8.5', 'font-weight': '900' }, 'N'),
      el('text', { x: 22, y: 3, 'text-anchor': 'middle', fill: '#b8d9c8', 'font-size': '8', 'font-weight': '800' }, 'O'),
      el('text', { x: -22, y: 3, 'text-anchor': 'middle', fill: '#b8d9c8', 'font-size': '8', 'font-weight': '800' }, 'W'),
      el('text', { x: 0, y: 26, 'text-anchor': 'middle', fill: '#b8d9c8', 'font-size': '8', 'font-weight': '800' }, 'S')
    );
    svg.append(compassG);

    const cartouche = el('g', { transform: 'translate(16, 366)', 'pointer-events': 'none' });
    cartouche.append(
      el('rect', { x: 0, y: 0, width: 176, height: 38, rx: 7, fill: 'rgba(9, 23, 20, 0.86)', stroke: '#c9a66b', 'stroke-width': 1.2 }),
      el('text', { x: 10, y: 15, fill: '#ffe39c', 'font-size': '10.5', 'font-weight': '900', 'letter-spacing': '0.08em' }, 'SÜDTIROL · ALTO ADIGE'),
      el('text', { x: 10, y: 29, fill: '#a6cbb8', 'font-size': '8.5', 'font-weight': '600' }, 'Beutezug-Atlas · Ost → West')
    );
    svg.append(cartouche);

    frame.append(svg);

    const legend = document.createElement('div');
    legend.className = 'bz-st-legend';
    legend.innerHTML =
      '<span>🦔 <b>Igel &amp; Stoney</b></span>' +
      '<span>★ Offener Coup · ✓ Erledigt</span>' +
      '<span>⇄ Buddel-Tunnel</span>' +
      '<span style="color:#79ffe0">┅ Vinschger Bahn</span>' +
      '<span style="color:#7fd4f7">〰 Etsch · Eisack · Rienz</span>';
    frame.append(legend);
    wrap.append(frame);

    // Selected Valley Inspector Card (reacts live to clicking any pin on the South Tyrol SVG!)
    const selSpan = regionById(focusedRegion);
    const selUnlocked = save.unlockedRegions.includes(focusedRegion);
    const selHeist = MAIN_HEISTS.find((h) => h.regionId === focusedRegion);
    const selDone = selHeist ? save.completedMainQuests.includes(selHeist.id) : false;
    const selGrade = selHeist ? save.bestHeistGrades[selHeist.id] : undefined;
    const selSideAll = SIDE_QUESTS.filter((q) => q.regionId === focusedRegion);
    const selSideDone = selSideAll.filter((q) => save.completedSideQuests.includes(q.id)).length;
    const selPostcard = POSTCARD_SPOTS.find((p) => p.regionId === focusedRegion);
    const selPostcardGot = selPostcard ? save.collectedPostcards.includes(selPostcard.id) : false;
    const selTunnelReady = selUnlocked && save.unlockedTunnels.includes(focusedRegion) && save.currentRegion !== focusedRegion;

    const inspector = document.createElement('div');
    inspector.className = 'bz-st-inspector';
    const copy = document.createElement('div');
    copy.className = 'bz-st-inspector-copy';
    const sign = document.createElement('span');
    sign.className = 'bz-st-inspector-sign';
    sign.textContent = selSpan.bilingualSign;
    const h4 = document.createElement('h4');
    h4.innerHTML =
      `${selSpan.name}` +
      (save.currentRegion === focusedRegion ? ' · 📍 Hier seid ihr' : '') +
      (selGrade ? `<span class="bz-grade-badge grade-${selGrade}">Rang ${selGrade}</span>` : '');
    const desc = document.createElement('p');
    desc.textContent = !selUnlocked
      ? `🔒 Noch gesperrt. Zuerst den Hauptcoup weiter östlich abschließen (${selSpan.subtitle}).`
      : `${selHeist ? (selDone ? `✓ Hauptcoup erledigt: ${selHeist.title}` : `★ Hauptcoup: ${selHeist.title}`) : selSpan.subtitle} · Nebenmissionen: ${selSideDone}/${selSideAll.length} · Postkarte: ${selPostcardGot ? '📸 ✓' : '📸 offen'}`;
    copy.append(sign, h4, desc);

    const actions = document.createElement('div');
    actions.className = 'bz-st-inspector-actions';
    if (selTunnelReady) {
      const goBtn = document.createElement('button');
      goBtn.type = 'button';
      goBtn.className = 'bz-btn primary';
      goBtn.textContent = '⇄ Tunnel-Schnellreise';
      goBtn.onclick = () => {
        this.closeModal();
        this.callbacks.onFastTravel(focusedRegion);
      };
      actions.append(goBtn);
    }
    if (selUnlocked && selHeist && !selDone) {
      const trBtn = document.createElement('button');
      trBtn.type = 'button';
      trBtn.className = 'bz-btn';
      trBtn.textContent = save.trackedQuestId === selHeist.id ? '● Ziel aktiv' : '🧭 Duft-GPS setzen';
      trBtn.onclick = () => {
        this.callbacks.onTrackQuest(selHeist.id);
        this.openMap(save, 'map');
      };
      actions.append(trBtn);
    } else if (selUnlocked && selHeist && selDone) {
      const rpBtn = document.createElement('button');
      rpBtn.type = 'button';
      rpBtn.className = 'bz-btn';
      rpBtn.textContent = '↻ Coup wiederholen';
      rpBtn.onclick = () => {
        this.closeModal();
        this.callbacks.onReplayHeist(selHeist.id);
      };
      actions.append(rpBtn);
    }
    inspector.append(copy, actions);
    wrap.append(inspector);

    return wrap;
  }

  public openHehlerShop(save: BeutezugSaveData, seller: 'stefan_rabe' | 'saul_goodman'): void {
    const title = seller === 'stefan_rabe' ? 'Stefan Rabe · Ankauf, Verkauf' : 'Sau’l Goodman · Anwalt & Handel';
    this.openModalFrame(`${title} (★ ${save.bankedGlitzer})`, (body) => {
      const intro = document.createElement('p');
      intro.textContent =
        seller === 'stefan_rabe'
          ? '„Was glänzt, nehme ich. Was du brauchst, habe ich. Fragen stellen wir beide keine.“'
          : '„Elon Maus zahlt eure Ausrüstung. Er weiß es noch nicht. Alles sau gut, Mann.“';
      body.append(intro);

      const grid = document.createElement('div');
      grid.className = 'bz-list-grid';
      for (const item of SHOP_ITEMS) {
        const owned =
          item.category === 'perk'
            ? save.perks.includes(item.id as DuoPerkId)
            : save.villaUpgrades.includes(item.id as VillaUpgradeId);
        const card = document.createElement('div');
        card.className = 'bz-item-card' + (owned ? ' done' : '');
        card.innerHTML = `<h4>${owned ? '✓' : '♦'} ${item.title} · ★ ${item.cost}</h4><p>${item.description}</p><p><em>${item.quote}</em></p>`;
        const buy = document.createElement('button');
        buy.type = 'button';
        buy.className = owned ? 'bz-btn' : 'bz-btn primary';
        buy.disabled = owned || save.bankedGlitzer < item.cost;
        buy.textContent = owned ? 'Freigeschaltet' : `Tauschen (★ ${item.cost})`;
        buy.onclick = () => {
          this.callbacks.onBuyUpgrade(item.id);
          this.openHehlerShop(save, seller);
        };
        card.append(buy);
        grid.append(card);
      }
      body.append(grid);
    });
  }

  public openFinaleSummary(save: BeutezugSaveData): void {
    const reschenBtn = document.createElement('button');
    reschenBtn.type = 'button';
    reschenBtn.className = 'bz-btn primary';
    reschenBtn.textContent = '⇄ Geheimer Reschensee (Buddel-Tunnel)';
    reschenBtn.onclick = () => {
      this.closeModal();
      this.callbacks.onFastTravel('reschensee');
    };

    const mapBtn = document.createElement('button');
    mapBtn.type = 'button';
    mapBtn.className = 'bz-btn';
    mapBtn.textContent = 'Südtirol-Karte';
    mapBtn.onclick = () => this.openMap(save);

    this.openModalFrame(
      'Mietfrei im Vinschgau · Villa Sonnenschein',
      (body) => {
        const hero = document.createElement('p');
        hero.textContent =
          'Sechs Täler, sechs Coups, kein Mietvertrag. Elon Maus’ Genehmigung ist geplatzt, und in Igel Pops Trockenmauer sind zwei Eingänge frei. Getrennte. Oben am Reschensee steht noch ein Kirchturm im Wasser. Stoney redet nicht gern darüber.';
        body.append(hero);
        if (save.kunoSexten && save.kunoPustertal) {
          const extra=document.createElement('p');
          extra.textContent='Sonderausgabe: zwei Wiesen, ein Bauschein. Belegt durch Kunos Kegelzettel und Gittis Tischbein.';
          body.append(extra);
        }

        const stats = document.createElement('div');
        stats.className = 'bz-list-grid';
        const sRanks = Object.values(save.bestHeistGrades).filter((g) => g === 'S').length;
        const cards = [
          ['★ Glitzerkram-Kasse', `★ ${save.bankedGlitzer} gebunkert`],
          ['⚡ Kabel-Sommelier', `${save.tastedStrains.length}/4 Sorten${save.sommelierMastered ? ' · alle' : ''}`],
          ['⌂ Villa Sonnenschein', `${save.villaUpgrades.length}/5 Luxus-Ausbauten`],
          ['? Südtirol-Nebenmissionen', `${save.completedSideQuests.length}/${SIDE_QUESTS.length} erledigt`],
          ['◆ Zufalls-Begegnungen', `${save.encountersCompleted} geschnappt · ${save.inspectedAds.length}/${RENTAL_ADS.length} Inserate`],
          ['🏆 Abgeschlossene Coups', `${save.completedMainQuests.length} Coups (${sRanks}× Rang S)`]
        ];
        for (const [k, v] of cards) {
          const card = document.createElement('div');
          card.className = 'bz-item-card done';
          card.innerHTML = `<h4>${k}</h4><p>${v}</p>`;
          stats.append(card);
        }
        body.append(stats);

        const epilogue = document.createElement('p');
        epilogue.innerHTML =
          '<b>Stoney:</b> „Null Euro Miete, Bruder. Ich hab zweimal nachgefragt. Kommst du noch mit an den <b>Reschensee</b>? Ist was Privates.“';
        body.append(epilogue);
      },
      [reschenBtn, mapBtn]
    );
  }

  /** Interactive Mini-Game #1: Rosi's „Ruhepuls unter Palmen“ breathing rhythm challenge. */
  public openRosiBreathingGame(onComplete: () => void): void {
    let stage = 0;
    let phase = 0.25;
    let dir = 1;
    let lastTs = performance.now();
    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.openModalFrame('Rosi Haselhoff · Puls unter zwanzig', (body) => {
      const hero = document.createElement('div');
      hero.className = 'bz-activity-hero';
      const pic = this.callbacks.resolvePortrait?.('Rosi Haselhoff');
      if (pic) {
        const img = document.createElement('img');
        img.src = pic;
        img.alt = 'Rosi Haselhoff';
        hero.append(img);
      }
      const heroCopy = document.createElement('div');
      heroCopy.style.display = 'grid';
      heroCopy.style.gap = '6px';
      const bpmBadge = document.createElement('span');
      bpmBadge.className = 'bz-bpm-badge';
      const rosiSay = document.createElement('p');
      rosiSay.style.margin = '0';
      const stoneySay = document.createElement('small');
      stoneySay.style.color = '#9beed1';
      heroCopy.append(bpmBadge, rosiSay, stoneySay);
      hero.append(heroCopy);
      body.append(hero);

      const track = document.createElement('div');
      track.className = 'bz-breath-track';
      const zone = document.createElement('div');
      zone.className = 'bz-breath-zone';
      const cursor = document.createElement('div');
      cursor.className = 'bz-breath-cursor';
      track.append(zone, cursor);
      body.append(track);

      const exhaleBtn = document.createElement('button');
      exhaleBtn.type = 'button';
      exhaleBtn.className = 'bz-btn primary';
      exhaleBtn.textContent = '🌬️ Langsam ausatmen (im goldenen Bereich tippen)';
      body.append(exhaleBtn);

      const decoyRow = document.createElement('div');
      decoyRow.className = 'bz-decoy-row';
      for (const decoy of ROSI_DECOYS) {
        const dBtn = document.createElement('button');
        dBtn.type = 'button';
        dBtn.className = 'bz-btn';
        dBtn.textContent = decoy.label;
        dBtn.onclick = () => {
          if (stage >= ROSI_BREATH_STEPS.length - 1) return;
          stage = Math.max(0, stage - 1);
          syncStep(decoy.scold);
        };
        decoyRow.append(dBtn);
      }
      body.append(decoyRow);

      const syncStep = (overrideLine?: string) => {
        const spec = ROSI_BREATH_STEPS[stage]!;
        const finished = stage >= ROSI_BREATH_STEPS.length - 1;
        bpmBadge.textContent = `♥ Puls: ${spec.bpm} / min (${stage}/3 Atemzüge)`;
        bpmBadge.classList.toggle('calm', finished || stage >= 2);
        rosiSay.textContent = overrideLine ?? spec.rosiLine;
        stoneySay.textContent = spec.stoneyLine;
        if (finished) {
          track.hidden = true;
          decoyRow.hidden = true;
          exhaleBtn.textContent = '✓ Tiefenentspannt · Belohnung abholen (+26 ★)';
        }
      };
      syncStep();

      let lastTapMs = 0;
      const triggerExhale = () => {
        const now = performance.now();
        if (now - lastTapMs < 140) return;
        lastTapMs = now;
        if (stage >= ROSI_BREATH_STEPS.length - 1) {
          this.closeModal();
          onComplete();
          return;
        }
        if (isInCalmBreathZone(phase)) {
          stage += 1;
          this.callbacks.onCalmBreath?.(stage - 1);
          syncStep();
        } else {
          rosiSay.textContent =
            'Rosi Haselhoff: „Zu früh. Wart, bis der Zeiger im Goldenen ist. Du hast Zeit. Das ist der ganze Trick.“';
        }
      };
      exhaleBtn.onpointerdown = (ev) => {
        ev.preventDefault();
        triggerExhale();
      };
      exhaleBtn.onclick = () => triggerExhale();

      const tick = (now: number) => {
        if (!this.modalOpen) return;
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;
        const speed = (reducedMotion ? 0.32 : 0.48) - stage * 0.05;
        phase += dir * speed * dt;
        if (phase >= 0.98) {
          phase = 0.98;
          dir = -1;
        } else if (phase <= 0.04) {
          phase = 0.04;
          dir = 1;
        }
        cursor.style.left = `${(phase * 100).toFixed(1)}%`;
        exhaleBtn.classList.toggle('in-zone', stage < ROSI_BREATH_STEPS.length - 1 && isInCalmBreathZone(phase));
        this.modalRafId = window.requestAnimationFrame(tick);
      };
      this.modalRafId = window.requestAnimationFrame(tick);
    });
  }

  /** Interactive Mini-Game #2: Kim Kuhdashian's 3-way Alm-Drama jury verdict. */
  public openKimJuryGame(onComplete: () => void): void {
    this.openModalFrame('Kim Kuhdashian · Die Glocken-Jury', (body) => {
      const hero = document.createElement('div');
      hero.className = 'bz-activity-hero';
      const pic = this.callbacks.resolvePortrait?.('Kim Kuhdashian');
      if (pic) {
        const img = document.createElement('img');
        img.src = pic;
        img.alt = 'Kim Kuhdashian';
        hero.append(img);
      }
      const prompt = document.createElement('p');
      prompt.style.margin = '0';
      prompt.textContent =
        '„Schau dir beide in Ruhe an. Und dann sag, dass es meine ist.“';
      hero.append(prompt);
      body.append(hero);

      const choices = document.createElement('div');
      choices.className = 'bz-choice-stack';
      const resultBox = document.createElement('div');
      resultBox.className = 'bz-item-card done';
      resultBox.hidden = true;

      for (const opt of KIM_ALM_JURY_OPTIONS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bz-btn bz-choice-btn';
        btn.innerHTML = `<span>${opt.label}</span><small>${opt.sublabel}</small>`;
        btn.onclick = () => {
          choices.hidden = true;
          resultBox.hidden = false;
          resultBox.replaceChildren();
          const h4 = document.createElement('h4');
          h4.textContent = opt.reactionWho;
          const p = document.createElement('p');
          p.textContent = opt.reactionText;
          const s = document.createElement('p');
          s.style.color = '#9beed1';
          s.textContent = opt.stoneyLine;
          const claim = document.createElement('button');
          claim.type = 'button';
          claim.className = 'bz-btn primary';
          claim.textContent = '★ Jury-Honorar einsacken (+24 ★)';
          claim.onclick = () => {
            this.closeModal();
            onComplete();
          };
          resultBox.append(h4, p, s, claim);
        };
        choices.append(btn);
      }
      body.append(choices, resultBox);
    });
  }

  /** A question with a few answers: which stone to leave on the Hohe Reisch, or how old an owl may be. */
  public openPick<T extends { label: string; sublabel: string }>(question: string, choices: readonly T[], onPick: (choice: T) => void): void {
    this.openModalFrame(question, (body, _head, closeBtn) => {
      closeBtn.textContent = 'Noch nicht';
      const stack = document.createElement('div');
      stack.className = 'bz-choice-stack';
      for (const c of choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bz-btn bz-choice-btn';
        const name = document.createElement('span'), small = document.createElement('small');
        name.textContent = c.label;
        small.textContent = c.sublabel;
        btn.append(name, small);
        btn.onclick = () => {
          this.closeModal();
          onPick(c);
        };
        stack.append(btn);
      }
      body.append(stack);
    });
  }

  /** Chiara's camera on the Seceda: whoever holds it decides what goes live. */
  public openSecedaPhoto(art: PhotoArt, onComplete: () => void): void {
    this.openModalFrame('📷 Nur ich und die Berge', (body, _head, closeBtn) => {
      this.stopLaneGame = mountPhotoGame(body, art, () => {
        this.closeModal();
        onComplete();
      });
      closeBtn.textContent = 'Zurück';
      // With the last picture out, every way back hands over the camera.
      closeBtn.onclick = () => {
        const done = body.querySelector<HTMLButtonElement>('.sp-done')!;
        if (done.hidden) this.closeModal();
        else done.click();
      };
    });
  }

  /** Interactive Mini-Game #4: Chiara Pfauragni #HiddenGem Livestream Sabotage parody! */
  public openPfauragniGame(onComplete: () => void): void {
    this.openModalFrame('Chiara Pfauragni · Live vom Kalterer See', (body) => {
      const liveBar = document.createElement('div');
      liveBar.className = 'bz-live-pill';
      liveBar.textContent = '🔴 LIVE · 4,2 Mio. Zuschauer · „Nur für euch“';
      body.append(liveBar);

      const hero = document.createElement('div');
      hero.className = 'bz-activity-hero';
      const pic = this.callbacks.resolvePortrait?.('Chiara Pfauragni');
      if (pic) {
        const img = document.createElement('img');
        img.src = pic;
        img.alt = 'Chiara Pfauragni';
        hero.append(img);
      }
      const prompt = document.createElement('p');
      prompt.style.margin = '0';
      prompt.textContent =
        '„Ich bin hier ganz allein. Mit euch vier Millionen. Den Standort habe ich unten verlinkt, und mit dem Code PFAU15 wird das Frühstück billiger. Es kostet dann neunundachtzig Euro.“';
      hero.append(prompt);
      body.append(hero);

      const chat = document.createElement('div');
      chat.className = 'bz-live-chat';
      chat.textContent = '💬 Chat: „Endlich was Ruhiges. Wir kommen mit dem Bus.“ · „Wo parkt man da?“';
      body.append(chat);

      const choices = document.createElement('div');
      choices.className = 'bz-choice-stack';
      const resultBox = document.createElement('div');
      resultBox.className = 'bz-item-card done';
      resultBox.hidden = true;

      for (const opt of PFAURAGNI_SABOTAGE_OPTIONS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bz-btn bz-choice-btn';
        btn.innerHTML = `<span>${opt.label}</span><small>${opt.sublabel}</small>`;
        btn.onclick = () => {
          liveBar.textContent = '⚫ Stream beendet · 0 Zuschauer · Standort gelöscht';
          chat.textContent = opt.chatSpam;
          choices.hidden = true;
          resultBox.hidden = false;
          resultBox.replaceChildren();
          const h4 = document.createElement('h4');
          h4.textContent = 'Chiara Pfauragni (offline)';
          const p = document.createElement('p');
          p.textContent = opt.chiaraMeltdown;
          const s = document.createElement('p');
          s.style.color = '#9beed1';
          s.textContent = opt.stoneyLine;
          const claim = document.createElement('button');
          claim.type = 'button';
          claim.className = 'bz-btn primary';
          claim.textContent = '📵 Goldenes Ringlicht einsacken (+30 ★)';
          claim.onclick = () => {
            this.closeModal();
            onComplete();
          };
          resultBox.append(h4, p, s, claim);
        };
        choices.append(btn);
      }
      body.append(choices, resultBox);
    });
  }

  /** Interactive Mini-Game #5: Armored ImmoMaus Vault Brass-Dial Safe Cracking! */
  public openSafeCrackGame(vaultLabel: string, rewardGlitzer: number, onComplete: () => void): void {
    const targets = [0.68, 0.34, 0.78] as const;
    let pin = 0;
    let cursor = 0.1;
    let dir = 1;
    let lastTs = performance.now();
    let lastTapMs = 0;
    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.openModalFrame(`🔐 Tresor knacken · ${vaultLabel}`, (body) => {
      const hero = document.createElement('div');
      hero.className = 'bz-activity-hero';
      const pic = this.callbacks.resolvePortrait?.('Stoney');
      if (pic) {
        const img = document.createElement('img');
        img.src = pic;
        img.alt = 'Stoney';
        hero.append(img);
      }
      const stoneyWhisper = document.createElement('p');
      stoneyWhisper.style.margin = '0';
      stoneyWhisper.textContent =
        'Stoney: „Ohr ans Blech. Wenn der Zeiger über dem goldenen Stift ist, einrasten. Dreimal.“';
      hero.append(stoneyWhisper);
      body.append(hero);

      const pinsRow = document.createElement('div');
      pinsRow.className = 'bz-vault-pins';
      const pinEls = [0, 1, 2].map(() => {
        const el = document.createElement('div');
        el.className = 'bz-vault-pin';
        el.textContent = '🔒';
        pinsRow.append(el);
        return el;
      });
      body.append(pinsRow);

      const track = document.createElement('div');
      track.className = 'bz-dial-track';
      const targetZone = document.createElement('div');
      targetZone.className = 'bz-dial-target';
      const needle = document.createElement('div');
      needle.className = 'bz-dial-needle';
      track.append(targetZone, needle);
      body.append(track);

      const lockBtn = document.createElement('button');
      lockBtn.type = 'button';
      lockBtn.className = 'bz-btn primary';
      lockBtn.textContent = '🔓 Stift 1/3 einrasten';
      body.append(lockBtn);

      const syncUi = () => {
        pinEls.forEach((el, idx) => {
          el.classList.toggle('unlocked', idx < pin);
          el.textContent = idx < pin ? '✓' : '🔒';
        });
        if (pin >= targets.length) {
          track.hidden = true;
          stoneyWhisper.textContent =
            'Stoney: „Offen. Hundertzwanzig Kilo Stahl, und dann drei Stifte.“';
          lockBtn.textContent = `💰 Tresor plündern (+${rewardGlitzer} ★)`;
        } else {
          targetZone.style.left = `${(targets[pin]! * 100).toFixed(1)}%`;
          lockBtn.textContent = `🔓 Stift ${pin + 1}/3 einrasten`;
        }
      };
      syncUi();

      const triggerLock = () => {
        const now = performance.now();
        if (now - lastTapMs < 140) return;
        lastTapMs = now;
        if (pin >= targets.length) {
          this.closeModal();
          onComplete();
          return;
        }
        if (isSafeDialInSweetSpot(cursor, targets[pin]!, 0.15)) {
          this.callbacks.onDialClick?.(pin);
          pin += 1;
          const lines = [
            'Stoney: „Einer sitzt. Nicht hudeln.“',
            'Stoney: „Zwei. Jetzt nicht niesen.“'
          ];
          if (pin < targets.length) stoneyWhisper.textContent = lines[pin - 1] ?? stoneyWhisper.textContent;
          syncUi();
        } else {
          stoneyWhisper.textContent =
            'Stoney: „Daneben. Wart, bis er wieder vorbeikommt. Er kommt immer wieder vorbei.“';
        }
      };
      lockBtn.onpointerdown = (ev) => {
        ev.preventDefault();
        triggerLock();
      };
      lockBtn.onclick = () => triggerLock();

      const tick = (now: number) => {
        if (!this.modalOpen) return;
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;
        if (pin < targets.length) {
          const spd = (reducedMotion ? 0.36 : 0.56) + pin * 0.1;
          cursor += dir * spd * dt;
          if (cursor >= 0.96) {
            cursor = 0.96;
            dir = -1;
          } else if (cursor <= 0.04) {
            cursor = 0.04;
            dir = 1;
          }
          needle.style.left = `${(cursor * 100).toFixed(1)}%`;
          lockBtn.classList.toggle('in-zone', isSafeDialInSweetSpot(cursor, targets[pin]!, 0.15));
        }
        this.modalRafId = window.requestAnimationFrame(tick);
      };
      this.modalRafId = window.requestAnimationFrame(tick);
    });
  }

  /** Interactive Full Card Game: Authentic 2v2 South Tyrolean „Kritisch-Watten“ at the Eisacktal Weinfass! */
  public openWattenGame(
    onWin: () => void,
    opts?: { rewardGlitzer?: number; isReplay?: boolean; targetScore?: number }
  ): void {
    const rewardGlitzer = opts?.rewardGlitzer ?? 32;
    const isReplay = opts?.isReplay ?? false;
    const match = new WattenMatch({ targetScore: opts?.targetScore ?? 7 });
    this.activeWattenMatch = match;
    let showRules = false;
    let rewardClaimed = false;

    const schedule = (fn: () => void, ms: number) => {
      if (this.wattenTimerId) window.clearTimeout(this.wattenTimerId);
      this.wattenTimerId = window.setTimeout(() => {
        this.wattenTimerId = 0;
        if (!this.modalOpen || this.activeWattenMatch !== match) return;
        fn();
      }, ms);
    };

    const renderCardTile = (
      card: WattenCard,
      interactive: boolean,
      winning: boolean,
      beatsTable: boolean,
      seatBadge?: string
    ): HTMLElement => {
      const tag = cardSpecialTag(card, match.schlag, match.trump);
      const el = document.createElement(interactive ? 'button' : 'div');
      if (interactive) (el as HTMLButtonElement).type = 'button';
      const isCrit = tag === 'MAX' || tag === 'WELI' || tag === 'SPITZ';
      const isStrong = isCrit || tag === 'RECHTER' || tag === 'LINKER';
      el.className =
        `bz-wt-card suit-${card.suit}` +
        (isCrit ? ' is-crit' : isStrong ? ' is-schlag' : tag === 'TRUMPF' ? ' is-trump' : '') +
        (winning ? ' is-winning' : '') +
        (interactive ? ' is-playable' : '') +
        (beatsTable ? ' beats-table' : '');

      const top = document.createElement('span');
      top.className = 'bz-wt-card-top';
      top.textContent = `${rankShortLabel(card.rank)}${suitIcon(card.suit)}`;

      const mid = document.createElement('span');
      mid.className = 'bz-wt-card-mid';
      mid.textContent = tag === 'MAX' ? '👑' : tag === 'WELI' ? '🔔' : tag === 'SPITZ' ? '🌰' : suitIcon(card.suit);

      const foot = document.createElement('span');
      foot.className = 'bz-wt-card-foot';
      foot.textContent =
        tag !== '' ? tag : rankFullLabel(card.rank);

      el.append(top, mid, foot);

      if (beatsTable) {
        const pip = document.createElement('em');
        pip.className = 'bz-wt-beat-pip';
        pip.textContent = '★ sticht';
        el.append(pip);
      }
      if (seatBadge) {
        const owner = document.createElement('span');
        owner.className = 'bz-wt-card-owner';
        owner.textContent = seatBadge;
        el.append(owner);
      }
      return el;
    };

    this.openModalFrame(
      isReplay ? '🃏 Südtiroler Watten · Revanche am Weinfass' : '🃏 Südtiroler Watten · Eisacktal Weinfass',
      (body) => {
        const root = document.createElement('div');
        root.className = 'bz-wt-root';
        body.append(root);

        const advanceAiIfNeeded = () => {
          if (match.phase === 'playing' && match.turnSeat !== 0) {
            schedule(() => {
              const res = match.stepAiTurn();
              if (res === 'bid') {
                this.callbacks.onWattenSound?.('knock');
              } else if (res === 'played') {
                this.callbacks.onWattenSound?.('slap');
                if (match.phase === 'trick_done') {
                  const ours = match.lastTrickWinner !== null && seatTeam(match.lastTrickWinner) === 'us';
                  this.callbacks.onWattenSound?.(ours ? 'win' : 'lose');
                }
              }
              render();
            }, 420);
          } else if (match.phase === 'trick_done') {
            schedule(() => {
              match.resolveTrick();
              render();
            }, 950);
          }
        };

        const render = () => {
          if (this.wattenTimerId) {
            window.clearTimeout(this.wattenTimerId);
            this.wattenTimerId = 0;
          }
          root.replaceChildren();

          // 1. Wirtshaus Scoreboard Bar
          const scorebar = document.createElement('div');
          scorebar.className = 'bz-wt-scorebar';
          const usBox = document.createElement('div');
          usBox.className = 'bz-wt-score-pill us' + (match.scoreUs >= match.targetScore - 2 ? ' gspannt' : '');
          usBox.innerHTML = `<span>🦔 Wir</span><strong>${match.scoreUs}/${match.targetScore}</strong>`;

          const infoBox = document.createElement('div');
          infoBox.className = 'bz-wt-round-meta';
          const callLine =
            match.schlag !== null && match.trump !== null
              ? `Schlag: <b>${rankFullLabel(match.schlag)}</b> · Trumpf: <b>${suitIcon(match.trump)} ${suitLabel(match.trump)}</b>`
              : match.schlag !== null
                ? `Schlag: <b>${rankFullLabel(match.schlag)}</b> · Trumpf offen`
                : `Runde ${match.roundNumber} · Ansage läuft`;
          infoBox.innerHTML = `<div>${callLine}</div><div class="bz-wt-meta-sub">${
            match.gspannt ? '<span class="bz-wt-gspannt-tag">⚡ GSPANNT</span> · ' : ''
          }Um <b>${match.stakes} Pkt.</b> · Stiche <b>${match.tricksUs}–${match.tricksThem}</b></div>`;

          const themBox = document.createElement('div');
          themBox.className = 'bz-wt-score-pill them' + (match.scoreThem >= match.targetScore - 2 ? ' gspannt' : '');
          themBox.innerHTML = `<span>🦡 Gegner</span><strong>${match.scoreThem}/${match.targetScore}</strong>`;
          scorebar.append(usBox, infoBox, themBox);
          root.append(scorebar);

          // 2. Wooden Weinfass Table (North=Stoney, West=Sepp, Center=Trick Barrel, East=Gitti)
          const table = document.createElement('div');
          table.className = 'bz-wt-table';

          const makeSeatChip = (seat: WattenSeat, cls: string) => {
            const meta = WATTEN_SEATS[seat]!;
            const box = document.createElement('div');
            box.className = `bz-wt-seat ${cls}` + (match.phase === 'playing' && match.turnSeat === seat ? ' is-turn' : '');
            const pic = this.callbacks.resolvePortrait?.(meta.portraitKey);
            if (pic) {
              const img = document.createElement('img');
              img.src = pic;
              img.alt = meta.name;
              box.append(img);
            }
            const info = document.createElement('div');
            info.className = 'bz-wt-seat-info';
            const title = document.createElement('strong');
            title.textContent = meta.shortName;
            const cardsLeft = document.createElement('small');
            cardsLeft.textContent = `🂠×${match.hands[seat].length}`;
            info.append(title, cardsLeft);
            box.append(info);
            if (seat === 2 && match.stoneyTell && match.phase !== 'choose_schlag' && match.phase !== 'choose_trump') {
              const tell = document.createElement('div');
              tell.className = 'bz-wt-tell-pill';
              tell.title = match.stoneyTell.meaning;
              tell.textContent = `${match.stoneyTell.icon} ${match.stoneyTell.tag === 'NIX' ? 'nichts' : `Deutet: ${match.stoneyTell.tag}`}`;
              box.append(tell);
            }
            return box;
          };

          const northRow = document.createElement('div');
          northRow.className = 'bz-wt-north';
          northRow.append(makeSeatChip(2, 'seat-north'));

          const midRow = document.createElement('div');
          midRow.className = 'bz-wt-mid';
          midRow.append(makeSeatChip(1, 'seat-west'));

          const barrel = document.createElement('div');
          barrel.className = 'bz-wt-barrel';
          const curWin = evaluateTrickWinner(match.trick, match.schlag, match.trump);
          if (match.trick.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'bz-wt-barrel-empty';
            empty.textContent =
              match.phase === 'choose_schlag'
                ? '🎯 Wähle deinen Schlag'
                : match.phase === 'choose_trump'
                  ? '🎨 Wähle deine Trumpffarbe'
                  : match.phase === 'playing' && match.turnSeat === 0
                    ? '🃏 Du bist dran'
                    : match.phase === 'round_done'
                      ? '🍺 Runde vorbei'
                      : match.phase === 'match_done'
                        ? match.matchWinnerTeam === 'us'
                          ? '🏆 Gewonnen'
                          : '🦡 Verloren'
                        : `${WATTEN_SEATS[match.turnSeat]!.shortName} überlegt…`;
            barrel.append(empty);
          } else {
            const trickGrid = document.createElement('div');
            trickGrid.className = 'bz-wt-trick-grid';
            for (const play of match.trick) {
              const isWin = curWin?.seat === play.seat;
              trickGrid.append(
                renderCardTile(play.card, false, isWin, false, WATTEN_SEATS[play.seat]!.shortName)
              );
            }
            barrel.append(trickGrid);
            if (match.phase === 'trick_done') {
              const nextTrickBtn = document.createElement('button');
              nextTrickBtn.type = 'button';
              nextTrickBtn.className = 'bz-wt-trick-skip';
              nextTrickBtn.textContent = `${match.lastTrickLabel} · Weiter ▸`;
              nextTrickBtn.onclick = () => {
                match.resolveTrick();
                render();
              };
              barrel.append(nextTrickBtn);
            }
          }

          midRow.append(barrel, makeSeatChip(3, 'seat-east'));
          table.append(northRow, midRow);
          root.append(table);

          // 3. Live Animal Banter Box (Südtiroler Wirtshaus-Schmäh!)
          const banterBox = document.createElement('div');
          banterBox.className = `bz-wt-banter tone-${match.banter.tone ?? 'normal'}`;
          const spkPic = this.callbacks.resolvePortrait?.(match.banter.speaker === 'Du' ? 'Ich' : match.banter.speaker);
          if (spkPic) {
            const img = document.createElement('img');
            img.src = spkPic;
            img.alt = match.banter.speaker;
            banterBox.append(img);
          }
          const banterCopy = document.createElement('div');
          banterCopy.innerHTML = `<strong>${match.banter.speaker}</strong><p>${match.banter.text}</p>`;
          banterBox.append(banterCopy);
          root.append(banterBox);

          // 4. Phase-Specific Decision Panels (Schlag / Trump / Enemy Bid / Round Done / Match Done)
          if (match.phase === 'choose_schlag') {
            const picker = document.createElement('div');
            picker.className = 'bz-wt-picker';
            const lbl = document.createElement('div');
            lbl.className = 'bz-wt-picker-label';
            lbl.textContent = '1️⃣ Sag den SCHLAG an. Alle Karten mit diesem Wert werden Linke, eine davon der Rechte:';
            const grid = document.createElement('div');
            grid.className = 'bz-wt-rank-grid';
            for (const rank of WATTEN_SCHLAG_RANKS) {
              const count = match.hands[0].filter((c) => c.rank === rank).length;
              const b = document.createElement('button');
              b.type = 'button';
              b.className = 'bz-btn' + (count > 0 ? ' primary' : '');
              b.textContent = count > 0 ? `${rankFullLabel(rank)} (★×${count})` : rankFullLabel(rank);
              b.onclick = () => {
                this.callbacks.onWattenSound?.('knock');
                match.chooseSchlag(rank);
                render();
              };
              grid.append(b);
            }
            picker.append(lbl, grid);
            root.append(picker);
          } else if (match.phase === 'choose_trump') {
            const picker = document.createElement('div');
            picker.className = 'bz-wt-picker';
            const lbl = document.createElement('div');
            lbl.className = 'bz-wt-picker-label';
            lbl.textContent = `2️⃣ Schlag ist ${rankFullLabel(match.schlag!)} – wähle deine TRUMPFFARBE:`;
            const grid = document.createElement('div');
            grid.className = 'bz-wt-suit-grid';
            for (const s of WATTEN_SUITS) {
              const count = match.hands[0].filter((c) => c.suit === s.id && c.rank !== 6).length;
              const hasRechter = match.hands[0].some((c) => c.suit === s.id && c.rank === match.schlag);
              const b = document.createElement('button');
              b.type = 'button';
              b.className = 'bz-btn' + (hasRechter || count >= 2 ? ' primary' : '');
              b.textContent = `${s.icon} ${s.label}${hasRechter ? ' ⚡Rechter!' : count > 0 ? ` (×${count})` : ''}`;
              b.onclick = () => {
                this.callbacks.onWattenSound?.('knock');
                match.chooseTrump(s.id);
                render();
              };
              grid.append(b);
            }
            picker.append(lbl, grid);
            root.append(picker);
          } else if (match.phase === 'enemy_bid') {
            const bidBox = document.createElement('div');
            bidBox.className = 'bz-wt-bid-banner';
            const nextStakes = Math.min(4, match.stakes + 1);
            const acceptBtn = document.createElement('button');
            acceptBtn.type = 'button';
            acceptBtn.className = 'bz-btn primary';
            acceptBtn.textContent = `✊ Mitgehen (um ${nextStakes} Pkt.)`;
            acceptBtn.onclick = () => {
              this.callbacks.onWattenSound?.('knock');
              match.respondToEnemyBid(true);
              render();
            };
            const foldBtn = document.createElement('button');
            foldBtn.type = 'button';
            foldBtn.className = 'bz-btn';
            foldBtn.textContent = `🏃 Gehen (Gegner +${match.stakes})`;
            foldBtn.onclick = () => {
              this.callbacks.onWattenSound?.('lose');
              match.respondToEnemyBid(false);
              render();
            };
            bidBox.append(acceptBtn, foldBtn);
            root.append(bidBox);
          } else if (match.phase === 'round_done') {
            const box = document.createElement('div');
            box.className = 'bz-item-card' + (match.roundWinnerTeam === 'us' ? ' done' : '');
            const p = document.createElement('p');
            p.textContent = match.roundResultSummary;
            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = 'bz-btn primary';
            nextBtn.textContent = '🃏 Nächste Runde ▸';
            nextBtn.onclick = () => {
              this.callbacks.onWattenSound?.('slap');
              match.startRound(false);
              render();
            };
            box.append(p, nextBtn);
            root.append(box);
          } else if (match.phase === 'match_done') {
            const box = document.createElement('div');
            box.className = 'bz-item-card' + (match.matchWinnerTeam === 'us' ? ' done' : '');
            const won = match.matchWinnerTeam === 'us';
            const p = document.createElement('p');
            p.textContent = won
              ? `Endstand ${match.scoreUs}:${match.scoreThem} für Igel und Stoney. ${match.roundResultSummary}`
              : `Endstand ${match.scoreUs}:${match.scoreThem} für Sepp und Gitti. ${match.roundResultSummary}`;
            const row = document.createElement('div');
            row.className = 'bz-wt-actions';
            if (won && !rewardClaimed) {
              const claimBtn = document.createElement('button');
              claimBtn.type = 'button';
              claimBtn.className = 'bz-btn primary';
              claimBtn.textContent = `🏆 Watten-Pott abräumen (+${rewardGlitzer} ★)`;
              claimBtn.onclick = () => {
                rewardClaimed = true;
                this.closeModal();
                onWin();
              };
              row.append(claimBtn);
            }
            const rematchBtn = document.createElement('button');
            rematchBtn.type = 'button';
            rematchBtn.className = won ? 'bz-btn' : 'bz-btn primary';
            rematchBtn.textContent = '🔄 Revanche am Weinfass';
            rematchBtn.onclick = () => {
              if (won && !rewardClaimed) {
                rewardClaimed = true;
                onWin();
              }
              this.openWattenGame(onWin, { rewardGlitzer: 12, isReplay: true, targetScore: opts?.targetScore ?? 7 });
            };
            row.append(rematchBtn);
            box.append(p, row);
            root.append(box);
          }

          // 5. Player's 5-Card Hand (always visible during active rounds so you can plan Schlag/Trumpf/Play!)
          if (match.phase !== 'round_done' && match.phase !== 'match_done') {
            const handWrap = document.createElement('div');
            handWrap.className = 'bz-wt-hand-wrap';
            const handLabel = document.createElement('div');
            handLabel.className = 'bz-wt-hand-label';
            handLabel.textContent =
              match.phase === 'playing' && match.turnSeat === 0
                ? 'Deine Karten. Tippe eine an, um sie auszuspielen:'
                : 'Deine Handkarten:';
            const handRow = document.createElement('div');
            handRow.className = 'bz-wt-hand';
            const canPlay = match.phase === 'playing' && match.turnSeat === 0;
            for (const card of match.hands[0]) {
              const beats =
                canPlay &&
                match.trick.length > 0 &&
                doesCardBeatCurrentTrick(card, match.trick, match.schlag, match.trump);
              const tile = renderCardTile(card, canPlay, false, beats);
              if (canPlay) {
                tile.onclick = () => {
                  this.callbacks.onWattenSound?.('slap');
                  match.playCard(0, card.id);
                  if (match.phase === 'trick_done') {
                    const ours = match.lastTrickWinner !== null && seatTeam(match.lastTrickWinner) === 'us';
                    this.callbacks.onWattenSound?.(ours ? 'win' : 'lose');
                  }
                  render();
                };
              }
              handRow.append(tile);
            }
            handWrap.append(handLabel, handRow);
            root.append(handWrap);
          }

          // 6. Tactical Buschenschank Bar (Bieten / Deuten / Kurzregeln)
          if (match.phase !== 'match_done') {
            const actions = document.createElement('div');
            actions.className = 'bz-wt-actions';

            const bidBtn = document.createElement('button');
            bidBtn.type = 'button';
            bidBtn.className = 'bz-btn';
            bidBtn.disabled = !match.canPlayerBid();
            bidBtn.textContent =
              match.stakes >= 4 ? '✊ Maximal-Einsatz (4)' : `✊ Bieten (um ${match.stakes + 1} Pkt.)`;
            bidBtn.onclick = () => {
              this.callbacks.onWattenSound?.('knock');
              const res = match.playerBid();
              if (res.folded) this.callbacks.onWattenSound?.('win');
              render();
            };

            const deutenBtn = document.createElement('button');
            deutenBtn.type = 'button';
            deutenBtn.className = 'bz-btn';
            deutenBtn.disabled = match.phase !== 'playing' || match.playerDeutedThisRound;
            deutenBtn.textContent = match.playerDeutedThisRound ? '😉 Gedeutet ✓' : '😉 Stoney deuten';
            deutenBtn.onclick = () => {
              match.playerDeuten();
              render();
            };

            const rulesBtn = document.createElement('button');
            rulesBtn.type = 'button';
            rulesBtn.className = 'bz-btn';
            rulesBtn.textContent = showRules ? '✕ Regeln aus' : '❓ Regeln';
            rulesBtn.onclick = () => {
              showRules = !showRules;
              render();
            };

            actions.append(bidBtn, deutenBtn, rulesBtn);
            root.append(actions);

            if (showRules) {
              const rules = document.createElement('div');
              rules.className = 'bz-wt-rules';
              rules.innerHTML =
                '<b>Südtiroler Kritisch-Watten (2 gegen 2, 33 Blatt):</b><br>' +
                '• <b>Stichfolge:</b> 👑 <b>Max</b> (♥️K) &gt; 🔔 <b>Weli</b> (🔔6) &gt; 🌰 <b>Spitz</b> (🌰7) &gt; ⚡ <b>Rechter</b> (Schlag+Trumpf) &gt; <b>Linke</b> (Schlag-Wert) &gt; <b>Trumpffarbe</b> &gt; angespielte Farbe.<br>' +
                '• <b>Kein Farbzwang!</b> 3 Stiche gewinnen die Runde (2 Pkt., mit <b>Bieten</b> bis 4 Pkt., ab 5 Pkt. = <b>⚡ Gspannt</b> um 3 Pkt.).<br>' +
                '• <b>Stoney-Deuten:</b> 👃 Nase = Max · 😉 Zwinkern = Weli · 👅 Schnalzen = Spitz · 🤨 Braue = Rechter.';
              root.append(rules);
            }
          }

          advanceAiIfNeeded();
        };

        render();
      }
    );
  }

  /** Interactive Mini-Game #7: Olympia 2026 Antholz Biathlon Target Range (5 Klappscheiben)! */
  public openBiathlonGame(onComplete: () => void): void {
    let hits = 0;
    let misses = 0;
    let cursor = 0.08;
    let dir = 1;
    let targetCenter = 0.11;
    let done = false;

    const targetCenters = [0.11, 0.305, 0.5, 0.695, 0.89] as const;

    this.openModalFrame('🎯 Antholz · Schießstand', (body) => {
      const hero = document.createElement('div');
      hero.className = 'bz-activity-hero';
      const pic = this.callbacks.resolvePortrait?.('Stoney');
      if (pic) {
        const img = document.createElement('img');
        img.src = pic;
        img.alt = 'Stoney';
        hero.append(img);
      }
      const comm = document.createElement('p');
      comm.style.margin = '0';
      comm.textContent =
        '🎙️ Stoney: „Willkommen in Antholz. Am Start: ein Igel. Er wirkt nicht, als hätte er trainiert.“';
      hero.append(comm);
      body.append(hero);

      const board = document.createElement('div');
      board.className = 'bz-biathlon-board';
      const discs = targetCenters.map((_, i) => {
        const d = document.createElement('div');
        d.className = 'bz-biathlon-disc' + (i === 0 ? ' is-active' : '');
        d.textContent = String(i + 1);
        board.append(d);
        return d;
      });
      const aim = document.createElement('div');
      aim.className = 'bz-biathlon-aim';
      board.append(aim);
      body.append(board);

      const fireBtn = document.createElement('button');
      fireBtn.type = 'button';
      fireBtn.className = 'bz-btn primary';
      fireBtn.textContent = '🌰 Zapfen werfen (Scheibe 1/5)';

      const statusLine = document.createElement('div');
      statusLine.className = 'bz-item-card';
      statusLine.textContent = 'Scheibe 1: abdrücken, wenn der Knopf golden wird.';

      const claimBtn = document.createElement('button');
      claimBtn.type = 'button';
      claimBtn.className = 'bz-btn primary';
      claimBtn.hidden = true;
      claimBtn.textContent = '🏅 Antholz-Gold abholen (+32 ★)';
      claimBtn.onclick = () => {
        this.closeModal();
        onComplete();
      };

      const isHitNow = () => Math.abs(cursor - targetCenter) <= 0.13;

      const shoot = () => {
        if (done) return;
        if (isHitNow()) {
          this.callbacks.onBiathlonHit?.(true);
          discs[hits]!.classList.remove('is-active');
          discs[hits]!.classList.add('is-hit');
          discs[hits]!.textContent = '✓';
          comm.textContent = BIATHLON_COMMENTARY[hits] ?? BIATHLON_COMMENTARY[BIATHLON_COMMENTARY.length - 1]!;
          hits += 1;
          if (hits >= 5) {
            done = true;
            fireBtn.hidden = true;
            statusLine.classList.add('done');
            statusLine.textContent =
              misses === 0
                ? '🏆 5 von 5, kein Fehler, keine Strafrunde.'
                : `🏅 5 von 5. Fehlschüsse: ${misses}. Stoney hat nur die Treffer gezählt.`;
            claimBtn.hidden = false;
            return;
          }
          targetCenter = targetCenters[hits]!;
          discs[hits]!.classList.add('is-active');
          fireBtn.textContent = `🌰 Zapfen werfen (Scheibe ${hits + 1}/5)`;
          statusLine.textContent = `Treffer ${hits} von 5. Weiter mit Scheibe ${hits + 1}.`;
        } else {
          misses += 1;
          this.callbacks.onBiathlonHit?.(false);
          statusLine.textContent = '✕ Daneben. Der Wind, sagt Stoney. Es geht kein Wind.';
        }
      };

      fireBtn.onpointerdown = (ev) => {
        ev.preventDefault();
        shoot();
      };
      fireBtn.onclick = (ev) => {
        if (ev.detail === 0) shoot();
      };

      body.append(fireBtn, statusLine, claimBtn);

      let lastTs = performance.now();
      const tick = (ts: number) => {
        if (!this.modalOpen || done) return;
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        const speed = 0.44 + hits * 0.055;
        cursor += dir * speed * dt;
        if (cursor >= 0.96) {
          cursor = 0.96;
          dir = -1;
        } else if (cursor <= 0.04) {
          cursor = 0.04;
          dir = 1;
        }
        aim.style.left = `${(cursor * 100).toFixed(1)}%`;
        fireBtn.classList.toggle('in-zone', isHitNow());
        this.modalRafId = window.requestAnimationFrame(tick);
      };
      this.modalRafId = window.requestAnimationFrame(tick);
    });
  }

  /** Interactive Mini-Game #3: Igel Pop's „Echt oder erfunden?“ Vinschgau nature trivia. */
  public openIgelPopTrivia(onComplete: () => void): void {
    let qIdx = 0;
    this.openModalFrame('Igel Pop · Echt oder erfunden?', (body) => {
      const hero = document.createElement('div');
      hero.className = 'bz-activity-hero';
      const pic = this.callbacks.resolvePortrait?.('Igel Pop');
      if (pic) {
        const img = document.createElement('img');
        img.src = pic;
        img.alt = 'Igel Pop';
        hero.append(img);
      }
      const intro = document.createElement('p');
      intro.style.margin = '0';
      intro.textContent =
        '„Bevor wir Nachbarn werden: zwei Fragen! Echt oder erfunden?“';
      hero.append(intro);
      body.append(hero);

      const card = document.createElement('div');
      card.className = 'bz-item-card';
      const qTitle = document.createElement('h4');
      const qText = document.createElement('p');
      const feedback = document.createElement('p');
      feedback.style.color = '#9beed1';
      feedback.hidden = true;

      const btnRow = document.createElement('div');
      btnRow.className = 'bz-decoy-row';
      const trueBtn = document.createElement('button');
      trueBtn.type = 'button';
      trueBtn.className = 'bz-btn primary';
      trueBtn.textContent = '✓ Echt!';
      const falseBtn = document.createElement('button');
      falseBtn.type = 'button';
      falseBtn.className = 'bz-btn';
      falseBtn.textContent = '✕ Erfunden!';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'bz-btn primary';
      nextBtn.hidden = true;

      const renderQuestion = () => {
        const q = IGEL_POP_TRIVIA[qIdx]!;
        qTitle.textContent = `Frage ${qIdx + 1}/${IGEL_POP_TRIVIA.length}`;
        qText.textContent = q.statement;
        feedback.hidden = true;
        btnRow.hidden = false;
        nextBtn.hidden = true;
      };

      const answer = (choice: boolean) => {
        const q = IGEL_POP_TRIVIA[qIdx]!;
        feedback.hidden = false;
        if (choice === q.isTrue) {
          feedback.textContent = `✓ ${q.rightFeedback}`;
          btnRow.hidden = true;
          nextBtn.hidden = false;
          nextBtn.textContent =
            qIdx + 1 < IGEL_POP_TRIVIA.length
              ? 'Nächste Frage ▸'
              : '★ Willkommens-Vorrat abholen (+32 ★)';
        } else {
          feedback.textContent = `✕ ${q.wrongFeedback}`;
        }
      };

      trueBtn.onclick = () => answer(true);
      falseBtn.onclick = () => answer(false);
      nextBtn.onclick = () => {
        if (qIdx + 1 < IGEL_POP_TRIVIA.length) {
          qIdx += 1;
          renderQuestion();
        } else {
          this.closeModal();
          onComplete();
        }
      };

      btnRow.append(trueBtn, falseBtn);
      card.append(qTitle, qText, btnRow, feedback, nextBtn);
      body.append(card);
      renderQuestion();
    });
  }

  public openTactics(
    options: { target: StoneyTarget; distance: number }[],
    cooldown: number,
    command: (target: StoneyTarget | null) => void,
    scout: () => void
  ): void {
    this.openModalFrame('Stoney · Aufträge', body => {
      const grid = document.createElement('div');
      grid.className = 'bz-tactics';
      const order = (label: string, detail: string, run: () => void, disabled = false) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'bz-btn';
        button.disabled = disabled;
        button.textContent = label;
        const sub = document.createElement('small');
        sub.textContent = detail;
        button.append(sub);
        button.onclick = () => { this.closeModal(); run(); };
        grid.append(button);
      };
      order('Spur zeigen', '12 Sek. zum Ziel', scout);
      order('Zurückrufen', 'Auftrag abbrechen', () => command(null));
      const effects = {
        distract: 'Wache ablenken', drop_loot: 'Beute abwerfen', crack_gate: 'Weg öffnen',
        chew_cable: 'Strom kappen', taste_vehicle: 'Kabel-Kick'
      };
      for (const { target, distance } of options) {
        const wait = cooldown > 0 && target.kind !== 'taste_vehicle';
        const detail = wait ? 'Bereit in ' + Math.ceil(cooldown) + ' s' : effects[target.kind];
        order(target.label, Math.ceil(distance / 24) + ' m · ' + detail, () => command(target), wait);
      }
      body.append(grid);
      const note = document.createElement('p');
      note.className = 'bz-tactics-note';
      note.textContent = options.some(o => o.target.kind === 'chew_cable' && o.target.id.startsWith('cb_') && !o.target.id.startsWith('cb_side_'))
        ? 'Leiser Coup · Kappe vor dem ersten Alarm den Strom und bring die Beute unentdeckt ins Versteck. Bonus +12 ★.'
        : options.length
        ? 'Die Zeit steht still, solange du wählst.'
        : 'Geh näher an ein Tor, eine Wache oder ein Fahrzeug, um Stoney loszuschicken.';
      body.append(note);
    });
  }

  public openPause(save: BeutezugSaveData): void {
    const buttons: HTMLElement[] = [];
    const mapBtn = document.createElement('button');
    mapBtn.type = 'button';
    mapBtn.className = 'bz-btn';
    mapBtn.textContent = 'Südtirol-Karte';
    mapBtn.onclick = () => this.openMap(save);

    const wattenBtn = document.createElement('button');
    wattenBtn.type = 'button';
    wattenBtn.className = 'bz-btn';
    wattenBtn.textContent = '🃏 Watten-Tisch';
    wattenBtn.onclick = () => {
      this.closeModal();
      this.callbacks.onStartWattenReplay?.();
    };

    const classicBtn = document.createElement('button');
    classicBtn.type = 'button';
    classicBtn.className = 'bz-btn';
    classicBtn.textContent = 'Jahr 1: Klassisch';
    classicBtn.onclick = () => {
      this.closeModal();
      this.callbacks.onSwitchToClassic();
    };

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'bz-btn';
    menuBtn.textContent = 'Hauptmenü';
    menuBtn.onclick = () => {
      this.closeModal();
      this.callbacks.onReturnToMenu();
    };
    buttons.push(mapBtn, wattenBtn, classicBtn, menuBtn);

    this.openModalFrame('Pause · IGEL & STONEY', (body) => {
      const moss = document.createElement('button');
      moss.type = 'button';
      moss.className = 'bz-btn';
      moss.textContent = 'Moos-Snooker · ' + (save.mossWins ? 'Bestwert ' + save.mossBest + ' P.' : 'Kugelasseln · +20 ★');
      moss.onclick = () => this.openLaneGame(save,'moss');
      const kegel = document.createElement('button');
      kegel.type = 'button';
      kegel.className = 'bz-btn';
      kegel.textContent = 'Waldkegeln · ' + (save.kegelWins ? 'Bestwert ' + save.kegelBest + ' Holz' : 'Ab 9 Holz · +20 ★');
      kegel.onclick = () => this.openLaneGame(save,'kegel');
      for (const clue of DUEL_CASES) {
        const play = clue.game==='moss' ? moss : kegel;
        if (!save[clue.flag] && save.unlockedRegions.includes(clue.region)) {
          play.textContent += ' · Spur mit „Gegen '+clue.name+'“';
        }
      }
      body.append(moss,kegel);
      const summary = document.createElement('p');
      summary.textContent = `Region: ${REGION_SPANS.find((r) => r.id === save.currentRegion)?.name ?? 'Südtirol'} · Hauptcoups: ${heistCount(save)} · Glitzerkram: ★ ${save.bankedGlitzer} · Kabel verkostet: ${save.tastedCables.length}`;
      body.append(summary);

      const controls = document.createElement('div');
      controls.className = 'bz-item-card';
      const head = document.createElement('h4');
      head.textContent = 'Steuerung';
      const list = document.createElement('dl');
      list.className = 'bz-controls';
      for (const [name, what] of [...(this.touchOverlay?.isEnabled() ? TOUCH_CONTROLS : KEY_CONTROLS),
        ['★ Sterne', 'Du wurdest gesehen. Ins Gebüsch, bis sie weg sind.'] as const]) {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.append(...withKeys(name));
        dd.append(...withKeys(what));
        list.append(dt, dd);
      }
      controls.append(head, list);
      body.append(controls);

      const radioBox = document.createElement('div');
      radioBox.className = 'bz-item-card';
      const activeStation = this.callbacks.getRadioStation();
      radioBox.innerHTML = `<h4>📻 Südtirol FM · ${activeStation.name}</h4><p>${activeStation.tagline} (Bei Hof-Alarm wechselt die Musik von selbst.)</p>`;
      const radioGrid = document.createElement('div');
      radioGrid.className = 'bz-radio-grid';
      for (const st of RADIO_STATIONS) {
        const sBtn = document.createElement('button');
        sBtn.type = 'button';
        sBtn.className = 'bz-btn' + (st.id === activeStation.id ? ' active-station' : '');
        sBtn.textContent = st.id === 'off' ? '🔇 Radio aus' : `📻 ${st.name.replace(/^Radio\s*/, '')}`;
        sBtn.onclick = () => {
          const picked = this.callbacks.onSelectRadio(st.id);
          this.showRadioToast(picked);
          this.openPause(save);
        };
        radioGrid.append(sBtn);
      }
      radioBox.append(radioGrid);
      body.append(radioBox);

      if (this.touchOverlay?.isEnabled()) {
        const touchBox = document.createElement('div');
        touchBox.className = 'bz-item-card';
        const overlay = this.touchOverlay;
        touchBox.innerHTML = '<h4>Touch-Steuerung</h4>';
        const grid = document.createElement('div');
        grid.className = 'bz-tactics';
        const toggle = (name: string, value: () => string, change: () => void) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'bz-btn';
          const render = () => { btn.textContent = name + ': ' + value(); };
          btn.onclick = () => { change(); render(); };
          render();
          grid.append(btn);
        };
        toggle('Stick-Seite', () => overlay.preferences.stickSide === 'left' ? 'Links' : 'Rechts',
          () => overlay.configure({ stickSide: overlay.preferences.stickSide === 'left' ? 'right' : 'left' }));
        toggle('Größe', () => overlay.preferences.large ? 'Groß' : 'Normal',
          () => overlay.configure({ large: !overlay.preferences.large }));
        toggle('Stick', () => overlay.preferences.stickMode === 'fixed' ? 'Fest' : 'Beweglich',
          () => overlay.configure({ stickMode: overlay.preferences.stickMode === 'fixed' ? 'floating' : 'fixed' }));
        if (typeof navigator.vibrate === 'function') {
          toggle('Vibration', () => overlay.preferences.vibration ? 'An' : 'Aus',
            () => overlay.configure({ vibration: !overlay.preferences.vibration }));
        }
        touchBox.append(grid);
        body.append(touchBox);
      }

      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'bz-btn';
      reset.textContent = 'Neuen Beutezug starten (Spielstand löschen)';
      let armed = false;
      reset.onclick = () => {
        if (!armed) {
          armed = true;
          reset.textContent = 'Wirklich von vorn in Sexten starten?';
          return;
        }
        this.closeModal();
        this.callbacks.onResetSave();
      };
      body.append(reset);
    }, buttons);
  }

  public destroy(): void {
    this.stopLaneGame?.();
    if (this.modalRafId) window.cancelAnimationFrame(this.modalRafId);
    if (this.wattenTimerId) window.clearTimeout(this.wattenTimerId);
    window.clearTimeout(this.bannerTimer);
    window.clearTimeout(this.radioToastTimer);
    window.clearTimeout(this.trophyToastTimer);
    this.root.remove();
  }
}
