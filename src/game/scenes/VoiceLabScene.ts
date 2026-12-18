import * as Phaser from 'phaser';
import { resolveAsepriteFiles } from '../art/artFiles';
import {
  ANIMAL_VOICE_IDS,
  ANIMAL_VOICES,
  SAMPLE_CONVERSATIONS,
  renderConversation,
  renderUtterance,
  type AnimalVoiceId,
  type ConversationTurnTiming,
  type SyllableTiming,
  type VoiceMood
} from '../systems/AnimalVoices';
import {
  buildVoiceBank,
  encodeWav,
  renderConversationFromVoiceBank,
  renderUtteranceFromVoiceBank,
  transformPreparedVoice,
  type VoiceBank
} from '../systems/VoiceTransformer';
import { StoryEventAudio } from '../systems/StoryEventAudio';

interface SpriteSpec {
  readonly path: string;
  readonly clip: string;
  readonly cx: number;
  readonly cy: number;
  readonly scale: number;
}

const SPRITE_SPECS: Record<AnimalVoiceId, SpriteSpec> = {
  hedgehog: { path: 'characters/hedgehog_juvenile_opt', clip: 'walk_sw', cx: 24.0, cy: 22.5, scale: 1.85 },
  dormouse: { path: 'creatures/dormouse', clip: 'eat_sw', cx: 82.0, cy: 76.5, scale: 1.75 },
  wood_mouse: { path: 'creatures/wood_mouse', clip: 'hop_sw', cx: 79.5, cy: 83.5, scale: 2.25 },
  owl: { path: 'characters/owl_v9', clip: 'owl_scan_sw', cx: 68.0, cy: 66.5, scale: 0.72 },
  fox: { path: 'characters/fox_v9', clip: 'fox_walk_sw', cx: 61.5, cy: 51.0, scale: 0.85 },
  badger: { path: 'characters/badger_v9', clip: 'badger_walk_sw', cx: 69.5, cy: 45.5, scale: 0.92 },
  dog: { path: 'characters/dog_v9', clip: 'trot_sw', cx: 56.0, cy: 44.5, scale: 0.9 },
  frog: { path: 'creatures/garden_frog_v9', clip: 'hop_sw', cx: 35.5, cy: 30.0, scale: 1.35 },
  blackbird: { path: 'creatures/bird_blackbird', clip: 'sing_sw', cx: 52.0, cy: 50.5, scale: 1.42 },
  moth: { path: 'creatures/moth', clip: 'fly_sw', cx: 23.5, cy: 22.5, scale: 2.75 },
  cat: { path: 'characters/cat', clip: 'idle_sw', cx: 56, cy: 52, scale: 0.95 },
  marten: { path: 'characters/marten', clip: 'idle_sw', cx: 56, cy: 54, scale: 1 },
  hen: { path: 'characters/hen', clip: 'idle_sw', cx: 84, cy: 84, scale: 0.68 },
  sparrow: { path: 'creatures/bird_sparrow', clip: 'hop_sw', cx: 52, cy: 50.5, scale: 1.42 },
  snail: { path: 'creatures/garden_snail_v9', clip: 'crawl_sw', cx: 32, cy: 42, scale: 1.7 },
  bat: { path: 'creatures/bat', clip: 'fly_sw', cx: 36, cy: 34, scale: 1.4 },
  mole: { path: 'creatures/mole', clip: 'walk_sw', cx: 36, cy: 38, scale: 2.2 },
  marmot: { path: 'creatures/marmot', clip: 'idle_sw', cx: 72, cy: 76, scale: 1.2 },
  raven: { path: 'creatures/bird_raven', clip: 'hop_sw', cx: 52, cy: 50, scale: 1.15 },
  burying_beetle: { path: 'creatures/burying_beetle', clip: 'dig_sw', cx: 34, cy: 40, scale: 2.3 },
  salamander: { path: 'creatures/salamander', clip: 'crawl_sw', cx: 40, cy: 38, scale: 1.65 },
  lizard: { path: 'creatures/lizard', clip: 'idle_sw', cx: 40, cy: 38, scale: 1.65 },
  squirrel: { path: 'creatures/squirrel', clip: 'eat_sw', cx: 81, cy: 72, scale: 1.1 },
  spider: { path: 'creatures/garden_spider', clip: 'crawl_sw', cx: 14, cy: 17, scale: 2.6 },
  roe_deer: { path: 'creatures/roe_deer', clip: 'idle_sw', cx: 80, cy: 104, scale: 0.62 },
  boar: { path: 'creatures/boar', clip: 'idle_sw', cx: 88, cy: 82, scale: 0.72 },
  hare: { path: 'creatures/hare', clip: 'idle_sw', cx: 80, cy: 84, scale: 0.72 },
  hare_buck: { path: 'creatures/hare_buck', clip: 'idle_sw', cx: 80, cy: 84, scale: 0.72 }
};

const MOOD_LABELS: ReadonlyArray<readonly [VoiceMood, string]> = [
  ['neutral', 'Neutral'],
  ['curious', 'Neugierig'],
  ['excited', 'Aufgeregt'],
  ['cautious', 'Vorsichtig'],
  ['sleepy', 'Schläfrig'],
  ['warm', 'Warm']
];

type VoiceSourceMode = 'synth' | 'voice_direct' | 'voice_syllables';

const COLUMNS = 14;
const CARD = { w: 82, h: 146, gapX: 5, gapY: 12 };
const cardCenter = (i: number) => ({
  x: 28 + CARD.w / 2 + (i % COLUMNS) * (CARD.w + CARD.gapX),
  y: 86 + CARD.h / 2 + Math.floor(i / COLUMNS) * (CARD.h + CARD.gapY)
});

interface ActivePlayback {
  readonly startedAt: number;
  readonly durationSec: number;
  readonly turns: readonly ConversationTurnTiming[];
}

interface LastRenderedAudio {
  readonly filename: string;
  readonly channels: readonly Float32Array[];
  readonly sampleRate: number;
}

/**
 * Interactive prototype scene (`?scene=voices`) for auditioning procedural
 * animal languages AND transforming your own recorded voice into any animal.
 */
export class VoiceLabScene extends Phaser.Scene {
  private audio: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private playback: ActivePlayback | null = null;
  private mood: VoiceMood = 'neutral';
  private sourceMode: VoiceSourceMode = 'synth';
  private customLine = '';

  private voiceBank: VoiceBank | null = null;
  private lastAudio: LastRenderedAudio | null = null;
  private recorder: MediaRecorder | null = null;
  private micStream: MediaStream | null = null;
  private recordStartedAt = 0;

  private readonly sprites = new Map<AnimalVoiceId, { sprite: Phaser.GameObjects.Sprite; baseY: number; index: number }>();
  private readonly moodButtons = new Map<VoiceMood, { bg: Phaser.GameObjects.Graphics; rect: Phaser.Geom.Rectangle; label: Phaser.GameObjects.Text }>();
  private highlight!: Phaser.GameObjects.Graphics;
  private speakerLabel!: Phaser.GameObjects.Text;
  private bubbleText!: Phaser.GameObjects.Text;

  private controlDock?: HTMLDivElement;
  private projectBtn?: HTMLButtonElement;
  private projectTake?: { mono: Float32Array; sampleRate: number };
  private saving = false;
  private recordBtn?: HTMLButtonElement;
  private playRawBtn?: HTMLButtonElement;
  private playCleanBtn?: HTMLButtonElement;
  private downloadBtn?: HTMLButtonElement;
  private strengthControl?: HTMLLabelElement;
  private strength = 1;
  private modeSelect?: HTMLSelectElement;
  private voiceStatus?: HTMLSpanElement;

  constructor() {
    super('VoiceLabScene');
  }

  preload(): void {
    for (const id of ANIMAL_VOICE_IDS) {
      const spec = SPRITE_SPECS[id];
      const [png, json] = resolveAsepriteFiles({ png: `${spec.path}.png`, json: `${spec.path}.json` });
      if (png && json) this.load.aseprite(spec.path, png, json);
    }
  }

  create(): void {
    document.getElementById('loading')?.remove();
    document.title = 'Tiersprachen · IGEL';
    this.cameras.main.setBackgroundColor(0x19382f);

    const addText = (x: number, y: number, label: string, size: number, color: string, bold = true) =>
      this.add
        .text(x, y, label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: `${size}px`,
          fontStyle: bold ? 'bold' : 'normal',
          color
        })
        .setOrigin(0.5)
        .setDepth(3000);

    addText(28, 28, 'Tiersprachen · Stimm-Labor', 25, '#fff3ce').setOrigin(0, 0.5);
    addText(
      28,
      54,
      'Nimm unten deine Stimme auf (oder lade eine Datei) und klicke ein Tier – oder hör dir Gespräche an',
      14,
      '#c7ddba',
      false
    ).setOrigin(0, 0.5);

    // Mood pills along top right.
    let pillX = 635;
    for (const [moodId, label] of MOOD_LABELS) {
      const w = Math.max(88, label.length * 9 + 24);
      const rect = new Phaser.Geom.Rectangle(pillX, 16, w, 30);
      const bg = this.add.graphics().setDepth(2900);
      const txt = addText(rect.centerX, rect.centerY, label, 13, '#fff3ce');
      this.moodButtons.set(moodId, { bg, rect, label: txt });
      this.add
        .zone(rect.centerX, rect.centerY, w, 30)
        .setDepth(3200)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          this.mood = moodId;
          this.refreshMoodPills();
        });
      pillX += w + 8;
    }
    this.refreshMoodPills();

    this.highlight = this.add.graphics().setDepth(3100);

    // Animal cards, two rows.
    ANIMAL_VOICE_IDS.forEach((id, i) => {
      const profile = ANIMAL_VOICES[id];
      const spec = SPRITE_SPECS[id];
      const { x, y } = cardCenter(i);
      const night = id === 'owl' || id === 'moth' || id === 'badger' || id === 'bat';
      const bgColor = night ? 0x2c4a58 : [0xe8e5c4, 0xd7e2bb, 0xe9dbb9][i % 3]!;
      const card = this.add.graphics().setDepth(-10);
      card.fillStyle(bgColor).fillRoundedRect(x - CARD.w / 2, y - CARD.h / 2, CARD.w, CARD.h, 12);
      card.fillStyle(night ? 0x0f1f27 : 0x435f37, night ? 0.34 : 0.14).fillEllipse(x, y + 16, 92, 11);

      addText(x, y + 38, profile.name, 13, night ? '#fff5ce' : '#203b30');
      addText(x, y + 57, profile.characterHint.split(' · ').at(-1)!, 10, night ? '#c6d9dc' : '#4a6453', false);

      const baseY = y - 14;
      const sprite = this.add.sprite(x, baseY, spec.path, 0).setDepth(500);
      sprite.setOrigin(spec.cx / sprite.width, spec.cy / sprite.height).setScale(spec.scale);
      sprite.anims.createFromAseprite(spec.path, [spec.clip]);
      sprite.play({ key: spec.clip, repeat: -1 });
      this.sprites.set(id, { sprite, baseY, index: i });

      this.add
        .zone(x, y, CARD.w, CARD.h)
        .setDepth(3200)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.speakSingle(id));
    });

    // Conversation buttons row.
    addText(28, 418, 'Gespräche zwischen Tieren:', 15, '#fff3ce').setOrigin(0, 0.5);
    SAMPLE_CONVERSATIONS.forEach((conv, idx) => {
      const bw = 282;
      const bx = 28 + idx * (bw + 16);
      const by = 436;
      const bh = 52;
      const g = this.add.graphics().setDepth(2800);
      g.fillStyle(0x275043).fillRoundedRect(bx, by, bw, bh, 10);
      g.lineStyle(1.5, 0x5c8b75).strokeRoundedRect(bx, by, bw, bh, 10);
      addText(bx + 14, by + 18, conv.title, 15, '#fff3ce').setOrigin(0, 0.5);
      addText(bx + 14, by + 37, conv.subtitle, 12, '#b9d6c0', false).setOrigin(0, 0.5);
      this.add
        .zone(bx + bw / 2, by + bh / 2, bw, bh)
        .setDepth(3200)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.playConversation(idx));
    });

    // Live speech bubble panel.
    const panel = this.add.graphics().setDepth(2800);
    panel.fillStyle(0x112721, 0.94).fillRoundedRect(28, 504, 1224, 114, 14);
    panel.lineStyle(2, 0x4c7966).strokeRoundedRect(28, 504, 1224, 114, 14);

    this.speakerLabel = addText(50, 529, 'Bereit · Klicke ein Tier oder nimm deine Stimme auf', 16, '#ffd27d').setOrigin(0, 0.5);
    this.bubbleText = this.add
      .text(
        50,
        553,
        'Tipp: Klicke „🎙 Aufnehmen“, sprich ein paar Fantasie-Silben oder einen Satz – danach verwandelt jedes Tier deine Stimme!',
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '19px',
          color: '#f2f5e4',
          wordWrap: { width: 1180 }
        }
      )
      .setOrigin(0, 0)
      .setDepth(3000);

    this.buildControlDock();

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLSelectElement) {
        return;
      }
      if (event.key === ' ') this.stopPlayback();
    });

    this.events.once('shutdown', () => {
      this.stopRecording(true);
      this.stopPlayback();
      this.controlDock?.remove();
      void this.audio?.close();
    });
  }

  private buildControlDock(): void {
    const dock = document.createElement('div');
    dock.style.cssText =
      'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);display:flex;flex-wrap:wrap;gap:8px;align-items:center;' +
      'justify-content:center;width:max-content;max-width:min(94vw,1220px);background:rgba(15,35,30,0.95);border:1px solid #4c7966;' +
      'border-radius:12px;padding:8px 12px;z-index:20;font-family:system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.35);';

    const btnCss =
      'background:#254d40;color:#fff6dc;border:1px solid #5c8b75;border-radius:7px;padding:6px 11px;font-size:13px;' +
      'font-weight:600;cursor:pointer;white-space:nowrap;';

    const recordBtn = document.createElement('button');
    recordBtn.type = 'button';
    recordBtn.textContent = '🎙 Aufnehmen';
    recordBtn.style.cssText = btnCss + 'background:#8e342d;border-color:#d16c62;';
    recordBtn.onclick = () => {
      if (this.recorder) this.stopRecording(false);
      else void this.startRecording();
    };

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'audio/*';
    fileInput.hidden = true;
    fileInput.onchange = () => {
      const file = fileInput.files?.[0];
      if (file) void this.loadAudioBlob(file, file.name);
      fileInput.value = '';
    };

    const uploadBtn = document.createElement('button');
    uploadBtn.type = 'button';
    uploadBtn.textContent = '📂 Audio laden';
    uploadBtn.style.cssText = btnCss;
    uploadBtn.onclick = () => fileInput.click();

    const modeSelect = document.createElement('select');
    modeSelect.style.cssText =
      'background:#1b3b32;color:#fff6dc;border:1px solid #5c8b75;border-radius:7px;padding:6px 8px;font-size:13px;font-weight:600;';
    modeSelect.append(
      new Option('Modus: Synth (Text)', 'synth'),
      new Option('Modus: Deine Stimme (Direkt)', 'voice_direct'),
      new Option('Modus: Deine Stimme (Silben-Sprache)', 'voice_syllables')
    );
    modeSelect.value = this.sourceMode;
    modeSelect.onchange = () => {
      this.sourceMode = modeSelect.value as VoiceSourceMode;
      this.refreshVoiceControls();
    };

    const strengthControl = document.createElement('label');
    strengthControl.style.cssText = 'color:#fff6dc;font-size:13px;white-space:nowrap;';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(Math.round(this.strength * 100));
    slider.style.cssText = 'vertical-align:middle;width:105px;accent-color:#ffc767;';
    const value = document.createElement('span');
    value.textContent = slider.value + '%';
    slider.oninput = () => {
      this.strength = Number(slider.value) / 100;
      value.textContent = slider.value + '%';
    };
    strengthControl.append('Tierstimme ', slider, value);
    this.strengthControl = strengthControl;

    const playRawBtn = document.createElement('button');
    playRawBtn.type = 'button';
    playRawBtn.textContent = '🔊 Original';
    playRawBtn.style.cssText = btnCss;
    playRawBtn.disabled = true;
    playRawBtn.onclick = () => this.previewTake(false);
    const playCleanBtn = document.createElement('button');
    playCleanBtn.type = 'button';
    playCleanBtn.textContent = '🔊 Bereinigt';
    playCleanBtn.style.cssText = btnCss;
    playCleanBtn.onclick = () => this.previewTake(true);
    this.playCleanBtn = playCleanBtn;

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.textContent = '💾 WAV';
    downloadBtn.style.cssText = btnCss;
    downloadBtn.disabled = true;
    downloadBtn.onclick = () => this.downloadLastWav();

    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.placeholder = 'Optionaler Text für Synth / Silben-Sprache…';
    textInput.style.cssText =
      'width:min(28vw,280px);background:#1b3b32;color:#fff6dc;border:1px solid #4e7e6a;border-radius:7px;padding:6px 9px;font-size:13px;';
    textInput.oninput = () => {
      this.customLine = textInput.value.trim();
    };

    const status = document.createElement('span');
    status.style.cssText = 'color:#b9d6c0;font-size:12px;min-width:110px;';
    status.textContent = 'Noch keine Aufnahme';

    const back = document.createElement('a');
    back.href = './';
    back.textContent = '← Menü';
    back.style.cssText =
      'color:#ffe09c;text-decoration:none;font-size:13px;font-weight:600;padding:6px 9px;border:1px solid #4e7e6a;border-radius:7px;';

    dock.append(recordBtn, uploadBtn, fileInput, modeSelect, strengthControl, playRawBtn, playCleanBtn, downloadBtn, textInput, status, back);
    if (import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
      const save = document.createElement('button');
      save.type = 'button';
      save.textContent = 'Original im Projekt speichern';
      save.style.cssText = btnCss + 'background:#396542;';
      save.onclick = () => void this.saveProjectTake();
      this.projectBtn = save;
      downloadBtn.before(save);
    }
    document.body.appendChild(dock);

    this.controlDock = dock;
    this.recordBtn = recordBtn;
    this.playRawBtn = playRawBtn;
    this.downloadBtn = downloadBtn;
    this.modeSelect = modeSelect;
    this.voiceStatus = status;
    this.refreshVoiceControls();
  }

  private refreshVoiceControls(): void {
    const hasVoice = Boolean(this.voiceBank);
    if (this.projectBtn) {
      this.projectBtn.disabled = !this.projectTake || this.saving;
      this.projectBtn.style.opacity = this.projectBtn.disabled ? '0.5' : '1';
      this.projectBtn.textContent = this.saving ? 'Speichere…' : 'Original im Projekt speichern';
    }
    if (this.strengthControl) this.strengthControl.hidden = !hasVoice || this.sourceMode !== 'voice_direct';
    for (const button of [this.playRawBtn, this.playCleanBtn]) {
      if (!button) continue;
      button.disabled = !this.projectTake;
      button.style.opacity = this.projectTake ? '1' : '0.45';
    }
    if (this.downloadBtn) {
      const canSave = Boolean(this.lastAudio);
      this.downloadBtn.disabled = !canSave;
      this.downloadBtn.style.opacity = canSave ? '1' : '0.45';
    }
    if (this.modeSelect) {
      this.modeSelect.options[1]!.disabled = !hasVoice;
      this.modeSelect.options[2]!.disabled = !hasVoice;
      if (!hasVoice && this.sourceMode !== 'synth') {
        this.sourceMode = 'synth';
      }
      this.modeSelect.value = this.sourceMode;
    }
  }

  private async saveProjectTake(): Promise<void> {
    const take = this.projectTake;
    if (!take || this.saving || !this.voiceStatus) return;
    this.saving = true;
    this.refreshVoiceControls();
    try {
      const wav = encodeWav([take.mono], take.sampleRate);
      const response = await fetch('/api/voice-takes', {
        method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: new Uint8Array(wav)
      });
      if (!response.ok) throw new Error(String(response.status));
      const { name } = await response.json();
      if (take === this.projectTake) this.voiceStatus.textContent = 'Gespeichert: voice-takes/' + name;
    } catch (error) {
      if (take === this.projectTake) this.voiceStatus.textContent = error instanceof Error && error.message === '413'
        ? 'Aufnahme zu groß (max. 32 MB).' : 'Speichern fehlgeschlagen. Bitte erneut versuchen.';
    } finally {
      this.saving = false;
      this.refreshVoiceControls();
    }
  }

  private async startRecording(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      if (this.voiceStatus) this.voiceStatus.textContent = 'Mikrofon hier nicht verfügbar – nutze „Audio laden“.';
      return;
    }
    this.stopPlayback();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      this.micStream = stream;
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      this.recorder = recorder;
      this.recordStartedAt = performance.now();

      recorder.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        if (this.micStream === stream) this.releaseMic();
        if (this.recorder === recorder) this.stopRecording(false);
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          void this.loadAudioBlob(blob, 'Mikrofon-Aufnahme');
        }
      };

      recorder.start();
      this.projectTake = undefined;
      this.refreshVoiceControls();
      if (this.recordBtn) {
        this.recordBtn.textContent = '⏹ Stopp';
        this.recordBtn.style.background = '#c83f35';
      }
      if (this.voiceStatus) this.voiceStatus.textContent = 'Aufnahme läuft… sprich jetzt!';
    } catch {
      this.recorder = null;
      this.releaseMic();
      if (this.voiceStatus) this.voiceStatus.textContent = 'Mikrofon-Zugriff abgelehnt.';
    }
  }

  private stopRecording(discard: boolean): void {
    const rec = this.recorder;
    this.recorder = null;
    if (discard && rec) {
      rec.onstop = null;
      rec.ondataavailable = null;
    }
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
        this.releaseMic();
      } catch {
        this.releaseMic();
      }
    } else {
      this.releaseMic();
    }
    if (this.recordBtn) {
      this.recordBtn.textContent = '🎙 Aufnehmen';
      this.recordBtn.style.background = '#8e342d';
    }
  }

  private releaseMic(): void {
    for (const track of this.micStream?.getTracks() ?? []) track.stop();
    this.micStream = null;
  }

  private async loadAudioBlob(blob: Blob, label: string): Promise<void> {
    const ctx = this.ensureAudio();
    if (!ctx) {
      if (this.voiceStatus) this.voiceStatus.textContent = 'Audio-Kontext nicht bereit.';
      return;
    }
    this.projectTake = undefined;
    this.refreshVoiceControls();
    if (this.voiceStatus) this.voiceStatus.textContent = 'Analysiere Stimme…';
    try {
      const arrayBuf = await blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const frames = decoded.length;
      const mono = new Float32Array(frames);
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const ch = decoded.getChannelData(c);
        for (let i = 0; i < frames; i++) mono[i] = mono[i]! + ch[i]! / decoded.numberOfChannels;
      }
      const bank = buildVoiceBank(mono, decoded.sampleRate);
      if (!bank.raw.some(sample => Math.abs(sample) > 0.001)) {
        if (this.voiceStatus) this.voiceStatus.textContent = 'Kein Ton erkannt. Bitte erneut aufnehmen.';
        return;
      }
      this.stopPlayback();
      this.lastAudio = null;
      this.voiceBank = bank;
      this.projectTake = { mono, sampleRate: decoded.sampleRate };
      if (this.sourceMode === 'synth') this.sourceMode = 'voice_direct';
      const sec = (bank.raw.length / bank.sampleRate).toFixed(1);
      if (this.voiceStatus) {
        this.voiceStatus.textContent = `${label}: ${sec} s · ${bank.syllables.length} Silben`;
      }
      this.speakerLabel.setText('Stimme bereit! Klicke jetzt ein Tier an');
      this.bubbleText.setText(
        `Aufnahme geladen (${sec} s, ${bank.syllables.length} erkannte Silben). Im Modus „Direkt“ wird dein ganzer Take verwandelt; in „Silben-Sprache“ spricht deine Stimme alle Sätze & Gespräche!`
      );
      this.refreshVoiceControls();
    } catch {
      if (this.voiceStatus) this.voiceStatus.textContent = 'Audio konnte nicht gelesen werden.';
    }
  }

  private previewTake(clean: boolean): void {
    if (!this.projectTake || !this.voiceBank) return;
    this.stopPlayback();
    const samples = clean ? this.voiceBank.raw : this.projectTake.mono;
    const rate = clean ? this.voiceBank.sampleRate : this.projectTake.sampleRate;
    this.playMono(this.ensureAudio(), samples, rate, clean ? 'stimme-bereinigt.wav' : 'stimme-original.wav');
    this.speakerLabel.setText(clean ? 'Bereinigte Aufnahme' : 'Original-Aufnahme');
    this.bubbleText.setText('Alle Tierstimmen verwenden die bereinigte Aufnahme.');
  }

  private downloadLastWav(): void {
    if (!this.lastAudio) return;
    const wavBytes = encodeWav(this.lastAudio.channels, this.lastAudio.sampleRate);
    const copy = new Uint8Array(wavBytes.byteLength);
    copy.set(wavBytes);
    const blob = new Blob([copy], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = this.lastAudio.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  private refreshMoodPills(): void {
    for (const [moodId, item] of this.moodButtons) {
      const active = moodId === this.mood;
      item.bg.clear();
      item.bg
        .fillStyle(active ? 0xffc767 : 0x264b3f)
        .fillRoundedRect(item.rect.x, item.rect.y, item.rect.width, item.rect.height, 8);
      item.label.setColor(active ? '#1a3128' : '#e6f0da');
    }
  }

  private ensureAudio(): AudioContext | null {
    this.audio ??= StoryEventAudio.startContext();
    if (this.audio && this.audio.state !== 'running') {
      void this.audio.resume().catch(() => {});
    }
    return this.audio;
  }

  private stopPlayback(): void {
    try {
      this.activeSource?.stop();
    } catch {
      /* Already ended. */
    }
    this.activeSource = null;
    this.playback = null;
    this.highlight.clear();
    for (const entry of this.sprites.values()) {
      entry.sprite.y = entry.baseY;
    }
  }

  private speakSingle(id: AnimalVoiceId): void {
    this.stopPlayback();
    const ctx = this.ensureAudio();
    const profile = ANIMAL_VOICES[id];

    // Mode 1: Transform the user's entire recorded take directly into this animal.
    if (this.sourceMode === 'voice_direct' && this.voiceBank) {
      const transformed = transformPreparedVoice(this.voiceBank.raw, id, {
        mood: this.mood, strength: this.strength
      });
      this.playMono(ctx, transformed.samples, transformed.sampleRate, `${id}-take.wav`);
      const text = `Deine Aufnahme als ${profile.name} (${transformed.durationSec.toFixed(1)} s)`;
      const syllables: SyllableTiming[] = [
        { startSec: 0, endSec: transformed.durationSec, charStart: 0, charEnd: text.length, text, stress: 1 }
      ];
      this.playback = {
        startedAt: this.time.now / 1000,
        durationSec: transformed.durationSec,
        turns: [
          {
            index: 0,
            speaker: id,
            text,
            mood: this.mood,
            pan: 0,
            startSec: 0,
            endSec: transformed.durationSec,
            syllables
          }
        ]
      };
      return;
    }

    // Mode 2 & 3: Speak written text either via user's voice syllable bank or pure synth.
    const line = this.customLine || profile.sampleLine;
    const utt =
      this.sourceMode === 'voice_syllables' && this.voiceBank
        ? renderUtteranceFromVoiceBank(this.voiceBank, id, line, { mood: this.mood })
        : renderUtterance(id, line, { mood: this.mood });

    this.playMono(ctx, utt.samples, utt.sampleRate, `${id}-${this.sourceMode}.wav`);
    this.playback = {
      startedAt: this.time.now / 1000,
      durationSec: utt.durationSec,
      turns: [
        {
          index: 0,
          speaker: id,
          text: line,
          mood: this.mood,
          pan: 0,
          startSec: 0,
          endSec: utt.durationSec,
          syllables: utt.syllables
        }
      ]
    };
  }

  private playMono(ctx: AudioContext | null, samples: Float32Array, sampleRate: number, filename: string): void {
    this.lastAudio = { filename, channels: [samples], sampleRate };
    this.refreshVoiceControls();
    if (!ctx) return;
    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
    this.activeSource = src;
  }

  private playConversation(index: number): void {
    this.stopPlayback();
    const conv = SAMPLE_CONVERSATIONS[index];
    if (!conv) return;
    const ctx = this.ensureAudio();
    const useBank = this.voiceBank && this.sourceMode !== 'synth';
    const rendered = useBank
      ? renderConversationFromVoiceBank(this.voiceBank!, conv.turns)
      : renderConversation(conv.turns);

    this.lastAudio = {
      filename: `${conv.id}-${useBank ? 'stimme' : 'synth'}.wav`,
      channels: [rendered.left, rendered.right],
      sampleRate: rendered.sampleRate
    };
    this.refreshVoiceControls();

    if (ctx) {
      const buffer = ctx.createBuffer(2, rendered.left.length, rendered.sampleRate);
      buffer.getChannelData(0).set(rendered.left);
      buffer.getChannelData(1).set(rendered.right);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
      this.activeSource = src;
    }
    this.playback = {
      startedAt: this.time.now / 1000,
      durationSec: rendered.durationSec,
      turns: rendered.turns
    };
  }

  update(): void {
    if (this.recorder && this.voiceStatus) {
      const sec = ((performance.now() - this.recordStartedAt) / 1000).toFixed(1);
      this.voiceStatus.textContent = `● Aufnahme: ${sec} s`;
    }

    for (const entry of this.sprites.values()) {
      entry.sprite.y = entry.baseY;
    }
    if (!this.playback) return;

    const elapsed = this.time.now / 1000 - this.playback.startedAt;
    if (elapsed > this.playback.durationSec + 0.35) {
      this.highlight.clear();
      this.playback = null;
      return;
    }

    let activeTurn: ConversationTurnTiming | undefined;
    for (const turn of this.playback.turns) {
      if (elapsed >= turn.startSec) activeTurn = turn;
    }
    if (!activeTurn) return;

    const profile = ANIMAL_VOICES[activeTurn.speaker];
    const moodName = MOOD_LABELS.find(([m]) => m === activeTurn.mood)?.[1] ?? activeTurn.mood;
    const modeTag =
      this.sourceMode === 'voice_direct'
        ? 'Deine Stimme · Direkt'
        : this.sourceMode === 'voice_syllables' && this.voiceBank
          ? 'Deine Stimme · Silben'
          : 'Synth';
    this.speakerLabel.setText(`${profile.name} (${moodName}) · ${modeTag}`);

    let revealedChars = 0;
    let activeSyllable: SyllableTiming | undefined;
    for (const syl of activeTurn.syllables) {
      if (elapsed >= syl.startSec) {
        revealedChars = Math.max(revealedChars, syl.charEnd);
        if (elapsed <= syl.endSec) activeSyllable = syl;
      }
    }
    if (elapsed >= activeTurn.endSec) revealedChars = activeTurn.text.length;
    this.bubbleText.setText(
      this.sourceMode === 'voice_direct' ? activeTurn.text : `„${activeTurn.text.slice(0, revealedChars)}“`
    );

    const entry = this.sprites.get(activeTurn.speaker);
    if (entry) {
      const { x, y } = cardCenter(entry.index);
      this.highlight
        .clear()
        .lineStyle(3.5, 0xffc767)
        .strokeRoundedRect(x - CARD.w / 2, y - CARD.h / 2, CARD.w, CARD.h, 12);
      if (activeSyllable) {
        const u = (elapsed - activeSyllable.startSec) / Math.max(0.01, activeSyllable.endSec - activeSyllable.startSec);
        const hop = this.sourceMode === 'voice_direct' ? Math.abs(Math.sin(elapsed * 18)) * 6 : Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * 9 * activeSyllable.stress;
        entry.sprite.y = entry.baseY - hop;
      }
    }
  }
}
