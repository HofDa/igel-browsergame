import type * as Phaser from 'phaser';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import type { Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';
import {
  AGE_GUESSES, type AgeGuess, BEND_REACH, BENDS, BLOCK, BLOCK_REACH, CHIPS, CONCRETE_SECONDS, FIRST_BOX, GEMSE, GUEST_BOOK, HARE_SPEED, HILDEGARD, HOPPI, INTROS,
  KAUZ, KLOPF, LATER, LAUREN, LETTER, MACHINE, NOT_SILENT, OUTROS, RACE_LOST, RACE_WON, SILENCE, SISI, station, type Station, type StationId, STATIONS, STROLL, STROLL_GONE,
  STROLL_LOST, STROLL_SPEED, TASKS, TEETH, TOOTH_GAP, WEST_COMPLETE, WHISPERS
} from './WestStory';

export interface WestHooks {
  reducedMotion: boolean;
  text: (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
  float: (x: number, y: number, words: string, color: string) => void;
  say: (line: string, sec: number) => void;
  dialogue: (beats: readonly DialogueBeat[], then?: () => void) => void;
  sound: (kind: 'stamp' | 'key' | 'bell' | 'chip' | 'sing' | 'clank' | 'go') => void;
  /** Kauz Richards wants a number. */
  guess: (guesses: readonly AgeGuess[], onPick: (g: AgeGuess) => void) => void;
  chips: (x: number, y: number) => void;
  /** One more stamp in the pass. */
  stamped: (id: StationId, count: number) => void;
  complete: () => void;
}

export interface WestContext { label: string; shortLabel: string; kind: 'talk' | 'inspect'; run: () => void }
/** What the scene knows about the hedgehog in this moment. */
export interface HedgehogNow { x: number; y: number; curled: boolean; rolling: boolean; alarm: boolean }

const LABEL: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'system-ui, sans-serif', fontSize: '9.5px', fontStyle: 'bold', color: '#a3ffe0', backgroundColor: '#102924e0', padding: { x: 5, y: 2 }
};
const SIGN: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#f6eeda', backgroundColor: '#1b2a24d8', padding: { x: 6, y: 3 }
};
/** How high the name hangs over each of them. */
const NAME_HEIGHT: Readonly<Record<StationId, number>> = { schloss: 52, laerche: 122, partschins: 56, laas: 76, stelvio: 58, kloster: 84, plamort: 58 };
const SIGN_AT: Readonly<Record<StationId, Point>> = {
  schloss: { x: 6464, y: 304 }, laerche: { x: 5400, y: 650 }, partschins: { x: 4830, y: 322 }, laas: { x: 4404, y: 496 }, stelvio: { x: 3830, y: 322 },
  kloster: { x: 2236, y: 304 }, plamort: { x: 1680, y: 590 }
};
/** Whoever leaves in the middle of a job has given it up. */
const GIVEN_UP = 560;

export class WestPass {
  public readonly stamps: Set<StationId>;
  /** The place whose job is under way. */
  public task: StationId | null = null;
  private clock = 0;
  private taskSec = 0;
  /** How far the job is: keys struck, blows on the block, bends run, posts of the stroll passed. */
  private step = 0;
  private hareStep = 0;
  private still = 0;
  private whispered = 0;
  private wasRolling = false;
  private last: Point = { x: 0, y: 0 };
  private hush = 0;
  /** This roll has already hit the block. */
  private struck = false;
  private finishing = false;
  private keySec = 0;
  private readonly names = new Map<StationId, Phaser.GameObjects.Text>();
  private readonly chats = new Map<StationId, number>();
  private readonly who: Record<StationId, Phaser.GameObjects.Image>;
  private readonly shadows: Partial<Record<StationId, Phaser.GameObjects.Ellipse>>;
  private readonly block: Phaser.GameObjects.Image;
  private readonly paper: Phaser.GameObjects.Text;
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly falls: Phaser.GameObjects.Graphics;
  private readonly sisi: Point & { at: number } = { ...STROLL[0]!, at: 0 };
  private readonly hare: Point = { ...station('stelvio').at };

  constructor(private readonly scene: Phaser.Scene, stamps: readonly string[], private readonly hooks: WestHooks) {
    this.stamps = new Set(STATIONS.map(s => s.id).filter(id => stamps.includes(id)));
    const still = (key: string, x: number, y: number, scale = 1) => scene.add.image(x, y, key).setOrigin(0.5, 0.96).setScale(scale).setDepth(y);
    const shade = (p: Point, w: number) => scene.add.ellipse(p.x, p.y + 1, w, 7, 0x0b1214, 0.34).setDepth(p.y - 1);
    const at = (id: StationId) => station(id).at;

    for (const [id, key] of [['schloss', SCENERY_SPRITES.trauttmansdorff], ['laerche', SCENERY_SPRITES.urlaerche], ['partschins', SCENERY_SPRITES.wasserfall],
      ['laas', SCENERY_SPRITES.marmorkran], ['stelvio', SCENERY_SPRITES.stilfserjoch], ['kloster', SCENERY_SPRITES.marienberg], ['plamort', SCENERY_SPRITES.bunker]] as const) {
      still(key, station(id).sight.x, station(id).sight.y);
    }
    for (const t of TEETH) still(SCENERY_SPRITES.hoecker, t.x, t.y);
    this.pool();
    for (const b of BENDS) still(SCENERY_SPRITES.kehrstein, b.x, b.y);
    still(SCENERY_SPRITES.schreibmaschine, MACHINE.x, MACHINE.y);
    this.paper = hooks.text(MACHINE.x, MACHINE.y - 62, '', { fontFamily: 'ui-monospace, "Courier New", monospace', fontSize: '10px', fontStyle: 'bold', color: '#2a2620', backgroundColor: '#f6f0dcf2', padding: { x: 6, y: 4 }, align: 'left' })
      .setOrigin(0.5, 1).setDepth(2050).setVisible(false);
    this.block = still(this.stamps.has('laas') ? SCENERY_SPRITES.marmorblock3 : SCENERY_SPRITES.marmorblock0, BLOCK.x, BLOCK.y);

    const larch = station('laerche').sight;
    this.shadows = { schloss: shade(STROLL[0]!, 16), stelvio: shade(at('stelvio'), 30), partschins: shade(at('partschins'), 22), laas: shade(at('laas'), 40), plamort: shade(at('plamort'), 26) };
    this.who = {
      schloss: still(SCENERY_SPRITES.kaisermantel, STROLL[0]!.x, STROLL[0]!.y, 0.8),
      laerche: still(SCENERY_SPRITES.kauz, larch.x - 1, larch.y - 70, 0.82).setDepth(larch.y + 0.5),
      partschins: still(SCENERY_SPRITES.specht, at('partschins').x, at('partschins').y),
      laas: still(SCENERY_SPRITES.gaemse, at('laas').x, at('laas').y),
      stelvio: still(SCENERY_SPRITES.schneehase, at('stelvio').x, at('stelvio').y),
      kloster: still(SCENERY_SPRITES.grasmuecke, at('kloster').x, at('kloster').y - 44).setDepth(at('kloster').y + 0.5),
      plamort: still(SCENERY_SPRITES.siebenschlaefer, at('plamort').x, at('plamort').y)
    };
    for (const s of STATIONS) {
      still(SCENERY_SPRITES.stempelkasten, s.box.x, s.box.y);
      hooks.text(SIGN_AT[s.id].x, SIGN_AT[s.id].y, s.sign, SIGN).setOrigin(0.5).setDepth(SIGN_AT[s.id].y);
      if (!this.stamps.has(s.id)) this.names.set(s.id, hooks.text(s.at.x, s.at.y - NAME_HEIGHT[s.id], `? ${s.who}`, LABEL).setOrigin(0.5).setDepth(s.at.y + 12));
    }
    this.fx = scene.add.graphics().setDepth(24);
    this.falls = scene.add.graphics().setDepth(station('partschins').sight.y + 0.6);
  }

  /** What the waterfall lands in. */
  private pool(): void {
    const { x, y } = station('partschins').sight, g = this.scene.add.graphics().setDepth(y + 0.5);
    g.fillStyle(0x4a463e, 1).fillEllipse(x, y + 1, 92, 19).fillStyle(0x25505e, 1).fillEllipse(x, y, 84, 15).fillStyle(0x3f8094, 1).fillEllipse(x - 3, y - 1, 66, 10);
    g.fillStyle(0xbfe2ea, 1).fillEllipse(x, y - 4, 40, 6);
    for (const [dx, dy, w] of [[-44, 2, 11], [-30, 7, 9], [33, 7, 10], [45, 1, 11], [4, 9, 8]] as const) {
      g.fillStyle(0x34302c, 1).fillEllipse(x + dx, y + dy + 1, w, 7).fillStyle(0x8b857a, 1).fillEllipse(x + dx - 0.5, y + dy, w - 2, 5).fillStyle(0xb4aea0, 1).fillEllipse(x + dx - 1.5, y + dy - 1, w - 6, 2);
    }
  }

  // --- For the scene ---

  /** No other job begins while this one runs, nor right beside somebody who still has a stamp to give. */
  public holds(x: number, y: number): boolean {
    return this.task !== null || STATIONS.some(s => !this.stamps.has(s.id) && Math.hypot(s.at.x - x, s.at.y - y) < 110);
  }

  /** Stoney has nothing to say now, however hard it is. */
  public get silent(): boolean {
    return this.task === 'kloster';
  }

  public get objective(): string | null {
    if (!this.task) return null;
    if (this.task === 'partschins') return `${TASKS.partschins} Zeile ${Math.min(LETTER.length, this.step + 1)} von ${LETTER.length}`;
    if (this.task === 'laas') return `${TASKS.laas} ${this.step} von ${CHIPS.length}`;
    if (this.task === 'stelvio') return `${TASKS.stelvio} ${this.step} von ${BENDS.length}`;
    return TASKS[this.task];
  }

  public target(): { x: number; y: number; label: string } | null {
    if (this.task === 'schloss') return { x: this.sisi.x, y: this.sisi.y - 24, label: 'Sisi' };
    if (this.task === 'partschins') return { x: MACHINE.x, y: MACHINE.y - 24, label: 'Schreibmaschine' };
    if (this.task === 'laas') return { x: BLOCK.x, y: BLOCK.y - 30, label: 'Marmorblock' };
    if (this.task === 'stelvio') {
      const b = BENDS[this.step];
      return b ? { x: b.x, y: b.y - 12, label: `Kehre ${this.step + 1}` } : null;
    }
    return this.task === 'plamort' ? { x: TOOTH_GAP.x, y: TOOTH_GAP.y - 10, label: 'Lücke' } : null;
  }

  /** Where the next stamp hangs, among the valleys that are open. */
  public next(x: number, y: number, open: (s: Station) => boolean): Station | null {
    const left = STATIONS.filter(s => !this.stamps.has(s.id)), here = left.filter(open);
    return (here.length ? here : left).reduce<Station | null>((a, b) => (!a || Math.hypot(b.at.x - x, b.at.y - y) < Math.hypot(a.at.x - x, a.at.y - y) ? b : a), null);
  }

  public context(x: number, y: number): WestContext | null {
    if (this.finishing) return null;
    if (this.task) {
      if (this.task === 'partschins' && Math.hypot(MACHINE.x - x, MACHINE.y - y) < 58) return { label: 'Nächste Zeile tippen', shortLabel: 'Tippen', kind: 'inspect', run: () => this.type() };
      return this.task === 'laerche' && this.by('laerche', x, y) ? { label: `${KAUZ} · Noch einmal schätzen`, shortLabel: 'Schätzen', kind: 'talk', run: () => this.guess() } : null;
    }
    const s = STATIONS.find(s => this.by(s.id, x, y));
    if (!s) return null;
    if (!this.stamps.has(s.id)) return { label: `${s.who} · ${s.place}`, shortLabel: 'Reden', kind: 'talk', run: () => this.hooks.dialogue(INTROS[s.id], () => this.begin(s.id)) };
    return { label: `${s.who} · Ratschen`, shortLabel: 'Ratschen', kind: 'talk', run: () => {
      const n = this.chats.get(s.id) ?? 0;
      this.chats.set(s.id, n + 1);
      this.hooks.dialogue(LATER[s.id][n % LATER[s.id].length]!);
    } };
  }

  private by(id: StationId, x: number, y: number): boolean {
    const { at } = station(id);
    return Math.hypot(at.x - x, at.y - y) < (id === 'laerche' || id === 'kloster' ? 58 : 50);
  }

  // --- The jobs ---

  private begin(id: StationId): void {
    this.task = id;
    this.step = this.hareStep = this.whispered = 0;
    this.taskSec = this.still = this.hush = 0;
    // The roll that brought him here does not count.
    this.wasRolling = this.struck = true;
    if (id === 'laerche') this.guess();
    if (id === 'stelvio') {
      this.hooks.sound('go');
      this.hooks.float(this.hare.x, this.hare.y - 52, 'Los!', '#ffe896');
    }
    if (id === 'partschins') this.paper.setText('').setVisible(false);
  }

  /** Alarm, or simply gone: everybody goes back to where they were. */
  private giveUp(): void {
    if (this.task === 'laas') this.block.setTexture(SCENERY_SPRITES.marmorblock0);
    this.paper.setVisible(false);
    this.task = null;
    this.home();
  }

  private home(): void {
    Object.assign(this.sisi, { ...STROLL[0]!, at: 0 });
    Object.assign(this.hare, station('stelvio').at);
  }

  private guess(): void {
    this.hooks.guess(AGE_GUESSES, g => this.hooks.dialogue(g.says, () => (g.right ? this.finish() : undefined)));
  }

  private type(): void {
    if (this.keySec > 0 || this.step >= LETTER.length) return;
    this.keySec = 0.5;
    this.step++;
    this.hooks.sound('key');
    this.paper.setText(LETTER.slice(0, this.step).join('\n')).setVisible(true);
    if (this.step === LETTER.length) this.finish([], 900);
  }

  private strike(): void {
    this.step++;
    this.hooks.sound('chip');
    this.hooks.chips(BLOCK.x, BLOCK.y - 20);
    this.block.setTexture([SCENERY_SPRITES.marmorblock0, SCENERY_SPRITES.marmorblock1, SCENERY_SPRITES.marmorblock2, SCENERY_SPRITES.marmorblock3][this.step]!);
    const { at } = station('laas');
    this.hooks.float(at.x, at.y - 84, CHIPS[this.step - 1]!, '#f4f0e4');
    if (this.step === CHIPS.length) this.finish([], 1100);
  }

  /** Last words, the stamp, and the next page in the guest book. */
  private finish(first: readonly DialogueBeat[] = [], wait = 0): void {
    const id = this.task!;
    this.finishing = true;
    const go = () => this.hooks.dialogue([...first, ...OUTROS[id]], () => {
      this.task = null;
      this.finishing = false;
      this.home();
      this.paper.setVisible(false);
      this.stamps.add(id);
      this.names.get(id)?.destroy();
      this.names.delete(id);
      if (id === 'kloster') this.hooks.sound('sing');
      this.hooks.sound('stamp');
      const { box } = station(id), n = this.stamps.size;
      this.hooks.float(box.x, box.y - 56, `Stempel ${n} von ${STATIONS.length}`, '#ffd8a0');
      this.hooks.stamped(id, n);
      this.hooks.dialogue([...(n === 1 ? FIRST_BOX : []), ...GUEST_BOOK[n - 1]!], () => {
        if (n === STATIONS.length) this.hooks.dialogue(WEST_COMPLETE, () => this.hooks.complete());
      });
    });
    if (wait) this.scene.time.delayedCall(wait, go);
    else go();
  }

  // --- Every frame ---

  public update(dt: number, hog: HedgehogNow): void {
    const near = hog.x < 7100;
    this.fx.setVisible(near);
    if (!near) return;
    this.clock += dt;
    this.keySec = Math.max(0, this.keySec - dt);
    this.fx.clear();
    if (this.task && !this.finishing) {
      const { at } = station(this.task);
      if (hog.alarm || Math.hypot(at.x - hog.x, at.y - hog.y) > GIVEN_UP) this.giveUp();
      else this.work(dt, hog);
    }
    this.pose(dt);
    this.last = { x: hog.x, y: hog.y };
    this.wasRolling = hog.rolling;
  }

  private work(dt: number, hog: HedgehogNow): void {
    this.taskSec += dt;
    this.hush = Math.max(0, this.hush - dt);
    if (this.task === 'schloss') this.stroll(dt, hog);
    else if (this.task === 'stelvio') this.race(dt, hog);
    else if (this.task === 'laas') {
      // One blow for each time he rolls, however long he leans on it.
      if (hog.rolling && !this.wasRolling) this.struck = false;
      if (hog.rolling && !this.struck && this.step < CHIPS.length && Math.hypot(BLOCK.x - hog.x, (BLOCK.y - 6 - hog.y) * 1.2) < BLOCK_REACH) {
        this.struck = true;
        this.strike();
      }
    } else if (this.task === 'kloster') this.keepSilence(dt, hog);
    else if (this.task === 'plamort') {
      const inside = Math.abs(hog.x - TOOTH_GAP.x) < 24 && Math.abs(hog.y - TOOTH_GAP.y) < 20;
      this.still = inside && hog.curled ? this.still + dt : 0;
      if (this.still > CONCRETE_SECONDS) {
        this.hooks.sound('clank');
        this.hooks.float(TOOTH_GAP.x, TOOTH_GAP.y - 46, 'Sperre geschlossen', '#d8d4c6');
        this.finish([], 700);
      }
    }
  }

  private step1(p: Point, to: Point, by: number): boolean {
    const dx = to.x - p.x, dy = to.y - p.y, d = Math.hypot(dx, dy);
    if (d <= by) {
      p.x = to.x;
      p.y = to.y;
      return true;
    }
    p.x += (dx / d) * by;
    p.y += (dy / d) * by;
    return false;
  }

  private stroll(dt: number, hog: HedgehogNow): void {
    const s = this.sisi, away = Math.hypot(s.x - hog.x, s.y - hog.y);
    if (this.taskSec < 0.6) return;
    if (away > STROLL_LOST) {
      this.hooks.say(STROLL_GONE, 3.4);
      this.giveUp();
      return;
    }
    if (this.step1(s, STROLL[Math.min(s.at + 1, STROLL.length - 1)]!, STROLL_SPEED * dt) && ++s.at >= STROLL.length - 1) this.finish();
  }

  private race(dt: number, hog: HedgehogNow): void {
    const mine = BENDS[this.step], his = BENDS[this.hareStep];
    if (mine && Math.hypot(mine.x - hog.x, mine.y - hog.y) < BEND_REACH) {
      this.step++;
      this.hooks.sound('key');
      this.hooks.float(mine.x, mine.y - 30, this.step < BENDS.length ? `Kehre ${this.step}` : 'Oben!', '#ffe896');
      if (this.step === BENDS.length) this.finish(this.hareStep < BENDS.length ? RACE_WON : RACE_LOST);
    }
    if (his && this.step1(this.hare, his, HARE_SPEED * dt)) this.hareStep++;
  }

  private keepSilence(dt: number, hog: HedgehogNow): void {
    const { at } = station('kloster'), moved = Math.hypot(hog.x - this.last.x, hog.y - this.last.y) > 0.4, near = Math.hypot(at.x - hog.x, at.y - hog.y) < 90;
    if (moved || !near) {
      if (this.still > 1 && this.hush <= 0) {
        this.hooks.float(at.x, at.y - 78, NOT_SILENT, '#f0ece0');
        this.hush = 2;
      }
      this.still = this.whispered = 0;
      return;
    }
    this.still += dt;
    const next = WHISPERS[this.whispered];
    if (next && this.still > next[0]) {
      this.whispered++;
      this.hooks.say(next[1], 1.7);
    }
    if (this.still > SILENCE) {
      this.hooks.sound('bell');
      this.finish([], 600);
    }
  }

  // --- How everybody stands ---

  private pose(dt: number): void {
    const calm = this.hooks.reducedMotion, beat = (perSec: number) => !calm && Math.floor(this.clock * perSec) % 2 === 1;
    const { schloss, stelvio, partschins, kloster, plamort, laerche } = this.who;

    const strolling = this.task === 'schloss', flap = beat(strolling ? 9 : 2.4), s = this.sisi;
    const air = calm ? 14 : 14 + Math.sin(this.clock * 3.1) * 4 + (strolling ? 6 : 0);
    schloss.setTexture(flap ? SCENERY_SPRITES.kaisermantel2 : SCENERY_SPRITES.kaisermantel).setPosition(s.x, s.y - air).setDepth(s.y + 6);
    this.shadows.schloss?.setPosition(s.x, s.y + 1).setDepth(s.y - 1);
    this.names.get('schloss')?.setPosition(s.x, s.y - NAME_HEIGHT.schloss).setVisible(!strolling);

    const running = this.task === 'stelvio' && this.hareStep < BENDS.length, to = BENDS[this.hareStep], leap = running && !beat(5);
    stelvio.setTexture(leap ? SCENERY_SPRITES.schneehase2 : SCENERY_SPRITES.schneehase).setPosition(this.hare.x, this.hare.y - (leap ? 7 : 0)).setDepth(this.hare.y)
      .setFlipX(running && !!to && to.x < this.hare.x);
    this.shadows.stelvio?.setPosition(this.hare.x, this.hare.y + 1).setDepth(this.hare.y - 1);
    this.names.get('stelvio')?.setVisible(this.task !== 'stelvio');

    partschins.setTexture(this.keySec > 0.3 || (!this.task && beat(1.2) && Math.floor(this.clock) % 5 === 0) ? SCENERY_SPRITES.specht2 : SCENERY_SPRITES.specht);
    this.names.get('partschins')?.setVisible(this.task !== 'partschins');
    this.names.get('kloster')?.setVisible(this.task !== 'kloster');
    kloster.setTexture(this.stamps.has('kloster') && Math.floor(this.clock / 2.2) % 3 === 0 && beat(4) ? SCENERY_SPRITES.grasmuecke2 : SCENERY_SPRITES.grasmuecke);
    plamort.setTexture(this.task === 'plamort' ? SCENERY_SPRITES.siebenschlaefer2 : SCENERY_SPRITES.siebenschlaefer);
    // He breathes. That is all he does before midnight.
    laerche.setScale(0.82, calm ? 0.82 : 0.82 + Math.sin(this.clock * 1.3) * 0.012);

    if (this.task === 'schloss') this.fx.lineStyle(1.5, 0xffe0a0, 0.3).strokeEllipse(s.x, s.y, 74, 34);
    if (this.task === 'stelvio') {
      const b = BENDS[this.step];
      if (b) this.fx.lineStyle(2, 0xffe896, calm ? 0.8 : 0.55 + Math.sin(this.clock * 6) * 0.3).strokeEllipse(b.x, b.y - 2, 46, 22);
    }
    if (this.task === 'plamort') this.fx.lineStyle(2, 0xd8d4c6, calm ? 0.8 : 0.55 + Math.sin(this.clock * 4) * 0.3).strokeEllipse(TOOTH_GAP.x, TOOTH_GAP.y, 48, 24);
    if (this.task === 'kloster' && this.still > 0.3) {
      const { at } = station('kloster');
      this.fx.lineStyle(3, 0x14201c, 0.6).strokeCircle(at.x + 30, at.y - 58, 8).lineStyle(3, 0xffe0a0, 0.95).beginPath();
      this.fx.arc(at.x + 30, at.y - 58, 8, -Math.PI / 2, -Math.PI / 2 + Math.min(1, this.still / SILENCE) * Math.PI * 2).strokePath();
    }
    if (!this.stamps.has('plamort') && this.task !== 'plamort' && !calm) this.snore(dt);
    this.water();
  }

  private snore(dt: number): void {
    const { at } = station('plamort'), n = Math.floor(this.clock / 2.6);
    if (Math.abs(this.last.x - at.x) < 260 && Math.floor((this.clock - dt) / 2.6) !== n) this.hooks.float(at.x + 66, at.y - 62, 'Zzz', '#c8d4d8');
  }

  /** Threads of white that run down over the painted ones. */
  private water(): void {
    const { x, y } = station('partschins').sight;
    if (Math.abs(this.last.x - x) > 700) return;
    this.falls.clear();
    if (this.hooks.reducedMotion) return;
    for (let i = 0; i < 14; i++) {
      const t = (this.clock * (0.55 + (i % 4) * 0.08) + i * 0.377) % 1, half = 3.4 + t * 13;
      const px = x + 1 + (((i * 47) % 21) / 10 - 1) * half, py = y - 126 + t * 118;
      this.falls.fillStyle(0xffffff, 0.75 * Math.sin(t * Math.PI)).fillRect(Math.round(px), Math.round(py), 1, 6 + (i % 3) * 3);
    }
    for (let i = 0; i < 6; i++) {
      const t = (this.clock * 0.7 + i / 6) % 1;
      this.falls.fillStyle(0xeaf6fa, 0.6 * (1 - t)).fillCircle(x + (((i * 29) % 11) - 5) * 5 * (0.4 + t), y - 6 - Math.sin(t * Math.PI) * 13, 1.6);
    }
  }
}

/** Whose picture stands beside the words. */
export const WEST_PORTRAITS: Readonly<Record<string, string>> = {
  [SISI]: SCENERY_SPRITES.kaisermantel, [KAUZ]: SCENERY_SPRITES.kauz, [KLOPF]: SCENERY_SPRITES.specht, [GEMSE]: SCENERY_SPRITES.gaemse,
  [HOPPI]: SCENERY_SPRITES.schneehase, [HILDEGARD]: SCENERY_SPRITES.grasmuecke, [LAUREN]: SCENERY_SPRITES.siebenschlaefer, Gästebuch: SCENERY_SPRITES.stempelkasten
};
