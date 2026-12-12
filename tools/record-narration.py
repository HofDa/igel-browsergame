"""Render both German mixes locally. See README for voice models and the input manifest."""
from functools import lru_cache
import json
from pathlib import Path
import re
import subprocess
import sys

import onnxruntime as ort
from piper_tts import PiperConfig, PiperVoice, SynthesisConfig

models = Path(sys.argv[1])
folder = Path("public/voice/de")
# Model, duration, pitch/speed. Pippa has a quicker, higher mouse voice.
cast = {
    "thorsten": ("thorsten-high", 0.98, 1.0),
    "kerstin": ("kerstin-medium", 0.98, 1.0),
    "rosi": ("eva_k-x_low", 0.96, 1.04),
    "pippa": ("kerstin-low", 1.06, 1.16),
    "leni": ("ramona-low", 1.14, 1.0),
    "toni": ("karlsson-low", 1.06, 1.09),
}


class GermanVoice(PiperVoice):
    def phonemes_to_ids(self, phonemes):
        # Older German models expect the "ich" sound as one symbol, newer ones split it.
        if "\u0327" in phonemes and "\u0327" not in self.config.phoneme_id_map:
            phonemes = list("".join(phonemes).replace("c\u0327", "ç"))
        return super().phonemes_to_ids(phonemes)


@lru_cache(maxsize=4)
def voice(model):
    path = models / f"de_DE-{model}.onnx"
    config = PiperConfig.from_dict(json.loads(path.with_suffix(".onnx.json").read_text()))
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.add_session_config_entry("session.intra_op.allow_spinning", "0")
    session = ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])
    return GermanVoice(session=session, config=config)


@lru_cache(maxsize=64)
def speak(role, text):
    model, length, pitch = cast[role]
    speaker = voice(model)
    settings = SynthesisConfig(length_scale=length, noise_scale=0.55 if role == "thorsten" else 0.5,
                               noise_w_scale=0.65 if role == "thorsten" else 0.333)
    spoken = text.replace("„", "").replace("“", "").replace("…", ".").replace(" – ", ", ").replace("Waal", "Wahl")
    samples = [part.audio_int16_bytes for part in speaker.synthesize(spoken, settings)]
    if not samples:
        raise ValueError(f"No speech generated for {role}: {text}")
    rate = speaker.config.sample_rate
    pcm = bytes(round(rate * 0.18) * 2).join(samples)
    return pcm, round(rate * pitch)


def ffmpeg(data, rate, options):
    return subprocess.run([
        "ffmpeg", "-v", "error", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-",
        *options, "-"
    ], input=data, capture_output=True, check=True).stdout


def record(turns, narrator):
    # Match the levels of the speakers before joining. The game only needs one file per scene.
    mix = []
    for role, text in turns:
        pcm, rate = speak(narrator if role == "narrator" else role, text)
        mix.append(ffmpeg(pcm, rate, ["-af", "loudnorm=I=-18:TP=-2:LRA=9", "-ar", "24000", "-f", "s16le"]))
    pause = bytes(round(24000 * 0.16) * 2)
    return ffmpeg(pause.join(mix), 24000, ["-b:a", "56k", "-f", "mp3"])


for name, turns in json.load(sys.stdin).items():
    if not re.fullmatch(r"[a-f0-9]{8}\.mp3", name):
        raise ValueError(f"Invalid narration filename: {name}")
    for narrator, directory in [("thorsten", folder), ("kerstin", folder / "kerstin")]:
        target = directory / name
        if target.exists():
            continue
        directory.mkdir(exist_ok=True, parents=True)
        data = record(turns, narrator)
        target.write_bytes(data)
        print(target, len(data), flush=True)
