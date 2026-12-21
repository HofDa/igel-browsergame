export type NarrationMode = 'text' | 'voice' | 'both' | 'animal';
export type NarratorVoice = 'thorsten' | 'kerstin';

export interface NarrationPreviewPlayer {
  readonly enabled: boolean;
  stop(): void;
  read(text: string): Promise<boolean>;
  playAnimal(speaker: 'hedgehog', text: string, mood: 'warm'): Promise<boolean>;
}

const NARRATION_SAMPLE = 'Zwanzig Gramm Maus schicken mich in eine Atemübung. Die Nacht fängt großartig an.';
const modeKey = 'igel.narration';
const narratorKey = 'igel.narrator';

let mode: NarrationMode = 'both';
let narrator: NarratorVoice = 'thorsten';

try {
  const saved = localStorage.getItem(modeKey);
  if (saved === 'text' || saved === 'voice' || saved === 'both' || saved === 'animal') mode = saved;
  if (localStorage.getItem(narratorKey) === 'kerstin') narrator = 'kerstin';
} catch {
  /* Settings also work without storage. */
}

export function getNarrationMode(): NarrationMode {
  return mode;
}

export function getNarratorVoice(): NarratorVoice {
  return narrator;
}

export function narrationPicker(
  getPlayer: () => NarrationPreviewPlayer | Promise<NarrationPreviewPlayer>
): HTMLDivElement {
  const controls = document.createElement('div');
  controls.className = 'narration-controls';
  const label = document.createElement('label');
  label.className = 'narration-picker';
  label.textContent = 'Erzählung';
  const select = document.createElement('select');
  select.append(
    new Option('Hörspiel + Blasen', 'both'),
    new Option('Tierisch + Blasen', 'animal'),
    new Option('Nur Hörspiel', 'voice'),
    new Option('Leise (nur Text)', 'text')
  );
  select.value = mode;
  label.append(select);

  const row = document.createElement('div');
  row.className = 'narrator-row';
  const voiceLabel = document.createElement('label');
  voiceLabel.textContent = 'Stimme';
  const voice = document.createElement('select');
  voice.append(new Option('Thorsten', 'thorsten'), new Option('Kerstin', 'kerstin'));
  voice.value = narrator;
  voiceLabel.append(voice);
  const sample = document.createElement('button');
  sample.type = 'button';
  sample.textContent = 'Hörprobe';
  const message = document.createElement('small');
  message.setAttribute('role', 'status');
  const syncRow = () => {
    row.hidden = mode === 'text';
    voiceLabel.hidden = mode === 'animal';
    row.classList.toggle('animal-only', mode === 'animal');
  };
  syncRow();

  let playing: { player: NarrationPreviewPlayer } | undefined;
  const stop = () => {
    playing?.player.stop();
    playing = undefined;
    sample.textContent = 'Hörprobe';
    message.textContent = '';
  };

  sample.onclick = async () => {
    if (playing) return stop();
    const player = await getPlayer();
    if (!player.enabled) {
      message.textContent = 'Ton in der Pause einschalten.';
      return;
    }
    const attempt = (playing = { player });
    sample.textContent = 'Stopp';
    message.textContent = '';
    const done =
      mode === 'animal'
        ? await player.playAnimal('hedgehog', NARRATION_SAMPLE, 'warm')
        : await player.read(NARRATION_SAMPLE);
    if (playing !== attempt) return;
    playing = undefined;
    sample.textContent = 'Hörprobe';
    if (!done) message.textContent = 'Hörprobe gerade nicht verfügbar.';
  };

  voice.onchange = () => {
    stop();
    narrator = voice.value === 'kerstin' ? 'kerstin' : 'thorsten';
    try {
      localStorage.setItem(narratorKey, narrator);
    } catch {
      /* Session only. */
    }
  };
  select.onchange = () => {
    stop();
    mode = select.value as NarrationMode;
    syncRow();
    try {
      localStorage.setItem(modeKey, mode);
    } catch {
      /* Session only. */
    }
  };
  row.append(voiceLabel, sample, message);
  controls.append(label, row);
  return controls;
}
