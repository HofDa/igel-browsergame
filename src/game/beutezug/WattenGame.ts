/**
 * Authentic South Tyrolean „Kritisch-Watten“ (2 vs. 2, 33-card Salzburger/Tiroler deck with Weli).
 * Pure state machine (zero DOM / Phaser dependencies) for crisp UI animation and deterministic unit tests.
 *
 * Teams around the Eisacktal Buschenschank Weinfass:
 *   - Team „Wir“ (us):    Du (Igel, seat 0 / South) + Stoney (Steinmarder, seat 2 / North)
 *   - Team „Gegner“ (them): Sepp der Schlaudachs (seat 1 / West) + Gitti die Fuchs-Wirtin (seat 3 / East)
 */

export type WattenSuit = 'eichel' | 'laub' | 'herz' | 'schell';
export type WattenRank = 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
export type WattenSeat = 0 | 1 | 2 | 3; // 0=player, 1=sepp, 2=stoney, 3=gitti
export type WattenTeam = 'us' | 'them';

export interface WattenCard {
  id: string;
  suit: WattenSuit;
  rank: WattenRank;
}

export type WattenSpecialTag = 'MAX' | 'WELI' | 'SPITZ' | 'RECHTER' | 'LINKER' | 'TRUMPF' | '';

export interface WattenTrickPlay {
  seat: WattenSeat;
  card: WattenCard;
}

export interface WattenTell {
  icon: string;
  gesture: string;
  meaning: string;
  tag: WattenSpecialTag | 'NIX';
}

export interface WattenBanter {
  speaker: 'Du' | 'Stoney' | 'Sepp der Schlaudachs' | 'Gitti die Fuchs-Wirtin' | 'Weinfass';
  text: string;
  tone?: 'normal' | 'good' | 'bad' | 'bid';
}

export type WattenPhase =
  | 'choose_schlag'
  | 'choose_trump'
  | 'playing'
  | 'enemy_bid'
  | 'trick_done'
  | 'round_done'
  | 'match_done';

export const WATTEN_SEATS: readonly {
  seat: WattenSeat;
  name: string;
  shortName: string;
  portraitKey: string;
  team: WattenTeam;
}[] = [
  { seat: 0, name: 'Du (Igel)', shortName: 'Du', portraitKey: 'Ich', team: 'us' },
  { seat: 1, name: 'Sepp der Schlaudachs', shortName: 'Sepp', portraitKey: 'Sepp der Schlaudachs', team: 'them' },
  { seat: 2, name: 'Stoney', shortName: 'Stoney', portraitKey: 'Stoney', team: 'us' },
  { seat: 3, name: 'Gitti die Fuchs-Wirtin', shortName: 'Gitti', portraitKey: 'Gitti die Fuchs-Wirtin', team: 'them' }
];

export const WATTEN_SUITS: readonly { id: WattenSuit; label: string; icon: string }[] = [
  { id: 'eichel', label: 'Eichel', icon: '🌰' },
  { id: 'laub', label: 'Laub', icon: '🍃' },
  { id: 'herz', label: 'Herz', icon: '♥️' },
  { id: 'schell', label: 'Schell', icon: '🔔' }
];

export const WATTEN_SCHLAG_RANKS: readonly WattenRank[] = [14, 13, 12, 11, 10, 9, 8, 7];

export function seatTeam(seat: WattenSeat): WattenTeam {
  return seat === 0 || seat === 2 ? 'us' : 'them';
}

export function suitIcon(suit: WattenSuit): string {
  return WATTEN_SUITS.find((s) => s.id === suit)?.icon ?? '🃏';
}

export function suitLabel(suit: WattenSuit): string {
  return WATTEN_SUITS.find((s) => s.id === suit)?.label ?? suit;
}

export function rankShortLabel(rank: WattenRank): string {
  switch (rank) {
    case 6:
      return 'W';
    case 11:
      return 'U';
    case 12:
      return 'O';
    case 13:
      return 'K';
    case 14:
      return 'A';
    default:
      return String(rank);
  }
}

export function rankFullLabel(rank: WattenRank): string {
  switch (rank) {
    case 6:
      return 'Weli';
    case 7:
      return 'Siebener';
    case 8:
      return 'Achter';
    case 9:
      return 'Neuner';
    case 10:
      return 'Zehner';
    case 11:
      return 'Unter';
    case 12:
      return 'Ober';
    case 13:
      return 'König';
    case 14:
      return 'Sau';
  }
}

export function cardDisplayName(card: WattenCard): string {
  if (card.suit === 'herz' && card.rank === 13) return 'Max (♥️ König)';
  if (card.suit === 'schell' && card.rank === 6) return 'Weli (🔔 6)';
  if (card.suit === 'eichel' && card.rank === 7) return 'Spitz (🌰 7)';
  return `${suitIcon(card.suit)} ${suitLabel(card.suit)}-${rankFullLabel(card.rank)}`;
}

/** Creates the full 33-card South Tyrolean / Salzburger Watten deck (including the Schell-6 Weli). */
export function createWattenDeck(): WattenCard[] {
  const deck: WattenCard[] = [];
  const suits: readonly WattenSuit[] = ['eichel', 'laub', 'herz', 'schell'];
  const ranks: readonly WattenRank[] = [7, 8, 9, 10, 11, 12, 13, 14];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ id: `${suit}_${rank}`, suit, rank });
    }
  }
  deck.push({ id: 'schell_6', suit: 'schell', rank: 6 }); // The legendary South Tyrolean Weli!
  return deck;
}

export function cardSpecialTag(
  card: WattenCard,
  schlag: WattenRank | null,
  trump: WattenSuit | null
): WattenSpecialTag {
  if (card.suit === 'herz' && card.rank === 13) return 'MAX';
  if (card.suit === 'schell' && card.rank === 6) return 'WELI';
  if (card.suit === 'eichel' && card.rank === 7) return 'SPITZ';
  if (schlag !== null && trump !== null && card.suit === trump && card.rank === schlag) return 'RECHTER';
  if (schlag !== null && card.rank === schlag) return 'LINKER';
  if (trump !== null && card.suit === trump) return 'TRUMPF';
  return '';
}

/**
 * Evaluates a card's absolute trick power under South Tyrolean Kritisch-Watten rules:
 *   Max (700) > Weli (600) > Spitz (500) > Rechter (400) > Linker (300, first played wins ties)
 *   > Trumpf (200 + rank) > Lead normal suit (100 + rank) > Off-suit junk (0).
 */
export function evaluateCardPower(
  card: WattenCard,
  schlag: WattenRank | null,
  trump: WattenSuit | null,
  leadNormalSuit: WattenSuit | null
): number {
  const tag = cardSpecialTag(card, schlag, trump);
  if (tag === 'MAX') return 700;
  if (tag === 'WELI') return 600;
  if (tag === 'SPITZ') return 500;
  if (tag === 'RECHTER') return 400;
  if (tag === 'LINKER') return 300;
  if (tag === 'TRUMPF') return 200 + card.rank;
  if (leadNormalSuit !== null && card.suit === leadNormalSuit) return 100 + card.rank;
  return 0;
}

/** Returns the normal suit led by the first card of a trick, or null if a Kritischer/Schlag/Trumpf was led. */
export function trickLeadNormalSuit(
  trick: readonly WattenTrickPlay[],
  schlag: WattenRank | null,
  trump: WattenSuit | null
): WattenSuit | null {
  if (trick.length === 0) return null;
  const first = trick[0]!.card;
  const tag = cardSpecialTag(first, schlag, trump);
  return tag === '' ? first.suit : null;
}

/** Determines the currently winning play of a (partial or complete) trick. */
export function evaluateTrickWinner(
  trick: readonly WattenTrickPlay[],
  schlag: WattenRank | null,
  trump: WattenSuit | null
): WattenTrickPlay | null {
  if (trick.length === 0) return null;
  const leadSuit = trickLeadNormalSuit(trick, schlag, trump);
  let best = trick[0]!;
  let bestPower = evaluateCardPower(best.card, schlag, trump, leadSuit);
  for (let i = 1; i < trick.length; i++) {
    const play = trick[i]!;
    const p = evaluateCardPower(play.card, schlag, trump, leadSuit);
    // Strict > ensures that when two Linke (both power 300) collide, the FIRST one wins — authentic Watten!
    if (p > bestPower) {
      best = play;
      bestPower = p;
    }
  }
  return best;
}

export function doesCardBeatCurrentTrick(
  card: WattenCard,
  trick: readonly WattenTrickPlay[],
  schlag: WattenRank | null,
  trump: WattenSuit | null
): boolean {
  if (trick.length === 0) return false;
  const current = evaluateTrickWinner(trick, schlag, trump);
  if (!current) return true;
  const leadSuit = trickLeadNormalSuit(trick, schlag, trump);
  const myPower = evaluateCardPower(card, schlag, trump, leadSuit);
  const curPower = evaluateCardPower(current.card, schlag, trump, leadSuit);
  return myPower > curPower;
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length]!;
}

/** Computes Stoney's authentic South Tyrolean „Deuten“ (secret face signal) from his current hand. */
export function computeStoneyTell(
  hand: readonly WattenCard[],
  schlag: WattenRank | null,
  trump: WattenSuit | null
): WattenTell {
  const tags = hand.map((c) => cardSpecialTag(c, schlag, trump));
  if (tags.includes('MAX')) {
    return {
      icon: '👃',
      gesture: 'Stoney rümpft auffällig die Nase!',
      meaning: 'Deuten: Er hält den MAX (♥️ König) bereit!',
      tag: 'MAX'
    };
  }
  if (tags.includes('WELI')) {
    return {
      icon: '😉',
      gesture: 'Stoney zwinkert dir frech mit dem linken Auge zu!',
      meaning: 'Deuten: Er hat den WELI (🔔 6) auf der Pfote!',
      tag: 'WELI'
    };
  }
  if (tags.includes('SPITZ')) {
    return {
      icon: '👅',
      gesture: 'Stoney schnalzt leise mit der Zunge!',
      meaning: 'Deuten: Der SPITZ (🌰 7) wartet bei ihm!',
      tag: 'SPITZ'
    };
  }
  if (tags.includes('RECHTER')) {
    return {
      icon: '🤨',
      gesture: 'Stoney hebt stolz eine Augenbraue!',
      meaning: 'Deuten: Er hat den RECHTEN (Haube)!',
      tag: 'RECHTER'
    };
  }
  const trumpCount = tags.filter((t) => t === 'LINKER' || t === 'TRUMPF').length;
  if (trumpCount >= 2) {
    return {
      icon: '🐾',
      gesture: 'Stoney trommelt entspannt aufs Weinfass.',
      meaning: `Solides Blatt – er hat ${trumpCount} Schlag-/Trumpfkarten.`,
      tag: 'TRUMPF'
    };
  }
  return {
    icon: '💨',
    gesture: 'Stoney seufzt und lässt eine kleine Moschuswolke ziehen…',
    meaning: 'Dünnes Blatt bei Stoney – Bruder, heute liegt’s an dir!',
    tag: 'NIX'
  };
}

/** Evaluates raw hand strength (0..10+) for AI bidding and Schlag/Trumpf selection. */
export function scoreHandStrength(
  hand: readonly WattenCard[],
  schlag: WattenRank | null,
  trump: WattenSuit | null
): number {
  let score = 0;
  for (const c of hand) {
    const tag = cardSpecialTag(c, schlag, trump);
    if (tag === 'MAX') score += 3.2;
    else if (tag === 'WELI') score += 2.7;
    else if (tag === 'SPITZ') score += 2.3;
    else if (tag === 'RECHTER') score += 2.0;
    else if (tag === 'LINKER') score += 1.5;
    else if (tag === 'TRUMPF') score += 0.8 + (c.rank >= 13 ? 0.45 : 0);
    else if (c.rank === 14) score += 0.35;
  }
  return score;
}

/** Sorts a hand so Kritische, Rechter, Linke, Trümpfe, and high cards sit cleanly left-to-right. */
export function sortWattenHand(
  hand: readonly WattenCard[],
  schlag: WattenRank | null,
  trump: WattenSuit | null
): WattenCard[] {
  const suitOrder: Record<WattenSuit, number> = { herz: 0, schell: 1, eichel: 2, laub: 3 };
  return [...hand].sort((a, b) => {
    const pa = evaluateCardPower(a, schlag, trump, null);
    const pb = evaluateCardPower(b, schlag, trump, null);
    if (pa !== pb) return pb - pa;
    if (a.suit !== b.suit) return suitOrder[a.suit] - suitOrder[b.suit];
    return b.rank - a.rank;
  });
}

export class WattenMatch {
  public readonly targetScore: number;
  private readonly rng: () => number;

  public scoreUs = 0;
  public scoreThem = 0;
  public roundNumber = 0;
  public dealerSeat: WattenSeat = 3; // Round 1: Gitti deals -> Player (seat 0) announces Schlag first!
  public ansagerSeat: WattenSeat = 0;
  public turnSeat: WattenSeat = 0;
  public phase: WattenPhase = 'choose_schlag';

  public schlag: WattenRank | null = null;
  public trump: WattenSuit | null = null;
  public stakes = 2;
  public gspannt = false;
  public lastBidderTeam: WattenTeam | null = null;
  public pendingEnemyBidBy: WattenSeat | null = null;
  public enemyBidOfferedThisRound = false;

  public hands: [WattenCard[], WattenCard[], WattenCard[], WattenCard[]] = [[], [], [], []];
  public trick: WattenTrickPlay[] = [];
  public tricksUs = 0;
  public tricksThem = 0;
  public lastTrickWinner: WattenSeat | null = null;
  public lastTrickLabel = '';

  public stoneyTell: WattenTell | null = null;
  public playerDeutedThisRound = false;
  public playerSignaledTag: WattenSpecialTag | 'NIX' | null = null;

  public roundWinnerTeam: WattenTeam | null = null;
  public roundResultSummary = '';
  public matchWinnerTeam: WattenTeam | null = null;

  public banter: WattenBanter = {
    speaker: 'Gitti die Fuchs-Wirtin',
    text: 'Griaß enk am Weinfass! A flotte Partie Südtiroler Watten bis 7 Punkte – Karten auf’n Tisch!',
    tone: 'normal'
  };

  constructor(opts?: { targetScore?: number; rng?: () => number }) {
    this.targetScore = opts?.targetScore ?? 7;
    this.rng = opts?.rng ?? Math.random;
    this.startRound(true);
  }

  public startRound(isFirst = false): void {
    this.roundNumber += 1;
    if (!isFirst) {
      this.dealerSeat = (((this.dealerSeat + 1) % 4) as WattenSeat);
    }
    this.ansagerSeat = (((this.dealerSeat + 1) % 4) as WattenSeat);
    this.turnSeat = this.ansagerSeat;
    this.schlag = null;
    this.trump = null;
    this.gspannt = this.scoreUs >= this.targetScore - 2 || this.scoreThem >= this.targetScore - 2;
    this.stakes = this.gspannt ? 3 : 2;
    this.lastBidderTeam = null;
    this.pendingEnemyBidBy = null;
    this.enemyBidOfferedThisRound = false;
    this.trick = [];
    this.tricksUs = 0;
    this.tricksThem = 0;
    this.lastTrickWinner = null;
    this.lastTrickLabel = '';
    this.stoneyTell = null;
    this.playerDeutedThisRound = false;
    this.playerSignaledTag = null;
    this.roundWinnerTeam = null;
    this.roundResultSummary = '';

    // Fisher-Yates shuffle the 33-card deck and deal 5 cards to each of the 4 animals
    const deck = createWattenDeck();
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = deck[i]!;
      deck[i] = deck[j]!;
      deck[j] = tmp;
    }
    this.hands = [
      sortWattenHand(deck.slice(0, 5), null, null),
      deck.slice(5, 10),
      deck.slice(10, 15),
      deck.slice(15, 20)
    ];

    // Kick off Schlag & Trumpf declaration based on who is Ansager and Dealer!
    if (this.ansagerSeat === 0) {
      this.phase = 'choose_schlag';
      this.banter = {
        speaker: 'Gitti die Fuchs-Wirtin',
        text: this.gspannt
          ? '⚡ GSPANNT! Es geht um 3 Punkte! Igel, du bist dran – sag dein Schlag an!'
          : isFirst
            ? 'Griaß enk am Weinfass! I hab austeilt – Igel, sag dein Schlag an! (Tipp: Nimm a Zahl, die du selbst hast!)'
            : 'Frische Blattln! Igel, welchen Schlag sagst du an?',
        tone: this.gspannt ? 'bid' : 'normal'
      };
    } else {
      // AI Ansager picks Schlag immediately!
      const chosenSchlag = this.pickAiSchlag(this.ansagerSeat);
      this.schlag = chosenSchlag;
      const ansagerName = WATTEN_SEATS[this.ansagerSeat]!.name;
      if (this.dealerSeat === 0) {
        this.phase = 'choose_trump';
        this.banter = {
          speaker: ansagerName as WattenBanter['speaker'],
          text: `„I sag in ${rankFullLabel(chosenSchlag)} als Schlag an! Passt schun – Igel, welche Farbe machst du Trumpf?“`,
          tone: 'normal'
        };
      } else {
        // AI Dealer picks Trumpf immediately too -> jump straight into playing!
        const chosenTrump = this.pickAiTrump(this.dealerSeat, chosenSchlag);
        this.trump = chosenTrump;
        this.beginPlayPhase(
          `${WATTEN_SEATS[this.ansagerSeat]!.shortName} sagt ${rankFullLabel(chosenSchlag)} an · ${WATTEN_SEATS[this.dealerSeat]!.shortName} macht ${suitIcon(chosenTrump)} ${suitLabel(chosenTrump)} Trumpf!`
        );
      }
    }
  }

  /** Player selects Schlag when `phase === 'choose_schlag'`. */
  public chooseSchlag(rank: WattenRank): boolean {
    if (this.phase !== 'choose_schlag' || rank === 6) return false;
    this.schlag = rank;
    // Dealer (Gitti, seat 3) responds with Trumpf!
    const dealerTrump = this.pickAiTrump(this.dealerSeat, rank);
    this.trump = dealerTrump;
    const quips = [
      `„${rankFullLabel(rank)} also? Mutig, Stachelkugel! Dann mach i ${suitIcon(dealerTrump)} ${suitLabel(dealerTrump)} Trumpf – schau ma mal!“`,
      `„Ah, ${rankFullLabel(rank)}! Na guat, dann wird ${suitIcon(dealerTrump)} ${suitLabel(dealerTrump)} Trumpf. Sepp, mach dich bereit!“`,
      `„${rankFullLabel(rank)}?! Des riecht nach Falle – i kontere mit ${suitIcon(dealerTrump)} ${suitLabel(dealerTrump)} als Trumpf!“`
    ];
    this.beginPlayPhase(pick(quips, this.rng), 'Gitti die Fuchs-Wirtin');
    return true;
  }

  /** Player selects Trumpf suit when `phase === 'choose_trump'`. */
  public chooseTrump(suit: WattenSuit): boolean {
    if (this.phase !== 'choose_trump') return false;
    this.trump = suit;
    const quips = [
      `„${suitIcon(suit)} ${suitLabel(suit)} Trumpf! Passt schun, Bruder – schau auf mein Gesicht, i deut dir was i hab!“`,
      `„Sauber, ${suitIcon(suit)} ${suitLabel(suit)}! Sepp schaut schon ganz sauer drein, haha!“`
    ];
    this.beginPlayPhase(pick(quips, this.rng), 'Stoney');
    return true;
  }

  private beginPlayPhase(text: string, speaker: WattenBanter['speaker'] = 'Weinfass'): void {
    this.phase = 'playing';
    this.turnSeat = this.ansagerSeat;
    this.hands[0] = sortWattenHand(this.hands[0], this.schlag, this.trump);
    this.stoneyTell = computeStoneyTell(this.hands[2], this.schlag, this.trump);
    this.banter = { speaker, text, tone: this.gspannt ? 'bid' : 'normal' };
  }

  /** Player secretly signals their strongest card to Stoney (once per round). */
  public playerDeuten(): WattenBanter | null {
    if (this.phase !== 'playing' || this.playerDeutedThisRound) return null;
    this.playerDeutedThisRound = true;
    const sorted = sortWattenHand(this.hands[0], this.schlag, this.trump);
    const best = sorted[0];
    const tag = best ? cardSpecialTag(best, this.schlag, this.trump) : '';
    this.playerSignaledTag = tag || 'NIX';

    if (tag === 'MAX' || tag === 'WELI' || tag === 'SPITZ' || tag === 'RECHTER') {
      const label =
        tag === 'MAX'
          ? 'den Maxl'
          : tag === 'WELI'
            ? 'den Weli'
            : tag === 'SPITZ'
              ? 'den Spitz'
              : 'den Rechten';
      this.banter = {
        speaker: 'Stoney',
        text: `😉 „Verstanden, Bruder – du hast ${label}! Gitti, schau nit so skeptisch, i hab bloß a Fliege im Aug!“`,
        tone: 'good'
      };
    } else if (tag === 'LINKER' || tag === 'TRUMPF') {
      this.banter = {
        speaker: 'Stoney',
        text: '🐾 „Alles klar, du hältst paar Trümpfe – i lock dem Dachs seine dicken Karten raus!“',
        tone: 'good'
      };
    } else {
      this.banter = {
        speaker: 'Gitti die Fuchs-Wirtin',
        text: '🦊 „Haha, was rümpfsch denn so nervös, Igel? Hast wohl bloß Spatzen auf der Hand!“',
        tone: 'bad'
      };
    }
    return this.banter;
  }

  /** Whether the player is allowed to raise the stakes („Bieten / Ausschaffen“) right now. */
  public canPlayerBid(): boolean {
    return this.phase === 'playing' && this.stakes < 4 && this.lastBidderTeam !== 'us';
  }

  /** Player knocks on the wine barrel to raise the round stakes by +1! */
  public playerBid(): { accepted: boolean; folded: boolean } {
    if (!this.canPlayerBid()) return { accepted: false, folded: false };
    const nextStakes = Math.min(4, this.stakes + 1);
    const enemyStrength =
      scoreHandStrength(this.hands[1], this.schlag, this.trump) +
      scoreHandStrength(this.hands[3], this.schlag, this.trump) +
      this.tricksThem * 2.2 -
      this.tricksUs * 1.4;

    // Opponents accept if they have decent strength or are gspannt (forced pride!) or Gitti feels feisty
    const acceptThreshold = nextStakes >= 4 ? 7.6 : 5.4;
    const forcedByGspannt = this.scoreThem >= this.targetScore - 2 && this.tricksThem >= 1;
    const accept = forcedByGspannt || enemyStrength >= acceptThreshold || this.rng() < 0.22;

    if (accept) {
      this.stakes = nextStakes;
      this.lastBidderTeam = 'us';
      this.banter = {
        speaker: 'Sepp der Schlaudachs',
        text: pick(
          [
            `✊ *KLOPF!* „Um ${nextStakes}?! Mia gehn mit, Stachelkugel! Vor am Igel und am stinkenden Marder renn i nit davon!“`,
            `✊ *KLOPF!* „Gitti, halt mein Vernatsch – um ${nextStakes} spiel ma! Jetzt wird ausgschmiert!“`
          ],
          this.rng
        ),
        tone: 'bid'
      };
      return { accepted: true, folded: false };
    }

    // Opponents fold! We immediately collect the pre-raise stakes!
    const wonPoints = this.stakes;
    this.banter = {
      speaker: 'Gitti die Fuchs-Wirtin',
      text: pick(
        [
          `🏃 „Naa, um ${nextStakes} is ma zu heiß – Sepp, mia gehn! Nehmts eure ${wonPoints} Punkte, ihr Schlitzohren!“`,
          `🏃 „Des riecht nach Max und Weli… mia gehn! Vergelt’s Gott, aber um ${nextStakes} zahl i nit drauf!“`
        ],
        this.rng
      ),
      tone: 'good'
    };
    this.concludeRound('us', `Gegner sind gegangen! Ihr kassiert sauber +${wonPoints} Punkte durch freches Bieten.`);
    return { accepted: false, folded: true };
  }

  /** Player responds to Sepp & Gitti's bid (`accept = true` raises stakes; `false` folds cleanly). */
  public respondToEnemyBid(accept: boolean): void {
    if (this.phase !== 'enemy_bid') return;
    if (accept) {
      this.stakes = Math.min(4, this.stakes + 1);
      this.lastBidderTeam = 'them';
      this.pendingEnemyBidBy = null;
      this.phase = 'playing';
      this.banter = {
        speaker: 'Stoney',
        text: pick(
          [
            `🔥 „Um ${this.stakes}? Mia gehn mit! Lei lasn, Bruder – jetzt zeig ma ihnen, wo der Bartl den Most holt!“`,
            `🔥 „Gebongt, um ${this.stakes}! Gitti blöfft doch bloß – mach ma sie platt!“`
          ],
          this.rng
        ),
        tone: 'bid'
      };
    } else {
      const lostPoints = this.stakes;
      this.pendingEnemyBidBy = null;
      this.banter = {
        speaker: 'Stoney',
        text: `🏃 „Kluger Rückzug, Bruder! Lieber ${lostPoints} hergeben als um ${this.stakes + 1} baden gehen. Nächste Runde pack ma sie!“`,
        tone: 'bad'
      };
      this.concludeRound('them', `Ihr seid gegangen – Sepp & Gitti kassieren +${lostPoints} Punkte.`);
    }
  }

  /** Plays a card from the active seat's hand. */
  public playCard(seat: WattenSeat, cardId: string): boolean {
    if (this.phase !== 'playing' || seat !== this.turnSeat) return false;
    const hand = this.hands[seat];
    const idx = hand.findIndex((c) => c.id === cardId);
    if (idx < 0) return false;
    const [card] = hand.splice(idx, 1);
    if (!card) return false;

    this.trick.push({ seat, card });
    this.updatePlayBanter(seat, card);

    if (this.trick.length === 4) {
      const win = evaluateTrickWinner(this.trick, this.schlag, this.trump)!;
      this.lastTrickWinner = win.seat;
      const winTeam = seatTeam(win.seat);
      if (winTeam === 'us') this.tricksUs += 1;
      else this.tricksThem += 1;
      this.lastTrickLabel = `${WATTEN_SEATS[win.seat]!.shortName} sticht mit ${cardDisplayName(win.card)}!`;
      this.phase = 'trick_done';
      this.banter = this.trickWinBanter(win.seat, win.card);
    } else {
      this.turnSeat = (((this.turnSeat + 1) % 4) as WattenSeat);
    }
    return true;
  }

  /** Advances one AI turn (may trigger an enemy bid, or slap down the AI's chosen card). */
  public stepAiTurn(): 'bid' | 'played' | 'noop' {
    if (this.phase !== 'playing' || this.turnSeat === 0) return 'noop';
    const seat = this.turnSeat;

    // Maybe Sepp or Gitti boldly knocks on the barrel to raise the stakes!
    if (
      seatTeam(seat) === 'them' &&
      !this.enemyBidOfferedThisRound &&
      this.stakes < 4 &&
      this.lastBidderTeam !== 'them' &&
      this.trick.length === 0 &&
      (this.tricksUs + this.tricksThem >= 1 || this.rng() < 0.25)
    ) {
      const enemyPower =
        scoreHandStrength(this.hands[1], this.schlag, this.trump) +
        scoreHandStrength(this.hands[3], this.schlag, this.trump) +
        this.tricksThem * 2.5 -
        this.tricksUs * 1.6;
      const cheekyBluff = seat === 3 && this.tricksUs < 2 && this.rng() < 0.16;
      if (enemyPower >= 7.2 || cheekyBluff) {
        this.enemyBidOfferedThisRound = true;
        this.pendingEnemyBidBy = seat;
        this.phase = 'enemy_bid';
        const nextVal = Math.min(4, this.stakes + 1);
        this.banter = {
          speaker: WATTEN_SEATS[seat]!.name as WattenBanter['speaker'],
          text:
            seat === 3
              ? `✊ *KLOPF!* „Ausschaffen um ${nextVal}, Igel! Traust di mitzugehen oder gehsch lieber Kastanien sammeln?“`
              : `✊ *KLOPF!* „I biet um ${nextVal}! Entweder ihr gehts mit oder ihr räumts des Weinfass!“`,
          tone: 'bid'
        };
        return 'bid';
      }
    }

    const card = this.chooseAiCard(seat);
    if (!card) return 'noop';
    this.playCard(seat, card.id);
    return 'played';
  }

  /** Clears a finished trick and either starts the next trick or concludes the round (first to 3 tricks). */
  public resolveTrick(): 'next_trick' | 'round_done' | 'match_done' {
    if (this.phase !== 'trick_done') return 'next_trick';
    const winner = this.lastTrickWinner ?? 0;
    this.trick = [];

    if (this.tricksUs >= 3) {
      return this.concludeRound('us', `Starker Stich! Ihr holt ${this.tricksUs}:${this.tricksThem} Stiche (+${this.stakes} Punkte)!`);
    }
    if (this.tricksThem >= 3) {
      return this.concludeRound('them', `Sepp & Gitti holen ${this.tricksThem}:${this.tricksUs} Stiche (+${this.stakes} Punkte).`);
    }

    this.turnSeat = winner;
    this.phase = 'playing';
    this.stoneyTell = computeStoneyTell(this.hands[2], this.schlag, this.trump);
    return 'next_trick';
  }

  private concludeRound(winner: WattenTeam, summary: string): 'round_done' | 'match_done' {
    this.roundWinnerTeam = winner;
    this.roundResultSummary = summary;
    if (winner === 'us') this.scoreUs += this.stakes;
    else this.scoreThem += this.stakes;

    if (this.scoreUs >= this.targetScore) {
      this.matchWinnerTeam = 'us';
      this.phase = 'match_done';
      this.banter = {
        speaker: 'Stoney',
        text: `🏆 „GWONNEN (${this.scoreUs}:${this.scoreThem})!! A richtige Gaudi, Bruder! Sepp schaut drein wie a begossener Dachs – her mit dem Glitzer-Pott!“`,
        tone: 'good'
      };
      return 'match_done';
    } else if (this.scoreThem >= this.targetScore) {
      this.matchWinnerTeam = 'them';
      this.phase = 'match_done';
      this.banter = {
        speaker: 'Sepp der Schlaudachs',
        text: `🦡 „${this.scoreThem}:${this.scoreUs} – ausgschmiert, ihr zwoa! Aber koa Sorg, a echte Revanche am Weinfass geht immer!“`,
        tone: 'bad'
      };
      return 'match_done';
    } else {
      this.phase = 'round_done';
      return 'round_done';
    }
  }

  private pickAiSchlag(seat: WattenSeat): WattenRank {
    const hand = this.hands[seat];
    const counts = new Map<WattenRank, number>();
    for (const c of hand) {
      if (c.rank === 6) continue;
      // Don't waste Schlag on a rank you only hold as a Kritischer if you have another pair/card
      const isCrit = (c.suit === 'herz' && c.rank === 13) || (c.suit === 'eichel' && c.rank === 7);
      const weight = isCrit ? 0.4 : 1.0 + c.rank * 0.02;
      counts.set(c.rank, (counts.get(c.rank) ?? 0) + weight);
    }
    let bestRank: WattenRank = 12;
    let bestWeight = -1;
    for (const [r, w] of counts.entries()) {
      if (w > bestWeight) {
        bestWeight = w;
        bestRank = r;
      }
    }
    return bestRank;
  }

  private pickAiTrump(seat: WattenSeat, schlag: WattenRank): WattenSuit {
    const hand = this.hands[seat];
    const scores: Record<WattenSuit, number> = { eichel: 0, laub: 0, herz: 0, schell: 0 };
    for (const c of hand) {
      if (c.rank === 6) continue;
      const isCrit = (c.suit === 'herz' && c.rank === 13) || (c.suit === 'eichel' && c.rank === 7);
      if (isCrit) continue;
      scores[c.suit] += 1.0 + (c.rank === schlag ? 2.1 : c.rank * 0.03);
    }
    let bestSuit: WattenSuit = 'herz';
    let bestScore = -1;
    for (const s of ['eichel', 'laub', 'herz', 'schell'] as const) {
      if (scores[s] > bestScore) {
        bestScore = scores[s];
        bestSuit = s;
      }
    }
    return bestSuit;
  }

  private chooseAiCard(seat: WattenSeat): WattenCard | null {
    const hand = this.hands[seat];
    if (hand.length === 0) return null;
    const team = seatTeam(seat);
    const leadSuit = trickLeadNormalSuit(this.trick, this.schlag, this.trump);
    const ranked = hand
      .map((c) => ({ card: c, power: evaluateCardPower(c, this.schlag, this.trump, leadSuit) }))
      .sort((a, b) => a.power - b.power);

    // Leading a fresh trick
    if (this.trick.length === 0) {
      const myTricks = team === 'us' ? this.tricksUs : this.tricksThem;
      // If on match point for the round (2 tricks), slam down our strongest card to clinch!
      if (myTricks === 2 && ranked[ranked.length - 1]!.power >= 400) {
        return ranked[ranked.length - 1]!.card;
      }
      // If Stoney knows Player signaled Max/Weli, play a medium/low bait card so Player cleans up
      if (seat === 2 && (this.playerSignaledTag === 'MAX' || this.playerSignaledTag === 'WELI') && ranked.length > 1) {
        return ranked[0]!.card;
      }
      // Otherwise lead a solid mid-high card (prefer a normal Ace/King or Trumpf rather than blindly dumping Max)
      const nonCrit = ranked.filter((r) => r.power < 500);
      if (nonCrit.length > 0) {
        return nonCrit[nonCrit.length - 1]!.card;
      }
      return ranked[0]!.card;
    }

    const curWinner = evaluateTrickWinner(this.trick, this.schlag, this.trump)!;
    const curPower = evaluateCardPower(curWinner.card, this.schlag, this.trump, leadSuit);
    const partnerWinning = seatTeam(curWinner.seat) === team;

    // If partner is winning and either we're last to act OR partner played a strong card (>= Rechter/Trumpf), throw cheapest junk!
    if (partnerWinning && (this.trick.length === 3 || curPower >= 300)) {
      return ranked[0]!.card;
    }

    // Try to win with the CHEAPEST card that beats the current winner
    const beaters = ranked.filter((r) => r.power > curPower);
    if (beaters.length > 0) {
      // If partner is weakly winning (e.g. normal card) and an opponent still acts after us, reinforce sensibly
      if (partnerWinning && curPower >= 112 && beaters[0]!.power >= 500) {
        return ranked[0]!.card;
      }
      return beaters[0]!.card;
    }

    // Cannot beat the table -> dump cheapest card
    return ranked[0]!.card;
  }

  private updatePlayBanter(seat: WattenSeat, card: WattenCard): void {
    const tag = cardSpecialTag(card, this.schlag, this.trump);
    if (tag === 'MAX') {
      this.banter = {
        speaker: WATTEN_SEATS[seat]!.name as WattenBanter['speaker'],
        text:
          seat === 0
            ? '👑 „DER MAXL! Da hilft koa Beten mehr, Sepp!“'
            : seat === 2
              ? '👑 „BÄM! Der Gottsöberste – MAX auf’s Fass, Bruder!“'
              : '👑 „Hoho! Der Maxl grüßt aus dem Eisacktal – stich den mal!“',
        tone: seatTeam(seat) === 'us' ? 'good' : 'bad'
      };
    } else if (tag === 'WELI') {
      this.banter = {
        speaker: WATTEN_SEATS[seat]!.name as WattenBanter['speaker'],
        text:
          seat === 2
            ? '🔔 „DER WELI! Hab i dir doch zugezwinkert, Bruder!“'
            : seat === 0
              ? '🔔 „Schell-Sechser – der Südtiroler Weli liegt!“'
              : '🔔 „Da Weli! Den hab i mir für die Marende aufgehoben!“',
        tone: seatTeam(seat) === 'us' ? 'good' : 'bad'
      };
    } else if (tag === 'SPITZ') {
      this.banter = {
        speaker: WATTEN_SEATS[seat]!.name as WattenBanter['speaker'],
        text:
          seat === 2
            ? '🌰 „SPITZ! So scharf wie deine Stacheln, Bruder!“'
            : '🌰 „Eichel-Siebener – der Spitz sticht zu!“',
        tone: seatTeam(seat) === 'us' ? 'good' : 'bad'
      };
    } else if (tag === 'RECHTER') {
      this.banter = {
        speaker: WATTEN_SEATS[seat]!.name as WattenBanter['speaker'],
        text: `⚡ „DER RECHTE (${cardDisplayName(card)})! Die Haube sitzt!“`,
        tone: seatTeam(seat) === 'us' ? 'good' : 'bad'
      };
    }
  }

  private trickWinBanter(winner: WattenSeat, card: WattenCard): WattenBanter {
    const ours = seatTeam(winner) === 'us';
    if (ours) {
      return {
        speaker: winner === 2 ? 'Stoney' : 'Sepp der Schlaudachs',
        text:
          winner === 2
            ? pick(
                [
                  `„Eingesackt mit ${cardDisplayName(card)}! Passt schun, Bruder – ${this.tricksUs}:${this.tricksThem} Stiche!“`,
                  `„Meiner! Und Sepp, der Geruch kommt nit von meinen Karten, des is mein Natur-Moschus!“`
                ],
                this.rng
              )
            : pick(
                [
                  `„Grmpf… der Igel holt den Stich mit ${cardDisplayName(card)}! Gitti, hast du dem die Karten gezinkt?!“`,
                  `„Sauber gestochen, Stachelkugel… ${this.tricksUs}:${this.tricksThem}. Aber der Abend is noch jung!“`
                ],
                this.rng
              ),
        tone: 'good'
      };
    }
    return {
      speaker: winner === 1 ? 'Sepp der Schlaudachs' : 'Gitti die Fuchs-Wirtin',
      text:
        winner === 1
          ? pick(
              [
                `„Hähä! Der Stich wandert in den Dachsbau (${cardDisplayName(card)}) – ${this.tricksThem}:${this.tricksUs}!“`,
                `„Alte Buschenschank-Schule! Des lernt ma nit in am Münchner SUV!“`
              ],
              this.rng
            )
          : pick(
              [
                `„Fuchsschlau mit ${cardDisplayName(card)} abgeräumt! Stoney, dein Zwinkern hab i längst durchschaut!“`,
                `„Schnapp! Der gehört mir – wer zahlt heut eigentlich die Keschtn?“`
              ],
              this.rng
            ),
      tone: 'bad'
    };
  }
}
