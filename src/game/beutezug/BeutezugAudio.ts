/**
 * Procedural Web Audio engine for IGEL & STONEY:
 * - Cheeky Alpine-heist SFX stings (victory, busted, Kabel-Kick, whistle, alarm stars, loot, Kugel-Schub, sparks)
 * - „Südtirol FM“ adaptive GTA-style radio sequencer (3 stations + Off) with automatic Hof-Alarm tension bass!
 */

export type RadioStationId = 'sonnenberg' | 'zuendkabel' | 'toerggelen' | 'off';

export interface RadioStationSpec {
  id: RadioStationId;
  name: string;
  tagline: string;
  bpm: number;
  bassline: readonly number[]; // MIDI notes (0 = rest)
  melody: readonly number[]; // MIDI notes (0 = rest)
  bassWave: OscillatorType;
  leadWave: OscillatorType;
}

export const RADIO_STATIONS: readonly RadioStationSpec[] = [
  {
    id: 'sonnenberg',
    name: 'Radio Sonnenberg FM',
    tagline: 'Vice-Sunset · Vinschgau Synth-Chill',
    bpm: 104,
    // Warm D-minor / F-major sunset groove (8th-note steps)
    bassline: [50, 0, 50, 0, 53, 0, 55, 0, 57, 0, 55, 0, 53, 0, 52, 0],
    melody: [69, 0, 72, 74, 0, 72, 69, 0, 65, 0, 69, 72, 0, 74, 72, 69],
    bassWave: 'triangle',
    leadWave: 'sine'
  },
  {
    id: 'zuendkabel',
    name: 'Radio Zündkabel Dub',
    tagline: 'Stoneys Marder-Reggae · 92 BPM',
    bpm: 92,
    // Deep dub bass + offbeat skank
    bassline: [45, 0, 0, 45, 48, 0, 45, 0, 43, 0, 0, 43, 45, 0, 40, 0],
    melody: [0, 0, 64, 0, 0, 0, 64, 0, 0, 0, 62, 0, 0, 0, 64, 67],
    bassWave: 'sine',
    leadWave: 'triangle'
  },
  {
    id: 'toerggelen',
    name: 'Radio Törggelen Funk',
    tagline: 'Alpen-Zither & Keller-Groove',
    bpm: 114,
    // Bouncy Alpine polka-funk bass & plucked Zither notes
    bassline: [48, 0, 55, 0, 48, 0, 55, 53, 50, 0, 55, 0, 50, 53, 55, 0],
    melody: [72, 76, 79, 0, 76, 72, 74, 0, 74, 77, 79, 0, 77, 74, 72, 0],
    bassWave: 'triangle',
    leadWave: 'triangle'
  },
  {
    id: 'off',
    name: 'Radio aus',
    tagline: 'Nur Südtiroler Nachtgeräusche',
    bpm: 100,
    bassline: [],
    melody: [],
    bassWave: 'sine',
    leadWave: 'sine'
  }
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class BeutezugAudio {
  private ctx: AudioContext | null = null;
  public volume = 0.65;
  public radioVolume = 0.34;
  private stationIndex = 0; // Starts tuned to Radio Sonnenberg FM (only sounds once AudioContext unlocks on gesture)
  private step = 0;
  private stepAccumSec = 0;
  private alarmStars = 0;
  private muted = false;

  constructor(existing?: AudioContext | null) {
    this.ctx = existing ?? null;
  }

  public getStation(): RadioStationSpec {
    return RADIO_STATIONS[this.stationIndex]!;
  }

  public setStation(id: RadioStationId): RadioStationSpec {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === id);
    if (idx >= 0) {
      this.stationIndex = idx;
      this.step = 0;
      this.stepAccumSec = 0;
    }
    if (id !== 'off') this.playRadioClick();
    return this.getStation();
  }

  public cycleStation(): RadioStationSpec {
    this.stationIndex = (this.stationIndex + 1) % RADIO_STATIONS.length;
    this.step = 0;
    this.stepAccumSec = 0;
    this.playRadioClick();
    return this.getStation();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Call once per frame from BeutezugScene.update(dt) with current Hof-Alarm stars (0..5).
   * Never creates an unprompted AudioContext before user gesture — plays smoothly once unlocked.
   */
  public tickMusic(dt: number, alarmStars: number, paused = false): void {
    this.alarmStars = alarmStars;
    if (paused || this.muted || this.volume <= 0 || this.radioVolume <= 0) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    const station = this.getStation();
    const alarmActive = alarmStars > 0;
    if (!alarmActive && station.id === 'off') return;

    // Heist tension accelerates BPM slightly with alarm stars!
    const effectiveBpm = alarmActive ? 124 + alarmStars * 6 : station.bpm;
    const stepDur = 60 / effectiveBpm / 2; // 8th-note grid
    this.stepAccumSec += dt;
    if (this.stepAccumSec < stepDur) return;
    this.stepAccumSec -= stepDur;

    const idx = this.step % 16;
    this.step = (this.step + 1) % 64;

    if (alarmActive) {
      // Tense heist bass pulse + offbeat synth stab
      const heistBass = [45, 45, 48, 45, 43, 43, 45, 48, 45, 45, 50, 48, 43, 45, 47, 48] as const;
      const note = heistBass[idx]!;
      this.tone(midiToHz(note), 0, stepDur * 0.72, 'sawtooth', 0.042 * this.radioVolume);
      if (idx % 4 === 2) {
        const stab = 69 + Math.min(4, alarmStars);
        this.tone(midiToHz(stab), 0, stepDur * 0.45, 'square', 0.025 * this.radioVolume);
      }
      return;
    }

    const bassMidi = station.bassline[idx] ?? 0;
    const leadMidi = station.melody[idx] ?? 0;
    if (bassMidi > 0) {
      this.tone(midiToHz(bassMidi), 0, stepDur * 1.15, station.bassWave, 0.055 * this.radioVolume);
    }
    if (leadMidi > 0) {
      this.tone(midiToHz(leadMidi), 0, stepDur * 0.85, station.leadWave, 0.036 * this.radioVolume);
    }
  }

  public getAlarmStars(): number {
    return this.alarmStars;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    delay: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    slideTo?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      const peak = gainPeak * this.volume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors in restricted environments.
    }
  }

  /** Crisp GTA-style radio tuner click. */
  public playRadioClick(): void {
    this.tone(1180, 0, 0.04, 'square', 0.06, 620);
    this.tone(740, 0.045, 0.06, 'sine', 0.07, 980);
  }

  /** Bold GTA-style Alpine heist victory sting („COUP GELUNGEN!“). */
  public playHeistVictory(): void {
    this.tone(293.66, 0.0, 0.18, 'triangle', 0.16);
    this.tone(369.99, 0.12, 0.18, 'triangle', 0.16);
    this.tone(440.0, 0.24, 0.22, 'sawtooth', 0.1);
    this.tone(587.33, 0.36, 0.45, 'triangle', 0.18);
    this.tone(146.83, 0.36, 0.45, 'sine', 0.15);
  }

  /** Low descending busted sting („EINKASSIERT!“). */
  public playBusted(): void {
    this.tone(246.94, 0.0, 0.22, 'sawtooth', 0.12, 220);
    this.tone(196.0, 0.18, 0.26, 'sawtooth', 0.12, 174.6);
    this.tone(130.81, 0.38, 0.5, 'triangle', 0.15, 98);
  }

  /** Mellow stoner-chill chord for Stoney's Kabel-Kick. */
  public playCableKick(): void {
    this.tone(220.0, 0.0, 0.55, 'sine', 0.12);
    this.tone(277.18, 0.06, 0.52, 'triangle', 0.09);
    this.tone(329.63, 0.12, 0.48, 'triangle', 0.09);
    this.tone(392.0, 0.18, 0.58, 'sine', 0.1, 415.3);
  }

  /** Quick electric zap crackle while Stoney nibbles cables. */
  public playSpark(): void {
    this.tone(1320, 0, 0.05, 'sawtooth', 0.05, 580);
    this.tone(920, 0.03, 0.04, 'square', 0.04, 1540);
  }

  /** Two-note partner whistle to summon/command Stoney. */
  public playWhistle(): void {
    this.tone(880, 0.0, 0.09, 'sine', 0.1, 1175);
    this.tone(1046, 0.1, 0.12, 'sine', 0.11, 1396);
  }

  /** Hof-Alarm star escalation ping. */
  public playAlarmStar(stars: number): void {
    const base = 360 + stars * 55;
    this.tone(base, 0, 0.12, 'square', 0.08, base * 1.18);
    this.tone(base * 1.25, 0.11, 0.16, 'square', 0.08);
  }

  /** Loot pickup / Glitzerkram sparkle (rises in pitch with heist combo streak!). */
  public playLoot(combo = 1): void {
    const pitchMult = Math.pow(2, Math.min(6, Math.max(0, combo - 1) * 2) / 12);
    this.tone(659.25 * pitchMult, 0, 0.08, 'triangle', 0.1);
    this.tone(987.77 * pitchMult, 0.06, 0.14, 'sine', 0.11);
  }

  /** Golden 3-note fanfare when unlocking a Beutezug Trophy. */
  public playTrophy(): void {
    this.tone(523.25, 0, 0.12, 'triangle', 0.14);
    this.tone(659.25, 0.1, 0.12, 'triangle', 0.14);
    this.tone(783.99, 0.2, 0.16, 'triangle', 0.15);
    this.tone(1046.5, 0.3, 0.36, 'sine', 0.16);
  }

  /** Polite double Italian Vespa horn when road traffic brakes for the Hedgehog. */
  public playHonk(): void {
    this.tone(540, 0, 0.08, 'sawtooth', 0.045);
    this.tone(675, 0, 0.08, 'triangle', 0.05);
    this.tone(540, 0.12, 0.09, 'sawtooth', 0.045);
    this.tone(675, 0.12, 0.09, 'triangle', 0.05);
  }

  /** Crisp retro camera shutter click for Südtirol Postkarten. */
  public playShutter(): void {
    this.tone(1850, 0, 0.025, 'square', 0.07, 420);
    this.tone(920, 0.045, 0.035, 'triangle', 0.08, 1480);
  }

  /** Heavy metallic clang + power-down sweep when slamming Elon Maus's Cyber-Mäher MK-VI. */
  public playBossHit(ko = false): void {
    this.tone(145, 0, 0.22, 'sawtooth', 0.2, 52);
    this.tone(520, 0.02, 0.12, 'square', 0.1, 210);
    if (ko) {
      this.tone(330, 0.15, 0.35, 'sawtooth', 0.14, 92);
      this.tone(659.25, 0.28, 0.42, 'triangle', 0.16);
    }
  }

  /** Crisp mechanical brass safe-dial tumbler click. */
  public playDialClick(pinIndex: number): void {
    const f = 760 + pinIndex * 180;
    this.tone(f, 0, 0.045, 'square', 0.08, f * 1.15);
    this.tone(f * 1.5, 0.035, 0.055, 'triangle', 0.09);
  }

  /** Heavy vault bolt clunk + shimmering gold loot swell. */
  public playVaultOpen(): void {
    this.tone(130, 0, 0.16, 'triangle', 0.16, 85);
    this.tone(440, 0.12, 0.16, 'triangle', 0.12);
    this.tone(554.37, 0.2, 0.18, 'triangle', 0.13);
    this.tone(659.25, 0.28, 0.34, 'sine', 0.15);
  }

  /** Deep haunting underwater church bell of Alt-Graun (Reschensee legend). */
  public playSunkenBell(): void {
    this.tone(196.0, 0, 1.35, 'sine', 0.12); // G3 fundamental
    this.tone(392.0, 0.02, 1.1, 'triangle', 0.06); // G4 harmonic
    this.tone(587.33, 0.04, 0.85, 'sine', 0.045); // D5 bell overtone
    this.tone(233.08, 0.01, 0.9, 'sine', 0.05); // Minor third shimmer (bell partial)
  }

  /** Stone tones for the Mandln: each counted one a little higher, a hum in the fog, one low chord in the middle. */
  public playMandl(kind: 'count' | 'hum' | 'light' | 'heart', step: number): void {
    const minor = [0, 2, 3, 5, 7, 8, 10];
    const note = (base: number, n: number) => base * 2 ** ((minor[n % 7]! + 12 * Math.floor(n / 7)) / 12);
    if (kind === 'count') {
      this.tone(note(146.83, step - 1), 0, 1.5, 'sine', 0.085);
      this.tone(note(146.83, step - 1) * 2.76, 0.01, 0.5, 'sine', 0.018); // struck slate rings a little off key
    } else if (kind === 'hum') {
      this.tone(73.42, 0, 3.6, 'sine', 0.075, 71.5);
      this.tone(110.6, 0.4, 3, 'sine', 0.03, 109);
    } else if (kind === 'light') {
      this.tone(note(587.33, 6 - step), 0, 1.3, 'sine', 0.035);
      this.tone(note(293.66, 6 - step), 0.12, 1.6, 'sine', 0.04);
    } else {
      [73.42, 110, 146.83, 174.61].forEach((f, i) => this.tone(f, i * 0.09, 4.2, 'sine', 0.07 - i * 0.01));
    }
  }

  /** The small bell of St. Johann in Ranui, far away and in no hurry. */
  public playChapelBell(): void {
    this.tone(523.25, 0, 2.4, 'sine', 0.05);
    this.tone(1318.5, 0.005, 1.1, 'sine', 0.018);
    this.tone(622.25, 0.01, 1.7, 'sine', 0.02);
  }

  /** Oars, knocks and the silver trumpets of the Pragser Wildsee. */
  public playLake(kind: 'oar' | 'splash' | 'bump' | 'knock' | 'gate' | 'trumpet'): void {
    if (kind === 'oar') {
      this.tone(210, 0, 0.16, 'sine', 0.045, 95);
      this.tone(760, 0.06, 0.12, 'sine', 0.012, 320);
    } else if (kind === 'splash') {
      this.tone(320, 0, 0.2, 'sine', 0.06, 110);
      this.tone(980, 0.04, 0.16, 'sine', 0.018, 360);
      this.tone(640, 0.12, 0.14, 'sine', 0.014, 240);
    } else if (kind === 'bump') {
      this.tone(150, 0, 0.12, 'triangle', 0.13, 80);
      this.tone(95, 0.03, 0.16, 'square', 0.04, 60);
    } else if (kind === 'knock') {
      for (const at of [0, 0.32, 0.64]) {
        this.tone(190, at, 0.07, 'triangle', 0.15, 110);
        this.tone(95, at + 0.05, 0.4, 'sine', 0.05, 70);
      }
    } else if (kind === 'gate') {
      this.tone(58, 0, 1.6, 'triangle', 0.1, 74);
      [523.25, 783.99, 1174.66].forEach((f, i) => this.tone(f, 0.5 + i * 0.28, 2.2, 'sine', 0.03));
    } else {
      // Three calls, very far away, each answered by the rock.
      [[392, 0], [587.33, 0.42], [783.99, 0.84], [587.33, 1.9], [783.99, 2.3], [987.77, 2.72]].forEach(([f, at]) => {
        this.tone(f!, at!, 0.9, 'triangle', 0.045);
        this.tone(f! * 2, at! + 0.01, 0.6, 'sine', 0.016);
        this.tone(f!, at! + 0.55, 1.1, 'sine', 0.014);
      });
    }
  }

  /** Glass, wings and a whole rainbow at the Karersee. */
  public playKarer(kind: 'turn' | 'lit' | 'buzz' | 'splash' | 'rainbow'): void {
    if (kind === 'splash') this.playLake('splash');
    else if (kind === 'turn') {
      this.tone(1318.5, 0, 0.1, 'sine', 0.035, 1180);
      this.tone(2637, 0.01, 0.16, 'sine', 0.012);
    } else if (kind === 'lit') {
      [1046.5, 1318.5, 1975.5].forEach((f, i) => this.tone(f, i * 0.07, 0.9, 'sine', 0.03));
    } else if (kind === 'buzz') {
      this.tone(196, 0, 0.34, 'sawtooth', 0.022, 232);
      this.tone(203, 0.03, 0.34, 'sawtooth', 0.018, 226);
    } else {
      // Seven notes, one for each colour, and then all of them at once.
      const steps = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
      steps.forEach((f, i) => this.tone(f, 0.5 + i * 0.36, 2.6, 'sine', 0.036));
      steps.forEach((f, i) => { if (i % 2 === 0) this.tone(f / 2, 3.3, 3.4, 'triangle', 0.028); });
    }
  }

  /** The choir of Kastelruth: E, G, H, D, F from the lowest wire to the highest, as sparrows or as bells; a whistle, a pretzel on cobbles, five beaks. */
  public playSpatzen(kind: 'chirp' | 'bell' | 'whistle' | 'fall' | 'peck', line = 0): void {
    const f = [659.25, 783.99, 987.77, 1174.66, 1396.91][line] ?? 659.25;
    if (kind === 'chirp') {
      this.tone(f * 2, 0, 0.07, 'triangle', 0.05, f * 2.5);
      this.tone(f * 2.4, 0.07, 0.16, 'triangle', 0.055, f * 2);
      this.tone(f, 0.05, 0.22, 'sine', 0.035);
    } else if (kind === 'bell') {
      [0.5, 1, 1.19, 1.5, 2].forEach((k, i) => this.tone(f * 0.5 * k, 0, 2 - i * 0.28, 'sine', 0.05 / (1 + i * 0.6)));
    } else if (kind === 'whistle') {
      this.tone(1180, 0, 0.09, 'sine', 0.05, 1720);
      this.tone(1720, 0.09, 0.08, 'sine', 0.045, 1900);
    } else if (kind === 'fall') {
      this.tone(210, 0, 0.06, 'triangle', 0.06, 120);
    } else {
      for (let i = 0; i < 9; i++) this.tone(1500 + (i * 311) % 700, i * 0.07, 0.025, 'square', 0.02, 900);
    }
  }

  /** Hahn Solo and his guests: the next hour, a rooster, cutlery, glasses, sleep, forty-five euros, and four small wheels in the grass. */
  public playSonnenuhr(kind: 'tick' | 'crow' | 'eat' | 'clink' | 'snore' | 'cash' | 'cases'): void {
    if (kind === 'tick') {
      this.tone(1760, 0, 0.04, 'triangle', 0.035, 1500);
      this.tone(880, 0.05, 0.05, 'triangle', 0.03, 780);
    } else if (kind === 'crow') {
      // Ki-ke-ri-kiii: three short ones, and the one that needs a neck.
      ([[620, 0, 0.11, 700], [740, 0.15, 0.1, 690], [820, 0.29, 0.13, 900], [930, 0.46, 0.34, 1010], [1000, 0.78, 0.42, 560]] as const).forEach(([f, at, len, to]) => {
        this.tone(f, at, len, 'sawtooth', 0.045, to);
        this.tone(f * 2.01, at, len, 'triangle', 0.02, to * 2.01);
      });
    } else if (kind === 'eat') {
      [2350, 1980, 2640, 2100, 2480].forEach((f, i) => this.tone(f, i * 0.16 + (i % 2) * 0.05, 0.07, 'triangle', 0.028, f * 0.93));
    } else if (kind === 'clink') {
      [2093, 2489, 2217].forEach((f, i) => this.tone(f, i * 0.13, 0.7, 'sine', 0.034));
    } else if (kind === 'snore') {
      [0, 0.9].forEach(at => {
        this.tone(74, at, 0.5, 'sawtooth', 0.04, 92);
        this.tone(420, at + 0.52, 0.3, 'sine', 0.018, 300);
      });
    } else if (kind === 'cash') {
      this.tone(1318.5, 0, 0.08, 'square', 0.03);
      this.tone(1760, 0.09, 0.5, 'sine', 0.05);
      this.tone(2637, 0.09, 0.4, 'sine', 0.025);
    } else {
      for (let i = 0; i < 22; i++) this.tone(120 + (i * 37) % 60, i * 0.13, 0.05, 'square', 0.022, 90);
    }
  }

  /** The stamp pass: a stamp, a wooden key, a bell for silence, chisel on marble, a blackcap, concrete, and off you go. */
  public playWest(kind: 'stamp' | 'key' | 'bell' | 'chip' | 'sing' | 'clank' | 'go'): void {
    if (kind === 'stamp') {
      this.tone(150, 0, 0.12, 'triangle', 0.2, 58);
      this.tone(90, 0.02, 0.16, 'sine', 0.16, 48);
      this.tone(420, 0.16, 0.05, 'square', 0.02, 300);
    } else if (kind === 'key') {
      this.tone(880, 0, 0.035, 'square', 0.04, 520);
      this.tone(240, 0.012, 0.06, 'triangle', 0.09, 150);
    } else if (kind === 'bell') {
      [523.25, 1046.5, 1254].forEach((f, i) => this.tone(f, 0, 2.6 - i * 0.6, 'sine', 0.05 / (i + 1)));
    } else if (kind === 'chip') {
      this.tone(2100, 0, 0.05, 'square', 0.035, 1500);
      this.tone(3150, 0.01, 0.12, 'sine', 0.02);
      this.tone(130, 0, 0.12, 'triangle', 0.14, 60);
    } else if (kind === 'sing') {
      // A blackcap: a hurried chatter, and then the clear part everybody stops for.
      [2300, 2750, 2480, 2900, 2600].forEach((f, i) => this.tone(f, 0.9 + i * 0.07, 0.06, 'sine', 0.02, f * 1.08));
      [2093, 2637, 2349, 3136, 2794, 2093].forEach((f, i) => this.tone(f, 1.35 + i * 0.17, 0.2, 'sine', 0.035, f * 0.97));
    } else if (kind === 'clank') {
      this.tone(210, 0, 0.3, 'square', 0.05, 180);
      this.tone(97, 0, 0.5, 'triangle', 0.16, 70);
    } else {
      this.tone(660, 0, 0.1, 'triangle', 0.07);
      this.tone(990, 0.12, 0.2, 'triangle', 0.07);
    }
  }

  /** Authentic rhythmic wooden Vinschgau Waalschelle water-hammer „klack!“. */
  public playWaalKlack(): void {
    this.tone(620, 0, 0.04, 'triangle', 0.09, 260);
    this.tone(310, 0.015, 0.045, 'square', 0.04, 180);
  }

  /** Spooky South Tyrolean Krampus / Tuifl cowbell rattle! */
  public playKrampusRattle(): void {
    this.tone(420, 0, 0.09, 'square', 0.09, 390);
    this.tone(540, 0.08, 0.09, 'square', 0.09, 510);
    this.tone(390, 0.16, 0.12, 'sawtooth', 0.1, 220);
  }

  /** Cheerful distant Musikkapelle Zeltfest brass oompah cadence! */
  public playBrassOompah(): void {
    this.tone(130.81, 0, 0.16, 'triangle', 0.08); // Tuba C3
    this.tone(261.63, 0.18, 0.12, 'sawtooth', 0.04); // Brass chord C4
    this.tone(329.63, 0.18, 0.12, 'triangle', 0.045); // E4
    this.tone(196.0, 0.34, 0.16, 'triangle', 0.08); // Tuba G3
    this.tone(392.0, 0.52, 0.14, 'triangle', 0.05); // G4
  }

  /** Hedgehog Kugel-Schub crate break thump. */
  public playRollRam(): void {
    this.tone(160, 0, 0.14, 'triangle', 0.18, 65);
    this.tone(320, 0.03, 0.08, 'square', 0.06, 120);
  }

  /** Region arrival card sting. */
  public playRegionCard(): void {
    this.tone(329.63, 0, 0.2, 'triangle', 0.1);
    this.tone(493.88, 0.14, 0.34, 'sine', 0.12);
  }

  /** Gentle chime for Rosi's Ruhepuls calm breath hit. */
  public playCalmBreath(stepIndex: number): void {
    const notes = [392, 349.23, 293.66, 261.63];
    const f = notes[Math.min(notes.length - 1, stepIndex)]!;
    this.tone(f, 0, 0.38, 'sine', 0.12);
    this.tone(f * 1.5, 0.08, 0.32, 'triangle', 0.06);
  }

  /** Crisp Buschenschank card slap onto the wooden wine barrel. */
  public playCardSlap(): void {
    this.tone(240, 0, 0.045, 'triangle', 0.14, 110);
    this.tone(540, 0.01, 0.03, 'square', 0.045, 220);
  }

  /** Heavy wooden barrel knock when bidding („Ausschaffen / Bieten!“). */
  public playBarrelKnock(): void {
    this.tone(135, 0, 0.11, 'triangle', 0.19, 72);
    this.tone(128, 0.14, 0.13, 'triangle', 0.21, 68);
  }

  /** Trick resolution sting: bright Eisacktal chord for our team, gruff badger thud for rivals. */
  public playTrickWin(ours: boolean): void {
    if (ours) {
      this.tone(440, 0, 0.11, 'triangle', 0.12);
      this.tone(554.37, 0.08, 0.16, 'sine', 0.12);
    } else {
      this.tone(220, 0, 0.12, 'sawtooth', 0.07, 175);
      this.tone(165, 0.1, 0.16, 'triangle', 0.1, 130);
    }
  }

  /** Crisp metallic Antholz Biathlon target disc clack (hit flips black -> white!). */
  public playBiathlonHit(hit: boolean): void {
    if (hit) {
      this.tone(920, 0, 0.05, 'triangle', 0.14, 1480);
      this.tone(1320, 0.04, 0.1, 'sine', 0.11);
    } else {
      this.tone(190, 0, 0.14, 'sawtooth', 0.09, 120);
    }
  }

  /** Gentle electric Vinschger Bahn two-tone alpine rail chime. */
  public playTrainChime(): void {
    this.tone(587.33, 0, 0.14, 'sine', 0.07);
    this.tone(783.99, 0.14, 0.22, 'sine', 0.07);
  }
}
