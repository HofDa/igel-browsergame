import type * as Phaser from 'phaser';
import { COMMON_TOAD_SHEET, DORMOUSE_SHEET, HEN_SHEET, MARMOT_SHEET, SPARROW_SHEET } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import type { JobState } from './BeutezugState';
import type { Point } from './MountainLake';
import type { DialogueBeat } from './QuestSystem';
import {
  CHURCH, DRUM, FAN_TALKS, FANS, inTune, LEFT_FIRST, LINES, MAST_FOOT, MASTS, OVER_THE_TOP, PRETZELS_GONE, SCHUNKELN, SEATS, SHEET, SHEET_ABOVE, SHEET_TALK, SPATZEN_COMPLETE,
  SQUARE, START, TABLES, TOWER, TSCHILP_LATER, TUNE, under, whistle, WHISTLES, wireY, WRONG_SONGS
} from './SpatzenStory';
import { Walker } from './Walker';

export interface SpatzenHooks {
  reducedMotion: boolean;
  text: (x: number, y: number, words: string, style: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
  float: (x: number, y: number, words: string, color: string) => void;
  say: (line: string, sec: number) => void;
  dialogue: (beats: readonly DialogueBeat[], then?: () => void) => void;
  /** A sparrow or a bell on one of the five lines, or something without a pitch. */
  sound: (kind: 'chirp' | 'bell' | 'whistle' | 'sway' | 'fall' | 'peck', line?: number) => void;
  look: (to?: Point) => void;
  /** The picture is higher than it is wide: a phone, held upright. */
  tall: () => boolean;
  complete: () => void;
}

export interface SpatzenContext { label: string; shortLabel: string; kind: 'talk' | 'inspect' | 'read'; run: () => void }

const SIGN: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'system-ui, sans-serif', fontSize: '11px', fontStyle: 'bold', color: '#f6eeda', backgroundColor: '#1b2a24d8', padding: { x: 6, y: 3 }
};
const BEAT = 0.44;

/** The village square of Kastelruth: a tower beside its church, a choir on the wires, and two tables that wait for somebody else. */
export class SpatzenSquare {
  /** open · seats: put them on the right wires · done */
  public stage: 'open' | 'seats' | 'done';
  /** Everybody listens. */
  public watching = false;
  private seats: number[];
  private whistled = 0;
  private wrong = 0;
  private readonly birds: Walker[];
  private readonly fans: Walker[];
  private readonly pretzels: Phaser.GameObjects.Image[];
  private readonly wires: Phaser.GameObjects.Graphics;
  private readonly board: Phaser.GameObjects.Image;
  private sheet: Point = SHEET;
  private readonly notes: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;
  /** The note that sounds just now, on the sheet and on the wire. */
  private playing = -1;
  private swaySec = 0;
  private swaying = false;
  private clock = 0;
  private readonly chats = new Map<string, number>();

  constructor(private readonly scene: Phaser.Scene, done: boolean, private readonly hooks: SpatzenHooks) {
    this.stage = done ? 'done' : 'open';
    this.seats = [...done ? TUNE : START];
    const still = (key: string, x: number, y: number) => scene.add.image(x, y, key).setOrigin(0.5, 0.97).setDepth(y);
    scene.add.image(SQUARE.x, SQUARE.y, SCENERY_SPRITES.dorfplatz).setDepth(4.6);
    still(SCENERY_SPRITES.kastelruthKirche, CHURCH.x, CHURCH.y);
    still(SCENERY_SPRITES.kastelruthTurm, TOWER.x, TOWER.y);
    for (const x of MASTS) scene.add.image(x, MAST_FOOT + 1, SCENERY_SPRITES.drahtmast).setOrigin(0.5, 1).setDepth(MAST_FOOT);
    for (const t of TABLES) still(SCENERY_SPRITES.biertisch, t.x, t.y);
    this.board = scene.add.image(SHEET.x, SHEET.y, SCENERY_SPRITES.liedtafel).setOrigin(0.5, 1);
    still(SCENERY_SPRITES.trommel, DRUM.x, DRUM.y);
    hooks.text(CHURCH.x + 28, CHURCH.y + 16, 'KASTELRUTH · CASTELROTTO', SIGN).setOrigin(0.5).setDepth(CHURCH.y + 16);
    this.wires = scene.add.graphics().setDepth(1002);
    this.notes = scene.add.graphics();
    this.glow = scene.add.graphics().setDepth(1003);
    this.hangSheet();
    this.strungUp();
    this.birds = SEATS.map((x, i) => this.bird(x, wireY(this.seats[i]!, x)));
    // Spatz Domino sings the bass, and looks it.
    this.birds[2]!.sprite.setScale(this.birds[2]!.sprite.scale * 1.28);
    this.bird(DRUM.x, DRUM.y - 20).sprite.setDepth(DRUM.y + 0.5);
    this.fans = FANS.map((f, i) => {
      const [sheet, walk] = [[HEN_SHEET, 'walk'], [MARMOT_SHEET, 'hop'], [DORMOUSE_SHEET, 'hop'], [HEN_SHEET, 'walk'], [COMMON_TOAD_SHEET, 'walk'], [HEN_SHEET, 'walk'], [MARMOT_SHEET, 'hop'], [HEN_SHEET, 'walk']][i] as [typeof HEN_SHEET, string];
      return new Walker(scene, sheet, f.x, f.y, 'idle_n', walk, 3, 40);
    });
    this.pretzels = done ? [] : FANS.map((f, i) => scene.add.image(f.x + 9, f.y - 20 - (i % 2) * 2, SCENERY_SPRITES.breze).setDepth(f.y - 8));
  }

  private bird(x: number, y: number): Walker {
    const b = new Walker(this.scene, SPARROW_SHEET, x, y, 'idle_s', 'fly', 2.4, 120);
    b.setShadow(false);
    return b;
  }

  private hangSheet(): void {
    this.sheet = this.hooks.tall() ? SHEET_ABOVE : SHEET;
    if (this.board.y === this.sheet.y && this.board.depth === this.sheet.y) return;
    this.board.setPosition(this.sheet.x, this.sheet.y).setDepth(this.sheet.y);
    this.notes.setDepth(this.sheet.y + 0.5);
  }

  private strungUp(): void {
    for (let line = 0; line < LINES.length; line++) {
      for (const [w, color, dy] of [[1.6, 0x11161c, 0.6], [0.8, 0x9aa8b4, 0]] as const) {
        this.wires.lineStyle(w, color, dy ? 0.75 : 0.9).beginPath().moveTo(MASTS[0] + 8, wireY(line, MASTS[0] + 8) + dy);
        for (let x = MASTS[0] + 14; x <= MASTS[1] - 8; x += 6) this.wires.lineTo(x, wireY(line, x) + dy);
        this.wires.strokePath();
      }
    }
  }

  // --- For the scene ---

  public get inTune(): boolean {
    return inTune(this.seats) === TUNE.length;
  }

  public get objective(): string | null {
    if (this.stage !== 'seats') return null;
    if (this.watching) return 'Zuhören.';
    return this.inTune ? 'Gib Tschilp Collins den Einsatz.' : `Setz die Spatzen wie auf der Liedtafel: ${inTune(this.seats)} von ${TUNE.length}`;
  }

  /** The first from the left who sits wrong: that is where one begins to read. */
  public target(): { x: number; y: number; label: string } | null {
    if (this.stage !== 'seats') return null;
    if (this.inTune) return { x: DRUM.x, y: DRUM.y - 14, label: 'Tschilp Collins' };
    return { x: SEATS[this.seats.findIndex((line, i) => line !== TUNE[i])]!, y: 1104, label: 'Spatzen' };
  }

  public begin(): void {
    this.stage = 'seats';
  }

  public get progress(): JobState | null {
    return this.stage === 'seats' ? { stage: 'seats', marks: [...this.seats] } : null;
  }

  public resume({ stage, marks }: JobState): void {
    if (stage !== 'seats') return;
    this.stage = 'seats';
    if (marks.length !== SEATS.length || marks.some(line => line >= LINES.length)) return;
    this.seats = [...marks];
    this.birds.forEach((b, i) => b.sprite.setPosition(SEATS[i]!, wireY(this.seats[i]!, SEATS[i]!)));
  }

  /** What the action button does here. */
  public context(x: number, y: number): SpatzenContext | null {
    if (this.watching) return null;
    const near = (p: Point, reach: number) => Math.hypot(p.x - x, p.y - y) < reach;
    if (this.stage === 'seats') {
      const i = under(x, y);
      if (i >= 0) return { label: 'Hinaufpfeifen', shortLabel: 'Pfeifen', kind: 'inspect', run: () => this.whistleAt(i) };
      if (near(DRUM, 38)) return { label: 'Einsatz geben', shortLabel: 'Einsatz', kind: 'talk', run: () => this.cue() };
    }
    if (near({ x: this.sheet.x, y: this.sheet.y - 6 }, 30)) return { label: 'Liedtafel lesen', shortLabel: 'Lesen', kind: 'read', run: () => this.hooks.dialogue(SHEET_TALK) };
    if (near({ x: TOWER.x, y: TOWER.y + 8 }, 34)) return { label: 'Glocken läuten', shortLabel: 'Läuten', kind: 'inspect', run: () => this.ring() };
    if (this.stage === 'done' && near(DRUM, 38)) return this.chat('Tschilp Collins', TSCHILP_LATER);
    return FANS.some(f => near({ x: f.x, y: f.y + 8 }, 26)) ? this.chat('Fans', FAN_TALKS) : null;
  }

  private chat(name: string, talks: readonly (readonly DialogueBeat[])[]): SpatzenContext {
    return { label: `${name} · Ratschen`, shortLabel: 'Ratschen', kind: 'talk', run: () => {
      const n = this.chats.get(name) ?? 0;
      this.chats.set(name, n + 1);
      this.hooks.dialogue(talks[n % talks.length]!);
    } };
  }

  // --- The job ---

  private after(sec: number, then: () => void): void {
    this.scene.time.delayedCall(sec * 1000, then);
  }

  private whistleAt(i: number): void {
    const before = this.seats;
    this.seats = whistle(before, i);
    this.hooks.sound('whistle');
    for (const k of [i, i + 1]) {
      const b = this.birds[k];
      if (!b) continue;
      const line = this.seats[k]!, x = SEATS[k]!, dropped = line < before[k]!;
      b.steps = [...dropped ? [{ x: x + 9, y: wireY(4, x) - 16 }] : [], { x, y: wireY(line, x) }];
      this.after(0.12 + (k - i) * 0.12, () => this.hooks.sound('chirp', line));
      if (k === i) this.hooks.float(x, wireY(4, x) - 24, dropped ? OVER_THE_TOP : LINES[line]!, '#ffe89c');
      else this.after(0.3, () => this.hooks.float(x + 4, wireY(line, x) - 20, WHISTLES[(this.whistled + k) % WHISTLES.length]!, '#c8d4d8'));
    }
    if (++this.whistled % 14 === 0 && !this.inTune) this.hooks.say(LEFT_FIRST, 4.6);
  }

  /** Nine bells, five of them needed: what it ought to sound like. */
  private ring(): void {
    TUNE.forEach((line, i) => this.after(i * BEAT, () => {
      this.hooks.sound('bell', line);
      this.playing = i;
      if (i % 2 === 0) this.hooks.float(TOWER.x, TOWER.y - 120, 'DONG', '#ffe89c');
    }));
    this.after(TUNE.length * BEAT + 0.3, () => { this.playing = -1; });
  }

  /** Once through, from left to right, each on the note it sits on. */
  private sing(then: () => void): void {
    this.birds.forEach((b, i) => this.after(i * BEAT, () => {
      this.playing = i;
      b.stand = 'sing_s';
      this.hooks.sound('chirp', this.seats[i]!);
      this.hooks.float(b.x + 6, b.y - 24, '♪', '#fff4cc');
      this.after(BEAT * 1.5, () => { b.stand = 'idle_s'; });
    }));
    this.after(this.birds.length * BEAT + 0.4, () => {
      this.playing = -1;
      then();
    });
  }

  private cue(): void {
    this.watching = true;
    this.hooks.look({ x: SEATS[2], y: 1120 });
    this.after(0.7, () => this.sing(() => {
      if (this.inTune) return this.hooks.dialogue(SCHUNKELN, () => this.party());
      this.hooks.dialogue(WRONG_SONGS[this.wrong++ % WRONG_SONGS.length]!, () => {
        this.watching = false;
        this.hooks.look();
        if (this.wrong % 2 === 0) this.hooks.say(LEFT_FIRST, 4.6);
      });
    }));
  }

  /** Arm in arm, and nobody has a paw left for a pretzel. */
  private party(): void {
    this.swaying = true;
    this.hooks.look({ x: SEATS[2], y: 1166 });
    this.hooks.sound('sway');
    this.sing(() => {
      this.hooks.sound('sway');
      this.pretzels.forEach((p, i) => this.scene.tweens.add({
        targets: p, y: FANS[i]!.y + 14 + (i % 3) * 4, x: p.x + (i % 2 ? 7 : -7), angle: i % 2 ? 200 : -160, delay: i * 110, duration: this.hooks.reducedMotion ? 1 : 460, ease: 'Bounce.easeOut',
        onStart: () => { p.setDepth(FANS[i]!.y + 20); this.hooks.sound('fall'); }
      }));
      this.after(1.7, () => {
        // Two swoops: five birds, eight pretzels.
        this.birds.forEach((b, i) => {
          b.speed = 210;
          b.stand = 'peck_s';
          b.steps = [{ x: FANS[i]!.x, y: FANS[i]!.y + 22 }];
        });
        this.after(1.5, () => {
          this.hooks.sound('peck');
          this.pretzels.slice(0, 5).forEach(p => p.setVisible(false));
          this.birds.slice(2).forEach((b, i) => { b.steps = [{ x: FANS[i + 5]!.x, y: FANS[i + 5]!.y + 22 }]; });
        });
        this.after(2.8, () => {
          this.hooks.sound('peck');
          this.pretzels.forEach(p => p.setVisible(false));
        });
        this.after(3.2, () => this.hooks.dialogue(PRETZELS_GONE, () => this.hooks.dialogue(SPATZEN_COMPLETE, () => this.finish())));
      });
    });
  }

  private finish(): void {
    this.stage = 'done';
    this.watching = false;
    this.swaying = false;
    this.birds.forEach((b, i) => {
      b.speed = 120;
      b.stand = 'idle_s';
      b.steps = [{ x: SEATS[i]!, y: wireY(this.seats[i]!, SEATS[i]!) }];
    });
    this.hooks.look();
    this.hooks.complete();
  }

  // --- Every frame ---

  public update(dt: number, foot: Point): void {
    if (Math.abs(foot.x - SQUARE.x) > 1000) return;
    this.clock += dt;
    for (const b of this.birds) b.update(dt);
    this.fans.forEach(f => f.update(dt));
    this.sway(dt);
    this.hangSheet();
    this.drawNotes(foot);
  }

  private sway(dt: number): void {
    this.swaySec = Math.max(0, Math.min(1, this.swaySec + (this.swaying ? dt : -dt) * 1.5));
    if (this.swaySec <= 0 && !this.swaying) return;
    const lean = Math.sin(this.clock * 3.6) * this.swaySec * (this.hooks.reducedMotion ? 0.3 : 1);
    this.fans.forEach((f, i) => f.sprite.setPosition(FANS[i]!.x + lean * 6, FANS[i]!.y).setAngle(lean * 7));
  }

  /** Black: where they ought to sit. Red: where they do. And a light under the two who would move now. */
  private drawNotes(foot: Point): void {
    this.notes.clear();
    this.glow.clear();
    const x0 = this.sheet.x - 36 + 1, y0 = this.sheet.y - 62 + 1, at = (i: number, line: number) => ({ x: x0 + 25 + i * 8.6, y: y0 + 33.4 - line * 5 });
    TUNE.forEach((line, i) => {
      const p = at(i, line), loud = this.playing === i;
      this.notes.fillStyle(loud ? 0xc8842c : 0x2a1c10, 1).fillEllipse(p.x, p.y, loud ? 7 : 5.6, loud ? 5.4 : 4.2).fillRect(p.x + 2, p.y - 11, 1, 11);
      if (this.stage !== 'seats' || this.seats[i] === line) return;
      const q = at(i, this.seats[i]!);
      this.notes.lineStyle(1.2, 0xc83c30, 0.95).strokeEllipse(q.x, q.y, 5.6, 4.2);
    });
    const i = this.stage === 'seats' && !this.watching ? under(foot.x, foot.y) : -1;
    if (i < 0) return;
    for (const k of [i, i + 1]) {
      const b = this.birds[k];
      if (b) this.glow.fillStyle(0xffe08a, k === i ? 0.42 : 0.2).fillEllipse(b.x, b.y - 8, 26, 24);
    }
  }
}
